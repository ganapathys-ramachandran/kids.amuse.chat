// Pure logic tests, including corner cases. Node built-ins only: node --test tests/
"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const L = require("../site/js/logic.js");

const close = (a, b, eps = 1e-6, msg) => assert.ok(Math.abs(a - b) < eps, `${msg || ""} ${a} != ${b}`);

/* ---------- Notes and the key map ---------- */

test("A4 is 440 Hz and octaves double", () => {
  close(L.midiToFreq(69), 440);
  close(L.midiToFreq(81), 880);
  close(L.midiToFreq(60), 261.6255653, 1e-6, "middle C");
});

test("17 keys, C to E, in piano order with the right black keys", () => {
  const keys = L.pianoKeys();
  assert.equal(keys.length, 17);
  assert.deepEqual(keys.map((k) => k.name), ["C", "C♯", "D", "D♯", "E", "F", "F♯", "G", "G♯", "A", "A♯", "B", "C", "C♯", "D", "D♯", "E"]);
  assert.equal(keys.filter((k) => k.black).length, 7);
  assert.equal(keys.filter((k) => !k.black).length, 10);
  for (const k of keys) assert.equal(k.black, k.name.includes("♯"), k.name);
});

test("computer keys: home row is white keys, row above is black keys, all different", () => {
  const keys = L.pianoKeys();
  assert.equal(new Set(L.PIANO_CODES).size, L.PIANO_CODES.length);
  const whites = keys.filter((k) => !k.black).map((k) => k.label).join("");
  const blacks = keys.filter((k) => k.black).map((k) => k.label).join("");
  assert.equal(whites, "ASDFGHJKL;");
  assert.equal(blacks, "WETYUOP");
  for (const d of L.DRUMS) assert.ok(!L.PIANO_CODES.includes(d.code), d.id);
  assert.ok(!L.PIANO_CODES.includes(L.OCTAVE_DOWN) && !L.PIANO_CODES.includes(L.OCTAVE_UP));
});

test("black keys sit between the right white keys", () => {
  const keys = L.pianoKeys();
  const at = (name, nth = 0) => keys.filter((k) => k.name === name)[nth];
  assert.equal(at("C♯").whitesBefore, 1); // between C and D
  assert.equal(at("F♯").whitesBefore, 4); // between F and G
  assert.equal(at("A♯").whitesBefore, 6);
  assert.equal(at("D♯", 1).whitesBefore, 9);
});

test("noteForCode follows the octave and ignores other keys", () => {
  assert.equal(L.noteForCode("KeyA", 0), 60);
  assert.equal(L.noteForCode("KeyW", 0), 61);
  assert.equal(L.noteForCode("Semicolon", 0), 76);
  assert.equal(L.noteForCode("KeyA", -2), 36);
  assert.equal(L.noteForCode("KeyK", 1), 84);
  for (const junk of ["KeyQ", "KeyR", "Space", "Digit1", "", undefined, "keya"]) assert.equal(L.noteForCode(junk, 0), null, String(junk));
});

test("octave is clamped and never NaN", () => {
  assert.equal(L.clampOctave(5), L.OCTAVE_MAX);
  assert.equal(L.clampOctave(-9), L.OCTAVE_MIN);
  assert.equal(L.clampOctave("x"), 0);
  assert.equal(L.clampOctave(NaN), 0);
  assert.equal(L.clampOctave(0.6), 1);
  for (let o = L.OCTAVE_MIN; o <= L.OCTAVE_MAX; o++) assert.ok(L.OCTAVE_WORDS[o], "word for octave " + o);
  assert.equal(L.noteForIndex(17, 0), null);
  assert.equal(L.noteForIndex(-1, 0), null);
  assert.equal(L.noteForIndex(1.5, 0), null);
});

test("every playable note is in a comfy hearing range", () => {
  for (let o = L.OCTAVE_MIN; o <= L.OCTAVE_MAX; o++) {
    for (let i = 0; i < 17; i++) {
      const f = L.midiToFreq(L.noteForIndex(i, o));
      assert.ok(f > 60 && f < 1400, `${f} Hz`);
    }
  }
});

test("note names wrap for any MIDI number, even negative", () => {
  assert.equal(L.noteName(72), "C");
  assert.equal(L.noteName(-1), "B");
  assert.ok(L.isBlack(61) && !L.isBlack(64) && L.isBlack(-2));
});

test("drum keys 1 to 4", () => {
  assert.deepEqual(L.DRUMS.map((d) => L.codeLabel(d.code)), ["1", "2", "3", "4"]);
  assert.equal(L.drumForCode("Digit3").id, "hat");
  assert.equal(L.drumForCode("Digit5"), null);
});

/* ---------- Knobs and faders ---------- */

