// Mixed-up picture: a picture cut into squares. The rules without a page. An order is a list: order[place] = which piece lies there; piece n belongs in place n.
(function (root) {
  "use strict";
  const LEVELS = Object.freeze({ easy: { label: "🌱 4", side: 2 }, mid: { label: "🌿 9", side: 3 }, full: { label: "🌳 16", side: 4 } });

  // Each picture is a square of 120 by 120: two colours of sky, two of ground (from `line` down), and things on them: [emoji, middle, foot, size].
  // Something in every part of it, or two pieces would look the same.
  const PICTURES = Object.freeze([
    { name: "The village", sky: ["#a5d8ff", "#fff3bf"], ground: ["#8ce99a", "#40a02b"], line: 62, things: [["☀️", 20, 30, 24], ["☁️", 58, 24, 22], ["🦜", 98, 30, 20], ["🌴", 21, 74, 40], ["🏠", 62, 74, 38], ["🌳", 102, 72, 34], ["🐄", 24, 106, 30], ["🌻", 60, 104, 22], ["🐓", 97, 106, 26]] },
    { name: "Under the sea", sky: ["#66d9e8", "#1971c2"], ground: ["#ffe8a3", "#e0b050"], line: 92, things: [["⛵", 24, 27, 26], ["🐬", 88, 34, 32], ["🐠", 20, 58, 24], ["🐳", 60, 66, 36], ["🐡", 102, 66, 24], ["🐙", 22, 108, 30], ["🐚", 55, 112, 18], ["🦀", 92, 112, 26], ["🐟", 56, 26, 16]] },
    { name: "The garden", sky: ["#d0ebff", "#fcc2d7"], ground: ["#b2f2bb", "#2f9e44"], line: 56, things: [["🌈", 28, 34, 34], ["🐝", 68, 26, 18], ["🦋", 100, 32, 26], ["🌳", 21, 78, 40], ["🌷", 58, 74, 26], ["🌻", 98, 76, 34], ["🐇", 26, 110, 28], ["🐌", 62, 108, 22], ["🐞", 98, 108, 20]] },
    { name: "Far out in space", sky: ["#3b2a7a", "#0b1030"], ground: ["#adb5bd", "#5c636a"], line: 94, things: [["🌍", 22, 34, 32], ["⭐", 60, 24, 16], ["🪐", 98, 36, 34], ["☄️", 20, 66, 22], ["🚀", 60, 72, 38], ["🛸", 100, 70, 26], ["👽", 24, 112, 26], ["⭐", 62, 104, 12], ["🌙", 96, 112, 24]] },
    { name: "The picnic", sky: ["#c5f6fa", "#fff9db"], ground: ["#ffc9c9", "#fa8072"], line: 50, things: [["🌤️", 24, 32, 28], ["🐦", 62, 30, 18], ["🌲", 100, 48, 36], ["🍉", 22, 76, 28], ["🧺", 60, 78, 34], ["🍕", 99, 78, 26], ["🥭", 22, 110, 24], ["🐜", 58, 106, 16], ["🍌", 97, 111, 28]] },
    { name: "The big street", sky: ["#bac8ff", "#ffe3e3"], ground: ["#868e96", "#343a40"], line: 74, things: [["🌧️", 24, 28, 26], ["🐦", 62, 22, 14], ["🎈", 100, 32, 24], ["🏫", 24, 74, 36], ["🌳", 62, 74, 28], ["🏥", 99, 74, 34], ["🚌", 26, 110, 34], ["🚦", 62, 106, 22], ["🚲", 98, 110, 28]] },
    { name: "The mountains", sky: ["#91a7ff", "#ffd8a8"], ground: ["#c0eb75", "#5c940d"], line: 70, things: [["🌙", 20, 28, 20], ["🦅", 60, 30, 26], ["☁️", 100, 26, 24], ["🏔️", 28, 72, 46], ["🌲", 64, 74, 28], ["⛰️", 100, 72, 38], ["🐑", 22, 106, 26], ["🚂", 61, 110, 30], ["🐐", 99, 106, 26]] },
    { name: "Festival night", sky: ["#5f3dc4", "#c2255c"], ground: ["#ffd43b", "#e8590c"], line: 82, things: [["🎆", 24, 36, 34], ["🌙", 62, 24, 16], ["🎆", 98, 36, 30], ["🏮", 20, 70, 24], ["🐘", 60, 86, 42], ["🏮", 102, 70, 24], ["🥁", 22, 112, 26], ["🪔", 60, 112, 22], ["🌼", 98, 112, 24]] },
    { name: "The beach", sky: ["#74c0fc", "#e3fafc"], ground: ["#ffec99", "#f0c36d"], line: 80, things: [["☀️", 22, 32, 28], ["🪁", 60, 34, 24], ["☁️", 99, 26, 24], ["⛵", 22, 72, 30], ["🐬", 60, 72, 28], ["🌴", 100, 78, 42], ["🦀", 22, 110, 26], ["⛱️", 60, 112, 34], ["🥥", 99, 110, 20]] },
    { name: "The jungle", sky: ["#96f2d7", "#d8f5a2"], ground: ["#69db7c", "#2b8a3e"], line: 60, things: [["🦜", 22, 32, 26], ["🐒", 60, 34, 30], ["🦋", 98, 30, 22], ["🌴", 22, 76, 42], ["🐅", 62, 74, 34], ["🌳", 100, 76, 36], ["🐍", 22, 110, 26], ["🦚", 60, 112, 32], ["🐊", 98, 110, 32]] },
    { name: "A snowy day", sky: ["#748ffc", "#dbe4ff"], ground: ["#f8f9fa", "#ced4da"], line: 66, things: [["❄️", 22, 30, 20], ["☁️", 60, 26, 26], ["🦉", 99, 32, 24], ["🌲", 21, 74, 38], ["⛄", 60, 76, 36], ["🏠", 100, 74, 36], ["🐧", 22, 110, 28], ["🛷", 60, 110, 30], ["🦊", 98, 110, 26]] },
    { name: "The birthday party", sky: ["#ffdeeb", "#eebefa"], ground: ["#a5d8ff", "#4dabf7"], line: 84, things: [["🎈", 22, 36, 30], ["🎉", 60, 32, 26], ["🎈", 98, 36, 26], ["🎁", 22, 74, 30], ["🎂", 60, 78, 40], ["🎺", 99, 72, 28], ["🧁", 22, 112, 26], ["🐈", 60, 112, 30], ["🍓", 98, 112, 22]] },
    { name: "The farm", sky: ["#a5d8ff", "#ffe8cc"], ground: ["#d8f5a2", "#74b816"], line: 62, things: [["🌤️", 22, 32, 28], ["☁️", 62, 24, 22], ["🐦", 100, 30, 18], ["🌾", 21, 74, 32], ["🚜", 61, 74, 38], ["🌳", 101, 74, 36], ["🐖", 22, 110, 28], ["🥕", 62, 108, 22], ["🐥", 98, 110, 22]] },
    { name: "The playground", sky: ["#99e9f2", "#fff3bf"], ground: ["#c0eb75", "#66a80f"], line: 66, things: [["🪁", 22, 32, 26], ["🌈", 61, 34, 32], ["🦋", 100, 30, 20], ["🎡", 22, 76, 40], ["🎠", 61, 76, 36], ["🌳", 101, 76, 36], ["🛴", 22, 111, 28], ["⚽", 61, 111, 20], ["🐕", 99, 110, 28]] },
    { name: "The desert", sky: ["#ffa94d", "#ffec99"], ground: ["#ffd8a8", "#e8a04c"], line: 64, things: [["☀️", 22, 32, 30], ["🎈", 62, 32, 24], ["🦅", 100, 30, 26], ["🌵", 21, 76, 36], ["🐪", 61, 74, 40], ["🌴", 101, 74, 38], ["🦎", 22, 110, 26], ["⛺", 61, 112, 30], ["🐢", 99, 111, 24]] },
  ]);

  const done = (order) => order.every((piece, place) => piece === place);
  const home = (order) => order.filter((piece, place) => piece === place).length;

  /** Every piece away from home, in one big ring, so nothing is done before the child begins. */
  function mix(side, rand) {
    const order = Array.from({ length: side * side }, (_, i) => i);
    for (let i = order.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * i); // never itself (Sattolo's shuffle)
      [order[i], order[j]] = [order[j], order[i]];
    }
    return order;
  }
  function swap(order, a, b) {
    const next = order.slice();
    [next[a], next[b]] = [next[b], next[a]];
    return next;
  }
  /** Two places to swap that bring a piece home, or null when all are home. */
  function hint(order) {
    const place = order.findIndex((piece, i) => piece !== i);
    return place < 0 ? null : [order.indexOf(place), place];
  }

  const api = { LEVELS, PICTURES, done, home, mix, swap, hint };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.JigsawLogic = api;
})(typeof window !== "undefined" ? window : undefined);
