// In-browser tests for a story page (run by tests/test_browser.py on a copy of a real story page).
(function () {
  "use strict";
  const tests = [];
  const test = (name, fn) => tests.push({ name, fn });
  const $ = (s) => document.querySelector(s);
  const $$ = (s) => [...document.querySelectorAll(s)];
  const R = window.StoryReader;
  const speech = window.__speech;
  const L = JSON.parse(document.querySelector("main.story").getAttribute("data-ui"));
  const button = (text) => $$("button").find((b) => b.textContent === text);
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
  const visible = () => $$(".page").filter((p) => !p.hidden);

  test("one page at a time, with page numbers and the moral last", async () => {
    assert(R, "reader started");
    eq(visible().length, 1);
    eq($(".page-count").textContent, `1 / ${R.pages}`);
    assert(button(L.back).disabled, "can't go back from page 1");
    assert($$(".page").at(-1).classList.contains("moral"), "moral page last");
    assert(!/\bnull\b|\bundefined\b/.test($(".book").textContent), "no stray text");
  });

  test("Next, Back and the arrow keys turn pages, up to the last page", async () => {
    button(L.next).click();
    eq(R.page(), 1);
    document.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight" }));
    eq(R.page(), 2);
    document.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowLeft" }));
    button(L.back).click();
    eq(R.page(), 0);
    for (let k = 0; k < R.pages + 3; k++) button(L.next).click();
    eq(R.page(), R.pages - 1);
    assert(button(L.next).disabled, "nothing after the last page");
    eq(visible()[0], $$(".page").at(-1));
  });

  test("Next story and the small picture wait for their moment", async () => {
    R.show(0);
    assert(!$("main").classList.contains("inside") && !$("main").classList.contains("at-end"), "the first page has the big picture");
    eq(getComputedStyle($(".next-story")).display, "none", "no next story at the start");
    button(L.next).click();
    assert($("main").classList.contains("inside"));
    R.show(R.pages - 1);
    assert(getComputedStyle($(".next-story")).display !== "none", "next story at the end");
    eq(getComputedStyle($(".reader-bar")).position, "sticky", "the buttons stay in reach");
  });

  test("two fingers zoom the page and never turn it; zoomed in, a finger slides over the words", async () => {
    R.show(0);
    const book = $(".book");
    const allowed = () => getComputedStyle(book).touchAction;
    assert(/pinch-zoom/.test(allowed()), `pinching is allowed: ${allowed()}`);
    const touch = (type, pointerId, clientX) => book.dispatchEvent(new PointerEvent(type, { bubbles: true, pointerId, clientX }));
    touch("pointerdown", 1, 100);
    touch("pointerdown", 2, 300);
    touch("pointerup", 1, 90);
    touch("pointerup", 2, 310);
    eq(R.page(), 0, "a pinch turns no page");
    const zoom = (scale) => {
      Object.defineProperty(window.visualViewport, "scale", { value: scale, configurable: true });
      window.visualViewport.dispatchEvent(new Event("resize"));
    };
    zoom(2);
    eq(allowed(), "auto", "free to slide any way");
    touch("pointerdown", 1, 300);
    touch("pointerup", 1, 100);
    eq(R.page(), 0, "sliding while zoomed in turns no page");
    zoom(1);
    touch("pointerdown", 1, 300);
    touch("pointerup", 1, 100);
    eq(R.page(), 1, "back to normal, a swipe turns the page again");
    R.show(0);
  });
  test("a sideways swipe turns the page, on the words and on the picture", async () => {
    const swipe = (node, from, to, end = "pointerup") => {
      node.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, clientX: from }));
      node.dispatchEvent(new PointerEvent(end, { bubbles: true, clientX: to }));
    };
    for (const what of [".book", ".cover"]) { // on page 1 the picture is most of a phone's screen
      R.show(0);
      swipe($(what), 300, 100);
      eq(R.page(), 1, `${what}: a swipe to the left is the next page`);
      swipe($(what), 100, 300);
      eq(R.page(), 0, `${what}: a swipe to the right goes back`);
      swipe($(what), 200, 180);
      eq(R.page(), 0, `${what}: a tap is not a swipe`);
      swipe($(what), 300, 100, "pointercancel");
      $(what).dispatchEvent(new PointerEvent("pointerup", { bubbles: true, clientX: 100 }));
      eq(R.page(), 0, `${what}: scrolling is not a swipe`);
      eq(getComputedStyle($(what)).touchAction, "pan-y pinch-zoom", `${what}: the browser leaves sideways to us`);
    }
    if ($(".cover").tagName === "IMG") eq($(".cover").draggable, false, "a mouse doesn't carry the picture away");
  });

  test("a keyboard keeps its place at the first and last page, and the new page is announced", async () => {
    const [back, next] = [button(L.back), button(L.next)];
    eq($(".book").getAttribute("aria-live"), "polite");
    R.show(R.pages - 2);
    next.focus();
    next.click();
    assert(next.disabled && document.activeElement === back, "at the end: Back");
    R.show(1);
    back.focus();
    back.click();
    assert(back.disabled && document.activeElement === next, "at the start: Next");
  });

  test("🔀 mixed-up pictures: tapped in order, a wrong one is only a hint, and then the whole story is back", async () => {
    R.show(R.pages - 1);
    const box = $(".retell");
    box.open = true;
    const words = () => box.querySelector("p").textContent;
    const pics = () => $$(".retell li").map((li) => li.textContent);
    const all = pics();
    const usual = words();
    button(L.mix).click();
    const left = () => $$(".retell li button").filter((b) => !b.disabled);
    const order = R.pages > 6 ? 6 : R.pages;
    eq([left().length, words()], [order, L.mixHow]);
    const want = all.filter((p) => left().some((b) => b.textContent === p)); // the story's own order
    const wrong = left().find((b) => b.textContent !== want[0]);
    wrong.click();
    eq([words(), $$(".retell .wave").length, left().length], [L.mixNo, 0, order]);
    wrong.click();
    eq($(".retell .wave").textContent, want[0], "after two, the right one waves");
    want.forEach((p, i) => {
      left().find((b) => b.textContent === p).click();
      if (i < want.length - 1) eq([left().length, $$(".retell .wave").length, left().includes(document.activeElement)], [order - 1 - i, 0, true], "by key, the focus goes on");
    });
    eq([pics(), words()], [all, L.mixDone], "all of them, in order, to tell the story");
    button(L.mix).click();
    box.open = false;
    await new Promise((r) => setTimeout(r, 100));
    eq([pics(), words()], [all, usual], "closed and opened: as it was");
  });

  test("no reading aloud: no listen buttons, and the speech engine is never used", async () => {
    eq($$("button").map((b) => b.textContent), [L.mix, L.back, L.next], "no other buttons");
    assert(!/🔊|Read to me|படித்துக் காட்டு/.test(document.body.textContent), "no listen words");
    eq(speech.spoken, [], "nothing was spoken");
  });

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
