// Draw pad: draw with a finger or mouse. Pick a colour and a brush, or stamp stickers. 🪞 Mirror draws on
// both sides at once; ✳️ Kaleidoscope draws 8 ways around the middle. ✨ Magic pattern makes one for you.
// 🎲 Idea says what you could draw (js/ideas.js). 🎬 Watch it again draws the whole picture once more, from the first line.
// ✏️ Draw with me shows a drawing one simple shape at a time (js/draw-steps.js), as faint lines over the paper to draw on.
// 🎨 Fill pours a colour into the shape you tap.
// ↩️ Undo, 🧹 Clear, 💾 Save picture (a PNG, saved on this device). Nothing else is kept.
(function (root) {
  "use strict";
  const A = root.ArtLogic;
  const doc = root.document;
  const el = (tag, props, ...kids) => {
    const n = doc.createElement(tag);
    for (const [k, v] of Object.entries(props || {})) {
      if (k.startsWith("aria-") || k.startsWith("data-") || k === "role") n.setAttribute(k, v);
      else n[k] = v;
    }
    n.append(...kids);
    return n;
  };
  const NAMES = ["Black", "Red", "Orange", "Yellow", "Green", "Blue", "Purple", "Pink", "Brown", "Eraser"];
  const MODE_LABELS = { plain: "✏️ Plain", mirror: "🪞 Mirror", kaleido: "✳️ Kaleidoscope" };
  const SIZE_LABELS = { small: "• Thin", medium: "● Medium", large: "⬤ Thick" };

  const stage = doc.getElementById("art");
  const canvas = el("canvas", { className: "pad", role: "img", "aria-label": "Your drawing" });
  const ctx = canvas.getContext("2d");
  const middle = el("div", { className: "middle", hidden: true, "aria-hidden": "true" }); // where the mirror is: lies over the paper, never in the picture
  const line = el("p", { className: "art-line", "aria-live": "polite" });
  let colour = A.COLOURS[5];
  let size = "medium";
  let mode = "plain";
  let sticker = "";
  let filling = false;
  let undo = [];
  let strokes = 0;
  let W = 0;
  let H = 0;
  const lasts = new Map(); // where each finger was: two of them draw two lines
  // For 🎬: the picture is `base` (a white page, or how it looked at the start of `steps`) with `steps` drawn on top.
  const RAINBOW = "rainbow";
  const MANY = 20000; // steps kept; a longer drawing is watched from later on
  let base = null;
  let steps = [];
  let far = 0; // how long the rainbow line is so far
  let playing = null;

  const swatches = A.COLOURS.map((c, k) => {
    const b = el("button", { type: "button", className: "swatch" + (k === A.COLOURS.length - 1 ? " eraser" : ""), "aria-label": NAMES[k] });
    b.style.setProperty("--c", c);
    if (k === A.COLOURS.length - 1) b.textContent = "🧽";
    b.addEventListener("click", () => {
      colour = c;
      sticker = "";
      sync();
      line.textContent = k === A.COLOURS.length - 1 ? (filling ? "White! Tap a shape to empty it." : "Eraser: draw over a line to rub it out.") : `${NAMES[k]}! ${filling ? "Tap a shape to fill it." : "Draw away."}`;
    });
    return b;
  });
  const rainbow = el("button", { type: "button", className: "swatch rainbow", "aria-label": "Rainbow" });
  rainbow.addEventListener("click", () => {
    colour = RAINBOW;
    sticker = "";
    sync();
    line.textContent = filling ? "🌈 Rainbow! Every shape gets another colour." : "🌈 Rainbow! The colour changes as you draw.";
  });
  const sizes = Object.keys(A.SIZES).map((k) => {
    const b = el("button", { type: "button", className: "btn ghost small", "aria-label": SIZE_LABELS[k].slice(2) }, SIZE_LABELS[k].slice(0, 2), el("span", { className: "word", textContent: SIZE_LABELS[k].slice(2) }));
    b.addEventListener("click", () => {
      size = k;
      filling = false;
      sticker = "";
      sync();
    });
    return [k, b];
  });
  const fill = el("button", { type: "button", className: "btn ghost small", textContent: "🎨 Fill" });
  fill.addEventListener("click", () => {
    filling = !filling;
    sticker = "";
    sync();
    line.textContent = filling ? "🎨 Tap inside a shape to fill it with your colour." : "Back to drawing.";
  });
  const modes = Object.keys(A.MODES).map((k) => {
    const b = el("button", { type: "button", className: "btn ghost small", textContent: MODE_LABELS[k] });
    b.addEventListener("click", () => {
      mode = k;
      sync();
      line.textContent = k === "mirror" ? "Draw half a butterfly beside the dotted line, and look at the other side!"
        : k === "kaleido" ? "Every line is drawn 8 ways. Try little squiggles!" : "Plain drawing.";
    });
    return [k, b];
  });
  const stickers = A.STICKERS.map((s) => {
    const b = el("button", { type: "button", className: "sticker", textContent: s, "aria-label": `Sticker ${s}` });
    b.addEventListener("click", () => {
      sticker = sticker === s ? "" : s;
      filling = false;
      sync();
      line.textContent = sticker ? `Tap the picture to stick a ${s}.` : "Back to drawing.";
    });
    return [s, b];
  });
  const nextIdea = root.ArtIdeas.dealer(root.ArtIdeas.IDEAS, Math.random);
  const idea = el("button", { type: "button", className: "btn small", textContent: "🎲 Idea" });
  idea.addEventListener("click", () => (lesson ? nextStep() : (line.textContent = nextIdea())));

  // ✏️ Draw with me. The faint lines lie over the paper, like `middle`: never in the picture, never in the way of a finger.
  const SVG = "http://www.w3.org/2000/svg";
  const svg = (tag, attrs) => {
    const n = doc.createElementNS(SVG, tag);
    for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
    return n;
  };
  const guide = svg("svg", { class: "with-me", viewBox: "0 0 100 80", "aria-hidden": "true" });
  let lesson = null; // { drawing, step }
  const lessons = root.ArtSteps.DRAWINGS.map((d) => {
    const b = el("button", { type: "button", className: "sketch", textContent: d.emoji, "aria-label": `Draw ${d.name}` });
    b.addEventListener("click", () => (lesson && lesson.drawing === d ? endLesson("Lines away! Carry on by yourself.") : startLesson(d)));
    return [d, b];
  });

  function startLesson(drawing) {
    if (strokes && steps.length) freshPage(); // ↩️ brings the old picture back
    else finish();
    lesson = { drawing, step: -1 };
    mode = "plain";
    sticker = "";
    filling = false;
    if (colour === "#ffffff") colour = A.COLOURS[5];
    nextStep();
    const calm = root.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const beside = canvas.offsetTop < top.offsetTop; // a wide screen: the paper stands beside its buttons
    (beside ? canvas : top).scrollIntoView({ block: beside ? "center" : "start", behavior: calm ? "auto" : "smooth" });
  }

  function nextStep() {
    const { drawing } = lesson;
    lesson.step += 1;
    const now = drawing.steps[lesson.step];
    if (!now) return endLesson(`🎉 You drew ${drawing.name}! Now colour it in, your way.`);
    guide.replaceChildren(...drawing.steps.slice(0, lesson.step + 1).map((s, k) => svg("path", { d: s.d, class: k === lesson.step ? "now" : "" })));
    sync();
    line.textContent = `${lesson.step + 1} of ${drawing.steps.length}: ${now.say}`;
  }

  function endLesson(words) {
    lesson = null;
    guide.replaceChildren();
    sync();
    line.textContent = words;
  }
  const magic = el("button", { type: "button", className: "btn small", textContent: "✨ Magic pattern" });
  const undoBtn = el("button", { type: "button", className: "btn ghost small", textContent: "↩️ Undo" });
  const clear = el("button", { type: "button", className: "btn ghost small", textContent: "🧹 Clear" });
  const watch = el("button", { type: "button", className: "btn small", textContent: "🎬 Watch it again" });
  const save = el("button", { type: "button", className: "btn small", textContent: "💾 Save picture" });

  function sync() {
    swatches.forEach((b, k) => b.setAttribute("aria-pressed", String(!sticker && A.COLOURS[k] === colour)));
    rainbow.setAttribute("aria-pressed", String(!sticker && colour === RAINBOW));
    for (const [k, b] of sizes) {
      b.className = "btn small" + (k === size && !filling ? "" : " ghost");
      b.setAttribute("aria-pressed", String(k === size && !filling));
    }
    fill.className = "btn small" + (filling ? "" : " ghost");
    fill.setAttribute("aria-pressed", String(filling));
    for (const [k, b] of modes) {
      b.className = "btn small" + (k === mode ? "" : " ghost");
      b.setAttribute("aria-pressed", String(k === mode));
    }
    for (const [d, b] of lessons) b.setAttribute("aria-pressed", String(Boolean(lesson) && lesson.drawing === d));
    idea.textContent = lesson ? "Next ▶" : "🎲 Idea";
    middle.hidden = mode === "plain";
    middle.classList.toggle("cross", mode === "kaleido");
    lay();
    for (const [s, b] of stickers) b.setAttribute("aria-pressed", String(s === sticker));
    undoBtn.disabled = !undo.length;
    watch.disabled = !steps.length;
    watch.textContent = playing ? "⏹️ Stop" : "🎬 Watch it again";
  }

  function lay() {
    for (const [side, to] of [["left", "offsetLeft"], ["top", "offsetTop"], ["width", "offsetWidth"], ["height", "offsetHeight"]]) middle.style[side] = guide.style[side] = `${canvas[to]}px`;
  }

  // Once, at the start. After that the page may only scale the pad (styles.css keeps its shape), so turning a
  // tablet round never squashes or loses a drawing.
  function fit() {
    const wide = root.matchMedia("(min-width: 56rem), (min-width: 35rem) and (max-height: 28rem)").matches; // the pad sits beside its buttons
    W = Math.round(Math.min(wide ? 720 : 560, Math.max(260, stage.clientWidth || 320)));
    // On a short phone the paper is a little lower, so the stickers and ↩️ Undo are on the screen with it.
    const room = root.innerHeight - 385;
    H = Math.round(wide ? W * 0.8 : Math.min(W * 0.8, Math.max(W * 0.6, room)));
    const dpr = Math.min(2, root.devicePixelRatio || 1);
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    canvas.style.width = `${W}px`;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    blank();
  }

  function blank() {
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, W, H);
  }

  // Before every change: keep the picture for ↩️, and how far its steps had got.
  function remember() {
    finish();
    const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
    undo.push({ img, base, steps, count: steps.length });
    if (undo.length > 15) undo.shift();
    if (steps.length > MANY) {
      base = img;
      steps = [];
    }
  }

  function point(e) {
    const r = canvas.getBoundingClientRect();
    return [((e.clientX - r.left) / r.width) * W, ((e.clientY - r.top) / r.height) * H];
  }

  // Every mark on the page is a step, so 🎬 can make it again.
  function mark(step) {
    steps.push(step);
    draw(step);
  }

  const draw = (step) => (step.to ? drawLine(step) : step.fill ? drawFill(step) : drawSticker(step));

  /** Pours `fill` in at every copy of the tap, so 🪞 and ✳️ fill their twins too. */
  function drawFill({ fill: [r, g, b], at: [x, y], mode }) {
    const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const all = A.mirrorPoints(x, y, W, H, mode).map(([px, py]) => A.floodFill(img.data, img.width, img.height, (px / W) * img.width, (py / H) * img.height, [r, g, b]));
    ctx.putImageData(img, 0, 0);
    return all.reduce((sum, f) => ({ painted: sum.painted + f.painted, sides: Math.max(sum.sides, f.sides) }), { painted: 0, sides: 0 });
  }

  const rgbOf = (css) => { // "#1c7ed6" or "hsl(…)" as three numbers: the browser knows how
    const one = el("canvas", { width: 1, height: 1 }).getContext("2d");
    one.fillStyle = css;
    one.fillRect(0, 0, 1, 1);
    return [...one.getImageData(0, 0, 1, 1).data.slice(0, 3)];
  };

  function pour(at) {
    if (colour === RAINBOW) far += 90; // another colour every time
    const step = { fill: rgbOf(colour === RAINBOW ? A.rainbowAt(far) : colour), at, mode };
    steps.push(step);
    const { painted, sides } = drawFill(step);
    if (!painted) {
      steps.pop();
      undo.pop();
      line.textContent = "That has this colour already. Pick another one!";
    } else line.textContent = sides > 2 ? "All the background! Is there a gap? ↩️ Undo, and close it." : "🎨 Filled! Tap another shape.";
  }

  function drawSticker({ sticker, at: [x, y], size, mode }) {
    ctx.font = `${A.SIZES[size] * 3 + 18}px system-ui, sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    for (const [px, py] of A.mirrorPoints(x, y, W, H, mode)) ctx.fillText(sticker, px, py);
  }

  function segment(from, to) {
    if (colour === RAINBOW) far += Math.hypot(to[0] - from[0], to[1] - from[1]);
    mark({ from, to, size, mode, colour: colour === RAINBOW ? A.rainbowAt(far) : colour });
  }

  function drawLine({ from, to, colour, size, mode }) {
    const a = A.mirrorPoints(from[0], from[1], W, H, mode);
    const b = A.mirrorPoints(to[0], to[1], W, H, mode);
    ctx.strokeStyle = colour;
    ctx.lineWidth = A.SIZES[size] * (colour === "#ffffff" ? 2 : 1);
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.beginPath();
    a.forEach((p, k) => {
      ctx.moveTo(p[0], p[1]);
      ctx.lineTo(b[k][0], b[k][1]);
    });
    ctx.stroke();
  }

  canvas.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    remember();
    strokes += 1;
    const p = point(e);
    if (filling) {
      pour(p);
      sync();
      return;
    }
    if (sticker) {
      mark({ sticker, at: p, size, mode });
      sync();
      return;
    }
    lasts.set(e.pointerId, p);
    segment(p, [p[0] + 0.01, p[1]]);
    sync();
    if (canvas.setPointerCapture) {
      try {
        canvas.setPointerCapture(e.pointerId);
      } catch (err) {
        /* not supported: drawing still works */
      }
    }
  });
  canvas.addEventListener("pointermove", (e) => {
    let last = lasts.get(e.pointerId);
    if (!last) return;
    // A slow tablet tells us only now and then, but remembers the places in between: with them, a curve stays round.
    const between = e.getCoalescedEvents ? e.getCoalescedEvents().map(point) : [];
    const end = point(e);
    for (const p of between) {
      if (Math.hypot(p[0] - last[0], p[1] - last[1]) < 6 || Math.hypot(p[0] - end[0], p[1] - end[1]) < 6) continue;
      segment(last, p);
      last = p;
    }
    segment(last, end);
    lasts.set(e.pointerId, end);
  });
  for (const ev of ["pointerup", "pointercancel"]) canvas.addEventListener(ev, (e) => lasts.delete(e.pointerId));

  // A random kaleidoscope pattern: loops and dots in a few colours, drawn 8 ways.
  function magicPattern() {
    remember();
    strokes += 1;
    const keep = { mode, colour, size };
    mode = "kaleido";
    const cx = W / 2;
    const cy = H / 2;
    const palette = [1, 2, 3, 4, 5, 6, 7].map((k) => A.COLOURS[k]).sort(() => Math.random() - 0.5).slice(0, 3);
    for (let k = 0; k < 7; k++) {
      colour = palette[k % palette.length];
      size = ["small", "medium", "large"][k % 3];
      const r0 = 10 + Math.random() * Math.min(W, H) * 0.42;
      let prev = null;
      for (let t = 0; t <= 1.0001; t += 0.05) {
        const ang = t * Math.PI * 0.5;
        const r = r0 * (0.6 + 0.4 * Math.sin(t * Math.PI * (2 + k)));
        const p = [cx + r * Math.cos(ang), cy + r * Math.sin(ang)];
        if (prev) segment(prev, p);
        prev = p;
      }
    }
    ({ mode, colour, size } = keep);
    sync();
    line.textContent = "✨ Ta-da! Add your own lines, or tap ✨ again.";
  }

  function replay() {
    const plan = A.replayPlan(steps);
    const done = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const began = root.performance.now();
    let n = 0;
    lasts.clear();
    if (base) ctx.putImageData(base, 0, 0);
    else blank();
    const frame = () => {
      const t = root.performance.now() - began;
      for (const to = plan.upTo(t); n < to; n++) draw(steps[n]);
      if (t >= plan.ms) {
        finish();
        line.textContent = "🎬 The end! Made by you.";
      } else playing.id = root.setTimeout(frame, 16);
    };
    playing = { done, id: root.setTimeout(frame, 16) };
    sync();
    line.textContent = "🎬 Here comes your picture, from the very first line…";
  }

  // Stops 🎬 (at the end, or because the child taps something) and puts the whole picture back.
  function finish() {
    if (!playing) return;
    root.clearTimeout(playing.id);
    ctx.putImageData(playing.done, 0, 0);
    playing = null;
    line.textContent = "";
    sync();
  }

  magic.addEventListener("click", magicPattern);
  watch.addEventListener("click", () => (playing ? finish() : replay()));
  undoBtn.addEventListener("click", () => {
    finish();
    const was = undo.pop();
    if (was) {
      ctx.putImageData(was.img, 0, 0);
      ({ base, steps } = was);
      steps.length = was.count;
    }
    sync();
  });
  function freshPage() {
    remember();
    blank();
    base = null;
    steps = [];
    sync();
  }
  clear.addEventListener("click", () => {
    freshPage();
    line.textContent = "A fresh page. 🖍️";
  });
  save.addEventListener("click", () => {
    finish();
    root.ArtSave.savePng(canvas, "my-amuse-drawing.png", (ok) => {
      line.textContent = ok ? "💾 Saved to this device as my-amuse-drawing.png. Nothing was sent anywhere." : "Sorry, this browser can't save pictures. Try a screenshot!";
    });
  });

  const top = el("div", { className: "idea" }, idea, line); // above the paper, where it is seen
  stage.replaceChildren(
    el("div", { className: "swatches", role: "group", "aria-label": "Colours" }, ...swatches.slice(0, -1), rainbow, swatches[swatches.length - 1]),
    el("div", { className: "row-buttons brushes" }, ...sizes.map((x) => x[1]), fill),
    el("div", { className: "row-buttons brushes" }, ...modes.map((x) => x[1])),
    top,
    canvas,
    el("div", { className: "stickers", role: "group", "aria-label": "Stickers" }, ...stickers.map((x) => x[1])),
    el("div", { className: "row-buttons" }, undoBtn, clear, magic, watch, save),
    el("p", { className: "with-me-title", id: "with-me" }, "✏️ Draw with me, step by step:"),
    el("div", { className: "stickers", role: "group", "aria-labelledby": "with-me" }, ...lessons.map((x) => x[1])),
    middle,
    guide
  );
  fit();
  if (root.ResizeObserver) {
    const sees = new root.ResizeObserver(lay); // the paper moves when the words above it need another line, or the tablet is turned
    sees.observe(stage);
    sees.observe(canvas);
  }
  if (root.matchMedia("(min-width: 35rem) and (max-height: 28rem)").matches) canvas.scrollIntoView({ block: "center" }); // a phone turned sideways: all of the paper
  sync();
  line.textContent = "Roll the dice for an idea, or ✏️ Draw with me, below!";
  root.DrawPad = { canvas, mode: () => mode, colour: () => colour, strokes: () => strokes, undo: () => undo.length, steps: () => steps.length, playing: () => Boolean(playing), lesson: () => lesson && [lesson.drawing.id, lesson.step], size: () => [W, H] }; // hooks for tests
})(typeof window !== "undefined" ? window : undefined);
