// Node tests for Magic pencil: node --test tests/trace.test.js
const test = require("node:test");
const assert = require("node:assert/strict");
const L = require("../site/js/trace-logic.js");
const WORDS = require("../site/js/data-trace-words.js");
const SPELL = require("../site/js/data-trace-spell.js");
const LINES = require("../site/js/data-trace-lines.js");
const PARAS = require("../site/js/data-trace-paras.js");
const BOOK = require("../site/js/data-trace-book.js");
const TALES = require("../site/js/data-trace-tales.js");
const SHELVES = require("../site/js/data-trace-sets.js");
const TAUGHT = require("../site/js/data-language-words.js");
const SIGNS = require("../site/js/trace-logic.js").readSigns(require("../site/js/data-trace-signs.js"));
const STROKES = new Map(require("../site/js/data-trace-strokes.js").map((r) => [r.letter, L.readStrokes(r.strokes)]));
const LETTERS = require("../site/js/data-language-letters.js");

const STEP = 10;
// A block of dots from (x, y), w by h dots.
const block = (x, y, w, h) => Array.from({ length: w * h }, (_, i) => [x + (i % w) * STEP, y + Math.floor(i / w) * STEP]);
// An "i": a stem, a gap, and a dot on top.
const I = [...block(300, 60, 3, 3), ...block(300, 150, 3, 20)];

test("separate pieces are found, like the dot on an i", () => {
  const p = L.pieces(I, STEP);
  assert.equal(new Set(p).size, 2);
  assert.equal(new Set(p.slice(0, 9)).size, 1);
  assert.equal(new Set(L.pieces(block(0, 0, 5, 5), STEP)).size, 1);
});

test("following the letter lights it with three stars, at every level", () => {
  for (const [name, level] of Object.entries(L.LEVELS)) {
    const t = L.tracer(I, STEP, level);
    assert.equal(t.look().done, false, name);
    t.add([310, 150], [310, 340]);
    t.add([310, 70], [310, 70]); // a tap makes the dot
    const look = t.look();
    assert.ok(look.done && look.stars === 3 && look.full === 1, `${name} ${JSON.stringify(look)}`);
  }
});

test("80% is always enough; a forgotten bit only costs a star", () => {
  assert.equal(L.PASS, 0.8);
  for (const [name, level] of Object.entries(L.LEVELS)) {
    const t = L.tracer(I, STEP, level);
    t.add([310, 150], [310, 340]); // no dot on the i
    const look = t.look();
    assert.ok(look.done && look.missing && look.stars === 2, `${name} ${JSON.stringify(look)}`);
    const line = L.tracer(block(100, 200, 40, 3), STEP, { ...level, reach: 12 });
    line.add([100, 210], [330, 210]);
    assert.equal(line.look().done, false, `${name}: 60%`);
    line.add([330, 210], [420, 210]);
    assert.equal(line.look().done, true, `${name}: a bit over 80%`);
  }
});

test("half a letter is not done, and no letter is ever done by itself", () => {
  const t = L.tracer(I, STEP, L.LEVELS.Beginner);
  t.add([310, 150], [310, 200]);
  assert.equal(t.look().done, false);
  const empty = L.tracer([], STEP, L.LEVELS.Beginner);
  empty.add([1, 1], [5, 5]);
  assert.equal(empty.look().done, false);
});

test("a wander costs a star, a big scribble costs two, but both still pass", () => {
  const t = L.tracer(I, STEP, L.LEVELS.Intermediate);
  t.add([310, 150], [310, 340]);
  t.add([310, 70], [310, 70]);
  t.add([310, 340], [380, 340]);
  assert.ok(t.look().done && t.look().stars === 2, JSON.stringify(t.look()));
  const s = L.tracer(I, STEP, L.LEVELS.Intermediate);
  for (let y = 20; y < 440; y += 30) s.add([20, y], [580, y]);
  assert.ok(s.look().done && s.look().stars === 1, JSON.stringify(s.look()));
});

