// Paati's quilt: cut the quilt into rectangle patches. Tap two corners (or drag from one to the
// other) to make a patch. Each patch must hold one number, the same as how many squares it covers.
// Tap a patch twice to lift it off. No typing, nothing saved.
(function (root) {
  "use strict";
  const Q = root.QuiltLogic;
  const { el, rand, starsText, say } = root.GamesUI;
  const LABELS = { 4: "4×4 · Beginner", 5: "5×5 · Intermediate", 6: "6×6 · Advanced" };
  const COLOURS = 6;

  const stage = document.getElementById("game");
  const sizes = {};
  for (const n of Q.SIZES) {
    const b = el("button", { type: "button", className: "btn ghost small", textContent: LABELS[n] });
    b.addEventListener("click", () => start(n));
    sizes[n] = b;
  }
  const board = root.GamesUI.boardKeys(el("div", { className: "quilt", role: "group", "aria-label": "Quilt grid" }));
  const line = el("p", { className: "bot-line above", "aria-live": "polite" });
  const hint = el("button", { type: "button", className: "btn ghost small", textContent: "💡 Hint" });
  const clear = el("button", { type: "button", className: "btn ghost small", textContent: "🧹 Clear" });
  const fresh = el("button", { type: "button", className: "btn ghost small", textContent: "New puzzle 🔄" });
  let puzzle = null;
  let patches = [];
  let hints = 0;
  let cells = [];
  let anchor = -1; // first corner, waiting for the second
  let dragFrom = -1;
  let finger = null; // the one that is dragging: the newest one
  let preview = null;

  let todays = false;

  function start(size, r = rand) {
    todays = r !== rand;
    puzzle = Q.makePuzzle(size, r);
    patches = [];
    hints = 0;
    anchor = -1;
    for (const n of Q.SIZES) {
      sizes[n].className = "btn small" + (n === size ? "" : " ghost");
      sizes[n].setAttribute("aria-pressed", String(n === size));
    }
    board.className = `quilt size-${size}`;
    cells = Array.from({ length: size * size }, (_, i) => {
      const b = el("button", { type: "button", className: "qc", "data-i": String(i) });
      b.addEventListener("click", (e) => {
        if (e.detail === 0) tap(i); // keyboard (or a test); taps and drags use pointer events below
      });
      return b;
    });
    board.replaceChildren(...cells);
    hint.disabled = false;
    const rule = "Tap two corners to make a patch. The number in it says how many squares it covers.";
    line.textContent = todays ? root.GamesUI.DAILY + rule : rule;
    draw();
    root.GamesUI.inSight(board); // a finger draws on it, so it can't scroll there
  }

  function draw() {
    const { size, clues } = puzzle;
    const clueAt = new Map(clues.map((k) => [k.cell, k.area]));
    const owner = Array(size * size).fill(-1);
    patches.forEach((p, k) => Q.cellsOf(size, p).forEach((j) => (owner[j] = k)));
    const shown = new Set(preview ? Q.cellsOf(size, preview) : []);
    const done = Q.isSolved(puzzle, patches);
    cells.forEach((b, i) => {
      const k = owner[i];
      const r = Math.floor(i / size);
      const c = i % size;
      const cls = ["qc"];
      if (k >= 0) {
        cls.push(`q${k % COLOURS}`, Q.patchOk(size, clues, patches[k]) ? "ok" : "bad");
        if (r === 0 || owner[i - size] !== k) cls.push("e-t");
        if (r === size - 1 || owner[i + size] !== k) cls.push("e-b");
        if (c === 0 || owner[i - 1] !== k) cls.push("e-l");
        if (c === size - 1 || owner[i + 1] !== k) cls.push("e-r");
      }
      if (i === anchor) cls.push("anchor");
      if (shown.has(i)) cls.push("preview");
      if (done) cls.push("won");
      b.className = cls.join(" ");
      b.textContent = clueAt.has(i) ? String(clueAt.get(i)) : "";
      b.setAttribute("aria-label", `Row ${r + 1}, column ${c + 1}${clueAt.has(i) ? `, number ${clueAt.get(i)}` : ""}${k >= 0 ? ", in a patch" : ""}${i === anchor ? ", first corner" : ""}`);
    });
  }

  function lay(a, b) {
    const rect = Q.rectBetween(puzzle.size, a, b);
    patches = Q.place(puzzle.size, patches, rect);
    const cells2 = Q.cellsOf(puzzle.size, rect);
    const inside = puzzle.clues.filter((k) => cells2.includes(k.cell));
    if (!inside.length) say(line, "That patch has no number. Every patch needs exactly one!");
    else if (inside.length > 1) say(line, "Two numbers in one patch! Each patch gets just one.");
    else if (inside[0].area !== cells2.length) say(line, `This patch covers ${cells2.length} square${cells2.length === 1 ? "" : "s"}, but its number says ${inside[0].area}.`);
    else line.textContent = `A ${inside[0].area}-square patch. Lovely stitching! 🧵`;
  }

  function tap(i) {
    if (!puzzle || Q.isSolved(puzzle, patches)) return;
    if (anchor < 0) {
      anchor = i;
      line.textContent = "Now tap the opposite corner. (Tap the same square again for a 1-square patch, or to lift a patch off.)";
    } else if (anchor === i && patches.some((p) => Q.cellsOf(puzzle.size, p).includes(i))) {
      patches = Q.lift(puzzle.size, patches, i);
      anchor = -1;
      line.textContent = "Patch lifted off.";
    } else {
      lay(anchor, i);
      anchor = -1;
    }
    draw();
    check();
  }

  function check() {
    if (Q.isSolved(puzzle, patches)) {
      root.GamesUI.celebrate();
      say(line, `${starsText(Q.stars(hints))} Paati's quilt is finished! ${hints ? `(${hints} hint${hints === 1 ? "" : "s"})` : "No hints at all!"} 🎉${todays ? root.GamesUI.DAILY_DONE : ""}`);
      root.GamesUI.inSight(fresh);
      hint.disabled = true;
      anchor = -1;
      draw();
    }
  }

  // Taps and drags: press on one corner; let go on another to lay a patch, or on the same square
  // to count it as a tap.
  const cellAt = (e) => {
    const hit = document.elementFromPoint(e.clientX, e.clientY);
    const b = hit && hit.closest ? hit.closest(".qc") : null;
    return b && board.contains(b) ? Number(b.dataset.i) : -1;
  };
  board.addEventListener("pointerdown", (e) => {
    const i = cellAt(e);
    if (i < 0 || !puzzle || Q.isSolved(puzzle, patches)) return;
    e.preventDefault();
    dragFrom = i;
    finger = e.pointerId;
  });
  board.addEventListener("pointermove", (e) => {
    if (dragFrom < 0 || e.pointerId !== finger) return;
    const i = cellAt(e);
    const next = i >= 0 && i !== dragFrom ? Q.rectBetween(puzzle.size, dragFrom, i) : null;
    if (JSON.stringify(next) !== JSON.stringify(preview)) {
      preview = next;
      const n = next ? Q.cellsOf(puzzle.size, next).length : 1;
      line.textContent = `${n} square${n === 1 ? "" : "s"}. Let go when it's right! 🧵`; // counts along, so nobody lets go to find out
      draw();
    }
  });
  board.addEventListener("pointerup", (e) => {
    if (dragFrom < 0 || e.pointerId !== finger) return;
    const from = dragFrom;
    const i = cellAt(e);
    dragFrom = -1;
    preview = null;
    if (i < 0) {
      line.textContent = "No patch this time. Try again!";
      return draw();
    }
    if (i === from) return tap(i);
    anchor = -1;
    lay(from, i);
    draw();
    check();
  });
  board.addEventListener("pointercancel", (e) => {
    if (e.pointerId !== finger) return;
    dragFrom = -1;
    preview = null;
    draw();
  });

  hint.addEventListener("click", () => {
    if (!puzzle || Q.isSolved(puzzle, patches)) return;
    patches = Q.hint(puzzle, patches);
    hints += 1;
    anchor = -1;
    line.textContent = "Here's one patch. 💡";
    draw();
    check();
  });
  clear.addEventListener("click", () => {
    if (!puzzle || Q.isSolved(puzzle, patches)) return;
    patches = [];
    anchor = -1;
    draw();
    line.textContent = "A fresh quilt. Try the big numbers first!";
  });
  const daily = el("button", { type: "button", className: "btn small", textContent: "📅 Today's puzzle" });
  daily.addEventListener("click", () => {
    const size = puzzle ? puzzle.size : 4;
    start(size, root.GamesUI.dailyRand("quilt", size));
    say(line, line.textContent);
  });
  fresh.addEventListener("click", () => start(puzzle ? puzzle.size : 4));
  stage.replaceChildren(
    el("div", { className: "row-buttons levels sizes" }, ...Q.SIZES.map((n) => sizes[n])),
    line,
    board,
    el("div", { className: "row-buttons" }, clear, hint, fresh, daily)
  );
  start(4);
  root.QuiltGame = { puzzle: () => puzzle, patches: () => patches.slice(), hints: () => hints, tap }; // hooks for tests
})(typeof window !== "undefined" ? window : undefined);
