// Pure Sudoku logic: 4x4, 6x6 and 9x9 puzzles with exactly one solution. No DOM, no storage.
// A grid is an array of size*size numbers, row by row; 0 means empty.
(function (root) {
  "use strict";

  // Box shape (rows x columns) for each size.
  const BOX = Object.freeze({ 4: [2, 2], 6: [2, 3], 9: [3, 3] });
  // How many clues to leave, so each size is about right for its age group.
  const CLUES = Object.freeze({ 4: 8, 6: 18, 9: 34 });
  const SIZES = Object.freeze([4, 6, 9]);

  const pick = (rand, n) => Math.min(n - 1, Math.floor(rand() * n));
  function shuffle(list, rand) {
    const out = list.slice();
    for (let i = out.length - 1; i > 0; i--) {
      const j = pick(rand, i + 1);
      [out[i], out[j]] = [out[j], out[i]];
    }
    return out;
  }

  // The cells that share a row, column or box with cell i.
  function peers(size, i) {
    const [bh, bw] = BOX[size];
    const r = Math.floor(i / size);
    const c = i % size;
    const br = r - (r % bh);
    const bc = c - (c % bw);
    const out = new Set();
    for (let k = 0; k < size; k++) {
      out.add(r * size + k);
      out.add(k * size + c);
    }
    for (let y = br; y < br + bh; y++) for (let x = bc; x < bc + bw; x++) out.add(y * size + x);
    out.delete(i);
    return [...out];
  }

  const canPlace = (grid, size, i, n) => peers(size, i).every((p) => grid[p] !== n);

  // Count solutions (stopping at `limit`), filling `out` with the first one found.
  function countSolutions(grid, size, limit = 2, rand = null, out = null) {
    const g = grid.slice();
    let count = 0;
    function go() {
      let best = -1;
      let options = null;
      for (let i = 0; i < g.length; i++) {
        if (g[i]) continue;
        const opts = [];
        for (let n = 1; n <= size; n++) if (canPlace(g, size, i, n)) opts.push(n);
        if (!opts.length) return false;
        if (!options || opts.length < options.length) {
          best = i;
          options = opts;
        }
      }
      if (best === -1) {
        count++;
        if (out && count === 1) out.splice(0, out.length, ...g);
        return count >= limit;
      }
      for (const n of rand ? shuffle(options, rand) : options) {
        g[best] = n;
        if (go()) return true;
        g[best] = 0;
      }
      return false;
    }
    go();
    return count;
  }

  // A full, valid grid (random).
  function fullGrid(size, rand) {
    const out = [];
    countSolutions(Array(size * size).fill(0), size, 1, rand, out);
    return out;
  }

  // A new puzzle: { size, puzzle, solution }. Clues are removed only while the solution stays unique.
  function makePuzzle(size, rand) {
    if (!BOX[size]) throw new Error("size must be 4, 6 or 9");
    const solution = fullGrid(size, rand);
    const puzzle = solution.slice();
    let filled = size * size;
    for (const i of shuffle([...puzzle.keys()], rand)) {
      if (filled <= CLUES[size]) break;
      const keep = puzzle[i];
      puzzle[i] = 0;
      if (countSolutions(puzzle, size, 2) !== 1) puzzle[i] = keep;
      else filled--;
    }
    return { size, puzzle, solution };
  }

  // Cells that clash with another cell in their row, column or box.
  function conflicts(grid, size) {
    const bad = new Set();
    grid.forEach((n, i) => {
      if (!n) return;
      for (const p of peers(size, i)) if (grid[p] === n) bad.add(i);
    });
    return [...bad].sort((a, b) => a - b);
  }

  const isSolved = (grid, size) => grid.length === size * size && grid.every((n) => n >= 1 && n <= size) && conflicts(grid, size).length === 0;

  // The square a hint fills in: a wrong number that clashes (never the right one it clashes with), else the chosen square, else the first empty one.
  function hintAt({ puzzle, solution, size }, grid, chosen = -1) {
    const wrong = (i) => grid[i] !== solution[i];
    const clash = conflicts(grid, size).find((i) => !puzzle[i] && wrong(i));
    if (clash !== undefined) return clash;
    return chosen >= 0 && wrong(chosen) ? chosen : grid.findIndex((n) => !n);
  }

  // Stars: 3 with no hints, 2 with a couple, 1 otherwise.
  const sudokuStars = (hints) => (hints <= 0 ? 3 : hints <= 2 ? 2 : 1);

  const api = { BOX, CLUES, SIZES, peers, canPlace, countSolutions, fullGrid, makePuzzle, conflicts, isSolved, hintAt, sudokuStars };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.SudokuLogic = api;
})(typeof window !== "undefined" ? window : undefined);
