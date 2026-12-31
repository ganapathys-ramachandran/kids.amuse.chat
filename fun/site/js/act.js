// The Act it out chat (content/data/acts.md): somebody acts without a word, the others guess. Only the actor sees the secret: it is
// taken away again (`forget`) before the others look. No points, no clock, and nothing is written down or kept.
(function (root) {
  "use strict";
  const L = root.FunLogic;
  const { tables: [ACTS], rand, any, say, forget } = root.FunChat.start();
  const deal = L.dealer(ACTS, "act", rand);
  const BOWS = ["Take a bow! 👏", "Clap, clap, clap! 👏", "What a star! 🌟", "Everybody up, and clap! 👏"];
  const ACTOR = ["🤫 I'm the actor", () => show(deal())];

  function show(a) {
    forget(); // the one before is nobody's business
    say([["poori", `${a.emoji} You are **${a.act}**.`], ["poori", `*${a.how}* When you're ready, I'll wipe this away.`]], [["✅ Ready! Wipe it away", () => play(a)], ["🔄 Another one", () => show(deal())]]);
  }
  function play(a) {
    forget();
    say([["poori", any(["Shh! Not a word, not a sound. What could it be?", "Hands, feet and faces only. No talking! What could it be?", "Watch closely, everybody. Guess out loud!"])]],
      [["🎉 They got it!", () => reveal(a, any(BOWS))], ["👀 I forgot what I am", () => again(a)], ["🏳️ We give up", () => reveal(a, "That was a hard one! Now do it all together.")]]);
  }
  function again(a) {
    say([["poori", "It happens to the best actors! Everybody else, look at the ceiling, please."]], [["🤫 They're looking away", () => show(a)]]);
  }
  function reveal(a, words) {
    say([["poori", `${a.emoji} It was **${a.act}**!`], ["poori", words]], [["🎭 Who's next?", next], ["👋 Bye for now", bye]]);
  }
  function next() {
    say([["poori", "Give me to the next actor. The others look away!"]], [ACTOR]);
  }
  function bye() {
    say([["poori", "Bye! 👋 It works without me, too: whisper something in the actor's ear."]], [["🎭 Just one more!", next]]);
  }

  say([["poori", "Let's act! 🎭 One of you is the actor, and I'll tell you a secret. You act it, without a word, and the others guess."], ["poori", "Who goes first? Give me to them. The others look away!"]], [ACTOR]);
})(window);
