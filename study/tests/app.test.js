// Logic and conversation tests, including corner cases. Node built-ins only: node --test tests/app.test.js
"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const L = require("../site/js/logic.js");
const LESSON = require("./lessons.js").AI; // built from content/ai/*.md, like the page does
const { START, DEFAULT_WHO, CHARACTERS, FLOW, KOFI_URL, WIDGETS, STORY } = LESSON;
// Chapters 3 to 12 with their scenes.
const LEVELS = LESSON.CHAPTER_INFO.filter((c) => c.n >= 3).map((c) => ({ n: c.n, words: c.words, nodes: Object.fromEntries(c.scenes.map((id) => [id, FLOW[id]])) }));
const S = require("../../engine/js/story.js");
const STORIES = S.allStories(STORY); // every combination of story details, all secrets on
const { CLUES, TRAINING, TESTING, learn, guess, STORYBOOK, buildBigrams, nextWords } = L;

const byId = (list, id) => list.find((a) => a.id === id);
const HONEST = { cat1: true, cat2: true, dog1: false, bird: false, fish: false, mouse: false };

/* ---------- Game data ---------- */

test("animal data: unique ids and names, known clues, no clue twice", () => {
  const all = TRAINING.concat(TESTING);
  assert.equal(new Set(all.map((a) => a.id)).size, all.length);
  assert.equal(new Set(all.map((a) => a.name)).size, all.length);
  for (const a of all) {
    assert.ok(a.clues.length > 0, a.id);
    assert.equal(new Set(a.clues).size, a.clues.length, `${a.id} repeats a clue`);
    for (const c of a.clues) assert.ok(c in CLUES, `${a.id}: unknown clue ${c}`);
  }
});

test("test animals are never in the training set", () => {
  const trainIds = new Set(TRAINING.map((a) => a.id));
  for (const a of TESTING) assert.ok(!trainIds.has(a.id), a.id);
});

/* ---------- Teach the robot ---------- */

test("untrained bot is unsure about everything", () => {
  const w = learn(TRAINING, {});
  for (const a of TESTING) assert.equal(guess(w, a).verdict, "unsure", a.id);
  assert.ok(Object.values(w).every((v) => v === 0));
});

test("weights cover exactly the known clues", () => {
  assert.deepEqual(Object.keys(learn(TRAINING, HONEST)).sort(), Object.keys(CLUES).sort());
});

test("honest teaching gets the easy ones right", () => {
  const w = learn(TRAINING, HONEST);
  assert.equal(guess(w, byId(TESTING, "cat3")).verdict, "cat");
  assert.equal(guess(w, byId(TESTING, "dog2")).verdict, "not-cat");
  assert.equal(guess(w, byId(TESTING, "penguin")).verdict, "not-cat");
});

test("honest teaching leaves the lion confusing, as the chat promises", () => {
  assert.equal(guess(learn(TRAINING, HONEST), byId(TESTING, "lion")).verdict, "unsure");
});

test("bad teaching makes a bad bot, as the chat promises", () => {
  const w = learn(TRAINING, { cat1: false, cat2: false, fish: true, bird: true });
  assert.equal(guess(w, byId(TESTING, "cat3")).verdict, "not-cat");
  assert.equal(guess(w, byId(TESTING, "penguin")).verdict, "cat");
});

test("teaching only one example still gives a sensible guess", () => {
  const w = learn(TRAINING, { cat1: true });
  assert.equal(guess(w, byId(TESTING, "cat3")).verdict, "cat");
  assert.equal(guess(w, byId(TESTING, "penguin")).verdict, "unsure");
});

test("everything labelled cat: the bot thinks everything with known clues is a cat", () => {
  const w = learn(TRAINING, Object.fromEntries(TRAINING.map((a) => [a.id, true])));
  for (const a of TESTING) assert.equal(guess(w, a).verdict, "cat", a.id);
});

test("changing your mind replaces the old answer (labels are a map, not a log)", () => {
  const before = learn(TRAINING, { ...HONEST, cat1: false });
  const after = learn(TRAINING, { ...HONEST });
  assert.notDeepEqual(before, after);
  assert.deepEqual(learn(TRAINING, { ...HONEST, cat1: false, ...{ cat1: true } }), after);
});

test("learning does not modify its inputs", () => {
  const labels = { ...HONEST };
  const snapshot = JSON.stringify([TRAINING, labels]);
  learn(TRAINING, labels);
  assert.equal(JSON.stringify([TRAINING, labels]), snapshot);
});

test("unknown, inherited and junk label keys are ignored", () => {
  const empty = learn(TRAINING, {});
  assert.deepEqual(learn(TRAINING, { nope: true }), empty);
  assert.deepEqual(learn(TRAINING, Object.create({ cat1: true })), empty);
  assert.deepEqual(learn(TRAINING, { __proto__: { cat1: true } }), empty);
  assert.deepEqual(learn([], HONEST), empty);
});

