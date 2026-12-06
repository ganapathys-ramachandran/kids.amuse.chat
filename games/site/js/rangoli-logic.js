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
    const next = grid.slice();
    const value = grid[i] === colour ? "" : colour || "";
    for (const j of mirrors(size, i, mode)) next[j] = value;
    return next;
  }

  const empty = (size = SIZE) => Array(size * size).fill("");

  // A random symmetric pattern: a few colours, painted from one corner and mirrored everywhere.
  function surprise(size, mode, rand) {
    let grid = empty(size);
    const palette = [COLOURS[pick(rand, COLOURS.length)], COLOURS[pick(rand, COLOURS.length)], COLOURS[pick(rand, COLOURS.length)]];
    const half = Math.ceil(size / 2);
    const taps = 10 + pick(rand, 10);
    for (let t = 0; t < taps; t++) {
      let r = pick(rand, half);
      let c = pick(rand, half);
      if (mode === "eight" && c > r) [r, c] = [c, r];
      const i = r * size + c;
      if (!grid[i]) grid = paint(grid, size, i, palette[pick(rand, palette.length)], mode);
    }
    grid = paint(grid, size, Math.floor(size / 2) * size + Math.floor(size / 2), palette[0], mode); // a centre dot
    return grid;
  }

  // Is the whole grid symmetric for this mode? (Tests use it; kids never break it.)
  const isSymmetric = (grid, size, mode) => grid.every((v, i) => mirrors(size, i, mode).every((j) => grid[j] === v));

  const api = { SIZE, COLOURS, MODES, mirrors, paint, empty, surprise, isSymmetric };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.RangoliLogic = api;
})(typeof window !== "undefined" ? window : undefined);
