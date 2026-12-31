// Coding lesson tests: robot and recipe logic, and the conversation graph.
// Node built-ins only: node --test tests/coding.test.js
"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const L = require("../../shared/js/coding-logic.js");
const { CODING: C, AI } = require("./lessons.js"); // built from content/*/*.md, like the pages do
const S = require("../../engine/js/story.js");
const { FLOW, START, DEFAULT_WHO, CHARACTERS, WIDGETS, WORDS, LAST_LEVEL, KOFI_URL, STORY } = C;
const STORIES = S.allStories(STORY); // every cast × obstacle × place combination, all secrets on

const block = (dir, times = 1) => ({ dir, times });
const prog = (s) => s.split(" ").map((t) => { const [d, n] = t.split("x"); return block(d, n ? Number(n) : 1); });

/* ---------- Recipe ---------- */

test("recipe: five steps, shown jumbled, every step shown exactly once", () => {
  assert.equal(L.RECIPE.length, 5);
  assert.deepEqual([...L.RECIPE_JUMBLED].sort(), [0, 1, 2, 3, 4]);
  assert.notDeepEqual([...L.RECIPE_JUMBLED], [0, 1, 2, 3, 4], "actually jumbled");
  assert.notEqual(L.RECIPE_JUMBLED[0], 0, "the first button isn't the first step");
});

test("recipe: only the next step counts", () => {
  assert.ok(L.isNextStep(0, 0));
  assert.ok(!L.isNextStep(0, 1));
  assert.ok(L.isNextStep(4, 4));
  for (const bad of [[5, 5], [-1, -1], [0, "0"], [NaN, 0], [0, 0.5], [null, 0]]) assert.ok(!L.isNextStep(...bad), String(bad));
});

/* ---------- Robot ---------- */

// Fewest moves from start to goal (breadth-first search).
function fewestMoves(p) {
  const key = ([x, y]) => `${x},${y}`;
  const seen = new Map([[key(p.start), 0]]);
  const queue = [p.start];
  while (queue.length) {
    const [x, y] = queue.shift();
    for (const [dx, dy] of Object.values(L.DIRS)) {
      const n = [x + dx, y + dy];
      if (n[0] < 0 || n[1] < 0 || n[0] >= p.size || n[1] >= p.size || L.isWall(p, ...n) || seen.has(key(n))) continue;
      seen.set(key(n), seen.get(key([x, y])) + 1);
      queue.push(n);
    }
  }
  return seen.get(key(p.goal));
}

test("robot puzzles: solvable, start and goal free, walls inside the grid, best is honest", () => {
  for (const [name, p] of Object.entries(L.PUZZLES)) {
    assert.ok(!L.isWall(p, ...p.start) && !L.isWall(p, ...p.goal), name);
    assert.notDeepEqual(p.start, p.goal, name);
    for (const [x, y] of p.walls) assert.ok(x >= 0 && y >= 0 && x < p.size && y < p.size, `${name}: wall off the grid`);
    assert.ok(Object.isFrozen(p) && Object.isFrozen(p.walls), `${name} is frozen`);
  }
  assert.equal(fewestMoves(L.PUZZLES.first), 5, "first: the chat promises 5 steps");
  assert.equal(L.PUZZLES.first.best, 5);
  assert.equal(fewestMoves(L.PUZZLES.loops), 8);
  assert.equal(L.PUZZLES.loops.best, 2, "the chat promises 2 steps with loops");
  assert.ok(fewestMoves(L.PUZZLES.loops) <= L.MAX_BLOCKS, "solvable without loops too");
});

test("robot: the promised programs win", () => {
  const first = L.run(L.PUZZLES.first, prog("down down right right right"));
  assert.equal(first.outcome, "goal");
  assert.equal(first.path.length, 6);
  const loops = L.run(L.PUZZLES.loops, prog("downx4 rightx4"));
  assert.equal(loops.outcome, "goal");
  assert.equal(L.moveCount(prog("downx4 rightx4")), 8);
});

test("robot: walls, edges and running out of steps are reported at the right move", () => {
  const p = L.PUZZLES.first;
  assert.deepEqual(L.run(p, prog("right")), { outcome: "wall", path: [[0, 0]], move: 1 });
  assert.deepEqual(L.run(p, prog("up")), { outcome: "edge", path: [[0, 0]], move: 1 });
  assert.deepEqual(L.run(p, prog("left")).outcome, "edge");
  const short = L.run(p, prog("down down right"));
  assert.equal(short.outcome, "short");
  assert.deepEqual(short.path.at(-1), [1, 2]);
  const wallLater = L.run(L.PUZZLES.loops, prog("down rightx2"));
  assert.equal(wallLater.outcome, "wall");
  assert.equal(wallLater.move, 2);
});

