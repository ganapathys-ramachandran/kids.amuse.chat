// Pure logic for the two Fun chats (jokes and trivia): no page, no storage. Tested in tests/fun.test.js.
(function (root) {
  "use strict";
  const JOKE_KINDS = Object.freeze({ food: "🥞 Food", animals: "🐘 Animals", school: "🎒 School and space", knock: "🚪 Knock knock" });
  const TOPICS = Object.freeze({ animals: "🐘 Animals", space: "🚀 Space", food: "🥭 Food", world: "🌍 The world", body: "🦴 Your body" });

  function shuffle(list, rand) {
    const a = list.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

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

  // A joke as a chat: what the friend says, and what the child taps to hear the next line.
  function jokeSteps(row) {
    const lines = row.kind === "knock"
      ? [{ say: "Knock, knock!", reply: "Who's there?" }, { say: `${row.ask}.`, reply: row.reply }]
      : [{ say: row.ask, reply: row.reply }];
    return lines.concat({ say: row.punch, reply: null });
  }

  function question(row, rand) {
    return { ask: row.question, right: row.right, options: shuffle([row.right, row.wrong1, row.wrong2], rand), why: row.why };
  }

  const api = { JOKE_KINDS, TOPICS, shuffle, dealer, jokeSteps, question };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.FunLogic = api;
})(typeof window !== "undefined" ? window : undefined);
