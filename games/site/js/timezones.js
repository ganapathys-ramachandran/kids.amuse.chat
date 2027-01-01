// "What time is it there?": makes the questions. Nothing here touches the page, and nothing is stored or sent: the device itself knows
// every time zone, summer time too. The same file is in the kids.amuse.chat repo (games/site/js/timezones.js): change both.
(function (root) {
  "use strict";

  // emoji, name, the zone's own name. To add a place, add a row.
  const PLACES = [
    ["🛕", "Chennai", "Asia/Kolkata"], ["🎡", "London", "Europe/London"], ["🥐", "Paris", "Europe/Paris"], ["🗽", "New York", "America/New_York"],
    ["🌉", "San Francisco", "America/Los_Angeles"], ["🗼", "Tokyo", "Asia/Tokyo"], ["🦁", "Singapore", "Asia/Singapore"], ["🐨", "Sydney", "Australia/Sydney"],
    ["🐫", "Cairo", "Africa/Cairo"], ["🦒", "Nairobi", "Africa/Nairobi"], ["🦜", "Rio de Janeiro", "America/Sao_Paulo"], ["🌵", "Mexico City", "America/Mexico_City"],
    ["🏔️", "Kathmandu", "Asia/Kathmandu"], ["🥝", "Auckland", "Pacific/Auckland"], ["🌺", "Honolulu", "Pacific/Honolulu"], ["🌴", "Dubai", "Asia/Dubai"],
  ].map(([emoji, name, zone]) => ({ emoji, name, zone }));
  const WEEK = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
  const HOUR = 3600000;
  // What most people are doing, by the hour it starts.
  const DOING = [[0, "😴 Fast asleep"], [6, "🥣 Having breakfast"], [9, "☀️ In the middle of the morning"], [12, "🍛 Having lunch"], [14, "🪁 Out in the afternoon"], [18, "🍲 Having dinner"], [21, "😴 Fast asleep"]];

  const made = new Map();
  /** The clock on the wall there, as a Date whose UTC parts are what the wall says. */
  function wall(date, zone) {
    if (!made.has(zone)) made.set(zone, new Intl.DateTimeFormat("en-US", { timeZone: zone, year: "numeric", month: "numeric", day: "numeric", hour: "numeric", minute: "numeric", hourCycle: "h23" }));
    const p = Object.fromEntries(made.get(zone).formatToParts(date).map((x) => [x.type, Number(x.value)]));
    return new Date(Date.UTC(p.year, p.month - 1, p.day, p.hour % 24, p.minute));
  }
  const sky = (t) => (t.getUTCHours() >= 6 && t.getUTCHours() < 18 ? "☀️" : t.getUTCHours() === 18 || t.getUTCHours() === 19 ? "🌆" : "🌙");
  const clock = (t) => `${t.getUTCHours() % 12 || 12}:${String(t.getUTCMinutes()).padStart(2, "0")} ${t.getUTCHours() < 12 ? "AM" : "PM"}`;
  const doing = (t) => DOING.filter(([from]) => from <= t.getUTCHours()).pop()[1];
  const day = (t) => WEEK[t.getUTCDay()];
  /** "5 and a half hours" */
  function long(ms) {
    const mins = Math.round(Math.abs(ms) / 60000), h = Math.floor(mins / 60), part = { 0: "", 15: " and a quarter", 30: " and a half", 45: " and three quarters" }[mins % 60];
    return h ? `${h}${part} ${h === 1 && !part ? "hour" : "hours"}` : `${mins} minutes`;
  }

  function shuffle(list, rand) {
    const out = list.slice();
    for (let i = out.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [out[i], out[j]] = [out[j], out[i]]; }
    return out;
  }

  /** One question. kind: "doing" (what are people doing there?), "time" or "day". */
  function round(kind, rand, today = new Date()) {
    for (;;) {
      const [here, there] = shuffle(PLACES, rand);
      const at = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate()) + Math.floor(rand() * (kind === "time" ? 48 : 24)) * (kind === "time" ? HOUR / 2 : HOUR));
      const a = wall(at, here.zone), b = wall(at, there.zone), gap = b - a;
      if (!gap || (kind !== "day" && Math.abs(gap) < 2 * HOUR)) continue;
      if (kind === "doing" && doing(a) === doing(b)) continue; // nothing to find out
      if (kind === "day" && day(a) === day(b) && rand() < 0.7) continue; // most of these should be a surprise
      const first = gap > 0 ? there : here; // whose day began first
      const why = `${there.name} is ${long(gap)} ${gap > 0 ? "ahead of" : "behind"} ${here.name}. The day gets to ${first.name} first.`;
      const turned = new Date(a - gap); // the usual slip: the right number of hours, the wrong way
      let ask, right, others;
      const say = { doing, day, time: (t) => `${clock(t)} ${sky(t)}` }[kind];
      if (kind === "doing") {
        ask = `What are most people in ${there.name} doing?`;
        others = [turned, ...shuffle([0, 6, 9, 12, 14, 18], rand).map((h) => new Date(Date.UTC(2026, 0, 1, h)))];
      } else if (kind === "day") {
        ask = `What day is it in ${there.name}?`;
        others = [new Date(+a + 24 * HOUR), a, new Date(a - 24 * HOUR)];
      } else {
        ask = `What time is it in ${there.name}?`;
        others = [turned, ...shuffle([-3, -2, -1, 1, 2, 3], rand).map((h) => new Date(+b + h * HOUR))];
      }
      right = say(b);
      const wrong = [...new Set(others.map(say))].filter((w) => w !== right).slice(0, kind === "day" ? 2 : 3);
      const options = shuffle([right, ...wrong], rand);
      const help = `Count it out: ${there.name} is ${long(gap)} ${gap > 0 ? "ahead" : "behind"}.`;
      return {
        kind, here, there, ask, options, answer: options.indexOf(right), why,
        now: `${kind === "day" ? `${day(a)}, ` : ""}${clock(a)} ${sky(a)}`, then: `${kind === "day" ? `${day(b)}, ` : ""}${clock(b)} ${sky(b)}`,
        tips: options.map((o) => (o === right ? "" : kind !== "day" && o === say(turned) ? `That's the other way round! The day gets to ${first.name} first.` : help)),
      };
    }
  }

  const api = { PLACES, wall, clock, long, round };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.AmuseZones = api;
})(typeof window !== "undefined" ? window : undefined);
