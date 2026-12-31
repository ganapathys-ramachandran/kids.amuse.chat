// Dots and boxes: the rules, the hints and Botty, without a page. Players are 0 and 1. On a board of n x n boxes the lines are numbered:
// first the ones that lie flat, row by row, then the ones that stand up, row by row.
(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.BoxesLogic = api;
})(typeof window !== "undefined" ? window : this, function () {
  "use strict";
  // How often Botty sees a box to close, and that a line would give one away. Even the Advanced one closes every box it can: that's its weak spot.
  const LEVELS = {
    easy: { label: "🌱 Beginner", n: 3, sees: 0.5, careful: 0.3 },
    full: { label: "🌳 Advanced", n: 4, sees: 1, careful: 1 },
  };

  const count = (n) => 2 * n * (n + 1);
  const newGame = (n, first = 0) => ({ n, lines: Array(count(n)).fill(null), boxes: Array(n * n).fill(null), turn: first });
  // A line's middle on a grid of half boxes: flat ones at (odd, even), standing ones at (even, odd).
  function place(n, i) {
    const flat = n * (n + 1);
    if (i < flat) return { x: 2 * (i % n) + 1, y: 2 * Math.floor(i / n), flat: true };
    const k = i - flat;
    return { x: 2 * (k % (n + 1)), y: 2 * Math.floor(k / (n + 1)) + 1, flat: false };
  }
  // The line at that spot, or -1.
  function lineAt(n, x, y) {
    if (x < 0 || y < 0 || x > 2 * n || y > 2 * n || (x + y) % 2 === 0) return -1;
    return y % 2 === 0 ? (y / 2) * n + (x - 1) / 2 : n * (n + 1) + ((y - 1) / 2) * (n + 1) + x / 2;
  }
  // The four lines round a box: top, bottom, left, right.
  const round = (n, b) => {
    const x = 2 * (b % n) + 1;
    const y = 2 * Math.floor(b / n) + 1;
    return [lineAt(n, x, y - 1), lineAt(n, x, y + 1), lineAt(n, x - 1, y), lineAt(n, x + 1, y)];
  };
  const beside = (n, i) => Array.from({ length: n * n }, (_, b) => b).filter((b) => round(n, b).includes(i)); // one box or two
  const drawn = (s, b) => round(s.n, b).filter((i) => s.lines[i] !== null).length;
  const free = (s) => s.lines.flatMap((w, i) => (w === null ? [i] : []));
  const over = (s) => !s.lines.includes(null);
  const score = (s) => [0, 1].map((w) => s.boxes.filter((b) => b === w).length);

  // Whoever closes a box gets it and goes again.
  function play(s, i) {
    if (s.lines[i] !== null) return s;
    const next = { n: s.n, lines: s.lines.slice(), boxes: s.boxes.slice(), turn: s.turn };
    next.lines[i] = s.turn;
    const won = beside(s.n, i).filter((b) => drawn(next, b) === 4);
    for (const b of won) next.boxes[b] = s.turn;
    if (!won.length) next.turn = 1 - s.turn;
    return next;
  }

  const closing = (s) => free(s).filter((i) => beside(s.n, i).some((b) => drawn(s, b) === 3));
  // Lines that leave no box with just one side open.
  const safe = (s) => free(s).filter((i) => beside(s.n, i).every((b) => drawn(s, b) < 2));
  // How many boxes the other player could close one after another once this line is there.
  function gives(s, i) {
    let t = play(s, i);
    let got = 0;
    for (let c = closing(t); c.length; c = closing(t)) {
      const before = t.boxes.filter((b) => b !== null).length;
      t = play(t, c[0]);
      got += t.boxes.filter((b) => b !== null).length - before;
    }
    return got;
  }
  const least = (s) => {
    const all = free(s).map((i) => ({ i, n: gives(s, i) }));
    const best = Math.min(...all.map((a) => a.n));
    return all.filter((a) => a.n === best).map((a) => a.i);
  };

  function hint(s) {
    const c = closing(s);
    if (c.length) return { at: c[0], why: "close" };
    const ok = safe(s);
    if (ok.length) return { at: ok[Math.floor(ok.length / 2)], why: "safe" };
    const at = least(s)[0];
    return { at, why: "least", boxes: gives(s, at) };
  }

  function pick(s, level, rand) {
    const any = (list) => list[Math.min(list.length - 1, Math.floor(rand() * list.length))];
    const { sees, careful } = LEVELS[level];
    const c = closing(s);
    if (c.length && rand() < sees) return any(c);
    if (rand() < careful) return any(safe(s).length ? safe(s) : least(s));
    return any(free(s));
  }

  return { LEVELS, count, newGame, place, lineAt, round, beside, drawn, free, over, score, play, closing, safe, gives, hint, pick };
});
