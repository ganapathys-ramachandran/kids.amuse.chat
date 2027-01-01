// In-browser tests for the quiz lessons (Maths, Science, languages): the same checks on each lesson's real
// page. Run by tests/test_browser.py, which adds this file, the privacy spy and a counter recorder.
(function () {
  "use strict";
  const F = window.IdlyFlow;
  const tests = [];
  const test = (name, fn) => tests.push({ name, fn });
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const $$ = (s, root = document) => [...root.querySelectorAll(s)];
  const assert = (c, msg) => {
    if (!c) throw new Error(msg || "assertion failed");
  };
  const chips = () => $$("#replies .chip");
  async function waitChips() {
    const end = Date.now() + 60000;
    while (!chips().length) {
      if (Date.now() > end) throw new Error("no reply buttons");
      await sleep(25);
    }
  }
  async function tap(to, from) {
    const label = F.FLOW[from].replies.find((r) => r.to === to).label;
    const chip = chips().find((c) => c.textContent === label);
    assert(chip, `${from}: no button "${label}"`);
    chip.click();
    await waitChips();
  }
  function path(target) {
    const before = { [F.START]: null };
    const queue = [F.START];
    while (queue.length) {
      const id = queue.shift();
      for (const r of F.FLOW[id].replies) if (!(r.to in before)) before[r.to] = id, queue.push(r.to);
    }
    const out = [target];
    while (before[out[0]]) out.unshift(before[out[0]]);
    return out;
  }
  async function go(target) {
    window.IdlyChat.startOver();
    await waitChips();
    const steps = path(target);
    for (let i = 1; i < steps.length; i++) await tap(steps[i], steps[i - 1]);
  }
  const sent = () => window.__countSent.map((u) => u.split("?p=")[1]);

  test("starts, and every scene can be shown without an error", async () => {
    for (const id of Object.keys(F.FLOW)) {
      await go(id);
      assert($$("#log .msg.bot").length >= F.FLOW[id].say.length, `${id} shows its messages`);
    }
    assert(!/\bnull\b|\bundefined\b|\*\*/.test(document.getElementById("log").textContent), "stray text");
  });

  test("a keyboard keeps its place: after an answer the first new reply has the focus", async () => {
    window.IdlyChat.startOver();
    await waitChips();
    const first = () => document.querySelector("#replies button");
    const b = first();
    b.focus();
    b.click();
    await waitChips();
    assert(first() !== b && document.activeElement === first(), `the focus is on ${document.activeElement.outerHTML.slice(0, 60)}`);
  });

  test("a keyboard keeps its place inside every card", () => window.keepsItsPlace([...new Set(Object.values(F.FLOW).flatMap((n) => n.say.map((s) => s.widget).filter(Boolean)))]));

  test("a long answer is read from its start, and More goes to the rest of it", async () => {
    const header = document.querySelector(".site-header");
    const more = document.querySelector(".more");
    const below = () => document.getElementById("log").getBoundingClientRect().bottom - document.querySelector(".replies-bar").getBoundingClientRect().top;
    // On a tall window nothing is long, so this one is made longer than any screen.
    const scene = F.FLOW[F.START];
    const say = scene.say;
    // Smooth scrolling never moves under the test's fast-forwarded clock, so these jump there.
    const { scrollTo, scrollBy } = window;
    window.scrollTo = (o) => scrollTo.call(window, { top: o.top, behavior: "instant" });
    window.scrollBy = (o) => scrollBy.call(window, { top: o.top, behavior: "instant" });
    try {
      scene.say = Array.from({ length: 40 }, (_, i) => `Line ${i + 1}`);
      window.IdlyChat.startOver();
      await waitChips();
      await sleep(2000);
      const first = $$("#log .msg.bot")[0].getBoundingClientRect().top;
      assert(first >= header.getBoundingClientRect().bottom - 1, `the first line is hidden: ${first}`);
      assert(!more.hidden && below() > 24, "there is more, and it says so");
      for (let i = 0; i < 30 && !more.hidden; i++) {
        more.click();
        await sleep(2000);
      }
      assert(more.hidden && below() < 24, `More ends at the end: ${below()}`);
    } finally {
      scene.say = say;
      Object.assign(window, { scrollTo, scrollBy });
    }
    window.IdlyChat.startOver();
    await waitChips();
  });

  for (const ch of F.CHAPTERS) {
    test(`chapter ${ch.n}: a wrong tap is gentle, the game can be won, and winning is counted once`, async () => {
      const scene = ch.solved[0].replace(":solved", "");
      await go(scene);
      const card = $$("#log .widget").pop();
      const line = card.querySelector(".bot-line");
      const solved = `${F.COUNT_BASE}/level${ch.n}/solved`;
      const firstSteps = String(card.steps);
      const buttons = () => $$(".quiz-choices button", card);
      assert(!sent().includes(solved), "not won yet");
      if (card.steps) {
        const b = (text) => buttons().find((x) => x.textContent === text);
        b(card.steps[2]).click();
        assert(/Not yet/.test(line.textContent), line.textContent);
        assert(!card.querySelector(".glow"), "one miss: try again");
        b(card.steps[2]).click();
        assert(card.querySelectorAll(".glow").length === 1 && b(card.steps[0]).matches(".glow"), "two misses: the right one glows");
        assert(/glowing/.test(line.textContent), line.textContent);
        const [first, title] = [card.steps, card.querySelector("h3").textContent];
        for (const s of first) b(s).click();
        const again = card.querySelector(".btn.small");
        if (again.textContent !== "🔀 Play again") {
          again.click();
          assert(card.steps.join() !== first.join() && card.querySelector("h3").textContent !== title && again.hidden, "another one to put in order");
          for (const s of card.steps) b(s).click();
        }
      } else {
        const total = Number(card.querySelector(".quiz-count").textContent.split(" of ")[1]);
        for (let i = 0; i < total; i++) {
          const wrong = (card.round.answer + 1) % card.round.options.length;
          buttons()[wrong].click();
          assert(line.textContent.includes(`Not quite. ${card.round.tips[wrong]}`) && card.round.tips[wrong] && buttons()[wrong].disabled, line.textContent);
          assert(card.querySelector(".btn.small").hidden, "no Next until it's right");
          const { scrollIntoView } = Element.prototype; // smooth scrolling never moves under the fast-forwarded clock
          Element.prototype.scrollIntoView = function (o) { scrollIntoView.call(this, { ...o, behavior: "instant" }); };
          try { buttons()[card.round.answer].click(); } finally { Element.prototype.scrollIntoView = scrollIntoView; }
          assert(/^Yes! ✅/.test(line.textContent), line.textContent);
          const next = card.querySelector(".btn.small").getBoundingClientRect();
          assert(next.bottom <= document.getElementById("replies").parentElement.getBoundingClientRect().top + 1, "Next is not behind the replies");
          if (i < total - 1) {
            assert(!sent().includes(solved), "not won until the last one");
            card.querySelector(".btn.small").click();
          }
        }
      }
      assert(sent().filter((p) => p === solved).length === 1, "the win is counted");
      const again = card.querySelector(":scope > .btn.small");
      assert(!again.hidden && again.textContent === "🔀 Play again");
      again.click();
      assert(buttons().length > 1 && buttons().every((b) => !b.disabled), "a fresh game");
      assert(String(card.steps) === firstSteps, "and round to the first steps again");
    });
  }

  if (F.FLOW.c1write) {
    test("tracing: draw on a letter, rub it out, move on and back", async () => {
      await go("c1write");
      const card = $$("#log .trace").pop();
      const pad = card.querySelector(".trace-pad");
      const lines = () => $$(".trace-ink polyline", card);
      const button = (text) => $$("button", card).find((b) => b.textContent.includes(text));
      const first = card.querySelector(".trace-guide").textContent;
      const box = pad.getBoundingClientRect();
      const at = (type, x, y) => pad.dispatchEvent(new PointerEvent(type, { isPrimary: true, bubbles: true, clientX: box.left + box.width * x, clientY: box.top + box.height * y }));
      at("pointermove", 0.1, 0.1);
      assert(lines().length === 0, "no line until the finger is down");
      at("pointerdown", 0.25, 0.5);
      at("pointermove", 0.5, 0.5);
      at("pointerup", 0.5, 0.5);
      at("pointermove", 0.9, 0.9);
      assert(lines().length === 1 && lines()[0].getAttribute("points") === "75.0,100.0 75.0,100.0 150.0,100.0", lines()[0].getAttribute("points"));
      button("Rub out").click();
      assert(lines().length === 0, "rubbed out");
      at("pointerdown", 0.5, 0.5);
      button("Next").click();
      assert(lines().length === 0 && card.querySelector(".trace-guide").textContent !== first, "a new letter on a clean page");
      button("Back").click();
      assert(card.querySelector(".trace-guide").textContent === first && button("Back").disabled, "back to the first");
      const touch = (type, pointerId, x, y) => pad.dispatchEvent(new PointerEvent(type, { isPrimary: pointerId === 1, pointerId, bubbles: true, clientX: box.left + box.width * x, clientY: box.top + box.height * y }));
      touch("pointerdown", 1, 0.9, 0.9); // a resting palm
      touch("pointerdown", 2, 0.25, 0.5);
      touch("pointerup", 1, 0.9, 0.9);
      touch("pointermove", 2, 0.5, 0.5);
      touch("pointerup", 2, 0.5, 0.5);
      assert(lines().length === 2 && lines()[1].getAttribute("points") === "75.0,100.0 75.0,100.0 150.0,100.0", "the finger draws while a palm rests");
      button("Rub out").click();
      const total = Number(card.querySelector(".quiz-count").textContent.split(" of ")[1]);
      for (let i = 1; i < total; i++) button("Next").click();
      button("Start again").click();
      assert(card.querySelector(".trace-guide").textContent === first, "round again");
    });
    test("the Magic pencil is linked, on this lesson's own alphabet", async () => {
      const key = { tamil: "ta", hindi: "hi", sanskrit: "sa", spanish: "es", german: "de", french: "fr", mandarin: "zh" }[F.COUNT_BASE.split("/").pop()];
      for (const scene of ["pencil", "c1write", "c2write"]) {
        await go(scene);
        const link = $$("#log .pencil-link a").pop();
        assert(link && link.getAttribute("href") === `../../games/trace/#${key}`, `${scene}: ${link}`);
      }
      for (const [scene, to] of [["c4game", "words/hello"], ["c5game", "words/numbers"], ["c6game", "words/animals"], ["c9game", "lines/talk"], ["c14game", "lines/story"], ["c15game", "words/poem"], ...(F.CHAPTERS.length > 15 ? [["c16game", "words/body"]] : [])]) {
        await go(scene);
        const link = $$("#log .widget").pop().querySelector(".pencil-link a");
        assert(link && link.getAttribute("href") === `../../games/trace/#${key}-${to}`, `${scene}: ${link}`);
      }
    });
  }

  if (F.COUNT_BASE.endsWith("/maths")) test("🔐 the lunch box: turn the rings, the clues save work, six ways at most", async () => {
    await go("c18d");
    const card = $$("#log .widget").pop();
    const line = card.querySelector(".bot-line");
    const pull = card.querySelector(".btn.small");
    const turn = (want) => $$(".lock-ring", card).forEach((b, i) => {
      for (let n = 0; n < 4 && b.textContent !== want[i]; n++) b.click();
      assert(b.textContent === want[i], `ring ${i + 1} shows ${b.textContent}`);
    });
    const pullAt = (want) => (turn([...want.split(" ")]), pull.click(), line.textContent);
    assert(/all three are different/.test(pullAt("🥭 🥭 🥥")), line.textContent);
    assert(/begins with 🥭/.test(pullAt("🥥 🥭 🍋")), line.textContent);
    assert(!card.querySelector(".lock-tried").textContent, "a try that no clue allows isn't one of the six");
    assert(/5 left/.test(pullAt("🥭 🥥 🌶️")), line.textContent);
    assert(/tried that one/.test(pullAt("🥭 🥥 🌶️")), line.textContent);
    for (const way of ["🥭 🥥 🍋", "🥭 🌶️ 🥥", "🥭 🌶️ 🍋", "🥭 🍋 🥥"]) pullAt(way);
    assert(/only one way left/.test(line.textContent), line.textContent);
    assert(/try number 6/.test(pullAt("🥭 🍋 🌶️")) && card.classList.contains("won"), line.textContent);
    $$(".lock-ring", card)[0].click();
    assert(/open already/.test(line.textContent), line.textContent);
    pull.click();
    assert(!card.classList.contains("won") && !card.querySelector(".lock-tried").textContent && /Six ways again/.test(line.textContent), "a new box");
  });

  if (F.COUNT_BASE.endsWith("/maths")) test("counting in rows and in fives leads to Join the dots", async () => {
    for (const [scene, words] of [["c1game", "2 4 6"], ["c9game", "5 10 15"]]) {
      await go(scene);
      const card = $$("#log .widget").pop();
      const link = card.querySelector(".pencil-link a");
      assert(link && link.getAttribute("href") === "../../art/dots/" && link.textContent.endsWith(words), `${scene}: ${link}`);
      const total = Number(card.querySelector(".quiz-count").textContent.split(" of ")[1]);
      for (let i = 0; i < total; i++) {
        assert(!link.getClientRects().length, "nobody is called away in the middle of a game");
        $$(".quiz-choices button", card)[card.round.answer].click();
        if (i < total - 1) card.querySelector(".btn.small").click();
      }
      assert(link.getClientRects().length, "there when the game is won");
    }
  });

  test("🎲 the mixed bag: questions from its own chapters, each one says which, new ones every time", async () => {
    const hintOf = (n) => {
      const scene = F.CHAPTERS.find((ch) => ch.n === n).solved[0].split(":")[0];
      return window.IdlyGames[F.FLOW[scene].say.find((i) => i && i.widget).widget].hint;
    };
    for (const [scene, newest, last] of [["mixE", 1, 9], ["mixM", 10, 12], ["mixH", 13, 99]]) {
      const { make } = window.IdlyGames[F.FLOW[scene].say.find((i) => i && i.widget).widget];
      const seen = new Set();
      const bags = new Set();
      const lends = F.CHAPTERS.map((ch) => ch.n).filter((n) => n <= last && hintOf(n));
      for (let i = 0; i < 60; i++) {
        const bag = make(Math.random);
        assert(bag.length === 8, `${scene}: ${bag.length} questions`);
        for (const r of bag) {
          assert(r.chapter <= last && r.hint === `Chapter ${r.chapter}: ${hintOf(r.chapter)}`, `${scene}: ${r.hint}`);
          assert(r.options.length > 1 && r.options[r.answer] && r.why, `${scene}: ${r.ask}`);
          seen.add(r.chapter);
        }
        for (const n of lends.filter((k) => k >= newest).slice(0, 8)) if (newest > 1) assert(bag.some((r) => r.chapter === n), `${scene}: chapter ${n} is always in`);
        assert(new Set(bag.map((r) => r.chapter)).size === Math.min(8, lends.length), `${scene}: as many chapters as fit`);
        bags.add(JSON.stringify(bag));
      }
      assert(seen.size === lends.length, `${scene}: every chapter turns up: ${[...seen]}`);
      assert(bags.size > 50, `${scene}: only ${bags.size} different bags`);
    }
    await go("mixE");
    const card = $$("#log .widget").pop();
    const hint = () => card.querySelector(".hint").textContent;
    for (let i = 1; i <= 8; i++) {
      assert(hint() === `${i} of 8 · ${card.round.hint}`, hint());
      $$(".quiz-choices button", card)[card.round.answer].click();
      if (i < 8) card.querySelector(".btn.small").click();
    }
    assert(/You remembered so much/.test(card.querySelector(".bot-line").textContent), "a cheer at the end");
  });

  if (window.IdlySay) test("🔊 a taught word is said when you tap it, and so is every answer in the language; without a voice it is only a bold word", async () => {
    const said = window.__said;
    const able = /^(tamil|hindi)$/.test(F.LESSON);
    let words = 0;
    for (const id of F.CHAPTER_INFO[3].scenes.slice(0, 4)) {
      await go(id);
      for (const b of $$("#log .say-it")) {
        words++;
        assert(b.disabled === !(able || (F.LESSON === "sanskrit" && b.textContent.length < 3)), `${b.textContent}: ${b.disabled}`);
        if (b.disabled) continue;
        said.length = 0;
        b.click();
        assert(said.join() === b.textContent && !b.translate, `${b.textContent}: ${said}`);
      }
    }
    assert(words > 3, `${words} words to tap`);
    if (F.LESSON === "tamil") {
      await go("c1a");
      assert($$("#log .say-it").map((b) => b.textContent).join().includes("அ,அம்மா,ஆ,ஆடு"), "the letter, and its example word");
    }
    for (const { widget } of Object.values(F.FLOW).flatMap((n) => n.say.filter((i) => i && i.widget))) {
      const card = window.IdlyGames[widget]({ rand: () => 0.3 });
      if (!card.round) continue;
      const { round } = card;
      const hear = card.querySelector(".say-button");
      if (hear) assert(hear.hidden || able || F.LESSON === "sanskrit", "no button without a voice");
      if (!able) continue;
      said.length = 0;
      $$(".quiz-choices button", card)[round.answer].click();
      const what = round.optionLang ? round.options[round.answer] : round.word && round.word.text;
      assert(said.join() === (what || ""), `${widget}: ${said} is not ${what}`);
    }
  });

  test("PRIVACY: nothing stored or sent but the fixed chapter counts", async () => {
    assert(window.__spy.calls.length === 0, JSON.stringify(window.__spy.calls.slice(0, 3)));
    assert(window.__spy.errors.length === 0, JSON.stringify(window.__spy.errors.slice(0, 3)));
    const paths = sent();
    assert(new Set(paths).size === paths.length, "each path once");
    for (const p of paths) assert(new RegExp(`^${F.COUNT_BASE}/level[1-9][0-9]?(/(done|solved))?$`).test(p), p);
    assert(paths.length === F.CHAPTERS.length * 3, `opened, finished and solved for each chapter: ${paths}`);
  });

  (async () => {
    const out = document.getElementById("results");
    const results = [];
    for (const t of tests) {
      try {
        await t.fn();
        results.push({ name: `${F.LESSON}: ${t.name}`, ok: true });
      } catch (e) {
        results.push({ name: `${F.LESSON}: ${t.name}`, ok: false, error: String((e && e.message) || e) });
      }
    }
    out.textContent = JSON.stringify(results, null, 1);
    out.dataset.status = results.every((r) => r.ok) ? "pass" : "fail";
  })();
})();
