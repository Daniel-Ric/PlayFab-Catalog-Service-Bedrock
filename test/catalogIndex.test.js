const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {createScan, scanCatalog} = require('../src/services/catalogPartitionScanner');
const {CatalogOfferIndex, projectOffer} = require('../src/services/catalogOfferIndex');
const {CatalogIndexStore} = require('../src/services/catalogIndexStore');

function upstream(rows) {
    const tokens = new Map(); let sequence = 0;
    return async payload => {
        assert.equal(payload.Count, 50);
        const field = payload.Filter.split(' ')[0];
        const lower = payload.Filter.match(/ ge ([^ ]+)/)?.[1];
        const upper = payload.Filter.match(/ lt ([^ ]+)/)?.[1];
        const idLower = payload.Filter.match(/Id ge '([^']+)'/)?.[1];
        const idUpper = payload.Filter.match(/Id lt '([^']+)'/)?.[1];
        const selected = rows.filter(row => (payload.Filter.includes('eq null') ? row[field] == null
            : row[field] != null && (!lower || row[field] >= lower) && row[field] < upper)
            && (!idLower || row.Id >= idLower) && (!idUpper || row.Id < idUpper));
        if (payload.OrderBy === 'Id asc') selected.sort((a, b) => a.Id.localeCompare(b.Id));
        const token = payload.ContinuationToken && tokens.get(payload.ContinuationToken);
        if (payload.ContinuationToken) assert.equal(token.filter, payload.Filter);
        const offset = token?.offset || 0;
        if (offset > 10000) throw new Error('Skip must be between 0 and 10000, inclusively');
        const items = selected.slice(offset, offset + 50);
        let next;
        if (offset + 50 < selected.length) { next = `opaque-${++sequence}`; tokens.set(next, {filter: payload.Filter, offset: offset + 50}); }
        return {Items: items, ContinuationToken: next};
    };
}
const row = (id, extra = {}) => ({Id: String(id), ContentType: 'MarketplaceDurableCatalog_V1.2',
    CreationDate: '2020-02-01T00:00:00.000Z', Tags: ['skinpack'], Title: {NEUTRAL: `Offer ${id}`},
    DisplayProperties: {creatorName: 'Creator', price: 0}, ...extra});

test('partitioned scan crosses 10,050, includes null dates, and resumes with opaque tokens', async () => {
    const rows = Array.from({length: 12050}, (_, i) => row(i, {CreationDate: new Date(Date.UTC(2020, 0, 1) + i * 2000000).toISOString()}));
    rows.push(row('null', {CreationDate: null}));
    const ids = new Set(); const fetchPage = upstream(rows);
    let state = createScan({now: Date.UTC(2021, 0, 1)});
    const commit = async (checkpoint, items) => { items.forEach(item => ids.add(item.Id)); state = JSON.parse(JSON.stringify(checkpoint)); };
    await scanCatalog({state, fetchPage, commit, maxPages: 13});
    assert.equal(state.status, 'partial');
    await scanCatalog({state, fetchPage, commit});
    assert.equal(state.status, 'complete');
    assert.equal(ids.size, rows.length);
});

test('dense timestamps and null partitions fail explicitly instead of claiming completion', async () => {
    for (const partition of [{from: '2020-01-01T00:00:00.000Z', to: '2020-01-01T00:00:00.001Z'}, {nullDate: true}]) {
        const state = createScan(); state.pending = [{...partition, pages: 200, seen: [], token: 'opaque'}];
        await scanCatalog({state, fetchPage: async () => { throw new Error('must not call'); }, commit: async () => {}});
        assert.equal(state.error.reason, 'unsplittable_partition');
        assert.equal(state.status, 'partial');
    }
});

