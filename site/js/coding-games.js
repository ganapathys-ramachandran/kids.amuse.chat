// Game cards for the Coding lesson: the dosa recipe and Botty the robot.
// Builds the DOM with createElement/textContent only. Exposes root.IdlyGames for chat.js.
(function (root) {
  "use strict";
  const L = root.CodingLogic;
  const reduceMotion = root.matchMedia && root.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, reduceMotion ? 0 : ms));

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

  function say(line, text) {
    line.textContent = text;
    line.classList.remove("pop");
    void line.offsetWidth; // restart the animation
    line.classList.add("pop");
  }

  /* ---------- Level 1: make a dosa, step by step ---------- */

  function recipe() {
    let done = 0;
    const steps = el("ol", { className: "recipe-done", "aria-label": "Your program" });
    const line = el("p", { className: "bot-line", "aria-live": "polite", textContent: "Tap the first step." });
    const pile = el("div", { className: "row-buttons recipe-pile" });
    const again = el("button", { type: "button", className: "btn small", textContent: "Make another dosa", hidden: true });

    function build() {
      done = 0;
      steps.replaceChildren();
      again.hidden = true;
      line.textContent = "Tap the first step.";
      pile.replaceChildren(
        ...L.RECIPE_JUMBLED.map((i) => {
          const b = el("button", { type: "button", className: "btn ghost small", textContent: L.RECIPE[i], "data-step": String(i) });
          b.addEventListener("click", () => {
            if (b.disabled) return;
            if (!L.isNextStep(done, i)) {
              say(line, done === 0 ? "Hmm, not yet! What has to happen first? 🤔" : "Hmm, not yet! What has to happen before that? 🤔");
              return;
            }
            done++;
            b.disabled = true;
            b.hidden = true;
            steps.append(el("li", { textContent: L.RECIPE[i] }));
            if (done === L.RECIPE.length) {
              say(line, "Perfect dosa! 🥞 Five steps in the right order. That's a program!");
              again.hidden = false;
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

  /* ---------- Levels 2 and 3: program Botty the robot ---------- */

  function robotGame(puzzleName) {
    const puzzle = L.PUZZLES[puzzleName];
    let program = [];
    let running = false;

    const cells = [];
    const board = el("div", { className: "robot-grid", role: "img" });
    board.setAttribute("aria-label", describe());
    for (let y = 0; y < puzzle.size; y++) {
      for (let x = 0; x < puzzle.size; x++) {
        const cell = el("span", { className: "cell" });
        if (L.isWall(puzzle, x, y)) cell.classList.add("wall");
        cells.push(cell);
        board.append(cell);
      }
    }

    const list = el("ol", { className: "robot-program", "aria-label": "Your program" });
    const line = el("p", { className: "bot-line", "aria-live": "polite" });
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
    runBtn.addEventListener("click", go);
    undoBtn.addEventListener("click", () => change(L.undo(program)));
    clearBtn.addEventListener("click", () => change([]));

    function describe() {
      const where = ([x, y]) => `row ${y + 1}, column ${x + 1}`;
      return `${puzzle.size} by ${puzzle.size} grid. Botty the robot is at ${where(puzzle.start)}. Idly is at ${where(puzzle.goal)}. Tiffin towers at ${puzzle.walls.map(where).join("; ")}.`;
    }

    function draw(at, trail) {
      cells.forEach((cell, i) => {
        const x = i % puzzle.size;
        const y = Math.floor(i / puzzle.size);
        const here = at[0] === x && at[1] === y;
        const goal = puzzle.goal[0] === x && puzzle.goal[1] === y;
        cell.classList.toggle("bot", here);
        cell.classList.toggle("goal", goal);
        cell.classList.toggle("trail", trail.some(([tx, ty]) => tx === x && ty === y) && !here);
        if (here) cell.textContent = "🤖";
        else if (goal) cell.replaceChildren(el("span", { className: "face face-idly", "aria-hidden": "true" }, el("span"), el("span")));
        else cell.textContent = L.isWall(puzzle, x, y) ? "🍱" : "";
      });
    }

    function sync() {
      list.replaceChildren(...program.map((b) => el("li", { textContent: L.blockLabel(b) })));
      if (!program.length) list.append(el("li", { className: "empty", textContent: "No steps yet" }));
      const full = program.length >= L.MAX_BLOCKS;
      for (const b of arrows) b.disabled = running || full;
      for (const b of repeats) b.disabled = running || !program.length;
      runBtn.disabled = running;
      undoBtn.disabled = running || !program.length;
      clearBtn.disabled = running || !program.length;
      return full;
    }

    function change(next) {
      if (running) return;
      program = next;
      draw(puzzle.start, []);
      if (sync()) say(line, "That's all the steps Botty can remember! Try a shorter program.");
      else line.textContent = program.length ? `${program.length} step${program.length === 1 ? "" : "s"}. Press ▶ Run when you're ready.` : "Tap the arrows to build a program.";
    }

    async function go() {
      if (running) return;
      const result = L.run(puzzle, program);
      running = true;
      sync();
      for (let i = 0; i < result.path.length; i++) {
        draw(result.path[i], result.path.slice(0, i));
        await sleep(i === 0 ? 120 : 260);
      }
      running = false;
      sync();
      say(line, message(result));
    }

    function message(r) {
      const n = program.length;
      const steps = `${n} step${n === 1 ? "" : "s"}`;
      if (r.outcome === "goal") {
        const moves = L.moveCount(program);
        let text = `Yay! 🎉 Botty reached Idly in ${steps}.`;
        if (puzzle.loops && moves > n) text += ` Without loops that would be ${moves} steps!`;
        if (n > puzzle.best) text += ` Can you do it in ${puzzle.best}?`;
        return text;
      }
      if (r.outcome === "wall") return `Bonk! 🍱 Botty bumped a tiffin tower on move ${r.move}. That's a bug. Can you fix it?`;
      if (r.outcome === "edge") return `Whoa! 🙀 Botty nearly fell off the edge on move ${r.move}. That's a bug. Can you fix it?`;
      if (r.outcome === "short") return "Botty stopped, but Idly is still over there. Add more steps!";
      return "Botty needs instructions first! Tap the arrows.";
    }

    draw(puzzle.start, []);
    change([]);
    return el(
      "div",
      { className: "widget robot" },
      el("h3", { textContent: puzzle.loops ? "Botty and the long garden 🌳" : "Botty's big delivery 🤖" }),
      el("p", { className: "hint", textContent: puzzle.loops ? "Tap an arrow, then a × button to repeat it." : "Tap the arrows to add steps, then press Run." }),
      board,
      el("div", { className: "row-buttons" }, ...arrows),
      repeats.length ? el("div", { className: "row-buttons" }, ...repeats) : null,
      list,
      el("div", { className: "row-buttons" }, runBtn, undoBtn, clearBtn),
      line
    );
  }

  const robot = () => robotGame("first");
  const robotLoop = () => robotGame("loops");

  root.IdlyGames = { recipe, robot, robotLoop, el };
})(typeof window !== "undefined" ? window : undefined);
