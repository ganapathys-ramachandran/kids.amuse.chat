// Rangoli maker: tap dots to colour them, or slide a finger over them; every dot is mirrored so the pattern is always symmetric.
// Nothing is saved: take a screenshot to keep a pattern.
(function (root) {
  "use strict";
  const R = root.RangoliLogic;
  const { el, rand, say } = root.GamesUI;
  const NAMES = { red: "Red", orange: "Orange", yellow: "Yellow", green: "Green", blue: "Blue", pink: "Pink", white: "White" };
  const MODE_LABELS = { two: "↔️ 2-way", four: "✚ 4-way", eight: "✳️ 8-way" };

  const stage = document.getElementById("game");
  const board = root.GamesUI.boardKeys(el("div", { className: "rangoli", role: "group", "aria-label": `${R.SIZE} by ${R.SIZE} rangoli grid` }));
  const line = el("p", { className: "bot-line", "aria-live": "polite" });
  let grid = R.empty();
  const before = []; // the pattern before each tap, slide, 🎲 or 🧹, for ↩ Undo
  const STEPS = 200;
  let colour = "red";
  let mode = "four";
  let touched = false; // a finger or mouse has already coloured the dot; the click that follows is the same tap
  const fingers = new Map(); // each finger on the board: where it was, and what it leaves behind (a colour, or "" when it clears)
  const cells = grid.map((_, i) => {
    const b = el("button", { type: "button", className: "dot" });
    b.addEventListener("click", (e) => {
      if (!e.detail || !touched) { // a key press, or a screen reader
        change(R.paint(grid, R.SIZE, i, colour, mode));
      }
      touched = false;
    });
    return b;
  });
  board.append(...cells);

  const dotAt = (x, y) => {
    const hit = document.elementFromPoint(x, y);
    return hit ? cells.indexOf(hit) : -1;
  };
  board.addEventListener("pointerdown", (e) => {
    const i = dotAt(e.clientX, e.clientY);
    if (i < 0 || e.button > 0) return;
    touched = true;
    fingers.set(e.pointerId, { x: e.clientX, y: e.clientY, value: grid[i] === colour ? "" : colour });
    change(R.paint(grid, R.SIZE, i, colour, mode)); // the rest of a slide belongs to this step
  });
  board.addEventListener("pointermove", (e) => {
    const f = fingers.get(e.pointerId);
    if (!f) return;
    // A quick finger jumps over dots: look at the places in between, too.
    const steps = Math.ceil(Math.hypot(e.clientX - f.x, e.clientY - f.y) / 8);
    const was = grid;
    for (let k = 1; k <= steps; k++) {
      const i = dotAt(f.x + ((e.clientX - f.x) * k) / steps, f.y + ((e.clientY - f.y) * k) / steps);
      if (i >= 0) grid = R.put(grid, R.SIZE, i, f.value, mode);
    }
    f.x = e.clientX;
    f.y = e.clientY;
    if (grid !== was) draw();
  });
  for (const ev of ["pointerup", "pointercancel", "pointerleave"]) board.addEventListener(ev, (e) => fingers.delete(e.pointerId));

  const swatches = R.COLOURS.map((c) => {
    const b = el("button", { type: "button", className: `swatch c-${c}`, "aria-label": `${NAMES[c]} colour` });
    b.addEventListener("click", () => {
      colour = c;
      sync();
      line.textContent = `${NAMES[c]}! Tap the dots, or slide. Tap a dot again to clear it.`;
    });
    return b;
  });
  const modes = Object.keys(R.MODES).map((m) => {
    const b = el("button", { type: "button", className: "btn ghost small", textContent: MODE_LABELS[m] });
    b.addEventListener("click", () => {
      mode = m;
      sync();
      say(line, `${MODE_LABELS[m]} mirror: every dot becomes ${R.MODES[m]}.`);
    });
    return { m, b };
  });
  const surprise = el("button", { type: "button", className: "btn small", textContent: "🎲 Surprise me" });
  const undo = el("button", { type: "button", className: "btn ghost small", textContent: "↩ Undo" });
  const clear = el("button", { type: "button", className: "btn ghost small", textContent: "🧹 Clear" });
  surprise.addEventListener("click", () => {
    change(R.surprise(R.SIZE, mode, rand));
    say(line, "Ta-da! ✨ Change it however you like.");
  });
  undo.addEventListener("click", () => {
    grid = before.pop();
    draw();
    say(line, "One step back. ↩");
  });
  clear.addEventListener("click", () => {
    if (grid.some(Boolean)) change(R.empty()); // a second tap has nothing to clear, and is no step
    line.textContent = "A fresh floor. Start in the middle and work outwards!";
  });

  function sync() {
    swatches.forEach((b, k) => b.setAttribute("aria-pressed", String(R.COLOURS[k] === colour)));
    for (const { m, b } of modes) {
      b.className = "btn small" + (m === mode ? "" : " ghost");
      b.setAttribute("aria-pressed", String(m === mode));
    }
  }

  function change(next) {
    before.push(grid);
    if (before.length > STEPS) before.shift();
    grid = next;
    draw();
  }

  function draw() {
    undo.disabled = !before.length;
    cells.forEach((b, i) => {
      const c = grid[i];
      b.className = "dot" + (c ? ` on c-${c}` : "");
      b.setAttribute("aria-label", `Row ${Math.floor(i / R.SIZE) + 1}, column ${(i % R.SIZE) + 1}: ${c ? NAMES[c] : "empty"}`);
    });
  }

  stage.replaceChildren(
    el("div", { className: "swatches", role: "group", "aria-label": "Colours" }, ...swatches),
    el("div", { className: "row-buttons" }, ...modes.map((x) => x.b)),
    board,
    el("div", { className: "row-buttons" }, surprise, undo, clear),
    line,
    el("p", { className: "hint", textContent: "Like your rangoli? Ask a grown-up to take a screenshot. Nothing is saved here." })
  );
  sync();
  draw();
  line.textContent = "Tap the dots, or slide your finger. It mirrors itself! 🌸";
  root.RangoliGame = { grid: () => grid.slice(), mode: () => mode, colour: () => colour }; // read-only hooks for tests
})(typeof window !== "undefined" ? window : undefined);
