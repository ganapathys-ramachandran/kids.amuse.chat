// In-browser tests for the Fun chats (jokes.html and trivia.html). Run by tests/test_browser.py.
(function () {
  "use strict";
  const TOOL = document.body.dataset.tool;
  const rows = window.AmuseData[TOOL];
  const tests = [];
  const test = (name, fn) => tests.push({ name, fn });
  const $$ = (s) => [...document.querySelectorAll(s)];
  const labels = () => $$(".reply").map((b) => b.textContent);
  const lastBubble = () => $$(".bubble").pop().textContent;
  function assert(c, msg) {
    if (!c) throw new Error(msg || "assertion failed");
  }
  async function ready() {
    for (let i = 0; i < 1000; i++) {
      if ($$(".reply:not(:disabled)").length) return;
      await new Promise((r) => setTimeout(r, 20));
    }
    throw new Error("no replies came");
  }
  async function tap(text) {
    await ready();
    const b = $$(".reply").find((x) => x.textContent === text || x.textContent.includes(text));
    assert(b, `no reply "${text}" in ${labels()}`);
    b.click();
    await ready();
  }
  const plain = (t) => t.replaceAll("*", "");

  if (TOOL === "jokes") {
    test("friends say hello, and offer every kind of joke", async () => {
      await ready();
      assert($$(".bubble").length === 3 && labels().length === 5, String(labels()));
    });
    test("a joke waits for its reply, then the punchline lands", async () => {
      await tap("Food");
      const row = rows.find((r) => r.ask === lastBubble());
      assert(row && row.kind === "food" && labels().join() === row.reply, lastBubble());
      await tap(row.reply);
      assert(lastBubble() === plain(row.punch), lastBubble());
      assert($$(".msg-me").pop().textContent === row.reply, "the child's own bubble");
    });
    test("knock knock takes three lines", async () => {
      await tap("Pick a kind");
      await tap("Knock knock");
      assert(lastBubble() === "Knock, knock!" && labels().join() === "Who's there?");
      await tap("Who's there?");
      const row = rows.find((r) => r.kind === "knock" && `${r.ask}.` === lastBubble());
      await tap(row.reply);
      assert(lastBubble() === plain(row.punch));
    });
    test("every joke is told, with a real face and name", async () => {
      await tap("Pick a kind");
      await tap("Surprise me");
      const heard = new Set();
      for (let i = 0; i < rows.length * 3 && heard.size < rows.length; i++) {
        while (labels().length === 1) await tap(labels()[0]);
        const row = rows.find((r) => plain(r.punch) === lastBubble());
        assert(row, lastBubble());
        heard.add(row);
        const face = $$(".msg-body .msg-name").pop();
        assert(face && face.textContent && face.textContent !== "undefined");
        await tap("Another");
      }
      while (labels().length === 1) await tap(labels()[0]);
      assert(heard.size === rows.length, `${heard.size} of ${rows.length}`);
      assert($$(".log > *").length <= 60, "old bubbles go");
    });
    test("groaning is welcome, and the child can take a turn", async () => {
      await tap("Groan");
      await tap("My turn");
      assert(/What happened/.test(lastBubble()));
      await tap("They groaned");
      await tap("Another");
    });
  } else {
    const row = () => rows.find((r) => $$(".bubble").some((b) => b === $$(".bubble").pop() && b.textContent === r.question));
    test("Vadai says hello, and offers every topic", async () => {
      await ready();
      assert(labels().length === 6, String(labels()));
    });
    test("a wrong guess is never scolded: it goes away and you guess again", async () => {
      await tap("Space");
      const r = row();
      assert(r && r.topic === "space", lastBubble());
      await tap(r.wrong1);
      assert(/another go/.test(lastBubble()) && !labels().includes(r.wrong1) && labels().includes(r.right), String(labels()));
      await tap(r.right);
      assert(lastBubble() === r.why, lastBubble());
    });
    test("a grown-up can be asked, once, and the answers stay", async () => {
      await tap("Next one");
      const r = row();
      await tap("Ask a grown-up");
      assert(labels().length === 3 && labels().includes(r.right), String(labels()));
      await tap(r.right);
    });
    test("every fifth question ends a round, and the count is right", async () => {
      for (let i = 0; i < 3; i++) {
        await tap("Next one");
        await tap(row().right);
      }
      assert(/You knew 4 straight away/.test(lastBubble()), lastBubble());
    });
    test("every question gets asked, and its answer is accepted", async () => {
      await tap("Pick a topic");
      await tap("Surprise me");
      const asked = new Set();
      for (let i = 0; i < rows.length * 3 && asked.size < rows.length; i++) {
        const r = row();
        assert(r, lastBubble());
        asked.add(r);
        await tap(r.right);
        await tap("▶");
      }
      assert(asked.size === rows.length, `${asked.size} of ${rows.length}`);
    });
  }

  test("PRIVACY: nothing stored or sent", async () => {
    const spy = window.__spy;
    assert(spy.calls.length === 0, JSON.stringify(spy.calls.slice(0, 3)));
    assert(spy.errors.length === 0, JSON.stringify(spy.errors.slice(0, 3)));
    assert(location.href === spy.start.href, "URL changed");
    assert(!/\bnull\b|\bundefined\b|\*/.test(document.getElementById("fun").textContent), "stray text");
  });

  async function runAll() {
    const out = document.getElementById("results");
    const results = [];
    for (const t of tests) {
      try {
        await t.fn();
        results.push({ name: `${TOOL}: ${t.name}`, ok: true });
      } catch (e) {
        results.push({ name: `${TOOL}: ${t.name}`, ok: false, error: String((e && e.message) || e) });
      }
      out.textContent = JSON.stringify(results, null, 1);
    }
    out.dataset.status = results.every((r) => r.ok) ? "pass" : "fail";
  }
  runAll();
})();
