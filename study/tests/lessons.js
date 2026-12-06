// Builds both lessons from their generated content, the same way the pages do. Used by the Node tests.
"use strict";
const { buildLesson } = require("../../engine/js/lesson.js");

module.exports = {
  AI: buildLesson(require("../site/js/content-ai.js")),
  CODING: buildLesson(require("../site/js/content-coding.js")),
};
