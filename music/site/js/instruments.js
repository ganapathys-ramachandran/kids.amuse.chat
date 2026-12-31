// Every instrument and drum on the site, in one place. To add one, add an entry here: nothing else
// needs to change (the picker, the pads, the loop, lessons and tests all read this list).
//
// A recipe never touches the Web Audio API. It describes its sound with a small toolkit the engine
// hands it, so recipes stay short, can't break the speakers (the engine clamps and limits), and can
// be checked in Node with a pretend toolkit (tests/instruments.test.js).
//
// Keys: voice(v) is called once per note.
//   v.f, v.midi           the note's frequency (Hz) and MIDI number
//   v.tone(type, hz, { level, detune, slide: { cents, time } })
//                         an oscillator: "sine" | "triangle" | "sawtooth" | "square". `slide` starts
//                         it `cents` away and glides into tune over `time` seconds.
//   v.fm(hz, { ratio, index, indexTo, time, level })
//                         a sine whose pitch is wobbled very fast by another sine at hz * ratio.
//                         Big `index` = bright and clangy; it moves to `indexTo` over `time` s.
//   v.noise({ level, filter, hz, q })     filtered noise (breath, air), held with the note
//   v.filter({ type, hz, to, time, q })   one filter for everything after it (sweeps to `to`)
//   v.filter([{ hz, q, level }, ...])     a bank of band-pass filters side by side (vowels, bodies)
//   v.envelope({ attack, peak, sustain }) holds at `sustain` while the key is down, or
//   v.envelope({ attack, peak, decay })   dies away by itself (time constant `decay`, seconds)
//
// Drums: hit(h) is called once per hit.
//   h.hz(midi)                            a note's frequency, for tuned drums
//   h.ring(hz, { level, decay, type, glideTo, glideTime })   a decaying tone, optionally bending
//   h.burst({ filter, hz, q, level, decay, claps })          a noise hit; `claps` = start offsets
//
// Copy for kids: humble and true. Synthesized instruments are "friendly cousins" of real ones.
(function (root) {
  "use strict";

  const FAMILIES = [
    { id: "classic", name: "Classic" },
    { id: "india", name: "From India" },
    { id: "original", name: "Amuse originals" },
  ];

  const INSTRUMENTS = [
    {
      id: "piano", family: "classic", name: "Piano", emoji: "🎹",
      about: "Hammers hit strings, so each note starts strong and slowly fades.",
      voice(v) {
        v.tone("triangle", v.f, { level: 0.6 });
        v.tone("sine", 2 * v.f, { level: 0.22 });
        v.tone("sine", 3 * v.f, { level: 0.06 });
        v.envelope({ attack: 0.004, decay: 0.7 });
      },
    },
    {
      id: "flute", family: "india", name: "Flute", emoji: "🎋",
      about: "A bamboo flute (venu or bansuri): you blow across a hole, so it sounds soft and breathy and holds as long as your breath.",
      voice(v) {
        v.tone("sine", v.f, { level: 0.55 });
        v.tone("sine", 2 * v.f, { level: 0.06 });
        v.noise({ level: 0.05, filter: "bandpass", hz: 3 * v.f, q: 1.2 });
        v.envelope({ attack: 0.07, sustain: 0.85 });
      },
    },
    {
      id: "veena", family: "india", name: "Veena", emoji: "🪕",
      about: "The veena is a big Carnatic string instrument. Strings are plucked and slide into the note, so it twangs and then rings.",
      voice(v) {
        // Bright at first, then the filter closes; a tiny slide up into the note (a gamaka).
        v.filter({ type: "lowpass", hz: 8 * v.f, to: 2 * v.f, time: 0.25, q: 2 });
        v.tone("sawtooth", v.f, { level: 0.32, slide: { cents: -60, time: 0.07 } });
        v.tone("triangle", v.f, { level: 0.35, slide: { cents: -60, time: 0.07 } });
        v.envelope({ attack: 0.005, decay: 1.1 });
      },
    },
    {
      id: "harmonium", family: "india", name: "Harmonium", emoji: "🌬️",
      about: "Air pumped by hand flows past metal reeds. It holds a note for as long as you press, a bit like a reedy organ.",
      voice(v) {
        // Two reeds beat gently against each other, plus a soft one an octave down.
        v.filter({ type: "lowpass", hz: Math.min(4000, v.f * 10), q: 0.7 });
        v.tone("square", v.f, { level: 0.2 });
        v.tone("sawtooth", v.f, { level: 0.16, detune: 5 });
        v.tone("sawtooth", v.f / 2, { level: 0.06 });
        v.envelope({ attack: 0.04, sustain: 0.85 });
      },
    },
    {
      id: "synth", family: "classic", name: "Synth", emoji: "⚡",
      about: "An electronic sound made from buzzy waves. Try it with Squelch and Thickness in the advanced layout.",
      voice(v) {
        v.tone("sawtooth", v.f, { level: 0.32, detune: -6 });
        v.tone("square", v.f, { level: 0.18, detune: 6 });
        v.envelope({ attack: 0.015, sustain: 0.7 });
      },
    },

    // Amuse originals: instruments that don't exist anywhere else, designed for this site with help
    // from an AI. Each one shows off a different way of making sound.
    {
      id: "glass", family: "original", name: "Glass Garden", emoji: "🔮",
      about: "Made up for Amuse with help from an AI. One wave wobbles another super fast (that's called FM), at a ratio that doesn't quite fit, so each note rings like a glass bell.",
      voice(v) {
        v.fm(v.f, { ratio: 3.5, index: 3, indexTo: 0.4, time: 0.5, level: 0.5 });
        v.tone("sine", 2 * v.f, { level: 0.08 });
        v.envelope({ attack: 0.003, decay: 1.4 });
      },
    },
    {
      id: "choir", family: "original", name: "Robo Choir", emoji: "🤖",
      about: "Made up for Amuse with help from an AI. Buzzy waves go through filters shaped like a mouth saying \"aah\", so a row of robots sings your notes.",
      voice(v) {
        // Formants: the resonances that make an "aah" sound like "aah", whatever the pitch.
        v.filter([{ hz: 800, q: 6, level: 1 }, { hz: 1150, q: 7, level: 0.6 }, { hz: 2900, q: 9, level: 0.25 }]);
        v.tone("sawtooth", v.f, { level: 0.5 });
        v.tone("sawtooth", v.f, { level: 0.4, detune: 9 });
        v.envelope({ attack: 0.09, sustain: 0.9 });
      },
    },
    {
      id: "bubble", family: "original", name: "Bubble Bass", emoji: "🛁",
      about: "Made up for Amuse with help from an AI. Every note starts high and drops into place really fast, so it goes bloop. Try it in the low octaves!",
      voice(v) {
        v.filter({ type: "lowpass", hz: 6 * v.f, to: 1.5 * v.f, time: 0.12, q: 4 });
        v.tone("sine", v.f, { level: 0.7, slide: { cents: 1200, time: 0.06 } });
        v.tone("square", v.f, { level: 0.12, slide: { cents: 1200, time: 0.06 } });
        v.envelope({ attack: 0.004, decay: 0.45 });
      },
    },
  ];

  // Two kits share the pads and keys 1 to 4. The mridangam is the double-headed drum of Carnatic
  // music: thom is the left (bass) head; tha, dhi and nam are strokes on the right head, tuned to Sa.
  const KITS = [
    { id: "drums", name: "Drums" },
    { id: "mridangam", name: "Mridangam" },
  ];
  const SA = 60; // the mridangam's right head is tuned to Sa, which is C on these keys

  const DRUMS = [
    { id: "kick", kit: "drums", name: "Kick", says: "boom", code: "Digit1",
      hit(h) { h.ring(150, { level: 1, decay: 0.45, glideTo: 45, glideTime: 0.12 }); } },
    { id: "snare", kit: "drums", name: "Snare", says: "tak", code: "Digit2",
      hit(h) {
        h.burst({ filter: "highpass", hz: 1200, level: 0.7, decay: 0.2 });
        h.ring(190, { type: "triangle", level: 0.45, decay: 0.1 });
      } },
    { id: "hat", kit: "drums", name: "Hi-hat", says: "tss", code: "Digit3",
      hit(h) { h.burst({ filter: "highpass", hz: 6000, level: 0.7, decay: 0.07 }); } },
    { id: "clap", kit: "drums", name: "Clap", says: "clap", code: "Digit4",
      // A few hands that don't quite clap together, then a short room tail.
      hit(h) { h.burst({ filter: "bandpass", hz: 1500, q: 1.2, level: 0.8, decay: 0.2, claps: [0, 0.011, 0.023] }); } },
    { id: "thom", kit: "mridangam", name: "Thom", says: "thom", hint: "bass head", code: "Digit1",
      hit(h) {
        h.ring(120, { level: 1, decay: 0.55, glideTo: 72, glideTime: 0.18 });
        h.burst({ filter: "lowpass", hz: 400, level: 0.3, decay: 0.05 });
      } },
    { id: "tha", kit: "mridangam", name: "Tha", says: "tha", hint: "slap", code: "Digit2",
      // Damped slap on the right head: all click, no ring.
      hit(h) {
        h.burst({ filter: "bandpass", hz: 2500, q: 1, level: 0.6, decay: 0.05 });
        h.ring(330, { type: "triangle", level: 0.35, decay: 0.05 });
      } },
    { id: "dhi", kit: "mridangam", name: "Dhi", says: "dhi", hint: "short ring", code: "Digit3",
      hit(h) {
        h.ring(h.hz(SA), { level: 0.5, decay: 0.25 });
        h.ring(2 * h.hz(SA), { level: 0.15, decay: 0.12 });
        h.burst({ filter: "highpass", hz: 3000, level: 0.2, decay: 0.02 });
      } },
    { id: "nam", kit: "mridangam", name: "Nam", says: "nam", hint: "bell ring", code: "Digit4",
      hit(h) {
        h.ring(h.hz(SA), { level: 0.35, decay: 0.9 });
        h.ring(2 * h.hz(SA), { level: 0.25, decay: 0.7 });
        h.ring(3.01 * h.hz(SA), { level: 0.12, decay: 0.5 });
        h.burst({ filter: "highpass", hz: 3000, level: 0.25, decay: 0.02 });
      } },
  ];

  const ID = /^[a-z][a-z0-9-]{1,20}$/;

  /** Everything a new entry must get right; the tests run this, so a broken entry can't ship. */
  function problems() {
    const out = [];
    const seen = new Set();
    for (const list of [INSTRUMENTS, DRUMS]) {
      for (const it of list) {
        if (!ID.test(it.id || "")) out.push(`bad id ${it.id}`);
        if (seen.has(it.id)) out.push(`id used twice: ${it.id}`);
        seen.add(it.id);
        if (!it.name || it.name.length > 16) out.push(`${it.id}: name missing or longer than 16`);
      }
    }
    for (const i of INSTRUMENTS) {
      if (!FAMILIES.some((f) => f.id === i.family)) out.push(`${i.id}: unknown family ${i.family}`);
      if (!/^\p{Extended_Pictographic}\uFE0F?$/u.test(i.emoji || "")) out.push(`${i.id}: needs one emoji`);
      if (INSTRUMENTS.some((o) => o !== i && o.emoji === i.emoji)) out.push(`${i.id}: another instrument has ${i.emoji}`);
      if (typeof i.voice !== "function") out.push(`${i.id}: no voice()`);
      if (!i.about || i.about.length < 20 || i.about.length > 220) out.push(`${i.id}: about should be 20..220 characters`);
      if (/[<>]/.test(i.about || "")) out.push(`${i.id}: about must be plain text`);
    }
    for (const kit of KITS) {
      const drums = DRUMS.filter((d) => d.kit === kit.id).map((d) => d.code).join(",");
      if (drums !== "Digit1,Digit2,Digit3,Digit4") out.push(`${kit.id}: needs exactly four drums on keys 1 to 4`);
    }
    for (const d of DRUMS) {
      if (!KITS.some((k) => k.id === d.kit)) out.push(`${d.id}: unknown kit ${d.kit}`);
      if (typeof d.hit !== "function") out.push(`${d.id}: no hit()`);
      if (!d.says) out.push(`${d.id}: says what?`);
    }
    return out;
  }

  const api = {
    FAMILIES, INSTRUMENTS, KITS, DRUMS, problems,
    instrument: (id) => INSTRUMENTS.find((i) => i.id === id) || null,
    drum: (id) => DRUMS.find((d) => d.id === id) || null,
  };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.AmuseInstruments = api;
})(this);
