const path = require("node:path");
const {createHash} = require("node:crypto");
const {setTimeout: sleep} = require("node:timers/promises");
const {sendPlayFabRequest} = require("../utils/playfab");
const {resolveTitle} = require("../utils/titles");
const {readJson, writeJsonAtomicAsync} = require("../utils/storage");
const logger = require("../config/logger");

function text(value) {
    return typeof value === "string" ? value.normalize("NFC").trim().replace(/\s+/g, " ") : "";
}

function projectItem(item) {
    if (!item || typeof item.Id !== "string" || !item.DisplayProperties || !item.Title) return null;
    if (["store", "currency"].includes(String(item.Type || "").toLowerCase())) return null;
    const title = text(item.Title.NEUTRAL || item.Title.neutral || item.Title["en-US"] || item.Title["en-GB"]);
    if (!title || !item.ContentType || /^shell_/i.test(item.ContentType)) return null;
    const props = item.DisplayProperties;
    const offerId = text(props.offerId || item.AlternateIds?.find(entry => entry.Type === "FriendlyId")?.Value).toLowerCase();
    return {
        id: item.Id,
        offerId: offerId || null,
        title,
        contentType: item.ContentType,
        creatorName: text(props.creatorName) || null,
        description: text(item.Description?.NEUTRAL || item.Description?.neutral).slice(0, 2000),
        thumbnail: item.Images?.find(image => /thumbnail/i.test(image.Tag || ""))?.Url || item.Images?.[0]?.Url || null,
        price: typeof props.price === "number" ? props.price : null,
        sourceNamespace: item.SourceEntity?.Id || item.SourceEntityKey?.Id || null,
        creationDate: item.CreationDate || null,
        lastModifiedDate: item.LastModifiedDate || null,
        startDate: item.StartDate || null
    };
}

function groupItems(items) {
    const groups = new Map();
    for (const item of items) {
        if (!item.offerId) continue;
        if (!groups.has(item.offerId)) groups.set(item.offerId, []);
        groups.get(item.offerId).push(item);
    }
    for (const group of groups.values()) group.sort((a, b) => a.id.localeCompare(b.id));
    return groups;
}

function names(items) {
    return [...new Set(items.map(item => item.title))].sort();
}

function compareCatalogs(prod, dev, stage = []) {
    const prodGroups = groupItems(prod);
    const devGroups = groupItems(dev);
    const items = [];
    for (const [offerId, devItems] of devGroups) {
        const prodItems = prodGroups.get(offerId) || [];
        const prodNames = names(prodItems);
        const devNames = names(devItems);
        if (prodItems.length && JSON.stringify(prodNames) === JSON.stringify(devNames)) continue;
        items.push({offerId, environment: "dev", kind: prodItems.length ? "name-different" : "dev-only",
            creatorName: devItems[0].creatorName || prodItems[0]?.creatorName || null,
            prodNames, devNames, prod: prodItems, dev: devItems});
    }
    const stageGroups = groupItems(stage);
    for (const [offerId, stageItems] of stageGroups) {
        const prodItems = prodGroups.get(offerId) || [];
        const prodNames = names(prodItems);
        const stageNames = names(stageItems);
        if (prodItems.length && JSON.stringify(prodNames) === JSON.stringify(stageNames)) continue;
        items.push({offerId, environment: "stage", kind: prodItems.length ? "name-different" : "stage-only",
            creatorName: stageItems[0].creatorName || prodItems[0]?.creatorName || null,
            prodNames, stageNames, prod: prodItems, stage: stageItems, dev: [], devNames: []});
    }
    items.sort((a, b) => a.offerId.localeCompare(b.offerId) || a.environment.localeCompare(b.environment));
    return {
        items,
        summary: {
            prodItems: prod.length,
            devItems: dev.length,
            stageItems: stage.length,
            prodOffers: prodGroups.size,
            devOffers: devGroups.size,
            stageOffers: stageGroups.size,
            stageOnly: items.filter(item => item.kind === "stage-only").length,
            devOnly: items.filter(item => item.kind === "dev-only").length,
            nameDifferent: items.filter(item => item.kind === "name-different").length,
            prodUnmatched: prod.filter(item => !item.offerId).length,
            stageUnmatched: stage.filter(item => !item.offerId).length,
            devUnmatched: dev.filter(item => !item.offerId).length
        }
    };
}

function comparisonKey(item) {
    return `${item.environment || "dev"}:${item.offerId}`;
}

function fingerprint(item) {
    return JSON.stringify([item.kind, item.prodNames, item.environment === "stage" ? item.stageNames : item.devNames]);
}

