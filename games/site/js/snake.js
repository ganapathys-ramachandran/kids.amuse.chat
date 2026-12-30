// Letter snake: steer with the arrows to eat the letters of a word, in order. Wrong letters hop away.
// Words come from games/content/data/abc-words.md. A finger can also slide over the board, and arrow keys work too; no typing.
(function (root) {
  "use strict";
  const N = root.SnakeLogic;
  const { el, rand, say } = root.GamesUI;
  const WORDS = ((root.AmuseData && root.AmuseData["abc-words"]) || []).filter((r) => /^[A-Z]{3,5}$/.test(r.word));
  const ARROWS = { up: "⬆️", left: "⬅️", right: "➡️", down: "⬇️" };

  const stage = document.getElementById("game");
  const target = el("p", { className: "snake-word", translate: false, "aria-live": "polite" });
  const board = el("div", { className: "snake-board", translate: false, role: "img" });
  const line = el("p", { className: "bot-line", "aria-live": "polite" });
  const go = el("button", { type: "button", className: "btn", textContent: "▶ Start" });
  const pads = Object.keys(ARROWS).map((d) => {
    const b = el("button", { type: "button", className: `btn small dpad dpad-${d}`, textContent: ARROWS[d], "aria-label": `Turn ${d}` });
    b.addEventListener("click", () => steer(d));
    return b;
  });
  const cells = [];
  for (let i = 0; i < N.SIZE * N.SIZE; i++) {
    const c = el("span", { className: "sc" });
    cells.push(c);
    board.append(c);
  }
  let state = null;
  let row = null;
  let timer = 0;
  let words = 0;
  let speed = 600;
  let waiting = false; // started, but standing still until the first arrow
  let play = null;

  function draw() {
    const at = (x, y) => cells[y * N.SIZE + x];
    for (const c of cells) {
      c.className = "sc";
      c.textContent = "";
    }
    for (const l of state.letters) {
      const c = at(...l.at);
      c.classList.add("food");
      c.textContent = l.letter;
    }
    state.body.forEach(([x, y], i) => {
      const c = at(x, y);
      c.className = "sc snake" + (i === 0 ? " head" : "");
      c.textContent = i === 0 ? "🐍" : "";
    });
    const word = state.word.split("").map((ch, i) => (i < state.got ? ch : "_")).join(" ");
    target.textContent = `${row.picture} ${state.word} → ${word}`;
    board.setAttribute("aria-label", `Snake game. Next letter needed: ${state.word[state.got] || "none"}.`);
  }

  function stop() {
    clearInterval(timer);
    timer = 0;
    waiting = false;
    play.show();
  }

  function tick() {
    state = N.step(state, rand);
    draw();
    if (state.last === "letter") line.textContent = `Yum, ${state.word[state.got - 1]}! Now find ${state.word[state.got]}.`;
    else if (state.last === "wrong") say(line, `Oops, wrong letter! We need ${state.word[state.got]}. It hopped away. 🐸`);
    else if (state.last === "won") {
      stop();
      words += 1;
      speed = Math.max(300, speed - 40);
      root.GamesUI.celebrate();
      say(line, `🎉 You spelled ${state.word}! Words: ${words}. Ready for the next one?`);
      go.textContent = "▶ Next word";
    } else if (!state.alive) {
      stop();
      say(line, state.last === "wall" ? "Bonk! 🧱 The snake hit the wall. Try again!" : "Ouch! The snake bumped into its own tail. Try again!");
      go.textContent = "▶ Try again";
    }
  }

  function newRound(sameWord) {
    if (!sameWord || !row) row = root.GamesUI.another(WORDS, row);
    state = N.newSnake(row.word, rand);
    draw();
  }

  function start() {
    if (timer || waiting) return;
    if (!state || state.won || !state.alive) newRound(state && !state.alive && !state.won);
    play.hide();
    waiting = true;
    line.textContent = `Tap an arrow or slide a finger, and off we go! First letter: ${state.word[0]}.`;
  }

  function steer(d) {
    if (state) state = N.turn(state, d);
    if (!waiting) return;
    waiting = false;
    line.textContent = `Eat the letters of ${row.picture} in order. ${state.got ? "Next" : "First"}: ${state.word[state.got]}!`;
    timer = setInterval(tick, speed);
  }

  document.addEventListener("keydown", (e) => {
    const d = { ArrowUp: "up", ArrowDown: "down", ArrowLeft: "left", ArrowRight: "right" }[e.key];
    if (d && (timer || waiting)) {
      e.preventDefault();
      steer(d);
    }
  });
  // A finger slides over the board: the snake turns the way it went. Going on round a corner turns it again.
  const SWIPE = 24; // pixels: more than a wobble, less than two squares
  let from = null;
  board.addEventListener("pointerdown", (e) => {
    if (e.isPrimary) from = { id: e.pointerId, x: e.clientX, y: e.clientY };
  });
  document.addEventListener("pointermove", (e) => {
    if (!from || e.pointerId !== from.id) return;
    const [dx, dy] = [e.clientX - from.x, e.clientY - from.y];
    if (Math.max(Math.abs(dx), Math.abs(dy)) < SWIPE) return;
    from = { id: from.id, x: e.clientX, y: e.clientY };
    if (timer || waiting) steer(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? "right" : "left") : dy > 0 ? "down" : "up");
  });
  for (const end of ["pointerup", "pointercancel"]) document.addEventListener(end, (e) => {
    if (from && e.pointerId === from.id) from = null;
  });
  // Somebody went to another app, or the screen went dark: stand still again until the next arrow.
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden || !timer) return;
    clearInterval(timer);
    timer = 0;
    waiting = true;
    line.textContent = "Paused. Tap an arrow or slide a finger, and off we go again!";
  });
  go.addEventListener("click", start);
  newRound(false);
  line.textContent = "Steer the snake with the arrows, or slide a finger over the board. Eat the letters in order, and mind the walls!";
  const pad = el("div", { className: "dpad-grid" }, ...pads);
  play = root.GamesUI.playBox(board, line, go, pad);
  stage.replaceChildren(target, play.box, pad);
  play.show();
  root.SnakeGame = { state: () => state, tick, stop, steer, running: () => !!timer || waiting, moving: () => !!timer, words: () => words }; // read-only hooks for tests
})(typeof window !== "undefined" ? window : undefined);
