// Node tests for the voice: node --test tests/voice.test.js
const test = require("node:test");
const assert = require("node:assert/strict");
const V = require("../shared/js/voice.js");
const v = (name, lang, localService = true) => ({ name, lang, localService });

// A pretend iPhone: until it has spoken during a finger's lift or a tap, it ignores a page that speaks, and never says so.
function iPhone(voices) {
  const ears = {}, said = [];
  let open = false, touching = false, lose = false;
  const win = {
    addEventListener: (kind, go) => { ears[kind] = go; },
    SpeechSynthesisUtterance: function (text) { this.text = text; },
    speechSynthesis: {
      speaking: false, pending: false, getVoices: () => voices, cancel() {},
      speak(u) {
        if (!open && !touching) return;
        open = true;
        if (lose) { lose = false; return; }
        if (u.volume !== 0) said.push(u.text);
        u.onstart();
      },
    },
  };
  return { win, said, loseNext: () => { lose = true; }, touch: (kind, go = () => {}) => { touching = true; go(); if (ears[kind]) ears[kind]({ type: kind }); touching = false; } };
}
const TAMIL = [v("Vani", "ta-IN")];

test("an iPhone: a letter drawn in one line is said when the finger lifts, not lost", () => {
  const phone = iPhone(TAMIL);
  const s = V.speaker(phone.win);
  s.say("அ", "ta", { letter: true }); // the finger comes down: too early for an iPhone
  s.say("அம்மா", "ta", { wait: true }); // the letter is done before the finger is up
  assert.deepEqual(phone.said, []);
  phone.touch("touchend");
  assert.deepEqual(phone.said, ["அ", "அம்மா"]);
  phone.touch("click");
  assert.equal(phone.said.length, 2, "never twice");
  s.say("ஆ", "ta", { letter: true });
  assert.equal(phone.said[2], "ஆ", "from then on at once");
});

test("any tap wakes the voice, without a sound, and a tap on 🔊 speaks at once", () => {
  const phone = iPhone(TAMIL);
  const s = V.speaker(phone.win);
  phone.touch("touchend");
  phone.touch("click");
  assert.deepEqual(phone.said, []);
  s.say("அ", "ta");
  assert.deepEqual(phone.said, ["அ"]);
  const other = iPhone(TAMIL);
  const t = V.speaker(other.win);
  other.touch("click", () => t.say("அ", "ta"));
  assert.deepEqual(other.said, ["அ"]);
});

test("a word that gets lost after stopping another one is asked for once more", (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const phone = iPhone(TAMIL);
  const s = V.speaker(phone.win);
  phone.touch("click");
  phone.loseNext();
  s.say("அ", "ta");
  assert.deepEqual(phone.said, []);
  t.mock.timers.tick(1200);
  t.mock.timers.tick(100);
  assert.deepEqual(phone.said, ["அ"]);
  s.say("ஆ", "ta");
  t.mock.timers.tick(5000);
  assert.deepEqual(phone.said, ["அ", "ஆ"], "and only if it was lost");
});

test("older iPhones never say that their voices are ready", () => {
  const phone = iPhone(TAMIL);
  let told = 0;
  V.speaker(phone.win).onVoices(() => { told += 1; });
  phone.win.speechSynthesis.onvoiceschanged();
  assert.equal(told, 1);
});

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
  const phone = iPhone([v("Lekha", "hi-IN")]);
  const s = V.speaker(phone.win);
  phone.touch("click");
  assert.equal(s.say("अ", "sa", { letter: true }), true);
  assert.equal(s.say("गज", "sa"), false);
  assert.deepEqual(phone.said, ["अ"]);
});
