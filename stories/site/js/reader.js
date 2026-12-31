// Story reader: shows a story one page at a time, like a picture book, with ◀ ▶ buttons, a swipe, or the
// arrow keys. Nothing is saved and nothing is sent. Without JavaScript the whole story is one long page.
(function (root) {
  "use strict";

  function start(doc) {
    const main = doc.querySelector("main.story");
    const book = main && main.querySelector(".book");
    if (!book) return null;
    const pages = [...book.querySelectorAll(".page")];
    let ui = {};
    try {
      ui = JSON.parse(main.getAttribute("data-ui") || "{}");
    } catch (e) {
      ui = {};
    }
    const T = (key, fallback) => (typeof ui[key] === "string" && ui[key]) || fallback;
    const el = (tag, props) => Object.assign(doc.createElement(tag), props || {});
    const back = el("button", { type: "button", className: "btn ghost", textContent: T("back", "◀ Back") });
    const next = el("button", { type: "button", className: "btn", textContent: T("next", "Next ▶") });
    const count = el("span", { className: "page-count" });
    const bar = el("div", { className: "reader-bar" });
    bar.append(back, count, next);
    book.after(bar);
    main.classList.add("reading");
    book.setAttribute("aria-live", "polite"); // a screen reader reads the new page when it is turned

    let at = 0;
    function show(n) {
      at = Math.max(0, Math.min(pages.length - 1, n));
      pages.forEach((p, k) => (p.hidden = k !== at));
      count.textContent = `${at + 1} / ${pages.length}`;
      back.disabled = at === 0;
      next.disabled = at === pages.length - 1;
      main.classList.toggle("inside", at > 0); // after the first page, a phone shows a small picture and title, so the words have room
      main.classList.toggle("at-end", next.disabled); // "Next story" waits for the end
    }
    // Turning a page starts at the top of its words, if they have slipped up under the page header.
    function turn(by) {
      show(at + by);
      const header = doc.querySelector(".site-header");
      if (book.getBoundingClientRect().top < (header ? header.getBoundingClientRect().bottom : 0)) main.scrollIntoView();
    }

    // At the first or last page the button just pressed is switched off, so a keyboard moves to the other one.
    function press(by, other) {
      turn(by);
      if (back.disabled || next.disabled) other.focus({ preventScroll: true });
    }
    back.addEventListener("click", () => press(-1, next));
    next.addEventListener("click", () => press(1, back));
    doc.addEventListener("keydown", (e) => {
      if (e.key === "ArrowRight") turn(1);
      else if (e.key === "ArrowLeft") turn(-1);
    });
    // A swipe works on the words and on the picture, which is most of a phone's screen on page 1.
    const cover = main.querySelector(".cover");
    if (cover) cover.draggable = false; // or a mouse would carry the picture away
    // Two fingers are a pinch, and somebody who has zoomed in slides over the words: neither turns the page.
    const view = doc.defaultView && doc.defaultView.visualViewport;
    const zoomed = () => Boolean(view) && view.scale > 1.05;
    if (view) view.addEventListener("resize", () => main.classList.toggle("zoomed", zoomed()));
    const down = new Set();
    let x0 = null;
    for (const part of [book, cover].filter(Boolean)) {
      part.addEventListener("pointerdown", (e) => {
        if (e.isPrimary) down.clear(); // the first touch of all
        down.add(e.pointerId);
        x0 = down.size === 1 && !zoomed() ? e.clientX : null;
      });
      part.addEventListener("pointercancel", (e) => { // it was scrolling, or a pinch
        down.delete(e.pointerId);
        x0 = null;
      });
      part.addEventListener("pointerup", (e) => {
        down.delete(e.pointerId);
        if (x0 === null) return;
        const dx = e.clientX - x0;
        x0 = null;
        if (Math.abs(dx) > 60) turn(dx < 0 ? 1 : -1);
      });
    }
    mixUp(doc, main.querySelector(".retell"), T, el);
    show(0);
    return { show, page: () => at, pages: pages.length };
  }

  // 🔀 Under "Now you tell it!": a few of the story's pictures, mixed up, to tap in the order they happened. Six at most, always with
  // the first and the last. A wrong tap is only a hint, and after two the right one waves.
  const MOST = 6;
  const some = (n) => (n <= MOST ? Array.from({ length: n }, (_, i) => i) : Array.from({ length: MOST }, (_, i) => Math.round((i * (n - 1)) / (MOST - 1))));
  function mixed(list, rand) {
    const out = list.slice();
    for (let i = out.length - 1; i > 0; i--) {
      const j = Math.min(i, Math.floor(rand() * (i + 1)));
      [out[i], out[j]] = [out[j], out[i]];
    }
    return out.every((x, i) => x === list[i]) ? out.reverse() : out; // never in the right order already
  }

  function mixUp(doc, box, T, el) {
    const strip = box && box.querySelector("ol");
    const how = box && box.querySelector("p");
    if (!strip || !how) return;
    const all = [...strip.children].map((li) => li.textContent);
    const told = [...strip.children];
    const usual = how.textContent;
    const again = el("button", { type: "button", className: "btn ghost small", textContent: T("mix", "🔀 Mix them up") });
    how.setAttribute("aria-live", "polite");
    box.append(again);
    again.addEventListener("click", () => {
      const order = some(all.length).map((i) => all[i]);
      let at = 0;
      let misses = 0;
      how.textContent = T("mixHow", "What happened first?");
      strip.classList.add("mixed");
      const buttons = mixed(order, Math.random).map((art) => {
        const b = el("button", { type: "button", textContent: art });
        b.addEventListener("click", (e) => {
          const byKey = !e.detail; // a finger needs no ring round the next picture: it would look like a hint
          if (b.disabled) return;
          if (art !== order[at]) {
            misses++;
            how.textContent = T("mixNo", "Something else happened before that.");
            if (misses > 1) buttons.find((x) => !x.disabled && x.textContent === order[at]).classList.add("wave");
            return;
          }
          misses = 0;
          at++;
          for (const x of buttons) x.classList.remove("wave");
          b.setAttribute("data-at", String(at));
          b.disabled = true;
          if (at < order.length) {
            how.textContent = T("mixHow", "What happened first?");
            if (byKey) buttons.find((x) => !x.disabled).focus({ preventScroll: true });
            return;
          }
          how.textContent = T("mixDone", "🎉 That's how it went!");
          strip.classList.remove("mixed");
          strip.replaceChildren(...told);
          if (byKey) again.focus({ preventScroll: true });
        });
        return b;
      });
      strip.replaceChildren(...buttons.map((b) => {
        const li = el("li");
        li.append(b);
        return li;
      }));
    });
    box.addEventListener("toggle", () => { // folded away and back: the whole story, in order
      if (box.matches("[open]")) return;
      strip.classList.remove("mixed");
      strip.replaceChildren(...told);
      how.textContent = usual;
    });
  }

  const api = { start, some, mixed };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else if (root && root.document) root.StoryReader = start(root.document);
})(typeof window !== "undefined" ? window : undefined);
