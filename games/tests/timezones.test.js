// Node tests for "What time is it there?": node --test tests/timezones.test.js
"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const Z = require(["../site/static/js/timezones.js", "../site/js/timezones.js"].find((f) => fs.existsSync(path.join(__dirname, f)))); // the same test runs on both sites

const at = (iso, name) => Z.clock(Z.wall(new Date(iso), Z.PLACES.find((p) => p.name === name).zone));

test("the clocks are right, in winter and in summer", () => {
  assert.equal(at("2026-01-15T12:00Z", "Chennai"), "5:30 PM");
  assert.equal(at("2026-01-15T12:00Z", "London"), "12:00 PM");
  assert.equal(at("2026-07-15T12:00Z", "London"), "1:00 PM");
  assert.equal(at("2026-01-15T12:00Z", "New York"), "7:00 AM");
  assert.equal(at("2026-07-15T12:00Z", "New York"), "8:00 AM");
  assert.equal(at("2026-01-15T00:00Z", "Kathmandu"), "5:45 AM");
  assert.equal(at("2026-01-15T15:00Z", "Tokyo"), "12:00 AM");
  assert.equal(Z.long(-5.5 * 3600000), "5 and a half hours");
  assert.equal(Z.long(3600000), "1 hour");
  assert.equal(Z.long(900000), "15 minutes");
});

test("every question has one right answer, other choices and a reason", () => {
  let s = 7;
  const rand = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (const kind of ["doing", "time", "day"]) {
    let other = 0;
    for (let i = 0; i < 1500; i++) {
      const today = new Date(Date.UTC(2026, i % 12, 1 + (i % 28)));
      const r = Z.round(kind, rand, today);
      const what = `${r.here.name} ${r.now} to ${r.there.name}: ${r.options}`;
      assert.equal(new Set(r.options).size, kind === "day" ? 3 : 4, what);
      assert.ok(r.here !== r.there && r.options[r.answer] && !/undefined|NaN/.test(JSON.stringify(r)), what);
      r.tips.forEach((t, k) => assert.ok(k === r.answer ? t === "" : t && !t.includes(r.options[r.answer]), `${what}: ${t}`));
      if (kind === "time") assert.equal(r.options[r.answer], r.then, what);
      if (kind === "day") { assert.ok(r.then.startsWith(r.options[r.answer]), what); if (!r.now.startsWith(r.options[r.answer])) other++; }
    }
    if (kind === "day") assert.ok(other > 600, `another day in ${other}`);
  }
});
