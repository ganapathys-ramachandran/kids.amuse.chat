// Draw pad: draw with a finger or mouse. Pick a colour and a brush, or stamp stickers. 🪞 Mirror draws on
// both sides at once; ✳️ Kaleidoscope draws 8 ways around the middle. ✨ Magic pattern makes one for you.
// 🎲 Idea says what you could draw (js/ideas.js). ↩️ Undo, 🧹 Clear, 💾 Save picture (a PNG, saved on this device). Nothing else is kept.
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
  const line = el("p", { className: "art-line", "aria-live": "polite" });
  let colour = A.COLOURS[5];
  let size = "medium";
  let mode = "plain";
  let sticker = "";
  let undo = [];
  let strokes = 0;
  let W = 0;
  let H = 0;
  let last = null;

  const swatches = A.COLOURS.map((c, k) => {
    const b = el("button", { type: "button", className: "swatch" + (k === A.COLOURS.length - 1 ? " eraser" : ""), "aria-label": NAMES[k] });
    b.style.setProperty("--c", c);
    if (k === A.COLOURS.length - 1) b.textContent = "🧽";
    b.addEventListener("click", () => {
      colour = c;
      sticker = "";
      sync();
      line.textContent = k === A.COLOURS.length - 1 ? "Eraser: draw over a line to rub it out." : `${NAMES[k]}! Draw away.`;
    });
    return b;
  });
  const sizes = Object.keys(A.SIZES).map((k) => {
    const b = el("button", { type: "button", className: "btn ghost small", textContent: SIZE_LABELS[k] });
    b.addEventListener("click", () => {
      size = k;
      sync();
    });
    return [k, b];
  });
  const modes = Object.keys(A.MODES).map((k) => {
    const b = el("button", { type: "button", className: "btn ghost small", textContent: MODE_LABELS[k] });
    b.addEventListener("click", () => {
      mode = k;
      sync();
      line.textContent = k === "mirror" ? "Draw on one side, and look at the other!"
        : k === "kaleido" ? "Every line is drawn 8 ways. Try little squiggles!" : "Plain drawing.";
    });
    return [k, b];
  });
  const stickers = A.STICKERS.map((s) => {
    const b = el("button", { type: "button", className: "sticker", textContent: s, "aria-label": `Sticker ${s}` });
    b.addEventListener("click", () => {
      sticker = sticker === s ? "" : s;
      sync();
      line.textContent = sticker ? `Tap the picture to stick a ${s}.` : "Back to drawing.";
    });
    return [s, b];
  });
  const nextIdea = root.ArtIdeas.dealer(root.ArtIdeas.IDEAS, Math.random);
  const idea = el("button", { type: "button", className: "btn small", textContent: "🎲 Idea" });
  idea.addEventListener("click", () => (line.textContent = nextIdea()));
  const magic = el("button", { type: "button", className: "btn small", textContent: "✨ Magic pattern" });
  const undoBtn = el("button", { type: "button", className: "btn ghost small", textContent: "↩️ Undo" });
  const clear = el("button", { type: "button", className: "btn ghost small", textContent: "🧹 Clear" });
  const save = el("button", { type: "button", className: "btn small", textContent: "💾 Save picture" });

  function sync() {
    swatches.forEach((b, k) => b.setAttribute("aria-pressed", String(!sticker && A.COLOURS[k] === colour)));
    for (const [k, b] of sizes) {
      b.className = "btn small" + (k === size ? "" : " ghost");
      b.setAttribute("aria-pressed", String(k === size));
    }
    for (const [k, b] of modes) {
      b.className = "btn small" + (k === mode ? "" : " ghost");
      b.setAttribute("aria-pressed", String(k === mode));
    }
    for (const [s, b] of stickers) b.setAttribute("aria-pressed", String(s === sticker));
    undoBtn.disabled = !undo.length;
  }

  // Once, at the start. After that the page may only scale the pad (styles.css keeps its shape), so turning a
  // tablet round never squashes or loses a drawing.
  function fit() {
    const wide = root.matchMedia("(min-width: 56rem)").matches; // the pad sits beside its buttons
    W = Math.round(Math.min(wide ? 720 : 560, Math.max(260, stage.clientWidth || 320)));
    H = Math.round(W * 0.8);
    const dpr = Math.min(2, root.devicePixelRatio || 1);
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    canvas.style.width = `${W}px`;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, W, H);
  }

  function remember() {
    undo.push(ctx.getImageData(0, 0, canvas.width, canvas.height));
    if (undo.length > 15) undo.shift();
    sync();
  }

  function point(e) {
    const r = canvas.getBoundingClientRect();
    return [((e.clientX - r.left) / r.width) * W, ((e.clientY - r.top) / r.height) * H];
  }

  function stamp(x, y) {
    ctx.font = `${A.SIZES[size] * 3 + 18}px system-ui, sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    for (const [px, py] of A.mirrorPoints(x, y, W, H, mode)) ctx.fillText(sticker, px, py);
  }

  function segment(from, to) {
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
    if (sticker) {
      stamp(...p);
      return;
    }
    last = p;
    segment(p, [p[0] + 0.01, p[1]]);
    if (canvas.setPointerCapture) {
      try {
        canvas.setPointerCapture(e.pointerId);
      } catch (err) {
        /* not supported: drawing still works */
      }
    }
  });
  canvas.addEventListener("pointermove", (e) => {
    if (!last) return;
    const p = point(e);
    segment(last, p);
    last = p;
  });
  for (const ev of ["pointerup", "pointercancel"]) canvas.addEventListener(ev, () => (last = null));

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

  magic.addEventListener("click", magicPattern);
  undoBtn.addEventListener("click", () => {
    const img = undo.pop();
    if (img) ctx.putImageData(img, 0, 0);
    sync();
  });
  clear.addEventListener("click", () => {
    remember();
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, W, H);
    line.textContent = "A fresh page. 🖍️";
  });
  save.addEventListener("click", () => {
    root.ArtSave.savePng(canvas, "my-amuse-drawing.png", (ok) => {
      line.textContent = ok ? "💾 Saved to this device as my-amuse-drawing.png. Nothing was sent anywhere." : "Sorry, this browser can't save pictures. Try a screenshot!";
    });
  });

  stage.replaceChildren(
    el("div", { className: "swatches", role: "group", "aria-label": "Colours" }, ...swatches),
    el("div", { className: "row-buttons brushes" }, ...sizes.map((x) => x[1])),
    el("div", { className: "row-buttons brushes" }, ...modes.map((x) => x[1])),
    el("div", { className: "idea" }, idea, line), // above the paper, where it is seen
    canvas,
    el("div", { className: "stickers", role: "group", "aria-label": "Stickers" }, ...stickers.map((x) => x[1])),
    el("div", { className: "row-buttons" }, undoBtn, clear, magic, save)
  );
  fit();
  sync();
  line.textContent = "Nothing in your head? Roll the dice for an idea!";
  root.DrawPad = { canvas, mode: () => mode, colour: () => colour, strokes: () => strokes, undo: () => undo.length, size: () => [W, H] }; // hooks for tests
})(typeof window !== "undefined" ? window : undefined);
