// Three in a row: the rules, the hints and Botty. Node built-ins only: node --test tests/
"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const T = require("../site/js/three-logic.js");
const { seeded } = require("../site/js/games-logic.js");
// "x" is player 0, "o" player 1, "." empty.
const at = (text, turn = 0) => ({ cells: [...text.replace(/\s/g, "")].map((c) => ({ x: 0, o: 1, ".": null })[c]), turn });

test("three in a row: every line wins, and only a whole line", () => {
  assert.equal(T.LINES.length, 8);
  for (const l of T.LINES) assert.deepEqual(T.lineOf(at(".........").cells.map((_, i) => (l.includes(i) ? 1 : null))), l);
  assert.equal(T.lineOf(at("xx. oo. ...").cells), null);
  assert.equal(T.over(at("xox xxo oxo")), true, "a full board is over");
});
test("three in a row: a taken square and a finished game change nothing", () => {
  const s = T.play(T.newGame(1), 4);
  assert.deepEqual([s.cells[4], s.turn], [1, 0]);
  assert.equal(T.play(s, 4), s);
  const won = at("xxx oo. ...", 1);
  assert.equal(T.play(won, 5), won);
});
test("three in a row: a hint wins first, then blocks, then makes two chances", () => {
  assert.deepEqual(T.hint(at("xx. oo. ...")), { at: 2, why: "win" });
  assert.deepEqual(T.hint(at("oo. x.. x..", 0)), { at: 2, why: "block" });
  const s = at("x.. .o. ..x"); // o in the middle, x in two corners: a third corner makes two chances
  const h = T.hint(s);
  assert.equal(h.why, "fork");
  assert.equal(T.wins(T.play(s, h.at).cells, 0).length, 2);
  assert.deepEqual(T.hint(T.newGame()), { at: 4, why: "middle" });
});
test("three in a row: whoever follows the hints never loses, whatever the other one does", () => {
  let games = 0;
  const seen = new Set();
  const go = (s, me) => {
    const key = me + JSON.stringify(s);
    if (seen.has(key)) return;
    seen.add(key);
    if (T.over(s)) {
      games += 1;
      if (T.lineOf(s.cells)) assert.equal(1 - s.turn, me, JSON.stringify(s.cells));
      return;
    }
    if (s.turn === me) go(T.play(s, T.hint(s).at), me);
    else for (const i of T.free(s.cells)) go(T.play(s, i), me);
  };
  for (const me of [0, 1]) for (const first of [0, 1]) go(T.newGame(first), me);
  assert.ok(games > 50);
});
test("three in a row: Advanced always wins or blocks when it can, Beginner often forgets", () => {
  const rand = seeded(5);
  const s = at("xx. o.. ..o", 1);
  let blocked = 0;
  for (let i = 0; i < 400; i++) {
    assert.equal(T.pick(at("xx. oo. ...", 1), "full", rand), 5);
    assert.equal(T.pick(s, "full", rand), 2);
    blocked += T.pick(s, "easy", rand) === 2 ? 1 : 0;
  }
  assert.ok(blocked > 120 && blocked < 260, `${blocked} of 400`);
});
test("three in a row: a child tapping anywhere wins some, and thinking ahead beats Advanced", (t) => {
  const rand = seeded(9);
  const run = (level, mine) => {
    let won = 0;
    for (let g = 0; g < 600; g++) {
      let s = T.newGame(g % 2);
      while (!T.over(s)) s = T.play(s, s.turn === 0 ? mine(s) : T.pick(s, level, rand));
      if (T.lineOf(s.cells) && s.turn === 1) won += 1;
    }
    return won / 600;
  };
  const anywhere = run("easy", (s) => { const f = T.free(s.cells); return f[Math.floor(rand() * f.length)]; });
  const ahead = run("full", (s) => T.hint(s).at);
  t.diagnostic(`anywhere, Beginner: ${anywhere.toFixed(2)}; hints, Advanced: ${ahead.toFixed(2)}`);
  assert.ok(anywhere > 0.25, `${anywhere}`);
  assert.ok(ahead > 0.3, `${ahead}`);
});