test("ten alphabets, and words, sentences and a book in all eight languages, each once and with something to say", () => {
  const all = L.sets({ words: WORDS, letters: LETTERS, spell: SPELL, lines: LINES, paras: PARAS, book: BOOK, tales: TALES, shelves: SHELVES, taught: TAUGHT });
  assert.equal(new Set(all.map((s) => s.key)).size, all.length);
  for (const [kind] of L.KINDS.slice(1, -1)) assert.deepEqual(all.filter((s) => s.kind === kind).map((s) => s.lang), ["en", "ta", "hi", "sa", "es", "de", "fr", "zh"], kind);
  for (const s of all.filter((x) => !["letters", "tales", "paras"].includes(x.kind))) {
    assert.ok(s.letters.length >= 5, s.key);
    assert.equal(new Set(s.letters.map((r) => `${r.shelf} ${r.letter}`)).size, s.letters.length, `${s.key}: no repeats on a shelf`);
    for (const r of s.letters) {
      assert.ok(r.say.startsWith(`You wrote ${r.letter}`) && r.say.length <= 120 && !/[.?。।！]!/.test(r.say), r.say);
      assert.doesNotMatch(JSON.stringify(r), /undefined|null|\(-\)/);
    }
  }
  const sets = all.filter((s) => s.kind === "letters");
  assert.deepEqual(sets.map((s) => s.key), ["ABC", "abc", "123", "ta", "hi", "sa", "es", "de", "fr", "zh"]);
  assert.equal(sets[0].letters.map((r) => r.letter).join(""), "ABCDEFGHIJKLMNOPQRSTUVWXYZ");
  assert.equal(sets[1].letters.map((r) => r.letter).join(""), "abcdefghijklmnopqrstuvwxyz");
  assert.equal(sets[2].letters.map((r) => r.letter).join(""), "0123456789");
  assert.equal(sets[6].letters.length, 27, "Spanish has 27 letters");
  assert.equal(sets[7].letters.length, 30, "German has 30: 26, three with dots, and ß");
  assert.equal(sets[8].letters.length, 29, "French has 29 here: 26, and é, è, ç");
  assert.equal(sets[9].letters.length, 24, "the first 24 Chinese characters");
  for (const s of sets) {
    assert.ok(s.letters.length >= 10, s.key);
    assert.equal(new Set(s.letters.map((r) => r.letter)).size, s.letters.length, `${s.key}: no repeats`);
    for (const r of s.letters) {
      assert.ok(r.say.startsWith(r.letter) && r.say.length <= 120, r.say);
      assert.doesNotMatch(r.say, /undefined|null|\(-\)|“silent”/);
    }
  }
  // A word for x may hold the letter; every other English word starts with its own.
  for (const r of WORDS) assert.ok(r.small === "x" ? r.word.includes("x") : r.word.startsWith(r.small), r.word);
});

test("stroke notation: lines, ovals and dots", () => {
  assert.deepEqual(L.readStrokes("0,0 0,100 ; 5,20"), [[[0, 0], [0, 100]], [[5, 20]]]);
  const [half] = L.readStrokes("@50,50,10,20,-90,90");
  const near = (p, q) => assert.ok(Math.hypot(p[0] - q[0], p[1] - q[1]) < 1e-9, `${p} is not ${q}`);
  near(half[0], [50, 30]);
  near(half[half.length - 1], [50, 70]);
  assert.ok(half.every((p) => p[0] >= 50 - 1e-9), "the right half");
});

test("stroke notation: ~ makes a smooth curve through every point", () => {
  const [s] = L.readStrokes("0,0 ~50,50 ~100,0 100,-50");
  assert.deepEqual([s[0], s[s.length - 1]], [[0, 0], [100, -50]]);
  for (const p of [[50, 50], [100, 0]]) assert.ok(s.some((q) => Math.hypot(p[0] - q[0], p[1] - q[1]) < 1e-9), `goes through ${p}`);
  assert.ok(s.length > 12 && s.flat().every(Number.isFinite));
});

