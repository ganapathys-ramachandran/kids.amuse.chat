// The Riddles chat (content/data/riddles.md). The child guesses out loud, so there's nothing to type.
(function (root) {
  "use strict";
  const { tables: [RIDDLES], rand, any, say, rests } = root.FunChat.start();
  const deal = root.FunLogic.dealer(RIDDLES, "who", rand);
  const MAKE = ["✏️ Make my own", () => make()];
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
    say([["pongal", text]], [["Another riddle ▶", () => rest.next(riddle)], MAKE]);
  }
  // The child's own riddle, made out loud from something in the room, for somebody in the room.
  function make() {
    const next = (label, text, then) => [label, () => say([["pongal", text]], then)];
    say([["pongal", "Ooh, a riddle maker! Look round the room, and choose one thing. Shhh, don't say what it is. 🤫"]], [
      next("Got one 🤫", "What has it got? Legs, a neck, a face, teeth, a tongue? A chair has legs. A shoe has a tongue!", [
        next("It's got something!", "Now, what *can't* it do? A chair has legs, but it can't walk. A shoe has a tongue, but it can't talk.", [
          next("Ha, I know!", "Then your riddle is ready! Say it to somebody near you: *I have a… but I can't… What am I?*", [
            ["😄 They got it!", () => made("Then it's a good riddle. And they're good, too!")],
            ["🤔 They gave up!", () => made("Then it's a *very* good riddle! Did you give them a hint?")],
          ]),
        ]),
      ]),
    ]);
  }
  function made(text) {
    say([["pongal", text]], [["✏️ Make another one", make], ["Riddle me! ▶", () => rest.next(riddle)]]);
  }

  say([["pongal", "Riddles! 🤔 My grandmother knew a hundred of them, and she only told the answers after dinner."], ["pongal", "I'm nicer. You can have a hint."]], [["Riddle me! ▶", riddle], MAKE]);
})(window);