test('live-verified ID intervals complete dense equal timestamps and null-date groups', async () => {
    for (const date of ['0001-01-01T00:00:00Z', null]) {
        const rows = Array.from({length: 11050}, (_, i) => row(String(i).padStart(8, '0'), {CreationDate: date}));
        const state = createScan({now: Date.UTC(2021, 0, 1)}), ids = new Set();
        await scanCatalog({state, fetchPage: upstream(rows), commit: async (_, page) => page.forEach(item => ids.add(item.Id))});
        assert.equal(state.status, 'complete');
        assert.equal(ids.size, rows.length);
        assert.ok(state.completed > 1);
    }
});

test('repeated cursor preserves rows and stays partial', async () => {
    const state = createScan(); let calls = 0, count = 0;
    await scanCatalog({state, fetchPage: async () => ({Items: [row(++calls)], ContinuationToken: 'same'}),
        commit: async (_, rows) => { count += rows.length; }});
    assert.equal(count, 2); assert.equal(state.error.reason, 'cursor_repeated');
});

test('offer scope, primary category and contained packs remain distinct; missing images retained', () => {
    const items = [row('skin'), row('world', {Tags: ['worldtemplate'], DisplayProperties: {packIdentity: [{type: 'skinpack'}]}}),
        row('persona', {ContentType: 'PersonaDurable'}), row('shell', {ContentType: 'shell_MarketplaceDurableCatalog_V1.2'}), row('content', {ContentType: 'skinpack'})].map(raw => projectOffer(raw));
    const index = new CatalogOfferIndex({id: 'snapshot', updatedAt: new Date().toISOString(), items});
    assert.equal(index.query({category: 'skinpack'}).items.length, 1);
    assert.equal(index.query({packType: 'skinpack'}).items[0].Id, 'world');
    assert.deepEqual(index.stats().scopes, {marketplace: 2, persona: 1, raw: 2});
});

test('2500 creator items transfer once, cursors bind query and snapshot', () => {
    const index = new CatalogOfferIndex({id: 'one', updatedAt: new Date().toISOString(), items: Array.from({length: 2500}, (_, i) => projectOffer(row(i)))});
    let cursor, count = 0, requests = 0;
    do { const page = index.query({creator: 'Creator', limit: 1000, cursor}); count += page.items.length; cursor = page.pagination.nextCursor; requests++; } while (cursor);
    assert.equal(count, 2500); assert.equal(requests, 3);
    const first = index.query({limit: 24});
    assert.throws(() => index.query({limit: 24, creator: 'different', cursor: first.pagination.nextCursor}), /match query/);
    index.snapshot.id = 'two';
    assert.throws(() => index.query({limit: 24, cursor: first.pagination.nextCursor}), /snapshot changed/);
});

test('durable restart resumes and failed refresh retains the old complete snapshot', async () => {
    const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'catalog-index-test-'));
    try {
        const fetchPage = upstream([row('one'), row('two')]);
        const store = new CatalogIndexStore({directory, fetchPage, now: () => Date.UTC(2021, 0, 1)});
        await store.sync({maxPages: 5});
        const resumed = new CatalogIndexStore({directory, fetchPage, now: () => Date.UTC(2021, 0, 1)});
        await resumed.sync();
        assert.equal(resumed.index.query().items.length, 2);
        const failing = new CatalogIndexStore({directory, fetchPage: async () => { throw new Error('offline'); }, now: () => Date.UTC(2021, 0, 3)});
        await failing.sync();
        assert.equal(failing.coverage().status, 'stale');
        assert.equal(failing.index.query().items.length, 2);
        assert.equal(failing.coverage().sync.lastError.reason, 'upstream_error');
    } finally { fs.rmSync(directory, {recursive: true, force: true}); }
});

