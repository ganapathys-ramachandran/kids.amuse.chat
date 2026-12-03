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

  const DRUMS = [
    { id: "kick", name: "Kick", says: "boom", code: "Digit1" },
    { id: "snare", name: "Snare", says: "tak", code: "Digit2" },
    { id: "hat", name: "Hi-hat", says: "tss", code: "Digit3" },
    { id: "clap", name: "Clap", says: "clap", code: "Digit4" },
  ];
  const drumForCode = (code) => DRUMS.find((d) => d.code === code) || null;

  /* ---------- Knobs and faders: 0..100 in, sound settings out ---------- */

  const KNOBS = [
    { id: "brightness", name: "Brightness", words: ["muffled", "mellow", "sparkly"], start: 70 },
    { id: "echo", name: "Echo", words: ["none", "roomy", "canyon"], start: 15 },
    { id: "wobble", name: "Wobble", words: ["steady", "wavy", "wibbly"], start: 0 },
    { id: "fade", name: "Fade out", words: ["short", "medium", "long"], start: 25 },
  ];
  const FADER_START = 80;
  const VOICES = ["piano", "synth"];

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

  function createLoop(cfg = LOOP) {
    return { cfg, len: loopSeconds(cfg), events: [], startedAt: null };
  }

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

  const api = {
    NOTE_NAMES, BASE_MIDI, OCTAVE_MIN, OCTAVE_MAX, OCTAVE_WORDS, PIANO_CODES, OCTAVE_DOWN, OCTAVE_UP,
    codeLabel, isBlack, noteName, midiToFreq, pianoKeys, clampOctave, noteForIndex, noteForCode,
    DRUMS, drumForCode, KNOBS, FADER_START, VOICES, pct, knobParams, faderGain, knobWord,
    LOOP, beatSeconds, loopBeats, loopSeconds, stepSeconds, quantize, createLoop, isRunning,
    passAt, positionAt, beatAt, recordEvent, noteLength, eventsBetween, beatsBetween,
  };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.AmuseLogic = api;
})(this);
