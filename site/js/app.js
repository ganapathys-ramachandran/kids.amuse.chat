// Builds the instrument and wires up touch, mouse and keyboard. The DOM is made with createElement
// and textContent only. Nothing is stored or sent: the loop lives in memory and is gone on reload.
(function (root) {
  "use strict";
  const L = root.AmuseLogic;
  const doc = root.document;
  const $ = (id) => doc.getElementById(id);

  function el(tag, cls, text) {
    const e = doc.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }

  const state = {
    voice: "piano",
    octave: 0,
    tidy: true,
    recording: false,
    knobs: Object.fromEntries(L.KNOBS.map((k) => [k.id, k.start])),
    faders: Object.fromEntries(L.DRUMS.map((d) => [d.id, L.FADER_START])),
  };
  const loop = L.createLoop();
  let engine = null;
  let noSound = false;

  /* ---------- Sound on first gesture ---------- */

  function sound() {
    if (!engine && !noSound) {
      engine = root.AmuseSound.start();
      if (!engine) {
        noSound = true;
        setStatus("Sorry, this browser can't make sounds here. Try another browser?");
        return null;
      }
      for (const k of L.KNOBS) engine.setKnob(k.id, state.knobs[k.id]);
      for (const d of L.DRUMS) engine.setDrumVolume(d.id, state.faders[d.id]);
    }
    if (engine) engine.resume();
    return engine;
  }

  /* ---------- Playing notes (from any source) ---------- */

  const keyEls = [];
  const held = new Map(); // "p<pointerId>" or "k<code>" -> { index, id, ev, t }

  function flash(node, cls, ms) {
    node.classList.add(cls);
    root.setTimeout(() => node.classList.remove(cls), ms);
  }

  function showNote(midi) {
    $("now-playing").textContent = `${L.noteName(midi)}  ·  ${L.isBlack(midi) ? "a black key" : "a white key"}, ${L.OCTAVE_WORDS[state.octave]} octave`;
  }

  function press(source, index) {
    release(source);
    const midi = L.noteForIndex(index, state.octave);
    const e = sound();
    if (midi == null || !e) return;
    const t = e.now();
    const entry = { index, id: e.noteOn(midi, state.voice), t, ev: null };
    if (state.recording) entry.ev = L.recordEvent(loop, { type: "note", midi, voice: state.voice, dur: 0.3 }, t, state.tidy);
    held.set(source, entry);
    keyEls[index].classList.add("down");
    showNote(midi);
    if (entry.ev) updateLoopUi();
  }

  function release(source) {
    const entry = held.get(source);
    if (!entry) return;
    held.delete(source);
    if (engine) {
      engine.noteOff(entry.id);
      if (entry.ev) entry.ev.dur = L.noteLength(loop, engine.now() - entry.t);
    }
    if (![...held.values()].some((h) => h.index === entry.index)) keyEls[entry.index].classList.remove("down");
  }

  function releaseAll() {
    for (const source of [...held.keys()]) release(source);
  }

  /** A short note for a keyboard-activated key button (Enter or Space on a focused key). */
  function tapKey(index) {
    press("tap", index);
    root.setTimeout(() => release("tap"), 250);
  }

  function hitDrum(id) {
    const e = sound();
    if (!e) return;
    e.drum(id, e.now());
    flash($("pad-" + id), "hit", 120);
    if (state.recording && L.recordEvent(loop, { type: "drum", drum: id }, e.now(), state.tidy)) updateLoopUi();
  }

  /* ---------- Keyboard (the on-screen piano) ---------- */

  function buildKeyboard() {
    const kb = $("keyboard");
    for (const k of L.pianoKeys()) {
      const b = el("button", "key " + (k.black ? "black" : "white") + (k.index > 12 ? " extra" : ""));
      b.type = "button";
      b.dataset.index = String(k.index);
      // 4 grid columns per white key; black keys sit on the line between two white keys.
      b.style.gridColumn = k.black ? `${4 * k.whitesBefore} / span 2` : `${4 * k.whitesBefore + 1} / span 4`;
      if (!k.black) b.append(el("span", "key-note", k.name));
      b.append(el("span", "key-code", k.label));
      b.addEventListener("click", (e) => {
        if (e.detail === 0) tapKey(k.index); // keyboard activation; taps are handled by pointer events
      });
      kb.append(b);
      keyEls.push(b);
    }
    labelKeys();

    const keyAt = (x, y) => {
      const hit = doc.elementFromPoint(x, y);
      const key = hit && hit.closest(".key");
      return key && kb.contains(key) ? Number(key.dataset.index) : null;
    };
    kb.addEventListener("pointerdown", (e) => {
      if (e.button > 0) return;
      e.preventDefault();
      const index = keyAt(e.clientX, e.clientY);
      if (index == null) return;
      if (kb.setPointerCapture) {
        try { kb.setPointerCapture(e.pointerId); } catch (err) { /* synthetic pointer */ }
      }
      press("p" + e.pointerId, index);
    });
    kb.addEventListener("pointermove", (e) => {
      const h = held.get("p" + e.pointerId);
      if (!h) return;
      const index = keyAt(e.clientX, e.clientY);
      if (index == null) release("p" + e.pointerId); // slid off the keys
      else if (index !== h.index) press("p" + e.pointerId, index); // slid to a new key
    });
    for (const type of ["pointerup", "pointercancel", "lostpointercapture"]) {
      kb.addEventListener(type, (e) => release("p" + e.pointerId));
    }
    kb.addEventListener("contextmenu", (e) => e.preventDefault()); // long-press on phones
  }

  function labelKeys() {
    for (const [i, b] of keyEls.entries()) {
      const midi = L.noteForIndex(i, state.octave);
      b.setAttribute("aria-label", `${L.noteName(midi)}${L.isBlack(midi) ? " (black key)" : ""}, computer key ${L.codeLabel(L.PIANO_CODES[i])}`);
    }
  }

  function setOctave(o) {
    releaseAll();
    state.octave = L.clampOctave(o);
    $("octave-label").textContent = L.OCTAVE_WORDS[state.octave];
    $("octave-down").disabled = state.octave <= L.OCTAVE_MIN;
    $("octave-up").disabled = state.octave >= L.OCTAVE_MAX;
    labelKeys();
  }

  function setVoice(v) {
    if (!L.VOICES.includes(v)) return;
    releaseAll();
    state.voice = v;
    for (const name of L.VOICES) $("voice-" + name).setAttribute("aria-pressed", String(name === v));
  }

  /* ---------- Sliders: knobs (turn) and faders (slide), no <input> needed ---------- */

  function makeSlider({ kind, label, value, describe, onChange }) {
    const s = el("div", kind);
    s.tabIndex = 0;
    s.setAttribute("role", "slider");
    s.setAttribute("aria-label", label);
    s.setAttribute("aria-valuemin", "0");
    s.setAttribute("aria-valuemax", "100");
    if (kind === "fader") s.append(el("span", "fader-fill"));
    else s.append(el("span", "knob-dot"));
    let current = -1;

    function set(v) {
      const next = L.pct(v, current);
      if (next === current) return;
      current = next;
      s.setAttribute("aria-valuenow", String(next));
      s.setAttribute("aria-valuetext", describe(next));
      s.style.setProperty("--v", String(next / 100));
      onChange(next);
    }
    set(value);

    s.addEventListener("keydown", (e) => {
      const step = { ArrowUp: 5, ArrowRight: 5, ArrowDown: -5, ArrowLeft: -5, PageUp: 20, PageDown: -20 }[e.key];
      if (step) set(current + step);
      else if (e.key === "Home") set(0);
      else if (e.key === "End") set(100);
      else return;
      e.preventDefault();
      e.stopPropagation();
    });

    let drag = null;
    s.addEventListener("pointerdown", (e) => {
      if (e.button > 0) return;
      e.preventDefault();
      s.focus({ preventScroll: true });
      try { s.setPointerCapture(e.pointerId); } catch (err) { /* synthetic pointer */ }
      drag = { id: e.pointerId, x: e.clientX, y: e.clientY, v: current };
      if (kind === "fader") follow(e);
    });
    function follow(e) {
      if (kind === "fader") {
        const r = s.getBoundingClientRect();
        if (r.width > 0) set(((e.clientX - r.left) / r.width) * 100);
      } else {
        // Knobs: drag up or right to turn up. 150 px is a full turn.
        set(drag.v + ((e.clientX - drag.x) - (e.clientY - drag.y)) / 1.5);
      }
    }
    s.addEventListener("pointermove", (e) => {
      if (drag && drag.id === e.pointerId) follow(e);
    });
    for (const type of ["pointerup", "pointercancel", "lostpointercapture"]) {
      s.addEventListener(type, (e) => {
        if (drag && drag.id === e.pointerId) drag = null;
      });
    }
    return s;
  }

  function buildKnobs() {
    const box = $("knobs");
    for (const k of L.KNOBS) {
      const wrap = el("div", "knob-wrap");
      const word = el("span", "knob-word");
      const knob = makeSlider({
        kind: "knob",
        label: k.name,
        value: k.start,
        describe: (v) => `${v} of 100, ${L.knobWord(k.id, v)}`,
        onChange: (v) => {
          state.knobs[k.id] = v;
          word.textContent = L.knobWord(k.id, v);
          if (engine) engine.setKnob(k.id, v);
        },
      });
      knob.id = "knob-" + k.id;
      wrap.append(knob, el("span", "knob-name", k.name), word);
      box.append(wrap);
    }
  }

  function buildDrums() {
    const box = $("drums");
    for (const d of L.DRUMS) {
      const cell = el("div", "drum");
      const pad = el("button", "pad pad-" + d.id);
      pad.type = "button";
      pad.id = "pad-" + d.id;
      pad.setAttribute("aria-label", `${d.name}, computer key ${L.codeLabel(d.code)}`);
      pad.append(el("span", "pad-says", d.says), el("span", "pad-name", d.name), el("span", "key-code", L.codeLabel(d.code)));
      pad.addEventListener("pointerdown", (e) => {
        if (e.button > 0) return;
        e.preventDefault();
        hitDrum(d.id);
      });
      pad.addEventListener("click", (e) => {
        if (e.detail === 0) hitDrum(d.id);
      });
      pad.addEventListener("contextmenu", (e) => e.preventDefault());
      const fader = makeSlider({
        kind: "fader",
        label: d.name + " volume",
        value: L.FADER_START,
        describe: (v) => (v === 0 ? "silent" : `${v} of 100`),
        onChange: (v) => {
          state.faders[d.id] = v;
          if (engine) engine.setDrumVolume(d.id, v);
        },
      });
      fader.id = "fader-" + d.id;
      cell.append(pad, fader);
      box.append(cell);
    }
  }

  /* ---------- Loop recorder ---------- */

  let timer = null;
  let scheduledTo = 0;
  let pending = []; // timeouts that light up keys and pads in time with the loop
  const beatDots = [];

  function setStatus(text) {
    $("loop-status").textContent = text;
  }

  function startTransport(e) {
    if (L.isRunning(loop)) return;
    for (const ev of loop.events) ev.bornPass = -1; // a fresh start: every recorded sound plays from pass 0
    loop.startedAt = e.now() + 0.05;
    scheduledTo = loop.startedAt;
    tick();
  }

  function tick() {
    const e = engine;
    if (!e || !L.isRunning(loop)) return;
    const now = e.now();
    if (scheduledTo < now - 0.2) scheduledTo = now; // the tab was asleep: skip, don't burst
    const to = now + 0.12;
    for (const { ev, when } of L.eventsBetween(loop, scheduledTo, to)) {
      if (ev.type === "note") {
        e.playNote(ev.midi, ev.voice, when, ev.dur);
        light(keyFor(ev.midi), "loop-lit", when - now, ev.dur);
      } else {
        e.drum(ev.drum, when);
        light($("pad-" + ev.drum), "hit", when - now, 0.12);
      }
    }
    if (state.recording) for (const b of L.beatsBetween(loop, scheduledTo, to)) e.click(b.accent, b.when);
    scheduledTo = to;
    const beat = L.beatAt(loop, Math.max(now, loop.startedAt));
    beatDots.forEach((d, i) => d.classList.toggle("on", now >= loop.startedAt && i === beat));
    timer = root.setTimeout(tick, 25);
  }

  function keyFor(midi) {
    const index = midi - L.BASE_MIDI - 12 * state.octave;
    return keyEls[index] || null;
  }

  function light(node, cls, inSec, durSec) {
    if (!node) return;
    const on = root.setTimeout(() => node.classList.add(cls), Math.max(0, inSec * 1000));
    const off = root.setTimeout(() => node.classList.remove(cls), Math.max(0, (inSec + durSec) * 1000));
    pending.push(on, off);
    if (pending.length > 400) pending = pending.slice(-200);
  }

  function stopTransport() {
    root.clearTimeout(timer);
    timer = null;
    loop.startedAt = null;
    state.recording = false;
    for (const t of pending) root.clearTimeout(t);
    pending = [];
    for (const k of keyEls) k.classList.remove("loop-lit");
    for (const d of beatDots) d.classList.remove("on");
  }

  function toggleRecord() {
    const e = sound();
    if (!e) return;
    if (state.recording) {
      state.recording = false;
    } else {
      if (loop.events.length >= loop.cfg.maxEvents) return updateLoopUi();
      state.recording = true;
      startTransport(e);
    }
    updateLoopUi();
  }

  function play() {
    const e = sound();
    if (!e || !loop.events.length) return;
    startTransport(e);
    updateLoopUi();
  }

  function stop() {
    stopTransport();
    updateLoopUi();
  }

  function clear() {
    stopTransport();
    loop.events.length = 0;
    updateLoopUi();
  }

  function updateLoopUi() {
    const n = loop.events.length;
    const running = L.isRunning(loop);
    $("loop-record").setAttribute("aria-pressed", String(state.recording));
    $("loop-record").classList.toggle("live", state.recording);
    $("loop-play").disabled = running || n === 0;
    $("loop-stop").disabled = !running;
    $("loop-clear").disabled = n === 0 && !running;
    $("loop-tidy").setAttribute("aria-pressed", String(state.tidy));
    const sounds = n === 1 ? "1 sound" : `${n} sounds`;
    if (n >= loop.cfg.maxEvents) setStatus(`Loop is full (${sounds})! Clear it to start fresh.`);
    else if (state.recording) setStatus(n ? `Recording… ${sounds} so far. Tap Record again to stop.` : "Recording! Play along with the clicks.");
    else if (running) setStatus(`Looping ${sounds}. Jam along, or tap Record to add more.`);
    else if (n) setStatus(`Stopped. ${sounds} ready to play.`);
    else setStatus("Empty loop. Tap Record, then play something!");
  }

  function buildLooper() {
    const dots = $("loop-beats");
    for (let i = 0; i < L.loopBeats(); i++) {
      const d = el("span", "beat" + (i % L.LOOP.beatsPerBar === 0 ? " bar" : ""));
      dots.append(d);
      beatDots.push(d);
    }
    $("loop-record").addEventListener("click", toggleRecord);
    $("loop-play").addEventListener("click", play);
    $("loop-stop").addEventListener("click", stop);
    $("loop-clear").addEventListener("click", clear);
    $("loop-tidy").addEventListener("click", () => {
      state.tidy = !state.tidy;
      updateLoopUi();
    });
    updateLoopUi();
  }

  /* ---------- Computer keyboard ---------- */

  function onKeyDown(e) {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const index = L.PIANO_CODES.indexOf(e.code);
    const d = L.drumForCode(e.code);
    const octave = e.code === L.OCTAVE_DOWN ? -1 : e.code === L.OCTAVE_UP ? 1 : 0;
    if (index < 0 && !d && !octave) return;
    e.preventDefault();
    if (e.repeat) return;
    if (index >= 0) press("k" + e.code, index);
    else if (d) hitDrum(d.id);
    else setOctave(state.octave + octave);
  }

  function onKeyUp(e) {
    release("k" + e.code);
  }

  /* ---------- Start ---------- */

  function init() {
    buildKeyboard();
    buildDrums();
    buildKnobs();
    buildLooper();
    setOctave(0);
    setVoice("piano");
    for (const v of L.VOICES) $("voice-" + v).addEventListener("click", () => setVoice(v));
    $("octave-down").addEventListener("click", () => setOctave(state.octave - 1));
    $("octave-up").addEventListener("click", () => setOctave(state.octave + 1));
    doc.addEventListener("keydown", onKeyDown);
    doc.addEventListener("keyup", onKeyUp);
    root.addEventListener("blur", releaseAll);
    doc.addEventListener("visibilitychange", () => {
      if (doc.hidden) releaseAll();
    });
    doc.body.classList.add("ready");
  }

  init();

  // For the browser tests only.
  root.AmuseMusic = {
    state,
    loop,
    get engine() { return engine; },
    held: () => held.size,
    reset() {
      clear();
      releaseAll();
      setOctave(0);
      setVoice("piano");
      state.tidy = true;
      updateLoopUi();
    },
  };
})(this);
