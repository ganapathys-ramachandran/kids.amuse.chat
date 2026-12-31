// Node tests for the quick game on the home page: node --test tests/quickgame.test.js
"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const { GAMES, LOOKALIKES, FACES, pick } = require("../home/js/quickgame.js");

/** The same chances every time, from a seed. */
function dice(seed) { let a = seed; return () => { a = (a * 1664525 + 1013904223) % 4294967296; return a / 4294967296; }; }
const cells = (g) => Array.from({ length: g.size }, (_, i) => g.cell(i));
const HOW = { // the tap a player who sees the board would make
  odd: (g) => { const t = cells(g).map((c) => c.text); return t.findIndex((x) => t.indexOf(x) === t.lastIndexOf(x)); },
  star: (g) => cells(g).findIndex((c) => c.text === "⭐"),
  order: (g) => { const left = cells(g).map((c, i) => ({ n: Number(c.text), i, off: c.off })).filter((c) => !c.off); return left.sort((a, b) => a.n - b.n)[0].i; },
  guess: (g) => { const left = cells(g).map((c, i) => ({ i, off: c.off })).filter((c) => !c.off); return left[Math.floor(left.length / 2)].i; },
};

test("every game can be won, from any deal, and says so", () => {
  for (let seed = 1; seed <= 200; seed++) {
    for (const name of Object.keys(HOW)) {
      const g = GAMES[name](dice(seed));
      let said = "", taps = 0;
      while (!g.done()) { said = g.tap(HOW[name](g)); assert.ok(said, name); assert.ok(++taps <= 12, `${name} ends`); }
      assert.equal(cells(g).length, g.size);
    }
    const g = GAMES.pairs(dice(seed));
    for (let a = 0; a < 8; a++) for (let b = a + 1; b < 8; b++) if (!g.cell(a).off && !g.cell(b).off) { g.tap(a); g.tap(b); }
    assert.ok(g.done(), "pairs");
  }
});

test("a wrong tap costs nothing", () => {
  const odd = GAMES.odd(dice(3)), before = cells(odd);
  assert.match(odd.tap((HOW.odd(odd) + 1) % 12), /Look again/);
  assert.deepEqual(cells(odd), before);
  const order = GAMES.order(dice(3));
  assert.equal(order.tap(cells(order).findIndex((c) => c.text === "5")), "Where's 1?");
});

test("pairs: two that don't match stay up until the next tap, and one card isn't a pair with itself", () => {
  const g = GAMES.pairs(dice(5));
  g.tap(0); assert.equal(g.tap(0), "");
  const other = [1, 2, 3, 4, 5, 6, 7].find((i) => { const t = GAMES.pairs(dice(5)); t.tap(0); return /Not a pair/.test(t.tap(i)); });
  g.tap(other);
  assert.notEqual(g.cell(0).text, "?");
  g.tap([1, 2, 3].find((i) => i !== other));
  assert.equal(g.cell(0).text, "?");
});

test("another game is always a different one, and each gets its turn", () => {
  const random = dice(9), seen = new Set();
  for (let i = 0, last = ""; i < 200; i++) { const now = pick(random, last); assert.notEqual(now, last); seen.add(now); last = now; }
  assert.deepEqual([...seen].sort(), Object.keys(GAMES).sort());
  assert.equal(new Set(FACES).size, FACES.length);
  for (const [a, b] of LOOKALIKES) assert.notEqual(a, b);
});
