// Pure logic for the Flip book: pages of strokes, what shows on each, and how they play. No DOM, no storage.
// A page is a list of marks, oldest first: a line { colour, points }, a sticker { sticker, at } (both with a size), { wipe: true } for an
// empty page, or { copy: [marks] } from the page before. ↩️ takes the last one off, whichever it is.
// Places are in paper units: the paper is W wide and H high on every screen.
(function (root) {
  "use strict";
  const W = 300;
  const H = 200;
  const PAGES = 8;
  const LINE = 5;
  const RUBBER = 18; // the eraser is wider than the pencil
  const STICKER = 40;
  const SIZES = { Small: 1, Big: 2, Giant: 3.2 }; // how many times bigger a line, the eraser or a sticker is
  // Milliseconds a page stays. Never quicker: pages that go light and dark faster than three times a second can make some people ill.
  const SPEEDS = { fast: 200, slow: 420 };
  const ROUNDS = 6; // then it rests, on its own
  const STICKERS = ["⚽", "🐟", "🦋", "🚗", "🚀", "🐘", "🌞", "🦆", "⭐", "🎈"];
  const IDEAS = [ // short: two lines on a small phone
    "⚽ A ball: high, low, then up again!",
    "🌞 The sun, a little higher on every page.",
    "🐟 A fish swims across, bit by bit.",
    "🌱 A seed. A sprout. A leaf. A flower!",
    "🙂 A face: eyes open, eyes shut. It blinks!",
    "🎈 A balloon goes up, up… and off the page.",
    "🐛 A worm: long, short, long. It crawls!",
    "🍪 A biscuit: one more bite on each page.",
    "🌧️ Rain! Drops a bit lower on every page.",
    "🚀 3, 2, 1… a rocket leaves the ground.",
    "🦋 Small, then big, then giant: it's coming!",
    "👋 A hand waves: left, right, left, right.",
    "⛄ Snow falls, and a snowman grows.",
  ];

  const book = () => Array.from({ length: PAGES }, () => []);

  /** The marks that show on a page: copies opened up, nothing from before the last wipe. */
  function shown(page) {
    const out = [];
    for (const m of page) {
      if (m.wipe) out.length = 0;
      else if (m.copy) out.push(...m.copy);
      else out.push(m);
    }
    return out;
  }
  const isEmpty = (page) => !shown(page).some((m) => m.sticker || m.colour);
  /** Numbers of the pages with something on them: an empty page is skipped, so a film never blinks. */
  const filled = (pages) => pages.map((p, i) => (isEmpty(p) ? -1 : i)).filter((i) => i >= 0);
  /** Put what is on page `n - 1` on page `n`. False if there is nothing to copy. */
  function copyBefore(pages, n) {
    if (n < 1 || isEmpty(pages[n - 1])) return false;
    pages[n].push({ copy: shown(pages[n - 1]) });
    return true;
  }

  /** 👀 Show me: a ball crosses the paper in two bounces, and goes flat when it lands. */
  function sample() {
    const round = (cx, cy, rx, ry) => Array.from({ length: 25 }, (_, k) => [cx + rx * Math.cos((k * Math.PI) / 12), cy + ry * Math.sin((k * Math.PI) / 12)]);
    return Array.from({ length: PAGES }, (_, i) => {
      const up = Math.abs(Math.cos((i * Math.PI) / 4)); // 1 at the top, 0 on the ground
      const flat = up < 0.01;
      const x = 34 + i * 33;
      const y = 160 - (flat ? 15 : 22) - up * 100;
      return [
        { colour: "#2f9e44", points: [[8, 166], [292, 166]] },
        { colour: "#e03131", points: round(x, y, flat ? 28 : 21, flat ? 14 : 21) },
        { colour: "#212529", points: [[x - 7, y - 4], [x - 7, y - 3]] },
        { colour: "#212529", points: [[x + 7, y - 4], [x + 7, y - 3]] },
      ];
    });
  }

  const api = { W, H, PAGES, LINE, RUBBER, STICKER, SIZES, SPEEDS, ROUNDS, STICKERS, IDEAS, book, shown, isEmpty, filled, copyBefore, sample };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.FlipLogic = api;
})(typeof window !== "undefined" ? window : undefined);
