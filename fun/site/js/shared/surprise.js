// 🎲 Surprise me, on the front pages of Fun and Games: opens one of the cards, for a child who can't decide or can't read the cards yet.
// It taps the card itself, so it only goes where the page already leads. Without JavaScript there is no button.
(function (root) {
  "use strict";

  const doc = root.document;
  const row = doc.querySelector(".jump");
  // Feelings is for when somebody needs it, not for a throw of the dice.
  const cards = [...doc.querySelectorAll("a.corner")].filter((card) => card.querySelector(".corner-name").textContent !== "Feelings");
  if (!row || cards.length < 2) return;

  let last = null; // coming back to this page and trying again gives another one
  const dice = doc.createElement("span");
  dice.setAttribute("aria-hidden", "true");
  dice.textContent = "🎲";
  const button = doc.createElement("button");
  button.type = "button";
  button.className = "surprise";
  button.append(dice, " Surprise me");
  button.addEventListener("click", () => {
    const others = cards.filter((card) => card !== last);
    last = others[Math.floor(Math.random() * others.length)];
    last.click();
  });
  row.prepend(button);
})(window);
