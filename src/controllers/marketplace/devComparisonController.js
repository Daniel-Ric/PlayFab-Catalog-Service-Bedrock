const withETag = require("../../middleware/etag");
const withPagination = require("../../middleware/pagination");
const {devComparisonService} = require("../../services/devComparisonService");

exports.getDevComparison = withETag(withPagination(async (req) => {
    return devComparisonService.getComparison(req.query);
}));
