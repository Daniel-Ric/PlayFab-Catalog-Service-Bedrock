// -----------------------------------------------------------------------------
//
// File: src/services/salesWatcher.js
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

const path = require("path");
const {readJson, writeJsonAtomic, writeJsonAtomicAsync} = require("../utils/storage");
const {sendPlayFabRequest, getStoreItems, getItemsByIds} = require("../utils/playfab");
const {resolveTitle} = require("../utils/titles");
const {stableHash} = require("../utils/hash");
const {createNonOverlappingRunner} = require("../utils/watcherRun");
const {projectCatalogItem} = require("../utils/projectors");
const logger = require("../config/logger");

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

async function fetchStores(titleId, os) {
    const data = await sendPlayFabRequest(titleId, "Catalog/SearchStores", {}, "X-EntityToken", 2, os, {priority: "background"});
    const raw = data?.Stores || data?.data?.Stores || [];
    return (raw || []).map(x => x?.Store || x).filter(Boolean);
}

async function fetchStoresWithItems(titleId, os, concurrency) {
    const stores = await fetchStores(titleId, os);
    if (!stores.length) return [];
    const out = [];
    for (let i = 0; i < stores.length; i += concurrency) {
        const chunk = stores.slice(i, i + concurrency);
        const res = await Promise.all(chunk.map(async s => {
            if (Array.isArray(s.ItemReferences)) return {Store: s, Items: []};
            const r = await getStoreItems(titleId, s.Id || s.id, os, {priority: "background"});
            return {Store: s, Items: r?.Items || r?.items || []};
        }));
        out.push(...res);
    }
    return out;
}

function pickLocale(obj) {
    if (!obj || typeof obj !== "object") return null;
    return obj["en-US"] || obj["en-GB"] || obj.NEUTRAL || obj.neutral || Object.values(obj)[0] || null;
}

function normDate(v) {
    if (!v) return null;
    const d = new Date(v);
    return Number.isFinite(d.getTime()) ? d.toISOString() : null;
}

function readPriceAmounts(price) {
    return (price?.Prices || []).flatMap(p => (p.Amounts || []).map(a => ({
        currencyId: a.CurrencyId,
        amount: a.Amount
    }))).filter(p => p.currencyId && typeof p.amount === "number");
}

function itemIdFromStoreItem(item) {
    return item?.Item?.Id || item?.Item?.id || item?.ItemId || item?.itemId || item?.Id || item?.id || null;
}

function refsFromStoreAndItems(store, items) {
    if (Array.isArray(store?.ItemReferences) && store.ItemReferences.length) {
        return store.ItemReferences.map(r => ({
            id: r?.Id || r?.id,
            prices: readPriceAmounts(r?.Price)
        })).filter(r => r.id);
    }
    if (!Array.isArray(items)) return [];
    return items.map(i => ({
        id: itemIdFromStoreItem(i),
        prices: readPriceAmounts(i?.Price)
    })).filter(r => r.id);
}

function saleSummary(sale) {
    if (!sale) return null;
    return {
        id: sale.id,
        catalogVersion: sale.catalogVersion,
        title: sale.title,
        description: sale.description,
        startDate: sale.startDate,
        endDate: sale.endDate,
        discountPercent: sale.discountPercent,
        virtualCurrencyPrices: sale.virtualCurrencyPrices,
        realCurrencyPrices: sale.realCurrencyPrices,
        tags: sale.tags,
        platforms: sale.platforms
    };
}

function buildSaleEntry(store, items, itemDetails) {
    const s = store || {};
    const sid = s.Id || s.id || "unknown";
    const dp = s.DisplayProperties || {};
    const refs = refsFromStoreAndItems(s, items);
    const discount = typeof dp.discount === "number" ? Math.round(dp.discount * 100) : null;
    const sale = {
        id: sid,
        catalogVersion: s.CatalogVersion || null,
        title: pickLocale(s.Title) || s.Name || "Unknown Title",
        description: pickLocale(s.Description),
        startDate: normDate(dp.startDate || s.StartDate),
        endDate: normDate(dp.endDate || s.EndDate),
        discountPercent: discount,
        virtualCurrencyPrices: s.VirtualCurrencyPrices || null,
        realCurrencyPrices: s.RealCurrencyPrices || null,
        tags: Array.isArray(s.Tags) ? s.Tags : [],
        platforms: Array.isArray(s.Platforms) ? s.Platforms : [],
        items: refs.map(ref => {
            const detail = itemDetails.get(ref.id) || null;
            return {
                ...projectCatalogItem(detail || {Id: ref.id}),
                id: ref.id,
                availability: detail ? "available" : "unavailable",
                prices: ref.prices,
                sale: null
            };
        })
    };
    const summary = saleSummary(sale);
    sale.items = sale.items.map(item => ({...item, sale: summary}));
    const hash = stableHash({
        sale: summary,
        items: refs.map(ref => ({
            id: ref.id,
            prices: ref.prices.slice().sort((a, b) => {
                const byCurrency = String(a.currencyId).localeCompare(String(b.currencyId));
                return byCurrency || a.amount - b.amount;
            })
        })).sort((a, b) => String(a.id).localeCompare(String(b.id)))
    });
    return {
        id: sid,
        hash,
        count: refs.length,
        sale
    };
}

