// "Last updated 30 December 2026, 6:42 pm", in the clock of whoever is looking. tools/assemble_site.py writes the time of
// publishing into the page, in UTC; without JavaScript that is what you see. Nothing is stored or asked.
(function (root) {
  "use strict";

  const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

  function words(date) {
    const h = date.getHours();
    return `${date.getDate()} ${MONTHS[date.getMonth()]} ${date.getFullYear()}, ${h % 12 || 12}:${String(date.getMinutes()).padStart(2, "0")} ${h < 12 ? "am" : "pm"}`;
  }

  function localTime(doc) {
    const time = doc.querySelector(".updated time");
    const date = time && new Date(time.getAttribute("datetime"));
    if (!date || Number.isNaN(date.getTime())) return null;
    return (time.textContent = words(date));
  }

  if (typeof module !== "undefined" && module.exports) module.exports = { words, localTime };
  else localTime(root.document);
})(typeof window !== "undefined" ? window : undefined);
