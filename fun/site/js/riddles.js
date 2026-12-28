// The Riddles chat (content/data/riddles.md). The child guesses out loud, so there's nothing to type.
(function (root) {
  "use strict";
  const { tables: [RIDDLES], rand, any, say, rests } = root.FunChat.start();
  const deal = root.FunLogic.dealer(RIDDLES, "who", rand);
  const READY = ["Say your answer out loud first! Ready?", "Out loud, please. The spoons are listening. Ready?", "Whisper it to somebody. Ready?"];

  const rest = rests({ every: 5, stop: (n) => `That's ${n} riddles! Your brain must be nice and warm. 🧠 Which one will you ask somebody today?`,
    more: "🤔 More riddles!", bye: "Bye! 👋 I'll ask my grandmother for some more.", again: "🤔 Just one more!" });

  function riddle() {
    rest.did();
    const r = deal();
    const hint = ["💡 A hint, please", () => say([[r.who, r.hint]], [know, tell])];
    const know = ["🙋 I know it!", () => say([[r.who, any(READY)]], [["Show me!", () => answer(r, true)]])];
    const tell = ["I give up. Tell me!", () => answer(r, false)];
    say([[r.who, r.riddle]], [know, hint, tell]);
  }
  function answer(r, knew) {
    const lines = [[r.who, `**${r.answer}**`], [r.who, r.why]];
    say(lines, knew
      ? [["✅ I was right!", () => well("Clever you! Now you can ask it to somebody who doesn't know.")], ["😄 I was wrong!", () => well("Was your answer good, too? Sometimes a wrong answer is funnier.")]]
      : [["Another riddle ▶", () => rest.next(riddle)]]);
  }
  function well(text) {
    say([["pongal", text]], [["Another riddle ▶", () => rest.next(riddle)]]);
  }

  say([["pongal", "Riddles! 🤔 My grandmother knew a hundred of them, and she only told the answers after dinner."], ["pongal", "I'm nicer. You can have a hint."]], [["Riddle me! ▶", riddle]]);
})(window);
