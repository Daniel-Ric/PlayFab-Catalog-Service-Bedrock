const router = require("express").Router();
const {query} = require("express-validator");
const validate = require("../../middleware/validate");
const ctrl = require("../../controllers/marketplace/devComparisonController");

const validators = [
    query("kind").optional().isIn(["dev-only", "stage-only", "name-different"]),
    query("environment").optional().isIn(["dev", "stage"]),
    query("creator").optional().isString().isLength({max: 200}),
    query("contentType").optional().isString().isLength({max: 100}),
    query("page").optional().isInt({min: 1}),
    query("pageSize").optional().isInt({min: 1, max: 100}),
    query("skip").optional().isInt({min: 0}),
    query("limit").optional().isInt({min: 1, max: 1000})
];

router.get("/", validators, validate, ctrl.getDevComparison);

module.exports = router;
