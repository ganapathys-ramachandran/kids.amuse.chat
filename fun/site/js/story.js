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
    say([["idly", tell(picks)], ["pongal", "What a story! And nobody has ever told it exactly like this. Will you read it out loud to somebody?"]], [
      ["📖 The whole story", () => whole(picks)],
      ["🔀 Change it", () => change(picks)],
      again,
    ]);
  }
  function whole(picks) {
    say(L.story(picks).map((text) => ["idly", text]), [["📕 Make it a book", () => book(picks)], ["🙋 What happened next?", () => next(picks)], ["🔀 Change it", () => change(picks)], again]);
  }
  // One piece of a told story becomes another one ("what if it was a tiger?"), and the story is told again. New trouble needs a new plan, too.
  const PARTS = { hero: "⭐ Who it's about", place: "🗺️ Where it happens", trouble: "🙈 What goes wrong", helper: "🤝 Who helps", plan: "💡 What they do", ending: "🌟 How it ends" };
  function change(picks) {
    say([["pongal", "One small change, and it's another story! Which bit?"]], ORDER.map((k) => [PARTS[k], () => swap(picks, k)]));
  }
  function swap(picks, kind) {
    const all = kind === "plan" ? PLANS.filter((p) => p.trouble === picks.trouble.id) : hands[kind]();
    const rows = all.filter((r) => r !== picks[kind]);
    const choose = (row) => {
      const now = { ...picks, [kind]: row }; // the pieces keep their order
      return kind === "trouble" ? swap(now, "plan") : whole(now);
    };
    say([["pongal", ASK[kind]]], [...rows.map((r) => [r.label, () => choose(r)]), ["🎲 You choose", () => choose(L.any(rows, rand))]]);
  }
  const again = ["A new story ▶", () => pick({})];
  // On real paper, so nothing is lost when the page closes. The title comes from the child's own pieces.
  function book(picks) {
    const { hero, trouble, helper } = picks;
    say([["idly", "Get a sheet of paper and fold it in half. That's a book!"],
      ["idly", `On the front, write the title: **${hero.name} and ${trouble.name}**. And your own name: you're the author!`],
      ["pongal", `Inside, draw ${hero.name} on one side and ${helper.name} on the other. The back is for the ending. Who gets to read it first?`]],
    [["🙋 What happened next?", () => next(picks)], again]);
  }
  function next(picks) {
    say([["pongal", "That part isn't written down. You have to make it up! Take turns: one sentence each. Start with *The next morning…*"]], [["📕 Make it a book", () => book(picks)], again]);
  }

  say([["idly", "Once upon a time… hmm. I've got the beginning. But I need you for the rest. 📖"]], [["I'll help! ▶", () => pick({})]]);
})(window);