test("unknown or repeated clues can't break the maths", () => {
  const odd = [{ id: "x", clues: ["fur", "fur", "wings", "toString", "__proto__"] }];
  const w = learn(odd, { x: true });
  assert.equal(w.fur, 1, "a repeated clue counts once");
  assert.ok(!("wings" in w) && !Object.prototype.hasOwnProperty.call(w, "toString"));
  for (const v of Object.values(w)) assert.ok(Number.isFinite(v));
  assert.deepEqual(guess(w, { clues: ["fur", "fur", "toString", "constructor"] }), { verdict: "cat", score: 1 });
  assert.deepEqual(guess(w, { clues: [] }), { verdict: "unsure", score: 0 });
});

/* ---------- Fair or unfair (bias) ---------- */

const { BIAS, labelsOf, biasGuess } = L;

test("bias data: unique ids, known clues, every example labelled", () => {
  const all = BIAS.narrow.concat(BIAS.extra, [BIAS.test]);
  assert.equal(new Set(all.map((a) => a.id)).size, all.length);
  for (const a of all) for (const c of a.clues) assert.ok(c in BIAS.clues, `${a.id}: ${c}`);
  for (const a of BIAS.narrow.concat(BIAS.extra)) assert.equal(typeof a.isCat, "boolean", a.id);
  assert.ok(!("isCat" in BIAS.test), "the test animal must not come with an answer");
});

test("lopsided examples make Idly unfair to the black cat, as the chat promises", () => {
  assert.equal(biasGuess(BIAS.narrow).verdict, "not-cat");
  assert.ok(BIAS.narrow.filter((a) => a.isCat).every((a) => a.clues.includes("ginger")), "narrow cats are all ginger");
  assert.ok(BIAS.narrow.filter((a) => a.clues.includes("black")).every((a) => !a.isCat), "every black animal is a not-cat");
});

test("fairer examples fix it", () => {
  assert.equal(biasGuess(BIAS.narrow.concat(BIAS.extra)).verdict, "cat");
});

test("the fix comes from seeing black cats: other new examples alone don't fix it", () => {
  const noBlackCats = BIAS.narrow.concat(BIAS.extra.filter((a) => !a.clues.includes("black")));
  assert.notEqual(biasGuess(noBlackCats).verdict, "cat");
  const oneBlackCat = BIAS.narrow.concat(BIAS.extra.filter((a) => a.id === "blackcat1"));
  assert.equal(biasGuess(oneBlackCat).verdict, "cat");
});

test("bias weights only use bias clues, and labelsOf copies answers", () => {
  const w = learn(BIAS.narrow, labelsOf(BIAS.narrow), BIAS.clues);
  assert.deepEqual(Object.keys(w).sort(), Object.keys(BIAS.clues).sort());
  assert.deepEqual(labelsOf([]), {});
  assert.deepEqual(labelsOf([{ id: "a", isCat: 1 }, { id: "b" }]), { a: true, b: false });
  assert.equal(biasGuess([]).verdict, "unsure");
});

/* ---------- How Idly sees pictures ---------- */

const { GRID, PICTURES, parsePicture, countOn } = L;

test("every preset picture is a clean 8×8 grid of 0s and 1s", () => {
  for (const [name, rows] of Object.entries(PICTURES)) {
    assert.equal(rows.length, GRID, name);
    for (const row of rows) assert.match(row, /^[01]{8}$/, name);
    assert.ok(countOn(parsePicture(rows)) > 0, `${name} is blank`);
  }
});

test("parsing always gives an 8×8 grid, whatever it is given", () => {
  for (const input of [undefined, null, [], ["1"], ["111111111111"], ["abc", "1x1"], Array(20).fill("11111111")]) {
    const g = parsePicture(input);
    assert.equal(g.length, GRID);
    for (const row of g) {
      assert.equal(row.length, GRID);
      for (const v of row) assert.ok(v === 0 || v === 1);
    }
  }
  assert.equal(countOn(parsePicture([])), 0, "clear means empty");
  assert.equal(countOn(parsePicture(Array(GRID).fill("11111111"))), GRID * GRID, "full means 64");
  assert.deepEqual(parsePicture(["1x1"])[0].slice(0, 3), [1, 0, 1], "junk becomes 0");
});

test("countOn counts only real 1s", () => {
  assert.equal(countOn([[1, 0, 1], [1, 1, 0]]), 4);
  assert.equal(countOn([[2, "1", true, 1]]), 1);
  assert.equal(countOn([]), 0);
});

/* ---------- Talk like a chatbot ---------- */

test("bigrams count next words, most frequent first, ties alphabetical", () => {
  const afterThe = nextWords(buildBigrams(STORYBOOK), "the");
  assert.equal(afterThe[0].word, "cat");
  for (let i = 1; i < afterThe.length; i++) {
    const [a, b] = [afterThe[i - 1], afterThe[i]];
    assert.ok(a.count > b.count || (a.count === b.count && a.word.localeCompare(b.word) < 0));
  }
});

