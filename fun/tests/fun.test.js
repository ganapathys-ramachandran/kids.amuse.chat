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
    assert.ok(g.length >= 4 && g.length <= 10, String(g)); // ten just fit a 375x553 phone: look at one before adding more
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
  const [heroes, places, troubles, helpers, endings] = ["hero", "place", "trouble", "helper", "ending"].map(of);
  // A part depends only on the names in it, so every part with every set of names covers every story.
  for (const hero of heroes) for (const place of places) for (const helper of helpers) {
    const names = { hero: hero.name, place: place.name, helper: helper.name };
    for (const row of [hero, place, ...troubles, helper, ...PLANS, ...endings]) {
      const p = L.fill(row.text, names);
      assert.ok(p.length <= 330 && !/[{}]|undefined/.test(p), p);
    }
  }
  assert.equal(L.story({ hero: heroes[0], place: places[0], trouble: troubles[0], helper: helpers[0], plan: PLANS[0], ending: endings[0] }).length, 6);
  const count = heroes.length * places.length * helpers.length * PLANS.length * endings.length;
  assert.ok(count >= 200000, `${count} stories`);
});

test("a hand of cards: all different, in the table's order, and everything turns up before anything comes back", () => {
  const cards = [..."abcdefghijklm"];
  let seed = 5;
  const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const deal = L.hand(cards, 6, rand);
  const hands = [deal(), deal(), deal()];
  for (const h of hands) assert.deepEqual(h, [...new Set(h)].sort(), "different, in order");
  for (const h of hands) assert.equal(h.length, 6);
  assert.equal(new Set(hands.slice(0, 2).flat()).size, 12, "two hands, nothing twice");
  assert.equal(new Set(hands.flat()).size, 13, "the last one comes in the third");
  assert.deepEqual(L.hand(["a", "b"], 6, rand)(), ["a", "b"], "a short list is all there is");
});

test("the kitchen keeps its promise: the eight recipes on the first screen need no stove, and the ones that cook come after", () => {
  const KITCHEN = require("../site/js/data-kitchen.js");
  assert.match(KITCHEN[0].say, /These need no stove\. The ones you cook are under 🔽/);
  const PAGE = +/const PAGE = (\d+);/.exec(require("node:fs").readFileSync(require("node:path").join(__dirname, "../site/js/guide.js"), "utf8"))[1];
  const topics = L.groups(KITCHEN, "topic").filter((t) => t !== "hello" && t !== "bye");
  const cooks = (t) => KITCHEN.some((r) => r.topic === t && /🧑‍🍳[^|]*\b(steam|bake|oven|pan|grill|fry|toast|toaster)\b/i.test(r.say));
  assert.deepEqual(topics.map(cooks), topics.map((_, i) => i >= PAGE && !/Onigiri/.test(topics[i])), "onigiri starts with rice that's cooked already, but it must be warm");
});

test("no chilli in the experiments: its powder hurts in the eyes, and a sign on a button is a shopping list for a child who can't read", () => {
  const TRYIT = require("../site/js/data-tryit.js");
  for (const r of TRYIT) assert.doesNotMatch(r.topic + r.tap, /🌶/u, r.topic);
  assert.match(TRYIT.find((r) => /Running pepper/.test(r.topic)).say, /ground black pepper \(not chilli!\)/);
});

