// Picture puzzles: emoji to work out. The puzzles come from content/data/pictures.md. Nothing is kept: the count is only for this visit.
(function (root) {
  "use strict";
  const L = root.FunLogic;
  const { tables: [PICTURES], rand, any, say, guess, forget } = root.FunChat.start();
  const deal = L.dealer(PICTURES, "kind", rand);
  const ROUND = 4;
  let kind = null;
  let solved = 0;

  const YES = ["Yes!", "You cracked it!", "That's it!", "Clever!"];
  const NO = ["Not that one.", "Good idea, but no.", "Nearly!"];
  // 🙈 My own: a child sets the puzzle. No typing: a few shelves of pictures to tap.
  const SHELVES = {
    "🐾 Animals": "🐶 🐱 🐄 🐘 🐒 🦁 🐴 🐦 🐟 🐍 🐢 🐝",
    "👧 People": "👧 👦 👵 👴 👶 👸 🤴 🧙 👀 👂 🦶 ❤️",
    "🌳 Outside": "☀️ 🌙 ⭐ 🌧️ ❄️ 🔥 🌊 ⛰️ 🌳 🌼 🌈 💨",
    "🍎 Food": "🍎 🍌 🥭 🥥 🍅 🌽 🍞 🧀 🍚 🍰 🍯 🥛",
    "🏠 Things": "🏠 🛏️ 🚪 🔑 📖 👟 🧥 ⚽ 🔔 💍 🪔 👑",
    "🚗 Wheels": "🚗 🚌 🚂 🚜 🚲 🛴 ⛵ ✈️ 🚀 🎈 🛒 🎡",
    "🏃 Doing": "😀 😢 😱 😴 🤫 🏃 💃 🏊 🎵 ✏️ 👏 👋",
  };
  const IDEAS = ["**Raincoat.** Which two pictures do you need?", "**Your morning**, from bed to the door. Three or four pictures!", "**Horseshoe.** Which two pictures do you need?",
    "**A story you know.** Who's in it, and what happens?", "**Apple tree.** Which two pictures do you need?", "**Your best day out.** Where, and who was there?"];
  const MOST = 6;
  let nextIdea = Math.floor(rand() * IDEAS.length);

  const kinds = [["🎲 Mix them up", () => { kind = null; ask(); }], ...L.groups(PICTURES, "kind").map((k) => [k, () => { kind = k; ask(); }]), ["🙈 My own", own]];
  const QUESTION = { "🧩": "Which word is it?", "📖": "Which story is it?", "📚": "It's on our story shelf. Which one is it?", "💬": "What do people say?", "🍲": "All this goes in. What comes out?" };
  const MAKE = { "🍲": "write today's dinner in pictures, and let somebody guess it.", "📚": "draw a story you like in three little pictures, and let somebody guess it." }; // the others: a word

  function ask() {
    const p = deal(kind);
    const q = L.question({ ...p, question: p.pictures }, rand);
    guess({
      lines: [["dosa", QUESTION[p.kind.split(" ")[0]]], ["dosa", q.ask]],
      options: q.options,
      right: q.right,
      no: () => [["dosa", `${any(NO)} 💡 ${p.hint}`]],
      side: { label: "💡 A hint", lines: [["dosa", `💡 ${p.hint}`]] },
      won: () => won(p),
    });
  }
  function won(p) {
    solved++;
    const lines = [["dosa", `${any(YES)} **${p.right}!** 🎉`], ["dosa", p.why]];
    if (solved % ROUND) {
      say(lines, [["Next one ▶", ask], ["Other puzzles", pick]]);
      return;
    }
    say(lines.concat([["pongal", `That's ${solved}! Now make one yourself: ${MAKE[p.kind.split(" ")[0]] || "draw two pictures on paper, and let somebody guess the word."} ✏️`]]), [["More puzzles ▶", ask], ["🙈 My own", own], ["Other puzzles", pick]]);
  }
  function own() {
    say([["dosa", "Now *you* write in pictures! Think of a word or a story, and don't say it out loud. 🤫"], ["dosa", "Which shelf has your first picture?"]], [...shelves([]), ["🤷 Help me think!", idea]]);
  }
  function idea() {
    say([["dosa", IDEAS[nextIdea++ % IDEAS.length]]], [...shelves([]), ["🤷 Another idea", idea]]);
  }
  const shelves = (sofar) => Object.keys(SHELVES).map((name) => [name, () => shelf(name, sofar)]);
  function shelf(name, sofar) {
    say([["dosa", sofar.length ? "And next?" : "Which one?"]], [...SHELVES[name].split(" ").map((p) => [p, () => put([...sofar, p])]), ["◀ Shelves", () => put(sofar)]]);
  }
  function put(sofar) {
    if (!sofar.length) return own();
    const full = sofar.length === MOST;
    say([...(full ? [["dosa", "My plate is full! Ready?"]] : []), ["dosa", sofar.join(" ")]], [...(sofar.length > 1 ? [["✅ That's it!", () => show(sofar)]] : []), ...(full ? [] : shelves(sofar)), ["↩️ Take one back", () => put(sofar.slice(0, -1))]]);
  }
  // Everything said while it was made goes away, so the one who guesses starts fresh.
  function show(puzzle) {
    forget();
    say([["dosa", "Hand me to somebody near you. What does this say?"], ["dosa", puzzle.join(" ")]], guessing(puzzle));
  }
  const guessing = (puzzle, helped) => [
    ["🎉 Got it!", () => say([["dosa", "Two clever people! 🎉 Now swap: the one who guessed writes the next one."]], [["✏️ My turn to write", own], ["Other puzzles", pick]])],
    ...(helped ? [["🙊 Tell us!", () => say([["dosa", "The writer says it out loud. Ohh! Can everybody see it now?"], ["dosa", puzzle.join(" ")]], [["✏️ Write another", own], ["Other puzzles", pick]])]]
      : [["💡 A hint, please", () => say([["dosa", "Writer, your turn: act it out, or say the first sound. 🎭"], ["dosa", puzzle.join(" ")]], guessing(puzzle, true))]]),
  ];
  function pick() {
    say([["dosa", "Which kind?"]], kinds);
  }

  say([["dosa", "I write in pictures. ✏️ It saves on spelling!"], ["dosa", "Say what you see, and you'll hear the answer. Which kind?"]], kinds);
})(window);
