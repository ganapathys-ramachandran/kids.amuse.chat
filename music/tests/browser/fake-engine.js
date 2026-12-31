// Loaded after sound.js and before app.js. Swaps the real speakers for a recorder, so the UI tests
// can check exactly what would have been played and when. The real engine is still tested, rendered
// silently with an OfflineAudioContext (see dom-tests.js).
(function () {
  "use strict";
  const calls = [];
  let nextId = 1;
  let live = 0;
  const fake = {
    calls,
    now: () => performance.now() / 1000,
    noteOn(midi, voice) {
      calls.push({ fn: "noteOn", midi, voice });
      live++;
      return nextId++;
    },
    noteOff(id) {
      calls.push({ fn: "noteOff", id });
      live--;
    },
    playNote(midi, voice, when, dur, level) { calls.push({ fn: "playNote", midi, voice, when, dur, level }); },
    drum(id, when) { calls.push({ fn: "drum", id, when }); },
    click(accent, when) { calls.push({ fn: "click", accent, when }); },
    setKnob(id, value) { calls.push({ fn: "setKnob", id, value }); },
    setDrumVolume(id, value) { calls.push({ fn: "setDrumVolume", id, value }); },
    setTempo(bpm) { calls.push({ fn: "setTempo", bpm }); },
    allOff() { calls.push({ fn: "allOff" }); },
    liveCount: () => live,
    resume: () => Promise.resolve(),
  };
  window.__fakeEngine = fake;
  window.AmuseSound.start = () => fake;
})();
