// In-browser tests for the chat and games. Run by tests/test_browser.py in headless Chrome
// (timers are fast-forwarded), or open tests/browser/index.html in any browser to watch.
(function () {
  "use strict";
  const { FLOW, START, KOFI_URL, CHARACTERS, DEFAULT_WHO, STORY } = window.IdlyFlow;
  const S = window.IdlyStory;
  // Tests play a fixed story with every secret switched on (the real page picks one at random).
  const STORIES = S.allStories(STORY);
  let story = STORIES[0];
  const fill = (t) => S.fill(t, story.vars);
  const { CLUES, TRAINING, TESTING, BIAS, GRID, PICTURES, parsePicture, countOn } = window.IdlyLogic;
  const speakerOf = (item, node) => (typeof item === "object" && item.who) || node.who || DEFAULT_WHO;
  const chat = window.IdlyChat;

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

  // Shortest list of reply labels from the start to a node.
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
    for (const label of pathTo(id)) await tap(label);
  }

  // Bot messages shown since the child's last reply.
  function latestBotMessages() {
    const all = $$("#log .msg");
    const lastMe = all.map((m) => m.classList.contains("me")).lastIndexOf(true);
    return all.slice(lastMe + 1).filter((m) => m.classList.contains("bot"));
  }

  const plain = (s) => s.replace(/\*\*([^*]+)\*\*/g, "$1").replace(/\*([^*]+)\*/g, "$1");

  /* ---------- Conversation ---------- */

  test("start greets the child and offers the start replies", async () => {
    await fresh();
    eq($$("#log .msg.bot").length, FLOW[START].say.length, "greeting messages");
    eq($$("#log .msg.me").length, 0, "no child messages yet");
    eq(labels(), FLOW[START].replies.map((r) => r.label), "start replies");
    eq($$("#log .typing").length, 0, "typing dots gone");
  });

  test("every node shows exactly its messages, widgets and replies", async () => {
    for (const id of Object.keys(FLOW)) {
      await goTo(id);
      const node = FLOW[id];
      const shown = latestBotMessages();
      eq(shown.length, node.say.length, `${id}: message count`);
      node.say.forEach((item, i) => {
        const bubble = $(".bubble", shown[i]);
        const who = speakerOf(item, node);
        eq(shown[i].dataset.who, who, `${id}[${i}] speaker`);
        eq($(".who-name", shown[i]).textContent, CHARACTERS[who].name, `${id}[${i}] name tag`);
        assert($(`.avatar.face-${who}`, shown[i]), `${id}[${i}] face`);
        if (typeof item === "string") eq(bubble.textContent, plain(fill(item)), `${id}[${i}] text`);
        else if (typeof item.text === "string") eq(bubble.textContent, plain(fill(item.text)), `${id}[${i}] text`);
        else if (item.list) eq($$("li", bubble).length, item.list.length, `${id}[${i}] list items`);
        else if (item.widget) assert($(".widget", bubble), `${id}[${i}] widget missing`);
        else if (item.kofi) assert($("a.kofi", bubble), `${id}[${i}] Ko-fi missing`);
      });
      eq(labels(), node.replies.map((r) => r.label), `${id}: replies (all secrets on)`);
      eq($$("#log .typing").length, 0, `${id}: typing dots left behind`);
      assert(!/\{[a-zA-Z]+\}/.test($("#log").textContent), `${id}: a {placeholder} was left unfilled`);
    }
  });

  test("a keyboard keeps its place inside every card", () => window.keepsItsPlace(Object.keys(window.IdlyGames).filter((n) => n !== "el")));

  test("each story fills in its own details, and a hidden secret's reply never shows", async () => {
    const last = STORIES[STORIES.length - 1];
    await goTo("level8", last);
    assert($("#log").textContent.includes(last.vars.cousin), "the cousin's name");
    await goTo("level10", last);
    assert($("#log").textContent.includes(last.vars.trip), "the trip");
    await goTo("mistakes", { vars: last.vars, flags: { secret1: false, secret2: false, secret3: false } });
    assert(!labels().some((l) => /Shake the jar/.test(l)), "secret hidden");
    await goTo("mistakes");
    const jar = chips().find((c) => /Shake the jar/.test(c.textContent));
    assert(jar && jar.classList.contains("secret"), "secret shown, dashed");
  });

  test("graduation offers three different endings, and you can try another", async () => {
    await goTo("l12grad");
    const seen = [];
    for (const e of ["Open a school 🏫", "Explore the stars 🔭", "Open a robot café ☕"]) {
      await tap(e);
      seen.push(latestBotMessages()[0].textContent);
      await tap("Try another ending");
    }
    eq(new Set(seen).size, 3, "three endings");
  });

  test("the child's reply appears as their own bubble", async () => {
    await fresh();
    await tap("Start the story ▶");
    const mine = $$("#log .msg.me");
    eq(mine.length, 1);
    eq(mine[0].textContent, "Start the story ▶");
  });

  test("a fast double tap only answers once", async () => {
    await fresh();
    const b = chips()[0];
    b.click();
    b.click();
    b.click();
    await waitChips();
    eq($$("#log .msg.me").length, 1, "child bubbles");
  });

  test("an old reply button can't be used after moving on", async () => {
    await fresh();
    const old = chips()[0];
    await tap(old.textContent);
    const before = $$("#log .msg").length;
    old.click();
    await sleep(1500);
    eq($$("#log .msg").length, before, "stale button changed the chat");
  });

  test("start over while the bot is typing cancels the old conversation", async () => {
    await fresh();
    chips().find((c) => c.textContent === "Start the story ▶").click();
    await sleep(100);
    chat.startOver();
    await waitChips();
    await sleep(3000); // give any leftover typing time to (wrongly) appear
    eq($$("#log .msg.me").length, 0, "child bubbles after start over");
    eq($$("#log .msg.bot").length, FLOW[START].say.length, "only the greeting");
    assert(!$("#log").textContent.includes("Idly wakes up"), "old conversation leaked in");
    eq(labels(), FLOW[START].replies.map((r) => r.label));
  });

  test("hammering start over leaves exactly one clean greeting", async () => {
    for (let i = 0; i < 6; i++) chat.startOver();
    await waitChips();
    await sleep(3000);
    eq($$("#log .msg.bot").length, FLOW[START].say.length);
    eq(labels(), FLOW[START].replies.map((r) => r.label));
  });

  test("the header's start over button works", async () => {
    await goTo("safety");
    $("#start-over").click();
    await waitChips();
    eq($$("#log .msg.me").length, 0);
    eq(labels(), FLOW[START].replies.map((r) => r.label));
  });

  test("bold and italic markup renders safely, and HTML stays plain text", () => {
    const render = (s) => {
      const d = document.createElement("div");
      d.append(chat.rich(s));
      return d;
    };
    let d = render("plain words");
    eq([d.textContent, d.children.length], ["plain words", 0]);
    d = render("**bold** and *soft*");
    eq([$("strong", d).textContent, $("em", d).textContent, d.textContent], ["bold", "soft", "bold and soft"]);
    d = render("a ** b"); // unbalanced: shown as typed
    eq([d.textContent, d.children.length], ["a ** b", 0]);
    d = render('<img src=x onerror="window.__pwned=1"><script>window.__pwned=1</script>');
    eq(d.children.length, 0, "HTML must not become elements");
    assert(d.textContent.startsWith("<img"), "HTML shown as text");
    d = render("**<b>x</b>**");
    eq([$("strong", d).textContent, $$("b", d).length], ["<b>x</b>", 0]);
    eq(render("").textContent, "");
    assert(!window.__pwned, "script ran");
  });

  /* ---------- Teach the robot ---------- */

  function teachWidgets() {
    return $$("#log .widget").filter((w) => $(".train", w));
  }
  function row(w, name) {
    return $$(".train li", w).find((li) => $(".name", li).textContent === name);
  }
  function ask(w, name) {
    $$(".test-row button", w).find((b) => b.textContent.includes(name)).click();
    return $(".bot-line", w).textContent;
  }

  test("teach game: knows nothing at first, even when asked", async () => {
    await goTo("teach");
    const w = teachWidgets().pop();
    assert(/don't know/i.test($(".bot-line", w).textContent));
    assert(/don't know/i.test(ask(w, "Shadow")), "asking before teaching");
    eq($$(".train li", w).length, TRAINING.length);
    eq($$(".test-row button", w).length, TESTING.length);
  });

  test("teach game: honest teaching gives the guesses the chat promises", async () => {
    await goTo("teach");
    const w = teachWidgets().pop();
    for (const a of TRAINING) $(["Kitty", "Tabby"].includes(a.name) ? ".yes" : ".no", row(w, a.name)).click();
    assert(/Shadow is a cat/.test(ask(w, "Shadow")));
    assert(/Rex is not a cat/.test(ask(w, "Rex")));
    assert(/Penguin is not a cat/.test(ask(w, "Penguin")));
    assert(/can't tell if Lion/.test(ask(w, "Lion")), "lion should confuse the bot");
  });

  test("teach game: the answer updates live when you relabel", async () => {
    await goTo("teach");
    const w = teachWidgets().pop();
    $(".yes", row(w, "Kitty")).click();
    assert(/Shadow is a cat/.test(ask(w, "Shadow")));
    $(".no", row(w, "Kitty")).click();
    assert(/Shadow is not a cat/.test($(".bot-line", w).textContent), "answer didn't update after relabel");
  });

  test("teach game: Cat / Not a cat buttons toggle like a switch", async () => {
    await goTo("teach");
    const r = row(teachWidgets().pop(), "Puppy");
    const [yes, no] = [$(".yes", r), $(".no", r)];
    eq([yes.getAttribute("aria-pressed"), no.getAttribute("aria-pressed")], ["false", "false"]);
    yes.click();
    eq([yes.getAttribute("aria-pressed"), no.getAttribute("aria-pressed")], ["true", "false"]);
    no.click();
    eq([yes.getAttribute("aria-pressed"), no.getAttribute("aria-pressed")], ["false", "true"]);
    no.click();
    eq([yes.getAttribute("aria-pressed"), no.getAttribute("aria-pressed")], ["false", "true"], "same answer twice");
  });

  test("teach game: forget everything really forgets", async () => {
    await goTo("teach");
    const w = teachWidgets().pop();
    for (const b of $$(".yes", w)) b.click();
    ask(w, "Rex");
    $$("button", w).find((b) => /forget/i.test(b.textContent)).click();
    assert($$("[aria-pressed='true']", w).length === 0, "buttons still pressed");
    assert(/don't know/i.test($(".bot-line", w).textContent));
    assert(/don't know/i.test(ask(w, "Rex")), "still remembers after reset");
  });

  test("teach game: the brain view has one labelled meter per clue", async () => {
    await goTo("teach");
    const w = teachWidgets().pop();
    const meters = $$(".meter", w);
    eq(meters.length, Object.keys(CLUES).length);
    for (const m of meters) assert(/: (means cat|means not a cat|no idea yet)$/.test(m.getAttribute("aria-label")), m.getAttribute("aria-label"));
    $(".yes", row(w, "Kitty")).click();
    assert($$(".meter", w).some((m) => /Says meow: means cat/.test(m.getAttribute("aria-label"))));
  });

  test("teach game: two copies of the game don't share a brain", async () => {
    await goTo("teach");
    const first = teachWidgets().pop();
    $(".yes", row(first, "Kitty")).click();
    await tap("Show me the menu");
    await tap("D · Data");
    await tap("Teach the robot");
    const second = teachWidgets().pop();
    assert(first !== second);
    eq($$("[aria-pressed='true']", second).length, 0, "second game starts empty");
    assert(/don't know/i.test(ask(second, "Shadow")));
    eq($(".yes", row(first, "Kitty")).getAttribute("aria-pressed"), "true", "first game kept its answers");
  });

  /* ---------- Talk like a chatbot ---------- */

  function wordWidget() {
    return $$("#log .widget").filter((w) => $(".sentence", w)).pop();
  }

  test("word game: starts empty with two starter words", async () => {
    await goTo("words");
    const w = wordWidget();
    eq($(".sentence", w).textContent, "…");
    eq($$(".choices button", w).map((b) => b.textContent), ["the", "i"]);
  });

  test("word game: always finishes a sentence and can start again", async () => {
    await goTo("words");
    const w = wordWidget();
    for (let i = 0; i < 25 && $$(".choices button", w).length; i++) {
      const buttons = $$(".choices button", w);
      buttons[i % buttons.length].click(); // wander, not just the top word
    }
    eq($$(".choices button", w).length, 0, "no more choices");
    assert($(".sentence", w).textContent.endsWith("."), "sentence ends with a full stop");
    assert(/finished/i.test($(".hint", w).textContent));
    $$("button", w).find((b) => /new sentence/i.test(b.textContent)).click();
    eq($(".sentence", w).textContent, "…");
    eq($$(".choices button", w).length, 2);
  });

  test("word game: first word is capitalised and star buttons are labelled for screen readers", async () => {
    await goTo("words");
    const w = wordWidget();
    $$(".choices button", w).find((b) => b.textContent === "the").click();
    assert($(".sentence", w).textContent.startsWith("The"));
    for (const b of $$(".choices button", w)) assert(/seen \d+ times?$/.test(b.getAttribute("aria-label")), b.textContent);
  });

  /* ---------- Friends ---------- */

  test("friends: one face and name tag per run, a new one whenever the speaker changes", async () => {
    // "start": one friend speaks several times in a row. "words": Idly, then Dosai. "friends": all five.
    for (const id of ["start", "words", "friends"]) {
      await goTo(id);
      const shown = latestBotMessages();
      const whos = shown.map((m) => m.dataset.who);
      let grouped = 0;
      shown.forEach((m, i) => {
        const sameAsBefore = i > 0 && whos[i - 1] === whos[i];
        grouped += sameAsBefore ? 1 : 0;
        eq(m.classList.contains("cont"), sameAsBefore, `${id} message ${i} grouping`);
        // Name tag: visible on the first message of a run; visually hidden (still read aloud) after.
        const tag = $(".who-name", m);
        eq(tag.getBoundingClientRect().width > 1, !sameAsBefore, `${id} message ${i} name tag visibility`);
        eq(getComputedStyle($(".avatar", m)).visibility, sameAsBefore ? "hidden" : "visible", `${id} message ${i} face`);
      });
      if (id === "start") assert(grouped >= 2, "start should group Idly's messages");
      if (id === "friends") eq(new Set(whos).size, Object.keys(CHARACTERS).length, "every friend speaks in the intro");
      assert(!shown[0].classList.contains("cont"), `${id}: first message after a tap is never grouped`);
    }
  });

  test("friends: the typing dots say who is typing", async () => {
    await fresh();
    chips().find((c) => c.textContent === "Meet your friends!").click();
    const names = new Set();
    await waitFor(() => {
      const d = $("#log .typing .dots");
      if (d) names.add(d.getAttribute("aria-label"));
      return chips().length > 0;
    }, "friends intro");
    for (const c of Object.values(CHARACTERS)) assert(names.has(`${c.name} is typing`), `never saw "${c.name} is typing"`);
  });

  test("friends: every friend's face is drawn (has a size and a colour)", async () => {
    await goTo("friends");
    for (const who of Object.keys(CHARACTERS)) {
      const f = $(`#log .face-${who}`);
      const s = getComputedStyle(f);
      assert(f.getBoundingClientRect().width > 10, `${who} face has no width`);
      assert(s.backgroundColor !== "rgba(0, 0, 0, 0)" || s.backgroundImage !== "none", `${who} face has no colour`);
    }
  });

  /* ---------- Train a brain cell ---------- */

  const btn = (w, re) => $$("button", w).find((b) => re.test(b.textContent));

  test("brain cell: starts at 0, each hint is worth following, and all five right wins once", async () => {
    await goTo("l6train");
    const w = $$("#log .neuron").pop();
    const line = () => $(".bot-line", w).textContent;
    const nums = () => $$(".dial-num", w).map((n) => n.textContent).join(" ");
    const signed = (n) => (n > 0 ? `+${n}` : String(n).replace("-", "−"));
    for (let game = 0; game < 3; game++) {
      const { hidden, clues, examples, ask } = w.puzzle;
      eq($("h3", w).textContent, ask);
      eq(nums(), "0 0 0");
      const marks = () => $$("tbody tr", w).map((r) => r.lastChild.textContent);
      eq(marks().length, 5);
      examples.forEach((e, i) => assert(marks()[i] === (e.yes ? "0: No ❌" : "0: No ✅"), marks()[i]));
      const dial = (i, up) => $$(".dials li", w)[i].querySelectorAll("button")[up ? 1 : 0];
      dial(0, true).click();
      eq(nums(), "+1 0 0");
      const bad = $$("tr.look", w);
      eq(bad.length, 1, "one row to look at");
      assert(line().startsWith(`${bad[0].firstChild.textContent} should be ${bad[0].children[1].textContent}. Nudge`), line());
      dial(0, false).click();
      hidden.forEach((h, i) => {
        for (let k = 0; k < Math.abs(h); k++) dial(i, h > 0).click();
      });
      assert(/^All 5 right after \d+ nudges/.test(line()) && marks().every((m) => m.endsWith("✅")), line());
      eq(nums(), hidden.map(signed).join(" "));
      for (let k = 0; k < 6; k++) dial(0, true).click();
      assert(line().startsWith(`${clues[0][1]} can't go past +5`), line());
      btn(w, /New question/).click();
    }
  });

  /* ---------- May I? ---------- */

  test("may I: the robot asks six times, a person decides, nobody is scolded, and there are new steps after", async () => {
    await goTo("l9try");
    const w = $$("#log .may-i").pop();
    const line = () => $(".bot-line", w).textContent;
    const shown = () => [...w.querySelectorAll("button")].filter((b) => b.offsetParent).map((b) => b.textContent);
    const first = w.steps;
    for (const [i, e] of first.entries()) {
      eq(line(), `May I ${e.step}?`);
      eq(shown().join(), "👍 Go ahead,✋ Wait!");
      const waits = i % 2 === 0;
      btn(w, waits ? /Wait/ : /Go ahead/).click();
      assert(e.ask ? line().startsWith(waits ? e.waited : e.went) && line().includes(e.ask) : waits ? /always check/.test(line()) : line() === e.went, line());
      eq(shown().join(), i < 5 ? "Next step ▶" : "🔀 New steps");
      eq(document.activeElement.textContent, shown()[0], "a keyboard can carry on");
      if (i === 5) assert(/human in the loop/.test($(".hint", w).textContent), "a proper ending");
      btn(w, /Next step|New steps/).click();
    }
    assert(w.steps !== first && line() === `May I ${w.steps[0].step}?`, "a new round");
  });

  /* ---------- The apple checker ---------- */

  test("apple checker: a line for each job, every mistake shown, and new apples after", async () => {
    await goTo("l12sorter");
    const L = window.IdlyLogic;
    const w = $$("#log .checker").pop();
    const line = () => $(".bot-line", w).textContent;
    const tap = (n) => $$(".choices button", w)[n - 1].click();
    const best = () => L.LINES.find((n) => L.judgeLine(w.crate.apples, n, w.job) === "best");
    const next = $(".row-buttons button", w);
    const first = w.crate;
    assert(/^Job 1/.test(line()) && next.hidden && !$(".mark", w).textContent, line());
    tap(6);
    assert(/Be stricter/.test(line()) && $$(".apples .wrong", w).length === 4, line());
    assert(/8 of 12 right · 🐛 kept: 4 · 😢 lost: 0/.test($(".tally", w).textContent), $(".tally", w).textContent);
    tap(1);
    assert(/save more good ones/.test(line()) && next.hidden, line());
    tap(best());
    assert(/best line for lunch boxes/.test(line()) && next.textContent === "Job 2 ▶", line());
    next.click();
    assert(/^Job 2/.test(line()) && $$(".apples .out", w).length === 0 && next.hidden, line());
    eq(document.activeElement, $$(".choices button", w)[0], "a keyboard can carry on");
    tap(1);
    assert(/Be gentler/.test(line()), line());
    tap(6);
    assert(/catch more rotten ones/.test(line()), line());
    tap(best());
    assert(/other job, other line/.test(line()) && next.textContent === "🔀 New apples", line());
    next.click();
    assert(w.crate !== first && /^Job 1/.test(line()), "other apples");
  });

  /* ---------- Out of the noise ---------- */

  test("noise: cleaning helps, a wrong guess is gentle, and the same speckles make another picture", async () => {
    const { CLEANS, cleaned } = window.IdlyLogic;
    await goTo("l5clean");
    const w = $$("#log .noise").pop();
    const line = () => $(".bot-line", w).textContent;
    const shown = () => $$(".speckles i", w).map((c) => c.className === "on");
    const looksLike = (wish, n) => eq(shown().join(), cleaned(w.puzzle, wish, n).join(), `${wish.name} after ${n}`);
    const choice = (o) => $$(".choices button", w).find((b) => b.textContent === o.name);
    const { wish, options } = w.puzzle;
    looksLike(wish, 0);
    btn(w, /Clean a bit/).click();
    assert(/^Cleaned 1 of 6/.test(line()), line());
    looksLike(wish, 1);
    const other = options.find((o) => o !== wish);
    choice(other).click();
    assert(/^Not that one/.test(line()) && choice(other).disabled, line());
    looksLike(wish, 2);
    choice(wish).click();
    assert(/^Yes, after 2 cleans!/.test(line()), line());
    looksLike(wish, CLEANS);
    assert(!choice(other).disabled, "every wish can be tried now");
    choice(other).click();
    assert(line().includes(other.name), line());
    const end = Date.now() + 20000;
    while (shown().join() !== cleaned(w.puzzle, other, CLEANS).join()) {
      assert(Date.now() < end, "the other picture never came");
      await new Promise((r) => setTimeout(r, 50));
    }
    eq(choice(other).getAttribute("aria-pressed"), "true");
    btn(w, /New speckles/).click();
    looksLike(w.puzzle.wish, 0);
    for (let i = 1; i <= CLEANS; i++) btn(w, /Clean a bit/).click();
    assert(/^All clean/.test(line()), line());
    btn(w, /Clean a bit/).click();
    assert(/Which one is it/.test(line()), "still waiting for a guess");
    for (const o of w.puzzle.options) if (o !== w.puzzle.wish) choice(o).click();
    choice(w.puzzle.wish).click();
    assert(/after 6 cleans/.test(line()), "it always ends well");
  });

  /* ---------- Fair or unfair ---------- */

  const biasWidget = () => $$("#log .widget").filter((w) => $(".seen", w)).pop();

  test("bias game: Idly wrongly says the black cat isn't a cat, then learns", async () => {
    await goTo("bias");
    const w = biasWidget();
    eq($$(".seen li", w).length, BIAS.narrow.length);
    btn(w, /a cat\?/).click();
    assert(/not a cat/i.test($(".bot-line", w).textContent), "should be unfair at first");
    btn(w, /more kinds/).click();
    eq($$(".seen li", w).length, BIAS.narrow.length + BIAS.extra.length);
    assert(btn(w, /more kinds/).disabled, "can only add once");
    btn(w, /more kinds/).click(); // disabled: nothing happens
    eq($$(".seen li", w).length, BIAS.narrow.length + BIAS.extra.length, "added twice");
    btn(w, /a cat\?/).click();
    assert(/is a cat/i.test($(".bot-line", w).textContent), "should be fair after more examples");
  });

  test("bias game: start again goes back to the lopsided examples", async () => {
    await goTo("bias");
    const w = biasWidget();
    btn(w, /more kinds/).click();
    btn(w, /start again/i).click();
    eq($$(".seen li", w).length, BIAS.narrow.length);
    assert(!btn(w, /more kinds/).disabled);
    btn(w, /a cat\?/).click();
    assert(/not a cat/i.test($(".bot-line", w).textContent));
  });

  test("bias game: each example shows a cat / not a cat tag", async () => {
    await goTo("bias");
    for (const li of $$(".seen li", biasWidget())) assert(/^(cat|not a cat)$/.test($(".tag", li).textContent));
  });

  /* ---------- How Idly sees pictures ---------- */

  const pixelWidget = () => $$("#log .widget").filter((w) => $(".pixels", w)).pop();
  const onCount = (w) => $$(".px", w).filter((c) => c.getAttribute("aria-pressed") === "true").length;

  test("pixels: an 8×8 grid of labelled buttons, starting with Idly's picture", async () => {
    await goTo("pixels");
    const w = pixelWidget();
    const cells = $$(".px", w);
    eq(cells.length, GRID * GRID);
    eq(cells[0].getAttribute("aria-label"), "Row 1, column 1");
    eq(cells[GRID * GRID - 1].getAttribute("aria-label"), `Row ${GRID}, column ${GRID}`);
    eq(onCount(w), countOn(parsePicture(PICTURES.idly)));
    assert($(".hint[aria-live]", w).textContent.startsWith(`${countOn(parsePicture(PICTURES.idly))} of 64`));
  });

  test("pixels: tapping toggles a square on and off and updates the count", async () => {
    await goTo("pixels");
    const w = pixelWidget();
    btn(w, /^Clear$/).click();
    eq(onCount(w), 0);
    const c = $$(".px", w)[10];
    c.click();
    eq([c.getAttribute("aria-pressed"), onCount(w)], ["true", 1]);
    c.click();
    eq([c.getAttribute("aria-pressed"), onCount(w)], ["false", 0]);
    assert($(".hint[aria-live]", w).textContent.startsWith("0 of 64"));
  });

  test("pixels: 'what Idly sees' shows the same picture as 0s and 1s, and back", async () => {
    await goTo("pixels");
    const w = pixelWidget();
    btn(w, /^Heart$/).click();
    const expected = parsePicture(PICTURES.heart).flat().join("");
    btn(w, /what Idly sees/).click();
    eq($$(".px", w).map((c) => c.textContent).join(""), expected, "numbers match the picture");
    eq(btn(w, /Show the picture/).getAttribute("aria-pressed"), "true");
    $$(".px", w)[0].click(); // drawing still works in number mode
    eq($$(".px", w)[0].textContent, expected[0] === "1" ? "0" : "1");
    btn(w, /Show the picture/).click();
    eq($$(".px", w).map((c) => c.textContent).join(""), "", "numbers hidden again");
  });

  test("pixels: every preset loads exactly", async () => {
    await goTo("pixels");
    const w = pixelWidget();
    for (const [name, label] of [["idly", "Idly"], ["smiley", "Smiley"], ["heart", "Heart"]]) {
      btn(w, new RegExp(`^${label}$`)).click();
      const want = parsePicture(PICTURES[name]).flat();
      eq($$(".px", w).map((c) => (c.getAttribute("aria-pressed") === "true" ? 1 : 0)), want, name);
    }
  });

  /* ---------- Links and accessibility ---------- */

  test("the Ko-fi link in the chat is the right, safe link", async () => {
    await goTo("about");
    const a = $("#log a.kofi");
    eq([a.href, a.target, a.rel], [KOFI_URL, "_blank", "noopener noreferrer"]);
    eq($$("#log a").length, 1, "no other links in the chat");
  });

  test("every button has a name and the chat is announced to screen readers", async () => {
    await goTo("teach");
    for (const b of $$("button")) assert((b.getAttribute("aria-label") || b.textContent).trim(), "unnamed button");
    for (const b of $$("button")) eq(b.type, "button", "buttons must not submit anything");
    eq($("#log").getAttribute("role"), "log");
  });

  test("chapter counter: after visiting every screen, every chapter opened and finished was counted exactly once", async () => {
    const C = window.IdlyCount;
    const expected = [...new Set(Object.values(C.table))].map(C.urlFor).sort();
    eq(expected.length, 12 * 2 + 1 + 3 + 1, "12 opened + 12 finished + hot-and-cold solved + 3 secrets + graduated");
    eq(window.__countSent.slice().sort(), expected, "chapter pings");
    for (const url of window.__countSent) assert(url.startsWith("https://amusechat.goatcounter.com/count?p=/study/ai/"), url);
  });

  test("chapter counter: opening a chapter again, or starting over, sends nothing new", async () => {
    const before = window.__countSent.length;
    await goTo("level3");
    await goTo("level3");
    eq(window.__countSent.length, before, "no repeats in the same page load");
  });

  /* ---------- Privacy: run last, after every screen and game has been used ---------- */

  test("PRIVACY: nothing was stored, sent, loaded or put in the address bar", async () => {
    const spy = window.__spy;
    const used = spy.calls.slice();
    eq(used, [], "storage or network APIs were used");
    eq(spy.errors, [], "page errors");
    eq(location.href, spy.start.href, "URL changed");
    eq(history.length, spy.start.historyLength, "history changed");
    const resources = performance.getEntriesByType("resource").map((r) => r.name);
    for (const url of resources) assert(url.startsWith("file:") || url.startsWith(location.origin), "loaded " + url);
  });

  test("PRIVACY: storage is empty and there is no way to type anything", async () => {
    window.__spy.pause();
    eq(window.__spy.calls.length, window.__spy.paused, "no storage use before this check");
    eq(document.cookie, "", "cookies");
    eq(localStorage.length, 0, "localStorage");
    eq(sessionStorage.length, 0, "sessionStorage");
    // databases() can hang on file:// pages; the spy already proves indexedDB.open was never called.
    if (indexedDB.databases) {
      const dbs = await Promise.race([indexedDB.databases(), sleep(1000).then(() => null)]);
      if (dbs) eq(dbs.length, 0, "IndexedDB");
    }
    eq($$("input, textarea, select, form, iframe, [contenteditable]").length, 0, "places to type");
  });

  /* ---------- Runner ---------- */

  async function runAll() {
    const out = document.getElementById("results");
    const results = [];
    for (const t of tests) {
      const started = Date.now();
      try {
        await t.fn();
        results.push({ name: t.name, ok: true, ms: Date.now() - started });
      } catch (e) {
        results.push({ name: t.name, ok: false, error: String((e && e.message) || e) });
      }
      out.textContent = JSON.stringify(results, null, 1);
    }
    out.dataset.status = results.every((r) => r.ok) ? "pass" : "fail";
  }

  runAll();
})();
