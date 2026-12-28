// Links from one part to another: node --test tests/links.test.js
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const from = (f) => path.join(__dirname, "..", f);
const L = require(from("games/site/js/trace-logic.js"));
const data = (name) => require(from(`games/site/js/data-${name}.js`));

test("each Study word game links to the Magic pencil shelf that holds exactly its words", () => {
  const code = fs.readFileSync(from("study/site/js/quiz-games.js"), "utf8");
  const WRITE = Object.fromEntries([...code.match(/const WRITE = \{(.*?)\};/)[1].matchAll(/(\w+): "([^"]+)"/g)].map((m) => [m[1], m[2]]));
  const chinese = JSON.parse(code.match(/const WRITE_ZH = (\[.*?\]);/)[1]);
  const words = require(from("study/site/js/data-language-words.js"));
  const sets = L.sets({ words: data("trace-words"), letters: data("language-letters"), spell: data("trace-spell"), lines: data("trace-lines"), book: data("trace-book"), shelves: data("trace-sets"), taught: data("language-words") });
  const linked = [];
  for (const lang of ["ta", "hi", "sa", "es", "de", "zh"]) {
    for (const [set, to] of Object.entries(WRITE)) {
      if (lang === "zh" && !chinese.includes(set)) continue;
      const key = lang + to;
      const home = sets.find((s) => s.letters.some((r) => r.key === key));
      assert.ok(home, `nothing at games/trace/#${key}`);
      const first = home.letters.find((r) => r.key === key);
      assert.equal(home.letters.find((r) => r.shelf === first.shelf), first, `${key} opens on the first of its shelf`);
      assert.deepEqual(home.letters.filter((r) => r.shelf === first.shelf).map((r) => r.letter), words.filter((r) => r.lang === lang && r.set === set).map((r) => r.word), key);
      linked.push(key);
    }
  }
  const all = data("trace-sets").flatMap((s) => s.langs.split(" ").map((l) => `${l}-${s.kind}/${s.set}`));
  assert.deepEqual(linked.sort(), all.sort(), "every shelf has a link from Study, and the other way round");
});
