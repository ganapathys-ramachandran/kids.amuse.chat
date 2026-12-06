// Pure logic for Snack Slice: snacks with numbers fly up; slice only the ones that match the rule
// ("even numbers", "multiples of 4", "prime numbers"). Slicing a wrong one costs a heart. No DOM.
// Positions are percentages of the play area: x 0..100 left to right, y 0..100 top to bottom.
(function (root) {
  "use strict";

  const HEARTS = 3;
  const SECONDS = 45;
  const GRAVITY = 70;
  const SNACKS = Object.freeze(["🥭", "🍌", "🍊", "🍎", "🍩", "🥥", "🍉", "🧁"]);
  const LEVELS = Object.freeze({
    easy: { max: 10, every: 1.25, label: "🐢 Easy · ages 5–7" },
    medium: { max: 20, every: 1.0, label: "🥭 Medium · ages 8–10" },
    hard: { max: 50, every: 0.8, label: "🚀 Hard · ages 11–13" },
  });
  const pick = (rand, n) => Math.min(n - 1, Math.floor(rand() * n));
  const isPrime = (n) => n > 1 && [...Array(Math.floor(Math.sqrt(n)) + 1).keys()].slice(2).every((d) => n % d);

  // Does n match the rule?
  function matches(rule, n) {
    switch (rule.kind) {
      case "even": return n % 2 === 0;
      case "odd": return n % 2 === 1;
      case "bigger": return n > rule.k;
      case "times": return n % rule.k === 0;
      case "prime": return isPrime(n);
      case "square": return Number.isInteger(Math.sqrt(n));
      default: return false;
    }
  }

  function makeRule(level, rand) {
    const options = {
      easy: [{ kind: "even" }, { kind: "odd" }, { kind: "bigger", k: 3 + pick(rand, 5) }],
      medium: [{ kind: "even" }, { kind: "odd" }, { kind: "times", k: 3 + pick(rand, 3) }, { kind: "bigger", k: 8 + pick(rand, 8) }],
      hard: [{ kind: "times", k: 6 + pick(rand, 4) }, { kind: "prime" }, { kind: "square" }],
    }[level];
    const rule = options[pick(rand, options.length)];
    const text = {
      even: "even numbers", odd: "odd numbers", bigger: `numbers bigger than ${rule.k}`,
      times: `multiples of ${rule.k}`, prime: "prime numbers", square: "square numbers (1, 4, 9…)",
    }[rule.kind];
    return { ...rule, text };
  }

  function newRound(level, rand) {
    const L = LEVELS[level] ? level : "medium";
    return { level: L, rule: makeRule(L, rand), snacks: [], t: 0, nextAt: 0.3, ids: 0, hearts: HEARTS, right: 0, wrong: 0, missed: 0, over: false, last: "" };
  }

  // A new snack: about half are right answers. It is thrown up from below and arcs over.
  function throwSnack(s, rand) {
    const max = LEVELS[s.level].max;
    const good = [];
    const bad = [];
    for (let n = 1; n <= max; n++) (matches(s.rule, n) ? good : bad).push(n);
    const list = rand() < 0.5 ? good : bad;
    const n = list[pick(rand, list.length)];
    const x = 15 + rand() * 70;
    s.ids += 1;
    s.snacks.push({
      id: s.ids, n, emoji: SNACKS[pick(rand, SNACKS.length)], x, y: 108,
      vx: (50 - x) * (0.2 + rand() * 0.3), vy: -(78 + rand() * 14), sliced: false, good: matches(s.rule, n),
    });
  }

  // Move time on by dt seconds.
  function step(prev, dt, rand) {
    if (prev.over) return prev;
    const s = { ...prev, snacks: prev.snacks.map((x) => ({ ...x })), last: "" };
    s.t += dt;
    while (s.t >= s.nextAt && s.t < SECONDS - 1.5) {
      throwSnack(s, rand);
      if (rand() < 0.3) throwSnack(s, rand);
      s.nextAt += LEVELS[s.level].every;
    }
    const kept = [];
    for (const x of s.snacks) {
      x.vy += GRAVITY * dt;
      x.x += x.vx * dt;
      x.y += x.vy * dt;
      if (x.y > 112 && x.vy > 0) {
        if (x.good && !x.sliced) s.missed += 1;
        continue;
      }
      kept.push(x);
    }
    s.snacks = kept;
    if (s.t >= SECONDS && !s.snacks.length) {
      s.over = true;
      s.last = "time";
    }
    return s;
  }

  // Slice a snack. Right ones score; a wrong one costs a heart.
  function slice(prev, id) {
    if (prev.over) return prev;
    const target = prev.snacks.find((x) => x.id === id);
    if (!target || target.sliced) return prev;
    const s = { ...prev, snacks: prev.snacks.map((x) => (x.id === id ? { ...x, sliced: true } : x)) };
    if (target.good) {
      s.right += 1;
      s.last = "right";
    } else {
      s.wrong += 1;
      s.hearts -= 1;
      s.last = "wrong";
      if (s.hearts <= 0) {
        s.hearts = 0;
        s.over = true;
        s.last = "hearts";
      }
    }
    return s;
  }

  // Stars: 3 for lots right with no wrong slices, fewer otherwise.
  const stars = (s) => (s.right >= 10 && s.wrong === 0 ? 3 : s.right >= 6 && s.wrong <= 1 ? 2 : s.right >= 3 ? 1 : 0);

  const api = { HEARTS, SECONDS, SNACKS, LEVELS, isPrime, matches, makeRule, newRound, step, slice, stars };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.SliceLogic = api;
})(typeof window !== "undefined" ? window : undefined);
