// Pure game logic: no DOM, no network, no storage. Loaded in the browser and by Node tests.
(function (root) {
  "use strict";

  const CLUES = {
    fur: "Fur",
    whiskers: "Whiskers",
    meow: "Says meow",
    woof: "Says woof",
    tail: "Long tail",
    feathers: "Feathers",
    water: "Lives in water",
  };

  const TRAINING = [
    { id: "cat1", who: "🐱", name: "Kitty", clues: ["fur", "whiskers", "meow", "tail"] },
    { id: "dog1", who: "🐶", name: "Puppy", clues: ["fur", "woof", "tail"] },
    { id: "cat2", who: "🐈", name: "Tabby", clues: ["fur", "whiskers", "meow", "tail"] },
    { id: "bird", who: "🐦", name: "Bird", clues: ["feathers"] },
    { id: "fish", who: "🐟", name: "Fish", clues: ["water", "tail"] },
    { id: "mouse", who: "🐭", name: "Mouse", clues: ["fur", "whiskers", "tail"] },
  ];

  const TESTING = [
    { id: "cat3", who: "🐈‍⬛", name: "Shadow", clues: ["fur", "whiskers", "meow", "tail"] },
    { id: "dog2", who: "🐕", name: "Rex", clues: ["fur", "woof", "tail"] },
    { id: "lion", who: "🦁", name: "Lion", clues: ["fur", "whiskers", "tail"] },
    { id: "penguin", who: "🐧", name: "Penguin", clues: ["feathers", "water"] },
  ];

  /**
   * Learn a weight per clue: +1 for every cat that has it, -1 for every not-cat.
   * labels maps an animal id to true (cat) or false (not a cat); missing ids are ignored.
   */
  function learn(animals, labels, clues) {
    const weights = {};
    for (const key of Object.keys(clues || CLUES)) weights[key] = 0;
    for (const a of animals) {
      if (!Object.prototype.hasOwnProperty.call(labels, a.id)) continue;
      const delta = labels[a.id] ? 1 : -1;
      // Ignore clues we don't know about, and count a repeated clue once.
      for (const c of new Set(a.clues)) if (Object.prototype.hasOwnProperty.call(weights, c)) weights[c] += delta;
    }
    return weights;
  }

  /** Returns { verdict: "cat" | "not-cat" | "unsure", score }. */
  function guess(weights, animal) {
    let score = 0;
    for (const c of new Set(animal.clues)) {
      if (Object.prototype.hasOwnProperty.call(weights, c)) score += weights[c];
    }
    if (score > 0) return { verdict: "cat", score };
    if (score < 0) return { verdict: "not-cat", score };
    return { verdict: "unsure", score };
  }

  const STORYBOOK =
    "the cat eats idly . the cat likes milk . the dog eats idly too . " +
    "the dog likes the ball . i like idly with chutney . i like the cat . " +
    "the cat sleeps . i eat idly with sambar . the dog sleeps on the mat .";

  /** Count which word follows which: { word: { next: count } }. */
  function buildBigrams(text) {
    const words = String(text).trim().split(/\s+/).filter(Boolean);
    const table = Object.create(null);
    for (let i = 0; i < words.length - 1; i++) {
      const w = words[i];
      const n = words[i + 1];
      table[w] = table[w] || Object.create(null);
      table[w][n] = (table[w][n] || 0) + 1;
    }
    return table;
  }

  /** Next-word options, most frequent first, ties alphabetical. */
  function nextWords(table, word) {
    const options = Object.prototype.hasOwnProperty.call(table, word) ? table[word] : {};
    return Object.keys(options)
      .map((w) => ({ word: w, count: options[w] }))
      .sort((a, b) => b.count - a.count || a.word.localeCompare(b.word));
  }

  /* ---------- Fair or unfair: what happens when the examples are lopsided ---------- */

  const BIAS = {
    clues: {
      ginger: "Ginger fur",
      black: "Black all over",
      white: "White fur",
      pointy: "Pointy ears",
      floppy: "Floppy ears",
      beak: "Beak",
    },
    // Idly has only ever seen ginger cats, and every black animal was "not a cat".
    narrow: [
      { id: "ginger1", who: "🐈", name: "Ginger cat", isCat: true, clues: ["ginger", "pointy"] },
      { id: "ginger2", who: "🐈", name: "Another ginger cat", isCat: true, clues: ["ginger", "pointy"] },
      { id: "blackdog", who: "🐕", name: "Black dog", isCat: false, clues: ["black", "floppy"] },
      { id: "crow", who: "🐦", name: "Crow", isCat: false, clues: ["black", "beak"] },
      { id: "blacksheep", who: "🐑", name: "Black sheep", isCat: false, clues: ["black", "floppy"] },
    ],
    // More kinds of cats (and a ginger not-cat) make the examples fair.
    extra: [
      { id: "blackcat1", who: "🐈‍⬛", name: "Black cat", isCat: true, clues: ["black", "pointy"] },
      { id: "blackcat2", who: "🐈‍⬛", name: "Another black cat", isCat: true, clues: ["black", "pointy"] },
      { id: "whitecat", who: "🐈", name: "White cat", isCat: true, clues: ["white", "pointy"] },
      { id: "gingerdog", who: "🐕", name: "Ginger dog", isCat: false, clues: ["ginger", "floppy"] },
    ],
    test: { id: "midnight", who: "🐈‍⬛", name: "Midnight", clues: ["black", "pointy"] },
  };

  /** Labels for pre-labelled examples: { id: isCat }. */
  function labelsOf(examples) {
    const labels = {};
    for (const e of examples) labels[e.id] = !!e.isCat;
    return labels;
  }

  /** Idly's guess about Midnight after seeing these examples. */
  function biasGuess(examples) {
    return guess(learn(examples, labelsOf(examples), BIAS.clues), BIAS.test);
  }

  /* ---------- How Idly sees pictures: a grid of numbers ---------- */

  const GRID = 8;
  const PICTURES = {
    smiley: ["00111100", "01000010", "10100101", "10000001", "10100101", "10011001", "01000010", "00111100"],
    heart: ["00000000", "01100110", "11111111", "11111111", "01111110", "00111100", "00011000", "00000000"],
    idly: ["00000000", "00111100", "01111110", "11011011", "11111111", "01111110", "00111100", "00000000"],
  };

  /** "0101…" rows → array of arrays of 0/1. Anything unexpected becomes 0; size is always GRID×GRID. */
  function parsePicture(rows) {
    const out = [];
    for (let r = 0; r < GRID; r++) {
      const row = String((rows && rows[r]) || "");
      out.push(Array.from({ length: GRID }, (_, c) => (row[c] === "1" ? 1 : 0)));
    }
    return out;
  }

  /** How many squares are coloured in. */
  function countOn(grid) {
    return grid.reduce((sum, row) => sum + row.reduce((a, b) => a + (b === 1 ? 1 : 0), 0), 0);
  }

  /* ---------- One brain cell (Chapter 6): clues times weights, added up, "yes" if it's more than 0 ---------- */

  // Two clues that speak for it and one that speaks against, so every answer makes sense at home too.
  const DECISIONS = [
    { ask: "Go to the park? 🌳", clues: [["☀️", "Sunny"], ["👫", "Friends going"], ["📚", "Homework left"]] },
    { ask: "Fly the kite? 🪁", clues: [["💨", "Windy"], ["🧵", "New string"], ["🌧️", "Raining"]] },
    { ask: "Eat ice cream? 🍨", clues: [["🥵", "Hot day"], ["🎂", "A birthday"], ["🤧", "Sore throat"]] },
    { ask: "Time for bed? 🛏️", clues: [["🌙", "Dark out"], ["🥱", "Yawning"], ["🎉", "Party tonight"]] },
    { ask: "Wear a coat? 🧥", clues: [["❄️", "Cold"], ["💨", "Windy"], ["🏃", "Running"]] },
  ];
  const MOST = 5; // a weight goes from -5 to 5
  const EXAMPLES = 5;

  /** What the clues that are there add up to. */
  const total = (weights, on) => on.reduce((sum, i) => sum + weights[i], 0);
  /** The examples these weights get wrong. */
  const wrongOnes = (weights, examples) => examples.filter((e) => total(weights, e.on) > 0 !== e.yes);

  /** A question and five examples with their right answers. A hidden set of weights made them, so it can always be done. */
  function makeDecision(rand) {
    const upTo = (n) => Math.floor(rand() * n);
    const { ask, clues } = DECISIONS[upTo(DECISIONS.length)];
    for (;;) {
      const hidden = [1 + upTo(3), 1 + upTo(3), -1 - upTo(3)];
      const left = [[0], [1], [2], [0, 1], [0, 2], [1, 2], [0, 1, 2]];
      const examples = Array.from({ length: EXAMPLES }, () => left.splice(upTo(left.length), 1)[0]).map((on) => ({ on, yes: total(hidden, on) > 0 }));
      const yes = examples.filter((e) => e.yes).length;
      // Not all one answer, and never done by the first two or three nudges.
      const tooEasy = [[1, 0, 0], [0, 1, 0], [1, 1, 0], [1, 1, -1]].some((w) => !wrongOnes(w, examples).length);
      if (yes >= 2 && yes <= EXAMPLES - 1 && !tooEasy) return { ask, clues, examples, hidden };
    }
  }

  /* ---------- Out of the noise (Chapter 5): a picture AI starts from speckles, and cleans them step by step ---------- */

  const SIDE = 12;
  const CLEANS = 6; // after this many the picture is all there
  const WISHES = [
    { name: "🐱 Cat", rows: [
      ".#........#.",
      ".##......##.",
      ".###....###.",
      ".##########.",
      ".##########.",
      ".##..##..##.",
      ".##########.",
      "#####..#####",
      ".##########.",
      "..########..",
      "...######...",
      "............",
    ] },
    { name: "🐟 Fish", rows: [
      "............",
      "............",
      "....####...#",
      "..#######.##",
      ".#..########",
      "###.########",
      "############",
      ".######.####",
      "..#####...##",
      "....##.....#",
      "............",
      "............",
    ] },
    { name: "🏠 House", rows: [
      ".....##.....",
      "....####....",
      "...######...",
      "..########..",
      ".##########.",
      "############",
      ".#........#.",
      ".#.##..##.#.",
      ".#.##..##.#.",
      ".#.....##.#.",
      ".#.....##.#.",
      ".##########.",
    ] },
    { name: "🌳 Tree", rows: [
      "....####....",
      "..########..",
      ".##########.",
      "############",
      "############",
      ".##########.",
      "..########..",
      ".....##.....",
      ".....##.....",
      ".....##.....",
      "....####....",
      "............",
    ] },
    { name: "⭐ Star", rows: [
      ".....##.....",
      ".....##.....",
      "....####....",
      "############",
      ".##########.",
      "..########..",
      "...######...",
      "..########..",
      "..###..###..",
      ".##......##.",
      "............",
      "............",
    ] },
    { name: "☂️ Umbrella", rows: [
      ".....##.....",
      "...######...",
      ".##########.",
      "############",
      "############",
      "#..##..##..#",
      ".....#......",
      ".....#......",
      ".....#......",
      ".....#...#..",
      ".....#...#..",
      "......###...",
    ] },
    { name: "⛵ Boat", rows: [
      ".....#......",
      ".....##.....",
      ".....###....",
      ".....####...",
      ".....#####..",
      ".....######.",
      ".....#......",
      "############",
      ".##########.",
      "..########..",
      "............",
      "##..##..##..",
    ] },
    { name: "❤️ Heart", rows: [
      "............",
      ".###....###.",
      "#####..#####",
      "############",
      "############",
      "############",
      ".##########.",
      "..########..",
      "...######...",
      "....####....",
      ".....##.....",
      "............",
    ] },
    { name: "☕ Cup", rows: [
      "..#...#.....",
      "...#...#....",
      "..#...#.....",
      "............",
      "#########...",
      "###########.",
      "#########.##",
      "#########.##",
      "###########.",
      ".#######....",
      "............",
      "##########..",
    ] },
    { name: "🚀 Rocket", rows: [
      ".....##.....",
      "....####....",
      "....####....",
      "...##..##...",
      "...##..##...",
      "...######...",
      "...######...",
      "..########..",
      ".##.####.##.",
      ".#..####..#.",
      ".....##.....",
      "....#..#....",
    ] },
    { name: "🌙 Moon", rows: [
      "....####....",
      "..####......",
      ".####.......",
      ".###........",
      "####........",
      "####........",
      "####........",
      ".###.......#",
      ".####.....##",
      "..########..",
      "....####....",
      "............",
    ] },
  ];

  /** Four pictures to choose from, one of them the wish, with the speckles and the order they are cleaned in. */
  function makeNoise(rand) {
    const shuffled = (list) => {
      const a = list.slice();
      for (let i = a.length - 1; i > 0; i--) {
        const j = Math.floor(rand() * (i + 1));
        [a[i], a[j]] = [a[j], a[i]];
      }
      return a;
    };
    const cells = Array.from({ length: SIDE * SIDE }, (_, i) => i);
    const options = shuffled(WISHES).slice(0, 4);
    return { options, wish: options[Math.floor(rand() * 4)], speckles: cells.map(() => rand() < 0.5), order: shuffled(cells) };
  }

  /** The squares after so many cleans: at first only speckles, whatever the wish is; at the end only the picture. */
  function cleaned(puzzle, wish, cleans) {
    const out = puzzle.speckles.slice();
    for (const i of puzzle.order.slice(0, Math.round((cleans / CLEANS) * out.length))) out[i] = wish.rows[Math.floor(i / SIDE)][i % SIDE] === "#";
    return out;
  }

  const api = {
    SIDE, CLEANS, WISHES, makeNoise, cleaned,
    DECISIONS, MOST, total, wrongOnes, makeDecision,
    CLUES, TRAINING, TESTING, learn, guess, STORYBOOK, buildBigrams, nextWords,
    BIAS, labelsOf, biasGuess, GRID, PICTURES, parsePicture, countOn,
  };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.IdlyLogic = api;
})(this);
