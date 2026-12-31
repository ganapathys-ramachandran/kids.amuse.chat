// Colour by number: the hidden pictures, easiest first. Ten rows of ten letters, one letter for each square; INKS says which colour
// a letter is. To add one, copy an entry and look at it finished. At most 7 colours. Data only: no page, no storage.
(function (root) {
  "use strict";
  const INKS = Object.freeze({
    s: ["Sky blue", "#a5d8ff"], b: ["Blue", "#1c7ed6"], r: ["Red", "#e03131"], i: ["Pink", "#f783ac"], o: ["Orange", "#f76707"], y: ["Yellow", "#fcc419"],
    g: ["Green", "#2f9e44"], p: ["Purple", "#7048e8"], n: ["Brown", "#8d5a2b"], k: ["Black", "#212529"], w: ["White", "#ffffff"],
  });
  const PICTURES = Object.freeze([
    { name: "a heart", emoji: "❤️", rows: ["ssssssssss", "ssrrssrrss", "sriirrrrrs", "srirrrrrrs", "srrrrrrrrs", "ssrrrrrrss", "sssrrrrsss", "ssssrrssss", "ssssssssss", "ssssssssss"] },
    { name: "an apple tree", emoji: "🌳", rows: ["ssssggssss", "sssggggsss", "ssgrggggss", "sgggggrggs", "ggrggggggg", "gggggrgggg", "sggggggrgs", "ssssnnssss", "ssssnnssss", "gggggggggg"] },
    { name: "a slice of watermelon", emoji: "🍉", rows: ["ssssssssss", "ssssssssss", "gggggggggg", "gwwwwwwwwg", "srrkrrkrrs", "ssrrrrrrss", "sssrkkrsss", "ssssrrssss", "ssssssssss", "ssssssssss"] },
    { name: "a fish", emoji: "🐟", rows: ["bwbbbbbbbb", "bbbbbbbbbb", "bbboooobbo", "bboooooboo", "bokoyooooo", "boooyooooo", "bboooooboo", "bbboooobbo", "bbbbbbbbbb", "yyyyyyyyyy"] },
    { name: "a mushroom", emoji: "🍄", rows: ["ssssssssss", "sssrrrrsss", "ssrrwrrrss", "srrrrrrwrs", "rrwrrrrrrr", "rrrrrwwrrr", "ssswwwwsss", "ssskwwksss", "ssswwwwsss", "gggggggggg"] },
    { name: "a duck", emoji: "🦆", rows: ["sssyyyssss", "ssyyyyysss", "ooykyyysss", "ssyyyyysss", "sssyyyssyy", "ssyyyyyyyy", "syyyooyyyy", "syyyyyyyys", "bbbbbbbbbb", "bbbbbbbbbb"] },
    { name: "a ladybird", emoji: "🐞", rows: ["gggkggkggg", "ggggkkgggg", "gggkkkkggg", "ggkwkkwkgg", "grrrkkrrrg", "grkrkkrkrg", "grrrkkrrrg", "grkrkkrkrg", "ggrrkkrrgg", "gggrkkrggg"] },
    { name: "an umbrella in the rain", emoji: "☔", rows: ["sbssssssbs", "sssrrrrsss", "bsrryyrrsb", "srryyyyrrs", "rrryyyyrrr", "ssssnsssss", "ssssnsssss", "ssssnsssss", "ssnsnsssss", "sssnssssss"] },
    { name: "a little house", emoji: "🏠", rows: ["yyssssssss", "yysrrrrsss", "ssrrrrrrss", "srrrrrrrrs", "rrrrrrrrrr", "soooooooos", "sobboonnos", "sobboonnos", "sooooonnos", "gggggggggg"] },
    { name: "a cat", emoji: "🐱", rows: ["ssssssssss", "soossssoos", "soiossoios", "soooooooos", "soogoogoos", "soooooooos", "sowwiiwwos", "sowwwwwwos", "ssoowwooss", "sssoooosss"] },
    { name: "a sailing boat", emoji: "⛵", rows: ["ssssnsssyy", "ssssnwssyy", "ssssnwwsss", "sssrnwwwss", "ssrrnwwwws", "ssssnsssss", "oooooooooo", "soooooooos", "bbbbbbbbbb", "bbbbbbbbbb"] },
    { name: "a butterfly", emoji: "🦋", rows: ["ssksssskss", "ssskssksss", "pppskksppp", "pypskkspyp", "ppppkkpppp", "siiikkiiis", "iiyikkiyii", "iiiskksiii", "siiskksiis", "ssssssssss"] },
    { name: "a rainbow", emoji: "🌈", rows: ["ssssssssss", "ssrrrrrrss", "sroooooors", "royyyyyyor", "royggggyor", "roygbbgyor", "roygssgyor", "wwwwsswwww", "wwwwsswwww", "swwsssswws"] },
    { name: "a rocket", emoji: "🚀", rows: ["kkkkrrkkky", "kykrrrrkkk", "kkkwwwwkkk", "kkkwbbwkky", "ykkwbbwkkk", "kkkwwwwkkk", "kkrwwwwrkk", "krrwwwwrrk", "kkkoyyokkk", "kykkyykkkk"] },
  ]);
  // The letters of a picture, the most squares first: the first is number 1.
  function lettersOf(rows) {
    const many = {};
    for (const c of rows.join("")) many[c] = (many[c] || 0) + 1;
    return Object.keys(many).sort((a, b) => many[b] - many[a]);
  }
  const api = { INKS, PICTURES, lettersOf };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.NumberPictures = api;
})(typeof window !== "undefined" ? window : undefined);
