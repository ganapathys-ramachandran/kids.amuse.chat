// The Would you rather chat (content/data/rather.md). No answer is wrong. 🎲 Mix two up shakes one choice from each of two questions
// together: a question nobody wrote. There, you may also have both at once.
(function (root) {
  "use strict";
  const { tables: [ROWS], rand, any, say, rests } = root.FunChat.start();
  const deal = root.FunLogic.dealer(ROWS, "who", rand);
  const dealHalf = root.FunLogic.dealer(ROWS.filter((r) => !/^It /.test(r.a)), "who", rand); // "Have a tail, or it rains lemonade" is no question
  const AGREE = ["Then you can do it together!", "Two of a kind. Or three. Or five.", "You must be from the same kitchen."];
  const DIFFER = ["Good! Now each of you has one minute to talk the other one round.", "Even better. If everybody liked the same thing, there'd be no pizza left.", "Swap for a minute: say why the *other* one is best."];

  const rest = rests({ every: 5, stop: (n) => `That's ${n} hard choices! 🥣 Now make one up, and ask somebody near you: would you rather…?`,
    more: "🙃 More choices!", bye: "Bye! 👋 I'd rather you came back. That was an easy one.", again: "🙃 Just one more!" });
  const BOTH = ["Both? Oh! Then show us. What would that look like?", "Both at once! Now tell somebody about a day like that. What happens first?", "Why not? Stand up and act it out: both together!"];
  const another = () => rest.next(ask);
  const mixed = () => rest.next(mix);

  const talk = (next) => [
    ["🤝 We agree", () => say([["pongal", any(AGREE)]], next)],
    ["🙃 We don't!", () => say([["pongal", any(DIFFER)]], next)],
    next[0],
  ];

  function ask() {
    rest.did();
    const r = deal();
    const chose = (text) => () => say([[r.who, text], [r.who, `Now ask somebody near you. ${r.ask}`]], talk(NEXT));
    say([[r.who, "Would you rather…"]], [[r.a, chose(r.ifa)], [r.b, chose(r.ifb)]]);
  }

  const small = (text) => text[0].toLowerCase() + text.slice(1);
  function half() {
    const r = dealHalf();
    return any([{ who: r.who, does: r.a, then: r.ifa }, { who: r.who, does: r.b, then: r.ifb }]);
  }
  function mix() {
    rest.did();
    const two = [half(), half()];
    const chose = (h) => () => say([[h.who, h.then], ["poori", "And somebody near you? Ask!"]], talk(MIXED));
    say([["poori", "Shake, shake, shake… 🎲 Would you rather…"]], [
      ...two.map((h) => [h.does, chose(h)]),
      ["🌀 Both at once!", () => say([["poori", `${two[0].does}, *and* ${small(two[1].does)}!`], ...two.map((h) => [h.who, h.then]), ["poori", any(BOTH)]], MIXED)],
    ]);
  }
  const NEXT = [["Next one ▶", another], ["🎲 Mix two up", mixed]];
  const MIXED = [["🎲 Mix again", mixed], ["Next one ▶", another]];

  say([["poori", "This is a game for people who can't decide. Like me. Or maybe not like me. 🎈"], ["poori", "Every answer is right. But you have to say why!"]], [["Let's go ▶", ask]]);
})(window);