async function fetchItemDetails(titleId, os, storesWithItems, batchSize, concurrency) {
    const ids = [];
    for (const x of storesWithItems) {
        for (const ref of refsFromStoreAndItems(x.Store, x.Items)) ids.push(ref.id);
    }
    const unique = Array.from(new Set(ids.filter(Boolean)));
    if (!unique.length) return new Map();
    const items = await getItemsByIds(titleId, unique, os, batchSize, concurrency);
    return new Map(items.map(item => [item?.Id || item?.id, item]).filter(pair => pair[0]));
}

function snapshot(storesWithItems, itemDetails, now = Date.now()) {
    const map = new Map();
    for (const x of storesWithItems) {
        const entry = buildSaleEntry(x.Store, x.Items, itemDetails);
        if (entry.sale.startDate && Date.parse(entry.sale.startDate) > now) continue;
        if (entry.sale.endDate && Date.parse(entry.sale.endDate) <= now) continue;
        map.set(entry.id, entry);
    }
    return map;
}

function saleItemKey(item) {
    const id = item?.id || item?.Id || item?.itemId || item?.ItemId || item?.rawItem?.Id || item?.rawItem?.id || null;
    const saleId = item?.sale?.id || item?.sale?.Id || item?.saleId || item?.SaleId || null;
    return `${String(id || "").trim().toLowerCase()}|${String(saleId || "").trim().toLowerCase()}`;
}

function mapSaleItems(items) {
    const map = new Map();
    if (!Array.isArray(items)) return map;
    for (const item of items) {
        const key = saleItemKey(item);
        if (!key || key === "|") continue;
        map.set(key, item);
    }
    return map;
}

function hashSaleItem(item) {
    if (!item || typeof item !== "object") return "";
    const {sale, Sale, __saleChangeType, ...rest} = item;
    return stableHash(rest);
}

function projectSaleEventItems(items, type) {
    return (items || []).map(item => ({...item, __saleChangeType: type}));
}

function diffSaleItems(beforeSale, afterSale) {
    const before = mapSaleItems(beforeSale?.items || []);
    const after = mapSaleItems(afterSale?.items || []);
    const items = [];
    const allKeys = new Set([...Array.from(before.keys()), ...Array.from(after.keys())]);
    for (const key of allKeys) {
        const beforeItem = before.get(key);
        const afterItem = after.get(key);
        if (!beforeItem && afterItem) {
            items.push({...afterItem, __saleChangeType: "created"});
        } else if (beforeItem && !afterItem) {
            items.push({...beforeItem, __saleChangeType: "deleted"});
        } else if (beforeItem && afterItem && hashSaleItem(beforeItem) !== hashSaleItem(afterItem)) {
            items.push({...afterItem, __saleChangeType: "updated"});
        }
    }
    return items;
}

function diff(prev, next) {
    const changes = [];
    const allKeys = new Set([...Array.from(prev.keys()), ...Array.from(next.keys())]);
    for (const k of allKeys) {
        const a = prev.get(k);
        const b = next.get(k);
        if (!a && b) {
            changes.push({
                storeId: k,
                type: "created",
                before: null,
                after: b.sale,
                items: projectSaleEventItems(b.sale.items, "created")
            });
        } else if (a && !b) {
            changes.push({
                storeId: k,
                type: "deleted",
                before: a.sale,
                after: null,
                items: projectSaleEventItems(a.sale.items, "deleted")
            });
        } else if (a && b && a.hash !== b.hash) {
            changes.push({
                storeId: k,
                type: "updated",
                before: a.sale,
                after: b.sale,
                items: diffSaleItems(a.sale, b.sale)
            });
        }
    }
    return changes;
}

function countItemsPerCreator(items) {
    const itemsPerCreator = {};
    for (const item of items) {
        const creator = item.creatorName || item.rawItem?.DisplayProperties?.creatorName || "Unknown";
        itemsPerCreator[creator] = (itemsPerCreator[creator] || 0) + 1;
    }
    return itemsPerCreator;
}

