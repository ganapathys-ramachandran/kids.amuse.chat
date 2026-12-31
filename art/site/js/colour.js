// Colouring pages: first a gallery of the real drawings, so nobody has to read to choose; then pick a colour (or 🌈, which changes on every tap) and a paint (plain, dots, stripes or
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
  let undo = []; // [shape id, the fill it had before], newest last; first, perhaps, a whole coloured picture { name, page, fills, undo }
  let name = null;
  let page = null; // nothing until a picture is chosen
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
  const palette = el("div", { className: "swatches", role: "group", "aria-label": "Colours" }, ...swatches, rainbow);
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
  // The gallery: a small copy of every picture. A new one (mandala, monster…) is coloured just as its small copy looks.
  const isNew = (id) => A.PAGE_LIST.find((p) => p.id === id).group === "new";
  const thumbs = A.PAGE_LIST.map((p) => {
    const thumb = { id: p.id, page: null, frame: el("span", { className: "thumb-frame", "aria-hidden": "true" }) };
    thumb.button = el("button", { type: "button", className: "thumb" }, thumb.frame, el("span", { className: "thumb-name", textContent: p.label }));
    thumb.button.addEventListener("click", () => {
      showPage(p.id, thumb.page);
      renew(thumb);
    });
    renew(thumb);
    return thumb;
  });
  function renew(thumb) {
    if (thumb.page && !isNew(thumb.id)) return; // the others never change
    thumb.page = A.page(thumb.id, Math.random);
    const [w, h] = thumb.page.viewBox;
    const small = svg("svg", { viewBox: `0 0 ${w} ${h}` });
    for (const s of thumb.page.shapes) small.append(shapeNode(s, { fill: WHITE, stroke: "#343a40", "stroke-width": 3, "stroke-linejoin": "round" }));
    thumb.frame.replaceChildren(small);
  }
  const gallery = el("div", { className: "gallery" }, ...Object.entries(A.GROUPS).map(([g, label]) =>
    el("section", { "aria-label": label }, el("h2", { textContent: label }),
      el("div", { className: "thumbs" }, ...thumbs.filter((t) => A.PAGE_LIST.find((p) => p.id === t.id).group === g).map((t) => t.button)))));
  const pictures = el("button", { type: "button", className: "btn small" });
  pictures.addEventListener("click", () => choose(!stage.classList.contains("choosing")));
  const another = el("button", { type: "button", className: "btn ghost small", textContent: "✨ Another one", hidden: true });
  another.addEventListener("click", () => showPage(name));

  // "📖 Read its story", for a picture that comes from one: fixed addresses from scenes.js, in the language the child came from.
  const [, asked, lang] = /^#([a-z]+)(-ta)?$/.exec(root.location.hash) || [];
  const storyLink = el("a", { textContent: "📖 Read its story →" });
  const storyLine = el("p", { className: "story-link", hidden: true }, storyLink);

  // Looking at the gallery, or colouring. Going to look loses nothing: the picture waits until another is chosen.
  function choose(on) {
    stage.classList.toggle("choosing", on);
    pictures.textContent = on ? "🖍️ Back to my picture" : "🖼️ All pictures";
    pictures.hidden = on && !page;
    another.hidden = on || !isNew(name);
    root.scrollTo(0, 0);
    if (!on && root.matchMedia("(min-width: 35rem) and (max-height: 28rem)").matches) return holder.scrollIntoView({ block: "center" }); // a phone turned sideways
    const box = holder.getBoundingClientRect(); // a small phone: from the colours down, so the whole picture shows (on a wide screen they are side by side)
    if (!on && box.bottom > root.innerHeight && palette.getBoundingClientRect().bottom <= box.top) palette.scrollIntoView({ block: "start" });
  }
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
    addPattern(id);
    return `url(#${id})`;
  }

  // "dots-1c7ed6": the pattern goes into this picture, unless it's there already.
  function addPattern(id) {
    const defs = picture.querySelector("defs");
    if (defs.querySelector(`[id="${id}"]`)) return;
    const [kind, c] = id.split("-");
    const tile = A.PATTERNS[kind];
    const p = svg("pattern", { id, width: tile.size, height: tile.size, patternUnits: "userSpaceOnUse", patternTransform: `rotate(${tile.turn})` });
    p.append(svg("rect", { width: tile.size, height: tile.size, fill: `#${c}` }));
    for (const m of tile.marks) p.append(shapeNode(m, { fill: WHITE, "fill-opacity": 0.8 }));
    defs.append(p);
  }

  const patternsIn = (steps) => [...fills, ...steps.map((u) => u[1])].map((f) => /^url\(#(.+)\)$/.exec(f)).filter(Boolean).map((m) => m[1]);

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

  // A finger is bigger than an eye: a tap on something already coloured, just beside a tiny shape that is still white, means the tiny one.
  function aimed(id, e) {
    if (!e.detail || colour === WHITE) return id; // Enter or Space, or rubbing out: exactly this one
    const box = picture.getBoundingClientRect();
    const size = page.viewBox[0] / box.width;
    return A.tinyNear(page.shapes, fills.map((f) => f === WHITE), id, [(e.clientX - box.left) * size, (e.clientY - box.top) * size], 14 * size);
  }

  const count = () => (line.textContent = `${fills.filter((f) => f !== WHITE).length} of ${fills.length} shapes coloured.`);

  function draw() {
    const [w, h] = page.viewBox;
    picture = svg("svg", { viewBox: `0 0 ${w} ${h}`, class: "colour-svg", role: "group", "aria-label": `${page.name} colouring page` });
    picture.append(svg("defs", {}));
    patternsIn(undo).forEach(addPattern); // a picture that came back
    for (const s of page.shapes) {
      const n = shapeNode(s, { fill: fills[s.id], stroke: "#343a40", "stroke-width": 2, "stroke-linejoin": "round" });
      if (s.move) n.setAttribute("class", `mv mv-${s.move}${s.at ? " mv-at" : ""}`);
      if (s.at) n.style.transformOrigin = `${s.at[0]}px ${s.at[1]}px`;
      n.setAttribute("tabindex", "0");
      n.setAttribute("role", "button");
      n.setAttribute("aria-label", `Shape ${s.id + 1} of ${page.shapes.length}`);
      n.setAttribute("data-id", String(s.id));
      n.addEventListener("click", (e) => fillShape(aimed(s.id, e)));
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

  // Another picture, or this one white again: a picture with some colour in it waits behind ↩️ Undo, so a wrong tap loses nothing.
  const kept = () => (page && fills.some((f) => f !== WHITE) ? [{ name, page, fills, undo }] : undo.filter((u) => u.page));

  function showPage(p, ready) {
    const before = kept();
    turnTo(p, ready || A.page(p, Math.random), null, before);
    line.textContent = (isNew(p) ? `${page.name}: a brand-new one, just for you!` : "Tap the shapes to colour them!") + (before.length ? ` ↩️ brings your ${before[0].page.name.toLowerCase()} back.` : "");
  }

  function turnTo(p, ready, coloured, steps) {
    name = p;
    page = ready;
    caption.textContent = `${page.name}, coloured by: ______________________`;
    paper(coloured, steps);
    const { story } = A.PAGE_LIST.find((x) => x.id === p);
    storyLine.hidden = !story;
    if (story) storyLink.setAttribute("href", `../../stories/${story}/${lang ? "ta/" : ""}`);
    choose(false);
  }

  function paper(coloured, steps) {
    fills = coloured || page.shapes.map(() => WHITE);
    undo = steps;
    sync();
    draw();
  }

  // The same picture, all white again (a monster stays the same monster).
  fresh.addEventListener("click", () => {
    paper(null, kept());
    line.textContent = "All clean! The same picture, ready for new colours." + (undo.length ? " A mistake? Tap ↩️ Undo." : "");
  });
  undoBtn.addEventListener("click", () => {
    const step = undo.pop();
    if (!step) return;
    if (step.page) {
      if (step.page === page) paper(step.fills, step.undo);
      else turnTo(step.name, step.page, step.fills, step.undo);
      line.textContent = "↩️ Your colours are back!";
      return;
    }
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
    el("div", { className: "row-buttons picks" }, pictures, surprise, another),
    gallery,
    palette,
    el("div", { className: "row-buttons paints", role: "group", "aria-label": "Paints" }, ...paints.map((x) => x[1])),
    line,
    holder,
    el("div", { className: "row-buttons" }, again, undoBtn, fresh, save, print),
    caption,
    storyLine
  );
  if (A.PAGES.includes(asked)) showPage(asked); // from a story: straight to its picture
  else choose(true);
  root.ColourPage = { page: () => page, fills: () => fills.slice(), showPage }; // hooks for tests
})(typeof window !== "undefined" ? window : undefined);
