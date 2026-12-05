// -----------------------------------------------------------------------------
//
// File: src/utils/eventPayload.js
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

function creatorNameOf(item) {
    if (!item || typeof item !== "object") return null;
    return item.creatorName
        || item.creator
        || item.DisplayProperties?.creatorName
        || item.displayProperties?.creatorName
        || item.rawItem?.creatorName
        || item.rawItem?.creator
        || item.rawItem?.DisplayProperties?.creatorName
        || item.rawItem?.displayProperties?.creatorName
        || null;
}

function isUpdatedItemListEvent(eventName) {
    return eventName === "item.updated"
        || eventName === "item.content.updated"
        || eventName === "marketplace.pass.updated"
        || eventName === "realms.plus.updated";
}

function addCreatorNamesFromItems(names, items) {
    if (!Array.isArray(items)) return;
    for (const item of items) {
        const creator = creatorNameOf(item);
        if (creator) names.add(String(creator).toLowerCase());
    }
}

function getSaleChangeItems(change) {
    if (!change || typeof change !== "object") return [];
    if (Array.isArray(change.items)) return change.items;
    const type = String(change.type || "").trim().toLowerCase();
    const source = type === "deleted" ? (change.before || change.Before) : (change.after || change.After || change.before || change.Before);
    return Array.isArray(source?.items) ? source.items : [];
}

function getCreatorNamesFromPayload(eventName, payload) {
    if (!payload) return [];
    const names = new Set();
    const ev = String(eventName || "");
    if (ev === "catalog.dev.updated") {
        addCreatorNamesFromItems(names, [...(payload.comparison?.prod || []), ...(payload.comparison?.dev || []), ...(payload.comparison?.stage || [])]);
    }

    if (Array.isArray(payload.items)) {
        if (isUpdatedItemListEvent(ev)) {
            for (const it of payload.items) {
                if (!it) continue;
                const before = it.before || it.previous || null;
                const after = it.after || it.current || null;

                const beforeCreator = creatorNameOf(before);
                const afterCreator = creatorNameOf(after);
                const directCreator = creatorNameOf(it);

                if (beforeCreator) names.add(String(beforeCreator).toLowerCase());
                if (afterCreator) names.add(String(afterCreator).toLowerCase());
                if (directCreator) names.add(String(directCreator).toLowerCase());
            }
        } else if (ev === "item.created" || ev === "item.snapshot" || ev.startsWith("marketplace.pass.") || ev.startsWith("realms.plus.")) {
            addCreatorNamesFromItems(names, payload.items);
        } else if (ev === "sale.snapshot" || ev === "sale.update") {
            addCreatorNamesFromItems(names, payload.items);
        }
    }

    if (ev === "sale.update" && Array.isArray(payload.changes)) {
        for (const change of payload.changes) {
            addCreatorNamesFromItems(names, getSaleChangeItems(change));
        }
    }

    if (ev === "sale.snapshot" && payload.sales && typeof payload.sales === "object") {
        for (const sale of Object.values(payload.sales)) {
            if (!sale || !Array.isArray(sale.items)) continue;
            addCreatorNamesFromItems(names, sale.items);
        }
    }

    if (ev.startsWith("featured.content.")) {
        const lists = [
            payload.addedItemDetails,
            payload.removedItemDetails,
            payload.changedItemDetails,
            payload.items,
            payload.currentItemDetails,
            payload.previousItemDetails,
            payload.addedItems,
            payload.removedItems,
            payload.changedItems
        ];

        for (const list of lists) {
            if (!Array.isArray(list)) continue;
            for (const item of list) {
                const creator = creatorNameOf(item);
                if (creator) names.add(String(creator).toLowerCase());
            }
        }
        if (Array.isArray(payload.changedItemChanges)) {
            for (const change of payload.changedItemChanges) {
                const beforeCreator = creatorNameOf(change?.before);
                const afterCreator = creatorNameOf(change?.after);
                if (beforeCreator) names.add(String(beforeCreator).toLowerCase());
                if (afterCreator) names.add(String(afterCreator).toLowerCase());
            }
        }
    }

    if (ev === "creator.trending" && Array.isArray(payload.leaders)) {
        for (const leader of payload.leaders) {
            if (leader && leader.creator) names.add(String(leader.creator).toLowerCase());
        }
    }

    if (ev === "creator.partners.snapshot" && Array.isArray(payload.partners)) {
        for (const partner of payload.partners) {
            const creator = creatorNameOf(partner);
            if (creator) names.add(String(creator).toLowerCase());
        }
    }

    if (ev === "creator.partners.updated") {
        const lists = [payload.addedPartners, payload.removedPartners, payload.currentPartners, payload.previousPartners];
        for (const list of lists) {
            if (!Array.isArray(list)) continue;
            for (const partner of list) {
                const creator = creatorNameOf(partner);
                if (creator) names.add(String(creator).toLowerCase());
            }
        }
        if (Array.isArray(payload.changedPartners)) {
            for (const change of payload.changedPartners) {
                const beforeCreator = creatorNameOf(change?.before);
                const afterCreator = creatorNameOf(change?.after);
                if (beforeCreator) names.add(String(beforeCreator).toLowerCase());
                if (afterCreator) names.add(String(afterCreator).toLowerCase());
            }
        }
    }

    return Array.from(names);
}

module.exports = {getCreatorNamesFromPayload};
