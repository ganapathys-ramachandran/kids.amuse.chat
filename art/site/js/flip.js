// Flip book: eight small pages. Draw on one, turn to the next (the page before shows faintly underneath), change it a
// little, and 🎬 Play turns them quickly, so the drawing moves. Everything stays in memory; 💾 Save makes one PNG with
// all the pages on it, to print, cut and staple into a real flip book.
(function (root) {
  "use strict";
  const A = root.ArtLogic;
  const F = root.FlipLogic;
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
  const NAMES = ["Black", "Red", "Orange", "Yellow", "Green", "Blue", "Purple", "Pink", "Brown", "Eraser"];
  const RUB = A.COLOURS.length - 1;
  const SHARP = 3; // dots for each paper unit

  const stage = doc.getElementById("art");
  const sheet = (scale, props) => {
    const c = el("canvas", props);
    c.width = F.W * scale;
    c.height = F.H * scale;
    return c;
  };
  const ghost = sheet(SHARP, { className: "flip-ghost", "aria-hidden": "true" }); // the page before, under this one
  const canvas = sheet(SHARP, { className: "flip-page", role: "img" });
  const paper = el("div", { className: "pad flip-paper" }, ghost, canvas);
  const line = el("p", { className: "art-line", "aria-live": "polite" });

  const pages = F.book();
  let now = 0;
  let colour = 5;
  let sticker = "";
  let size = "Small";
  let slow = false;
  let playing = null; // { timer }
  const fingers = new Map(); // pointerId -> the line it is drawing

  /* ---------- Drawing ---------- */

  function drawMark(ctx, m, from = 0) {
    ctx.globalCompositeOperation = m.rub ? "destination-out" : "source-over"; // the eraser takes ink away, so the page before still shows through
    if (m.sticker) {
      ctx.font = `${F.STICKER * m.size}px system-ui, sans-serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillStyle = "#000000";
      ctx.fillText(m.sticker, m.at[0], m.at[1]);
      return;
    }
    ctx.strokeStyle = m.colour || "#000000";
    ctx.lineWidth = (m.rub ? F.RUBBER : F.LINE) * (m.size || 1);
    ctx.lineCap = ctx.lineJoin = "round";
    ctx.beginPath();
    const [x, y] = m.points[from];
    ctx.moveTo(x, y);
    ctx.lineTo(x + 0.01, y);
    for (const [px, py] of m.points.slice(from + 1)) ctx.lineTo(px, py);
    ctx.stroke();
  }

  function drawPage(target, page) {
    const ctx = target.getContext("2d");
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, target.width, target.height);
    ctx.scale(target.width / F.W, target.height / F.H);
    for (const m of F.shown(page)) drawMark(ctx, m);
  }

  function show() {
    fingers.clear(); // a line still being drawn when the page changes ends here
    drawPage(canvas, pages[now]);
    drawPage(ghost, now ? pages[now - 1] : []);
    sync();
  }

  /* ---------- Buttons ---------- */

  const button = (text, press, cls = "btn small ghost") => {
    const b = el("button", { type: "button", className: cls, textContent: text });
    b.addEventListener("click", press);
    return b;
  };
  const swatches = A.COLOURS.map((c, k) => {
    const b = el("button", { type: "button", className: "swatch" + (k === RUB ? " eraser" : ""), "aria-label": NAMES[k], textContent: k === RUB ? "🧽" : "" });
    b.style.setProperty("--c", c);
    b.addEventListener("click", () => {
      stop();
      colour = k;
      sticker = "";
      sync();
      line.textContent = k === RUB ? "Eraser: rub out what you like." : `${NAMES[k]}! Draw away.`;
    });
    return b;
  });
  const stickers = F.STICKERS.map((s) => {
    const b = el("button", { type: "button", className: "sticker", textContent: s, "aria-label": `Sticker ${s}` });
    b.addEventListener("click", () => {
      stop();
      sticker = sticker === s ? "" : s;
      sync();
      line.textContent = sticker ? `Tap to stick a ${s}. Next page: a bit further!` : "Back to drawing.";
    });
    return b;
  });
  const sizes = Object.keys(F.SIZES).map((name) => button(name, () => {
    stop();
    size = name;
    sync();
    line.textContent = `${name} pencil, eraser and stickers now.`;
  }));
  const thumbs = pages.map((_, i) => {
    const small = sheet(0.5, { "aria-hidden": "true" });
    const b = el("button", { type: "button", className: "flip-thumb" }, small, el("span", { textContent: String(i + 1) }));
    b.addEventListener("click", () => turnTo(i));
    return { b, small };
  });

  const deal = root.ArtIdeas.dealer(F.IDEAS, Math.random);
  const idea = button("🎲 Idea", () => {
    stop();
    line.textContent = deal();
  }, "btn small");
  const next = button("Next page ▶", () => turnTo(now + 1), "btn small");
  const play = button("🎬 Play", () => {
    if (playing) return stop("⏹️ Stopped. Change a page, or play again.");
    const film = F.filled(pages);
    if (film.length < 2) return void (line.textContent = film.length ? "One page can't move! Draw the next one." : "Draw something first, or try 👀 Show me.");
    run(pages, film, "🎬 It moves! You made that.", "🎬 The end! Add a page, or play again.");
  }, "btn small");
  const undo = button("↩️ Undo", () => {
    stop();
    pages[now].pop();
    show();
  });
  const copy = button("📋 Copy page before", () => {
    stop();
    if (F.copyBefore(pages, now)) {
      line.textContent = `Page ${now} is here, too. Now change one thing.`;
      show();
    }
  });
  const wipe = button("🧹 Clear page", () => {
    stop();
    pages[now].push({ wipe: true });
    line.textContent = "All clean. ↩️ brings the drawing back.";
    show();
  });
  const showMe = button("👀 Show me", () => {
    stop();
    const film = F.sample();
    run(film, F.filled(film), "👀 8 pages, each a little different.", "That's the whole secret. Your turn!");
    paper.scrollIntoView({ block: "center", behavior: calm() ? "auto" : "smooth" });
  });
  const speed = button("🐢 Slowly", () => {
    slow = !slow;
    sync();
  });
  const save = button("💾 Save the pages", () => {
    stop();
    root.ArtSave.savePng(allPages(), "my-amuse-flip-book.png", (ok) => {
      line.textContent = ok ? "💾 Saved to this device. Print, cut, staple, flip!" : "This browser can't save. Try a screenshot!";
    });
  });
  const calm = () => root.matchMedia("(prefers-reduced-motion: reduce)").matches;

  function sync() {
    swatches.forEach((b, k) => b.setAttribute("aria-pressed", String(!sticker && k === colour)));
    stickers.forEach((b, k) => b.setAttribute("aria-pressed", String(F.STICKERS[k] === sticker)));
    sizes.forEach((b, k) => {
      const on = Object.keys(F.SIZES)[k] === size;
      b.className = `btn small${on ? "" : " ghost"}`;
      b.setAttribute("aria-pressed", String(on));
    });
    thumbs.forEach(({ b, small }, i) => {
      const empty = F.isEmpty(pages[i]);
      if (i === now) drawPage(small, pages[i]); // the others have not changed
      b.setAttribute("aria-pressed", String(i === now));
      b.setAttribute("aria-label", `Page ${i + 1}${empty ? ", empty" : ""}`);
    });
    canvas.setAttribute("aria-label", `Page ${now + 1} of your flip book`);
    next.disabled = now === F.PAGES - 1;
    undo.disabled = !pages[now].length;
    wipe.disabled = F.isEmpty(pages[now]);
    copy.disabled = !now || F.isEmpty(pages[now - 1]);
    save.disabled = !F.filled(pages).length;
    speed.setAttribute("aria-pressed", String(slow));
    speed.className = "btn small" + (slow ? "" : " ghost");
    play.textContent = playing ? "⏹️ Stop" : "🎬 Play";
    syncBig();
  }

  function turnTo(i) {
    stop();
    fingers.clear();
    now = Math.min(F.PAGES - 1, Math.max(0, i));
    show();
    const before = now && !F.isEmpty(pages[now - 1]);
    line.textContent = !F.isEmpty(pages[now]) ? `Page ${now + 1}.`
      : before ? `See page ${now}, faint? Draw it a bit different.`
      : `Page ${now + 1} is empty. Draw away!`;
  }

  /* ---------- 🎬 ---------- */

  function run(book, film, words, end) {
    fingers.clear();
    let k = 0;
    const turn = () => {
      if (k === film.length * F.ROUNDS) return stop(end);
      drawPage(canvas, book[film[k % film.length]]);
      k += 1;
      playing.timer = root.setTimeout(turn, slow ? F.SPEEDS.slow : F.SPEEDS.fast);
    };
    playing = { timer: 0 };
    paper.classList.add("playing");
    sync();
    line.textContent = words;
    turn();
  }

  // The film ends, or the child taps something: back to the page they were on.
  function stop(words = "") {
    if (!playing) return;
    root.clearTimeout(playing.timer);
    playing = null;
    paper.classList.remove("playing");
    line.textContent = words;
    show();
  }

  /* ---------- 💾 All the pages on one white sheet, numbered, with lines to cut along ---------- */

  function allPages() {
    const sheetOfAll = doc.createElement("canvas");
    const film = F.filled(pages);
    const gap = 30;
    const [w, h] = [F.W * SHARP, F.H * SHARP];
    sheetOfAll.width = 2 * w + 3 * gap;
    sheetOfAll.height = Math.ceil(film.length / 2) * (h + gap) + gap;
    const ctx = sheetOfAll.getContext("2d");
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, sheetOfAll.width, sheetOfAll.height);
    const one = sheet(SHARP);
    film.forEach((p, i) => {
      const x = gap + (i % 2) * (w + gap);
      const y = gap + Math.floor(i / 2) * (h + gap);
      drawPage(one, pages[p]);
      ctx.drawImage(one, x, y);
      ctx.strokeStyle = "#adb5bd";
      ctx.lineWidth = 3;
      ctx.setLineDash([14, 10]);
      ctx.strokeRect(x, y, w, h);
      ctx.fillStyle = "#868e96";
      ctx.font = "32px system-ui, sans-serif";
      ctx.fillText(String(i + 1), x + 14, y + h - 14);
    });
    return sheetOfAll;
  }

  /* ---------- 🔍 The page as big as the screen. On a phone held upright it lies on its side: turn the phone. ---------- */

  const tool = (icon, name, press) => {
    const b = el("button", { type: "button", className: "flip-tool", textContent: icon, "aria-label": name });
    b.addEventListener("click", press);
    return b;
  };
  const colours = el("div", { className: "swatches", role: "group", "aria-label": "Colours" }, ...swatches);
  const bigPlay = tool("🎬", "Play", () => play.click());
  const bigBack = tool("◀", "Page before", () => turnTo(now - 1));
  const bigNext = tool("▶", "Next page", () => turnTo(now + 1));
  const bigUndo = tool("↩️", "Undo", () => undo.click());
  const bigPage = el("p", { className: "flip-number" });
  const close = tool("✖", "Small page again", () => shrink());
  const room = el("div", { className: "flip-big", role: "dialog", "aria-modal": "true", "aria-label": "Big page", hidden: true });
  const tools = el("div", { className: "flip-tools" }, close, bigPlay, bigUndo, bigBack, bigPage, bigNext);
  const big = button("🔍 Big page", () => grow());
  const homes = [colours, paper].map((node) => [node, doc.createComment("")]); // where they go back to
  let turned = false;

  function syncBig() {
    bigPlay.textContent = playing ? "⏹️" : "🎬";
    bigPlay.setAttribute("aria-label", playing ? "Stop" : "Play");
    bigUndo.disabled = undo.disabled;
    bigBack.disabled = now === 0;
    bigNext.disabled = next.disabled;
    bigPage.textContent = `${now + 1}/${F.PAGES}`;
  }
  function fit() {
    if (room.hidden) return;
    const [w, h] = [root.innerWidth, root.innerHeight];
    turned = h > w;
    room.classList.toggle("turned", turned);
    const [long, short] = turned ? [h, w] : [w, h];
    room.style.width = `${long}px`;
    room.style.height = `${short}px`;
    paper.style.width = `${Math.floor(Math.min(long - 116, ((short - 12) * F.W) / F.H))}px`; // 116: the colours on one side, the buttons on the other
  }
  function grow() {
    stop();
    for (const [node, mark] of homes) node.replaceWith(mark);
    room.replaceChildren(colours, paper, tools);
    room.hidden = false;
    doc.documentElement.classList.add("flip-open");
    fit();
    show();
    close.focus();
  }
  function shrink() {
    stop();
    for (const [node, mark] of homes) mark.replaceWith(node);
    room.hidden = true;
    turned = false;
    paper.style.width = "";
    doc.documentElement.classList.remove("flip-open");
    show();
    big.focus();
  }
  root.addEventListener("resize", fit);
  doc.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && !room.hidden) shrink();
  });

  /* ---------- Fingers ---------- */

  function place(e) {
    const r = canvas.getBoundingClientRect();
    if (turned) return [((e.clientY - r.top) / r.height) * F.W, ((r.right - e.clientX) / r.width) * F.H]; // the big page lies on its side
    return [((e.clientX - r.left) / r.width) * F.W, ((e.clientY - r.top) / r.height) * F.H];
  }

  canvas.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    stop();
    const at = place(e);
    const m = sticker ? { sticker, at, size: F.SIZES[size] } : colour === RUB ? { rub: true, points: [at], size: F.SIZES[size] } : { colour: A.COLOURS[colour], points: [at], size: F.SIZES[size] };
    pages[now].push(m);
    drawMark(canvas.getContext("2d"), m);
    sync();
    if (sticker) return;
    fingers.set(e.pointerId, m);
    if (canvas.setPointerCapture) {
      try {
        canvas.setPointerCapture(e.pointerId);
      } catch (err) {
        /* not supported: drawing still works */
      }
    }
  });
  canvas.addEventListener("pointermove", (e) => {
    const m = fingers.get(e.pointerId);
    if (!m) return;
    const from = m.points.length - 1;
    const between = e.getCoalescedEvents ? e.getCoalescedEvents() : []; // a slow tablet remembers the places in between
    for (const p of [...between.map(place), place(e)]) {
      const last = m.points[m.points.length - 1];
      if (Math.hypot(p[0] - last[0], p[1] - last[1]) >= 1) m.points.push(p);
    }
    if (m.points.length - 1 > from) drawMark(canvas.getContext("2d"), m, from);
  });
  for (const ev of ["pointerup", "pointercancel"]) canvas.addEventListener(ev, (e) => {
    if (fingers.delete(e.pointerId)) sync(); // the small page below gets the whole line
  });
  doc.addEventListener("visibilitychange", () => {
    if (doc.hidden) stop();
  });

  stage.replaceChildren(
    colours,
    el("div", { className: "idea" }, idea, line),
    paper,
    el("div", { className: "flip-thumbs", role: "group", "aria-label": "Pages" }, ...thumbs.map((t) => t.b)),
    el("div", { className: "row-buttons flip-main" }, play, next, big),
    el("div", { className: "stickers", role: "group", "aria-label": "Stickers" }, ...stickers),
    el("div", { className: "row-buttons flip-main", role: "group", "aria-label": "Size" }, ...sizes),
    el("div", { className: "row-buttons flip-main" }, undo, copy, wipe, showMe, speed, save),
    room
  );
  show();
  if (root.matchMedia("(min-width: 35rem) and (max-height: 28rem)").matches) paper.scrollIntoView({ block: "center" }); // a phone turned sideways: all of the paper
  line.textContent = "Draw. Next page: change it a bit!";
  root.FlipBook = { canvas, ghost, pages, now: () => now, playing: () => Boolean(playing) }; // hooks for tests
})(typeof window !== "undefined" ? window : undefined);
