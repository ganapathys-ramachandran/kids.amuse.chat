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

  /* ---------- Fresh mazes every time ---------- */

  const inside = (p, x, y) => x >= 0 && y >= 0 && x < p.size && y < p.size;
  const same = (a, b) => a[0] === b[0] && a[1] === b[1];

  // The program with the fewest blocks that reaches the goal, or null if there's none. Each block is
  // one direction, repeated 1 to MAX_TIMES times (1 time only without loops). Breadth-first search
  // over squares, so the first program found is a shortest one.
  function solve(puzzle) {
    const maxTimes = puzzle.loops ? MAX_TIMES : 1;
    const key = ([x, y]) => x * 100 + y;
    const prev = new Map([[key(puzzle.start), null]]);
    const queue = [puzzle.start];
    while (queue.length) {
      const at = queue.shift();
      if (same(at, puzzle.goal)) {
        const program = [];
        for (let k = key(at); prev.get(k); k = prev.get(k).from) program.unshift(prev.get(k).block);
        return program;
      }
      for (const dir of Object.keys(DIRS)) {
        const [dx, dy] = DIRS[dir];
        for (let t = 1; t <= maxTimes; t++) {
          const next = [at[0] + dx * t, at[1] + dy * t];
          if (!inside(puzzle, ...next) || isWall(puzzle, ...next)) break;
          if (prev.has(key(next))) continue;
          prev.set(key(next), { from: key(at), block: { dir, times: t } });
          queue.push(next);
          if (same(next, puzzle.goal)) break; // the robot stops on the goal
        }
      }
    }
    return null;
  }

  // Seeded random numbers (mulberry32), so a maze can be replayed in tests.
  function seeded(seed) {
    let a = seed >>> 0;
    return () => {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  const pickInt = (rand, n) => Math.min(n - 1, Math.floor(rand() * n));

  // Turn and/or flip a puzzle, so the same idea looks different.
  function transform(p, turns, flip) {
    const n = p.size - 1;
    const one = ([x, y]) => {
      let [a, b] = flip ? [n - x, y] : [x, y];
      for (let i = 0; i < turns; i++) [a, b] = [n - b, a];
      return [a, b];
    };
    return { ...p, start: one(p.start), goal: one(p.goal), walls: p.walls.map(one) };
  }

  // Maze recipes: how big, how many walls, how long the shortest route must be.
  const KINDS = Object.freeze({
    first: Object.freeze({ size: 5, walls: [3, 5], loops: false, moves: [5, 7] }), // Chapter 2
    loops: Object.freeze({ size: 5, loops: true }), // Chapter 3: the long corridor, turned or flipped
    secret: Object.freeze({ size: 6, walls: [8, 11], loops: true, moves: [9, 13], blocks: [4, 7] }), // the secret tunnel
  });

  function movesOf(puzzle) {
    const program = solve({ ...puzzle, loops: false });
    return program ? program.length : null;
  }

  // A fresh, solvable maze. `best` is the fewest steps (blocks) a program needs.
  function makeMaze(kind, rand) {
    const r = typeof rand === "function" ? rand : Math.random;
    const recipe = KINDS[kind] || KINDS.first;
    if (recipe === KINDS.loops) {
      const p = transform(PUZZLES.loops, pickInt(r, 4), r() < 0.5);
      return freezeAll({ ...p, best: solve(p).length });
    }
    for (let attempt = 0; attempt < 400; attempt++) {
      const size = recipe.size;
      const corners = [[0, 0], [size - 1, 0], [0, size - 1], [size - 1, size - 1]];
      const start = corners[pickInt(r, 4)];
      const goal = [pickInt(r, size), pickInt(r, size)];
      if (Math.abs(goal[0] - start[0]) + Math.abs(goal[1] - start[1]) < 3) continue;
      const count = recipe.walls[0] + pickInt(r, recipe.walls[1] - recipe.walls[0] + 1);
      const walls = [];
      while (walls.length < count) {
        const w = [pickInt(r, size), pickInt(r, size)];
        if (!same(w, start) && !same(w, goal) && !walls.some((x) => same(x, w))) walls.push(w);
      }
      const p = { size, start, goal, walls, loops: recipe.loops };
      const moves = movesOf(p);
      if (moves === null || moves < recipe.moves[0] || moves > recipe.moves[1]) continue;
      const best = solve(p).length;
      if (recipe.blocks && (best < recipe.blocks[0] || best > recipe.blocks[1])) continue;
      return freezeAll({ ...p, best });
    }
    // Practically never reached; the hand-made puzzles are always a safe fallback.
    return kind === "secret" ? PUZZLES.loops : PUZZLES.first;
  }

  // A maze a child built: Botty in the top corner, the friend in the opposite one, walls wherever they like. `moves` is how
  // many squares the shortest way is, or null when there's no way through. A long way gets the × buttons.
  const OWN = Object.freeze({ size: 5, start: [0, 0], goal: [4, 4] });
  function ownMaze(walls) {
    const p = { ...OWN, walls: walls.map((w) => w.slice()), loops: false };
    const moves = movesOf(p);
    const loops = moves > 8;
    const best = moves === null ? null : solve({ ...p, loops }).length;
    return freezeAll({ ...p, start: OWN.start.slice(), goal: OWN.goal.slice(), loops, moves, best });
  }

  /* ---------- Chapter 5: the bug hunt ---------- */

  // Botty's program for a maze, with exactly one wrong step: the shortest step-by-step route with one
  // direction changed so that Botty no longer reaches the goal. `bug` is that step's index (for tests).
  function makeBug(puzzle, rand) {
    const r = typeof rand === "function" ? rand : Math.random;
    const route = solve({ ...puzzle, loops: false });
    if (!route || !route.length) return null;
    const dirs = Object.keys(DIRS);
    const order = route.map((_, i) => i);
    for (let i = order.length - 1; i > 0; i--) {
      const j = pickInt(r, i + 1);
      [order[i], order[j]] = [order[j], order[i]];
    }
    for (const i of order) {
      for (const dir of dirs) {
        if (dir === route[i].dir) continue;
        const program = route.map((b, k) => (k === i ? { dir, times: 1 } : { ...b }));
        if (run(puzzle, program).outcome !== "goal") return { program, bug: i };
      }
    }
    return null;
  }

  // Tapping a step turns it to the next direction: up, down, left, right, up…
  function turnStep(program, index) {
    if (!Array.isArray(program) || !Number.isInteger(index) || index < 0 || index >= program.length) return program;
    const dirs = Object.keys(DIRS);
    return program.map((b, k) => (k === index ? { dir: dirs[(dirs.indexOf(b.dir) + 1) % dirs.length], times: b.times } : b));
  }

  /* ---------- Chapter 6: variables (Botty's memory box) ---------- */

  const BOXES = Object.freeze([
    Object.freeze({ name: "dosas", emoji: "🥞" }),
    Object.freeze({ name: "idlis", emoji: "🍚" }),
    Object.freeze({ name: "laddus", emoji: "🟡" }),
    Object.freeze({ name: "stars", emoji: "⭐" }),
  ]);
  const MAX_BOX = 12; // values stay small enough to count on fingers

  // A tiny program: set a box, then change it 2 or 3 times. Never below 0 or above MAX_BOX.
  //   lines: [{ op: "set" | "add" | "take", n }]; values: the box after each line; choices: 3 answers.
  function makeVarPuzzle(rand) {
    const r = typeof rand === "function" ? rand : Math.random;
    const box = BOXES[pickInt(r, BOXES.length)];
    const start = 1 + pickInt(r, 5);
    const lines = [{ op: "set", n: start }];
    const values = [start];
    const steps = 2 + pickInt(r, 2);
    while (lines.length <= steps) {
      const now = values[values.length - 1];
      const n = 1 + pickInt(r, 4);
      const op = now - n < 0 ? "add" : now + n > MAX_BOX ? "take" : r() < 0.55 ? "add" : "take";
      lines.push({ op, n });
      values.push(op === "add" ? now + n : now - n);
    }
    const answer = values[values.length - 1];
    const near = [answer + 1, answer - 1, answer + 2, answer - 2, answer + 3].filter((v) => v >= 0 && v !== answer);
    const wrong = [];
    for (const v of near) if (wrong.length < 2 && (r() < 0.6 || near.length - near.indexOf(v) <= 2 - wrong.length)) wrong.push(v);
    const choices = [answer, ...wrong];
    for (let i = choices.length - 1; i > 0; i--) {
      const j = pickInt(r, i + 1);
      [choices[i], choices[j]] = [choices[j], choices[i]];
    }
    return { box, lines, values, answer, choices };
  }

  // How a line reads: "dosas = 3", "dosas = dosas + 2".
  function varLine(box, line) {
    if (line.op === "set") return `${box.name} = ${line.n}`;
    return `${box.name} = ${box.name} ${line.op === "add" ? "+" : "-"} ${line.n}`;
  }

  /* ---------- Chapter 7: functions (Botty's magic words) ---------- */

  const MOVES = Object.freeze([
    Object.freeze({ id: "clap", emoji: "👏" }),
    Object.freeze({ id: "stomp", emoji: "🦶" }),
    Object.freeze({ id: "spin", emoji: "🌀" }),
    Object.freeze({ id: "jump", emoji: "🦘" }),
  ]);
  const MAGIC_NAMES = Object.freeze(["boogie", "twirl", "shimmy", "wiggle"]);

  // A magic word (a function) made of 2 or 3 moves, and a program of 3 or 4 steps that uses it at least
  // twice. The question: how many times does Botty do one of the magic word's moves?
  //   fn: { name, body: [moveId] }, program: [{ call: true } | { move: moveId }], target: moveId,
  //   moves: the whole dance, unpacked; answer; choices (3 different numbers).
  function makeFunctionPuzzle(rand) {
    const r = typeof rand === "function" ? rand : Math.random;
    const ids = MOVES.map((m) => m.id);
    const name = MAGIC_NAMES[pickInt(r, MAGIC_NAMES.length)];
    const body = [];
    const size = 2 + pickInt(r, 2);
    while (body.length < size) body.push(ids[pickInt(r, ids.length)]);
    const length = 3 + pickInt(r, 2);
    const program = [];
    let calls = 0;
    while (program.length < length) {
      const left = length - program.length;
      const call = calls < 2 && left <= 2 - calls ? true : r() < 0.6;
      if (call) calls++;
      program.push(call ? { call: true } : { move: ids[pickInt(r, ids.length)] });
    }
    const target = body[pickInt(r, body.length)];
    const moves = program.flatMap((step) => (step.call ? body : [step.move]));
    const answer = moves.filter((m) => m === target).length;
    const near = [answer + 1, answer - 1, answer + 2, answer - 2, answer + 3].filter((v) => v >= 0 && v !== answer);
    const choices = [answer, near[0], near[1]];
    for (let i = choices.length - 1; i > 0; i--) {
      const j = pickInt(r, i + 1);
      [choices[i], choices[j]] = [choices[j], choices[i]];
    }
    return { fn: { name, body }, program, target, moves, answer, choices };
  }

  const moveOf = (id) => MOVES.find((m) => m.id === id) || null;
  const moveLabel = (id) => {
    const m = moveOf(id);
    return m ? `${m.emoji} ${m.id}` : "";
  };

  /* ---------- Chapter 8: events (when this happens, do that) ---------- */

  const EVENTS = Object.freeze({
    doorbell: Object.freeze({ emoji: "🔔", text: "the doorbell rings", good: "door" }),
    alarm: Object.freeze({ emoji: "⏰", text: "the alarm beeps", good: "wake" }),
    rain: Object.freeze({ emoji: "🌧️", text: "rain starts", good: "clothes" }),
    phone: Object.freeze({ emoji: "📞", text: "the phone rings", good: "answer" }),
    oven: Object.freeze({ emoji: "🔥", text: "the dosa smells done", good: "flip" }),
  });
  const ACTIONS = Object.freeze({
    door: "open the door 🚪",
    wake: "wake up 🥱",
    clothes: "bring the washing in 👕",
    answer: "say hello 👋",
    flip: "take the dosa off 🥞",
  });

  // Three events with their handlers all mixed up; the child fixes them. `options` are the actions to cycle.
  function makeEventPuzzle(rand) {
    const r = typeof rand === "function" ? rand : Math.random;
    const ids = Object.keys(EVENTS);
    for (let i = ids.length - 1; i > 0; i--) {
      const j = pickInt(r, i + 1);
      [ids[i], ids[j]] = [ids[j], ids[i]];
    }
    const events = ids.slice(0, 3);
    const options = events.map((e) => EVENTS[e].good);
    // Start every handler on a wrong action (rotate the right ones), so there's something to fix.
    const handlers = Object.fromEntries(events.map((e, i) => [e, options[(i + 1) % options.length]]));
    return { events, options, handlers };
  }

  // Fire events in an order: what Botty does each time, and whether all were right.
  function fireEvents(handlers, order) {
    const results = (Array.isArray(order) ? order : []).map((e) => {
      const action = has(handlers || {}, e) ? handlers[e] : null;
      return { event: e, action, ok: !!action && has(EVENTS, e) && EVENTS[e].good === action };
    });
    return { results, ok: results.length > 0 && results.every((x) => x.ok) };
  }

  // A test run: every event at least once, plus one more, in a shuffled order.
  function eventOrder(events, rand) {
    const r = typeof rand === "function" ? rand : Math.random;
    const order = events.concat([events[pickInt(r, events.length)]]);
    for (let i = order.length - 1; i > 0; i--) {
      const j = pickInt(r, i + 1);
      [order[i], order[j]] = [order[j], order[i]];
    }
    return order;
  }

  /* ---------- Chapter 9: algorithms (sorting by swapping neighbours) ---------- */

  // Five boxes, sizes 1 to 5, shuffled (never already in order).
  function makeSortPuzzle(rand) {
    const r = typeof rand === "function" ? rand : Math.random;
    for (;;) {
      const sizes = [1, 2, 3, 4, 5];
      for (let i = sizes.length - 1; i > 0; i--) {
        const j = pickInt(r, i + 1);
        [sizes[i], sizes[j]] = [sizes[j], sizes[i]];
      }
      if (inversions(sizes) >= 3) return sizes;
    }
  }

  // How many pairs are the wrong way round: the fewest neighbour swaps that sort the row.
  function inversions(list) {
    let n = 0;
    for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) if (list[i] > list[j]) n++;
    return n;
  }

  // Swap the box at `i` with its right-hand neighbour.
  function swapNeighbours(list, i) {
    if (!Array.isArray(list) || !Number.isInteger(i) || i < 0 || i >= list.length - 1) return list;
    const out = list.slice();
    [out[i], out[i + 1]] = [out[i + 1], out[i]];
    return out;
  }

  const isSorted = (list) => Array.isArray(list) && list.every((v, i) => i === 0 || list[i - 1] <= v);

  /* ---------- Chapter 4: if / else rules ---------- */

  const WEATHER = Object.freeze({ rainy: "🌧️", sunny: "☀️", windy: "🌬️" });
  const ITEMS = Object.freeze({ umbrella: "☂️", sunglasses: "🕶️", kite: "🪁" });
  // What Botty should take in each weather.
  const GOOD = Object.freeze({ rainy: "umbrella", sunny: "sunglasses", windy: "kite" });
  // What happens when Botty takes the wrong thing (keyed "weather:item").
  const OOPS = Object.freeze({
    "rainy:sunglasses": "Wet sunglasses! 💦",
    "rainy:kite": "Soggy kite! 💦",
    "sunny:umbrella": "Hot and silly! 🥵",
    "sunny:kite": "No wind, the kite just flops. 😐",
    "windy:umbrella": "Whoosh! The umbrella flew away! 🌪️",
    "windy:sunglasses": "Dust in Botty's eyes! 😵",
  });

  // A rule: { branches: [{ when: weather, take: item }], otherwise: item }.
  //   one branch = if/else (Chapter 4), two = if/else if/else (the secret puzzle).
  // Each kind starts with a wrong rule, so kids have something to fix.
  const freezeRule = (r) => Object.freeze({ branches: Object.freeze(r.branches.map((b) => Object.freeze({ ...b }))), otherwise: r.otherwise });
  const RULE_KINDS = Object.freeze({
    ifElse: Object.freeze({ weathers: Object.freeze(["rainy", "sunny"]), start: freezeRule({ branches: [{ when: "sunny", take: "umbrella" }], otherwise: "kite" }) }),
    ifElseIf: Object.freeze({ weathers: Object.freeze(["rainy", "sunny", "windy"]), start: freezeRule({ branches: [{ when: "rainy", take: "kite" }, { when: "windy", take: "umbrella" }], otherwise: "umbrella" }) }),
  });

  const isRule = (rule) =>
    !!rule && Array.isArray(rule.branches) && rule.branches.length >= 1 && rule.branches.length <= 3 &&
    rule.branches.every((b) => b && has(WEATHER, b.when) && has(ITEMS, b.take)) && has(ITEMS, rule.otherwise);

  // What Botty takes: the first branch whose weather matches, else `otherwise`.
  function decide(rule, weather) {
    if (!isRule(rule) || !has(WEATHER, weather)) return null;
    for (const b of rule.branches) if (b.when === weather) return b.take;
    return rule.otherwise;
  }

  // Test a rule on some days: what Botty takes each day, whether it was right, and what went wrong.
  function checkRule(rule, days) {
    const results = (Array.isArray(days) ? days : []).map((weather) => {
      const take = decide(rule, weather);
      const ok = take !== null && GOOD[weather] === take;
      return { weather, take, ok, oops: ok ? "" : OOPS[`${weather}:${take}`] || "That doesn't work! 🙃" };
    });
    return { results, ok: results.length > 0 && results.every((r) => r.ok) };
  }

  // Random test days for a kind: every weather it uses appears at least once, so only a fully
  // right rule can pass.
  function makeDays(kind, rand, count) {
    const r = typeof rand === "function" ? rand : Math.random;
    const weathers = (RULE_KINDS[kind] || RULE_KINDS.ifElse).weathers;
    const days = weathers.slice();
    while (days.length < Math.max(count || 4, weathers.length)) days.push(weathers[pickInt(r, weathers.length)]);
    for (let i = days.length - 1; i > 0; i--) {
      const j = pickInt(r, i + 1);
      [days[i], days[j]] = [days[j], days[i]];
    }
    return days;
  }

  // The next option after `value` (wrapping round): how tapping a part of the rule changes it.
  const cycle = (list, value) => list[(list.indexOf(value) + 1) % list.length];

  /* ---------- Chapter 12: moved letters (a Caesar cipher) ---------- */

  const moveLetters = (word, by) => [...word].map((c) => String.fromCharCode(65 + ((((c.charCodeAt(0) - 65 + by) % 26) + 26) % 26))).join("");
  // Five letters of the alphabet around a letter, never falling off its ends.
  const letterWindow = (letter) => {
    const from = Math.min(21, Math.max(0, letter.charCodeAt(0) - 65 - 2));
    return [...moveLetters("ABCDE", from)];
  };
  // A key of 1, then a key of 2 (letter by letter), then a lost key: turn the wheel until a word comes out.
  function letterRounds(rand) {
    const one = (list) => list[Math.floor(rand() * list.length)];
    return [
      { word: one(["TEA", "PIE", "HAT", "SUN", "BUS"]), key: 1 },
      { word: one(["CAKE", "KITE", "DRUM", "MOON", "FROG"]), key: 2 },
      { word: one(["PARTY", "MANGO", "LEMON", "MUSIC", "DANCE"]), key: 4 + Math.floor(rand() * 5), lost: true },
    ].map((r) => ({ ...r, code: moveLetters(r.word, r.key) }));
  }

  /* ---------- Chapter 13: a page in a sorted book (binary search) ---------- */

  // In ABC order. As many as the biggest book has pages.
  const PAGES = ["Apple 🍎", "Avocado 🥑", "Banana 🍌", "Bread 🍞", "Broccoli 🥦", "Carrot 🥕", "Cheese 🧀", "Cherry 🍒", "Chilli 🌶️", "Coconut 🥥", "Corn 🌽",
    "Cucumber 🥒", "Garlic 🧄", "Grapes 🍇", "Honey 🍯", "Kiwi 🥝", "Lemon 🍋", "Mango 🥭", "Melon 🍈", "Mushroom 🍄", "Onion 🧅", "Orange 🍊", "Peach 🍑", "Peanut 🥜",
    "Pear 🍐", "Pineapple 🍍", "Potato 🥔", "Rice 🍚", "Strawberry 🍓", "Tomato 🍅", "Watermelon 🍉"].map((p) => { const [name, emoji] = p.split(" "); return { name, emoji }; });

  /** Three books that `looks` looks in the middle always settle. The wanted page is one the middle comes to last, so nobody finds it by luck in one. */
  function findRounds(rand) {
    return [3, 4, 5].map((looks) => {
      const pages = PAGES.slice();
      while (pages.length > 2 ** looks - 1) pages.splice(Math.floor(rand() * pages.length), 1);
      return { looks, pages, want: 2 * Math.floor(rand() * 2 ** (looks - 1)) };
    });
  }
  /** What is still possible after opening page i: from `lo` to `hi`. */
  const findStep = ({ lo, hi }, want, i) => (i < want ? { lo: Math.max(lo, i + 1), hi } : i > want ? { lo, hi: Math.min(hi, i - 1) } : { lo: i, hi: i });

  /* ---------- Chapter 11: numbers and letters with lamps (binary) ---------- */

  const LAMPS = Object.freeze([8, 4, 2, 1]);
  const LAMP_WORDS = ["HI", "GO", "OK", "ME", "HA"]; // two letters each, none after O: O is 15, all four lamps
  const lampSum = (on) => LAMPS.reduce((n, worth, i) => n + (on[i] ? worth : 0), 0);
  const lampBits = (n) => LAMPS.map((worth) => (n & worth ? 1 : 0)).join("");
  // Three numbers, each a bit harder (two lamps, two or three, three), then the two letters of a word: A is 1, B is 2…
  function lampRounds(rand) {
    const one = (list) => list[Math.floor(rand() * list.length)];
    const word = one(LAMP_WORDS);
    return [...[[3, 5, 6], [7, 9, 10], [11, 13, 14]].map((list) => ({ n: one(list) })), ...[...word].map((letter, i) => ({ n: letter.charCodeAt(0) - 64, letter, word, last: i === word.length - 1 }))];
  }

  const api = {
    RECIPE, RECIPE_JUMBLED, isNextStep,
    DIRS, ARROWS, MAX_BLOCKS, MAX_TIMES, PUZZLES,
    isBlock, isWall, moveCount, run, addStep, setRepeat, undo, blockLabel,
    KINDS, solve, seeded, transform, makeMaze, ownMaze, makeBug, turnStep,
    BOXES, MAX_BOX, makeVarPuzzle, varLine,
    MOVES, MAGIC_NAMES, makeFunctionPuzzle, moveOf, moveLabel,
    EVENTS, ACTIONS, makeEventPuzzle, fireEvents, eventOrder,
    makeSortPuzzle, inversions, swapNeighbours, isSorted,
    LAMPS, lampSum, lampBits, lampRounds, moveLetters, letterWindow, letterRounds, PAGES, findRounds, findStep,
    WEATHER, ITEMS, GOOD, OOPS, RULE_KINDS, isRule, decide, checkRule, makeDays, cycle,
  };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.CodingLogic = api;
})(typeof window !== "undefined" ? window : undefined);