test("counts add up to how often a word appears before another", () => {
  const table = buildBigrams("a b a b a c");
  assert.deepEqual(nextWords(table, "a"), [{ word: "b", count: 2 }, { word: "c", count: 1 }]);
  assert.deepEqual(nextWords(table, "c"), [], "last word has no next word");
});

test("empty, blank and one-word texts give empty tables", () => {
  for (const t of ["", "   ", "\n\t", "hello"]) assert.deepEqual(Object.keys(buildBigrams(t)), []);
  assert.deepEqual(nextWords(buildBigrams(""), "the"), []);
});

test("extra whitespace doesn't create empty words", () => {
  const table = buildBigrams("  the   cat \n sat  ");
  assert.deepEqual(Object.keys(table).sort(), ["cat", "the"]);
});

test("words that look like object internals are just words", () => {
  const table = buildBigrams("__proto__ constructor toString __proto__ hasOwnProperty");
  assert.deepEqual(nextWords(table, "__proto__").map((o) => o.word).sort(), ["constructor", "hasOwnProperty"]);
  for (const w of ["constructor", "__proto__", "toString"]) assert.deepEqual(nextWords(buildBigrams(STORYBOOK), w), []);
});

test("from every storybook word you can always reach the end of a sentence", () => {
  const table = buildBigrams(STORYBOOK);
  for (const start of Object.keys(table)) {
    const seen = new Set([start]);
    const queue = [start];
    let ends = false;
    while (queue.length && !ends) {
      for (const { word } of nextWords(table, queue.shift())) {
        if (word === ".") ends = true;
        else if (!seen.has(word)) seen.add(word), queue.push(word);
      }
    }
    assert.ok(ends, `"${start}" can never finish a sentence`);
  }
});

test("always picking the top word finishes quickly (no endless sentence)", () => {
  const table = buildBigrams(STORYBOOK);
  for (const start of ["the", "i"]) {
    let word = start;
    let steps = 0;
    while (word !== "." && steps < 20) word = nextWords(table, word)[0].word, steps++;
    assert.equal(word, ".", `top-word path from "${start}" never ends`);
  }
});

/* ---------- Conversation ---------- */

const nodes = Object.entries(FLOW);
const itemText = (i) => (typeof i === "string" ? [i] : typeof i.text === "string" ? [i.text] : i.list || []);
const textsOf = (node) => node.say.flatMap(itemText);
const speakerOf = (item, node) => (typeof item === "object" && item.who) || node.who || DEFAULT_WHO;

function distances(from) {
  const dist = new Map([[from, 0]]);
  const queue = [from];
  while (queue.length) {
    const id = queue.shift();
    for (const r of FLOW[id].replies) if (!dist.has(r.to)) dist.set(r.to, dist.get(id) + 1), queue.push(r.to);
  }
  return dist;
}

test("start node exists and Idly speaks first", () => {
  assert.ok(FLOW[START]);
  assert.equal(speakerOf(FLOW[START].say[0], FLOW[START]), "idly");
  assert.ok(DEFAULT_WHO in CHARACTERS);
});

test("every reply leads to a real node and no node is a dead end", () => {
  for (const [id, node] of nodes) {
    assert.ok(node.say.length > 0, `${id} says nothing`);
    assert.ok(node.replies.length > 0 && node.replies.length <= 7, `${id}: 1 to 7 replies`);
    for (const r of node.replies) assert.ok(FLOW[r.to], `${id} -> missing node ${r.to}`);
  }
});

test("replies are short, unique per node and never loop back to the same node", () => {
  for (const [id, node] of nodes) {
    const labels = node.replies.map((r) => r.label);
    assert.equal(new Set(labels).size, labels.length, `${id}: duplicate reply labels`);
    for (const r of node.replies) {
      assert.ok(r.label.trim().length > 0 && r.label.length <= 28, `${id}: bad label "${r.label}"`);
      assert.notEqual(r.to, id, `${id}: reply loops to itself`);
    }
  }
});

test("every node is reachable from the start", () => {
  const seen = distances(START);
  assert.deepEqual(Object.keys(FLOW).filter((id) => !seen.has(id)), []);
});

// Which level a node belongs to: "level7" and "l7sample" are Level 7. Level 1 nodes have no prefix.
const levelOf = (id) => {
  const m = /^level(\d+)$/.exec(id) || /^l(\d+)[a-zA-Z]/.exec(id);
  return m ? Number(m[1]) : 1;
};
const PICKERS = ["levels", "levelsA", "levelsB"];
const levelIds = (n) => nodes.map(([id]) => id).filter((id) => !PICKERS.includes(id) && levelOf(id) === n);

