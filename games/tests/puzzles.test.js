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

test("word search levels: four short words to begin with, and every theme fills every level", () => {
  const themes = W.byTheme(LISTS);
  for (const level of Object.values(W.LEVELS))
    for (const [t, list] of Object.entries(themes))
      for (let s = 1; s <= 20; s++) {
        const r = seeded(s);
        const words = W.wordsFor(list.map((w) => w.word), level, r);
        assert.ok(words.length >= Math.min(level.words, 5), `${t}, ${level.name}: ${words.length} words`);
        const ws = W.makeWordSearch(words, level.size, r, level.dirs);
        assert.equal(ws && ws.placed.length, words.length, `${t}, ${level.name}: all of them fit`);
      }
  assert.deepEqual([W.LEVELS.easy.size, W.LEVELS.easy.words], [6, 4]);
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

test("word search: the empty squares never make a word by accident", () => {
  const vowel = (c) => "AEIOU".includes(c);
  const themes = W.byTheme(LISTS);
  for (const level of Object.values(W.LEVELS))
    for (const list of Object.values(themes))
      for (let s = 1; s <= 40; s++) {
        const r = seeded(s);
        const words = W.wordsFor(list.map((w) => w.word), level, r);
        for (const a of words) for (const b of words) assert.ok(a === b || !a.includes(b), `${b} is inside ${a}`);
        const ws = W.makeWordSearch(words, level.size, r, level.dirs);
        assert.ok(ws, "there is always a grid");
        const own = new Set(ws.placed.flatMap((p) => p.cells.map(String)));
        ws.grid.forEach((row, y) => row.forEach((_, x) => {
          for (const [dx, dy] of Object.values(W.DIRS)) {
            const three = [0, 1, 2].map((k) => [x + dx * k, y + dy * k]);
            const [a, b, c] = three.map(([i, j]) => (ws.grid[j] || [])[i]);
            if (!a || !b || !c || three.every((at) => own.has(String(at)))) continue;
            assert.ok(vowel(a) || !vowel(b) || vowel(c), `${a}${b}${c} looks like a word`);
            assert.ok(!(a === b && vowel(a) !== vowel(c)) && !(b === c && vowel(a) !== vowel(c)), `${a}${b}${c} has a doubled letter`);
          }
        }));
      }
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

test("word search: a sliding finger makes a straight line, forgives a wobble and stays on the grid", () => {
  assert.deepEqual(W.lineTo(8, [1, 1], [4, 1]), [[1, 1], [2, 1], [3, 1], [4, 1]]);
  assert.deepEqual(W.lineTo(8, [4, 1], [1, 1]).at(-1), [1, 1], "backwards, too");
  assert.deepEqual(W.lineTo(8, [1, 1], [5, 2]).at(-1), [5, 1], "a wobble at the end of a word across");
  assert.deepEqual(W.lineTo(8, [2, 2], [5, 5]).at(-1), [5, 5]);
  assert.deepEqual(W.lineTo(8, [3, 3], [3, 3]), [[3, 3]]);
  for (let i = 0; i < 64; i++) {
    for (let j = 0; j < 64; j++) {
      const line = W.lineTo(8, [i % 8, i >> 3], [j % 8, j >> 3]);
      assert.deepEqual(line[0], [i % 8, i >> 3]);
      assert.ok(line.every(([x, y]) => x >= 0 && y >= 0 && x < 8 && y < 8));
    }
  }
  const ws = W.makeWordSearch(["TIGER", "CAT"], 8, seeded(3));
  for (const p of ws.placed) assert.deepEqual(W.lineTo(8, p.cells[0], p.cells.at(-1)), p.cells);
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

test("sudoku: every hint puts one more number right, so hints alone always finish the puzzle", () => {
  for (let t = 0; t < 60; t++) {
    const rand = seeded(t + 1);
    const game = S.makePuzzle([4, 6][t % 2], rand);
    const grid = game.puzzle.slice();
    grid.forEach((n, i) => {
      if (!n && rand() < 0.4) grid[i] = 1 + Math.floor(rand() * game.size); // a child's guess, often wrong
    });
    const toFix = grid.filter((n, i) => n !== game.solution[i]).length;
    for (let k = 0; k < toFix; k++) {
      const i = S.hintAt(game, grid);
      assert.notEqual(grid[i], game.solution[i], `puzzle ${t}: a hint on a square that was right`);
      grid[i] = game.solution[i];
    }
    assert.ok(S.isSolved(grid, game.size));
  }
  const game = S.makePuzzle(4, seeded(3));
  const empty = game.puzzle.lastIndexOf(0);
  assert.equal(S.hintAt(game, game.puzzle, empty), empty, "the chosen square first");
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

test("snake: two quick turns make a U-turn, never a bump into its own neck", () => {
  const r = seeded(1);
  let s = N.turn(N.turn(N.newSnake("CAT", r), "up"), "left"); // both before the next step
  s = Object.freeze({ ...s, letters: [] });
  s = N.step(N.step(s, r), r);
  assert.deepEqual([s.alive, s.body], [true, [[3, 4], [4, 4], [4, 5]]]);
  // a slip: up, then down before the step, just goes down
  s = N.step(N.turn(N.turn(N.newSnake("CAT", r), "up"), "down"), r);
  assert.deepEqual(s.body[0], [4, 6]);
  // any tapping at all: it may hit a wall or its long tail, but a three-square snake never bumps into itself
  for (let seed = 1; seed < 200; seed++) {
    const rand = seeded(seed);
    s = Object.freeze({ ...N.newSnake("CAT", rand), letters: [] });
    for (let k = 0; k < 60 && s.alive; k++) {
      for (let t = Math.floor(rand() * 4); t > 0; t--) s = N.turn(s, Object.keys(N.DIRS)[Math.floor(rand() * 4)]);
      s = N.step(s, rand);
    }
    assert.notEqual(s.last, "self", `seed ${seed}`);
  }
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

/* ---------- Rangoli maker ---------- */

const R = require("../site/js/rangoli-logic.js");

test("rangoli: mirrors are 2, 4 or 8 cells (fewer on the middle lines) and always include the cell", () => {
  for (const mode of Object.keys(R.MODES)) {
    for (let i = 0; i < R.SIZE * R.SIZE; i++) {
      const m = R.mirrors(R.SIZE, i, mode);
      assert.ok(m.includes(i));
      assert.ok(m.length >= 1 && m.length <= R.MODES[mode], `${mode} ${i}`);
      for (const j of m) assert.deepEqual(R.mirrors(R.SIZE, j, mode), m, "mirroring is a closed group");
    }
  }
  assert.equal(R.mirrors(R.SIZE, 0, "eight").length, 4, "a corner has 4 copies in 8-way");
  assert.equal(R.mirrors(R.SIZE, 1, "eight").length, 8);
  assert.deepEqual(R.mirrors(R.SIZE, 60, "eight"), [60], "the centre is its own mirror");
});

test("rangoli: painting keeps the pattern symmetric; the same colour again clears; junk is ignored", () => {
  const r = seeded(5);
  for (const mode of Object.keys(R.MODES)) {
    let g = R.empty();
    for (let k = 0; k < 60; k++) {
      g = R.paint(g, R.SIZE, Math.floor(r() * 121), R.COLOURS[Math.floor(r() * R.COLOURS.length)], mode);
      assert.ok(R.isSymmetric(g, R.SIZE, mode), mode);
    }
  }
  let g = R.paint(R.empty(), R.SIZE, 12, "red", "four");
  assert.equal(g.filter(Boolean).length, 4);
  g = R.paint(g, R.SIZE, 12, "red", "four");
  assert.equal(g.filter(Boolean).length, 0, "tap again to clear");
  const before = R.empty();
  for (const bad of [[-1, "red"], [121, "red"], [1.5, "red"], [3, "purple"]]) assert.equal(R.paint(before, R.SIZE, bad[0], bad[1], "four"), before);
  assert.equal(R.paint(before, R.SIZE, 3, "red", "sideways"), before);
});

test("rangoli: surprise patterns are symmetric, colourful but not full", () => {
  for (const mode of Object.keys(R.MODES)) {
    for (let seed = 1; seed < 20; seed++) {
      const g = R.surprise(R.SIZE, mode, seeded(seed));
      assert.ok(R.isSymmetric(g, R.SIZE, mode), mode);
      const n = g.filter(Boolean).length;
      assert.ok(n >= 40 && n < 110, `${mode}: ${n} dots`);
      for (const c of g) assert.ok(c === "" || R.COLOURS.includes(c));
      assert.equal(new Set(g.filter(Boolean)).size, 3, "three colours, never one");
    }
  }
  const many = new Set(Array.from({ length: 40 }, (_, k) => R.surprise(R.SIZE, "eight", seeded(k + 1)).map((c) => (c ? 1 : 0)).join("")));
  assert.ok(many.size >= 8, `${many.size} different shapes in 40`);
});

test("rangoli: a sliding finger leaves one colour, whatever was there, and never flickers", () => {
  let g = R.put(R.empty(), R.SIZE, 12, "red", "four");
  assert.equal(g.filter((c) => c === "red").length, 4);
  assert.equal(R.put(g, R.SIZE, 12, "red", "four"), g, "the same dot again changes nothing");
  g = R.put(g, R.SIZE, 12, "blue", "four");
  assert.equal(g.filter((c) => c === "blue").length, 4);
  assert.deepEqual(R.put(g, R.SIZE, 12, "", "four"), R.empty());
});

/* ---------- Snail trail ---------- */

const T = require("../site/js/trail-logic.js");

test("trail: random paths visit every square once, one step at a time", () => {
  for (const size of [...T.SIZES, 7]) {
    for (let seed = 1; seed < 30; seed++) {
      const p = T.randomPath(size, seeded(seed));
      assert.equal(new Set(p).size, size * size);
      for (let k = 1; k < p.length; k++) assert.ok(T.adjacent(size, p[k - 1], p[k]), `${size}/${seed} step ${k}`);
    }
  }
});

test("trail: puzzles number the answer in order, starting at its first square and ending at its last", () => {
  for (const size of T.SIZES) {
    for (let seed = 1; seed < 30; seed++) {
      const pz = T.makePuzzle(size, seeded(seed));
      const nums = pz.solution.filter((i) => pz.marks[i]).map((i) => pz.marks[i]);
      assert.deepEqual(nums, Array.from({ length: T.MARKS[size] }, (_, k) => k + 1));
      assert.equal(pz.marks[pz.solution[0]], 1);
      assert.equal(pz.marks[pz.solution.at(-1)], pz.last);
      let path = [];
      for (const i of pz.solution) path = T.move(pz, path, i);
      assert.ok(T.isSolved(pz, path), "the answer can be drawn");
    }
  }
});

test("trail: moves follow the rules; tapping the trail rubs it back; hints follow the answer", () => {
  const pz = T.makePuzzle(5, seeded(3));
  const sol = pz.solution;
  const not1 = sol.find((i) => pz.marks[i] !== 1);
  assert.deepEqual(T.move(pz, [], not1), [], "must start on 1");
  let path = T.move(pz, [], sol[0]);
  assert.deepEqual(path, [sol[0]]);
  const far = [...Array(25).keys()].find((i) => i !== sol[0] && !T.adjacent(5, sol[0], i));
  assert.equal(T.move(pz, path, far), path, "no jumping");
  assert.equal(T.move(pz, path, -1), path);
  for (const i of sol.slice(1, 6)) path = T.move(pz, path, i);
  assert.equal(path.length, 6);
  assert.deepEqual(T.move(pz, path, sol[2]), sol.slice(0, 3), "tap the trail to go back");
  // A number out of order is refused.
  const three = sol.find((i) => pz.marks[i] === 3);
  const before = sol.slice(0, sol.indexOf(three) - 1);
  const skip = before.length && T.adjacent(5, before.at(-1), three) ? before : null;
  if (skip && T.reached(pz, skip) < 2) assert.equal(T.move(pz, skip, three), skip);
  // Nothing goes past the last number.
  let full = [];
  for (const i of sol) full = T.move(pz, full, i);
  assert.ok(T.isSolved(pz, full));
  // Hints: keep the matching start and add one square of the answer.
  assert.deepEqual(T.hint(pz, []), [sol[0]]);
  assert.deepEqual(T.hint(pz, sol.slice(0, 4)), sol.slice(0, 5));
  assert.deepEqual(T.hint(pz, [sol[0], 99]), sol.slice(0, 2));
  assert.deepEqual([T.stars(0), T.stars(2), T.stars(5)], [3, 2, 1]);
});

/* ---------- Paati's quilt ---------- */

const Q = require("../site/js/quilt-logic.js");

test("quilt: cuts tile the whole quilt with rectangles no bigger than the limit", () => {
  for (const size of Q.SIZES) {
    for (let seed = 1; seed < 30; seed++) {
      const rects = Q.randomCut(size, seeded(seed));
      const seen = rects.flatMap((r) => Q.cellsOf(size, r));
      assert.equal(seen.length, size * size);
      assert.equal(new Set(seen).size, size * size);
      for (const r of rects) assert.ok(r.h * r.w <= Q.MAX_AREA[size]);
    }
  }
});

test("quilt: every puzzle has exactly one answer, and its answer is solved", () => {
  for (const size of Q.SIZES) {
    for (let seed = 1; seed < 40; seed++) {
      const pz = Q.makePuzzle(size, seeded(seed));
      assert.equal(Q.countSolutions(size, pz.clues, 2), 1, `${size}/${seed}`);
      assert.equal(pz.clues.length, pz.solution.length);
      assert.ok(Q.isSolved(pz, pz.solution));
    }
  }
});

test("quilt: placing replaces overlaps; lifting, checking patches and hints", () => {
  const pz = Q.makePuzzle(5, seeded(8));
  assert.deepEqual(Q.rectBetween(5, 18, 6), { r: 1, c: 1, h: 3, w: 3 });
  let ps = Q.place(5, [], { r: 0, c: 0, h: 2, w: 2 });
  ps = Q.place(5, ps, { r: 1, c: 1, h: 1, w: 3 });
  assert.deepEqual(ps, [{ r: 1, c: 1, h: 1, w: 3 }], "overlapping patch lifted");
  assert.equal(Q.place(5, ps, { r: 4, c: 4, h: 2, w: 1 }), ps, "off the quilt is ignored");
  assert.deepEqual(Q.lift(5, ps, 7), []);
  assert.ok(!Q.isSolved(pz, []));
  for (const rect of pz.solution) assert.ok(Q.patchOk(5, pz.clues, rect));
  assert.ok(!Q.patchOk(5, pz.clues, { r: 0, c: 0, h: 5, w: 5 }), "many numbers in one patch");
  let hinted = [{ r: 0, c: 0, h: 5, w: 5 }];
  for (let k = 0; k < pz.solution.length; k++) hinted = Q.hint(pz, hinted);
  assert.ok(Q.isSolved(pz, hinted), "hints finish the quilt, lifting wrong patches");
});

/* ---------- Dosai Dash (motorbike) ---------- */

const B = require("../site/js/bike-logic.js");

// A careful rider: heads for the right answer when a gate is coming, else the clearest lane.
function autopilot(s) {
  if (s.gate && !s.gate.done && s.gate.y > B.BIKE_Y - 30) {
    const want = s.gate.q.choices.indexOf(s.gate.q.answer);
    const danger = s.things.some((t) => t.kind !== "coin" && t.lane === want && Math.abs(t.y - B.BIKE_Y) < B.HIT + 2);
    if (!danger) return want;
  }
  const risk = (l) => s.things.filter((t) => t.kind !== "coin" && t.lane === l && t.y > B.BIKE_Y - 30 && t.y < B.BIKE_Y + B.HIT).length;
  return [s.lane, 0, 1, 2].sort((a, b) => risk(a) - risk(b))[0];
}

test("bike: questions have three different choices including the answer, right for each level", () => {
  const r = seeded(4);
  for (const level of Object.keys(B.LEVELS)) {
    for (let k = 0; k < 200; k++) {
      const q = B.question(level, r);
      assert.equal(new Set(q.choices).size, 3);
      assert.ok(q.choices.includes(q.answer));
      assert.ok(q.choices.every((n) => Number.isInteger(n) && n >= 0));
      const [a, op, b] = q.text.split(" ");
      assert.equal({ "+": +a + +b, "−": a - b, "×": a * b }[op], q.answer, q.text);
      if (level === "easy") assert.equal(op, "+");
      if (level === "turbo") assert.equal(op, "×");
    }
  }
});

test("bike: steering stays on the road; rows never block all three lanes", () => {
  let s = B.newRace("fast", false);
  s = B.steer(B.steer(B.steer(s, "left"), "left"), "left");
  assert.equal(s.lane, 0);
  s = B.steer(B.steer(B.steer(s, "right"), "right"), "right");
  assert.equal(s.lane, 2);
  const r = seeded(9);
  s = { ...B.newRace("turbo", false), lives: 1e9 };
  for (let k = 0; k < 3000; k++) {
    s = B.step(s, 1 / 30, r);
    const rows = new Map();
    for (const t of s.things) if (t.kind !== "coin") rows.set(t.y, (rows.get(t.y) || 0) + 1);
    for (const n of rows.values()) assert.ok(n < 3, "a free lane every row");
  }
});

test("bike: a bump costs a heart (with a safe moment after); three bumps end the race", () => {
  const r = seeded(2);
  let s = B.newRace("easy", false);
  for (let k = 0; k < 30 * 200 && !s.over; k++) {
    const before = s.lives;
    s = B.step(s, 1 / 30, r);
    if (s.last === "crash") {
      assert.equal(s.lives, before - 1);
      assert.ok(s.safe > 0);
    }
    if (s.last === "stop") assert.equal(s.lives, Math.min(B.LIVES, before + 1), "a town gives a heart back");
  }
  assert.ok(s.over);
  assert.deepEqual([s.lives, s.last], [0, "over"]);
  assert.equal(B.step(s, 1, r), s, "nothing moves after the race");
});

test("bike: a careful rider gets all five dosais to the sea on every level, and every maths gate right", () => {
  for (const level of Object.keys(B.LEVELS)) {
    const r = seeded(level.length * 7);
    let s = B.newRace(level, true);
    let seconds = 0;
    const stops = [];
    while (!s.over && seconds < 240) {
      const want = autopilot(s);
      for (let n = 0; n < 2 && s.lane !== want; n++) s = B.steer(s, want < s.lane ? "left" : "right");
      s = B.step(s, 1 / 30, r);
      seconds += 1 / 30;
      if (s.last === "stop") stops.push(s.stops);
      const sign = B.signY(s, s.stops);
      if (s.stops < B.TOWNS.length) for (const t of [...s.things, ...(s.gate ? [s.gate] : [])]) assert.ok(Math.abs(t.y - sign) > 10, "nothing hides a sign");
    }
    assert.deepEqual([s.last, s.stops, stops.join()], ["home", B.TOWNS.length, "1,2,3,4"], level);
    assert.ok(seconds > 60 && seconds < 150, `${level}: ${Math.round(seconds)} seconds is a ride, not a journey of days`);
    assert.equal(s.lives, B.LIVES, `${level}: no bumps`);
    assert.ok(s.right >= 5, `${level}: ${s.right} gates`);
    assert.equal(s.wrong, 0, level);
    assert.ok(s.coins > 0 && B.score(s) > 0);
    assert.ok(s.speed <= B.LEVELS[level].maxSpeed);
  }
});

/* ---------- Tiffin Tumble (falling blocks) ---------- */

const TT = require("../site/js/tumble-logic.js");

test("tumble: pieces turn back to themselves after four quarter turns; easy uses small pieces", () => {
  for (const set of [TT.SMALL, TT.FOUR]) {
    for (const cells of Object.values(set)) {
      let c = TT.normalise(cells);
      const start = JSON.stringify(c);
      for (let k = 0; k < 4; k++) c = TT.turn(c);
      assert.equal(JSON.stringify(c), start);
    }
  }
  const r = seeded(3);
  for (let k = 0; k < 50; k++) {
    assert.ok(TT.randomPiece("easy", r).cells.length <= 4);
    assert.equal(TT.randomPiece("fast", r).cells.length, 4);
  }
});

test("tumble: pieces stay inside the box, fall, land and stack", () => {
  const r = seeded(4);
  let s = TT.newGame("normal", r);
  for (let k = 0; k < 12; k++) s = TT.shift(s, -1);
  assert.ok(s.pos.c >= 0 && TT.fits(s.board, s.piece.cells, s.pos.r, s.pos.c));
  for (let k = 0; k < 12; k++) s = TT.shift(s, 1);
  assert.ok(Math.max(...s.piece.cells.map((x) => x[1])) + s.pos.c < TT.W);
  const r0 = s.pos.r;
  s = TT.step(s, r);
  assert.equal(s.pos.r, r0 + 1);
  s = TT.drop(s, r);
  assert.equal(s.board.filter(Boolean).length, 4, "landed piece is on the board");
  assert.ok(s.board.slice(-TT.W).some(Boolean), "it landed on the floor");
});

test("tumble: a full row clears and scores; a full box ends the game", () => {
  const r = seeded(6);
  let s = TT.newGame("normal", r);
  const board = Array(TT.W * TT.H).fill("");
  for (let c = 0; c < TT.W - 1; c++) board[(TT.H - 1) * TT.W + c] = "red";
  board[(TT.H - 2) * TT.W] = "blue";
  s = { ...s, board, piece: { kind: "long", colour: "blue", cells: [[0, 0], [1, 0], [2, 0], [3, 0]] }, pos: { r: 0, c: TT.W - 1 } };
  s = TT.drop(s, r);
  assert.equal(s.last, 1);
  assert.equal(s.lines, 1);
  assert.ok(s.score >= TT.POINTS[1]);
  assert.equal(s.board[(TT.H - 1) * TT.W], "blue", "rows above fall down");
  let g = TT.newGame("fast", seeded(1));
  for (let k = 0; k < 200 && !g.over; k++) g = TT.drop(g, r);
  assert.ok(g.over, "dropping everything in the middle fills the box");
  assert.equal(TT.drop(g, r), g);
  assert.ok(TT.speed({ level: "fast", lines: 100 }) >= 160 && TT.speed({ level: "easy", lines: 0 }) === 900);
});

/* ---------- Snack Slice ---------- */

const SL = require("../site/js/slice-logic.js");

test("slice: rules are right, and every level has snacks to slice and to leave", () => {
  assert.deepEqual([2, 3, 4, 9, 11, 25, 49].map(SL.isPrime), [true, true, false, false, true, false, false]);
  assert.ok(SL.matches({ kind: "times", k: 4 }, 12) && !SL.matches({ kind: "times", k: 4 }, 10));
  assert.ok(SL.matches({ kind: "square" }, 36) && !SL.matches({ kind: "square" }, 35));
  assert.ok(SL.matches({ kind: "bigger", k: 5 }, 6) && !SL.matches({ kind: "bigger", k: 5 }, 5));
  const r = seeded(7);
  for (const level of Object.keys(SL.LEVELS)) {
    for (let k = 0; k < 60; k++) {
      const rule = SL.makeRule(level, r);
      const all = Array.from({ length: SL.LEVELS[level].max }, (_, i) => i + 1);
      assert.ok(all.some((n) => SL.matches(rule, n)) && all.some((n) => !SL.matches(rule, n)), rule.text);
      assert.ok(rule.text.length > 3);
    }
  }
});

test("slice: snacks fly up and fall; right slices score, wrong ones cost hearts", () => {
  const r = seeded(8);
  let s = SL.newRound("medium", r);
  s = SL.step(s, 0.5, r);
  assert.ok(s.snacks.length >= 1);
  const first = s.snacks[0];
  assert.ok(first.y < 108, "thrown upwards");
  const good = () => s.snacks.find((x) => x.good && !x.sliced);
  const bad = () => s.snacks.find((x) => !x.good && !x.sliced);
  for (let k = 0; k < 200 && (!good() || !bad()); k++) s = SL.step(s, 0.1, r);
  s = SL.slice(s, good().id);
  assert.equal(s.right, 1);
  assert.equal(SL.slice(s, s.snacks.find((x) => x.sliced).id), s, "can't slice twice");
  for (let h = SL.HEARTS; h > 0; h--) {
    for (let k = 0; k < 200 && !bad(); k++) s = SL.step(s, 0.1, r);
    s = SL.slice(s, bad().id);
  }
  assert.ok(s.over);
  assert.equal(s.last, "hearts");
  assert.equal(s.hearts, 0);
});

test("slice: a careful slicer gets three stars; rounds end after the time", () => {
  for (const level of Object.keys(SL.LEVELS)) {
    const r = seeded(level.length);
    let s = SL.newRound(level, r);
    while (!s.over) {
      s = SL.step(s, 1 / 30, r);
      for (const x of s.snacks) if (x.good && !x.sliced && x.y < 90) s = SL.slice(s, x.id);
    }
    assert.equal(s.last, "time");
    assert.equal(s.wrong, 0);
    assert.equal(s.missed, 0);
    assert.ok(s.t >= SL.SECONDS);
    assert.equal(SL.stars(s), 3, `${level}: ${s.right} right`);
  }
});

/* ---------- Snakes & Ladders vs Botty ---------- */

const LD = require("../site/js/ladders-logic.js");

test("ladders: boards are fair: ladders go up, snakes go down, no chains, nothing on the first or last square", () => {
  for (const [name, b] of Object.entries(LD.BOARDS)) {
    const starts = [...Object.keys(b.ladders), ...Object.keys(b.snakes)].map(Number);
    const ends = [...Object.values(b.ladders), ...Object.values(b.snakes)];
    assert.equal(new Set(starts).size, starts.length, name);
    for (const [a, z] of Object.entries(b.ladders)) assert.ok(z > Number(a), `${name} ladder ${a}`);
    for (const [a, z] of Object.entries(b.snakes)) assert.ok(z < Number(a), `${name} snake ${a}`);
    for (const e of ends) assert.ok(!starts.includes(e), `${name}: ${e} would chain`);
    assert.ok(!starts.includes(1) && !starts.includes(b.size));
    assert.ok(Object.keys(b.ladders).length <= LD.GOOD.length && Object.keys(b.snakes).length <= LD.OOPS.length);
    assert.equal(b.size % b.cols, 0);
    const seen = new Set();
    for (let n = 1; n <= b.size; n++) {
      const { row, col } = LD.coords(b, n);
      seen.add(`${row},${col}`);
      if (n > 1) {
        const p = LD.coords(b, n - 1);
        assert.equal(Math.abs(p.row - row) + Math.abs(p.col - col), 1, `${name}: ${n - 1} → ${n} are neighbours`);
      }
    }
    assert.equal(seen.size, b.size);
    assert.deepEqual(LD.coords(b, 1), { row: b.size / b.cols - 1, col: 0 });
  }
});

test("ladders: moves climb ladders, slide down snakes and bounce off the end", () => {
  const b = LD.BOARDS.short;
  assert.deepEqual(LD.move(b, 0, 3), { from: 0, roll: 3, landed: 3, to: 10, via: "ladder", bounced: false, path: [1, 2, 3], note: LD.GOOD[0], won: false });
  const snake = LD.move(b, 10, 3);
  assert.equal(snake.to, 5);
  assert.equal(snake.via, "snake");
  assert.equal(snake.note, LD.OOPS[0]);
  const bounce = LD.move(b, 27, 5);
  assert.ok(bounce.bounced);
  assert.equal(bounce.landed, 28);
  assert.deepEqual(bounce.path, [28, 29, 30, 29, 28]);
  assert.equal(bounce.to, 17, "and the snake on 28 still bites");
  assert.ok(LD.move(b, 26, 4).won);
  const r = seeded(5);
  for (let k = 0; k < 600; k++) {
    const n = LD.rollDie(r);
    assert.ok(n >= 1 && n <= 6);
  }
});

test("ladders: games take turns and always end with a winner", () => {
  for (const name of Object.keys(LD.BOARDS)) {
    const r = seeded(name.length * 3);
    const winners = { kid: 0, botty: 0 };
    for (let g = 0; g < 200; g++) {
      let s = LD.newGame(name);
      let who = "kid";
      while (!s.winner) {
        assert.equal(s.turn, who);
        const res = LD.play(s, LD.rollDie(r));
        assert.equal(res.move.who, who);
        s = res.state;
        who = who === "kid" ? "botty" : "kid";
        assert.ok(s.turns < 2000);
      }
      winners[s.winner] += 1;
      assert.equal(s.pos[s.winner], LD.BOARDS[name].size);
      assert.equal(LD.play(s, 3).state, s, "nothing after a win");
    }
    assert.ok(winners.kid > 50 && winners.botty > 50, `${name}: ${JSON.stringify(winners)}`);
  }
});

test("ladders: two, three or four people take turns in order, and any of them can start and win", () => {
  for (const team of ["two", "three", "four"]) {
    const players = LD.TEAMS[team];
    const r = seeded(players.length);
    const won = new Set();
    for (let g = 0; g < 200; g++) {
      let s = LD.newGame("short", team, g);
      let at = g % players.length;
      while (!s.winner) {
        assert.equal(s.turn, players[at]);
        s = LD.play(s, LD.rollDie(r)).state;
        at = (at + 1) % players.length;
      }
      won.add(s.winner);
    }
    assert.equal(won.size, players.length, team);
  }
  assert.deepEqual(LD.newGame("short", "constructor").players, ["kid", "botty"], "only our own teams");
  assert.equal(new Set(Object.values(LD.PLAYERS).map((p) => p.token)).size, Object.keys(LD.PLAYERS).length);
});

test("ladders: every game deals new notes, a different one on each ladder and snake, and no feeling is a slip", () => {
  for (const [name, b] of Object.entries(LD.BOARDS)) {
    const seen = new Set();
    for (let seed = 1; seed <= 60; seed++) {
      const s = LD.newGame(name, "two", 0, seeded(seed));
      const [up, down] = [b.ladders, b.snakes].map((o) => Object.keys(o).map((n) => s.notes[n]));
      assert.ok(up.every((n) => LD.GOOD.includes(n)) && down.every((n) => LD.OOPS.includes(n)), "good deeds go up");
      assert.equal(new Set([...up, ...down]).size, up.length + down.length);
      for (const n of [...up, ...down]) seen.add(n);
      const at = Number(Object.keys(b.ladders)[0]);
      const res = LD.play({ ...s, pos: { ...s.pos, elephant: at - 1 } }, 1);
      assert.deepEqual([res.move.note, res.state.notes], [s.notes[at], s.notes], "the same all game long");
    }
    assert.equal(seen.size, LD.GOOD.length + LD.OOPS.length, `${name}: all of them get a turn`);
  }
  for (const n of LD.OOPS) assert.doesNotMatch(n, /grumpy|cross|angry|sad|cried|scared|shy/i);
  assert.deepEqual([LD.GOOD.length, LD.OOPS.length, Math.max(...[...LD.GOOD, ...LD.OOPS].map((n) => n.length)) <= 34], [16, 16, true]);
});

test("ladders: every note reads well about somebody else", () => {
  for (const n of [...LD.GOOD, ...LD.OOPS]) {
    assert.equal(LD.noteAbout("You", n), n);
    assert.doesNotMatch(LD.noteAbout("Botty", n), /\byou|Botty were/i, n);
  }
  assert.equal(LD.noteAbout("Botty", "You shared your lunch"), "Botty shared their lunch");
  assert.equal(LD.noteAbout("Turtle", "You were late"), "Turtle was late");
});

/* ---------- Chess ---------- */

const CH = require("../site/js/chess-logic.js");
const perft = (s, d) => (d ? CH.legalMoves(s).reduce((n, m) => n + perft(CH.makeMove(s, m), d - 1), 0) : 1);

test("chess: legal move counts match the standard reference positions (perft)", () => {
  assert.deepEqual([1, 2, 3].map((d) => perft(CH.fromFEN(CH.START), d)), [20, 400, 8902]);
  // "Kiwipete": castling, en passant, promotions and pins all at once.
  assert.deepEqual([1, 2].map((d) => perft(CH.fromFEN("r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1"), d)), [48, 2039]);
  assert.deepEqual([1, 2, 3].map((d) => perft(CH.fromFEN("8/2p5/3p4/KP5r/1R3p1k/8/4P1P1/8 w - - 0 1"), d)), [14, 191, 2812]);
});

test("chess: castling, en passant and promotion move the right pieces", () => {
  let s = CH.fromFEN("r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1");
  const castle = CH.legalMoves(s).find((m) => m.castle === "king");
  s = CH.makeMove(s, castle);
  assert.equal(s.board[CH.sqIndex("g1")], "K");
  assert.equal(s.board[CH.sqIndex("f1")], "R");
  assert.ok(!s.castle.K && !s.castle.Q, "no more castling for White");
  s = CH.fromFEN("4k3/8/8/3pP3/8/8/8/4K3 w - d6 0 1");
  const ep = CH.legalMoves(s).find((m) => m.ep);
  s = CH.makeMove(s, ep);
  assert.equal(s.board[CH.sqIndex("d6")], "P");
  assert.equal(s.board[CH.sqIndex("d5")], "", "the passed pawn is captured");
  s = CH.fromFEN("4k3/1P6/8/8/8/8/8/4K3 w - - 0 1");
  s = CH.makeMove(s, CH.legalMoves(s).find((m) => m.promo));
  assert.equal(s.board[CH.sqIndex("b8")], "Q");
  assert.equal(CH.status(CH.fromFEN("7k/5Q2/6K1/8/8/8/8/8 b - - 0 1")), "stalemate");
  assert.equal(CH.status(CH.fromFEN("7k/8/6K1/8/8/8/8/6N1 w - - 0 1")), "draw", "a king and knight can't checkmate");
  assert.equal(CH.status(CH.fromFEN("6k1/5ppp/8/8/8/8/8/R5K1 w - - 99 80")), "play");
  assert.equal(CH.status(CH.fromFEN("6k1/5ppp/8/8/8/8/8/R5K1 w - - 100 80")), "draw", "50-move rule");
});

test("chess: every puzzle is a real mate in one, from a legal position", () => {
  assert.equal(CH.PUZZLES.length, 30);
  // The same position turned round or in a mirror is not a new puzzle (pawns only go up, so theirs are only mirrored).
  const rows = (b) => Array.from({ length: 8 }, (_, r) => Array.from({ length: 8 }, (_, c) => b[r * 8 + c] || "."));
  const mirror = (g) => g.map((r) => r.slice().reverse());
  const turn = (g) => g[0].map((_, c) => g.map((r) => r[c]).reverse());
  const views = (b) => {
    let g = rows(b);
    if (b.some((p) => p === "P" || p === "p")) return [g, mirror(g)];
    const all = [];
    for (let i = 0; i < 4; i++, g = turn(g)) all.push(g, mirror(g));
    return all;
  };
  const seen = new Set(CH.PUZZLES.map((p) => views(CH.fromFEN(p.fen).board).map((g) => g.join()).sort()[0]));
  assert.equal(seen.size, 30, "no two are the same, turned or mirrored");
  assert.equal(new Set(CH.PUZZLES.map((p) => p.tip)).size, 30);
  assert.deepEqual([..."RQBNP"].filter((k) => !CH.PUZZLES.some((p) => CH.matingMoves(CH.fromFEN(p.fen))[0].piece === k)), [], "every piece gets to win");
  for (const p of CH.PUZZLES) {
    const s = CH.fromFEN(p.fen);
    assert.equal(s.turn, "w");
    assert.ok(!CH.inCheck(s, "b"), `${p.fen}: Black isn't already in check`);
    assert.ok(!CH.inCheck(s, "w"), p.fen);
    assert.equal([...s.board].sort().join("").replace(/[^kK]/g, ""), "Kk", "one king each");
    assert.equal(CH.matingMoves(s).length, 1, `${p.fen}: one answer, so the hint always fits`);
    assert.ok(p.tip.length <= 78, `${p.tip}: with "Look at the glowing piece." it must fit its box`);
    assert.ok(CH.legalMoves(s).some((m) => CH.status(CH.makeMove(s, m)) !== "checkmate"), "there are wrong answers too");
    assert.ok(p.tip.length > 10);
  }
});

test("chess: star hunts can always be finished, by every piece", () => {
  const r = seeded(12);
  for (const kind of "RBQNKP") {
    for (let k = 0; k < 40; k++) {
      const h = CH.starHunt(kind, r);
      assert.equal(h.stars.length, 3);
      assert.ok(!h.stars.includes(h.start));
      const seen = new Set([h.start]);
      let frontier = [h.start];
      for (let d = 0; d < 12 && frontier.length; d++) {
        const nextF = [];
        for (const at of frontier) {
          const board = Array(64).fill("");
          board[at] = kind;
          for (const m of CH.pieceMoves({ board, turn: "w", castle: null, ep: -1, half: 0, full: 1 }, at)) {
            if (!seen.has(m.to)) {
              seen.add(m.to);
              nextF.push(m.to);
            }
          }
        }
        frontier = nextF;
      }
      for (const star of h.stars) assert.ok(seen.has(star), `${kind}: star ${CH.sqName(star)} reachable`);
    }
  }
});

test("chess: Botty always takes a mate in one, plays only legal moves, and Clever Botty grabs a free queen", () => {
  const r = seeded(3);
  const swap = (q) => (q ? (q === q.toUpperCase() ? q.toLowerCase() : q.toUpperCase()) : "");
  for (const p of CH.PUZZLES) {
    // Flip the puzzle so Botty (Black) has the mate.
    const s = CH.fromFEN(p.fen);
    const flipped = { ...s, board: s.board.map((_, i) => swap(s.board[63 - i])), turn: "b", castle: { K: false, Q: false, k: false, q: false } };
    for (const level of ["gentle", "clever"]) {
      const m = CH.bottyMove(flipped, level, r);
      assert.equal(CH.status(CH.makeMove(flipped, m)), "checkmate", `${level}: ${p.fen}`);
    }
  }
  const free = CH.fromFEN("4k3/8/8/3q4/8/8/8/3RK3 w - - 0 1");
  assert.equal(CH.sqName(CH.bottyMove(free, "clever", r).to), "d5");
  let s = CH.fromFEN(CH.START);
  for (let ply = 0; ply < 40 && CH.status(s) === "play"; ply++) {
    const m = CH.bottyMove(s, "gentle", r);
    assert.ok(CH.legalMoves(s).some((x) => x.from === m.from && x.to === m.to), "legal");
    s = CH.makeMove(s, m);
  }
});

test("chess: a piece that can't move says why, in words a child can use", () => {
  const at = CH.sqIndex;
  const why = (fen, from, to) => CH.whyNot(CH.fromFEN(fen), at(from), to ? at(to) : -1);
  const pinned = "k3r3/8/8/8/8/8/4N3/4K3 w - - 0 1";
  assert.match(why(pinned, "e2"), /knight is guarding your king.*If it moves/);
  assert.match(why(pinned, "e2", "c3"), /If it goes there/);
  assert.equal(why(pinned, "e2", "h8"), "", "no knight goes there anyway");
  const check = "k3r3/8/8/8/8/8/R7/4K2N w - - 0 1";
  assert.match(why(check, "h1"), /^Check! That knight can't help/);
  assert.equal(why(check, "a2", "e2"), "", "blocking is allowed");
  assert.match(why(check, "a2", "a3"), /^Check! That doesn't help/);
  assert.match(why(check, "e1", "e2"), /Not there!/);
  assert.match(why("k7/8/8/8/8/5q2/7P/7K w - - 0 1", "h1", "g1"), /^$/);
  assert.match(why(CH.START, "a1"), /something is in its way/);
  assert.equal(why(CH.START, "b1"), "");
  // in every position of a few games: words exactly for the pieces that can't move
  const rand = seeded(4);
  let s = CH.fromFEN(CH.START);
  for (let n = 0; n < 200 && CH.status(s) === "play"; n++) {
    const moves = CH.legalMoves(s);
    s.board.forEach((p, i) => {
      if (p && CH.colourOf(p) === s.turn) assert.equal(CH.whyNot(s, i) === "", moves.some((m) => m.from === i));
    });
    s = CH.makeMove(s, moves[Math.floor(rand() * moves.length)]);
  }
});

test("every theme has enough words for a second word search to hide new ones", () => {
  const by = {};
  for (const r of LISTS) (by[r.theme] = by[r.theme] || []).push(r.word);
  assert.ok(Object.keys(by).length >= 12, Object.keys(by).join());
  for (const [theme, words] of Object.entries(by)) {
    assert.ok(words.length >= 8, `${theme}: ${words.length} words`);
    assert.equal(new Set(words).size, words.length, `${theme}: a word twice`);
    for (const w of words) assert.ok(!words.some((o) => o !== w && o.includes(w)) || w === "RAIN", `${theme}: ${w} hides in another word, so it would never be asked for`);
  }
});
