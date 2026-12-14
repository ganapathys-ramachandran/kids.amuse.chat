// Pure logic for the picture quizzes in Maths, Science and the language lessons: makes the rounds of a
// game. No DOM, no storage. A round is { ask, options, answer, why } plus something to look at: `tray`
// [rows, columns], `pie` [coloured, slices], `trail` [numbers], or `word` { text, lang, sound }, `emoji`.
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

  /* Languages: match the word to its meaning. Rows: { lang, set, word, sound, emoji, meaning }. */
  function words(rows, lang, set, rand, n = 6) {
    const own = rows.filter((r) => r.lang === lang && r.set === set);
    const label = (r) => `${r.emoji} ${r.meaning}`;
    return shuffle(own, rand).slice(0, n).map((r) =>
      withOptions({ ask: `What does this ${set === "talk" ? "sentence" : "word"} mean?`, word: { text: r.word, lang: r.lang, sound: r.sound }, why: `${r.word} (${r.sound}) = ${r.meaning}` },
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

  const api = { shuffle, trays, slices, trails, groups, words, letters, joins, FRACTIONS };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.QuizLogic = api;
})(typeof window !== "undefined" ? window : undefined);
