// Magic pencil: how well a finger followed a letter. Pure maths on points, no page needed (Node-tested).
// A letter arrives as "dots": a fine grid of points that lie inside its shape.
(function (root) {
  "use strict";

  // rails: the ink stays on the letter and only goes the right way, so there is nothing to get wrong.
  // reach: how far from the pencil a dot still counts as painted. slack: how far outside the letter the pencil
  // may wander before it counts as wobbly. gap: the furthest an unpainted dot may be from a painted one before
  // we say a bit is missing. All in pad units.
  const LEVELS = {
    Beginner: { rails: true, reach: 30, slack: 34, gap: 20, memory: false },
    Intermediate: { rails: false, reach: 27, slack: 26, gap: 18, memory: false },
    Advanced: { rails: false, reach: 42, slack: 44, gap: 24, memory: true },
  };
  const PASS = 0.8; // this much of a letter is always enough, at every level (user, 2026-12-27)
  const PIECE_NEED = 0.5; // a separate piece, like the dot on an i, counts as missing below this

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

    const full = () => Math.min(1, dots.length ? count / dots.length / PASS : 0);
    // done: enough to light up. missing: a whole bit is still waiting, so give the child a moment to add it first.
    function look() {
      const tidy = line ? on / line : 1;
      const done = dots.length > 0 && full() === 1;
      const missing = done && (got.some((n, i) => n / total[i] < PIECE_NEED) || gap());
      const stars = !done ? 0 : tidy >= 0.9 && !missing ? 3 : tidy >= 0.7 ? 2 : 1;
      return { full: full(), tidy, missing, done, stars };
    }
    return { add, look, full };
  }

  // A smooth curve through all the points (a centripetal Catmull-Rom spline, so it never loops back on itself).
  // before and after are the points it comes from and goes on to, when it should join them without a corner.
  function smooth(points, before, after) {
    const n = points.length;
    const beyond = (a, b) => [2 * a[0] - b[0], 2 * a[1] - b[1]];
    const all = [before || beyond(points[0], points[1]), ...points, after || beyond(points[n - 1], points[n - 2])];
    const mix = (a, b, ta, tb, t) => [0, 1].map((i) => (a[i] * (tb - t) + b[i] * (t - ta)) / (tb - ta));
    const out = [points[0]];
    for (let i = 1; i < n; i++) {
      const p = all.slice(i - 1, i + 3);
      const t = [0];
      for (let j = 1; j < 4; j++) t.push(t[j - 1] + Math.sqrt(apart(p[j], p[j - 1])));
      for (let k = 1; k <= 8; k++) {
        const at = t[1] + ((t[2] - t[1]) * k) / 8;
        const [a, b, c] = [0, 1, 2].map((j) => mix(p[j], p[j + 1], t[j], t[j + 1], at));
        out.push(mix(mix(a, b, t[0], t[2], at), mix(b, c, t[1], t[3], at), t[1], t[2], at));
      }
    }
    return out;
  }
  // Does the line a-b-c bend only a little at b? Then a curve may flow through b; otherwise b is a real corner.
  function gentle(a, b, c) {
    const [u, v] = [[b[0] - a[0], b[1] - a[1]], [c[0] - b[0], c[1] - b[1]]];
    return u[0] * v[0] + u[1] * v[1] > 0.6 * Math.hypot(...u) * Math.hypot(...v);
  }

  // Reads one letter's strokes (the notation is explained in trace-strokes.md) into lists of points.
  function readStrokes(text) {
    const pair = (t) => t.split(",").map(Number);
    return text.split(";").map((part) => {
      const bits = part.trim().split(/\s+/);
      const out = [];
      for (let i = 0; i < bits.length; i++) {
        if (bits[i][0] === "@") out.push(...oval(...pair(bits[i].slice(1))));
        else if (bits[i][0] !== "~") out.push(pair(bits[i]));
        else {
          const curve = [out[out.length - 1]];
          while (i < bits.length && bits[i][0] === "~") curve.push(pair(bits[i++].slice(1)));
          const [from, to] = [out[out.length - 2], i < bits.length && bits[i][0] !== "@" ? pair(bits[i]) : null];
          const n = curve.length;
          out.push(...smooth(curve, from && gentle(from, curve[0], curve[1]) && from, to && gentle(curve[n - 2], curve[n - 1], to) && to).slice(1));
          i--;
        }
      }
      return out;
    });
  }
  function oval(cx, cy, rx, ry, from, to) {
    const n = Math.max(2, Math.ceil(Math.abs(to - from) / 8));
    return Array.from({ length: n + 1 }, (_, k) => {
      const turn = ((from + ((to - from) * k) / n) * Math.PI) / 180;
      return [cx + rx * Math.cos(turn), cy + ry * Math.sin(turn)];
    });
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

  // Follows the strokes in order: the ink runs along the letter towards the finger, only forwards. Lifting half way is
  // fine, wobbling is fine, and the wrong end or the wrong stroke simply gets nowhere.
  const AHEAD = 7; // how many points further on the ink may run to in one step
  function follower(strokes, reach) {
    const paths = strokes.map((s) => evenly(s, reach / 3));
    const total = paths.reduce((n, p) => n + p.length, 0);
    let k = 0;
    let i = -1; // the last point reached on stroke k
    function step(p) {
      const path = paths[k];
      if (!path || (i < 0 && apart(path[0], p) > reach * 1.4)) return;
      if (i < 0) i = 0;
      let best = reach;
      const from = i;
      for (let j = from + 1; j <= Math.min(path.length - 1, from + AHEAD); j++) {
        const d = apart(path[j], p);
        if (d < best && d < apart(path[from], p)) [best, i] = [d, j];
      }
      if (i >= path.length - 1) [k, i] = [k + 1, -1];
    }
    const add = (a, b) => evenly([a, b], reach / 3).forEach(step);
    // The finger is up: a stroke that is nearly finished counts as finished.
    function lift() {
      if (paths[k] && i >= 0 && (i + 1) / paths[k].length >= PASS) [k, i] = [k + 1, -1];
    }
    // Is this a sensible place to put the pencil down?
    const starts = (p) => k >= paths.length || apart(paths[k][Math.max(0, i)], p) <= reach * 1.5;
    const full = () => (paths.slice(0, k).reduce((n, p) => n + p.length, 0) + i + 1) / total;
    const inked = () => paths.slice(0, k).concat(i >= 0 ? [paths[k].slice(0, i + 1)] : []);
    return { add, lift, starts, full, inked, inOrder: () => k >= paths.length, stroke: () => k, from: () => Math.max(0, i), path: () => paths[k] || null };
  }

  // The alphabets to choose from, each a list of { letter, say } in order.
  const NUMBERS = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine"];
  const LANGS = [["ta", "தமிழ்"], ["hi", "हिन्दी"], ["sa", "संस्कृतम्"], ["es", "español"], ["de", "Deutsch"], ["zh", "中文"]];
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
    if (r.word === r.letter) return `${r.letter} is “${r.sound}”, ${r.meaning} ${r.emoji}`; // a Chinese character is a whole word
    const says = r.sound === "silent" ? `${r.letter} is silent` : `${r.letter} says “${r.sound}”`;
    return r.word === "-" ? says : `${says}, as in ${r.word} (${r.wordsound}) ${r.emoji}, ${r.meaning}`;
  }

  const api = { LEVELS, PASS, pieces, tracer, readStrokes, strokesOf, fitStrokes, evenly, follower, alphabets };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.TraceLogic = api;
})(typeof window !== "undefined" ? window : undefined);
