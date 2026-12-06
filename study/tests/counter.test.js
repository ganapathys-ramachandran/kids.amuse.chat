// Chapter counter tests. Node built-ins only: node --test tests/counter.test.js
"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const C = require("../../engine/js/counter.js");
const { AI, CODING } = require("./lessons.js"); // built from content/*/*.md, like the pages do

const LESSONS = { ai: AI, coding: CODING };
const paths = (flow) => [...new Set(Object.values(C.buildTable(flow)))].sort();
const range = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i);

test("AI lesson: every chapter opened and finished, the hot-and-cold win, three secrets, and graduation", () => {
  const expected = [
    ...range(1, 12).flatMap((n) => [`/study/ai/level${n}`, `/study/ai/level${n}/done`]),
    "/study/ai/level2/solved",
    "/study/ai/level1/secret", "/study/ai/level6/secret", "/study/ai/level12/secret",
    "/study/ai/graduated",
  ].sort();
  assert.deepEqual(paths(AI), expected);
});

test("Coding lesson: every chapter opened, finished, its puzzle solved and its secret found", () => {
  const expected = range(1, CODING.LAST_LEVEL).flatMap((n) => ["", "/done", "/solved", "/secret"].map((s) => `/study/coding/level${n}${s}`)).sort();
  assert.deepEqual(paths(CODING), expected);
});

test("right and wrong last answers count the same, so answers are never revealed", () => {
  for (const flow of Object.values(LESSONS)) {
    const t = C.buildTable(flow);
    for (const ch of flow.CHAPTERS) {
      const done = ch.ends.map((id) => t[id]);
      assert.equal(done.length, 2, `chapter ${ch.n}: both answers`);
      assert.equal(new Set(done).size, 1, `chapter ${ch.n}: same path for both`);
      assert.ok(ch.ends.some((id) => id.endsWith("Yes")) && ch.ends.some((id) => id.endsWith("No")));
    }
  }
});

test("every counted event is a real node (or a puzzle on a real node), and every path fits the pattern", () => {
  for (const [name, flow] of Object.entries(LESSONS)) {
    for (const [id, path] of Object.entries(C.buildTable(flow))) {
      const node = id.replace(/:solved$/, "");
      assert.ok(flow.FLOW[node], `${name}: ${id}`);
      if (id.endsWith(":solved")) assert.ok(flow.FLOW[node].say.some((i) => i.widget), `${id} is on a puzzle`);
      if (path.endsWith("/secret")) assert.ok(flow.FLOW[id].replies.length && !Object.values(flow.FLOW).some((n) => n.replies.some((r) => r.to === id && !r.when)), `${id} is only reachable by a hidden reply`);
      assert.match(path, C.PATH_RX);
      assert.ok(path.startsWith(`${flow.COUNT_BASE}/`), path);
    }
  }
  assert.equal(AI.COUNT_BASE, "/study/ai");
  assert.equal(CODING.COUNT_BASE, "/study/coding");
});

test("the table is frozen and can't be extended", () => {
  const t = C.buildTable(CODING);
  assert.ok(Object.isFrozen(t));
  assert.throws(() => { "use strict"; t.evil = "/x"; });
});

test("malformed or hostile lesson settings are left out, never sent", () => {
  const FLOW = { hub: { say: ["x"], replies: [] }, end: { say: ["x"], replies: [] } };
  const ok = { COUNT_BASE: "/study/x1", FLOW, CHAPTERS: [] };
  const bad = [
    null, {}, { ...ok, COUNT_BASE: "/study/ai?x=1" }, { ...ok, COUNT_BASE: "https://evil.example" },
    { ...ok, COUNT_BASE: "/study/AI" }, { ...ok, COUNT_BASE: "/study/a" }, { ...ok, CHAPTERS: "nope" },
  ];
  for (const flow of bad) assert.deepEqual(Object.keys(C.buildTable(flow)), [], JSON.stringify(flow));

  const t = C.buildTable({
    COUNT_BASE: "/study/demo", FLOW,
    CHAPTERS: [
      { n: 1, hub: "hub", ends: ["end", "missing", "__proto__", "end?x=1"], solved: ["hub:solved", "hub:won", "nope:solved"] },
      { n: 0, hub: "hub" }, { n: 100, hub: "hub" }, { n: 2.5, hub: "end" }, { n: "3", hub: "end" }, null,
    ],
    COUNT_EXTRA: { end: "graduated", hub: "evil/../../x", constructor: "graduated" },
  });
  assert.deepEqual({ ...t }, { hub: "/study/demo/level1", end: "/study/demo/level1/done", "hub:solved": "/study/demo/level1/solved" });
});