for (const damage of ['missing', 'empty', 'malformed', 'substituted']) {
    test(`${damage} scan fragment cannot archive valid offers and the next import can recover`, async t => {
        const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'catalog-fragment-'));
        t.after(() => fs.rmSync(directory, {recursive: true, force: true}));
        const rows = [row('one'), row('two')];
        const options = {directory, fetchPage: upstream(rows), now: () => Date.UTC(2021, 0, 3)};
        const store = new CatalogIndexStore(options);
        const original = await store.sync();
        await store.sync({maxPages: 12});
        const fragment = path.join(directory, store.state.id, '1.json');
        const projected = JSON.parse(fs.readFileSync(fragment, 'utf8'));
        assert.equal(projected.length, 2);
        if (damage === 'missing') fs.unlinkSync(fragment);
        if (damage === 'empty') fs.writeFileSync(fragment, '[]');
        if (damage === 'malformed') fs.writeFileSync(fragment, '[{');
        if (damage === 'substituted') fs.writeFileSync(fragment, JSON.stringify([projected[0]]));
        const resumed = new CatalogIndexStore(options);
        const failed = await resumed.sync();
        assert.equal(failed.snapshotId, original.snapshotId);
        assert.equal(failed.sync.status, 'partial');
        assert.equal(failed.sync.lastError.reason, 'invalid_scan_fragment');
        assert.deepEqual(new CatalogIndexStore(options).query().items.map(i => i.Id), ['one', 'two']);
        rows.push(row('three'));
        const recovered = await resumed.sync();
        assert.equal(recovered.sync.status, 'complete');
        assert.notEqual(recovered.snapshotId, original.snapshotId);
        assert.equal(resumed.query().meta.total, 3);
    });
}

test('browse preserves subscription dates after reloading the catalog snapshot', async t => {
    const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'catalog-subscriptions-'));
    t.after(() => fs.rmSync(directory, {recursive: true, force: true}));
    const dates = {
        csbStartDate: '2025-05-06T17:00:00Z', csbEndDate: '2027-05-04T17:00:00Z',
        realmsPlusStartDate: '2025-06-03T17:00:00Z', realmsPlusEndDate: '2027-06-01T17:00:00Z'
    };
    const offer = row('pass', {Tags: ['skinpack', 'csb', 'realms_plus'], DisplayProperties: dates});
    const options = {directory, fetchPage: upstream([offer])};
    await new CatalogIndexStore(options).sync();
    const [item] = new CatalogIndexStore(options).query({}).items;
    assert.deepEqual(item.DisplayProperties, dates);
});

test('empty deltas advance the durable horizon without rebuilding the catalog or invalidating cursors', async t => {
    const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'catalog-empty-'));
    t.after(() => fs.rmSync(directory, {recursive: true, force: true}));
    let now = Date.UTC(2026, 11, 20);
    const rows = [row('one'), row('two')];
    const options = {directory, fetchPage: upstream(rows), now: () => now};
    const store = new CatalogIndexStore(options);
    const first = await store.sync();
    const cursor = store.query({limit: 1}).pagination.nextCursor;
    const file = path.join(directory, 'snapshot.json');
    const before = fs.readFileSync(file, 'utf8');
    now += 3600000;
    const updated = await store.sync({incremental: true});
    assert.equal(updated.snapshotId, first.snapshotId);
    assert.equal(updated.asOf, new Date(now).toISOString());
    assert.equal(fs.readFileSync(file, 'utf8'), before);
    const restarted = new CatalogIndexStore(options);
    assert.equal(restarted.coverage().asOf, updated.asOf);
    assert.equal(restarted.coverage().sync.lastFullScanAt, first.asOf);
    now += 180000;
    assert.equal(restarted.query({limit: 1, cursor}).items[0].Id, 'two');
    rows.push(row('new', {LastModifiedDate: new Date(now - 100).toISOString()}));
    const changed = await restarted.sync({incremental: true});
    assert.notEqual(changed.snapshotId, first.snapshotId);
    const reader = new CatalogIndexStore(options);
    assert.equal(reader.query().meta.total, 3);
    const retained = reader.query({limit: 1, cursor});
    assert.equal(retained.coverage.snapshotId, first.snapshotId);
    assert.equal(retained.coverage.asOf, updated.asOf);
    assert.equal(retained.coverage.updatedAt, updated.updatedAt);
    assert.equal(retained.items[0].Id, 'two');
    now += 121000;
    await restarted.sync();
    assert.throws(() => reader.query({limit: 1, cursor}), {status: 409});
    assert.equal(fs.readdirSync(path.join(directory, 'snapshots')).some(file => file.includes(first.snapshotId)), false);
});

