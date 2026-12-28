// The Tongue twisters chat (content/data/twisters.md): slowly, then fast, then the grown-up. Nobody listens in.
(function (root) {
  "use strict";
  const L = root.FunLogic;
  const { tables: [ROWS], rand, any, say } = root.FunChat.start();
  const deal = L.dealer(ROWS, "lang", rand);
  const OOPS = ["Wonderful! That wasn't even a word!", "My tongue has a knot in it, too.", "That's how new languages are born."];
  let lang = null;

  const langs = (label) => [[label, () => { lang = null; twist(); }], ...L.groups(ROWS, "lang").map((k) => [k, () => { lang = k; twist(); }])];

  function twist() {
    const r = deal(lang);
    const lines = [[r.who, `**${r.line}**`]];
    if (r.sound !== "-") lines.push([r.who, `Say it like this: *${r.sound}*`]);
    if (r.meaning !== "-") lines.push([r.who, `It means: ${r.meaning}`]);
    lines.push([r.who, "First very, very slowly. 🐢"]);
    say(lines, [["🐢 Done!", () => fast(r)], ["Another one", twist]]);
  }
  function fast(r) {
    say([[r.who, "Now three times, as fast as you can! 🐇"], [r.who, `**${r.line}**`]], [
      ["😎 No mistakes!", () => grown("Really? Then it's a grown-up's turn. Don't help them.")],
      ["🤪 My tongue fell over", () => grown(`${any(OOPS)} Now a grown-up has to try.`)],
    ]);
  }
  function grown(text) {
    say([["pongal", text]], [["😂 They got it wrong!", () => more("They always do. Give them a hug.")], ["😮 They did it!", () => more("Impossible! Give them a medal. Or a biscuit.")], ["Another one ▶", twist]]);
  }
  function more(text) {
    say([["pongal", text]], [["Another one ▶", twist], ["Pick a language", pick]]);
  }
  function pick() {
    say([["idly", "Which language shall we trip over?"]], langs("🎲 Surprise me"));
  }

  say([["idly", "Careful, these are slippery! 👅"], ["idly", "Each one gets three goes: slow, fast, and a grown-up."]], langs("🎲 Surprise me"));
})(window);
