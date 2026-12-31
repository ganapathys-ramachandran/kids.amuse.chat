// Rhythm copycat: Botty plays a beat, you tap it back, and each round adds one. Or pass the phone: everybody taps the whole beat and adds one drum.
(function (root) {
  "use strict";
  const G = root.GamesLogic;
  const { el, rand, sleep, say, inSight } = root.GamesUI;
  const drums = root.AmuseDrums;
  const LABELS = { kick: "🥁 Boom", snare: "🪘 Tak", hat: "🔔 Tss", clap: "👏 Clap" };
  const pictures = (beat) => beat.map((id) => LABELS[id].split(" ")[0]).join(" ");

  const stage = document.getElementById("game");
  const tally = el("p", { className: "tally", "aria-live": "polite" });
  const scores = el("p", { className: "players" });
  const line = el("p", { className: "bot-line", "aria-live": "polite" });
  const listen = el("button", { type: "button", className: "btn listen" });
  const again = el("button", { type: "button", className: "btn ghost", textContent: "New beat 🔄" });
  const pads = {};
  for (const id of G.PADS) {
    const b = el("button", { type: "button", className: `pad pad-${id}`, textContent: LABELS[id], "aria-label": `${LABELS[id].split(" ")[1]} drum` });
    b.addEventListener("click", () => tap(id));
    pads[id] = b;
  }
  let speed = "Beginner";
  let people = 1;
  let first = 0; // who starts, when people play together
  let turn = 0;
  let level = 1;
  const best = {}; // the best round of each speed, only while the page is open
  let pattern = [];
  let taps = [];
  let phase = "ready"; // ready -> playing -> yours -> ready
  let run = 0; // a new game stops the beat that is still playing

  const together = () => people > 1;
  const who = () => `${G.PEOPLE[turn].token} ${G.PEOPLE[turn].name}`;

  const speeds = Object.keys(G.RHYTHM_LEVELS).map((name) => {
    const b = el("button", { type: "button", className: "btn small", textContent: name });
    b.addEventListener("click", () => {
      speed = name;
      begin(1, 0);
    });
    return b;
  });
  const speedRow = el("div", { className: "row-buttons levels" }, ...speeds);
  // Who plays: the buttons show it, so nobody has to read.
  const teams = [1, 2, 3].map((n) => {
    const label = n === 1 ? "🧒" : G.PEOPLE.slice(0, n).map((p) => p.token).join("");
    const b = el("button", { type: "button", className: "btn small", textContent: label, "aria-label": ["Just me", "Two players", "Three players"][n - 1] });
    b.addEventListener("click", () => begin(n, 0));
    return b;
  });

  function light(id) {
    const b = pads[id];
    b.classList.remove("lit");
    void b.offsetWidth;
    b.classList.add("lit");
    clearTimeout(b.dark);
    b.dark = setTimeout(() => b.classList.remove("lit"), 350);
  }

  async function play() {
    if (phase === "playing" || !pattern.length) return;
    const me = run;
    const whole = together() && pattern.length === G.MAX_BEATS; // the finished beat: just to hear it
    const { gap, lights } = together() ? G.RHYTHM_LEVELS.Beginner : G.RHYTHM_LEVELS[speed];
    phase = "playing";
    taps = [];
    draw();
    line.textContent = `Listen… ${pattern.length} ${pattern.length === 1 ? "beat" : "beats"} 👂${lights ? "" : " No lights, just your ears!"}`;
    await sleep(400);
    for (const id of pattern) {
      if (me !== run) return;
      drums.hit(id);
      if (lights) light(id);
      await sleep(gap);
    }
    if (me !== run) return;
    phase = whole ? "ready" : "yours";
    draw();
    if (whole) say(line, "That's your beat! You made it together. 🎶");
    else say(line, together() ? `${who()}: tap it back, then add one more! 👆` : "Your turn! Tap it back. 👆");
  }

  function tap(id) {
    drums.hit(id);
    light(id);
    if (phase !== "yours") return; // free play between rounds
    if (together()) return tapTogether(id);
    taps.push(id);
    const r = G.checkTaps(pattern, taps);
    if (r === "wrong") {
      phase = "ready";
      say(line, `Oops! It went: ${pictures(pattern)}. Listen again and try once more.`);
      taps = [];
    } else if (r === "done") {
      best[speed] = Math.max(best[speed] || 0, level);
      phase = "ready";
      const longest = pattern.length === G.MAX_BEATS;
      root.GamesUI.celebrate({ small: !longest });
      level += 1;
      pattern = G.rhythmPattern(level, rand, G.RHYTHM_LEVELS[speed].start);
      say(line, longest ? `🎉 ${G.MAX_BEATS} beats! That's the longest there is. Here's another.` : `🎉 Perfect copy! Now ${pattern.length} beats…`);
      draw();
    }
  }

  // The beat grows by one drum a turn. Nobody is ever out: a slip shows the beat, and the same one tries again.
  function tapTogether(id) {
    const r = G.chainTap(pattern, taps, id);
    if (r === "wrong") {
      taps = [];
      say(line, `Oops! It goes: ${pictures(pattern)}. Try again, ${who()}!`);
    } else if (r === "added") {
      pattern = [...pattern, id];
      taps = [];
      if (pattern.length === G.MAX_BEATS) {
        phase = "ready";
        root.GamesUI.celebrate();
        draw();
        say(line, "🎉 You made a whole beat together! Tap ▶ to hear it.");
        inSight(line);
        return;
      }
      turn = (turn + 1) % people;
      draw();
      say(line, `${who()}: tap ${pattern.length === 1 ? "that one" : `all ${pattern.length}`}, then add one more!`);
    } else {
      taps.push(id);
      line.textContent = r === "copied" ? "Yes! Now add one more. Any drum!" : `Yes! ${taps.length} of ${pattern.length}…`;
    }
  }

  function draw() {
    const playing = phase === "playing";
    const whole = together() && pattern.length === G.MAX_BEATS;
    for (const [row, on] of [[speeds, (b) => b.textContent === speed], [teams, (b, i) => i + 1 === people]]) {
      row.forEach((b, i) => {
        b.classList.toggle("ghost", !on(b, i));
        b.setAttribute("aria-pressed", String(on(b, i)));
      });
    }
    speedRow.hidden = together(); // together, the beat sets its own speed
    scores.hidden = !together();
    scores.replaceChildren(...(together() ? G.PEOPLE.slice(0, people).map((p, i) => el("span", { className: i === turn && !whole ? "now" : "", textContent: p.token })) : []));
    listen.textContent = together() ? (whole ? "▶ Hear it" : "▶ Hear it again") : "▶ Listen to Botty";
    listen.disabled = playing || !pattern.length;
    again.hidden = !whole;
    for (const b of Object.values(pads)) b.disabled = playing;
    tally.textContent = together() ? `Your beat: ${pattern.length} of ${G.MAX_BEATS}` : `Round ${level} · ${pattern.length} beats · best round: ${best[speed] || "-"}`;
  }

  function begin(n, starter) {
    run++;
    for (const b of Object.values(pads)) b.classList.remove("lit");
    people = n;
    first = turn = starter % n;
    level = 1;
    taps = [];
    pattern = together() ? [] : G.rhythmPattern(level, rand, G.RHYTHM_LEVELS[speed].start);
    phase = together() ? "yours" : "ready";
    draw();
    line.textContent = together() ? `Make a beat together! ${who()}, tap any drum.` : "Tap ▶ Listen, then copy the beat on the drums. Turn the sound up! 🔊";
    if (run > 1) inSight(line);
  }

  listen.addEventListener("click", () => {
    inSight(line);
    play();
  });
  again.addEventListener("click", () => begin(people, first + 1)); // the next one starts
  stage.replaceChildren(speedRow, el("div", { className: "row-buttons teams", role: "group", "aria-label": "Who is playing?" }, ...teams), scores, tally, el("div", { className: "row-buttons" }, listen, again), el("div", { className: "pads" }, ...Object.values(pads)), line);
  begin(1, 0);
  root.RhythmGame = { pattern: () => pattern.slice(), level: () => level, phase: () => phase, turn: () => turn }; // read-only hooks for tests
})(typeof window !== "undefined" ? window : undefined);
