// The Trivia chat. The questions come from content/data/trivia.md. Nothing is kept: the count is only for this visit.
(function (root) {
  "use strict";
  const L = root.FunLogic;
  const box = document.getElementById("fun");
  const rand = root.FunRandom || Math.random; // the tests pass their own
  const { say } = root.FunChat.chat(box);
  const deal = L.dealer(root.AmuseData.trivia, "topic", rand);
  const any = (list) => list[Math.floor(rand() * list.length)];
  const ROUND = 5;
  let topic = null;
  let asked = 0;
  let first = 0; // right on the first tap

  const YES = ["Yes! ✅", "Exactly! ✅", "You got it! ✅", "Right! ✅"];
  const NO = ["Good guess, but no.", "Ooh, not that one.", "I thought so too, once. No!"];
  const topics = (label) => [[label, () => { topic = null; ask(); }], ...Object.entries(L.TOPICS).map(([k, name]) => [name, () => { topic = k; ask(); }])];

  function ask() {
    const q = L.question(deal(topic), rand);
    let tries = 0;
    let helped = false;
    const buttons = (left) => left.map((o) => [o, () => answer(o, left)]).concat(helped ? [] : [["🙋 Ask a grown-up", () => {
      helped = true;
      say([["pongal", "Read it to somebody near you. What do they think? Then tap. 🥣"]], buttons(left));
    }]]);
    function answer(o, left) {
      tries++;
      if (o !== q.right) {
        say([["vada", `${any(NO)} Have another go! 🔍`]], buttons(left.filter((x) => x !== o)));
        return;
      }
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
    say([["vada", q.ask]], buttons(q.options));
  }
  function pick() {
    say([["vada", "What shall we investigate?"]], topics("🎲 Surprise me"));
  }

  say([["vada", "Psst! I collect strange facts. 🕵️ They're all true. I checked."], ["vada", "Guess as often as you like. Guessing is half the fun!"]], topics("🎲 Ask me anything"));
})(window);