test('small deltas share unchanged records and keep the last paged reader until expiry', async t => {
    const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'catalog-shared-'));
    t.after(() => fs.rmSync(directory, {recursive: true, force: true}));
    let now = Date.UTC(2026, 11, 20);
    const rows = [row('one'), row('two'), row('three')];
    const store = new CatalogIndexStore({directory, fetchPage: upstream(rows), now: () => now});
    await store.sync();
    const original = store.index;
    const oldSnapshot = JSON.stringify(original.snapshot);
    const old = store.query({limit: 1});
    const follow = {limit: 1, cursor: old.pagination.nextCursor};
    const expected = original.query(follow);
    now += 60000;
    rows[1] = row('two', {Title: {NEUTRAL: 'Revised'}, LastModifiedDate: new Date(now - 100).toISOString()});
    await store.sync({incremental: true});
    assert.equal(JSON.stringify(original.snapshot), oldSnapshot);
    assert.equal(store.index.items.find(item => item.Id === 'two').Title.NEUTRAL, 'Revised');
    assert.ok(store.index.snapshot.items.find(item => item.Id === 'one') === original.snapshot.items.find(item => item.Id === 'one'),
        'an unchanged record was copied during the incremental merge');
    assert.deepEqual(store.query(follow), expected);
    assert.ok(store.retainedIndex === original, 'reparsed the previous snapshot to serve an in-flight cursor');
    now += 120001;
    assert.throws(() => store.query(follow), {status: 409});
});

test('a malformed optional watermark cannot prevent reading a verified snapshot', async t => {
    const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'catalog-horizon-'));
    t.after(() => fs.rmSync(directory, {recursive: true, force: true}));
    let now = Date.UTC(2026, 11, 20);
    const options = {directory, fetchPage: upstream([row('offer')]), now: () => now};
    const writer = new CatalogIndexStore(options);
    const first = await writer.sync();
    now += 3600000;
    await writer.sync({incremental: true});
    fs.writeFileSync(path.join(directory, 'snapshots', first.snapshotId + '.watermark.json'), '{');
    const reader = new CatalogIndexStore(options);
    assert.equal(reader.query().items[0].Id, 'offer');
    assert.equal(reader.coverage().asOf, first.asOf);
    await reader.sync({incremental: true});
    assert.equal(new CatalogIndexStore(options).coverage().asOf, new Date(now).toISOString());
});

test('one sort extracts its date keys once per offer and can serve another page size', () => {
    let reads = 0;
    const items = ['b','c','a','d','e','f','g','h'].map((id, i) => ({
        ...projectOffer(row(id)),
        get StartDate() { reads++; return i === 3 ? 'invalid' : i % 2 ? '2026-03-01' : '2026-01-01'; }
    }));
    const index = new CatalogOfferIndex({id: 'same', items});
    reads = 0;
    const page = index.query({limit: 2});
    assert.deepEqual(page.items.map(i => i.Id), ['c', 'f']);
    assert.ok(reads <= items.length, 'reparsed dates for each comparison');
    const firstReads = reads;
    assert.deepEqual(index.query({limit: 8}).items.map(i => i.Id), ['c','f','h','a','b','e','g','d']);
    assert.equal(reads, firstReads);
    assert.throws(() => index.query({limit: 8, cursor: page.pagination.nextCursor}), {status: 400});
});

