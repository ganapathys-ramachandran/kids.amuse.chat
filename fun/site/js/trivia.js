// The Trivia chat. The questions come from content/data/trivia.md. Nothing is kept: the count is only for this visit.
(function (root) {
  "use strict";
  const L = root.FunLogic;
  const { tables: [TRIVIA], rand, any, say, guess } = root.FunChat.start();
  const deal = L.dealer(TRIVIA, "topic", rand);
  const ROUND = 5;
  let topic = null;
  let asked = 0;
  let first = 0; // right on the first tap

  const YES = ["Yes! ✅", "Exactly! ✅", "You got it! ✅", "Right! ✅"];
  const NO = ["Good guess, but no.", "Ooh, not that one.", "I thought so too, once. No!"];
  const topics = (label) => [[label, () => { topic = null; ask(); }], ...L.groups(TRIVIA, "topic").map((k) => [k, () => { topic = k; ask(); }])];

  function ask() {
    const q = L.question(deal(topic), rand);
    guess({
      lines: [["vada", q.ask]],
      options: q.options,
      right: q.right,
      no: () => [["vada", `${any(NO)} Have another go! 🔍`]],
      side: { label: "🙋 Ask a grown-up", lines: [["pongal", "Read it to somebody near you. What do they think? Then tap. 🥣"]] },
      won: (tries) => won(q, tries),
    });
  }
  function won(q, tries) {
    asked++;
    if (tries === 1) first++;
    const lines = [["vada", any(YES)], ["vada", q.why]];
    if (asked % ROUND) {
      say(lines, [["Next one ▶", ask], ["Pick a topic", pick]]);
      return;
    }
    const n = first;
    first = 0;
    say(lines.concat([["pongal", `That's ${ROUND} questions! You knew ${n} straight away, and you know all ${ROUND} now. Which one will you try on somebody at dinner? 🎉`]]),
      [["More questions ▶", ask], ["Pick a topic", pick]]);
  }
  function pick() {
    say([["vada", "What shall we investigate?"]], topics("🎲 Surprise me"));
  }

  say([["vada", "Psst! I collect strange facts. 🕵️ They're all true. I checked."], ["vada", "Guess as often as you like. Guessing is half the fun!"]], topics("🎲 Ask me anything"));
})(window);
