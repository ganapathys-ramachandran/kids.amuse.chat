// ✏️ Draw with me: drawings made of a few simple shapes, one step at a time, for the Draw pad. To add one, add an entry: an emoji, a
// name, and 4 to 6 steps. `say` is at most 44 letters; `d` is the lines as an SVG path on a paper 100 wide and 80 high (keep 2 away
// from the edges). Then look at it: the last step alone must look like the thing. tests/art.test.js checks the rest.
(function (root) {
  "use strict";
  const n = (x) => Math.round(x * 10) / 10;
  const oval = (x, y, rx, ry) => `M${n(x - rx)} ${y}A${rx} ${ry} 0 1 0 ${n(x + rx)} ${y}A${rx} ${ry} 0 1 0 ${n(x - rx)} ${y}Z`;
  const ring = (x, y, r) => oval(x, y, r, r);
  const petals = [0, 1, 2, 3, 4].map((k) => (k * 72 - 90) * (Math.PI / 180)).map((a) => ring(n(50 + 15 * Math.cos(a)), n(27 + 15 * Math.sin(a)), 8)).join("");
  const mane = Array.from({ length: 12 }, (_, k) => {
    const at = (turn, r) => `${n(50 + r * Math.cos(turn * Math.PI / 6))} ${n(40 + r * Math.sin(turn * Math.PI / 6))}`;
    return `M${at(k, 21)}A7 7 0 1 1 ${at(k + 1, 21)}`;
  }).join("");

  // The peacock's fan: eight feathers, half a circle round its body.
  const fanAt = (k, r) => [n(50 - r * Math.cos(k * Math.PI / 8)), n(62 - r * Math.sin(k * Math.PI / 8))];
  const fan = `M38 66L${fanAt(0, 40).join(" ")}` + Array.from({ length: 8 }, (_, k) => `A8.5 8.5 0 0 1 ${fanAt(k + 1, 40).join(" ")}`).join("") + "L62 66";
  const fanEyes = Array.from({ length: 8 }, (_, k) => ring(...fanAt(k + 0.5, 37), 3.5)).join("");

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
    { id: "caterpillar", emoji: "🐛", name: "a caterpillar", steps: [
      { say: "A round face, near the edge.", d: ring(20, 42, 13) },
      { say: "Four round bumps, up and down.", d: ring(39, 50, 9) + ring(55, 44, 9) + ring(71, 50, 9) + ring(86, 44, 8) },
      { say: "Two eyes, and a hungry smile.", d: ring(16, 39, 1.8) + ring(24, 39, 1.8) + "M14 46Q20 52 26 46" },
      { say: "Two feelers, with a ball on top.", d: "M15 30L11 19M25 30L29 19" + ring(10.5, 16.5, 2.5) + ring(29.5, 16.5, 2.5) },
      { say: "Little feet, all the way along.", d: "M36 58.5V65M42 58.5V65M52 52.5V65M58 52.5V65M68 58.5V65M74 58.5V65M83 51.5V65M89 51.5V65" },
    ] },
    { id: "snail", emoji: "🐌", name: "a snail", steps: [
      { say: "A big round shell.", d: ring(56, 40, 23) },
      { say: "A curl inside, round and round.", d: "M56 40Q60 34 64 40Q66 50 56 51Q43 50 44 38Q47 25 60 26Q74 29 73 44" },
      { say: "A long body, flat on the ground.", d: "M34 47Q30 36 23 34Q11 34 12 45Q14 58 22 67H88Q82 59 72 56.5" },
      { say: "Two eyes, up on stalks.", d: "M17 35L13 21M25 34.5L28 21" + ring(12.5, 18, 3) + ring(28.5, 18, 3) },
      { say: "A smile. Snails have time.", d: "M15 48Q20 53 25 47" },
    ] },
    { id: "owl", emoji: "🦉", name: "an owl", steps: [
      { say: "A body like an egg, standing up.", d: oval(50, 42, 23, 30) },
      { say: "Two huge round eyes.", d: ring(41, 32, 9) + ring(59, 32, 9) + ring(42, 32, 3) + ring(58, 32, 3) },
      { say: "A little beak, pointing down.", d: "M47 40H53L50 47Z" },
      { say: "Two tufts on top, like ears.", d: "M33 21L30 6L43 13.5M67 21L70 6L57 13.5" },
      { say: "Two wings, folded at the sides.", d: "M28 37Q14 52 31 67M72 37Q86 52 69 67" },
      { say: "Feathers, and two feet.", d: "M41 53Q44 58 47 53M53 53Q56 58 59 53M47 61Q50 66 53 61M41 70V76M45 71.5V76M55 71.5V76M59 70V76" },
    ] },
    { id: "lion", emoji: "🦁", name: "a lion", steps: [
      { say: "A round face.", d: ring(50, 40, 19) },
      { say: "Two eyes, and a nose.", d: ring(43, 36, 2) + ring(57, 36, 2) + "M46 42H54L50 47Z" },
      { say: "A smile under the nose.", d: "M50 47Q49 53 42 52M50 47Q51 53 58 52" },
      { say: "A mane: fluffy loops, all the way round.", d: mane },
      { say: "Whiskers. Now roar!", d: "M41 45L34 43M41 48L34 49M59 45L66 43M59 48L66 49" },
    ] },
    { id: "boat", emoji: "⛵", name: "a boat", steps: [
      { say: "A boat like a bowl.", d: "M18 52H82Q77 68 66 68H34Q23 68 18 52Z" },
      { say: "A tall mast.", d: "M50 52V8" },
      { say: "A big sail, and a small one.", d: "M53 12Q74 28 78 47H53ZM47 18Q32 32 27 47H47Z" },
      { say: "A flag on top.", d: "M50 8L38 11.5L50 15" },
      { say: "Waves, all along.", d: "M4 70Q11 63 18 70Q25 77 32 70Q39 63 46 70Q53 77 60 70Q67 63 74 70Q81 77 88 70Q92 66 96 68" },
    ] },
    { id: "rickshaw", emoji: "🛺", name: "a rickshaw", steps: [
      { say: "A low box, with a gap to climb in.", d: "M18 60V38H45V55H59L63 39Q82 42 84 60Z" },
      { say: "A roof, held up at both ends.", d: "M18 38L20 16Q21 11 27 11H52Q58 11 59 17L63 39M45 38V11" },
      { say: "Three wheels! You can see two.", d: ring(31, 63, 8) + ring(74, 63, 8) + ring(31, 63, 2.5) + ring(74, 63, 2.5) },
      { say: "A lamp, and a line along the side.", d: ring(81, 46, 3) + "M18 48H45" },
      { say: "Someone inside, on the way home.", d: ring(32, 27, 7) + ring(29.5, 26, 0.9) + ring(34.5, 26, 0.9) + "M29 29.5Q32 32.5 35 29.5" },
    ] },
    { id: "peacock", emoji: "🦚", name: "a peacock", steps: [
      { say: "A body like a pear.", d: "M50 38Q57 38 57 45Q56 53 62 61Q65 76 50 76Q35 76 38 61Q44 53 43 45Q43 38 50 38Z" },
      { say: "Two eyes, and a beak.", d: ring(46.8, 45, 1.2) + ring(53.2, 45, 1.2) + "M48 49H52L50 53Z" },
      { say: "A little crown on top.", d: "M50 38L45.5 33M50 38V32M50 38L54.5 33" + ring(44.5, 31.8, 1.4) + ring(50, 30.6, 1.4) + ring(55.5, 31.8, 1.4) },
      { say: "Eight big feathers, like a fan.", d: fan },
      { say: "A spot on each. Ta-da!", d: fanEyes },
    ] },
    { id: "lamp", emoji: "🪔", name: "a lamp", steps: [
      { say: "A bowl with a pointy lip.", d: "M14 44H66Q75 44 82 38Q82 66 52 68H36Q17 66 14 44Z" },
      { say: "A foot to stand on.", d: "M36 68L30 76H58L52 68" },
      { say: "A flame, like a drop.", d: "M81 38Q70 27 81 8Q92 27 81 38Z" },
      { say: "A tiny flame inside it.", d: "M81 35Q77 30 81 22Q85 30 81 35Z" },
      { say: "A wavy pattern on the bowl.", d: "M20 52Q26 62 32 53Q38 63 44 53Q50 63 56 53Q62 62 69 51" },
      { say: "Now let it shine!", d: "M70 11L65 6M67 21L60 19M68 31L62 33M92 11L96 7M94 21L97 20" },
    ] },
    { id: "dog", emoji: "🐶", name: "a dog", steps: [
      { say: "A face, a bit like a potato.", d: "M34 22Q50 12 66 22Q73 42 64 56Q50 68 36 56Q27 42 34 22Z" },
      { say: "Two floppy ears.", d: "M34 22Q18 18 16 38Q17 54 26 50Q31 45 31 36M66 22Q82 18 84 38Q83 54 74 50Q69 45 69 36" },
      { say: "Two shiny eyes.", d: ring(42, 34, 3) + ring(58, 34, 3) },
      { say: "A big nose, and a smile.", d: oval(50, 44, 5, 3.5) + "M50 47.5V52M50 52Q44 58 39 52M50 52Q56 58 61 52" },
      { say: "Tongue out! It's warm today.", d: "M46 54.6V60Q46 64.5 50 64.5Q54 64.5 54 60V54.6" },
      { say: "A patch round one eye. Woof!", d: ring(58, 34, 7.5) },
    ] },
    { id: "rabbit", emoji: "🐰", name: "a rabbit", steps: [
      { say: "A round face, low on the paper.", d: ring(50, 54, 20) },
      { say: "Two long ears. Longer! Yes.", d: "M39 37Q28 6 38 4Q48 5 47 34M61 37Q72 6 62 4Q52 5 53 34" },
      { say: "Two eyes, near the top.", d: ring(43, 48, 2.8) + ring(57, 48, 2.8) },
      { say: "A small nose, and a smile.", d: "M47.5 54H52.5L50 57ZM50 57Q49 62 43 60M50 57Q51 62 57 60" },
      { say: "Two front teeth, for carrots.", d: "M46.5 61V67H53.5V61M50 60V67" },
      { say: "Whiskers, two on each side.", d: "M36 55L20 51M36 59L20 62M64 55L80 51M64 59L80 62" },
    ] },
    { id: "robot", emoji: "🤖", name: "a robot", steps: [
      { say: "A box for the head.", d: "M34 11H66V34H34Z" },
      { say: "A bigger box, on a short neck.", d: "M46 34V39M54 34V39M30 39H70V64H30Z" },
      { say: "Round eyes, and a flat mouth.", d: ring(43, 19.5, 4) + ring(57, 19.5, 4) + "M42 27H58V30.5H42ZM47.3 27V30.5M52.7 27V30.5" },
      { say: "Arms that bend, with round hands.", d: "M30 44H20V55M70 44H80V55" + ring(20, 58.5, 3.5) + ring(80, 58.5, 3.5) },
      { say: "Two legs with flat feet.", d: "M41 64V75H33M59 64V75H67" },
      { say: "Buttons, and an antenna. Beep!", d: "M50 11V6" + ring(50, 4.2, 1.8) + ring(39, 47, 2.5) + ring(50, 47, 2.5) + ring(61, 47, 2.5) + "M37 55H63" },
    ] },
    { id: "dinosaur", emoji: "🦕", name: "a dinosaur", steps: [
      { say: "A body like an egg, lying down.", d: oval(52, 48, 22, 14) },
      { say: "A long, long neck.", d: "M31 43.8Q23 34 20 22M40 36.3Q31 28 27 19.8" },
      { say: "A small head, with a smile.", d: oval(20, 16, 9, 6) + ring(18, 14, 1.2) + "M12 17.5Q16 20 20 18" },
      { say: "A tail that never ends.", d: "M70 40Q84 44 97 30Q91 58 71 55" },
      { say: "Two strong legs. Two hide behind.", d: "M38 58.8V74H46V61.5M57 61.6V74H65V59.3" },
      { say: "Spots, and a leaf for lunch!", d: ring(45, 45, 3) + ring(56, 42, 3.5) + ring(62, 51, 2.5) + "M10 19Q4 14 3 23Q9 25 10 19Z" },
    ] },
    { id: "train", emoji: "🚂", name: "a train", steps: [
      { say: "A long box, lying down.", d: "M34 38H80V60H34Z" },
      { say: "A tall cabin, with a flat roof.", d: "M14 22H34V60H14ZM10 16H38V22H10Z" },
      { say: "Three big wheels.", d: ring(24, 68, 8) + ring(50, 68, 8) + ring(71, 68, 8) },
      { say: "A window, and a funnel in front.", d: "M19 28H29V38H19ZM66 38V27H62V21H76V27H72V38" },
      { say: "A pointy nose, to clear the way.", d: "M80 47L94 60H80" },
      { say: "Puffs of smoke. Choo-choo!", d: ring(65, 13, 3.5) + ring(55, 9, 4.5) + ring(44, 8, 3) },
    ] },
    { id: "penguin", emoji: "🐧", name: "a penguin", steps: [
      { say: "A tall egg for the body.", d: oval(50, 44, 20, 30) },
      { say: "A white tummy, up to the eyes.", d: "M50 27Q44 18 38 24Q33 31 37 40Q32 62 50 68Q68 62 63 40Q67 31 62 24Q56 18 50 27Z" },
      { say: "Two eyes, and a pointy beak.", d: ring(44, 30, 2) + ring(56, 30, 2) + "M46 35H54L50 41Z" },
      { say: "Two wings, to swim with.", d: "M30.7 36Q18 46 20 60Q28 58 30.7 52M69.3 36Q82 46 80 60Q72 58 69.3 52" },
      { say: "Two feet, like little fans.", d: "M40 70Q29 71 30 77H47L46.4 73.5M60 70Q71 71 70 77H53L53.6 73.5" },
      { say: "A scarf, because it's cold!", d: "M30.5 44Q50 54 69.5 44M30.3 50Q50 60 69.7 50M58 54V66H65V52" },
    ] },
    { id: "bee", emoji: "🐝", name: "a bee", steps: [
      { say: "A fat egg, lying down.", d: oval(48, 48, 24, 16) },
      { say: "Three round stripes.", d: "M42 32.5Q50 48 42 63.5M54 32.5Q62 48 54 63.5M64 36Q71 48 64 60" },
      { say: "Two wings, up in the air.", d: "M44 32Q26 10 42 8Q54 10 50 32M52 32Q58 10 72 14Q78 24 58 33" },
      { say: "One eye, and a smile.", d: ring(33, 44, 2.5) + "M27 53Q32 58 37 54" },
      { say: "Two feelers, and a tiny sting.", d: "M30 37.4Q24 28 16 30M35 34.6Q32 24 24 21" + ring(14, 30.5, 1.8) + ring(22, 20, 1.8) + "M71.5 45L80 48L71.5 51" },
      { say: "Little lines, to show how it flew.", d: "M84 50L88 53M90 57L91 62M89 66L85 69M80 71L75 72M70 71L65 69" },
    ] },
    { id: "icecream", emoji: "🍦", name: "an ice cream", steps: [
      { say: "A pointy cone.", d: "M32 42H68L50 78Z" },
      { say: "A big round scoop on top.", d: "M32 42H30A20 16 0 0 1 70 42H68" },
      { say: "One more scoop. Why not?", d: "M37 30A14 11 0 1 1 63 30" },
      { say: "Lines on the cone, like a net.", d: "M44 42L56 66M56 42L62 54M56 42L44 66M44 42L38 54" },
      { say: "A cherry, right at the top.", d: ring(50, 11, 4) + "M50 7Q52 3 57 2.5" },
      { say: "Two eyes and a smile. Yum!", d: ring(43, 34, 1.5) + ring(57, 34, 1.5) + "M45 37.5Q50 42 55 37.5" },
    ] },
  ];

  const api = { DRAWINGS };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.ArtSteps = api;
})(typeof window !== "undefined" ? window : globalThis);
