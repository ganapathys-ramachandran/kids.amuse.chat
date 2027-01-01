// Node tests for the picture quizzes (Maths, Science, languages): node --test tests/quiz.test.js
"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const Q = require("../site/js/quiz-logic.js");
const WORDS = require("../site/js/data-language-words.js");
const LETTERS = require("../site/js/data-language-letters.js");
const THINGS = require("../site/js/data-science-things.js");
const STEPS = require("../site/js/data-science-steps.js");

function seeded(seed) {
  let s = seed % 2147483647 || 1;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}
const SCRIPT = { ta: "\\u0B80-\\u0BFF", hi: "\\u0900-\\u097F", sa: "\\u0900-\\u097F", es: "A-Za-zÁÉÍÓÚáéíóúüñ", de: "A-Za-zÄÖÜäöüß", fr: "A-Za-zÀ-ÿœ'\\-", zh: "\\u4E00-\\u9FFF" };
// How sounds are written: plain letters, or pinyin with its tone marks for Mandarin.
const SOUND = (l) => (l === "zh" ? "a-zāáǎàēéěèīíǐìōóǒòūúǔùüǖǘǚǜ" : "a-z");
const LESSONS = [["tamil", "ta"], ["hindi", "hi"], ["sanskrit", "sa"], ["spanish", "es"], ["german", "de"], ["french", "fr"], ["mandarin", "zh"]];
const right = (r) => r.options[r.answer];
function wellFormed(rounds, n, options = 3) {
  assert.equal(rounds.length, n);
  for (const r of rounds) {
    assert.equal(r.options.length, options, r.ask);
    assert.equal(new Set(r.options).size, options, `${r.ask}: every button is different`);
    assert.ok(r.answer >= 0 && r.ask && r.why);
  }
}

test("maths: the marked answer is right, and the only right one, in hundreds of games", () => {
  const places = new Set();
  for (let seed = 1; seed < 300; seed++) {
    const trays = Q.trays(seeded(seed));
    wellFormed(trays, 4);
    for (const r of trays) {
      assert.equal(Number(right(r)), r.tray[0] * r.tray[1]);
      places.add(r.answer);
    }
    const slices = Q.slices(seeded(seed));
    wellFormed(slices, 4);
    for (const r of slices) {
      const value = (t) => t.split("/").reduce((a, b) => a / b);
      assert.deepEqual(r.options.filter((o) => Math.abs(value(o) - r.pie[0] / r.pie[1]) < 1e-9), [right(r)], "one fraction fits");
    }
    const trails = Q.trails(seeded(seed));
    wellFormed(trails, 4);
    for (const r of trails) assert.equal(Number(right(r)), r.trail[3] + (r.trail[1] - r.trail[0]));
  }
  assert.equal(places.size, 3, "the answer isn't always in the same place");
});

test("maths 4-9: the marked answer is right, and the only right one, in hundreds of games", () => {
  for (let seed = 1; seed < 400; seed++) {
    const only = (r, value) => assert.deepEqual(r.options.filter((o) => o === String(value)), [right(r)], `${r.ask} ${r.options}`);
    const places = Q.places(seeded(seed));
    wellFormed(places, 4);
    for (const r of places) only(r, r.blocks[0] * 100 + r.blocks[1] * 10 + r.blocks[2]);
    const shares = Q.shares(seeded(seed));
    wellFormed(shares, 4);
    for (const r of shares) {
      const [total, friends] = r.ask.match(/\d+/g).map(Number);
      if (/each/.test(r.ask)) assert.equal(total % friends, 0, "no leftovers when asking how many each");
      only(r, /left over/.test(r.ask) ? total % friends : total / friends);
      assert.equal([...new Intl.Segmenter("en").segment(r.big.text)].length, total, "the picture shows them all");
      for (const o of r.options) assert.ok(Number(o) >= 0);
    }
    const changes = Q.changes(seeded(seed));
    wellFormed(changes, 4);
    for (const r of changes) {
      const [price, note] = r.ask.match(/\d+/g).map(Number);
      assert.ok(price > 0 && price < note);
      only(r, `₹${note - price}`);
    }
    const clocks = Q.clocks(seeded(seed));
    wellFormed(clocks, 4);
    for (const r of clocks) {
      only(r, `${r.clock[0]}:${String(r.clock[1]).padStart(2, "0")}`);
      for (const o of r.options) assert.match(o, /^([1-9]|1[0-2]):[0-5]\d$/);
    }
    const shapes = Q.shapes(seeded(seed));
    wellFormed(shapes, 4);
    for (const r of shapes) {
      only(r, r.shape.name);
      assert.ok(!(r.options.includes("Square") && r.options.includes("Rectangle")), "a square is a rectangle too");
    }
    const charts = Q.charts(seeded(seed));
    wellFormed(charts, 4);
    for (const r of charts) assert.equal(new Set(r.chart.map((v) => v.n)).size, r.chart.length, "no two bars the same");
    const [most, one, more, all] = charts;
    const count = (r, name) => r.chart.find((v) => v.name === name).n;
    assert.ok(right(most).endsWith(most.chart.slice().sort((a, b) => b.n - a.n)[0].name));
    only(one, count(one, one.ask.match(/the (\w+) come/)[1]));
    const [, a, b] = more.ask.match(/the (\w+) come than the (\w+)/);
    only(more, count(more, a) - count(more, b));
    only(all, all.chart.reduce((s, v) => s + v.n, 0));
  }
});

