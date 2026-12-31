// Mix the paints: tap a pot, and a drop falls into the bowl. Twelve colours wait at the top to be found; tap one for a hint. Nothing is kept.
(function (root) {
  "use strict";
  const M = root.MixLogic;
  const doc = root.document;
  const el = (tag, props, ...kids) => {
    const n = doc.createElement(tag);
    for (const [k, v] of Object.entries(props || {})) {
      if (k.startsWith("aria-") || k === "role") n.setAttribute(k, v);
      else n[k] = v;
    }
    n.append(...kids);
    return n;
  };
  const stage = doc.getElementById("art");
  const line = el("p", { className: "art-line mix-line", "aria-live": "polite", textContent: "Tap a paint, then another one. What comes out?" });
  let drops = {};
  let fell = []; // the paints in the bowl, in order
  const have = new Set();

  const finds = M.FINDS.map((f, i) => {
    const b = el("button", { type: "button", className: "mix-find" });
    b.style.setProperty("--c", M.css(M.colourOf(f.drops)));
    b.addEventListener("click", () => {
      line.textContent = have.has(i) ? `${f.name}: ${M.recipe(f.drops)}.` : `💡 ${f.hint}`;
    });
    return b;
  });
  const drip = el("div", { className: "mix-drops", "aria-hidden": "true" });
  const bowl = el("div", { className: "mix-bowl", role: "img" }, drip);
  const pots = M.PAINTS.map(([k, name, c]) => {
    const b = el("button", { type: "button", className: `mix-pot${k === "y" || k === "w" ? " light" : ""}`, textContent: name });
    b.style.setProperty("--c", c);
    b.addEventListener("click", () => pour(k));
    return b;
  });
  const rinse = el("button", { type: "button", className: "btn small", textContent: "💦 Wash the bowl" });

  function draw() {
    const c = M.colourOf(drops);
    bowl.style.setProperty("--c", c ? M.css(c) : "transparent");
    bowl.classList.toggle("full", Boolean(c));
    bowl.setAttribute("aria-label", c ? `The bowl: ${M.recipe(drops)}` : "The bowl is empty");
    drip.replaceChildren(...fell.map((k) => {
      const d = el("span");
      d.style.setProperty("--c", M.PAINTS.find((p) => p[0] === k)[2]);
      return d;
    }));
    finds.forEach((b, i) => {
      b.textContent = have.has(i) ? "✓" : "";
      b.setAttribute("aria-label", have.has(i) ? `${M.FINDS[i].name}, found` : `Colour ${i + 1}, not found yet: a hint`);
    });
    rinse.disabled = !c;
  }

  function pour(k) {
    if (M.total(drops) >= M.MOST) {
      line.textContent = "The bowl is full! 💦 Wash it, and start a new colour.";
      return;
    }
    drops[k] = (drops[k] || 0) + 1;
    fell.push(k);
    const i = M.found(drops);
    if (i >= 0) {
      const isNew = !have.has(i);
      have.add(i);
      const { name } = M.FINDS[i];
      line.textContent = have.size === M.FINDS.length && isNew ? `🌟 ${name}! That's all ${have.size} colours. What a painter!`
        : `${isNew ? "🎉" : "🎨"} ${name}! That's ${M.recipe(M.FINDS[i].drops)}.${isNew ? ` ${have.size} of ${M.FINDS.length} found.` : ""}`;
    } else {
      line.textContent = fell.length === 1 ? `Just ${M.recipe(drops)}. Now add another paint!` : "Ooh, a new colour! What would you call it?";
    }
    draw();
  }

  rinse.addEventListener("click", () => {
    drops = {};
    fell = [];
    line.textContent = "All clean! Which paint goes in first?";
    draw();
  });

  stage.replaceChildren(
    el("div", { className: "mix-finds", role: "group", "aria-label": "Colours to find" }, ...finds),
    line, bowl,
    el("div", { className: "mix-pots", role: "group", "aria-label": "Paints" }, ...pots),
    el("div", { className: "row-buttons" }, rinse)
  );
  draw();
  if (root.matchMedia("(min-width: 35rem) and (max-height: 28rem)").matches) bowl.scrollIntoView({ block: "center" }); // a phone turned sideways
  root.MixPaints = { found: () => [...have], drops: () => ({ ...drops }) }; // hooks for tests
})(typeof window !== "undefined" ? window : undefined);
