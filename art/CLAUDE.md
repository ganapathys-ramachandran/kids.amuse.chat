# kids.amuse.chat/art: the Art studio

Added 2026-12-06 (user picked it from a list of ideas, then said "Go"). Served at https://kids.amuse.chat/art/.
Read the root `CLAUDE.md` first. Copy style: warm, simple, kid-friendly.

## Pages
| Page | What | Code |
|---|---|---|
| `site/index.html` | Four cards (Draw pad, Flip book, Colouring pages, Join the dots) and a link to the Rangoli maker in Games | |
| `site/draw/` | Canvas draw pad: 9 colours, 🌈 rainbow + eraser, 3 brush sizes, 🎨 Fill, ✏️ plain / 🪞 mirror / ✳️ kaleidoscope (8 ways), 10 stickers, ✨ Magic pattern, ↩️ Undo (15 steps), 🧹 Clear, 💾 Save (PNG) | `js/draw.js` |
| `site/colour/` | SVG colouring: a new mandala each time (rings of petals, tiles or diamonds) and 64 more pictures in 8 groups; tap or Enter to fill; (2026-12-13) 🌈 rainbow swatch, dots/stripes/stars paints, ↩️ Undo, and a finished picture comes alive (🎬 Play again; off with reduced motion); 💾 Save (SVG, still) | `js/colour.js` |
| `site/dots/` | Join the dots (2026-12-28): 33 hidden pictures in three sizes (up to 10, 20, 25 dots), counted in ones, twos, fives or tens; tap or slide; 🖨️ Print | `js/dots.js`, `js/dots-pictures.js` |
| `site/flip/` | Flip book (2026-12-30): eight pages, the one before shows faintly; 🎬 Play, 📋 Copy page before, 10 stickers, 👀 Show me, 🎲 Idea, 🐢 Slowly, ↩️ Undo, 💾 Save (one PNG of all the pages, to print and staple) | `js/flip.js`, `js/flip-logic.js` |

- `js/art-logic.js`: pure, Node-tested: `mirrorPoints`, colours/sizes/stickers, `PATTERNS`, `mandala(rand)` and the
  scenes as shape data. A shape's `move` (from `MOVES`) + optional `at` pivot pick its `.mv-*` animation in `styles.css`.
- `js/scenes.js` (user, 2026-12-27: "add more options for art as it is same fish rocket elephant kite peacock"): every picture, one entry each
  (`label`, `group`, `draw(t, any)`), the only file to touch to add one. The `new` group (monster, robot, butterfly) differs every time;
  the others never change (tested). Only the colour page loads it. After changing a drawing, look at it.
- **Front page** (2026-12-30): small cards, two in a row on a phone, as in Games and Fun (tested in `tests/test_narrow.py`); a small phone showed one of the six. Keep each description to about 70 letters.
- **🔀 New every time** (2026-12-31): the group was called "✨ New", so a returning child looked there for new pictures and found the old mandala. It holds the four that are drawn afresh each time; new pictures go to their own group.
- **Colouring: ↩️ Undo brings a whole picture back** (2026-12-31: 🧹 Start again, 🎲 Surprise or another picture threw the colours away): an undo step is a shape's old fill or a whole picture (`kept()`); its patterns are drawn again. Only in memory.
- **Gallery first** (2026-12-28): `site/colour/` opens on small copies of all the pictures (made from the same shapes), so a child who can't read can choose;
  one tap colours that very one. "🖼️ All pictures" goes back without losing anything. Before, five rows of word buttons pushed the picture off a small phone.
- **📖 From the stories, 🎵 Music** (2026-12-28): twenty-five pictures tied to our stories and the Music page (monkey's ride, clever crow, flying tortoise, bridge squirrel, puzzled mice,
  butter pot, blue jackal, talking cave, singing donkey, Raman's laddus, Raman's hill, the king's list, Shabari's basket, jackal's drum, golden deer, pot of wisdom, city crows, king's coin, sky palace, flying net, rice field, veena, mridangam, piano). Look at each picture large before committing; keep shapes at least about 9 units thick, or a small finger can't hit them. Little things that belong together can be one path with several outlines (the lion's paw prints), so one tap colours them all.
