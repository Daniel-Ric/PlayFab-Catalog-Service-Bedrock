// -----------------------------------------------------------------------------
//
// File: src/services/itemWatcher.js
// Disclaimer: "PlayFab Catalog Service Bedrock" by SpindexGFX is an independent project.
// It is not affiliated with, endorsed by, sponsored by, or otherwise connected to Mojang AB,
// Microsoft Corporation, or any of their subsidiaries or affiliates.
// No partnership, approval, or official relationship with Mojang AB or Microsoft is implied.
//
// All names, logos, brands, trademarks, service marks, and registered trademarks are the
// property of their respective owners and are used strictly for identification/reference only.
// This project does not claim ownership of third-party IP and provides no license to use it.
//
// -----------------------------------------------------------------------------

const logger = require("../config/logger");
const {AsyncLocalStorage} = require("node:async_hooks");
const itemScanContext = new AsyncLocalStorage();
const fs = require("fs");
const path = require("path");
const {sendPlayFabRequest, isWatchableMarketplaceItem, getItemsByIds} = require("../utils/playfab");
const {resolveTitle} = require("../utils/titles");
const {stableHash} = require("../utils/hash");
const {createNonOverlappingRunner} = require("../utils/watcherRun");
const {projectCatalogItems, projectCatalogItem} = require("../utils/projectors");
const {sanitizeCatalogItem, sensitiveEventFieldsEnabled} = require("../utils/catalogSanitizer");
const {readJson, writeJsonArrayAtomicAsync} = require("../utils/storage");
const {WatcherCursor} = require('../utils/watcherCursor');
const SEARCH_ITEMS_MAX_COUNT = 50;
const DEFAULT_STATE_FILE = path.join(__dirname, "../data/itemWatcherState.json");

function getTitleId() {
    const alias = (process.env.FEATURED_PRIMARY_ALIAS || process.env.DEFAULT_ALIAS || "").trim();
    if (alias) {
        try {
            return resolveTitle(alias);
        } catch {
        }
    }
    return process.env.TITLE_ID || "20CA2";
}

function startDateOf(it) {
    return it.StartDate || it.startDate || it.DisplayProperties?.startDate || it.CreationDate || it.creationDate || null;
}

function creationDateOf(it) {
    return it.CreationDate || it.creationDate || null;
}

function lastModifiedDateOf(it) {
    return it.LastModifiedDate || it.lastModifiedDate || null;
}

function tsOf(v) {
    if (!v) return 0;
    const t = new Date(v).getTime();
    return Number.isFinite(t) ? t : 0;
}

function toFilterDateLiteral(iso) {
    const parsed = new Date(iso);
    if (!Number.isFinite(parsed.getTime())) return "1970-01-01T00:00:00.000Z";
    return `${parsed.toISOString()}`;
}

function hashItemCore(it) {
    const displayProperties = it.DisplayProperties && typeof it.DisplayProperties === "object"
        ? {...it.DisplayProperties}
        : it.DisplayProperties;
    if (displayProperties && typeof displayProperties === "object") {
        delete displayProperties.packIdentity;
        delete displayProperties.lastUpdated;
        delete displayProperties.minClientVersion;
        delete displayProperties.maxClientVersion;
        delete displayProperties.totalContentFileSize;
    }
    const core = {
        Id: it.Id || it.id,
        Title: it.Title,
        Description: it.Description,
        Tags: it.Tags,
        ContentType: it.ContentType || it.contentType,
        Platforms: it.Platforms,
        Images: Array.isArray(it.Images) ? it.Images.map(i => [i.Tag || i.tag, i.Url || i.url]) : [],
        DisplayProperties: displayProperties,
        ETag: it.ETag,
        LastModifiedDate: lastModifiedDateOf(it),
        StartDate: startDateOf(it),
        CreationDate: creationDateOf(it)
    };
    return stableHash(core);
}

function preserveKnownTranslations(item, previous) {
    const next = {...item};
    for (const field of ['Title', 'Description']) {
        const current = item[field];
        const known = previous?.[field];
        if (current === undefined) {
            if (known !== undefined) next[field] = known;
        } else if (current && typeof current === 'object' && !Array.isArray(current)
            && Object.keys(current).length && known && typeof known === 'object' && !Array.isArray(known)) {
            next[field] = {...known, ...Object.fromEntries(Object.entries(current).filter(([, value]) => value !== undefined))};
        }
    }
    return next;
}

