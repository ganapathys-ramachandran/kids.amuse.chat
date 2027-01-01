# kids.amuse.chat/study: learn AI by chatting with Idly

Static site teaching kids (about 8 to 13) how AI works, as a **scripted** chat
(tap-to-reply, no real AI, no backend). Started 2026-12-02. Stories live at `/stories/` on the same domain, never a separate one.

## Stories are Markdown, code is code (user, 2026-12-05: "story as configuration MD files, don't mix code and data")
- **All lesson copy lives in `content/<subject>/<lesson>/`** (subjects `ai/idly`, `coding/botty`, `maths/vadai`, `science/poori`, `languages/{tamil,hindi,sanskrit,spanish,german,french,mandarin}`; `content/site.md` = site settings): `lesson.md` (front matter settings, `# Characters`,
  `# Story pieces`, `# Secrets` tables, shared `# Scenes`) and `chapter-NN.md` (front matter: chapter,
  title, hub, ends, solved, secrets, words; then `## scene @speaker` blocks). Format: `content/README.md`.
- `engine/build.py` (repo root, stdlib) validates and writes `site/js/content-<lesson>.js` (data only),
  each lesson's page `site/<page>/index.html` (from `engine/templates/lesson.html`), the cards in
  `site/index.html` and `site/js/engine/*.js` copies. Never edit generated files. `--check` runs in CI and tests.
- `engine/js/lesson.js` (engine, code only) builds `IdlyFlow` from `IdlyContent`: FLOW, CHARACTERS,
  STORY, counting CHAPTERS (a solved scene with a widget counts as `<scene>:solved`), WORDS, LAST_LEVEL,
  CHAPTER_INFO. Pages load the lesson's `games:` scripts, then `content-<lesson>.js`, then `js/engine/` lesson, counter, story, chat.
- Migrated 2026-12-05 from `flow.js`/`levels.js`/`coding-flow.js` (deleted) by exporting and rebuilding;
  verified identical (all 262 AI and 81 Coding scenes, chapters and counter events) before deleting.
- Tests: `tests/lessons.js` builds both lessons for Node tests; `tests/test_content.py` covers the
  builder (19 broken-Markdown cases) and checks no story line is copied into code.

## Site layout (decided 2026-12-03: room for future subjects)
- **Cards are chosen in a glance** (2026-12-28): `card:` is at most 90 letters (the builder checks), one hook, not a list of topics; two in a row on a phone.
  "New here?" says any lesson can come first, because the numbers looked like steps.
- `site/index.html`: "Pick a lesson" page. Its only script is `js/visits.js` (footer visit total).
  Lessons: 1 AI, 2 Coding, 3 Maths, 4 Science, 5 Languages (Tamil, Hindi, Sanskrit, Spanish, German, French, Mandarin). A subject without lessons is a "coming soon" card.
- Each lesson: its own folder (`site/ai/`, `site/coding/`) and its own `content/<lesson>/`.
- New pages must be added to `PAGES` in `tests/test_site.py` with their own fixed counter path
  (`/study`, `/study/ai`, `/study/coding`).

## Lesson 2: Coding (`site/coding/`, added 2026-12-05; user approved a 10-level plan; all 10 built by 2026-12-07)
- Same chat engine (`chat.js`, `lesson.js`) with its own files: `coding-logic.js` (pure: recipe order,
  robot grid `run`/`solve`/`makeMaze`, if/else rules `decide`/`checkRule`/`makeDays`), story in
  `content/coding/`, `coding-games.js` (sets `IdlyGames`: `recipe`, `robot`, `robotLoop`,
  `robotSecret`, `ifElse`, `ifElseIf`). After two misses in a row the next recipe step glows, the start of a good route glows in a maze, and the bug hunt names the step (2026-12-30). The coding page never loads the AI files.
