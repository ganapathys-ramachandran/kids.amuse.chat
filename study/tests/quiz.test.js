// Node tests for the picture quizzes (Maths, Science, languages): node --test tests/quiz.test.js
"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const Q = require("../site/js/quiz-logic.js");
const WORDS = require("../site/js/data-language-words.js");
const LETTERS = require("../site/js/data-language-letters.js");
const THINGS = require("../site/js/data-science-things.js");
const STEPS = require("../site/js/data-science-steps.js");

function seeded(seed) {
  let s = seed % 2147483647 || 1;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}
const SCRIPT = { ta: "\\u0B80-\\u0BFF", hi: "\\u0900-\\u097F", sa: "\\u0900-\\u097F", es: "A-Za-zÁÉÍÓÚáéíóúüñ" };
const LESSONS = [["tamil", "ta"], ["hindi", "hi"], ["sanskrit", "sa"], ["spanish", "es"]];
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
  const langs = [...new Set(WORDS.map((w) => w.lang))];
  assert.deepEqual(langs.sort(), Object.keys(SCRIPT).sort());
  const meanings = (l) => WORDS.filter((w) => w.lang === l).map((w) => `${w.set}:${w.meaning}`);
  for (const l of langs) {
    assert.deepEqual(meanings(l), meanings("ta"), `${l} teaches the same words`);
    const own = WORDS.filter((w) => w.lang === l);
    assert.equal(new Set(own.map((w) => w.word)).size, own.length, `${l}: no word twice`);
    for (const w of own) {
      // Some names are two words; sentences may also have commas and question marks.
      const extra = w.set === "talk" ? " ,?¿" : " ";
      assert.match(w.word, new RegExp(`^[${SCRIPT[l]}${extra}]+$`), `${l}: ${w.word}`);
      assert.match(w.sound, new RegExp(`^[a-z${extra}]+$`), `${l}: ${w.sound}`);
    }
    for (const set of ["hello", "numbers", "animals", "family", "colours", "talk"]) {
      for (let seed = 1; seed < 40; seed++) {
        const rounds = Q.words(WORDS, l, set, seeded(seed));
        wellFormed(rounds, 6);
        for (const r of rounds) assert.ok(right(r).endsWith(` ${own.find((w) => w.word === r.word.text).meaning}`));
      }
    }
  }
});

test("languages: words in the lessons are spelled and sounded as in the word table", () => {
  for (const [lesson, lang] of LESSONS) {
    const text = JSON.stringify(require(`../site/js/content-${lesson}.js`).scenes);
    for (const w of WORDS.filter((x) => x.lang === lang)) {
      assert.ok(text.includes(`**${w.word}** (*${w.sound}*`), `${lesson}: ${w.word} (${w.sound}) is taught before the game asks it`);
    }
  }
});

test("letters: the full alphabet, each word has its letter, all in the right script", () => {
  const order = (l, s) => LETTERS.filter((r) => r.lang === l && r.set === s).map((r) => r.letter).join("");
  assert.equal(order("ta", "vowels"), "அஆஇஈஉஊஎஏஐஒஓஔ");
  assert.equal(order("ta", "consonants"), "கஙசஞடணதநபமயரலவழளறன");
  for (const l of ["hi", "sa"]) {
    assert.equal(order(l, "vowels"), "अआइईउऊऋएऐओऔ");
    assert.equal(order(l, "consonants"), "कखगघङचछजझञटठडढणतथदधनपफबभमयरलवशषसह");
  }
  assert.equal(order("es", "vowels"), "aeiou");
  assert.equal(order("es", "consonants"), "bcdfghjklmnñpqrstvwxyz");
  for (const r of LETTERS) {
    assert.match(r.letter, new RegExp(`^[${SCRIPT[r.lang]}]+$`), r.letter);
    assert.match(r.sound, /^[a-z]+$/, r.letter);
    if (r.word === "-") continue;
    assert.ok(r.word.includes(r.letter), `${r.word} has ${r.letter}`);
    assert.match(r.word, new RegExp(`^[${SCRIPT[r.lang]}]+$`), r.word);
    assert.match(r.wordsound, /^[a-z]+$/, r.word);
  }
  for (const [, l] of LESSONS) {
    const joins = LETTERS.filter((r) => r.lang === l && r.set === "joins");
    assert.equal(new Set(joins.map((r) => r.sound)).size, joins.length, `${l}: every joined sound is different`);
  }
});

test("letters: every game has exactly one right button", () => {
  for (const [, l] of LESSONS) {
    for (const set of ["vowels", "consonants"]) {
      for (let seed = 1; seed < 200; seed++) {
        const rounds = Q.letters(LETTERS, l, set, seeded(seed));
        wellFormed(rounds, l === "es" && set === "vowels" ? 5 : 6); // Spanish has five vowels
        for (const r of rounds) {
          const row = LETTERS.find((x) => x.lang === l && x.set === set && x.letter === r.word.text);
          const fits = r.optionLang ? r.options.filter((o) => o.includes(row.letter)) : r.options.filter((o) => o === row.sound);
          assert.deepEqual(fits, [right(r)], `${l} ${row.letter}`);
        }
      }
    }
    for (let seed = 1; seed < 60; seed++) {
      const rounds = Q.joins(LETTERS, l, seeded(seed));
      wellFormed(rounds, 6);
      for (const r of rounds) assert.equal(LETTERS.find((x) => x.lang === l && x.set === "joins" && x.sound === r.word.text).letter, right(r));
    }
  }
});

test("letters: each one is taught in the lesson, with its sound, before the game", () => {
  for (const [lesson, lang] of LESSONS) {
    const text = JSON.stringify(require(`../site/js/content-${lesson}.js`).scenes);
    for (const r of LETTERS.filter((x) => x.lang === lang)) assert.ok(text.includes(`**${r.letter}** (*${r.sound}*)`), `${lesson}: ${r.letter}`);
  }
});
