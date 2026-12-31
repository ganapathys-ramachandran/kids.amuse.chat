// Interactive game cards shown inside the chat. Each call builds a fresh, self-contained widget.
(function (root) {
  "use strict";
  const { CLUES, TRAINING, TESTING, learn, guess, STORYBOOK, buildBigrams, nextWords } = root.IdlyLogic;

  function el(tag, props, ...children) {
    const node = document.createElement(tag);
    if (props) {
      for (const [k, v] of Object.entries(props)) {
        if (k.startsWith("aria-") || k.startsWith("data-") || k === "role") node.setAttribute(k, v);
        else node[k] = v;
      }
    }
    for (const c of children) if (c != null) node.append(c);
    return node;
  }

  // Move the page only as far as it takes to see this (chat.js keeps it clear of the header and the replies).
  const calm = root.matchMedia && root.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const reveal = (node) => node.scrollIntoView({ block: "nearest", behavior: calm ? "auto" : "smooth" });

  function pressed(button, on) {
    button.setAttribute("aria-pressed", String(on));
  }

  /* ---------- Teach the robot ---------- */

  function teach() {
    let labels = {};
    let asked = null;

    const answer = el("p", { className: "bot-line above", "aria-live": "polite" });
    const brain = el("ul", { className: "brain" });
    const trainRows = [];
    const testButtons = [];

    function renderBrain() {
      const weights = learn(TRAINING, labels);
      const max = Math.max(1, ...Object.values(weights).map(Math.abs));
      brain.replaceChildren(el("li", { className: "legend" }, el("span", { textContent: "← not a cat" }), el("span", { textContent: "cat →" })));
      for (const [key, label] of Object.entries(CLUES)) {
        const w = weights[key];
        const bar = el("span", { className: w >= 0 ? "pos" : "neg" });
        bar.style.width = (Math.abs(w) / max) * 50 + "%";
        const meaning = w > 0 ? "means cat" : w < 0 ? "means not a cat" : "no idea yet";
        brain.append(el("li", null, el("span", { textContent: label }), el("span", { className: "meter", role: "img", "aria-label": `${label}: ${meaning}` }, bar)));
      }
    }

    function say() {
      const taught = Object.keys(labels).length;
      if (!asked) {
        answer.textContent = taught ? "Now tap an animal below to test me!" : "I don't know anything yet. Teach me! 🤷";
        return;
      }
      const { verdict } = guess(learn(TRAINING, labels), asked);
      answer.textContent = {
        cat: `I think ${asked.name} is a cat! 🐾`,
        "not-cat": `I think ${asked.name} is not a cat.`,
        unsure: taught ? `Hmm… I can't tell if ${asked.name} is a cat. Teach me more!` : "I don't know anything yet. Teach me! 🤷",
      }[verdict];
      answer.classList.remove("pop");
      void answer.offsetWidth; // restart the animation
      answer.classList.add("pop");
    }

    const list = el("ul", { className: "train" });
    for (const a of TRAINING) {
      const yes = el("button", { type: "button", className: "yes", textContent: "Cat" });
      const no = el("button", { type: "button", className: "no", textContent: "Not a cat" });
      pressed(yes, false);
      pressed(no, false);
      const set = (value) => {
        labels[a.id] = value;
        pressed(yes, value);
        pressed(no, !value);
        renderBrain();
        say();
      };
      yes.addEventListener("click", () => set(true));
      no.addEventListener("click", () => set(false));
      trainRows.push(yes, no);
      list.append(
        el(
          "li",
          null,
          el("span", { className: "who", textContent: a.who, "aria-hidden": "true" }),
          el("span", { className: "name", textContent: a.name }),
          el("span", { className: "pick", role: "group", "aria-label": `Is ${a.name} a cat?` }, yes, no)
        )
      );
    }

    const tests = el("div", { className: "test-row" });
    for (const a of TESTING) {
      const b = el("button", { type: "button" }, el("span", { className: "who", textContent: a.who, "aria-hidden": "true" }), a.name);
      pressed(b, false);
      b.addEventListener("click", () => {
        asked = a;
        for (const other of testButtons) pressed(other, other === b);
        say();
        reveal(answer);
      });
      testButtons.push(b);
      tests.append(b);
    }

    const reset = el("button", { type: "button", className: "btn ghost small", textContent: "Make me forget everything" });
    reset.addEventListener("click", () => {
      labels = {};
      asked = null;
      for (const b of trainRows.concat(testButtons)) pressed(b, false);
      renderBrain();
      say();
    });

    renderBrain();
    say();

    return el(
      "div",
      { className: "widget" },
      el("h3", { textContent: "1. Teach me" }),
      list,
      el("h3", { textContent: "2. Test me" }),
      el("p", { className: "hint", textContent: "Animals I've never seen. Tap one to ask." }),
      answer,
      tests,
      el("details", { className: "peek" }, el("summary", { textContent: "🧠 Peek inside my brain" }), brain),
      reset
    );
  }

  /* ---------- Talk like a chatbot ---------- */

  function words() {
    const table = buildBigrams(STORYBOOK);
    const starters = ["the", "i"];
    let picked = [];

    const sentence = el("p", { className: "sentence", "aria-live": "polite" });
    const hint = el("p", { className: "hint" });
    const choices = el("div", { className: "choices" });

    function render() {
      sentence.replaceChildren();
      if (!picked.length) sentence.textContent = "…";
      picked.forEach((w, i) => {
        const text = i === 0 ? w[0].toUpperCase() + w.slice(1) : w === "." ? "." : " " + w;
        sentence.append(el("span", { className: i === picked.length - 1 ? "new" : "", textContent: text }));
      });

      choices.replaceChildren();
      const last = picked[picked.length - 1];
      if (last === ".") {
        hint.textContent = "Sentence finished! 🎉 The bot only knows words from its storybook.";
        return;
      }
      hint.textContent = picked.length ? "Pick the next word. More ⭐ = seen more often." : "Pick a word to start.";
      const options = picked.length ? nextWords(table, last) : starters.map((w) => ({ word: w, count: 0 }));
      const top = Math.max(1, ...options.map((o) => o.count));
      for (const o of options) {
        const label = o.word === "." ? "(the end)" : o.word;
        const b = el("button", { type: "button", textContent: label });
        if (o.count) {
          b.append(el("span", { className: "stars", textContent: "⭐".repeat(Math.max(1, Math.round((o.count / top) * 3))), "aria-hidden": "true" }));
          b.setAttribute("aria-label", `${label}, seen ${o.count} time${o.count === 1 ? "" : "s"}`);
        }
        b.addEventListener("click", () => {
          picked.push(o.word);
          render();
        });
        choices.append(b);
      }
    }

    const restart = el("button", { type: "button", className: "btn ghost small", textContent: "Start a new sentence" });
    restart.addEventListener("click", () => {
      picked = [];
      render();
    });
    render();

    return el(
      "div",
      { className: "widget" },
      sentence,
      hint,
      choices,
      restart,
      el("details", { className: "peek" }, el("summary", { textContent: "📖 Peek at the storybook" }), el("p", { className: "book", textContent: STORYBOOK.replace(/ \./g, ".") }))
    );
  }

  /* ---------- Fair or unfair ---------- */

  function bias() {
    const { BIAS, biasGuess } = root.IdlyLogic;
    let examples = BIAS.narrow.slice();
    const seen = el("ul", { className: "seen" });
    const answer = el("p", { className: "bot-line above", "aria-live": "polite" });

    function renderSeen() {
      seen.replaceChildren(
        ...examples.map((e) =>
          el(
            "li",
            { className: e.isCat ? "is-cat" : "not-cat" },
            el("span", { className: "who", textContent: e.who, "aria-hidden": "true" }),
            el("span", { className: "name", textContent: e.name }),
            el("span", { className: "tag", textContent: e.isCat ? "cat" : "not a cat" })
          )
        )
      );
    }

    const ask = el("button", { type: "button", className: "btn small", textContent: `Is ${BIAS.test.name} ${BIAS.test.who} a cat?` });
    const more = el("button", { type: "button", className: "btn ghost small", textContent: "Show Idly more kinds of cats" });
    const reset = el("button", { type: "button", className: "btn ghost small", textContent: "Start again" });

    ask.addEventListener("click", () => {
      const { verdict } = biasGuess(examples);
      answer.textContent = {
        "not-cat": `${BIAS.test.name} has black fur… and every black animal I've seen was NOT a cat. So… not a cat? 😕`,
        cat: `${BIAS.test.name} has pointy ears, like all the cats I've seen. ${BIAS.test.name} is a cat! 🐾`,
        unsure: `Hmm, I can't tell if ${BIAS.test.name} is a cat.`,
      }[verdict];
      answer.classList.remove("pop");
      void answer.offsetWidth;
      answer.classList.add("pop");
      reveal(answer);
    });
    more.addEventListener("click", () => {
      if (more.disabled) return;
      examples = BIAS.narrow.concat(BIAS.extra);
      more.disabled = true;
      renderSeen();
      answer.textContent = "Ooh, black cats and white cats too! Ask me again.";
      reveal(answer);
    });
    reset.addEventListener("click", () => {
      examples = BIAS.narrow.slice();
      more.disabled = false;
      renderSeen();
      answer.textContent = `These are the only animals I've ever seen. Ask me about ${BIAS.test.name}!`;
    });

    renderSeen();
    answer.textContent = `These are the only animals I've ever seen. Ask me about ${BIAS.test.name}!`;
    return el(
      "div",
      { className: "widget" },
      el("h3", { textContent: "Everything Idly has seen" }),
      answer,
      seen,
      el("div", { className: "row-buttons" }, ask),
      el("div", { className: "row-buttons" }, more, reset)
    );
  }

  /* ---------- How Idly sees pictures ---------- */

  function pixels() {
    const { GRID, PICTURES, parsePicture, countOn } = root.IdlyLogic;
    let grid = parsePicture(PICTURES.idly);
    let numbers = false;

    const board = el("div", { className: "pixels", role: "group", "aria-label": `${GRID} by ${GRID} drawing grid` });
    const count = el("p", { className: "hint", "aria-live": "polite" });
    const cells = [];

    function render() {
      cells.forEach((cell, i) => {
        const v = grid[Math.floor(i / GRID)][i % GRID];
        cell.classList.toggle("on", v === 1);
        pressed(cell, v === 1);
        cell.textContent = numbers ? String(v) : "";
      });
      board.classList.toggle("numbers", numbers);
      count.textContent = `${countOn(grid)} of ${GRID * GRID} squares coloured in.`;
    }

    for (let r = 0; r < GRID; r++) {
      for (let c = 0; c < GRID; c++) {
        const cell = el("button", { type: "button", className: "px", "aria-label": `Row ${r + 1}, column ${c + 1}` });
        cell.addEventListener("click", () => {
          grid[r][c] = grid[r][c] === 1 ? 0 : 1;
          render();
        });
        cells.push(cell);
        board.append(cell);
      }
    }

    const view = el("button", { type: "button", className: "btn small", textContent: "Show what Idly sees" });
    pressed(view, false);
    view.addEventListener("click", () => {
      numbers = !numbers;
      pressed(view, numbers);
      view.textContent = numbers ? "Show the picture" : "Show what Idly sees";
      render();
    });

    const presets = el("div", { className: "row-buttons" });
    for (const [name, label] of [["idly", "Idly"], ["smiley", "Smiley"], ["heart", "Heart"], ["", "Clear"]]) {
      const b = el("button", { type: "button", className: "btn ghost small", textContent: label });
      b.addEventListener("click", () => {
        grid = parsePicture(name ? PICTURES[name] : []);
        render();
      });
      presets.append(b);
    }

    render();
    return el(
      "div",
      { className: "widget" },
      el("p", { className: "hint", textContent: "Tap squares to draw. Then see your picture the way Idly does." }),
      board,
      count,
      el("div", { className: "row-buttons" }, view),
      presets
    );
  }

  /* ---------- Train a brain cell ---------- */

  function neuron(opts) {
    const { MOST, total, wrongOnes, makeDecision } = root.IdlyLogic;
    const solved = (opts && opts.solved) || (() => {});
    const rand = (opts && opts.rand) || Math.random;
    const signed = (n) => (n > 0 ? `+${n}` : String(n).replace("-", "−"));
    const answer = (yes) => (yes ? "Yes" : "No");
    let puzzle = null;
    let weights = [];
    let nudges = 0;
    let done = false;

    const title = el("h3");
    const line = el("p", { className: "bot-line above", "aria-live": "polite" });
    const dials = el("ul", { className: "dials" });
    const rows = el("tbody");
    const fresh = el("button", { type: "button", className: "btn ghost small", textContent: "🔀 New question" });
    const card = el(
      "div",
      { className: "widget neuron" },
      title,
      line,
      dials,
      el("table", null, el("thead", null, el("tr", null, ...["Clues", "Answer", "I say"].map((t) => el("th", { textContent: t, scope: "col" })))), rows),
      el("div", { className: "row-buttons" }, fresh)
    );

    function render(words) {
      const wrong = wrongOnes(weights, puzzle.examples);
      puzzle.examples.forEach((e, i) => {
        const sum = total(weights, e.on);
        const bad = wrong.includes(e);
        rows.children[i].className = e === wrong[0] ? "look" : "";
        rows.children[i].lastChild.textContent = `${signed(sum)}: ${answer(sum > 0)} ${bad ? "❌" : "✅"}`;
      });
      weights.forEach((w, i) => (dials.children[i].querySelector(".dial-num").textContent = signed(w)));
      if (words) line.textContent = words;
      else if (!wrong.length) {
        line.textContent = `All ${puzzle.examples.length} right after ${nudges} nudges! 🎉 You trained me!`;
        if (!done) solved();
        done = true;
      } else {
        const e = wrong[0];
        line.textContent = `${e.on.map((i) => puzzle.clues[i][0]).join("")} should be ${answer(e.yes)}. Nudge ${e.on.length > 1 ? "one clue" : "that clue"} ${e.yes ? "up (+)" : "down (−)"}.`;
      }
    }

    function nudge(i, by) {
      const to = weights[i] + by;
      if (Math.abs(to) > MOST) return render(`${puzzle.clues[i][1]} can't go past ${signed(weights[i])}. Try another clue!`);
      weights[i] = to;
      nudges++;
      render();
      reveal(line); // somebody who scrolled down still sees the hint
    }

    function begin() {
      puzzle = makeDecision(rand);
      weights = puzzle.clues.map(() => 0);
      nudges = 0;
      done = false;
      card.puzzle = puzzle; // read-only hook for the browser tests
      title.textContent = puzzle.ask;
      dials.replaceChildren(
        ...puzzle.clues.map(([emoji, name], i) => {
          const button = (by, text, word) => {
            const b = el("button", { type: "button", textContent: text, "aria-label": `${name}: ${word}` });
            b.addEventListener("click", () => nudge(i, by));
            return b;
          };
          return el("li", null, el("span", null, el("span", { textContent: `${emoji} `, "aria-hidden": "true" }), el("span", { className: "dial-num" })), el("span", { className: "name", textContent: name }), el("span", { className: "nudge" }, button(-1, "−", "down"), button(1, "+", "up")));
        })
      );
      rows.replaceChildren(
        ...puzzle.examples.map((e) =>
          el("tr", null, el("td", { textContent: e.on.map((i) => puzzle.clues[i][0]).join(""), "aria-label": e.on.map((i) => puzzle.clues[i][1]).join(", ") }), el("td", { textContent: answer(e.yes) }), el("td"))
        )
      );
      render("I say No to everything! Nudge my clues until every row is ✅.");
    }

    fresh.addEventListener("click", () => {
      begin();
      reveal(title);
    });
    begin();
    return card;
  }

  /* ---------- Out of the noise ---------- */

  function noise(opts) {
    const { CLEANS, makeNoise, cleaned } = root.IdlyLogic;
    const solved = (opts && opts.solved) || (() => {});
    const rand = (opts && opts.rand) || Math.random;
    const cleansText = (n) => (n === 1 ? "1 clean" : `${n} cleans`);
    let puzzle = null;
    let cleans = 0;
    let found = false;
    let timer = 0;

    const line = el("p", { className: "bot-line above", "aria-live": "polite" });
    const board = el("div", { className: "speckles", role: "img" });
    const choices = el("div", { className: "choices" });
    const main = el("button", { type: "button", className: "btn small" });
    const card = el("div", { className: "widget noise" }, el("h3", { textContent: "Out of the noise 📺" }), line, el("div", { className: "noise-row" }, board, choices), el("div", { className: "row-buttons" }, main));

    function paint(wish) {
      const on = cleaned(puzzle, wish, cleans);
      [...board.children].forEach((cell, i) => (cell.className = on[i] ? "on" : ""));
      const done = cleans === CLEANS;
      board.setAttribute("aria-label", found && done ? `A picture made of squares: ${wish.name}` : `Speckles, cleaned ${cleans} of ${CLEANS} times`);
    }
    function clean() {
      cleans = Math.min(CLEANS, cleans + 1);
      paint(puzzle.wish);
    }

    function choose(option, button) {
      if (found) return wishFor(option, button);
      if (option !== puzzle.wish) {
        button.disabled = true;
        const next = [...choices.children].find((b) => !b.disabled);
        if (document.activeElement === document.body || document.activeElement === button) next.focus({ preventScroll: true });
        const more = cleans < CLEANS;
        clean();
        line.textContent = `Not that one! ${more ? "I cleaned a bit more. Look again." : "It's all clean now. Look again."}`;
        return;
      }
      found = true;
      const after = cleans;
      cleans = CLEANS;
      paint(puzzle.wish);
      for (const b of choices.children) {
        b.disabled = false;
        pressed(b, b === button);
      }
      line.textContent = `Yes, after ${cleansText(after)}! 🎉 Now tap another wish.`;
      main.textContent = "🔀 New speckles";
      solved();
    }

    // The same speckles, cleaned toward another wish: what the words of a prompt do.
    function wishFor(option, button) {
      clearInterval(timer);
      for (const b of choices.children) pressed(b, b === button);
      line.textContent = `Same speckles, but now the wish is ${option.name}!`;
      cleans = calm ? CLEANS : 0;
      paint(option);
      if (calm) return;
      timer = setInterval(() => {
        cleans++;
        paint(option);
        if (cleans >= CLEANS || !card.isConnected) clearInterval(timer);
      }, 350);
    }

    function begin() {
      clearInterval(timer);
      puzzle = makeNoise(rand);
      card.puzzle = puzzle; // read-only hook for the browser tests
      cleans = 0;
      found = false;
      board.replaceChildren(...puzzle.speckles.map(() => el("i")));
      choices.replaceChildren(
        ...puzzle.options.map((option) => {
          const b = el("button", { type: "button", textContent: option.name });
          b.addEventListener("click", () => {
            choose(option, b);
            reveal(line); // somebody who scrolled down still sees what I say
          });
          return b;
        })
      );
      paint(puzzle.wish);
      main.textContent = "🧹 Clean a bit";
      line.textContent = "What will these speckles be? Clean a bit, and guess early!";
    }

    main.addEventListener("click", () => {
      reveal(line);
      if (found) return begin();
      if (cleans === CLEANS) {
        line.textContent = "It's all clean! Which one is it?";
        return;
      }
      clean();
      line.textContent = cleans === CLEANS ? "All clean! Which one is it?" : `Cleaned ${cleans} of ${CLEANS}. Can you see it yet?`;
    });
    begin();
    return card;
  }

  /* ---------- May I? The robot asks, a person decides ---------- */

  function mayI(opts) {
    const { dealErrands } = root.IdlyLogic;
    const solved = (opts && opts.solved) || (() => {});
    const rand = (opts && opts.rand) || Math.random;
    let steps = [];
    let at = 0;

    const count = el("p", { className: "hint" });
    const picture = el("p", { className: "errand", "aria-hidden": "true" });
    const line = el("p", { className: "bot-line above", "aria-live": "polite" });
    const go = el("button", { type: "button", textContent: "👍 Go ahead" });
    const wait = el("button", { type: "button", textContent: "✋ Wait!" });
    const choices = el("div", { className: "choices" }, go, wait);
    const next = el("button", { type: "button", className: "btn small" });
    const card = el("div", { className: "widget may-i" }, el("h3", { textContent: "May I? 🤖" }), count, picture, line, choices, el("div", { className: "row-buttons" }, next));

    function ask() {
      const { emoji, step } = steps[at];
      count.textContent = `Step ${at + 1} of ${steps.length} · Go ahead, or wait and check?`;
      picture.textContent = emoji;
      line.textContent = `May I ${step}?`;
      choices.hidden = false;
      next.hidden = true;
    }

    function answer(waited) {
      const e = steps[at];
      const last = at === steps.length - 1;
      if (e.ask) line.textContent = waited ? `${e.waited} ${e.ask}` : `${e.went} ${e.ask} Next time: wait!`;
      else line.textContent = waited ? "You can always check first. But this one is easy to try again, so it may go ahead." : e.went;
      if (last) count.textContent = "All done! You were the human in the loop. 🔁";
      next.textContent = last ? "🔀 New steps" : "Next step ▶";
      choices.hidden = true;
      next.hidden = false;
      if (last) solved();
    }

    function begin() {
      steps = dealErrands(rand);
      card.steps = steps; // read-only hook for the browser tests
      at = 0;
      ask();
    }

    // The button just pressed goes away: a keyboard carries on from the one that takes its place.
    const settle = (button) => { button.focus({ preventScroll: true }); reveal(line); };
    go.addEventListener("click", () => { answer(false); settle(next); });
    wait.addEventListener("click", () => { answer(true); settle(next); });
    next.addEventListener("click", () => {
      at += 1;
      if (at < steps.length) ask();
      else begin();
      settle(go);
    });
    begin();
    return card;
  }

  /* ---------- The apple checker ---------- */

  function apples(opts) {
    const { LINES, JOBS, makeCrate, sortApples, judgeLine } = root.IdlyLogic;
    const solved = (opts && opts.solved) || (() => {});
    const rand = (opts && opts.rand) || Math.random;
    const NEVER = LINES[LINES.length - 1];
    const ASK = ["Job 1: lunch boxes! 🥪 No rotten apple may slip in. Throw it away from how many spots?", "Job 2: a cook looks at every apple we keep. 👩‍🍳 So don't throw a good one away!"];
    const SAY = {
      lunch: { worst: "Oh no, a rotten one in a lunch box! Be stricter.", better: "Nothing rotten got in! Can you save more good ones?", best: "That's the best line for lunch boxes! 🎉" },
      helper: { worst: "A good apple in the bin! Be gentler.", better: "No good apple is lost. Can you catch more rotten ones?", best: "That's the best line here! 🎉 Same apples, other job, other line." },
    };
    let crate = null;
    let job = 0;

    const line = el("p", { className: "bot-line above", "aria-live": "polite" });
    const board = el("ul", { className: "apples" });
    const tally = el("p", { className: "hint tally" });
    const buttons = LINES.map((n) => {
      const b = el("button", { type: "button", textContent: n === NEVER ? "never" : String(n), "aria-label": n === NEVER ? "Never throw one away" : `Throw away from ${n} spot${n === 1 ? "" : "s"}` });
      b.addEventListener("click", () => draw(n));
      return b;
    });
    const next = el("button", { type: "button", className: "btn small" });
    const card = el("div", { className: "widget checker" }, el("h3", { textContent: "The apple checker 🍎" }), line, board, tally, el("div", { className: "choices" }, ...buttons), el("div", { className: "row-buttons" }, next));

    function show(from) {
      board.replaceChildren(...crate.apples.map((a) => {
        const out = from && a.spots >= from;
        const wrong = from && Boolean(out) !== a.rotten;
        const mark = !from ? "" : a.rotten ? "🐛" : out ? "😢" : "";
        const words = `${a.spots} spot${a.spots === 1 ? "" : "s"}${from ? `, ${a.rotten ? "rotten" : "good"}, ${out ? "thrown away" : "kept"}` : ""}`;
        const li = el("li", { className: `${out ? "out" : ""}${wrong ? " wrong" : ""}`.trim() }, el("span", { className: "apple", textContent: "🍎", "aria-hidden": "true" }),
          el("span", { className: "spots", textContent: "●".repeat(a.spots) || "–", "aria-hidden": "true" }), el("span", { className: "mark", textContent: mark, "aria-hidden": "true" }), el("span", { className: "visually-hidden", textContent: words }));
        return li;
      }));
      buttons.forEach((b, i) => pressed(b, LINES[i] === from));
    }
    function draw(from) {
      const r = sortApples(crate.apples, from);
      const how = judgeLine(crate.apples, from, JOBS[job]);
      show(from);
      tally.textContent = `${r.right} of 12 right · 🐛 kept: ${r.missed} · 😢 lost: ${r.wasted}`;
      line.textContent = SAY[JOBS[job].id][how];
      if (how !== "best") return;
      next.hidden = false;
      next.textContent = job ? "🔀 New apples" : "Job 2 ▶";
      reveal(next); // on a small phone it would be under the replies
      if (job) solved();
    }
    function ask() {
      show(0);
      line.textContent = ASK[job];
      tally.textContent = "A good apple can have spots, too.";
      next.hidden = true;
      card.job = JOBS[job];
    }
    function begin() {
      crate = makeCrate(rand, crate && crate.crate);
      card.crate = crate; // read-only hook for the browser tests
      job = 0;
      ask();
    }
    next.addEventListener("click", () => {
      if (job) begin();
      else {
        job = 1;
        ask();
      }
      buttons[0].focus({ preventScroll: true });
      reveal(line);
    });
    begin();
    return card;
  }

  root.IdlyGames = { teach, words, bias, pixels, neuron, noise, mayI, apples, el };
})(this);
