// The New Year ball drop (user, 2026-12-31: "happy new years with ball drop every hour"). Every hour on New Year's Eve it is midnight
// somewhere, so the ball slides down for that place. The card is hidden all year; it comes by itself an hour before the first midnight
// (Kiritimati) and goes an hour after the last (Pago Pago). Only the device's own clock is read. Nothing is stored or sent.
(function (root) {
  "use strict";

  const SECOND = 1000, MINUTE = 60 * SECOND, HOUR = 60 * MINUTE;
  const SLIDE = MINUTE; // the ball starts to move a minute before midnight
  const PARTY = 2 * MINUTE; // and rests, with confetti, for two after it
  const REHEARSAL = 10 * SECOND;
  const DROP = 92; // how far down the pole, in the picture's own units

  // hours ahead of UTC on 31 December, summer time in the south included (tests/newyear.test.js checks them against the time zone tables)
  const PLACES = [
    { ahead: 14, emoji: "🏝️", name: "Kiritimati", zone: "Pacific/Kiritimati" },
    { ahead: 13, emoji: "🥝", name: "Auckland", zone: "Pacific/Auckland", hello: "Ngā mihi o te tau hou!" },
    { ahead: 12, emoji: "🐢", name: "Fiji", zone: "Pacific/Fiji" },
    { ahead: 11, emoji: "🐨", name: "Sydney", zone: "Australia/Sydney" },
    { ahead: 10, emoji: "🦘", name: "Brisbane", zone: "Australia/Brisbane" },
    { ahead: 9, emoji: "🗼", name: "Tokyo", zone: "Asia/Tokyo", hello: "Akemashite omedetō!" },
    { ahead: 8, emoji: "🦁", name: "Singapore", zone: "Asia/Singapore", hello: "Xīnnián kuàilè!" },
    { ahead: 7, emoji: "🐘", name: "Bangkok", zone: "Asia/Bangkok" },
    { ahead: 6, emoji: "🐅", name: "Dhaka", zone: "Asia/Dhaka" },
    { ahead: 5.5, emoji: "🛺", name: "Chennai", zone: "Asia/Kolkata", hello: "Puthandu vaazhthukkal!" },
    { ahead: 5, emoji: "🏖️", name: "the Maldives", zone: "Indian/Maldives" },
    { ahead: 4, emoji: "🏙️", name: "Dubai", zone: "Asia/Dubai" },
    { ahead: 3, emoji: "🦒", name: "Nairobi", zone: "Africa/Nairobi", hello: "Heri ya mwaka mpya!" },
    { ahead: 2, emoji: "🐪", name: "Cairo", zone: "Africa/Cairo" },
    { ahead: 1, emoji: "🥐", name: "Paris", zone: "Europe/Paris", hello: "Bonne année!" },
    { ahead: 0, emoji: "🎡", name: "London", zone: "Europe/London" },
    { ahead: -1, emoji: "⛵", name: "Cape Verde", zone: "Atlantic/Cape_Verde" },
    { ahead: -2, emoji: "🐋", name: "Greenland", zone: "America/Nuuk" },
    { ahead: -3, emoji: "🦜", name: "Rio de Janeiro", zone: "America/Sao_Paulo", hello: "Feliz Ano Novo!" },
    { ahead: -4, emoji: "🐸", name: "Puerto Rico", zone: "America/Puerto_Rico", hello: "¡Feliz año nuevo!" },
    { ahead: -5, emoji: "🗽", name: "New York", zone: "America/New_York" },
    { ahead: -6, emoji: "🌮", name: "Mexico City", zone: "America/Mexico_City", hello: "¡Feliz año nuevo!" },
    { ahead: -7, emoji: "⛰️", name: "Denver", zone: "America/Denver" },
    { ahead: -8, emoji: "🌉", name: "San Francisco", zone: "America/Los_Angeles" },
    { ahead: -9, emoji: "🐻", name: "Alaska", zone: "America/Anchorage" },
    { ahead: -10, emoji: "🌺", name: "Hawaii", zone: "Pacific/Honolulu", hello: "Hauʻoli makahiki hou!" },
    { ahead: -11, emoji: "🥥", name: "American Samoa", zone: "Pacific/Pago_Pago" },
  ];

  // The year whose first midnights are the nearest: from July on, next year.
  const yearFor = (now) => { const d = new Date(now); return d.getUTCFullYear() + (d.getUTCMonth() >= 6 ? 1 : 0); };
  const midnight = (year, place) => Date.UTC(year, 0, 1) - place.ahead * HOUR;

  /** What the card shows at a moment, or null on every other day: { year, last, next, left (ms to the next midnight), party, fall (0 up to 1 down) }. */
  function scene(now) {
    const year = yearFor(now);
    const at = PLACES.map((place) => ({ place, time: midnight(year, place) }));
    if (now < at[0].time - HOUR || now >= at[at.length - 1].time + HOUR) return null;
    const next = at.find((m) => m.time > now) || null;
    const last = at.filter((m) => m.time <= now).pop() || null;
    const left = next ? next.time - now : 0;
    const party = Boolean(last && now - last.time < PARTY);
    return { year, last, next, left, party, fall: party || !next ? 1 : Math.max(0, 1 - left / SLIDE) };
  }

  const two = (n) => String(n).padStart(2, "0");
  function clock(ms) {
    const s = Math.ceil(ms / SECOND);
    return s <= 10 ? String(s) : `${Math.floor(s / 60)}:${two(s % 60)}`;
  }
  const oClock = (date) => `${date.getHours() % 12 || 12}:${two(date.getMinutes())} ${date.getHours() < 12 ? "am" : "pm"}`;

  function start(doc) {
    const card = doc.querySelector(".ball-drop");
    if (!card || !scene(Date.now())) return;
    const part = (name) => card.querySelector(`.ball-${name}`);
    const show = (name, text) => { const el = part(name); if (el.textContent !== text) el.textContent = text; }; // a screen reader hears a change once
    let rehearsal = 0; // when the practice drop reaches the bottom

    function draw() {
      const now = Date.now();
      const s = scene(now);
      if (!s) { card.hidden = true; root.clearInterval(timer); return; }
      const real = s.party || (s.next && s.left <= SLIDE);
      if (real || now > rehearsal + 15 * SECOND) rehearsal = 0; // the real one never waits for a practice
      const left = rehearsal ? Math.max(0, rehearsal - now) : s.left;
      const party = rehearsal ? !left : s.party || !s.next;
      const fall = rehearsal ? 1 - left / REHEARSAL : s.fall;
      const mine = (m) => m.time === new Date(s.year, 0, 1).getTime();

      part("ball").style.transform = `translateY(${(fall * DROP).toFixed(1)}px)`;
      card.classList.toggle("is-party", party);
      show("year", String(s.year));
      show("clock", party ? "🎉" : clock(left));
      if (rehearsal) show("next", party ? "That was a practice. The real ones come every hour!" : "Shout it with me!");
      else if (s.party) show("next", mine(s.last) ? "That's your own midnight. Hug somebody!" : `It's midnight there, and the party moves on.${s.last.place.hello ? ` They may say: ${s.last.place.hello}` : ""}`);
      else if (s.next) show("next", `Next: ${s.next.place.name} ${s.next.place.emoji} at ${oClock(new Date(s.next.time))} on your clock${mine(s.next) ? ". That's YOUR midnight!" : ""}`);
      else show("next", "The party went all the way round the world.");
      show("news", !party ? "" : rehearsal ? "Happy New Year, everybody!" : s.party ? `Happy New Year, ${s.last.place.name}! ${s.last.place.emoji}` : `It's ${s.year} everywhere! 🌍`);
      part("now").disabled = Boolean(rehearsal && left) || Boolean(real);
    }

    part("now").addEventListener("click", () => { rehearsal = Date.now() + REHEARSAL; draw(); });
    const timer = root.setInterval(draw, 250);
    doc.addEventListener("visibilitychange", draw);
    draw();
    card.hidden = false;
  }

  if (typeof module !== "undefined" && module.exports) module.exports = { PLACES, scene, clock, midnight, start };
  else start(root.document);
})(typeof window !== "undefined" ? window : undefined);