- Chapters: 1 instructions (silly literal robot, dosa recipe), 2 sequences (Botty's maze, bugs),
  3 loops (×2/×3/×4), 4 if/else (weather rule builder, tested on 4 random days; secret 4 = else-if),
  5 debugging (2026-12-07: the 1947 moth, errors, `bugHunt` widget = robot card in bug mode: `makeBug` gives the
  shortest route with one wrong step, tap a step to turn it; rubber duck; testing; secret 5 = ladybug / bug bounties).
  6 variables (2026-12-07: `memoryBox` widget, `makeVarPuzzle`: 3-4 lines like `dosas = dosas + 2`, guess the
  value then watch it run; values 0-12; secret 6 = strings). One secret per chapter (tests). The menu holds at most 7 replies,
  so Meet the gang is only on the start screen now.
  7 functions (2026-12-07: `magicWords` widget, `makeFunctionPuzzle`: a magic word = 2-3 dance moves, a program
  calling it 2+ times; count one move, then watch it unpack; secret 7 = functions calling functions). The menu now
  lists only the chapters (Meet the gang and grown-ups are on the start screen).
  8 events (2026-12-07: `eventGame` widget: 3 events from doorbell/alarm/rain/phone/dosa, handlers start mixed up,
  tap to cycle, Test fires them in a shuffled order; secret 8 = the music keyboard). With 8 chapters the menu is two
  pickers, `menuA` (1-4) and `menuB` (5-8).
  9 algorithms (2026-12-07: `sortGame` widget: 5 tiffin boxes, ⇄ swaps neighbours, fewest swaps = inversions;
  efficient; secret 9 = binary search). Menu: `menuA` 1-4, `menuB` 5-9.
  10 grand finale (2026-12-07: plan, write, test, debug, share; `finale` widget = robot card on a 6x6 loops maze
  (makeMaze "secret" recipe); secret 10 = a present for the coder). One secret per chapter.
  Tests handle two-digit chapters (c10q1, secret10).
  11 binary (2026-12-30: nothing said how a machine of switches holds a number or a word; `lampGame` widget: lamps worth 8, 4, 2, 1, three numbers, then a two-letter word, A = 1; secret 11 = a byte). Menu: `menuA` 1-4, `menuB` 5-8, `menuC` 9-13.
  12 secret letters (2026-12-30: everybody can read the lamps, so how do you keep a secret?): `letterGame`, a Caesar cipher with key 1, key 2, then a lost key found by trying; secret 12 = Caesar's key was 3 (Suetonius).
  13 the big recipe book (2026-12-31: sorting was there, but not what it's good for): `findGame`, binary search in 7, 15 and 31 closed pages; the wanted page is always one that the middle trick finds last, so 3, 4 and 5 looks; secret 13 = 33 looks for 8 billion people.
  Finger counting was left out on purpose: 4 on one hand is a rude sign.
  Add a chapter: new `content/coding/botty/chapter-NN.md`, add it to `menu` in `lesson.md`, point the last
  chapter's ending to it, rebuild. Counting follows from the front matter; widgets call `opts.solved()`.
- **Mix-and-match** (user, 2026-12-05: "create the story dynamically… more puzzling"; chose pieces we
  write over a real AI, to keep the scripted/safe and on-device promises): `engine/js/story.js` picks a
  cast (Idly/Vadai/Pongal + occasion), obstacles (tiffin towers/sleeping cats/pickle jars) and place
  (garden/rooftop/market street) per play from the `# Story pieces` tables in `content/coding/lesson.md`, and fills `{placeholders}`
  (also in labels and `who: "{face}"`). `# Secrets` hides each of 4 secrets in ~half of plays;
  replies with `when: "secretN"` show only then (dashed chip). Forks: `c2fork` (stove/shelf), endings
  `c3endDance/Song/Fire`. Mazes are generated per card (`makeMaze`, `solve`, 🔀 New maze); the secret
  tunnel is a 6x6 loops maze. Secrets found are counted as `/study/coding/level<n>/secret`.
  Tests check all 27 story combinations (length, placeholders), 900 generated mazes, and fixed stories
  in the browser (`IdlyChat.startOver(story)`, seeded `window.IdlyRandom`).
- **Read and played through** (2026-12-28): the tiffin boxes wrapped into two rows on a phone (now one row, ⇄ underneath; tested); a card's words and verdict
  (`.bot-line.above`) are now above the board or the answers, not under the fold. The 1947 moth was a joke on an older word (Edison used "bug" in 1878).
  `{obstacle}` can be a sleeping cat: never put it anywhere it could get hurt.
- Tests: `tests/coding.test.js` (Node) and `tests/browser/coding.html` + `coding-tests.js` (Chrome).

## Lessons 3-5: Maths, Science, Languages (Tamil, Hindi, Sanskrit) (2026-12-13; user: "still maths and science are in the kitchen. add that
   as well", "how about adding learning tamil language. sanskrit language and other languages")
- Maths and Science have 18 chapters (Maths 18, 2026-12-30: how many ways, a lock with three rings, and why a longer code is better; `Q.ways`; `menuI` as in Science; 2026-12-31: `lockBox` in scene c18d, the lunch box itself, `Q.tryLock`), each language 15. The first nine come in 3 parts or classes of 3 (`menuA/B/C`). Chapters 4-9 of Maths and Science added 2026-12-14 (user: "maths and science chapters").
  - Maths (Vadai): 1 times tables as rows, 2 fractions, 3 patterns/odd/even; then one mystery (Pongal's golden spoon; a crow took it):
    4 place value, 5 division + remainder, 6 rupees and change, 7 the clock, 8 shapes, 9 tally + bar chart. Those are Beginner; since 2026-12-27
    (user: "beginner intermediate and high") Intermediate = 10 percentages, 11 area/perimeter, 12 below zero; High = 13 x, 14 angles, 15 chance, 17 the calendar (2026-12-30: remainders, why a birthday moves on by a day, 29 February), 16 averages (2026-12-30: a true sign that doesn't tell all; whole-number averages that are never one of the bars).
    Since 2026-12-30 chapters 1-9 have one, too, and so do Science 1 and 9, Coding (`c<n>home`) and AI (`l<n>home`): every chapter there is (`TogetherTests`): things every home has, no cooking.
    Chapters 10-15 each have a 🏠 "Do it together" scene (`c<n>home`) for the parent and child, away from the screen.
  - Science (Poori): 1 solid/liquid/gas (steam makes Poori puff), 2 sink or float (prediction), 3 seeds, 4 magnets, 5 light and shadow,
    6 sound, 7 the body, 8 water cycle, 9 space. Home experiments carry a safety line where one is needed.
  - Science Intermediate (loop round 6, 2026-12-28): 10 reversible/irreversible, 11 circuits (never sockets, wet hands or broken wires), 12 food chains;
    each with a 🏠 `c<n>home`. High (round 7): 13 reflection/refraction and twinkling, 14 atoms, 15 fair tests. 16 levers, ramps and wheels, 17 a caterpillar's metamorphosis (both 2026-12-30; 17: National Geographic, monarchwatch.org; the moths that remembered a smell: Blackiston 2008, PLoS ONE; "never all soup" on purpose; "The end" is in the last chapter only). 18 microbes: mould, helpers, germs and soap (2026-12-30; cdc.gov/clean-hands for soap and 20 seconds, PubMed 14325884 for what makes idli batter rise); High has a second menu, `menuI`, for 16 to 18.
    Menu = `menuE` (A/B/C), `menuM`, `menuH`, as in Maths. Lines without `@who` are Poori's, who asks; Vadai explains, so tag every line of his.
  - 🎮 **Let's play a game!** (2026-12-31: 36 games could only be found inside chapters): Maths and Science have `games1`, `games2`, `games3` in `lesson.md`, six games each, on the first screen; every `c<n>game` ends with "More games 🎮" back to its menu. A new chapter's game goes in there, too (tested). Coding has `games1`-`games3`, four in each (and a way to the menu: at most 7 buttons on a screen); the two games behind secrets stay hidden. The six languages (2026-12-31) have five in each, Tamil four times four. The AI lesson has its own `games` and `moregames`; since 2026-12-31 its games lead back to them, too.
  - Game pictures (clock, shapes, bar chart, crates) are drawn in `quiz-games.js` with SVG/CSS. Square and Rectangle are never both buttons.
- `js/quiz-logic.js` (pure, `tests/quiz.test.js`) makes the rounds; `js/quiz-games.js` shows them (one generic quiz card +
  one steps-in-order card). Words and things are tables in `content/data/` -> `js/data-*.js`.
- **Language school** (user, 2026-12-13: "it should be basics for kids. like a language school"): three classes in the menu.
  Class 1 Letters: 1 vowels, 2 consonants, 3 joining (vowel signs). Class 2 Words: 4 first words, 5 one to ten, 6 animals.
  Class 3 Talking: 7 family, 8 colours, 9 little sentences. Letters are `content/data/language-letters.md`; a tracing card
  (`c1write`, `c2write`: SVG and finger, never marked, nothing kept; canvas is banned in Study) and letter games use it.
- **School levels** (user, 2026-12-27: "add levels for elementary middle high"; Tamil first, the other three the same day): Elementary = chapters 1-9 (the three classes),
  Middle = 10 action words, 11 question words, 12 yesterday/today/tomorrow; High = 13 joining ideas, 14 a story (Tamil clever
  crow, Hindi sour grapes, Sanskrit lion and mouse, Spanish hare and tortoise), 15 a poem (Thirukkural, Kabir, old Sanskrit lines, José Martí). `menu` -> `menuE/M/H`. Their word sets (`actions`, `questions`, `time`, `joining`, `story`, `poem`) are in `language-words.md`;
  the "same words in every language" test skips `story` and `poem`, which each language has its own of.
- **Magic pencil link** (user, 2026-12-27): scene `pencil` and the tracing cards link to `games/trace/#<lang>` (fixed links in `PENCIL`, tested).
  Word and sentence games link to the shelf with their own words (`WRITE`; see `games/CLAUDE.md`).
- **One Languages card** (user, 2026-12-13: "instead of having separate chapters … one chapter called language"): `card:` in a
  `subject.md` makes the subject one lesson with a button per lesson (`cardNative:`, `cardLang:`). Pages and counters stay `/study/tamil/`...
- Spanish (Dosai, user 2026-12-13: "also add spanish"): same words and chapters; its `joins` are letter teams (que, lla, cha), and letters
  that sound as in English skip the "which sound" round. Latin American sounds (z = s), with a note about Spain.
- **Tamil 16, Pongal says!** (2026-12-30: no language taught eyes, nose and hands, and nothing got a child up from the chair): six body words (set `body`), then the -ஐ ending in commands (மூக்கைத் தொடு!). **Spanish 16, Churro says!** (2026-12-31; "Simón dice" is the real name of the game there) is the second, and **German 16, Brezel says!** (three verbs that split, so listen to the end) the third, and **Hindi 16, Dadi says!** (नाक is कान back to front) the fourth, and **Sanskrit 16, Grandpa says!** (the dual, हस्तौ) the fifth, and **Mandarin 16, Grandma says!** (自 was a drawing of a nose; words and commands from Wiktionary, except 摸鼻子) the last: all six languages have it. The six words are checked against Preply's list, the -ஐ ending against MSU's Basic Tamil; no fluent reader yet.
- **German and Mandarin** (user, 2026-12-27: "add Chinese as well, perhaps mandarin and German"), 16 chapters each, same words and levels:
  - German (`de`, Vadai and Brezel the pretzel): a missing-cake mystery; umlauts, ß, letter teams; Grimm's sweet porridge; Claudius' moon song.
  - Mandarin (`zh`, Idly and Bao the steamed bun): simplified characters; "letters" are 24 picture characters (letter = word, so the game asks
    what it means), `joins` are two pictures in one (林, 好). Sounds are real pinyin with tone marks (the only sounds not in plain a-z).
    Mencius' farmer who pulled his seedlings; Li Bai's moon poem.
  - Every chapter has a 🏠 "Do it together" scene (`c<n>home`) for parent and child. Since the same day, so do all chapters of Tamil, Hindi, Sanskrit and Spanish.
- **Maths read and checked** (2026-12-28): every written sum recalculated, every game's answers worked out a second way by `quiz.test.js`.
  A clock's reason gives both ways to say it (9:45, or quarter to 10). Vadai's untagged reply must come straight after the line it answers, before a fair
  friend says hello. Idlis are steamed, never baked. No jumping on the stairs.
- **Science read** (2026-12-28): facts and home experiments held up. Each sorting game has at least 10 things (tested); the body game now asks about muscles, which
  the chapter teaches. The lights go out in chapter 11 because of a power cut.
- **Tamil read** (2026-12-28): மெய் letters wear a dot (க்), and க is already க் + அ, so it's க் plus ஆ that makes கா (the lesson had called க, ங, ச… மெய்).
  நண்பன் is a boy (தோழி a girl), நீ is for friends (நீங்கள் for elders), the kural is spelt out in sounds. A word over 10 letters is drawn smaller
  (`isLong`), or it broke in the middle on a phone.
- **🧠 Train a brain cell** (loop, 2026-12-30: all of AI's games were in chapter 1, and eleven chapters only talk and ask): `neuron` widget in chapter 6 (`l6train`), also under "Let's play a game!".
  Three clues with weights to nudge, five examples with the right answer; `makeDecision` in `logic.js` makes them from hidden weights, so it can always be done, and following the hints always gets
  there (tested). Not counted. The hint, the clues and all five rows fit a small phone at once (`tests/test_narrow.py`): that's why it has only two replies.
- **🤖 May I?** (2026-12-31: chapters 7 to 12 had no game at all): `mayI` widget in `l9try`. The robot helper asks before each of six steps, the child says 👍 or ✋. Steps are `ERRANDS` in `logic.js`; one with `ask` needs a person
  (money, private, can't be undone). Stopping a harmless step is never called wrong. Also in `moregames`.
- **🍎 The apple checker** (2026-12-31: the finale only told about the "99% right" apples): `apples` widget in `l12sorter`. The child draws the line (throw away from how many spots) for two jobs: no rotten one may slip in, then no good one
  may be lost. No line gets all twelve right (`CRATES`, tested), and the best line differs by job. No chapter 13: the story ends with 12.
- **📺 Out of the noise** (loop, 2026-12-30: chapter 5 only told how picture AI starts from speckles): `noise` widget in `l5clean`. Clean step by step, guess early, then tap another wish and watch
  the *same* speckles become something else: that's what a prompt does. At 0 cleans the wish changes nothing, so nobody can guess (tested). Pictures are 12x12 rows in `WISHES` (`logic.js`); any two
  must differ in at least 30 squares. The games list is now two scenes (`games`, `moregames`), because a scene holds seven replies.
- **A second one to put in order** (2026-12-31: "Play again" gave the same six steps): Science 12 goes on to a chain in the sea, Science 17 to a frog's life (`second` in `inOrder`, rows in `science-steps.md`). Seeds, rain, planets and the fair test have only one right order.
- **🎲 Mixed bag** (loop, 2026-12-30: every game had "Play again", but a child who came back had to walk through a chapter to reach one): scenes `mixE/M/H` in Maths, Science and the six languages,
  one per level menu. Eight questions from as many chapters as fit; the card says which chapter each came from, so a stuck child knows where to go. `mixedBag` in `quiz-games.js` asks the lesson for its
  chapters, so a new quiz chapter joins by itself. "Tap the steps in order" games can't lend one question (Science 3, 8, 9, 12, 15). A round must make sense on its own, away from its game.
- **A wrong answer gets help of its own** (loop, 2026-12-30: about thirty quiz cards said "Have another look!" whatever a child had tapped). Every wrong button is there for a reason, so `withOptions` in
  `quiz-logic.js` takes `help` (how to begin) and `slips` (what that answer is right for: "That's 2 + 5. But there are 2 rows, and every row has 5."). In Science it shows something that does belong in that group;
  in the languages, the word that means what was tapped. Never the answer itself, at most 135 letters; its sums are tested. A new game must give one for every wrong button.
- **Say it, too** (2026-12-30): in Tamil, Hindi and Sanskrit chapters 1 and 2 the 114 example words had a meaning but no sound (`अश्वः, horse`), no help to a parent who can't read the script. Now `अश्वः (*ashvah*), horse`; `SoundItOutTests` checks every example word.
- **Hindi and Sanskrit read** (2026-12-28): यह is *yeh* and वह *voh* (how people say them), कैसे/कैसी for a boy/girl, आप and भवान्/भवती for elders in chapter 9,
  Kabir's couplet spelt out in sounds, and a line of a real verse to count to eight (सर्वे भवन्तु सुखिनः). एषः बिडालः is kept without sandhi (एष), as beginners learn it.
- **Spanish read** (2026-12-28): sounds an English reader would get wrong are split (*mah yor*, *leh o*, *reh al*), and a stressed last *a* is *ah* (*estahs*). `no para`, not
  `no se para` (in much of Latin America that is "doesn't stand up"). Martí's line is "en julio como en enero" (some reprints say junio). Churro says *grathyas*, Mexico *grasyas*.
  Hello is 👋 where people wave (Spanish, German, Mandarin) and 🙏 where they join hands.
- **German read** (2026-12-28): der/die/das is shown in chapter 6 (spoon, fork, knife: one of each), bitte in 4, soft *ch* (ich) in 3, Sie and *Wie geht es Ihnen?*
  in 13. Sounds an English reader would get wrong are split (*hah loh*, *eye neh*, *shry beh*, *fee lykht*); *tsch* is *tch*, because "ch" in the sound game looked
  like the letters ch. möchte is "would like" (the word table says "I want water", the same in every language). The moon song is spelt out in sounds.
- **Mandarin read** (2026-12-28): the tone marks held up. Added what an English reader trips over: two dips (*ní hǎo*) and 不是 in chapter 4, the buzz in 四, 十, 是
  (*shrr*, not *shee*) in 4 and 5, 一 the chameleon, 只 and 两 in 9, no hat = light in 4, *ui* and *ian* in 2 (chapter 1 has no room: 260 words before the first game); 弟弟/妹妹 and Bao's own 包 in 7, 他/她 in 10, 您好 in 13. Pinyin is written with
  the tone a word has alone, except 一 and 不, which are written as said.
- Scene ids: `c<n>game`, `c<n>q1..3`; hubs `maths1`, `tamil2`... No story pieces or secrets yet.
- Tests check each word is taught (`**word** (*sound*)`) before its game asks it, and that all languages teach the same set.
  `tests/browser/lesson-tests.js` plays every scene and game of each lesson's real page.
- **🔊 Say it** (user, 2026-12-31: "when kids learn language it needs to have sound for letters, words so that they know how to pronounce"): `js/say-it.js` with `shared/js/voice.js`. In the chat a taught word is a button (`IdlyWord`, called by
  `chat.js`); in the games 🔊 says what the question already tells, and every answer tapped in the language is said (`IdlySay`). Only a voice inside the device, so nothing is sent; without one the word is plain bold.
  Sanskrit: letters only, in a Hindi voice. Stories stay silent until there is a voice that sounds human (user, 2026-12-31: that was the reason for turning it down); `voice.js` takes the most natural voice a device has. Sounds are still written out. Ask a fluent person to check, and to listen.
- **Sounds a parent can't misread** (user, 2027-01-01: எ "is showing as I", அ "as A"): a lone English letter is read by its name, so letters are *ah, aah, ih, ee, eh, ehh* in Tamil, Hindi and Sanskrit, and ஏ in a Tamil word is *eh* (ஏணி *ehni*, எங்கே *engeh*), never *ae*.
- **French** (user, 2027-01-01: "Also add French"): `fr`, Poori and Baguette, 16 chapters like the others. Poori puffs up and floats to France (the 1783 balloon with a sheep, a duck and a rooster). Its vowels are 7 (é and è too), ç is a consonant,
  `joins` are letter teams. u is *ew*, j is *zh*, on/an are *ohn/ahn* (through the nose), e is *uh*. 14 is La Fontaine's crow and fox in our own six lines, 15 the start of Verlaine's "Le ciel est, par-dessus le toit" (1880), 16 "Jacques a dit". No space before ? and !, as in Canada, so Magic pencil
  never leaves a mark alone. Twelve new shapes in `trace-strokes.md` (à â ç è ê î ô ù û œ, ' and -). Written from general knowledge: a fluent reader's check is welcome.
- Add a language: copy a lesson folder, add rows to `language-words.md` and `language-letters.md`, its code to `quiz-games.js`, its page to `PAGES`.

- **The first minute** (2026-12-28): Science and Maths had 7 taps and about 260 words before the first game. Science now opens with a guess (magic? breath?
  a push?) and sorts things before the water clue; Maths counts trays before the turning trick. `every-lesson.test.js` keeps every lesson's first
  game within 6 taps and 260 words. Prefer a guess or a game early; explain after.

- **Long answers** (2026-12-28): on a small phone about 170 scenes, and the grown-ups' note on every phone, scrolled past their own first line. `chat.js` now
  never scrolls past the start of the newest answer (or the top of its game) and shows "More ↓" while something is hidden under the replies.

- **Nothing lands behind the bars** (2026-12-28): in all 28 Maths and Science games **Next ▶** was cut off by the reply bar after a right answer. `chat.js`
  gives the page `scroll-padding` for its header and reply bar; a game calls `reveal(node)` and it lands between them (tested). The Tab key gains too.

- **Grown-ups' note** (2026-12-28): at most 4 bubbles: what it teaches, how to help, the privacy promises (tested word for word). Author, licence and
  coffee are one tap further, in `about`. It was 6 to 10 bubbles, and mostly the same in every lesson.

## Brand and content (decided by the user)
- **Amuse** is the umbrella brand (header, page title). **Idly** is the guide character.
- IDLY = **Intelligence, Data, Learning & You**. The menu is those four letters, 3 lessons each:
  I: what is AI, where it's used, mistakes jar. D: teach the robot, fair or unfair (bias),
  how Idly sees pictures (pixel grid). L: talk like a chatbot, can AI be wrong, mistakes jar.
  Y: be AI-smart, spot the fake, quiz.
- **Facts that age** (checked 2026-12-28, look again each year): chat memory between chats (ch 2), robotaxis and laundry robots (ch 9), AI laws (ch 10),
  clues in AI pictures (ch 1). `l8friend` (is a chatbot my friend?) follows UNICEF and Common Sense Media: tell a person, keep no secrets.
- **Story** (user, 2026-12-05: "make the AI lesson a story too"): "Idly's Big Brain Adventure". Idly wakes
  up knowing nothing and learns chapter by chapter. Each level is a chapter: hub opens with a
  `📖 **Chapter n: Title**` card (chat.js styles lines starting with 📖) and *italic* narration; each
  quiz ends with a *To be continued…* cliffhanger; `l12grad` ends with **The end.** Copy says
  "chapter", node ids and counter paths still say `level<n>`. Picker labels: `Ch n · Title`.
- **Mix-and-match** (user, 2026-12-05, same engine as Coding: `story.js`): `content/ai/lesson.md` picks the
  weather Idly wakes up to, who sends the Ch 3 letter, the name of Dosai's chatbot cousin (Ch 7-8) and
  Pongal's trip (Ch 10); 81 combinations. Secrets (each ~half of plays, `when: "secretN"`): `l1secret`
  (mistakes jar), `l6secret` (brightest light), `l12secret` (old tiffin), counted as `/level<n>/secret`.
  Graduation `l12grad` offers 3 endings: `l12endSchool`, `l12endStars`, `l12endCafe` (Botty cameo).
- **Levels** (user, 2026-12-05: "slowly increase levels", then "all the way to level 12"). Level 1 =
  the IDLY letters. Each chapter is `content/ai/chapter-NN.md`:
  3 everyday jobs, 4 seeing & hearing, 5 making things, 6 number brains (neural nets), 7 data
  detectives, 8 inside a chatbot, 9 AI that acts (agents, robots), 10 AI and our world, 11 tricky
  questions (ethics, incl. one no-right-answer debate), 12 be a builder (ends at `l12grad`, "AI Master Chef").
  Each level: hub `level<n>` (4 lessons, quiz, All levels, menu), lessons `l<n>*`, `ask()` questions
  (`<id>Yes` starts "Correct!", `<id>No`), 3-question quiz `l<n>q1..3` ending at the next level, and a
  `words` list the tests require in **bold**. Pickers: `levels` -> `levelsA` (2-6) / `levelsB` (7-12),
  from the greeting and the menu. No progress is saved (privacy), so kids pick their level.
- The tiffin gang (`# Characters` in each `lesson.md`, CSS-drawn faces `.face-<id>`): Idly (guide),
  Dosai (word game), Poori (AI can be confidently wrong), Vadai (safety detective, spot the fake),
  Pongal (quizmaster, grown-ups corner). Nodes set `who`; items can override with `{ who, text }`.
- **World food friends** (user, 2026-12-27: "include vegetarian cuisines from multiple countries as characters"): Churro (Spain), Brezel
  (Germany) and Bao (China, mushrooms and cabbage) talk in their language lessons; Taco, Falafel, Onigiri, Injera, Pieróg and Margherita
  visit the maths fair (chapters 10-15, scene `fair`). Every food character is **vegetarian**; name the country and what's inside, no
  stereotypes. A new one needs a row in `# Characters` and `.face-<id>` + `.who-<id>` styles (tested).
- Copy style: quirky, humble, kid-friendly.

## Privacy promise (tested, keep it true)
- Nothing about a child is stored or sent. There is nowhere to type: no inputs, forms or uploads.
- No cookies, localStorage, sessionStorage, IndexedDB, XHR/beacons, or URL/history changes.
- Answers and choices inside lessons never leave the device.
- Visit total (added 2026-12-04, user asked for a blog-style counter): the lessons page footer shows
  "👀 N visits and counting" from one read of `https://amusechat.goatcounter.com/counter/TOTAL.json` by
  `site/js/visits.js` (`credentials: "omit"`, `referrerPolicy: "no-referrer"`, line stays `hidden` if JS
  is off or the read fails). Only that file may call `fetch`, only the lessons page loads it, and only
  that page's CSP has `connect-src` (exactly that URL). Same file as in music.amuse.chat.
- Chapter counts (user chose this 2026-12-05 to see where kids stop): `engine/js/counter.js` sends one
  image request `https://amusechat.goatcounter.com/count?p=<path>` the first time (per page load) a
  chapter is **opened** (`/study/<lesson>/level<n>`), **finished** (`.../level<n>/done`, sent by either
  last quiz answer, so answers never leak) or its puzzle **solved** (`.../level<n>/solved`), plus
  `/study/ai/graduated`. Paths must match `PATH_RX` when the table is built and again when sent.
  It's the only file allowed `Image`/`img.src` (tests enforce); harnesses swap the sender for a recorder.
- Scalable: each lesson's flow exports `COUNT_BASE`, `CHAPTERS` (`{ n, hub, ends, solved }`) and optional
  `COUNT_EXTRA`; counter.js builds its table from that. A new chapter or lesson needs no counter change.
  Puzzle widgets get `{ solved }` from chat.js and call it on a win (counts as `<node>:solved`).
  AI Chapter 1's hub is the letters `menu`, so its "opened" count includes anyone who opens the menu.
- Reading it in GoatCounter: finished ÷ opened per chapter = how many keep going. Totals only, never one
  child's path (on purpose). The grown-ups notes say opens and finishes are counted; keep that true.
- Otherwise the only outbound request is a fixed visit-counter pixel:
  `https://amusechat.goatcounter.com/count?p=<fixed page path>` (no-JS, no cookie, `referrerpolicy="no-referrer"`,
  nothing added to the URL). GoatCounter site `amusechat` (created 2026-12-03 under the user's existing account): the user
  turned off referrer, user agent, screen size, country, region and language, and **kept sessions and
  visitor counts** so it can count unique visitors. GoatCounter does that with a hash of IP + user agent
  and a salt it rotates, held server-side; nothing is stored on the device and no ids go in the URL.
  Don't add GoatCounter's `count.js` snippet: it is third-party JS and sends title, referrer and screen size.
- The Ko-fi link (`https://ko-fi.com/ganapathy`) is the only other external URL, opened only on a tap.
- The CSP enforces this: `default-src 'none'`, `img-src` allows only self, data: and the counter host.

## Stack
- Plain HTML + CSS + first-party scripts, no dependencies. One build step for content only
  (`python3 engine/build.py` from the repo root, stdlib); its output is committed, so the site stays static.
- `site/js/logic.js`: pure game logic (counting classifier, bias demo data, pixel pictures, bigram
  next word). Exported for Node.
- Copy lives in `content/` (see above). Reply labels <= 28 chars, messages <= 240 chars (in every
  story combination), balanced `**bold**`, no raw HTML, never ask a child for personal info.
- `site/js/games.js`: the eight game widgets (teach, words, bias, pixels, neuron, noise, mayI, apples). `engine/js/chat.js` (copied to `site/js/engine/`): renders the chat; exposes
  `window.IdlyChat` (`rich`, `startOver`) for the browser tests only.
- DOM is built with `textContent`/`createElement` only, never HTML strings.

## Tests (run all before pushing)
- `python3 -m unittest discover tests`: static site + privacy checks, plus `test_browser.py`, which
  runs `tests/browser/index.html` in headless Chrome (no deps; `--virtual-time-budget`
  fast-forwards typing delays). Skipped locally without Chrome, required in CI. `CHROME=` overrides;
  `VERBOSE_BROWSER_TESTS=1` lists each in-browser test.
- `node --test tests/`: game logic, both conversations, counter, story picks, mazes, rules, lesson engine.
- `tests/browser/spy.js` wraps every storage/network/history API before the site loads; the last
  browser tests assert it recorded nothing after visiting every node and playing both games.
- On 2026-12-03, 10 deliberately injected bugs (storage write, fetch, tracking image, double tap,
  start-over race, broken link, leaky pixel, asking for a name, NaN maths, HTML injection) were each
  caught by the suites. Repeat that check after big test changes.

## License (user decided 2026-12-05)
- Code: MIT (`LICENSE`). Lessons, stories and characters (Idly, Dosai, Poori, Vadai, Pongal, Botty): CC BY 4.0 (`LICENSE-CONTENT.md`), so reuse needs credit and a link.
- Author name everywhere: **Ganapathy Subramanian Ramachandran** (full name, user's choice). It's in the
  copyright line (lessons page footer; the grown-ups note in both chats), `<meta name="author">` and `<link rel="license">` on every page, and README.
  Tests (`LicenseTests`) keep these in place.

## Hosting
- Part of the **kids.amuse.chat** monorepo (merged 2026-12-05 from `study.amuse.chat`, history kept): served at
  https://kids.amuse.chat/study/. Read the root `CLAUDE.md` first. The root workflow runs this folder's tests,
  then `tools/assemble_site.py` puts `study/site/` at `/study/`. Only `home/CNAME` sets the domain (no CNAME here).
- Licenses, CONTRIBUTING, CONTRIBUTORS and the PR template live at the repo root (tests read them via `REPO`).
- Keep links inside `site/` relative (no leading `/`), so it works under `/study/` (root tests enforce this).
- GoatCounter paths are unchanged (`/study...`), so counts carried over from study.amuse.chat.

## Preview
- `study-amuse` in `ai-lab/.claude/launch.json` (port 8010).
- **A game's answer is always in sight** (2026-12-28): in `shared/js/coding-games.js` "Hmm, not yet!" was below the screen on a small phone, so a tap seemed to do nothing. `say()` now
  brings its line into view, as in the quiz games. `tests/test_narrow.py` plays the recipe and the weather rule at 375x553.
