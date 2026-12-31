// Three in a row, against Botty, or two people passing one phone. Whoever didn't start the last game starts the next one.
(function (root) {
  "use strict";
  const T = root.ThreeLogic;
  const { el, rand, sleep, say } = root.GamesUI;
  const TEAMS = {
    botty: { label: "You and Botty", button: "🧒🤖", who: [["🥭", "You"], ["🥥", "Botty"]] },
    two: { label: "Two players", button: "🐘🦚", who: [["🐘", "Elephant"], ["🦚", "Peacock"]] },
  };
  const PLACES = ["Top left", "Top middle", "Top right", "Middle left", "Centre", "Middle right", "Bottom left", "Bottom middle", "Bottom right"];
  const WHY = {
    win: "The glowing square wins!",
    block: "Look out! Someone is about to win. The glowing square stops it.",
    fork: "The glowing square gives you two ways to win at once. Only one can be blocked!",
    middle: "The middle is in four lines. No other square has so many.",
    safe: "The glowing square is a good one. Can you see why?",
  };
  const stage = document.getElementById("game");
  let state = null;
  let level = "easy";
  let team = "botty";
  let starter = 0;
  let busy = false;
  let run = 0; // a new game stops Botty's thinking
  let score = [0, 0, 0]; // this sitting only; the last one is for games nobody won

  const small = (text, props) => el("button", { type: "button", className: "btn ghost small", textContent: text, ...props });
  const levels = {};
  for (const [k, v] of Object.entries(T.LEVELS)) (levels[k] = small(v.label)).addEventListener("click", () => fresh(k, team));
  const teams = {};
  for (const [k, t] of Object.entries(TEAMS)) (teams[k] = small(t.button, { "aria-label": t.label })).addEventListener("click", () => fresh(level, k));
  const line = el("p", { className: "bot-line above", "aria-live": "polite" });
  const board = el("div", { className: "three", role: "group", "aria-label": "Three in a row board" });
  const cells = PLACES.map((_, i) => {
    const c = el("button", { type: "button", className: "three-cell", "data-i": String(i) });
    c.addEventListener("click", () => tap(i));
    return c;
  });
  const tally = el("p", { className: "three-score" });
  const hint = small("💡 Hint");
  const again = small("New 🔄", { "aria-label": "New game" });

  const face = (w) => TEAMS[team].who[w][0];
  const name = (w) => TEAMS[team].who[w][1];

  function press(group, on) {
    for (const [k, b] of Object.entries(group)) {
      b.classList.toggle("ghost", k !== on);
      b.setAttribute("aria-pressed", String(k === on));
    }
  }
  function draw() {
    const won = T.lineOf(state.cells) || [];
    cells.forEach((c, i) => {
      const w = state.cells[i];
      c.textContent = w === null ? "" : face(w);
      c.className = `three-cell${w === null ? "" : ` side-${w}`}${won.includes(i) ? " won" : ""}`;
      c.setAttribute("aria-label", `${PLACES[i]}: ${w === null ? "empty" : name(w)}${won.includes(i) ? ", in the winning line" : ""}`);
    });
    tally.textContent = `${face(0)} ${score[0]} · ${face(1)} ${score[1]} · 🤝 ${score[2]}`;
    tally.setAttribute("aria-label", `${name(0)}: ${score[0]}. ${name(1)}: ${score[1]}. Nobody: ${score[2]}.`);
    hint.disabled = busy || T.over(state);
  }

  function fresh(lv, who) {
    level = lv;
    team = who;
    score = [0, 0, 0];
    press(levels, level);
    press(teams, team);
    for (const b of Object.values(levels)) b.disabled = team === "two"; // the levels are Botty's
    begin(0);
  }
  function begin(first) {
    run += 1;
    busy = false;
    starter = first;
    state = T.newGame(first);
    draw();
    line.textContent = team === "two" ? `Three in a row wins: across, down or corner to corner. ${face(first)} starts!`
      : first === 0 ? `You're ${face(0)}. Tap a square! Three in a row wins: across, down or corner to corner.` : "Botty starts this time.";
    if (team === "botty" && first === 1) botty(run);
  }

  function ending() {
    if (!T.lineOf(state.cells)) {
      score[2] += 1;
      return "The board is full, and nobody has three. A draw! 🤝 Another one?";
    }
    const w = 1 - state.turn;
    score[w] += 1;
    if (team === "botty" && w === 1) return `${face(1)} Botty has three in a row. Look where it began. Another one?`;
    root.GamesUI.celebrate();
    return team === "two" ? `${face(w)} Three in a row! ${name(w)} wins! 🎉` : `${face(0)} Three in a row! You win! 🎉`;
  }
  function place(i) {
    state = T.play(state, i);
    const words = T.over(state) ? ending() : team === "two" ? `${face(state.turn)}'s turn.` : state.turn === 1 ? "Botty is thinking…" : `${face(1)} Botty has moved. Your turn!`;
    draw();
    return words;
  }

  async function botty(me) {
    busy = true;
    draw();
    await sleep(800);
    if (me !== run) return;
    busy = false;
    say(line, place(T.pick(state, level, rand)));
  }

  function tap(i) {
    if (busy) return;
    if (T.over(state)) return say(line, "This game is over. Tap New 🔄 for another one!");
    if (state.cells[i] !== null) return say(line, "That square is taken. Try an empty one!");
    say(line, place(i));
    if (team === "botty" && !T.over(state)) botty(run);
  }

  hint.addEventListener("click", () => {
    if (busy || T.over(state)) return;
    const { at, why } = T.hint(state);
    draw();
    cells[at].classList.add("glow");
    say(line, WHY[why]);
    root.GamesUI.inSight(line); // the words are above the board, and the button is below it
  });
  again.addEventListener("click", () => begin(T.over(state) ? 1 - starter : starter));

  board.replaceChildren(...cells);
  stage.replaceChildren(
    el("div", { className: "row-buttons" }, ...Object.values(levels), el("span", { className: "teams", role: "group", "aria-label": "Who is playing?" }, ...Object.values(teams))),
    line, board, tally,
    el("div", { className: "row-buttons" }, hint, again)
  );
  fresh("easy", "botty");
  root.GamesUI.boardKeys(board);
  root.ThreeGame = { state: () => state, busy: () => busy, score: () => score.slice() }; // hooks for tests
})(typeof window !== "undefined" ? window : undefined);
