// The Trivia chat. The questions come from content/data/trivia.md. Nothing is kept: the count is only for this visit.
// After every five, 🙋 Quiz Vadai turns it round: the child asks out loud, and Vadai can only guess a number.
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
      [["More questions ▶", ask], QUIZ, ["Pick a topic", pick]]);
  }

  const QUIZ = ["🙋 Quiz Vadai!", () => quiz()];
  const THINK = ["What did you dream about?", "What's under your bed?", "What's in your pocket?", "What made you laugh today?", "What would you call a pet dragon?"];
  function quiz() {
    say([["vada", "Me? Ooh! Ask me something only *you* know. 🕵️"], ["vada", `Something like: *${any(THINK)}*`]], [["Got one 🤫", () =>
      say([["vada", "Now say three answers out loud. One is true, and two are made up. Number them 1, 2, 3!"]], [["I've said them!", () => {
        const left = [1, 2, 3];
        for (let i = 2; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [left[i], left[j]] = [left[j], left[i]]; }
        tryOne(left, "Hmm… 🔍 I can't hear through the glass, so I have to guess.");
      }]])]]);
  }
  // Vadai never says a number twice; when only one is left, that's no guess any more.
  function tryOne([n, ...left], text) {
    if (!left.length) return caught(`Then it's **number ${n}**! It took me all three. You're good at this!`);
    say([["vada", text], ["vada", `Is it **number ${n}**?`]], [
      ["✅ Yes!", () => caught(left.length === 2 ? "First try! 🎉 That was pure luck. Don't tell anybody." : "Second try! Not bad for a snack.")],
      ["😄 Nope!", () => tryOne(left, left.length === 2 ? "Oh! You said it with such a straight face." : "Tricked again!")],
    ]);
  }
  function caught(text) {
    say([["vada", text], ["pongal", "Now try the same three on somebody near you. Can they spot the true one?"]], [["🙋 Quiz Vadai again", quiz], ["More questions ▶", ask]]);
  }
  function pick() {
    say([["vada", "What shall we investigate?"]], topics("🎲 Surprise me"));
  }

  say([["vada", "Psst! I collect strange facts. 🕵️ They're all true. I checked."], ["vada", "Guess as often as you like. Guessing is half the fun!"]], topics("🎲 Ask me anything"));
})(window);
