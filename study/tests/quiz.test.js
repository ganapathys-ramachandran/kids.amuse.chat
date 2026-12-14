// Node tests for the picture quizzes (Maths, Science, languages): node --test tests/quiz.test.js
"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const Q = require("../site/js/quiz-logic.js");
const WORDS = require("../site/js/data-language-words.js");
const THINGS = require("../site/js/data-science-things.js");
const STEPS = require("../site/js/data-science-steps.js");

function seeded(seed) {
  let s = seed % 2147483647 || 1;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}
const right = (r) => r.options[r.answer];
function wellFormed(rounds, n, options = 3) {
  assert.equal(rounds.length, n);
  for (const r of rounds) {
    assert.equal(r.options.length, options, r.ask);
    assert.equal(new Set(r.options).size, options, `${r.ask}: every button is different`);
    assert.ok(r.answer >= 0 && r.ask && r.why);
  }
}

test("maths: the marked answer is right, and the only right one, in hundreds of games", () => {
  const places = new Set();
  for (let seed = 1; seed < 300; seed++) {
    const trays = Q.trays(seeded(seed));
    wellFormed(trays, 4);
    for (const r of trays) {
      assert.equal(Number(right(r)), r.tray[0] * r.tray[1]);
      places.add(r.answer);
    }
    const slices = Q.slices(seeded(seed));
    wellFormed(slices, 4);
    for (const r of slices) {
      const value = (t) => t.split("/").reduce((a, b) => a / b);
      assert.deepEqual(r.options.filter((o) => Math.abs(value(o) - r.pie[0] / r.pie[1]) < 1e-9), [right(r)], "one fraction fits");
    }
    const trails = Q.trails(seeded(seed));
    wellFormed(trails, 4);
    for (const r of trails) assert.equal(Number(right(r)), r.trail[3] + (r.trail[1] - r.trail[0]));
  }
  assert.equal(places.size, 3, "the answer isn't always in the same place");
});

test("science: every thing has its group; every game has something from each group", () => {
  for (const [set, names] of [["state", ["Solid", "Liquid", "Gas"]], ["sink", ["Sink", "Float"]]]) {
    for (let seed = 1; seed < 60; seed++) {
      const rounds = Q.groups(THINGS, set, "?", seeded(seed));
      wellFormed(rounds, 6, names.length);
      assert.deepEqual(rounds[0].options, names, "buttons stay in the same order");
      assert.deepEqual(new Set(rounds.map(right)), new Set(names));
      for (const r of rounds) assert.equal(THINGS.find((t) => t.set === set && r.ask.startsWith(`${t.name}:`)).group, right(r));
    }
  }
  assert.ok(STEPS.length >= 5);
});

test("languages: the same words in each, no duplicates, in their own script", () => {
  const script = { ta: /^[஀-௿]+$/, hi: /^[ऀ-ॿ]+$/, sa: /^[ऀ-ॿ]+$/ };
  const langs = [...new Set(WORDS.map((w) => w.lang))];
  assert.deepEqual(langs.sort(), Object.keys(script).sort());
  const meanings = (l) => WORDS.filter((w) => w.lang === l).map((w) => `${w.set}:${w.meaning}`);
  for (const l of langs) {
    assert.deepEqual(meanings(l), meanings("ta"), `${l} teaches the same words`);
    const own = WORDS.filter((w) => w.lang === l);
    assert.equal(new Set(own.map((w) => w.word)).size, own.length, `${l}: no word twice`);
    for (const w of own) {
      assert.match(w.word, script[l], `${l}: ${w.word}`);
      assert.match(w.sound, /^[a-z]+$/, `${l}: ${w.sound}`);
    }
    for (const set of ["hello", "numbers", "animals"]) {
      for (let seed = 1; seed < 40; seed++) {
        const rounds = Q.words(WORDS, l, set, seeded(seed));
        wellFormed(rounds, 6);
        for (const r of rounds) assert.ok(right(r).endsWith(` ${own.find((w) => w.word === r.word.text).meaning}`));
      }
    }
  }
});

test("languages: words in the lessons are spelled and sounded as in the word table", () => {
  for (const [lesson, lang] of [["tamil", "ta"], ["hindi", "hi"], ["sanskrit", "sa"]]) {
    const text = JSON.stringify(require(`../site/js/content-${lesson}.js`).scenes);
    for (const w of WORDS.filter((x) => x.lang === lang)) {
      assert.ok(text.includes(`**${w.word}** (*${w.sound}*`), `${lesson}: ${w.word} (${w.sound}) is taught before the game asks it`);
    }
  }
});
