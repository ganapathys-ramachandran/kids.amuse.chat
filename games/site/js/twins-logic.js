// Spot the difference: two copies of a picture from Mixed-up picture (js/jigsaw-logic.js), and a few things that are not the same. The rules without a page.
(function (root) {
  "use strict";
  const LEVELS = Object.freeze({
    easy: { label: "🌱 3", count: 3, kinds: ["gone", "other"] },
    mid: { label: "🌿 4", count: 4, kinds: ["gone", "other", "small"] },
    full: { label: "🌳 5", count: 5, kinds: ["gone", "other", "small", "turned"] },
  });

  // What may stand there instead. Never the thing itself, and never something that looks almost the same.
  const OTHER = Object.freeze({
    "☀️": "🌙", "☁️": "🪁", "🦜": "🦉", "🌴": "🌲", "🏠": "🏰", "🌳": "🌵", "🐄": "🐑", "🌻": "🌹", "🐓": "🦆",
    "⛵": "🚢", "🐬": "🐢", "🐠": "🐙", "🐳": "🚢", "🐡": "🐸", "🐙": "🐢", "🐚": "⭐", "🦀": "🐌", "🐟": "🎈",
    "🌈": "🎈", "🐝": "🐦", "🦋": "🪁", "🌷": "🍄", "🐇": "🦔", "🐌": "🐢", "🐞": "🐛",
    "🌍": "🌞", "⭐": "🎈", "🪐": "🌍", "☄️": "🎈", "🚀": "🎡", "🛸": "🚁", "👽": "🤖", "🌙": "🌞",
    "🌤️": "🌧️", "🐦": "🦋", "🌲": "🌴", "🍉": "🍓", "🧺": "🎁", "🍕": "🧁", "🥭": "🍇", "🐜": "🐞", "🍌": "🍎",
    "🌧️": "🌞", "🎈": "🪁", "🏫": "🏰", "🏥": "🏰", "🚌": "🚜", "🚦": "🌵", "🚲": "🛴",
    "🦅": "🎈", "🏔️": "🌋", "⛰️": "🏰", "🐑": "🐄", "🚂": "🚌", "🐐": "🐇",
    "🎆": "🪁", "🏮": "🎈", "🐘": "🐪", "🥁": "🎺", "🪔": "🎂", "🌼": "🍄",
    "🪁": "🦅", "⛱️": "🧺", "🥥": "🍉", "🐒": "🐼", "🐅": "🐘", "🐍": "🐞", "🦚": "🐓", "🐊": "🦓",
    "❄️": "⭐", "🦉": "🦜", "⛄": "🐻", "🐧": "🐇", "🛷": "🚲", "🦊": "🐼",
    "🎉": "🌈", "🎁": "🧺", "🎂": "🍦", "🎺": "🥁", "🧁": "🍌", "🐈": "🐢", "🍓": "🍉",
  });
  // Things that face one way, so turning them round shows.
  const FACES = Object.freeze(["🐄", "🐓", "🐳", "🐬", "🐠", "🐟", "🐇", "🐌", "🐑", "🐐", "🚂", "🚌", "🚲", "🚀", "🐘", "🐅", "🐈"]);

  const cellOf = ([, x, y, size]) => 3 * Math.min(2, Math.floor((y - size / 2) / 40)) + Math.floor(x / 40);

  /**
   * Two pictures: sides[0] and sides[1] are lists of { cell, what, x, y, size, turned }, one for each ninth of the picture (`what` is null where nothing is).
   * `changes` tells what is not the same: { cell, kind, side, was, now }, where `side` is the picture that was changed.
   */
  function make(things, level, rand) {
    const { count, kinds } = LEVELS[level];
    const pick = (list) => list[Math.floor(rand() * list.length)];
    const plain = things.map((t) => ({ cell: cellOf(t), what: t[0], x: t[1], y: t[2], size: t[3], turned: false })).sort((a, b) => a.cell - b.cell);
    const sides = [plain.map((t) => ({ ...t })), plain.map((t) => ({ ...t }))];
    const cells = plain.map((t) => t.cell);
    for (let i = cells.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      [cells[i], cells[j]] = [cells[j], cells[i]];
    }
    const changes = cells.slice(0, count).map((cell, i) => {
      const side = rand() < 0.5 ? 0 : 1;
      const thing = sides[side][cell];
      const can = kinds.filter((k) => k !== "turned" || FACES.includes(thing.what));
      const kind = i === 0 && can.includes("turned") ? "turned" : pick(can);
      if (kind === "gone") thing.what = null;
      else if (kind === "other") thing.what = OTHER[thing.what];
      else if (kind === "small") thing.size = Math.round(thing.size * 0.6);
      else thing.turned = true;
      return { cell, kind, side, was: plain[cell].what, now: thing.what };
    });
    return { sides, changes };
  }

  /** Which change a tap at x, y (0 to 120) finds, or null. A big thing may stick out of its ninth, so its whole box counts. */
  function changeAt({ sides, changes }, x, y) {
    const cell = 3 * Math.min(2, Math.floor(y / 40)) + Math.min(2, Math.floor(x / 40));
    const inBox = ({ x: cx, y: foot, size }) => Math.abs(x - cx) <= size / 2 + 2 && y <= foot + 4 && y >= foot - size - 2;
    return changes.find((c) => c.cell === cell) || changes.find((c) => inBox(sides[1 - c.side][c.cell])) || null;
  }

  function tell({ kind, was, now }) {
    if (kind === "gone") return `Only one picture has the ${was}!`;
    if (kind === "other") return `${was} in one, and ${now} in the other!`;
    if (kind === "small") return `One ${was} is smaller!`;
    return `One ${was} has turned round!`;
  }

  const api = { LEVELS, OTHER, FACES, cellOf, make, changeAt, tell };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.TwinsLogic = api;
})(typeof window !== "undefined" ? window : undefined);
