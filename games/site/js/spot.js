// Spot the AI: read a picture description, guess "real photo" or "AI-made", then hear Vadai's clue.
// The rounds are data, written in games/content/data/spot-the-ai.md.
(function (root) {
  "use strict";
  const G = root.GamesLogic;
  const { el, rand, say } = root.GamesUI;
  const ROWS = (root.AmuseData && root.AmuseData["spot-the-ai"]) || [];
  const ROUNDS = 8;

  const stage = document.getElementById("game");
  const count = el("p", { className: "tally", "aria-live": "polite" });
  const picture = el("p", { className: "picture" });
  const line = el("p", { className: "bot-line", "aria-live": "polite" });
  const real = el("button", { type: "button", className: "btn", textContent: "📷 Real photo" });
  const ai = el("button", { type: "button", className: "btn", textContent: "🤖 AI-made" });
  const next = el("button", { type: "button", className: "btn ghost", textContent: "Next picture ▶", hidden: true });
  const again = el("button", { type: "button", className: "btn", textContent: "Play again 🔄", hidden: true });
  let rounds = [];
  let at = 0;
  let score = 0;

  function show() {
    const r = rounds[at];
    count.textContent = `Picture ${at + 1} of ${rounds.length} · ${score} right`;
    picture.textContent = r.picture;
    line.textContent = "Real photo, or made by AI? 🕵️";
    real.hidden = ai.hidden = false;
    real.disabled = ai.disabled = false;
    next.hidden = true;
  }

  function guess(answer) {
    const r = rounds[at];
    const right = G.spotRight(r, answer);
    if (right) score += 1;
    real.disabled = ai.disabled = true;
    count.textContent = `Picture ${at + 1} of ${rounds.length} · ${score} right`;
    say(line, `${right ? "✅ Right!" : "❌ Not quite."} It's ${r.answer === "ai" ? "AI-made" : "a real photo"}. ${r.clue}`);
    if (at + 1 < rounds.length) next.hidden = false;
    else finish();
  }

  function finish() {
    if (score * 2 >= rounds.length) root.GamesUI.celebrate();
    const msg = score === rounds.length ? "Detective of the year! 🏆" : score >= rounds.length - 2 ? "Super sleuthing! 🕵️" : "Good try! The clues get easier with practice.";
    count.textContent = `Done: ${score} of ${rounds.length} right. ${msg}`;
    again.hidden = false;
  }

  function start() {
    rounds = G.spotRounds(ROWS, ROUNDS, rand);
    at = 0;
    score = 0;
    again.hidden = true;
    show();
  }

  real.addEventListener("click", () => guess("real"));
  ai.addEventListener("click", () => guess("ai"));
  next.addEventListener("click", () => {
    at += 1;
    show();
  });
  again.addEventListener("click", start);
  stage.replaceChildren(count, picture, el("div", { className: "row-buttons" }, real, ai), line, el("div", { className: "row-buttons" }, next, again),
    el("p", { className: "hint", textContent: "Tip: AI keeps getting better, so if a picture surprises you, ask a grown-up before you believe it or share it." }));
  start();
  root.SpotGame = { rounds: () => rounds, at: () => at, score: () => score }; // read-only hooks for tests
})(typeof window !== "undefined" ? window : undefined);
