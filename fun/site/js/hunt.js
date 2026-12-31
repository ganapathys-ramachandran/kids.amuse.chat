// The Treasure hunt chat (content/data/hunt-clues.md). A grown-up hears a hiding place first; then five clues lead round the home, and the
// last one leads there. The secret bubble is taken away again, so nobody can scroll up and read it. Nothing is written down or kept.
(function (root) {
  "use strict";
  const L = root.FunLogic;
  const { tables: [PLACES], rand, any, say, forget } = root.FunChat.start();
  const CLUES = 5;
  const WAYS = ["Go on tiptoe, please.", "Walk there like a crab.", "Waddle there like a penguin.", "Go in slow motion. Slooower!", "Walk there backwards, with a hand to hold.", "Take giant steps.",
    "Go there like a very tired elephant.", "Go as quietly as a cat.", "Tiny, tiny steps, like a mouse.", "Go there like a king or a queen."];
  const deal = L.dealer(PLACES, "place", rand);
  const way = L.dealer(WAYS.map((text) => ({ text })), "text", rand);
  const START = [["🎁 Yes, with a treasure!", hider], ["🏃 No treasure, let's go!", () => hunt(null)]];

  function hider() {
    say([["pongal", "Then somebody has to hide it. Give me to a grown-up, or to a big brother or sister. The others go to another room, shut their eyes, and count to thirty."]],
      [["🤫 I'm the hider", () => hide(deal())]]);
  }
  function hide(p) {
    forget(); // another place: the one before is nobody's business
    say([["pongal", `Shhh! Hide it **${p.hide}**. A sticker or a laddu in a box will do, or a note that says *one very long hug*.`], ["pongal", "When you tap *It's hidden*, I'll wipe these words away. Then call the others!"]],
      [["✅ It's hidden!", () => hunt(p)], ["🔄 Another place", () => hide(deal())]]);
  }

  function hunt(last) {
    if (last) forget();
    const been = new Set(last ? [last.place] : []);
    const fresh = () => {
      let p = deal();
      while (been.has(p.place)) p = deal();
      been.add(p.place);
      return p;
    };
    const clue = (n, before) => {
      const end = n === CLUES;
      const p = end && last ? last : fresh();
      const found = () => (end ? treasure(p, last) : clue(n + 1, [["pongal", `**${p.found}**`]]));
      const got = [end && last ? "🎁 I've got it!" : "🙌 Found it!", found];
      const hint = ["💡 A hint, please", () => say([[p.who, p.hint]], [got, ...none])];
      const none = end && last ? [] : [["🤷 We haven't got one", () => {
        if (been.size >= PLACES.length) been.clear(); // "no" to every single place: start again, but never give the secret one away
        if (last) been.add(last.place);
        clue(n, [["pongal", "Never mind! Here's another one."]]);
      }]];
      say([...before, [p.who, `**${end ? "The last clue" : `Clue ${n} of ${CLUES}`}.** ${p.clue}`], ["pongal", end && last ? "And look very, very carefully!" : way().text]], [got, hint, ...none]);
    };
    clue(1, [["pongal", last ? "All the words are wiped away! Everybody back? Take me with you." : "Take me with you, and bring somebody along!"]]);
  }

  function treasure(p, last) {
    say([["pongal", last ? "You found it! 🎉 Five clues, and not one of them fooled you." : `**${p.found}**`],
      ["pongal", last ? "Good treasure is even better shared. Who gets half?" : any(["And the treasure? 🎉 It's a big hug, from whoever is nearest. Go and get it!", "And the treasure? 🎉 It's a song, just for you. Ask somebody near you to sing it!"])]],
    [["🔁 Now I'll hide it!", swap], ["🗺️ Another hunt", () => say([["pongal", "Same home, new clues! Is there a treasure this time?"]], START)], ["👋 Bye for now", bye]]);
  }
  function swap() {
    say([["pongal", "Your turn to be the clever one! Grown-ups out, eyes shut, and count to thirty. No peeping!"]], [["🤫 I'm the hider", () => hide(deal())]]);
  }
  function bye() {
    say([["pongal", "Bye! 👋 It works without me, too: write five clues on little bits of paper, and let each one lead to the next."]], [["🗺️ Just one more!", () => say([["pongal", "Hurray! Is there a treasure this time?"]], START)]]);
  }

  say([["pongal", "A treasure hunt, in your own home! 🗺️ I've got the clues, and you've got the legs."], ["pongal", "No need to run: the treasure can't. Have you got something small to hide?"]], START);
})(window);
