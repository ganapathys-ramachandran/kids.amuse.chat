// Sudoku: 4x4 (beginner), 6x6 (intermediate) and 9x9 (advanced). Tap a square, then a number. No typing.
// 🍎 Pictures: the same puzzle with fruit and vegetables, for a child who doesn't read numbers yet.
(function (root) {
  "use strict";
  const S = root.SudokuLogic;
  const { el, rand, starsText, say } = root.GamesUI;
  const LABELS = { 4: "4×4 · Beginner", 6: "6×6 · Intermediate", 9: "9×9 · Advanced" };

  const PICTURES = [["🍎", "apple"], ["🍌", "banana"], ["🍇", "grapes"], ["🥕", "carrot"], ["🥥", "coconut"], ["🥦", "broccoli"], ["🍉", "melon"], ["🍋", "lemon"], ["🍄", "mushroom"]];
  let pictures = false; // only how it looks: the puzzle and what is filled in stay
  const face = (n) => (pictures ? PICTURES[n - 1][0] : String(n));
  const named = (n) => (pictures ? PICTURES[n - 1][1] : String(n));

  const stage = document.getElementById("game");
  const sizes = {};
  for (const n of S.SIZES) {
    const b = el("button", { type: "button", className: "btn ghost small", textContent: LABELS[n] });
    b.addEventListener("click", () => start(n));
    sizes[n] = b;
  }
  const board = root.GamesUI.boardKeys(el("div", { className: "sudoku", role: "group", "aria-label": "Sudoku grid" }));
  const pad = el("div", { className: "numpad", role: "group", "aria-label": "Numbers" });
  const line = el("p", { className: "bot-line above", "aria-live": "polite" });
  const hint = el("button", { type: "button", className: "btn ghost small", textContent: "💡 Hint" });
  const fresh = el("button", { type: "button", className: "btn ghost small", textContent: "New puzzle 🔄" });
  const look = el("button", { type: "button", className: "btn ghost small", textContent: "🍎 Pictures" });
  let game = null;
  let grid = [];
  let selected = -1;
  let hints = 0;
  let cells = [];

  let todays = false;

  function start(size, r = rand) {
    todays = r !== rand;
    game = S.makePuzzle(size, r);
    grid = game.puzzle.slice();
    selected = -1;
    hints = 0;
    for (const n of S.SIZES) {
      sizes[n].className = "btn small" + (n === size ? "" : " ghost");
      sizes[n].setAttribute("aria-pressed", String(n === size));
    }
    board.className = `sudoku size-${size}`;
    const [bh, bw] = S.BOX[size];
    cells = grid.map((_, i) => {
      const r = Math.floor(i / size);
      const c = i % size;
      const given = game.puzzle[i] !== 0;
      const b = el("button", { type: "button", className: "sq" + (given ? " given" : "") });
      if ((c + 1) % bw === 0 && c + 1 < size) b.classList.add("box-right");
      if ((r + 1) % bh === 0 && r + 1 < size) b.classList.add("box-bottom");
      if (given) b.disabled = true;
      else b.addEventListener("click", () => select(i));
      return b;
    });
    board.replaceChildren(...cells);
    pad.replaceChildren(...Array.from({ length: size }, (_, k) => {
      const b = el("button", { type: "button", className: "btn small num", textContent: face(k + 1), "aria-label": `Put ${named(k + 1)}` });
      b.addEventListener("click", () => put(k + 1));
      return b;
    }), (() => {
      const b = el("button", { type: "button", className: "btn ghost small num", textContent: "⌫", "aria-label": "Clear the square" });
      b.addEventListener("click", () => put(0));
      return b;
    })());
    line.textContent = (todays ? root.GamesUI.DAILY : "") + rule();
    hint.disabled = false;
    draw();
  }

  const rule = () => (pictures ? `Every row, column and box has all ${game.size} pictures, once each. Tap a square, then a picture.`
    : `Fill every row, column and box with 1 to ${game.size}, once each. Tap a square, then a number.`);

  look.addEventListener("click", () => {
    pictures = !pictures;
    look.textContent = pictures ? "🔢 Numbers" : "🍎 Pictures";
    [...pad.children].slice(0, game.size).forEach((b, k) => { b.textContent = face(k + 1); });
    draw();
    if (!S.isSolved(grid, game.size)) line.textContent = rule();
  });

  function draw() {
    board.classList.toggle("pictures", pictures);
    pad.classList.toggle("pictures", pictures);
    const clash = new Set(S.conflicts(grid, game.size));
    cells.forEach((b, i) => {
      const r = Math.floor(i / game.size);
      const c = i % game.size;
      b.textContent = grid[i] ? face(grid[i]) : "";
      b.classList.toggle("sel", i === selected);
      b.classList.toggle("clash", clash.has(i));
      b.setAttribute("aria-label", `Row ${r + 1}, column ${c + 1}: ${grid[i] ? named(grid[i]) : "empty"}${game.puzzle[i] ? " (given)" : ""}${clash.has(i) ? ", clashes" : ""}`);
    });
    tick(clash);
  }

  // A number that is in every row already gets a tick, so nobody has to count the sevens again.
  function tick(clash) {
    [...pad.children].slice(0, game.size).forEach((b, k) => {
      const at = grid.flatMap((v, i) => (v === k + 1 ? [i] : []));
      const all = at.length === game.size && !at.some((i) => clash.has(i));
      b.classList.toggle("all", all);
      b.classList.toggle("ghost", all);
      b.setAttribute("aria-label", `Put ${named(k + 1)}${all ? " (all of them are in)" : ""}`);
    });
  }

  function select(i) {
    selected = i;
    draw();
  }

  function put(n) {
    if (selected < 0 || game.puzzle[selected] || S.isSolved(grid, game.size)) {
      if (selected < 0) say(line, "Tap an empty square first. 👆");
      return;
    }
    grid[selected] = n;
    draw();
    check();
  }

  function check() {
    if (S.isSolved(grid, game.size)) {
      root.GamesUI.celebrate();
      say(line, `${starsText(S.sudokuStars(hints))} Solved! ${hints ? `(${hints} hint${hints === 1 ? "" : "s"})` : "No hints at all!"} 🎉${todays ? root.GamesUI.DAILY_DONE : ""}`);
      root.GamesUI.inSight(fresh);
      hint.disabled = true;
      selected = -1;
      draw();
    } else if (S.conflicts(grid, game.size).length) {
      line.textContent = pictures ? "Two the same! (The red squares.) A picture can only be once in each row, column and box."
        : "Some numbers clash (red, with a wavy line). A number can only be once in each row, column and box.";
    } else {
      const left = grid.filter((x) => !x).length;
      line.textContent = `${left} square${left === 1 ? "" : "s"} to go.`;
    }
  }

  hint.addEventListener("click", () => {
    if (!game) return;
    const i = S.hintAt(game, grid, selected);
    if (i < 0) return;
    grid[i] = game.solution[i];
    hints += 1;
    selected = i;
    draw();
    check();
  });
  const daily = el("button", { type: "button", className: "btn small", textContent: "📅 Today's puzzle" });
  daily.addEventListener("click", () => {
    const size = game ? game.size : 4;
    start(size, root.GamesUI.dailyRand("sudoku", size));
    say(line, line.textContent);
  });
  fresh.addEventListener("click", () => start(game ? game.size : 4));
  stage.replaceChildren(el("div", { className: "row-buttons levels sizes" }, ...S.SIZES.map((n) => sizes[n])), line, board, pad, el("div", { className: "row-buttons" }, hint, fresh, look, daily));
  start(4);
  root.SudokuGame = { game: () => game, grid: () => grid.slice(), hints: () => hints }; // read-only hooks for tests
})(typeof window !== "undefined" ? window : undefined);
