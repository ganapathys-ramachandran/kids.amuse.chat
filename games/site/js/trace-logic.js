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

  // Reads one letter's strokes ("0,0 0,100 ; @cx,cy,rx,ry,from,to", see trace-strokes.md) into lists of points.
  function readStrokes(text) {
    return text.split(";").map((part) => part.trim().split(/\s+/).flatMap((bit) => {
      if (bit[0] !== "@") return [bit.split(",").map(Number)];
      const [cx, cy, rx, ry, from, to] = bit.slice(1).split(",").map(Number);
      const n = Math.max(2, Math.ceil(Math.abs(to - from) / 8));
      return Array.from({ length: n + 1 }, (_, k) => {
        const turn = ((from + ((to - from) * k) / n) * Math.PI) / 180;
        return [cx + rx * Math.cos(turn), cy + ry * Math.sin(turn)];
      });
    }));
  }

  const SPACE = 24; // between the letters of a word
  // The strokes of a letter or a whole word, left to right. Null if any letter has no strokes to teach.
  function strokesOf(text, table) {
    const out = [];
    let x = 0;
    for (const letter of text) {
      const strokes = table.get(letter);
      if (!strokes) return null;
      const xs = strokes.flat().map((p) => p[0]);
      const left = Math.min(...xs);
      for (const s of strokes) out.push(s.map((p) => [p[0] - left + x, p[1]]));
      x += Math.max(...xs) - left + SPACE;
    }
    return out;
  }

  // Strokes made as big as fits in w by h (up to max times) and put in the middle. Returns { scale, strokes }.
  function fitStrokes(strokes, w, h, margin, max) {
    const [xs, ys] = [0, 1].map((i) => strokes.flat().map((p) => p[i]));
    const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
    const scale = Math.min(max, (w - 2 * margin) / (x1 - x0 || 1), (h - 2 * margin) / (y1 - y0 || 1));
    const place = (p) => [w / 2 + (p[0] - (x0 + x1) / 2) * scale, h / 2 + (p[1] - (y0 + y1) / 2) * scale];
    return { scale, strokes: strokes.map((s) => s.map(place)) };
  }

  // The same line with a point every few steps.
  function evenly(points, step) {
    const out = [points[0]];
    for (let i = 1; i < points.length; i++) {
      const [a, b] = [points[i - 1], points[i]];
      const bits = Math.max(1, Math.ceil(apart(a, b) / step));
      for (let k = 1; k <= bits; k++) out.push([a[0] + ((b[0] - a[0]) * k) / bits, a[1] + ((b[1] - a[1]) * k) / bits]);
    }
    return out;
  }

  // Follows the strokes in order. Lifting the finger half way is fine; the wrong end or the wrong stroke gets nowhere.
  // It only ever guides: a letter drawn another way still lights up.
  const AHEAD = 6; // how many points further on the pencil may skip to
  const NEARLY = 0.75; // the last stroke may stop a little early
  function follower(strokes, reach) {
    const paths = strokes.map((s) => evenly(s, reach / 3));
    let k = 0;
    let i = -1; // the last point reached on stroke k
    const near = (p) => {
      for (let j = Math.min(paths[k].length - 1, i + AHEAD); j > i; j--) if (apart(paths[k][j], p) <= (i < 0 ? reach : reach * 0.8)) return j;
      return -1;
    };
    function add(a, b) {
      const first = k;
      for (const p of evenly([a, b], reach / 3)) {
        if (k !== first || k >= paths.length) return; // one swipe never starts the next stroke by accident
        const j = i < 0 && apart(paths[k][0], p) > reach ? -1 : near(p);
        if (j > i) i = j;
        if (i === paths[k].length - 1) [k, i] = [k + 1, -1];
      }
    }
    // Is this a sensible place to put the pencil down?
    const starts = (p) => k >= paths.length || apart(paths[k][Math.max(0, i)], p) <= reach * 1.5;
    const inOrder = () => k >= paths.length || (k === paths.length - 1 && (i + 1) / paths[k].length >= NEARLY);
    return { add, starts, inOrder, stroke: () => k, from: () => Math.max(0, i), path: () => paths[k] || null };
  }

  // The alphabets to choose from, each a list of { letter, say } in order.
  const NUMBERS = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine"];
  const LANGS = [["ta", "தமிழ்"], ["hi", "हिन्दी"], ["sa", "संस्कृतम्"], ["es", "español"]];
  function alphabets(words, letters, spell) {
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
    list.splice(3, 0, { key: "words", label: "🐱 Words", lang: "en", words: true, letters: spell.map((r) => ({ letter: r.word, say: `You wrote ${r.word}! ${r.picture}`, picture: r.picture })) });
    return list;
  }
  function sound(r) {
    const says = r.sound === "silent" ? `${r.letter} is silent` : `${r.letter} says “${r.sound}”`;
    return r.word === "-" ? says : `${says}, as in ${r.word} (${r.wordsound}) ${r.emoji}, ${r.meaning}`;
  }

  const api = { LEVELS, pieces, tracer, readStrokes, strokesOf, fitStrokes, follower, alphabets };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.TraceLogic = api;
})(typeof window !== "undefined" ? window : undefined);
