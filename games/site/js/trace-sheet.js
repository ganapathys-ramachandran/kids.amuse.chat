// A practice sheet for paper: the letter once, big, with numbered dots and arrows, then rows to trace and boxes to
// fill alone. plan() is pure (Node-tested) and lists what to draw; draw() turns that into a picture. Nothing is
// saved or sent: the browser's own print box does the rest.
(function (root) {
  "use strict";
  const L = typeof module !== "undefined" && module.exports ? require("./trace-logic.js") : root.TraceLogic;
  const [W, H, TOP, ROW, GAP, ROWS] = [700, 910, 300, 140, 12, 4];
  const far = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  const move = (strokes, x, y) => strokes.map((s) => s.map((p) => [p[0] + x, p[1] + y]));

  // Where each stroke's numbered dot goes: at its start, or a little further on if another dot is already there.
  // Each comes with an arrow: its tip and which way it points.
  function signs(strokes, r) {
    const dots = [];
    return strokes.map((stroke, i) => {
      const path = L.evenly(stroke, 3);
      const k = Math.max(0, path.findIndex((p) => dots.every((d) => far(d, p) >= 2 * r + 2)));
      dots.push(path[k]);
      let n = path.findIndex((p, j) => j > k && far(p, path[k]) > r + 22);
      if (n < 1) n = path.length - 1;
      const back = path[Math.max(0, n - 3)];
      return { n: i + 1, dot: path[k], tip: path[n], turn: n > k ? Math.atan2(path[n][1] - back[1], path[n][0] - back[0]) : null };
    });
  }

  // { size, model: { strokes, width, signs }, boxes: [{ x, y, w, h, look, strokes, width }] }
  // look: "pale" (trace over it), "dots" (join the dots) or "empty" (all by yourself).
  function plan(strokes) {
    const big = L.fitStrokes(strokes, W, TOP, 34, 3.2);
    const one = L.fitStrokes(strokes, 10000, ROW, 20, 1.3); // as tall as a row allows
    const xs = one.strokes.flat().map((p) => p[0]);
    const cols = Math.min(5, Math.max(1, Math.floor((W + GAP) / (Math.max(...xs) - Math.min(...xs) + 40 + GAP))));
    const w = (W - (cols - 1) * GAP) / cols;
    const small = L.fitStrokes(strokes, w, ROW, 20, 1.3);
    const boxes = [];
    for (let row = 0; row < ROWS; row++) {
      for (let col = 0; col < cols; col++) {
        const [x, y] = [col * (w + GAP), TOP + 10 + row * (ROW + GAP - 2)];
        const look = row === 0 ? "pale" : row === 1 ? "dots" : row === 2 && col === 0 && cols > 1 ? "pale" : "empty";
        boxes.push({ x, y, w, h: ROW, look, strokes: look === "empty" ? [] : move(small.strokes, x, y), width: 14.4 * small.scale });
      }
    }
    return { size: [W, H], model: { strokes: big.strokes, width: Math.min(46, 14.4 * big.scale), signs: signs(big.strokes, 13) }, boxes };
  }

  // A paragraph: each sentence pale with dots down its middle, and an empty line below it to write it alone.
  function planRows(rows) {
    const h = Math.min(110, H / (rows.length * 2));
    const fit = (s, most) => L.fitStrokes(s, W, h, 16, most);
    const scale = Math.min(...rows.map((s) => fit(s, 1.3).scale)); // all the same size
    const boxes = rows.flatMap((s, i) => [
      { x: 0, y: i * 2 * h, w: W, h: h - 6, look: "both", strokes: move(fit(s, scale).strokes, 0, i * 2 * h - 3), width: 14.4 * scale },
      { x: 0, y: (i * 2 + 1) * h - 4, w: W, h: h - 6, look: "empty", strokes: [], width: 0 },
    ]);
    return { size: [W, H], model: { strokes: [], width: 0, signs: [] }, boxes };
  }

  function draw(doc, strokes, rows) {
    const node = (tag, attrs, ...kids) => {
      const n = doc.createElementNS("http://www.w3.org/2000/svg", tag);
      for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, String(v));
      n.append(...kids);
      return n;
    };
    const f = (v) => +v.toFixed(1);
    const ink = (points, colour, width, dash) => node("path", {
      d: `M ${points.map((p) => `${f(p[0])} ${f(p[1])}`).join(" L ")} l 0.1 0`, fill: "none", stroke: colour, "stroke-width": f(width),
      "stroke-linecap": "round", "stroke-linejoin": "round", ...(dash ? { "stroke-dasharray": dash } : {}) });
    const p = rows ? planRows(rows) : plan(strokes);
    const out = node("svg", { viewBox: `0 0 ${p.size[0]} ${p.size[1]}`, "aria-hidden": "true" });
    for (const s of p.model.strokes) out.append(ink(s, "#d9d9d9", p.model.width));
    for (const s of p.model.strokes) out.append(ink(s, "#222", 3, "1 9"));
    for (const { n, dot, tip, turn } of p.model.signs) {
      if (turn !== null) {
        const wing = (t) => [tip[0] - 15 * Math.cos(turn + t), tip[1] - 15 * Math.sin(turn + t)];
        out.append(ink([wing(0.6), tip, wing(-0.6)], "#222", 4));
      }
      const label = node("text", { x: f(dot[0]), y: f(dot[1] + 6), fill: "#fff", "text-anchor": "middle", "font-size": 17, "font-weight": 700 });
      label.textContent = String(n);
      out.append(node("circle", { cx: f(dot[0]), cy: f(dot[1]), r: 13, fill: "#237032" }), label);
    }
    for (const b of p.boxes) {
      out.append(node("rect", { x: f(b.x) + 1, y: f(b.y) + 1, width: f(b.w) - 2, height: b.h - 2, rx: 10, fill: "none", stroke: "#bbb", "stroke-width": 1.5 }));
      if (b.look !== "dots") for (const s of b.strokes) out.append(ink(s, "#d9d9d9", b.width));
      if (b.look === "dots" || b.look === "both") for (const s of b.strokes) out.append(ink(s, "#777", b.look === "both" ? 1.6 : 3, b.look === "both" ? "0.1 4" : "0.1 8"));
    }
    return out;
  }

  const api = { plan, planRows, draw };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.TraceSheet = api;
})(typeof window !== "undefined" ? window : undefined);
