// Pure logic for Tiffin Tumble: blocks fall into an 8-wide box; fill a whole row to clear it.
// Beginner uses small 2-4 square pieces; Intermediate and Advanced use the usual 4-square pieces. No DOM.
(function (root) {
  "use strict";

  const W = 8;
  const H = 14;
  const SMALL = Object.freeze({
    two: [[0, 0], [0, 1]],
    three: [[0, 0], [0, 1], [0, 2]],
    bend: [[0, 0], [1, 0], [1, 1]],
    box: [[0, 0], [0, 1], [1, 0], [1, 1]],
  });
  const FOUR = Object.freeze({
    long: [[0, 0], [0, 1], [0, 2], [0, 3]],
    box: [[0, 0], [0, 1], [1, 0], [1, 1]],
    tee: [[0, 0], [0, 1], [0, 2], [1, 1]],
    zig: [[0, 0], [0, 1], [1, 1], [1, 2]],
    zag: [[0, 1], [0, 2], [1, 0], [1, 1]],
    hook: [[0, 0], [1, 0], [1, 1], [1, 2]],
    crook: [[0, 2], [1, 0], [1, 1], [1, 2]],
  });
  const COLOURS = Object.freeze({ two: "pink", three: "blue", bend: "green", box: "yellow", long: "blue", tee: "purple", zig: "green", zag: "red", hook: "orange", crook: "pink" });
  const LEVELS = Object.freeze({
    easy: { pieces: SMALL, ms: 900, label: "🌱 Beginner" },
    normal: { pieces: FOUR, ms: 700, label: "🍱 Intermediate" },
    fast: { pieces: FOUR, ms: 480, label: "🚀 Advanced" },
  });
  const POINTS = [0, 10, 30, 60, 100];
  const pick = (rand, n) => Math.min(n - 1, Math.floor(rand() * n));

  const normalise = (cells) => {
    const r0 = Math.min(...cells.map((x) => x[0]));
    const c0 = Math.min(...cells.map((x) => x[1]));
    return cells.map(([r, c]) => [r - r0, c - c0]).sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  };
  const turn = (cells) => normalise(cells.map(([r, c]) => [c, -r])); // a quarter turn clockwise
  const width = (cells) => Math.max(...cells.map((x) => x[1])) + 1;

  function randomPiece(level, rand) {
    const set = LEVELS[level].pieces;
    const kinds = Object.keys(set);
    const kind = kinds[pick(rand, kinds.length)];
    return { kind, colour: COLOURS[kind], cells: normalise(set[kind]) };
  }

  const fits = (board, cells, r, c) => cells.every(([dr, dc]) => {
    const y = r + dr;
    const x = c + dc;
    return x >= 0 && x < W && y < H && (y < 0 || !board[y * W + x]);
  });

  function spawn(s, rand) {
    const piece = s.next;
    const pos = { r: 0, c: Math.floor((W - width(piece.cells)) / 2) };
    const out = { ...s, piece, pos, next: randomPiece(s.level, rand) };
    if (!fits(s.board, piece.cells, pos.r, pos.c)) out.over = true;
    return out;
  }

  function newGame(level, rand) {
    const L = LEVELS[level] ? level : "normal";
    const s = { level: L, board: Array(W * H).fill(""), piece: null, pos: null, next: randomPiece(L, rand), score: 0, lines: 0, over: false, last: 0 };
    return spawn(s, rand);
  }

  function shift(s, dc) {
    if (s.over || !fits(s.board, s.piece.cells, s.pos.r, s.pos.c + dc)) return s;
    return { ...s, pos: { r: s.pos.r, c: s.pos.c + dc }, last: -1 };
  }

  // Turn the piece; if it bumps a wall or block, try nudging it sideways a little.
  function rotate(s) {
    if (s.over) return s;
    const cells = turn(s.piece.cells);
    for (const dc of [0, -1, 1, -2, 2]) {
      if (fits(s.board, cells, s.pos.r, s.pos.c + dc)) return { ...s, piece: { ...s.piece, cells }, pos: { r: s.pos.r, c: s.pos.c + dc }, last: -1 };
    }
    return s;
  }

  // Fix the piece in place, clear full rows, score, and bring in the next piece.
  function lock(s, rand) {
    const board = s.board.slice();
    for (const [dr, dc] of s.piece.cells) {
      const y = s.pos.r + dr;
      if (y < 0) return { ...s, over: true };
      board[y * W + s.pos.c + dc] = s.piece.colour;
    }
    const rows = [];
    for (let y = 0; y < H; y++) {
      const row = board.slice(y * W, y * W + W);
      if (row.every(Boolean)) continue;
      rows.push(row);
    }
    const cleared = H - rows.length;
    const fresh = Array((H - rows.length) * W).fill("").concat(...rows);
    return spawn({ ...s, board: fresh, lines: s.lines + cleared, score: s.score + POINTS[Math.min(4, cleared)] + 1, last: cleared }, rand);
  }

  // One tick of gravity: fall a row, or land.
  function step(s, rand) {
    if (s.over) return s;
    if (fits(s.board, s.piece.cells, s.pos.r + 1, s.pos.c)) return { ...s, pos: { r: s.pos.r + 1, c: s.pos.c }, last: -1 };
    return lock(s, rand);
  }

  function drop(s, rand) {
    if (s.over) return s;
    let r = s.pos.r;
    while (fits(s.board, s.piece.cells, r + 1, s.pos.c)) r++;
    return lock({ ...s, pos: { r, c: s.pos.c } }, rand);
  }

  // Milliseconds between falls: a bit quicker every 5 rows cleared.
  const speed = (s) => Math.max(160, LEVELS[s.level].ms - Math.floor(s.lines / 5) * 50);

  const api = { W, H, SMALL, FOUR, LEVELS, POINTS, normalise, turn, randomPiece, fits, newGame, shift, rotate, step, drop, speed };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.TumbleLogic = api;
})(typeof window !== "undefined" ? window : undefined);
