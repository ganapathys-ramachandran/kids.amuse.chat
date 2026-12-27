// Pure logic for the picture quizzes in Maths, Science and the language lessons: makes the rounds of a
// game. No DOM, no storage. A round is { ask, options, answer, why } plus something to look at: `tray`
// [rows, columns], `pie` [coloured, slices], `trail` [numbers], `blocks` [hundreds, tens, ones], `big`
// { text, label }, `clock` [hour, minute], `shape` { sides, turn }, `chart` [{ emoji, name, n }],
// `word` { text, lang, sound } or `emoji`.
// `optionLang` is the language of the buttons when it isn't English.
(function (root) {
  "use strict";

  const pick = (rand, n) => Math.min(n - 1, Math.floor(rand() * n));
  function shuffle(list, rand) {
    const a = list.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = pick(rand, i + 1);
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  // Three buttons in a random order: the right answer and two different wrong ones.
  function withOptions(round, right, wrongs, rand) {
    const others = [...new Set(wrongs)].filter((w) => w !== right);
    const options = shuffle([right, ...shuffle(others, rand).slice(0, 2)], rand);
    return { ...round, options, answer: options.indexOf(right) };
  }

  // n different things from make(), compared by key().
  function different(n, make, key) {
    const out = new Map();
    for (let tries = 0; out.size < n && tries < 500; tries++) {
      const x = make();
      if (!out.has(key(x))) out.set(key(x), x);
    }
    return [...out.values()];
  }

  /* Maths 1: rows of idlis. */
  function trays(rand, n = 4) {
    return different(n, () => [2 + pick(rand, 4), 2 + pick(rand, 4)], String).map(([r, c]) => {
      const total = r * c;
      return withOptions({ ask: `${r} rows of ${c}. How many idlis?`, tray: [r, c], why: `${r} × ${c} = ${total}` },
        String(total), [r + c, total + c, total - 1, total + 1].map(String), rand);
    });
  }

  /* Maths 2: how much of the dosa is coloured? Only fractions in their simplest form, so one answer is right. */
  const FRACTIONS = Object.freeze([[1, 2], [1, 3], [2, 3], [1, 4], [3, 4], [1, 5], [2, 5], [1, 6], [5, 6]]);
  function slices(rand, n = 4) {
    const name = ([k, m]) => `${k}/${m}`;
    return shuffle(FRACTIONS, rand).slice(0, n).map((f) =>
      withOptions({ ask: "How much of the dosa has chutney on it?", pie: f, why: `${f[0]} out of ${f[1]} equal slices = ${name(f)}` },
        name(f), FRACTIONS.map(name), rand));
  }

  /* Maths 3: what comes next on the number trail? */
  function trails(rand, n = 4) {
    return different(n, () => [1 + pick(rand, 9), [2, 3, 4, 5, 10][pick(rand, 5)]], String).map(([start, step]) => {
      const trail = [0, 1, 2, 3].map((i) => start + i * step);
      const next = start + 4 * step;
      return withOptions({ ask: "What number comes next?", trail, why: `Add ${step} each time: ${trail[3]} + ${step} = ${next}` },
        String(next), [next + 1, next - 1, next + step].map(String), rand);
    });
  }

  /* Maths 4: crates of 100, packets of 10 and loose ones. Tens and ones always differ, so swapping them is wrong. */
  function places(rand, n = 4) {
    const draw = () => {
      for (;;) {
        const b = [1 + pick(rand, 4), pick(rand, 6), pick(rand, 6)];
        if (b[1] !== b[2]) return b;
      }
    };
    const value = ([h, t, o]) => h * 100 + t * 10 + o;
    return different(n, draw, String).map((b) => {
      const [h, t, o] = b;
      return withOptions({ ask: "How many murukkus are there?", blocks: b, why: `${h * 100} + ${t * 10} + ${o} = ${value(b)}` },
        String(value(b)), [value([h, o, t]), h + t + o, value([h + 1, t, o])].map(String), rand);
    });
  }

  /* Maths 5: share snacks fairly. Turn about: how many each, how many left over. */
  const SNACKS = Object.freeze([["🟠", "laddus"], ["🍌", "bananas"], ["🥜", "peanuts"], ["🍪", "biscuits"], ["🍓", "strawberries"]]);
  function shares(rand, n = 4) {
    return different(n, () => [2 + pick(rand, 4), 2 + pick(rand, 3), pick(rand, 5)], (x) => x.slice(0, 2).join()).map(([friends, each, extra], i) => {
      const left = i % 2 ? extra % friends : 0;
      const total = friends * each + left;
      const [emoji, name] = SNACKS[pick(rand, SNACKS.length)];
      const big = { text: emoji.repeat(total), label: `${total} ${name}`, small: true };
      if (i % 2) {
        return withOptions({ ask: `${total} ${name}, ${friends} friends, fair shares. How many are left over?`, big, why: `${friends} × ${each} = ${friends * each}, and ${total} − ${friends * each} = ${left}` },
          String(left), [left + 1, left + 2, left ? left - 1 : 3].map(String), rand);
      }
      return withOptions({ ask: `${total} ${name}, ${friends} friends, fair shares. How many each?`, big, why: `${total} ÷ ${friends} = ${each}` },
        String(each), [each + 1, each - 1, total - friends].map(String), rand);
    });
  }

  /* Maths 6: the change from a note. Prices go up in fives. */
  const GOODS = Object.freeze([["🥨", "A packet of murukku"], ["🍋", "A lemon soda"], ["🪁", "A kite"], ["🍦", "An ice cream"], ["🎈", "A bag of balloons"], ["🖍️", "A box of crayons"]]);
  function changes(rand, n = 4) {
    return different(n, () => {
      const note = [20, 50, 100][pick(rand, 3)];
      return [note, 5 * (1 + pick(rand, note / 5 - 1))];
    }, String).map(([note, price]) => {
      const [emoji, name] = GOODS[pick(rand, GOODS.length)];
      const back = note - price;
      return withOptions({ ask: `${name} costs ₹${price}. You get a ₹${note} note. How much change do you give?`, big: { text: `${emoji} ₹${price}   💵 ₹${note}`, label: `Price ₹${price}, paid ₹${note}` }, why: `₹${note} − ₹${price} = ₹${back}` },
        `₹${back}`, [back + 5, back > 5 ? back - 5 : back + 15, back + 10].map((x) => `₹${x}`), rand);
    });
  }

  /* Maths 7: read the clock, to the quarter hour. One wrong answer mixes up the two hands. */
  const hour = (h) => ((h + 11) % 12) + 1;
  const digital = (h, m) => `${hour(h)}:${String(m).padStart(2, "0")}`;
  const spoken = (h, m) => ({ 0: `${h} o'clock`, 15: `quarter past ${h}`, 30: `half past ${h}`, 45: `quarter to ${hour(h + 1)}` })[m];
  function clocks(rand, n = 4) {
    return different(n, () => [1 + pick(rand, 12), 15 * pick(rand, 4)], String).map(([h, m]) => {
      const mixed = digital(m / 5 || 12, (h % 12) * 5);
      return withOptions({ ask: "What time is it?", clock: [h, m], why: `It's ${spoken(h, m)}.` },
        digital(h, m), [mixed, digital(h + 1, m), digital(h, (m + 30) % 60)], rand);
    });
  }

  /* Maths 8: name the shape, at any tilt. A square is a rectangle too, so those two never meet as answers. */
  const SHAPES = Object.freeze([["Circle", 0], ["Triangle", 3], ["Square", 4], ["Rectangle", 4], ["Pentagon", 5], ["Hexagon", 6]]);
  function shapes(rand, n = 4) {
    const four = ["Square", "Rectangle"][pick(rand, 2)];
    return shuffle(SHAPES, rand).slice(0, n).map(([name, sides]) =>
      withOptions({ ask: "Which shape is this?", shape: { name, sides, turn: pick(rand, 24) * 15 }, why: sides ? `It has ${sides} sides and ${sides} corners.` : "No corners and no straight sides at all." },
        name, SHAPES.filter((s) => s[1] !== sides && (s[1] !== 4 || s[0] === four)).map((s) => s[0]), rand));
  }

  /* Maths 9: read a bar chart of who came to the window. The bars are all different, so one is tallest. */
  const VISITORS = Object.freeze([["🐦‍⬛", "crow"], ["🦜", "parrot"], ["🐿️", "squirrel"], ["🕊️", "pigeon"]]);
  function charts(rand) {
    const draw = () => {
      const heights = shuffle([1, 2, 3, 4, 5, 6, 7, 8], rand);
      return VISITORS.map(([emoji, name], i) => ({ emoji, name, n: heights[i] }));
    };
    const label = (v) => `${v.emoji} ${v.name}`;
    const near = (x) => [x + 1, x > 1 ? x - 1 : x + 3, x + 2].map(String);
    const most = draw();
    const top = most.reduce((a, b) => (b.n > a.n ? b : a));
    const one = draw();
    const who = one[pick(rand, one.length)];
    const two = draw();
    const [more, less] = shuffle(two, rand).slice(0, 2).sort((a, b) => b.n - a.n);
    const all = draw();
    const sum = all.reduce((s, v) => s + v.n, 0);
    return [
      withOptions({ ask: "Who came most often?", chart: most, why: `The ${top.name}'s bar is the tallest: ${top.n} visits.` }, label(top), most.map(label), rand),
      withOptions({ ask: `How many times did the ${who.name} come?`, chart: one, why: `The ${who.name}'s bar goes up to ${who.n}.` }, String(who.n), near(who.n), rand),
      withOptions({ ask: `How many more times did the ${more.name} come than the ${less.name}?`, chart: two, why: `${more.n} − ${less.n} = ${more.n - less.n}` }, String(more.n - less.n), near(more.n - less.n), rand),
      withOptions({ ask: "How many visits is that all together?", chart: all, why: `${all.map((v) => v.n).join(" + ")} = ${sum}` }, String(sum), near(sum), rand),
    ];
  }

  /* Science: which group does each thing belong to? Rows: { set, emoji, name, group, why }. */
  function groups(rows, set, ask, rand, n = 6) {
    const own = rows.filter((r) => r.set === set);
    const options = [...new Set(own.map((r) => r.group))];
    // At least one from every group, then fill up with any others.
    const first = options.map((g) => shuffle(own.filter((r) => r.group === g), rand)[0]);
    const rest = shuffle(own.filter((r) => !first.includes(r)), rand);
    return shuffle(first.concat(rest).slice(0, n), rand).map((r) => ({
      ask: `${r.name}: ${ask}`, emoji: r.emoji, options, answer: options.indexOf(r.group), why: r.why,
    }));
  }

  const SENTENCES = ["talk", "actions", "time", "story"]; // word sets whose rows are whole sentences
  /* Languages: match the word to its meaning. Rows: { lang, set, word, sound, emoji, meaning }. */
  function words(rows, lang, set, rand, n = 6) {
    const own = rows.filter((r) => r.lang === lang && r.set === set);
    const label = (r) => `${r.emoji} ${r.meaning}`;
    return shuffle(own, rand).slice(0, n).map((r) =>
      withOptions({ ask: `What does this ${SENTENCES.includes(set) ? "sentence" : "word"} mean?`, word: { text: r.word, lang: r.lang, sound: r.sound }, why: `${r.word} (${r.sound}) = ${r.meaning}` },
        label(r), own.map(label), rand));
  }

  /* Letters. Rows: { lang, set, letter, sound, word, wordsound, emoji, meaning }; word "-" means none. Two kinds
     of round, turn about: which sound does it make (unless the letter gives it away, like b = b), and which word
     has this letter in it? */
  function letters(rows, lang, set, rand, n = 6) {
    const own = rows.filter((r) => r.lang === lang && r.set === set);
    const label = (r) => `${r.emoji} ${r.word}`;
    return shuffle(own, rand).slice(0, n).map((r, i) => {
      if (r.word === "-" || (i % 2 === 0 && r.sound !== r.letter)) {
        return withOptions({ ask: "What sound does this letter make?", word: { text: r.letter, lang }, why: `${r.letter} = ${r.sound}` },
          r.sound, own.map((o) => o.sound), rand);
      }
      const others = own.filter((o) => o.word !== "-" && !o.word.includes(r.letter));
      return withOptions({ ask: "Which word has this letter in it?", word: { text: r.letter, lang, sound: r.sound }, optionLang: lang, why: `${r.word} (${r.wordsound}) = ${r.meaning}` },
        label(r), others.map(label), rand);
    });
  }

  /* A letter with a vowel sign: read the sound, find the letter. */
  function joins(rows, lang, rand, n = 6) {
    const own = rows.filter((r) => r.lang === lang && r.set === "joins");
    return shuffle(own, rand).slice(0, n).map((r) =>
      withOptions({ ask: "Which one makes this sound?", word: { text: r.sound, lang: "en" }, optionLang: lang, why: `${r.letter} = ${r.sound}` },
        r.letter, own.map((o) => o.letter), rand));
  }

  const api = { SENTENCES, shuffle, trays, slices, trails, places, shares, changes, clocks, shapes, charts, groups, words, letters, joins, FRACTIONS };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.QuizLogic = api;
})(typeof window !== "undefined" ? window : undefined);
