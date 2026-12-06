// Chapter counter: tells GoatCounter "someone opened Chapter 3", "someone finished Chapter 3" or
// "someone solved Chapter 3's puzzle" or "someone found Chapter 3's secret", so we can see where kids
// stop and which paths they take. Decided with the site owner
// on 2026-12-05.
//
// Scalable: each lesson's flow declares what to count (COUNT_BASE, CHAPTERS, COUNT_EXTRA); this file
// turns that into a fixed table once, at page load. New chapters and new lessons need no change here.
//
// What is sent: one path from that table, as the same kind of no-cookie image request as the page's
// visit-counter pixel, with no referrer. Every path must match PATH_RX, e.g. /study/ai/level3/done.
// Never answers (right and wrong answers count the same), never ids. Each path at most once per page
// load. Anything not in the table sends nothing.
(function (root) {
  "use strict";

  const COUNT_URL = "https://amusechat.goatcounter.com/count";
  // /<part>/<lesson>/level<1-99>, optionally /done, /solved or /secret; or /<part>/<lesson>/graduated.
  const PATH_RX = /^\/[a-z]{2,20}\/[a-z][a-z0-9-]{1,30}\/(level[1-9][0-9]?(\/(done|solved|secret))?|graduated)$/;
  const BASE_RX = /^\/[a-z]{2,20}\/[a-z][a-z0-9-]{1,30}$/;
  const EXTRA_RX = /^graduated$/;
  // A chat node id, or "<node id>:solved" for a puzzle widget shown on that node.
  const EVENT_RX = /^[A-Za-z][A-Za-z0-9]{0,40}(:solved)?$/;

  const has = (obj, key) => !!obj && Object.prototype.hasOwnProperty.call(obj, key);

  // Build the table (event id -> fixed path) from a lesson's flow:
  //   COUNT_BASE:  "/study/ai"
  //   CHAPTERS:    [{ n, hub, ends: [node ids], solved: [node ids or "<node>:solved"], secrets: [node ids] }]
  //   COUNT_EXTRA: { "<node id>": "graduated" }
  // Anything malformed is left out (never sent), rather than breaking the chat.
  function buildTable(flow) {
    const table = Object.create(null);
    if (!flow || typeof flow.COUNT_BASE !== "string" || !BASE_RX.test(flow.COUNT_BASE) || !Array.isArray(flow.CHAPTERS)) {
      return Object.freeze(table);
    }
    const base = flow.COUNT_BASE;
    const isEvent = (id) => typeof id === "string" && EVENT_RX.test(id) && has(flow.FLOW, id.replace(/:solved$/, ""));
    const put = (id, path) => {
      if (isEvent(id) && PATH_RX.test(path) && !(id in table)) table[id] = path;
    };
    for (const ch of flow.CHAPTERS) {
      if (!ch || !Number.isInteger(ch.n) || ch.n < 1 || ch.n > 99) continue;
      put(ch.hub, `${base}/level${ch.n}`);
      for (const id of [].concat(ch.ends || [])) put(id, `${base}/level${ch.n}/done`);
      for (const id of [].concat(ch.solved || [])) put(id, `${base}/level${ch.n}/solved`);
      for (const id of [].concat(ch.secrets || [])) put(id, `${base}/level${ch.n}/secret`);
    }
    for (const [id, name] of Object.entries(flow.COUNT_EXTRA || {})) {
      if (typeof name === "string" && EXTRA_RX.test(name)) put(id, `${base}/${name}`);
    }
    return Object.freeze(table);
  }

  const urlFor = (path) => `${COUNT_URL}?p=${path}`;

  // send(url) does the request; it's swapped for a recorder in tests.
  function createCounter(send, table) {
    const sent = new Set();
    return {
      seen(id) {
        const path = typeof id === "string" && has(table, id) ? table[id] : null;
        if (!path || !PATH_RX.test(path) || sent.has(path)) return null;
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

  const api = { COUNT_URL, PATH_RX, buildTable, urlFor, createCounter };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else {
    const table = buildTable(root.IdlyFlow);
    root.IdlyCount = Object.assign({}, api, { table }, createCounter(imageSend, table));
  }
})(typeof window !== "undefined" ? window : undefined);
