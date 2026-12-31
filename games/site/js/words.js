// Word puzzles: Word search (slide along a hidden word, or tap its first and last letter) and Jumbled words.
// Words and clues come from games/content/data/word-lists.md.
(function (root) {
  "use strict";
  const W = root.WordsLogic;
  const { el, rand, say } = root.GamesUI;
  const THEMES = W.byTheme((root.AmuseData && root.AmuseData["word-lists"]) || []);
  const NAMES = Object.keys(THEMES);

  const stage = document.getElementById("game");
  const searchBtn = el("button", { type: "button", className: "btn small", textContent: "🔍 Word search" });
  const jumbleBtn = el("button", { type: "button", className: "btn ghost small", textContent: "🔀 Jumbled words" });
  const area = el("div", { className: "word-area" });
  let themeAt = Math.floor(rand() * NAMES.length);
  let solvedJumbles = 0;
  let jumbleRow = null;
  let level = "easy";

  /* ---------- Word search ---------- */

  let opened = false; // not when the page opens
  function search() {
    const theme = NAMES[themeAt % NAMES.length];
    const { size: SIZE, dirs } = W.LEVELS[level];
    const ws = W.makeWordSearch(W.wordsFor(THEMES[theme].map((w) => w.word), W.LEVELS[level], rand), SIZE, rand, dirs);
    const found = new Set();
    let first = null;
    const list = el("ul", { className: "word-list", translate: false, "aria-label": "Words to find" });
    const line = el("p", { className: "bot-line above", "aria-live": "polite", textContent: `Theme: ${theme}. Find a word from the list. Slide along it, or tap its first letter, then its last.` });
    const hint = el("button", { type: "button", className: "btn ghost small", textContent: "💡 Hint" });
    const levels = Object.entries(W.LEVELS).map(([id, l]) => {
      const b = el("button", { type: "button", className: "btn small" + (id === level ? "" : " ghost"), textContent: l.name, "aria-pressed": String(id === level) });
      b.addEventListener("click", () => {
        level = id;
        search();
      });
      return b;
    });
    const next = el("button", { type: "button", className: "btn", textContent: "New grid 🔄" });
    const grid = root.GamesUI.boardKeys(el("div", { className: "word-grid" + (SIZE === 6 ? " six" : ""), translate: false, role: "group", "aria-label": `${SIZE} by ${SIZE} letter grid` }));
    const cells = [];
    for (let y = 0; y < SIZE; y++) {
      for (let x = 0; x < SIZE; x++) {
        const b = el("button", { type: "button", className: "letter", textContent: ws.grid[y][x], "aria-label": `Row ${y + 1}, column ${x + 1}: ${ws.grid[y][x]}` });
        b.addEventListener("click", (e) => {
          if (!e.detail || !slide || slide.line.length === 1) pick([x, y]);
        });
        cells.push(b);
        grid.append(b);
      }
    }
    const cell = ([x, y]) => cells[y * SIZE + x];
    const show = (line, on) => line.forEach((at) => cell(at).classList.toggle("picked", on));
    let slide = null; // the finger (or mouse) that draws a line, and the letters under it
    const letterAt = (e) => {
      const i = cells.indexOf(document.elementFromPoint(e.clientX, e.clientY));
      return i < 0 ? null : [i % SIZE, Math.floor(i / SIZE)];
    };
    grid.addEventListener("pointerdown", (e) => {
      const at = letterAt(e);
      slide = at && !(e.button > 0) ? { id: e.pointerId, from: at, line: [at], on: true } : null;
    });
    grid.addEventListener("pointermove", (e) => {
      const at = slide && slide.on && slide.id === e.pointerId && letterAt(e);
      if (!at) return;
      const line = W.lineTo(SIZE, slide.from, at);
      if (line.length === slide.line.length && cell(line[line.length - 1]) === cell(slide.line[slide.line.length - 1])) return;
      if (first) cell(first).classList.remove("picked"); // a slide starts afresh
      first = null;
      show(slide.line, false);
      slide.line = line;
      show(line, true);
    });
    const letGo = (e) => {
      if (!slide || !slide.on || slide.id !== e.pointerId) return;
      slide.on = false;
      const { line } = slide;
      if (line.length === 1) { // a tap: its click comes next
        if (!first) show(line, false);
        return;
      }
      show(line, false);
      if (e.type === "pointercancel") return;
      pick(line[0]);
      pick(line[line.length - 1]);
    };
    for (const ev of ["pointerup", "pointercancel", "pointerleave"]) grid.addEventListener(ev, letGo);
    function drawList() {
      list.replaceChildren(...ws.placed.map((p) => el("li", { className: found.has(p.word) ? "found" : "", textContent: (found.has(p.word) ? "✓ " : "") + p.word })));
    }
    function pick(at) {
      cells.forEach((c) => c.classList.remove("starts"));
      if (!first) {
        first = at;
        cell(at).classList.add("picked");
        line.textContent = `Now tap the last letter of the word. (${ws.grid[at[1]][at[0]]}…)`;
        return;
      }
      cell(first).classList.remove("picked");
      if (cell(first) === cell(at)) { // the same letter again: let it go
        first = null;
        line.textContent = "Slide along a word, or tap its first letter, then its last.";
        return;
      }
      const word = W.wordAt(ws.placed, first, at);
      first = null;
      if (word && !found.has(word)) {
        found.add(word);
        for (const c of ws.placed.find((p) => p.word === word).cells) {
          cell(c).classList.add("found");
          cell(c).setAttribute("aria-label", `Row ${c[1] + 1}, column ${c[0] + 1}: ${ws.grid[c[1]][c[0]]}, found`);
        }
        drawList();
        if (found.size === ws.placed.length) {
          hint.disabled = true;
          root.GamesUI.celebrate();
        }
        say(line, found.size === ws.placed.length ? `You found all ${found.size} words! 🎉` : `Found ${word}! ✅ ${ws.placed.length - found.size} to go.`);
        if (found.size === ws.placed.length) root.GamesUI.inSight(next);
      } else {
        say(line, word ? `You already found ${word}. 😊` : "No word there. Try a different first or last letter.");
      }
    }
    hint.addEventListener("click", () => {
      const p = ws.placed.find((w) => !found.has(w.word));
      cell(p.cells[0]).classList.add("starts");
      say(line, `${p.word} starts at the glowing ${p.word[0]}. Can you see where it ends?`);
    });
    next.addEventListener("click", () => {
      themeAt += 1;
      search();
    });
    drawList();
    area.replaceChildren(el("div", { className: "row-buttons levels", role: "group", "aria-label": "Level" }, ...levels), line, list, grid, el("div", { className: "row-buttons" }, hint, next));
    if (opened) root.GamesUI.inSight(grid); // a finger slides along its words, so it can't scroll there
    opened = true;
    root.WordsGame = { mode: "search", size: SIZE, placed: ws.placed, found: () => [...found] }; // read-only hook for tests
  }

  /* ---------- Jumbled words ---------- */

  function jumbled() {
    const all = NAMES.flatMap((t) => THEMES[t]);
    const row = (jumbleRow = root.GamesUI.another(all, jumbleRow)); // never the same word twice in a row
    const letters = W.jumble(row.word, rand);
    let typed = [];
    const slots = el("div", { className: "slots", translate: false, "aria-live": "polite" });
    const tiles = el("div", { className: "tiles", translate: false, role: "group", "aria-label": "Letters" });
    const line = el("p", { className: "bot-line", "aria-live": "polite", textContent: "Tap the letters to unscramble the word." });
    const undo = el("button", { type: "button", className: "btn ghost small", textContent: "↩️ Undo" });
    const hint = el("button", { type: "button", className: "btn ghost small", textContent: "💡 Hint" });
    const next = el("button", { type: "button", className: "btn", textContent: "Next word ▶", hidden: true });
    const buttons = letters.map((letter, i) => {
      const b = el("button", { type: "button", className: "tile", textContent: letter, "aria-label": `Letter ${letter}` });
      b.addEventListener("click", () => tap(i));
      return b;
    });
    function draw() {
      slots.replaceChildren(...row.word.split("").map((_, i) => el("span", { className: "slot" + (typed[i] != null ? " full" : ""), textContent: typed[i] != null ? letters[typed[i]] : "" })));
      buttons.forEach((b, i) => (b.hidden = typed.includes(i)));
      undo.disabled = typed.length === 0 || !next.hidden;
      hint.disabled = !next.hidden;
    }
    function tap(i) {
      if (typed.includes(i) || !next.hidden) return;
      typed.push(i);
      draw();
      if (typed.length === row.word.length) {
        const guess = typed.map((t) => letters[t]).join("");
        if (guess === row.word) {
          solvedJumbles += 1;
          say(line, `✅ ${row.word}! Words solved: ${solvedJumbles}`);
          next.hidden = false;
          draw();
          root.GamesUI.inSight(next);
        } else {
          say(line, `Not quite: ${guess}. Try again! 💪`);
          typed = [];
          draw();
        }
      }
    }
    undo.addEventListener("click", () => {
      typed.pop();
      draw();
    });
    // The letters that are right so far stay, and the next one comes: nobody gets stuck on a word.
    hint.addEventListener("click", () => {
      let right = 0;
      while (right < typed.length && letters[typed[right]] === row.word[right]) right++;
      typed = typed.slice(0, right);
      const letter = row.word[right];
      line.textContent = right ? `Next comes ${letter}. 💡` : `It starts with ${letter}. 💡`;
      tap(letters.findIndex((l, i) => l === letter && !typed.includes(i)));
    });
    next.addEventListener("click", jumbled);
    tiles.replaceChildren(...buttons);
    draw();
    area.replaceChildren(el("p", { className: "clue", textContent: `Clue: ${row.clue}` }), slots, tiles, el("div", { className: "row-buttons" }, hint, undo), line, el("div", { className: "row-buttons" }, next));
    root.WordsGame = { mode: "jumble", word: row.word, letters: letters.slice(), solved: () => solvedJumbles }; // read-only hook for tests
  }

  function setMode(m) {
    searchBtn.className = "btn small" + (m === "search" ? "" : " ghost");
    jumbleBtn.className = "btn small" + (m === "jumble" ? "" : " ghost");
    searchBtn.setAttribute("aria-pressed", String(m === "search"));
    jumbleBtn.setAttribute("aria-pressed", String(m === "jumble"));
    if (m === "search") search();
    else jumbled();
  }
  searchBtn.addEventListener("click", () => setMode("search"));
  jumbleBtn.addEventListener("click", () => setMode("jumble"));
  stage.replaceChildren(el("div", { className: "row-buttons" }, searchBtn, jumbleBtn), area);
  setMode("search");
})(typeof window !== "undefined" ? window : undefined);
