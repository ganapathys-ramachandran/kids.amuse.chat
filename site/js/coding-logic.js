// Pure logic for the Coding lesson: the dosa recipe and the robot grid. No DOM.
// Loaded in the browser (root.CodingLogic) and by Node tests.
(function (root) {
  "use strict";

  /* ---------- Level 1: put the dosa recipe in order ---------- */

  const RECIPE = Object.freeze(["Heat the pan 🔥", "Pour the batter 🥣", "Spread it round 🌀", "Cook till golden ⏳", "Flip and serve 🍽️"]);
  // The jumbled order the steps are shown in. Fixed, so every child (and every test) sees the same puzzle.
  const RECIPE_JUMBLED = Object.freeze([2, 4, 0, 3, 1]);

  // `done` correct steps so far; is `step` (an index into RECIPE) the next one?
  const isNextStep = (done, step) => Number.isInteger(step) && step === done && step >= 0 && step < RECIPE.length;

  /* ---------- Levels 2 and 3: program the robot ---------- */

  const DIRS = Object.freeze({
    up: Object.freeze([0, -1]),
    down: Object.freeze([0, 1]),
    left: Object.freeze([-1, 0]),
    right: Object.freeze([1, 0]),
  });
  const ARROWS = Object.freeze({ up: "⬆️", down: "⬇️", left: "⬅️", right: "➡️" });
  const MAX_BLOCKS = 12; // how many steps the robot can remember
  const MAX_TIMES = 4; // biggest repeat

  const freezeAll = (p) => Object.freeze({ ...p, start: Object.freeze(p.start), goal: Object.freeze(p.goal), walls: Object.freeze(p.walls.map(Object.freeze)) });

  // [x, y] with x across (0 = left) and y down (0 = top).
  const PUZZLES = Object.freeze({
    // Chapter 2: steer round two tiffin towers. Shortest program: down, down, right, right, right.
    first: freezeAll({ size: 5, start: [0, 0], goal: [3, 2], walls: [[1, 0], [1, 1]], loops: false, best: 5 }),
    // Chapter 3: the long garden. Shortest program with loops: down ×4, right ×4.
    loops: freezeAll({ size: 5, start: [0, 0], goal: [4, 4], walls: [[1, 0], [1, 1], [1, 2], [1, 3]], loops: true, best: 2 }),
  });

  const has = (obj, key) => typeof key === "string" && Object.prototype.hasOwnProperty.call(obj, key);
  const isBlock = (b) => !!b && typeof b === "object" && has(DIRS, b.dir) && Number.isInteger(b.times) && b.times >= 1 && b.times <= MAX_TIMES;
  const isWall = (puzzle, x, y) => puzzle.walls.some(([wx, wy]) => wx === x && wy === y);
  const moveCount = (program) => program.reduce((n, b) => n + (isBlock(b) ? b.times : 0), 0);

  // Run a program. The robot stops when it reaches the idli, bumps a wall, or would leave the grid.
  //   outcome: "goal" | "wall" | "edge" | "short" (ran out of steps) | "empty" | "bad" (not a real block)
  //   path: every square visited, starting square first. move: 1-based move where it stopped.
  function run(puzzle, program) {
    let [x, y] = puzzle.start;
    const path = [[x, y]];
    let move = 0;
    if (!Array.isArray(program) || program.length === 0) return { outcome: "empty", path, move };
    if (program.length > MAX_BLOCKS) return { outcome: "bad", path, move };
    for (const block of program) {
      if (!isBlock(block)) return { outcome: "bad", path, move };
      const [dx, dy] = DIRS[block.dir];
      for (let i = 0; i < block.times; i++) {
        move++;
        const nx = x + dx;
        const ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= puzzle.size || ny >= puzzle.size) return { outcome: "edge", path, move };
        if (isWall(puzzle, nx, ny)) return { outcome: "wall", path, move };
        x = nx;
        y = ny;
        path.push([x, y]);
        if (x === puzzle.goal[0] && y === puzzle.goal[1]) return { outcome: "goal", path, move };
      }
    }
    return { outcome: "short", path, move };
  }

  // Add a step: a new block, or (with loops) bump the repeat count of the last block.
  function addStep(program, dir) {
    if (!has(DIRS, dir) || program.length >= MAX_BLOCKS) return program;
    return program.concat([{ dir, times: 1 }]);
  }
  function setRepeat(program, times) {
    if (!program.length || !Number.isInteger(times) || times < 1 || times > MAX_TIMES) return program;
    return program.slice(0, -1).concat([{ dir: program[program.length - 1].dir, times }]);
  }
  const undo = (program) => program.slice(0, -1);

  // "⬇️ down ×4" style label for a block.
  const blockLabel = (b) => `${ARROWS[b.dir]} ${b.dir}` + (b.times > 1 ? ` ×${b.times}` : "");

  const api = {
    RECIPE, RECIPE_JUMBLED, isNextStep,
    DIRS, ARROWS, MAX_BLOCKS, MAX_TIMES, PUZZLES,
    isBlock, isWall, moveCount, run, addStep, setRepeat, undo, blockLabel,
  };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.CodingLogic = api;
})(typeof window !== "undefined" ? window : undefined);
