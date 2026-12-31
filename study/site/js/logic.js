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

  /* ---------- May I? (Chapter 9): the robot helper asks before each step, and the child is the human in the loop ---------- */

  // `ask` is why a person should check first; a step without it only looks, counts or suggests, so it's easy to try again.
  // `went` is what happens when it goes ahead, `waited` when it's stopped.
  const ERRANDS = [
    { emoji: "🥭", step: "buy 100 mangoes for breakfast", ask: "It costs money.", went: "Ding-dong! 100 mangoes at the door. One was enough.", waited: "Good stop! One mango is enough." },
    { emoji: "🤳", step: "send your silly photo to everybody", ask: "A sent photo can't be called back.", went: "Whoosh! Now everybody has it.", waited: "Good stop! First ask yourself who should see it." },
    { emoji: "🗑️", step: "throw away all the old photos", ask: "It can't be undone.", went: "Gone! And Grandma's birthday with them.", waited: "Good stop! Grandma's birthday was in there." },
    { emoji: "🏠", step: "tell a website where you live", ask: "It's private.", went: "Now the website knows, and it can't un-know it.", waited: "Good stop! That's for a grown-up to decide." },
    { emoji: "🐈", step: "give the cat a new haircut", ask: "Hair takes weeks to grow back.", went: "The cat isn't talking to anybody now.", waited: "Good stop! The cat says thank you." },
    { emoji: "🖌️", step: "paint the whole kitchen purple", ask: "It's very hard to undo.", went: "It's very, very purple in here.", waited: "Good stop! Somebody else lives here, too." },
    { emoji: "🌦️", step: "look up tomorrow's weather", went: "Rain! Take your boots." },
    { emoji: "🧮", step: "add up the shopping list", went: "Done! And you can check the sum." },
    { emoji: "🐠", step: "think of five names for a goldfish", went: "Bubbles, Goldie, Splash, Finn and Steve. You choose!" },
    { emoji: "🗺️", step: "find a short way to the park", went: "Left, right, and past the big tree. It's only an idea." },
    { emoji: "💡", step: "switch the reading lamp on", went: "Click! And click again if you don't like it." },
    { emoji: "📝", step: "write a party list for you to read", went: "Here it is. Cross out what you don't want!" },
  ];

  /** Six steps: three that need a person first and three that don't, in any order. */
  function dealErrands(rand) {
    const mixed = (list) => list.map((x) => [rand(), x]).sort((a, b) => a[0] - b[0]).map((p) => p[1]);
    return mixed([...mixed(ERRANDS.filter((e) => e.ask)).slice(0, 3), ...mixed(ERRANDS.filter((e) => !e.ask)).slice(0, 3)]);
  }

  /* ---------- The apple checker (Chapter 12): where to draw the line, and which mistake is worse ---------- */

  // Spots on eight good apples and on four rotten ones. They overlap, so no line gets all twelve right: that is the point (tested).
  const CRATES = [
    { good: [0, 0, 0, 1, 1, 1, 2, 3], rotten: [2, 3, 4, 5] },
    { good: [0, 0, 1, 1, 1, 2, 2, 4], rotten: [3, 3, 5, 5] },
    { good: [0, 0, 0, 1, 1, 2, 3, 3], rotten: [2, 4, 4, 5] },
    { good: [0, 0, 1, 1, 2, 2, 3, 4], rotten: [3, 4, 5, 5] },
  ];
  const LINES = [1, 2, 3, 4, 5, 6]; // throw away from this many spots; 6 = never
  // Two jobs for the same checker. `worst` is the mistake that must not happen, `other` the one to keep small after that.
  const JOBS = [{ id: "lunch", worst: "missed", other: "wasted" }, { id: "helper", worst: "wasted", other: "missed" }];

  /** Twelve apples in a mixed order; never the crate that was there before. */
  function makeCrate(rand, before) {
    const left = CRATES.filter((c) => c !== before);
    const crate = left[Math.min(left.length - 1, Math.floor(rand() * left.length))];
    const all = [...crate.good.map((spots) => ({ spots, rotten: false })), ...crate.rotten.map((spots) => ({ spots, rotten: true }))];
    return { crate, apples: all.map((x) => [rand(), x]).sort((a, b) => a[0] - b[0]).map((p) => p[1]) };
  }
  /** What one line does: rotten apples it misses, good ones it wastes, and how many of all it gets right. */
  function sortApples(apples, line) {
    const missed = apples.filter((a) => a.rotten && a.spots < line).length;
    const wasted = apples.filter((a) => !a.rotten && a.spots >= line).length;
    return { missed, wasted, right: apples.length - missed - wasted };
  }
  /** "worst": the mistake that mustn't happen did; "better": another line is as safe with fewer of the others; "best". */
  function judgeLine(apples, line, job) {
    const now = sortApples(apples, line);
    if (now[job.worst]) return "worst";
    const least = Math.min(...LINES.map((l) => sortApples(apples, l)).filter((r) => !r[job.worst]).map((r) => r[job.other]));
    return now[job.other] > least ? "better" : "best";
  }

  const api = {
    CRATES, LINES, JOBS, makeCrate, sortApples, judgeLine,
    ERRANDS, dealErrands,
    SIDE, CLEANS, WISHES, makeNoise, cleaned,
    DECISIONS, MOST, total, wrongOnes, makeDecision,
    CLUES, TRAINING, TESTING, learn, guess, STORYBOOK, buildBigrams, nextWords,
    BIAS, labelsOf, biasGuess, GRID, PICTURES, parsePicture, countOn,
  };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.IdlyLogic = api;
})(this);