function comparisonChanges(previous, current, comparedAt) {
    if (!previous) return [];
    const before = new Map(previous.items.map(item => [comparisonKey(item), item]));
    return current.items.filter(item => !before.has(comparisonKey(item)) || fingerprint(before.get(comparisonKey(item))) !== fingerprint(item))
        .map(item => ({...item, comparedAt, change: before.has(comparisonKey(item)) ? "changed" : "detected",
            changeId: createHash("sha256").update(JSON.stringify([comparedAt, comparisonKey(item), fingerprint(item)])).digest("hex")}));
}

class DevComparisonService {
    constructor(options = {}) {
        this.request = options.request || sendPlayFabRequest;
        this.file = options.file || path.join(__dirname, "../data/devComparisonState.json");
        this.read = options.read || readJson;
        this.write = options.write || writeJsonAtomicAsync;
        this.resolve = options.resolve || resolveTitle;
        this.wait = options.wait || sleep;
        this.delayMs = options.delayMs ?? 250;
        this.maxPages = options.maxPages ?? 10000;
        const configuredInterval = Number(process.env.DEV_COMPARISON_INTERVAL_MS);
        this.intervalMs = options.intervalMs ?? (Number.isFinite(configuredInterval) && configuredInterval >= 300000 ? configuredInterval : 21600000);
        this.now = options.now || Date.now;
        this.snapshot = null;
        this.loaded = false;
        this.running = false;
        this.inFlight = false;
        this.lastError = null;
        this.progress = null;
        this.eventBus = null;
        this.stopped = false;
    }

    load() {
        if (this.loaded) return;
        this.loaded = true;
        try {
            const saved = this.read(this.file, null);
            if (saved?.version === 1 && Array.isArray(saved.items) && saved.complete) {
                this.snapshot = saved;
                this.lastSuccessAt = Date.parse(saved.comparedAt) || 0;
            }
        } catch (error) {
            this.lastError = error.message;
            logger.warn(`[DevComparison] state load failed: ${error.message}`);
        }
    }

    async scan(titleId, side) {
        const items = new Map();
        let after = "";
        let scanned = 0;
        const baseFilter = "contentType ne 'shell_PersonaDurable' and contentType ne 'shell_MarketplaceDurableCatalog_V1.2' and contentType ne 'shell_3PServerContent_V1.2'";
        for (let page = 0; page < this.maxPages; page++) {
            if (this.stopped) throw new Error("Development comparison stopped");
            const payload = {Top: 300, Skip: 0, OrderBy: "id asc", Select: "images,startDate",
                Filter: after ? `${baseFilter} and id gt '${after.replace(/'/g, "''")}'` : baseFilter};
            const data = await this.request(titleId, "Catalog/Search", payload, "X-EntityToken", 3, undefined, {priority: "background"});
            if (!Array.isArray(data?.Items)) throw new Error(`Invalid ${side} catalog response`);
            this.progress[side] = {pages: page + 1, scanned, items: items.size, complete: false};
            if (!data.Items.length) {
                if (!scanned) throw new Error(`Empty ${side} catalog; comparison retained`);
                this.progress[side].complete = true;
                return [...items.values()];
            }
            let last = after;
            for (const raw of data.Items) {
                if (typeof raw.Id !== "string" || raw.Id <= last) throw new Error(`Incomplete ${side} catalog ordering`);
                last = raw.Id;
                const item = projectItem(raw);
                if (item) items.set(item.id, item);
            }
            after = last;
            scanned += data.Items.length;
            this.progress[side] = {pages: page + 1, scanned, items: items.size, complete: false};
            await this.wait(this.delayMs);
        }
        throw new Error(`Exceeded ${side} catalog page limit`);
    }

    async flushEvents() {
        if (!this.eventBus || !this.snapshot?.pendingEvents?.length) return;
        for (const change of this.snapshot.pendingEvents) {
            this.eventBus.emit("catalog.dev.updated", {ts: this.now(), comparison: change, creatorName: change.creatorName});
            await this.wait(0);
        }
        const next = {...this.snapshot, pendingEvents: []};
        await this.write(this.file, next);
        this.snapshot = next;
    }

    async refresh() {
        if (this.inFlight) return this.inFlight;
        this.load();
        this.inFlight = this.run().finally(() => {
            this.inFlight = false;
        });
        return this.inFlight;
    }