test("every letter of every alphabet has strokes, each letter once", () => {
  const rows = require("../site/js/data-trace-strokes.js");
  assert.equal(new Set(rows.map((r) => r.letter)).size, rows.length);
  for (const s of L.sets({ words: WORDS, letters: LETTERS, spell: SPELL, lines: LINES, paras: PARAS, book: BOOK, tales: TALES, shelves: SHELVES, taught: TAUGHT }).filter((x) => x.kind === "letters")) {
    const [top, bottom] = ["ta", "hi", "sa"].includes(s.key) ? [-60, 155] : [-1, 141];
    for (const r of s.letters) {
      const strokes = L.strokesOf(r.letter, STROKES);
      assert.ok(strokes && strokes.flat().every((p) => p.every(Number.isFinite) && p[1] >= top && p[1] <= bottom), r.letter);
    }
  }
});

test("Hindi and Sanskrit: the line on top runs left to right", () => {
  for (const s of L.sets({ words: WORDS, letters: LETTERS, spell: SPELL, lines: LINES, paras: PARAS, book: BOOK, tales: TALES, shelves: SHELVES, taught: TAUGHT }).filter((x) => ["hi", "sa"].includes(x.key))) {
    for (const r of s.letters) {
      const lines = STROKES.get(r.letter).filter((k) => k.length === 2 && k[0][1] === 0 && k[1][1] === 0);
      assert.equal(lines.length, 1, r.letter);
      assert.ok(lines[0][0][0] < lines[0][1][0], r.letter);
    }
  }
});

test("within a stroke nothing jumps: each oval starts where the line before it stopped", () => {
  for (const { letter, strokes } of require("../site/js/data-trace-strokes.js")) {
    for (const stroke of strokes.split(";")) {
      const bits = stroke.trim().split(/\s+/);
      for (let i = 1; i < bits.length; i++) {
        if (bits[i][0] !== "@") continue; // a point is meant to be a line or a curve away
        const [before, [oval]] = [L.readStrokes(bits.slice(0, i).join(" "))[0], L.readStrokes(bits[i])];
        const [a, b] = [before[before.length - 1], oval[0]];
        assert.ok(Math.hypot(a[0] - b[0], a[1] - b[1]) <= 3.5, `${letter}: ${a} to ${b}`);
      }
    }
  }
});

const [REACH, RAILS] = [34, 46]; // freehand levels, and Beginner
const write = (guide, stroke) => {
  guide.add(stroke[0], stroke[0]);
  for (let i = 1; i < stroke.length; i++) guide.add(stroke[i - 1], stroke[i]);
};

test("writing the strokes in order is noticed, for every letter", () => {
  for (const [letter, raw] of STROKES) {
    const { strokes } = L.fitStrokes(raw, 600, 440, 62, 3.2);
    for (const reach of [REACH, RAILS]) {
    const g = L.follower(strokes, reach);
    assert.equal(g.inOrder(), false, letter);
    strokes.forEach((s, k) => {
      assert.equal(g.stroke(), k, `${letter} stroke ${k + 1}`);
      assert.ok(g.starts(s[0]), letter);
      write(g, s);
      g.lift();
    });
    assert.ok(g.inOrder() && g.path() === null, `${letter}: stopped at stroke ${g.stroke() + 1}`);
    }
  }
});

test("on rails a very shaky finger still writes every letter, and the ink never leaves it", () => {
  let seed = 1;
  const shake = () => (((seed = (seed * 16807) % 2147483647) / 2147483647) - 0.5) * 44; // up to 22 each way
  // Each letter gets the same wobbles whatever else is in the table: three different shaky fingers.
  for (const [letter, raw, first] of [...STROKES].flatMap(([l, r]) => [7, 77, 777].map((n) => [l, r, n]))) {
    seed = first;
    const { strokes, scale } = L.fitStrokes(raw, 600, 440, 62, 3.2);
    const g = L.follower(strokes, RAILS * Math.max(0.8, Math.min(1, scale / 3.2)));
    for (const s of strokes) {
      write(g, L.evenly(s, 12).map(([x, y]) => [x + shake(), y + shake()]));
      g.lift();
    }
    assert.ok(g.inOrder(), `${letter}: ${g.full()}`);
    assert.equal(g.full(), 1, letter);
    const own = strokes.flatMap((s) => L.evenly(s, 1));
    for (const p of g.inked().flat()) assert.ok(own.some((q) => Math.hypot(p[0] - q[0], p[1] - q[1]) < 1.5), letter);
  }
});

