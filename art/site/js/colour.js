// Colouring pages: pick a colour (or 🌈, which changes on every tap) and a paint (plain, dots, stripes or
// stars), then tap a shape to fill it. A new mandala every time, or a scene. When every shape is coloured the
// picture comes alive; 🎬 plays it again. Shapes are buttons too (Tab, then Enter or Space). ↩️ Undo goes back
// one tap. 💾 Save picture saves an SVG on this device; 🖨️ Print opens the browser's own print box.
(function (root) {
  "use strict";
  const A = root.ArtLogic;
  const doc = root.document;
  const SVG = "http://www.w3.org/2000/svg";
  const el = (tag, props, ...kids) => {
    const n = doc.createElement(tag);
    for (const [k, v] of Object.entries(props || {})) {
      if (k.startsWith("aria-") || k.startsWith("data-") || k === "role") n.setAttribute(k, v);
      else n[k] = v;
    }
    n.append(...kids);
    return n;
  };
  const svg = (tag, attrs) => {
    const n = doc.createElementNS(SVG, tag);
    for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, String(v));
    return n;
  };
  const NAMES = ["Black", "Red", "Orange", "Yellow", "Green", "Blue", "Purple", "Pink", "Brown", "White"];
  const PAINT_LABELS = { plain: "🖍️ Plain", dots: "⚪ Dots", stripes: "🦓 Stripes", stars: "⭐ Stars" };
  const WHITE = "#ffffff";
  const RAINBOW = "rainbow";

  const stage = doc.getElementById("art");
  const holder = el("div", { className: "colour-page" });
  const line = el("p", { className: "art-line", "aria-live": "polite" });
  let colour = A.COLOURS[1];
  let paint = "plain";
  let rainbowAt = 0;
  let undo = []; // [shape id, the fill it had before], newest last
  let name = "mandala";
  let group = "new"; // which kind of picture the buttons show
  let page = null;
  let fills = [];
  let picture = null;

  const swatches = A.COLOURS.map((c, k) => {
    const b = el("button", { type: "button", className: "swatch" + (c === "#ffffff" ? " white" : ""), "aria-label": NAMES[k] });
    b.style.setProperty("--c", c);
    b.addEventListener("click", () => {
      colour = c;
      sync();
      line.textContent = `${NAMES[k]}! Tap a shape to fill it.`;
    });
    return b;
  });
  const rainbow = el("button", { type: "button", className: "swatch rainbow", "aria-label": "Rainbow" });
  rainbow.addEventListener("click", () => {
    colour = RAINBOW;
    sync();
    line.textContent = "🌈 Rainbow! Every tap is a new colour.";
  });
  const paints = Object.keys(PAINT_LABELS).map((k) => {
    const b = el("button", { type: "button", className: "btn ghost small", textContent: PAINT_LABELS[k] });
    b.addEventListener("click", () => {
      paint = k;
      if (k !== "plain" && colour === WHITE) colour = RAINBOW; // white marks on white would not show
      sync();
      line.textContent = k === "plain" ? "Plain paint." : `${PAINT_LABELS[k]}! Tap a shape to try it.`;
    });
    return [k, b];
  });
  const pages = A.PAGE_LIST.map((p) => {
    const b = el("button", { type: "button", className: "btn ghost small", textContent: p.label });
    b.addEventListener("click", () => showPage(p.id));
    return [p.id, b, p.group];
  });
  const groups = Object.entries(A.GROUPS).map(([g, label]) => {
    const b = el("button", { type: "button", className: "btn ghost small", textContent: label });
    b.addEventListener("click", () => {
      group = g;
      sync();
    });
    return [g, b];
  });
  const pageRow = el("div", { className: "row-buttons pages", role: "group", "aria-label": "Pictures" }, ...pages.map((x) => x[1]));
  const surprise = el("button", { type: "button", className: "btn ghost small", textContent: "🎲 Surprise" });
  surprise.addEventListener("click", () => {
    const others = A.PAGES.filter((p) => p !== name);
    showPage(others[Math.floor(Math.random() * others.length)]);
  });
  const fresh = el("button", { type: "button", className: "btn ghost small", textContent: "🧹 Start again" });
  const undoBtn = el("button", { type: "button", className: "btn ghost small", textContent: "↩️ Undo" });
  const again = el("button", { type: "button", className: "btn small", textContent: "🎬 Play again", hidden: true });
  const save = el("button", { type: "button", className: "btn small", textContent: "💾 Save picture" });

  const print = el("button", { type: "button", className: "btn small", textContent: "🖨️ Print", hidden: typeof root.print !== "function" });
  const caption = el("p", { className: "print-only" }); // on paper only: the picture's name and a line for the artist's

  const finished = () => fills.length > 0 && fills.every((f) => f !== WHITE);
  const calm = () => !!root.matchMedia && root.matchMedia("(prefers-reduced-motion: reduce)").matches;

  function sync() {
    swatches.forEach((b, k) => b.setAttribute("aria-pressed", String(A.COLOURS[k] === colour)));
    rainbow.setAttribute("aria-pressed", String(colour === RAINBOW));
    for (const [k, b] of paints) {
      b.className = "btn small" + (k === paint ? "" : " ghost");
      b.setAttribute("aria-pressed", String(k === paint));
    }
    undoBtn.disabled = !undo.length;
    again.hidden = !finished() || calm();
    for (const [g, b] of groups) {
      b.className = "btn small" + (g === group ? "" : " ghost");
      b.setAttribute("aria-pressed", String(g === group));
    }
    for (const [p, b, g] of pages) {
      b.hidden = g !== group;
      b.className = "btn small" + (p === name ? "" : " ghost");
      b.setAttribute("aria-pressed", String(p === name));
    }
  }

  function shapeNode(s, common) {
    if (s.kind === "circle") return svg("circle", { ...common, cx: s.cx, cy: s.cy, r: s.r });
    if (s.kind === "ellipse") return svg("ellipse", { ...common, cx: s.cx, cy: s.cy, rx: s.rx, ry: s.ry });
    if (s.kind === "rect") return svg("rect", { ...common, x: s.x, y: s.y, width: s.w, height: s.h });
    return svg("path", { ...common, d: s.d });
  }

  // The fill for the next tap: a plain colour, or a pattern of white marks over it (made the first time).
  function nextFill() {
    const c = colour === RAINBOW ? A.RAINBOW[rainbowAt++ % A.RAINBOW.length] : colour;
    const tile = A.PATTERNS[paint];
    if (!tile || c === WHITE) return c;
    const id = `${paint}-${c.slice(1)}`;
    const defs = picture.querySelector("defs");
    if (!defs.querySelector(`[id="${id}"]`)) {
      const p = svg("pattern", { id, width: tile.size, height: tile.size, patternUnits: "userSpaceOnUse", patternTransform: `rotate(${tile.turn})` });
      p.append(svg("rect", { width: tile.size, height: tile.size, fill: c }));
      for (const m of tile.marks) p.append(shapeNode(m, { fill: WHITE, "fill-opacity": 0.8 }));
      defs.append(p);
    }
    return `url(#${id})`;
  }

  function setFill(id, fill) {
    fills[id] = fill;
    picture.querySelector(`[data-id="${id}"]`).setAttribute("fill", fill);
  }

  function comeAlive() {
    picture.classList.remove("alive");
    picture.getBoundingClientRect(); // so the animations start from the beginning again
    picture.classList.add("alive");
  }

  function fillShape(id) {
    const before = finished();
    const old = fills[id];
    setFill(id, nextFill());
    if (fills[id] !== old) undo.push([id, old]);
    sync();
    if (!finished()) {
      picture.classList.remove("alive");
      count();
    } else if (!before) {
      comeAlive();
      line.textContent = calm() ? "🎨 Every shape is coloured. Beautiful! 💾 Save it, or try another page."
        : "🎨 Every shape is coloured. Look, it's alive! 💾 Save it, or try another page.";
    }
  }

  const count = () => (line.textContent = `${fills.filter((f) => f !== WHITE).length} of ${fills.length} shapes coloured.`);

  function draw() {
    const [w, h] = page.viewBox;
    picture = svg("svg", { viewBox: `0 0 ${w} ${h}`, class: "colour-svg", role: "group", "aria-label": `${page.name} colouring page` });
    picture.append(svg("defs", {}));
    for (const s of page.shapes) {
      const n = shapeNode(s, { fill: fills[s.id], stroke: "#343a40", "stroke-width": 2, "stroke-linejoin": "round" });
      if (s.move) n.setAttribute("class", `mv mv-${s.move}${s.at ? " mv-at" : ""}`);
      if (s.at) n.style.transformOrigin = `${s.at[0]}px ${s.at[1]}px`;
      n.setAttribute("tabindex", "0");
      n.setAttribute("role", "button");
      n.setAttribute("aria-label", `Shape ${s.id + 1} of ${page.shapes.length}`);
      n.setAttribute("data-id", String(s.id));
      n.addEventListener("click", () => fillShape(s.id));
      n.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          fillShape(s.id);
        }
      });
      picture.append(n);
    }
    holder.replaceChildren(picture);
  }

  function showPage(p) {
    name = p;
    group = A.PAGE_LIST.find((x) => x.id === p).group;
    page = A.page(p, Math.random);
    caption.textContent = `${page.name}, coloured by: ______________________`;
    clear();
    const chosen = pages.find((x) => x[0] === p)[1];
    pageRow.scrollLeft = chosen.offsetLeft - pageRow.offsetLeft - 40; // on a phone the row is wider than the screen
    line.textContent = group === "new" ? `${page.name}: a brand-new one, just for you. Tap its button again for another!` : "Tap the shapes to colour them!";
  }

  // The same picture, all white again (a monster stays the same monster).
  function clear() {
    fills = page.shapes.map(() => WHITE);
    undo = [];
    sync();
    draw();
  }

  fresh.addEventListener("click", () => {
    clear();
    line.textContent = "All clean! The same picture, ready for new colours.";
  });
  undoBtn.addEventListener("click", () => {
    const step = undo.pop();
    if (!step) return;
    setFill(...step);
    if (!finished()) picture.classList.remove("alive");
    sync();
    count();
  });
  again.addEventListener("click", comeAlive);
  // Paper and crayons: only the picture is printed (styles.css), just as it is on the screen.
  print.addEventListener("click", () => {
    picture.classList.remove("alive");
    line.textContent = fills.every((f) => f === WHITE) ? "🖨️ Ask a grown-up about the printer. Then find your crayons! 🖍️" : "🖨️ Ask a grown-up about the printer. For an empty one to colour, tap 🧹 first.";
    root.print();
  });
  save.addEventListener("click", () => {
    const copy = picture.cloneNode(true);
    copy.setAttribute("xmlns", SVG);
    copy.setAttribute("width", String(page.viewBox[0] * 2));
    copy.setAttribute("height", String(page.viewBox[1] * 2));
    copy.setAttribute("class", "colour-svg");
    for (const n of copy.querySelectorAll("[tabindex]")) {
      for (const a of ["tabindex", "role", "aria-label", "data-id", "class", "style"]) n.removeAttribute(a);
    }
    const ok = root.ArtSave.saveSvg(new root.XMLSerializer().serializeToString(copy), "my-amuse-colouring.svg");
    line.textContent = ok ? "💾 Saved to this device as my-amuse-colouring.svg. Nothing was sent anywhere." : "Sorry, this browser can't save pictures. Try a screenshot!";
  });

  stage.replaceChildren(
    el("div", { className: "row-buttons kinds", role: "group", "aria-label": "Kinds of picture" }, ...groups.map((x) => x[1]), surprise),
    pageRow,
    el("div", { className: "swatches", role: "group", "aria-label": "Colours" }, ...swatches, rainbow),
    el("div", { className: "row-buttons paints", role: "group", "aria-label": "Paints" }, ...paints.map((x) => x[1])),
    holder,
    el("div", { className: "row-buttons" }, again, undoBtn, fresh, save, print),
    caption,
    line
  );
  showPage("mandala");
  root.ColourPage = { page: () => page, fills: () => fills.slice(), showPage }; // hooks for tests
})(typeof window !== "undefined" ? window : undefined);
