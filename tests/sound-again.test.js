// A locked screen or another app can stop a page's sound. An iPhone then says "interrupted", not "suspended":
// the next note must wake it up either way, or the page stays silent until it is loaded again.
const test = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const ROOT = path.join(__dirname, "..");

// An AudioContext that makes no sound: every node, and everything on it, takes any call.
function fakeContext(state) {
  const node = () => new Proxy(() => {}, { get: (t, key) => (key in t ? t[key] : (t[key] = key === Symbol.toPrimitive ? () => 0 : node())), set: (t, key, v) => { t[key] = v; return true; }, apply: () => node() });
  const calls = { resume: 0 };
  const known = {
    currentTime: 0, sampleRate: 8000, destination: node(), state,
    createBuffer: (channels, length) => ({ length, getChannelData: () => new Float32Array(length) }),
    resume: () => { calls.resume += 1; return Promise.reject(new Error("not now")); }, // may fail: nobody should notice
  };
  return { calls, Ctx: function Ctx() { return new Proxy(known, { get: (t, key) => (key in t ? t[key] : () => node()) }); } };
}

function load(files, Ctx) {
  const window = { AudioContext: Ctx, console, setTimeout, clearTimeout };
  window.window = window;
  vm.createContext(window);
  for (const file of files) vm.runInContext(fs.readFileSync(path.join(ROOT, file), "utf8"), window, { filename: file });
  return window;
}

for (const [state, times] of [["suspended", 1], ["interrupted", 1], ["running", 0], ["closed", 0]]) {
  test(`the drums, when the sound is ${state}`, async () => {
    const { Ctx, calls } = fakeContext(state);
    load(["games/site/js/drums.js"], Ctx).AmuseDrums.hit("kick");
    await new Promise(setImmediate); // a refusal nobody catches would fail this test
    assert.equal(calls.resume, times);
  });
  test(`the music, when the sound is ${state}`, async () => {
    const { Ctx, calls } = fakeContext(state);
    await load(["music/site/js/instruments.js", "music/site/js/logic.js", "music/site/js/sound.js"], Ctx).AmuseSound.start().resume();
    assert.equal(calls.resume, times);
  });
}
