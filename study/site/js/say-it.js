// 🔊 The language lessons say their letters and words (user, 2026-12-31: "so that they know how to pronounce"). Tap a word
// the lesson teaches and hear it. Only with a voice inside the device (shared/voice.js); without one, a word is just a word.
(function (root) {
  "use strict";
  const LANG = { tamil: "ta", hindi: "hi", sanskrit: "sa", spanish: "es", german: "de", french: "fr", mandarin: "zh" };
  const OWN = { ta: /[\u0b80-\u0bff]/, hi: /[\u0900-\u097f]/, sa: /[\u0900-\u097f]/, zh: /[\u4e00-\u9fff]/ };
  // One letter, with its vowel sign or dot if it has one: கா, க், ñ.
  const isLetter = (text) => /^.\p{M}*$/u.test(text);
  // Is this a word to say, or only something in bold? An ending (-ஐ) or a sum (க் + ஆ) isn't. Spanish, German and French look like
  // English, so there only a word with its sound beside it counts (taught).
  function sayable(text, lang, taught) {
    if (/^[-_]|[-_]$|[+=→]/.test(text)) return false;
    return OWN[lang] ? OWN[lang].test(text) && !/[A-Za-z]/.test(text) : Boolean(taught);
  }

  if (typeof module !== "undefined" && module.exports) {
    module.exports = { sayable, isLetter };
    return;
  }
  const voice = root.AmuseVoice.speaker(root);
  const lang = () => LANG[root.IdlyFlow.LESSON]; // the lesson's words load after this file
  const say = (text) => voice.say(text, lang(), { letter: isLetter(text) });
  const can = (text) => voice.can(lang(), isLetter(text));
  const made = (b, text) => {
    b.type = "button";
    b.dataset.say = text;
    b.addEventListener("click", () => say(text));
    show(b);
    return b;
  };
  const show = (b) => {
    const able = can(b.dataset.say);
    if (b.className === "say-it") b.disabled = !able;
    else b.hidden = !able;
  };
  // A word in the chat: itself a button.
  root.IdlyWord = (text, taught) => { // chat.js asks for each word in bold, and each example with its sound
    if (!sayable(text, lang(), taught)) return null;
    const b = document.createElement("button");
    b.className = "say-it";
    b.lang = lang();
    b.translate = false;
    b.textContent = text;
    return made(b, text);
  };
  // A 🔊 of its own, beside a word in a game.
  root.IdlySay = {
    say,
    button: (text) => {
      const b = document.createElement("button");
      b.className = "say-button";
      b.textContent = "🔊";
      b.setAttribute("aria-label", "Say it");
      return made(b, text);
    },
  };
  // Some browsers find their voices a moment after the page opens.
  voice.onVoices(() => { for (const b of document.querySelectorAll("[data-say]")) show(b); });
  document.addEventListener("visibilitychange", () => { if (document.hidden) voice.stop(); });
  root.addEventListener("pagehide", voice.stop);
})(typeof window !== "undefined" ? window : undefined);
