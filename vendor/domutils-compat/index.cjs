// Cheerio 1 and css-select 5 still consume the old domhandler re-exports.
const { isTag, isCDATA, isText, isComment, isDocument, hasChildren } = require("domhandler");
module.exports = { ...require("domutils-core"), isTag, isCDATA, isText, isComment, isDocument, hasChildren };
