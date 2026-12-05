// The Coding lesson (Lesson 2), told as a story: "Botty and the Birthday Breakfast".
// Same data shape as flow.js, so chat.js renders it unchanged. Loaded by site/coding/index.html
// instead of flow.js (sets root.IdlyFlow).
//
// Each level is a chapter: hub "code<n>" (counted by counter.js as /study/coding/level<n>), story
// scenes "c<n>*" joined by "What happens next? ▶", questions made by ask() ("<id>Yes" starts
// "Correct!", "<id>No"), a puzzle widget, a cliffhanger, and a 3-question quiz "c<n>q1..3".
// Dosa narrates; the rest of the tiffin gang are in the story. Botty the robot is the hero kids
// program (Botty isn't a speaker: it talks inside Dosa's narration, in CAPITALS).
// Planned next chapters: 4 if/else, 5 debugging, 6 variables, 7 functions, 8 events, 9 algorithms, 10 build it.
(function (root) {
  "use strict";

  const START = "start";
  const DEFAULT_WHO = "dosa";
  const KOFI_URL = "https://ko-fi.com/ganapathy";
  const WIDGETS = ["recipe", "robot", "robotLoop"];

  // Same gang as the AI lesson (tests check they match).
  const CHARACTERS = {
    idly: { name: "Idly", role: "your guide" },
    dosa: { name: "Dosa", role: "the word unroller" },
    poori: { name: "Poori", role: "the puffer-upper" },
    vada: { name: "Vada", role: "the safety detective" },
    pongal: { name: "Pongal", role: "quizmaster and grown-ups' friend" },
  };

  const MENU = { label: "Show me the menu", to: "menu" };
  const NEXT = "What happens next? ▶";
  const LAST_LEVEL = 3;

  // New words each chapter introduces (tests check each appears in **bold**).
  const WORDS = {
    1: ["program", "coding", "instructions"],
    2: ["sequence", "bug", "debugging", "shortest"],
    3: ["loop", "repeat 4 times:", "forever"],
  };

  const FLOW = {
    start: {
      say: [
        "Hi! I'm **Dosa** 🥞 and this is a story about coding. 📖",
        "It's about a tiny robot called **Botty**, a birthday breakfast, and *you*: the only one who can tell Botty what to do. 🤖",
      ],
      replies: [
        { label: "Start the story ▶", to: "code1" },
        { label: "Pick a chapter", to: "menu" },
        { label: "Meet the gang", to: "friends" },
        { label: "I'm a grown-up", to: "grownups" },
      ],
    },

    menu: {
      say: ["Pick a chapter! 📚 Each one is a little trickier than the last. More chapters are being written. ✍️"],
      replies: [
        { label: "Chapter 1 · Botty wakes up", to: "code1" },
        { label: "Chapter 2 · The big delivery", to: "code2" },
        { label: "Chapter 3 · The long garden", to: "code3" },
        { label: "Meet the gang", to: "friends" },
        { label: "I'm a grown-up", to: "grownups" },
      ],
    },

    friends: {
      say: [
        "Here's my tiffin gang! 🍽️ We all live in a busy kitchen called **Tiffin Town**.",
        { who: "idly", text: "I'm **Idly**! It's my birthday soon. 🎂 I wonder if anyone's planning something…" },
        { who: "poori", text: "**Poori** here! I'm great at finding bugs… mostly by making them. 🐛🎈" },
        { who: "vada", text: "**Vada**, detective. I spot clues when something's gone wrong. 🕵️" },
        { who: "pongal", text: "And I'm **Pongal**. I run the quizzes, nice and calm. 🥣" },
      ],
      replies: [{ label: "Start the story ▶", to: "code1" }, MENU],
    },

    grownups: {
      who: "pongal",
      say: [
        "Hello, grown-up! 👋 This is **Coding**, part of **Amuse**, a small hobby project for kids (about 8 to 13).",
        "It teaches the ideas behind coding (instructions, sequences, loops) as a story with tap-only puzzles. There's nothing to type, and your child's answers never leave the device.",
        "No accounts, ads or cookies. We only keep **counts**: visits, and how often each chapter is opened. No names, answers or locations.",
        "Made by Ganapathy Subramanian Ramachandran. The lessons, stories and characters are **CC BY 4.0**: you're welcome to reuse them, with credit and a link back. The code is MIT.",
        "If it helped, you can buy us a coffee (or a dosa). It keeps the story going.",
        { kofi: true },
      ],
      replies: [{ label: "Start the story ▶", to: "code1" }, MENU],
    },
  };

  /* ---------- Small builders (they only produce plain data) ---------- */

  function add(id, who, say, replies) {
    if (FLOW[id]) throw new Error(`duplicate node ${id}`);
    FLOW[id] = { who, say, replies };
  }

  // A question with exactly one right answer. Both answers lead on to `next`.
  function ask(id, who, say, right, wrong, next, rightFirst) {
    const r = { label: right[0], to: `${id}Yes` };
    const w = { label: wrong[0], to: `${id}No` };
    add(id, who, say, rightFirst ? [r, w] : [w, r]);
    add(`${id}Yes`, who, [].concat(right[1]), next);
    add(`${id}No`, who, [].concat(wrong[1]), next);
  }

  function quiz(n, questions, endSay, endReplies) {
    questions.forEach((q, i) => {
      const id = `c${n}q${i + 1}`;
      const last = i === questions.length - 1;
      const next = last ? endReplies : [{ label: i === questions.length - 2 ? "Last question" : "Next question", to: `c${n}q${i + 2}` }];
      ask(id, "pongal", [].concat(q.say),
        [q.right[0], [].concat(q.right[1], last ? endSay : [])],
        [q.wrong[0], [].concat(q.wrong[1], last ? endSay : [])],
        next, q.rightFirst);
    });
  }

  const next = (to) => ({ label: NEXT, to });
  const chapterStart = (n) => ({ label: `Chapter ${n} start`, to: `code${n}` });
  const quizStart = (n) => ({ label: `Chapter ${n} quiz`, to: `c${n}q1` });
  const nextChapter = (n) => ({ label: `Go to Chapter ${n + 1} ▶`, to: `code${n + 1}` });
  const finished = (n) =>
    n < LAST_LEVEL
      ? { say: [`You finished **Chapter ${n}**! 🏅 The story continues…`], replies: [nextChapter(n), MENU] }
      : { say: [`You finished **Chapter ${n}**! 🏅 Chapter ${n + 1} is still being written. ✍️`], replies: [chapterStart(n), MENU] };

  /* ======================= Chapter 1: Botty wakes up (instructions) ======================= */

  add("code1", "dosa", [
    "📖 **Chapter 1: Botty wakes up**",
    "*Once upon a time, in a busy kitchen called Tiffin Town, a dusty box in the corner went…* **beep boop!** 📦",
    "Out popped a tiny robot. It blinked and said: \"HELLO. I AM BOTTY. GIVE ME **INSTRUCTIONS**.\" 🤖",
  ], [next("c1what"), quizStart(1), MENU]);

  add("c1what", "dosa", [
    "Here's the thing about robots like Botty: they can't guess. They follow a **program**, a list of instructions, one by one. Writing one is called **coding**. 👩‍💻",
    "*And we need Botty's help!* Tomorrow is Idly's birthday 🎂 and we want to make a surprise breakfast.",
  ], [{ label: "Let Poori try ▶", to: "c1literal" }, chapterStart(1)]);

  add("c1literal", "poori", [
    "*Puff!* Me first, me first! \"Botty, put the batter on the pan!\" 🎈",
    "\"OK.\" Botty lifted the **whole bowl** and plonked it on the pan. 🥣🔥 *Splat!*",
  ], [{ label: "What went wrong?", to: "c1literalQ" }, chapterStart(1)]);
  ask("c1literalQ", "poori",
    ["Oops. What went wrong? 🤔"],
    ["My instruction wasn't exact", "Correct! ✅ Botty can't guess what I *meant*. I should have said: \"Pour one ladle of batter in the middle of the pan.\""],
    ["Botty was naughty", "Not quite! Botty isn't naughty, it's literal. 😄 It did exactly what I said. I needed to be more exact!"],
    [{ label: "Teach Botty a dosa ▶", to: "c1recipe" }, chapterStart(1)]);

  add("c1recipe", "dosa", [
    "Botty is waiting, beeping politely. 🤖 Here are the steps for a dosa… but Poori jumbled them all up!",
    "Tap them in the right order to write Botty's very first **program**.",
    { widget: "recipe" },
  ], [next("c1end"), chapterStart(1)]);

  add("c1end", "dosa", [
    "*Sizzle, sizzle…* Botty made a **perfect** dosa! 🥞 Everyone cheered, and Poori puffed up with pride.",
    "But the dosa still has to reach Idly, all the way across the kitchen… 👀 *To be continued in Chapter 2!*",
  ], [nextChapter(1), quizStart(1), MENU]);

  quiz(1, [
    { say: ["Chapter 1 quiz! 🥣 Question 1 of 3: a list of instructions for a computer (or a Botty) is called a…"],
      right: ["Program", "Correct! ✅ And writing one is called coding."],
      wrong: ["Pudding", "Not quite! 🍮 Tasty, but it's a **program**."], rightFirst: false },
    { say: ["Question 2 of 3: **Robots can guess what you meant, even if you say it wrong.** True or false?"],
      right: ["False", "Correct! ✅ They do exactly what you say. Remember the bowl on the pan!"],
      wrong: ["True", "Not quite! Remember the bowl on the pan? Robots do **exactly** what you say."], rightFirst: true },
    { say: ["Last one! Which instruction is clearer for Botty?"],
      right: ["Pour one ladle of batter", "Correct! ✅ Exact amounts, exact action."],
      wrong: ["Make it nice", "Not quite! \"Nice\" means nothing to a robot. 🤖 Exact steps like **one ladle of batter** work."], rightFirst: false },
  ], ...Object.values(finished(1)));

  /* ======================= Chapter 2: The big delivery (sequences) ======================= */

  add("code2", "dosa", [
    "📖 **Chapter 2: The big delivery**",
    "*It's birthday morning!* Botty has to carry the dosa across the kitchen to Idly. 🎂",
    "But first, Botty wants to look smart for the party. It finds some socks and some shoes… 🧦👟",
  ], [next("c2order"), quizStart(2), MENU]);

  add("c2order", "vada", [
    "Botty put on its shoes… *then* its socks. 👟🧦 Everyone giggled. Botty looked very confused.",
    "Vada here. 🕵️ Clue: the order of instructions is called a **sequence**. Same steps in the wrong order give a silly result!",
  ], [{ label: "Help Botty get ready", to: "c2orderQ" }, chapterStart(2)]);
  ask("c2orderQ", "vada",
    ["Botty wants shiny teeth for the party. 🪥 **Which step comes first?**"],
    ["Put paste on the brush", "Correct! ✅ Paste first, then brush. Otherwise Botty brushes with nothing!"],
    ["Brush the teeth", "Not quite! Brushing first means no paste yet. 🪥 The right sequence: paste, then brush."],
    [{ label: "Start the delivery ▶", to: "c2robot" }, chapterStart(2)]);

  add("c2robot", "dosa", [
    "The kitchen is full of tall **tiffin towers** 🍱 and Botty must steer round them to reach Idly.",
    "Tap the arrows to plan Botty's route, then press **Run**. Careful, don't knock anything over!",
    { widget: "robot" },
  ], [{ label: "Botty bonked! Help!", to: "c2bug" }, next("c2paths"), chapterStart(2)]);

  add("c2bug", "poori", [
    "*Puff!* If Botty bonks into a tiffin tower, the program has a **bug**: a mistake in the code. 🐛",
    "Finding and fixing it is called **debugging**. Every coder does it, all the time. Even me. *Especially* me! 🎈",
  ], [{ label: "Try the delivery again", to: "c2robot" }, next("c2paths"), chapterStart(2)]);

  add("c2paths", "idly", [
    "Idly here! 🎂 Botty rolled up with a warm dosa. *Best birthday present ever!*",
    "Psst: lots of routes reach the same place. Coders often pick the **shortest**, because it's quicker and easier to read. Did you find the 5-step one?",
    "*But wait… the party is out in the garden, at the far end of Tiffin Town!* To be continued… 🌳",
  ], [nextChapter(2), quizStart(2), MENU]);

  quiz(2, [
    { say: ["Chapter 2 quiz! 🥣 Question 1 of 3: the order of instructions is called a…"],
      right: ["Sequence", "Correct! ✅ Socks, *then* shoes!"],
      wrong: ["Spaghetti", "Not quite! 🍝 It's a **sequence**. Socks, then shoes!"], rightFirst: true },
    { say: ["Question 2 of 3: Botty bonks into a tiffin tower. The mistake in the program is a…"],
      right: ["Bug", "Correct! ✅ And fixing it is debugging."],
      wrong: ["Butterfly", "Not quite! 🦋 Close, it's a **bug**."], rightFirst: false },
    { say: ["Last one! **There's only one right route to reach Idly.** True or false?"],
      right: ["False", "Correct! ✅ Many routes work. Coders often pick the shortest."],
      wrong: ["True", "Not quite! **Many** routes can work. Coders often pick the shortest."], rightFirst: false },
  ], ...Object.values(finished(2)));

  /* ======================= Chapter 3: The long garden (loops) ======================= */

  add("code3", "dosa", [
    "📖 **Chapter 3: The long garden**",
    "*The party is in the garden… and the garden is LONG.* 🌳🌳🌳🌳",
    "Botty sighed: \"STEP. STEP. STEP. STEP. MY BATTERY IS BORED.\" 🔋😴",
  ], [next("c3loop"), quizStart(3), MENU]);

  add("c3loop", "dosa", [
    "Lucky for Botty, coders have a trick for doing things again and again. It's called a **loop**! 🔁",
    "Instead of \"step, step, step, step\", you say: **repeat 4 times:** step. ✨ Same result, much shorter!",
  ], [{ label: "Practise with Botty", to: "c3loopQ" }, chapterStart(3)]);
  ask("c3loopQ", "dosa",
    ["Botty wants to clap 3 times for Idly. 👏 **Which program is shorter?**"],
    ["Repeat 3 times: clap", "Correct! ✅ One line instead of three. Now imagine clapping 100 times!"],
    ["Clap, clap, clap", "Not quite! Both clap 3 times, but \"repeat 3 times: clap\" is shorter. Imagine clapping 100 times! 👏"],
    [{ label: "To the garden! ▶", to: "c3robot" }, chapterStart(3)]);

  add("c3robot", "dosa", [
    "Idly is waiting at the far corner of the garden, and the whole gang is there! 🎉",
    "Tap an arrow, then a **×** button to repeat it. Can you get Botty there in just **2** steps?",
    { widget: "robotLoop" },
  ], [next("c3party"), chapterStart(3)]);

  add("c3party", "pongal", [
    "Botty made it! 🎉 The party begins, and guess what… it's full of loops:",
    { list: [
      "🎵 The birthday song: repeat the chorus.",
      "💃 The dance: repeat 4 times, spin!",
      "🎈 Poori: repeat forever, puff! (Please stop, Poori.)",
    ] },
    "Some loops even run **forever**, like a game waiting for you to press a button. 🎮",
    { who: "dosa", text: "*And Botty? Botty had the best day of its robot life.* 🤖💛 **The end… for now!**" },
  ], [quizStart(3), chapterStart(3), MENU]);

  quiz(3, [
    { say: ["Chapter 3 quiz! 🥣 Question 1 of 3: telling a computer to do something again and again is a…"],
      right: ["Loop", "Correct! ✅ Round and round. 🔁"],
      wrong: ["Hoop", "Not quite! 🏀 It's a **loop**."], rightFirst: false },
    { say: ["Question 2 of 3: Botty needs to step right 4 times. **The shortest program is…**"],
      right: ["Repeat 4 times: right", "Correct! ✅ One step instead of four. Botty's battery says thank you. 🔋"],
      wrong: ["Right, right, right, right", "Not quite! That works, but \"**repeat 4 times:** right\" is shorter."], rightFirst: true },
    { say: ["Last one! **A loop can only repeat twice.** True or false?"],
      right: ["False", "Correct! ✅ As many times as you like. Even forever, like Poori!"],
      wrong: ["True", "Not quite! A loop can repeat as many times as you like, even **forever**."], rightFirst: false },
  ], ...Object.values(finished(3)));

  const api = { START, DEFAULT_WHO, CHARACTERS, FLOW, KOFI_URL, WIDGETS, WORDS, LAST_LEVEL };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.IdlyFlow = api;
})(this);
