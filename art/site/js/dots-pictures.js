// Join the dots: the pictures, and the little bit of maths behind them. Pure, tested by Node.
// One entry per picture, on a 400 x 400 page: `dots` in the order they are joined (the last one joins the first), `fill` for the
// inside, and `more`: what appears when it is finished, as [svg tag, its attributes]. `say` is said then, so the picture stays a surprise until the end.
(function (root) {
  "use strict";
  const round = (n) => Math.round(n * 10) / 10;
  const at = (cx, cy, r, deg) => [round(cx + r * Math.cos((deg * Math.PI) / 180)), round(cy + r * Math.sin((deg * Math.PI) / 180))];
  const dot = (cx, cy, r, fill = "#2b2622") => ["circle", { cx, cy, r, fill }];
  const line = (d, stroke = "#2b2622", width = 6) => ["path", { d, fill: "none", stroke, "stroke-width": width, "stroke-linecap": "round", "stroke-linejoin": "round" }];
  const shape = (d, fill) => ["path", { d, fill }];
  const smile = (x, y, w) => line(`M ${x - w} ${y} Q ${x} ${y + w} ${x + w} ${y}`);

  const star = Array.from({ length: 10 }, (_, i) => at(200, 210, i % 2 ? 78 : 175, -90 + i * 36));
  const fan = Array.from({ length: 15 }, (_, i) => at(200, 235, i % 2 ? 134 : 166, 170 + (i * 200) / 14)); // the peacock's tail, spread out

  const octopus = Array.from({ length: 15 }, (_, i) => at(200, 195, i % 2 ? 92 : 163, (i * 180) / 14)); // eight arms and the seven gaps between them
  const mane = Array.from({ length: 24 }, (_, i) => at(200, 205, i % 2 ? 126 : 162, -90 + i * 15));

  const PICTURES = [
    { id: "star", level: "small", fill: "#ffd43b", say: "⭐ A star! It was hiding in the dots.", dots: star, more: [dot(172, 195, 10), dot(228, 195, 10), smile(200, 225, 26)] },
    { id: "house", level: "small", fill: "#ffa8a8", say: "🏠 A house! Knock, knock. Who lives here?",
      dots: [[90, 350], [90, 195], [45, 195], [120, 125], [200, 50], [280, 125], [355, 195], [310, 195], [310, 350]],
      more: [shape("M 45 195 L 200 50 L 355 195 Z", "#e8590c"), shape("M 170 350 V 260 H 230 V 350 Z", "#5c3d2e"), shape("M 110 225 H 155 V 270 H 110 Z M 245 225 H 290 V 270 H 245 Z", "#74c0fc"), dot(218, 308, 5, "#ffd43b")] },
    { id: "fish", level: "small", fill: "#ffa94d", say: "🐟 A fish! Glub, glub.",
      dots: [[45, 205], [115, 130], [205, 110], [275, 165], [350, 105], [330, 205], [350, 300], [275, 245], [205, 300], [115, 275]],
      more: [line("M 165 125 Q 200 205 165 288", "#e8590c", 12), line("M 225 135 Q 255 205 225 275", "#e8590c", 12), dot(110, 185, 16, "#ffffff"), dot(107, 187, 8), smile(82, 222, 14)] },
    { id: "boat", level: "small", fill: "#74c0fc", say: "⛵ A sailing boat! Where shall we go?",
      dots: [[50, 285], [110, 355], [290, 355], [350, 285], [215, 285], [330, 238], [197, 45]],
      more: [shape("M 50 285 L 110 355 H 290 L 350 285 Z", "#e03131"), line("M 197 48 V 285", "#5c3d2e", 9), line("M 30 375 q 28 -20 56 0 t 56 0 t 56 0 t 56 0 t 56 0 t 56 0", "#1c7ed6", 9)] },
    { id: "rocket", level: "middle", fill: "#dee2e6", say: "🚀 A rocket! 3, 2, 1… whoosh!",
      dots: [[200, 30], [240, 85], [258, 150], [260, 240], [312, 300], [312, 350], [250, 325], [150, 325], [88, 350], [88, 300], [140, 240], [142, 150], [160, 85]],
      more: [shape("M 200 30 L 240 85 L 160 85 Z", "#e03131"), shape("M 260 240 L 312 300 V 350 L 250 325 Z M 140 240 L 88 300 V 350 L 150 325 Z", "#e03131"), dot(200, 155, 32, "#1c7ed6"), dot(200, 155, 22, "#d0ebff"), shape("M 170 340 Q 200 430 230 340 Z", "#fd7e14")] },
    { id: "cat", level: "middle", fill: "#ffc078", say: "🐱 A cat! Miaow. Is it dinner time?",
      dots: [[90, 45], [145, 100], [200, 90], [255, 100], [310, 45], [328, 140], [340, 215], [310, 290], [260, 335], [200, 352], [140, 335], [90, 290], [60, 215], [72, 140]],
      more: [dot(145, 195, 17), dot(255, 195, 17), dot(150, 189, 5, "#ffffff"), dot(260, 189, 5, "#ffffff"), shape("M 184 236 H 216 L 200 256 Z", "#e64980"), line("M 200 256 Q 178 288 158 266 M 200 256 Q 222 288 242 266"), line("M 110 240 L 38 228 M 110 256 L 40 266 M 290 240 L 362 228 M 290 256 L 360 266", "#5c3d2e", 4)] },
    { id: "tree", level: "middle", fill: "#51cf66", say: "🥭 A mango tree! Who will reach the top one?",
      dots: [[165, 365], [175, 280], [110, 292], [55, 245], [50, 180], [92, 135], [110, 75], [170, 38], [235, 38], [292, 75], [308, 135], [350, 180], [345, 245], [290, 292], [225, 280], [235, 365]],
      more: [shape("M 165 365 L 175 270 H 225 L 235 365 Z", "#8d5a2b"), ...[[120, 200], [185, 110], [245, 180], [268, 130], [185, 230], [300, 235]].map(([cx, cy]) => ["ellipse", { cx, cy, rx: 15, ry: 20, fill: "#ffa94d" }])] },
    { id: "butterfly", level: "middle", fill: "#b197fc", say: "🦋 A butterfly! Shh… it might land on your nose.",
      dots: [[200, 145], [235, 80], [300, 45], [355, 75], [355, 145], [290, 200], [335, 245], [325, 315], [260, 335], [200, 265], [140, 335], [75, 315], [65, 245], [110, 200], [45, 145], [45, 75], [100, 45], [165, 80]],
      more: [dot(300, 110, 24, "#ffd43b"), dot(100, 110, 24, "#ffd43b"), dot(280, 272, 18, "#ff8787"), dot(120, 272, 18, "#ff8787"), line("M 200 130 Q 185 80 165 55 M 200 130 Q 215 80 235 55", "#2b2622", 5), ["ellipse", { cx: 200, cy: 205, rx: 15, ry: 80, fill: "#2b2622" }]] },
    { id: "van", level: "middle", fill: "#2f9e44", say: "🚐 A little van! Beep beep! Who is coming along?",
      dots: [[45, 300], [48, 235], [85, 205], [120, 115], [155, 72], [235, 62], [310, 72], [345, 110], [352, 200], [358, 300], [285, 300], [120, 300]],
      more: [shape("M 120 115 L 155 72 L 235 62 L 310 72 L 345 110 L 346 128 H 115 Z", "#fcc419"), shape("M 135 140 H 200 V 215 H 105 Z M 218 140 H 330 V 215 H 218 Z", "#d0ebff"), dot(120, 303, 30), dot(120, 303, 13, "#ced4da"), dot(285, 303, 30), dot(285, 303, 13, "#ced4da"), dot(60, 250, 10, "#fff3bf")] },
    { id: "elephant", level: "big", fill: "#adb5bd", say: "🐘 An elephant! That long bit was the trunk.",
      dots: [[45, 325], [40, 270], [42, 205], [50, 140], [90, 95], [140, 80], [185, 105], [245, 92], [305, 108], [348, 150], [356, 205], [362, 268], [350, 300], [350, 360], [295, 360], [288, 295], [240, 288], [195, 295], [192, 360], [137, 360], [130, 285], [105, 240], [80, 325]],
      more: [shape("M 150 110 Q 215 120 205 185 Q 190 240 150 215 Q 130 165 150 110 Z", "#868e96"), dot(98, 155, 9), line("M 92 222 Q 78 240 100 262", "#ffffff", 11), line("M 142 356 h 8 M 162 356 h 8 M 302 356 h 8 M 324 356 h 8", "#f1f3f5", 8)] },
    { id: "dinosaur", level: "big", fill: "#69db7c", say: "🦕 A dinosaur! It only ate leaves. Phew.",
      dots: [[35, 95], [60, 60], [105, 55], [135, 85], [142, 140], [165, 185], [215, 168], [270, 175], [315, 210], [350, 262], [374, 326], [305, 290], [308, 360], [262, 360], [230, 308], [198, 360], [152, 360], [146, 295], [115, 245], [98, 185], [90, 125]],
      more: [dot(88, 82, 8), smile(56, 98, 10), ...[[195, 215, 16], [245, 210, 20], [290, 240, 15], [215, 260, 14], [265, 265, 12]].map(([cx, cy, r]) => dot(cx, cy, r, "#2b8a3e"))] },
    { id: "peacock", level: "big", fill: "#38d9a9", say: "🦚 A peacock! It opens its tail when the rain is near.",
      dots: [...fan, [275, 300], [240, 335], [225, 370], [175, 370], [160, 335], [125, 300]],
      more: [...fan.filter((_, i) => i % 2 === 0).flatMap(([x, y]) => [[200 + (x - 200) * 0.74, 235 + (y - 235) * 0.74]]).flatMap(([x, y]) => [dot(round(x), round(y), 17, "#ffd43b"), dot(round(x), round(y), 9, "#1864ab")]),
        shape("M 200 135 Q 232 135 228 172 Q 218 225 240 270 Q 252 330 200 350 Q 148 330 160 270 Q 182 225 172 172 Q 168 135 200 135 Z", "#1c7ed6"), dot(188, 168, 6, "#ffffff"), dot(212, 168, 6, "#ffffff"), shape("M 191 182 H 209 L 200 200 Z", "#ffa94d"), line("M 200 135 V 112 M 192 137 L 180 116 M 208 137 L 220 116", "#1864ab", 5)] },
    { id: "umbrella", level: "small", fill: "#f783ac", say: "☂️ An umbrella! Splash, splash. Here comes the rain.",
      dots: [[30, 215], [75, 115], [200, 55], [325, 115], [370, 215], [285, 185], [200, 215], [115, 185]],
      more: [line("M 200 60 Q 120 100 115 185 M 200 60 Q 280 100 285 185", "#c2255c", 5), line("M 200 215 V 335 Q 200 365 170 365 Q 145 365 145 338", "#5c3d2e", 11), line("M 200 55 V 32", "#5c3d2e", 8), ...[[55, 285], [95, 340], [285, 270], [335, 325]].map(([x, y]) => line(`M ${x} ${y} l -7 20`, "#339af0", 7))] },
    { id: "icecream", level: "small", fill: "#faa2c1", say: "🍦 An ice cream! Quick, it's dripping.",
      dots: [[200, 360], [115, 215], [92, 150], [130, 82], [200, 52], [270, 82], [308, 150], [285, 215]],
      more: [shape("M 115 215 L 200 360 L 285 215 Z", "#f0a860"), line("M 156 278 L 222 215 M 180 318 L 260 246 M 244 278 L 178 215 M 220 318 L 140 246", "#c77d33", 5), shape("M 104 200 H 296 Q 300 232 276 230 Q 262 228 256 246 Q 244 262 234 240 Q 226 222 206 230 Q 188 238 176 230 Q 160 222 152 240 Q 140 254 130 234 Q 100 236 104 200 Z", "#faa2c1"),
        ...[[140, 120, "#ffd43b"], [185, 95, "#74c0fc"], [240, 105, "#69db7c"], [265, 155, "#ffd43b"], [215, 150, "#b197fc"], [160, 165, "#69db7c"]].map(([x, y, c]) => line(`M ${x} ${y} l 11 9`, c, 8)), line("M 200 36 Q 206 14 228 12", "#2b8a3e", 5), dot(200, 44, 19, "#e03131")] },
    { id: "rabbit", level: "middle", fill: "#e9ecef", say: "🐰 A rabbit! With ears like that, it hears everything.",
      dots: [[125, 175], [100, 105], [105, 38], [146, 26], [164, 90], [200, 158], [236, 90], [254, 26], [295, 38], [300, 105], [275, 175], [318, 235], [308, 305], [258, 352], [200, 368], [142, 352], [92, 305], [82, 235]],
      more: [shape("M 138 160 Q 110 100 122 52 Q 150 60 162 155 Z M 262 160 Q 290 100 278 52 Q 250 60 238 155 Z", "#fcc2d7"), dot(150, 235, 13), dot(250, 235, 13), dot(154, 230, 4, "#ffffff"), dot(254, 230, 4, "#ffffff"), dot(122, 282, 17, "#fcc2d7"), dot(278, 282, 17, "#fcc2d7"),
        shape("M 190 298 H 210 V 322 H 190 Z", "#ffffff"), line("M 200 298 V 320", "#868e96", 3), shape("M 184 262 H 216 L 200 282 Z", "#e64980"), line("M 200 282 Q 182 308 162 292 M 200 282 Q 218 308 238 292", "#2b2622", 5), line("M 112 262 L 40 250 M 112 276 L 42 290 M 288 262 L 360 250 M 288 276 L 358 290", "#868e96", 4)] },
    { id: "sandcastle", level: "middle", fill: "#ffe066", say: "🏖️ A sandcastle! Quick, before the wave comes.",
      dots: [[40, 350], [40, 185], [80, 100], [120, 185], [139, 245], [158, 135], [200, 60], [242, 135], [261, 245], [280, 185], [320, 100], [360, 185], [360, 350]],
      more: [shape("M 40 185 L 80 100 L 120 185 Z M 158 135 L 200 60 L 242 135 Z M 280 185 L 320 100 L 360 185 Z", "#f59f00"), shape("M 165 350 V 305 Q 200 255 235 305 V 350 Z", "#5c3d2e"), dot(80, 230, 13, "#5c3d2e"), dot(320, 230, 13, "#5c3d2e"), dot(200, 180, 13, "#5c3d2e"), line("M 200 60 V 22", "#5c3d2e", 5), shape("M 202 20 L 240 33 L 202 46 Z", "#e03131"), line("M 25 378 q 29 -20 58 0 t 58 0 t 58 0 t 58 0 t 58 0 t 58 0", "#339af0", 9)] },
    { id: "train", level: "big", fill: "#4dabf7", say: "🚂 A steam train! Choo choo! Tickets, please.",
      dots: [[60, 315], [60, 235], [60, 155], [36, 130], [54, 85], [165, 85], [187, 130], [165, 190], [232, 190], [235, 148], [218, 105], [292, 105], [275, 148], [278, 190], [325, 190], [355, 230], [350, 275], [370, 318], [290, 318], [205, 315], [130, 315]],
      more: [shape("M 36 130 L 54 85 H 165 L 187 130 Z", "#e03131"), shape("M 85 150 H 145 V 210 H 85 Z", "#d0ebff"), shape("M 235 148 L 218 105 H 292 L 275 148 Z", "#e03131"), line("M 225 200 V 300 M 300 200 V 300", "#1864ab", 6),
        ...[[105, 318, 34], [205, 325, 27], [290, 325, 27]].flatMap(([x, y, r]) => [dot(x, y, r), dot(x, y, r * 0.45, "#ffd43b")]), dot(262, 72, 15, "#ced4da"), dot(290, 48, 19, "#dee2e6"), dot(328, 30, 23, "#e9ecef")] },
    { id: "turtle", level: "big", fill: "#8ce99a", say: "🐢 A turtle! No hurry. It takes its house along.",
      dots: [[30, 300], [62, 255], [75, 200], [110, 152], [160, 120], [215, 116], [262, 140], [300, 208], [324, 165], [338, 125], [366, 146], [364, 190], [342, 222], [334, 265], [300, 292], [308, 340], [258, 340], [246, 298], [150, 298], [138, 340], [88, 340], [88, 294]],
      more: [shape("M 62 262 L 75 200 L 110 152 L 160 120 L 215 116 L 262 140 L 300 208 L 296 262 Z", "#b08968"), shape("M 150 160 H 210 L 232 205 L 208 245 H 152 L 128 205 Z", "#7f5539"), line("M 150 160 L 132 138 M 210 160 L 232 126 M 232 205 L 298 205 M 128 205 L 74 205 M 152 245 L 142 262 M 208 245 L 218 262", "#7f5539", 6), dot(343, 153, 7), smile(353, 180, 9)] },
    { id: "mushroom", level: "small", fill: "#fff3bf", say: "🍄 A mushroom! This one is only for looking at.",
      dots: [[40, 220], [75, 128], [145, 72], [255, 72], [325, 128], [360, 220], [242, 228], [252, 345], [148, 345], [158, 228]],
      more: [shape("M 40 220 L 75 128 L 145 72 H 255 L 325 128 L 360 220 L 242 228 H 158 Z", "#e03131"), dot(130, 150, 20, "#ffffff"), dot(205, 115, 17, "#ffffff"), dot(272, 160, 24, "#ffffff"), dot(195, 185, 14, "#ffffff"), dot(82, 196, 11, "#ffffff"),
        dot(182, 268, 7), dot(218, 268, 7), smile(200, 290, 14), line("M 60 358 l 8 -26 l 8 26 M 320 358 l 8 -26 l 8 26 M 285 358 l 7 -20 l 7 20", "#2b8a3e", 6)] },
    { id: "whale", level: "middle", fill: "#4dabf7", say: "🐳 A whale! That big splash was only its breath.",
      dots: [[40, 245], [52, 185], [95, 140], [155, 122], [215, 138], [262, 180], [300, 205], [318, 160], [278, 108], [338, 116], [386, 84], [362, 165], [358, 230], [325, 285], [270, 322], [195, 335], [115, 325], [62, 292]],
      more: [shape("M 43 262 Q 120 292 205 276 Q 290 262 345 252 L 325 285 L 270 322 L 195 335 L 115 325 L 62 292 Z", "#e7f5ff"), line("M 95 312 Q 150 322 205 316 M 130 296 Q 180 303 240 295", "#a5d8ff", 5), dot(105, 212, 11), dot(102, 208, 4, "#ffffff"), line("M 43 262 Q 90 282 128 279", "#1864ab", 6),
        shape("M 185 262 Q 215 330 262 318 Q 262 280 225 252 Z", "#1c7ed6"), line("M 130 108 V 72 M 130 72 Q 108 38 82 62 M 130 72 Q 152 38 178 62", "#74c0fc", 9)] },
    { id: "giraffe", level: "big", fill: "#ffd43b", say: "🦒 A giraffe! Could you reach the top shelf for me, please?",
      dots: [[52, 116], [58, 78], [105, 61], [132, 38], [160, 68], [172, 114], [190, 155], [225, 192], [285, 198], [335, 222], [345, 300], [345, 372], [305, 372], [292, 285], [230, 285], [225, 372], [185, 372], [172, 285], [150, 225], [132, 170], [115, 126]],
      more: [...["M 140 98 L 161 93 L 166 114 L 144 119 Z", "M 147 132 L 174 126 L 182 150 L 156 160 Z", "M 162 176 L 190 166 L 212 192 L 176 206 Z", "M 180 224 L 220 208 L 232 244 L 190 262 Z", "M 242 208 H 282 L 278 238 L 246 242 Z", "M 296 210 L 328 226 L 332 256 L 298 250 Z", "M 250 252 L 286 250 L 284 278 L 244 278 Z", "M 304 266 L 334 272 L 335 304 L 310 298 Z", "M 192 288 L 216 284 L 214 314 L 194 312 Z"].map((d) => shape(d, "#b5651d")),
        shape("M 185 356 H 226 L 225 374 H 185 Z M 305 356 H 345 V 374 H 305 Z", "#5c3d2e"), dot(132, 38, 9, "#5c3d2e"), shape("M 158 70 Q 188 50 202 68 Q 186 88 162 84 Z", "#f0a860"), dot(106, 86, 8), dot(64, 94, 4), line("M 60 113 Q 78 116 92 108", "#5c3d2e", 5), line("M 337 228 Q 366 250 364 290", "#b5651d", 7), dot(364, 298, 10, "#5c3d2e")] },
    { id: "kite", level: "small", fill: "#ff8787", say: "🪁 A kite! Hold tight, here comes the wind.",
      dots: [[200, 30], [258, 90], [315, 150], [258, 215], [200, 280], [142, 215], [85, 150], [142, 90]],
      more: [shape("M 200 30 L 315 150 H 200 Z M 200 280 L 85 150 H 200 Z", "#ffd43b"), line("M 200 32 V 278 M 87 150 H 313", "#5c3d2e", 5), line("M 200 280 Q 250 310 205 335 Q 160 358 200 388", "#5c3d2e", 5), shape("M 224 308 L 204 294 L 202 318 Z M 224 308 L 246 296 L 244 322 Z M 184 352 L 162 340 L 164 366 Z M 184 352 L 204 342 L 204 366 Z", "#1c7ed6")] },
    { id: "heart", level: "small", fill: "#ff6b6b", say: "❤️ A heart! Who will you give it to?",
      dots: [[200, 350], [110, 270], [50, 185], [65, 100], [135, 65], [200, 120], [265, 65], [335, 100], [350, 185], [290, 270]],
      more: [dot(150, 175, 12), dot(250, 175, 12), dot(154, 170, 4, "#ffffff"), dot(254, 170, 4, "#ffffff"), smile(200, 210, 34), dot(112, 205, 16, "#ffc9c9"), dot(288, 205, 16, "#ffc9c9")] },
    { id: "mango", level: "small", fill: "#ffc078", say: "🥭 A mango! The juice always runs down to your elbow.",
      dots: [[215, 85], [285, 95], [340, 155], [338, 240], [280, 315], [190, 348], [100, 315], [58, 235], [85, 155], [150, 105]],
      more: [shape("M 285 95 L 340 155 L 338 240 L 280 315 Q 310 200 285 95 Z", "#ff8787"), line("M 215 85 Q 212 60 222 38", "#5c3d2e", 9), shape("M 220 58 Q 270 5 335 38 Q 290 82 220 58 Z", "#2f9e44"), line("M 228 56 Q 275 35 318 38", "#1b6e2f", 4), line("M 100 230 Q 102 185 132 158", "#fff3bf", 12)] },
    { id: "chai", level: "small", fill: "#63e6be", say: "☕ A cup of hot chai! Blow on it first. Phoo, phoo.",
      dots: [[70, 150], [310, 150], [300, 230], [275, 300], [230, 345], [150, 345], [105, 300], [80, 230]],
      more: [line("M 308 180 Q 378 170 368 225 Q 358 275 290 268", "#0ca678", 15), ["ellipse", { cx: 190, cy: 152, rx: 118, ry: 22, fill: "#c77d33" }], line("M 130 110 q -18 -24 0 -46 t 0 -42 M 190 110 q -18 -24 0 -46 t 0 -42 M 250 110 q -18 -24 0 -46 t 0 -42", "#adb5bd", 7), dot(158, 242, 10), dot(222, 242, 10), smile(190, 268, 22), line("M 90 372 H 290", "#0ca678", 12)] },
    { id: "snail", level: "middle", fill: "#ffe8a3", say: "🐌 A snail! It's in a hurry. This IS its hurry.",
      dots: [[35, 335], [32, 275], [70, 240], [112, 262], [140, 225], [150, 160], [195, 115], [255, 105], [315, 135], [342, 195], [330, 262], [364, 342], [290, 350], [205, 350], [120, 350]],
      more: [dot(243, 205, 98, "#e8590c"), line("M 243 205 q 16 -22 -10 -26 q -36 2 -32 36 q 8 42 52 36 q 50 -12 42 -64 q -18 -56 -76 -46", "#ffd8a8", 11), line("M 55 245 Q 50 215 36 198 M 80 242 Q 84 212 98 196", "#c77d33", 7), dot(35, 192, 11), dot(100, 190, 11), smile(62, 288, 13)] },
    { id: "duck", level: "middle", fill: "#ffe066", say: "🦆 A duck! Quack! Did you bring peas?",
      dots: [[38, 150], [72, 118], [98, 72], [150, 48], [202, 72], [220, 130], [205, 188], [255, 208], [315, 200], [372, 165], [364, 245], [322, 310], [250, 345], [165, 345], [95, 312], [68, 252], [98, 202], [72, 170]],
      more: [shape("M 38 150 L 72 118 Q 92 146 72 170 Z", "#fd7e14"), dot(138, 112, 12), dot(142, 107, 4, "#ffffff"), shape("M 165 245 Q 240 215 318 245 Q 290 320 215 308 Q 172 298 165 245 Z", "#fab005"), line("M 20 365 q 30 -20 60 0 t 60 0 t 60 0 t 60 0 t 60 0 t 60 0", "#339af0", 9)] },
    { id: "owl", level: "middle", fill: "#b08968", say: "🦉 An owl! Too-whoo! It's wide awake when you're asleep.",
      dots: [[105, 40], [160, 75], [240, 75], [295, 40], [320, 120], [338, 200], [320, 285], [265, 342], [200, 356], [135, 342], [80, 285], [62, 200], [80, 120]],
      more: [["ellipse", { cx: 200, cy: 275, rx: 68, ry: 70, fill: "#f1dcc0" }], line("M 168 250 q 10 12 20 0 M 212 250 q 10 12 20 0 M 190 280 q 10 12 20 0 M 160 306 q 10 12 20 0 M 220 306 q 10 12 20 0", "#7f5539", 5), shape("M 66 190 Q 130 220 108 318 L 80 285 Z M 334 190 Q 270 220 292 318 L 320 285 Z", "#7f5539"), dot(152, 150, 43, "#ffffff"), dot(248, 150, 43, "#ffffff"), dot(156, 152, 21), dot(244, 152, 21), dot(163, 144, 6, "#ffffff"), dot(251, 144, 6, "#ffffff"), shape("M 184 172 H 216 L 200 206 Z", "#fd7e14"), line("M 165 356 v 16 M 180 358 v 16 M 220 358 v 16 M 235 356 v 16", "#fd7e14", 8)] },
    { id: "robot", level: "middle", fill: "#a5d8ff", say: "🤖 A robot! Beep. Boop. Will you be my friend?",
      dots: [[135, 50], [265, 50], [265, 140], [338, 160], [360, 260], [315, 270], [290, 205], [290, 322], [285, 368], [230, 368], [200, 312], [170, 368], [115, 368], [110, 322], [110, 205], [85, 270], [40, 260], [62, 160], [135, 140]],
      more: [line("M 200 50 V 26", "#495057", 6), dot(200, 22, 10, "#e03131"), shape("M 150 68 H 250 V 128 H 150 Z", "#1864ab"), dot(177, 92, 11, "#ffffff"), dot(223, 92, 11, "#ffffff"), line("M 180 114 H 220", "#ffffff", 5), shape("M 145 175 H 255 V 255 H 145 Z", "#e7f5ff"), dot(170, 200, 10, "#e03131"), dot(200, 200, 10, "#ffd43b"), dot(230, 200, 10, "#2f9e44"), line("M 165 232 H 235", "#1c7ed6", 7), line("M 122 356 H 166 M 234 356 H 278", "#1864ab", 10)] },
    { id: "camel", level: "big", fill: "#e9b872", say: "🐪 A camel! The hump is its lunch box, full of fat.",
      dots: [[38, 122], [62, 80], [106, 82], [126, 130], [142, 182], [180, 160], [205, 108], [248, 92], [284, 125], [302, 175], [345, 198], [364, 255], [345, 300], [342, 370], [300, 370], [290, 290], [245, 268], [205, 290], [200, 370], [158, 370], [150, 282], [108, 242], [88, 190], [74, 142]],
      more: [shape("M 176 168 L 205 108 L 248 92 L 284 125 L 306 180 Q 240 225 176 168 Z", "#e03131"), line("M 186 172 Q 242 210 298 180", "#ffd43b", 8), dot(210, 145, 8, "#ffd43b"), dot(245, 130, 8, "#ffd43b"), dot(276, 152, 8, "#ffd43b"), dot(76, 103, 7), line("M 46 126 Q 60 134 74 124", "#5c3d2e", 5), shape("M 98 84 L 116 60 L 122 92 Z", "#c98f45"), line("M 352 215 Q 384 245 376 290", "#c98f45", 7), shape("M 158 356 H 200 V 372 H 158 Z M 301 356 H 343 V 372 H 300 Z", "#7f5539")] },
    { id: "crocodile", level: "big", fill: "#69db7c", say: "🐊 A crocodile! That's not a smile. Wave from far away!",
      dots: [[38, 180], [76, 158], [112, 130], [155, 158], [205, 145], [255, 155], [305, 172], [344, 212], [366, 306], [318, 246], [300, 318], [256, 318], [250, 272], [205, 280], [172, 322], [128, 322], [120, 276], [72, 284], [38, 262], [112, 218]],
      more: [shape("M 44 183 L 56 206 L 62 192 L 76 214 L 82 202 Z M 44 259 L 56 234 L 62 248 L 76 226 L 82 236 Z", "#ffffff"), dot(114, 156, 13, "#ffffff"), dot(111, 157, 7), dot(54, 176, 4), shape("M 165 158 l 14 -24 l 14 20 Z M 208 148 l 14 -24 l 14 22 Z M 252 156 l 14 -22 l 14 26 Z M 298 172 l 16 -18 l 10 28 Z", "#2b8a3e"), dot(180, 200, 9, "#2b8a3e"), dot(222, 190, 9, "#2b8a3e"), dot(262, 204, 9, "#2b8a3e"), dot(300, 215, 9, "#2b8a3e"), dot(205, 235, 9, "#2b8a3e"), dot(250, 240, 9, "#2b8a3e")] },
    { id: "octopus", level: "big", fill: "#e599f7", say: "🐙 An octopus! Count its arms. That's a lot of sleeves.",
      dots: [...octopus, [108, 160], [92, 108], [122, 60], [172, 36], [228, 36], [278, 60], [308, 108], [292, 160]],
      more: [...octopus.filter((_, i) => i % 2 === 0).flatMap(([x, y]) => [0.82, 0.62].map((k) => dot(round(200 + (x - 200) * k), round(195 + (y - 195) * k), k > 0.7 ? 6 : 8, "#9c36b5"))), dot(160, 110, 24, "#ffffff"), dot(240, 110, 24, "#ffffff"), dot(165, 113, 12), dot(235, 113, 12), smile(200, 155, 26), dot(125, 148, 12, "#fcc2d7"), dot(275, 148, 12, "#fcc2d7")] },
    { id: "lion", level: "big", fill: "#e8590c", say: "🦁 A lion! Roar! …Sorry, that was only a yawn.",
      dots: mane,
      more: [dot(128, 118, 24, "#ffc078"), dot(272, 118, 24, "#ffc078"), dot(200, 208, 104, "#ffd43b"), dot(160, 185, 13), dot(240, 185, 13), dot(164, 180, 4, "#ffffff"), dot(244, 180, 4, "#ffffff"), shape("M 180 215 H 220 L 200 240 Z", "#5c3d2e"), line("M 200 240 V 252 M 200 252 Q 180 276 158 258 M 200 252 Q 220 276 242 258"), line("M 140 228 L 108 222 M 140 242 L 110 248 M 260 228 L 292 222 M 260 242 L 290 248", "#b5651d", 4)] },
  ];
  const LEVELS = [["small", "🌱 10"], ["middle", "🌿 20"], ["big", "🌳 25"]];
  const STEPS = [1, 2, 5, 10];

  // Where the number sits: beside its dot, on the outside of the picture, so the lines don't cross it.
  function labelAt(dots, i, away = 21) {
    const n = dots.length;
    const [x, y] = dots[i];
    const unit = ([px, py]) => { const d = Math.hypot(px - x, py - y) || 1; return [(px - x) / d, (py - y) / d]; };
    const [a, b] = [unit(dots[(i + n - 1) % n]), unit(dots[(i + 1) % n])];
    let [ux, uy] = [-(a[0] + b[0]), -(a[1] + b[1])]; // away from both neighbours
    if (Math.hypot(ux, uy) < 0.35) [ux, uy] = [b[1], -b[0]]; // on a straight piece: to one side
    const size = Math.hypot(ux, uy);
    [ux, uy] = [ux / size, uy / size];
    if (inside(dots, [x + ux * 6, y + uy * 6])) [ux, uy] = [-ux, -uy];
    const keep = (v) => Math.min(386, Math.max(14, v));
    return [round(keep(x + ux * away)), round(keep(y + uy * away))];
  }
  function inside(dots, [x, y]) {
    let yes = false;
    dots.forEach(([x1, y1], i) => {
      const [x2, y2] = dots[(i + 1) % dots.length];
      if (y1 > y !== y2 > y && x < ((x2 - x1) * (y - y1)) / (y2 - y1) + x1) yes = !yes;
    });
    return yes;
  }
  // A child's own dots can lie anywhere, so each number looks for a free place: the usual one first, then all around its dot.
  function labelsFor(dots) {
    const placed = [];
    dots.forEach(([x, y], i) => {
      const around = Array.from({ length: 8 }, (_, k) => at(x, y, 21, -90 + k * 45)).filter(([a, b]) => a >= 14 && a <= 386 && b >= 14 && b <= 386);
      const places = dots.length > 2 ? [labelAt(dots, i), ...around] : around;
      const room = ([a, b]) => Math.min(...dots.map(([c, d], k) => (k === i ? Infinity : Math.hypot(a - c, b - d) - OWN.offDot)), ...placed.map(([c, d]) => Math.hypot(a - c, b - d) - OWN.offNumber));
      placed.push(places.find((p) => room(p) >= 0) || places.reduce((best, p) => (room(p) > room(best) ? p : best)));
    });
    return placed;
  }

  // Your own picture: dots at least `apart`, so a finger can tell them from each other.
  const OWN = { least: 5, most: 25, apart: 40, edge: 20, offDot: 19, offNumber: 24 };
  /** Adds a dot in place. Says why not: "full", or the index of the dot it would be too close to; null when it went in. */
  function addDot(dots, x, y) {
    if (dots.length >= OWN.most) return "full";
    const [a, b] = [x, y].map((v) => Math.round(Math.min(400 - OWN.edge, Math.max(OWN.edge, v))));
    const near = dotNear(dots, a, b, OWN.apart - 0.01);
    if (near >= 0) return near;
    dots.push([a, b]);
    return null;
  }

  // The nearest dot a finger could mean, or -1.
  function dotNear(dots, x, y, reach) {
    let best = -1;
    let how = reach;
    dots.forEach(([a, b], i) => { const d = Math.hypot(a - x, b - y); if (d <= how) [best, how] = [i, d]; });
    return best;
  }

  const api = { PICTURES, LEVELS, STEPS, OWN, labelAt, labelsFor, addDot, dotNear };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.DotsPictures = api;
})(typeof window !== "undefined" ? window : undefined);
