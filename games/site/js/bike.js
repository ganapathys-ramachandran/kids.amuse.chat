// Dosai Dash: ride a motorbike down a 3-lane road. Dodge cars and cones, grab coins; in maths mode ride
// through the gate with the right answer. Steer with ⬅️ ➡️, the arrow keys, or tap either side of the
// road. Five towns, a dosai for each, and the sea at the end. Drawn on a canvas; nothing is saved (the best score lasts only while the page is open).
(function (root) {
  "use strict";
  const B = root.BikeLogic;
  const { el, rand, say } = root.GamesUI;
  const CAR_COLOURS = ["#1c7ed6", "#e03131", "#7048e8", "#0ca678"];

  const stage = document.getElementById("game");
  const canvas = el("canvas", { className: "bike-road", width: 300, height: 420, role: "img", "aria-label": "The road" });
  const ctx = canvas.getContext("2d");
  const hud = el("p", { className: "bike-hud", "aria-live": "off" });
  const ask = el("p", { className: "bike-ask", "aria-live": "polite" });
  const line = el("p", { className: "bot-line", "aria-live": "polite" });
  const go = el("button", { type: "button", className: "btn", textContent: "▶ Ride!" });
  const left = el("button", { type: "button", className: "btn bike-steer", textContent: "⬅️", "aria-label": "Steer left" });
  const right = el("button", { type: "button", className: "btn bike-steer", textContent: "➡️", "aria-label": "Steer right" });
  const controls = el("div", { className: "row-buttons bike-controls" });
  const board = root.GamesUI.playBox(canvas, line, go, controls);
  const levels = {};
  for (const [k, v] of Object.entries(B.LEVELS)) {
    const b = el("button", { type: "button", className: "btn ghost small", textContent: v.label });
    b.addEventListener("click", () => pickLevel(k));
    levels[k] = b;
  }
  const modeButtons = {
    race: el("button", { type: "button", className: "btn ghost small", textContent: "🏁 Just race" }),
    maths: el("button", { type: "button", className: "btn ghost small", textContent: "➕ Maths race" }),
  };
  modeButtons.race.addEventListener("click", () => pickMode(false));
  modeButtons.maths.addEventListener("click", () => pickMode(true));

  let level = "easy";
  let maths = false;
  let state = B.newRace(level, maths);
  let running = false;
  let lastTime = 0;
  let best = 0;
  let frame = 0;

  function pickLevel(k) {
    if (running) return;
    level = k;
    sync();
    reset();
  }
  function pickMode(m) {
    if (running) return;
    maths = m;
    sync();
    reset();
    line.textContent = m ? "Ride through the gate with the right answer! Dodge everything else." : "Five hot dosais, five towns! Dodge the cars and cones, and grab coins. 🪙";
  }
  function sync() {
    for (const [k, b] of Object.entries(levels)) {
      b.className = "btn small" + (k === level ? "" : " ghost");
      b.setAttribute("aria-pressed", String(k === level));
    }
    for (const [k, b] of Object.entries(modeButtons)) {
      const on = (k === "maths") === maths;
      b.className = "btn small" + (on ? "" : " ghost");
      b.setAttribute("aria-pressed", String(on));
    }
  }
  function reset() {
    state = B.newRace(level, maths);
    draw();
  }

  /* ---------- Drawing ---------- */

  function size() {
    // A phone turned sideways shows the whole road; an upright one the road between the header and the two arrows (hearts and all).
    const upright = root.innerWidth < 544;
    const tall = upright ? Math.floor((root.innerHeight - 148) / 1.25) : root.innerHeight < 448 ? (root.innerHeight - 16) / 1.25 : 360;
    const w = Math.min(360, Math.max(240, Math.min(tall, stage.clientWidth || 300)));
    const h = Math.round(w * 1.25);
    const dpr = Math.min(2, root.devicePixelRatio || 1);
    if (canvas.width !== Math.round(w * dpr)) {
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return [w, h];
  }

  function roundRect(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function draw() {
    const [W, H] = size();
    const lane = W / B.LANES;
    const Y = (y) => (y / 100) * H;
    const cx = (l) => (l + 0.5) * lane;
    // Road, kerbs and moving lane lines
    ctx.fillStyle = "#495057";
    ctx.fillRect(0, 0, W, H);
    const stripe = H / 14;
    const off = (Y(state.dist) % (stripe * 2)) - stripe * 2;
    for (let y = off; y < H; y += stripe * 2) {
      ctx.fillStyle = "#f03e3e";
      ctx.fillRect(0, y, 6, stripe);
      ctx.fillRect(W - 6, y, 6, stripe);
      ctx.fillStyle = "#f8f9fa";
      ctx.fillRect(0, y + stripe, 6, stripe);
      ctx.fillRect(W - 6, y + stripe, 6, stripe);
    }
    ctx.fillStyle = "rgba(255,255,255,0.75)";
    for (let k = 1; k < B.LANES; k++) for (let y = off; y < H; y += stripe * 2) ctx.fillRect(k * lane - 2, y, 4, stripe);
    // Town signs: the next one, and the one just passed. Beyond the last one there is only sea.
    for (const k of [state.stops - 1, state.stops]) {
      const y = Y(B.signY(state, k));
      if (!B.TOWNS[k] || y < -30 || y > H + 30) continue;
      if (k === B.TOWNS.length - 1) {
        ctx.fillStyle = "#1c7ed6";
        ctx.fillRect(0, 0, W, y);
        ctx.fillStyle = "#ffe8a3";
        ctx.fillRect(0, y - 26, W, 14);
      }
      ctx.fillStyle = "#2b8a3e";
      ctx.fillRect(0, y - 14, W, 28);
      ctx.fillStyle = "#fff";
      ctx.font = `800 ${Math.round(lane * 0.19)}px system-ui, sans-serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(`${B.TOWNS[k].emoji} ${B.TOWNS[k].name}`, W / 2, y);
    }
    // Gate
    if (state.gate) {
      const g = state.gate;
      const gy = Y(g.y);
      ctx.fillStyle = "#fab005";
      ctx.fillRect(0, gy - 3, W, 6);
      g.q.choices.forEach((n, l) => {
        const done = g.done && l === state.lane;
        ctx.fillStyle = !g.done ? "#fff9db" : n === g.q.answer ? "#b2f2bb" : done ? "#ffc9c9" : "#f1f3f5";
        roundRect(cx(l) - lane * 0.32, gy - 20, lane * 0.64, 30, 8);
        ctx.fill();
        ctx.fillStyle = "#212529";
        ctx.font = `800 ${Math.round(lane * 0.2)}px system-ui, sans-serif`;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(String(n), cx(l), gy - 5);
      });
    }
    // Cars, cones and coins
    for (const t of state.things) {
      const x = cx(t.lane);
      const y = Y(t.y);
      if (t.kind === "coin") {
        ctx.fillStyle = "#fcc419";
        ctx.beginPath();
        ctx.arc(x, y, lane * 0.14, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = "#e67700";
        ctx.lineWidth = 3;
        ctx.stroke();
      } else if (t.kind === "cone") {
        ctx.fillStyle = "#fd7e14";
        ctx.beginPath();
        ctx.moveTo(x, y - 16);
        ctx.lineTo(x + 13, y + 12);
        ctx.lineTo(x - 13, y + 12);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = "#fff";
        ctx.fillRect(x - 7, y - 1, 14, 4);
      } else {
        const w = lane * 0.5;
        const h = w * 1.6;
        ctx.fillStyle = CAR_COLOURS[t.colour % CAR_COLOURS.length];
        roundRect(x - w / 2, y - h / 2, w, h, 9);
        ctx.fill();
        ctx.fillStyle = "#d0ebff";
        roundRect(x - w * 0.36, y + h * 0.12, w * 0.72, h * 0.2, 4); // rear window faces us
        ctx.fill();
        roundRect(x - w * 0.36, y - h * 0.36, w * 0.72, h * 0.16, 4);
        ctx.fill();
      }
    }
    // The bike (blinks after a bump)
    if (!(state.safe > 0 && Math.floor(state.safe * 8) % 2)) {
      const x = cx(state.lane);
      const y = Y(B.BIKE_Y);
      ctx.fillStyle = "#212529";
      roundRect(x - 5, y - 26, 10, 14, 4); // front wheel
      ctx.fill();
      roundRect(x - 5, y + 12, 10, 14, 4); // back wheel
      ctx.fill();
      ctx.fillStyle = "#f76707";
      roundRect(x - 11, y - 16, 22, 32, 9); // body
      ctx.fill();
      ctx.fillStyle = "#343a40";
      ctx.fillRect(x - 17, y - 15, 34, 4); // handlebars
      ctx.fillStyle = "#fff";
      ctx.beginPath();
      ctx.arc(x, y + 2, 9, 0, Math.PI * 2); // helmet
      ctx.fill();
      ctx.fillStyle = "#1c7ed6";
      ctx.fillRect(x - 9, y - 1, 18, 4);
    }
    // On-road sign: hearts and score, and the question while a gate is coming (always in view).
    const g0 = state.gate;
    const sign = `${"❤️".repeat(state.lives)}  🥞 ${state.stops}/${B.TOWNS.length}` + (g0 && !g0.done ? `   ${g0.q.text} = ?` : "");
    ctx.font = `800 ${Math.round(W / 17)}px system-ui, sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    const sw = ctx.measureText(sign).width + 24;
    ctx.fillStyle = "rgba(255,255,255,0.92)";
    roundRect(W / 2 - sw / 2, 8, sw, W / 10, 12);
    ctx.fill();
    ctx.fillStyle = "#212529";
    ctx.fillText(sign, W / 2, 8 + W / 20);
    // Just past a town: its little fact, on the calm road, where a rider can read it.
    const passed = B.TOWNS[state.stops - 1];
    if (passed && !state.over && B.signY(state, state.stops - 1) < B.BIKE_Y + B.CALM * 1.6) {
      const y = 8 + W / 10 + 22;
      ctx.fillStyle = "rgba(255,255,255,0.92)";
      roundRect(8, y - 17, W - 16, 34, 10);
      ctx.fill();
      ctx.fillStyle = "#212529";
      ctx.font = "700 15px system-ui, sans-serif";
      ctx.fillText(passed.fact, W / 2, y, W - 32);
    }
    if (state.over) {
      ctx.fillStyle = "rgba(0,0,0,0.45)";
      ctx.fillRect(0, 0, W, H);
    }
    hud.textContent = `${"❤️".repeat(state.lives)}${"🤍".repeat(B.LIVES - state.lives)}  ·  🥞 ${state.stops} of ${B.TOWNS.length}  ·  🪙 ${state.coins}${maths ? `  ·  ✅ ${state.right}` : ""}`;
    const g = state.gate;
    const town = B.TOWNS[state.stops];
    const words = g && !g.done ? `Ride through: ${g.q.text} = ?` : town ? `Next town: ${town.name} ${town.emoji}` : "";
    if (ask.textContent !== words) ask.textContent = words;
    canvas.setAttribute("aria-label", `Road. Bike in the ${["left", "middle", "right"][state.lane]} lane. ${state.lives} hearts.`);
  }

  /* ---------- Playing ---------- */

  function react() {
    const s = state;
    if (s.last === "crash") say(line, `Bump! 💥 ${s.lives} heart${s.lives === 1 ? "" : "s"} left.`);
    else if (s.last === "right") {
      root.GamesUI.celebrate({ small: true });
      say(line, `✅ ${s.gate.q.text} = ${s.gate.q.answer}! +10`);
    }
    else if (s.last === "wrong") say(line, `Oops, ${s.gate.q.text} = ${s.gate.q.answer}. Next gate!`);
    else if (s.last === "stop") {
      const town = B.TOWNS[s.stops - 1];
      root.GamesUI.celebrate({ small: true });
      say(line, `🥞 One for ${town.name}! ${town.fact}`);
    }
    else if (s.last === "over" || s.last === "home") {
      stop();
      const sc = B.score(s);
      const isBest = sc > best;
      best = Math.max(best, sc);
      if (s.last === "home" || (isBest && sc > 0)) root.GamesUI.celebrate();
      const score = `Score ${sc}${isBest ? ", your best this visit!" : `. Best this visit: ${best}.`}`;
      const last = B.TOWNS[B.TOWNS.length - 1];
      say(line, s.last === "home" ? `🌊 ${last.name}! ${last.fact} All ${s.stops} dosais are there, still hot! ${score}`
        : `💥 Race over! ${s.stops ? `${s.stops} of ${B.TOWNS.length} dosais got there` : "The dosais are still on the bike"}. ${score} Ride again?`);
      go.textContent = "▶ Ride again";
    }
  }

  function advance(seconds) {
    let t = seconds;
    while (t > 0 && !state.over) {
      const dt = Math.min(1 / 30, t);
      state = B.step(state, dt, rand);
      react();
      t -= dt;
    }
    draw();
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
    if (state.over) reset(); // otherwise a fresh race, or carry on after a pause
    running = true;
    go.disabled = true;
    board.hide();
    for (const b of [...Object.values(levels), ...Object.values(modeButtons)]) b.disabled = true;
    line.textContent = maths ? "Go! Ride through the right answers. ⬅️ ➡️" : "Go! Dodge, and grab coins. ⬅️ ➡️";
    lastTime = root.performance.now();
    frame = root.requestAnimationFrame(loop);
  }

  function stop() {
    running = false;
    root.cancelAnimationFrame(frame);
    go.disabled = false;
    board.show();
    for (const b of [...Object.values(levels), ...Object.values(modeButtons)]) b.disabled = false;
  }

  function steer(dir) {
    state = B.steer(state, dir);
    if (!running) draw();
  }

  left.addEventListener("click", () => steer("left"));
  right.addEventListener("click", () => steer("right"));
  canvas.addEventListener("pointerdown", (e) => {
    const r = canvas.getBoundingClientRect();
    steer(e.clientX - r.left < r.width / 2 ? "left" : "right");
  });
  document.addEventListener("keydown", (e) => {
    const d = { ArrowLeft: "left", ArrowRight: "right" }[e.key];
    if (d && running) {
      e.preventDefault();
      steer(d);
    }
  });
  document.addEventListener("visibilitychange", () => {
    if (document.hidden && running) {
      stop();
      line.textContent = "Paused.";
      go.textContent = "▶ Ride!";
    }
  });
  go.addEventListener("click", start);
  root.addEventListener("resize", draw);

  stage.replaceChildren(
    el("div", { className: "row-buttons levels" }, ...Object.values(levels)),
    el("div", { className: "row-buttons" }, modeButtons.race, modeButtons.maths),
    hud,
    ask,
    board.box,
    controls
  );
  controls.append(left, right);
  board.show();
  sync();
  draw();
  line.textContent = "Five hot dosais, from Chennai down to the sea! 🥞 Steer with ⬅️ ➡️, or tap either side of the road.";
  root.BikeGame = { state: () => state, advance, steer, stop, running: () => running, best: () => best }; // hooks for tests
})(typeof window !== "undefined" ? window : undefined);
