// Pure logic for Letter snake: steer the snake to eat the letters of a word, in order.
// No DOM, no storage. Loaded in the browser (root.SnakeLogic) and by Node tests.
(function (root) {
  "use strict";

  const SIZE = 10;
  const DIRS = Object.freeze({ up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] });
  const OPPOSITE = Object.freeze({ up: "down", down: "up", left: "right", right: "left" });
  const pick = (rand, n) => Math.min(n - 1, Math.floor(rand() * n));
  const key = ([x, y]) => `${x},${y}`;

  // Put the word's letters (plus a few decoys) on free squares.
  function spawnLetters(word, body, rand, decoys = 2) {
    const taken = new Set(body.map(key));
    const letters = word.split("");
    const abc = "ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("").filter((c) => !word.includes(c));
    for (let i = 0; i < decoys; i++) letters.push(abc[pick(rand, abc.length)]);
    const out = [];
    for (const letter of letters) {
      for (let t = 0; t < 500; t++) {
        const at = [pick(rand, SIZE), pick(rand, SIZE)];
        // Keep letters off the snake, off each other, and not right in front of its head.
        if (!taken.has(key(at)) && Math.abs(at[0] - body[0][0]) + Math.abs(at[1] - body[0][1]) > 2) {
          taken.add(key(at));
          out.push({ letter, at });
          break;
        }
      }
    }
    return out;
  }

  function newSnake(word, rand) {
    const body = [[4, 5], [3, 5], [2, 5]];
    return Object.freeze({ word, got: 0, body, dir: "right", then: "", letters: spawnLetters(word, body, rand), alive: true, won: false, last: "" });
  }

  // Change direction (never straight back into yourself). Two quick turns between two steps, up and then left while going right, are a U-turn:
  // the second one waits in `then` for the next step.
  function turn(state, dir) {
    if (!DIRS[dir]) return state;
    const [[x, y], [nx, ny]] = state.body;
    const going = Object.keys(DIRS).find((d) => DIRS[d][0] === x - nx && DIRS[d][1] === y - ny);
    if (state.dir === going) return dir === OPPOSITE[going] ? state : Object.freeze({ ...state, dir, then: "" });
    if (dir === state.dir || dir === OPPOSITE[state.dir]) return Object.freeze({ ...state, dir, then: "" });
    return Object.freeze({ ...state, then: dir });
  }

  // One step. `last` says what happened: "" (moved), "letter" (right letter: grow), "wrong" (wrong
  // letter: it pops back somewhere else), "wall", "self" (game over) or "won" (whole word eaten).
  function step(state, rand) {
    if (!state.alive || state.won) return state;
    const [dx, dy] = DIRS[state.dir];
    const head = [state.body[0][0] + dx, state.body[0][1] + dy];
    if (head[0] < 0 || head[1] < 0 || head[0] >= SIZE || head[1] >= SIZE) return Object.freeze({ ...state, alive: false, last: "wall" });
    const hit = state.letters.find((l) => key(l.at) === key(head));
    const grow = !!hit && hit.letter === state.word[state.got];
    const body = [head].concat(grow ? state.body : state.body.slice(0, -1));
    if (body.slice(1).some((b) => key(b) === key(head))) return Object.freeze({ ...state, alive: false, last: "self" });
    let letters = state.letters;
    let got = state.got;
    let last = "";
    if (hit && grow) {
      letters = letters.filter((l) => l !== hit);
      got += 1;
      last = got === state.word.length ? "won" : "letter";
    } else if (hit) {
      // Wrong letter: it hops to a new free square.
      const [moved] = spawnLetters(hit.letter, body.concat(letters.filter((l) => l !== hit).map((l) => l.at)), rand, 0);
      letters = letters.map((l) => (l === hit ? moved || l : l));
      last = "wrong";
    }
    return Object.freeze({ ...state, dir: state.then || state.dir, then: "", body, letters, got, last, won: last === "won" });
  }

  const api = { SIZE, DIRS, OPPOSITE, newSnake, turn, step, spawnLetters };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.SnakeLogic = api;
})(typeof window !== "undefined" ? window : undefined);
