// Botty's maze runs: endless fresh mazes that get harder, with stars for the fewest steps.
// Uses the shared robot game (shared/coding-games.js) and maze maker (shared/coding-logic.js).
(function (root) {
  "use strict";
  const G = root.GamesLogic;
  const { el, rand, starsText, say } = root.GamesUI;
  const L = root.CodingLogic;
  const robots = { first: root.IdlyGames.robot, loops: root.IdlyGames.robotLoop, secret: root.IdlyGames.robotSecret };

  const stage = document.getElementById("game");
  const tally = el("p", { className: "tally", "aria-live": "polite" });
  const best = []; // best stars per maze, while the page is open
  let level = 1;

  const total = () => best.reduce((a, b) => a + (b || 0), 0);
  function showTally() {
    tally.textContent = `Maze ${level} · ${total()} star${total() === 1 ? "" : "s"} so far`;
  }

  function play() {
    const kind = G.mazeKind(level);
    const result = el("p", { className: "bot-line result", "aria-live": "polite", textContent: "Get Botty to Idly. Fewest steps = ⭐⭐⭐" });
    const next = el("button", { type: "button", className: "btn", textContent: "Next maze ▶", hidden: true });
    next.addEventListener("click", () => {
      level += 1;
      play();
    });
    const card = robots[kind]({
      rand,
      solved(info) {
        const stars = G.mazeStars(info && info.steps, info && info.best);
        best[level - 1] = Math.max(best[level - 1] || 0, stars);
        showTally();
        root.GamesUI.celebrate();
        say(result, stars === 3 ? `${starsText(3)} Perfect! The fewest steps possible.` : `${starsText(stars)} Solved! Can you do it in ${info.best}?`);
        next.hidden = false;
        root.GamesUI.inSight(next); // it comes below the maze
      },
    });
    const hint = kind === "first" ? "" : kind === "loops" ? "New: loops! Tap an arrow, then ×2, ×3 or ×4." : "Big tunnels now. Use loops to keep it short.";
    const parts = [card, hint ? el("p", { className: "hint", textContent: hint }) : null, result, el("div", { className: "row-buttons" }, next, btn("🍱 Build my own", build, " ghost"))];
    stage.replaceChildren(...parts.filter(Boolean));
    showTally();
  }

  function btn(text, act, more) {
    const b = el("button", { type: "button", className: "btn" + (more || ""), textContent: text });
    b.addEventListener("click", act);
    return b;
  }

  /* A maze of the child's own: tap the squares to put tiffin boxes there, then hand it to somebody to solve. */
  const boxes = []; // kept while the page is open, so a maze can be changed
  function build() {
    tally.textContent = "My own maze";
    const line = el("p", { className: "bot-line above", "aria-live": "polite" });
    const board = el("div", { className: "robot-grid", role: "group", "aria-label": "Your maze" });
    const ready = btn("🙋 Who can solve it?", () => hand(L.ownMaze(boxes)), " small");
    const clear = btn("Clear", () => {
      boxes.length = 0;
      draw();
      board.querySelector("button").focus({ preventScroll: true });
    }, " ghost small");
    const { size, start, goal } = L.ownMaze([]);
    const at = (x, y) => boxes.findIndex(([bx, by]) => bx === x && by === y);
    const cells = [];
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const is = ([a, b]) => a === x && b === y;
        if (is(start)) board.append(el("span", { className: "cell bot", role: "img", "aria-label": "Botty", textContent: "🤖" }));
        else if (is(goal)) board.append(el("span", { className: "cell goal", role: "img", "aria-label": "Idly" }, el("span", { className: "face face-idly", "aria-hidden": "true" }, el("span"), el("span"))));
        else {
          const cell = el("button", { type: "button", className: "cell", "aria-label": `Tiffin box in row ${y + 1}, column ${x + 1}` });
          cell.addEventListener("click", () => {
            const i = at(x, y);
            if (i < 0) boxes.push([x, y]);
            else boxes.splice(i, 1);
            draw();
          });
          cells.push([cell, x, y]);
          board.append(cell);
        }
      }
    }
    function draw() {
      for (const [cell, x, y] of cells) {
        const on = at(x, y) >= 0;
        cell.classList.toggle("wall", on);
        cell.setAttribute("aria-pressed", String(on));
        cell.textContent = on ? "🍱" : "";
      }
      const { moves } = L.ownMaze(boxes);
      ready.disabled = moves === null || !boxes.length;
      clear.disabled = !boxes.length;
      line.textContent = !boxes.length ? "Tap the squares to put tiffin boxes in Botty's way!"
        : moves === null ? "Oh no, Botty can't get through! Take a box away. 🍱"
        : moves > 8 ? `Ooh, twisty! Botty has to walk ${moves} squares. 🌀`
        : `Botty walks ${moves} squares. Can you make the way longer?`;
    }
    stage.replaceChildren(el("div", { className: "widget robot maker" }, line, board, el("div", { className: "row-buttons" }, ready, clear)), el("div", { className: "row-buttons" }, btn("🤖 Botty's mazes", play, " ghost")));
    draw();
    root.GamesUI.inSight(line);
    root.GamesUI.showBoard(); // on a phone turned sideways the board is as tall as the screen
  }
  // …and somebody else has a go. Their stars don't join the child's own.
  function hand(puzzle) {
    const result = el("p", { className: "bot-line result", "aria-live": "polite", textContent: "Hand it over! Can they get Botty to Idly?" });
    const card = root.IdlyGames[puzzle.loops ? "robotLoop" : "robot"]({
      puzzle,
      solved(info) {
        const stars = G.mazeStars(info.steps, info.best);
        root.GamesUI.celebrate();
        say(result, stars === 3 ? `${starsText(3)} Perfect! Now make it harder!` : `${starsText(stars)} Solved! Can you do it in ${info.best}?`);
        root.GamesUI.inSight(result);
      },
    });
    stage.replaceChildren(card, result, el("div", { className: "row-buttons" }, btn("🍱 Change my maze", build), btn("🤖 Botty's mazes", play, " ghost")));
    root.GamesUI.inSight(card.querySelector(".bot-line"));
    root.GamesUI.showBoard();
  }

  stage.before(tally);
  play();
  root.MazeGame = { level: () => level, total }; // read-only hooks for the browser tests
})(typeof window !== "undefined" ? window : undefined);
