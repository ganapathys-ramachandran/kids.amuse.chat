// Pure logic for the picture quizzes in Maths, Science and the language lessons: makes the rounds of a
// game. No DOM, no storage. A round is { ask, options, answer, why } plus something to look at: `tray`
// [rows, columns], `pie` [coloured, slices], `trail` [numbers], `blocks` [hundreds, tens, ones], `big`
// { text, label }, `clock` [hour, minute], `shape` { sides, turn }, `chart` [{ emoji, name, n }],
// `word` { text, lang, sound } or `emoji`.
// `optionLang` is the language of the buttons when it isn't English.
(function (root) {
  "use strict";

  const pick = (rand, n) => Math.min(n - 1, Math.floor(rand() * n));
  function shuffle(list, rand) {
    const a = list.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = pick(rand, i + 1);
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  // Three buttons in a random order: the right answer and two different wrong ones.
  function withOptions(round, right, wrongs, rand) {
    const others = [...new Set(wrongs)].filter((w) => w !== right);
    const options = shuffle([right, ...shuffle(others, rand).slice(0, 2)], rand);
    return { ...round, options, answer: options.indexOf(right) };
  }

  // n different things from make(), compared by key().
  function different(n, make, key) {
    const out = new Map();
    for (let tries = 0; out.size < n && tries < 500; tries++) {
      const x = make();
      if (!out.has(key(x))) out.set(key(x), x);
    }
    return [...out.values()];
  }

  /* Maths 1: rows of idlis. */
  function trays(rand, n = 4) {
    return different(n, () => [2 + pick(rand, 4), 2 + pick(rand, 4)], String).map(([r, c]) => {
      const total = r * c;
      return withOptions({ ask: `${r} rows of ${c}. How many idlis?`, tray: [r, c], why: `${r} × ${c} = ${total}` },
        String(total), [r + c, total + c, total - 1, total + 1].map(String), rand);
    });
  }

  /* Maths 2: how much of the dosa is coloured? Only fractions in their simplest form, so one answer is right. */
  const FRACTIONS = Object.freeze([[1, 2], [1, 3], [2, 3], [1, 4], [3, 4], [1, 5], [2, 5], [1, 6], [5, 6]]);
  function slices(rand, n = 4) {
    const name = ([k, m]) => `${k}/${m}`;
    return shuffle(FRACTIONS, rand).slice(0, n).map((f) =>
      withOptions({ ask: "How much of the dosa has chutney on it?", pie: f, why: `${f[0]} out of ${f[1]} equal slices = ${name(f)}` },
        name(f), FRACTIONS.map(name), rand));
  }

  /* Maths 3: what comes next on the number trail? */
  function trails(rand, n = 4) {
    return different(n, () => [1 + pick(rand, 9), [2, 3, 4, 5, 10][pick(rand, 5)]], String).map(([start, step]) => {
      const trail = [0, 1, 2, 3].map((i) => start + i * step);
      const next = start + 4 * step;
      return withOptions({ ask: "What number comes next?", trail, why: `Add ${step} each time: ${trail[3]} + ${step} = ${next}` },
        String(next), [next + 1, next - 1, next + step].map(String), rand);
    });
  }

  /* Maths 4: crates of 100, packets of 10 and loose ones. Tens and ones always differ, so swapping them is wrong. */
  function places(rand, n = 4) {
    const draw = () => {
      for (;;) {
        const b = [1 + pick(rand, 4), pick(rand, 6), pick(rand, 6)];
        if (b[1] !== b[2]) return b;
      }
    };
    const value = ([h, t, o]) => h * 100 + t * 10 + o;
    return different(n, draw, String).map((b) => {
      const [h, t, o] = b;
      return withOptions({ ask: "How many murukkus are there?", blocks: b, why: `${h * 100} + ${t * 10} + ${o} = ${value(b)}` },
        String(value(b)), [value([h, o, t]), h + t + o, value([h + 1, t, o])].map(String), rand);
    });
  }

  /* Maths 5: share snacks fairly. Turn about: how many each, how many left over. */
  const SNACKS = Object.freeze([["🟠", "laddus"], ["🍌", "bananas"], ["🥜", "peanuts"], ["🍪", "biscuits"], ["🍓", "strawberries"]]);
  function shares(rand, n = 4) {
    return different(n, () => [2 + pick(rand, 4), 2 + pick(rand, 3), pick(rand, 5)], (x) => x.slice(0, 2).join()).map(([friends, each, extra], i) => {
      const left = i % 2 ? extra % friends : 0;
      const total = friends * each + left;
      const [emoji, name] = SNACKS[pick(rand, SNACKS.length)];
      const big = { text: emoji.repeat(total), label: `${total} ${name}`, small: true };
      if (i % 2) {
        return withOptions({ ask: `${total} ${name}, ${friends} friends, fair shares. How many are left over?`, big, why: `${friends} × ${each} = ${friends * each}, and ${total} − ${friends * each} = ${left}` },
          String(left), [left + 1, left + 2, left ? left - 1 : 3].map(String), rand);
      }
      return withOptions({ ask: `${total} ${name}, ${friends} friends, fair shares. How many each?`, big, why: `${total} ÷ ${friends} = ${each}` },
        String(each), [each + 1, each - 1, total - friends].map(String), rand);
    });
  }

  /* Maths 6: the change from a note. Prices go up in fives. */
  const GOODS = Object.freeze([["🥨", "A packet of murukku"], ["🍋", "A lemon soda"], ["🪁", "A kite"], ["🍦", "An ice cream"], ["🎈", "A bag of balloons"], ["🖍️", "A box of crayons"]]);
  function changes(rand, n = 4) {
    return different(n, () => {
      const note = [20, 50, 100][pick(rand, 3)];
      return [note, 5 * (1 + pick(rand, note / 5 - 1))];
    }, String).map(([note, price]) => {
      const [emoji, name] = GOODS[pick(rand, GOODS.length)];
      const back = note - price;
      return withOptions({ ask: `${name} costs ₹${price}. You get a ₹${note} note. How much change do you give?`, big: { text: `${emoji} ₹${price}   💵 ₹${note}`, label: `Price ₹${price}, paid ₹${note}` }, why: `₹${note} − ₹${price} = ₹${back}` },
        `₹${back}`, [back + 5, back > 5 ? back - 5 : back + 15, back + 10].map((x) => `₹${x}`), rand);
    });
  }

  /* Maths 7: read the clock, to the quarter hour. One wrong answer mixes up the two hands. */
  const hour = (h) => ((h + 11) % 12) + 1;
  const digital = (h, m) => `${hour(h)}:${String(m).padStart(2, "0")}`;
  const spoken = (h, m) => ({ 0: `${h} o'clock`, 15: `quarter past ${h}`, 30: `half past ${h}`, 45: `quarter to ${hour(h + 1)}` })[m];
  // The two hands in words, for a child who can't see the clock. At a quarter to four the short hand is nearly at the 4.
  function hands([h, m]) {
    const short = { 0: `points at ${h}`, 15: `is just after ${h}`, 30: `is halfway from ${h} to ${hour(h + 1)}`, 45: `is almost at ${hour(h + 1)}` }[m];
    return `A clock. The long hand points at ${m / 5 || 12}. The short hand ${short}.`;
  }
  function clocks(rand, n = 4) {
    return different(n, () => [1 + pick(rand, 12), 15 * pick(rand, 4)], String).map(([h, m]) => {
      const mixed = digital(m / 5 || 12, (h % 12) * 5);
      return withOptions({ ask: "What time is it?", clock: [h, m], why: `It's ${digital(h, m)}, or ${spoken(h, m)}.` },
        digital(h, m), [mixed, digital(h + 1, m), digital(h, (m + 30) % 60)], rand);
    });
  }

  /* Maths 8: name the shape, at any tilt. A square is a rectangle too, so those two never meet as answers. */
  const SHAPES = Object.freeze([["Circle", 0], ["Triangle", 3], ["Square", 4], ["Rectangle", 4], ["Pentagon", 5], ["Hexagon", 6]]);
  function shapes(rand, n = 4) {
    const four = ["Square", "Rectangle"][pick(rand, 2)];
    return shuffle(SHAPES, rand).slice(0, n).map(([name, sides]) =>
      withOptions({ ask: "Which shape is this?", shape: { name, sides, turn: pick(rand, 24) * 15 }, why: sides ? `It has ${sides} sides and ${sides} corners.` : "No corners and no straight sides at all." },
        name, SHAPES.filter((s) => s[1] !== sides && (s[1] !== 4 || s[0] === four)).map((s) => s[0]), rand));
  }

  /* Maths 9: read a bar chart of who came to the window. The bars are all different, so one is tallest. */
  const VISITORS = Object.freeze([["🐦", "crow"], ["🦜", "parrot"], ["🐿️", "squirrel"], ["🕊️", "pigeon"]]);
  function charts(rand) {
    const draw = () => {
      const heights = shuffle([1, 2, 3, 4, 5, 6, 7, 8], rand);
      return VISITORS.map(([emoji, name], i) => ({ emoji, name, n: heights[i] }));
    };
    const label = (v) => `${v.emoji} ${v.name}`;
    const near = (x) => [x + 1, x > 1 ? x - 1 : x + 3, x + 2].map(String);
    const most = draw();
    const top = most.reduce((a, b) => (b.n > a.n ? b : a));
    const one = draw();
    const who = one[pick(rand, one.length)];
    const two = draw();
    const [more, less] = shuffle(two, rand).slice(0, 2).sort((a, b) => b.n - a.n);
    const all = draw();
    const sum = all.reduce((s, v) => s + v.n, 0);
    return [
      withOptions({ ask: "Who came most often?", chart: most, why: `The ${top.name}'s bar is the tallest: ${top.n} visits.` }, label(top), most.map(label), rand),
      withOptions({ ask: `How many times did the ${who.name} come?`, chart: one, why: `The ${who.name}'s bar goes up to ${who.n}.` }, String(who.n), near(who.n), rand),
      withOptions({ ask: `How many more times did the ${more.name} come than the ${less.name}?`, chart: two, why: `${more.n} − ${less.n} = ${more.n - less.n}` }, String(more.n - less.n), near(more.n - less.n), rand),
      withOptions({ ask: "How many visits is that all together?", chart: all, why: `${all.map((v) => v.n).join(" + ")} = ${sum}` }, String(sum), near(sum), rand),
    ];
  }

  /* Maths 10: how much do you save? Prices are chosen so the answer is a whole number of rupees. */
  function percents(rand, n = 4) {
    return different(n, () => [[10, 25, 50][pick(rand, 3)], 20 * (2 + pick(rand, 9))], String).map(([off, price]) => {
      const [emoji, name] = GOODS[pick(rand, GOODS.length)];
      const save = (price * off) / 100;
      const how = { 10: `${price} ÷ 10`, 25: `half of ${price} is ${price / 2}, and half again`, 50: `half of ${price}` }[off];
      return withOptions({ ask: `${name} costs ₹${price}. It's ${off}% off! How much do you save?`, big: { text: `${emoji} ₹${price}   🏷️ −${off}%`, label: `Price ₹${price}, ${off} percent off` }, why: `${how} = ₹${save}` },
        `₹${save}`, [save * 2, price - save, save + 5].map((x) => `₹${x}`), rand);
    });
  }

  /* Maths 11: tiles to cover the floor, or steps around it, turn about. The two answers always differ. */
  function areas(rand, n = 4) {
    const draw = () => {
      for (;;) {
        const f = [2 + pick(rand, 6), 2 + pick(rand, 4)];
        if (f[0] * f[1] !== 2 * (f[0] + f[1])) return f;
      }
    };
    return different(n, draw, String).map(([w, h], i) => {
      const [area, edge] = [w * h, 2 * (w + h)];
      return i % 2
        ? withOptions({ ask: "How many steps is it around the edge?", floor: [w, h], why: `${w} + ${h} + ${w} + ${h} = ${edge}` }, String(edge), [area, w + h, edge + 1].map(String), rand)
        : withOptions({ ask: "How many tiles cover the whole floor?", floor: [w, h], why: `${w} × ${h} = ${area}` }, String(area), [edge, area + w, w + h].map(String), rand);
    });
  }

  /* Maths 12: warmer or colder, always passing zero. */
  const degrees = (t) => `${t < 0 ? "−" : ""}${Math.abs(t)}°`;
  function temps(rand, n = 4) {
    return different(n, () => [1 + pick(rand, 6), 1 + pick(rand, 6)], String).map(([a, b], i) => {
      const [from, to] = i % 2 ? [-a, b] : [a, -b];
      const by = a + b;
      return withOptions({ ask: `It's ${degrees(from)}. It gets ${by}° ${i % 2 ? "warmer" : "colder"}. What is it now?`, big: { text: `🌡️ ${degrees(from)}   ${i % 2 ? "🔺" : "🔻"} ${by}`, label: `${degrees(from)}, ${by} degrees ${i % 2 ? "up" : "down"}` }, why: `${a} ${a === 1 ? "step" : "steps"} to zero, then ${b} more: ${degrees(to)}` },
        degrees(to), [degrees(-to), degrees(i % 2 ? from - by : from + by), degrees(to + (to > 0 ? 1 : -1))], rand);
    });
  }

  /* Maths 13: what's in the box? x + a = b, x − a = b, a × x = b and a × x + 1 = b, one of each. */
  function boxes(rand) {
    const make = [
      (x, a) => ({ says: `x + ${a} = ${x + a}`, why: `Take ${a} off both sides: x = ${x + a} − ${a} = ${x}`, trap: x + a + a }),
      (x, a) => ({ says: `x − ${a} = ${x}`, x: x + a, why: `Add ${a} to both sides: x = ${x} + ${a} = ${x + a}`, trap: Math.abs(x - a) }),
      (x, a) => ({ says: `${a} × x = ${a * x}`, why: `Share both sides by ${a}: x = ${a * x} ÷ ${a} = ${x}`, trap: a * x - a }),
      (x, a) => ({ says: `${a} × x + 1 = ${a * x + 1}`, why: `Take off 1, then share by ${a}: x = ${a * x} ÷ ${a} = ${x}`, trap: x + 1 }),
    ];
    return make.map((f) => {
      const x = 3 + pick(rand, 7);
      const r = f(x, 2 + pick(rand, 4));
      const box = r.x || x;
      return withOptions({ ask: "How many are in the box called x?", big: { text: `🎁  ${r.says}`, label: r.says }, why: r.why }, String(box), [r.trap, box + 1, box - 1, box + 2].map(String), rand);
    });
  }

  /* Maths 14: the missing piece of a square corner, a straight line or a whole turn. */
  function angles(rand) {
    return shuffle([[90, "square corner"], [180, "straight line"], [180, "straight line"], [360, "whole turn"]], rand).map(([all, name], i) => {
      const known = 10 * (2 + i + pick(rand, all / 10 - 7));
      const rest = all - known;
      const wrongs = [rest + 10, rest > 10 ? rest - 10 : rest + 20, all === 180 ? 360 - known : Math.abs(180 - known)].filter((w) => w > 0);
      return withOptions({ ask: `The two pieces make a ${name}. How big is the other piece?`, angle: [known, all], why: `${all} − ${known} = ${rest}` }, `${rest}°`, wrongs.map((w) => `${w}°`), rand);
    });
  }

  /* Maths 15: a jar of marbles, a different number of each colour. */
  const MARBLES = Object.freeze([["🔴", "red"], ["🔵", "blue"], ["🟢", "green"]]);
  function chances(rand, n = 4) {
    return different(n, () => shuffle([1, 2, 3, 4, 5], rand).slice(0, 3), String).map((counts, i) => {
      const all = counts.reduce((a, b) => a + b, 0);
      const jar = shuffle(MARBLES.flatMap(([emoji], k) => Array(counts[k]).fill(emoji)), rand).join("");
      const big = { text: jar, label: `A jar with ${MARBLES.map(([, name], k) => `${counts[k]} ${name}`).join(", ")}`, small: true };
      if (i === 0) {
        const most = counts.indexOf(Math.max(...counts));
        const label = ([emoji, name]) => `${emoji} ${name}`;
        return withOptions({ ask: "Close your eyes and pick one. Which colour is most likely?", big, why: `There are more ${MARBLES[most][1]} ones than any other: ${counts[most]} of ${all}.` }, label(MARBLES[most]), MARBLES.map(label), rand);
      }
      const k = pick(rand, 3);
      return withOptions({ ask: `Pick one without looking. What's the chance it's ${MARBLES[k][1]}?`, big, why: `${counts[k]} ${MARBLES[k][1]}, out of ${all} marbles: ${counts[k]}/${all}` },
        `${counts[k]}/${all}`, counts.map((c) => `${c}/${all}`), rand);
    });
  }

  /* Maths 16: bags of laddus. Share them out fairly: that's the average, always a whole number here and never
     one of the bars, so it can't be read off. The last round adds one more bag: which way does the average go? */
  // The colours are those of the bars (`.chart-bar`).
  const BAGS = Object.freeze([["🟦", "blue"], ["🟩", "green"], ["🟧", "orange"], ["🟪", "purple"]]);
  function averages(rand, n = 4) {
    const draw = (bags) => {
      for (;;) {
        const heights = shuffle([1, 2, 3, 4, 5, 6, 7, 8], rand).slice(0, bags);
        const mean = heights.reduce((a, b) => a + b, 0) / bags;
        if (Number.isInteger(mean) && !heights.includes(mean)) return heights;
      }
    };
    let i = 0;
    return different(n, () => draw([2, 3, 4, 3][i++ % 4]), String).map((heights, k) => {
      const chart = heights.map((h, b) => ({ emoji: BAGS[b][0], name: `${BAGS[b][1]} bag`, n: h }));
      const sum = heights.reduce((a, b) => a + b, 0);
      const mean = sum / heights.length;
      const how = `${heights.join(" + ")} = ${sum}, and ${sum} ÷ ${heights.length} = ${mean}`;
      if (k < n - 1) {
        return withOptions({ ask: k ? "What's the average?" : "Share them out fairly. How many in each bag?", chart, of: "laddus in bags", why: how }, String(mean), [Math.max(...heights), Math.min(...heights), mean + 1, mean - 1].map(String), rand);
      }
      const up = rand() < 0.5;
      const more = up ? mean + 3 : mean - 1;
      return withOptions({ ask: `The average is ${mean}. Here comes one more bag, with ${more} in it. What does the average do?`, chart, of: "laddus in bags", why: `${more} is ${up ? "more" : "less"} than ${mean}, so it pulls the average ${up ? "up" : "down"}.` },
        up ? "It goes up" : "It goes down", ["It goes up", "It goes down", "It stays the same"], rand);
    });
  }

  /* Science: which group does each thing belong to? Rows: { set, emoji, name, group, why }. */
  function groups(rows, set, ask, rand, n = 6) {
    const own = rows.filter((r) => r.set === set);
    const options = [...new Set(own.map((r) => r.group))];
    // At least one from every group, then fill up with any others.
    const first = options.map((g) => shuffle(own.filter((r) => r.group === g), rand)[0]);
    const rest = shuffle(own.filter((r) => !first.includes(r)), rand);
    return shuffle(first.concat(rest).slice(0, n), rand).map((r) => ({
      ask: `${r.name}: ${ask}`, emoji: r.emoji, options, answer: options.indexOf(r.group), why: r.why,
    }));
  }

  // A word this long (விளையாடுகிறேன்) would break in the middle on a phone, so it's drawn smaller.
  const isLong = (text) => text.split(" ").some((w) => w.length > 10);

  const SENTENCES = ["talk", "actions", "time", "story"]; // word sets whose rows are whole sentences
  /* Languages: match the word to its meaning. Rows: { lang, set, word, sound, emoji, meaning }. */
  function words(rows, lang, set, rand, n = 6) {
    const own = rows.filter((r) => r.lang === lang && r.set === set);
    const label = (r) => `${r.emoji} ${r.meaning}`;
    return shuffle(own, rand).slice(0, n).map((r) =>
      withOptions({ ask: `What does this ${SENTENCES.includes(set) ? "sentence" : "word"} mean?`, word: { text: r.word, lang: r.lang, sound: r.sound }, why: `${r.word} (${r.sound}) = ${r.meaning}` },
        label(r), own.map(label), rand));
  }

  /* Letters. Rows: { lang, set, letter, sound, word, wordsound, emoji, meaning }; word "-" means none. Two kinds
     of round, turn about: which sound does it make (unless the letter gives it away, like b = b), and which word
     has this letter in it? A Chinese character is a whole word (word = letter), so there it's: what does it mean? */
  function letters(rows, lang, set, rand, n = 6) {
    const own = rows.filter((r) => r.lang === lang && r.set === set);
    const label = (r) => `${r.emoji} ${r.word}`;
    return shuffle(own, rand).slice(0, n).map((r, i) => {
      if (r.word === "-" || (i % 2 === 0 && r.sound !== r.letter)) {
        return withOptions({ ask: r.word === r.letter ? "How do you say this one?" : "What sound does this letter make?", word: { text: r.letter, lang }, why: `${r.letter} = ${r.sound}` },
          r.sound, own.map((o) => o.sound), rand);
      }
      if (r.word === r.letter) {
        const means = (o) => `${o.emoji} ${o.meaning}`;
        return withOptions({ ask: "What does this one mean?", word: { text: r.letter, lang, sound: r.sound }, why: `${r.letter} (${r.sound}) = ${r.meaning}` },
          means(r), own.map(means), rand);
      }
      const has = (text) => text.toLowerCase().includes(r.letter.toLowerCase()); // Baum has a b, too: German nouns start with a capital
      const others = own.filter((o) => o.word !== "-" && !has(o.word));
      return withOptions({ ask: "Which word has this letter in it?", word: { text: r.letter, lang, sound: r.sound }, optionLang: lang, why: `${r.word} (${r.wordsound}) = ${r.meaning}` },
        label(r), others.map(label), rand);
    });
  }

  /* A letter with a vowel sign: read the sound, find the letter. */
  function joins(rows, lang, rand, n = 6) {
    const own = rows.filter((r) => r.lang === lang && r.set === "joins");
    return shuffle(own, rand).slice(0, n).map((r) =>
      withOptions({ ask: "Which one makes this sound?", word: { text: r.sound, lang: "en" }, optionLang: lang, why: `${r.letter} = ${r.sound}` },
        r.letter, own.map((o) => o.letter), rand));
  }

  const api = { SENTENCES, isLong, shuffle, trays, slices, trails, places, shares, changes, clocks, hands, shapes, charts, percents, areas, temps, boxes, angles, chances, averages, groups, words, letters, joins, FRACTIONS };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.QuizLogic = api;
})(typeof window !== "undefined" ? window : undefined);
