// Memory match: flip two cards and find the pairs: twins of the tiffin gang, who say hello, or things that belong together (key and lock). Alone, or two or three people passing one phone.
(function (root) {
  "use strict";
  const G = root.GamesLogic;
  const { el, rand, sleep, starsText, say } = root.GamesUI;

  const stage = document.getElementById("game");
  const board = root.GamesUI.boardKeys(el("div", { className: "memory", role: "group", "aria-label": "Memory cards" }));
  const line = el("p", { className: "bot-line", "aria-live": "polite" });
  const again = el("button", { type: "button", className: "btn", textContent: "Play again 🔄", hidden: true });
  let state;
  let cards = [];
  let busy = false;
  let team = G.newTeam(1);
  let level = "Beginner";
  let partners = false; // things that belong together, instead of twins
  let games = 0;
  let first = 0; // who starts, when people play together

  // Who plays: the buttons show it, so nobody has to read.
  const teams = [1, 2, 3].map((n) => {
    const label = n === 1 ? "🧒" : G.PEOPLE.slice(0, n).map((p) => p.token).join("");
    const b = el("button", { type: "button", className: "btn small", textContent: label, "aria-label": ["Just me", "Two players", "Three players"][n - 1] });
    b.addEventListener("click", () => {
      if (!busy) start(n, 0);
    });
    return b;
  });
  const levels = Object.keys(G.MEMORY_LEVELS).map((name) => {
    const b = el("button", { type: "button", className: "btn small", textContent: name });
    b.addEventListener("click", () => {
      if (busy) return;
      level = name;
      start(team.pairs.length, 0);
    });
    return b;
  });
  const kind = el("button", { type: "button", className: "btn small words", textContent: "🔑🔒 Partners" });
  kind.addEventListener("click", () => {
    if (busy) return;
    partners = !partners;
    start(team.pairs.length, 0);
  });
  const hello = (id) => (partners ? G.MEMORY_PARTNERS[id][4] : G.memoryHello(id));
  const scores = el("p", { className: "players" });
  const together = () => team.pairs.length > 1;

  function drawTeam() {
    for (const b of levels) {
      b.classList.toggle("ghost", b.textContent !== level);
      b.setAttribute("aria-pressed", String(b.textContent === level));
    }
    teams.forEach((b, i) => {
      const on = i + 1 === team.pairs.length;
      b.classList.toggle("ghost", !on);
      b.setAttribute("aria-pressed", String(on));
    });
    kind.classList.toggle("ghost", !partners);
    kind.setAttribute("aria-pressed", String(partners));
    scores.hidden = !together();
    scores.replaceChildren(...(together() ? team.pairs.map((n, i) => el("span", { className: i === team.turn ? "now" : "", textContent: `${G.PEOPLE[i].token} ${n}` })) : []));
  }

  function ending() {
    const best = G.leaders(team);
    const most = team.pairs[best[0]];
    const names = best.map((i) => `${G.PEOPLE[i].token} ${G.PEOPLE[i].name}`).join(" and ");
    return best.length > 1 ? `${names} found ${most} pairs each! 🎉 Well played, everyone.` : `${names} found ${most} pairs! 🎉 Well played, everyone.`;
  }

  function faceOf(id) {
    if (id === "botty") return el("span", { className: "botty", textContent: "🤖", "aria-hidden": "true" });
    return el("span", { className: `face face-${id}`, "aria-hidden": "true" }, el("span"), el("span"));
  }

  function draw() {
    cards.forEach((b, i) => {
      const up = state.up.includes(i) || state.matched.includes(i);
      const id = state.deck[i];
      const [thing, name] = partners ? G.partnerCard(state.deck, i) : [null, G.MEMORY_NAMES[id]];
      b.classList.toggle("up", up);
      b.classList.toggle("matched", state.matched.includes(i));
      if (up) b.replaceChildren(...(thing ? [el("span", { className: "thing", textContent: thing, "aria-hidden": "true" })] : [faceOf(id), el("span", { className: "name", textContent: name })]));
      else b.replaceChildren(el("span", { className: "back", textContent: "?", "aria-hidden": "true" }));
      b.setAttribute("aria-label", up ? `Card ${i + 1}: ${name}` : `Card ${i + 1}, face down`);
      b.disabled = state.matched.includes(i);
    });
  }

  async function tap(i) {
    if (busy) return;
    const { state: next, event } = G.flip(state, i);
    if (event === "ignored") return;
    state = next;
    draw();
    const who = G.PEOPLE[team.turn];
    if (event !== "miss") team = G.teamAfter(team, event); // after a miss the turn passes once the cards are back
    if (together()) drawTeam();
    if (event === "match") say(line, together() ? `${hello(state.deck[i])} ${who.token} ${who.name} gets another go!` : `${partners ? "🤝" : "👋"} ${hello(state.deck[i])}`);
    else if (event === "flip") line.textContent = `${partners ? "What goes with it?" : "Now find its partner…"}${together() ? "" : ` Moves: ${state.moves}`}`;
    else if (event === "miss") {
      line.textContent = `Not a pair. Remember where they are!${together() ? "" : ` Moves: ${state.moves}`}`;
      busy = true;
      await sleep(900);
      state = G.closeMiss(state);
      busy = false;
      draw();
      if (together()) {
        team = G.teamAfter(team, "miss");
        drawTeam();
        say(line, `${G.PEOPLE[team.turn].token} ${G.PEOPLE[team.turn].name}, your turn!`);
      }
    } else if (event === "done") {
      const pairs = state.deck.length / 2;
      root.GamesUI.celebrate();
      say(line, together() ? ending() : `${starsText(G.memoryStars(state.moves, pairs))} All ${pairs} pairs in ${state.moves} moves!`);
      again.hidden = false;
      root.GamesUI.inSight(again);
    }
  }

  function start(count, starter) {
    first = starter;
    team = G.newTeam(count, first);
    drawTeam();
    state = G.newMemory(rand, partners ? G.memoryPartners(G.MEMORY_LEVELS[level], rand) : G.memoryFaces(G.MEMORY_LEVELS[level], rand, !games));
    games++;
    const rows = state.deck.length / 4;
    board.style.setProperty("--rows", rows);
    board.style.setProperty("--room", { 3: "19rem", 4: "10.2rem", 5: "12rem" }[rows]); // what else is on the screen with the cards (styles.css)
    busy = false;
    again.hidden = true;
    cards = state.deck.map((_, i) => {
      const b = el("button", { type: "button", className: "card" });
      b.addEventListener("click", () => tap(i));
      return b;
    });
    board.replaceChildren(...cards);
    const p = G.PEOPLE[team.turn];
    line.textContent = together() ? `Pick an animal each. A pair means another go! ${p.token} ${p.name} starts.` : partners ? "Which two belong together? Tap a card." : "Tap a card to flip it.";
    draw();
    if (games > 1) root.GamesUI.inSight(board);
  }

  again.addEventListener("click", () => start(team.pairs.length, first + 1)); // the next one starts
  stage.replaceChildren(el("div", { className: "row-buttons levels" }, ...levels), el("div", { className: "row-buttons teams", role: "group", "aria-label": "Who is playing, and with which cards?" }, ...teams, kind), scores, board, line, el("div", { className: "row-buttons" }, again));
  start(1, 0);
  root.MemoryGame = { state: () => state, team: () => team, level: () => level, partners: () => partners }; // read-only hook for the browser tests
})(typeof window !== "undefined" ? window : undefined);
