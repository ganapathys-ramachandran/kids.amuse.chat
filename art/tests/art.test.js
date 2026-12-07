// Node tests for the Art studio's pure logic: node --test tests/art.test.js
const test = require("node:test");
const assert = require("node:assert/strict");
const A = require("../site/js/art-logic.js");

function seeded(seed) {
  let s = seed % 2147483647 || 1;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}

test("mirror and kaleidoscope copies land where they should", () => {
  assert.deepEqual(A.mirrorPoints(10, 20, 100, 80, "plain"), [[10, 20]]);
  assert.deepEqual(A.mirrorPoints(10, 20, 100, 80, "mirror"), [[10, 20], [90, 20]]);
  const k = A.mirrorPoints(60, 30, 100, 100, "kaleido");
  assert.equal(k.length, 8);
  for (const [x, y] of k) assert.ok(Math.abs(Math.hypot(x - 50, y - 50) - Math.hypot(10, -20)) < 1e-9, "same distance from the middle");
  assert.equal(new Set(k.map((p) => p.join())).size, 8, "eight different places");
  assert.deepEqual(A.mirrorPoints(50, 50, 100, 100, "kaleido").map((p) => p.join()), Array(8).fill("50,50"), "the middle stays put");
});

test("colours, sizes and stickers are ready to use", () => {
  assert.equal(A.COLOURS.at(-1), "#ffffff", "the last colour is white (the eraser)");
  for (const c of A.COLOURS) assert.match(c, /^#[0-9a-f]{6}$/);
  assert.ok(A.SIZES.small < A.SIZES.medium && A.SIZES.medium < A.SIZES.large);
  assert.ok(A.STICKERS.length >= 8);
});

test("every colouring page has numbered, drawable shapes inside the picture", () => {
  for (const name of A.PAGES) {
    for (let seed = 1; seed < 15; seed++) {
      const page = A.page(name, seeded(seed));
      assert.ok(page.shapes.length >= 8, `${name}: ${page.shapes.length} shapes`);
      page.shapes.forEach((s, i) => {
        assert.equal(s.id, i);
        assert.ok(["path", "circle", "rect", "ellipse"].includes(s.kind), s.kind);
        if (s.kind === "path") assert.match(s.d, /^M [\d.\s LQAZ-]+$/, `${name} path ${i}`);
        if (s.kind === "circle") assert.ok(s.r > 0 && s.cx - s.r >= -1 && s.cx + s.r <= 301, `${name} circle ${i}`);
      });
      assert.ok(page.shapes[0].back || name === "mandala" ? true : page.shapes[0].back, "background first");
    }
  }
  assert.equal(A.page("dragon", Math.random), null);
});

test("mandalas are different from one another", () => {
  const seen = new Set();
  for (let seed = 1; seed < 30; seed++) {
    const m = A.mandala(seeded(seed));
    assert.ok(m.shapes[0].back, "the background circle goes underneath");
    seen.add(m.shapes.map((s) => s.d || s.r).join("|"));
  }
  assert.ok(seen.size >= 20, `${seen.size} different mandalas out of 29`);
});
