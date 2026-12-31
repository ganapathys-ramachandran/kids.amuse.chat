// In-browser tests for the Fun chats: a few for each script, and a long random walk through every chat.
// tests/test_browser.py makes the page for each row of content/chats.md.
(function () {
  "use strict";
  const TOOL = document.body.dataset.tool;
  const SCRIPT = document.body.dataset.script;
  const TABLES = document.getElementById("fun").dataset.tables.split(" ").map((n) => window.AmuseData[n]);
  const rows = TABLES[0];
  const tests = [];
  const test = (name, fn) => tests.push({ name, fn });
  const $$ = (s) => [...document.querySelectorAll(s)];
  const labels = () => $$(".reply").map((b) => b.textContent);
  const lastBubble = () => $$(".bubble").pop().textContent;
  function assert(c, msg) {
    if (!c) throw new Error(msg || "assertion failed");
  }
  async function ready() {
    for (let i = 0; i < 1000; i++) {
      if ($$(".reply:not(:disabled)").length) return;
      await new Promise((r) => setTimeout(r, 20));
    }
    throw new Error("no replies came");
  }
  async function tap(text) {
    await ready();
    const b = $$(".reply").find((x) => x.textContent === text) || $$(".reply").find((x) => x.textContent.includes(text)); // "Six" is not "Sixty"
    assert(b, `no reply "${text}" in ${labels()}`);
    b.click();
    await ready();
    const mine = $$(".msg-me").pop();
    const header = document.querySelector(".site-header");
    const top = mine.nextElementSibling.getBoundingClientRect().top;
    assert(top >= (header ? header.getBoundingClientRect().bottom : 0), `"${text}": the answer starts off the screen (${top})`);
  }
  const BYE = "👋 Bye for now";
  // Asks for another one, and says "more" whenever Pongal takes a rest. Returns true if he did.
  async function another(text) {
    await tap(text);
    if (!labels().includes(BYE)) return false;
    assert(labels().length === 2 && /^That's \d+ /.test(lastBubble()), lastBubble());
    await tap("More");
    return true;
  }
  const plain = (t) => t.replaceAll("*", "");

  if (TOOL === "jokes") {
    test("friends say hello, and offer every kind of joke", async () => {
      await ready();
      assert($$(".bubble").length === 3 && labels().length === 1 + new Set(rows.map((r) => r.kind)).size, String(labels()));
    });
    test("a joke waits for its reply, then the punchline lands", async () => {
      await tap("Food");
      const row = rows.find((r) => r.ask === lastBubble());
      assert(row && row.kind === "🥞 Food" && labels().join() === row.reply, lastBubble());
      await tap(row.reply);
      assert(lastBubble() === plain(row.punch), lastBubble());
      assert($$(".msg-me").pop().textContent === row.reply, "the child's own bubble");
    });
    test("knock knock takes three lines", async () => {
      await tap("Pick a kind");
      await tap("Knock knock");
      assert(lastBubble() === "Knock, knock!" && labels().join() === "Who's there?");
      await tap("Who's there?");
      const row = rows.find((r) => r.reply.endsWith(" who?") && `${r.ask}.` === lastBubble());
      await tap(row.reply);
      assert(lastBubble() === plain(row.punch));
    });
    test("every joke is told, with a real face and name", async () => {
      await tap("Pick a kind");
      await tap("Surprise me");
      const heard = new Set();
      for (let i = 0; i < rows.length * 3 && heard.size < rows.length; i++) {
        while (labels().length === 1) await tap(labels()[0]);
        const row = rows.find((r) => plain(r.punch) === lastBubble());
        assert(row, lastBubble());
        heard.add(row);
        const face = $$(".msg-body .msg-name").pop();
        assert(face && face.textContent && face.textContent !== "undefined");
        await another("Another");
      }
      while (labels().length === 1) await tap(labels()[0]);
      assert(heard.size === rows.length, `${heard.size} of ${rows.length}`);
      assert($$(".log > *").length <= 60, "old bubbles go");
    });
    test("groaning is welcome, and the child can take a turn", async () => {
      await tap("Groan");
      await tap("My turn");
      assert(/What happened/.test(lastBubble()));
      await tap("They groaned");
      await tap("Another");
    });
  } else if (TOOL === "pictures") {
    const row = () => { const p = $$(".bubble.pictures").pop(); return rows.find((r) => r.pictures === p.textContent); };
    test("every kind and a mix, and the puzzle is big", async () => {
      await ready();
      assert(labels().join() === ["🎲 Mix them up", ...new Set(rows.map((r) => r.kind)), "🙈 My own"].join(), String(labels()));
      await tap("Word sums");
      assert(row().kind === "🧩 Word sums" && lastBubble() === row().pictures, lastBubble());
      assert(parseFloat(getComputedStyle($$(".bubble").pop()).fontSize) > 30, "big pictures");
      assert($$(".bubble.pictures").length === 1, "words stay their own size");
    });
    test("a hint, once; a wrong guess goes away and helps, too", async () => {
      const r = row();
      await tap("A hint");
      assert(lastBubble() === `💡 ${r.hint}` && labels().length === 3, lastBubble());
      await tap(r.wrong1);
      assert(lastBubble().includes(r.hint) && labels().length === 2, lastBubble());
      await tap(r.right);
      assert(lastBubble() === r.why, lastBubble());
    });
    test("after four, it's the child's turn to draw one", async () => {
      for (let i = 0; i < 3; i++) {
        await tap("Next one");
        await tap(row().right);
      }
      assert(/That's 4! Now make one yourself/.test(lastBubble()), lastBubble());
    });
    test("what's cooking: after four, a dinner to write in pictures", async () => {
      await tap("Other puzzles");
      await tap("What's cooking?");
      assert(row().kind === "🍲 What's cooking?" && $$(".bubble").slice(-2)[0].textContent.includes("What comes out?"), lastBubble());
      for (let i = 0; i < 4; i++) {
        await tap(row().right);
        if (i < 3) await tap("Next one");
      }
      assert(/That's 8!.*today's dinner/.test(lastBubble()), lastBubble());
    });
    test("every puzzle comes, and its answer is accepted", async () => {
      await tap("Other puzzles");
      await tap("Mix them up");
      const seen = new Set();
      for (let i = 0; i < 2 * rows.length && seen.size < rows.length; i++) { // the first few were dealt already
        const r = row();
        seen.add(r.pictures);
        await tap(r.right);
        await tap(labels()[0]);
      }
      assert(seen.size === rows.length, `${seen.size} of ${rows.length}`);
    });
    test("every kind asks its own question, and our own stories are there", async () => {
      const kinds = [...new Set(rows.map((r) => r.kind))];
      const asked = [];
      await tap(row().right);
      for (const kind of kinds) {
        await tap("Other puzzles");
        await tap(kind);
        assert(row().kind === kind, lastBubble());
        asked.push($$(".bubble").slice(-2)[0].textContent);
        await tap(row().right);
      }
      assert(new Set(asked).size === kinds.length && asked.every((q) => /\?$/.test(q) && !/undefined/.test(q)), asked.join(" / "));
      assert(rows.filter((r) => /our story shelf/.test(r.kind)).length >= 8, "our own stories");
    });
    test("🙈 My own: a puzzle written with taps, that somebody else guesses", async () => {
      await tap("Other puzzles");
      await tap("My own");
      const names = labels().slice(0, -1);
      assert(names.length === 7 && !labels().some((l) => /That's it/.test(l)), String(labels()));
      const idea = await tap("Help me think") || lastBubble();
      await tap("Another idea");
      assert(lastBubble() !== idea, "a new one");
      const all = [];
      for (const name of names) { // every shelf has its own twelve
        await tap(name);
        assert(labels().length === 13, `${name}: ${labels()}`);
        assert($$(".reply").slice(0, 12).every((b) => b.offsetWidth >= 44 && b.offsetHeight >= 40 && parseFloat(getComputedStyle(b).fontSize) > 25), "big enough for a finger");
        all.push(...labels().slice(0, 12));
        await tap("Shelves");
      }
      assert(new Set(all).size === 84 && all.every((p) => !/[a-z0-9]/i.test(p)), "no picture twice");
      await tap("Outside");
      await tap("🌧️");
      assert(lastBubble() === "🌧️" && !labels().some((l) => /That's it/.test(l)), "one picture is no puzzle yet");
      await tap("Things");
      await tap("👟");
      await tap("Take one back");
      assert(lastBubble() === "🌧️", lastBubble());
      await tap("Things");
      await tap("🧥");
      assert(lastBubble() === "🌧️ 🧥" && $$(".bubble").pop().classList.contains("pictures"), lastBubble());
      await tap("That's it");
      assert(lastBubble() === "🌧️ 🧥" && $$(".bubble").length === 2, "the making is gone");
      await tap("A hint");
      assert(/Writer, your turn/.test($$(".bubble").slice(-2)[0].textContent) && labels().join() === "🎉 Got it!,🙊 Tell us!", String(labels()));
      await tap("Got it");
      await tap("My turn to write");
      for (let i = 0; i < 6; i++) { await tap("Animals"); await tap("🐘"); }
      assert(lastBubble().split(" ").length === 6 && labels().join() === "✅ That's it!,↩️ Take one back", String(labels()));
    });
  } else if (TOOL === "trivia") {
    const row = () => rows.find((r) => $$(".bubble").some((b) => b === $$(".bubble").pop() && b.textContent === r.question));
    test("Vadai says hello, and offers every topic", async () => {
      await ready();
      const topics = [...new Set(rows.map((r) => r.topic))];
      assert(labels().slice(1).join() === topics.join(), String(labels()));
    });
    test("a wrong guess is never scolded: it goes away and you guess again", async () => {
      await tap("Space");
      const r = row();
      assert(r && r.topic === "🚀 Space", lastBubble());
      await tap(r.wrong1);
      assert(/another go/.test(lastBubble()) && !labels().includes(r.wrong1) && labels().includes(r.right), String(labels()));
      await tap(r.right);
      assert(lastBubble() === r.why, lastBubble());
    });
    test("a grown-up can be asked, once, and the answers stay", async () => {
      await tap("Next one");
      const r = row();
      await tap("Ask a grown-up");
      assert(labels().length === 3 && labels().includes(r.right), String(labels()));
      await tap(r.right);
    });
    test("every fifth question ends a round, and the count is right", async () => {
      for (let i = 0; i < 3; i++) {
        await tap("Next one");
        await tap(row().right);
      }
      assert(/You knew 4 straight away/.test(lastBubble()), lastBubble());
    });
    test("🙋 Quiz Vadai: three guesses, never the same number twice, and the third is sure", async () => {
      const guessed = () => Number((/^Is it number (\d)\?$/.exec(lastBubble()) || [])[1]);
      await tap("Quiz Vadai");
      for (const nopes of [0, 1, 2]) {
        await tap("Got one");
        await tap("said them");
        const seen = [guessed()];
        for (let i = 0; i < nopes; i++) {
          await tap("Nope");
          if (i < 1) seen.push(guessed());
        }
        assert(seen.every((n) => n >= 1 && n <= 3) && new Set(seen).size === seen.length, seen.join());
        if (nopes < 2) await tap("Yes!");
        else assert($$(".bubble").slice(-2)[0].textContent.includes(`Then it's number ${6 - seen[0] - seen[1]}!`), $$(".bubble").slice(-2)[0].textContent);
        assert(/somebody near you/.test(lastBubble()) && labels().length === 2, lastBubble());
        if (nopes < 2) await tap("Quiz Vadai again");
      }
      await tap("More questions");
      const r = row();
      assert(r, lastBubble());
      await tap(r.right);
    });
    test("every question gets asked, and its answer is accepted", async () => {
      await tap("Pick a topic");
      await tap("Surprise me");
      const asked = new Set();
      for (let i = 0; i < rows.length * 3 && asked.size < rows.length; i++) {
        const r = row();
        assert(r, lastBubble());
        asked.add(r);
        await tap(r.right);
        await tap("▶");
      }
      assert(asked.size === rows.length, `${asked.size} of ${rows.length}`);
    });
  } else if (SCRIPT === "guide") {
    test("every topic walks to its end, and the goodbye offers the others", async () => {
      const topics = [...new Set(rows.map((r) => r.topic))].slice(1, -1);
      const hellos = rows.filter((x) => x.topic === "hello");
      assert(hellos.length === 1, "one hello, with the choices right under it");
      await ready();
      const MORE = "🔽 More of them"; // when there are too many for a phone
      const offered = async () => {
        const seen = labels().filter((l) => l !== MORE);
        while (labels().includes(MORE)) {
          assert(labels().length <= 10, String(labels()));
          await tap(MORE);
          if (seen.includes(labels()[0])) break; // round again to the first page
          seen.push(...labels().filter((l) => l !== MORE));
        }
        return seen;
      };
      assert((await offered()).join() === topics.join(), String(labels()));
      for (const t of topics) {
        if (!labels().includes(t) && !labels().includes(MORE)) await tap("Something else");
        for (let i = 0; i < topics.length && !labels().includes(t); i++) await tap(MORE);
        await tap(t);
        for (const r of rows.filter((x) => x.topic === t)) {
          assert(lastBubble() === plain(r.say), lastBubble());
          await tap(r.tap);
        }
        assert(lastBubble() === plain(rows[rows.length - 1].say), lastBubble());
        const others = await offered();
        assert(!others.includes(t) && others.length === topics.length - 1, String(others));
      }
    });
  } else if (TOOL === "story") {
    test("a story is told piece by piece, then as a whole, with every name filled in", async () => {
      await tap("help");
      const D = window.AmuseData;
      const picked = [];
      for (const kind of ["hero", "place", "trouble", "helper", "plan", "ending"]) {
        await ready();
        const all = kind === "plan" ? D["story-plans"].filter((p) => p.trouble === picked[2].id) : D["story-pieces"].filter((p) => p.kind === kind);
        const offered = labels().slice(0, -1);
        assert(offered.length === Math.min(6, all.length) && offered.every((l) => all.some((r) => r.label === l)), `${kind}: ${labels()}`);
        assert(/You choose/.test(labels().pop()), "and a surprise");
        picked.push(all.find((r) => r.label === offered[0]));
        await tap(offered[0]);
      }
      await tap("whole story");
      const last = $$(".bubble").slice(-6).map((b) => b.textContent);
      assert(/^Once there was /.test(last[0]) && /The end\.$/.test(last[5]), last.join("\n"));
      assert(!/[{}]/.test(last.join()) && last[1].includes(picked[0].name) && last[5].toLowerCase().includes(picked[3].name.toLowerCase()), last.join("\n"));
      await ready();
      await tap("Make it a book");
      const how = $$(".bubble").slice(-3).map((b) => b.textContent);
      assert(how[1].includes(`${picked[0].name} and ${picked[2].name}.`), `its title: ${how[1]}`);
      assert(how[2].includes(picked[0].name) && how[2].includes(picked[3].name), how[2]);
      await ready();
      await tap("What happened next");
      await ready();
      assert(/The next morning/.test(lastBubble()) && labels().some((l) => /Make it a book/.test(l)) && labels().some((l) => /A new story/.test(l)), labels().join());
    });
    test("🔀 Change it: one piece becomes another, and the rest of the story stays", async () => {
      const D = window.AmuseData;
      const told = () => $$(".bubble").slice(-6).map((b) => b.textContent);
      const change = async (part) => {
        await ready();
        await tap("Change it");
        await ready();
        assert(labels().length === 6, labels().join());
        await tap(part);
        await ready();
      };
      await tap("A new story");
      for (let k = 0; k < 6; k++) await ready(), await tap("You choose");
      await ready();
      assert(labels().some((l) => /whole story/.test(l)) && labels().some((l) => /Change it/.test(l)), labels().join());
      await tap("whole story");
      const before = told();
      await change("Where it happens");
      const places = labels().slice(0, -1);
      assert(places.length >= 5 && places.every((l) => D["story-pieces"].some((p) => p.kind === "place" && p.label === l)), places.join());
      await tap(places[0]);
      await ready();
      let now = told();
      assert(now[1] !== before[1] && [0, 2, 3, 4, 5].every((i) => now[i] === before[i]), now.join("\n"));
      await change("Who it's about");
      const hero = D["story-pieces"].find((p) => p.kind === "hero" && p.label === labels()[0]);
      await tap(hero.label);
      await ready();
      now = told();
      assert(now[1].includes(hero.name) && now[3].replace(/[{}]/g, "?") === now[3], "the new name is everywhere: " + now.join("\n"));
      await change("What goes wrong");
      const trouble = D["story-pieces"].find((p) => p.kind === "trouble" && p.label === labels()[0]);
      await tap(trouble.label);
      await ready();
      const plans = D["story-plans"].filter((p) => p.trouble === trouble.id).map((p) => p.label);
      assert(labels().slice(0, -1).every((l) => plans.includes(l)), "new trouble, new plan: " + labels().join());
      await tap(labels()[0]);
      await ready();
      assert(told().length === 6 && /^Once there was /.test(told()[0]) && !/[{}]|undefined/.test(told().join()), told().join("\n"));
    });
  } else if (TOOL === "fortunes") {
    test("♨️ any idli has a new note in it, it can be passed on, made up, and the end says it's only a joke", async () => {
      const [FORTUNES] = TABLES;
      const seen = new Set();
      await ready();
      for (let i = 0; i < 12; i++) {
        assert(labels().length === 3, labels().join());
        await tap(["left one", "middle one", "right one"][i % 3]);
        const f = FORTUNES.find((x) => lastBubble().includes(x.fortune));
        assert(f && !seen.has(f.fortune), `an old note: ${lastBubble()}`);
        seen.add(f.fortune);
        if (i % 4 === 1) {
          await tap("When will it");
          assert(!labels().some((l) => /When will it/.test(l)), "asked once");
        }
        await tap("Pass the plate");
      }
      await tap("left one");
      await tap("make one up");
      assert(/silly, and make it kind/.test(lastBubble()), lastBubble());
      await tap("full");
      assert(/come true/.test(lastBubble()), lastBubble());
    });
  } else if (TOOL === "awards") {
    const all = () => $$(".bubble").map((b) => b.textContent).join(" ");
    const prize = () => rows.find((r) => lastBubble().includes(`The golden spoon for ${r.award}!`));
    test("an envelope, a winner who does something, a tie, and nobody goes without", async () => {
      await tap("first envelope");
      const a = prize();
      assert(a && lastBubble().includes(a.emoji) && labels().length === 3, all());
      await tap("We have a winner");
      assert(lastBubble().startsWith("And now, live on stage: "), lastBubble());
      await tap("no spoon yet");
      assert(/really good at/.test(lastBubble()), lastBubble());
      await tap("Next envelope");
      const b = prize();
      assert(b && b !== a, "another prize");
      await tap("Another envelope");
      assert(prize() && ![a, b].includes(prize()), "and another");
      await tap("a tie");
      assert(all().includes("a spoon for each of you"), all());
      await tap("That's all");
      await tap("Just one more");
      assert(prize(), lastBubble());
    });
  } else if (TOOL === "act") {
    const all = () => $$(".bubble").map((b) => b.textContent).join(" ");
    const secret = () => rows.find((r) => all().includes(`You are ${r.act}.`));
    test("only the actor sees the secret, can look again, and it's told at the end", async () => {
      await tap("I'm the actor");
      const first = secret();
      assert(first && all().includes(first.how) && all().includes(first.emoji), all());
      await tap("Another one");
      const a = secret();
      assert(a && a !== first && !all().includes(first.act), "one at a time");
      await tap("Wipe it away");
      assert(!all().includes(a.act) && !all().includes(a.how) && !all().includes(a.emoji), "wiped away: " + all());
      await tap("I forgot");
      assert(!all().includes(a.act), "first the others look away");
      await tap("looking away");
      assert(secret() === a, "the same one again");
      await tap("Wipe it away");
      await tap("They got it");
      assert(all().includes(`It was ${a.act}!`), all());
      await tap("Who's next");
      await tap("I'm the actor");
      assert(secret() && secret() !== a && !all().includes(a.act), "a new one, on a clean page");
      await tap("Wipe it away");
      await tap("We give up");
      await tap("Bye for now");
      await tap("Just one more");
      assert(labels().length === 2 && labels().every((l) => /actor/.test(l)), labels().join());
    });
    test("two actors get one secret with something for each of them", async () => {
      const pair = () => TABLES[1].find((r) => all().includes(`You two are ${r.act}.`));
      await tap("two actors");
      const first = pair();
      assert(first && all().includes(first.how) && /who is who/.test(all()), all());
      await tap("Another one");
      const a = pair();
      assert(a && a !== first, "another one for two");
      await tap("Wipe it away");
      assert(!all().includes(a.act) && !all().includes(a.how), "wiped away: " + all());
      await tap("We forgot");
      await tap("looking away");
      assert(pair() === a, "the same one again");
      await tap("Wipe it away");
      await tap("They got it");
      assert(all().includes(`It was ${a.act}!`), all());
    });
  } else if (TOOL === "hunt") {
    const all = () => $$(".bubble").map((b) => b.textContent).join(" ");
    const place = () => rows.find((r) => all().includes(plain(r.clue)) && $$(".bubble").slice(-3).some((b) => b.textContent.endsWith(r.clue)));
    test("the hider hears a place, and the others can't scroll up to it", async () => {
      await tap("Yes, with a treasure");
      await tap("I'm the hider");
      const first = rows.find((r) => all().includes(r.hide));
      assert(first, all());
      await tap("Another place");
      const secret = rows.find((r) => all().includes(r.hide));
      assert(secret && secret !== first && !all().includes(first.hide), "one place at a time");
      await tap("It's hidden");
      assert(!all().includes(secret.hide) && !/Shhh/.test(all()), "wiped away: " + all());
      const been = [];
      for (let n = 1; n <= 4; n++) {
        assert(all().includes(`Clue ${n} of 5`), all());
        been.push(place().place);
        if (n === 2) {
          await tap("We haven't got one");
          assert(!been.includes(place().place), "another place, the same number");
          been.push(place().place);
          await tap("A hint");
          assert(rows.some((r) => r.hint === lastBubble()) && labels().length === 2, lastBubble());
        }
        await tap("Found it");
      }
      assert(new Set(been).size === 5 && !been.includes(secret.place), "never the secret place too early: " + been);
      assert(/The last clue/.test(all()) && place() === secret && labels().length === 2, all());
      await tap("I've got it");
      assert(/You found it/.test(all()) && labels().length === 3, all());
    });
    test("then the child hides it, or there's a hunt with no treasure at all", async () => {
      await tap("Now I'll hide it");
      await tap("I'm the hider");
      await tap("It's hidden");
      for (let i = 0; i < 4; i++) await tap("Found it");
      await tap("I've got it");
      await tap("Another hunt");
      await tap("No treasure");
      for (let i = 0; i < 5; i++) await tap("Found it");
      assert(/And the treasure\?/.test(lastBubble()), lastBubble());
      await tap("Bye for now");
      await tap("Just one more");
      assert(labels().length === 2, labels().join());
    });
  } else if (TOOL === "twisters") {
    test("make one up: a sound, who, what and where make a twister, and every piece has the sound in it", async () => {
      await ready();
      await tap("Make one up");
      const sounds = labels();
      assert(sounds.length === 4, String(sounds));
      for (const sound of sounds) {
        const letter = sound.split(" ")[1][0].toLowerCase();
        await tap(sound);
        const picked = [];
        for (let part = 0; part < 3; part++) {
          assert(labels().length === 3, String(labels()));
          for (const l of labels()) {
            const words = l.toLowerCase().split(" ");
            assert(part < 2 ? words[0][0] === letter && words.filter((w) => w[0] === letter).length >= 2 : words.some((w) => w[0] === letter), l);
          }
          picked.push(labels()[part]);
          await tap(picked[part]);
        }
        const line = `${picked.join(" ")}.`;
        assert($$(".bubble").some((b) => b.textContent === line), line);
        await tap("Done!");
        assert(lastBubble() === line, "and now fast: " + lastBubble());
        await tap("No mistakes");
        await tap("They did it");
        await tap("Make one up");
      }
    });
  } else if (TOOL === "riddles") {
    test("a child can make a riddle of their own, and go back to the others", async () => {
      await tap("Make my own");
      for (const step of ["Got one", "It's got something", "I know"]) {
        assert(labels().length === 1, labels().join());
        await tap(step);
      }
      assert(/What am I\?$/.test(lastBubble()) && labels().length === 2, lastBubble());
      await tap("gave up");
      await tap("Make another one");
      for (const step of ["Got one", "It's got something", "I know", "They got it", "Riddle me"]) await tap(step);
      assert(rows.some((r) => plain(r.riddle) === lastBubble()), lastBubble());
      for (const step of ["I know it", "Show me", "I was wrong"]) await tap(step);
      assert(labels().some((l) => /Make my own/.test(l)), "also after an answer");
    });
    test("clue by clue: four clues, one after the other, and the fewer you need the better", async () => {
      const clues = TABLES[1];
      const bubbles = (n) => $$(".bubble").slice(-n).map((b) => b.textContent);
      const secret = () => clues.find((c) => lastBubble() === `Clue 1: ${plain(c.one)}`);
      await tap("Clue by clue");
      await tap("First clue");
      const first = secret();
      assert(first && labels().join() === "🙋 Got it!,🔎 Next clue", lastBubble());
      for (const [i, c] of [first.two, first.three, first.four].entries()) {
        await tap("Next clue");
        assert(lastBubble() === `Clue ${i + 2}: ${plain(c)}`, lastBubble());
      }
      await tap("Tell us");
      assert(bubbles(2)[0].startsWith(first.answer) && !/right/.test(lastBubble()), bubbles(2).join());
      await tap("Another one");
      const second = secret();
      assert(second && second !== first, "a new secret");
      await tap("Got it");
      assert(bubbles(2)[0].startsWith(second.answer) && /one clue/.test(lastBubble()), bubbles(2).join());
      await tap("Riddles");
      assert(rows.some((r) => plain(r.riddle) === lastBubble()), "and back to the riddles");
    });
  } else if (TOOL === "fib") {
    test("a true thing is never called a fib, and the fib is caught", async () => {
      await tap("ready");
      for (let i = 0; i < rows.length; i++) {
        const said = $$(".bubble").slice(-3).map((b) => b.textContent.slice(3));
        const r = rows.find((x) => said.includes(x.fib));
        const right = said.indexOf(r.fib) + 1;
        const wrong = (right % 3) + 1;
        await tap(`Number ${wrong}`);
        assert(/it's true/.test(lastBubble()) && labels().length === 2, lastBubble());
        await tap(`Number ${right}`);
        assert(lastBubble() === plain(r.why), lastBubble());
        await another("Another");
      }
    });
    test("my turn: a child who can't think of anything gets a new idea each time, and can still say how it went", async () => {
      if (labels().some((l) => l.startsWith("Number"))) for (let n = 1; n <= 3 && !labels().some((l) => l.includes("My turn")); n++) await tap(`Number ${n}`);
      await tap("My turn");
      await tap("Help me think");
      const seen = new Set();
      for (let i = 0; i < 6; i++) {
        const [about, fib] = $$(".bubble").slice(-3).map((b) => b.textContent);
        assert(/\?$/.test(about) && fib.startsWith("Then slip in a fib:") && !seen.has(about), about);
        seen.add(about);
        assert(labels().length === 3 && labels()[0] === "They caught me!", String(labels()));
        if (i < 5) await tap("Another idea");
      }
      await tap("I fooled them");
      assert(/tell them the truth/.test(lastBubble()), lastBubble());
      await another("Another");
    });
  } else if (TOOL === "show") {
    const bubbles = (n) => $$(".bubble").slice(-n).map((b) => b.textContent);
    const [, JOKES, RIDDLES, TWISTERS] = TABLES;
    const picked = {};
    test("a stage name of two words, and three things to choose from for each act", async () => {
      await tap("It's me");
      assert(labels().length === 4 && labels().every((l) => rows.some((r) => r.first === l)), String(labels()));
      picked.first = labels()[1];
      await tap(picked.first);
      picked.last = labels()[2];
      await tap(picked.last);
      assert(bubbles(2)[0].startsWith(`The ${picked.first} ${picked.last}!`) && labels().length === 4, String(bubbles(2)));
      const before = labels().slice(0, 3);
      await tap("Show me others");
      assert(labels().length === 4 && labels().slice(0, 3).every((l) => !before.includes(l)), "three new ones");
    });
    test("every act is shown to the end before the show, so nobody is stuck on stage", async () => {
      picked.joke = JOKES.find((r) => r.ask === labels()[0]);
      await tap(labels()[0]);
      assert(bubbles(2)[0].endsWith(plain(picked.joke.punch)), bubbles(2)[0]);
      picked.knock = JOKES.find((r) => `🚪 ${r.ask}` === labels()[1]);
      await tap(labels()[1]);
      assert(bubbles(2)[0].endsWith(plain(picked.knock.punch)), bubbles(2)[0]);
      picked.riddle = RIDDLES.find((r) => plain(r.riddle) === labels()[2]);
      await tap(labels()[2]);
      assert(bubbles(2)[0].includes(picked.riddle.answer), bubbles(2)[0]);
      picked.twister = TWISTERS.find((r) => labels()[0].endsWith(r.line));
      await tap(labels()[0]);
      assert(/1\. a joke .*2\. a knock-knock .*3\. a riddle .*4\. a tongue twister/.test(bubbles(2)[0]) && labels().join() === "🎬 Start the show!", bubbles(2)[0]);
    });
    const perform = async (first) => {
      const { joke, knock, riddle, twister } = picked;
      const said = [];
      const hear = () => $$(".msg-me").pop() && said.push(...bubbles(3).filter((b) => b.startsWith("🎤") && !said.includes(b)));
      await tap(first); hear();
      for (const t of ["They clapped", joke.reply, "Next act", "Who's there?", knock.reply, "Next act", "They need a hint", "Tell them", "Next act", "Now everybody", "The end"]) { await tap(t); hear(); }
      for (const line of [`Please welcome… The ${picked.first} ${picked.last}!`, joke.ask, joke.punch, "Knock, knock!", `${knock.ask}.`, knock.punch, riddle.riddle, riddle.hint, riddle.answer, twister.line])
        assert(said.includes(`🎤 ${plain(line)}`), `"${line}" was not said: ${said.join(" | ")}`);
      assert(/^🎤 Thank you/.test(bubbles(3)[0]) && labels().length === 3, bubbles(3)[0]);
    };
    test("the show: every line to say has a 🎤, in the right order, and it can be done again for somebody who missed it", async () => {
      await perform("Start the show");
      await perform("The same show again");
      await tap("Bye for now");
      await tap("One more show");
      assert(labels().length === 4 && !labels().includes(picked.first), "new names first");
    });
  } else if (TOOL === "guess") {
    const animals = window.FunLogic.animals(rows);
    const asked = () => TABLES[1].find((q) => lastBubble().replace(/^\d+\. /, "") === plain(q.ask));
    test("Vadai finds the elephant from honest answers, and says which clue gave it away", async () => {
      await tap("I'll think of one");
      await tap("I've got one");
      const elephant = animals.find((a) => a.name === "an elephant");
      let n = 0;
      for (; asked(); n++) await tap({ yes: "Yes", no: "No", maybe: "Not sure" }[elephant.is(asked().id)]);
      assert(n >= 4 && n <= 14, `${n} questions`);
      assert(lastBubble() === "Is it an elephant? 🐘", lastBubble());
      await tap("How did you know");
      assert(/^It was .+ that told me\. And \d+ good answers from you\.$/.test(lastBubble()), lastBubble());
    });
    test("three wrong guesses, and the child has won", async () => {
      await tap("I'll think of one");
      await tap("I've got one");
      let guesses = 0;
      for (let i = 0; i < 40 && !labels().some((l) => l.includes("I'll guess yours")); i++) {
        if (!asked()) guesses++;
        await tap(asked() ? "Not sure" : "No!");
      }
      assert(guesses === 3 && $$(".bubble").slice(-2)[0].textContent.startsWith("You win! 🏆"), `${guesses} guesses`);
    });
    test("the child guesses: the answers are true, the number goes down, and the right one is always there to tap", async () => {
      await tap("I'll guess yours");
      const heard = [];
      for (let i = 0; i < 14 && labels().length > 1; i++) {
        const q = TABLES[1].find((x) => labels().includes(x.tap));
        if (!q) break;
        await tap(q.tap);
        heard.push([q.id, lastBubble().startsWith("Yes") ? "yes" : lastBubble().startsWith("No") ? "no" : "maybe"]);
      }
      const fits = () => animals.filter((a) => heard.every(([id, x]) => x === "maybe" || [x, "maybe"].includes(a.is(id))));
      const left = fits().length;
      assert(left < 12, `${left} left`);
      for (let i = 0; i < left && !/^Yes, /.test($$(".bubble").slice(-2)[0].textContent); i++) {
        await tap("I know it");
        const name = labels()[0];
        assert(fits().some((a) => name === `${a.emoji} ${a.name}`), `${name} doesn't fit what Vadai said`);
        await tap(name);
      }
      assert(/^Yes, an? .+ You found it with \d+ questions/.test($$(".bubble").slice(-2)[0].textContent), lastBubble());
    });
  } else if (TOOL === "today") {
    test("today is a joke, a riddle and a question, the same each time", async () => {
      const L = window.FunLogic;
      const [joke, riddle, trivia] = TABLES.map((t) => L.ofTheDay(t, L.dayNumber(new Date())));
      await tap("joke");
      while (labels().length === 1) await tap(labels()[0]);
      assert(lastBubble() === plain(joke.punch), lastBubble());
      await tap("riddle");
      assert(lastBubble() === plain(riddle.riddle), lastBubble());
      await tap("Show me");
      await tap("question");
      assert(lastBubble() === trivia.question, lastBubble());
      await tap(trivia.right);
      assert(/come back tomorrow/.test(lastBubble()));
    });
    test("a page left open overnight has tomorrow's fun when somebody comes back to it", async () => {
      const L = window.FunLogic;
      const back = () => document.dispatchEvent(new Event("visibilitychange"));
      const before = lastBubble();
      back();
      await ready();
      assert(lastBubble() === before, "the same day: nobody interrupts the chat");
      const now = new Date();
      window.FunToday = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
      back();
      await ready();
      assert(/new day/.test(lastBubble()), lastBubble());
      const joke = L.ofTheDay(TABLES[0], L.dayNumber(window.FunToday));
      await tap("joke");
      while (labels().length === 1) await tap(labels()[0]);
      assert(lastBubble() === plain(joke.punch), lastBubble());
    });
  }

  if (TOOL === "rather") test("🔮 Guess my answer: four turns, both choices on the screen, and a score for the pair", async () => {
    const rows = window.AmuseData.rather;
    const said = () => $$(".bubble").map((n) => n.textContent);
    await ready();
    for (const [start, hits, end] of [["(for two)", 4, /^All four!/], ["Play again", 3, /^3 out of 4!/], ["Play again", 1, /^One out of four!/], ["Play again", 0, /^None at all!/]]) {
      await tap(start);
      for (let turn = 1; turn <= 4; turn++) {
        const [hello, , one, two] = said().slice(-5);
        assert(turn === 1 ? /thinker/.test(hello) : hello.startsWith(`Turn ${turn} of 4`), hello);
        assert(rows.some((r) => one.endsWith(plain(r.a)) && two.endsWith(plain(r.b))), `${one} / ${two}`);
        await tap("We're ready");
        assert(labels().length === 2, labels().join(" / "));
        await tap(turn <= hits ? "The same!" : "Different!");
        if (turn < 4) await tap("Swap");
      }
      await tap("How did we do?");
      assert(end.test(lastBubble()), lastBubble());
    }
    await tap("Next one");
    assert(labels().length === 2, "and back to the questions for one, where the next test starts");
  });

  if (TOOL === "rather") test("🎲 Mix two up: one choice from each of two questions, each with its own answer, and both at once", async () => {
    const rows = window.AmuseData.rather;
    const answer = {};
    rows.forEach((r) => { answer[r.a] = [r, r.ifa]; answer[r.b] = [r, r.ifb]; });
    await ready();
    assert(labels().length === 2, "a written question has two answers");
    await tap(labels()[0]);
    await tap("We agree");
    await tap("Mix two up");
    for (let i = 0; i < 12; i++) {
      if (labels().includes(BYE)) await tap("More");
      const [a, b, both] = labels();
      assert(answer[a] && answer[b] && answer[a][0] !== answer[b][0] && both === "🌀 Both at once!", labels().join(" / "));
      assert(!/^It /.test(a + b), "no weather in a mix");
      const picks = [a, b, both][i % 3];
      await tap(picks);
      const said = $$(".bubble").map((n) => n.textContent);
      for (const x of picks === both ? [a, b] : [picks]) assert(said.slice(-3).includes(plain(answer[x][1])), `${x}: ${said.slice(-3).join(" / ")}`);
      if (picks === both) assert(said.slice(-4)[0].toLowerCase() === `${a}, and ${b}!`.toLowerCase(), "the pair is said, for its buttons are gone: " + said.slice(-4)[0]);
      await tap(picks === both ? "Mix again" : i % 2 ? "Mix again" : "We don't");
      if (labels().includes("🎲 Mix again")) await tap("Mix again");
    }
  });

  const RESTS = { jokes: [6, "Another"], riddles: [5, "Another riddle"], rather: [5, "Next one"], fib: [5, "Another one"], twisters: [4, "Another one"] };
  if (RESTS[TOOL]) test("after a few there's a good place to stop, with the right count, and a goodbye that lets you back in", async () => {
    const [every, next] = RESTS[TOOL];
    // From one "another?" to the next, always by the first reply (in Spot the fib, until the fib is caught).
    const finish = async () => {
      for (let i = 0; i < 12 && !labels().some((l) => l.includes(next)); i++) await tap(labels()[0]);
    };
    await ready();
    let rests = 0;
    let since = 0;
    let before = 0;
    for (let i = 0; i < every * 4 && rests < 2; i++) {
      await finish();
      await tap(next);
      since++;
      if (!labels().includes(BYE)) continue;
      const n = Number(lastBubble().match(/^That's (\d+) /)[1]);
      if (rests) assert(since === every && n === before + every, `${n} after ${before}, ${since} later`);
      before = n;
      rests++;
      since = 0;
      if (rests === 1) await tap("More");
    }
    assert(rests === 2, `${rests} rests`);
    await tap(BYE);
    assert(/^Bye! 👋/.test(lastBubble()) && labels().length === 1, String(labels()));
    await tap("Just one more");
    assert(!labels().includes(BYE), "and off we go again");
    await finish();
    await tap(next);
    assert(labels().includes(BYE) && lastBubble().startsWith(`That's ${before + 1} `), `one more means one: ${lastBubble()}`);
  });

  test("a keyboard keeps its place: after an answer the first new reply has the focus, but a tap moves nothing", async () => {
    await ready();
    const first = () => $$(".reply")[0];
    for (let i = 0; i < 3; i++) {
      const b = first();
      b.focus();
      b.click();
      await ready();
      assert(first() !== b && document.activeElement === first(), `the focus is on ${document.activeElement.outerHTML.slice(0, 60)}`);
    }
    first().blur();
    first().dispatchEvent(new MouseEvent("click", { bubbles: true, detail: 1 }));
    await ready();
    assert(document.activeElement === document.body, "a tap doesn't move the focus");
  });

  // For every chat, including ones nobody has written a test for: tap about, and see that it never gets stuck.
  test("a long random walk never gets stuck, empty or too long for a phone", async () => {
    let seed = 42;
    const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 250; i++) {
      await ready();
      const all = labels();
      // Ten at most, or fourteen short ones (two or three sit in a row): both fit a phone.
      assert(all.length >= 1 && all.length <= (all.join("").length <= 160 ? 14 : 10), `${all.length} replies: ${all}`);
      assert(new Set(all).size === all.length, "two replies are the same: " + all);
      const most = TOOL === "show" && all.length <= 4 ? 60 : 28; // in the show a reply is a whole joke or riddle to choose, never more than three and "others"
      for (const l of all) assert((l.length >= 2 || /[^\x00-\x7f]/.test(l)) && l.length <= most, `"${l}" is ${l.length} letters`);
      assert(lastBubble().trim() && lastBubble().length <= 330, lastBubble());
      assert(!/[*{}]|\bnull\b|\bundefined\b/.test($$(".bubble").map((b) => b.textContent).join(" ")), "stray signs: " + lastBubble());
      await tap(all[Math.floor(rand() * all.length)]);
    }
    assert($$(".log > *").length <= 60, "old bubbles go");
    assert($$(".msg-name").every((n) => n.textContent && n.textContent !== "undefined"), "everybody has a name");
    assert($$(".face").every((n) => n.getBoundingClientRect().width > 10), "everybody has a face");
  });

  test("PRIVACY: nothing stored or sent", async () => {
    const spy = window.__spy;
    assert(spy.calls.length === 0, JSON.stringify(spy.calls.slice(0, 3)));
    assert(spy.errors.length === 0, JSON.stringify(spy.errors.slice(0, 3)));
    assert(location.href === spy.start.href, "URL changed");
    assert(!/\bnull\b|\bundefined\b|\*/.test(document.getElementById("fun").textContent), "stray text");
  });

  async function runAll() {
    const out = document.getElementById("results");
    const results = [];
    for (const t of tests) {
      try {
        await t.fn();
        results.push({ name: `${TOOL}: ${t.name}`, ok: true });
      } catch (e) {
        results.push({ name: `${TOOL}: ${t.name}`, ok: false, error: String((e && e.message) || e) });
      }
      out.textContent = JSON.stringify(results, null, 1);
    }
    out.dataset.status = results.every((r) => r.ok) ? "pass" : "fail";
  }
  runAll();
})();
