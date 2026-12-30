// Pure logic for the Rangoli maker: a square grid where every tap is mirrored, so patterns are
// always symmetric, like a real rangoli or kolam. No DOM, no storage. A grid is an array of
// size*size colour names ("" = empty).
(function (root) {
  "use strict";

  const SIZE = 11;
  const COLOURS = Object.freeze(["red", "orange", "yellow", "green", "blue", "pink", "white"]);
  // How many copies each tap makes: 2-way (left/right), 4-way (and top/bottom), 8-way (and diagonals).
  const MODES = Object.freeze({ two: 2, four: 4, eight: 8 });
  const pick = (rand, n) => Math.min(n - 1, Math.floor(rand() * n));

  // Every cell that mirrors cell i in this mode (including i itself), sorted, no repeats.
  function mirrors(size, i, mode) {
    const n = size - 1;
    const r = Math.floor(i / size);
    const c = i % size;
    const pts = [[r, c], [r, n - c]];
    if (mode === "four" || mode === "eight") pts.push([n - r, c], [n - r, n - c]);
    if (mode === "eight") for (const [a, b] of pts.slice()) pts.push([b, a]);
    return [...new Set(pts.map(([a, b]) => a * size + b))].sort((x, y) => x - y);
  }

  // Colour cell i and its mirrors. Same colour again clears them (tap to undo a mistake).
  function paint(grid, size, i, colour, mode) {
    if (!Number.isInteger(i) || i < 0 || i >= size * size || !MODES[mode]) return grid;
    if (colour && !COLOURS.includes(colour)) return grid;
    return put(grid, size, i, grid[i] === colour ? "" : colour || "", mode);
  }

  // Give cell i and its mirrors this colour ("" clears them), whatever was there: a finger sliding over the dots.
  function put(grid, size, i, value, mode) {
    const cells = mirrors(size, i, mode);
    if (cells.every((j) => grid[j] === value)) return grid;
    const next = grid.slice();
    for (const j of cells) next[j] = value;
    return next;
  }

  const empty = (size = SIZE) => Array(size * size).fill("");

  // How far a dot is from the middle, in rings, measured in a few ways: each makes another shape. (r, c) count from the middle.
  const RINGS = [
    (r, c) => r + c, // a diamond
    (r, c) => Math.max(r, c), // a square
    (r, c) => Math.round(Math.hypot(r, c)), // a circle
    (r, c) => Math.max(r, c) + Math.min(r, c, 2), // a flower
    (r, c) => Math.abs(r - c) + (Math.min(r, c) > 2 ? 1 : 0), // a star
  ];

  // A random rangoli: rings of three colours round the middle, with rings of bare floor between them. In 2-way it opens like a fan
  // from the bottom; in 4-way it is sometimes taller than it is wide.
  function surprise(size, mode, rand) {
    const left = COLOURS.slice();
    const [a, b, c] = [0, 1, 2].map(() => left.splice(pick(rand, left.length), 1)[0]);
    const bands = [[a, "", b, c], [a, b, "", c, ""], [a, b, c, ""], [a, "", b, "", c]][pick(rand, 4)];
    const ring = RINGS[mode === "two" ? 2 : pick(rand, RINGS.length)];
    const tall = mode === "four" && rand() < 0.4;
    const mid = Math.floor(size / 2);
    return empty(size).map((_, i) => {
      const row = Math.floor(i / size);
      const down = mode === "two" ? size - 1 - row : Math.abs(row - mid);
      return bands[ring(tall ? Math.ceil(down / 2) : down, Math.abs((i % size) - mid)) % bands.length];
    });
  }

  // Is the whole grid symmetric for this mode? (Tests use it; kids never break it.)
  const isSymmetric = (grid, size, mode) => grid.every((v, i) => mirrors(size, i, mode).every((j) => grid[j] === v));

  const api = { SIZE, COLOURS, MODES, mirrors, paint, put, empty, surprise, isSymmetric };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.RangoliLogic = api;
})(typeof window !== "undefined" ? window : undefined);
