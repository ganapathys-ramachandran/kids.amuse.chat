// Presses buttons by key in each card of a lesson, and checks that the focus always stays inside the card.
// Used by lesson-tests.js, coding-tests.js and dom-tests.js. (b.click() is what a key does: a click with no `detail`.)
window.keepsItsPlace = async function (names) {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const log = document.getElementById("log");
  for (const name of names) {
    const card = window.IdlyGames[name]({});
    if (!card || !card.classList || !card.classList.contains("widget")) continue;
    log.append(card);
    const usable = () => [...card.querySelectorAll("button")].filter((b) => !b.disabled && b.getClientRects().length);
    const pressed = new Set();
    for (let i = 0; i < 6; i++) {
      const b = usable().find((x) => !pressed.has(x.textContent)) || usable()[0];
      if (!b) break;
      const words = b.textContent;
      pressed.add(words);
      b.focus();
      b.click();
      const end = Date.now() + 12000;
      await sleep(20);
      while (!usable().includes(document.activeElement)) {
        if (Date.now() > end) throw new Error(`${name}: after "${words}" the focus is on ${document.activeElement.outerHTML.slice(0, 60)}`);
        await sleep(25);
      }
    }
    document.activeElement.blur();
    card.remove();
  }
};
