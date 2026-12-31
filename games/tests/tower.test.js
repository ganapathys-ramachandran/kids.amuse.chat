// Dosai tower: the rules, the hint and the stars. Node built-ins only: node --test tests/
"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const T = require("../site/js/tower-logic.js");

test("a small one may go on a big one, never the other way round", () => {
  const s = T.move(T.newGame(3), 0, 1);
  assert.deepEqual(s, [[3, 2], [1], []]);
  assert.equal(T.can(s, 0, 1), false);
  assert.equal(T.can(s, 1, 0), true);
  assert.equal(T.can(s, 2, 0), false, "nothing to lift");
  assert.equal(T.can(s, 0, 0), false);
  assert.deepEqual(T.newGame(3), [[3, 2, 1], [], []], "a move never changes the game it came from");
});

test("the hint is the shortest way from every single position", () => {
  for (const { many } of Object.values(T.LEVELS)) {
    // Walk backwards from the end, one ring of moves after another: the true distance of every position (moves can be undone, so the way back is as long).
    const far = new Map();
    let ring = [[[], [], T.newGame(many)[0]]];
    far.set(JSON.stringify(ring[0]), 0);
    for (let d = 1; ring.length; d++) {
      const next = [];
      for (const s of ring) for (const a of [0, 1, 2]) for (const b of [0, 1, 2]) {
        if (!T.can(s, a, b)) continue;
        const to = T.move(s, a, b);
        if (!far.has(JSON.stringify(to))) far.set(JSON.stringify(to), d), next.push(to);
      }
      ring = next;
    }
    assert.equal(far.size, 3 ** many);
    for (const [key, d] of far) {
      const s = JSON.parse(key);
      const { next, left } = T.plan(s);
      assert.equal(left, d, key);
      if (!d) { assert.equal(next, null); assert.ok(T.done(s)); continue; }
      assert.ok(T.can(s, next.from, next.to) && T.top(s[next.from]) === next.size, key);
      assert.equal(far.get(JSON.stringify(T.move(s, next.from, next.to))), d - 1, key);
    }
    assert.equal(far.get(JSON.stringify(T.newGame(many))), T.fewest(many));
  }
});

test("three stars for the fewest moves, and always at least one", () => {
  assert.deepEqual([7, 8, 11, 12, 99].map((m) => T.stars(m, 3)), [3, 2, 2, 1, 1]);
});

test("it begins with two dosais, and each level has one more", () => {
  assert.deepEqual(Object.values(T.LEVELS).map((l) => l.many), [2, 3, 4, 5]);
  // On the smallest tower the page says after the first move "Now the big one can go to Paati": true if the small one went to the spare plate.
  assert.ok(T.can(T.move(T.newGame(2), 0, 1), 0, T.GOAL));
});
