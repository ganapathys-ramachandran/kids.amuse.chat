// Tiffin gang memory match: flip two cards, find the pairs.
(function (root) {
  "use strict";
  const G = root.GamesLogic;
  const { el, rand, sleep, starsText, say } = root.GamesUI;

  const stage = document.getElementById("game");
  const board = el("div", { className: "memory", role: "group", "aria-label": "Memory cards" });
  const line = el("p", { className: "bot-line", "aria-live": "polite" });
  const again = el("button", { type: "button", className: "btn", textContent: "Play again 🔄", hidden: true });
  let state;
  let cards = [];
  let busy = false;

  function faceOf(id) {
    if (id === "botty") return el("span", { className: "botty", textContent: "🤖", "aria-hidden": "true" });
    return el("span", { className: `face face-${id}`, "aria-hidden": "true" }, el("span"), el("span"));
  }

  function draw() {
    cards.forEach((b, i) => {
      const up = state.up.includes(i) || state.matched.includes(i);
      const id = state.deck[i];
      b.classList.toggle("up", up);
      b.classList.toggle("matched", state.matched.includes(i));
      if (up) b.replaceChildren(faceOf(id), el("span", { className: "name", textContent: G.MEMORY_NAMES[id] }));
      else b.replaceChildren(el("span", { className: "back", textContent: "?", "aria-hidden": "true" }));
      b.setAttribute("aria-label", up ? `Card ${i + 1}: ${G.MEMORY_NAMES[id]}` : `Card ${i + 1}, face down`);
      b.disabled = state.matched.includes(i);
    });
  }

  async function tap(i) {
    if (busy) return;
    const { state: next, event } = G.flip(state, i);
    if (event === "ignored") return;
    state = next;
    draw();
    if (event === "match") say(line, `A pair! 🎉 Moves: ${state.moves}`);
    else if (event === "flip") line.textContent = `Now find its partner… Moves: ${state.moves}`;
    else if (event === "miss") {
      line.textContent = `Not a pair. Remember where they are! Moves: ${state.moves}`;
      busy = true;
      await sleep(900);
      state = G.closeMiss(state);
      busy = false;
      draw();
    } else if (event === "done") {
      const pairs = state.deck.length / 2;
      root.GamesUI.celebrate();
      say(line, `${starsText(G.memoryStars(state.moves, pairs))} All ${pairs} pairs in ${state.moves} moves!`);
      again.hidden = false;
    }
  }

  function start() {
    state = G.newMemory(rand);
    busy = false;
    again.hidden = true;
    cards = state.deck.map((_, i) => {
      const b = el("button", { type: "button", className: "card" });
      b.addEventListener("click", () => tap(i));
      return b;
    });
    board.replaceChildren(...cards);
    line.textContent = "Tap a card to flip it.";
    draw();
  }

  again.addEventListener("click", start);
  stage.replaceChildren(board, line, el("div", { className: "row-buttons" }, again));
  start();
  root.MemoryGame = { state: () => state }; // read-only hook for the browser tests
})(typeof window !== "undefined" ? window : undefined);
