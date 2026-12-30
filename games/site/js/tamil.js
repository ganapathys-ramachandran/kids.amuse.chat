// தமிழ் letter train: put Tamil letters in order (vowels, consonants, or one consonant's row of letters),
// or spell a little word for a picture, then the train chugs away. Words: games/content/data/tamil-words.md.
(function (root) {
  "use strict";
  const T = root.TamilLogic;
  const { el, rand, say } = root.GamesUI;
  const WORDS = ((root.AmuseData && root.AmuseData["tamil-words"]) || [])
    .map((r) => ({ ...r, list: T.wordLetters(r) }))
    .filter((r) => r.list.length);
  const POOL = [...T.UYIR, ...WORDS.flatMap((r) => r.list)];

  const MODES = {
    uyir: { label: "அ ஆ Vowels", hint: "உயிர் எழுத்துகள்: the vowels" },
    mei: { label: "க் ங் Consonants", hint: "மெய் எழுத்துகள்: the consonants" },
    row: { label: "க கா கி Letter rows", hint: "உயிர்மெய்: one consonant with every vowel sound" },
    num: { label: "௧ ௨ ௩ Numbers", hint: "எண்கள்: Tamil numbers (௧ = 1, ௨ = 2, ௩ = 3 … ௰ = 10)" },
    spell: { label: "🖼️ Spell a word", hint: "சொல்: spell the word for the picture" },
  };

  const stage = document.getElementById("game");
  const tally = el("p", { className: "tally", "aria-live": "polite" });
  const buttons = Object.fromEntries(Object.entries(MODES).map(([key, m]) => {
    const b = el("button", { type: "button", className: "btn ghost small", textContent: m.label });
    b.addEventListener("click", () => setMode(key));
    return [key, b];
  }));
  const picture = el("p", { className: "abc-picture", "aria-live": "polite" });
  const train = el("div", { className: "train", translate: false, role: "img", lang: "ta" });
  const tiles = el("div", { className: "tiles", translate: false, role: "group", "aria-label": "Letters", lang: "ta" });
  const line = el("p", { className: "bot-line", "aria-live": "polite" });
  const next = el("button", { type: "button", className: "btn", textContent: "Next train ▶", hidden: true });
  let mode = "uyir";
  let target = [];
  let placed = [];
  let sent = 0;
  let word = null;
  const help = root.GamesUI.helper(tiles);

  function drawTrain() {
    const cars = target.map((_, i) => el("span", { className: "car" + (placed[i] ? " full" : ""), textContent: placed[i] || "" }));
    train.replaceChildren(el("span", { className: "engine", textContent: "🚂", "aria-hidden": "true" }), ...cars);
    train.setAttribute("aria-label", `Train with ${target.length} carriages: ${placed.join(" ") || "empty"}`);
  }

  function round() {
    placed = [];
    help.right();
    next.hidden = true;
    train.classList.remove("leaving");
    picture.textContent = "";
    let letters;
    if (mode === "spell" && WORDS.length) {
      word = root.GamesUI.another(WORDS, word);
      target = word.list.slice();
      letters = T.spellTiles(target, 2, POOL, rand);
      picture.textContent = word.picture;
      picture.setAttribute("aria-label", `Spell the Tamil word for this picture (${word.english}): ${target.length} letters`);
      line.textContent = `Spell the word for the picture (${word.english}): ${target.length} carriages. 🚃`;
    } else {
      const list = mode === "mei" ? T.MEI : mode === "num" ? T.NUMBERS : mode === "row" ? T.row(T.MEI[Math.floor(rand() * T.MEI.length)]) : T.UYIR;
      const count = 4 + Math.floor(rand() * 2);
      target = T.run(list, Math.floor(rand() * (list.length - count + 1)), count);
      letters = T.shuffle(target, rand);
      line.textContent = `${MODES[mode].hint}. Put them in order, starting with ${target[0]}! 🚃`;
    }
    tiles.replaceChildren(...letters.map((letter) => {
      const n = T.NUMBERS.indexOf(letter);
      const b = el("button", { type: "button", className: "tile", textContent: letter, "aria-label": n >= 0 ? `Tamil number ${n + 1}` : `Letter ${letter}` });
      b.addEventListener("click", () => tap(b, letter));
      return b;
    }));
    drawTrain();
    tally.textContent = `Trains sent: ${sent}`;
  }

  function tap(b, letter) {
    if (!T.nextOk(target, placed, letter)) {
      const psst = help.wrong(target[placed.length]);
      say(line, (mode === "spell"
        ? `Not that one! Say the word slowly: ${word ? word.word : ""}… ${picture.textContent}`
        : (placed.length ? `Hmm, which ${mode === "num" ? "number" : "letter"} comes after ${placed[placed.length - 1]}? 🤔` : `Which ${mode === "num" ? "number" : "letter"} comes first? 🤔`)) + psst);
      b.classList.remove("shake");
      void b.offsetWidth;
      b.classList.add("shake");
      return;
    }
    help.right();
    placed.push(letter);
    b.hidden = true;
    drawTrain();
    if (placed.length === target.length) {
      sent += 1;
      tally.textContent = `Trains sent: ${sent}`;
      root.GamesUI.celebrate();
      say(line, mode === "spell" ? `Choo choo! 🚂💨 You spelled ${word.word} (${word.english})! அருமை!` : "Choo choo! 🚂💨 All in order! அருமை!");
      train.classList.add("leaving");
      for (const spare of tiles.children) spare.disabled = true; // letters that were never needed: the word is done
      next.hidden = false;
      root.GamesUI.inSight(next);
    } else {
      line.textContent = "ஆமாம்! Yes! What comes next? 🚃";
    }
  }

  function setMode(m) {
    mode = m;
    for (const [key, b] of Object.entries(buttons)) {
      b.className = "btn small" + (key === m ? "" : " ghost");
      b.setAttribute("aria-pressed", String(key === m));
    }
    round();
  }

  next.addEventListener("click", round);
  stage.replaceChildren(tally, el("div", { className: "row-buttons" }, ...Object.values(buttons)), picture, train, tiles, line, el("div", { className: "row-buttons" }, next));
  setMode("uyir");
  root.TamilGame = { target: () => target.slice(), placed: () => placed.slice(), mode: () => mode, sent: () => sent, words: () => WORDS.length }; // read-only hooks for tests
})(typeof window !== "undefined" ? window : undefined);
