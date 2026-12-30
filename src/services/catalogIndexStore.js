"use strict";
const fs = require("node:fs");
const path = require("node:path");
const os = require("node:os");
const {createHash} = require("node:crypto");
const {readJson, writeJsonAtomicAsync} = require("../utils/storage");
const {createScan, scanCatalog} = require("./catalogPartitionScanner");
const {CatalogOfferIndex, projectOffer} = require("./catalogOfferIndex");
const generationId = /^[0-9a-f-]{36}$/;
const retentionMs = 120000;

function watermarkFile(directory, id) {
    return path.join(directory, 'snapshots', `${id}.watermark.json`);
}

function applyWatermark(directory, snapshot) {
    if (!snapshot || !generationId.test(snapshot.id)) return;
    let watermark;
    try {
        watermark = readJson(watermarkFile(directory, snapshot.id), null);
    } catch (error) {
        if (error instanceof SyntaxError || error.code === 'ENOENT') return;
        throw error;
    }
    if (watermark?.id === snapshot.id && Date.parse(watermark.horizon) > Date.parse(snapshot.horizon)
        && Number.isFinite(Date.parse(watermark.updatedAt))) {
        snapshot.horizon = watermark.horizon;
        snapshot.updatedAt = watermark.updatedAt;
    }
}

function readSnapshot(file, required = false) {
    const snapshot = readJson(file, null);
    if (!snapshot && !required && !fs.existsSync(file)) return null;
    if (!snapshot?.id || !Array.isArray(snapshot.items) || snapshot.items.some(item => !item?.Id)) {
        throw new Error('Invalid catalog snapshot');
    }
    return snapshot;
}

const nextDigest = (previous, rows) => createHash('sha256').update(previous).update(JSON.stringify(rows)).digest('hex');
async function collectObserved(state, directory) {
    if (!Number.isSafeInteger(state.sequence) || state.sequence < 0 || state.sequence > state.pages) return null;
    const observed = new Map();
    let digest = '';
    for (let sequence = 1; sequence <= state.sequence; sequence++) {
        let rows;
        try {
            rows = JSON.parse(await fs.promises.readFile(path.join(directory, `${sequence}.json`), 'utf8'));
        } catch (error) {
            if (error.code === 'ENOENT' || error instanceof SyntaxError) return null;
            throw error;
        }
        if (!Array.isArray(rows) || !rows.length || rows.some(row => !row?.Id)) return null;
        digest = nextDigest(digest, rows);
        for (const row of rows) observed.set(row.Id, row);
    }
    return state.fragmentDigest === undefined || digest === state.fragmentDigest ? observed : null;
}

