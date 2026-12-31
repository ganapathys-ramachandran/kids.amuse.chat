// Games corner logic and data. Node built-ins only: node --test tests/
"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const G = require("../site/js/games-logic.js");
const SPOT = require("../site/js/data-spot-the-ai.js");
const MAZE = require("../../shared/js/coding-logic.js");

/* ---------- Helpers ---------- */

test("seeded randomness repeats, and shuffle keeps every item without changing the input", () => {
  assert.deepEqual([G.seeded(5)(), G.seeded(5)()], [G.seeded(5)(), G.seeded(5)()]);
  const list = Object.freeze([1, 2, 3, 4, 5, 6]);
  const out = G.shuffle(list, G.seeded(1));
  assert.deepEqual([...out].sort(), [...list]);
  assert.notDeepEqual(out, [...list]);
});

/* ---------- Maze runs ---------- */

test("maze levels get harder, and every level's maze is solvable", () => {
  assert.deepEqual([1, 2, 3, 4, 6, 7, 20].map(G.mazeKind), ["first", "first", "first", "loops", "loops", "secret", "secret"]);
  const r = G.seeded(9);
  for (let level = 1; level <= 12; level++) {
    const p = MAZE.makeMaze(G.mazeKind(level), r);
    const prog = MAZE.solve(p);
    assert.equal(MAZE.run(p, prog).outcome, "goal", `level ${level}`);
    assert.equal(G.mazeStars(prog.length, p.best), 3, "the best program earns 3 stars");
  }
});

test("a child's own maze: how long the way is, no way at all, and never more steps than Botty can remember", () => {
  assert.deepEqual([MAZE.ownMaze([]).moves, MAZE.ownMaze([[1, 0], [0, 1]]).moves, MAZE.ownMaze([[1, 0], [0, 1]]).best], [8, null, null]);
  const snake = [0, 1, 2, 3].map((x) => [x, 1]).concat([1, 2, 3, 4].map((x) => [x, 3]));
  const long = MAZE.ownMaze(snake);
  assert.deepEqual([long.moves, long.loops, long.best], [16, true, 5]);
  const r = G.seeded(4);
  let open = 0;
  for (let i = 0; i < 3000; i++) {
    const walls = [];
    for (let k = 1; k < 24; k++) if (r() < 0.35) walls.push([k % 5, Math.floor(k / 5)]);
    const p = MAZE.ownMaze(walls);
    if (p.moves === null) continue;
    open++;
    const program = MAZE.solve(p);
    assert.ok(program.length === p.best && p.best <= MAZE.MAX_BLOCKS, JSON.stringify(walls));
    assert.equal(MAZE.run(p, program).outcome, "goal");
  }
  assert.ok(open > 200, String(open));
});

test("maze stars: 3 for the best, 2 when close, 1 for any win, 0 for nonsense", () => {
  assert.equal(G.mazeStars(5, 5), 3);
  assert.equal(G.mazeStars(7, 5), 2);
  assert.equal(G.mazeStars(8, 5), 1);
  for (const bad of [[0, 5], [5, 0], [NaN, 5], [5.5, 5], [null, 5]]) assert.equal(G.mazeStars(...bad), 0);
});

/* ---------- Memory match ---------- */

test("memory deck: every face twice, shuffled, nothing face up or matched", () => {
  const s = G.newMemory(G.seeded(3));
  assert.equal(s.deck.length, G.MEMORY_FACES.length * 2);
  for (const f of G.MEMORY_FACES) assert.equal(s.deck.filter((x) => x === f).length, 2, f);
  assert.deepEqual([s.up, s.matched, s.moves], [[], [], 0]);
  for (const f of G.MEMORY_FACES) assert.ok(G.MEMORY_NAMES[f], f);
});

test("memory: three levels, sixteen friends, the home gang first, then somebody new", () => {
  assert.deepEqual(Object.values(G.MEMORY_LEVELS), [6, 8, 10]);
  const all = Object.keys(G.MEMORY_FRIENDS);
  assert.equal(all.length, 16);
  const rand = G.seeded(7);
  assert.deepEqual(G.memoryFaces(6, rand, true), G.MEMORY_FACES, "the first game");
  const met = new Set();
  for (let i = 0; i < 40; i++) {
    for (const pairs of Object.values(G.MEMORY_LEVELS)) {
      const faces = G.memoryFaces(pairs, rand, false);
      assert.equal(new Set(faces).size, pairs);
      faces.forEach((f) => met.add(f));
    }
  }
  assert.deepEqual([...met].sort(), all.slice().sort(), "everybody comes sooner or later");
  for (const id of all) {
    assert.ok(G.MEMORY_NAMES[id].length <= 8, `${id}: too long for a narrow card`);
    assert.ok(G.memoryHello(id).length <= 52, G.memoryHello(id));
  }
  assert.equal(G.memoryHello("injera"), "Selam! says Injera, from Ethiopia.");
});