function buildPayload(ts, snap, changes) {
    const sales = {};
    const snapshotItems = [];
    const seenItems = new Set();
    let totalItems = 0;

    for (const entry of snap.values()) {
        const sale = entry.sale;
        if (!sale) continue;
        sales[sale.id] = sale;
        for (const item of sale.items || []) {
            totalItems += 1;
            const itemKey = `${item.id}:${sale.id}`;
            if (!seenItems.has(itemKey)) {
                seenItems.add(itemKey);
                snapshotItems.push(item);
            }
        }
    }
    const items = Array.isArray(changes)
        ? changes.flatMap(change => Array.isArray(change.items) ? change.items : [])
        : snapshotItems;

    return {
        ts,
        stores: snap.size,
        count: items.length,
        totalItems,
        itemsPerCreator: countItemsPerCreator(items),
        sales,
        items,
        ...(Array.isArray(changes) ? {changes} : {})
    };
}

class SalesWatcher {
    constructor(stateFile = process.env.SALES_WATCH_STATE_FILE || path.join(__dirname, "../data/salesWatcherState.json")) {
        this.stateFile = stateFile;
        this.initialized = false;
        this.running = false;
        this.timer = null;
        this.prev = new Map();
        this.missingSnapshots = new Map();
        this.lastRunTs = 0;
    }

    processSnapshot(snap, eventBus, persist = writeJsonAtomic) {
        if (!this.initialized) {
            const saved = readJson(this.stateFile, null);
            if (saved !== null) {
                this.prev = new Map(saved);
                this.initialized = true;
            }
        }
        const ts = Date.now();
        const changes = this.initialized ? diff(this.prev, snap) : null;
        if (changes === null) {
            eventBus.emit("sale.snapshot", buildPayload(ts, snap));
        } else if (changes.length) {
            eventBus.emit("sale.update", buildPayload(ts, snap, changes));
        }
        const commit = () => {
            this.prev = snap;
            this.initialized = true;
            this.lastRunTs = ts;
        };
        if (changes === null || changes.length) {
            const saved = persist(this.stateFile, Array.from(snap));
            if (saved?.then) return saved.then(commit);
        }
        commit();
    }

    stabilizeSnapshot(snap, now = Date.now()) {
        const stable = new Map(snap);
        for (const [id, previous] of this.prev) {
            if (snap.has(id)) {
                this.missingSnapshots.delete(id);
                continue;
            }
            const ended = previous.sale?.endDate && Date.parse(previous.sale.endDate) <= now;
            const misses = (this.missingSnapshots.get(id) || 0) + 1;
            this.missingSnapshots.set(id, misses);
            if (!ended && misses < 2) stable.set(id, previous);
        }
        for (const id of this.missingSnapshots.keys()) if (snap.has(id) || !this.prev.has(id)) this.missingSnapshots.delete(id);
        return stable;
    }

    start(eventBus) {
        if (this.running) return;
        this.running = true;
        const intervalMs = Math.max(10000, parseInt(process.env.SALES_WATCH_INTERVAL_MS || "30000", 10));
        const os = process.env.OS || "iOS";
        const concurrency = Math.max(1, parseInt(process.env.STORE_CONCURRENCY || "4", 10));
        const itemBatchSize = Math.max(1, parseInt(process.env.SALES_WATCH_ITEM_BATCH_SIZE || "100", 10));
        const itemConcurrency = Math.max(1, parseInt(process.env.SALES_WATCH_ITEM_CONCURRENCY || String(concurrency), 10));
        const run = async () => {
            const titleId = getTitleId();
            const storesWithItems = await fetchStoresWithItems(titleId, os, concurrency);
            const itemDetails = await fetchItemDetails(titleId, os, storesWithItems, itemBatchSize, itemConcurrency);
            if (!this.initialized) {
                const saved = readJson(this.stateFile, null);
                if (saved !== null) {
                    this.prev = new Map(saved);
                    this.initialized = true;
                }
            }
            const snap = this.stabilizeSnapshot(snapshot(storesWithItems, itemDetails));
            await this.processSnapshot(snap, eventBus, writeJsonAtomicAsync);
        };
        const runOnce = createNonOverlappingRunner({
            status: this,
            run,
            onError: e => logger.error(`[SalesWatcher] error ${e.message || "err"}`),
            onSkip: () => logger.debug("[SalesWatcher] previous run still in progress; skipping tick")
        });
        runOnce();
        this.timer = setInterval(runOnce, intervalMs);
    }

    stop() {
        if (!this.running) return;
        this.running = false;
        if (this.timer) clearInterval(this.timer);
        this.timer = null;
    }
}

const salesWatcher = new SalesWatcher();
module.exports = {
    salesWatcher,
    _internals: {
        SalesWatcher,
        buildSaleEntry,
        buildPayload,
        diffSaleItems,
        diff,
        refsFromStoreAndItems,
        snapshot
    }
};
