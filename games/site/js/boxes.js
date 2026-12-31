// Dots and boxes, against Botty, or two people passing one phone. The picture is an SVG; over it lies one button for each line, in the
// shape of a diamond, so a finger always gets the line it is nearest to. Whoever didn't start the last game starts the next one.
(function (root) {
  "use strict";
  const B = root.BoxesLogic;
  const { el, rand, sleep, say } = root.GamesUI;
  const SVG = "http://www.w3.org/2000/svg";
  const UNIT = 20; // half a box, in the picture's own units
  const EDGE = 9; // round the outer dots
  const TEAMS = {
    botty: { label: "You and Botty", button: "🧒🤖", who: [["🥭", "You"], ["🥥", "Botty"]] },
    two: { label: "Two players", button: "🐘🦚", who: [["🐘", "Elephant"], ["🦚", "Peacock"]] },
  };
  const stage = document.getElementById("game");
  let state = null;
  let level = "easy";
  let team = "botty";
  let starter = 0;
  let last = -1; // the newest line is the thick one: that's how you see what Botty did
  let busy = false;
  let run = 0; // a new game stops Botty's thinking

  const small = (text, props) => el("button", { type: "button", className: "btn ghost small", textContent: text, ...props });
  const levels = {};
  for (const [k, v] of Object.entries(B.LEVELS)) (levels[k] = small(v.label)).addEventListener("click", () => fresh(k, team));
  const teams = {};
  for (const [k, t] of Object.entries(TEAMS)) (teams[k] = small(t.button, { "aria-label": t.label })).addEventListener("click", () => fresh(level, k));
  const line = el("p", { className: "bot-line above", "aria-live": "polite" });
  const board = el("div", { className: "boxes", role: "group", "aria-label": "Dots and boxes board" });
  const tally = el("p", { className: "boxes-score" });
  const hint = small("💡 Hint");
  const again = small("New 🔄", { "aria-label": "New game" });
  let marks = []; // the lines in the picture
  let homes = []; // the boxes: a square and a face
  let taps = []; // the buttons

  const face = (w) => TEAMS[team].who[w][0];
  const name = (w) => TEAMS[team].who[w][1];
  const boxes = (k) => `${k} ${k === 1 ? "box" : "boxes"}`;

  function press(group, on) {
    for (const [k, b] of Object.entries(group)) {
      b.classList.toggle("ghost", k !== on);
      b.setAttribute("aria-pressed", String(k === on));
    }
  }
  function shape(tag, props) {
    const e = document.createElementNS(SVG, tag);
    for (const [k, v] of Object.entries(props)) e.setAttribute(k, String(v));
    return e;
  }
  const spot = (half) => EDGE + half * UNIT;

  function build(n) {
    const side = 2 * n * UNIT + 2 * EDGE;
    const svg = shape("svg", { viewBox: `0 0 ${side} ${side}`, "aria-hidden": "true" });
    homes = state.boxes.map((_, b) => {
      const x = spot(2 * (b % n)), y = spot(2 * Math.floor(b / n));
      const back = shape("rect", { x, y, width: 2 * UNIT, height: 2 * UNIT });
      const who = shape("text", { x: x + UNIT, y: y + UNIT, "text-anchor": "middle", "dominant-baseline": "central" });
      svg.append(back, who);
      return { back, who };
    });
    const places = state.lines.map((_, i) => B.place(n, i));
    marks = places.map(({ x, y, flat }) => shape("line", { x1: spot(x - (flat ? 1 : 0)), y1: spot(y - (flat ? 0 : 1)), x2: spot(x + (flat ? 1 : 0)), y2: spot(y + (flat ? 0 : 1)) }));
    svg.append(...marks);
    for (let k = 0; k < (n + 1) * (n + 1); k++) svg.append(shape("circle", { cx: spot(2 * (k % (n + 1))), cy: spot(2 * Math.floor(k / (n + 1))), r: 4 }));
    taps = places.map(({ x, y }, i) => {
      const b = el("button", { type: "button", className: "boxes-tap", "data-i": String(i) });
      b.style.width = b.style.height = `${(200 * UNIT) / side}%`;
      b.style.left = `${(100 * (spot(x) - UNIT)) / side}%`;
      b.style.top = `${(100 * (spot(y) - UNIT)) / side}%`;
      b.tabIndex = i ? -1 : 0;
      b.addEventListener("click", () => tap(i));
      return b;
    });
    board.replaceChildren(svg, ...taps);
  }
  // One stop with Tab, then the arrows: left and right along a row of lines, up and down to the next row.
  board.addEventListener("focusin", (e) => { for (const b of taps) b.tabIndex = b === e.target ? 0 : -1; });
  board.addEventListener("keydown", (e) => {
    const i = taps.indexOf(e.target);
    const steps = { ArrowLeft: [[-2, 0]], ArrowRight: [[2, 0]], ArrowUp: [[-1, -1], [1, -1]], ArrowDown: [[1, 1], [-1, 1]] }[e.key];
    if (i < 0 || !steps || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
    e.preventDefault();
    const { x, y } = B.place(state.n, i);
    const to = steps.map(([dx, dy]) => B.lineAt(state.n, x + dx, y + dy)).find((k) => k >= 0);
    if (to !== undefined) taps[to].focus();
  });

  function draw(glow = -1) {
    marks.forEach((m, i) => {
      const w = state.lines[i];
      m.setAttribute("class", `boxes-line${w === null ? "" : ` side-${w}`}${i === last ? " last" : ""}${i === glow ? " glow" : ""}`);
      const { x, y, flat } = B.place(state.n, i);
      taps[i].setAttribute("aria-label", `${flat ? "Flat" : "Standing"} line, row ${Math.floor(y / 2) + 1}, number ${Math.floor(x / 2) + 1}: ${w === null ? "empty" : name(w)}${i === glow ? ", the hint" : ""}`);
    });
    state.boxes.forEach((w, b) => {
      homes[b].back.setAttribute("class", w === null ? "boxes-home" : `boxes-home side-${w}`);
      homes[b].who.textContent = w === null ? "" : face(w);
    });
    const [a, b] = B.score(state);
    tally.textContent = `${face(0)} ${a} · ${face(1)} ${b}`;
    tally.setAttribute("aria-label", `${name(0)}: ${boxes(a)}. ${name(1)}: ${boxes(b)}.`);
    hint.disabled = busy || B.over(state);
  }

  function fresh(lv, who) {
    level = lv;
    team = who;
    press(levels, level);
    press(teams, team);
    begin(0);
  }
  function begin(first) {
    run += 1;
    busy = false;
    starter = first;
    last = -1;
    state = B.newGame(B.LEVELS[level].n, first);
    build(state.n);
    draw();
    line.textContent = `${team === "two" ? `${face(first)} starts!` : first === 0 ? `You're ${face(0)}.` : "Botty starts this time."} Tap between two dots to draw a line. Close a box: it's yours, and you go again!`;
    if (team === "botty" && first === 1) botty(run);
  }

  function ending() {
    const [a, b] = B.score(state);
    if (a === b) return `${boxes(a)} each. A draw! 🤝 Another one?`;
    const w = a > b ? 0 : 1;
    const won = `${Math.max(a, b)} to ${Math.min(a, b)}`;
    if (team === "botty" && w === 1) return `${face(1)} Botty has more boxes, ${won}. Good game! Another one?`;
    root.GamesUI.celebrate();
    return team === "two" ? `${face(w)} ${name(w)} wins, ${won}! 🎉` : `${face(0)} You win, ${won}! 🎉`;
  }
  function put(i) {
    const who = state.turn;
    const before = B.score(state)[who];
    state = B.play(state, i);
    last = i;
    const got = B.score(state)[who] - before;
    draw();
    if (B.over(state)) return ending();
    const wow = got === 2 ? "Two boxes with one line!" : "A box!";
    if (team === "two") return got ? `${face(who)} ${wow} Go again.` : `${face(state.turn)}'s turn.`;
    if (who === 0) return got ? `${face(0)} ${wow} Go again.` : "Botty is thinking…";
    return got ? `${face(1)} ${wow} Botty goes again.` : `${face(1)} Botty drew the thick line. Your turn!`;
  }

  async function botty(me) {
    busy = true;
    draw();
    for (let wait = 800; state.turn === 1 && !B.over(state); wait = 550) {
      await sleep(wait);
      if (me !== run) return;
      const words = put(B.pick(state, level, rand));
      busy = state.turn === 1 && !B.over(state);
      draw();
      say(line, words);
    }
  }

  function tap(i) {
    if (busy) return;
    if (B.over(state)) return say(line, "This game is over. Tap New 🔄 for another one!");
    if (state.lines[i] !== null) return say(line, "That line is there already. Try an empty one!");
    say(line, put(i));
    if (team === "botty" && state.turn === 1 && !B.over(state)) botty(run);
  }

  hint.addEventListener("click", () => {
    if (busy || B.over(state)) return;
    const { at, why, boxes: k } = B.hint(state);
    draw(at);
    say(line, why === "close" ? "The glowing line closes a box!" : why === "safe" ? "The glowing line is safe. A box with three sides is a present for the next player!"
      : `Every line gives something away now. The glowing one gives the least: ${boxes(k)}.`);
    root.GamesUI.inSight(line); // the words are above the board, and the button is below it
  });
  again.addEventListener("click", () => begin(B.over(state) ? 1 - starter : starter));

  stage.replaceChildren(
    el("div", { className: "row-buttons" }, ...Object.values(levels), el("span", { className: "teams", role: "group", "aria-label": "Who is playing?" }, ...Object.values(teams))),
    line, board,
    el("div", { className: "row-buttons" }, tally, hint, again)
  );
  fresh("easy", "botty");
  root.BoxesGame = { state: () => state, busy: () => busy }; // hooks for tests
})(typeof window !== "undefined" ? window : undefined);
