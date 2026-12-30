// Learn chess: eight lessons with Botty. Each one is a few things to try on the board, then a little game against Botty, who is always the other player.
// Tap a piece, then a square, or drag it there. Nothing is saved.
(function (root) {
  "use strict";
  const C = root.ChessLogic;
  const L = root.LearnChessLogic;
  const { el, rand, say, inSight } = root.GamesUI;

  const stage = document.getElementById("game");
  const line = el("p", { className: "bot-line above", "aria-live": "polite" });
  const actions = el("div", { className: "row-buttons" });
  const button = (label, press) => {
    const b = el("button", { type: "button", className: "btn ghost small", textContent: label });
    b.addEventListener("click", press);
    return b;
  };

  let lesson = L.LESSONS[0];
  let step = 0; // which part of the talk; lesson.talk.length is the little game
  let state = null;
  let selected = -1;
  let last = null;
  let look = -1; // the glowing square
  let done = false; // this step's move is made, or the game is over
  let waiting = 0; // Botty is thinking (a timer)
  let past = [];
  let warned = ""; // the move Botty has already warned about: the second time, it goes
  const won = new Set();

  const inGame = () => step === lesson.talk.length;
  const goals = () => (inGame() || done ? [] : (lesson.talk[step].goal || []).map(C.sqIndex));
  const yours = (i) => C.colourOf(state.board[i]) === "w";
  const yourTurn = () => !done && !waiting && state.turn === "w" && (inGame() || goals().length > 0);

  const { board, draw: show } = root.ChessBoard.create({ stage, canLift: (i) => yourTurn() && yours(i), tap });
  const draw = () => show({ state, selected, last, look, stars: goals().filter((i) => !state.board[i]), check: true });

  const tabs = L.LESSONS.map((l) => {
    const b = button("", () => open(l));
    b.append(el("span", { "aria-hidden": "true", textContent: l.icon + (l.icon.length === 1 ? "\uFE0E" : "") }), el("small", { "aria-hidden": "true" }));
    return b;
  });

  function open(l) {
    lesson = l;
    go(0);
  }

  function go(n) {
    root.clearTimeout(waiting);
    waiting = 0;
    step = n;
    const part = inGame() ? lesson.game : lesson.talk[step];
    state = L.position(part.fen);
    selected = look = -1;
    last = null;
    done = false;
    past = [];
    warned = "";
    L.LESSONS.forEach((l, i) => {
      tabs[i].className = "btn small" + (l === lesson ? "" : " ghost");
      tabs[i].setAttribute("aria-pressed", String(l === lesson));
      tabs[i].setAttribute("aria-label", `Lesson ${i + 1}: ${l.name}${won.has(l.id) ? ", done" : ""}`);
      tabs[i].lastChild.textContent = won.has(l.id) ? "✅" : String(i + 1);
    });
    say(line, part.say);
    buttons();
    draw();
  }

  function buttons() {
    const next = L.LESSONS[L.LESSONS.indexOf(lesson) + 1];
    const main = (label, press) => {
      const b = button(label, press);
      b.className = "btn small";
      return b;
    };
    if (!inGame()) {
      const ready = done || !goals().length;
      const on = step + 1 === lesson.talk.length ? "Play Botty ▶" : "Next ▶";
      actions.replaceChildren(...(ready ? [main(on, () => go(step + 1))] : [button("💡 Show me", showMe), button("To the game ▶", () => go(lesson.talk.length))]));
    } else if (done && won.has(lesson.id) && next) actions.replaceChildren(main(`Next: ${next.name} ▶`, () => open(next)), button("Again 🔄", () => go(step)));
    else actions.replaceChildren(button("💡 Hint", showMe), button("↩️ Take back", takeBack), button("Again 🔄", () => go(step)));
  }

  function showMe() {
    if (waiting) return;
    if (done) return say(line, "This game is over. Tap Again for a new one, or Take back to try another way.");
    const m = inGame() ? L.hint(lesson.game.kind, state) : C.legalMoves(state).find((x) => goals().includes(x.to));
    look = m.to;
    selected = m.from;
    say(line, `💡 How about this? Your ${C.NAMES[m.piece.toUpperCase()]} to the glowing square.`);
    draw();
  }

  function takeBack() {
    if (!past.length) return say(line, "Nothing to take back yet. It's your move!");
    root.clearTimeout(waiting);
    waiting = 0;
    state = past.pop();
    selected = look = -1;
    last = null;
    done = false;
    warned = "";
    say(line, "Taken back. Try another way!");
    buttons();
    draw();
  }

  /* ---------- A move ---------- */

  function tryIt(m) { // in the talk: only the move Botty asked for is made, so nobody gets lost
    if (!goals().includes(m.to)) {
      say(line, `Yes, your ${C.NAMES[m.piece.toUpperCase()]} may go there! But first, ${state.board[goals()[0]] ? "take the piece I asked for" : "try the star ⭐"}.`);
      return;
    }
    state = C.makeMove(state, m);
    last = m;
    selected = look = -1;
    done = true;
    say(line, ["Yes! 🎉", "That's it! 👏", "Lovely move! 🌟"][step % 3] + (step + 1 === lesson.talk.length ? " Ready for a little game?" : ""));
    buttons();
    draw();
  }

  function move(m) {
    const { kind } = lesson.game;
    const care = L.careful(kind, state, m);
    const name = `${m.from}-${m.to}`;
    if (care && warned !== name) {
      warned = name;
      look = m.to;
      say(line, `${care} Tap it again if you're sure.`);
      return draw();
    }
    past.push(state);
    warned = "";
    state = L.play(kind, state, m);
    last = m;
    selected = look = -1;
    if (over()) return;
    if (state.turn === "w") {
      say(line, "My pawns are stuck! It's your turn again.");
      return draw();
    }
    say(line, `${C.inCheck(state) ? "Check! " : ""}Hmm, let me think… 🤔`);
    draw();
    waiting = root.setTimeout(() => {
      waiting = 0;
      const back = L.reply(kind, state, rand);
      state = L.play(kind, state, back);
      last = back;
      if (over()) return;
      say(line, `My ${C.describe(back)}.${C.inCheck(state) ? " Check! Look after your king." : " Your turn!"}`);
      draw();
    }, 600);
  }

  const WON = { race: "Your pawn is across! 🎉 You win! (In the real game, it turns into a queen.)", hunt: "You caught every pawn! 🎉 You win!", mate: "Checkmate! 🎉 You win!", whole: "Checkmate! 🎉 You beat me, and you know chess now!" };
  const LOST = { race: "My pawn got across. Good game! Take back, or play again?", hunt: "This one's mine. So close! Take back, or play again?", mate: "Oh! That's the end. Shall we try again?", whole: "Checkmate, this one's mine. Good game! Take back, or play again?" };
  function over() {
    const { kind } = lesson.game;
    const who = L.outcome(kind, state);
    if (!who) return false;
    done = true;
    const mate = kind === "race" && state.board.includes("K") && C.status(state) === "checkmate";
    if (who === "w") {
      won.add(lesson.id);
      const i = L.LESSONS.indexOf(lesson);
      tabs[i].lastChild.textContent = "✅";
      tabs[i].setAttribute("aria-label", `Lesson ${i + 1}: ${lesson.name}, done`);
      root.GamesUI.celebrate();
      say(line, mate ? WON.mate : WON[kind]);
    } else say(line, who === "b" ? (mate ? LOST.whole : LOST[kind]) : "A draw: nobody wins, nobody loses. 🤝 Take back, or play again?");
    buttons();
    draw();
    inSight(actions);
    return true;
  }

  function tap(i) {
    if (!yourTurn()) return;
    if (selected >= 0) {
      const m = C.legalMoves(state).find((x) => x.from === selected && x.to === i);
      if (m) return inGame() ? move(m) : tryIt(m);
      if (!yours(i)) return say(line, C.whyNot(state, selected, i) || C.nudge(state, selected, i)); // the piece stays picked, to try another square
    } else if (!yours(i)) return say(line, C.nudge(state, -1, i));
    look = -1;
    selected = i;
    const stuck = C.whyNot(state, i);
    if (stuck) say(line, stuck);
    draw();
  }

  stage.replaceChildren(el("div", { className: "row-buttons chess-lessons", role: "group", "aria-label": "Lessons" }, ...tabs), line, board, actions);
  go(0);
  root.LearnChess = { lesson: () => lesson.id, step: () => step, state: () => state, done: () => done, waiting: () => Boolean(waiting), won: () => [...won], tap }; // hooks for tests
})(typeof window !== "undefined" ? window : undefined);
