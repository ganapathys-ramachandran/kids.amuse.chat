// Node tests for the voice: node --test tests/voice.test.js
const test = require("node:test");
const assert = require("node:assert/strict");
const V = require("../shared/js/voice.js");
const v = (name, lang, localService = true) => ({ name, lang, localService });

test("only a voice inside the device is used, and a clear one before a joke one", () => {
  assert.equal(V.pick([v("Google हिन्दी", "hi-IN", false)], "hi"), null);
  assert.equal(V.pick([{ name: "No idea", lang: "hi-IN" }], "hi"), null, "a voice that doesn't say where it is");
  const mac = [v("Albert", "en-US"), v("Bells", "en-US"), v("Rishi", "en-IN"), v("Samantha", "en-US"), v("Vani", "ta-IN")];
  assert.equal(V.pick(mac, "en").name, "Samantha");
  assert.equal(V.pick([...mac, v("Zoe (Premium)", "en-US")], "en").name, "Zoe (Premium)", "the most human one");
  assert.equal(V.pick(mac, "ta").name, "Vani");
  assert.equal(V.pick(mac, "de"), null);
  assert.equal(V.pick([v("Tamil India", "ta_IN")], "ta").name, "Tamil India", "Android's way of writing it");
  assert.equal(V.pick([v("Sinji", "zh-HK")], "zh"), null, "Cantonese isn't Mandarin");
});

test("a bit of a word says the whole word", () => {
  assert.deepEqual(V.spoken(["ele", "phant"], "elephant"), ["elephant", "elephant"]);
  assert.deepEqual(V.spoken(["This is", "my", "ho", "use."], "This is my house."), ["This is", "my", "house.", "house."]);
  assert.deepEqual(V.spoken(["a cat", "a", "hat"], "a cat a hat"), ["a cat", "a", "hat"]);
  assert.deepEqual(V.spoken(["我", "喜欢"], "我喜欢"), ["我", "喜欢"]);
});

test("no voice at all, or none for a language: quiet, never an error", () => {
  const none = V.speaker({});
  assert.equal(none.say("a", "en"), false);
  assert.equal(none.can("en"), false);
  none.stop();
  none.onVoices(() => {});
});

test("Sanskrit borrows a Hindi voice for its letters, not its words", () => {
  const said = [];
  const win = { speechSynthesis: { getVoices: () => [v("Lekha", "hi-IN")], speak: (u) => said.push(u.text), cancel() {} }, SpeechSynthesisUtterance: function (text) { this.text = text; } };
  const s = V.speaker(win);
  assert.equal(s.say("अ", "sa", { letter: true }), true);
  assert.equal(s.say("गज", "sa"), false);
  assert.deepEqual(said, ["अ"]);
});
