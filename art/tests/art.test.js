// Node tests for the Art studio's pure logic: node --test tests/art.test.js
const test = require("node:test");
const assert = require("node:assert/strict");
const A = require("../site/js/art-logic.js");
const readFile = (f) => require("node:fs").readFileSync(require("node:path").join(__dirname, "../..", f), "utf8");
const { IDEAS, dealer } = require("../site/js/ideas.js");
const Dots = require("../site/js/dots-pictures.js");

function seeded(seed) {
  let s = seed % 2147483647 || 1;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}

test("mirror and kaleidoscope copies land where they should", () => {
  assert.deepEqual(A.mirrorPoints(10, 20, 100, 80, "plain"), [[10, 20]]);
  assert.deepEqual(A.mirrorPoints(10, 20, 100, 80, "mirror"), [[10, 20], [90, 20]]);
  const k = A.mirrorPoints(60, 30, 100, 100, "kaleido");
  assert.equal(k.length, 8);
  for (const [x, y] of k) assert.ok(Math.abs(Math.hypot(x - 50, y - 50) - Math.hypot(10, -20)) < 1e-9, "same distance from the middle");
  assert.equal(new Set(k.map((p) => p.join())).size, 8, "eight different places");
  assert.deepEqual(A.mirrorPoints(50, 50, 100, 100, "kaleido").map((p) => p.join()), Array(8).fill("50,50"), "the middle stays put");
});

