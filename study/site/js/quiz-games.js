// Game cards for Maths, Science and the language lessons: a few rounds of "look, then tap the answer",
// one "tap the steps in order", and a card for tracing letters with a finger. A wrong tap says what that answer would be right for, or how to begin, and lets you try again. The words and things
// come from content/data/ (root.AmuseData). Builds the DOM with createElement/textContent only.
(function (root) {
  "use strict";
  const Q = root.QuizLogic;
  const data = root.AmuseData || {};
  const noop = () => {};

  function el(tag, props, ...children) {
    const node = document.createElement(tag);
    for (const [k, v] of Object.entries(props || {})) {
      if (k.startsWith("aria-") || k.startsWith("data-") || k === "role") node.setAttribute(k, v);
      else node[k] = v;
    }
    node.append(...children);
    return node;
  }

  // Move the page only as far as it takes to see this (chat.js keeps it clear of the header and the replies).
  const calm = root.matchMedia && root.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const reveal = (node) => node.scrollIntoView({ block: "nearest", behavior: calm ? "auto" : "smooth" });

  function say(line, text) {
    line.textContent = text;
    line.classList.remove("pop");
    void line.offsetWidth; // restart the animation
    line.classList.add("pop");
    reveal(line);
  }

  const SVG = "http://www.w3.org/2000/svg";
  function svg(tag, attrs, ...children) {
    const node = document.createElementNS(SVG, tag);
    for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v);
    node.append(...children);
    return node;
  }
  // A point on a circle of radius r around (cx, cy); 0 degrees is straight up, going clockwise.
  const around = (cx, cy, r, deg) => {
    const a = ((deg - 90) * Math.PI) / 180;
    return [(cx + r * Math.cos(a)).toFixed(1), (cy + r * Math.sin(a)).toFixed(1)];
  };

  function clockFace([h, m]) {
    const face = svg("svg", { viewBox: "0 0 200 200", class: "quiz-svg", role: "img", "aria-label": Q.hands([h, m]) });
    face.append(svg("circle", { cx: 100, cy: 100, r: 94, class: "clock-face" }));
    for (let i = 1; i <= 12; i++) {
      const [x, y] = around(100, 100, 76, i * 30);
      face.append(svg("text", { x, y, class: "clock-num" }, String(i)));
    }
    const hand = (cls, r, deg) => {
      const [x2, y2] = around(100, 100, r, deg);
      face.append(svg("line", { x1: 100, y1: 100, x2, y2, class: cls }));
    };
    hand("clock-hour", 38, (h % 12) * 30 + m / 2);
    hand("clock-minute", 62, m * 6);
    face.append(svg("circle", { cx: 100, cy: 100, r: 6, class: "clock-pin" }));
    return face;
  }

  function flatShape({ name, sides, turn }) {
    const box = svg("svg", { viewBox: "0 0 200 200", class: "quiz-svg", role: "img", "aria-label": sides ? `A shape with ${sides} straight sides${sides === 4 ? (name === "Square" ? ", all the same length" : ", two long and two short") : ""}` : "A perfectly round shape" });
    if (!sides) box.append(svg("circle", { cx: 100, cy: 100, r: 75, class: "quiz-shape" }));
    else if (name === "Rectangle") box.append(svg("rect", { x: 20, y: 62, width: 160, height: 76, class: "quiz-shape", transform: `rotate(${turn} 100 100)` }));
    else box.append(svg("polygon", { class: "quiz-shape", points: Array.from({ length: sides }, (_, i) => around(100, 100, 85, turn + (i * 360) / sides).join()).join(" ") }));
    return box;
  }

  function barChart(bars, of = "visits") {
    const chart = svg("svg", { viewBox: "0 0 300 210", class: "quiz-svg quiz-chart", role: "img", "aria-label": `A bar chart of ${of}: ${bars.map((b) => `${b.name} ${b.n}`).join(", ")}` });
    const y = (n) => 175 - n * 20;
    for (let n = 0; n <= 8; n++) {
      chart.append(svg("line", { x1: 28, x2: 295, y1: y(n), y2: y(n), class: "chart-line" }), svg("text", { x: 14, y: y(n), class: "chart-num" }, String(n)));
    }
    bars.forEach((b, i) => {
      const x = 42 + i * 65;
      chart.append(svg("rect", { x, y: y(b.n), width: 42, height: b.n * 20, rx: 4, class: `chart-bar bar-${i}` }), svg("text", { x: x + 21, y: 195, class: "chart-who" }, b.emoji));
    });
    return chart;
  }

  // Crates of 100 (a 10 by 10 grid), packets of 10 (a strip) and loose ones, drawn to scale.
  function crates([h, t, o]) {
    const group = (n, cls) => el("div", { className: "quiz-blocks-row" }, ...Array.from({ length: n }, () => el("i", { className: cls })));
    return el("div", { className: "quiz-blocks", role: "img", "aria-label": `${h} crates of 100, ${t} packets of 10 and ${o} loose` },
      ...[[h, "hundred"], [t, "ten"], [o, "one"]].filter(([n]) => n).map(([n, cls]) => group(n, cls)));
  }

  // A tiled floor, w tiles across and h down.
  function tiledFloor([w, h]) {
    const box = svg("svg", { viewBox: `-3 -3 ${w * 40 + 6} ${h * 40 + 6}`, class: "quiz-svg", role: "img", "aria-label": `A floor ${w} tiles across and ${h} tiles down` });
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) box.append(svg("rect", { x: x * 40, y: y * 40, width: 40, height: 40, class: `floor-tile tile-${(x + y) % 2}` }));
    box.append(svg("rect", { x: 0, y: 0, width: w * 40, height: h * 40, class: "floor-edge" }));
    return box;
  }

  // Two pieces of a turn: the one we know (coloured, with its size) and the one we don't.
  function turnPieces([known, all]) {
    const box = svg("svg", { viewBox: all === 180 ? "0 0 200 112" : "0 0 200 200", class: "quiz-svg", role: "img", "aria-label": `A turn of ${all} degrees in two pieces. One piece is ${known} degrees.` });
    const piece = (from, to, cls) => {
      const [x1, y1] = around(100, 100, 88, from);
      const [x2, y2] = around(100, 100, 88, to);
      return svg("path", { d: `M100 100L${x1} ${y1}A88 88 0 ${to - from > 180 ? 1 : 0} 1 ${x2} ${y2}Z`, class: cls });
    };
    const start = all === 180 ? 270 : 0;
    const label = (deg, text) => {
      const [x, y] = around(100, 100, 56, start + deg);
      return svg("text", { x, y, class: "angle-num" }, text);
    };
    box.append(piece(start, start + known, "angle-known"), piece(start + known, start + all, "angle-rest"), label(known / 2, `${known}°`), label((known + all) / 2, "?"));
    return box;
  }

  // Whatever there is to look at in a round.
  function picture(round) {
    if (round.tray) {
      const [rows, cols] = round.tray;
      const tray = el("div", { className: "quiz-tray", role: "img", "aria-label": `${rows} rows of ${cols} idlis` });
      for (let r = 0; r < rows; r++) tray.append(el("div", null, ...Array.from({ length: cols }, () => el("i"))));
      return tray;
    }
    if (round.pie) {
      const [k, n] = round.pie;
      const pie = el("div", { className: "quiz-pie", role: "img", "aria-label": `A dosa cut into ${n} equal slices, ${k} with chutney` });
      const turn = 360 / n;
      const stops = Array.from({ length: n }, (_, i) =>
        `${i < k ? "#2f9e44" : "#f4c66d"} ${i * turn}deg ${(i + 1) * turn - 3}deg, #7a4a10 ${(i + 1) * turn - 3}deg ${(i + 1) * turn}deg`);
      pie.style.background = `conic-gradient(${stops.join(", ")})`;
      return pie;
    }
    if (round.blocks) return crates(round.blocks);
    if (round.clock) return clockFace(round.clock);
    if (round.week !== undefined) { // the days, with today lit
      return el("div", { className: "quiz-week", role: "img", "aria-label": `The week, with ${Q.DAYS[round.week]} marked` },
        ...Q.DAYS.map((d, i) => el("span", { textContent: d.slice(0, 3), className: i === round.week ? "on" : "" })));
    }
    if (round.shape) return flatShape(round.shape);
    if (round.floor) return tiledFloor(round.floor);
    if (round.angle) return turnPieces(round.angle);
    if (round.chart) return barChart(round.chart, round.of);
    if (round.big) return el("p", { className: `quiz-big${round.big.small ? " quiz-pile" : ""}`, role: "img", "aria-label": round.big.label, textContent: round.big.text });
    if (round.trail) return el("p", { className: "quiz-big", textContent: `${round.trail.join("  →  ")}  →  ❓` });
    if (round.word) {
      return el("p", { className: `quiz-big${Q.isLong(round.word.text) ? " quiz-long" : ""}` }, el("span", { textContent: round.word.text, lang: round.word.lang, translate: false }), ...(round.word.sound ? [el("small", { textContent: round.word.sound })] : []), sayButton(round));
    }
    return el("p", { className: "quiz-big quiz-emoji", textContent: round.emoji, "aria-hidden": "true" });
  }

  // The language lessons can say their words (say-it.js); Maths and Science have no voice.
  const V = root.IdlySay || { say: noop, button: () => null };
  // 🔊 for what the question already tells: a word, or the sound to look for. Not when the sound is the question.
  function sayButton(round) {
    if (round.optionLang && round.word.lang === "en") return V.button(round.options[round.answer]);
    return round.word.sound ? V.button(round.word.text) : null;
  }

  function quiz(title, hint, make, cheer) {
    const game = (opts) => {
      const solved = (opts && opts.solved) || noop;
      const rand = (opts && opts.rand) || Math.random;
      let rounds = [];
      let at = 0;
      const count = el("span", { className: "quiz-count" });
      const tip = el("span");
      const ask = el("p", { className: "quiz-ask" });
      const look = el("div");
      const choices = el("div", { className: "choices quiz-choices" });
      const line = el("p", { className: "bot-line", "aria-live": "polite" });
      const next = el("button", { type: "button", className: "btn small", hidden: true });
      const card = el("div", { className: "widget quiz" }, el("h3", { textContent: title }), el("p", { className: "hint" }, count, tip), look, ask, choices, line, next);

      function show() {
        const round = rounds[at];
        card.round = round; // read-only hook for the browser tests
        count.textContent = `${at + 1} of ${rounds.length}`;
        tip.textContent = ` · ${round.hint || hint}`;
        ask.textContent = round.ask;
        look.replaceChildren(picture(round));
        line.textContent = "Tap your answer.";
        next.hidden = true;
        choices.replaceChildren(...round.options.map((text, i) => {
          const b = el("button", { type: "button", textContent: text });
          if (round.optionLang) {
            b.lang = round.optionLang;
            b.translate = false; // the word to learn, not one to change
          }
          b.addEventListener("click", () => {
            if (round.optionLang) V.say(text); // whatever you tap, you hear
            else if (i === round.answer && round.word) V.say(round.word.text);
            if (i !== round.answer) {
              b.disabled = true;
              say(line, `Not quite. ${round.tips[i]} 🔍`);
              return;
            }
            for (const other of choices.children) other.disabled = true;
            b.className = "right";
            const last = at === rounds.length - 1;
            say(line, `Yes! ✅ ${round.why}${last ? ` ${cheer}` : ""}`);
            next.textContent = last ? "🔀 Play again" : "Next ▶";
            next.hidden = false;
            reveal(next);
            if (last) solved();
          });
          return b;
        }));
      }
      function begin() {
        rounds = make(rand);
        at = 0;
        show();
      }
      next.addEventListener("click", () => {
        at++;
        if (at < rounds.length) show();
        else begin();
        reveal(count);
      });
      begin();
      return card;
    };
    return Object.assign(game, { hint, make }); // for the mixed bag
  }

  // 🎲 A few questions from many chapters at once, for a child who comes back. It asks the lesson itself which game each
  // chapter has, so a new chapter joins by itself; "tap the steps in order" games have no single question to lend.
  // `newest` is where the level starts: every chapter from there on is in, then others from before it.
  const MIX = 8;
  function mixedBag(newest, last) {
    const make = (rand) => {
      const { CHAPTERS, FLOW } = root.IdlyFlow;
      const gameOf = (ch) => ch.solved.map((s) => FLOW[s.split(":")[0]].say.find((item) => item && item.widget)).filter(Boolean).map((item) => games[item.widget])[0];
      const all = CHAPTERS.filter((ch) => ch.n <= last && gameOf(ch) && gameOf(ch).make);
      const order = [...Q.shuffle(all.filter((ch) => ch.n >= newest), rand), ...Q.shuffle(all.filter((ch) => ch.n < newest), rand)];
      const dealt = order.map((ch) => Q.shuffle(gameOf(ch).make(rand), rand).map((round) => ({ ...round, chapter: ch.n, hint: `Chapter ${ch.n}: ${gameOf(ch).hint}` })));
      const bag = [];
      for (let turn = 0; bag.length < MIX && dealt.some((d) => d[turn]); turn++) bag.push(...dealt.map((d) => d[turn]).filter(Boolean));
      return Q.shuffle(bag.slice(0, MIX), rand);
    };
    return quiz("Mixed bag 🎲", "", make, "You remembered so much! 🎉");
  }

  // Maths 18: a lunch box to open. Turn three rings, pull, and the clues say which ways are worth a try.
  function lockBox(opts) {
    const rand = (opts && opts.rand) || Math.random;
    const WAYS = 6;
    const pic = (n) => Q.RINGS[n][0];
    let code, set, tried, isOpen;
    const face = el("div", { className: "lock-face", "aria-hidden": "true" });
    const clue = el("p", { className: "hint" });
    const rings = [0, 1, 2].map((i) => {
      const b = el("button", { type: "button", className: "lock-ring" });
      b.addEventListener("click", () => {
        if (isOpen) return say(line, "It's open already! 🍋 Take another box?");
        set[i] = (set[i] + 1) % Q.RINGS.length;
        draw();
      });
      return b;
    });
    const pull = el("button", { type: "button", className: "btn small" });
    const list = el("p", { className: "lock-tried" });
    const line = el("p", { className: "bot-line", "aria-live": "polite" });
    const card = el("div", { className: "widget quiz lock" }, el("h3", { textContent: "Dosai's lunch box 🔐" }), clue, face, el("div", { className: "lock-rings", role: "group", "aria-label": "The three rings" }, ...rings), pull, list, line);

    function draw() {
      rings.forEach((b, i) => {
        b.textContent = pic(set[i]);
        b.setAttribute("aria-label", `Ring ${i + 1}: ${Q.RINGS[set[i]][1]}`);
      });
      face.textContent = isOpen ? "🔓🍚🍋" : "🔒";
      card.classList.toggle("won", isOpen);
      pull.textContent = isOpen ? "🔐 Another box" : "Pull! 💪";
      list.textContent = tried.length ? `Tried: ${tried.map((t) => t.map(pic).join("")).join("  ·  ")}` : "";
    }
    function begin(first) {
      code = Q.lockCode(first ? null : rand);
      card.code = code; // read-only hook for the browser tests
      set = [code[0], code[0], code[0]];
      tried = [];
      isOpen = false;
      clue.textContent = `Dosai remembers two things: it begins with ${pic(code[0])}, and all three are different.`;
      line.textContent = first ? "Turn the rings, then pull!" : "A new box, a new code. Six ways again!";
      draw();
    }
    pull.addEventListener("click", () => {
      if (isOpen) return begin(false);
      const told = Q.tryLock(code, set, tried);
      if (told === "no") tried.push([...set]);
      isOpen = told === "yes";
      draw();
      const left = WAYS - tried.length;
      const n = tried.length + 1;
      say(line, {
        yes: n === 1 ? "Click! First try! What luck! 🎉" : `Click! Open, on try number ${n}! 🎉`,
        no: left === 1 ? "No. But now there's only one way left! 🔍" : `No. Good, that's one way fewer: ${left} left.`,
        again: "You've tried that one. Look at your list! 📝",
        start: `Save your muscles! Dosai is sure it begins with ${pic(code[0])}.`,
        twice: "Two are the same. Dosai says all three are different!",
      }[told]);
    });
    begin(true);
    return card;
  }

  // Tap the steps in the right order. Rows: { set, emoji, step }, already in order in the table.
  // `second` = { set, title, cheer, label }: another one to put in order, so playing again isn't the same game. They take turns.
  function inOrder(title, hint, set, cheer, words = { first: "What happens first?", early: "Not yet! Something else has to happen before that. 🔍", next: "Yes! ✅ And then?" }, second = null) {
    return (opts) => {
      const solved = (opts && opts.solved) || noop;
      const rand = (opts && opts.rand) || Math.random;
      const rounds = [{ set, title, cheer }, ...(second ? [second] : [])];
      let round = -1;
      let steps = [];
      const done = el("ol", { className: "recipe-done", "aria-label": "Steps so far" });
      const pile = el("div", { className: "choices quiz-choices" });
      const line = el("p", { className: "bot-line", "aria-live": "polite" });
      const again = el("button", { type: "button", className: "btn small", textContent: "🔀 Play again" });
      const card = el("div", { className: "widget quiz" }, el("h3", { textContent: title }), el("p", { className: "hint", textContent: hint }), done, pile, line, again);

      function begin() {
        let at = 0;
        let misses = 0;
        round = (round + 1) % rounds.length;
        const now = rounds[round];
        const after = rounds[round + 1];
        steps = data["science-steps"].filter((r) => r.set === now.set).map((r) => `${r.emoji} ${r.step}`);
        card.steps = steps; // read-only hook for the browser tests
        card.querySelector("h3").textContent = now.title;
        again.textContent = after ? after.label : "🔀 Play again";
        done.replaceChildren();
        again.hidden = true;
        line.textContent = words.first;
        pile.replaceChildren(...Q.shuffle(steps, rand).map((text) => {
          const b = el("button", { type: "button", textContent: text });
          b.addEventListener("click", () => {
            if (text !== steps[at]) {
              misses++; // nobody gets stuck: after two misses in a row, the right one glows
              if (misses < 2) return say(line, words.early);
              [...pile.children].find((x) => x.textContent === steps[at]).classList.add("glow");
              return say(line, `${words.early} Psst: one of them is glowing. ✨`);
            }
            misses = 0;
            at++;
            b.remove();
            done.append(el("li", { textContent: text }));
            if (at < steps.length) return say(line, words.next);
            say(line, now.cheer);
            again.hidden = false;
            reveal(again);
            solved();
          });
          return b;
        }));
      }
      again.addEventListener("click", begin);
      begin();
      return card;
    };
  }

  // Trace the letters: a pale letter to draw over with a finger or mouse. Nobody marks it; the line lives only
  // on the page and goes when you rub it out or move on.
  function tracing(lang, set) {
    return () => {
      const letters = data["language-letters"].filter((r) => r.lang === lang && r.set === set);
      let at = 0;
      const lines = new Map(); // a line for each finger that is down: a resting palm stops nobody
      const count = el("p", { className: "quiz-count" });
      const guide = svg("text", { x: 150, y: 130, class: "trace-guide", lang });
      const ink = svg("g", { class: "trace-ink" });
      const pad = svg("svg", { viewBox: "0 0 300 200", class: "trace-pad", role: "img" });
      pad.append(guide, ink);
      const sound = el("p", { className: "quiz-ask trace-sound", "aria-live": "polite" });
      const button = (text, go) => {
        const b = el("button", { type: "button", className: "btn small", textContent: text });
        b.addEventListener("click", go);
        return b;
      };
      const hear = () => { if (letters[at].sound !== "silent") V.say(letters[at].letter); };
      const back = button("◀ Back", () => { show(at - 1); hear(); });
      const next = button("Next letter ▶", () => { show((at + 1) % letters.length); hear(); });

      function show(i) {
        at = i;
        lines.clear();
        const r = letters[at];
        ink.replaceChildren();
        guide.textContent = r.letter;
        pad.setAttribute("aria-label", `The letter ${r.letter}, to trace`);
        count.textContent = `${at + 1} of ${letters.length}`;
        sound.textContent = r.sound === "silent" ? `${r.letter} is silent` : `${r.letter} says “${r.sound}”`;
        const say = r.sound === "silent" ? null : V.button(r.letter);
        if (say) sound.append(" ", say);
        back.disabled = at === 0;
        next.textContent = at === letters.length - 1 ? "🔀 Start again" : "Next letter ▶";
      }
      const point = (e) => {
        const box = pad.getBoundingClientRect();
        return `${(((e.clientX - box.left) / box.width) * 300).toFixed(1)},${(((e.clientY - box.top) / box.height) * 200).toFixed(1)}`;
      };
      pad.addEventListener("pointerdown", (e) => {
        e.preventDefault();
        if (e.isTrusted) pad.setPointerCapture(e.pointerId); // keep drawing if the finger slips off the edge
        const p = point(e);
        const line = svg("polyline", { points: `${p} ${p}` }); // twice, so a tap makes a dot
        lines.set(e.pointerId, line);
        ink.append(line);
      });
      pad.addEventListener("pointermove", (e) => {
        const line = lines.get(e.pointerId);
        if (line) line.setAttribute("points", `${line.getAttribute("points")} ${point(e)}`);
      });
      for (const end of ["pointerup", "pointercancel"]) pad.addEventListener(end, (e) => {
        lines.delete(e.pointerId);
        if (ink.children.length === 1) hear(); // the first line of a letter
      });
      show(0);
      return el("div", { className: "widget quiz trace" }, el("h3", { textContent: "Trace the letters ✍️" }),
        el("p", { className: "hint", textContent: "Draw over the pale letter. Wobbly is fine!" }), count, pad, sound,
        el("div", { className: "trace-buttons" }, back, button("🧽 Rub out", () => ink.replaceChildren()), next), pencilLink(lang));
    };
  }

  // Magic pencil, in the Games corner, teaches each letter stroke by stroke. It opens on this lesson's alphabet.
  const PENCIL = { ta: "../../games/trace/#ta", hi: "../../games/trace/#hi", sa: "../../games/trace/#sa", es: "../../games/trace/#es", de: "../../games/trace/#de", fr: "../../games/trace/#fr", zh: "../../games/trace/#zh" };
  const pencilLink = (lang) => el("p", { className: "pencil-link" }, el("a", { href: PENCIL[lang], textContent: "✨ Magic pencil: follow the arrows" }));
  // It also has a shelf with each word chapter's own words (games/content/data/trace-sets.md; tests/links.test.js checks both agree).
  const WRITE = { hello: "-words/hello", numbers: "-words/numbers", animals: "-words/animals", family: "-words/family", colours: "-words/colours", questions: "-words/questions", joining: "-words/joining", talk: "-lines/talk", actions: "-lines/actions", time: "-lines/time", story: "-lines/story", poem: "-words/poem", body: "-words/body" };
  const writeLink = (lang, set) => el("p", { className: "pencil-link" }, el("a", { href: PENCIL[lang] + WRITE[set], textContent: `✍️ Now write ${set === "numbers" ? "the numbers" : set === "story" ? "the whole story" : WRITE[set].startsWith("-lines") ? "these sentences" : "these words"}` }));
  const pencilCard = (lang) => () => el("div", { className: "widget quiz" }, el("h3", { textContent: "Magic pencil ✍️" }),
    el("p", { className: "hint", textContent: "Every letter lights up when you write it. Wobbly is fine!" }), pencilLink(lang));

  // Two Maths games lead to Join the dots, in Art: the same counting in twos, fives and tens, with a surprise at the end.
  // The link waits until the game is won, so nobody is called away in the middle.
  const DOTS = "../../art/dots/";
  const withDots = (game, text) => Object.assign((opts) => {
    const link = el("p", { className: "pencil-link", hidden: true }, el("a", { href: DOTS, textContent: `🔢 Join the dots: ${text}` }));
    const solved = (opts && opts.solved) || noop;
    const card = game({ ...opts, solved: () => { link.hidden = false; reveal(link); solved(); } });
    card.append(link);
    return card;
  }, { hint: game.hint, make: game.make });

  const things = (set, ask) => (rand) => Q.groups(data["science-things"], set, ask, rand);
  const words = (lang, set) => (rand) => Q.words(data["language-words"], lang, set, rand);
  const wordQuiz = (lang, set, title) => quiz(title, `Read the ${Q.SENTENCES.includes(set) ? "sentence" : "word"}, then tap what it means.`, words(lang, set), "You know them all! 🎉");

  const wordGame = (lang, set, title) => {
    const game = wordQuiz(lang, set, title);
    return Object.assign((opts) => {
      const card = game(opts);
      if (set in WRITE) card.append(writeLink(lang, set));
      return card;
    }, { hint: game.hint, make: game.make });
  };

  const games = {
    mixEasy: mixedBag(1, 9),
    mixMiddle: mixedBag(10, 12),
    mixHigh: mixedBag(13, 99),
    trayGame: withDots(quiz("Count the trays 🍽️", "Don't count one by one. Use the rows!", (rand) => Q.trays(rand), "Super counting! 🎉"), "2 4 6"),
    sliceGame: quiz("Chutney slices 🥞", "Count the slices, then the green ones.", (rand) => Q.slices(rand), "Fair and square! 🎉"),
    trailGame: quiz("The number trail 👣", "Find the jump between the numbers.", (rand) => Q.trails(rand), "You cracked the trail! 🎉"),
    stateGame: quiz("Solid, liquid or gas? 🧊", "Does it keep its shape, pour, or float about?", things("state", "what is it?"), "Super sorting! 🎉"),
    sinkGame: quiz("Sink or float? 🛁", "Guess first. That's what scientists do!", things("sink", "what will it do in water?"), "Splash! Super science! 🎉"),
    seedGame: inOrder("Wake the seed 🌱", "Tap the steps in the right order.", "seed", "From a seed to a plant, and back to new seeds! 🎉"),
    placeGame: quiz("Count the crates 📦", "Big crate = 100, long packet = 10, small one = 1.", (rand) => Q.places(rand), "You can count anything! 🎉"),
    shareGame: quiz("Fair shares 🍬", "Deal them out evenly. Some may be left over.", (rand) => Q.shares(rand), "Everybody's happy! 🎉"),
    changeGame: quiz("The snack shop 🛍️", "Count up from the price to the note.", (rand) => Q.changes(rand), "Ting! Best shopkeeper ever! 🎉"),
    clockGame: quiz("What's the time? 🕰️", "Short hand for the hour, long hand for the minutes.", (rand) => Q.clocks(rand), "Right on time! 🎉"),
    shapeGame: quiz("Shape detective 📐", "Count the sides. Tilting doesn't change a shape!", (rand) => Q.shapes(rand), "You're in great shape! 🎉"),
    chartGame: withDots(quiz("Who came to the window? 📊", "Look at the top of each bar, then across to the number.", (rand) => Q.charts(rand), "That's proof! 🎉"), "5 10 15"),
    percentGame: quiz("Sale day 🏷️", "10%: share by 10. 50%: halve it. 25%: halve it twice.", (rand) => Q.percents(rand), "Bargain hunter! 🎉"),
    areaGame: quiz("The dance floor 🕺", "Tiles inside, or steps around the edge? Read carefully!", (rand) => Q.areas(rand), "Let's dance! 🎉"),
    tempGame: quiz("Take the lift 🌡️", "Colder goes down, warmer goes up. Mind the zero!", (rand) => Q.temps(rand), "Cool work! 🎉"),
    boxGame: quiz("What's in the box? 🎁", "Do the same thing to both sides.", (rand) => Q.boxes(rand), "Case closed, box still shut! 🎉"),
    angleGame: quiz("The missing turn 🧭", "Corner 90°, straight line 180°, all the way round 360°.", (rand) => Q.angles(rand), "You turned out brilliant! 🎉"),
    chanceGame: quiz("The lucky jar 🏺", "Count the ones you want, then count them all.", (rand) => Q.chances(rand), "What are the chances? You did it! 🎉"),
    magnetGame: quiz("Magnet test 🧲", "Guess first. Not every metal sticks!", things("magnet", "what will a magnet do?"), "Click! You've got it! 🎉"),
    lightGame: quiz("Light test 💡", "How much light gets through?", things("light", "how much light gets through?"), "Bright thinking! 🎉"),
    soundGame: quiz("High or low? 🎵", "Fast shaking is high. Slow shaking is low.", things("sound", "high or low?"), "What sharp ears! 🎉"),
    bodyGame: quiz("Who does this job? 🧍", "Which part of you is it?", things("body", "which part?"), "You know yourself inside out! 🎉"),
    rainGame: inOrder("The puddle's trip 🌦️", "Tap the steps in the right order. Start with the puddle.", "rain", "Up, down, and round again: the water cycle! 🎉"),
    planetGame: inOrder("Fly past the planets 🪐", "Tap them in order, starting nearest the Sun.", "planets", "All eight! What a trip! 🎉",
      { first: "Which planet is nearest the Sun?", early: "Not yet! Another planet comes before that one. 🔭", next: "Yes! ✅ And the next one out?" }),
    changeBackGame: quiz("Can it go back? 🔁", "Could you get the old thing back again?", things("change", "can it go back?"), "No going back: you're a scientist now! 🎉"),
    wireGame: quiz("Mend the torch 🔦", "Metals let electricity through. Most other things stop it.", things("wire", "what does the torch do?"), "Let there be light! 🎉"),
    chainGame: inOrder("Who eats what? 🔗", "Tap the links in order. Each one needs the one before.", "chain", "Every link counts! 🎉",
      { first: "Where does it all begin?", early: "Not yet! What does that one need first? 🔍", next: "Yes! ✅ And who comes next?" },
      { set: "seachain", title: "Who eats what, in the sea? 🌊", cheer: "From the Sun to a dolphin! 🎉", label: "🌊 Now in the sea" }),
    bendGame: quiz("Bounce or bend? 💡", "Off something shiny, it bounces. Through something clear, it bends.", things("bend", "what does the light do?"), "Brilliant! 🎉"),
    atomGame: quiz("How many kinds? ⚛️", "One kind of atom is an element.", things("atoms", "how many kinds of atom?"), "Small atoms, big brain! 🎉"),
    averageGame: quiz("Level the bags 🛍️", "Put them all together, then share them out fairly.", (rand) => Q.averages(rand), "On average, you're brilliant! 🎉"),
    dayGame: quiz("Which day is it? 📅", "Take out the whole weeks, then walk on.", (rand) => Q.days(rand), "You could run a calendar! 🎉"),
    lockBox,
    waysGame: quiz("How many ways? 🔐", "Don't add the choices: multiply them!", (rand) => Q.ways(rand), "Click! You opened them all! 🎉"),
    testGame: inOrder("A fair test 🧪", "Tap the steps in order, like a scientist.", "test", "Now you can test anything! 🎉"),
    machineGame: quiz("Which machine is it? ⚙️", "A lever turns on one point. A ramp is a slope. A wheel rolls.", things("machine", "which simple machine?"), "What a clever machine you are! 🎉"),
    tinyGame: quiz("Helpers or trouble? 🔍", "They're all too small to see. What do they do?", things("tiny", "helpers or trouble?"), "Now go and wash those clever hands! 🎉"),
    lifeGame: inOrder("Munch grows up 🦋", "Tap the steps in order, from the egg on.", "life", "Up, up and away! 🎉",
      { first: "How does it all begin?", early: "Not yet! Something else happens before that. 🔍", next: "Yes! ✅ And then?" },
      { set: "froglife", title: "A frog grows up 🐸", cheer: "Ribbit! A tadpole no more! 🎉", label: "🐸 Now a frog" }),
  };
  const letterGame = (lang, set, title) =>
    quiz(title, `Look closely at the ${lang === "zh" ? "picture" : "letter"}, then tap.`, (rand) => Q.letters(data["language-letters"], lang, set, rand), "Letter star! 🌟");
  for (const lang of ["ta", "hi", "sa", "es", "de", "fr", "zh"]) {
    games[`${lang}Pencil`] = pencilCard(lang);
    games[`${lang}Write`] = tracing(lang, "vowels");
    games[`${lang}Write2`] = tracing(lang, "consonants");
    games[`${lang}Vowels`] = letterGame(lang, "vowels", lang === "zh" ? "First pictures 🖼️" : "First letters 🔤");
    games[`${lang}Consonants`] = letterGame(lang, "consonants", lang === "zh" ? "Picture detective 🕵️" : "Letter detective 🕵️");
    games[`${lang}Joins`] = quiz("Find the sound 👂", "Say the sound out loud, then find its letter.", (rand) => Q.joins(data["language-letters"], lang, rand), "You can read! 🎉");
    games[`${lang}Hello`] = wordGame(lang, "hello", "First words 👋");
    games[`${lang}Numbers`] = wordGame(lang, "numbers", "Number match 🔢");
    games[`${lang}Animals`] = wordGame(lang, "animals", "Animal match 🐾");
    games[`${lang}Family`] = wordGame(lang, "family", "Who is who? 👨‍👩‍👧");
    games[`${lang}Colours`] = wordGame(lang, "colours", "Colour match 🌈");
    games[`${lang}Talk`] = wordGame(lang, "talk", "Talk time 💬");
    // Middle and High levels
    games[`${lang}Actions`] = wordGame(lang, "actions", "Action time 🏃");
    games[`${lang}Questions`] = wordGame(lang, "questions", "Question detective 🕵️");
    games[`${lang}Time`] = wordGame(lang, "time", "Time travel ⏰");
    games[`${lang}Joining`] = wordGame(lang, "joining", "Glue words 🧩");
    games[`${lang}Story`] = wordGame(lang, "story", "What happened? 📖");
    games[`${lang}Poem`] = wordGame(lang, "poem", "Words from the poem 📜");
    games[`${lang}Body`] = wordGame(lang, "body", "Head to toe 👃");
  }
  root.IdlyGames = games;
})(typeof window !== "undefined" ? window : undefined);
