// The guided conversation. Pure data: no DOM. Loaded in the browser and by Node tests.
//
// CHARACTERS: the tiffin gang. Each one's look lives in styles.css (.face-<id>, .who-<id>).
//
// Each node: { who?, say: [item...], replies: [{ label, to }] }
//   who: who speaks this node's messages (default: DEFAULT_WHO).
// An item is a string (**bold** and *italic* allowed), or one of:
//   { text, who }           a message from another friend
//   { list: [string...] }   a bullet list in one bubble
//   { widget: "teach" | "words" }  an interactive game card
//   { kofi: true }          the Ko-fi support link
//
// Level 1 (the IDLY letters) and Level 2 live here. Levels 3 to 12 live in levels.js (loaded first)
// and are merged into FLOW below.
(function (root) {
  "use strict";

  const START = "start";
  const DEFAULT_WHO = "idly";
  const KOFI_URL = "https://ko-fi.com/ganapathy";
  const WIDGETS = ["teach", "words", "bias", "pixels"];

  const CHARACTERS = {
    idly: { name: "Idly", role: "your guide" },
    dosa: { name: "Dosa", role: "the word unroller" },
    poori: { name: "Poori", role: "the puffer-upper" },
    vada: { name: "Vada", role: "the safety detective" },
    pongal: { name: "Pongal", role: "quizmaster and grown-ups' friend" },
  };

  const MENU = { label: "Show me the menu", to: "menu" };
  const L2MENU = { label: "Chapter 2 start", to: "level2" };

  const FLOW = {
    start: {
      say: [
        "📖 **Idly's Big Brain Adventure**",
        "*One {weather} morning, in a busy kitchen called Tiffin Town, a soft, round rice cake opened its eyes for the very first time…* {weatherEmoji}",
        "Hi! I'm **Idly** 👋 I have a brain made of numbers, and I know… absolutely nothing yet! 🙈",
        "My name stands for **I**ntelligence, **D**ata, **L**earning & **Y**ou. That's everything you need to understand AI!",
        "Will you help me find out what it all means? My tiffin friends will help too!",
      ],
      replies: [
        { label: "Start the story ▶", to: "menu" },
        { label: "Pick a chapter", to: "levels" },
        { label: "Meet your friends!", to: "friends" },
        { label: "Let's play a game!", to: "games" },
        { label: "I'm a grown-up", to: "grownups" },
      ],
    },

    /* ---------- The four IDLY letters ---------- */

    letterI: {
      say: ["**I is for Intelligence.** What is AI, and where is it hiding?"],
      replies: [
        { label: "What is AI?", to: "what" },
        { label: "Where is AI used?", to: "where" },
        { label: "Idly's mistakes jar", to: "mistakes" },
        MENU,
      ],
    },
    letterD: {
      say: ["**D is for Data.** Data just means examples, and AI learns everything from them!"],
      replies: [
        { label: "Teach the robot", to: "teach" },
        { label: "Fair or unfair?", to: "bias" },
        { label: "How do you see pictures?", to: "pixels" },
        MENU,
      ],
    },
    letterL: {
      who: "dosa",
      say: ["**L is for Learning**, my favourite letter! 🥞 Let's see how AI learns to talk… and why it gets things wrong."],
      replies: [
        { label: "Talk like a chatbot", to: "words" },
        { label: "Can AI be wrong?", to: "poori" },
        { label: "Idly's mistakes jar", to: "mistakes" },
        MENU,
      ],
    },
    letterY: {
      who: "vada",
      say: ["**Y is for You!** 🕵️ You're the boss of AI. Let's keep you safe and sharp."],
      replies: [
        { label: "Be AI-smart", to: "safety" },
        { label: "Spot the fake!", to: "fake1" },
        { label: "Quiz me!", to: "quiz1" },
        MENU,
      ],
    },

    friends: {
      say: [
        "Here's my tiffin gang! 🍽️",
        { who: "dosa", text: "Hi, I'm **Dosa**! I'm long and thin, and I unroll one bit at a time. Just like chatbots write!" },
        { who: "poori", text: "I'm **Poori**! I puff up when I'm excited… sometimes a bit *too* much. Like AI when it's sure but wrong! 🎈" },
        { who: "vada", text: "**Vada** here. 🕵️ I've got a hole in the middle, so I'm great at spotting what's missing. I keep you safe." },
        { who: "pongal", text: "And I'm **Pongal**. Warm and calm. I run the quiz, and I chat with the grown-ups. 🥣" },
      ],
      replies: [
        { label: "Teach Idly", to: "teach" },
        { label: "Play with Dosa", to: "words" },
        { label: "Why is Poori puffy?", to: "poori" },
        { label: "Detective Vada", to: "safety" },
        { label: "Pongal's quiz", to: "quiz1" },
        MENU,
      ],
    },

    menu: {
      say: [
        "📖 **Chapter 1: Idly wakes up**",
        "*Idly had a brand-new brain and four big questions, one for each letter of the name.* Pick a letter to explore! There are **12 chapters** in all. 🌶️",
      ],
      replies: [
        { label: "I · Intelligence", to: "letterI" },
        { label: "D · Data", to: "letterD" },
        { label: "L · Learning", to: "letterL" },
        { label: "Y · You", to: "letterY" },
        { label: "All 12 chapters", to: "levels" },
        { label: "Meet the gang", to: "friends" },
        { label: "I'm a grown-up", to: "grownups" },
      ],
    },

    what: {
      say: [
        "AI means **artificial intelligence**.",
        "It's a computer program that learns patterns from lots of **examples**, instead of a person writing down every single rule.",
        {
          list: [
            "📏 **Normal program:** a person writes the rule, like \"whiskers + meow = cat\".",
            "🧠 **AI program:** you show it lots of cats and not-cats, and it works out the rules by itself.",
          ],
        },
      ],
      replies: [
        { label: "Where is AI used?", to: "where" },
        { label: "Can I teach you?", to: "teach" },
        MENU,
      ],
    },

    where: {
      say: [
        "You've probably met AI already! Video suggestions, voice assistants, photo filters, spam filters and chatbots.",
        "But AI isn't magic, and it isn't alive. It's only as good as the examples it learned from.",
      ],
      replies: [
        { label: "Let me teach you", to: "teach" },
        { label: "How do chatbots talk?", to: "words" },
        MENU,
      ],
    },

    games: {
      say: ["Yay, games! 🎮 Pick one."],
      replies: [
        { label: "Teach the robot", to: "teach" },
        { label: "Dosa's word game", to: "words" },
        { label: "Fair or unfair?", to: "bias" },
        { label: "Draw for Idly", to: "pixels" },
        { label: "Spot the fake!", to: "fake1" },
        { label: "Pongal's quiz", to: "quiz1" },
      ],
    },

    /* ---------- D: Fair or unfair (bias) ---------- */

    bias: {
      say: [
        "Fair or unfair? Let's find out. 🤔",
        "Here's a secret: I've only ever seen **ginger** cats. And every black animal I met was a dog, a crow or a sheep.",
        { widget: "bias" },
      ],
      replies: [
        { label: "Why did that happen?", to: "biasExplain" },
        { label: "How do you see pictures?", to: "pixels" },
        MENU,
      ],
    },
    biasExplain: {
      say: [
        "I wasn't being mean. My examples were **lopsided**, so my guesses were unfair to black cats.",
        "That's called **bias**. Real AI can do it too: if it learns from only some kinds of faces, voices or names, it can work worse for everyone else.",
        "Good AI needs examples of **everyone**. ✨",
      ],
      replies: [
        { label: "Idly's mistakes jar", to: "mistakes" },
        { label: "Spot the fake!", to: "fake1" },
        MENU,
      ],
    },

    /* ---------- D: How Idly sees pictures ---------- */

    pixels: {
      say: [
        "How do I see pictures? Not like you! 👀",
        "To me, a picture is just a **grid of numbers**. 1 means coloured in, 0 means empty. Draw something and peek!",
        { widget: "pixels" },
      ],
      replies: [
        { label: "How do real photos work?", to: "pixelsExplain" },
        { label: "Fair or unfair?", to: "bias" },
        MENU,
      ],
    },
    pixelsExplain: {
      say: [
        "Real photos are the same idea, just HUGE. A phone photo has millions of tiny squares called **pixels**.",
        "Each pixel has three numbers: how much **red**, **green** and **blue**. I look for patterns in all those numbers, like whiskers or pointy ears.",
      ],
      replies: [
        { label: "Teach the robot", to: "teach" },
        { label: "Spot the fake!", to: "fake1" },
        MENU,
      ],
    },

    /* ---------- I / L: Idly's mistakes jar ---------- */

    mistakes: {
      who: "poori",
      say: [
        "*Puff!* Welcome to **Idly's mistakes jar**! 🫙 Every AI makes mistakes. Here are some favourites:",
        {
          list: [
            "🐶 Called a fluffy dog a cat, because it only learned \"fluffy = cat\".",
            "🧁 Mixed up blueberry muffins and puppy faces. Up close, the dots look like eyes and noses!",
            "🚕 Said \"banana\" for a yellow taxi, because it only looked at the colour.",
            "🐋 Said a whale is a fish, because those words often appear together.",
          ],
        },
        { who: "idly", text: "Hey, that's my jar! 🙈 But Poori's right. Mistakes show what an AI **didn't learn**, and better examples fix them." },
      ],
      replies: [
        { label: "Fair or unfair?", to: "bias" },
        { label: "Can AI be wrong?", to: "poori" },
        MENU,
        { label: "🫙 Shake the jar?", to: "l1secret", when: "secret1" },
      ],
    },
    // Secret 1 of 3 (only in some plays): reached only through the hidden reply above.
    l1secret: {
      who: "poori",
      say: [
        "*Rattle, rattle… a tiny folded note fell out of the jar!* 📜",
        "It said: \"Every mistake is a clue for learning. Love, Future Idly.\" 💛",
        "🔍 *Secret 1 of 3 found! The others only appear in some stories. Keep playing to find them all.*",
      ],
      replies: [{ label: "Back to the story ▶", to: "menu" }],
    },

    /* ---------- Y: Spot the fake ---------- */

    fake1: {
      who: "vada",
      say: [
        "Spot the fake! 🔍 I'll describe a picture. You decide: real photo or AI-made?",
        "**Picture 1:** a birthday party. One kid has **six fingers** on one hand, and the candles are melting into the table.",
      ],
      replies: [
        { label: "Real photo", to: "fake1Real" },
        { label: "AI-made", to: "fake1Ai" },
      ],
    },
    fake1Ai: {
      who: "vada",
      say: ["Great detective work! ✅ Extra fingers and melting things are classic AI clues."],
      replies: [{ label: "Next picture", to: "fake2" }],
    },
    fake1Real: {
      who: "vada",
      say: ["Look again! Six fingers and melting candles are classic AI clues. That one was **AI-made**."],
      replies: [{ label: "Next picture", to: "fake2" }],
    },
    fake2: {
      who: "vada",
      say: ["**Picture 2:** a slightly blurry photo of a cat asleep on a sofa, with a sock on the floor and a crumpled blanket."],
      replies: [
        { label: "Real photo", to: "fake2Real" },
        { label: "AI-made", to: "fake2Ai" },
      ],
    },
    fake2Real: {
      who: "vada",
      say: ["Right! ✅ Messy, everyday details like that are usually real."],
      replies: [{ label: "What are the clues?", to: "fakeClues" }],
    },
    fake2Ai: {
      who: "vada",
      say: ["That one was **real**. Messy, everyday details are usually real. But being careful is still smart!"],
      replies: [{ label: "What are the clues?", to: "fakeClues" }],
    },
    fakeClues: {
      who: "vada",
      say: [
        "My detective clues for AI-made pictures:",
        {
          list: [
            "✋ **Odd hands:** extra or missing fingers.",
            "🔤 **Wobbly writing:** nonsense letters on signs and shirts.",
            "🫠 **Melting:** things blending into each other.",
            "✨ **Too perfect:** too shiny, or shadows going the wrong way.",
          ],
        },
        "But AI keeps getting better, so clues don't always work. If a picture seems surprising, ask a grown-up before you believe it or share it. 🕵️",
      ],
      replies: [
        { label: "Quiz me!", to: "quiz1" },
        MENU,
      ],
    },

    teach: {
      say: [
        "Confession: I have no idea what a cat is. 🙈",
        "Tell me which animals are cats. Then test me on animals I've never seen!",
        { widget: "teach" },
      ],
      replies: [
        { label: "How did you learn?", to: "teachExplain" },
        { label: "How do chatbots talk?", to: "words" },
        MENU,
      ],
    },

    teachExplain: {
      say: [
        "Every time you teach me, I count which clues (fur, whiskers, meowing…) show up in cats, and which show up in not-cats. To guess, I add up the clues.",
        "That's called **training**, and your answers are my **training data**.",
        "Try asking me about the lion. I get confused! Lions have fur, whiskers and a tail like cats, but they don't meow. Did you ever teach me about big cats?",
        "Now try teaching me something silly, like \"the fish is a cat\". Watch my guesses go wrong. **Bad examples make a bad AI.**",
      ],
      replies: [
        { label: "How do chatbots talk?", to: "words" },
        { label: "How do I stay safe?", to: "safety" },
        MENU,
      ],
    },

    words: {
      who: "dosa",
      say: [
        { who: "idly", text: "That's Dosa's favourite topic. Over to you, Dosa! 🥞" },
        "Thanks, Idly! Here's a secret: chatbots write **one word at a time**. For each word, they guess what's most likely to come next.",
        "My little cousin bot has only read one tiny storybook. Build a sentence with him!",
        { widget: "words" },
      ],
      replies: [
        { label: "So chatbots just guess?", to: "poori" },
        { label: "How do I stay safe?", to: "safety" },
        MENU,
      ],
    },

    poori: {
      who: "poori",
      say: [
        "*Puff!* 🎈 Hi, I'm **Poori**! Yep, they guess.",
        "Real chatbots have read billions of sentences, so their guesses sound really clever. When I get excited, I puff up BIG. AI does that too: it can sound super sure… and still be **totally wrong**.",
        "Like this: \"**The moon is made of idly batter!**\" Sounds confident, right? Totally wrong. 😅",
        "So always double-check what AI says, with a book or a grown-up.",
      ],
      replies: [
        { label: "How do I stay safe?", to: "safety" },
        { label: "Quiz me!", to: "quiz1" },
        MENU,
      ],
    },

    safety: {
      who: "vada",
      say: [
        { who: "idly", text: "This is a job for Detective Vada! 🕵️" },
        "**Vada** here. AI can be a great helper. Here are my five rules for staying safe and in charge:",
        {
          list: [
            "🔒 **Keep secrets secret.** Never type your full name, address, school, passwords or photos into an AI.",
            "🤔 **Double-check facts.** AI can sound sure and still be wrong.",
            "🧑‍🏫 **Ask a grown-up first.** Use AI tools together with a parent or teacher.",
            "✍️ **Your homework, your brain.** Use AI to understand, not to copy.",
            "💛 **Be kind.** Never use AI to make fake pictures or mean messages about real people.",
          ],
        },
        "If anything online asks for your secrets, tell a grown-up. Case closed! 🔍",
      ],
      replies: [
        { label: "Quiz me!", to: "quiz1" },
        MENU,
      ],
    },

    quiz1: {
      who: "pongal",
      say: ["Hello, I'm **Pongal** 🥣 Let's have a calm little quiz.", "Question 1 of 3: **AI is alive and has feelings.** True or false?"],
      replies: [
        { label: "True", to: "quiz1No" },
        { label: "False", to: "quiz1Yes" },
      ],
    },
    quiz1Yes: {
      who: "pongal",
      say: ["Correct! ✅ AI is a computer program that spots patterns. No feelings, no snacks. (Sadly.)"],
      replies: [{ label: "Next question", to: "quiz2" }],
    },
    quiz1No: {
      who: "pongal",
      say: ["Not quite! AI can *sound* friendly, but it's a computer program spotting patterns. It isn't alive."],
      replies: [{ label: "Next question", to: "quiz2" }],
    },

    quiz2: {
      who: "pongal",
      say: ["Question 2 of 3: A chatbot asks for your home address. **Should you tell it?**"],
      replies: [
        { label: "Sure, why not", to: "quiz2No" },
        { label: "No way!", to: "quiz2Yes" },
      ],
    },
    quiz2Yes: {
      who: "pongal",
      say: [
        "Exactly! ✅ Keep secrets secret.",
        { who: "vada", text: "Detective Vada approves! 🕵️ If anything asks for personal info, tell a grown-up." },
      ],
      replies: [{ label: "Last question", to: "quiz3" }],
    },
    quiz2No: {
      who: "pongal",
      say: [
        "Oops! Never share your address, school or passwords with an AI.",
        { who: "vada", text: "That's a clue something's fishy! 🕵️ Tell a grown-up if one asks." },
      ],
      replies: [{ label: "Last question", to: "quiz3" }],
    },

    quiz3: {
      who: "pongal",
      say: ["Last one! **If an AI says something, it's always true.** True or false?"],
      replies: [
        { label: "True", to: "quiz3No" },
        { label: "False", to: "quiz3Yes" },
      ],
    },
    quiz3Yes: {
      who: "pongal",
      say: [
        "Correct! ✅ AI guesses, and guesses can be wrong. Always double-check.",
        { who: "poori", text: "No puffed-up answers fool you! 🎈" },
        "You're officially **AI-smart**! 🏅",
        "*But that night, Idly made a mistake… then another… then a really big one.* 🙈 To be continued…",
      ],
      replies: [{ label: "Go to Chapter 2 ▶", to: "level2" }, MENU],
    },
    quiz3No: {
      who: "pongal",
      say: [
        "Not quite! AI guesses, and guesses can be wrong. Always double-check with a book or a grown-up.",
        { who: "poori", text: "That's me! I puff up and sound sure, but I can be wrong. 🎈" },
        "Still, great job finishing the quiz! 🏅",
        "*But that night, Idly made a mistake… then another… then a really big one.* 🙈 To be continued…",
      ],
      replies: [{ label: "Go to Chapter 2 ▶", to: "level2" }, MENU],
    },

    /* ======================= Picking a level ======================= */
    // No progress is saved anywhere (privacy promise), so kids pick their level themselves.

    levels: {
      say: [
        "There are **12 chapters** in my story. Each one is a little spicier than the last. 🌶️",
        "Where would you like to jump in?",
      ],
      replies: [
        { label: "Ch 1 · Idly wakes up", to: "menu" },
        { label: "Chapters 2 to 6", to: "levelsA" },
        { label: "Chapters 7 to 12", to: "levelsB" },
      ],
    },
    levelsA: {
      say: ["Chapters 2 to 6: Idly learns from mistakes, gets a job, learns to see, enters an art contest, and peeks inside a brain. 🍽️"],
      replies: [
        { label: "Ch 2 · Hot and cold", to: "level2" },
        { label: "Ch 3 · Idly gets a job", to: "level3" },
        { label: "Ch 4 · Eyes and ears", to: "level4" },
        { label: "Ch 5 · The art contest", to: "level5" },
        { label: "Ch 6 · Idly's brain", to: "level6" },
        { label: "Chapters 7 to 12", to: "levelsB" },
        MENU,
      ],
    },
    levelsB: {
      say: ["Chapters 7 to 12: a data mystery, a chatty cousin, robot helpers, a big trip, a big debate, and the grand finale. 🛠️"],
      replies: [
        { label: "Ch 7 · The data mystery", to: "level7" },
        { label: "Ch 8 · The chatty cousin", to: "level8" },
        { label: "Ch 9 · Robot helpers", to: "level9" },
        { label: "Ch 10 · Out in the world", to: "level10" },
        { label: "Ch 11 · The big debate", to: "level11" },
        { label: "Ch 12 · The grand finale", to: "level12" },
        MENU,
      ],
    },

    /* ======================= Level 2: a bit harder ======================= */
    // Builds on Level 1. New words are in **bold**: weights, loss, overfitting, tokens,
    // context window, prompt, server. Level 3 is "still cooking".

    level2: {
      say: [
        "📖 **Chapter 2: Hot and cold**",
        "*Idly made a mistake. Then another. Then a really big one.* 🙈 \"How do I get better?\"",
        "Let's find out how AI improves, how chatbots read, and how to use AI like a pro. 🌶️",
      ],
      replies: [
        { label: "How AI learns from oops", to: "l2loss" },
        { label: "Memorise or understand?", to: "l2exam" },
        { label: "How chatbots read words", to: "l2tokens" },
        { label: "Ask AI better questions", to: "l2prompt1" },
        { label: "Where do my words go?", to: "l2privacy" },
        { label: "Chapter 2 quiz", to: "l2quiz1" },
        MENU,
      ],
    },

    /* ---------- L2: learning from mistakes (guess, check, nudge) ---------- */

    l2loss: {
      say: [
        "How does AI actually *get better*? It plays a giant game of **hot and cold**. 🔥🧊",
        {
          list: [
            "1️⃣ **Guess:** make a guess, like \"this is a cat\".",
            "2️⃣ **Check:** compare it with the right answer.",
            "3️⃣ **Nudge:** tweak its numbers a tiny bit, so the next guess is closer.",
            "🔁 **Repeat**, millions of times!",
          ],
        },
        "Want to try being my teacher?",
      ],
      replies: [{ label: "Play hot and cold", to: "l2hot1" }, L2MENU],
    },
    l2hot1: {
      say: [
        "I'm guessing how many idlis fit in a tiffin box. The real answer is **12**, but pretend I don't know. 🤫",
        "My first guess: **4**. Which way should I nudge?",
      ],
      replies: [
        { label: "Higher! 🔥", to: "l2hot2" },
        { label: "Lower! 🧊", to: "l2hot1Oops" },
      ],
    },
    l2hot1Oops: {
      say: ["Hmm, 4 is already less than 12. Going lower would make me *more* wrong! 🙈"],
      replies: [{ label: "Try again", to: "l2hot1" }],
    },
    l2hot2: {
      say: ["Okay, higher! My next guess: **20**. 🤔"],
      replies: [
        { label: "Higher! 🔥", to: "l2hot2Oops" },
        { label: "Lower! 🧊", to: "l2hot3" },
      ],
    },
    l2hot2Oops: {
      say: ["Hmm, 20 is already more than 12. Going higher would take me further away! 🙈"],
      replies: [{ label: "Try again", to: "l2hot2" }],
    },
    l2hot3: {
      say: ["Closer! My guess: **13**. I'm only 1 away now. How big a nudge?"],
      replies: [
        { label: "Way, way lower!", to: "l2hot3Oops" },
        { label: "A teeny bit lower", to: "l2hotWin" },
      ],
    },
    l2hot3Oops: {
      say: ["Careful! I'm only 1 away. A giant jump would zoom right past 12. Near the answer, **small nudges** work best."],
      replies: [{ label: "Try again", to: "l2hot3" }],
    },
    l2hotWin: {
      say: [
        "**12!** 🎉 Guess, check, nudge… you just trained me!",
        "Real AI does this with millions of numbers called **weights**. The score for \"how wrong was I?\" is called the **loss**.",
        "Training means nudging the weights again and again until the loss is tiny. And near the answer, small nudges work best, just like you saw.",
      ],
      replies: [{ label: "Memorise or understand?", to: "l2exam" }, L2MENU, MENU],
    },

    /* ---------- L2: memorise or understand (overfitting) ---------- */

    l2exam: {
      who: "pongal",
      say: [
        "Story time! 📚 Two students get the same practice test before a big exam.",
        {
          list: [
            "🦜 **Parrot** memorises every answer: \"Q1 is B, Q2 is C…\"",
            "🦉 **Owl** learns *why* each answer is right.",
          ],
        },
        "On exam day, all the questions are **new**. Who does better?",
      ],
      replies: [
        { label: "Parrot!", to: "l2examParrot" },
        { label: "Owl!", to: "l2examOwl" },
      ],
    },
    l2examOwl: {
      who: "pongal",
      say: ["Correct! ✅ Owl understood the pattern, so new questions are no problem. 🦉"],
      replies: [{ label: "How is AI like that?", to: "l2overfit" }],
    },
    l2examParrot: {
      who: "pongal",
      say: ["Not quite! Parrot only knows the old questions. New ones? Total panic. 🦜💦 Owl understood the pattern, so Owl wins."],
      replies: [{ label: "How is AI like that?", to: "l2overfit" }],
    },
    l2overfit: {
      say: [
        "AI can be a parrot too! When it memorises its examples instead of learning the pattern, that's called **overfitting**.",
        "That's why AI is always tested on examples it has **never seen**, like the lion in my teaching game. 🦁",
        "More examples, and more *different* examples, help an AI become an owl. 🦉",
      ],
      replies: [{ label: "How chatbots read words", to: "l2tokens" }, L2MENU, MENU],
    },

    /* ---------- L2: tokens and the context window ---------- */

    l2tokens: {
      who: "dosa",
      say: [
        "Dosa again! 🥞 In Chapter 1 I said chatbots write one word at a time. Tiny fib: they use **tokens**.",
        "A token is a chunk of text. Common words are one token. Long or rare words get chopped into pieces, a bit like this:",
        {
          list: [
            "🍰 **cake** → cake",
            "🤯 **unbelievable** → un · believ · able",
            "🦖 **dinosaurs** → din · osaurs",
          ],
        },
        "Each token becomes a **number**, because computers only do maths. Then the chatbot guesses the next token, again and again.",
      ],
      replies: [{ label: "Do chatbots remember?", to: "l2context" }, L2MENU],
    },
    l2context: {
      who: "dosa",
      say: [
        "Only a bit! A chatbot can look back at a limited number of tokens. That's its **context window**, like a short-term memory. 🧠",
        "In a very long chat, it can forget what you said at the start. And a brand-new chat usually starts with a blank memory.",
        { who: "idly", text: "So if a chatbot \"forgets\" something, it isn't being rude. It's just a full plate! 🍽️" },
      ],
      replies: [{ label: "Ask AI better questions", to: "l2prompt1" }, L2MENU, MENU],
    },

    /* ---------- L2: better prompts ---------- */

    l2prompt1: {
      say: [
        "What you type into an AI is called a **prompt**. Better prompts get better answers! Let's practise. ✍️",
        "**Round 1:** you want help with a science project on volcanoes. 🌋",
        { list: ["🅰️ \"volcano\"", "🅱️ \"Explain how volcanoes erupt, in 3 simple steps for a kid.\""] },
      ],
      replies: [
        { label: "Prompt A", to: "l2prompt1No" },
        { label: "Prompt B", to: "l2prompt1Yes" },
      ],
    },
    l2prompt1Yes: {
      say: ["Correct! ✅ B says **what** you want, **how** you want it, and **who** it's for. \"volcano\" could mean anything!"],
      replies: [{ label: "Round 2", to: "l2prompt2" }],
    },
    l2prompt1No: {
      say: ["Not quite! \"volcano\" is so short, the AI has to guess what you want. B says **what** you want, **how**, and **who** it's for."],
      replies: [{ label: "Round 2", to: "l2prompt2" }],
    },
    l2prompt2: {
      say: [
        "**Round 2:** you're stuck on a maths problem. 🧮",
        { list: ["🅰️ \"Just give me the answer.\"", "🅱️ \"Give me a hint, but let me solve it myself.\""] },
      ],
      replies: [
        { label: "Prompt A", to: "l2prompt2No" },
        { label: "Prompt B", to: "l2prompt2Yes" },
      ],
    },
    l2prompt2Yes: {
      say: ["Correct! ✅ A hint makes your brain do the workout. That's using AI to **learn**, not to copy. 💪"],
      replies: [{ label: "Prompt tips, please", to: "l2promptTips" }],
    },
    l2prompt2No: {
      say: ["Not quite! Copying the answer means your brain skips its workout. Asking for a hint keeps **you** in charge. 💪"],
      replies: [{ label: "Prompt tips, please", to: "l2promptTips" }],
    },
    l2promptTips: {
      say: [
        "My prompt recipe: 🍳",
        {
          list: [
            "🎯 **Be clear:** say exactly what you want.",
            "🧒 **Say who it's for:** \"explain it for a kid\".",
            "📋 **Ask for a shape:** \"in 3 steps\" or \"as a list\".",
            "🔒 **No secrets:** never put your name, address or school in a prompt.",
          ],
        },
        { who: "poori", text: "And even a perfect prompt can get a puffed-up wrong answer. Always double-check! 🎈" },
      ],
      replies: [{ label: "Where do my words go?", to: "l2privacy" }, L2MENU, MENU],
    },

    /* ---------- L2: where your words go ---------- */

    l2privacy: {
      who: "vada",
      say: [
        "Good question, detective! 🕵️ When you type into a real AI app, your words travel to a big computer far away, called a **server**, to get the answer. 📡",
        "Some apps **keep** what you type, and might use it to train their next AI. So a secret typed once might not stay secret.",
        "That's why rule number one is **keep secrets secret**. Use AI apps with a grown-up who has checked the settings.",
        "Psst… this site isn't a real AI. Your answers here never leave your device. 🔍",
      ],
      replies: [{ label: "Chapter 2 quiz", to: "l2quiz1" }, L2MENU, MENU],
    },

    /* ---------- L2: quiz ---------- */

    l2quiz1: {
      who: "pongal",
      say: ["Chapter 2 quiz! 🥣 Four questions, no rush.", "Question 1 of 4: an AI made a wrong guess while training. **What does it do next?**"],
      replies: [
        { label: "Gives up and cries", to: "l2quiz1No" },
        { label: "Nudges its weights", to: "l2quiz1Yes" },
      ],
    },
    l2quiz1Yes: {
      who: "pongal",
      say: ["Correct! ✅ Guess, check, nudge, repeat. That's training."],
      replies: [{ label: "Next question", to: "l2quiz2" }],
    },
    l2quiz1No: {
      who: "pongal",
      say: ["Not quite! AI has no feelings to cry with. 😄 It nudges its weights so the next guess is a little better."],
      replies: [{ label: "Next question", to: "l2quiz2" }],
    },
    l2quiz2: {
      who: "pongal",
      say: ["Question 2 of 4: **An AI that memorised its examples will be great at brand-new ones.** True or false?"],
      replies: [
        { label: "True", to: "l2quiz2No" },
        { label: "False", to: "l2quiz2Yes" },
      ],
    },
    l2quiz2Yes: {
      who: "pongal",
      say: ["Correct! ✅ Memorising is the parrot problem, called **overfitting**. 🦜 Understanding the pattern is what works on new things."],
      replies: [{ label: "Next question", to: "l2quiz3" }],
    },
    l2quiz2No: {
      who: "pongal",
      say: ["Not quite! That's the parrot problem, called **overfitting**. 🦜 Memorising doesn't help with new questions."],
      replies: [{ label: "Next question", to: "l2quiz3" }],
    },
    l2quiz3: {
      who: "pongal",
      say: ["Question 3 of 4: chatbots read text in small chunks. **What are they called?**"],
      replies: [
        { label: "Crumbs", to: "l2quiz3No" },
        { label: "Tokens", to: "l2quiz3Yes" },
      ],
    },
    l2quiz3Yes: {
      who: "pongal",
      say: ["Correct! ✅ Tokens. Each one becomes a number, and the chatbot guesses the next one.", { who: "dosa", text: "Unrolled perfectly! 🥞" }],
      replies: [{ label: "Last question", to: "l2quiz4" }],
    },
    l2quiz3No: {
      who: "pongal",
      say: ["Not quite! Crumbs are for snacks like us. 😄 Chatbots read **tokens**."],
      replies: [{ label: "Last question", to: "l2quiz4" }],
    },
    l2quiz4: {
      who: "pongal",
      say: ["Last one! An AI app asks which school you go to, *very* nicely. **Should you tell it?**"],
      replies: [
        { label: "It asked nicely…", to: "l2quiz4No" },
        { label: "Nope, that's a secret", to: "l2quiz4Yes" },
      ],
    },
    l2quiz4Yes: {
      who: "pongal",
      say: [
        "Correct! ✅ Asking nicely doesn't make it safe. Your words may be kept on a server.",
        { who: "vada", text: "Case closed! 🕵️" },
        "You finished **Chapter 2**! 🏅",
        "*Next morning, a letter slid under the door. It said: \"Dear Idly…\"* 📬 To be continued…",
      ],
      replies: [{ label: "Go to Chapter 3 ▶", to: "level3" }, L2MENU, MENU],
    },
    l2quiz4No: {
      who: "pongal",
      say: [
        "Not quite! Asking nicely doesn't make it safe. Your words may be kept on a server, so keep secrets secret.",
        { who: "vada", text: "Tell a grown-up if an app asks for personal stuff. 🕵️" },
        "Still, you finished **Chapter 2**! 🏅",
        "*Next morning, a letter slid under the door. It said: \"Dear Idly…\"* 📬 To be continued…",
      ],
      replies: [{ label: "Go to Chapter 3 ▶", to: "level3" }, L2MENU, MENU],
    },

    grownups: {
      who: "pongal",
      say: [
        "Hello, grown-up! 👋 I'm Pongal. **Amuse** is a small hobby project to help kids (about 8 to 13) understand AI.",
        "The chat is **scripted**, not a real AI, so it can't say anything unexpected. It's mixed and matched from pieces we wrote, so it changes a little each play. Nothing to type, and answers never leave the device.",
        "No accounts, ads or cookies. We only keep **counts**: visits, and how often each chapter is opened and finished, and secrets found (like \"Chapter 3\"). No names, answers or locations.",
        "Made by Ganapathy Subramanian Ramachandran. The lessons, stories and characters are **CC BY 4.0**: you're welcome to reuse them, with credit. The code is MIT, and fixes are welcome on GitHub.",
        "If it helped, you can buy us a coffee (or an idly). It keeps the lessons coming.",
        { kofi: true },
      ],
      replies: [
        { label: "Start the lessons", to: "what" },
        MENU,
      ],
    },
  };

  // Levels 3 to 12 (levels.js) are merged in, never overwriting a node. If levels.js didn't load
  // (say a cached old page right after a deploy), replies to the missing levels are dropped, so the
  // chat still works with Levels 1 and 2 instead of breaking.
  function mergeLevels(flow, levels) {
    for (const level of levels) {
      for (const [id, node] of Object.entries(level.nodes)) {
        if (flow[id]) throw new Error(`levels.js: node ${id} already exists`);
        flow[id] = node;
      }
    }
    for (const node of Object.values(flow)) node.replies = node.replies.filter((r) => flow[r.to]);
    return flow;
  }

  const loaded = typeof module !== "undefined" && module.exports ? require("./levels.js") : root.IdlyLevels;
  const LEVELS = (loaded && Array.isArray(loaded.LEVELS) && loaded.LEVELS) || [];
  mergeLevels(FLOW, LEVELS);

  // What counter.js counts: "chapter opened" (hub), "chapter finished" (either last quiz answer),
  // "puzzle solved" and "secret found". Chapter 1's hub is the letters menu. New chapters in levels.js
  // (and their "l<n>secret" scenes) are picked up here.
  const COUNT_BASE = "/study/ai";
  const CHAPTERS = [
    { n: 1, hub: "menu", ends: ["quiz3Yes", "quiz3No"], secrets: ["l1secret"] },
    { n: 2, hub: "level2", ends: ["l2quiz4Yes", "l2quiz4No"], solved: ["l2hotWin"] },
    ...LEVELS.map((l) => ({
      n: l.n,
      hub: `level${l.n}`,
      ends: [`l${l.n}q3Yes`, `l${l.n}q3No`],
      secrets: Object.keys(l.nodes).filter((id) => id === `l${l.n}secret`),
    })),
  ];

  // Mix-and-match (story.js): one of each is picked every play, and each secret shows in about half
  // of plays. Tests check every combination fits the bubbles.
  const STORY = {
    pick: {
      morning: [
        { weather: "rainy", weatherEmoji: "🌧️" },
        { weather: "sunny", weatherEmoji: "☀️" },
        { weather: "windy", weatherEmoji: "🍃" },
      ],
      sender: [{ sender: "the Mayor of Tiffin Town" }, { sender: "the Tiffin Town Library" }, { sender: "the Post Office" }],
      cousin: [{ cousin: "Chatty" }, { cousin: "Blabby" }, { cousin: "Professor Gab" }],
      trip: [
        { trip: "the seaside", tripEmoji: "🏖️" },
        { trip: "the mountains", tripEmoji: "⛰️" },
        { trip: "the big city", tripEmoji: "🏙️" },
      ],
    },
    chance: { secret1: 0.5, secret2: 0.5, secret3: 0.5 },
  };
  const COUNT_EXTRA = { l12grad: "graduated" };

  const api = { START, DEFAULT_WHO, CHARACTERS, FLOW, KOFI_URL, WIDGETS, LEVELS, mergeLevels, COUNT_BASE, CHAPTERS, COUNT_EXTRA, STORY };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.IdlyFlow = api;
})(this);
