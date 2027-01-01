// Node tests for which words the language lessons say: node --test tests/say-it.test.js
const test = require("node:test");
const assert = require("node:assert/strict");
const S = require("../site/js/say-it.js");

test("words of the language are said; endings, sums and English are not", () => {
  assert.ok(S.sayable("அம்மா", "ta", false));
  assert.ok(S.sayable("你好", "zh", false));
  for (const text of ["-ஐ", "விளையாடு-", "க் + ஆ", "vowels", "ஐ sound"]) assert.ok(!S.sayable(text, "ta", true), text);
  assert.ok(S.sayable("gato", "es", true));
  assert.ok(!S.sayable("fork", "es", false), "English in bold, with no sound beside it");
});

test("a letter keeps its sign or dot", () => {
  for (const t of ["அ", "கா", "க்", "ñ", "我"]) assert.ok(S.isLetter(t), t);
  for (const t of ["அம்மா", "gato", "你好"]) assert.ok(!S.isLetter(t), t);
});
