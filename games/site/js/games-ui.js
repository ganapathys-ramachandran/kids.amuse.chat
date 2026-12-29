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

  // A phone turned sideways: the board is as tall as the screen (styles.css, at the end), so bring it there: when the page opens, and when the phone turns.
  const BOARDS = ".chess, .sudoku, .ladders, .memory, .quilt, .trail:not(.cell), .word-grid, .rangoli, .robot-grid, .play-box, .pads, .tiles";
  const onItsSide = root.matchMedia && root.matchMedia("(min-width: 35rem) and (max-height: 28rem)");
  function showBoard() {
    const board = onItsSide.matches && document.querySelector(BOARDS);
    if (board) board.scrollIntoView({ block: "center" });
  }
  if (onItsSide && onItsSide.addEventListener) {
    root.addEventListener("load", showBoard);
    onItsSide.addEventListener("change", showBoard);
  }

  // At the end of a game the way on is often below the screen on a phone. Brings it (or the words) into sight, moving as little as it can.
  function inSight(node) {
    node.scrollIntoView({ block: "nearest", behavior: reduceMotion ? "auto" : "smooth" });
  }

  // A board with its how-to (or the score) and its Start button right on top of it, where a child is looking. While the
  // game runs the words move below the board. `below` is what they follow then; without it the words themselves stay in sight.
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
        const sideways = onItsSide && onItsSide.matches;
        (sideways ? box : below || line).scrollIntoView({ block: sideways ? "center" : "end", behavior: reduceMotion ? "auto" : "smooth" }); // all of it in view on a phone
      },
    };
  }

  // Played with keys or a screen reader, a pressed button often goes away or is switched off (a used letter, Start, an answer).
  // Then the browser forgets the place and starts again from the top of the page. So after a press by key (such a click has no
  // `detail`) the focus goes to: the same button if it is back, a neighbour, a button that has just come, or whatever is near.
  function keepPlace(stage) {
    let watching = 0;
    const ready = (root) => [...root.querySelectorAll("button")].filter((b) => !b.disabled && b.getClientRects().length);
    stage.addEventListener("click", (e) => {
      const pressed = e.target.closest && e.target.closest("button");
      clearInterval(watching);
      if (!pressed || e.detail) return;
      const name = pressed.textContent;
      const start = !!pressed.closest(".play-cover"); // Start: the arrow keys play now, and Start gets the focus back at the end
      const around = [];
      for (let n = pressed.parentElement; n && stage.contains(n); n = n.parentElement) around.push(n);
      const at = [...around[0].querySelectorAll("button")].indexOf(pressed);
      const before = new Set(ready(stage));
      let ticks = 0;
      const look = () => {
        const now = document.activeElement;
        ticks++;
        if (now === pressed && ready(stage).includes(pressed)) return ticks > 10 ? clearInterval(watching) : undefined; // still there; it may yet go
        if (now && now !== document.body && now !== pressed) return clearInterval(watching); // somebody has moved on
        if (ready(stage).includes(pressed)) return pressed.focus({ preventScroll: true });
        if (start) return undefined;
        const beside = ready(around[0]);
        const fresh = ready(stage).filter((b) => !before.has(b));
        const all = [...around[0].querySelectorAll("button")];
        const next = beside.find((b) => b.textContent === name) || beside.find((b) => all.indexOf(b) >= at) || beside[0]
          || fresh.find((b) => b.textContent === name) || fresh[0]
          || (ticks > 10 ? around.filter((n) => n.isConnected).map(ready).find((list) => list.length) || [] : [])[0];
        if (next) next.focus({ preventScroll: true });
        return undefined;
      };
      watching = setInterval(look, 150);
      setTimeout(look, 0);
    }, true);
  }
  const stage = root.document && root.document.getElementById("game");
  if (stage) keepPlace(stage);

  // Arrow keys on a board of squares: the whole board is one stop for Tab, and the arrows, Home and End move inside it. Squares
  // that are switched off are stepped over. If there is nothing more that way, ← and → go on along the next row, so every square
  // can be reached. Works out the rows from where the squares are, and starts afresh when a new board is drawn.
  function boardKeys(board) {
    const squares = () => [...board.querySelectorAll("button")];
    const usable = (b) => b && !b.disabled;
    function oneStop(at) {
      const all = squares();
      const stop = usable(at) ? at : all.find((b) => b.tabIndex === 0 && usable(b)) || all.find(usable);
      for (const b of all) b.tabIndex = b === stop ? 0 : -1;
    }
    board.addEventListener("focusin", (e) => oneStop(e.target));
    board.addEventListener("keydown", (e) => {
      if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
      const all = squares();
      const at = all.indexOf(e.target);
      const by = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -2, ArrowDown: 2, Home: 0, End: 0 }[e.key];
      if (at < 0 || by === undefined) return;
      e.preventDefault();
      const wide = all.filter((b) => b.offsetTop === all[0].offsetTop).length;
      const row = Math.floor(at / wide) * wide;
      let to;
      if (e.key === "Home") to = all.slice(row, row + wide).find(usable);
      else if (e.key === "End") to = all.slice(row, row + wide).reverse().find(usable);
      else {
        const step = by % 2 ? by : (by / 2) * wide;
        for (let i = at + step; i >= 0 && i < all.length && !to; i += step) if (usable(all[i])) to = all[i];
      }
      if (to) to.focus();
    });
    new MutationObserver(() => oneStop(board.contains(document.activeElement) ? document.activeElement : null))
      .observe(board, { childList: true, subtree: true, attributes: true, attributeFilter: ["disabled"] });
    board.setAttribute("data-keys", "arrows");
    oneStop();
    return board;
  }

  // Puzzle of the day: the same puzzle for everyone on the same day (from the date on this device; no
  // accounts, nothing sent). Each game and size gets its own puzzle; a new one comes at midnight.
  const today = () => {
    const d = new Date();
    return d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate();
  };
  const dailyRand = (game, size) => root.GamesLogic.seeded(today() * 97 + [...String(game)].reduce((n, ch) => n * 31 + ch.charCodeAt(0), size) % 1000003);
  const DAILY_NOTE = "📅 Today's puzzle! Everyone gets this same one, so compare with friends. A new one comes tomorrow.";

  root.GamesUI = { el, rand, sleep, starsText, say, celebrate, celebrations, inSight, playBox, boardKeys, today, dailyRand, DAILY_NOTE };
})(typeof window !== "undefined" ? window : undefined);
