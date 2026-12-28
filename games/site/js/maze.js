// Botty's maze runs: endless fresh mazes that get harder, with stars for the fewest steps.
// Uses the shared robot game (shared/coding-games.js) and maze maker (shared/coding-logic.js).
(function (root) {
  "use strict";
  const G = root.GamesLogic;
  const { el, rand, starsText, say } = root.GamesUI;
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
        next.scrollIntoView({ block: "nearest" }); // it comes below the maze
      },
    });
    const hint = kind === "first" ? "" : kind === "loops" ? "New: loops! Tap an arrow, then ×2, ×3 or ×4." : "Big tunnels now. Use loops to keep it short.";
    const parts = [card, hint ? el("p", { className: "hint", textContent: hint }) : null, result, el("div", { className: "row-buttons" }, next)];
    stage.replaceChildren(...parts.filter(Boolean));
    showTally();
  }

  stage.before(tally);
  play();
  root.MazeGame = { level: () => level, total }; // read-only hooks for the browser tests
})(typeof window !== "undefined" ? window : undefined);
