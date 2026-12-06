// Node tests for the story reader's pure helpers: node --test tests/reader.test.js
const test = require("node:test");
const assert = require("node:assert/strict");
const R = require("../site/js/reader.js");

test("sentences split at full stops, question and exclamation marks, keeping quotes together", () => {
  assert.deepEqual(R.splitSentences('"You look hungry, friend!" said the monkey. The crocodile munched. "Thank you!" he smiled.'),
    ['"You look hungry, friend!" said the monkey.', "The crocodile munched.", '"Thank you!" he smiled.']);
  assert.deepEqual(R.splitSentences("Up, up they flew. Down, down, down she fell!"), ["Up, up they flew.", "Down, down, down she fell!"]);
  assert.deepEqual(R.splitSentences("  One sentence only  "), ["One sentence only"]);
  assert.deepEqual(R.splitSentences(""), []);
});

test("only on-device English voices are ever picked, Indian English first", () => {
  const cloud = { name: "Cloud", lang: "en-IN", localService: false };
  const gb = { name: "GB", lang: "en-GB", localService: true };
  const us = { name: "US", lang: "en_US", localService: true, default: true };
  const inn = { name: "IN", lang: "en-IN", localService: true };
  const fr = { name: "FR", lang: "fr-FR", localService: true };
  assert.equal(R.pickVoice([cloud, gb, us, inn, fr]).name, "IN");
  assert.equal(R.pickVoice([cloud, us, gb]).name, "GB");
  assert.equal(R.pickVoice([cloud, us]).name, "US");
  assert.equal(R.pickVoice([cloud, fr]), null, "no on-device English voice: no reading aloud");
  assert.equal(R.pickVoice([]), null);
  assert.equal(R.pickVoice(undefined), null);
});

test("with no story on the page, the reader does nothing", () => {
  const doc = { querySelector: () => null };
  assert.equal(R.start(doc, null, null), null);
});
