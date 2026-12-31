// The Tongue twisters chat (content/data/twisters.md): slowly, then fast, then the grown-up. Nobody listens in.
(function (root) {
  "use strict";
  const L = root.FunLogic;
  const { tables: [ROWS], rand, any, say, rests } = root.FunChat.start();
  const deal = L.dealer(ROWS, "lang", rand);
  const OOPS = ["Wonderful! That wasn't even a word!", "My tongue has a knot in it, too.", "That's how new languages are born."];
  // Make one up: a sound, then who, what and where. Any three of a sound's pieces make a sentence.
  const PIECES = {
    "🐍 Sss": [["Six silly snails", "Seven sleepy sisters", "Sixty small spoons"], ["sip sour soup", "sell soft socks", "slide slowly south"], ["on a slippery slope", "in a sandy shed", "at Susie's sweet shop"]],
    "🐻 Buh": [["Big blue bears", "Bouncy baby bats", "Bob's brown beetles"], ["bake banana bread", "blow bright bubbles", "borrow broken boats"], ["by the bumpy bridge", "before breakfast", "behind Betty's barn"]],
    "🦜 Puh": [["Plump purple parrots", "Polite pink pandas", "Peter's puzzled penguins"], ["pack pretty parcels", "paint paper planes", "pop plenty of popcorn"], ["past Polly's pond", "in a prickly park", "at a pyjama party"]],
    "🐯 Tuh": [["Twenty tiny turtles", "Two tall tigers", "Ten tired toads"], ["try tricky tunes", "toast tasty tomatoes", "teach two teapots to talk"], ["on a train to Timbuktu", "till ten to two", "at Tina's tea table"]],
  };
  const ASK = ["Who's in it?", "What do they do?", "And where, or when?"];
  const MAKE = "🧶 Make one up";
  let lang = null;
  const rest = rests({ every: 4, stop: (n) => `That's ${n} tongue twisters! Let your tongue lie down for a minute. 👅 Who near you was the funniest?`,
    more: "🤪 More twisters!", bye: "Bye! 👋 Say one to the mirror when you brush your teeth.", again: "🤪 Just one more!" });
  const another = () => rest.next(twist);

  const langs = (label) => [[label, () => { lang = null; twist(); }], [MAKE, make], ...L.groups(ROWS, "lang").map((k) => [k, () => { lang = k; twist(); }])];

  function twist() {
    rest.did();
    const r = deal(lang);
    const lines = [[r.who, `**${r.line}**`]];
    if (r.sound !== "-") lines.push([r.who, `Say it like this: *${r.sound}*`]);
    if (r.meaning !== "-") lines.push([r.who, `It means: ${r.meaning}`]);
    lines.push([r.who, "First very, very slowly. 🐢"]);
    say(lines, [["🐢 Done!", () => fast(r)], ["Another one", another]]);
  }
  function make() {
    say([["poori", "Your very own twister! Which sound shall we trip over?"]], Object.keys(PIECES).map((k) => [k, () => piece(k, [])]));
  }
  function piece(sound, picked) {
    const at = picked.length;
    if (at === ASK.length) return made(`${picked.join(" ")}.`);
    say([["poori", ASK[at]]], PIECES[sound][at].map((p) => [p, () => piece(sound, [...picked, p])]));
  }
  function made(line) {
    rest.did();
    const r = { who: "poori", line };
    say([["poori", `**${line}**`], ["poori", "Ooh, that one is slippery! You made it, so you go first. Very, very slowly. 🐢"]], [["🐢 Done!", () => fast(r)], [MAKE, make], ["Another one", another]]);
  }
  function fast(r) {
    say([[r.who, "Now three times, as fast as you can! 🐇"], [r.who, `**${r.line}**`]], [
      ["😎 No mistakes!", () => grown("Really? Then it's a grown-up's turn. Don't help them.")],
      ["🤪 My tongue fell over", () => grown(`${any(OOPS)} Now a grown-up has to try.`)],
    ]);
  }
  function grown(text) {
    say([["pongal", text]], [["😂 They got it wrong!", () => more("They always do. Give them a hug.")], ["😮 They did it!", () => more("Impossible! Give them a medal. Or a biscuit.")], ["Another one ▶", another]]);
  }
  function more(text) {
    say([["pongal", text]], [["Another one ▶", another], [MAKE, make], ["Pick a language", pick]]);
  }
  function pick() {
    say([["idly", "Which language shall we trip over?"]], langs("🎲 Surprise me"));
  }

  say([["idly", "Careful, these are slippery! 👅"], ["idly", "Each one gets three goes: slow, fast, and a grown-up."]], langs("🎲 Surprise me"));
})(window);
