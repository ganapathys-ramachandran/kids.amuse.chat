// Three in a row: the rules and Botty, without a page. Squares 0..8 go left to right, top to bottom; players are 0 and 1.
(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.ThreeLogic = api;
})(typeof window !== "undefined" ? window : this, function () {
  "use strict";
  // How often Botty sees that it can win, or that a square must be blocked. Even the Advanced one never looks out for two chances at once, so there is a way to win.
  const LEVELS = {
    easy: { label: "🌱 Beginner", sees: 0.35 },
    full: { label: "🌳 Advanced", sees: 1 },
  };
  const LINES = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]];

  const newGame = (first = 0) => ({ cells: Array(9).fill(null), turn: first });
  const free = (cells) => cells.flatMap((c, i) => (c === null ? [i] : []));
  const lineOf = (cells) => LINES.find(([a, b, c]) => cells[a] !== null && cells[a] === cells[b] && cells[a] === cells[c]) || null;
  const over = (s) => Boolean(lineOf(s.cells)) || !free(s.cells).length;
  const put = (cells, i, who) => cells.map((c, k) => (k === i ? who : c));

  function play(state, i) {
    if (over(state) || state.cells[i] !== null) return state;
    return { cells: put(state.cells, i, state.turn), turn: 1 - state.turn };
  }

  // The squares that would finish a line for this player, now.
  const wins = (cells, who) => free(cells).filter((i) => lineOf(put(cells, i, who)));
  // The squares that would leave this player with two ways to win at once.
  const forks = (cells, who) => free(cells).filter((i) => wins(put(cells, i, who), who).length > 1);

  // How well the player to move can do if both play perfectly: 1 wins, 0 nobody, -1 loses.
  function worth(cells, who) {
    if (lineOf(cells)) return -1; // the other one has just finished a line
    const left = free(cells);
    if (!left.length) return 0;
    let top = -1;
    for (const i of left) {
      top = Math.max(top, -worth(put(cells, i, who), 1 - who));
      if (top === 1) break;
    }
    return top;
  }

  // The best square for the player to move, and why: win, block, fork, middle or safe.
  function hint({ cells, turn }) {
    const win = wins(cells, turn);
    if (win.length) return { at: win[0], why: "win" };
    const block = wins(cells, 1 - turn);
    if (block.length) return { at: block[0], why: "block" };
    const fork = forks(cells, turn);
    if (fork.length) return { at: fork[0], why: "fork" };
    if (cells[4] === null) return { at: 4, why: "middle" };
    const left = free(cells);
    let at = left[0];
    let top = -2;
    for (const i of left) {
      const w = -worth(put(cells, i, turn), 1 - turn);
      if (w > top) [at, top] = [i, w];
    }
    return { at, why: "safe" };
  }

  // Botty's move: wins or blocks if it sees that, else any square.
  function pick({ cells, turn }, level, rand) {
    const any = (list) => list[Math.min(list.length - 1, Math.floor(rand() * list.length))];
    for (const list of [wins(cells, turn), wins(cells, 1 - turn)]) if (list.length && rand() < LEVELS[level].sees) return any(list);
    return any(free(cells));
  }

  return { LEVELS, LINES, newGame, free, lineOf, over, play, wins, forks, worth, hint, pick };
});
