// Join the dots: tap (or slide a finger over) the numbers in order, and the hidden picture appears in colour.
// The green dot is always the next one, so nobody has to know the numbers yet, and a wrong dot is never a mistake: its number is said, and the
// green one waves. Count in ones, twos, fives or tens. Tap the finished picture for another colour. Nothing is stored or sent.
(function (root) {
  "use strict";
  const D = root.DotsPictures;
  const doc = root.document;
  const SVG = "http://www.w3.org/2000/svg";
  const el = (tag, props, ...kids) => {
    const n = doc.createElement(tag);
    for (const [k, v] of Object.entries(props || {})) {
      if (k.startsWith("aria-") || k === "role") n.setAttribute(k, v);
      else n[k] = v;
    }
    n.append(...kids);
    return n;
  };
  const svg = (tag, attrs, ...kids) => {
    const n = doc.createElementNS(SVG, tag);
    for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, String(v));
    n.append(...kids);
    return n;
  };
  const TAP = 34; // how far from a dot a tap may land, on the 400 x 400 page
  const SLIDE = 24;
  const COLOURS = ["#ff8787", "#ffd43b", "#69db7c", "#74c0fc", "#b197fc", "#f783ac"];

  const stage = doc.getElementById("art");
  const line = el("p", { className: "art-line dots-line", "aria-live": "polite" });
  const board = svg("svg", { class: "pad dots-pad", viewBox: "0 0 400 400", role: "group", "aria-label": "Dots to join" });
  const caption = el("p", { className: "print-only" });
  let level = "small";
  let step = 1;
  let picture = null;
  let joined = 0; // how many dots are joined
  const sliding = new Map(); // the fingers that are down, and where each one was last
  let colour = 0;
  let nodes = [];
  let path = null;
  const seen = {}; // the last picture of each level, so the next one is another

  const number = (i) => (i + 1) * step;
  const finished = () => joined === picture.dots.length;

  const small = (label, act) => {
    const b = el("button", { type: "button", className: "btn ghost small", textContent: label });
    b.addEventListener("click", act);
    return b;
  };
  const levels = D.LEVELS.map(([id, label]) => [id, small(label, () => { level = id; another(); })]);
  const steps = D.STEPS.map((s) => [s, small(`${s} ${s * 2} ${s * 3}`, () => { step = s; start(picture); })]);
  for (const [s, b] of steps) b.setAttribute("aria-label", `Count in ${{ 1: "ones", 2: "twos", 5: "fives", 10: "tens" }[s]}`);
  const next = el("button", { type: "button", className: "btn" });
  next.addEventListener("click", (e) => {
    another();
    if (!e.detail) nodes[0].focus({ preventScroll: true }); // by key: straight to the first dot
  });
  const again = small("🔄 Again", () => start(picture));
  const print = small("🖨️ Print", () => root.print());
  print.hidden = typeof root.print !== "function";

  function mark(list, chosen) {
    for (const [id, b] of list) {
      b.className = `btn small${id === chosen ? "" : " ghost"}`;
      b.setAttribute("aria-pressed", String(id === chosen));
    }
  }

  // Every picture of a level comes once before any comes again.
  function another() {
    const all = D.PICTURES.filter((p) => p.level === level);
    let left = all.filter((p) => !(seen[level] || []).includes(p.id));
    if (!left.length) {
      seen[level] = seen[level].slice(-1);
      left = all.filter((p) => p.id !== seen[level][0]);
    }
    const p = left[Math.floor(Math.random() * left.length)];
    seen[level] = [...(seen[level] || []), p.id];
    start(p);
  }

  function start(p) {
    picture = p;
    joined = 0;
    sliding.clear();
    path = svg("path", { class: "dots-path", d: "", fill: "none" });
    nodes = p.dots.map(([x, y], i) => {
      const [tx, ty] = D.labelAt(p.dots, i);
      const text = svg("text", { x: tx, y: ty, class: number(i) > 99 ? "long" : "" });
      text.textContent = String(number(i));
      const g = svg("g", { class: "dots-dot" }, svg("circle", { cx: x, cy: y, r: 7 }), text);
      g.addEventListener("keydown", (e) => {
        if (e.key !== "Enter" && e.key !== " ") return;
        e.preventDefault();
        join();
        (finished() ? next : nodes[joined]).focus();
      });
      return g;
    });
    board.replaceChildren(path, ...nodes);
    board.classList.remove("done");
    caption.textContent = `Join the dots from ${number(0)} to ${number(p.dots.length - 1)}. Joined by: ______________________`;
    line.textContent = `Find ${number(0)}. It's the green dot! 🟢`;
    sync();
  }

  function sync() {
    mark(levels, level);
    mark(steps, step);
    next.textContent = finished() ? "Next one ▶" : "🎲 Another one";
    next.className = finished() ? "btn small" : "btn ghost small";
    again.hidden = !joined;
    nodes.forEach((g, i) => {
      const now = i === joined;
      g.setAttribute("class", `dots-dot${i < joined ? " joined" : now ? " next" : ""}`);
      g.setAttribute("tabindex", now ? "0" : "-1");
      if (now) {
        g.setAttribute("role", "button");
        g.setAttribute("aria-label", `Join dot ${number(i)}`);
      } else {
        g.removeAttribute("role");
        g.removeAttribute("aria-label");
      }
    });
    const d = picture.dots.slice(0, joined).map((p) => p.join(" ")).join(" L ");
    path.setAttribute("d", d ? `M ${d}${finished() ? " Z" : ""}` : "");
  }

  function join() {
    if (finished()) return;
    joined += 1;
    sync();
    if (finished()) finish();
    else line.textContent = `${number(joined - 1)}! Now find ${number(joined)}. 🟢`;
  }

  function finish() {
    sliding.clear();
    path.setAttribute("fill", picture.fill);
    board.append(svg("g", { class: "dots-more" }, ...picture.more.map(([tag, attrs]) => svg(tag, attrs))));
    board.classList.add("done");
    line.textContent = picture.say;
    caption.textContent = "Joined by: ______________________";
    colour = 0;
  }

  const place = (e) => {
    const r = board.getBoundingClientRect();
    return [((e.clientX - r.left) / r.width) * 400, ((e.clientY - r.top) / r.height) * 400];
  };
  const nearNext = (x, y, reach) => D.dotNear([picture.dots[joined]], x, y, reach) === 0;
  board.addEventListener("pointerdown", (e) => {
    if (finished()) { // a finished picture: another colour with every tap
      path.setAttribute("fill", COLOURS[colour++ % COLOURS.length]);
      return;
    }
    const [x, y] = place(e);
    sliding.set(e.pointerId, [x, y]);
    if (nearNext(x, y, TAP)) return join();
    const other = D.dotNear(picture.dots, x, y, TAP);
    if (other >= joined) {
      line.textContent = `That's ${number(other)}. Can you find ${number(joined)}? 🟢`;
      const g = nodes[joined];
      g.classList.remove("wave");
      g.getBoundingClientRect(); // start the wave again
      g.classList.add("wave");
    }
  });
  board.addEventListener("pointermove", (e) => {
    const from = sliding.get(e.pointerId);
    if (!from || finished()) return;
    const to = place(e);
    sliding.set(e.pointerId, to);
    // A quick finger jumps right over a dot: look at the places in between, too.
    const steps = Math.max(1, Math.ceil(Math.hypot(to[0] - from[0], to[1] - from[1]) / 10));
    for (let k = 1; k <= steps && !finished(); k++) {
      if (nearNext(from[0] + ((to[0] - from[0]) * k) / steps, from[1] + ((to[1] - from[1]) * k) / steps, SLIDE)) join();
    }
  });
  for (const over of ["pointerup", "pointercancel"]) root.addEventListener(over, (e) => sliding.delete(e.pointerId));

  stage.replaceChildren(
    el("div", { className: "row-buttons brushes", role: "group", "aria-label": "How many dots" }, ...levels.map((x) => x[1])),
    el("div", { className: "row-buttons brushes", role: "group", "aria-label": "How to count" }, ...steps.map((x) => x[1])),
    line,
    board,
    el("div", { className: "row-buttons dots-buttons" }, next, again, print),
    caption
  );
  another();
  if (root.matchMedia("(min-width: 35rem) and (max-height: 28rem)").matches) board.scrollIntoView({ block: "center" }); // a phone turned sideways: all of the paper
  root.JoinDots = { picture: () => picture.id, dots: () => picture.dots.map((p) => p.slice()), joined: () => joined, step: () => step, start: (id) => start(D.PICTURES.find((p) => p.id === id)) }; // hooks for tests
})(typeof window !== "undefined" ? window : undefined);
