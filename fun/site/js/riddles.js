// The Riddles chat (content/data/riddles.md). The child guesses out loud, so there's nothing to type.
(function (root) {
  "use strict";
  const { tables: [RIDDLES, CLUES], rand, any, say, rests } = root.FunChat.start();
  const deal = root.FunLogic.dealer(RIDDLES, "who", rand);
  const secrets = root.FunLogic.dealer(CLUES, "who", rand);
  const GAME = ["🔎 Clue by clue", () => explain()];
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
    say([["pongal", text]], [["Another riddle ▶", () => rest.next(riddle)], GAME, MAKE]);
  }
  // A game for the whole room: one secret thing, four clues from hard to easy. The fewer you need, the better.
  function explain() {
    say([["pongal", "One secret thing, four clues! The first is hard, and the last is easy."], ["pongal", "Everybody may shout. How few do you need?"]], [["First clue ▶", secret]]);
  }
  function secret() {
    rest.did();
    const s = secrets();
    const clues = [s.one, s.two, s.three, s.four];
    const clue = (n) => say([[s.who, `**Clue ${n + 1}:** ${clues[n]}`]], [
      ["🙋 Got it!", () => show(s, n + 1)],
      n < 3 ? ["🔎 Next clue", () => clue(n + 1)] : ["Tell us!", () => show(s, 0)],
    ]);
    clue(0);
  }
  const PRAISE = ["", "With *one* clue? Are you a detective? 🕵️", "Two clues! That's quick. 🚀", "Three clues! Well thought out. 👏", "Just in time! 🎉"];
  function show(s, used) {
    say([[s.who, `**${s.answer}** ${s.why}`], ["pongal", used ? `Were you right? ${PRAISE[used]}` : "That was a hard one. Now you can try it on somebody else!"]],
      [["Another one ▶", () => rest.next(secret)], ["🤔 Riddles", () => rest.next(riddle)]]);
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

  say([["pongal", "Riddles! 🤔 My grandmother knew a hundred of them, and she only told the answers after dinner."], ["pongal", "I'm nicer. You can have a hint."]], [["Riddle me! ▶", riddle], GAME, MAKE]);
})(window);
