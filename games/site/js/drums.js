// A tiny drum machine for Rhythm copycat: kick, snare, hi-hat and clap, made from oscillators and
// noise with the Web Audio API. No audio files, no microphone. Sound starts on the first tap.
(function (root) {
  "use strict";
  let ctx = null;
  let noise = null;

  function start() {
    if (ctx) return ctx;
    const Ctx = root.AudioContext || root.webkitAudioContext;
    if (!Ctx) return null;
    ctx = new Ctx();
    noise = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 0.5), ctx.sampleRate);
    const d = noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    return ctx;
  }

  function env(peak, t, decay) {
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + 0.003);
    g.gain.exponentialRampToValueAtTime(0.0001, t + decay);
    g.connect(ctx.destination);
    return g;
  }

  function tone(type, from, to, t, decay, level) {
    const o = ctx.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(from, t);
    if (to) o.frequency.exponentialRampToValueAtTime(to, t + decay * 0.6);
    o.connect(env(level, t, decay));
    o.start(t);
    o.stop(t + decay + 0.05);
  }

  function hiss(filter, hz, t, decay, level) {
    const src = ctx.createBufferSource();
    src.buffer = noise;
    const f = ctx.createBiquadFilter();
    f.type = filter;
    f.frequency.value = hz;
    src.connect(f);
    f.connect(env(level, t, decay));
    src.start(t);
    src.stop(t + decay + 0.05);
  }

  const SOUNDS = {
    kick: (t) => tone("sine", 150, 45, t, 0.35, 0.9),
    snare: (t) => { hiss("bandpass", 1800, t, 0.18, 0.6); tone("triangle", 220, 140, t, 0.1, 0.3); },
    hat: (t) => hiss("highpass", 7000, t, 0.06, 0.35),
    clap: (t) => { for (const dt of [0, 0.012, 0.024]) hiss("bandpass", 1500, t + dt, 0.12, 0.45); },
  };

  // Play one drum now. Quietly does nothing if sound isn't available.
  function hit(pad) {
    if (!start() || !SOUNDS[pad]) return;
    if (!["running", "closed"].includes(ctx.state) && ctx.resume) ctx.resume().catch(() => {}); // "suspended", or an iPhone's "interrupted" after a lock
    SOUNDS[pad](ctx.currentTime + 0.01);
  }

  root.AmuseDrums = { hit, start };
})(typeof window !== "undefined" ? window : undefined);
