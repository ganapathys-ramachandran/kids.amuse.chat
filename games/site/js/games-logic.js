// Pure logic for the Games corner: maze levels and stars, memory match, spot the AI, rhythm copycat.
// No DOM, no storage, no network. Loaded in the browser (root.GamesLogic) and by Node tests.
(function (root) {
  "use strict";

  // Seeded random numbers (mulberry32), so a game can be replayed exactly in tests.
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
  const pick = (rand, n) => Math.min(n - 1, Math.floor(rand() * n));

  // A shuffled copy (Fisher-Yates). Never changes the input.
  function shuffle(list, rand) {
    const out = list.slice();
    for (let i = out.length - 1; i > 0; i--) {
      const j = pick(rand, i + 1);
      [out[i], out[j]] = [out[j], out[i]];
    }
    return out;
  }

  /* ---------- Botty's maze runs ---------- */

  // Levels get harder: plain mazes, then loops, then the big 6x6 tunnels.
  const mazeKind = (level) => (level <= 3 ? "first" : level <= 6 ? "loops" : "secret");

  // Stars for a won maze: 3 for the fewest steps, 2 for close, 1 for any win.
  function mazeStars(steps, best) {
    if (!Number.isInteger(steps) || !Number.isInteger(best) || steps < 1 || best < 1) return 0;
    if (steps <= best) return 3;
    if (steps <= best + 2) return 2;
    return 1;
  }

  /* ---------- Tiffin gang memory match ---------- */

  const MEMORY_FACES = Object.freeze(["idly", "dosa", "poori", "vada", "pongal", "botty"]);
  const MEMORY_NAMES = Object.freeze({ idly: "Idly", dosa: "Dosai", poori: "Poori", vada: "Vadai", pongal: "Pongal", botty: "Botty" });

  // `up` = the cards face up right now (0, 1 or 2 of them); `matched` = cards in found pairs.
  function newMemory(rand, faces = MEMORY_FACES) {
    const deck = shuffle(faces.concat(faces), rand);
    return Object.freeze({ deck: Object.freeze(deck), matched: Object.freeze([]), up: Object.freeze([]), moves: 0 });
  }

  // Flip card `i`. Returns { state, event }: "flip" (first card), "match", "miss" (two different cards,
  // still face up until `closeMiss`), "done" (last pair found) or "ignored" (not a legal flip).
  function flip(state, i) {
    const n = state.deck.length;
    const ignored = { state, event: "ignored" };
    if (!Number.isInteger(i) || i < 0 || i >= n) return ignored;
    if (state.up.length >= 2 || state.up.includes(i) || state.matched.includes(i)) return ignored;
    const up = state.up.concat([i]);
    if (up.length === 1) return { state: Object.freeze({ ...state, up: Object.freeze(up) }), event: "flip" };
    const moves = state.moves + 1;
    const [a, b] = up;
    if (state.deck[a] === state.deck[b]) {
      const matched = Object.freeze(state.matched.concat([a, b]));
      const next = Object.freeze({ ...state, matched, up: Object.freeze([]), moves });
      return { state: next, event: matched.length === n ? "done" : "match" };
    }
    return { state: Object.freeze({ ...state, up: Object.freeze(up), moves }), event: "miss" };
  }
  const closeMiss = (state) => Object.freeze({ ...state, up: Object.freeze([]) });

  // 3 stars if you only missed a couple of times; 2 for a decent memory; 1 for finishing.
  function memoryStars(moves, pairs) {
    if (!Number.isInteger(moves) || !Number.isInteger(pairs) || pairs < 1 || moves < pairs) return 0;
    if (moves <= pairs + 2) return 3;
    if (moves <= pairs * 2) return 2;
    return 1;
  }

  // Playing together: people pass one phone, each with an animal (the same ones as in Snakes & Ladders). `pairs` is how
  // many each has found. A pair means another go; a miss passes the turn on. `first` starts.
  const PEOPLE = Object.freeze([["🐘", "Elephant"], ["🦚", "Peacock"], ["🐒", "Monkey"]].map(([token, name]) => Object.freeze({ token, name })));

  function newTeam(count, first = 0) {
    const n = Math.max(1, Math.min(PEOPLE.length, Math.floor(count) || 1));
    return Object.freeze({ turn: first % n, pairs: Object.freeze(Array(n).fill(0)) });
  }

  function teamAfter(team, event) {
    if (event === "miss") return Object.freeze({ ...team, turn: (team.turn + 1) % team.pairs.length });
    if (event !== "match" && event !== "done") return team;
    return Object.freeze({ ...team, pairs: Object.freeze(team.pairs.map((p, i) => (i === team.turn ? p + 1 : p))) });
  }

  // Everyone with the most pairs (more than one of them when it's a draw).
  const leaders = (team) => team.pairs.map((p, i) => (p === Math.max(...team.pairs) ? i : -1)).filter((i) => i >= 0);

  /* ---------- Spot the AI ---------- */

  const SPOT_ANSWERS = Object.freeze(["real", "ai", "check"]);

  // `n` rounds from the picture list, half real and half AI-made when possible, in a random order.
  function spotRounds(rows, n, rand) {
    const good = (rows || []).filter((r) => r && SPOT_ANSWERS.includes(r.answer) && r.picture && r.clue);
    const some = (answer, count) => shuffle(good.filter((r) => r.answer === answer), rand).slice(0, count);
    const third = Math.ceil(n / 3); // of 8: three to check, three AI-made, two real
    const take = [...some("check", third), ...some("ai", third), ...some("real", n - 2 * third)];
    return shuffle(take.length < n ? good.slice(0, n) : take, rand);
  }
  const spotRight = (row, guess) => !!row && SPOT_ANSWERS.includes(guess) && row.answer === guess;

  /* ---------- Rhythm copycat ---------- */

  const PADS = Object.freeze(["kick", "snare", "hat", "clap"]);
  const MAX_BEATS = 8;
  const beatsFor = (level) => Math.min(MAX_BEATS, 2 + Math.max(1, Math.floor(level || 1)));

  // A pattern for a level: 3 beats at level 1, one more each level, up to 8.
  function rhythmPattern(level, rand) {
    const out = [];
    for (let i = 0; i < beatsFor(level); i++) out.push(PADS[pick(rand, PADS.length)]);
    return out;
  }

  // Check the taps so far: "wrong" at the first mistake, "done" when the whole pattern matches,
  // else "going" (right so far).
  function checkTaps(pattern, taps) {
    for (let i = 0; i < taps.length; i++) if (taps[i] !== pattern[i]) return "wrong";
    return taps.length === pattern.length ? "done" : "going";
  }

  const api = {
    seeded, shuffle,
    mazeKind, mazeStars,
    MEMORY_FACES, MEMORY_NAMES, newMemory, flip, closeMiss, memoryStars, PEOPLE, newTeam, teamAfter, leaders,
    SPOT_ANSWERS, spotRounds, spotRight,
    PADS, MAX_BEATS, beatsFor, rhythmPattern, checkTaps,
  };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.GamesLogic = api;
})(typeof window !== "undefined" ? window : undefined);
