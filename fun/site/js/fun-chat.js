// A small chat: friends say things in bubbles, the child taps a reply. Built with createElement/textContent only.
// Nothing is stored or sent, and there's nowhere to type.
(function (root) {
  "use strict";
  const NAMES = { idly: "Idly", dosa: "Dosai", poori: "Poori", vada: "Vadai", pongal: "Pongal", churro: "Churro", brezel: "Brezel", bao: "Bao",
    taco: "Taco", falafel: "Falafel", onigiri: "Onigiri", injera: "Injera", pierog: "Pieróg", pizza: "Margherita" };
  const PAUSE = 550; // a moment between bubbles, so a punchline can land
  const KEEP = 60; // older bubbles go, so a long giggle doesn't slow the page down

  function el(tag, className, ...children) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    node.append(...children);
    return node;
  }
  // *slanted* words; everything else is plain text.
  const rich = (text) => text.split("*").map((bit, i) => (i % 2 ? el("em", "", bit) : bit));

  function chat(box) {
    const log = el("div", "log");
    log.setAttribute("role", "log");
    const replies = el("div", "replies");
    box.append(log, replies);
    let turn = 0; // a new tap makes any bubble still on its way give up
    let lastWho = null;

    function add(node) {
      log.append(node);
      while (log.children.length > KEEP) log.firstChild.remove();
      box.scrollIntoView({ block: "end" });
    }
    function bubble(who, text) {
      const row = el("div", `msg who-${who}`);
      const face = el("span", `face face-${who}`, el("span"), el("span"));
      face.setAttribute("aria-hidden", "true");
      const words = el("p", "bubble", ...rich(text));
      row.append(el("span", "msg-face", lastWho === who ? "" : face), el("div", "msg-body", ...(lastWho === who ? [] : [el("span", "msg-name", NAMES[who])]), words));
      lastWho = who;
      add(row);
    }
    function me(text) {
      lastWho = null;
      add(el("p", "msg-me", text));
    }
    // lines: [[who, text], …], then the buttons: [[label, what happens], …]
    function say(lines, buttons) {
      const mine = ++turn;
      replies.replaceChildren();
      lines.forEach(([who, text], i) => setTimeout(() => {
        if (mine !== turn) return;
        bubble(who, text);
        if (i === lines.length - 1) offer(buttons);
      }, PAUSE * (i + (log.children.length ? 1 : 0))));
    }
    function offer(buttons) {
      replies.replaceChildren(...buttons.map(([label, go]) => {
        const b = el("button", "reply", label);
        b.type = "button";
        b.addEventListener("click", () => {
          if (b.disabled) return;
          for (const other of replies.children) other.disabled = true;
          me(label);
          go();
        });
        return b;
      }));
      box.scrollIntoView({ block: "end" });
    }
    return { say };
  }

  root.FunChat = { chat, NAMES };
})(window);
