// Mixed-up picture: the rules and the pictures. Node built-ins only: node --test tests/
"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const J = require("../site/js/jigsaw-logic.js");
const { seeded } = require("../site/js/games-logic.js");

test("no piece starts at home, and following the hint always mends the picture", () => {
  const rand = seeded(7);
  for (const { side } of Object.values(J.LEVELS)) for (let k = 0; k < 200; k++) {
    let order = J.mix(side, rand);
    assert.equal(J.home(order), 0);
    assert.deepEqual(order.slice().sort((a, b) => a - b), order.map((_, i) => i));
    let swaps = 0;
    while (!J.done(order)) {
      const was = J.home(order);
      const before = order.slice();
      const next = J.swap(order, ...J.hint(order));
      assert.deepEqual(order, before, "a swap never changes the list it came from");
      order = next;
      assert.ok(J.home(order) > was, "every hint brings one home");
      swaps++;
    }
    assert.ok(swaps < side * side);
    assert.equal(J.hint(order), null);
  }
});

test("every ninth of every picture has something in it, and nothing hangs over the edge", () => {
  assert.ok(J.PICTURES.length >= 12, "enough that a keen child meets a new one");
  for (const { name, things, sky, ground } of J.PICTURES) {
    const parts = new Set(things.map(([, x, y, size]) => 3 * Math.min(2, Math.floor((y - size / 2) / 40)) + Math.floor(x / 40)));
    assert.equal(parts.size, 9, name);
    for (const [what, x, y, size] of things) assert.ok(x - size / 2 >= 0 && x + size / 2 <= 122 && y <= 116 && y - size >= 0, `${name}: ${what}`);
    for (const c of [...sky, ...ground]) assert.match(c, /^#[0-9a-f]{6}$/);
  }
});
