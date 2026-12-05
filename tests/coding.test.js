// Coding lesson tests: robot and recipe logic, and the conversation graph.
// Node built-ins only: node --test tests/coding.test.js
"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const L = require("../site/js/coding-logic.js");
const C = require("../site/js/coding-flow.js");
const AI = require("../site/js/flow.js");
const { FLOW, START, DEFAULT_WHO, CHARACTERS, WIDGETS, WORDS, LAST_LEVEL, KOFI_URL } = C;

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
function distances(from) {
  const dist = new Map([[from, 0]]);
  const queue = [from];
  while (queue.length) {
    const id = queue.shift();
    for (const r of FLOW[id].replies) if (!dist.has(r.to)) dist.set(r.to, dist.get(id) + 1), queue.push(r.to);
  }
  return dist;
}

test("Dosa greets first, and the gang is the same as in the AI lesson", () => {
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
    const inChain = /^c\dq\d|Q(Yes|No)?$/.test(id);
    assert.ok(taps !== undefined && taps <= (inChain ? 6 : 2), `${id} is ${taps} taps from the menu`);
  }
});

test("levels: the menu lists every level, each hub has its quiz, and each quiz leads on", () => {
  const listed = FLOW.menu.replies.filter((r) => /^code\d+$/.test(r.to));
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
    assert.ok(widget && distances(`code${n}`).get(widget[0]) <= 5, `chapter ${n}: puzzle within a few taps`);
    if (n < LAST_LEVEL) {
      assert.ok(/To be continued/.test(all), `chapter ${n} ends on a cliffhanger`);
      assert.ok(own.some(([, node]) => node.replies.some((r) => r.to === `code${n + 1}`)), `chapter ${n} links to chapter ${n + 1}`);
    }
  }
  assert.ok(textsOf(FLOW.c3party).join(" ").includes("The end… for now!"));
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
    if (node.who !== undefined) assert.ok(node.who in CHARACTERS, id);
    for (const item of node.say) {
      speakers.add(speakerOf(item, node));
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

test("copy is bubble-sized, bold is balanced, no HTML, and it never asks for personal info", () => {
  const asks = /\b(what('?s| is) your (name|age|school|address|email|phone)|how old are you|where do you live|tell me your|send (me )?a (photo|picture))\b/i;
  for (const [id, node] of nodes) {
    for (const t of textsOf(node)) {
      assert.ok(t.trim() && t.length <= 240, `${id}: ${t.length} chars`);
      assert.equal((t.match(/\*\*/g) || []).length % 2, 0, `${id}: unbalanced **`);
      assert.ok(!/<[a-z]/i.test(t), `${id}: HTML`);
      assert.ok(!asks.test(t), `${id}: asks for personal info`);
    }
  }
});

test("conversation is plain JSON, and counted level hubs exist", () => {
  assert.deepEqual(JSON.parse(JSON.stringify(FLOW)), FLOW);
  const counter = require("../site/js/counter.js");
  for (let n = 1; n <= LAST_LEVEL; n++) assert.equal(counter.pathFor(`code${n}`), `/study/coding/level${n}`);
});

test("the grown-ups note credits the author and says how the lessons may be reused", () => {
  const all = textsOf(FLOW.grownups).join(" ");
  assert.match(all, /Made by Ganapathy Subramanian Ramachandran\./);
  assert.match(all, /\*\*CC BY 4\.0\*\*/);
  assert.match(all, /credit/);
});
