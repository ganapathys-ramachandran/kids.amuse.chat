// Dots and boxes: the rules, the hints and Botty. Node built-ins only: node --test tests/
"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const B = require("../site/js/boxes-logic.js");
const { seeded } = require("../site/js/games-logic.js");
const draw = (s, ...lines) => lines.reduce((t, i) => B.play(t, i), s);
const [top, bottom, left, right] = B.round(3, 0);

test("dots and boxes: every line has a spot of its own, and one or two boxes beside it", () => {
  for (const n of [3, 4]) {
    assert.equal(B.count(n), 2 * n * (n + 1));
    for (let i = 0; i < B.count(n); i++) {
      const { x, y } = B.place(n, i);
      assert.equal(B.lineAt(n, x, y), i);
      const edge = x === 0 || y === 0 || x === 2 * n || y === 2 * n;
      assert.equal(B.beside(n, i).length, edge ? 1 : 2);
    }
  }
  assert.equal(B.lineAt(3, 7, 0), -1);
  assert.equal(B.lineAt(3, 1, 1), -1, "that's the middle of a box");
});
test("dots and boxes: turns alternate, but whoever closes a box gets it and goes again", () => {
  let s = draw(B.newGame(3), top, bottom, left);
  assert.equal(s.turn, 1);
  assert.deepEqual(B.closing(s), [right]);
  s = B.play(s, right);
  assert.deepEqual([s.boxes[0], s.turn, B.score(s)], [1, 1, [0, 1]]);
  assert.equal(B.play(s, right), s, "a line that's there changes nothing");
});
test("dots and boxes: one line can close two boxes", () => {
  const [, , l2, r2] = B.round(3, 1);
  assert.equal(l2, right);
  const [t2, b2] = B.round(3, 1);
  const s = B.play(draw(B.newGame(3), top, bottom, left, t2, b2, r2), right);
  assert.deepEqual(B.score(s), [2, 0]);
});
test("dots and boxes: a hint closes a box, else stays safe, else gives away the fewest", () => {
  assert.equal(B.hint(draw(B.newGame(3), top, bottom, left)).why, "close");
  const s = draw(B.newGame(3), top, bottom);
  const h = B.hint(s);
  assert.equal(h.why, "safe");
  assert.equal(B.gives(s, h.at), 0);
  assert.ok(!B.safe(s).includes(left), "a third side gives the box away");
  assert.equal(B.gives(s, left), 1);
  const rand = seeded(4);
  let t = B.newGame(4);
  while (B.safe(t).length) t = B.play(t, B.safe(t)[Math.floor(rand() * B.safe(t).length)]);
  const last = B.hint(t);
  assert.equal(last.why, "least");
  assert.equal(last.boxes, Math.min(...B.free(t).map((i) => B.gives(t, i))));
});
test("dots and boxes: Botty always finishes a game; Advanced beats Beginner; whoever follows the hints mostly beats Beginner", () => {
  const game = (n, one, two, seed) => {
    const rand = seeded(seed);
    let s = B.newGame(n, seed % 2);
    for (let k = 0; k < B.count(n); k++) {
      const i = (s.turn ? two : one)(s, rand);
      assert.ok(B.free(s).includes(i));
      s = B.play(s, i);
    }
    assert.ok(B.over(s));
    const [a, b] = B.score(s);
    assert.equal(a + b, n * n);
    return a > b;
  };
  const botty = (level) => (s, rand) => B.pick(s, level, rand);
  let strong = 0, hints = 0;
  for (let seed = 1; seed <= 60; seed++) {
    strong += game(3, botty("full"), botty("easy"), seed);
    hints += game(3, (s) => B.hint(s).at, botty("easy"), seed);
  }
  assert.ok(strong >= 45, `${strong} of 60`);
  assert.ok(hints >= 45, `${hints} of 60`);
});
