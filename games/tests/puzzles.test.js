// Word games, Sudoku and Letter snake: logic and data. Node built-ins only: node --test tests/
"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const { seeded } = require("../site/js/games-logic.js");
const W = require("../site/js/words-logic.js");
const S = require("../site/js/sudoku-logic.js");
const N = require("../site/js/snake-logic.js");
const ABC_WORDS = require("../site/js/data-abc-words.js");
const LISTS = require("../site/js/data-word-lists.js");

/* ---------- Data ---------- */

test("ABC words: capitals only, 3 to 5 letters, each with a picture, no repeats", () => {
  assert.ok(ABC_WORDS.length >= 15);
  for (const r of ABC_WORDS) {
    assert.match(r.word, /^[A-Z]{3,5}$/, r.word);
    assert.ok(r.picture && r.picture.length <= 8, r.word);
  }
  assert.equal(new Set(ABC_WORDS.map((r) => r.word)).size, ABC_WORDS.length);
});

test("word lists: every theme has at least 5 words that fit an 8x8 grid, with short clues", () => {
  const themes = W.byTheme(LISTS);
  assert.ok(Object.keys(themes).length >= 3);
  for (const [t, words] of Object.entries(themes)) {
    assert.ok(words.filter((w) => w.word.length <= 8).length >= 5, t);
    for (const w of words) assert.ok(w.clue && w.clue.length <= 60 && !w.clue.toUpperCase().includes(w.word), `${w.word}: clue must not give the word away`);
  }
  assert.equal(new Set(LISTS.map((r) => r.word)).size, LISTS.length, "no word twice");
});

/* ---------- ABC train ---------- */

test("ABC train: letter runs stay inside A to Z, and only the next letter counts", () => {
  assert.deepEqual(W.letterRun(0, 4), ["A", "B", "C", "D"]);
  assert.deepEqual(W.letterRun(25, 4), ["W", "X", "Y", "Z"], "clamped at the end");
  assert.ok(W.nextOk(["A", "B"], [], "A"));
  assert.ok(!W.nextOk(["A", "B"], [], "B"));
  assert.ok(!W.nextOk(["A", "B"], ["A", "B"], "C"), "train already full");
  const tiles = W.spellTiles("CAT", 2, seeded(1));
  assert.equal(tiles.length, 5);
  assert.deepEqual(tiles.filter((t) => "CAT".includes(t)).sort(), ["A", "C", "T"]);
  assert.deepEqual(W.spellTiles("cat", 2, seeded(1)), [], "junk words are refused");
});

/* ---------- Word search and jumbles ---------- */

test("word search: every word is really in the grid, reading forwards, and wordAt finds it both ways", () => {
  const themes = W.byTheme(LISTS);
  const r = seeded(4);
  for (const [t, list] of Object.entries(themes)) {
    for (let k = 0; k < 20; k++) {
      const words = list.map((w) => w.word).filter((w) => w.length <= 8).slice(0, 6);
      const ws = W.makeWordSearch(words, 8, r);
      assert.ok(ws, `${t}: fits`);
      assert.deepEqual(ws.placed.map((p) => p.word).sort(), [...words].sort());
      for (const p of ws.placed) {
        assert.equal(p.cells.map(([x, y]) => ws.grid[y][x]).join(""), p.word);
        assert.equal(W.wordAt(ws.placed, p.cells[0], p.cells.at(-1)), p.word);
        assert.equal(W.wordAt(ws.placed, p.cells.at(-1), p.cells[0]), p.word, "backwards tap order works too");
      }
      for (const row of ws.grid) for (const ch of row) assert.match(ch, /^[A-Z]$/);
    }
  }
  assert.equal(W.wordAt([], [0, 0], [1, 1]), null);
});

