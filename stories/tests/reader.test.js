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

test("richer on-device voices are preferred", () => {
  const plain = { name: "Rishi", lang: "en-IN", localService: true };
  const rich = { name: "Rishi (Enhanced)", lang: "en-IN", localService: true };
  const cloudRich = { name: "Natural cloud", lang: "en-IN", localService: false };
  assert.equal(R.pickVoice([plain, cloudRich, rich]).name, "Rishi (Enhanced)");
});

test("character voices: who says what, across sentences and paragraphs", () => {
  const v = R.parseVoices("monkey=squeaky | crocodile=low | bad | lion=roary | Wife=high");
  assert.deepEqual(v, { monkey: "squeaky", crocodile: "low", wife: "high" });
  const who = (text, voices, recent = []) => R.script(text, voices, recent).sentences.flatMap((s) => s.parts.map((p) => `${p.who}: ${p.text}`));
  assert.deepEqual(who('"You look hungry, friend!" said the monkey, and he threw down some fruit.', v),
    ["monkey: You look hungry, friend!", "narrator: said the monkey, and he threw down some fruit."]);
  // The speaker is whoever the story just mentioned; the next sentence doesn't count as "said the …".
  assert.deepEqual(who('The crocodile went back. "My wife wants to thank you," he said. "Come to dinner!" The monkey hopped on.', v),
    ["narrator: The crocodile went back.", "crocodile: My wife wants to thank you", "narrator: he said.", "crocodile: Come to dinner!", "narrator: The monkey hopped on."]);
  // A quote split by "she said," keeps its speaker, even over a sentence break inside the quote.
  assert.deepEqual(who('His wife tasted them. "If it is sweet," she said, "his heart must be sweeter! Bring it to me."', v).filter((x) => !x.startsWith("narrator")),
    ["wife: If it is sweet", "wife: his heart must be sweeter!", "wife: Bring it to me."]);
  // "they" means a group, "he"/"she" one character.
  const g = { animals: "high", lion: "deep", geese: "low", tortoise: "high" };
  assert.deepEqual(who('The animals went to the lion. "Great king," they said. The lion liked it. "Very well," he roared.', g).filter((x) => !x.startsWith("narrator")),
    ["animals: Great king", "lion: Very well"]);
  // Long quotes with the speaker named at the end.
  assert.deepEqual(who('"Thief! Thief!" shouted the palace guards.', { guards: "deep" }), ["guards: Thief!", "guards: Thief!", "narrator: shouted the palace guards."]);
  // `recent` carries on to the next paragraph.
  const plan = R.script("The tortoise felt cross.", g, []);
  assert.deepEqual(who('"Funny?" she thought.', g, plan.recent)[0], "tortoise: Funny?");
  assert.deepEqual(who('"Woof! Woof!"', {}), ["someone: Woof!", "someone: Woof!"]);
  assert.deepEqual(who("Plain words, nobody talking.", g), ["narrator: Plain words, nobody talking."]);
});

test("prosody: slow narrator, characters keep their voice, questions rise, whispers soften", () => {
  const v = { lion: "deep", rabbit: "squeaky" };
  const narr = R.prosody({ who: "narrator", text: "The rabbit walked on." }, v, false);
  const slowNarr = R.prosody({ who: "narrator", text: "The rabbit walked on." }, v, true);
  assert.ok(narr.rate <= 0.9 && slowNarr.rate < narr.rate);
  assert.ok(R.prosody({ who: "lion", text: "Show me!" }, v, false).pitch < 0.8);
  assert.ok(R.prosody({ who: "rabbit", text: "Sorry." }, v, false).pitch > 1.4);
  assert.ok(R.prosody({ who: "narrator", text: "Where is he?" }, v, false).pitch > narr.pitch);
  const w = R.prosody({ who: "narrator", text: "He lives down there, whispered the rabbit." }, v, false);
  assert.ok(w.volume < 1 && w.rate < narr.rate);
  for (const who of ["narrator", "lion", "rabbit", "someone"]) {
    for (const text of ["Hi!", "Hi?", "Hi.", "SPLASH!"]) {
      const p = R.prosody({ who, text }, v, true, 3);
      assert.ok(p.pitch >= 0.1 && p.pitch <= 2 && p.rate >= 0.5 && p.rate <= 1.4, `${who} ${text}`);
    }
  }
});

test("with no story on the page, the reader does nothing", () => {
  const doc = { querySelector: () => null };
  assert.equal(R.start(doc, null, null), null);
});

test("Tamil: sentences split, a Tamil on-device voice is picked, and speakers are found", () => {
  assert.deepEqual(R.splitSentences("ஒரு நாள் முயலின் முறை வந்தது. அது மெதுவாக நடந்தது!"), ["ஒரு நாள் முயலின் முறை வந்தது.", "அது மெதுவாக நடந்தது!"]);
  const vani = { name: "Vani", lang: "ta-IN", localService: true };
  const rishi = { name: "Rishi", lang: "en-IN", localService: true };
  assert.equal(R.pickVoice([rishi, vani], "ta").name, "Vani");
  assert.equal(R.pickVoice([rishi], "ta"), null, "no Tamil voice: no reading aloud, never an English voice for Tamil text");
  assert.equal(R.pickVoice([vani, rishi], "en").name, "Rishi");
  const v = R.parseVoices("குரங்கு=squeaky | முதலை=low | விலங்குகள்=high");
  assert.equal(Object.keys(v).length, 3);
  const who = (text, recent = []) => R.script(text, v, recent).sentences.flatMap((s) => s.parts.filter((p) => p.who !== "narrator").map((p) => `${p.who}: ${p.text}`));
  assert.deepEqual(who('"நண்பா, உனக்குப் பசிக்கிறது போல!" என்றது குரங்கு.'), ["குரங்கு: நண்பா, உனக்குப் பசிக்கிறது போல!"]);
  // Names with endings (முதலைக்கு) still count; the next sentence isn't "said the …".
  assert.deepEqual(who('முதலைக்கு வருத்தமாக இருந்தது. "விருந்துக்கு வா!" குரங்கு தாவி ஏறியது.'), ["முதலை: விருந்துக்கு வா!"]);
  // அவை / அவர்கள் ("they") means a group.
  assert.deepEqual(who('முதலை பார்த்தது. விலங்குகள் வியந்தன. குரங்கு சிரித்தது. "இது மந்திரம்!" என்று அவை கிசுகிசுத்தன.'), ["விலங்குகள்: இது மந்திரம்!"]);
  const w = R.prosody({ who: "narrator", text: "என்று கிசுகிசுத்தது முயல்." }, v, false);
  assert.ok(w.volume < 1, "Tamil whispers are soft too");
});
