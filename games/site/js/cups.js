// Pallanguzhi: lift a cup, drop one in each, win what lies beyond an empty one. Against Botty, or two people passing one phone.
(function (root) {
  "use strict";
  const C = root.CupsLogic;
  const { el, rand, sleep, say } = root.GamesUI;
  const TEAMS = {
    botty: { label: "You and Botty", who: [["🧒", "You"], ["🤖", "Botty"]] },
    two: { label: "Two players", who: [["🐘", "Elephant"], ["🦚", "Peacock"]] },
  };
  const stage = document.getElementById("game");
  let state = null;
  let team = "botty";
  let starter = 0;
  let busy = false;
  let run = 0; // a new game stops whatever still moves
  let cells = [];

  const small = (text, props) => el("button", { type: "button", className: "btn ghost small", textContent: text, ...props });
  const levels = {};
  for (const [k, v] of Object.entries(C.LEVELS)) (levels[k] = small(v.label)).addEventListener("click", () => begin(k, team, 0));
  const teams = {};
  for (const [k, t] of Object.entries(TEAMS)) (teams[k] = small(t.who.map(([face]) => face).join(""), { "aria-label": t.label })).addEventListener("click", () => begin(state.level, k, 0));
  const line = el("p", { className: "bot-line above", "aria-live": "polite" });
  const piles = [0, 1].map((w) => el("p", { className: `cups-pile side-${w}` }));
  const board = el("div", { className: "cups", role: "group", "aria-label": "Pallanguzhi board" });
  const hint = small("💡 Hint");
  const again = small("New 🔄", { "aria-label": "New game" });

  const face = (w) => TEAMS[team].who[w][0];
  const name = (w) => TEAMS[team].who[w][1];
  const kid = (w) => team === "botty" && w === 0;
  const many = (n) => `${n} cowrie${n === 1 ? "" : "s"}`;

  function press(group, on) {
    for (const [k, b] of Object.entries(group)) {
      b.classList.toggle("ghost", k !== on);
      b.setAttribute("aria-pressed", String(k === on));
    }
  }

  // The cowries in a cup: as many as there are, up to twelve, and always the number.
  function fill(i, n) {
    const c = cells[i];
    c.querySelector(".cowries").replaceChildren(...Array.from({ length: Math.min(n, 12) }, () => el("i")));
    c.querySelector("b").textContent = String(n);
    c.classList.toggle("none", n === 0);
    c.setAttribute("aria-label", `${kid(C.side(state, i)) ? "Your" : `${name(C.side(state, i))}'s`} cup ${(i % state.n) + 1}: ${n || "empty"}`);
  }
  function pile(won) {
    piles.forEach((p, w) => { p.textContent = `${face(w)} 🐚 ${won[w]}`; p.setAttribute("aria-label", `${name(w)}: ${many(won[w])} won`); });
  }
  function mark(cls, i) {
    for (const c of cells) c.classList.remove(cls);
    if (i !== undefined) cells[i].classList.add(cls);
  }
  function ready() {
    const mine = !state.over && !busy ? C.moves(state) : [];
    cells.forEach((c, i) => c.classList.toggle("can", mine.includes(i)));
    piles.forEach((p, w) => p.classList.toggle("turn", !state.over && state.turn === w));
    hint.disabled = state.over || busy;
  }

  function begin(level, who, first) {
    run += 1;
    busy = false;
    team = who;
    starter = first;
    state = C.newGame(level, first);
    press(levels, level);
    press(teams, team);
    cells = state.cups.map((n, i) => {
      const c = el("button", { type: "button", className: `cup side-${C.side(state, i)}`, "data-i": String(i) }, el("span", { className: "cowries", "aria-hidden": "true" }), el("b"));
      c.addEventListener("click", () => tap(i));
      return c;
    });
    state.cups.forEach((n, i) => fill(i, n));
    board.className = `cups wide-${state.n}`;
    board.replaceChildren(...cells.slice(state.n).reverse(), ...cells.slice(0, state.n)); // the far row runs the other way
    pile(state.won);
    line.textContent = team === "botty" ? (first === 0 ? "Tap one of your cups, at the bottom. Drop one cowrie in each cup, going round!" : "Botty starts this time.")
      : `${face(0)} has the bottom row, ${face(1)} the top one. ${face(first)} starts!`;
    ready();
    if (team === "botty" && first === 1) botty(run);
  }

  async function show(steps, me) {
    let k = 0;
    for (const s of steps) {
      const slow = Math.max(70, 260 - k * 5); // a long turn gets quicker
      k += 1;
      const n = Number(cells[s.at].querySelector("b").textContent);
      if (s.do === "lift") {
        mark("hand", s.at);
        await sleep(slow * 1.4);
        if (me !== run) return false;
        fill(s.at, 0);
      } else if (s.do === "drop") {
        fill(s.at, n + 1);
        mark("hand", s.at);
      } else {
        mark("hand");
        mark("gap", s.empty);
        mark("won", s.at);
        await sleep(650);
        if (me !== run) return false;
        fill(s.at, 0);
      }
      await sleep(slow);
      if (me !== run) return false;
    }
    for (const c of ["hand", "gap", "won"]) mark(c);
    return true;
  }

  function result(r, w) {
    const who = kid(w) ? "You" : name(w);
    if (r.tired) return `${face(w)} Round and round! A tired hand. Nothing won this time.`;
    return r.prize ? `${face(w)} An empty cup! ${who} won what lay beyond it: ${many(r.prize)}.` : `${face(w)} An empty cup, and nothing beyond it. Oh well!`;
  }

  async function go(i, me) {
    const w = state.turn;
    const r = C.play(state, i);
    busy = true;
    mark("glow");
    ready();
    const done = await show(r.steps, me);
    if (!done) return "";
    state = r.state;
    busy = false;
    if (state.over) state.cups.forEach((n, k) => fill(k, n));
    pile(state.won);
    ready();
    let words = result(r, w);
    if (state.over) {
      const win = C.winner(state);
      if (state.left) words += " Everyone keeps their own side.";
      words += win === "both" ? ` ${state.won[0]} each! Well shared. 🤝` : kid(win) ? ` You win, ${state.won[0]} to ${state.won[1]}! 🎉` : ` ${face(win)} ${name(win)} wins, ${state.won[win]} to ${state.won[1 - win]}! ${team === "botty" ? "Rematch?" : "🎉"}`;
      if (win !== "both" && !(team === "botty" && win === 1)) root.GamesUI.celebrate();
    } else if (team === "two") words += ` ${face(state.turn)}'s turn.`;
    say(line, words);
    return words;
  }

  async function botty(me) {
    busy = true;
    ready();
    await sleep(900);
    if (me !== run) return;
    await go(C.pick(state, rand), me);
    if (me === run && !state.over) line.textContent += " Your turn!";
  }

  async function tap(i) {
    if (busy || state.over) return;
    if (C.side(state, i) !== state.turn) return say(line, kid(state.turn) ? "That's one of Botty's cups. Yours are at the bottom." : `${face(state.turn)} has the ${state.turn ? "top" : "bottom"} row.`);
    if (!state.cups[i]) return say(line, "Nothing in that cup. Try another one!");
    const me = run;
    await go(i, me);
    if (me === run && !state.over && team === "botty") await botty(me);
  }

  hint.addEventListener("click", () => {
    if (busy || state.over) return;
    const { prize, cups } = C.best(state);
    mark("glow", cups[0]);
    say(line, prize ? `The glowing cup wins ${many(prize)}. Can you see why?` : "No cup wins anything this time. Any cup will do!");
  });
  again.addEventListener("click", () => begin(state.level, team, state.over ? 1 - starter : 0)); // the other one starts the next game

  stage.replaceChildren(
    el("div", { className: "row-buttons" }, ...Object.values(levels), el("span", { className: "teams", role: "group", "aria-label": "Who is playing?" }, ...Object.values(teams))),
    line, piles[1], board, piles[0],
    el("div", { className: "row-buttons" }, hint, again)
  );
  begin("easy", "botty", 0);
  root.GamesUI.boardKeys(board);
  root.CupsGame = { state: () => state, busy: () => busy }; // hooks for tests
})(typeof window !== "undefined" ? window : undefined);
