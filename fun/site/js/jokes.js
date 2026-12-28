// The Silly jokes chat. The jokes come from content/data/jokes.md.
(function (root) {
  "use strict";
  const L = root.FunLogic;
  const { tables: [JOKES], rand, any, say, rests } = root.FunChat.start();
  const deal = L.dealer(JOKES, "kind", rand);
  let kind = null;
  const rest = rests({ every: 6, stop: (n) => `That's ${n} jokes! My tummy hurts. 😂 Which one was the silliest? Tell it to somebody near you!`,
    more: "😂 More jokes!", bye: "Bye! 👋 Keep one joke in your pocket for dinner.", again: "😂 Just one more!" });
  const another = () => rest.next(joke);

  const COMEBACKS = ["A groan counts as a laugh. I checked.", "Thank you! That's what I was hoping for.", "That was my best one. They're all my best one.", "I'll tell it again, slower. No? All right."];
  const PROUD = ["I've been waiting all day to say that.", "I'm here all week!", "I made myself giggle.", "Tell it at dinner. Pretend it's yours."];

  const kinds = (first) => [[first, () => { kind = null; joke(); }], ...L.groups(JOKES, "kind").map((k) => [k, () => { kind = k; joke(); }])];

  function joke() {
    rest.did();
    const row = deal(kind);
    const steps = L.jokeSteps(row);
    const step = (i) => {
      const { say: line, reply } = steps[i];
      say([[row.who, line]], reply ? [[reply, () => step(i + 1)]] : after(row.who));
    };
    step(0);
  }
  function after(who) {
    return [
      ["😂 Haha! Another!", another],
      ["🙄 Groan…", () => say([[who, any(COMEBACKS)]], [["😂 Go on, another!", another], ["Pick a kind", pick], ["🙋 My turn!", myTurn]])],
      ["🙋 My turn!", myTurn],
      ["Pick a kind", pick],
    ];
  }
  function pick() {
    say([["poori", "What sort of silly would you like?"]], kinds("🎲 Surprise me"));
  }
  // Away from the screen: the child tells a joke to whoever is sitting next to them.
  function myTurn() {
    say([["pongal", "Ooh! Tell your joke out loud, to somebody near you. I'll wait. 🥣"], ["pongal", "What happened?"]], [
      ["They laughed! 😂", () => say([["pongal", "Then you're a real comedian. I'll tell the others!"]], [["😂 Another joke!", another], ["Pick a kind", pick]])],
      ["They groaned 🙄", () => say([["pongal", "Even better. A good groan is hard work."]], [["😂 Another joke!", another], ["Pick a kind", pick]])],
      ["I don't know one yet", () => say([["pongal", "Then borrow one! Listen to this, and tell it at dinner."]], [["🎲 Yes please", joke]])],
    ]);
  }

  say([["poori", "Hello! We're the silliest food in the world, and we know a lot of jokes. 🎈"], ["dosa", any(PROUD)], ["poori", "You haven't told one yet, Dosai! Shall we?"]], kinds("😂 Tell me a joke!"));
})(window);
