// Pure logic for the picture quizzes in Maths, Science and the language lessons: makes the rounds of a
// game. No DOM, no storage. A round is { ask, options, answer, why } plus something to look at: `tray`
// [rows, columns], `pie` [coloured, slices], `trail` [numbers], `blocks` [hundreds, tens, ones], `big`
// { text, label }, `clock` [hour, minute], `shape` { sides, turn }, `chart` [{ emoji, name, n }],
// `word` { text, lang, sound } or `emoji`.
// `optionLang` is the language of the buttons when it isn't English. `tips` has a kind word for each wrong button: what
// that answer would be right for, or how to begin. Never the answer itself.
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
  // `help` says how to begin; `slips` are the answers we know the reason for: { "7": "That's 3 + 4…" }, or a function of the answer.
  function withOptions(round, right, wrongs, rand, help, slips = {}) {
    const others = [...new Set(wrongs)].filter((w) => w !== right);
    const options = shuffle([right, ...shuffle(others, rand).slice(0, 2)], rand);
    const why = typeof slips === "function" ? slips : (w) => slips[w];
    return { ...round, options, answer: options.indexOf(right), tips: options.map((o) => (o === right ? "" : why(o) || help)) };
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
        String(total), [r + c, total + c, total - 1, total + 1].map(String), rand,
        `Count one row: ${c}. Then add ${c} more for each row.`,
        { [r + c]: `That's ${r} + ${c}. But there are ${r} rows, and every row has ${c}.` });
    });
  }

  /* Maths 2: how much of the dosa is coloured? Only fractions in their simplest form, so one answer is right. */
  const FRACTIONS = Object.freeze([[1, 2], [1, 3], [2, 3], [1, 4], [3, 4], [1, 5], [2, 5], [1, 6], [5, 6]]);
  function slices(rand, n = 4) {
    const name = ([k, m]) => `${k}/${m}`;
    return shuffle(FRACTIONS, rand).slice(0, n).map((f) =>
      withOptions({ ask: "How much of the dosa has chutney on it?", pie: f, why: `${f[0]} out of ${f[1]} equal slices = ${name(f)}` },
        name(f), FRACTIONS.map(name), rand, "Count all the slices: that's the bottom number. The green ones go on top."));
  }

  /* Maths 3: what comes next on the number trail? */
  function trails(rand, n = 4) {
    return different(n, () => [1 + pick(rand, 9), [2, 3, 4, 5, 10][pick(rand, 5)]], String).map(([start, step]) => {
      const trail = [0, 1, 2, 3].map((i) => start + i * step);
      const next = start + 4 * step;
      return withOptions({ ask: "What number comes next?", trail, why: `Add ${step} each time: ${trail[3]} + ${step} = ${next}` },
        String(next), [next + 1, next - 1, next + step].map(String), rand,
        `How big is the jump from ${trail[0]} to ${trail[1]}? Jump that far from ${trail[3]}.`, { [next + step]: "That's one jump too far!" });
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
        String(value(b)), [value([h, o, t]), h + t + o, value([h + 1, t, o])].map(String), rand,
        `Start with the big crates: ${h * 100}. Then count on: 10 for a long packet, 1 for a small one.`,
        { [value([h, o, t])]: "The long packets and the small ones got swapped. Long is 10, small is 1.", [h + t + o]: "That's how many things there are. But a big crate holds 100, and a long packet 10!" });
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
          String(left), [left + 1, left + 2, left ? left - 1 : 3].map(String), rand,
          `Everybody can have ${each}. How many is that for ${friends} friends? What's still there?`);
      }
      return withOptions({ ask: `${total} ${name}, ${friends} friends, fair shares. How many each?`, big, why: `${total} ÷ ${friends} = ${each}` },
        String(each), [each + 1, each - 1, total - friends].map(String), rand,
        "Give each friend one. Then one more, and one more, until they're all gone.",
        { [total - friends]: `That's ${total} − ${friends}: only one each, and lots still there. Keep sharing!` });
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
      const ten = 10 * Math.ceil(price / 10); // the next round number on the way up
      return withOptions({ ask: `${name} costs ₹${price}. You get a ₹${note} note. How much change do you give?`, big: { text: `${emoji} ₹${price}   💵 ₹${note}`, label: `Price ₹${price}, paid ₹${note}` }, why: `₹${note} − ₹${price} = ₹${back}` },
        `₹${back}`, [back + 5, back > 5 ? back - 5 : back + 15, back + 10].map((x) => `₹${x}`), rand,
        ten > price && ten < note ? `Count up: first from ₹${price} to ₹${ten}. Then from ₹${ten} to ₹${note}.` : `Count up from ₹${price} until you get to ₹${note}.`);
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
        digital(h, m), [mixed, digital(h + 1, m), digital(h, (m + 30) % 60)], rand,
        "Look at the short hand first. Which number did it reach last?",
        { [digital(h, (m + 30) % 60)]: `The hour is right! Now the long hand: it points at ${m / 5 || 12}.`, [mixed]: "The two hands got swapped. The short one is for the hour." });
    });
  }

  /* Maths 8: name the shape, at any tilt. A square is a rectangle too, so those two never meet as answers. */
  const SHAPES = Object.freeze([["Circle", 0], ["Triangle", 3], ["Square", 4], ["Rectangle", 4], ["Pentagon", 5], ["Hexagon", 6]]);
  function shapes(rand, n = 4) {
    const four = ["Square", "Rectangle"][pick(rand, 2)];
    return shuffle(SHAPES, rand).slice(0, n).map(([name, sides]) =>
      withOptions({ ask: "Which shape is this?", shape: { name, sides, turn: pick(rand, 24) * 15 }, why: sides ? `It has ${sides} sides and ${sides} corners.` : "No corners and no straight sides at all." },
        name, SHAPES.filter((s) => s[1] !== sides && (s[1] !== 4 || s[0] === four)).map((s) => s[0]), rand, "",
        (w) => (w === "Circle" ? "A circle is round all the way. Can you find a corner here?" : `A ${w.toLowerCase()} has ${SHAPES.find((s) => s[0] === w)[1]} corners. Count the ones here with a finger.`)));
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
      withOptions({ ask: "Who came most often?", chart: most, why: `The ${top.name}'s bar is the tallest: ${top.n} visits.` }, label(top), most.map(label), rand, "Which bar goes up the highest? Look at the little picture under it."),
      withOptions({ ask: `How many times did the ${who.name} come?`, chart: one, why: `The ${who.name}'s bar goes up to ${who.n}.` }, String(who.n), near(who.n), rand, `Find ${who.emoji} at the bottom. Go up to the top of its bar, then across to the number.`),
      withOptions({ ask: `How many more times did the ${more.name} come than the ${less.name}?`, chart: two, why: `${more.n} − ${less.n} = ${more.n - less.n}` }, String(more.n - less.n), near(more.n - less.n), rand, `Find the top of ${less.emoji}. Count the lines from there up to the top of ${more.emoji}.`),
      withOptions({ ask: "How many visits is that all together?", chart: all, why: `${all.map((v) => v.n).join(" + ")} = ${sum}` }, String(sum), near(sum), rand, `Nearly! Read each bar again, and add them one at a time: ${all[0].n} + ${all[1].n} first.`),
    ];
  }

  /* Maths 10: how much do you save? Prices are chosen so the answer is a whole number of rupees. */
  function percents(rand, n = 4) {
    return different(n, () => [[10, 25, 50][pick(rand, 3)], 20 * (2 + pick(rand, 9))], String).map(([off, price]) => {
      const [emoji, name] = GOODS[pick(rand, GOODS.length)];
      const save = (price * off) / 100;
      const how = { 10: `${price} ÷ 10`, 25: `half of ${price} is ${price / 2}, and half again`, 50: `half of ${price}` }[off];
      return withOptions({ ask: `${name} costs ₹${price}. It's ${off}% off! How much do you save?`, big: { text: `${emoji} ₹${price}   🏷️ −${off}%`, label: `Price ₹${price}, ${off} percent off` }, why: `${how} = ₹${save}` },
        `₹${save}`, [save * 2, price - save, save + 5].map((x) => `₹${x}`), rand,
        { 10: `10% is one part out of ten. Share ${price} into ten parts.`, 25: `Halve ${price}. Then halve it once more.`, 50: `50% is half. What's half of ${price}?` }[off],
        { [`₹${save * 2}`]: { 10: "That's 20%, two parts out of ten. You save only one.", 25: "That's half, so 50%. Halve it once more!", 50: "That's the whole price!" }[off], [`₹${price - save}`]: "That's what you still pay. How much do you save?" });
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
        ? withOptions({ ask: "How many steps is it around the edge?", floor: [w, h], why: `${w} + ${h} + ${w} + ${h} = ${edge}` }, String(edge), [area, w + h, edge + 1].map(String), rand,
            `Walk along all four sides: ${w}, then ${h}, then ${w} and ${h} again.`, { [w + h]: "That's only two of the sides. Walk all the way round!", [area]: "That's the tiles inside. This time, walk round the edge." })
        : withOptions({ ask: "How many tiles cover the whole floor?", floor: [w, h], why: `${w} × ${h} = ${area}` }, String(area), [edge, area + w, w + h].map(String), rand,
            `Count one row: ${w} tiles. How many rows are there?`, { [w + h]: `That's ${w} + ${h}. But every one of the ${h} rows has ${w} tiles.`, [edge]: "That's the way round the edge. This time, count the tiles inside." });
    });
  }

  /* Maths 12: warmer or colder, always passing zero. */
  const degrees = (t) => `${t < 0 ? "−" : ""}${Math.abs(t)}°`;
  function temps(rand, n = 4) {
    return different(n, () => [1 + pick(rand, 6), 1 + pick(rand, 6)], String).map(([a, b], i) => {
      const [from, to] = i % 2 ? [-a, b] : [a, -b];
      const by = a + b;
      return withOptions({ ask: `It's ${degrees(from)}. It gets ${by}° ${i % 2 ? "warmer" : "colder"}. What is it now?`, big: { text: `🌡️ ${degrees(from)}   ${i % 2 ? "🔺" : "🔻"} ${by}`, label: `${degrees(from)}, ${by} degrees ${i % 2 ? "up" : "down"}` }, why: `${a} ${a === 1 ? "step" : "steps"} to zero, then ${b} more: ${degrees(to)}` },
        degrees(to), [degrees(-to), degrees(i % 2 ? from - by : from + by), degrees(to + (to > 0 ? 1 : -1))], rand,
        `Go to zero first: that takes ${a}. How many of the ${by} are left?`,
        { [degrees(i % 2 ? from - by : from + by)]: `That way it gets ${i % 2 ? "colder" : "warmer"}! Take the lift ${i % 2 ? "up" : "down"}.`, [degrees(-to)]: `The number is right! But is it ${i % 2 ? "above" : "below"} zero, or ${i % 2 ? "below" : "above"}?` });
    });
  }

  /* Maths 13: what's in the box? x + a = b, x − a = b, a × x = b and a × x + 1 = b, one of each. */
  function boxes(rand) {
    const make = [
      (x, a) => ({ says: `x + ${a} = ${x + a}`, put: (v) => [`${v} + ${a} = ${v + a}`, x + a], why: `Take ${a} off both sides: x = ${x + a} − ${a} = ${x}`, trap: x + a + a }),
      (x, a) => ({ says: `x − ${a} = ${x}`, put: (v) => [v < a ? `${a} is more than ${v}` : `${v} − ${a} = ${v - a}`, x], x: x + a, why: `Add ${a} to both sides: x = ${x} + ${a} = ${x + a}`, trap: Math.abs(x - a) }),
      (x, a) => ({ says: `${a} × x = ${a * x}`, put: (v) => [`${a} × ${v} = ${a * v}`, a * x], why: `Share both sides by ${a}: x = ${a * x} ÷ ${a} = ${x}`, trap: a * x - a }),
      (x, a) => ({ says: `${a} × x + 1 = ${a * x + 1}`, put: (v) => [`${a} × ${v} + 1 = ${a * v + 1}`, a * x + 1], why: `Take off 1, then share by ${a}: x = ${a * x} ÷ ${a} = ${x}`, trap: x + 1 }),
    ];
    return make.map((f) => {
      const x = 3 + pick(rand, 7);
      const r = f(x, 2 + pick(rand, 4));
      const box = r.x || x;
      return withOptions({ ask: "How many are in the box called x?", big: { text: `🎁  ${r.says}`, label: r.says }, why: r.why }, String(box), [r.trap, box + 1, box - 1, box + 2].map(String), rand, "",
        (w) => `Put ${w} in the box and see: ${r.put(Number(w))[0]}. We want ${r.put(Number(w))[1]}.`);
    });
  }

  /* Maths 14: the missing piece of a square corner, a straight line or a whole turn. */
  function angles(rand) {
    return shuffle([[90, "square corner"], [180, "straight line"], [180, "straight line"], [360, "whole turn"]], rand).map(([all, name], i) => {
      const known = 10 * (2 + i + pick(rand, all / 10 - 7));
      const rest = all - known;
      const wrongs = [rest + 10, rest > 10 ? rest - 10 : rest + 20, all === 180 ? 360 - known : Math.abs(180 - known)].filter((w) => w > 0);
      return withOptions({ ask: `The two pieces make a ${name}. How big is the other piece?`, angle: [known, all], why: `${all} − ${known} = ${rest}` }, `${rest}°`, wrongs.map((w) => `${w}°`), rand, "",
        (w) => `${known}° + ${w} = ${known + parseInt(w, 10)}°. But a ${name} is ${all}°.`);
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
        return withOptions({ ask: "Close your eyes and pick one. Which colour is most likely?", big, why: `There are more ${MARBLES[most][1]} ones than any other: ${counts[most]} of ${all}.` }, label(MARBLES[most]), MARBLES.map(label), rand, "Count each colour. Which one has the most?");
      }
      const k = pick(rand, 3);
      return withOptions({ ask: `Pick one without looking. What's the chance it's ${MARBLES[k][1]}?`, big, why: `${counts[k]} ${MARBLES[k][1]}, out of ${all} marbles: ${counts[k]}/${all}` },
        `${counts[k]}/${all}`, counts.map((c) => `${c}/${all}`), rand, "",
        (w) => `That's the chance of ${MARBLES[counts.indexOf(parseInt(w, 10))][1]}. Now count the ${MARBLES[k][1]} ones.`);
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
        return withOptions({ ask: k ? "What's the average?" : "Share them out fairly. How many in each bag?", chart, of: "laddus in bags", why: how }, String(mean), [Math.max(...heights), Math.min(...heights), mean + 1, mean - 1].map(String), rand,
          `Put them all together: ${sum}. Then share them into ${heights.length} bags.`,
          { [Math.max(...heights)]: "That's the fullest bag. Take some out for the others, until all are the same.", [Math.min(...heights)]: "That's the emptiest bag. It gets some from the others, until all are the same." });
      }
      const up = rand() < 0.5;
      const more = up ? mean + 3 : mean - 1;
      return withOptions({ ask: `The average is ${mean}. Here comes one more bag, with ${more} in it. What does the average do?`, chart, of: "laddus in bags", why: `${more} is ${up ? "more" : "less"} than ${mean}, so it pulls the average ${up ? "up" : "down"}.` },
        up ? "It goes up" : "It goes down", ["It goes up", "It goes down", "It stays the same"], rand, `Is ${more} more than ${mean}, or less? The new bag pulls the average its way.`);
    });
  }

  /* Maths 18: how many ways? One of each: multiply. Two kinds of things, then three, then a lock, then the same lock with one more ring. */
  const PLATES = Object.freeze([["🥞🥥", "dosais", "chutneys", "lunches"], ["🍚🥕", "kinds of rice", "vegetables", "lunches"], ["🍦🍓", "ice creams", "toppings", "cups"], ["👕👖", "tops", "pairs of trousers", "outfits"]]);
  function ways(rand) {
    const [emoji, one, two, all] = PLATES[pick(rand, PLATES.length)];
    const a = 2 + pick(rand, 3), b = a + 1 + pick(rand, 2); // 2-4 and 3-6, never the same
    const [hats, tops, shoes] = shuffle([2, 3, 2 + pick(rand, 3)], rand);
    const ring = 3 + pick(rand, 3); // 3-5 pictures
    const next = 3 + pick(rand, 3);
    const plus = "That's the choices added up. But each one can go with every other one!";
    return [
      withOptions({ emoji, ask: `${a} ${one} and ${b} ${two}. You take one of each. How many different ${all} are there?`, why: `${a} × ${b} = ${a * b}. Each of the ${a} can go with ${b} others` },
        String(a * b), [a + b, a * b + a, a * b - 1].map(String), rand, `Take the first of the ${a}. It can go with ${b} others. Then do the same for the next one.`, { [a + b]: plus }),
      withOptions({ emoji: "🎩👕👟", ask: `${hats} hats, ${tops} tops and ${shoes} pairs of shoes. How many different outfits?`, why: `${hats} × ${tops} × ${shoes} = ${hats * tops * shoes}` },
        String(hats * tops * shoes), [hats + tops + shoes, hats * tops, hats * tops * shoes + 2].map(String), rand, `First the hats and tops: ${hats} × ${tops}. Then each of those with ${shoes} pairs of shoes.`,
        { [hats + tops + shoes]: plus, [hats * tops]: "That's only the hats and tops. Don't go out without shoes!" }),
      withOptions({ emoji: "🔒", ask: `A lock has two rings, with ${ring} pictures on each. How many ways are there to set it?`, why: `${ring} × ${ring} = ${ring * ring}` },
        String(ring * ring), [2 * ring, ring * ring - ring, ring * ring + 1].map(String), rand, `For each picture on the first ring, there are ${ring} on the second.`, { [2 * ring]: plus }),
      withOptions({ emoji: "🔐", ask: `A lock has ${next * next} ways. Now it gets one more ring, with ${next} pictures. How many ways now?`, why: `${next * next} × ${next} = ${next ** 3}. One ring more, and it's ${next} times as hard to guess` },
        String(next ** 3), [next * next + next, next * next * 2].map(String), rand, `Each of the ${next * next} ways can now end in ${next} different pictures.`, { [next * next + next]: `It's many more than that! Each of the ${next * next} old ways can end in ${next} different pictures.` }),
    ];
  }

  /* Maths 17: days of the week. Whole weeks bring the same day back; only what is left over moves it on. Then a birthday, a year
     later (365 = 52 weeks and 1 day), and once more with a 29 February in between (366: 2 days). */
  const DAYS = Object.freeze(["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"]);
  function days(rand) {
    const later = (day, n) => DAYS[(day + n) % 7];
    const starts = shuffle([0, 1, 2, 3, 4, 5, 6], rand);
    return starts.slice(0, 4).map((week, k) => {
      const day = DAYS[week];
      const extra = k < 2 ? 1 + pick(rand, 4) : k - 1;
      const right = later(week, extra);
      const wrongs = [day, later(week, extra + 1), later(week, 6 + extra)];
      if (k < 2) {
        const weeks = k ? 2 + pick(rand, 3) : 1;
        const n = weeks * 7 + extra;
        return withOptions({ ask: `Today is ${day}. What day is it in ${n} days?`, week, why: `${n} days are ${weeks} ${weeks > 1 ? "weeks" : "week"} and ${extra} ${extra > 1 ? "days" : "day"}. So go on by ${extra} from ${day}: ${right}` },
          right, wrongs, rand, `Take out the whole weeks first: ${weeks} × 7 = ${weeks * 7}. How many days are left? Start counting on the day after ${day}.`,
          { [day]: `It's ${day} again after ${weeks * 7} days. But you need ${n}: walk on a bit more.` });
      }
      return withOptions({ ask: `Your birthday is on a ${day} this year. And next year? There's ${k === 2 ? "no" : "a"} 29 February in between.`, week,
        why: k === 2 ? `365 days are 52 weeks and 1 day, so it moves on by one: ${right}` : `366 days are 52 weeks and 2 days, so it moves on by two: ${right}` },
      right, wrongs, rand, k === 2 ? "A year is 52 weeks and 1 day. So how far does it move on?" : "With a 29 February it's 52 weeks and 2 days. So how far does it move on?",
      { [day]: "It would be the same day after 52 whole weeks. But a year is a little longer than that." });
    });
  }

  /* Science: which group does each thing belong to? Rows: { set, emoji, name, group, why }. */
  function groups(rows, set, ask, rand, n = 6) {
    const own = rows.filter((r) => r.set === set);
    const options = [...new Set(own.map((r) => r.group))];
    // At least one from every group, then fill up with any others.
    const first = options.map((g) => shuffle(own.filter((r) => r.group === g), rand)[0]);
    const rest = shuffle(own.filter((r) => !first.includes(r)), rand);
    // A wrong group shows something that does belong there, to compare.
    const like = (g, at) => {
      const there = own.filter((r) => r.group === g);
      const one = there[at % there.length];
      return `Here's one for “${g}”: ${one.emoji} ${one.name}. ${one.why}`;
    };
    return shuffle(first.concat(rest).slice(0, n), rand).map((r, at) => ({
      ask: `${r.name}: ${ask}`, emoji: r.emoji, options, answer: options.indexOf(r.group), why: r.why, tips: options.map((g) => (g === r.group ? "" : like(g, at))),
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
        label(r), own.map(label), rand, "", (w) => {
          const other = own.find((o) => label(o) === w);
          return `${w} = ${other.word} (${other.sound})`;
        }));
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
          r.sound, own.map((o) => o.sound), rand, "", (w) => `“${w}” is ${own.find((o) => o.sound === w).letter}.`);
      }
      if (r.word === r.letter) {
        const means = (o) => `${o.emoji} ${o.meaning}`;
        return withOptions({ ask: "What does this one mean?", word: { text: r.letter, lang, sound: r.sound }, why: `${r.letter} (${r.sound}) = ${r.meaning}` },
          means(r), own.map(means), rand, "", (w) => `${w} = ${own.find((o) => means(o) === w).letter}`);
      }
      const has = (text) => text.toLowerCase().includes(r.letter.toLowerCase()); // Baum has a b, too: German nouns start with a capital
      const others = own.filter((o) => o.word !== "-" && !has(o.word));
      return withOptions({ ask: "Which word has this letter in it?", word: { text: r.letter, lang, sound: r.sound }, optionLang: lang, why: `${r.word} (${r.wordsound}) = ${r.meaning}` },
        label(r), others.map(label), rand, "", (w) => `There is no ${r.letter} in ${others.find((o) => label(o) === w).word}.`);
    });
  }

  /* A letter with a vowel sign: read the sound, find the letter. */
  function joins(rows, lang, rand, n = 6) {
    const own = rows.filter((r) => r.lang === lang && r.set === "joins");
    return shuffle(own, rand).slice(0, n).map((r) =>
      withOptions({ ask: "Which one makes this sound?", word: { text: r.sound, lang: "en" }, optionLang: lang, why: `${r.letter} = ${r.sound}` },
        r.letter, own.map((o) => o.letter), rand, "", (w) => `${w} says “${own.find((o) => o.letter === w).sound}”.`));
  }

  /* Maths 18, the lunch box itself: three rings, four pictures, and two clues that leave six ways. The first box opens as in the story. */
  const RINGS = Object.freeze([["🥭", "mango"], ["🥥", "coconut"], ["🌶️", "chilli"], ["🍋", "lemon"]]);
  const lockCode = (rand) => (rand ? shuffle([0, 1, 2, 3], rand).slice(0, 3) : [0, 3, 2]);
  /* What a try tells: "start" and "twice" don't fit a clue, "again" was tried before; "no" is one way fewer; "yes" opens it. */
  function tryLock(code, set, tried) {
    if (set.join() === code.join()) return "yes";
    if (set[0] !== code[0]) return "start";
    if (new Set(set).size < 3) return "twice";
    return tried.some((t) => t.join() === set.join()) ? "again" : "no";
  }

  const api = { RINGS, lockCode, tryLock, ways, DAYS, days, SENTENCES, isLong, shuffle, trays, slices, trails, places, shares, changes, clocks, hands, shapes, charts, percents, areas, temps, boxes, angles, chances, averages, groups, words, letters, joins, FRACTIONS };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.QuizLogic = api;
})(typeof window !== "undefined" ? window : undefined);
