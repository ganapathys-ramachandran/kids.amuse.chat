// Mix the paints: what colour comes out of the bowl, without a page. Drops are counted: { r, y, b, w, k } for red, yellow, blue, white and black.
// Real paint soaks up light, so mixing screen colours would be wrong (yellow and blue would make grey). Instead the eight corners of a
// red-yellow-blue cube are painted by hand, and everything between is blended from them. White and black then make it lighter or darker.
(function (root) {
  "use strict";
  const PAINTS = Object.freeze([["r", "Red", "#e03131"], ["y", "Yellow", "#fcc419"], ["b", "Blue", "#1c7ed6"], ["w", "White", "#ffffff"], ["k", "Black", "#212529"]]);
  const MOST = 8; // drops in the bowl
  const WHITE = [255, 255, 255];
  const BLACK = [33, 37, 41];
  const CUBE = { "": WHITE, r: [224, 49, 49], y: [252, 196, 25], b: [28, 126, 214], ry: [247, 103, 7], yb: [47, 158, 68], rb: [121, 64, 176], ryb: [121, 76, 45] };
  // The colours to find. `drops` is one recipe; the same shares in any number of drops count, too.
  const FINDS = Object.freeze([
    { name: "Orange", drops: { r: 1, y: 1 }, hint: "As much red as yellow." },
    { name: "Green", drops: { y: 1, b: 1 }, hint: "As much yellow as blue." },
    { name: "Purple", drops: { r: 1, b: 1 }, hint: "As much red as blue." },
    { name: "Pink", drops: { r: 1, w: 1 }, hint: "Red, but much lighter. Which paint makes things lighter?" },
    { name: "Sky blue", drops: { b: 1, w: 1 }, hint: "Blue, but much lighter. Which paint makes things lighter?" },
    { name: "Elephant grey", drops: { w: 1, k: 1 }, hint: "No red, yellow or blue at all!" },
    { name: "Mango", drops: { r: 1, y: 2 }, hint: "Like orange, with more yellow in it." },
    { name: "Leaf green", drops: { y: 2, b: 1 }, hint: "Like green, with more yellow in it." },
    { name: "Mud brown", drops: { r: 1, y: 1, b: 1 }, hint: "One drop each of three paints. Not white, not black." },
    { name: "Lavender", drops: { r: 1, b: 1, w: 2 }, hint: "Make purple first. Then make it lighter, with two drops." },
    { name: "Beetroot", drops: { r: 2, k: 1 }, hint: "Lots of red, and a little night." },
    { name: "Night blue", drops: { b: 1, k: 1 }, hint: "As much blue as night." },
  ]);

  const KEYS = PAINTS.map((p) => p[0]);
  const total = (d) => KEYS.reduce((n, k) => n + (d[k] || 0), 0);
  const blend = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);

  /** The colour in the bowl, as [red, green, blue] light, or null for an empty bowl. */
  function colourOf(d) {
    const all = total(d);
    if (!all) return null;
    const [r, y, b, w, k] = KEYS.map((key) => d[key] || 0);
    const most = Math.max(r, y, b) || 1;
    let mix = [0, 0, 0];
    for (const [corner, c] of Object.entries(CUBE)) {
      const part = [["r", r], ["y", y], ["b", b]].reduce((p, [key, n]) => p * (corner.includes(key) ? n / most : 1 - n / most), 1);
      mix = mix.map((v, i) => v + c[i] * part);
    }
    const plain = w + k;
    return (plain ? blend(mix, blend(WHITE, BLACK, k / plain), plain / all) : mix).map(Math.round);
  }
  const css = (c) => `rgb(${c.join(", ")})`;

  /** Which of FINDS is in the bowl: the same shares of every paint. */
  function found(d) {
    const all = total(d);
    return all ? FINDS.findIndex((f) => KEYS.every((k) => (d[k] || 0) * total(f.drops) === (f.drops[k] || 0) * all)) : -1;
  }
  /** "red and yellow", "2 yellow and 1 blue"… */
  function recipe(drops) {
    const used = PAINTS.filter(([k]) => drops[k]);
    const same = used.every(([k]) => drops[k] === drops[used[0][0]]);
    const words = used.map(([k, name]) => (same ? "" : `${drops[k]} `) + name.toLowerCase());
    return words.length < 2 ? words.join("") : `${words.slice(0, -1).join(", ")} and ${words[words.length - 1]}`;
  }

  const api = { PAINTS, MOST, FINDS, total, colourOf, css, found, recipe };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.MixLogic = api;
})(typeof window !== "undefined" ? window : undefined);
