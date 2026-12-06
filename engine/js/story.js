// Mix-and-match stories: every play picks a cast, a setting and which secrets are hidden this time,
// then fills "{placeholders}" in the flow's text. Everything is chosen from pieces written in the flow
// file and runs on the device: no AI, nothing sent. Pure functions, loaded in the browser
// (root.IdlyStory) and by Node tests.
//
// A flow's STORY spec looks like:
//   { pick: { cast: [{ friend: "Idly", face: "idly", ... }, ...], places: [...] },  // one of each list
//     chance: { secret1: 0.5 } }                                                      // flags: true or false
// Replies may say `when: "secret1"` to appear only when that flag is true.
(function (root) {
  "use strict";

  const NAME_RX = /^[a-zA-Z][a-zA-Z0-9]{0,30}$/;
  const PLACEHOLDER_RX = /\{([a-zA-Z][a-zA-Z0-9]{0,30})\}/g;
  const has = (obj, key) => !!obj && Object.prototype.hasOwnProperty.call(obj, key);
  const EMPTY = Object.freeze({ vars: Object.freeze({}), flags: Object.freeze({}) });

  // Pick one entry from each list and roll each chance. Only plain string values become vars.
  function pickStory(spec, rand) {
    if (!spec || typeof spec !== "object") return EMPTY;
    const r = typeof rand === "function" ? rand : Math.random;
    const vars = {};
    for (const [group, options] of Object.entries(spec.pick || {})) {
      if (!NAME_RX.test(group) || !Array.isArray(options) || !options.length) continue;
      const choice = options[Math.min(options.length - 1, Math.floor(r() * options.length))];
      for (const [k, v] of Object.entries(choice || {})) if (NAME_RX.test(k) && typeof v === "string") vars[k] = v;
    }
    const flags = {};
    for (const [flag, chance] of Object.entries(spec.chance || {})) {
      if (NAME_RX.test(flag) && typeof chance === "number") flags[flag] = r() < chance;
    }
    return Object.freeze({ vars: Object.freeze(vars), flags: Object.freeze(flags) });
  }

  // "{friend}'s party" -> "Vadai's party". Unknown placeholders are left as they are (tests forbid them).
  const fill = (text, vars) => (typeof text === "string" ? text.replace(PLACEHOLDER_RX, (m, k) => (has(vars, k) ? vars[k] : m)) : text);

  const placeholders = (text) => (typeof text === "string" ? [...text.matchAll(PLACEHOLDER_RX)].map((m) => m[1]) : []);

  // Replies without `when`, plus those whose flag is on for this play.
  const visibleReplies = (replies, flags) => replies.filter((r) => !r.when || (has(flags, r.when) && flags[r.when] === true));

  // Every combination a spec can produce (for tests: check copy length and placeholders in all of them).
  function allStories(spec) {
    let combos = [{}];
    for (const options of Object.values((spec && spec.pick) || {})) {
      combos = combos.flatMap((vars) => options.map((o) => ({ ...vars, ...o })));
    }
    const flags = Object.fromEntries(Object.keys((spec && spec.chance) || {}).map((f) => [f, true]));
    return combos.map((vars) => ({ vars, flags }));
  }

  const api = { pickStory, fill, placeholders, visibleReplies, allStories, EMPTY };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.IdlyStory = api;
})(typeof window !== "undefined" ? window : undefined);
