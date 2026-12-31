// In-browser tests for the instrument. Run by tests/test_browser.py in headless Chrome (timers are
// fast-forwarded), or open tests/browser/index.html in any browser to watch.
(function () {
  "use strict";
  const L = window.AmuseLogic;
  const app = window.AmuseMusic;
  const fake = window.__fakeEngine;

  const tests = [];
  const test = (name, fn) => tests.push({ name, fn });
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

  // Chrome runs these tests on a fast clock that jumps ahead whenever the page looks idle, and it looks idle while
  // the browser works in the background (rendering sound, reading a file). So time ran out before the work was done,
  // more often on a slow machine. Passing a message back and forth keeps the page busy, which holds the clock still.
  function holdClock(work) {
    const { port1, port2 } = new MessageChannel();
    port1.onmessage = () => port2.postMessage(0);
    port2.postMessage(0);
    const stop = () => port1.close();
    work.then(stop, stop);
    return work;
  }
  const startRendering = OfflineAudioContext.prototype.startRendering;
  OfflineAudioContext.prototype.startRendering = function () {
    return holdClock(startRendering.apply(this, arguments));
  };

  function assert(cond, msg) {
    if (!cond) throw new Error(msg || "assertion failed");
  }
  function eq(a, b, msg) {
    if (a instanceof Node || b instanceof Node) { // as text, every element is "{}"
      if (a !== b) throw new Error(`${msg || "not the same element"}: got ${a && a.outerHTML || a}, want ${b && b.outerHTML || b}`);
      return;
    }
    const [x, y] = [JSON.stringify(a), JSON.stringify(b)];
    if (x !== y) throw new Error(`${msg || "not equal"}: got ${x}, want ${y}`);
  }
  function near(a, b, eps, msg) {
    if (!(Math.abs(a - b) <= eps)) throw new Error(`${msg || "not near"}: got ${a}, want ${b} ± ${eps}`);
  }

  const $ = (s, root = document) => root.querySelector(s);
  const $$ = (s, root = document) => [...root.querySelectorAll(s)];
  const keys = () => $$("#keyboard .key");

  // Engine calls since a mark.
  let mark = 0;
  const since = () => fake.calls.slice(mark);
  const callsOf = (fn) => since().filter((c) => c.fn === fn);
  function fresh() {
    app.reset();
    mark = fake.calls.length;
  }

  function center(node) {
    node.scrollIntoView({ block: "center" });
    const r = node.getBoundingClientRect();
    // Low on the key, so a white key isn't covered by a black one.
    return { x: r.left + r.width / 2, y: r.top + r.height * (node.classList.contains("white") ? 0.85 : 0.5) };
  }
  function pointer(type, target, at, id = 1) {
    const ev = new PointerEvent(type, {
      bubbles: true, cancelable: true, composed: true, clientX: at.x, clientY: at.y,
      pointerId: id, pointerType: "touch", isPrimary: id === 1, button: type === "pointermove" ? -1 : 0,
    });
    target.dispatchEvent(ev);
    return ev;
  }
  function key(type, code, extra = {}) {
    const ev = new KeyboardEvent(type, Object.assign({ code, bubbles: true, cancelable: true }, extra));
    (extra.target || document).dispatchEvent(ev);
    return ev;
  }
  const kb = () => $("#keyboard");

  /* ---------- Building the instrument ---------- */

  const visible = (sel) => $$(sel).filter((n) => n.offsetParent !== null);

  test("builds 17 keys, 2 kits of pads with faders, 8 knobs and 8 beat dots; standard shows 4 of each", () => {
    eq(keys().length, 17);
    eq($$("#keyboard .key.black").length, 7);
    eq($$("#drums .pad").length, 8);
    eq($$("#drums .fader").length, 8);
    eq(visible("#drums .pad").length, 4);
    eq($$("#knobs .knob").length, 8);
    eq(visible("#knobs .knob").length, 4);
    eq($$("#loop-beats .beat").length, 8);
    eq($$("#loop-beats .beat.bar").length, 2);
  });

  test("keys show their note and computer key, and say both to screen readers", () => {
    const k = keys();
    eq($(".key-note", k[0]).textContent, "C");
    eq($(".key-code", k[0]).textContent, "A");
    eq($(".key-code", k[1]).textContent, "W");
    eq($(".key-note", k[1]), null, "black keys show only the computer key");
    eq(k[16].getAttribute("aria-label"), "E, computer key ;");
    eq(k[3].getAttribute("aria-label"), "D♯ (black key), computer key E");
  });

  test("black keys sit on top of the white keys between them", () => {
    const k = keys();
    const c = k[0].getBoundingClientRect();
    const cs = k[1].getBoundingClientRect();
    const d = k[2].getBoundingClientRect();
    assert(cs.left > c.left && cs.right < d.right, "C♯ between C and D");
    near(cs.left + cs.width / 2, c.right, 3, "centred on the line");
    assert(cs.height < c.height, "shorter than white keys");
  });

  test("nothing makes a sound (or an AudioContext) before the first tap", () => {
    eq(app.engine, null);
  });

  /* ---------- Touch and mouse ---------- */

  test("tap a key: note on when the finger lands, off when it lifts", () => {
    fresh();
    const k = keys()[4]; // E
    pointer("pointerdown", kb(), center(k));
    eq(app.engine, fake, "first tap starts the sound engine");
    eq(callsOf("noteOn"), [{ fn: "noteOn", midi: 64, voice: "piano" }]);
    assert(k.classList.contains("down"), "key looks pressed");
    eq($("#now-playing").textContent.split(" ")[0], "E");
    pointer("pointerup", kb(), center(k));
    eq(callsOf("noteOff").length, 1);
    assert(!k.classList.contains("down"));
    eq(app.held(), 0);
  });

  test("first tap sends every knob and fader setting to the engine", () => {
    const first = fake.calls.slice(0, 20).map((c) => c.fn + ":" + c.id);
    assert(fake.calls.slice(0, 20).some((c) => c.fn === "setTempo" && c.bpm === 96), "tempo too");
    for (const kn of L.KNOBS) assert(first.includes("setKnob:" + kn.id), kn.id);
    for (const d of L.DRUMS) assert(first.includes("setDrumVolume:" + d.id), d.id);
  });

  test("two fingers play two notes at once (a chord)", () => {
    fresh();
    pointer("pointerdown", kb(), center(keys()[0]), 1);
    pointer("pointerdown", kb(), center(keys()[4]), 2);
    pointer("pointerdown", kb(), center(keys()[7]), 3);
    eq(callsOf("noteOn").map((c) => c.midi), [60, 64, 67]);
    eq(app.held(), 3);
    pointer("pointerup", kb(), center(keys()[4]), 2);
    eq(callsOf("noteOff").length, 1);
    eq(app.held(), 2);
    pointer("pointercancel", kb(), center(keys()[0]), 1);
    pointer("pointerup", kb(), center(keys()[7]), 3);
    eq(app.held(), 0);
    eq($$("#keyboard .key.down").length, 0);
  });

  test("sliding a finger along the keys plays each one (glissando)", () => {
    fresh();
    pointer("pointerdown", kb(), center(keys()[0]));
    pointer("pointermove", kb(), center(keys()[0])); // same key: nothing new
    pointer("pointermove", kb(), center(keys()[2]));
    pointer("pointermove", kb(), center(keys()[4]));
    eq(callsOf("noteOn").map((c) => c.midi), [60, 62, 64]);
    eq(callsOf("noteOff").length, 2);
    eq($$("#keyboard .key.down").length, 1);
    pointer("pointerup", kb(), center(keys()[4]));
    eq(app.held(), 0);
  });

  test("sliding off the keyboard lets go of the note", () => {
    fresh();
    pointer("pointerdown", kb(), center(keys()[2]));
    const r = kb().getBoundingClientRect();
    pointer("pointermove", kb(), { x: r.left + 10, y: r.bottom + 40 });
    eq(callsOf("noteOff").length, 1);
    eq(app.held(), 0);
    pointer("pointerup", kb(), { x: r.left + 10, y: r.bottom + 40 });
  });

  test("a finger that wanders off the keys and comes back plays on; a lifted one doesn't", () => {
    fresh();
    const r = kb().getBoundingClientRect();
    const below = { x: r.left + 10, y: r.bottom + 40 };
    pointer("pointerdown", kb(), center(keys()[0]));
    pointer("pointermove", kb(), below);
    pointer("pointermove", kb(), below);
    eq(app.held(), 0);
    pointer("pointermove", kb(), center(keys()[4]));
    pointer("pointermove", kb(), center(keys()[5]));
    eq(callsOf("noteOn").map((c) => c.midi), [60, 64, 65]);
    pointer("pointermove", kb(), below);
    pointer("pointerup", kb(), below);
    pointer("pointermove", kb(), center(keys()[7])); // lifted (or a mouse just passing by)
    eq(callsOf("noteOn").length, 3);
    eq(app.held(), 0);
    pointer("pointerdown", kb(), center(keys()[0]));
    $("#octave-up").click(); // lets go of everything
    pointer("pointermove", kb(), center(keys()[2]));
    eq([callsOf("noteOn").length, app.held()], [4, 0]);
    pointer("pointerup", kb(), center(keys()[2]));
    $("#octave-down").click();
  });

  test("the keyboard and pads don't scroll or zoom the page while playing", () => {
    eq(getComputedStyle(kb()).touchAction, "none");
    eq(getComputedStyle($("#pad-kick")).touchAction, "none");
    assert(pointer("pointerdown", kb(), center(keys()[0])).defaultPrevented, "pointerdown prevented");
    pointer("pointerup", kb(), center(keys()[0]));
  });

  test("Enter or Space on a focused key (a click with no pointer) plays a short note", async () => {
    fresh();
    keys()[9].click();
    eq(callsOf("noteOn").map((c) => c.midi), [69]);
    await sleep(400);
    eq(callsOf("noteOff").length, 1);
    eq(app.held(), 0);
  });

  /* ---------- Computer keyboard ---------- */

  test("A plays middle C; holding it doesn't repeat; letting go stops it", () => {
    fresh();
    const down = key("keydown", "KeyA");
    assert(down.defaultPrevented, "piano keys don't type or scroll");
    key("keydown", "KeyA", { repeat: true });
    key("keydown", "KeyA", { repeat: true });
    eq(callsOf("noteOn").map((c) => c.midi), [60]);
    key("keyup", "KeyA");
    eq(callsOf("noteOff").length, 1);
  });

  test("the whole home row and the row above play a chromatic scale", () => {
    fresh();
    for (const code of L.PIANO_CODES) {
      key("keydown", code);
      key("keyup", code);
    }
    eq(callsOf("noteOn").map((c) => c.midi), Array.from({ length: 17 }, (_, i) => 60 + i));
    eq(app.held(), 0);
  });

  test("shortcuts with Ctrl, Cmd or Alt and other keys are left alone", () => {
    fresh();
    for (const extra of [{ ctrlKey: true }, { metaKey: true }, { altKey: true }]) {
      assert(!key("keydown", "KeyA", extra).defaultPrevented, JSON.stringify(extra));
    }
    assert(!key("keydown", "KeyQ").defaultPrevented);
    assert(!key("keydown", "Tab").defaultPrevented, "Tab still moves focus");
    eq(callsOf("noteOn").length, 0);
  });

  test("Z and X change octave, stop at the ends, and the buttons agree", () => {
    fresh();
    key("keydown", "KeyX");
    eq($("#octave-label").textContent, "high");
    key("keydown", "KeyA");
    key("keyup", "KeyA");
    eq(callsOf("noteOn")[0].midi, 72);
    key("keydown", "KeyX");
    eq(app.state.octave, L.OCTAVE_MAX);
    assert($("#octave-up").disabled, "+ disabled at the top");
    for (let i = 0; i < 6; i++) $("#octave-down").click();
    eq(app.state.octave, L.OCTAVE_MIN);
    eq($("#octave-label").textContent, "deep");
    assert($("#octave-down").disabled && !$("#octave-up").disabled);
    eq(keys()[0].getAttribute("aria-label"), "C, computer key A");
  });

  test("changing octave while holding a key lets go of it cleanly", () => {
    fresh();
    key("keydown", "KeyD");
    key("keydown", "KeyX");
    eq(callsOf("noteOff").length, 1);
    eq(app.held(), 0);
    key("keyup", "KeyD"); // nothing left to release
    eq(callsOf("noteOff").length, 1);
  });

  test("piano/synth switch changes the voice and shows which is on", () => {
    fresh();
    $("#voice-synth").click();
    eq($("#voice-synth").getAttribute("aria-pressed"), "true");
    eq($("#voice-piano").getAttribute("aria-pressed"), "false");
    key("keydown", "KeyF");
    key("keyup", "KeyF");
    eq(callsOf("noteOn")[0], { fn: "noteOn", midi: 65, voice: "synth" });
    $("#voice-piano").click();
    eq(app.state.voice, "piano");
  });

  test("switching away from the page lets go of every held note", () => {
    fresh();
    key("keydown", "KeyA");
    pointer("pointerdown", kb(), center(keys()[7]), 5);
    eq(app.held(), 2);
    window.dispatchEvent(new Event("blur"));
    eq(app.held(), 0);
    eq(callsOf("noteOff").length, 2);
  });

  /* ---------- Drums ---------- */

  test("drum pads play on tap, on Enter, and on keys 1 to 4", () => {
    fresh();
    pointer("pointerdown", $("#pad-kick"), center($("#pad-kick")));
    $("#pad-snare").click(); // keyboard activation
    key("keydown", "Digit3");
    key("keydown", "Digit4");
    eq(callsOf("drum").map((c) => c.id), ["kick", "snare", "hat", "clap"]);
    assert($("#pad-clap").classList.contains("hit"), "pad flashes");
  });

  /* ---------- Sliders ---------- */

  test("faders are sliders: arrows, Page keys, Home and End, with spoken values", () => {
    fresh();
    const f = $("#fader-snare");
    eq(f.getAttribute("role"), "slider");
    eq(f.getAttribute("aria-label"), "Snare volume");
    eq(f.tabIndex, 0);
    eq(f.getAttribute("aria-valuenow"), "80");
    key("keydown", "", { key: "ArrowRight", target: f });
    eq(f.getAttribute("aria-valuenow"), "85");
    key("keydown", "", { key: "PageDown", target: f });
    eq(f.getAttribute("aria-valuenow"), "65");
    key("keydown", "", { key: "Home", target: f });
    eq(f.getAttribute("aria-valuetext"), "silent");
    key("keydown", "", { key: "ArrowDown", target: f });
    eq(f.getAttribute("aria-valuenow"), "0", "can't go below 0");
    key("keydown", "", { key: "End", target: f });
    eq(f.getAttribute("aria-valuenow"), "100");
    eq(callsOf("setDrumVolume").map((c) => c.value), [85, 65, 0, 100]);
    eq(app.state.faders.snare, 100);
  });

  test("dragging a fader follows the finger", () => {
    fresh();
    const f = $("#fader-hat");
    f.scrollIntoView({ block: "center" });
    const r = f.getBoundingClientRect();
    const y = r.top + r.height / 2;
    pointer("pointerdown", f, { x: r.left + r.width * 0.25, y });
    eq(f.getAttribute("aria-valuenow"), "25");
    pointer("pointermove", f, { x: r.left - 50, y });
    eq(f.getAttribute("aria-valuenow"), "0");
    pointer("pointermove", f, { x: r.right + 50, y });
    pointer("pointerup", f, { x: r.right + 50, y });
    eq(f.getAttribute("aria-valuenow"), "100");
    pointer("pointermove", f, { x: r.left, y });
    eq(f.getAttribute("aria-valuenow"), "100", "stops following after the finger lifts");
  });

  test("knobs: arrow keys turn them, the word changes, and the engine hears it", () => {
    fresh();
    const k = $("#knob-brightness");
    eq(k.getAttribute("aria-valuenow"), "70");
    eq(k.getAttribute("aria-valuetext"), "70 of 100, sparkly");
    key("keydown", "", { key: "Home", target: k });
    eq(k.getAttribute("aria-valuetext"), "0 of 100, muffled");
    eq($(".knob-word", k.parentNode).textContent, "muffled");
    key("keydown", "", { key: "PageUp", target: k });
    key("keydown", "", { key: "PageUp", target: k });
    key("keydown", "", { key: "PageUp", target: k });
    eq($(".knob-word", k.parentNode).textContent, "mellow");
    eq(callsOf("setKnob").map((c) => [c.id, c.value]), [["brightness", 0], ["brightness", 20], ["brightness", 40], ["brightness", 60]]);
  });

  test("arrow keys on a knob don't also play or scroll", () => {
    fresh();
    const k = $("#knob-echo");
    const ev = key("keydown", "", { key: "ArrowUp", target: k });
    assert(ev.defaultPrevented, "page doesn't scroll");
    eq(callsOf("noteOn").length + callsOf("drum").length, 0);
  });

  test("dragging a knob upward turns it up, downward turns it down", () => {
    fresh();
    const k = $("#knob-wobble");
    const c = center(k);
    pointer("pointerdown", k, c);
    pointer("pointermove", k, { x: c.x, y: c.y - 75 });
    eq(k.getAttribute("aria-valuenow"), "50");
    pointer("pointermove", k, { x: c.x, y: c.y + 500 });
    eq(k.getAttribute("aria-valuenow"), "0");
    pointer("pointerup", k, c);
    eq(document.activeElement, k, "focus follows the knob being turned");
    key("keydown", "", { key: "End", target: k });
    key("keydown", "", { key: "Home", target: k });
  });

  /* ---------- Loop recorder ---------- */

  const loopLen = () => app.loop.len;

  test("loop starts empty: only Record works, and it says so", () => {
    fresh();
    assert(!$("#loop-record").disabled);
    assert($("#loop-play").disabled && $("#loop-stop").disabled && $("#loop-clear").disabled);
    eq($("#loop-status").textContent, "Empty loop. Tap Record, then play something!");
    eq($("#loop-status").getAttribute("role"), "status");
    $("#loop-play").click();
    eq(app.loop.startedAt, null, "Play does nothing on an empty loop");
  });

  test("Oops! takes back one played sound at a time, and leaves the Beat maker's squares alone", async () => {
    fresh();
    const b = $("#loop-oops");
    assert(b.hidden, "an empty loop has nothing to take back");
    $("#step-snare-4").click();
    const squares = app.loop.events.length;
    assert(squares > 0 && b.hidden, "squares have their own switch");
    $("#loop-record").click();
    await sleep(300);
    key("keydown", "Digit1");
    await sleep(100);
    key("keydown", "KeyG");
    key("keyup", "KeyG");
    eq(app.loop.events.length, squares + 2);
    assert(!b.hidden, "something was played");
    b.click();
    eq(app.loop.events.length, squares + 1);
    eq(app.loop.events.filter((ev) => ev.type === "note").length, 0, "the newest one went");
    eq($("#loop-status").textContent, `Took back the last sound. ${squares + 1} left.`);
    assert(app.loop.startedAt !== null && $("#loop-record").getAttribute("aria-pressed") === "true", "still recording");
    b.click();
    eq(app.loop.events.length, squares);
    assert(app.loop.events.every((ev) => ev.grid) && b.hidden, "only squares are left");
    eq(document.activeElement.id, "loop-record");
    $("#step-snare-4").click();
    key("keydown", "Digit1");
    $("#loop-record").click();
    b.click();
    eq(app.loop.startedAt, null, "an empty loop stops going round");
    eq($("#loop-status").textContent, "Took it back. The loop is empty again.");
  });

  test("record a beat and a note; they come back round at the same spot in the loop", async () => {
    fresh();
    $("#loop-record").click();
    eq($("#loop-record").getAttribute("aria-pressed"), "true");
    assert(app.loop.startedAt !== null, "recording starts the loop");
    const start = app.loop.startedAt;
    await sleep(700);
    key("keydown", "Digit1");
    await sleep(600);
    key("keydown", "KeyG");
    await sleep(400);
    key("keyup", "KeyG");
    eq(app.loop.events.length, 2);
    eq($("#loop-status").textContent, "Recording… 2 sounds so far. Tap Record again to stop.");
    $("#loop-record").click();
    eq($("#loop-record").getAttribute("aria-pressed"), "false");
    const [kick, note] = app.loop.events;
    eq([kick.type, kick.drum, note.type, note.midi, note.voice], ["drum", "kick", "note", 67, "piano"]);
    near(note.dur, 0.4, 0.06, "note length from key down to key up");
    const step = L.stepSeconds();
    near(kick.at / step, Math.round(kick.at / step), 1e-6, "tidy timing snaps to a 16th");
    mark = fake.calls.length;
    await sleep(loopLen() * 1000 + 200);
    const drums = callsOf("drum");
    const notes = callsOf("playNote");
    eq(drums.length, 1, "kick replayed once in the next pass");
    eq(notes.length, 1, "note replayed once in the next pass");
    near(drums[0].when, start + loopLen() + kick.at, 1e-6, "kick time");
    near(notes[0].when, start + loopLen() + note.at, 1e-6, "note time");
    eq([notes[0].midi, notes[0].voice], [67, "piano"]);
    near(notes[0].dur, note.dur, 1e-9);
    eq(callsOf("click").length, 0, "no metronome once recording stops");
    assert($("#loop-status").textContent.startsWith("Looping 2 sounds"), $("#loop-status").textContent);
  });

  test("while looping, Stop is on, Play is off, and the beat dots move", () => {
    assert(!$("#loop-stop").disabled && $("#loop-play").disabled && !$("#loop-clear").disabled);
    eq($$("#loop-beats .beat.on").length, 1);
  });

  test("Stop stops; Play starts again from the top; Clear empties the loop", async () => {
    $("#loop-stop").click();
    eq(app.loop.startedAt, null);
    eq($$("#loop-beats .beat.on").length, 0);
    eq($("#loop-status").textContent, "Stopped. 2 sounds ready to play.");
    mark = fake.calls.length;
    await sleep(loopLen() * 1000);
    eq(callsOf("drum").length + callsOf("playNote").length, 0, "silence after Stop");
    $("#loop-play").click();
    assert(app.loop.startedAt !== null);
    await sleep(loopLen() * 1000 + 100);
    eq(callsOf("drum").length, 1, "plays the first pass too, since nothing was played by hand");
    $("#loop-clear").click();
    eq(app.loop.events.length, 0);
    eq(app.loop.startedAt, null);
    assert($("#loop-play").disabled);
  });

  test("a wrong tap on Clear can be undone, until something new is played", async () => {
    fresh();
    const press = (detail = 1) => $("#loop-clear").dispatchEvent(new MouseEvent("click", { bubbles: true, detail }));
    const says = () => $("#loop-clear").textContent;
    app.loop.events.push({ type: "drum", drum: "kick", at: 0.5 }, { type: "note", midi: 60, voice: "piano", at: 1, dur: 0.2 });
    $("#loop-play").disabled = false;
    $("#loop-play").click();
    eq(says(), "✕ Clear");
    press();
    eq(app.loop.events.length, 0);
    eq(says(), "↶ Undo");
    assert(!$("#loop-clear").disabled && /Undo/.test($("#loop-status").textContent), $("#loop-status").textContent);
    press(2);
    eq(app.loop.events.length, 0, "the second half of a double tap does nothing");
    press();
    eq(app.loop.events.map((e) => e.at).join(), "0.5,1", "all of it is back");
    eq($("#loop-status").textContent, "It's back! 2 sounds ready to play.");
    assert(!$("#loop-play").disabled && says() === "✕ Clear" && app.loop.startedAt === null);
    press();
    const slow = $("#tempo").getAttribute("aria-valuenow");
    $("#tempo").setValue(Number(slow) + 10);
    assert($("#loop-clear").disabled && says() === "✕ Clear", "a loop of another speed doesn't come back");
    fresh();
    assert($("#loop-clear").disabled && says() === "✕ Clear", "nothing to undo on an empty loop");
  });

  test("the metronome clicks on every beat while recording, louder on beat 1 of each bar", async () => {
    fresh();
    $("#loop-record").click();
    await sleep(loopLen() * 1000 + 50);
    const clicks = callsOf("click");
    assert(clicks.length >= 8 && clicks.length <= 10, "about 8 clicks per loop, got " + clicks.length);
    eq(clicks.slice(0, 8).map((c) => c.accent), [true, false, false, false, true, false, false, false]);
    near(clicks[1].when - clicks[0].when, L.beatSeconds(), 1e-6);
    $("#loop-stop").click();
    eq(app.state.recording, false, "Stop also stops recording");
  });

  test("tidy timing can be turned off to keep exact timing", async () => {
    fresh();
    $("#loop-tidy").click();
    eq($("#loop-tidy").getAttribute("aria-pressed"), "false");
    $("#loop-record").click();
    await sleep(333);
    key("keydown", "Digit2");
    const at = app.loop.events[0].at;
    const step = L.stepSeconds();
    assert(Math.abs(at / step - Math.round(at / step)) > 1e-3, "not snapped: " + at);
    $("#loop-clear").click();
  });

  test("a note held when recording stops still gets a length", async () => {
    fresh();
    $("#loop-record").click();
    key("keydown", "KeyH");
    $("#loop-record").click();
    await sleep(200);
    key("keyup", "KeyH");
    near(app.loop.events[0].dur, 0.2, 0.06);
    $("#loop-clear").click();
  });

  test("a full loop says so and won't record more", () => {
    fresh();
    for (let i = 0; i < L.LOOP.maxEvents; i++) app.loop.events.push({ type: "drum", drum: "hat", at: 0, bornPass: -1 });
    $("#loop-record").click();
    eq(app.state.recording, false);
    assert($("#loop-status").textContent.startsWith("Loop is full"), $("#loop-status").textContent);
    $("#loop-clear").click();
    eq(app.loop.events.length, 0);
  });

  test("notes played by hand while not recording aren't added to the loop", () => {
    fresh();
    key("keydown", "KeyA");
    key("keyup", "KeyA");
    key("keydown", "Digit1");
    eq(app.loop.events.length, 0);
  });

  /* ---------- Accessibility ---------- */

  test("every button and slider has a name, and sliders say their value", () => {
    for (const b of $$("button")) assert((b.getAttribute("aria-label") || b.textContent).trim(), "unnamed button");
    for (const s of $$("[role=slider]")) {
      assert(s.getAttribute("aria-label"), "unnamed slider");
      for (const a of ["aria-valuemin", "aria-valuemax", "aria-valuenow", "aria-valuetext"]) assert(s.hasAttribute(a), a);
      eq(s.tabIndex, 0);
    }
  });

  test("keys and pads are real buttons, reachable with Tab", () => {
    for (const b of $$("#keyboard .key, #drums .pad")) {
      eq(b.tagName, "BUTTON");
      eq(b.type, "button");
      assert(b.tabIndex >= 0);
    }
  });

  /* ---------- The real sound engine, rendered silently ---------- */

  async function render(seconds, play) {
    const sr = 44100;
    const ctx = new OfflineAudioContext(1, Math.ceil(sr * seconds), sr);
    const engine = window.AmuseSound.createEngine(ctx);
    play(engine);
    const buf = await ctx.startRendering();
    const data = buf.getChannelData(0);
    const slice = (a, b) => data.subarray(Math.floor(a * sr), Math.floor(b * sr));
    const peak = (d) => d.reduce((m, v) => Math.max(m, Math.abs(v)), 0);
    const finite = data.every(Number.isFinite);
    return { data, slice, peak, finite, engine };
  }

  for (const d of L.DRUMS) {
    test(`real engine: the ${d.name.toLowerCase()} makes a short sound`, async () => {
      const r = await render(2, (e) => e.drum(d.id, 0));
      assert(r.finite, "no NaN");
      // A slap is mostly random noise, so no two are equally loud. Of 40,000 hits of the softest drum (tha), 20 were under 0.05, the old limit; the lowest was 0.047.
      const loud = r.peak(r.slice(0, 0.3));
      assert(loud > 0.03, `audible: ${loud}`);
      assert(r.peak(r.slice(1.3, 2)) < 0.002, "and then quiet");
    });
  }

  test("real engine: a piano note rings, then fades away after release", async () => {
    const r = await render(2, (e) => {
      e.setKnob("fade", 0);
      e.playNote(60, "piano", 0, 0.5);
    });
    assert(r.finite);
    assert(r.peak(r.slice(0.05, 0.45)) > 0.05, "audible while held");
    assert(r.peak(r.slice(1.2, 2)) < 0.002, "silent after letting go");
  });

  test("real engine: a long fade keeps ringing after release", async () => {
    const r = await render(2, (e) => {
      e.setKnob("fade", 100);
      e.playNote(60, "synth", 0, 0.3);
    });
    assert(r.peak(r.slice(0.8, 1)) > 0.01, "still ringing");
  });

  test("real engine: everything at once, all knobs up, never clips or breaks", async () => {
    const r = await render(3, (e) => {
      for (const k of L.KNOBS) e.setKnob(k.id, 100);
      for (const d of L.DRUMS) e.setDrumVolume(d.id, 100);
      for (let i = 0; i < 17; i++) e.playNote(48 + i, i % 2 ? "synth" : "piano", 0.01 * i, 1);
      for (let t = 0; t < 2; t += 0.125) for (const d of L.DRUMS) e.drum(d.id, t);
      e.click(true, 0);
    });
    assert(r.finite, "no NaN or Infinity");
    assert(r.peak(r.data) <= 1.0, "peak " + r.peak(r.data));
  });

  test("real engine: echo fades out on its own", async () => {
    const r = await render(6, (e) => {
      e.setKnob("echo", 100);
      e.setKnob("fade", 0);
      e.playNote(72, "synth", 0, 0.1);
    });
    assert(r.peak(r.slice(0.4, 0.6)) > 0.005, "echoes are heard");
    assert(r.peak(r.slice(5, 6)) < 0.01, "and die away");
  });

  test("real engine: the safety curve is straight for normal levels and never passes full scale", () => {
    const c = window.AmuseSound.softClipCurve(2049);
    const at = (x) => c[Math.round(((x / 2 + 1) / 2) * (c.length - 1))];
    near(at(0), 0, 1e-6);
    near(at(0.5), 0.5, 1e-3, "untouched below the knee");
    near(at(-0.5), -0.5, 1e-3);
    assert(c.every((v) => Math.abs(v) <= 0.95), "never reaches full scale");
    for (let i = 1; i < c.length; i++) assert(c[i] >= c[i - 1], "always rising");
  });

  test("real engine: silent when the drum fader is at 0", async () => {
    const r = await render(0.5, (e) => {
      e.setDrumVolume("kick", 0);
      e.drum("kick", 0.1);
    });
    assert(r.peak(r.data) < 1e-4, "peak " + r.peak(r.data));
  });

  test("real engine: holding many keys steals the oldest note, never more than the limit", async () => {
    await render(0.2, (e) => {
      for (let i = 0; i < 30; i++) e.noteOn(50 + i, "piano");
      eq(e.liveCount(), window.AmuseSound.MAX_VOICES);
      e.allOff();
      eq(e.liveCount(), 0);
    });
  });

  test("real engine: unknown drums and junk knob values are ignored safely", async () => {
    const r = await render(0.3, (e) => {
      e.drum("cowbell", 0);
      e.setKnob("brightness", "loud");
      e.setDrumVolume("triangle", 50);
      e.playNote(60, "kazoo", 0, 0.1); // unknown voice falls back to piano
    });
    assert(r.finite);
  });

  /* ---------- v2: layouts ---------- */

  test("the page starts in the standard layout, with advanced parts hidden", () => {
    fresh();
    eq($("#layout-standard").getAttribute("aria-pressed"), "true");
    assert($(".groove").hidden, "beat maker hidden");
    for (const n of $$(".adv-only")) assert(n.hidden, "adv-only shown: " + n.className);
    assert(!document.body.classList.contains("advanced"));
  });

  test("advanced shows the beat maker, all 8 knobs with grown-up names, and an extra tip", () => {
    fresh();
    $("#layout-advanced").click();
    eq($("#layout-advanced").getAttribute("aria-pressed"), "true");
    eq($("#layout-standard").getAttribute("aria-pressed"), "false");
    assert(!$(".groove").hidden);
    eq(visible("#knobs .knob").length, 8);
    eq(visible(".knob-tech").map((n) => n.textContent).slice(0, 2), ["filter cutoff", "delay"]);
    assert(visible("#grid .cell").length >= 64, "a 4 x 16 grid");
    assert(visible(".tips details").length === $$(".tips details").length, "every tip shown");
    $("#layout-standard").click();
    assert($(".groove").hidden, "and back again");
    eq(visible("#knobs .knob").length, 4);
  });

  test("switching layout keeps what you've made: knobs, loop and lesson stay", () => {
    fresh();
    $("#layout-advanced").click();
    key("keydown", "", { key: "End", target: $("#knob-squelch") });
    $("#step-kick-0").click();
    $("#song-twinkle").click();
    $("#layout-standard").click();
    eq(app.state.knobs.squelch, 100);
    eq(app.loop.events.length, 2);
    assert(app.lesson, "lesson still going");
  });

  test("advanced readout shows the full note name and its frequency", () => {
    fresh();
    $("#layout-advanced").click();
    key("keydown", "KeyH");
    key("keyup", "KeyH");
    eq($("#now-playing").textContent, "A  ·  A4  ·  440.0 Hz");
  });

  /* ---------- v2: instruments and note names ---------- */

  test("instruments come in families; the choice plays and explains itself", () => {
    fresh();
    eq($$("#instruments .family").map((f) => f.getAttribute("aria-label")), ["Classic", "From India", "Amuse originals"]);
    eq($$("#instruments .seg-btn").length, L.INSTRUMENTS.length);
    eq($$('#instruments [aria-label="From India"] .seg-btn').map((b) => b.lastChild.textContent), ["Flute", "Veena", "Harmonium"]);
    eq($$('#instruments [aria-label="Amuse originals"] .seg-btn').map((b) => b.lastChild.textContent), ["Glass Garden", "Robo Choir", "Bubble Bass"]);
    for (const id of ["flute", "veena", "harmonium", "glass", "choir", "bubble"]) {
      $("#voice-" + id).click();
      eq($("#voice-" + id).getAttribute("aria-pressed"), "true");
      eq($$("#instruments [aria-pressed=true]").length, 1);
      assert($("#instrument-about").textContent.length > 20);
      key("keydown", "KeyA");
      key("keyup", "KeyA");
      eq(callsOf("noteOn").pop(), { fn: "noteOn", midi: 60, voice: id });
    }
  });

  test("an instrument has a picture and says hello when picked: cut short by a key, quiet in a lesson and over a loop", async () => {
    fresh();
    assert($$("#instruments .seg-btn").every((b) => b.firstChild.getAttribute("aria-hidden") === "true"), "a picture on each, for the eye only");
    const hello = () => since().filter((c) => c.fn === "playNote").map((c) => [c.midi, c.voice]);
    $("#voice-veena").click();
    await sleep(800);
    eq(hello(), L.HELLO.steps.map((s) => [60 + s, "veena"]));
    eq(app.loop.events.length, 0, "and it isn't recorded");
    fresh();
    $("#voice-flute").click();
    $("#voice-choir").click();
    keys()[0].click();
    await sleep(800);
    assert(hello().length <= 1, `a key cuts it short: ${JSON.stringify(hello())}`);
    fresh();
    $("#tune").click();
    $("#voice-glass").click();
    await sleep(300);
    eq(hello().filter(([, v]) => v === "glass"), [], "quiet in a lesson");
    $("#lesson-stop").click();
    fresh();
    $("#loop-record").click();
    $("#voice-glass").click();
    await sleep(300);
    eq(hello(), [], "quiet while the loop records");
    $("#loop-stop").click();
  });

  test("Sa Ri Ga names the keys in sargam, and says the letter too", () => {
    fresh();
    $("#names-sargam").click();
    eq($$("#keyboard .key-note").slice(0, 8).map((n) => n.textContent), ["Sa", "Ri", "Ga", "Ma", "Pa", "Da", "Ni", "Sa"]);
    eq(keys()[4].getAttribute("aria-label"), "Ga, computer key D");
    key("keydown", "KeyD");
    key("keyup", "KeyD");
    assert($("#now-playing").textContent.startsWith("Ga (E)"), $("#now-playing").textContent);
    $("#names-letters").click();
    eq($(".key-note", keys()[4]).textContent, "E");
  });

  /* ---------- v2: mridangam ---------- */

  test("the mridangam kit swaps the pads, and keys 1 to 4 play its strokes", () => {
    fresh();
    $("#kit-mridangam").click();
    eq($("#kit-mridangam").getAttribute("aria-pressed"), "true");
    eq(visible("#drums .pad-name").map((n) => n.textContent), ["bass head", "slap", "short ring", "bell ring"]);
    for (const c of ["Digit1", "Digit2", "Digit3", "Digit4"]) key("keydown", c);
    eq(callsOf("drum").map((c) => c.id), ["thom", "tha", "dhi", "nam"]);
    $("#kit-drums").click();
    key("keydown", "Digit1");
    eq(callsOf("drum").pop().id, "kick");
  });

  test("mridangam hits are recorded into the loop like any drum", async () => {
    fresh();
    $("#kit-mridangam").click();
    $("#loop-record").click();
    await sleep(300);
    key("keydown", "Digit4");
    $("#loop-record").click();
    eq(app.loop.events.map((e) => e.drum), ["nam"]);
    $("#loop-clear").click();
  });

  /* ---------- v2: learn a song ---------- */

  test("choosing a song shows its notes and makes the first key glow", () => {
    fresh();
    key("keydown", "KeyX"); // a different octave: the lesson moves back to fit the song
    $("#song-sarali1").click();
    eq(app.state.octave, 0);
    assert(!$("#lesson").hidden);
    eq($("#lesson-title").textContent, "Sarali varisai 1");
    eq($$("#lesson-notes .lesson-note").length, 16);
    eq($$("#keyboard .key.guide").length, 1);
    eq($("#keyboard .key.guide"), keys()[0]);
    eq($("#lesson-status").textContent, "Note 1 of 16: C (computer key A)");
    eq($("#song-sarali1").getAttribute("aria-pressed"), "true");
  });

  test("a wrong key gets a gentle hint; the right key moves the glow on", () => {
    fresh();
    $("#song-sarali1").click();
    key("keydown", "KeyG");
    key("keyup", "KeyG");
    eq($("#lesson-status").textContent, "Almost! The glowing key is a little lower. Try again.");
    eq($("#keyboard .key.guide"), keys()[0], "still waiting for C");
    pointer("pointerdown", kb(), center(keys()[0]));
    pointer("pointerup", kb(), center(keys()[0]));
    eq($("#keyboard .key.guide"), keys()[1], "now C#, the lower Ri");
    eq($$("#lesson-notes .done").length, 1);
    assert($$("#lesson-notes .lesson-note")[1].classList.contains("now"));
  });

  test("play a whole song by following the glow, in sargam, on the veena", () => {
    fresh();
    $("#voice-veena").click();
    $("#names-sargam").click();
    $("#song-sarali1").click();
    for (let i = 0; i < 16; i++) {
      const g = $("#keyboard .key.guide");
      assert(g, "a key glows at note " + (i + 1));
      g.click(); // Enter on the focused key
    }
    assert(app.lesson.done);
    eq($$("#keyboard .key.guide").length, 0);
    assert($("#lesson-status").textContent.startsWith("👏 You played all 16 notes!"), $("#lesson-status").textContent);
    eq($$("#lesson-notes .lesson-note").slice(0, 3).map((n) => n.textContent), ["Sa", "Ri₁", "Ga"]);
    assert(callsOf("noteOn").every((c) => c.voice === "veena"));
  });

  const shown = (id) => $(id).offsetParent !== null;
  const playGlow = (kind) => {
    while (!app.lesson.done) $(kind === "song" ? "#keyboard .key.guide" : "#drums .pad.guide").click();
  };
  const indexNow = () => L.lessonTarget(app.lesson).midi - L.BASE_MIDI - 12 * app.state.octave;

  test("🙈 By heart: offered at the end of a song in Listen's place; the notes hide and the glow sleeps", () => {
    fresh();
    $("#song-buns").click();
    assert(!shown("#lesson-heart") && shown("#lesson-listen"), "not before the song is learnt");
    playGlow("song");
    assert(shown("#lesson-heart") && !shown("#lesson-listen"));
    const top = keys()[0].getBoundingClientRect().top - $("#lesson").getBoundingClientRect().top;
    $("#lesson-heart").click();
    assert(!shown("#lesson-heart") && shown("#lesson-listen"), "Listen is back, to hear how it goes");
    assert(Math.abs(keys()[0].getBoundingClientRect().top - $("#lesson").getBoundingClientRect().top - top) < 30, "the keys stay about where they were");
    eq($$("#lesson-notes .lesson-note").slice(0, 4).map((n) => n.textContent), ["E", "?", "? –", "?"], "only the first is told");
    eq($("#keyboard .key.guide"), keys()[4], "and glows");
    keys()[4].click();
    eq($$("#keyboard .key.guide").length, 0, "then the glow sleeps");
    eq($("#lesson-status").textContent, "Note 2 of 17: what comes next?");
    keys()[7].click();
    eq([$("#lesson-status").textContent, $$("#keyboard .key.guide").length], ["Almost! It's a little lower. Try again.", 0]);
    keys()[7].click();
    eq($("#keyboard .key.guide"), keys()[2], "stuck: it wakes up");
    keys()[2].click();
    eq($$("#lesson-notes .lesson-note")[1].textContent, "D", "a note played is a note shown");
    while (!app.lesson.done) keys()[indexNow()].click();
    eq($("#lesson-status").textContent, "🌟 By heart! The glow helped once. Again?");
    $("#lesson-restart").click();
    assert(app.lesson.byHeart && app.lesson.index === 0, "From the top stays by heart");
    while (!app.lesson.done) keys()[indexNow()].click();
    assert(/not one slip/.test($("#lesson-status").textContent), $("#lesson-status").textContent);
    $("#song-buns").click();
    assert(!app.lesson.byHeart, "picking the song brings the glow back");
  });

  test("a learnt song on another instrument: offered at the end, all the way round the orchestra", () => {
    fresh();
    $("#song-buns").click();
    assert(!$("#lesson-voice"), "not before the song is learnt");
    playGlow("song");
    eq($("#lesson-voice").textContent, "Now with 🎋 Flute");
    const top = keys()[0].getBoundingClientRect().top - $("#lesson").getBoundingClientRect().top;
    $("#lesson-voice").click();
    eq([app.state.voice, app.lesson.piece.id, app.lesson.index, app.lesson.byHeart], ["flute", "buns", 0, false]);
    eq($("#voice-flute").getAttribute("aria-pressed"), "true", "the instrument's own button knows");
    assert(!$("#lesson-voice") && /^From /.test($("#lesson-from").textContent), "the words about the song are back");
    assert(Math.abs(keys()[0].getBoundingClientRect().top - $("#lesson").getBoundingClientRect().top - top) < 30, "the keys stay about where they were");
    const heard = ["flute"];
    while (heard.length < L.INSTRUMENTS.length) {
      playGlow("song");
      $("#lesson-voice").click();
      heard.push(app.state.voice);
    }
    eq([...heard].sort(), L.INSTRUMENTS.map((i) => i.id).sort(), "every instrument has a turn");
    $("#song-boat").click();
    playGlow("song");
    eq($$("#lesson-from button").length, 2, "a round keeps its parrot");
    $("#rhythm-" + L.RHYTHMS[0].id).click();
    playGlow("rhythm");
    assert(!$("#lesson-voice"), "drums have no other instrument here");
  });

  test("🙈 By heart works for a rhythm, too, and switching the note names tells nothing", () => {
    fresh();
    $("#rhythm-tdtn1").click();
    playGlow("rhythm");
    $("#lesson-heart").click();
    eq(glowingPads(), ["pad-tha"]);
    pad("tha").click();
    eq([glowingPads(), $("#lesson-status").textContent], [[], "Stroke 2 of 16: what comes next?"]);
    pad("nam").click();
    eq($("#lesson-status").textContent, "Almost! That was Nam. Try another one.");
    pad("nam").click();
    eq(glowingPads(), ["pad-dhi"]);
    fresh();
    $("#song-buns").click();
    playGlow("song");
    $("#lesson-heart").click();
    $("#names-sargam").click();
    eq($$("#lesson-notes .lesson-note").slice(0, 2).map((n) => n.textContent), ["Ga", "?"]);
  });

  test("🦜 Copy the parrot: it plays, you play it back, it grows; a slip is only heard again", async () => {
    fresh();
    $("#parrot").click();
    eq($("#parrot").getAttribute("aria-pressed"), "true");
    const turn = async () => { for (let i = 0; i < 200 && app.lesson.listening; i++) await sleep(50); };
    const at = (i) => keys()[app.lesson.notes[i].midi - L.BASE_MIDI];
    const chips = () => $$("#lesson-notes .lesson-note").map((n) => n.textContent);
    const sung = () => since().filter((c) => c.fn === "playNote").length;
    keys()[0].click();
    eq(app.lesson.index, 0, "a key in the parrot's turn is just a sound");
    await turn();
    eq([sung(), chips(), $("#lesson-status").textContent], [2, ["?", "?"], "Your turn! Note 1 of 2."]);
    at(0).click();
    eq(chips()[1], "?");
    at(1).click();
    eq([$("#lesson-status").textContent, chips()], ["👏 You played all 2! Now one more…", ["?", "?", "?"]]);
    await turn();
    eq(sung(), 5);
    for (let miss = 1; miss <= 2; miss++) {
      eq($$("#keyboard .key.guide").length, 0);
      keys()[1].click(); // a black key is never in the tune
      assert(/^Nearly! It goes a little (higher|lower)\. Listen again/.test($("#lesson-status").textContent), $("#lesson-status").textContent);
      await turn();
    }
    eq($("#keyboard .key.guide"), at(0), "after two slips the keys glow");
    while (!app.lesson.done) {
      await turn();
      at(app.lesson.index).click();
    }
    assert(/^🌟 10 notes!/.test($("#lesson-status").textContent), $("#lesson-status").textContent);
    assert(!shown("#lesson-heart") && chips().every((c) => c !== "?"), "the whole tune is shown");
    $("#lesson-restart").click();
    eq([app.lesson.notes.length, app.lesson.listening], [2, true], "a new tune");
    $("#song-buns").click();
    await sleep(2500);
    eq([app.lesson.kind, $("#parrot").getAttribute("aria-pressed")], ["song", "false"], "a song sends the parrot away");
  });

  test("🎶 Make up a tune: five keys wear a dot, a tambura hums and falls asleep, Listen plays the tune back", async () => {
    fresh();
    $("#tune").click();
    eq([$("#tune").getAttribute("aria-pressed"), app.lesson.kind], ["true", "tune"]);
    const dots = () => keys().map((k, i) => (k.classList.contains("fits") ? i : -1)).filter((i) => i >= 0 && i < 12);
    const status = () => $("#lesson-status").textContent;
    const plucked = () => since().filter((c) => c.fn === "playNote" && c.level < 1);
    const tune = () => since().filter((c) => c.fn === "playNote" && !(c.level < 1));
    eq(dots(), [0, 2, 4, 7, 9]);
    eq(getComputedStyle(keys()[0], "::before").backgroundColor, "rgb(103, 65, 217)", "a dark dot on a light key, in dark mode too");
    assert(keys()[1].classList.contains("rests") && /^Mohanam/.test(status()), status());
    $("#lesson-listen").click();
    assert(/first/.test(status()) && tune().length === 0, status());
    await sleep(5000);
    eq(plucked().slice(0, 4).map((c) => [c.midi, c.voice]), [[55, "veena"], [60, "veena"], [60, "veena"], [48, "veena"]], "low Pa, Sa, Sa, low Sa");
    keys()[1].click();
    assert(/resting/.test(status()) && app.lesson.notes.length === 0, status());
    for (const i of [0, 4, 7, 9]) {
      keys()[i].click();
      await sleep(300);
    }
    eq($$("#lesson-notes .lesson-note").map((n) => n.textContent), ["C", "E", "G", "A"]);
    assert(/has 4 notes/.test(status()), status());
    $("#lesson-listen").click();
    await sleep(3000);
    eq(tune().map((c) => c.midi), [60, 64, 67, 69], "the tune comes back");
    await sleep(15000);
    const asleep = plucked().length;
    await sleep(5000);
    eq(plucked().length, asleep, "nobody plays: the tambura falls asleep");
    keys()[0].click();
    await sleep(3000);
    assert(plucked().length > asleep, "a key wakes it");
    const again = () => $("#lesson-restart").textContent.trim();
    eq(again(), "↺ New tune", "it wipes the tune, so it says so");
    $("#loop-record").click();
    keys()[2].click();
    await sleep(3000);
    eq(app.loop.events.map((e) => e.midi), [62], "a recording has the child's keys, not the tambura");
    $("#loop-stop").click();
    $("#loop-clear").click();
    $$("#lesson-from .raga")[2].click();
    eq([dots(), app.lesson.notes.length, document.activeElement.textContent], [[0, 3, 5, 8, 10], 0, "Hindolam"]);
    $("#lesson-stop").click();
    const quiet = plucked().length;
    await sleep(4000);
    eq([plucked().length, $$("#keyboard .fits, #keyboard .rests").length], [quiet, 0], "Done stops it all");
    $("#tune").click();
    $("#song-buns").click();
    const before = plucked().length;
    eq(again(), "↺ From the top");
    await sleep(4000);
    eq([plucked().length, dots()], [before, []], "a song sends the tambura away");
  });

  test("🎧 Guess the song: a tune with no peeping, three pictures, and then the keys show it", async () => {
    fresh();
    $("#guess").click();
    const line = () => $("#lesson-status").textContent;
    const lit = async () => { for (let i = 0; i < 10; i++) { await sleep(40); if ($("#keyboard .loop-lit")) return true; } return false; };
    const choices = () => $$("#lesson-from button");
    const wait = async (at) => { for (let i = 0; i < 260 && app.lesson.at !== at; i++) await sleep(50); };
    eq([$("#guess").getAttribute("aria-pressed"), app.lesson.kind, choices().length], ["true", "guess", 3]);
    const { notes, id, choices: ids } = app.lesson;
    eq(since().filter((c) => c.fn === "playNote").map((c) => c.midi), notes.map((n) => n.midi), "it plays by itself");
    eq([await lit(), /^👂/.test(line())], [false, true], "no peeping");
    eq($$("#keyboard .key.guide").length, 0);
    choices()[ids.findIndex((x) => x !== id)].click();
    choices()[ids.indexOf(id)].click(); // too late: counts once
    assert(/^Listen again: it's /.test(line()), line());
    assert(await lit(), "now the keys show it");
    choices()[0].focus();
    await wait(1);
    eq([app.lesson.at, choices().length, document.activeElement === choices()[0]], [1, 3, true], "the next one, and the keyboard hasn't lost its place");
    choices()[app.lesson.choices.indexOf(app.lesson.id)].click();
    assert(/^Yes!/.test(line()), line());
    eq(app.lesson.right, 1);
    app.lesson.at = 4; // as if this had been the last one
    choices()[2].focus();
    await wait(5);
    eq([app.lesson.done, choices().length, document.activeElement === choices()[0]], [true, 3, true], "three songs to learn");
    assert(/^🌟 You knew 1 of 5/.test(line()), line());
    const first = choices()[0].textContent;
    choices()[0].click();
    eq([app.lesson.kind, app.lesson.piece.id, first.endsWith(app.lesson.piece.title)], ["song", id, true], "the one that was hard to guess");
    eq($$("#keyboard .key.guide").length, 1, "and its first key glows");
    $("#guess").click();
    $("#lesson-restart").click();
    eq([app.lesson.kind, app.lesson.at], ["guess", 0]);
    $("#lesson-stop").click();
  });

  test("👂 Who's playing: another instrument plays, yours stays yours, and at the end you can take one", async () => {
    fresh();
    const mine = $('#instruments [aria-pressed="true"]').id;
    $("#who").click();
    const line = () => $("#lesson-status").textContent, choices = () => $$("#lesson-from button");
    const wait = async (at) => { for (let i = 0; i < 120 && app.lesson.at !== at; i++) await sleep(50); };
    eq([$("#who").getAttribute("aria-pressed"), app.lesson.kind, choices().length], ["true", "who", 2]);
    const { id, notes } = app.lesson, played = since().filter((c) => c.fn === "playNote");
    eq([played.map((c) => c.midi), played.every((c) => c.voice === id)], [notes.map((n) => n.midi), true], "that instrument plays");
    await sleep(120);
    eq($$("#keyboard .loop-lit").length, 0, "no peeping");
    choices()[app.lesson.choices.findIndex((x) => x !== id)].click();
    assert(/^Listen again: this is /.test(line()), line());
    await wait(1);
    choices()[app.lesson.choices.indexOf(app.lesson.id)].click();
    assert(/^Yes!/.test(line()) && app.lesson.right === 1, line());
    app.lesson.at = 5; // as if this had been the last one
    await wait(6);
    eq([app.lesson.done, choices().length, $("#" + mine).getAttribute("aria-pressed")], [true, 3, "true"]);
    assert(/^🌟 You knew 1 of 6/.test(line()), line());
    choices()[0].click();
    eq([app.lesson, $("#voice-" + id).getAttribute("aria-pressed")], [null, "true"], "the hard one, ready to play");
    $("#" + mine).click();
  });

  test("🐦 Up or down: play it up, down and the same, then your ear says which, even an octave higher", async () => {
    fresh();
    $("#climb").click();
    $("#octave-up").click();
    eq([$("#climb").getAttribute("aria-pressed"), $("#mood").getAttribute("aria-pressed")], ["true", "false"]);
    const glowing = () => $$("#keyboard .key.guide").map((k) => keys().indexOf(k));
    const played = () => since().filter((c) => c.fn === "playNote");
    const wait = async (at) => { for (let i = 0; i < 100 && app.lesson.at !== at; i++) await sleep(50); };
    const line = () => $("#lesson-status").textContent;
    for (const [at, [a, b, words]] of [[0, 7, /up, like a bird/], [7, 0, /down, like a diving fish/], [4, 4, /sleepy turtle/]].entries()) {
      eq(glowing(), [a]);
      keys()[2].click();
      eq(glowing(), [a], "other keys are only sounds");
      keys()[a].click();
      eq(glowing(), [b]);
      keys()[b].click();
      assert(words.test(line()), line());
      await wait(at + 1);
    }
    const says = (way) => $$("#lesson-from button").find((b) => b.textContent.toLowerCase().includes(way));
    const chips = () => $$("#lesson-notes .lesson-note").map((n) => n.textContent);
    for (let at = 3; at < 9; at++) {
      eq([glowing(), chips()], [[], ["?", "?"]], "for the ear, and no peeping");
      const [x, y] = played().slice(-2), way = app.lesson.way;
      eq([Math.sign(y.midi - x.midi), y.when > x.when], [{ up: 1, down: -1, same: 0 }[way], true], "one after the other, as asked");
      says(at === 3 ? { up: "down", down: "same", same: "up" }[way] : way).click();
      says(way).click(); // too late: counts once
      assert(at === 3 ? /^Listen again: it (goes|stays)/.test(line()) : /^Yes!/.test(line()), line());
      assert(!chips().includes("?"), "now the keys are shown");
      await wait(at + 1);
    }
    assert(/^🌟 You heard 5 of 6/.test(line()), line());
    $("#lesson-restart").click();
    eq([app.lesson.kind, app.lesson.at, glowing()], ["climb", 0, [0]]);
    $("#lesson-stop").click();
    eq(glowing(), []);
  });

  test("😀 Happy or sad: three keys make a chord, the middle one changes it, then your ear says which", async () => {
    fresh();
    $("#mood").click();
    eq($("#mood").getAttribute("aria-pressed"), "true");
    const glowing = () => $$("#keyboard .key.guide").map((k) => keys().indexOf(k));
    const chords = () => since().filter((c) => c.fn === "playNote").length / 3;
    const wait = async (at) => { for (let i = 0; i < 100 && app.lesson.at !== at; i++) await sleep(50); };
    eq(glowing(), [0, 4, 7]);
    keys()[2].click();
    keys()[4].click();
    eq([glowing(), chords()], [[0, 7], 0], "any order; other keys are only sounds");
    keys()[0].click();
    keys()[7].click();
    assert(/happy/.test($("#lesson-status").textContent), $("#lesson-status").textContent);
    await wait(1);
    eq([glowing(), chords()], [[0, 3, 7], 1], "all three sounded together, and now only the middle one has moved");
    for (let at = 1; at < 4; at++) {
      for (const k of glowing()) keys()[k].click();
      await wait(at + 1);
    }
    const says = (mood) => $$("#lesson-from button").find((b) => b.textContent.toLowerCase().includes(mood));
    const chips = () => $$("#lesson-notes .lesson-note").map((n) => n.textContent);
    for (let at = 4; at < 8; at++) {
      eq([glowing(), chips(), chords()], [[], ["?", "?", "?"], at + (at - 4) + 1], "a chord for the ear, and no peeping");
      const mood = app.lesson.mood, answer = at === 4 ? { happy: "sad", sad: "happy" }[mood] : mood;
      says(answer).click();
      says(mood).click(); // too late, or twice: counts once
      assert($("#lesson-status").textContent.startsWith(at === 4 ? `Listen again: this is the ${mood} one` : "Yes!"), $("#lesson-status").textContent);
      assert(!chips().includes("?"), "now the keys are shown");
      await wait(at + 1);
    }
    assert(/^🌟 You heard 3 of 4/.test($("#lesson-status").textContent), $("#lesson-status").textContent);
    $("#lesson-restart").click();
    eq([app.lesson.at, glowing()], [0, [0, 4, 7]]);
    $("#lesson-stop").click();
    eq(glowing(), []);
  });

  test("🦜 a round: the parrot comes in one line after you, softly, in another voice, and Done sends it away", async () => {
    fresh();
    $("#song-buns").click();
    assert(!$("#lesson-from button"), "only for a song that is a round");
    $("#song-boat").click();
    const sung = () => since().filter((c) => c.fn === "playNote" && c.level < 1);
    const play = async (n) => {
      for (let i = 0; i < n; i++) {
        keys()[L.lessonTarget(app.lesson).midi - 60].click();
        await sleep(400);
      }
    };
    await play(6);
    eq(sung().length, 0, "alone at first");
    $("#lesson-from button").click();
    eq([app.lesson.index, $("#lesson-from button").getAttribute("aria-pressed"), document.activeElement === $("#lesson-from button")], [0, "true", true]);
    await play(5);
    await sleep(2000);
    eq(sung().length, 0, "it waits for its line");
    await play(1);
    await sleep(100);
    eq(sung().map((c) => [c.midi, c.voice]), [[60, "flute"]], "your second line, its first note");
    assert(keys()[0].classList.contains("parrot-on"), "it sits on its key");
    const before = sung().length;
    keys()[1].click();
    await sleep(1500);
    eq(sung().length, before, "a wrong key: it waits, too");
    await play(app.lesson.notes.length - 6);
    assert(app.lesson.done && /one more line/.test($("#lesson-status").textContent), $("#lesson-status").textContent);
    await sleep(12000);
    eq(sung().map((c) => c.midi), app.lesson.notes.map((n) => n.midi), "it sings the whole song, too");
    $("#lesson-heart").click();
    assert(app.lesson.round && app.lesson.byHeart, "by heart, still a round");
    $("#lesson-listen").click();
    await sleep(6000);
    const some = sung().length;
    assert(some > app.lesson.notes.length, "Listen has both voices");
    $("#lesson-stop").click();
    await sleep(4000);
    eq(sung().length, some, "Done sends it away");
  });

  test("a quieter note really is quieter", async () => {
    const loud = await render(1, (e) => e.playNote(60, "veena", 0, 0.8));
    const soft = await render(1, (e) => e.playNote(60, "veena", 0, 0.8, 0.3));
    const peak = (r) => (r.getChannelData ? r.getChannelData(0) : r.data || r).reduce((m, x) => Math.max(m, Math.abs(x)), 0);
    assert(peak(soft) > 0.005 && peak(soft) < peak(loud) * 0.6, `${peak(soft)} of ${peak(loud)}`);
  });

  test("a light runs along the keys at the end of a song, there and back, without a sound", async () => {
    fresh();
    $("#song-buns").click();
    playGlow("song");
    const n = since().length;
    const lit = new Set();
    for (let t = 0; t < 2500; t += 10) {
      $$("#keyboard .key.loop-lit").forEach((k) => lit.add(k));
      await sleep(10);
    }
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    eq(lit.size, still ? 0 : keys().filter((k) => k.offsetParent).length);
    eq($$("#keyboard .key.loop-lit").length, 0, "and goes out");
    assert(!since().slice(n).some((c) => /note|drum/i.test(c.fn) && c.fn !== "noteOff"), "no sound");
  });

  test("the keys come before the settings, and a lesson sits right above what it is played on", () => {
    fresh();
    const before = (a, b) => !!($(a).compareDocumentPosition($(b)) & Node.DOCUMENT_POSITION_FOLLOWING);
    assert(before("#keyboard", "#instruments") && before("#instruments", "#songs"), "keys, then sounds, then songs");
    $("#song-twinkle").click();
    eq($("#lesson").nextElementSibling.id, "keyboard");
    const strip = $("#lesson-notes");
    const inside = () => {
      const [n, s] = [$("#lesson-notes .now").getBoundingClientRect(), strip.getBoundingClientRect()];
      return n.left >= s.left - 1 && n.right <= s.right + 1;
    };
    for (let i = 0, n = app.lesson.notes.length; i < n; i++) {
      assert(inside(), `note ${i + 1} is in sight on the strip`);
      $("#keyboard .key.guide").click();
    }
    assert(app.lesson.done);
    $$("#rhythms .chip")[0].click();
    eq($("#lesson").nextElementSibling.id, "drums");
    $("#lesson-stop").click();
    assert($("#lesson").hidden);
  });

  test("long notes show dashes in the lesson strip", () => {
    fresh();
    $("#song-twinkle").click();
    eq($$("#lesson-notes .lesson-note")[6].textContent, "G –");
  });

  test("Listen plays the song with the keys lighting up, and Done stops it", async () => {
    fresh();
    $("#voice-flute").click();
    $("#song-mary").click();
    $("#lesson-listen").click();
    eq($("#lesson-listen").getAttribute("aria-pressed"), "true");
    await sleep(2500);
    const early = callsOf("playNote");
    assert(early.length >= 3 && early.length < 26, "a few notes so far: " + early.length);
    eq(early.slice(0, 3).map((c) => [c.midi, c.voice]), [[64, "flute"], [62, "flute"], [60, "flute"]]);
    assert(early[1].when > early[0].when, "in order");
    $("#lesson-stop").click();
    const n = callsOf("playNote").length;
    await sleep(3000);
    eq(callsOf("playNote").length, n, "nothing more after Done");
    assert($("#lesson").hidden);
    eq($$("#keyboard .key.guide").length, 0);
  });

  test("Listen plays every note of the song once, then lets go of the button", async () => {
    fresh();
    $("#song-sarali1").click();
    $("#lesson-listen").click();
    await sleep(14000);
    eq(callsOf("playNote").map((c) => c.midi), L.parseSong(L.songById("sarali1").notes).map((n) => n.midi));
    eq($("#lesson-listen").getAttribute("aria-pressed"), "false");
  });

  test("🐢 heard to the end, a song plays slower, then faster, then as before; a new lesson starts at its own speed", async () => {
    fresh();
    const button = $("#lesson-listen");
    const says = () => button.textContent.trim();
    const total = L.parseSong(L.songById("buns").notes).length;
    const gaps = []; // the time between the first two notes, at each speed
    $("#song-buns").click();
    for (const [now, next] of [["♪ Listen", "🐢 Slower"], ["🐢 Slower", "🐇 Faster"], ["🐇 Faster", "♪ Listen"]]) {
      eq(says(), now);
      button.click();
      await sleep(300);
      button.click(); // once more from the start: the speed stays
      eq(says(), now);
      for (let i = 0; i < 300 && button.getAttribute("aria-pressed") === "true"; i++) await sleep(100);
      const played = callsOf("playNote").slice(-total);
      gaps.push(played[1].when - played[0].when);
      eq(says(), next);
    }
    assert(gaps[1] > gaps[0] * 1.4 && gaps[2] < gaps[0] * 0.8, gaps.join());
    button.click();
    for (let i = 0; i < 300 && button.getAttribute("aria-pressed") === "true"; i++) await sleep(100);
    eq([says(), button.getAttribute("aria-label")], ["🐢 Slower", "Listen: Slower"]);
    $("#song-mary").click();
    eq([says(), button.getAttribute("aria-label")], ["♪ Listen", null], "a new song, its own speed");
    $("#rhythm-thomnam").click();
    button.click();
    for (let i = 0; i < 300 && button.getAttribute("aria-pressed") === "true"; i++) await sleep(100);
    eq(says(), "🐢 Slower", "rhythms too");
    $("#song-frogs").click();
    app.lesson.pace = 0.4; // how fast the child plays: a round keeps it, and it isn't Listen's speed
    $("#keyboard .key.guide").click();
    eq([app.lesson.index, says()], [1, "♪ Listen"]);
  });

  test("🙋 My name's tune: tap the letters, take one off, then play it on the glowing keys", () => {
    const tile = (l) => $$(".name-keys button").find((b) => b.textContent === l);
    const letters = () => $$("#lesson-notes .lesson-note").map((c) => c.textContent).join("");
    $("#name").click();
    eq([$("#name").getAttribute("aria-pressed"), $$(".name-keys button").length, $("#name-play").disabled, $("#name-off").disabled], ["true", 26, true, true]);
    $("#lesson-listen").click();
    assert(/letters first/.test($("#lesson-status").textContent), "nothing to play yet");
    for (const l of "DIYAA") tile(l).click();
    $("#name-off").click();
    eq([letters(), $("#name-play").disabled, $$("#keyboard .key.guide").length], ["DIYA", false, 0]);
    $("#name-play").click();
    eq([app.lesson.kind, $("#lesson-title").textContent, $("#name").getAttribute("aria-pressed")], ["song", "🙋 DIYA", "true"]);
    for (let k = 0; k < 4; k++) {
      eq($$("#keyboard .key.guide").length, 1, "the next key glows");
      $("#keyboard .key.guide").click();
    }
    assert(app.lesson.done, "played to the end");
    $("#lesson-heart").click();
    eq([app.lesson.byHeart, app.lesson.piece.title], [true, "🙋 DIYA"], "by heart, too");
    $("#lesson-restart").click();
    eq([app.lesson.piece.title, app.lesson.index], ["🙋 DIYA", 0]);
    $("#name").click();
    eq([letters(), app.lesson.letters.length], ["", 0], "nothing is kept");
    for (let k = 0; k < 14; k++) tile("Z").click();
    eq(letters(), "Z".repeat(10));
    $("#lesson-restart").click();
    eq(letters(), "", "New tune");
    $("#lesson-stop").click();
  });

  test("🧺 My own words: pick fruit, take one off, then play the beat on the glowing pads", () => {
    const word = (w) => $$(".larder button").find((b) => b.textContent.includes(w));
    const chips = () => $$("#lesson-notes .lesson-note").map((c) => c.textContent);
    $("#rhythm-mix").click();
    eq([$("#rhythm-mix").getAttribute("aria-pressed"), $("#mix-play").disabled, $("#mix-off").disabled], ["true", true, true]);
    $("#lesson-listen").click();
    assert(/words first/.test($("#lesson-status").textContent), "nothing to play yet");
    for (const w of ["mango", "banana", "corn"]) word(w).click();
    assert(/Say it: corn!/.test($("#lesson-status").textContent), $("#lesson-status").textContent);
    $("#mix-off").click();
    eq([chips(), $("#mix-play").disabled, $$("#drums .pad.guide").length], [["man –", "go –", "ba", "na –", "na"], false, 0]);
    $("#mix-play").click();
    eq([app.lesson.kind, $("#lesson-title").textContent, $("#rhythm-mix").getAttribute("aria-pressed")], ["rhythm", "🧺 🥭🍌", "true"]);
    assert(/^Say “man”! Stroke 1 of 5: /.test($("#lesson-status").textContent), $("#lesson-status").textContent);
    while (!app.lesson.done) $("#drums .pad.guide").click();
    $("#lesson-heart").click();
    eq([app.lesson.byHeart, $("#lesson-title").textContent], [true, "🧺 🥭🍌"], "by heart, too");
    $("#rhythm-mix").click();
    eq(app.lesson.picked.length, 0, "nothing is kept");
    for (let k = 0; k < 9; k++) word("watermelon").click();
    eq(chips().length, 24, "a full basket");
    const strip = $("#lesson-notes"), last = $$("#lesson-notes .lesson-note").pop();
    assert(last.getBoundingClientRect().right <= strip.getBoundingClientRect().right + 1, "the newest word is in sight");
    $("#lesson-restart").click();
    eq(chips().length, 0, "New beat");
    $("#lesson-stop").click();
  });

  test("🍉 a rhythm made of words: a syllable on every stroke, and the word to say with the next one", () => {
    $("#rhythm-fruit").click();
    const chips = () => $$("#lesson-notes .lesson-note").map((c) => c.textContent);
    eq(chips().slice(0, 6), ["wa", "ter", "me", "lon", "man –", "go –"]);
    assert(/^Say “wa”! Stroke 1 of 23: /.test($("#lesson-status").textContent), $("#lesson-status").textContent);
    $("#drums .pad.guide").click();
    assert(/^Say “ter”!/.test($("#lesson-status").textContent), "and on to the next");
    while (!app.lesson.done) $("#drums .pad.guide").click();
    $("#lesson-heart").click();
    assert(chips().slice(1).every((c) => c.startsWith("?")) && !/Say “ter”/.test($("#lesson-status").textContent), "by heart, the words are hidden, too");
    $("#rhythm-stomp").click();
    assert(/^Stroke 1 of/.test($("#lesson-status").textContent), "the others are as they were");
    $("#climb").click();
    assert(/New game$/.test($("#lesson-restart").textContent), "an ear game starts a new game");
    $("#lesson-stop").click();
  });

  test("From the top restarts the lesson", () => {
    fresh();
    $("#song-ode").click();
    keys()[4].click();
    keys()[4].click();
    eq(app.lesson.index, 2);
    $("#lesson-restart").click();
    eq(app.lesson.index, 0);
  });

  test("Advanced is easy to spot: ADV tags on what it adds, and jump buttons that keep the address", () => {
    fresh();
    eq(visible("#adv-jumps .chip").length, 0, "no jump buttons in Standard");
    const before = location.href;
    $("#layout-advanced").click();
    eq(visible("#adv-jumps .chip").map((b) => b.textContent), ["4 more knobs ↓", "Beat maker ↓"]);
    const tagged = $$(".panel.adv-only, .knob-wrap.adv-only").filter((n) => n.offsetParent !== null);
    assert(tagged.length >= 5, "beat maker + 4 knobs tagged: " + tagged.length);
    eq(getComputedStyle(tagged[0], "::after").content, '"ADV"');
    assert($("#layout-note").textContent.includes("ADV"));
    $("#jump-groove").click();
    $("#jump-knobs").click();
    eq(location.href, before, "jumping never changes the address");
  });

  test("the songs and the drums can be seen from the piano: two buttons under the keys go there and keep the address", () => {
    fresh();
    const before = location.href;
    for (const [button, title] of [["#jump-learn", "#learn-title"], ["#jump-drums", "#drums-title"]]) {
      const at = $(button).getBoundingClientRect().top;
      assert(at > $("#keyboard").getBoundingClientRect().bottom && at < $(".sound-title").getBoundingClientRect().top, button + " is right under the keys");
      let went = null;
      $(title).scrollIntoView = () => { went = title; };
      $(button).click();
      delete $(title).scrollIntoView;
      eq(went, title);
    }
    eq(location.href, before);
  });

  /* ---------- v3: learn a mridangam rhythm ---------- */

  const pad = (id) => $("#pad-" + id);
  const glowingPads = () => $$("#drums .pad.guide").map((p) => p.id);

  test("choosing a rhythm switches to the mridangam and makes the first pad glow", () => {
    fresh();
    eq($$("#rhythms .chip").map((b) => b.textContent), L.RHYTHMS.flatMap((r) => [`${r.emoji} ${r.title}`, ...(r.id === "fruit" ? ["🧺 My own words"] : [])]));
    eq($$("#rhythms .chips-group").map((g) => g.textContent), ["Drums", "Mridangam"]);
    eq($$("#songs .chip").map((b) => b.textContent), L.SONGS.map((x) => `${x.emoji} ${x.title}`));
    $("#rhythm-tdtn1").click();
    eq(app.state.kit, "mridangam");
    assert(!$("#lesson").hidden);
    eq($("#lesson-title").textContent, "Tha Dhi Thom Nam");
    eq($$("#lesson-notes .lesson-note").length, 16);
    eq($$("#lesson-notes .lesson-note").slice(0, 4).map((n) => n.textContent), ["Tha", "Dhi", "Thom", "Nam"]);
    eq(glowingPads(), ["pad-tha"]);
    eq($$("#keyboard .key.guide").length, 0, "no key glows in a rhythm lesson");
    eq($("#lesson-status").textContent, "Stroke 1 of 16: Tha (slap, computer key 2).");
    eq($("#rhythm-tdtn1").getAttribute("aria-pressed"), "true");
    eq($$("#songs [aria-pressed=true]").length, 0);
  });

  test("a rhythm on the ordinary drums: its own kit, and the strokes are called by their sound", () => {
    fresh();
    app.setKit && app.setKit("mridangam");
    $("#rhythm-stomp").click();
    eq(app.state.kit, "drums");
    eq($$("#lesson-notes .lesson-note").slice(0, 3).map((n) => n.textContent), ["boom", "boom", "clap –"]);
    eq($("#lesson-status").textContent, "Stroke 1 of 12: boom (Kick, computer key 1).");
    key("keydown", "Digit2");
    key("keyup", "Digit2");
    eq($("#lesson-status").textContent, "Almost! That was tak; the glowing pad is boom. Try again.");
    for (let i = 0; i < 12; i++) {
      const c = "Digit" + (glowingPads()[0] === "pad-kick" ? 1 : 4);
      key("keydown", c);
      key("keyup", c);
    }
    assert(/You played all 12 strokes/.test($("#lesson-status").textContent), $("#lesson-status").textContent);
  });

  test("a wrong pad says which stroke it was; the right one moves the glow on", () => {
    fresh();
    $("#rhythm-tdtn1").click();
    key("keydown", "Digit1");
    key("keyup", "Digit1");
    eq($("#lesson-status").textContent, "Almost! That was Thom; the glowing pad is Tha. Try again.");
    eq(glowingPads(), ["pad-tha"]);
    key("keydown", "Digit2");
    key("keyup", "Digit2");
    eq(glowingPads(), ["pad-dhi"]);
    eq($$("#lesson-notes .done").length, 1);
    eq(callsOf("drum").map((c) => c.id), ["thom", "tha"], "every hit still sounds");
  });

  test("play a whole rhythm by tapping the glowing pads", () => {
    fresh();
    $("#rhythm-adi").click();
    const n = L.parseRhythm(L.rhythmById("adi").strokes).length;
    for (let i = 0; i < n; i++) {
      const g = $("#drums .pad.guide");
      assert(g, "a pad glows at stroke " + (i + 1));
      pointer("pointerdown", g, center(g));
    }
    assert(app.lesson.done);
    eq(glowingPads(), []);
    assert($("#lesson-status").textContent.startsWith(`👏 You played all ${n} strokes!`), $("#lesson-status").textContent);
    eq($$("#lesson-notes .lesson-note")[0].textContent, "Thom –");
  });

  test("piano keys don't count as strokes, and a song lesson ignores the pads", () => {
    fresh();
    $("#rhythm-thomnam").click();
    key("keydown", "KeyA");
    key("keyup", "KeyA");
    eq(app.lesson.index, 0);
    eq(app.lesson.mistakes, 0);
    $("#song-sarali1").click();
    eq($$("#rhythms [aria-pressed=true]").length, 0);
    eq(glowingPads(), []);
    key("keydown", "Digit1");
    key("keyup", "Digit1");
    eq(app.lesson.index, 0);
    eq(app.lesson.mistakes, 0);
  });

  test("switching to the drum kit says how to play along; the glow comes back on Mridangam", () => {
    fresh();
    $("#rhythm-tdtn1").click();
    $("#kit-drums").click();
    assert($("#lesson-status").textContent.endsWith("Switch the drums to Mridangam to play along."), $("#lesson-status").textContent);
    key("keydown", "Digit2"); // the snare now, not tha
    key("keyup", "Digit2");
    eq(app.lesson.index, 0);
    $("#kit-mridangam").click();
    eq(glowingPads(), ["pad-tha"]);
  });

  test("Listen plays the rhythm on the mridangam at its own speed, and Done stops it", async () => {
    fresh();
    const r = L.rhythmById("tdtn2");
    $("#rhythm-tdtn2").click();
    $("#lesson-listen").click();
    await sleep(1500);
    const early = callsOf("drum");
    assert(early.length >= 3, "some strokes so far: " + early.length);
    eq(early.slice(0, 4).map((c) => c.id), ["tha", "dhi", "thom", "nam"].slice(0, Math.min(4, early.length)));
    const gap = early[1].when - early[0].when;
    assert(Math.abs(gap - 60 / r.bpm / 2) < 0.001, "second speed: two strokes a beat, gap " + gap);
    $("#lesson-stop").click();
    const n = callsOf("drum").length;
    await sleep(3000);
    eq(callsOf("drum").length, n, "nothing more after Done");
    eq(glowingPads(), []);
  });

  test("From the top restarts; Listen plays every stroke once, then lets go of the button", async () => {
    fresh();
    $("#rhythm-thomnam").click();
    pointer("pointerdown", pad("thom"), center(pad("thom")));
    eq(app.lesson.index, 1);
    $("#lesson-restart").click();
    eq(app.lesson.index, 0);
    $("#lesson-listen").click();
    await sleep(14000);
    eq(callsOf("drum").map((c) => c.id).slice(1), L.parseRhythm(L.rhythmById("thomnam").strokes).map((s) => s.drum));
    eq($("#lesson-listen").getAttribute("aria-pressed"), "false");
  });

  test("real engine: a fast mridangam rhythm renders cleanly", async () => {
    const r = await render(2, (e) => {
      for (const n of L.rhythmTimeline(L.parseRhythm(L.rhythmById("tdtn2").strokes), 140, 2)) if (n.at < 1.5) e.drum(n.drum, n.at);
    });
    assert(r.finite);
    assert(r.peak(r.slice(0, 1.5)) > 0.05);
    assert(r.peak(r.data) <= 0.95);
  });

  /* ---------- v2: beat maker ---------- */

  test("beat grid: tap a square to add a hit to every bar; it previews the sound", () => {
    fresh();
    $("#layout-advanced").click();
    $("#step-snare-4").click();
    eq($("#step-snare-4").getAttribute("aria-pressed"), "true");
    eq(callsOf("drum").map((c) => c.id), ["snare"], "preview");
    eq(app.loop.events.length, 2);
    assert(!$("#loop-play").disabled, "something to play now");
    $("#step-snare-4").click();
    eq($("#step-snare-4").getAttribute("aria-pressed"), "false");
    eq(app.loop.events.length, 0);
  });

  test("Give me a beat: fills the squares and plays; the next tap brings another; Mridangam has its own", () => {
    fresh();
    $("#layout-advanced").click();
    const lit = () => $$("#grid .cell[aria-pressed=true]").map((c) => c.id);
    $("#give-beat").click();
    const one = lit();
    assert(one.length > 4 && one.every((id) => /kick|snare|hat|clap/.test(id)), one.join(" "));
    assert(L.isRunning(app.loop), "it plays at once");
    assert(/it's yours/.test($("#groove-status").textContent), $("#groove-status").textContent);
    $("#give-beat").click();
    assert(lit().join() !== one.join(), "another one");
    $("#kit-mridangam").click();
    const drums = lit();
    $("#give-beat").click();
    assert(lit().some((id) => /thom|nam/.test(id)), "strokes");
    eq(lit().filter((id) => drums.includes(id)), drums, "and the drums stay");
    $("#loop-clear").click();
    eq(lit(), []);
  });

  test("beat grid plays on time, and the playhead walks the steps", async () => {
    fresh();
    $("#layout-advanced").click();
    $("#step-kick-0").click();
    $("#step-hat-2").click();
    mark = fake.calls.length;
    $("#loop-play").click();
    const start = app.loop.startedAt;
    await sleep(app.loop.len * 1000 + 50);
    const step = L.stepSeconds();
    const hits = callsOf("drum").map((c) => [c.id, Math.round((c.when - start) / step)]);
    eq(hits.slice(0, 4), [["kick", 0], ["hat", 2], ["kick", 16], ["hat", 18]]);
    eq($$("#grid .cell.now").length, L.DRUMS.length, "one column lit");
    $("#loop-stop").click();
    eq($$("#grid .cell.now").length, 0);
    $("#loop-clear").click();
    eq($$("#grid .cell[aria-pressed=true]").length, 0, "Clear empties the grid too");
  });

  test("tempo slider: 60 to 160, updates the loop, the label, the tips and the engine", () => {
    fresh();
    $("#layout-advanced").click();
    const t = $("#tempo");
    eq(t.getAttribute("aria-valuenow"), "96");
    key("keydown", "", { key: "End", target: t });
    eq(t.getAttribute("aria-valuenow"), "160");
    eq($("#tempo-value").textContent, "160");
    eq($(".bpm-now").textContent, "160");
    near(app.loop.len, 3, 1e-9);
    eq(callsOf("setTempo").pop().bpm, 160);
    key("keydown", "", { key: "Home", target: t });
    eq(t.getAttribute("aria-valuetext"), "60 beats a minute");
  });

  test("tempo and loop length are locked while the loop plays, with a note why", () => {
    fresh();
    $("#layout-advanced").click();
    $("#step-kick-0").click();
    $("#loop-play").click();
    key("keydown", "", { key: "End", target: $("#tempo") });
    eq($("#tempo").getAttribute("aria-valuenow"), "96");
    eq($("#groove-status").textContent, "Stop the loop to change the tempo.");
    $("#bars-4").click();
    eq(app.loop.cfg.bars, 2);
    eq($("#groove-status").textContent, "Stop the loop to change its length.");
    $("#loop-stop").click();
  });

  test("loop length: 1, 2 or 4 bars, with the right number of beat dots", () => {
    fresh();
    $("#layout-advanced").click();
    $("#step-kick-0").click();
    $("#bars-4").click();
    eq($("#bars-4").getAttribute("aria-pressed"), "true");
    eq($$("#loop-beats .beat").length, 16);
    eq(app.loop.events.length, 4, "grid hit in all 4 bars");
    $("#bars-1").click();
    eq($$("#loop-beats .beat").length, 4);
    eq(app.loop.events.length, 1);
  });

  test("metronome ticks while the loop plays, even when not recording", async () => {
    fresh();
    $("#layout-advanced").click();
    $("#step-hat-0").click();
    $("#metronome").click();
    eq($("#metronome").getAttribute("aria-pressed"), "true");
    $("#loop-play").click();
    await sleep(1400);
    assert(callsOf("click").length >= 2, "ticks: " + callsOf("click").length);
    $("#loop-stop").click();
  });

  test("reset puts everything back to the standard start", () => {
    app.reset();
    eq(app.state.layout, "standard");
    eq(app.loop.cfg.bpm, 96);
    eq(app.loop.cfg.bars, 2);
    eq($("#tempo").getAttribute("aria-valuenow"), "96");
    eq(app.state.kit, "drums");
    eq(app.lesson, null);
  });

  /* ---------- v2: the real engine's new instruments ---------- */

  for (const inst of L.VOICES) {
    test(`real engine: the ${inst} sounds, then goes quiet after release`, async () => {
      const r = await render(2.5, (e) => {
        e.setKnob("fade", 0);
        e.playNote(67, inst, 0, 0.6);
      });
      assert(r.finite, "no NaN");
      assert(r.peak(r.slice(0.1, 0.5)) > 0.03, "audible: " + r.peak(r.slice(0.1, 0.5)));
      assert(r.peak(r.slice(1.6, 2.5)) < 0.003, "quiet after: " + r.peak(r.slice(1.6, 2.5)));
    });
  }

  test("real engine: flute and harmonium hold a long note; veena and piano fade by themselves", async () => {
    const level = async (inst) => {
      const r = await render(3, (e) => e.playNote(62, inst, 0, 2.8));
      return r.peak(r.slice(2.2, 2.6)) / r.peak(r.slice(0.1, 0.5));
    };
    assert((await level("flute")) > 0.6, "flute holds");
    assert((await level("harmonium")) > 0.6, "harmonium holds");
    assert((await level("veena")) < 0.35, "veena fades");
    assert((await level("piano")) < 0.35, "piano fades");
    assert((await level("choir")) > 0.6, "robo choir holds");
    assert((await level("glass")) < 0.35, "glass garden rings out");
    assert((await level("bubble")) < 0.2, "bubble bass bloops and stops");
  });

  test("real engine: an unknown instrument plays as piano instead of breaking", async () => {
    const r = await render(1, (e) => e.playNote(60, "kazoo", 0, 0.5));
    assert(r.finite && r.peak(r.slice(0.05, 0.3)) > 0.03);
  });

  test("real engine: Fade in makes the start quieter than the middle", async () => {
    const r = await render(2, (e) => {
      e.setKnob("attack", 100);
      e.playNote(60, "harmonium", 0, 1.8);
    });
    assert(r.peak(r.slice(0, 0.1)) < r.peak(r.slice(1.2, 1.5)) * 0.3);
  });

  test("real engine: every instrument with all advanced knobs up never clips", async () => {
    // Kept light (two notes each, 1.5 s) so slower CI machines render it in time.
    const r = await render(1.5, (e) => {
      for (const k of L.KNOBS) e.setKnob(k.id, 100);
      for (const d of L.DRUMS) e.setDrumVolume(d.id, 100);
      L.VOICES.forEach((v, i) => {
        for (let n = 0; n < 2; n++) e.playNote(48 + i * 3 + n * 7, v, 0.02 * n, 1);
      });
      for (let t = 0; t < 1.2; t += 0.25) for (const d of L.DRUMS) e.drum(d.id, t);
      e.setTempo(160);
    });
    assert(r.finite);
    assert(r.peak(r.data) <= 0.95, "peak " + r.peak(r.data));
  });

  /* ---------- v4: Save my song ---------- */

  /** Press Save and catch the file instead of downloading it: its name, bytes and the status line. */
  async function saveAndCatch() {
    let blob = null;
    let link = null;
    const wrapped = URL.createObjectURL;
    URL.createObjectURL = function (obj) {
      blob = obj;
      return wrapped.apply(this, arguments);
    };
    const stop = (e) => {
      if (e.target.tagName === "A") {
        link = { download: e.target.download, href: e.target.href, inPage: document.contains(e.target) };
        e.preventDefault(); // the test keeps the file; a real tap hands it to the browser's downloads
      }
    };
    document.addEventListener("click", stop, true);
    try {
      $("#loop-save").click();
      eq($("#loop-save").disabled, true, "one save at a time");
      for (let i = 0; i < 20000 && $("#loop-save").disabled; i++) await sleep(1);
    } finally {
      URL.createObjectURL = wrapped;
      document.removeEventListener("click", stop, true);
    }
    const bytes = blob ? new Uint8Array(await holdClock(blob.arrayBuffer())) : null;
    return { blob, link, bytes, status: $("#loop-status").textContent };
  }

  function readWav(bytes) {
    const v = new DataView(bytes.buffer);
    const tag = (at) => String.fromCharCode(...bytes.slice(at, at + 4));
    const samples = new Int16Array(bytes.buffer.slice(44));
    const peakOf = (from, to) => samples.slice(from, to).reduce((m, x) => Math.max(m, Math.abs(x)), 0) / 32768;
    return {
      riff: tag(0), wave: tag(8), data: tag(36), format: v.getUint16(20, true), channels: v.getUint16(22, true),
      rate: v.getUint32(24, true), bits: v.getUint16(34, true), dataBytes: v.getUint32(40, true), samples, peakOf,
    };
  }

  test("Save waits for something to save", () => {
    fresh();
    assert($("#loop-save").disabled, "empty loop: nothing to save");
    $("#layout-advanced").click();
    $("#step-kick-0").click();
    assert(!$("#loop-save").disabled);
    $("#loop-clear").click();
    assert($("#loop-save").disabled);
  });

  test("Save makes a real WAV of the loop, twice round plus a tail, right here on the page", async () => {
    fresh();
    $("#layout-advanced").click();
    $("#step-kick-0").click();
    $("#step-snare-4").click();
    app.loop.events.push({ type: "note", midi: 67, voice: "glass", dur: 0.4, at: 1 });
    const plan = L.exportPlan(app.loop);
    eq(plan.passes, 2);
    const r = await saveAndCatch();
    assert(r.blob, "a file was made");
    eq(r.blob.type, "audio/wav");
    eq(r.link.download, "amuse-loop.wav");
    assert(r.link.href.startsWith("blob:" + location.origin) || r.link.href.startsWith("blob:"), r.link.href);
    assert(r.link.inPage, "the link is in the page while it's clicked (Safari needs that)");
    eq($$("a[download]").length, 0, "and gone afterwards");
    const w = readWav(r.bytes);
    eq([w.riff, w.wave, w.data, w.format, w.channels, w.rate, w.bits], ["RIFF", "WAVE", "data", 1, 1, 44100, 16]);
    eq(w.dataBytes, Math.ceil(plan.seconds * 44100) * 2);
    eq(w.samples.length, w.dataBytes / 2);
    const sec = (t) => Math.round(t * 44100);
    assert(w.peakOf(0, sec(0.3)) > 0.05, "the kick on beat 1");
    assert(w.peakOf(sec(app.loop.len), sec(app.loop.len + 0.3)) > 0.05, "and again on the second time round");
    assert(w.peakOf(0, w.samples.length) <= 0.951, "never clips");
    assert(w.peakOf(sec(plan.seconds - 0.3), w.samples.length) < 0.01, "fades out at the end");
    eq(r.status, `Saved amuse-loop.wav (${Math.round(plan.seconds)} seconds) to your downloads. It never left this device.`);
    eq(callsOf("playNote").length + callsOf("drum").length, 2, "saving plays nothing out loud (just the grid previews)");
  });

  test("the saved file uses your faders: a silent kick stays silent", async () => {
    fresh();
    $("#layout-advanced").click();
    $("#step-kick-0").click();
    key("keydown", "", { key: "Home", target: $("#fader-kick") });
    eq(app.state.faders.kick, 0);
    const w = readWav((await saveAndCatch()).bytes);
    assert(w.peakOf(0, w.samples.length) < 0.001, "silent: " + w.peakOf(0, w.samples.length));
  });

  /* ---------- Privacy: run last, after everything has been played ---------- */

  test("PRIVACY: nothing was stored, sent, loaded, recorded or put in the address bar", async () => {
    app.reset();
    const spy = window.__spy;
    // The only thing allowed: Save my song made WAV files and clicked their download links.
    const saved = (c) => (c.what === "createObjectURL" && c.detail === "audio/wav") || (c.what === "a.click" && c.detail === "");
    assert(spy.calls.some(saved), "the save test ran");
    eq(spy.calls.filter((c) => !saved(c)), [], "storage, network or microphone APIs were used");
    eq(spy.errors, [], "page errors");
    eq(location.href, spy.start.href, "URL changed");
    eq(history.length, spy.start.historyLength, "history changed");
    const resources = performance.getEntriesByType("resource").map((r) => r.name);
    for (const url of resources) assert(url.startsWith("file:") || url.startsWith(location.origin), "loaded " + url);
  });

  test("PRIVACY: storage is empty and there is no way to type anything", async () => {
    window.__spy.pause();
    eq(window.__spy.calls.length, window.__spy.paused, "no storage use before this check");
    eq(document.cookie, "", "cookies");
    eq(localStorage.length, 0, "localStorage");
    eq(sessionStorage.length, 0, "sessionStorage");
    if (indexedDB.databases) {
      const dbs = await Promise.race([holdClock(indexedDB.databases()), sleep(1000).then(() => null)]);
      if (dbs) eq(dbs.length, 0, "IndexedDB");
    }
    eq($$("input, textarea, select, form, iframe, audio, video, [contenteditable]").length, 0, "places to type or media");
  });

  /* ---------- Runner ---------- */

  async function runAll() {
    const out = document.getElementById("results");
    const results = [];
    for (const t of tests) {
      const started = Date.now();
      try {
        await t.fn();
        results.push({ name: t.name, ok: true, ms: Date.now() - started });
      } catch (e) {
        results.push({ name: t.name, ok: false, error: String((e && e.message) || e) });
      }
      out.textContent = JSON.stringify(results, null, 1);
    }
    out.dataset.status = results.every((r) => r.ok) ? "pass" : "fail";
  }

  runAll();
})();
