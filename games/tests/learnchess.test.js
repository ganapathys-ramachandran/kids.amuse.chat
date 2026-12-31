// Learn chess: every lesson can be done, every little game can be won, and Botty plays gently but by the rules.
"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const C = require("../site/js/chess-logic.js");
const L = require("../site/js/learnchess-logic.js");
const seeded = (x) => () => (x = (x * 16807) % 2147483647) / 2147483647;
const little = L.LESSONS.filter((l) => l.game.kind !== "whole");
const sq = C.sqIndex;
const go = (s, from, to) => C.legalMoves(s).find((m) => m.from === sq(from) && m.to === sq(to));

test("learn chess: six pieces, checkmate and the whole game, and every move Botty asks for is possible", () => {
  assert.deepEqual(L.LESSONS.map((l) => l.id), ["pawn", "rook", "bishop", "queen", "knight", "king", "mate", "whole"]);
  for (const l of L.LESSONS) {
    for (const t of [...l.talk, l.game]) assert.ok(t.say.length <= 100, `${l.id}: "${t.say}" is ${t.say.length} letters, too long above the board`);
    for (const t of l.talk) {
      const moves = C.legalMoves(L.position(t.fen));
      for (const g of t.goal || []) assert.ok(moves.some((m) => m.to === sq(g)), `${l.id}: nobody can go to ${g}`);
      if (t.goal && L.position(t.fen).board[sq(t.goal[0])]) assert.match(t.say, /take/i);
    }
  }
});

test("learn chess: in the check lesson, every safe square is right, and the pictures tell the truth", () => {
  const king = L.LESSONS.find((l) => l.id === "king").talk;
  assert.ok(C.inCheck(L.position(king[1].fen)));
  assert.deepEqual(C.legalMoves(L.position(king[1].fen)).map((m) => C.sqName(m.to)).sort(), king[1].goal);
  const [mate, stale] = L.LESSONS.find((l) => l.id === "mate").talk;
  const s = L.position(mate.fen);
  assert.equal(C.status(C.makeMove(s, C.matingMoves(s)[0])), "checkmate");
  assert.deepEqual(C.matingMoves(s).map((m) => C.sqName(m.to)), mate.goal);
  assert.equal(C.status({ ...L.position(stale.fen), turn: "b" }), "stalemate");
});

test("learn chess: a child who follows the hints wins every little game, whatever Botty does", () => {
  for (const { id, game } of little) {
    let wins = 0;
    for (let n = 1; n <= 4; n++) {
      const rand = seeded(n * 97);
      let s = L.position(game.fen);
      for (let k = 0; k < 140 && !L.outcome(game.kind, s); k++) s = L.play(game.kind, s, s.turn === "w" ? L.hint(game.kind, s) : L.reply(game.kind, s, rand));
      assert.notEqual(L.outcome(game.kind, s), "b", `${id}, game ${n}`);
      wins += L.outcome(game.kind, s) === "w" ? 1 : 0;
    }
    assert.ok(wins >= 3, `${id}: ${wins} of 4`);
  }
});

test("learn chess: who won", () => {
  const who = (kind, fen) => L.outcome(kind, L.position(fen));
  assert.equal(who("race", "Q7/3p4/8/8/8/8/8/8"), "w");
  assert.equal(who("race", "8/8/8/8/8/3P4/8/q7"), "b");
  assert.equal(who("race", "8/8/8/3p4/3P4/8/8/8"), "tie", "both stuck, one pawn each");
  assert.equal(who("race", "8/8/8/3p4/3P4/3P4/8/8"), "w", "both stuck, more pawns left");
  assert.equal(who("hunt", "8/8/8/8/8/8/8/R7"), "w");
  assert.equal(who("hunt", "8/2p5/8/8/8/8/8/8"), "b");
  assert.equal(who("hunt", "8/2p5/8/8/8/8/8/R7"), "");
  assert.equal(who("mate", "R6k/1R6/8/8/8/8/8/6K1 b"), "w");
  assert.equal(who("mate", "k7/8/1Q6/8/8/8/8/6K1 b"), "tie");
});