class CatalogIndexStore {
    constructor({directory, fetchPage, registry = [], now = Date.now, workerId}) {
        this.directory = directory;
        this.workerId = workerId;
        this.fetchPage = fetchPage;
        this.registry = registry;
        this.now = now;
        fs.mkdirSync(directory, {recursive: true});
        this.reload();
    }
    reload() {
        const snapshotPath = path.join(this.directory, "snapshot.json");
        const modified = fs.existsSync(snapshotPath) ? fs.statSync(snapshotPath).mtimeMs : 0;
        if (this.index && !this.index.readFailed && modified === this.snapshotModified) {
            this.readSyncState();
            return;
        }
        this.index = new CatalogOfferIndex(readSnapshot(snapshotPath, Boolean(this.index?.snapshot)), {now: this.now});
        this.snapshotModified = modified;
        this.readSyncState();
    }
    readSyncState() {
        applyWatermark(this.directory, this.index.snapshot);
        this.state = ['checkpoint.json', 'incremental-checkpoint.json']
            .map(file => readJson(path.join(this.directory, file), null)).filter(Boolean)
            .sort((a, b) => Date.parse(b.lastAttemptAt || 0) - Date.parse(a.lastAttemptAt || 0))[0] || null;
    }
    coverage() {
        return {...this.index.coverage(), sync: this.state ? {
            id: this.state.id, status: this.state.status, pages: this.state.pages,
            completedPartitions: this.state.completed, pendingPartitions: this.state.pending.length,
            lastError: this.state.error, lastAttemptAt: this.state.lastAttemptAt,
            lastFullScanAt: this.index.snapshot?.lastFullScanAt || null
        } : null};
    }
    refreshReader() {
        if (this.running || Date.now() - (this.lastReadCheck || 0) < 5000) return;
        this.lastReadCheck = Date.now();
        try {
            this.reload();
        } catch (error) {
            if (!this.index?.snapshot) throw error;
            this.index.readFailed = true;
        }
    }
    retain(index, expiresAt) {
        this.retainedIndex = index;
        this.retainedUntil = expiresAt;
        clearTimeout(this.retainedIndexTimer);
        this.retainedIndexTimer = setTimeout(() => {
            this.retainedIndex = null;
            this.retainedIndexTimer = null;
        }, Math.max(1, expiresAt - this.now()));
        this.retainedIndexTimer.unref();
    }
    query(input = {}) {
        let snapshotId;
        if (input.cursor) {
            try { snapshotId = JSON.parse(Buffer.from(String(input.cursor), 'base64url').toString()).snapshot; } catch {}
        }
        if (snapshotId && snapshotId !== this.index.snapshot?.id && generationId.test(snapshotId)) {
            if (this.retainedIndex?.snapshot.id === snapshotId && this.now() < this.retainedUntil) {
                return this.retainedIndex.query(input);
            }
            const file = path.join(this.directory, 'snapshots', `${snapshotId}.json`);
            const modified = fs.statSync(file, {throwIfNoEntry: false})?.mtimeMs;
            const expiresAt = modified + retentionMs;
            if (this.now() < expiresAt) {
                try {
                    const snapshot = readSnapshot(file, true);
                    if (snapshot.id !== snapshotId) throw new Error('Retained snapshot mismatch');
                    applyWatermark(this.directory, snapshot);
                    this.retain(new CatalogOfferIndex(snapshot, {now: this.now}), expiresAt);
                } catch {
                    throw Object.assign(new Error('Catalog snapshot changed; restart pagination'), {status: 409});
                }
                return this.retainedIndex.query(input);
            }
        }
        const page = this.index.query(input);
        if (page.pagination.nextCursor) this.pagedId = page.coverage.snapshotId;
        return page;
    }
    async sync({incremental = false, maxPages = Infinity, signal} = {}) {
        if (this.running) return this.coverage();
        const lockPath = path.join(this.directory, "writer.lock");
        let lock;
        try {
            lock = fs.openSync(lockPath, "wx");
            fs.writeFileSync(lock, JSON.stringify({pid: process.pid, host: os.hostname(), workerId: this.workerId}));
        } catch (error) {
            if (error.code !== "EEXIST") throw error;

            if (require('./catalogLockRecovery').recoverLocalLock(lockPath)) return this.sync({incremental, maxPages, signal});
            this.reload();
            return this.coverage();
        }
        this.running = true;
        try {
            this.reload();
            const previous = this.index.snapshot;
            const checkpointFile = path.join(this.directory, incremental && previous ? 'incremental-checkpoint.json' : 'checkpoint.json');
            let state = readJson(checkpointFile, null);
            if (!state || state.status === "complete" || state.id === previous?.id || state.error?.reason === 'invalid_scan_fragment') {
                state = createScan({now: this.now(), since: incremental && previous
                    ? new Date(Date.parse(previous.horizon) - 15 * 60000).toISOString() : null});
                state.fragmentDigest = '';
            }
            this.state = state;
            state.lastAttemptAt = new Date(this.now()).toISOString();
            const pagesDir = path.join(this.directory, state.id);
            await scanCatalog({state, fetchPage: this.fetchPage, maxPages, signal, commit: async (checkpoint, rows) => {
                if (checkpoint.status === 'complete') return;
                if (rows.length) {
                    const sequence = checkpoint.sequence + 1;
                    const projected = rows.map(row => ({...projectOffer(row, this.registry), indexObservedAt: this.now()}));
                    await writeJsonAtomicAsync(path.join(pagesDir, `${sequence}.json`), projected);
                    if (checkpoint.fragmentDigest !== undefined) checkpoint.fragmentDigest = nextDigest(checkpoint.fragmentDigest, projected);
                    checkpoint.sequence = sequence;
                }
                await writeJsonAtomicAsync(checkpointFile, checkpoint);
            }});
            if (state.status !== "complete") return this.coverage();
            state.status = 'partial';
            const observed = await collectObserved(state, pagesDir);
            if (!observed) {
                state.error = {reason: 'invalid_scan_fragment'};
                await writeJsonAtomicAsync(checkpointFile, state);
                return this.coverage();
            }
            if (state.since && previous && generationId.test(previous.id) && !observed.size) {
                const watermark = {id: previous.id, horizon: previous.horizon > state.horizon ? previous.horizon : state.horizon,
                    updatedAt: new Date(this.now()).toISOString()};
                await writeJsonAtomicAsync(watermarkFile(this.directory, previous.id), watermark);
                Object.assign(previous, watermark);
                state.status = 'complete';
                await writeJsonAtomicAsync(checkpointFile, state);
                return this.coverage();
            }
            const offers = new Map();
            const horizon = Date.parse(state.horizon);
            for (const item of previous?.items || []) {
                offers.set(item.Id, state.since || item.indexObservedAt > horizon
                    ? item : {...item, archived: true, availability: "not_observed"});
            }
            for (const [id, row] of observed) {
                const old = offers.get(id);
                if ((old?.indexObservedAt || 0) > (row.indexObservedAt || 0)) continue;
                row.creatorAliases = [...new Set([...(old?.creatorAliases || []), ...row.creatorAliases])];

                const observedAt = old?.ratingObservedAt || this.now();
                const elapsedHours = (this.now() - observedAt) / 3600000;
                const baseline = old?.ratingBaselineCount ?? Number(old?.Rating?.TotalCount || 0);
                row.ratingGrowth = old && elapsedHours >= 1
                    ? Math.max(0, Number(row.Rating?.TotalCount || 0) - baseline) / elapsedHours : old?.ratingGrowth || 0;
                row.ratingObservedAt = elapsedHours >= 1 || !old ? this.now() : observedAt;
                row.ratingBaselineCount = elapsedHours >= 1 || !old ? Number(row.Rating?.TotalCount || 0) : baseline;
                row.ratingGrowthUpdatedAt = elapsedHours >= 1 ? this.now() : old?.ratingGrowthUpdatedAt || null;
                offers.set(id, row);
            }
            const snapshot = {version: 1, id: state.id,
                horizon: previous?.horizon > state.horizon ? previous.horizon : state.horizon, updatedAt: new Date(this.now()).toISOString(),
                lastFullScanAt: state.since ? previous.lastFullScanAt : state.horizon, items: [...offers.values()]};
            const snapshotsDir = path.join(this.directory, 'snapshots');
            fs.mkdirSync(snapshotsDir, {recursive: true});
            let retainedUntil;
            if (previous) {
                const retained = path.join(snapshotsDir, `${previous.id}.json`);
                const temporary = `${retained}.${process.pid}.tmp`;
                await fs.promises.copyFile(path.join(this.directory, 'snapshot.json'), temporary);
                const copiedAt = this.now();
                fs.utimesSync(temporary, copiedAt / 1000, copiedAt / 1000);
                fs.renameSync(temporary, retained);
                retainedUntil = copiedAt + retentionMs;
            }
            await writeJsonAtomicAsync(path.join(this.directory, "snapshot.json"), snapshot);
            if (previous && state.since && this.pagedId === previous.id && observed.size * 2 <= previous.items.length
                && retainedUntil > this.now()) {
                const orders = this.index.cache;
                while (orders.size > 8) orders.delete(orders.keys().next().value);
                this.retain(this.index, retainedUntil);
            }
            this.index = new CatalogOfferIndex(snapshot, {now: this.now});
            this.snapshotModified = fs.statSync(path.join(this.directory, 'snapshot.json')).mtimeMs;
            state.status = 'complete';
            await writeJsonAtomicAsync(checkpointFile, state);
            for (const entry of fs.readdirSync(snapshotsDir)) {
                if (!/^[0-9a-f-]{36}\.json$/.test(entry)) continue;
                const file = path.join(snapshotsDir, entry);
                if (this.now() - fs.statSync(file).mtimeMs > retentionMs) {
                    fs.unlinkSync(file);
                    fs.rmSync(watermarkFile(this.directory, entry.slice(0, -5)), {force: true});
                }
            }

            const activeScans = new Set([state.id, ...['checkpoint.json', 'incremental-checkpoint.json']
                .map(file => readJson(path.join(this.directory, file), null))
                .filter(scan => scan && scan.status !== 'complete').map(scan => scan.id)]);
            for (const entry of fs.readdirSync(this.directory, {withFileTypes: true})) {
                if (entry.isDirectory() && /^[0-9a-f-]{36}$/.test(entry.name) && !activeScans.has(entry.name)) {
                    fs.rmSync(path.join(this.directory, entry.name), {recursive: true});
                }
            }
            return this.coverage();
        } finally {
            this.running = false;
            fs.closeSync(lock);
            fs.unlinkSync(lockPath);
        }
    }
}