test("robot: stops as soon as it reaches the idli, even with steps left", () => {
  const r = L.run(L.PUZZLES.first, prog("down down rightx3 down down"));
  assert.equal(r.outcome, "goal");
  assert.deepEqual(r.path.at(-1), L.PUZZLES.first.goal);
});

test("robot: junk programs can't break it", () => {
  const p = L.PUZZLES.first;
  for (const junk of [null, undefined, "down", 3, {}]) assert.equal(L.run(p, junk).outcome, "empty", String(junk));
  assert.equal(L.run(p, []).outcome, "empty");
  for (const bad of [[{ dir: "north", times: 1 }], [{ dir: "down", times: 0 }], [{ dir: "down", times: 5 }], [{ dir: "down", times: 1.5 }],
    [{ dir: "__proto__", times: 1 }], [{ dir: "constructor", times: 1 }], [null], ["down"]]) {
    assert.equal(L.run(p, bad).outcome, "bad", JSON.stringify(bad));
  }
  assert.equal(L.run(p, Array(L.MAX_BLOCKS + 1).fill(block("down"))).outcome, "bad", "too many blocks");
});

test("robot editing: add, repeat, undo, and the memory limit", () => {
  let p = [];
  p = L.addStep(p, "down");
  p = L.setRepeat(p, 4);
  p = L.addStep(p, "right");
  assert.deepEqual(p, [block("down", 4), block("right")]);
  assert.deepEqual(L.setRepeat(p, 9), p, "repeat too big");
  assert.deepEqual(L.setRepeat([], 2), [], "nothing to repeat");
  assert.deepEqual(L.addStep(p, "sideways"), p);
  assert.deepEqual(L.undo(p), [block("down", 4)]);
  assert.deepEqual(L.undo([]), []);
  let full = [];
  for (let i = 0; i < 20; i++) full = L.addStep(full, "left");
  assert.equal(full.length, L.MAX_BLOCKS);
  const before = [block("up")];
  L.addStep(before, "down");
  L.setRepeat(before, 3);
  assert.deepEqual(before, [block("up")], "editing never changes the old program");
});

test("robot labels", () => {
  assert.equal(L.blockLabel(block("down")), "⬇️ down");
  assert.equal(L.blockLabel(block("right", 3)), "➡️ right ×3");
});

/* ---------- Conversation ---------- */

const nodes = Object.entries(FLOW);
const itemText = (i) => (typeof i === "string" ? [i] : typeof i.text === "string" ? [i.text] : i.list || []);
const textsOf = (node) => node.say.flatMap(itemText);
const speakerOf = (item, node) => (typeof item === "object" && item.who) || node.who || DEFAULT_WHO;
const FACES = [...new Set(STORY.pick.cast.map((c) => c.face))];
// Every speaker a node could have across all stories.
const speakersOf = (item, node) => { const w = speakerOf(item, node); return w === "{face}" ? FACES : [w]; };
function distances(from) {
  const dist = new Map([[from, 0]]);
  const queue = [from];
  while (queue.length) {
    const id = queue.shift();
    for (const r of FLOW[id].replies) if (!dist.has(r.to)) dist.set(r.to, dist.get(id) + 1), queue.push(r.to);
  }
  return dist;
}

test("Dosai greets first, and the gang is the same as in the AI lesson", () => {
  assert.equal(speakerOf(FLOW[START].say[0], FLOW[START]), "dosa");
  assert.deepEqual(CHARACTERS, AI.CHARACTERS);
  assert.equal(KOFI_URL, AI.KOFI_URL);
});

test("every reply leads somewhere real, no dead ends, no self-loops, short unique labels", () => {
  for (const [id, node] of nodes) {
    assert.ok(node.say.length > 0, id);
    assert.ok(node.replies.length > 0 && node.replies.length <= 7, `${id}: 1 to 7 replies`);
    const labels = node.replies.map((r) => r.label);
    assert.equal(new Set(labels).size, labels.length, `${id}: duplicate labels`);
    for (const r of node.replies) {
      assert.ok(FLOW[r.to], `${id} -> missing ${r.to}`);
      assert.notEqual(r.to, id, `${id} loops to itself`);
      assert.ok(r.label.trim() && r.label.length <= 28, `${id}: bad label "${r.label}"`);
    }
  }
});

test("everything is reachable, and the menu is never far", () => {
  const seen = distances(START);
  assert.deepEqual(Object.keys(FLOW).filter((id) => !seen.has(id)), []);
  for (const [id] of nodes) {
    const taps = distances(id).get("menu");
    // Questions, quizzes and story choices (forks, endings, secret scenes) may be a few taps further.
    const inChain = /^c\d+q\d|Q(Yes|No)?$|fork|stove|shelf|party|end[A-Z]|secret/.test(id);
    assert.ok(taps !== undefined && taps <= (inChain ? 6 : 2), `${id} is ${taps} taps from the menu`);
  }
});

