// Shared game cards (shared/js/, copied into each part that lists it in shared.txt): the dosa recipe,
// Botty the robot, and Botty's weather rule. Used by Study's Coding lesson and the Games corner.
// Builds the DOM with createElement/textContent only. Exposes root.IdlyGames for chat.js.
(function (root) {
  "use strict";
  const L = root.CodingLogic;
  const reduceMotion = root.matchMedia && root.matchMedia("(prefers-reduced-motion: reduce)").matches;
  // Always real time: "reduce motion" is about things that slide and spin, not about how long a child may look.
  const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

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
  const reveal = (node) => node.scrollIntoView({ block: "nearest", behavior: reduceMotion ? "auto" : "smooth" });

  function say(line, text) {
    line.textContent = text;
    reveal(line);
    line.classList.remove("pop");
    void line.offsetWidth; // restart the animation
    line.classList.add("pop");
  }

  /* ---------- Level 1: make a dosa, step by step ---------- */

  const noop = () => {};

  function recipe(opts) {
    const solved = (opts && opts.solved) || noop;
    let done = 0;
    let misses = 0; // nobody gets stuck: after two in a row, the right step glows
    const steps = el("ol", { className: "recipe-done", "aria-label": "Your program" });
    const line = el("p", { className: "bot-line", "aria-live": "polite", textContent: "Tap the first step." });
    const pile = el("div", { className: "row-buttons recipe-pile" });
    const again = el("button", { type: "button", className: "btn small", textContent: "Make another dosa", hidden: true });

    function build() {
      done = 0;
      misses = 0;
      steps.replaceChildren();
      again.hidden = true;
      line.textContent = "Tap the first step.";
      pile.replaceChildren(
        ...L.RECIPE_JUMBLED.map((i) => {
          const b = el("button", { type: "button", className: "btn ghost small", textContent: L.RECIPE[i], "data-step": String(i) });
          b.addEventListener("click", () => {
            if (b.disabled) return;
            if (!L.isNextStep(done, i)) {
              misses++;
              const right = Array.from(pile.children).find((x) => x.getAttribute("data-step") === String(done));
              if (misses > 1) right.classList.add("glow");
              say(line, `Hmm, not yet! What has to happen ${done === 0 ? "first" : "before that"}? 🤔${misses > 1 ? " Psst: one of them is glowing. ✨" : ""}`);
              return;
            }
            done++;
            misses = 0;
            b.disabled = true;
            b.hidden = true;
            steps.append(el("li", { textContent: L.RECIPE[i] }));
            if (done === L.RECIPE.length) {
              say(line, "Perfect dosa! 🥞 Five steps in the right order. That's a program!");
              again.hidden = false;
              reveal(again);
              solved();
            } else {
              say(line, `Yes! Step ${done} done. What's next?`);
            }
          });
          return b;
        })
      );
    }

    again.addEventListener("click", build);
    build();
    return el(
      "div",
      { className: "widget recipe" },
      el("h3", { textContent: "Make a dosa 🥞" }),
      el("p", { className: "hint", textContent: "Tap the steps in the right order." }),
      pile,
      steps,
      line,
      el("div", { className: "row-buttons" }, again)
    );
  }

  /* ---------- Chapters 2 and 3: program Botty the robot ---------- */

  // Story details (who Botty visits, what's in the way) come from the chat's story for this play.
  const DEFAULT_LOOK = Object.freeze({ friend: "Idly", face: "idly", obstacle: "tiffin tower", obstacles: "tiffin towers", wall: "🥡" });
  const TITLES = Object.freeze({ first: "Botty's big delivery 🤖", loops: "Botty's long journey 🔁", secret: "The secret tunnel 🕳️", bug: "Botty's bug hunt 🐛", finale: "Botty's grand finale 🎆" });

  function robotGame(kind, opts) {
    const solved = (opts && opts.solved) || noop;
    const rand = (opts && typeof opts.rand === "function" && opts.rand) || Math.random;
    const vars = (opts && opts.story && opts.story.vars) || {};
    const look = {};
    for (const k of Object.keys(DEFAULT_LOOK)) look[k] = typeof vars[k] === "string" && vars[k] ? vars[k] : DEFAULT_LOOK[k];
    // Bug mode (Chapter 5): Botty already has a program with one wrong step; tap a step to turn it.
    const bugMode = kind === "bug";
    const mazeKind = bugMode ? "first" : kind === "finale" ? "secret" : kind; // the finale is a big 6x6 loops maze
    const given = opts && opts.puzzle; // a maze somebody built (L.ownMaze): there is no other one to deal
    let puzzle = given || L.makeMaze(mazeKind, rand);
    let program = [];
    const freshBug = () => {
      const made = L.makeBug(puzzle, rand);
      return made ? made.program : [];
    };
    let running = false;
    let cells = [];
    let bumps = 0; // nobody gets stuck: from the second bump on, the start of a good route glows (or the step with the bug)
    let hint = [];

    const board = el("div", { className: "robot-grid", role: "img" });
    const list = el("ol", { className: "robot-program", "aria-label": "Your program" });
    const line = el("p", { className: "bot-line above", "aria-live": "polite" });
    const arrows = Object.keys(L.DIRS).map((dir) => {
      const b = el("button", { type: "button", className: "btn small arrow", textContent: L.ARROWS[dir], "aria-label": `Add step: ${dir}` });
      b.addEventListener("click", () => change(L.addStep(program, dir)));
      return b;
    });
    const repeats = puzzle.loops
      ? [2, 3, 4].map((t) => {
          const b = el("button", { type: "button", className: "btn ghost small", textContent: `×${t}`, "aria-label": `Repeat the last step ${t} times` });
          b.addEventListener("click", () => change(L.setRepeat(program, t)));
          return b;
        })
      : [];
    const runBtn = el("button", { type: "button", className: "btn small", textContent: "▶ Run" });
    const undoBtn = el("button", { type: "button", className: "btn ghost small", textContent: "↩️ Undo" });
    const clearBtn = el("button", { type: "button", className: "btn ghost small", textContent: "Clear" });
    const newBtn = el("button", { type: "button", className: "btn ghost small", textContent: bugMode ? "🔀 New bug" : "🔀 New maze" });
    runBtn.addEventListener("click", go);
    undoBtn.addEventListener("click", () => change(L.undo(program)));
    clearBtn.addEventListener("click", () => change([]));
    newBtn.addEventListener("click", () => {
      if (running) return;
      bumps = 0;
      hint = [];
      puzzle = L.makeMaze(mazeKind, rand);
      build();
      change(bugMode ? freshBug() : []);
    });

    function describe() {
      const where = ([x, y]) => `row ${y + 1}, column ${x + 1}`;
      const plural = look.obstacles.charAt(0).toUpperCase() + look.obstacles.slice(1);
      return `${puzzle.size} by ${puzzle.size} grid. Botty the robot is at ${where(puzzle.start)}. ${look.friend} is at ${where(puzzle.goal)}. ${plural} at ${puzzle.walls.map(where).join("; ")}.`;
    }

    // (Re)build the grid for the current maze.
    function build() {
      board.replaceChildren();
      board.classList.toggle("big", puzzle.size > 5);
      board.setAttribute("aria-label", describe());
      cells = [];
      for (let y = 0; y < puzzle.size; y++) {
        for (let x = 0; x < puzzle.size; x++) {
          const cell = el("span", { className: "cell" });
          if (L.isWall(puzzle, x, y)) cell.classList.add("wall");
          cells.push(cell);
          board.append(cell);
        }
      }
      card.puzzle = puzzle; // read-only hook for the browser tests
    }

    function draw(at, trail) {
      cells.forEach((cell, i) => {
        const x = i % puzzle.size;
        const y = Math.floor(i / puzzle.size);
        const here = at[0] === x && at[1] === y;
        const goal = puzzle.goal[0] === x && puzzle.goal[1] === y;
        cell.classList.toggle("bot", here);
        cell.classList.toggle("goal", goal);
        cell.classList.toggle("lit", hint.some(([hx, hy]) => hx === x && hy === y) && !here);
        cell.classList.toggle("trail", trail.some(([tx, ty]) => tx === x && ty === y) && !here);
        if (here) cell.textContent = "🤖";
        else if (goal) cell.replaceChildren(el("span", { className: `face face-${look.face}`, "aria-hidden": "true" }, el("span"), el("span")));
        else cell.textContent = L.isWall(puzzle, x, y) ? look.wall : "";
      });
    }

    // The first step that isn't on the right route (which is the one Botty's program was made from).
    function wrongStep() {
      const route = L.solve({ ...puzzle, loops: false });
      return program.findIndex((b, i) => b.dir !== route[i].dir);
    }

    // What to add to the words once somebody has bumped twice, in words too, for a child who can't see the glow.
    function help(outcome) {
      if (outcome === "goal") {
        bumps = 0;
        hint = [];
      } else if (outcome === "wall" || outcome === "edge" || (bugMode && outcome === "short")) bumps++;
      if (bumps < 2) return "";
      if (bugMode) return ` Psst: look at step ${wrongStep() + 1}. ✨`;
      const route = L.solve(puzzle);
      const path = L.run(puzzle, route).path;
      hint = path.slice(1, Math.ceil(path.length / 2));
      return ` Psst: start with ${L.blockLabel(route[0])} and follow the glowing squares. ✨`;
    }

    function sync() {
      list.replaceChildren(...program.map((b, i) => {
        if (!bugMode) return el("li", { textContent: L.blockLabel(b) });
        const turn = el("button", { type: "button", className: "btn ghost small step", textContent: L.blockLabel(b), "aria-label": `Step ${i + 1}: ${b.dir}. Tap to turn it`, disabled: running });
        turn.classList.toggle("glow", bumps > 1 && i === wrongStep());
        turn.addEventListener("click", () => change(L.turnStep(program, i)));
        return el("li", null, turn);
      }));
      if (!program.length) list.append(el("li", { className: "empty", textContent: "No steps yet" }));
      const full = program.length >= L.MAX_BLOCKS;
      for (const b of arrows) b.disabled = running || full;
      for (const b of repeats) b.disabled = running || !program.length;
      runBtn.disabled = running;
      newBtn.disabled = running;
      undoBtn.disabled = running || !program.length;
      clearBtn.disabled = running || !program.length;
      return full;
    }

    function change(next) {
      if (running) return;
      program = next;
      draw(puzzle.start, []);
      if (sync()) say(line, "That's all the steps Botty can remember! Try a shorter program.");
      else if (bugMode) line.textContent = "One step is wrong. Press ▶ Run and watch, then tap that step to turn it.";
      else line.textContent = program.length ? `${program.length} step${program.length === 1 ? "" : "s"}. Press ▶ Run when you're ready.` : puzzle.loops ? "Tap an arrow, then a × button to repeat it." : "Tap the arrows to add steps, then press ▶ Run.";
    }

    async function go() {
      if (running) return;
      const result = L.run(puzzle, program);
      running = true;
      line.textContent = "Botty is off! 🤖";
      reveal(line); // on a phone, ▶ Run is below the board
      sync();
      for (let i = 0; i < result.path.length; i++) {
        draw(result.path[i], result.path.slice(0, i));
        await sleep(i === 0 ? 120 : 260);
      }
      running = false;
      const psst = result.outcome === "empty" ? "" : help(result.outcome);
      draw(result.path[result.path.length - 1], result.path.slice(0, -1)); // again, now with the hint
      sync();
      say(line, message(result) + psst);
      if (result.outcome === "goal") solved({ steps: program.length, best: puzzle.best, moves: L.moveCount(program) });
    }

    function message(r) {
      const n = program.length;
      const steps = `${n} step${n === 1 ? "" : "s"}`;
      if (r.outcome === "goal" && bugMode) return `Bug squashed! 🐛✅ Botty reached ${look.friend}. You debugged the program!`;
      if (bugMode && (r.outcome === "wall" || r.outcome === "edge")) {
        return `${r.outcome === "wall" ? `Bonk! ${look.wall}` : "Whoa! 🙀"} It went wrong on move ${r.move}. The mix-up is that step, or one before it. Tap a step to turn it, then Run again.`;
      }
      if (bugMode && r.outcome === "short") return `Botty stopped too early. One step points the wrong way: tap it to turn it.`;
      if (r.outcome === "goal") {
        const moves = L.moveCount(program);
        let text = `Yay! 🎉 Botty reached ${look.friend} in ${steps}.`;
        if (puzzle.loops && moves > n) text += ` Without loops that would be ${moves} steps!`;
        if (n > puzzle.best) text += ` Can you do it in ${puzzle.best}?`;
        return text;
      }
      if (r.outcome === "wall") return `Bonk! ${look.wall} Botty bumped into a ${look.obstacle} on move ${r.move}. That's a bug. Can you fix it?`;
      if (r.outcome === "edge") return `Whoa! 🙀 Botty nearly fell off the edge on move ${r.move}. That's a bug. Can you fix it?`;
      if (r.outcome === "short") return `Botty stopped, but ${look.friend} is still over there. Add more steps!`;
      return "Botty needs instructions first! Tap the arrows.";
    }

    const card = el(
      "div",
      { className: "widget robot" },
      el("h3", { textContent: TITLES[kind] || TITLES.first }),
      line,
      board,
      bugMode ? null : el("div", { className: "row-buttons moves" }, ...arrows, runBtn), // ▶ Run right under the board, however long the program grows
      repeats.length ? el("div", { className: "row-buttons" }, ...repeats) : null,
      list,
      bugMode ? el("div", { className: "row-buttons" }, runBtn, newBtn) : el("div", { className: "row-buttons" }, undoBtn, clearBtn, given ? null : newBtn)
    );
    build();
    change(bugMode ? freshBug() : []);
    return card;
  }

  const robot = (opts) => robotGame("first", opts);
  const robotLoop = (opts) => robotGame("loops", opts);
  const robotSecret = (opts) => robotGame("secret", opts);
  const bugHunt = (opts) => robotGame("bug", opts);
  const finale = (opts) => robotGame("finale", opts);

  /* ---------- Chapter 6: Botty's memory box (variables) ---------- */

  function memoryBox(opts) {
    const solved = (opts && opts.solved) || noop;
    const rand = (opts && typeof opts.rand === "function" && opts.rand) || Math.random;
    let puzzle = L.makeVarPuzzle(rand);
    let busy = false;

    const code = el("ol", { className: "var-code", "aria-label": "Botty's program" });
    const box = el("p", { className: "var-box", "aria-live": "polite" });
    const choices = el("div", { className: "row-buttons var-choices", role: "group", "aria-label": "Your answer" });
    const line = el("p", { className: "bot-line above", "aria-live": "polite" });
    const newBtn = el("button", { type: "button", className: "btn ghost small", textContent: "🔀 New program" });

    function showBox(value) {
      box.textContent = value === null ? `📦 ${puzzle.box.name}: ?` : `📦 ${puzzle.box.name}: ${value} ${puzzle.box.emoji.repeat(Math.min(value, L.MAX_BOX))}`;
    }

    function build() {
      busy = false;
      code.replaceChildren(...puzzle.lines.map((l) => el("li", { textContent: L.varLine(puzzle.box, l) })));
      showBox(null);
      line.textContent = `Botty runs these lines from top to bottom. What's in the ${puzzle.box.name} box at the end?`;
      choices.replaceChildren(...puzzle.choices.map((v) => {
        const b = el("button", { type: "button", className: "btn ghost small", textContent: String(v), "aria-label": `Answer ${v}` });
        b.addEventListener("click", () => answer(v));
        return b;
      }));
      card.puzzle = puzzle; // read-only hook for the browser tests
    }

    async function answer(v) {
      if (busy) return;
      busy = true;
      for (const b of $$(choices)) b.disabled = true;
      newBtn.disabled = true;
      const rows = Array.from(code.children);
      for (let i = 0; i < puzzle.lines.length; i++) {
        rows.forEach((row, k) => row.classList.toggle("now", k === i));
        showBox(puzzle.values[i]);
        await sleep(650);
      }
      rows.forEach((row) => row.classList.remove("now"));
      newBtn.disabled = false;
      if (v === puzzle.answer) {
        say(line, `Correct! ✅ The box holds ${puzzle.answer}. You tracked the variable like a real coder!`);
        solved({ answer: v });
      } else {
        say(line, `Not quite! The box ends up holding ${puzzle.answer}, not ${v}. Watch each line change it, then try a new program.`);
      }
    }
    const $$ = (node) => Array.from(node.querySelectorAll("button"));

    newBtn.addEventListener("click", () => {
      if (busy && newBtn.disabled) return;
      puzzle = L.makeVarPuzzle(rand);
      build();
    });

    const card = el(
      "div",
      { className: "widget var-card" },
      el("h3", { textContent: "Botty's memory box 📦" }),
      code,
      box,
      line,
      choices,
      el("div", { className: "row-buttons" }, newBtn)
    );
    build();
    return card;
  }

  /* ---------- Chapter 7: Botty's magic words (functions) ---------- */

  function magicWords(opts) {
    const solved = (opts && opts.solved) || noop;
    const rand = (opts && typeof opts.rand === "function" && opts.rand) || Math.random;
    let puzzle = L.makeFunctionPuzzle(rand);
    let busy = false;

    const def = el("p", { className: "fn-def" });
    const code = el("ol", { className: "var-code", "aria-label": "Botty's program" });
    const stage = el("p", { className: "fn-stage", "aria-live": "polite" });
    const choices = el("div", { className: "row-buttons var-choices", role: "group", "aria-label": "Your answer" });
    const line = el("p", { className: "bot-line above", "aria-live": "polite" });
    const newBtn = el("button", { type: "button", className: "btn ghost small", textContent: "🔀 New dance" });
    const buttons = () => Array.from(choices.querySelectorAll("button"));

    function build() {
      busy = false;
      const target = L.moveOf(puzzle.target);
      def.textContent = `🪄 ${puzzle.fn.name} = ${puzzle.fn.body.map(L.moveLabel).join(", ")}`;
      code.replaceChildren(...puzzle.program.map((step) => el("li", { textContent: step.call ? `🪄 ${puzzle.fn.name}` : L.moveLabel(step.move) })));
      stage.textContent = "💃 …";
      line.textContent = `How many times does Botty ${target.id} ${target.emoji} in this dance?`;
      choices.replaceChildren(...puzzle.choices.map((v) => {
        const b = el("button", { type: "button", className: "btn ghost small", textContent: String(v), "aria-label": `Answer ${v}` });
        b.addEventListener("click", () => answer(v));
        return b;
      }));
      card.puzzle = puzzle; // read-only hook for the browser tests
    }

    async function answer(v) {
      if (busy) return;
      busy = true;
      for (const b of buttons()) b.disabled = true;
      newBtn.disabled = true;
      const rows = Array.from(code.children);
      let done = [];
      for (let i = 0; i < puzzle.program.length; i++) {
        rows.forEach((row, k) => row.classList.toggle("now", k === i));
        const step = puzzle.program[i];
        for (const id of step.call ? puzzle.fn.body : [step.move]) {
          done = done.concat(L.moveOf(id).emoji);
          stage.textContent = `💃 ${done.join(" ")}`;
          await sleep(350);
        }
      }
      rows.forEach((row) => row.classList.remove("now"));
      newBtn.disabled = false;
      const target = L.moveOf(puzzle.target);
      if (v === puzzle.answer) {
        say(line, `Correct! ✅ Botty did ${puzzle.answer} × ${target.emoji}. You unpacked the magic word!`);
        solved({ answer: v });
      } else {
        say(line, `Not quite! Count the ${target.emoji}: it's ${puzzle.answer}. Every 🪄 ${puzzle.fn.name} brings its moves along. Try a new dance!`);
      }
    }

    newBtn.addEventListener("click", () => {
      if (newBtn.disabled) return;
      puzzle = L.makeFunctionPuzzle(rand);
      build();
    });

    const card = el(
      "div",
      { className: "widget var-card fn-card" },
      el("h3", { textContent: "Botty's magic words 🪄" }),
      def,
      code,
      stage,
      line,
      choices,
      el("div", { className: "row-buttons" }, newBtn)
    );
    build();
    return card;
  }

  /* ---------- Chapter 8: Botty's busy house (events) ---------- */

  function eventGame(opts) {
    const solved = (opts && opts.solved) || noop;
    const rand = (opts && typeof opts.rand === "function" && opts.rand) || Math.random;
    let puzzle = L.makeEventPuzzle(rand);
    let busy = false;

    const rules = el("div", { className: "event-rules" });
    const show = el("p", { className: "fn-stage", "aria-live": "polite" });
    const line = el("p", { className: "bot-line above", "aria-live": "polite" });
    const testBtn = el("button", { type: "button", className: "btn small", textContent: "▶ Test" });
    const newBtn = el("button", { type: "button", className: "btn ghost small", textContent: "🔀 New house" });

    function build() {
      rules.replaceChildren(...puzzle.events.map((e) => {
        const ev = L.EVENTS[e];
        const pick = el("button", { type: "button", className: "btn ghost small", textContent: L.ACTIONS[puzzle.handlers[e]], "aria-label": `When ${ev.text}, Botty will ${L.ACTIONS[puzzle.handlers[e]]}. Tap to change` });
        pick.addEventListener("click", () => {
          if (busy) return;
          puzzle.handlers[e] = L.cycle(puzzle.options, puzzle.handlers[e]);
          build();
        });
        return el("p", { className: "event-rule" }, el("span", { textContent: `When ${ev.emoji} ${ev.text}: ` }), pick);
      }));
      show.textContent = "🏠";
      line.textContent = "What should Botty do? Tap each answer to change it. Then press ▶ Test.";
      card.puzzle = puzzle; // read-only hook for the browser tests
    }

    async function test() {
      if (busy) return;
      busy = true;
      testBtn.disabled = true;
      newBtn.disabled = true;
      reveal(show); // what Botty does is shown at the bottom, what it says at the top
      const order = L.eventOrder(puzzle.events, rand);
      const result = L.fireEvents(puzzle.handlers, order);
      let firstWrong = null;
      for (const r of result.results) {
        const ev = L.EVENTS[r.event];
        show.textContent = `${ev.emoji} → ${L.ACTIONS[r.action]} ${r.ok ? "✅" : "❌"}`;
        if (!r.ok && !firstWrong) firstWrong = r;
        await sleep(700);
      }
      busy = false;
      testBtn.disabled = false;
      newBtn.disabled = false;
      if (result.ok) {
        say(line, "Ding dong, beep beep, pitter patter: Botty handled every event! 🎉");
        solved({ events: order.length });
      } else {
        say(line, `Oops! When ${L.EVENTS[firstWrong.event].text}, Botty tried to ${L.ACTIONS[firstWrong.action]}. Fix that one and test again.`);
      }
    }

    testBtn.addEventListener("click", test);
    newBtn.addEventListener("click", () => {
      if (busy) return;
      puzzle = L.makeEventPuzzle(rand);
      build();
    });

    const card = el(
      "div",
      { className: "widget var-card event-card" },
      el("h3", { textContent: "Botty's busy house 🏠" }),
      line,
      rules,
      show,
      el("div", { className: "row-buttons" }, testBtn, newBtn)
    );
    build();
    return card;
  }

  /* ---------- Chapter 9: Botty's sorting game (algorithms) ---------- */

  function sortGame(opts) {
    const solved = (opts && opts.solved) || noop;
    const rand = (opts && typeof opts.rand === "function" && opts.rand) || Math.random;
    let boxes = L.makeSortPuzzle(rand);
    let best = L.inversions(boxes);
    let swaps = 0;

    const row = el("div", { className: "sort-row", role: "group", "aria-label": "Tiffin boxes" });
    const line = el("p", { className: "bot-line", "aria-live": "polite" });
    const newBtn = el("button", { type: "button", className: "btn ghost small", textContent: "🔀 New jumble" });
    const sizes = [0, 1, 1.35, 1.7, 2.05, 2.4];

    function draw() {
      const done = L.isSorted(boxes);
      const parts = [];
      boxes.forEach((size, i) => {
        const box = el("span", { className: "sort-box", textContent: "🥡", "aria-label": `Box size ${size}` });
        box.style.fontSize = `min(${sizes[size]}rem, ${sizes[size] * 4.4}vw)`;
        const item = el("span", { className: "sort-item" }, box, el("small", { textContent: String(size) }));
        item.style.gridColumn = `${2 * i + 1} / span 2`;
        parts.push(item);
        if (i < boxes.length - 1) {
          const swap = el("button", { type: "button", className: "btn ghost small sort-swap", textContent: "⇄", "aria-label": `Swap boxes ${i + 1} and ${i + 2}`, disabled: done });
          swap.style.gridColumn = `${2 * i + 2} / span 2`;
          swap.addEventListener("click", () => {
            if (L.isSorted(boxes)) return;
            boxes = L.swapNeighbours(boxes, i);
            swaps++;
            draw();
            if (L.isSorted(boxes)) {
              say(line, swaps === best
                ? `Sorted in ${swaps} swaps, the fewest possible! 🏆 You followed an algorithm like a pro.`
                : `Sorted in ${swaps} swaps! 🎉 Could you do it in ${best}? Only swap boxes that are the wrong way round.`);
              solved({ swaps, best });
            } else {
              line.textContent = `${swaps} swap${swaps === 1 ? "" : "s"} so far. Keep going: smallest on the left!`;
            }
          });
          parts.push(swap);
        }
      });
      row.replaceChildren(...parts);
      card.boxes = boxes.slice(); // read-only hooks for the browser tests
      card.best = best;
    }

    newBtn.addEventListener("click", () => {
      boxes = L.makeSortPuzzle(rand);
      best = L.inversions(boxes);
      swaps = 0;
      line.textContent = "Tap ⇄ to swap two boxes. Smallest on the left, biggest on the right!";
      draw();
    });

    const card = el(
      "div",
      { className: "widget var-card sort-card" },
      el("h3", { textContent: "Botty's tiffin sort 🥡" }),
      el("p", { className: "hint", textContent: "Swap neighbours until the boxes go from smallest to biggest." }),
      row,
      el("div", { className: "row-buttons" }, newBtn),
      line
    );
    line.textContent = "Tap ⇄ to swap two boxes. Smallest on the left, biggest on the right!";
    draw();
    return card;
  }

  /* ---------- Chapter 12: moved letters (a Caesar cipher) ---------- */

  function letterGame(opts) {
    const solved = (opts && opts.solved) || noop;
    const rand = (opts && typeof opts.rand === "function" && opts.rand) || Math.random;
    let rounds = [];
    let at = 0;
    let found = 0; // letters read so far
    let wheel = 0; // the key a child tries when the real one is lost
    const goal = el("p", { className: "quiz-ask" });
    const line = el("p", { className: "bot-line", "aria-live": "polite" });
    const tiles = el("div", { className: "code-tiles" });
    const picks = el("div", { className: "code-picks", role: "group", "aria-label": "Letters" });
    const next = el("button", { type: "button", className: "btn small", hidden: true });
    const card = el("div", { className: "widget var-card letter-card" }, el("h3", { textContent: "Secret letters 🔑" }), goal, tiles, picks, line, next);
    const button = (text, label, press) => {
      const b = el("button", { type: "button", className: "code-pick", textContent: text, "aria-label": label });
      b.addEventListener("click", press);
      return b;
    };

    function drawTiles() {
      const { word, code, lost } = rounds[at];
      const plain = lost ? L.moveLetters(code, -wheel) : word;
      tiles.style.setProperty("--n", code.length);
      tiles.replaceChildren(...[...code].map((c, i) => el("span", { className: `code-tile${!lost && i === found ? " now" : ""}` }, el("small", { textContent: c }), el("strong", { textContent: lost || i < found ? plain[i] : "?" }))));
      return plain;
    }
    function draw() {
      const { code, key, lost, word } = rounds[at];
      const plain = drawTiles();
      if (lost) {
        const turn = (by) => () => {
          wheel = (wheel + by + 26) % 26;
          draw();
          picks.children[by < 0 ? 0 : 2].focus({ preventScroll: true });
          line.textContent = `Key ${wheel}: ${L.moveLetters(code, -wheel)}. Is that a word?`;
        };
        picks.replaceChildren(button("◀", "One key less", turn(-1)), el("span", { className: "code-key", textContent: `🔑 ${wheel}` }), button("▶", "One key more", turn(1)), button("📬 Read", "Read it out", () => {
          if (plain !== word) return say(line, `“${plain}”? Nobody in town knows that word. Try another key!`);
          finish(`The key was ${key}! It says ${word}. 🎉`);
        }));
        return;
      }
      picks.replaceChildren(...L.letterWindow(code[found]).map((c) => button(c, c, () => tap(c))));
    }
    function tap(c) {
      const { word, code, key } = rounds[at];
      const from = code[found];
      const back = `${key} step${key > 1 ? "s" : ""} back from ${from}`;
      if (c !== word[found]) return say(line, c === from ? `${from} is the secret letter. Go ${key} back from it!` : `Not ${c}. Count ${back}.`);
      found++;
      if (found === word.length) {
        drawTiles();
        return finish(`Yes! It says ${word}. 🎉`);
      }
      draw();
      picks.children[0].focus({ preventScroll: true });
      line.textContent = `Yes, ${from} was ${c}! ✅ Now ${code[found]}.`;
    }
    function finish(words) {
      for (const b of picks.querySelectorAll("button")) b.disabled = true;
      say(line, words);
      const last = at === rounds.length - 1;
      next.textContent = last ? "🔀 Play again" : "Next one ▶";
      next.hidden = false;
      reveal(next);
      if (last) solved();
    }
    function show() {
      const { code, key, lost } = rounds[at];
      card.round = rounds[at]; // read-only hook for the browser tests
      found = 0;
      wheel = 0;
      goal.textContent = `${at + 1} of ${rounds.length} · ${lost ? "Oh no, the key is lost! Turn it until you see a word." : `The key is ${key}: every letter moved ${key} forward. Go ${key} back!`}`;
      line.textContent = lost ? "Tap ▶ to try key 1." : `Start with ${code[0]}. Which letter comes ${key === 1 ? "just" : `${key} places`} before it?`;
      next.hidden = true;
      draw();
    }
    function begin() {
      rounds = L.letterRounds(rand);
      at = 0;
      show();
    }
    next.addEventListener("click", () => {
      at++;
      if (at < rounds.length) show();
      else begin();
      reveal(goal);
    });
    begin();
    return card;
  }

  /* ---------- Chapter 13: a page in a sorted book (binary search) ---------- */

  function findGame(opts) {
    const solved = (opts && opts.solved) || noop;
    const rand = (opts && typeof opts.rand === "function" && opts.rand) || Math.random;
    let rounds = [];
    let at = 0;
    let left = null;
    let looks = 0;
    const goal = el("p", { className: "quiz-ask" });
    const line = el("p", { className: "bot-line", "aria-live": "polite" });
    const book = el("div", { className: "find-book", role: "group", "aria-label": "Pages in ABC order" });
    const next = el("button", { type: "button", className: "btn small", hidden: true });
    const card = el("div", { className: "widget var-card find-card" }, el("h3", { textContent: "Grandma's recipe book 📖" }), goal, book, line, next);
    const many = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;

    function shut() { // pages that can't be it any more
      [...book.children].forEach((b, i) => { b.disabled = i < left.lo || i > left.hi; });
    }
    function open(i) {
      const { pages, want, looks: enough } = rounds[at];
      const page = pages[i], b = book.children[i];
      looks++;
      left = L.findStep(left, want, i);
      b.replaceChildren(el("small", { textContent: i + 1 }), page.emoji);
      b.setAttribute("aria-label", `Page ${i + 1}: ${page.name}`);
      b.classList.add(i === want ? "found" : "open");
      shut();
      if (i !== want) {
        const n = left.hi - left.lo + 1;
        book.children[left.lo].focus({ preventScroll: true });
        return say(line, `${page.name} ${page.emoji}! ${pages[want].name} comes ${want > i ? "after" : "before"} that. ${many(n, "page")} left.`);
      }
      b.disabled = true;
      say(line, `${page.name} ${page.emoji}! Found in ${many(looks, "look")}. 🎉 ${looks <= enough ? `And there were ${pages.length} pages!` : `Always tap the middle, and ${enough} are enough.`}`);
      const last = at === rounds.length - 1;
      next.textContent = last ? "🔀 Play again" : "A thicker book ▶";
      next.hidden = false;
      reveal(next);
      if (last) solved();
    }
    function show() {
      const { pages, want } = rounds[at];
      card.round = rounds[at]; // read-only hook for the browser tests
      left = { lo: 0, hi: pages.length - 1 };
      looks = 0;
      goal.textContent = `${at + 1} of ${rounds.length} · Find ${pages[want].name} ${pages[want].emoji} in ${pages.length} pages!`;
      line.textContent = `They go from ${pages[0].name[0]} to ${pages[pages.length - 1].name[0]}. Where will you open the book?`;
      book.replaceChildren(...pages.map((_, i) => {
        const b = el("button", { type: "button", className: "find-page", textContent: i + 1, "aria-label": `Page ${i + 1}, closed` });
        b.addEventListener("click", () => open(i));
        return b;
      }));
      next.hidden = true;
    }
    function begin() {
      rounds = L.findRounds(rand);
      at = 0;
      show();
    }
    next.addEventListener("click", () => {
      at++;
      if (at < rounds.length) show();
      else begin();
      reveal(goal);
    });
    begin();
    return card;
  }

  /* ---------- Chapter 11: Botty's lamps (binary) ---------- */

  function lampGame(opts) {
    const solved = (opts && opts.solved) || noop;
    const rand = (opts && typeof opts.rand === "function" && opts.rand) || Math.random;
    let rounds = [];
    let at = 0;
    let on = [];
    let taps = 0;
    const goal = el("p", { className: "quiz-ask" });
    const line = el("p", { className: "bot-line", "aria-live": "polite" });
    const next = el("button", { type: "button", className: "btn small", hidden: true });
    const lamps = L.LAMPS.map((worth, i) => {
      const b = el("button", { type: "button", className: "lamp" }, el("span", { className: "lamp-light", textContent: "💡", "aria-hidden": "true" }), el("strong", { textContent: String(worth) }), el("small"));
      b.addEventListener("click", () => flip(i));
      return b;
    });
    const card = el("div", { className: "widget var-card lamp-card" }, el("h3", { textContent: "Botty's lamps 💡" }), goal, el("div", { className: "lamps", role: "group", "aria-label": "Four lamps" }, ...lamps), line, next);

    function draw(done) {
      lamps.forEach((b, i) => {
        b.classList.toggle("on", on[i]);
        b.disabled = done;
        b.setAttribute("aria-pressed", String(on[i]));
        b.setAttribute("aria-label", `Lamp worth ${L.LAMPS[i]}, ${on[i] ? "on" : "off"}`);
        b.lastChild.textContent = on[i] ? "1" : "0";
      });
    }
    function show() {
      const r = rounds[at];
      card.round = r; // read-only hook for the browser tests
      on = L.LAMPS.map(() => false);
      taps = 0;
      goal.textContent = `${at + 1} of ${rounds.length} · ${r.letter ? `The letter ${r.letter} is number ${r.n}. Show ${r.n}!` : `Show the number ${r.n}!`}`;
      line.textContent = "Tap a lamp to switch it on or off.";
      next.hidden = true;
      draw(false);
    }
    function flip(i) {
      const { n, word, letter, last } = rounds[at];
      on[i] = !on[i];
      taps++;
      const sum = L.lampSum(on);
      const parts = L.LAMPS.filter((_, k) => on[k]).join(" + ");
      draw(sum === n);
      if (sum !== n) {
        const help = taps > 5 ? " Start with the biggest lamp that isn't too big." : "";
        return say(line, sum < n ? `${sum ? `That makes ${sum}. ` : "All dark! "}You need ${n - sum} more.${help}` : `That makes ${sum}: ${sum - n} too many. Switch something off.${help}`);
      }
      say(line, `Yes! ✅ ${parts === String(n) ? `Just the ${n}` : `${parts} = ${n}`}. Botty writes it ${L.lampBits(n)}.${letter ? (last ? ` And the word is ${word}! 🎉` : ` That's ${letter}. One more letter!`) : ""}`);
      next.textContent = last ? "🔀 Play again" : "Next ▶";
      next.hidden = false;
      reveal(next);
      if (last) solved();
    }
    function begin() {
      rounds = L.lampRounds(rand);
      at = 0;
      show();
    }
    next.addEventListener("click", () => {
      at++;
      if (at < rounds.length) show();
      else begin();
      reveal(goal);
    });
    begin();
    return card;
  }

  /* ---------- Chapter 4: Botty's weather rule (if / else) ---------- */

  function ruleGame(kind, opts) {
    const solved = (opts && opts.solved) || noop;
    const rand = (opts && typeof opts.rand === "function" && opts.rand) || Math.random;
    const spec = L.RULE_KINDS[kind];
    let rule = { branches: spec.start.branches.map((b) => ({ ...b })), otherwise: spec.start.otherwise };
    let running = false;

    const weatherText = (w) => `${L.WEATHER[w]} ${w}`;
    const itemText = (t) => `${L.ITEMS[t]} ${t}`;
    const items = Object.keys(L.ITEMS);
    const parts = []; // every tappable part, so they can be locked while testing

    function part(text, label, onTap) {
      const b = el("button", { type: "button", className: "btn ghost small rule-part", textContent: text, "aria-label": label });
      b.addEventListener("click", () => {
        if (running) return;
        onTap(b);
        results.replaceChildren();
        line.textContent = "Rule changed. Press ▶ Test the rule!";
        reveal(line);
      });
      parts.push(b);
      return b;
    }

    const lines = rule.branches.map((branch, i) => {
      const n = i + 1;
      const cond = part(weatherText(branch.when), `Line ${n} weather: ${branch.when}. Tap to change.`, (b) => {
        branch.when = L.cycle(spec.weathers, branch.when);
        b.textContent = weatherText(branch.when);
        b.setAttribute("aria-label", `Line ${n} weather: ${branch.when}. Tap to change.`);
      });
      const take = part(itemText(branch.take), `Line ${n} Botty takes: ${branch.take}. Tap to change.`, (b) => {
        branch.take = L.cycle(items, branch.take);
        b.textContent = itemText(branch.take);
        b.setAttribute("aria-label", `Line ${n} Botty takes: ${branch.take}. Tap to change.`);
      });
      return el("p", { className: "rule-line" }, el("strong", { className: "kw", textContent: i === 0 ? "IF" : "ELSE IF" }), " it's ", cond, " → take ", take);
    });
    const otherwise = part(itemText(rule.otherwise), `Else Botty takes: ${rule.otherwise}. Tap to change.`, (b) => {
      rule.otherwise = L.cycle(items, rule.otherwise);
      b.textContent = itemText(rule.otherwise);
      b.setAttribute("aria-label", `Else Botty takes: ${rule.otherwise}. Tap to change.`);
    });
    lines.push(el("p", { className: "rule-line" }, el("strong", { className: "kw", textContent: "ELSE" }), " → take ", otherwise));

    const results = el("ol", { className: "rule-days", "aria-label": "Test days" });
    const line = el("p", { className: "bot-line", "aria-live": "polite", textContent: "Tap the parts of the rule to change them." });
    const test = el("button", { type: "button", className: "btn small", textContent: "▶ Test the rule" });
    test.addEventListener("click", go);

    async function go() {
      if (running) return;
      running = true;
      for (const b of parts.concat(test)) b.disabled = true;
      const { results: days, ok } = L.checkRule(rule, L.makeDays(kind, rand));
      results.replaceChildren();
      for (let i = 0; i < days.length; i++) {
        const d = days[i];
        results.append(el("li", { className: d.ok ? "ok" : "bad", textContent: `Day ${i + 1}: ${weatherText(d.weather)} → Botty takes ${itemText(d.take)} ${d.ok ? "✅" : "❌ " + d.oops}` }));
        reveal(results);
        await sleep(350);
      }
      running = false;
      for (const b of parts.concat(test)) b.disabled = false;
      const bad = days.filter((d) => !d.ok).length;
      say(line, ok ? "Perfect rule! 🎉 Botty brought the right thing every single day." : `Botty got ${bad} day${bad === 1 ? "" : "s"} wrong. Fix the rule and test again!`);
      if (ok) solved();
    }

    const card = el(
      "div",
      { className: "widget rule" },
      el("h3", { textContent: kind === "ifElseIf" ? "Botty's windy-day rule 🌬️" : "Botty's weather rule 🌦️" }),
      el("p", { className: "hint", textContent: "Tap a part to change it. Then test the rule on four random days." }),
      ...lines,
      el("div", { className: "row-buttons" }, test),
      line,
      results
    );
    card.rule = rule; // read-only hook for the browser tests
    return card;
  }

  const ifElse = (opts) => ruleGame("ifElse", opts);
  const ifElseIf = (opts) => ruleGame("ifElseIf", opts);

  root.IdlyGames = { recipe, robot, robotLoop, robotSecret, bugHunt, memoryBox, magicWords, eventGame, sortGame, finale, lampGame, letterGame, findGame, ifElse, ifElseIf, el };
})(typeof window !== "undefined" ? window : undefined);
