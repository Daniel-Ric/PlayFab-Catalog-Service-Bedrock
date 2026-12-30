"use strict";

const {AsyncLocalStorage} = require("node:async_hooks");

const httpReads = new AsyncLocalStorage();
const withVerifiedCatalogPages = run => httpReads.run(true, run);
const verifyCatalogPages = () => httpReads.getStore() === true;
const catalogScanKey = key => verifyCatalogPages() ? 'http:' + key : key;

module.exports = {withVerifiedCatalogPages, verifyCatalogPages, catalogScanKey};
