// Colouring pages: pick a colour, tap a shape to fill it. A new mandala every time, or a house, a fish or
// a rocket. Shapes are buttons too (Tab, then Enter or Space). 💾 Save picture saves an SVG on this device.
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
  const PAGE_LABELS = { mandala: "🌸 Mandala", house: "🏠 House", fish: "🐟 Fish", rocket: "🚀 Rocket", diya: "🪔 Diya", elephant: "🐘 Elephant", kite: "🪁 Kite", peacock: "🦚 Peacock" };

  const stage = doc.getElementById("art");
  const holder = el("div", { className: "colour-page" });
  const line = el("p", { className: "art-line", "aria-live": "polite" });
  let colour = A.COLOURS[1];
  let name = "mandala";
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
  const pages = A.PAGES.map((p) => {
    const b = el("button", { type: "button", className: "btn ghost small", textContent: PAGE_LABELS[p] });
    b.addEventListener("click", () => showPage(p));
    return [p, b];
  });
  const fresh = el("button", { type: "button", className: "btn ghost small", textContent: "🧹 Start again" });
  const save = el("button", { type: "button", className: "btn small", textContent: "💾 Save picture" });

  function sync() {
    swatches.forEach((b, k) => b.setAttribute("aria-pressed", String(A.COLOURS[k] === colour)));
    for (const [p, b] of pages) {
      b.className = "btn small" + (p === name ? "" : " ghost");
      b.setAttribute("aria-pressed", String(p === name));
    }
  }

  function shapeNode(s) {
    const common = { fill: fills[s.id], stroke: "#343a40", "stroke-width": 2, "stroke-linejoin": "round" };
    if (s.kind === "circle") return svg("circle", { ...common, cx: s.cx, cy: s.cy, r: s.r });
    if (s.kind === "ellipse") return svg("ellipse", { ...common, cx: s.cx, cy: s.cy, rx: s.rx, ry: s.ry });
    if (s.kind === "rect") return svg("rect", { ...common, x: s.x, y: s.y, width: s.w, height: s.h });
    return svg("path", { ...common, d: s.d });
  }

  function draw() {
    const [w, h] = page.viewBox;
    picture = svg("svg", { viewBox: `0 0 ${w} ${h}`, class: "colour-svg", role: "group", "aria-label": `${page.name} colouring page` });
    for (const s of page.shapes) {
      const n = shapeNode(s);
      n.setAttribute("tabindex", "0");
      n.setAttribute("role", "button");
      n.setAttribute("aria-label", `Shape ${s.id + 1} of ${page.shapes.length}`);
      n.setAttribute("data-id", String(s.id));
      const paint = () => {
        fills[s.id] = colour;
        n.setAttribute("fill", colour);
        const done = fills.filter((f) => f !== "#ffffff").length;
        line.textContent = done === fills.length ? "🎨 Every shape is coloured. Beautiful! 💾 Save it, or try another page." : `${done} of ${fills.length} shapes coloured.`;
      };
      n.addEventListener("click", paint);
      n.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          paint();
        }
      });
      picture.append(n);
    }
    holder.replaceChildren(picture);
  }

  function showPage(p) {
    name = p;
    page = A.page(p, Math.random);
    fills = page.shapes.map(() => "#ffffff");
    sync();
    draw();
    line.textContent = p === "mandala" ? "A brand-new mandala, just for you. Tap the shapes to colour them!" : "Tap the shapes to colour them!";
  }

  fresh.addEventListener("click", () => showPage(name));
  save.addEventListener("click", () => {
    const copy = picture.cloneNode(true);
    copy.setAttribute("xmlns", SVG);
    copy.setAttribute("width", String(page.viewBox[0] * 2));
    copy.setAttribute("height", String(page.viewBox[1] * 2));
    for (const n of copy.querySelectorAll("[tabindex]")) {
      for (const a of ["tabindex", "role", "aria-label", "data-id"]) n.removeAttribute(a);
    }
    const ok = root.ArtSave.saveSvg(new root.XMLSerializer().serializeToString(copy), "my-amuse-colouring.svg");
    line.textContent = ok ? "💾 Saved to this device as my-amuse-colouring.svg. Nothing was sent anywhere." : "Sorry, this browser can't save pictures. Try a screenshot!";
  });

  stage.replaceChildren(
    el("div", { className: "row-buttons" }, ...pages.map((x) => x[1])),
    el("div", { className: "swatches", role: "group", "aria-label": "Colours" }, ...swatches),
    holder,
    el("div", { className: "row-buttons" }, fresh, save),
    line
  );
  showPage("mandala");
  root.ColourPage = { page: () => page, fills: () => fills.slice(), showPage }; // hooks for tests
})(typeof window !== "undefined" ? window : undefined);
