// In-browser tests for the Coding lesson. Run by tests/test_browser.py in headless Chrome
// (timers are fast-forwarded), or open tests/browser/coding.html in any browser to watch.
(function () {
  "use strict";
  const { FLOW, START, CHARACTERS, DEFAULT_WHO, LAST_LEVEL, STORY } = window.IdlyFlow;
  const L = window.CodingLogic;
  const S = window.IdlyStory;
  const chat = window.IdlyChat;
  // Tests play fixed stories with every secret switched on; STORIES[0] unless a test picks another.
  const STORIES = S.allStories(STORY);
  let story = STORIES[0];
  const fill = (t) => S.fill(t, story.vars);
  const speakerOf = (item, node) => fill((typeof item === "object" && item.who) || node.who || DEFAULT_WHO);

  const tests = [];
  const test = (name, fn) => tests.push({ name, fn });
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  function assert(cond, msg) {
    if (!cond) throw new Error(msg || "assertion failed");
  }
  function eq(a, b, msg) {
    if (a instanceof Node || b instanceof Node) { // as text, every element is "{}"
      if (a !== b) throw new Error(`${msg || "not the same element"}: got ${a && a.outerHTML || a}, want ${b && b.outerHTML || b}`);
      return;
    }
    const [x, y] = [JSON.stringify(a), JSON.stringify(b)];
    if (x !== y) throw new Error(`${msg || "not equal"}: got ${x}, want ${y}`);
  }
  async function waitFor(fn, what, timeout = 20000) {
    const end = Date.now() + timeout;
    while (Date.now() < end) {
      if (fn()) return;
      await sleep(25);
    }
    throw new Error("timed out waiting for " + what);
  }

  const $ = (s, root = document) => root.querySelector(s);
  const $$ = (s, root = document) => [...root.querySelectorAll(s)];
  const chips = () => $$("#replies .chip");
  const labels = () => chips().map((b) => b.textContent);
  const waitChips = () => waitFor(() => chips().length > 0, "reply chips");
  const plain = (s) => s.replace(/\*\*([^*]+)\*\*/g, "$1").replace(/\*([^*]+)\*/g, "$1");

  async function tap(label) {
    const b = chips().find((c) => c.textContent === label);
    assert(b, `no reply "${label}" (have ${labels().join(", ")})`);
    b.click();
    await waitChips();
  }
  async function fresh(which) {
    story = which || STORIES[0];
    chat.startOver(story);
    await waitChips();
  }
  function pathTo(target) {
    const prev = new Map([[START, null]]);
    const queue = [START];
    while (queue.length) {
      const id = queue.shift();
      if (id === target) break;
      for (const r of FLOW[id].replies) if (!prev.has(r.to)) prev.set(r.to, { from: id, label: r.label }), queue.push(r.to);
    }
    const path = [];
    for (let id = target; prev.get(id); id = prev.get(id).from) path.unshift(prev.get(id).label);
    return path;
  }
  async function goTo(id, which) {
    await fresh(which);
    for (const label of pathTo(id)) await tap(fill(label));
  }
  function latestBotMessages() {
    const all = $$("#log .msg");
    const lastMe = all.map((m) => m.classList.contains("me")).lastIndexOf(true);
    return all.slice(lastMe + 1).filter((m) => m.classList.contains("bot"));
  }
  const lastWidget = () => $$("#log .widget").pop();
  const button = (w, text) => $$("button", w).find((b) => b.textContent === text || b.getAttribute("aria-label") === text);
  const click = (w, text) => {
    const b = button(w, text);
    assert(b, `no button "${text}"`);
    assert(!b.disabled, `button "${text}" is disabled`);
    b.click();
  };

  /* ---------- Conversation ---------- */

  test("Dosai starts the story and offers the start replies", async () => {
    await fresh();
    eq($$("#log .msg.bot").length, FLOW[START].say.length, "greeting messages");
    eq($("#log .msg.bot").dataset.who, "dosa", "Dosai speaks first");
    eq(labels(), FLOW[START].replies.map((r) => r.label));
  });

  test("a keyboard keeps its place inside every card", () => window.keepsItsPlace(Object.keys(window.IdlyGames).filter((n) => n !== "el")));

  test("every node shows exactly its messages (story details filled in), widgets and replies", async () => {
    for (const id of Object.keys(FLOW)) {
      await goTo(id);
      const node = FLOW[id];
      const shown = latestBotMessages();
      eq(shown.length, node.say.length, `${id}: message count`);
      node.say.forEach((item, i) => {
        const who = speakerOf(item, node);
        eq(shown[i].dataset.who, who, `${id}[${i}] speaker`);
        eq($(".who-name", shown[i]).textContent, CHARACTERS[who].name, `${id}[${i}] name tag`);
        const bubble = $(".bubble", shown[i]);
        if (typeof item === "string") eq(bubble.textContent, plain(fill(item)), `${id}[${i}] text`);
        else if (typeof item.text === "string") eq(bubble.textContent, plain(fill(item.text)), `${id}[${i}] text`);
        else if (item.list) eq($$("li", bubble).length, item.list.length, `${id}[${i}] list`);
        else if (item.widget) assert($(".widget", bubble), `${id}[${i}] widget`);
        else if (item.kofi) assert($("a.kofi", bubble), `${id}[${i}] Ko-fi`);
      });
      eq(labels(), node.replies.map((r) => fill(r.label)), `${id}: replies (all secrets on)`);
      assert(!/[{}]/.test($("#log").textContent), `${id}: a {placeholder} was left unfilled`);
    }
  });

  /* ---------- Mix-and-match stories ---------- */

  test("each cast changes who Botty helps, who says thanks, and the words in the story", async () => {
    for (const st of STORIES.filter((x, i) => i % 9 === 0)) {
      // One story per cast (9 obstacle × place combos each).
      await goTo("c2paths", st);
      const first = latestBotMessages()[0];
      eq(first.dataset.who, st.vars.face, "the friend thanks Botty");
      assert($(".bubble", first).textContent.startsWith(`${st.vars.friend} here!`), "their own words");
      assert($("#log").textContent.includes(st.vars.occasion), "the occasion");
      assert($("#log").textContent.includes(st.vars.obstacles), "the obstacles");
    }
  });

  test("hidden secrets: with a secret off, its reply never shows", async () => {
    const off = { vars: STORIES[0].vars, flags: { secret1: false, secret2: false, secret3: false } };
    await goTo("c1recipe", off);
    assert(!labels().some((l) => /sparkle/.test(l)), "no sparkle");
    eq(labels(), FLOW.c1recipe.replies.filter((r) => !r.when).map((r) => r.label));
    await goTo("c1recipe");
    const glint = chips().find((c) => /sparkle/.test(c.textContent));
    assert(glint && glint.classList.contains("secret"), "secret reply shown, dashed");
  });

  test("forks: both kitchen routes lead to the maze, and all three endings can be reached", async () => {
    for (const route of ["The busy stove 🔥", "The wobbly shelf 🪜"]) {
      await goTo("c2fork");
      await tap(route);
      await tap("What happens next? ▶");
      assert(lastWidget() && lastWidget().classList.contains("robot"), `${route}: maze`);
    }
    await goTo("c3party");
    const endings = [];
    for (const e of ["A dance loop 💃", "A song loop 🎵", "Fireworks! 🎆"]) {
      await tap(e);
      endings.push(latestBotMessages()[0].textContent);
      await tap("Try another ending");
    }
    eq(new Set(endings).size, 3, "three different endings");
  });

  test("chapter titles show as storybook title cards", async () => {
    for (let n = 1; n <= LAST_LEVEL; n++) {
      await goTo(`code${n}`);
      const first = latestBotMessages()[0];
      assert(first.classList.contains("chapter"), `chapter ${n} title card`);
      assert($(".bubble", first).textContent.startsWith(`📖 Chapter ${n}:`), "title text");
      eq(latestBotMessages().filter((m) => m.classList.contains("chapter")).length, 1, "only the title");
    }
  });

  /* ---------- Recipe ---------- */

  test("recipe: steps are jumbled, a wrong tap gives a hint and changes nothing", async () => {
    await goTo("c1recipe");
    const w = lastWidget();
    eq($$(".recipe-pile button", w).map((b) => b.textContent), L.RECIPE_JUMBLED.map((i) => L.RECIPE[i]), "jumbled order");
    click(w, L.RECIPE[2]);
    assert(/not yet/.test($(".bot-line", w).textContent), "hint after a wrong first tap");
    eq($$(".recipe-done li", w).length, 0, "nothing added");
    eq($$(".glow", w).length, 0, "one miss: try again");
    click(w, L.RECIPE[2]);
    eq($$(".glow", w).map((b) => b.textContent), [L.RECIPE[0]], "two misses: the right one glows");
    assert(button(w, "Make another dosa").hidden, "no 'make another' yet");
    eq(getComputedStyle(button(w, "Make another dosa")).display, "none", "hidden buttons are really not shown");
  });

  test("recipe: the right order makes a perfect dosa, and 'make another' starts again", async () => {
    await goTo("c1recipe");
    const w = lastWidget();
    for (let i = 0; i < L.RECIPE.length; i++) {
      const b = button(w, L.RECIPE[i]);
      click(w, L.RECIPE[i]);
      eq(getComputedStyle(b).display, "none", "a used step disappears");
      eq($$(".recipe-done li", w).length, i + 1, `step ${i + 1} added`);
    }
    eq($$(".recipe-done li", w).map((li) => li.textContent), [...L.RECIPE], "program in order");
    assert(/Perfect dosa/.test($(".bot-line", w).textContent), "success message");
    click(w, "Make another dosa");
    eq($$(".recipe-done li", w).length, 0, "cleared");
    eq($$(".recipe-pile button", w).filter((b) => !b.hidden).length, L.RECIPE.length, "all steps back");
  });

  /* ---------- Robot (fresh mazes every time, so tests read the maze and plan from it) ---------- */

  const idx = (p, [x, y]) => y * p.size + x;
  const robotAt = (w) => $$(".robot-grid .cell", w).findIndex((c) => c.classList.contains("bot"));
  async function runAndWait(w) {
    click(w, "▶ Run");
    await waitFor(() => !button(w, "▶ Run").disabled && /Yay|Bonk|Whoa|stopped|instructions first/.test($(".bot-line", w).textContent), "robot to finish");
    const covered = document.querySelector("header") ? document.querySelector("header").getBoundingClientRect().bottom : 0;
    assert($(".bot-line", w).getBoundingClientRect().top >= covered - 1, "the verdict is not hidden under the header");
    return $(".bot-line", w).textContent;
  }
  function enter(w, program) {
    for (const b of program) {
      click(w, `Add step: ${b.dir}`);
      if (b.times > 1) click(w, `Repeat the last step ${b.times} times`);
    }
  }
  const inside = (p, x, y) => x >= 0 && y >= 0 && x < p.size && y < p.size;
  // A program that walks to a square next to a wall and then steps into it.
  function bonkProgram(p) {
    for (let y = 0; y < p.size; y++) for (let x = 0; x < p.size; x++) {
      if (L.isWall(p, x, y) || (x === p.goal[0] && y === p.goal[1])) continue;
      for (const [dir, [dx, dy]] of Object.entries(L.DIRS)) {
        if (!inside(p, x + dx, y + dy) || !L.isWall(p, x + dx, y + dy)) continue;
        const path = L.solve({ ...p, goal: [x, y], loops: false });
        // Skip routes that pass over the real goal (Botty would stop there first).
        if (path && !L.run(p, path).path.some(([a, b]) => a === p.goal[0] && b === p.goal[1])) return path.concat([{ dir, times: 1 }]);
      }
    }
    return null;
  }

  test("robot: the grid shows Botty, the friend, the story's obstacles, and describes them", async () => {
    await goTo("c2robot");
    const w = lastWidget();
    const p = w.puzzle;
    const cells = $$(".robot-grid .cell", w);
    eq(cells.length, p.size * p.size, "squares");
    eq(robotAt(w), idx(p, p.start), "Botty at the start");
    assert($(`.face-${story.vars.face}`, cells[idx(p, p.goal)]), "the friend's face at the goal");
    for (const wall of p.walls) eq(cells[idx(p, wall)].textContent, story.vars.wall, "obstacle " + wall);
    const label = $(".robot-grid", w).getAttribute("aria-label");
    assert(label.includes(`${story.vars.friend} is at`) && label.includes("Tiffin towers at"), label);
    eq($$("button", w).filter((b) => /^×/.test(b.textContent)).length, 0, "no loop buttons in Chapter 2");
  });

  test("bug hunt: Botty's program has one wrong step; turning it fixes the run", async () => {
    await goTo("c5hunt");
    const w = lastWidget();
    assert(w.classList.contains("robot"), "the bug hunt is a robot card");
    const p = w.puzzle;
    const steps = () => $$(".robot-program button", w);
    const read = () => steps().map((b) => ({ dir: /Step \d+: (\w+)\./.exec(b.getAttribute("aria-label"))[1], times: 1 }));
    eq($$("button", w).filter((b) => /^Add step/.test(b.getAttribute("aria-label") || "")).length, 0, "no arrow buttons: the program is already written");
    const start = read();
    assert(start.length >= 5, "a full program");
    assert(L.run(p, start).outcome !== "goal", "it starts with a bug");
    click(w, "▶ Run");
    await waitFor(() => !button(w, "▶ Run").disabled && /Bonk|Whoa|too early/.test($(".bot-line", w).textContent), "the buggy run");
    // Find the step that, turned 1-3 times, gets Botty home, then tap it that many times.
    let fix = null;
    for (let i = 0; i < start.length && !fix; i++) {
      let prog = start;
      for (let k = 1; k <= 3; k++) {
        prog = L.turnStep(prog, i);
        if (L.run(p, prog).outcome === "goal") { fix = { i, k }; break; }
      }
    }
    assert(fix, "one turned step fixes it");
    for (let k = 0; k < fix.k; k++) steps()[fix.i].click();
    click(w, "▶ Run");
    await waitFor(() => !button(w, "▶ Run").disabled && /squashed/.test($(".bot-line", w).textContent), "the fixed run");
    assert($(".bot-line", w).textContent.includes(`Botty reached ${story.vars.friend}`), $(".bot-line", w).textContent);
    eq(robotAt(w), idx(p, p.goal), "Botty on the goal");
    click(w, "🔀 New bug");
    assert(L.run(w.puzzle, read()).outcome !== "goal", "a new bug to hunt");
  });

  test("nobody gets stuck: after two bumps the start of a good route glows, and the bug hunt names the step", async () => {
    await goTo("c2robot");
    let w = lastWidget();
    const p = w.puzzle;
    enter(w, bonkProgram(p));
    assert(!/Psst/.test(await runAndWait(w)), "one bump: just a bump");
    eq($$(".cell.lit", w).length, 0);
    const msg = await runAndWait(w);
    const best = L.solve(p);
    assert(msg.includes(`start with ${L.blockLabel(best[0])}`), msg);
    const lit = $$(".robot-grid .cell", w).flatMap((c, i) => (c.classList.contains("lit") ? [i] : []));
    const route = L.run(p, best).path.map((at) => idx(p, at));
    assert(lit.length && lit.every((i) => route.includes(i)) && !lit.includes(idx(p, p.goal)), `on the route, and not all of it: ${lit}`);
    const tops = $$(".robot-grid .cell", w).filter((_, i) => i % p.size === 0).map((c) => c.getBoundingClientRect().top);
    const gaps = tops.slice(1).map((y, i) => y - tops[i]);
    assert(Math.max(...gaps) - Math.min(...gaps) < 1, `glowing squares don't push the rows apart: ${gaps}`);
    click(w, "Clear");
    enter(w, best);
    assert(/Yay/.test(await runAndWait(w)), "home");
    eq($$(".cell.lit", w).length, 0, "no more glowing");

    await goTo("c5hunt");
    w = lastWidget();
    const right = L.solve({ ...w.puzzle, loops: false });
    const hunt = async () => {
      click(w, "▶ Run");
      await waitFor(() => !button(w, "▶ Run").disabled && /Bonk|Whoa|too early/.test($(".bot-line", w).textContent), "the buggy run");
    };
    await hunt();
    eq($$(".step.glow", w).length, 0, "one try: keep hunting");
    await hunt();
    const at = $$(".robot-program button", w).findIndex((b) => b.classList.contains("glow"));
    assert(!$$(".robot-program button", w)[at].textContent.includes(right[at].dir), "the step with the bug glows");
    assert($(".bot-line", w).textContent.includes(`look at step ${at + 1}.`), $(".bot-line", w).textContent);
    for (let k = 0; k < 3 && $(".step.glow", w); k++) $(".step.glow", w).click();
    click(w, "▶ Run");
    await waitFor(() => /squashed/.test($(".bot-line", w).textContent), "the fixed run");
  });

  test("memory box: the program is shown, a wrong guess is explained, a right guess solves it", async () => {
    await goTo("c6memory");
    const w = lastWidget();
    assert(w.classList.contains("var-card"), "the memory box card");
    let p = w.puzzle;
    eq($$(".var-code li", w).map((li) => li.textContent), p.lines.map((l) => L.varLine(p.box, l)));
    assert($(".var-box", w).textContent.includes("?"), "the box starts hidden");
    const wrong = p.choices.find((c) => c !== p.answer);
    click(w, `Answer ${wrong}`);
    await waitFor(() => /Not quite/.test($(".bot-line", w).textContent), "the wrong answer");
    assert($(".var-box", w).textContent.includes(`: ${p.answer}`), $(".var-box", w).textContent);
    click(w, "🔀 New program");
    p = w.puzzle;
    click(w, `Answer ${p.answer}`);
    await waitFor(() => /Correct!/.test($(".bot-line", w).textContent), "the right answer");
  });

  test("magic words: shows the magic word and program, unpacks the dance, and a right count solves it", async () => {
    await goTo("c7magic");
    const w = lastWidget();
    assert(w.classList.contains("fn-card"), "the magic words card");
    let p = w.puzzle;
    assert($(".fn-def", w).textContent.startsWith(`🪄 ${p.fn.name} = `), $(".fn-def", w).textContent);
    eq($$(".var-code li", w).length, p.program.length);
    const wrong = p.choices.find((c) => c !== p.answer);
    click(w, `Answer ${wrong}`);
    await waitFor(() => /Not quite/.test($(".bot-line", w).textContent), "the wrong answer");
    eq($(".fn-stage", w).textContent, `💃 ${p.moves.map((m) => L.moveOf(m).emoji).join(" ")}`, "the whole dance, unpacked");
    click(w, "🔀 New dance");
    p = w.puzzle;
    click(w, `Answer ${p.answer}`);
    await waitFor(() => /Correct!/.test($(".bot-line", w).textContent), "the right answer");
  });

  test("busy house: a mixed-up handler fails the test, fixing every handler passes", async () => {
    await goTo("c8house");
    const w = lastWidget();
    assert(w.classList.contains("event-card"), "the busy house card");
    const p = w.puzzle;
    eq($$(".event-rule", w).length, 3);
    click(w, "▶ Test");
    await waitFor(() => !button(w, "▶ Test").disabled && /Oops!/.test($(".bot-line", w).textContent), "the failing test");
    for (let i = 0; i < p.events.length; i++) {
      const e = p.events[i];
      for (let k = 0; k < 3 && p.handlers[e] !== L.EVENTS[e].good; k++) $$(".event-rule button", w)[i].click();
      eq(p.handlers[e], L.EVENTS[e].good, `${e} fixed`);
    }
    click(w, "▶ Test");
    await waitFor(() => !button(w, "▶ Test").disabled && /handled every event/.test($(".bot-line", w).textContent), "the passing test");
  });

  test("lamps: too little and too much are said, and the right lamps end every round, up to the word", async () => {
    await goTo("c11lamps");
    const w = lastWidget();
    assert(w.classList.contains("lamp-card"), "the lamp card");
    const lamps = $$(".lamp", w), line = () => $(".bot-line", w).textContent, worth = [8, 4, 2, 1];
    eq(lamps.length, 4);
    for (let k = 0; k < 5; k++) {
      const { n, letter, word } = w.round;
      if (!k) {
        lamps[0].click();
        assert(/too many/.test(line()) && lamps[0].getAttribute("aria-pressed") === "true", line()); // the first number is always under 8
        lamps[0].click();
        assert(/All dark/.test(line()), line());
      }
      lamps.forEach((b, i) => { if (n & worth[i]) b.click(); });
      assert(/Yes!/.test(line()) && lamps.every((b) => b.disabled), line());
      eq(lamps.map((b) => b.lastChild.textContent).join(""), n.toString(2).padStart(4, "0"));
      if (k === 4) assert(letter && line().includes(word), line());
      $(".btn", w).click();
    }
    assert(/^1 of 5/.test($(".quiz-ask", w).textContent), "and again");
  });
  test("the big recipe book: a wrong page closes one side, the middle finds it in time, and the long way does, too", async () => {
    await goTo("c13find");
    const w = lastWidget();
    assert(w.classList.contains("find-card"), "the book");
    const line = () => $(".bot-line", w).textContent, pages = () => $$(".find-page", w), free = () => pages().map((b, i) => (b.disabled ? -1 : i)).filter((i) => i >= 0);
    for (const [size, looks] of [[7, 3], [15, 4]]) {
      eq(pages().length, size);
      for (let k = 1; k <= looks; k++) {
        const now = free(), middle = now[(now.length - 1) / 2];
        pages()[middle].click();
        if (k < looks) assert(free().length === (now.length - 1) / 2 && /comes (after|before) that/.test(line()), line());
      }
      assert(line().includes(`Found in ${looks} looks`) && free().length === 0, line());
      $(".btn", w).click();
    }
    w.style.width = "255px"; // the smallest phone
    const edge = w.getBoundingClientRect().right;
    assert(pages().length === 31 && pages().every((b) => b.getBoundingClientRect().right <= edge && b.getBoundingClientRect().width >= 38), "31 pages fit");
    w.style.width = "";
    const { want } = w.round;
    if (want !== 0) pages()[0].click();
    if (want !== 30) pages()[30].click();
    for (let i = 1; i < 30 && free().length; i++) if (!pages()[i].disabled) pages()[i].click();
    assert(/Found in \d+ look/.test(line()), line());
    $(".btn", w).click();
    assert(/^1 of 3/.test($(".quiz-ask", w).textContent), "and again");
  });
  test("secret letters: read two with their keys, then turn the wheel for the lost one", async () => {
    await goTo("c12letters");
    const w = lastWidget();
    assert(w.classList.contains("letter-card"), "the letter card");
    const line = () => $(".bot-line", w).textContent, picks = () => $$(".code-pick", w);
    const read = () => $$(".code-tile strong", w).map((s) => s.textContent).join("");
    for (let k = 0; k < 2; k++) {
      const { word, code, key } = w.round;
      eq(read(), "?".repeat(word.length));
      picks().find((b) => b.textContent === code[0]).click();
      assert(line().includes(`Go ${key} back from it`), line());
      for (const c of word) picks().find((b) => b.textContent === c).click();
      assert(read() === word && line().includes(word) && picks().every((b) => b.disabled), line());
      $(".btn", w).click();
    }
    const { word, key } = w.round;
    w.style.width = "255px"; // the smallest phone
    assert(picks().every((b) => b.scrollWidth <= b.clientWidth + 1 && b.getBoundingClientRect().right <= w.getBoundingClientRect().right), "the buttons fit");
    w.style.width = "";
    picks()[2].click();
    assert(/Nobody in town knows that word/.test(line()), line());
    for (let i = 0; i < key + 1; i++) picks()[1].click();
    assert(read() !== word, "one too far");
    picks()[0].click();
    eq(read(), word);
    picks()[2].click();
    assert(line().includes(`The key was ${key}! It says ${word}`), line());
    $(".btn", w).click();
    assert(/^1 of 3/.test($(".quiz-ask", w).textContent), "and again");
  });
  test("tiffin sort: swapping wrong-way neighbours sorts the boxes in the fewest swaps", async () => {
    await goTo("c9sort");
    const w = lastWidget();
    assert(w.classList.contains("sort-card"), "the sort card");
    eq($$(".sort-swap", w).length, 4);
    const tops = $$(".sort-item small", w).map((s) => Math.round(s.getBoundingClientRect().top));
    assert(tops.every((t) => t === tops[0]), `the boxes stand in one row, not two: ${tops}`);
    const best = w.best;
    while (!L.isSorted(w.boxes)) {
      const i = w.boxes.findIndex((v, k) => k < w.boxes.length - 1 && v > w.boxes[k + 1]);
      $$(".sort-swap", w)[i].click();
    }
    assert($(".bot-line", w).textContent.includes(`Sorted in ${best} swaps, the fewest possible!`), $(".bot-line", w).textContent);
    assert($$(".sort-swap", w).every((b) => b.disabled), "no more swaps once sorted");
    eq($$(".sort-item small", w).map((s) => s.textContent).join(""), "12345");
  });

  test("grand finale: a big 6x6 loops maze, solved with the shortest looped program", async () => {
    await goTo("c10build");
    const w = lastWidget();
    assert(w.classList.contains("robot"), "a robot card");
    eq($("h3", w).textContent, "Botty's grand finale 🎆");
    const p = w.puzzle;
    eq(p.size, 6);
    assert($$("button", w).some((b) => /^×/.test(b.textContent)), "loop buttons");
    const best = L.solve(p);
    enter(w, best);
    const msg = await runAndWait(w);
    assert(msg.startsWith(`Yay! 🎉 Botty reached ${story.vars.friend} in ${best.length} steps.`), msg);
  });

  test("robot: running nothing asks for instructions", async () => {
    await goTo("c2robot");
    const w = lastWidget();
    click(w, "▶ Run");
    await waitFor(() => /instructions first/.test($(".bot-line", w).textContent), "message");
  });

  test("robot: the shortest program wins, with no 'can you do better' nudge", async () => {
    await goTo("c2robot");
    const w = lastWidget();
    const p = w.puzzle;
    const best = L.solve(p);
    enter(w, best);
    const msg = await runAndWait(w);
    eq(msg, `Yay! 🎉 Botty reached ${story.vars.friend} in ${best.length} steps.`);
    eq(robotAt(w), idx(p, p.goal), "Botty on the goal");
    eq($$(".robot-grid .cell.trail", w).length, best.length, "trail behind Botty");
  });

  test("robot: bumping an obstacle is a bug, named after the story's obstacle", async () => {
    await goTo("c2robot");
    const w = lastWidget();
    const prog = bonkProgram(w.puzzle);
    assert(prog, "this maze has a reachable obstacle");
    enter(w, prog);
    const msg = await runAndWait(w);
    assert(msg.startsWith(`Bonk! ${story.vars.wall} Botty bumped into a ${story.vars.obstacle} on move ${L.moveCount(prog)}.`), msg);
  });

  test("robot: edges, too-short programs, and a longer route that asks for the best", async () => {
    await goTo("c2robot");
    const w = lastWidget();
    const p = w.puzzle;
    const off = Object.entries(L.DIRS).find(([, [dx, dy]]) => !inside(p, p.start[0] + dx, p.start[1] + dy))[0];
    enter(w, [{ dir: off, times: 1 }]);
    assert(/edge/.test(await runAndWait(w)), "edge");
    click(w, "Clear");
    const best = L.solve(p);
    enter(w, best.slice(0, 1));
    assert(/still over there/.test(await runAndWait(w)), "short");
    click(w, "Clear");
    enter(w, best.concat([{ dir: off, times: 1 }])); // one step too many: Botty stops at the goal anyway
    assert((await runAndWait(w)).endsWith(`Can you do it in ${p.best}?`), "nudges toward the shortest");
  });

  test("robot: 🔀 New maze gives a different maze and clears the program", async () => {
    await goTo("c2robot");
    const w = lastWidget();
    const before = JSON.stringify(w.puzzle);
    click(w, "Add step: down");
    click(w, "🔀 New maze");
    assert(JSON.stringify(w.puzzle) !== before, "different maze");
    eq($$(".robot-program li", w).map((li) => li.textContent), ["No steps yet"]);
    eq(robotAt(w), idx(w.puzzle, w.puzzle.start), "Botty back at the (new) start");
    const best = L.solve(w.puzzle);
    enter(w, best);
    assert(/^Yay!/.test(await runAndWait(w)), "the new maze is solvable");
  });

  test("robot: buttons are locked while Botty runs", async () => {
    await goTo("c2robot");
    const w = lastWidget();
    enter(w, L.solve(w.puzzle));
    click(w, "▶ Run");
    assert(button(w, "▶ Run").disabled && button(w, "Add step: up").disabled && button(w, "Clear").disabled && button(w, "🔀 New maze").disabled, "locked");
    await waitFor(() => !button(w, "▶ Run").disabled, "unlock");
  });

  test("robot: Botty only remembers 12 steps", async () => {
    await goTo("c2robot");
    const w = lastWidget();
    for (let i = 0; i < L.MAX_BLOCKS; i++) click(w, "Add step: left");
    assert(button(w, "Add step: left").disabled, "arrows off when full");
    assert(/all the steps Botty can remember/.test($(".bot-line", w).textContent), "explains why");
    eq($$(".robot-program li", w).length, L.MAX_BLOCKS);
  });

  test("robot with loops: the corridor (turned or flipped) is won in 2 steps", async () => {
    await goTo("c3robot");
    const w = lastWidget();
    const p = w.puzzle;
    assert(button(w, "Repeat the last step 4 times").disabled, "nothing to repeat yet");
    const best = L.solve(p);
    eq(best.length, 2);
    enter(w, best);
    const msg = await runAndWait(w);
    eq(msg, `Yay! 🎉 Botty reached ${story.vars.friend} in 2 steps. Without loops that would be ${L.moveCount(best)} steps!`);
  });

  test("secret tunnel: a bigger 6×6 maze with loops, solvable in its best", async () => {
    await goTo("c3secret");
    const w = lastWidget();
    const p = w.puzzle;
    eq(p.size, 6);
    assert($(".robot-grid", w).classList.contains("big"), "6-wide grid");
    const best = L.solve(p);
    enter(w, best);
    assert((await runAndWait(w)).startsWith(`Yay! 🎉 Botty reached ${story.vars.friend} in ${best.length} steps.`), "won");
  });

  test("two robot cards don't share a program", async () => {
    await goTo("c2robot");
    const a = lastWidget();
    click(a, "Add step: down");
    await tap("Botty bonked! Help!");
    await tap("Try the delivery again");
    const b = lastWidget();
    assert(a !== b, "new card");
    eq($$(".robot-program li", b).map((li) => li.textContent), ["No steps yet"]);
  });

  /* ---------- Chapter 4: Botty's weather rule ---------- */

  // Tap a part of the rule until it shows `want`.
  function setPart(w, labelStart, want) {
    for (let i = 0; i < 4; i++) {
      const b = $$("button", w).find((x) => (x.getAttribute("aria-label") || "").startsWith(labelStart));
      assert(b, `no part "${labelStart}"`);
      if (b.textContent.endsWith(` ${want}`)) return;
      b.click();
    }
    throw new Error(`couldn't set ${labelStart} to ${want}`);
  }
  async function testRule(w) {
    click(w, "▶ Test the rule");
    await waitFor(() => !button(w, "▶ Test the rule").disabled && /Perfect|wrong/.test($(".bot-line", w).textContent), "rule test");
    return $(".bot-line", w).textContent;
  }

  test("weather rule: the starting rule is wrong, with funny reasons, and nothing counts as solved", async () => {
    await goTo("c4rule");
    const w = lastWidget();
    eq($$(".rule-line", w).map((l) => $(".kw", l).textContent), ["IF", "ELSE"]);
    assert(/wrong/.test(await testRule(w)), "fails");
    eq($$(".rule-days li", w).length, 4, "four days");
    assert($$(".rule-days li.bad", w).length >= 1, "some bad days");
    assert($$(".rule-days li.bad", w).every((li) => /❌ .+/.test(li.textContent)), "every bad day says why");
  });

  test("weather rule: IF rainy → umbrella, ELSE → sunglasses is perfect", async () => {
    await goTo("c4rule");
    const w = lastWidget();
    setPart(w, "Line 1 weather", "rainy");
    setPart(w, "Line 1 Botty takes", "umbrella");
    setPart(w, "Else Botty takes", "sunglasses");
    eq(w.rule, { branches: [{ when: "rainy", take: "umbrella" }], otherwise: "sunglasses" });
    assert(/^Perfect rule!/.test(await testRule(w)), "passes");
    eq($$(".rule-days li.ok", w).length, 4);
  });

  test("weather rule: changing the rule clears the old results, and parts lock while testing", async () => {
    await goTo("c4rule");
    const w = lastWidget();
    click(w, "▶ Test the rule");
    assert($$(".rule-part", w).every((b) => b.disabled), "locked while testing");
    await waitFor(() => !button(w, "▶ Test the rule").disabled, "done");
    setPart(w, "Line 1 weather", "rainy");
    eq($$(".rule-days li", w).length, 0, "old results cleared");
  });

  test("secret else-if rule: three weathers, solved with rainy → umbrella, windy → kite, else sunglasses", async () => {
    await goTo("c4secret");
    const w = lastWidget();
    eq($$(".rule-line", w).map((l) => $(".kw", l).textContent), ["IF", "ELSE IF", "ELSE"]);
    setPart(w, "Line 1 weather", "rainy");
    setPart(w, "Line 1 Botty takes", "umbrella");
    setPart(w, "Line 2 weather", "windy");
    setPart(w, "Line 2 Botty takes", "kite");
    setPart(w, "Else Botty takes", "sunglasses");
    assert(/^Perfect rule!/.test(await testRule(w)), "passes");
  });

  /* ---------- Counting and privacy (run last) ---------- */

  test("chapter counter: each chapter opened, finished, puzzle solved and secret found, once each, nothing else", async () => {
    const C = window.IdlyCount;
    const expected = Array.from({ length: LAST_LEVEL }, (_, i) => ["", "/done", "/solved", "/secret"].map((s) => C.urlFor(`/study/coding/level${i + 1}${s}`))).flat().sort();
    eq(window.__countSent.slice().sort(), expected);
  });

  test("chapter counter: a puzzle only counts as solved when it's actually won", async () => {
    const C = window.IdlyCount;
    const sent = [];
    const probe = C.createCounter((url) => sent.push(url), C.table);
    const real = window.IdlyCount;
    window.IdlyCount = Object.assign({}, real, probe);
    try {
      await goTo("c2robot");
      const w = lastWidget();
      enter(w, bonkProgram(w.puzzle));
      await runAndWait(w); // bonk: not solved
      eq(sent.filter((u) => u.endsWith("/solved")), [], "a bug isn't a win");
      click(w, "Clear");
      enter(w, L.solve(w.puzzle));
      await runAndWait(w);
      eq(sent.filter((u) => u.endsWith("/solved")), [C.urlFor("/study/coding/level2/solved")], "the win counts");
    } finally {
      window.IdlyCount = real;
    }
  });

  test("every button has a name", async () => {
    for (const b of $$("button")) assert((b.getAttribute("aria-label") || b.textContent).trim(), "unnamed button");
  });

  test("PRIVACY: nothing was stored, sent, loaded or put in the address bar", async () => {
    const spy = window.__spy;
    eq(spy.calls.slice(), [], "storage or network APIs were used");
    eq(spy.errors, [], "page errors");
    eq(location.href, spy.start.href, "URL changed");
    eq(history.length, spy.start.historyLength, "history changed");
    for (const r of performance.getEntriesByType("resource")) assert(r.name.startsWith("file:") || r.name.startsWith(location.origin), "loaded " + r.name);
  });

  test("PRIVACY: storage is empty and there is no way to type anything", async () => {
    window.__spy.pause();
    eq(document.cookie, "", "cookies");
    eq(localStorage.length, 0, "localStorage");
    eq(sessionStorage.length, 0, "sessionStorage");
    eq($$("input, textarea, select, form, iframe, [contenteditable]").length, 0, "places to type");
  });

  /* ---------- Runner ---------- */

  async function runAll() {
    const out = document.getElementById("results");
    const results = [];
    for (const t of tests) {
      try {
        await t.fn();
        results.push({ name: t.name, ok: true });
      } catch (e) {
        results.push({ name: t.name, ok: false, error: String((e && e.message) || e) });
      }
      out.textContent = JSON.stringify(results, null, 1);
    }
    out.dataset.status = results.every((r) => r.ok) ? "pass" : "fail";
  }

  runAll();
})();
