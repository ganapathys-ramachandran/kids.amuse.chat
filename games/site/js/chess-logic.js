// Pure chess logic for the Chess corner: rules (castling, en passant, promotion to a queen, check,
// checkmate, stalemate, simple draws), "meet the pieces" star hunts, mate-in-one puzzles, and Botty's
// moves (a small alpha-beta search). No DOM, no storage.
// Squares are 0..63: index = row * 8 + col, row 0 is rank 8 (Black's side), col 0 is the a-file.
// Pieces are letters: white "PNBRQK", black "pnbrqk", "" for empty.
(function (root) {
  "use strict";

  const KNIGHT = [[-2, -1], [-2, 1], [-1, -2], [-1, 2], [1, -2], [1, 2], [2, -1], [2, 1]];
  const DIAG = [[-1, -1], [-1, 1], [1, -1], [1, 1]];
  const LINE = [[-1, 0], [1, 0], [0, -1], [0, 1]];
  const ALL = DIAG.concat(LINE);
  const VALUE = { P: 100, N: 320, B: 330, R: 500, Q: 900, K: 0 };
  const NAMES = { P: "pawn", N: "knight", B: "bishop", R: "rook", Q: "queen", K: "king" };
  const MATE = 100000;
  const pick = (rand, n) => Math.min(n - 1, Math.floor(rand() * n));

  const colourOf = (p) => (!p ? "" : p === p.toUpperCase() ? "w" : "b");
  const other = (c) => (c === "w" ? "b" : "w");
  const sqName = (i) => "abcdefgh"[i % 8] + (8 - Math.floor(i / 8));
  const sqIndex = (name) => (8 - Number(name[1])) * 8 + "abcdefgh".indexOf(name[0]);
  const on = (r, c) => r >= 0 && r < 8 && c >= 0 && c < 8;

  function fromFEN(fen) {
    const [rows, turn = "w", castle = "-", ep = "-", half = "0", full = "1"] = fen.trim().split(/\s+/);
    const board = [];
    for (const ch of rows.split("/").join("")) {
      if (/\d/.test(ch)) for (let k = 0; k < Number(ch); k++) board.push("");
      else board.push(ch);
    }
    if (board.length !== 64) throw new Error("bad FEN: " + fen);
    return {
      board, turn,
      castle: { K: castle.includes("K"), Q: castle.includes("Q"), k: castle.includes("k"), q: castle.includes("q") },
      ep: ep === "-" ? -1 : sqIndex(ep), half: Number(half), full: Number(full),
    };
  }
  const START = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";

  // Is square sq attacked by any piece of colour `by`?
  function attacked(board, sq, by) {
    const r = Math.floor(sq / 8);
    const c = sq % 8;
    const is = (rr, cc, kinds) => {
      if (!on(rr, cc)) return false;
      const p = board[rr * 8 + cc];
      return p && colourOf(p) === by && kinds.includes(p.toUpperCase());
    };
    const dir = by === "w" ? 1 : -1; // a white pawn attacks from the row below
    if (is(r + dir, c - 1, "P") || is(r + dir, c + 1, "P")) return true;
    for (const [dr, dc] of KNIGHT) if (is(r + dr, c + dc, "N")) return true;
    for (const [dr, dc] of ALL) if (is(r + dr, c + dc, "K")) return true;
    for (const [dirs, kinds] of [[DIAG, "BQ"], [LINE, "RQ"]]) {
      for (const [dr, dc] of dirs) {
        let rr = r + dr;
        let cc = c + dc;
        while (on(rr, cc)) {
          const p = board[rr * 8 + cc];
          if (p) {
            if (colourOf(p) === by && kinds.includes(p.toUpperCase())) return true;
            break;
          }
          rr += dr;
          cc += dc;
        }
      }
    }
    return false;
  }

  const kingAt = (board, colour) => board.indexOf(colour === "w" ? "K" : "k");
  function inCheck(s, colour = s.turn) {
    const k = kingAt(s.board, colour);
    return k >= 0 && attacked(s.board, k, other(colour));
  }

  // Moves a piece could make, ignoring whether its own king is left in check.
  function pieceMoves(s, from) {
    const b = s.board;
    const p = b[from];
    if (!p) return [];
    const me = colourOf(p);
    const kind = p.toUpperCase();
    const r = Math.floor(from / 8);
    const c = from % 8;
    const out = [];
    const add = (to, extra) => out.push({ from, to, piece: p, capture: b[to] || "", ...extra });
    if (kind === "P") {
      const d = me === "w" ? -1 : 1;
      const last = me === "w" ? 0 : 7;
      const home = me === "w" ? 6 : 1;
      const promo = (to) => (Math.floor(to / 8) === last ? { promo: me === "w" ? "Q" : "q" } : {});
      const one = (r + d) * 8 + c;
      if (on(r + d, c) && !b[one]) {
        add(one, promo(one));
        const two = (r + 2 * d) * 8 + c;
        if (r === home && !b[two]) add(two, { double: true });
      }
      for (const dc of [-1, 1]) {
        if (!on(r + d, c + dc)) continue;
        const to = (r + d) * 8 + c + dc;
        if (b[to] && colourOf(b[to]) !== me) add(to, promo(to));
        else if (to === s.ep) out.push({ from, to, piece: p, capture: me === "w" ? "p" : "P", ep: true });
      }
      return out;
    }
    const steps = kind === "N" ? KNIGHT : kind === "K" ? ALL : kind === "B" ? DIAG : kind === "R" ? LINE : ALL;
    const slide = "BRQ".includes(kind);
    for (const [dr, dc] of steps) {
      let rr = r + dr;
      let cc = c + dc;
      while (on(rr, cc)) {
        const to = rr * 8 + cc;
        if (b[to] && colourOf(b[to]) === me) break;
        add(to);
        if (b[to] || !slide) break;
        rr += dr;
        cc += dc;
      }
    }
    if (kind === "K" && s.castle) {
      const row = me === "w" ? 7 : 0;
      const them = other(me);
      if (from === row * 8 + 4 && !attacked(b, from, them)) {
        const [kSide, qSide] = me === "w" ? ["K", "Q"] : ["k", "q"];
        const rook = me === "w" ? "R" : "r";
        if (s.castle[kSide] && b[row * 8 + 7] === rook && !b[row * 8 + 5] && !b[row * 8 + 6] &&
            !attacked(b, row * 8 + 5, them) && !attacked(b, row * 8 + 6, them)) add(row * 8 + 6, { castle: "king" });
        if (s.castle[qSide] && b[row * 8] === rook && !b[row * 8 + 1] && !b[row * 8 + 2] && !b[row * 8 + 3] &&
            !attacked(b, row * 8 + 3, them) && !attacked(b, row * 8 + 2, them)) add(row * 8 + 2, { castle: "queen" });
      }
    }
    return out;
  }

  function makeMove(s, m) {
    const b = s.board.slice();
    const me = colourOf(m.piece);
    b[m.to] = m.promo || m.piece;
    b[m.from] = "";
    if (m.ep) b[m.to + (me === "w" ? 8 : -8)] = "";
    if (m.castle) {
      const row = Math.floor(m.from / 8) * 8;
      if (m.castle === "king") [b[row + 5], b[row + 7]] = [b[row + 7], ""];
      else [b[row + 3], b[row]] = [b[row], ""];
    }
    const castle = { ...s.castle };
    const touch = (sq) => {
      if (sq === 60) castle.K = castle.Q = false;
      if (sq === 4) castle.k = castle.q = false;
      if (sq === 63) castle.K = false;
      if (sq === 56) castle.Q = false;
      if (sq === 7) castle.k = false;
      if (sq === 0) castle.q = false;
    };
    touch(m.from);
    touch(m.to);
    return {
      board: b, turn: other(s.turn), castle,
      ep: m.double ? (m.from + m.to) / 2 : -1,
      half: m.piece.toUpperCase() === "P" || m.capture ? 0 : s.half + 1,
      full: s.full + (s.turn === "b" ? 1 : 0),
    };
  }

  // Every legal move for the side to move. (With no king on the board, as in "meet the pieces",
  // there is no check to worry about.)
  function legalMoves(s) {
    const out = [];
    const hasKing = kingAt(s.board, s.turn) >= 0;
    for (let i = 0; i < 64; i++) {
      if (colourOf(s.board[i]) !== s.turn) continue;
      for (const m of pieceMoves(s, i)) {
        if (!hasKing || !inCheck(makeMove(s, m), s.turn)) out.push(m);
      }
    }
    return out;
  }

  // Why this piece can't move, or can't go to that square, in a child's words; "" if the rules of the piece itself forbid it, or if it can.
  function whyNot(s, from, to = -1) {
    const name = NAMES[s.board[from].toUpperCase()];
    const there = (list) => list.some((m) => m.from === from && (to < 0 || m.to === to));
    if (there(legalMoves(s))) return "";
    if (!there(pieceMoves(s, from))) return to < 0 ? `That ${name} can't move right now: something is in its way.` : "";
    if (name === "king") return to < 0 ? "Your king has no safe square to go to. Try another piece." : "Not there! Your king would be in danger. ⚠️";
    if (inCheck(s)) return `Check! That ${to < 0 ? `${name} can't help` : "doesn't help"}. Move the king, block the way, or take the attacker.`;
    return `That ${name} is guarding your king! 🛡️ ${to < 0 ? "If it moves" : "If it goes there"}, the king is in danger.`;
  }

  // What to say when a tap does nothing, so that nobody is left wondering. from: the piece that's picked, or -1.
  function nudge(s, from, to) {
    const there = s.board[to];
    const mine = s.turn === "w" ? "white" : "black";
    if (from >= 0) return `Your ${NAMES[s.board[from].toUpperCase()]} can't go there. The squares with a dot or a red edge are open to it.`;
    if (there) return `That ${NAMES[there.toUpperCase()]} isn't yours. You play the ${mine} ones: tap one of those first.`;
    return `First tap one of your ${mine} pieces. Then tap where it should go.`;
  }

  function insufficient(board) {
    const left = board.filter((p) => p && p.toUpperCase() !== "K").map((p) => p.toUpperCase());
    return left.length === 0 || (left.length === 1 && "NB".includes(left[0]));
  }

  // "play", "checkmate", "stalemate" or "draw" (50 moves without a capture or pawn move, or too few pieces).
  function status(s) {
    if (!legalMoves(s).length) return inCheck(s) ? "checkmate" : "stalemate";
    if (s.half >= 100 || insufficient(s.board)) return "draw";
    return "play";
  }

  const describe = (m) => `${NAMES[m.piece.toUpperCase()]} ${sqName(m.from)} → ${sqName(m.to)}${m.capture ? `, takes the ${NAMES[m.capture.toUpperCase()]}` : ""}${m.promo ? ", becomes a queen!" : ""}${m.castle ? " (castling!)" : ""}`;

  /* ---------- Meet the pieces ---------- */

  const TIPS = {
    R: "The rook slides in straight lines: up, down, left and right, as far as it likes.",
    B: "The bishop slides diagonally, as far as it likes. It always stays on its own colour!",
    Q: "The queen is the strongest: straight lines and diagonals, as far as she likes.",
    N: "The knight jumps in an L: two squares one way, then one square to the side. It can hop over things!",
    K: "The king moves one square in any direction. Slow, but very important.",
    P: "The pawn walks straight forward one square (two on its very first move). It captures diagonally.",
  };

  // One white piece and some stars it can reach (stars sit on squares from a random walk, so every
  // hunt can be finished).
  function starHunt(kind, rand, count = 3) {
    for (;;) {
      const board = Array(64).fill("");
      const start = kind === "P" ? 48 + pick(rand, 8) : pick(rand, 64);
      board[start] = kind;
      let s = { board, turn: "w", castle: null, ep: -1, half: 0, full: 1 };
      const walk = [];
      let at = start;
      for (let step = 0; step < 12 && walk.length < count * 2; step++) {
        const moves = pieceMoves(s, at).filter((m) => !(kind === "P" && Math.floor(m.to / 8) === 0));
        if (!moves.length) break;
        const m = moves[pick(rand, moves.length)];
        at = m.to;
        if (at !== start && !walk.includes(at)) walk.push(at);
        s = { ...s, board: s.board.map((p, i) => (i === at ? kind : i === m.from ? "" : p)) };
      }
      if (walk.length < count) continue;
      const stars = [];
      while (stars.length < count) {
        const k = walk.length - 1 - pick(rand, Math.min(walk.length, count * 2));
        if (!stars.includes(walk[k])) stars.push(walk[k]);
      }
      return { kind, start, stars };
    }
  }

  /* ---------- Mate in one ---------- */

  // Ours, easiest first. Each has exactly one answer, so the hint always fits (tested).
  const PUZZLES = Object.freeze([
    { fen: "4k3/8/4K3/8/8/8/8/7R w - - 0 1", tip: "The kings face each other. Can your rook reach the back row?" },
    { fen: "8/8/8/5K1k/8/8/8/R7 w - - 0 1", tip: "The same trick, turned on its side. Slide to the edge!" },
    { fen: "4k3/8/4K3/8/2Q5/8/8/8 w - - 0 1", tip: "Your king guards the squares in front of Black's king." },
    { fen: "7k/8/5K2/8/8/8/6Q1/8 w - - 0 1", tip: "Put the queen right next to Black's king, where your king guards her." },
    { fen: "7Q/8/8/8/8/2K5/8/2k5 w - - 0 1", tip: "The queen can slide a long way. Which row is the king stuck on?" },
    { fen: "8/8/8/8/8/2K5/4Q3/k7 w - - 0 1", tip: "Very close, but safe: your king must be able to guard her." },
    { fen: "k7/8/K7/8/8/8/8/2Q5 w - - 0 1", tip: "Use the back row. A quiet move could leave Black stuck, and that's a draw!" },
    { fen: "6k1/5ppp/8/8/8/8/8/R5K1 w - - 0 1", tip: "Black's own pawns are in the way of the king. A back-row trick!" },
    { fen: "6k1/5ppp/8/8/8/8/8/3Q2K1 w - - 0 1", tip: "Same trick, now with the queen." },
    { fen: "3r2k1/5ppp/8/8/8/8/8/3R2K1 w - - 0 1", tip: "A rook is guarding the back row. Can you take it?" },
    { fen: "6k1/6p1/6P1/8/8/8/8/1R4K1 w - - 0 1", tip: "Your little pawn guards two squares. Now the back row!" },
    { fen: "7k/8/8/8/8/2K5/6R1/R7 w - - 0 1", tip: "Two rooks side by side make a ladder." },
    { fen: "k7/7R/8/8/8/2K5/8/6R1 w - - 0 1", tip: "One rook already guards a row. Bring the other one in!" },
    { fen: "8/8/8/8/k7/8/1R6/2R4K w - - 0 1", tip: "The ladder again, but this time it goes up and down." },
    { fen: "6k1/Q7/5P2/8/8/8/8/2K5 w - - 0 1", tip: "The queen needs a friend to guard her. Is a pawn enough? Yes!" },
    { fen: "5rk1/5p1p/5P1Q/8/8/8/8/6K1 w - - 0 1", tip: "Queen and pawn are a good team. Look right next to the king." },
    { fen: "5rk1/5pp1/8/7Q/8/3B4/8/6K1 w - - 0 1", tip: "The bishop can guard a square right next to Black's king." },
    { fen: "5rk1/5p1p/8/6N1/8/3Q4/8/6K1 w - - 0 1", tip: "The knight guards a square near the king. Who goes there?" },
    { fen: "3rkr2/8/1Q6/8/8/8/8/6K1 w - - 0 1", tip: "Black's rooks stand in their own king's way. Come from the front!" },
    { fen: "6k1/5p1p/8/8/8/8/1B6/3R2K1 w - - 0 1", tip: "The bishop far away guards the king's only way out." },
    { fen: "7k/1R6/5N2/8/8/8/8/6K1 w - - 0 1", tip: "The knight guards two squares by the king. The rook does the rest." },
    { fen: "8/4N1pk/8/8/8/3R4/8/6K1 w - - 0 1", tip: "The knight has shut two doors. Which way can the rook come in?" },
    { fen: "6rk/6pp/8/6N1/8/8/8/K7 w - - 0 1", tip: "Black's king is boxed in by its own pieces. Which piece can jump?" },
    { fen: "k1K5/p7/8/3N4/8/8/8/8 w - - 0 1", tip: "The king is in the corner, with its own pawn in the way. Jump!" },
    { fen: "6bk/7p/8/8/8/8/3B4/6K1 w - - 0 1", tip: "Black's king has no room at all. Any check will do!" },
    { fen: "7k/8/6K1/8/2B5/8/3B4/8 w - - 0 1", tip: "One bishop shuts the door. The other one says check." },
    { fen: "k7/2P5/1K6/8/8/8/8/8 w - - 0 1", tip: "A pawn that reaches the end becomes a queen…" },
    { fen: "3r2k1/2P2ppp/8/8/8/8/8/6K1 w - - 0 1", tip: "A pawn takes sideways. Look who is standing on the last row!" },
    { fen: "6bk/8/6PK/8/8/8/8/8 w - - 0 1", tip: "Even the smallest piece can win the game." },
    { fen: "8/3N4/p7/k7/8/K7/1P6/5B2 w - - 0 1", tip: "A pawn's very first move can be a big one." },
  ]);
  const matingMoves = (s) => legalMoves(s).filter((m) => status(makeMove(s, m)) === "checkmate");

  /* ---------- Botty ---------- */

  function evaluate(board) {
    let score = 0;
    for (let i = 0; i < 64; i++) {
      const p = board[i];
      if (!p) continue;
      const k = p.toUpperCase();
      const r = Math.floor(i / 8);
      const c = i % 8;
      let v = VALUE[k];
      const centre = 7 - Math.abs(3.5 - r) - Math.abs(3.5 - c);
      if (k === "N" || k === "B") v += centre * 4;
      if (k === "P") v += (colourOf(p) === "w" ? 6 - r : r - 1) * 6 + (c > 1 && c < 6 ? 4 : 0);
      if (k === "Q") v += centre;
      score += colourOf(p) === "w" ? v : -v;
    }
    return score;
  }

  function order(moves) {
    return moves.sort((a, b) => (b.capture ? VALUE[b.capture.toUpperCase()] * 10 - VALUE[b.piece.toUpperCase()] : 0) + (b.promo ? 800 : 0)
      - ((a.capture ? VALUE[a.capture.toUpperCase()] * 10 - VALUE[a.piece.toUpperCase()] : 0) + (a.promo ? 800 : 0)));
  }

  // Let every exchange finish before counting the pieces, or a queen that takes a guarded pawn looks clever.
  function settled(s, alpha, beta) {
    const now = (s.turn === "w" ? 1 : -1) * evaluate(s.board);
    if (now >= beta) return now;
    let best = now;
    for (const m of order(legalMoves(s).filter((x) => x.capture))) {
      const v = -settled(makeMove(s, m), -beta, -Math.max(alpha, best));
      if (v > best) best = v;
      if (best >= beta) break;
    }
    return best;
  }

  // Score for the side to move (negamax with alpha-beta). leaf: how to judge the place where the looking ahead stops.
  function search(s, depth, alpha, beta, ply, leaf = null) {
    const moves = legalMoves(s);
    if (!moves.length) return inCheck(s) ? -MATE + ply : 0;
    if (s.half >= 100 || insufficient(s.board)) return 0;
    if (depth === 0 && leaf) return leaf(s, alpha, beta);
    if (depth === 0) return (s.turn === "w" ? 1 : -1) * evaluate(s.board);
    let best = -Infinity;
    for (const m of order(moves)) {
      const v = -search(makeMove(s, m), depth - 1, -beta, -alpha, ply + 1, leaf);
      if (v > best) best = v;
      if (v > alpha) alpha = v;
      if (alpha >= beta) break;
    }
    return best;
  }

  const BOTTIES = Object.freeze({ gentle: { depth: 1, slack: 120, label: "🌱 Gentle Botty", short: "🌱 Gentle" }, clever: { depth: 3, slack: 0, label: "🤖 Clever Botty", short: "🤖 Clever" } });

  // Botty's move. Gentle Botty looks one move ahead and picks among the good-enough moves (so it
  // makes friendly mistakes, but always takes a checkmate); Clever Botty looks three moves ahead.
  function bottyMove(s, level, rand) {
    const B = BOTTIES[level] || BOTTIES.gentle;
    const moves = order(legalMoves(s));
    if (!moves.length) return null;
    const scored = moves.map((m) => ({ m, v: -search(makeMove(s, m), B.depth - 1, -Infinity, Infinity, 1) }));
    const top = Math.max(...scored.map((x) => x.v));
    if (top > MATE / 2) return scored.find((x) => x.v === top).m;
    const fine = scored.filter((x) => x.v >= top - B.slack);
    return fine[pick(rand, fine.length)].m;
  }

  // What to suggest to a child: a move that is about as good as the best, and of those the one a teacher would show first
  // (the middle of the board, new pieces into the game, castling; not the queen too early, nor a pawn at the edge).
  function advice(s) {
    const scored = legalMoves(s).map((m) => ({ m, v: -search(makeMove(s, m), 1, -Infinity, Infinity, 1, settled) }));
    if (!scored.length) return null;
    const top = Math.max(...scored.map((x) => x.v));
    const home = s.turn === "w" ? 7 : 0;
    const lesson = ({ from, to, piece, castle }) => {
      const k = piece.toUpperCase();
      const c = to % 8;
      if (castle) return 80;
      if (k === "P") return (c === 3 || c === 4) && Math.abs(from - to) === 16 ? 60 : c < 2 || c > 5 ? -20 : 0;
      if (k === "N" || k === "B") return Math.floor(from / 8) === home ? 50 : 0;
      return s.full < 9 ? -50 : 0;
    };
    const near = scored.filter((x) => (top > MATE / 2 ? x.v === top : x.v >= top - 40));
    return near.reduce((a, b) => (b.v + lesson(b.m) > a.v + lesson(a.m) ? b : a)).m;
  }

  const api = {
    START, VALUE, NAMES, TIPS, PUZZLES, BOTTIES, MATE, colourOf, other, sqName, sqIndex, fromFEN, attacked, inCheck,
    pieceMoves, makeMove, legalMoves, whyNot, nudge, status, describe, starHunt, matingMoves, evaluate, search, bottyMove, advice,
  };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.ChessLogic = api;
})(typeof window !== "undefined" ? window : undefined);