test("colours, sizes and stickers are ready to use", () => {
  assert.equal(A.COLOURS.at(-1), "#ffffff", "the last colour is white (the eraser)");
  for (const c of A.COLOURS) assert.match(c, /^#[0-9a-f]{6}$/);
  assert.ok(A.SIZES.small < A.SIZES.medium && A.SIZES.medium < A.SIZES.large);
  assert.ok(A.STICKERS.length >= 8);
});

test("rainbow paint goes all the way round", () => {
  assert.equal(A.rainbowAt(0), A.rainbowAt(360));
  assert.equal(new Set(Array.from({ length: 36 }, (_, k) => A.rainbowAt(k * 10))).size, 36);
  for (const far of [0, 7.4, 359.6, 12345.678]) assert.match(A.rainbowAt(far), /^hsl\(([0-9]|[1-9][0-9]|[12][0-9]{2}|3[0-5][0-9]), 85%, 52%\)$/);
});

test("🎬 a drawing is watched from its first step to its last, never too fast or too long", () => {
  const bit = (n) => ({ from: [0, 0], to: [n, 0] });
  assert.deepEqual([A.replayPlan([]).ms, A.replayPlan([]).upTo(0)], [0, 0], "nothing to watch");
  const stickers = A.replayPlan([{ at: [1, 1] }, { at: [2, 2] }, { at: [3, 3] }]);
  assert.equal(stickers.ms, 1500);
  assert.deepEqual([0, 600, 1100, 1500, 9999].map(stickers.upTo), [0, 1, 2, 3, 3], "one sticker at a time");
  const long = Array.from({ length: 20000 }, () => bit(9));
  const plan = A.replayPlan(long);
  assert.equal(plan.ms, 9000);
  let before = 0;
  for (let t = 0; t <= plan.ms; t += 100) {
    const n = plan.upTo(t);
    assert.ok(n >= before && Math.abs(n / long.length - t / plan.ms) < 0.01, `${n} steps at ${t} ms`);
    before = n;
  }
  assert.equal(before, long.length);
});

test("every colouring page has numbered, drawable shapes inside the picture", () => {
  for (const name of A.PAGES) {
    for (let seed = 1; seed < 15; seed++) {
      const page = A.page(name, seeded(seed));
      assert.ok(page.shapes.length >= 8, `${name}: ${page.shapes.length} shapes`);
      page.shapes.forEach((s, i) => {
        assert.equal(s.id, i);
        assert.ok(["path", "circle", "rect", "ellipse"].includes(s.kind), s.kind);
        // One shape may have several outlines (a paw print): one tap colours them all.
        if (s.kind === "path") assert.match(s.d, /^M [\d.\s MLQAZ-]+$/, `${name} path ${i}`);
        if (s.kind === "path") for (const v of s.d.match(/-?[\d.]+/g)) assert.ok(+v >= -5 && +v <= 330, `${name} path ${i} leaves the page: ${v}`);
        if (s.kind === "circle") assert.ok(s.r > 0 && s.cx - s.r >= -1 && s.cx + s.r <= 301, `${name} circle ${i}`);
      });
      assert.ok(page.shapes[0].back || name === "mandala" ? true : page.shapes[0].back, "background first");
    }
  }
  assert.equal(A.page("dragon", Math.random), null);
});

test("lots of different pictures, in groups, each with its own button", () => {
  // User, 2026-12-27: "We need to add more options for art as it is same fish rocket elephant kite peacock".
  assert.ok(A.PAGES.length >= 25, `${A.PAGES.length} pages`);
  assert.equal(new Set(A.PAGE_LIST.map((p) => p.label)).size, A.PAGES.length, "no two buttons say the same");
  for (const g of Object.keys(A.GROUPS)) assert.ok(A.PAGE_LIST.filter((p) => p.group === g).length >= 3, `${g}: at least three pictures`);
  for (const p of A.PAGE_LIST) {
    assert.ok(A.GROUPS[p.group], `${p.id}: group ${p.group}`);
    assert.match(p.label, /^\p{Extended_Pictographic}\uFE0F? \S.{1,17}$/u, `${p.id}: an emoji and a short name`);
  }
  assert.equal(A.page("constructor", Math.random), null, "only our own pictures");
});

test("the monster, robot and butterfly are new every time; the others stay the same", () => {
  const looks = (name) => new Set(Array.from({ length: 40 }, (_, k) => JSON.stringify(A.page(name, seeded((k + 1) * 7919)).shapes))).size;
  for (const p of A.PAGE_LIST) {
    if (p.group === "new") assert.ok(looks(p.id) >= 12, `${p.id}: ${looks(p.id)} looks in 40 tries`);
    else assert.equal(looks(p.id), 1, p.id);
  }
});

test("mandalas are different from one another", () => {
  const seen = new Set();
  for (let seed = 1; seed < 30; seed++) {
    const m = A.mandala(seeded(seed));
    assert.ok(m.shapes[0].back, "the background circle goes underneath");
    seen.add(m.shapes.map((s) => s.d || s.r).join("|"));
  }
  assert.ok(seen.size >= 20, `${seen.size} different mandalas out of 29`);
});

test("every page has something that moves when it is finished, and styles.css knows every move", () => {
  const css = require("node:fs").readFileSync(require("node:path").join(__dirname, "../site/styles.css"), "utf8");
  for (const m of A.MOVES) assert.ok(css.includes(`.alive .mv-${m} {`), `no animation for ${m}`);
  const used = new Set();
  for (const name of A.PAGES) {
    const movers = A.page(name, seeded(3)).shapes.filter((s) => s.move);
    assert.ok(movers.length >= 2, `${name}: ${movers.length} moving shapes`);
    for (const s of movers) {
      assert.ok(A.MOVES.includes(s.move), `${name}: ${s.move}`);
      used.add(s.move);
      if (s.at) assert.ok(s.at.length === 2 && s.at.every(Number.isFinite), `${name}: turns around ${s.at}`);
    }
  }
  assert.deepEqual([...used].sort(), [...A.MOVES].sort(), "every move is used");
});

test("a tap just beside a tiny eye colours the eye, once what is under the finger is coloured", () => {
  const shapes = [{ id: 0, kind: "circle", cx: 100, cy: 100, r: 60 }, { id: 1, kind: "circle", cx: 80, cy: 90, r: 4 }, { id: 2, kind: "ellipse", cx: 120, cy: 90, rx: 4, ry: 5 }];
  const at = (white, id, spot) => A.tinyNear(shapes, white, id, spot, 14);
  assert.equal(at([true, true, true], 0, [88, 90]), 0, "a white face: the face itself");
  assert.equal(at([false, true, true], 0, [88, 90]), 1, "the face is coloured: the eye beside the finger");
  assert.equal(at([false, true, true], 0, [110, 92]), 2, "the nearest of two");
  assert.equal(at([false, false, true], 0, [88, 90]), 0, "that eye is done: the face again");
  assert.equal(at([false, true, true], 0, [100, 140]), 0, "too far from both");
  assert.equal(at([true, false, true], 1, [80, 90]), 1, "a coloured eye stays the eye when nothing tiny is near");
});

test("patterned and rainbow paints", () => {
  assert.deepEqual(Object.keys(A.PATTERNS), ["dots", "stripes", "stars"]);
  for (const [name, p] of Object.entries(A.PATTERNS)) assert.ok(p.size > 0 && p.marks.length > 0, name);
  assert.equal(new Set(A.RAINBOW).size, 7);
  assert.ok(!A.RAINBOW.includes("#ffffff"), "a rainbow tap always colours the shape");
});

test("🎲 ideas are short, all different, and dealt once each before any comes again", () => {
  assert.ok(IDEAS.length >= 40, `${IDEAS.length} ideas`);
  assert.equal(new Set(IDEAS.map((i) => i.toLowerCase())).size, IDEAS.length);
  assert.ok(IDEAS.filter((i) => i.startsWith("👫 Two of you: ")).length >= 4, "some are for two");
  assert.ok(readFile("art/CLAUDE.md").includes(`${IDEAS.length} silly things to draw`), "art/CLAUDE.md says how many");
  for (const idea of IDEAS) {
    assert.ok(idea.length <= 60 && idea === idea.trim() && !/[<>]|https?:/.test(idea), idea);
    assert.ok(!/\b(gun|knife|sword|blood|kill|dead|fat|ugly|stupid|meat|chicken|sausage|burger|egg)\b/i.test(idea), idea);
  }
  for (let seed = 1; seed < 40; seed++) {
    const next = dealer(IDEAS, seeded(seed));
    let last = null;
    for (let round = 0; round < 3; round++) {
      const seen = new Set();
      for (let i = 0; i < IDEAS.length; i++) {
        const idea = next();
        assert.notEqual(idea, last);
        seen.add((last = idea));
      }
      assert.equal(seen.size, IDEAS.length);
    }
  }
});

test("your own dots: never too close, never over the edge, 25 at most, and numbers that find a free place", () => {
  const own = [];
  assert.equal(Dots.addDot(own, -50, 900), null);
  assert.deepEqual(own, [[20, 380]], "kept on the paper");
  assert.equal(Dots.addDot(own, 40, 370), 0, "too close to the first");
  assert.equal(own.length, 1);
  assert.equal(Dots.labelsFor(own).flat().every(Number.isFinite), true, "one dot alone has a number, too");
  for (let seed = 1; seed < 60; seed++) {
    let s = seed * 104729;
    const rand = () => (s = (s * 16807) % 2147483647) / 2147483647;
    const dots = [];
    for (let i = 0; i < 400; i++) Dots.addDot(dots, rand() * 400, rand() * 400);
    assert.equal(dots.length, Dots.OWN.most, "room for all of them");
    assert.equal(Dots.addDot(dots, 200, 200), "full");
    const labels = Dots.labelsFor(dots);
    const gap = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
    labels.forEach((l, i) => {
      assert.ok(l.every((v) => v >= 14 && v <= 386), "on the paper");
      dots.forEach((d, k) => assert.ok(k === i || gap(l, d) >= 15, `seed ${seed}: number ${i + 1} lies on dot ${k + 1}`));
      labels.slice(i + 1).forEach((m) => assert.ok(gap(l, m) >= 15, `seed ${seed}: two numbers on top of each other`));
    });
  }
});

test("join the dots: the right number of dots, far enough apart for a finger, with numbers that can be read", () => {
  const most = { small: 10, middle: 20, big: 25 };
  const gap = ([a, b], [c, d]) => Math.hypot(a - c, b - d);
  assert.equal(new Set(Dots.PICTURES.map((p) => p.id)).size, Dots.PICTURES.length);
  for (const [level] of Dots.LEVELS) assert.ok(Dots.PICTURES.filter((p) => p.level === level).length >= 3, level);
  for (const p of Dots.PICTURES) {
    assert.ok(p.dots.length >= 6 && p.dots.length <= most[p.level], `${p.id}: ${p.dots.length} dots`);
    assert.ok(p.say && p.more.length && /^#[0-9a-f]{6}$/.test(p.fill), p.id);
    const labels = p.dots.map((_, i) => Dots.labelAt(p.dots, i));
    p.dots.forEach((a, i) => {
      assert.ok(a.every((v) => v >= 20 && v <= 392), `${p.id}: dot ${i + 1} is on the paper`);
      p.dots.slice(i + 1).forEach((b, k) => {
        assert.ok(gap(a, b) >= 32, `${p.id}: dots ${i + 1} and ${i + k + 2} are too close`);
        assert.ok(gap(labels[i], labels[i + k + 1]) >= 22, `${p.id}: the numbers ${i + 1} and ${i + k + 2} touch`);
      });
      assert.ok(gap(labels[i], a) >= 15, `${p.id}: the number ${i + 1} lies on its own dot (too near the edge)`);
      p.dots.forEach((b, k) => assert.ok(k === i || gap(labels[i], b) >= 15, `${p.id}: the number ${i + 1} lies on dot ${k + 1}`));
      assert.equal(Dots.dotNear(p.dots, a[0] + 3, a[1] - 3, 30), i);
    });
  }
  assert.equal(Dots.dotNear(Dots.PICTURES[0].dots, 1, 1, 30), -1);
  const n = Dots.PICTURES.length;
  for (const [file, words] of [["art/site/index.html", "surprise pictures"], ["README.md", "join-the-dots surprises"], ["art/CLAUDE.md", "hidden pictures"]]) {
    assert.ok(readFile(file).includes(`${n} ${words}`), `${file} should say ${n} ${words}`);
  }
});

test("the pages say how many colouring pictures there really are", () => {
  const scenes = Object.keys(require("../site/js/scenes.js").SCENES).length; // and the mandala, which is new every time
  for (const [file, words] of [["home/index.html", `colour ${scenes + 1} pictures`], ["README.md", `${scenes + 1} colouring pages`],
    ["art/site/index.html", `${scenes + 1} colouring pages`], ["art/site/index.html", `${scenes + 1} pictures to tap`], ["art/CLAUDE.md", `${scenes} more pictures`]]) {
    assert.ok(readFile(file).includes(words), `${file} should say "${words}"`);
  }
});

test("✏️ Draw with me: every drawing has a few short steps, and stays on the paper", () => {
  const { DRAWINGS } = require("../site/js/draw-steps.js");
  assert.ok(DRAWINGS.length >= 16);
  assert.equal(new Set(DRAWINGS.map((d) => d.id)).size, DRAWINGS.length);
  assert.equal(new Set(DRAWINGS.map((d) => d.emoji)).size, DRAWINGS.length);
  for (const { id, name, steps } of DRAWINGS) {
    assert.match(name, /^an? [a-z]+( [a-z]+)?$/, id);
    assert.ok(steps.length >= 4 && steps.length <= 6, id);
    for (const { say, d } of steps) {
      assert.ok(say.length <= 44 && /[.!?]$/.test(say), `${id}: ${say}`);
      // Walk along the path: every point it goes through is on the paper.
      let at = [0, 0];
      for (const [, c, rest] of d.matchAll(/([A-Z])([^A-Z]*)/g)) {
        const v = (rest.match(/-?[\d.]+/g) || []).map(Number);
        const ends = { M: 2, L: 2, Q: 4, A: 7, H: 1, V: 1, Z: 0 }[c];
        assert.ok(ends !== undefined && v.length === ends, `${id}: ${c}${rest}`);
        if (c === "H") at = [v[0], at[1]];
        else if (c === "V") at = [at[0], v[0]];
        else if (ends) at = v.slice(-2);
        assert.ok(at[0] >= 2 && at[0] <= 98 && at[1] >= 2 && at[1] <= 78, `${id}: ${say} goes to ${at}`);
      }
    }
  }
});

test("🎬 Flip book: undo, wipes and copies, and a film that never flashes", () => {
  const F = require("../site/js/flip-logic.js");
  const pages = F.book();
  assert.equal(pages.length, F.PAGES);
  assert.equal(F.copyBefore(pages, 0), false, "no page before the first");
  assert.equal(F.copyBefore(pages, 1), false, "nothing to copy yet");
  const a = { colour: "#e03131", points: [[1, 1]] };
  const b = { sticker: "🐟", at: [5, 5] };
  pages[0].push(a, { wipe: true }, b);
  assert.deepEqual(F.shown(pages[0]), [b], "what was wiped is gone");
  assert.ok(F.copyBefore(pages, 1) && F.copyBefore(pages, 2));
  pages[0].push(a);
  assert.deepEqual([F.shown(pages[1]), F.shown(pages[2])], [[b], [b]], "a copy does not change when the first page does");
  pages[3].push({ rub: true, points: [[1, 1]] });
  assert.deepEqual(F.filled(pages), [0, 1, 2]);
  pages[1].pop();
  assert.ok(F.isEmpty(pages[1]));
  for (const ms of Object.values(F.SPEEDS)) assert.ok(1000 / ms / 2 < 3, "light and dark fewer than three times a second");
});

test("🎬 Flip book: the example stays on the paper, every page differs, and the ideas are short", () => {
  const F = require("../site/js/flip-logic.js");
  const film = F.sample();
  assert.equal(new Set(film.map((p) => JSON.stringify(p))).size, F.PAGES);
  for (const p of film) for (const m of p) for (const [x, y] of m.points) assert.ok(x > 3 && x < F.W - 3 && y > 3 && y < F.H - 3, `${x}, ${y}`);
  assert.equal(new Set(F.IDEAS).size, F.IDEAS.length);
  for (const i of F.IDEAS) assert.ok(i.length <= 46 && /[.!]$/.test(i), i);
});

test("fill: stops at a line, paints its soft rim, says when it reached the sides, and leaves its own colour alone", () => {
  const w = 9, h = 7;
  const data = new Uint8ClampedArray(w * h * 4).fill(255);
  const set = (x, y, v) => data.set([v, v, v, 255], (y * w + x) * 4);
  const at = (x, y) => [...data.slice((y * w + x) * 4, (y * w + x) * 4 + 3)];
  for (let y = 0; y < h; y++) {
    set(4, y, 0); // a line down the middle
    set(3, y, 160); // and its soft edge
  }
  assert.deepEqual(A.floodFill(data, w, h, 1.7, 2.2, [200, 10, 10]), { painted: 21, sides: 3 });
  assert.deepEqual([at(0, 0), at(3, 6), at(4, 3), at(5, 3)], [[200, 10, 10], [200, 10, 10], [0, 0, 0], [255, 255, 255]]);
  assert.equal(A.floodFill(data, w, h, 0, 0, [200, 10, 10]).painted, 0);
  assert.equal(A.floodFill(data, w, h, -1, 99, [1, 2, 3]).painted, 0, "outside the paper");
});

test("colour by number: ten by ten, known colours, few enough paints, and no picture twice", () => {
  const { INKS, PICTURES, lettersOf } = require("../site/js/number-pictures.js");
  assert.equal(new Set(PICTURES.map((p) => p.name)).size, PICTURES.length);
  assert.ok(PICTURES.length >= 14 && new Set(PICTURES.map((p) => p.emoji)).size === PICTURES.length, "enough for a few afternoons");
  const rain = PICTURES.find((p) => p.name === "an umbrella in the rain").rows;
  assert.ok(rain.slice(4).every((r) => !r.includes("b")), "it's dry under the umbrella");
  for (const { name, rows } of PICTURES) {
    assert.equal(rows.length, 10, name);
    for (const r of rows) assert.match(r, new RegExp(`^[${Object.keys(INKS).join("")}]{10}$`), `${name}: ${r}`);
    const letters = lettersOf(rows);
    assert.ok(letters.length >= 3 && letters.length <= 7, `${name}: ${letters.length} colours`);
  }
});

test("mixing paints: the twelve colours are easy to tell apart, and behave like paint", () => {
  const M = require("../site/js/mix-logic.js");
  const far = (a, b) => Math.hypot(...a.map((v, i) => v - b[i]));
  const colours = M.FINDS.map((f) => M.colourOf(f.drops));
  M.FINDS.forEach((f, i) => {
    assert.equal(M.found(f.drops), i, f.name);
    const twice = Object.fromEntries(Object.entries(f.drops).map(([k, n]) => [k, 2 * n]));
    assert.ok(M.total(twice) <= M.MOST);
    assert.equal(M.found(twice), i, `${f.name}, twice as much`);
    assert.deepEqual(M.colourOf(twice), colours[i]);
    for (let j = 0; j < i; j++) assert.ok(far(colours[i], colours[j]) > 40, `${f.name} looks like ${M.FINDS[j].name}`);
  });
  for (const [k, , c] of M.PAINTS) assert.equal("#" + M.colourOf({ [k]: 3 }).map((v) => v.toString(16).padStart(2, "0")).join(""), c, "a paint alone stays itself");
  const [r, g, b] = M.colourOf({ y: 1, b: 1 });
  assert.ok(g > r && g > b, "yellow and blue make green, not grey");
  const sum = (d) => M.colourOf(d).reduce((a, v) => a + v, 0);
  assert.ok(sum({ r: 1, w: 1 }) > sum({ r: 1 }) && sum({ r: 1, k: 1 }) < sum({ r: 1 }), "white lightens, black darkens");
  assert.equal(M.colourOf({}), null);
  assert.equal(M.recipe({ r: 1, y: 2 }), "1 red and 2 yellow");
  assert.equal(M.recipe({ r: 1, y: 1, b: 1 }), "red, yellow and blue");
});

test("kolam: every line comes back, every quarter round every dot is drawn once, and the counts are right", () => {
  const K = require("../site/js/kolam-logic.js");
  for (const n of K.SIZES) {
    assert.equal(K.lines(n, K.blank(n)).length, n * n, "a ring for each dot");
    assert.equal(K.lines(n, K.blank(n).map(() => true)).length, n, "all joined: as many lines as dots in a row");
    for (let seed = 1; seed <= 20; seed++) {
      const rand = seeded(seed * 977);
      const joined = K.blank(n).map(() => rand() < 0.5);
      const all = K.lines(n, joined);
      assert.equal(all.reduce((sum, l) => sum + l.length, 0), 4 * n * n);
      for (const l of all) {
        for (const [x, y, dx, dy] of l) {
          assert.ok(x > 0 && y > 0 && x < n * K.CELL && y < n * K.CELL && Math.abs(Math.hypot(dx, dy) - 1) < 1e-9);
        }
        assert.match(K.path(l), /^M[\d. ]+(C[-\d. ]+)+Z$/);
      }
    }
  }
  const [p, q] = K.lines(5, K.blank(5).map(() => true))[0].slice(1); // joined all round, a line runs straight on through the crossings
  assert.ok(Math.abs((q[0] - p[0]) * p[3] - (q[1] - p[1]) * p[2]) < 1e-9 && (q[0] - p[0]) * p[2] > 0);
  const two = K.tap(3, K.blank(3), K.gateAt(3, 0, 0, true), false);
  assert.equal(K.lines(3, two).length, 8, "two rings become one figure of eight");
});

test("kolam: the mirror gives a gate its twins, and tapping twice changes nothing", () => {
  const K = require("../site/js/kolam-logic.js");
  assert.equal(K.twins(3, K.gateAt(3, 0, 0, true)).length, 4);
  assert.equal(K.twins(3, K.gateAt(3, 1, 0, true)).length, 2, "on the middle row");
  for (const n of K.SIZES) {
    K.gates(n).forEach((_, i) => {
      for (const t of K.twins(n, i)) assert.deepEqual(K.twins(n, t).sort(), K.twins(n, i).sort());
      assert.deepEqual(K.tap(n, K.tap(n, K.blank(n), i, true), i, true), K.blank(n));
    });
    for (let seed = 1; seed <= 15; seed++) {
      const joined = K.surprise(n, seeded(seed * 331));
      assert.ok(K.lines(n, joined).length <= n, "a surprise has few lines");
      joined.forEach((o, i) => K.twins(n, i).forEach((t) => assert.equal(joined[t], o, "the same on every side")));
    }
  }
});
