// A voice for letters and words, in Magic pencil and the language lessons. It is a voice that is already inside the phone or computer.
// A voice that works over the internet would send the words away, so those are never used. No voice for a language: no sound.
(function (root) {
  "use strict";
  const CLEAR = /samantha|karen|daniel|rishi|tara|m[oó]nica|thomas|am[eé]lie|audrey|marie|paulina|anna|lekha|vani|tingting|meijia|google|microsoft/i;
  const HUMAN = /siri|natural|neural|enhanced|premium/i; // the ones that sound most like a person (user, 2026-12-31: the old one "wasn't sounding human")
  // Some computers list joke voices (bells, bubbles, a whisper) before the clear ones.
  const SILLY = /albert|bad news|bahh|bells|boing|bubbles|cellos|fred|good news|jester|junior|organ|ralph|superstar|trinoids|whisper|wobble|zarvox|grandma|grandpa|rocko/i;
  const HOME = { en: "en-us", es: "es-es", de: "de-de", fr: "fr-fr", zh: "zh-cn", ta: "ta-in", hi: "hi-in" };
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
    let heard = false; // has this page made a sound yet?
    let batch = []; // what was asked for last; kept, or some browsers forget it half way through a word
    let asked = false; // is the first sound still waiting for a finger?
    let tried = 0;
    let late = null;
    let hush = null; // kept, as batch is
    // Sanskrit has hardly any voices. A Hindi one says its letters well, but drops the last “a” of its words: letters only.
    const voiceFor = (lang, letter) => {
      if (!able) return null;
      const voices = synth.getVoices();
      return pick(voices, lang) || (lang === "sa" && letter ? pick(voices, "hi") : null);
    };
    function stop() {
      clearTimeout(late);
      batch = [];
      asked = false;
      if (able && (synth.speaking || synth.pending)) synth.cancel();
    }
    function utter(one) {
      const u = new win.SpeechSynthesisUtterance(one.text);
      u.voice = one.voice;
      u.lang = one.voice.lang;
      u.rate = 0.8;
      u.onstart = () => { heard = true; asked = false; one.begun = true; };
      one.u = u;
      synth.speak(u);
    }
    // Stopping one word and starting the next at once can lose the new one on an iPhone: if it never begins, ask once more.
    function again(mine) {
      clearTimeout(late);
      late = setTimeout(() => {
        if (batch !== mine || mine[0].begun) return;
        synth.cancel();
        late = setTimeout(() => { if (batch === mine) mine.forEach(utter); }, 100);
      }, 1200);
    }
    // An iPhone stays silent until a page has spoken during a finger's lift, a tap or a key, and it says nothing about it. So the first
    // sound waits for one of those, and for the next one if it still wasn't heard.
    function touched(e) {
      if (heard || synth.speaking || synth.pending || Date.now() - tried < 700) return;
      if (asked) batch.forEach(utter);
      else if (e.type === "click") warmUp();
      else return;
      tried = Date.now();
    }
    // Any tap will do to wake it: one letter with no volume, so that a first letter drawn in one long line isn't lost.
    function warmUp() {
      const voice = pick(synth.getVoices(), "en") || synth.getVoices().find((v) => v.localService === true);
      if (!voice) return;
      const u = new win.SpeechSynthesisUtterance("a");
      u.voice = voice;
      u.lang = voice.lang;
      u.volume = 0;
      u.onstart = () => { heard = true; };
      hush = u;
      synth.speak(u);
    }
    if (able && win.addEventListener) for (const kind of ["touchend", "click", "keyup"]) win.addEventListener(kind, touched);
    // Says it now, or after what is being said (wait).
    function say(text, lang, { letter = false, wait = false } = {}) {
      const voice = text ? voiceFor(lang, letter) : null;
      if (!voice) return false;
      const one = { text: letter ? text.toLowerCase() : text, voice }; // “A” can come out as “capital A”
      if (!wait) stop();
      batch.push(one);
      if (!heard) {
        asked = true;
        tried = 0;
        return true;
      }
      utter(one);
      if (batch[0] === one) again(batch);
      return true;
    }
    // Some browsers find their voices a moment after the page opens, and older iPhones never say when.
    function onVoices(go) {
      if (!able) return;
      if (synth.addEventListener) synth.addEventListener("voiceschanged", go);
      else synth.onvoiceschanged = go;
      if (!synth.getVoices().length) for (const ms of [300, 1000, 3000]) setTimeout(go, ms);
    }
    return {
      say, stop,
      can: (lang, letter) => voiceFor(lang, letter) !== null,
      onVoices,
    };
  }

  const api = { pick, spoken, speaker };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.AmuseVoice = api;
})(typeof window !== "undefined" ? window : undefined);
