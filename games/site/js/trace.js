// Magic pencil: trace a pale letter with a finger or mouse, and it lights up on the alphabet shelf. The drawing
// lives only on this page: it is never saved, sent or kept after the next letter.
(function (root) {
  "use strict";
  const L = root.TraceLogic;
  const { el, say, starsText } = root.GamesUI;
  const SETS = L.alphabets(root.AmuseData["trace-words"], root.AmuseData["language-letters"]);
  const [W, H, STEP, PARTY_EVERY] = [600, 440, 10, 5];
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
  let dots = [];
  let tracer = null;
  let strokes = [];
  let stroke = null;
  let hidden = false;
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

  function letterShape(colour) {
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
    for (let y = STEP / 2; y < H; y += STEP) for (let x = STEP / 2; x < W; x += STEP) if (data[(y * W + x) * 4 + 3] > 128) out.push([x, y]);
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
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.lineWidth = level === "Intermediate" ? 18 : 26;
    ctx.strokeStyle = PENCILS[at % PENCILS.length];
    for (const s of strokes) {
      ctx.beginPath();
      ctx.moveTo(s[0][0], s[0][1]);
      ctx.lineTo(s[0][0] + 0.1, s[0][1]); // a line of no length isn't drawn, and a tap should leave a dot
      for (const p of s.slice(1)) ctx.lineTo(p[0], p[1]);
      ctx.stroke();
    }
  }

  function showTally() {
    tally.textContent = `Letters lit: ${lit[set.key].size} of ${set.letters.length}`;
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
    at = i;
    strokes = [];
    stroke = null;
    done = false;
    hidden = false;
    glyph = fit(set.letters[at].letter);
    dots = findDots();
    tracer = L.tracer(dots, STEP, L.LEVELS[level]);
    fill.style.width = "0%";
    rub.hidden = false;
    peek.hidden = !L.LEVELS[level].memory;
    next.textContent = "Skip ▶";
    pad.setAttribute("aria-label", `The ${set.key === "123" ? "number" : "letter"} ${set.letters[at].letter}, to trace`);
    line.textContent = L.LEVELS[level].memory ? "Look carefully… it hides when you start to draw! 🙈" : "Draw over the pale letter with your finger. ✍️";
    draw();
    showTally();
  }

  function finish(look) {
    done = true;
    hidden = false;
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
    next.textContent = "Next ▶";
    say(line, `${starsText(look.stars)} ${set.letters[at].say}${/[.!]$/.test(set.letters[at].say) ? "" : "."}${all ? " You lit the whole shelf! 🏆" : ""}`);
  }

  const point = (e) => {
    const box = pad.getBoundingClientRect();
    return [((e.clientX - box.left) / box.width) * W, ((e.clientY - box.top) / box.height) * H];
  };
  pad.addEventListener("pointerdown", (e) => {
    if (!e.isPrimary || done) return;
    e.preventDefault();
    if (e.isTrusted) pad.setPointerCapture(e.pointerId); // keep drawing if the finger slips off the edge
    if (L.LEVELS[level].memory) hidden = true;
    const p = point(e);
    stroke = [p];
    strokes.push(stroke);
    tracer.add(p, p);
    draw();
  });
  pad.addEventListener("pointermove", (e) => {
    if (!stroke || !e.isPrimary) return;
    const p = point(e);
    const last = stroke[stroke.length - 1];
    if (Math.hypot(p[0] - last[0], p[1] - last[1]) < 4) return;
    tracer.add(last, p);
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
      else line.textContent = look.full > 0.6 ? "Nearly there! Fill in the rest. 🌟" : "Lovely! Keep going. ✍️";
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
    shelf.replaceChildren(...s.letters.map((r, i) => button(r.letter, () => start(i), "trace-tile")));
    start(0);
  }

  stage.replaceChildren(
    el("div", { className: "row-buttons", role: "group", "aria-label": "What to write" }, ...setButtons),
    el("div", { className: "row-buttons", role: "group", "aria-label": "Level" }, ...levelButtons),
    pad, bar, line, el("div", { className: "row-buttons trace-buttons" }, rub, peek, next), tally, shelf);
  mark(levelButtons, level);
  pickSet(set);
  // Read-only hooks for the browser tests.
  root.TraceGame = { dots: () => dots.map((d) => d.slice()), size: [W, H], at: () => at, set: () => set.key, lit: () => [...lit[set.key].keys()], traced: () => traced, hidden: () => hidden };
})(typeof window !== "undefined" ? window : undefined);
