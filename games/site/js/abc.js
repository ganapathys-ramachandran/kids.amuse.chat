// ABC train: put letter carriages in order, or spell a little word, then the train chugs away.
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
    const cars = target.map((_, i) => el("span", { className: "car" + (placed[i] ? " full" : ""), textContent: placed[i] || "" }));
    train.replaceChildren(el("span", { className: "engine", textContent: "🚂", "aria-hidden": "true" }), ...cars);
    train.setAttribute("aria-label", `Train with ${target.length} carriages: ${placed.join(" ") || "empty"}`);
  }

  function round() {
    placed = [];
    help.right();
    next.hidden = true;
    train.classList.remove("leaving");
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
    tiles.replaceChildren(...letters.map((letter) => {
      const b = el("button", { type: "button", className: "tile", textContent: letter, "aria-label": `Letter ${letter}` });
      b.addEventListener("click", () => tap(b, letter));
      return b;
    }));
    drawTrain();
    tally.textContent = `Trains sent: ${sent}`;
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
      sent += 1;
      tally.textContent = `Trains sent: ${sent}`;
      root.GamesUI.celebrate();
      say(line, mode === "order" ? "Choo choo! 🚂💨 All in order!" : `Choo choo! 🚂💨 You spelled ${target.join("")}!`);
      train.classList.add("leaving");
      for (const spare of tiles.children) spare.disabled = true; // letters that were never needed: the word is done
      next.hidden = false;
      root.GamesUI.inSight(next);
    } else {
      line.textContent = "Yes! What comes next? 🚃";
    }
  }

  function setMode(m) {
    mode = m;
    orderBtn.className = "btn small" + (m === "order" ? "" : " ghost");
    spellBtn.className = "btn small" + (m === "spell" ? "" : " ghost");
    orderBtn.setAttribute("aria-pressed", String(m === "order"));
    spellBtn.setAttribute("aria-pressed", String(m === "spell"));
    round();
  }

  orderBtn.addEventListener("click", () => setMode("order"));
  spellBtn.addEventListener("click", () => setMode("spell"));
  next.addEventListener("click", round);
  stage.replaceChildren(tally, el("div", { className: "row-buttons" }, orderBtn, spellBtn), picture, train, tiles, line, el("div", { className: "row-buttons" }, next));
  setMode("order");
  root.AbcGame = { target: () => target.slice(), placed: () => placed.slice(), mode: () => mode, sent: () => sent }; // read-only hooks for tests
})(typeof window !== "undefined" ? window : undefined);
