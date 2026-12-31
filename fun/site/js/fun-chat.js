// A small chat: friends say things in bubbles, the child taps a reply. Built with createElement/textContent only.
// Nothing is stored or sent, and there's nowhere to type.
(function (root) {
  "use strict";
  const NAMES = { idly: "Idly", dosa: "Dosai", poori: "Poori", vada: "Vadai", pongal: "Pongal", churro: "Churro", brezel: "Brezel", bao: "Bao",
    taco: "Taco", falafel: "Falafel", onigiri: "Onigiri", injera: "Injera", pierog: "Pieróg", pizza: "Margherita", baguette: "Baguette" };
  const PAUSE = 550; // a moment between bubbles, so a punchline can land
  const KEEP = 60; // older bubbles go, so a long giggle doesn't slow the page down

  function el(tag, className, ...children) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    node.append(...children);
    return node;
  }
  // **bold** and *slanted* words; everything else is plain text.
  const rich = (text) => text.split(/(\*\*[^*]+\*\*|\*[^*]+\*)/).filter(Boolean).map((bit) => {
    if (/^\*\*.+\*\*$/.test(bit)) return el("strong", "", bit.slice(2, -2));
    return /^\*.+\*$/.test(bit) ? el("em", "", bit.slice(1, -1)) : bit;
  });

  function chat(box) {
    const log = el("div", "log");
    log.setAttribute("role", "log");
    const replies = el("div", "replies");
    box.append(log, replies);
    let turn = 0; // a new tap makes any bubble still on its way give up
    let lastWho = null;
    let byKey = false; // answered with a key: the next first reply gets the focus, or a keyboard starts again from the top of the page
    let newest = null; // the first bubble of the latest answer

    function add(node) {
      log.append(node);
      newest = newest || node;
      while (log.children.length > KEEP) log.firstChild.remove();
      settle();
    }
    // Show the end of the chat, but never slide the start of the latest answer up under the page header.
    function settle() {
      box.scrollIntoView({ block: "end" });
      const header = document.querySelector(".site-header");
      const over = newest.getBoundingClientRect().top - (header ? header.getBoundingClientRect().bottom : 0) - 8;
      if (over < 0) root.scrollBy(0, over);
    }
    function bubble(who, text) {
      const row = el("div", `msg who-${who}`);
      const face = el("span", `face face-${who}`, el("span"), el("span"));
      face.setAttribute("aria-hidden", "true");
      const words = el("p", /[a-z0-9]/i.test(text) ? "bubble" : "bubble pictures", ...rich(text)); // nothing but pictures: bigger
      row.append(el("span", "msg-face", lastWho === who ? "" : face), el("div", "msg-body", ...(lastWho === who ? [] : [el("span", "msg-name", NAMES[who])]), words));
      lastWho = who;
      add(row);
    }
    function me(text) {
      lastWho = null;
      add(el("p", "msg-me", text));
    }
    // Takes every bubble away but the child's own last answer: for a secret that the next player mustn't scroll up to.
    function forget() {
      while (log.children.length > 1) log.firstChild.remove();
    }
    // lines: [[who, text], …], then the buttons: [[label, what happens], …]
    function say(lines, buttons) {
      const mine = ++turn;
      replies.replaceChildren();
      newest = null;
      lines.forEach(([who, text], i) => setTimeout(() => {
        if (mine !== turn) return;
        bubble(who, text);
        if (i === lines.length - 1) offer(buttons);
      }, PAUSE * (i + (log.children.length ? 1 : 0))));
    }
    function offer(buttons) {
      replies.replaceChildren(...buttons.map(([label, go]) => {
        const b = el("button", /[a-z0-9]/i.test(label) ? "reply" : "reply picture", label);
        b.type = "button";
        b.addEventListener("click", (e) => {
          if (b.disabled) return;
          byKey = !e.detail;
          for (const other of replies.children) other.disabled = true;
          me(label);
          go();
        });
        return b;
      }));
      const lost = !document.activeElement || document.activeElement === document.body;
      if (byKey && lost && replies.firstChild) replies.firstChild.focus({ preventScroll: true });
      byKey = false;
      settle();
    }
    // A question with one right answer. A wrong guess is never scolded: it goes away, and you guess again.
    // side: one extra button that says something and comes back to the question.
    function guess({ lines, options, right, no, side, won }) {
      let left = options;
      let tries = 0;
      let sideUsed = !side;
      const buttons = () => left.map((o) => [o, () => {
        tries++;
        if (o === right) return won(tries);
        left = left.filter((x) => x !== o);
        return say(no(o), buttons());
      }]).concat(sideUsed ? [] : [[side.label, () => {
        sideUsed = true;
        say(side.lines, buttons());
      }]]);
      say(lines, buttons());
    }
    // A good place to stop. After every few, Pongal counts them and thinks of something to do with somebody near; then it's more, or
    // bye. "Just one more" after the goodbye means one. `did()` when one is told, `next(go)` instead of go() when the child asks for another. The count is only for this visit.
    function rests({ every, stop, more, bye, again }) {
      let n = 0;
      let last = 0;
      return {
        did: () => { n++; },
        next(go) {
          if (n - last < every) return go();
          last = n;
          return say([["pongal", stop(n)]], [[more, go], ["👋 Bye for now", () => say([["pongal", bye]], [[again, () => { last = n + 1 - every; go(); }]])]]);
        },
      };
    }
    return { say, forget, guess, rests };
  }

  // Everything a chat needs: its rows (from the tables its page names), the talk, and picking at random.
  function start() {
    const box = document.getElementById("fun");
    const rand = root.FunRandom || Math.random; // the tests pass their own
    const tables = box.dataset.tables.split(" ").map((name) => root.AmuseData[name]);
    return { tables, rand, any: (list) => root.FunLogic.any(list, rand), ...chat(box) };
  }

  root.FunChat = { start, NAMES };
})(window);
