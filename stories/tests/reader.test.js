// Node tests for the story reader: node --test tests/reader.test.js
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const R = require("../site/js/reader.js");

test("with no story on the page, the reader does nothing", () => {
  const doc = { querySelector: () => null };
  assert.equal(R.start(doc), null);
});

test("the reader never reads aloud: no speech engine anywhere in the code", () => {
  const code = fs.readFileSync(path.join(__dirname, "..", "site", "js", "reader.js"), "utf8");
  assert.doesNotMatch(code, /speechSynthesis|SpeechSynthesisUtterance|\bspeak\(/);
});
