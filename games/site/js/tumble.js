// Tiffin Tumble: falling blocks. Move with ⬅️ ➡️, turn with 🔄, drop with ⏬ (or the arrow keys and
// space; or tap the box: left side, right side, middle to turn). Fill a row to clear it. Nothing saved.
(function (root) {
  "use strict";
  const T = root.TumbleLogic;
  const { el, rand, say } = root.GamesUI;

  const stage = document.getElementById("game");
  const levels = {};
  for (const [k, v] of Object.entries(T.LEVELS)) {
    const b = el("button", { type: "button", className: "btn ghost small", textContent: v.label });
    b.addEventListener("click", () => pickLevel(k));
    levels[k] = b;
  }
  const hud = el("p", { className: "tumble-hud" });
  const box = el("div", { className: "tumble", role: "img", "aria-label": "The tiffin box" });
  const peek = el("div", { className: "tumble-next", "aria-hidden": "true" });
  const cells = Array.from({ length: T.W * T.H }, () => el("span", { className: "tb" }));
  box.append(...cells);
  const peekCells = Array.from({ length: 8 }, () => el("span", { className: "tb" }));
  peek.append(...peekCells);
  const line = el("p", { className: "bot-line", "aria-live": "polite" });
  const go = el("button", { type: "button", className: "btn", textContent: "▶ Start" });
  const pad = [
    ["⬅️", "Move left", () => act((s) => T.shift(s, -1))],
    ["🔄", "Turn", () => act(T.rotate)],
    ["➡️", "Move right", () => act((s) => T.shift(s, 1))],
    ["⬇️", "Down one", () => act((s) => T.step(s, rand))],
    ["⏬", "Drop", () => act((s) => T.drop(s, rand))],
  ].map(([icon, label, fn]) => {
    const b = el("button", { type: "button", className: "btn small tumble-key", textContent: icon, "aria-label": label });
    b.addEventListener("click", fn);
    return b;
  });

  const wrap = el("div", { className: "tumble-wrap" }, box, el("div", { className: "tumble-side" }, el("small", { textContent: "Next" }), peek));
  const keys = el("div", { className: "row-buttons tumble-pad" }, ...pad);
  const board = root.GamesUI.playBox(wrap, line, go, keys);

  let level = "easy";
  let state = T.newGame(level, rand);
  let timer = 0;
  let paused = false;
  let best = 0;

  function pickLevel(k) {
    if (timer) return;
    level = k;
    state = T.newGame(level, rand);
    if (paused) { // another level is a new game, not the one that was waiting
      paused = false;
      go.textContent = "▶ Start";
      line.textContent = "A new game. Ready?";
    }
    sync();
    draw();
  }
  function sync() {
    for (const [k, b] of Object.entries(levels)) {
      b.className = "btn small" + (k === level ? "" : " ghost");
      b.setAttribute("aria-pressed", String(k === level));
    }
  }

  function draw() {
    const show = state.board.slice();
    if (state.piece && !state.over) {
      for (const [dr, dc] of state.piece.cells) {
        const y = state.pos.r + dr;
        if (y >= 0) show[y * T.W + state.pos.c + dc] = state.piece.colour;
      }
    }
    cells.forEach((c, i) => (c.className = "tb" + (show[i] ? ` on c-${show[i]}` : "")));
    const next = new Set(state.next.cells.map(([r, c]) => r * 4 + c));
    peekCells.forEach((c, i) => (c.className = "tb" + (next.has(i) ? ` on c-${state.next.colour}` : "")));
    hud.textContent = `Score ${state.score} · Rows ${state.lines}${best ? ` · Best ${best}` : ""}`;
    box.setAttribute("aria-label", `The tiffin box. ${state.lines} rows cleared. Score ${state.score}.`);
  }

  function after() {
    if (state.last >= 2) root.GamesUI.celebrate({ small: true });
    if (state.last > 0) say(line, state.last >= 2 ? `${state.last} rows at once! 🎉 Super stacking!` : "A row cleared! ✨");
    if (state.over) {
      stop();
      const isBest = state.score > best;
      best = Math.max(best, state.score);
      if (isBest && state.score > 0) root.GamesUI.celebrate();
      say(line, `The tiffin box is full! Score ${state.score}, rows ${state.lines}.${isBest ? " Your best this visit! 🏆" : ""} Play again?`);
      go.textContent = "▶ Play again";
    }
    draw();
  }

  function act(fn) {
    if (!timer || state.over) return;
    const next = fn(state);
    if (next === state) return; // against the wall: nothing happened, so nothing to say or cheer again
    state = next;
    after();
  }

  function fall() {
    state = T.step(state, rand);
    after();
    if (timer) {
      clearInterval(timer);
      timer = setInterval(fall, T.speed(state));
    }
  }

  function start() {
    if (timer) return;
    if (state.over || state.score || state.lines) state = T.newGame(level, rand);
    go.disabled = true;
    for (const b of Object.values(levels)) b.disabled = true;
    board.hide();
    line.textContent = "Stack the blocks! Fill a whole row to clear it. 🥡";
    timer = setInterval(fall, T.speed(state));
    draw();
  }
  function stop() {
    clearInterval(timer);
    timer = 0;
    go.disabled = false;
    board.show();
    for (const b of Object.values(levels)) b.disabled = false;
  }

  document.addEventListener("keydown", (e) => {
    if (!timer) return;
    const k = { ArrowLeft: 0, ArrowUp: 1, ArrowRight: 2, ArrowDown: 3, " ": 4 }[e.key];
    if (k === undefined) return;
    e.preventDefault();
    pad[k].click();
  });
  box.addEventListener("pointerdown", (e) => {
    if (!timer) return;
    e.preventDefault();
    const r = box.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width;
    pad[x < 0.33 ? 0 : x > 0.67 ? 2 : 1].click();
  });
  document.addEventListener("visibilitychange", () => {
    if (document.hidden && timer) {
      stop();
      paused = true; // never read this from the button: a browser may have translated its words
      go.textContent = "▶ Carry on";
      line.textContent = "Paused.";
    }
  });
  go.addEventListener("click", () => {
    const carryOn = paused && !state.over;
    paused = false;
    if (carryOn) {
      go.disabled = true;
      board.hide();
      line.textContent = "Off we go again! 🥡";
      for (const b of Object.values(levels)) b.disabled = true;
      timer = setInterval(fall, T.speed(state));
      return;
    }
    start();
  });

  stage.replaceChildren(
    el("div", { className: "row-buttons levels" }, ...Object.values(levels)),
    hud,
    board.box,
    keys
  );
  board.show();
  sync();
  draw();
  line.textContent = "Fill a whole row to clear it. Move ⬅️ ➡️, turn 🔄, drop ⏬. Or just tap the box: left, right, or the middle to turn.";
  root.TumbleGame = { state: () => state, fall, stop, running: () => !!timer, best: () => best }; // hooks for tests
})(typeof window !== "undefined" ? window : undefined);
