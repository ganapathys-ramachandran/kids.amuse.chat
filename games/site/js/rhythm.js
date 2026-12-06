// Rhythm copycat: Botty plays a beat, you tap it back. Each round adds a beat.
(function (root) {
  "use strict";
  const G = root.GamesLogic;
  const { el, rand, sleep, say } = root.GamesUI;
  const drums = root.AmuseDrums;
  const LABELS = { kick: "🥁 Boom", snare: "🪘 Tak", hat: "🔔 Tss", clap: "👏 Clap" };

  const stage = document.getElementById("game");
  const tally = el("p", { className: "tally", "aria-live": "polite" });
  const line = el("p", { className: "bot-line", "aria-live": "polite" });
  const listen = el("button", { type: "button", className: "btn", textContent: "▶ Listen to Botty" });
  const pads = {};
  for (const id of G.PADS) {
    const b = el("button", { type: "button", className: `pad pad-${id}`, textContent: LABELS[id], "aria-label": `${LABELS[id].split(" ")[1]} drum` });
    b.addEventListener("click", () => tap(id));
    pads[id] = b;
  }
  let level = 1;
  let best = 0;
  let pattern = [];
  let taps = [];
  let phase = "ready"; // ready -> playing -> yours -> ready

  function lockPads(locked) {
    for (const b of Object.values(pads)) b.disabled = locked;
  }

  function light(id) {
    const b = pads[id];
    b.classList.remove("lit");
    void b.offsetWidth;
    b.classList.add("lit");
  }

  async function play() {
    if (phase === "playing") return;
    phase = "playing";
    taps = [];
    listen.disabled = true;
    lockPads(true);
    line.textContent = `Listen… ${pattern.length} beats 👂`;
    await sleep(400);
    for (const id of pattern) {
      drums.hit(id);
      light(id);
      await sleep(520);
    }
    phase = "yours";
    listen.disabled = false;
    lockPads(false);
    say(line, "Your turn! Tap it back. 👆");
  }

  function tap(id) {
    drums.hit(id);
    light(id);
    if (phase !== "yours") return; // free play between rounds
    taps.push(id);
    const r = G.checkTaps(pattern, taps);
    if (r === "wrong") {
      phase = "ready";
      say(line, `Oops! It went: ${pattern.map((p) => LABELS[p].split(" ")[0]).join(" ")}. Listen again and try once more.`);
      taps = [];
    } else if (r === "done") {
      best = Math.max(best, level);
      phase = "ready";
      root.GamesUI.celebrate({ small: true });
      say(line, `🎉 Perfect copy! Now ${G.beatsFor(level + 1)} beats…`);
      level += 1;
      pattern = G.rhythmPattern(level, rand);
      showTally();
    }
  }

  function showTally() {
    tally.textContent = `Round ${level} · ${pattern.length} beats · best round: ${best || "-"}`;
  }

  listen.addEventListener("click", play);
  pattern = G.rhythmPattern(level, rand);
  showTally();
  line.textContent = "Tap ▶ Listen, then copy the beat on the drums. Turn the sound up! 🔊";
  stage.replaceChildren(tally, el("div", { className: "row-buttons" }, listen), el("div", { className: "pads" }, ...Object.values(pads)), line);
  root.RhythmGame = { pattern: () => pattern.slice(), level: () => level, phase: () => phase }; // read-only hooks for tests
})(typeof window !== "undefined" ? window : undefined);
