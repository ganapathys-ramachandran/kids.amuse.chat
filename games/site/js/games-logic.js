// Pure logic for the Games corner: maze levels and stars, memory match, spot the AI, rhythm copycat.
// No DOM, no storage, no network. Loaded in the browser (root.GamesLogic) and by Node tests.
(function (root) {
  "use strict";

  // Seeded random numbers (mulberry32), so a game can be replayed exactly in tests.
  function seeded(seed) {
    let a = seed >>> 0;
    return () => {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  const pick = (rand, n) => Math.min(n - 1, Math.floor(rand() * n));

  // A shuffled copy (Fisher-Yates). Never changes the input.
  function shuffle(list, rand) {
    const out = list.slice();
    for (let i = out.length - 1; i > 0; i--) {
      const j = pick(rand, i + 1);
      [out[i], out[j]] = [out[j], out[i]];
    }
    return out;
  }

  /* ---------- Botty's maze runs ---------- */

  // Levels get harder: plain mazes, then loops, then the big 6x6 tunnels.
  const mazeKind = (level) => (level <= 3 ? "first" : level <= 6 ? "loops" : "secret");

  // Stars for a won maze: 3 for the fewest steps, 2 for close, 1 for any win.
  function mazeStars(steps, best) {
    if (!Number.isInteger(steps) || !Number.isInteger(best) || steps < 1 || best < 1) return 0;
    if (steps <= best) return 3;
    if (steps <= best + 2) return 2;
    return 1;
  }

  /* ---------- Memory match ---------- */
  // Two pictures that belong together, and what to say when they meet. No picture may fit two pairs.
  const MEMORY_PARTNERS = Object.freeze({
    rain: ["🌧️", "rain", "☂️", "an umbrella", "Rain needs an umbrella. Or a good jump in a puddle!"],
    honey: ["🐝", "a bee", "🍯", "honey", "Bees make the honey. Thank you, bees!"],
    lock: ["🔑", "a key", "🔒", "a lock", "The key opens the lock. Click!"],
    shoe: ["🧦", "socks", "👟", "a shoe", "Socks first, then the shoe. The other way looks funny."],
    web: ["🕷️", "a spider", "🕸️", "a web", "The spider spins its own web. No string needed!"],
    chick: ["🐔", "a hen", "🐣", "a chick", "Cheep! The chick has found its mum."],
    butterfly: ["🐛", "a caterpillar", "🦋", "a butterfly", "The caterpillar grows up into a butterfly!"],
    banana: ["🐒", "a monkey", "🍌", "a banana", "The monkey has found the banana. Of course!"],
    carrot: ["🐰", "a rabbit", "🥕", "a carrot", "A carrot is a treat for a rabbit. Crunch!"],
    moon: ["🚀", "a rocket", "🌙", "the Moon", "Three, two, one… to the Moon!"],
    notebook: ["✏️", "a pencil", "📒", "a notebook", "A pencil and a notebook: now you can draw anything."],
    goal: ["⚽", "a ball", "🥅", "a goal", "The ball is in the net. Goal!"],
    party: ["🎂", "a cake", "🎈", "a balloon", "A cake and a balloon. Whose birthday is it?"],
    bed: ["😴", "a sleepy face", "🛏️", "a bed", "Off to bed. Shhh!"],
    spoon: ["🥣", "a bowl", "🥄", "a spoon", "A bowl and a spoon. Breakfast is ready!"],
    wool: ["🐑", "a sheep", "🧶", "wool", "The sheep's woolly coat turns into yarn."],
    fire: ["🔥", "a fire", "🚒", "a fire engine", "Nee-naw! The fire engine puts out the fire."],
    bath: ["🧼", "soap", "🛁", "a bath", "Soap and a bath. Bubbles everywhere!"],
    rails: ["🚂", "a train", "🛤️", "the rails", "The train runs on its rails. Choo-choo!"],
  });
  const memoryPartners = (pairs, rand) => shuffle(Object.keys(MEMORY_PARTNERS), rand).slice(0, pairs);
  // The two cards of a pair show different pictures: the first card in the deck has the first one. → [emoji, name]
  function partnerCard(deck, i) {
    const at = deck.indexOf(deck[i]) === i ? 0 : 2;
    return MEMORY_PARTNERS[deck[i]].slice(at, at + 2);
  }

  const MEMORY_FACES = Object.freeze(["idly", "dosa", "poori", "vada", "pongal", "botty"]);
  // Everybody who can be on a card: the name (short, for a narrow card), how they say hello, and where they're from.
  const MEMORY_FRIENDS = Object.freeze({
    idly: ["Idly", "Vanakkam", "South India"], dosa: ["Dosai", "Vanakkam", "South India"], poori: ["Poori", "Namaste", "India"],
    vada: ["Vadai", "Vanakkam", "South India"], pongal: ["Pongal", "Vanakkam", "Tamil Nadu"], botty: ["Botty", "Beep boop", "a box of old bolts"],
    churro: ["Churro", "¡Hola", "Spain"], brezel: ["Brezel", "Hallo", "Germany"], bao: ["Bao", "Nǐ hǎo", "China"], taco: ["Taco", "¡Hola", "Mexico"],
    falafel: ["Falafel", "Marhaba", "Egypt"], onigiri: ["Onigiri", "Konnichiwa", "Japan"], injera: ["Injera", "Selam", "Ethiopia"],
    pierog: ["Pieróg", "Cześć", "Poland"], pizza: ["Pizza", "Ciao", "Italy"], baguette: ["Baguette", "Bonjour", "France"],
  });
  const MEMORY_NAMES = Object.freeze(Object.fromEntries(Object.entries(MEMORY_FRIENDS).map(([id, f]) => [id, f[0]])));
  const memoryHello = (id) => `${MEMORY_FRIENDS[id][1]}! says ${MEMORY_FRIENDS[id][0]}, from ${MEMORY_FRIENDS[id][2]}.`;
  const MEMORY_LEVELS = Object.freeze({ Beginner: 6, Intermediate: 8, Advanced: 10 }); // pairs; the cards are four in a row
  // The home gang for a first game; after that anybody may come.
  const memoryFaces = (pairs, rand, first) => (first && pairs === MEMORY_FACES.length ? MEMORY_FACES : shuffle(Object.keys(MEMORY_FRIENDS), rand).slice(0, pairs));

  // `up` = the cards face up right now (0, 1 or 2 of them); `matched` = cards in found pairs.
  function newMemory(rand, faces = MEMORY_FACES) {
    const deck = shuffle(faces.concat(faces), rand);
    return Object.freeze({ deck: Object.freeze(deck), matched: Object.freeze([]), up: Object.freeze([]), moves: 0 });
  }

  // Flip card `i`. Returns { state, event }: "flip" (first card), "match", "miss" (two different cards,
  // still face up until `closeMiss`), "done" (last pair found) or "ignored" (not a legal flip).
  function flip(state, i) {
    const n = state.deck.length;
    const ignored = { state, event: "ignored" };
    if (!Number.isInteger(i) || i < 0 || i >= n) return ignored;
    if (state.up.length >= 2 || state.up.includes(i) || state.matched.includes(i)) return ignored;
    const up = state.up.concat([i]);
    if (up.length === 1) return { state: Object.freeze({ ...state, up: Object.freeze(up) }), event: "flip" };
    const moves = state.moves + 1;
    const [a, b] = up;
    if (state.deck[a] === state.deck[b]) {
      const matched = Object.freeze(state.matched.concat([a, b]));
      const next = Object.freeze({ ...state, matched, up: Object.freeze([]), moves });
      return { state: next, event: matched.length === n ? "done" : "match" };
    }
    return { state: Object.freeze({ ...state, up: Object.freeze(up), moves }), event: "miss" };
  }
  const closeMiss = (state) => Object.freeze({ ...state, up: Object.freeze([]) });

  // 3 stars if you only missed a couple of times; 2 for a decent memory; 1 for finishing.
  function memoryStars(moves, pairs) {
    if (!Number.isInteger(moves) || !Number.isInteger(pairs) || pairs < 1 || moves < pairs) return 0;
    if (moves <= pairs + 2) return 3;
    if (moves <= pairs * 2) return 2;
    return 1;
  }

  // Playing together: people pass one phone, each with an animal (the same ones as in Snakes & Ladders). `pairs` is how
  // many each has found. A pair means another go; a miss passes the turn on. `first` starts.
  const PEOPLE = Object.freeze([["🐘", "Elephant"], ["🦚", "Peacock"], ["🐒", "Monkey"]].map(([token, name]) => Object.freeze({ token, name })));

  function newTeam(count, first = 0) {
    const n = Math.max(1, Math.min(PEOPLE.length, Math.floor(count) || 1));
    return Object.freeze({ turn: first % n, pairs: Object.freeze(Array(n).fill(0)) });
  }

  function teamAfter(team, event) {
    if (event === "miss") return Object.freeze({ ...team, turn: (team.turn + 1) % team.pairs.length });
    if (event !== "match" && event !== "done") return team;
    return Object.freeze({ ...team, pairs: Object.freeze(team.pairs.map((p, i) => (i === team.turn ? p + 1 : p))) });
  }

  // Everyone with the most pairs (more than one of them when it's a draw).
  const leaders = (team) => team.pairs.map((p, i) => (p === Math.max(...team.pairs) ? i : -1)).filter((i) => i >= 0);

  /* ---------- Spot the AI ---------- */

  const SPOT_ANSWERS = Object.freeze(["real", "ai", "check"]);

  // `n` rounds from the picture list, half real and half AI-made when possible, in a random order.
  // `seen` (a Set, kept by the page while it is open) holds the pictures already shown: new ones first, and a kind that has run out starts again.
  function spotRounds(rows, n, rand, seen = new Set()) {
    const good = (rows || []).filter((r) => r && SPOT_ANSWERS.includes(r.answer) && r.picture && r.clue);
    const some = (answer, count) => {
      const kind = shuffle(good.filter((r) => r.answer === answer), rand);
      const fresh = kind.filter((r) => !seen.has(r.picture));
      const old = kind.filter((r) => seen.has(r.picture));
      if (fresh.length < count) for (const r of old) seen.delete(r.picture);
      const take = [...fresh, ...old].slice(0, count);
      for (const r of take) seen.add(r.picture);
      return take;
    };
    const third = Math.ceil(n / 3); // of 8: three to check, three AI-made, two real
    const take = [...some("check", third), ...some("ai", third), ...some("real", n - 2 * third)];
    return shuffle(take.length < n ? good.slice(0, n) : take, rand);
  }
  const spotRight = (row, guess) => !!row && SPOT_ANSWERS.includes(guess) && row.answer === guess;

  /* ---------- Rhythm copycat ---------- */

  const PADS = Object.freeze(["kick", "snare", "hat", "clap"]);
  const MAX_BEATS = 8;
  // `gap`: thousandths of a second from one beat to the next. Without lights it's ears only.
  const RHYTHM_LEVELS = Object.freeze({
    Beginner: { start: 3, gap: 520, lights: true },
    Intermediate: { start: 4, gap: 380, lights: true },
    Advanced: { start: 4, gap: 450, lights: false },
  });
  const beatsFor = (level, start = 3) => Math.min(MAX_BEATS, start - 1 + Math.max(1, Math.floor(level || 1)));

  // A pattern for a round: `start` beats in the first, one more each round, up to 8.
  function rhythmPattern(level, rand, start = 3) {
    const out = [];
    for (let i = 0; i < beatsFor(level, start); i++) out.push(PADS[pick(rand, PADS.length)]);
    return out;
  }

  // Check the taps so far: "wrong" at the first mistake, "done" when the whole pattern matches,
  // else "going" (right so far).
  function checkTaps(pattern, taps) {
    for (let i = 0; i < taps.length; i++) if (taps[i] !== pattern[i]) return "wrong";
    return taps.length === pattern.length ? "done" : "going";
  }

  // A beat made by people taking turns: tap all of it, then add one. "going" and "copied" are right so far, then "added".
  function chainTap(beat, taps, id) {
    if (taps.length === beat.length) return "added";
    if (beat[taps.length] !== id) return "wrong";
    return taps.length + 1 === beat.length ? "copied" : "going";
  }

  const api = {
    seeded, shuffle,
    mazeKind, mazeStars,
    MEMORY_PARTNERS, memoryPartners, partnerCard, MEMORY_FACES, MEMORY_FRIENDS, MEMORY_NAMES, MEMORY_LEVELS, memoryFaces, memoryHello, newMemory, flip, closeMiss, memoryStars, PEOPLE, newTeam, teamAfter, leaders,
    SPOT_ANSWERS, spotRounds, spotRight,
    PADS, MAX_BEATS, RHYTHM_LEVELS, beatsFor, rhythmPattern, checkTaps, chainTap,
  };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.GamesLogic = api;
})(typeof window !== "undefined" ? window : undefined);