test("the shadow show is safe in a dark room, and every animal is more than a shape", () => {
  const SHADOWS = require("../site/js/data-shadows.js");
  const hello = SHADOWS.filter((r) => r.topic === "hello");
  assert.equal(hello.length, 1, "one hello, then the choices");
  for (const rule of [/clear the floor/, /never shine it in anybody's eyes/, /no candles or hot lamps/]) assert.match(hello[0].say, rule);
  for (const t of L.groups(SHADOWS, "topic").filter((t) => t !== "hello" && t !== "bye")) {
    assert.ok(SHADOWS.filter((r) => r.topic === t).length >= 3, `${t}: how to hold your hands, make it move, then something to do with it`);
  }
});

test("Guess my animal: every animal is found, and one wrong answer doesn't spoil the game", () => {
  const ROWS = require("../site/js/data-animals.js");
  const QUESTIONS = require("../site/js/data-animal-questions.js");
  const animals = L.animals(ROWS);
  const ids = QUESTIONS.map((q) => q.id);
  assert.equal(new Set(ids).size, ids.length);
  for (const r of ROWS) {
    const used = [...r.yes.split(" "), ...r.maybe.split(" ").filter((x) => x !== "-")];
    assert.equal(new Set(used).size, used.length, `${r.name}: a question is there twice`);
    for (const id of used) assert.ok(ids.includes(id), `${r.name}: no question "${id}"`);
    assert.match(r.name, /^an? [a-z]+$/);
  }
  for (const id of ids) assert.ok(animals.some((a) => a.is(id) === "yes") && animals.some((a) => a.is(id) === "no"), `"${id}" tells nothing`);

  // Plays as guess.js does: 14 questions at most, then three guesses, each after up to three more questions.
  const play = (animal, rand, slip) => {
    const g = L.guesser(animals, QUESTIONS, rand);
    let asked = 0;
    let most = 14;
    for (let guess = 1; guess <= 3; guess++) {
      for (let id; asked < most && g.top().p < 0.75 && (id = g.ask(asked < 3 ? 3 : 1)); asked++) {
        const is = animal.is(id);
        const honest = is === "maybe" ? (rand() < 0.5 ? "yes" : "no") : is;
        g.heard(id, asked === slip ? (honest === "yes" ? "no" : "yes") : honest);
      }
      if (g.top().animal === animal) return { guess, asked };
      g.not(g.top().animal);
      most = asked + 3;
    }
    return { guess: 9, asked };
  };
  const rand = seeded(5);
  const score = (slips) => {
    const all = animals.map((a) => [a.name, Array.from({ length: 40 }, () => play(a, rand, slips ? Math.floor(rand() * 5) : -1))]);
    const games = all.flatMap((x) => x[1]);
    return { found: games.filter((g) => g.guess < 9).length / games.length, first: games.filter((g) => g.guess === 1).length / games.length,
      asked: games.reduce((n, g) => n + g.asked, 0) / games.length, worst: all.map(([n, gs]) => [gs.filter((g) => g.guess < 9).length / 40, n]).sort((a, b) => a[0] - b[0]).slice(0, 5) };
  };
  const honest = score(false);
  const slipped = score(true);
  if (process.env.SHOW) console.log(honest, slipped);
  assert.ok(honest.found > 0.97 && honest.first > 0.75 && honest.asked < 11, JSON.stringify(honest));
  assert.ok(honest.worst[0][0] >= 0.8, `hard to find: ${JSON.stringify(honest.worst)}`);
  assert.ok(slipped.found > 0.7, JSON.stringify(slipped));
});

test("Guess my animal: when the child guesses, the secret always still fits, and the questions narrow it down", () => {
  const QUESTIONS = require("../site/js/data-animal-questions.js");
  const animals = L.animals(require("../site/js/data-animals.js"));
  const rand = seeded(11);
  for (const secret of animals) {
    const g = L.guesser(animals, QUESTIONS, rand);
    const heard = [];
    for (let ids; heard.length < 12 && g.could(heard).length > 1 && (ids = g.choices(4)).length;) {
      assert.ok(ids.length <= 4 && new Set(ids).size === ids.length && !ids.some((id) => heard.some((h) => h[0] === id)), String(ids));
      const a = secret.is(ids[0]);
      heard.push([ids[0], a]);
      g.heard(ids[0], a === "maybe" ? "unsure" : a);
      assert.ok(g.could(heard).includes(secret), `${secret.name} after ${JSON.stringify(heard)}`);
    }
    assert.ok(g.could(heard).length <= 8, `${secret.name}: ${g.could(heard).length} left`);
  }
});

test("Put on a show: plenty to choose from, short enough for a button, and no joke that only a food can tell", () => {
  const JOKES = require("../site/js/data-jokes.js");
  const { jokes, knocks } = L.stage(JOKES);
  assert.ok(jokes.length >= 30 && knocks.length >= 12, `${jokes.length} ${knocks.length}`);
  assert.ok(knocks.every(L.isKnock) && !jokes.some(L.isKnock));
  assert.ok(!jokes.some((r) => r.ask === "What did I say to the sambar?") && jokes.every((r) => !/\b(I|my)\b/.test(r.ask) && r.ask.length <= 56));
  for (const [name, key] of [["riddles", "riddle"], ["twisters", "line"]]) {
    const rows = L.short(require(`../site/js/data-${name}.js`), key);
    assert.ok(rows.length >= 25 && rows.every((r) => r[key].length <= 56), `${name}: ${rows.length}`);
  }
});

test("Picture puzzles: only pictures, the kinds have a question, and a hint doesn't give the answer away", () => {
  const rows = require("../site/js/data-pictures.js");
  for (const r of rows) {
    assert.ok(!/[\p{L}\p{N}]/u.test(r.pictures), r.pictures);
    assert.ok("🧩📖📚💬🍲".includes(r.kind.split(" ")[0]), r.kind);
    assert.equal(r.kind.startsWith("🧩"), r.pictures.split(" + ").length === 2, r.pictures);
    assert.ok(!r.hint.toLowerCase().includes(r.right.toLowerCase()), r.hint);
  }
});
