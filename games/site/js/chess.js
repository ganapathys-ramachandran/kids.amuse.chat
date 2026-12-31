// Chess corner: ♞ Meet the pieces (collect stars to learn how each piece moves), 🧩 Mate in one
// (puzzles), and 🤖 Play Botty (a full game against Gentle or Clever Botty, or 👫 two people
// on one screen). Tap a piece, then a square, or drag it there.
// Nothing is saved.
(function (root) {
  "use strict";
  const C = root.ChessLogic;
  const { el, rand, say } = root.GamesUI;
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
  const { board, draw: show } = root.ChessBoard.create({ stage, canLift: (i) => yourTurn() && isMine(i), tap });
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
  // Play Botty
  let botty = "gentle"; // or "two": two people, White and Black in turn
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

  const draw = () => show({ state, selected, last, stars, look: hintAt, check: mode !== "meet" });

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
    options.replaceChildren(...[...Object.entries(C.BOTTIES).map(([k, v]) => [k, v.short]), ["two", "👫 Two of us"]].map(([k, label]) => {
      const b = el("button", { type: "button", className: "btn small" + (k === botty ? "" : " ghost"), textContent: label });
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
    const hint = el("button", { type: "button", className: "btn ghost small", textContent: "💡 Hint" });
    hint.addEventListener("click", advise);
    undo.addEventListener("click", takeBack);
    fresh.addEventListener("click", () => !busy && startGame());
    actions.replaceChildren(hint, undo, fresh);
    line.textContent = botty === "two" ? `Sit side by side. One is White, one is Black. ${whose()}` : `You're White, ${C.BOTTIES[botty].label} is Black. Drag a piece, or tap it and then a square.`;
    draw();
  }

  const whose = () => (state.turn === "w" ? "⚪ White's turn." : "⚫ Black's turn.");

  /** 💡 First the piece to move, so there's still something to find; asked again, the square, too. */
  function advise() {
    if (!yourTurn()) return;
    const m = C.advice(state);
    const again = hintAt === m.from;
    hintAt = m.from;
    selected = again ? m.from : -1;
    say(line, again ? `💡 I'd try the ${C.describe(m)}.` : `💡 I'd move the glowing ${C.NAMES[m.piece.toUpperCase()]}. Where to? Tap Hint again, and I'll tell you.`);
    draw();
  }

  function over() {
    const st = C.status(state);
    if (st === "play") return false;
    const two = botty === "two";
    if (st === "checkmate" && (two || state.turn === "b")) root.GamesUI.celebrate();
    if (st === "checkmate" && two) say(line, `♚ Checkmate! 🎉 ${state.turn === "b" ? "White" : "Black"} wins. Shake hands, and swap sides?`);
    else if (st === "checkmate") say(line, state.turn === "b" ? "♚ Checkmate! 🎉 You beat Botty!" : "♚ Checkmate. Botty wins this one! Tap New game for a rematch.");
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
    hintAt = -1;
    draw();
    if (over()) return;
    if (botty === "two") return say(line, `${whose()} ${C.inCheck(state) ? "Check! Protect your king." : `(${C.describe(m)}.)`}`);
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
    hintAt = -1;
    draw();
    line.textContent = `Taken back. ${botty === "two" ? whose() : "Try a different move!"}`;
  }

  /* ---------- Tapping ---------- */

  function yourTurn() {
    if (busy || !state) return false;
    if (mode === "meet") return stars.length > 0;
    if (mode === "mate") return C.status(state) !== "checkmate";
    return (botty === "two" || state.turn === "w") && C.status(state) === "play";
  }
  const isMine = (i) => Boolean(state.board[i]) && C.colourOf(state.board[i]) === (mode === "play" ? state.turn : "w");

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
      if (!mine) return say(line, C.whyNot(state, selected, i) || C.nudge(state, selected, i)); // the piece stays picked, to try another square
    }
    if (!mine) return say(line, C.nudge(state, -1, i));
    selected = i;
    const why = C.whyNot(state, i);
    if (why) line.textContent = why;
    draw();
  }

  stage.replaceChildren(el("div", { className: "row-buttons chess-modes" }, ...Object.values(modeButtons)), options, line, board, actions);
  setMode("meet");
  root.ChessGame = { mode: () => mode, state: () => state, stars: () => stars.slice(), puzzle: () => puzzle, solved: () => solved.size, busy: () => busy, tap }; // hooks for tests
})(typeof window !== "undefined" ? window : undefined);
