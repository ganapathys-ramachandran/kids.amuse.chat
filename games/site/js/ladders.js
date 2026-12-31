// Snakes & Ladders: roll the die, climb the kind-deed ladders, slide down the oopsie snakes. Against Botty, who takes
// its turn by itself, or two to four people passing one phone: the button shows whose turn it is. Nothing saved.
(function (root) {
  "use strict";
  const L = root.LaddersLogic;
  const { el, rand, sleep, say } = root.GamesUI;
  const FACES = ["⚀", "⚁", "⚂", "⚃", "⚄", "⚅"];
  const SVG = "http://www.w3.org/2000/svg";
  const TEAM_NAMES = { botty: "You and Botty", two: "Two players", three: "Three players", four: "Four players" };

  const stage = document.getElementById("game");
  const boards = {};
  for (const [k, v] of Object.entries(L.BOARDS)) {
    const b = el("button", { type: "button", className: "btn ghost small", textContent: v.label });
    b.addEventListener("click", () => {
      if (!busy) begin(k, team);
    });
    boards[k] = b;
  }
  const teams = {}; // the buttons show who plays, so nobody has to read
  for (const [k, players] of Object.entries(L.TEAMS)) {
    const b = el("button", { type: "button", className: "btn ghost small", textContent: players.map((p) => L.PLAYERS[p].token).join(""), "aria-label": TEAM_NAMES[k] });
    b.addEventListener("click", () => {
      if (!busy) begin(state.board, k);
    });
    teams[k] = b;
  }
  const grid = el("div", { className: "ladders", role: "group", "aria-label": "Snakes and ladders board" });
  const die = el("span", { className: "die", "aria-hidden": "true", textContent: "🎲" });
  const roll = el("button", { type: "button", className: "btn", textContent: "🎲 Roll" });
  const again = el("button", { type: "button", className: "btn ghost small", textContent: "New 🔄", "aria-label": "New game" });
  const line = el("p", { className: "bot-line", "aria-live": "polite" });
  let state = null;
  let squares = new Map();
  let busy = false;
  let shown = {};
  let team = "botty";
  let first = 0; // who starts, when people play together

  function svg(tag, attrs) {
    const n = document.createElementNS(SVG, tag);
    for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, String(v));
    return n;
  }

  // A turn for a person: whose it is shows on the button.
  const together = () => team !== "botty";
  function ready() {
    roll.textContent = together() ? `${L.PLAYERS[state.turn].token} Roll 🎲` : "🎲 Roll";
    roll.disabled = false;
  }

  function begin(name, who, starter) {
    team = who;
    first = starter || 0;
    state = L.newGame(name, team, first, Math.random);
    shown = { ...state.pos };
    for (const [k, b] of Object.entries(teams)) {
      b.className = "btn small" + (k === team ? "" : " ghost");
      b.setAttribute("aria-pressed", String(k === team));
    }
    const B = L.BOARDS[name];
    const rows = B.size / B.cols;
    for (const [k, b] of Object.entries(boards)) {
      b.className = "btn small" + (k === name ? "" : " ghost");
      b.setAttribute("aria-pressed", String(k === name));
    }
    grid.className = `ladders cols-${B.cols}`;
    squares = new Map();
    const cells = [];
    for (let n = 1; n <= B.size; n++) {
      const { row, col } = L.coords(B, n);
      const kind = B.ladders[n] ? "up" : B.snakes[n] ? "down" : "";
      const c = el("div", { className: `sqr${(row + col) % 2 ? " alt" : ""}${kind ? ` ${kind}` : ""}`, "data-n": String(n) },
        el("small", { textContent: String(n) }), el("span", { className: "tokens" }));
      c.setAttribute("aria-label", `Square ${n}${kind === "up" ? `: ladder to ${B.ladders[n]}` : kind === "down" ? `: snake to ${B.snakes[n]}` : ""}`);
      cells[row * B.cols + col] = c;
      squares.set(n, c);
    }
    // Ladders and snakes drawn on top, in "square" units.
    const art = svg("svg", { class: "ladders-art", viewBox: `0 0 ${B.cols} ${rows}`, "aria-hidden": "true", preserveAspectRatio: "none" });
    const centre = (n) => {
      const { row, col } = L.coords(B, n);
      return [col + 0.5, row + 0.5];
    };
    for (const [a, b] of Object.entries(B.ladders)) {
      const [x1, y1] = centre(Number(a));
      const [x2, y2] = centre(b);
      const len = Math.hypot(x2 - x1, y2 - y1);
      const [nx, ny] = [(-(y2 - y1) / len) * 0.16, ((x2 - x1) / len) * 0.16];
      const g = svg("g", { class: "ladder" });
      g.append(svg("line", { x1: x1 + nx, y1: y1 + ny, x2: x2 + nx, y2: y2 + ny }), svg("line", { x1: x1 - nx, y1: y1 - ny, x2: x2 - nx, y2: y2 - ny }));
      for (let t = 0.12; t < 1; t += 0.6 / len + 0.04) {
        const [x, y] = [x1 + (x2 - x1) * t, y1 + (y2 - y1) * t];
        g.append(svg("line", { x1: x + nx, y1: y + ny, x2: x - nx, y2: y - ny }));
      }
      art.append(g);
    }
    for (const [a, b] of Object.entries(B.snakes)) {
      const [x1, y1] = centre(Number(a));
      const [x2, y2] = centre(b);
      const [mx, my] = [(x1 + x2) / 2 + (y2 - y1) * 0.25, (y1 + y2) / 2 - (x2 - x1) * 0.25];
      const g = svg("g", { class: "snake" });
      g.append(svg("path", { d: `M ${x1} ${y1} Q ${mx} ${my} ${x2} ${y2}` }), svg("circle", { cx: x1, cy: y1, r: 0.2 }));
      art.append(g);
    }
    grid.replaceChildren(...cells, art);
    ready();
    die.textContent = "🎲";
    const starts = L.PLAYERS[state.turn];
    line.textContent = together() ? `Pick an animal each and pass the phone. First to ${B.size} wins! ${starts.token} ${starts.name} starts.`
      : `You're 🧒, Botty is 🤖. First to square ${B.size} wins! Roll the die.`;
    place();
  }

  function place() {
    for (const c of squares.values()) c.querySelector(".tokens").replaceChildren();
    for (const who of state.players) {
      const n = shown[who];
      if (n > 0) squares.get(n).querySelector(".tokens").append(el("span", { textContent: L.PLAYERS[who].token }));
    }
    for (const c of squares.values()) c.classList.toggle("crowd", c.querySelector(".tokens").childElementCount > 1);
  }

  async function animate(m) {
    for (const n of m.path) {
      shown[m.who] = n;
      place();
      await sleep(170);
    }
    if (m.via) {
      await sleep(250);
      shown[m.who] = m.to;
      place();
    }
  }

  function describe(m) {
    const kid = m.who === "kid";
    const { token, name: plain } = L.PLAYERS[m.who];
    const name = `${token} ${plain}`; // the face from the board, for those who don't read yet
    const deed = L.noteAbout(plain, m.note);
    const bounce = m.bounced ? " Too far! Bounced back." : "";
    if (m.via === "ladder") return `${name} rolled ${m.roll}.${bounce} 🪜 ${deed}! Climb up to ${m.to}.`;
    if (m.via === "snake") return `${name} rolled ${m.roll}.${bounce} 🐍 Oops, ${kid ? deed.replace(/^You/, "you") : deed}! Slide down to ${m.to}.`;
    return `${name} rolled ${m.roll}.${bounce} Now on ${m.to}.`;
  }

  // `before` is what your own turn said: Botty's goes under it, or your good deed is gone before you have read it.
  async function turn(who, before = "") {
    const n = L.rollDie(rand);
    die.textContent = FACES[n - 1];
    const r = L.play(state, n);
    state = r.state;
    const m = r.move;
    await animate(m);
    const text = before + describe(m);
    say(line, text);
    root.GamesUI.inSight(line); // it's below the dice: on a small phone nobody saw who climbed or slid
    if (state.winner) {
      if (who !== "botty") root.GamesUI.celebrate();
      const { token, name } = L.PLAYERS[who];
      say(line, together() ? `${token} ${name} is at the top! 🎉 Well played, everyone. Another game?`
        : `${text} ${who === "kid" ? "🎉 You win! Well played!" : "🤖 Botty wins this time! Rematch?"}`);
      roll.disabled = true;
    }
    return text;
  }

  roll.addEventListener("click", async () => {
    if (busy || !state || state.winner || state.turn === "botty") return;
    busy = true;
    roll.disabled = true;
    const mine = await turn(state.turn);
    if (state.turn === "botty" && !state.winner) {
      await sleep(700);
      await turn("botty", `${mine}\n`);
    }
    busy = false;
    if (!state.winner) ready();
  });
  again.addEventListener("click", () => {
    if (!busy) begin(state.board, team, together() && state.winner ? first + 1 : first); // the next one starts
  });

  stage.replaceChildren(
    el("div", { className: "row-buttons" }, ...Object.values(boards)),
    el("div", { className: "row-buttons teams", role: "group", "aria-label": "Who is playing?" }, ...Object.values(teams)),
    grid,
    el("div", { className: "row-buttons ladders-controls" }, die, roll, again),
    line
  );
  begin("short", "botty");
  root.LaddersGame = { state: () => state, busy: () => busy, shown: () => ({ ...shown }) }; // hooks for tests
})(typeof window !== "undefined" ? window : undefined);