async function fetchRecentItems(titleId, os, itemsPerRequest, maxItems, details = new Map(), pipeline = null) {
    const field = "lastModifiedDate";
    const orderBy = `${field} desc`;
    const filter = "";

    return collectPaginatedItems(itemsPerRequest, maxItems, (continuationToken, count) => requestItems(titleId, os, filter, orderBy, continuationToken, count, details, pipeline));
}

async function fetchBootstrapItems(titleId, os, itemsPerRequest, maxItems, createdLookbackMs) {
    return withDetailPipeline(titleId, os, async (details, pipeline) => {
        const itemMap = new Map();
        const addItems = items => {
            for (const it of items || []) {
                const id = it.Id || it.id;
                if (!id) continue;
                itemMap.set(id, it);
            }
        };

        addItems(await fetchRecentItems(titleId, os, itemsPerRequest, maxItems, details, pipeline));

        if (createdLookbackMs > 0) {
            const createdSinceIso = new Date(Math.max(0, Date.now() - createdLookbackMs)).toISOString();
            addItems(await fetchItemsSince(titleId, os, "StartDate", createdSinceIso, itemsPerRequest, maxItems, details, pipeline));
            addItems(await fetchItemsSince(titleId, os, "CreationDate", createdSinceIso, itemsPerRequest, maxItems, details, pipeline));
        }

        return Array.from(itemMap.values());
    });
}

function shouldFetchNextPage(nextToken, previousToken, seenTokens) {
    if (!nextToken) return false;
    if (nextToken === previousToken) return false;
    if (seenTokens && seenTokens.has(nextToken)) return false;
    if (seenTokens) seenTokens.add(nextToken);
    return true;
}

async function collectPaginatedItems(itemsPerRequest, maxItems, loadPage, requireComplete = false) {
    const allItems = [];
    let continuationToken = null;
    let scannedHits = 0;
    const seenContinuationTokens = new Set();

    while (requireComplete || scannedHits < maxItems) {
        const remaining = requireComplete ? itemsPerRequest : maxItems - scannedHits;
        const count = Math.min(itemsPerRequest, remaining);
        const page = await loadPage(continuationToken, count);
        const pageItems = page.items || [];
        const previousToken = continuationToken;
        const hitCount = Number.isFinite(page.hitCount) ? page.hitCount : pageItems.length;

        scannedHits += Math.max(0, hitCount);
        allItems.push(...pageItems);
        continuationToken = page.continuationToken || null;
        if (!continuationToken) break;
        if (!shouldFetchNextPage(continuationToken, previousToken, seenContinuationTokens) || hitCount <= 0) {
            if (requireComplete) throw new Error("Incomplete watcher scan: pagination did not advance.");
            break;
        }
        if (seenContinuationTokens.size >= 2000) throw new Error("Watcher scan exceeded 2000 pages; keeping previous cursor.");
    }

    return requireComplete ? allItems : allItems.slice(0, maxItems);
}

function normalizeFieldSpec(field) {
    const f = String(field || "");
    if (f === "CreationDate" || f === "creationDate") return {primary: "creationDate", fallback: "CreationDate"};
    if (f === "StartDate" || f === "startDate") return {primary: "startDate", fallback: "StartDate"};
    if (f === "LastModifiedDate" || f === "lastModifiedDate") return {primary: "lastModifiedDate", fallback: "LastModifiedDate"};
    return {primary: f, fallback: f.toLowerCase()};
}

function idOfSearchHit(hit) {
    if (!hit) return null;
    return hit.Id || hit.id || hit.Item?.Id || hit.Item?.id || hit.ItemId || hit.itemId || null;
}