test("pct clamps, rounds and rejects junk", () => {
  assert.equal(L.pct(50.4), 50);
  assert.equal(L.pct(-3), 0);
  assert.equal(L.pct(1e9), 100);
  assert.equal(L.pct("70"), 70);
  for (const junk of [NaN, undefined, null, "", "loud", {}, [], Infinity]) assert.equal(L.pct(junk, 42), 42, String(junk));
});

test("brightness: 200 Hz to 18 kHz, always rising", () => {
  close(L.knobParams("brightness", 0).cutoffHz, 200);
  close(L.knobParams("brightness", 100).cutoffHz, 18000, 1e-6);
  let last = 0;
  for (let v = 0; v <= 100; v++) {
    const c = L.knobParams("brightness", v).cutoffHz;
    assert.ok(c > last, `not rising at ${v}`);
    last = c;
  }
});

test("echo: off at 0, and feedback can never run away", () => {
  assert.deepEqual(L.knobParams("echo", 0), { mix: 0, feedback: 0 });
  for (let v = 0; v <= 100; v++) assert.ok(L.knobParams("echo", v).feedback < 0.6);
  assert.ok(L.knobParams("echo", 1e6).feedback < 0.6, "even with silly input");
});

test("wobble: none at 0, gentle in the middle, up to half a semitone", () => {
  assert.equal(L.knobParams("wobble", 0).depthCents, 0);
  assert.ok(L.knobParams("wobble", 50).depthCents < 15);
  close(L.knobParams("wobble", 100).depthCents, 50);
  const r = L.knobParams("wobble", 100).rateHz;
  assert.ok(r >= 3 && r <= 7);
});

test("fade out: 0.04 s to 3 s", () => {
  close(L.knobParams("fade", 0).releaseSec, 0.04);
  close(L.knobParams("fade", 100).releaseSec, 3, 1e-9);
});

test("knobs fall back to their start value on junk, and unknown knobs throw", () => {
  for (const k of L.KNOBS) {
    assert.deepEqual(L.knobParams(k.id, NaN), L.knobParams(k.id, k.start), k.id);
    for (const value of Object.values(L.knobParams(k.id, "nope"))) assert.ok(Number.isFinite(value), k.id);
  }
  assert.throws(() => L.knobParams("volume11", 50), /unknown knob/);
});

test("knob words: one per third, kid-readable", () => {
  assert.equal(L.knobWord("brightness", 0), "muffled");
  assert.equal(L.knobWord("brightness", 50), "mellow");
  assert.equal(L.knobWord("brightness", 100), "sparkly");
  assert.equal(L.knobWord("wobble", 0), "steady");
  for (const k of L.KNOBS) {
    assert.equal(k.words.length, 3);
    assert.ok(k.start >= 0 && k.start <= 100);
  }
});

test("fader gain: silent at 0, full at 100, squared in between", () => {
  assert.equal(L.faderGain(0), 0);
  assert.equal(L.faderGain(100), 1);
  close(L.faderGain(50), 0.25);
  close(L.faderGain("junk"), Math.pow(L.FADER_START / 100, 2));
});

/* ---------- Loop timing ---------- */

const T0 = 10; // the loop starts 10 s into the audio clock
function running(extra = {}) {
  const loop = L.createLoop(Object.assign({}, L.LOOP, extra));
  loop.startedAt = T0;
  return loop;
}

test("2 bars at 96 bpm is 8 beats, 5 seconds, 32 steps", () => {
  assert.equal(L.loopBeats(), 8);
  close(L.loopSeconds(), 5);
  close(L.beatSeconds(), 0.625);
  close(L.loopSeconds() / L.stepSeconds(), 32);
});

test("quantize snaps to the nearest 16th and wraps the very end to 0", () => {
  const s = L.stepSeconds();
  const len = L.loopSeconds();
  close(L.quantize(0.07, s, len), 0);
  close(L.quantize(0.09, s, len), s);
  close(L.quantize(s * 7.4, s, len), s * 7);
  close(L.quantize(len - 0.01, s, len), 0);
  for (let i = 0; i < 500; i++) {
    const q = L.quantize(Math.random() * len, s, len);
    assert.ok(q >= 0 && q < len);
    close(q / s, Math.round(q / s), 1e-6, "on a step");
  }
});

test("position and pass wrap every loop length", () => {
  const loop = running();
  close(L.positionAt(loop, T0 + 1.25), 1.25);
  close(L.positionAt(loop, T0 + 6.25), 1.25);
  assert.equal(L.passAt(loop, T0 + 4.99), 0);
  assert.equal(L.passAt(loop, T0 + 5), 1);
  assert.equal(L.beatAt(loop, T0), 0);
  assert.equal(L.beatAt(loop, T0 + 0.63), 1);
  assert.equal(L.beatAt(loop, T0 + 4.99), 7);
  assert.equal(L.beatAt(loop, T0 + 5.01), 0);
});

