// Loaded BEFORE the site's scripts. Wraps every browser API that could store or send data, so the
// tests can prove the site never touches them. Calls still go through; they are only recorded.
(function () {
  "use strict";
  const calls = [];
  const errors = [];
  const record = (what, detail) => calls.push({ what, detail: String(detail == null ? "" : detail).slice(0, 200) });

  function wrapMethod(obj, name, label) {
    if (!obj || typeof obj[name] !== "function") return;
    const original = obj[name];
    obj[name] = function (...args) {
      record(label, args[0]);
      return original.apply(this, args);
    };
  }

  function wrapSetter(proto, prop, label) {
    const d = proto && Object.getOwnPropertyDescriptor(proto, prop);
    if (!d || !d.set) return;
    Object.defineProperty(proto, prop, {
      configurable: true,
      enumerable: d.enumerable,
      get: d.get,
      set(v) {
        record(label, v);
        d.set.call(this, v);
      },
    });
  }

  function wrapGetter(proto, prop, label) {
    const d = proto && Object.getOwnPropertyDescriptor(proto, prop);
    if (!d || !d.get) return;
    Object.defineProperty(proto, prop, {
      configurable: true,
      enumerable: d.enumerable,
      set: d.set,
      get() {
        record(label, "");
        return d.get.call(this);
      },
    });
  }

  function wrapConstructor(name) {
    const Original = window[name];
    if (typeof Original !== "function") return;
    window[name] = new Proxy(Original, {
      construct(target, args) {
        record(name, args[0]);
        return Reflect.construct(target, args);
      },
    });
  }

  // Storage: localStorage, sessionStorage, cookies, IndexedDB, Cache API
  for (const m of ["setItem", "getItem", "removeItem", "clear", "key"]) wrapMethod(Storage.prototype, m, "Storage." + m);
  wrapGetter(Window.prototype, "localStorage", "localStorage");
  wrapGetter(Window.prototype, "sessionStorage", "sessionStorage");
  wrapSetter(Document.prototype, "cookie", "cookie set");
  wrapGetter(Document.prototype, "cookie", "cookie read");
  if (window.indexedDB) wrapMethod(IDBFactory.prototype, "open", "indexedDB.open");
  if (window.caches) wrapMethod(CacheStorage.prototype, "open", "caches.open");

  // Network: fetch, XHR, beacons, sockets, event streams, workers, images, frames
  wrapMethod(window, "fetch", "fetch");
  wrapMethod(XMLHttpRequest.prototype, "open", "XMLHttpRequest");
  if (navigator.sendBeacon) wrapMethod(navigator, "sendBeacon", "sendBeacon");
  for (const c of ["WebSocket", "EventSource", "Worker", "SharedWorker", "Image", "BroadcastChannel"]) wrapConstructor(c);
  wrapSetter(HTMLImageElement.prototype, "src", "img.src");
  wrapSetter(HTMLScriptElement.prototype, "src", "script.src");
  wrapSetter(HTMLIFrameElement.prototype, "src", "iframe.src");
  wrapMethod(window, "open", "window.open");
  wrapMethod(window, "postMessage", "postMessage");

  // Files the page makes (only "Save my song" may, and only a WAV of the loop) and links it clicks
  if (window.URL && URL.createObjectURL) {
    const original = URL.createObjectURL;
    URL.createObjectURL = function (obj) {
      record("createObjectURL", obj && obj.type);
      return original.apply(this, arguments);
    };
  }
  wrapMethod(HTMLAnchorElement.prototype, "click", "a.click");

  // URL and history: data must never end up in the address bar
  wrapMethod(history, "pushState", "history.pushState");
  wrapMethod(history, "replaceState", "history.replaceState");

  // Microphone, camera, MIDI and audio loaded from elsewhere: the instrument must never ask for them.
  if (navigator.mediaDevices) {
    wrapMethod(navigator.mediaDevices, "getUserMedia", "getUserMedia");
    wrapMethod(navigator.mediaDevices, "getDisplayMedia", "getDisplayMedia");
    wrapMethod(navigator.mediaDevices, "enumerateDevices", "enumerateDevices");
  }
  if (navigator.requestMIDIAccess) wrapMethod(navigator, "requestMIDIAccess", "requestMIDIAccess");
  for (const c of ["MediaRecorder", "RTCPeerConnection"]) wrapConstructor(c);
  if (window.BaseAudioContext) {
    for (const m of ["decodeAudioData", "createMediaElementSource", "createMediaStreamSource", "createMediaStreamDestination"]) {
      for (const proto of [BaseAudioContext.prototype, AudioContext.prototype]) {
        if (Object.prototype.hasOwnProperty.call(proto, m)) wrapMethod(proto, m, "audio." + m);
      }
    }
  }
  if (window.AudioWorklet) wrapMethod(AudioWorklet.prototype, "addModule", "audioWorklet.addModule");

  // Anything that loads a resource and is added to the page later
  new MutationObserver((muts) => {
    for (const m of muts) {
      for (const n of m.addedNodes) {
        if (n.nodeType !== 1) continue;
        // Skip the harness's own <script> tags as the HTML parser reads them; watch everything after.
        if (document.readyState === "loading" && (n.parentNode === document.head || n.parentNode === document.body)) continue;
        for (const el of [n, ...n.querySelectorAll("img,script,iframe,link,object,embed,video,audio,source")]) {
          if (/^(IMG|SCRIPT|IFRAME|LINK|OBJECT|EMBED|VIDEO|AUDIO|SOURCE)$/.test(el.tagName)) record("added " + el.tagName, el.getAttribute("src") || el.getAttribute("href"));
        }
      }
    }
  }).observe(document.documentElement, { childList: true, subtree: true });

  window.addEventListener("error", (e) => errors.push(String(e.message || e)));
  window.addEventListener("unhandledrejection", (e) => errors.push("unhandled: " + String(e.reason)));

  window.__spy = {
    calls,
    errors,
    start: { href: location.href, historyLength: history.length },
    pause() {
      // The tests themselves read storage to verify it's empty; don't count those reads.
      this.paused = calls.length;
    },
  };
})();
