// The sound engine: every sound is made from oscillators and noise with the Web Audio API.
// No audio files, no microphone, nothing loaded or sent. Works on any (Offline)AudioContext, so the
// browser tests can render it silently and check the numbers.
(function (root) {
  "use strict";
  const L = root.AmuseLogic;

  const MAX_VOICES = 12;

  function createEngine(ctx) {
    const now = () => ctx.currentTime;

    // Keys: voices -> keysBus -> tone (brightness) -> master, plus an echo loop off the tone filter.
    // Drums -> their own faders -> master. Master -> gentle limiter -> speakers.
    const limiter = ctx.createDynamicsCompressor();
    limiter.threshold.value = -6;
    limiter.knee.value = 6;
    limiter.ratio.value = 12;
    limiter.attack.value = 0.003;
    limiter.release.value = 0.15;

    // Safety net after the limiter: a soft-knee curve that is a straight line for normal levels and
    // bends anything louder so the output can never pass full scale. Kind to small ears and speakers.
    const safeIn = ctx.createGain();
    safeIn.gain.value = 0.5; // the curve covers -2..2 so loud peaks are bent, not chopped
    const safety = ctx.createWaveShaper();
    safety.curve = softClipCurve(2049);
    safety.oversample = "none"; // oversampling filters can overshoot the curve
    limiter.connect(safeIn);
    safeIn.connect(safety);
    safety.connect(ctx.destination);

    const master = ctx.createGain();
    master.gain.value = 0.8;
    master.connect(limiter);

    const keysBus = ctx.createGain();
    keysBus.gain.value = 0.45;
    const tone = ctx.createBiquadFilter();
    tone.type = "lowpass";
    tone.Q.value = 0.7;
    keysBus.connect(tone);
    tone.connect(master);

    const delay = ctx.createDelay(1);
    delay.delayTime.value = L.beatSeconds() * 0.75; // a dotted eighth: echoes land between beats
    const feedback = ctx.createGain();
    const wet = ctx.createGain();
    tone.connect(delay);
    delay.connect(feedback);
    feedback.connect(delay);
    delay.connect(wet);
    wet.connect(master);

    const lfo = ctx.createOscillator();
    const lfoDepth = ctx.createGain();
    lfoDepth.gain.value = 0;
    lfo.connect(lfoDepth);
    lfo.start();

    const drumsBus = ctx.createGain();
    drumsBus.connect(master);
    const drumFaders = {};
    const drumLevels = {};
    for (const d of L.DRUMS) {
      drumLevels[d.id] = L.faderGain(L.FADER_START);
      const g = ctx.createGain();
      g.gain.value = L.faderGain(L.FADER_START);
      g.connect(drumsBus);
      drumFaders[d.id] = g;
    }

    const noise = ctx.createBuffer(1, Math.floor(ctx.sampleRate), ctx.sampleRate);
    const samples = noise.getChannelData(0);
    for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;

    let releaseSec = L.knobParams("fade").releaseSec;
    const live = new Map(); // id -> voice
    let nextId = 1;

    /* ---------- Keys ---------- */

    function osc(type, freq, detune, level, out, when) {
      const o = ctx.createOscillator();
      o.type = type;
      o.frequency.value = freq;
      o.detune.value = detune;
      const g = ctx.createGain();
      g.gain.value = level;
      o.connect(g);
      g.connect(out);
      lfoDepth.connect(o.detune);
      o.start(when);
      return o;
    }

    function startVoice(midi, kind, when) {
      const f = L.midiToFreq(midi);
      const out = ctx.createGain();
      const g = out.gain;
      g.setValueAtTime(0, when);
      let oscs;
      if (kind === "synth") {
        // Two slightly detuned bright waves: buzzy and wide. Holds while the key is down.
        oscs = [osc("sawtooth", f, -6, 0.32, out, when), osc("square", f, 6, 0.18, out, when)];
        g.linearRampToValueAtTime(1, when + 0.015);
        g.setTargetAtTime(0.7, when + 0.015, 0.12);
      } else {
        // Soft triangle plus a couple of quieter overtones, struck and then slowly dying, like a piano.
        oscs = [osc("triangle", f, 0, 0.6, out, when), osc("sine", 2 * f, 0, 0.22, out, when), osc("sine", 3 * f, 0, 0.06, out, when)];
        g.linearRampToValueAtTime(1, when + 0.004);
        g.setTargetAtTime(0, when + 0.004, 0.7);
      }
      out.connect(keysBus);
      const voice = { out, oscs, ended: false };
      oscs[0].onended = () => {
        for (const o of oscs) {
          try { lfoDepth.disconnect(o.detune); } catch (e) { /* already disconnected */ }
        }
        out.disconnect();
        voice.ended = true;
      };
      return voice;
    }

    function stopVoice(voice, when) {
      const g = voice.out.gain;
      g.cancelScheduledValues(when);
      g.setTargetAtTime(0, when, releaseSec / 4); // from whatever level it's at, fade over ~releaseSec
      const end = when + releaseSec * 1.6 + 0.05;
      for (const o of voice.oscs) o.stop(end);
    }

    /** Start a held note now. Returns an id for noteOff. */
    function noteOn(midi, kind) {
      if (live.size >= MAX_VOICES) noteOff(live.keys().next().value); // let go of the oldest
      const id = nextId++;
      live.set(id, startVoice(midi, kind, now()));
      return id;
    }

    function noteOff(id) {
      const v = live.get(id);
      if (!v) return;
      live.delete(id);
      stopVoice(v, now());
    }

    /** A note with a known start and length, for loop playback. */
    function playNote(midi, kind, when, dur) {
      const t = Math.max(when, now());
      stopVoice(startVoice(midi, kind, t), t + dur);
    }

    function allOff() {
      for (const id of [...live.keys()]) noteOff(id);
    }

    /* ---------- Drums ---------- */

    function envelope(peak, when, decay) {
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, when);
      g.gain.exponentialRampToValueAtTime(peak, when + 0.002);
      g.gain.exponentialRampToValueAtTime(0.0001, when + decay);
      return g;
    }

    function noiseBurst(when, dur, filterType, freq, q, out) {
      const src = ctx.createBufferSource();
      src.buffer = noise;
      const f = ctx.createBiquadFilter();
      f.type = filterType;
      f.frequency.value = freq;
      f.Q.value = q;
      src.connect(f);
      f.connect(out);
      src.start(when);
      src.stop(when + dur);
      src.onended = () => out.disconnect();
    }

    const DRUM_SOUNDS = {
      kick(when, out) {
        const o = ctx.createOscillator();
        o.frequency.setValueAtTime(150, when);
        o.frequency.exponentialRampToValueAtTime(45, when + 0.12);
        const g = envelope(1, when, 0.45);
        o.connect(g);
        g.connect(out);
        o.start(when);
        o.stop(when + 0.5);
        o.onended = () => g.disconnect();
      },
      snare(when, out) {
        noiseBurst(when, 0.22, "highpass", 1200, 0.7, connectTo(envelope(0.7, when, 0.2), out));
        const o = ctx.createOscillator();
        o.type = "triangle";
        o.frequency.value = 190;
        const g = envelope(0.45, when, 0.1);
        o.connect(g);
        g.connect(out);
        o.start(when);
        o.stop(when + 0.12);
        o.onended = () => g.disconnect();
      },
      hat(when, out) {
        noiseBurst(when, 0.08, "highpass", 6000, 0.7, connectTo(envelope(0.7, when, 0.07), out));
      },
      clap(when, out) {
        // A few hands that don't quite clap together, then a short room tail.
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.0001, when);
        for (const t of [0, 0.011, 0.023]) {
          g.gain.setValueAtTime(0.8, when + t);
          g.gain.exponentialRampToValueAtTime(0.1, when + t + 0.01);
        }
        g.gain.setValueAtTime(0.5, when + 0.034);
        g.gain.exponentialRampToValueAtTime(0.0001, when + 0.2);
        noiseBurst(when, 0.22, "bandpass", 1500, 1.2, connectTo(g, out));
      },
    };

    function connectTo(node, out) {
      node.connect(out);
      return node;
    }

    function drum(id, when) {
      const make = DRUM_SOUNDS[id];
      if (!make || !drumFaders[id] || drumLevels[id] === 0) return; // a fader at 0 means silent
      make(Math.max(when == null ? now() : when, now()), drumFaders[id]);
    }

    /** Metronome tick while recording; the first beat of each bar is higher. */
    function click(accent, when) {
      const o = ctx.createOscillator();
      o.frequency.value = accent ? 1600 : 1100;
      const t = Math.max(when, now());
      const g = envelope(accent ? 0.25 : 0.15, t, 0.04);
      o.connect(g);
      g.connect(master);
      o.start(t);
      o.stop(t + 0.05);
      o.onended = () => g.disconnect();
    }

    /* ---------- Settings ---------- */

    function setKnob(id, value) {
      const p = L.knobParams(id, value);
      const t = now();
      if (id === "brightness") tone.frequency.setTargetAtTime(p.cutoffHz, t, 0.02);
      if (id === "echo") {
        wet.gain.setTargetAtTime(p.mix, t, 0.02);
        feedback.gain.setTargetAtTime(p.feedback, t, 0.02);
      }
      if (id === "wobble") {
        lfoDepth.gain.setTargetAtTime(p.depthCents, t, 0.02);
        lfo.frequency.setTargetAtTime(p.rateHz, t, 0.02);
      }
      if (id === "fade") releaseSec = p.releaseSec;
    }

    function setDrumVolume(id, value) {
      if (!drumFaders[id]) return;
      drumLevels[id] = L.faderGain(value);
      drumFaders[id].gain.setTargetAtTime(drumLevels[id], now(), 0.02);
    }

    for (const k of L.KNOBS) setKnob(k.id, k.start);
    tone.frequency.value = L.knobParams("brightness").cutoffHz;

    return {
      now, noteOn, noteOff, playNote, allOff, drum, click, setKnob, setDrumVolume,
      liveCount: () => live.size,
      resume: () => (ctx.state === "suspended" && ctx.resume ? ctx.resume().catch(() => {}) : Promise.resolve()),
    };
  }

  /** y = x up to 0.75, then bends smoothly towards (never past) 0.95. Input u in -1..1 stands for x = 2u. */
  function softClipCurve(n) {
    const curve = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const x = ((i / (n - 1)) * 2 - 1) * 2;
      const a = Math.abs(x);
      const y = a <= 0.75 ? a : 0.75 + 0.2 * Math.tanh((a - 0.75) / 0.2);
      curve[i] = Math.sign(x) * y;
    }
    return curve;
  }

  let engine = null;

  /** The page's one engine, made on the first tap or key press (browsers only allow sound after one). */
  function start() {
    if (engine) return engine;
    const Ctx = root.AudioContext || root.webkitAudioContext;
    if (!Ctx) return null;
    engine = createEngine(new Ctx({ latencyHint: "interactive" }));
    return engine;
  }

  root.AmuseSound = { createEngine, start, softClipCurve, MAX_VOICES };
})(this);
