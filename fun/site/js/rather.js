// The Would you rather chat (content/data/rather.md). No answer is wrong.
(function (root) {
  "use strict";
  const { tables: [ROWS], rand, any, say } = root.FunChat.start();
  const deal = root.FunLogic.dealer(ROWS, "who", rand);
  const AGREE = ["Then you can do it together!", "Two of a kind. Or three. Or five.", "You must be from the same kitchen."];
  const DIFFER = ["Good! Now each of you has one minute to talk the other one round.", "Even better. If everybody liked the same thing, there'd be no pizza left.", "Swap for a minute: say why the *other* one is best."];

  function ask() {
    const r = deal();
    const chose = (text) => () => say([[r.who, text], [r.who, `Now ask somebody near you. ${r.ask}`]], [
      ["🤝 We agree", () => say([["pongal", any(AGREE)]], next)],
      ["🙃 We don't!", () => say([["pongal", any(DIFFER)]], next)],
      ["Next one ▶", ask],
    ]);
    say([[r.who, "Would you rather…"]], [[r.a, chose(r.ifa)], [r.b, chose(r.ifb)]]);
  }
  const next = [["Next one ▶", ask]];

  say([["poori", "This is a game for people who can't decide. Like me. Or maybe not like me. 🎈"], ["poori", "Every answer is right. But you have to say why!"]], [["Let's go ▶", ask]]);
})(window);
