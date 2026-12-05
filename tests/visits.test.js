// Visit-counter tests. Node built-ins only: node --test tests/visits.test.js
"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const V = require("../site/js/visits.js");

function fakeDoc() {
  const out = { textContent: "" };
  const box = { hidden: true, querySelector: (s) => (s === ".visit-count" ? out : null) };
  return { box, out, querySelector: (s) => (s === ".visits" ? box : null) };
}
const reply = (body, ok = true) => () => Promise.resolve({ ok, json: () => Promise.resolve(body) });

test("asks for the fixed total only, without cookies or referrer", async () => {
  const calls = [];
  const doc = fakeDoc();
  await V.showVisits(doc, (url, opts) => { calls.push([url, opts]); return reply({ count: "19" })(); });
  assert.deepEqual(calls, [["https://amusechat.goatcounter.com/counter/TOTAL.json",
    { method: "GET", credentials: "omit", referrerPolicy: "no-referrer" }]]);
  assert.ok(Object.isFrozen(V.OPTIONS));
});

test("shows the total with separators and unhides the line", async () => {
  const doc = fakeDoc();
  assert.equal(await V.showVisits(doc, reply({ count: "12,345", count_unique: "9" })), 12345);
  assert.equal(doc.out.textContent, "12,345");
  assert.equal(doc.box.hidden, false);
});

test("stays hidden on errors, bad data or zero", async () => {
  const cases = [
    reply({ count: "1" }, false),
    reply(null),
    reply({}),
    reply({ count: "0" }),
    reply({ count: "<img src=x>" }),
    reply({ count: { evil: 1 } }),
    () => Promise.reject(new Error("offline")),
    () => { throw new Error("blocked by CSP"); },
    () => Promise.resolve({ ok: true, json: () => Promise.reject(new SyntaxError("not json")) }),
  ];
  for (const get of cases) {
    const doc = fakeDoc();
    assert.equal(await V.showVisits(doc, get), null);
    assert.equal(doc.box.hidden, true);
    assert.equal(doc.out.textContent, "");
  }
});

test("does nothing when the page has no counter line", async () => {
  let called = false;
  const doc = { querySelector: () => null };
  assert.equal(await V.showVisits(doc, () => { called = true; }), null);
  assert.equal(called, false);
});

test("parseTotal corner cases", () => {
  assert.equal(V.parseTotal({ count: 7 }), 7);
  assert.equal(V.parseTotal({ count: "1 234" }), 1234);
  assert.equal(V.parseTotal({ count: "9".repeat(16) }), null);
  assert.equal(V.parseTotal("19"), null);
  assert.equal(V.parseTotal(undefined), null);
});