test('moving windows reuse only equivalent orders and keep cursor dates exact', () => {
    const t = Date.UTC(2026, 11, 12);
    const iso = n => new Date(t + n).toISOString();
    const items = [0, 0, 1, 200, 201, 202].map((n,i) => projectOffer(row(i, {
        StartDate: i === 1 ? null : iso(n), CreationDate: iso(n), Rating: {TotalCount: 1}
    })));
    items.push(projectOffer(row(6, {StartDate:'invalid'})));
    const index = new CatalogOfferIndex({id:'s', items});
    const query = (lo, hi, extra = {}) => ({sort:'popular', startDateFrom:iso(lo), startDateTo:iso(hi), limit:2, ...extra});
    const one = index.query(query(0,100));
    const two = index.query(query(0,199));
    assert.equal(index.cache.size, 1, 'repeated a full filter and sort inside an empty interval');
    assert.equal(two.meta.total, 3);
    assert.deepEqual(two.items.map(i => i.Id), ['0','1']);
    assert.notEqual(one.pagination.nextCursor, two.pagination.nextCursor);
    assert.throws(() => index.query(query(0,199,{cursor:one.pagination.nextCursor})), {status:400});
    assert.equal(index.query(query(0,200)).meta.total, 4);
    assert.deepEqual(index.query(query(1,200)).items.map(i => i.Id), ['2','3']);
    assert.deepEqual(index.query(query(200,201)).items.map(i => i.Id), ['3','4']);
    assert.equal(index.query(query(1,200,{scope:'persona'})).meta.total,0);
    assert.equal(index.query(query(1,200,{archived:true})).meta.total,0);
    assert.equal(index.query(query(1,200,{category:'addon'})).meta.total,0);
});

test('statistics reuse the same snapshot counts, keeping freshness and response objects independent', () => {
    let now = Date.UTC(2026,11,1), reads = 0;
    const item = {...projectOffer(row('live')), get archived() { reads++; return false; }};
    const index = new CatalogOfferIndex({items:[item],updatedAt:new Date(now).toISOString()}, {now:()=>now});
    const a = index.stats();
    const count = reads;
    a.scopes.marketplace = 42;
    now += 28*3600000;
    const b = index.stats();
    assert.deepEqual(b.scopes, {marketplace:1});
    assert.equal(b.coverage.status, 'stale');
    assert.equal(reads, count, 'rescanned the entire catalog for unchanged stats');
});

test('home is bounded and limits one creator per block', () => {
    const index = new CatalogOfferIndex({id: 'home', updatedAt: new Date().toISOString(), items: Array.from({length: 300}, (_, i) => projectOffer(row(i)))});
    for (const block of Object.values(index.home().blocks)) assert.ok(block.length <= 3);
});

test('read replicas refresh import progress before the first snapshot is published', async () => {
    const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'catalog-reader-test-'));
    try {
        const writer = new CatalogIndexStore({directory, fetchPage: upstream([row('one')])});
        const reader = new CatalogIndexStore({directory, fetchPage: async () => { throw new Error('read only'); }});
        await writer.sync({maxPages: 2});
        reader.refreshReader();
        assert.equal(reader.coverage().sync.pages, 2);
        assert.equal(reader.coverage().status, 'partial');
    } finally { fs.rmSync(directory, {recursive: true, force: true}); }
});

test('a warm replica keeps its last complete generation as stale while replacement is missing or damaged', t => {
    const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'catalog-replica-test-'));
    t.after(() => fs.rmSync(directory, {recursive: true, force: true}));
    const file = path.join(directory, 'snapshot.json');
    const stamp = new Date().toISOString();
    const write = id => fs.writeFileSync(file, JSON.stringify({id, updatedAt: stamp, horizon: stamp, items: [projectOffer(row(id))]}));
    write('previous');
    const store = new CatalogIndexStore({directory});
    for (const text of [null, '{', '{}', '{"id":"new","items":[{}]}']) {
        if (text === null) fs.unlinkSync(file);
        else fs.writeFileSync(file, text);
        store.lastReadCheck = 0;
        store.refreshReader();
        const page = store.query();
        assert.deepEqual(page.items.map(item => item.Id), ['previous']);
        assert.equal(page.coverage.status, 'stale');
        assert.equal(store.coverage().reason, 'snapshot_read_failed');
    }
    write('repaired');
    store.lastReadCheck = 0;
    store.refreshReader();
    assert.equal(store.coverage().status, 'complete');
    assert.equal(store.coverage().snapshotId, 'repaired');
});

