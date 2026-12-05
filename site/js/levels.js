// Chapters 3 to 12 of the AI lesson, "Idly's Big Brain Adventure" (node ids still say level<n>).
// Pure data, merged into IdlyFlow.FLOW by flow.js.
// Load this BEFORE flow.js in the browser. Each level is a little harder than the one before.
//
// Every level has:
//   - a hub node "level<n>" (4 lessons, the quiz, "All levels", the main menu)
//   - lesson nodes with ids "l<n><name>"
//   - questions made by ask(): "<id>" -> "<id>Yes" (right, starts "Correct!") or "<id>No",
//     and both answers continue the same way
//   - a 3-question quiz "l<n>q1".."l<n>q3" that ends by pointing to the next level
//   - words: the new words the level introduces (tests check each appears in **bold**)
(function (root) {
  "use strict";

  const MENU = { label: "Show me the menu", to: "menu" };
  const ALL = { label: "All chapters", to: "levels" };
  const LEVELS = [];

  function level(n, title, who, words, build) {
    const nodes = {};
    const hub = { label: `Chapter ${n} start`, to: `level${n}` };
    const quizStart = { label: `Chapter ${n} quiz`, to: `l${n}q1` };

    const add = (id, speaker, say, replies) => {
      if (nodes[id]) throw new Error(`duplicate node ${id}`);
      nodes[id] = { who: speaker, say, replies };
    };

    // A question with exactly one right answer. Both answers lead on to `next`.
    const ask = (id, speaker, say, right, wrong, next, rightFirst) => {
      const r = { label: right[0], to: `${id}Yes` };
      const w = { label: wrong[0], to: `${id}No` };
      add(id, speaker, say, rightFirst ? [r, w] : [w, r]);
      add(`${id}Yes`, speaker, [].concat(right[1]), next);
      add(`${id}No`, speaker, [].concat(wrong[1]), next);
    };

    // The level quiz: three questions, then on to the next level (or graduation).
    const quiz = (speaker, questions, end) => {
      questions.forEach((q, i) => {
        const id = `l${n}q${i + 1}`;
        const last = i === questions.length - 1;
        const next = last ? end.replies : [{ label: last ? "" : i === questions.length - 2 ? "Last question" : "Next question", to: `l${n}q${i + 2}` }];
        const right = [q.right[0], [].concat(q.right[1], last ? end.say : [])];
        const wrong = [q.wrong[0], [].concat(q.wrong[1], last ? end.say : [])];
        ask(id, speaker, [].concat(q.say), right, wrong, next, q.rightFirst);
      });
    };

    // End of the chapter: a cliffhanger, then on to the next one.
    const nextLevel = (cliffhanger) => ({
      say: [`You finished **Chapter ${n}**! 🏅`, cliffhanger],
      replies: [{ label: `Go to Chapter ${n + 1} ▶`, to: `level${n + 1}` }, ALL, MENU],
    });

    build({ add, ask, quiz, hub, quizStart, nextLevel });
    if (!nodes[`level${n}`]) throw new Error(`level ${n} has no hub`);
    LEVELS.push({ n, title, who, words, nodes });
  }

  /* ======================= Level 3: AI's everyday jobs ======================= */

  level(3, "Idly gets a job", "idly", ["classification", "prediction", "recommendation", "generative", "filter bubble", "labels"], ({ add, ask, quiz, hub, quizStart, nextLevel }) => {
    add("level3", "idly", [
      "📖 **Chapter 3: Idly gets a job**",
      "*A letter arrived from {sender}: \"Dear Idly, Tiffin Town needs your help!\"* 📬 Sorting post, guessing weather, picking songs… four jobs at once!",
      "AI does a few kinds of jobs, again and again. Let's meet them, and see how they choose what you watch.",
    ], [
      { label: "AI's four jobs", to: "l3jobs" },
      { label: "How do apps pick videos?", to: "l3recs" },
      { label: "What's a filter bubble?", to: "l3bubble" },
      { label: "Who teaches sorting AI?", to: "l3labels" },
      quizStart, ALL, MENU,
    ]);

    add("l3jobs", "idly", [
      "Almost everything AI does is one of four jobs:",
      { list: [
        "🗂️ **Sorting**, called **classification**: spam or not spam? Cat or dog?",
        "🔮 **Predicting** numbers, called **prediction**: tomorrow's temperature, or when the bus comes.",
        "🎁 **Recommending**, called **recommendation**: the next video or song for you.",
        "🎨 **Making new stuff**, called **generative** AI: stories, pictures and music.",
      ] },
      "Quick check! 👇",
    ], [{ label: "Test me", to: "l3jobQ" }, hub]);
    ask("l3jobQ", "idly",
      ["A weather app says it'll be **28°C** tomorrow. Which job is that?"],
      ["Predicting", "Correct! ✅ Guessing a number about the future is prediction."],
      ["Sorting", "Not quite! Sorting puts things in groups. Guessing a number like 28°C is **predicting**."],
      [{ label: "How do apps pick videos?", to: "l3recs" }, hub]);

    add("l3recs", "dosa", [
      "Recommendation AI watches what you click, finish and skip. 👀",
      "Then it finds people with similar taste, and shows you what *they* liked next.",
      "It's like a friend saying \"you liked dosa, so you'll love uttapam!\" 🥞 Handy… but the app's main goal is usually to **keep you watching**.",
    ], [{ label: "What's a filter bubble?", to: "l3bubble" }, hub]);

    add("l3bubble", "vada", [
      "If an app only shows you more of what you already like, you can end up in a **filter bubble**. 🫧 New ideas and other points of view stop getting in.",
      { list: [
        "🔀 Look for something new on purpose.",
        "⏰ You decide when to stop, not the app.",
        "🤔 Ask: why is it showing me this?",
      ] },
    ], [{ label: "Detective question!", to: "l3bubbleQ" }, hub]);
    ask("l3bubbleQ", "vada",
      ["You watched 3 slime videos. Now the app shows you 20 more slime videos. **Why?**"],
      ["It guessed I'd keep watching", "Correct! ✅ It's counting clicks and guessing what keeps you there. Not picking what's best."],
      ["Slime is the best thing ever", "Not quite! Slime IS fun 😄 but the app just guessed you'd keep watching. It counts clicks, it doesn't pick what's best."],
      [{ label: "Who teaches sorting AI?", to: "l3labels" }, hub]);

    add("l3labels", "pongal", [
      "Who teaches sorting AI? **People!** Someone has to tag thousands of examples: \"cat\", \"not a cat\", \"spam\". Those tags are called **labels**.",
      "When you press \"not spam\", or pick all the traffic lights in a puzzle, you might be making labels too! 🚦",
      "And if the labels are wrong, the AI learns wrong things.",
    ], [quizStart, hub, MENU]);

    quiz("pongal", [
      { say: ["Chapter 3 quiz! 🥣 Question 1 of 3: an app decides if an email is **spam or not spam**. Which job is that?"],
        right: ["Sorting", "Correct! ✅ Putting things into groups is sorting, also called classification."],
        wrong: ["Making new stuff", "Not quite! It isn't making anything new. Putting emails into groups is **sorting**."], rightFirst: false },
      { say: ["Question 2 of 3: only ever seeing what you already like is called a…"],
        right: ["Filter bubble", "Correct! ✅ Pop it by trying something new on purpose. 🫧"],
        wrong: ["Snack bubble", "Not quite! (Though a snack bubble sounds lovely. 😋) It's a **filter bubble**."], rightFirst: true },
      { say: ["Last one! **Recommendation AI always picks what's best for you.** True or false?"],
        right: ["False", "Correct! ✅ It often picks what keeps you watching."],
        wrong: ["True", "Not quite! It often picks what keeps you **watching**, not what's best for you."], rightFirst: false },
    ], nextLevel("*That night, Idly wondered: \"How do AIs see pictures and hear voices?\"* 👀 To be continued…"));
  });

  /* ======================= Level 4: how AI sees and hears ======================= */

  level(4, "Eyes and ears", "idly", ["computer vision", "edges", "sound wave", "speech recognition", "wake word", "face detection", "face recognition", "consent"], ({ add, ask, quiz, hub, quizStart, nextLevel }) => {
    add("level4", "idly", [
      "📖 **Chapter 4: Eyes and ears**",
      "*Pongal gave Idly a pair of tiny glasses and a seashell to listen with.* 👓🐚 \"Time to learn how AI sees and hears!\"",
      "You know pictures are just numbers to me. Now let's see how I find a cat in all those numbers, and how voice assistants hear you.",
    ], [
      { label: "From pixels to cats", to: "l4edges" },
      { label: "How do speakers hear me?", to: "l4hear" },
      { label: "Are speakers listening?", to: "l4wake" },
      { label: "Faces and fairness", to: "l4faces" },
      quizStart, ALL, MENU,
    ]);

    add("l4edges", "idly", [
      "Teaching computers to see is called **computer vision**. I look in steps:",
      { list: [
        "1️⃣ Find **edges**: places where light pixels meet dark ones.",
        "2️⃣ Join edges into shapes: circles, triangles, lines.",
        "3️⃣ Join shapes into parts: ears, eyes, whiskers.",
        "4️⃣ Parts together: cat! 🐱",
      ] },
    ], [{ label: "Let me try", to: "l4edgeQ" }, hub]);
    ask("l4edgeQ", "idly",
      ["Two pointy triangles on top of a round shape, plus whiskers. **What would I guess?**"],
      ["A cat!", "Correct! ✅ Triangle ears + round face + whiskers. The clues add up to cat!"],
      ["A pizza slice", "Not quite! Pizza slices are triangles too 🍕 but whiskers and a round face point to a **cat**. Clues add up!"],
      [{ label: "How do speakers hear me?", to: "l4hear" }, hub]);

    add("l4hear", "dosa", [
      "Your voice is a wobbly wave in the air, a **sound wave**. 〰️ A microphone turns it into thousands of numbers every second.",
      "**Speech recognition** AI chops the sound into tiny slices, guesses the sounds, then the words. A bit like me guessing tokens! 🥞",
      "That's why it mishears in noisy rooms, or with names it has never heard.",
    ], [{ label: "Are speakers listening?", to: "l4wake" }, hub]);

    add("l4wake", "vada", [
      "Smart speakers wait for a **wake word**, like \"Hey…\". Usually only after that do they send what you say to a server. 📡",
      "But sometimes they wake up by mistake! So don't share secrets near them, and ask a grown-up to check the settings. 🕵️",
    ], [{ label: "Faces and fairness", to: "l4faces" }, hub]);

    add("l4faces", "vada", [
      "Finding *that there is* a face in a photo is **face detection**. Working out *whose* face it is: **face recognition**.",
      "Face recognition can unlock phones, but it can also track people. And it has made more mistakes with some skin tones. Remember bias?",
      "Big rule: never upload photos of other people without asking them first. That's called **consent**. 💛",
    ], [quizStart, hub, MENU]);

    quiz("pongal", [
      { say: ["Chapter 4 quiz! 🥣 Question 1 of 3: the first thing vision AI looks for is…"],
        right: ["Edges", "Correct! ✅ Edges, then shapes, then parts, then the whole thing."],
        wrong: ["Feelings", "Not quite! AI has no feelings to look for. 😄 It starts with **edges**."], rightFirst: false },
      { say: ["Question 2 of 3: speech recognition turns your voice into…"],
        right: ["Numbers", "Correct! ✅ Sound waves become numbers, then sounds, then words."],
        wrong: ["Magic dust", "Not quite! ✨ No magic, just **numbers**: thousands of them every second."], rightFirst: true },
      { say: ["Last one! **It's fine to upload a photo of your friend to an AI app without asking.** True or false?"],
        right: ["False", "Correct! ✅ Always ask first. That's consent."],
        wrong: ["True", "Not quite! Always ask first. That's called **consent**."], rightFirst: false },
    ], nextLevel("*The next day, a big poster went up in Tiffin Town…* 🎨 To be continued…"));
  });

  /* ======================= Level 5: AI that makes things ======================= */

  level(5, "The art contest", "poori", ["noise", "diffusion", "style", "deepfake"], ({ add, ask, quiz, hub, quizStart, nextLevel }) => {
    add("level5", "poori", [
      "📖 **Chapter 5: The art contest**",
      "*A poster went up in Tiffin Town: GRAND ART CONTEST, AI WELCOME!* 🎨 Everyone grabbed a brush.",
      "*Puff!* I get SO excited about this one. Pictures, music, stories… let's see how AI creates, and when it shouldn't. 🎈",
    ], [
      { label: "How does AI draw?", to: "l5noise" },
      { label: "AI music and stories", to: "l5music" },
      { label: "Is it fair to artists?", to: "l5artists" },
      { label: "What's a deepfake?", to: "l5deepfake" },
      quizStart, ALL, MENU,
    ]);

    add("l5noise", "idly", [
      "Many picture AIs start with pure **noise**: random speckles, like TV static. 📺",
      "Then, step by step, they clean the noise away, nudging speckles toward what the prompt describes. \"A dosa surfing a wave\" slowly appears! 🏄",
      "This is called **diffusion**. The AI learned how by studying millions of pictures with captions.",
    ], [{ label: "AI music and stories", to: "l5music" }, hub]);

    add("l5music", "dosa", [
      "Music AI and story AI work like me: they predict what comes next. The next note, the next beat, the next token. 🎵",
      "They learned from lots of songs and books made by real people. Which leads to a tricky question…",
    ], [{ label: "Is it fair to artists?", to: "l5artists" }, hub]);

    add("l5artists", "pongal", [
      "AI learned to draw from millions of pictures made by real artists, often without asking them.",
      "Some artists are upset, and that's fair: their **style** took years to learn. People are still arguing about the rules. 🤔",
    ], [{ label: "What would you do?", to: "l5creditQ" }, hub]);
    ask("l5creditQ", "pongal",
      ["You made a cool poster for school with AI's help. **What should you do?**"],
      ["Say AI helped make it", "Correct! ✅ Being honest about AI help is the fair thing. Teachers like it too."],
      ["Say I drew it all myself", "Not quite! That wouldn't be honest. Just say AI helped. Honesty first! 💛"],
      [{ label: "What's a deepfake?", to: "l5deepfake" }, hub]);

    add("l5deepfake", "vada", [
      "A **deepfake** is a fake video, picture or voice made by AI to look and sound like a real person. 🎭",
      "Some are silly, but some trick people or hurt them. My rule: **never** make fake pictures or voices of real people.",
      "Shocking video of someone famous? Ask: who posted it? Do trusted news sites say so too? 🔍",
    ], [quizStart, hub, MENU]);

    quiz("pongal", [
      { say: ["Chapter 5 quiz! 🥣 Question 1 of 3: many picture AIs start from…"],
        right: ["Random noise", "Correct! ✅ Then they clean the noise away, step by step. That's diffusion."],
        wrong: ["A photo of a cat", "Not quite! They start from **random noise**, like TV static, and clean it up step by step."], rightFirst: false },
      { say: ["Question 2 of 3: a fake video made by AI to look like a real person is a…"],
        right: ["Deepfake", "Correct! ✅ And we never make them about real people."],
        wrong: ["Pancake", "Not quite! 🥞 Pancakes are Dosa's cousins. It's a **deepfake**."], rightFirst: true },
      { say: ["Last one! **If AI helped with your homework picture, it's fine to keep that secret.** True or false?"],
        right: ["False", "Correct! ✅ Say when AI helped. Honesty first."],
        wrong: ["True", "Not quite! Always say when AI helped. **Honesty** first."], rightFirst: false },
    ], nextLevel("*After the contest, Idly lay awake: \"What's actually going on inside my head?\"* 🧠 To be continued…"));
  });

  /* ======================= Level 6: brains made of numbers ======================= */

  level(6, "Idly's brain", "idly", ["neural network", "neuron", "layers", "deep learning", "billions"], ({ add, ask, quiz, hub, quizStart, nextLevel }) => {
    add("level6", "idly", [
      "📖 **Chapter 6: Idly's brain**",
      "*Idly closed both eyes and peeked inside: millions of tiny lights, flickering yes and no.* ✨",
      "Real AI doesn't just count clues like my teaching game. It uses a **neural network**. Let's build a tiny piece of one!",
    ], [
      { label: "Meet a neuron", to: "l6neuron" },
      { label: "Stacking up layers", to: "l6layers" },
      { label: "Who sets the weights?", to: "l6training" },
      { label: "Is it like my brain?", to: "l6brain" },
      quizStart, ALL, MENU,
    ]);

    add("l6neuron", "idly", [
      "A computer **neuron** is a tiny decider. It takes in clues, multiplies each by a weight (how much it matters), adds them up, and says YES if the total is big enough.",
      "**Should Idly go to the park?** 🌳",
      { list: [
        "☀️ Sunny: +2",
        "🌧️ Raining: −3",
        "👫 Friends are going: +2",
        "📚 Homework not done: −2",
        "✅ Go if the total is **more than 0**!",
      ] },
    ], [{ label: "Let me be the neuron", to: "l6parkQ" }, hub]);
    ask("l6parkQ", "idly",
      ["It's sunny ☀️ (+2), friends are going 👫 (+2), but homework isn't done 📚 (−2). **Park or no park?**"],
      ["Park! (total is 2)", "Correct! ✅ 2 + 2 − 2 = 2, more than 0. Park! (Homework after. 😉)"],
      ["No park (total is 0)", "Not quite! 2 + 2 − 2 = **2**, which is more than 0. So: park! 🌳 (Homework after. 😉)"],
      [{ label: "Stacking up layers", to: "l6layers" }, hub]);

    add("l6layers", "idly", [
      "One neuron is simple. Now connect thousands of them in **layers**. The first layer spots edges, the next spots shapes, the next spots ears and eyes…",
      "Lots of layers = **deep learning**. \"Deep\" just means many layers, not deep thoughts! 😄",
    ], [{ label: "Who sets the weights?", to: "l6training" }, hub]);

    add("l6training", "pongal", [
      "Nobody types the weights in! Training sets them: guess, check, nudge. Remember hot and cold in Chapter 2? 🔥🧊",
      "Big AIs have **billions** of weights. Not even their makers can say exactly what each one does. That's why AI can surprise everyone.",
    ], [{ label: "Is it like my brain?", to: "l6brain" }, hub]);

    add("l6brain", "poori", [
      "*Puff!* Neural networks were *inspired* by brains, but they're much simpler. 🎈",
      "Your brain has about 86 billion real neurons, runs on about as much power as a dim light bulb, and can learn from just one or two examples.",
      "AI often needs thousands of examples to learn what you learn from one. You're pretty amazing! ✨",
    ], [quizStart, hub, MENU, { label: "✨ Follow the bright light?", to: "l6secret", when: "secret2" }]);

    // Secret 2 of 3 (only in some plays).
    add("l6secret", "idly", [
      "*Deep inside Idly's brain, one light glowed brighter than all the rest…* ✨",
      "It was my very first memory: the day *you* taught me what a cat is. 🐱 That's where all my learning began!",
      "🔍 *Secret 2 of 3 found!*",
    ], [{ label: "Back to the story ▶", to: "level6" }, MENU]);

    quiz("pongal", [
      { say: ["Chapter 6 quiz! 🥣 Question 1 of 3: a computer neuron says YES when…"],
        right: ["Its total is big enough", "Correct! ✅ Clues × weights, add them up, check the total."],
        wrong: ["It feels like it", "Not quite! Neurons don't have moods. 😄 It says YES when its **total** is big enough."], rightFirst: false },
      { say: ["Question 2 of 3: \"deep\" learning means…"],
        right: ["Lots of layers", "Correct! ✅ Deep = many layers of neurons."],
        wrong: ["Very serious thoughts", "Not quite! 🤔 Deep just means lots of **layers**."], rightFirst: true },
      { say: ["Last one! **Engineers type in all the weights by hand.** True or false?"],
        right: ["False", "Correct! ✅ Training sets them, with billions of tiny nudges."],
        wrong: ["True", "Not quite! There are **billions**. Training sets them with tiny nudges."], rightFirst: false },
    ], nextLevel("*Next morning, Vada burst in: \"Idly! Something strange is going on with the data!\"* 🔍 To be continued…"));
  });

  /* ======================= Level 7: data detectives ======================= */

  level(7, "The data mystery", "vada", ["dataset", "garbage in, garbage out", "correlated", "cause", "sample"], ({ add, ask, quiz, hub, quizStart, nextLevel }) => {
    add("level7", "vada", [
      "📖 **Chapter 7: The data mystery**",
      "*Vada pinned clues to the wall with string, like a real detective.* 🧵 \"Something fishy is hiding in the data…\"",
      "AI is only as good as its data. Let's investigate where data comes from, and the traps hiding inside it. 🔍",
    ], [
      { label: "Where does data come from?", to: "l7dataset" },
      { label: "Garbage in, garbage out", to: "l7garbage" },
      { label: "The ice cream mystery", to: "l7icecream" },
      { label: "Asking the right people", to: "l7sample" },
      quizStart, ALL, MENU,
    ]);

    add("l7dataset", "idly", [
      "A big pile of examples collected for training is called a **dataset**. Some have millions of photos, sentences or sounds. 📚",
      "Data comes from the internet, sensors, apps, or people paid to label it. A great question to always ask: **whose** data is it, and did they agree? 🤔",
    ], [{ label: "Garbage in, garbage out", to: "l7garbage" }, hub]);

    add("l7garbage", "poori", [
      "Here's a puffy rule: **garbage in, garbage out**! 🗑️ Bad data makes a bad AI. Watch out for:",
      { list: [
        "🙈 **Missing data:** never saw rainy days? It can't handle rain.",
        "🏷️ **Wrong labels:** dogs tagged as cats.",
        "📅 **Old data:** last year's trends aren't this year's.",
        "📍 **Lopsided data:** only one country, language or kind of person.",
      ] },
    ], [{ label: "The ice cream mystery", to: "l7icecream" }, hub]);

    add("l7icecream", "pongal", [
      "A mystery! 🍦 On days when more ice cream is sold, more people get sunburnt.",
      "Hmm. Does ice cream *cause* sunburn?",
    ], [{ label: "Solve it", to: "l7iceQ" }, hub]);
    ask("l7iceQ", "pongal",
      ["What's really going on? 🔍"],
      ["Sunny days cause both", "Correct! ✅ Sunshine makes both go up. Things that move together are **correlated**, but one doesn't always **cause** the other."],
      ["Ice cream burns you!", "Not quite! 😄 Sunny days cause both. Things that move together are **correlated**, but that doesn't mean one **causes** the other."],
      [{ label: "Why does that matter?", to: "l7cause" }, hub]);
    add("l7cause", "idly", [
      "AI finds things that move together, but it can't tell *why*. One AI learned to spot wolves… by looking for snow in the background! 🐺❄️",
      "So a good data detective always asks: what clue is the AI *really* using?",
    ], [{ label: "Asking the right people", to: "l7sample" }, hub]);

    add("l7sample", "vada", [
      "To learn about everyone, you need a **sample** (the group you collect from) that looks like everyone. 🌍",
    ], [{ label: "Detective question!", to: "l7sampleQ" }, hub]);
    ask("l7sampleQ", "vada",
      ["You want to find out kids' favourite food around the world. **Who should you ask?**"],
      ["Kids from lots of places", "Correct! ✅ A mix of kids gives a fair answer."],
      ["Only my best friends", "Not quite! Your friends might all love the same snack. Ask kids from lots of places for a fair sample."],
      [quizStart, hub, MENU]);

    quiz("pongal", [
      { say: ["Chapter 7 quiz! 🥣 Question 1 of 3: \"garbage in, garbage out\" means…"],
        right: ["Bad data makes bad AI", "Correct! ✅ Clean, fair, up-to-date data matters."],
        wrong: ["AI eats rubbish", "Not quite! 🗑️ It means bad **data** makes a bad AI."], rightFirst: false },
      { say: ["Question 2 of 3: ice cream sales and sunburns go up together. That means they're…"],
        right: ["Correlated", "Correct! ✅ They move together, but neither causes the other."],
        wrong: ["Best friends", "Not quite! 😄 They're **correlated**: they move together, because of sunny days."], rightFirst: true },
      { say: ["Last one! **Asking only your best friends gives a fair sample of all kids.** True or false?"],
        right: ["False", "Correct! ✅ A fair sample needs lots of different kids."],
        wrong: ["True", "Not quite! A fair **sample** needs lots of different kids."], rightFirst: false },
    ], nextLevel("*Case closed! Then Dosa's phone buzzed: \"Hi cousin! It's {cousin}. Guess what? I'm a chatbot now!\"* 📱 To be continued…"));
  });

  /* ======================= Level 8: inside a chatbot ======================= */

  level(8, "The chatty cousin", "dosa", ["pretraining", "fine-tuning", "feedback", "temperature", "hallucination", "guardrails"], ({ add, ask, quiz, hub, quizStart, nextLevel }) => {
    add("level8", "dosa", [
      "📖 **Chapter 8: The chatty cousin**",
      "*Dosa's little cousin bot, {cousin}, had grown up into a big, chatty chatbot!* 📱 \"How did that happen?\" Dosa wondered.",
      "You know chatbots guess tokens. But how does a token-guesser become a helpful assistant? Let's unroll it!",
    ], [
      { label: "Step 1: read everything", to: "l8pre" },
      { label: "Step 2: learn manners", to: "l8tune" },
      { label: "The creativity dial", to: "l8temp" },
      { label: "Why chatbots make stuff up", to: "l8halluc" },
      quizStart, ALL, MENU,
    ]);

    add("l8pre", "dosa", [
      "Step 1 is **pretraining**: the AI reads a giant pile of text from books and websites, guessing the next token over and over, for weeks, on thousands of computers. 🖥️",
      "After that it's great at continuing text… but not at being helpful. Ask it a question and it might just write more questions! 🙃",
    ], [{ label: "Step 2: learn manners", to: "l8tune" }, hub]);

    add("l8tune", "pongal", [
      "Step 2 is **fine-tuning**: it practises on examples of good conversations written by people. 📝",
      "Then people rate its answers 👍 or 👎, and it gets nudged toward the answers people liked. This **feedback** makes it more helpful and polite.",
    ], [{ label: "The creativity dial", to: "l8temp" }, hub]);

    add("l8temp", "dosa", [
      "Chatbots have a creativity dial called **temperature**. 🌡️",
      { list: [
        "🧊 **Low:** picks the most likely tokens. Safe, a bit boring.",
        "🔥 **High:** sometimes picks less likely tokens. Creative, but can get silly.",
      ] },
    ], [{ label: "Try the dial", to: "l8tempQ" }, hub]);
    ask("l8tempQ", "dosa",
      ["You want a wild, funny story about a flying idly. 🛸 **Which setting?**"],
      ["High temperature 🔥", "Correct! ✅ More surprising tokens = a wilder story."],
      ["Low temperature 🧊", "Not quite! Low gives the safe, most likely words. For a wild story, turn it **up**. 🔥"],
      [{ label: "Why chatbots make stuff up", to: "l8halluc" }, hub]);

    add("l8halluc", "poori", [
      "When a chatbot confidently makes something up, it's called a **hallucination**. 🎈 Like inventing a book that doesn't exist!",
      "It happens because it predicts what *sounds* right, not what *is* right.",
      "Makers add **guardrails**: rules that block harmful answers and help it say \"I'm not sure\". They're not perfect, so you still double-check.",
    ], [quizStart, hub, MENU]);

    quiz("pongal", [
      { say: ["Chapter 8 quiz! 🥣 Question 1 of 3: reading a giant pile of text to practise guessing tokens is called…"],
        right: ["Pretraining", "Correct! ✅ Then fine-tuning and feedback make it helpful."],
        wrong: ["Pre-snacking", "Not quite! 😋 It's **pretraining**."], rightFirst: false },
      { say: ["Question 2 of 3: for a creative story, the temperature should go…"],
        right: ["Up 🔥", "Correct! ✅ Higher temperature, more surprising words."],
        wrong: ["Down 🧊", "Not quite! Down is safe and plain. For creativity, turn it **up**."], rightFirst: true },
      { say: ["Last one! A chatbot invents a fact that isn't true. That's a…"],
        right: ["Hallucination", "Correct! ✅ So always double-check."],
        wrong: ["Celebration", "Not quite! 🎉 It's a **hallucination**. Always double-check."], rightFirst: false },
    ], nextLevel("*Just then, something went beep-beep-beep outside. A robot was coming down the street…* 🤖 To be continued…"));
  });

  /* ======================= Level 9: AI that does things ======================= */

  level(9, "Robot helpers", "idly", ["agent", "tools", "human in the loop", "sensors", "lidar"], ({ add, ask, quiz, hub, quizStart, nextLevel }) => {
    add("level9", "idly", [
      "📖 **Chapter 9: Robot helpers**",
      "*A delivery robot rolled into Tiffin Town, carrying 100 mangoes nobody had ordered.* 🥭🤖",
      "So far AI has talked and drawn. Now let's meet AI that takes actions: using tools, driving cars and moving robots.",
    ], [
      { label: "What's an AI agent?", to: "l9agent" },
      { label: "Who checks the agent?", to: "l9loop" },
      { label: "Self-driving cars", to: "l9cars" },
      { label: "Robots", to: "l9robots" },
      quizStart, ALL, MENU,
    ]);

    add("l9agent", "idly", [
      "An AI **agent** is an AI that takes steps on its own to reach a goal: search, click, write, check. 🧭",
      "Ask it to \"plan a picnic\" and it might check the weather, make a shopping list and pick a park. 🧺",
      "It does this with **tools**: a calculator, a search engine, a map. Chatbots are wobbly at big sums, so a calculator tool helps!",
    ], [{ label: "Who checks the agent?", to: "l9loop" }, hub]);

    add("l9loop", "vada", [
      "Agents make mistakes too, and actions are harder to undo than words. Oops, it ordered 100 mangoes! 🥭🥭🥭",
      "So important actions need a person to check first. That's called a **human in the loop**. 🔁",
    ], [{ label: "Detective question!", to: "l9loopQ" }, hub]);
    ask("l9loopQ", "vada",
      ["An AI agent wants to send a message to your whole class. **What should happen first?**"],
      ["A grown-up checks it", "Correct! ✅ A human in the loop catches mistakes before they go out."],
      ["Just send it!", "Not quite! Messages can't be unsent. A grown-up should check first: a **human in the loop**."],
      [{ label: "Self-driving cars", to: "l9cars" }, hub]);

    add("l9cars", "dosa", [
      "Self-driving cars sense the world with cameras, radar and **lidar** (lasers that measure distance). These are its **sensors**. 🚗",
      "AI combines them to spot people, bikes and traffic lights, guesses what they'll do next, and decides: speed up, slow down or stop.",
      "Rain, snow and surprises are still hard. That's why they're tested for millions of kilometres.",
    ], [{ label: "Robots", to: "l9robots" }, hub]);

    add("l9robots", "pongal", [
      "Robots are AI with a body. They're great at repeating jobs in factories and warehouses. 🏭",
      "But things you find easy, like folding laundry or tying shoelaces, are super hard for robots! Your hands are amazing. 👐",
    ], [quizStart, hub, MENU]);

    quiz("pongal", [
      { say: ["Chapter 9 quiz! 🥣 Question 1 of 3: an AI that takes steps on its own to reach a goal is an…"],
        right: ["Agent", "Correct! ✅ And it uses tools to get things done."],
        wrong: ["Alien", "Not quite! 👽 It's an **agent**."], rightFirst: false },
      { say: ["Question 2 of 3: a person checking an AI's important actions is called a…"],
        right: ["Human in the loop", "Correct! ✅ Especially for things you can't undo."],
        wrong: ["Human in the soup", "Not quite! 🍲 It's a human in the **loop**."], rightFirst: true },
      { say: ["Last one! **Robots find folding laundry super easy.** True or false?"],
        right: ["False", "Correct! ✅ Floppy, crumpled things are very hard for robots."],
        wrong: ["True", "Not quite! Floppy, crumpled things are very **hard** for robots."], rightFirst: false },
    ], nextLevel("*Idly looked out at the big wide world: \"What does AI do out there?\"* 🌍 To be continued…"));
  });

  /* ======================= Level 10: AI and our world ======================= */

  level(10, "Out in the world", "pongal", ["accessibility", "data centres", "energy", "laws"], ({ add, ask, quiz, hub, quizStart, nextLevel }) => {
    add("level10", "pongal", [
      "📖 **Chapter 10: Out in the world**",
      "*Pongal packed a tiffin and took Idly on a trip to {trip}, far beyond Tiffin Town.* {tripEmoji}",
      "AI isn't only on screens. It helps people, changes jobs and uses energy. Let's take a look.",
    ], [
      { label: "How AI helps people", to: "l10help" },
      { label: "Does AI use energy?", to: "l10energy" },
      { label: "Will AI take our jobs?", to: "l10jobs" },
      { label: "Who makes AI rules?", to: "l10laws" },
      quizStart, ALL, MENU,
    ]);

    add("l10help", "idly", [
      "AI can be a wonderful helper:",
      { list: [
        "🦯 Describing photos aloud for people who are blind.",
        "🧏 Turning speech into captions for people who are deaf.",
        "🩺 Helping doctors spot problems in scans.",
        "🌦️ Helping scientists predict storms and watch forests.",
      ] },
      "Making technology work for everyone is called **accessibility**. 💛",
    ], [{ label: "Does AI use energy?", to: "l10energy" }, hub]);

    add("l10energy", "vada", [
      "AI runs in giant buildings full of computers called **data centres**. 🏭⚡",
      "Training and running big AIs uses lots of **energy**, and often water to keep the computers cool. 💧",
      "So it's worth asking: do I need AI for this, or will my own brain do? 🧠 (Yours runs on idly!)",
    ], [{ label: "Will AI take our jobs?", to: "l10jobs" }, hub]);

    add("l10jobs", "pongal", [
      "Will AI take everyone's jobs? Not exactly. It's changing lots of jobs, doing boring bits faster so people can focus on the rest.",
      "Some jobs will shrink, and new ones will appear, like people who train, test and check AI. 🧑‍🔬",
    ], [{ label: "What matters most?", to: "l10jobsQ" }, hub]);
    ask("l10jobsQ", "pongal",
      ["Which will matter **more** as AI grows?"],
      ["Being curious", "Correct! ✅ Curiosity, kindness, creativity and asking good questions are super-powers. 🦸"],
      ["Never learning new things", "Not quite! Things keep changing, so learning new things matters more than ever. **Curiosity** is a super-power! 🦸"],
      [{ label: "Who makes AI rules?", to: "l10laws" }, hub]);

    add("l10laws", "vada", [
      "Countries are writing **laws** for AI: rules about safety, privacy, and saying when something was made by AI. ⚖️",
      "Companies, scientists and everyday people (yes, kids too!) all get a say in what's fair. 🗳️",
    ], [quizStart, hub, MENU]);

    quiz("pongal", [
      { say: ["Chapter 10 quiz! 🥣 Question 1 of 3: making technology work for everyone is called…"],
        right: ["Accessibility", "Correct! ✅ Like captions and read-aloud photos."],
        wrong: ["Snackability", "Not quite! 😋 It's **accessibility**."], rightFirst: false },
      { say: ["Question 2 of 3: big AIs run in buildings called…"],
        right: ["Data centres", "Correct! ✅ And they use lots of energy and water."],
        wrong: ["Idly factories", "Not quite! (I wish. 🥣) They're **data centres**."], rightFirst: true },
      { say: ["Last one! **Using AI costs no energy at all.** True or false?"],
        right: ["False", "Correct! ✅ It uses lots of energy, so use it wisely."],
        wrong: ["True", "Not quite! It uses lots of **energy**, so use it wisely."], rightFirst: false },
    ], nextLevel("*Back home, the gang was arguing so loudly that the plates rattled.* 🍽️ To be continued…"));
  });

  /* ======================= Level 11: tricky questions ======================= */

  level(11, "The big debate", "pongal", ["responsible", "explainable", "transparency", "privacy", "both sides"], ({ add, ask, quiz, hub, quizStart, nextLevel }) => {
    add("level11", "pongal", [
      "📖 **Chapter 11: The big debate**",
      "*\"A robot vacuum ate my homework!\" shouted Poori. And so began the biggest debate Tiffin Town had ever seen.*",
      "Some questions about AI have no single right answer. Grown-ups argue about them too! Let's think them through together.",
    ], [
      { label: "Who's to blame?", to: "l11blame" },
      { label: "Can AI explain itself?", to: "l11explain" },
      { label: "Your turn to think", to: "l11think" },
      { label: "Should AI choose for us?", to: "l11fair" },
      quizStart, ALL, MENU,
    ]);

    add("l11blame", "pongal", [
      "A robot vacuum eats your homework. 📄🤖 Who's to blame?",
      { list: ["🏭 The company that built it?", "🧑 The person who switched it on?", "🤖 The robot itself?"] },
      "Most people say a machine can't be blamed. The people who build and use AI are **responsible** for what it does.",
    ], [{ label: "Can AI explain itself?", to: "l11explain" }, hub]);

    add("l11explain", "idly", [
      "If an AI says no to something important, people deserve to know **why**.",
      "But with billions of weights, even makers can't always tell. Scientists work on **explainable** AI. Being open about how AI is used is called **transparency**. 🔍",
    ], [{ label: "Your turn to think", to: "l11think" }, hub]);

    add("l11think", "idly", [
      "Your turn to think! 💭 Should a school use AI cameras to check who's paying attention in class?",
    ], [
      { label: "Yes, sounds helpful", to: "l11thinkA" },
      { label: "No, sounds creepy", to: "l11thinkB" },
    ]);
    add("l11thinkA", "idly", [
      "Interesting! It might help teachers notice who's stuck. But what about **privacy**? And what if the camera gets it wrong?",
    ], [{ label: "So what's the answer?", to: "l11thinkEnd" }]);
    add("l11thinkB", "idly", [
      "Interesting! It could feel creepy, and cameras can be wrong. But could it help a teacher spot someone who needs help?",
    ], [{ label: "So what's the answer?", to: "l11thinkEnd" }]);
    add("l11thinkEnd", "pongal", [
      "Here's the secret: there isn't one right answer! 🎉",
      "Good thinkers look at **both sides**, ask who could be helped or hurt, and listen to everyone. You just did that. 🥣",
    ], [{ label: "Should AI choose for us?", to: "l11fair" }, hub]);

    add("l11fair", "vada", [
      "Should an AI pick the class captain? 🏅",
      "AI is fast and never tired, but it copies patterns from the past, including unfair ones.",
      "For big decisions about people, most experts say a human should decide. AI can help, but not be the boss. 🕵️",
    ], [quizStart, hub, MENU]);

    quiz("pongal", [
      { say: ["Chapter 11 quiz! 🥣 Question 1 of 3: who is responsible for what an AI does?"],
        right: ["Its makers and users", "Correct! ✅ Machines can't be blamed. People are responsible."],
        wrong: ["Nobody, it's a robot", "Not quite! The people who build and use AI are **responsible**."], rightFirst: false },
      { say: ["Question 2 of 3: being open about how AI is used is called…"],
        right: ["Transparency", "Correct! ✅ No secret robots."],
        wrong: ["Invisibility", "Not quite! 🫥 It's **transparency**."], rightFirst: true },
      { say: ["Last one! **Every tricky question about AI has one right answer.** True or false?"],
        right: ["False", "Correct! ✅ Look at both sides and listen to everyone."],
        wrong: ["True", "Not quite! Many don't. Look at **both sides** and listen to everyone."], rightFirst: false },
    ], nextLevel("*Idly smiled. \"I think I'm ready to build something of my own.\"* 🛠️ To be continued… in the final chapter!"));
  });

  /* ======================= Level 12: be an AI builder ======================= */

  level(12, "The grand finale", "idly", ["Pick a problem", "Test", "accuracy", "AI Master Chef"], ({ add, ask, quiz, hub, quizStart }) => {
    add("level12", "idly", [
      "📖 **Chapter 12: The grand finale**",
      "*The last chapter! Idly rolled up both sleeves (rice cakes have sleeves, sort of).* 🛠️",
      "Let's put everything together and plan a real AI project, step by step, like a pro.",
    ], [
      { label: "The builder's recipe", to: "l12steps" },
      { label: "Is 99% good enough?", to: "l12accuracy" },
      { label: "Let's design one!", to: "l12project" },
      { label: "How can I start?", to: "l12you" },
      quizStart, ALL, MENU,
    ]);

    add("l12steps", "idly", [
      "The builder's recipe: 🍳",
      { list: [
        "1️⃣ **Pick a problem** worth solving.",
        "2️⃣ **Collect data**, fairly and with permission.",
        "3️⃣ **Label** it carefully.",
        "4️⃣ **Train** the model.",
        "5️⃣ **Test** it on examples it has never seen.",
        "6️⃣ **Launch** it, then keep checking it still works.",
      ] },
    ], [{ label: "Quick check", to: "l12stepQ" }, hub]);
    ask("l12stepQ", "idly",
      ["Which step checks the AI on examples it has never seen?"],
      ["Test", "Correct! ✅ Testing on new examples catches parrots. 🦜"],
      ["Label", "Not quite! Labelling tags the examples. **Test** is where it meets brand-new ones."],
      [{ label: "Is 99% good enough?", to: "l12accuracy" }, hub]);

    add("l12accuracy", "pongal", [
      "**Accuracy** means how often an AI is right. 99% sounds amazing, right?",
      "But say 1 in 100 apples is rotten. An AI that always says \"fresh!\" is 99% accurate… and finds zero rotten apples! 🍎",
    ], [{ label: "Is that AI any good?", to: "l12appleQ" }, hub]);
    ask("l12appleQ", "pongal",
      ["So is the \"always fresh\" AI any good?"],
      ["No, it's useless!", "Correct! ✅ It misses every rotten apple. Builders check *which* mistakes an AI makes, not just how many."],
      ["Yes, 99% is great!", "Not quite! It misses **every** rotten apple. Builders check *which* mistakes an AI makes, not just how many."],
      [{ label: "Let's design one!", to: "l12project" }, hub]);

    add("l12project", "dosa", [
      "Let's design one together! 🥞 **Problem:** the school canteen throws away lots of food.",
      { list: [
        "📸 **Data:** photos of plates after lunch.",
        "🏷️ **Labels:** how much food was left.",
        "🧪 **Test:** new photos from a different week.",
        "🙋 **People:** ask cooks and kids what would actually help.",
      ] },
      "Maybe the answer isn't even AI! A simple chart might work better. Good builders check that too.",
    ], [{ label: "How can I start?", to: "l12you" }, hub]);

    add("l12you", "vada", [
      "You don't need to be a grown-up to start building:",
      { list: [
        "🧩 Try block coding, like Scratch.",
        "🐍 Later, learn a bit of Python.",
        "🔍 Keep asking how the apps around you work.",
        "💛 Build things that help people, fairly and kindly.",
      ] },
    ], [quizStart, hub, MENU, { label: "🔑 What's in the old tiffin?", to: "l12secret", when: "secret3" }]);

    // Secret 3 of 3 (only in some plays).
    add("l12secret", "pongal", [
      "*Pongal opened a dusty old tiffin box. Inside was a tiny chef's hat with a golden A on it.* 👩‍🍳",
      "\"This hat only appears for the bravest explorers,\" Pongal whispered. \"Wear it at your graduation!\"",
      "🔍 *Secret 3 of 3 found! Found them all? You're a true Tiffin Town explorer.*",
    ], [quizStart, hub, MENU]);

    quiz("pongal", [
      { say: ["Final quiz! 🥣 Question 1 of 3: what's the very first step in building an AI?"],
        right: ["Pick a problem", "Correct! ✅ Start with a problem worth solving."],
        wrong: ["Buy a giant robot", "Not quite! 🤖 First, **pick a problem** worth solving."], rightFirst: false },
      { say: ["Question 2 of 3: **An AI that's 99% accurate is always good.** True or false?"],
        right: ["False", "Correct! ✅ Remember the rotten apples. 🍎"],
        wrong: ["True", "Not quite! Remember the rotten apples 🍎: check **which** mistakes it makes."], rightFirst: true },
      { say: ["Last one! Before building an AI, good builders ask…"],
        right: ["Would it actually help?", "Correct! ✅ Helpful, fair and kind. That's the builder's way."],
        wrong: ["How fast can I finish?", "Not quite! First ask: would it actually **help** people?"], rightFirst: false },
    ], { say: [], replies: [{ label: "Graduate! 🎓", to: "l12grad" }] });

    add("l12grad", "idly", [
      "🎓 You finished all **12 levels**! You're now an official **AI Master Chef**! 👩‍🍳",
      { who: "dosa", text: "You can unroll a chatbot token by token! 🥞" },
      { who: "poori", text: "You never fall for puffed-up answers! 🎈" },
      { who: "vada", text: "You keep secrets secret, and spot fakes! 🕵️" },
      { who: "pongal", text: "And you think about both sides. So proud! 🥣" },
      "*So… what should Idly do next?*",
    ], [
      { label: "Open a school 🏫", to: "l12endSchool" },
      { label: "Explore the stars 🔭", to: "l12endStars" },
      { label: "Open a robot café ☕", to: "l12endCafe" },
    ]);

    // Three endings: kids choose what Idly does next.
    const ending = (id, scene) =>
      add(id, "idly", [
        scene,
        "*And that's how a rice cake who knew nothing became an AI Master Chef.* Keep being curious, kind and in charge of AI. 💛 **The end.**",
        "*There are 3 endings. Which ones have you found?*",
      ], [{ label: "Try another ending", to: "l12grad" }, ALL, MENU]);
    ending("l12endSchool", "I opened a tiny school in Tiffin Town, where every rice cake learns: **guess, check, nudge, repeat**. 🏫 The very first lesson? *Always double-check.*");
    ending("l12endStars", "I helped scientists sort millions of star photos, spotting **patterns** nobody had noticed. 🔭 Somewhere out there, a new star is now called *Idly-1*. ✨");
    ending("l12endCafe", "I opened a robot café, and Botty served the dosas. ☕🤖 The menu says: *Made with AI, checked by humans.*");
  });

  const api = { LEVELS };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.IdlyLevels = api;
})(this);
