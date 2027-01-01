// Pure music logic: no DOM, no audio, no network, no storage. Loaded in the browser and by Node tests.
(function (root) {
  "use strict";

  /* ---------- Notes and keys ---------- */

  const NOTE_NAMES = ["C", "C♯", "D", "D♯", "E", "F", "F♯", "G", "G♯", "A", "A♯", "B"];
  const BLACK = new Set([1, 3, 6, 8, 10]);
  const BASE_MIDI = 60; // middle C
  const OCTAVE_MIN = -2;
  const OCTAVE_MAX = 1;
  const OCTAVE_WORDS = { "-2": "deep", "-1": "low", "0": "middle", "1": "high" };

  // Physical keys (KeyboardEvent.code), in piano order: the home row plays the white keys and the
  // row above it plays the black keys, so the computer keyboard looks like a little piano.
  const PIANO_CODES = [
    "KeyA", "KeyW", "KeyS", "KeyE", "KeyD", "KeyF", "KeyT", "KeyG", "KeyY",
    "KeyH", "KeyU", "KeyJ", "KeyK", "KeyO", "KeyL", "KeyP", "Semicolon",
  ];
  const OCTAVE_DOWN = "KeyZ";
  const OCTAVE_UP = "KeyX";

  const codeLabel = (code) => (code === "Semicolon" ? ";" : code.replace(/^(Key|Digit)/, ""));
  const isBlack = (midi) => BLACK.has(((midi % 12) + 12) % 12);
  const noteName = (midi) => NOTE_NAMES[((midi % 12) + 12) % 12];
  const midiToFreq = (midi) => 440 * Math.pow(2, (midi - 69) / 12);

  /** The 17 on-screen keys, C to the E an octave up. `whitesBefore` places black keys between whites. */
  function pianoKeys() {
    let whites = 0;
    return PIANO_CODES.map((code, index) => {
      const black = isBlack(BASE_MIDI + index);
      const key = { index, code, label: codeLabel(code), black, whitesBefore: whites, name: noteName(BASE_MIDI + index) };
      if (!black) whites += 1;
      return key;
    });
  }

  function clampOctave(o) {
    const n = Math.round(Number(o));
    if (!Number.isFinite(n)) return 0;
    return Math.min(OCTAVE_MAX, Math.max(OCTAVE_MIN, n));
  }

  /** MIDI note for on-screen key `index` (0..16) in octave shift `octave`, or null. */
  function noteForIndex(index, octave) {
    if (!Number.isInteger(index) || index < 0 || index >= PIANO_CODES.length) return null;
    return BASE_MIDI + 12 * clampOctave(octave) + index;
  }

  /** MIDI note for a KeyboardEvent.code, or null when the key isn't part of the piano. */
  function noteForCode(code, octave) {
    return noteForIndex(PIANO_CODES.indexOf(code), octave);
  }

  /* ---------- Drums ---------- */

  // Instruments, kits and drums live in instruments.js (one entry each); logic only reads them.
  const REG = typeof module !== "undefined" && module.exports ? require("./instruments.js") : root.AmuseInstruments;
  const KITS = REG.KITS;
  const DRUMS = REG.DRUMS;
  const drumsOf = (kit) => DRUMS.filter((d) => d.kit === kit);
  const drumById = (id) => DRUMS.find((d) => d.id === id) || null;
  const drumForCode = (code, kit = "drums") => DRUMS.find((d) => d.code === code && d.kit === kit) || null;

  /* ---------- Knobs and faders: 0..100 in, sound settings out ---------- */

  // `tech` is the grown-up name, shown under the knob in the advanced layout.
  const KNOBS = [
    { id: "brightness", name: "Brightness", tech: "filter cutoff", words: ["muffled", "mellow", "sparkly"], start: 70 },
    { id: "echo", name: "Echo", tech: "delay", words: ["none", "roomy", "canyon"], start: 15 },
    { id: "wobble", name: "Wobble", tech: "vibrato", words: ["steady", "wavy", "wibbly"], start: 0 },
    { id: "fade", name: "Fade out", tech: "release", words: ["short", "medium", "long"], start: 25 },
    { id: "attack", name: "Fade in", tech: "attack", words: ["instant", "soft", "slow swell"], start: 0, advanced: true },
    { id: "squelch", name: "Squelch", tech: "resonance", words: ["smooth", "wah", "squelchy"], start: 10, advanced: true },
    { id: "thickness", name: "Thickness", tech: "detune", words: ["thin", "chorus", "huge"], start: 0, advanced: true },
    { id: "volume", name: "Keys volume", tech: "gain", words: ["quiet", "medium", "loud"], start: 75, advanced: true },
  ];
  const FADER_START = 80;

  const INSTRUMENTS = REG.INSTRUMENTS;
  const FAMILIES = REG.FAMILIES;
  const VOICES = INSTRUMENTS.map((i) => i.id);
  /** The instrument after this one, round and round the whole orchestra. */
  const nextInstrument = (id) => INSTRUMENTS[(VOICES.indexOf(id) + 1) % INSTRUMENTS.length];

  /** Any value to a whole number 0..100; junk (NaN, undefined, text) becomes `fallback`. */
  function pct(v, fallback = 0) {
    const n = typeof v === "number" ? v : typeof v === "string" && v.trim() !== "" ? Number(v) : NaN;
    if (!Number.isFinite(n)) return fallback;
    return Math.round(Math.min(100, Math.max(0, n)));
  }

  /** Knob position to the numbers the sound engine uses. Curves are exponential where ears are. */
  function knobParams(id, value) {
    const knob = KNOBS.find((k) => k.id === id);
    if (!knob) throw new Error("unknown knob " + id);
    const p = pct(value, knob.start) / 100;
    switch (id) {
      case "brightness": // low-pass cutoff: 200 Hz (muffled) .. 18 kHz (everything through)
        return { cutoffHz: 200 * Math.pow(90, p) };
      case "echo": // feedback stays well below 1, so echoes always die away
        return { mix: 0.5 * p, feedback: 0.55 * p };
      case "wobble": // vibrato: depth grows slowly at first so small turns stay musical
        return { depthCents: 50 * p * p, rateHz: 3 + 4 * p };
      case "fade": // release time after letting go of a key: 0.04 s .. 3 s
        return { releaseSec: 0.04 * Math.pow(75, p) };
      case "attack": // fade-in time: 2 ms (instant) .. 1.5 s (slow swell)
        return { attackSec: 0.002 * Math.pow(750, p) };
      case "squelch": // filter resonance (Q): 0.7 (flat) .. 14 (wah); the safety curve keeps peaks in check
        return { q: 0.7 * Math.pow(20, p) };
      case "thickness": // a second copy of each note, detuned up to 30 cents, for a chorus
        return { spreadCents: 30 * p };
      case "volume": // keys loudness; squared like the faders, 75 gives the original level
        return { gain: 0.8 * p * p };
    }
  }

  /** Fader position to a gain; squared, because loudness feels closer to that than to a straight line. */
  const faderGain = (value) => Math.pow(pct(value, FADER_START) / 100, 2);

  /** A word for a knob position, for the label and for screen readers. */
  function knobWord(id, value) {
    const knob = KNOBS.find((k) => k.id === id);
    const v = pct(value, knob.start);
    return knob.words[v < 34 ? 0 : v < 67 ? 1 : 2];
  }

  /* ---------- Loop recorder ---------- */

  const LOOP = { bpm: 96, beatsPerBar: 4, bars: 2, stepsPerBeat: 4, maxEvents: 300 };
  const TEMPO_MIN = 60;
  const TEMPO_MAX = 160;
  const BAR_CHOICES = [1, 2, 4];
  const EPS = 1e-6;

  const beatSeconds = (cfg = LOOP) => 60 / cfg.bpm;
  const loopBeats = (cfg = LOOP) => cfg.beatsPerBar * cfg.bars;
  const loopSeconds = (cfg = LOOP) => loopBeats(cfg) * beatSeconds(cfg);
  const stepSeconds = (cfg = LOOP) => beatSeconds(cfg) / cfg.stepsPerBeat;

  /** Snap a position in the loop to the nearest step; the very end wraps round to 0. */
  function quantize(pos, step, len) {
    const q = Math.round(pos / step) * step;
    return q >= len - EPS ? 0 : q;
  }

  /** A loop with its own copy of the settings, so tempo and length can change per loop. */
  function createLoop(cfg = LOOP) {
    const own = Object.assign({}, cfg);
    return { cfg: own, len: loopSeconds(own), events: [], startedAt: null };
  }

  const clampTempo = (bpm) => {
    const n = Math.round(Number(bpm));
    return Number.isFinite(n) ? Math.min(TEMPO_MAX, Math.max(TEMPO_MIN, n)) : LOOP.bpm;
  };

  /**
   * Change the tempo of a stopped loop. Every sound keeps its place in the music (same beat), so
   * times and note lengths stretch or shrink with the beat. Returns false (and changes nothing) while
   * the loop is running.
   */
  function setTempo(loop, bpm) {
    if (isRunning(loop)) return false;
    const next = clampTempo(bpm);
    const ratio = loop.cfg.bpm / next;
    loop.cfg.bpm = next;
    loop.len = loopSeconds(loop.cfg);
    for (const ev of loop.events) {
      ev.at *= ratio;
      if (ev.dur) ev.dur *= ratio;
    }
    return true;
  }

  /**
   * Change a stopped loop's length to 1, 2 or 4 bars. Growing repeats what's there so it sounds the
   * same; shrinking keeps only the bars that fit. Step-grid hits are rebuilt for every bar.
   */
  function setBars(loop, bars) {
    if (isRunning(loop) || !BAR_CHOICES.includes(bars) || bars === loop.cfg.bars) return false;
    const oldBars = loop.cfg.bars;
    const oldLen = loop.len;
    const steps = gridSteps(loop);
    loop.cfg.bars = bars;
    loop.len = loopSeconds(loop.cfg);
    let played = loop.events.filter((ev) => !ev.grid);
    if (bars > oldBars) {
      const copies = [];
      for (let k = 1; k < bars / oldBars; k++) for (const ev of played) copies.push(Object.assign({}, ev, { at: ev.at + k * oldLen }));
      played = played.concat(copies);
    } else {
      played = played.filter((ev) => ev.at < loop.len - EPS);
    }
    loop.events = played.slice(0, loop.cfg.maxEvents);
    for (const [drum, step] of steps) addGridHits(loop, drum, step);
    return true;
  }

  /* ---------- Step grid: 16 steps per bar, the same pattern every bar ---------- */

  const STEPS_PER_BAR = 16;
  const isGridHit = (ev, drum, step) => ev.grid === true && ev.drum === drum && ev.step === step;

  /** [drum, step] pairs that are switched on in the grid. */
  function gridSteps(loop) {
    const seen = new Map();
    for (const ev of loop.events) if (ev.grid) seen.set(ev.drum + "@" + ev.step, [ev.drum, ev.step]);
    return [...seen.values()];
  }

  const stepIsOn = (loop, drum, step) => loop.events.some((ev) => isGridHit(ev, drum, step));

  function addGridHits(loop, drum, step) {
    const s = stepSeconds(loop.cfg);
    for (let bar = 0; bar < loop.cfg.bars && loop.events.length < loop.cfg.maxEvents; bar++) {
      loop.events.push({ type: "drum", drum, grid: true, step, at: (bar * STEPS_PER_BAR + step) * s, bornPass: -1 });
    }
  }

  /** Switch a grid step on or off for a drum. Returns the new state, or null for a bad step. */
  function toggleStep(loop, drum, step) {
    if (!Number.isInteger(step) || step < 0 || step >= STEPS_PER_BAR || !DRUMS.some((d) => d.id === drum)) return null;
    if (stepIsOn(loop, drum, step)) {
      loop.events = loop.events.filter((ev) => !isGridHit(ev, drum, step));
      return false;
    }
    addGridHits(loop, drum, step);
    return stepIsOn(loop, drum, step);
  }

  // Beats to start from, for a child in front of 64 empty squares. One letter per step: "x" is a hit. Our own, from patterns everybody shares.
  const BEATS = [
    { kit: "drums", name: "Stomp, stomp, clap", steps: { kick: "x.x.....x.x.....", clap: "....x.......x..." } },
    { kit: "drums", name: "Good old pop song", steps: { kick: "x.......x.......", snare: "....x.......x...", hat: "x.x.x.x.x.x.x.x." } },
    { kit: "drums", name: "Choo-choo train", steps: { kick: "x.......x.......", snare: "x.xxx.xxx.xxx.xx" } },
    { kit: "drums", name: "Robot party", steps: { kick: "x...x...x...x...", clap: "....x.......x...", hat: "..x...x...x...x." } },
    { kit: "drums", name: "Marching ants", steps: { kick: "x...x...x...x...", snare: "x.x.xxx.x.x.xxx." } },
    { kit: "mridangam", name: "Slow elephant", steps: { thom: "x.......x.x.....", nam: "....x.......x..." } },
    { kit: "mridangam", name: "Tha dhi thom nam", steps: { tha: "x.......x.......", dhi: "..x.......x.....", thom: "....x.......x...", nam: "......x.......x." } },
    { kit: "mridangam", name: "Dancing feet", steps: { thom: "x.......x.x.....", tha: "..x......x.x....", dhi: "...x..x.....x...", nam: "....x..x......x." } },
  ];

  /** Put a ready-made beat on its kit's squares. What was recorded, and the other kit's squares, stay. False if the loop has no room. */
  function layBeat(loop, beat) {
    const mine = drumsOf(beat.kit).map((d) => d.id);
    const kept = loop.events.filter((ev) => !(ev.grid && mine.includes(ev.drum)));
    const hits = Object.entries(beat.steps).flatMap(([drum, row]) => [...row].flatMap((c, step) => (c === "x" ? [[drum, step]] : [])));
    if (kept.length + hits.length * loop.cfg.bars > loop.cfg.maxEvents) return false;
    loop.events = kept;
    for (const [drum, step] of hits) addGridHits(loop, drum, step);
    return true;
  }

  const stepAt = (loop, t) => Math.floor((positionAt(loop, t) + EPS) / stepSeconds(loop.cfg)) % STEPS_PER_BAR;

  const isRunning = (loop) => loop.startedAt !== null;
  const passAt = (loop, t) => Math.floor((t - loop.startedAt + EPS) / loop.len);
  const positionAt = (loop, t) => {
    const p = (t - loop.startedAt) % loop.len;
    return p < 0 ? p + loop.len : p;
  };
  const beatAt = (loop, t) => Math.floor((positionAt(loop, t) + EPS) / beatSeconds(loop.cfg)) % loopBeats(loop.cfg);

  /**
   * Record a sound heard live at time t. It's placed in the loop (snapped to the nearest 16th note
   * if `tidy`), and marked so it doesn't replay in the pass where it was just played by hand.
   * Returns the stored event, or null if the loop isn't running or is full.
   */
  function recordEvent(loop, sound, t, tidy) {
    if (!isRunning(loop) || loop.events.length >= loop.cfg.maxEvents) return null;
    const pos = positionAt(loop, t);
    const at = tidy ? quantize(pos, stepSeconds(loop.cfg), loop.len) : pos;
    let pass = passAt(loop, t);
    if (at + loop.len / 2 < pos) pass += 1; // snapped forward past the end: its next play is next pass
    const ev = Object.assign({}, sound, { at, bornPass: pass });
    loop.events.push(ev);
    return ev;
  }

  /** The newest sound that was played, not a square of the Beat maker (those have their own switch). */
  const lastPlayed = (loop) => loop.events.filter((ev) => !ev.grid).pop() || null;

  /** Takes back the newest played sound: one wrong note needn't cost the whole loop. Returns it, or null. */
  function takeBack(loop) {
    const ev = lastPlayed(loop);
    if (ev) loop.events.splice(loop.events.indexOf(ev), 1);
    return ev;
  }

  /** How long a recorded note lasts, from key down to key up, kept between a blip and the whole loop. */
  const noteLength = (loop, seconds) => Math.min(loop.len, Math.max(0.08, Number.isFinite(seconds) ? seconds : 0.3));

  /** Every event that should sound in [from, to), with its start time, earliest first. */
  function eventsBetween(loop, from, to) {
    if (!isRunning(loop) || !(to > from)) return [];
    const out = [];
    for (const ev of loop.events) {
      let k = Math.max(0, Math.ceil((from - loop.startedAt - ev.at - EPS) / loop.len));
      for (let when = loop.startedAt + k * loop.len + ev.at; when < to - EPS; k++, when += loop.len) {
        if (when >= from - EPS && k !== ev.bornPass) out.push({ ev, when });
      }
    }
    return out.sort((a, b) => a.when - b.when);
  }

  /* ---------- Save my song: the loop as a sound file, made on this device ---------- */

  const EXPORT = { passes: 2, tailSeconds: 2, maxSeconds: 60, sampleRate: 44100 };

  /**
   * What a saved file contains: the loop played `passes` times (so it sounds like a loop), then a
   * short tail for echoes and fades. Every event plays in every pass; nothing is "born" in a file.
   * Returns null for an empty loop. Long loops play fewer times so the file stays small.
   */
  function exportPlan(loop, opts = EXPORT) {
    if (!loop.events.length) return null;
    const room = Math.max(1, Math.floor((opts.maxSeconds - opts.tailSeconds) / loop.len));
    const passes = Math.max(1, Math.min(opts.passes, room));
    const events = [];
    for (let p = 0; p < passes; p++) {
      for (const ev of loop.events) events.push({ ev, when: p * loop.len + ev.at });
    }
    events.sort((a, b) => a.when - b.when);
    return { passes, seconds: passes * loop.len + opts.tailSeconds, events };
  }

  /** Mono samples (-1..1) -> the bytes of a 16-bit PCM WAV file. Out-of-range samples are clamped. */
  function encodeWav(samples, sampleRate) {
    const bytes = new Uint8Array(44 + samples.length * 2);
    const view = new DataView(bytes.buffer);
    const text = (at, s) => { for (let i = 0; i < s.length; i++) bytes[at + i] = s.charCodeAt(i); };
    text(0, "RIFF");
    view.setUint32(4, 36 + samples.length * 2, true);
    text(8, "WAVE");
    text(12, "fmt ");
    view.setUint32(16, 16, true); // fmt chunk size
    view.setUint16(20, 1, true); // PCM
    view.setUint16(22, 1, true); // mono
    view.setUint32(24, sampleRate, true);
    view.setUint32(28, sampleRate * 2, true); // bytes per second
    view.setUint16(32, 2, true); // bytes per sample frame
    view.setUint16(34, 16, true); // bits per sample
    text(36, "data");
    view.setUint32(40, samples.length * 2, true);
    for (let i = 0; i < samples.length; i++) {
      const x = Number.isFinite(samples[i]) ? Math.max(-1, Math.min(1, samples[i])) : 0;
      view.setInt16(44 + i * 2, x < 0 ? Math.round(x * 0x8000) : Math.round(x * 0x7fff), true);
    }
    return bytes;
  }

  /** Every beat in [from, to): its time, its number in the loop (0..7), and whether it starts a bar. */
  function beatsBetween(loop, from, to) {
    if (!isRunning(loop) || !(to > from)) return [];
    const b = beatSeconds(loop.cfg);
    const out = [];
    let n = Math.max(0, Math.ceil((from - loop.startedAt - EPS) / b));
    for (let when = loop.startedAt + n * b; when < to - EPS; n++, when = loop.startedAt + n * b) {
      const beat = n % loopBeats(loop.cfg);
      out.push({ when, beat, accent: beat % loop.cfg.beatsPerBar === 0 });
    }
    return out;
  }

  /* ---------- Note names: letters, or Carnatic sargam with C as Sa ---------- */

  const SARGAM = ["Sa", "Ri₁", "Ri", "Ga₁", "Ga", "Ma", "Ma₂", "Pa", "Da₁", "Da", "Ni₁", "Ni"];
  const sargamName = (midi) => SARGAM[((midi % 12) + 12) % 12];
  const NAMINGS = ["letters", "sargam"];
  const nameOf = (midi, naming) => (naming === "sargam" ? sargamName(midi) : noteName(midi));
  /** Scientific name with octave number, e.g. A4, for the advanced readout. */
  const fullName = (midi) => noteName(midi) + (Math.floor(midi / 12) - 1);

  /* ---------- Learn a song ---------- */

  // Songs are written as notes from middle C: C D E F G A B, "#" for sharp, "'" for the next octave
  // up, "," for one down, and one "-" per extra beat. "|" separates phrases. Only traditional and
  // public-domain tunes.
  // The Carnatic exercises are taught in raga Mayamalavagowla: the lower Ri and Da, two black keys (C# and G#).
  const SONG_GROUPS = { start: "Good to start with", more: "More tunes", carnatic: "Carnatic practice, in raga Mayamalavagowla", gitam: "And a first Carnatic song, in raga Malahari" };
  const SONGS = [
    { id: "buns", group: "start", emoji: "🥯", title: "Hot Cross Buns", from: "an old English street cry", bpm: 90,
      notes: "E D C- | E D C- | C C C C D D D D | E D C-" },
    { id: "mary", group: "start", emoji: "🐑", title: "Mary's Little Lamb", from: "an American nursery rhyme, 1830", bpm: 100,
      notes: "E D C D E E E- | D D D- E G G- | E D C D E E E E | D D E D C---" },
    { id: "haenschen", group: "start", emoji: "🎒", title: "Hänschen klein", from: "a German children's song", bpm: 100,
      notes: "G E E- F D D- | C D E F G G G- | G E E- F D D- | C E G G C--- | D D D D D E F- | E E E E E F G- | G E E- F D D- | C E G G C---" },
    { id: "clair", group: "start", emoji: "🌙", title: "Au clair de la lune", from: "an old French folk song", bpm: 120,
      notes: "F F F G A- G- | F A G G F--- | F F F G A- G- | F A G G F--- | G G G G D- D- | G F E D C--- | F F F G A- G- | F A G G F---" },
    // Two beats here are one in the score, so that the frogs can hop in half beats.
    { id: "frogs", group: "start", round: true, emoji: "🐸", title: "The Frogs' Song", from: "an old German round, sung in Japan too", bpm: 160,
      notes: "C- D- E- F- E- D- C--- | E- F- G- A- G- F- E--- | C--- C--- C--- C--- | C C D D E E F F E- D- C---" },
    { id: "london", group: "start", emoji: "🌉", title: "London Bridge", from: "an old English singing game", bpm: 120,
      notes: "G A G F E F G- | D E F- E F G- | G A G F E F G- | D- G- E C--" },
    { id: "ode", group: "start", emoji: "😊", title: "Ode to Joy", from: "Beethoven's 9th Symphony, 1824", bpm: 200, // half beats, for the long-short step at the end of a line
      notes: "E- E- F- G- G- F- E- D- | C- C- D- E- E-- D D--- | E- E- F- G- G- F- E- D- | C- C- D- E- D-- C C---" },
    { id: "twinkle", group: "start", emoji: "⭐", title: "Twinkle, Twinkle", from: "an old French tune", bpm: 96,
      notes: "C C G G A A G- | F F E E D D C- | G G F F E E D- | G G F F E E D- | C C G G A A G- | F F E E D D C-" },
    { id: "saints", group: "start", emoji: "🎺", title: "When the Saints", from: "an African American spiritual", bpm: 130,
      notes: "C E F G---- | C E F G---- | C E F G- E- C- E- D---- | E E D C-- C E- G G G F---- | E F G- E- C- D- C---" },
    // It rocks in 6/8: a beat here is an eighth note in the score, so every line is 12 long.
    { id: "boat", group: "more", round: true, emoji: "🚣", title: "Row Your Boat", from: "an old American round, in print by 1881", bpm: 160,
      notes: "C-- C-- C- D E-- | E- D E- F G----- | C' C' C' G G G E E E C C C | G- F E- D C-----" },
    // Half beats. In F; the last line's low C and the third line's high D are 14 keys apart: see isLong.
    { id: "jacques", group: "more", round: true, emoji: "😴", title: "Frère Jacques", from: "an old French round", bpm: 200,
      notes: "F- G- A- F- F- G- A- F- | A- A#- C'--- A- A#- C'--- | C' D' C' A# A- F- C' D' C' A# A- F- | F- C- F--- F- C- F---" },
    // Half beats. The first half of it: the second goes below the lowest key. Five notes only, and one octave, so a phone has them all.
    { id: "jasmine", group: "more", emoji: "🌼", title: "Jasmine Flower", from: "China, where it's called Mo Li Hua. More than 200 years old", bpm: 190,
      notes: "E- E G A C' C' A G- G A G--- | E- E G A C' C' A G- G A G--- | G- G- G- E G A- A- G--- | E- D E G- E D C- C D C---" },
    // Half beats, two bars a line. On these keys it goes from C# to D', one key past a phone's last one: see isLong.
    { id: "sakura", group: "more", emoji: "🌸", title: "Sakura", from: "Japan, for the cherry blossoms. About 200 years old", bpm: 180,
      notes: "B- B- C#'--- B- B- C#'--- | B- C#'- D'- C#'- B- C#' B G--- | F#- D- F#- G- F#- F# D C#--- | B- C#'- D'- C#'- B- C#' B G--- | F#- D- F#- G- F#- F# D C#--- | B- B- C#'--- B- B- C#'--- | F#- G- C#' B G- F#-------" },
    { id: "macdonald", group: "more", emoji: "🐮", title: "Old MacDonald", from: "a traditional farm song", bpm: 110,
      notes: "F F F C D D C- | A A G G F-- | C F F F C D D C- | A A G G F--" },
    { id: "oldman", group: "more", emoji: "👴", title: "This Old Man", from: "an old English counting song", bpm: 160,
      notes: "G- E- G--- G- E- G--- | A- G- F- E- D- E- F- | E F G- C- C C C- | C D E F G--- | G- D- D- F- E- D- C---" },
    // Two beats here are one in the score: there are quick notes in the middle of it. Every line is 16 long.
    { id: "jingle", group: "more", emoji: "🔔", title: "Jingle Bells", from: "James Lord Pierpont, 1857", bpm: 200,
      notes: "E- E- E--- E- E- E--- | E- G- C-- D E------- | F- F- F-- F F- E- E- E E | E- D- D- E- D--- G---" },
    { id: "birthday", group: "more", emoji: "🎂", title: "Happy Birthday", from: "the Hill sisters' tune, 1893 (free to use)", bpm: 200, // half beats: the first two notes of a line are quick
      notes: "C C D- C- F- E--- | C C D- C- G- F--- | C C C'- A- F- E- D- | A# A# A- F- G- F---" },
    // In F it needs only white keys, but it climbs to D', one white key past a phone's last one: see isLong.
    { id: "auld", group: "more", emoji: "🎆", title: "Auld Lang Syne", from: "Scotland, for midnight on New Year's Eve", bpm: 180, // half beats
      notes: "C- F-- F F- A- G-- F G- A- | F-- F A- C'- D'----- | D'- C'-- A A- F- G-- F G- A- | F-- D D- C- F----- | D'- C'-- A A- F- G-- F G- | D'- C'-- A A- C'- D'----- | D'- C'-- A A- F- G-- F G- A- | F-- D D- C- F-----" },
    { id: "lullaby", group: "more", emoji: "👶", title: "Brahms' Lullaby", from: "Johannes Brahms, 1868", bpm: 140,
      notes: "E E G-- E E- G--- | E G C'- B-- A A- G- | D E F- D- D E F--- | D F B A G- B- C'--- | C C C'--- A F G--- | E C F- G- A- G--- | C C C'--- A F G--- | E C F- E- D- C---" },
    { id: "sarali1", group: "carnatic", emoji: "🌱", title: "Sarali varisai 1", from: "the first Carnatic practice exercise", bpm: 80,
      notes: "C C# E F G G# B C' | C' B G# G F E C# C" },
    { id: "sarali2", group: "carnatic", emoji: "🌿", title: "Sarali varisai 2", from: "the second Carnatic practice exercise", bpm: 80,
      notes: "C C# C C# C C# E F | C C# E F G G# B C' | C' B C' B C' B G# G | C' B G# G F E C# C" },
    { id: "sarali3", group: "carnatic", emoji: "🌳", title: "Sarali varisai 3", from: "the third Carnatic practice exercise", bpm: 80,
      notes: "C C# E C C# E C C# | C C# E F G G# B C' | C' B G# C' B G# C' B | C' B G# G F E C# C" },
    { id: "janta1", group: "carnatic", emoji: "👯", title: "Janta varisai 1", from: "the first Carnatic double-note exercise", bpm: 90,
      notes: "C C C# C# E E F F | G G G# G# B B C' C' | C' C' B B G# G# G G | F F E E C# C# C C" },
    // The tune only. A line here is two rounds of rupaka tala, six beats each; it climbs to a high Ri, one key past a phone's last one: see isLong.
    { id: "gananatha", group: "gitam", emoji: "🪔", title: "Sri Gananatha", from: "Purandara Dasa, about 500 years ago", bpm: 90,
      notes: "F G G# C' C' C#' C#' C' G# G F G | C# F G G# F G G# G F E C# C | C- C# F E C# C C# E C# C- | C# F G G# F G G# G F E C# C | C- C# F E C# C C# E C# C- | F G G# C' C' C#' C#' C' G# G F G | C# F G G# F G G# G F E C# C" },
  ];

  const LETTER = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

  /** "C D# G'-" -> [{ midi, beats, phrase }]. Throws on anything it doesn't understand. */
  function parseSong(text) {
    const out = [];
    let phrase = 0;
    for (const tok of String(text).trim().split(/\s+/)) {
      if (tok === "|") {
        phrase++;
        continue;
      }
      const m = /^([A-G])(#?)([',]*)(-*)$/.exec(tok);
      if (!m) throw new Error("bad note " + tok);
      const shift = [...m[3]].reduce((n, c) => n + (c === "'" ? 12 : -12), 0);
      out.push({ midi: BASE_MIDI + LETTER[m[1]] + (m[2] ? 1 : 0) + shift, beats: 1 + m[4].length, phrase });
    }
    return out;
  }

  const songById = (id) => SONGS.find((s) => s.id === id) || null;

  // A name as a tune, the way French composers did it a hundred years ago: write the alphabet in rows of seven under the
  // notes A to G, so A, H, O and V are all A. Here on the white keys of one octave.
  const NAME = { most: 10, bpm: 110 };
  const letterNote = (letter) => "ABCDEFG"[(letter.charCodeAt(0) - 65) % 7];
  /** The letters as a song to listen to and learn; its last note is long. */
  function nameSong(letters) {
    const notes = letters.map((l, i) => letterNote(l) + (i === letters.length - 1 ? "-" : "")).join(" ");
    return { id: "name", title: `🙋 ${letters.join("")}`, from: "your own letters", bpm: NAME.bpm, notes };
  }
  /** The lesson box while the letters are being picked. */
  const createName = (letters = []) => ({ kind: "name", piece: { title: "🙋 My name's tune" }, letters, song: nameSong(letters), notes: letters.length ? parseSong(nameSong(letters).notes) : [], index: 0, done: false });

  /** A lesson waits for the right key each time: no timer, no score to lose, only progress. */
  function createLesson(song, byHeart = false, round = false) {
    return { kind: "song", song, piece: song, notes: parseSong(song.notes), round: Boolean(round && song.round), ...fresh(byHeart) };
  }

  // `tries` counts wrong tries at the note it waits for now; `helped`, the notes the glow had to show by heart.
  const fresh = (byHeart) => ({ index: 0, mistakes: 0, done: false, byHeart, tries: 0, helped: 0 });
  const TRIES = 2;

  /** Does the next key or pad glow? By heart only the first one does, or one missed twice: nobody stays stuck. */
  const lessonGlows = (lesson) => {
    if (!lessonTarget(lesson)) return false;
    if (lesson.kind === "parrot") return !lesson.listening && lesson.tries >= TRIES;
    return !lesson.byHeart || lesson.index === 0 || lesson.tries >= TRIES;
  };

  function missed(lesson) {
    lesson.mistakes++;
    lesson.tries++;
    if (lesson.byHeart && lesson.index > 0 && lesson.tries === TRIES) lesson.helped++;
  }

  function movedOn(lesson) {
    lesson.tries = 0;
    lesson.index++;
    lesson.done = lesson.index >= lesson.notes.length;
  }

  const lessonTarget = (lesson) => (lesson && !lesson.done ? lesson.notes[lesson.index] : null);

  /** Pressing a note during a lesson: the right one moves on, a wrong one just counts as a try. */
  function lessonPress(lesson, midi) {
    const target = lessonTarget(lesson);
    if (!target) return { ok: false, done: Boolean(lesson && lesson.done) };
    if (midi !== target.midi) {
      missed(lesson);
      return { ok: false, done: false, hint: midi < target.midi ? "higher" : "lower" };
    }
    movedOn(lesson);
    return { ok: true, done: lesson.done };
  }

  /** When each note of a song starts and how long it lasts, in seconds, for the Listen button. */
  function songTimeline(notes, bpm) {
    const beat = 60 / clampTempo(bpm);
    let t = 0;
    return notes.map((n) => {
      const item = { midi: n.midi, at: t, dur: n.beats * beat * 0.9 };
      t += n.beats * beat;
      return item;
    });
  }

  /* ---------- A round: the parrot sings the same song, one line behind ---------- */

  // A song with `round: true` has lines of one length that sound good on top of each other (tested).
  const ROUND = { level: 0.55, gap: 0.15 }; // gap: seconds
  const lineBeats = (notes) => notes.filter((n) => n.phrase === 0).reduce((sum, n) => sum + n.beats, 0);

  /** What the parrot sings while you hold note `i`: [{ midi, at, dur }] in seconds. After your last note, it finishes alone. */
  function parrotBehind(notes, i, beat) {
    const starts = [];
    notes.reduce((t, n) => (starts.push(t), t + n.beats), 0);
    const from = starts[i] - lineBeats(notes);
    const to = i + 1 < notes.length ? from + notes[i].beats : Infinity;
    return notes.map((n, k) => ({ midi: n.midi, at: (starts[k] - from) * beat, dur: n.beats * beat * 0.9, k }))
      .filter(({ k }) => starts[k] >= from && starts[k] < to).map(({ midi, at, dur }) => ({ midi, at, dur }));
  }

  /** Seconds in one beat, the way you play: half the speed so far, half your last note. Never wildly fast or slow. */
  function followPace(lesson, at) {
    const usual = 60 / clampTempo(lesson.song.bpm);
    const last = lesson.last;
    const yours = last ? (at - last.at) / last.beats : usual;
    lesson.pace = Math.min(usual * 2, Math.max(usual / 2, ((lesson.pace || usual) + yours) / 2));
    lesson.last = { at, beats: lesson.notes[lesson.index - 1].beats };
    return lesson.pace;
  }

  /** If you play faster than it can sing, its notes queue up: never two at once, never out of order. */
  function afterLast(lesson, when) {
    lesson.sung = Math.max(when, (lesson.sung || 0) + ROUND.gap);
    return lesson.sung;
  }

  /** Both voices, for Listen. */
  function roundTimeline(notes, bpm) {
    const one = songTimeline(notes, bpm);
    const later = lineBeats(notes) * 60 / clampTempo(bpm);
    return one.concat(one.map((n) => ({ ...n, at: n.at + later, parrot: true })));
  }

  /* ---------- Copy the parrot: an ear game ---------- */

  // C D E G A: any order of these five sounds like a tune, and they are all white keys.
  const PARROT_KEYS = [0, 2, 4, 7, 9];
  const PARROT = { first: 2, most: 10, bpm: 100 };

  /** The next note is one or two keys away from the last one in PARROT_KEYS, never the same: easy to hear, and easy to see. */
  function parrotNote(last, rand) {
    const at = last ? PARROT_KEYS.indexOf(last.midi - BASE_MIDI) : -1;
    const near = PARROT_KEYS.filter((k, i) => !last || (i !== at && Math.abs(i - at) <= 2));
    return { midi: BASE_MIDI + near[Math.min(near.length - 1, Math.floor(rand() * near.length))], beats: 1, phrase: 0 };
  }

  /** The parrot plays a few notes, the child plays them back, and the tune grows by one. `listening`: it's the parrot's turn. */
  function createParrot(rand) {
    const notes = [];
    while (notes.length < PARROT.first) notes.push(parrotNote(notes[notes.length - 1], rand));
    return { kind: "parrot", piece: { title: "🦜 Copy the parrot" }, song: { bpm: PARROT.bpm }, notes, rand, index: 0, tries: 0, done: false, listening: true };
  }

  /** A note in any octave counts. A wrong one: hear it again from the start, nothing is lost. After two misses the keys glow. */
  function parrotPress(lesson, midi) {
    const target = lessonTarget(lesson);
    if (!target || lesson.listening) return { waits: true };
    const off = (((midi - target.midi) % 12) + 12) % 12;
    if (off) {
      lesson.tries++;
      lesson.index = 0;
      lesson.listening = true;
      return { ok: false, hint: midi % 12 < target.midi % 12 ? "higher" : "lower" };
    }
    lesson.index++;
    if (lesson.index < lesson.notes.length) return { ok: true };
    if (lesson.notes.length >= PARROT.most) {
      lesson.done = true;
      return { ok: true, done: true };
    }
    const learnt = lesson.notes.length;
    lesson.notes.push(parrotNote(lesson.notes[learnt - 1], lesson.rand));
    Object.assign(lesson, { index: 0, tries: 0, listening: true });
    return { ok: true, learnt };
  }

  /* ---------- Happy or sad? Three keys together: a chord ---------- */

  // The middle key makes the difference: 4 keys above the lowest is a major chord, 3 a minor one. All fit the phone keyboard.
  const MOODS = { happy: [0, 4, 7], sad: [0, 3, 7] };
  /** What an instrument plays when it is picked: C E G and the next C, in steps from C, seconds between them, and how long each rings. */
  const HELLO = { steps: [0, 4, 7, 12], gap: 0.18, ring: 0.25, last: 0.7 };

  const MOOD = { shown: [0, 5], roots: [0, 1, 2, 3, 4, 5], guesses: 4, ring: 1.6, gap: 0 };

  const chord = (root, mood) => MOODS[mood].map((k) => ({ midi: BASE_MIDI + root + k, beats: 1, phrase: 0 }));

  /** First the child plays happy and sad chords (`shown`: from C, then from F), then says which one it hears. */
  function createMood(rand) {
    const plan = MOOD.shown.flatMap((r) => ["happy", "sad"].map((mood) => ({ root: r, mood })));
    let last = null;
    const moods = ["happy", "sad", "happy", "sad"];
    for (let i = 0; i < MOOD.guesses; i++) {
      const mood = moods.splice(Math.min(moods.length - 1, Math.floor(rand() * moods.length)), 1)[0];
      const near = MOOD.roots.filter((r) => r !== last);
      last = near[Math.min(near.length - 1, Math.floor(rand() * near.length))];
      plan.push({ root: last, mood, ear: true });
    }
    return moodStep({ kind: "mood", piece: { title: "😀 Happy or sad?" }, plan, at: -1, right: 0, done: false });
  }

  /** On to the next chord, or the end. `waits`: a chord is sounding, and keys are only sounds. */
  function moodStep(lesson) {
    lesson.at++;
    if (lesson.at >= lesson.plan.length) return Object.assign(lesson, { done: true, waits: true });
    const { root, mood, ear } = lesson.plan[lesson.at];
    return Object.assign(lesson, { notes: chord(root, mood), mood, ear: Boolean(ear), pressed: [], index: 0, waits: false });
  }

  /** A key of the chord counts once, in any order and any octave; others are only sounds. */
  function moodPress(lesson, midi) {
    if (lesson.waits || lesson.ear || lesson.done) return { waits: true };
    const i = lesson.notes.findIndex((n) => (n.midi - midi) % 12 === 0);
    if (i < 0 || lesson.pressed.includes(i)) return { ok: false };
    lesson.pressed.push(i);
    lesson.waits = lesson.pressed.length === lesson.notes.length;
    return { ok: true, whole: lesson.waits };
  }

  /** One answer for each question; null when it isn't time for one. */
  function earGuess(lesson, truth, said) {
    if (!lesson.ear || lesson.waits || lesson.done) return null;
    lesson.waits = true;
    if (said === truth) lesson.right++;
    return said === truth;
  }

  const moodGuess = (lesson, mood) => earGuess(lesson, lesson.mood, mood);

  /* ---------- Up or down? Two keys, one after the other ---------- */

  // White keys of the phone keyboard only. `leaps`: how many white keys apart the moving questions are, wide first, then closer.
  const CLIMB = {
    whites: [0, 2, 4, 5, 7, 9, 11, 12],
    shown: [["up", 0, 7], ["down", 7, 0], ["same", 4, 4]],
    leaps: [5, 3, 2, 1],
    guesses: 6, ring: 0.6, gap: 0.7,
  };

  /** First the child plays one that goes up, one that goes down and one that stays; then says what it hears, twice each. */
  function createClimb(rand) {
    const pick = (list) => list[Math.min(list.length - 1, Math.floor(rand() * list.length))];
    const plan = CLIMB.shown.map(([way, a, b]) => ({ way, steps: [a, b] }));
    const ways = ["up", "up", "down", "down", "same", "same"];
    const leaps = CLIMB.leaps.slice();
    while (ways.length) {
      const way = ways.splice(ways.indexOf(pick(ways)), 1)[0];
      const leap = way === "same" ? 0 : leaps.shift();
      const pairs = CLIMB.whites.slice(leap).map((high, i) => [CLIMB.whites[i], high]).filter(([low, high]) => !leap || high - low > 1); // E and F are too close
      const [low, high] = pick(pairs);
      plan.push({ way, steps: way === "down" ? [high, low] : [low, high], ear: true });
    }
    return climbStep({ kind: "climb", piece: { title: "🐦 Up or down?" }, plan, at: -1, right: 0, done: false });
  }

  function climbStep(lesson) {
    lesson.at++;
    if (lesson.at >= lesson.plan.length) return Object.assign(lesson, { done: true, waits: true });
    const { way, steps, ear } = lesson.plan[lesson.at];
    return Object.assign(lesson, { notes: steps.map((k) => ({ midi: BASE_MIDI + k, beats: 1, phrase: 0 })), way, ear: Boolean(ear), index: 0, waits: false });
  }

  /** The two keys in their order. Not any octave: a C from the other end would turn up into down. */
  function climbPress(lesson, midi) {
    if (lesson.waits || lesson.ear || lesson.done) return { waits: true };
    if (midi !== lesson.notes[lesson.index].midi) return { ok: false };
    lesson.index++;
    lesson.waits = lesson.index === lesson.notes.length;
    return { ok: true, whole: lesson.waits };
  }

  const climbGuess = (lesson, way) => earGuess(lesson, lesson.way, way);

  /* ---------- Guess the song: the first two lines of one, and three pictures ---------- */

  // Tunes that many families know; all of them fit on a phone's keys.
  const GUESS = { songs: ["mary", "twinkle", "boat", "jingle", "birthday", "london", "macdonald", "jacques", "buns", "ode"], lines: 2, choices: 3, guesses: 5 };

  const dealer = (rand) => (list, n) => {
    const rest = list.slice();
    return Array.from({ length: n }, () => rest.splice(Math.min(rest.length - 1, Math.floor(rand() * rest.length)), 1)[0]);
  };

  function createGuess(rand) {
    const deal = dealer(rand);
    const plan = deal(GUESS.songs, GUESS.guesses).map((id) => {
      const others = deal(GUESS.songs.filter((s) => s !== id), GUESS.choices - 1);
      return { id, choices: deal([id, ...others], GUESS.choices) };
    });
    return guessStep({ kind: "guess", piece: { title: "🎧 Guess the song" }, plan, at: -1, right: 0, done: false });
  }

  function guessStep(lesson) {
    lesson.at++;
    if (lesson.at >= lesson.plan.length) return Object.assign(lesson, { done: true, waits: true });
    const { id, choices } = lesson.plan[lesson.at];
    const tune = songById(id);
    return Object.assign(lesson, { id, tune, choices, notes: parseSong(tune.notes).filter((n) => n.phrase < GUESS.lines), ear: true, waits: false });
  }

  const guessPress = () => ({ waits: true }); // the keys are only sounds here
  function guessGuess(lesson, id) {
    const right = earGuess(lesson, lesson.id, id);
    if (right === false) lesson.plan[lesson.at].missed = true;
    return right;
  }
  /** Three songs of this game to learn next: the ones that were hard to guess come first. */
  const guessOffers = (lesson) => [...lesson.plan.filter((p) => p.missed), ...lesson.plan.filter((p) => !p.missed)].slice(0, GUESS.choices).map((p) => p.id);

  /* ---------- Who's playing? The same little tune, and two or three instruments to choose from ---------- */

  const WHO = { steps: [0, 4, 7, 12, 7, 4, 0], choices: [2, 2, 3, 3, 3, 3], gap: 0.3, ring: 0.45 };

  function createWho(rand) {
    const deal = dealer(rand), all = INSTRUMENTS.map((i) => i.id);
    const plan = deal(all, WHO.choices.length).map((id, i) => ({ id, choices: deal([id, ...deal(all.filter((o) => o !== id), WHO.choices[i] - 1)], WHO.choices[i]) }));
    return whoStep({ kind: "who", piece: { title: "👂 Who's playing?" }, plan, at: -1, right: 0, done: false });
  }

  function whoStep(lesson) {
    lesson.at++;
    if (lesson.at >= lesson.plan.length) return Object.assign(lesson, { done: true, waits: true });
    const { id, choices } = lesson.plan[lesson.at];
    return Object.assign(lesson, { id, voice: id, choices, notes: WHO.steps.map((k) => ({ midi: BASE_MIDI + k, beats: 1, phrase: 0 })), ear: true, waits: false });
  }

  /* ---------- Learn a rhythm, on the drums or the mridangam ---------- */

  // How fast Listen plays a song or rhythm: first as it goes, then slower to catch every note, then faster for fun.
  const PACES = [{ emoji: "♪", name: "Listen", times: 1 }, { emoji: "🐢", name: "Slower", times: 0.6 }, { emoji: "🐇", name: "Faster", times: 1.5 }];

  // Rhythms are the drums of one kit (kick, snare, hat, clap, or thom, tha, dhi, nam), one per step, with one "-" per extra step and
  // "|" between phrases. `perBeat` is how many strokes fit in one beat: Carnatic students play the same
  // pattern in first speed (1 per beat), then second speed (2 per beat), and so on.
  const RHYTHMS = [
    { id: "stomp", emoji: "👣", title: "Stomp, stomp, clap", from: "two stomps and a clap: people do it with their feet, too", bpm: 84, perBeat: 2,
      strokes: "kick kick clap- | kick kick clap- | kick kick clap- | kick kick clap-" },
    { id: "pop", emoji: "🎸", title: "Good old pop song", from: "you can hear this one in a thousand songs", bpm: 92, perBeat: 2,
      strokes: "kick hat snare hat | kick hat snare hat | kick hat snare hat | kick hat snare hat" },
    // `words`: a syllable for every stroke, to say while playing. A word you know keeps the beat for you.
    { id: "fruit", emoji: "🍉", title: "Fruit salad", from: "a rhythm made of words! Say every fruit out loud while you play it", bpm: 84, perBeat: 2,
      strokes: "kick hat snare hat | kick- snare- | kick hat snare hat | kick- snare- | kick snare- hat | kick snare- hat | kick hat snare hat | clap---",
      words: "wa ter me lon | man go | wa ter me lon | man go | ba na na | ba na na | wa ter me lon | plum!" },
    { id: "train", emoji: "🚂", title: "Choo-choo train", from: "long, short-short, like wheels on the rails", bpm: 96, perBeat: 2,
      strokes: "kick- snare snare kick- snare snare | kick- snare snare kick- snare snare" },
    { id: "elephant", emoji: "🐘", title: "Elephant and mouse", from: "big slow steps, then tiny quick ones", bpm: 88, perBeat: 2,
      strokes: "kick- kick- hat hat hat- | kick- kick- hat hat hat- | kick- hat hat kick- hat hat | kick hat kick hat clap---" },
    { id: "waltz", emoji: "🎠", title: "Merry-go-round", from: "a waltz. Count ONE two three, ONE two three, and turn round and round", bpm: 132, perBeat: 1,
      strokes: "kick hat hat | kick hat hat | kick hat hat | kick snare snare | kick hat hat | kick hat hat | kick snare snare | clap--" },
    { id: "five", emoji: "🦘", title: "Two steps, three hops", from: "in fives: one two, one two three. Carnatic music has a tala like that, Khanda Chapu", bpm: 104, perBeat: 2,
      strokes: "kick hat snare hat hat | kick hat snare hat hat | kick hat snare hat hat | kick hat clap--" },
    { id: "thomnam", emoji: "🥁", title: "Thom and Nam", from: "a warm-up: the big bass head, then the ringing one", bpm: 76, perBeat: 1,
      strokes: "thom- nam- | thom- nam- | thom nam thom nam | thom nam nam-" },
    { id: "tiffin", emoji: "🍛", title: "Idli, vadai, sambar", from: "a rhythm made of words! Say your breakfast out loud while you play it", bpm: 80, perBeat: 2,
      strokes: "thom- nam- | thom- nam- | thom nam thom nam | tha- dhi- | tha- dhi- | tha dhi tha dhi | thom nam thom nam | thom---",
      words: "id li | va dai | id li va dai | sam bar | sam bar | chut ney chut ney | id li va dai | yum!" },
    { id: "tdtn1", emoji: "🐢", title: "Tha Dhi Thom Nam", from: "one of the first mridangam exercises, in first speed", bpm: 72, perBeat: 1,
      strokes: "tha dhi thom nam | tha dhi thom nam | tha dhi thom nam | tha dhi thom nam" },
    { id: "tdtn2", emoji: "🐇", title: "Tha Dhi Thom Nam, faster", from: "the same exercise in second speed: two strokes in every beat", bpm: 66, perBeat: 2,
      strokes: "tha dhi thom nam tha dhi thom nam | tha dhi thom nam tha dhi thom nam" },
    { id: "adi", emoji: "💃", title: "An 8-beat groove", from: "a little pattern that fills Adi talam, the 8-beat cycle", bpm: 80, perBeat: 1,
      strokes: "thom- tha dhi nam- dhi nam | thom tha thom tha dhi- nam-" },
  ];
  const kitOf = (rhythm) => drumById(parseRhythm(rhythm.strokes)[0].drum).kit;

  /** "thom- tha | nam" -> [{ drum, steps, phrase }]. Throws on anything it doesn't understand. */
  function parseRhythm(text) {
    const out = [];
    let phrase = 0;
    for (const tok of String(text).trim().split(/\s+/)) {
      if (tok === "|") {
        phrase++;
        continue;
      }
      const m = /^([a-z]+)(-*)$/.exec(tok);
      if (!m || !drumById(m[1])) throw new Error("bad stroke " + tok);
      out.push({ drum: m[1], steps: 1 + m[2].length, phrase });
    }
    return out;
  }

  const rhythmById = (id) => RHYTHMS.find((r) => r.id === id) || null;

  /** Same idea as a song lesson: it waits for the right pad, with no timer and no score. */
  /** Gives every stroke its syllable; the words must be cut into the same phrases as the strokes. */
  function withWords(notes, words) {
    if (!words) return notes;
    const said = words.split("|").flatMap((part, phrase) => part.trim().split(/\s+/).map((word) => ({ word, phrase })));
    if (said.length !== notes.length || said.some((s, i) => s.phrase !== notes[i].phrase)) throw new Error("the words don't fit the strokes");
    return notes.map((n, i) => ({ ...n, word: said[i].word }));
  }
  function createRhythmLesson(rhythm, byHeart = false) {
    return { kind: "rhythm", rhythm, piece: rhythm, notes: withWords(parseRhythm(rhythm.strokes), rhythm.words), ...fresh(byHeart) };
  }

  // Words to make your own rhythm from. Each fills four small steps, so any words in any order keep the beat;
  // the dashes sit where the word is slow when you say it: ba-NA-na, straw-ber-ryyy.
  const LARDER = [
    { id: "melon", emoji: "🍉", name: "watermelon", words: "wa ter me lon", strokes: "kick hat snare hat" },
    { id: "mango", emoji: "🥭", name: "mango", words: "man go", strokes: "kick- snare-" },
    { id: "banana", emoji: "🍌", name: "banana", words: "ba na na", strokes: "kick snare- hat" },
    { id: "berry", emoji: "🍓", name: "strawberry", words: "straw ber ry", strokes: "kick hat snare-" },
    { id: "pine", emoji: "🍍", name: "pineapple", words: "pine ap ple", strokes: "kick- snare hat" },
    { id: "peach", emoji: "🍑", name: "peach", words: "peach", strokes: "clap---" },
    { id: "broccoli", emoji: "🥦", name: "broccoli", words: "broc co li", strokes: "kick hat hat-" },
    { id: "corn", emoji: "🌽", name: "corn", words: "corn", strokes: "kick---" },
  ];
  const MIX = { most: 6, bpm: 84, perBeat: 2 };
  /** The picked words as a rhythm to listen to and learn. */
  function mixRhythm(picked) {
    const join = (key) => picked.map((p) => p[key]).join(" | ");
    return { id: "mix", title: `🧺 ${picked.map((p) => p.emoji).join("")}`, from: "your own words! Say them out loud while you play", bpm: MIX.bpm, perBeat: MIX.perBeat, strokes: join("strokes"), words: join("words") };
  }
  /** The lesson box while the words are being picked. */
  function createMix(picked = []) {
    const rhythm = mixRhythm(picked);
    return { kind: "mix", piece: { title: "🧺 My own words" }, picked, rhythm, notes: picked.length ? withWords(parseRhythm(rhythm.strokes), rhythm.words) : [], index: 0, done: false };
  }

  /** Hitting a pad during a rhythm lesson: the right stroke moves on; a wrong one says which it was. */
  function rhythmPress(lesson, drum) {
    const target = lessonTarget(lesson);
    if (!target || lesson.kind !== "rhythm") return { ok: false, done: Boolean(lesson && lesson.done) };
    if (drum !== target.drum) {
      missed(lesson);
      return { ok: false, done: false, played: drum };
    }
    movedOn(lesson);
    return { ok: true, done: lesson.done };
  }

  /** When each stroke lands, in seconds, for Listen. */
  function rhythmTimeline(strokes, bpm, perBeat = 1) {
    const step = 60 / clampTempo(bpm) / Math.max(1, perBeat);
    let t = 0;
    return strokes.map((s) => {
      const item = { drum: s.drum, at: t, dur: s.steps * step };
      t += s.steps * step;
      return item;
    });
  }

  /** The octave shift that puts a song's notes on the keys (the 17 keys span C to the E above). */
  /** A song that climbs past the thirteenth key: a phone then shows two keys more. */
  const isLong = (notes) => notes.some((n) => n.midi - BASE_MIDI - 12 * octaveForSong(notes) > 12);

  function octaveForSong(notes) {
    const lo = Math.min(...notes.map((n) => n.midi));
    return clampOctave(Math.floor((lo - BASE_MIDI) / 12));
  }

  /* ---------- Make up a tune: five keys that always fit, over a soft tambura ---------- */

  // Ragas with the same five notes going up and coming down. `keys` counts from Sa (C); `drone` is the note the tambura
  // plucks besides Sa: Pa, or Ma in a raga that has no Pa.
  const RAGAS = [
    { id: "mohanam", name: "Mohanam", keys: [0, 2, 4, 7, 9], drone: 7, about: "bright and friendly" },
    { id: "hamsadhwani", name: "Hamsadhwani", keys: [0, 2, 4, 7, 11], drone: 7, about: "sparkly, good for a beginning" },
    { id: "hindolam", name: "Hindolam", keys: [0, 3, 5, 8, 10], drone: 5, about: "soft, like an evening" },
  ];
  const ragaById = (id) => RAGAS.find((r) => r.id === id) || null;
  const TUNE = { most: 32, longestGap: 1.5, ring: 0.7 }; // notes kept, and seconds
  const TAMBURA = { every: 1.1, ring: 2.4, level: 0.3, wakes: 9 }; // seconds; after `wakes` plucks without a key it falls asleep

  function createTune(id) {
    const raga = ragaById(id) || RAGAS[0];
    // Low Pa (or Ma), Sa, Sa, low Sa: the four strings of a tambura.
    const strings = [raga.drone - 12, 0, 0, -12].map((k) => BASE_MIDI + k);
    return { kind: "tune", piece: { title: "🎶 Make up a tune" }, raga, strings, notes: [], index: 0, done: false };
  }
  const inRaga = (raga, midi) => raga.keys.includes((((midi - BASE_MIDI) % 12) + 12) % 12);
  /** A key of the raga joins the tune (the last TUNE.most are kept); any other key is only a sound. */
  function tunePress(lesson, midi, at) {
    if (!inRaga(lesson.raga, midi)) return false;
    lesson.notes.push({ midi, at });
    if (lesson.notes.length > TUNE.most) lesson.notes.shift();
    lesson.index = lesson.notes.length;
    return true;
  }
  /** The tune as it was played, long waits made shorter: [{ midi, at, dur }]. */
  function tuneTimeline(notes) {
    let at = 0;
    return notes.map((n, i) => {
      const gap = i + 1 < notes.length ? Math.min(TUNE.longestGap, Math.max(0, notes[i + 1].at - n.at)) : TUNE.ring;
      const out = { midi: n.midi, at, dur: Math.max(0.12, Math.min(TUNE.ring, gap)) };
      at += gap;
      return out;
    });
  }

  const api = {
    PACES,
    NOTE_NAMES, BASE_MIDI, OCTAVE_MIN, OCTAVE_MAX, OCTAVE_WORDS, PIANO_CODES, OCTAVE_DOWN, OCTAVE_UP,
    codeLabel, isBlack, noteName, midiToFreq, pianoKeys, clampOctave, noteForIndex, noteForCode,
    KITS, DRUMS, drumsOf, drumForCode, drumById, KNOBS, FADER_START, INSTRUMENTS, FAMILIES, VOICES, nextInstrument, pct, knobParams, faderGain, knobWord,
    LOOP, TEMPO_MIN, TEMPO_MAX, BAR_CHOICES, beatSeconds, loopBeats, loopSeconds, stepSeconds, quantize,
    createLoop, isRunning, passAt, positionAt, beatAt, recordEvent, noteLength, eventsBetween, beatsBetween,
    clampTempo, setTempo, setBars, STEPS_PER_BAR, BEATS, layBeat, lastPlayed, takeBack, gridSteps, stepIsOn, toggleStep, stepAt,
    SARGAM, sargamName, NAMINGS, nameOf, fullName, SONG_GROUPS, SONGS, parseSong, songById, NAME, letterNote, nameSong, createName, createLesson, lessonTarget, lessonGlows,
    lessonPress, songTimeline, ROUND, lineBeats, parrotBehind, followPace, afterLast, roundTimeline, isLong, octaveForSong, EXPORT, exportPlan, encodeWav, RHYTHMS, LARDER, MIX, mixRhythm, createMix, kitOf, parseRhythm, rhythmById, createRhythmLesson,
    rhythmPress, rhythmTimeline, HELLO, PARROT, createParrot, parrotPress, MOOD, createMood, moodStep, moodPress, moodGuess,
    CLIMB, createClimb, climbStep, climbPress, climbGuess,
    GUESS, createGuess, guessStep, guessPress, guessGuess, guessOffers,
    WHO, createWho, whoStep,
    RAGAS, TUNE, TAMBURA, ragaById, createTune, inRaga, tunePress, tuneTimeline,
  };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.AmuseLogic = api;
})(this);