test("levels: the menu lists every level, each hub has its quiz, and each quiz leads on", () => {
  // The menu lists chapters directly, or (8+ chapters) through pickers like menuA / menuB, in order.
  const pickers = ["menu", ...FLOW.menu.replies.map((r) => r.to).filter((to) => /^menu[A-Z]$/.test(to))];
  const listed = pickers.flatMap((id) => FLOW[id].replies.filter((r) => /^code\d+$/.test(r.to)));
  assert.deepEqual(listed.map((r) => r.to), Array.from({ length: LAST_LEVEL }, (_, i) => `code${i + 1}`));
  for (const r of listed) assert.match(r.label, /^Chapter \d+ · /);
  for (let n = 1; n <= LAST_LEVEL; n++) {
    const hub = FLOW[`code${n}`];
    assert.ok(textsOf(hub)[0].includes(`📖 **Chapter ${n}:`), `code${n} names its chapter`);
    assert.ok(hub.replies.some((r) => r.to === `c${n}q1`), `code${n}: quiz`);
    assert.ok(hub.replies.some((r) => r.to === "menu"), `code${n}: menu`);
    for (const end of [`c${n}q3Yes`, `c${n}q3No`]) {
      assert.match(textsOf(FLOW[end]).join(" "), new RegExp(`You finished \\*\\*Chapter ${n}\\*\\*`), end);
      if (n < LAST_LEVEL) assert.ok(FLOW[end].replies.some((r) => r.to === `code${n + 1}`), `${end} -> next level`);
    }
  }
});

test("it reads like a story: chapters open with narration, end on a cliffhanger, and link on", () => {
  for (let n = 1; n <= LAST_LEVEL; n++) {
    const own = nodes.filter(([id]) => id === `code${n}` || (id.startsWith(`c${n}`) && !/q\d/.test(id)));
    const all = own.flatMap(([, node]) => textsOf(node)).join(" ");
    assert.match(all, /\*[A-Z][^*]+\*/, `chapter ${n} has *italic* narration`);
    assert.ok(all.includes("Botty"), `Botty is in chapter ${n}`);
    // The story path: from the chapter start, "What happens next? ▶" and the puzzle replies reach the puzzle.
    const widget = own.find(([, node]) => node.say.some((i) => i.widget));
    assert.ok(widget && distances(`code${n}`).get(widget[0]) <= 6, `chapter ${n}: puzzle within a few taps`);
    if (n < LAST_LEVEL) {
      assert.ok(/To be continued/.test(all), `chapter ${n} ends on a cliffhanger`);
      assert.ok(own.some(([, node]) => node.replies.some((r) => r.to === `code${n + 1}`)), `chapter ${n} links to chapter ${n + 1}`);
    }
  }
  for (const end of ["c3endDance", "c3endSong", "c3endFire"]) assert.ok(textsOf(FLOW[end]).join(" ").includes("To be continued"), end);
  const lastOwn = nodes.filter(([id]) => id.startsWith(`c${LAST_LEVEL}`) && !/q\d/.test(id));
  assert.ok(lastOwn.some(([, node]) => textsOf(node).join(" ").includes("The end… for now!")), "the last chapter ends the story (for now)");
});

test("each level introduces its new words in bold", () => {
  for (let n = 1; n <= LAST_LEVEL; n++) {
    const all = nodes.filter(([id]) => id === `code${n}` || id.startsWith(`c${n}`)).flatMap(([, node]) => textsOf(node)).join(" ").toLowerCase();
    assert.ok(WORDS[n].length >= 3, `level ${n}`);
    for (const w of WORDS[n]) assert.ok(all.includes(`**${w.toLowerCase()}**`), `level ${n}: **${w}**`);
  }
});

test("every question has exactly one right answer, and both answers continue the same way", () => {
  const rightStart = /^(Correct|Exactly|Right)!/;
  let questions = 0;
  for (const [id] of nodes) {
    if (!id.endsWith("Yes")) continue;
    const q = id.slice(0, -3);
    questions++;
    assert.deepEqual(FLOW[q].replies.map((r) => r.to).sort(), [`${q}No`, `${q}Yes`].sort(), q);
    assert.ok(rightStart.test(textsOf(FLOW[id])[0]), `${id} starts with Correct!`);
    assert.ok(!rightStart.test(textsOf(FLOW[`${q}No`])[0]), `${q}No`);
    assert.deepEqual(FLOW[id].replies, FLOW[`${q}No`].replies, q);
  }
  assert.ok(questions >= 3 * LAST_LEVEL);
  const firstIsRight = nodes.filter(([id]) => FLOW[`${id}Yes`]).map(([id]) => FLOW[id].replies[0].to.endsWith("Yes"));
  assert.ok(firstIsRight.includes(true) && firstIsRight.includes(false), "mix up where the right answer is");
});