test("memory: flip, miss, close, match, done; illegal flips are ignored", () => {
  let s = G.newMemory(G.seeded(3), ["a", "b"]);
  const pos = (id) => s.deck.map((x, i) => (x === id ? i : -1)).filter((i) => i >= 0);
  const [a1, a2] = pos("a");
  const [b1, b2] = pos("b");
  let r = G.flip(s, a1);
  assert.equal(r.event, "flip");
  s = r.state;
  assert.equal(G.flip(s, a1).event, "ignored", "same card twice");
  r = G.flip(s, b1);
  assert.equal(r.event, "miss");
  s = r.state;
  assert.equal(s.moves, 1);
  assert.equal(G.flip(s, a2).event, "ignored", "two cards already face up");
  s = G.closeMiss(s);
  s = G.flip(s, a1).state;
  r = G.flip(s, a2);
  assert.equal(r.event, "match");
  s = r.state;
  assert.equal(G.flip(s, a1).event, "ignored", "matched cards stay put");
  s = G.flip(s, b1).state;
  r = G.flip(s, b2);
  assert.equal(r.event, "done");
  assert.equal(r.state.moves, 3);
  for (const bad of [-1, 4, 1.5, "0", null]) assert.equal(G.flip(G.newMemory(G.seeded(1), ["a", "b"]), bad).event, "ignored", String(bad));
  assert.ok(Object.isFrozen(r.state) && Object.isFrozen(r.state.matched));
});

test("memory stars", () => {
  assert.equal(G.memoryStars(6, 6), 3);
  assert.equal(G.memoryStars(8, 6), 3);
  assert.equal(G.memoryStars(12, 6), 2);
  assert.equal(G.memoryStars(13, 6), 1);
  assert.equal(G.memoryStars(5, 6), 0, "can't finish in fewer moves than pairs");
});

test("playing together: a pair is another go, a miss passes the turn, and draws are shared", () => {
  let t = G.newTeam(3, 4);
  assert.deepEqual([t.turn, t.pairs], [1, [0, 0, 0]], "the second one starts");
  t = G.teamAfter(t, "flip");
  assert.equal(t.turn, 1);
  t = G.teamAfter(t, "match");
  assert.deepEqual([t.turn, t.pairs], [1, [0, 1, 0]]);
  t = G.teamAfter(G.teamAfter(t, "miss"), "miss");
  assert.equal(t.turn, 0, "round to the first again");
  assert.deepEqual(G.leaders(t), [1]);
  t = G.teamAfter(t, "done");
  assert.deepEqual(G.leaders(t), [0, 1]);
  for (const odd of [0, -2, NaN, "x"]) assert.equal(G.newTeam(odd).pairs.length, 1);
  assert.equal(G.newTeam(99).pairs.length, G.PEOPLE.length);
  const { PLAYERS, TEAMS } = require("../site/js/ladders-logic.js");
  assert.deepEqual(G.PEOPLE.map((p) => ({ ...p })), TEAMS.three.map((p) => ({ ...PLAYERS[p] })), "the same animals as in Snakes & Ladders");
});

/* ---------- Spot the AI ---------- */

