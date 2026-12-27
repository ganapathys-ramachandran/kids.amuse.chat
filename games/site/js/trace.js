// Magic pencil: trace a pale letter with a finger or mouse, and it lights up on the alphabet shelf. The drawing
// lives only on this page: it is never saved, sent or kept after the next letter.
(function (root) {
  "use strict";
  const L = root.TraceLogic;
  const { el, say, starsText } = root.GamesUI;
  const SETS = L.alphabets(root.AmuseData["trace-words"], root.AmuseData["language-letters"], root.AmuseData["trace-spell"]);
  // Letters we can teach stroke by stroke. We draw these ourselves, so the guide fits on every device; the rest come
  // from the device's own font.
  const STROKES = new Map(root.AmuseData["trace-strokes"].map((r) => [r.letter, L.readStrokes(r.strokes)]));
  const [W, H, PARTY_EVERY] = [600, 440, 5];
  const PENCILS = ["#e03131", "#f76707", "#2f9e44", "#1c7ed6", "#7048e8", "#e64980"];

  const stage = document.getElementById("game");
  const tally = el("p", { className: "tally", "aria-live": "polite" });
  const pad = el("canvas", { className: "trace-pad", width: W, height: H, role: "img" });
  const ctx = pad.getContext("2d", { willReadFrequently: true });
  const fill = el("i");
  const bar = el("div", { className: "trace-bar", "aria-hidden": "true" }, fill);
  const line = el("p", { className: "bot-line", "aria-live": "polite" });
  const shelf = el("div", { className: "trace-shelf", role: "group", "aria-label": "Pick a letter" });
  const button = (text, go, className) => {
    const b = el("button", { type: "button", className: className || "btn ghost small", textContent: text });
    b.addEventListener("click", go);
    return b;
  };
  const rub = button("🧽 Rub out", () => start(at));
  const peek = button("👀 Peek", () => { hidden = false; draw(); });
  const show = button("▶ Show me", () => demo());
  const next = button("Skip ▶", () => start(after()), "btn small");
  const setButtons = SETS.map((s) => {
    const b = button(s.label, () => pickSet(s));
    b.lang = s.lang;
    return b;
  });
  const levelButtons = Object.keys(L.LEVELS).map((name) => button(name, () => pickLevel(name)));

  const lit = Object.fromEntries(SETS.map((s) => [s.key, new Map()])); // alphabet -> letter number -> best stars
  let set = SETS[0];
  let level = "Beginner";
  let at = 0;
  let glyph = null; // { size, x, y }: where the letter sits on the pad
  let shape = null; // { scale, strokes }: the letter's strokes on the pad, when we know them
  let small = 1; // whole words are smaller, so the pencil and its slack shrink too
  let step = 10;
  let guide = null;
  let showing = 0; // the running "Show me", if any
  let dots = [];
  let tracer = null;
  let strokes = [];
  let stroke = null;
  let hidden = false;
  let lost = false; // did this stroke start somewhere else than the green dot?
  let done = false;
  let traced = 0;

  const font = (size) => `${size}px ui-rounded, "SF Pro Rounded", "Nunito", "Segoe UI", system-ui, sans-serif`;

  // Make any letter, in any script, as big as the pad allows, and put it in the middle.
  function fit(text) {
    ctx.textAlign = "left";
    ctx.textBaseline = "alphabetic";
    ctx.font = font(200);
    const m = ctx.measureText(text);
    const [w, h] = [m.actualBoundingBoxLeft + m.actualBoundingBoxRight, m.actualBoundingBoxAscent + m.actualBoundingBoxDescent];
    const size = Math.min(420, 200 * Math.min((W - 130) / (w || 1), (H - 110) / (h || 1)));
    const k = size / 200;
    return {
      size,
      x: W / 2 - (w * k) / 2 + m.actualBoundingBoxLeft * k,
      y: H / 2 - (h * k) / 2 + m.actualBoundingBoxAscent * k,
    };
  }

  function ink(points, colour, width) {
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.lineWidth = width;
    ctx.strokeStyle = colour;
    ctx.beginPath();
    ctx.moveTo(points[0][0], points[0][1]);
    ctx.lineTo(points[0][0] + 0.1, points[0][1]); // a line of no length isn't drawn, and a tap should leave a dot
    for (const p of points.slice(1)) ctx.lineTo(p[0], p[1]);
    ctx.stroke();
  }

  function letterShape(colour) {
    if (shape) {
      for (const s of shape.strokes) ink(s, colour, 46 * small);
      return;
    }
    ctx.font = font(glyph.size);
    ctx.fillStyle = colour;
    ctx.fillText(set.letters[at].letter, glyph.x, glyph.y);
  }

  // The points inside the letter, read once from a clean pad.
  function findDots() {
    ctx.clearRect(0, 0, W, H);
    letterShape("#000");
    const data = ctx.getImageData(0, 0, W, H).data;
    const out = [];
    for (let y = step / 2; y < H; y += step) for (let x = step / 2; x < W; x += step) if (data[(y * W + x) * 4 + 3] > 128) out.push([x, y]);
    return out;
  }

  function draw() {
    ctx.clearRect(0, 0, W, H);
    ctx.setLineDash([14, 12]);
    ctx.lineWidth = 3;
    ctx.strokeStyle = "#efdcbc";
    ctx.strokeRect(24, 24, W - 48, H - 48);
    ctx.setLineDash([]);
    if (!hidden) letterShape(done ? "#ffe066" : "#d5cec3");
    const width = (level === "Intermediate" ? 18 : 26) * small;
    for (const s of strokes) ink(s, PENCILS[at % PENCILS.length], width);
    if (guide && !hidden && !done && !showing) drawGuide();
  }

  // The next stroke: a dashed line to follow, an arrow, and a numbered green dot where the pencil goes.
  function drawGuide() {
    const path = guide.path();
    if (!path) return;
    const left = path.slice(guide.from());
    const r = Math.max(13, 19 * small);
    if (left.length > 1) {
      ctx.setLineDash([2, 11]);
      ink(left, "#2b2622", 4);
      ctx.setLineDash([]);
      let n = left.findIndex((p) => Math.hypot(p[0] - left[0][0], p[1] - left[0][1]) > r + 28);
      if (n < 1) n = left.length - 1;
      const [a, b] = [left[n - 1], left[n]];
      const turn = Math.atan2(b[1] - a[1], b[0] - a[0]);
      const wing = (t) => [b[0] - 21 * Math.cos(turn + t), b[1] - 21 * Math.sin(turn + t)];
      ink([wing(0.6), b, wing(-0.6)], "#2b2622", 6);
    }
    ctx.fillStyle = "#237032";
    ctx.beginPath();
    ctx.arc(left[0][0], left[0][1], r, 0, 2 * Math.PI);
    ctx.fill();
    ctx.fillStyle = "#fff";
    ctx.font = `bold ${Math.round(r * 1.3)}px system-ui, sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(String(guide.stroke() + 1), left[0][0], left[0][1] + 1);
  }

  // "Show me": a pencil writes the whole thing once, in order. Any touch stops it.
  function demo() {
    if (!shape) return;
    start(at);
    const speed = 420; // pad units a second
    const rest = 0.35; // seconds between strokes
    let began = null;
    line.textContent = "Watch the pencil… 👀";
    const frame = (now) => {
      if (began === null) began = now;
      let go = ((now - began) / 1000) * speed;
      showing = root.requestAnimationFrame(frame);
      draw();
      let tip = null;
      for (const s of shape.strokes) {
        const part = [s[0]];
        for (let i = 1; i < s.length && go > 0; i++) {
          const long = Math.hypot(s[i][0] - s[i - 1][0], s[i][1] - s[i - 1][1]);
          const t = Math.min(1, go / (long || 1));
          part.push([s[i - 1][0] + (s[i][0] - s[i - 1][0]) * t, s[i - 1][1] + (s[i][1] - s[i - 1][1]) * t]);
          go -= long;
        }
        ink(part, "#237032", 18 * small);
        tip = part[part.length - 1];
        if (go <= 0) break;
        go -= rest * speed;
        if (go <= 0) break;
      }
      const along = (from, to) => [from, to].map((d) => [tip[0] + d, tip[1] - d]); // our own pencil: emoji ones point different ways
      ink(along(12, 46), "#f59f00", 16);
      ink(along(46, 52), "#e64980", 16);
      ink(along(1, 8), "#2b2622", 7);
      if (go > 0) {
        stopDemo();
        line.textContent = "Your turn! Start at the green dot. 🟢";
        draw();
      }
    };
    showing = root.requestAnimationFrame(frame);
  }
  function stopDemo() {
    if (showing) root.cancelAnimationFrame(showing);
    showing = 0;
  }

  function showTally() {
    tally.textContent = `${set.words ? "Words" : "Letters"} lit: ${lit[set.key].size} of ${set.letters.length}`;
    const tiles = [...shelf.children];
    tiles.forEach((b, i) => {
      const stars = lit[set.key].get(i);
      b.className = `trace-tile${stars ? " lit" : ""}`;
      b.setAttribute("aria-label", `${set.letters[i].letter}${stars ? `, lit with ${stars} ${stars === 1 ? "star" : "stars"}` : ""}`);
      b.setAttribute("aria-pressed", String(i === at));
    });
  }

  // The next letter that isn't lit yet, or simply the next one when they all are.
  function after() {
    const n = set.letters.length;
    for (let k = 1; k < n; k++) if (!lit[set.key].has((at + k) % n)) return (at + k) % n;
    return (at + 1) % n;
  }

  function start(i) {
    stopDemo();
    at = i;
    strokes = [];
    stroke = null;
    done = false;
    hidden = false;
    const rules = L.LEVELS[level];
    const known = L.strokesOf(set.letters[at].letter, STROKES);
    shape = known && L.fitStrokes(known, W, H, 62, 3.2);
    small = shape && set.words ? Math.min(1, Math.max(0.5, shape.scale / 3.2)) : 1;
    step = set.words ? 6 : 10;
    glyph = shape ? null : fit(set.letters[at].letter);
    dots = findDots();
    tracer = L.tracer(dots, step, { ...rules, reach: rules.reach * small, slack: rules.slack * small, gap: Math.max(step * 1.5, rules.gap * small) });
    guide = shape && L.follower(shape.strokes, 34 * small);
    show.hidden = !shape;
    fill.style.width = "0%";
    rub.hidden = false;
    peek.hidden = !L.LEVELS[level].memory;
    next.textContent = "Skip ▶";
    pad.setAttribute("aria-label", `The ${set.words ? "word" : set.key === "123" ? "number" : "letter"} ${set.letters[at].letter}, to trace`);
    line.textContent = L.LEVELS[level].memory ? "Look carefully… it hides when you start to draw! 🙈" : shape ? "Start at the green dot and follow the arrow. 🟢" : "Draw over the pale letter with your finger. ✍️";
    draw();
    showTally();
  }

  function finish(look) {
    done = true;
    hidden = false;
    const order = guide && guide.inOrder() ? " Right order, too! ✨" : "";
    traced += 1;
    const was = lit[set.key].size;
    lit[set.key].set(at, Math.max(look.stars, lit[set.key].get(at) || 0));
    const now = lit[set.key].size;
    const all = now === set.letters.length && now > was;
    if (all || (now > was && now % PARTY_EVERY === 0)) root.GamesUI.celebrate();
    else root.GamesUI.celebrate({ small: true });
    draw();
    showTally();
    rub.hidden = true;
    peek.hidden = true;
    show.hidden = true;
    next.textContent = "Next ▶";
    say(line, `${starsText(look.stars)} ${set.letters[at].say}${/[.!]$/.test(set.letters[at].say) ? "" : "."}${order}${all ? " You lit the whole shelf! 🏆" : ""}`);
  }

  const point = (e) => {
    const box = pad.getBoundingClientRect();
    return [((e.clientX - box.left) / box.width) * W, ((e.clientY - box.top) / box.height) * H];
  };
  pad.addEventListener("pointerdown", (e) => {
    if (!e.isPrimary || done) return;
    e.preventDefault();
    if (e.isTrusted) pad.setPointerCapture(e.pointerId); // keep drawing if the finger slips off the edge
    if (showing) {
      stopDemo();
      line.textContent = "Your turn! Start at the green dot. 🟢";
    }
    if (L.LEVELS[level].memory) hidden = true;
    const p = point(e);
    stroke = [p];
    strokes.push(stroke);
    lost = Boolean(guide) && !guide.starts(p);
    tracer.add(p, p);
    if (guide) guide.add(p, p);
    draw();
  });
  pad.addEventListener("pointermove", (e) => {
    if (!stroke || !e.isPrimary) return;
    const p = point(e);
    const last = stroke[stroke.length - 1];
    if (Math.hypot(p[0] - last[0], p[1] - last[1]) < 4) return;
    tracer.add(last, p);
    if (guide) guide.add(last, p);
    stroke.push(p);
    fill.style.width = `${Math.round(Math.min(0.95, tracer.full()) * 100)}%`;
    draw();
  });
  for (const end of ["pointerup", "pointercancel"]) {
    pad.addEventListener(end, () => {
      if (!stroke) return;
      stroke = null;
      const look = tracer.look();
      fill.style.width = `${Math.round((look.done ? 1 : Math.min(0.95, look.full)) * 100)}%`;
      if (look.done) finish(look);
      else if (look.scribble) say(line, "What a lovely scribble! 🌀 Now rub it out and follow the letter.");
      else if (look.missing) say(line, "So close! A little bit is still waiting. Can you spot it? 🔍");
      else if (lost && !hidden) line.textContent = "That works too! The green dot shows where many people start. 🟢";
      else line.textContent = look.full > 0.6 ? "Nearly there! Fill in the rest. 🌟" : "Lovely! Keep going. ✍️";
      draw();
    });
  }

  function mark(buttons, chosen) {
    for (const b of buttons) {
      const on = b.textContent === chosen;
      b.className = `btn small${on ? "" : " ghost"}`;
      b.setAttribute("aria-pressed", String(on));
    }
  }
  function pickLevel(name) {
    level = name;
    mark(levelButtons, name);
    start(at);
  }
  function pickSet(s) {
    set = s;
    mark(setButtons, s.label);
    shelf.lang = s.lang;
    shelf.className = `trace-shelf${s.words ? " words" : ""}`;
    shelf.setAttribute("aria-label", s.words ? "Pick a word" : "Pick a letter");
    shelf.replaceChildren(...s.letters.map((r, i) => button(s.words ? `${r.picture} ${r.letter}` : r.letter, () => start(i), "trace-tile")));
    start(0);
  }

  stage.replaceChildren(
    el("div", { className: "row-buttons", role: "group", "aria-label": "What to write" }, ...setButtons),
    el("div", { className: "row-buttons", role: "group", "aria-label": "Level" }, ...levelButtons),
    pad, bar, line, el("div", { className: "row-buttons trace-buttons" }, show, rub, peek, next), tally, shelf);
  mark(levelButtons, level);
  pickSet(set);
  // Read-only hooks for the browser tests.
  root.TraceGame = { dots: () => dots.map((d) => d.slice()), size: [W, H], at: () => at, set: () => set.key, lit: () => [...lit[set.key].keys()], traced: () => traced, hidden: () => hidden, strokes: () => (shape ? shape.strokes.map((s) => s.map((p) => p.slice())) : null), stroke: () => (guide ? guide.stroke() : -1), showing: () => showing !== 0 };
})(typeof window !== "undefined" ? window : undefined);
