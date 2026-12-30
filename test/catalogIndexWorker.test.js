"use strict";
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const os = require('node:os');
const {randomUUID} = require('node:crypto');
const {once} = require('node:events');
const express = require('express');
const {createCatalogIndexRouter} = require('../src/routes/marketplace/catalog-index');
const {CatalogIndexStore} = require('../src/services/catalogIndexStore');
const {projectOffer} = require('../src/services/catalogOfferIndex');
const {createCatalogIndexWorker} = require('../src/services/catalogIndexWorkerClient');

const row = id => ({Id: String(id), Title: {NEUTRAL: 'Hügel 城 ' + id},
    Tags: ['skinpack'], ContentType: 'MarketplaceDurableCatalog_V1.2',
    CreationDate: '2021-01-01T00:00:00Z', DisplayProperties: {creatorName: 'Example', price: 90}});
function fixture(t) {
    const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'catalog-worker-'));
    const snapshot = {id: randomUUID(), horizon: new Date().toISOString(), updatedAt: new Date().toISOString(),
        lastFullScanAt: new Date().toISOString(), items: Array.from({length: 55}, (_, i) => projectOffer(row(i)))};
    fs.writeFileSync(path.join(directory, 'snapshot.json'), JSON.stringify(snapshot));
    const workers = []
    t.after(async () => {
        await Promise.all(workers.map(worker => worker.close()));
        fs.rmSync(directory, {recursive: true, force: true});
    });
    function start(options = {}) {
        const worker = createCatalogIndexWorker({directory, ...options});
        workers.push(worker);
        return worker;
    }
    return {directory, snapshot, start};
}

test('worker serializes exactly the same four public reads, coalesces demand and checks cursors', async t => {
    const {directory, start} = fixture(t);
    const worker = start();
    const local = new CatalogIndexStore({directory});
    const result = await Promise.all([worker.readJson('browse'), worker.readJson('browse')]);
    assert.ok(Buffer.isBuffer(result[0]));
    assert.equal(result[0], result[1]);
    const cursor = local.query().pagination.nextCursor;
    for (const [action, query, expected] of [
        ['browse', {}, local.query()], ['browse', {cursor}, local.query({cursor})],
        ['home', {}, local.index.home({})], ['index-stats', {}, local.index.stats()], ['coverage', {}, local.coverage()]
    ]) {
        assert.equal((await worker.readJson(action, query)).toString(), JSON.stringify(expected));
    }
    await assert.rejects(worker.readJson('browse', {limit: 1001}), {status: 400});
    await assert.rejects(worker.readJson('browse', {cursor, q: 'a'}), {status: 400});
    const data = JSON.parse(Buffer.from(cursor, 'base64url'));
    const expired = Buffer.from(JSON.stringify({...data, snapshot: randomUUID()})).toString('base64url');
    await assert.rejects(worker.readJson('browse', {cursor: expired}), {status: 409});
});

test('worker HTTP path keeps no-store, JSON, ETags, 304 and identical content', async t => {
    const {start, directory} = fixture(t);
    const worker = start();
    const app = express();
    app.use('/marketplace', createCatalogIndexRouter(() => worker));
    const server = app.listen(0, '127.0.0.1');
    await once(server, 'listening');
    t.after(() => new Promise(resolve => server.close(resolve)));
    const url = `http://127.0.0.1:${server.address().port}/marketplace/browse`;
    const response = await fetch(url);
    assert.equal(response.status, 200);
    assert.match(response.headers.get('content-type'), /application\/json.*utf-8/i);
    assert.equal(response.headers.get('cache-control'), 'no-store');
    assert.equal(await response.text(), JSON.stringify(new CatalogIndexStore({directory}).query()));
    const cached = await new Promise((resolve, reject) => {
        require('node:http').get(url, {headers: {'If-None-Match': response.headers.get('etag')}}, res => {
            res.resume();
            resolve(res.statusCode);
        }).on('error', reject);
    });
    assert.equal(cached, 304);
});

test('sync uses parent page budget, serves the last good version during a fetch and publishes atomically', async t => {
    const {snapshot, start} = fixture(t);
    let release, fetching, calls = 0;
    const started = new Promise(resolve => {fetching = resolve;});
    const held = new Promise(resolve => {release = resolve;});
    const worker = start({fetchPage: async payload => {
        assert.equal(payload.Count, 50);
        if (!calls++) {fetching(); await held; return {Items: [row('new')]};}
        return {Items: []};
    }});
    const tick = worker.tick();
    await started;
    const old = JSON.parse(await worker.readJson('browse'));
    assert.equal(old.coverage.snapshotId, snapshot.id);
    assert.equal(old.meta.total, 55);
    release();
    assert.equal(await tick, null);
    const latest = JSON.parse(await worker.readJson('browse'));
    assert.equal(latest.meta.total, 56);
    assert.equal(calls, 3);
    const retained = JSON.parse(await worker.readJson('browse', {cursor: old.pagination.nextCursor}));
    assert.equal(retained.meta.total, 55);
    assert.equal(retained.coverage.snapshotId, snapshot.id);
});

test('worker bounds unique work while joining duplicate reads and rejects pending calls on exit', async t => {
    const {start} = fixture(t);
    const worker = start({maxPending: 1});
    const pending = worker.readJson('browse');
    const joined = worker.readJson('browse');
    await assert.rejects(worker.readJson('home'), {status: 503});
    assert.equal(await pending, await joined);
    await worker.close();
    await assert.rejects(worker.readJson('browse'), {status: 503});
});

test('unexpected shutdown cleans only the current writer lock and allows recovery', async t => {
    const {directory, start} = fixture(t);
    let fetching;
    const started = new Promise(resolve => {fetching = resolve;});
    const worker = start({fetchPage: async () => {fetching(); return new Promise(() => {});}});
    const tick = assert.rejects(worker.tick(), {status: 503});
    await started;
    const lock = path.join(directory, 'writer.lock');
    assert.equal(fs.existsSync(lock), true);
    await worker.close();
    await tick;
    assert.equal(fs.existsSync(lock), false);
    const second = start({fetchPage: async () => ({Items: []})});
    assert.equal(await second.tick(), null);
    fs.writeFileSync(lock, JSON.stringify({pid: process.pid, host: os.hostname(), workerId: 'other'}));
    await second.close();
    assert.equal(fs.existsSync(lock), true);
});

test('failed upstream and restarted reader preserve the last confirmed items', async t => {
    const {snapshot, start} = fixture(t);
    const worker = start({fetchPage: async () => {throw new Error('offline');}});
    assert.equal((await worker.tick()).reason, 'upstream_error');
    await worker.close();
    const restarted = start();
    assert.equal(JSON.parse(await restarted.readJson('coverage')).snapshotId, snapshot.id);
    assert.equal(JSON.parse(await restarted.readJson('browse')).meta.total, 55);
});
