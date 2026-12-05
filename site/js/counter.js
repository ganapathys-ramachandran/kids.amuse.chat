// Level counter: tells GoatCounter "someone opened Level 3" (or "someone graduated"), so we can see
// which levels kids use, in the AI and Coding lessons. Decided with the site owner on 2026-12-05.
//
// What is sent: one fixed path from the list below, as the same kind of no-cookie image request as the
// page's visit-counter pixel, with no referrer. Never answers, never anything a child chose inside a
// lesson, never ids. Each path at most once per page load. Any node not in the list sends nothing.
(function (root) {
  "use strict";

  const COUNT_URL = "https://amusechat.goatcounter.com/count";
  const AI_LEVELS = 12; // AI lesson: level hubs "level2".."level12" (Level 1 is the page itself)
  const CODING_LEVELS = 3; // Coding lesson: level hubs "code1".."code3"

  // Chat node id -> fixed counter path. Node ids are unique across lessons.
  const PATHS = (() => {
    const paths = Object.create(null);
    for (let n = 2; n <= AI_LEVELS; n++) paths[`level${n}`] = `/study/ai/level${n}`;
    paths.l12grad = "/study/ai/graduated";
    for (let n = 1; n <= CODING_LEVELS; n++) paths[`code${n}`] = `/study/coding/level${n}`;
    return Object.freeze(paths);
  })();

  const pathFor = (id) => (typeof id === "string" && Object.prototype.hasOwnProperty.call(PATHS, id) ? PATHS[id] : null);
  const urlFor = (path) => `${COUNT_URL}?p=${path}`;

  // send(url) does the request; it's swapped for a recorder in tests.
  function createCounter(send) {
    const sent = new Set();
    return {
      seen(id) {
        const path = pathFor(id);
        if (!path || sent.has(path)) return null;
        sent.add(path);
        try {
          send(urlFor(path));
        } catch (e) {
          // Counting must never break the chat.
        }
        return path;
      },
    };
  }

  // The browser request: a detached 1x1 image, exactly like the no-JS pixel. No cookies are set by
  // GoatCounter, and no referrer is sent.
  function imageSend(url) {
    const img = new root.Image(1, 1);
    img.referrerPolicy = "no-referrer";
    img.src = url;
  }

  const api = { COUNT_URL, PATHS, pathFor, urlFor, createCounter };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.IdlyCount = Object.assign({}, api, createCounter(imageSend));
})(typeof window !== "undefined" ? window : undefined);