test("maths 10-15: the marked answer is right, and the only right one, in hundreds of games", () => {
  const num = (t) => Number(t.replace("−", "-").replace(/[^\d.-]/g, ""));
  const only = (r, want) => assert.deepEqual(r.options.filter((o) => num(o) === want), [right(r)], r.ask);
  for (let seed = 1; seed < 400; seed++) {
    const percents = Q.percents(seeded(seed));
    wellFormed(percents, 4);
    for (const r of percents) {
      const [price, off] = r.ask.match(/\d+/g).map(Number);
      assert.ok(Number.isInteger((price * off) / 100));
      only(r, (price * off) / 100);
    }
    const areas = Q.areas(seeded(seed));
    wellFormed(areas, 4);
    for (const r of areas) only(r, /edge/.test(r.ask) ? 2 * (r.floor[0] + r.floor[1]) : r.floor[0] * r.floor[1]);
    const temps = Q.temps(seeded(seed));
    wellFormed(temps, 4);
    for (const r of temps) {
      const [, from, by, way] = r.ask.match(/It's (−?\d+)°.*gets (\d+)° (\w+)/);
      const to = num(from) + (way === "warmer" ? 1 : -1) * Number(by);
      assert.ok(num(from) * to < 0, "passes zero");
      only(r, to);
    }
    const boxes = Q.boxes(seeded(seed));
    wellFormed(boxes, 4);
    for (const r of boxes) {
      const [left, total] = r.big.label.split(" = ");
      const value = (x) => Function(`return ${left.replace("x", x).replace("×", "*").replace("−", "-")}`)();
      assert.deepEqual(r.options.filter((o) => value(o) === Number(total)), [right(r)], r.big.label);
    }
    const angles = Q.angles(seeded(seed));
    wellFormed(angles, 4);
    for (const r of angles) {
      assert.ok(r.angle[0] >= 20 && r.angle[1] - r.angle[0] >= 10, String(r.angle));
      only(r, r.angle[1] - r.angle[0]);
    }
    const chances = Q.chances(seeded(seed));
    wellFormed(chances, 4);
    const jar = (r) => Object.fromEntries(r.big.label.match(/\d+ \w+/g).map((x) => x.split(" ").reverse()));
    const [first, ...rest] = chances;
    assert.equal(right(first).split(" ")[1], Object.entries(jar(first)).sort((a, b) => b[1] - a[1])[0][0]);
    for (const r of rest) {
      const all = Object.values(jar(r)).reduce((a, b) => a + Number(b), 0);
      assert.equal(right(r), `${jar(r)[r.ask.match(/it's (\w+)/)[1]]}/${all}`);
    }
  }
});

// Every game there is, as [name, rounds].
function everyGame(seed) {
  const rand = seeded(seed);
  const out = ["trays", "slices", "trails", "places", "shares", "changes", "clocks", "shapes", "charts", "percents", "areas", "temps", "boxes", "angles", "chances", "averages", "days", "ways"].map((g) => [g, Q[g](rand)]);
  for (const set of new Set(THINGS.map((r) => r.set))) out.push([set, Q.groups(THINGS, set, "which?", rand)]);
  for (const [, l] of LESSONS) {
    for (const set of new Set(WORDS.filter((r) => r.lang === l).map((r) => r.set))) out.push([`${l} ${set}`, Q.words(WORDS, l, set, rand)]);
    for (const set of ["vowels", "consonants"]) if (LETTERS.some((r) => r.lang === l && r.set === set)) out.push([`${l} ${set}`, Q.letters(LETTERS, l, set, rand)]);
    out.push([`${l} joins`, Q.joins(LETTERS, l, rand)]);
  }
  return out;
}

test("a wrong answer always gets help of its own, short, and never the answer itself", () => {
  for (let seed = 1; seed < 150; seed++) {
    for (const [game, rounds] of everyGame(seed)) for (const r of rounds) r.options.forEach((o, i) => {
      const tip = r.tips[i], where = `${game}: ${r.ask} [${o}] ${tip}`;
      if (i === r.answer) return assert.equal(tip, "", where);
      assert.ok(tip.length > 5 && tip.length <= 135, `${tip.length} letters. ${where}`);
      assert.doesNotMatch(tip, /undefined|NaN|null|\.\.$/, where);
      if (game !== "boxes") assert.ok(!tip.includes(`= ${right(r)}.`), `gives it away. ${where}`);
      if (/hello|animals|numbers/.test(game)) assert.ok(!tip.includes(right(r)), `gives it away. ${where}`);
    });
  }
});

test("the help knows the usual slips, and its own sums are right", () => {
  const seen = new Set();
  for (let seed = 1; seed < 400; seed++) {
    for (const [, rounds] of everyGame(seed).slice(0, 17)) for (const r of rounds) r.tips.forEach((tip, i) => {
      for (const [, a, op, b, c] of tip.matchAll(/(?<![×+−] |\d)(\d+)°? ([+−×]) (\d+)°? = (\d+)/g)) {
        assert.equal({ "+": +a + +b, "−": a - b, "×": a * b }[op], Number(c), tip);
        seen.add(op);
      }
      if (/^That's (\d+) \+ (\d+)/.test(tip)) assert.equal(String(+RegExp.$1 + +RegExp.$2), r.options[i], tip);
      if (/hands got swapped/.test(tip)) seen.add("clock");
      if (/tiles inside\. This/.test(tip)) assert.equal(Number(r.options[i]), r.floor[0] * r.floor[1], seen.add("area") && tip);
      if (/still pay/.test(tip)) seen.add("pay");
    });
  }
  assert.deepEqual([...seen].sort(), ["+", "area", "clock", "pay", "×", "−"].sort());
});

test("maths: the clock says the time in words, and quarter to 1 comes after 12", () => {
  const said = {};
  for (let seed = 1; seed < 400; seed++) for (const r of Q.clocks(seeded(seed))) said[right(r)] = r.why;
  assert.equal(Object.keys(said).length, 48);
  assert.equal(said["4:30"], "It's 4:30, or half past 4.");
  assert.equal(said["12:45"], "It's 12:45, or quarter to 1.");
  assert.equal(said["9:00"], "It's 9:00, or 9 o'clock.");
});

test("maths 17: the day is the one a real calendar gives", () => {
  const day = (d) => Q.DAYS[(d.getUTCDay() + 6) % 7];
  const plus = (y, n) => new Date(Date.UTC(y, 5, 1 + n)); // from 1 June
  for (let seed = 1; seed <= 200; seed++) {
    const rounds = Q.days(seeded(seed));
    wellFormed(rounds, 4);
    rounds.forEach((r, k) => {
      const from = Q.DAYS[r.week];
      assert.ok(r.ask.includes(from));
      // a real 1 June on that weekday, in a year with (or without) a 29 February before the next one
      let y = 2001;
      const leap = (x) => new Date(Date.UTC(x, 1, 29)).getUTCMonth() === 1;
      while (day(plus(y, 0)) !== from || (k > 1 && leap(y + 1) !== (k === 3))) y++;
      const n = k < 2 ? Number(r.ask.match(/in (\d+) days/)[1]) : 0;
      assert.equal(right(r), day(k < 2 ? plus(y, n) : plus(y + 1, 0)), r.ask);
      if (k < 2) assert.ok(n > 7 && n % 7, "more than a week, and never the same day");
    });
  }
});

test("maths 16: the average is what's left when the bags are levelled, one laddu at a time", () => {
  const level = (bags) => { // a second way: move one from the fullest to the emptiest until they're all the same
    const b = bags.slice();
    while (Math.max(...b) > Math.min(...b)) { b[b.indexOf(Math.max(...b))]--; b[b.indexOf(Math.min(...b))]++; }
    return b[0];
  };
  const turns = new Set();
  for (let seed = 1; seed <= 200; seed++) {
    const rounds = Q.averages(seeded(seed));
    wellFormed(rounds, 4);
    const bars = (r) => r.chart.map((v) => v.n);
    for (const r of rounds.slice(0, 3)) {
      assert.equal(right(r), String(level(bars(r))));
      assert.equal(new Set(r.options).size, 3);
      assert.ok(!bars(r).includes(level(bars(r))), "it can't be read off a bar");
    }
    const last = rounds[3];
    const [, mean, more] = last.ask.match(/average is (\d+)\..*with (\d+) in it/).map(Number);
    assert.equal(mean, level(bars(last)));
    const after = bars(last).concat(more).reduce((a, b) => a + b) / (bars(last).length + 1);
    assert.equal(right(last), after > mean ? "It goes up" : "It goes down");
    turns.add(right(last));
  }
  assert.equal(turns.size, 2, "both ways come up");
});

test("maths 18: every way counted one by one is as many as the marked answer", () => {
  const count = (sizes) => sizes.reduce((all, n) => all.flatMap((way) => Array.from({ length: n }, (_, i) => [...way, i])), [[]]).length;
  for (let seed = 1; seed <= 200; seed++) {
    const rounds = Q.ways(seeded(seed));
    wellFormed(rounds, 4);
    const n = rounds.map((r) => r.ask.match(/\d+/g).map(Number));
    assert.equal(right(rounds[0]), String(count(n[0])));
    assert.equal(right(rounds[1]), String(count(n[1])));
    assert.equal(right(rounds[2]), String(count([n[2][0], n[2][0]])));
    assert.equal(n[3][0], count([n[3][1], n[3][1]]));
    assert.equal(right(rounds[3]), String(count([n[3][1], n[3][1], n[3][1]])));
  }
});

test("science: every thing has its group; every game has something from each group", () => {
  for (const [set, names] of [["state", ["Solid", "Liquid", "Gas"]], ["sink", ["Sink", "Float"]], ["magnet", ["Sticks", "Doesn't stick"]],
    ["light", ["All of it", "Some of it", "None of it"]], ["sound", ["High", "Low"]], ["body", ["Heart", "Lungs", "Brain", "Bones", "Muscles"]],
    ["change", ["Can go back", "Can't go back"]], ["wire", ["Lights up", "Stays dark"]],
    ["bend", ["Bounces off", "Bends"]], ["atoms", ["One kind", "More than one"]], ["machine", ["Lever", "Ramp", "Wheel"]], ["tiny", ["Helpers", "Trouble"]]]) {
    for (let seed = 1; seed < 60; seed++) {
      const rounds = Q.groups(THINGS, set, "?", seeded(seed));
      wellFormed(rounds, 6, names.length);
      assert.deepEqual(rounds[0].options, names, "buttons stay in the same order");
      assert.deepEqual(new Set(rounds.map(right)), new Set(names));
      for (const r of rounds) assert.equal(THINGS.find((t) => t.set === set && r.ask.startsWith(`${t.name}:`)).group, right(r));
    }
  }
  for (const set of new Set(THINGS.map((t) => t.set))) {
    const own = THINGS.filter((t) => t.set === set);
    assert.ok(own.length >= 10, `${set}: enough things for a second game to feel new`);
    assert.equal(new Set(own.map((t) => t.name)).size, own.length, `${set}: no thing twice`);
  }
  const steps = (set) => STEPS.filter((s) => s.set === set).map((s) => s.step);
  assert.deepEqual(steps("planets"), ["Mercury", "Venus", "Earth", "Mars", "Jupiter", "Saturn", "Uranus", "Neptune"]);
  for (const set of ["seed", "rain", "chain", "seachain", "test", "life", "froglife"]) assert.equal(steps(set).length, 6);
});

test("languages: the same words in each, no duplicates, in their own script", () => {
  const langs = [...new Set(WORDS.map((w) => w.lang))];
  assert.deepEqual(langs.sort(), Object.keys(SCRIPT).sort());
  const OWN = ["story", "poem"]; // each language has its own
  const meanings = (l) => WORDS.filter((w) => w.lang === l && !OWN.includes(w.set)).map((w) => `${w.set}:${w.meaning}`);
  for (const l of langs) {
    assert.deepEqual(meanings(l), meanings("ta"), `${l} teaches the same words`);
    const own = WORDS.filter((w) => w.lang === l);
    const once = own.filter((w) => !(w.set === "body" && own.some((o) => o.set === "poem" && o.word === w.word && o.meaning === w.meaning))); // Spanish's mano comes back from the poem
    assert.equal(new Set(once.map((w) => w.word)).size, once.length, `${l}: no word twice`);
    for (const w of own) {
      // Some names are two words; sentences may also have commas and question marks.
      const extra = Q.SENTENCES.includes(w.set) ? " ,?¿，？" : " ";
      assert.match(w.word, new RegExp(`^[${SCRIPT[l]}${extra}${w.set === "story" ? ":!" : ""}]+$`), `${l}: ${w.word}`);
      assert.match(w.sound, new RegExp(`^[${SOUND(l)}${extra}]+$`), `${l}: ${w.sound}`);
    }
    const sets = new Set(own.map((w) => w.set));
    for (const s of OWN) assert.equal(own.filter((w) => w.set === s).length, 6, `${l}: ${s}`);
    for (const set of sets) {
      for (let seed = 1; seed < 40; seed++) {
        const rounds = Q.words(WORDS, l, set, seeded(seed));
        wellFormed(rounds, 6);
        for (const r of rounds) assert.ok(right(r).endsWith(` ${own.find((w) => w.word === r.word.text).meaning}`));
      }
    }
  }
});

test("languages: words in the lessons are spelled and sounded as in the word table", () => {
  for (const [lesson, lang] of LESSONS) {
    const text = JSON.stringify(require(`../site/js/content-${lesson}.js`).scenes);
    for (const w of WORDS.filter((x) => x.lang === lang)) {
      assert.ok(text.includes(`**${w.word}** (*${w.sound}*`), `${lesson}: ${w.word} (${w.sound}) is taught before the game asks it`);
    }
  }
});

test("letters: the full alphabet, each word has its letter, all in the right script", () => {
  const order = (l, s) => LETTERS.filter((r) => r.lang === l && r.set === s).map((r) => r.letter).join("");
  assert.equal(order("ta", "vowels"), "அஆஇஈஉஊஎஏஐஒஓஔ");
  assert.equal(order("ta", "consonants"), "கஙசஞடணதநபமயரலவழளறன");
  for (const l of ["hi", "sa"]) {
    assert.equal(order(l, "vowels"), "अआइईउऊऋएऐओऔ");
    assert.equal(order(l, "consonants"), "कखगघङचछजझञटठडढणतथदधनपफबभमयरलवशषसह");
  }
  assert.equal(order("es", "vowels"), "aeiou");
  assert.equal(order("es", "consonants"), "bcdfghjklmnñpqrstvwxyz");
  assert.equal(order("de", "vowels"), "aeiouäöü");
  assert.equal(order("de", "consonants"), "bcdfghjklmnpqrsßtvwxyz");
  assert.equal(order("fr", "vowels"), "aeéèiou");
  assert.equal(order("fr", "consonants"), "bcçdfghjklmnpqrstvwxyz");
  assert.equal(order("zh", "vowels") + order("zh", "consonants"), "人口日月山水火木大小上下天土田手目女子门马鱼雨牛");
  for (const r of LETTERS) {
    assert.match(r.letter, new RegExp(`^[${SCRIPT[r.lang]}]+$`), r.letter);
    assert.match(r.sound, new RegExp(`^[${SOUND(r.lang)}]+$`), r.letter);
    if (r.word === "-") continue;
    assert.ok(r.word.includes(r.letter), `${r.word} has ${r.letter}`);
    assert.match(r.word, new RegExp(`^[${SCRIPT[r.lang]}]+$`), r.word);
    assert.match(r.wordsound, new RegExp(`^[${SOUND(r.lang)}]+$`), r.word);
  }
  for (const [, l] of LESSONS) {
    const joins = LETTERS.filter((r) => r.lang === l && r.set === "joins");
    assert.equal(new Set(joins.map((r) => r.sound)).size, joins.length, `${l}: every joined sound is different`);
  }
});

test("letters: every game has exactly one right button", () => {
  for (const [, l] of LESSONS) {
    for (const set of ["vowels", "consonants"]) {
      for (let seed = 1; seed < 200; seed++) {
        const rounds = Q.letters(LETTERS, l, set, seeded(seed));
        wellFormed(rounds, l === "es" && set === "vowels" ? 5 : 6); // Spanish has five vowels
        for (const r of rounds) {
          const row = LETTERS.find((x) => x.lang === l && x.set === set && x.letter === r.word.text);
          const fits = /mean/.test(r.ask) ? r.options.filter((o) => o === `${row.emoji} ${row.meaning}`) : r.optionLang ? r.options.filter((o) => o.includes(row.letter)) : r.options.filter((o) => o === row.sound);
          assert.deepEqual(fits, [right(r)], `${l} ${row.letter}`);
        }
      }
    }
    for (let seed = 1; seed < 60; seed++) {
      const rounds = Q.joins(LETTERS, l, seeded(seed));
      wellFormed(rounds, 6);
      for (const r of rounds) assert.equal(LETTERS.find((x) => x.lang === l && x.set === "joins" && x.sound === r.word.text).letter, right(r));
    }
  }
});

test("letters: each one is taught in the lesson, with its sound, before the game", () => {
  for (const [lesson, lang] of LESSONS) {
    const text = JSON.stringify(require(`../site/js/content-${lesson}.js`).scenes);
    for (const r of LETTERS.filter((x) => x.lang === lang)) assert.ok(text.includes(`**${r.letter}** (*${r.sound}*)`), `${lesson}: ${r.letter}`);
  }
});

test("maths: the reasons read well, and no angle is bigger than a whole turn", () => {
  for (let seed = 1; seed < 400; seed++) {
    for (const r of Q.temps(seeded(seed))) assert.doesNotMatch(r.why, /^1 steps|(?!^1 )\b[2-9] step /, r.why);
    for (const r of Q.angles(seeded(seed))) for (const o of r.options) assert.ok(parseInt(o, 10) > 0 && parseInt(o, 10) <= 360, `${r.ask} ${o}`);
  }
});

test("long words are drawn smaller, so none breaks in the middle on a phone", () => {
  for (const w of ["விளையாடுகிறேன்", "நாளை விளையாடுவேன்", "क्रीडिष्यामि"]) assert.ok(Q.isLong(w), w);
  for (const w of ["வணக்கம்", "தண்ணீர் மேலே வந்தது", "你好"]) assert.ok(!Q.isLong(w), w);
});

test("letters: only one of the words has the letter in it, big or small (Baum has a b, too)", () => {
  for (const [lang, set] of [...new Set(LETTERS.map((r) => `${r.lang} ${r.set}`))].map((k) => k.split(" "))) {
    for (let seed = 1; seed <= 100; seed++) {
      for (const round of set === "joins" ? [] : Q.letters(LETTERS, lang, set, seeded(seed))) {
        if (round.ask !== "Which word has this letter in it?") continue;
        const having = round.options.filter((o) => o.toLowerCase().includes(round.word.text.toLowerCase()));
        assert.deepEqual(having, [round.options[round.answer]], `${lang} ${round.word.text}`);
      }
    }
  }
});

test("clock: the hands in words are where the hands are", () => {
  assert.match(Q.hands([3, 45]), /long hand points at 9. The short hand is almost at 4/);
  assert.match(Q.hands([12, 30]), /at 6. .*halfway from 12 to 1/);
  assert.match(Q.hands([7, 0]), /at 12. .*points at 7/);
  assert.match(Q.hands([12, 15]), /at 3. .*just after 12/);
});

test("maths 18: the clues leave six ways to try, whatever the code, and the story's box opens with mango, lemon, chilli", () => {
  assert.equal(Q.lockCode(null).map((n) => Q.RINGS[n][1]).join(), "mango,lemon,chilli");
  const all = [0, 1, 2, 3].flatMap((a) => [0, 1, 2, 3].flatMap((b) => [0, 1, 2, 3].map((c) => [a, b, c])));
  for (let seed = 1; seed <= 100; seed++) {
    const code = Q.lockCode(seeded(seed));
    const told = all.map((set) => Q.tryLock(code, set, []));
    const count = (word) => told.filter((t) => t === word).length;
    assert.deepEqual([count("yes"), count("no"), count("start"), count("twice")], [1, 5, 48, 10]); // 64 ways, 16 after one clue, 6 after two
    const miss = all[told.indexOf("no")];
    assert.equal(Q.tryLock(code, miss, [miss]), "again");
  }
});