test("nothing records unless the loop is running", () => {
  const loop = L.createLoop();
  assert.equal(L.recordEvent(loop, { type: "drum", drum: "kick" }, 3, true), null);
  assert.equal(loop.events.length, 0);
  assert.deepEqual(L.eventsBetween(loop, 0, 100), []);
  assert.deepEqual(L.beatsBetween(loop, 0, 100), []);
});

test("a recorded sound replays once per pass, but not in the pass it was played live", () => {
  const loop = running();
  const ev = L.recordEvent(loop, { type: "drum", drum: "kick" }, T0 + 1.26, true);
  close(ev.at, 1.25);
  assert.equal(ev.bornPass, 0);
  assert.equal(L.eventsBetween(loop, T0, T0 + 5).length, 0, "already heard live");
  const later = L.eventsBetween(loop, T0 + 5, T0 + 20).map((x) => x.when);
  assert.equal(later.length, 3);
  later.forEach((w, i) => close(w, T0 + 1.25 + 5 * (i + 1)));
});

test("a sound snapped forward past the end plays at the start of the next-but-one pass", () => {
  const loop = running();
  const ev = L.recordEvent(loop, { type: "drum", drum: "hat" }, T0 + 4.99, true);
  close(ev.at, 0);
  assert.equal(ev.bornPass, 1, "skip the start of pass 1: it was just heard");
  assert.deepEqual(L.eventsBetween(loop, T0 + 4.9, T0 + 5.1), []);
  close(L.eventsBetween(loop, T0 + 9.9, T0 + 10.1)[0].when, T0 + 10);
});

test("untidy timing keeps the exact moment", () => {
  const loop = running();
  close(L.recordEvent(loop, { type: "drum", drum: "clap" }, T0 + 7.33, false).at, 2.33);
});

test("windows are half-open, so back-to-back windows never play a sound twice", () => {
  const loop = running();
  for (let i = 0; i < 32; i++) loop.events.push({ type: "drum", drum: "hat", at: i * L.stepSeconds(), bornPass: -1 });
  let count = 0;
  for (let t = T0; t < T0 + 15 - 1e-9; t += 0.12) count += L.eventsBetween(loop, t, t + 0.12).length;
  assert.equal(count, 32 * 3);
  const all = L.eventsBetween(loop, T0, T0 + 15).map((x) => x.when);
  assert.deepEqual(all, [...all].sort((a, b) => a - b), "earliest first");
});

test("events before the loop started never play", () => {
  const loop = running();
  loop.events.push({ type: "drum", drum: "kick", at: 0, bornPass: -1 });
  assert.deepEqual(L.eventsBetween(loop, 0, T0), []);
  assert.equal(L.eventsBetween(loop, 0, T0 + 0.01).length, 1);
});

test("empty or backwards windows give nothing", () => {
  const loop = running();
  loop.events.push({ type: "drum", drum: "kick", at: 0, bornPass: -1 });
  assert.deepEqual(L.eventsBetween(loop, T0 + 1, T0 + 1), []);
  assert.deepEqual(L.eventsBetween(loop, T0 + 2, T0 + 1), []);
  assert.deepEqual(L.eventsBetween(loop, NaN, T0 + 1), []);
});

test("beats: 8 per loop, accents on the first beat of each bar", () => {
  const loop = running();
  const beats = L.beatsBetween(loop, T0, T0 + 10);
  assert.equal(beats.length, 16);
  assert.deepEqual(beats.slice(0, 8).map((b) => b.beat), [0, 1, 2, 3, 4, 5, 6, 7]);
  assert.deepEqual(beats.filter((b) => b.accent).map((b) => b.beat), [0, 4, 0, 4]);
  close(beats[9].when, T0 + 9 * 0.625);
});

test("the loop has a size limit", () => {
  const loop = running({ maxEvents: 3 });
  for (let i = 0; i < 3; i++) assert.ok(L.recordEvent(loop, { type: "drum", drum: "kick" }, T0 + i, true));
  assert.equal(L.recordEvent(loop, { type: "drum", drum: "kick" }, T0 + 3.5, true), null);
  assert.equal(loop.events.length, 3);
});

test("note length stays between a blip and the whole loop", () => {
  const loop = running();
  close(L.noteLength(loop, 0.5), 0.5);
  close(L.noteLength(loop, 0), 0.08);
  close(L.noteLength(loop, 99), loop.len);
  close(L.noteLength(loop, NaN), 0.3);
});

test("recorded events are copies: changing the input later doesn't change the loop", () => {
  const loop = running();
  const sound = { type: "note", midi: 60, voice: "piano", dur: 0.3 };
  L.recordEvent(loop, sound, T0 + 1, true);
  sound.midi = 99;
  assert.equal(loop.events[0].midi, 60);
});
