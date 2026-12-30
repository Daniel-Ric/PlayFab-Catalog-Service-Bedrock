"use strict";

const {parentPort, workerData} = require('node:worker_threads');
const {CatalogIndexStore, runCatalogSyncPass, readCatalogIndex} = require('./catalogIndexStore');

let sequence = 0;
const pages = new Map();
function fetchPage(payload) {
    return new Promise((resolve, reject) => {
        const id = ++sequence;
        pages.set(id, {resolve, reject});
        parentPort.postMessage({type: 'page', id, payload});
    });
}

const store = new CatalogIndexStore({...workerData, fetchPage});
const encoder = new TextEncoder();
parentPort.on('message', async message => {
    const {id, type} = message;
    if (type === 'page') {
        const job = pages.get(id);
        pages.delete(id);
        if (message.error) job.reject(Object.assign(new Error(message.error.message), message.error));
        else job.resolve(message.page);
        return;
    }
    try {
        if (type === 'tick') {
            store.registry = message.registry;
            const result = await runCatalogSyncPass(store);
            parentPort.postMessage({id, result});
        } else {
            const data = readCatalogIndex(store, message.action, message.query);
            const body = encoder.encode(JSON.stringify(data)).buffer;
            parentPort.postMessage({id, body}, [body]);
        }
    } catch (error) {
        parentPort.postMessage({id, error: {message: error.message, status: error.status || 503}});
    }
});
