// The Silly jokes chat. The jokes come from content/data/jokes.md.
(function (root) {
  "use strict";
  const L = root.FunLogic;
  const box = document.getElementById("fun");
  const rand = root.FunRandom || Math.random; // the tests pass their own
  const { say } = root.FunChat.chat(box);
  const deal = L.dealer(root.AmuseData.jokes, "kind", rand);
  const any = (list) => list[Math.floor(rand() * list.length)];
  let kind = null;

  const COMEBACKS = ["A groan counts as a laugh. I checked.", "Thank you! That's what I was hoping for.", "That was my best one. They're all my best one.", "I'll tell it again, slower. No? All right."];
  const PROUD = ["I've been waiting all day to say that.", "I'm here all week!", "I made myself giggle.", "Tell it at dinner. Pretend it's yours."];

  const kinds = (first) => [[first, () => { kind = null; joke(); }], ...Object.entries(L.JOKE_KINDS).map(([k, label]) => [label, () => { kind = k; joke(); }])];

  function joke() {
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
      ["😂 Haha! Another!", joke],
      ["🙄 Groan…", () => say([[who, any(COMEBACKS)]], [["😂 Go on, another!", joke], ["Pick a kind", pick], ["🙋 My turn!", myTurn]])],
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
      ["They laughed! 😂", () => say([["pongal", "Then you're a real comedian. I'll tell the others!"]], [["😂 Another joke!", joke], ["Pick a kind", pick]])],
      ["They groaned 🙄", () => say([["pongal", "Even better. A good groan is hard work."]], [["😂 Another joke!", joke], ["Pick a kind", pick]])],
      ["I don't know one yet", () => say([["pongal", "Then borrow one! Listen to this, and tell it at dinner."]], [["🎲 Yes please", joke]])],
    ]);
  }

  say([["poori", "Hello! We're the silliest food in the world, and we know a lot of jokes. 🎈"], ["dosa", any(PROUD)], ["poori", "You haven't told one yet, Dosai! Shall we?"]], kinds("😂 Tell me a joke!"));
})(window);
