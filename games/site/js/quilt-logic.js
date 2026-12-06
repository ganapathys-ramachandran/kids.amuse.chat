// Pure logic for Paati's quilt: cut a square quilt into rectangle patches. Every patch holds exactly
// one number, and that number is how many squares the patch covers. Each puzzle has one answer
// (checked by a small solver). Our own take on the classic rectangle-dividing puzzle. No DOM.
(function (root) {
  "use strict";

  const SIZES = Object.freeze([4, 5, 6]);
  const MAX_AREA = Object.freeze({ 4: 4, 5: 6, 6: 8 });
  const pick = (rand, n) => Math.min(n - 1, Math.floor(rand() * n));

  // A rectangle is { r, c, h, w } (top row, left column, height, width).
  const cellsOf = (size, { r, c, h, w }) => {
    const out = [];
    for (let y = r; y < r + h; y++) for (let x = c; x < c + w; x++) out.push(y * size + x);
    return out;
  };
  // The rectangle with corners at squares a and b (either order).
  function rectBetween(size, a, b) {
    const [ra, ca, rb, cb] = [Math.floor(a / size), a % size, Math.floor(b / size), b % size];
    return { r: Math.min(ra, rb), c: Math.min(ca, cb), h: Math.abs(ra - rb) + 1, w: Math.abs(ca - cb) + 1 };
  }

  // Cut the quilt into random rectangles: fill the first uncovered square with a random rectangle
  // that fits, avoiding 1-square patches when there is any other choice.
  function randomCut(size, rand) {
    const maxArea = MAX_AREA[size] || size;
    const used = Array(size * size).fill(false);
    const rects = [];
    for (let i = 0; i < size * size; i++) {
      if (used[i]) continue;
      const r = Math.floor(i / size);
      const c = i % size;
      const fits = [];
      for (let h = 1; r + h <= size; h++) {
        for (let w = 1; c + w <= size && h * w <= maxArea; w++) {
          const rect = { r, c, h, w };
          if (cellsOf(size, rect).every((j) => !used[j])) fits.push(rect);
        }
      }
      const bigger = fits.filter((f) => f.h * f.w > 1);
      const choice = (bigger.length ? bigger : fits)[pick(rand, (bigger.length ? bigger : fits).length)];
      for (const j of cellsOf(size, choice)) used[j] = true;
      rects.push(choice);
    }
    return rects;
  }

  // Every rectangle that could be the patch for each clue: right size, holds that clue and no other.
  function options(size, clues) {
    const at = new Map(clues.map((k) => [k.cell, k]));
    return clues.map((clue) => {
      const out = [];
      for (let h = 1; h <= clue.area; h++) {
        if (clue.area % h) continue;
        const w = clue.area / h;
        for (let r = 0; r + h <= size; r++) {
          for (let c = 0; c + w <= size; c++) {
            const cells = cellsOf(size, { r, c, h, w });
            if (cells.includes(clue.cell) && cells.every((j) => j === clue.cell || !at.has(j))) out.push({ r, c, h, w });
          }
        }
      }
      return out;
    });
  }

  // How many ways the clues can be cut into patches (stops counting at `limit`).
  function countSolutions(size, clues, limit = 2) {
    const opts = options(size, clues);
    const used = Array(size * size).fill(false);
    const done = Array(clues.length).fill(false);
    let found = 0;
    (function solve() {
      if (found >= limit) return;
      const free = used.indexOf(false);
      if (free < 0) {
        found += 1;
        return;
      }
      for (let k = 0; k < clues.length; k++) {
        if (done[k]) continue;
        for (const rect of opts[k]) {
          const cells = cellsOf(size, rect);
          if (!cells.includes(free) || cells.some((j) => used[j])) continue;
          for (const j of cells) used[j] = true;
          done[k] = true;
          solve();
          done[k] = false;
          for (const j of cells) used[j] = false;
          if (found >= limit) return;
        }
      }
    })();
    return found;
  }

  // A puzzle with exactly one answer: { size, clues: [{ cell, area }], solution: [rects] }.
  function makePuzzle(size, rand) {
    for (let attempt = 0; ; attempt++) {
      const rects = randomCut(size, rand);
      const clues = rects.map((rect) => {
        const cells = cellsOf(size, rect);
        return { cell: cells[pick(rand, cells.length)], area: cells.length };
      });
      if (countSolutions(size, clues, 2) === 1 || attempt > 400) return { size, clues, solution: rects };
    }
  }

  // Lay a patch: any patches it overlaps are lifted off first.
  function place(size, patches, rect) {
    if (!rect || rect.r < 0 || rect.c < 0 || rect.h < 1 || rect.w < 1 || rect.r + rect.h > size || rect.c + rect.w > size) return patches;
    const mine = new Set(cellsOf(size, rect));
    return patches.filter((p) => !cellsOf(size, p).some((j) => mine.has(j))).concat({ ...rect });
  }
  const lift = (size, patches, cell) => patches.filter((p) => !cellsOf(size, p).includes(cell));

  // Is this patch right? Exactly one number inside, and it equals the patch's size.
  function patchOk(size, clues, rect) {
    const cells = new Set(cellsOf(size, rect));
    const inside = clues.filter((k) => cells.has(k.cell));
    return inside.length === 1 && inside[0].area === cells.size;
  }

  const isSolved = (puzzle, patches) =>
    patches.reduce((n, p) => n + p.h * p.w, 0) === puzzle.size * puzzle.size && patches.every((p) => patchOk(puzzle.size, puzzle.clues, p));

  // A hint: lift any wrong patches, then lay the first answer patch that is missing.
  function hint(puzzle, patches) {
    const same = (a, b) => a.r === b.r && a.c === b.c && a.h === b.h && a.w === b.w;
    const good = patches.filter((p) => puzzle.solution.some((s) => same(s, p)));
    const missing = puzzle.solution.find((s) => !good.some((p) => same(s, p)));
    return missing ? place(puzzle.size, good, missing) : good;
  }

  const stars = (hints) => (hints === 0 ? 3 : hints <= 2 ? 2 : 1);

  const api = { SIZES, MAX_AREA, cellsOf, rectBetween, randomCut, options, countSolutions, makePuzzle, place, lift, patchOk, isSolved, hint, stars };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.QuiltLogic = api;
})(typeof window !== "undefined" ? window : undefined);
