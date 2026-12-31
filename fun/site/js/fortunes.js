// Fortune idlis (content/data/fortunes.md): pick one of three, read the note in it out loud, and pass the plate. The three are only for the fun of
// choosing: the next note comes from the pile, whichever you take. Make one up yourself, too. Nothing is counted or kept.
(function (root) {
  "use strict";
  const L = root.FunLogic;
  const { tables: [FORTUNES], rand, any, say } = root.FunChat.start();
  const deal = L.dealer(FORTUNES, "fortune", rand);
  const STEAM = ["*Lift the lid… psssh!* ♨️", "*Careful, it giggles.* ♨️", "*Break it in two…* 🤏", "*Sniff. This one smells of Tuesday.* ♨️"];
  const WHEN = L.dealer(["Between breakfast and the next breakfast.", "On a Tuesday. *I won't say which.*", "When a crow says *kaa* twice.", "It has already happened! *You weren't looking.*", "As soon as you've stopped waiting for it.", "At three minutes past something."].map((text) => ({ text })), "text", rand);
  const BEGIN = L.dealer(["You will find…", "You will meet…", "Tomorrow, your shoes will…", "Somebody will give you…", "In the fridge, there is…", "The next bus will bring…"].map((text) => ({ text })), "text", rand);
  const PICK = [["⬅️ The left one", note], ["⬆️ The middle one", note], ["➡️ The right one", note]];
  const AFTER = [["🍽️ Pass the plate!", plate], ["🕰️ When will it happen?", when], ["✏️ I'll make one up", mine], ["👋 We're full!", bye]];

  function plate() {
    say([["idly", any(["Who's next? Grandparents, too! Pick one.", "Three more, nice and hot. Which one is yours?", "Next, please! They're all looking at you."])]], PICK);
  }
  function note() {
    const f = deal();
    say([["idly", any(STEAM)], ["idly", `${f.emoji} **${f.fortune}**`]], AFTER);
  }
  function when() {
    say([["idly", `Hmm. ${WHEN().text}`]], AFTER.filter(([, go]) => go !== when));
  }
  function mine() {
    say([["idly", `Ooh, a new cook! 👩‍🍳 Look at the person next to you, and finish this: **${BEGIN().text}**`], ["idly", "Make it silly, and make it kind. *Those are the only two spices.*"]],
      [["✏️ Another beginning", mine], ["🍽️ Pass the plate!", plate], ["👋 We're full!", bye]]);
  }
  function bye() {
    say([["idly", "Shall I tell you a secret? Nobody can see the future. Not even an idli. 🤫"], ["idly", "But you can *make* one come true. Pick the kindest fortune you heard, and do it for somebody tonight. 💛"]], [["🍽️ One more plate!", plate]]);
  }

  say([["idly", "Come closer! ♨️ These are my cousins, the **fortune idlis**. There's a little note in each one. *Nobody knows who put it there. (It was me.)*"], ["idly", "Pick one, and read your fortune out loud. Then pass me on!"]], PICK);
})(window);
