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

  // The peacock's fan: feathers on an arc above its body, each with an eye.
  function feathers() {
    const out = [];
    for (let i = 0; i < 9; i++) {
      const a = Math.PI + (i + 0.5) * (Math.PI / 9);
      const x = 150 + 92 * Math.cos(a);
      const y = 205 + 92 * Math.sin(a);
      out.push({ kind: "circle", cx: +x.toFixed(1), cy: +y.toFixed(1), r: 20, move: "twinkle" });
      out.push({ kind: "circle", cx: +x.toFixed(1), cy: +y.toFixed(1), r: 8, move: "twinkle" });
    }
    return out;
  }

  const SCENES = Object.freeze({
    house: () => number([
      { kind: "rect", x: 0, y: 0, w: 300, h: 210, back: true }, // sky
      { kind: "rect", x: 0, y: 210, w: 300, h: 90 }, // grass
      { kind: "circle", cx: 250, cy: 50, r: 26, move: "twinkle" }, // sun
      { kind: "ellipse", cx: 70, cy: 50, rx: 38, ry: 16, move: "drift" }, // cloud
      { kind: "rect", x: 70, y: 130, w: 130, h: 110 }, // walls
      { kind: "path", d: "M 60 132 L 135 70 L 210 132 Z" }, // roof
      { kind: "rect", x: 120, y: 180, w: 32, h: 60 }, // door
      { kind: "rect", x: 85, y: 150, w: 26, h: 24 }, // window
      { kind: "rect", x: 162, y: 150, w: 26, h: 24 }, // window
      { kind: "rect", x: 236, y: 170, w: 12, h: 70, move: "sway", at: [242, 240] }, // tree trunk
      { kind: "circle", cx: 242, cy: 150, r: 30, move: "sway", at: [242, 240] }, // tree top
      { kind: "circle", cx: 40, cy: 250, r: 9, move: "bob" }, // flower
      { kind: "circle", cx: 275, cy: 262, r: 9, move: "bob" }, // flower
    ]),
    fish: () => number([
      { kind: "rect", x: 0, y: 0, w: 300, h: 300, back: true }, // sea
      { kind: "path", d: "M 60 150 Q 140 70 220 150 Q 140 230 60 150 Z", move: "swim" }, // body
      { kind: "path", d: "M 214 150 L 270 110 L 258 150 L 270 190 Z", move: "swim" }, // tail
      { kind: "path", d: "M 120 104 Q 150 70 175 108 Z", move: "swim" }, // top fin
      { kind: "path", d: "M 130 175 Q 150 205 165 178 Z", move: "swim" }, // bottom fin
      { kind: "circle", cx: 95, cy: 140, r: 9, move: "swim" }, // eye
      { kind: "path", d: "M 150 110 Q 135 150 150 190 L 165 188 Q 150 150 165 112 Z", move: "swim" }, // stripe
      { kind: "circle", cx: 40, cy: 70, r: 8, move: "rise" }, // bubble
      { kind: "circle", cx: 30, cy: 40, r: 5, move: "rise" }, // bubble
      { kind: "path", d: "M 20 300 Q 30 240 40 300 Z", move: "sway", at: [30, 300] }, // weed
      { kind: "path", d: "M 250 300 Q 262 230 275 300 Z", move: "sway", at: [262, 300] }, // weed
      { kind: "ellipse", cx: 150, cy: 292, rx: 150, ry: 14 }, // sand
    ]),
    diya: () => number([
      { kind: "rect", x: 0, y: 0, w: 300, h: 300, back: true }, // night sky
      { kind: "circle", cx: 245, cy: 55, r: 24, move: "bob" }, // moon
      ...moving("twinkle", null, star(55, 60, 16)),
      ...moving("twinkle", null, star(110, 35, 10)),
      ...moving("twinkle", null, star(200, 110, 9)),
      { kind: "path", d: "M 70 200 Q 150 275 230 200 Z" }, // lamp bowl
      { kind: "ellipse", cx: 150, cy: 200, rx: 80, ry: 13 }, // rim
      { kind: "path", d: "M 150 112 Q 185 160 150 192 Q 115 160 150 112 Z", move: "flicker", at: [150, 192] }, // flame
      { kind: "path", d: "M 150 140 Q 166 166 150 186 Q 134 166 150 140 Z", move: "flicker", at: [150, 192] }, // inner flame
      { kind: "path", d: "M 112 270 L 188 270 L 172 236 L 128 236 Z" }, // stand
      { kind: "circle", cx: 40, cy: 268, r: 10, move: "twinkle" }, // kolam dot
      { kind: "circle", cx: 260, cy: 268, r: 10, move: "twinkle" }, // kolam dot
    ]),
    elephant: () => number([
      { kind: "rect", x: 0, y: 0, w: 300, h: 240, back: true }, // sky
      { kind: "rect", x: 0, y: 240, w: 300, h: 60 }, // ground
      { kind: "circle", cx: 255, cy: 45, r: 22, move: "twinkle" }, // sun
      { kind: "rect", x: 108, y: 195, w: 24, h: 55 }, // leg
      { kind: "rect", x: 145, y: 200, w: 24, h: 50 }, // leg
      { kind: "rect", x: 190, y: 200, w: 24, h: 50 }, // leg
      { kind: "rect", x: 222, y: 195, w: 24, h: 55 }, // leg
      { kind: "ellipse", cx: 175, cy: 160, rx: 85, ry: 58 }, // body
      { kind: "path", d: "M 140 104 L 210 104 L 222 160 L 128 160 Z" }, // festival blanket
      { kind: "path", d: "M 258 150 Q 278 172 266 198 L 259 195 Q 268 172 250 157 Z", move: "wag", at: [256, 152] }, // tail
      { kind: "circle", cx: 92, cy: 128, r: 45 }, // head
      { kind: "ellipse", cx: 115, cy: 128, rx: 26, ry: 38, move: "wag", at: [115, 92] }, // ear
      { kind: "path", d: "M 58 140 Q 36 200 60 238 L 76 232 Q 60 198 80 152 Z", move: "wag", at: [72, 142] }, // trunk
      { kind: "circle", cx: 78, cy: 115, r: 6 }, // eye
      { kind: "path", d: "M 70 90 L 92 74 L 114 90 Q 92 100 70 90 Z" }, // forehead jewel
    ]),
    kite: () => number([
      { kind: "rect", x: 0, y: 0, w: 300, h: 300, back: true }, // sky
      { kind: "circle", cx: 255, cy: 45, r: 22, move: "twinkle" }, // sun
      { kind: "ellipse", cx: 60, cy: 50, rx: 40, ry: 15, move: "drift" }, // cloud
      { kind: "ellipse", cx: 235, cy: 150, rx: 34, ry: 12, move: "drift" }, // cloud
      { kind: "path", d: "M 150 40 L 150 120 L 80 120 Z", move: "sway", at: [150, 310] }, // kite
      { kind: "path", d: "M 150 40 L 220 120 L 150 120 Z", move: "sway", at: [150, 310] }, // kite
      { kind: "path", d: "M 80 120 L 150 120 L 150 215 Z", move: "sway", at: [150, 310] }, // kite
      { kind: "path", d: "M 220 120 L 150 120 L 150 215 Z", move: "sway", at: [150, 310] }, // kite
      { kind: "path", d: "M 138 228 L 150 238 L 138 248 Z", move: "sway", at: [150, 310] }, // tail bow
      { kind: "path", d: "M 162 228 L 150 238 L 162 248 Z", move: "sway", at: [150, 310] }, // tail bow
      { kind: "path", d: "M 128 258 L 140 268 L 128 278 Z", move: "sway", at: [150, 310] }, // tail bow
      { kind: "path", d: "M 152 258 L 140 268 L 152 278 Z", move: "sway", at: [150, 310] }, // tail bow
      { kind: "ellipse", cx: 150, cy: 310, rx: 190, ry: 40 }, // hill
    ]),
    peacock: () => number([
      { kind: "rect", x: 0, y: 0, w: 300, h: 300, back: true }, // garden
      { kind: "path", d: "M 45 205 A 105 105 0 0 1 255 205 Z" }, // tail fan
      ...feathers(),
      { kind: "path", d: "M 138 245 Q 124 175 150 140 Q 176 175 162 245 Z" }, // body
      { kind: "circle", cx: 150, cy: 128, r: 15, move: "bob" }, // head
      { kind: "path", d: "M 163 124 L 180 129 L 163 134 Z", move: "bob" }, // beak
      { kind: "circle", cx: 141, cy: 106, r: 4, move: "bob" }, // crest
      { kind: "circle", cx: 150, cy: 102, r: 4, move: "bob" }, // crest
      { kind: "circle", cx: 159, cy: 106, r: 4, move: "bob" }, // crest
      { kind: "ellipse", cx: 150, cy: 282, rx: 150, ry: 18 }, // grass
    ]),
    rocket: () => number([
      { kind: "rect", x: 0, y: 0, w: 300, h: 300, back: true }, // space
      { kind: "circle", cx: 60, cy: 60, r: 22, move: "twinkle" }, // planet
      { kind: "ellipse", cx: 60, cy: 60, rx: 38, ry: 8, move: "twinkle" }, // ring
      { kind: "path", d: "M 150 40 Q 195 90 190 190 L 110 190 Q 105 90 150 40 Z", move: "launch" }, // body
      { kind: "circle", cx: 150, cy: 110, r: 16, move: "launch" }, // window
      { kind: "path", d: "M 110 150 L 80 210 L 112 195 Z", move: "launch" }, // left fin
      { kind: "path", d: "M 190 150 L 220 210 L 188 195 Z", move: "launch" }, // right fin
      { kind: "path", d: "M 120 190 L 180 190 L 165 215 L 135 215 Z", move: "launch" }, // engine
      { kind: "path", d: "M 135 215 Q 150 280 165 215 Z", move: "launch" }, // flame
      { kind: "path", d: "M 245 230 L 252 245 L 268 246 L 256 256 L 260 272 L 245 263 L 230 272 L 234 256 L 222 246 L 238 245 Z", move: "twinkle" }, // star
    ]),
  });

  function page(name, rand) {
    if (name === "mandala") return mandala(rand);
    if (!SCENES[name]) return null;
    return { name: name[0].toUpperCase() + name.slice(1), viewBox: [300, 300], shapes: SCENES[name]() };
  }
  const PAGES = Object.freeze(["mandala", "house", "fish", "rocket", "diya", "elephant", "kite", "peacock"]);

  const api = { COLOURS, RAINBOW, PATTERNS, MOVES, SIZES, STICKERS, MODES, PAGES, mirrorPoints, mandala, page };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.ArtLogic = api;
})(typeof window !== "undefined" ? window : undefined);
