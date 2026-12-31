// Pure logic for the Fun chats: no page, no storage. Tested in tests/fun.test.js.
(function (root) {
  "use strict";

  function shuffle(list, rand) {
    const a = list.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }
  const any = (list, rand) => list[Math.floor(rand() * list.length)];

  // The groups in a table, in the order they first appear: they are the buttons, so a new group needs no code.
  const groups = (rows, key) => [...new Set(rows.map((r) => r[key]))];

  // Deals rows one at a time, never the same one again until all have been used (and never twice in a row).
  // kind picks one group; without it, any row will do. key is the column that holds the group.
  function dealer(rows, key, rand) {
    const seen = new Set();
    let last = null;
    return (kind) => {
      const mine = rows.filter((r) => !kind || r[key] === kind);
      if (mine.every((r) => seen.has(r))) mine.forEach((r) => seen.delete(r));
      const fresh = mine.filter((r) => !seen.has(r) && (r !== last || mine.length === 1));
      last = shuffle(fresh, rand)[0];
      seen.add(last);
      return last;
    };
  }

  // A handful of a long list, to choose from: each hand has n different rows, new ones first, in the table's order.
  function hand(rows, n, rand) {
    const seen = new Set();
    return () => {
      let mine = shuffle(rows.filter((r) => !seen.has(r)), rand).slice(0, n);
      if (mine.length < Math.min(n, rows.length)) {
        seen.clear();
        mine = mine.concat(shuffle(rows.filter((r) => !mine.includes(r)), rand).slice(0, n - mine.length));
      }
      mine.forEach((r) => seen.add(r));
      return rows.filter((r) => mine.includes(r));
    };
  }

  // A joke as a chat: what the friend says, and what the child taps to hear the next line.
  const isKnock = (row) => row.reply === `${row.ask} who?`;
  function jokeSteps(row) {
    const lines = isKnock(row)
      ? [{ say: "Knock, knock!", reply: "Who's there?" }, { say: `${row.ask}.`, reply: row.reply }]
      : [{ say: row.ask, reply: row.reply }];
    return lines.concat({ say: row.punch, reply: null });
  }

  function question(row, rand) {
    return { ask: row.question, right: row.right, options: shuffle([row.right, row.wrong1, row.wrong2], rand), why: row.why };
  }

  // Two truths and a fib, in any order; fib is the place (1 to 3) of the made-up one.
  function fibs(row, rand) {
    const lines = shuffle([row.true1, row.true2, row.fib], rand);
    return { lines, fib: lines.indexOf(row.fib) + 1, why: row.why };
  }

  // Days since 1 January 1970 for the reader's own calendar date, and the row for that day. Everybody gets the
  // same one. Steps of 7 (or the next number that fits) keep days from walking through one group in a row.
  const dayNumber = (date) => Math.floor(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86400000);
  const gcd = (a, b) => (b ? gcd(b, a % b) : a);
  function ofTheDay(rows, day) {
    let step = 7;
    while (gcd(step, rows.length) !== 1) step++;
    return rows[(((day * step) % rows.length) + rows.length) % rows.length];
  }

  // Puts names into a story line: "{helper} put out a chair" -> "The crow put out a chair".
  function fill(text, names) {
    return text.replace(/\{([a-z]+)\}/g, (_, key, at) => {
      const name = names[key];
      const starts = at === 0 || /[.!?…]["*]*\s+$/.test(text.slice(0, at));
      return starts ? name[0].toUpperCase() + name.slice(1) : name;
    });
  }

  // A made-up story from the pieces picked: its paragraphs, in order.
  function story(picks) {
    const names = { hero: picks.hero.name, helper: picks.helper.name, place: picks.place.name };
    return [picks.hero, picks.place, picks.trouble, picks.helper, picks.plan, picks.ending].map((p) => fill(p.text, names));
  }

  // Guess my animal: an animal is right, wrong or "it depends" for every question, and whoever guesses keeps count of how likely each one is.
  // A child may see an animal differently, or slip: one odd answer makes the right animal unlikely, never impossible.
  const ANSWERS = { yes: { yes: 0.88, maybe: 0.32, no: 0.04 }, no: { yes: 0.04, maybe: 0.32, no: 0.88 }, unsure: { yes: 0.08, maybe: 0.36, no: 0.08 } };
  function animals(rows) {
    return rows.map((r) => {
      const is = {};
      for (const id of r.maybe.split(" ")) is[id] = "maybe";
      for (const id of r.yes.split(" ")) is[id] = "yes";
      return { ...r, is: (id) => is[id] || "no" };
    });
  }
  function guesser(list, questions, rand) {
    let left = list.map((animal) => ({ animal, p: 1 / list.length }));
    let ids = questions.map((q) => q.id);
    const even = () => {
      const sum = left.reduce((n, x) => n + x.p, 0);
      left.forEach((x) => { x.p /= sum; });
      left.sort((a, b) => b.p - a.p);
    };
    // How much a question would tell: the closer yes and no are, and the fewer "it depends", the better.
    const worth = (id) => {
      const n = { yes: 0, maybe: 0, no: 0 };
      left.forEach((x) => { n[x.animal.is(id)] += x.p; });
      return Math.min(n.yes, n.no);
    };
    const best = () => ids.map((id) => ({ id, worth: worth(id) })).filter((q) => q.worth > 0.02).sort((a, b) => b.worth - a.worth);
    return {
      // The next question; the first ones are picked from the best few, so two games are never the same.
      ask(few = 1) {
        const id = any(best().slice(0, few), rand);
        return id && id.id;
      },
      choices: (n) => shuffle(best().slice(0, n + 3), rand).slice(0, n).map((q) => q.id),
      heard(id, answer) {
        ids = ids.filter((x) => x !== id);
        left.forEach((x) => { x.p *= ANSWERS[answer][x.animal.is(id)]; });
        even();
      },
      top: () => left[0],
      not(animal) {
        left = left.filter((x) => x.animal !== animal);
        if (left.length) even();
      },
      // The animals no answer has ruled out.
      could: (heard) => left.map((x) => x.animal).filter((a) => heard.every(([id, answer]) => a.is(id) === "maybe" || answer === "maybe" || a.is(id) === answer)),
    };
  }

  // For a child on a stage. A joke a food tells about itself ("What did I say to the sambar?") makes no sense there, and a choice is a
  // button, so it's short.
  const SHORT = 56;
  const short = (rows, key) => rows.filter((r) => r[key].length <= SHORT);
  function stage(jokes) {
    const mine = /\b(I|I'm|I'll|I've|me|my|we|us|our)\b/;
    return { knocks: jokes.filter(isKnock), jokes: short(jokes, "ask").filter((r) => !isKnock(r) && !mine.test(r.ask)) };
  }

  const api = { stage, short, animals, guesser, shuffle, any, groups, dealer, hand, isKnock, jokeSteps, question, fibs, dayNumber, ofTheDay, fill, story };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.FunLogic = api;
})(typeof window !== "undefined" ? window : undefined);
