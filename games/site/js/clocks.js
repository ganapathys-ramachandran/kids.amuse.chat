// What time is it there?: it's some time here, so what is it over there? Beginner asks what people are doing, Intermediate the
// clock, Advanced the day as well. The questions come from timezones.js, which asks the device itself about every time zone.
(function (root) {
  "use strict";
  const { el, rand, say, inSight } = root.GamesUI;
  const Z = root.AmuseZones;
  const LEVELS = { Beginner: ["doing"], Intermediate: ["time"], Advanced: ["day", "time"] };
  const ROUNDS = 6;

  const stage = document.getElementById("game");
  const count = el("p", { className: "tally", "aria-live": "polite" });
  const places = el("div", { className: "zones" });
  const ask = el("p", { className: "zone-ask" });
  const choices = el("div", { className: "zone-choices" });
  const line = el("p", { className: "bot-line", "aria-live": "polite" });
  const next = el("button", { type: "button", className: "btn", hidden: true });
  const levels = Object.keys(LEVELS).map((name) => {
    const b = el("button", { type: "button", className: "btn small", textContent: name });
    b.addEventListener("click", () => { level = name; begin(); });
    return b;
  });
  let level = "Beginner";
  let at = 0;
  let first = 0; // right at the first tap
  let round = null;

  const place = (p, time) => el("p", { className: "zone" }, el("span", { className: "zone-picture", "aria-hidden": "true", textContent: p.emoji }), el("span", { textContent: p.name }), el("strong", { textContent: time }));
  function show() {
    const kinds = LEVELS[level];
    round = Z.round(kinds[at % kinds.length], rand);
    let missed = false;
    count.textContent = `Question ${at + 1} of ${ROUNDS}`;
    places.replaceChildren(place(round.here, round.now), place(round.there, "❓"));
    ask.textContent = round.ask;
    line.textContent = "The sun can't be everywhere at once! 🌍";
    next.hidden = true;
    choices.replaceChildren(...round.options.map((text, i) => {
      const b = el("button", { type: "button", className: "zone-pick", textContent: text });
      b.addEventListener("click", () => {
        if (i !== round.answer) {
          missed = true;
          b.disabled = true;
          return say(line, `Not quite. ${round.tips[i]} 🔍`);
        }
        if (!missed) first += 1;
        for (const other of choices.children) other.disabled = true;
        b.classList.add("right");
        places.lastChild.replaceWith(place(round.there, round.then));
        const last = at === ROUNDS - 1;
        say(line, `✅ Yes! ${round.why}${last ? ` ${first} of ${ROUNDS} at the first tap! 🎉` : ""}`);
        root.GamesUI.celebrate({ small: !last });
        next.textContent = last ? "Play again 🔄" : "Next ▶";
        next.hidden = false;
        inSight(next);
      });
      return b;
    }));
  }
  function begin() {
    at = first = 0;
    levels.forEach((b, i) => {
      const on = Object.keys(LEVELS)[i] === level;
      b.className = `btn small${on ? "" : " ghost"}`;
      b.setAttribute("aria-pressed", String(on));
    });
    show();
  }
  next.addEventListener("click", () => {
    at += 1;
    if (at < ROUNDS) show();
    else begin();
  });

  stage.replaceChildren(el("div", { className: "row-buttons levels", role: "group", "aria-label": "Level" }, ...levels), count, el("div", { className: "zone-board" }, places, ask, choices), line, el("div", { className: "row-buttons" }, next));
  begin();
  root.ClocksGame = { round: () => round, at: () => at }; // read-only hooks for tests
})(typeof window !== "undefined" ? window : undefined);
