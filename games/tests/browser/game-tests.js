// In-browser tests for the Games corner. Each harness page (maze.html, memory.html, …) loads one game
// and this file, which runs that game's tests, then the privacy checks. Run by tests/test_browser.py
// in headless Chrome (timers fast-forwarded), or open a harness page in any browser to watch.
(function () {
  "use strict";
  const GAME = document.body.dataset.game;
  const G = window.GamesLogic;
  const tests = [];
  const test = (name, fn) => tests.push({ name, fn });
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const $ = (s, root = document) => root.querySelector(s);
  const $$ = (s, root = document) => [...root.querySelectorAll(s)];
  const stage = document.getElementById("game");
  function assert(c, msg) {
    if (!c) throw new Error(msg || "assertion failed");
  }
  function eq(a, b, msg) {
    const [x, y] = [JSON.stringify(a), JSON.stringify(b)];
    if (x !== y) throw new Error(`${msg || "not equal"}: got ${x}, want ${y}`);
  }
  async function waitFor(fn, what, timeout = 30000) {
    const end = Date.now() + timeout;
    while (Date.now() < end) {
      if (fn()) return;
      await sleep(25);
    }
    throw new Error("timed out waiting for " + what);
  }
  const shown = (el) => !!el && getComputedStyle(el).display !== "none";
  const button = (text, root = document) => $$("button", root).find((b) => b.textContent === text || b.getAttribute("aria-label") === text);
  const noNull = () => assert(!/\bnull\b|\bundefined\b/.test(stage.textContent), `stray text: ${stage.textContent.slice(0, 80)}`);

  /* ---------- Botty's maze runs ---------- */

  if (GAME === "maze") {
    const L = window.CodingLogic;
    const card = () => $(".widget.robot", stage);
    const result = () => $(".result", stage);
    async function enterAndRun(program) {
      const w = card();
      if (!button("Clear", w).disabled) button("Clear", w).click(); // start from an empty program
      for (const b of program) {
        button(`Add step: ${b.dir}`, w).click();
        if (b.times > 1) button(`Repeat the last step ${b.times} times`, w).click();
      }
      result().textContent = "…"; // test marker: the game replaces it when Botty finishes
      button("▶ Run", w).click();
      await waitFor(() => !button("▶ Run", w).disabled && result().textContent !== "…", "the run to finish");
      return result().textContent;
    }

    test("starts at maze 1 with no stars, the next button really hidden, and no stray text", async () => {
      assert(/^Maze 1 · 0 stars so far$/.test($(".tally").textContent), $(".tally").textContent);
      assert(!shown(button("Next maze ▶")), "next is hidden");
      noNull();
    });

    test("the shortest program earns 3 stars and unlocks the next maze", async () => {
      const msg = await enterAndRun(L.solve(card().puzzle));
      assert(msg.startsWith("⭐⭐⭐ Perfect!"), msg);
      assert(/3 stars so far/.test($(".tally").textContent));
      assert(shown(button("Next maze ▶")), "next shown");
    });

    test("a longer route earns fewer stars and asks for the best", async () => {
      button("Next maze ▶").click();
      assert(/^Maze 2/.test($(".tally").textContent));
      const p = card().puzzle;
      const best = L.solve(p);
      const off = Object.entries(L.DIRS).find(([, [dx, dy]]) => { const x = p.start[0] + dx, y = p.start[1] + dy; return x < 0 || y < 0 || x >= p.size || y >= p.size; })[0];
      const msg = await enterAndRun(best.concat([{ dir: off, times: 1 }, { dir: off, times: 1 }, { dir: off, times: 1 }]));
      assert(/^⭐⭐☆|^⭐☆☆/.test(msg) && msg.includes(`Can you do it in ${p.best}?`), msg);
    });

    test("from maze 4 the mazes need loops, and maze 7 is a big tunnel", async () => {
      for (let i = 0; i < 2; i++) {
        await enterAndRun(L.solve(card().puzzle));
        button("Next maze ▶").click();
      }
      assert(/^Maze 4/.test($(".tally").textContent));
      assert(button("Repeat the last step 4 times", card()), "loop buttons");
      for (let i = 0; i < 3; i++) {
        await enterAndRun(L.solve(card().puzzle));
        button("Next maze ▶").click();
      }
      eq(card().puzzle.size, 6, "maze 7 is 6x6");
      noNull();
    });
  }

  /* ---------- Memory match ---------- */

  if (GAME === "memory") {
    const cards = () => $$(".card", stage);
    const state = () => window.MemoryGame.state();
    const pairsOf = () => {
      const at = {};
      state().deck.forEach((id, i) => (at[id] = at[id] || []).push(i));
      return Object.values(at);
    };

    test("12 cards, all face down, labelled for screen readers, no stray text", async () => {
      eq(cards().length, 12);
      for (const [i, c] of cards().entries()) {
        eq(c.textContent, "?");
        eq(c.getAttribute("aria-label"), `Card ${i + 1}, face down`);
      }
      noNull();
    });

    test("two different cards turn back over after a moment", async () => {
      const [a] = pairsOf()[0];
      const [b] = pairsOf()[1];
      cards()[a].click();
      cards()[b].click();
      assert(cards()[a].classList.contains("up") && cards()[b].classList.contains("up"), "both shown");
      cards()[pairsOf()[2][0]].click(); // a third tap while two are showing does nothing
      eq(state().up.length, 2);
      await waitFor(() => state().up.length === 0, "cards to turn back");
      eq(cards()[a].textContent, "?");
      eq(state().moves, 1);
    });

    test("finding every pair finishes with stars and offers another game", async () => {
      for (const [a, b] of pairsOf()) {
        cards()[a].click();
        cards()[b].click();
      }
      assert(/All 6 pairs in 7 moves!/.test($(".bot-line").textContent), $(".bot-line").textContent);
      assert($(".bot-line").textContent.startsWith("⭐⭐⭐"));
      assert(cards().every((c) => c.disabled), "matched cards can't be tapped");
      assert(shown(button("Play again 🔄")));
      button("Play again 🔄").click();
      eq(state().matched.length, 0);
      assert(!shown(button("Play again 🔄")), "hidden again");
      noNull();
    });
  }

  /* ---------- Spot the AI ---------- */

  if (GAME === "spot") {
    const S = window.SpotGame;
    test("8 pictures, 4 real and 4 AI-made, read from the Markdown data", async () => {
      eq(S.rounds().length, 8);
      eq(S.rounds().filter((r) => r.answer === "ai").length, 4);
      eq($(".picture").textContent, S.rounds()[0].picture);
      assert(!shown(button("Next picture ▶")) && !shown(button("Play again 🔄")));
      noNull();
    });

    test("a wrong guess says so and teaches the clue; a right one counts", async () => {
      const r = S.rounds()[0];
      button(r.answer === "ai" ? "📷 Real photo" : "🤖 AI-made").click();
      assert($(".bot-line").textContent.startsWith("❌ Not quite.") && $(".bot-line").textContent.includes(r.clue));
      assert(button("📷 Real photo").disabled && button("🤖 AI-made").disabled, "one guess per picture");
      eq(S.score(), 0);
      button("Next picture ▶").click();
      const r2 = S.rounds()[1];
      button(r2.answer === "ai" ? "🤖 AI-made" : "📷 Real photo").click();
      assert($(".bot-line").textContent.startsWith("✅ Right!"));
      eq(S.score(), 1);
    });

    test("finishing shows the score and a new game reshuffles", async () => {
      for (let i = 2; i < 8; i++) {
        button("Next picture ▶").click();
        const r = S.rounds()[i];
        button(r.answer === "ai" ? "🤖 AI-made" : "📷 Real photo").click();
      }
      assert(/^Done: 7 of 8 right\./.test($(".tally").textContent), $(".tally").textContent);
      const first = S.rounds().map((r) => r.picture).join("|");
      button("Play again 🔄").click();
      eq(S.score(), 0);
      assert(S.rounds().map((r) => r.picture).join("|") !== first, "new rounds");
    });
  }

  /* ---------- Rhythm copycat ---------- */

  if (GAME === "rhythm") {
    const R = window.RhythmGame;
    const pad = (id) => $(`.pad-${id}`, stage);

    test("Botty plays the pattern in order, with the pads locked while listening", async () => {
      window.__hits.length = 0;
      button("▶ Listen to Botty").click();
      await sleep(50);
      assert(G.PADS.every((p) => pad(p).disabled), "pads locked while Botty plays");
      await waitFor(() => R.phase() === "yours", "your turn");
      eq(window.__hits, R.pattern(), "the drums Botty played");
      assert(G.PADS.every((p) => !pad(p).disabled));
    });

    test("a wrong tap says what it was, and you can try the same beat again", async () => {
      const p = R.pattern();
      const wrong = G.PADS.find((x) => x !== p[0]);
      pad(wrong).click();
      assert($(".bot-line").textContent.startsWith("Oops!"), $(".bot-line").textContent);
      eq(R.pattern(), p, "same pattern");
      eq(R.level(), 1);
    });

    test("copying the beat moves to the next round, one beat longer", async () => {
      button("▶ Listen to Botty").click();
      await waitFor(() => R.phase() === "yours", "your turn");
      const len = R.pattern().length;
      for (const id of R.pattern()) pad(id).click();
      eq(R.level(), 2);
      eq(R.pattern().length, len + 1);
      assert(/Perfect copy!/.test($(".bot-line").textContent));
      assert(/^Round 2 · 4 beats · best round: 1$/.test($(".tally").textContent), $(".tally").textContent);
      noNull();
    });
  }

  /* ---------- Privacy (every game, last) ---------- */

  test("PRIVACY: nothing was stored, sent, loaded or put in the address bar", async () => {
    const spy = window.__spy;
    eq(spy.calls.slice(), [], "storage or network APIs were used");
    eq(spy.errors, [], "page errors");
    eq(location.href, spy.start.href, "URL changed");
    for (const r of performance.getEntriesByType("resource")) assert(r.name.startsWith("file:") || r.name.startsWith(location.origin), "loaded " + r.name);
  });

  test("PRIVACY: storage is empty and there is nowhere to type", async () => {
    window.__spy.pause();
    eq(document.cookie, "", "cookies");
    eq(localStorage.length, 0, "localStorage");
    eq(sessionStorage.length, 0, "sessionStorage");
    eq($$("input, textarea, select, form, iframe, [contenteditable]").length, 0, "places to type");
  });

  async function runAll() {
    const out = document.getElementById("results");
    const results = [];
    for (const t of tests) {
      try {
        await t.fn();
        results.push({ name: `${GAME}: ${t.name}`, ok: true });
      } catch (e) {
        results.push({ name: `${GAME}: ${t.name}`, ok: false, error: String((e && e.message) || e) });
      }
      out.textContent = JSON.stringify(results, null, 1);
    }
    out.dataset.status = results.every((r) => r.ok) ? "pass" : "fail";
  }
  runAll();
})();