test("items are well formed, every widget is used, Ko-fi once, every friend speaks", () => {
  let kofi = 0;
  const used = new Set();
  const speakers = new Set();
  for (const [id, node] of nodes) {
    if (node.who !== undefined) assert.ok(node.who in CHARACTERS || node.who === "{face}", id);
    for (const item of node.say) {
      for (const w of speakersOf(item, node)) speakers.add(w);
      if (typeof item === "string") continue;
      const keys = Object.keys(item).sort().join(",");
      if (typeof item.text === "string") assert.ok(keys === "text,who" && item.who in CHARACTERS, id);
      else if (item.list) assert.ok(keys === "list" && item.list.every((s) => typeof s === "string"), id);
      else if (item.widget) assert.ok(keys === "widget" && WIDGETS.includes(item.widget), id), used.add(item.widget);
      else if (item.kofi === true) kofi++;
      else assert.fail(`${id}: unknown item`);
    }
  }
  assert.deepEqual([...used].sort(), [...WIDGETS].sort());
  assert.equal(kofi, 1);
  assert.deepEqual([...speakers].sort(), Object.keys(CHARACTERS).sort());
  for (const who of ["idly", "poori", "vada", "pongal"]) {
    assert.ok(FLOW.friends.say.some((i) => i.who === who && i.text.includes(`**${CHARACTERS[who].name}**`)), who);
  }
});

