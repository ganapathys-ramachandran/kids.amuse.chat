// Checks that run over EVERY lesson automatically (any site/js/content-*.js built from content/).
// A new lesson written in Markdown gets all of these with no new test code.
// Node built-ins only: node --test tests/
"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { buildLesson } = require("../../engine/js/lesson.js");
const S = require("../../engine/js/story.js");
const C = require("../../engine/js/counter.js");

const JS = path.join(__dirname, "..", "site", "js");
const lessons = fs.readdirSync(JS).filter((f) => /^content-.+\.js$/.test(f)).map((f) => buildLesson(require(path.join(JS, f))));

const itemTexts = (i) => (typeof i === "string" ? [i] : typeof i.text === "string" ? [i.text] : i.list || []);
const ASKS = /\b(what('?s| is) your (name|age|school|address|email|phone)|how old are you|where do you live|tell me your|send (me )?a (photo|picture))\b/i;

test("there are lessons to check", () => {
  assert.ok(lessons.length >= 2);
});

for (const L of lessons) {
  const { FLOW, START, CHARACTERS, STORY, WIDGETS } = L;
  const nodes = Object.entries(FLOW);
  const stories = STORY ? S.allStories(STORY) : [{ vars: {}, flags: {} }];
  const name = `[${L.LESSON}]`;

  test(`${name} every reply goes somewhere real; no dead ends or loops to itself; short, unique labels`, () => {
    assert.ok(FLOW[START], "start scene");
    for (const [id, node] of nodes) {
      assert.ok(node.say.length > 0, `${id} says nothing`);
      assert.ok(node.replies.some((r) => !r.when), `${id}: needs a reply that isn't secret`);
      assert.ok(node.replies.length <= 7, `${id}: at most 7 replies`);
      const labels = node.replies.map((r) => r.label);
      assert.equal(new Set(labels).size, labels.length, `${id}: duplicate labels`);
      for (const r of node.replies) {
        assert.ok(FLOW[r.to], `${id} -> missing ${r.to}`);
        assert.notEqual(r.to, id, `${id} loops to itself`);
        for (const st of stories) {
          const label = S.fill(r.label, st.vars);
          assert.ok(label.trim() && label.length <= 28, `${id}: label "${label}" is empty or over 28`);
        }
      }
    }
  });

  test(`${name} a child who only taps the first button plays a game soon, not after a wall of talk`, () => {
    const seen = new Set();
    let [id, taps, words] = [START, 0, 0];
    for (;;) {
      assert.ok(!seen.has(id), `${id}: went round in a circle before any game`);
      seen.add(id);
      const { say, replies } = FLOW[id];
      const game = say.findIndex((i) => i.widget);
      const before = game < 0 ? say : say.slice(0, game);
      words += before.flatMap(itemTexts).join(" ").split(/\s+/).filter((w) => /[\p{L}\p{N}]/u.test(w)).length;
      if (game >= 0) break;
      id = replies.find((r) => !r.when).to;
      taps++;
    }
    assert.ok(taps <= 6 && words <= 260, `${taps} taps and ${words} words before the first game (at most 6 and 260)`);
  });

  test(`${name} every scene can be reached from the start`, () => {
    const seen = new Set([START]);
    const queue = [START];
    while (queue.length) for (const r of FLOW[queue.shift()].replies) if (!seen.has(r.to)) seen.add(r.to), queue.push(r.to);
    assert.deepEqual(Object.keys(FLOW).filter((id) => !seen.has(id)), []);
  });

  test(`${name} every message fits a bubble in every story, with balanced bold, no HTML, no personal questions`, () => {
    for (const [id, node] of nodes) {
      for (const raw of node.say.flatMap(itemTexts)) {
        for (const st of stories) {
          const t = S.fill(raw, st.vars);
          assert.ok(t.trim() && t.length <= 240, `${id}: ${t.length} chars`);
          assert.deepEqual(S.placeholders(t), [], `${id}: unfilled placeholder`);
        }
        assert.equal((raw.match(/\*\*/g) || []).length % 2, 0, `${id}: unbalanced **`);
        assert.ok(!/<[a-z]/i.test(raw), `${id}: raw HTML`);
        assert.ok(!ASKS.test(raw), `${id}: asks a child for personal information`);
      }
    }
  });

  test(`${name} speakers are real characters; widgets are declared and used; Ko-fi only once`, () => {
    const faces = STORY ? [...new Set(stories.map((st) => st.vars.face).filter(Boolean))] : [];
    const used = new Set();
    let kofi = 0;
    for (const [id, node] of nodes) {
      const whos = [node.who, ...node.say.map((i) => (typeof i === "object" ? i.who : undefined))].filter(Boolean);
      for (const w of whos) {
        if (w === "{face}") for (const f of faces) assert.ok(f in CHARACTERS, `${id}: face ${f}`);
        else assert.ok(w in CHARACTERS, `${id}: unknown speaker ${w}`);
      }
      for (const i of node.say) {
        if (i && i.widget) used.add(i.widget);
        if (i && i.kofi) kofi++;
      }
    }
    assert.deepEqual([...used].sort(), [...WIDGETS].sort(), "every declared widget used, nothing undeclared");
    assert.equal(kofi, 1, "Ko-fi link appears once (in the About note)");
  });

  test(`${name} the grown-ups note is short, and keeps its privacy promises`, () => {
    const says = FLOW.grownups.say.flatMap(itemTexts);
    const all = says.join(" ");
    assert.ok(says.length <= 4 && all.length <= 800, `${says.length} bubbles, ${all.length} letters: a parent has one minute`);
    for (const promise of ["not a real AI", "nothing to type", "no accounts, ads or cookies", "We only keep **counts**", "opened, finished", "No names, answers or locations"]) {
      assert.ok(all.includes(promise), `says "${promise}"`);
    }
    assert.ok(FLOW.grownups.replies.some((r) => r.to === "about"), "and About is one tap away");
  });

  test(`${name} questions have exactly one right answer, and both answers carry on the same way`, () => {
    const rightStart = /^(Correct|Exactly|Right|Great detective work)!/;
    for (const [id] of nodes) {
      if (!id.endsWith("Yes") || !FLOW[`${id.slice(0, -3)}No`]) continue;
      const q = id.slice(0, -3);
      assert.ok(rightStart.test(S.fill(FLOW[id].say.flatMap(itemTexts)[0], stories[0].vars)), `${id} starts with Correct!`);
      assert.ok(!rightStart.test(FLOW[`${q}No`].say.flatMap(itemTexts)[0]), `${q}No`);
      assert.deepEqual(FLOW[id].replies, FLOW[`${q}No`].replies, `${q}: both answers continue the same way`);
    }
  });

  test(`${name} secrets: declared flags only, and each secret scene is only behind its hidden reply`, () => {
    const flags = new Set(Object.keys((STORY && STORY.chance) || {}));
    for (const [id, node] of nodes) for (const r of node.replies) if (r.when) assert.ok(flags.has(r.when), `${id}: unknown secret ${r.when}`);
    for (const ch of L.CHAPTERS) {
      for (const sid of ch.secrets || []) {
        const open = nodes.flatMap(([, n]) => n.replies).filter((r) => r.to === sid && !r.when);
        assert.deepEqual(open, [], `${sid} should only be reachable through a hidden reply`);
      }
    }
  });

  test(`${name} chapters: hubs and ends exist, and each chapter's new words appear in bold`, () => {
    for (const ch of L.CHAPTER_INFO) {
      assert.ok(FLOW[ch.hub], `chapter ${ch.n} hub`);
      const text = ch.scenes.flatMap((id) => FLOW[id].say.flatMap(itemTexts)).join(" ").toLowerCase();
      for (const w of ch.words) assert.ok(text.includes(`**${w.toLowerCase()}**`), `chapter ${ch.n}: **${w}**`);
    }
  });

  test(`${name} the chapter counter only counts real scenes, on fixed paths for this lesson`, () => {
    const table = C.buildTable(L);
    assert.ok(Object.keys(table).length >= L.CHAPTER_INFO.length, "every chapter is counted");
    for (const [event, p] of Object.entries(table)) {
      assert.ok(FLOW[event.replace(/:solved$/, "")], event);
      assert.match(p, C.PATH_RX);
      assert.ok(p.startsWith(`${L.COUNT_BASE}/`), p);
    }
  });
}

// A child who just wants to play: every chapter's game is in the games menus, and each game leads back to them. Coding's hidden games stay hidden; writing isn't one of the games (Magic pencil has its own button). Maths has one more than its chapters: chapter 18's lunch box.
const PLAY = { maths: 19, science: 18, coding: 13, tamil: 16, hindi: 16, sanskrit: 16, spanish: 16, german: 16, french: 16, mandarin: 16 };
for (const L of lessons.filter((x) => PLAY[x.LESSON])) {
  test(`[${L.LESSON}] every chapter's game is in "Let's play a game!", and leads back to the games`, () => {
    const F = L.FLOW;
    assert.ok(F[L.START].replies.some((r) => r.to === "games1"), "on the first screen");
    const hasGame = (id) => !/(secret|write|pencil)$/.test(id) && F[id].say.some((x) => x && x.widget && !/^mix/.test(x.widget));
    const menus = Object.keys(F).filter((id) => /^games\d$/.test(id));
    const listed = menus.flatMap((m) => F[m].replies.filter((r) => !/^(games\d|menu)$/.test(r.to)).map((r) => [r.to, m]));
    assert.equal(listed.length, PLAY[L.LESSON]);
    assert.deepEqual(listed.map(([id]) => id).sort(), Object.keys(F).filter(hasGame).sort());
    for (const [id, m] of listed) assert.ok(F[id].replies.some((r) => r.to === m), `${id} leads back to ${m}`);
  });
}

// The AI lesson's menus are older and hold a quiz and a detective game too, so their ends lead back as well.
test("[ai] every game is in the games menus, and leads back to them", () => {
  const F = lessons.find((x) => x.FLOW.l6train).FLOW;
  const menus = ["games", "moregames"];
  const leads = (id, m) => F[id].replies.some((r) => r.to === m);
  assert.ok(leads("start", "games") && leads("games", "moregames") && leads("moregames", "games"));
  for (const id of Object.keys(F).filter((k) => F[k].say.some((x) => x && x.widget))) {
    const m = menus.find((x) => leads(x, id));
    assert.ok(m, `${id} is in a games menu`);
    assert.ok(leads(id, m), `${id} leads back to ${m}`);
  }
  for (const id of ["fakeClues", "quiz3Yes", "quiz3No"]) assert.ok(leads(id, "moregames"), id);
});
