// Pure logic for Snakes & Ladders vs Botty. The game is old: in India it was Moksha Patam, where
// ladders were good deeds and snakes were not-so-good ones. Our boards and notes are our own. No DOM.
(function (root) {
  "use strict";

  const GOOD = Object.freeze(["You shared your lunch", "You helped a friend", "You said sorry", "You tidied up",
    "You told the truth", "You waited your turn", "You watered the plants", "You read a book"]);
  const OOPS = Object.freeze(["You skipped brushing", "You grabbed a toy", "You told a fib", "You pushed in the line",
    "You dropped litter", "You were grumpy", "You forgot your homework", "You teased someone"]);
  const BOARDS = Object.freeze({
    short: { size: 30, cols: 6, label: "🌱 Short board · Beginner", ladders: { 3: 10, 7: 19, 15: 26 }, snakes: { 13: 5, 21: 12, 28: 17 } },
    full: {
      size: 100, cols: 10, label: "🌳 Full board · Advanced",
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

  function newGame(boardName) {
    const name = BOARDS[boardName] ? boardName : "short";
    return { board: name, pos: { kid: 0, botty: 0 }, turn: "kid", winner: null, turns: 0 };
  }

  // Play one turn for whoever's turn it is. Returns { state, move }.
  function play(s, roll) {
    if (s.winner) return { state: s, move: null };
    const board = BOARDS[s.board];
    const who = s.turn;
    const m = move(board, s.pos[who], roll);
    const state = {
      ...s, pos: { ...s.pos, [who]: m.to }, turns: s.turns + 1,
      winner: m.won ? who : null, turn: m.won ? who : who === "kid" ? "botty" : "kid",
    };
    return { state, move: { ...m, who } };
  }

  const api = { GOOD, OOPS, BOARDS, coords, note, move, rollDie, newGame, play };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.LaddersLogic = api;
})(typeof window !== "undefined" ? window : undefined);
