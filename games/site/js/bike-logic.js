// Pure logic for Dosai Dash: a motorbike on a 3-lane road. Dodge cars and cones, grab coins, and in
// maths mode ride through the gate with the right answer. Five hot dosais go from Chennai to the sea, one for every town. No DOM, no storage. Positions are in
// "road units": y = 0 at the top of the screen, 100 at the bottom; the bike rides at BIKE_Y.
(function (root) {
  "use strict";

  const LANES = 3;
  const BIKE_Y = 84;
  const HIT = 7; // how close (in y) counts as touching
  const LIVES = 3;
  const SAFE_TIME = 1.2; // seconds of blinking after a bump, when nothing can hurt you
  const LEVELS = Object.freeze({
    easy: { speed: 28, gap: 34, maxSpeed: 40, leg: 700, label: "🌱 Beginner" },
    fast: { speed: 38, gap: 28, maxSpeed: 58, leg: 1000, label: "🏍️ Intermediate" },
    turbo: { speed: 48, gap: 24, maxSpeed: 75, leg: 1400, label: "🚀 Advanced" },
  });
  // The towns on the way, from north to south (read against Wikipedia, 2026-12-31). `leg` in LEVELS is the road from one to the next.
  const TOWNS = Object.freeze([
    { name: "Kanchipuram", emoji: "🧵", fact: "Silk saris are woven here." },
    { name: "Tiruchirappalli", emoji: "⛰️", fact: "A temple sits on top of a giant rock!" },
    { name: "Madurai", emoji: "🌼", fact: "Mmm, the town of jasmine flowers." },
    { name: "Tirunelveli", emoji: "🍯", fact: "Famous for its halwa. Sticky!" },
    { name: "Kanyakumari", emoji: "🌊", fact: "Three seas meet here. No more road!" },
  ]);
  const CALM = 50; // a stretch without anything after a town, to read about it
  const GATE_EVERY = 6; // in maths mode, every 6th row is an answer gate
  const pick = (rand, n) => Math.min(n - 1, Math.floor(rand() * n));

  // A question for this level, with three different choices (one right), shuffled.
  function question(level, rand) {
    let text;
    let answer;
    if (level === "easy") {
      const a = 1 + pick(rand, 5);
      const b = 1 + pick(rand, 5);
      [text, answer] = [`${a} + ${b}`, a + b];
    } else if (level === "fast") {
      const a = 5 + pick(rand, 11);
      const b = 1 + pick(rand, Math.min(9, a)); // b <= a, so a − b is never below zero
      [text, answer] = rand() < 0.5 ? [`${a} + ${b}`, a + b] : [`${a} − ${b}`, a - b];
    } else {
      const a = 2 + pick(rand, 9);
      const b = 2 + pick(rand, 9);
      [text, answer] = [`${a} × ${b}`, a * b];
    }
    const choices = new Set([answer]);
    for (let off = 1; choices.size < LANES; off++) {
      // Near misses (answer ± 1 to 3) in random order; always finishes, even for an answer of 0.
      const tries = [answer + off, answer - off].filter((n) => n >= 0);
      if (rand() < 0.5) tries.reverse();
      for (const n of tries) if (choices.size < LANES && (off > 3 || rand() < 0.7)) choices.add(n);
    }
    const list = [...choices];
    for (let i = list.length - 1; i > 0; i--) {
      const j = pick(rand, i + 1);
      [list[i], list[j]] = [list[j], list[i]];
    }
    return { text, answer, choices: list };
  }

  function newRace(level, maths) {
    const L = LEVELS[level] ? level : "fast";
    return {
      level: L, maths: !!maths, lane: 1, speed: LEVELS[L].speed, dist: 0, nextRow: 20, rows: 0,
      things: [], gate: null, coins: 0, right: 0, wrong: 0, stops: 0, lives: LIVES, safe: 0, over: false, last: "",
    };
  }

  const steer = (s, dir) => (s.over ? s : { ...s, lane: Math.max(0, Math.min(LANES - 1, s.lane + (dir === "left" ? -1 : dir === "right" ? 1 : 0))) });
  const score = (s) => Math.floor(s.dist / 10) + s.coins * 2 + s.right * 10;

  /** How far down the screen the sign of town number k is (0 is the first town). */
  const signY = (s, k) => BIKE_Y - ((k + 1) * LEVELS[s.level].leg - s.dist);

  // Add the next row of road: a maths gate, or 1-2 blockers (never all 3 lanes) and maybe a coin.
  function spawn(s, rand) {
    s.rows += 1;
    if (s.maths && s.rows % GATE_EVERY === 0) {
      s.gate = { y: -12, q: question(s.level, rand), done: false };
      return;
    }
    const lanes = [0, 1, 2];
    const blocked = rand() < 0.35 ? 2 : 1;
    for (let k = 0; k < blocked; k++) {
      const lane = lanes.splice(pick(rand, lanes.length), 1)[0];
      s.things.push({ kind: rand() < 0.6 ? "car" : "cone", lane, y: -10, colour: pick(rand, 4) });
    }
    if (rand() < 0.6) s.things.push({ kind: "coin", lane: lanes[pick(rand, lanes.length)], y: -10 });
  }

  // Move the world on by dt seconds. Returns a new state; `last` names what just happened.
  function step(prev, dt, rand) {
    if (prev.over) return prev;
    const s = { ...prev, things: prev.things.map((t) => ({ ...t })), gate: prev.gate && { ...prev.gate }, last: "" };
    const L = LEVELS[s.level];
    const move = s.speed * dt;
    s.dist += move;
    s.speed = Math.min(L.maxSpeed, s.speed + dt * 0.6);
    s.safe = Math.max(0, s.safe - dt);
    while (s.dist >= s.nextRow) {
      const y = signY(s, s.stops);
      if (y > -30 && (y < 10 || s.stops === TOWNS.length - 1)) { // no car, cone or gate on top of a sign, and none beyond the last one: that's the sea
        s.nextRow += 14;
        continue;
      }
      spawn(s, rand);
      s.nextRow += L.gap * (s.gate && !s.gate.done && s.gate.y < 0 ? 1.4 : 1);
    }
    for (const t of s.things) t.y += move;
    const near = (t) => t.lane === s.lane && Math.abs(t.y - BIKE_Y) < HIT;
    const kept = [];
    for (const t of s.things) {
      if (t.y > 110) continue;
      if (t.kind === "coin" && near(t)) {
        s.coins += 1;
        s.last = "coin";
        continue;
      }
      if (t.kind !== "coin" && !t.hit && near(t) && s.safe === 0) {
        t.hit = true;
        s.lives -= 1;
        s.safe = SAFE_TIME;
        s.last = "crash";
      }
      kept.push(t);
    }
    s.things = kept;
    if (s.gate) {
      s.gate.y += move;
      if (!s.gate.done && s.gate.y >= BIKE_Y) {
        s.gate.done = true;
        s.gate.picked = s.gate.q.choices[s.lane];
        if (s.gate.picked === s.gate.q.answer) {
          s.right += 1;
          s.last = "right";
        } else {
          s.wrong += 1;
          s.last = "wrong";
        }
      }
      if (s.gate.y > 115) s.gate = null;
    }
    if (s.lives <= 0) {
      s.lives = 0;
      s.over = true;
      s.last = "over";
    } else if (signY(s, s.stops) >= BIKE_Y) {
      s.stops += 1; // a dosai for this town, and a thank-you heart
      s.nextRow += CALM;
      s.lives = Math.min(LIVES, s.lives + 1);
      s.over = s.stops === TOWNS.length;
      s.last = s.over ? "home" : "stop";
    }
    return s;
  }

  const api = { LANES, BIKE_Y, HIT, LIVES, LEVELS, TOWNS, signY, CALM, GATE_EVERY, question, newRace, steer, step, score };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.BikeLogic = api;
})(typeof window !== "undefined" ? window : undefined);
