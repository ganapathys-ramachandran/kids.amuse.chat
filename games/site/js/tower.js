// Dosai tower: carry the stack to Paati, one dosai at a time, never a big one on a small one. Tap a plate to lift, tap another to put it down.
(function (root) {
  "use strict";
  const T = root.TowerLogic;
  const { el, say, starsText } = root.GamesUI;
  const PLATES = [["🍳", "Pan"], ["🍽️", "Spare plate"], ["👵", "Paati's plate"]];
  // The very first move with two dosais, by the plate the small one went to.
  const FIRST = { 1: "Good! The small one waits there. Now the big one can go to Paati.", [T.GOAL]: "Hmm! The big one has to lie under it. Where could the small one wait?" };
  const stage = document.getElementById("game");
  let level = "tiny";
  let state = null;
  let held = null; // the plate its top dosai is lifted from
  let moves = 0;

  const small = (text, props) => el("button", { type: "button", className: "btn ghost small", textContent: text, ...props });
  const levels = {};
  for (const [k, v] of Object.entries(T.LEVELS)) (levels[k] = small(v.label, { "aria-label": `${v.many} dosais` })).addEventListener("click", () => fresh(k));
  const line = el("p", { className: "bot-line above", "aria-live": "polite" });
  const board = el("div", { className: "tower", role: "group", "aria-label": "Three plates" });
  const plates = PLATES.map((_, i) => {
    const b = el("button", { type: "button", className: "tower-plate" });
    b.addEventListener("click", () => tap(i));
    return b;
  });
  const tally = el("p", { className: "tower-score" });
  const hint = small("💡 Hint");
  const again = small("Start again 🔄");
  const more = el("button", { type: "button", className: "btn small", textContent: "One more dosai ▶", hidden: true });

  const after = (k) => Object.keys(T.LEVELS)[Object.keys(T.LEVELS).indexOf(k) + 1]; // one dosai more, or undefined

  function draw(glow) {
    plates.forEach((b, i) => {
      const [face, name] = PLATES[i];
      const stack = state[i].map((size) => el("span", { className: `dosai size-${size}` }));
      if (held === i) stack[stack.length - 1].classList.add("up");
      b.replaceChildren(el("span", { className: "tower-stack", "aria-hidden": "true" }, ...stack), el("span", { className: "tower-name", "aria-hidden": "true", textContent: face }));
      b.className = `tower-plate${glow && glow.includes(i) ? " glow" : ""}${held === i ? " held" : ""}`;
      b.setAttribute("aria-label", `${name}: ${state[i].length ? `dosai ${state[i].slice().reverse().join(", ")}, from the top` : "empty"}${held === i ? ", top one lifted" : ""}`);
    });
    const many = T.LEVELS[level].many;
    tally.textContent = `Moves: ${moves} · fewest: ${T.fewest(many)}`;
    hint.hidden = T.done(state); // makes room for "One more dosai"
  }

  function fresh(k) {
    level = k;
    state = T.newGame(T.LEVELS[k].many);
    held = null;
    moves = 0;
    more.hidden = true;
    for (const [key, b] of Object.entries(levels)) {
      b.classList.toggle("ghost", key !== k);
      b.setAttribute("aria-pressed", String(key === k));
    }
    line.textContent = "Bring all the dosais to Paati 👵, one at a time. Never a big one on a small one! Tap the pan.";
    draw();
  }

  function tap(i) {
    if (T.done(state)) return say(line, "Paati is busy eating! Tap Start again 🔄 for more.");
    if (held === null) {
      if (!state[i].length) return say(line, "Nothing here to lift. Tap a plate with a dosai on it.");
      held = i;
      draw();
      return say(line, "Up it goes! Now tap the plate it should go to.");
    }
    const from = held;
    if (from !== i && !T.can(state, from, i)) return say(line, "Too big! It would squash the small one. Try another plate.");
    held = null;
    if (from === i) {
      draw();
      return say(line, "Back it goes. Which one shall we lift?");
    }
    state = T.move(state, from, i);
    moves += 1;
    draw();
    if (!T.done(state)) return say(line, level === "tiny" && moves === 1 ? FIRST[i] : "Good! Which dosai next?");
    const { many } = T.LEVELS[level];
    const stars = T.stars(moves, many);
    more.hidden = !after(level);
    say(line, stars === 3 ? `${starsText(3)} The whole stack in ${moves}! Nobody can do it in fewer.` : `${starsText(stars)} Paati has all her dosais! It took ${moves} moves. Can you do it in ${T.fewest(many)}?`);
    root.GamesUI.celebrate();
  }

  hint.addEventListener("click", () => {
    if (T.done(state)) return;
    const { next, left } = T.plan(state);
    held = null;
    draw([next.from, next.to]);
    say(line, `From ${PLATES[next.from][0]} to ${PLATES[next.to][0]}. Then ${left === 1 ? "you're done!" : `${left - 1} more ${left === 2 ? "move" : "moves"} will do it.`}`);
    root.GamesUI.inSight(line);
  });
  again.addEventListener("click", () => fresh(level));
  more.addEventListener("click", () => fresh(after(level)));

  board.replaceChildren(...plates);
  stage.replaceChildren(
    el("div", { className: "row-buttons", role: "group", "aria-label": "How many dosais?" }, ...Object.values(levels)),
    line, board, tally,
    el("div", { className: "row-buttons" }, hint, again, more)
  );
  fresh("tiny");
  root.GamesUI.boardKeys(board);
  root.TowerGame = { state: () => state, moves: () => moves }; // hooks for tests
})(typeof window !== "undefined" ? window : undefined);
