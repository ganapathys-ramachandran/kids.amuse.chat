// Engine: renders a lesson's conversation (IdlyFlow, built by lesson.js) as a chat with tap-to-reply
// buttons. Shared by every part of kids.amuse.chat; lives in engine/js/ and is copied into each site.
(function (root) {
  "use strict";
  const { START, DEFAULT_WHO, CHARACTERS, FLOW, KOFI_URL, STORY } = root.IdlyFlow;
  // Game cards are optional: a story-only lesson loads no games at all.
  const games = root.IdlyGames || {};

  function el(tag, props, ...children) {
    const node = document.createElement(tag);
    if (props) {
      for (const [k, v] of Object.entries(props)) {
        if (k.startsWith("aria-") || k.startsWith("data-") || k === "role") node.setAttribute(k, v);
        else node[k] = v;
      }
    }
    for (const c of children) if (c != null) node.append(c);
    return node;
  }
  // Mix-and-match stories (story.js): a new cast, setting and set of secrets every play. A lesson
  // without a STORY spec (or a page without story.js) just plays as written.
  const S = root.IdlyStory || { pickStory: () => ({ vars: {}, flags: {} }), fill: (t) => t, visibleReplies: (r) => r };
  const rand = () => (typeof root.IdlyRandom === "function" ? root.IdlyRandom() : Math.random()); // tests can fix it
  let story = S.pickStory(STORY, rand);
  const fill = (text) => S.fill(text, story.vars);

  const log = document.getElementById("log");
  const bar = document.getElementById("replies");
  const reduceMotion = root.matchMedia && root.matchMedia("(prefers-reduced-motion: reduce)").matches;

  // Each conversation run gets a token; starting over bumps it so pending typing stops.
  let run = 0;

  const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, reduceMotion ? 0 : ms));

  /** Turn "**bold** and *soft*" into text, <strong> and <em> nodes. Builds nodes, never parses HTML. */
  function rich(text) {
    const frag = document.createDocumentFragment();
    const word = root.IdlyWord || (() => null); // a language lesson brings a button that says the word (say-it.js)
    text.split(/(\*\*[^*]+\*\*|\*[^*]+\*)/).forEach((part, i, all) => {
      if (!part) return;
      // **word** (*how it sounds*) is how a lesson teaches a word
      if (part.startsWith("**")) frag.append(word(part.slice(2, -2), all[i + 1] === " (" && /^\*[^*]/.test(all[i + 2] || "")) || el("strong", { textContent: part.slice(2, -2) }));
      else if (part.startsWith("*")) frag.append(el("em", { textContent: part.slice(1, -1) }));
      else {
        // "· word (*how it sounds*), what it means": an example word, not in bold
        const [, before, example] = (all[i + 1] || "").startsWith("*") && !all[i + 1].startsWith("**") && /^(.*· )([^·]+) \($/.exec(part) || [];
        const node = example && word(example, true);
        if (node) frag.append(before, node, " (");
        else frag.append(part);
      }
    });
    return frag;
  }

  function face(who, extraClass) {
    return el("span", { className: `face face-${who}` + (extraClass ? " " + extraClass : ""), "aria-hidden": "true" }, el("span"), el("span"));
  }

  /** One bot message: face, name tag, bubble. Consecutive messages from one friend are grouped. */
  function botMessage(content, who, extraClass) {
    return el(
      "div",
      { className: `msg bot who-${who}` + (extraClass ? " " + extraClass : ""), "data-who": who },
      face(who, "avatar"),
      el("div", { className: "stack" }, el("span", { className: "who-name", textContent: CHARACTERS[who].name }), el("div", { className: "bubble" }, content))
    );
  }

  function groupWithPrevious(msg) {
    const prev = msg.previousElementSibling;
    msg.classList.toggle("cont", !!prev && prev.classList.contains("bot") && prev.dataset.who === msg.dataset.who);
  }

  // A speaker can be a placeholder like "{face}" (whoever this play's story is about).
  function speakerOf(item, node) {
    const who = fill((typeof item === "object" && item.who) || node.who || DEFAULT_WHO);
    return Object.prototype.hasOwnProperty.call(CHARACTERS, who) ? who : DEFAULT_WHO;
  }

  function renderItem(item, who, nodeId) {
    // A line starting with 📖 is a chapter title: shown as a storybook title card.
    if (typeof item === "string") return botMessage(rich(fill(item)), who, item.startsWith("📖") ? "chapter" : "");
    if (typeof item.text === "string") return botMessage(rich(fill(item.text)), who);
    if (item.list) return botMessage(el("ul", { className: "bubble-list" }, ...item.list.map((t) => el("li", null, rich(fill(t))))), who);
    if (item.widget) {
      // A puzzle calls solved() when it's won; counter.js decides whether that's counted.
      const solved = () => root.IdlyCount && root.IdlyCount.seen(`${nodeId}:solved`);
      if (typeof games[item.widget] !== "function") throw new Error(`This lesson needs the ${item.widget} game, but it isn't loaded`);
      return botMessage(games[item.widget]({ solved, story, rand }), who, "wide");
    }
    if (item.kofi) {
      return botMessage(
        el("a", { className: "kofi", href: KOFI_URL, target: "_blank", rel: "noopener noreferrer" }, el("span", { textContent: "☕", "aria-hidden": "true" }), " Buy me a coffee"),
        who
      );
    }
    throw new Error("Unknown chat item");
  }

  // Scroll the whole page down so the newest message sits just above the reply bar, but never past `readFrom`, where the
  // newest answer (or its game) begins: a long one would hide its own first lines. Never scrolls up: a reader may be ahead.
  let readFrom = null;
  const header = document.querySelector(".site-header");
  const GAP = 10;
  const calmly = reduceMotion ? "auto" : "smooth";
  function scrollToNewest() {
    const end = document.documentElement.scrollHeight - root.innerHeight;
    const start = readFrom ? readFrom.getBoundingClientRect().top + root.scrollY - (header ? header.offsetHeight : 0) - GAP : end;
    const top = Math.max(root.scrollY, Math.min(end, start));
    more.hidden = hiddenBelow() - (top - root.scrollY) < 24; // where the scroll will land, so it doesn't flash on the way
    root.scrollTo({ top, behavior: calmly });
  }

  // "More" floats above the replies while something is still hidden under them.
  const dock = bar.parentElement;
  const more = el("button", { type: "button", className: "more", hidden: true, textContent: "More ↓" });
  dock.append(more);
  const hiddenBelow = () => log.getBoundingClientRect().bottom - dock.getBoundingClientRect().top;
  let settling = 0;
  function showMore() {
    clearTimeout(settling);
    settling = setTimeout(() => { more.hidden = hiddenBelow() < 24; }, 150); // once the page has stopped moving
  }
  more.addEventListener("click", () => {
    root.scrollBy({ top: Math.min(hiddenBelow() + GAP, root.innerHeight * 0.6), behavior: calmly });
    showMore();
  });
  root.addEventListener("scroll", showMore, { passive: true });
  root.addEventListener("resize", showMore);
  // Whatever a game (or the Tab key) brings into view stops between the header and the reply bar, not behind them.
  function fitBetween() {
    const page = document.documentElement.style;
    page.scrollPaddingTop = `${(header ? header.offsetHeight : 0) + GAP}px`;
    page.scrollPaddingBottom = `${dock.offsetHeight + GAP}px`;
  }
  if (typeof root.ResizeObserver === "function") {
    const watch = new root.ResizeObserver(() => { fitBetween(); showMore(); });
    watch.observe(log);
    watch.observe(dock);
    if (header) watch.observe(header);
  }

  async function play(id) {
    const token = ++run;
    const node = FLOW[id];
    // Level hubs and graduation are counted (fixed paths only, once per page load). See counter.js.
    if (root.IdlyCount) root.IdlyCount.seen(id);
    bar.replaceChildren();
    readFrom = null;
    for (const item of node.say) {
      const who = speakerOf(item, node);
      const dots = el("span", { className: "dots", "aria-label": `${CHARACTERS[who].name} is typing` }, el("i"), el("i"), el("i"));
      const typing = botMessage(dots, who, "typing");
      typing.setAttribute("aria-hidden", "true"); // the words are read out when they come, not the waiting
      log.append(typing);
      groupWithPrevious(typing);
      const first = !readFrom;
      if (first) readFrom = typing;
      scrollToNewest();
      const text = fill(typeof item === "string" ? item : item.text);
      await sleep(Math.min(1100, 350 + (text ? text.length : 60) * 8));
      if (token !== run) return;
      const msg = renderItem(item, who, id);
      typing.replaceWith(msg);
      groupWithPrevious(msg);
      if (first || item.widget) readFrom = msg; // a game is seen from its top, with as much of it as fits
      scrollToNewest();
    }
    showReplies(S.visibleReplies(node.replies, story.flags), token);
  }

  // Answered with a key (such a click has no `detail`), the button that had the focus is gone. The first new reply gets it,
  // or a keyboard or screen reader would start again from the top of the page after every answer.
  let byKey = false;
  function showReplies(replies, token) {
    if (token !== run) return;
    let answered = false; // a fast double tap must only answer once
    const buttons = replies.map((r) => {
      const label = fill(r.label);
      const b = el("button", { type: "button", className: "chip" + (r.when ? " secret" : ""), textContent: label });
      b.addEventListener("click", (e) => {
        if (answered || token !== run) return;
        answered = true;
        byKey = !e.detail;
        log.append(el("div", { className: "msg me" }, el("div", { className: "bubble", textContent: label })));
        play(r.to);
      });
      return b;
    });
    bar.replaceChildren(...buttons);
    if (byKey && buttons.length && (!document.activeElement || document.activeElement === document.body)) buttons[0].focus({ preventScroll: true });
    byKey = false;
    fitBetween();
    scrollToNewest();
  }

  // Every start (and "Start over") is a new play: a new story is picked. Tests may pass a fixed story.
  function startOver(fixed) {
    story = fixed && typeof fixed === "object" && fixed.vars && fixed.flags ? fixed : S.pickStory(STORY, rand);
    log.replaceChildren();
    play(START);
  }

  document.getElementById("start-over").addEventListener("click", () => startOver());
  root.IdlyChat = { rich, startOver, story: () => story, fill }; // read-only hooks for the browser tests
  startOver();
})(this);
