// The Spot the fib chat (content/data/fibs.md): two true things and a made-up one.
(function (root) {
  "use strict";
  const L = root.FunLogic;
  const { tables: [ROWS], rand, any, say, guess, rests } = root.FunChat.start();
  const deal = L.dealer(ROWS, "topic", rand);
  const CAUGHT = ["You caught me! 🕵️", "Rats! You're good at this.", "Yes. I made that up. Sorry!"];

  const rest = rests({ every: 5, stop: (n) => `That's ${n} fibs caught, detective! 🕵️ Which true thing surprised you most? Tell somebody, and see if they believe you.`,
    more: "🔍 More fibs!", bye: "Bye! 👋 Keep asking: how do we know?", again: "🔍 Just one more!" });
  const another = () => rest.next(play);

  function play() {
    rest.did();
    const f = L.fibs(deal(), rand);
    const label = (n) => `Number ${n}`;
    guess({
      lines: [["vada", "One of these isn't true…"], ...f.lines.map((text, i) => ["vada", `**${i + 1}.** ${text}`])],
      options: [1, 2, 3].map(label),
      right: label(f.fib),
      no: (o) => [["vada", `${o} sounds made up, doesn't it? But it's true! Guess again. 🔍`]],
      won: () => say([["vada", any(CAUGHT)], ["vada", f.why]], [["Another one ▶", another], ["🙋 My turn!", mine]]),
    });
  }
  function mine() {
    say([["pongal", "Tell somebody three things about yourself. Two are true, and one is a fib. Can they catch you? 🥣"]], [
      ["They caught me!", () => say([["pongal", "Were you smiling? It's always the smile."]], [["Another one ▶", another]])],
      ["I fooled them! 😎", () => say([["pongal", "Now tell them the truth. That's the rule: a fib in a game ends with the game."]], [["Another one ▶", another]])],
    ]);
  }

  say([["vada", "I'll tell you three things. Two are true. One is a fib! 🕵️"], ["vada", "A good detective always asks: *how do we know?*"]], [["I'm ready ▶", play]]);
})(window);
