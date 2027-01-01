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
    if (a instanceof Node || b instanceof Node) { // as text, every element is "{}"
      if (a !== b) throw new Error(`${msg || "not the same element"}: got ${a && a.outerHTML || a}, want ${b && b.outerHTML || b}`);
      return;
    }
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
  // Somebody goes to another app and comes back.
  const leaveAndReturn = () => {
    for (const hidden of [true, false]) {
      Object.defineProperty(document, "hidden", { value: hidden, configurable: true });
      document.dispatchEvent(new Event("visibilitychange"));
    }
  };
  // A browser that translates the page changes the words on a button, but not what the button does.
  // One of several fingers touches, slides over or leaves the middle of a square or a snack.
  const finger = (type, node, pointerId) => {
    const r = node.getBoundingClientRect();
    node.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, pointerId, clientX: r.left + r.width / 2, clientY: r.top + r.height / 2 }));
  };
  const translated = (b) => { b.textContent = "వెళ్దాం"; return b; };
  const untouched = (sel) => assert($$(sel, stage).length && $$(sel, stage).every((e) => e.closest('[translate="no"]')), `${sel}: a translator must leave these letters alone`);
  const button = (text, root = document) => $$("button", root).find((b) => b.textContent === text || b.getAttribute("aria-label") === text);
  // Puzzles: the words are above the board, and the board stays put when they change (three lines always fit).
  function aboveBoard(board) {
    const line = $(".bot-line.above", stage);
    const at = $(board, stage);
    assert(line.compareDocumentPosition(at) & Node.DOCUMENT_POSITION_FOLLOWING, "how to play comes before the board");
    const was = line.textContent;
    line.textContent = "Yes!";
    const top = at.getBoundingClientRect().top;
    line.textContent = "word ".repeat(18);
    eq(at.getBoundingClientRect().top, top, "the board never moves");
    line.textContent = was;
  }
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
      const rows = $$(".robot-grid .cell", stage).slice(0, card().puzzle.size).map((c) => c.offsetTop);
      eq(new Set(rows).size, 1, "Botty's coloured path keeps its squares in line");
      assert($(".robot-grid .trail", stage), "there is a path");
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

    test("a child builds a maze: boxes on and off, a blocked way is told, somebody solves it, and it can be changed", async () => {
      const stars = window.MazeGame.total();
      button("🥡 Build my own").click();
      const line = () => $(".bot-line.above", stage).textContent;
      const box = (x, y) => button(`Tiffin box in row ${y + 1}, column ${x + 1}`).click();
      const who = () => button("🙋 Who can solve it?");
      assert(who().disabled && /^Tap the squares/.test(line()), line());
      box(1, 0);
      assert(!who().disabled && /8 squares/.test(line()), line());
      box(0, 1);
      assert(who().disabled && /can't get through/.test(line()), line());
      box(1, 0);
      for (const [x, y] of [[1, 1], [2, 1], [3, 1], [1, 3], [2, 3], [3, 3], [4, 3]]) box(x, y);
      assert(/twisty.* 16 squares/.test(line()), line());
      eq($$(".cell[aria-pressed=true]", stage).length, 8);
      who().click();
      eq([card().puzzle.moves, Boolean(button("🔀 New maze", card()))], [16, false]);
      const msg = await enterAndRun(L.solve(card().puzzle));
      assert(msg.startsWith("⭐⭐⭐ Perfect!"), msg);
      eq(window.MazeGame.total(), stars, "their stars aren't the child's");
      button("🥡 Change my maze").click();
      eq($$(".cell.wall", stage).length, 8, "still there");
      button("Clear").click();
      eq([$$(".cell.wall", stage).length, who().disabled], [0, true]);
      button("🤖 Botty's mazes").click();
      assert(/^Maze 7/.test($(".tally").textContent), $(".tally").textContent);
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

    test("on a narrow phone every open card stays in the box", async () => {
      stage.style.width = "270px";
      button("🧒").click();
      for (const [a, b] of pairsOf()) {
        cards()[a].click();
        cards()[b].click();
      }
      const edge = $(".memory", stage).getBoundingClientRect().right + 1;
      assert(cards().every((c) => c.getBoundingClientRect().right <= edge), "no card is cut off");
      stage.style.width = "";
      button("🧒").click();
    });

    test("levels: more cards, new friends, a face for each, and every pair says hello", async () => {
      const G = window.GamesLogic;
      for (const [name, pairs] of Object.entries(G.MEMORY_LEVELS)) {
        button(name).click();
        eq([window.MemoryGame.level(), cards().length, button(name).getAttribute("aria-pressed")], [name, pairs * 2, "true"]);
        const all = pairsOf();
        for (const [a, b] of all.slice(0, -1)) {
          cards()[a].click();
          const face = $(".face, .botty", cards()[a]);
          assert(["botty", "idly"].includes(state().deck[a]) || getComputedStyle(face).borderBottomColor !== "rgb(224, 164, 58)", `no face for ${state().deck[a]}`);
          cards()[b].click();
          eq($(".bot-line").textContent, `👋 ${G.memoryHello(state().deck[a])}`);
        }
        for (const i of all[pairs - 1]) cards()[i].click();
        assert($(".bot-line").textContent.endsWith(`All ${pairs} pairs in ${pairs} moves!`), $(".bot-line").textContent);
      }
      button("Beginner").click();
      noNull();
    });

    test("partners: two different pictures that belong together, and why", async () => {
      const G = window.GamesLogic;
      button("🔑🔒 Partners").click();
      eq([window.MemoryGame.partners(), button("🔑🔒 Partners").getAttribute("aria-pressed"), cards().length], [true, "true", 12]);
      for (const [a, b] of pairsOf().slice(0, -1)) {
        cards()[a].click();
        assert($(".bot-line").textContent.startsWith("What goes with it?"), $(".bot-line").textContent);
        cards()[b].click();
        const [first, , second, , why] = G.MEMORY_PARTNERS[state().deck[a]];
        eq([$(".thing", cards()[a]).textContent, $(".thing", cards()[b]).textContent, $(".bot-line").textContent], [first, second, `🤝 ${why}`]);
      }
      noNull();
      button("🔑🔒 Partners").click();
      eq([window.MemoryGame.partners(), $$(".thing", stage).length], [false, 0]);
    });

    test("two people: a pair is another go, a miss passes the phone, and everyone is cheered", async () => {
      assert(!shown($(".players", stage)), "no scores when alone");
      button("🐘🦚").click();
      const team = () => window.MemoryGame.team();
      const now = () => $(".players .now", stage).textContent;
      eq(now(), "🐘 0");
      const p = pairsOf();
      cards()[p[0][0]].click();
      cards()[p[0][1]].click();
      eq(now(), "🐘 1");
      assert(/another go/.test($(".bot-line").textContent), $(".bot-line").textContent);
      cards()[p[1][0]].click();
      cards()[p[2][0]].click();
      eq(now(), "🐘 1", "the turn passes once the cards are back");
      await waitFor(() => team().turn === 1, "the peacock's turn");
      eq(now(), "🦚 0");
      for (const [a, b] of p.slice(1)) {
        cards()[a].click();
        cards()[b].click();
      }
      eq($(".bot-line").textContent, "🦚 Peacock found 5 pairs! 🎉 Well played, everyone.");
      button("Play again 🔄").click();
      eq(now(), "🦚 0", "the next one starts");
      button("🧒").click();
      assert(!shown($(".players", stage)));
      noNull();
    });
  }

  /* ---------- Spot the AI ---------- */

  if (GAME === "spot") {
    const S = window.SpotGame;
    const RIGHT = { real: "📷 Real photo", ai: "🤖 AI-made", check: "🔍 Check first" };
    test("8 pictures, some real, some AI-made and some to check, read from the Markdown data", async () => {
      eq(S.rounds().length, 8);
      eq(["ai", "real", "check"].map((a) => S.rounds().filter((r) => r.answer === a).length), [3, 2, 3]);
      eq($(".picture").textContent, S.rounds()[0].picture);
      assert(!shown(button("Next picture ▶")) && !shown(button("Play again 🔄")));
      noNull();
    });

    test("a wrong guess says so and teaches the clue; a right one counts", async () => {
      const r = S.rounds()[0];
      button(r.answer === "ai" ? "📷 Real photo" : "🤖 AI-made").click();
      assert($(".bot-line").textContent.startsWith("❌ Not quite.") && $(".bot-line").textContent.includes(r.clue));
      assert(Object.values(RIGHT).every((b) => button(b).disabled), "one guess per picture");
      eq(S.score(), 0);
      button("Next picture ▶").click();
      const r2 = S.rounds()[1];
      button(RIGHT[r2.answer]).click();
      assert($(".bot-line").textContent.startsWith("✅ Right!"));
      eq(S.score(), 1);
    });

    test("finishing shows the score and a new game reshuffles", async () => {
      for (let i = 2; i < 8; i++) {
        button("Next picture ▶").click();
        const r = S.rounds()[i];
        button(RIGHT[r.answer]).click();
      }
      assert(/^Done: 7 of 8 right\./.test($(".tally").textContent), $(".tally").textContent);
      const first = S.rounds().map((r) => r.picture).join("|");
      button("Play again 🔄").click();
      eq(S.score(), 0);
      assert(S.rounds().map((r) => r.picture).join("|") !== first, "new rounds");
      while (S.rounds()[S.at()].answer === "check") {
        button(RIGHT.check).click();
        button("Next picture ▶").click();
      }
      button(RIGHT.check).click();
      assert(/Checking is never a mistake/.test($(".bot-line").textContent), "a careful child isn't told off");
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
      const t = window.__times.slice(-3);
      assert(t[1] - t[0] > 400 && t[2] - t[1] > 400, `one after the other, not all at once: ${t}`);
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

    test("a harder level starts longer, and Advanced shows no lights; a new game stops the old beat", async () => {
      button("▶ Listen to Botty").click();
      button("Advanced").click();
      eq([R.level(), R.pattern().length, R.phase()], [1, 4, "ready"]);
      window.__hits.length = 0;
      button("▶ Listen to Botty").click();
      let lit = 0;
      await waitFor(() => { lit += $$(".pad.lit", stage).length; return R.phase() === "yours"; }, "your turn");
      eq(window.__hits, R.pattern(), "only the new beat");
      eq(lit, 0, "ears only");
      pad(R.pattern()[0]).click();
      eq($$(".pad.lit", stage).length, 1, "a child's own tap still lights up");
    });

    test("two people make a beat: tap it all, add one; a slip only means try again", async () => {
      button("Two players").click();
      eq([R.pattern(), R.turn(), R.phase()], [[], 0, "yours"]);
      assert(!shown($(".levels", stage)) && button("▶ Hear it again").disabled);
      pad("kick").click(); // the elephant begins
      eq([R.pattern(), R.turn()], [["kick"], 1]);
      pad("clap").click();
      assert(/^Oops! It goes: 🥁\. Try again, 🦚 Peacock!$/.test($(".bot-line").textContent), $(".bot-line").textContent);
      eq([R.pattern(), R.turn()], [["kick"], 1], "nobody is out, and nothing is lost");
      button("▶ Hear it again").click();
      await waitFor(() => R.phase() === "yours", "the peacock's turn");
      while (R.pattern().length < G.MAX_BEATS) {
        for (const id of R.pattern()) pad(id).click();
        assert(/add one more/.test($(".bot-line").textContent), $(".bot-line").textContent);
        pad("hat").click();
      }
      eq(R.pattern(), ["kick", ...Array(7).fill("hat")]);
      window.__hits.length = 0;
      button("▶ Hear it").click();
      await waitFor(() => R.phase() === "ready", "the whole beat");
      eq(window.__hits, R.pattern());
      button("New beat 🔄").click();
      eq([R.pattern(), R.turn()], [[], 1], "the next one starts");
      noNull();
      button("Just me").click();
      eq(R.pattern().length, 4, "back to Botty, on the same level");
    });
  }

  /* ---------- Magic pencil ---------- */

  if (GAME === "trace") {
    const T = window.TraceGame;
    const pad = $(".trace-pad", stage);
    const says = () => $(".bot-line", stage).textContent;
    const send = (type, [x, y]) => {
      const box = pad.getBoundingClientRect();
      pad.dispatchEvent(new PointerEvent(type, { bubbles: true, isPrimary: true, pointerId: 1, clientX: box.left + (x / T.size[0]) * box.width, clientY: box.top + (y / T.size[1]) * box.height }));
    };
    const swipe = (a, b) => { send("pointerdown", a); send("pointermove", b); send("pointerup", b); };
    const follow = (s) => {
      send("pointerdown", s[0]);
      for (const p of s.slice(1)) send("pointermove", p);
      send("pointerup", s[s.length - 1]);
    };
    const trace = () => {
      const before = T.traced();
      for (const s of T.strokes()) if (T.traced() === before) follow(s);
    };
    test("starts with a pale A to trace, nothing lit", async () => {
      eq([T.set(), T.at(), T.lit()], ["ABC", 0, []]);
      assert(T.dots().length > 100, `the letter is on the pad: ${T.dots().length} dots`);
      const [w, h] = T.size;
      assert(T.dots().every(([x, y]) => x > 24 && x < w - 24 && y > 24 && y < h - 24), "inside the page");
      eq($(".tally").textContent, "Letters lit: 0 of 26");
      noNull();
    });
    test("a single tap leaves a dot of ink", async () => {
      const ink = () => [...pad.getContext("2d").getImageData(60, 60, 1, 1).data];
      button("Intermediate").click();
      eq(ink()[3], 0, "clean paper");
      swipe([60, 60], [60, 60]);
      eq(ink(), [224, 49, 49, 255]);
      button("🧽 Rub out").click();
      eq(ink()[3], 0, "rubbed out");
      button("Beginner").click();
      swipe([60, 60], [90, 60]);
      eq([ink()[3], T.full()], [0, 0], "Beginner: no ink away from the letter");
      assert(/green dot/.test(says()), says());
    });
    test("a palm resting on the pad doesn't stop the finger, or end its line", async () => {
      const touch = (type, pointerId, [x, y]) => {
        const box = pad.getBoundingClientRect();
        pad.dispatchEvent(new PointerEvent(type, { bubbles: true, isPrimary: pointerId === 7, pointerId, clientX: box.left + (x / T.size[0]) * box.width, clientY: box.top + (y / T.size[1]) * box.height }));
      };
      const palm = [T.size[0] - 12, T.size[1] - 12];
      const [from, to] = [T.strokes()[0][0], T.strokes()[0].slice(-1)[0]]; // the first line of an A is straight
      const first = Array.from({ length: 11 }, (_, k) => [0, 1].map((i) => from[i] + ((to[i] - from[i]) * k) / 10));
      button("🧽 Rub out").click();
      touch("pointerdown", 7, palm); // the palm comes first
      touch("pointerdown", 8, first[0]);
      for (const p of first.slice(1, 6)) touch("pointermove", 8, p);
      touch("pointerup", 7, palm); // and leaves first
      for (const p of first.slice(6)) touch("pointermove", 8, p);
      touch("pointerup", 8, first[first.length - 1]);
      eq([T.stroke(), T.ink()], [1, 1], "the first line of the A is done, in one go, and the palm left nothing");
      button("🧽 Rub out").click();
      touch("pointerdown", 7, first[0]); // the finger comes first, the palm second
      touch("pointerdown", 8, palm);
      for (const p of first.slice(1)) touch("pointermove", 7, p);
      touch("pointerup", 8, palm);
      touch("pointerup", 7, first[first.length - 1]);
      eq([T.stroke(), T.ink()], [1, 1], "the other way round, too");
      button("🧽 Rub out").click();
      touch("pointerdown", 7, palm);
      touch("pointerdown", 8, first[0]);
      touch("pointerup", 7, palm); // the palm is gone before the finger moves
      for (const p of first.slice(1)) touch("pointermove", 8, p);
      touch("pointerup", 8, first[10]);
      eq([T.stroke(), T.ink()], [1, 1], "and a palm that only taps");
      button("🧽 Rub out").click();
    });
    test("80% is enough: an A without its bar waits a moment for it, then lights up anyway", async () => {
      button("Intermediate").click();
      const [left, right, bar] = T.strokes();
      follow(left);
      eq(T.traced(), 0);
      follow(right);
      assert(T.lit().length === 0 && /last little bit/.test(says()), says());
      follow(bar);
      assert(/^⭐⭐⭐/.test(says()), `there was time to add it: ${says()}`);
      button("🔁 Again") ? button("🔁 Again").click() : $$(".trace-tile", stage)[0].click();
      const before = T.traced();
      follow(T.strokes()[0]);
      follow(T.strokes()[1]);
      await waitFor(() => T.traced() === before + 1, "the A to light up by itself");
      assert(/^⭐/.test(says()), says());
      $$(".trace-tile", stage)[0].click();
      button("Beginner").click();
    });
    test("tracing the letter lights it, gives stars and says its word", async () => {
      trace();
      eq(T.lit(), [0]);
      assert(/^⭐⭐⭐ A is for apple/.test(says()), says());
      assert($$(".trace-tile", stage)[0].classList.contains("lit"));
      assert(!shown(button("🧽 Rub out")), "nothing to rub out now");
      button("Next ▶").click();
      eq(T.at(), 1);
    });
    test("Beginner can't go wrong: a scribble leaves no mess, a wobbly line comes out neat", async () => {
      for (let y = 300; y < T.size[1]; y += 25) swipe([5, y], [T.size[0] - 5, y]);
      eq([T.lit(), T.full()], [[0], 0]);
      button("🧽 Rub out").click();
      const before = T.traced();
      T.strokes().forEach((s) => follow(s.flatMap(([x, y], i) => (i % 2 ? [[x + 16, y - 16]] : [[x - 16, y + 16]]))));
      assert(T.traced() === before + 1 && /^⭐⭐⭐/.test(says()), says());
      $$(".trace-tile", stage)[1].click();
    });
    test("Advanced hides the letter once you start, and Peek shows it", async () => {
      button("Advanced").click();
      assert(!T.hidden() && shown(button("👀 Peek")));
      swipe(T.dots()[0], T.dots()[0]);
      assert(T.hidden(), "hidden while drawing");
      button("👀 Peek").click();
      assert(!T.hidden(), "shown again");
      trace();
      eq(T.lit(), [0, 1]);
      button("Beginner").click();
    });
    test("every alphabet fits the pad, and five letters make a party", async () => {
      const parties = window.GamesUI.celebrations().stickers.length;
      for (const name of ["abc", "123", "தமிழ்", "हिन्दी", "संस्कृतम्", "español"]) {
        button(name).click();
        const tiles = $$(".trace-tile", stage);
        assert(tiles.length >= 10, name);
        for (const t of tiles) {
          t.click();
          const [w, h] = T.size;
          assert(T.dots().length > 20 && T.dots().every(([x, y]) => x > 10 && x < w - 10 && y > 10 && y < h - 10), `${name} ${t.textContent}: ${T.dots().length} dots`);
        }
        noNull();
      }
      button("123").click();
      for (let i = 0; i < 5; i++) { trace(); button("Next ▶").click(); }
      eq(T.lit(), [0, 1, 2, 3, 4]);
      eq(window.GamesUI.celebrations().stickers.length, parties + 1);
      button("ABC").click();
      eq(T.lit(), [0, 1], "other shelves stay lit while the page is open");
    });
    test("stroke by stroke: the green dot moves on, and the right order is praised", async () => {
      button("ABC").click();
      $$(".trace-tile", stage)[4].click();
      const strokes = T.strokes();
      eq([strokes.length, T.stroke()], [4, 0]);
      strokes.forEach((s, k) => { eq(T.stroke(), k); follow(s); });
      assert(/⭐.*elephant.*Right order, too/.test(says()), says());
    });
    test("another order still lights the letter, without the extra praise", async () => {
      button("Intermediate").click();
      $$(".trace-tile", stage)[19].click();
      const [down, across] = T.strokes();
      follow(across);
      assert(/works too/.test(says()), says());
      follow(down);
      assert(/⭐.*tiger/.test(says()) && !/Right order/.test(says()), says());
      button("Beginner").click();
    });
    test("Show me writes the letter, and a touch stops it", async () => {
      $$(".trace-tile", stage)[11].click();
      button("▶ Show me").click();
      assert(T.showing(), "running");
      eq(T.lit().includes(11), false, "watching doesn't light it");
      swipe([60, 60], [60, 60]);
      assert(!T.showing(), "stopped");
      button("▶ Show me").click();
      button("தமிழ்").click();
      assert(!T.showing() && shown(button("▶ Show me")), "Tamil has it too");
      trace();
      assert(!shown(button("▶ Show me")), "not on a finished letter");
      $$(".trace-tile", stage)[1].click();
      button("▶ Show me").click();
      assert(T.showing(), "running for Tamil");
      button("ABC").click();
    });
    test("🖨️ Print opens the print box with a practice sheet of this letter", async () => {
      const real = window.print;
      let times = 0;
      window.print = () => times++;
      button("ABC").click();
      $$(".trace-tile", stage)[1].click();
      button("🖨️ Print").click();
      window.print = real;
      eq(times, 1);
      const sheet = $(".print-sheet", stage);
      eq(getComputedStyle(sheet).display, "none", "only on paper");
      assert(/Name: _+/.test(sheet.textContent) && $$("svg circle", sheet).length === T.strokes().length, "a dot for each stroke");
      assert(!/undefined|null/.test(sheet.textContent), sheet.textContent);
      button("🐱 Words").click();
      window.dispatchEvent(new Event("beforeprint")); // printing from the browser's own menu
      assert(/🐱 cat/.test(sheet.textContent), sheet.textContent);
      button("🔤 Letters").click();
    });
    // Writes the whole word or sentence, bit by bit; the next bit comes by itself.
    const writeAll = async () => {
      const before = T.traced();
      for (let i = 0; i < T.bits().length; i++) {
        await waitFor(() => T.bit() === i && !T.done(), `bit ${i + 1} of ${T.bits().join(" | ")}`);
        const strokes = T.strokes();
        strokes.slice(0, -2).forEach(follow);
        if (strokes.length > 3) assert(!T.done(), `${T.bits()[i]}: not finished early`);
        strokes.slice(-2).forEach((s) => { if (!T.done()) follow(s); });
        assert(T.done(), `${T.bits()[i]}: ${says()}`);
      }
      eq(T.traced(), before + 1);
    };
    const LANGUAGES = ["English", "தமிழ்", "हिन्दी", "संस्कृतम्", "español", "Deutsch", "français", "中文"];
    test("every whole English word can be written, at every level", async () => {
      button("🐱 Words").click();
      const n = $$(".trace-tile", stage).length;
      assert(n >= 20);
      for (const level of ["Intermediate", "Advanced", "Beginner"]) {
        button(level).click();
        for (let i = 0; i < n; i++) {
          $$(".trace-tile", stage)[i].click();
          await writeAll();
          assert(/You wrote .*Right order/.test(says()), `${level} word ${i}: ${says()}`);
        }
      }
      eq($(".tally").textContent, `Words lit: ${n} of ${n}`);
      noNull();
    });
    test("words and sentences in every language can be written, bit by bit", async () => {
      for (const kind of ["🐱 Words", "💬 Sentences"]) {
        button(kind).click();
        for (const name of LANGUAGES) {
          button(name).click();
          const n = $$(".trace-tile", stage).length;
          for (let i = 0; i < n; i++) {
            $$(".trace-tile", stage)[i].click();
            if (T.bits().length > 1) eq($(".trace-page .now").textContent, T.bits()[0]);
            await writeAll();
            assert(/⭐⭐⭐ You wrote .*Right order/.test(says()), `${name} ${i}: ${says()}`);
            assert(T.strokes().flat().every(([x, y]) => x > 30 && x < T.size[0] - 30 && y > 30 && y < T.size[1] - 30), "all of it, inside the page");
          }
          eq(T.lit().length, n);
          noNull();
        }
      }
    });
    test("📝 a paragraph in every language: one sentence at a time, and all of it at the end", async () => {
      button("📝 Paragraphs").click();
      for (const name of LANGUAGES) {
        button(name).click();
        const text = () => $(".trace-page", stage).textContent;
        assert(/^Sentence 1 of 4/.test(text()) && !/ \/ /.test(text()), text());
        const first = $(".page-words", stage).textContent;
        eq($(".trace-page .now").textContent, T.bits()[0]);
        await writeAll();
        assert(/⭐⭐⭐ You wrote a whole paragraph! \S+ Right order/.test(says()), `${name}: ${says()}`);
        const all = $(".page-words.whole", stage).textContent;
        assert(all.startsWith(first) && all.length > 2 * first.length && !/Sentence/.test(text()), all);
        assert(T.strokes().flat().every(([x, y]) => x > 30 && x < T.size[0] - 30 && y > 30 && y < T.size[1] - 30), "all of it, inside the page");
        eq(T.lit().length, 1);
        noNull();
      }
    });
    test("an easier level half way through a paragraph keeps the words already written", async () => {
      button("📝 Paragraphs").click();
      button("English").click();
      button("Advanced").click();
      eq(T.bit(), 0);
      trace();
      await waitFor(() => T.bit() === 1 && !T.done(), "the second bit");
      button("Beginner").click();
      eq([T.bit(), T.done()], [1, false], "still on the second bit");
      trace();
      button("Intermediate").click(); // just after a bit is finished
      eq([T.bit(), T.done()], [2, false], "on to the next one");
      button("Beginner").click();
    });
    test("Words has a shelf for each Study chapter, one at a time", async () => {
      button("🐱 Words").click();
      button("தமிழ்").click();
      const onShelf = () => $$(".trace-tile", stage).filter((tile) => !tile.hidden);
      const shelves = () => $$('[aria-label="Pick a shelf"] button', stage);
      eq([shelves().length, onShelf().length], [10, 12], "easy ones first");
      shelves().find((b) => /Numbers/.test(b.textContent)).click();
      eq([onShelf().length, onShelf()[0].textContent], [10, "1️⃣ ஒன்று"]);
      await writeAll();
      assert(/ஒன்று \(.*one!/.test(says()), says());
      button("English").click();
      assert(!shown($('[aria-label="Pick a shelf"]', stage)), "English has just the one");
    });
    test("the kind changes and the language stays", async () => {
      button("🐱 Words").click();
      button("தமிழ்").click();
      button("📖 Book").click();
      eq(T.set(), "ta-book");
      button("🔤 Letters").click();
      eq(T.set(), "ta");
    });
    test("the book: a question, a hint, the answer to trace, then all by yourself", async () => {
      button("📖 Book").click();
      const text = () => $(".trace-page", stage).textContent;
      eq([T.set(), T.step(), T.lit()], ["ta-book", "ask", []]);
      assert(/Page 1 of 17/.test(text()) && /\?/.test(text()) && !/பசு|cow/i.test(stage.textContent), "no answer anywhere yet");
      assert(button("🖨️ Print").hidden && button("Beginner").closest("[hidden]"), "nothing that gives it away");
      swipe([100, 100], [200, 200]);
      eq([T.ink(), T.traced() > 0, T.lit()], [1, true, []], "try it on the blank lines: never marked");
      button("🧽 Rub out").click();
      eq([T.ink(), T.step()], [0, "ask"]);
      button("💡 Hint").click();
      assert(/moo.*“ப”/.test(text()) && !shown(button("💡 Hint")), text());
      button("🔑 Answer").click();
      assert(T.step() === "trace" && /பசு.*pasu · cow/.test(text()), text());
      await writeAll();
      eq(T.lit(), [0]);
      button("✍️ Now on my own").click();
      eq([T.step(), T.ink()], ["alone", 0]);
      swipe([100, 100], [200, 200]);
      eq(T.ink(), 1);
      button("Next ▶").click();
      assert(T.at() === 1 && T.step() === "ask" && /Page 2/.test(text()) && !/💡/.test(text()), text());
      for (const name of LANGUAGES) {
        button(name).click();
        $$(".trace-tile", stage).forEach((tile) => { tile.click(); noNull(); });
      }
      button("🔤 Letters").click();
    });
    test("the Stories book: a riddle in the story's own language, its hint and answer, and the way back to the story", async () => {
      button("中文").click();
      button("📚 Stories").click();
      eq([T.set(), T.step()], ["en-tales", "ask"], "no Mandarin stories yet, so English ones");
      button("தமிழ்").click();
      const text = () => $(".trace-page", stage).textContent;
      eq([T.set(), T.lit()], ["ta-tales", []]);
      assert(/அயோத்தியின் ____ இளவரசர்கள்.*\?/.test(text()) && !stage.textContent.includes("நான்கு"), "no answer yet, not even in the title");
      eq($(".trace-page a", stage).getAttribute("href"), "../../stories/ramayana/four-princes/ta/");
      button("💡 Hint").click();
      assert(/“நா”/.test(text()), text());
      button("🔑 Answer").click();
      assert(/அயோத்தியின் நான்கு/.test(text()), "now the whole title");
      await writeAll();
      eq(T.lit(), [0]);
      assert(/நான்கு!/.test(says()) && !button("✍️ Now on my own").hidden, says());
      button("Next ▶").click();
      eq([T.at(), T.step()], [1, "ask"]);
      const onShelf = () => $$(".trace-tile", stage).filter((tile) => !tile.hidden).length;
      const inBook = (book) => AmuseData["trace-tales"].filter((s) => s.book === book && s.lang === "ta").length; // counted, so a new story needs no change here
      eq(onShelf(), inBook("ramayana"), "the Ramayana's stories");
      $$('[aria-label="Pick a book"] button', stage).find((b) => /பஞ்சதந்திரம்/.test(b.textContent)).click();
      eq([onShelf(), /குரங்கும் முதலையும்/.test(text())], [inBook("panchatantra"), true], "one book at a time");
      for (const name of ["தமிழ்", "English"]) {
        button(name).click();
        $$(".trace-tile", stage).forEach((tile) => { tile.click(); noNull(); button("🔑 Answer").click(); noNull(); });
      }
      button("🔤 Letters").click();
    });
    test("every letter can be written stroke by stroke, at every level", async () => {
      for (const level of ["Intermediate", "Advanced", "Beginner"]) {
        button(level).click();
        for (const name of ["abc", "ABC", "123", "தமிழ்", "हिन्दी", "संस्कृतम्", "español"]) {
          button(name).click();
          const n = $$(".trace-tile", stage).length;
          for (let i = 0; i < n; i++) {
            $$(".trace-tile", stage)[i].click();
            const before = T.traced();
            for (const s of T.strokes()) if (T.traced() === before) follow(s);
            assert(T.traced() === before + 1 && /⭐⭐⭐.*Right order/.test(says()), `${level} ${name} ${i}: ${says()}`);
          }
        }
      }
    });
    test("the voice says the letter as you start it and its word at the end, only with a voice inside the device", async () => {
      const said = window.__said;
      window.dispatchEvent(new Event("click")); // the first tap wakes the voice
      const now = (go) => { said.length = 0; go(); return said.slice(); };
      const hear = () => button("🔊");
      button("🔤 Letters").click();
      button("ABC").click();
      button("Beginner").click();
      $$(".trace-tile", stage)[1].click();
      eq(now(() => follow(T.strokes()[0])), ["en-US: b"], "once, at the first line");
      eq(now(() => { for (const s of T.strokes().slice(1)) follow(s); }), ["en-US: ball"]);
      eq(now(() => hear().click()), ["en-US: b", "en-US: ball"]);
      button("தமிழ்").click();
      eq(now(trace), ["ta-IN: அ", "ta-IN: அம்மா"]);
      button("संस्कृतम्").click();
      assert(now(trace).length === 1 && /^hi-IN: .$/.test(said[0]), `Sanskrit: the letter only: ${said}`);
      button("español").click();
      eq(now(trace), [], "a voice from the internet is never used");
      assert(!shown(hear()), "so no button either");
      button("ABC").click();
      button("📖 Book").click();
      assert(!shown(hear()), "it would give the answer away");
      button("🔑 Answer").click();
      assert(shown(hear()));
      eq(now(() => follow(T.strokes()[0])), ["en-US: cat"]);
      button("🔤 Letters").click();
      button("ABC").click();
      $$(".trace-tile", stage)[1].click();
    });
    test("a slow tablet tells the pencil only now and then: the places in between still count", async () => {
      const at = ([x, y]) => {
        const box = pad.getBoundingClientRect();
        return { bubbles: true, isPrimary: true, pointerId: 1, clientX: box.left + (x / T.size[0]) * box.width, clientY: box.top + (y / T.size[1]) * box.height };
      };
      button("🔤 Letters").click();
      button("ABC").click();
      button("Beginner").click();
      $$(".trace-tile", stage)[14].click(); // O: from its start to its end is no way at all, unless you go round
      const round = T.strokes()[0];
      const last = round[round.length - 1];
      send("pointerdown", round[0]);
      pad.dispatchEvent(new PointerEvent("pointermove", { ...at(last), coalescedEvents: round.slice(1).map((p) => new PointerEvent("pointermove", at(p))) }));
      send("pointerup", last);
      assert(T.done() && T.lit().includes(14), `one long step went all the way round: ${T.full()}`);
    });
  }

  /* ---------- தமிழ் letter train ---------- */

  if (GAME === "tamil") {
    const G = window.TamilGame;
    const tile = (l) => $$(".tile", stage).find((b) => b.textContent === l && !b.hidden);
    test("vowels: a wrong letter gets a hint, the right ones fill the train and send it off", async () => {
      eq(G.mode(), "uyir");
      untouched(".tile");
      untouched(".train");
      const t = G.target();
      assert(t.length >= 4 && t.every((l) => window.TamilLogic.UYIR.includes(l)), t.join(" "));
      $$(".tile", stage).find((b) => b.textContent !== t[0]).click();
      assert(/comes first/.test($(".bot-line").textContent), $(".bot-line").textContent);
      eq(G.placed(), []);
      for (const l of t) tile(l).click();
      eq(G.placed(), t);
      eq(G.sent(), 1);
      assert(/Choo choo/.test($(".bot-line").textContent));
      eq($$(".car.full", stage).map((c) => c.textContent), t);
      noNull();
    });
    test("consonants and letter rows are in the real Tamil order", async () => {
      button("க் ங் Consonants").click();
      eq(G.mode(), "mei");
      const m = G.target();
      const MEI = window.TamilLogic.MEI;
      eq(m, MEI.slice(MEI.indexOf(m[0]), MEI.indexOf(m[0]) + m.length));
      button("க கா கி Letter rows").click();
      eq(G.mode(), "row");
      const r = G.target();
      assert(r.every((l) => window.TamilLogic.isLetter(l)), r.join(" "));
      for (const l of r) tile(l).click();
      eq(G.sent(), 2);
    });
    test("numbers: Tamil numerals go on the train in order", async () => {
      button("௧ ௨ ௩ Numbers").click();
      eq(G.mode(), "num");
      const t = G.target();
      const N = window.TamilLogic.NUMBERS;
      eq(t, N.slice(N.indexOf(t[0]), N.indexOf(t[0]) + t.length));
      const before = G.sent();
      for (const l of t) tile(l).click();
      eq(G.sent(), before + 1);
    });
    test("spell a word: shows the picture and spells the word on the train", async () => {
      assert(G.words() >= 20, "at least 20 words");
      button("🖼️ Spell a word").click();
      eq(G.mode(), "spell");
      assert($(".abc-picture").textContent.length > 0, "picture");
      const t = G.target();
      eq($$(".tile", stage).length, t.length + 2, "the word's letters plus 2 extras");
      for (const l of t) tile(l).click();
      assert($(".bot-line").textContent.includes(`You spelled ${t.join("")}`), $(".bot-line").textContent);
      button("Next train ▶").click();
      eq(G.placed(), []);
      assert(!shown(button("Next train ▶")));
      noNull();
    });
    test("nobody gets stuck: two misses, and the right letter glows; the next word is another one", () => {
      let last = null;
      for (let k = 0; k < 12; k++) {
        button("Next train ▶").hidden = false;
        button("Next train ▶").click();
        const t = G.target();
        assert(t.join("") !== last, `${last} twice in a row`);
        last = t.join("");
      }
      const t = G.target();
      const wrong = $$(".tile", stage).find((b) => b.textContent !== t[0]);
      wrong.click();
      eq($$(".tile.glow", stage).length, 0, "one miss: try again");
      wrong.click();
      eq($$(".tile.glow", stage).map((b) => b.textContent), [t[0]]);
      assert(/is glowing/.test($(".bot-line").textContent), $(".bot-line").textContent);
      tile(t[0]).click();
      eq($$(".tile.glow", stage).length, 0, "found: no more glowing");
    });
  }

  /* ---------- ABC train ---------- */

  if (GAME === "abc") {
    const A = window.AbcGame;
    const tile = (l) => $$(".tile", stage).find((b) => b.textContent === l && !b.hidden);
    test("letter order: a wrong letter gets a hint, the right ones fill the train and send it off", async () => {
      eq(A.mode(), "order");
      untouched(".tile");
      untouched(".train");
      const t = A.target();
      const wrong = $$(".tile", stage).find((b) => b.textContent !== t[0]);
      wrong.click();
      assert(/comes first/.test($(".bot-line").textContent), $(".bot-line").textContent);
      eq(A.placed(), []);
      for (const l of t) tile(l).click();
      eq(A.placed(), t);
      eq(A.sent(), 1);
      assert(/Choo choo/.test($(".bot-line").textContent));
      assert(shown(button("Next train ▶")));
      eq($$(".car.full", stage).map((c) => c.textContent), t);
      noNull();
    });
    test("spell a word: shows the picture and spells the word on the train", async () => {
      button("🖼️ Spell a word").click();
      eq(A.mode(), "spell");
      assert($(".abc-picture").textContent.length > 0, "picture");
      const t = A.target();
      eq($$(".tile", stage).length, t.length + 2, "the word's letters plus 2 extras");
      for (const l of t) tile(l).click();
      assert($(".bot-line").textContent.includes(`You spelled ${t.join("")}!`));
      assert($$(".tile", stage).filter((b) => !b.hidden).every((b) => b.disabled), "letters left over can't scold after the win");
      button("Next train ▶").click();
      eq(A.placed(), []);
      assert(!shown(button("Next train ▶")));
    });
    test("my own word: any letters, one can come off, and the train goes when the child says so", async () => {
      const cars = () => $$(".car.full", stage).map((c) => c.textContent).join("");
      button("🙋 My own word").click();
      eq([A.mode(), $$(".tile", stage).length, button("🚂 Send it off").disabled], ["mine", 26, true]);
      for (const l of "MEENAA") tile(l).click();
      eq([cars(), $$(".car", stage).length], ["MEENAA", 7], "the same letter twice, and one empty carriage waiting");
      button("↩️ One off").click();
      eq(cars(), "MEENA");
      const before = A.sent();
      button("🚂 Send it off").click();
      eq([A.sent(), !button("🚂 Send it off").closest(".row-buttons").hidden, document.activeElement === button("Next train ▶")], [before + 1, false, true]);
      assert($(".bot-line").textContent.includes("here comes MEENA again!"), $(".bot-line").textContent);
      assert($$(".tile", stage).every((b) => b.disabled) && $(".train").classList.contains("leaving"), "the word is done, and off it goes");
      await new Promise((r) => setTimeout(r, 1700));
      eq([$(".train").className, cars(), $$(".car", stage).length], ["train", "MEENA", 5], "and it comes round again, to be shown to somebody");
      button("Next train ▶").click();
      eq([cars(), !button("🚂 Send it off").closest(".row-buttons").hidden, button("↩️ One off").disabled], ["", true, true], "nothing is kept");
      for (let k = 0; k < 14; k++) tile("Z").click();
      eq([cars(), $$(".car", stage).length], ["Z".repeat(10), 10], "a long train, but not an endless one");
      for (let k = 0; k < 10; k++) button("↩️ One off").click();
      eq(cars(), "");
      button("🖼️ Spell a word").click();
      assert(button("↩️ One off").closest(".row-buttons").hidden && $$(".tile", stage).length < 10, "back to spelling");
    });
    test("nobody gets stuck: two misses, and the right letter glows; the next word is another one", () => {
      let last = null;
      for (let k = 0; k < 12; k++) {
        button("Next train ▶").hidden = false;
        button("Next train ▶").click();
        const t = A.target();
        assert(t.join("") !== last, `${last} twice in a row`);
        last = t.join("");
      }
      const t = A.target();
      const wrong = $$(".tile", stage).find((b) => b.textContent !== t[0]);
      wrong.click();
      eq($$(".tile.glow", stage).length, 0, "one miss: try again");
      wrong.click();
      eq($$(".tile.glow", stage).map((b) => b.textContent), [t[0]]);
      assert(/is glowing/.test($(".bot-line").textContent), $(".bot-line").textContent);
      tile(t[0]).click();
      eq($$(".tile.glow", stage).length, 0, "found: no more glowing");
    });
  }

  /* ---------- Word puzzles ---------- */

  if (GAME === "words") {
    const cell = ([x, y]) => $$(".letter", stage)[y * window.WordsGame.size + x];
    test("word search: tapping first and last letters finds words; a miss says so", async () => {
      const g = window.WordsGame;
      eq(g.mode, "search");
      untouched(".letter");
      untouched(".word-list li");
      eq([$$(".letter", stage).length, g.placed.length, button("🌱 Beginner").getAttribute("aria-pressed")], [36, 4, "true"], "a small first grid");
      aboveBoard(".word-grid");
      const p0 = g.placed[0];
      cell(p0.cells[0]).click();
      cell([(p0.cells[0][0] + 5) % 6, (p0.cells[0][1] + 5) % 6]).click();
      assert(/No word there|already/.test($(".bot-line").textContent), $(".bot-line").textContent);
      for (const p of g.placed) {
        cell(p.cells.at(-1)).click(); // last letter first works too
        cell(p.cells[0]).click();
      }
      eq(window.WordsGame.found().length, g.placed.length);
      assert(/You found all/.test($(".bot-line").textContent));
      eq($$(".word-list li.found", stage).length, g.placed.length);
      noNull();
    });
    test("a hint glows on the first letter of a word still hidden; bigger grids at the next levels", async () => {
      button("🌿 Intermediate").click();
      eq([window.WordsGame.size, $$(".letter", stage).length], [8, 64]);
      const size = () => [$(".word-grid", stage).offsetWidth, $(".word-grid", stage).offsetHeight, ...$$(".letter", stage).map((b) => b.offsetWidth)];
      const was = size();
      button("💡 Hint").click();
      eq(size(), was, "the glow never moves the grid");
      const p = window.WordsGame.placed[0];
      eq($$(".letter.starts", stage), [cell(p.cells[0])]);
      cell(p.cells[0]).click();
      eq($$(".letter.starts", stage).length, 0, "the glow goes once it's used");
      cell(p.cells.at(-1)).click();
      eq(window.WordsGame.found(), [p.word]);
      button("🌳 Advanced").click();
      eq([window.WordsGame.size, window.WordsGame.found().length], [8, 0]);
      noNull();
    });
    test("a finger slides along a word to find it; a tap is still a tap, and the same letter twice lets go", async () => {
      button("🌳 Advanced").click(); // words go down the slope, too
      const says = () => $(".bot-line").textContent;
      const picked = () => $$(".letter.picked", stage);
      const at = (b) => { const r = b.getBoundingClientRect(); return { clientX: r.left + r.width / 2, clientY: r.top + r.height / 2 }; };
      const finger = (type, b) => b.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, pointerId: 5, ...at(b) }));
      const tapIt = (b) => { finger("pointerdown", b); finger("pointerup", b); b.dispatchEvent(new MouseEvent("click", { bubbles: true, detail: 1 })); };
      const grid = $(".word-grid");
      eq(getComputedStyle(grid).touchAction, "none", "the page stays still under the finger");
      grid.scrollIntoView({ block: "center", behavior: "instant" });
      const [p, q] = window.WordsGame.placed;
      tapIt(cell(q.cells[0]));
      eq(picked(), [cell(q.cells[0])]);
      finger("pointerdown", cell(p.cells[0]));
      finger("pointermove", cell(p.cells[1]));
      eq(picked().length, 2, "a slide starts afresh and shows its letters");
      finger("pointermove", cell(p.cells.at(-1)));
      eq(picked().length, p.cells.length);
      finger("pointerup", cell(p.cells.at(-1)));
      eq([window.WordsGame.found(), picked().length], [[p.word], 0]);
      tapIt(cell(q.cells[0]));
      tapIt(cell(q.cells[0]));
      assert(/Slide along/.test(says()) && !picked().length, says());
      tapIt(cell(q.cells[0]));
      tapIt(cell(q.cells.at(-1)));
      eq(window.WordsGame.found(), [p.word, q.word]);
      finger("pointerdown", cell(q.cells[0]));
      finger("pointermove", cell(q.cells[1]));
      finger("pointercancel", cell(q.cells[1]));
      eq(picked().length, 0, "a phone call in the middle leaves nothing behind");
    });
    test("jumbled words: a wrong order says try again; the right order is solved", async () => {
      button("🔀 Jumbled words").click();
      const g = window.WordsGame;
      eq(g.mode, "jumble");
      const tiles = $$(".tile", stage);
      const order = [];
      const used = new Set();
      for (const ch of g.word) {
        const i = g.letters.findIndex((l, k) => l === ch && !used.has(k));
        used.add(i);
        order.push(i);
      }
      const wrongOrder = order.slice().reverse();
      if (wrongOrder.map((i) => g.letters[i]).join("") !== g.word) {
        for (const i of wrongOrder) tiles[i].click();
        assert(/Not quite/.test($(".bot-line").textContent), $(".bot-line").textContent);
      }
      for (const i of order) tiles[i].click();
      assert($(".bot-line").textContent.startsWith(`✅ ${g.word}!`), $(".bot-line").textContent);
      assert(shown(button("Next word ▶")));
    });
    test("jumbled words: 💡 Hint keeps what's right, adds the next letter, and never leaves a child stuck; another word comes next", async () => {
      const line = () => $(".bot-line").textContent;
      const slots = () => $$(".slot", stage).map((s) => s.textContent).join("");
      let last = window.WordsGame.word;
      for (let round = 0; round < 12; round++) {
        button("Next word ▶").click();
        const { word, letters } = window.WordsGame;
        assert(word !== last, "a new word");
        last = word;
        const wrong = letters.findIndex((l) => l !== word[0]);
        $$(".tile", stage)[wrong].click();
        button("💡 Hint").click();
        eq(slots(), word[0], "the wrong letter goes, the right one comes");
        assert(line().includes(`starts with ${word[0]}`), line());
        button("💡 Hint").click();
        eq(slots(), word.slice(0, 2));
        for (let k = 0; k < word.length - 2; k++) button("💡 Hint").click();
        assert(line().startsWith(`✅ ${word}!`) && button("💡 Hint").disabled && shown(button("Next word ▶")), line());
      }
    });
  }

  /* ---------- Sudoku ---------- */

  if (GAME === "sudoku") {
    const S = window.SudokuGame;
    const L = window.SudokuLogic;
    const sq = () => $$(".sq", stage);
    const put = (i, n) => {
      sq()[i].click();
      button(`Put ${n}`).click();
    };
    test("starts with a 6x6 puzzle whose givens can't be changed", async () => {
      aboveBoard(".sudoku");
      eq(button("4×4 · Beginner").getAttribute("aria-pressed"), "true", "a gentle first puzzle");
      eq(sq().length, 16);
      button("6×6 · Intermediate").click();
      eq(sq().length, 36);
      const g = S.game();
      eq(sq().filter((b) => b.disabled).length, g.puzzle.filter(Boolean).length);
      noNull();
    });
    test("a clashing number turns red; solving it all earns stars", async () => {
      const g = S.game();
      const empty = g.puzzle.findIndex((v) => !v);
      const clashWith = L.peers(6, empty).find((p) => g.puzzle[p]);
      put(empty, g.puzzle[clashWith]);
      assert(sq()[empty].classList.contains("clash"), "shown in red");
      assert(getComputedStyle(sq()[empty]).textDecorationLine.includes("underline"), "and underlined, for a child who can't tell red apart");
      assert(/clash/.test($(".bot-line").textContent));
      g.puzzle.forEach((v, i) => { if (!v) put(i, g.solution[i]); });
      assert($(".bot-line").textContent.startsWith("⭐⭐⭐ Solved!"), $(".bot-line").textContent);
    });
    test("a hint puts the wrong number right, not the right one it clashes with", async () => {
      button("4×4 · Beginner").click();
      const g = S.game();
      const wrong = (i, n) => n !== g.solution[i] && !L.peers(4, i).some((p) => g.puzzle[p] === n);
      // two empty squares that see each other: the first one right, the later one wrong with the same number
      const [i, j] = g.puzzle.flatMap((v, a) => (v ? [] : L.peers(4, a).filter((b) => b > a && !g.puzzle[b] && wrong(b, g.solution[a])).map((b) => [a, b])))[0] || [];
      if (i === undefined) return; // this puzzle has no such pair; the logic test plays sixty
      put(i, g.solution[i]);
      put(j, g.solution[i]);
      button("💡 Hint").click();
      eq(S.grid()[j], g.solution[j]);
    });
    test("a number that is all in gets a tick, and loses it when one is taken out; the last square is one square", async () => {
      button("4×4 · Beginner").click();
      const g = S.game();
      const todo = g.puzzle.flatMap((v, i) => (v ? [] : [i]));
      const ticked = () => $$(".num.all", stage).map((b) => parseInt(b.textContent, 10));
      todo.slice(0, -1).forEach((i) => put(i, g.solution[i]));
      const last = g.solution[todo[todo.length - 1]];
      eq(ticked(), [1, 2, 3, 4].filter((n) => n !== last));
      eq($(".bot-line").textContent, "1 square to go.");
      assert(/all of them are in/.test($(".num.all", stage).getAttribute("aria-label")));
      sq()[todo[0]].click();
      button("Clear the square").click();
      assert(!ticked().includes(g.solution[todo[0]]), "taken out again");
      noNull();
    });
    test("hints fill a square and cost a star; every size works", async () => {
      button("6×6 · Intermediate").click();
      button("💡 Hint").click();
      eq(S.hints(), 1);
      const g = S.game();
      g.puzzle.forEach((v, i) => { if (!v && !S.grid()[i]) put(i, g.solution[i]); });
      assert($(".bot-line").textContent.startsWith("⭐⭐☆ Solved! (1 hint)"), $(".bot-line").textContent);
      button("4×4 · Beginner").click();
      eq(sq().length, 16);
      button("9×9 · Advanced").click();
      eq(sq().length, 81);
      eq(L.countSolutions(S.game().puzzle, 9, 2), 1);
    });
    test("🍎 Pictures: the same puzzle in fruit, and back again, with nothing lost", async () => {
      button("4×4 · Beginner").click();
      const g = S.game();
      const todo = g.puzzle.flatMap((v, i) => (v ? [] : [i]));
      put(todo[0], g.solution[todo[0]]);
      const before = S.grid();
      button("🍎 Pictures").click();
      eq([S.grid(), S.game() === g], [before, true]);
      assert(sq().every((b, i) => (before[i] ? !/\d/.test(b.textContent) && b.textContent : b.textContent === "")), "no numbers left");
      assert(/then a picture/.test($(".bot-line").textContent) && /Row 1, column 1: (empty|[a-z]+)/.test(sq()[0].getAttribute("aria-label")), sq()[0].getAttribute("aria-label"));
      const pics = $$(".num", stage).slice(0, 4).map((b) => b.textContent.slice(0, 2));
      eq(new Set(pics).size, 4);
      assert($$(".num", stage).slice(0, 4).every((b) => parseFloat(getComputedStyle(b).fontSize) >= 24 && b.offsetHeight >= 36), "big enough to see");
      const wrong = L.peers(4, todo[1]).find((p) => S.grid()[p]);
      sq()[todo[1]].click();
      $$(".num", stage)[S.grid()[wrong] - 1].click();
      assert(sq()[todo[1]].classList.contains("clash") && /Two the same/.test($(".bot-line").textContent), $(".bot-line").textContent);
      assert(getComputedStyle(sq()[todo[1]]).boxShadow !== "none", "a frame, since a picture can't turn red");
      todo.slice(1).forEach((i) => { sq()[i].click(); $$(".num", stage)[g.solution[i] - 1].click(); });
      assert($(".bot-line").textContent.startsWith("⭐⭐⭐ Solved!"), $(".bot-line").textContent);
      button("9×9 · Advanced").click();
      eq(new Set($$(".num", stage).slice(0, 9).map((b) => b.getAttribute("aria-label"))).size, 9, "still pictures, nine of them");
      button("🔢 Numbers").click();
      eq($$(".num", stage).slice(0, 9).map((b) => parseInt(b.textContent, 10)), [1, 2, 3, 4, 5, 6, 7, 8, 9]);
      noNull();
    });
  }

  /* ---------- Letter snake ---------- */

  if (GAME === "snake") {
    const G2 = window.SnakeGame;
    test("shows the word to spell and its letters on the board", async () => {
      const s = G2.state();
      assert($(".snake-word").textContent.includes(s.word), $(".snake-word").textContent);
      eq($$(".sc.food", stage).length, s.letters.length);
      eq($$(".sc.snake", stage).length, 3);
      untouched(".snake-word");
      untouched(".sc.food");
      const board = $(".snake-board", stage);
      eq(getComputedStyle(board).userSelect, "none", "quick taps on the board select no words");
      board.style.width = "240px"; // a very narrow phone
      assert(board.scrollWidth <= board.clientWidth && board.scrollHeight <= board.clientHeight, "every square stays inside the frame");
      board.style.width = "";
      noNull();
    });
    test("start runs the snake; steering turns it; hitting the wall ends the round", async () => {
      onBoard("▶ Start");
      button("▶ Start").click();
      boardClear();
      const before = JSON.stringify(G2.state().body);
      await sleep(900);
      eq([G2.running(), G2.moving(), JSON.stringify(G2.state().body)], [true, false, before], "it waits for the first arrow");
      button("Turn up").click();
      assert(G2.moving(), "and off it goes");
      eq(G2.state().dir, "up");
      const away = (hidden) => { // another app, or a locked screen
        Object.defineProperty(document, "hidden", { value: hidden, configurable: true });
        document.dispatchEvent(new Event("visibilitychange"));
      };
      away(true);
      const left = JSON.stringify(G2.state().body);
      await sleep(900);
      away(false);
      eq([G2.running(), G2.moving(), JSON.stringify(G2.state().body)], [true, false, left], "it waits for whoever went away");
      assert(/^Paused\. Tap an arrow/.test($(".bot-line").textContent), $(".bot-line").textContent);
      button("Turn up").click();
      assert(G2.moving() && $(".bot-line").textContent.includes(G2.state().word[G2.state().got]), "and on it goes, to the letter it needs");
      await waitFor(() => !G2.running(), "the round to end", 60000);
      assert(/Bonk|Ouch|You spelled/.test($(".bot-line").textContent), $(".bot-line").textContent);
      assert(/Try again|Next word/.test(button("▶ Try again") ? "Try again" : button("▶ Next word") ? "Next word" : ""), "restart offered");
      assert(!$(".play-cover", stage).hidden, "on the board again");
    });
    test("a finger slides over the board to steer; a wobble or a finger next to it does nothing", async () => {
      G2.stop();
      ["▶ Start", "▶ Try again", "▶ Next word"].map((t) => button(t)).find(Boolean).click();
      const board = $(".snake-board", stage);
      eq(getComputedStyle(board).touchAction, "none", "the page stays where it is");
      const finger = (type, x, y, on = board) => on.dispatchEvent(new PointerEvent(type, { bubbles: true, pointerId: 1, isPrimary: true, clientX: x, clientY: y }));
      finger("pointerdown", 100, 200, $(".bot-line"));
      finger("pointermove", 100, 100, $(".bot-line"));
      finger("pointerup", 100, 100, $(".bot-line"));
      finger("pointerdown", 100, 200);
      finger("pointermove", 108, 190);
      assert(!G2.moving(), "still waiting");
      finger("pointermove", 104, 160);
      assert(G2.moving(), "and off it goes");
      eq(G2.state().dir, "up");
      G2.tick();
      finger("pointermove", 60, 158); // round the corner, without letting go
      G2.tick();
      eq(G2.state().dir, "left");
      finger("pointerup", 60, 158);
      finger("pointermove", 60, 240);
      G2.tick();
      eq(G2.state().dir, "left", "the finger has gone");
      G2.stop();
    });
  }

  /* ---------- Rangoli maker ---------- */

  if (GAME === "rangoli") {
    const RG = window.RangoliGame;
    const R = window.RangoliLogic;
    const dots = () => $$(".dot", stage);
    const lit = () => $$(".dot.on", stage).length;
    test("an empty 11x11 floor, 7 colours, 4-way mirror picked", async () => {
      eq(dots().length, 121);
      eq(lit(), 0);
      eq($$(".swatch", stage).length, 7);
      eq(RG.mode(), "four");
      eq(button("✚ 4-way").getAttribute("aria-pressed"), "true");
      noNull();
    });
    test("one tap makes 4 mirrored dots; the same tap again clears them", async () => {
      button("Blue colour").click();
      eq(RG.colour(), "blue");
      dots()[12].click();
      eq(lit(), 4);
      eq($$(".dot.c-blue", stage).length, 4);
      assert(dots()[12].getAttribute("aria-label").endsWith("Blue"), dots()[12].getAttribute("aria-label"));
      dots()[12].click();
      eq(lit(), 0);
    });
    test("8-way makes 8 dots; 2-way makes 2", async () => {
      button("✳️ 8-way").click();
      dots()[1].click();
      eq(lit(), 8);
      button("🧹 Clear").click();
      eq(lit(), 0);
      button("↔️ 2-way").click();
      dots()[1].click();
      eq(lit(), 2);
    });
    test("surprise me draws a symmetric pattern; clear wipes it", async () => {
      button("✳️ 8-way").click();
      button("🎲 Surprise me").click();
      assert(lit() >= 5, `${lit()} dots`);
      assert(R.isSymmetric(RG.grid(), R.SIZE, "eight"), "symmetric");
      button("🧹 Clear").click();
      eq(lit(), 0);
      noNull();
    });
    test("↩ Undo: a tap, a surprise and Clear, one step at a time", async () => {
      while (!button("↩ Undo").disabled) button("↩ Undo").click();
      eq(lit(), 0, "all the way back to the empty floor");
      button("🧹 Clear").click();
      assert(button("↩ Undo").disabled, "clearing an empty floor is no step");
      button("✚ 4-way").click();
      dots()[12].click();
      const mine = RG.grid();
      button("🎲 Surprise me").click();
      const surprise = RG.grid();
      button("🧹 Clear").click();
      button("🧹 Clear").click();
      eq(lit(), 0);
      button("↩ Undo").click();
      eq(RG.grid(), surprise);
      button("↩ Undo").click();
      eq(RG.grid(), mine, "a surprise doesn't take a child's own pattern away");
      eq(lit(), 4, "and it is drawn");
      button("↩ Undo").click();
      eq([lit(), button("↩ Undo").disabled], [0, true]);
    });
    // A finger, as a phone sends it. `click` is what follows a tap, never a slide.
    const middle = (b) => { const r = b.getBoundingClientRect(); return { clientX: r.left + r.width / 2, clientY: r.top + r.height / 2 }; };
    const finger = (type, b, pointerId = 1) => b.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, pointerId, isPrimary: pointerId === 1, ...middle(b) }));
    const tapIt = (b) => { finger("pointerdown", b); finger("pointerup", b); b.dispatchEvent(new MouseEvent("click", { bubbles: true, detail: 1 })); };
    test("a finger slides over the dots, even a quick one; it colours or clears, and a tap counts once", async () => {
      button("↔️ 2-way").click();
      button("Red colour").click();
      eq(getComputedStyle($(".rangoli")).touchAction, "none", "the page stays still under a finger that draws");
      $(".rangoli").scrollIntoView({ block: "center", behavior: "instant" });
      const at = (r, c) => dots()[r * 11 + c];
      finger("pointerdown", at(2, 0));
      finger("pointermove", at(2, 4)); // one jump over three dots
      finger("pointermove", at(2, 1)); // and back: nothing flickers
      finger("pointerup", at(2, 1));
      eq(lit(), 10, "five dots and their mirrors");
      finger("pointermove", at(4, 4));
      eq(lit(), 10, "a finger that has left draws nothing");
      finger("pointerdown", at(2, 0)); // starts on red with red: it clears
      finger("pointermove", at(2, 2));
      finger("pointerup", at(2, 2));
      eq(lit(), 4);
      button("↩ Undo").click();
      eq(lit(), 10, "a whole slide is one step back");
      button("🧹 Clear").click();
      tapIt(at(5, 1));
      eq(lit(), 2, "press and click are one tap");
      tapIt(at(5, 1));
      eq(lit(), 0, "tap again to clear");
      finger("pointerdown", at(1, 0), 1);
      finger("pointerdown", at(9, 0), 2);
      finger("pointermove", at(1, 2), 1);
      finger("pointermove", at(9, 2), 2);
      finger("pointerup", at(1, 2), 1);
      finger("pointerup", at(9, 2), 2);
      eq(lit(), 12, "two fingers draw two lines");
      button("🧹 Clear").click();
    });
  }

  /* ---------- Snail trail ---------- */

  if (GAME === "trail") {
    const TG = window.TrailGame;
    const TL = window.TrailLogic;
    const sq = () => $$(".tc", stage);
    test("a 5x5 grid with numbers 1 to 6; three sizes", async () => {
      aboveBoard(".trail");
      eq(button("4×4 · Beginner").getAttribute("aria-pressed"), "true", "a gentle first puzzle");
      eq(sq().length, 16);
      button("5×5 · Intermediate").click();
      eq(sq().length, 25);
      eq(sq().filter((b) => b.textContent).map((b) => Number(b.textContent)).sort((a, b) => a - b), [1, 2, 3, 4, 5, 6]);
      eq(button("5×5 · Intermediate").getAttribute("aria-pressed"), "true");
      noNull();
    });
    test("the trail must start on 1; taps grow it and tapping the trail rubs it back", async () => {
      const sol = TG.puzzle().solution;
      sq()[sol[1]].click();
      eq(TG.path(), []);
      assert(/starts on 1/.test($(".bot-line").textContent), $(".bot-line").textContent);
      for (const i of sol.slice(0, 5)) sq()[i].click();
      eq(TG.path(), sol.slice(0, 5));
      eq($$(".tc.on", stage).length, 5);
      assert(sq()[sol[4]].classList.contains("head"), "the end of the trail is marked");
      sq()[sol[1]].click();
      eq(TG.path(), sol.slice(0, 2));
      button("↩️ Back").click();
      eq(TG.path(), sol.slice(0, 1));
    });
    test("two fingers: the newest one draws, and lifting the other does not stop it", async () => {
      button("🧹 Clear").click();
      const sol = TG.puzzle().solution;
      $(".trail", stage).scrollIntoView({ block: "center" });
      finger("pointerdown", sq()[sol[0]], 1);
      finger("pointerdown", sq()[sol[1]], 2);
      finger("pointermove", sq()[sol[2]], 1);
      eq(TG.path(), sol.slice(0, 2), "a finger left behind draws nothing");
      finger("pointerup", sq()[sol[0]], 1);
      finger("pointermove", sq()[sol[2]], 2);
      eq(TG.path(), sol.slice(0, 3), "the one that draws goes on");
      finger("pointerup", sq()[sol[2]], 2);
      finger("pointermove", sq()[sol[3]], 2);
      eq(TG.path(), sol.slice(0, 3), "lifted: no more");
    });
    test("a quick finger that skips squares leaves no gap, and a quick U-turn rubs nothing out", async () => {
      const board = $(".trail", stage);
      const at = (type, i, dx = 0, dy = 0) => { // dx, dy: how far from the middle of the square, in squares
        const r = sq()[i].getBoundingClientRect();
        board.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, pointerId: 1, clientX: r.left + r.width * (0.5 + dx), clientY: r.top + r.height * (0.5 + dy) }));
      };
      // A U-turn: a, b, c, d go round in a ring, and the finger is seen on b, then on d, having cut across a.
      let k = -1;
      for (let n = 0; n < 60 && k < 0; n++) {
        button("New puzzle 🔄").click();
        k = TG.puzzle().solution.findIndex((x, i, sol) => i + 3 < sol.length && TL.adjacent(TG.puzzle().size, x, sol[i + 3]));
      }
      assert(k >= 0, "a puzzle with a U-turn");
      board.scrollIntoView({ block: "center" });
      const { solution: sol, size } = TG.puzzle();
      for (const i of sol.slice(0, k + 2)) sq()[i].click();
      const [a, b, , d] = sol.slice(k, k + 4);
      const [dx, dy] = [a, b].reduce(([x, y], i, n) => [x + (n ? -1 : 1) * (i % size), y + (n ? -1 : 1) * Math.floor(i / size)], [0, 0]); // the way from b to a
      const [ex, ey] = [(d % size) - (a % size), Math.floor(d / size) - Math.floor(a / size)]; // and from a to d
      at("pointerdown", b, dx * 0.4 - ex * 0.4, dy * 0.4 - ey * 0.4);
      at("pointermove", d, dx * 0.4 - ex * 0.4, dy * 0.4 - ey * 0.4);
      at("pointerup", d);
      eq(TG.path().slice(0, k + 2), sol.slice(0, k + 2), "the trail is still there");
      // Only the corners of the answer are seen, not the squares between them.
      button("🧹 Clear").click();
      const corners = sol.filter((x, i) => i === 0 || i === sol.length - 1 || sol[i + 1] - x !== x - sol[i - 1]);
      corners.forEach((x, i) => at(i ? "pointermove" : "pointerdown", x));
      at("pointerup", corners[corners.length - 1]);
      eq(TG.path(), sol, "the whole trail");
      button("New puzzle 🔄").click();
    });
    test("a finger taps the right squares and is never scolded (its press and its click are one tap)", async () => {
      button("🧹 Clear").click();
      const sol = TG.puzzle().solution;
      for (const i of sol.slice(0, 6)) {
        finger("pointerdown", sq()[i], 1);
        finger("pointerup", sq()[i], 1);
        sq()[i].dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true, detail: 1 }));
        assert(/squares to go/.test($(".bot-line").textContent), $(".bot-line").textContent);
      }
      eq(TG.path(), sol.slice(0, 6));
      const before = $(".bot-line").textContent;
      button("↩️ Back").click();
      assert($(".bot-line").textContent !== before, "the words follow the snail back");
    });
    test("at the last number too early, it says so, and asks for no number that isn't there", async () => {
      button("4×4 · Beginner").click();
      const early = (path) => {
        const p = TG.puzzle();
        const end = path[path.length - 1];
        if (p.marks[end] === p.last) return path.length < 16 ? path : null;
        for (const i of path.length ? [end - 4, end + 4, end - 1, end + 1] : [p.solution[0]]) {
          const longer = TL.move(p, path, i);
          const found = longer.length > path.length && early(longer);
          if (found) return found;
        }
        return null;
      };
      let path = early([]);
      for (let k = 0; !path && k < 60; k++) {
        button("New puzzle 🔄").click();
        path = early([]);
      }
      assert(path, "a puzzle where that can happen");
      for (const i of path) sq()[i].click();
      eq(TG.path(), path);
      assert(/the end, but some squares are still empty/.test($(".bot-line").textContent), $(".bot-line").textContent);
      button("6×6 · Advanced").click();
    });
    test("drawing the whole answer wins with three stars", async () => {
      button("🧹 Clear").click();
      for (const i of TG.puzzle().solution) sq()[i].click();
      assert(TL.isSolved(TG.puzzle(), TG.path()), "solved");
      assert(/⭐⭐⭐/.test($(".bot-line").textContent), $(".bot-line").textContent);
      assert(button("💡 Hint").disabled);
    });
    test("hints finish a 4x4 puzzle with fewer stars", async () => {
      button("4×4 · Beginner").click();
      eq(sq().length, 16);
      for (let k = 0; k < 16; k++) button("💡 Hint").click();
      assert(TL.isSolved(TG.puzzle(), TG.path()), "solved by hints");
      assert(/⭐☆☆/.test($(".bot-line").textContent), $(".bot-line").textContent);
      button("6×6 · Advanced").click();
      eq(sq().length, 36);
      noNull();
    });
  }

  /* ---------- Paati's quilt ---------- */

  if (GAME === "quilt") {
    const QG = window.QuiltGame;
    const QL = window.QuiltLogic;
    const sq = () => $$(".qc", stage);
    const corners = (size, r) => [r.r * size + r.c, (r.r + r.h - 1) * size + (r.c + r.w - 1)];
    test("a 5x5 quilt whose numbers add up to 25; three sizes", async () => {
      aboveBoard(".quilt");
      eq(button("4×4 · Beginner").getAttribute("aria-pressed"), "true", "a gentle first puzzle");
      eq(sq().length, 16);
      button("5×5 · Intermediate").click();
      eq(sq().length, 25);
      eq(sq().reduce((n, b) => n + Number(b.textContent || 0), 0), 25);
      eq(button("5×5 · Intermediate").getAttribute("aria-pressed"), "true");
      noNull();
    });
    test("two taps make a patch; a wrong patch is marked; tapping it twice lifts it", async () => {
      const [a, b] = [0, 24];
      sq()[a].click();
      assert(sq()[a].classList.contains("anchor"), "first corner shown");
      sq()[b].click();
      eq(QG.patches().length, 1);
      eq($$(".qc.bad", stage).length, 25, "the whole quilt in one patch is wrong");
      assert(/Two numbers|no number|covers/.test($(".bot-line").textContent), $(".bot-line").textContent);
      sq()[7].click();
      sq()[7].click();
      eq(QG.patches().length, 0);
    });
    test("laying the answer patches wins with three stars", async () => {
      const pz = QG.puzzle();
      for (const rect of pz.solution) {
        const [a, b] = corners(pz.size, rect);
        sq()[a].click();
        sq()[b].click();
      }
      eq($$(".qc.ok", stage).length, 25);
      assert(QL.isSolved(pz, QG.patches()), "solved");
      assert(/⭐⭐⭐/.test($(".bot-line").textContent), $(".bot-line").textContent);
      assert(button("💡 Hint").disabled);
    });
    test("a second finger lifting lays no patch", async () => {
      button("New puzzle 🔄").click();
      const touch = (type, pointerId, b) => {
        const r = b.getBoundingClientRect();
        b.dispatchEvent(new PointerEvent(type, { bubbles: true, pointerId, clientX: r.left + r.width / 2, clientY: r.top + r.height / 2 }));
      };
      sq()[0].scrollIntoView({ block: "center" });
      touch("pointerdown", 1, sq()[0]);
      touch("pointerup", 2, sq()[7]);
      eq(QG.patches().length, 0);
      touch("pointerup", 1, sq()[1]);
      eq(QG.patches().length, 1);
      sq()[0].click();
      sq()[0].click();
      eq(QG.patches().length, 0);
    });
    test("the words count the squares while a finger drags", async () => {
      const said = () => $(".bot-line").textContent;
      const at = (type, b, dx = 0) => {
        const r = b.getBoundingClientRect();
        b.dispatchEvent(new PointerEvent(type, { bubbles: true, pointerId: 1, clientX: r.left + r.width / 2 + dx, clientY: r.top + r.height / 2 }));
      };
      sq()[0].scrollIntoView({ block: "center" });
      at("pointerdown", sq()[0]);
      for (const [i, words] of [[1, "2 squares."], [6, "4 squares."], [12, "9 squares."], [0, "1 square."]]) {
        at("pointermove", sq()[i]);
        assert(said().startsWith(words), said());
      }
      at("pointermove", sq()[1]);
      at("pointerup", sq()[0], -2000); // let go beside the quilt
      eq(QG.patches().length, 0);
      assert(/^No patch/.test(said()), said());
    });
    test("hints finish a 6x6 quilt", async () => {
      button("6×6 · Advanced").click();
      eq(sq().length, 36);
      for (let k = 0; k < 40 && !button("💡 Hint").disabled; k++) button("💡 Hint").click();
      assert(QL.isSolved(QG.puzzle(), QG.patches()), "solved by hints");
      noNull();
    });
  }

  // Arcade games: the words and the Start button are on the board before and after a game, and out of the way during it.
  function onBoard(start) {
    const cover = $(".play-cover", stage);
    assert(!cover.hidden && cover.contains(button(start)) && $(".bot-line", cover).textContent, `${start} and how to play, on the board`);
  }
  const boardClear = () => assert($(".play-cover", stage).hidden && !$(".play-cover .bot-line", stage), "nothing in the way while playing");

  /* ---------- Dosai Dash (motorbike) ---------- */

  if (GAME === "bike") {
    const BG = window.BikeGame;
    const BL = window.BikeLogic;
    test("a road, three hearts, three levels and two modes", async () => {
      assert($("canvas.bike-road", stage), "road");
      assert($(".bike-hud").textContent.startsWith("❤️❤️❤️"), $(".bike-hud").textContent);
      eq(button("🌱 Beginner").getAttribute("aria-pressed"), "true", "a gentle first ride");
      onBoard("▶ Ride!");
      eq(button("🏁 Just race").getAttribute("aria-pressed"), "true");
      noNull();
    });
    test("steering buttons move the bike between lanes, never off the road", async () => {
      eq(BG.state().lane, 1);
      button("Steer left").click();
      button("Steer left").click();
      eq(BG.state().lane, 0);
      button("Steer right").click();
      eq(BG.state().lane, 1);
    });
    test("riding: the road moves, then bumps end the race and offer another ride", async () => {
      button("▶ Ride!").click();
      assert(BG.running(), "running");
      boardClear();
      assert(button("🌱 Beginner").disabled, "levels locked while riding");
      BG.stop(); // headless test pages don't paint frames, so drive the race by hand
      assert(!button("🌱 Beginner").disabled, "levels unlocked when stopped");
      BG.advance(1);
      assert(BG.state().dist > 5, "the road moves");
      for (let k = 0; k < 300 && !BG.state().over; k++) BG.advance(1); // never steering: the cars win
      eq(BG.state().last, "over");
      assert(/Race over! .*dosais.* Score \d+/.test($(".bot-line").textContent), $(".bot-line").textContent);
      onBoard("▶ Ride again");
      assert(BG.best() > 0);
      noNull();
    });
    test("five towns: the next one is named, each gets its dosai, and the sea is the end", async () => {
      button("▶ Ride again").click();
      BG.stop();
      assert(/^Next town: Kanchipuram/.test($(".bike-ask").textContent), $(".bike-ask").textContent);
      const seen = [];
      for (let k = 0; k < 30 * 240 && !BG.state().over; k++) {
        const s = BG.state();
        const risk = (l) => s.things.filter((t) => t.kind !== "coin" && t.lane === l && t.y > BL.BIKE_Y - 30 && t.y < BL.BIKE_Y + BL.HIT).length;
        const want = [s.lane, 0, 1, 2].sort((a, b) => risk(a) - risk(b))[0];
        while (BG.state().lane !== want) BG.steer(want < BG.state().lane ? "left" : "right");
        BG.advance(1 / 30);
        if (BG.state().last === "stop") seen.push($(".bot-line").textContent);
      }
      eq(BG.state().last, "home");
      assert(seen.length === 4 && seen.every((w, i) => w.includes(BL.TOWNS[i].name)), seen.join());
      assert(/Kanyakumari!.*All 5 dosais/.test($(".bot-line").textContent), $(".bot-line").textContent);
      assert(/🥞 5 of 5/.test($(".bike-hud").textContent), $(".bike-hud").textContent);
      onBoard("▶ Ride again");
    });
    test("maths race: gates ask a question and a right answer scores", async () => {
      button("➕ Maths race").click();
      button("🌱 Beginner").click();
      eq(BG.state().maths, true);
      for (let k = 0; k < 30 * 90 && !BG.state().right; k++) {
        const s = BG.state();
        if (s.gate && !s.gate.done) {
          assert(/Ride through: \d+ \+ \d+ = \?/.test($(".bike-ask").textContent), $(".bike-ask").textContent);
          const want = s.gate.q.choices.indexOf(s.gate.q.answer);
          while (BG.state().lane !== want) BG.steer(want < BG.state().lane ? "left" : "right");
        }
        if (BG.state().over) break;
        BG.advance(1 / 30);
      }
      assert(BG.state().right >= 1, "answered a gate");
      assert(/✅/.test($(".bike-hud").textContent), $(".bike-hud").textContent);
      eq(BL.score(BG.state()) >= 10, true);
    });
  }

  /* ---------- Tiffin Tumble ---------- */

  if (GAME === "tumble") {
    const TG = window.TumbleGame;
    const shownBlocks = () => $$(".tumble .tb.on", stage).length;
    test("an 8x14 box, a next piece, and three levels", async () => {
      eq($$(".tumble .tb", stage).length, 8 * 14);
      assert($$(".tumble-next .tb.on", stage).length >= 2, "next piece shown");
      eq(button("🌱 Beginner").getAttribute("aria-pressed"), "true");
      onBoard("▶ Start");
      eq(shownBlocks(), TG.state().piece.cells.length, "the first piece waits at the top");
      noNull();
    });
    test("start: blocks fall by themselves; buttons move, turn and drop", async () => {
      button("▶ Start").click();
      assert(TG.running());
      boardClear();
      const r0 = TG.state().pos.r;
      await waitFor(() => TG.state().pos.r > r0, "the piece to fall");
      const c0 = TG.state().pos.c;
      button("Move left").click();
      eq(TG.state().pos.c, c0 - 1);
      button("Move right").click();
      eq(TG.state().pos.c, c0);
      const before = JSON.stringify(TG.state().piece.cells);
      button("Turn").click();
      assert(TG.state().piece.kind === "box" || JSON.stringify(TG.state().piece.cells) !== before, "turned");
      const squares = TG.state().piece.cells.length;
      button("Drop").click();
      eq(TG.state().board.filter(Boolean).length, squares, "landed");
    });
    test("two rows at once are cheered once, not again with every move of the next block", async () => {
      const s = TG.state();
      const before = s.board.slice();
      s.piece = { kind: "box", colour: "yellow", cells: [[0, 0], [0, 1], [1, 0], [1, 1]] };
      s.pos = { r: 0, c: 3 };
      s.board.fill("");
      for (let c = 0; c < 8; c++) if (c !== 3 && c !== 4) s.board[12 * 8 + c] = s.board[13 * 8 + c] = "red";
      const parties = () => window.GamesUI.celebrations().parties;
      const had = parties();
      button("Drop").click();
      eq(TG.state().lines, s.lines + 2);
      eq(parties(), had + 1, "one party");
      button("Move left").click();
      button("Turn").click();
      button("Move right").click();
      eq(parties(), had + 1, "and only one");
      TG.state().board.splice(0, before.length, ...before);
    });
    test("a paused game carries on, even when the browser has translated the page", async () => {
      const before = JSON.stringify(TG.state().board);
      leaveAndReturn();
      assert(!TG.running(), "paused");
      translated(button("▶ Carry on")).click();
      assert(TG.running(), "and on it goes");
      eq(JSON.stringify(TG.state().board), before, "with the same blocks");
    });
    test("filling the box ends the game and offers another", async () => {
      for (let k = 0; k < 200 && TG.running(); k++) button("Drop").click();
      assert(!TG.running() && TG.state().over, "game over");
      assert(/tiffin box is full! Score \d+/.test($(".bot-line").textContent), $(".bot-line").textContent);
      onBoard("▶ Play again");
      button("🥡 Intermediate").click();
      eq(TG.state().level, "normal");
      noNull();
    });
  }

  /* ---------- Snack Slice ---------- */

  if (GAME === "slice") {
    const SG = window.SliceGame;
    test("shows a rule, three hearts and a play area", async () => {
      assert(/^Slice the .+!$/.test($(".slice-rule").textContent), $(".slice-rule").textContent);
      assert($(".slice-hud").textContent.startsWith("❤️❤️❤️"), $(".slice-hud").textContent);
      assert($(".slice-area", stage), "area");
      onBoard("▶ Start");
      noNull();
    });
    test("snacks fly in once started; a right slice scores", async () => {
      button("▶ Start").click();
      assert(SG.running());
      boardClear();
      SG.advance(1.5);
      assert($$(".snack", stage).length >= 1, "snacks on screen");
      let good = null;
      for (let k = 0; k < 100 && !good; k++) {
        good = SG.state().snacks.find((x) => x.good && !x.sliced);
        if (!good) SG.advance(0.2);
      }
      $(`.snack[data-id="${good.id}"]`, stage).click();
      eq(SG.state().right, 1);
      assert(/^Yum!/.test($(".bot-line").textContent), $(".bot-line").textContent);
    });
    test("a wrong slice costs a heart and explains why", async () => {
      let bad = null;
      for (let k = 0; k < 100 && !bad; k++) {
        bad = SG.state().snacks.find((x) => !x.good && !x.sliced);
        if (!bad) SG.advance(0.2);
      }
      $(`.snack[data-id="${bad.id}"]`, stage).click();
      eq(SG.state().hearts, 2);
      assert(/^Yuck! \d+ isn't one of the/.test($(".bot-line").textContent), $(".bot-line").textContent);
    });
    test("two fingers slice, even in one quick jump over a snack; lifting one does not stop the other", async () => {
      const area = $(".slice-area", stage);
      area.scrollIntoView({ block: "center" });
      const at = (type, x, y, pointerId) => area.dispatchEvent(new PointerEvent(type, { bubbles: true, pointerId, clientX: x, clientY: y }));
      const snackAt = (x, y) => { const hit = document.elementFromPoint(x, y); return hit && hit.closest(".snack"); };
      // From just left of a good snack to just right of it, with nothing else in the way.
      const across = (x) => {
        const n = $(`.snack[data-id="${x.id}"]`, stage);
        const r = n && n.getBoundingClientRect();
        if (!r) return null;
        const [from, to, y] = [r.left - 6, r.right + 6, r.top + r.height / 2];
        if (snackAt(from, y) || snackAt(to, y) || !n.contains(snackAt(r.left + r.width / 2, y))) return null;
        for (let k = from; k <= to; k += 2) if (snackAt(k, y) && snackAt(k, y) !== n) return null;
        return [from, to, y];
      };
      let way = null;
      for (let k = 0; k < 200 && !way; k++) {
        const good = SG.state().snacks.find((x) => x.good && !x.sliced && across(x));
        way = good && across(good);
        if (!way) SG.advance(0.1);
      }
      assert(way, "a good snack in sight");
      const [from, to, y] = way;
      const before = SG.state().right;
      at("pointerdown", from, y, 1);
      at("pointerdown", from, y, 2);
      at("pointerup", from, y, 1);
      at("pointermove", to, y, 1);
      eq(SG.state().right, before, "the lifted finger slices nothing");
      at("pointermove", to, y, 2);
      eq(SG.state().right, before + 1, "the other one does, though it was never seen on the snack");
      at("pointerup", to, y, 2);
    });
    test("a paused round carries on, even when the browser has translated the page", async () => {
      leaveAndReturn();
      assert(!SG.running(), "paused");
      translated(button("▶ Carry on")).click();
      eq([SG.running(), SG.state().right, SG.state().hearts], [true, 2, 2], "the same round");
    });
    test("another level while paused is a new round, with its rule", async () => {
      leaveAndReturn();
      button("🥭 Intermediate").click();
      button("▶ Start").click();
      eq([SG.running(), SG.state().right, SG.state().hearts], [true, 0, 3], "from the start");
      assert(/^Slice the /.test($(".bot-line").textContent), $(".bot-line").textContent);
    });
    test("the round ends when time runs out, with a summary", async () => {
      SG.advance(60);
      assert(SG.state().over && !SG.running(), "over");
      onBoard("▶ Play again");
      assert(/Time's up!.*\d+ right, \d+ wrong, \d+ got away/.test($(".bot-line").textContent), $(".bot-line").textContent);
      eq($$(".snack", stage).length, 0);
      noNull();
    });
  }

  /* ---------- Snakes & Ladders ---------- */

  if (GAME === "ladders") {
    const LG = window.LaddersGame;
    test("a 30-square board with ladders and snakes drawn", async () => {
      eq($$(".sqr", stage).length, 30);
      eq($$(".ladders-art .ladder", stage).length, 3);
      eq($$(".ladders-art .snake", stage).length, 3);
      eq($('[data-n="1"]', stage).getAttribute("aria-label"), "Square 1");
      eq($('[data-n="3"]', stage).getAttribute("aria-label"), "Square 3: ladder to 10");
      noNull();
    });
    test("rolling moves you, then Botty, and tells the story", async () => {
      button("🎲 Roll").click();
      await waitFor(() => !LG.busy(), "both turns");
      eq(LG.state().turns, 2);
      const words = $(".bot-line");
      assert(/^🧒 You rolled \d.+\n🤖 Botty rolled \d/.test(words.textContent), `your turn is still there to read: ${words.textContent}`);
      eq(getComputedStyle(words).whiteSpace, "pre-line", "each on a line of its own");
      const p = LG.state().pos;
      eq(LG.shown(), p);
      assert($$(".tokens", stage).some((x) => x.textContent.includes("🤖")), "Botty's token is on the board");
    });
    test("the game ends with a winner", async () => {
      for (let k = 0; k < 200 && !LG.state().winner; k++) {
        button("🎲 Roll").click();
        await waitFor(() => !LG.busy(), "turns");
      }
      assert(LG.state().winner, "someone won");
      assert(/You win!|Botty wins/.test($(".bot-line").textContent), $(".bot-line").textContent);
      assert(button("🎲 Roll").disabled);
      button("🌳 Advanced").click();
      eq($$(".sqr", stage).length, 100);
      noNull();
    });
    test("people take turns on one phone, and the button shows whose turn it is", async () => {
      button("🌱 Beginner").click();
      button("🐘🦚🐒").click();
      eq(button("🐘🦚🐒").getAttribute("aria-pressed"), "true");
      for (const [animal, turns] of [["🐘", 1], ["🦚", 2], ["🐒", 3], ["🐘", 4]]) {
        button(`${animal} Roll 🎲`).click();
        await waitFor(() => !LG.busy(), "a turn");
        eq(LG.state().turns, turns, "one roll, one turn");
        assert($(".bot-line").textContent.startsWith(animal), $(".bot-line").textContent);
      }
      eq(LG.shown(), LG.state().pos);
      assert(!$$(".tokens", stage).some((x) => x.textContent.includes("🤖")), "Botty is not playing");
    });
    test("four animals on one square fit in it, on both boards", async () => {
      const usual = window.IdlyRandom;
      window.IdlyRandom = () => 0; // everybody rolls a one
      for (const board of ["🌱 Beginner", "🌳 Advanced"]) {
        button(board).click();
        button("🐘🦚🐒🐢").click();
        const before = $(".ladders", stage).getBoundingClientRect();
        assert($$(".sqr", stage).every((x) => x.getBoundingClientRect().right <= before.right + 1), "every column shows (the tenth was once cut off)");
        for (let k = 0; k < 4; k++) {
          $(".ladders-controls .btn", stage).click();
          await waitFor(() => !LG.busy(), "a turn");
        }
        const one = $('[data-n="1"]', stage);
        eq(one.querySelector(".tokens").textContent, "🐘🦚🐒🐢");
        const now = $(".ladders", stage).getBoundingClientRect();
        assert(Math.abs(now.height - before.height) < 1, `the board grew from ${before.height} to ${now.height}`);
        const box = one.getBoundingClientRect();
        for (const t of one.querySelectorAll(".tokens span")) {
          const b = t.getBoundingClientRect();
          assert(b.left >= box.left - 2 && b.right <= box.right + 2 && b.top >= box.top - 3 && b.bottom <= box.bottom + 3, `${t.textContent} stays in its square`);
        }
      }
      window.IdlyRandom = usual;
      button("🌱 Beginner").click();
      button("🐘🦚🐒").click();
    });
    test("someone wins, everyone is cheered, and the next one starts", async () => {
      const roll = $(".ladders-controls .btn", stage);
      for (let k = 0; k < 300 && !LG.state().winner; k++) {
        roll.click();
        await waitFor(() => !LG.busy(), "a turn");
      }
      assert(/is at the top! 🎉 Well played, everyone/.test($(".bot-line").textContent), $(".bot-line").textContent);
      assert(roll.disabled);
      button("New 🔄").click();
      eq(LG.state().turn, "peacock");
      assert(!!button("🦚 Roll 🎲"));
      noNull();
    });
  }

  /* ---------- Three in a row ---------- */

  if (GAME === "twins") {
    const TG = window.TwinsGame, cells = (side) => $$(".twins-half", stage)[side].querySelectorAll(".twins-cell"), words = () => $(".bot-line").textContent;
    const calm = () => [0, 1, 2, 3, 4, 5, 6, 7, 8].find((i) => !window.TwinsLogic.changeAt(TG.puzzle(), (i % 3) * 40 + 20, Math.floor(i / 3) * 40 + 20));
    test("two pictures side by side, with nine places each a finger can hit", async () => {
      aboveBoard(".twins");
      eq([cells(0).length, cells(1).length, $$(".twins-half svg", stage).length], [9, 9, 2]);
      const [a, b] = $$(".twins-half", stage).map((x) => x.getBoundingClientRect());
      assert(Math.abs(a.top - b.top) < 1 && b.left > a.right && Math.abs(a.width - a.height) < 2, "side by side, and square");
      noNull();
    });
    test("the same in both costs nothing; a difference gets a ring in both pictures", async () => {
      cells(0)[calm()].click();
      eq(TG.found().length, 0);
      assert(/same in both/.test(words()), words());
      const { cell } = TG.puzzle().changes[0];
      cells(1)[cell].click();
      eq([TG.found(), $$(".twins-found", stage).length], [[cell], 2]);
      assert(/2 to go/.test(words()), words());
      cells(0)[cell].click();
      assert(/already/.test(words()) && TG.found().length === 1, words());
    });
    test("the hint rings one that is not found yet, and the last one ends it", async () => {
      button("💡 Hint").click();
      eq($$(".twins-glow", stage).length, 2);
      for (const c of TG.puzzle().changes) cells(c.side)[c.cell].click();
      assert(/🎉/.test(words()), words());
      eq([button("💡 Hint").hidden, TG.found().length], [true, 3]);
    });
    test("the next picture is another one, with the same number to find", async () => {
      const was = TG.picture();
      button("🌳 5").click();
      eq([TG.picture(), TG.puzzle().changes.length, TG.found().length], [was, 5, 0]);
      button("Next ▶").click();
      assert(TG.picture() !== was && TG.puzzle().changes.length === 5);
      noNull();
    });
    test("each place says what is in it, for somebody who cannot see it", async () => {
      const said = [0, 1].map((side) => [...cells(side)].map((b) => b.getAttribute("aria-label").replace(/^(Left|Right) picture, /, "")));
      eq(said[0].filter((x, i) => x !== said[1][i]).length, 5);
    });
    test("🙈 a child changes things, five at most, and somebody else finds them", async () => {
      const kinds = () => TG.puzzle().changes.map((c) => c.kind);
      const said = (cell) => cells(1)[cell].getAttribute("aria-label");
      button("🙈 My own").click();
      eq([kinds(), button("💡 Hint").hidden, $$('[aria-pressed="true"]', stage).length], [[], true, 0]);
      button("🙋 Find them!").click();
      assert(/still the same/.test(words()), words());
      const plain = said(4);
      cells(1)[4].click();
      assert(kinds()[0] === "other" && said(4) !== plain && /1 change so far/.test(words()), words());
      cells(0)[4].click();
      eq([kinds(), /nothing/.test(said(4))], [["gone"], true]);
      for (let k = 0; k < 4 && kinds().length; k++) cells(1)[4].click();
      eq([kinds(), said(4)], [[], plain]);
      for (const c of [0, 1, 2, 3, 5, 6]) cells(1)[c].click();
      assert(kinds().length === 5 && /plenty/.test(words()), words());
      button("🙋 Find them!").click();
      assert(/all 5 things/.test(words()) && !button("💡 Hint").hidden && $$(".twins-found", stage).length === 0, words());
      for (const c of [0, 1, 2, 3, 5]) cells(0)[c].click();
      assert(/🎉/.test(words()), words());
      button("🙈 My own").click();
      const was = TG.picture();
      cells(1)[0].click();
      button("🖼️ Other one").click();
      eq([TG.picture() !== was, kinds()], [true, []]);
      button("🌱 3").click();
      eq([TG.puzzle().changes.length, button("Next ▶").hidden], [3, false]);
      noNull();
    });
  }

  if (GAME === "jigsaw") {
    const JG = window.JigsawGame, L = window.JigsawLogic, piece = (i) => $$(".jig-piece", stage)[i], words = () => $(".bot-line").textContent;
    const swap = ([a, b]) => { piece(a).click(); piece(b).click(); };
    test("four pieces, none at home, and the words above them", async () => {
      aboveBoard(".jigsaw");
      eq([$$(".jig-piece", stage).length, L.home(JG.order())], [4, 0]);
      const [w, h] = [piece(0).getBoundingClientRect().width, piece(0).getBoundingClientRect().height];
      assert(Math.abs(w - h) < 2 && w > 60, `${w} by ${h}`);
      noNull();
    });
    test("tap two to swap; the same one twice puts it back", async () => {
      const before = JG.order();
      piece(1).click();
      eq($$(".held", stage).length, 1);
      piece(1).click();
      eq([$$(".held", stage).length, JG.order()], [0, before]);
      swap([0, 1]);
      eq(JG.order(), L.swap(before, 0, 1));
    });
    test("the hint mends it, and a piece that is home stays", async () => {
      button("🌿 9").click();
      eq($$(".jig-piece", stage).length, 9);
      for (let k = 0; k < 9 && !L.done(JG.order()); k++) {
        button("💡 Hint").click();
        const glow = $$(".jig-piece", stage).map((b, i) => (b.classList.contains("glow") ? i : -1)).filter((i) => i >= 0);
        eq(glow.length, 2);
        swap(glow);
        const at = JG.order().findIndex((p, i) => p === i);
        assert(at >= 0, "one more is home");
        if (L.done(JG.order())) break;
        piece(at).click();
        assert(/home already/.test(words()) && !$(".held", stage), words());
      }
      assert(/🎉/.test(words()), words());
      eq([button("💡 Hint").hidden, $(".jigsaw").classList.contains("whole")], [true, true]);
    });
    test("a peek shows the whole picture, and nothing has moved after it", async () => {
      const was = JG.picture();
      button("Next picture ▶").click();
      assert(JG.picture() !== was && L.home(JG.order()) === 0, "a new one, mixed up");
      const before = JG.order(), parts = () => $$(".jig-piece svg", stage).map((s) => s.getAttribute("viewBox")).join();
      const mixed = parts();
      button("👀 Peek").click();
      assert(parts() !== mixed && $(".whole", stage), "whole");
      button("👀 Peek").click();
      eq([parts(), JG.order()], [mixed, before]);
    });
    test("a piece can be dragged to its place, and off the board it goes back", async () => {
      button("🌳 16").click();
      const mid = (i) => { const r = piece(i).getBoundingClientRect(); return { clientX: r.left + r.width / 2, clientY: r.top + r.height / 2 }; };
      const fire = (node, type, at) => node.dispatchEvent(new PointerEvent(type, { bubbles: true, pointerId: 7, ...at }));
      const pull = (a, to) => { fire(piece(a), "pointerdown", mid(a)); fire(window, "pointermove", to); fire(window, "pointerup", to); };
      const before = JG.order(), [a, b] = L.hint(before);
      pull(a, { clientX: -50, clientY: -50 });
      eq([JG.order(), $$(".moving", stage).length], [before, 0]);
      pull(a, mid(b));
      eq(JG.order(), L.swap(before, a, b));
      assert(piece(b).classList.contains("home") && !piece(a).style.transform, "home");
    });
    test("arrow keys walk over the board, and Enter's click keeps the place", async () => {
      piece(5).focus();
      piece(5).dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowDown", bubbles: true }));
      assert(document.activeElement === piece(9), "one row down");
      eq($$(".jig-piece", stage).filter((x) => x.tabIndex === 0).length, 1, "one stop for Tab");
    });
  }

  if (GAME === "tower") {
    const TW = window.TowerGame, plate = (i) => $$(".tower-plate", stage)[i], words = () => $(".bot-line").textContent;
    const go = (...list) => { for (const [a, b] of list) { plate(a).click(); plate(b).click(); } };
    test("two dosais to begin with: three moves, then one more is offered", async () => {
      aboveBoard(".tower");
      eq([plate(0).querySelectorAll(".dosai").length, button("🌰 2").getAttribute("aria-pressed")], [2, "true"]);
      go([0, 2]);
      assert(/Where could the small one wait/.test(words()), words());
      button("Start again 🔄").click();
      go([0, 1]);
      assert(/big one can go to Paati/.test(words()), words());
      go([0, 2], [1, 2]);
      assert(/⭐⭐⭐/.test(words()) && TW.moves() === 3, words());
      button("One more dosai ▶").click();
      eq(button("🌱 3").getAttribute("aria-pressed"), "true");
    });
    test("three dosais in the pan", async () => {
      eq(plate(0).querySelectorAll(".dosai").length, 3);
      eq(plate(1).getAttribute("aria-label"), "Spare plate: empty");
      noNull();
    });
    test("lift, put down, put back; a big one never goes on a small one", async () => {
      plate(1).click();
      assert(/Nothing here/.test(words()), words());
      plate(0).click();
      eq($$(".dosai.up", stage).length, 1);
      plate(0).click();
      eq([$$(".dosai.up", stage).length, TW.moves()], [0, 0]);
      go([0, 1], [0, 1]);
      assert(/squash/.test(words()), words());
      eq([TW.moves(), $$(".dosai.up", stage).length], [1, 1], "still lifted, for another try");
      plate(2).click();
      eq(TW.state(), [[3], [1], [2]]);
    });
    test("the hint shows two plates, and following it always gets there", async () => {
      for (let k = 0; k < 9 && TW.state()[2].length < 3; k++) {
        button("💡 Hint").click();
        const [a, b] = $$(".tower-plate.glow", stage);
        assert(a && b, "two plates glow");
        const { next } = window.TowerLogic.plan(TW.state());
        go([next.from, next.to]);
      }
      eq(TW.state()[2], [3, 2, 1]);
      eq(button("💡 Hint").hidden, true);
    });
    test("the fewest moves win three stars, and one more dosai is offered", async () => {
      button("Start again 🔄").click();
      go([0, 2], [0, 1], [2, 1], [0, 2], [1, 0], [1, 2], [0, 2]);
      assert(/⭐⭐⭐/.test(words()), words());
      plate(2).click();
      eq(TW.moves(), 7, "the game is over");
      button("One more dosai ▶").click();
      eq(TW.state()[0], [4, 3, 2, 1]);
      eq(button("🌿 4").getAttribute("aria-pressed"), "true");
    });
    test("five dosais fit on a plate", async () => {
      button("🌳 5").click();
      const top = $(".size-1", stage);
      plate(0).click();
      assert($(".dosai.up", stage).getBoundingClientRect().top >= plate(0).getBoundingClientRect().top, "a lifted one stays on the board");
      assert(top, "drawn");
    });
  }

  if (GAME === "clocks") {
    const C = window.ClocksGame;
    const picks = () => $$(".zone-pick", stage);
    const words = () => $(".bot-line").textContent;
    test("it says the time here, and asks about there", async () => {
      const r = C.round();
      eq($$(".zone strong", stage).map((n) => n.textContent), [r.now, "❓"]);
      eq(picks().map((b) => b.textContent), r.options);
      noNull();
    });
    test("a wrong tap helps, the right one shows the time there and why", async () => {
      const r = C.round();
      const wrong = r.answer ? 0 : 1;
      picks()[wrong].click();
      assert(picks()[wrong].disabled && words().includes(r.tips[wrong]), words());
      picks()[r.answer].click();
      eq($$(".zone strong", stage)[1].textContent, r.then);
      assert(words().includes(r.why) && shown(button("Next ▶")), words());
    });
    test("six questions, then a party and another go", async () => {
      button("Next ▶").click();
      for (let i = 1; i < 6; i++) {
        eq(C.at(), i);
        picks()[C.round().answer].click();
        if (i < 5) button("Next ▶").click();
      }
      assert(/5 of 6 at the first tap/.test(words()), words());
      assert(window.GamesUI.celebrations().stickers.length === 1);
      button("Play again 🔄").click();
      eq(C.at(), 0);
    });
    test("each level asks its own kind of question", async () => {
      button("Intermediate").click();
      eq(C.round().kind, "time");
      button("Advanced").click();
      eq([C.round().kind, picks().length], ["day", 3]);
      button("Beginner").click();
      eq(C.round().kind, "doing");
    });
  }

  if (GAME === "three") {
    const TG = window.ThreeGame;
    const cell = (i) => $(`.three-cell[data-i="${i}"]`, stage);
    const words = () => $(".bot-line").textContent;
    const lines = (list) => { for (const i of list) cell(i).click(); };
    test("nine empty squares, and the words above them", async () => {
      aboveBoard(".three");
      eq($$(".three-cell", stage).length, 9);
      eq(cell(4).getAttribute("aria-label"), "Centre: empty");
      noNull();
    });
    test("you tap, then Botty does; a taken square says so", async () => {
      cell(4).click();
      eq(cell(4).textContent, "🥭");
      cell(0).click(); // too early: Botty is thinking
      eq(cell(0).textContent, "");
      await waitFor(() => !TG.busy(), "Botty's move");
      eq($$(".three-cell.side-1", stage).length, 1);
      cell(4).click();
      assert(/taken/.test(words()), words());
      button("💡 Hint").click();
      eq($$(".three-cell.glow", stage).length, 1);
    });
    test("a new game while Botty is thinking stops it", async () => {
      $$(".three-cell", stage).find((c) => !c.textContent).click();
      button("🌳 Advanced").click();
      await new Promise((r) => setTimeout(r, 950));
      eq($$(".three-cell", stage).filter((c) => c.textContent).length, 0);
      eq(TG.state().turn, 0);
    });
    test("two people: the winning line is lit, the score counts, and the other one starts next", async () => {
      button("🐘🦚").click();
      eq(button("🌳 Advanced").disabled, true, "the levels are Botty's");
      lines([0, 3, 1, 4, 2]);
      eq($$(".three-cell.won", stage).map((c) => c.dataset.i), ["0", "1", "2"]);
      assert(/Elephant wins/.test(words()), words());
      eq(TG.score(), [1, 0, 0]);
      cell(8).click();
      eq(cell(8).textContent, "");
      button("New 🔄").click();
      eq(TG.state().turn, 1);
    });
    test("a full board is a draw", async () => {
      lines([0, 1, 2, 4, 3, 5, 7, 6, 8]);
      assert(/draw/.test(words()), words());
      eq(TG.score(), [1, 0, 1]);
      eq($$(".three-cell.won", stage).length, 0);
    });
  }

  /* ---------- Dots and boxes ---------- */

  if (GAME === "boxes") {
    const BG = window.BoxesGame, BL = window.BoxesLogic;
    const tapOn = (i) => $(`.boxes-tap[data-i="${i}"]`, stage);
    const words = () => $(".bot-line").textContent;
    test("nine boxes, 24 lines, and the words above them", async () => {
      aboveBoard(".boxes");
      eq($$(".boxes-tap", stage).length, 24);
      eq($$(".boxes-home", stage).length, 9);
      noNull();
    });
    test("a finger anywhere near a line gets that line", async () => {
      const box = $(".boxes", stage).getBoundingClientRect();
      const n = 3, side = 2 * n * 20 + 18;
      $(".boxes", stage).scrollIntoView({ block: "center" });
      const now = $(".boxes", stage).getBoundingClientRect();
      for (let i = 0; i < 24; i++) {
        const { x, y, flat } = BL.place(n, i);
        for (const off of [-6, 0, 6]) { // beside the line, not on it
          const px = now.left + ((9 + x * 20 + (flat ? 0 : off)) / side) * box.width, py = now.top + ((9 + y * 20 + (flat ? off : 0)) / side) * box.height;
          const hit = document.elementFromPoint(px, py);
          if (y === 0 && off < 0 || x === 0 && off < 0) continue; // the very rim
          eq(hit && hit.dataset.i, String(i));
        }
      }
    });
    test("you draw, then Botty does; a line that's there says so; a hint glows", async () => {
      tapOn(0).click();
      eq($$(".boxes-line.side-0", stage).length, 1);
      tapOn(5).click(); // too early: Botty is thinking
      eq($$(".boxes-line.side-0", stage).length, 1);
      await waitFor(() => !BG.busy(), "Botty's line");
      eq($$(".boxes-line.side-1.last", stage).length, 1);
      tapOn(0).click();
      assert(/already/.test(words()), words());
      button("💡 Hint").click();
      eq($$(".boxes-line.glow", stage).length, 1);
    });
    test("two people: closing a box takes it, and the same one goes again", async () => {
      button("🐘🦚").click();
      const [top, bottom, left, right] = BL.round(3, 0);
      for (const i of [top, bottom, left, right]) tapOn(i).click();
      eq(BG.state().boxes[0], 1);
      eq(BG.state().turn, 1);
      eq($$(".boxes-home.side-1", stage).length, 1);
      assert(/🦚 A box! Go again/.test(words()), words());
      eq($(".boxes-score").textContent, "🐘 0 · 🦚 1");
    });
    test("Advanced has sixteen boxes; the arrow keys move from line to line; a whole game has an end", async () => {
      button("🌳 Advanced").click();
      eq($$(".boxes-tap", stage).length, 40);
      const key = (k) => document.activeElement.dispatchEvent(new KeyboardEvent("keydown", { key: k, bubbles: true, cancelable: true }));
      tapOn(0).focus();
      key("ArrowRight");
      eq(document.activeElement.dataset.i, "1");
      key("ArrowDown");
      eq(BL.place(4, Number(document.activeElement.dataset.i)), { x: 4, y: 1, flat: false });
      while (!BL.over(BG.state())) tapOn(BL.free(BG.state())[0]).click();
      assert(/wins|draw/.test(words()), words());
      eq(button("💡 Hint").disabled, true);
      tapOn(0).click();
      assert(/over/.test(words()), words());
      button("New 🔄").click();
      eq(BG.state().turn, 1);
    });
  }

  /* ---------- Pallanguzhi ---------- */

  if (GAME === "pallanguzhi") {
    const PG = window.CupsGame;
    const cup = (i) => $(`.cup[data-i="${i}"]`, stage);
    const shown = () => $$(".cup", stage).map((c) => [Number(c.dataset.i), Number($("b", c).textContent)]).sort((a, b) => a[0] - b[0]).map((x) => x[1]);
    test("two rows of cups: yours below, the far row running the other way", async () => {
      aboveBoard(".cups");
      eq($$(".cup", stage).map((c) => Number(c.dataset.i)), [9, 8, 7, 6, 5, 0, 1, 2, 3, 4]);
      eq(cup(0).getAttribute("aria-label"), "Your cup 1: 3");
      eq(cup(9).getAttribute("aria-label"), "Botty's cup 5: 3");
      eq($$(".cowries i", cup(0)).length, 3);
      noNull();
    });
    test("Botty's cups are not yours, and a hint glows", async () => {
      cup(7).click();
      assert(/Botty's cups/.test($(".bot-line").textContent), $(".bot-line").textContent);
      eq(shown(), Array(10).fill(3));
      button("💡 Hint").click();
      eq($$(".cup.glow", stage).length, 1);
    });
    test("lift a cup: the board shows what the rules say, then Botty plays", async () => {
      const mine = $(".cup.glow", stage);
      const want = window.CupsLogic.play(PG.state(), Number(mine.dataset.i)).state;
      mine.click();
      await waitFor(() => PG.state().turn === 1, "your turn to end");
      eq(PG.state().won, want.won);
      eq(shown(), want.cups);
      await waitFor(() => !PG.busy() && PG.state().turn === 0, "Botty's turn");
      eq(shown(), PG.state().cups);
      assert(/Your turn!$/.test($(".bot-line").textContent), $(".bot-line").textContent);
      eq($$(".cup.hand, .cup.gap, .cup.won", stage).length, 0, "nothing stays lit");
    });
    test("a new game in the middle of a turn stops it", async () => {
      $(".cup.can", stage).click();
      button("🌳 Advanced").click();
      await new Promise((r) => setTimeout(r, 120));
      eq(shown(), Array(14).fill(5));
      eq(PG.busy(), false);
      eq(PG.state().turn, 0);
    });
    test("two people take turns to the end, and the other one starts the next game", async () => {
      button("🌱 Beginner").click();
      button("🐘🦚").click();
      for (let k = 0; k < 200 && !PG.state().over; k++) {
        const who = PG.state().turn;
        assert($$(".cup.can", stage).every((c) => c.classList.contains(`side-${who}`)), "only your own cups are lit");
        $(".cup.can", stage).click();
        await waitFor(() => !PG.busy(), "a turn");
        eq(PG.state().turn, 1 - who);
      }
      assert(PG.state().over, "it ended");
      eq(PG.state().won[0] + PG.state().won[1], 30);
      assert(/wins, |Well shared/.test($(".bot-line").textContent), $(".bot-line").textContent);
      button("New 🔄").click();
      eq(PG.state().turn, 1);
      assert(/🦚 starts!/.test($(".bot-line").textContent), $(".bot-line").textContent);
      noNull();
    });
  }

  /* ---------- Learn chess ---------- */

  if (GAME === "learnchess") {
    const LC = window.LearnChess;
    const CL = window.ChessLogic;
    const LL = window.LearnChessLogic;
    const sq = (name) => $$(".cb", stage)[CL.sqIndex(name)];
    const says = () => $(".bot-line", stage).textContent;
    test("Botty shows a pawn and a star, above the board", async () => {
      aboveBoard(".chess");
      eq($$(".chess-lessons button", stage).length, 8);
      eq($$(".cb.star", stage).length, 1);
      assert(/Botty/.test(says()), says());
      noNull();
    });
    test("only the move Botty asks for is made; the next step follows", async () => {
      sq("e4").click();
      assert(/First tap one of your white/.test(says()), `the star first: ${says()}`);
      sq("e3").click();
      assert(sq("e4").classList.contains("dot"), "the star's square is open");
      sq("a8").click();
      assert(/can't go there/.test(says()) && sq("e3").classList.contains("sel"), `a square too far, and the pawn stays picked: ${says()}`);
      sq("e4").click();
      eq([LC.done(), $$("button", stage).some((b) => b.textContent === "Next ▶")], [true, true]);
      button("Next ▶").click();
      sq("e2").click();
      sq("e3").click();
      assert(/may go there/.test(says()), says());
      eq(LC.done(), false);
      button("💡 Show me").click();
      assert(sq("e4").classList.contains("look"), "it glows");
      sq("e4").click();
      button("Next ▶").click();
      sq("e4").click();
      sq("d5").click();
      button("Play Botty ▶").click();
      assert(/Pawn race/.test(says()), says());
    });
    test("Botty is the other player, and a move can be taken back", async () => {
      sq("d2").click();
      sq("d4").click();
      assert(LC.waiting(), "Botty thinks");
      sq("e2").click();
      eq($$(".cb.sel", stage).length, 0, "not while Botty thinks");
      await waitFor(() => !LC.waiting(), "Botty's move");
      eq(LC.state().turn, "w");
      assert(/^My pawn .* Your turn!$/.test(says()), says());
      button("↩️ Take back").click();
      eq(LC.state().board.join(""), CL.fromFEN(LL.LESSONS[0].game.fen).board.join(""));
    });
    test("losing: friendly words, and a move can still be taken back", async () => {
      button("Again 🔄").click();
      const quick = window.LearnChessLogic.outcome;
      window.LearnChessLogic.outcome = (kind, s) => (s.turn === "w" ? "b" : quick(kind, s)); // Botty wins after its first move
      sq("d2").click();
      sq("d3").click();
      await waitFor(() => LC.done(), "the end");
      window.LearnChessLogic.outcome = quick;
      assert(/Good game/.test(says()), says());
      eq(LC.won(), []);
      assert($$("button", stage).some((b) => b.textContent === "Rook ▶"), "and the way on, too");
      button("↩️ Take back").click();
      eq([LC.done(), LC.state().turn], [false, "w"]);
      sq("d2").click();
      assert(sq("d4").classList.contains("dot"), "the game goes on");
    });
    test("a piece that walks into danger is warned once", async () => {
      $$(".chess-lessons button", stage)[1].click();
      button("To the game ▶").click();
      sq("a1").click();
      sq("a6").click();
      assert(/Careful!/.test(says()), says());
      eq(LC.state().board[CL.sqIndex("a1")], "R", "still at home");
      sq("a6").click();
      eq(LC.state().board[CL.sqIndex("a6")], "R", "the second tap is a yes");
      button("Again 🔄").click();
      eq([LC.waiting(), LC.state().board[CL.sqIndex("a1")]], [false, "R"], "a new game stops Botty");
    });
    test("Botty never warns against its own hint", async () => {
      const quick = LL.careful;
      LL.careful = () => "Careful!"; // as if every move were risky
      button("💡 Hint").click();
      const to = $(".cb.look", stage);
      to.click();
      LL.careful = quick;
      assert(LC.waiting(), `the move is made at once: ${says()}`);
      button("Again 🔄").click();
    });
    test("the hints win the game: a tick, and the way to the next lesson", async () => {
      for (let k = 0; k < 40 && !LC.done(); k++) {
        button("💡 Hint").click();
        const to = $(".cb.look", stage);
        to.click();
        if (/Careful/.test(says())) to.click();
        await waitFor(() => !LC.waiting(), "Botty's move");
      }
      eq(LC.won(), ["rook"]);
      assert(/✅/.test($$(".chess-lessons button", stage)[1].textContent), "a tick");
      button("Next: Bishop ▶").click();
      eq([LC.lesson(), LC.step()], ["bishop", 0]);
    });
    test("the last lesson is the whole game, with all the pieces", async () => {
      $$(".chess-lessons button", stage)[7].click();
      eq($$(".cb.pw, .cb.pb", stage).length, 32);
      button("Next ▶").click();
      sq("e1").click();
      sq("g1").click();
      eq(["K", "R"], [LC.state().board[CL.sqIndex("g1")], LC.state().board[CL.sqIndex("f1")]], "castled");
    });
  }

  /* ---------- Chess ---------- */

  if (GAME === "chess") {
    const CG = window.ChessGame;
    const CL = window.ChessLogic;
    const sq = (i) => $$(".cb", stage)[i];
    test("how to play is above the board", async () => aboveBoard(".chess"));
    test("a tap that does nothing gets an answer, and the piece stays picked", async () => {
      button("🤖 Play Botty · Advanced").click();
      const says = () => $(".bot-line", stage).textContent;
      sq(36).click();
      assert(/First tap one of your white/.test(says()), says());
      sq(8).click();
      assert(/isn't yours/.test(says()), says());
      sq(52).click();
      sq(20).click();
      assert(/can't go there/.test(says()) && sq(52).classList.contains("sel"), says());
      button("♞ Meet the pieces · Beginner").click();
    });
    // Shortest path for a lone piece from `from` to `to` (moves on an empty board).
    function route(kind, from, to) {
      const prev = new Map([[from, -1]]);
      let frontier = [from];
      while (frontier.length && !prev.has(to)) {
        const next = [];
        for (const at of frontier) {
          const board = Array(64).fill("");
          board[at] = kind;
          for (const m of CL.pieceMoves({ board, turn: "w", castle: null, ep: -1, half: 0, full: 1 }, at)) {
            if (!prev.has(m.to)) {
              prev.set(m.to, at);
              next.push(m.to);
            }
          }
        }
        frontier = next;
      }
      const path = [];
      for (let at = to; at !== from; at = prev.get(at)) path.unshift(at);
      return path;
    }
    test("an 8x8 board; meet the pieces starts with a rook and three stars", async () => {
      eq($$(".cb", stage).length, 64);
      eq(CG.mode(), "meet");
      eq(CG.stars().length, 3);
      eq($$(".cb.star", stage).length, 3);
      assert($$(".cb.dot", stage).length >= 7, "the rook's moves are shown");
      assert(/slides in straight lines/.test($(".bot-line").textContent), $(".bot-line").textContent);
      noNull();
    });
    test("collecting every star with the knight", async () => {
      button("♞ Knight").click();
      for (let k = 0; k < 3 && CG.stars().length; k++) {
        const at = CG.state().board.indexOf("N");
        for (const to of route("N", at, CG.stars()[0])) sq(to).click();
      }
      eq(CG.stars().length, 0);
      assert(/All the stars in \d+ moves/.test($(".bot-line").textContent), $(".bot-line").textContent);
    });
    test("a piece can be dragged; a shaky tap is still a tap, and a wrong square leaves it where it was", async () => {
      button("♜ Rook").click();
      $(".chess").scrollIntoView({ block: "center", behavior: "instant" });
      const at = (i) => { const r = sq(i).getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; };
      const finger = (type, i, [x, y]) => sq(i).dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, pointerId: 3, pointerType: "touch", clientX: x, clientY: y }));
      const click = (i) => sq(i).dispatchEvent(new MouseEvent("click", { bubbles: true, detail: 1 }));
      const rook = () => CG.state().board.indexOf("R");
      const drag = (from, to) => { finger("pointerdown", from, at(from)); finger("pointermove", from, at(to)); finger("pointerup", from, at(to)); click(from); };
      const from = rook();
      const to = CL.legalMoves(CG.state()).find((m) => m.from === from && !CG.stars().includes(m.to)).to;
      eq([getComputedStyle(sq(from)).touchAction, getComputedStyle(sq(to)).touchAction], ["none", "manipulation"], "only a piece holds the page still");
      finger("pointerdown", from, at(from));
      finger("pointermove", from, at(from).map((v) => v + 3));
      eq($$(".ghost-piece").length, 0, "a finger that shakes");
      finger("pointermove", from, at(to));
      eq([$$(".ghost-piece").length, $$(".cb.lifted").length], [1, 1], "the piece is in the hand");
      finger("pointerup", from, at(to));
      click(from); // some browsers send one: it must not bring the rook back
      eq([rook(), $$(".ghost-piece").length, $$(".cb.lifted").length], [to, 0, 0]);
      const no = [...Array(64).keys()].find((i) => i !== to && !CL.legalMoves(CG.state()).some((m) => m.to === i));
      drag(to, no);
      eq(rook(), to, "a rook doesn't go there");
      finger("pointerdown", to, at(to));
      finger("pointermove", to, [-50, -50]);
      finger("pointerup", to, [-50, -50]);
      eq([rook(), $$(".ghost-piece").length], [to, 0], "let go beside the board");
      finger("pointerdown", from, at(from)); // a plain tap on another square
      finger("pointerup", from, at(from));
      click(from);
      eq(rook(), from);
    });
    test("mate in one: a wrong move is undone, the right one is checkmate", async () => {
      button("🧩 Mate in one · Intermediate").click();
      eq(CG.puzzle(), 0);
      const s = CG.state();
      const wrong = CL.legalMoves(s).find((m) => CL.status(CL.makeMove(s, m)) !== "checkmate");
      sq(wrong.from).click();
      sq(wrong.to).click();
      assert(/not checkmate|Not checkmate/.test($(".bot-line").textContent), $(".bot-line").textContent);
      await waitFor(() => !CG.busy(), "the board to reset");
      eq(CG.state().board, s.board, "back to the puzzle");
      button("💡 Hint").click();
      eq($$(".cb.look", stage).length, 1);
      const [high, wide] = [$$(".cb", stage).reduce((sum, b, i) => sum + (i % 8 ? 0 : b.offsetHeight), 0), $(".chess", stage)];
      assert(Math.abs(high - wide.clientHeight) <= 8, `no gap in the board: the squares are ${high} high, the board ${wide.clientHeight}`);
      assert(getComputedStyle($(".cb.look", stage)).margin === "0px" && getComputedStyle($(".cb.look", stage)).boxShadow !== "none", "it glows in its place");
      const m = CL.matingMoves(CG.state())[0];
      sq(m.from).click();
      sq(m.to).click();
      assert(/Checkmate!/.test($(".bot-line").textContent), $(".bot-line").textContent);
      eq(CG.solved(), 1);
      button("💡 Hint").click();
      assert(/solved/.test($(".bot-line").textContent), `a hint after checkmate has an answer, too: ${$(".bot-line").textContent}`);
      button("Next puzzle").click();
      eq(CG.puzzle(), 1);
    });
    test("play Botty: a square the king can't spare says why, and the piece stays picked", async () => {
      button("🤖 Play Botty · Advanced").click();
      const s = CG.state();
      const before = s.board.slice();
      const at = (name) => CL.sqIndex(name);
      // a rook on e2 between the king on e1 and a black rook on e8
      s.board.fill("");
      for (const [name, p] of [["e1", "K"], ["e2", "R"], ["e8", "r"], ["a8", "k"]]) s.board[at(name)] = p;
      sq(at("e2")).click();
      sq(at("c2")).click();
      assert(/guarding your king/.test($(".bot-line").textContent), $(".bot-line").textContent);
      assert($$(".cb.dot", stage).length > 0, "still picked, with its dots");
      s.board.splice(0, 64, ...before);
    });
    test("play Botty: you move, Botty answers, take back undoes it", async () => {
      button("🤖 Play Botty · Advanced").click();
      const start = CG.state().board.slice();
      sq(CL.sqIndex("e2")).click();
      eq($$(".cb.dot", stage).length, 2, "the e2 pawn has two moves");
      sq(CL.sqIndex("e4")).click();
      await waitFor(() => !CG.busy() && CG.state().turn === "w", "Botty's reply");
      assert(/^Botty: /.test($(".bot-line").textContent), $(".bot-line").textContent);
      eq(CG.state().board.filter(Boolean).length, 32);
      button("↩️ Take back").click();
      eq(CG.state().board, start);
      noNull();
    });
    const chessSays = () => $(".bot-line", stage).textContent;
    const step = (from, to) => { sq(CL.sqIndex(from)).click(); sq(CL.sqIndex(to)).click(); };
    test("a hint in the whole game: first only the piece, then where it would go", async () => {
      button("New game 🔄").click();
      button("💡 Hint").click();
      eq([$$(".cb.look", stage).length, $$(".cb.sel", stage).length], [1, 0]);
      assert(/^💡 I'd move the glowing (pawn|knight)\. Where to\?/.test(chessSays()), chessSays());
      const glows = $(".cb.look", stage).dataset.i;
      button("💡 Hint").click();
      eq([$(".cb.look", stage).dataset.i, $(".cb.sel", stage).dataset.i], [glows, glows], "the same piece, and now it's picked, too");
      assert(/→ [a-h][1-8]/.test(chessSays()), chessSays());
    });
    test("two of us: White and Black in turn, and Botty keeps out of it", async () => {
      button("👫 Two of us").click();
      assert(/White's turn/.test(chessSays()), chessSays());
      sq(CL.sqIndex("e7")).click();
      assert(/You play the white ones/.test(chessSays()), chessSays());
      step("f2", "f3");
      eq([CG.state().turn, CG.busy()], ["b", false]);
      assert(/Black's turn/.test(chessSays()), chessSays());
      sq(CL.sqIndex("a2")).click();
      assert(/You play the black ones/.test(chessSays()), chessSays());
      button("💡 Hint").click();
      eq(CL.colourOf(CG.state().board[$(".cb.look", stage).dataset.i]), "b", "a hint for the one whose turn it is");
      step("e7", "e5");
      eq($$(".cb.look", stage).length, 0);
      button("↩️ Take back").click();
      eq(CG.state().turn, "b", "one move back, not two");
      step("e7", "e5");
      step("g2", "g4");
      step("d8", "h4");
      assert(/Checkmate! 🎉 Black wins/.test(chessSays()), chessSays());
      button("🤖 Clever").click();
      assert(/You're White/.test(chessSays()), chessSays());
    });
  }

  /* ---------- Puzzle of the day (Sudoku, Snail trail, Paati's quilt) ---------- */

  if (["sudoku", "trail", "quilt"].includes(GAME)) {
    const hook = { sudoku: () => window.SudokuGame.game(), trail: () => window.TrailGame.puzzle(), quilt: () => window.QuiltGame.puzzle() }[GAME];
    const key = () => JSON.stringify(GAME === "sudoku" ? hook().puzzle : GAME === "trail" ? hook().marks : hook().clues);
    test("📅 Today's puzzle is the same every time today, and not just another random one", async () => {
      button("📅 Today's puzzle").click();
      const first = key();
      const said = $(".bot-line").textContent;
      const rule = { sudoku: /Tap a square, then a number/, trail: /Slide from 1 through every square/, quilt: /Tap two corners/ }[GAME];
      assert(said.startsWith(window.GamesUI.DAILY) && rule.test(said) && said.length <= 110, "says that it's today's, and still how to play: " + said);
      const solve = () => {
        for (let i = 0; i < 81 && !button("💡 Hint").disabled; i++) button("💡 Hint").click();
        return $(".bot-line").textContent;
      };
      assert(solve().endsWith(window.GamesUI.DAILY_DONE), $(".bot-line").textContent);
      button("New puzzle 🔄").click();
      assert(rule.test($(".bot-line").textContent) && !/📅/.test($(".bot-line").textContent), $(".bot-line").textContent);
      assert(!/📅/.test(solve()) && /⭐/.test($(".bot-line").textContent), "any other puzzle says nothing about today");
      button("New puzzle 🔄").click();
      assert(key() !== first, "a normal new puzzle is different");
      button("📅 Today's puzzle").click();
      eq(key(), first, "the same daily puzzle again");
      const d = window.GamesUI.today();
      assert(d > 20260000 && d < 21000000, `date key ${d}`);
      noNull();
    });
  }

  /* ---------- A little party on every win (every game) ---------- */

  const WINS_IN_TESTS = { maze: 1, memory: 1, sudoku: 1, trail: 1, quilt: 1, chess: 2, learnchess: 1 };
  test("winning: the games above celebrated each win they reached", async () => {
    const c = window.GamesUI.celebrations();
    assert(c.parties >= (WINS_IN_TESTS[GAME] || 0), `${GAME}: ${c.parties} parties`);
  });

  test("the party: balloons, confetti and a prize sticker, gone by itself, never in the way", async () => {
    const before = window.GamesUI.celebrations().stickers.length;
    const sticker = window.GamesUI.celebrate();
    const box = $(".celebrate");
    assert(box, "party shown");
    eq(getComputedStyle(box).pointerEvents, "none", "taps go straight through");
    assert($$(".balloon", box).length > 0 && $$(".confetti", box).length > 0, "balloons and confetti");
    assert($(".prize", box).textContent.includes(sticker), $(".prize", box).textContent);
    eq($(".prize", box).getAttribute("role"), "status");
    eq(window.GamesUI.celebrations().stickers.length, before + 1);
    window.GamesUI.celebrate({ small: true });
    eq($$(".celebrate").length, 1, "one party at a time");
    eq($$(".celebrate .prize").length, 0, "small wins: confetti only");
    await waitFor(() => !$(".celebrate"), "the party to clear away", 10000);
    noNull();
  });

  /* ---------- Keyboard (every game) ---------- */

  if (["sudoku", "chess", "learnchess", "words", "trail", "quilt", "memory", "rangoli"].includes(GAME)) {
    test("KEYBOARD: the board is one stop for Tab, and the arrow keys reach every square", async () => {
      const search = GAME === "words" && $$("button", stage).find((b) => /Word search/.test(b.textContent));
      if (search) search.click();
      await sleep(50);
      const board = $("[data-keys]", stage);
      const squares = $$("button", board);
      const open = squares.filter((b) => !b.disabled);
      const stops = () => squares.filter((b) => b.tabIndex === 0);
      const press = (key) => document.activeElement.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true }));
      if (!open.length) return; // memory: every pair found
      eq(stops().length, 1, "one stop for Tab");
      assert(squares.every((b) => /\d/.test(b.getAttribute("aria-label"))), "every square says where it is");
      open[0].focus();
      const seen = new Set([document.activeElement]);
      for (let i = 1; i < open.length; i++) {
        press("ArrowRight");
        seen.add(document.activeElement);
      }
      eq(seen.size, open.length, "→ goes through them all");
      eq(stops().length, 1, "still one stop");
      assert(stops()[0] === document.activeElement, "Tab comes back to where you were");
      press("ArrowRight");
      assert(document.activeElement === open[open.length - 1], "and stops at the last");
      const left = (b) => Math.round(b.getBoundingClientRect().left);
      const from = document.activeElement;
      press("ArrowUp");
      const up = document.activeElement;
      assert(up === from || (left(up) === left(from) && up.offsetTop < from.offsetTop), "↑ is straight up");
      press("ArrowDown");
      assert(document.activeElement === from, "↓ comes back");
      from.blur();
    });
  }

  // b.click() is what a key press on a button does: a click with no `detail`.
  test("KEYBOARD: pressing buttons never throws you back to the top of the page", async () => {
    const usable = () => $$("button", stage).filter((b) => !b.disabled && b.getClientRects().length && !b.closest(".play-cover"));
    const pressed = new Set();
    let checked = 0;
    for (let i = 0; i < 10; i++) {
      const b = usable().find((x) => !pressed.has(x.textContent) && !/Print/.test(x.textContent));
      if (!b) break;
      pressed.add(b.textContent);
      b.focus();
      if (document.activeElement !== b) continue;
      b.click();
      if (!usable().length) await waitFor(() => usable().length, "something to press");
      await waitFor(() => usable().includes(document.activeElement), `the focus after "${b.textContent}"`, 6000);
      checked++;
    }
    assert(checked || !usable().length, "nothing was checked");
    document.activeElement.blur();
  });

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
