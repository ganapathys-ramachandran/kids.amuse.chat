// Today's fun: one joke, one riddle and one question, the same for everybody, new every day. It only reads the date.
(function (root) {
  "use strict";
  const L = root.FunLogic;
  const { tables: [JOKES, RIDDLES, TRIVIA], rand, say, guess } = root.FunChat.start();
  const day = L.dayNumber(root.FunToday || new Date()); // the tests pass their own date
  const [joke, riddle, trivia] = [JOKES, RIDDLES, TRIVIA].map((rows) => L.ofTheDay(rows, day));

  function tellJoke() {
    const steps = L.jokeSteps(joke);
    const step = (i) => say([[joke.who, steps[i].say]], steps[i].reply ? [[steps[i].reply, () => step(i + 1)]] : [["😂 Next: the riddle", askRiddle], ["🙄 Next: the riddle", askRiddle]]);
    step(0);
  }
  function askRiddle() {
    const show = ["Show me the answer", () => say([[riddle.who, `**${riddle.answer}**`], [riddle.who, riddle.why]], [["Next: the question ▶", askTrivia]])];
    say([[riddle.who, riddle.riddle]], [show, ["💡 A hint, please", () => say([[riddle.who, riddle.hint]], [show])]]);
  }
  function askTrivia() {
    const q = L.question(trivia, rand);
    guess({
      lines: [["vada", q.ask]],
      options: q.options,
      right: q.right,
      no: () => [["vada", "Good guess, but no. Have another go! 🔍"]],
      won: () => say([["vada", `Yes! ✅ ${q.why}`], ["poori", "That's all for today. Tell all three at dinner, and come back tomorrow for new ones! 🎈"]], [["Once more, please", tellJoke]]),
    });
  }

  say([["poori", "Good morning! Or good evening! I'm never sure. 🎈 Here's today's fun: a joke, a riddle and a question."]], [["The joke, please ▶", tellJoke]]);
})(window);
