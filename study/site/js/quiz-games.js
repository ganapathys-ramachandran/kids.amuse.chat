// Game cards for Maths, Science and the language lessons: a few rounds of "look, then tap the answer",
// one "tap the steps in order", and a card for tracing letters with a finger. A wrong tap just says so and lets you try again. The words and things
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

  function say(line, text) {
    line.textContent = text;
    line.classList.remove("pop");
    void line.offsetWidth; // restart the animation
    line.classList.add("pop");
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
    if (round.trail) return el("p", { className: "quiz-big", textContent: `${round.trail.join("  →  ")}  →  ❓` });
    if (round.word) {
      return el("p", { className: "quiz-big" }, el("span", { textContent: round.word.text, lang: round.word.lang }), ...(round.word.sound ? [el("small", { textContent: round.word.sound })] : []));
    }
    return el("p", { className: "quiz-big quiz-emoji", textContent: round.emoji, "aria-hidden": "true" });
  }

  function quiz(title, hint, make, cheer) {
    return (opts) => {
      const solved = (opts && opts.solved) || noop;
      const rand = (opts && opts.rand) || Math.random;
      let rounds = [];
      let at = 0;
      const count = el("p", { className: "quiz-count" });
      const ask = el("p", { className: "quiz-ask" });
      const look = el("div");
      const choices = el("div", { className: "choices quiz-choices" });
      const line = el("p", { className: "bot-line", "aria-live": "polite" });
      const next = el("button", { type: "button", className: "btn small", hidden: true });
      const card = el("div", { className: "widget quiz" }, el("h3", { textContent: title }), el("p", { className: "hint", textContent: hint }), count, look, ask, choices, line, next);

      function show() {
        const round = rounds[at];
        card.round = round; // read-only hook for the browser tests
        count.textContent = `${at + 1} of ${rounds.length}`;
        ask.textContent = round.ask;
        look.replaceChildren(picture(round));
        line.textContent = "Tap your answer.";
        next.hidden = true;
        choices.replaceChildren(...round.options.map((text, i) => {
          const b = el("button", { type: "button", textContent: text });
          if (round.optionLang) b.lang = round.optionLang;
          b.addEventListener("click", () => {
            if (i !== round.answer) {
              b.disabled = true;
              say(line, "Not quite. Have another look! 🔍");
              return;
            }
            for (const other of choices.children) other.disabled = true;
            b.className = "right";
            const last = at === rounds.length - 1;
            say(line, `Yes! ✅ ${round.why}${last ? ` ${cheer}` : ""}`);
            next.textContent = last ? "🔀 Play again" : "Next ▶";
            next.hidden = false;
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
      });
      begin();
      return card;
    };
  }

  // Tap the steps in the right order. Rows: { set, emoji, step }, already in order in the table.
  function inOrder(title, hint, set, cheer) {
    return (opts) => {
      const solved = (opts && opts.solved) || noop;
      const rand = (opts && opts.rand) || Math.random;
      const steps = data["science-steps"].filter((r) => r.set === set).map((r) => `${r.emoji} ${r.step}`);
      const done = el("ol", { className: "recipe-done", "aria-label": "Steps so far" });
      const pile = el("div", { className: "choices quiz-choices" });
      const line = el("p", { className: "bot-line", "aria-live": "polite" });
      const again = el("button", { type: "button", className: "btn small", textContent: "🔀 Play again" });
      const card = el("div", { className: "widget quiz" }, el("h3", { textContent: title }), el("p", { className: "hint", textContent: hint }), done, pile, line, again);
      card.steps = steps; // read-only hook for the browser tests

      function begin() {
        let at = 0;
        done.replaceChildren();
        again.hidden = true;
        line.textContent = "What happens first?";
        pile.replaceChildren(...Q.shuffle(steps, rand).map((text) => {
          const b = el("button", { type: "button", textContent: text });
          b.addEventListener("click", () => {
            if (text !== steps[at]) return say(line, "Not yet! Something else has to happen before that. 🔍");
            at++;
            b.remove();
            done.append(el("li", { textContent: text }));
            if (at < steps.length) return say(line, "Yes! ✅ And then?");
            say(line, cheer);
            again.hidden = false;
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
  const SVG = "http://www.w3.org/2000/svg";
  function svg(tag, attrs) {
    const node = document.createElementNS(SVG, tag);
    for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v);
    return node;
  }
  function tracing(lang, set) {
    return () => {
      const letters = data["language-letters"].filter((r) => r.lang === lang && r.set === set);
      let at = 0;
      let line = null;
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
      const back = button("◀ Back", () => show(at - 1));
      const next = button("Next letter ▶", () => show((at + 1) % letters.length));

      function show(i) {
        at = i;
        line = null;
        const r = letters[at];
        ink.replaceChildren();
        guide.textContent = r.letter;
        pad.setAttribute("aria-label", `The letter ${r.letter}, to trace`);
        count.textContent = `${at + 1} of ${letters.length}`;
        sound.textContent = r.sound === "silent" ? `${r.letter} is silent` : `${r.letter} says “${r.sound}”`;
        back.disabled = at === 0;
        next.textContent = at === letters.length - 1 ? "🔀 Start again" : "Next letter ▶";
      }
      const point = (e) => {
        const box = pad.getBoundingClientRect();
        return `${(((e.clientX - box.left) / box.width) * 300).toFixed(1)},${(((e.clientY - box.top) / box.height) * 200).toFixed(1)}`;
      };
      pad.addEventListener("pointerdown", (e) => {
        if (!e.isPrimary) return;
        e.preventDefault();
        if (e.isTrusted) pad.setPointerCapture(e.pointerId); // keep drawing if the finger slips off the edge
        const p = point(e);
        line = svg("polyline", { points: `${p} ${p}` }); // twice, so a tap makes a dot
        ink.append(line);
      });
      pad.addEventListener("pointermove", (e) => {
        if (line && e.isPrimary) line.setAttribute("points", `${line.getAttribute("points")} ${point(e)}`);
      });
      for (const end of ["pointerup", "pointercancel"]) pad.addEventListener(end, () => (line = null));
      show(0);
      return el("div", { className: "widget quiz trace" }, el("h3", { textContent: "Trace the letters ✍️" }),
        el("p", { className: "hint", textContent: "Draw over the pale letter. Wobbly is fine!" }), count, pad, sound,
        el("div", { className: "trace-buttons" }, back, button("🧽 Rub out", () => ink.replaceChildren()), next));
    };
  }

  const things = (set, ask) => (rand) => Q.groups(data["science-things"], set, ask, rand);
  const words = (lang, set) => (rand) => Q.words(data["language-words"], lang, set, rand);
  const wordGame = (lang, set, title) => quiz(title, `Read the ${set === "talk" ? "sentence" : "word"}, then tap what it means.`, words(lang, set), "You know them all! 🎉");

  const games = {
    trayGame: quiz("Count the trays 🍽️", "Don't count one by one. Use the rows!", (rand) => Q.trays(rand), "Super counting! 🎉"),
    sliceGame: quiz("Chutney slices 🥞", "Count the slices, then the green ones.", (rand) => Q.slices(rand), "Fair and square! 🎉"),
    trailGame: quiz("The number trail 👣", "Find the jump between the numbers.", (rand) => Q.trails(rand), "You cracked the trail! 🎉"),
    stateGame: quiz("Solid, liquid or gas? 🧊", "Does it keep its shape, pour, or float about?", things("state", "what is it?"), "Super sorting! 🎉"),
    sinkGame: quiz("Sink or float? 🛁", "Guess first. That's what scientists do!", things("sink", "what will it do in water?"), "Splash! Super science! 🎉"),
    seedGame: inOrder("Wake the seed 🌱", "Tap the steps in the right order.", "seed", "From a seed to a plant, and back to new seeds! 🎉"),
  };
  const letterGame = (lang, set, title) =>
    quiz(title, "Look closely at the letter, then tap.", (rand) => Q.letters(data["language-letters"], lang, set, rand), "Letter star! 🌟");
  for (const lang of ["ta", "hi", "sa", "es"]) {
    games[`${lang}Write`] = tracing(lang, "vowels");
    games[`${lang}Write2`] = tracing(lang, "consonants");
    games[`${lang}Vowels`] = letterGame(lang, "vowels", "First letters 🔤");
    games[`${lang}Consonants`] = letterGame(lang, "consonants", "Letter detective 🕵️");
    games[`${lang}Joins`] = quiz("Find the sound 👂", "Say the sound out loud, then find its letter.", (rand) => Q.joins(data["language-letters"], lang, rand), "You can read! 🎉");
    games[`${lang}Hello`] = wordGame(lang, "hello", "First words 👋");
    games[`${lang}Numbers`] = wordGame(lang, "numbers", "Number match 🔢");
    games[`${lang}Animals`] = wordGame(lang, "animals", "Animal match 🐾");
    games[`${lang}Family`] = wordGame(lang, "family", "Who is who? 👨‍👩‍👧");
    games[`${lang}Colours`] = wordGame(lang, "colours", "Colour match 🌈");
    games[`${lang}Talk`] = wordGame(lang, "talk", "Talk time 💬");
  }
  root.IdlyGames = games;
})(typeof window !== "undefined" ? window : undefined);
