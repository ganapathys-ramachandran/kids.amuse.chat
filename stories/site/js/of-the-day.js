// 📅 Proverb of the day and 🌙 a story for tonight: the bookshelf lists them all, and the first shows without
// JavaScript. This picks the ones for today's date, so everyone sees the same today and new ones tomorrow.
// Nothing is stored or sent: it only reads the date and shows one card of each list.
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
    const shown = new Set(); // some proverbs are bedtime stories, too: never the same story twice on one day
    return Array.from(doc.querySelectorAll(".potd-list"), (list) => {
      const items = Array.from(list.children);
      const story = (i) => items[i].querySelector("a").getAttribute("href");
      let chosen = pick(dayNumber(date), items.length);
      if (chosen >= 0 && items.length > 1 && shown.has(story(chosen))) chosen = (chosen + 1) % items.length;
      if (chosen >= 0) shown.add(story(chosen));
      items.forEach((li, i) => li.classList.toggle("today", i === chosen));
      return chosen;
    });
  }

  // A tablet may keep the page open for days: look at the date again whenever somebody comes back to it.
  function keepUp(doc, now) {
    show(doc, now());
    doc.addEventListener("visibilitychange", () => { if (!doc.hidden) show(doc, now()); });
  }

  const api = { dayNumber, pick, show, keepUp };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (root && root.document) keepUp(root.document, () => new Date());
})(typeof window !== "undefined" ? window : undefined);
