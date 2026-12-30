// Pallanguzhi: the rules and Botty. Node built-ins only: node --test tests/
"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const { seeded } = require("../site/js/games-logic.js");
const C = require("../site/js/cups-logic.js");
const all = (s) => s.cups.reduce((a, b) => a + b, 0) + s.won[0] + s.won[1];
const at = (cups, more) => ({ ...C.newGame("easy"), cups, ...more });

test("pallanguzhi: the big board is the real one, seven cups each", () => {
  const s = C.newGame("full");
  assert.equal(s.cups.length, 14);
  assert.deepEqual(C.moves(s), [0, 1, 2, 3, 4, 5, 6]);
  assert.deepEqual(C.moves({ ...s, turn: 1 }), [7, 8, 9, 10, 11, 12, 13]);
});

test("pallanguzhi: one in each cup, then the cup after an empty one is won", () => {
  const r = C.play(at([2, 0, 0, 0, 4, 1, 1, 1, 1, 1]), 0);
  assert.deepEqual(r.steps.map((x) => `${x.do} ${x.at}`), ["lift 0", "drop 1", "drop 2", "win 4"]);
  assert.equal(r.prize, 4);
  assert.deepEqual(r.state.won, [4, 0]);
  assert.deepEqual(r.state.cups, [0, 1, 1, 0, 0, 1, 1, 1, 1, 1]);
  assert.equal(r.state.turn, 1);
});

test("pallanguzhi: if the next cup isn't empty, pick it up and carry on, round the corner too", () => {
  const r = C.play(at([1, 1, 0, 0, 0, 0, 3, 0, 1, 1], { turn: 1 }), 9);
  // 9 drops in 0, lifts 1, drops in 2; 3 is empty, and beyond it 4 holds nothing
  assert.deepEqual(r.steps.map((x) => `${x.do} ${x.at}`), ["lift 9", "drop 0", "lift 1", "drop 2", "win 4"]);
  assert.equal(r.prize, 0);
  assert.equal(r.state.quiet, 1);
});

test("pallanguzhi: only your own cups, and only full ones", () => {
  const s = at([0, 1, 1, 1, 1, 1, 1, 1, 1, 1]);
  for (const i of [0, 5, 9, 10, -1]) assert.equal(C.play(s, i), null, String(i));
});

test("pallanguzhi: with nothing left to lift, everyone keeps their own side", () => {
  const r = C.play(at([0, 0, 0, 1, 0, 0, 0, 0, 0, 0]), 3); // drops in 4; the far side has nothing
  assert.equal(r.state.over, true);
  assert.deepEqual(r.state.won, [1, 0]);
  assert.equal(C.winner(r.state), 0);
  assert.equal(C.winner({ ...r.state, won: [5, 5] }), "both");
  assert.equal(C.play(r.state, 4), null);
});

const anything = (s, rand) => C.moves(s)[Math.floor(rand() * C.moves(s).length)];
const counts = (s) => C.best(s).cups[0];
function season(level, child, games = 300) {
  const rand = seeded(20261230);
  let wins = 0;
  let longest = 0;
  for (let g = 0; g < games; g++) {
    let s = C.newGame(level, g % 2);
    const total = all(s);
    for (let k = 0; !s.over; k++) {
      const r = C.play(s, s.turn === 1 ? C.pick(s, rand) : child(s, rand));
      s = r.state;
      longest = Math.max(longest, r.steps.length);
      assert.equal(all(s), total, "a cowrie got lost");
      assert.ok(k < 200, "it goes on for ever");
    }
    wins += C.winner(s) === 0;
  }
  return { wins: Math.round((wins / games) * 100), longest };
}

test("pallanguzhi: every game ends, nothing gets lost, tapping anything can win, and counting ahead wins most", (t) => {
  for (const level of Object.keys(C.LEVELS)) {
    const [lucky, clever] = [season(level, anything), season(level, counts)];
    t.diagnostic(`${level}: taps anything ${lucky.wins}%, counts ahead ${clever.wins}%, longest turn ${lucky.longest} steps`);
    assert.ok(lucky.wins >= 5, `${level}: ${lucky.wins}%`);
    assert.ok(clever.wins >= 50 && clever.wins > lucky.wins + 15, `${level}: ${clever.wins}%`);
    assert.ok(lucky.longest < 180, `${level}: a turn of ${lucky.longest} steps`);
  }
});

test("pallanguzhi: a turn that would go round for ever ends", () => {
  const rand = seeded(5);
  for (let k = 0; k < 3000; k++) {
    const s = { ...C.newGame("full"), cups: Array.from({ length: 14 }, () => Math.floor(rand() * 6)) };
    for (const m of C.moves(s)) assert.ok(C.play(s, m).steps.filter((x) => x.do === "lift").length <= C.MOST_LIFTS);
  }
});
