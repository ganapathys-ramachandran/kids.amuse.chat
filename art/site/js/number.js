// Colour by number: pick a number's paint, tap or slide over its squares, and a hidden picture comes out. A square only takes its own
// colour, so nothing can go wrong. When a number is done, the next one is picked. Nothing is kept: the picture lives on this page only.
(function (root) {
  "use strict";
  const N = root.NumberPictures;
  const doc = root.document;
  const SIDE = 10;
  const el = (tag, props, ...kids) => {
    const n = doc.createElement(tag);
    for (const [k, v] of Object.entries(props || {})) {
      if (k.startsWith("aria-") || k.startsWith("data-") || k === "role") n.setAttribute(k, v);
      else n[k] = v;
    }
    n.append(...kids);
    return n;
  };
  const stage = doc.getElementById("art");
  const line = el("p", { className: "art-line number-line", "aria-live": "polite" });
  const palette = el("div", { className: "swatches number-keys", role: "group", "aria-label": "Paints" });
  const board = el("div", { className: "number-pad", role: "group", "aria-label": "Squares to colour" });
  const next = el("button", { type: "button", className: "btn small", textContent: "Next picture ▶" });
  const fresh = el("button", { type: "button", className: "btn ghost small", textContent: "🧹 Start again" });
  let at = 0;
  let letters = []; // letters[0] is number 1
  let cells = [];
  let keys = [];
  let done = [];
  let paint = 0; // which number is on the brush
  let last = null; // the square a sliding finger was on

  const ink = (k) => N.INKS[letters[k]];
  const numberOf = (i) => letters.indexOf(N.PICTURES[at].rows[Math.floor(i / SIDE)][i % SIDE]);
  const left = (k) => cells.reduce((n, _, i) => n + (!done[i] && numberOf(i) === k ? 1 : 0), 0);
  const finished = () => done.every(Boolean);

  function sync() {
    keys.forEach((b, k) => {
      const more = left(k);
      b.textContent = more ? String(k + 1) : "✓";
      b.setAttribute("aria-pressed", String(k === paint && !finished()));
      b.setAttribute("aria-label", `${k + 1}: ${ink(k)[0]}, ${more ? `${more} left` : "done"}`);
    });
    cells.forEach((c, i) => {
      c.classList.toggle("mine", !done[i] && numberOf(i) === paint);
      c.setAttribute("aria-label", `Row ${Math.floor(i / SIDE) + 1}, square ${(i % SIDE) + 1}: ${done[i] ? ink(numberOf(i))[0] : numberOf(i) + 1}`);
    });
    board.classList.toggle("done", finished());
  }
  function pick(k) {
    paint = k;
    line.textContent = left(k) ? `${k + 1} is ${ink(k)[0].toLowerCase()}. Tap or slide over the ${k + 1}s!` : `All the ${k + 1}s are done. Pick another number!`;
    sync();
  }
  function colour(i) {
    if (done[i]) return;
    const k = numberOf(i);
    if (k !== paint) {
      line.textContent = `That one is a ${k + 1}. You have number ${paint + 1} on your brush.`;
      return;
    }
    done[i] = true;
    cells[i].textContent = "";
    cells[i].style.setProperty("--c", ink(k)[1]);
    cells[i].classList.add("full");
    if (finished()) {
      const { name, emoji } = N.PICTURES[at];
      line.textContent = `${emoji} It's ${name}! You found it.`;
      sync();
    } else if (!left(k)) {
      const more = letters.findIndex((_, j) => left(j) > 0);
      pick(more);
      line.textContent = `All the ${k + 1}s are done! ✓ Now ${more + 1}: ${ink(more)[0].toLowerCase()}.`;
    } else {
      line.textContent = `${k + 1} is ${ink(k)[0].toLowerCase()}: ${left(k)} to go.`;
      sync();
    }
  }

  function show(i) {
    at = i;
    letters = N.lettersOf(N.PICTURES[at].rows);
    done = Array(SIDE * SIDE).fill(false);
    cells = done.map((_, k) => el("button", { type: "button", className: "number-cell", textContent: String(numberOf(k) + 1), tabIndex: k ? -1 : 0 }));
    keys = letters.map((_, k) => {
      const b = el("button", { type: "button", className: `swatch number-key${"syiw".includes(letters[k]) ? " light" : ""}${letters[k] === "w" ? " white" : ""}` });
      b.style.setProperty("--c", ink(k)[1]);
      b.addEventListener("click", () => pick(k));
      return b;
    });
    board.replaceChildren(...cells);
    palette.replaceChildren(...keys);
    pick(0);
  }

  // A finger: down on a square, then sliding. A quick one jumps, so the places in between count, too. While it slides, other numbers say nothing.
  const under = (x, y) => cells.indexOf(doc.elementFromPoint(x, y));
  board.addEventListener("pointerdown", (e) => {
    const i = under(e.clientX, e.clientY);
    if (i < 0) return;
    if (e.pointerId !== undefined && board.hasPointerCapture && e.target.hasPointerCapture && e.target.hasPointerCapture(e.pointerId)) e.target.releasePointerCapture(e.pointerId);
    last = [e.clientX, e.clientY];
    colour(i);
  });
  root.addEventListener("pointermove", (e) => {
    if (!last) return;
    const [x, y] = last;
    const steps = Math.ceil(Math.hypot(e.clientX - x, e.clientY - y) / 8);
    for (let s = 1; s <= steps; s++) {
      const i = under(x + ((e.clientX - x) * s) / steps, y + ((e.clientY - y) * s) / steps);
      if (i >= 0 && last && numberOf(i) === paint) colour(i);
    }
    if (last) last = [e.clientX, e.clientY];
  });
  for (const end of ["pointerup", "pointercancel"]) root.addEventListener(end, () => { last = null; });
  // Keys: one stop for Tab, arrows inside, Enter or Space colours.
  board.addEventListener("click", (e) => { if (e.detail === 0 && cells.includes(e.target)) colour(cells.indexOf(e.target)); });
  board.addEventListener("keydown", (e) => {
    const i = cells.indexOf(e.target);
    const to = { ArrowLeft: i % SIDE ? i - 1 : i, ArrowRight: i % SIDE < SIDE - 1 ? i + 1 : i, ArrowUp: i - SIDE, ArrowDown: i + SIDE }[e.key];
    if (i < 0 || to === undefined) return;
    e.preventDefault();
    if (!cells[to]) return;
    cells[i].tabIndex = -1;
    cells[to].tabIndex = 0;
    cells[to].focus();
  });
  next.addEventListener("click", () => show((at + 1) % N.PICTURES.length));
  fresh.addEventListener("click", () => show(at));

  stage.replaceChildren(palette, line, board, el("div", { className: "row-buttons" }, next, fresh));
  show(0);
  if (root.matchMedia("(min-width: 35rem) and (max-height: 28rem)").matches) board.scrollIntoView({ block: "center" }); // a phone turned sideways
  root.NumberPaint = { show, state: () => ({ at, paint, done: done.slice(), letters: letters.slice() }) }; // hooks for tests
})(typeof window !== "undefined" ? window : undefined);
