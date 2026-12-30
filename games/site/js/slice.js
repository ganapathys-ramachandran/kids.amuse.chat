// Snack Slice: snacks with numbers fly up. Tap them, or swipe across them, but only the ones that
// match the rule. A wrong slice costs a heart. 45 seconds a round. Nothing saved.
(function (root) {
  "use strict";
  const S = root.SliceLogic;
  const { el, rand, starsText, say } = root.GamesUI;

  const stage = document.getElementById("game");
  const levels = {};
  for (const [k, v] of Object.entries(S.LEVELS)) {
    const b = el("button", { type: "button", className: "btn ghost small", textContent: v.label });
    b.addEventListener("click", () => pickLevel(k));
    levels[k] = b;
  }
  const rule = el("p", { className: "slice-rule", "aria-live": "polite" });
  const hud = el("p", { className: "slice-hud" });
  const area = el("div", { className: "slice-area", role: "group", "aria-label": "Flying snacks" });
  const line = el("p", { className: "bot-line", "aria-live": "polite" });
  const go = el("button", { type: "button", className: "btn", textContent: "▶ Start" });

  let level = "easy";
  const board = root.GamesUI.playBox(area, line, go);
  let state = S.newRound(level, rand);
  let running = false;
  let lastTime = 0;
  let paused = false;
  let frame = 0;
  const swiping = new Map(); // the fingers that are down, and where each one was last
  const nodes = new Map();

  function pickLevel(k) {
    if (running) return;
    level = k;
    state = S.newRound(level, rand);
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
    const seen = new Set();
    for (const x of state.snacks) {
      seen.add(x.id);
      let b = nodes.get(x.id);
      if (!b) {
        b = el("button", { type: "button", className: "snack", "data-id": String(x.id) }, el("span", { className: "snack-food", textContent: x.emoji, "aria-hidden": "true" }), el("span", { className: "snack-n", textContent: String(x.n) }));
        b.setAttribute("aria-label", `Snack ${x.n}`);
        b.addEventListener("click", (e) => {
          if (e.detail === 0) cut(x.id); // keyboard and tests; fingers use pointer events
        });
        nodes.set(x.id, b);
        area.append(b);
      }
      b.style.left = `${x.x}%`;
      b.style.top = `${x.y}%`;
      if (x.sliced) b.classList.add(x.good ? "yum" : "yuck");
    }
    for (const [id, b] of nodes) {
      if (!seen.has(id)) {
        b.remove();
        nodes.delete(id);
      }
    }
    const left = Math.max(0, Math.ceil(S.SECONDS - state.t));
    hud.textContent = `${"❤️".repeat(state.hearts)}${"🤍".repeat(S.HEARTS - state.hearts)} · ✅ ${state.right} · ⏱️ ${left}s`;
    rule.textContent = `Slice the ${state.rule.text}!`;
  }

  function cut(id) {
    if (!running) return;
    state = S.slice(state, id);
    react(state.snacks.find((s) => s.id === id));
    draw();
  }

  function react(x) {
    if (state.last === "right" && x) say(line, `Yum! ${x.n} ✅`);
    else if (state.last === "wrong" && x) say(line, `Yuck! ${x.n} isn't one of the ${state.rule.text}. 💔`);
    if (state.over) finish();
  }

  function finish() {
    running = false;
    root.cancelAnimationFrame(frame);
    go.disabled = false;
    board.show();
    for (const b of Object.values(levels)) b.disabled = false;
    go.textContent = "▶ Play again";
    const stars = starsText(S.stars(state));
    const why = state.last === "hearts" ? "Out of hearts!" : "Time's up!";
    if (S.stars(state) > 0) root.GamesUI.celebrate();
    say(line, `${why} ${stars} ${state.right} right, ${state.wrong} wrong, ${state.missed} got away.`);
  }

  function advance(seconds) {
    let t = seconds;
    while (t > 0 && !state.over) {
      const dt = Math.min(1 / 30, t);
      state = S.step(state, dt, rand);
      t -= dt;
    }
    draw();
    if (state.over && running) finish();
  }

  function loop(now) {
    if (!running) return;
    const dt = Math.min(0.05, (now - lastTime) / 1000 || 0);
    lastTime = now;
    advance(dt);
    if (running) frame = root.requestAnimationFrame(loop);
  }

  function start() {
    if (running) return;
    if (state.t > 0) state = S.newRound(level, rand);
    running = true;
    go.disabled = true;
    say(line, `Slice the ${state.rule.text}. Leave the rest!`); // first the words, then scroll to them: they are shorter than the how-to
    board.hide();
    for (const b of Object.values(levels)) b.disabled = true;
    lastTime = root.performance.now();
    frame = root.requestAnimationFrame(loop);
  }

  // Tap or swipe: anything the finger passes over gets sliced.
  const snackAt = (x, y) => {
    const hit = document.elementFromPoint(x, y);
    const b = hit && hit.closest ? hit.closest(".snack") : null;
    return b && area.contains(b) ? Number(b.dataset.id) : 0;
  };
  area.addEventListener("pointerdown", (e) => {
    swiping.set(e.pointerId, { x: e.clientX, y: e.clientY });
    e.preventDefault();
    const id = snackAt(e.clientX, e.clientY);
    if (id) cut(id);
  });
  area.addEventListener("pointermove", (e) => {
    const f = swiping.get(e.pointerId);
    if (!f) return;
    // A quick finger jumps right over a snack: look at the places in between, too.
    const steps = Math.ceil(Math.hypot(e.clientX - f.x, e.clientY - f.y) / 10);
    const done = new Set(); // each snack once in a move
    for (let k = 1; k <= steps; k++) {
      const id = snackAt(f.x + ((e.clientX - f.x) * k) / steps, f.y + ((e.clientY - f.y) * k) / steps);
      if (id && !done.has(id)) cut(id);
      done.add(id);
    }
    f.x = e.clientX;
    f.y = e.clientY;
  });
  for (const ev of ["pointerup", "pointercancel", "pointerleave"]) area.addEventListener(ev, (e) => swiping.delete(e.pointerId));
  document.addEventListener("visibilitychange", () => {
    if (document.hidden && running) {
      running = false;
      root.cancelAnimationFrame(frame);
      go.disabled = false;
      for (const b of Object.values(levels)) b.disabled = false;
      paused = true; // never read this from the button: a browser may have translated its words
      go.textContent = "▶ Carry on";
      line.textContent = "Paused.";
      board.show();
    }
  });
  go.addEventListener("click", () => {
    const carryOn = paused && !state.over;
    paused = false;
    if (carryOn) {
      running = true;
      go.disabled = true;
      for (const b of Object.values(levels)) b.disabled = true;
      board.hide();
      lastTime = root.performance.now();
      frame = root.requestAnimationFrame(loop);
      return;
    }
    start();
  });

  stage.replaceChildren(el("div", { className: "row-buttons levels" }, ...Object.values(levels)), rule, hud, board.box);
  board.show();
  sync();
  draw();
  line.textContent = "Tap or swipe the snacks that match the rule. Wrong ones cost a heart!";
  root.SliceGame = { state: () => state, advance, cut, running: () => running }; // hooks for tests
})(typeof window !== "undefined" ? window : undefined);
