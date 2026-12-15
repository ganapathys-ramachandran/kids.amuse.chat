// Node tests for Magic pencil: node --test tests/trace.test.js
const test = require("node:test");
const assert = require("node:assert/strict");
const L = require("../site/js/trace-logic.js");
const WORDS = require("../site/js/data-trace-words.js");
const LETTERS = require("../site/js/data-language-letters.js");

const STEP = 10;
// A block of dots from (x, y), w by h dots.
const block = (x, y, w, h) => Array.from({ length: w * h }, (_, i) => [x + (i % w) * STEP, y + Math.floor(i / w) * STEP]);
// An "i": a stem, a gap, and a dot on top.
const I = [...block(300, 60, 3, 3), ...block(300, 150, 3, 20)];

test("separate pieces are found, like the dot on an i", () => {
  const p = L.pieces(I, STEP);
  assert.equal(new Set(p).size, 2);
  assert.equal(new Set(p.slice(0, 9)).size, 1);
  assert.equal(new Set(L.pieces(block(0, 0, 5, 5), STEP)).size, 1);
});

test("following the letter lights it with three stars, at every level", () => {
  for (const [name, level] of Object.entries(L.LEVELS)) {
    const t = L.tracer(I, STEP, level);
    assert.equal(t.look().done, false, name);
    t.add([310, 150], [310, 340]);
    t.add([310, 70], [310, 70]); // a tap makes the dot
    const look = t.look();
    assert.ok(look.done && look.stars === 3 && look.full === 1, `${name} ${JSON.stringify(look)}`);
  }
});

test("a forgotten dot is noticed", () => {
  const t = L.tracer(I, STEP, L.LEVELS.Beginner);
  t.add([310, 150], [310, 340]);
  const look = t.look();
  assert.ok(look.missing && !look.done && look.stars === 0, JSON.stringify(look));
});

test("an A needs its bar, at every level", () => {
  // Two slanting legs and a bar, like the real letter on the pad.
  const legs = Array.from({ length: 26 }, (_, i) => i).flatMap((i) => [-10, 0, 10].flatMap((x) => [[300 - Math.round(i * 0.4) * 10 + x, 90 + i * 10], [300 + Math.round(i * 0.4) * 10 + x, 90 + i * 10]]));
  const bar = block(250, 260, 11, 3);
  const A = [...new Map([...legs, ...bar].map((d) => [d.join(), d])).values()];
  for (const [name, level] of Object.entries(L.LEVELS)) {
    const t = L.tracer(A, STEP, level);
    t.add([300, 90], [200, 340]);
    t.add([300, 90], [400, 340]);
    assert.equal(t.look().done, false, name);
    t.add([240, 270], [360, 270]);
    assert.equal(t.look().stars, 3, name);
  }
});

test("half a letter is not done, and no letter is ever done by itself", () => {
  const t = L.tracer(I, STEP, L.LEVELS.Beginner);
  t.add([310, 150], [310, 200]);
  assert.equal(t.look().done, false);
  const empty = L.tracer([], STEP, L.LEVELS.Beginner);
  empty.add([1, 1], [5, 5]);
  assert.equal(empty.look().done, false);
});

test("a little wander costs a star; scribbling over the whole pad does not count", () => {
  const t = L.tracer(I, STEP, L.LEVELS.Beginner);
  t.add([310, 150], [310, 340]);
  t.add([310, 70], [310, 70]);
  t.add([310, 340], [380, 340]);
  assert.equal(t.look().done, true);
  assert.ok(t.look().stars < 3);
  const s = L.tracer(I, STEP, L.LEVELS.Beginner);
  for (let y = 20; y < 440; y += 30) s.add([20, y], [580, y]);
  assert.ok(s.look().scribble && !s.look().done, JSON.stringify(s.look()));
});

test("seven alphabets, each letter once and with something to say", () => {
  const sets = L.alphabets(WORDS, LETTERS);
  assert.deepEqual(sets.map((s) => s.key), ["ABC", "abc", "123", "ta", "hi", "sa", "es"]);
  assert.equal(sets[0].letters.map((r) => r.letter).join(""), "ABCDEFGHIJKLMNOPQRSTUVWXYZ");
  assert.equal(sets[1].letters.map((r) => r.letter).join(""), "abcdefghijklmnopqrstuvwxyz");
  assert.equal(sets[2].letters.map((r) => r.letter).join(""), "0123456789");
  assert.equal(sets[6].letters.length, 27, "Spanish has 27 letters");
  for (const s of sets) {
    assert.ok(s.letters.length >= 10, s.key);
    assert.equal(new Set(s.letters.map((r) => r.letter)).size, s.letters.length, `${s.key}: no repeats`);
    for (const r of s.letters) {
      assert.ok(r.say.startsWith(r.letter) && r.say.length <= 120, r.say);
      assert.doesNotMatch(r.say, /undefined|null|\(-\)|“silent”/);
    }
  }
  // A word for x may hold the letter; every other English word starts with its own.
  for (const r of WORDS) assert.ok(r.small === "x" ? r.word.includes("x") : r.word.startsWith(r.small), r.word);
});
