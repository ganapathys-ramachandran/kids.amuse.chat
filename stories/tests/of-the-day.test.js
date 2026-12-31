// Node tests for the 📅 proverb of the day: node --test tests/of-the-day.test.js
const test = require("node:test");
const assert = require("node:assert/strict");
const D = require("../site/js/of-the-day.js");

// A page with one list per argument: a number of cards, or the addresses of its stories.
function fakePage(...lists) {
  const made = lists.map((list) => (Array.isArray(list) ? list : Array.from({ length: list }, (_, i) => `story-${i}/`)).map((href, i) => {
    const classes = new Set(i === 0 ? ["today"] : []);
    return {
      classList: { toggle: (c, on) => (on ? classes.add(c) : classes.delete(c)), has: (c) => classes.has(c), contains: (c) => classes.has(c) },
      querySelector: () => ({ getAttribute: () => href }),
    };
  }));
  return { doc: { querySelectorAll: () => made.map((children) => ({ children })) }, made };
}
const showing = (items) => items.map((it, i) => (it.classList.has("today") ? i : -1)).filter((i) => i >= 0);

test("the day number is the calendar date, not the clock time", () => {
  assert.equal(D.dayNumber(new Date(2026, 11, 7, 0, 1)), D.dayNumber(new Date(2026, 11, 7, 23, 59)));
  assert.equal(D.dayNumber(new Date(2026, 11, 8)) - D.dayNumber(new Date(2026, 11, 7)), 1);
  assert.equal(D.dayNumber(new Date(2027, 0, 1)) - D.dayNumber(new Date(2026, 11, 31)), 1, "across the new year");
});

test("each day picks one proverb, and they all come round in turn", () => {
  const seen = new Set();
  for (let day = 20000; day < 20016; day++) seen.add(D.pick(day, 16));
  assert.equal(seen.size, 16);
  assert.equal(D.pick(5, 0), -1, "no proverbs, no pick");
});

test("exactly one card of each list shows: today's", () => {
  const { doc, made } = fakePage(16, ["a/", "b/", "c/"]);
  const date = new Date(2026, 11, 7);
  const chosen = D.show(doc, date);
  assert.deepEqual(chosen, [D.pick(D.dayNumber(date), 16), D.pick(D.dayNumber(date), 3)]);
  assert.deepEqual(made.map(showing), chosen.map((c) => [c]));
});

test("tomorrow shows a different proverb", () => {
  const a = D.show(fakePage(16).doc, new Date(2026, 11, 7));
  const b = D.show(fakePage(16).doc, new Date(2026, 11, 8));
  assert.notDeepEqual(a, b);
});

test("the proverb and tonight's story are never the same story", () => {
  const proverbs = ["a/", "b/", "c/", "d/", "e/"], bedtime = ["b/", "x/", "d/"];
  for (let d = 1; d <= 30; d++) {
    const [p, t] = D.show(fakePage(proverbs, bedtime).doc, new Date(2027, 0, d));
    assert.notEqual(proverbs[p], bedtime[t], `day ${d}`);
  }
});

test("Another one goes through every story in turn, but never today's proverb", () => {
  const items = fakePage(["a/", "b/", "c/", "d/"]).made[0]; // "a/" shows
  assert.deepEqual([1, 2, 3, 4].map(() => (D.another(items, "c/"), showing(items)[0])), [1, 3, 0, 1]);
  assert.deepEqual([1, 2].map(() => (D.another(items, null), showing(items)[0])), [2, 3], "with no proverb on the page");
});

test("a story picked with Another one is still there when the phone was only put down", () => {
  const { doc, made } = fakePage(["p/"], ["a/", "b/", "c/"]);
  const heard = {};
  doc.addEventListener = (type, go) => (heard[type] = go);
  D.keepUp(doc, () => new Date(2026, 11, 31, 20, 0));
  D.another(made[1], "p/");
  const picked = showing(made[1]);
  heard.visibilitychange();
  assert.deepEqual(showing(made[1]), picked);
});

test("with no card list on the page, or an empty one, nothing breaks", () => {
  assert.deepEqual(D.show(fakePage().doc, new Date()), []);
  assert.deepEqual(D.show(fakePage(0).doc, new Date()), [-1]);
});

test("a page left open overnight shows the new day's cards when somebody comes back to it", () => {
  const { doc, made } = fakePage(16);
  const heard = {};
  doc.addEventListener = (type, go) => (heard[type] = go);
  let date = new Date(2026, 11, 31, 21, 0);
  D.keepUp(doc, () => date);
  const evening = showing(made[0]);
  date = new Date(2027, 0, 1, 7, 0);
  doc.hidden = true;
  heard.visibilitychange();
  assert.deepEqual(showing(made[0]), evening, "nobody is looking");
  doc.hidden = false;
  heard.visibilitychange();
  assert.deepEqual(showing(made[0]), [D.pick(D.dayNumber(date), 16)]);
  assert.notDeepEqual(showing(made[0]), evening);
});
