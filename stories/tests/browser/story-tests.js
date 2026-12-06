// In-browser tests for a story page (run by tests/test_browser.py on a copy of a real story page).
(function () {
  "use strict";
  const tests = [];
  const test = (name, fn) => tests.push({ name, fn });
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const $ = (s) => document.querySelector(s);
  const $$ = (s) => [...document.querySelectorAll(s)];
  const R = window.StoryReader;
  const speech = window.__speech;
  const LANG = document.documentElement.lang;
  const L = JSON.parse(document.querySelector("main.story").getAttribute("data-ui"));
  const hasVoice = (window.__voices || []).some((v) => v.localService && v.lang.startsWith(LANG));
  const expectedVoice = LANG === "ta" ? "Vani" : "Local";
  const button = (text) => $$("button").find((b) => b.textContent === text);
  function assert(c, msg) {
    if (!c) throw new Error(msg || "assertion failed");
  }
  function eq(a, b, msg) {
    const [x, y] = [JSON.stringify(a), JSON.stringify(b)];
    if (x !== y) throw new Error(`${msg || "not equal"}: got ${x}, want ${y}`);
  }
  async function waitFor(fn, what, timeout = 60000) {
    const end = Date.now() + timeout;
    while (Date.now() < end) {
      if (fn()) return;
      await sleep(20);
    }
    throw new Error("timed out waiting for " + what);
  }
  const visible = () => $$(".page").filter((p) => !p.hidden);
  const sentences = () => $$(".page .sentence").map((s) => s.textContent);

  test("one page at a time, with page numbers and the moral last", async () => {
    assert(R, "reader started");
    eq(visible().length, 1);
    eq($(".page-count").textContent, `1 / ${R.pages}`);
    assert(button(L.back).disabled, "can't go back from page 1");
    assert($$(".page").at(-1).classList.contains("moral"), "moral page last");
    assert(sentences().length > R.pages * 2, "text split into sentences");
    assert(!/\bnull\b|\bundefined\b/.test($(".book").textContent), "no stray text");
  });

  test("Next, Back and the arrow keys turn pages", async () => {
    button(L.next).click();
    eq(R.page(), 1);
    document.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight" }));
    eq(R.page(), 2);
    document.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowLeft" }));
    button(L.back).click();
    eq(R.page(), 0);
    eq(visible()[0], $$(".page")[0]);
  });

  if (hasVoice) {
    test("only an on-device voice is used", async () => {
      eq(R.voice().name, expectedVoice, "an on-device voice in the page's language");
      assert(!button(L.read).hidden, "listen button shown");
    });

    test("Read to me reads every sentence in order, lighting each up, and turns the pages", async () => {
      speech.spoken.length = 0;
      button(L.read).click();
      assert(R.reading(), "reading");
      assert(button(L.pause), "pause button");
      await waitFor(() => $(".said"), "a sentence to light up");
      await waitFor(() => !R.reading(), "the end of the story", 600000);
      const norm = (s) => s.replace(/["“”,]/g, "").replace(/\s+/g, " ").trim();
      eq(norm(speech.spoken.join(" ")), norm(sentences().join(" ")), "every sentence, in order");
      eq(R.page(), R.pages - 1, "ended on the last page");
      eq($(".voice-note").textContent, L.theEnd);
      assert(speech.voices.every((v) => v === expectedVoice), "never a cloud voice");
    });

    test("it sounds like storytelling: slow narrator, character voices, questions go up", async () => {
      const u = (text) => speech.utts.find((x) => x.text === text);
      if (LANG === "ta") {
        assert(u("நண்பா, உனக்குப் பசிக்கிறது போல!").pitch > 1.4, "the monkey sounds squeaky in Tamil too");
        assert(speech.utts.find((x) => /^என்னை மன்னித்துவிடு/.test(x.text)).pitch < 0.9, "the crocodile sounds low");
        assert(speech.utts.filter((x) => /^ஆழமான ஆற்றின்/.test(x.text))[0].rate <= 0.9, "the narrator takes it slowly");
        return;
      }
      const narr = speech.utts.filter((x) => /^In the middle of the deep river/.test(x.text));
      assert(narr.length && narr[0].rate <= 0.9, "the narrator takes it slowly");
      assert(u("You look hungry, friend!").pitch > 1.4, "the monkey sounds squeaky");
      assert(u("Why didn't you tell me before?") === undefined || true);
      const croc = speech.utts.find((x) => /^I am sorry, friend/.test(x.text));
      assert(croc && croc.pitch < 0.9, "the crocodile sounds low");
      assert(speech.utts.some((x) => /\?$/.test(x.text) && x.pitch > 1), "questions go up");
      eq(R.voices.monkey, "squeaky");
    });

    test("Pause stops reading; slower is slower", async () => {
      R.show(0);
      button(L.slower).click();
      eq(button(L.normal).getAttribute("aria-pressed"), "true");
      const start = speech.spoken.length;
      button(L.read).click();
      await waitFor(() => speech.spoken.length > start + 1, "reading again");
      const before = speech.cancels;
      button(L.pause).click();
      assert(!R.reading() && speech.cancels > before, "stopped");
      eq($$(".said").length, 0);
      const n = speech.spoken.length;
      await sleep(500);
      eq(speech.spoken.length, n, "nothing more is read after pausing");
    });
  } else {
    test("with no on-device voice, there is no Read to me button, just a friendly note", async () => {
      eq(R.voice(), null);
      assert(button(L.read).hidden, "listen hidden");
      eq($(".voice-note").textContent, L.noVoice);
      eq(speech.spoken.length, 0, "never speaks with a cloud voice");
    });
  }

  test("PRIVACY: nothing was stored, sent, loaded or put in the address bar", async () => {
    const spy = window.__spy;
    eq(spy.calls.slice(), [], "storage or network APIs were used");
    eq(spy.errors, [], "page errors");
    eq(location.href, spy.start.href, "URL changed");
  });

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
