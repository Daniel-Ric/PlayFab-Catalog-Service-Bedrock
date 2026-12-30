"use strict";

const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {randomUUID} = require('node:crypto');
const {Worker} = require('node:worker_threads');

const unavailable = () => Object.assign(new Error('Catalog index worker unavailable'), {status: 503});

function releaseOwnLock(directory, workerId) {
    const file = path.join(directory, 'writer.lock');
    try {
        const owner = JSON.parse(fs.readFileSync(file, 'utf8'));
        if (owner.pid === process.pid && owner.host === os.hostname() && owner.workerId === workerId) {
            fs.unlinkSync(file);
        }
    } catch (error) {
        if (error.code !== 'ENOENT') console.warn('Catalog worker lock check failed', error.code);
    }
}

function createCatalogIndexWorker({directory, fetchPage, registry = [], maxPending = 256}) {
    const pending = new Map(), reads = new Map();
    let thread, sync, sequence = 0, closed = false, retryFrom = 0;

    function start() {
        const workerId = randomUUID();
        const worker = new Worker(require.resolve('./catalogIndexWorker'), {workerData: {directory, workerId}});
        worker.on('message', async message => {
            if (message.type === 'page') {
                let reply;
                try {
                    const page = await fetchPage(message.payload);
                    reply = {page};
                } catch (error) {
                    reply = {error: {message: error.message, publicMessage: error.publicMessage}};
                }
                if (worker === thread && !closed) {
                    try {
                        worker.postMessage({type: 'page', id: message.id, ...reply});
                    } catch {
                        worker.postMessage({type: 'page', id: message.id, error: {message: 'Invalid page'}});
                    }
                }
                return;
            }
            const request = pending.get(message.id);
            if (!request) return;
            pending.delete(message.id);
            if (!pending.size) worker.unref();
            if (message.error) {
                request.reject(Object.assign(new Error(message.error.message), {status: message.error.status}));
            } else {
                request.resolve(message.body ? Buffer.from(message.body) : message.result);
            }
        });
        worker.once('error', error => console.error('Catalog worker error:', error.message));
        worker.once('exit', () => {
            releaseOwnLock(directory, workerId);
            if (thread !== worker) return;
            thread = null;
            retryFrom = Date.now() + 1000;
            for (const job of pending.values()) job.reject(unavailable());
            pending.clear();
        });
        return worker;
    }

    function request(message) {
        return new Promise((resolve, reject) => {
            if (closed || Date.now() < retryFrom || pending.size >= maxPending) return reject(unavailable());
            thread ??= start();
            const id = ++sequence;
            thread.postMessage({id, ...message});
            thread.ref();
            pending.set(id, {resolve, reject});
        });
    }

    function readJson(action, query = {}) {
        const key = JSON.stringify([action, query]);
        if (!reads.has(key)) {
            const job = request({type: 'read', action, query}).finally(() => reads.delete(key));
            reads.set(key, job);
        }
        return reads.get(key);
    }

    function tick() {
        sync ??= request({type: 'tick', registry}).finally(() => {sync = null;});
        return sync;
    }

    async function close() {
        closed = true;
        await thread?.terminate();
    }

    return {readJson, tick, close};
}

module.exports = {createCatalogIndexWorker};
