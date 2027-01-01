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
  const WORD = 44; // between two words
  const [STEM, PITCH] = [22, 46]; // a Hindi upright sign: how far its line stands from the letter, and its whole width
  // One letter with everything that joins on to it: பூ, ल्ली, or simply a.
  const CLUSTER = /(?:[\u0915-\u0939]\u094D(?=[\u0915-\u0939]))*\P{M}\p{M}*/gu;
  const clusters = (text) => text.match(CLUSTER) || [];
  const isHindi = (c) => /[\u0900-\u0963]/.test(c);
  const isMark = (c) => /\p{M}/u.test(c);
  const shift = (strokes, x, y = 0) => strokes.map((s) => s.map((p) => [p[0] + x, p[1] + y]));
  const across = (strokes) => {
    const xs = strokes.flat().map((p) => p[0]);
    return [Math.min(...xs), Math.max(...xs)];
  };
  const isTopLine = (s) => s.length === 2 && s[0][1] === 0 && s[1][1] === 0;
  // The upright line a sign joins on to: the last stroke that starts at the top, else the middle of the letter.
  function stemOf(strokes) {
    const stem = strokes.filter((s) => s[0][1] === 0 && !isTopLine(s)).pop();
    const [x0, x1] = across(strokes);
    return stem ? stem[0][0] : (x0 + x1) / 2;
  }

  // The signs table as sign -> { where, strokes }.
  const readSigns = (rows) => new Map(rows.map((r) => [r.sign.replace("\u25CC", ""), { where: r.where, strokes: readStrokes(r.strokes) }]));

  // One cluster, drawn from its left edge at 0: { strokes, tops, width }. tops are the bits of the line on top (Hindi
  // and Sanskrit), kept apart because they are written last. Null if a letter or a sign has no strokes to teach.
  function join(cluster, table, signs) {
    const whole = table.get(cluster);
    const parts = whole ? [cluster] : [...(/[\u0B80-\u0BFF]/.test(cluster) ? cluster.normalize("NFD") : cluster)];
    const letters = parts.filter((c) => whole || !isMark(c));
    const marks = whole ? [] : parts.filter(isMark);
    if (letters.length > 1) marks.splice(0, letters.length - 1); // these only say "joined to the next letter"
    let [strokes, tops, right, stem] = [[], [], 0, 0];
    for (const [i, letter] of letters.entries()) {
      if (!table.has(letter)) return null;
      let own = table.get(letter);
      const top = isHindi(letter) && isTopLine(own[own.length - 1]) ? own[own.length - 1] : null;
      if (top) own = own.slice(0, -1);
      stem = stemOf(own);
      if (i < letters.length - 1) own = own.filter((s) => !(s.length === 2 && s[0][0] === stem && s[1][0] === stem)); // half a letter: no upright line
      const [x0, x1] = across(top && i === letters.length - 1 ? [...own, top] : own);
      const by = right - x0;
      strokes.push(...shift(own, by));
      if (top) tops.push([top[0][0] + by, Math.min(top[1][0], x1) + by]);
      right += x1 - x0;
      stem += by;
    }
    for (const mark of marks) {
      const sign = signs && signs.get(mark);
      if (!sign) return null;
      const own = sign.strokes.filter((s) => !isTopLine(s));
      const line = sign.strokes.find(isTopLine);
      if (sign.where === "before") {
        const by = across(own)[1] + SPACE;
        strokes = [...own, ...shift(strokes, by)];
        [right, stem] = [right + by, stem + by];
      } else if (sign.where === "over") {
        [strokes, tops] = [shift(strokes, PITCH), tops.map((l) => l.map((x) => x + PITCH))];
        [right, stem] = [right + PITCH, stem + PITCH];
        strokes = [...own.map((s) => s.map(([x, y]) => [STEM + (x / 100) * (stem - STEM), y])), ...strokes];
        tops = [[0, PITCH], ...tops];
      } else if (sign.where === "back") {
        const to = right + STEM;
        strokes.push(...own.map((s) => s.map(([x, y]) => [stem + (x / 100) * (to - stem), y])));
        tops.push([right, right + PITCH]);
        [stem, right] = [to, right + PITCH];
      } else if (sign.where === "after") {
        strokes.push(...shift(own, right));
        if (line) {
          tops.push([right + line[0][0], right + line[1][0]]);
          stem = right + stemOf(own);
        }
        right += across(sign.strokes)[1];
      } else {
        const [x0, x1] = across(strokes);
        strokes.push(...shift(own, sign.where === "middle" ? (x0 + x1) / 2 : stem, sign.where === "bottom" ? 100 : 0));
      }
    }
    const x0 = Math.min(across(strokes)[0], ...tops.map((l) => l[0]));
    return { strokes: shift(strokes, -x0), tops: tops.map((l) => l.map((x) => x - x0)), width: (tops.length ? right : Math.max(right, across(strokes)[1])) - x0 };
  }

  // The strokes of a letter, a word or a few words, left to right. Null if anything in it has no strokes to teach.
  function strokesOf(text, table, signs) {
    const out = [];
    let tops = [];
    let x = 0;
    let before = "";
    const drawTops = () => {
      const lines = [];
      for (const [a, b] of tops) {
        const last = lines[lines.length - 1];
        if (last && a - last[1] <= 2) last[1] = Math.max(b, last[1]);
        else lines.push([a, b]);
      }
      out.push(...lines.map(([a, b]) => [[a, 0], [b, 0]]));
      tops = [];
    };
    for (const cluster of clusters(text)) {
      if (cluster === " ") {
        drawTops();
        x += WORD;
        before = "";
        continue;
      }
      const one = join(cluster, table, signs);
      if (!one) return null;
      if (isHindi(before) && !isHindi(cluster)) x += SPACE; // a full stop doesn't hang on to the line on top
      before = cluster;
      out.push(...shift(one.strokes, x));
      tops.push(...one.tops.map((l) => l.map((v) => v + x)));
      x += one.width + (isHindi(cluster) ? 0 : SPACE);
    }
    drawTops();
    return out;
  }

  // A long word or a sentence in bits that are big enough for a finger: whole words if they fit, else a word split evenly.
  const BIT = 560;
  function bits(text, table, signs) {
    const wide = (t) => {
      const [x0, x1] = across(strokesOf(t, table, signs));
      return x1 - x0;
    };
    if (/[\u4e00-\u9fff]/.test(text)) return hanBits(text);
    const out = [];
    for (const word of text.split(" ")) {
      const last = out[out.length - 1];
      if (last && !last.split && wide(`${last.text} ${word}`) <= BIT) last.text += ` ${word}`;
      else if (wide(word) <= BIT) out.push({ text: word });
      else out.push(...evenBits(clusters(word), wide).map((t) => ({ text: t, split: true })));
    }
    return out.map((b) => b.text);
  }
  // Chinese has no spaces, and one character can have a dozen strokes: a word at a time, or two little words together.
  // The browser knows where words end; an old one that doesn't gets two characters at a time.
  function hanBits(text) {
    const words = typeof Intl !== "undefined" && Intl.Segmenter ? [...new Intl.Segmenter("zh", { granularity: "word" }).segment(text)].map((s) => s.segment) : [...text];
    const size = (t) => (t.match(/[\u4e00-\u9fff]/g) || []).length;
    const out = [];
    for (const word of words.flatMap((w) => (size(w) > 3 ? [...w] : [w]))) {
      const last = out.length - 1;
      const stopped = last >= 0 && /[，。！？]$/.test(out[last]);
      if (last >= 0 && (!size(word) || (!stopped && size(out[last]) + size(word) <= 2))) out[last] += word;
      else out.push(word);
    }
    return out;
  }
  function evenBits(parts, wide) {
    for (let n = 2; n < parts.length; n++) {
      let best = null;
      const cut = (from, left, done) => {
        if (left === 1) {
          const all = [...done, parts.slice(from).join("")];
          const most = Math.max(...all.map(wide));
          if (!best || most < best.most) best = { most, all };
          return;
        }
        for (let to = from + 1; to <= parts.length - left + 1; to++) cut(to, left - 1, [...done, parts.slice(from, to).join("")]);
      };
      cut(0, n, []);
      if (best.most <= BIT) return best.all;
    }
    return parts;
  }

  // The same writing with the words on as many lines as they need, to look at when it's finished.
  function rowsOf(text, table, signs) {
    const rows = [];
    for (const word of text.split(" ")) {
      const last = rows[rows.length - 1];
      const longer = last && strokesOf(`${last} ${word}`, table, signs);
      if (longer && across(longer)[1] <= 760) rows[rows.length - 1] += ` ${word}`;
      else rows.push(word);
    }
    return linesOf(rows, table, signs);
  }
  // Each text on a line of its own.
  const linesOf = (rows, table, signs) => rows.flatMap((row, i) => shift(strokesOf(row, table, signs), 0, i * 210));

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
  const TINY = 4; // points on a path, each a third of the finger's reach apart
  const WOBBLE = 2; // points a finger may stop short by: on a short stroke that is more than the usual fifth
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
    // The finger is up: a stroke that is nearly finished counts as finished. So does a tiny one, like a dot, that was
    // started in the right place: it is shorter than a finger's own wobble.
    function lift() {
      if (!paths[k] || i < 0) return;
      const n = paths[k].length;
      if (n <= TINY || n - (i + 1) <= Math.max(WOBBLE, n * (1 - PASS))) [k, i] = [k + 1, -1];
    }
    // Is this a sensible place to put the pencil down?
    const starts = (p) => k >= paths.length || apart(paths[k][Math.max(0, i)], p) <= reach * 1.5;
    const full = () => (paths.slice(0, k).reduce((n, p) => n + p.length, 0) + i + 1) / total;
    const inked = () => paths.slice(0, k).concat(i >= 0 ? [paths[k].slice(0, i + 1)] : []);
    return { add, lift, starts, full, inked, inOrder: () => k >= paths.length, stroke: () => k, from: () => Math.max(0, i), path: () => paths[k] || null };
  }

  // Everything there is to write: sets of { letter, say } in order. kind: letters, words, lines (short sentences), paras (a few
  // sentences that belong together: `parts`, one { text, about } each) or
  // book (a question and a hint for each word and sentence; the answer is what you write).
  const NUMBERS = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine"];
  const LANGS = [["en", "English"], ["ta", "தமிழ்"], ["hi", "हिन्दी"], ["sa", "संस्कृतम्"], ["es", "español"], ["de", "Deutsch"], ["fr", "français"], ["zh", "中文"]];
  const KINDS = [["letters", "🔤 Letters"], ["words", "🐱 Words"], ["lines", "💬 Sentences"], ["paras", "📝 Paragraphs"], ["book", "📖 Book"], ["tales", "📚 Stories"]];
  function sets({ words, letters, spell, lines, paras = [], book, tales = [], shelves = [], taught = [] }) {
    const english = (which) => words.map((r) => ({ letter: r[which], word: r.word, say: `${r[which]} is for ${r.word} ${r.picture}` }));
    const list = [
      { key: "ABC", label: "ABC", lang: "en", kind: "letters", letters: english("capital") },
      { key: "abc", label: "abc", lang: "en", kind: "letters", letters: english("small") },
      { key: "123", label: "123", lang: "en", kind: "letters", letters: NUMBERS.map((name, n) => ({ letter: String(n), say: `${n} is ${name}${n ? ` ${"🥭".repeat(n)}` : ", no mangoes at all"}` })) },
    ];
    const page = new Map(book.map((r) => [r.meaning, r]));
    for (const [lang, label] of LANGS) {
      const own = letters.filter((r) => r.lang === lang && r.set !== "joins");
      if (own.length) list.push({ key: lang, label, lang, kind: "letters", letters: own.map((r) => ({ letter: r.letter, silent: r.sound === "silent", word: r.word === "-" || r.word === r.letter ? "" : r.word, say: sound(r) })) });
      const mine = (rows) => rows.filter((r) => r.lang === lang).map((r) => {
        const means = lang === "en" ? "" : ` (${r.sound}): ${r.meaning}`;
        return { letter: r.word, say: `You wrote ${r.word}${means}! ${r.picture}`.replace(/([.!?।。！])!/, "$1"), picture: r.picture, about: lang === "en" ? "" : `${r.sound} · ${r.meaning}`, meaning: r.meaning };
      });
      const [short, long] = [mine(spell), mine(lines)];
      // After our own easy ones, a shelf for each Study chapter. Its address (#ta-words/numbers) is what the chapter links to.
      const withShelves = (kind, easy) => {
        const more = shelves.filter((s) => s.kind === kind && s.langs.split(" ").includes(lang)).flatMap((s) =>
          mine(taught.filter((r) => r.set === s.set).map((r) => ({ ...r, picture: r.emoji })))
            .map((r, i) => ({ ...r, shelf: s.name, ...(i ? {} : { key: `${lang}-${kind}/${s.set}` }) })));
        return more.length ? [...easy.map((r) => ({ ...r, shelf: "⭐ Easy ones" })), ...more] : easy;
      };
      list.push({ key: `${lang}-words`, label, lang, kind: "words", letters: withShelves("words", short) });
      list.push({ key: `${lang}-lines`, label, lang, kind: "lines", letters: withShelves("lines", long) });
      const longer = paras.filter((r) => r.lang === lang).map((r) => {
        const [texts, sounds, means] = [r.text, r.sound, r.meaning].map((t) => t.split(" / "));
        const parts = texts.map((text, i) => ({ text, about: lang === "en" ? "" : `${sounds[i]} · ${means[i]}` }));
        return { letter: texts.join(lang === "zh" ? "" : " "), parts, name: r.title, say: `You wrote a whole paragraph! ${r.picture}`, picture: r.picture, about: "", key: `${lang}-paras/${r.key}` };
      });
      if (longer.length) list.push({ key: `${lang}-paras`, label, lang, kind: "paras", letters: longer });
      const pages = [...short, ...long].map((r) => ({ ...r, question: (page.get(r.meaning) || {}).question, hint: `${(page.get(r.meaning) || {}).hint} ${begins(r.letter)}` }));
      list.push({ key: `${lang}-book`, label, lang, kind: "book", letters: pages });
      // One page for each story that has a riddle. Its own address (#ta-tales/blue-jackal) is what the story links to.
      const told = tales.filter((r) => r.lang === lang).map((r) => ({
        letter: r.answer, say: lang === "ta" ? `${r.answer}! ${r.picture}` : `You wrote ${r.answer}! ${r.picture}`, picture: r.picture, about: "", title: r.title, riddleTitle: blankOut(r.title, r.answer),
        question: r.riddle, hint: `${r.hint} ${begins(r.answer, lang)}`, key: `${lang}-tales/${r.story}`, shelf: r.shelf, read: `../../stories/${r.book}/${r.story}/${lang === "en" ? "" : `${lang}/`}`,
      }));
      if (told.length) list.push({ key: `${lang}-tales`, label, lang, kind: "tales", letters: told });
    }
    return list;
  }
  // A story's title while its riddle is open: any word that holds the answer becomes a blank to fill.
  // Words change their endings: நீலம் is நீல in front of another word, வால் is வாலும், காடு is காட்டில், சோறு is சோற்றுக்கு, bangles is Bangle.
  function blankOut(title, answer) {
    const word = answer.toLowerCase();
    const roots = [word.replace(/ம்$|்$|ு$|s$/, ""), word.replace(/டு$/, "ட்ட").replace(/று$/, "ற்ற")];
    return title.split(" ").map((w) => (roots.some((r) => w.toLowerCase().includes(r)) ? "____" : w)).join(" ");
  }
  // How the answer starts: its first word if it's a sentence, else its first letter.
  function begins(text, lang) {
    if (lang === "ta") return `முதல் எழுத்து “${clusters(text)[0]}”.`; // the Stories book is all in the story's language
    const first = text.split(" ")[0];
    return `It starts with “${first !== text ? first : clusters(text)[0]}”.`;
  }
  function sound(r) {
    if (r.word === r.letter) return `${r.letter} is “${r.sound}”, ${r.meaning} ${r.emoji}`; // a Chinese character is a whole word
    const says = r.sound === "silent" ? `${r.letter} is silent` : `${r.letter} says “${r.sound}”`;
    return r.word === "-" ? says : `${says}, as in ${r.word} (${r.wordsound}) ${r.emoji}, ${r.meaning}`;
  }

  const api = { LEVELS, PASS, KINDS, pieces, tracer, readStrokes, readSigns, clusters, strokesOf, bits, rowsOf, linesOf, fitStrokes, evenly, follower, sets };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.TraceLogic = api;
})(typeof window !== "undefined" ? window : undefined);
