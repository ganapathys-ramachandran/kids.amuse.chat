// Level counter tests. Node built-ins only: node --test tests/counter.test.js
"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const C = require("../site/js/counter.js");
const { FLOW: AI } = require("../site/js/flow.js");
const { FLOW: CODING } = require("../site/js/coding-flow.js");
const FLOW = { ...AI, ...CODING };

const EXPECTED = [
  ...Array.from({ length: 11 }, (_, i) => [`level${i + 2}`, `/study/ai/level${i + 2}`]),
  ["l12grad", "/study/ai/graduated"],
  ...Array.from({ length: 3 }, (_, i) => [`code${i + 1}`, `/study/coding/level${i + 1}`]),
];

test("node ids that are counted don't clash between lessons", () => {
  for (const id of Object.keys(C.PATHS)) assert.ok(!(id in AI && id in CODING), id);
});

test("only the level hubs and graduation are counted, each with a fixed path", () => {
  assert.deepEqual(Object.entries(C.PATHS), EXPECTED);
  assert.ok(Object.isFrozen(C.PATHS));
  for (const [id, path] of EXPECTED) {
    assert.ok(FLOW[id], `${id} is a real chat node`);
    assert.match(path, /^\/study\/(ai\/(level([2-9]|1[0-2])|graduated)|coding\/level\d+)$/);
    assert.ok(id in (path.startsWith("/study/ai/") ? AI : CODING), `${id} belongs to the lesson its path names`);
  }
});

test("the request URL is the counter pixel with only the fixed path", () => {
  const u = new URL(C.urlFor("/study/ai/level3"));
  assert.equal(u.origin + u.pathname, "https://amusechat.goatcounter.com/count");
  assert.deepEqual([...u.searchParams], [["p", "/study/ai/level3"]]);
});

test("each level is sent once per page load, however often it's opened", () => {
  const sent = [];
  const c = C.createCounter((url) => sent.push(url));
  assert.equal(c.seen("level3"), "/study/ai/level3");
  assert.equal(c.seen("level3"), null);
  c.seen("level4");
  c.seen("level3");
  c.seen("l12grad");
  assert.deepEqual(sent, [C.urlFor("/study/ai/level3"), C.urlFor("/study/ai/level4"), C.urlFor("/study/ai/graduated")]);
});

test("lessons, answers, Level 1 and junk send nothing", () => {
  const sent = [];
  const c = C.createCounter((url) => sent.push(url));
  const ignored = ["start", "menu", "levels", "level1", "level13", "l3jobQYes", "l3q1No", "l2quiz1", "quiz1",
    "__proto__", "constructor", "toString", "hasOwnProperty", "", null, undefined, 3, {}, ["level3"]];
  for (const id of ignored) assert.equal(c.seen(id), null, String(id));
  // Every other chat node too.
  for (const id of Object.keys(FLOW)) if (!(id in C.PATHS)) assert.equal(c.seen(id), null, id);
  assert.deepEqual(sent, []);
});

test("a failing request never breaks the chat", () => {
  const c = C.createCounter(() => { throw new Error("blocked"); });
  assert.equal(c.seen("level5"), "/study/ai/level5");
  assert.equal(c.seen("level5"), null, "and isn't retried");
});

test("separate page loads (separate counters) count separately", () => {
  const a = [], b = [];
  C.createCounter((u) => a.push(u)).seen("level6");
  C.createCounter((u) => b.push(u)).seen("level6");
  assert.equal(a.length, 1);
  assert.equal(b.length, 1);
});
