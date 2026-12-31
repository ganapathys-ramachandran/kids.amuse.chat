// A quick game on the front page (user, 2026-12-31: "have a random game" where the ball drop was): one of five, by chance, and
// "Another game" gives a different one. It waits while the New Year ball drop shows. No clock to beat, no losing. Nothing is stored or sent.
// The same file is on kids.amuse.chat (home/js) and amuse.chat (site/static/js): change both.
(function (root) {
  "use strict";

  const LOOKALIKES = [["🙂", "🙃"], ["🍎", "🍅"], ["🐰", "🐭"], ["🌕", "🌝"], ["🍋", "🍌"], ["🐢", "🐸"], ["🐻", "🐶"], ["🌻", "🌼"], ["⚽", "🏐"], ["🚗", "🚕"]];
  const FACES = ["🐘", "🚀", "🌈", "🍉", "🎈", "🦋", "🥁", "🐙", "🌵", "⛵"];

  function shuffled(list, random) {
    const out = [...list];
    for (let i = out.length - 1; i > 0; i--) { const j = Math.floor(random() * (i + 1)); [out[i], out[j]] = [out[j], out[i]]; }
    return out;
  }

  // Each game: { title, size, cell(i): { text, label?, off? }, tap(i): what to say, done() }. No page in here, so the tests can play them.
  const GAMES = {
    odd(random) {
      const rounds = shuffled(LOOKALIKES, random).slice(0, 5).map((two) => ({ two: shuffled(two, random), at: Math.floor(random() * 12) }));
      let n = 0;
      const now = () => rounds[Math.min(n, rounds.length - 1)];
      return {
        title: "One is different. Can you spot it?", size: 12,
        cell: (i) => ({ text: now().two[i === now().at ? 1 : 0] }),
        tap(i) { if (i !== now().at) return "Not that one. Look again!"; n++; return n < rounds.length ? `Good eyes! ${n} of ${rounds.length}` : "Five out of five. Eagle eyes!"; },
        done: () => n >= rounds.length,
      };
    },

    pairs(random) {
      const cards = shuffled(shuffled(FACES, random).slice(0, 4).reduce((all, f) => [...all, f, f], []), random);
      const found = new Set();
      let up = [];
      return {
        title: "Find the four pairs", size: 8,
        cell: (i) => (found.has(i) || up.includes(i) ? { text: cards[i], off: found.has(i) } : { text: "?", label: `Card ${i + 1}, face down` }),
        tap(i) {
          if (found.has(i) || (up.length === 1 && up[0] === i)) return "";
          if (up.length === 2) up = []; // the two that didn't match turn over at the next tap: nobody has to hurry
          up.push(i);
          if (up.length < 2) return "Where's the other one?";
          if (cards[up[0]] !== cards[up[1]]) return "Not a pair. Remember them!";
          up.forEach((c) => found.add(c)); up = [];
          return found.size === cards.length ? "All four pairs. What a memory!" : "A pair!";
        },
        done: () => found.size === cards.length,
      };
    },

    star(random) {
      let at = Math.floor(random() * 12), caught = 0;
      return {
        title: "Catch the star eight times", size: 12,
        cell: (i) => (i === at ? { text: caught < 8 ? "⭐" : "🌟", label: "The star" } : { text: "", label: "Empty sky" }),
        tap(i) {
          if (i !== at) return "Missed! It's still up there.";
          caught++;
          if (caught === 8) return "Eight stars. The sky says thank you!";
          at = (at + 1 + Math.floor(random() * 11)) % 12; // always somewhere else
          return `Caught ${caught}!`;
        },
        done: () => caught >= 8,
      };
    },

    order(random) {
      const numbers = shuffled([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12], random);
      let next = 1;
      return {
        title: "Tap 1 to 12, in order", size: 12,
        cell: (i) => ({ text: String(numbers[i]), off: numbers[i] < next }),
        tap(i) {
          if (numbers[i] < next) return "";
          if (numbers[i] !== next) return `Where's ${next}?`;
          next++;
          return next > 12 ? "One to twelve, all in a row!" : `Now ${next}`;
        },
        done: () => next > 12,
      };
    },

    guess(random) {
      const secret = 1 + Math.floor(random() * 16);
      let low = 1, high = 16, tries = 0, found = false;
      return {
        title: "I'm thinking of a number. Guess it!", size: 16,
        cell: (i) => ({ text: String(i + 1), off: i + 1 < low || i + 1 > high }),
        tap(i) {
          const n = i + 1;
          if (n < low || n > high) return "";
          tries++;
          if (n === secret) { found = true; low = high = n; return tries === 1 ? "First try! Can you read minds?" : `Yes, ${n}! You got it in ${tries}.`; }
          if (n < secret) { low = n + 1; return `Bigger than ${n}`; }
          high = n - 1;
          return `Smaller than ${n}`;
        },
        done: () => found,
      };
    },
  };

  /** A game by chance, never the one just played. */
  function pick(random, before) {
    const names = Object.keys(GAMES).filter((name) => name !== before);
    return names[Math.floor(random() * names.length)];
  }

  function start(doc) {
    const card = doc.querySelector(".quick");
    if (!card) return;
    const part = (name) => card.querySelector(`.quick-${name}`);
    const board = part("board");
    let name = "", game = null;

    function draw() {
      while (board.children.length > game.size) board.removeChild(board.lastChild);
      while (board.children.length < game.size) { const b = doc.createElement("button"); b.type = "button"; board.appendChild(b); }
      [...board.children].forEach((b, i) => { // the same buttons all through a game, so a keyboard never loses its place
        const { text, label, off } = game.cell(i);
        b.textContent = text;
        if (label) b.setAttribute("aria-label", label); else b.removeAttribute("aria-label");
        b.setAttribute("aria-disabled", String(Boolean(off || game.done())));
        b.classList.toggle("is-off", Boolean(off));
      });
      card.classList.toggle("is-won", game.done());
    }
    function deal() {
      name = pick(Math.random, name);
      game = GAMES[name](Math.random);
      part("title").textContent = game.title;
      part("news").textContent = "";
      draw();
    }
    board.addEventListener("click", (event) => {
      const at = [...board.children].indexOf(event.target);
      if (at < 0 || game.done()) return;
      const said = game.tap(at);
      if (said) part("news").textContent = game.done() ? `🎉 ${said}` : said;
      draw();
    });
    part("next").addEventListener("click", deal);
    deal();

    const ball = doc.querySelector(".ball-drop");
    const turn = () => { card.hidden = Boolean(ball && !ball.hidden); };
    if (ball) new root.MutationObserver(turn).observe(ball, { attributes: true, attributeFilter: ["hidden"] }); // the ball drop goes by itself; the game takes its place
    turn();
  }

  if (typeof module !== "undefined" && module.exports) module.exports = { GAMES, LOOKALIKES, FACES, pick };
  else start(root.document);
})(typeof window !== "undefined" ? window : undefined);
