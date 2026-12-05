// In-browser tests for the Coding lesson. Run by tests/test_browser.py in headless Chrome
// (timers are fast-forwarded), or open tests/browser/coding.html in any browser to watch.
(function () {
  "use strict";
  const { FLOW, START, CHARACTERS, DEFAULT_WHO, LAST_LEVEL } = window.IdlyFlow;
  const L = window.CodingLogic;
  const speakerOf = (item, node) => (typeof item === "object" && item.who) || node.who || DEFAULT_WHO;
  const chat = window.IdlyChat;

  const tests = [];
  const test = (name, fn) => tests.push({ name, fn });
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  function assert(cond, msg) {
    if (!cond) throw new Error(msg || "assertion failed");
  }
  function eq(a, b, msg) {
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
  async function fresh() {
    chat.startOver();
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
  async function goTo(id) {
    await fresh();
    for (const label of pathTo(id)) await tap(label);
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

  test("Dosa starts the story and offers the start replies", async () => {
    await fresh();
    eq($$("#log .msg.bot").length, FLOW[START].say.length, "greeting messages");
    eq($("#log .msg.bot").dataset.who, "dosa", "Dosa speaks first");
    eq(labels(), FLOW[START].replies.map((r) => r.label));
  });

  test("every node shows exactly its messages, widgets and replies", async () => {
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
        if (typeof item === "string") eq(bubble.textContent, plain(item), `${id}[${i}] text`);
        else if (typeof item.text === "string") eq(bubble.textContent, plain(item.text), `${id}[${i}] text`);
        else if (item.list) eq($$("li", bubble).length, item.list.length, `${id}[${i}] list`);
        else if (item.widget) assert($(".widget", bubble), `${id}[${i}] widget`);
        else if (item.kofi) assert($("a.kofi", bubble), `${id}[${i}] Ko-fi`);
      });
      eq(labels(), node.replies.map((r) => r.label), `${id}: replies`);
    }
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
    assert(button(w, "Make another dosa").hidden, "no 'make another' yet");
  });

  test("recipe: the right order makes a perfect dosa, and 'make another' starts again", async () => {
    await goTo("c1recipe");
    const w = lastWidget();
    for (let i = 0; i < L.RECIPE.length; i++) {
      click(w, L.RECIPE[i]);
      eq($$(".recipe-done li", w).length, i + 1, `step ${i + 1} added`);
    }
    eq($$(".recipe-done li", w).map((li) => li.textContent), [...L.RECIPE], "program in order");
    assert(/Perfect dosa/.test($(".bot-line", w).textContent), "success message");
    click(w, "Make another dosa");
    eq($$(".recipe-done li", w).length, 0, "cleared");
    eq($$(".recipe-pile button", w).filter((b) => !b.hidden).length, L.RECIPE.length, "all steps back");
  });

  /* ---------- Robot ---------- */

  const robotAt = (w) => $$(".robot-grid .cell", w).findIndex((c) => c.classList.contains("bot"));
  const idx = (p, [x, y]) => y * p.size + x;
  async function runAndWait(w) {
    click(w, "▶ Run");
    await waitFor(() => !button(w, "▶ Run").disabled && /Yay|Bonk|Whoa|stopped|instructions first/.test($(".bot-line", w).textContent), "robot to finish");
    return $(".bot-line", w).textContent;
  }

  test("robot: the grid shows Botty, the idli and the walls, and describes them", async () => {
    await goTo("c2robot");
    const w = lastWidget();
    const p = L.PUZZLES.first;
    const cells = $$(".robot-grid .cell", w);
    eq(cells.length, p.size * p.size, "25 squares");
    eq(robotAt(w), idx(p, p.start), "Botty at the start");
    assert(cells[idx(p, p.goal)].classList.contains("goal"), "idli at the goal");
    for (const wall of p.walls) assert(cells[idx(p, wall)].classList.contains("wall"), "wall " + wall);
    assert(/Botty the robot is at row 1, column 1/.test($(".robot-grid", w).getAttribute("aria-label")), "screen-reader description");
    eq($$("button", w).filter((b) => /^×/.test(b.textContent)).length, 0, "no loop buttons in Level 2");
  });

  test("robot: running nothing asks for instructions", async () => {
    await goTo("c2robot");
    const w = lastWidget();
    click(w, "▶ Run");
    await waitFor(() => /instructions first/.test($(".bot-line", w).textContent), "message");
  });

  test("robot: a wall is a bug, then fixing the program reaches the idli", async () => {
    await goTo("c2robot");
    const w = lastWidget();
    const p = L.PUZZLES.first;
    click(w, "Add step: right");
    assert(/Bonk/.test(await runAndWait(w)), "bonk");
    eq(robotAt(w), idx(p, p.start), "Botty didn't move into the wall");
    click(w, "↩️ Undo");
    eq($$(".robot-program li", w).map((li) => li.textContent), ["No steps yet"]);
    for (const d of ["down", "down", "right", "right", "right"]) click(w, `Add step: ${d}`);
    eq($$(".robot-program li", w).length, 5, "5 steps listed");
    const msg = await runAndWait(w);
    assert(/Yay! 🎉 Botty reached Idly in 5 steps\.$/.test(msg), msg);
    eq(robotAt(w), idx(p, p.goal), "Botty on the idli");
    eq($$(".robot-grid .cell.trail", w).length, 5, "trail of 5 squares behind Botty");
  });

  test("robot: edges, too-short programs, and a longer route that still asks for 5", async () => {
    await goTo("c2robot");
    const w = lastWidget();
    click(w, "Add step: up");
    assert(/edge/.test(await runAndWait(w)), "edge");
    click(w, "Clear");
    click(w, "Add step: down");
    assert(/still over there/.test(await runAndWait(w)), "short");
    click(w, "Clear");
    for (const d of ["down", "down", "down", "right", "right", "right", "up"]) click(w, `Add step: ${d}`);
    assert(/in 7 steps\. Can you do it in 5\?/.test(await runAndWait(w)), "nudges toward shorter");
  });

  test("robot: buttons are locked while Botty runs", async () => {
    await goTo("c2robot");
    const w = lastWidget();
    for (const d of ["down", "down", "right", "right", "right"]) click(w, `Add step: ${d}`);
    click(w, "▶ Run");
    assert(button(w, "▶ Run").disabled && button(w, "Add step: up").disabled && button(w, "Clear").disabled, "locked");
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

  test("robot with loops: down ×4, right ×4 wins in 2 steps", async () => {
    await goTo("c3robot");
    const w = lastWidget();
    const p = L.PUZZLES.loops;
    assert(button(w, "Repeat the last step 4 times").disabled, "nothing to repeat yet");
    click(w, "Add step: down");
    click(w, "Repeat the last step 4 times");
    click(w, "Add step: right");
    click(w, "Repeat the last step 4 times");
    eq($$(".robot-program li", w).map((li) => li.textContent), ["⬇️ down ×4", "➡️ right ×4"]);
    const msg = await runAndWait(w);
    assert(/in 2 steps\. Without loops that would be 8 steps!$/.test(msg), msg);
    eq(robotAt(w), idx(p, p.goal), "Botty on the idli");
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

  /* ---------- Counting and privacy (run last) ---------- */

  test("level counter: each coding level was counted exactly once, nothing else", async () => {
    const C = window.IdlyCount;
    const expected = Array.from({ length: LAST_LEVEL }, (_, i) => C.urlFor(`/study/coding/level${i + 1}`)).sort();
    eq(window.__countSent.slice().sort(), expected);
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
