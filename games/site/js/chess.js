// Chess corner: ♞ Meet the pieces (collect stars to learn how each piece moves), 🧩 Mate in one
// (puzzles), and 🤖 Play Botty (a full game against Gentle or Clever Botty). Tap a piece, then a square, or drag it there.
// Nothing is saved.
(function (root) {
  "use strict";
  const C = root.ChessLogic;
  const { el, rand, say } = root.GamesUI;
  const GLYPH = { K: "♚", Q: "♛", R: "♜", B: "♝", N: "♞", P: "♟" };
  const PIECE_BUTTONS = [["R", "♜ Rook"], ["B", "♝ Bishop"], ["Q", "♛ Queen"], ["N", "♞ Knight"], ["K", "♚ King"], ["P", "♟ Pawn"]];
  const MODES = { meet: "♞ Meet the pieces · Beginner", mate: "🧩 Mate in one · Intermediate", play: "🤖 Play Botty · Advanced" };

  const stage = document.getElementById("game");
  const modeButtons = {};
  for (const [k, label] of Object.entries(MODES)) {
    const b = el("button", { type: "button", className: "btn ghost small", textContent: label });
    b.addEventListener("click", () => setMode(k));
    modeButtons[k] = b;
  }
  const options = el("div", { className: "row-buttons chess-options" });
  const board = root.GamesUI.boardKeys(el("div", { className: "chess", role: "group", "aria-label": "Chess board" }));
  const squares = Array.from({ length: 64 }, (_, i) => {
    const b = el("button", { type: "button", className: `cb ${(Math.floor(i / 8) + (i % 8)) % 2 ? "dark" : "light"}`, "data-i": String(i) });
    b.addEventListener("click", (e) => {
      if (!e.detail || !dropped) tap(i);
      dropped = false;
    });
    return b;
  });
  board.append(...squares);
  const line = el("p", { className: "bot-line above", "aria-live": "polite" });
  const actions = el("div", { className: "row-buttons" });

  let mode = "meet";
  let state = null; // the position (ChessLogic state)
  let selected = -1;
  let last = null; // the last move, for highlighting
  // Meet the pieces
  let hunt = null;
  let stars = [];
  let moves = 0;
  // Mate in one
  let puzzle = 0;
  let solved = new Set();
  let hintAt = -1;
  let busy = false;
  let drag = null; // the finger that carries a piece
  let dropped = false; // the click after a drag is not a tap
  // Play Botty
  let botty = "gentle";
  let past = [];

  function setMode(k) {
    if (busy) return;
    mode = k;
    for (const [m, b] of Object.entries(modeButtons)) {
      b.className = "btn small" + (m === k ? "" : " ghost");
      b.setAttribute("aria-pressed", String(m === k));
    }
    if (k === "meet") startHunt("R");
    else if (k === "mate") startPuzzle(0);
    else startGame();
  }

  /* ---------- Drawing ---------- */

  function draw() {
    const targets = new Map(selected >= 0 ? C.legalMoves(state).filter((m) => m.from === selected).map((m) => [m.to, m]) : []);
    const check = state.board.indexOf(state.turn === "w" ? "K" : "k");
    const inCheck = mode === "play" || mode === "mate" ? C.inCheck(state) : false;
    squares.forEach((b, i) => {
      const p = state.board[i];
      const cls = [`cb ${(Math.floor(i / 8) + (i % 8)) % 2 ? "dark" : "light"}`];
      if (p) cls.push(C.colourOf(p) === "w" ? "pw" : "pb");
      if (i === selected) cls.push("sel");
      if (drag && drag.ghost && i === drag.from) cls.push("lifted");
      if (targets.has(i)) cls.push(p || targets.get(i).ep ? "hit" : "dot");
      if (last && (i === last.from || i === last.to)) cls.push("last");
      if (inCheck && i === check) cls.push("check");
      if (stars.includes(i)) cls.push("star");
      if (i === hintAt) cls.push("look");
      b.className = cls.join(" ");
      b.textContent = p ? GLYPH[p.toUpperCase()] + "︎" : stars.includes(i) ? "⭐" : "";
      const name = p ? `${C.colourOf(p) === "w" ? "white" : "black"} ${C.NAMES[p.toUpperCase()]}` : stars.includes(i) ? "a star" : "empty";
      b.setAttribute("aria-label", `${C.sqName(i)}: ${name}${targets.has(i) ? ", you can move here" : ""}`);
    });
  }

  /* ---------- Meet the pieces ---------- */

  function startHunt(kind) {
    hunt = C.starHunt(kind, rand);
    state = { board: Array(64).fill(""), turn: "w", castle: null, ep: -1, half: 0, full: 1 };
    state.board[hunt.start] = kind;
    stars = hunt.stars.slice();
    moves = 0;
    selected = hunt.start;
    last = null;
    hintAt = -1;
    options.replaceChildren(...PIECE_BUTTONS.map(([k, label]) => {
      const b = el("button", { type: "button", className: "btn small" + (k === kind ? "" : " ghost"), textContent: label });
      b.setAttribute("aria-pressed", String(k === kind));
      b.addEventListener("click", () => startHunt(k));
      return b;
    }));
    const again = el("button", { type: "button", className: "btn ghost small", textContent: "New stars 🔄" });
    again.addEventListener("click", () => startHunt(kind));
    actions.replaceChildren(again);
    line.textContent = `${C.TIPS[kind]} Collect the ⭐ stars!`;
    draw();
  }

  function huntMove(m) {
    state = C.makeMove(state, m);
    state.turn = "w"; // only one piece: it's always your turn
    moves += 1;
    last = m;
    selected = m.to;
    if (stars.includes(m.to)) {
      stars = stars.filter((s) => s !== m.to);
      if (!stars.length) {
        root.GamesUI.celebrate();
        say(line, `🎉 All the stars in ${moves} moves! Try another piece, or tap New stars.`);
        root.GamesUI.inSight(actions);
        selected = -1;
      } else say(line, `⭐ Got one! ${stars.length} to go.`);
    } else line.textContent = `${C.TIPS[m.piece]} ${stars.length} star${stars.length === 1 ? "" : "s"} to go.`;
    draw();
  }

  /* ---------- Mate in one ---------- */

  function startPuzzle(n) {
    puzzle = (n + C.PUZZLES.length) % C.PUZZLES.length;
    state = C.fromFEN(C.PUZZLES[puzzle].fen);
    selected = -1;
    last = null;
    stars = [];
    hintAt = -1;
    options.replaceChildren(el("span", { className: "puzzle-count", textContent: `Puzzle ${puzzle + 1} of ${C.PUZZLES.length} · ✅ ${solved.size} solved` }));
    const hint = el("button", { type: "button", className: "btn ghost small", textContent: "💡 Hint" });
    const prev = el("button", { type: "button", className: "btn ghost small", textContent: "◀ Puzzle", "aria-label": "Previous puzzle" });
    const next = el("button", { type: "button", className: "btn ghost small", textContent: "Puzzle ▶", "aria-label": "Next puzzle" });
    hint.addEventListener("click", () => {
      if (busy) return;
      if (C.status(state) === "checkmate") return say(line, "You've solved this one! ✅ Tap Puzzle ▶ for the next.");
      hintAt = C.matingMoves(state)[0].from;
      say(line, `💡 ${C.PUZZLES[puzzle].tip} Look at the glowing piece.`);
      draw();
    });
    prev.addEventListener("click", () => !busy && startPuzzle(puzzle - 1));
    next.addEventListener("click", () => !busy && startPuzzle(puzzle + 1));
    actions.replaceChildren(prev, hint, next);
    line.textContent = "White to move. Find the move that checkmates Black: the king is attacked and has nowhere to go!";
    draw();
  }

  function mateMove(m) {
    const after = C.makeMove(state, m);
    state = after;
    last = m;
    selected = -1;
    hintAt = -1;
    if (C.status(after) === "checkmate") {
      solved.add(puzzle);
      root.GamesUI.celebrate();
      say(line, `✅ Checkmate! ${C.describe(m)}. 🎉 Tap Puzzle ▶ for the next one.`);
      root.GamesUI.inSight(actions);
      options.firstChild.textContent = `Puzzle ${puzzle + 1} of ${C.PUZZLES.length} · ✅ ${solved.size} solved`;
      draw();
      return;
    }
    say(line, C.inCheck(after) ? "Check, but not checkmate: Black's king can still escape. Try again!" : "Not checkmate yet: that doesn't attack Black's king. Try again!");
    draw();
    busy = true;
    root.setTimeout(() => {
      busy = false;
      if (mode === "mate") {
        state = C.fromFEN(C.PUZZLES[puzzle].fen);
        last = null;
        draw();
      }
    }, 1200);
  }

  /* ---------- Play Botty ---------- */

  function startGame() {
    state = C.fromFEN(C.START);
    past = [];
    selected = -1;
    last = null;
    stars = [];
    hintAt = -1;
    options.replaceChildren(...Object.entries(C.BOTTIES).map(([k, v]) => {
      const b = el("button", { type: "button", className: "btn small" + (k === botty ? "" : " ghost"), textContent: v.label });
      b.setAttribute("aria-pressed", String(k === botty));
      b.addEventListener("click", () => {
        if (busy) return;
        botty = k;
        startGame();
      });
      return b;
    }));
    const undo = el("button", { type: "button", className: "btn ghost small", textContent: "↩️ Take back" });
    const fresh = el("button", { type: "button", className: "btn ghost small", textContent: "New game 🔄" });
    undo.addEventListener("click", takeBack);
    fresh.addEventListener("click", () => !busy && startGame());
    actions.replaceChildren(undo, fresh);
    line.textContent = `You're White, ${C.BOTTIES[botty].label} is Black. Drag a piece, or tap it and then a square.`;
    draw();
  }

  function over() {
    const st = C.status(state);
    if (st === "play") return false;
    if (st === "checkmate" && state.turn === "b") root.GamesUI.celebrate();
    if (st === "checkmate") say(line, state.turn === "b" ? "♚ Checkmate! 🎉 You beat Botty!" : "♚ Checkmate. Botty wins this one! Tap New game for a rematch.");
    else if (st === "stalemate") say(line, "Stalemate! The side to move has no legal move but isn't in check. It's a draw. 🤝");
    else say(line, "It's a draw. 🤝 Not enough pieces left to checkmate (or 50 moves with no capture).");
    root.GamesUI.inSight(actions);
    return true;
  }

  function playMove(m) {
    past.push(state);
    state = C.makeMove(state, m);
    last = m;
    selected = -1;
    draw();
    if (over()) return;
    busy = true;
    line.textContent = `${C.inCheck(state) ? "Check! " : ""}Botty is thinking… 🤔`;
    root.setTimeout(() => {
      const reply = C.bottyMove(state, botty, rand);
      busy = false;
      if (mode !== "play" || !reply) return;
      state = C.makeMove(state, reply);
      last = reply;
      draw();
      if (!over()) say(line, `Botty: ${C.describe(reply)}.${C.inCheck(state) ? " Check! Protect your king." : " Your move."}`);
    }, 250);
  }

  function takeBack() {
    if (busy || !past.length) return;
    state = past.pop();
    last = null;
    selected = -1;
    draw();
    line.textContent = "Taken back. Try a different move!";
  }

  /* ---------- Tapping ---------- */

  function yourTurn() {
    if (busy || !state) return false;
    if (mode === "meet") return stars.length > 0;
    if (mode === "mate") return C.status(state) !== "checkmate";
    return state.turn === "w" && C.status(state) === "play";
  }
  const isMine = (i) => Boolean(state.board[i]) && C.colourOf(state.board[i]) === "w";

  function tap(i) {
    if (!yourTurn()) return;
    const mine = isMine(i);
    if (selected >= 0) {
      const m = C.legalMoves(state).find((x) => x.from === selected && x.to === i);
      if (m) {
        if (mode === "meet") huntMove(m);
        else if (mode === "mate") mateMove(m);
        else playMove(m);
        return;
      }
      const why = mine ? "" : C.whyNot(state, selected, i);
      if (why) return say(line, why); // the piece stays picked, to try another square
    }
    if (mine) {
      selected = i;
      const why = C.whyNot(state, i);
      if (why) line.textContent = why;
    } else if (mode !== "meet") selected = -1;
    draw();
  }

  /* ---------- Dragging: the same as tapping the piece, then the square where it lands ---------- */

  const squareAt = (e) => squares.indexOf(document.elementFromPoint(e.clientX, e.clientY));
  board.addEventListener("pointerdown", (e) => {
    dropped = false;
    const i = squareAt(e);
    if (drag || i < 0 || e.button > 0 || !yourTurn() || !isMine(i)) return;
    drag = { id: e.pointerId, from: i, x: e.clientX, y: e.clientY, ghost: null };
    // Followed on the whole page: a mouse may leave the board and come back.
    for (const ev of ["pointermove", "pointerup", "pointercancel"]) document.addEventListener(ev, carry);
  });
  function carry(e) {
    if (e.pointerId !== drag.id) return;
    const side = squares[0].offsetWidth;
    if (e.type === "pointermove") {
      if (!drag.ghost) {
        if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < side / 3) return; // a finger that shakes while it taps
        const { from } = drag;
        if (selected !== from) tap(from);
        drag.ghost = el("span", { className: "cb pw ghost-piece", "aria-hidden": "true", textContent: squares[from].textContent });
        drag.ghost.style.width = `${side}px`;
        stage.append(drag.ghost);
        draw();
      }
      drag.ghost.style.left = `${e.clientX - side / 2}px`;
      drag.ghost.style.top = `${e.clientY - side * (e.pointerType === "touch" ? 0.9 : 0.5)}px`; // a finger would hide it
      return;
    }
    for (const ev of ["pointermove", "pointerup", "pointercancel"]) document.removeEventListener(ev, carry);
    const { from, ghost } = drag;
    drag = null;
    if (!ghost) return; // a tap: its click comes next
    ghost.remove();
    draw();
    dropped = true;
    const to = squareAt(e);
    if (e.type === "pointerup" && to >= 0 && to !== from && selected === from) tap(to);
  }

  stage.replaceChildren(el("div", { className: "row-buttons chess-modes" }, ...Object.values(modeButtons)), options, line, board, actions);
  setMode("meet");
  root.ChessGame = { mode: () => mode, state: () => state, stars: () => stars.slice(), puzzle: () => puzzle, solved: () => solved.size, busy: () => busy, tap }; // hooks for tests
})(typeof window !== "undefined" ? window : undefined);
