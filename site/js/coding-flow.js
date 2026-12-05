// The Coding lesson (Lesson 2), told as a story: "Botty's Big Day". Same data shape as flow.js, so
// chat.js renders it unchanged. Loaded by site/coding/index.html instead of flow.js (sets root.IdlyFlow).
//
// It's a little different every play (story.js, all on the device): STORY picks who Botty helps, what's
// in the way and where the party is, and which of the three secrets are hidden this time. Text uses
// "{placeholders}" from those picks; replies with `when` only show when that secret is on. The robot
// mazes are freshly generated too (coding-logic.js). Two forks and three endings add more paths.
//
// Each level is a chapter: hub "code<n>" (counted as /study/coding/level<n>), story scenes "c<n>*"
// joined by "What happens next? ▶", questions made by ask() ("<id>Yes" starts "Correct!", "<id>No"),
// a puzzle widget, a secret scene "c<n>secret", a cliffhanger, and a 3-question quiz "c<n>q1..3".
// Dosa narrates; Botty the robot is the hero kids program (it talks inside narration, in CAPITALS).
// Planned next chapters: 4 if/else, 5 debugging, 6 variables, 7 functions, 8 events, 9 algorithms, 10 build it.
(function (root) {
  "use strict";

  const START = "start";
  const DEFAULT_WHO = "dosa";
  const KOFI_URL = "https://ko-fi.com/ganapathy";
  const WIDGETS = ["recipe", "robot", "robotLoop", "robotSecret"];

  // Same gang as the AI lesson (tests check they match).
  const CHARACTERS = {
    idly: { name: "Idly", role: "your guide" },
    dosa: { name: "Dosa", role: "the word unroller" },
    poori: { name: "Poori", role: "the puffer-upper" },
    vada: { name: "Vada", role: "the safety detective" },
    pongal: { name: "Pongal", role: "quizmaster and grown-ups' friend" },
  };

  // One of each is picked every play. Tests check every combination fits the bubbles and makes sense.
  const STORY = {
    pick: {
      cast: [
        { friend: "Idly", face: "idly", occasion: "birthday", party: "birthday party" },
        { friend: "Vada", face: "vada", occasion: "detective day", party: "detective-day party" },
        { friend: "Pongal", face: "pongal", occasion: "harvest festival", party: "harvest festival" },
      ],
      obstacles: [
        { obstacle: "tiffin tower", obstacles: "tiffin towers", wall: "🍱" },
        { obstacle: "sleeping cat", obstacles: "sleeping cats", wall: "😺" },
        { obstacle: "pickle jar", obstacles: "pickle jars", wall: "🫙" },
      ],
      places: [
        { place: "garden", placeEmoji: "🌳" },
        { place: "rooftop", placeEmoji: "🏠" },
        { place: "market street", placeEmoji: "🛒" },
      ],
    },
    // Each secret is hidden in about half of all plays, so kids replay to find them all.
    chance: { secret1: 0.5, secret2: 0.5, secret3: 0.5 },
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
        "It's about a tiny robot called **Botty**, a big day for {friend}, and *you*: the only one who can tell Botty what to do. 🤖",
        "*Psst: the story changes a little every time you play, and there are secrets hiding in it. Keep your eyes open!* 🔍",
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
        { label: "Chapter 3 · The long journey", to: "code3" },
        { label: "Meet the gang", to: "friends" },
        { label: "I'm a grown-up", to: "grownups" },
      ],
    },

    friends: {
      say: [
        "Here's my tiffin gang! 🍽️ We all live in a busy kitchen called **Tiffin Town**.",
        { who: "idly", text: "I'm **Idly**! I usually teach AI, but AI is made of code too. 🤖" },
        { who: "poori", text: "**Poori** here! I'm great at finding bugs… mostly by making them. 🐛🎈" },
        { who: "vada", text: "**Vada**, detective. I spot clues, and secrets. 🕵️" },
        { who: "pongal", text: "And I'm **Pongal**. I run the quizzes, nice and calm. 🥣" },
      ],
      replies: [{ label: "Start the story ▶", to: "code1" }, MENU],
    },

    grownups: {
      who: "pongal",
      say: [
        "Hello, grown-up! 👋 This is **Coding**, part of **Amuse**, a small hobby project for kids (about 8 to 13).",
        "It teaches the ideas behind coding (instructions, sequences, loops) as a story with tap-only puzzles. There's nothing to type, and your child's answers never leave the device.",
        "The story is mixed and matched from pieces we wrote, so it changes a little each play. It's scripted, not a real AI, so it can't say anything unexpected.",
        "No accounts, ads or cookies. We only keep **counts**: visits, and how often each chapter is opened, finished, its puzzle solved and its secret found. No names, answers or locations.",
        "Made by Ganapathy Subramanian Ramachandran. The lessons, stories and characters are **CC BY 4.0**: you're welcome to reuse them, with credit. The code is MIT, and fixes are welcome on GitHub.",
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
  const secret = (label, to, flag) => ({ label, to, when: flag });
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
    "*And we need Botty's help!* Tomorrow is {friend}'s **{occasion}** 🎉 and we want to make a surprise breakfast.",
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
  ], [next("c1end"), secret("✨ What's that sparkle?", "c1secret", "secret1"), chapterStart(1)]);

  add("c1secret", "vada", [
    "*Under the stove, something sparkled…* ✨ I crawled in with my torch. 🔦",
    "It was the legendary **golden spatula**! Whoever finds it flips the best dosas in Tiffin Town. 🏆",
    "🔍 *Secret 1 of 3 found! The others only appear in some stories. Keep playing to find them all.*",
  ], [next("c1end"), chapterStart(1)]);

  add("c1end", "dosa", [
    "*Sizzle, sizzle…* Botty made a **perfect** dosa! 🥞 Everyone cheered, and Poori puffed up with pride.",
    "But the dosa still has to reach {friend}, all the way across the kitchen… 👀 *To be continued in Chapter 2!*",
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
    "*It's the big day!* Botty has to carry the dosa across the kitchen to {friend}. 🎉",
    "But first, Botty wants to look smart for the {party}. It finds some socks and some shoes… 🧦👟",
  ], [next("c2order"), quizStart(2), MENU]);

  add("c2order", "vada", [
    "Botty put on its shoes… *then* its socks. 👟🧦 Everyone giggled. Botty looked very confused.",
    "Vada here. 🕵️ Clue: the order of instructions is called a **sequence**. Same steps in the wrong order give a silly result!",
  ], [{ label: "Help Botty get ready", to: "c2orderQ" }, chapterStart(2)]);
  ask("c2orderQ", "vada",
    ["Botty wants shiny teeth for the {party}. 🪥 **Which step comes first?**"],
    ["Put paste on the brush", "Correct! ✅ Paste first, then brush. Otherwise Botty brushes with nothing!"],
    ["Brush the teeth", "Not quite! Brushing first means no paste yet. 🪥 The right sequence: paste, then brush."],
    [{ label: "Off Botty goes ▶", to: "c2fork" }, chapterStart(2)]);

  // Fork: two ways across the kitchen. Both lead to the maze, with a different scene on the way.
  add("c2fork", "dosa", [
    "Botty rolls to a fork in the kitchen. 🍴",
    "Left is the **busy stove**: hot, steamy and loud. Right is the **wobbly shelf**, stacked high with {obstacles} {wall}. Which way should Botty go?",
  ], [
    { label: "The busy stove 🔥", to: "c2stove" },
    { label: "The wobbly shelf 🪜", to: "c2shelf" },
  ]);
  add("c2stove", "poori", [
    "*Hiss! Steam everywhere!* I puffed up so big that Botty bounced right off me. 🎈 *Boing!*",
    "\"OOPS. NEW ROUTE NEEDED.\" Botty rolled round the back… straight into a room full of {obstacles}. {wall}",
  ], [next("c2robot"), chapterStart(2)]);
  add("c2shelf", "vada", [
    "*Creak… creak… CRASH!* The shelf wobbled, and {obstacles} tumbled all over the floor! {wall}",
    "I inspected the mess. 🕵️ \"Clue: Botty will need a very careful route now.\"",
  ], [next("c2robot"), chapterStart(2)]);

  add("c2robot", "dosa", [
    "The floor is covered in **{obstacles}** {wall} and Botty must steer round them to reach {friend}.",
    "Tap the arrows to plan Botty's route, then press **Run**. Every maze is different, so look carefully!",
    { widget: "robot" },
  ], [
    { label: "Botty bonked! Help!", to: "c2bug" },
    next("c2paths"),
    secret("🚪 Is that a tiny door?", "c2secret", "secret2"),
    chapterStart(2),
  ]);

  add("c2bug", "poori", [
    "*Puff!* If Botty bonks into a {obstacle}, the program has a **bug**: a mistake in the code. 🐛",
    "Finding and fixing it is called **debugging**. Every coder does it, all the time. Even me. *Especially* me! 🎈",
  ], [{ label: "Try the delivery again", to: "c2robot" }, next("c2paths"), chapterStart(2)]);

  add("c2secret", "pongal", [
    "*Behind a jar of pickles there was a tiny door, exactly Botty-sized.* 🚪",
    "Inside was a map of Tiffin Town with a big **X** in the middle of the {place}. 🗺️",
    "🔍 *Secret 2 of 3 found! Remember that X…*",
  ], [next("c2paths"), chapterStart(2)]);

  add("c2paths", "{face}", [
    "{friend} here! 🎉 Botty rolled up with a warm dosa. *Best {occasion} present ever!*",
    "Psst: lots of routes reach the same place. Coders often pick the **shortest**, because it's quicker and easier to read. Did you find the shortest one?",
    "*But wait… the {party} is out on the {place}, at the far end of Tiffin Town!* To be continued… {placeEmoji}",
  ], [nextChapter(2), quizStart(2), MENU]);

  quiz(2, [
    { say: ["Chapter 2 quiz! 🥣 Question 1 of 3: the order of instructions is called a…"],
      right: ["Sequence", "Correct! ✅ Socks, *then* shoes!"],
      wrong: ["Spaghetti", "Not quite! 🍝 It's a **sequence**. Socks, then shoes!"], rightFirst: true },
    { say: ["Question 2 of 3: Botty bonks into a {obstacle}. The mistake in the program is a…"],
      right: ["Bug", "Correct! ✅ And fixing it is debugging."],
      wrong: ["Butterfly", "Not quite! 🦋 Close, it's a **bug**."], rightFirst: false },
    { say: ["Last one! **There's only one right route to reach {friend}.** True or false?"],
      right: ["False", "Correct! ✅ Many routes work. Coders often pick the shortest."],
      wrong: ["True", "Not quite! **Many** routes can work. Coders often pick the shortest."], rightFirst: false },
  ], ...Object.values(finished(2)));

  /* ======================= Chapter 3: The long journey (loops) ======================= */

  add("code3", "dosa", [
    "📖 **Chapter 3: The long journey**",
    "*The {party} is on the {place}… and the {place} is LONG.* {placeEmoji}{placeEmoji}{placeEmoji}",
    "Botty sighed: \"STEP. STEP. STEP. STEP. MY BATTERY IS BORED.\" 🔋😴",
  ], [next("c3loop"), quizStart(3), MENU]);

  add("c3loop", "dosa", [
    "Lucky for Botty, coders have a trick for doing things again and again. It's called a **loop**! 🔁",
    "Instead of \"step, step, step, step\", you say: **repeat 4 times:** step. ✨ Same result, much shorter!",
  ], [{ label: "Practise with Botty", to: "c3loopQ" }, chapterStart(3)]);
  ask("c3loopQ", "dosa",
    ["Botty wants to clap 3 times for {friend}. 👏 **Which program is shorter?**"],
    ["Repeat 3 times: clap", "Correct! ✅ One line instead of three. Now imagine clapping 100 times!"],
    ["Clap, clap, clap", "Not quite! Both clap 3 times, but \"repeat 3 times: clap\" is shorter. Imagine clapping 100 times! 👏"],
    [{ label: "Off to the party! ▶", to: "c3robot" }, chapterStart(3)]);

  add("c3robot", "dosa", [
    "{friend} is waiting at the far end of the {place}, and the whole gang is there! 🎉",
    "Tap an arrow, then a **×** button to repeat it. Can you get Botty there in the fewest steps?",
    { widget: "robotLoop" },
  ], [next("c3party"), secret("🕳️ Dig at the X?", "c3secret", "secret3"), chapterStart(3)]);

  add("c3secret", "dosa", [
    "*Botty dug right where the X was… and found a secret tunnel!* 🕳️",
    "It's twisty and dark, with {obstacles} everywhere. Only a real coder can get Botty through. Ready?",
    { widget: "robotSecret" },
    "🔍 *Secret 3 of 3! Found them all? You're a true Tiffin Town explorer.*",
  ], [next("c3party"), chapterStart(3)]);

  // Three endings: kids choose how Botty celebrates.
  add("c3party", "pongal", [
    "Botty made it! 🎉 The {party} begins, and guess what… it's full of loops:",
    { list: [
      "🎵 The song: repeat the chorus.",
      "💃 The dance: repeat 4 times, spin!",
      "🎈 Poori: repeat forever, puff! (Please stop, Poori.)",
    ] },
    "Some loops even run **forever**, like a game waiting for you to press a button. 🎮",
    "Now, how should Botty celebrate?",
  ], [
    { label: "A dance loop 💃", to: "c3endDance" },
    { label: "A song loop 🎵", to: "c3endSong" },
    { label: "Fireworks! 🎆", to: "c3endFire" },
  ]);
  const ending = (id, scene) =>
    add(id, "dosa", [
      scene,
      "*And Botty had the best day of its robot life.* 🤖💛 **The end… for now!**",
      "*There are 3 endings. Which ones have you found?*",
    ], [quizStart(3), { label: "Try another ending", to: "c3party" }, chapterStart(3), MENU]);
  ending("c3endDance", "Botty spun round and round: **repeat 10 times:** spin! 💃 By the end, even the {obstacles} were dancing.");
  ending("c3endSong", "Botty sang the chorus: **repeat 3 times:** \"Happy {occasion}!\" 🎵 {friend} sang along, a bit off-key.");
  ending("c3endFire", "Botty launched the fireworks: **repeat 5 times:** whoosh… BANG! 🎆 The whole of Tiffin Town looked up.");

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

  // What counter.js counts, derived so new chapters are counted automatically: chapter opened (hub),
  // finished (either last quiz answer), puzzle solved (the chapter's main puzzle reports a win) and
  // secret found (its secret scene opened).
  const COUNT_BASE = "/study/coding";
  const CHAPTERS = Array.from({ length: LAST_LEVEL }, (_, i) => {
    const n = i + 1;
    const own = Object.keys(FLOW).filter((id) => id.startsWith(`c${n}`));
    const isSecret = (id) => id.startsWith(`c${n}secret`);
    const puzzles = own.filter((id) => !isSecret(id) && FLOW[id].say.some((item) => item.widget));
    return { n, hub: `code${n}`, ends: [`c${n}q3Yes`, `c${n}q3No`], solved: puzzles.map((id) => `${id}:solved`), secrets: own.filter(isSecret) };
  });

  const api = { START, DEFAULT_WHO, CHARACTERS, FLOW, KOFI_URL, WIDGETS, WORDS, LAST_LEVEL, STORY, COUNT_BASE, CHAPTERS };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.IdlyFlow = api;
})(this);
