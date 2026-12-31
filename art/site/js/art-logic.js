// Pure logic for the Art studio: symmetry for the draw pad, and the colouring pages (generated mandalas
// and a few simple scenes, as plain shape data). No DOM, no storage.
(function (root) {
  "use strict";

  const COLOURS = Object.freeze(["#212529", "#e03131", "#f76707", "#fcc419", "#2f9e44", "#1c7ed6", "#7048e8", "#e64980", "#8d5a2b", "#ffffff"]);
  const SIZES = Object.freeze({ small: 4, medium: 10, large: 22 });
  const STICKERS = Object.freeze(["🌸", "⭐", "🐘", "🦚", "🌞", "🐟", "🌈", "🍬", "🦋", "🪔"]);
  const MODES = Object.freeze({ plain: 1, mirror: 2, kaleido: 8 });
  const pick = (rand, n) => Math.min(n - 1, Math.floor(rand() * n));

  // Every copy of point (x, y) on a w × h canvas: as drawn; mirrored left-right; or 8 ways around the
  // centre (rotations by 90° and their mirror images), like a kaleidoscope.
  function mirrorPoints(x, y, w, h, mode) {
    if (mode === "mirror") return [[x, y], [w - x, y]];
    if (mode !== "kaleido") return [[x, y]];
    const cx = w / 2;
    const cy = h / 2;
    const dx = x - cx;
    const dy = y - cy;
    const out = [];
    for (const [a, b] of [[dx, dy], [-dy, dx], [-dx, -dy], [dy, -dx]]) out.push([cx + a, cy + b], [cx - a, cy + b]);
    return out;
  }

  // 🌈 paint for the draw pad: the colour after `far` page units of line, going round once every 360.
  const rainbowAt = (far) => `hsl(${Math.round(far) % 360}, 85%, 52%)`;

  // 🎬 Watch it again. `steps` are the drawing's steps, oldest first: a bit of line ({ from, to }) or a sticker.
  // Long lines and stickers take longer. Short drawings are slow enough to see, and long ones last 9 seconds at most.
  /* 🎨 Fill: the patch of one colour around (x, y) turns into `rgb`. `data` is RGBA, w × h. Soft pixels at the edge of a line count as
     the line, but the first of them is painted too, so no white rim is left. Says how much it painted and how many sides of the paper it reached. */
  function floodFill(data, w, h, x, y, rgb, near = 48) {
    x = Math.floor(x);
    y = Math.floor(y);
    if (x < 0 || y < 0 || x >= w || y >= h) return { painted: 0, sides: 0 };
    const first = (y * w + x) * 4;
    const was = [data[first], data[first + 1], data[first + 2]];
    if (was.every((v, k) => Math.abs(v - rgb[k]) < 4)) return { painted: 0, sides: 0 }; // it has that colour already
    const seen = new Uint8Array(w * h); // 1: in the patch, 2: its rim
    const todo = [y * w + x];
    seen[todo[0]] = 1;
    const sides = [false, false, false, false];
    let painted = 0;
    while (todo.length) {
      const p = todo.pop();
      const px = p % w;
      painted += 1;
      for (const [k, there, q] of [[0, px > 0, p - 1], [1, px < w - 1, p + 1], [2, p >= w, p - w], [3, p < w * (h - 1), p + w]]) {
        if (!there) sides[k] = true;
        else if (seen[q] !== 1) {
          const i = q * 4;
          const same = Math.max(Math.abs(data[i] - was[0]), Math.abs(data[i + 1] - was[1]), Math.abs(data[i + 2] - was[2])) <= near;
          seen[q] = same ? 1 : 2;
          if (same) todo.push(q);
        }
      }
    }
    for (let p = 0; p < seen.length; p++) if (seen[p]) data.set([rgb[0], rgb[1], rgb[2], 255], p * 4);
    return { painted, sides: sides.filter(Boolean).length };
  }

  function replayPlan(steps) {
    let sum = 0;
    const ends = steps.map((s) => (sum += s.to ? 1 + Math.hypot(s.to[0] - s.from[0], s.to[1] - s.from[1]) / 8 : 25));
    const ms = steps.length ? Math.min(9000, Math.max(1500, sum * 12)) : 0;
    const upTo = (t) => { // how many steps are drawn t milliseconds in
      if (t >= ms) return steps.length;
      let n = 0;
      while (n < ends.length && ends[n] <= (t / ms) * sum) n++;
      return n;
    };
    return { ms, upTo };
  }

  /* ---------- Colouring pages ---------- */
  // A page is { name, viewBox: [w, h], shapes: [{ id, kind, ...geometry }] }. kind is "path", "circle",
  // "rect" or "ellipse". Every shape starts white and can be filled by a tap. A shape may have a `move`
  // (one of MOVES, drawn by styles.css) for when the finished picture comes alive, and `at`, the point it
  // turns around; shapes with the same move and point travel together, like the parts of a fish.
  const MOVES = Object.freeze(["spin", "unspin", "swim", "rise", "sway", "wag", "launch", "flicker", "twinkle", "drift", "bob"]);
  const moving = (move, at, ...shapes) => shapes.map((s) => (at ? { ...s, move, at } : { ...s, move }));

  const fmt = (n) => Math.round(n * 10) / 10;

  // A mandala: rings of petals around a centre circle. Different every time (petals, rings, shapes).
  function mandala(rand) {
    const shapes = [];
    const c = 150;
    const rings = 3 + pick(rand, 2);
    let r0 = 18 + pick(rand, 8);
    shapes.push({ kind: "circle", cx: c, cy: c, r: r0 });
    for (let k = 0; k < rings; k++) {
      const n = [6, 8, 10, 12, 16][pick(rand, 5)];
      const r1 = r0 + 22 + pick(rand, 14);
      const style = pick(rand, 3);
      for (let i = 0; i < n; i++) {
        const a0 = (i / n) * Math.PI * 2;
        const a1 = ((i + 1) / n) * Math.PI * 2;
        const am = (a0 + a1) / 2;
        const p = (r, a) => `${fmt(c + r * Math.cos(a))} ${fmt(c + r * Math.sin(a))}`;
        let d;
        if (style === 0) d = `M ${p(r0, a0)} Q ${p(r1 * 1.08, am)} ${p(r0, a1)} Z`; // petal
        else if (style === 1) d = `M ${p(r0, a0)} L ${p(r1, a0)} A ${r1} ${r1} 0 0 1 ${p(r1, a1)} L ${p(r0, a1)} A ${r0} ${r0} 0 0 0 ${p(r0, a0)} Z`; // tile
        else d = `M ${p(r0, am)} L ${p((r0 + r1) / 2, a0)} L ${p(r1, am)} L ${p((r0 + r1) / 2, a1)} Z`; // diamond
        shapes.push({ kind: "path", d, move: k % 2 ? "unspin" : "spin", at: [c, c] });
      }
      r0 = r1;
      if (r0 > 128) break;
    }
    shapes.push({ kind: "circle", cx: c, cy: c, r: Math.min(140, r0 + 8), back: true });
    return { name: "Mandala", viewBox: [300, 300], shapes: number(shapes) };
  }

  const number = (shapes) => {
    // Background shapes go first so they sit underneath.
    const sorted = shapes.filter((s) => s.back).concat(shapes.filter((s) => !s.back));
    return sorted.map((s, i) => ({ ...s, id: i }));
  };

  // A five-pointed star as a path, for the night skies.
  function star(cx, cy, r) {
    const pts = [];
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + (i * Math.PI) / 5;
      const rr = i % 2 ? r * 0.45 : r;
      pts.push(`${(cx + rr * Math.cos(a)).toFixed(1)} ${(cy + rr * Math.sin(a)).toFixed(1)}`);
    }
    return { kind: "path", d: `M ${pts.join(" L ")} Z` };
  }

  // Patterned paint: a small tile of white marks, repeated over the chosen colour.
  const PATTERNS = Object.freeze({
    dots: { size: 12, turn: 0, marks: [{ kind: "circle", cx: 6, cy: 6, r: 2.8 }] },
    stripes: { size: 10, turn: 45, marks: [{ kind: "rect", x: 0, y: 0, w: 4, h: 10 }] },
    stars: { size: 18, turn: 0, marks: [star(9, 9, 6.5)] },
  });
  const RAINBOW = Object.freeze(COLOURS.slice(1, 8)); // red to pink, one after another

  const { GROUPS, SCENES } = typeof module !== "undefined" && module.exports ? require("./scenes.js") : root.ArtScenes || { GROUPS: {}, SCENES: {} };
  const tools = Object.freeze({
    sky: () => ({ kind: "rect", x: 0, y: 0, w: 300, h: 300, back: true }),
    ground: (y) => ({ kind: "rect", x: 0, y, w: 300, h: 300 - y }),
    circle: (cx, cy, r) => ({ kind: "circle", cx, cy, r }),
    ellipse: (cx, cy, rx, ry) => ({ kind: "ellipse", cx, cy, rx, ry }),
    rect: (x, y, w, h) => ({ kind: "rect", x, y, w, h }),
    path: (d) => ({ kind: "path", d }),
    star,
    move: moving,
  });

  function page(name, rand) {
    if (name === "mandala") return mandala(rand);
    if (!Object.prototype.hasOwnProperty.call(SCENES, name)) return null;
    const { label, draw } = SCENES[name];
    return { name: label.replace(/^\S+ /, ""), viewBox: [300, 300], shapes: number(draw(tools, (n) => pick(rand, n))) };
  }
  // Every page, in order: { id, label, group }. A new mandala, monster, robot or butterfly each time comes first.
  const PAGE_LIST = Object.freeze([{ id: "mandala", label: "🌸 Mandala", group: "new" }, ...Object.entries(SCENES).map(([id, s]) => ({ id, label: s.label, group: s.group, story: s.story }))]);
  const PAGES = Object.freeze(PAGE_LIST.map((p) => p.id));

  // Which shape a finger at (x, y) meant: `id`, the one under it, or, if that one is coloured already, the nearest
  // tiny round shape (an eye, a button) that is still white and at most `reach` away.
  const TINY = 9;
  function tinyNear(shapes, white, id, [x, y], reach) {
    if (white[id]) return id;
    let best = id;
    let nearest = reach;
    for (const s of shapes) {
      const [rx, ry] = s.kind === "circle" ? [s.r, s.r] : s.kind === "ellipse" ? [s.rx, s.ry] : [Infinity, Infinity];
      if (!white[s.id] || Math.min(rx, ry) > TINY || Math.max(rx, ry) > 2 * TINY) continue;
      const far = Math.max(0, Math.hypot(x - s.cx, y - s.cy) - Math.min(rx, ry));
      if (far < nearest) [best, nearest] = [s.id, far];
    }
    return best;
  }

  const api = { COLOURS, RAINBOW, PATTERNS, MOVES, SIZES, STICKERS, MODES, PAGES, PAGE_LIST, GROUPS, mirrorPoints, rainbowAt, floodFill, replayPlan, mandala, page, tinyNear };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.ArtLogic = api;
})(typeof window !== "undefined" ? window : undefined);
