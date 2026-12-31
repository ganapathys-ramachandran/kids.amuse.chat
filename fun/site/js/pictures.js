// Picture puzzles: emoji to work out. The puzzles come from content/data/pictures.md. Nothing is kept: the count is only for this visit.
(function (root) {
  "use strict";
  const L = root.FunLogic;
  const { tables: [PICTURES], rand, any, say, guess } = root.FunChat.start();
  const deal = L.dealer(PICTURES, "kind", rand);
  const ROUND = 4;
  let kind = null;
  let solved = 0;

  const YES = ["Yes!", "You cracked it!", "That's it!", "Clever!"];
  const NO = ["Not that one.", "Good idea, but no.", "Nearly!"];
  const kinds = [["🎲 Mix them up", () => { kind = null; ask(); }], ...L.groups(PICTURES, "kind").map((k) => [k, () => { kind = k; ask(); }])];
  const QUESTION = { "🧩": "Which word is it?", "📖": "Which story is it?", "📚": "It's on our story shelf. Which one is it?", "💬": "What do people say?", "🍲": "All this goes in. What comes out?" };
  const MAKE = { "🍲": "write today's dinner in pictures, and let somebody guess it.", "📚": "draw a story you like in three little pictures, and let somebody guess it." }; // the others: a word

  function ask() {
    const p = deal(kind);
    const q = L.question({ ...p, question: p.pictures }, rand);
    guess({
      lines: [["dosa", QUESTION[p.kind.split(" ")[0]]], ["dosa", q.ask]],
      options: q.options,
      right: q.right,
      no: () => [["dosa", `${any(NO)} 💡 ${p.hint}`]],
      side: { label: "💡 A hint", lines: [["dosa", `💡 ${p.hint}`]] },
      won: () => won(p),
    });
  }
  function won(p) {
    solved++;
    const lines = [["dosa", `${any(YES)} **${p.right}!** 🎉`], ["dosa", p.why]];
    if (solved % ROUND) {
      say(lines, [["Next one ▶", ask], ["Other puzzles", pick]]);
      return;
    }
    say(lines.concat([["pongal", `That's ${solved}! Now make one yourself: ${MAKE[p.kind.split(" ")[0]] || "draw two pictures on paper, and let somebody guess the word."} ✏️`]]), [["More puzzles ▶", ask], ["Other puzzles", pick]]);
  }
  function pick() {
    say([["dosa", "Which kind?"]], kinds);
  }

  say([["dosa", "I write in pictures. ✏️ It saves on spelling!"], ["dosa", "Say what you see, and you'll hear the answer. Which kind?"]], kinds);
})(window);