test("spot data: real, ai or check answers, short clear text, plenty of both kinds, no duplicates", () => {
  assert.ok(SPOT.length >= 12);
  const real = SPOT.filter((r) => r.answer === "real").length;
  const ai = SPOT.filter((r) => r.answer === "ai").length;
  const check = SPOT.filter((r) => r.answer === "check").length;
  assert.equal(real + ai + check, SPOT.length, "every answer is real, ai or check");
  assert.ok(real >= 5 && ai >= 6 && check >= 6);
  assert.equal(new Set(SPOT.map((r) => r.picture)).size, SPOT.length);
  const asks = /\b(what('?s| is) your|how old are you|where do you live|tell me your|send (me )?a (photo|picture))\b/i;
  for (const r of SPOT) {
    assert.ok(r.picture.length <= 180 && r.clue.length <= 160, r.picture);
    assert.ok(!/<[a-z]/i.test(r.picture + r.clue), "no HTML");
    assert.ok(!asks.test(r.picture + r.clue), "never asks for personal info");
  }
});

test("spot rounds: 8 per game, some of each answer, all different, and answers are checked exactly", () => {
  for (let seed = 1; seed < 30; seed++) {
    const rounds = G.spotRounds(SPOT, 8, G.seeded(seed));
    assert.equal(rounds.length, 8);
    assert.deepEqual(["ai", "real", "check"].map((a) => rounds.filter((r) => r.answer === a).length), [3, 2, 3]);
    assert.equal(new Set(rounds.map((r) => r.picture)).size, 8);
  }
  const r = SPOT.find((x) => x.answer === "ai");
  assert.equal(G.spotRight(r, "ai"), true);
  assert.equal(G.spotRight(r, "real"), false);
  assert.equal(G.spotRight(r, "AI"), false);
  assert.equal(G.spotRight(null, "ai"), false);
  assert.deepEqual(G.spotRounds([{ picture: "x", answer: "maybe", clue: "y" }], 8, G.seeded(1)), [], "bad rows are skipped");
});

test("spot: four games in a row without a picture coming back, and then it goes on", () => {
  for (let seed = 1; seed < 20; seed++) {
    const rand = G.seeded(seed);
    const seen = new Set();
    const shown = [1, 2, 3, 4].flatMap(() => G.spotRounds(SPOT, 8, rand, seen).map((r) => r.picture));
    assert.equal(new Set(shown).size, 32);
    for (let game = 5; game < 9; game++) assert.equal(new Set(G.spotRounds(SPOT, 8, rand, seen).map((r) => r.picture)).size, 8);
  }
});

/* ---------- Rhythm copycat ---------- */

test("rhythm: patterns grow one beat a level up to 8, using only the four pads", () => {
  assert.deepEqual([1, 2, 3, 6, 10].map((n) => G.beatsFor(n)), [3, 4, 5, 8, 8]);
  const r = G.seeded(2);
  for (let level = 1; level <= 10; level++) {
    const p = G.rhythmPattern(level, r);
    assert.equal(p.length, G.beatsFor(level));
    for (const pad of p) assert.ok(G.PADS.includes(pad));
  }
});

test("rhythm: harder levels start longer, and never pass 8", () => {
  for (const { start, gap } of Object.values(G.RHYTHM_LEVELS)) {
    assert.equal(G.rhythmPattern(1, G.seeded(3), start).length, start);
    assert.equal(G.rhythmPattern(9, G.seeded(3), start).length, G.MAX_BEATS);
    assert.ok(gap >= 350, "time to hear each one");
  }
});

test("rhythm: together, tap the whole beat and then add one", () => {
  assert.equal(G.chainTap([], [], "hat"), "added", "the first one just begins");
  const beat = ["kick", "clap"];
  assert.equal(G.chainTap(beat, [], "kick"), "going");
  assert.equal(G.chainTap(beat, ["kick"], "clap"), "copied");
  assert.equal(G.chainTap(beat, ["kick"], "hat"), "wrong");
  assert.equal(G.chainTap(beat, beat, "hat"), "added");
});

test("rhythm: taps are right so far, wrong at the first mistake, or done", () => {
  const p = ["kick", "hat", "clap"];
  assert.equal(G.checkTaps(p, []), "going");
  assert.equal(G.checkTaps(p, ["kick"]), "going");
  assert.equal(G.checkTaps(p, ["kick", "snare"]), "wrong");
  assert.equal(G.checkTaps(p, ["kick", "hat", "clap"]), "done");
  assert.equal(G.checkTaps(p, ["kick", "hat", "clap", "kick"]), "wrong", "an extra tap is a mistake");
});

test("memory partners: every picture once, enough for the biggest game, short words, and a card for each half", () => {
  const all = Object.values(G.MEMORY_PARTNERS);
  assert.ok(all.length >= Math.max(...Object.values(G.MEMORY_LEVELS)) + 5);
  const pictures = all.flatMap(([a, , b]) => [a, b]);
  assert.equal(new Set(pictures).size, pictures.length);
  for (const [, , , , why] of all) assert.ok(why.length <= 54, why);
  const ids = G.memoryPartners(10, () => 0.4);
  assert.equal(new Set(ids).size, 10);
  const deck = ["lock", "web", "lock", "web"];
  assert.deepEqual([0, 1, 2, 3].map((i) => G.partnerCard(deck, i)[1]), ["a key", "a spider", "a lock", "a web"]);
});
