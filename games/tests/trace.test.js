// Node tests for Magic pencil: node --test tests/trace.test.js
const test = require("node:test");
const assert = require("node:assert/strict");
const L = require("../site/js/trace-logic.js");
const WORDS = require("../site/js/data-trace-words.js");
const SPELL = require("../site/js/data-trace-spell.js");
const STROKES = new Map(require("../site/js/data-trace-strokes.js").map((r) => [r.letter, L.readStrokes(r.strokes)]));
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

test("seven alphabets and a shelf of words, each once and with something to say", () => {
  const sets = L.alphabets(WORDS, LETTERS, SPELL);
  assert.deepEqual(sets.map((s) => s.key), ["ABC", "abc", "123", "words", "ta", "hi", "sa", "es"]);
  assert.equal(sets[0].letters.map((r) => r.letter).join(""), "ABCDEFGHIJKLMNOPQRSTUVWXYZ");
  assert.equal(sets[1].letters.map((r) => r.letter).join(""), "abcdefghijklmnopqrstuvwxyz");
  assert.equal(sets[2].letters.map((r) => r.letter).join(""), "0123456789");
  assert.equal(sets[7].letters.length, 27, "Spanish has 27 letters");
  for (const s of sets) {
    assert.ok(s.letters.length >= 10, s.key);
    assert.equal(new Set(s.letters.map((r) => r.letter)).size, s.letters.length, `${s.key}: no repeats`);
    for (const r of s.letters) {
      assert.ok(r.say.startsWith(s.words ? `You wrote ${r.letter}` : r.letter) && r.say.length <= 120, r.say);
      assert.doesNotMatch(r.say, /undefined|null|\(-\)|“silent”/);
    }
  }
  // A word for x may hold the letter; every other English word starts with its own.
  for (const r of WORDS) assert.ok(r.small === "x" ? r.word.includes("x") : r.word.startsWith(r.small), r.word);
});

test("stroke notation: lines, ovals and dots", () => {
  assert.deepEqual(L.readStrokes("0,0 0,100 ; 5,20"), [[[0, 0], [0, 100]], [[5, 20]]]);
  const [half] = L.readStrokes("@50,50,10,20,-90,90");
  const near = (p, q) => assert.ok(Math.hypot(p[0] - q[0], p[1] - q[1]) < 1e-9, `${p} is not ${q}`);
  near(half[0], [50, 30]);
  near(half[half.length - 1], [50, 70]);
  assert.ok(half.every((p) => p[0] >= 50 - 1e-9), "the right half");
});

test("every English and Spanish letter and number has strokes; none are made up for the other scripts", () => {
  const sets = L.alphabets(WORDS, LETTERS, SPELL);
  for (const s of sets) {
    for (const r of s.letters) {
      const strokes = L.strokesOf(r.letter, STROKES);
      if (["ta", "hi", "sa"].includes(s.key)) assert.equal(strokes, null, r.letter);
      else assert.ok(strokes && strokes.flat().every((p) => p.every(Number.isFinite) && p[1] >= -1 && p[1] <= 141), r.letter);
    }
  }
});

test("within a stroke nothing jumps: each oval starts where the line before it stopped", () => {
  for (const { letter, strokes } of require("../site/js/data-trace-strokes.js")) {
    for (const stroke of strokes.split(";")) {
      const bits = stroke.trim().split(/\s+/).map((b) => L.readStrokes(b)[0]);
      for (let i = 1; i < bits.length; i++) {
        if (bits[i].length === 1) continue; // a plain point is meant to be a line away
        const [a, b] = [bits[i - 1][bits[i - 1].length - 1], bits[i][0]];
        assert.ok(Math.hypot(a[0] - b[0], a[1] - b[1]) <= 3.5, `${letter}: ${a} to ${b}`);
      }
    }
  }
});

const REACH = 34;
const write = (guide, stroke) => {
  guide.add(stroke[0], stroke[0]);
  for (let i = 1; i < stroke.length; i++) guide.add(stroke[i - 1], stroke[i]);
};

test("writing the strokes in order is noticed, for every letter", () => {
  for (const [letter, raw] of STROKES) {
    const { strokes } = L.fitStrokes(raw, 600, 440, 62, 3.2);
    const g = L.follower(strokes, REACH);
    assert.equal(g.inOrder(), false, letter);
    strokes.forEach((s, k) => {
      assert.equal(g.stroke(), k, `${letter} stroke ${k + 1}`);
      assert.ok(g.starts(s[0]), letter);
      write(g, s);
    });
    assert.ok(g.inOrder() && g.path() === null, `${letter}: stopped at stroke ${g.stroke() + 1}`);
  }
});

test("a long stroke drawn backwards, or the strokes the wrong way round, is not the right order", () => {
  for (const letter of ["l", "L", "C", "S", "7", "T", "E", "A"]) {
    const { strokes } = L.fitStrokes(STROKES.get(letter), 600, 440, 62, 3.2);
    const g = L.follower(strokes, REACH);
    for (const s of strokes) write(g, [...s].reverse());
    assert.equal(g.inOrder(), false, `${letter} backwards`);
  }
  const { strokes } = L.fitStrokes(STROKES.get("T"), 600, 440, 62, 3.2);
  const g = L.follower(strokes, REACH);
  assert.equal(g.starts(strokes[1][0]), false, "the bar of a T comes second");
  write(g, strokes[1]);
  write(g, strokes[0]);
  assert.equal(g.inOrder(), false);
});

test("lifting the finger half way down is fine", () => {
  const g = L.follower([[[300, 50], [300, 390]]], REACH);
  g.add([300, 50], [300, 200]);
  assert.ok(!g.inOrder() && g.starts([300, 205]));
  g.add([300, 205], [300, 390]);
  assert.ok(g.inOrder());
});

test("whole words: short, no repeats, big enough for a finger, letters never touching", () => {
  assert.ok(SPELL.length >= 20);
  assert.equal(new Set(SPELL.map((r) => r.word)).size, SPELL.length);
  for (const { word, picture } of SPELL) {
    assert.ok(/^[a-z]{3,5}$/.test(word) && picture, word);
    const strokes = L.strokesOf(word, STROKES);
    const fit = L.fitStrokes(strokes, 600, 440, 62, 3.2);
    assert.ok(fit.scale >= 1.4, `${word}: ${fit.scale}`);
    assert.ok(fit.strokes.flat().every(([x, y]) => x >= 61 && x <= 539 && y >= 61 && y <= 379), word);
    let edge = -Infinity;
    let k = 0;
    for (const letter of word) {
      const mine = strokes.slice(k, (k += STROKES.get(letter).length)).flat().map((p) => p[0]);
      assert.ok(Math.min(...mine) - edge >= 20, `${word}: ${letter}`);
      edge = Math.max(...mine);
    }
  }
});
