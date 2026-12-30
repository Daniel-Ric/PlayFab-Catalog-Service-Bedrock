"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const {setErrorHeaders} = require("../src/utils/retryAfter");

test("errors cannot inherit a public success cache directive", () => {
    const headers = {"Cache-Control": "public, max-age=60"};
    const res = {setHeader(name, value) {headers[name] = value;}};
    setErrorHeaders(res, {status: 404});
    assert.deepEqual(headers, {"Cache-Control": "no-store"});
});

test("forward the longest backoff, including the circuit deadline, without forwarding the response body", () => {
    const headers = {};
    const res = {setHeader(name, value) {headers[name] = value;}};
    const now = Date.UTC(2026, 11, 22);
    const response = {status: 429, headers: {"retry-after": new Date(now + 8000).toUTCString()},
        data: {retryAfterSeconds: 10.1}};
    setErrorHeaders(res, {status: 429, response}, now);
    assert.deepEqual(headers, {"Cache-Control": "no-store", "Retry-After": "11"});
    setErrorHeaders(res, {status: 503, openUntil: now + 2950}, now);
    assert.equal(headers["Retry-After"], "3");
});