function storeOptions() {
    const {sendPlayFabRequest} = require("../utils/playfab");
    const {resolveTitle} = require("../utils/titles");
    return {
        directory: path.resolve(process.env.CATALOG_INDEX_DIRECTORY || path.join(__dirname, "../data/catalog-index")),
        registry: require("../utils/creators").loadCreators(),
        fetchPage: payload => sendPlayFabRequest(resolveTitle("prod"), "Catalog/SearchItems", payload, "X-EntityToken", 3, process.env.OS || "iOS", {priority: "background"})
    };
}

let singleton, runtime;
function getCatalogIndexStore() {
    return singleton ??= new CatalogIndexStore(storeOptions());
}

function getCatalogIndexRuntime() {
    if (process.env.CATALOG_INDEX_WORKER === 'false') return getCatalogIndexStore();
    return runtime ??= require('./catalogIndexWorkerClient').createCatalogIndexWorker(storeOptions());
}

function readCatalogIndex(store, action, query) {
    store.refreshReader();
    switch (action) {
        case "browse": return store.query(query);
        case "home": return store.index.home(query);
        case "coverage": return store.coverage();
        case "index-stats": return store.index.stats();
        default: throw Object.assign(new Error("Unsupported catalog action"), {status: 400});
    }
}

async function runCatalogSyncPass(store) {
    store.refreshReader();
    if (store.index.snapshot) await store.sync({incremental: true, maxPages: 20});
    const fullAge = store.now() - Date.parse(store.index.snapshot?.lastFullScanAt || "1970-01-01");
    if (fullAge >= 24 * 3600000) await store.sync({maxPages: 20});
    return store.state?.error || null;
}
function startCatalogIndexSync(logger) {
    if (process.env.CATALOG_INDEX_SYNC_ENABLED === "false") return;
    const store = getCatalogIndexRuntime();
    let ticking = false;
    const tick = async () => {
        if (ticking) return;
        ticking = true;
        try {
            const error = store.tick ? await store.tick() : await runCatalogSyncPass(store);
            if (error) logger.warn("Catalog sync incomplete", error);
        } catch (error) { logger.error(`Catalog index sync: ${error.message}`); }
        finally { ticking = false; }
    };
    void tick();
    const timer = setInterval(tick, 30000);
    timer.unref();
    return timer;
}
module.exports = {CatalogIndexStore, getCatalogIndexStore, startCatalogIndexSync, getCatalogIndexRuntime,
    readCatalogIndex, runCatalogSyncPass};