test("on rails: a tiny stroke is done once it is started in the right place", () => {
  const g = L.follower([[[300, 50], [300, 85]], [[100, 50], [500, 50]]], RAILS);
  g.add([500, 380], [500, 380]);
  g.lift();
  assert.equal(g.stroke(), 0, "not from far away");
  g.add([300, 50], [300, 50]);
  g.lift();
  assert.equal(g.stroke(), 1);
  g.add([100, 50], [100, 50]);
  g.lift();
  assert.equal(g.stroke(), 1, "a long stroke needs more than a tap");
});

test("on rails: a short stroke may stop a wobble short, but a tap or half of it is not enough", () => {
  const short = [[300, 50], [300, 126]]; // six points, a third of the reach apart
  for (const [to, done] of [[50, 0], [80, 0], [100, 1]]) {
    const g = L.follower([short, [[100, 50], [500, 50]]], RAILS);
    write(g, [[300, 50], [300, to]]);
    g.lift();
    assert.equal(g.stroke(), done, `stopped at ${to}`);
  }
});

test("on rails: the wrong place gets nowhere, most of a stroke is enough, a short try is not", () => {
  const down = [[300, 50], [300, 390]];
  const g = L.follower([down, [[100, 50], [500, 50]]], RAILS);
  g.add([500, 380], [520, 300]);
  assert.deepEqual([g.full(), g.inked()], [0, []], "no ink away from the letter");
  g.add([300, 390], [300, 200]);
  assert.equal(g.full(), 0, "not from the wrong end");
  g.add([300, 50], [300, 200]);
  g.lift();
  assert.equal(g.stroke(), 0, "under half way");
  g.add([300, 200], [300, 340]);
  g.lift();
  assert.equal(g.stroke(), 1, "85% counts");
});

test("a long stroke drawn backwards, or the strokes the wrong way round, is not the right order", () => {
  for (const letter of ["l", "L", "C", "S", "7", "T", "E", "A", "ட", "ப", "ல", "त", "ट"]) {
    const { strokes } = L.fitStrokes(STROKES.get(letter), 600, 440, 62, 3.2);
    const g = L.follower(strokes, REACH);
    for (const s of strokes) write(g, [...s].reverse());
    assert.equal(g.inOrder(), false, `${letter} backwards`);
  }
  const { strokes } = L.fitStrokes(STROKES.get("T"), 600, 440, 62, 3.2);
  const g = L.follower(strokes, REACH);
  assert.equal(g.starts(strokes[1][0]), false, "the bar of a T comes second");
  write(g, strokes[1]);
  write(g, strokes[0]);
  assert.equal(g.inOrder(), false);
});

test("lifting the finger half way down is fine", () => {
  const g = L.follower([[[300, 50], [300, 390]]], REACH);
  g.add([300, 50], [300, 200]);
  assert.ok(!g.inOrder() && g.starts([300, 205]));
  g.add([300, 205], [300, 390]);
  assert.ok(g.inOrder());
});

test("English words: short, no repeats, big enough for a finger, letters never touching", () => {
  const english = SPELL.filter((r) => r.lang === "en");
  assert.ok(english.length >= 20);
  for (const { word, picture } of english) {
    assert.ok(/^[a-z]{3,5}$/.test(word) && picture, word);
    const strokes = L.strokesOf(word, STROKES);
    const fit = L.fitStrokes(strokes, 600, 440, 62, 3.2);
    assert.ok(fit.scale >= 1.4, `${word}: ${fit.scale}`);
    assert.ok(fit.strokes.flat().every(([x, y]) => x >= 61 && x <= 539 && y >= 61 && y <= 379), word);
    let edge = -Infinity;
    let k = 0;
    for (const letter of word) {
      const mine = strokes.slice(k, (k += STROKES.get(letter).length)).flat().map((p) => p[0]);
      assert.ok(Math.min(...mine) - edge >= 20, `${word}: ${letter}`);
      edge = Math.max(...mine);
    }
  }
});

