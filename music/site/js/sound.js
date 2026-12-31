// The sound engine: every sound is made from oscillators and noise with the Web Audio API.
// No audio files, no microphone, nothing loaded or sent. Works on any (Offline)AudioContext, so the
// browser tests can render it silently and check the numbers.
(function (root) {
  "use strict";
  const L = root.AmuseLogic;
  const I = root.AmuseInstruments;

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

    let attackSec = L.knobParams("attack").attackSec;
    let spreadCents = 0;

    function noiseSource(when) {
      const src = ctx.createBufferSource();
      src.buffer = noise;
      src.loop = true;
      src.start(when);
      return src;
    }

    const hzSafe = (hz) => Math.min(18000, Math.max(20, Number.isFinite(hz) ? hz : 440));
    const num = (x, fallback) => (Number.isFinite(x) ? x : fallback);

    /**
     * One note of any instrument. The instrument's recipe (instruments.js) describes the sound with
     * the toolkit `v`; this turns it into Web Audio nodes. Unknown instruments play as piano.
     */
    function startVoice(midi, kind, when, level = 1) {
      const inst = I.instrument(kind) || I.instrument("piano");
      const out = ctx.createGain();
      const g = out.gain;
      g.setValueAtTime(0, when);
      const oscs = []; // wired to the wobble LFO, disconnected when the note ends
      const extras = []; // other sources (noise, FM modulators) that also need stopping
      let dest = out;
      let shaped = false;

      const v = {
        f: L.midiToFreq(midi),
        midi,
        tone(type, hz, opts = {}) {
          const level = num(opts.level, 0.5);
          const detune = num(opts.detune, 0);
          const make = (cents, lvl) => {
            const o = osc(type, hz, cents, lvl, dest, when);
            if (opts.slide) {
              o.detune.setValueAtTime(cents + num(opts.slide.cents, 0), when);
              o.detune.linearRampToValueAtTime(cents, when + Math.max(0.001, num(opts.slide.time, 0.05)));
            }
            oscs.push(o);
          };
          make(detune, level);
          // Thickness adds a detuned twin to every tone of every instrument.
          if (spreadCents > 1) make(detune + spreadCents, level * 0.6);
        },
        fm(hz, opts = {}) {
          const ratio = num(opts.ratio, 2);
          const carrier = osc("sine", hz, 0, num(opts.level, 0.5), dest, when);
          const mod = ctx.createOscillator();
          mod.frequency.value = hz * ratio;
          const depth = ctx.createGain();
          const index = Math.min(12, Math.max(0, num(opts.index, 2)));
          depth.gain.setValueAtTime(index * hz * ratio, when);
          if (opts.indexTo != null) {
            depth.gain.setTargetAtTime(Math.min(12, Math.max(0, num(opts.indexTo, index))) * hz * ratio, when, Math.max(0.01, num(opts.time, 0.3)) / 3);
          }
          mod.connect(depth);
          depth.connect(carrier.frequency);
          mod.start(when);
          oscs.push(carrier);
          extras.push(mod);
        },
        noise(opts = {}) {
          const f = ctx.createBiquadFilter();
          f.type = opts.filter || "bandpass";
          f.frequency.value = hzSafe(num(opts.hz, 2000));
          f.Q.value = num(opts.q, 1);
          const level = ctx.createGain();
          level.gain.value = num(opts.level, 0.05);
          const n = noiseSource(when);
          n.connect(f);
          f.connect(level);
          level.connect(dest);
          extras.push(n);
        },
        filter(spec) {
          if (Array.isArray(spec)) {
            // Band-pass filters side by side, mixed back together.
            const input = ctx.createGain();
            for (const band of spec) {
              const bp = ctx.createBiquadFilter();
              bp.type = "bandpass";
              bp.frequency.value = hzSafe(band.hz);
              bp.Q.value = num(band.q, 5);
              const lvl = ctx.createGain();
              lvl.gain.value = num(band.level, 1);
              input.connect(bp);
              bp.connect(lvl);
              lvl.connect(dest);
            }
            dest = input;
            return;
          }
          const f = ctx.createBiquadFilter();
          f.type = spec.type || "lowpass";
          f.Q.value = num(spec.q, 0.7);
          f.frequency.setValueAtTime(hzSafe(spec.hz), when);
          if (spec.to) f.frequency.setTargetAtTime(hzSafe(spec.to), when, Math.max(0.01, num(spec.time, 0.2)));
          f.connect(dest);
          dest = f;
        },
        envelope(spec = {}) {
          shaped = true;
          const peakAt = when + Math.max(num(spec.attack, 0.005), attackSec);
          g.linearRampToValueAtTime(num(spec.peak, 1), peakAt);
          if (spec.decay) g.setTargetAtTime(0, peakAt, Math.max(0.01, spec.decay));
          else g.setTargetAtTime(num(spec.sustain, 0.8), peakAt, 0.2);
        },
      };
      inst.voice(v);
      if (!oscs.length) v.tone("sine", v.f); // a recipe that forgot to make a sound still makes one
      if (!shaped) v.envelope({});

      const soft = ctx.createGain(); // quieter than the keys, for a drone behind them
      soft.gain.value = Math.min(1, Math.max(0, num(level, 1)));
      out.connect(soft);
      soft.connect(keysBus);
      const voice = { out, oscs, extras, ended: false };
      oscs[0].onended = () => {
        for (const o of oscs) {
          try { lfoDepth.disconnect(o.detune); } catch (e) { /* already disconnected */ }
        }
        out.disconnect();
        soft.disconnect();
        voice.ended = true;
      };
      return voice;
    }

    function stopVoice(voice, when) {
      const g = voice.out.gain;
      g.cancelScheduledValues(when);
      g.setTargetAtTime(0, when, releaseSec / 4); // from whatever level it's at, fade over ~releaseSec
      const end = when + releaseSec * 1.6 + 0.05;
      for (const o of voice.oscs.concat(voice.extras)) o.stop(end);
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
    function playNote(midi, kind, when, dur, level) {
      const t = Math.max(when, now());
      stopVoice(startVoice(midi, kind, t, level), t + dur);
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

    /** The drum toolkit `h` for one hit at `when`, going into that drum's fader `out`. */
    function drumKit(when, out) {
      return {
        hz: L.midiToFreq,
        ring(hz, opts = {}) {
          const decay = Math.max(0.01, num(opts.decay, 0.3));
          const o = ctx.createOscillator();
          o.type = opts.type || "sine";
          o.frequency.setValueAtTime(hzSafe(hz), when);
          if (opts.glideTo) o.frequency.exponentialRampToValueAtTime(hzSafe(opts.glideTo), when + Math.max(0.005, num(opts.glideTime, 0.1)));
          const g = envelope(Math.max(0.001, num(opts.level, 0.5)), when, decay);
          o.connect(g);
          g.connect(out);
          o.start(when);
          o.stop(when + decay + 0.05);
          o.onended = () => g.disconnect();
        },
        burst(opts = {}) {
          const decay = Math.max(0.01, num(opts.decay, 0.1));
          const level = Math.max(0.001, num(opts.level, 0.5));
          let g;
          if (Array.isArray(opts.claps) && opts.claps.length) {
            g = ctx.createGain();
            g.gain.setValueAtTime(0.0001, when);
            let last = 0;
            for (const t of opts.claps) {
              g.gain.setValueAtTime(level, when + t);
              g.gain.exponentialRampToValueAtTime(level / 8, when + t + 0.01);
              last = Math.max(last, t);
            }
            g.gain.setValueAtTime(level * 0.6, when + last + 0.011);
            g.gain.exponentialRampToValueAtTime(0.0001, when + decay);
          } else {
            g = envelope(level, when, decay);
          }
          g.connect(out);
          const src = ctx.createBufferSource();
          src.buffer = noise;
          const f = ctx.createBiquadFilter();
          f.type = opts.filter || "highpass";
          f.frequency.value = hzSafe(num(opts.hz, 1000));
          f.Q.value = num(opts.q, 0.7);
          src.connect(f);
          f.connect(g);
          src.start(when);
          src.stop(when + decay + 0.02);
          src.onended = () => g.disconnect();
        },
      };
    }

    function drum(id, when) {
      const d = I.drum(id);
      if (!d || !drumFaders[id] || drumLevels[id] === 0) return; // a fader at 0 means silent
      d.hit(drumKit(Math.max(when == null ? now() : when, now()), drumFaders[id]));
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
      if (id === "attack") attackSec = p.attackSec;
      if (id === "squelch") tone.Q.setTargetAtTime(p.q, t, 0.02);
      if (id === "thickness") spreadCents = p.spreadCents;
      if (id === "volume") keysBus.gain.setTargetAtTime(p.gain, t, 0.02);
    }

    function setDrumVolume(id, value) {
      if (!drumFaders[id]) return;
      drumLevels[id] = L.faderGain(value);
      drumFaders[id].gain.setTargetAtTime(drumLevels[id], now(), 0.02);
    }

    /** Echoes follow the tempo: a dotted eighth, so they land between beats. */
    function setTempo(bpm) {
      delay.delayTime.setTargetAtTime((60 / L.clampTempo(bpm)) * 0.75, now(), 0.05);
    }

    for (const k of L.KNOBS) setKnob(k.id, k.start);
    tone.frequency.value = L.knobParams("brightness").cutoffHz;

    return {
      now, noteOn, noteOff, playNote, allOff, drum, click, setKnob, setDrumVolume, setTempo,
      liveCount: () => live.size,
      // "suspended", or "interrupted": what an iPhone says after a locked screen or another app
      resume: () => (!["running", "closed"].includes(ctx.state) && ctx.resume ? ctx.resume().catch(() => {}) : Promise.resolve()),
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

  /**
   * Play a whole export plan (logic.js exportPlan) into an OfflineAudioContext, with the same knobs,
   * faders and tempo as the live instrument, and hand back the mono samples. Faster than real time,
   * silent, and nothing leaves the page.
   */
  function renderLoop(plan, settings = {}) {
    const Offline = root.OfflineAudioContext || root.webkitOfflineAudioContext;
    if (!Offline || !plan) return Promise.resolve(null);
    const sr = L.EXPORT.sampleRate;
    const ctx = new Offline(1, Math.ceil(plan.seconds * sr), sr);
    const e = createEngine(ctx);
    for (const [id, v] of Object.entries(settings.knobs || {})) e.setKnob(id, v);
    for (const [id, v] of Object.entries(settings.faders || {})) e.setDrumVolume(id, v);
    if (settings.bpm) e.setTempo(settings.bpm);
    for (const { ev, when } of plan.events) {
      if (ev.type === "drum") e.drum(ev.drum, when);
      else e.playNote(ev.midi, ev.voice, when, ev.dur);
    }
    return ctx.startRendering().then((buf) => buf.getChannelData(0));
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

  root.AmuseSound = { createEngine, start, softClipCurve, renderLoop, MAX_VOICES };
})(this);
