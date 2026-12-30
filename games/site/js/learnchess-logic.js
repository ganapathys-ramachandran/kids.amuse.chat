// Pure logic for Learn chess: eight lessons, each a few things to try and then a little game against Botty.
// The rules of chess come from chess-logic.js. No DOM, no storage.
(function (root) {
  "use strict";
  const C = typeof module !== "undefined" && module.exports ? require("./chess-logic.js") : root.ChessLogic;

  // talk: what Botty says over a board. With `goal` the child makes the move (any of those squares); without it there is only something to see.
  // game: "race" (first pawn across), "hunt" (catch every pawn before one gets across), "mate" (checkmate) or "whole" (the real game).
  const LESSONS = Object.freeze([
    {
      id: "pawn", icon: "♟", name: "Pawn",
      talk: [
        { say: "Hello, I'm Botty! A pawn walks straight ahead, one square. Tap the pawn, then the star!", fen: "8/8/8/8/8/4P3/8/8", goal: ["e4"] },
        { say: "On its very first move, a pawn may take two squares at once. Try it!", fen: "8/8/8/8/8/8/4P3/8", goal: ["e4"] },
        { say: "Someone in its way? A pawn stops. It only takes sideways, one square ahead. Take my pawn!", fen: "8/8/8/3pp3/4P3/8/8/8", goal: ["d5"] },
      ],
      game: { kind: "race", fen: "8/2ppp3/8/8/8/8/2PPP3/8", say: "Pawn race! The first pawn to cross the whole board wins. You go first." },
    },
    {
      id: "rook", icon: "♜", name: "Rook",
      talk: [
        { say: "The rook goes in straight lines, as far as it likes: up, down, left or right. Off to the star!", fen: "8/8/8/8/8/8/8/R7", goal: ["a6"] },
        { say: "It can't hop over anyone, but it can take the first one it meets. Take my pawn!", fen: "8/8/8/8/1p5R/8/8/8", goal: ["b4"] },
      ],
      game: { kind: "hunt", fen: "8/1p2p2p/8/8/8/8/8/R7", say: "Catch all my pawns before one gets across! Don't stop where a pawn can take you." },
    },
    {
      id: "bishop", icon: "♝", name: "Bishop",
      talk: [
        { say: "The bishop slides from corner to corner, never straight. Slide to the star!", fen: "8/8/8/8/8/8/8/2B5", goal: ["g5"] },
        { say: "It never leaves its own colour, so you get two: one for dark, one for light. Take my pawn!", fen: "8/8/5p2/8/8/8/1B6/5B2", goal: ["f6"] },
      ],
      game: { kind: "hunt", fen: "8/1p2p2p/8/8/8/8/8/2B2B2", say: "Two bishops against three pawns. Catch them all before one gets across!" },
    },
    {
      id: "queen", icon: "♛", name: "Queen",
      talk: [
        { say: "The queen is the strongest of all. She goes straight, like a rook…", fen: "8/8/8/8/8/8/8/3Q4", goal: ["d7"] },
        { say: "…and she slides, like a bishop. Take my pawn, far over there!", fen: "8/8/8/7p/8/8/8/3Q4", goal: ["h5"] },
      ],
      game: { kind: "hunt", fen: "8/pp1pp1pp/8/8/8/8/8/3Q4", say: "One queen, six pawns! Careful: pawns that stand together look after each other." },
    },
    {
      id: "knight", icon: "♞", name: "Knight",
      talk: [
        { say: "The knight jumps like an L: two squares one way, one to the side. Jump to the star!", fen: "8/8/8/8/8/8/8/6N1", goal: ["f3"] },
        { say: "And it is the only one that hops over others. Hop out and take my pawn!", fen: "8/8/8/8/8/5p2/4P1PP/5RNR", goal: ["f3"] },
      ],
      game: { kind: "hunt", fen: "8/2p2p2/8/8/8/8/8/1N4N1", say: "Two knights, two pawns. Think two jumps ahead, and catch them both!" },
    },
    {
      id: "king", icon: "♚", name: "King",
      talk: [
        { say: "The king goes one square, any way he likes. Slow, but lose him and the game is over!", fen: "8/8/8/8/8/8/8/4K3", goal: ["e2"] },
        { say: "Check! My rook is looking straight at your king. Move him to any safe square.", fen: "4r3/8/8/8/8/8/8/4K3", goal: ["d1", "d2", "f1", "f2"] },
        { say: "Check again! Run, stand in the way, or take the attacker. Can your bishop take my rook?", fen: "4r3/8/8/1B6/8/8/8/4K3", goal: ["e8"] },
      ],
      game: { kind: "race", fen: "4k3/2ppp3/8/8/8/8/2PPP3/4K3", say: "The pawn race again, and now the kings help. First pawn across wins!" },
    },
    {
      id: "mate", icon: "🏁", name: "Checkmate",
      talk: [
        { say: "Checkmate: a check with no way out. One rook guards a row already. Bring the other!", fen: "7k/1R6/8/8/8/8/8/R5K1", goal: ["a8"] },
        { say: "My turn, but my king can't move, and it's no check. That's a stalemate: nobody wins!", fen: "k7/8/1Q6/8/8/8/8/6K1" },
      ],
      game: { kind: "mate", fen: "8/8/4k3/1R6/R7/8/8/6K1", say: "Two rooks climb like a ladder: one guards a row, the other steps over. Checkmate me!" },
    },
    {
      id: "whole", icon: "🏆", name: "The whole game",
      talk: [
        { say: "Is a swap fair? Count: pawn 1, knight 3, bishop 3, rook 5, queen 9. King: never!", fen: C.START },
        { say: "Castling: once a game, king and rook move together. King two squares, to the star!", fen: "8/8/8/8/8/8/5PPP/4K2R w K", goal: ["g1"] },
        { say: "A good start: a middle pawn, then knights and bishops, then castle. Pawn to the star!", fen: C.START, goal: ["e4"] },
      ],
      game: { kind: "whole", fen: C.START, say: "The real game! You're White, I'm Black. I'll warn you when you walk into danger." },
    },
  ]);

  const position = (fen) => C.fromFEN(fen);
  const has = (s, colour) => s.board.some((p) => C.colourOf(p) === colour);
  const count = (s, colour) => s.board.filter((p) => C.colourOf(p) === colour).length;

  // A move in a little game. "En passant" waits for the real game; and when Botty's pawns are all stuck in a hunt, it's the child's turn again.
  function play(kind, s, m) {
    const after = C.makeMove(s, m);
    if (kind === "whole") return after;
    after.ep = -1;
    if (kind === "hunt" && after.turn === "b" && has(after, "b") && !C.legalMoves(after).length) return { ...after, turn: "w", passed: true };
    return after;
  }

  // Who won? "w" (the child), "b" (Botty), "tie", or "" while the game goes on.
  function outcome(kind, s) {
    if (kind === "race" || kind === "hunt") {
      if (s.board.includes("Q") && kind === "race") return "w";
      if (s.board.includes("q")) return "b";
    }
    if (kind === "hunt") return !has(s, "b") ? "w" : !has(s, "w") ? "b" : "";
    if (s.board.includes("K")) {
      const st = C.status(s);
      return st === "play" ? "" : st === "checkmate" ? (s.turn === "w" ? "b" : "w") : "tie";
    }
    if (C.legalMoves(s).length) return "";
    const more = count(s, "w") - count(s, "b"); // the pawns are all stuck: whoever kept more wins
    return more > 0 ? "w" : more < 0 ? "b" : "tie";
  }

  // The words at the end say what really happened, not only who won.
  const ENDS = {
    race: ["Your pawn is across! 🎉 You win! (In the real game, it turns into a queen.)", "My pawn got across. Good game! Take back, or play again?"],
    hunt: ["You caught every pawn! 🎉 You win!", "This one's mine. So close! Take back, or play again?"],
    stuck: ["Nobody can move! But you have more pawns left. 🎉 You win!", "Nobody can move, and I have more pawns left. Good game! Take back, or play again?"],
    mate: ["Checkmate! 🎉 You win!", "Checkmate, this one's mine. Good game! Take back, or play again?"],
    whole: ["Checkmate! 🎉 You beat me, and you know chess now!", "Checkmate, this one's mine. Good game! Take back, or play again?"],
  };
  function ending(kind, s) {
    const who = outcome(kind, s);
    const across = s.board.includes("Q") || s.board.includes("q");
    const kings = s.board.includes("K");
    if (who === "tie") {
      if (!kings) return "All the pawns are stuck, and we have the same number. A draw! 🤝 Take back, or play again?";
      return `${C.status(s) === "stalemate" ? "No move left, and no check: a stalemate" : "Nobody can win this any more"}. A draw! 🤝 Take back, or play again?`;
    }
    const how = kind !== "race" ? kind : across ? "race" : kings ? "mate" : "stuck";
    return ENDS[how][who === "w" ? 0 : 1];
  }

  // How many squares a lone king can still wander to: the smaller, the nearer to checkmate.
  function room(s) {
    const board = s.board.map((p) => (p === "k" ? "" : p));
    const seen = new Set([s.board.indexOf("k")]);
    for (const at of seen) {
      for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) {
        const r = Math.floor(at / 8) + dr;
        const c = (at % 8) + dc;
        const to = r * 8 + c;
        if (r >= 0 && r < 8 && c >= 0 && c < 8 && !seen.has(to) && !C.attacked(board, to, "w")) seen.add(to);
      }
    }
    return seen.size;
  }
  // Rooks climb best from far away, where the king can't come and bite them.
  function ladder(s) {
    const king = s.board.indexOf("k");
    return s.board.reduce((sum, p, i) => sum + (p === "R" ? Math.min(4, Math.abs((i % 8) - (king % 8))) : 0), 0);
  }
  const worth = (kind, s) => C.evaluate(s.board) + (kind === "mate" ? ladder(s) * 6 - room(s) * 25 : 0);

  // The score for the side to move, looking `depth` moves ahead.
  function look(kind, s, depth, alpha, beta) {
    const won = outcome(kind, s);
    const side = s.turn === "w" ? 1 : -1;
    if (won) return won === "tie" ? 0 : (won === "w" ? 1 : -1) * side * (C.MATE + depth);
    if (!depth) return side * worth(kind, s);
    let best = -Infinity;
    for (const m of C.legalMoves(s)) {
      const after = play(kind, s, m);
      const v = after.turn === s.turn ? look(kind, after, depth - 1, alpha, beta) : -look(kind, after, depth - 1, -beta, -alpha);
      if (v > best) best = v;
      if (v > alpha) alpha = v;
      if (alpha >= beta) break;
    }
    return best;
  }
  function choose(kind, s, depth, slack, rand) {
    const scored = C.legalMoves(s).map((m) => {
      const after = play(kind, s, m);
      const v = look(kind, after, depth - 1, -Infinity, Infinity);
      return { m, v: after.turn === s.turn ? v : -v };
    });
    if (!scored.length) return null;
    const top = Math.max(...scored.map((x) => x.v));
    const fine = scored.filter((x) => x.v >= top - (Math.abs(top) >= C.MATE ? 0 : slack));
    return fine[Math.min(fine.length - 1, Math.floor(rand() * fine.length))].m;
  }

  // Botty is a teacher, so it plays gently: it takes what it can, but it doesn't plan ahead. A hint looks further.
  const ahead = (kind, s) => (kind === "mate" || s.board.includes("Q") ? 3 : 5);
  const reply = (kind, s, rand) => (kind === "whole" ? C.bottyMove(s, "gentle", rand) : choose(kind, s, 1, 40, rand));
  const hint = (kind, s) => (kind === "whole" ? C.bottyMove(s, "clever", () => 0) : choose(kind, s, ahead(kind, s), 0, () => 0));

  // What a coach would say before this move is made: "" when nothing is wrong with it.
  function careful(kind, s, m) {
    const after = play(kind, s, m);
    const won = outcome(kind, after);
    if (won === "tie" && kind !== "race") return "Wait! Then my king can't move, and nobody attacks him: a stalemate, and nobody wins.";
    if (won || after.turn === "w") return "";
    const mine = after.board[m.to].toUpperCase();
    const takers = C.legalMoves(after).filter((x) => x.to === m.to);
    if (!takers.length || (kind === "race" && mine === "P")) return ""; // pawns swap all the time
    const least = takers.reduce((a, b) => (C.VALUE[b.piece.toUpperCase()] < C.VALUE[a.piece.toUpperCase()] ? b : a));
    const guarded = C.attacked(C.makeMove(after, least).board, m.to, "w");
    const lost = C.VALUE[mine] - (guarded ? C.VALUE[least.piece.toUpperCase()] : 0) - (m.capture ? C.VALUE[m.capture.toUpperCase()] : 0);
    if (lost < 100) return "";
    return `Careful! My ${C.NAMES[least.piece.toUpperCase()]} could take your ${C.NAMES[mine]} there.`;
  }

  const api = { LESSONS, position, play, outcome, ending, room, reply, hint, careful };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.LearnChessLogic = api;
})(typeof window !== "undefined" ? window : undefined);