test("🖨️ a practice sheet for every letter and word stays on the paper, with a dot and number for each stroke", () => {
  const S = require("../site/js/trace-sheet.js");
  const sets = L.sets({ words: WORDS, letters: LETTERS, spell: SPELL, lines: LINES, paras: PARAS, book: BOOK, tales: TALES, shelves: SHELVES, taught: TAUGHT });
  let sheets = 0;
  for (const set of sets) {
    for (const { letter } of set.letters) {
      const strokes = L.strokesOf(letter, STROKES, SIGNS);
      const p = S.plan(strokes);
      sheets++;
      const [w, h] = p.size;
      const inside = (q, m, what) => assert.ok(q[0] >= m && q[0] <= w - m && q[1] >= m && q[1] <= h - m, `${set.key} ${letter}: ${what} at ${q}`);
      p.model.strokes.flat().forEach((q) => inside(q, p.model.width / 2, "the big letter"));
      assert.deepEqual(p.model.signs.map((s) => s.n), strokes.map((_, i) => i + 1));
      for (const s of p.model.signs) inside(s.dot, 13, "a dot");
      assert.ok(["pale", "dots", "empty"].every((k) => p.boxes.some((b) => b.look === k)), `${letter}: trace, join, and do it alone`);
      for (const b of p.boxes) {
        inside([b.x + b.w, b.y + b.h], 0, "a box");
        for (const q of b.strokes.flat()) assert.ok(q[0] > b.x && q[0] < b.x + b.w && q[1] > b.y && q[1] < b.y + b.h, `${letter} leaves its box`);
      }
    }
  }
  assert.ok(sheets > 250, `${sheets} sheets`);
  const a = S.plan(L.strokesOf("A", STROKES)).model.signs;
  assert.ok(Math.hypot(a[0].dot[0] - a[1].dot[0], a[0].dot[1] - a[1].dot[1]) >= 26, "both strokes of A start at the top, but their dots don't hide each other");
});

/* ---------- Words and sentences in every language, and the book ---------- */

const OWN = [...SPELL, ...LINES]; // ours; the book has a page for each
const CHAPTERS = SHELVES.flatMap((s) => TAUGHT.filter((r) => r.set === s.set && s.langs.split(" ").includes(r.lang)));
const SENTENCES = PARAS.flatMap((r) => r.text.split(" / ").map((word) => ({ lang: r.lang, word })));
const TEXTS = [...OWN, ...CHAPTERS, ...SENTENCES];

