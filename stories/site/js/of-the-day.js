// 📅 Of the day: the bookshelf lists every proverb, and the first shows without JavaScript. This picks the
// one for today's date, so everyone sees the same proverb today and a new one tomorrow. Nothing is stored
// or sent: it only reads the date and shows one card.
(function (root) {
  "use strict";

  // Days since 1 January 1970 for the reader's own calendar date (not the clock time).
  function dayNumber(date) {
    return Math.floor(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86400000);
  }

  function pick(day, count) {
    return count > 0 ? ((day % count) + count) % count : -1;
  }

  function show(doc, date) {
    const list = doc.querySelector(".potd-list");
    if (!list) return -1;
    const items = Array.from(list.children);
    const chosen = pick(dayNumber(date), items.length);
    items.forEach((li, i) => li.classList.toggle("today", i === chosen));
    return chosen;
  }

  const api = { dayNumber, pick, show };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (root && root.document) show(root.document, new Date());
})(typeof window !== "undefined" ? window : undefined);
