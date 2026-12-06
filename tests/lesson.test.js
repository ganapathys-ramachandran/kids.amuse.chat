// Lesson engine tests (site/js/lesson.js). Node built-ins only: node --test tests/lesson.test.js
"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const { buildLesson, KOFI_URL } = require("../site/js/lesson.js");

const demo = () => ({
  lesson: "demo", start: "start", narrator: "dosa", countBase: "/study/demo", graduated: "end",
  widgets: ["robot"], characters: { dosa: { name: "Dosa", role: "narrator" } }, story: null,
  chapters: [
    { n: 2, title: "Two", hub: "b", ends: ["end"], solved: [], secrets: [], words: [], scenes: ["b", "end"] },
    { n: 1, title: "One", hub: "a", ends: ["b"], solved: ["puzzle", "a"], secrets: ["s"], words: ["x"], scenes: ["a", "puzzle", "s"] },
  ],
  scenes: {
    start: { say: ["hi"], replies: [{ label: "go", to: "a" }] },
    a: { say: ["a"], replies: [{ label: "next", to: "puzzle" }] },
    puzzle: { say: [{ widget: "robot" }], replies: [{ label: "next", to: "b" }] },
    s: { say: ["secret"], replies: [{ label: "back", to: "a" }] },
    b: { say: ["b"], replies: [{ label: "next", to: "end" }] },
    end: { say: ["the end"], replies: [{ label: "again", to: "start" }] },
  },
});

test("builds the chat's flow from content, chapters in order", () => {
  const F = buildLesson(demo());
  assert.equal(F.START, "start");
  assert.equal(F.DEFAULT_WHO, "dosa");
  assert.equal(F.KOFI_URL, KOFI_URL);
  assert.equal(F.LAST_LEVEL, 2);
  assert.deepEqual(F.CHAPTER_INFO.map((c) => c.n), [1, 2]);
  assert.deepEqual(F.WORDS, { 1: ["x"] });
  assert.deepEqual(F.COUNT_EXTRA, { end: "graduated" });
  assert.equal(F.STORY, undefined);
});

test("a puzzle counts as solved when won; a plain scene when shown", () => {
  const F = buildLesson(demo());
  assert.deepEqual(F.CHAPTERS[0], { n: 1, hub: "a", ends: ["b"], solved: ["puzzle:solved", "a"], secrets: ["s"] });
  assert.deepEqual(F.CHAPTERS[1], { n: 2, hub: "b", ends: ["end"] }, "empty lists are left out");
});

test("the flow is a copy: changing it can't change the loaded content", () => {
  const content = demo();
  const F = buildLesson(content);
  F.FLOW.start.say.push("hacked");
  F.CHARACTERS.dosa.name = "X";
  assert.deepEqual(content.scenes.start.say, ["hi"]);
  assert.equal(content.characters.dosa.name, "Dosa");
});

test("missing content fails loudly instead of showing an empty chat", () => {
  for (const bad of [undefined, null, {}, "x"]) assert.throws(() => buildLesson(bad), /content is missing/);
});
