// A stand-in for the browser's speech engine, so tests can check reading aloud without sound.
// Voices come from window.__voices. Each sentence "finishes" 40 ms after it is spoken.
(function () {
  "use strict";
  const log = { spoken: [], cancels: 0, voices: [], utts: [] };
  const fake = {
    getVoices: () => (window.__voices || []).map((v) => ({ default: false, ...v })),
    speak(u) {
      log.spoken.push(u.text);
      log.voices.push(u.voice && u.voice.name);
      log.utts.push({ text: u.text, pitch: u.pitch, rate: u.rate, volume: u.volume });
      setTimeout(() => u.onend && u.onend(), 40);
    },
    cancel() {
      log.cancels += 1;
    },
    addEventListener() {},
  };
  Object.defineProperty(window, "speechSynthesis", { value: fake, configurable: true });
  Object.defineProperty(window, "SpeechSynthesisUtterance", {
    value: function Utterance(text) {
      this.text = text;
    },
    configurable: true,
  });
  window.__speech = log;
})();
