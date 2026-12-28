// The Make a story chat: the child picks the pieces (content/data/story-pieces.md, story-plans.md). Nothing is saved.
(function (root) {
  "use strict";
  const L = root.FunLogic;
  const { tables: [PIECES, PLANS], rand, say } = root.FunChat.start();
  const ASK = {
    hero: "Who is our story about?",
    place: "Where does it happen?",
    trouble: "Oh no. What goes wrong?",
    helper: "Who comes to help?",
    plan: "And what do they do?",
    ending: "How does it end?",
  };
  const ORDER = Object.keys(ASK);
  const CHOICES = 6; // as many as fit a phone; the next story gets other ones
  const hands = Object.fromEntries(ORDER.filter((k) => k !== "plan").map((k) => [k, L.hand(PIECES.filter((p) => p.kind === k), CHOICES, rand)]));

  function pick(picks) {
    const kind = ORDER[Object.keys(picks).length];
    if (!kind) return done(picks);
    const rows = kind === "plan" ? PLANS.filter((p) => p.trouble === picks.trouble.id) : hands[kind]();
    const told = Object.keys(picks).length ? [["idly", tell(picks)]] : [];
    const choose = (row) => pick({ ...picks, [kind]: row });
    return say([...told, ["pongal", ASK[kind]]], [...rows.map((r) => [r.label, () => choose(r)]), ["🎲 You choose", () => choose(L.any(rows, rand))]]);
  }
  // The newest part. Names that aren't picked yet can't be in it: the builder's checks make sure.
  function tell(picks) {
    const row = Object.values(picks).pop();
    return L.fill(row.text, Object.fromEntries(Object.entries(picks).map(([k, p]) => [k, p.name])));
  }
  function done(picks) {
    const all = L.story(picks).map((text) => ["idly", text]);
    say([["idly", tell(picks)], ["pongal", "What a story! And nobody has ever told it exactly like this. Will you read it out loud to somebody?"]], [
      ["📖 The whole story", () => say(all, [["🙋 What happened next?", next], ["A new story ▶", () => pick({})]])],
      ["A new story ▶", () => pick({})],
    ]);
  }
  function next() {
    say([["pongal", "That part isn't written down. You have to make it up! Take turns: one sentence each. Start with *The next morning…*"]], [["A new story ▶", () => pick({})]]);
  }

  say([["idly", "Once upon a time… hmm. I've got the beginning. But I need you for the rest. 📖"]], [["I'll help! ▶", () => pick({})]]);
})(window);
