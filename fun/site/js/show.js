// The Put on a show chat: the child chooses a stage name and four acts, tries each one, and then does them for the family, with the
// phone as the prompter. The acts come from the other chats' tables, so a new joke or riddle can be in a show with no code.
(function (root) {
  "use strict";
  const L = root.FunLogic;
  const { tables: [NAMES, JOKES, RIDDLES, TWISTERS], rand, any, say } = root.FunChat.start();
  const CHOICES = 3;
  const CLAPS = ["Wait for the laugh… and bow. 🙇", "Wait for the groans. Groans count, too!", "Look very proud. 😌"];

  // What a friend says aloud on stage starts with 🎤; everything else is a whisper to the child.
  const aloud = (text) => ["churro", `🎤 ${text}`];
  const knock = (r) => [{ line: "**Knock, knock!**", reply: "Who's there?" }, { line: `**${r.ask}.**`, reply: r.reply }, { line: `**${r.punch.replaceAll("*", "")}**` }];
  const joke = (r) => [{ line: `**${r.ask}**`, reply: r.reply }, { line: `**${r.punch.replaceAll("*", "")}**` }];
  const riddle = (r) => [{ line: `**${r.riddle.replaceAll("*", "")}**`, reply: "🥁 Tell them the answer", help: r.hint }, { line: `**${r.answer}**` }];
  const twister = (r) => [{ line: `**${r.line}**`, sound: r.sound, reply: "Now everybody, fast!" }, { line: "**All together: three times, as fast as you can!**" }];

  // label is the button; practise is the whole act, whispered, so nobody goes on stage without knowing the end.
  const ACTS = [
    { name: "a joke 😂", ask: "Act one: a joke. Which one?", rows: L.stage(JOKES).jokes, label: (r) => r.ask, practise: (r) => `They'll say *${r.reply}* and you say: **${r.punch.replaceAll("*", "")}**`, steps: joke },
    { name: "a knock-knock 🚪", ask: "Act two: a knock-knock joke. Who's at the door?", rows: L.stage(JOKES).knocks, label: (r) => `🚪 ${r.ask}`, practise: (r) => `${r.reply} **${r.punch.replaceAll("*", "")}**`, steps: knock },
    { name: "a riddle 🤔", ask: "Act three: a riddle for the audience.", rows: L.short(RIDDLES, "riddle"), label: (r) => r.riddle.replaceAll("*", ""), practise: (r) => `The answer is **${r.answer}** Shhh!`, steps: riddle },
    { name: "a tongue twister 👅", ask: "Last act: a tongue twister, and everybody joins in!", rows: L.short(TWISTERS, "line"), label: (r) => `${r.lang.split(" ")[0]} ${r.line}`,
      practise: (r) => (r.sound === "-" ? "Say it slowly three times. On stage, slow is fine!" : `Say it like this: *${r.sound}*`), steps: twister },
  ].map((act) => ({ ...act, hand: L.hand(act.rows, CHOICES, rand) }));
  const firsts = L.hand(NAMES, 4, rand);
  const lasts = L.hand(NAMES, 4, rand);

  function begin() {
    say([["churro", "Every star needs a stage name. You are… **The** what?"]], firsts().map((f) => [f.first, () => {
      say([["churro", `**The ${f.first}**… what?`]], lasts().map((l) => [l.last, () => choose({ star: `The ${f.first} ${l.last}`, acts: [] }, [`**The ${f.first} ${l.last}!** I'd buy a ticket.`])]));
    }]));
  }
  // One act after another: choose it, and see how it ends.
  function choose(show, before) {
    const act = ACTS[show.acts.length];
    if (!act) return ready(show, before);
    say([...before, act.ask].map((text) => ["churro", text]), [...act.hand().map((r) => [act.label(r), () => choose({ ...show, acts: [...show.acts, act.steps(r)] }, [act.practise(r)])]),
      ["🎲 Show me others", () => choose(show, [])]]);
  }
  function ready(show, before) {
    say([...before.map((text) => ["churro", text]), ["churro", `Your show: ${ACTS.map((a, i) => `${i + 1}. ${a.name}`).join(", ")}.`],
      ["pongal", "Now call everybody! Put out chairs, and a spoon for a microphone. I'll whisper your words: say every line with a 🎤."]], [["🎬 Start the show!", () => perform(show)]]);
  }

  function perform(show) {
    say([aloud("**Ladies, gentlemen and grandparents!**"), aloud(`**Please welcome… ${show.star}!**`)], [["👏 They clapped!", () => act(show, 0, 0)]]);
  }
  function act(show, a, s) {
    const steps = show.acts[a];
    const { line, reply, help, sound } = steps[s];
    const lines = [aloud(line)];
    if (sound && sound !== "-") lines.push(["churro", `Like this: *${sound}*`]);
    if (reply) {
      const go = [reply, () => act(show, a, s + 1)];
      const hint = ["💡 They need a hint", () => say([aloud(`**${help.replaceAll("*", "")}**`)], [go])];
      return say(lines, help ? [go, hint] : [go]);
    }
    if (a < show.acts.length - 1) return say([...lines, ["churro", any(CLAPS)]], [["Next act ▶", () => act(show, a + 1, 0)]]);
    return say([...lines, ["churro", "Can you still talk?"]], [["🎉 The end!", () => end(show)]]);
  }
  function end(show) {
    say([aloud("**Thank you! You were a wonderful audience!**"), ["churro", `Bow. Bow again. 💐 Flowers for ${show.star}!`], ["pongal", "Who missed it? You can do the same show for them. Or let somebody else be the star."]], [
      ["🎪 The same show again", () => perform(show)], ["✨ Make a new show", begin],
      ["👋 Bye for now", () => say([["pongal", "Bye! 👋 Stars need their sleep. And a snack."]], [["✨ One more show!", begin]])]]);
  }

  say([["churro", "Psst! We need a star for tonight's show. 🎪 Is it *you*?"], ["churro", "You choose four acts, we try them, and then you do them for your family."]], [["🌟 It's me!", begin]]);
})(window);
