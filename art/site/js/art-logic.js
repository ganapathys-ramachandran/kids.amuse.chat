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

  /* ---------- Colouring pages ---------- */
  // A page is { name, viewBox: [w, h], shapes: [{ id, kind, ...geometry }] }. kind is "path", "circle",
  // "rect" or "ellipse". Every shape starts white and can be filled by a tap.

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
        shapes.push({ kind: "path", d });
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

  const SCENES = Object.freeze({
    house: () => number([
      { kind: "rect", x: 0, y: 0, w: 300, h: 210, back: true }, // sky
      { kind: "rect", x: 0, y: 210, w: 300, h: 90 }, // grass
      { kind: "circle", cx: 250, cy: 50, r: 26 }, // sun
      { kind: "ellipse", cx: 70, cy: 50, rx: 38, ry: 16 }, // cloud
      { kind: "rect", x: 70, y: 130, w: 130, h: 110 }, // walls
      { kind: "path", d: "M 60 132 L 135 70 L 210 132 Z" }, // roof
      { kind: "rect", x: 120, y: 180, w: 32, h: 60 }, // door
      { kind: "rect", x: 85, y: 150, w: 26, h: 24 }, // window
      { kind: "rect", x: 162, y: 150, w: 26, h: 24 }, // window
      { kind: "rect", x: 236, y: 170, w: 12, h: 70 }, // tree trunk
      { kind: "circle", cx: 242, cy: 150, r: 30 }, // tree top
      { kind: "circle", cx: 40, cy: 250, r: 9 }, // flower
      { kind: "circle", cx: 275, cy: 262, r: 9 }, // flower
    ]),
    fish: () => number([
      { kind: "rect", x: 0, y: 0, w: 300, h: 300, back: true }, // sea
      { kind: "path", d: "M 60 150 Q 140 70 220 150 Q 140 230 60 150 Z" }, // body
      { kind: "path", d: "M 214 150 L 270 110 L 258 150 L 270 190 Z" }, // tail
      { kind: "path", d: "M 120 104 Q 150 70 175 108 Z" }, // top fin
      { kind: "path", d: "M 130 175 Q 150 205 165 178 Z" }, // bottom fin
      { kind: "circle", cx: 95, cy: 140, r: 9 }, // eye
      { kind: "path", d: "M 150 110 Q 135 150 150 190 L 165 188 Q 150 150 165 112 Z" }, // stripe
      { kind: "circle", cx: 40, cy: 70, r: 8 }, // bubble
      { kind: "circle", cx: 30, cy: 40, r: 5 }, // bubble
      { kind: "path", d: "M 20 300 Q 30 240 40 300 Z" }, // weed
      { kind: "path", d: "M 250 300 Q 262 230 275 300 Z" }, // weed
      { kind: "ellipse", cx: 150, cy: 292, rx: 150, ry: 14 }, // sand
    ]),
    rocket: () => number([
      { kind: "rect", x: 0, y: 0, w: 300, h: 300, back: true }, // space
      { kind: "circle", cx: 60, cy: 60, r: 22 }, // planet
      { kind: "ellipse", cx: 60, cy: 60, rx: 38, ry: 8 }, // ring
      { kind: "path", d: "M 150 40 Q 195 90 190 190 L 110 190 Q 105 90 150 40 Z" }, // body
      { kind: "circle", cx: 150, cy: 110, r: 16 }, // window
      { kind: "path", d: "M 110 150 L 80 210 L 112 195 Z" }, // left fin
      { kind: "path", d: "M 190 150 L 220 210 L 188 195 Z" }, // right fin
      { kind: "path", d: "M 120 190 L 180 190 L 165 215 L 135 215 Z" }, // engine
      { kind: "path", d: "M 135 215 Q 150 280 165 215 Z" }, // flame
      { kind: "path", d: "M 245 230 L 252 245 L 268 246 L 256 256 L 260 272 L 245 263 L 230 272 L 234 256 L 222 246 L 238 245 Z" }, // star
    ]),
  });

  function page(name, rand) {
    if (name === "mandala") return mandala(rand);
    if (!SCENES[name]) return null;
    return { name: name[0].toUpperCase() + name.slice(1), viewBox: [300, 300], shapes: SCENES[name]() };
  }
  const PAGES = Object.freeze(["mandala", "house", "fish", "rocket"]);

  const api = { COLOURS, SIZES, STICKERS, MODES, PAGES, mirrorPoints, mandala, page };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.ArtLogic = api;
})(typeof window !== "undefined" ? window : undefined);
