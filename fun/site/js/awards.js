// The golden spoons (content/data/awards.md): a prize-giving for the family. An envelope, everybody points, the winner does something,
// everybody claps. The chat never asks who won, and nothing is counted or kept; "Who has no spoon yet?" makes sure that nobody goes without.
(function (root) {
  "use strict";
  const L = root.FunLogic;
  const { tables: [AWARDS], rand, any, say } = root.FunChat.start();
  const deal = L.dealer(AWARDS, "award", rand);
  const RUSTLES = ["*Rustle, rustle…* ✉️", "*Drum on the table, please!* 🥁", "*Ooh, a sticky envelope.* ✉️", "*Shh! Everybody hold your breath.* ✉️"];
  const CHEERS = ["Hooray! Clap, clap, clap! 👏", "The crowd goes wild! 🎉", "A golden spoon for you! 🥄", "Stand up and take a bow! 👏"];
  const AFTER = [["✉️ Next envelope", envelope], ["🥄 Who has no spoon yet?", nobodyWithout], ["👋 That's all, folks", bye]];

  function envelope() {
    const a = deal();
    say([["churro", any(RUSTLES)], ["churro", `${a.emoji} The golden spoon for **${a.award}**! Who gets it? One, two, three: *point!*`]],
      [["🏆 We have a winner!", () => winner(a, any(CHEERS))], ["🤝 It's a tie!", () => winner(a, "Then it's a spoon for each of you! 🥄🥄")], ["✉️ Another envelope", envelope]]);
  }
  function winner(a, cheer) {
    say([["churro", cheer], ["churro", `And now, live on stage: ${a.do}`]], AFTER);
  }
  function nobodyWithout() {
    say([["churro", "Good that you ask! Nobody goes home without one. 💛"], ["churro", "Everybody else: what is this person *really* good at? Say it out loud. **That's** their prize! One, two, three: clap!"]], AFTER);
  }
  function bye() {
    say([["churro", "What a night! 🌟 Now hold up a real spoon, all of you, and say cheers. And who washes the spoons? *I have to go.*"]], [["✉️ Just one more!", envelope]]);
  }

  say([["churro", "Good evening, everybody! 🥄 Welcome to **the golden spoons**, the prizes for the best family in the world. *Yours.*"], ["churro", "I open an envelope. You count to three, and everybody points at the winner. Yes, you may point at yourself. *I always do.*"]], [["✉️ The first envelope!", envelope]]);
})(window);
