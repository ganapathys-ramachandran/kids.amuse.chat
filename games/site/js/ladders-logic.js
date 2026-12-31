// Pure logic for Snakes & Ladders, against Botty or with up to four people on one phone. The game is old: in India it was Moksha Patam, where
// ladders were good deeds and snakes were not-so-good ones. Our boards and notes are our own. No DOM.
(function (root) {
  "use strict";

  // Slips anybody can put right, never a feeling: being cross or sad isn't naughty (that's what the Feelings chat says, too).
  const GOOD = Object.freeze(["You shared your lunch", "You helped a friend", "You said sorry", "You tidied up",
    "You told the truth", "You waited your turn", "You watered the plants", "You read a book",
    "You put out water for the birds", "You cheered for somebody", "You turned off the lights", "You helped to cook",
    "You called your grandma", "You asked a new friend to play", "You tried one more time", "You gave somebody a hug"]);
  const OOPS = Object.freeze(["You skipped brushing", "You grabbed a toy", "You told a fib", "You pushed in the line",
    "You dropped litter", "You left the tap running", "You forgot your homework", "You teased someone",
    "You slammed the door", "You hid your carrots", "You blamed the cat", "You left your toys on the stairs",
    "You took the last laddu", "You talked over your grandma", "You woke the baby", "You forgot to say please"]);
  const BOARDS = Object.freeze({
    short: { size: 30, cols: 6, label: "🌱 Beginner", ladders: { 3: 10, 7: 19, 15: 26 }, snakes: { 13: 5, 21: 12, 28: 17 } },
    full: {
      size: 100, cols: 10, label: "🌳 Advanced",
      ladders: { 5: 27, 12: 33, 26: 46, 39: 58, 44: 75, 61: 82, 69: 88, 78: 96 },
      snakes: { 31: 9, 37: 18, 52: 29, 66: 45, 74: 53, 85: 63, 92: 71, 99: 80 },
    },
  });

  // Where square n sits: row 0 is the top row; square 1 is bottom-left and rows zig-zag upwards.
  function coords(board, n) {
    const rows = board.size / board.cols;
    const k = n - 1;
    const fromBottom = Math.floor(k / board.cols);
    const along = k % board.cols;
    return { row: rows - 1 - fromBottom, col: fromBottom % 2 ? board.cols - 1 - along : along };
  }

  // The note for a ladder or snake starting at square n (first ladder gets the first good deed, ...).
  function note(board, n) {
    const li = Object.keys(board.ladders).map(Number).indexOf(n);
    if (li >= 0) return GOOD[li % GOOD.length];
    const si = Object.keys(board.snakes).map(Number).indexOf(n);
    return si >= 0 ? OOPS[si % OOPS.length] : "";
  }

  // The notes for one game: { square: note }, a different one on every ladder and snake.
  function dealNotes(board, rand) {
    const deal = (squares, list) => {
      const rest = list.slice();
      return Object.keys(squares).map((n) => [n, rest.splice(Math.min(rest.length - 1, Math.floor(rand() * rest.length)), 1)[0]]);
    };
    return Object.fromEntries([...deal(board.ladders, GOOD), ...deal(board.snakes, OOPS)]);
  }

  // Move from `from` by `roll`. Overshooting the last square bounces back. Then one ladder or snake.
  function move(board, from, roll) {
    let landed = from + roll;
    let bounced = false;
    if (landed > board.size) {
      landed = board.size - (landed - board.size);
      bounced = true;
    }
    const path = [];
    for (let n = from + 1; n <= Math.min(board.size, from + roll); n++) path.push(n);
    if (bounced) for (let n = board.size - 1; n >= landed; n--) path.push(n);
    let to = landed;
    let via = null;
    if (board.ladders[landed]) [to, via] = [board.ladders[landed], "ladder"];
    else if (board.snakes[landed]) [to, via] = [board.snakes[landed], "snake"];
    return { from, roll, landed, to, via, bounced, path, note: via ? note(board, landed) : "", won: to === board.size };
  }

  const rollDie = (rand) => 1 + Math.min(5, Math.floor(rand() * 6));

  // Who can play: a child and Botty, or people passing the phone, each with an animal of their own.
  const PLAYERS = Object.freeze({
    kid: { token: "🧒", name: "You" }, botty: { token: "🤖", name: "Botty" },
    elephant: { token: "🐘", name: "Elephant" }, peacock: { token: "🦚", name: "Peacock" },
    monkey: { token: "🐒", name: "Monkey" }, turtle: { token: "🐢", name: "Turtle" },
  });
  const TEAMS = Object.freeze({
    botty: ["kid", "botty"], two: ["elephant", "peacock"], three: ["elephant", "peacock", "monkey"], four: ["elephant", "peacock", "monkey", "turtle"],
  });

  // `first` says who starts (0 is the first of the team), so that everyone gets a go at being first. `rand` deals new notes.
  function newGame(boardName, teamName, first, rand) {
    const name = BOARDS[boardName] ? boardName : "short";
    const team = Object.keys(TEAMS).includes(teamName) ? teamName : "botty";
    const players = TEAMS[team];
    return { board: name, team, players, pos: Object.fromEntries(players.map((p) => [p, 0])), turn: players[(first || 0) % players.length], winner: null, turns: 0, notes: rand ? dealNotes(BOARDS[name], rand) : {} };
  }

  const next = (s) => s.players[(s.players.indexOf(s.turn) + 1) % s.players.length];

  // A note about somebody else: "You shared your lunch" is "Botty shared their lunch".
  const noteAbout = (name, text) => (name === "You" ? text : text.replace(/^You were\b/, `${name} was`).replace(/^You\b/, name).replace(/\byour\b/g, "their"));

  // Play one turn for whoever's turn it is. Returns { state, move }.
  function play(s, roll) {
    if (s.winner) return { state: s, move: null };
    const board = BOARDS[s.board];
    const who = s.turn;
    const m = move(board, s.pos[who], roll);
    const state = {
      ...s, pos: { ...s.pos, [who]: m.to }, turns: s.turns + 1,
      winner: m.won ? who : null, turn: m.won ? who : next(s),
    };
    return { state, move: { ...m, note: s.notes[m.landed] || m.note, who } };
  }

  const api = { GOOD, OOPS, BOARDS, PLAYERS, TEAMS, coords, note, dealNotes, noteAbout, move, rollDie, newGame, play };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.LaddersLogic = api;
})(typeof window !== "undefined" ? window : undefined);