test("📝 paragraphs: the same ones in every language, three or four sentences, each with its sound and meaning", () => {
  const S = require("../site/js/trace-sheet.js");
  const sets = L.sets({ words: WORDS, letters: LETTERS, spell: SPELL, lines: LINES, paras: PARAS, book: BOOK, shelves: SHELVES, taught: TAUGHT }).filter((s) => s.kind === "paras");
  const keys = sets[0].letters.map((r) => r.key.split("/")[1]);
  assert.ok(sets.length === 8 && keys.length >= 3);
  for (const r of PARAS) {
    const n = r.text.split(" / ").length;
    assert.ok(n >= 3 && n <= 4, r.text);
    for (const other of [r.sound, r.meaning]) assert.equal(other.split(" / ").length, r.lang === "en" ? 1 : n, `${r.lang} ${r.key}: one for each sentence`);
    for (const t of r.text.split(" / ")) assert.match(t, /[.!?।。！？]$/, t);
  }
  for (const s of sets) {
    assert.deepEqual(s.letters.map((r) => r.key), keys.map((k) => `${s.lang}-paras/${k}`));
    for (const r of s.letters) {
      assert.equal(r.parts.map((p) => p.text).join(s.lang === "zh" ? "" : " "), r.letter);
      assert.doesNotMatch(JSON.stringify(r), /undefined|null| \/ /);
      const rows = r.parts.map((p) => L.strokesOf(p.text, STROKES, SIGNS));
      const all = L.fitStrokes(L.linesOf(r.parts.map((p) => p.text), STROKES, SIGNS), 600, 440, 50, 1.6);
      assert.ok(all.scale >= 0.17, `${r.key}: ${all.scale} on the finished page`);
      const sheet = S.planRows(rows);
      const [w, h] = sheet.size;
      assert.equal(sheet.boxes.length, rows.length * 2, "a line to trace and an empty one, for each sentence");
      for (const b of sheet.boxes) {
        assert.ok(b.x >= 0 && b.x + b.w <= w && b.y >= 0 && b.y + b.h <= h, `${r.key}: a box off the paper`);
        for (const q of b.strokes.flat()) assert.ok(q[0] > b.x && q[0] < b.x + b.w && q[1] > b.y && q[1] < b.y + b.h, `${r.key} leaves its box`);
      }
    }
  }
});

test("a shelf for each Study chapter: its own words, after the easy ones, at its own address", () => {
  const all = L.sets({ words: WORDS, letters: LETTERS, spell: SPELL, lines: LINES, paras: PARAS, book: BOOK, tales: TALES, shelves: SHELVES, taught: TAUGHT });
  assert.equal(new Set(SHELVES.map((s) => s.name)).size, SHELVES.length);
  for (const { kind, set, name, langs } of SHELVES) {
    assert.ok(["words", "lines"].includes(kind) && name, set);
    for (const lang of langs.split(" ")) {
      const s = all.find((x) => x.key === `${lang}-${kind}`);
      const mine = s.letters.filter((r) => r.shelf === name);
      assert.ok(mine.length >= 6, `${lang} ${set}: ${mine.length}`);
      assert.deepEqual(mine.map((r) => r.key), [`${s.key}/${set}`, ...mine.slice(1).map(() => undefined)]);
      assert.ok(mine.every((r) => r.picture && r.about && r.letter), `${lang} ${set}`);
      assert.equal(s.letters[0].shelf, "⭐ Easy ones");
    }
  }
  assert.ok(all.filter((s) => s.lang === "en" && s.kind !== "tales").every((s) => s.letters.every((r) => !r.shelf)), "English has no Study chapters");
  assert.ok(all.filter((s) => s.kind === "book").every((s) => s.letters.every((r) => !r.shelf && r.question)), "the book is as it was");
});

test("every word and sentence can be drawn: each letter and each sign has strokes", () => {
  for (const { lang, word } of TEXTS) {
    assert.equal(word, word.normalize("NFC"), word);
    const missing = L.clusters(word).filter((c) => c !== " " && !L.strokesOf(c, STROKES, SIGNS));
    assert.deepEqual(missing, [], `${lang} ${word}: draw these in trace-strokes.md or trace-signs.md`);
    assert.ok(L.strokesOf(word, STROKES, SIGNS).flat(2).every(Number.isFinite), word);
  }
  assert.equal(L.strokesOf("क्‍☃", STROKES, SIGNS), null, "no strokes, nothing to teach");
});

