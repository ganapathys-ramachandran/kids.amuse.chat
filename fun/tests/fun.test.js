// Node tests for the Fun chats: node --test tests/fun.test.js
"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const L = require("../site/js/fun-logic.js");
const JOKES = require("../site/js/data-jokes.js");
const TRIVIA = require("../site/js/data-trivia.js");
const FIBS = require("../site/js/data-fibs.js");
const PIECES = require("../site/js/data-story-pieces.js");
const PLANS = require("../site/js/data-story-plans.js");

function seeded(seed) {
  let s = seed * 7919; // small seeds would all start with a small number
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}

// What's in the tables (lengths, faces, repeats, kind words) is checked by tools/check_project.py.
test("groups are the buttons: they come from the table, in order, and fit on one", () => {
  assert.deepEqual(L.groups([{ k: "b" }, { k: "a" }, { k: "b" }], "k"), ["b", "a"]);
  for (const [rows, key] of [[JOKES, "kind"], [TRIVIA, "topic"]]) {
    const g = L.groups(rows, key);
    assert.ok(g.length >= 4 && g.length <= 9, String(g));
  }
});

test("dealing: everything once before anything twice, never the same twice in a row", () => {
  for (let seed = 1; seed < 60; seed++) {
    const deal = L.dealer(JOKES, "kind", seeded(seed));
    const all = JOKES.map(() => deal(null));
    assert.equal(new Set(all).size, JOKES.length);
    assert.notEqual(deal(null), all[all.length - 1]);
    const food = Array.from({ length: 40 }, () => deal("🥞 Food"));
    assert.ok(food.every((j, i) => j.kind === "🥞 Food" && j !== food[i - 1]));
  }
  const one = L.dealer([{ k: "a" }], "k", Math.random);
  assert.ok(one("a") && one("a"), "a single row still works");
});

test("a joke's steps end on the punchline, and a knock knock has three", () => {
  for (const j of JOKES) {
    const s = L.jokeSteps(j);
    assert.equal(s.length, L.isKnock(j) ? 3 : 2);
    assert.deepEqual(s[s.length - 1], { say: j.punch, reply: null });
    assert.ok(s.slice(0, -1).every((x) => x.reply));
  }
});

test("a question keeps all its answers, in a different order each time", () => {
  const places = new Set();
  for (let seed = 1; seed < 60; seed++) {
    const q = L.question(TRIVIA[0], seeded(seed));
    assert.deepEqual([...q.options].sort(), [TRIVIA[0].right, TRIVIA[0].wrong1, TRIVIA[0].wrong2].sort());
    places.add(q.options.indexOf(q.right));
  }
  assert.equal(places.size, 3);
});

test("two truths and a fib: the number always points at the made-up one", () => {
  const places = new Set();
  for (let seed = 1; seed < 60; seed++) {
    for (const row of FIBS) {
      const f = L.fibs(row, seeded(seed));
      assert.equal(f.lines[f.fib - 1], row.fib);
      assert.equal(new Set(f.lines).size, 3);
      places.add(f.fib);
    }
  }
  assert.equal(places.size, 3);
});

test("of the day: the same all day, different tomorrow, and everything gets its turn", () => {
  assert.equal(L.dayNumber(new Date(2026, 0, 1, 0, 5)), L.dayNumber(new Date(2026, 0, 1, 23, 55)));
  assert.equal(L.dayNumber(new Date(2026, 0, 2)) - L.dayNumber(new Date(2026, 0, 1)), 1);
  for (const rows of [JOKES, TRIVIA, [1, 2, 3, 4, 5, 6, 7], [1]]) {
    const start = L.dayNumber(new Date(2026, 11, 27));
    assert.equal(new Set(rows.map((_, i) => L.ofTheDay(rows, start + i))).size, rows.length);
    assert.ok(L.ofTheDay(rows, -3) !== undefined);
  }
});

test("names go into a story, with a capital at the start of a sentence", () => {
  const names = { hero: "Kutti", helper: "the crow" };
  assert.equal(L.fill("{hero} saw {helper}. {helper} waved.", names), "Kutti saw the crow. The crow waved.");
  assert.equal(L.fill('"Hi!" said {helper}. *Boo!* {helper} ran.', names), '"Hi!" said the crow. *Boo!* The crow ran.');
});

test("every story anybody can make is complete, with no name missing and no part too long", () => {
  const of = (kind) => PIECES.filter((p) => p.kind === kind);
  let count = 0;
  for (const hero of of("hero")) for (const place of of("place")) for (const trouble of of("trouble")) for (const helper of of("helper")) {
    for (const plan of PLANS.filter((p) => p.trouble === trouble.id)) for (const ending of of("ending")) {
      const parts = L.story({ hero, place, trouble, helper, plan, ending });
      assert.equal(parts.length, 6);
      for (const p of parts) assert.ok(p.length <= 330 && !/[{}]|undefined/.test(p), p);
      count++;
    }
  }
  assert.ok(count >= 3000, `${count} stories`);
});
