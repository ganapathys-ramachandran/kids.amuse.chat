// Pure logic for the word games: ABC train, Word search and Jumbled words. No DOM, no storage.
// Loaded in the browser (root.WordsLogic) and by Node tests. Randomness comes in as `rand`.
(function (root) {
  "use strict";

  const ABC = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
  const pick = (rand, n) => Math.min(n - 1, Math.floor(rand() * n));
  function shuffle(list, rand) {
    const out = list.slice();
    for (let i = out.length - 1; i > 0; i--) {
      const j = pick(rand, i + 1);
      [out[i], out[j]] = [out[j], out[i]];
    }
    return out;
  }
  const isWord = (w) => typeof w === "string" && /^[A-Z]{2,12}$/.test(w);

  /* ---------- ABC train ---------- */

  // "Letter order" round: `count` letters in a row of the alphabet, starting at `start` (0 = A).
  function letterRun(start, count) {
    const s = Math.max(0, Math.min(ABC.length - count, Math.floor(start)));
    return ABC.slice(s, s + count).split("");
  }

  // Tiles to tap for spelling `word`: its letters plus `extra` different letters, shuffled.
  function spellTiles(word, extra, rand) {
    if (!isWord(word)) return [];
    const others = shuffle(ABC.split("").filter((c) => !word.includes(c)), rand).slice(0, extra);
    return shuffle(word.split("").concat(others), rand);
  }

  // Is `letter` the next one the train needs? (`placed` = letters already on the train.)
  const nextOk = (target, placed, letter) => placed.length < target.length && target[placed.length] === letter;

  /* ---------- Word search ---------- */

  // Directions: across and down for younger kids; add the diagonal for a harder grid.
  const DIRS = { across: [1, 0], down: [0, 1], diagonal: [1, 1] };

  // Levels. Beginner: a small grid and four short words. Advanced: some words run downhill, too.
  const LEVELS = {
    easy: { name: "🌱 Beginner", size: 6, words: 4, dirs: ["across", "down"] },
    middle: { name: "🌿 Intermediate", size: 8, words: 6, dirs: ["across", "down"] },
    hard: { name: "🌳 Advanced", size: 8, words: 6, dirs: ["across", "down", "diagonal"] },
  };
  // A theme's words that fit a level's grid; they change from one game to the next.
  // Never one inside another (RAIN in RAINBOW): it would stand there twice, and only one of them would count.
  function wordsFor(list, level, rand) {
    const fits = list.filter((w) => w.length <= level.size);
    return shuffle(fits.filter((w) => !fits.some((o) => o !== w && o.includes(w))), rand).slice(0, level.words);
  }

  // Would these three letters in a row look like a little word? A vowel between two consonants, or a doubled letter with a vowel or consonant beside it.
  const isVowel = (c) => "AEIOU".includes(c);
  const wordish = (a, b, c) => (isVowel(b) && !isVowel(a) && !isVowel(c)) || ((a === b || b === c) && (a === c || isVowel(a) !== isVowel(c))) || ["DIE", "EID"].includes(a + b + c);

  // Fill the empty squares, so that no word turns up by accident (it could be a rude one, or a second copy of a hidden word). False if a square is stuck.
  function fillIn(grid, rand) {
    const at = (x, y) => (grid[y] && grid[y][x]) || "";
    for (let y = 0; y < grid.length; y++) {
      for (let x = 0; x < grid.length; x++) {
        if (grid[y][x]) continue;
        grid[y][x] = shuffle(ABC.split(""), rand).find((letter) => Object.values(DIRS).every(([dx, dy]) => [-2, -1, 0].every((from) => {
          const three = [0, 1, 2].map((k) => (from + k ? at(x + dx * (from + k), y + dy * (from + k)) : letter));
          return !three.every(Boolean) || !wordish(...three);
        })));
        if (!grid[y][x]) return false;
      }
    }
    return true;
  }

  // Hide `words` in a `size` x `size` grid, reading forwards. Returns { grid, placed } or null if
  // they don't fit after many tries. `placed` = [{ word, cells: [[x, y], ...] }].
  function makeWordSearch(words, size, rand, dirs = ["across", "down"]) {
    const list = words.filter(isWord).filter((w) => w.length <= size);
    for (let attempt = 0; attempt < 1000; attempt++) {
      const grid = Array.from({ length: size }, () => Array(size).fill(""));
      const placed = [];
      let ok = true;
      for (const word of shuffle(list, rand).sort((a, b) => b.length - a.length)) {
        let done = false;
        for (let t = 0; t < 120 && !done; t++) {
          const [dx, dy] = DIRS[dirs[pick(rand, dirs.length)]];
          const x0 = pick(rand, size - (dx ? word.length - 1 : 0));
          const y0 = pick(rand, size - (dy ? word.length - 1 : 0));
          const cells = word.split("").map((_, i) => [x0 + dx * i, y0 + dy * i]);
          if (cells.every(([x, y], i) => grid[y][x] === "" || grid[y][x] === word[i])) {
            cells.forEach(([x, y], i) => (grid[y][x] = word[i]));
            placed.push({ word, cells });
            done = true;
          }
        }
        if (!done) {
          ok = false;
          break;
        }
      }
      if (!ok || !fillIn(grid, rand)) continue;
      return { grid, placed };
    }
    return null;
  }

  // Which hidden word runs from cell a to cell b (either way round)? null if none.
  function wordAt(placed, a, b) {
    const same = (p, q) => p[0] === q[0] && p[1] === q[1];
    for (const p of placed) {
      const first = p.cells[0];
      const last = p.cells[p.cells.length - 1];
      if ((same(first, a) && same(last, b)) || (same(first, b) && same(last, a))) return p.word;
    }
    return null;
  }

  /* ---------- Jumbled words ---------- */

  // The word's letters in a different order (never the word itself, unless it can't be helped).
  function jumble(word, rand) {
    if (!isWord(word)) return [];
    const letters = word.split("");
    if (new Set(letters).size === 1) return letters;
    for (let t = 0; t < 50; t++) {
      const s = shuffle(letters, rand);
      if (s.join("") !== word) return s;
    }
    return letters.slice().reverse();
  }

  // Rows from the word lists, grouped by theme: { theme: [{ word, clue }] }.
  function byTheme(rows) {
    const out = {};
    for (const r of rows || []) {
      if (!r || !isWord(r.word) || !r.theme) continue;
      (out[r.theme] = out[r.theme] || []).push({ word: r.word, clue: r.clue || "" });
    }
    return out;
  }

  // The squares under a finger that slides from one letter to another. A wobbly finger is forgiven: the line goes the nearest
  // of the eight ways, as far as the finger got, and never off the grid.
  function lineTo(size, [x0, y0], [x1, y1]) {
    const far = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0));
    const way = Math.round(Math.atan2(y1 - y0, x1 - x0) / (Math.PI / 4)) * (Math.PI / 4);
    const [dx, dy] = far ? [Math.round(Math.cos(way)), Math.round(Math.sin(way))] : [0, 0];
    return Array.from({ length: far + 1 }, (_, k) => [x0 + dx * k, y0 + dy * k]).filter(([x, y]) => x >= 0 && y >= 0 && x < size && y < size);
  }

  const api = { ABC, isWord, letterRun, spellTiles, nextOk, DIRS, LEVELS, wordsFor, makeWordSearch, wordAt, lineTo, jumble, byTheme, shuffle };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.WordsLogic = api;
})(typeof window !== "undefined" ? window : undefined);