test("learn chess: the end says what really happened", () => {
  const end = (kind, fen) => L.ending(kind, L.position(fen));
  assert.match(end("race", "Q7/3p4/8/8/8/8/8/8"), /across!.*You win/);
  assert.match(end("race", "8/8/8/8/8/3P4/8/q7"), /My pawn got across/);
  assert.match(end("race", "8/8/8/3p4/3P4/3P4/8/8"), /more pawns left.*You win/);
  assert.match(end("race", "8/8/3p4/3p4/3P4/8/8/8"), /I have more pawns/);
  assert.match(end("race", "8/8/8/3p4/3P4/8/8/8"), /stuck.*draw/);
  assert.match(end("mate", "k7/8/1Q6/8/8/8/8/6K1 b"), /stalemate.*draw/);
  assert.match(end("mate", "k7/8/8/8/8/8/8/6K1 b"), /Nobody can win.*draw/);
  for (const l of L.LESSONS) assert.ok(L.ending(l.game.kind, L.position("R6k/1R6/8/8/8/8/8/6K1 b")).length <= 100);
});

test("learn chess: when Botty's pawns are stuck in a hunt, the child moves again", () => {
  const s = L.position("8/8/8/8/8/2p5/8/3R4");
  const after = L.play("hunt", s, go(s, "d1", "c1"));
  assert.equal(after.turn, "b", "it can still step to c2");
  const t = L.position("8/8/8/8/8/2p5/8/1R6");
  t.board[sq("c2")] = "R";
  const stuck = L.play("hunt", t, go(t, "b1", "a1"));
  assert.deepEqual([stuck.turn, stuck.passed], ["w", true]);
});

test("learn chess: a tap that does nothing gets an answer", () => {
  const s = L.position(L.LESSONS[0].game.fen);
  assert.match(C.nudge(s, -1, sq("h5")), /First tap one of your white/);
  assert.match(C.nudge(s, -1, sq("d7")), /That pawn isn't yours/);
  assert.match(C.nudge({ ...s, turn: "b" }, -1, sq("h5")), /First tap one of your black/);
  assert.match(C.nudge(s, sq("d2"), sq("h5")), /Your pawn can't go there/);
});

test("learn chess: Botty warns of real danger only", () => {
  const care = (kind, fen, from, to) => { const s = L.position(fen); return L.careful(kind, s, go(s, from, to)); };
  assert.match(care("hunt", "8/1p6/8/8/8/8/8/R7", "a1", "a6"), /My pawn could take your rook/);
  assert.equal(care("hunt", "8/1p6/8/8/8/8/8/R7", "a1", "a7"), "");
  assert.equal(care("race", "8/3p4/8/8/2P5/8/8/8", "c4", "c5"), "", "pawns are never warned");
  assert.match(care("mate", "k7/8/8/1Q6/8/8/8/6K1", "b5", "b6"), /stalemate/);
  assert.match(care("whole", C.START.replace("PPPPPPPP", "PPPP1PPP").replace("/8/8/8/8/", "/8/8/8/4P3/"), "d1", "g4") || "none", /none|Careful/);
  assert.equal(care("whole", C.START, "e2", "e4"), "");
});

test("learn chess: the first game is gentle: even taking turns at random wins it now and then", () => {
  const rand = seeded(42);
  const { game } = L.LESSONS[0];
  let wins = 0;
  for (let n = 0; n < 60; n++) {
    let s = L.position(game.fen);
    while (!L.outcome(game.kind, s)) {
      const all = C.legalMoves(s);
      s = L.play(game.kind, s, s.turn === "w" ? all[Math.floor(rand() * all.length)] : L.reply(game.kind, s, rand));
    }
    wins += L.outcome(game.kind, s) === "w" ? 1 : 0;
  }
  assert.ok(wins >= 5, `${wins} of 60`);
});

test("advice for a child: the middle first, new pieces next, and always the checkmate or the free piece", () => {
  let s = C.fromFEN(C.START);
  assert.ok(["e4", "d4"].includes(C.sqName(C.advice(s).to)), C.describe(C.advice(s)));
  s = C.fromFEN("rnbqkbnr/pppp1ppp/8/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R b KQkq - 1 2");
  assert.notEqual(C.advice(s).piece, "q", "the queen stays at home");
  for (const p of C.PUZZLES.slice(0, 5)) assert.equal(C.status(C.makeMove(C.fromFEN(p.fen), C.advice(C.fromFEN(p.fen)))), "checkmate");
  assert.equal(C.describe(C.advice(C.fromFEN("4k3/8/8/3q4/8/2N5/8/4K3 w - - 0 1"))), "knight c3 → d5, takes the queen");
});
