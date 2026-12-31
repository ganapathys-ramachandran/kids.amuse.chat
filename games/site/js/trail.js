// Snail trail: drag (or tap square by square) from 1 to draw one trail through every square, passing
// the numbers in order. Tap a square on the trail to rub back to it. No typing, nothing saved.
(function (root) {
  "use strict";
  const T = root.TrailLogic;
  const { el, rand, starsText, say } = root.GamesUI;
  const LABELS = { 4: "4×4 · Beginner", 5: "5×5 · Intermediate", 6: "6×6 · Advanced" };

  const stage = document.getElementById("game");
  const sizes = {};
  for (const n of T.SIZES) {
    const b = el("button", { type: "button", className: "btn ghost small", textContent: LABELS[n] });
    b.addEventListener("click", () => start(n));
    sizes[n] = b;
  }
  const board = root.GamesUI.boardKeys(el("div", { className: "trail", role: "group", "aria-label": "Snail trail grid" }));
  const line = el("p", { className: "bot-line above", "aria-live": "polite" });
  const hint = el("button", { type: "button", className: "btn ghost small", textContent: "💡 Hint" });
  const undo = el("button", { type: "button", className: "btn ghost small", textContent: "↩️ Back" });
  const clear = el("button", { type: "button", className: "btn ghost small", textContent: "🧹 Clear" });
  const fresh = el("button", { type: "button", className: "btn ghost small", textContent: "New puzzle 🔄" });
  let puzzle = null;
  let path = [];
  let hints = 0;
  let cells = [];
  let touched = false; // a finger or mouse has already moved the snail; the click that follows is the same tap
  let dragging = null; // the finger that draws the trail: the newest one
  let last = null; // where that finger was last

  let todays = false;

  function start(size, r = rand) {
    todays = r !== rand;
    puzzle = T.makePuzzle(size, r);
    path = [];
    hints = 0;
    for (const n of T.SIZES) {
      sizes[n].className = "btn small" + (n === size ? "" : " ghost");
      sizes[n].setAttribute("aria-pressed", String(n === size));
    }
    board.className = `trail size-${size}`;
    cells = Array.from({ length: size * size }, (_, i) => {
      const b = el("button", { type: "button", className: "tc", "data-i": String(i) });
      b.addEventListener("click", (e) => {
        if (!e.detail || !touched) tap(i, true); // a key press, or a screen reader
        touched = false;
      });
      return b;
    });
    board.replaceChildren(...cells);
    hint.disabled = false;
    const rule = `Slide from 1 through every square. Numbers in order, and finish on ${puzzle.last}. 🐌`;
    line.textContent = todays ? root.GamesUI.DAILY + rule : rule;
    draw();
    root.GamesUI.inSight(board); // a finger draws on it, so it can't scroll there
  }

  function draw() {
    const { size, marks } = puzzle;
    const order = new Map(path.map((j, k) => [j, k]));
    const done = T.isSolved(puzzle, path);
    cells.forEach((b, i) => {
      const k = order.get(i);
      const dirs = [];
      if (k !== undefined) {
        for (const j of [path[k - 1], path[k + 1]]) {
          if (j === undefined) continue;
          dirs.push(j === i - size ? "to-u" : j === i + size ? "to-d" : j === i - 1 ? "to-l" : "to-r");
        }
      }
      b.className = ["tc", k !== undefined ? "on" : "", marks[i] ? "mark" : "", k === path.length - 1 && !done ? "head" : "", done ? "won" : "", ...dirs]
        .filter(Boolean).join(" ");
      b.textContent = marks[i] ? String(marks[i]) : "";
      const r = Math.floor(i / size) + 1;
      const c = (i % size) + 1;
      b.setAttribute("aria-label", `Row ${r}, column ${c}${marks[i] ? `, number ${marks[i]}` : ""}${k !== undefined ? `, trail step ${k + 1}` : ""}`);
    });
  }

  function tap(i, explain) {
    if (!puzzle || T.isSolved(puzzle, path)) return;
    const next = T.move(puzzle, path, i);
    if (next === path) {
      if (!explain) return;
      const want = T.reached(puzzle, path) + 1;
      if (!path.length) say(line, "Every trail starts on 1. Find the 1! 🐌");
      else if (puzzle.marks[path[path.length - 1]] === puzzle.last) say(line, `The trail ends on ${puzzle.last}. Tap an earlier square to go back.`);
      else if (puzzle.marks[i] && puzzle.marks[i] !== want) say(line, `Numbers go in order: visit ${want} first!`);
      else say(line, "The snail can only slide to a square right next to the end of the trail (no diagonals).");
      return;
    }
    path = next;
    draw();
    check();
  }

  function check() {
    const total = puzzle.size * puzzle.size;
    if (T.isSolved(puzzle, path)) {
      root.GamesUI.celebrate();
      say(line, `${starsText(T.stars(hints))} The snail visited every square! ${hints ? `(${hints} hint${hints === 1 ? "" : "s"})` : "No hints at all!"} 🎉${todays ? root.GamesUI.DAILY_DONE : ""}`);
      root.GamesUI.inSight(fresh);
      hint.disabled = true;
      draw();
    } else if (path.length === total) {
      line.textContent = `Every square is covered, but the trail must end on ${puzzle.last}. Tap a square to go back.`;
    } else if (puzzle.marks[path[path.length - 1]] === puzzle.last) {
      line.textContent = `That's ${puzzle.last}, the end, but some squares are still empty. Tap an earlier square to go back.`;
    } else if (path.length) {
      line.textContent = `${total - path.length} square${total - path.length === 1 ? "" : "s"} to go. Next number: ${T.reached(puzzle, path) + 1}.`;
    }
  }

  // Dragging: follow the finger (or mouse) across the squares.
  const cellAt = (x, y) => {
    const hit = document.elementFromPoint(x, y);
    const b = hit && hit.closest ? hit.closest(".tc") : null;
    return b && board.contains(b) ? Number(b.dataset.i) : -1;
  };
  board.addEventListener("pointerdown", (e) => {
    const i = cellAt(e.clientX, e.clientY);
    if (i < 0) return;
    dragging = e.pointerId;
    last = { x: e.clientX, y: e.clientY };
    e.preventDefault();
    touched = true;
    tap(i, true);
  });
  board.addEventListener("pointermove", (e) => {
    if (dragging !== e.pointerId) return;
    // A quick finger jumps over squares: look at the places in between, too. They only make the trail longer;
    // rubbing back is for a square the finger was really seen on (a quick U-turn cuts across the trail).
    const steps = Math.ceil(Math.hypot(e.clientX - last.x, e.clientY - last.y) / 8);
    for (let k = 1; k < steps; k++) {
      const between = cellAt(last.x + ((e.clientX - last.x) * k) / steps, last.y + ((e.clientY - last.y) * k) / steps);
      if (between >= 0 && !path.includes(between)) tap(between, false);
    }
    last = { x: e.clientX, y: e.clientY };
    const i = cellAt(e.clientX, e.clientY);
    if (i >= 0) tap(i, false);
  });
  for (const ev of ["pointerup", "pointercancel", "pointerleave"]) board.addEventListener(ev, (e) => { if (dragging === e.pointerId) dragging = null; });

  hint.addEventListener("click", () => {
    if (!puzzle || T.isSolved(puzzle, path)) return;
    path = T.hint(puzzle, path);
    hints += 1;
    draw();
    check();
  });
  undo.addEventListener("click", () => {
    if (!puzzle || T.isSolved(puzzle, path) || !path.length) return;
    path = path.slice(0, -1);
    draw();
    if (path.length) check();
    else line.textContent = "Begin on 1. 🐌";
  });
  clear.addEventListener("click", () => {
    if (!puzzle || T.isSolved(puzzle, path)) return;
    path = [];
    draw();
    line.textContent = "Fresh start! Begin on 1. 🐌";
  });
  const daily = el("button", { type: "button", className: "btn small", textContent: "📅 Today's puzzle" });
  daily.addEventListener("click", () => {
    const size = puzzle ? puzzle.size : 4;
    start(size, root.GamesUI.dailyRand("trail", size));
    say(line, line.textContent);
  });
  fresh.addEventListener("click", () => start(puzzle ? puzzle.size : 4));
  stage.replaceChildren(
    el("div", { className: "row-buttons levels sizes" }, ...T.SIZES.map((n) => sizes[n])),
    line,
    board,
    el("div", { className: "row-buttons" }, undo, clear, hint, fresh, daily)
  );
  start(4);
  root.TrailGame = { puzzle: () => puzzle, path: () => path.slice(), hints: () => hints, tap: (i) => tap(i, true) }; // hooks for tests
})(typeof window !== "undefined" ? window : undefined);
