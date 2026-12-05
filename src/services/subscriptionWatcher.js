// -----------------------------------------------------------------------------
//
// File: src/services/subscriptionWatcher.js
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

const fs = require("fs");
const path = require("path");
const logger = require("../config/logger");
const marketplaceService = require("./marketplaceService");
const {resolveTitle} = require("../utils/titles");
const {projectCatalogItem} = require("../utils/projectors");
const {sanitizeCatalogItem, sensitiveEventFieldsEnabled} = require("../utils/catalogSanitizer");
const {createNonOverlappingRunner} = require("../utils/watcherRun");
const {readJson, writeJsonAtomicAsync} = require("../utils/storage");
const {stableHash} = require("../utils/hash");
const {
    SUBSCRIPTION_DEFS,
    isSubscriptionActive,
    getItemSubscriptionInfo,
    itemDisplayProperties,
    itemTags,
    subscriptionEventName
} = require("../utils/marketplaceSubscriptions");

const DEFAULT_STATE_FILE = path.join(__dirname, "../data/subscriptionWatcherState.json");

function getAlias() {
    const alias = (process.env.FEATURED_PRIMARY_ALIAS || process.env.DEFAULT_ALIAS || "").trim();
    if (alias) {
        try {
            resolveTitle(alias);
            return alias;
        } catch {
        }
    }
    return "prod";
}

function stateFilePath() {
    return process.env.SUBSCRIPTION_WATCH_STATE_FILE || DEFAULT_STATE_FILE;
}

function itemId(item) {
    return item?.Id || item?.id || null;
}

function itemImages(item) {
    if (Array.isArray(item?.Images)) return item.Images;
    if (Array.isArray(item?.images)) return item.images;
    return [];
}

function lastModifiedDateOf(item) {
    return item?.LastModifiedDate || item?.lastModifiedDate || null;
}

function startDateOf(item) {
    return item?.StartDate || item?.startDate || null;
}

function creationDateOf(item) {
    return item?.CreationDate || item?.creationDate || null;
}

function hashSubscriptionItem(item, subscriptionKey) {
    const core = {
        Id: itemId(item),
        Title: item?.Title || item?.title,
        Description: item?.Description || item?.description,
        Tags: itemTags(item).map(tag => String(tag).toLowerCase()).sort(),
        ContentType: item?.ContentType || item?.contentType,
        Platforms: item?.Platforms || item?.platforms,
        Images: itemImages(item).map(i => [i.Tag || i.tag, i.Type || i.type, i.Url || i.url]),
        DisplayProperties: itemDisplayProperties(item),
        LastModifiedDate: lastModifiedDateOf(item),
        StartDate: startDateOf(item),
        CreationDate: creationDateOf(item),
        subscription: getItemSubscriptionInfo(item, subscriptionKey)
    };
    return stableHash(core);
}

function sanitizeWatcherItem(item) {
    return sanitizeCatalogItem(item, {exposeSensitive: sensitiveEventFieldsEnabled()});
}

function serializeState(state, memberships = {}) {
    const out = {};
    for (const key of Object.keys(SUBSCRIPTION_DEFS)) {
        const entries = state[key] instanceof Map ? state[key] : new Map();
        out[key] = Array.from(entries.values()).filter(item => itemId(item)).map(sanitizeWatcherItem);
    }
    out.__memberships = memberships;
    return out;
}

function deserializeState(raw) {
    const state = {};
    for (const key of Object.keys(SUBSCRIPTION_DEFS)) {
        state[key] = new Map();
        const items = Array.isArray(raw?.[key]) ? raw[key] : [];
        for (const item of items) {
            const id = itemId(item);
            if (id) state[key].set(id, sanitizeWatcherItem(item));
        }
    }
    return state;
}

function loadPersistedState() {
    try {
        const filePath = stateFilePath();
        if (!fs.existsSync(filePath)) return {state: deserializeState({}), loaded: false};
        const raw = readJson(filePath, {});
        return {state: deserializeState(raw), memberships: raw.__memberships || {}, loaded: true};
    } catch (err) {
        logger.warn(`[SubscriptionWatcher] failed to load state file: ${err.message}`);
        throw err;
    }
}

