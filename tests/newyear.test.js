// Node tests for the New Year ball drop on the home page: node --test tests/newyear.test.js
"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const { PLACES, scene, clock, midnight } = require("../home/js/newyear.js");

const MIN = 60000, HOUR = 60 * MIN;
const at = (text) => Date.parse(text);

test("every hour has a midnight, and each place really has it then", () => {
  const hours = PLACES.map((p) => p.ahead);
  assert.deepEqual(hours, [...hours].sort((a, b) => b - a), "in the order the party travels");
  for (let h = 14; h >= -11; h--) assert.ok(hours.includes(h), `an hour with no drop: ${h}`);
  for (const p of PLACES) {
    const parts = new Intl.DateTimeFormat("en-GB", { timeZone: p.zone, year: "numeric", month: "numeric", day: "numeric", hour: "numeric", minute: "numeric", hourCycle: "h23" });
    const read = Object.fromEntries(parts.formatToParts(midnight(2027, p)).map((x) => [x.type, Number(x.value)]));
    assert.deepEqual([read.year, read.month, read.day, read.hour, read.minute], [2027, 1, 1, 0, 0], p.name);
  }
});

test("the card comes for New Year only, every year", () => {
  for (const day of ["2026-12-31T08:59:59Z", "2027-01-01T12:00:00Z", "2027-06-30T12:00:00Z", "2027-07-01T00:00:00Z", "2026-12-25T10:00:00Z"]) assert.equal(scene(at(day)), null, day);
  assert.equal(scene(at("2026-12-31T09:00:00Z")).next.place.name, "Kiritimati");
  assert.equal(scene(at("2027-12-31T22:30:00Z")).year, 2028);
  const end = scene(at("2027-01-01T11:30:00Z"));
  assert.equal(end.next, null);
  assert.equal(end.last.place.name, "American Samoa");
});

test("the ball waits, slides in the last minute, and rests for the party", () => {
  const cairo = at("2026-12-31T22:00:00Z");
  assert.deepEqual([scene(cairo - 5 * MIN).fall, scene(cairo - 5 * MIN).next.place.name], [0, "Cairo"]);
  assert.equal(scene(cairo - MIN / 2).fall, 0.5);
  const now = scene(cairo);
  assert.deepEqual([now.fall, now.party, now.last.place.name, now.next.place.name, now.left], [1, true, "Cairo", "Paris", HOUR]);
  const later = scene(cairo + 2 * MIN);
  assert.deepEqual([later.fall, later.party], [0, false], "back up for the next one");
});

test("the clock reads minutes, then the last ten as numbers to shout", () => {
  assert.deepEqual([HOUR, 47 * MIN + 12000, 61000, 11000, 10000, 9001, 1].map(clock), ["60:00", "47:12", "1:01", "0:11", "10", "10", "1"]);
});
