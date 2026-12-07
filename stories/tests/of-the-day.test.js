// Node tests for the 📅 proverb of the day: node --test tests/of-the-day.test.js
const test = require("node:test");
const assert = require("node:assert/strict");
const D = require("../site/js/of-the-day.js");

function fakeList(n) {
  const items = Array.from({ length: n }, (_, i) => {
    const classes = new Set(i === 0 ? ["today"] : []);
    return { classList: { toggle: (c, on) => (on ? classes.add(c) : classes.delete(c)), has: (c) => classes.has(c) } };
  });
  const doc = { querySelector: (sel) => (sel === ".potd-list" ? { children: items } : null) };
  return { doc, items };
}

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

test("exactly one card shows: today's", () => {
  const { doc, items } = fakeList(16);
  const date = new Date(2026, 11, 7);
  const chosen = D.show(doc, date);
  assert.equal(chosen, D.pick(D.dayNumber(date), 16));
  assert.deepEqual(items.map((it, i) => it.classList.has("today") ? i : -1).filter((i) => i >= 0), [chosen]);
});

test("tomorrow shows a different proverb", () => {
  const a = D.show(fakeList(16).doc, new Date(2026, 11, 7));
  const b = D.show(fakeList(16).doc, new Date(2026, 11, 8));
  assert.notEqual(a, b);
});

test("with no card list on the page, nothing happens", () => {
  assert.equal(D.show({ querySelector: () => null }, new Date()), -1);
});
