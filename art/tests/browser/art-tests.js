// In-browser tests for the Art studio (draw.html and colour.html). Run by tests/test_browser.py.
(function () {
  "use strict";
  const TOOL = document.body.dataset.tool;
  const tests = [];
  const test = (name, fn) => tests.push({ name, fn });
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const $ = (s, root = document) => root.querySelector(s);
  const $$ = (s, root = document) => [...root.querySelectorAll(s)];
  const button = (text) => $$("button").find((b) => b.textContent === text || b.getAttribute("aria-label") === text);
  function assert(c, msg) {
    if (!c) throw new Error(msg || "assertion failed");
  }
  function eq(a, b, msg) {
    if (a instanceof Node || b instanceof Node) { // as text, every element is "{}"
      if (a !== b) throw new Error(`${msg || "not the same element"}: got ${a && a.outerHTML || a}, want ${b && b.outerHTML || b}`);
      return;
    }
    const [x, y] = [JSON.stringify(a), JSON.stringify(b)];
    if (x !== y) throw new Error(`${msg || "not equal"}: got ${x}, want ${y}`);
  }
  async function waitFor(fn, what, timeout = 20000) {
    const end = Date.now() + timeout;
    while (Date.now() < end) {
      if (fn()) return;
      await sleep(20);
    }
    throw new Error("timed out waiting for " + what);
  }
  const noNull = () => assert(!/\bnull\b|\bundefined\b/.test($("#art").textContent), "stray text");

  if (TOOL === "draw") {
    const D = window.DrawPad;
    const c = D.canvas;
    const ctx = c.getContext("2d");
    // Is the pixel at (x, y) in page units (not canvas pixels) anything but white?
    const inked = (x, y) => {
      const [w] = D.size();
      const k = c.width / w;
      const d = ctx.getImageData(Math.round(x * k), Math.round(y * k), 1, 1).data;
      return d[0] < 240 || d[1] < 240 || d[2] < 240;
    };
    const stroke = (pts) => {
      const r = c.getBoundingClientRect();
      const [w, h] = D.size();
      const at = ([x, y]) => ({ clientX: r.left + (x / w) * r.width, clientY: r.top + (y / h) * r.height, pointerId: 1, bubbles: true });
      c.dispatchEvent(new PointerEvent("pointerdown", at(pts[0])));
      for (const p of pts.slice(1)) c.dispatchEvent(new PointerEvent("pointermove", at(p)));
      c.dispatchEvent(new PointerEvent("pointerup", at(pts.at(-1))));
    };
    test("a white page, colours, brushes, modes and stickers", async () => {
      const [w, h] = D.size();
      assert(w >= 260 && h > 0, `${w}x${h}`);
      assert(!inked(w / 2, h / 2), "starts white");
      eq($$(".swatch").length, 11);
      eq($$(".sticker").length, 10);
      assert(button("🪞 Mirror") && button("✳️ Kaleidoscope") && button("✏️ Plain"));
      assert(button("↩️ Undo").disabled, "nothing to undo yet");
      noNull();
    });
    test("turning a tablet round never squashes the pad, and the ink still lands under the finger", async () => {
      const [w, h] = D.size();
      const stage = $("#art");
      const ratio = () => c.clientWidth / c.clientHeight;
      const before = ratio();
      stage.style.width = "240px";
      assert(c.getBoundingClientRect().width <= 241, "gets narrower with the page");
      assert(Math.abs(ratio() - before) < 0.02 && Math.abs(ratio() - w / h) < 0.02, `${before} became ${ratio()}`);
      stroke([[w * 0.7, h * 0.8], [w * 0.75, h * 0.8]]);
      assert(inked(w * 0.72, h * 0.8), "ink under the finger");
      stage.style.width = "";
      button("↩️ Undo").click();
      assert(!inked(w * 0.72, h * 0.8), "undone");
    });
    test("two fingers draw two lines, never one between them", async () => {
      const [w, h] = D.size();
      const r = c.getBoundingClientRect();
      const touch = (type, pointerId, x, y) => c.dispatchEvent(new PointerEvent(type, { clientX: r.left + x * r.width, clientY: r.top + y * r.height, pointerId, bubbles: true }));
      touch("pointerdown", 1, 0.2, 0.1);
      touch("pointerdown", 2, 0.8, 0.1); // a second child, or a resting palm
      touch("pointermove", 1, 0.2, 0.2);
      touch("pointermove", 2, 0.8, 0.2);
      touch("pointerup", 2, 0.8, 0.2);
      touch("pointermove", 1, 0.2, 0.3);
      touch("pointerup", 1, 0.2, 0.3);
      eq([[0.2, 0.15], [0.8, 0.15], [0.2, 0.25]].map(([x, y]) => inked(w * x, h * y)), [true, true, true], "both lines, and the first goes on when the second finger lifts");
      eq([0.1, 0.12, 0.15, 0.18, 0.2].map((y) => inked(w * 0.5, h * y)), [false, false, false, false, false], "nothing between them");
      button("↩️ Undo").click();
      button("↩️ Undo").click();
      assert(!inked(w * 0.2, h * 0.15) && !inked(w * 0.8, h * 0.15), "undone");
    });
    test("🎲 Idea says what to draw, right above the paper, and leaves the drawing alone", async () => {
      const [w, h] = D.size();
      const line = $(".art-line");
      assert(/dice/.test(line.textContent), line.textContent);
      assert(line.compareDocumentPosition(c) & Node.DOCUMENT_POSITION_FOLLOWING, "the words come before the paper");
      stroke([[w * 0.4, h * 0.9], [w * 0.45, h * 0.9]]);
      const strokes = D.strokes();
      const heard = new Set();
      for (let i = 0; i < window.ArtIdeas.IDEAS.length; i++) {
        button("🎲 Idea").click();
        heard.add(line.textContent);
      }
      eq([...heard].sort(), window.ArtIdeas.IDEAS.slice().sort(), "every idea once, before any comes again");
      assert(inked(w * 0.42, h * 0.9) && D.strokes() === strokes, "the drawing is still there");
      button("↩️ Undo").click();
    });
    test("✏️ Draw with me: one step at a time, on a fresh page, and the faint lines are never in the picture", async () => {
      const [w, h] = D.size();
      const line = $(".art-line");
      const drawings = window.ArtSteps.DRAWINGS;
      const lines = () => $$(".with-me path").length;
      stroke([[w * 0.4, h * 0.9], [w * 0.45, h * 0.9]]);
      const kept = D.undo();
      const cat = $(`[aria-label="Draw ${drawings[0].name}"]`);
      cat.click();
      eq([D.lesson(), lines(), line.textContent], [["cat", 0], 1, "1 of 5: A big round face."]);
      assert(!inked(w * 0.42, h * 0.9) && D.undo() === kept + 1, "a fresh page, and ↩️ can bring the old one back");
      const over = $(".with-me").getBoundingClientRect(), paper = c.getBoundingClientRect();
      assert(Math.abs(over.left - paper.left) < 1.5 && Math.abs(over.top - paper.top) < 1.5 && Math.abs(over.width - paper.width) < 1.5, "the lines lie on the paper");
      eq(document.elementFromPoint(paper.left + paper.width / 2, paper.top + 20), c, "and a finger goes through them");
      stroke([[w * 0.5, h * 0.4], [w * 0.55, h * 0.4]]);
      for (let k = 2; k <= 5; k++) button("Next ▶").click();
      eq([D.lesson(), lines()], [["cat", 4], 5]);
      const empty = c.getContext("2d").getImageData(0, 0, c.width, Math.round(c.height * 0.3)).data;
      assert(empty.every((v) => v === 255), "the ears' faint lines are not in the picture");
      assert(inked(w * 0.52, h * 0.4), "what the child drew is");
      button("Next ▶").click();
      eq([D.lesson(), lines(), line.textContent], [null, 0, "🎉 You drew a cat! Now colour it in, your way."]);
      assert(button("🎲 Idea") && inked(w * 0.52, h * 0.4), "the dice are back, the drawing stays");
      cat.click();
      cat.click();
      eq([D.lesson(), lines()], [null, 0], "a second tap takes the lines away");
      for (let i = 0; i < 3; i++) button("↩️ Undo").click();
    });
    test("drawing puts ink where the finger goes", async () => {
      const [w, h] = D.size();
      stroke([[w * 0.2, h * 0.3], [w * 0.25, h * 0.3], [w * 0.3, h * 0.3]]);
      assert(inked(w * 0.25, h * 0.3), "ink on the line");
      assert(!inked(w * 0.75, h * 0.3), "plain: nothing on the other side");
    });
    test("a slow tablet tells the pencil only now and then: a curve still goes the way the finger went", async () => {
      const [w, h] = D.size();
      const r = c.getBoundingClientRect();
      const at = ([x, y]) => ({ clientX: r.left + x * r.width, clientY: r.top + y * r.height, pointerId: 1, bubbles: true });
      const hill = [[0.55, 0.85], [0.7, 0.6], [0.85, 0.85]]; // up to the top and down again, all told at once
      c.dispatchEvent(new PointerEvent("pointerdown", at(hill[0])));
      c.dispatchEvent(new PointerEvent("pointermove", { ...at(hill[2]), coalescedEvents: hill.slice(1).map((p) => new PointerEvent("pointermove", at(p))) }));
      c.dispatchEvent(new PointerEvent("pointerup", at(hill[2])));
      assert(inked(w * 0.7, h * 0.6), "over the top of the hill");
      assert(!inked(w * 0.7, h * 0.85), "not straight through it");
      button("↩️ Undo").click();
    });
    test("the mirror has a dotted line down the middle of the paper, and taps go through it", () => {
      const m = $(".middle");
      assert(m.hidden || getComputedStyle(m).display === "none" || D.mode() !== "plain", "none on plain paper");
      const over = () => {
        const [a, b] = [m.getBoundingClientRect(), D.canvas.getBoundingClientRect()];
        for (const k of ["left", "top", "width", "height"]) assert(Math.abs(a[k] - b[k]) < 1.5, `${k}: ${a[k]} and ${b[k]}`);
      };
      button("🪞 Mirror").click();
      eq(getComputedStyle(m).display, "block");
      over();
      D.canvas.scrollIntoView({ block: "center", behavior: "instant" });
      const r = D.canvas.getBoundingClientRect();
      eq(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2), D.canvas, "a finger reaches the paper");
      button("✳️ Kaleidoscope").click();
      assert(m.classList.contains("cross"));
      over();
      button("✏️ Plain").click();
      eq(getComputedStyle(m).display, "none");
    });
    test("🎨 Fill colours the shape that is tapped, right up to its line, and nothing else; 🎬, ↩️ and a gap", async () => {
      const [w, h] = D.size();
      const says = () => $(".art-line").textContent;
      const pixel = (x, y) => [...c.getContext("2d").getImageData(Math.round(x * c.width), Math.round(y * c.height), 1, 1).data.slice(0, 3)];
      const line = (pts) => stroke(pts.map(([x, y]) => [x * w, y * h]));
      button("🧹 Clear").click();
      button("• Thin").click();
      button("Black").click();
      const box = (x, y, s) => line([[x, y], [x + s, y], [x + s, y + s], [x, y + s], [x, y]]);
      box(0.2, 0.2, 0.3);
      button("🎨 Fill").click();
      assert(button("• Thin").getAttribute("aria-pressed") === "false" && /Tap inside/.test(says()), says());
      button("Red").click();
      const steps = D.steps(), undos = D.undo();
      line([[0.35, 0.35]]);
      assert(/Filled/.test(says()), says());
      eq([D.steps(), D.undo()], [steps + 1, undos + 1]);
      eq(pixel(0.35, 0.35), [224, 49, 49]);
      eq(pixel(0.22, 0.47), [224, 49, 49], "into the corner");
      eq(pixel(0.7, 0.7), [255, 255, 255], "not outside");
      line([[0.35, 0.35]]);
      assert(/already/.test(says()) && D.undo() === undos + 1, "red on red: nothing to undo");
      button("Blue").click();
      line([[0.8, 0.8]]);
      assert(/gap/.test(says()), says());
      button("↩️ Undo").click();
      eq(pixel(0.8, 0.8), [255, 255, 255]);
      button("Eraser").click();
      assert(/empty it/.test(says()), says());
      line([[0.35, 0.35]]);
      eq(pixel(0.35, 0.35), [255, 255, 255], "emptied");
      button("↩️ Undo").click();
      button("🎬 Watch it again").click();
      await sleep(10000);
      eq(pixel(0.35, 0.35), [224, 49, 49], "it is in the film, too");
      button("● Medium").click();
      eq(button("🎨 Fill").getAttribute("aria-pressed"), "false", "a brush puts the bucket away");
      button("Black").click();
      button("🧹 Clear").click();
    });
    test("mirror draws on both sides; kaleidoscope 8 ways", async () => {
      const [w, h] = D.size();
      button("🧹 Clear").click();
      button("🪞 Mirror").click();
      eq(D.mode(), "mirror");
      stroke([[w * 0.2, h * 0.6], [w * 0.22, h * 0.6], [w * 0.24, h * 0.6]]);
      assert(inked(w * 0.22, h * 0.6) && inked(w * 0.78, h * 0.6), "both sides");
      button("🧹 Clear").click();
      button("✳️ Kaleidoscope").click();
      const p = [w / 2 + 40, h / 2 + 15];
      stroke([p, [p[0] + 2, p[1]], [p[0] + 4, p[1]]]);
      const corners = [[w / 2 + 42, h / 2 + 15], [w / 2 - 42, h / 2 - 15], [w / 2 - 42, h / 2 + 15], [w / 2 + 42, h / 2 - 15]];
      assert(corners.every(([x, y]) => inked(x, y)), "all four corners have ink");
    });
    test("stickers, undo and clear", async () => {
      const [w, h] = D.size();
      button("🧹 Clear").click();
      button("✏️ Plain").click();
      button("Sticker 🐘").click();
      stroke([[w * 0.5, h * 0.5]]);
      assert(inked(w * 0.5, h * 0.5), "the sticker is on the page");
      button("↩️ Undo").click();
      assert(!inked(w * 0.5, h * 0.5), "undo takes it away");
      button("Sticker 🐘").click();
      button("✨ Magic pattern").click();
      let ink = 0;
      for (let x = 10; x < w; x += 12) for (let y = 10; y < h; y += 12) ink += inked(x, y) ? 1 : 0;
      assert(ink > 20, `magic pattern drew ${ink} spots`);
      button("🧹 Clear").click();
      ink = 0;
      for (let x = 10; x < w; x += 12) for (let y = 10; y < h; y += 12) ink += inked(x, y) ? 1 : 0;
      eq(ink, 0, "clear wipes the page");
    });
    const pixels = () => ctx.getImageData(0, 0, c.width, c.height).data.slice();
    const alike = (a, b) => a.length === b.length && a.every((v, i) => v === b[i]);
    test("🌈 Rainbow changes colour along the line", async () => {
      const [w, h] = D.size();
      button("🧹 Clear").click();
      button("✏️ Plain").click();
      button("Rainbow").click();
      eq(button("Rainbow").getAttribute("aria-pressed"), "true");
      stroke(Array.from({ length: 41 }, (_, k) => [w * (0.1 + k * 0.02), h * 0.5]));
      const k = c.width / w;
      const at = (x) => ctx.getImageData(Math.round(x * k), Math.round(h * 0.5 * k), 1, 1).data.join();
      assert(new Set([0.15, 0.3, 0.45, 0.6, 0.75].map((x) => at(w * x))).size === 5, "five places, five colours");
    });
    test("🎬 Watch it again starts from an empty page and ends with the very same picture", async () => {
      const [w, h] = D.size();
      const again = () => button("🎬 Watch it again");
      button("🧹 Clear").click();
      assert(again().disabled, "nothing to watch on a fresh page");
      button("Blue").click();
      stroke([[w * 0.1, h * 0.1], [w * 0.2, h * 0.1], [w * 0.3, h * 0.1]]);
      button("🪞 Mirror").click();
      button("Sticker 🐘").click();
      stroke([[w * 0.3, h * 0.5]]);
      button("Eraser").click();
      stroke([[w * 0.2, h * 0.1], [w * 0.2, h * 0.12]]);
      button("✨ Magic pattern").click();
      const picture = pixels();
      const [undos, steps] = [D.undo(), D.steps()];
      again().click();
      assert(D.playing() && !inked(w * 0.1, h * 0.1) && !inked(w * 0.3, h * 0.5), "starts on a white page");
      assert(button("⏹️ Stop"), "the same button stops it");
      await waitFor(() => !D.playing(), "the end");
      assert(/The end/.test($(".art-line").textContent));
      assert(alike(pixels(), picture), "the same picture");
      eq([D.undo(), D.steps()], [undos, steps], "watching changes nothing");
      again().click();
      button("⏹️ Stop").click();
      assert(!D.playing() && alike(pixels(), picture), "stopped: the whole picture is back");
    });
    test("🎬 drawing, undo and clear while watching lose nothing", async () => {
      const [w, h] = D.size();
      const again = () => button("🎬 Watch it again");
      button("🧹 Clear").click();
      button("✏️ Plain").click();
      button("Red").click();
      stroke([[w * 0.1, h * 0.2], [w * 0.2, h * 0.2]]);
      const one = pixels();
      const steps = D.steps();
      again().click();
      stroke([[w * 0.1, h * 0.8], [w * 0.2, h * 0.8]]);
      assert(!D.playing() && inked(w * 0.15, h * 0.2) && inked(w * 0.15, h * 0.8), "a finger on the paper: both lines are there");
      again().click();
      button("↩️ Undo").click();
      assert(!D.playing() && alike(pixels(), one), "undo takes only the second line");
      eq(D.steps(), steps);
      button("🧹 Clear").click();
      button("↩️ Undo").click();
      assert(alike(pixels(), one) && !again().disabled, "after undoing a clear, the old picture can be watched");
      again().click();
      await waitFor(() => !D.playing(), "the end");
      assert(alike(pixels(), one));
    });
    test("💾 Save picture downloads a PNG made on this device", async () => {
      button("💾 Save picture").click();
      await waitFor(() => /Saved to this device/.test($(".art-line").textContent), "the save to finish");
      const made = window.__spy.calls.filter((x) => x.what === "createObjectURL").map((x) => x.detail);
      eq(made, ["image/png"]);
      eq($$("a[download]").length, 0, "the download link is removed again");
    });
  }

  if (TOOL === "colour") {
    const P = window.ColourPage;
    test("first a gallery: every picture is drawn small, and one tap starts colouring that very one", async () => {
      const L = window.ArtLogic;
      const seen = (n) => n.getClientRects().length > 0;
      const thumbs = $$(".thumb");
      eq(thumbs.map((b) => b.textContent).sort(), L.PAGE_LIST.map((p) => p.label).sort());
      assert(thumbs.every((b) => seen(b) && b.querySelectorAll("svg > *").length >= 5), "a drawing on every button");
      assert(!seen($(".swatches")) && !seen(button("🖼️ All pictures") || $(".swatches")), "only the choosing, at first");
      const shapesOf = (svg) => [...svg.children].filter((n) => n.tagName !== "defs").map((n) => ["d", "cx", "cy", "r", "rx", "x", "y"].map((a) => n.getAttribute(a)).join());
      const monster = button("👾 Silly monster");
      const small = shapesOf(monster.querySelector("svg"));
      monster.click();
      eq(shapesOf($(".colour-svg")), small, "the monster that was tapped, not another");
      assert(!seen($(".gallery")) && seen($(".swatches")) && seen(button("✨ Another one")), "the gallery folds away");
      $$(".colour-svg [data-id]")[0].dispatchEvent(new MouseEvent("click", { bubbles: true }));
      button("🖼️ All pictures").click();
      assert(seen($(".gallery")) && !seen($(".colour-svg")));
      button("🖍️ Back to my picture").click();
      assert(seen($(".colour-svg")) && P.fills()[0] !== "#ffffff", "looking round loses nothing");
      button("🌸 Mandala").click();
    });
    test("a fresh mandala, all white, with colours", async () => {
      const shapes = $$(".colour-svg [data-id]");
      assert(shapes.length >= 8, `${shapes.length} shapes`);
      assert(shapes.every((s) => s.getAttribute("fill") === "#ffffff"), "all white to start");
      eq($$(".swatch").length, 11);
      noNull();
    });
    test("tapping a shape fills it; Enter works too", async () => {
      button("Blue").click();
      const s = $$(".colour-svg [data-id]")[2];
      s.dispatchEvent(new MouseEvent("click", { bubbles: true }));
      eq(s.getAttribute("fill"), "#1c7ed6");
      button("Pink").click();
      const t = $$(".colour-svg [data-id]")[3];
      t.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
      eq(t.getAttribute("fill"), "#e64980");
      eq(P.fills().filter((f) => f !== "#ffffff").length, 2);
      assert(/2 of \d+ shapes/.test($(".art-line").textContent), $(".art-line").textContent);
    });
    test("undo goes back one tap at a time", async () => {
      button("↩️ Undo").click();
      eq(P.fills()[3], "#ffffff");
      eq($$(".colour-svg [data-id]")[3].getAttribute("fill"), "#ffffff");
      eq(P.fills()[2], "#1c7ed6", "the earlier tap stays");
      button("↩️ Undo").click();
      assert(P.fills().every((f) => f === "#ffffff") && !button("↩️ Undo").disabled, "back to the start, and the monster of before still waits");
    });
    test("rainbow changes on every tap; patterns paint over a colour; white still rubs out", async () => {
      const tap = (i) => $$(".colour-svg [data-id]")[i].dispatchEvent(new MouseEvent("click", { bubbles: true }));
      button("Rainbow").click();
      tap(1);
      tap(2);
      assert(P.fills()[1] !== P.fills()[2], "two taps, two colours");
      button("Blue").click();
      for (const [label, id] of [["⚪ Dots", "dots"], ["🦓 Stripes", "stripes"], ["⭐ Stars", "stars"]]) {
        button(label).click();
        tap(1);
        tap(2);
        eq(P.fills()[1], `url(#${id}-1c7ed6)`);
        eq($$(`.colour-svg defs [id="${id}-1c7ed6"]`).length, 1, "one pattern, used twice");
      }
      button("White").click();
      tap(1);
      eq(P.fills()[1], "#ffffff");
      button("🖍️ Plain").click();
      button("Blue").click();
    });
    test("every picture can be finished", async () => {
      const L = window.ArtLogic;
      button("Red").click();
      for (const p of L.PAGE_LIST) {
        button(p.label).click();
        eq(!button("✨ Another one").hidden, p.group === "new", `${p.label}: only a new kind has another`);
        const svg = $(".colour-svg"); // a finger can find each shape: some of it shows, however much is drawn on top
        svg.scrollIntoView({ block: "center" });
        const box = svg.getBoundingClientRect();
        const showing = new Map($$(".colour-svg [data-id]").map((s) => [s, 0]));
        for (let x = 1; x < 150; x++) for (let y = 1; y < 150; y++) {
          const s = document.elementFromPoint(box.left + (x / 150) * box.width, box.top + (y / 150) * box.height);
          if (showing.has(s)) showing.set(s, showing.get(s) + 1);
        }
        const lost = [...showing.values()].findIndex((n) => n < 9);
        assert(lost < 0 || p.group === "new", `${p.label}: shape ${lost} is hidden behind the others`);
        for (const s of $$(".colour-svg [data-id]")) s.dispatchEvent(new MouseEvent("click", { bubbles: true }));
        assert(/Every shape is coloured/.test($(".art-line").textContent), p.label);
      }
      for (let k = 0; k < 10; k++) {
        const before = P.page().name;
        button("🎲 Surprise").click();
        assert(P.page().name !== before, "a surprise is a different picture");
      }
      button("Blue").click();
      noNull();
    });
    test("a near miss still colours an eye", async () => {
      button("🐿️ Bridge squirrel").click();
      button("Red").click();
      const [face, eye, pupil] = [12, 13, 14].map((d) => d - 1).map((d) => $(`.colour-svg [data-id="${d}"]`));
      const r = pupil.getBoundingClientRect();
      const tap = (n) => n.dispatchEvent(new MouseEvent("click", { bubbles: true, detail: 1, clientX: r.right + 7, clientY: r.top + r.height / 2 }));
      tap(face);
      tap(face);
      assert([eye, pupil].filter((n) => n.getAttribute("fill") !== "#ffffff").length === 1, "one of the two, still white, beside the finger");
      tap(face);
      assert([eye, pupil].every((n) => n.getAttribute("fill") !== "#ffffff"), "then the other");
    });
    test("a picture from a story links to it; the others don't", async () => {
      const link = $(".story-link");
      button("🐵 Monkey's ride").click();
      assert(!link.hidden);
      eq(link.querySelector("a").getAttribute("href"), "../../stories/panchatantra/monkey-and-crocodile/");
      button("🚀 Rocket").click();
      assert(link.hidden, "no story about a rocket yet");
    });
    test("🧹 Start again keeps the same monster; Another one makes another", async () => {
      const look = () => JSON.stringify(P.page().shapes);
      button("👾 Silly monster").click();
      const mine = look();
      $$(".colour-svg [data-id]")[4].dispatchEvent(new MouseEvent("click", { bubbles: true }));
      button("🧹 Start again").click();
      eq(look(), mine, "the same monster");
      assert(P.fills().every((f) => f === "#ffffff"), "all white");
      const seen = new Set();
      for (let k = 0; k < 12; k++) {
        button("✨ Another one").click();
        seen.add(look());
      }
      assert(seen.size > 3, `${seen.size} different monsters in 12 taps`);
    });
    test("a coloured picture comes back with ↩️ Undo, after 🧹 Start again and after another picture", async () => {
      const tap = (k) => $$(".colour-svg [data-id]")[k].dispatchEvent(new MouseEvent("click", { bubbles: true }));
      const undo = button("↩️ Undo");
      const says = () => $(".art-line").textContent;
      for (let k = 0; k < 5000 && !undo.disabled; k++) undo.click(); // all the pictures that earlier tests coloured
      P.showPage("rocket");
      assert(undo.disabled, `nothing coloured, nothing to bring back: ${says()} ${P.fills().filter((f) => f !== "#ffffff")}`);
      button("🧹 Start again").click();
      assert(undo.disabled && !/Undo/.test(says()), says());
      $$(".swatch")[1].click();
      button("⚪ Dots").click();
      [0, 1, 2].forEach(tap);
      const mine = P.fills().join();
      button("🧹 Start again").click();
      assert(P.fills().every((f) => f === "#ffffff") && /Undo/.test(says()), says());
      undo.click();
      eq(P.fills().join(), mine, "back after Start again");
      eq($$(".colour-svg [data-id]").map((n) => n.getAttribute("fill")).join(), mine, "and on the screen");
      assert(/^url\(#dots-/.test(P.fills()[0]) && $$(".colour-svg pattern").length === 1, "with its dots");
      const rocket = P.page();
      P.showPage("turtle");
      assert(/brings your rocket back/.test(says()), says());
      P.showPage("fish"); // an empty turtle in between isn't kept; the rocket still is
      tap(0);
      undo.click();
      assert(P.page() !== rocket && P.fills().every((f) => f === "#ffffff"), "first the fish's own colour");
      undo.click();
      assert(P.page() === rocket, "then the rocket");
      eq(P.fills().join(), mine);
      for (let k = 0; k < 3; k++) undo.click();
      assert(P.fills().every((f) => f === "#ffffff") && undo.disabled, "and its own steps after that");
    });
    test("other pages, and colouring everything", async () => {
      button("🚀 Rocket").click();
      const shapes = $$(".colour-svg [data-id]");
      eq(shapes.length, P.page().shapes.length);
      for (const s of shapes) s.dispatchEvent(new MouseEvent("click", { bubbles: true }));
      assert(/Every shape is coloured/.test($(".art-line").textContent), $(".art-line").textContent);
      const alive = () => $(".colour-svg").classList.contains("alive");
      const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
      assert(alive(), "a finished picture comes alive");
      eq(button("🎬 Play again").hidden, still);
      if (!still) assert($$(".mv-launch").every((n) => getComputedStyle(n).animationName === "mv-launch"), "the rocket takes off");
      button("↩️ Undo").click();
      assert(!alive() && button("🎬 Play again").hidden, "not finished any more");
      button("🧹 Start again").click();
      assert($$(".colour-svg [data-id]").every((s) => s.getAttribute("fill") === "#ffffff"));
    });
    test("🖨️ Print opens the browser's print box, with the picture's name for the paper", async () => {
      const real = window.print;
      let times = 0;
      window.print = () => times++;
      button("🐢 Turtle").click();
      button("🖨️ Print").click();
      assert(/crayons/.test($(".art-line").textContent), "an empty page is for crayons");
      $$(".colour-svg [data-id]")[1].dispatchEvent(new MouseEvent("click", { bubbles: true }));
      button("🖨️ Print").click();
      assert(/empty one/.test($(".art-line").textContent), $(".art-line").textContent);
      window.print = real;
      eq(times, 2);
      eq($(".print-only").textContent, "Turtle, coloured by: ______________________");
      eq(getComputedStyle($(".print-only")).display, "none", "only on paper");
    });
    test("💾 Save picture downloads an SVG made on this device", async () => {
      button("⚪ Dots").click();
      $$(".colour-svg [data-id]")[0].dispatchEvent(new MouseEvent("click", { bubbles: true }));
      button("💾 Save picture").click();
      assert(/Saved to this device/.test($(".art-line").textContent), $(".art-line").textContent);
      const made = window.__spy.calls.filter((x) => x.what === "createObjectURL").map((x) => x.detail);
      eq(made, ["image/svg+xml"]);
      eq($$("a[download]").length, 0, "the download link is removed again");
    });
  }

  if (TOOL === "mix") {
    const X = window.MixPaints, M = window.MixLogic;
    const said = () => $(".mix-line").textContent;
    const wash = () => { if (!button("💦 Wash the bowl").disabled) button("💦 Wash the bowl").click(); };
    const pour = (names) => { for (const n of names.split(" ")) button(n).click(); };
    test("an empty bowl, twelve colours to find, and no names given away", async () => {
      eq([$$(".mix-find").length, $$(".mix-pot").length, $(".mix-bowl").getAttribute("aria-label")], [12, 5, "The bowl is empty"]);
      assert(!$$(".mix-find").some((b) => M.FINDS.some((f) => b.getAttribute("aria-label").includes(f.name))), "a surprise");
      noNull();
    });
    test("yellow and blue make green, and the bowl shows it", async () => {
      pour("Yellow");
      assert(/Just yellow/.test(said()), said());
      pour("Blue");
      assert(/Green! That's yellow and blue. 1 of 12/.test(said()), said());
      eq($(".mix-bowl").style.getPropertyValue("--c"), getComputedStyle($$(".mix-find")[1]).backgroundColor, "just like the one at the top");
      eq([$$(".mix-find")[1].textContent, $$(".mix-drops span").length], ["✓", 2]);
      pour("Yellow Blue");
      assert(/^🎨 Green!/.test(said()), "the same shares, twice as much: still green, but not a new find");
    });
    test("a tap on a colour gives a hint, or its recipe once it's found; a full bowl says so", async () => {
      $$(".mix-find")[3].click();
      assert(/lighter/.test(said()), said());
      $$(".mix-find")[1].click();
      eq(said(), "Green: yellow and blue.");
      pour("Red Red Red Red Red");
      assert(/full/.test(said()), said());
      eq(M.total(X.drops()), 8);
      wash();
      eq([M.total(X.drops()), button("💦 Wash the bowl").disabled], [0, true]);
    });
    test("every colour can be found", async () => {
      for (const f of M.FINDS) {
        wash();
        for (const [k, name] of M.PAINTS) for (let n = 0; n < (f.drops[k] || 0); n++) button(name).click();
        assert(said().includes(f.name), said());
      }
      eq(X.found().length, 12);
    });
  }

  if (TOOL === "kolam") {
    const P = window.KolamPad, K = window.KolamLogic;
    const said = () => $(".kolam-line").textContent;
    const paths = () => $$(".kolam-strings path");
    const gate = (i) => $$(".kolam-gate")[i].dispatchEvent(new MouseEvent("click", { bubbles: true }));
    test("it opens with a kolam, and the words say what to do", async () => {
      eq([P.state().n, $$(".kolam-dots circle").length, $$(".kolam-gate").length], [5, 25, 40]);
      assert(paths().length <= 5 && /Tap between two dots/.test(said()), said());
      noNull();
    });
    test("Clear leaves a ring round every dot; a tap joins them on all four sides, or on one", async () => {
      button("3 by 3 dots").click();
      button("🧹 Clear").click();
      eq(paths().length, 9);
      gate(0);
      eq([P.state().joined.filter(Boolean).length, paths().length], [4, 5]);
      assert(/^5 lines, and it was 9/.test(said()), said());
      button("🪞 Mirror").click();
      gate(0);
      eq([P.state().joined.filter(Boolean).length, paths().length], [3, 6]);
      button("🪞 Mirror").click();
    });
    test("a tap near a place between two dots counts, too", async () => {
      button("🧹 Clear").click();
      const box = $(".kolam-pad").getBoundingClientRect(), u = box.width / 320;
      $(".kolam-pad").dispatchEvent(new MouseEvent("click", { bubbles: true, clientX: box.left + (10 + 60) * u, clientY: box.top + (10 + 48) * u }));
      assert(P.state().joined[K.gateAt(3, 0, 0, true)], "the first two dots");
    });
    test("one single line is cheered, and white; Undo goes back, over a new size as well", async () => {
      const one = K.surprise(3, () => 0.3 + Math.random() * 0.5);
      P.set(3, one);
      if (K.lines(3, one).length === 1) {
        assert(/One single line/.test(said()), said());
        eq(paths()[0].getAttribute("stroke"), "#ffffff");
      }
      button("7 by 7 dots").click();
      eq($$(".kolam-dots circle").length, 49);
      button("↩️ Undo").click();
      eq(P.state(), { n: 3, joined: one, mirror: true });
    });
    test("Draw it: the lines draw themselves, and a tap ends that", async () => {
      button("✍️ Draw it").click();
      assert($(".kolam-pad").classList.contains("drawing") && /✍️/.test(said()), said());
      gate(1);
      assert(!$(".kolam-pad").classList.contains("drawing"));
    });
    test("keys: arrows walk from place to place, Enter changes one", async () => {
      button("🧹 Clear").click();
      const g = $$(".kolam-gate");
      g[0].focus();
      const key = (k) => document.activeElement.dispatchEvent(new KeyboardEvent("keydown", { key: k, bubbles: true }));
      key("ArrowRight");
      assert(document.activeElement !== g[0] && g.includes(document.activeElement));
      eq($$('.kolam-gate[tabindex="0"]').length, 1);
      key("Enter");
      eq(document.activeElement.getAttribute("aria-pressed"), "true");
    });
    test("Save makes one PNG, here on the device", async () => {
      const made = () => window.__spy.calls.filter((x) => x.what === "createObjectURL").map((x) => x.detail);
      button("💾 Save").click();
      await waitFor(() => made().length === 1, "the picture");
      eq(made(), ["image/png"]);
      assert(/Saved to this device/.test(said()), said());
    });
  }

  if (TOOL === "number") {
    const P = window.NumberPaint, N = window.NumberPictures;
    const said = () => $(".number-line").textContent;
    const cells = () => $$(".number-cell");
    const mid = (c) => { const r = c.getBoundingClientRect(); return { clientX: r.left + r.width / 2, clientY: r.top + r.height / 2, bubbles: true }; };
    const slide = (a, b) => { a.dispatchEvent(new PointerEvent("pointerdown", mid(a))); window.dispatchEvent(new PointerEvent("pointermove", mid(b))); window.dispatchEvent(new PointerEvent("pointerup")); };
    const count = () => P.state().done.filter(Boolean).length;
    test("a hundred numbers, number 1 on the brush, and nothing given away", async () => {
      $(".number-pad").scrollIntoView({ block: "center" });
      eq(cells().length, 100);
      assert(/^1 is sky blue/.test(said()), said());
      assert(!/heart/.test(document.body.innerText.replace($("#results").textContent, "")), "the name is a surprise");
      eq($$(".number-cell.mine").every((c) => c.textContent === "1"), true);
      eq($$(".number-key").map((k) => getComputedStyle(k).color), ["rgb(33, 37, 41)", "rgb(255, 255, 255)", "rgb(33, 37, 41)"], "dark numbers on light paints");
      noNull();
    });
    test("a sliding finger colours a whole row, and never another number", async () => {
      slide(cells()[0], cells()[9]);
      eq(count(), 10);
      slide(cells()[10], cells()[19]); // two gaps of red in this row
      eq(count(), 16);
      window.dispatchEvent(new PointerEvent("pointermove", mid(cells()[29]))); // the finger is up
      eq(count(), 16);
    });
    test("another number says its name, kindly, and stays white", async () => {
      slide(cells()[12], cells()[12]);
      assert(/That one is a 2/.test(said()), said());
      eq(count(), 16);
    });
    test("Enter colours, and the arrows move", async () => {
      cells()[0].focus();
      cells()[0].dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowDown", bubbles: true }));
      cells()[10].dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowDown", bubbles: true }));
      eq(document.activeElement, cells()[20]);
      cells()[20].click();
      eq(count(), 17);
    });
    test("every picture can be finished: each number leads to the next, and the name comes last", async () => {
      for (let p = 0; p < N.PICTURES.length; p++) {
        P.show(p);
        for (let guard = 0; guard < 9 && count() < 100; guard++) for (const c of $$(".number-cell.mine")) c.click();
        eq(count(), 100);
        assert(said().includes(N.PICTURES[p].name), said());
        eq($$(".number-key").every((k) => k.textContent === "✓"), true);
      }
      button("Next ▶").click();
      eq([P.state().at, count()], [0, 0]);
    });
    test("Again and Next take nothing away for good: one tap brings the squares back, until a new one is coloured", async () => {
      P.show(1);
      for (const c of $$(".number-cell.mine")) c.click(); // number 1 done, so 2 is on the brush
      $$(".number-cell.mine")[0].click();
      const before = P.state();
      const colours = () => cells().map((c) => (c.classList.contains("full") ? c.style.getPropertyValue("--c") : c.textContent));
      const looked = colours();
      button("🧹 Again").click();
      eq([P.state().at, count()], [1, 0]);
      button("↩ Undo").dispatchEvent(new MouseEvent("click", { bubbles: true, detail: 2 }));
      eq(count(), 0, "a double tap is one tap");
      button("↩ Undo").click();
      eq([P.state(), colours()], [before, looked]);
      assert(/^Here it is again! 2 is /.test(said()), said());
      button("Next ▶").click();
      button("Next ▶").click();
      eq([P.state().at, count()], [3, 0]);
      button("↩ Undo").click();
      eq(P.state(), before, "from two pictures further, too");
      button("Next ▶").click();
      $$(".number-cell.mine")[0].click();
      assert(button("🧹 Again") && !button("↩ Undo"), "a new picture has begun");
      P.show(0);
    });
    test("a picture of your own: paint, undo, the mirror, an idea", async () => {
      button("✏️ Make one").click();
      $(".number-pad").scrollIntoView({ block: "center" });
      const colours = () => cells().map((c) => c.style.getPropertyValue("--c"));
      eq(new Set(colours()).size, 1);
      button("🔢 Hide it!").click();
      assert(/One colour only/.test(said()), said());
      slide(cells()[0], cells()[4]);
      eq(colours().filter((c) => c === "#e03131").length, 5);
      button("↩️ Undo").click();
      eq(new Set(colours()).size, 1, "one stroke, one undo");
      eq(button("↩️ Undo").disabled, true);
      button("🪞 Mirror").click();
      $('.number-key[data-ink="g"]').click();
      cells()[20].click();
      eq([colours()[20], colours()[29], colours()[21]], ["#2f9e44", "#2f9e44", "#ffffff"]);
      button("🎲 Idea").click();
      assert(/a heart. Change it/.test(said()), said());
      cells()[0].click();
      eq(colours()[9], "#2f9e44");
      noNull();
    });
    test("hidden behind numbers, somebody else finds it, and the maker still has it", async () => {
      button("🔢 Hide it!").click();
      assert(/Hidden! Now pass it on/.test(said()), said());
      eq(P.state().at, -1);
      eq([cells()[0].textContent, cells()[9].textContent], ["4", "4"], "two green squares: the rarest colour");
      eq($$(".number-cell.full").length, 0);
      for (let guard = 0; guard < 9 && count() < 100; guard++) for (const c of $$(".number-cell.mine")) c.click();
      eq(count(), 100);
      assert(/You found the hidden picture/.test(said()), said());
      button("🧹 Again").click();
      eq([P.state().at, count()], [-1, 0]);
      button("✏️ Make one").click();
      eq(cells()[0].style.getPropertyValue("--c"), "#2f9e44");
      button("← Back").click();
      button("Next ▶").click();
      eq([P.state().at, cells()[0].textContent], [0, "1"]);
    });
  }

  if (TOOL === "dots") {
    const J = window.JoinDots;
    const board = $(".dots-pad");
    const said = () => $(".dots-line").textContent;
    const point = (type, [x, y]) => {
      const r = board.getBoundingClientRect();
      board.dispatchEvent(new PointerEvent(type, { clientX: r.left + (x / 400) * r.width, clientY: r.top + (y / 400) * r.height, bubbles: true }));
    };
    const tap = (at) => { point("pointerdown", at); window.dispatchEvent(new PointerEvent("pointerup")); };
    const fill = () => $(".dots-path").getAttribute("fill");
    test("opens on a small picture, with a green dot and no name given away", async () => {
      assert(J.dots().length <= 10 && J.joined() === 0);
      eq([$$(".dots-dot").length, $$(".dots-dot.next").length], [J.dots().length, 1]);
      assert(/Find 1\b/.test(said()), said());
      noNull();
    });
    test("tapping the dots in order joins them; any other dot is only named", async () => {
      J.start("star");
      tap(J.dots()[4]);
      eq(J.joined(), 0);
      assert(/That's 5\. Can you find 1\?/.test(said()) && $(".dots-dot.wave"), said());
      J.dots().forEach((at, i) => { tap(at); eq(J.joined(), i + 1); });
      assert(/A star!/.test(said()) && board.classList.contains("done") && $(".dots-more"), said());
      eq(fill(), "#ffd43b");
      assert(/^Joined by/.test($(".print-only").textContent), "a finished picture on paper is only signed");
      tap([200, 200]);
      assert(fill() !== "#ffd43b", "a tap gives another colour");
      button("🔄 Again").click();
      eq([J.joined(), J.picture(), fill()], [0, "star", "none"]);
    });
    test("one long slide joins them, too, and only while the finger is down", async () => {
      J.start("fish");
      point("pointermove", J.dots()[0]);
      eq(J.joined(), 0);
      point("pointerdown", J.dots()[0]);
      J.dots().slice(1).forEach((at) => point("pointermove", at));
      assert(/A fish!/.test(said()), said());
    });
    test("a quick finger that shoots past every dot still joins them", async () => {
      J.start("fish");
      const dots = J.dots();
      point("pointerdown", dots[0]);
      for (let i = 1; i < dots.length; i++) { // from one side of each dot to the other, never seen on it
        const [x, y] = dots[i];
        point("pointermove", [x - 40, y]);
        point("pointermove", [x + 40, y]);
      }
      assert(/A fish!/.test(said()), said());
    });
    test("another finger lifting doesn't stop the slide", async () => {
      J.start("fish");
      point("pointerdown", J.dots()[0]);
      window.dispatchEvent(new PointerEvent("pointerup", { pointerId: 2 }));
      J.dots().slice(1).forEach((at) => point("pointermove", at));
      assert(/A fish!/.test(said()), said());
    });
    test("Enter joins the next dot, for a keyboard", async () => {
      J.start("cat");
      for (let i = 0; i < J.dots().length; i++) $('.dots-dot[role="button"]').dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
      assert(/A cat!/.test(said()), said());
      eq(document.activeElement.textContent, "Next one ▶", "the keyboard keeps its place");
      document.activeElement.click();
      assert(document.activeElement.classList.contains("next"), "and goes on to the first dot of the next picture");
    });
    test("counting in twos, fives and tens", async () => {
      button("Count in fives").click();
      assert(/Find 5\b/.test(said()), said());
      tap(J.dots()[0]);
      assert(/5! Now find 10\./.test(said()), said());
      eq($$(".dots-dot text").slice(0, 3).map((t) => t.textContent), ["5", "10", "15"]);
      button("Count in ones").click();
    });
    test("every level brings all of its pictures before one comes again, and each can be finished", async () => {
      for (const [level, label] of window.DotsPictures.LEVELS) {
        const all = window.DotsPictures.PICTURES.filter((p) => p.level === level).map((p) => p.id);
        const got = [];
        button(label).click();
        if (level === "small") for (let i = 0; i < all.length && J.picture() !== all.at(-1); i++) button("🎲 Another one").click(); // some were seen above
        for (let i = 0; i < all.length * 2; i++) {
          got.push(J.picture());
          J.dots().forEach(tap);
          assert(board.classList.contains("done"), `${J.picture()} finished`);
          button("Next one ▶").click();
        }
        eq([...new Set(got)].sort(), all.slice().sort(), level);
        assert(got.every((id, i) => id !== got[i + 1]), "never the same one twice in a row");
      }
      noNull();
    });
    test("✏️ My own: put down dots, hide the lines, somebody joins them, and the drawing is still there", async () => {
      const shape = [[60, 60], [200, 40], [340, 60], [330, 300], [200, 350], [70, 300]];
      const line = () => $(".dots-path").getAttribute("d");
      button("✏️ My own").click();
      eq([button("🙈 Hide it").disabled, button("↩️ Undo").disabled, $$(".dots-dot").length], [true, true, 0]);
      shape.slice(0, 4).forEach(tap);
      assert(/^4! 1 more/.test(said()) && button("🙈 Hide it").disabled, said());
      tap([65, 65]);
      assert(/joins the first one all by itself/.test(said()) && J.own().length === 4, said());
      tap([335, 75]);
      assert(/very close to 3/.test(said()), said());
      shape.slice(4).forEach(tap);
      eq(J.own(), shape);
      button("🧹 Clear").click();
      eq([J.own().length, line()], [0, ""]);
      button("↩️ Undo").click();
      eq(J.own(), shape, "Undo brings it all back");
      button("↩️ Undo").click();
      eq(J.own().length, 5);
      tap(shape[5]);
      button("Count in tens").click();
      eq([$$(".dots-dot text").at(-1).textContent, J.own().length], ["60", 6], "still being made");
      button("Count in ones").click();
      button("🙈 Hide it").click();
      eq([line(), $$(".dots-dot.next").length, J.joined()], ["", 1, 0], "no peeping");
      shape.forEach(tap);
      assert(board.classList.contains("done") && /There it is!/.test(said()), said());
      button("🔄 Again").click();
      eq(J.joined(), 0);
      button("✏️ Change it").click();
      eq([J.own(), $$(".dots-dot.next").length], [shape, 0]);
      button("🌱 10").click();
      assert(J.picture() !== "own" && button("🎲 Another one"), "back to ours");
      noNull();
    });
  }

  if (TOOL === "flip") {
    const B = window.FlipBook;
    const F = window.FlipLogic;
    const said = () => $(".art-line").textContent;
    const inked = (x, y, c = B.canvas) => c.getContext("2d").getImageData(Math.round((x / F.W) * c.width), Math.round((y / F.H) * c.height), 1, 1).data[3] > 60;
    const send = (type, [x, y], pointerId = 1) => {
      const r = B.canvas.getBoundingClientRect();
      B.canvas.dispatchEvent(new PointerEvent(type, { bubbles: true, pointerId, clientX: r.left + (x / F.W) * r.width, clientY: r.top + (y / F.H) * r.height }));
    };
    const stroke = (...pts) => {
      send("pointerdown", pts[0]);
      pts.slice(1).forEach((p) => send("pointermove", p));
      send("pointerup", pts[pts.length - 1]);
    };
    const thumb = (n) => $$(".flip-thumb")[n - 1];
    test("eight empty pages; nothing can be played, copied or saved yet", () => {
      eq($$(".flip-thumb").map((b) => b.getAttribute("aria-label")), [1, 2, 3, 4, 5, 6, 7, 8].map((n) => `Page ${n}, empty`));
      assert(button("↩️ Undo").disabled && button("📋 Copy page before").disabled && button("💾 Save the pages").disabled);
      button("🎬 Play").click();
      assert(!B.playing() && /first/.test(said()), said());
      noNull();
    });
    test("the ink lands under the finger, and the next page shows it faintly without having it", () => {
      stroke([50, 100], [150, 100]);
      assert(inked(100, 100) && inked(100, 100, thumb(1).querySelector("canvas")), "on the page and on its small copy");
      button("🎬 Play").click();
      assert(!B.playing() && /One page/.test(said()), said());
      button("Next page ▶").click();
      eq([B.now(), thumb(2).getAttribute("aria-pressed"), inked(100, 100), inked(100, 100, B.ghost)], [1, "true", false, true]);
      assert(/faint/.test(said()), said());
    });
    test("two fingers draw two lines", () => {
      send("pointerdown", [20, 20], 1);
      send("pointerdown", [20, 180], 2);
      send("pointermove", [80, 20], 1);
      send("pointermove", [80, 180], 2);
      send("pointerup", [80, 20], 1);
      send("pointerup", [80, 180], 2);
      assert(inked(50, 20) && inked(50, 180) && !inked(50, 100), "never one between them");
      button("↩️ Undo").click();
      button("↩️ Undo").click();
      assert(F.isEmpty(B.pages[1]));
    });
    test("↩️ while a finger is still drawing: no ink is left that the page doesn't have", () => {
      send("pointerdown", [20, 20]);
      send("pointermove", [60, 20]);
      button("↩️ Undo").click();
      send("pointermove", [100, 20]);
      send("pointerup", [100, 20]);
      assert(F.isEmpty(B.pages[1]) && !inked(40, 20) && !inked(80, 20) && !inked(80, 20, thumb(2).querySelector("canvas")));
    });
    test("sizes: a big sticker and a giant line cover more, and stay as they are when the size changes", () => {
      const high = () => { let n = 0; for (let y = 2; y < F.H; y += 2) if (inked(150, y)) n++; return n; };
      stroke([140, 100], [160, 100]);
      const small = high();
      button("↩️ Undo").click();
      button("Giant").click();
      stroke([140, 100], [160, 100]);
      button("Small").click();
      assert(high() > small * 2, `${high()} against ${small}`);
      eq(button("Small").getAttribute("aria-pressed"), "true");
      button("↩️ Undo").click();
      assert(F.isEmpty(B.pages[1]));
    });
    test("🔍 Big page: it fills the screen, the ink is still under the finger, and everything goes back", () => {
      const before = B.canvas.getBoundingClientRect();
      const upright = window.innerHeight > window.innerWidth;
      button("🔍 Big page").click();
      const r = B.canvas.getBoundingClientRect();
      assert(r.width * r.height > before.width * before.height, `${r.width}x${r.height} against ${before.width}x${before.height}`);
      assert(r.left >= 0 && r.top >= 0 && r.right <= window.innerWidth + 1 && r.bottom <= window.innerHeight + 1, "all of it on the screen");
      eq(r.height > r.width, upright, "on its side on a phone held upright");
      const put = (type, [x, y]) => B.canvas.dispatchEvent(new PointerEvent(type, { bubbles: true, pointerId: 1, clientX: upright ? r.right - (y / F.H) * r.width : r.left + (x / F.W) * r.width, clientY: upright ? r.top + (x / F.W) * r.height : r.top + (y / F.H) * r.height }));
      put("pointerdown", [40, 30]);
      put("pointermove", [90, 30]);
      put("pointerup", [90, 30]);
      assert(inked(60, 30) && !inked(60, 170) && !inked(240, 30), "under the finger");
      const tool = (name) => $$(".flip-tool").find((b) => b.getAttribute("aria-label") === name);
      tool("Undo").click();
      tool("Next page").click();
      eq([B.now(), $(".flip-number").textContent], [2, "3/8"]);
      tool("Page before").click();
      tool("Small page again").click();
      const after = B.canvas.getBoundingClientRect();
      eq([Math.round(after.width), B.now(), $(".flip-big").hidden, F.isEmpty(B.pages[1])], [Math.round(before.width), 1, true, true]);
    });
    test("copy, the eraser, clear and undo", () => {
      button("📋 Copy page before").click();
      assert(inked(100, 100) && /one thing/.test(said()), said());
      button("Eraser").click();
      stroke([100, 80], [100, 120]);
      assert(!inked(100, 100) && inked(60, 100) && inked(100, 100, B.ghost), "only this page is rubbed out");
      button("↩️ Undo").click();
      assert(inked(100, 100), "undo gives it back");
      button("🧹 Clear page").click();
      assert(!inked(100, 100) && button("🧹 Clear page").disabled);
      button("↩️ Undo").click();
      assert(inked(100, 100), "even a cleared page comes back");
      button("↩️ Undo").click();
    });
    test("a sticker on each page, and 🎬 turns the pages, skipping empty ones, then comes back", async () => {
      button("Sticker 🐟").click();
      stroke([80, 60]);
      thumb(4).click();
      stroke([200, 60]);
      eq(B.pages.map((p) => F.shown(p).length), [1, 1, 0, 1, 0, 0, 0, 0]);
      eq(F.filled(B.pages), [0, 1, 3]);
      button("🎬 Play").click();
      assert(B.playing() && button("⏹️ Stop"));
      const seen = new Set();
      for (let i = 0; i < 40; i++) {
        seen.add([inked(100, 100), inked(80, 60), inked(200, 60)].join());
        await sleep(25);
      }
      eq([...seen].sort(), ["false,false,true", "false,true,false", "true,false,false"], "every page with something on it, and no empty one");
      await waitFor(() => !B.playing(), "the film to rest");
      assert(/The end/.test(said()) && B.now() === 3 && inked(200, 60) && !inked(80, 60), said());
    });
    test("👀 Show me plays a film of its own and leaves the child's pages alone; drawing stops it", async () => {
      const before = JSON.stringify(B.pages);
      button("👀 Show me").click();
      assert(B.playing() && inked(150, 166), "the ground of the sample");
      await sleep(500);
      eq(JSON.stringify(B.pages), before);
      thumb(5).click();
      assert(!B.playing() && B.now() === 4 && !inked(150, 166));
      button("👀 Show me").click();
      stroke([150, 40]);
      assert(!B.playing() && F.shown(B.pages[4]).length === 1 && !inked(150, 166), "the finger's mark is on the child's page");
      button("🐢 Slowly").click();
      eq(button("🐢 Slowly").getAttribute("aria-pressed"), "true");
    });
    test("💾 Save makes one PNG of the pages on this device", async () => {
      button("💾 Save the pages").click();
      await waitFor(() => /Saved to this device/.test(said()), "the save to finish");
      const made = window.__spy.calls.filter((x) => x.what === "createObjectURL").map((x) => x.detail);
      eq(made, ["image/png"]);
      noNull();
    });
  }

  test("PRIVACY: nothing stored or sent; the only file made is the saved picture", async () => {
    const spy = window.__spy;
    const other = spy.calls.filter((x) => !(x.what === "createObjectURL" && /^image\/(png|svg\+xml)$/.test(x.detail)) && x.what !== "a.click");
    eq(other, [], "storage or network APIs were used");
    eq(spy.errors, [], "page errors");
    eq(location.href, spy.start.href, "URL changed");
    for (const r of performance.getEntriesByType("resource")) assert(r.name.startsWith("file:") || r.name.startsWith(location.origin), "loaded " + r.name);
  });

  async function runAll() {
    const out = document.getElementById("results");
    const results = [];
    for (const t of tests) {
      try {
        await t.fn();
        results.push({ name: `${TOOL}: ${t.name}`, ok: true });
      } catch (e) {
        results.push({ name: `${TOOL}: ${t.name}`, ok: false, error: String((e && e.message) || e) });
      }
      out.textContent = JSON.stringify(results, null, 1);
    }
    out.dataset.status = results.every((r) => r.ok) ? "pass" : "fail";
  }
  runAll();
})();