async function searchItemsPage(titleId, os, filter, orderBy, continuationToken, count) {
    const safeCount = Math.max(1, Math.min(SEARCH_ITEMS_MAX_COUNT, parseInt(count, 10) || SEARCH_ITEMS_MAX_COUNT));
    const payload = {
        Filter: filter, OrderBy: orderBy, ContinuationToken: continuationToken, Count: safeCount
    };

    if (String(continuationToken || "").startsWith("offset:")) {
        return await searchItemsPageFallback(titleId, os, filter, orderBy, continuationToken, safeCount);
    }

    try {
        const data = await sendPlayFabRequest(titleId, "Catalog/SearchItems", payload, "X-EntityToken", 3, os, {priority: itemScanContext.getStore()?.priority ?? "background"});
        return data || {};
    } catch (err) {
        const transportFailure = ['ECONNRESET', 'ETIMEDOUT', 'ECONNABORTED', 'EAI_AGAIN'].includes(err.code);
        if (continuationToken || (!transportFailure && ![400, 404, 405, 422, 501, 429, 500, 502, 503, 504].includes(Number(err.status)))) throw err;
        logger.warn(`[ItemWatcher] Catalog/SearchItems failed; using Catalog/Search for this scan: ${err.message}`);
        return await searchItemsPageFallback(titleId, os, filter, orderBy, continuationToken, safeCount);
    }
}

async function searchItemsPageFallback(titleId, os, filter, orderBy, continuationToken, safeCount) {
    const offset = parseFallbackOffset(continuationToken);
    if (continuationToken && !String(continuationToken).startsWith("offset:")) throw new Error("Cannot use a V2 cursor with Catalog/Search.");
    const data = await sendPlayFabRequest(titleId, "Catalog/Search", {
        Filter: filter,
        OrderBy: orderBy,
        Top: safeCount,
        Skip: offset,
        Expand: "Images"
    }, "X-EntityToken", 3, os, {priority: itemScanContext.getStore()?.priority ?? "background"});

    const items = data?.Items || data?.items || [];
    return {
        Items: items,
        ContinuationToken: items.length >= safeCount ? makeFallbackOffset(offset + items.length) : null
    };
}

function parseFallbackOffset(token) {
    const raw = String(token || "");
    if (!raw.startsWith("offset:")) return 0;
    const n = parseInt(raw.slice("offset:".length), 10);
    return Number.isFinite(n) && n >= 0 ? n : 0;
}

function makeFallbackOffset(offset) {
    return `offset:${Math.max(0, offset)}`;
}

async function getItemsCompat(titleId, os, ids) {
    const list = Array.from(new Set((ids || []).filter(Boolean)));
    if (!list.length) return [];
    const payload = {Ids: list, Expand: "Images"};
    try {
        const r = await sendPlayFabRequest(titleId, "Catalog/GetItems", payload, "X-EntityToken", 3, os, {priority: itemScanContext.getStore()?.priority ?? "background"});
        const items = r?.Items || r?.items || [];
        if (items && items.length) return items;
    } catch {
    }
    return await getItemsByIds(titleId, list, os, 100, 5);
}

async function requestItems(titleId, os, filter, orderBy, continuationToken, count, details = new Map(), pipeline = null) {
    const data = await searchItemsPage(titleId, os, filter, orderBy, continuationToken, count);
    const hits = data.Items || data.items || [];
    const nextToken = data.ContinuationToken || data.continuationToken || null;
    if (!hits.length) return {items: [], continuationToken: nextToken, hitCount: 0};

    const ids = hits.map(idOfSearchHit).filter(Boolean);
    if (ids.length !== hits.length) throw new Error('Watcher search returned a hit without an item ID.');
    if (pipeline) {
        await pipeline.add(ids);
        return {items: ids.map(Id => ({Id})), continuationToken: nextToken, hitCount: hits.length};
    }
    const items = await hydrateItems(titleId, os, ids, details);
    return {items, continuationToken: nextToken, hitCount: hits.length};
}

async function hydrateItems(titleId, os, ids, details) {
    const missing = ids.filter(id => !details.has(id));
    let full;
    try { full = await getItemsCompat(titleId, os, missing); }
    catch { full = []; }
    const byId = new Map(ids.filter(id => details.has(id)).map(id => [id, details.get(id)]));
    for (const item of full) byId.set(item.Id || item.id, item);
    for (const id of ids) {
        if (byId.has(id)) continue;
        const data = await sendPlayFabRequest(titleId, 'Catalog/GetItem', {Id: id}, 'X-EntityToken', 3, os, {priority: itemScanContext.getStore()?.priority ?? "background"});
        const item = data?.Item || data?.item;
        if (!item || (item.Id || item.id) !== id) throw new Error(`Incomplete watcher details for item ${id}; retaining scan cursor.`);
        byId.set(id, item);
    }
    for (const id of ids) details.set(id, byId.get(id));
    return ids.map(id => ({...byId.get(id), __catalogComplete: true})).filter(isWatchableMarketplaceItem);
}

