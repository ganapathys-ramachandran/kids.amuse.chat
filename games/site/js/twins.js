// Spot the difference: tap whatever is not the same, in either picture. No clock, and a wrong tap costs nothing.
(function (root) {
  "use strict";
  const T = root.TwinsLogic;
  const { PICTURES } = root.JigsawLogic;
  const { el, say } = root.GamesUI;
  const rand = root.IdlyRandom || Math.random;
  const NS = "http://www.w3.org/2000/svg";
  const stage = document.getElementById("game");
  let level = "easy";
  let which = Math.floor(rand() * PICTURES.length);
  let puzzle = null;
  let found = [];

  const svg = (tag, attrs, ...kids) => {
    const n = document.createElementNS(NS, tag);
    for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
    n.append(...kids);
    return n;
  };
  const small = (text, props) => el("button", { type: "button", className: "btn ghost small", textContent: text, ...props });
  const levels = {};
  for (const [k, v] of Object.entries(T.LEVELS)) (levels[k] = small(v.label, { "aria-label": `${v.count} differences` })).addEventListener("click", () => fresh(k));
  const line = el("p", { className: "bot-line above", "aria-live": "polite" });
  const board = el("div", { className: "twins", role: "group", "aria-label": "Two pictures that are nearly the same" });
  const hint = small("💡 Hint");
  const next = el("button", { type: "button", className: "btn small", textContent: "Next picture ▶" });
  const done = () => found.length === puzzle.changes.length;
  const left = () => puzzle.changes.length - found.length;

  // Nine buttons lie over each picture, one for each ninth, so keys and a screen reader can play as well.
  const halves = [0, 1].map((side) => {
    const picture = svg("svg", { viewBox: "0 0 120 120", "aria-hidden": "true" });
    const cells = Array.from({ length: 9 }, (_, cell) => {
      const b = el("button", { type: "button", className: "twins-cell" });
      b.addEventListener("click", (e) => {
        const r = picture.getBoundingClientRect();
        const middle = [(cell % 3) * 40 + 20, Math.floor(cell / 3) * 40 + 20];
        const at = e.detail ? [((e.clientX - r.left) / r.width) * 120, ((e.clientY - r.top) / r.height) * 120] : middle; // a key has no place
        tap(...at);
      });
      return b;
    });
    const half = el("div", { className: "twins-half" }, el("div", { className: "twins-cells" }, ...cells));
    half.prepend(picture);
    board.append(half);
    return { side, picture, cells };
  });

  function draw(glow = null) {
    const p = PICTURES[which];
    const shade = (id, [a, b]) => svg("linearGradient", { id, x2: 1, y2: 1 }, svg("stop", { offset: 0, "stop-color": a }), svg("stop", { offset: 1, "stop-color": b }));
    for (const { side, picture, cells } of halves) {
      const things = puzzle.sides[side];
      const ring = (cell, cls) => {
        const { x, y, size } = puzzle.sides[1 - puzzle.changes.find((c) => c.cell === cell).side][cell]; // around the thing as it was
        return svg("circle", { cx: x, cy: y - size * 0.36, r: Math.max(12, size * 0.62), class: cls });
      };
      picture.replaceChildren(
        svg("defs", {}, shade(`twins-sky-${side}`, p.sky), shade(`twins-ground-${side}`, p.ground)),
        svg("rect", { width: 120, height: 120, fill: `url(#twins-sky-${side})` }),
        svg("path", { d: `M0 ${p.line}Q30 ${p.line - 8} 60 ${p.line}T120 ${p.line}V120H0Z`, fill: `url(#twins-ground-${side})` }),
        ...things.filter((t) => t.what).map(({ what, x, y, size, turned }) => {
          const n = svg("text", { x: 0, y: 0, "font-size": size, "text-anchor": "middle", transform: `translate(${x} ${y})${turned ? " scale(-1 1)" : ""}` });
          n.textContent = what;
          return n;
        }),
        ...found.map((c) => ring(c, "twins-found")),
        ...(glow === null ? [] : [ring(glow, "twins-glow")])
      );
      cells.forEach((b, cell) => {
        const t = things[cell];
        const plain = PICTURES[which].things.find((x) => T.cellOf(x) === cell);
        const what = t.what ? `${t.size < plain[3] ? "small " : ""}${t.what}${t.turned ? ", turned round" : ""}` : "nothing";
        b.setAttribute("aria-label", `${side ? "Right" : "Left"} picture, place ${cell + 1}: ${what}${found.includes(cell) ? ", found" : ""}`);
      });
    }
    hint.hidden = done();
    next.classList.toggle("ghost", !done());
  }

  function fresh(k, picture = which) {
    level = k;
    which = picture;
    puzzle = T.make(PICTURES[which].things, k, rand);
    found = [];
    for (const [key, b] of Object.entries(levels)) {
      b.classList.toggle("ghost", key !== k);
      b.setAttribute("aria-pressed", String(key === k));
    }
    line.textContent = `Nearly twins! Find ${puzzle.changes.length} things that differ, and tap them.`;
    draw();
  }

  function tap(x, y) {
    if (done()) return say(line, "You found them all! Tap Next picture ▶ for another.");
    const change = T.changeAt(puzzle, x, y);
    if (!change) return say(line, "That's the same in both. Look left, look right, and try again. 👀");
    if (found.includes(change.cell)) return say(line, `You found that one already! ${left()} to go.`);
    found.push(change.cell);
    draw();
    if (!done()) return say(line, `${T.tell(change)} ${left()} to go.`);
    say(line, `${T.tell(change)} That's all ${puzzle.changes.length}! 🎉`);
    root.GamesUI.celebrate();
  }

  hint.addEventListener("click", () => {
    draw(puzzle.changes.find((c) => !found.includes(c.cell)).cell);
    say(line, "Look inside the ring, left and right. What's different? ✨");
    root.GamesUI.inSight(line);
  });
  next.addEventListener("click", () => fresh(level, (which + 1) % PICTURES.length));

  stage.replaceChildren(
    el("div", { className: "row-buttons", role: "group", "aria-label": "How many differences?" }, ...Object.values(levels)),
    line, board,
    el("div", { className: "row-buttons" }, hint, next)
  );
  fresh("easy");
  root.TwinsGame = { puzzle: () => puzzle, found: () => found, picture: () => which, tap }; // hooks for tests
})(typeof window !== "undefined" ? window : undefined);
