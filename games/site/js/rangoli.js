// Rangoli maker: tap dots to colour them; every tap is mirrored so the pattern is always symmetric.
// Nothing is saved: take a screenshot to keep a pattern.
(function (root) {
  "use strict";
  const R = root.RangoliLogic;
  const { el, rand, say } = root.GamesUI;
  const NAMES = { red: "Red", orange: "Orange", yellow: "Yellow", green: "Green", blue: "Blue", pink: "Pink", white: "White" };
  const MODE_LABELS = { two: "↔️ 2-way", four: "✚ 4-way", eight: "✳️ 8-way" };

  const stage = document.getElementById("game");
  const board = el("div", { className: "rangoli", role: "group", "aria-label": `${R.SIZE} by ${R.SIZE} rangoli grid` });
  const line = el("p", { className: "bot-line", "aria-live": "polite" });
  let grid = R.empty();
  let colour = "red";
  let mode = "four";
  const cells = grid.map((_, i) => {
    const b = el("button", { type: "button", className: "dot" });
    b.addEventListener("click", () => {
      grid = R.paint(grid, R.SIZE, i, colour, mode);
      draw();
    });
    return b;
  });
  board.append(...cells);

  const swatches = R.COLOURS.map((c) => {
    const b = el("button", { type: "button", className: `swatch c-${c}`, "aria-label": `${NAMES[c]} colour` });
    b.addEventListener("click", () => {
      colour = c;
      sync();
      line.textContent = `${NAMES[c]}! Tap the dots. Tap a dot again to clear it.`;
    });
    return b;
  });
  const modes = Object.keys(R.MODES).map((m) => {
    const b = el("button", { type: "button", className: "btn ghost small", textContent: MODE_LABELS[m] });
    b.addEventListener("click", () => {
      mode = m;
      sync();
      say(line, `${MODE_LABELS[m]} mirror: every tap makes ${R.MODES[m]} dots.`);
    });
    return { m, b };
  });
  const surprise = el("button", { type: "button", className: "btn small", textContent: "🎲 Surprise me" });
  const clear = el("button", { type: "button", className: "btn ghost small", textContent: "🧹 Clear" });
  surprise.addEventListener("click", () => {
    grid = R.surprise(R.SIZE, mode, rand);
    draw();
    say(line, "Ta-da! ✨ Change it however you like.");
  });
  clear.addEventListener("click", () => {
    grid = R.empty();
    draw();
    line.textContent = "A fresh floor. Start in the middle and work outwards!";
  });

  function sync() {
    swatches.forEach((b, k) => b.setAttribute("aria-pressed", String(R.COLOURS[k] === colour)));
    for (const { m, b } of modes) {
      b.className = "btn small" + (m === mode ? "" : " ghost");
      b.setAttribute("aria-pressed", String(m === mode));
    }
  }

  function draw() {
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
    el("div", { className: "row-buttons" }, surprise, clear),
    line,
    el("p", { className: "hint", textContent: "Like your rangoli? Ask a grown-up to take a screenshot. Nothing is saved here." })
  );
  sync();
  draw();
  line.textContent = "Pick a colour, then tap the dots. Your pattern mirrors itself! 🌸";
  root.RangoliGame = { grid: () => grid.slice(), mode: () => mode, colour: () => colour }; // read-only hooks for tests
})(typeof window !== "undefined" ? window : undefined);
