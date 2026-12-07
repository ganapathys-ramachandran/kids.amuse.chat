// Node tests for the தமிழ் letter train logic and word list: node --test tests/tamil.test.js
const test = require("node:test");
const assert = require("node:assert/strict");
const T = require("../site/js/tamil-logic.js");
const WORDS = require("../site/js/data-tamil-words.js");

test("12 vowels and 18 consonants, each a single Tamil letter", () => {
  assert.equal(T.UYIR.length, 12);
  assert.equal(T.MEI.length, 18);
  for (const l of [...T.UYIR, ...T.MEI]) assert.ok(T.isLetter(l), l);
  assert.ok(T.MEI.every((m) => m.endsWith("்")), "every consonant has its pulli");
});

test("a consonant's row has 12 letters, starting with the plain letter", () => {
  const row = T.row("க்");
  assert.deepEqual(row, ["க", "கா", "கி", "கீ", "கு", "கூ", "கெ", "கே", "கை", "கொ", "கோ", "கௌ"]);
  for (const m of T.MEI) assert.ok(T.row(m).every(T.isLetter), m);
});

test("runs stay inside the list and keep its order", () => {
  assert.deepEqual(T.run(T.UYIR, 0, 4), ["அ", "ஆ", "இ", "ஈ"]);
  assert.deepEqual(T.run(T.UYIR, 50, 4), ["ஐ", "ஒ", "ஓ", "ஔ"]);
  assert.equal(T.run(T.MEI, 3, 5).length, 5);
});

test("every word in the list spells itself with real letters", () => {
  assert.ok(WORDS.length >= 20);
  for (const row of WORDS) {
    const letters = T.wordLetters(row);
    assert.ok(letters.length >= 2, `${row.word}: letters "${row.letters}" must spell it`);
    assert.ok(row.picture && row.english, row.word);
  }
  assert.equal(new Set(WORDS.map((r) => r.word)).size, WORDS.length, "no repeats");
});

test("spelling tiles hold the word's letters plus extras that are not in the word", () => {
  let seed = 7;
  const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const letters = ["யா", "னை"];
  const tiles = T.spellTiles(letters, 2, [...T.UYIR, "யா", "னை", "மீ"], rand);
  assert.equal(tiles.length, 4);
  for (const l of letters) assert.ok(tiles.includes(l));
  assert.equal(tiles.filter((l) => !letters.includes(l)).length, 2);
});

test("only the next letter of the target is accepted", () => {
  assert.ok(T.nextOk(["அ", "ஆ"], [], "அ"));
  assert.ok(!T.nextOk(["அ", "ஆ"], [], "ஆ"));
  assert.ok(!T.nextOk(["அ"], ["அ"], "அ"));
});

test("Tamil numbers 1 to 10 are ten different numerals, in order", () => {
  assert.equal(T.NUMBERS.length, 10);
  assert.equal(new Set(T.NUMBERS).size, 10);
  assert.deepEqual(T.NUMBERS.map((d) => d.codePointAt(0) - 0x0be6), [1, 2, 3, 4, 5, 6, 7, 8, 9, 10], "Unicode Tamil digits ௧-௯ then ௰ (ten)");
  assert.deepEqual(T.run(T.NUMBERS, 0, 4), ["௧", "௨", "௩", "௪"]);
});
