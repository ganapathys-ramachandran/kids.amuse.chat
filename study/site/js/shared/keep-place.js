// Keeps a keyboard's place in a game (shared/js/, copied into each part that lists it in shared.txt). Used by every game in the
// Games corner and by the cards inside the lessons. Works by itself: a page only has to load it.
(function (root) {
  "use strict";

  // Played with keys or a screen reader, a pressed button often goes away or is switched off (a used letter, Start, an answer).
  // Then the browser forgets the place and starts again from the top of the page. So after a press by key (such a click has no
  // `detail`) the focus goes to: the same button if it is back, a neighbour, a button that has just come, or whatever is near.
  function keepPlace(place, inside) {
    let watching = 0;
    const ready = (root) => [...root.querySelectorAll("button")].filter((b) => !b.disabled && b.getClientRects().length);
    place.addEventListener("click", (e) => {
      const pressed = e.target.closest && e.target.closest("button");
      clearInterval(watching);
      const stage = pressed && inside ? pressed.closest(inside) : place; // never on to another card further up the chat
      if (!pressed || !stage || e.detail) return;
      const name = pressed.textContent;
      const start = !!pressed.closest(".play-cover"); // Start: the arrow keys play now, and Start gets the focus back at the end
      const around = [];
      for (let n = pressed.parentElement; n && stage.contains(n); n = n.parentElement) around.push(n);
      const at = [...around[0].querySelectorAll("button")].indexOf(pressed);
      const before = new Set(ready(stage));
      let ticks = 0;
      const look = () => {
        const now = document.activeElement;
        ticks++;
        if (now === pressed && ready(stage).includes(pressed)) return ticks > 10 ? clearInterval(watching) : undefined; // still there; it may yet go
        if (now && now !== document.body && now !== pressed) return clearInterval(watching); // somebody has moved on
        if (ready(stage).includes(pressed)) return pressed.focus({ preventScroll: true });
        if (start) return undefined;
        const beside = ready(around[0]);
        const fresh = ready(stage).filter((b) => !before.has(b));
        const all = [...around[0].querySelectorAll("button")];
        const next = beside.find((b) => b.textContent === name) || beside.find((b) => all.indexOf(b) >= at) || beside[0]
          || fresh.find((b) => b.textContent === name) || fresh[0]
          || (ticks > 10 ? around.filter((n) => n.isConnected).map(ready).find((list) => list.length) || [] : [])[0];
        if (next) next.focus({ preventScroll: true });
        return undefined;
      };
      watching = setInterval(look, 150);
      setTimeout(look, 0);
    }, true);
  }

  const game = root.document.getElementById("game");
  const log = root.document.getElementById("log");
  if (game) keepPlace(game);
  if (log) keepPlace(log, ".widget"); // in a lesson each card is a game of its own
})(window);
