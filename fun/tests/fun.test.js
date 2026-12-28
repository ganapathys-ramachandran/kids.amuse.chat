// Node tests for the Fun chats: node --test tests/fun.test.js
"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const L = require("../site/js/fun-logic.js");
const JOKES = require("../site/js/data-jokes.js");
const TRIVIA = require("../site/js/data-trivia.js");
const CSS = require("node:fs").readFileSync(`${__dirname}/../site/styles.css`, "utf8");

function seeded(seed) {
  let s = seed * 7919; // small seeds would all start with a small number
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}

test("jokes: complete, short, each once, told by a friend with a face", () => {
  assert.ok(JOKES.length >= 50);
  assert.equal(new Set(JOKES.map((j) => j.ask)).size, JOKES.length);
  for (const j of JOKES) {
    assert.ok(L.JOKE_KINDS[j.kind], j.kind);
    assert.ok(CSS.includes(`.face-${j.who} {`), j.who);
    assert.ok(j.reply.length <= 28 && /[?!]$/.test(j.reply), j.reply);
    assert.ok(j.ask.length <= 120 && j.punch.length <= 120, j.ask);
    assert.equal(j.punch.split("*").length % 2, 1, "slanted words are closed");
    if (j.kind === "knock") assert.equal(j.reply, `${j.ask} who?`);
  }
  for (const k of Object.keys(L.JOKE_KINDS)) assert.ok(JOKES.filter((j) => j.kind === k).length >= 10, k);
});

test("trivia: complete, short, three different answers", () => {
  assert.ok(TRIVIA.length >= 30);
  assert.equal(new Set(TRIVIA.map((t) => t.question)).size, TRIVIA.length);
  for (const t of TRIVIA) {
    assert.ok(L.TOPICS[t.topic], t.topic);
    assert.match(t.question, /\?$/);
    assert.equal(new Set([t.right, t.wrong1, t.wrong2]).size, 3, t.question);
    for (const o of [t.right, t.wrong1, t.wrong2]) assert.ok(o.length <= 28, o);
    assert.ok(t.why.length <= 160, t.why);
  }
  for (const k of Object.keys(L.TOPICS)) assert.ok(TRIVIA.filter((t) => t.topic === k).length >= 5, k);
});

test("dealing: everything once before anything twice, never the same twice in a row", () => {
  for (let seed = 1; seed < 60; seed++) {
    const deal = L.dealer(JOKES, "kind", seeded(seed));
    const all = JOKES.map(() => deal(null));
    assert.equal(new Set(all).size, JOKES.length);
    assert.notEqual(deal(null), all[all.length - 1]);
    const food = Array.from({ length: 40 }, () => deal("food"));
    assert.ok(food.every((j, i) => j.kind === "food" && j !== food[i - 1]));
  }
  const one = L.dealer([{ k: "a" }], "k", Math.random);
  assert.ok(one("a") && one("a"), "a single row still works");
});

test("a joke's steps end on the punchline, and a knock knock has three", () => {
  for (const j of JOKES) {
    const s = L.jokeSteps(j);
    assert.equal(s.length, j.kind === "knock" ? 3 : 2);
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
