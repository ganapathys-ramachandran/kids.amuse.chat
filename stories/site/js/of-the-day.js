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

  // A tablet may keep the page open for days: look at the date again whenever somebody comes back to it. On the same day nothing
  // changes, so a story picked with "Another one" is still there.
  function keepUp(doc, now) {
    let day = dayNumber(now());
    show(doc, now());
    doc.addEventListener("visibilitychange", () => {
      if (doc.hidden || dayNumber(now()) === day) return;
      day = dayNumber(now());
      show(doc, now());
    });
  }

  // The next card of a list, round and round, but not the story that `taken` (today's proverb) already shows.
  function another(items, taken) {
    const story = (li) => li.querySelector("a").getAttribute("href");
    const now = items.findIndex((li) => li.classList.contains("today"));
    let next = (now + 1) % items.length;
    if (story(items[next]) === taken) next = (next + 1) % items.length;
    items.forEach((li, i) => li.classList.toggle("today", i === next));
    return next;
  }

  // 🔀 "Another one", for a story the family has just read.
  function moreButtons(doc) {
    for (const button of doc.querySelectorAll(".potd-more")) {
      const section = button.closest(".potd");
      const list = section.querySelector(".potd-list");
      list.setAttribute("aria-live", "polite");
      button.hidden = false;
      button.addEventListener("click", () => {
        const proverb = doc.querySelector("#potd .today a");
        another(Array.from(list.children), proverb && proverb.getAttribute("href"));
        section.scrollIntoView({ block: "nearest" });
      });
    }
  }

  const api = { dayNumber, pick, show, keepUp, another };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (root && root.document) {
    keepUp(root.document, () => new Date());
    moreButtons(root.document);
  }
})(typeof window !== "undefined" ? window : undefined);