async function withDetailPipeline(titleId, os, collect) {
    const details = new Map(), queued = new Set(), jobs = new Set();
    let tail = Promise.resolve(), failure;
    const pipeline = {
        async add(ids) {
            const missing = [...new Set(ids)].filter(id => !queued.has(id));
            if (!missing.length) {
                if (failure) throw failure;
                return;
            }
            // Bound pending detail work to eight search pages. Both endpoints
            // still use their existing shared limiter and background priority.
            if (jobs.size >= 8) await jobs.values().next().value;
            if (failure) throw failure;
            for (const id of missing) queued.add(id);
            const job = tail.then(() => {
                if (!failure) return hydrateItems(titleId, os, missing, details);
            }).catch(error => { failure = error; });
            jobs.add(job);
            job.then(() => jobs.delete(job));
            tail = job;
        }
    };
    try {
        const hits = await collect(details, pipeline);
        await tail;
        if (failure) throw failure;
        return hits.map(hit => ({...details.get(hit.Id || hit.id), __catalogComplete: true})).filter(isWatchableMarketplaceItem);
    } catch (error) {
        // Drain already scheduled work before a retry can start a new scan.
        failure = failure || error;
        await tail;
        throw error;
    }
}

async function fetchItemsSince(titleId, os, field, sinceIso, itemsPerRequest, maxItems, details = new Map(), pipeline = null) {
    const {primary, fallback} = normalizeFieldSpec(field);
    const candidates = Array.from(new Set([primary, fallback].filter(Boolean)));
    let lastErr = null;

    for (const f of candidates) {
        const until = itemScanContext.getStore()?.until;
        const filter = `(${f} ge ${toFilterDateLiteral(sinceIso)})${until ? ` and (${f} le ${toFilterDateLiteral(until)})` : ''}`;
        const orderBy = `${f} asc`;

        try {
            return await collectPaginatedItems(itemsPerRequest, maxItems, (continuationToken, count) => requestItems(titleId, os, filter, orderBy, continuationToken, count, details, pipeline), true);
        } catch (e) {
            lastErr = e;
            if (Number(e.status) !== 400) throw e;
        }
    }

    if (lastErr) throw lastErr;
    return [];
}

function buildChangedItemRequests(instantSinceIso, createdSinceIso = instantSinceIso) {
    const createdSince = createdSinceIso || instantSinceIso;
    return [
        {field: "CreationDate", sinceIso: createdSince},
        {field: "StartDate", sinceIso: createdSince},
        {field: "LastModifiedDate", sinceIso: instantSinceIso}
    ];
}

function stateFilePath() {
    return process.env.ITEM_WATCH_STATE_FILE || DEFAULT_STATE_FILE;
}

function sanitizeWatcherItem(item) {
    return sanitizeCatalogItem(item, {exposeSensitive: sensitiveEventFieldsEnabled()});
}

function* serializedStateRecords(state) {
    for (const [id, entry] of state) {
        if (!id || !entry?.hash) continue;
        yield {
            id,
            hash: entry.hash,
            raw: sanitizeWatcherItem(entry.raw || null),
            createdNotified: entry.createdNotified !== false
        };
    }
}

function serializeState(state) {
    return Array.from(serializedStateRecords(state));
}

function deserializeState(entries) {
    const state = new Map();
    if (!Array.isArray(entries)) return state;
    for (const entry of entries) {
        const id = entry?.id || entry?.raw?.Id || entry?.raw?.id;
        const hash = entry?.hash;
        if (!id || !hash) continue;
        const raw = sanitizeWatcherItem(entry.raw || null);
        state.set(id, {
            hash: raw ? hashItemCore(raw) : hash,
            raw,
            createdNotified: entry.createdNotified === false ? false : true
        });
    }
    return state;
}

function hasCreatedBeenNotified(prev) {
    return !prev || prev.createdNotified !== false;
}

function loadPersistedState() {
    try {
        const filePath = stateFilePath();
        if (!fs.existsSync(filePath)) {
            return {state: new Map(), loaded: false};
        }
        return {state: deserializeState(readJson(filePath, [])), loaded: true};
    } catch (err) {
        logger.warn(`[ItemWatcher] failed to load state file: ${err.message}`);
        throw err;
    }
}