async function savePersistedState(state, memberships = {}) {
    try {
        await writeJsonAtomicAsync(stateFilePath(), serializeState(state, memberships));
    } catch (err) {
        logger.warn(`[SubscriptionWatcher] failed to save state file: ${err.message}`);
        throw err;
    }
}

function diffSubscriptionItems(previousMap, currentItems, subscriptionKey) {
    const currentMap = new Map();
    for (const item of currentItems || []) {
        const id = itemId(item);
        if (id) currentMap.set(id, item);
    }

    const added = [];
    const removed = [];
    const updated = [];

    for (const [id, item] of currentMap.entries()) {
        const previous = previousMap ? previousMap.get(id) : null;
        if (!previous) {
            added.push(item);
            continue;
        }
        if (hashSubscriptionItem(previous, subscriptionKey) !== hashSubscriptionItem(item, subscriptionKey)) {
            updated.push({id, before: previous, after: item});
        }
    }

    if (previousMap) {
        for (const [id, item] of previousMap.entries()) {
            if (!currentMap.has(id)) removed.push(item);
        }
    }

    return {currentMap, added, removed, updated};
}

function activeMembershipIds(items, key, now = Date.now()) {
    return [...items].filter(item => isSubscriptionActive(item, key, now)).map(itemId).filter(Boolean).sort();
}

function diffActiveMembership(previousItems, currentItems, key, checkpoint, now = Date.now()) {
    const before = new Set(checkpoint?.ids || activeMembershipIds(previousItems.values(), key, now));
    const ids = activeMembershipIds(currentItems.values(), key, now);
    const after = new Set(ids);
    return {
        checkpoint: {ids, evaluatedAt: now},
        added: ids.filter(id => !before.has(id)).map(id => currentItems.get(id)),
        removed: [...before].filter(id => !after.has(id)).map(id => previousItems.get(id) || currentItems.get(id)).filter(Boolean)
    };
}

function projectSubscriptionItem(item, subscriptionKey) {
    return {
        ...projectCatalogItem(item),
        subscription: getItemSubscriptionInfo(item, subscriptionKey)
    };
}

function projectSubscriptionItems(items, subscriptionKey) {
    return (items || []).map(item => projectSubscriptionItem(item, subscriptionKey));
}

function projectRemovedSubscriptionItems(items, subscriptionKey) {
    return projectSubscriptionItems(items, subscriptionKey);
}

function projectUpdatedSubscriptionItems(items, subscriptionKey) {
    return (items || []).map(item => ({
        id: item.id,
        before: item.before ? projectSubscriptionItem(item.before, subscriptionKey) : null,
        after: item.after ? projectSubscriptionItem(item.after, subscriptionKey) : null
    }));
}

function isTransientSubscriptionError(err) {
    if (err?.retryable === true) return true;
    if ([408, 425, 429, 500, 502, 503, 504].includes(Number(err?.status))) return true;
    return ["ECONNABORTED", "ECONNRESET", "ETIMEDOUT"].includes(err?.code);
}

class SubscriptionWatcher {
    constructor() {
        this.running = false;
        this.timer = null;
        this.state = deserializeState({});
        this.bootstrapped = false;
        this.suppressInitialChanges = true;
        this.memberships = {};
    }

    async applyMembership(key, currentMap, eventBus, now = Date.now()) {
        const previous = this.state[key] || new Map();
        const change = diffActiveMembership(previous, currentMap, key, this.memberships[key], now);
        const def = SUBSCRIPTION_DEFS[key];
        for (const action of ["added", "removed"]) {
            if (!change[action].length || this.suppressInitialChanges) continue;
            eventBus.emit(subscriptionEventName(key, action), {
                ts: now, subscription: {key: def.key, label: def.label, tag: def.tag},
                count: change[action].length, items: projectSubscriptionItems(change[action], key)
            });
        }
        const nextState = {...this.state, [key]: currentMap};
        const nextMemberships = {...this.memberships, [key]: change.checkpoint};
        await savePersistedState(nextState, nextMemberships);
        this.state = nextState;
        this.memberships = nextMemberships;
    }

