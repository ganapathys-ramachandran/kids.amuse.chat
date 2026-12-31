// The Spot the fib chat (content/data/fibs.md): two true things and a made-up one.
(function (root) {
  "use strict";
  const L = root.FunLogic;
  const { tables: [ROWS], rand, any, say, guess, rests } = root.FunChat.start();
  const deal = L.dealer(ROWS, "topic", rand);
  const CAUGHT = ["You caught me! 🕵️", "Rats! You're good at this.", "Yes. I made that up. Sorry!"];

  // For a child who can't think of anything: what to talk about, and a small true-sounding fib to borrow.
  const IDEAS = [
    ["🍽️ **Food.** What did you eat today? What will you never eat?", "Then slip in a fib: *I once ate nine idlis.*"],
    ["🛏️ **Sleep.** What did you dream? What's under your bed?", "Then slip in a fib: *I fell out of bed last night.*"],
    ["🐾 **Animals.** Which one did you meet? Which one scared you?", "Then slip in a fib: *A crow stole my biscuit.*"],
    ["👟 **Clothes.** What's your oldest T-shirt? Which socks do you like?", "Then slip in a fib: *I'm wearing two different socks.*"],
    ["🏫 **School.** Who made you laugh? What did you lose?", "Then slip in a fib: *My teacher can juggle.*"],
    ["🤸 **You.** What can you do on one leg? What can't you do yet?", "Then slip in a fib: *I can wiggle my ears.*"],
  ];
  let nextIdea = Math.floor(rand() * IDEAS.length);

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
    say([["pongal", "Tell somebody three things about yourself. Two are true, and one is a fib. Can they catch you? 🥣"]], told([["🤷 Help me think!", idea]]));
  }
  // One idea a tap, round and round, so a second look is never the same one again.
  function idea() {
    const [about, fib] = IDEAS[nextIdea++ % IDEAS.length];
    say([["pongal", about], ["pongal", fib], ["pongal", "Mix them up, and keep a straight face. 😐 Ready? Tell them!"]], told([["🤷 Another idea", idea]]));
  }
  function told(more) {
    return [
      ["They caught me!", () => say([["pongal", "Were you smiling? It's always the smile."]], [["Another one ▶", another]])],
      ["I fooled them! 😎", () => say([["pongal", "Now tell them the truth. That's the rule: a fib in a game ends with the game."]], [["Another one ▶", another]])],
      ...more,
    ];
  }

  say([["vada", "I'll tell you three things. Two are true. One is a fib! 🕵️"], ["vada", "A good detective always asks: *how do we know?*"]], [["I'm ready ▶", play]]);
})(window);
