// Story reader: shows a story one page at a time, with ◀ ▶ (or swipe, or arrow keys), and 🔊 Read to me.
// Reading aloud tries to sound like a person telling a story, not a robot: it goes slowly, pauses
// between sentences and longer between pages, lifts questions and exclamations, softens whispers, and
// gives characters their own voices (a squeaky monkey, a deep lion: see "voices" in the story's Markdown)
// while the narrator stays calm. Only voices that run on the device are used (voice.localService), so the
// story text never goes to a speech server. Nothing is saved. Without JavaScript the story is one long page.
(function (root) {
  "use strict";

  // How each kind of character voice sounds (multiplies the narrator's pitch and speed).
  const CHARACTER = Object.freeze({
    squeaky: { pitch: 1.55, rate: 1.08 },
    high: { pitch: 1.3, rate: 1.04 },
    low: { pitch: 0.78, rate: 0.94 },
    deep: { pitch: 0.6, rate: 0.9 },
  });
  const NARRATOR = Object.freeze({ pitch: 1.0, rate: 0.85, slowRate: 0.68 });
  const PAUSE = Object.freeze({ part: 220, sentence: 650, page: 1500 }); // milliseconds

  // Split a paragraph into sentences, keeping closing quotes with their sentence.
  function splitSentences(text) {
    const out = String(text).trim().split(/(?<=[.!?…]["”’']?)\s+(?=["“‘']?[\p{Lu}\p{Lo}0-9])/u);
    return out.map((s) => s.trim()).filter(Boolean);
  }

  // "monkey=squeaky | crocodile=low" -> { monkey: "squeaky", crocodile: "low" }
  function parseVoices(text) {
    const out = {};
    for (const pair of String(text || "").split("|")) {
      const [name, kind] = pair.split("=").map((x) => (x || "").trim().toLowerCase());
      if (/^[\p{L}\p{M}]{2,20}$/u.test(name) && CHARACTER[kind]) out[name] = kind;
    }
    return out;
  }

  const PLURAL = /^(geese|children|people|mice)$|[^s]s$|கள்$/; // Tamil plurals end in -கள்
  const THEY = /\bthey\b|அவர்கள்|அவை/i;
  const HE_SHE = /\b(he|she)\b|அவன்|அவள்|அது/i;
  // "said the monkey" / "என்றது குரங்கு": words right after a quote that say who spoke.
  const FOLLOW_ON = /^\s*([a-z,]|,?\s*என்)/;
  const QUOTE = /["“”]/;

  // Who says what, for one paragraph. Quotes can run over several sentences. The speaker of a quote is
  // the character named next to it ("…" shouted the guards / the rabbit asked, "…"). For "…" he said,
  // it's the character the story mentioned most recently ("they" means a group, "he"/"she" one character).
  // A quote split by "she said," keeps its speaker. `recent` (names, most recent first) carries on
  // from paragraph to paragraph. Returns each sentence with its parts: { text, who } (who is
  // "narrator", a character's name, or "someone").
  function script(text, voices, recent = []) {
    const names = Object.keys(voices);
    const mentions = (chunk) => {
      const found = [];
      for (const name of names) {
        // English names match whole words; others (like Tamil) also match with endings (முதலையின்).
        const m = (/^[a-z]+$/.test(name) ? new RegExp(`\\b${name}s?\\b`, "i") : new RegExp(`(?<![\\p{L}\\p{M}])${name}`, "u")).exec(chunk);
        if (m) found.push([m.index, name]);
      }
      return found.sort((x, y) => x[0] - y[0]).map((x) => x[1]);
    };
    const remember = (name) => {
      if (!name) return;
      const k = recent.indexOf(name);
      if (k >= 0) recent.splice(k, 1);
      recent.unshift(name);
    };
    // Mark quoted characters, and find each quote's [start, end).
    const spans = [];
    let open = -1;
    for (let i = 0; i < text.length; i++) {
      const ch = text[i];
      if (ch === "“" || (ch === '"' && open < 0)) open = i;
      else if ((ch === "”" || ch === '"') && open >= 0) {
        spans.push({ start: open, end: i + 1 });
        open = -1;
      }
    }
    if (open >= 0) spans.push({ start: open, end: text.length });
    const ends = /[.!?…]/;
    let cursor = 0;
    spans.forEach((span, k) => {
      const before = text.slice(cursor, span.start);
      const sentenceStart = Math.max(...[".", "!", "?", "…"].map((c) => before.lastIndexOf(c))) + 1;
      const lead = before.slice(sentenceStart);
      for (const name of mentions(before.slice(0, sentenceStart))) remember(name);
      const nextStart = k + 1 < spans.length ? spans[k + 1].start : text.length;
      const after = text.slice(span.end, nextStart);
      // Only words that follow on ("…" said the monkey) can say who spoke, not the next sentence.
      const tail = FOLLOW_ON.test(after) ? after.split(ends)[0] : "";
      const prev = spans[k - 1];
      let who = mentions(tail)[0] || mentions(lead)[0] || "";
      if (!who && prev && k > 0 && !ends.test(text.slice(prev.end, span.start))) who = prev.who;
      if (!who) {
        const pron = THEY.test(tail + lead) ? "plural" : HE_SHE.test(tail + lead) ? "single" : "";
        who = recent.find((n) => (pron === "plural" ? PLURAL.test(n) : pron === "single" ? !PLURAL.test(n) : true)) || "";
      }
      span.who = who || "someone";
      for (const name of mentions(lead)) remember(name);
      remember(who);
      cursor = span.end;
    });
    for (const name of mentions(text.slice(cursor))) remember(name);
    // Cut into sentences, then each sentence into narrator and character parts.
    const out = [];
    let from = 0;
    for (const sentence of splitSentences(text)) {
      const at = text.indexOf(sentence, from);
      const stop = at + sentence.length;
      from = stop;
      const parts = [];
      let i = at;
      while (i < stop) {
        const span = spans.find((sp) => i >= sp.start && i < sp.end);
        const j = span ? Math.min(stop, span.end) : Math.min(stop, ...spans.filter((sp) => sp.start > i).map((sp) => sp.start), stop);
        const bit = text.slice(i, j).replace(/["“”]/g, "").replace(/^[\s,]+|[\s,]+$/g, "");
        if (/[\p{L}\p{N}]/u.test(bit)) parts.push({ text: bit, who: span ? span.who : "narrator" });
        i = j;
      }
      out.push({ text: sentence, parts });
    }
    return { sentences: out, recent };
  }

  // Pitch and speed for one part: characters sound like themselves; questions go up, exclamations
  // lift, whispers and "slowly" go soft and slow; the narrator varies a little so it never drones.
  function prosody(part, voices, slower, k = 0) {
    const base = { pitch: NARRATOR.pitch, rate: slower ? NARRATOR.slowRate : NARRATOR.rate, volume: 1 };
    const kind = part.who === "narrator" ? null : CHARACTER[voices[part.who]] || { pitch: 1.18, rate: 1.0 };
    if (kind) {
      base.pitch *= kind.pitch;
      base.rate *= kind.rate;
    } else {
      base.pitch *= [1, 1.04, 0.97, 1.02][k % 4]; // gentle ups and downs from sentence to sentence
    }
    const t = part.text;
    if (/\?\s*$/.test(t)) base.pitch *= 1.12;
    else if (/!\s*$/.test(t)) {
      base.pitch *= 1.1;
      base.rate *= 1.04;
    }
    if (/whisper|quietly|softly|slowly|very, very|கிசுகிசு|மெதுவாக/i.test(t)) {
      base.rate *= 0.85;
      base.volume = 0.75;
    }
    if (/^[A-Z !,.]{4,}$/.test(t.replace(/[^A-Za-z !,.]/g, ""))) base.volume = 1; // SPLASH! stays loud
    base.pitch = Math.max(0.1, Math.min(2, base.pitch));
    base.rate = Math.max(0.5, Math.min(1.4, base.rate));
    return base;
  }

  // The best voice on this device: on-device only, English; Indian English first; and among those,
  // the richer "enhanced"/"premium"/"natural" voices before the plain ones.
  function pickVoice(voices, language = "en") {
    const code = String(language).toLowerCase().split(/[-_]/)[0];
    const local = (voices || []).filter((v) => v && v.localService && new RegExp(`^${code}([-_]|$)`, "i").test(v.lang || ""));
    const lang = (v) => {
      const l = (v.lang || "").replace("_", "-").toLowerCase();
      return l.endsWith("-in") ? 0 : l === "en-gb" ? 1 : l === "en-us" ? 2 : 3; // Indian voices first
    };
    const rich = (v) => (/premium|enhanced|natural|neural/i.test(v.name || "") ? 0 : 1);
    local.sort((a, b) => lang(a) - lang(b) || rich(a) - rich(b) || Number(!!b.default) - Number(!!a.default));
    return local[0] || null;
  }

  function start(doc, synth, Utterance) {
    const main = doc.querySelector("main.story");
    const book = main && main.querySelector(".book");
    if (!book) return null;
    const voices = parseVoices(main.getAttribute("data-voices"));
    const lang = (doc.documentElement && doc.documentElement.lang) || "en";
    let ui = {};
    try {
      ui = JSON.parse(main.getAttribute("data-ui") || "{}");
    } catch (e) {
      ui = {};
    }
    const T = (key, fallback) => (typeof ui[key] === "string" && ui[key]) || fallback;
    const pages = [...book.querySelectorAll(".page")];
    const el = (tag, props) => Object.assign(doc.createElement(tag), props || {});
    // Sentences become spans, so the one being read can light up.
    const said = new Map(); // sentence span -> its parts (who says what)
    let recent = [];
    const sentences = pages.map((page) => {
      const list = [];
      for (const p of page.querySelectorAll("p")) {
        const plan = script(p.textContent, voices, recent);
        recent = plan.recent;
        p.replaceChildren();
        plan.sentences.forEach((t, k) => {
          const span = el("span", { className: "sentence", textContent: t.text });
          said.set(span, t.parts);
          list.push(span);
          p.append(span);
          if (k < plan.sentences.length - 1) p.append(" ");
        });
      }
      return list;
    });
    const every = sentences.flat();

    const back = el("button", { type: "button", className: "btn ghost", textContent: T("back", "◀ Back") });
    const next = el("button", { type: "button", className: "btn", textContent: T("next", "Next ▶") });
    const count = el("span", { className: "page-count" });
    const listen = el("button", { type: "button", className: "btn", textContent: T("read", "🔊 Read to me") });
    const slow = el("button", { type: "button", className: "btn ghost small", textContent: T("slower", "🐢 Slower") });
    const note = el("p", { className: "voice-note" });
    const tip = el("p", { className: "voice-tip", hidden: true, textContent: T("tip", "Tip for grown-ups: for a warmer voice, add an \"Enhanced\" voice for this language in your device's speech settings. It stays on the device.") });
    const bar = el("div", { className: "reader-bar" });
    const bar2 = el("div", { className: "reader-bar" });
    bar.append(back, count, next);
    bar2.append(listen, slow);
    book.after(bar, bar2, note, tip);
    main.classList.add("reading");

    let at = 0;
    let reading = false;
    let line = 0;
    let slower = false;
    let voice = null;
    let ticket = 0; // bumps whenever we stop, so stale "finished speaking" events and timers are ignored

    function show(n) {
      at = Math.max(0, Math.min(pages.length - 1, n));
      pages.forEach((p, k) => (p.hidden = k !== at));
      count.textContent = `${at + 1} / ${pages.length}`;
      back.disabled = at === 0;
      next.disabled = at === pages.length - 1;
      line = 0;
      light(-1);
    }
    function light(k) {
      const on = k >= 0 ? sentences[at][k] : null;
      for (const s of every) s.classList.toggle("said", s === on);
    }

    function stop() {
      ticket += 1;
      reading = false;
      if (synth) synth.cancel();
      listen.textContent = T("read", "🔊 Read to me");
      light(-1);
    }

    const later = (ms, fn) => {
      const mine = ticket;
      root.setTimeout(() => {
        if (mine === ticket && reading) fn();
      }, slower ? ms * 1.3 : ms);
    };

    // Say the parts of one sentence one after another, then call done.
    function say(list, k, done) {
      if (k >= list.length) return done();
      const mine = ticket;
      const part = list[k];
      const u = new Utterance(part.text);
      const p = prosody(part, voices, slower, line + at);
      u.voice = voice;
      u.lang = voice.lang;
      u.pitch = p.pitch;
      u.rate = p.rate;
      u.volume = p.volume;
      u.onend = () => {
        if (mine !== ticket) return;
        if (k + 1 < list.length) later(PAUSE.part, () => say(list, k + 1, done));
        else done();
      };
      u.onerror = () => {
        if (mine === ticket) stop();
      };
      synth.speak(u);
    }

    function speakNext() {
      if (!reading) return;
      const list = sentences[at];
      if (line >= list.length) {
        if (at < pages.length - 1) {
          later(PAUSE.page, () => {
            show(at + 1);
            speakNext();
          });
        } else {
          stop();
          note.textContent = T("theEnd", "The end! 🌟 Tap 🔊 to hear it again, or try the next story.");
        }
        return;
      }
      light(line);
      say(said.get(list[line]) || [], 0, () => {
        line += 1;
        if (line < list.length) later(PAUSE.sentence, speakNext);
        else speakNext();
      });
    }

    function read() {
      if (reading) {
        stop();
        return;
      }
      if (!voice) return;
      if (at === pages.length - 1 && line === 0 && note.textContent === T("theEnd", "The end! 🌟 Tap 🔊 to hear it again, or try the next story.")) show(0);
      reading = true;
      ticket += 1;
      synth.cancel();
      listen.textContent = T("pause", "⏸ Pause");
      note.textContent = "";
      speakNext();
    }

    function turn(n) {
      const was = reading;
      if (was) stop();
      show(n);
      if (was) read();
    }

    back.addEventListener("click", () => turn(at - 1));
    next.addEventListener("click", () => turn(at + 1));
    listen.addEventListener("click", read);
    slow.addEventListener("click", () => {
      slower = !slower;
      slow.textContent = slower ? T("normal", "🐇 Normal speed") : T("slower", "🐢 Slower");
      slow.setAttribute("aria-pressed", String(slower));
    });
    doc.addEventListener("keydown", (e) => {
      if (e.key === "ArrowRight") turn(at + 1);
      else if (e.key === "ArrowLeft") turn(at - 1);
    });
    let x0 = null;
    book.addEventListener("pointerdown", (e) => (x0 = e.clientX));
    book.addEventListener("pointerup", (e) => {
      if (x0 === null) return;
      const dx = e.clientX - x0;
      x0 = null;
      if (Math.abs(dx) > 60) turn(at + (dx < 0 ? 1 : -1));
    });
    doc.addEventListener("visibilitychange", () => {
      if (doc.hidden && reading) stop();
    });

    // Voices can arrive a moment after the page loads.
    function findVoice() {
      voice = synth && Utterance ? pickVoice(synth.getVoices(), lang) : null;
      listen.hidden = !voice;
      slow.hidden = !voice;
      tip.hidden = !voice || /premium|enhanced|natural|neural/i.test(voice.name || "");
      const none = T("noVoice", "This device has no reading voice turned on, so let's read it together! 📖");
      if (!voice && !note.textContent) note.textContent = none;
      else if (voice && note.textContent === none) note.textContent = "";
    }
    if (synth && typeof synth.addEventListener === "function") synth.addEventListener("voiceschanged", findVoice);
    findVoice();
    show(0);
    return { show, read, stop, page: () => at, reading: () => reading, voice: () => voice, pages: pages.length, voices };
  }

  const api = { CHARACTER, NARRATOR, PAUSE, splitSentences, parseVoices, script, prosody, pickVoice, start };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else if (root && root.document) {
    root.StoryReader = start(root.document, root.speechSynthesis || null, root.SpeechSynthesisUtterance || null);
  }
})(typeof window !== "undefined" ? window : undefined);
