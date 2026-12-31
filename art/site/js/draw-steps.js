// ✏️ Draw with me: drawings made of a few simple shapes, one step at a time, for the Draw pad. To add one, add an entry: an emoji, a
// name, and 4 to 6 steps. `say` is at most 44 letters; `d` is the lines as an SVG path on a paper 100 wide and 80 high (keep 2 away
// from the edges). Then look at it: the last step alone must look like the thing. tests/art.test.js checks the rest.
(function (root) {
  "use strict";
  const n = (x) => Math.round(x * 10) / 10;
  const oval = (x, y, rx, ry) => `M${n(x - rx)} ${y}A${rx} ${ry} 0 1 0 ${n(x + rx)} ${y}A${rx} ${ry} 0 1 0 ${n(x - rx)} ${y}Z`;
  const ring = (x, y, r) => oval(x, y, r, r);
  const petals = [0, 1, 2, 3, 4].map((k) => (k * 72 - 90) * (Math.PI / 180)).map((a) => ring(n(50 + 15 * Math.cos(a)), n(27 + 15 * Math.sin(a)), 8)).join("");

  const DRAWINGS = [
    { id: "cat", emoji: "🐱", name: "a cat", steps: [
      { say: "A big round face.", d: ring(50, 43, 25) },
      { say: "Two pointy ears.", d: "M29 29L30 7L43 19M71 29L70 7L57 19" },
      { say: "Two eyes, wide awake.", d: ring(41, 38, 3.5) + ring(59, 38, 3.5) },
      { say: "A tiny nose, and a smile.", d: "M47 46H53L50 50ZM50 50Q49 56 42 55M50 50Q51 56 58 55" },
      { say: "Whiskers! Three on each side.", d: "M34 47L14 42M34 51H13M34 55L15 60M66 47L86 42M66 51H87M66 55L85 60" },
    ] },
    { id: "fish", emoji: "🐟", name: "a fish", steps: [
      { say: "A body like an egg, lying down.", d: oval(42, 42, 28, 18) },
      { say: "A tail, like a fan.", d: "M69 37L90 24Q83 42 90 60L69 47" },
      { say: "One round eye, and a smile.", d: ring(28, 37, 3) + "M17 47Q23 52 30 48" },
      { say: "A fin on top, and one below.", d: "M34 25Q42 6 58 27M36 59Q44 72 54 57" },
      { say: "Scales, like little smiles.", d: "M42 33Q49 42 42 51M51 33Q58 42 51 51" },
    ] },
    { id: "house", emoji: "🏠", name: "a house", steps: [
      { say: "A square for the walls.", d: "M29 38H71V74H29Z" },
      { say: "A big pointy roof.", d: "M22 38L50 13L78 38Z" },
      { say: "A door, with a round handle.", d: "M44 74V54H56V74" + ring(53, 64, 1) },
      { say: "Two windows, to look out of.", d: "M32 43H41V52H32ZM59 43H68V52H59Z" },
      { say: "A chimney, and puffs of smoke.", d: "M61 23V15H68V29" + ring(66, 10, 2) + ring(72, 6.5, 3) },
    ] },
    { id: "flower", emoji: "🌼", name: "a flower", steps: [
      { say: "A small round middle.", d: ring(50, 27, 7) },
      { say: "Five round petals, all around it.", d: petals },
      { say: "A long stem.", d: "M50 47Q47 62 50 77" },
      { say: "Two leaves.", d: "M49 67Q34 66 31 55Q46 53 49 67M49 67Q54 54 68 57Q65 68 49 67" },
      { say: "A happy face, if you like.", d: ring(47.5, 26, 0.9) + ring(52.5, 26, 0.9) + "M46.5 29Q50 32.5 53.5 29" },
    ] },
    { id: "elephant", emoji: "🐘", name: "an elephant", steps: [
      { say: "A round head.", d: ring(50, 32, 19) },
      { say: "Two ears, as big as you like.", d: "M33 23Q10 8 9 32Q10 54 35 44M67 23Q90 8 91 32Q90 54 65 44" },
      { say: "Two little eyes.", d: ring(42, 29, 2) + ring(58, 29, 2) },
      { say: "A long, long trunk, curling up.", d: "M44 38Q42 74 58 75Q69 74 68 62H60Q60 67 57 66Q54 64 56 38" },
      { say: "Lines across the trunk.", d: "M44 47H55.5M44 54H55M46 61H55" },
    ] },
    { id: "turtle", emoji: "🐢", name: "a turtle", steps: [
      { say: "Half a circle: that's the house.", d: "M28 56Q28 18 56 18Q84 18 84 56Z" },
      { say: "A round head, looking out.", d: ring(18, 45, 11) },
      { say: "Two feet, and a tiny tail.", d: "M36 56V67H47V56M65 56V67H76V56M84 53L94 57L84 56" },
      { say: "An eye, and a slow smile.", d: ring(15, 42, 1.6) + "M10 49Q15 53 20 50" },
      { say: "A pattern on the house.", d: ring(56, 37, 8) + "M48 35L33 33M64 35L79 33M51 44L45 56M61 44L67 56" },
    ] },
    { id: "rocket", emoji: "🚀", name: "a rocket", steps: [
      { say: "A tall body, with a pointy top.", d: "M50 4Q66 20 66 38V58H34V38Q34 20 50 4Z" },
      { say: "A round window. Who's inside?", d: ring(50, 34, 8) },
      { say: "Two wings, one on each side.", d: "M34 42L20 62L34 58M66 42L80 62L66 58" },
      { say: "A line across the top.", d: "M40 17Q50 22 60 17" },
      { say: "Fire! Off we go!", d: "M39 58Q38 68 44 72L50 78L56 72Q62 68 61 58M46 58Q46 66 50 69Q54 66 54 58" },
    ] },
    { id: "butterfly", emoji: "🦋", name: "a butterfly", steps: [
      { say: "A long, thin body.", d: oval(50, 43, 4, 19) },
      { say: "Two big wings at the top.", d: "M47 35Q28 4 13 15Q6 40 46 43M53 35Q72 4 87 15Q94 40 54 43" },
      { say: "Two smaller wings below.", d: "M46 45Q16 46 22 63Q32 78 48 57M54 45Q84 46 78 63Q68 78 52 57" },
      { say: "Two feelers, with a curl.", d: "M49 24Q47 12 38 10Q34 11 37 14M51 24Q53 12 62 10Q66 11 63 14" },
      { say: "Spots! The same on both sides.", d: ring(25, 26, 5) + ring(75, 26, 5) + ring(33, 58, 3.5) + ring(67, 58, 3.5) },
    ] },
  ];

  const api = { DRAWINGS };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.ArtSteps = api;
})(typeof window !== "undefined" ? window : globalThis);
