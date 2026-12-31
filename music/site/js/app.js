// Builds the instrument and wires up touch, mouse and keyboard. The DOM is made with createElement
// and textContent only. Nothing is stored or sent: the loop, the layout choice and lesson progress
// live in memory and are gone on reload.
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

  function button(cls, text, id) {
    const b = el("button", cls, text);
    b.type = "button";
    if (id) b.id = id;
    return b;
  }
  /** The picture on a song's, a rhythm's or an instrument's button, for a child who can't read yet. */
  function pictureOf(piece) {
    const pic = el("span", "", piece.emoji + " ");
    pic.setAttribute("aria-hidden", "true");
    return pic;
  }

  const state = {
    layout: "standard",
    voice: "piano",
    kit: "drums",
    naming: "letters",
    octave: 0,
    tidy: true,
    metronome: false,
    recording: false,
    knobs: Object.fromEntries(L.KNOBS.map((k) => [k.id, k.start])),
    faders: Object.fromEntries(L.DRUMS.map((d) => [d.id, L.FADER_START])),
  };
  const loop = L.createLoop();
  let engine = null;
  let noSound = false;
  let lesson = null;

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
      engine.setTempo(loop.cfg.bpm);
    }
    if (engine) engine.resume();
    return engine;
  }

  /* ---------- Layout: standard (kid-sized) or advanced (more controls) ---------- */

  function setLayout(layout) {
    if (layout !== "standard" && layout !== "advanced") return;
    state.layout = layout;
    const adv = layout === "advanced";
    doc.body.classList.toggle("advanced", adv);
    for (const name of ["standard", "advanced"]) $("layout-" + name).setAttribute("aria-pressed", String(name === layout));
    for (const node of doc.querySelectorAll(".adv-only")) node.hidden = !adv;
    $("layout-note").textContent = adv
      ? "Advanced is on. Everything marked ADV is new: grown-up names under the knobs, 4 more knobs, a beat maker, and note + Hz when you play."
      : "Advanced adds 4 knobs and a beat maker.";
  }

  /* ---------- Playing notes (from any source) ---------- */

  const keyEls = [];
  const fingers = new Set(); // on the piano and not lifted yet, even when one has wandered off the keys
  const held = new Map(); // "p<pointerId>" or "k<code>" -> { index, id, ev, t }

  function flash(node, cls, ms) {
    if (!node) return;
    node.classList.add(cls);
    root.setTimeout(() => node.classList.remove(cls), ms);
  }

  function showNote(midi) {
    const name = L.nameOf(midi, state.naming);
    const other = state.naming === "sargam" ? ` (${L.noteName(midi)})` : "";
    $("now-playing").textContent = state.layout === "advanced"
      ? `${name}${other}  ·  ${L.fullName(midi)}  ·  ${L.midiToFreq(midi).toFixed(1)} Hz`
      : `${name}${other}  ·  ${L.isBlack(midi) ? "a black key" : "a white key"}, ${L.OCTAVE_WORDS[state.octave]} octave`;
  }

  function press(source, index) {
    release(source);
    hushHello();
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
    if (lesson && lesson.kind === "song") lessonKey(midi, t);
    if (lesson && lesson.kind === "parrot") parrotKey(midi);
    if (lesson && lesson.kind === "tune") tuneKey(midi, t);
    if (lesson && EARS[lesson.kind]) earKey(midi);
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
    fingers.clear();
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
    if (lesson && lesson.kind === "rhythm") rhythmHit(id);
  }

  /* ---------- Keyboard (the on-screen piano) ---------- */

  function buildKeyboard() {
    const kb = $("keyboard");
    for (const k of L.pianoKeys()) {
      const b = button("key " + (k.black ? "black" : "white") + (k.index > 12 ? " extra" : ""));
      b.dataset.index = String(k.index);
      // 4 grid columns per white key; black keys sit on the line between two white keys.
      b.style.gridColumn = k.black ? `${4 * k.whitesBefore} / span 2` : `${4 * k.whitesBefore + 1} / span 4`;
      if (!k.black) b.append(el("span", "key-note"));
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
      fingers.add(e.pointerId);
      if (kb.setPointerCapture) {
        try { kb.setPointerCapture(e.pointerId); } catch (err) { /* synthetic pointer */ }
      }
      press("p" + e.pointerId, index);
    });
    kb.addEventListener("pointermove", (e) => {
      if (!fingers.has(e.pointerId)) return;
      const h = held.get("p" + e.pointerId);
      const index = keyAt(e.clientX, e.clientY);
      if (index == null) release("p" + e.pointerId); // slid off the keys
      else if (!h || index !== h.index) press("p" + e.pointerId, index); // slid to a new key, or back onto the keys
    });
    for (const type of ["pointerup", "pointercancel", "lostpointercapture"]) {
      kb.addEventListener(type, (e) => {
        fingers.delete(e.pointerId);
        release("p" + e.pointerId);
      });
    }
    kb.addEventListener("contextmenu", (e) => e.preventDefault()); // long-press on phones
  }

  function labelKeys() {
    for (const [i, b] of keyEls.entries()) {
      const midi = L.noteForIndex(i, state.octave);
      const name = L.nameOf(midi, state.naming);
      const note = b.querySelector(".key-note");
      if (note) note.textContent = name;
      b.setAttribute("aria-label", `${name}${L.isBlack(midi) ? " (black key)" : ""}, computer key ${L.codeLabel(L.PIANO_CODES[i])}`);
    }
    showGuide();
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
    const inst = L.INSTRUMENTS.find((i) => i.id === v);
    if (!inst) return;
    releaseAll();
    state.voice = v;
    for (const i of L.INSTRUMENTS) $("voice-" + i.id).setAttribute("aria-pressed", String(i.id === v));
    $("instrument-about").textContent = inst.about;
  }

  /**
   * The instrument says hello, so a tap here is heard without going back up to the keys. Handed over a note at a time, so anything
   * else you play cuts it short. Quiet in a lesson (the ear games are listening) and while the loop plays or records.
   */
  let helloTimers = [];
  function hushHello() {
    helloTimers.forEach(root.clearTimeout);
    helloTimers = [];
  }
  function sayHello() {
    hushHello();
    if (lesson || L.isRunning(loop)) return;
    const e = sound();
    if (!e) return;
    const { steps, gap, ring, last } = L.HELLO;
    const start = e.now() + 0.05;
    helloTimers = steps.map((step, i) => root.setTimeout(() => {
      e.playNote(L.BASE_MIDI + 12 * state.octave + step, state.voice, start + i * gap, i === steps.length - 1 ? last : ring);
    }, i * gap * 1000));
  }

  function setNaming(n) {
    if (!L.NAMINGS.includes(n)) return;
    state.naming = n;
    for (const name of L.NAMINGS) $("names-" + name).setAttribute("aria-pressed", String(name === n));
    labelKeys();
    renderLesson();
  }

  function buildInstruments() {
    // One row per family (Classic, From India, Amuse originals); new instruments join their family.
    const box = $("instruments");
    for (const fam of L.FAMILIES) {
      const members = L.INSTRUMENTS.filter((i) => i.family === fam.id);
      if (!members.length) continue;
      const row = el("div", "family");
      row.setAttribute("role", "group");
      row.setAttribute("aria-label", fam.name);
      row.append(el("span", "family-name", fam.name));
      const btns = el("div", "seg seg-wrap");
      for (const inst of members) {
        const b = button("seg-btn", inst.name, "voice-" + inst.id);
        b.prepend(pictureOf(inst));
        b.setAttribute("aria-pressed", "false");
        b.addEventListener("click", () => {
          setVoice(inst.id);
          sayHello();
        });
        btns.append(b);
      }
      row.append(btns);
      box.append(row);
    }
  }

  /* ---------- Sliders: knobs (turn) and faders (slide), no <input> needed ---------- */

  function makeSlider({ kind, label, value, min = 0, max = 100, step = 5, describe, onChange, locked }) {
    const s = el("div", kind);
    s.tabIndex = 0;
    s.setAttribute("role", "slider");
    s.setAttribute("aria-label", label);
    s.setAttribute("aria-valuemin", String(min));
    s.setAttribute("aria-valuemax", String(max));
    if (kind === "fader") s.append(el("span", "fader-fill"));
    else s.append(el("span", "knob-dot"));
    let current = NaN;
    const span = max - min;

    function set(v) {
      const n = Number(v);
      if (!Number.isFinite(n)) return;
      const next = Math.round(Math.min(max, Math.max(min, n)));
      if (next === current) return;
      if (locked && !Number.isNaN(current) && locked()) return;
      current = next;
      s.setAttribute("aria-valuenow", String(next));
      s.setAttribute("aria-valuetext", describe(next));
      s.style.setProperty("--v", String((next - min) / span));
      onChange(next);
    }
    set(value);
    s.setValue = set;

    s.addEventListener("keydown", (e) => {
      const big = Math.max(step, Math.round(span / 5));
      const delta = { ArrowUp: step, ArrowRight: step, ArrowDown: -step, ArrowLeft: -step, PageUp: big, PageDown: -big }[e.key];
      if (delta) set(current + delta);
      else if (e.key === "Home") set(min);
      else if (e.key === "End") set(max);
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
        if (r.width > 0) set(min + ((e.clientX - r.left) / r.width) * span);
      } else {
        // Knobs: drag up or right to turn up. 150 px is a full turn.
        set(drag.v + (((e.clientX - drag.x) - (e.clientY - drag.y)) / 150) * span);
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
      const wrap = el("div", "knob-wrap" + (k.advanced ? " adv-only" : ""));
      if (k.advanced) wrap.hidden = true;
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
      const tech = el("span", "knob-tech adv-only", k.tech);
      tech.hidden = true;
      wrap.append(knob, el("span", "knob-name", k.name), tech, word);
      box.append(wrap);
    }
  }

  /* ---------- Drums: two kits share the pads and keys 1 to 4 ---------- */

  function buildDrums() {
    const box = $("drums");
    for (const d of L.DRUMS) {
      const cell = el("div", "drum kit-" + d.kit);
      cell.dataset.kit = d.kit;
      const pad = button("pad pad-" + d.id, null, "pad-" + d.id);
      pad.setAttribute("aria-label", `${d.name}, computer key ${L.codeLabel(d.code)}`);
      pad.append(el("span", "pad-says", d.says), el("span", "pad-name", d.hint || d.name), el("span", "key-code", L.codeLabel(d.code)));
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
    const kits = $("kits");
    for (const k of L.KITS) {
      const b = button("seg-btn", k.name, "kit-" + k.id);
      b.addEventListener("click", () => setKit(k.id));
      kits.append(b);
    }
  }

  function setKit(kit) {
    if (!L.KITS.some((k) => k.id === kit)) return;
    state.kit = kit;
    for (const k of L.KITS) $("kit-" + k.id).setAttribute("aria-pressed", String(k.id === kit));
    for (const cell of doc.querySelectorAll("#drums .drum")) cell.hidden = cell.dataset.kit !== kit;
    for (const row of doc.querySelectorAll("#grid .grid-row")) row.hidden = row.dataset.kit !== kit;
    renderLesson();
  }

  /* ---------- Learn a song ---------- */

  let lessonNotes = [];
  let listenTimers = [];

  function buildSongs() {
    const box = $("songs");
    let group = "";
    for (const song of L.SONGS) {
      if (song.group !== group) {
        group = song.group;
        const name = document.createElement("span");
        name.className = "chips-group";
        name.textContent = L.SONG_GROUPS[group];
        box.append(name);
      }
      const b = button("chip", song.title, "song-" + song.id);
      b.prepend(pictureOf(song));
      b.setAttribute("aria-pressed", "false");
      b.addEventListener("click", () => startLesson(song.id));
      box.append(b);
    }
    const rhythms = $("rhythms");
    let kit = "";
    for (const r of L.RHYTHMS) {
      if (L.kitOf(r) !== kit) {
        kit = L.kitOf(r);
        rhythms.append(el("span", "chips-group", L.KITS.find((k) => k.id === kit).name));
      }
      const b = button("chip chip-rhythm", r.title, "rhythm-" + r.id);
      b.prepend(pictureOf(r));
      b.setAttribute("aria-pressed", "false");
      b.addEventListener("click", () => startRhythm(r.id));
      rhythms.append(b);
      if (r.id === "fruit") { // the one made of words, and right after it: make your own
        const mix = button("chip chip-rhythm", "My own words", "rhythm-mix");
        mix.prepend(pictureOf({ emoji: "🧺" }));
        mix.setAttribute("aria-pressed", "false");
        mix.addEventListener("click", startMix);
        rhythms.append(mix);
      }
    }
    $("parrot").addEventListener("click", startParrot);
    $("tune").addEventListener("click", () => startTune());
    $("name").addEventListener("click", startName);
    for (const kind of Object.keys(EARS)) $(kind).addEventListener("click", () => startEar(kind));
    $("lesson-listen").addEventListener("click", () => (lesson && lesson.kind === "parrot" && !lesson.done ? parrotTurn(0) : listen()));
    $("lesson-restart").addEventListener("click", () => {
      if (lesson && lesson.kind === "parrot") startParrot();
      else if (lesson && lesson.kind === "tune") startTune(lesson.raga.id);
      else if (lesson && lesson.kind === "name") startName();
      else if (lesson && lesson.kind === "mix") startMix();
      else if (lesson && EARS[lesson.kind]) startEar(lesson.kind);
      else if (lesson) startAgain(lesson.byHeart);
    });
    $("lesson-heart").addEventListener("click", () => {
      if (lesson) startAgain(true);
    });
    $("lesson-stop").addEventListener("click", stopLesson);
  }

  function markPicked(id) {
    $("parrot").setAttribute("aria-pressed", String(id === "parrot"));
    for (const k of ["tune", "name", ...Object.keys(EARS)]) $(k).setAttribute("aria-pressed", String(id === k));
    for (const s of L.SONGS) $("song-" + s.id).setAttribute("aria-pressed", String("song-" + s.id === id));
    for (const r of [...L.RHYTHMS, { id: "mix" }]) $("rhythm-" + r.id).setAttribute("aria-pressed", String("rhythm-" + r.id === id));
  }

  const startAgain = (byHeart) => (lesson.kind === "song" ? startSong(lesson.piece, byHeart, lesson.round) : startRhythm(lesson.piece, byHeart));
  const ASLEEP = "The glow is asleep 🙈. Play what you remember. If you're stuck, it wakes up.";

  function startLesson(id, byHeart = false, round = false) {
    const song = L.songById(id);
    if (song) startSong(song, byHeart, round);
  }

  function startSong(song, byHeart, round) {
    stopListening();
    lesson = L.createLesson(song, byHeart, round);
    markPicked(song.id === "name" ? "name" : "song-" + song.id);
    setOctave(L.octaveForSong(lesson.notes));
    const about = byHeart ? ASLEEP : lesson.round ? "The parrot starts one line after you, at your speed."
      : `From ${song.from}. Play the glowing key${song.round ? "." : "; take your time, it waits for you."}`;
    openLesson(song.round ? [about + " ", roundButton()] : about, $("keyboard"));
  }

  /* A round: the same song twice, one line apart. The parrot follows you, so it never runs away. */
  function roundButton() {
    const b = button("raga", "🦜 Play it as a round");
    b.setAttribute("aria-pressed", String(lesson.round));
    b.addEventListener("click", () => {
      startLesson(lesson.piece.id, lesson.byHeart, !lesson.round);
      $("lesson-from").querySelector("button").focus({ preventScroll: true });
    });
    return b;
  }

  /* A song you know is a new song on another instrument. Offered at the end, where the words about the song were. */
  function otherVoiceButton() {
    const inst = L.nextInstrument(state.voice);
    const b = button("raga", `Now with ${inst.emoji} ${inst.name}`);
    b.id = "lesson-voice";
    b.addEventListener("click", () => {
      setVoice(inst.id);
      startAgain(lesson.byHeart);
      $("lesson-listen").focus({ preventScroll: true }); // this button is gone now
    });
    return b;
  }

  const parrotVoice = () => (state.voice === "flute" ? "piano" : "flute"); // never yours, so you can tell the two apart

  function parrotSings(e, n, when) {
    e.playNote(n.midi, parrotVoice(), when, n.dur, L.ROUND.level);
    light(keyFor(n.midi), "parrot-on", when - e.now(), n.dur);
  }

  function parrotFollows(at) {
    const e = sound();
    if (!e) return;
    for (const n of L.parrotBehind(lesson.notes, lesson.index - 1, L.followPace(lesson, at))) {
      const when = L.afterLast(lesson, at + n.at);
      listenTimers.push(root.setTimeout(() => parrotSings(e, n, when), Math.max(0, (when - at) * 1000 - 100)));
    }
  }

  /** What a stroke is called: the ordinary drums by their sound, the mridangam's by their own names. */
  const strokeName = (d) => (d.kit === "drums" ? d.says : d.name);

  /** A rhythm: same lesson box, but the pads glow instead of the keys. */
  /** A rhythm out of words you pick: every word is four small steps (L.LARDER). Tap, listen, then play it. Nothing is kept. */
  function startMix() {
    stopListening();
    lesson = L.createMix();
    markPicked("rhythm-mix");
    const larder = el("span", "larder");
    larder.append(...L.LARDER.map((word) => {
      const b = button("raga", word.name);
      b.prepend(pictureOf(word));
      b.addEventListener("click", () => {
        if (lesson.picked.length < L.MIX.most) setMix([...lesson.picked, word], true);
      });
      return b;
    }));
    const play = button("raga", "🥁 Now I play it");
    play.id = "mix-play";
    play.addEventListener("click", () => {
      startRhythm(L.mixRhythm(lesson.picked));
      $("lesson-listen").focus({ preventScroll: true });
    });
    const off = button("raga", "↩️ One off");
    off.id = "mix-off";
    off.addEventListener("click", () => {
      setMix(lesson.picked.slice(0, -1));
      if (off.disabled) larder.firstChild.focus({ preventScroll: true });
    });
    openLesson([larder, play, off], $("drums"));
    setKit(L.drumById("kick").kit);
  }

  function setMix(picked, heard) {
    stopListening();
    lesson = L.createMix(picked);
    layStrip();
    renderLesson();
    const e = heard && sound();
    if (e) listenRhythm(e, e.now() + 0.02, lesson.notes.filter((n) => n.phrase === picked.length - 1));
  }

  function renderMix() {
    const { picked, notes } = lesson;
    notes.forEach((n, i) => (lessonNotes[i].textContent = strokeText(n, i)));
    $("lesson-status").textContent = !picked.length ? "Every word is a beat. Tap a few and say them out loud!"
      : picked.length < L.MIX.most ? `Say it: ${picked[picked.length - 1].words.replace(/ /g, "-")}! One more?` : "Your basket is full! ♪ Listen plays it.";
    $("mix-play").disabled = picked.length < 2;
    $("mix-off").disabled = !picked.length;
    showGuide();
  }

  /** One of the rhythms by its id, or a rhythm somebody just made. */
  function startRhythm(which, byHeart = false) {
    const rhythm = typeof which === "string" ? L.rhythmById(which) : which;
    if (!rhythm) return;
    stopListening();
    lesson = L.createRhythmLesson(rhythm, byHeart);
    markPicked("rhythm-" + rhythm.id);
    openLesson(byHeart ? ASLEEP : [`${rhythm.from[0].toUpperCase() + rhythm.from.slice(1)}. Hit the glowing pad`, onComputer(" (or keys 1 to 4)"), "; it waits for you. Listen first to hear the beat."], $("drums"));
    setKit(L.kitOf(rhythm)); // after the strip exists: switching kits redraws the lesson
  }

  /** The lesson sits right above what it is played on, so a child sees the words and the glow together. */
  function openLesson(from, instrument) {
    hushHello();
    if (lesson.kind !== "tune") hushTambura();
    if (instrument.previousElementSibling !== $("lesson")) instrument.before($("lesson"));
    $("lesson").hidden = false;
    $("lesson-title").textContent = lesson.piece.title;
    $("keyboard").classList.toggle("longer", lesson.kind === "song" && L.isLong(lesson.notes));
    $("lesson-restart").lastChild.textContent = ["tune", "name", "parrot"].includes(lesson.kind) ? " New tune" : lesson.kind === "mix" ? " New beat" : EARS[lesson.kind] ? " New game" : " From the top"; // there it wipes the tune: say so
    $("lesson-from").replaceChildren(...[].concat(from));
    layStrip();
    renderLesson();
    jumpTo($("lesson"));
  }

  /** One chip for every note of the lesson. */
  function layStrip() {
    const strip = $("lesson-notes");
    strip.replaceChildren();
    const shown = ["guess", "who"].includes(lesson.kind) ? [] : lesson.notes; // sixteen question marks would push the keys off a phone
    lessonNotes = shown.map((n, i) => {
      if (i > 0 && n.phrase !== lesson.notes[i - 1].phrase) strip.append(el("span", "phrase-break"));
      const chip = el("span", n.drum ? "lesson-note stroke stroke-" + n.drum : "lesson-note");
      strip.append(chip);
      return chip;
    });
  }

  /* Copy the parrot: it plays, you play it back, and the tune gets one note longer. */
  function startParrot() {
    stopListening();
    lesson = L.createParrot(Math.random);
    markPicked("parrot");
    setOctave(0);
    openLesson("The parrot plays a tiny tune. Watch, listen, and play it back.", $("keyboard"));
    parrotTurn(700);
  }

  function parrotTurn(wait) {
    stopListening();
    Object.assign(lesson, { listening: true, index: 0 });
    showGuide();
    listenTimers.push(root.setTimeout(() => {
      renderLesson();
      listen(() => {
        lesson.listening = false;
        renderLesson();
      });
    }, wait));
  }

  function parrotKey(midi) {
    const res = L.parrotPress(lesson, midi);
    if (res.waits) return;
    if (res.ok && !res.learnt) {
      renderLesson();
      if (res.done) lightWave(keyEls);
      return;
    }
    if (res.learnt) layStrip();
    renderLesson();
    $("lesson-status").textContent = res.learnt ? `👏 You played all ${res.learnt}! Now one more…` : `Nearly! It goes a little ${res.hint}. Listen again…`;
    parrotTurn(1300);
  }

  /* The ear games: first to play with glowing keys, then to hear with none.
     Happy or sad? Three keys make a chord, and the middle one changes its mood.
     Up or down? Two keys, one after the other: did it go up like a bird, down like a fish, or stay like a turtle?
     Guess the song: the first two lines of a tune, only to hear, and three pictures to choose from. */
  const instrumentName = (id) => L.INSTRUMENTS.find((i) => i.id === id).name;
  const EARS = {
    mood: {
      create: L.createMood, step: L.moodStep, press: L.moodPress, guess: L.moodGuess, sound: L.MOOD,
      hello: "Three keys together are called a chord. Can a chord have a mood?",
      faces: { happy: "😀", sad: "😢" },
      played: { happy: "😀 All together! Many people say: this one is happy.", sad: "😢 Hear that? Many people say: this one is sad." },
      truth: (l) => l.mood, was: (mood) => `this is the ${mood} one.`,
    },
    climb: {
      create: L.createClimb, step: L.climbStep, press: L.climbPress, guess: L.climbGuess, sound: L.CLIMB,
      hello: "Sounds can go up, down, or stay. Can your ear tell?",
      faces: { up: "🐦", down: "🐟", same: "🐢" },
      played: { up: "🐦 It went up, like a bird!", down: "🐟 It went down, like a diving fish!", same: "🐢 It stayed, like a sleepy turtle!" },
      truth: (l) => l.way, was: (way) => ({ up: "it goes up.", down: "it goes down.", same: "it stays the same." })[way],
    },
    guess: {
      create: L.createGuess, step: L.guessStep, press: L.guessPress, guess: L.guessGuess,
      hello: "Which song is it?",
      faces: Object.fromEntries(L.GUESS.songs.map((id) => [id, L.songById(id).emoji])),
      asks: (l) => l.choices.map((id) => [id, L.songById(id).title]),
      truth: (l) => l.id, was: (id) => `it's ${L.songById(id).title}.`,
    },
    who: {
      create: L.createWho, step: L.whoStep, press: L.guessPress, guess: L.guessGuess, sound: L.WHO,
      hello: "Always the same tune. But who plays it?",
      faces: Object.fromEntries(L.INSTRUMENTS.map((i) => [i.id, i.emoji])),
      asks: (l) => l.choices.map((id) => [id, instrumentName(id)]),
      truth: (l) => l.id, was: (id) => `this is ${instrumentName(id)}.`,
    },
  };

  function startEar(kind) {
    stopListening();
    lesson = EARS[kind].create(Math.random);
    markPicked(kind);
    setOctave(0);
    openLesson(EARS[kind].hello, $("keyboard"));
    if (lesson.ear) askEar();
  }

  function earKey(midi) {
    const game = EARS[lesson.kind];
    const res = game.press(lesson, lesson.kind === "climb" ? midi - 12 * state.octave : midi);
    if (!res.ok) return;
    renderLesson();
    if (!res.whole) return;
    $("lesson-status").textContent = game.played[game.truth(lesson)];
    listenTimers.push(root.setTimeout(() => playEar(earOn), 500)); // the last key first, then all of it again
  }

  function earOn() {
    EARS[lesson.kind].step(lesson);
    if (lesson.done) {
      if (lesson.kind === "guess") offerSongs();
      if (lesson.kind === "who") offerPlayers();
      renderLesson();
      return lightWave(keyEls);
    }
    layStrip();
    renderLesson();
    if (lesson.ear) askEar();
  }

  /** The answers to choose from (new ones each time in Guess the song), and the question itself. */
  function askEar() {
    const { faces, asks } = EARS[lesson.kind];
    const box = $("lesson-from");
    if (asks || !box.querySelector("button")) {
      const focused = box.contains(document.activeElement);
      const names = asks ? asks(lesson) : Object.keys(faces).map((name) => [name, name[0].toUpperCase() + name.slice(1)]);
      box.replaceChildren(...names.map(([name, label]) => {
        const b = button("raga", `${faces[name]} ${label}`);
        b.addEventListener("click", () => earSaid(name));
        return b;
      }));
      if (focused) box.firstChild.focus({ preventScroll: true });
    }
    playEar();
  }

  function earSaid(name) {
    const { guess, truth, faces, was } = EARS[lesson.kind];
    const right = guess(lesson, name);
    if (right === null) return;
    stopListening();
    renderLesson();
    $("lesson-status").textContent = right ? `Yes! ${faces[truth(lesson)]} You heard it.` : `Listen again: ${was(truth(lesson))} ${faces[truth(lesson)]}`;
    playEar(earOn);
  }

  /** The keys at once (a chord) or one after the other, and then on to whatever comes next. */
  function playEar(after) {
    const e = sound();
    if (!e || !lesson) return;
    stopListening();
    const start = e.now() + 0.05;
    const { sound: pace } = EARS[lesson.kind];
    const times = pace ? lesson.notes.map((_, i) => ({ at: i * pace.gap, dur: pace.ring })) : L.songTimeline(lesson.notes, lesson.tune.bpm);
    const last = times[times.length - 1];
    for (const [i, n] of lesson.notes.entries()) {
      const { at, dur } = times[i];
      const midi = n.midi + 12 * state.octave;
      e.playNote(midi, lesson.voice || state.voice, start + at, dur, 0.7);
      if (!lesson.ear || lesson.waits) light(keyFor(midi), "loop-lit", 0.05 + at, dur); // no peeping
    }
    $("lesson-listen").setAttribute("aria-pressed", "true");
    listenTimers.push(root.setTimeout(() => {
      stopListening();
      if (after) after();
    }, (last.at + last.dur) * 1000 + 400));
  }

  function renderMood() {
    const { notes, pressed, at, ear, waits, done, right } = lesson;
    notes.forEach((n, i) => {
      lessonNotes[i].textContent = ear && !waits ? "?" : L.nameOf(n.midi, state.naming);
      lessonNotes[i].classList.toggle("done", !ear && pressed.includes(i));
      lessonNotes[i].classList.toggle("now", !ear && at % 2 === 1 && i === 1 && !pressed.includes(i));
    });
    $("lesson-status").textContent = done ? `🌟 You heard ${right} of ${L.MOOD.guesses} straight away! One key in the middle, and the mood is new.`
      : ear ? "👂 I'll play one. Is it happy or sad?"
      : at % 2 ? "Now only the middle key moves, one step to the left. Play all three!"
      : "Play the three glowing keys, in any order.";
    showGuide();
  }

  function renderClimb() {
    const { notes, index, at, ear, waits, done, right } = lesson;
    notes.forEach((n, i) => {
      lessonNotes[i].textContent = ear && !waits ? "?" : L.nameOf(n.midi, state.naming);
      lessonNotes[i].classList.toggle("done", !ear && i < index);
      lessonNotes[i].classList.toggle("now", !ear && i === index);
    });
    $("lesson-status").textContent = done ? `🌟 You heard ${right} of ${L.CLIMB.guesses} straight away! Low sounds live on the left, high ones on the right.`
      : ear ? "👂 Two sounds. Do they go up, go down, or stay the same?"
      : ["Play the glowing key, then the next one.", "Now the other way round!", "And now the same key, two times."][at];
    showGuide();
  }

  /** After a guessing game: three of the things it asked about, the hard ones first, each a tap away. */
  function offer(label, go) {
    const box = $("lesson-from");
    const focused = box.contains(document.activeElement);
    box.replaceChildren(...L.guessOffers(lesson).map((id) => {
      const b = button("raga", label(id));
      b.addEventListener("click", () => go(id));
      return b;
    }));
    if (focused) box.firstChild.focus({ preventScroll: true });
  }
  const offerSongs = () => offer((id) => `${L.songById(id).emoji} ${L.songById(id).title}`, (id) => {
    startLesson(id);
    $("lesson-listen").focus({ preventScroll: true });
  });
  const offerPlayers = () => offer((id) => `${EARS.who.faces[id]} ${instrumentName(id)}`, (id) => {
    stopLesson();
    setVoice(id);
    sayHello();
    keyEls[0].focus({ preventScroll: true });
  });

  function renderWho() {
    const { done, right } = lesson;
    $("lesson-status").textContent = done ? `🌟 You knew ${right} of ${L.WHO.choices.length} straight away! Which one do you want to play now?`
      : "👂 Who plays like this? Tap the picture.";
    showGuide();
  }

  function renderGuess() {
    const { done, right } = lesson;
    $("lesson-status").textContent = done ? `🌟 You knew ${right} of ${L.GUESS.guesses} straight away! Which one will you learn to play?`
      : "👂 Which song begins like this? Tap its picture.";
    showGuide();
  }

  /* Make up a tune: the five keys of a raga wear a dot, a soft tambura hums, and there is no wrong answer. */
  /** Your name as a tune: every letter is a white key (L.letterNote). Tap the letters, listen, then play it. Nothing is kept. */
  function startName() {
    stopListening();
    lesson = L.createName();
    markPicked("name");
    setOctave(0);
    const letters = el("span", "name-keys");
    letters.append(...[..."ABCDEFGHIJKLMNOPQRSTUVWXYZ"].map((letter) => {
      const b = button("raga", letter);
      b.setAttribute("aria-label", "Letter " + letter);
      b.addEventListener("click", () => {
        if (lesson.letters.length < L.NAME.most) setLetters([...lesson.letters, letter], true);
      });
      return b;
    }));
    const play = button("raga", "🎹 Now I play it");
    play.id = "name-play";
    play.addEventListener("click", () => {
      startSong(L.nameSong(lesson.letters));
      $("lesson-listen").focus({ preventScroll: true });
    });
    const off = button("raga", "↩️ One off");
    off.id = "name-off";
    off.addEventListener("click", () => {
      setLetters(lesson.letters.slice(0, -1));
      if (off.disabled) letters.firstChild.focus({ preventScroll: true });
    });
    openLesson([letters, play, off], $("keyboard"));
  }

  function setLetters(letters, heard) {
    stopListening();
    lesson = L.createName(letters);
    layStrip();
    renderLesson();
    const e = heard && sound();
    if (!e) return;
    const { midi } = lesson.notes[letters.length - 1];
    e.playNote(midi, state.voice, e.now() + 0.02, 0.5, 0.7);
    light(keyFor(midi), "loop-lit", 0.02, 0.4);
  }

  function renderName() {
    const { letters } = lesson;
    letters.forEach((l, i) => (lessonNotes[i].textContent = l));
    $("lesson-status").textContent = !letters.length ? "Every letter is a key. Tap your name! What does it sound like?"
      : letters.length < L.NAME.most ? "♪ Listen plays it. Then it's your turn!" : "What a long name! ♪ Listen plays it.";
    $("name-play").disabled = letters.length < 2;
    $("name-off").disabled = !letters.length;
    showGuide();
  }

  function startTune(id) {
    stopListening();
    hushTambura();
    lesson = L.createTune(id);
    markPicked("tune");
    setOctave(0);
    const chips = L.RAGAS.map((r) => {
      const b = button("raga", r.name);
      b.setAttribute("aria-pressed", String(r === lesson.raga));
      b.addEventListener("click", () => {
        startTune(r.id);
        $("lesson-from").querySelector('[aria-pressed="true"]').focus({ preventScroll: true });
      });
      return b;
    });
    openLesson(chips, $("keyboard"));
    pluck(0);
  }

  function tuneKey(midi, at) {
    const fits = L.tunePress(lesson, midi, at);
    if (!tambura) pluck(0);
    plucks = 0;
    if (!fits) {
      $("lesson-status").textContent = `That key is resting in ${lesson.raga.name}. The keys with a dot fit.`;
      return;
    }
    stopListening();
    layStrip();
    renderLesson();
  }

  /** One string of the tambura after another. With nobody playing, it falls asleep; the next key wakes it. */
  let tambura = null;
  let plucks = 0;
  function pluck(string) {
    const e = sound();
    if (!e || !lesson || lesson.kind !== "tune") return;
    if (string === 0 && !tambura) plucks = 0;
    e.playNote(lesson.strings[string], "veena", e.now() + 0.02, L.TAMBURA.ring, L.TAMBURA.level);
    plucks++;
    tambura = plucks < L.TAMBURA.wakes ? root.setTimeout(() => pluck((string + 1) % 4), L.TAMBURA.every * 1000) : null;
  }
  function hushTambura() {
    root.clearTimeout(tambura);
    tambura = null;
  }

  /** Words about a computer's keys. The stylesheet hides them on a device that has only a touch screen. */
  const onComputer = (text) => el("span", "on-computer", text);

  function jumpTo(node) {
    node.scrollIntoView({ behavior: root.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" });
  }

  /** The strip is one line to swipe; it keeps the note to play in the middle, or the newest one while a name or words are being picked. */
  function followStrip() {
    const picking = lesson.kind === "name" || lesson.kind === "mix";
    const now = lessonNotes[picking ? lessonNotes.length - 1 : Math.min(lesson.index, lessonNotes.length - 1)];
    if (!now) return; // a tune nobody has begun yet
    const strip = $("lesson-notes");
    strip.scrollLeft = now.offsetLeft - strip.offsetLeft - (strip.clientWidth - now.offsetWidth) / 2;
  }

  function stopLesson() {
    stopListening();
    hushTambura();
    lesson = null;
    $("keyboard").classList.remove("longer");
    lessonNotes = [];
    $("lesson-notes").replaceChildren();
    markPicked(null);
    $("lesson").hidden = true;
    showGuide();
  }

  function lessonKey(midi, at) {
    const res = L.lessonPress(lesson, midi);
    if (!res.ok && !res.done) {
      $("lesson-status").textContent = L.lessonGlows(lesson) ? `Almost! The glowing key is a little ${res.hint}. Try again.` : `Almost! It's a little ${res.hint}. Try again.`;
      showGuide();
      return;
    }
    if (res.ok && lesson.round) parrotFollows(at);
    renderLesson();
    if (res.ok && res.done) lightWave(keyEls);
  }

  function rhythmHit(drum) {
    const res = L.rhythmPress(lesson, drum);
    if (!res.ok && !res.done) {
      const want = L.drumById(L.lessonTarget(lesson).drum);
      $("lesson-status").textContent = `Almost! That was ${strokeName(L.drumById(res.played))}` + (L.lessonGlows(lesson) ? `; the glowing pad is ${strokeName(want)}. Try again.` : ". Try another one.");
      showGuide();
      return;
    }
    renderLesson();
    if (res.ok && res.done) lightWave(L.drumsOf(L.kitOf(lesson.rhythm)).map((d) => $("pad-" + d.id)));
  }

  /** The bow at the end of a piece: a light runs along the keys or pads, there and back. */
  function lightWave(nodes) {
    if (root.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const seen = nodes.filter((n) => n && n.offsetParent);
    const path = seen.concat(seen.slice(0, -1).reverse());
    path.forEach((n, i) => light(n, "loop-lit", 0.25 + i * 0.05, 0.12));
  }

  /** What to say at the end, in two short lines on a small phone. By heart, the glow's help is counted kindly, never scolded. */
  function applause(what) {
    if (lesson.round && !lesson.byHeart) return "👏 You held your tune! Shh, the parrot has one more line.";
    if (!lesson.byHeart) return `👏 You played all ${lesson.notes.length} ${what}! Now try it 🙈 by heart.`;
    if (!lesson.mistakes) return "🌟 By heart, and not one slip! Play it for somebody.";
    if (!lesson.helped) return "🌟 You played it all by heart! Play it for somebody.";
    return `🌟 By heart! The glow helped ${lesson.helped === 1 ? "once" : lesson.helped + " times"}. Again?`;
  }

  /** The key the lesson wants next, in the current octave, or null. */
  function guideIndex() {
    if (lesson && (lesson.kind === "tune" || lesson.kind === "name" || lesson.kind === "mix" || EARS[lesson.kind])) return null;
    const target = L.lessonTarget(lesson);
    if (!target || lesson.kind === "rhythm" || !L.lessonGlows(lesson)) return null;
    if (lesson.kind === "parrot") return target.midi - L.BASE_MIDI; // the same key in every octave
    const index = target.midi - L.BASE_MIDI - 12 * state.octave;
    return index >= 0 && index < keyEls.length ? index : null;
  }

  function showGuide() {
    const g = guideIndex();
    const toPlay = lesson && EARS[lesson.kind] && !lesson.ear && !lesson.waits;
    const wanted = !toPlay ? [g] : lesson.notes.filter((_, i) => (lesson.kind === "climb" ? i === lesson.index : !lesson.pressed.includes(i))).map((n) => n.midi - L.BASE_MIDI);
    keyEls.forEach((k, i) => k.classList.toggle("guide", wanted.includes(i)));
    const raga = lesson && lesson.kind === "tune" ? lesson.raga : null;
    keyEls.forEach((k, i) => {
      k.classList.toggle("fits", Boolean(raga) && L.inRaga(raga, L.BASE_MIDI + i));
      k.classList.toggle("rests", Boolean(raga) && !L.inRaga(raga, L.BASE_MIDI + i));
    });
    const t = lesson && lesson.kind === "rhythm" && L.lessonGlows(lesson) ? L.lessonTarget(lesson) : null;
    for (const d of L.DRUMS) {
      const p = $("pad-" + d.id);
      if (p) p.classList.toggle("guide", Boolean(t) && t.drum === d.id); // pads may not be built yet
    }
  }

  function renderLesson() {
    if (!lesson) return;
    if (lesson.kind === "rhythm") renderRhythm();
    else if (lesson.kind === "parrot") renderParrot();
    else if (lesson.kind === "tune") renderTune();
    else if (lesson.kind === "name") renderName();
    else if (lesson.kind === "mix") renderMix();
    else if (lesson.kind === "mood") renderMood();
    else if (lesson.kind === "climb") renderClimb();
    else if (lesson.kind === "guess") renderGuess();
    else if (lesson.kind === "who") renderWho();
    else renderSong();
    const offer = lesson.done && !lesson.byHeart && lesson.kind !== "parrot" && !EARS[lesson.kind]; // takes the place of Listen, so nothing moves
    $("lesson-heart").hidden = !offer;
    $("lesson-listen").hidden = offer;
    renderPace();
    followStrip();
  }

  /** By heart, the notes still to come are question marks (their dashes still say which are long). */
  const lessonHides = (i) => lesson.byHeart && i > 0 && i >= lesson.index && !(i === lesson.index && L.lessonGlows(lesson));

  function renderSong() {
    lesson.notes.forEach((n, i) => {
      const chip = lessonNotes[i];
      chip.textContent = (lessonHides(i) ? "?" : L.nameOf(n.midi, state.naming)) + (n.beats > 1 ? " " + "–".repeat(n.beats - 1) : "");
      chip.classList.toggle("done", i < lesson.index);
      chip.classList.toggle("now", i === lesson.index && !lesson.done);
    });
    const target = L.lessonTarget(lesson);
    if (lesson.done) {
      $("lesson-status").textContent = applause("notes");
      $("lesson-from").replaceChildren(otherVoiceButton(), ...(lesson.piece.round ? [roundButton()] : []));
    } else if (lessonHides(lesson.index)) {
      $("lesson-status").textContent = `Note ${lesson.index + 1} of ${lesson.notes.length}: what comes next?`;
    } else {
      const i = guideIndex();
      const key = i == null ? "" : ` (computer key ${L.codeLabel(L.PIANO_CODES[i])})`;
      $("lesson-status").replaceChildren(`Note ${lesson.index + 1} of ${lesson.notes.length}: ${L.nameOf(target.midi, state.naming)}`, onComputer(key));
    }
    showGuide();
  }

  /** The notes are question marks until they are played: this is a game for the ear. */
  function renderParrot() {
    const { notes, index, done, listening } = lesson;
    const glows = L.lessonGlows(lesson);
    notes.forEach((n, i) => {
      const chip = lessonNotes[i];
      chip.textContent = done || i < index || (i === index && glows) ? L.nameOf(n.midi, state.naming) : "?";
      chip.classList.toggle("done", i < index && !done);
      chip.classList.toggle("now", i === index && !listening);
    });
    $("lesson-status").textContent = done ? `🌟 ${notes.length} notes! You've got the ear of a parrot. ↺ for a new tune.`
      : listening ? "🦜 Shh… listen!"
      : `Your turn! Note ${index + 1} of ${notes.length}${glows ? ": follow the glow" : ""}.`;
    showGuide();
  }

  function renderTune() {
    const { notes, raga } = lesson;
    notes.forEach((n, i) => (lessonNotes[i].textContent = L.nameOf(n.midi, state.naming)));
    const n = notes.length;
    $("lesson-status").textContent = !n ? `${raga.name}: ${raga.about}. Play the keys with a dot, in any order!`
      : n < 4 ? "Lovely! Keep going, there's no wrong order."
      : n < L.TUNE.most ? `Your tune has ${n} notes. ♪ Listen plays it back.`
      : `A long one! I keep your last ${n} notes. ♪ Listen plays them.`;
    showGuide();
  }

  const strokeText = (n, i) => (lessonHides(i) ? "?" : n.word || strokeName(L.drumById(n.drum))) + (n.steps > 1 ? " " + "–".repeat(n.steps - 1) : "");
  function renderRhythm() {
    lesson.notes.forEach((n, i) => {
      const chip = lessonNotes[i];
      chip.textContent = strokeText(n, i);
      chip.classList.toggle("done", i < lesson.index);
      chip.classList.toggle("now", i === lesson.index && !lesson.done);
    });
    const target = L.lessonTarget(lesson);
    if (lesson.done) {
      $("lesson-status").textContent = applause("strokes");
    } else {
      const d = L.drumById(target.drum);
      const away = state.kit === d.kit ? "" : ` Switch the drums to ${L.KITS.find((k) => k.id === d.kit).name} to play along.`;
      const what = lessonHides(lesson.index) ? ["what comes next?"] : [`${strokeName(d)} (${d.hint || d.name}`, onComputer(`, computer key ${L.codeLabel(d.code)}`), ")."];
      $("lesson-status").replaceChildren(target.word && !lessonHides(lesson.index) ? `Say “${target.word}”! ` : "", `Stroke ${lesson.index + 1} of ${lesson.notes.length}: `, ...what, away);
    }
    showGuide();
  }

  /** Play the song or rhythm once so you can hear how it goes; keys or pads light up as it plays. */
  function listen(after) {
    const e = sound();
    if (!e || !lesson) return;
    stopListening();
    const start = e.now() + 0.15;
    const up = lesson.kind === "parrot" ? 12 * state.octave : 0; // the parrot sings where your keys are
    if (lesson.kind === "mix" && !lesson.notes.length) {
      $("lesson-status").textContent = "Tap a few words first. Then I'll play them!";
      return;
    }
    if (lesson.kind === "rhythm" || lesson.kind === "mix") return listenRhythm(e, start);
    if (EARS[lesson.kind]) return lesson.waits && !lesson.done ? undefined : playEar();
    if (lesson.kind === "name" && !lesson.notes.length) {
      $("lesson-status").textContent = "Tap a few letters first. Then I'll play them!";
      return;
    }
    if (lesson.kind === "tune" && !lesson.notes.length) {
      $("lesson-status").textContent = "Play a few keys with a dot first. Then I'll play them back!";
      return;
    }
    const timeline = lesson.kind === "tune" ? L.tuneTimeline(lesson.notes) : (lesson.round ? L.roundTimeline : L.songTimeline)(lesson.notes, lesson.song.bpm * pace().times);
    for (const n of timeline) {
      // Hand each note to the engine just before it's due, so Stop can cancel the rest.
      listenTimers.push(root.setTimeout(() => {
        if (n.parrot) return parrotSings(e, n, start + n.at);
        e.playNote(n.midi + up, state.voice, start + n.at, n.dur);
        light(keyFor(n.midi + up), "loop-lit", start + n.at - e.now(), n.dur);
      }, Math.max(0, n.at * 1000 - 100)));
    }
    $("lesson-listen").setAttribute("aria-pressed", "true");
    const total = timeline.reduce((m, n) => Math.max(m, n.at + n.dur), 0);
    listenTimers.push(root.setTimeout(() => {
      stopListening();
      nextPace();
      if (after) after();
    }, total * 1000 + 300));
  }

  function listenRhythm(e, start, notes = lesson.notes) {
    const timeline = L.rhythmTimeline(notes, lesson.rhythm.bpm * pace().times, lesson.rhythm.perBeat);
    for (const n of timeline) {
      listenTimers.push(root.setTimeout(() => {
        e.drum(n.drum, start + n.at);
        light($("pad-" + n.drum), "loop-lit", start + n.at - e.now(), Math.min(0.2, n.dur));
      }, Math.max(0, n.at * 1000 - 100)));
    }
    $("lesson-listen").setAttribute("aria-pressed", "true");
    const total = timeline.reduce((m, n) => Math.max(m, n.at + n.dur), 0);
    listenTimers.push(root.setTimeout(() => {
      stopListening();
      nextPace();
    }, total * 1000 + 300));
  }

  /** Heard to the end, a song or rhythm can be heard slower, then faster, then as before: the same button, and it says which. */
  const pace = () => L.PACES[(lesson && lesson.speed) || 0];

  function nextPace() {
    if (!lesson || (lesson.kind !== "song" && lesson.kind !== "rhythm")) return;
    lesson.speed = ((lesson.speed || 0) + 1) % L.PACES.length; // `lesson.pace` is the child's own, in a round
    renderPace();
  }

  function renderPace() {
    const b = $("lesson-listen");
    const { emoji, name } = pace();
    const picture = doc.createElement("span");
    picture.setAttribute("aria-hidden", "true");
    picture.textContent = emoji;
    b.replaceChildren(picture, ` ${name}`);
    if (pace().times === 1) b.removeAttribute("aria-label");
    else b.setAttribute("aria-label", `Listen: ${name}`);
  }

  function stopListening() {
    for (const t of listenTimers) root.clearTimeout(t);
    listenTimers = [];
    $("lesson-listen").setAttribute("aria-pressed", "false");
  }

  /* ---------- Beat maker (advanced): tempo, loop length, metronome, step grid ---------- */

  const gridCols = [];

  function buildGroove() {
    const tempo = makeSlider({
      kind: "fader",
      label: "Tempo",
      value: loop.cfg.bpm,
      min: L.TEMPO_MIN,
      max: L.TEMPO_MAX,
      step: 2,
      describe: (v) => `${v} beats a minute`,
      locked: () => {
        if (!L.isRunning(loop)) return false;
        $("groove-status").textContent = "Stop the loop to change the tempo.";
        return true;
      },
      onChange: (v) => {
        L.setTempo(loop, v);
        $("tempo-value").textContent = String(v);
        for (const node of doc.querySelectorAll(".bpm-now")) node.textContent = String(v);
        if (engine) engine.setTempo(v);
        if (wiped) updateLoopUi(); // the old loop doesn't fit the new speed
      },
    });
    tempo.id = "tempo";
    $("tempo-box").append(tempo);

    const bars = $("bars");
    for (const n of L.BAR_CHOICES) {
      const b = button("seg-btn", `${n} bar${n > 1 ? "s" : ""}`, "bars-" + n);
      b.addEventListener("click", () => {
        if (L.isRunning(loop)) {
          $("groove-status").textContent = "Stop the loop to change its length.";
          return;
        }
        if (L.setBars(loop, n)) {
          buildBeatDots();
          renderGrid();
          updateLoopUi();
        }
        renderBars();
      });
      bars.append(b);
    }
    renderBars();

    $("metronome").addEventListener("click", () => {
      state.metronome = !state.metronome;
      $("metronome").setAttribute("aria-pressed", String(state.metronome));
    });

    const turn = {}; // which beat comes next, for each kit
    $("give-beat").addEventListener("click", () => {
      const beats = L.BEATS.filter((b) => b.kit === state.kit);
      const beat = beats[(turn[state.kit] || 0) % beats.length];
      if (!L.layBeat(loop, beat)) {
        $("groove-status").textContent = "The loop is full. Clear it first, then ask again.";
        return;
      }
      turn[state.kit] = (turn[state.kit] || 0) + 1;
      renderGrid();
      play();
      updateLoopUi();
      $("groove-status").textContent = `${beat.name}! Now change a square or two, and it's yours.`;
    });

    const grid = $("grid");
    for (let s = 0; s < L.STEPS_PER_BAR; s++) gridCols.push([]);
    for (const d of L.DRUMS) {
      const row = el("div", "grid-row");
      row.dataset.kit = d.kit;
      row.setAttribute("role", "group");
      row.setAttribute("aria-label", d.name + " steps");
      row.append(el("span", "grid-name", d.name));
      for (let s = 0; s < L.STEPS_PER_BAR; s++) {
        const cell = button("cell" + (s % 4 === 0 ? " beat-start" : ""), null, `step-${d.id}-${s}`);
        cell.setAttribute("aria-pressed", "false");
        cell.setAttribute("aria-label", `${d.name}, step ${s + 1}`);
        cell.addEventListener("click", () => {
          const on = L.toggleStep(loop, d.id, s);
          if (on) {
            const e = sound();
            if (e) e.drum(d.id, e.now());
          }
          renderGrid();
          updateLoopUi();
        });
        row.append(cell);
        gridCols[s].push(cell);
      }
      grid.append(row);
    }
  }

  function renderBars() {
    for (const n of L.BAR_CHOICES) $("bars-" + n).setAttribute("aria-pressed", String(n === loop.cfg.bars));
  }

  function renderGrid() {
    for (const d of L.DRUMS) {
      for (let s = 0; s < L.STEPS_PER_BAR; s++) $(`step-${d.id}-${s}`).setAttribute("aria-pressed", String(L.stepIsOn(loop, d.id, s)));
    }
  }

  /* ---------- Loop recorder ---------- */

  let timer = null;
  let scheduledTo = 0;
  let pending = []; // timeouts that light up keys and pads in time with the loop
  let beatDots = [];

  function setStatus(text) {
    $("loop-status").textContent = text;
  }

  function buildBeatDots() {
    const dots = $("loop-beats");
    dots.replaceChildren();
    beatDots = [];
    for (let i = 0; i < L.loopBeats(loop.cfg); i++) {
      const d = el("span", "beat" + (i % loop.cfg.beatsPerBar === 0 ? " bar" : ""));
      dots.append(d);
      beatDots.push(d);
    }
  }

  function startTransport(e) {
    if (L.isRunning(loop)) return;
    for (const ev of loop.events) ev.bornPass = -1; // a fresh start: every recorded sound plays from pass 0
    hushHello();
    loop.startedAt = e.now() + 0.05;
    scheduledTo = loop.startedAt;
    $("groove-status").textContent = "";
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
    if (state.recording || state.metronome) for (const b of L.beatsBetween(loop, scheduledTo, to)) e.click(b.accent, b.when);
    scheduledTo = to;
    const t = Math.max(now, loop.startedAt);
    const beat = L.beatAt(loop, t);
    beatDots.forEach((d, i) => d.classList.toggle("on", now >= loop.startedAt && i === beat));
    const step = L.stepAt(loop, t);
    gridCols.forEach((cells, i) => cells.forEach((c) => c.classList.toggle("now", now >= loop.startedAt && i === step)));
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
    for (const cells of gridCols) for (const c of cells) c.classList.remove("now");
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

  // Clear sits between Stop and Save, and one wrong tap took a whole recording: so it turns into Undo until something new
  // is played (or the loop's length or speed changes). Only in memory, like the loop itself.
  let wiped = null;
  const canUndo = () => Boolean(wiped) && !loop.events.length && !L.isRunning(loop) && wiped.len === loop.len;

  function clear() {
    stopTransport();
    wiped = loop.events.length ? { events: loop.events.slice(), len: loop.len } : null;
    loop.events.length = 0;
    renderGrid();
    updateLoopUi();
  }

  function clearOrUndo(e) {
    if (e.detail > 1) return; // the second half of a double tap isn't an Undo
    if (!canUndo()) return clear();
    loop.events.push(...wiped.events);
    wiped = null;
    renderGrid();
    updateLoopUi();
    setStatus(`It's back! ${loop.events.length === 1 ? "1 sound" : `${loop.events.length} sounds`} ready to play.`);
  }

  function oops() {
    if (!L.takeBack(loop)) return;
    const n = loop.events.length;
    if (!n && !state.recording) stopTransport(); // nothing left to go round
    updateLoopUi();
    if (!L.lastPlayed(loop)) $("loop-record").focus(); // the button has just gone from under the finger
    if (n) setStatus(`Took back the last sound. ${n} left.`);
    else setStatus(state.recording ? "Took it back. Still recording: play something!" : "Took it back. The loop is empty again.");
  }

  function updateLoopUi() {
    const n = loop.events.length;
    const running = L.isRunning(loop);
    $("loop-record").setAttribute("aria-pressed", String(state.recording));
    $("loop-record").classList.toggle("live", state.recording);
    $("loop-play").disabled = running || n === 0;
    $("loop-stop").disabled = !running;
    if (n) wiped = null;
    const undo = canUndo();
    $("loop-clear").disabled = n === 0 && !running && !undo;
    $("loop-clear").replaceChildren(el("span", "", undo ? "↶" : "✕"), undo ? " Undo" : " Clear");
    $("loop-clear").firstChild.setAttribute("aria-hidden", "true");
    $("loop-save").disabled = n === 0 || saving;
    $("loop-oops").hidden = !L.lastPlayed(loop);
    $("loop-tidy").setAttribute("aria-pressed", String(state.tidy));
    const sounds = n === 1 ? "1 sound" : `${n} sounds`;
    if (n >= loop.cfg.maxEvents) setStatus(`Loop is full (${sounds})! Clear it to start fresh.`);
    else if (state.recording) setStatus(n ? `Recording… ${sounds} so far. Tap Record again to stop.` : "Recording! Play along with the clicks.");
    else if (running) setStatus(`Looping ${sounds}. Jam along, or tap Record to add more.`);
    else if (n) setStatus(`Stopped. ${sounds} ready to play.`);
    else setStatus(undo ? "All gone! Was that a mistake? Tap Undo." : "Empty loop. Tap Record, then play something!");
  }

  /* ---------- Save my song ---------- */

  const SAVE_NAME = "amuse-loop.wav";
  let saving = false;

  /**
   * Render the loop (twice round, plus a tail for echoes) with the current knobs, faders and tempo,
   * then let the browser download it as a WAV file. Made on this device; nothing is sent anywhere.
   */
  async function saveSong() {
    const plan = L.exportPlan(loop);
    if (!plan || saving) return;
    saving = true;
    updateLoopUi();
    setStatus("Making your song file…");
    let message;
    try {
      const samples = await root.AmuseSound.renderLoop(plan, { knobs: state.knobs, faders: state.faders, bpm: loop.cfg.bpm });
      const ok = samples && root.AmuseSave.saveFile(L.encodeWav(samples, L.EXPORT.sampleRate), SAVE_NAME);
      message = ok
        ? `Saved ${SAVE_NAME} (${Math.round(plan.seconds)} seconds) to your downloads. It never left this device.`
        : "Sorry, this browser can't save sound files.";
    } catch (err) {
      message = "Oops, the file didn't work this time. Try Save again?";
    }
    saving = false;
    updateLoopUi();
    setStatus(message);
  }

  function buildLooper() {
    buildBeatDots();
    $("loop-record").addEventListener("click", toggleRecord);
    $("loop-play").addEventListener("click", play);
    $("loop-stop").addEventListener("click", stop);
    $("loop-clear").addEventListener("click", clearOrUndo);
    $("loop-save").addEventListener("click", saveSong);
    $("loop-oops").addEventListener("click", oops);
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
    const d = L.drumForCode(e.code, state.kit);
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
    buildInstruments();
    buildKeyboard();
    buildDrums();
    buildKnobs();
    buildSongs();
    buildGroove();
    buildLooper();
    setOctave(0);
    setVoice("piano");
    setKit("drums");
    setNaming("letters");
    setLayout("standard");
    for (const name of ["standard", "advanced"]) $("layout-" + name).addEventListener("click", () => setLayout(name));
    // Jump to what Advanced added. Scrolling only: no #anchors, so the address never changes.
    $("jump-learn").addEventListener("click", () => jumpTo($("learn-title")));
    $("jump-drums").addEventListener("click", () => jumpTo($("drums-title")));
    $("jump-knobs").addEventListener("click", () => jumpTo($("knobs-title")));
    $("jump-groove").addEventListener("click", () => jumpTo($("groove-title")));
    for (const name of L.NAMINGS) $("names-" + name).addEventListener("click", () => setNaming(name));
    $("octave-down").addEventListener("click", () => setOctave(state.octave - 1));
    $("octave-up").addEventListener("click", () => setOctave(state.octave + 1));
    doc.addEventListener("keydown", onKeyDown);
    doc.addEventListener("keyup", onKeyUp);
    root.addEventListener("blur", releaseAll);
    doc.addEventListener("visibilitychange", () => {
      if (!doc.hidden) return;
      releaseAll();
      hushHello();
      hushTambura();
    });
    doc.body.classList.add("ready");
  }

  init();

  // For the browser tests only.
  root.AmuseMusic = {
    state,
    loop,
    get engine() { return engine; },
    get lesson() { return lesson; },
    held: () => held.size,
    reset() {
      clear();
      wiped = null;
      updateLoopUi();
      releaseAll();
      hushHello();
      stopLesson();
      L.setBars(loop, L.LOOP.bars);
      $("tempo").setValue(L.LOOP.bpm);
      buildBeatDots();
      renderBars();
      setOctave(0);
      setVoice("piano");
      setKit("drums");
      setNaming("letters");
      setLayout("standard");
      state.tidy = true;
      state.metronome = false;
      $("metronome").setAttribute("aria-pressed", "false");
      updateLoopUi();
    },
  };
})(this);
