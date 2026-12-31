// Mixed-up picture: tap two pieces to swap them, or drag one onto another. A piece that gets home stays there.
(function (root) {
  "use strict";
  const J = root.JigsawLogic;
  const { el, say } = root.GamesUI;
  const rand = root.IdlyRandom || Math.random;
  const NS = "http://www.w3.org/2000/svg";
  const stage = document.getElementById("game");
  let level = "easy";
  let which = Math.floor(rand() * J.PICTURES.length);
  let order = [];
  let held = null; // the place of the first piece tapped
  let drag = null;
  let dragged = false; // the click that may follow a drag doesn't count

  const svg = (tag, attrs, ...kids) => {
    const n = document.createElementNS(NS, tag);
    for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
    n.append(...kids);
    return n;
  };
  const small = (text, props) => el("button", { type: "button", className: "btn ghost small", textContent: text, ...props });
  const levels = {};
  for (const [k, v] of Object.entries(J.LEVELS)) (levels[k] = small(v.label, { "aria-label": `${v.side * v.side} pieces` })).addEventListener("click", () => fresh(k));
  const line = el("p", { className: "bot-line above", "aria-live": "polite" });
  const board = el("div", { className: "jigsaw", role: "group" });
  const paint = svg("svg", { width: 0, height: 0, "aria-hidden": "true", class: "jigsaw-paint" }); // the whole picture, once; every piece shows its own part
  const hint = small("💡 Hint");
  const peek = small("👀 Peek", { "aria-pressed": "false" });
  const next = el("button", { type: "button", className: "btn small", textContent: "Next picture ▶" });
  const side = () => J.LEVELS[level].side;

  function drawPicture() {
    const p = J.PICTURES[which];
    const shade = (id, [a, b]) => svg("linearGradient", { id, x2: 1, y2: 1 }, svg("stop", { offset: 0, "stop-color": a }), svg("stop", { offset: 1, "stop-color": b }));
    paint.replaceChildren(svg("defs", {}, shade("jig-sky", p.sky), shade("jig-ground", p.ground),
      svg("symbol", { id: "jig-picture", viewBox: "0 0 120 120" },
        svg("rect", { width: 120, height: 120, fill: "url(#jig-sky)" }),
        svg("path", { d: `M0 ${p.line}Q30 ${p.line - 8} 60 ${p.line}T120 ${p.line}V120H0Z`, fill: "url(#jig-ground)" }),
        ...p.things.map(([what, x, y, size]) => svg("text", { x, y, "font-size": size, "text-anchor": "middle" }, what)),
        svg("rect", { x: 2, y: 2, width: 116, height: 116, fill: "none", stroke: "#a9713d", "stroke-width": 4 })))); // the frame: edge pieces have a brown edge, as in a real jigsaw
  }
  const part = (piece, n) => {
    const w = 120 / n;
    return svg("svg", { viewBox: `${(piece % n) * w} ${Math.floor(piece / n) * w} ${w} ${w}`, "aria-hidden": "true" }, svg("use", { href: "#jig-picture", width: 120, height: 120 }));
  };

  function draw(glow = []) {
    const n = side();
    const whole = peek.getAttribute("aria-pressed") === "true";
    board.className = `jigsaw side-${n}${whole || J.done(order) ? " whole" : ""}`;
    board.setAttribute("aria-label", `${J.PICTURES[which].name}, in ${n * n} pieces`);
    if (board.children.length !== n * n) {
      board.replaceChildren(...order.map((_, place) => {
        const b = el("button", { type: "button" });
        b.addEventListener("click", () => { if (!dragged) tap(place); });
        return b;
      }));
    }
    order.forEach((piece, place) => {
      const isHome = piece === place;
      const b = board.children[place];
      b.className = `jig-piece${isHome ? " home" : ""}${held === place ? " held" : ""}${glow.includes(place) ? " glow" : ""}`;
      b.style.transform = "";
      b.replaceChildren(part(whole ? place : piece, n));
      const [row, col] = [Math.floor(piece / n) + 1, (piece % n) + 1];
      b.setAttribute("aria-label", isHome ? `Place ${place + 1}: home` : `Place ${place + 1}: the piece from row ${row}, column ${col}${held === place ? ", chosen" : ""}`);
    });
    hint.hidden = peek.hidden = J.done(order);
    next.classList.toggle("ghost", !J.done(order));
  }

  function fresh(k, picture = which) {
    level = k;
    which = picture;
    held = null;
    order = J.mix(side(), rand);
    peek.setAttribute("aria-pressed", "false");
    for (const [key, b] of Object.entries(levels)) {
      b.classList.toggle("ghost", key !== k);
      b.setAttribute("aria-pressed", String(key === k));
    }
    line.textContent = "Oh no, the picture is all mixed up! Tap two pieces to swap them.";
    drawPicture();
    draw();
  }

  function free(place) { // says why, if a piece can't be moved
    if (J.done(order)) return say(line, "The picture is all done! Tap Next picture ▶ for another."), false;
    if (peek.getAttribute("aria-pressed") === "true") {
      peek.setAttribute("aria-pressed", "false");
      draw();
      return say(line, "All mixed up again! Now, which two shall we swap?"), false;
    }
    if (order[place] === place) return say(line, "That one is home already. Try the ones with a gap around them."), false;
    return true;
  }
  function tap(place) {
    if (!free(place)) return;
    if (held === null || held === place) {
      held = held === place ? null : place;
      draw();
      return say(line, held === null ? "Back it goes. Which one shall we move?" : "Got it! Now tap where it should go.");
    }
    trade(held, place);
  }
  function trade(a, b) {
    const before = J.home(order);
    order = J.swap(order, a, b);
    held = null;
    draw();
    const got = J.home(order) - before;
    if (J.done(order)) {
      say(line, `🎉 ${J.PICTURES[which].name}! ${level === "full" ? "All 16 pieces, what an eye!" : "What can you see in it?"}`);
      return root.GamesUI.celebrate();
    }
    const left = order.length - J.home(order);
    say(line, got === 2 ? `Two at once! 🏠🏠 ${left} to go.` : got ? `Click! That one is home. 🏠 ${left} to go.` : "Swapped! Not home yet. Look at the edges.");
  }

  // Dragging: the piece follows the finger, and lands on the place under it.
  function placeAt(x, y) {
    const r = board.getBoundingClientRect();
    const [col, row] = [(x - r.left) / r.width, (y - r.top) / r.height].map((v) => Math.floor(v * side()));
    return col >= 0 && row >= 0 && col < side() && row < side() ? row * side() + col : null;
  }
  board.addEventListener("pointerdown", (e) => {
    dragged = false;
    const place = placeAt(e.clientX, e.clientY);
    if (drag || place === null || order[place] === place || board.classList.contains("whole")) return;
    drag = { id: e.pointerId, place, x: e.clientX, y: e.clientY };
  });
  root.addEventListener("pointermove", (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    const [dx, dy] = [e.clientX - drag.x, e.clientY - drag.y];
    if (!dragged && Math.hypot(dx, dy) < 10) return;
    dragged = true;
    const piece = board.children[drag.place];
    piece.classList.add("moving");
    piece.style.transform = `translate(${dx}px, ${dy}px)`;
  });
  const drop = (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    const { place } = drag;
    drag = null;
    if (!dragged) return;
    root.setTimeout(() => { dragged = false; }, 0);
    const to = e.type === "pointerup" ? placeAt(e.clientX, e.clientY) : null;
    held = null;
    if (to === null || to === place) return draw();
    if (order[to] === to) {
      draw();
      return say(line, "Somebody lives there already! Try a place with a gap around it.");
    }
    trade(place, to);
  };
  root.addEventListener("pointerup", drop);
  root.addEventListener("pointercancel", drop);

  hint.addEventListener("click", () => {
    held = null;
    peek.setAttribute("aria-pressed", "false");
    draw(J.hint(order));
    say(line, "Try swapping the two that glow. ✨");
    root.GamesUI.inSight(line);
  });
  peek.addEventListener("click", () => {
    const on = peek.getAttribute("aria-pressed") !== "true";
    peek.setAttribute("aria-pressed", String(on));
    held = null;
    draw();
    say(line, on ? "This is the whole picture! Look well, then tap 👀 again." : "All mixed up again! Now, which two shall we swap?");
    root.GamesUI.inSight(line);
  });
  next.addEventListener("click", () => fresh(level, (which + 1) % J.PICTURES.length));

  stage.replaceChildren(
    el("div", { className: "row-buttons", role: "group", "aria-label": "How many pieces?" }, ...Object.values(levels)),
    line, board,
    el("div", { className: "row-buttons" }, hint, peek, next),
    paint
  );
  fresh("easy");
  root.GamesUI.boardKeys(board);
  root.JigsawGame = { order: () => order, picture: () => which }; // hooks for tests
})(typeof window !== "undefined" ? window : undefined);
