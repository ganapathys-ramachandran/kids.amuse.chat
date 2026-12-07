// Pure logic for the தமிழ் letter train: vowels (உயிர்), consonants (மெய்), a consonant's row of letters
// (உயிர்மெய்) and spelling little words. No DOM, no storage. Loaded in the browser (root.TamilLogic)
// and by Node tests. Randomness comes in as `rand`.
(function (root) {
  "use strict";

  const UYIR = ["அ", "ஆ", "இ", "ஈ", "உ", "ஊ", "எ", "ஏ", "ஐ", "ஒ", "ஓ", "ஔ"];
  const MEI = ["க்", "ங்", "ச்", "ஞ்", "ட்", "ண்", "த்", "ந்", "ப்", "ம்", "ய்", "ர்", "ல்", "வ்", "ழ்", "ள்", "ற்", "ன்"];
  // Tamil numerals 1 to 10 (௧ = 1 … ௰ = 10), for the numbers rounds.
  const NUMBERS = ["௧", "௨", "௩", "௪", "௫", "௬", "௭", "௮", "௯", "௰"];
  // The vowel signs, in the same order as UYIR ("" = the plain consonant with its built-in அ sound).
  const SIGNS = ["", "ா", "ி", "ீ", "ு", "ூ", "ெ", "ே", "ை", "ொ", "ோ", "ௌ"];
  const PULLI = "்";

  const pick = (rand, n) => Math.min(n - 1, Math.floor(rand() * n));
  function shuffle(list, rand) {
    const out = list.slice();
    for (let i = out.length - 1; i > 0; i--) {
      const j = pick(rand, i + 1);
      [out[i], out[j]] = [out[j], out[i]];
    }
    return out;
  }

  // A letter is one Tamil character cluster: a base letter plus at most one sign (vowel sign or pulli).
  const isLetter = (s) => typeof s === "string" && /^[அ-ஹ][ா-்ௗ]?$/u.test(s);

  // The row of letters for one consonant: க கா கி கீ கு கூ கெ கே கை கொ கோ கௌ.
  function row(mei) {
    const base = String(mei).replace(PULLI, "");
    return SIGNS.map((sign) => base + sign);
  }

  // `count` letters in a row of `list`, starting near `start` (kept inside the list).
  function run(list, start, count) {
    const n = Math.max(1, Math.min(list.length, count));
    const s = Math.max(0, Math.min(list.length - n, Math.floor(start)));
    return list.slice(s, s + n);
  }

  // A word row from the data: its letters (space-separated in the Markdown) must spell the word exactly.
  function wordLetters(rowData) {
    if (!rowData || typeof rowData.letters !== "string" || typeof rowData.word !== "string") return [];
    const letters = rowData.letters.trim().split(/\s+/);
    if (letters.length < 2 || letters.length > 6 || !letters.every(isLetter) || letters.join("") !== rowData.word) return [];
    return letters;
  }

  // Tiles to tap for spelling: the word's letters plus `extra` other letters from `pool`, shuffled.
  function spellTiles(letters, extra, pool, rand) {
    const others = shuffle([...new Set(pool)].filter((l) => isLetter(l) && !letters.includes(l)), rand).slice(0, extra);
    return shuffle(letters.concat(others), rand);
  }

  // Is `letter` the next one the train needs? (`placed` = letters already on the train.)
  const nextOk = (target, placed, letter) => placed.length < target.length && target[placed.length] === letter;

  const api = { UYIR, MEI, NUMBERS, SIGNS, isLetter, row, run, wordLetters, spellTiles, nextOk, shuffle };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.TamilLogic = api;
})(typeof window !== "undefined" ? window : undefined);
