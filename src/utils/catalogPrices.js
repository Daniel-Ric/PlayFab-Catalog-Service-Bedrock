"use strict";

function amountValue(value) {
    if (typeof value === "string" && value.trim()) value = Number(value);
    return Number.isFinite(value) && value >= 0 ? value : null;
}

function readPriceAmounts(price) {
    const result = [];
    for (const entry of Array.isArray(price?.Prices) ? price.Prices : []) {
        for (const row of Array.isArray(entry?.Amounts) ? entry.Amounts : []) {
            const currencyId = row?.CurrencyId || row?.ItemId || row?.Id;
            const amount = amountValue(row?.Amount);
            if (typeof currencyId === "string" && currencyId.trim() && amount !== null) {
                result.push({currencyId: currencyId.trim(), amount});
            }
        }
    }
    return result;
}

function displayPrice(item) {
    const amount = amountValue((item?.DisplayProperties || item?.displayProperties)?.price);
    return amount === null ? null : {currencyId: "Minecoins", amount};
}

function projectedPriceOptions(item) {
    const options = item?.PriceOptions ?? item?.priceOptions;
    const price = item?.Price ?? item?.price;
    if (!options) return price ?? null;
    if (displayPrice(item) || !Array.isArray(price?.Prices) || !price.Prices.length) return options;
    const original = Array.isArray(options.Prices) ? options.Prices : [];
    return {...options, Prices: [...original, ...price.Prices]};
}

function isActiveWindow(startDate, endDate, now = Date.now()) {
    return (!startDate || Date.parse(startDate) <= now) && (!endDate || now < Date.parse(endDate));
}

function resolvedStore(summary, details) {
    if (!details) return summary;
    return {
        ...summary,
        ...details,
        DisplayProperties: {...summary.DisplayProperties, ...details.DisplayProperties}
    };
}

function itemPrices(item) {
    const prices = [
        displayPrice(item),
        ...readPriceAmounts(item?.PriceOptions ?? item?.priceOptions),
        ...readPriceAmounts(item?.Price ?? item?.price)
    ];
    const seen = new Set();
    return prices.filter(price => {
        if (!price) return false;
        const key = `${price.currencyId}:${price.amount}`;
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
    });
}

function catalogPrice(item) {
    const display = displayPrice(item);
    if (display) return display;
    const options = itemPrices(item);
    if (!options.length || options.some(option => option.amount !== options[0].amount)) return null;
    return options[0];
}

function storeReferences(store, items, itemId) {
    const refs = Array.isArray(store?.ItemReferences) && store.ItemReferences.length ? store.ItemReferences : items;
    const result = [];
    for (const entry of Array.isArray(refs) ? refs : []) {
        const id = entry?.Item?.Id || entry?.Item?.id || entry?.ItemId || entry?.itemId || entry?.Id || entry?.id;
        if (!id || (itemId && id !== itemId)) continue;
        const prices = readPriceAmounts(entry.Price);
        result.push({itemId: id, prices: prices.length ? prices : readPriceAmounts(entry.PriceOptions)});
    }
    return result;
}

module.exports = {
    catalogPrice, itemPrices, readPriceAmounts, storeReferences, projectedPriceOptions, isActiveWindow, resolvedStore
};
