// The chess board on the page, for Chess and for Learn chess: 64 buttons, the pieces, the marks on them, and dragging.
// The rules are in chess-logic.js; whose turn it is and what a tap means belong to the game that uses the board.
(function (root) {
  "use strict";
  const C = root.ChessLogic;
  const { el } = root.GamesUI;
  const GLYPH = { K: "♚", Q: "♛", R: "♜", B: "♝", N: "♞", P: "♟" };

  // stage: where a dragged piece floats. canLift(i): may this piece be dragged now? tap(i): a square was tapped, or a piece was dropped on it.
  function create({ stage, canLift, tap }) {
    const board = root.GamesUI.boardKeys(el("div", { className: "chess", role: "group", "aria-label": "Chess board" }));
    let view = null; // what is on the board now
    let drag = null; // the finger that carries a piece
    let dropped = false; // the click after a drag is not a tap
    const squares = Array.from({ length: 64 }, (_, i) => {
      const b = el("button", { type: "button", className: `cb ${(Math.floor(i / 8) + (i % 8)) % 2 ? "dark" : "light"}`, "data-i": String(i) });
      b.addEventListener("click", (e) => {
        if (!e.detail || !dropped) tap(i);
        dropped = false;
      });
      return b;
    });
    board.append(...squares);

    // state: a ChessLogic position; selected, last (a move), stars (squares), look (a glowing square, or -1), check (show a king in check?)
    function draw(next) {
      view = next;
      const { state, selected, last, stars, look, check } = view;
      const targets = new Map(selected >= 0 ? C.legalMoves(state).filter((m) => m.from === selected).map((m) => [m.to, m]) : []);
      const king = check && C.inCheck(state) ? state.board.indexOf(state.turn === "w" ? "K" : "k") : -1;
      squares.forEach((b, i) => {
        const p = state.board[i];
        const cls = [`cb ${(Math.floor(i / 8) + (i % 8)) % 2 ? "dark" : "light"}`];
        if (p) cls.push(C.colourOf(p) === "w" ? "pw" : "pb");
        if (i === selected) cls.push("sel");
        if (drag && drag.ghost && i === drag.from) cls.push("lifted");
        if (targets.has(i)) cls.push(p || targets.get(i).ep ? "hit" : "dot");
        if (last && (i === last.from || i === last.to)) cls.push("last");
        if (i === king) cls.push("check");
        if (stars.includes(i)) cls.push("star");
        if (i === look) cls.push("look");
        b.className = cls.join(" ");
        b.textContent = p ? GLYPH[p.toUpperCase()] + "\uFE0E" : stars.includes(i) ? "⭐" : "";
        const name = p ? `${C.colourOf(p) === "w" ? "white" : "black"} ${C.NAMES[p.toUpperCase()]}` : stars.includes(i) ? "a star" : "empty";
        b.setAttribute("aria-label", `${C.sqName(i)}: ${name}${targets.has(i) ? ", you can move here" : ""}`);
      });
    }

    /* ---------- Dragging: the same as tapping the piece, then the square where it lands ---------- */

    const squareAt = (e) => squares.indexOf(document.elementFromPoint(e.clientX, e.clientY));
    const EVENTS = ["pointermove", "pointerup", "pointercancel"];
    board.addEventListener("pointerdown", (e) => {
      dropped = false;
      const i = squareAt(e);
      if (drag || i < 0 || e.button > 0 || !canLift(i)) return;
      drag = { id: e.pointerId, from: i, x: e.clientX, y: e.clientY, ghost: null };
      for (const ev of EVENTS) document.addEventListener(ev, carry); // on the whole page: a mouse may leave the board and come back
    });
    function carry(e) {
      if (e.pointerId !== drag.id) return;
      const side = squares[0].offsetWidth;
      if (e.type === "pointermove") {
        if (!drag.ghost) {
          if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < side / 3) return; // a finger that shakes while it taps
          const { from } = drag;
          if (view.selected !== from) tap(from);
          drag.ghost = el("span", { className: `cb ${C.colourOf(view.state.board[from]) === "w" ? "pw" : "pb"} ghost-piece`, "aria-hidden": "true", textContent: squares[from].textContent });
          drag.ghost.style.width = `${side}px`;
          stage.append(drag.ghost);
          draw(view);
        }
        drag.ghost.style.left = `${e.clientX - side / 2}px`;
        drag.ghost.style.top = `${e.clientY - side * (e.pointerType === "touch" ? 0.9 : 0.5)}px`; // a finger would hide it
        return;
      }
      for (const ev of EVENTS) document.removeEventListener(ev, carry);
      const { from, ghost } = drag;
      drag = null;
      if (!ghost) return; // a tap: its click comes next
      ghost.remove();
      draw(view);
      dropped = true;
      const to = squareAt(e);
      if (e.type === "pointerup" && to >= 0 && to !== from && view.selected === from) tap(to);
    }
    return { board, draw };
  }

  root.ChessBoard = { create };
})(typeof window !== "undefined" ? window : undefined);
