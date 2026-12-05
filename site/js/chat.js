// Renders the guided conversation in FLOW as a chat with tap-to-reply buttons.
(function (root) {
  "use strict";
  const { START, DEFAULT_WHO, CHARACTERS, FLOW, KOFI_URL } = root.IdlyFlow;
  const games = root.IdlyGames;
  const el = games.el;

  const log = document.getElementById("log");
  const bar = document.getElementById("replies");
  const reduceMotion = root.matchMedia && root.matchMedia("(prefers-reduced-motion: reduce)").matches;

  // Each conversation run gets a token; starting over bumps it so pending typing stops.
  let run = 0;

  const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, reduceMotion ? 0 : ms));

  /** Turn "**bold** and *soft*" into text, <strong> and <em> nodes. Builds nodes, never parses HTML. */
  function rich(text) {
    const frag = document.createDocumentFragment();
    text.split(/(\*\*[^*]+\*\*|\*[^*]+\*)/).forEach((part) => {
      if (!part) return;
      if (part.startsWith("**")) frag.append(el("strong", { textContent: part.slice(2, -2) }));
      else if (part.startsWith("*")) frag.append(el("em", { textContent: part.slice(1, -1) }));
      else frag.append(part);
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

  const speakerOf = (item, node) => (typeof item === "object" && item.who) || node.who || DEFAULT_WHO;

  function renderItem(item, who) {
    // A line starting with 📖 is a chapter title: shown as a storybook title card.
    if (typeof item === "string") return botMessage(rich(item), who, item.startsWith("📖") ? "chapter" : "");
    if (typeof item.text === "string") return botMessage(rich(item.text), who);
    if (item.list) return botMessage(el("ul", { className: "bubble-list" }, ...item.list.map((t) => el("li", null, rich(t)))), who);
    if (item.widget) return botMessage(games[item.widget](), who, "wide");
    if (item.kofi) {
      return botMessage(
        el("a", { className: "kofi", href: KOFI_URL, target: "_blank", rel: "noopener noreferrer" }, el("span", { textContent: "☕", "aria-hidden": "true" }), " Support on Ko-fi"),
        who
      );
    }
    throw new Error("Unknown chat item");
  }

  // Scroll the whole page to the bottom so the newest message sits just above the reply bar
  // (scrolling the message itself into view would tuck it under the sticky bar).
  function scrollToEnd() {
    root.scrollTo({ top: document.documentElement.scrollHeight, behavior: reduceMotion ? "auto" : "smooth" });
  }

  async function play(id) {
    const token = ++run;
    const node = FLOW[id];
    // Level hubs and graduation are counted (fixed paths only, once per page load). See counter.js.
    if (root.IdlyCount) root.IdlyCount.seen(id);
    bar.replaceChildren();
    for (const item of node.say) {
      const who = speakerOf(item, node);
      const dots = el("span", { className: "dots", "aria-label": `${CHARACTERS[who].name} is typing` }, el("i"), el("i"), el("i"));
      const typing = botMessage(dots, who, "typing");
      log.append(typing);
      groupWithPrevious(typing);
      scrollToEnd();
      const text = typeof item === "string" ? item : item.text;
      await sleep(Math.min(1100, 350 + (text ? text.length : 60) * 8));
      if (token !== run) return;
      const msg = renderItem(item, who);
      typing.replaceWith(msg);
      groupWithPrevious(msg);
      scrollToEnd();
    }
    showReplies(node.replies, token);
  }

  function showReplies(replies, token) {
    if (token !== run) return;
    let answered = false; // a fast double tap must only answer once
    const buttons = replies.map((r) => {
      const b = el("button", { type: "button", className: "chip", textContent: r.label });
      b.addEventListener("click", () => {
        if (answered || token !== run) return;
        answered = true;
        log.append(el("div", { className: "msg me" }, el("div", { className: "bubble", textContent: r.label })));
        play(r.to);
      });
      return b;
    });
    bar.replaceChildren(...buttons);
    scrollToEnd();
  }

  function startOver() {
    log.replaceChildren();
    play(START);
  }

  document.getElementById("start-over").addEventListener("click", startOver);
  root.IdlyChat = { rich, startOver }; // read-only hooks for the browser tests
  startOver();
})(this);
