// A voice for letters and words, in Magic pencil and the language lessons. It is a voice that is already inside the phone or computer.
// A voice that works over the internet would send the words away, so those are never used. No voice for a language: no sound.
(function (root) {
  "use strict";
  const CLEAR = /samantha|karen|daniel|rishi|tara|m[oó]nica|paulina|anna|lekha|vani|tingting|meijia|google|microsoft/i;
  const HUMAN = /siri|natural|neural|enhanced|premium/i; // the ones that sound most like a person (user, 2026-12-31: the old one "wasn't sounding human")
  // Some computers list joke voices (bells, bubbles, a whisper) before the clear ones.
  const SILLY = /albert|bad news|bahh|bells|boing|bubbles|cellos|fred|good news|jester|junior|organ|ralph|superstar|trinoids|whisper|wobble|zarvox|grandma|grandpa|rocko/i;
  const HOME = { en: "en-us", es: "es-es", de: "de-de", zh: "zh-cn", ta: "ta-in", hi: "hi-in" };
  const tag = (v) => String(v.lang).toLowerCase().replace(/_/g, "-"); // some phones write ta_IN

  // The clearest voice inside this device for a language, or null. Android's "zh-hk" is Cantonese, another language.
  function pick(voices, lang) {
    const mine = voices.filter((v) => v.localService === true && tag(v).split("-")[0] === lang && !/^zh-(hk|yue)/.test(tag(v)));
    const score = (v) => (SILLY.test(v.name) ? -8 : 0) + (HUMAN.test(`${v.name} ${v.voiceURI}`) ? 8 : 0) + (CLEAR.test(v.name) ? 4 : 0) + (tag(v) === HOME[lang] ? 2 : 0) + (v.default ? 1 : 0);
    return mine.reduce((best, v) => (!best || score(v) > score(best) ? v : best), null);
  }

  // What to say for each bit of a word or sentence. Half a word is no word: “phant” says “elephant”.
  function spoken(bits, text) {
    if (/[\u4e00-\u9fff]/.test(text)) return bits.slice(); // no spaces to go by
    let at = 0;
    return bits.map((bit) => {
      const from = text.indexOf(bit, at);
      if (from < 0) return bit;
      at = from + bit.length;
      const end = text.indexOf(" ", at);
      return text.slice(text.lastIndexOf(" ", from) + 1, end < 0 ? text.length : end);
    });
  }

  function speaker(win) {
    const synth = win.speechSynthesis;
    const able = Boolean(synth && win.SpeechSynthesisUtterance);
    let heard = false;
    let talking = null; // kept, or some browsers forget it half way through a word
    // Sanskrit has hardly any voices. A Hindi one says its letters well, but drops the last “a” of its words: letters only.
    const voiceFor = (lang, letter) => {
      if (!able) return null;
      const voices = synth.getVoices();
      return pick(voices, lang) || (lang === "sa" && letter ? pick(voices, "hi") : null);
    };
    function stop() {
      if (able && (synth.speaking || synth.pending)) synth.cancel();
    }
    // Says it now, or after what is being said (wait).
    function say(text, lang, { letter = false, wait = false } = {}) {
      const voice = text ? voiceFor(lang, letter) : null;
      if (!voice) return false;
      if (!wait) stop();
      const u = new win.SpeechSynthesisUtterance(letter ? text.toLowerCase() : text); // “A” can come out as “capital A”
      u.voice = voice;
      u.lang = voice.lang;
      u.rate = 0.8;
      u.onstart = () => { heard = true; };
      talking = u;
      synth.speak(talking);
      return true;
    }
    return {
      say, stop,
      can: (lang, letter) => voiceFor(lang, letter) !== null,
      heard: () => heard, // has this page made a sound yet? A phone keeps quiet until a finger has tapped and lifted
      onVoices: (go) => { if (able && synth.addEventListener) synth.addEventListener("voiceschanged", go); },
    };
  }

  const api = { pick, spoken, speaker };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.AmuseVoice = api;
})(typeof window !== "undefined" ? window : undefined);