test("signs join on where they should", () => {
  const box = (text) => {
    const pts = L.strokesOf(text, STROKES, SIGNS).flat();
    return [0, 1].flatMap((i) => [Math.min(...pts.map((p) => p[i])), Math.max(...pts.map((p) => p[i]))]);
  };
  const tops = (text) => L.strokesOf(text, STROKES, SIGNS).filter((s) => s.length === 2 && s[0][1] === 0 && s[1][1] === 0);
  assert.deepEqual(L.clusters("बिल्ली பூனை a!"), ["बि", "ल्ली", " ", "பூ", "னை", " ", "a", "!"]);
  assert.equal(tops("दादी").length, 1, "one line on top of the whole word");
  assert.deepEqual(L.strokesOf("दादी", STROKES, SIGNS).pop(), tops("दादी")[0], "written last");
  assert.equal(tops("मम माता").length, 2, "a line for each word");
  assert.equal(tops("हाथी").length, 2, "थ has an opening in its line");
  assert.ok(box("मे")[2] < -30 && box("मु")[3] > 125 && box("म")[2] === 0, "above and below");
  assert.ok(box("ம்")[2] === -32 && box("ம")[2] >= 0, "the dot of ம்");
  const [first] = L.strokesOf("मि", STROKES, SIGNS);
  assert.deepEqual(first, [[22, 0], [22, 100]], "ि is written before its letter");
  assert.equal(L.strokesOf("னை", STROKES, SIGNS).length, 2, "ை comes before ன");
  assert.equal(L.strokesOf("ல", STROKES, SIGNS).length, L.strokesOf("ல", STROKES).length);
  assert.ok(box("ल्ल")[1] < 2 * box("ल")[1], "the first of two joined letters loses its upright line");
});

test("words and sentences come in bits a finger can write, and the bits make the whole again", () => {
  for (const { word } of TEXTS) {
    const bits = L.bits(word, STROKES, SIGNS);
    assert.ok(bits.length >= 1 && bits.length <= 6, `${word}: ${bits.length} bits`);
    assert.equal(bits.join("").replace(/ /g, ""), word.replace(/ /g, ""), word);
    for (const b of bits) {
      const { scale, strokes } = L.fitStrokes(L.strokesOf(b, STROKES, SIGNS), 600, 440, 62, 3.2);
      assert.ok(scale >= 0.8, `${word}, ${b}: only ${scale}`);
      const g = L.follower(strokes, RAILS * Math.max(0.8, Math.min(1, scale / 3.2)));
      for (const s of strokes) {
        write(g, s);
        g.lift();
      }
      assert.ok(g.inOrder(), `${word}, ${b}: stopped at stroke ${g.stroke() + 1}`);
    }
    const all = L.fitStrokes(L.rowsOf(word, STROKES, SIGNS), 600, 440, 50, 1.6);
    assert.ok(all.scale >= 0.33, `${word}: ${all.scale} on the finished page`); // only to look at: long Tamil sentences are small here
  }
});

test("Chinese sentences come a word or two at a time, big enough for all those strokes", () => {
  const cut = (t) => L.bits(t, STROKES, SIGNS).join(" | ");
  assert.equal(cut("今天我在看书"), "今天 | 我在 | 看书");
  assert.equal(cut("来，我们一起玩"), "来， | 我们 | 一起 | 玩");
  assert.equal(cut("这是什么？"), "这是 | 什么？");
  const { Segmenter } = Intl;
  const check = () => {
    for (const { word } of TEXTS.filter((r) => /[\u4e00-\u9fff]/.test(r.word))) {
      for (const b of L.bits(word, STROKES, SIGNS)) {
        assert.ok(L.fitStrokes(L.strokesOf(b, STROKES, SIGNS), 600, 440, 62, 3.2).scale >= 1.4, `${word}, ${b}: too small`);
        assert.ok(/[\u4e00-\u9fff]/.test(b) && b.match(/[\u4e00-\u9fff]/g).length <= 3, `${word}: ${b}`);
      }
    }
  };
  check();
  try {
    delete Intl.Segmenter; // a browser that doesn't know Chinese words
    check();
    assert.equal(cut("我看书"), "我看 | 书");
  } finally { Intl.Segmenter = Segmenter; }
});