- **🎲 Idea** (2026-12-28): 66 silly things to draw (2026-12-30: 👫 for two on one screen), in `js/ideas.js` (only the Draw pad loads it), said above the paper; a blank page gave a stuck child no help.
  The feedback line lives there too, and colours and brushes take three rows, so the paper is higher on a small phone. New idea = one line.
- **✏️ Draw with me** (2026-12-30: 🎲 says "a cat in rain boots", but nothing showed how a cat is drawn): twenty-four drawings (a peacock, a lamp, a dog, a rabbit, a robot, a dinosaur, a train, a penguin, a bee and an ice cream since 2026-12-31) of 5 or 6 simple steps in `js/draw-steps.js` (only the Draw pad loads it), as faint lines over
  the paper (`.with-me`, an SVG that lets fingers through and is never in the saved picture). 🎲 Idea turns into Next ▶, the words above the paper say the step, the last tap takes the lines away. It starts on a
  fresh page (↩️ brings the old one back). Nothing is marked. A new drawing is one entry; look at it finished. On a wide screen the paper is beside the buttons: `tests/test_narrow.py` checks the lines lie on it.
- **🎬 Watch it again, 🌈 rainbow** (2026-12-28): the pad had no ending, while a coloured picture comes alive. Every mark is a step (`mark` in `draw.js`), kept in
  memory only; `replayPlan` paces them (1.5 to 9 s) and the finished pixels are put back at the end. ↩️ goes back to the steps of that moment too. New ways to draw must
  go through `mark`, or 🎬 will miss them.
- **🎨 Fill** (2026-12-30: a child who drew a house had to scribble every wall): beside the brushes; a tap pours the colour into that shape (`floodFill` in `art-logic.js`), in the mirror's twins too, and it is a
  step like any mark, so ↩️ and 🎬 know it. When it reaches three sides of the paper, the words say to look for a gap.