test('an invalid retained file expires the cursor instead of serving an empty or unrelated page', t => {
    const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'catalog-retained-test-'));
    t.after(() => fs.rmSync(directory, {recursive: true, force: true}));
    const id = require('node:crypto').randomUUID();
    const snapshot = {id, updatedAt: new Date().toISOString(), items: ['a','b'].map(key => projectOffer(row(key)))};
    const cursor = new CatalogOfferIndex(snapshot).query({limit: 1}).pagination.nextCursor;
    fs.mkdirSync(path.join(directory, 'snapshots'));
    fs.writeFileSync(path.join(directory, 'snapshot.json'), JSON.stringify({...snapshot, id: 'new'}));
    const store = new CatalogIndexStore({directory});
    for (const text of ['{', JSON.stringify({id, items: null})]) {
        fs.writeFileSync(path.join(directory, 'snapshots', id + '.json'), text);
        assert.throws(() => store.query({limit: 1, cursor}), {status: 409});
    }
});

test('sorts neutral title variants consistently and keeps unknown prices last', () => {
    const items = [row('z', {Title: {neutral: 'Zulu'}, DisplayProperties: {creatorName: 'Creator', price: 10}}),
        row('a', {Title: {NEUTRAL: 'Alpha'}, DisplayProperties: {creatorName: 'Creator'}})].map(item => projectOffer(item));
    const index = new CatalogOfferIndex({id: 'sort', updatedAt: new Date().toISOString(), items});
    assert.equal(index.query({sort: 'title'}).items[0].Id, 'a');
    assert.equal(index.query({sort: 'price', dir: 'desc'}).items[0].Id, 'z');
});

test('creator names never expand through shared upload accounts, including existing snapshots', () => {
    const items = [
        {...projectOffer(row('hive')), creatorId: 'shared', creatorAliases: ['The Hive', 'TheHive'], DisplayProperties: {creatorName: 'The Hive'}},
        {...projectOffer(row('minecraft')), creatorId: 'shared', creatorAliases: ['Minecraft'], DisplayProperties: {creatorName: 'Minecraft'}},
        {...projectOffer(row('hive-server', {ContentType: '3PServerContentDurable'})), creatorId: 'hive-account', creatorAliases: ['The Hive'], DisplayProperties: {creatorName: 'The Hive'}}
    ];
    const index = new CatalogOfferIndex({id: 'existing', updatedAt: new Date().toISOString(), items});
    assert.deepEqual(index.query({creator: 'TheHive', scope: 'offers'}).items.map(i => i.Id).sort(), ['hive', 'hive-server']);
    assert.deepEqual(index.query({creatorId: 'shared', creator: 'The Hive'}).items.map(i => i.Id), ['hive']);
    assert.equal(index.query({creatorId: 'shared'}).items.length, 2);
    assert.equal(index.query({creator: 'unknown'}).meta.total, 0);
});