test("the Stories book: a page and an address for every riddle, an answer we can draw, and a way back to the story", () => {
  const books = L.sets({ words: WORDS, letters: LETTERS, spell: SPELL, lines: LINES, paras: PARAS, book: BOOK, tales: TALES, shelves: SHELVES, taught: TAUGHT }).filter((s) => s.kind === "tales");
  assert.deepEqual(books.map((s) => s.key), ["en-tales", "ta-tales"]);
  assert.equal(books.reduce((n, s) => n + s.letters.length, 0), TALES.length);
  assert.equal(books[0].letters.find((r) => r.key === "en-tales/jackal-and-drum").riddleTitle, "The Jackal and the ____");
  assert.equal(books[1].letters.find((r) => r.key === "ta-tales/blue-jackal").riddleTitle, "____ நரி");
  // A Tamil word with another ending is still the answer: வால் in வாலும், காடு in காட்டில்.
  const blanked = { "ta-tales/bhima-and-the-tail": /குரங்கின் ____$/, "ta-tales/to-the-forest": /^____ பதினான்கு/, "ta-tales/faithful-dog": /விசுவாசமான ____$/, "ta-tales/one-grain-of-rice": /^ஒரு பானை ____ ஒரு ____ பதம்$/, "en-tales/bangle-seller": /The ____ Seller$/ };
  for (const [key, title] of Object.entries(blanked)) assert.match(books.flatMap((s) => s.letters).find((r) => r.key === key).riddleTitle, title);
  for (const s of books) {
    assert.ok(s.letters.length >= 154, s.key);
    assert.equal(new Set(s.letters.map((r) => r.key)).size, s.letters.length, "each story has its own address");
    for (const r of s.letters) {
      assert.ok(L.strokesOf(r.letter, STROKES, SIGNS), `${r.key}: ${r.letter} has a letter with no row in trace-strokes.md`);
      assert.match(r.key, new RegExp(`^${s.key}/[a-z0-9-]+$`));
      assert.match(r.read, s.lang === "en" ? /^\.\.\/\.\.\/stories\/[a-z-]+\/[a-z0-9-]+\/$/ : /^\.\.\/\.\.\/stories\/[a-z-]+\/[a-z0-9-]+\/ta\/$/);
      assert.ok(!r.riddleTitle.toLowerCase().includes(r.letter.toLowerCase()), `${r.key}: the title gives it away`);
      assert.ok(r.title && r.picture && r.shelf && r.question.endsWith("?") && r.hint.length <= 190 && !r.question.includes(r.letter), r.key);
      assert.doesNotMatch(JSON.stringify(r), /undefined|null/);
    }
  }
});

test("the book: a question and a hint for every meaning, and neither gives the answer away", () => {
  const pages = new Map(BOOK.map((r) => [r.meaning, r]));
  assert.equal(pages.size, BOOK.length, "no repeats");
  assert.deepEqual([...new Set(OWN.map((r) => r.meaning))].filter((m) => !pages.has(m)), [], "meanings without a page");
  assert.deepEqual([...pages.keys()].filter((m) => !OWN.some((r) => r.meaning === m)), [], "pages nobody can reach");
  for (const { meaning, question, hint } of BOOK) {
    assert.ok(question.includes("?") && question.length <= 170 && hint.length <= 90, meaning);
    assert.doesNotMatch(question + hint, new RegExp(`\\b${meaning.replace(/[?]/g, "")}\\b`, "i"), `${meaning}: the answer is in there`);
  }
  for (const { lang, word, sound, meaning, picture } of OWN) assert.ok(picture && meaning && (lang === "en" ? sound === "-" : /^[a-zà-ǜ' ?]+$/.test(sound)), `${word}: ${sound}`);
});

test("words that Study teaches too are spelt and sounded the same way here", () => {
  const study = require("../../study/site/js/data-language-words.js");
  const bare = (s) => s.replace(/[.!?।。！？¿]/g, "").trim();
  let same = 0;
  for (const r of OWN) {
    const twin = study.find((o) => o.lang === r.lang && bare(o.word) === bare(r.word));
    if (!twin) continue;
    same++;
    assert.deepEqual([bare(r.sound), bare(r.meaning)], [bare(twin.sound), bare(twin.meaning)], r.word);
  }
  assert.ok(same > 40, `${same} in both`);
});
