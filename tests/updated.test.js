// Node tests for the home page's "Last updated" line: node --test tests/updated.test.js
"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const { words, localTime } = require("../home/js/updated.js");

const page = (datetime) => {
  const time = { textContent: "as published", getAttribute: () => datetime };
  return { time, querySelector: () => time };
};

test("the time reads like a clock, morning, noon and midnight", () => {
  assert.equal(words(new Date(2026, 11, 30, 18, 42)), "30 December 2026, 6:42 pm");
  assert.equal(words(new Date(2027, 0, 1, 0, 5)), "1 January 2027, 12:05 am");
  assert.equal(words(new Date(2027, 0, 1, 12, 0)), "1 January 2027, 12:00 pm");
});

test("the published time is shown in the reader's own clock; a page without one stays as it is", () => {
  const p = page("2026-12-30T13:12Z");
  assert.equal(localTime(p), words(new Date(Date.UTC(2026, 11, 30, 13, 12))));
  const odd = page("soon");
  assert.equal(localTime(odd), null);
  assert.equal(odd.time.textContent, "as published");
  assert.equal(localTime({ querySelector: () => null }), null);
});
