// Magic pencil: trace a pale letter with a finger or mouse, and it lights up on the alphabet shelf. The drawing
// lives only on this page: it is never saved, sent or kept after the next letter.
// Words and sentences come in bits that are big enough for a finger. In the book, each page asks something: try it on
// blank lines, ask for a hint, see the answer and trace it, then write it alone. Nothing there is ever marked.
(function (root) {
  "use strict";
  const L = root.TraceLogic;
  const { el, say, starsText } = root.GamesUI;
  const D = root.AmuseData;
  const SETS = L.sets({ words: D["trace-words"], letters: D["language-letters"], spell: D["trace-spell"], lines: D["trace-lines"], paras: D["trace-paras"], book: D["trace-book"], tales: D["trace-tales"], shelves: D["trace-sets"], taught: D["language-words"] });
  // How every letter is drawn. We draw them ourselves, not with the device's font, so the guide fits everywhere.
  const STROKES = new Map(D["trace-strokes"].map((r) => [r.letter, L.readStrokes(r.strokes)]));
  const SIGNS = L.readSigns(D["trace-signs"]);
  const strokesFor = (text) => L.strokesOf(text, STROKES, SIGNS);
  const [W, H, PARTY_EVERY, PAUSE] = [600, 440, 5, 2000];
  const NEXT_BIT = 900; // ms to enjoy one bit of a word before the next one comes. PAUSE: ms to add a forgotten bit before the letter lights up anyway
  const PENCILS = ["#e03131", "#f76707", "#2f9e44", "#1c7ed6", "#7048e8", "#e64980"];

  const stage = document.getElementById("game");
  const tally = el("p", { className: "tally", "aria-live": "polite" });
  const pad = el("canvas", { className: "trace-pad", width: W, height: H, role: "img" });
  const ctx = pad.getContext("2d", { willReadFrequently: true });
  const fill = el("i");
  const bar = el("div", { className: "trace-bar", "aria-hidden": "true" }, fill);
  const line = el("p", { className: "bot-line", "aria-live": "polite" });
  const shelf = el("div", { className: "trace-shelf", role: "group", "aria-label": "Pick a letter" });
  const button = (text, go, className) => {
    const b = el("button", { type: "button", className: className || "btn ghost small", textContent: text, "data-name": text });
    b.addEventListener("click", go);
    return b;
  };
  const rub = button("🧽 Rub out", () => (step === "trace" ? startBit(bit) : blank(step)));
  const peek = button("👀 Peek", () => { hidden = false; draw(); });
  const show = button("▶ Show me", () => demo());
  // 🔊 The voice says what you're writing: a letter when you start it and its word when it's done; a word or sentence bit by bit, then whole.
  const voice = root.AmuseVoice.speaker(root);
  const isLetter = () => set.kind === "letters";
  const sayBit = () => { const now = set.letters[at]; if (!now.silent) voice.say(isLetter() ? now.letter : aloud[bit], set.lang, { letter: isLetter() }); };
  const sayWhole = () => { const now = set.letters[at]; voice.say(isLetter() ? now.word : now.letter, set.lang, { wait: true }); };
  const hear = button("🔊", () => {
    voice.stop();
    if (isLetter()) sayBit();
    sayWhole();
  });
  hear.setAttribute("aria-label", "Say it");
  const quiet = el("p", { className: "trace-quiet" });
  const showHear = () => {
    const can = voice.can(set.lang, isLetter());
    hear.hidden = step === "ask" || !can; // no voice on this device, or it would give the answer away
    quiet.textContent = can ? "🔇 No sound? Turn the volume up. On an iPhone, turn silent mode off, too." : "🔇 This device has no voice of its own for this one, so it stays quiet.";
  };
  voice.onVoices(showHear);
  document.addEventListener("visibilitychange", () => { if (document.hidden) voice.stop(); });
  root.addEventListener("pagehide", voice.stop);
  const next = button("Skip ▶", () => start(after()), "btn small");
  // The page above the pad: the word or sentence, with the bit you're on marked; in the book, the question first.
  const page = el("div", { className: "trace-page", "aria-live": "polite" });
  const hintButton = button("💡 Hint", () => { hinted = true; showPage(); });
  const answer = button("🔑 Answer", () => { step = "trace"; startBit(0); });
  const alone = button("✍️ Now on my own", () => blank("alone"));
  // 🖨️ A practice sheet of this letter or word, on paper only (styles.css). Also made if a grown-up prints from the menu.
  const sheet = el("div", { className: "print-sheet" });
  const print = button("🖨️ Print", () => {
    line.textContent = "A practice sheet for your pencil. Ask a grown-up about the printer! 🖨️";
    fillSheet();
    root.print();
  });
  // What the pencil says and its buttons go together: a phone keeps both at the bottom of the screen, because the paper doesn't scroll under a finger.
  const foot = el("div", { className: "trace-foot" }, el("div", { className: "trace-says" }, line, hear),
    el("div", { className: "row-buttons trace-buttons" }, hintButton, answer, show, rub, peek, alone, print, next));
  function fillSheet() {
    const now = set.letters[at];
    const title = el("p", { className: "sheet-title", textContent: set.kind === "letters" ? now.say : `${now.picture} ${now.name || now.letter}${now.about ? ` (${now.about})` : ""}` });
    title.lang = "en";
    sheet.replaceChildren(el("p", { className: "sheet-name", textContent: "Name: ____________________" }), title, root.TraceSheet.draw(document, strokesFor(now.letter), now.parts && now.parts.map((p) => strokesFor(p.text))));
  }
  root.addEventListener("beforeprint", fillSheet);
  const kindButtons = L.KINDS.map(([kind, label]) => button(label, () => pickKind(kind)));
  const setRow = el("div", { className: "row-buttons trace-sets", role: "group", "aria-label": "Alphabet or language" });
  // The Stories book is many books, and Words and Sentences have a shelf for each Study chapter: a button for each,
  // and the shelf below shows one at a time.
  const bookRow = el("div", { className: "row-buttons trace-sets", role: "group", "aria-label": "Pick a book" });
  const levelButtons = Object.keys(L.LEVELS).map((name) => button(name, () => pickLevel(name)));
  const levelRow = el("div", { className: "row-buttons levels trace-levels", role: "group", "aria-label": "Level" }, ...levelButtons);

  const lit = Object.fromEntries(SETS.map((s) => [s.key, new Map()])); // alphabet -> letter number -> best stars
  let set = SETS[0];
  const isBook = () => set.kind === "book" || set.kind === "tales"; // both have pages with a question, a hint and an answer
  let level = "Beginner";
  let at = 0;
  let step = "trace"; // in the book: "ask" (blank lines), then "trace" the answer, then "alone" (blank lines again)
  let hinted = false;
  let bits = []; // the word or sentence in finger-sized bits
  let bit = 0;
  let aloud = []; // what the voice says for each bit
  let said = false; // has it said this bit?
  let homes = []; // in a paragraph: which sentence each bit is in
  let stars = []; // for each bit
  const rules = () => L.LEVELS[isBook() ? "Beginner" : level];
  let shape = null; // { scale, strokes }: the letter's strokes on the pad
  let small = 1; // words and wide letters are smaller, so the pencil and its slack shrink too
  let guide = null;
  let soon = 0; // the timer that lights up a letter that is nearly all there
  let hint = false; // make the green dot bigger for a moment
  let showing = 0; // the running "Show me", if any
  let dots = [];
  let tracer = null;
  let strokes = [];
  let stroke = null;
  let finger = null; // whose stroke it is
  const resting = new Map(); // touches that are down but have not moved: the first to move is the finger, the rest are a palm
  let hidden = false;
  let lost = false; // did this stroke start somewhere else than the green dot?
  let done = false;
  let traced = 0;

  function ink(points, colour, width) {
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.lineWidth = width;
    ctx.strokeStyle = colour;
    ctx.beginPath();
    ctx.moveTo(points[0][0], points[0][1]);
    ctx.lineTo(points[0][0] + 0.1, points[0][1]); // a line of no length isn't drawn, and a tap should leave a dot
    for (const p of points.slice(1)) ctx.lineTo(p[0], p[1]);
    ctx.stroke();
  }

  function letterShape(colour) {
    for (const s of shape.strokes) ink(s, colour, Math.min(46, 14.4 * shape.scale));
  }

  // The points inside the letter, read once from a clean pad.
  function findDots(step) {
    ctx.clearRect(0, 0, W, H);
    letterShape("#000");
    const data = ctx.getImageData(0, 0, W, H).data;
    const out = [];
    for (let y = step / 2; y < H; y += step) for (let x = step / 2; x < W; x += step) if (data[(y * W + x) * 4 + 3] > 128) out.push([x, y]);
    return out;
  }

  function draw() {
    ctx.clearRect(0, 0, W, H);
    ctx.setLineDash([14, 12]);
    ctx.lineWidth = 3;
    ctx.strokeStyle = "#efdcbc";
    ctx.strokeRect(24, 24, W - 48, H - 48);
    if (step !== "trace") {
      for (const y of [150, 300]) ink([[44, y], [W - 44, y]], "#cfdcec", 3);
      ctx.setLineDash([]);
      for (const s of strokes) ink(s, PENCILS[at % PENCILS.length], 12);
      return;
    }
    ctx.setLineDash([]);
    if (!hidden) letterShape(done ? "#ffe066" : "#d5cec3");
    const width = Math.min(26, (rules().rails || rules().memory ? 26 : 18) * small);
    for (const s of done && (rules().rails || bits.length > 1) ? shape.strokes : rules().rails ? guide.inked() : strokes) ink(s, PENCILS[at % PENCILS.length], width);
    if (!hidden && !done && !showing) drawGuide();
  }

  // The next stroke: a dashed line to follow, an arrow, and a numbered green dot where the pencil goes.
  function drawGuide() {
    const path = guide.path();
    if (!path) return;
    const left = path.slice(guide.from());
    const r = Math.max(14, 19 * small) * (hint ? 1.7 : 1);
    if (left.length > 1) {
      ctx.setLineDash([2, 11]);
      ink(left, "#2b2622", 4);
      ctx.setLineDash([]);
      let n = left.findIndex((p) => Math.hypot(p[0] - left[0][0], p[1] - left[0][1]) > r + 28);
      if (n < 1) n = left.length - 1;
      const [a, b] = [left[n - 1], left[n]];
      const turn = Math.atan2(b[1] - a[1], b[0] - a[0]);
      const wing = (t) => [b[0] - 21 * Math.cos(turn + t), b[1] - 21 * Math.sin(turn + t)];
      ink([wing(0.6), b, wing(-0.6)], "#2b2622", 6);
    }
    ctx.fillStyle = "#237032";
    ctx.beginPath();
    ctx.arc(left[0][0], left[0][1], r, 0, 2 * Math.PI);
    ctx.fill();
    ctx.fillStyle = "#fff";
    ctx.font = `bold ${Math.round(r * 1.3)}px system-ui, sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(String(guide.stroke() + 1), left[0][0], left[0][1] + 1);
  }

  // "Show me": a pencil writes the whole thing once, in order. Any touch stops it.
  function demo() {
    startBit(bit);
    const speed = 420; // pad units a second
    const rest = 0.35; // seconds between strokes
    let began = null;
    line.textContent = "Watch the pencil… 👀";
    const frame = (now) => {
      if (began === null) began = now;
      let go = ((now - began) / 1000) * speed;
      showing = root.requestAnimationFrame(frame);
      draw();
      let tip = null;
      for (const s of shape.strokes) {
        const part = [s[0]];
        for (let i = 1; i < s.length && go > 0; i++) {
          const long = Math.hypot(s[i][0] - s[i - 1][0], s[i][1] - s[i - 1][1]);
          const t = Math.min(1, go / (long || 1));
          part.push([s[i - 1][0] + (s[i][0] - s[i - 1][0]) * t, s[i - 1][1] + (s[i][1] - s[i - 1][1]) * t]);
          go -= long;
        }
        ink(part, "#237032", 18 * small);
        tip = part[part.length - 1];
        if (go <= 0) break;
        go -= rest * speed;
        if (go <= 0) break;
      }
      const along = (from, to) => [from, to].map((d) => [tip[0] + d, tip[1] - d]); // our own pencil: emoji ones point different ways
      ink(along(12, 46), "#f59f00", 16);
      ink(along(46, 52), "#e64980", 16);
      ink(along(1, 8), "#2b2622", 7);
      if (go > 0) {
        stopDemo();
        line.textContent = "Your turn! Start at the green dot. 🟢";
        draw();
      }
    };
    showing = root.requestAnimationFrame(frame);
  }
  function stopDemo() {
    if (showing) root.cancelAnimationFrame(showing);
    showing = 0;
  }

  function showTally() {
    tally.textContent = `${{ letters: "Letters", words: "Words", lines: "Sentences", paras: "Paragraphs", book: "Pages", tales: "Stories" }[set.kind]} lit: ${lit[set.key].size} of ${set.letters.length}`;
    mark([...bookRow.children], set.letters[at].shelf);
    const tiles = [...shelf.children];
    tiles.forEach((b, i) => {
      const stars = lit[set.key].get(i);
      b.className = `trace-tile${stars ? " lit" : ""}`;
      b.setAttribute("aria-label", `${set.kind === "book" ? `Page ${i + 1}` : set.letters[i].riddleTitle || set.letters[i].name || set.letters[i].letter}${stars ? `, lit with ${stars} ${stars === 1 ? "star" : "stars"}` : ""}`);
      b.setAttribute("aria-pressed", String(i === at));
      b.hidden = set.letters[i].shelf !== set.letters[at].shelf;
    });
  }

  // The next letter that isn't lit yet, or simply the next one when they all are.
  function after() {
    const n = set.letters.length;
    if (isBook()) return (at + 1) % n; // a book goes from page to page
    for (let k = 1; k < n; k++) if (!lit[set.key].has((at + k) % n)) return (at + k) % n;
    return (at + 1) % n;
  }

  function start(i) {
    voice.stop();
    at = i;
    hinted = false;
    const text = set.letters[at].letter;
    const parts = (set.letters[at].parts || [{ text }]).map((p) => (set.kind === "letters" ? [p.text] : L.bits(p.text, STROKES, SIGNS)));
    bits = parts.flat();
    aloud = root.AmuseVoice.spoken(bits, text);
    homes = parts.flatMap((p, i) => p.map(() => i));
    if (isBook()) return blank("ask");
    step = "trace";
    startBit(0);
  }

  function clean() {
    stopDemo();
    clearTimeout(soon);
    strokes = [];
    stroke = null;
    resting.clear();
    done = false;
    hidden = false;
    hint = false;
    fill.style.width = "0%";
  }

  // Blank lines, to write whatever you like. Never marked.
  function blank(where) {
    step = where;
    clean();
    pad.setAttribute("aria-label", "Blank lines, to write on");
    line.textContent = step === "ask" ? "Do you know it? Write it! Or ask for a hint. ✍️" : "Your turn, all by yourself. Look up if you need to. ✍️";
    draw();
    showTally();
    showPage();
  }

  function startBit(n) {
    clean();
    bit = n;
    said = false;
    if (n === 0) stars = [];
    const how = rules();
    shape = L.fitStrokes(strokesFor(bits[bit]), W, H, 62, 3.2);
    small = Math.min(1, Math.max(0.5, shape.scale / 3.2));
    const grid = small < 0.8 ? 6 : 10;
    dots = findDots(grid);
    tracer = L.tracer(dots, grid, { ...how, reach: how.reach * small, slack: how.slack * small, gap: Math.max(grid * 1.5, how.gap * small) });
    guide = L.follower(shape.strokes, how.rails ? 46 * Math.max(0.8, small) : 34 * small);
    pad.setAttribute("aria-label", `The ${set.kind !== "letters" ? "word" : set.key === "123" ? "number" : "letter"} ${bits[bit]}, to trace`);
    line.textContent = how.memory ? "Look carefully… it hides when you start to draw! 🙈" : "Start at the green dot and follow the arrow. 🟢";
    draw();
    showTally();
    showPage();
  }

  // The words above the pad, and only the buttons that make sense right now.
  function showPage() {
    const now = set.letters[at];
    const book = isBook();
    const parts = [];
    if (book) {
      parts.push(el("p", { className: "page-number", lang: now.title ? set.lang : "en", textContent: now.title ? `${now.picture} ${step === "ask" ? now.riddleTitle : now.title}` : `Page ${at + 1} of ${set.letters.length}` }), el("p", { className: "page-ask", lang: now.title ? set.lang : "en", textContent: now.question }));
      if (hinted) parts.push(el("p", { className: "page-hint", lang: now.title ? set.lang : "en", textContent: `💡 ${now.hint}` }));
    }
    if (set.kind !== "letters" && step !== "ask") {
      // A paragraph shows the sentence you're writing, so the paper stays on the screen, and all of it at the end.
      const part = now.parts && !done ? homes[bit] : -1;
      if (part >= 0) parts.push(el("p", { className: "page-number", textContent: `Sentence ${part + 1} of ${now.parts.length}` }));
      const words = el("p", { className: `page-words${now.parts && done ? " whole" : ""}`, lang: set.lang, translate: false }, el("span", { "aria-hidden": "true", textContent: `${now.picture} ` }));
      let rest = part >= 0 ? now.parts[part].text : now.letter;
      bits.forEach((b, i) => {
        if (part >= 0 && homes[i] !== part) return;
        const from = rest.indexOf(b);
        if (from > 0) words.append(rest.slice(0, from));
        rest = rest.slice(from + b.length);
        words.append(el("span", { className: step === "trace" && !done && i === bit && bits.length > 1 ? "now" : "", textContent: b }));
      });
      parts.push(words);
      const about = part >= 0 ? now.parts[part].about : now.about;
      if (about) parts.push(el("p", { className: "page-about", textContent: about }));
    }
    if (now.read && (step !== "trace" || done)) parts.push(el("p", { className: "page-about" }, el("a", { href: now.read, textContent: "📖 Read this story" })));
    page.replaceChildren(...parts);
    page.hidden = !parts.length;
    page.className = `trace-page${book ? " book" : now.parts ? " paras" : ""}`;
    const tracing = step === "trace";
    hintButton.hidden = !book || step !== "ask" || hinted;
    answer.hidden = !book || step !== "ask";
    alone.hidden = !book || !tracing || !done;
    show.hidden = !tracing || done;
    rub.hidden = tracing && done;
    peek.hidden = !tracing || done || !rules().memory;
    showHear();
    print.hidden = typeof root.print !== "function" || step === "ask";
    bar.hidden = !tracing;
    next.textContent = book || done ? "Next ▶" : "Skip ▶";
    settle();
  }

  // The paper doesn't scroll under a finger, so bring it into view with the words above it: just as far as needed.
  function settle() {
    const sideways = root.matchMedia("(min-width: 35rem) and (max-height: 28rem)").matches; // a phone on its side: the header scrolls away, and the paper is nearly as tall as the screen
    const header = document.querySelector(".site-header");
    const from = (header && !sideways ? header.getBoundingClientRect().bottom : 0) + 6;
    const to = root.innerHeight - (root.getComputedStyle(foot).position === "sticky" ? foot.offsetHeight : 0);
    const top = Math.min(...[pad, page].filter((n) => !n.hidden).map((n) => n.getBoundingClientRect().top)) - from; // the page is above the pad, or beside it
    const by = sideways ? top : Math.min(top, Math.max(0, pad.getBoundingClientRect().bottom - to));
    if (Math.abs(by) > 1) root.scrollBy(0, by);
  }
  // Letters of our own can arrive after that and make a title a line longer: settle again, but never under a moving finger.
  if (document.fonts && document.fonts.addEventListener) document.fonts.addEventListener("loadingdone", () => { if (!stroke) settle(); });

  function finish(got) {
    clearTimeout(soon);
    stroke = null;
    resting.clear();
    done = true;
    fill.style.width = "100%";
    hidden = false;
    stars[bit] = got;
    const order = guide.inOrder() ? " Right order, too! ✨" : "";
    if (bit < bits.length - 1) {
      root.GamesUI.celebrate({ small: true });
      draw();
      const more = bit + 1;
      line.textContent = homes[more] === homes[bit] ? `Lovely! Now the next bit: ${bits[more]}` : `A whole sentence! 🎉 Now the next one: ${bits[more]}`;
      soon = setTimeout(() => startBit(more), NEXT_BIT);
      return;
    }
    if (bits.length > 1) { // now all of it together
      const { letter, parts } = set.letters[at];
      shape = L.fitStrokes(parts ? L.linesOf(parts.map((p) => p.text), STROKES, SIGNS) : L.rowsOf(letter, STROKES, SIGNS), W, H, 50, 1.6);
      small = Math.max(parts ? 0.16 : 0.3, shape.scale / 3.2);
    }
    traced += 1;
    const best = Math.round(stars.reduce((n, s) => n + s, 0) / stars.length);
    const was = lit[set.key].size;
    lit[set.key].set(at, Math.max(best, lit[set.key].get(at) || 0));
    const now = lit[set.key].size;
    const all = now === set.letters.length && now > was;
    if (all || (now > was && now % PARTY_EVERY === 0)) root.GamesUI.celebrate();
    else root.GamesUI.celebrate({ small: true });
    draw();
    showTally();
    showPage();
    sayWhole();
    const says = set.letters[at].say;
    say(line, `${starsText(best)} ${says}${/[.!?。।！]( \S+)?$/.test(says) && set.kind !== "letters" || /[.!]$/.test(says) ? "" : "."}${order}${all ? " You lit the whole shelf! 🏆" : ""}`);
  }

  const point = (e) => {
    const box = pad.getBoundingClientRect();
    return [((e.clientX - box.left) / box.width) * W, ((e.clientY - box.top) / box.height) * H];
  };
  const progress = () => (rules().rails ? guide.full() : tracer.full() * L.PASS);
  const showProgress = () => { fill.style.width = `${Math.round(Math.min(0.95, progress()) * 100)}%`; };
  pad.addEventListener("pointerdown", (e) => {
    if (done || (stroke && stroke.length > 1)) return; // one finger traces at a time
    e.preventDefault();
    clearTimeout(soon);
    if (e.isTrusted) pad.setPointerCapture(e.pointerId); // keep drawing if the finger slips off the edge
    if (showing) {
      stopDemo();
      line.textContent = "Your turn! Start at the green dot. 🟢";
    }
    const p = point(e);
    resting.set(e.pointerId, p);
    if (!stroke) begin(e.pointerId, p);
  });
  function begin(id, p) {
    finger = id;
    stroke = [p];
    strokes.push(stroke);
    if (step !== "trace") return draw();
    if (!said) sayBit();
    said = true;
    if (rules().memory) hidden = true;
    lost = !guide.starts(p);
    hint = lost && !hidden;
    guide.add(p, p);
    draw();
  }
  pad.addEventListener("pointermove", (e) => {
    const p = point(e);
    const from = resting.get(e.pointerId);
    if (from && e.pointerId !== finger || from && !stroke) { // the other touch was a palm: this one is the finger
      if (Math.hypot(p[0] - from[0], p[1] - from[1]) < 4) return;
      if (stroke) strokes.pop();
      begin(e.pointerId, from);
    }
    if (!stroke || e.pointerId !== finger) return;
    // A slow tablet tells us only now and then, but remembers the places in between: without them, small loops are cut off.
    const between = e.getCoalescedEvents ? e.getCoalescedEvents().map(point) : [];
    const before = stroke.length;
    for (const q of between.length ? between : [p]) if (stroke) along(q);
    if (stroke && stroke.length > before) draw();
  });
  // The finger goes on to p.
  function along(p) {
    const last = stroke[stroke.length - 1];
    if (Math.hypot(p[0] - last[0], p[1] - last[1]) < 4) return;
    resting.clear();
    stroke.push(p);
    if (step !== "trace") return;
    tracer.add(last, p);
    guide.add(last, p);
    showProgress();
    if (rules().rails && guide.inOrder()) finish(3);
  }
  for (const end of ["pointerup", "pointercancel"]) {
    pad.addEventListener(end, (e) => {
      resting.delete(e.pointerId);
      if (!stroke || e.pointerId !== finger) return;
      const [p] = stroke;
      const tap = stroke.length === 1;
      stroke = null;
      if (tap && resting.size) { // it never moved, and another touch is still down: a palm
        strokes.pop();
        return draw();
      }
      if (step !== "trace") return;
      if (tap) tracer.add(p, p);
      hint = false;
      guide.lift();
      if (rules().rails) liftOnRails();
      else liftFree();
      if (!done) draw();
    });
  }
  // Most of it is there: light it up soon, but let the child add the last bit first.
  const lightSoon = (got) => { soon = setTimeout(() => finish(got), PAUSE); };
  function liftOnRails() {
    if (guide.inOrder()) return finish(3);
    showProgress();
    if (guide.full() >= L.PASS) lightSoon(3);
    line.textContent = lost ? "Put your finger on the green dot. 🟢" : guide.full() >= L.PASS ? "Nearly there! 🌟" : "Lovely! Now the next green dot. 🟢";
  }
  function liftFree() {
    const look = tracer.look();
    if (look.done && !look.missing) return finish(look.stars);
    showProgress();
    if (look.done) lightSoon(look.stars);
    if (look.done) line.textContent = "So close! Can you spot the last little bit? 🔍";
    else if (lost && !hidden) line.textContent = "That works too! The green dot shows where many people start. 🟢";
    else line.textContent = look.full > 0.6 ? "Nearly there! Fill in the rest. 🌟" : "Lovely! Keep going. ✍️";
  }

  function mark(buttons, chosen) {
    for (const b of buttons) {
      const on = b.dataset.name === chosen; // not its words: a browser may have translated them
      b.className = `btn small${on ? "" : " ghost"}`;
      b.setAttribute("aria-pressed", String(on));
    }
  }
  function pickLevel(name) {
    level = name;
    mark(levelButtons, name);
    // Half way through a sentence or a paragraph, the words already written stay written.
    const now = done ? bit + 1 : bit;
    if (now > 0 && now < bits.length) startBit(now);
    else start(at);
  }
  // The same language again, if there is one, when you go from letters to words to the book.
  function pickKind(kind) {
    const lang = set.lang;
    pickSet(SETS.find((s) => s.kind === kind && s.lang === lang) || SETS.find((s) => s.kind === kind)); // stories are in fewer languages
  }
  function pickSet(s, first = 0) {
    set = s;
    const book = isBook();
    mark(kindButtons, L.KINDS.find(([kind]) => kind === s.kind)[1]);
    const setButtons = SETS.filter((o) => o.kind === s.kind).map((o) => {
      const b = button(o.label, () => pickSet(o));
      b.lang = o.lang;
      return b;
    });
    setRow.replaceChildren(...setButtons);
    mark(setButtons, s.label);
    levelRow.hidden = book;
    shelf.lang = s.lang;
    shelf.className = `trace-shelf${{ letters: "", words: " words", lines: " lines", paras: " lines", book: "", tales: "" }[s.kind]}`;
    shelf.setAttribute("aria-label", { letters: "Pick a letter", words: "Pick a word", lines: "Pick a sentence", paras: "Pick a paragraph", book: "Pick a page", tales: "Pick a story" }[s.kind]);
    shelf.replaceChildren(...s.letters.map((r, i) => button(s.kind === "tales" ? r.picture : book ? String(i + 1) : r.picture ? `${r.picture} ${r.name || r.letter}` : r.letter, () => start(i), "trace-tile")));
    const books = [...new Set(s.letters.map((r) => r.shelf))].filter(Boolean);
    bookRow.replaceChildren(...books.map((name) => button(name, () => start(s.letters.findIndex((r) => r.shelf === name)))));
    bookRow.lang = s.kind === "tales" ? s.lang : "en";
    bookRow.setAttribute("aria-label", s.kind === "tales" ? "Pick a book" : "Pick a shelf");
    bookRow.hidden = !books.length;
    start(first);
  }

  stage.replaceChildren(
    el("div", { className: "row-buttons trace-kinds", role: "group", "aria-label": "What to write" }, ...kindButtons),
    setRow, page, pad, bar, foot, levelRow, tally, bookRow, shelf, quiet, sheet);
  mark(levelButtons, level);
  // trace/#ta opens on Tamil, #ta-book on its book, #ta-words/numbers on that shelf, and #ta-tales/blue-jackal on that story's page.
  const places = SETS.flatMap((s) => [[s, 0, s.key], ...s.letters.map((r, i) => [s, i, r.key])]);
  const linked = places.find(([, , key]) => `#${key}` === root.location.hash);
  const [openSet, openAt] = linked || [set, 0];
  pickSet(openSet, openAt);
  // Read-only hooks for the browser tests.
  root.TraceGame = { dots: () => dots.map((d) => d.slice()), size: [W, H], at: () => at, set: () => set.key, lit: () => [...lit[set.key].keys()], traced: () => traced, hidden: () => hidden, strokes: () => shape.strokes.map((s) => s.map((p) => p.slice())), stroke: () => guide.stroke(), full: () => progress(), showing: () => showing !== 0, step: () => step, bits: () => bits.slice(), bit: () => bit, done: () => done, ink: () => strokes.length };
})(typeof window !== "undefined" ? window : undefined);
