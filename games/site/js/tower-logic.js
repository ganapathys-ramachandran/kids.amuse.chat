// Dosai tower: the rules, the hint and the stars, without a page. A state is three plates, each a list of dosai sizes from the bottom up (1 is the smallest).
(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.TowerLogic = api;
})(typeof window !== "undefined" ? window : this, function () {
  "use strict";
  const LEVELS = { tiny: { label: "🌰 2", many: 2 }, easy: { label: "🌱 3", many: 3 }, mid: { label: "🌿 4", many: 4 }, full: { label: "🌳 5", many: 5 } };
  const GOAL = 2;

  const newGame = (many) => [Array.from({ length: many }, (_, i) => many - i), [], []];
  const top = (plate) => plate[plate.length - 1];
  const can = (s, from, to) => from !== to && s[from].length > 0 && (!s[to].length || top(s[from]) < top(s[to]));
  const move = (s, from, to) => s.map((p, i) => (i === from ? p.slice(0, -1) : i === to ? p.concat(top(s[from])) : p.slice()));
  const count = (s) => s[0].length + s[1].length + s[2].length;
  const done = (s) => s[GOAL].length === count(s);

  // The way on, from anywhere: from the biggest down, a dosai that isn't where it should be has to go there, and all smaller ones must
  // wait on the third plate. The last such dosai is the one to move now; left is how many moves it takes from here.
  function plan(s) {
    let want = GOAL;
    let next = null;
    let left = 0;
    for (let size = count(s); size > 0; size--) {
      const at = s.findIndex((p) => p.includes(size));
      if (at === want) continue;
      next = { size, from: at, to: want };
      left += 2 ** (size - 1);
      want = 3 - at - want;
    }
    return { next, left };
  }
  const fewest = (many) => 2 ** many - 1;
  const stars = (moves, many) => (moves <= fewest(many) ? 3 : moves <= fewest(many) * 1.6 ? 2 : 1);

  return { LEVELS, GOAL, newGame, top, can, move, done, plan, fewest, stars };
});
