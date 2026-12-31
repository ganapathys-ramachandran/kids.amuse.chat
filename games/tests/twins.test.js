// Spot the difference: the rules. Node built-ins only: node --test tests/
"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const T = require("../site/js/twins-logic.js");
const { PICTURES } = require("../site/js/jigsaw-logic.js");
const { seeded } = require("../site/js/games-logic.js");
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

test("everything in the pictures has a stand-in that is really another thing", () => {
  for (const { name, things } of PICTURES) for (const [what] of things) {
    assert.ok(T.OTHER[what] && T.OTHER[what] !== what, `${name}: ${what}`);
  }
});

test("every puzzle has exactly as many differences as it says, each in its own place, and a tap finds each on both sides", () => {
  const rand = seeded(11);
  const kinds = new Set();
  for (const [level, { count, kinds: may }] of Object.entries(T.LEVELS)) for (const { name, things } of PICTURES) for (let k = 0; k < 60; k++) {
    const p = T.make(things, level, rand);
    const [a, b] = p.sides;
    assert.deepEqual(a.map((t) => t.cell), [0, 1, 2, 3, 4, 5, 6, 7, 8], name);
    const unlike = a.filter((t, i) => !same(t, b[i])).map((t) => t.cell);
    assert.deepEqual(unlike, p.changes.map((c) => c.cell).sort((x, y) => x - y));
    assert.equal(unlike.length, count);
    for (const c of p.changes) {
      kinds.add(c.kind);
      assert.ok(may.includes(c.kind), `${level}: ${c.kind}`);
      const { x, y, size } = p.sides[1 - c.side][c.cell];
      assert.equal(T.changeAt(p, x, y - size / 2), c, `${name}: ${c.was}`);
      assert.ok(T.tell(c).length <= 40 && !T.tell(c).includes("null"));
    }
    if (level === "full" && things.filter(([what]) => T.FACES.includes(what)).length === 0) assert.ok(!p.changes.some((c) => c.kind === "turned"));
  }
  assert.deepEqual([...kinds].sort(), ["gone", "other", "small", "turned"]);
});

test("a tap on something that is the same finds nothing", () => {
  const p = T.make(PICTURES[0].things, "easy", seeded(3));
  const calm = p.sides[0].filter((t) => !p.changes.some((c) => c.cell === t.cell));
  assert.ok(calm.some((t) => T.changeAt(p, t.x, t.y - t.size / 2) === null));
});

test("a child's own puzzle: one tap after another goes through every change and back, and each can be found", () => {
  const taps = (what) => { const all = []; for (let k = T.nextKind(what, null); k; k = T.nextKind(what, k)) all.push(k); return all; };
  assert.deepEqual(taps("🏠"), ["other", "gone", "small"]);
  assert.deepEqual(taps("🐄"), ["other", "gone", "small", "turned"], "turning a cow shows");
  for (const { name, things } of PICTURES) {
    assert.deepEqual(T.own(things, {}).changes, []);
    for (const t of things) for (const kind of taps(t[0])) {
      const cell = T.cellOf(t), p = T.own(things, { [cell]: kind });
      assert.deepEqual(p.changes.map((c) => [c.cell, c.kind, c.side, c.was]), [[cell, kind, 1, t[0]]], name);
      assert.ok(!same(p.sides[0][cell], p.sides[1][cell]));
      assert.equal(T.changeAt(p, t[1], t[2] - t[3] / 2), p.changes[0]);
    }
  }
});
