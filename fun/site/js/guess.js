// The Guess my animal chat (content/data/animals.md and animal-questions.md). First the child has the secret and Vadai asks; then they swap.
// No magic: every answer makes some animals more likely (guesser in fun-logic.js), and Vadai says which clue gave it away.
(function (root) {
  "use strict";
  const L = root.FunLogic;
  const { tables: [ROWS, QUESTIONS], rand, any, say, rests } = root.FunChat.start();
  const ANIMALS = L.animals(ROWS);
  const question = (id) => QUESTIONS.find((q) => q.id === id);
  const deal = L.dealer(ANIMALS, "name", rand);
  const MOST = 14; // questions before Vadai has to say something
  const SURE = 0.75;
  const TRIES = 3;

  const rest = rests({ every: 3, stop: (n) => `That's ${n} animals! 🐾 It works without me, too: think of one, and let somebody near you ask.`,
    more: "🐾 More animals!", bye: "Bye! 👋 Look out for a real one today. An ant counts.", again: "🐾 Just one more!" });
  const swap = () => [["🤫 I'll think of one", () => rest.next(think)], ["🔍 I'll guess yours", () => rest.next(find)]];

  // The child has the secret.
  function think() {
    say([["vada", "Think of an animal. Any animal! Don't tell me. Whisper it to somebody near you, if you like. 🤫"]], [["I've got one!", listen]]);
  }
  function listen() {
    rest.did();
    const g = L.guesser(ANIMALS, QUESTIONS, rand);
    const said = [];
    let guesses = 0;
    let most = MOST;
    const next = (before) => {
      const id = said.length < most && g.top().p < SURE && g.ask(said.length < 3 ? 3 : 1);
      if (!id) return name(before);
      const answer = (a) => () => {
        said.push([id, a]);
        g.heard(id, a);
        next([]);
      };
      say([...before, ["vada", `${said.length + 1}. ${question(id).ask}`]], [["👍 Yes", answer("yes")], ["👎 No", answer("no")], ["🤷 Not sure", answer("unsure")]]);
    };
    const name = (before) => {
      const { animal } = g.top();
      guesses++;
      say([...before, ["vada", any(["I think I know…", "Hmm, hmm, hmm… Got it!", "My brain is steaming…"])], ["vada", `Is it **${animal.name}**? ${animal.emoji}`]], [
        ["🎉 Yes! How did you know?", () => {
          const clue = said.filter(([id, a]) => a === "yes" && animal.is(id) === "yes").pop();
          const how = clue ? `It was ${question(clue[0]).clue} that told me.` : "All those noes left only one!";
          say([["vada", `${how} And ${said.length} good answers from you.`]], swap());
        }],
        ["😄 No!", () => {
          g.not(animal);
          if (guesses === TRIES) return beaten();
          most = said.length + 3;
          next([["vada", any(["Oh! Let me think again.", "No? I was so sure!"])]]);
        }],
      ]);
    };
    next([]);
  }
  function beaten() {
    say([["vada", "You win! 🏆 I give up. What was it? Say it out loud!"], ["pongal", "Maybe we've never met one. Tell somebody what it looks like, and what it does all day."]], swap());
  }

  // Vadai has the secret, and the child chooses what to ask.
  function find() {
    rest.did();
    const secret = deal();
    const g = L.guesser(ANIMALS, QUESTIONS, rand);
    const heard = [];
    let wrong = [];
    const count = () => {
      const n = g.could(heard).length;
      return n === 1 ? "Now it can only be **one** animal!" : `It could still be **${n}** animals.`;
    };
    const turn = (before) => {
      const asks = g.could(heard).length > 1 ? g.choices(4) : [];
      const buttons = asks.map((id) => [question(id).tap, () => {
        const a = secret.is(id);
        heard.push([id, a]);
        g.heard(id, a === "maybe" ? "unsure" : a);
        turn([["vada", `${{ yes: "**Yes!**", no: "**No.**", maybe: "**It depends.** Some do, some don't." }[a]} ${count()}`]]);
      }]);
      if (heard.length > 1 || !asks.length) buttons.push(["🙋 I know it!", names]);
      say(before, buttons);
    };
    // Six at most: the answer, and others that still fit (or, at the start, any that nobody has ruled out).
    const names = () => {
      const others = L.shuffle(g.could(heard).filter((a) => a !== secret && !wrong.includes(a)), rand).slice(0, 5);
      const all = L.shuffle([secret, ...others], rand);
      say([["vada", "Ooh! What is it?"]], all.map((a) => [`${a.emoji} ${a.name}`, () => {
        if (a === secret) return won();
        wrong = [...wrong, a];
        g.not(a);
        return turn([["vada", `Good guess! It fits everything I said. But it isn't ${a.name}. ${count()}`]]);
      }]));
    };
    const won = () => say([["vada", `**Yes, ${secret.name}!** ${secret.emoji} You found it with ${heard.length} questions, out of ${ANIMALS.length} animals.`],
      ["vada", any(["Which question helped the most?", "Now walk like one, all the way to the door!", "What noise does it make? Everybody, please!"])]], swap());
    turn([["vada", `I've got one! 🤫 It's one of ${ANIMALS.length} animals. What do you want to ask?`]]);
  }

  say([["vada", "I can find out what you're thinking! Well, if it's an animal. 🐾"], ["vada", "Or I'll think of one, and *you* ask."]], swap());
})(window);