test("copy is bubble-sized in every story, bold is balanced, no HTML, and it never asks for personal info", () => {
  const asks = /\b(what('?s| is) your (name|age|school|address|email|phone)|how old are you|where do you live|tell me your|send (me )?a (photo|picture))\b/i;
  for (const [id, node] of nodes) {
    for (const raw of textsOf(node)) {
      const longest = Math.max(...STORIES.map((st) => S.fill(raw, st.vars).length));
      assert.ok(raw.trim() && longest <= 240, `${id}: ${longest} chars in the longest story`);
      const t = S.fill(raw, STORIES[0].vars);
      assert.equal((t.match(/\*\*/g) || []).length % 2, 0, `${id}: unbalanced **`);
      assert.ok(!/<[a-z]/i.test(t), `${id}: HTML`);
      assert.ok(!asks.test(t), `${id}: asks for personal info`);
    }
  }
});

test("conversation is plain JSON, and counted level hubs exist", () => {
  assert.deepEqual(JSON.parse(JSON.stringify(FLOW)), FLOW);
  const counter = require("../../engine/js/counter.js");
  const table = counter.buildTable(C);
  for (let n = 1; n <= LAST_LEVEL; n++) assert.equal(table[`code${n}`], `/study/coding/level${n}`);
  for (let n = 1; n <= LAST_LEVEL; n++) assert.ok(C.CHAPTERS[n - 1].solved.length === 1, `chapter ${n} has one puzzle`);
});

test("the About note credits the author and says how the lessons may be reused", () => {
  const all = textsOf(FLOW.about).join(" ");
  assert.match(all, /Made by Ganapathy Subramanian Ramachandran\./);
  assert.match(all, /\*\*CC BY 4\.0\*\*/);
  assert.match(all, /credit/);
});

/* ---------- Mix-and-match stories ---------- */

test("story pieces: every placeholder in the text is a story detail, and every detail is used", () => {
  const known = new Set(STORIES.flatMap((st) => Object.keys(st.vars)));
  const used = new Set();
  for (const [id, node] of nodes) {
    const texts = [...textsOf(node), ...node.replies.map((r) => r.label), node.who || ""];
    for (const t of texts) for (const k of S.placeholders(t)) {
      assert.ok(known.has(k), `${id}: unknown {${k}}`);
      used.add(k);
    }
  }
  assert.deepEqual([...used].sort(), [...known].sort(), "unused story details");
  // Every combination fills every placeholder, and every cast entry has the same details.
  const keys = (o) => Object.keys(o).sort().join(",");
  for (const group of Object.values(STORY.pick)) for (const o of group) assert.equal(keys(o), keys(group[0]));
  for (const st of STORIES) {
    for (const [, node] of nodes) for (const t of textsOf(node)) assert.deepEqual(S.placeholders(S.fill(t, st.vars)), [], t);
  }
  assert.equal(STORIES.length, 27, "3 casts × 3 obstacles × 3 places");
});

test("story pieces: the friend in the story is a real member of the gang, with a face", () => {
  for (const c of STORY.pick.cast) {
    assert.ok(c.face in CHARACTERS, c.face);
    assert.equal(CHARACTERS[c.face].name, c.friend);
  }
});

test("pickStory: one of each, seeded randomness repeats, and every option can come up", () => {
  const L2 = require("../../shared/js/coding-logic.js");
  const a = S.pickStory(STORY, L2.seeded(1));
  const b = S.pickStory(STORY, L2.seeded(1));
  assert.deepEqual(a, b);
  assert.ok(Object.isFrozen(a) && Object.isFrozen(a.vars) && Object.isFrozen(a.flags));
  const seen = { friend: new Set(), obstacles: new Set(), place: new Set(), secret1: new Set() };
  const r = L2.seeded(2);
  for (let i = 0; i < 200; i++) {
    const st = S.pickStory(STORY, r);
    for (const k of ["friend", "obstacles", "place"]) seen[k].add(st.vars[k]);
    seen.secret1.add(st.flags.secret1);
  }
  assert.equal(seen.friend.size, 3);
  assert.equal(seen.obstacles.size, 3);
  assert.equal(seen.place.size, 3);
  assert.deepEqual([...seen.secret1].sort(), [false, true], "secrets sometimes hidden, sometimes not");
});

test("pickStory and fill can't be tricked by odd specs or text", () => {
  assert.deepEqual(S.pickStory(null), S.EMPTY);
  assert.deepEqual(S.pickStory("x"), S.EMPTY);
  const st = S.pickStory({ pick: { "bad key": [{ a: "1" }], g: [{ ok: "yes", n: 3, "x y": "no", __proto__: { evil: "1" } }], empty: [] }, chance: { f: 1, g: "1", "h i": 1 } }, () => 0);
  assert.deepEqual({ ...st.vars }, { ok: "yes" });
  assert.deepEqual({ ...st.flags }, { f: true });
  assert.equal(S.fill("{ok} {missing} {constructor} {__proto__}", st.vars), "yes {missing} {constructor} {__proto__}");
  assert.equal(S.fill(5, st.vars), 5);
});

test("secrets: each is behind one hidden reply, only shows when its flag is on, and leads back to the story", () => {
  const flags = Object.keys(STORY.chance);
  assert.deepEqual(flags, Array.from({ length: LAST_LEVEL }, (_, i) => `secret${i + 1}`), "one secret per chapter");
  const secretReplies = nodes.flatMap(([id, node]) => node.replies.filter((r) => r.when).map((r) => ({ from: id, ...r })));
  assert.deepEqual(secretReplies.map((r) => r.when).sort(), flags.slice().sort(), "one hidden reply per secret");
  for (const r of secretReplies) {
    assert.ok(/secret/.test(r.to), `${r.from} -> ${r.to}`);
    // The secret scene can only be reached through its hidden reply.
    const others = nodes.filter(([id]) => id !== r.from).flatMap(([, n]) => n.replies).filter((x) => x.to === r.to && !x.when);
    assert.deepEqual(others, [], `${r.to} has an open door`);
    assert.ok(FLOW[r.to].replies.some((x) => x.label === "What happens next? ▶"), `${r.to} rejoins the story`);
    const from = FLOW[r.from].replies;
    assert.ok(S.visibleReplies(from, { [r.when]: false }).length >= 1, `${r.from}: still has replies when the secret is hidden`);
    assert.equal(S.visibleReplies(from, { [r.when]: false }).some((x) => x.to === r.to), false);
    assert.equal(S.visibleReplies(from, { [r.when]: true }).some((x) => x.to === r.to), true);
  }
  for (const [id, node] of nodes) assert.ok(node.replies.some((r) => !r.when), `${id}: never only secret replies`);
});

test("forks and endings: two routes to the maze, three endings, and every ending can try another", () => {
  assert.deepEqual(FLOW.c2fork.replies.map((r) => r.to), ["c2stove", "c2shelf"]);
  for (const route of ["c2stove", "c2shelf"]) assert.ok(distances(route).get("c2robot") === 1, `${route} reaches the maze`);
  const endings = FLOW.c3party.replies.map((r) => r.to);
  assert.deepEqual(endings, ["c3endDance", "c3endSong", "c3endFire"]);
  const scenes = endings.map((e) => textsOf(FLOW[e])[0]);
  assert.equal(new Set(scenes).size, 3, "three different endings");
  for (const e of endings) {
    assert.ok(FLOW[e].replies.some((r) => r.to === "c3party"), `${e}: try another ending`);
    assert.ok(FLOW[e].replies.some((r) => r.to === "c3q1"), `${e}: on to the quiz`);
  }
});

/* ---------- Fresh mazes ---------- */

test("mazes: hundreds of fresh mazes are all solvable, the right size, and 'best' is honest", () => {
  for (const kind of ["first", "loops", "secret"]) {
    const r = L.seeded(99);
    const recipe = L.KINDS[kind];
    const layouts = new Set();
    for (let i = 0; i < 300; i++) {
      const p = L.makeMaze(kind, r);
      assert.ok(p !== L.PUZZLES.first && p !== L.PUZZLES.loops, `${kind}: never falls back`);
      assert.equal(p.size, recipe.size);
      assert.equal(p.loops, recipe.loops);
      assert.ok(Object.isFrozen(p) && Object.isFrozen(p.walls));
      const program = L.solve(p);
      assert.ok(program, `${kind}: solvable`);
      assert.equal(L.run(p, program).outcome, "goal");
      assert.equal(program.length, p.best);
      assert.ok(program.length <= L.MAX_BLOCKS, "fits in Botty's memory");
      assert.ok(!L.isWall(p, ...p.start) && !L.isWall(p, ...p.goal));
      if (recipe.moves) {
        assert.ok(fewestMoves(p) >= recipe.moves[0] && fewestMoves(p) <= recipe.moves[1], `${kind}: route length`);
      }
      if (kind === "loops") assert.equal(p.best, 2);
      layouts.add(JSON.stringify([p.start, p.goal, p.walls]));
    }
    assert.ok(layouts.size >= (kind === "loops" ? 8 : 100), `${kind}: plenty of different mazes (${layouts.size})`);
  }
});

test("mazes: 'best' really is the fewest steps (checked against every shorter program)", () => {
  const r = L.seeded(7);
  for (let i = 0; i < 25; i++) {
    const p = L.makeMaze("first", r);
    // Without loops, fewest blocks = fewest moves = breadth-first distance.
    assert.equal(p.best, fewestMoves(p));
  }
  const tiny = { size: 5, start: [0, 0], goal: [4, 0], walls: [], loops: true };
  assert.deepEqual(L.solve(tiny), [{ dir: "right", times: 4 }]);
  assert.equal(L.solve({ size: 5, start: [0, 0], goal: [4, 4], walls: [[1, 0], [0, 1]], loops: true }), null, "boxed in");
});

test("mazes: turning and flipping keeps the loops corridor a 2-step puzzle", () => {
  for (let turns = 0; turns < 4; turns++) {
    for (const flip of [false, true]) {
      const p = L.transform(L.PUZZLES.loops, turns, flip);
      assert.equal(L.solve(p).length, 2, `turns ${turns} flip ${flip}`);
    }
  }
});

/* ---------- Chapter 4: if / else ---------- */

test("rules: decide follows the first matching branch, else the otherwise", () => {
  const r = { branches: [{ when: "rainy", take: "umbrella" }, { when: "windy", take: "kite" }], otherwise: "sunglasses" };
  assert.equal(L.decide(r, "rainy"), "umbrella");
  assert.equal(L.decide(r, "windy"), "kite");
  assert.equal(L.decide(r, "sunny"), "sunglasses");
  const first = { branches: [{ when: "rainy", take: "kite" }, { when: "rainy", take: "umbrella" }], otherwise: "sunglasses" };
  assert.equal(L.decide(first, "rainy"), "kite", "first match wins, like real code");
  for (const junk of [null, {}, { branches: [], otherwise: "kite" }, { branches: [{ when: "snowy", take: "kite" }], otherwise: "kite" }, { branches: [{ when: "rainy", take: "pizza" }], otherwise: "kite" }]) {
    assert.equal(L.decide(junk, "rainy"), null, JSON.stringify(junk));
  }
  assert.equal(L.decide(r, "__proto__"), null);
});

test("rules: only a fully right rule passes, and every right way of writing it passes", () => {
  const W = L.RULE_KINDS.ifElse.weathers;
  const items = Object.keys(L.ITEMS);
  let passing = [];
  for (const when of W) for (const take of items) for (const otherwise of items) {
    const rule = { branches: [{ when, take }], otherwise };
    if (L.checkRule(rule, W).ok) passing.push(`${when}:${take}/${otherwise}`);
  }
  assert.deepEqual(passing.sort(), ["rainy:umbrella/sunglasses", "sunny:sunglasses/umbrella"]);
  assert.equal(L.checkRule(L.RULE_KINDS.ifElse.start, W).ok, false, "starts wrong");
  assert.equal(L.checkRule(L.RULE_KINDS.ifElseIf.start, L.RULE_KINDS.ifElseIf.weathers).ok, false, "starts wrong");
  const elseIf = { branches: [{ when: "rainy", take: "umbrella" }, { when: "windy", take: "kite" }], otherwise: "sunglasses" };
  assert.equal(L.checkRule(elseIf, L.RULE_KINDS.ifElseIf.weathers).ok, true);
  assert.equal(L.checkRule(elseIf, []).ok, false, "no days, no pass");
});

test("rules: every wrong choice has a funny reason, and test days always include every weather", () => {
  for (const w of Object.keys(L.WEATHER)) for (const t of Object.keys(L.ITEMS)) {
    if (L.GOOD[w] !== t) assert.ok(L.OOPS[`${w}:${t}`], `${w}:${t}`);
  }
  const r = L.seeded(4);
  for (const kind of Object.keys(L.RULE_KINDS)) {
    for (let i = 0; i < 100; i++) {
      const days = L.makeDays(kind, r);
      assert.equal(days.length, 4);
      for (const w of L.RULE_KINDS[kind].weathers) assert.ok(days.includes(w), `${kind}: ${w} missing`);
    }
  }
  assert.equal(L.cycle(["a", "b", "c"], "c"), "a");
});

test("bug hunt: every maze gets a program with exactly one wrong step, and turning that step fixes it", () => {
  for (let seed = 1; seed <= 300; seed++) {
    const rand = L.seeded(seed);
    const p = L.makeMaze("first", rand);
    const made = L.makeBug(p, rand);
    assert.ok(made, `seed ${seed}: a bug`);
    const route = L.solve({ ...p, loops: false });
    assert.equal(made.program.length, route.length, `seed ${seed}: same length as the right route`);
    assert.equal(made.program.filter((b, i) => b.dir !== route[i].dir).length, 1, `seed ${seed}: one step changed`);
    assert.notEqual(L.run(p, made.program).outcome, "goal", `seed ${seed}: the bug stops Botty`);
    let prog = made.program;
    let fixed = false;
    for (let k = 0; k < 3 && !fixed; k++) {
      prog = L.turnStep(prog, made.bug);
      fixed = L.run(p, prog).outcome === "goal";
    }
    assert.ok(fixed, `seed ${seed}: turning the bug step fixes it`);
  }
  assert.deepEqual(L.turnStep([block("up"), block("right")], 1), [block("up"), block("up")], "right turns to up");
  assert.deepEqual(L.turnStep([block("up")], 5), [block("up")], "no such step: unchanged");
});

test("memory box: small programs whose values stay between 0 and 12, with three different answers", () => {
  for (let seed = 1; seed <= 500; seed++) {
    const p = L.makeVarPuzzle(L.seeded(seed));
    assert.ok(p.lines.length >= 3 && p.lines.length <= 4, `seed ${seed}: 3 or 4 lines`);
    assert.equal(p.lines[0].op, "set");
    let v = null;
    p.lines.forEach((line, i) => {
      v = line.op === "set" ? line.n : line.op === "add" ? v + line.n : v - line.n;
      assert.equal(p.values[i], v, `seed ${seed}: line ${i + 1}`);
      assert.ok(v >= 0 && v <= L.MAX_BOX, `seed ${seed}: ${v} in range`);
    });
    assert.equal(p.answer, v);
    assert.equal(new Set(p.choices).size, 3, `seed ${seed}: three different choices`);
    assert.ok(p.choices.includes(p.answer) && p.choices.every((c) => c >= 0), `seed ${seed}: choices`);
  }
  const box = L.BOXES[0];
  assert.equal(L.varLine(box, { op: "set", n: 3 }), `${box.name} = 3`);
  assert.equal(L.varLine(box, { op: "take", n: 2 }), `${box.name} = ${box.name} - 2`);
});

test("magic words: the function is called at least twice, and the count matches the unpacked dance", () => {
  for (let seed = 1; seed <= 500; seed++) {
    const p = L.makeFunctionPuzzle(L.seeded(seed));
    assert.ok(p.fn.body.length >= 2 && p.fn.body.length <= 3, `seed ${seed}: 2 or 3 moves`);
    assert.ok(p.program.length >= 3 && p.program.length <= 4, `seed ${seed}: 3 or 4 steps`);
    assert.ok(p.program.filter((s) => s.call).length >= 2, `seed ${seed}: called twice or more`);
    const unpacked = p.program.flatMap((s) => (s.call ? p.fn.body : [s.move]));
    assert.deepEqual(p.moves, unpacked);
    assert.equal(p.answer, unpacked.filter((m) => m === p.target).length);
    assert.ok(p.fn.body.includes(p.target), `seed ${seed}: the counted move is in the magic word`);
    assert.equal(new Set(p.choices).size, 3);
    assert.ok(p.choices.includes(p.answer) && p.choices.every((c) => c >= 0));
  }
  assert.equal(L.moveLabel("clap"), "👏 clap");
});

test("busy house: handlers start all wrong, the right ones pass every test order", () => {
  for (let seed = 1; seed <= 300; seed++) {
    const rand = L.seeded(seed);
    const p = L.makeEventPuzzle(rand);
    assert.equal(p.events.length, 3);
    assert.equal(new Set(p.events).size, 3);
    assert.ok(p.events.every((e) => L.fireEvents(p.handlers, [e]).ok === false), `seed ${seed}: every handler starts wrong`);
    const right = Object.fromEntries(p.events.map((e) => [e, L.EVENTS[e].good]));
    const order = L.eventOrder(p.events, rand);
    assert.equal(order.length, 4);
    assert.ok(p.events.every((e) => order.includes(e)), `seed ${seed}: every event is tested`);
    assert.ok(L.fireEvents(right, order).ok);
    // Cycling through the options reaches the right action for each event.
    for (const e of p.events) {
      let a = p.handlers[e];
      for (let k = 0; k < 3 && a !== L.EVENTS[e].good; k++) a = L.cycle(p.options, a);
      assert.equal(a, L.EVENTS[e].good, `seed ${seed}: ${e} can be fixed`);
    }
  }
  assert.equal(L.fireEvents({}, []).ok, false, "no events, no pass");
});

test("tiffin sort: jumbles need at least 3 swaps, and swapping wrong-way neighbours sorts in the fewest", () => {
  for (let seed = 1; seed <= 300; seed++) {
    let boxes = L.makeSortPuzzle(L.seeded(seed));
    assert.deepEqual(boxes.slice().sort(), [1, 2, 3, 4, 5]);
    const best = L.inversions(boxes);
    assert.ok(best >= 3 && !L.isSorted(boxes), `seed ${seed}: a real jumble`);
    let swaps = 0;
    while (!L.isSorted(boxes)) {
      const i = boxes.findIndex((v, k) => k < boxes.length - 1 && v > boxes[k + 1]);
      boxes = L.swapNeighbours(boxes, i);
      swaps++;
    }
    assert.equal(swaps, best, `seed ${seed}: bubble sort uses exactly the inversions`);
  }
  assert.deepEqual(L.swapNeighbours([1, 2], 1), [1, 2], "no right-hand neighbour: unchanged");
  assert.equal(L.inversions([3, 2, 1]), 3);
  assert.equal(L.moveLabel("nope"), "");
});

test("a page in a sorted book: the pages are in order, and the middle trick needs exactly the looks we say", () => {
  const names = L.PAGES.map((p) => p.name);
  assert.deepEqual(names, [...names].sort());
  assert.equal(new Set(L.PAGES.map((p) => p.emoji)).size, 31);
  for (let seed = 1; seed <= 200; seed++) {
    const rounds = L.findRounds(L.seeded(seed));
    assert.deepEqual(rounds.map((r) => [r.pages.length, r.looks]), [[7, 3], [15, 4], [31, 5]]);
    for (const { pages, want, looks } of rounds) {
      assert.ok(pages[want] && pages.every((p, i) => !i || pages[i - 1].name < p.name));
      let left = { lo: 0, hi: pages.length - 1 }, n = 0;
      for (let i = -1; i !== want; n++) {
        i = (left.lo + left.hi) / 2;
        left = L.findStep(left, want, i);
        assert.ok(left.lo <= want && want <= left.hi);
      }
      assert.equal(n, looks);
    }
  }
  const halvings = (n) => { let k = 0; for (; n >= 1; n = Math.floor(n / 2)) k++; return k; };
  assert.deepEqual([100, 1000, 2000, 8.2e9].map(halvings), [7, 10, 11, 33], "the numbers in the story");
});

test("secret letters: a word comes back with its key, the answer is among the letters, and one key only gives the word", () => {
  assert.equal(L.moveLetters("CAT", 1), "DBU");
  assert.equal(L.moveLetters("XYZ", 3), "ABC");
  assert.equal(L.moveLetters("PARTY", 1), "QBSUZ"); // in the story
  assert.equal(L.moveLetters("HP", -1), "GO"); // in the quiz
  assert.deepEqual([L.letterWindow("A").join(""), L.letterWindow("M").join(""), L.letterWindow("Z").join("")], ["ABCDE", "KLMNO", "VWXYZ"]);
  const words = new Set();
  for (let seed = 1; seed <= 300; seed++) {
    const rounds = L.letterRounds(L.seeded(seed));
    assert.deepEqual(rounds.map((r) => Boolean(r.lost)), [false, false, true]);
    for (const { word, key, code, lost } of rounds) {
      words.add(word);
      assert.equal(L.moveLetters(code, -key), word);
      if (!lost) [...code].forEach((c, i) => assert.ok(L.letterWindow(c).includes(word[i]), `${word} ${code}`));
    }
  }
  assert.equal(words.size, 15);
});
test("lamps: every number has its own switches, and every round can be done", () => {
  for (let n = 0; n <= 15; n++) {
    assert.equal(L.lampBits(n), n.toString(2).padStart(4, "0"));
    assert.equal(L.lampSum([...L.lampBits(n)].map(Number)), n);
  }
  const words = new Set();
  for (let seed = 1; seed <= 200; seed++) {
    const rounds = L.lampRounds(L.seeded(seed));
    assert.equal(rounds.length, 5);
    for (const r of rounds) assert.ok(r.n >= 1 && r.n <= 15, JSON.stringify(r));
    assert.equal(rounds.slice(3).map((r) => String.fromCharCode(64 + r.n)).join(""), rounds[4].word);
    words.add(rounds[4].word);
  }
  assert.equal(words.size, 5);
});