async function savePersistedState(state) {
    try {
        await writeJsonArrayAtomicAsync(stateFilePath(), serializedStateRecords(state));
    } catch (err) {
        logger.warn(`[ItemWatcher] failed to save state file: ${err.message}`);
        throw err;
    }
}

function classifyBootstrapItemChange(it, prev, createdSinceTs, updatedSinceTs) {
    const nextHash = hashItemCore(it);
    const startTs = tsOf(startDateOf(it));
    const creationTs = tsOf(creationDateOf(it));
    const modTs = tsOf(lastModifiedDateOf(it));
    const looksRecentlyCreated = (startTs && startTs >= createdSinceTs) || (creationTs && creationTs >= createdSinceTs);
    const looksRecentlyUpdated = modTs && modTs >= updatedSinceTs;

    if (!prev) {
        return {kind: looksRecentlyCreated ? "created" : null, nextHash, createdNotified: !looksRecentlyCreated};
    }

    if (!hasCreatedBeenNotified(prev) && looksRecentlyCreated) {
        return {kind: "created", nextHash, createdNotified: true};
    }

    if (prev.hash !== nextHash && looksRecentlyUpdated) {
        return {kind: "updated", nextHash, createdNotified: true};
    }

    return {kind: null, nextHash, createdNotified: hasCreatedBeenNotified(prev)};
}

async function requestChangedItems(titleId, os, instantSinceIso, itemsPerRequest, maxItems, createdSinceIso = instantSinceIso) {
    return withDetailPipeline(titleId, os, async (details, pipeline) => {
        const itemMap = new Map();
        // The three date queries overlap. Reuse full details only within this scan;
        // the next scan must still observe upstream edits to already known IDs.
        const requests = buildChangedItemRequests(instantSinceIso, createdSinceIso);

        for (const request of requests) {
            const list = await fetchItemsSince(titleId, os, request.field, request.sinceIso, itemsPerRequest, maxItems, details, pipeline);
            for (const it of list) {
                const id = it.Id || it.id;
                if (!id) continue;
                itemMap.set(id, it);
            }
        }

        return Array.from(itemMap.values());
    });
}

function classifyItemChange(it, prev, updatedSinceTs, createdSinceTs = updatedSinceTs) {
    const creationTs = tsOf(creationDateOf(it));
    const startTs = tsOf(startDateOf(it));
    const modTs = tsOf(lastModifiedDateOf(it));
    const nextHash = hashItemCore(it);

    const isFirstSeen = !prev;
    const hasChanged = !prev || prev.hash !== nextHash;
    const looksRecentlyCreated = (startTs && startTs >= createdSinceTs) || (creationTs && creationTs >= createdSinceTs);
    const looksRecentlyUpdated = modTs && modTs >= updatedSinceTs;

    if (isFirstSeen) {
        if (looksRecentlyCreated) {
            return {kind: "created", nextHash, createdNotified: true};
        }
        if (looksRecentlyUpdated) {
            return {kind: "updated", nextHash, createdNotified: true};
        }
        if (hasChanged) {
            return {kind: "created", nextHash, createdNotified: true};
        }
        return {kind: null, nextHash, createdNotified: true};
    }

    if (!hasCreatedBeenNotified(prev) && looksRecentlyCreated) {
        return {kind: "created", nextHash, createdNotified: true};
    }

    if (hasChanged && looksRecentlyUpdated) {
        return {kind: "updated", nextHash, createdNotified: hasCreatedBeenNotified(prev)};
    }

    return {kind: null, nextHash, createdNotified: hasCreatedBeenNotified(prev)};
}

class ItemWatcher {
    constructor({persist = savePersistedState} = {}) {
        this.persist = persist;
        this.stateUpdate = Promise.resolve();
        this.createdLane = {};
        this.running = false;
        this.timer = null;
        this.state = new Map();
        this.lastRunTs = 0;
        this.bootstrapped = false;
    }

    withStateUpdate(task) {
        const operation = this.stateUpdate.then(task);
        this.stateUpdate = operation.catch(() => {});
        return operation;
    }

