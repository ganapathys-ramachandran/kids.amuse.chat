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
  const words = require(from("study/site/js/data-language-words.js"));
  const sets = L.sets({ words: data("trace-words"), letters: data("language-letters"), spell: data("trace-spell"), lines: data("trace-lines"), book: data("trace-book"), shelves: data("trace-sets"), taught: data("language-words") });
  const linked = [];
  for (const lang of ["ta", "hi", "sa", "es", "de", "fr", "zh"]) {
    for (const [set, to] of Object.entries(WRITE)) {
      if (!words.some((r) => r.lang === lang && r.set === set)) continue; // body words: not every language teaches them yet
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

test("a story and its colouring picture point at each other, in every language of the story", () => {
  const shelf = from("stories/content/stories");
  const { PAGE_LIST } = require(from("art/site/js/art-logic.js"));
  const named = {};
  for (const book of fs.readdirSync(shelf, { withFileTypes: true }).filter((d) => d.isDirectory())) {
    for (const file of fs.readdirSync(path.join(shelf, book.name))) {
      const [, story, lang] = /^\d\d-([a-z0-9-]+)(?:\.([a-z]+))?\.md$/.exec(file) || [];
      const [, picture] = /^colour: (.+)$/m.exec(fs.readFileSync(path.join(shelf, book.name, file), "utf8").split("\n---")[0]) || [];
      if (!story || !picture) continue;
      const at = `${book.name}/${story}`;
      assert.equal(PAGE_LIST.find((p) => p.id === picture)?.story, at, `${file}: colour: ${picture}`);
      (named[at] ||= []).push(lang || "en");
      const page = fs.readFileSync(from(`stories/site/${at}/${lang ? `${lang}/` : ""}index.html`), "utf8");
      assert.ok(page.includes(`href="${"../".repeat(lang ? 4 : 3)}art/colour/#${picture}${lang ? `-${lang}` : ""}"`), `${file}: the link`);
    }
  }
  assert.deepEqual(Object.keys(named).sort(), PAGE_LIST.filter((p) => p.story).map((p) => p.story).sort(), "and the other way round");
  for (const [at, langs] of Object.entries(named)) assert.deepEqual(langs.sort(), ["en", "ta"], `${at}: colour: in both languages`);
});
