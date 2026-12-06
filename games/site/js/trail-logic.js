// Pure logic for Snail trail: draw one path through every square of the grid, passing the numbered
// squares in order (1, 2, 3, ...) and ending on the biggest number. No DOM, no storage.
// Our own take on the classic "one path through every cell" puzzle.
(function (root) {
  "use strict";

  const SIZES = Object.freeze([4, 5, 6]);
  const MARKS = Object.freeze({ 4: 4, 5: 6, 6: 7 }); // how many numbers each size shows
  const pick = (rand, n) => Math.min(n - 1, Math.floor(rand() * n));

  function neighbours(size, i) {
    const r = Math.floor(i / size);
    const c = i % size;
    const out = [];
    if (r > 0) out.push(i - size);
    if (r < size - 1) out.push(i + size);
    if (c > 0) out.push(i - 1);
    if (c < size - 1) out.push(i + 1);
    return out;
  }
  const adjacent = (size, a, b) => neighbours(size, a).includes(b);

  // A random path through every cell: Warnsdorff's rule (go where there are fewest ways on) with
  // random tie-breaks, retried; a snake-shaped path (randomly turned and flipped) if that ever fails.
  function randomPath(size, rand) {
    const total = size * size;
    for (let attempt = 0; attempt < 60; attempt++) {
      const seen = new Set([pick(rand, total)]);
      const path = [...seen];
      while (path.length < total) {
        const free = neighbours(size, path[path.length - 1]).filter((j) => !seen.has(j));
        if (!free.length) break;
        const ways = (j) => neighbours(size, j).filter((k) => !seen.has(k)).length;
        const best = Math.min(...free.map(ways));
        const options = free.filter((j) => ways(j) === best);
        const next = options[pick(rand, options.length)];
        seen.add(next);
        path.push(next);
      }
      if (path.length === total) return path;
    }
    const snake = [];
    for (let r = 0; r < size; r++) for (let k = 0; k < size; k++) snake.push(r * size + (r % 2 ? size - 1 - k : k));
    const flip = rand() < 0.5;
    const turn = rand() < 0.5;
    return snake.map((i) => {
      let r = Math.floor(i / size);
      let c = i % size;
      if (turn) [r, c] = [c, r];
      if (flip) c = size - 1 - c;
      return r * size + c;
    });
  }

  // A puzzle: the hidden solution path, and numbers on some of its squares (first and last always).
  function makePuzzle(size, rand) {
    const solution = randomPath(size, rand);
    const total = size * size;
    const count = MARKS[size] || Math.max(3, size);
    const spots = new Set([0, total - 1]);
    while (spots.size < count) spots.add(1 + pick(rand, total - 2));
    const marks = {};
    [...spots].sort((a, b) => a - b).forEach((step, k) => {
      marks[solution[step]] = k + 1;
    });
    return { size, solution, marks, last: count };
  }

  // Tap or drag onto square i. Returns the new path (or the same one if the move isn't allowed):
  // start on 1; go to a neighbouring free square; numbers must come in order; nothing after the
  // last number; tapping a square already on the path rubs the trail back to it.
  function move(puzzle, path, i) {
    const { size, marks, last } = puzzle;
    if (!Number.isInteger(i) || i < 0 || i >= size * size) return path;
    const at = path.indexOf(i);
    if (at >= 0) return at === path.length - 1 ? path : path.slice(0, at + 1);
    if (!path.length) return marks[i] === 1 ? [i] : path;
    const end = path[path.length - 1];
    if (marks[end] === last || !adjacent(size, end, i)) return path;
    if (marks[i] && marks[i] !== reached(puzzle, path) + 1) return path;
    return path.concat(i);
  }

  // The biggest number the path has passed so far.
  const reached = (puzzle, path) => path.reduce((m, j) => Math.max(m, puzzle.marks[j] || 0), 0);
  const isSolved = (puzzle, path) =>
    path.length === puzzle.size * puzzle.size && puzzle.marks[path[path.length - 1]] === puzzle.last && new Set(path).size === path.length;

  // A hint: keep the part of the path that matches the answer, then add one more square.
  function hint(puzzle, path) {
    let k = 0;
    while (k < path.length && path[k] === puzzle.solution[k]) k++;
    return puzzle.solution.slice(0, Math.min(puzzle.solution.length, k + 1));
  }

  // 3 stars with no hints, 2 with one or two, 1 with more.
  const stars = (hints) => (hints === 0 ? 3 : hints <= 2 ? 2 : 1);

  const api = { SIZES, MARKS, neighbours, adjacent, randomPath, makePuzzle, move, reached, isSolved, hint, stars };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.TrailLogic = api;
})(typeof window !== "undefined" ? window : undefined);
