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

test("rhythms made of words have a syllable for every stroke, and an even beat", () => {
  const spoken = L.RHYTHMS.filter((r) => r.words);
  assert.deepEqual(spoken.map((r) => r.id), ["fruit", "tiffin"]);
  for (const r of spoken) {
    const notes = L.createRhythmLesson(r).notes;
    assert.ok(notes.every((n) => n.word), r.id);
    const phrases = notes.reduce((all, n) => ((all[n.phrase] = (all[n.phrase] || 0) + n.steps), all), []);
    assert.deepEqual([...new Set(phrases)], [4], `${r.id}: every phrase is two beats`);
  }
  assert.throws(() => L.createRhythmLesson({ strokes: "kick kick", words: "one" }), /don't fit/);
  assert.throws(() => L.createRhythmLesson({ strokes: "kick | kick", words: "one two" }), /don't fit/);
});

test("a name becomes a tune: the alphabet in rows of seven under A to G", () => {
  assert.equal([..."AHOVBGNUZT"].map(L.letterNote).join(""), "AAAABGGGEF");
  const song = L.nameSong([..."MEENA"]);
  assert.deepEqual([song.title, song.notes], ["🙋 MEENA", "F E E G A-"]);
  const all = [..."ABCDEFGHIJKLMNOPQRSTUVWXYZ"].flatMap((l) => L.createName([l]).notes.map((n) => n.midi - L.BASE_MIDI));
  assert.deepEqual([...new Set(all)].sort((a, b) => a - b), [0, 2, 4, 5, 7, 9, 11], "white keys of the first octave, on the smallest phone too");
  assert.deepEqual([L.createName().notes, L.createLesson(song).notes.length], [[], 5]);
});

test("note names wrap for any MIDI number, even negative", () => {
  assert.equal(L.noteName(72), "C");
  assert.equal(L.noteName(-1), "B");
  assert.ok(L.isBlack(61) && !L.isBlack(64) && L.isBlack(-2));
});

test("each kit has four drums on keys 1 to 4", () => {
  for (const kit of L.KITS) {
    assert.deepEqual(L.drumsOf(kit.id).map((d) => L.codeLabel(d.code)), ["1", "2", "3", "4"], kit.id);
  }
  assert.equal(new Set(L.DRUMS.map((d) => d.id)).size, L.DRUMS.length, "drum ids are unique across kits");
  assert.equal(L.drumForCode("Digit3").id, "hat");
  assert.equal(L.drumForCode("Digit3", "mridangam").id, "dhi");
  assert.equal(L.drumForCode("Digit1", "mridangam").id, "thom");
  assert.equal(L.drumForCode("Digit5"), null);
  assert.equal(L.drumForCode("Digit1", "tabla"), null);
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

/* ---------- v2: instruments, advanced knobs, tempo, bars, step grid, sargam, lessons ---------- */

test("instruments: piano first, the Indian instruments included, each with a kid-readable blurb", () => {
  assert.deepEqual(L.VOICES.slice(0, 5), ["piano", "flute", "veena", "harmonium", "synth"]);
  for (const i of L.INSTRUMENTS) {
    assert.ok(i.about.length > 20 && i.about.length < 200, i.id);
    assert.doesNotMatch(i.about, /<|>/, "plain text only");
  }
});

test("knobs: four standard, four advanced, every one with a grown-up name", () => {
  assert.equal(L.KNOBS.filter((k) => !k.advanced).length, 4);
  assert.equal(L.KNOBS.filter((k) => k.advanced).length, 4);
  assert.equal(new Set(L.KNOBS.map((k) => k.id)).size, L.KNOBS.length);
  for (const k of L.KNOBS) assert.ok(k.tech, k.id);
});

test("advanced knobs: fade in, squelch, thickness and volume stay in safe ranges", () => {
  close(L.knobParams("attack", 0).attackSec, 0.002);
  close(L.knobParams("attack", 100).attackSec, 1.5, 1e-9);
  close(L.knobParams("squelch", 0).q, 0.7);
  close(L.knobParams("squelch", 100).q, 14, 1e-9);
  assert.equal(L.knobParams("thickness", 0).spreadCents, 0);
  close(L.knobParams("thickness", 100).spreadCents, 30);
  close(L.knobParams("volume", 75).gain, 0.45, 1e-9, "75 keeps the original loudness");
  assert.ok(L.knobParams("volume", 100).gain <= 0.8);
  for (const id of ["attack", "squelch", "thickness", "volume"]) {
    for (const v of [0, 33, 50, 100, NaN, "x"]) for (const n of Object.values(L.knobParams(id, v))) assert.ok(Number.isFinite(n) && n >= 0, id);
  }
});

test("each loop gets its own settings, so changing one never changes the defaults", () => {
  const a = L.createLoop();
  L.setTempo(a, 120);
  assert.equal(L.LOOP.bpm, 96);
  assert.equal(L.createLoop().cfg.bpm, 96);
});

test("tempo: clamped to 60..160, and sounds keep their place in the beat", () => {
  const loop = L.createLoop();
  loop.events.push({ type: "drum", drum: "kick", at: 0.625, bornPass: -1 }); // beat 2 at 96 bpm
  loop.events.push({ type: "note", midi: 60, at: 1.25, dur: 0.625, bornPass: -1 });
  assert.ok(L.setTempo(loop, 120));
  close(loop.len, 4);
  close(loop.events[0].at, 0.5, 1e-9, "still beat 2");
  close(loop.events[1].dur, 0.5, 1e-9, "a one-beat note is still one beat");
  L.setTempo(loop, 999);
  assert.equal(loop.cfg.bpm, L.TEMPO_MAX);
  L.setTempo(loop, -5);
  assert.equal(loop.cfg.bpm, L.TEMPO_MIN);
  L.setTempo(loop, "fast");
  assert.equal(loop.cfg.bpm, 96);
});

test("tempo and length can't change while the loop is playing", () => {
  const loop = running();
  assert.equal(L.setTempo(loop, 120), false);
  assert.equal(L.setBars(loop, 4), false);
  assert.equal(loop.cfg.bpm, 96);
  assert.equal(loop.cfg.bars, 2);
});

test("bars: growing repeats what you played, shrinking keeps what fits", () => {
  const loop = L.createLoop();
  loop.events.push({ type: "drum", drum: "kick", at: 1, bornPass: -1 });
  loop.events.push({ type: "drum", drum: "snare", at: 3, bornPass: -1 }); // in bar 2
  assert.ok(L.setBars(loop, 4));
  close(loop.len, 10);
  assert.deepEqual(loop.events.map((e) => e.at).sort((a, b) => a - b), [1, 3, 6, 8]);
  assert.ok(L.setBars(loop, 1));
  close(loop.len, 2.5);
  assert.deepEqual(loop.events.map((e) => e.at), [1]);
  assert.equal(L.setBars(loop, 3), false, "only 1, 2 or 4");
  assert.equal(L.setBars(loop, 1), false, "already 1");
});

test("step grid: a step plays in every bar and toggles off again", () => {
  const loop = L.createLoop();
  assert.equal(L.toggleStep(loop, "kick", 4), true);
  assert.ok(L.stepIsOn(loop, "kick", 4));
  assert.equal(loop.events.length, 2, "one hit per bar");
  close(loop.events[1].at - loop.events[0].at, L.loopSeconds() / 2);
  close(loop.events[0].at, 4 * L.stepSeconds());
  assert.equal(L.toggleStep(loop, "kick", 4), false);
  assert.equal(loop.events.length, 0);
  for (const bad of [-1, 16, 2.5, NaN]) assert.equal(L.toggleStep(loop, "kick", bad), null, String(bad));
  assert.equal(L.toggleStep(loop, "cowbell", 0), null);
});

test("step grid survives tempo and length changes, and leaves played sounds alone", () => {
  const loop = L.createLoop();
  L.toggleStep(loop, "thom", 0);
  L.toggleStep(loop, "nam", 6);
  loop.events.push({ type: "note", midi: 64, at: 0.3, dur: 0.2, bornPass: -1 });
  L.setBars(loop, 4);
  assert.equal(loop.events.filter((e) => e.grid).length, 8, "2 steps x 4 bars");
  assert.equal(loop.events.filter((e) => !e.grid).length, 2, "2 bars to 4 doubles the played note");
  L.setTempo(loop, 120);
  close(loop.events.find((e) => e.drum === "nam").at, 6 * L.stepSeconds(loop.cfg), 1e-9);
  assert.deepEqual(L.gridSteps(loop).sort(), [["nam", 6], ["thom", 0]]);
  L.setBars(loop, 1);
  assert.equal(loop.events.filter((e) => e.grid).length, 2);
});

test("step grid respects the loop's size limit", () => {
  const loop = L.createLoop(Object.assign({}, L.LOOP, { maxEvents: 5 }));
  for (let s = 0; s < 16; s++) L.toggleStep(loop, "hat", s);
  assert.ok(loop.events.length <= 5);
});

test("ready-made beats: each fits its kit, a new one takes the old one's place, and recorded sounds stay", () => {
  for (const kit of ["drums", "mridangam"]) assert.ok(L.BEATS.filter((b) => b.kit === kit).length >= 3, kit);
  assert.equal(new Set(L.BEATS.map((b) => b.name)).size, L.BEATS.length);
  const loop = L.createLoop();
  loop.events.push({ type: "note", midi: 64, at: 0.3, dur: 0.2, bornPass: -1 }, { type: "drum", drum: "kick", at: 0.7, bornPass: -1 });
  L.toggleStep(loop, "thom", 7);
  for (const beat of L.BEATS) {
    for (const [drum, row] of Object.entries(beat.steps)) {
      assert.match(row, /^[x.]{16}$/, beat.name);
      assert.equal(L.DRUMS.find((d) => d.id === drum).kit, beat.kit, beat.name);
    }
    assert.ok(Object.values(beat.steps).some((row) => row[0] === "x"), `${beat.name} starts on the first beat`);
    assert.equal(L.layBeat(loop, beat), true);
    const on = L.gridSteps(loop).filter(([d]) => L.DRUMS.find((x) => x.id === d).kit === beat.kit);
    assert.equal(on.length, Object.values(beat.steps).join("").replace(/[.]/g, "").length, beat.name);
    if (beat.kit === "drums") assert.ok(L.stepIsOn(loop, "thom", 7), "the other kit's squares stay");
    assert.equal(loop.events.filter((e) => !e.grid).length, 2, "what was recorded stays");
  }
  const small = L.createLoop(Object.assign({}, L.LOOP, { maxEvents: 5 }));
  L.toggleStep(small, "hat", 1);
  assert.equal(L.layBeat(small, L.BEATS[1]), false, "no room: nothing changes");
  assert.deepEqual(L.gridSteps(small), [["hat", 1]]);
});

test("the playhead's step runs 0..15 within each bar", () => {
  const loop = running();
  assert.equal(L.stepAt(loop, T0), 0);
  assert.equal(L.stepAt(loop, T0 + L.stepSeconds() * 5 + 0.01), 5);
  assert.equal(L.stepAt(loop, T0 + L.loopSeconds() / 2 + 0.01), 0, "bar 2 starts over");
});

test("sargam: C is Sa, white keys go Sa Ri Ga Ma Pa Da Ni", () => {
  const whites = [0, 2, 4, 5, 7, 9, 11].map((n) => L.sargamName(60 + n));
  assert.deepEqual(whites, ["Sa", "Ri", "Ga", "Ma", "Pa", "Da", "Ni"]);
  assert.equal(L.sargamName(72), "Sa");
  assert.equal(L.sargamName(66), "Ma₂");
  assert.equal(L.nameOf(64, "sargam"), "Ga");
  assert.equal(L.nameOf(64, "letters"), "E");
  assert.equal(L.nameOf(64, "anything else"), "E");
  assert.equal(L.fullName(69), "A4");
  assert.equal(L.fullName(60), "C4");
});

test("parseSong understands sharps, octaves, long notes and phrases, and rejects junk", () => {
  assert.deepEqual(L.parseSong("C D#- | G' A,"), [
    { midi: 60, beats: 1, phrase: 0 },
    { midi: 63, beats: 2, phrase: 0 },
    { midi: 79, beats: 1, phrase: 1 },
    { midi: 57, beats: 1, phrase: 1 },
  ]);
  for (const bad of ["H", "c", "C#b", "C<b>", "Cx"]) assert.throws(() => L.parseSong(bad), /bad note/, bad);
});

test("every song parses, fits on the keys at its octave, and has a credit", () => {
  assert.equal(new Set(L.SONGS.map((s) => s.id)).size, L.SONGS.length);
  for (const song of L.SONGS) {
    const notes = L.parseSong(song.notes);
    assert.ok(notes.length >= 8, song.id);
    assert.ok(song.from && song.title, song.id);
    const o = L.octaveForSong(notes);
    for (const n of notes) {
      const index = n.midi - L.BASE_MIDI - 12 * o;
      assert.ok(index >= 0 && index <= (L.isLong(notes) ? 14 : 12), `${song.id}: ${n.midi} is on the phone-sized keyboard`);
    }
    assert.equal(L.isLong(notes), ["auld", "gananatha", "jacques", "sakura"].includes(song.id), `${song.id}: a phone shows two more keys only where they are needed`);
  }
});

test("the lines of a song are equally long, so its beat never stumbles", () => {
  // Not here: songs that start with an upbeat, whose lines share a bar.
  const even = { mary: 8, haenschen: 8, clair: 8, frogs: 16, london: 8, ode: 16, twinkle: 8, boat: 12, jacques: 16, jingle: 16, birthday: 12, lullaby: 12, sakura: 16 };
  for (const [id, long] of Object.entries(even)) {
    const lines = [];
    for (const n of L.parseSong(L.songById(id).notes)) lines[n.phrase] = (lines[n.phrase] || 0) + n.beats;
    assert.deepEqual(lines, lines.map(() => long), id);
  }
});

test("Jingle Bells: five E's follow the five F's", () => {
  // Until 2026-12-30 one E was missing, so nobody could sing along to the end.
  const notes = L.parseSong(L.songById("jingle").notes);
  assert.match(notes.map((n) => L.noteName(n.midi)).join(""), /EGCDEF{5}E{5}DDEDG$/);
});

test("songs come in groups, the easy ones first, and an easy one is short on notes and leaps", () => {
  const groups = L.SONGS.map((s) => s.group);
  assert.deepEqual([...new Set(groups)], Object.keys(L.SONG_GROUPS));
  assert.deepEqual(groups, groups.slice().sort((a, b) => Object.keys(L.SONG_GROUPS).indexOf(a) - Object.keys(L.SONG_GROUPS).indexOf(b)), "each group in one piece");
  for (const song of L.SONGS.filter((s) => s.group === "start")) {
    const midi = L.parseSong(song.notes).map((n) => n.midi);
    assert.ok(Math.max(...midi) - Math.min(...midi) <= 9 && !song.notes.includes("#"), `${song.id} is easy to reach`);
  }
});

test("the newer tunes fill whole bars, so Listen keeps time", () => {
  // [beats in a bar, beats before the first full bar when the last bar is a full one]
  for (const [id, bar, before] of [["haenschen", 8, 0], ["clair", 16, 0], ["saints", 4, 3], ["london", 8, 0], ["oldman", 8, 0], ["auld", 8, 0], ["lullaby", 6, 0], ["sarali3", 8, 0], ["gananatha", 12, 0]]) {
    const beats = L.parseSong(L.songById(id).notes).reduce((n, x) => n + x.beats, 0);
    assert.equal(beats % bar, before, `${id}: ${beats} beats`);
  }
});

test("Sarali varisai 1 goes up raga Mayamalavagowla and back down, and every Carnatic exercise keeps to its notes", () => {
  const names = (id) => L.parseSong(L.songById(id).notes).map((n) => L.sargamName(n.midi));
  const raga = ["Sa", "Ri₁", "Ga", "Ma", "Pa", "Da₁", "Ni"];
  assert.deepEqual(names("sarali1"), [...raga, "Sa", "Sa", ...raga.slice().reverse()]);
  for (const s of L.SONGS.filter((x) => x.group === "carnatic")) assert.deepEqual([...new Set(names(s.id))].sort(), raga.slice().sort(), s.id);
});

test("Sakura: fourteen bars, only the five notes of its Japanese scale, and the blossoms call at both ends", () => {
  const notes = L.parseSong(L.songById("sakura").notes);
  assert.deepEqual([...new Set(notes.map((n) => n.midi % 12))].sort((a, b) => a - b), [1, 2, 6, 7, 11], "the in scale");
  assert.equal(notes.reduce((n, x) => n + x.beats, 0), 14 * 8);
  const line = (k) => notes.filter((n) => n.phrase === k).map((n) => [n.midi, n.beats]);
  assert.deepEqual(line(0), line(5));
  assert.deepEqual([line(1), line(2)], [line(3), line(4)]);
});

test("Jasmine Flower: five notes only, a phone's one octave, lines of the same length, home at the end", () => {
  const song = L.songById("jasmine");
  const notes = L.parseSong(song.notes);
  assert.ok(notes.every((n) => [0, 2, 4, 7, 9].includes(n.midi % 12) && n.midi >= 60 && n.midi <= 72), "Do Re Mi So La");
  assert.equal(L.isLong(notes), false);
  const beats = {};
  for (const n of notes) beats[n.phrase] = (beats[n.phrase] || 0) + n.beats;
  assert.deepEqual(Object.values(beats), [16, 16, 16, 16]);
  assert.equal(notes[notes.length - 1].midi, 60);
});

test("the first gitam keeps to raga Malahari: no Ni, and no Ga on the way up", () => {
  const { notes } = L.songById("gananatha");
  const midi = L.parseSong(notes).map((n) => n.midi);
  assert.deepEqual([...new Set(midi.map(L.sargamName))].sort(), ["Da₁", "Ga", "Ma", "Pa", "Ri₁", "Sa"]);
  midi.forEach((m, i) => { if (L.sargamName(m) === "Ga" && i + 1 < midi.length) assert.ok(midi[i + 1] < m, `Ga goes down at note ${i + 1}`); });
  for (const line of notes.split(" | ")) assert.equal(L.parseSong(line).reduce((n, x) => n + x.beats, 0), 12, line);
});

test("two rhythms don't count in fours: a waltz in threes, and one in fives", () => {
  for (const [id, beat] of [["waltz", 3], ["five", 5]]) {
    const steps = [];
    for (const s of L.parseRhythm(L.RHYTHMS.find((r) => r.id === id).strokes)) steps[s.phrase] = (steps[s.phrase] || 0) + s.steps;
    assert.ok(steps.length >= 4 && steps.every((n) => n === beat), `${id}: ${steps}`);
  }
});

test("Au clair de la lune: the same line three times, another one third, and it ends where it began", () => {
  const n = L.parseSong(L.songById("clair").notes).map((x) => `${x.midi}:${x.beats}`);
  const [one, two, three, four] = [0, 11, 22, 33].map((i) => n.slice(i, i + 11).join(" "));
  assert.equal(n.length, 44);
  assert.ok(one === two && one === four && one !== three);
  assert.equal(n[0].split(":")[0], n[43].split(":")[0]);
});

test("The Frogs' Song: four lines of the same length (it is a round), and the last one hops twice on every key", () => {
  const n = L.parseSong(L.songById("frogs").notes);
  const lines = [0, 1, 2, 3].map((p) => n.filter((x) => x.phrase === p));
  for (const line of lines) assert.equal(line.reduce((t, x) => t + x.beats, 0), 16);
  assert.deepEqual(lines[1].map((x) => x.beats), lines[0].map((x) => x.beats), "the second line is the first, two keys higher");
  assert.equal(new Set(lines[2].map((x) => x.midi)).size, 1, "croak, croak, croak, croak");
  const hops = lines[3].slice(0, 8);
  for (let i = 0; i < 8; i += 2) assert.equal(hops[i].midi, hops[i + 1].midi);
});

test("a lesson waits for the right note, counts tries, and finishes", () => {
  const lesson = L.createLesson({ id: "t", title: "T", from: "a test", bpm: 90, notes: "C E G" });
  assert.equal(L.lessonTarget(lesson).midi, 60);
  assert.deepEqual(L.lessonPress(lesson, 62), { ok: false, done: false, hint: "lower" });
  assert.deepEqual(L.lessonPress(lesson, 59), { ok: false, done: false, hint: "higher" });
  assert.equal(lesson.index, 0, "wrong notes don't move on");
  assert.deepEqual(L.lessonPress(lesson, 60), { ok: true, done: false });
  L.lessonPress(lesson, 64);
  assert.deepEqual(L.lessonPress(lesson, 67), { ok: true, done: true });
  assert.equal(L.lessonTarget(lesson), null);
  assert.equal(lesson.mistakes, 2);
  assert.deepEqual(L.lessonPress(lesson, 60), { ok: false, done: true }, "nothing after the end");
  assert.equal(L.lessonTarget(null), null);
});

test("by heart: only the first note glows, and any note missed twice; the help is counted once", () => {
  for (const lesson of [L.createLesson(L.songById("buns"), true), L.createRhythmLesson(L.rhythmById("tdtn1"), true)]) {
    const right = () => (lesson.kind === "song" ? L.lessonPress(lesson, L.lessonTarget(lesson).midi) : L.rhythmPress(lesson, L.lessonTarget(lesson).drum));
    const wrong = () => (lesson.kind === "song" ? L.lessonPress(lesson, 1) : L.rhythmPress(lesson, "kick"));
    assert.equal(L.lessonGlows(lesson), true, "somewhere to start");
    right();
    assert.equal(L.lessonGlows(lesson), false);
    wrong();
    assert.equal(L.lessonGlows(lesson), false, "one more try first");
    wrong();
    assert.equal(L.lessonGlows(lesson), true, "nobody stays stuck");
    wrong();
    assert.equal(lesson.helped, 1);
    right();
    assert.equal(L.lessonGlows(lesson), false, "asleep again");
    wrong();
    while (!lesson.done) right();
    assert.deepEqual([lesson.helped, lesson.mistakes, L.lessonGlows(lesson)], [1, 4, false]);
  }
  const plain = L.createLesson(L.songById("buns"));
  L.lessonPress(plain, 64);
  L.lessonPress(plain, 1);
  assert.deepEqual([plain.byHeart, L.lessonGlows(plain), plain.helped], [false, true, 0], "a first lesson always glows");
  assert.equal(L.lessonGlows(null), false);
});

test("song timeline: notes back to back, long notes last longer, a small gap between", () => {
  const t = L.songTimeline(L.parseSong("C D- E"), 120);
  assert.deepEqual(t.map((n) => n.at), [0, 0.5, 1.5]);
  close(t[1].dur, 0.9);
  assert.ok(t[0].dur < 0.5, "a little gap so repeated notes are heard twice");
  assert.ok(L.songTimeline(L.parseSong("C"), "junk")[0].dur > 0);
});

/* ---------- v3: mridangam rhythms ---------- */

test("every rhythm parses, uses the strokes of one kit, and fills whole bars", () => {
  assert.deepEqual([...new Set(L.RHYTHMS.map(L.kitOf))], ["drums", "mridangam"]); // each kit in one piece
  assert.equal(new Set(L.RHYTHMS.map((r) => r.emoji)).size, L.RHYTHMS.length);
  const ids = new Set();
  for (const r of L.RHYTHMS) {
    assert.ok(!ids.has(r.id), "unique id " + r.id);
    ids.add(r.id);
    const strokes = L.parseRhythm(r.strokes);
    assert.ok(strokes.length >= 8, r.id);
    for (const s of strokes) assert.equal(L.drumById(s.drum).kit, L.kitOf(r), `${r.id}: ${s.drum}`);
    const beats = strokes.reduce((n, s) => n + s.steps, 0) / r.perBeat;
    assert.equal(beats % ({ waltz: 3, five: 2.5 }[r.id] || 4), 0, `${r.id} lasts ${beats} beats`);
    assert.ok(r.bpm >= L.TEMPO_MIN && r.bpm <= L.TEMPO_MAX && [1, 2].includes(r.perBeat));
    assert.ok(r.title && r.from && !/[<>]/.test(r.title + r.from));
  }
});

test("parseRhythm reads holds and phrases, and refuses strokes it doesn't know", () => {
  assert.deepEqual(L.parseRhythm("thom-- tha | nam"), [
    { drum: "thom", steps: 3, phrase: 0 }, { drum: "tha", steps: 1, phrase: 0 }, { drum: "nam", steps: 1, phrase: 1 },
  ]);
  for (const bad of ["kik", "Thom", "thum", "tha+", "dhi -"]) assert.throws(() => L.parseRhythm(bad), bad);
});

test("a rhythm lesson waits for the right stroke and counts tries, never a score", () => {
  const lesson = L.createRhythmLesson(L.rhythmById("tdtn1"));
  assert.equal(lesson.kind, "rhythm");
  assert.deepEqual(L.rhythmPress(lesson, "nam"), { ok: false, done: false, played: "nam" });
  assert.equal(lesson.index, 0);
  assert.equal(lesson.mistakes, 1);
  for (let i = 0; i < 16; i++) assert.equal(L.rhythmPress(lesson, L.lessonTarget(lesson).drum).ok, true);
  assert.equal(lesson.done, true);
  assert.deepEqual(L.rhythmPress(lesson, "tha"), { ok: false, done: true });
});

test("rhythm presses don't move a song lesson", () => {
  const song = L.createLesson(L.songById("sarali1"));
  assert.equal(L.rhythmPress(song, "thom").ok, false);
  assert.equal(song.index, 0);
});

test("rhythmTimeline spaces strokes by the beat, faster in second speed, holds take longer", () => {
  const strokes = L.parseRhythm("thom- tha dhi");
  assert.deepEqual(L.rhythmTimeline(strokes, 60, 1).map((n) => [n.at, n.dur]), [[0, 2], [2, 1], [3, 1]]);
  assert.deepEqual(L.rhythmTimeline(strokes, 60, 2).map((n) => [n.at, n.dur]), [[0, 1], [1, 0.5], [1.5, 0.5]]);
  assert.equal(L.rhythmTimeline(strokes, 9999, 1)[1].at, (60 / L.TEMPO_MAX) * 2, "tempo is clamped");
});

/* ---------- v4: Save my song ---------- */

test("exportPlan: nothing for an empty loop; otherwise every sound twice, plus a tail", () => {
  const loop = L.createLoop();
  assert.equal(L.exportPlan(loop), null);
  loop.events.push({ type: "drum", drum: "kick", at: 2 }, { type: "note", midi: 60, voice: "piano", dur: 0.3, at: 0.5, bornPass: 7 });
  const plan = L.exportPlan(loop);
  assert.equal(plan.passes, 2);
  assert.equal(plan.seconds, 2 * loop.len + L.EXPORT.tailSeconds);
  assert.deepEqual(plan.events.map((e) => e.when), [0.5, 2, loop.len + 0.5, loop.len + 2], "sorted; bornPass doesn't skip any");
});

test("exportPlan keeps long loops under the time limit by playing them fewer times", () => {
  const loop = L.createLoop({ ...L.LOOP, bpm: 60, bars: 4 }); // 16 s
  loop.events.push({ type: "drum", drum: "kick", at: 0 });
  assert.equal(L.exportPlan(loop).passes, 2);
  const tiny = { ...L.EXPORT, maxSeconds: 20 };
  const plan = L.exportPlan(loop, tiny);
  assert.equal(plan.passes, 1);
  assert.ok(plan.seconds <= 20);
  assert.equal(L.exportPlan(loop, { ...L.EXPORT, maxSeconds: 5 }).passes, 1, "always at least once");
});

test("encodeWav writes a standard 16-bit mono PCM header and clamps samples", () => {
  const w = L.encodeWav(new Float32Array([0, 0.5, -0.5, 1, -1, 3, -3, NaN]), 22050);
  const v = new DataView(w.buffer);
  const tag = (at) => String.fromCharCode(...w.slice(at, at + 4));
  assert.deepEqual([tag(0), tag(8), tag(12), tag(36)], ["RIFF", "WAVE", "fmt ", "data"]);
  assert.equal(v.getUint32(4, true), w.length - 8);
  assert.deepEqual([v.getUint16(20, true), v.getUint16(22, true), v.getUint32(24, true), v.getUint32(28, true), v.getUint16(32, true), v.getUint16(34, true)], [1, 1, 22050, 44100, 2, 16]);
  assert.equal(v.getUint32(40, true), 16);
  assert.deepEqual([...new Int16Array(w.buffer.slice(44))], [0, 16384, -16384, 32767, -32768, 32767, -32768, 0]);
});

test("copy the parrot: grows by one white-key neighbour at a time, up to the end", () => {
  for (let seed = 1; seed <= 100; seed++) {
    let x = seed * 7919;
    const rand = () => (x = (x * 16807) % 2147483647) / 2147483647;
    const g = L.createParrot(rand);
    let rounds = 0;
    while (!g.done) {
      assert.deepEqual(L.parrotPress(g, g.notes[0].midi), { waits: true }, "the parrot plays first");
      g.listening = false;
      const size = g.notes.length;
      const before = g.notes.map((n) => n.midi);
      let res;
      for (const midi of before) res = L.parrotPress(g, midi + 12 * (seed % 3) - 12); // any octave will do
      rounds++;
      if (g.done) break;
      assert.equal(res.learnt, size);
      assert.deepEqual(g.notes.map((n) => n.midi).slice(0, size), before, "the tune so far stays");
      assert.equal(g.notes.length, size + 1);
    }
    assert.equal(rounds, L.PARROT.most - L.PARROT.first + 1);
    const keys = g.notes.map((n) => n.midi - L.BASE_MIDI);
    keys.forEach((k, i) => {
      assert.ok([0, 2, 4, 7, 9].includes(k));
      if (i) assert.ok(k !== keys[i - 1] && Math.abs(k - keys[i - 1]) <= 5, `${keys}`);
    });
  }
});

test("copy the parrot: a slip loses nothing, and after two the keys glow until the tune is learnt", () => {
  const g = L.createParrot(() => 0); // C D
  assert.deepEqual(g.notes.map((n) => n.midi - L.BASE_MIDI), [0, 2]);
  for (let miss = 1; miss <= 2; miss++) {
    g.listening = false;
    assert.deepEqual(L.parrotPress(g, 60), { ok: true });
    assert.ok(!L.lessonGlows(g), `no glow yet at try ${miss}`);
    assert.deepEqual(L.parrotPress(g, 64), { ok: false, hint: "lower" });
    assert.deepEqual([g.index, g.listening, g.notes.length], [0, true, 2]);
    assert.ok(!L.lessonGlows(g), "no glow while the parrot plays");
  }
  g.listening = false;
  assert.ok(L.lessonGlows(g));
  L.parrotPress(g, 60);
  assert.equal(L.parrotPress(g, 62).learnt, 2);
  g.listening = false;
  assert.ok(!L.lessonGlows(g), "a longer tune starts without the glow");
});

test("make up a tune: every raga has five keys with Sa, on the phone's keys, and a drone that is in it", () => {
  assert.ok(L.RAGAS.length >= 3);
  for (const r of L.RAGAS) {
    assert.equal(new Set(r.keys).size, 5, r.name);
    assert.ok(r.keys[0] === 0 && r.keys.every((k) => k >= 0 && k < 12) && r.keys.includes(r.drone), r.name);
    const t = L.createTune(r.id);
    assert.ok(t.strings.every((m) => L.inRaga(r, m)), `${r.name}: the tambura is in the raga`);
  }
  assert.equal(L.createTune("kazoo").raga, L.RAGAS[0]);
});

test("make up a tune: keys of the raga join in any octave, the last ones are kept, long waits get shorter", () => {
  const t = L.createTune("mohanam");
  assert.equal(L.tunePress(t, 61, 0), false);
  assert.ok(L.tunePress(t, 48, 1) && L.tunePress(t, 76, 1.4) && L.tunePress(t, 67, 30));
  assert.deepEqual(L.tuneTimeline(t.notes).map((n) => [n.midi, Math.round(n.at * 10) / 10]), [[48, 0], [76, 0.4], [67, 0.4 + L.TUNE.longestGap]]);
  assert.ok(L.tuneTimeline(t.notes).every((n) => n.dur > 0 && n.dur <= L.TUNE.ring));
  for (let i = 0; i < 100; i++) L.tunePress(t, 60 + 2 * (i % 2), 31 + i);
  assert.equal(t.notes.length, L.TUNE.most);
  assert.deepEqual(L.tuneTimeline([]), []);
});

/* ---------- A round ---------- */

test("a round: every line is as long as the first, and the lines sound good together", () => {
  const rounds = L.SONGS.filter((s) => s.round);
  assert.deepEqual(rounds.map((s) => s.id).sort(), ["boat", "frogs", "jacques"]);
  for (const song of rounds) {
    const notes = L.parseSong(song.notes);
    const lines = [];
    let t = 0;
    for (const n of notes) {
      const line = (lines[n.phrase] = lines[n.phrase] || []);
      if (!line.length) t = 0;
      line.push({ midi: n.midi, from: t, to: (t += n.beats) });
    }
    for (const line of lines) assert.equal(line.at(-1).to, L.lineBeats(notes), song.id);
    const at = (line, beat) => line.find((n) => n.from <= beat && beat < n.to).midi;
    const strong = song.id === "boat" ? 6 : 8; // the big beats
    for (let i = 1; i < lines.length; i++) for (let b = 0; b < L.lineBeats(notes); b += strong) {
      const apart = Math.abs(at(lines[i], b) - at(lines[i - 1], b)) % 12;
      assert.ok([0, 3, 4, 5, 7, 8, 9].includes(apart), `${song.id}, line ${i + 1}, beat ${b}: ${apart} apart`);
    }
  }
});

test("guess the song: five different songs, three pictures each, and no two that begin alike", () => {
  const begins = L.GUESS.songs.map((id) => L.parseSong(L.songById(id).notes).filter((n) => n.phrase < L.GUESS.lines));
  for (const notes of begins) {
    assert.ok(notes.length >= 6 && notes.every((n) => n.midi >= L.BASE_MIDI && n.midi <= L.BASE_MIDI + 12), "enough to know it, on a phone's keys");
  }
  assert.equal(new Set(begins.map((notes) => notes.slice(0, 6).map((n) => `${n.midi}:${n.beats}`).join())).size, begins.length);
  const places = new Set(), asked = new Set();
  for (let seed = 1; seed < 200; seed++) {
    let s = seed * 104729;
    const g = L.createGuess(() => (s = (s * 16807) % 2147483647) / 2147483647);
    assert.equal(new Set(g.plan.map((p) => p.id)).size, L.GUESS.guesses);
    while (!g.done) {
      assert.equal(new Set(g.choices).size, L.GUESS.choices);
      assert.ok(g.choices.includes(g.id));
      places.add(g.choices.indexOf(g.id));
      asked.add(g.id);
      const said = g.choices[0];
      assert.equal(L.guessGuess(g, said), said === g.id);
      assert.equal(L.guessGuess(g, g.id), null, "one answer each");
      L.guessStep(g);
    }
    assert.ok(g.right <= L.GUESS.guesses);
    const offers = L.guessOffers(g), missed = g.plan.filter((p) => p.missed).map((p) => p.id);
    assert.equal(missed.length, L.GUESS.guesses - g.right);
    assert.deepEqual([offers.length, new Set(offers).size, offers.slice(0, missed.length)], [3, 3, missed.slice(0, 3)], "the hard ones first");
  }
  assert.deepEqual([places.size, asked.size], [L.GUESS.choices, L.GUESS.songs.length], "every place and every song has its turn");
});

test("who's playing: six different instruments, two and then three to choose from, always the same tune", () => {
  const asked = new Set(), places = new Set();
  for (let seed = 1; seed < 200; seed++) {
    let s = seed * 104729;
    const g = L.createWho(() => (s = (s * 16807) % 2147483647) / 2147483647);
    assert.equal(new Set(g.plan.map((p) => p.id)).size, 6);
    assert.deepEqual(g.plan.map((p) => p.choices.length), L.WHO.choices);
    while (!g.done) {
      assert.ok(g.choices.includes(g.id) && new Set(g.choices).size === g.choices.length && g.voice === g.id);
      assert.deepEqual(g.notes.map((n) => n.midi - L.BASE_MIDI), L.WHO.steps);
      asked.add(g.id);
      places.add(g.choices.indexOf(g.id));
      const said = g.choices[0];
      assert.equal(L.guessGuess(g, said), said === g.id);
      L.whoStep(g);
    }
    assert.equal(g.plan.filter((p) => p.missed).length, 6 - g.right);
    assert.equal(L.guessOffers(g).length, 3);
  }
  assert.deepEqual([asked.size, places.size], [L.INSTRUMENTS.length, 3]);
});

test("up or down: two of each to guess, on white keys, wide leaps first, and never a half step", () => {
  const starts = new Set();
  for (let seed = 1; seed < 200; seed++) {
    let s = seed * 104729; // small seeds all begin the same way
    const g = L.createClimb(() => (s = (s * 16807) % 2147483647) / 2147483647);
    assert.deepEqual(g.plan.slice(0, 3).map((p) => p.way), ["up", "down", "same"]);
    const ears = g.plan.filter((p) => p.ear);
    assert.deepEqual([ears.length, ears.map((p) => p.way).sort()], [L.CLIMB.guesses, ["down", "down", "same", "same", "up", "up"]]);
    const apart = [];
    for (const { way, steps: [a, b] } of g.plan) {
      assert.ok(L.CLIMB.whites.includes(a) && L.CLIMB.whites.includes(b));
      assert.equal(way, b > a ? "up" : b < a ? "down" : "same");
      if (way !== "same") assert.ok(Math.abs(b - a) >= 2, "easy enough to hear");
    }
    for (const p of ears) if (p.way !== "same") apart.push(Math.abs(p.steps[1] - p.steps[0]));
    assert.deepEqual(apart, apart.slice().sort((x, y) => y - x), "closer and closer");
    starts.add(ears[0].steps[0]);
    while (!g.done) {
      const [a, b] = g.notes.map((n) => n.midi);
      if (g.ear) {
        assert.deepEqual(L.climbPress(g, a), { waits: true });
        assert.equal(L.climbGuess(g, "up"), g.way === "up");
        assert.equal(L.climbGuess(g, g.way), null, "one answer each");
      } else {
        assert.equal(L.climbGuess(g, g.way), null);
        assert.equal(L.climbPress(g, a + 12).ok, false, "a C from the other end would turn up into down");
        assert.deepEqual([L.climbPress(g, a).whole, L.climbPress(g, b).whole], [false, true]);
      }
      L.climbStep(g);
    }
    assert.equal(g.right, 2);
  }
  assert.ok(starts.size > 4);
});

test("happy or sad: real major and minor chords on the phone keyboard, two of each to guess, never the same place twice", () => {
  for (let seed = 1; seed < 60; seed++) {
    let s = seed * 7919;
    const g = L.createMood(() => (s = (s * 16807) % 2147483647) / 2147483647);
    const ears = g.plan.filter((p) => p.ear);
    assert.deepEqual(ears.map((p) => p.mood).sort(), ["happy", "happy", "sad", "sad"]);
    ears.forEach((p, i) => i && assert.notEqual(p.root, ears[i - 1].root));
    while (!g.done) {
      const [a, b, c] = g.notes.map((n) => n.midi - L.BASE_MIDI);
      assert.deepEqual([b - a, c - b], g.mood === "happy" ? [4, 3] : [3, 4]);
      assert.ok(a >= 0 && c <= 12, "on the phone keyboard");
      if (g.ear) {
        assert.deepEqual(L.moodPress(g, g.notes[0].midi), { waits: true });
        assert.equal(L.moodGuess(g, "happy"), g.mood === "happy");
        assert.equal(L.moodGuess(g, g.mood), null, "one answer each");
      } else {
        assert.equal(L.moodGuess(g, g.mood), null);
        assert.equal(L.moodPress(g, L.BASE_MIDI + b + 1).ok, false);
        assert.deepEqual([c, a, a, b + 12].map((k) => Boolean(L.moodPress(g, L.BASE_MIDI + k).whole)), [false, false, false, true], "any order, any octave, each once");
      }
      L.moodStep(g);
    }
    assert.equal(g.right, 2);
  }
});

test("a round: the parrot sings the whole song, in order, one line behind, whatever the lengths", () => {
  for (const song of L.SONGS.filter((s) => s.round)) {
    const notes = L.parseSong(song.notes);
    const sung = [];
    let t = 0;
    notes.forEach((n, i) => {
      for (const p of L.parrotBehind(notes, i, 1)) sung.push({ midi: p.midi, at: t + p.at });
      t += n.beats;
    });
    let at = L.lineBeats(notes);
    assert.deepEqual(sung, notes.map((n) => ({ midi: n.midi, at: (at += n.beats) - n.beats })), song.id);
    const both = L.roundTimeline(notes, song.bpm);
    assert.equal(both.filter((n) => n.parrot).length * 2, both.length);
  }
});

test("a round: the parrot keeps your speed, but never runs or falls asleep", () => {
  const lesson = L.createLesson(L.songById("boat"), false, true);
  assert.ok(lesson.round && !L.createLesson(L.songById("buns"), false, true).round, "only a song that is a round");
  const usual = 60 / 160;
  const press = (at) => {
    L.lessonPress(lesson, L.lessonTarget(lesson).midi);
    return L.followPace(lesson, at);
  };
  assert.equal(press(0), usual);
  assert.ok(press(3 * usual * 1.5) > usual, "slower with you");
  assert.equal(press(500), usual * 2, "a long think");
  let at = 500;
  for (let i = 0; i < 8; i++) assert.ok(press((at += 0.01)) >= usual / 2);
  const when = [1, 0.9, 0.9, 5].map((t) => L.afterLast(lesson, t));
  assert.ok(when.every((t, i) => !i || t - when[i - 1] > 0.14) && when[3] === 5, "in order, one at a time, and it catches up");
});

test("Auld Lang Syne: white keys only, five different notes, and both halves end the same way", () => {
  const notes = L.parseSong(L.songById("auld").notes);
  const line = (p) => notes.filter((n) => n.phrase === p).map((n) => `${n.midi}:${n.beats}`).join(" ");
  assert.deepEqual([...new Set(notes.map((n) => L.noteName(n.midi)))].sort(), ["A", "C", "D", "F", "G"]);
  assert.equal(line(3), line(7));
  assert.equal(line(2), line(6));
  assert.equal(notes[notes.length - 1].beats, 6);
});

test("Frère Jacques: every line says the same thing twice, and it can be played as a round", () => {
  const notes = L.parseSong(L.songById("jacques").notes);
  for (let p = 0; p < 4; p++) {
    const line = notes.filter((n) => n.phrase === p).map((n) => `${n.midi}:${n.beats}`);
    assert.deepEqual(line.slice(0, line.length / 2), line.slice(line.length / 2), `line ${p + 1}`);
  }
  assert.ok(L.songById("jacques").round);
});

test("every song has a picture of its own, so a child who can't read yet can pick one", () => {
  for (const song of L.SONGS) assert.match(song.emoji || "", /^\p{Extended_Pictographic}\uFE0F?$/u, song.id);
  assert.equal(new Set(L.SONGS.map((s) => s.emoji)).size, L.SONGS.length);
});

test("my own words: every word fills one bar, so any mix keeps the beat and fits its strokes", () => {
  for (const w of L.LARDER) {
    const { notes, rhythm } = L.createMix([w]);
    assert.equal(notes.reduce((n, s) => n + s.steps, 0), 4, w.id);
    assert.equal(w.words.replace(/ /g, ""), w.name, "the syllables are the word");
    assert.equal(L.kitOf(rhythm), L.drumById("kick").kit);
  }
  assert.equal(new Set(L.LARDER.map((w) => w.strokes)).size, L.LARDER.length, "every word sounds different");
  const mix = L.createMix(L.LARDER.slice(0, L.MIX.most));
  assert.deepEqual([mix.notes.at(-1).phrase, L.createMix().notes.length], [L.MIX.most - 1, 0]);
  assert.equal(L.createRhythmLesson(mix.rhythm).notes.length, mix.notes.length, "and it can be learned like any other");
});
