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

  const FLOW = {
    start: {
      say: [
        "Hi! I'm **Idly** 👋",
        "I'm a soft, round rice cake with a brain made of numbers.",
        "My name stands for **I**ntelligence, **D**ata, **L**earning & **Y**ou. That's everything you need to understand AI!",
        "My tiffin friends and I will show you. Where shall we start?",
      ],
      replies: [
        { label: "What is AI?", to: "what" },
        { label: "Meet your friends!", to: "friends" },
        { label: "Let's play a game!", to: "games" },
        { label: "Show me all the lessons", to: "menu" },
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
      say: ["Pick a letter of my name. Each one is a set of lessons!"],
      replies: [
        { label: "I · Intelligence", to: "letterI" },
        { label: "D · Data", to: "letterD" },
        { label: "L · Learning", to: "letterL" },
        { label: "Y · You", to: "letterY" },
        { label: "Meet the gang", to: "friends" },
        { label: "Quiz me!", to: "quiz1" },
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
      ],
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
      ],
      replies: [MENU],
    },
    quiz3No: {
      who: "pongal",
      say: [
        "Not quite! AI guesses, and guesses can be wrong. Always double-check with a book or a grown-up.",
        { who: "poori", text: "That's me! I puff up and sound sure, but I can be wrong. 🎈" },
        "Still, great job finishing the quiz! 🏅",
      ],
      replies: [MENU],
    },

    grownups: {
      who: "pongal",
      say: [
        "Hello, grown-up! 👋 I'm Pongal. **Amuse** is a small hobby project to help kids (about 8 to 13) understand AI.",
        "The chat is **scripted**, not a real AI, so it can't say anything unexpected. There's nothing to type, and nothing your child taps leaves the device.",
        "No accounts, ads, cookies or tracking. The only thing kept is a **count of visits**, with no names, devices or locations.",
        "If it helped, you can buy us a coffee (or an idly). It keeps the lessons coming.",
        { kofi: true },
      ],
      replies: [
        { label: "Start the lessons", to: "what" },
        MENU,
      ],
    },
  };

  const api = { START, DEFAULT_WHO, CHARACTERS, FLOW, KOFI_URL, WIDGETS };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.IdlyFlow = api;
})(this);
