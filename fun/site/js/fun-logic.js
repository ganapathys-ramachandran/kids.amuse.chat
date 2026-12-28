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

  const api = { shuffle, any, groups, dealer, hand, isKnock, jokeSteps, question, fibs, dayNumber, ofTheDay, fill, story };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.FunLogic = api;
})(typeof window !== "undefined" ? window : undefined);
