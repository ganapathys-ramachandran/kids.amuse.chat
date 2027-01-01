// The colouring pages' pictures: one entry each, in the order they are shown. To add one, copy an entry and
// change it (see CONTRIBUTING.md). `label` is its button, `group` one of GROUPS, and `draw(t, any)` lists its
// shapes from back to front on a 300 by 300 page:
//   t.sky(), t.ground(y), t.circle(x, y, r), t.ellipse(x, y, rx, ry), t.rect(x, y, w, h), t.path("M … Z"), t.star(x, y, r)
//   t.move("bob", null, …shapes): how they move when the picture is finished (MOVES in art-logic.js);
//   t.move("sway", [x, y], …shapes): the same, turning together around a point.
// any(n) is a whole number from 0 to n - 1, for pictures that are new every time. Data only: no page, no storage.
// `story` (optional) is the story it comes from, as in its address; that story names it back with `colour:`.
(function (root) {
  "use strict";

  const GROUPS = Object.freeze({ new: "🔀 New every time", animals: "🐾 Animals", stories: "📖 From the stories", music: "🎵 Music", go: "🚂 Go", places: "🏡 Outdoors", festive: "🎉 Festive", yummy: "🍦 Yummy" });

  // The peacock's open tail: long feathers from behind its body (each with an eye), and a row of short ones in front.
  function feathers(t) {
    const row = (count, long, round) => Array.from({ length: count }, (_, i) => {
      const a = Math.PI + (i + 0.5) * (Math.PI / count);
      const at = (r, turn = 0) => `${(150 + r * Math.cos(a + turn)).toFixed(1)} ${(192 + r * Math.sin(a + turn)).toFixed(1)}`;
      const half = (Math.PI / count) * 0.48;
      return { feather: t.path(`M 150 192 L ${at(long, -half)} A ${round} ${round} 0 0 1 ${at(long, half)} Z`), eye: t.circle(...at(long).split(" ").map(Number), 9) };
    });
    return [...t.move("twinkle", null, ...row(10, 112, 18).flatMap((r) => [r.feather, r.eye])), ...row(6, 66, 17).map((r) => r.feather)];
  }

  // A music note that floats up; (x, y) is the middle of its head.
  const note = (t, x, y) => t.move("rise", null, t.path(`M ${x + 7} ${y} L ${x + 7} ${y - 34} Q ${x + 24} ${y - 28} ${x + 22} ${y - 12} Q ${x + 18} ${y - 20} ${x + 12} ${y - 20} L ${x + 12} ${y} Z`), t.ellipse(x, y, 12, 9));

  // A firework at (x, y): n sparks that widen as they fly, long and short in turn, each with a dot flying ahead.
  // A spark and the one opposite are one shape, so a small child isn't tapping for ever.
  function firework(t, x, y, r, n) {
    const spark = (i) => {
      const a = (i * 2 * Math.PI) / n - Math.PI / 2;
      const long = (i % (n / 2)) % 2 ? r * 0.6 : r * 0.76;
      const at = (d, side) => `${(x + d * Math.cos(a) - side * Math.sin(a)).toFixed(1)} ${(y + d * Math.sin(a) + side * Math.cos(a)).toFixed(1)}`;
      const dot = long + 15;
      return `M ${at(r * 0.22, 0)} L ${at(long, -6)} A 6 6 0 0 1 ${at(long, 6)} Z M ${at(dot, -5)} A 5 5 0 0 1 ${at(dot, 5)} A 5 5 0 0 1 ${at(dot, -5)} Z`;
    };
    const sparks = Array.from({ length: n / 2 }, (_, i) => t.path(`${spark(i)} ${spark(i + n / 2)}`));
    return t.move("twinkle", [x, y], ...sparks, t.star(x, y, r * 0.24));
  }

  const SCENES = {
    monster: { label: "👾 Silly monster", group: "new", draw: (t, any) => {
      const tall = 60 + any(4) * 10;
      const wide = 62 + any(4) * 10;
      const eyes = 1 + any(3);
      const top = 165 - tall;
      const out = [t.sky(), t.ground(245)];
      for (const x of [150 - wide * 0.45, 150 + wide * 0.45]) out.push(t.ellipse(x, 165 + tall, 24, 12)); // feet
      for (const [x, dir] of [[150 - wide + 6, -1], [150 + wide - 6, 1]]) { // waving arms
        const y = 120 + any(3) * 15;
        out.push(...t.move("wag", [x, 165], t.path(`M ${x} 155 Q ${x + dir * 45} 165 ${x + dir * 42} ${y} L ${x + dir * 30} ${y} Q ${x + dir * 28} 148 ${x} 140 Z`), t.circle(x + dir * 36, y - 6, 12)));
      }
      const horns = any(3);
      for (const dir of [-1, 1]) {
        const x = 150 + dir * wide * 0.45;
        if (horns === 0) out.push(t.path(`M ${x - 12} ${top + 18} L ${x + dir * 10} ${top - 30} L ${x + 12} ${top + 18} Z`));
        else if (horns === 1) out.push(...t.move("sway", [x, top + 10], t.rect(x - 3, top - 24, 6, 40), t.circle(x, top - 30, 11)));
        else out.push(...t.move("wag", [x, top + 12], t.ellipse(x, top, 13, 26)));
      }
      out.push(any(2) ? t.ellipse(150, 165, wide, tall) : t.path(`M ${150 - wide} ${165 + tall} L ${150 - wide} 150 Q ${150 - wide} ${top} 150 ${top} Q ${150 + wide} ${top} ${150 + wide} 150 L ${150 + wide} ${165 + tall} Z`));
      out.push(t.ellipse(150, 165 + tall * 0.55, wide * 0.55, tall * 0.35)); // tummy
      for (let i = 0; i < eyes; i++) {
        const x = 150 + (i - (eyes - 1) / 2) * 36;
        const r = eyes === 1 ? 24 : 16;
        out.push(t.circle(x, 138, r), ...t.move("bob", null, t.circle(x, 140, r / 2.6)));
      }
      const mouth = any(2);
      out.push(t.path("M 118 168 Q 150 206 182 168 Z"));
      out.push(mouth ? t.path("M 134 168 L 142 180 L 150 168 Z") : t.path("M 138 184 Q 150 176 162 184 Q 150 194 138 184 Z"));
      if (mouth) out.push(t.path("M 150 168 L 158 180 L 166 168 Z"));
      return out;
    } },
    robot: { label: "🤖 Robot", group: "new", draw: (t, any) => {
      const out = [t.sky(), t.ground(255)];
      const head = any(2);
      out.push(...t.move("bob", null, t.rect(147, 34, 6, 26), any(2) ? t.star(150, 28, 13) : t.circle(150, 28, 10)));
      out.push(head ? t.rect(105, 58, 90, 64) : t.path("M 100 122 L 100 100 Q 104 56 150 56 Q 196 56 200 100 L 200 122 Z"));
      const eye = any(3);
      for (const x of [130, 170]) out.push(...t.move("twinkle", null, eye === 0 ? t.circle(x, 86, 11) : eye === 1 ? t.rect(x - 11, 76, 22, 20) : t.star(x, 86, 13)));
      out.push(t.rect(128, 104, 44, 9), t.rect(138, 122, 24, 12));
      for (const [x, dir] of [[88, -1], [212, 1]]) {
        const up = any(2) ? 130 : 215;
        out.push(...t.move("wag", [x, 152], t.path(`M ${x - 6} 145 L ${x + 6} 145 L ${x + dir * 26 + 6} ${up} L ${x + dir * 26 - 6} ${up} Z`), t.circle(x + dir * 26, up, 13)));
      }
      out.push(t.rect(92, 134, 116, 86));
      const panel = any(3);
      if (panel === 0) for (const x of [118, 150, 182]) out.push(...t.move("twinkle", null, t.circle(x, 160, 11)));
      else if (panel === 1) out.push(...t.move("flicker", [150, 180], t.path("M 150 188 Q 112 166 126 150 Q 140 140 150 156 Q 160 140 174 150 Q 188 166 150 188 Z")));
      else out.push(t.circle(150, 166, 24), ...t.move("wag", [150, 166], t.path("M 147 168 L 150 146 L 153 168 Z")));
      out.push(t.rect(108, 198, 84, 12));
      const wheels = any(2);
      if (wheels) for (const x of [116, 150, 184]) out.push(...t.move("spin", [x, 236], t.circle(x, 236, 16), t.path(`M ${x - 11} 233 L ${x + 11} 233 L ${x + 11} 239 L ${x - 11} 239 Z`)));
      else for (const x of [120, 180]) out.push(t.rect(x - 11, 220, 22, 24), t.path(`M ${x - 20} 258 Q ${x - 20} 242 ${x} 242 Q ${x + 20} 242 ${x + 20} 258 Z`));
      return out;
    } },
    butterfly: { label: "🦋 Butterfly", group: "new", draw: (t, any) => {
      const out = [t.sky(), t.ground(270)];
      const up = 60 + any(5) * 8;
      const low = 48 + any(4) * 8;
      const spots = 1 + any(3);
      const starry = any(2);
      for (const dir of [-1, 1]) {
        const x = (d) => 150 + dir * d;
        const wing = [
          t.path(`M ${x(4)} 140 Q ${x(40)} ${140 - up * 1.5} ${x(110)} ${140 - up} Q ${x(135)} 120 ${x(80)} 158 Q ${x(40)} 168 ${x(4)} 150 Z`),
          t.path(`M ${x(4)} 156 Q ${x(60)} 160 ${x(88)} 190 Q ${x(80)} ${190 + low} ${x(40)} ${178 + low} Q ${x(14)} 210 ${x(4)} 170 Z`),
        ];
        for (let i = 0; i < spots; i++) wing.push(starry ? t.star(x(52 + i * 21), 128 - i * 8, 10) : t.circle(x(52 + i * 21), 128 - i * 8, 9 - i));
        wing.push(t.circle(x(50), 196, 13), t.circle(x(50), 196, 6));
        out.push(...t.move("wag", [150, 150], ...wing));
      }
      out.push(t.path("M 146 108 Q 128 70 112 72 Q 128 80 142 112 Z"), t.path("M 154 108 Q 172 70 188 72 Q 172 80 158 112 Z"));
      out.push(t.ellipse(150, 165, 9, 48), t.circle(150, 112, 14));
      for (const x of [45, 255]) out.push(t.rect(x - 2, 250, 4, 36), ...t.move("bob", null, t.circle(x, 246, 12), t.circle(x, 246, 5)));
      return out;
    } },

    fish: { label: "🐟 Fish", group: "animals", draw: (t) => [
      { kind: "rect", x: 0, y: 0, w: 300, h: 300, back: true }, // sea
      { kind: "path", d: "M 60 150 Q 140 70 220 150 Q 140 230 60 150 Z", move: "swim" }, // body
      { kind: "path", d: "M 214 150 L 270 110 L 258 150 L 270 190 Z", move: "swim" }, // tail
      { kind: "path", d: "M 120 104 Q 150 70 175 108 Z", move: "swim" }, // top fin
      { kind: "path", d: "M 130 175 Q 150 205 165 178 Z", move: "swim" }, // bottom fin
      { kind: "circle", cx: 95, cy: 140, r: 9, move: "swim" }, // eye
      { kind: "path", d: "M 150 110 Q 135 150 150 190 L 165 188 Q 150 150 165 112 Z", move: "swim" }, // stripe
      { kind: "circle", cx: 40, cy: 70, r: 8, move: "rise" }, // bubble
      { kind: "circle", cx: 30, cy: 40, r: 5, move: "rise" }, // bubble
      { kind: "path", d: "M 20 300 Q 30 240 40 300 Z", move: "sway", at: [30, 300] }, // weed
      { kind: "path", d: "M 250 300 Q 262 230 275 300 Z", move: "sway", at: [262, 300] }, // weed
      { kind: "ellipse", cx: 150, cy: 292, rx: 150, ry: 14 }, // sand
    ] },
    elephant: { label: "🐘 Elephant", group: "animals", story: "panchatantra/mice-and-elephants", draw: (t) => [
      { kind: "rect", x: 0, y: 0, w: 300, h: 240, back: true }, // sky
      { kind: "rect", x: 0, y: 240, w: 300, h: 60 }, // ground
      { kind: "circle", cx: 255, cy: 45, r: 22, move: "twinkle" }, // sun
      { kind: "rect", x: 108, y: 195, w: 24, h: 55 }, // leg
      { kind: "rect", x: 145, y: 200, w: 24, h: 50 }, // leg
      { kind: "rect", x: 190, y: 200, w: 24, h: 50 }, // leg
      { kind: "rect", x: 222, y: 195, w: 24, h: 55 }, // leg
      { kind: "ellipse", cx: 175, cy: 160, rx: 85, ry: 58 }, // body
      { kind: "path", d: "M 140 104 L 210 104 L 222 160 L 128 160 Z" }, // festival blanket
      { kind: "path", d: "M 258 150 Q 278 172 266 198 L 259 195 Q 268 172 250 157 Z", move: "wag", at: [256, 152] }, // tail
      { kind: "circle", cx: 92, cy: 128, r: 45 }, // head
      { kind: "ellipse", cx: 115, cy: 128, rx: 26, ry: 38, move: "wag", at: [115, 92] }, // ear
      { kind: "path", d: "M 58 140 Q 36 200 60 238 L 76 232 Q 60 198 80 152 Z", move: "wag", at: [72, 142] }, // trunk
      { kind: "circle", cx: 78, cy: 115, r: 6 }, // eye
      { kind: "path", d: "M 70 90 L 92 74 L 114 90 Q 92 100 70 90 Z" }, // forehead jewel
    ] },
    peacock: { label: "🦚 Peacock", group: "animals", story: "tenali-raman/red-peacocks", draw: (t) => [
      t.sky(), t.ground(248),
      ...feathers(t),
      t.path("M 133 238 L 141 238 L 141 262 L 150 268 L 122 268 L 133 262 Z"), t.path("M 159 238 L 167 238 L 167 262 L 178 268 L 150 268 L 159 262 Z"), // legs
      t.path("M 150 248 Q 106 242 115 200 Q 121 174 139 156 L 139 104 L 161 104 L 161 156 Q 179 174 185 200 Q 194 242 150 248 Z"), // body and neck
      t.path("M 119 190 Q 106 228 140 238 Q 142 208 119 190 Z"), t.path("M 181 190 Q 194 228 160 238 Q 158 208 181 190 Z"), // wings
      ...t.move("bob", null,
        t.path("M 132 62 L 150 88 L 168 62 L 150 72 Z"), t.circle(130, 57, 6), t.circle(150, 50, 6), t.circle(170, 57, 6), // crest
        t.circle(150, 96, 19), t.path("M 166 90 L 188 99 L 165 104 Z"), t.circle(156, 92, 5)), // head, beak, eye
    ] },
    cat: { label: "🐱 Cat", group: "animals", draw: (t) => [
      t.sky(), t.ground(235),
      ...t.move("wag", [205, 235], t.path("M 200 240 Q 270 240 252 170 Q 246 156 238 168 Q 246 218 196 222 Z")), // tail
      t.path("M 95 250 Q 90 160 150 155 Q 210 160 205 250 Z"), // body
      t.ellipse(150, 222, 30, 28), // tummy
      t.ellipse(122, 250, 22, 11), t.ellipse(178, 250, 22, 11), // paws
      t.path("M 98 82 L 100 34 L 138 62 Z"), t.path("M 202 82 L 200 34 L 162 62 Z"), // ears
      t.path("M 106 70 L 107 48 L 126 62 Z"), t.path("M 194 70 L 193 48 L 174 62 Z"),
      t.ellipse(150, 108, 62, 52), // head
      t.path("M 140 58 L 150 84 L 160 58 Z"), // stripe
      ...t.move("twinkle", null, t.ellipse(126, 104, 11, 14), t.ellipse(174, 104, 11, 14)),
      t.path("M 142 122 L 158 122 L 150 132 Z"), // nose
      t.path("M 130 138 Q 150 154 170 138 Q 150 146 130 138 Z"), // smile
      t.path("M 118 154 Q 150 172 182 154 L 184 164 Q 150 184 116 164 Z"), // collar
      ...t.move("bob", null, t.circle(150, 180, 9)), // bell
    ] },
    owl: { label: "🦉 Owl", group: "animals", draw: (t) => [
      t.sky(), ...t.move("bob", null, t.circle(250, 48, 24)), // moon
      ...t.move("twinkle", null, t.star(45, 50, 13), t.star(95, 30, 9), t.star(265, 120, 9)),
      t.path("M 0 238 L 300 226 L 300 248 L 0 260 Z"), // branch
      ...t.move("sway", [40, 238], t.path("M 40 238 Q 14 214 26 190 Q 52 206 40 238 Z")), // leaf
      ...t.move("sway", [262, 228], t.path("M 262 228 Q 248 200 268 182 Q 286 206 262 228 Z")),
      t.path("M 92 80 L 96 44 L 130 66 Z"), t.path("M 208 80 L 204 44 L 170 66 Z"), // tufts
      t.path("M 88 100 Q 90 55 150 55 Q 210 55 212 100 L 212 180 Q 205 240 150 240 Q 95 240 88 180 Z"), // body
      t.path("M 118 165 Q 150 145 182 165 Q 188 225 150 230 Q 112 225 118 165 Z"), // tummy
      t.path("M 132 180 Q 141 192 150 180 Q 159 192 168 180 L 168 174 L 132 174 Z"), t.path("M 132 202 Q 141 214 150 202 Q 159 214 168 202 L 168 196 L 132 196 Z"), // feathers
      ...t.move("wag", [92, 120], t.path("M 88 116 Q 58 160 84 214 Q 108 176 96 122 Z")),
      ...t.move("wag", [208, 120], t.path("M 212 116 Q 242 160 216 214 Q 192 176 204 122 Z")),
      t.circle(124, 104, 28), t.circle(176, 104, 28), ...t.move("twinkle", null, t.circle(124, 104, 12), t.circle(176, 104, 12)), // eyes
      t.path("M 141 122 L 159 122 L 150 142 Z"), // beak
      t.ellipse(130, 240, 14, 8), t.ellipse(170, 240, 14, 8), // feet
    ] },
    turtle: { label: "🐢 Turtle", group: "animals", draw: (t) => [
      t.sky(), t.ground(225), ...t.move("twinkle", null, t.circle(48, 50, 24)), ...t.move("drift", null, t.ellipse(200, 48, 42, 15)),
      t.path("M 52 218 L 28 230 L 58 234 Z"), // tail
      t.ellipse(92, 236, 22, 15), t.ellipse(190, 236, 22, 15), // legs
      ...t.move("bob", null, t.path("M 205 205 Q 222 150 246 150 Q 278 152 276 178 Q 270 200 244 198 Q 236 224 208 226 Z"), t.circle(254, 170, 6), t.path("M 252 184 Q 264 190 272 180 Q 264 196 252 184 Z")), // head
      t.path("M 46 225 Q 50 110 140 108 Q 226 110 230 225 Z"), // shell
      t.path("M 118 132 L 160 132 L 174 164 L 139 188 L 104 164 Z"), // plates
      t.path("M 112 134 L 98 164 L 62 164 Q 78 138 112 134 Z"), t.path("M 166 134 L 180 164 L 215 164 Q 200 138 166 134 Z"),
      t.path("M 98 170 L 132 194 L 128 220 L 56 220 L 60 170 Z"), t.path("M 180 170 L 146 194 L 150 220 L 222 220 L 218 170 Z"),
      t.rect(42, 220, 192, 12),
    ] },
    snail: { label: "🐌 Snail", group: "animals", draw: (t) => [
      t.sky(), t.ground(235), ...t.move("drift", null, t.ellipse(70, 45, 42, 15)),
      ...t.move("sway", [268, 236], t.rect(265, 200, 6, 36), t.path("M 246 204 Q 268 166 290 204 Z")), // mushroom
      ...t.move("wag", [222, 170], t.path("M 212 172 L 204 128 L 211 126 L 220 168 Z"), t.circle(206, 122, 9), t.path("M 226 168 L 236 124 L 243 126 L 236 172 Z"), t.circle(241, 120, 9)),
      t.path("M 30 240 Q 60 214 120 218 L 196 218 Q 200 170 224 162 Q 252 164 246 200 Q 240 242 200 242 Z"), // body
      t.circle(128, 162, 68), t.circle(132, 166, 50), t.circle(128, 170, 33), ...t.move("twinkle", null, t.circle(130, 172, 16)), // shell
      t.path("M 224 192 Q 234 202 243 190 Q 236 208 224 192 Z"), // smile
      ...t.move("bob", null, t.circle(28, 262, 8), t.circle(60, 276, 8)),
    ] },
    lion: { label: "🦁 Lion", group: "animals", story: "panchatantra/clever-rabbit", draw: (t) => {
      const mane = [];
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        mane.push(t.circle(Math.round(150 + 76 * Math.cos(a)), Math.round(130 + 76 * Math.sin(a)), 25));
      }
      return [
        t.sky(), t.ground(240), t.path("M 90 300 Q 95 205 150 200 Q 205 205 210 300 Z"),
        ...t.move("wag", [150, 130], ...mane),
        t.circle(102, 82, 17), t.circle(198, 82, 17), // ears
        t.circle(150, 130, 66), // face
        ...t.move("twinkle", null, t.circle(126, 116, 9), t.circle(174, 116, 9)),
        t.ellipse(134, 154, 21, 16), t.ellipse(166, 154, 21, 16), // cheeks
        t.path("M 136 134 L 164 134 L 150 150 Z"), // nose
        t.path("M 138 168 Q 150 186 162 168 Z"), // smile
      ];
    } },
    dino: { label: "🦕 Dinosaur", group: "animals", draw: (t) => [
      t.sky(), ...t.move("twinkle", null, t.circle(160, 46, 22)),
      ...t.move("flicker", null, t.path("M 56 82 Q 40 50 64 38 Q 66 54 78 34 Q 96 50 82 82 Z")), // the volcano's puff
      t.path("M 0 212 L 50 82 Q 68 92 88 82 L 146 226 L 0 226 Z"), t.path("M 50 82 Q 68 92 88 82 L 100 112 Q 90 132 80 112 Q 70 138 58 112 Q 48 126 38 110 Z"),
      t.ground(226),
      t.rect(98, 206, 26, 48), t.rect(188, 206, 26, 48), // far legs
      ...[[114, 144, -8], [146, 132, 0], [178, 134, 6]].map(([x, y, tilt]) => t.path(`M ${x - 15} ${y + 10} L ${x + tilt} ${y - 24} L ${x + 15} ${y + 6} Z`)), // back plates
      t.path("M 8 190 Q 50 200 84 168 Q 120 130 168 138 Q 200 142 204 108 L 208 78 Q 210 42 244 42 Q 284 44 284 66 Q 282 84 254 84 Q 242 86 242 104 Q 244 220 180 224 L 108 224 Q 48 224 8 190 Z"),
      t.rect(122, 210, 28, 52), t.rect(162, 210, 28, 52), // near legs
      t.circle(104, 180, 9), t.circle(136, 164, 11), t.circle(168, 172, 9), t.circle(204, 186, 11), t.circle(222, 124, 8), t.circle(220, 154, 9),
      ...t.move("bob", null, t.circle(246, 58, 7), t.circle(248, 58, 3)),
      ...t.move("wag", [280, 72], t.path("M 262 76 Q 276 104 294 100 Q 298 82 276 70 Z")), // a leaf for lunch
      t.ellipse(46, 262, 26, 30), t.path("M 20 260 L 30 248 L 38 260 L 47 248 L 56 260 L 64 248 L 72 260 Q 70 290 46 292 Q 22 290 20 260 Z"), t.circle(37, 244, 6), t.circle(55, 244, 6), // somebody hatching
    ] },

    kite: { label: "🪁 Kite", group: "go", draw: (t) => [
      { kind: "rect", x: 0, y: 0, w: 300, h: 300, back: true }, // sky
      { kind: "circle", cx: 255, cy: 45, r: 22, move: "twinkle" }, // sun
      { kind: "ellipse", cx: 60, cy: 50, rx: 40, ry: 15, move: "drift" }, // cloud
      { kind: "ellipse", cx: 235, cy: 150, rx: 34, ry: 12, move: "drift" }, // cloud
      { kind: "path", d: "M 150 40 L 150 120 L 80 120 Z", move: "sway", at: [150, 310] }, // kite
      { kind: "path", d: "M 150 40 L 220 120 L 150 120 Z", move: "sway", at: [150, 310] }, // kite
      { kind: "path", d: "M 80 120 L 150 120 L 150 215 Z", move: "sway", at: [150, 310] }, // kite
      { kind: "path", d: "M 220 120 L 150 120 L 150 215 Z", move: "sway", at: [150, 310] }, // kite
      { kind: "path", d: "M 138 228 L 150 238 L 138 248 Z", move: "sway", at: [150, 310] }, // tail bow
      { kind: "path", d: "M 162 228 L 150 238 L 162 248 Z", move: "sway", at: [150, 310] }, // tail bow
      { kind: "path", d: "M 128 258 L 140 268 L 128 278 Z", move: "sway", at: [150, 310] }, // tail bow
      { kind: "path", d: "M 152 258 L 140 268 L 152 278 Z", move: "sway", at: [150, 310] }, // tail bow
      { kind: "ellipse", cx: 150, cy: 310, rx: 190, ry: 40 }, // hill
    ] },
    rocket: { label: "🚀 Rocket", group: "go", draw: (t) => [
      { kind: "rect", x: 0, y: 0, w: 300, h: 300, back: true }, // space
      { kind: "circle", cx: 60, cy: 60, r: 22, move: "twinkle" }, // planet
      { kind: "ellipse", cx: 60, cy: 60, rx: 38, ry: 8, move: "twinkle" }, // ring
      { kind: "path", d: "M 150 40 Q 195 90 190 190 L 110 190 Q 105 90 150 40 Z", move: "launch" }, // body
      { kind: "circle", cx: 150, cy: 110, r: 16, move: "launch" }, // window
      { kind: "path", d: "M 110 150 L 80 210 L 112 195 Z", move: "launch" }, // left fin
      { kind: "path", d: "M 190 150 L 220 210 L 188 195 Z", move: "launch" }, // right fin
      { kind: "path", d: "M 120 190 L 180 190 L 165 215 L 135 215 Z", move: "launch" }, // engine
      { kind: "path", d: "M 135 215 Q 150 280 165 215 Z", move: "launch" }, // flame
      { kind: "path", d: "M 245 230 L 252 245 L 268 246 L 256 256 L 260 272 L 245 263 L 230 272 L 234 256 L 222 246 L 238 245 Z", move: "twinkle" }, // star
    ] },
    train: { label: "🚂 Train", group: "go", draw: (t) => [
      t.sky(), t.ground(228), t.rect(0, 246, 300, 8), // rail
      ...t.move("rise", null, t.circle(228, 82, 13), t.circle(208, 56, 17), t.circle(176, 34, 20)), // steam
      t.rect(20, 156, 74, 66), t.rect(30, 168, 22, 24), t.rect(62, 168, 22, 24), t.rect(92, 204, 22, 8), // carriage
      t.rect(112, 122, 62, 100), t.rect(124, 138, 38, 34), t.path("M 104 122 L 182 122 L 174 106 L 112 106 Z"), // cab
      t.rect(174, 156, 80, 66), t.path("M 218 156 L 214 110 L 242 110 L 238 156 Z"), t.path("M 184 156 Q 196 132 208 156 Z"), // engine
      t.circle(254, 189, 14), t.path("M 254 222 L 288 244 L 246 244 Z"), // lamp and cowcatcher
      ...[42, 74, 134, 184, 226].flatMap((x) => t.move("spin", [x, 230], t.circle(x, 230, 17), t.path(`M ${x - 12} 227 L ${x + 12} 227 L ${x + 12} 233 L ${x - 12} 233 Z`))),
    ] },
    auto: { label: "🛺 Auto", group: "go", draw: (t) => [
      t.sky(), t.ground(236), ...t.move("twinkle", null, t.circle(250, 46, 23)), ...t.move("drift", null, t.ellipse(80, 44, 44, 15)),
      t.path("M 52 96 Q 56 76 84 74 L 190 74 Q 216 78 226 106 L 214 110 L 52 110 Z"), // roof
      t.path("M 52 110 L 76 110 L 76 168 L 52 168 Z"), t.path("M 200 110 L 214 110 L 240 166 L 226 166 Z"), // posts
      t.path("M 146 110 L 200 110 L 226 166 L 146 166 Z"), // front opening
      t.path("M 76 110 L 146 110 L 146 166 L 76 166 Z"), // back opening
      t.rect(84, 146, 54, 22), // seat
      t.path("M 40 166 L 238 166 Q 268 176 270 226 L 40 226 Z"), // body
      t.rect(40, 186, 226, 12), // stripe
      ...t.move("twinkle", null, t.circle(250, 184, 11)), // lamp
      ...[84, 232].flatMap((x) => t.move("spin", [x, 232], t.circle(x, 232, 23), t.circle(x, 232, 10), t.path(`M ${x - 3} 213 L ${x + 3} 213 L ${x + 3} 222 L ${x - 3} 222 Z`))),
      ...t.move("bob", null, t.star(150, 212, 10)),
    ] },
    boat: { label: "⛵ Boat", group: "go", draw: (t) => [
      t.sky(), ...t.move("twinkle", null, t.circle(250, 50, 25)), ...t.move("drift", null, t.ellipse(62, 60, 42, 15)),
      ...t.move("sway", [150, 230],
        t.rect(146, 46, 8, 154), // mast
        t.path("M 158 60 Q 230 120 236 182 L 158 182 Z"), t.path("M 142 78 Q 88 130 78 182 L 142 182 Z"), // sails
        t.path("M 158 120 L 212 120 L 224 144 L 158 144 Z"),
        t.path("M 154 46 L 186 54 L 154 64 Z"), // flag
        t.path("M 58 198 L 246 198 Q 236 246 206 250 L 98 250 Q 68 246 58 198 Z"), t.rect(58, 198, 188, 12),
        t.circle(112, 228, 9), t.circle(150, 228, 9), t.circle(188, 228, 9)),
      ...t.move("drift", null, t.path("M 0 244 Q 25 228 50 244 Q 75 228 100 244 Q 125 228 150 244 Q 175 228 200 244 Q 225 228 250 244 Q 275 228 300 244 L 300 272 L 0 272 Z")),
      t.rect(0, 270, 300, 30),
    ] },
    balloon: { label: "🎈 Balloon ride", group: "go", draw: (t) => [
      t.sky(), ...t.move("drift", null, t.ellipse(50, 70, 38, 14), t.ellipse(252, 130, 36, 13)), ...t.move("twinkle", null, t.circle(255, 42, 20)),
      t.path("M 0 300 L 0 262 Q 60 226 130 262 Q 200 232 300 258 L 300 300 Z"), // hills
      ...t.move("bob", null,
        t.path("M 150 28 Q 66 30 66 108 Q 68 152 128 192 L 172 192 Q 232 152 234 108 Q 234 30 150 28 Z"), // balloon
        t.path("M 150 28 Q 100 60 104 112 Q 108 156 138 192 L 128 192 Q 68 152 66 108 Q 66 30 150 28 Z"),
        t.path("M 150 28 Q 200 60 196 112 Q 192 156 162 192 L 172 192 Q 232 152 234 108 Q 234 30 150 28 Z"),
        t.star(150, 108, 24),
        t.path("M 128 192 L 172 192 L 168 204 L 132 204 Z"),
        t.path("M 134 204 L 138 204 L 138 224 L 134 224 Z"), t.path("M 162 204 L 166 204 L 166 224 L 162 224 Z"),
        t.path("M 128 222 L 172 222 L 166 254 L 134 254 Z"), t.rect(125, 218, 50, 9)), // basket
    ] },

    house: { label: "🏠 House", group: "places", draw: (t) => [
      { kind: "rect", x: 0, y: 0, w: 300, h: 210, back: true }, // sky
      { kind: "rect", x: 0, y: 210, w: 300, h: 90 }, // grass
      { kind: "circle", cx: 250, cy: 50, r: 26, move: "twinkle" }, // sun
      { kind: "ellipse", cx: 70, cy: 50, rx: 38, ry: 16, move: "drift" }, // cloud
      { kind: "rect", x: 70, y: 130, w: 130, h: 110 }, // walls
      { kind: "path", d: "M 60 132 L 135 70 L 210 132 Z" }, // roof
      { kind: "rect", x: 120, y: 180, w: 32, h: 60 }, // door
      { kind: "rect", x: 85, y: 150, w: 26, h: 24 }, // window
      { kind: "rect", x: 162, y: 150, w: 26, h: 24 }, // window
      { kind: "rect", x: 236, y: 170, w: 12, h: 70, move: "sway", at: [242, 240] }, // tree trunk
      { kind: "circle", cx: 242, cy: 150, r: 30, move: "sway", at: [242, 240] }, // tree top
      { kind: "circle", cx: 40, cy: 250, r: 9, move: "bob" }, // flower
      { kind: "circle", cx: 275, cy: 262, r: 9, move: "bob" }, // flower
    ] },
    castle: { label: "🏰 Castle", group: "places", draw: (t) => [
      t.sky(), t.ground(240), ...t.move("drift", null, t.ellipse(60, 40, 38, 14)), ...t.move("twinkle", null, t.circle(258, 42, 22)),
      t.path("M 84 246 L 84 142 L 100 142 L 100 128 L 118 128 L 118 142 L 140 142 L 140 128 L 160 128 L 160 142 L 182 142 L 182 128 L 200 128 L 200 142 L 216 142 L 216 246 Z"),
      t.rect(48, 110, 48, 136), t.rect(204, 110, 48, 136), // towers
      t.path("M 40 112 L 72 60 L 104 112 Z"), t.path("M 196 112 L 228 60 L 260 112 Z"),
      ...t.move("wag", [72, 60], t.path("M 72 60 L 72 34 L 96 44 L 74 52 L 74 60 Z")), ...t.move("wag", [228, 60], t.path("M 228 60 L 228 34 L 252 44 L 230 52 L 230 60 Z")),
      t.path("M 62 168 L 62 148 Q 72 134 82 148 L 82 168 Z"), t.path("M 218 168 L 218 148 Q 228 134 238 148 L 238 168 Z"),
      t.path("M 126 246 L 126 206 Q 150 172 174 206 L 174 246 Z"), t.circle(166, 220, 4), // gate
      ...t.move("twinkle", null, t.star(150, 164, 12)),
      t.path("M 126 246 L 174 246 L 200 300 L 100 300 Z"), // path
    ] },
    garden: { label: "🌻 Garden", group: "places", draw: (t) => {
      const out = [t.sky(), t.ground(232), ...t.move("twinkle", null, t.circle(262, 38, 20)), ...t.move("drift", null, t.ellipse(150, 34, 36, 13))];
      for (const [x, y, r] of [[60, 130, 13], [150, 98, 16], [240, 136, 13]]) {
        const bits = [t.rect(x - 3, y, 6, 250 - y), t.path(`M ${x + 3} 222 Q ${x + 34} 214 ${x + 38} 188 Q ${x + 8} 190 ${x + 3} 222 Z`)];
        for (let i = 0; i < 8; i++) {
          const a = (i / 8) * Math.PI * 2;
          bits.push(t.circle(Math.round(x + r * 1.7 * Math.cos(a)), Math.round(y + r * 1.7 * Math.sin(a)), Math.round(r * 0.72)));
        }
        out.push(...t.move("sway", [x, 250], ...bits, t.circle(x, y, r)));
      }
      out.push(...t.move("bob", null, t.ellipse(104, 262, 18, 12), t.circle(122, 260, 8), t.circle(100, 258, 4))); // ladybird
      return out;
    } },
    lotus: { label: "🌸 Lotus pond", group: "places", draw: (t) => [
      t.sky(), t.path("M 0 128 Q 70 88 150 126 Q 230 92 300 128 L 300 170 L 0 170 Z"), t.rect(0, 160, 300, 140), // hills, pond
      ...t.move("twinkle", null, t.circle(56, 48, 23)),
      ...t.move("drift", null, t.ellipse(62, 262, 46, 16), t.ellipse(246, 270, 42, 15)), t.ellipse(150, 238, 92, 22),
      ...t.move("sway", [150, 230],
        t.path("M 150 230 Q 62 226 50 176 Q 110 178 150 230 Z"), t.path("M 150 230 Q 238 226 250 176 Q 190 178 150 230 Z"),
        t.path("M 150 230 Q 84 200 90 142 Q 138 164 150 230 Z"), t.path("M 150 230 Q 216 200 210 142 Q 162 164 150 230 Z"),
        t.path("M 150 230 Q 106 170 150 116 Q 194 170 150 230 Z"), t.path("M 150 226 Q 130 188 150 154 Q 170 188 150 226 Z")),
      ...t.move("bob", null, t.path("M 226 96 Q 206 72 224 66 Q 236 74 228 94 Z"), t.path("M 230 96 Q 250 72 234 66 Q 222 74 228 94 Z"), t.ellipse(228, 98, 14, 4)), // dragonfly
    ] },

    diya: { label: "🪔 Diya", group: "festive", draw: (t) => [
      { kind: "rect", x: 0, y: 0, w: 300, h: 300, back: true }, // night sky
      { kind: "circle", cx: 245, cy: 55, r: 24, move: "bob" }, // moon
      ...t.move("twinkle", null, t.star(55, 60, 16)),
      ...t.move("twinkle", null, t.star(110, 35, 10)),
      ...t.move("twinkle", null, t.star(200, 110, 9)),
      { kind: "path", d: "M 70 200 Q 150 275 230 200 Z" }, // lamp bowl
      { kind: "ellipse", cx: 150, cy: 200, rx: 80, ry: 13 }, // rim
      { kind: "path", d: "M 150 112 Q 185 160 150 192 Q 115 160 150 112 Z", move: "flicker", at: [150, 192] }, // flame
      { kind: "path", d: "M 150 140 Q 166 166 150 186 Q 134 166 150 140 Z", move: "flicker", at: [150, 192] }, // inner flame
      { kind: "path", d: "M 112 270 L 188 270 L 172 236 L 128 236 Z" }, // stand
      { kind: "circle", cx: 40, cy: 268, r: 10, move: "twinkle" }, // kolam dot
      { kind: "circle", cx: 260, cy: 268, r: 10, move: "twinkle" }, // kolam dot
    ] },
    lantern: { label: "🏮 Lanterns", group: "festive", draw: (t) => [
      t.sky(), ...t.move("twinkle", null, t.star(40, 200, 12), t.star(262, 210, 12), t.star(150, 262, 14), t.star(92, 252, 8), t.star(214, 262, 8)),
      t.path("M 0 26 Q 150 66 300 26 L 300 33 Q 150 73 0 33 Z"), // string
      ...[[60, 62, 30], [150, 82, 40], [240, 62, 30]].flatMap(([x, y, r]) => t.move("sway", [x, 40],
        t.rect(x - 2, y - 22, 4, 16), t.rect(x - r * 0.5, y - 8, r, 10), t.ellipse(x, y + r, r * 1.15, r), t.ellipse(x, y + r, r * 0.6, r),
        t.rect(x - r * 0.5, y + 2 * r - 2, r, 9), t.path(`M ${x - 6} ${y + 2 * r + 7} L ${x + 6} ${y + 2 * r + 7} L ${x + 9} ${y + 2 * r + 34} L ${x - 9} ${y + 2 * r + 34} Z`))),
    ] },
    pongal: { label: "🍚 Pongal pot", group: "festive", draw: (t) => [
      t.sky(), t.ground(248), ...t.move("twinkle", null, t.circle(150, 44, 25)),
      ...[36, 264].flatMap((x) => t.move("sway", [x, 262], t.rect(x - 6, 92, 12, 42), t.rect(x - 6, 134, 12, 42), t.rect(x - 6, 176, 12, 42), t.rect(x - 6, 218, 12, 44), // sugar cane
        t.path(`M ${x} 94 Q ${x - 34} 62 ${x - 30} 30 Q ${x - 6} 54 ${x} 94 Z`), t.path(`M ${x} 94 Q ${x + 34} 62 ${x + 30} 30 Q ${x + 6} 54 ${x} 94 Z`))),
      ...t.move("bob", null, t.path("M 104 134 Q 100 104 124 106 Q 132 84 152 98 Q 176 84 180 108 Q 202 106 196 134 Z")), // rice boiling over
      t.path("M 104 144 Q 62 168 78 210 Q 92 246 150 246 Q 208 246 222 210 Q 238 168 196 144 Z"), // pot
      t.rect(96, 130, 108, 16),
      t.path("M 80 176 Q 150 200 220 176 L 224 188 Q 150 214 76 188 Z"),
      t.star(150, 222, 12), t.circle(116, 216, 6), t.circle(184, 216, 6),
      ...t.move("flicker", [112, 280], t.path("M 112 282 Q 94 266 112 248 Q 130 266 112 282 Z")), ...t.move("flicker", [150, 280], t.path("M 150 284 Q 130 266 150 246 Q 170 266 150 284 Z")), ...t.move("flicker", [188, 280], t.path("M 188 282 Q 170 266 188 248 Q 206 266 188 282 Z")),
    ] },
    pongalcow: { label: "🐮 Pongal cow", group: "festive", draw: (t) => { // Mattu Pongal: painted horns, flowers and a bell
      const both = (f) => [1, -1].flatMap((side) => f((x) => 150 - side * x)); // the left one, then the right one
      const flower = (x, y) => t.move("sway", [x, 286], t.path(`M ${x - 4} ${y} L ${x + 4} ${y} L ${x + 4} 288 L ${x - 4} 288 Z`), t.star(x, y, 17), t.circle(x, y, 7));
      return [
        t.sky(), t.ground(232), ...t.move("spin", [266, 34], t.star(266, 34, 30)), t.circle(266, 34, 15), // the sun
        ...flower(28, 250), ...flower(272, 250),
        ...t.move("wag", [222, 226], t.path("M 218 232 Q 258 226 250 176 L 262 174 Q 276 240 220 248 Z"), t.path("M 246 180 Q 240 156 254 142 Q 272 156 266 178 Z")), // tail
        ...both((x) => [t.rect(Math.min(x(52), x(26)), 240, 26, 44), t.rect(Math.min(x(54), x(24)), 278, 30, 14)]), // legs and hooves
        t.ellipse(150, 216, 82, 50), t.ellipse(94, 239, 15, 11), t.ellipse(218, 217, 11, 16), // body and its patches
        ...both((x) => [t.circle(x(62), 187, 12), t.circle(x(52), 211, 12), t.circle(x(32), 229, 12)]), // the garland
        ...t.move("sway", [150, 226], t.path("M 132 256 Q 136 228 150 226 Q 164 228 168 256 Z"), t.circle(150, 261, 7)), // the bell
        ...both((x) => [ // a horn in two colours, with a ball on its tip
          t.path(`M ${x(36)} 106 Q ${x(88)} 92 ${x(74)} 38 Q ${x(60)} 74 ${x(14)} 92 Z`), t.path(`M ${x(78)} 64 Q ${x(79)} 50 ${x(74)} 38 Q ${x(68)} 56 ${x(54)} 68 Z`), t.circle(x(74), 34, 11)]),
        ...both((x) => t.move("wag", [x(42), 124], t.path(`M ${x(38)} 112 Q ${x(76)} 94 ${x(102)} 118 Q ${x(78)} 144 ${x(40)} 136 Z`))),
        t.path("M 108 106 Q 150 78 192 106 Q 202 150 184 188 Q 150 208 116 188 Q 98 150 108 106 Z"), // head
        t.star(150, 112, 14), t.circle(126, 138, 9), t.circle(174, 138, 9),
        t.ellipse(150, 180, 44, 27), t.ellipse(134, 175, 6, 8), t.ellipse(166, 175, 6, 8),
      ];
    } },
    fireworks: { label: "🎆 Fireworks", group: "festive", draw: (t) => [
      t.sky(), t.ground(270),
      ...firework(t, 84, 84, 74, 12), ...firework(t, 228, 70, 60, 10), ...firework(t, 168, 162, 42, 8),
      ...t.move("launch", null, t.rect(46, 168, 12, 30), t.path("M 43 168 L 52 150 L 61 168 Z"), t.path("M 46 198 L 58 198 L 52 216 Z")), // one more on its way
      ...[[10, 232, 58, 48], [78, 216, 50, 64], [138, 238, 66, 42], [214, 222, 74, 58]].flatMap(([x, y, w, h]) => // the little town
        [t.rect(x, y, w, h), t.path(`M ${x - 6} ${y} L ${x + w / 2} ${y - 22} L ${x + w + 6} ${y} Z`)]),
      t.rect(30, 242, 18, 16), t.rect(94, 226, 18, 16), t.rect(94, 250, 18, 16), t.rect(150, 248, 15, 15), t.rect(177, 248, 15, 15), t.rect(226, 234, 18, 17), t.rect(256, 240, 18, 40), // windows and a door
    ] },
    snowman: { label: "⛄ Snowman", group: "festive", draw: (t) => [
      t.sky(), t.ground(236), ...t.move("rise", null, t.circle(40, 60, 7), t.circle(88, 120, 6), t.circle(250, 80, 7), t.circle(222, 34, 6), t.circle(30, 170, 6)),
      ...t.move("wag", [104, 166], t.path("M 108 172 L 52 134 L 56 128 L 112 164 Z")), ...t.move("wag", [196, 166], t.path("M 192 172 L 248 134 L 244 128 L 188 164 Z")), // arms
      t.circle(150, 222, 56), t.circle(150, 154, 43), t.circle(150, 96, 33),
      t.rect(112, 62, 76, 9), t.rect(126, 24, 48, 39), t.rect(126, 50, 48, 12), // hat
      ...t.move("twinkle", null, t.circle(138, 90, 5), t.circle(162, 90, 5)),
      t.path("M 148 98 L 186 104 L 148 109 Z"), // carrot
      t.path("M 118 120 Q 150 138 182 120 L 186 132 Q 150 152 114 132 Z"), t.path("M 170 134 L 188 130 L 196 174 L 178 176 Z"), // scarf
      t.circle(150, 158, 6), t.circle(150, 178, 6), t.circle(150, 214, 6),
    ] },

    icecream: { label: "🍦 Ice cream", group: "yummy", draw: (t) => [
      t.sky(), ...t.move("twinkle", null, t.star(44, 60, 15), t.star(258, 76, 13), t.star(50, 214, 11), t.star(252, 220, 14)),
      t.path("M 100 172 L 200 172 L 150 288 Z"), t.path("M 122 172 L 144 172 L 156 274 L 150 288 Z"), t.path("M 178 172 L 200 172 L 158 270 Z"), // cone
      ...t.move("bob", null,
        t.circle(116, 140, 36), t.circle(184, 140, 36), t.circle(150, 92, 40),
        t.path("M 112 82 Q 116 50 150 50 Q 184 50 188 82 Q 178 100 168 86 Q 158 106 148 88 Q 134 104 126 86 Q 116 98 112 82 Z"), // sauce
        t.circle(150, 40, 12), t.path("M 150 30 Q 156 12 174 10 Q 166 22 154 31 Z"), // cherry
        t.rect(104, 134, 14, 5), t.rect(128, 150, 14, 5), t.rect(172, 148, 14, 5), t.rect(190, 130, 14, 5)),
      t.rect(94, 164, 112, 13),
    ] },
    cupcake: { label: "🧁 Birthday cupcake", group: "yummy", draw: (t) => [
      t.sky(), t.rect(0, 250, 300, 50), // table
      ...t.move("bob", null, t.circle(44, 70, 24), t.circle(256, 70, 24)), t.path("M 42 94 L 46 94 L 50 180 L 46 180 Z"), t.path("M 254 94 L 258 94 L 254 180 L 250 180 Z"), // balloons
      t.path("M 86 178 L 214 178 L 196 262 L 104 262 Z"), // case
      t.path("M 112 178 L 130 178 L 134 262 L 120 262 Z"), t.path("M 144 178 L 160 178 L 158 262 L 146 262 Z"), t.path("M 174 178 L 192 178 L 182 262 L 168 262 Z"),
      t.ellipse(150, 170, 78, 24), t.ellipse(150, 142, 58, 22), t.ellipse(150, 116, 38, 18), // icing
      t.circle(104, 166, 6), t.circle(196, 168, 6), t.circle(150, 174, 6), t.circle(124, 140, 6), t.circle(178, 142, 6),
      t.rect(144, 56, 12, 50), t.path("M 144 70 L 156 62 L 156 72 L 144 80 Z"), // candle
      ...t.move("flicker", [150, 54], t.path("M 150 54 Q 136 40 150 22 Q 164 40 150 54 Z")),
    ] },
    tiffin: { label: "😋 Idly and friends", group: "yummy", draw: (t) => [
      t.sky(), t.ellipse(150, 216, 146, 72), t.ellipse(150, 212, 118, 54), // plate
      ...t.move("rise", null, t.circle(70, 56, 8), t.circle(150, 40, 9), t.circle(226, 58, 8)), // steam
      ...t.move("bob", null, t.path("M 196 172 L 226 86 Q 246 80 262 96 L 250 182 Z"), t.circle(224, 130, 4), t.circle(242, 134, 4), t.path("M 222 146 Q 230 156 238 148 Q 230 164 222 146 Z")), // Dosai
      ...t.move("wag", [84, 160], t.circle(84, 160, 42), t.circle(84, 160, 13), t.circle(70, 136, 4), t.circle(96, 136, 4), t.path("M 72 182 Q 84 194 96 182 Q 84 202 72 182 Z")), // Vadai
      ...t.move("bob", null, t.ellipse(150, 200, 58, 34), t.circle(132, 194, 6), t.circle(168, 194, 6), t.path("M 134 208 Q 150 224 166 208 Z")), // Idly
      t.path("M 208 214 L 256 214 Q 252 246 232 246 Q 212 246 208 214 Z"), t.ellipse(232, 214, 25, 8), // chutney
      t.path("M 46 220 Q 66 208 74 226 Q 58 238 46 220 Z"), // curry leaf
    ] },

    // From the stories (Panchatantra, the Ramayana, the butter pot) and the Tamil lesson's clever crow.
    monkeyride: { label: "🐵 Monkey's ride", group: "stories", story: "panchatantra/monkey-and-crocodile", draw: (t) => [
      t.sky(), ...t.move("twinkle", null, t.circle(252, 48, 22)), ...t.move("drift", null, t.ellipse(62, 50, 34, 13)),
      ...t.move("wag", [70, 200], t.path("M 84 180 Q 36 178 10 138 Q 6 196 74 222 Z")), // the crocodile's tail
      t.path("M 78 186 L 88 168 L 100 182 Z"), t.path("M 154 180 L 166 164 L 178 182 Z"), // its back
      t.ellipse(134, 206, 78, 28),
      t.path("M 188 206 L 188 186 Q 212 176 230 192 L 282 194 Q 294 200 288 206 Z"), t.path("M 188 206 L 288 206 Q 282 224 258 224 L 188 230 Z"), // jaws
      t.path("M 236 206 L 242 215 L 248 206 Z"), t.path("M 258 206 L 264 215 L 270 206 Z"), t.circle(208, 178, 12), t.circle(211, 178, 5),
      ...t.move("wag", [104, 168], t.path("M 104 172 Q 62 170 62 130 Q 62 112 76 112 Q 86 114 80 124 Q 72 122 74 134 Q 78 158 106 160 Z")), // the monkey's tail
      ...t.move("bob", null,
        t.path("M 142 134 Q 164 126 168 98 L 178 102 Q 174 142 146 150 Z"), t.ellipse(176, 88, 15, 12), t.path("M 180 77 Q 188 66 198 70 Q 192 80 180 77 Z"), // a fruit for a friend
        t.ellipse(125, 150, 25, 32), t.ellipse(125, 154, 14, 21), t.ellipse(107, 180, 16, 9), t.ellipse(143, 180, 16, 9),
        t.circle(97, 94, 11), t.circle(153, 94, 11), t.circle(125, 94, 27), t.path("M 125 86 Q 108 72 104 92 Q 102 114 125 116 Q 148 114 146 92 Q 142 72 125 86 Z"),
        t.circle(116, 94, 4), t.circle(134, 94, 4), t.path("M 115 103 Q 125 113 135 103 Q 125 109 115 103 Z")),
      t.path("M 0 226 Q 25 212 50 226 Q 75 240 100 226 Q 125 212 150 226 Q 175 240 200 226 Q 225 212 250 226 Q 275 240 300 226 L 300 300 L 0 300 Z"), // the river
      ...t.move("swim", null, t.path("M 60 268 Q 80 252 102 268 Q 80 284 60 268 Z"), t.path("M 100 268 L 114 258 L 114 278 Z")),
    ] },
    clevercrow: { label: "🏺 Clever crow", group: "stories", draw: (t) => [
      t.sky(), t.ground(240), ...t.move("twinkle", null, t.circle(48, 48, 24)), ...t.move("drift", null, t.ellipse(230, 42, 36, 13)),
      t.rect(72, 138, 52, 26), t.ellipse(98, 206, 64, 54), t.path("M 36 194 Q 98 222 160 194 L 162 208 Q 98 238 34 208 Z"), // the pot
      t.ellipse(98, 138, 38, 11), t.ellipse(98, 138, 26, 6),
      t.path("M 232 172 L 290 204 L 276 220 L 224 194 Z"), // tail
      t.rect(196, 196, 5, 44), t.rect(214, 196, 5, 44),
      t.path("M 168 108 Q 206 92 226 134 Q 246 168 240 188 Q 206 218 180 190 Q 160 164 168 108 Z"), // body
      ...t.move("wag", [194, 138], t.path("M 188 134 Q 226 134 248 186 Q 202 194 188 134 Z")), // wing
      ...t.move("bob", null, t.path("M 162 90 L 124 104 L 162 110 Z"), t.circle(178, 100, 25), t.circle(172, 95, 7), t.circle(171, 95, 3), t.circle(120, 111, 9)), // head, and a pebble
      t.ellipse(208, 248, 46, 12), t.circle(150, 268, 9), t.circle(170, 276, 7), t.circle(130, 279, 7), t.circle(262, 272, 9),
    ] },
    tortoise: { label: "🐢 Flying tortoise", group: "stories", story: "panchatantra/talkative-tortoise", draw: (t) => {
      const out = [t.sky(), t.path("M 0 300 L 0 268 Q 70 232 150 266 Q 230 236 300 262 L 300 300 Z"), t.rect(34, 252, 26, 22), t.path("M 28 252 L 47 236 L 66 252 Z")];
      out.push(...t.move("drift", null, t.ellipse(52, 176, 34, 12), t.ellipse(252, 196, 34, 12)));
      for (const dir of [-1, 1]) { // two geese, one at each end of the stick
        const x = (d) => 150 + dir * d;
        out.push(t.path(`M ${x(126)} 60 L ${x(147)} 48 L ${x(144)} 72 Z`));
        out.push(t.path(`M ${x(88)} 52 Q ${x(66)} 40 ${x(56)} 66 L ${x(68)} 74 Q ${x(72)} 62 ${x(90)} 72 Z`), t.ellipse(x(104), 64, 30, 17));
        out.push(...t.move("wag", [x(104), 60], t.path(`M ${x(92)} 60 Q ${x(96)} 20 ${x(132)} 8 Q ${x(134)} 40 ${x(116)} 62 Z`)));
        out.push(t.circle(x(62), 70, 13), t.circle(x(63), 67, 3), t.path(`M ${x(52)} 76 L ${x(48)} 94 L ${x(66)} 82 Z`));
      }
      out.push(...t.move("sway", [150, 96],
        t.ellipse(108, 158, 13, 20), t.ellipse(192, 158, 13, 20), t.ellipse(114, 224, 14, 17), t.ellipse(186, 224, 14, 17), t.path("M 142 234 L 158 234 L 150 256 Z"), // legs and tail
        t.path("M 141 120 L 159 120 L 160 150 L 140 150 Z"), t.ellipse(150, 190, 50, 50), t.path("M 150 160 L 176 175 L 176 205 L 150 220 L 124 205 L 124 175 Z"),
        t.circle(150, 114, 18), t.circle(142, 115, 4), t.circle(158, 115, 4)));
      out.push(t.rect(84, 90, 132, 8));
      return out;
    } },
    ironmice: { label: "🐭 Puzzled mice", group: "stories", story: "panchatantra/mice-that-ate-iron", draw: (t) => {
      const mouse = (x, y, dir, s = 1) => { // sitting on the line y, looking to one side (dir) and up
        const X = (d) => Math.round((x + dir * d * s) * 10) / 10;
        const Y = (d) => Math.round((y - d * s) * 10) / 10;
        return [
          t.path(`M ${X(-12)} ${Y(9)} Q ${X(-36)} ${Y(-4)} ${X(-42)} ${Y(16)} Q ${X(-43)} ${Y(26)} ${X(-34)} ${Y(24)} Q ${X(-30)} ${Y(12)} ${X(-10)} ${Y(20)} Z`), // tail
          t.ellipse(x, Y(21), 20 * s, 23 * s), t.ellipse(X(6), Y(19), 11 * s, 16 * s), // body and tummy
          t.circle(X(-8), Y(63), 12 * s), t.path(`M ${X(-10)} ${Y(50)} Q ${X(-4)} ${Y(68)} ${X(12)} ${Y(63)} Q ${X(26)} ${Y(58)} ${X(31)} ${Y(51)} Q ${X(22)} ${Y(36)} ${X(4)} ${Y(37)} Q ${X(-8)} ${Y(39)} ${X(-10)} ${Y(50)} Z`), // ear, head
          t.circle(X(2), Y(66), 12 * s), t.circle(X(15), Y(54), 4 * s), t.circle(X(31), Y(51), 5 * s), // ear, eye, nose
          t.ellipse(X(12), Y(3), 11 * s, 6 * s), // foot
        ];
      };
      return [
        t.sky(), t.ground(232),
        t.path("M 104 268 Q 108 240 142 238 L 158 238 Q 192 240 196 268 Z"), t.rect(142, 62, 16, 178), t.path("M 139 50 L 150 18 L 161 50 Z"), // foot, post and tip
        ...t.move("sway", [150, 62],
          t.path("M 64 80 L 28 172 L 100 172 Z"), t.path("M 236 80 L 200 172 L 272 172 Z"), // the chains
          ...mouse(62, 172, 1, 0.95), t.path("M 204 172 Q 212 128 236 126 Q 260 128 268 172 Z"), // a mouse in one pan, rice in the other
          t.path("M 20 170 L 108 170 Q 98 198 64 198 Q 30 198 20 170 Z"), t.path("M 192 170 L 280 170 Q 270 198 236 198 Q 202 198 192 170 Z"),
          t.path("M 54 66 Q 150 38 246 66 L 246 84 Q 150 58 54 84 Z"), t.circle(150, 60, 14)),
        ...t.move("bob", null, ...mouse(52, 284, 1)), ...t.move("bob", null, ...mouse(246, 284, -1)),
      ];
    } },
    squirrel: { label: "🐿️ Bridge squirrel", group: "stories", story: "ramayana/bridge", draw: (t) => [
      t.sky(), ...t.move("twinkle", null, t.circle(48, 48, 24)), t.path("M 0 170 Q 25 158 50 170 Q 75 182 100 170 Q 125 158 150 170 Q 175 182 200 170 Q 225 158 250 170 Q 275 182 300 170 L 300 300 L 0 300 Z"), // the sea
      ...t.move("sway", [172, 236], t.path("M 164 244 Q 262 252 262 160 Q 260 92 206 96 Q 178 100 186 122 Q 216 116 212 158 Q 206 200 160 204 Z"), t.path("M 184 230 Q 240 226 240 162 Q 238 126 214 114 Q 230 150 222 178 Q 212 212 184 230 Z")), // tail
      t.ellipse(146, 200, 36, 48), t.ellipse(130, 208, 18, 32), // body and tummy
      t.path("M 152 158 Q 176 176 174 212 L 168 212 Q 168 180 148 164 Z"), t.path("M 142 156 Q 162 178 162 218 L 156 218 Q 156 182 138 162 Z"), // the stripes
      ...t.move("bob", null, t.ellipse(110, 104, 9, 15), t.ellipse(140, 104, 9, 15), t.circle(122, 134, 30), t.circle(112, 128, 7.5), t.circle(111, 128, 4), t.circle(93, 138, 5), t.ellipse(118, 148, 9, 6)),
      ...t.move("bob", null, t.path("M 134 176 Q 108 172 92 184 L 96 196 Q 114 188 136 192 Z"), t.path("M 66 182 Q 72 162 90 168 Q 104 180 96 196 Q 78 208 66 196 Z")), // a pebble for the bridge
      t.ellipse(126, 246, 28, 10),
      t.path("M 0 256 Q 30 244 62 254 L 66 286 L 0 288 Z"), t.path("M 68 256 Q 104 246 138 254 L 140 288 L 70 286 Z"), t.path("M 144 254 Q 184 246 218 256 L 216 286 L 146 288 Z"), t.path("M 224 256 Q 262 244 300 254 L 300 288 L 222 286 Z"), // the bridge
    ] },
    butterpot: { label: "🧈 Butter pot", group: "stories", story: "little-gods/butter-thief", draw: (t) => [
      t.sky(), t.rect(0, 0, 300, 20), t.ground(262), // beam and floor
      ...t.move("sway", [150, 20],
        t.path("M 146 20 L 152 20 L 98 134 L 90 130 Z"), t.path("M 148 20 L 154 20 L 210 130 L 202 134 Z"), t.circle(150, 26, 9), // ropes
        t.ellipse(150, 170, 74, 54),
        t.path("M 78 158 Q 150 190 222 158 L 224 176 Q 150 208 76 176 Z"), t.circle(104, 180, 6), t.circle(134, 188, 6), t.circle(166, 188, 6), t.circle(196, 180, 6), // a painted band
        t.ellipse(150, 112, 48, 12), t.path("M 108 112 Q 104 84 132 82 Q 146 58 168 80 Q 196 82 192 112 Q 184 126 178 112 Q 172 146 160 114 Q 130 122 108 112 Z")), // butter
      ...t.move("wag", [92, 270], t.path("M 96 266 Q 176 236 236 238 L 238 243 Q 176 244 98 271 Z"), t.path("M 208 250 Q 214 212 254 216 Q 286 226 270 252 Q 246 276 208 250 Z"), t.ellipse(246, 240, 17, 13), t.ellipse(248, 240, 8, 6)), // a peacock feather
      t.rect(24, 272, 170, 13), t.circle(60, 278.5, 4), t.circle(84, 278.5, 4), t.circle(108, 278.5, 4), t.circle(132, 278.5, 4), t.circle(156, 278.5, 4), // a flute
    ] },
    bluejackal: { label: "🐺 Blue jackal", group: "stories", story: "panchatantra/blue-jackal", draw: (t) => [
      t.sky(), ...t.move("twinkle", null, t.circle(252, 46, 22)), t.path("M 0 240 Q 60 176 130 226 Q 210 168 300 226 L 300 240 Z"), t.ground(236),
      ...t.move("wag", [196, 236], t.path("M 188 246 Q 266 250 272 186 Q 272 156 252 138 Q 246 178 222 194 Q 200 206 188 222 Z"), t.path("M 252 138 Q 272 156 272 186 Q 262 186 256 178 Q 248 184 240 178 Q 248 164 252 138 Z")), // tail and its tip
      t.path("M 116 142 Q 92 196 100 252 L 200 252 Q 208 196 184 142 Z"), t.path("M 126 146 L 174 146 Q 180 186 150 214 Q 120 186 126 146 Z"), // body and bib
      t.ellipse(124, 252, 24, 13), t.ellipse(176, 252, 24, 13), // paws
      t.path("M 104 100 L 78 34 L 130 66 Z"), t.path("M 196 100 L 222 34 L 170 66 Z"), t.path("M 106 84 L 91 50 L 120 68 Z"), t.path("M 194 84 L 209 50 L 180 68 Z"), // ears
      t.path("M 98 90 Q 150 46 202 90 Q 206 124 176 142 Q 150 172 124 142 Q 94 124 98 90 Z"), t.path("M 126 126 Q 150 104 174 126 Q 174 152 150 160 Q 126 152 126 126 Z"),
      ...t.move("bob", null, t.circle(126, 102, 9), t.circle(174, 102, 9), t.circle(127, 103, 4), t.circle(173, 103, 4)),
      t.ellipse(150, 126, 11, 8), t.path("M 134 140 Q 150 152 166 140 Q 150 146 134 140 Z"),
      ...t.move("sway", [150, 66], t.path("M 122 70 L 114 32 L 134 48 L 150 20 L 166 48 L 186 32 L 178 70 Q 150 60 122 70 Z"), t.circle(150, 50, 6)), // a crown, for now
      t.path("M 10 220 L 82 220 L 74 282 L 18 282 Z"), t.path("M 12 238 L 80 238 L 78 252 L 14 252 Z"), t.ellipse(46, 220, 38, 11), t.ellipse(46, 220, 28, 6), // the dyer's tub
      ...t.move("rise", null, t.circle(34, 196, 6), t.circle(56, 184, 8)), t.ellipse(110, 282, 13, 6), t.ellipse(146, 286, 10, 5),
    ] },
    talkingcave: { label: "🦁 Talking cave", group: "stories", story: "panchatantra/cave-that-talked", draw: (t) => {
      const print = (x, y) => t.path(`M ${x - 11} ${y + 3} Q ${x} ${y - 9} ${x + 11} ${y + 3} Q ${x + 9} ${y + 12} ${x} ${y + 9} Q ${x - 9} ${y + 12} ${x - 11} ${y + 3} Z` // one shape, toes and all
        + [[-13, -6], [0, -12], [13, -6]].map(([a, b]) => ` M ${x + a - 6} ${y + b} Q ${x + a} ${y + b - 13} ${x + a + 6} ${y + b} Q ${x + a} ${y + b + 8} ${x + a - 6} ${y + b} Z`).join(""));
      return [
        t.sky(), ...t.move("twinkle", null, t.circle(28, 32, 20)), ...t.move("drift", null, t.ellipse(112, 34, 30, 12)), t.ground(200),
        t.path("M 116 222 Q 104 166 134 128 Q 136 84 178 72 Q 206 36 250 50 Q 300 52 300 100 L 300 222 Z"), t.path("M 150 222 Q 146 100 218 96 Q 290 100 288 222 Z"), // the rock and the way in
        ...t.move("bob", null,
          t.path("M 184 222 Q 182 190 220 186 Q 258 190 256 222 Z"), t.ellipse(200, 220, 16, 10), t.ellipse(240, 220, 16, 10), // chest and paws
          t.path("M 220 108 Q 236 100 244 114 Q 262 114 262 132 Q 276 144 266 158 Q 270 176 254 182 Q 246 198 230 192 Q 220 202 210 192 Q 194 198 186 182 Q 170 176 174 158 Q 164 144 178 132 Q 178 114 196 114 Q 204 100 220 108 Z"), // mane
          t.circle(194, 130, 10), t.circle(246, 130, 10), t.ellipse(220, 154, 32, 30), t.circle(207, 146, 8), t.circle(233, 146, 8), t.circle(203, 147, 3.5), t.circle(229, 147, 3.5),
          t.ellipse(220, 168, 17, 12), t.path("M 211 158 L 229 158 L 220 168 Z")),
        ...t.move("twinkle", null, print(144, 282), print(176, 266), print(208, 250)), // going in, not coming out
        ...t.move("wag", [48, 262], t.path("M 46 274 Q 2 274 5 226 Q 7 204 20 192 Q 36 210 35 230 Q 38 246 54 248 Z"), t.path("M 20 192 Q 7 204 5 226 Q 13 219 19 226 Q 27 219 35 227 Q 34 208 20 192 Z")), // tail, dipped in curd
        t.path("M 60 164 Q 34 206 38 278 L 106 278 Q 112 214 100 168 Z"), t.path("M 86 172 Q 72 212 88 250 L 107 250 Q 111 210 100 170 Z"), // body and chest
        t.path("M 90 216 L 107 216 L 110 272 L 93 272 Z"), t.ellipse(106, 277, 17, 9), t.ellipse(58, 254, 22, 24), t.ellipse(68, 281, 23, 9),
        t.path("M 53 134 Q 32 92 46 58 Q 76 74 88 114 Z"), t.path("M 76 116 Q 76 76 98 52 Q 118 84 110 130 Z"), t.path("M 60 122 Q 46 94 52 74 Q 70 88 78 114 Z"), t.path("M 85 114 Q 86 86 98 70 Q 109 92 103 120 Z"), // ears
        t.path("M 50 138 Q 54 108 84 108 Q 106 110 114 132 L 138 144 Q 144 153 134 160 Q 106 172 80 170 Q 52 166 50 138 Z"), t.path("M 138 144 Q 144 153 134 160 Q 106 172 80 170 Q 90 150 114 147 Z"),
        ...t.move("bob", null, t.circle(94, 132, 9), t.circle(97, 132, 4)), t.circle(138, 147, 7),
      ];
    } },
    donkeysong: { label: "🎶 Singing donkey", group: "stories", story: "panchatantra/singing-donkey", draw: (t) => [
      t.sky(), ...t.move("twinkle", null, t.circle(248, 54, 32), t.circle(238, 46, 7), t.circle(258, 64, 8), t.star(196, 26, 11), t.star(286, 116, 10)), t.ground(232),
      ...t.move("wag", [246, 160], t.path("M 240 146 Q 272 156 268 200 L 260 200 Q 260 170 238 162 Z"), t.ellipse(264, 208, 10, 16)), // tail
      t.rect(146, 192, 20, 60), t.rect(214, 192, 20, 60), t.ellipse(188, 170, 64, 40), // far legs, body
      t.rect(128, 190, 20, 66), t.rect(196, 190, 20, 66), t.rect(128, 246, 20, 12), t.rect(196, 246, 20, 12), // near legs and hooves
      t.path("M 126 172 L 100 100 L 136 78 L 176 142 Q 160 180 126 172 Z"), t.path("M 130 70 Q 158 84 186 136 L 172 146 Q 152 108 122 86 Z"), // neck and mane
      ...t.move("wag", [126, 74], t.path("M 124 74 Q 142 34 172 28 Q 172 62 140 84 Z"), t.path("M 110 66 Q 114 24 138 8 Q 148 38 128 72 Z")), // ears
      t.path("M 116 104 Q 88 124 58 116 Q 46 110 52 102 L 100 94 Z"), // lower jaw
      t.path("M 136 80 Q 136 112 108 108 L 88 96 L 50 72 Q 36 58 46 44 Q 58 34 74 46 L 104 58 Q 130 56 136 80 Z"), t.path("M 50 72 Q 36 58 46 44 Q 58 34 74 46 Q 76 64 62 80 Z"), // head and nose
      ...t.move("bob", null, t.circle(108, 76, 8), t.circle(106, 75, 3.5)), t.circle(56, 52, 4),
      ...note(t, 20, 112), ...note(t, 24, 172), ...note(t, 74, 164),
      t.path("M 12 262 Q 42 238 84 254 Q 92 264 82 272 Q 44 284 12 262 Z"), t.path("M 232 276 Q 258 256 290 268 Q 294 278 284 284 Q 254 294 232 276 Z"), t.path("M 78 256 Q 92 236 112 248 Q 106 268 84 264 Z"), t.path("M 224 268 Q 214 284 230 294 Q 246 288 240 274 Z"), // cucumbers and leaves
    ] },
    laddubowl: { label: "🍬 Raman's laddus", group: "stories", story: "tenali-raman/root-of-the-laddu", draw: (t) => {
      const out = [t.sky(), t.ground(246), t.path("M 0 0 L 58 0 Q 54 60 10 96 L 0 96 Z"), t.path("M 300 0 L 242 0 Q 246 60 290 96 L 300 96 Z")]; // palace curtains
      out.push(t.path("M 112 262 Q 78 190 126 164 L 174 164 Q 222 190 188 262 Z"), t.rect(136, 142, 28, 28), t.path("M 118 166 L 136 162 Q 150 178 164 162 L 182 166 Q 150 204 118 166 Z")); // body, neck, collar
      out.push(...t.move("sway", [150, 60], t.path("M 138 66 Q 118 34 146 14 Q 150 24 160 12 Q 182 36 162 66 Z"), t.ellipse(150, 58, 16, 7))); // his tuft of hair
      out.push(t.circle(102, 108, 12), t.circle(198, 108, 12), t.ellipse(150, 104, 48, 48));
      out.push(t.path("M 116 82 Q 128 72 140 82 L 138 88 Q 128 80 118 89 Z"), t.path("M 160 82 Q 172 72 184 82 L 182 89 Q 172 80 162 88 Z"), t.ellipse(150, 74, 5, 10)); // eyebrows, mark
      out.push(...t.move("bob", null, t.circle(130, 102, 10), t.circle(170, 102, 10), t.circle(131, 104, 4), t.circle(169, 104, 4)));
      out.push(t.ellipse(150, 114, 7, 9), t.path("M 122 124 Q 150 134 178 124 Q 170 148 150 148 Q 130 148 122 124 Z"));
      [[112, -16], [130, -7], [150, 0], [170, 7], [188, 16]].forEach(([x, lean], i) => { // sugarcane
        const top = i % 2 ? 174 : 184;
        out.push(...t.move("bob", null, t.path(`M ${x - 8} 232 L ${x + lean - 8} ${top} L ${x + lean + 8} ${top} L ${x + 8} 232 Z`), t.ellipse(x + lean, top, 8, 4)));
      });
      out.push(t.path("M 92 228 Q 98 274 150 274 Q 202 274 208 228 Z"), t.ellipse(150, 228, 58, 9), t.rect(122, 272, 56, 10)); // the bowl
      out.push(t.path("M 90 192 Q 66 232 90 252 Q 104 258 108 246 Q 96 232 108 200 Z"), t.path("M 210 192 Q 234 232 210 252 Q 196 258 192 246 Q 204 232 192 200 Z")); // arms
      for (const x of [40, 260]) out.push(t.ellipse(x, 284, 38, 9), t.circle(x - 16, 268, 14), t.circle(x + 16, 268, 14), ...t.move("rise", null, t.circle(x, 246, 14)));
      return out;
    } },
    ramanhill: { label: "⛰️ Raman's hill", group: "stories", story: "tenali-raman/hill-on-his-shoulders", draw: (t) => {
      const out = [t.sky(), t.ground(250), t.circle(258, 34, 20)];
      out.push(t.path("M 150 126 L 206 44 Q 216 34 226 46 L 286 126 Z")); // a smaller peak behind
      out.push(t.path("M 14 126 Q 48 96 66 66 L 100 18 Q 112 4 124 18 L 160 72 Q 178 104 214 126 Z")); // the hill
      out.push(t.path("M 78 48 L 100 18 Q 112 4 124 18 L 144 48 L 128 42 L 118 56 L 106 42 L 94 56 Z")); // its white cap
      out.push(t.path("M 14 126 L 286 126 L 268 146 L 248 138 L 230 158 L 204 140 L 178 154 L 150 142 L 122 154 L 96 140 L 70 158 L 52 138 L 32 146 Z")); // torn-off earth and rocks
      out.push(t.path("M 100 126 Q 96 108 112 100 Q 124 92 112 78 L 122 74 Q 142 92 126 106 Q 116 114 122 126 Z")); // the path up
      out.push(...[[56, 104], [158, 106], [236, 104]].flatMap(([x, y]) => t.move("sway", [x, y + 16], t.rect(x - 5, y + 2, 10, 18), t.path(`M ${x} ${y - 34} L ${x + 17} ${y + 4} L ${x - 17} ${y + 4} Z`)))); // fir trees
      out.push(t.path("M 128 268 L 126 286 Q 108 284 106 292 L 144 292 L 146 268 Z"), t.path("M 172 268 L 174 286 Q 192 284 194 292 L 156 292 L 154 268 Z")); // feet
      out.push(t.path("M 122 216 L 178 216 L 176 252 L 124 252 Z"), t.path("M 118 246 L 182 246 L 192 274 L 154 274 L 150 262 L 146 274 L 108 274 Z")); // tummy, dhoti
      out.push(t.path("M 124 236 Q 74 226 74 160 L 92 160 Q 94 206 130 214 Z"), t.path("M 176 236 Q 226 226 226 160 L 208 160 Q 206 206 170 214 Z")); // arms
      out.push(t.circle(82, 152, 13), t.circle(218, 152, 13), t.path("M 112 212 Q 150 236 188 212 L 194 226 Q 150 252 106 226 Z")); // hands, the folded cloth
      out.push(t.circle(116, 190, 8), t.circle(184, 190, 8), t.ellipse(150, 188, 34, 32), ...t.move("wag", [150, 160], t.path("M 142 162 Q 128 150 144 142 Q 150 150 158 142 Q 172 150 158 162 Z")));
      out.push(...t.move("bob", null, t.circle(137, 184, 8), t.circle(163, 184, 8), t.circle(137, 182, 3.5), t.circle(163, 182, 3.5)), t.path("M 130 199 Q 150 206 170 199 Q 166 215 150 215 Q 134 215 130 199 Z"));
      return out;
    } },
    kingslist: { label: "📜 The king's list", group: "stories", story: "tenali-raman/kings-name-on-the-list", draw: (t) => {
      const out = [t.sky(), t.path("M 0 0 L 58 0 Q 54 60 10 96 L 0 96 Z"), t.path("M 300 0 L 242 0 Q 246 60 290 96 L 300 96 Z"), t.ground(262)];
      out.push(t.path("M 50 262 Q 54 176 118 164 L 182 164 Q 246 176 250 262 Z")); // robe
      out.push(t.path("M 104 74 Q 82 140 100 164 Q 110 172 122 164 L 178 164 Q 190 172 200 164 Q 218 140 196 74 Z"), t.circle(98, 120, 11), t.circle(202, 120, 11), t.ellipse(150, 112, 46, 48)); // hair, ears, face
      out.push(t.path("M 105 122 Q 108 176 150 180 Q 192 176 195 122 Q 184 142 150 140 Q 116 142 105 122 Z")); // beard
      out.push(...t.move("bob", null, t.path("M 96 76 L 88 28 L 116 48 L 150 14 L 184 48 L 212 28 L 204 76 Q 150 60 96 76 Z"), t.circle(88, 26, 7), t.circle(150, 13, 8), t.circle(212, 26, 7), t.circle(150, 50, 9))); // crown
      out.push(t.path("M 112 88 Q 126 74 140 86 L 138 93 Q 126 84 115 95 Z"), t.path("M 188 88 Q 174 74 160 86 L 162 93 Q 174 84 185 95 Z"));
      out.push(...t.move("bob", null, t.circle(129, 106, 12), t.circle(171, 106, 12), t.circle(130, 109, 5), t.circle(170, 109, 5)), t.ellipse(150, 120, 7, 9));
      out.push(t.path("M 150 134 Q 128 122 108 136 Q 128 150 150 142 Q 172 150 192 136 Q 172 122 150 134 Z"), t.ellipse(150, 154, 10, 9)); // moustache, oh!
      out.push(t.rect(46, 192, 208, 86), t.ellipse(46, 235, 12, 50), t.ellipse(254, 235, 12, 50)); // the list
      out.push(t.star(80, 212, 13), t.rect(102, 206, 66, 11), t.rect(70, 232, 98, 11), t.rect(70, 256, 80, 11)); // his name comes first
      out.push(...t.move("wag", [214, 262], t.path("M 182 268 Q 188 240 204 226 L 206 206 L 216 216 Q 236 222 242 242 Q 240 254 228 250 L 216 246 Q 218 258 226 268 Z"), t.path("M 204 208 Q 184 218 180 250 L 188 252 Q 192 234 206 224 Z")), t.circle(218, 230, 4)); // the horse
      out.push(t.ellipse(42, 226, 16, 13), t.ellipse(258, 226, 16, 13)); // his hands
      return out;
    } },
    berrybasket: { label: "🧺 Shabari's basket", group: "stories", story: "ramayana/shabari", draw: (t) => [
      t.sky(), ...t.move("twinkle", null, t.circle(238, 40, 22)), t.ground(186),
      t.path("M 66 190 L 100 190 Q 104 244 132 300 L 14 300 Q 58 244 66 190 Z"), // the swept path
      t.rect(34, 108, 98, 82), t.path("M 66 190 L 66 150 Q 66 134 83 134 Q 100 134 100 150 L 100 190 Z"), // her hut, its door
      t.path("M 8 118 Q 46 88 76 32 L 90 32 Q 120 88 158 118 L 140 126 L 124 116 L 106 128 L 84 116 L 62 128 L 44 116 L 26 126 Z"), // straw roof
      t.path("M 276 74 L 286 75 L 280 186 L 270 186 Z"), t.path("M 266 184 L 284 184 L 296 250 L 254 250 Z"), t.rect(262, 184, 26, 11), // her broom
      t.path("M 116 212 Q 118 118 190 116 Q 262 118 264 212 L 250 212 Q 248 132 190 130 Q 132 132 130 212 Z"), // the basket's handle
      t.ellipse(190, 212, 78, 20),
      ...[[150, 190], [176, 182], [204, 182], [230, 190], [163, 166], [190, 158], [217, 166]].map(([x, y]) => t.circle(x, y, 14)),
      ...t.move("bob", null, t.circle(136, 208, 14), t.circle(163, 206, 14), t.circle(190, 204, 14), t.circle(217, 206, 14), t.circle(244, 208, 14)),
      t.path("M 112 212 Q 118 280 156 290 L 224 290 Q 262 280 268 212 Q 230 234 190 234 Q 150 234 112 212 Z"), // the basket
      t.path("M 116 238 Q 150 256 190 256 Q 230 256 264 238 L 260 252 Q 226 270 190 270 Q 154 270 120 252 Z"),
      ...[[38, 262], [96, 274]].flatMap(([x, y]) => t.move("sway", [x, y], ...[0, 1, 2, 3, 4].map((k) => t.circle(+(x + 11 * Math.cos(k * 1.257)).toFixed(1), +(y + 11 * Math.sin(k * 1.257)).toFixed(1), 7)), t.circle(x, y, 6))), // flowers by the path
    ] },
    jungledrum: { label: "🪘 Jackal's drum", group: "stories", story: "panchatantra/jackal-and-drum", draw: (t) => [
      t.sky(), t.ground(222),
      t.path("M 300 0 L 300 228 L 268 228 Q 284 110 262 0 Z"), // the tree
      ...t.move("wag", [272, 62], t.path("M 274 52 Q 224 58 196 128 L 206 132 Q 232 76 276 70 Z"), t.ellipse(226, 66, 17, 10), t.ellipse(190, 116, 11, 16), t.ellipse(236, 104, 10, 16)), // the branch that taps
      t.ellipse(206, 156, 62, 20), t.path("M 144 156 L 156 250 Q 206 274 256 250 L 268 156 Q 206 196 144 156 Z"), // the drum
      t.path("M 149 176 L 164 184 L 158 222 Z M 170 187 L 198 191 L 184 246 Z M 206 191 L 236 186 L 224 246 Z M 244 184 L 263 176 L 250 226 Z"), // its ropes
      t.path("M 155 238 Q 206 262 257 238 L 256 250 Q 206 274 156 250 Z"),
      ...t.move("wag", [44, 250], t.path("M 50 256 Q 2 250 8 196 Q 12 176 26 190 Q 30 220 58 232 Z"), t.path("M 8 196 Q 12 176 26 190 L 27 204 L 17 200 L 9 208 Z")), // tail, its tip
      t.path("M 54 158 Q 32 226 44 270 L 108 270 Q 120 226 98 158 Z"), t.path("M 62 210 Q 54 244 62 268 L 88 268 Q 96 244 88 210 Z"), // sitting, his tummy
      t.ellipse(54, 272, 20, 10), t.ellipse(98, 272, 20, 10),
      t.path("M 94 202 Q 116 208 142 196 L 146 210 Q 116 226 96 220 Z"), // one careful paw
      t.path("M 38 122 L 32 70 L 68 98 Z"), t.path("M 114 122 L 120 70 L 84 98 Z"), t.path("M 42 108 L 40 84 L 56 98 Z"), t.path("M 110 108 L 112 84 L 96 98 Z"), // ears
      t.path("M 34 126 Q 36 92 76 92 Q 116 92 118 126 Q 116 158 92 170 Q 76 184 60 170 Q 36 158 34 126 Z"),
      t.path("M 76 134 Q 100 138 98 158 Q 90 182 76 182 Q 62 182 54 158 Q 52 138 76 134 Z"), t.ellipse(76, 144, 11, 8), t.ellipse(76, 166, 8, 9), // muzzle, nose, oh!
      ...t.move("bob", null, t.circle(57, 120, 12), t.circle(95, 120, 12), t.circle(60, 121, 5.5), t.circle(98, 121, 5.5)),
      ...note(t, 146, 100), ...note(t, 170, 50), ...note(t, 118, 48),
    ] },
    goldendeer: { label: "🦌 Golden deer", group: "stories", story: "ramayana/golden-deer", draw: (t) => [
      t.sky(), ...[42, 258].flatMap((x) => [t.rect(x - 9, 130, 18, 96), t.circle(x, 104, 38), t.circle(x - 16, 130, 22), t.circle(x + 18, 128, 20)]), // forest
      t.ground(220),
      t.path("M 112 194 L 98 238 L 104 274 L 118 274 L 114 240 L 134 204 Z"), t.path("M 186 200 L 206 232 L 232 246 L 226 258 L 194 244 L 170 206 Z"), // far legs
      t.path("M 90 184 L 74 234 L 62 268 L 76 272 L 90 240 L 116 200 Z"), t.path("M 166 200 L 172 238 L 164 274 L 178 274 L 188 238 L 190 194 Z"), // near legs
      ...t.move("wag", [84, 160], t.path("M 88 164 Q 62 158 60 134 Q 80 134 96 152 Z")),
      t.path("M 82 170 Q 84 144 120 146 Q 156 150 172 134 Q 186 116 184 88 L 214 92 Q 216 140 204 172 Q 194 208 150 208 Q 88 212 82 170 Z"), // body and neck
      t.path("M 96 192 Q 140 206 190 190 Q 180 208 150 208 Q 110 210 96 192 Z"),
      ...t.move("twinkle", null, t.circle(104, 168, 8), t.circle(126, 164, 8), t.circle(148, 172, 8), t.circle(116, 184, 7), t.circle(138, 187, 7), t.circle(170, 162, 8), t.circle(186, 140, 7)), // silver spots
      t.path("M 188 66 Q 170 44 176 14 L 186 14 Q 184 32 192 44 Q 196 34 194 22 L 204 22 Q 206 44 200 66 Z"), t.path("M 206 66 Q 214 46 212 30 L 222 30 Q 222 42 220 48 Q 232 42 236 28 L 246 32 Q 238 58 218 68 Z"), // antlers
      t.path("M 186 74 Q 164 62 152 76 Q 166 92 188 88 Z"), // ear
      t.path("M 180 84 Q 180 58 204 58 Q 222 58 232 76 L 252 90 Q 258 102 246 106 L 212 110 Q 182 108 180 84 Z"), t.circle(249, 95, 7), // head, nose
      ...t.move("bob", null, t.circle(212, 80, 8), t.circle(214, 81, 4)),
      ...t.move("twinkle", null, t.star(128, 108, 14), t.star(146, 44, 11), t.star(94, 44, 10), t.star(274, 38, 12)),
      ...[[34, 256], [272, 268], [138, 262]].flatMap(([x, y]) => t.move("sway", [x, y], ...[0, 1, 2, 3, 4].map((k) => t.circle(+(x + 11 * Math.cos(k * 1.257)).toFixed(1), +(y + 11 * Math.sin(k * 1.257)).toFixed(1), 7)), t.circle(x, y, 6))),
    ] },
    pumpkinpot: { label: "🏺 Pot of wisdom", group: "stories", story: "tenali-raman/pot-of-wisdom", draw: (t) => [
      t.sky(), ...t.move("twinkle", null, t.circle(46, 44, 22)), t.ground(236),
      t.path("M 118 72 L 182 72 L 178 108 Q 262 128 262 198 Q 260 258 206 282 L 94 282 Q 40 258 38 198 Q 38 128 122 108 Z"), t.ellipse(150, 70, 40, 13), // the pot
      t.path("M 144 70 Q 142 40 168 34 Q 212 30 222 52 L 212 56 Q 202 42 170 46 Q 156 50 156 70 Z"), // the vine that grew out
      ...t.move("sway", [222, 54], t.path("M 214 52 Q 212 26 236 22 Q 246 30 262 26 Q 262 44 274 52 Q 262 62 260 78 Q 244 72 232 80 Q 228 64 214 52 Z")),
      ...t.move("sway", [146, 50], t.path("M 146 52 Q 128 58 118 46 Q 108 44 98 34 Q 110 26 110 14 Q 122 20 134 12 Q 138 26 148 32 Z")),
      t.ellipse(150, 200, 86, 62), // a peep inside
      t.ellipse(98, 204, 26, 42), t.ellipse(202, 204, 26, 42), t.ellipse(122, 203, 27, 48), t.ellipse(178, 203, 27, 48), t.ellipse(150, 203, 26, 51), // the pumpkin
      t.path("M 142 158 Q 144 144 138 138 L 158 138 Q 156 146 160 158 Z"),
      ...t.move("bob", null, t.circle(136, 194, 10), t.circle(164, 194, 10), t.circle(137, 196, 4.5), t.circle(163, 196, 4.5)), t.path("M 126 216 Q 150 226 174 216 Q 168 238 150 238 Q 132 238 126 216 Z"),
    ] },
    citycrows: { label: "🐦 City crows", group: "stories", story: "tenali-raman/counting-crows", draw: (t) => {
      const crow = (x, y, d) => t.move("bob", null, // d is 1 when it looks right, -1 when it looks left
        t.path(`M ${x - d * 18} ${y - 4} L ${x - d * 42} ${y + 8} L ${x - d * 36} ${y + 18} L ${x - d * 12} ${y + 10} Z`), t.ellipse(x, y, 25, 18),
        t.path(`M ${x + d * 30} ${y - 26} L ${x + d * 48} ${y - 17} L ${x + d * 29} ${y - 12} Z`), t.circle(x + d * 19, y - 19, 15),
        t.path(`M ${x + d * 10} ${y - 4} Q ${x - d * 6} ${y + 20} ${x - d * 30} ${y + 8} Q ${x - d * 18} ${y - 12} ${x + d * 10} ${y - 4} Z`), t.circle(x + d * 22, y - 22, 6));
      return [
        t.sky(), ...t.move("twinkle", null, t.circle(262, 36, 20)), t.ground(270),
        t.path("M 112 152 Q 96 96 150 66 Q 204 96 188 152 Z"), t.path("M 144 68 L 144 44 L 156 44 L 156 68 Z"), ...t.move("wag", [156, 40], t.path("M 156 26 L 192 36 L 156 48 Z")), // dome and flag
        t.rect(20, 164, 260, 108), t.rect(10, 148, 280, 18), // the palace and its roof
        ...[52, 248].map((x) => t.path(`M ${x - 24} 272 L ${x - 24} 218 Q ${x - 24} 190 ${x} 182 Q ${x + 24} 190 ${x + 24} 218 L ${x + 24} 272 Z`)),
        t.path("M 92 272 L 92 214 Q 94 184 150 172 Q 206 184 208 214 L 208 272 Z"), t.rect(86, 248, 128, 24), // the wide window, its sill
        ...crow(56, 130, 1), ...crow(244, 130, -1), ...crow(146, 230, 1), ...crow(76, 52, 1),
      ];
    } },
    brinjalking: { label: "🍆 King Brinjal", group: "stories", story: "tenali-raman/night-it-rained", draw: (t) => { // the rain falls only on him
      const little = (x) => t.move("bob", null, // one of his little ones, with its own green cap
        t.path(`M ${x} 206 Q ${x + 27} 206 ${x + 29} 240 Q ${x + 28} 274 ${x} 275 Q ${x - 28} 274 ${x - 29} 240 Q ${x - 27} 206 ${x} 206 Z`),
        t.path(`M ${x - 3} 202 L ${x - 5} 186 L ${x + 5} 184 L ${x + 4} 202 Z`), t.path(`M ${x - 22} 214 Q ${x} 190 ${x + 22} 214 L ${x + 12} 213 L ${x + 7} 226 L ${x} 214 L ${x - 7} 226 L ${x - 12} 213 Z`),
        t.circle(x - 9, 240, 5), t.circle(x + 9, 240, 5), t.path(`M ${x - 9} 252 Q ${x} 264 ${x + 9} 252 Q ${x} 256 ${x - 9} 252 Z`));
      const drop = (x, y) => t.path(`M ${x} ${y - 13} Q ${x + 9} ${y} ${x} ${y + 6} Q ${x - 9} ${y} ${x} ${y - 13} Z`);
      return [
        t.sky(), t.ground(254), t.circle(258, 44, 24), ...t.move("twinkle", null, t.star(36, 52, 13), t.star(276, 122, 10), t.star(26, 140, 9)),
        ...t.move("rise", null, drop(92, 40), drop(78, 92), drop(212, 92), drop(212, 44)),
        ...little(48), ...little(252),
        t.path("M 150 92 Q 206 90 214 168 Q 220 264 150 272 Q 80 264 86 168 Q 94 90 150 92 Z"), // the king
        t.path("M 198 136 Q 208 160 204 184 Q 192 162 198 136 Z"), // his shine
        t.path("M 98 122 Q 116 82 150 82 Q 184 82 202 122 L 184 116 L 174 142 L 160 116 L 150 146 L 140 116 L 126 142 L 116 116 Z"), // his green cap
        ...t.move("wag", [150, 84], t.path("M 124 82 L 114 42 L 134 58 L 150 32 L 166 58 L 186 42 L 176 82 Z"), t.path("M 122 74 L 178 74 L 176 88 L 124 88 Z"), t.circle(114, 40, 6), t.circle(150, 29, 7), t.circle(186, 40, 6), t.circle(150, 81, 5)), // his crown
        ...t.move("twinkle", null, t.circle(128, 170, 10), t.circle(172, 170, 10)), t.circle(130, 172, 4), t.circle(170, 172, 4),
        t.path("M 150 196 Q 128 184 106 204 Q 128 216 150 204 Z"), t.path("M 150 196 Q 172 184 194 204 Q 172 216 150 204 Z"), t.ellipse(150, 194, 9, 7), // moustache and nose
        t.path("M 128 220 Q 150 246 172 220 Q 150 230 128 220 Z"),
      ];
    } },
    kingscoin: { label: "👑 King's coin", group: "stories", story: "tenali-raman/kings-face", draw: (t) => [
      t.sky(), ...[[34, 34], [266, 34], [34, 266], [266, 266]].flatMap(([x, y]) => [t.circle(x, y, 27), ...t.move("twinkle", null, t.star(x, y, 15))]), // little coins
      t.circle(150, 150, 122), t.circle(150, 150, 104),
      t.path("M 104 118 Q 78 170 92 214 Q 104 226 120 216 L 180 216 Q 196 226 208 214 Q 222 170 196 118 Z"), t.circle(98, 160, 11), t.circle(202, 160, 11), // hair, ears
      t.ellipse(150, 152, 46, 48), t.path("M 105 164 Q 108 222 150 232 Q 192 222 195 164 Q 184 182 150 180 Q 116 182 105 164 Z"), // face, beard
      ...t.move("bob", null, t.path("M 98 118 L 90 68 L 118 90 L 150 54 L 182 90 L 210 68 L 202 118 Q 150 102 98 118 Z"), t.circle(90, 66, 8), t.circle(150, 53, 8), t.circle(210, 66, 8), t.circle(150, 92, 10)), // crown
      t.path("M 112 130 Q 126 116 140 128 L 138 135 Q 126 126 115 137 Z"), t.path("M 188 130 Q 174 116 160 128 L 162 135 Q 174 126 185 137 Z"),
      t.circle(130, 148, 12), t.circle(132, 149, 5), t.path("M 158 150 Q 171 136 185 150 L 183 159 Q 171 148 160 159 Z"), // he winks
      t.ellipse(150, 162, 7, 9), t.path("M 150 174 Q 126 162 104 178 Q 126 192 150 183 Q 174 192 196 178 Q 174 162 150 174 Z"), t.path("M 134 192 Q 150 196 166 192 Q 164 208 150 208 Q 136 208 134 192 Z"),
    ] },

    skypalace: { label: "☁️ Sky palace", group: "stories", story: "tenali-raman/palace-in-the-sky", draw: (t) => [ // the king's dream above, the tower they really built below
      t.sky(), ...t.move("twinkle", null, t.star(34, 40, 14), t.star(268, 112, 13), t.star(28, 156, 11), t.star(222, 28, 11)),
      t.path("M 262 22 Q 232 34 240 62 Q 254 84 280 70 Q 256 66 254 46 Q 254 32 262 22 Z"), // the moon
      t.path("M 0 262 Q 70 224 150 252 Q 226 214 300 246 L 300 300 L 0 300 Z"),
      t.rect(214, 234, 40, 52), t.path("M 208 236 L 208 218 L 218 218 L 218 226 L 229 226 L 229 218 L 239 218 L 239 226 L 250 226 L 250 218 L 260 218 L 260 236 Z"), t.path("M 225 286 L 225 268 Q 234 256 243 268 L 243 286 Z"), t.rect(228, 241, 12, 12),
      ...t.move("bob", null,
        t.rect(78, 96, 22, 74), t.rect(200, 96, 22, 74), t.path("M 74 98 Q 72 76 89 64 Q 106 76 104 98 Z"), t.path("M 196 98 Q 194 76 211 64 Q 228 76 226 98 Z"), // side towers
        t.path("M 114 106 Q 98 66 150 40 Q 202 66 186 106 Z"), t.path("M 145 42 L 150 14 L 155 42 Z"), t.rect(100, 104, 100, 66), // dome and hall
        t.path("M 134 172 L 134 142 Q 136 124 150 116 Q 164 124 166 142 L 166 172 Z"), t.path("M 108 150 L 108 132 Q 117 118 126 132 L 126 150 Z"), t.path("M 174 150 L 174 132 Q 183 118 192 132 L 192 150 Z"),
        t.path("M 62 206 Q 34 206 36 184 Q 40 164 64 168 Q 74 150 98 160 Q 118 146 140 160 Q 162 146 184 160 Q 210 148 226 166 Q 254 162 258 184 Q 258 206 232 206 Z")),
    ] },
    proudcat: { label: "🥛 No milk, thanks!", group: "stories", story: "tenali-raman/cat-and-the-milk", draw: (t) => [
      t.sky(), t.ground(206),
      t.path("M 134 104 L 134 58 Q 160 18 186 58 L 186 104 Z"), t.rect(126, 104, 68, 10), t.circle(160, 66, 13), // a palace window, and the sun
      t.rect(8, 40, 30, 166), t.rect(2, 26, 42, 16), t.rect(262, 40, 30, 166), t.rect(256, 26, 42, 16), // pillars
      ...t.move("bob", null, t.path("M 180 156 Q 222 130 208 58 Q 206 42 218 42 Q 232 42 232 62 Q 238 146 192 180 Z"), // tail, straight up
        t.path("M 209 76 L 232 70 L 233 86 L 211 91 Z"), t.path("M 211 106 L 233 102 L 230 118 L 209 121 Z")),
      t.rect(94, 176, 20, 78), t.rect(158, 176, 20, 78), t.rect(70, 176, 21, 84), t.rect(181, 170, 21, 90), // legs
      t.path("M 66 150 Q 66 126 96 128 L 170 134 Q 202 138 202 168 Q 206 206 180 206 L 92 206 Q 66 202 66 150 Z"), // body
      t.ellipse(101, 254, 14, 7), t.ellipse(165, 254, 14, 7), t.ellipse(77, 261, 17, 9), t.ellipse(188, 261, 17, 9), // paws
      ...[116, 140, 164].map((x) => t.path(`M ${x} 132 L ${x + 13} 133 L ${x + 8} 172 Z`)), // stripes
      ...t.move("bob", null, t.path("M 40 84 L 42 40 L 74 66 Z"), t.path("M 84 64 L 114 42 L 112 86 Z"), t.circle(76, 100, 42), // head and ears
        t.path("M 68 59 L 74 80 L 80 59 Z"), t.path("M 88 60 L 88 78 L 100 66 Z"), t.path("M 62 62 L 60 78 L 51 66 Z"),
        t.path("M 44 94 Q 54 106 66 94 Q 54 98 44 94 Z"), t.path("M 80 94 Q 92 106 104 94 Q 92 98 80 94 Z"), // eyes shut, very proud
        t.ellipse(64, 121, 12, 9), t.ellipse(82, 121, 12, 9), t.path("M 65 105 L 81 105 L 73 115 Z")),
      ...t.move("twinkle", null, t.path("M 232 196 Q 220 182 232 170 Q 242 158 234 146 Q 254 160 244 176 Q 236 186 244 196 Z"), t.path("M 258 196 Q 246 182 258 170 Q 268 158 260 146 Q 280 160 270 176 Q 262 186 270 196 Z")), // steam
      t.path("M 210 214 Q 212 266 250 266 Q 288 266 290 214 Z"), t.rect(232, 264, 36, 12), t.ellipse(250, 214, 42, 13), t.ellipse(250, 214, 32, 8), // the king's bowl of milk
    ] },
    potbabies: { label: "🍼 Pots with babies", group: "stories", story: "tenali-raman/pots-that-had-babies", draw: (t) => {
      // One big pot with a tiny one peeping out: (x, y) is the middle of its rim, k its size.
      const family = (x, y, k) => {
        const X = (n) => +(x + n * k).toFixed(1), Y = (n) => +(y + n * k).toFixed(1), R = (n) => +(n * k).toFixed(1);
        return [
          ...t.move("bob", null, t.path(`M ${X(-15)} ${Y(-40)} Q ${X(-36)} ${Y(-22)} ${X(-24)} ${Y(6)} L ${X(24)} ${Y(6)} Q ${X(36)} ${Y(-22)} ${X(15)} ${Y(-40)} Z`), // the baby
            t.ellipse(x, Y(-42), R(21), R(7)), t.circle(X(-10), Y(-22), R(5)), t.circle(X(10), Y(-22), R(5)), t.ellipse(x, Y(-12), R(6), R(4))),
          t.path(`M ${X(-34)} ${Y(4)} Q ${X(-72)} ${Y(30)} ${X(-58)} ${Y(74)} Q ${X(-46)} ${Y(104)} ${x} ${Y(104)} Q ${X(46)} ${Y(104)} ${X(58)} ${Y(74)} Q ${X(72)} ${Y(30)} ${X(34)} ${Y(4)} Z`),
          t.ellipse(x, Y(4), R(46), R(10)), // rim
          t.circle(X(-20), Y(40), R(8)), t.circle(X(20), Y(40), R(8)), t.circle(X(-41), Y(56), R(8)), t.circle(X(41), Y(56), R(8)), // eyes and cheeks
          t.path(`M ${X(-22)} ${Y(58)} Q ${x} ${Y(68)} ${X(22)} ${Y(58)} Q ${x} ${Y(90)} ${X(-22)} ${Y(58)} Z`), // a proud smile
        ];
      };
      return [
        t.sky(), t.ground(214), t.ellipse(150, 262, 142, 30), t.ellipse(150, 262, 112, 20), // a mat
        ...t.move("twinkle", null, t.star(34, 52, 16), t.star(150, 34, 18), t.star(266, 52, 16)),
        ...family(54, 134, 0.8), ...family(246, 134, 0.8), ...family(150, 162, 0.98),
      ];
    } },
    sandals: { label: "👡 Rama's sandals", group: "stories", story: "ramayana/sandals", draw: (t) => {
      const sandal = (m) => [ // m: 1 for the left one, -1 for the right one; the little knob goes between the toes
        t.path(`M ${130 - 26 * m} 204 Q ${130 - 32 * m} 186 ${130 - 24 * m} 172 Q ${130 - 12 * m} 160 ${130 - 5 * m} 174 Q ${130 - 3 * m} 190 ${130 - 8 * m} 204 Q ${130 - 17 * m} 214 ${130 - 26 * m} 204 Z`),
        t.circle(130 - 14 * m, 178, 5)];
      return [
        t.sky(), t.ground(216), ...t.move("twinkle", null, t.circle(262, 42, 22)),
        t.rect(222, 160, 72, 72), t.rect(246, 188, 24, 44), t.path("M 206 166 Q 236 122 258 108 Q 284 124 300 152 L 300 166 Z"), // his little hut
        ...t.move("sway", [130, 92], t.rect(125, 50, 10, 46), // the royal umbrella
          t.path("M 44 62 Q 58 16 130 12 Q 96 26 92 62 Q 80 52 68 62 Q 56 52 44 62 Z"), t.path("M 216 62 Q 202 16 130 12 Q 164 26 168 62 Q 180 52 192 62 Q 204 52 216 62 Z"),
          t.path("M 92 62 Q 96 26 130 12 Q 164 26 168 62 Q 155 52 142 62 Q 130 52 118 62 Q 105 52 92 62 Z"), t.circle(130, 10, 7)),
        t.rect(30, 252, 200, 28), // the stone step
        t.path("M 80 220 L 80 122 Q 82 94 130 90 Q 178 94 180 122 L 180 220 Z"), t.path("M 94 176 L 94 128 Q 96 108 130 106 Q 164 108 166 128 L 166 176 Z"),
        t.circle(80, 114, 10), t.circle(180, 114, 10), t.circle(130, 90, 10),
        t.path("M 92 158 L 168 158 L 188 216 L 72 216 Z"), // the cushion, from above
        ...sandal(1), ...sandal(-1),
        t.rect(70, 216, 120, 36), t.circle(130, 234, 11), t.circle(98, 234, 9), t.circle(162, 234, 9),
        t.rect(56, 180, 18, 72), t.rect(186, 180, 18, 72), t.circle(65, 176, 13), t.circle(195, 176, 13),
        ...t.move("bob", null, t.path("M 244 262 L 222 250 L 226 266 Z"), t.ellipse(256, 262, 20, 14), t.path("M 282 246 L 296 250 L 282 256 Z"), t.circle(274, 250, 11), t.circle(277, 248, 3)), // a bird that heard the news
      ];
    } },
    riversnake: { label: "🐍 The river snake", group: "stories", story: "little-gods/dance-on-the-snake", draw: (t) => {
      const hood = (x, y, at) => t.path(`M ${at - 11} 196 Q ${(at + x) / 2 - 16} ${y + 66} ${x - 27} ${y + 22} Q ${x - 40} ${y - 26} ${x} ${y - 27} Q ${x + 40} ${y - 26} ${x + 27} ${y + 22} Q ${(at + x) / 2 + 16} ${y + 66} ${at + 11} 196 Z`);
      const head = (x, y) => [t.path(`M ${x} ${y - 19} Q ${x + 24} ${y - 18} ${x + 18} ${y} Q ${x + 13} ${y + 17} ${x} ${y + 18} Q ${x - 13} ${y + 17} ${x - 18} ${y} Q ${x - 24} ${y - 18} ${x} ${y - 19} Z`), t.circle(x - 9, y - 6, 5), t.circle(x + 9, y - 6, 5),
        t.path(`M ${x - 9} ${y + 6} Q ${x} ${y + 11} ${x + 9} ${y + 6} Q ${x + 7} ${y + 13} ${x + 3} ${y + 14} L ${x + 3} ${y + 23} L ${x + 8} ${y + 31} L ${x} ${y + 27} L ${x - 8} ${y + 31} L ${x - 3} ${y + 23} L ${x - 3} ${y + 14} Q ${x - 7} ${y + 13} ${x - 9} ${y + 6} Z`)]; // a smile, and a forked tongue
      const hump = (x) => t.path(`M ${x - 40} 232 Q ${x - 38} 178 ${x} 178 Q ${x + 38} 178 ${x + 40} 232 L ${x + 16} 232 Q ${x + 14} 204 ${x} 204 Q ${x - 14} 204 ${x - 16} 232 Z`);
      const lotus = (x, y) => [t.ellipse(x, y + 7, 25, 7), t.path(`M ${x} ${y + 6} Q ${x - 30} ${y - 2} ${x - 22} ${y - 14} Q ${x - 6} ${y - 10} ${x} ${y + 6} Z`), t.path(`M ${x} ${y + 6} Q ${x + 30} ${y - 2} ${x + 22} ${y - 14} Q ${x + 6} ${y - 10} ${x} ${y + 6} Z`), t.path(`M ${x} ${y + 6} Q ${x - 15} ${y - 10} ${x} ${y - 24} Q ${x + 15} ${y - 10} ${x} ${y + 6} Z`)];
      return [
        t.sky(), t.ground(166), ...t.move("twinkle", null, t.circle(268, 34, 18)),
        t.path("M 0 188 Q 75 180 150 188 Q 225 196 300 188 L 300 300 L 0 300 Z"), // the river, clean again
        hump(48), hump(252),
        ...t.move("sway", [150, 226],
          ...[[46, 124, 128], [254, 124, 172], [90, 76, 138], [210, 76, 162]].flatMap(([x, y, at]) => [hood(x, y, at), ...head(x, y)]),
          t.path("M 158 34 Q 150 14 172 3 Q 188 18 168 38 Z"), t.circle(170, 17, 5.5), // somebody's peacock feather
          hood(150, 60, 150), ...head(150, 60),
          t.path("M 118 240 Q 128 208 112 180 Q 150 160 188 180 Q 172 208 182 240 Z"), // the one body they all share
          t.path("M 130 186 Q 150 176 170 186 L 165 200 Q 150 192 135 200 Z"), t.path("M 134 207 Q 150 199 166 207 L 168 221 Q 150 213 132 221 Z")),
        t.path("M 0 226 Q 25 218 50 226 Q 75 234 100 226 Q 125 218 150 226 Q 175 234 200 226 Q 225 218 250 226 Q 275 234 300 226 L 300 300 L 0 300 Z"),
        ...t.move("bob", null, ...lotus(56, 246), ...lotus(246, 250)),
        ...t.move("bob", null, t.path("M 128 272 L 108 260 L 108 286 Z"), t.ellipse(146, 272, 24, 13), t.circle(158, 268, 3.5)), // the fish are back
        ...t.move("bob", null, t.path("M 196 286 L 210 277 L 210 295 Z"), t.ellipse(186, 286, 15, 8), t.circle(178, 284, 2.5)),
      ];
    } },
    umbrella: { label: "☂️ Three small steps", group: "stories", story: "little-gods/three-small-steps", draw: (t) => {
      const ring = (x, y, r) => `M ${x - r} ${y} A ${r} ${r} 0 0 1 ${x + r} ${y} A ${r} ${r} 0 0 1 ${x - r} ${y} Z`;
      // m: 1 with the big toe on the left, -1 on the right. Sole and toes are one shape, so one tap colours them all.
      const foot = (x, y, m) => t.path(`M ${x - 10 * m} ${y - 2} Q ${x - 11 * m} ${y - 16} ${x} ${y - 16} Q ${x + 12 * m} ${y - 16} ${x + 10 * m} ${y - 2} Q ${x + 8 * m} ${y + 8} ${x + 7 * m} ${y + 14} Q ${x + 3 * m} ${y + 23} ${x - 4 * m} ${y + 18} Q ${x - 9 * m} ${y + 13} ${x - 5 * m} ${y + 7} Q ${x - 3 * m} ${y + 3} ${x - 10 * m} ${y - 2} Z `
        + [[-10, -20, 4.5], [-3, -24, 3.5], [3, -24.5, 3.2], [8, -22, 3], [12, -18, 2.8]].map(([dx, dy, r]) => ring(x + dx * m, y + dy, r)).join(" "));
      const pillar = (x) => [t.rect(x - 14, 20, 28, 180), t.rect(x - 20, 4, 40, 18), t.rect(x - 20, 190, 40, 20)];
      return [
        t.sky(), t.ground(200), ...pillar(22), ...pillar(278),
        ...t.move("twinkle", null, ...[[46, 26], [66, 34], [88, 28], [212, 28], [234, 34], [254, 26]].map(([x, y]) => t.circle(x, y, 9))), // marigolds
        ...t.move("sway", [150, 226],
          t.path("M 146 100 L 154 100 L 154 214 Q 154 230 168 230 L 168 238 Q 146 238 146 214 Z"),
          t.path("M 150 34 Q 62 40 54 116 Q 78 100 102 116 Q 104 62 150 34 Z"), t.path("M 150 34 Q 104 62 102 116 Q 126 100 150 116 Z"),
          t.path("M 150 34 Q 196 62 198 116 Q 174 100 150 116 Z"), t.path("M 150 34 Q 238 40 246 116 Q 222 100 198 116 Q 196 62 150 34 Z"), t.circle(150, 28, 7)),
        t.path("M 50 182 Q 60 172 96 182 Q 116 202 100 222 Q 74 236 48 222 Q 32 202 50 182 Z"), t.rect(56, 164, 36, 16), t.path("M 41 199 Q 74 211 107 199 L 107 209 Q 74 221 41 209 Z"), // the boy's little water pot
        t.path("M 262 168 Q 282 158 284 142 L 293 146 Q 291 180 266 192 Z"), t.path("M 200 222 Q 186 190 206 170 Q 232 158 258 170 Q 278 190 264 222 Q 232 238 200 222 Z"), t.rect(212, 150, 40, 16), // the king's golden one
        t.path("M 232 180 L 243 194 L 232 208 L 221 194 Z"),
        foot(74, 272, -1), foot(150, 272, 1), foot(226, 272, -1), // one, two, three
      ];
    } },
    goldengarden: { label: "✨ Golden garden", group: "stories", story: "ramayana/golden-garden", draw: (t) => {
      const fish = (x, y) => t.move("bob", null, t.path(`M ${x + 14} ${y} Q ${x} ${y - 13} ${x - 14} ${y} Q ${x} ${y + 13} ${x + 14} ${y} Z M ${x - 13} ${y} L ${x - 24} ${y - 9} L ${x - 24} ${y + 9} Z`));
      const lotus = (x, y) => [ // two petals behind, one in front
        t.path(`M ${x} ${y} Q ${x - 26} ${y - 2} ${x - 24} ${y - 18} Q ${x - 8} ${y - 16} ${x} ${y} Z`), t.path(`M ${x} ${y} Q ${x + 26} ${y - 2} ${x + 24} ${y - 18} Q ${x + 8} ${y - 16} ${x} ${y} Z`),
        t.path(`M ${x} ${y} Q ${x - 15} ${y - 14} ${x} ${y - 28} Q ${x + 15} ${y - 14} ${x} ${y} Z`)];
      return [
        t.sky(), // the cave's wall
        t.path("M 0 0 L 300 0 L 300 150 Q 286 60 232 34 Q 150 8 68 34 Q 14 60 0 150 Z"), // its dark mouth, round the light
        t.ground(168),
        t.path("M 62 206 Q 76 160 70 112 L 96 112 Q 92 160 110 206 Q 86 196 62 206 Z"), // the tree
        ...t.move("sway", [84, 130],
          t.path("M 84 122 Q 40 134 34 104 Q 8 88 30 66 Q 34 38 66 44 Q 84 26 104 44 Q 138 40 138 68 Q 158 90 134 106 Q 124 134 84 122 Z"),
          ...[[56, 68], [88, 62], [118, 76], [58, 100], [96, 100]].map(([x, y]) => t.circle(x, y, 11))),
        ...t.move("twinkle", null, ...[[178, 60], [214, 78], [180, 106]].map(([x, y]) => t.star(x, y, 13))),
        t.path("M 20 252 Q 26 214 120 210 Q 220 202 282 224 Q 306 250 276 278 Q 160 300 50 284 Q 18 274 20 252 Z"), // the lake
        ...t.move("bob", null,
          t.path("M 166 206 Q 180 190 212 196 Q 218 176 212 160 Q 208 142 222 136 Q 238 134 238 148 Q 230 150 226 156 Q 238 186 230 206 Q 224 230 190 230 Q 158 232 146 196 Q 154 204 166 206 Z"),
          t.path("M 238 142 L 254 148 L 237 152 Z"), t.path("M 170 210 Q 190 196 210 208 Q 200 224 178 220 Z")),
        ...fish(114, 238), ...fish(150, 264),
        ...lotus(52, 262), ...lotus(238, 270),
      ];
    } },
    moonlake: { label: "🐇 The moon lake", group: "stories", story: "panchatantra/moon-lake", draw: (t) => {
      const piece = (y, w) => t.path(`M ${108 - w} ${y} Q 108 ${y - 22} ${108 + w} ${y} Q 108 ${y + 22} ${108 - w} ${y} Z`); // of the moon, in the water
      return [
        t.sky(), t.ground(150),
        t.circle(108, 56, 40), // the moon, and the rabbit in it
        t.path("M 84 52 Q 84 42 95 41 Q 103 21 112 23 Q 114 34 104 45 Q 118 29 126 35 Q 124 47 107 53 Q 134 54 133 74 Q 130 87 112 87 L 94 87 Q 87 82 96 77 Q 93 68 96 62 Q 84 61 84 52 Z"),
        ...t.move("twinkle", null, t.star(34, 40, 15), t.star(186, 34, 14), t.star(262, 50, 16)),
        ...t.move("sway", [108, 200], piece(168, 24), piece(193, 29), piece(218, 23)),
        t.ellipse(148, 250, 44, 15), t.ellipse(148, 250, 24, 7), // rings where the trunk goes in
        t.path("M 0 246 Q 4 206 34 202 L 60 202 Q 86 210 84 246 Q 40 258 0 246 Z"), // her rock
        ...t.move("bob", null, t.path("M 36 146 Q 22 116 34 110 Q 46 116 45 144 Z"), t.path("M 50 144 Q 50 112 62 110 Q 70 120 59 148 Z"),
          t.circle(26, 194, 9), t.ellipse(44, 184, 19, 21), t.circle(48, 156, 16), t.circle(54, 154, 4)),
        t.path("M 176 262 Q 196 238 300 240 L 300 282 Q 220 290 176 262 Z"), // the bank
        t.path("M 276 140 Q 300 150 297 210 L 285 208 Q 290 176 270 164 Z"), // tail
        t.rect(204, 196, 26, 56), t.rect(254, 196, 26, 56), t.ellipse(234, 170, 54, 46),
        t.path("M 166 104 L 160 78 L 174 90 L 184 72 L 194 90 L 208 80 L 202 106 Z"), // crown
        t.circle(182, 140, 38),
        t.path("M 146 134 Q 128 190 140 250 L 157 250 Q 150 200 170 172 Z"), // trunk
        t.path("M 168 164 Q 160 186 176 194 Q 184 184 182 170 Z"), // tusk
        t.path("M 196 112 Q 240 102 238 146 Q 232 180 206 168 Q 190 142 196 112 Z"), // ear
        t.circle(168, 134, 5),
      ];
    } },
    flyingnet: { label: "🕊️ The net that flew", group: "stories", story: "panchatantra/net-that-flew", draw: (t) => {
      const knot = (i, r) => [150 + (i - 2.5) * (44 - r * 2), 128 + r * 21 + (6 + r * 5) * Math.sin((i * Math.PI) / 5)].map((n) => n.toFixed(1)).join(" ");
      const holes = [0, 1, 2].flatMap((r) => [0, 1, 2, 3, 4].map((i) => t.path(`M ${knot(i, r)} L ${r ? knot(i + 0.5, r + 0.5) : knot(i + 0.5, 0)} L ${knot(i + 1, r)} L ${knot(i + 1, r + 1)} L ${knot(i + 0.5, r + 1.5)} L ${knot(i, r + 1)} Z`)));
      const dove = (x, y) => [
        t.path(`M ${x - 16} ${y - 4} L ${x - 36} ${y - 12} L ${x - 38} ${y + 6} L ${x - 14} ${y + 7} Z`), t.path(`M ${x + 23} ${y - 14} L ${x + 36} ${y - 8} L ${x + 22} ${y - 4} Z`), // tail and beak
        t.ellipse(x, y, 22, 14), t.circle(x + 17, y - 10, 10), t.path(`M ${x + 6} ${y + 1} Q ${x - 24} ${y - 8} ${x - 18} ${y - 44} Q ${x + 6} ${y - 32} ${x + 6} ${y + 1} Z`), t.circle(x + 20, y - 12, 4)];
      return [
        t.sky(), ...t.move("twinkle", null, t.circle(264, 34, 20)), ...t.move("drift", null, t.ellipse(40, 30, 28, 11)), t.ground(274),
        ...t.move("bob", null, ...holes, ...dove(42, 122), ...dove(120, 110), ...dove(192, 110), ...dove(256, 122), ...dove(150, 62), ...dove(82, 66)),
        t.path("M 62 274 Q 44 274 46 252 Q 48 230 70 232 Q 92 236 92 274 Z"), t.circle(48, 224, 9), t.circle(78, 222, 11), t.path("M 86 244 Q 60 252 40 242 Q 48 220 70 222 Q 86 226 86 244 Z"), t.circle(41, 242, 5), t.circle(60, 234, 4), // a mouse friend waits
        ...t.move("wag", [90, 268], t.path("M 88 262 Q 116 274 124 248 L 132 252 Q 124 286 86 274 Z")),
      ];
    } },
    ricefield: { label: "🌾 The rice field", group: "stories", story: "mahabharata/boy-in-the-mud", draw: (t) => { // the wall, the water and the frog who thought Aruni was one
      const sprout = (x, y) => t.move("sway", [x, y], t.path(`M ${x - 5} ${y} Q ${x - 10} ${y - 30} ${x - 30} ${y - 42} Q ${x - 28} ${y - 14} ${x - 5} ${y} Z`), t.path(`M ${x + 5} ${y} Q ${x + 10} ${y - 30} ${x + 30} ${y - 42} Q ${x + 28} ${y - 14} ${x + 5} ${y} Z`), t.path(`M ${x - 7} ${y} Q ${x - 12} ${y - 34} ${x} ${y - 58} Q ${x + 12} ${y - 34} ${x + 7} ${y} Z`));
      const drop = (x, y) => t.path(`M ${x} ${y - 14} Q ${x + 13} ${y + 4} ${x} ${y + 9} Q ${x - 13} ${y + 4} ${x} ${y - 14} Z`);
      return [
        t.sky(), t.path("M 0 128 Q 60 92 128 120 Q 200 84 300 124 L 300 150 L 0 150 Z"), // hills
        ...t.move("drift", null, t.path("M 42 62 Q 30 34 60 32 Q 74 8 100 24 Q 130 14 134 40 Q 156 48 144 66 Z")), ...t.move("drift", null, t.path("M 176 56 Q 168 32 196 30 Q 212 12 234 28 Q 262 24 258 56 Z")),
        ...t.move("bob", null, drop(64, 92), drop(112, 88), drop(200, 82), drop(246, 92)),
        t.path("M 0 146 L 300 146 L 300 226 L 0 226 Z"), // the water in the field
        ...sprout(40, 208), ...sprout(108, 212), ...sprout(176, 208),
        t.path("M 0 222 Q 40 208 84 220 Q 130 208 172 220 Q 216 208 300 222 L 300 262 L 0 262 Z"), t.path("M 0 262 L 300 262 L 300 300 L 0 300 Z"), t.ellipse(48, 282, 20, 9), t.ellipse(112, 284, 14, 8), t.ellipse(188, 281, 22, 9), // the wall of earth, and the path with its stones
        ...t.move("bob", null, t.ellipse(226, 250, 15, 9), t.ellipse(284, 250, 15, 9), t.ellipse(255, 226, 34, 27), t.ellipse(255, 236, 19, 14), t.circle(239, 198, 13), t.circle(271, 198, 13), t.circle(239, 197, 6), t.circle(271, 197, 6), t.path("M 236 214 Q 255 230 274 214 Q 255 221 236 214 Z")),
      ];
    } },
    tailchair: { label: "🐒 Tail chair", group: "stories", story: "ramayana/angadas-foot", draw: (t) => { // nobody gave Angada a chair, so he rolled one out of his tail
      const pillar = (x) => [t.rect(x - 14, 44, 28, 212), t.rect(x - 21, 28, 42, 18), t.rect(x - 21, 244, 42, 18)];
      const lamp = (x) => t.move("sway", [x, 0], t.rect(x - 2, 0, 4, 30), t.path(`M ${x} 20 Q ${x + 18} 44 ${x} 52 Q ${x - 18} 44 ${x} 20 Z`), t.path(`M ${x - 16} 48 L ${x + 16} 48 Q ${x + 14} 68 ${x} 70 Q ${x - 14} 68 ${x - 16} 48 Z`));
      return [
        t.sky(), t.ground(252), ...pillar(30), ...pillar(270), ...lamp(82), ...lamp(218),
        ...t.move("wag", [206, 200], t.path("M 196 204 Q 244 196 236 156 Q 230 136 212 142 Q 200 150 210 162 Q 217 162 215 154 Q 226 154 224 168 Q 222 186 194 188 Z")), // the end of the tail
        ...[270, 248, 226, 204].map((y, i) => t.ellipse(150, y, 68 - i * 4, 19)), // rolled round and round
        t.ellipse(150, 152, 32, 42), t.ellipse(150, 156, 19, 28),
        t.ellipse(122, 186, 24, 13), t.ellipse(178, 186, 24, 13), t.ellipse(108, 204, 11, 16), t.ellipse(192, 204, 11, 16), // knees and feet
        t.path("M 124 124 Q 98 142 112 178 Q 120 184 127 176 Q 120 154 134 142 Z"), t.path("M 176 124 Q 202 142 188 178 Q 180 184 173 176 Q 180 154 166 142 Z"),
        t.circle(116, 90, 13), t.circle(184, 90, 13), t.circle(115, 90, 7), t.circle(185, 90, 7),
        t.circle(150, 88, 32), t.path("M 150 80 Q 136 66 127 82 Q 124 94 130 104 Q 150 124 170 104 Q 176 94 173 82 Q 164 66 150 80 Z"), // head and face
        t.circle(140, 86, 5), t.circle(160, 86, 5), t.ellipse(150, 96, 5, 3), t.path("M 137 102 Q 150 107 163 102 Q 150 118 137 102 Z"),
        ...t.move("twinkle", null, t.path("M 124 66 L 118 34 L 136 48 L 150 24 L 164 48 L 182 34 L 176 66 Q 150 56 124 66 Z"), t.circle(150, 49, 6)),
      ];
    } },
    veena: { label: "🪕 Veena", group: "music", draw: (t) => [
      t.sky(), t.ellipse(150, 268, 142, 26), t.ellipse(150, 266, 112, 16), // a mat
      t.circle(82, 206, 34), t.path("M 50 200 Q 82 214 114 200 L 115 210 Q 82 224 49 210 Z"), // the small gourd
      t.path("M 58 146 Q 20 146 16 178 Q 14 204 34 204 Q 48 200 40 188 Q 30 190 32 178 Q 36 166 58 170 Z"), // the curled head
      t.circle(218, 176, 62), t.circle(218, 176, 50), t.rect(46, 146, 160, 26),
      ...[62, 88, 113, 137, 160].map((x) => t.rect(x, 141, 9, 36)), // frets
      ...t.move("bob", null, t.circle(60, 134, 7), t.circle(80, 134, 7), t.circle(100, 134, 7)), // pegs
      t.rect(46, 154, 194, 10), t.rect(238, 142, 13, 34), // strings and bridge
      ...t.move("twinkle", null, t.circle(204, 204, 9), t.circle(234, 204, 9)),
      ...note(t, 110, 82), ...note(t, 172, 58), ...note(t, 240, 78),
    ] },
    mridangam: { label: "🥁 Mridangam", group: "music", draw: (t) => [
      t.sky(), t.ground(236), t.ellipse(96, 240, 44, 15), t.ellipse(204, 240, 44, 15), // cushions
      t.path("M 58 104 Q 122 66 240 116 L 240 204 Q 122 254 58 216 Z"), // the drum
      ...[0, 1, 2].map((k) => t.path(`M 72 ${118 + k * 32} L 232 ${126 + k * 25} L 232 ${138 + k * 25} L 72 ${134 + k * 32} Z`)), // straps
      ...[104, 142, 180].map((x) => t.rect(x, +(203 - (x - 104) * 0.09).toFixed(1), 20, 15)), // tuning blocks
      t.ellipse(60, 160, 24, 58), t.ellipse(60, 160, 15, 42),
      t.ellipse(240, 160, 20, 46), t.ellipse(240, 160, 14, 34), ...t.move("twinkle", null, t.ellipse(240, 160, 7, 17)), // the black spot
      ...note(t, 90, 54), ...note(t, 158, 40), ...note(t, 226, 62),
    ] },
    piano: { label: "🎹 Piano", group: "music", draw: (t) => [
      t.sky(), t.ground(262), t.rect(44, 240, 18, 34), t.rect(238, 240, 18, 34), // legs
      t.path("M 34 92 L 266 92 L 266 166 L 34 166 Z"), t.rect(26, 80, 248, 14), t.rect(104, 104, 92, 50), // the back, and a song to read
      t.rect(114, 113, 72, 11), t.rect(114, 133, 50, 11), ...t.move("flicker", null, t.path("M 62 112 Q 52 128 62 134 Q 72 128 62 112 Z"), t.path("M 238 112 Q 228 128 238 134 Q 248 128 238 112 Z")), t.rect(57, 134, 10, 24), t.rect(233, 134, 10, 24), // candles
      t.rect(24, 164, 252, 80),
      ...[0, 1, 2, 3, 4, 5, 6, 7].flatMap((k) => (k % 3 === 1 ? t.move("bob", null, t.rect(34 + k * 29, 172, 29, 64)) : [t.rect(34 + k * 29, 172, 29, 64)])),
      ...[1, 2, 4, 5, 6].map((k) => t.rect(34 + k * 29 - 8, 172, 16, 38)),
      ...note(t, 70, 56), ...note(t, 146, 46), ...note(t, 222, 58),
    ] },
  };

  const api = { GROUPS, SCENES };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.ArtScenes = api;
})(typeof window !== "undefined" ? window : undefined);