    commitCreated(items, eventBus, since, now = Date.now()) {
        return this.withStateUpdate(async () => {
            const next = new Map(this.state);
            const created = [];
            for (let item of items) {
                const id = item.Id || item.id;
                if (!id) continue;
                const prev = next.get(id);
                const dates = [tsOf(startDateOf(item)), tsOf(creationDateOf(item))];
                if (!dates.some(date => date >= since && date <= now)) continue;
                if (prev && hasCreatedBeenNotified(prev)) continue;
                item = preserveKnownTranslations(item, prev?.raw);
                next.set(id, {hash: hashItemCore(item), raw: item, createdNotified: true});
                created.push(item);
            }
            if (!created.length) return 0;
            eventBus.emit("item.created", {ts: now, count: created.length, items: projectCatalogItems(created)});
            await this.persist(next);
            this.state = next;
            return created.length;
        });
    }

    start(eventBus) {
        if (this.running) return;
        this.running = true;

        const os = process.env.OS || "iOS";
        const intervalMs = Math.max(10000, parseInt(process.env.ITEM_WATCH_INTERVAL_MS || "30000", 10));
        const itemsPerRequest = Math.max(10, parseInt(process.env.ITEM_WATCH_ITEMS_PER_REQUEST || "200", 10));
        const maxItems = Math.max(itemsPerRequest, parseInt(process.env.ITEM_WATCH_MAX_ITEMS || "10000", 10));
        const bootstrapItemsPerRequest = Math.max(10, parseInt(process.env.ITEM_WATCH_BOOTSTRAP_ITEMS_PER_REQUEST || String(itemsPerRequest), 10));
        const bootstrapMaxItems = Math.max(bootstrapItemsPerRequest, parseInt(process.env.ITEM_WATCH_BOOTSTRAP_MAX_ITEMS || "600", 10));
        const cursor = new WatcherCursor(`${stateFilePath()}.cursor.json`);
        const overlapMs = Math.max(cursor.overlapMs, parseInt(process.env.ITEM_WATCH_OVERLAP_MS || '0', 10));
        const createdLookbackMs = Math.max(overlapMs, parseInt(process.env.ITEM_WATCH_CREATED_LOOKBACK_MS || "86400000", 10));

        const run = async () => {
            const scanStartedAt = Date.now();
            const window = cursor.window(scanStartedAt, overlapMs);
            const titleId = getTitleId();

            if (!this.bootstrapped) {
                const persisted = loadPersistedState();
                const recent = persisted.loaded
                    ? await requestChangedItems(titleId, os, new Date(window.since).toISOString(), itemsPerRequest, maxItems, new Date(Math.min(window.since, scanStartedAt - createdLookbackMs)).toISOString())
                    : await fetchBootstrapItems(titleId, os, bootstrapItemsPerRequest, bootstrapMaxItems, createdLookbackMs);
                const bootstrapMap = new Map(persisted.state);
                const created = [];
                const updated = [];
                const createdSinceTs = Math.max(0, persisted.loaded
                    ? Math.min(window.since, scanStartedAt - createdLookbackMs)
                    : scanStartedAt - createdLookbackMs);
                const updatedSinceTs = window.since;

                for (let it of recent) {
                    const id = it.Id || it.id;
                    if (!id) continue;
                    const prev = persisted.state.get(id) || null;
                    it = preserveKnownTranslations(it, prev?.raw);
                    const {kind, nextHash, createdNotified} = classifyBootstrapItemChange(it, prev, createdSinceTs, updatedSinceTs);
                    const createdWasEmitted = persisted.loaded && kind === "created";
                    if (persisted.loaded && kind === "created") {
                        created.push(it);
                    } else if (persisted.loaded && kind === "updated") {
                        updated.push({
                            id, before: prev ? prev.raw : null, after: it
                        });
                    }
                    bootstrapMap.set(id, {
                        hash: nextHash,
                        raw: it,
                        createdNotified: kind === "created" ? createdWasEmitted : createdNotified
                    });
                }
                eventBus.emit("item.snapshot", {
                    ts: Date.now(), count: recent.length, items: projectCatalogItems(recent)
                });
                if (created.length > 0) {
                    eventBus.emit("item.created", {
                        ts: Date.now(), count: created.length, items: projectCatalogItems(created)
                    });
                }
                if (updated.length > 0) {
                    eventBus.emit("item.updated", {
                        ts: Date.now(), count: updated.length, items: updated.map(pair => ({
                            id: pair.id,
                            before: pair.before ? projectCatalogItem(pair.before) : null,
                            after: projectCatalogItem(pair.after)
                        }))
                    });
                }
                await this.persist(bootstrapMap);
                cursor.commit(scanStartedAt, window);
                this.state = bootstrapMap;
                this.lastRunTs = scanStartedAt;
                this.bootstrapped = true;
                return;
            }

            const sinceTs = window.since;
            const sinceIso = new Date(sinceTs).toISOString();
            const createdSinceTs = Math.max(0, Date.now() - createdLookbackMs);
            const createdSinceIso = new Date(createdSinceTs).toISOString();

            const changed = await requestChangedItems(titleId, os, sinceIso, itemsPerRequest, maxItems, createdSinceIso);
            if (!changed.length) {
                cursor.commit(scanStartedAt, window);
                this.lastRunTs = scanStartedAt;
                return;
            }

            await this.withStateUpdate(async () => {
                const created = [];
                const updated = [];
                const nextState = new Map(this.state);

                for (let it of changed) {
                    const id = it.Id || it.id;
                    if (!id) continue;

                    const prev = this.state.get(id) || null;
                    it = preserveKnownTranslations(it, prev?.raw);
                    const {kind, nextHash, createdNotified} = classifyItemChange(it, prev, sinceTs, createdSinceTs);

                    if (kind === "created") {
                        created.push(it);
                    } else if (kind === "updated") {
                        updated.push({
                            id, before: prev ? prev.raw : null, after: it
                        });
                    }

                    nextState.set(id, {
                        hash: nextHash,
                        raw: it,
                        createdNotified
                    });
                }

                if (created.length > 0) {
                    eventBus.emit("item.created", {
                        ts: Date.now(), count: created.length, items: projectCatalogItems(created)
                    });
                }

                if (updated.length > 0) {
                    eventBus.emit("item.updated", {
                        ts: Date.now(), count: updated.length, items: updated.map(pair => ({
                            id: pair.id,
                            before: pair.before ? projectCatalogItem(pair.before) : null,
                            after: projectCatalogItem(pair.after)
                        }))
                    });
                }

                await this.persist(nextState);
                cursor.commit(scanStartedAt, window);
                this.state = nextState;
                this.lastRunTs = scanStartedAt;
            });
        };

        const runOnce = createNonOverlappingRunner({
            status: this,
            run,
            onError: err => {
                logger.error(`[ItemWatcher] run failed: ${err.stack || err.message}`);
            },
            onSkip: () => logger.debug("[ItemWatcher] previous run still in progress; skipping tick")
        });
        runOnce();
        this.timer = setInterval(runOnce, intervalMs);
        const createdRun = createNonOverlappingRunner({
            status: this.createdLane,
            run: async () => {
                if (!this.bootstrapped || !this.running) return;
                const now = Date.now();
                const since = now - Math.max(overlapMs, 10 * 60000);
                const items = await itemScanContext.run({priority: 4, until: new Date(now).toISOString()}, () =>
                    withDetailPipeline(getTitleId(), os, async (details, pipeline) => {
                        const found = [];
                        for (const field of ["StartDate", "CreationDate"]) {
                            found.push(...await fetchItemsSince(
                                getTitleId(), os, field, new Date(since).toISOString(), itemsPerRequest, maxItems, details, pipeline
                            ));
                        }
                        return found;
                    }));
                await this.commitCreated(items, eventBus, since, now);
            },
            onError: error => logger.error(`[ItemWatcher:created] ${error.message}`)
        });
        this.createdTimer = setInterval(createdRun, Math.max(10000, Number(process.env.ITEM_CREATED_WATCH_INTERVAL_MS) || 15000));
        this.createdTimer.unref?.();
    }

    stop() {
        if (!this.running) return;
        this.running = false;
        if (this.timer) clearInterval(this.timer);
        this.timer = null;
        clearInterval(this.createdTimer);
        this.createdTimer = null;
    }
}

const itemWatcher = new ItemWatcher();
module.exports = {
    itemWatcher,
    _internals: {
        ItemWatcher,
        classifyItemChange,
        parseFallbackOffset,
        makeFallbackOffset,
        shouldFetchNextPage,
        collectPaginatedItems,
        searchItemsPageFallback,
        buildChangedItemRequests,
        classifyBootstrapItemChange,
        serializeState,
        serializedStateRecords,
        deserializeState,
        fetchBootstrapItems,
        requestChangedItems,
        lastModifiedDateOf,
        tsOf,
        getTitleId
    }
};
