// Kolam: tap between two dots, and the lines cross there; tap again, and they bend back. Every line has its own colour, so a child can count
// them; one single line round every dot is the old art of it, and turns white, like rice flour. Nothing is marked, nothing is kept.
(function (root) {
  "use strict";
  const K = root.KolamLogic;
  const doc = root.document;
  const NS = "http://www.w3.org/2000/svg";
  const PAINTS = ["#ffffff", "#ffd43b", "#74c0fc", "#ff8fa3", "#8ce99a", "#ffa94d", "#c5b3ff", "#66d9e8"];
  const FLOOR = "#6d3420";
  const el = (tag, props, ...kids) => {
    const n = doc.createElement(tag);
    for (const [k, v] of Object.entries(props || {})) {
      if (k.startsWith("aria-") || k === "role") n.setAttribute(k, v);
      else n[k] = v;
    }
    n.append(...kids);
    return n;
  };
  const svg = (tag, attrs) => {
    const n = doc.createElementNS(NS, tag);
    for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
    return n;
  };
  const stage = doc.getElementById("art");
  let n = 5;
  let joined = K.surprise(n, Math.random);
  let mirror = true;
  let past = []; // what ↩️ goes back to: the dots and the gates
  let drawing = 0;

  const line = el("p", { className: "art-line kolam-line", role: "status" });
  const board = svg("svg", { class: "kolam-pad", role: "group" });
  const strings = svg("g", { class: "kolam-strings", "aria-hidden": "true" });
  const dots = svg("g", { class: "kolam-dots", "aria-hidden": "true" });
  const taps = svg("g", {});
  board.append(dots, strings, taps);
  const small = (text, onclick) => {
    const b = el("button", { type: "button", className: "btn small", textContent: text });
    b.addEventListener("click", () => {
      onclick();
      board.scrollIntoView({ block: "nearest" }); // what a button changes is always in sight
    });
    return b;
  };
  const sizes = K.SIZES.map((s) => {
    const b = small(String(s), () => change(s, K.surprise(s, Math.random), fresh));
    b.setAttribute("aria-label", `${s} by ${s} dots`);
    return b;
  });
  const glass = small("🪞 Mirror", () => {
    mirror = !mirror;
    glass.setAttribute("aria-pressed", String(mirror));
    line.textContent = mirror ? "🪞 One tap changes all four sides." : "One tap changes just one place.";
  });
  const undo = small("↩️ Undo", () => {
    if (!past.length) return;
    [n, joined] = past.pop();
    show(count());
  });
  const surprise = small("🎲 Surprise", () => change(n, K.surprise(n, Math.random), fresh));
  const again = small("✍️ Draw it", watch);
  const clear = small("🧹 Clear", () => change(n, K.blank(n), () => "Each dot has its own ring. Tap between two of them!"));
  const save = small("💾 Save", () => {
    root.ArtSave.savePng(picture(), "my-amuse-kolam.png", (ok) => {
      line.textContent = ok ? "💾 Saved to this device as my-amuse-kolam.png." : "Sorry, this browser can't save pictures. Try a screenshot!";
    });
  });

  const fresh = () => (K.lines(n, joined).length === 1 ? "🎲 One single line! Tap ✍️ and follow it." : "🎲 A new one. " + count());

  /** How many lines there are, and what to try next. */
  function count(before) {
    const now = K.lines(n, joined).length;
    if (now === 1) return "🎉 One single line goes round every dot!";
    return `${now} lines${before && before !== now ? `, and it was ${before}` : ""}. Can you make it just one?`;
  }

  /** Every change goes through here, so ↩️ knows it. */
  function change(size, gates, say) {
    past.push([n, joined]);
    if (past.length > 60) past.shift();
    [n, joined] = [size, gates];
    show(say());
  }

  function gate(i, focus) {
    const before = K.lines(n, joined).length;
    change(n, K.tap(n, joined, i, mirror), () => count(before));
    if (focus) taps.children[i].focus();
  }

  const colour = (i) => PAINTS[i % PAINTS.length];
  function show(words) {
    root.clearTimeout(drawing);
    board.classList.remove("drawing");
    const side = n * K.CELL;
    board.setAttribute("viewBox", `-10 -10 ${side + 20} ${side + 20}`);
    board.setAttribute("aria-label", `A kolam of ${n} by ${n} dots`);
    const all = K.lines(n, joined);
    strings.replaceChildren(...all.map((l, i) => svg("path", { d: K.path(l), stroke: colour(i), pathLength: 1 })));
    dots.replaceChildren(...Array.from({ length: n * n }, (_, i) => svg("circle", { cx: ((i % n) + 0.5) * K.CELL, cy: (Math.floor(i / n) + 0.5) * K.CELL, r: 9 })));
    const gates = K.gates(n);
    if (taps.children.length !== gates.length) {
      taps.replaceChildren(...gates.map((g, i) => {
        const [cx, cy] = K.middle(g);
        return svg("circle", { class: "kolam-gate", cx, cy, r: 35, role: "button", tabindex: i ? -1 : 0 });
      }));
    }
    gates.forEach((g, i) => {
      const t = taps.children[i];
      t.setAttribute("aria-pressed", String(joined[i]));
      t.setAttribute("aria-label", `Row ${g.r + 1}, dot ${g.c + 1}, and the one ${g.right ? "to its right" : "below"}`);
    });
    sizes.forEach((b, i) => b.setAttribute("aria-pressed", String(K.SIZES[i] === n)));
    undo.disabled = !past.length;
    line.textContent = words;
  }

  /** ✍️ The lines draw themselves, one after the other, the way a hand would go round. */
  function watch() {
    show(line.textContent);
    const all = K.lines(n, joined);
    const total = all.reduce((sum, l) => sum + l.length, 0);
    const seconds = Math.min(12, 2 + total * 0.06);
    let from = 0;
    all.forEach((l, i) => {
      const p = strings.children[i];
      p.style.animationDuration = `${(l.length / total) * seconds}s`;
      p.style.animationDelay = `${(from / total) * seconds}s`;
      from += l.length;
    });
    board.classList.add("drawing");
    line.textContent = all.length === 1 ? "✍️ Follow it with your finger: it never stops!" : `✍️ ${all.length} lines, one after the other…`;
    drawing = root.setTimeout(() => show(count()), seconds * 1000 + 300);
  }

  /** The same kolam on a canvas, to save. */
  function picture() {
    const canvas = el("canvas", { width: 1000, height: 1000 });
    const pen = canvas.getContext("2d");
    pen.fillStyle = FLOOR;
    pen.fillRect(0, 0, 1000, 1000);
    const k = 1000 / (n * K.CELL + 40);
    pen.scale(k, k);
    pen.translate(20, 20);
    pen.fillStyle = "#ffe8cc";
    for (const d of dots.children) {
      pen.beginPath();
      pen.arc(d.getAttribute("cx"), d.getAttribute("cy"), 9, 0, 7);
      pen.fill();
    }
    pen.lineWidth = 9;
    pen.lineJoin = "round";
    K.lines(n, joined).forEach((l, i) => {
      pen.strokeStyle = colour(i);
      pen.stroke(new root.Path2D(K.path(l)));
    });
    return canvas;
  }

  /** The gate nearest to a tap, so a small finger needn't be exact. */
  function nearest(e) {
    const direct = [...taps.children].indexOf(e.target);
    if (direct >= 0) return direct;
    const box = board.getBoundingClientRect();
    const unit = (n * K.CELL + 20) / box.width;
    const [x, y] = [(e.clientX - box.left) * unit - 10, (e.clientY - box.top) * unit - 10];
    const far = K.gates(n).map((g) => Math.hypot(K.middle(g)[0] - x, K.middle(g)[1] - y));
    return far.indexOf(Math.min(...far));
  }
  board.addEventListener("click", (e) => gate(nearest(e)));
  // Keys: one stop for Tab, arrows to the next place between two dots, Enter or Space to change it.
  board.addEventListener("keydown", (e) => {
    const i = [...taps.children].indexOf(e.target);
    if (i < 0) return;
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      gate(i, true);
      return;
    }
    const way = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
    if (!way) return;
    e.preventDefault();
    const here = K.middle(K.gates(n)[i]);
    let best = -1;
    let least = Infinity;
    K.gates(n).forEach((g, j) => {
      const [dx, dy] = [K.middle(g)[0] - here[0], K.middle(g)[1] - here[1]];
      const along = dx * way[0] + dy * way[1];
      const across = Math.abs(dx * way[1]) + Math.abs(dy * way[0]);
      if (along > 0 && along + across * 2 < least) [best, least] = [j, along + across * 2];
    });
    if (best < 0) return;
    e.target.setAttribute("tabindex", -1);
    taps.children[best].setAttribute("tabindex", 0);
    taps.children[best].focus();
  });

  glass.setAttribute("aria-pressed", "true");
  stage.append(
    el("div", { className: "row-buttons kolam-top" }, el("span", { className: "kolam-word", textContent: "Dots" }), ...sizes, glass, save),
    line, board,
    el("div", { className: "row-buttons kolam-buttons" }, undo, surprise, again, clear),
    el("p", { className: "hint kolam-hint", textContent: "In many Tamil homes, somebody draws a kolam by the door in the morning, often with rice flour. So the ants get breakfast, too! 🐜 Try yours outside with chalk: first the dots, then the line." }));
  if (root.matchMedia("(min-width: 35rem) and (max-height: 28rem)").matches) board.scrollIntoView({ block: "center" }); // a phone turned sideways
  show("Tap between two dots, and see what the line does!");
  root.KolamPad = { state: () => ({ n, joined: joined.slice(), mirror }), set: (size, gates) => change(size, gates, count) };
})(window);
