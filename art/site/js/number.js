// Colour by number: pick a number's paint, tap or slide over its squares, and a hidden picture comes out. A square only takes its own
// colour, so nothing can go wrong. When a number is done, the next one is picked. ✏️ Make one opens number-make.js: a child's own picture,
// hidden behind numbers for somebody else. Nothing is kept: the picture lives on this page only.
(function (root) {
  "use strict";
  const N = root.NumberPictures;
  const doc = root.document;
  const { SIDE, squareGrid } = root.SquareGrid;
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
  // While a finger slides, other numbers say nothing.
  const { board, cells } = squareGrid("Squares to colour", { start: () => {}, square: (i, sliding) => { if (!sliding || numberOf(i) === paint) colour(i); } });
  const next = el("button", { type: "button", className: "btn small", textContent: "Next ▶" });
  const fresh = el("button", { type: "button", className: "btn ghost small", textContent: "🧹 Again" });
  const own = el("button", { type: "button", className: "btn ghost small", textContent: "✏️ Make one" });
  let at = 0; // -1: a child's own
  let picture = N.PICTURES[0];
  let letters = []; // letters[0] is number 1
  let keys = [];
  let done = [];
  let paint = 0; // which number is on the brush
  let lost = null; // the coloured squares that 🧹 Again or Next ▶ just took away: one tap brings them back, until a new square is coloured

  const ink = (k) => N.INKS[letters[k]];
  const numberOf = (i) => letters.indexOf(picture.rows[Math.floor(i / SIDE)][i % SIDE]);
  const left = (k) => cells.reduce((n, _, i) => n + (!done[i] && numberOf(i) === k ? 1 : 0), 0);
  const finished = () => done.every(Boolean);

  function sync() {
    keys.forEach((b, k) => {
      const more = left(k);
      b.textContent = more ? String(k + 1) : "✓";
      b.classList.toggle("long", k > 8); // 10 and 11, in a picture of a child's own with every paint
      b.setAttribute("aria-pressed", String(k === paint && !finished()));
      b.setAttribute("aria-label", `${k + 1}: ${ink(k)[0]}, ${more ? `${more} left` : "done"}`);
    });
    cells.forEach((c, i) => {
      c.classList.toggle("mine", !done[i] && numberOf(i) === paint);
      c.setAttribute("aria-label", `Row ${Math.floor(i / SIDE) + 1}, square ${(i % SIDE) + 1}: ${done[i] ? ink(numberOf(i))[0] : numberOf(i) + 1}`);
    });
    board.classList.toggle("done", finished());
    fresh.textContent = lost ? "↩ Undo" : "🧹 Again";
  }
  function pick(k) {
    paint = k;
    line.textContent = left(k) ? `${k + 1} is ${ink(k)[0].toLowerCase()}. Tap or slide over the ${k + 1}s!` : `All the ${k + 1}s are done. Pick another number!`;
    sync();
  }
  function fill(i) {
    done[i] = true;
    cells[i].textContent = "";
    cells[i].style.setProperty("--c", ink(numberOf(i))[1]);
    cells[i].classList.add("full");
  }
  function colour(i) {
    if (done[i]) return;
    const k = numberOf(i);
    if (k !== paint) {
      line.textContent = `That one is a ${k + 1}. You have number ${paint + 1} on your brush.`;
      return;
    }
    fill(i);
    lost = null;
    if (finished()) {
      const { name, emoji } = picture;
      line.textContent = at < 0 ? "🎉 You found the hidden picture! Now you make one, and hide it." : `${emoji} It's ${name}! You found it.`;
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

  function show(i, rows) {
    at = i;
    picture = rows ? { rows } : N.PICTURES[at];
    letters = N.lettersOf(picture.rows);
    done = Array(SIDE * SIDE).fill(false);
    cells.forEach((c, k) => {
      c.classList.remove("full");
      c.textContent = String(numberOf(k) + 1);
    });
    keys = letters.map((_, k) => {
      const b = el("button", { type: "button", className: `swatch number-key${"syiw".includes(letters[k]) ? " light" : ""}${letters[k] === "w" ? " white" : ""}` });
      b.style.setProperty("--c", ink(k)[1]);
      b.addEventListener("click", () => pick(k));
      return b;
    });
    palette.replaceChildren(...keys);
    pick(0);
  }

  const rowsNow = () => (at < 0 ? picture.rows : undefined);
  const keep = () => {
    if (done.some(Boolean)) lost = { at, rows: rowsNow(), done, paint };
  };
  function bringBack() {
    const was = lost;
    lost = null;
    show(was.at, was.rows);
    was.done.forEach((yes, i) => yes && fill(i));
    pick(was.paint);
    line.textContent = `Here it is again! ${finished() ? "All done. ✓" : `${paint + 1} is ${ink(paint)[0].toLowerCase()}: ${left(paint)} to go.`}`;
  }
  next.addEventListener("click", () => {
    keep();
    show((at + 1) % N.PICTURES.length);
  });
  fresh.addEventListener("click", (e) => {
    if (e.detail > 1) return; // the second half of a double tap would take back the first
    if (lost) return bringBack();
    keep();
    show(at, rowsNow());
  });

  const puzzle = [palette, line, board, el("div", { className: "row-buttons number-buttons" }, next, own, fresh)];
  const sideways = root.matchMedia("(min-width: 35rem) and (max-height: 28rem)");
  function swap(nodes) { // the page may be scrolled: paints, words, squares and buttons all come into sight
    stage.replaceChildren(...nodes);
    const r = stage.getBoundingClientRect();
    if (sideways.matches) nodes[2].scrollIntoView({ block: "center" });
    else if (r.top < 60 || r.bottom > root.innerHeight) stage.scrollIntoView({ block: "start" });
  }
  const maker = root.NumberMake((rows) => {
    swap(puzzle);
    lost = null;
    show(-1, rows);
    line.textContent = `Hidden! Now pass it on. 🤫 1 is ${ink(0)[0].toLowerCase()}: tap or slide over the 1s.`;
  }, () => swap(puzzle));
  own.addEventListener("click", () => swap(maker.nodes));

  stage.replaceChildren(...puzzle);
  show(0);
  if (sideways.matches) board.scrollIntoView({ block: "center" }); // a phone turned sideways
  root.NumberPaint = { show, state: () => ({ at, paint, done: done.slice(), letters: letters.slice() }) }; // hooks for tests
})(typeof window !== "undefined" ? window : undefined);
