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

test("mix them up: six pictures at most, with the first and the last, and never already in order", () => {
  for (let n = 4; n <= 14; n++) {
    const picked = R.some(n);
    assert.deepEqual([picked.length, picked[0], picked[picked.length - 1], new Set(picked).size], [Math.min(6, n), 0, n - 1, Math.min(6, n)]);
    for (const r of [0, 0.3, 0.7, 0.999]) {
      const m = R.mixed(picked, () => r);
      assert.deepEqual(m.slice().sort((a, b) => a - b), picked);
      assert.notDeepEqual(m, picked);
    }
  }
});

test("the reader never reads aloud: no speech engine anywhere in the code", () => {
  const code = fs.readFileSync(path.join(__dirname, "..", "site", "js", "reader.js"), "utf8");
  assert.doesNotMatch(code, /speechSynthesis|SpeechSynthesisUtterance|\bspeak\(/);
});
