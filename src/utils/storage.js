// -----------------------------------------------------------------------------
//
// File: src/utils/storage.js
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
const {randomUUID} = require("node:crypto");

function ensureDir(p) {
    fs.mkdirSync(path.dirname(p), {recursive: true});
}

function readJson(p, fallback) {
    if (!fs.existsSync(p)) return fallback;
    return JSON.parse(fs.readFileSync(p, "utf8"));
}

function writeJsonAtomic(p, obj) {
    ensureDir(p);
    const tmp = `${p}.${process.pid}.${randomUUID()}.tmp`;
    try {
        fs.writeFileSync(tmp, JSON.stringify(obj, null, 2), "utf8");
        fs.renameSync(tmp, p);
    } finally {
        fs.rmSync(tmp, {force: true});
    }
}

function* jsonChunks(value) {
    if (Array.isArray(value)) {
        yield "[";
        for (let i = 0; i < value.length; i++) {
            if (i) yield ",";
            yield JSON.stringify(value[i]) ?? "null";
        }
        yield "]";
    } else if (value && Object.getPrototypeOf(value) === Object.prototype && !value.toJSON) {
        yield "{";
        let first = true;
        for (const key of Object.keys(value)) {
            const item = value[key];
            if (item === undefined || typeof item === "function" || typeof item === "symbol") continue;
            if (!first) yield ",";
            first = false;
            yield JSON.stringify(key) + ":";
            yield* jsonChunks(item);
        }
        yield "}";
    } else {
        const encoded = JSON.stringify(value);
        if (encoded === undefined) throw new TypeError("Value is not JSON serializable");
        yield encoded;
    }
}

async function writeJsonAtomicAsync(p, obj) {
    return writeChunksAtomicAsync(p, jsonChunks(obj));
}

function* jsonArrayChunks(records) {
    yield "[";
    let first = true;
    for (const record of records) {
        if (!first) yield ",";
        first = false;
        yield JSON.stringify(record) ?? "null";
    }
    yield "]";
}

async function writeJsonArrayAtomicAsync(p, records) {
    return writeChunksAtomicAsync(p, jsonArrayChunks(records));
}

async function writeChunksAtomicAsync(p, chunks) {
    ensureDir(p);
    const tmp = `${p}.${process.pid}.${randomUUID()}.tmp`;
    let handle;
    try {
        handle = await fs.promises.open(tmp, "wx");
        let batch = [];
        let bytes = 0;
        for (const chunk of chunks) {
            batch.push(chunk);
            bytes += chunk.length;
            if (bytes >= 64 * 1024) {
                await handle.writeFile(batch.join(""), "utf8");
                batch = [];
                bytes = 0;
            }
        }
        if (batch.length) await handle.writeFile(batch.join(""), "utf8");
        await handle.close();
        handle = null;
        await fs.promises.rename(tmp, p);
    } finally {
        if (handle) await handle.close();
        await fs.promises.rm(tmp, {force: true});
    }
}

module.exports = {readJson, writeJsonAtomic, writeJsonAtomicAsync, writeJsonArrayAtomicAsync};