    hasDueMembership(now = Date.now()) {
        if (!this.bootstrapped) return false;
        return Object.keys(SUBSCRIPTION_DEFS).some(key => {
            const change = diffActiveMembership(this.state[key], this.state[key], key, this.memberships[key], now);
            return change.added.length || change.removed.length;
        });
    }

    start(eventBus) {
        if (this.running) return;
        this.running = true;

        const intervalMs = Math.max(10000, parseInt(process.env.SUBSCRIPTION_WATCH_INTERVAL_MS || "300000", 10));

        const run = async () => {
            const alias = getAlias();

            if (!this.bootstrapped) {
                const persisted = loadPersistedState();
                this.state = persisted.state;
                this.memberships = persisted.memberships || {};
                this.bootstrapped = true;
                this.suppressInitialChanges = !persisted.loaded;
            }

            for (const key of Object.keys(SUBSCRIPTION_DEFS)) {
                const change = diffActiveMembership(this.state[key], this.state[key], key, this.memberships[key]);
                if (change.added.length || change.removed.length) await this.applyMembership(key, this.state[key], eventBus);
            }
            let successfulRefreshes = 0;
            for (const key of Object.keys(SUBSCRIPTION_DEFS)) {
                const def = SUBSCRIPTION_DEFS[key];
                let items;
                try {
                    items = await marketplaceService.fetchSubscriptionItems(alias, key, {});
                } catch (err) {
                    if (!isTransientSubscriptionError(err)) throw err;
                    logger.warn("[SubscriptionWatcher] refresh deferred after transient upstream error; keeping previous snapshot");
                    continue;
                }
                const previous = this.state[key] || new Map();
                const {currentMap, updated} = diffSubscriptionItems(previous, items, key);

                eventBus.emit(subscriptionEventName(key, "snapshot"), {
                    ts: Date.now(),
                    subscription: {key: def.key, label: def.label, tag: def.tag},
                    count: items.length,
                    items: projectSubscriptionItems(items, key)
                });

                if (updated.length && !this.suppressInitialChanges) {
                    eventBus.emit(subscriptionEventName(key, "updated"), {
                        ts: Date.now(),
                        subscription: {key: def.key, label: def.label, tag: def.tag},
                        count: updated.length,
                        items: projectUpdatedSubscriptionItems(updated, key)
                    });
                }
                await this.applyMembership(key, currentMap, eventBus);
                successfulRefreshes += 1;
            }

            if (successfulRefreshes > 0) {
                this.suppressInitialChanges = false;
            } else {
                throw new Error('No subscription list could be refreshed; keeping previous memberships.');
            }
        };

        const runOnce = createNonOverlappingRunner({
            status: this,
            run,
            onError: err => logger.error(`[SubscriptionWatcher] run failed: ${err.stack || err.message}`),
            onSkip: () => logger.debug("[SubscriptionWatcher] previous run still in progress; skipping tick")
        });
        runOnce();
        this.timer = setInterval(runOnce, intervalMs);
        this.membershipTimer = setInterval(() => {
            if (this.hasDueMembership()) runOnce();
        }, 1000);
        this.membershipTimer.unref?.();
    }

    stop() {
        if (!this.running) return;
        this.running = false;
        if (this.timer) clearInterval(this.timer);
        this.timer = null;
        clearInterval(this.membershipTimer);
        this.membershipTimer = null;
    }
}

const subscriptionWatcher = new SubscriptionWatcher();

module.exports = {
    subscriptionWatcher,
    _internals: {
        SubscriptionWatcher,
        activeMembershipIds,
        diffActiveMembership,
        deserializeState,
        diffSubscriptionItems,
        hashSubscriptionItem,
        isTransientSubscriptionError,
        projectRemovedSubscriptionItems,
        projectSubscriptionItems,
        projectUpdatedSubscriptionItems,
        serializeState
    }
};
