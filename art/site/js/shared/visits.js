// Shared by every part (study, music, games, home). Visit total for the footer, like blog.ganapathy.xyz: "👀 1,234 visits and counting".
// One GET of a fixed, public URL (GoatCounter's total for the whole amusechat site). Nothing about
// the visitor goes with it: no cookies, no referrer, nothing added to the URL. The CSP allows this one
// URL and nothing else. Without JavaScript, or if the request fails, the line simply stays hidden.
(function (root) {
  "use strict";

  const TOTAL_URL = "https://amusechat.goatcounter.com/counter/TOTAL.json";
  const OPTIONS = Object.freeze({ method: "GET", credentials: "omit", referrerPolicy: "no-referrer" });

  // GoatCounter sends counts as strings, sometimes with separators ("1,234" or "1 234").
  function parseTotal(data) {
    const raw = data && typeof data === "object" ? data.count : undefined;
    if (typeof raw !== "string" && typeof raw !== "number") return null;
    const digits = String(raw).replace(/[^0-9]/g, "");
    if (!digits || digits.length > 15) return null;
    const n = Number(digits);
    return n > 0 ? n : null;
  }

  // get is window.fetch in the browser, a stub in tests. Resolves to the number shown, or null.
  function showVisits(doc, get) {
    const box = doc.querySelector(".visits");
    const out = box && box.querySelector(".visit-count");
    if (!out || typeof get !== "function") return Promise.resolve(null);
    return Promise.resolve()
      .then(() => get(TOTAL_URL, OPTIONS))
      .then((r) => (r && r.ok ? r.json() : null))
      .then((data) => {
        const n = parseTotal(data);
        if (n === null) return null;
        out.textContent = n.toLocaleString("en-US");
        box.hidden = false;
        return n;
      })
      .catch(() => null);
  }

  const api = { TOTAL_URL, OPTIONS, parseTotal, showVisits };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else if (root && root.document && typeof root.fetch === "function") showVisits(root.document, root.fetch.bind(root));
})(typeof window !== "undefined" ? window : undefined);