    async run() {
        this.lastStartedAt = this.now();
        this.progress = {startedAt: this.lastStartedAt};
        try {
            await this.flushEvents();
            const prodTitleId = this.resolve("prod");
            const devTitleId = this.resolve("dev");
            const stageTitleId = this.resolve("stage");
            const scans = await Promise.allSettled([
                this.scan(prodTitleId, "prod"),
                this.scan(devTitleId, "dev"),
                this.scan(stageTitleId, "stage")
            ]);
            const failure = scans.find(result => result.status === "rejected");
            if (failure) throw failure.reason;
            const [prod, dev, stage] = scans.map(result => result.value);
            if (this.stopped) throw new Error("Development comparison stopped");
            const result = compareCatalogs(prod, dev, stage);
            const comparedAt = new Date(this.now()).toISOString();
            const pendingEvents = comparisonChanges(this.snapshot, result, comparedAt)
                .filter(item => item.environment !== "stage" || !!this.snapshot?.stageTitleId);
            const previous = new Map((this.snapshot?.items || []).map(item => [comparisonKey(item), item]));
            const changed = new Set(pendingEvents.map(comparisonKey));
            result.items = result.items.map(item => ({...item,
                firstObservedAt: previous.get(comparisonKey(item))?.firstObservedAt || comparedAt,
                lastChangedAt: changed.has(comparisonKey(item)) ? comparedAt : previous.get(comparisonKey(item))?.lastChangedAt || null}));
            const recentFindings = [...(this.snapshot?.recentFindings || [])];
            if (pendingEvents.length) {
                recentFindings.push({
                    comparedAt,
                    count: pendingEvents.length,
                    stageOnly: pendingEvents.filter(item => item.kind === "stage-only").length,
                    devOnly: pendingEvents.filter(item => item.kind === "dev-only").length,
                    nameDifferent: pendingEvents.filter(item => item.kind === "name-different").length
                });
            }
            const next = {version: 1, complete: true, comparedAt, prodTitleId, devTitleId, stageTitleId,
                ...result, pendingEvents, recentFindings: recentFindings.slice(-100),
                lastFindingAt: pendingEvents.length ? comparedAt : this.snapshot?.lastFindingAt || null};
            await this.write(this.file, next);
            this.snapshot = next;
            await this.flushEvents();
            this.lastSuccessAt = this.now();
            this.lastRunTs = this.lastSuccessAt;
            this.lastError = null;
            return next;
        } catch (error) {
            this.lastError = error.message;
            this.lastErrorAt = this.now();
            throw error;
        } finally {
            this.lastDurationMs = this.now() - this.lastStartedAt;
        }
    }

    getComparison(query = {}) {
        this.load();
        if (!this.snapshot) {
            const error = new Error("Development comparison is initializing; no complete catalog comparison is available yet.");
            error.status = 503;
            error.publicMessage = error.message;
            throw error;
        }
        const creator = text(query.creator).toLowerCase();
        const items = this.snapshot.items.filter(item => (!query.kind || item.kind === query.kind)
            && (!query.environment || (item.environment || "dev") === query.environment)
            && (!query.contentType || [...(item.dev || []), ...(item.stage || []), ...item.prod].some(entry => entry.contentType === query.contentType))
            && (!creator || [...(item.dev || []), ...(item.stage || []), ...item.prod].some(entry => text(entry.creatorName).toLowerCase() === creator)));
        return {
            comparedAt: this.snapshot.comparedAt,
            complete: true,
            stale: !this.snapshot.stageTitleId || !!this.lastError || this.now() - Date.parse(this.snapshot.comparedAt) > this.intervalMs * 2,
            refreshing: !!this.inFlight,
            prodTitleId: this.snapshot.prodTitleId,
            devTitleId: this.snapshot.devTitleId,
            stageTitleId: this.snapshot.stageTitleId || null,
            summary: this.snapshot.summary,
            lastFindingAt: this.snapshot.lastFindingAt || null,
            recentFindings: this.snapshot.recentFindings || [],
            total: items.length,
            items
        };
    }

    start(eventBus) {
        if (this.running) return;
        this.running = true;
        this.stopped = false;
        this.eventBus = eventBus;
        this.load();
        const run = async () => {
            try {
                await this.refresh();
            } catch (error) {
                logger.warn(`[DevComparison] ${error.message}`);
            } finally {
                if (this.running) {
                    this.timer = setTimeout(run, this.intervalMs);
                    this.timer.unref?.();
                }
            }
        };
        const delay = this.snapshot?.stageTitleId ? Math.max(0, this.intervalMs - (this.now() - Date.parse(this.snapshot.comparedAt))) : 0;
        if (!delay) {
            run();
        } else {
            this.flushEvents().catch(error => logger.warn(`[DevComparison] ${error.message}`));
            this.timer = setTimeout(run, delay);
            this.timer.unref?.();
        }
    }

    stop() {
        this.stopped = true;
        this.running = false;
        clearTimeout(this.timer);
    }
}

const devComparisonService = new DevComparisonService();
module.exports = {devComparisonService, DevComparisonService, projectItem, compareCatalogs, comparisonChanges};
