// Pallanguzhi: the rules, without a page. Cups 0..n-1 are the near row, left to right; n..2n-1 the far row, right to left,
// so the next number is always the next cup anticlockwise. Families play it in many ways; this is the part they share.
(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.CupsLogic = api;
})(typeof window !== "undefined" ? window : this, function () {
  "use strict";
  const LEVELS = {
    easy: { label: "🌱 Beginner", cups: 5, each: 3 },
    full: { label: "🌳 Advanced", cups: 7, each: 5 },
  };
  const MOST_LIFTS = 24; // a turn could go round for ever: then the hand is tired, and it ends
  const QUIET = 8; // so many turns without a win, and the game is over

  const newGame = (level, starter = 0) => {
    const { cups, each } = LEVELS[level];
    return { level, n: cups, cups: Array(cups * 2).fill(each), won: [0, 0], turn: starter, quiet: 0, over: false };
  };
  const side = (state, i) => (i < state.n ? 0 : 1);
  const moves = (state, who = state.turn) => state.cups.map((c, i) => i).filter((i) => side(state, i) === who && state.cups[i] > 0);

  // One whole turn. `steps` is what to show: lift a cup, drop one in a cup, or win a cup.
  function play(state, from) {
    if (state.over || !moves(state).includes(from)) return null;
    const cups = [...state.cups];
    const won = [...state.won];
    const steps = [];
    const after = (i) => (i + 1) % cups.length;
    let at = from;
    let prize = 0;
    let tired = false;
    for (let lifts = 1; ; lifts++) {
      let hand = cups[at];
      cups[at] = 0;
      steps.push({ do: "lift", at, hand });
      while (hand > 0) {
        at = after(at);
        cups[at] += 1;
        hand -= 1;
        steps.push({ do: "drop", at, hand });
      }
      const next = after(at);
      if (cups[next] > 0) {
        if (lifts >= MOST_LIFTS) {
          tired = true;
          break;
        }
        at = next;
        continue;
      }
      const beyond = after(next);
      prize = cups[beyond];
      cups[beyond] = 0;
      won[state.turn] += prize;
      steps.push({ do: "win", at: beyond, empty: next, prize });
      break;
    }
    const out = { ...state, cups, won, turn: 1 - state.turn, quiet: prize ? 0 : state.quiet + 1 };
    // Nothing to lift for the next one, or nobody wins any more: everyone keeps what lies on their own side.
    if (!moves(out).length || out.quiet >= QUIET) {
      cups.forEach((c, i) => { won[side(out, i)] += c; });
      out.left = cups.reduce((a, b) => a + b, 0);
      out.cups = cups.map(() => 0);
      out.over = true;
    }
    return { state: out, steps, prize, tired };
  }

  // null while it goes on; 0 or 1 for the winner, "both" when it's the same
  const winner = (state) => (!state.over ? null : state.won[0] === state.won[1] ? "both" : state.won[0] > state.won[1] ? 0 : 1);

  // The cups that win the most this turn, and how much.
  function best(state) {
    const scored = moves(state).map((m) => [play(state, m).prize, m]);
    const prize = Math.max(...scored.map(([v]) => v));
    return { prize, cups: scored.filter(([v]) => v === prize).map(([, m]) => m) };
  }

  // Botty picks the best cup, or often just any cup. Against it, tapping anything seldom wins on the big board, and a child who
  // counts ahead wins about three games in four.
  const SLEEPY = { easy: 0.6, full: 0.4 };
  function pick(state, rand) {
    const from = rand() < SLEEPY[state.level] ? moves(state) : best(state).cups;
    return from[Math.min(from.length - 1, Math.floor(rand() * from.length))];
  }

  return { LEVELS, MOST_LIFTS, QUIET, newGame, side, moves, play, winner, best, pick };
});
