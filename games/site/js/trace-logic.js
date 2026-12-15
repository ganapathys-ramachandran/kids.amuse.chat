// Magic pencil: how well a finger followed a letter. Pure maths on points, no page needed (Node-tested).
// A letter arrives as "dots": a fine grid of points that lie inside its shape.
(function (root) {
  "use strict";

  // reach: how far from the pencil a dot still counts as painted. slack: how far outside the letter the pencil
  // may wander before it counts as wobbly. need: how much of the letter has to be painted. gap: the furthest an
  // unpainted dot may be from a painted one, so an A needs its bar. All in pad units.
  const LEVELS = {
    Beginner: { reach: 30, slack: 34, need: 0.8, gap: 20, memory: false },
    Intermediate: { reach: 24, slack: 22, need: 0.88, gap: 15, memory: false },
    Advanced: { reach: 42, slack: 44, need: 0.75, gap: 24, memory: true },
  };
  const PIECE_NEED = 0.5; // every separate piece, like the dot on an i, needs at least this much
  const TOO_WOBBLY = 0.45; // less of the line than this on the letter is a scribble, not a letter

  const apart = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);

  // How far point p is from the line between a and b.
  function toLine(p, a, b) {
    const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
    const long = dx * dx + dy * dy;
    const t = long === 0 ? 0 : Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / long));
    return apart(p, [a[0] + t * dx, a[1] + t * dy]);
  }

  // Which separate piece each dot belongs to: ñ has two (the n and its wave). Returns a piece number per dot.
  function pieces(dots, step) {
    const key = (x, y) => `${Math.round(x / step)},${Math.round(y / step)}`;
    const at = new Map(dots.map((d, i) => [key(d[0], d[1]), i]));
    const piece = new Array(dots.length).fill(-1);
    let n = 0;
    for (let i = 0; i < dots.length; i++) {
      if (piece[i] >= 0) continue;
      const todo = [i];
      piece[i] = n;
      while (todo.length) {
        const [x, y] = dots[todo.pop()];
        for (let dx = -1; dx <= 1; dx++) {
          for (let dy = -1; dy <= 1; dy++) {
            const j = at.get(key(x + dx * step, y + dy * step));
            if (j !== undefined && piece[j] < 0) {
              piece[j] = n;
              todo.push(j);
            }
          }
        }
      }
      n++;
    }
    return piece;
  }

  // Follows one try at one letter. add(a, b) for every bit of line (a === b is a tap), then look().
  function tracer(dots, step, level) {
    const piece = pieces(dots, step);
    const total = [];
    for (const p of piece) total[p] = (total[p] || 0) + 1;
    const got = total.map(() => 0);
    const painted = new Array(dots.length).fill(false);
    let count = 0;
    let line = 0;
    let on = 0;

    function add(a, b) {
      for (let i = 0; i < dots.length; i++) {
        if (painted[i] || toLine(dots[i], a, b) > level.reach) continue;
        painted[i] = true;
        got[piece[i]]++;
        count++;
      }
      const bits = Math.max(1, Math.round(apart(a, b) / step));
      for (let k = 1; k <= bits; k++) {
        const p = [a[0] + ((b[0] - a[0]) * k) / bits, a[1] + ((b[1] - a[1]) * k) / bits];
        line++;
        if (dots.some((d) => apart(d, p) <= level.slack)) on++;
      }
    }

    // Is there a whole stretch nobody has drawn yet?
    function gap() {
      const inked = dots.filter((_, i) => painted[i]);
      return dots.some((d, i) => !painted[i] && !inked.some((p) => apart(p, d) <= level.gap));
    }

    const full = () => Math.min(1, dots.length ? count / dots.length / level.need : 0);
    function look() {
      const tidy = line ? on / line : 1;
      const filled = full() === 1;
      const missing = filled && (got.some((n, i) => n / total[i] < PIECE_NEED) || gap());
      const scribble = filled && !missing && tidy < TOO_WOBBLY;
      const done = dots.length > 0 && filled && !missing && !scribble;
      return { full: full(), tidy, missing, scribble, done, stars: !done ? 0 : tidy >= 0.9 ? 3 : tidy >= 0.7 ? 2 : 1 };
    }
    return { add, look, full };
  }

  // The alphabets to choose from, each a list of { letter, say } in order.
  const NUMBERS = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine"];
  const LANGS = [["ta", "தமிழ்"], ["hi", "हिन्दी"], ["sa", "संस्कृतम्"], ["es", "español"]];
  function alphabets(words, letters) {
    const english = (which) => words.map((r) => ({ letter: r[which], say: `${r[which]} is for ${r.word} ${r.picture}` }));
    const list = [
      { key: "ABC", label: "ABC", lang: "en", letters: english("capital") },
      { key: "abc", label: "abc", lang: "en", letters: english("small") },
      { key: "123", label: "123", lang: "en", letters: NUMBERS.map((name, n) => ({ letter: String(n), say: `${n} is ${name}${n ? ` ${"🥭".repeat(n)}` : ", no mangoes at all"}` })) },
    ];
    for (const [lang, label] of LANGS) {
      list.push({
        key: lang, label, lang,
        letters: letters.filter((r) => r.lang === lang && r.set !== "joins").map((r) => ({ letter: r.letter, say: sound(r) })),
      });
    }
    return list;
  }
  function sound(r) {
    const says = r.sound === "silent" ? `${r.letter} is silent` : `${r.letter} says “${r.sound}”`;
    return r.word === "-" ? says : `${says}, as in ${r.word} (${r.wordsound}) ${r.emoji}, ${r.meaning}`;
  }

  const api = { LEVELS, pieces, tracer, alphabets };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.TraceLogic = api;
})(typeof window !== "undefined" ? window : undefined);
