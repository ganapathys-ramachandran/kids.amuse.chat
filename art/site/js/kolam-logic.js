// Kolam: dots in a square, and lines that loop round them. Between two neighbouring dots there is a gate. Shut: the line bends back round its
// own dot. Open: two lines cross there and go on round the next dot. So every kolam is a list of joined gates, and its lines can be followed
// and counted. No DOM, nothing kept.
(function (root) {
  "use strict";
  const SIZES = Object.freeze([3, 5, 7]);
  const CELL = 100; // a dot's own square, in drawing units
  const BEND = 36; // how far from its dot a line bends back
  const STEP = [[-1, 0], [0, 1], [1, 0], [0, -1]]; // up, right, down, left

  /** Every gate of an n x n kolam: the dot it starts from, and whether it leads right (else down). */
  function gates(n) {
    const out = [];
    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) {
        if (c < n - 1) out.push({ r, c, right: true });
        if (r < n - 1) out.push({ r, c, right: false });
      }
    }
    return out;
  }
  const same = (a, b) => a.r === b.r && a.c === b.c && a.right === b.right;
  const gateAt = (n, r, c, right) => gates(n).findIndex((g) => same(g, { r, c, right }));
  /** The middle of a gate, in drawing units. */
  const middle = (g) => [(g.c + (g.right ? 1 : 0.5)) * CELL, (g.r + (g.right ? 0.5 : 1)) * CELL];

  /** A gate and its twins in the mirrors: left and right, top and bottom. */
  function twins(n, i) {
    const all = gates(n);
    const g = all[i];
    const flipC = (x) => ({ ...x, c: n - 1 - x.c - (x.right ? 1 : 0) });
    const flipR = (x) => ({ ...x, r: n - 1 - x.r - (x.right ? 0 : 1) });
    return [...new Set([g, flipC(g), flipR(g), flipC(flipR(g))].map((t) => all.findIndex((a) => same(a, t))))];
  }

  /** The kolam after a tap: the gate opens or shuts, and with the mirror on its twins do the same. */
  function tap(n, joined, i, mirror) {
    const to = !joined[i];
    const next = joined.slice();
    for (const t of mirror ? twins(n, i) : [i]) next[t] = to;
    return next;
  }

  /** Follow every line until it is back where it began. Each line is a list of points [x, y, dx, dy]: where it is, and which way it goes. */
  function lines(n, joined) {
    const at = new Map(gates(n).map((g, i) => [`${g.r},${g.c},${g.right ? 1 : 2}`, i]));
    const isOpen = (r, c, side) => {
      const key = side === 1 || side === 2 ? `${r},${c},${side}` : `${r + STEP[side][0]},${c + STEP[side][1]},${side === 0 ? 2 : 1}`;
      return Boolean(joined[at.get(key)]);
    };
    const point = (r, c, side, turn) => {
      const [dy, dx] = STEP[side];
      const wide = isOpen(r, c, side);
      const [ny, nx] = STEP[(side + turn + 4) % 4]; // where it is heading, round the dot
      const out = wide ? [nx - dx, ny - dy].map((v) => v * Math.SQRT1_2) : [nx, ny];
      const far = wide ? CELL / 2 : BEND;
      return [(c + 0.5) * CELL + dx * far, (r + 0.5) * CELL + dy * far, ...out];
    };
    const been = new Set();
    const corner = (r, c, side, turn) => `${r},${c},${turn === 1 ? side : (side + 3) % 4}`; // the quarter after this side
    const out = [];
    for (let r0 = 0; r0 < n; r0++) {
      for (let c0 = 0; c0 < n; c0++) {
        for (let s0 = 0; s0 < 4; s0++) {
          if (been.has(corner(r0, c0, s0, 1))) continue;
          const line = [];
          let [r, c, side, turn] = [r0, c0, s0, 1];
          while (!been.has(corner(r, c, side, turn))) {
            been.add(corner(r, c, side, turn));
            line.push(point(r, c, side, turn));
            side = (side + turn + 4) % 4;
            if (isOpen(r, c, side)) {
              r += STEP[side][0];
              c += STEP[side][1];
              side = (side + 2) % 4;
              turn = -turn;
            }
          }
          out.push(line);
        }
      }
    }
    return out.sort((a, b) => b.length - a.length);
  }

  /** One line as an SVG path: smooth all the way round. */
  function path(line) {
    const f = (v) => String(Math.round(v * 10) / 10);
    let d = `M${f(line[0][0])} ${f(line[0][1])}`;
    line.forEach((p, i) => {
      const q = line[(i + 1) % line.length];
      const k = 0.39 * Math.hypot(q[0] - p[0], q[1] - p[1]); // makes a quarter of a circle round, and a diagonal straight
      d += `C${[p[0] + p[2] * k, p[1] + p[3] * k, q[0] - q[2] * k, q[1] - q[3] * k, q[0], q[1]].map(f).join(" ")}`;
    });
    return `${d}Z`;
  }

  const blank = (n) => gates(n).map(() => false);

  /** A kolam to begin with: the same in the mirrors, no dot left alone, and as few lines as a handful of tries finds. */
  function surprise(n, rand) {
    let best = null;
    for (let t = 0; t < 60 && !(best && best.count === 1); t++) {
      let joined = blank(n);
      const seen = new Set();
      joined.forEach((_, i) => {
        if (seen.has(i)) return;
        twins(n, i).forEach((x) => seen.add(x));
        if (rand() < 0.62) joined = tap(n, joined, i, true);
      });
      const met = new Set();
      gates(n).forEach((g, i) => {
        if (joined[i]) met.add(`${g.r},${g.c}`).add(g.right ? `${g.r},${g.c + 1}` : `${g.r + 1},${g.c}`);
      });
      if (met.size < n * n) continue;
      const count = lines(n, joined).length;
      if (!best || count < best.count) best = { joined, count };
    }
    return best ? best.joined : blank(n).map(() => true);
  }

  root.KolamLogic = { SIZES, CELL, gates, gateAt, middle, twins, tap, lines, path, blank, surprise };
  if (typeof module === "object" && module.exports) module.exports = root.KolamLogic;
})(typeof window !== "undefined" ? window : globalThis);