test("jumbles are never the word itself (unless every letter is the same)", () => {
  const r = seeded(7);
  for (const row of LISTS) {
    const j = W.jumble(row.word, r);
    assert.deepEqual([...j].sort(), row.word.split("").sort());
    assert.notEqual(j.join(""), row.word, row.word);
  }
  assert.deepEqual(W.jumble("AAA", r), ["A", "A", "A"]);
});

/* ---------- Sudoku ---------- */

test("sudoku: puzzles of every size have exactly one solution, the right number of clues, and match it", () => {
  for (const size of S.SIZES) {
    const r = seeded(size * 11);
    for (let k = 0; k < (size === 9 ? 5 : 30); k++) {
      const { puzzle, solution } = S.makePuzzle(size, r);
      assert.equal(puzzle.length, size * size);
      assert.ok(S.isSolved(solution, size), "solution is valid");
      assert.equal(S.countSolutions(puzzle, size, 2), 1, "unique");
      assert.ok(puzzle.filter(Boolean).length >= S.CLUES[size] - 1 && puzzle.filter(Boolean).length <= S.CLUES[size] + 6, `${size}: clue count`);
      puzzle.forEach((v, i) => v && assert.equal(v, solution[i]));
    }
  }
});

test("sudoku: peers, clashes and stars", () => {
  assert.equal(S.peers(9, 0).length, 20);
  assert.equal(S.peers(6, 0).length, 12);
  assert.equal(S.peers(4, 0).length, 7);
  const g = [1, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
  assert.deepEqual(S.conflicts(g, 4), [0, 1]);
  assert.equal(S.isSolved(g, 4), false);
  assert.deepEqual([0, 1, 2, 3].map(S.sudokuStars), [3, 2, 2, 1]);
  assert.throws(() => S.makePuzzle(5, seeded(1)));
});

/* ---------- Letter snake ---------- */

test("snake: letters start off the snake and away from its head; it moves, turns, but never reverses", () => {
  for (let seed = 1; seed < 40; seed++) {
    const s = N.newSnake("CAT", seeded(seed));
    assert.equal(s.letters.length, 5, "3 letters + 2 decoys");
    for (const l of s.letters) {
      assert.ok(!s.body.some(([x, y]) => x === l.at[0] && y === l.at[1]));
      assert.ok(Math.abs(l.at[0] - s.body[0][0]) + Math.abs(l.at[1] - s.body[0][1]) > 2);
    }
  }
  let s = N.newSnake("CAT", seeded(1));
  assert.equal(N.turn(s, "left").dir, "right", "can't turn straight back");
  s = N.turn(s, "up");
  const moved = N.step(s, seeded(1));
  assert.deepEqual(moved.body[0], [4, 4]);
  assert.equal(moved.body.length, 3);
});

test("snake: right letters grow it and spell the word; wrong ones hop away; walls end the game", () => {
  const r = seeded(3);
  let s = N.newSnake("AB", r);
  const head = s.body[0];
  // Put "A" right in front of the snake, and a wrong letter after it.
  s = Object.freeze({ ...s, letters: [{ letter: "A", at: [head[0] + 1, head[1]] }, { letter: "Z", at: [head[0] + 2, head[1]] }, { letter: "B", at: [head[0] + 3, head[1]] }] });
  s = N.step(s, r);
  assert.equal(s.last, "letter");
  assert.equal(s.body.length, 4);
  s = N.step(s, r);
  assert.equal(s.last, "wrong");
  assert.equal(s.body.length, 4, "no growing on a wrong letter");
  assert.ok(!s.letters.some((l) => l.letter === "Z" && l.at[0] === head[0] + 2 && l.at[1] === head[1]), "Z hopped away");
  s = N.step(s, r);
  assert.equal(s.last, "won");
  assert.ok(s.won);
  let w = N.newSnake("CAT", r);
  for (let i = 0; i < 10 && w.alive; i++) w = N.step(Object.freeze({ ...w, letters: [] }), r);
  assert.equal(w.last, "wall");
  assert.equal(N.step(w, r), w, "a finished game doesn't move");
});