test("no kid gets stuck: the menu is 2 taps away, or at the end of a quiz or level game", () => {
  // The header's "Start over" button is always there too; this checks the chat itself.
  for (const [id] of nodes) {
    const taps = distances(id).get("menu");
    // Question chains (Level 1 quiz and spot the fake, and every level's games and quiz) may be longer.
    const inChain = /^(quiz|fake)\d/.test(id) || levelOf(id) > 1;
    assert.ok(taps !== undefined && taps <= (inChain ? 8 : 2), `${id} is ${taps} taps from the menu`);
  }
});

test("the menu is the four IDLY letters, then all levels, friends and grown-ups", () => {
  const labels = FLOW.menu.replies.map((r) => r.label);
  assert.deepEqual(labels.slice(0, 4), ["I · Intelligence", "D · Data", "L · Learning", "Y · You"]);
  const targets = FLOW.menu.replies.map((r) => r.to);
  for (const t of ["levels", "friends", "grownups"]) assert.ok(targets.includes(t), t);
});

/* ---------- Levels ---------- */

const LAST = 12;

test("there are 12 chapters, each in its own content/ai/chapter-NN.md", () => {
  assert.deepEqual(LEVELS.map((l) => l.n), [3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
  for (let n = 2; n <= LAST; n++) assert.ok(FLOW[`level${n}`], `level${n} hub`);
  assert.equal(FLOW[`level${LAST + 1}`], undefined);
});

test("the level pickers list every level 2 to 12 exactly once, in order", () => {
  const listed = ["levelsA", "levelsB"].flatMap((p) => FLOW[p].replies.map((r) => r.to)).filter((t) => /^level\d+$/.test(t));
  assert.deepEqual(listed, Array.from({ length: LAST - 1 }, (_, i) => `level${i + 2}`));
  for (const p of ["levelsA", "levelsB"]) {
    for (const r of FLOW[p].replies.filter((x) => /^level\d+$/.test(x.to))) assert.ok(r.label.startsWith(`Ch ${levelOf(r.to)} · `), r.label);
  }
});

test("levels are reachable from the greeting, the menu and the end of the Level 1 quiz", () => {
  assert.ok(FLOW.start.replies.some((r) => r.to === "levels"));
  assert.ok(FLOW.menu.replies.some((r) => r.to === "levels"));
  for (const end of ["quiz3Yes", "quiz3No"]) assert.ok(FLOW[end].replies.some((r) => r.to === "level2"), end);
  const dist = distances("menu");
  for (let n = 2; n <= LAST; n++) assert.ok(dist.get(`level${n}`) <= 3, `level${n} is ${dist.get(`level${n}`)} taps from the menu`);
});

test("every level hub offers its lessons and quiz, and the main menu is one tap away", () => {
  for (let n = 2; n <= LAST; n++) {
    const hub = FLOW[`level${n}`];
    assert.ok(hub.replies.some((r) => r.to === "menu"), `level${n}: main menu`);
    assert.ok(hub.replies.some((r) => r.to === `l${n}q1` || r.to === `l${n}quiz1`), `level${n}: quiz`);
    assert.ok(textsOf(hub)[0].startsWith(`📖 **Chapter ${n}: `), `level${n} opens with its chapter title card`);
    const dist = distances(`level${n}`);
    for (const id of levelIds(n)) assert.ok(dist.has(id), `${id} can't be reached from its hub`);
  }
});

test("each level stays inside itself, except menus and the next level", () => {
  const allowed = new Set(["menu", "games", "moregames", ...PICKERS]);
  for (let n = 2; n <= LAST; n++) {
    const own = new Set(levelIds(n));
    for (const id of own) {
      for (const r of FLOW[id].replies) {
        assert.ok(allowed.has(r.to) || own.has(r.to) || r.to === `level${n + 1}`, `${id} -> ${r.to}`);
      }
    }
  }
});

test("finishing each level's quiz leads to the next level, and Level 12 to graduation", () => {
  for (let n = 3; n < LAST; n++) {
    for (const end of [`l${n}q3Yes`, `l${n}q3No`]) {
      assert.ok(FLOW[end].replies.some((r) => r.to === `level${n + 1}`), `${end} -> level${n + 1}`);
      assert.match(textsOf(FLOW[end]).join(" "), new RegExp(`You finished \\*\\*Chapter ${n}\\*\\*`), end);
    }
  }
  for (const end of ["l2quiz4Yes", "l2quiz4No"]) assert.ok(FLOW[end].replies.some((r) => r.to === "level3"), end);
  for (const end of ["l12q3Yes", "l12q3No"]) assert.deepEqual(FLOW[end].replies.map((r) => r.to), ["l12grad"]);
  const grad = FLOW.l12grad;
  assert.deepEqual([...new Set(grad.say.map((i) => speakerOf(i, grad)))].sort(), Object.keys(CHARACTERS).sort(), "the whole gang cheers");
});

test("it reads like a story: title cards, narration, and a cliffhanger at the end of every chapter", () => {
  assert.ok(textsOf(FLOW.start)[0].startsWith("📖 **Idly's Big Brain Adventure**"), "the story has a title");
  assert.ok(textsOf(FLOW.menu)[0].startsWith("📖 **Chapter 1: "), "Chapter 1 title card");
  const hubs = ["menu", ...Array.from({ length: LAST - 1 }, (_, i) => `level${i + 2}`)];
  const titles = new Set();
  hubs.forEach((hub, i) => {
    const texts = textsOf(FLOW[hub]);
    const m = /^📖 \*\*Chapter (\d+): ([^*]+)\*\*$/.exec(texts[0]);
    assert.ok(m && Number(m[1]) === i + 1, `${hub}: title card for chapter ${i + 1}`);
    titles.add(m[2]);
    assert.ok(texts.slice(1).some((t) => /^\*[^*]+\*/.test(t)), `${hub}: opens with *italic* narration`);
    assert.equal(texts.filter((t) => t.startsWith("📖")).length, 1, `${hub}: one title card`);
  });
  assert.equal(titles.size, LAST, "every chapter has its own title");
  // Each chapter's quiz ends on a cliffhanger, except the last one, which ends the story.
  const ends = { 1: ["quiz3Yes", "quiz3No"], 2: ["l2quiz4Yes", "l2quiz4No"] };
  for (let n = 3; n <= LAST; n++) ends[n] = [`l${n}q3Yes`, `l${n}q3No`];
  for (let n = 1; n < LAST; n++) {
    for (const end of ends[n]) assert.match(textsOf(FLOW[end]).join(" "), /To be continued/, `${end}: cliffhanger`);
  }
  for (const e of ["l12endSchool", "l12endStars", "l12endCafe"]) assert.match(textsOf(FLOW[e]).join(" "), /\*\*The end\.\*\*/, e);
  // The chapter pickers use the same titles as the title cards.
  for (const p of ["levelsA", "levelsB"]) {
    for (const r of FLOW[p].replies.filter((x) => /^level\d+$/.test(x.to))) {
      assert.ok(textsOf(FLOW[r.to])[0].includes(r.label.replace(/^Ch \d+ · /, "")), `${r.label} matches its title card`);
    }
  }
});

test("each level introduces its new words in bold", () => {
  const words = { 2: ["weights", "loss", "overfitting", "tokens", "context window", "prompt", "server"] };
  for (const l of LEVELS) words[l.n] = l.words;
  for (let n = 2; n <= LAST; n++) {
    assert.ok(words[n].length >= 3, `level ${n} teaches at least 3 new words`);
    const all = levelIds(n).flatMap((id) => textsOf(FLOW[id])).join(" ").toLowerCase();
    for (const w of words[n]) assert.ok(all.includes(`**${w.toLowerCase()}**`), `level ${n}: ${w} should be introduced in bold`);
  }
});

test("every Yes/No answer pair belongs to one question, with exactly one right answer", () => {
  const rightStart = /^(Correct|Exactly|Right|Great detective work)!/;
  for (const [id] of nodes) {
    if (!/Yes$/.test(id) || levelOf(id) < 3) continue;
    const q = id.slice(0, -3);
    assert.ok(FLOW[q] && FLOW[`${q}No`], `${id}: needs ${q} and ${q}No`);
    assert.deepEqual(FLOW[q].replies.map((r) => r.to).sort(), [`${q}No`, `${q}Yes`].sort(), `${q}: two answers`);
    assert.ok(rightStart.test(textsOf(FLOW[id])[0]), `${id} should start with Correct!`);
    assert.ok(!rightStart.test(textsOf(FLOW[`${q}No`])[0]), `${q}No should not say Correct`);
    assert.deepEqual(FLOW[id].replies, FLOW[`${q}No`].replies, `${q}: both answers continue the same way`);
  }
});

test("right answers aren't always on the same side", () => {
  for (const l of LEVELS) {
    const sides = Object.keys(l.nodes).filter((id) => FLOW[`${id}Yes`]).map((id) => FLOW[id].replies[0].to.endsWith("Yes"));
    assert.ok(sides.includes(true) && sides.includes(false), `level ${l.n}: mix up where the right answer is`);
  }
});

test("hot and cold: every wrong nudge explains itself and sends you back to try again", () => {
  for (const step of ["l2hot1", "l2hot2", "l2hot3"]) {
    const outs = FLOW[step].replies.map((r) => r.to);
    assert.equal(outs.length, 2, step);
    const oops = outs.filter((o) => o.endsWith("Oops"));
    assert.deepEqual(oops, [`${step}Oops`], `${step}: exactly one wrong nudge`);
    assert.deepEqual(FLOW[oops[0]].replies.map((r) => r.to), [step], `${oops[0]} should go back to ${step}`);
  }
  assert.deepEqual(distances("l2hot1").get("l2hotWin"), 3, "three right nudges win");
});

test("every lesson and game is at most 2 taps from the menu", () => {
  const dist = distances("menu");
  const lessons = ["what", "where", "mistakes", "teach", "bias", "pixels", "words", "poori", "safety", "fake1", "quiz1", "friends", "grownups"];
  for (const id of lessons) assert.ok(dist.get(id) <= 2, `${id} is ${dist.get(id)} taps from the menu`);
});

test("every game widget is used somewhere, and every lesson letter has 3 lessons", () => {
  const used = new Set(nodes.flatMap(([, n]) => n.say.filter((i) => i.widget).map((i) => i.widget)));
  assert.deepEqual([...used].sort(), [...WIDGETS].sort());
  for (const l of ["letterI", "letterD", "letterL", "letterY"]) assert.equal(FLOW[l].replies.filter((r) => r.to !== "menu").length, 3, l);
});

test("the greeting explains what IDLY stands for", () => {
  const all = textsOf(FLOW[START]).join(" ").replace(/\*/g, "");
  assert.match(all, /Intelligence, Data, Learning & You/);
});

test("items are well formed, speakers are real friends, widgets exist and Ko-fi appears", () => {
  let kofi = 0;
  for (const [id, node] of nodes) {
    if (node.who !== undefined) assert.ok(node.who in CHARACTERS, `${id}: unknown speaker ${node.who}`);
    for (const item of node.say) {
      if (typeof item === "string") continue;
      const keys = Object.keys(item).sort().join(",");
      if (typeof item.text === "string") assert.ok(keys === "text,who" && item.who in CHARACTERS, `${id}: bad speaker item ${keys}`);
      else if (item.list) assert.ok(keys === "list" && item.list.length > 0 && item.list.every((s) => typeof s === "string"), id);
      else if (item.widget) assert.ok(keys === "widget" && WIDGETS.includes(item.widget), `${id}: bad widget ${item.widget}`);
      else if (item.kofi === true) assert.equal(keys, "kofi"), kofi++;
      else assert.fail(`${id}: unknown item ${JSON.stringify(item)}`);
    }
  }
  assert.equal(kofi, 1, "Ko-fi appears exactly once in the chat");
  assert.equal(KOFI_URL, "https://ko-fi.com/ganapathy");
});

test("every friend speaks, and the gang introduces all of them by name", () => {
  const speakers = new Set(nodes.flatMap(([, n]) => n.say.map((i) => speakerOf(i, n))));
  assert.deepEqual([...speakers].sort(), Object.keys(CHARACTERS).sort());
  const intro = FLOW.friends;
  const introduced = new Set(intro.say.map((i) => speakerOf(i, intro)));
  assert.deepEqual([...introduced].sort(), Object.keys(CHARACTERS).sort());
  for (const [who, c] of Object.entries(CHARACTERS)) {
    if (who === "idly") continue;
    const line = intro.say.find((i) => i.who === who).text;
    assert.ok(line.includes(`**${c.name}**`), `${who} should say their name in bold`);
  }
});

test("friends' names are unique and short", () => {
  const names = Object.values(CHARACTERS).map((c) => c.name);
  assert.equal(new Set(names).size, names.length);
  for (const n of names) assert.ok(n.length <= 10, n);
});

test("bot messages are bubble-sized in every story, and their **bold** markers are balanced", () => {
  for (const [id, node] of nodes) {
    for (const raw of textsOf(node)) {
      const longest = Math.max(...STORIES.map((st) => S.fill(raw, st.vars).length));
      assert.ok(raw.trim().length > 0 && longest <= 240, `${id}: message too long or empty (${longest} in the longest story)`);
      const t = S.fill(raw, STORIES[0].vars);
      assert.equal((t.match(/\*\*/g) || []).length % 2, 0, `${id}: unbalanced ** in "${t}"`);
      assert.ok(!/<[a-z]/i.test(t), `${id}: raw HTML in copy`);
    }
  }
});

test("each quiz and spot-the-fake question has one right and one wrong answer, both moving on", () => {
  const rightStart = /^(Correct|Exactly|Right|Great detective work)!/;
  for (const q of ["quiz1", "quiz2", "quiz3", "fake1", "fake2", "l2exam", "l2prompt1", "l2prompt2", "l2quiz1", "l2quiz2", "l2quiz3", "l2quiz4"]) {
    const outs = FLOW[q].replies.map((r) => r.to);
    assert.equal(outs.length, 2, q);
    const next = (id) => FLOW[id].replies.map((r) => r.to);
    assert.deepEqual(next(outs[0]), next(outs[1]), `${q}: right and wrong answers should continue the same way`);
    const verdicts = outs.map((o) => rightStart.test(textsOf(FLOW[o])[0]));
    assert.deepEqual(verdicts.sort(), [false, true], `${q}: needs exactly one right answer`);
  }
});

test("the chat never asks a child for personal information", () => {
  const asks = /\b(what('?s| is) your (name|age|school|address|email|phone)|how old are you|where do you live|tell me your|send (me )?a (photo|picture))\b/i;
  for (const [id, node] of nodes) for (const t of textsOf(node)) assert.ok(!asks.test(t), `${id}: "${t}"`);
});

test("conversation data is plain JSON: no functions or hidden behaviour", () => {
  assert.deepEqual(JSON.parse(JSON.stringify(FLOW)), FLOW);
  assert.deepEqual(JSON.parse(JSON.stringify(CHARACTERS)), CHARACTERS);
});

test("the About note credits the author and says how the lessons may be reused", () => {
  const all = textsOf(FLOW.about).join(" ");
  assert.match(all, /Made by Ganapathy Subramanian Ramachandran\./);
  assert.match(all, /\*\*CC BY 4\.0\*\*/);
  assert.match(all, /credit/);
});

/* ---------- Mix-and-match story ---------- */

test("story details: every placeholder is a known detail, every detail is used, every combination fills in", () => {
  const known = new Set(STORIES.flatMap((st) => Object.keys(st.vars)));
  const used = new Set();
  for (const [id, node] of nodes) {
    for (const t of [...textsOf(node), ...node.replies.map((r) => r.label)]) {
      for (const k of S.placeholders(t)) {
        assert.ok(known.has(k), `${id}: unknown {${k}}`);
        used.add(k);
      }
    }
  }
  assert.deepEqual([...used].sort(), [...known].sort(), "unused story details");
  assert.equal(STORIES.length, 81, "3 × 3 × 3 × 3 combinations");
  for (const st of STORIES) for (const [, node] of nodes) for (const t of textsOf(node)) assert.deepEqual(S.placeholders(S.fill(t, st.vars)), [], t);
  for (const group of Object.values(STORY.pick)) {
    const keys = (o) => Object.keys(o).sort().join(",");
    for (const o of group) assert.equal(keys(o), keys(group[0]), "every option fills the same details");
  }
});

test("secrets: three hidden replies, one per flag, each the only way into its secret scene", () => {
  const hidden = nodes.flatMap(([id, node]) => node.replies.filter((r) => r.when).map((r) => ({ from: id, ...r })));
  assert.deepEqual(hidden.map((r) => r.when).sort(), Object.keys(STORY.chance).sort());
  assert.deepEqual(hidden.map((r) => r.to).sort(), ["l12secret", "l1secret", "l6secret"]);
  for (const r of hidden) {
    const open = nodes.flatMap(([, n]) => n.replies).filter((x) => x.to === r.to && !x.when);
    assert.deepEqual(open, [], `${r.to} can only be found through its hidden reply`);
    assert.ok(S.visibleReplies(FLOW[r.from].replies, { [r.when]: false }).every((x) => x.to !== r.to), `${r.from}: hidden when off`);
    assert.ok(S.visibleReplies(FLOW[r.from].replies, { [r.when]: true }).some((x) => x.to === r.to), `${r.from}: shown when on`);
    assert.match(textsOf(FLOW[r.to]).join(" "), /Secret \d of 3 found/, `${r.to} says which secret it is`);
    assert.ok(distances(r.to).get("menu") <= 2, `${r.to} leads back`);
  }
  for (const [id, node] of nodes) assert.ok(node.replies.some((r) => !r.when), `${id}: never only secret replies`);
});

test("three endings after graduation, each different, each can try another", () => {
  const endings = FLOW.l12grad.replies.map((r) => r.to);
  assert.deepEqual(endings, ["l12endSchool", "l12endStars", "l12endCafe"]);
  assert.equal(new Set(endings.map((e) => textsOf(FLOW[e])[0])).size, 3);
  for (const e of endings) assert.ok(FLOW[e].replies.some((r) => r.to === "l12grad"), `${e}: try another ending`);
});

test("pickStory gives every detail a chance, and secrets are sometimes hidden", () => {
  let seed = 1;
  const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const seen = {};
  for (let i = 0; i < 300; i++) {
    const st = S.pickStory(STORY, rand);
    for (const [k, v] of Object.entries(st.vars)) (seen[k] = seen[k] || new Set()).add(v);
    for (const [k, v] of Object.entries(st.flags)) (seen[k] = seen[k] || new Set()).add(v);
  }
  for (const k of ["weather", "sender", "cousin", "trip"]) assert.equal(seen[k].size, 3, k);
  for (const k of ["secret1", "secret2", "secret3"]) assert.equal(seen[k].size, 2, k);
});

/* ---------- Train a brain cell ---------- */

test("brain cell: every question can be done, isn't done at once, and just following the hints gets there", () => {
  const asked = new Set();
  for (let i = 0; i < 2000; i++) {
    const { ask, clues, examples, hidden } = L.makeDecision(Math.random);
    asked.add(ask);
    assert.equal(clues.length, 3);
    assert.equal(new Set(examples.map((e) => e.on.join())).size, 5, "five different examples");
    assert.deepEqual(L.wrongOnes(hidden, examples), [], "the hidden weights get them all right");
    assert.ok(hidden.every((w) => w && Math.abs(w) <= 3));
    const weights = [0, 0, 0];
    assert.ok(L.wrongOnes(weights, examples).length >= 2, "something to do");
    let nudges = 0;
    for (let bad; (bad = L.wrongOnes(weights, examples)[0]); ) {
      // The clue that is furthest from its end: "nudge one of its clues".
      const i2 = bad.on.slice().sort((a, b) => (bad.yes ? weights[a] - weights[b] : weights[b] - weights[a]))[Math.floor(Math.random() * bad.on.length)];
      const to = weights[i2] + (bad.yes ? 1 : -1);
      if (Math.abs(to) <= L.MOST) weights[i2] = to;
      assert.ok(++nudges < 400, `${ask} ${JSON.stringify(examples)}: still not done, ${weights}`);
    }
  }
  assert.equal(asked.size, L.DECISIONS.length);
});

/* ---------- May I? ---------- */

test("may I: half the steps need a person, every step says what happens, and all of them turn up", () => {
  const seen = new Set();
  for (let k = 0; k < 300; k++) {
    const six = L.dealErrands(Math.random);
    assert.deepEqual([six.length, new Set(six).size, six.filter((e) => e.ask).length], [6, 6, 3]);
    six.forEach((e) => seen.add(e));
  }
  assert.equal(seen.size, L.ERRANDS.length);
  for (const e of L.ERRANDS) {
    assert.ok(e.emoji && e.step && e.went && !!e.ask === !!e.waited, e.step);
    assert.ok(`${e.went} ${e.ask || ""} Next time: wait!`.length <= 105, `${e.step}: too long for the space kept free`);
  }
});

/* ---------- The apple checker ---------- */

test("the apple checker: no line is perfect, the two jobs want different ones, and each best line is the only one", () => {
  for (const crate of L.CRATES) {
    assert.deepEqual([crate.good.length, crate.rotten.length], [8, 4]);
    const { apples } = L.makeCrate(() => 0.5, null);
    assert.equal(apples.length, 12);
    const all = [...crate.good.map((spots) => ({ spots, rotten: false })), ...crate.rotten.map((spots) => ({ spots, rotten: true }))];
    for (const line of L.LINES) assert.ok(L.sortApples(all, line).right < 12, "some mistake every time");
    assert.deepEqual(L.sortApples(all, 6), { missed: 4, wasted: 0, right: 8 }, "never: the apples that always say fresh");
    const best = L.JOBS.map((job) => L.LINES.filter((line) => L.judgeLine(all, line, job) === "best"));
    assert.deepEqual(best.map((b) => b.length), [1, 1], JSON.stringify(crate));
    assert.ok(best[0][0] < best[1][0], "stricter for the lunch boxes");
  }
  const seen = new Set();
  let before = null;
  for (let i = 0; i < 60; i++) {
    const c = L.makeCrate(Math.random, before);
    assert.notEqual(c.crate, before, "other apples each time");
    before = c.crate;
    seen.add(L.CRATES.indexOf(c.crate));
  }
  assert.equal(seen.size, L.CRATES.length);
});

/* ---------- Out of the noise ---------- */

test("noise: every picture is its own, starts as speckles that tell nothing, and ends as the picture", () => {
  for (const w of L.WISHES) assert.ok(w.rows.length === L.SIDE && w.rows.every((r) => /^[#.]{12}$/.test(r)), w.name);
  const apart = (a, b) => a.rows.join("").split("").filter((c, i) => c !== b.rows.join("")[i]).length;
  for (const a of L.WISHES) for (const b of L.WISHES) if (a !== b) assert.ok(apart(a, b) >= 30, `${a.name} and ${b.name} look alike: ${apart(a, b)}`);
  const wished = new Set();
  for (let k = 0; k < 500; k++) {
    const p = L.makeNoise(Math.random);
    wished.add(p.wish.name);
    assert.ok(new Set(p.options).size === 4 && p.options.includes(p.wish));
    const real = p.wish.rows.join("").split("").map((c) => c === "#");
    const wrong = Array.from({ length: L.CLEANS + 1 }, (_, n) => L.cleaned(p, p.wish, n).filter((on, i) => on !== real[i]).length);
    for (let n = 1; n <= L.CLEANS; n++) assert.ok(wrong[n] <= wrong[n - 1], "a clean never makes it worse");
    assert.equal(wrong[L.CLEANS], 0);
    for (const o of p.options) assert.deepEqual(L.cleaned(p, o, 0), p.speckles, "at first the speckles are the same, whatever the wish");
  }
  assert.equal(wished.size, L.WISHES.length);
});
