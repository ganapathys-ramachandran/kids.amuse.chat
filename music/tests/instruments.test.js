// The instrument registry: every entry is valid, and every recipe only asks the toolkit for sane
// numbers. Runs each recipe against a pretend toolkit, so no browser or audio is needed.
"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const I = require("../site/js/instruments.js");
const L = require("../site/js/logic.js");

const WAVES = ["sine", "triangle", "sawtooth", "square"];
const FILTERS = ["lowpass", "highpass", "bandpass"];

function finite(label, x) {
  assert.ok(Number.isFinite(x), `${label} should be a number, got ${x}`);
}

/** A toolkit that records each call and checks its numbers as it goes. */
function pretendVoice(midi) {
  const calls = [];
  const v = {
    f: L.midiToFreq(midi),
    midi,
    tone(type, hz, o = {}) {
      assert.ok(WAVES.includes(type), `wave ${type}`);
      finite("tone hz", hz);
      assert.ok(hz > 10 && hz < 20000, `tone hz ${hz}`);
      if (o.level != null) assert.ok(o.level > 0 && o.level <= 1, `level ${o.level}`);
      calls.push("tone");
    },
    fm(hz, o = {}) {
      finite("fm hz", hz);
      for (const k of ["ratio", "index", "level"]) finite(`fm ${k}`, o[k]);
      calls.push("fm");
    },
    noise(o = {}) {
      assert.ok(o.level > 0 && o.level <= 0.3, "breath noise stays quiet");
      calls.push("noise");
    },
    filter(spec) {
      if (Array.isArray(spec)) for (const b of spec) finite("band hz", b.hz);
      else {
        assert.ok(FILTERS.includes(spec.type), `filter ${spec.type}`);
        finite("filter hz", spec.hz);
      }
      calls.push("filter");
    },
    envelope(e = {}) {
      assert.ok((e.decay > 0) !== (e.sustain > 0), "an envelope either decays or sustains");
      calls.push("envelope");
    },
  };
  return { v, calls };
}

test("the registry has no problems", () => {
  assert.deepEqual(I.problems(), []);
});

test("logic reads its instruments and drums from the registry", () => {
  assert.deepEqual(L.VOICES, I.INSTRUMENTS.map((i) => i.id));
  assert.equal(L.DRUMS, I.DRUMS);
  assert.ok(I.instrument("piano") && I.instrument("nope") === null);
});

test("every family has an instrument, and there are Amuse originals", () => {
  for (const f of I.FAMILIES) assert.ok(I.INSTRUMENTS.some((i) => i.family === f.id), f.id);
  assert.ok(I.INSTRUMENTS.filter((i) => i.family === "original").length >= 3);
});

test("every recipe makes a sound and shapes it once, on low, middle and high notes", () => {
  for (const inst of I.INSTRUMENTS) {
    for (const midi of [36, 60, 88]) {
      const { v, calls } = pretendVoice(midi);
      inst.voice(v);
      assert.ok(calls.includes("tone") || calls.includes("fm"), `${inst.id} makes a sound`);
      assert.equal(calls.filter((c) => c === "envelope").length, 1, `${inst.id} has one envelope`);
    }
  }
});

test("the originals each use a different trick", () => {
  const tricks = {};
  for (const id of ["glass", "choir", "bubble"]) {
    const { v, calls } = pretendVoice(60);
    const seen = [];
    v.tone = ((orig) => (t, hz, o = {}) => { if (o.slide) seen.push("slide"); orig(t, hz, o); })(v.tone);
    v.filter = ((orig) => (s) => { if (Array.isArray(s)) seen.push("bank"); orig(s); })(v.filter);
    I.instrument(id).voice(v);
    tricks[id] = calls.includes("fm") ? "fm" : seen[0];
  }
  assert.deepEqual(tricks, { glass: "fm", choir: "bank", bubble: "slide" });
});

test("every drum recipe asks for sane hits", () => {
  for (const d of I.DRUMS) {
    let hits = 0;
    d.hit({
      hz: L.midiToFreq,
      ring(hz, o = {}) { finite("ring hz", hz); assert.ok(o.decay > 0 && o.decay < 2, d.id); hits++; },
      burst(o = {}) { finite("burst hz", o.hz); assert.ok(o.decay > 0 && o.decay < 2, d.id); hits++; },
    });
    assert.ok(hits > 0, `${d.id} makes a sound`);
  }
});

test("problems() catches a broken entry", () => {
  const extra = { id: "Bad Id", family: "nowhere", name: "x".repeat(20), about: "<b>hi</b>" };
  I.INSTRUMENTS.push(extra);
  try {
    const p = I.problems().join("\n");
    for (const bit of ["bad id", "name missing or longer", "unknown family", "no voice", "plain text"]) assert.match(p, new RegExp(bit));
  } finally {
    I.INSTRUMENTS.pop();
  }
  assert.deepEqual(I.problems(), []);
});
