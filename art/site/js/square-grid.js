// Ten by ten squares to tap or slide over, for Colour by number and for hiding a picture of your own. on.start() comes when a finger
// (or a key) goes down, then on.square(i, sliding) for every square it meets. A quick finger jumps, so the places in between count, too.
(function (root) {
  "use strict";
  const doc = root.document;
  const SIDE = 10;

  function squareGrid(label, on) {
    const board = doc.createElement("div");
    board.className = "number-pad";
    board.setAttribute("role", "group");
    board.setAttribute("aria-label", label);
    const cells = Array.from({ length: SIDE * SIDE }, (_, i) => {
      const c = doc.createElement("button");
      c.type = "button";
      c.className = "number-cell";
      c.tabIndex = i ? -1 : 0;
      return c;
    });
    board.append(...cells);
    let last = null; // where a sliding finger was
    const under = (x, y) => cells.indexOf(doc.elementFromPoint(x, y));
    board.addEventListener("pointerdown", (e) => {
      const i = under(e.clientX, e.clientY);
      if (i < 0) return;
      if (e.pointerId !== undefined && e.target.hasPointerCapture && e.target.hasPointerCapture(e.pointerId)) e.target.releasePointerCapture(e.pointerId);
      last = [e.clientX, e.clientY];
      on.start();
      on.square(i, false);
    });
    root.addEventListener("pointermove", (e) => {
      if (!last) return;
      const [x, y] = last;
      const steps = Math.ceil(Math.hypot(e.clientX - x, e.clientY - y) / 8);
      for (let s = 1; s <= steps; s++) {
        const i = under(x + ((e.clientX - x) * s) / steps, y + ((e.clientY - y) * s) / steps);
        if (i >= 0) on.square(i, true);
      }
      last = [e.clientX, e.clientY];
    });
    for (const end of ["pointerup", "pointercancel"]) root.addEventListener(end, () => { last = null; });
    // Keys: one stop for Tab, arrows inside, Enter or Space colours.
    board.addEventListener("click", (e) => {
      if (e.detail !== 0 || !cells.includes(e.target)) return;
      on.start();
      on.square(cells.indexOf(e.target), false);
    });
    board.addEventListener("keydown", (e) => {
      const i = cells.indexOf(e.target);
      const to = { ArrowLeft: i % SIDE ? i - 1 : i, ArrowRight: i % SIDE < SIDE - 1 ? i + 1 : i, ArrowUp: i - SIDE, ArrowDown: i + SIDE }[e.key];
      if (i < 0 || to === undefined) return;
      e.preventDefault();
      if (!cells[to]) return;
      cells[i].tabIndex = -1;
      cells[to].tabIndex = 0;
      cells[to].focus();
    });
    return { board, cells };
  }
  root.SquareGrid = { SIDE, squareGrid };
})(typeof window !== "undefined" ? window : undefined);
