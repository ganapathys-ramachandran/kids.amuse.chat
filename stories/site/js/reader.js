// Story reader: shows a story one page at a time, with ◀ ▶ (or swipe, or arrow keys), and 🔊 Read to me,
// which reads each sentence aloud with the device's own voice and lights it up. Only voices that run on
// the device are used (voice.localService), so the story text never goes to a speech server. Nothing
// is saved. Without JavaScript the whole story simply shows as one long page.
(function (root) {
  "use strict";

  // Split a paragraph into sentences, keeping closing quotes with their sentence.
  function splitSentences(text) {
    const out = String(text).trim().split(/(?<=[.!?…]["”’']?)\s+(?=["“‘']?[A-Z0-9])/);
    return out.map((s) => s.trim()).filter(Boolean);
  }

  // The best voice on this device: on-device only, English, Indian English first.
  function pickVoice(voices) {
    const local = (voices || []).filter((v) => v && v.localService && /^en([-_]|$)/i.test(v.lang || ""));
    const rank = (v) => {
      const lang = (v.lang || "").replace("_", "-").toLowerCase();
      return lang === "en-in" ? 0 : lang === "en-gb" ? 1 : lang === "en-us" ? 2 : 3;
    };
    local.sort((a, b) => rank(a) - rank(b) || Number(!!b.default) - Number(!!a.default));
    return local[0] || null;
  }

  function start(doc, synth, Utterance) {
    const main = doc.querySelector("main.story");
    const book = main && main.querySelector(".book");
    if (!book) return null;
    const pages = [...book.querySelectorAll(".page")];
    const el = (tag, props) => Object.assign(doc.createElement(tag), props || {});
    // Sentences become spans, so the one being read can light up.
    const sentences = pages.map((page) => {
      const list = [];
      for (const p of page.querySelectorAll("p")) {
        const parts = splitSentences(p.textContent);
        p.replaceChildren();
        parts.forEach((t, k) => {
          const span = el("span", { className: "sentence", textContent: t });
          list.push(span);
          p.append(span);
          if (k < parts.length - 1) p.append(" ");
        });
      }
      return list;
    });

    const back = el("button", { type: "button", className: "btn ghost", textContent: "◀ Back" });
    const next = el("button", { type: "button", className: "btn", textContent: "Next ▶" });
    const count = el("span", { className: "page-count" });
    const listen = el("button", { type: "button", className: "btn", textContent: "🔊 Read to me" });
    const slow = el("button", { type: "button", className: "btn ghost small", textContent: "🐢 Slower" });
    const note = el("p", { className: "voice-note" });
    const bar = el("div", { className: "reader-bar" });
    const bar2 = el("div", { className: "reader-bar" });
    bar.append(back, count, next);
    bar2.append(listen, slow);
    book.after(bar, bar2, note);
    main.classList.add("reading");

    let at = 0;
    let reading = false;
    let line = 0;
    let slower = false;
    let voice = null;
    let ticket = 0; // bumps whenever we stop, so stale "finished speaking" events are ignored

    function show(n) {
      at = Math.max(0, Math.min(pages.length - 1, n));
      pages.forEach((p, k) => (p.hidden = k !== at));
      count.textContent = `${at + 1} / ${pages.length}`;
      back.disabled = at === 0;
      next.disabled = at === pages.length - 1;
      line = 0;
      light(-1);
    }
    const every = sentences.flat();
    function light(k) {
      const on = k >= 0 ? sentences[at][k] : null;
      for (const s of every) s.classList.toggle("said", s === on);
    }

    function stop() {
      ticket += 1;
      reading = false;
      if (synth) synth.cancel();
      listen.textContent = "🔊 Read to me";
      light(-1);
    }

    function speakNext() {
      if (!reading) return;
      const list = sentences[at];
      if (line >= list.length) {
        if (at < pages.length - 1) {
          const mine = ticket;
          root.setTimeout(() => {
            if (mine !== ticket || !reading) return;
            show(at + 1);
            speakNext();
          }, 700);
        } else {
          stop();
          note.textContent = "The end! 🌟 Tap 🔊 to hear it again, or try the next story.";
        }
        return;
      }
      const mine = ticket;
      const u = new Utterance(list[line].textContent);
      u.voice = voice;
      u.lang = voice.lang;
      u.rate = slower ? 0.75 : 0.95;
      u.pitch = 1.05;
      u.onend = () => {
        if (mine !== ticket) return;
        line += 1;
        speakNext();
      };
      u.onerror = () => {
        if (mine === ticket) stop();
      };
      light(line);
      synth.speak(u);
    }

    function read() {
      if (reading) {
        stop();
        return;
      }
      if (!voice) return;
      if (at === pages.length - 1 && line === 0 && note.textContent.startsWith("The end")) show(0);
      reading = true;
      ticket += 1;
      synth.cancel();
      listen.textContent = "⏸ Pause";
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
      slow.textContent = slower ? "🐇 Normal speed" : "🐢 Slower";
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
      voice = synth && Utterance ? pickVoice(synth.getVoices()) : null;
      listen.hidden = !voice;
      slow.hidden = !voice;
      if (!voice && !note.textContent) note.textContent = "This device has no reading voice turned on, so let's read it together! 📖";
      else if (voice && note.textContent.startsWith("This device")) note.textContent = "";
    }
    if (synth && typeof synth.addEventListener === "function") synth.addEventListener("voiceschanged", findVoice);
    findVoice();
    show(0);
    return { show, read, stop, page: () => at, reading: () => reading, voice: () => voice, pages: pages.length };
  }

  const api = { splitSentences, pickVoice, start };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else if (root && root.document) {
    root.StoryReader = start(root.document, root.speechSynthesis || null, root.SpeechSynthesisUtterance || null);
  }
})(typeof window !== "undefined" ? window : undefined);