test("the first chapter to claim an event keeps it", () => {
  const FLOW = { a: { say: ["x"], replies: [] } };
  const t = C.buildTable({ COUNT_BASE: "/study/demo", FLOW, CHAPTERS: [{ n: 1, hub: "a" }, { n: 2, hub: "a" }] });
  assert.equal(t.a, "/study/demo/level1");
});

test("the request URL is the counter pixel with only the fixed path", () => {
  const u = new URL(C.urlFor("/study/ai/level3/done"));
  assert.equal(u.origin + u.pathname, "https://amusechat.goatcounter.com/count");
  assert.deepEqual([...u.searchParams], [["p", "/study/ai/level3/done"]]);
});

test("each path is sent once per page load, however often it happens", () => {
  const sent = [];
  const c = C.createCounter((url) => sent.push(url), C.buildTable(AI));
  assert.equal(c.seen("level3"), "/study/ai/level3");
  assert.equal(c.seen("level3"), null);
  assert.equal(c.seen("l3q3Yes"), "/study/ai/level3/done");
  assert.equal(c.seen("l3q3No"), null, "the other answer is the same path");
  assert.deepEqual(sent, [C.urlFor("/study/ai/level3"), C.urlFor("/study/ai/level3/done")]);
});

test("lessons, answers mid-quiz, and junk send nothing", () => {
  const sent = [];
  const table = C.buildTable(AI);
  const c = C.createCounter((url) => sent.push(url), table);
  for (const id of ["start", "levels", "what", "l3q1Yes", "l3q1No", "l3jobQYes", "quiz1Yes", "__proto__", "constructor", "toString", "", null, undefined, 3, {}, ["level3"]]) {
    assert.equal(c.seen(id), null, String(id));
  }
  for (const id of Object.keys(AI.FLOW)) if (!(id in table)) assert.equal(c.seen(id), null, id);
  assert.deepEqual(sent, []);
});

test("a tampered table entry that breaks the pattern is still never sent", () => {
  const sent = [];
  const c = C.createCounter((url) => sent.push(url), { x: "/study/ai/level3?name=kid", y: "https://evil.example/" });
  assert.equal(c.seen("x"), null);
  assert.equal(c.seen("y"), null);
  assert.deepEqual(sent, []);
});

test("a failing request never breaks the chat", () => {
  const c = C.createCounter(() => { throw new Error("blocked"); }, C.buildTable(CODING));
  assert.equal(c.seen("code2"), "/study/coding/level2");
  assert.equal(c.seen("code2"), null, "and isn't retried");
});

test("a new chapter in a lesson is counted with no change to counter.js", () => {
  const FLOW = { ...CODING.FLOW, code4: { say: ["x"], replies: [] }, c4q3Yes: { say: ["x"], replies: [] }, c4q3No: { say: ["x"], replies: [] } };
  const t = C.buildTable({ COUNT_BASE: "/study/coding", FLOW, CHAPTERS: [...CODING.CHAPTERS, { n: 4, hub: "code4", ends: ["c4q3Yes", "c4q3No"] }] });
  assert.equal(t.code4, "/study/coding/level4");
  assert.equal(t.c4q3No, "/study/coding/level4/done");
});

test("the secret tunnel's maze isn't counted as the chapter's puzzle", () => {
  const t = C.buildTable(CODING);
  assert.equal(t["c3secret:solved"], undefined);
  assert.equal(t.c3secret, "/study/coding/level3/secret");
  assert.equal(t["c3robot:solved"], "/study/coding/level3/solved");
});
