// ABC train: put letter carriages in order, spell a little word, or build any word you like (your name, tapped letter by
// letter and never kept), then the train chugs away.
// Words come from games/content/data/abc-words.md.
(function (root) {
  "use strict";
  const W = root.WordsLogic;
  const { el, rand, say } = root.GamesUI;
  const WORDS = ((root.AmuseData && root.AmuseData["abc-words"]) || []).filter((r) => W.isWord(r.word));

  const stage = document.getElementById("game");
  const tally = el("p", { className: "tally", "aria-live": "polite" });
  const orderBtn = el("button", { type: "button", className: "btn small", textContent: "🔤 Letter order" });
  const spellBtn = el("button", { type: "button", className: "btn ghost small", textContent: "🖼️ Spell a word" });
  const mineBtn = el("button", { type: "button", className: "btn ghost small", textContent: "🙋 My own word" });
  const send = el("button", { type: "button", className: "btn small", textContent: "🚂 Send it off" });
  const off = el("button", { type: "button", className: "btn ghost small", textContent: "↩️ One off" });
  const mine = el("div", { className: "row-buttons", hidden: true }, send, off);
  const LONGEST = 10; // carriages in a word of your own
  const picture = el("p", { className: "abc-picture", "aria-live": "polite" });
  const train = el("div", { className: "train", translate: false, role: "img" });
  const tiles = el("div", { className: "tiles", translate: false, role: "group", "aria-label": "Letters" });
  const line = el("p", { className: "bot-line", "aria-live": "polite" });
  const next = el("button", { type: "button", className: "btn", textContent: "Next train ▶", hidden: true });
  let mode = "order";
  let target = [];
  let placed = [];
  let sent = 0;
  let row = null;
  const help = root.GamesUI.helper(tiles);

  function drawTrain() {
    const cars = (mode === "mine" ? Array(Math.min(placed.length + (mine.hidden ? 0 : 1), LONGEST)).fill("") : target).map((_, i) => el("span", { className: "car" + (placed[i] ? " full" : ""), textContent: placed[i] || "" }));
    train.replaceChildren(el("span", { className: "engine", textContent: "🚂", "aria-hidden": "true" }), ...cars);
    train.setAttribute("aria-label", `Train with ${cars.length} carriages: ${placed.join(" ") || "empty"}`);
  }

  function round() {
    placed = [];
    help.right();
    next.hidden = true;
    train.classList.remove("leaving");
    tiles.classList.toggle("abc", mode === "mine");
    mine.hidden = mode !== "mine";
    if (mode === "mine") return myWord();
    let letters;
    if (mode === "order" || !WORDS.length) {
      target = W.letterRun(Math.floor(rand() * 22), 4 + Math.floor(rand() * 2));
      letters = W.shuffle(target, rand);
      picture.textContent = "";
      line.textContent = `Put the letters in ABC order, starting with ${target[0]}! 🚃`;
    } else {
      row = root.GamesUI.another(WORDS, row);
      target = row.word.split("");
      letters = W.spellTiles(row.word, 2, rand);
      picture.textContent = row.picture;
      picture.setAttribute("aria-label", `Spell the word for this picture: ${row.word.length} letters`);
      line.textContent = `Spell the word for the picture: ${target.length} letters. 🚃`;
    }
    layTiles(letters, tap);
  }

  function layTiles(letters, tapped) {
    tiles.replaceChildren(...letters.map((letter) => {
      const b = el("button", { type: "button", className: "tile", textContent: letter, "aria-label": `Letter ${letter}` });
      b.addEventListener("click", () => tapped(b, letter));
      return b;
    }));
    drawTrain();
    tally.textContent = `Trains sent: ${sent}`;
  }

  /** Any word at all, so nothing can be wrong: the whole alphabet, and the train goes when you say so. */
  function myWord() {
    target = [];
    picture.textContent = "";
    line.textContent = "Your name? Your cat's? Tap any letters you like! 🚃";
    layTiles([..."ABCDEFGHIJKLMNOPQRSTUVWXYZ"], (b, letter) => {
      if (placed.length < LONGEST) placed.push(letter);
      drawMine(placed.length < LONGEST ? "What comes next? 🚃" : "That's a long train! Send it off? 🚂");
    });
    drawMine(line.textContent);
  }
  function drawMine(words) {
    drawTrain();
    line.textContent = words;
    send.disabled = off.disabled = !placed.length;
  }
  off.addEventListener("click", () => {
    placed.pop();
    drawMine(placed.length ? "Off it comes. What comes next? 🚃" : "An empty train! Tap any letters you like. 🚃");
    if (off.disabled) tiles.firstChild.focus({ preventScroll: true });
  });
  send.addEventListener("click", () => {
    mine.hidden = true;
    drawTrain(); // without the empty carriage
    leave(`Choo choo! 🚂💨 Look, here comes ${placed.join("")} again!`);
    next.focus({ preventScroll: true });
    const left = sent;
    root.setTimeout(() => { // round the hill, and in again from the left: a child wants to show this one to somebody
      if (mode !== "mine" || next.hidden || sent !== left) return;
      train.classList.replace("leaving", "round");
      void train.offsetWidth;
      train.classList.remove("round");
    }, 1500);
  });

  function leave(words) {
    sent += 1;
    tally.textContent = `Trains sent: ${sent}`;
    root.GamesUI.celebrate();
    say(line, words);
    train.classList.add("leaving");
    for (const spare of tiles.children) spare.disabled = true; // letters that aren't needed any more: the word is done
    next.hidden = false;
    root.GamesUI.inSight(next);
  }

  function tap(b, letter) {
    if (!W.nextOk(target, placed, letter)) {
      const want = target[placed.length];
      const psst = help.wrong(want);
      say(line, (mode === "order"
        ? (placed.length ? `Hmm, which letter comes after ${placed[placed.length - 1]}? 🤔` : `Which letter comes first? 🤔`)
        : `Not that one! Look at the picture again. ${picture.textContent}`) + psst);
      b.classList.remove("shake");
      void b.offsetWidth;
      b.classList.add("shake");
      return want;
    }
    help.right();
    placed.push(letter);
    b.hidden = true;
    drawTrain();
    if (placed.length === target.length) {
      leave(mode === "order" ? "Choo choo! 🚂💨 All in order!" : `Choo choo! 🚂💨 You spelled ${target.join("")}!`);
    } else {
      line.textContent = "Yes! What comes next? 🚃";
    }
  }

  function setMode(m) {
    mode = m;
    for (const [b, name] of [[orderBtn, "order"], [spellBtn, "spell"], [mineBtn, "mine"]]) {
      b.className = "btn small" + (m === name ? "" : " ghost");
      b.setAttribute("aria-pressed", String(m === name));
    }
    round();
  }

  orderBtn.addEventListener("click", () => setMode("order"));
  spellBtn.addEventListener("click", () => setMode("spell"));
  mineBtn.addEventListener("click", () => setMode("mine"));
  next.addEventListener("click", round);
  stage.replaceChildren(tally, el("div", { className: "row-buttons" }, orderBtn, spellBtn, mineBtn), picture, train, mine, tiles, line, el("div", { className: "row-buttons" }, next));
  setMode("order");
  root.AbcGame = { target: () => target.slice(), placed: () => placed.slice(), mode: () => mode, sent: () => sent }; // read-only hooks for tests
})(typeof window !== "undefined" ? window : undefined);
