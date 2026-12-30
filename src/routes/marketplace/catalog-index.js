"use strict";
const {getCatalogIndexRuntime, readCatalogIndex} = require("../../services/catalogIndexStore");

function createCatalogIndexRouter(getStore = getCatalogIndexRuntime, limiter = (_req, _res, next) => next()) {
    const router = require("express").Router();
    for (const action of ["browse", "home", "coverage", "index-stats"]) {
        router.get(`/${action}`, limiter, async (req, res, next) => {
            res.set("Cache-Control", "no-store");
            try {
                const store = getStore();
                if (!store.readJson) return res.json(readCatalogIndex(store, action, req.query));
                const bytes = await store.readJson(action, req.query);
                if (!res.destroyed) res.set('Content-Type', 'application/json; charset=utf-8').send(bytes);
            } catch (error) { next(error); }
        });
    }
    return router;
}
module.exports = createCatalogIndexRouter();
module.exports.createCatalogIndexRouter = createCatalogIndexRouter;
