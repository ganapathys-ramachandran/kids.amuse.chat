// Small helpers shared by the Games corner pages. DOM is built with createElement/textContent only.
// No storage: scores live only while the page is open.
(function (root) {
  "use strict";

  function el(tag, props, ...children) {
    const node = document.createElement(tag);
    if (props) {
      for (const [k, v] of Object.entries(props)) {
        if (k.startsWith("aria-") || k.startsWith("data-") || k === "role") node.setAttribute(k, v);
        else node[k] = v;
      }
    }
    for (const c of children) if (c != null) node.append(c);
    return node;
  }

  // Tests can make the randomness repeatable by setting window.IdlyRandom before the game loads.
  const rand = () => (typeof root.IdlyRandom === "function" ? root.IdlyRandom() : Math.random());

  const reduceMotion = !!(root.matchMedia && root.matchMedia("(prefers-reduced-motion: reduce)").matches);
  const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, reduceMotion ? 0 : ms));

  const starsText = (n) => (n > 0 ? "⭐".repeat(n) + "☆".repeat(3 - n) : "");

  // Replace a line's text and replay its little "pop" animation.
  function say(line, text) {
    line.textContent = text;
    line.classList.remove("pop");
    void line.offsetWidth;
    line.classList.add("pop");
  }

  root.GamesUI = { el, rand, sleep, starsText, say };
})(typeof window !== "undefined" ? window : undefined);
