# kids.amuse.chat/games: little games for curious kids

Added 2026-12-05 (user picked "Games corner" from a list of ideas). Served at https://kids.amuse.chat/games/.
Read the root `CLAUDE.md` first. Copy style: quirky, humble, kid-friendly.

## Games
| Page | Game | Code |
|---|---|---|
| `site/maze/` | Botty's maze runs: endless mazes (levels 1-3 plain, 4-6 loops, 7+ 6x6 tunnels), ⭐ for fewest steps; "🥡 Build my own" (2026-12-31): tap boxes into a 5x5 maze (`ownMaze` says how long the way is), then somebody else solves it | `js/maze.js` + shared robot game |
| `site/memory/` | Tiffin gang memory match: 6, 8 or 10 pairs from 16 friends (2026-12-30; until then always the same six). A first game has the home gang, then anybody may come; **🔑🔒 Partners** (that night): two different pictures that belong together, 19 in `MEMORY_PARTNERS`, no picture fitting two pairs; a pair says hello in its own language (`MEMORY_FRIENDS` in `games-logic.js`; the faces are copied from Fun's stylesheet); alone or 2-3 people on one phone (2026-12-28: a pair means another go, the next one starts each game) | `js/memory.js` |
| `site/spot/` | Spot the AI: 8 rounds (3 AI-made, 2 real, 3 🔍 check first) from `content/data/spot-the-ai.md` | `js/spot.js` |
| `site/rhythm/` | Rhythm copycat: Botty plays a beat, kids copy it; +1 beat per round (up to 8). 2026-12-30: three levels (longer, quicker; Advanced shows no lights) and 2 or 3 people making one beat: tap it all, add a drum, nobody is ever out (`chainTap`) | `js/rhythm.js`, `js/drums.js` |
| `site/abc/` | ABC train (5-7): letters in order, spell a word from `content/data/abc-words.md`, or "🙋 My own word" (2026-12-31: a child's own name, tapped, at most 10 letters, never kept). Two misses in a row and the right letter glows, on the Tamil train too (2026-12-30, `helper` in `games-ui.js`) | `js/abc.js`, `js/words-logic.js` |
| `site/tamil/` | தமிழ் letter train (2026-12-07): உயிர் / மெய் / உயிர்மெய் rows / ௧ ௨ ௩ numbers in order, or spell a word (letters like யா are one carriage) from `content/data/tamil-words.md` | `js/tamil.js`, `js/tamil-logic.js`, `tests/tamil.test.js` |
| `site/trace/` | Magic pencil (2026-12-13, user: "tracing letters can be a game by itself"): trace ABC, abc, 123, Tamil, Hindi, Sanskrit, Spanish, German or 24 Chinese characters; each traced letter lights a tile, party every 5. Advanced hides the letter. Canvas; nothing saved. **Part 2 (2026-12-26):** numbered green dot, dashed line and arrow for the next stroke, "▶ Show me", and 🐱 Words (3-5 letters). **Part 3 (2026-12-27, user: "arrow annotations for Tamil as well", "if they hit 80% pass it", "don't let kids make mistakes"):** every alphabet is drawn from our own strokes, Tamil, Hindi and Sanskrit too (order from the University of Texas and Indiana University guides named in `trace-strokes.md`; a fluent writer's check is still welcome). `PASS` = 80% at every level: with a bit missing it waits 2 s, then lights up with fewer stars. **Beginner is on rails**: ink only follows the letter, forwards, so nothing can go wrong; Intermediate and Advanced are freehand and another order still counts. `trace/#ta` opens on Tamil (also `hi`, `sa`, `es`), linked from the Study language lessons and the letter train | `js/trace.js`, `js/trace-logic.js` (pure: pieces, coverage, tidiness, strokes, order), `content/data/trace-words.md`, `trace-strokes.md` (how each letter is drawn), `trace-spell.md` (words); other alphabets are Study's `language-letters.md` via `shared.txt` |
| `site/words/` | Word puzzles (8-10): 8x8 word search by theme + jumbled words (with a 💡 Hint since 2026-12-31: the next right letter), from `content/data/word-lists.md` | `js/words.js`, `js/words-logic.js` |
| `site/sudoku/` | Sudoku: 4x4 (5-7), 6x6 (8-10), 9x9 (11-13); unique solutions, clashes in red, a tick on a number that is all in (2026-12-30), hints cost stars; 🍎 Pictures (2026-12-31) shows the same puzzle in fruit and vegetables, for a child who can't read numbers yet | `js/sudoku.js`, `js/sudoku-logic.js` |
| `site/snake/` | Letter snake (8-10): eat a word's letters in order; wrong letters hop away; arrows, d-pad or a finger that slides over the board | `js/snake.js`, `js/snake-logic.js` |
| `site/rangoli/` | Rangoli maker (5-10): 11x11 dots, every tap mirrored 2/4/8 ways, 7 colours, 🎲 Surprise me (2026-12-30: rings of three colours; before, a sparse scatter), tap or slide a finger, ↩ Undo step by step (2026-12-31: Clear and Surprise me took a pattern away for good); nothing saved | `js/rangoli.js`, `js/rangoli-logic.js` |
| `site/trail/` | Snail trail (all ages; 4x4/5x5/6x6): one path through every square, numbers in order, end on the last; drag or tap, tap the trail to rub back | `js/trail.js`, `js/trail-logic.js` |
| `site/quilt/` | Paati's quilt (all ages; 4x4/5x5/6x6): cut into rectangles, each holds one number = its size; one answer (solver-checked); tap two corners or drag | `js/quilt.js`, `js/quilt-logic.js` |
| `site/bike/` | Dosai Dash motorbike racer (all ages: Easy/Fast/Turbo): 3 lanes, dodge cars and cones, coins, 3 hearts; ➕ Maths race gates (+ to 10; ± to 20; ×); five towns from Chennai to Kanyakumari (`TOWNS`, 2026-12-31: the race had no end and no dosai; facts read against Wikipedia), a heart back at each; canvas; best score only while the page is open | `js/bike.js`, `js/bike-logic.js` |
| `site/tumble/` | Tiffin Tumble falling blocks (all ages): 8x14 box; Easy = 2-4 square pieces, Normal/Fast = 4-square; tap left/middle/right of the box too | `js/tumble.js`, `js/tumble-logic.js` |
| `site/slice/` | Snack Slice (all ages): numbered snacks fly up; tap/swipe those matching the rule (even/odd/bigger than; multiples; primes, squares); 3 hearts, 45 s | `js/slice.js`, `js/slice-logic.js` |
| `site/ladders/` | Snakes & Ladders, vs Botty or 2 to 4 people passing one phone (2026-12-28; until then every game was for one child; the Roll button shows whose turn it is, and the next one starts each new game): our own short (30) and full (100) boards; ladders = kind deeds, snakes = oopsies (Moksha Patam spirit); bounce off the end | `js/ladders.js`, `js/ladders-logic.js` |
| `site/pallanguzhi/` | Pallanguzhi (2026-12-30), vs Botty or two on one phone: 5 cups with 3 cowries, or the real 7 with 5; the part of the rules that families share (sow anticlockwise, lift the next cup and carry on, win the cup beyond an empty one; Wikipedia, Bharatiya Khel, Amar Chitra Katha). No *pasu*: sources say four, or six. Counting ahead beats Botty, tapping anything seldom does (tested) | `js/cups.js`, `js/cups-logic.js`, `tests/cups.test.js` |
| `site/jigsaw/` | Mixed-up picture (2026-12-30), a jigsaw of 4, 9 or 16 squares: tap two to swap, or drag; a piece that is home stays. The fifteen pictures (eight until 2026-12-31, twelve until 2027-01-01) are emoji on two colours (`PICTURES`), so no image files; every part of a picture needs something in it | `js/jigsaw.js`, `js/jigsaw-logic.js` |
| `site/twins/` | Spot the difference (2026-12-30): two copies of a jigsaw picture with 3, 4 or 5 changes (`make`: gone, another thing, smaller, turned round), so every puzzle is new. Tap either picture; no clock. "🙈 My own" (2026-12-31): each tap changes a thing another way (`nextKind`), at most five, then somebody else finds them. A new thing in `PICTURES` needs a stand-in in `OTHER` (tested) | `js/twins.js`, `js/twins-logic.js` (needs `js/jigsaw-logic.js`) |
| `site/tower/` | Dosai tower (2026-12-30), the Tower of Hanoi with 2 (the start since 2026-12-31: a small child was stuck before the first win), 3, 4 or 5 dosais: tap a plate to lift, another to put down; the hint is the shortest way from any position (tested on all of them) | `js/tower.js`, `js/tower-logic.js` |
| `site/clocks/` | What time is it there? (user, 2026-12-31: "a game on timezone guess for kids as well as adults"): it's 8 AM in one of 16 cities, so what in another? Beginner: what are people doing, Intermediate: the clock, Advanced: the day, too. The device knows the zones and summer time (`Intl`); a wrong tap says how far ahead or behind. `timezones.js` and its test are the same in the amuse.chat repo: change both | `js/clocks.js`, `js/timezones.js`, `tests/timezones.test.js` |
| `site/boxes/` | Dots and boxes (2026-12-30), vs Botty or two on one phone; Beginner 3x3 boxes, Advanced 4x4. Each line's button is a diamond over an SVG, so a finger gets the nearest line; the newest line is thick. Botty closes every box it can, so keeping a long row back beats it; hints: close, safe, or give the least | `js/boxes.js`, `js/boxes-logic.js` |
| `site/three/` | Three in a row (2026-12-30), vs Botty or two on one phone: Botty never looks out for two chances at once, so a child can win on Advanced, too; a hint says why (win, block, two chances, middle), and whoever follows the hints never loses (tested on every game) | `js/three.js`, `js/three-logic.js` |
| `site/learnchess/` | Learn chess (2026-12-30, the user's idea: "Teach chess for kids", "the other player should be computer"): eight lessons (six pieces, checkmate, the whole game), each a few moves to try and then a little game against a gentle Botty; warns before a piece walks into danger, take back without end | `js/learnchess.js`, `js/learnchess-logic.js`; the board is `js/chess-board.js`, shared with Chess |
| `site/chess/` | Chess (in 🧩 Puzzles): ♞ Meet the pieces (collect 3 reachable stars per piece), 🧩 Mate in one (30 of our own, easiest first, one answer each, test-verified), 🤖 Play Botty (full rules; Gentle = 1-ply with slack, Clever = 3-ply alpha-beta; take back) (2026-12-30: a piece can be dragged, too; 👫 Two of us: two people on one screen, White and Black in turn; 💡 Hint in the whole game, first only the piece, then its square) | `js/chess.js`, `js/chess-logic.js` (perft-tested) |

- **🎲 Surprise me** (2026-12-31: 25 cards, and nothing for a child who can't decide or can't read yet): `shared/js/surprise.js`, the first button above the cards, shared with Fun; it taps a card for the child. A new game joins by itself.
- **Start is on the board** (2026-12-28): on a small phone the arcade games' ▶ Start and how-to were below the screen. `GamesUI.playBox` puts both on the board, and
  the score at the end; while playing they move below it, and it scrolls so board and buttons fit. Arcade games open on Beginner. Look at a new game at 375x667.
- **Snakes & Ladders, new notes every game** (2026-12-31: Beginner only ever said the same six): 16 good deeds and 16 slips, dealt by `dealNotes`. "You were grumpy" went: a feeling is never a slip.
- **Snakes & Ladders together** (2026-12-28): teams are `TEAMS` in `ladders-logic.js`, shown as animals on the buttons so nobody has to read. The home page's "Two of us" leads here. Tokens lie on top of
  their square and never stretch it: before, the Advanced board's tenth column was cut off on a phone. Test with everybody on one square.
  Grids inside a box with `overflow: hidden` need `minmax(0, 1fr)`, or wide letters push the last column out of sight (Sudoku 9×9 too). `tests/test_narrow.py` opens each
  game's Advanced board and fails if a box hides something at its side.
- **Tables read for facts** (2026-12-29): every word table and riddle. Fixed: the camel "carried water" and a star "fell" (our own Fibs call both fibs), and AARON was already drawing in the 1970s.
- **A quick finger jumps**: a phone tells us only a few places on its way. Whatever a finger slides over (Rangoli, Snack Slice, Snail trail, Join the dots in Art) looks at the places in between, too (2026-12-30: a fast swipe cut no snack). In the trail they only add squares, never rub back.
  Magic pencil and Art's draw pad follow curves, so a straight line in between is not enough: they ask the browser for every place it remembers (`getCoalescedEvents`; before, a slow tablet cut off the loops of Tamil letters and the word never lit up).
- **Letter snake** waits for the first arrow after ▶ Start (it used to hit the wall while a child was still reading). **Word search** has three
  levels (`LEVELS` in `words-logic.js`): 6×6 with four words, 8×8 with six, and 8×8 with some words downhill; 💡 Hint glows on a first letter.
  Slide a finger along a word, as on paper, or tap its two ends (2026-12-30; `lineTo` forgives a wobble).
- **Spot the AI, four games without a repeat** (2026-12-31): 32 pictures (12 AI-made, 12 to check, 8 real); `seen` in `spot.js` lives in memory only.
- **Spot the AI** (2026-12-28): it used to teach "messy or blurry means real", which is no longer true (School Library Journal, News Literacy Project,
  Malwarebytes). Now there's a third answer, 🔍 Check first, and three questions: who made it, where was it first, who else shows it. The rules for a
  new round are in its table. AI Chapter 1's fake-spotting scenes say the same.
- **Word search's empty squares** (2026-12-29) follow a spelling rule (`fillIn`): never a vowel between two consonants, never a doubled letter, so no rude word or second copy of a
  hidden word turns up by chance; and no list of rude words in the project. **Letter snake**: a second quick turn waits in `then` for the next step.
- **Puzzle words are above the board** (2026-12-28; `.bot-line.above`: quilt, snail, sudoku, chess, word search), in a box with room for three lines so the board never jumps.
  Keep each message under about 110 letters. Quilt, snail and sudoku open on 4×4 Beginner; Today's puzzle follows the size chosen.
- The index lists each game once, by category: 🧩 Puzzles, 🔤 Words and letters, 🏁 Arcade, 🎨 Make and explore
  (user, 2026-12-06). No ages anywhere: levels are named Beginner / Intermediate / Advanced (tested).
- The rule stays when 📅 is pressed (2026-12-31: a note about "everyone gets this same one" took its place); that everybody has it is said when it is solved (`DAILY`, `DAILY_DONE`).
- 📅 Puzzle of the day (2026-12-06): Sudoku, Snail trail and Paati's quilt have a "Today's puzzle" button;
  `GamesUI.dailyRand(game, size)` seeds from the local date, so everyone gets the same puzzle that day (no accounts).
- 🎉 Every win calls `GamesUI.celebrate()` (balloons, confetti, a prize sticker kept only for this visit;
  `{ small: true }` = confetti only). The party has its own randomness, so it never changes a game. Tested.
  Use our own names and look, never copies of branded games. (User asked for "Zip and Patches" style
  puzzles on 2026-12-05: built as Snail trail and Paati's quilt, our own names and look.)

- `js/games-logic.js`: pure logic for all four (stars, memory moves, spot rounds, rhythm patterns). Node-tested.
- **"Reduce motion" never takes away time** (2026-12-30): `sleep` waited 0 there, so a wrong pair in Memory was never seen, Botty's beats came all at once and its walk in the maze jumped to the end. No animation, but the same waits (tested, here and in `shared/js/coding-games.js`).
- `js/games-ui.js`: tiny DOM helpers. `window.IdlyRandom` makes randomness repeatable in tests.
- Shared code (`shared.txt`): `coding-logic.js` (mazes, solver) and `coding-games.js` (the robot card)
  from `shared/js/`, copied into `site/js/shared/` by `python3 engine/build.py`. The robot card calls
  `solved({ steps, best, moves })` on a win.
- Data, not code: Spot the AI rounds are a Markdown table built into `site/js/data-spot-the-ai.js`.
- `js/drums.js` is its own tiny Web Audio drum kit (Music's engine is tied to Music's instruments).
- `styles.css` copies Study's tokens, faces, buttons and robot grid (keep in step); `[hidden]` always hides.

## Privacy (tested)
- No scores saved (no storage at all), no inputs, no microphone. Sound starts on a tap. The only fetch is
  `js/shared/visits.js` (one cookieless read of the public visit total, shown on every page; CSP allows only that URL).
- One fixed counter pixel per page: `/games`, `/games/maze`, `/games/memory`, `/games/spot`, `/games/rhythm`, ... one per game (`/games/rangoli` etc.).

## Tests
- `python3 -m unittest discover tests`: static + privacy checks for every page, plus `test_browser.py`,
  which plays each game in headless Chrome (`tests/browser/<game>.html` + `game-tests.js`, privacy spy).
- `node --test tests/`: logic, data, maze solvability, unique Sudoku solutions, word grids, snake moves.
- Ideas for later: puzzle of the day (same for everyone that day, from the date).
- **Practice sheets** (loop round 3, 2026-12-28): 🖨️ Print in Magic pencil puts one letter or word on one page of paper: big with numbered dots and
  arrows, pale to trace, dotted to join, empty boxes. `js/trace-sheet.js` (`plan()` pure and tested for every letter and word), print styles at
  the end of `styles.css`, `window.print()` only. Look at a sample with headless Chrome's `--print-to-pdf` and `trace/index.html#ta`.
- **Magic pencil: words, sentences and the book** (user, 2026-12-28: "Words in magic pencil works only with English. We should add words and then
  sentences… a book view where there is a question with hint and answer and kid can trace and write"). Modes (🔤 Letters, 🐱 Words, 💬 Sentences,
  📝 Paragraphs, 📖 Book) x eight languages (French since 2027-01-01); links: `trace/#ta`, `#ta-words`, `#ta-lines`, `#ta-paras`, `#ta-book`.
  - **Paragraphs** (user, 2026-12-29: "we can write words or a paragraph"): `trace-paras.md`, the same three (About me, My cat, A rainy day) in every
    language, four short sentences each. The page shows one sentence at a time so the paper stays on a phone's screen, and the whole paragraph at the end.
    The print sheet has each sentence to trace with an empty line under it (`planRows`). `#ta-paras/cat` opens one.
  - **A shelf for each Study chapter** (loop, 2026-12-28): `trace-sets.md` lists them; the words are Study's own `language-words.md`, so they can't
    drift apart. `#ta-words/numbers` is what the chapter's game in Study links to (`WRITE` in `quiz-games.js`; `tests/links.test.js` checks both
    ways). All six Study languages have every shelf (Mandarin's 92 extra characters: 2026-12-28), the High school story
    (`#ta-lines/story`: write it line by line) and poem words included. New characters: draw them over a real font on a
    10-unit grid. Sentences are split by word (`hanBits`, the browser's
    `Intl.Segmenter`), two or three characters at a time. Stroke order was checked against the stroke-keyboard table in macOS (`Stroke.dictionary`), which lists 90 of our 135; the rest
    (mostly four strokes or fewer) follow the usual rules. Still ask a fluent reader.
  - Tables: `trace-spell.md` (words), `trace-lines.md` (sentences), `trace-book.md` (one riddle and hint per *meaning*, shared by all languages),
    `trace-signs.md` (Tamil and Devanagari vowel signs and how they join on). `join()` in `trace-logic.js` puts a cluster together; a joined
    letter that changes shape (பூ, து) has its own row in `trace-strokes.md`. The tests name any letter that still needs drawing.
  - Long words and sentences come in finger-sized bits (`bits()`), the next one by itself. The book: blank lines (never marked), 💡 hint,
    🔑 answer to trace, ✍️ on my own. Same spelling and sounds as Study's `language-words.md` (tested).
  - **📚 Stories** (fifth mode, same day): a page for each story's riddle, in English and Tamil, built from the stories' own front matter
    (`stories/content/stories` in `shared.txt` -> `data-trace-tales.js`). `#ta-tales`, or `#ta-tales/<story>` for one page; "📖 Read this story" goes back. A button per book; the shelf shows one book at a time. A title that
    holds the answer shows a blank while the riddle is open (`blankOut`).
  - Check new shapes against the real font on a grid before trusting them. A fluent reader's check is still welcome.
- **🔊 Magic pencil's voice** (user, 2026-12-31: "the letters should have a sound on what the kid is writing"): `shared/js/voice.js`, the browser's own `speechSynthesis`. It says a letter at its first
  line and its word at the end; a word or sentence bit by bit (half a word says the whole word), then whole. 🔊 says it again. Only voices inside the device (`localService`): the others send the words away.
  No voice for a language: no sound and no button. Sanskrit borrows a Hindi voice for letters only (Hindi drops the last "a" of a word). Nothing plays before a touch. Tests use a pretend voice; real ones need a person's ear.
  **On an iPhone** (user, 2027-01-01: "the sound is not playing"): it ignores a page that speaks outside a finger's lift or a tap, and never says so. So `voice.js` keeps the first sound until `touchend`, `click` or `keyup`, any tap wakes it without a sound,
  and a word lost after stopping another is asked for once more. Silent mode can't be seen from a page: the note at the bottom (`.trace-quiet`) says so. `tests/voice.test.js` has a pretend iPhone; the real one needs a person.
- **Games page** (2026-12-28, seen as a new parent on a phone): small cards, two in a row as in Fun, and jump links to each category (tested). It was 18 full-width cards in one long scroll.
- **What a child taps next is on the screen** (loop, 2026-12-28; measured at 375x667, 375x553 and 1180x720, the car): the maze's ▶ Run is in one
  row with the arrows, under the board (in Study, too), the maze sits beside its buttons on a wide screen, "Next maze" scrolls into view, and the ladders and chess boards follow the screen's height.
  `tests/test_narrow.py` checks them. Magic pencil's words and buttons (`.trace-foot`) stick to the bottom of a phone, too (one row of buttons: keep their names short; the words were hidden under them until 2026-12-28), its five kinds
  and sudoku's, the snail's and the quilt's levels fit one row, and sudoku's numbers sit beside the grid on a wide screen. Bike and Tiffin Tumble scroll their buttons into view when play starts. `.trail` is the snail's board, and
  `.cell.trail` Botty's path: the first once pushed the second's squares out of line.
- **A board a finger draws on can't be scrolled** (2026-12-28): the snail's and the quilt's come into sight whole when a puzzle starts (`GamesUI.inSight(board)`; tested at every size).
- **While a fast game runs, nobody can scroll** (2026-12-28): so the rule, the hearts, the clock, the board, its buttons and the words must all be on a small phone (375x553) after ▶ Start.
  `playBox` scrolls there (set the words before `hide()`); Dosai Dash works out its road from what is left between the header and the arrows (2026-12-29: the hearts were behind the header); `tests/test_narrow.py` starts Snack Slice (with its longest rule), Letter snake, Tiffin Tumble and Dosai Dash to check.
- **The end of a game** (2026-12-28): after a win the button for the next one was below the screen on a phone, in seven games. `GamesUI.inSight(button)` brings it up
  (or the words, in Snakes & Ladders); call it after `say(...)`. `tests/test_narrow.py` wins each game at 375x553: the words and the button must both show. Add new games to its `wins`.
- **A phone turned sideways** (2026-12-28, 667x375): the header scrolls away in every game, and Magic pencil has its paper on the left with the question, words and buttons first on the right. Letter snake, Tiffin Tumble and Snack Slice have the board on the left, as tall as the screen (`playBox` brings it into view), and the rest beside it. So does every other game with a board (chess, sudoku, maze, ladders, memory, quilt, trail, word search, rangoli, Dosai Dash): `showBoard` in `games-ui.js` brings it into view when the page opens or the phone turns. A new board: add it to `BOARDS` there, to the rules at the end of `styles.css`, and to the test. On a wide screen Rangoli has its colours and buttons beside the dots, as Sudoku has its numbers (2026-12-31; `tests/test_narrow.py`, `#wide`).
- **One tap, once** (2026-12-29): a board that listens to `pointerdown` also gets the `click` of the same tap. Snail trail took it as a second tap and scolded every right square; `b.click()` in a test
  never shows that. Leave out the click that follows (`touched` in trail.js, `e.detail === 0` in quilt.js), and test a press, a release and a click with `detail: 1`.
- **More words to hide** (2026-12-31: six or seven a theme, and an Advanced grid hides six, so it was nearly the same puzzle again): twelve themes with 8 to 11 words; no word may hide inside another (tested; RAIN in RAINBOW is the old exception).
