// Small helpers shared by the Games corner pages. DOM is built with createElement/textContent only.
// No storage: scores live only while the page is open.
(function (root) {
  "use strict";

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

  // Tests can make the randomness repeatable by setting window.IdlyRandom before the game loads.
  const rand = () => (typeof root.IdlyRandom === "function" ? root.IdlyRandom() : Math.random());

  const reduceMotion = !!(root.matchMedia && root.matchMedia("(prefers-reduced-motion: reduce)").matches);
  const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, reduceMotion ? 0 : ms));

  const starsText = (n) => (n > 0 ? "⭐".repeat(n) + "☆".repeat(3 - n) : "");

  // Replace a line's text and replay its little "pop" animation.
  function say(line, text) {
    line.textContent = text;
    line.classList.remove("pop");
    void line.offsetWidth;
    line.classList.add("pop");
  }

  // A little party when a game is won: balloons float up, confetti falls and a prize sticker pops up.
  // Small wins get confetti only. Gone by itself in a few seconds; never blocks a tap. With "reduce
  // motion" turned on, just the sticker shows, without animation. Stickers last only this visit.
  const STICKERS = ["🦚", "🐘", "🦄", "🌟", "🏆", "🍬", "🪁", "🌈", "🦋", "🐯", "🥭", "🎖️", "🪔", "🐢"];
  const PARTY = ["#e03131", "#f76707", "#fcc419", "#2f9e44", "#1c7ed6", "#7048e8", "#e64980"];
  const won = [];
  let party = null;
  let parties = 0;
  function celebrate(opts) {
    const small = !!(opts && opts.small);
    if (party) party.remove();
    const box = el("div", { className: "celebrate" + (reduceMotion ? " still" : "") });
    // Decoration only, so it has its own randomness and never changes what happens in a game.
    const fun = Math.random;
    const pick = (list) => list[Math.min(list.length - 1, Math.floor(fun() * list.length))];
    if (!reduceMotion) {
      for (let i = 0; i < (small ? 0 : 9); i++) {
        const b = el("span", { className: "balloon", "aria-hidden": "true" });
        b.style.left = `${4 + fun() * 88}%`;
        b.style.animationDelay = `${(fun() * 0.7).toFixed(2)}s`;
        b.style.setProperty("--c", pick(PARTY));
        b.style.setProperty("--sway", `${Math.round(fun() * 80 - 40)}px`);
        box.append(b);
      }
      for (let i = 0; i < (small ? 18 : 30); i++) {
        const c = el("span", { className: "confetti", "aria-hidden": "true" });
        c.style.left = `${fun() * 100}%`;
        c.style.animationDelay = `${(fun() * 0.5).toFixed(2)}s`;
        c.style.setProperty("--c", pick(PARTY));
        box.append(c);
      }
    }
    let sticker = "";
    if (!small) {
      sticker = pick(STICKERS);
      won.push(sticker);
      box.append(el("p", { className: "prize", role: "status", textContent: `🎁 You won a ${sticker} sticker!${won.length > 1 ? ` (${won.length} this visit: ${won.join(" ")})` : ""}` }));
    }
    document.body.append(box);
    party = box;
    parties += 1;
    setTimeout(() => {
      if (party === box) party = null;
      box.remove();
    }, small ? 1800 : 3400);
    return sticker;
  }
  const celebrations = () => ({ parties, stickers: won.slice() }); // for tests

  // A board with its how-to (or the score) and its Start button right on top of it, where a child is looking. While the
  // game runs the words move below the board. `below` is what they follow then.
  function playBox(board, line, go, below) {
    const cover = el("div", { className: "play-cover" });
    const box = el("div", { className: "play-box" }, board, cover);
    return {
      box,
      show() {
        cover.append(line, go);
        cover.hidden = false;
      },
      hide() {
        cover.hidden = true;
        (below || box).after(line);
        (below || box).scrollIntoView({ block: below ? "end" : "center", behavior: reduceMotion ? "auto" : "smooth" }); // all of it in view on a phone
      },
    };
  }

  // Puzzle of the day: the same puzzle for everyone on the same day (from the date on this device; no
  // accounts, nothing sent). Each game and size gets its own puzzle; a new one comes at midnight.
  const today = () => {
    const d = new Date();
    return d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate();
  };
  const dailyRand = (game, size) => root.GamesLogic.seeded(today() * 97 + [...String(game)].reduce((n, ch) => n * 31 + ch.charCodeAt(0), size) % 1000003);
  const DAILY_NOTE = "📅 Today's puzzle! Everyone who plays today gets this same one, so you can compare with friends. A new one comes tomorrow.";

  root.GamesUI = { el, rand, sleep, starsText, say, celebrate, celebrations, playBox, today, dailyRand, DAILY_NOTE };
})(typeof window !== "undefined" ? window : undefined);