test('incremental scans discover releases with old modification dates and retain pending full scans', async () => {
    const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'catalog-freshness-test-'));
    let now = Date.UTC(2026, 8, 19);
    const rows = [row('old'), row('other')];
    try {
        const store = new CatalogIndexStore({directory, now: () => now, fetchPage: upstream(rows)});
        await store.sync();
        const first = store.query({limit: 1});
        const firstId = first.coverage.snapshotId;
        now += 60000;
        await store.sync({maxPages: 12});
        const fullId = store.state.id;
        now += 1000;
        rows[0] = row('old', {Title: {NEUTRAL: 'Updated'}, LastModifiedDate: new Date(now - 1).toISOString()});
        rows.push(row('released', {StartDate: new Date(now - 1000).toISOString(), LastModifiedDate: '2020-01-01T00:00:00.000Z'}));
        rows.push(row('created', {CreationDate: new Date(now - 1).toISOString()}));
        await store.sync({incremental: true});
        assert.ok(store.index.query().items.some(i => i.Id === 'released'));
        assert.equal(JSON.parse(fs.readFileSync(path.join(directory, 'checkpoint.json'))).id, fullId);
        assert.equal(fs.existsSync(path.join(directory, fullId)), true);
        const reader = new CatalogIndexStore({directory, now: () => now, fetchPage: upstream(rows)});
        const next = reader.query({limit: 1, cursor: first.pagination.nextCursor});
        assert.equal(next.coverage.snapshotId, firstId);
        assert.equal(next.items.length, 1);
        assert.notEqual(next.items[0].Id, first.items[0].Id);
        now += 1000;
        await store.sync();
        assert.ok(store.index.query().items.some(i => i.Id === 'released'));
        assert.ok(store.index.query().items.some(i => i.Id === 'created'));
        assert.equal(store.index.query().items.find(i => i.Id === 'old').Title.NEUTRAL, 'Updated');
        now += 121000;
        assert.throws(() => store.query({limit: 1, cursor: first.pagination.nextCursor}), /snapshot changed/);
    } finally { fs.rmSync(directory, {recursive: true, force: true}); }
});

test('incremental creation and release partitions preserve their field when split', () => {
    const {splitPartition, partitionFilter} = require('../src/services/catalogPartitionScanner');
    const scan = createScan({now: Date.UTC(2026, 8, 20), since: '2026-09-19T23:45:00.000Z'});
    assert.deepEqual(scan.pending.map(p => p.field || scan.field), ['LastModifiedDate', 'CreationDate', 'StartDate']);
    for (const field of ['StartDate', 'CreationDate']) {
        const partition = scan.pending.find(p => p.field === field);
        const children = splitPartition({...partition, differentDates: true});
        for (const child of children) assert.match(partitionFilter(scan, child), new RegExp(`^${field} ge`));
    }
});

test('piece type filters apply before pagination and bind cursors to the subtype', () => {
    const items = ['persona_capes', 'persona_hood', 'persona_emote', 'persona_capes', ''].map((pieceType, i) =>
        projectOffer(row(i, {ContentType: 'PersonaDurable', DisplayProperties: {pieceType}})));
    const index = new CatalogOfferIndex({id: 'persona', updatedAt: new Date().toISOString(), items});
    const first = index.query({scope: 'persona', pieceType: 'persona_capes', limit: 1});
    assert.equal(first.meta.total, 2);
    assert.equal(first.items[0].DisplayProperties.pieceType, 'persona_capes');
    const second = index.query({scope: 'persona', pieceType: 'persona_capes', limit: 1, cursor: first.pagination.nextCursor});
    assert.equal(second.items.length, 1);
    assert.notEqual(second.items[0].Id, first.items[0].Id);
    assert.equal(second.pagination.hasNext, false);
    assert.throws(() => index.query({scope: 'persona', pieceType: 'persona_emote', limit: 1, cursor: first.pagination.nextCursor}), /match query/);
    assert.throws(() => index.query({scope: 'persona', pieceType: 'persona_capes', excludePieceTypes: 'persona_emote', limit: 1, cursor: first.pagination.nextCursor}), /match query/);
    const cosmetics = index.query({scope: 'persona', excludePieceTypes: 'persona_emote,persona_capes'});
    assert.deepEqual(cosmetics.items.map(item => item.Id), ['1', '4']);
    assert.equal(cosmetics.meta.total, 2);
    assert.equal(index.query({scope: 'persona', pieceType: 'unknown'}).meta.total, 0);
    assert.equal(index.query({scope: 'persona'}).meta.total, 5);
});
