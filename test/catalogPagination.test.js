// -----------------------------------------------------------------------------
//
// File: test/catalogPagination.test.js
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

const test = require("node:test");
const assert = require("node:assert/strict");
const {resolveCatalogBatchLimit, _internals} = require("../src/utils/playfab");
const {withVerifiedCatalogPages, catalogScanKey} = require("../src/utils/catalogReadContext");

function scanPages(pages, previous) {
    let index = 0;
    return withVerifiedCatalogPages(() => _internals.fetchCatalogSearchItemsV2Internal('local', {batchSize: 50, maxBatches: 4}, previous,
        async payload => {
            assert.ok(index < pages.length, 'unexpected extra search');
            assert.equal(payload.Count <= 50, true);
            return pages[index++];
        }, async () => []));
}

test('HTTP validation does not change background callers or their derived keys', async () => {
    const page = {Items: [], ContinuationToken: 'next'};
    const background = async () => {
        assert.equal(catalogScanKey('pf:scan:v2:test'), 'pf:scan:v2:test');
        return _internals.fetchCatalogSearchItemsV2Internal('local', {}, null, async () => page, async () => []);
    };
    const foreground = withVerifiedCatalogPages(async () => {
        await Promise.resolve();
        assert.notEqual(catalogScanKey('pf:scan:v2:test'), 'pf:scan:v2:test');
        await assert.rejects(scanPages([page, page]), {code: 'CATALOG_V2_INVALID_PAGE'});
    });
    const [, result] = await Promise.all([foreground, background()]);
    assert.equal(result.complete, true);
    assert.deepEqual(result.rawItems, []);
    assert.equal(catalogScanKey('pf:scan:v2:test'), 'pf:scan:v2:test');
});

test('a repeating V2 cursor cannot become a complete result, including after a resume', async () => {
    const first = {Items: [{Id: 'one'}], ContinuationToken: 'A'};
    const second = {Items: [{Id: 'two'}], ContinuationToken: 'A'};
    const interrupted = {rawItems: first.Items, seenTokens: ['A'], continuationToken: 'A', scannedHits: 1};
    await assert.rejects(scanPages([first, second]), {status: 503, code: 'CATALOG_V2_INVALID_PAGE'});
    await assert.rejects(scanPages([second], interrupted), {status: 503, code: 'CATALOG_V2_INVALID_PAGE'});
    assert.deepEqual(interrupted.rawItems, first.Items);
});

test('V2 continues on an empty page with a fresh cursor and rejects missing or corrupt hits', async () => {
    const last = {items: [{Item: {Id: 'last'}}]};
    const result = await scanPages([{Items: [], ContinuationToken: 'A'}, last]);
    assert.equal(result.complete, true);
    assert.equal(result.scannedHits, 1);
    assert.deepEqual(result.rawItems, [{Id: 'last'}]);
    for (const page of [{}, {items: null}, {items: [{}]}, {items: [null]}, {Items: [], ContinuationToken: {}}]) {
        await assert.rejects(scanPages([page]), {status: 503, code: 'CATALOG_V2_INVALID_PAGE'});
    }
    assert.equal((await scanPages([{Items: []}])).complete, true);
});

test('V2 bounds empty cursor chains and retains the explicit scan limit', async () => {
    const empty = Array.from({length: 10}, (_, i) => ({Items: [], ContinuationToken: String(i)}));
    await assert.rejects(scanPages(empty), {status: 503, code: 'CATALOG_V2_INVALID_PAGE'});
    const page = await _internals.fetchCatalogSearchItemsV2Internal('local', {batchSize: 1, maxBatches: 1}, null,
        async () => ({Items: [{Id: 'ok'}], ContinuationToken: 'next'}), async () => []);
    assert.equal(page.complete, false);
    assert.equal(page.continuationToken, 'next');
    assert.equal(page.scannedHits, 1);
});

test("catalog pagination covers the complete upstream total by default", () => {
    assert.equal(resolveCatalogBatchLimit(42601, 300, 0), 143);
    assert.equal(resolveCatalogBatchLimit(42601, 300, undefined), 143);
});

test("catalog pagination only truncates when an explicit cap is configured", () => {
    assert.equal(resolveCatalogBatchLimit(42601, 300, 20), 20);
    assert.equal(resolveCatalogBatchLimit(600, 300, 20), 2);
});

test("catalog pagination remains bounded when upstream omits its total", () => {
    assert.equal(resolveCatalogBatchLimit(null, 300, 12), 12);
    assert.ok(resolveCatalogBatchLimit(null, 300, 0) >= 143);
});

test("catalog split boundaries use raw dates even when boundary items are not transformable", () => {
    const bounds = _internals.catalogDateBounds(
        [{Id: "legacy", CreationDate: "2017-01-01T00:00:00Z"}],
        [{Id: "current", CreationDate: "2026-01-01T00:00:00Z"}],
        "CreationDate"
    );

    assert.deepEqual(bounds, {
        oldestMs: Date.parse("2017-01-01T00:00:00Z"),
        newestMs: Date.parse("2026-01-01T00:00:00Z")
    });
});

test("Catalog V2 fallback normalizes legacy date field casing", () => {
    assert.equal(
        _internals.catalogV2Expression("CreationDate ge 2020-01-01T00:00:00Z and LastModifiedDate le 2026-01-01T00:00:00Z"),
        "creationDate ge 2020-01-01T00:00:00Z and lastModifiedDate le 2026-01-01T00:00:00Z"
    );
    assert.equal(_internals.catalogV2Expression("rating/totalcount desc, StartDate desc"), "rating/totalCount desc, startDate desc");
});

test("catalog scans recognize retryable legacy Search failures", () => {
    assert.equal(_internals.isTransientCatalogSearchError({status: 503}), true);
    assert.equal(_internals.isTransientCatalogSearchError({response: {status: 429}}), true);
    assert.equal(_internals.isTransientCatalogSearchError({code: "PLAYFAB_CIRCUIT_OPEN"}), true);
    assert.equal(_internals.isTransientCatalogSearchError({status: 400}), false);
});