- **🔢 Join the dots** (2026-12-28; chosen over a greeting card, which needs a printer, and count-and-find, which Maths has): the next dot is always green, a wrong one
  is only named, and the picture's name comes at the end. A new picture is one entry in `dots-pictures.js`: dots at least 32 apart, numbers that don't touch
  (tested); look at it finished and unjoined. A tap on the finished picture changes its colour.
  **✏️ My own** (2026-12-31: Colour by number had this, the dots did not): a child puts down 5 to 25 dots (`OWN`, `addDot`), a blue line closes by itself, 🙈 hides it and somebody else joins them. ✏️ Change it brings the drawing back;
  only in memory. Its numbers look for a free place (`labelsFor`), since dots can lie anywhere.
  Linked from the home page ("Learning to count") and from Maths chapters 1 and 9 (`withDots` in Study's `quiz-games.js`).
- **🎬 Flip book** (2026-12-30: a coloured picture comes alive, but a child could never make their own drawing move): a page is a list of marks (`flip-logic.js`), so undo, clear and copy are all "take the last mark off".
  Page canvases are see-through and the eraser takes ink away, or the page before could not show under this one. Empty pages are skipped. **Never play faster than `SPEEDS.fast`** (5 pages a second): quicker flashing can make
  some people ill (tested). A film rests after 6 rounds. Since 2026-12-31 (user: "bigger in size option", "make it big"): Small, Big and Giant for the pencil, eraser and stickers (`SIZES`; a mark keeps its own), and 🔍 Big page, as big as the screen; on a phone held upright it lies on its side (`turned`, and `place()` turns the finger's place, too). 👀 Show me plays a film of its own; the child's pages are never touched.
- **🥣 Mix the paints** (2026-12-30): five paints, twelve colours to find (`FINDS` in `js/mix-logic.js`, page `js/mix.js`). Blended from the hand-painted corners of a red-yellow-blue cube, as screen colours would mix
  yellow and blue to grey. A find counts by its shares, so twice as much is the same colour. A new one = one entry, clearly different to the eye (tested).
- **🌀 Kolam** (2026-12-30, in Margazhi, the kolam month; the Rangoli maker in Games fills squares, this one is the looping line): `js/kolam-logic.js` keeps a gate between every two neighbouring dots. Shut, the line bends back;
  open, two lines cross. `lines` follows and counts them, so the page can say "3 lines. Can you make it just one?" Every line has its colour; a single one is white. 🪞 changes all four sides, ✍️ lets it draw itself, 💾 a PNG. It opens with a finished one, so a child sees what it is.
- **🔟 Colour by number** (2026-12-30): fourteen hidden pictures (a ladybird, an umbrella, a cat and a rainbow since 2026-12-31) of 10x10 squares in `js/number-pictures.js` (a letter for each square; the most used colour is number 1), page `js/number.js`. A square takes only its
  own colour, so nothing can go wrong; the brush's squares are tinted; a done number picks the next. 🧹 Again and Next ▶ turn 🧹 Again into ↩ Undo until a new square is coloured (2026-12-31). New picture = one entry; look at it finished. **✏️ Make one** (2026-12-30): a squares picture of a child's own (`js/number-make.js`: undo, mirror, 🎲 a picture to change), hidden behind numbers for somebody else to find; both boards are `js/square-grid.js`.
- 🖨️ Print (loop round 2, 2026-12-28): `window.print()`, nothing else; `@media print` in `styles.css` leaves only the picture and a
  "coloured by" line. Check it with headless Chrome's `--print-to-pdf`.
- `js/save.js`: the only file allowed to make a file or link: a local `blob:` URL of a PNG (from `canvas.toBlob`) or
  an SVG (made from our own shapes), as a `download`, removed after the click and revoked after 30 s. Tests enforce it.

## Privacy (tested)
- Nothing typed, stored or sent; pictures stay on the device unless the child saves one. One counter pixel per page
  (`/art`, `/art/draw`, `/art/colour`, `/art/number`, `/art/mix`, `/art/kolam`, `/art/dots`, `/art/flip`) and the shared visit total. The browser privacy test allows only
  `createObjectURL` of image/png or image/svg+xml and the download click.

## Tests
- `python3 -m unittest discover tests`: static + privacy + the save rules, and `test_browser.py` (draws strokes with
  pointer events and checks the pixels: mirror inks both sides, kaleidoscope all four corners, undo, stickers,
  magic pattern, save; colouring by tap and Enter, every page, save).
- `node --test tests/art.test.js`: mirror maths, shape data, moves and patterns, mandalas differ.
- **Colouring on a small phone** (2026-12-28): the bottom of the picture and all the words were below the screen, so a child never saw "Every shape is coloured". Now the colours are one row, the
  words sit above the picture (room for two lines, so it never jumps), and a chosen picture scrolls to its colours. `tests/test_narrow.py` colours a whole picture at 375x553 and checks.
- **A phone turned sideways** (2026-12-28, 667x375): the wide-screen layout (picture left, buttons right) is used there too, the header scrolls away, and the script brings the whole paper into view: `(min-width: 35rem) and (max-height: 28rem)` in `styles.css`, `draw.js`, `colour.js` and `dots.js`. `tests/test_narrow.py` checks.
- **No hidden shapes** (2026-12-28): a picture comes alive when every shape is coloured, so some of each shape must show for a finger. `every picture can be finished` in the
  browser tests looks. (The butter pot had one nearly all behind the butter; the peacock was redrawn, with legs, for the story of the red peacocks.)
- **Tiny shapes** (2026-12-28): an eye is 8 px wide on a phone, a finger far more. A tap on something already coloured, just beside a tiny shape that is still white, colours the tiny one (`tinyNear` in `art-logic.js`).
