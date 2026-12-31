# kids.amuse.chat

Free, playful learning for kids (no ages shown on the site; user, 2026-12-06: "just say kids"): no sign-up, no ads, nothing about a child stored or
sent. One repo, one GitHub Pages site, one domain. Created 2026-12-05 by merging the `study.amuse.chat`
and `music.amuse.chat` repos (full history kept) at the user's request.

**Core principles** (user, 2026-12-27: "it's a chat… don't deviate from core principles of keeping it fun for kids or their parents who
teach them"). Check every new thing against these: it's a **chat**, with a story and a joke, never a textbook page; it's **fun first**, short
and gentle, and a wrong answer is never scolded; it helps the **parent** sitting beside the child (clear sounds, reasons, things to try
together); private, free, no ads.

## Layout
| Folder | Published at | Notes |
|---|---|---|
| `home/` | `/` | Home page (no JS; the corners, then "What kind of moment is it?" links for parents), `404.html`, `styles.css`, and `CNAME` (the only one: `kids.amuse.chat`) |
| `study/` | `/study/` | Story lessons; read `study/CLAUDE.md`. Stories are Markdown in `study/content/` |
| `music/` | `/music/` | The instrument; read `music/CLAUDE.md` |
| `games/` | `/games/` | 20 games (2026-12-13: + Magic pencil tracing), each once, by category; levels are Beginner/Intermediate/Advanced; read `games/CLAUDE.md` |
| `shared/js/` | | Code used by more than one part (listed in each part's `shared.txt`, copied by `engine/build.py`) |
| `stories/` | `/stories/` | Picture-book stories in English and Tamil (sacred stories, fables, proverbs, Tenali Raman); read `stories/CLAUDE.md` |
| `fun/` | `/fun/` | 15 small chats: jokes, riddles, trivia, whys, twisters, story maker, kitchen, feelings, festivals, screen-off games, experiments… (user, 2026-12-27); read `fun/CLAUDE.md` |
| `art/` | `/art/` | Art studio: draw pad (mirror, kaleidoscope, stickers, save PNG), colouring pages and join the dots; read `art/CLAUDE.md` |
| `engine/` | | Shared story-chat engine + `build.py` (Markdown -> data, pages, cards). Read `engine/README.md` |
| `tools/assemble_site.py` | | Builds `_site/` from the parts (CI only; `_site/` is ignored) |
| `tests/` | | Home page + assembled-site checks (`python3 -m unittest discover tests` from the root) |

- Each part keeps its own `site/`, tests and relative links. Licenses (MIT code, CC BY 4.0 content),
  CONTRIBUTING, CONTRIBUTORS, PR template and the secrets scan (`.github/scripts/secrets_audit.py`) are at the root.
- CI (`.github/workflows/pages.yml`): secrets scan, then root + study + music tests (incl. headless Chrome),
  then assemble and deploy. Pushing to `main` deploys.
- **Project checks** (user, 2026-12-27: "modular for anyone to submit… some sort of discipline or checks, if some checks are missing flag
  then"): `tools/check_project.py`, first CI step in `test`. Errors block a PR; warnings ask a person. Every table needs rules
  (`<part>/content/rules.json`) or a test; every part needs tests, notes, CI, SECTIONS and docs. `tests/test_check_project.py` breaks each on purpose.
- **🎆 New Year ball drop** (user, 2026-12-31: "happy new years with ball drop every hour"): `home/js/newyear.js`, a card on the home page that shows itself from an hour before
  Kiritimati's midnight to an hour after American Samoa's, every year, and is hidden the rest of the time. One place an hour, and Chennai on the half hour. Tests: `tests/newyear.test.js`.
- **🎲 Quick game** (user, 2026-12-31): `home/js/quickgame.js`, one of five tiny games by chance on the home page, in the ball drop's place whenever that is hidden. No clock,
  no losing, nothing stored. The same file is in the amuse.chat repo: change both. Tests: `tests/quickgame.test.js`.
- Privacy promises are the same everywhere: see each part's CLAUDE.md. The home page has four scripts (`js/newyear.js` and `js/quickgame.js`, above; `js/visits.js`, the
  visit total, and `js/updated.js`: "Last updated" under What's new, stamped by `tools/assemble_site.py` at publishing, 2026-12-30) and one counter pixel (`p=/`). Every page except the two chat pages shows "👀 N visits and counting"
  from `shared/js/visits.js` (identical copies in home, study, music and games; tests check). GoatCounter site `amusechat`; paths `/`, `/study...`, `/music` unchanged.

## Modular layout (user, 2026-12-05: "make kids.amuse.chat modular before games")
- Engine code lives once in `engine/js/` and is copied into each part's `site/js/engine/` by
  `python3 engine/build.py` (checked by `--check` in CI). Parts with lessons have `content/site.md`.
- Study is organised by subject: `study/content/<subject>/subject.md` + `<subject>/<lesson>/`. Lesson
  pages, data and the lessons-page cards are generated; game scripts are plug-ins listed per lesson.
- `study/tests/every-lesson.test.js` checks every lesson automatically (graph, lengths in every story
  combination, speakers, widgets, questions, secrets, chapter words, counter).
- Games corner built 2026-12-05 (15 games incl. the arcade batch: Dosai Dash, Tiffin Tumble, Snack Slice, Snakes & Ladders). Stories built 2026-12-06 (user: "audio book sort of thing starting from panchatantra"). Chess added 2026-12-06 (16 games).
- Autonomous run 2026-12-07 (user: "run in auto mode for next 18 hours and build and push new things"): Thiruvilaiyadal done,
  📅 Proverb of the day (31), Panchatantra 13, Mahabharata 8, Little Stories of the Gods 7, Tenali Raman 5, Coding
  chapters 5-10, தமிழ் letter train, 4 colouring pages, 5 songs; story pictures made on the Mac (mflux, see stories/CLAUDE.md).
- **Sections bar** (user, 2026-12-13: "when i'm within study, i should go back to some other section"): Home, Study, Games,
  Stories, Fun, Art, Music on every section's first page and inside every lesson. Written once in `engine/build.py` (`SECTIONS`),
  filled between `<!-- sections -->` markers; its styles are the same block in each part's `styles.css` (tested).
- 2026-12-13: Study gained Maths, Science (9 chapters each since 2026-12-14; both 15 now) and a Tamil, Hindi, Sanskrit, Spanish, German and Mandarin school (15 each, as Elementary/Middle/High, since 2026-12-27, see study/CLAUDE.md); 10 more proverbs
  (32-41, pictures drawn on the Mac the same day); colouring pages come alive.
- **Letters of our own** (user, 2026-12-27, photo: "Tamil is not rendering in Tesla"; approved the download): that browser has no Tamil font, so
  `home/fonts/` has Noto Sans for Tamil and Devanagari, and for just the Chinese characters we use (`han.txt`), as "Amuse Letters" in the
  stylesheets of every part that shows them (not Music or Art, which promise or need no fonts). `unicode-range` means a page fetches only
  what it shows. `tools/letter_fonts.py` checks and `--fetch`es; `tests/fonts.test.js` opens the files. New Chinese characters: `--fetch`.
- **Big screens** (loop round 5, 2026-12-28): from 992 px wide (a car, a tablet on its side) letters are 19% bigger, by one block repeated in every part's
  `styles.css` (tested; not Music). Colouring, the Draw pad and Magic pencil put the picture beside its buttons. Look at 1180x820 and 1366x650 after a layout change.
  Small screens: `tests/test_narrow.py` opens every page 320 px wide; none may slide sideways (Tamil words are long). It uses wide
  letters, as on Linux and some phones; and no word may stick out of its card, because GitHub's letters and emoji are wider still (that stopped a ship, 2026-12-28; the test now stretches a Mac's emoji to match). The header's narrow block is the same in every part (tested).
- **Wide letters in the tests** (2026-12-31): GitHub's letters are wider than a Mac's, and two updates were stopped by something that fitted here. Every browser test page loads `engine/wide-letters.css` after the real styles
  (tested in `tests/test_wide_letters.py`), so a new test page needs that line too. It is never published.
- **Test browsers** (2026-12-28): Chrome sometimes hangs while starting on a busy computer. `engine/headless.py` starts it for every suite: 100 seconds, then one
  more try if it never answered. A page that answers with failing tests is never tried again.
- **Home page** (2026-12-28): corners two in a row on a phone, three from 40rem, in the sections bar's order (tested), so "What kind of moment is it?" is near
  the top. Keep each corner's description to about ten words. Twelve moments since the same day, so no row is left half empty (keep it a multiple of four).
- **✨ What's new** (user, 2026-12-29): on the home page, last, with a small link at the top. Written in `whats-new.md` (root), filled in by `engine/build.py`. Add a row there with every
  new story, game or activity (not repairs; a story once it has its picture; an even number of rows). No JavaScript, nothing stored.
- **Keyboard and screen readers** (2026-12-28): a pressed button that goes away or is switched off must hand its focus on, or the next Tab starts at the top of the
  page. A click by key has no `detail`; only then is the focus moved (chats: the first new reply; games and the cards inside the lessons: `shared/js/keep-place.js`; stories: Back or Next).
  Only the line of words is `aria-live`, never the section round a game or picture (all tested). A board of squares is one stop
  for Tab, with arrow keys inside (`boardKeys` in `games-ui.js`: use it for any new board). Drawing and tracing need a finger or mouse.
  Going up with Shift+Tab, the button you reach must not hide behind the sticky header: `:focus-visible` has a `scroll-margin-top` in every part (2026-12-29, tested).
- **Finger-sized** (2026-12-28): the colours in Art, the small "← back" links and the beat maker's squares answer to a finger at least 30 px tall and 22 px wide on a phone, even where
  they look smaller (`test_a_finger_can_hit_it` in `tests/test_narrow.py`). The beat maker shows two rows of eight on a narrow phone. A bigger touch area must never cover the button beside it.
- **Big letters** (2026-12-29): a phone whose letters are set to 150% or 200% (many grandparents'). `rem` follows that setting, in media queries too, so `max-width: 18rem`
  and `14rem` rules are only for them, never for an ordinary phone. The header scrolls away from 150% up. `tests/test_big_letters.py` opens ten kinds of page both ways, with letters as wide as GitHub's and some phones' (`WIDE` in `tests/test_narrow.py`; without them it passed on a Mac and stopped the 14:34 ship: any new test that measures a page needs them). Use `min(13rem, 100%)` for a column's smallest width.
- **Weight** (measured 2026-12-28, compressed): a story page is at most 130 KB, nearly all its picture; Magic pencil 97 KB, a lesson 66 KB, the bookshelf 32 KB
  (its 180 covers are `loading="lazy"`), everything else under 40 KB. Nothing needed slimming; keep it so.
- Colours: text needs 4.5 to 1 against its background, in light and dark mode (`tests/test_contrast.py` checks each stylesheet's named colours).
- **On paper** (2026-12-28): dark colours are `@media screen and (prefers-color-scheme: dark)`, so paper is always black on white (tested). A story prints whole,
  with its picture, the lesson and the question, without buttons or answers (two sheets); a colouring page, Join the dots and a tracing sheet take one sheet each.
- **Two fingers, or a resting palm** (2026-12-29): anything drawn or dragged follows `e.pointerId`, never "some finger is down". On the Draw pad and in the lessons every finger draws its own
  line; in Magic pencil the first touch to move is the finger and the others are a palm (`resting` in trace.js).
- **Sound after a locked screen** (2026-12-29): an iPhone leaves the sound "interrupted", not "suspended"; the next note or drum wakes it from any state but running or closed (`tests/sound-again.test.js`).
- **A page left open overnight** (2026-12-29): whatever goes by the date (proverb of the day, tonight's story, Today's fun) looks at it again on `visibilitychange`; the Puzzle of the day looks when it is tapped.
- **Quick taps** (2026-12-29): an iPhone takes two quick taps as "zoom in", so every part's links and buttons are `touch-action: manipulation` (`tests/test_quick_taps.py`). Pinching to zoom is never switched off, on a story page either (`pan-y pinch-zoom`; zoomed in, a swipe slides instead of turning the page). Only what is drawn on or dragged is `none`.
  Nor do quick taps or a long press pick out the words on a button or a game's board (`user-select: none`; a new board joins the list at the end of `games/site/styles.css`). Stories, chats and rules can still be selected, to copy or look up.
- **A translated page** (2026-12-29): a family may let the browser translate a page. Code never reads a button's words to decide what it does (keep a variable or `data-name`), and letters to
  spell or a word of the language being learnt are `translate: false` (tested in the games' browser tests and `study/tests/test_site.py`). Everything else may be translated.
- **Patchy connection** (2026-12-29): a story needs no script. A game, chat, lesson or art page whose script never arrives stays an empty box; after six seconds its stylesheet
  says so and suggests loading the page again (`tests/test_patient.py`). A new empty box needs the same rule.
- **Colour blindness** (2026-12-29; about 1 boy in 12): never tell anything by colour alone. All games were looked at as with red-green colour blindness: drums have names, a tapped colour says
  its name, Magic pencil's green dot has its number, and a clash in Sudoku has a wavy line as well as red (tested).
- **High contrast mode** (2026-12-29; Windows and some browsers swap a page's colours for a few strong ones): words and buttons follow it, but where the colour is the thing itself
  (the tiffin gang's faces, paint pots, game boards, falling blocks, piano keys) the last rule of that part's `styles.css` keeps ours. Add a new board or palette there; `tests/test_high_contrast.py` compares the main ones.
- In dark mode a colour that changes must never meet one that doesn't (white words on `--good`, `--fg` on a pale spot): `tests/test_contrast.py` finds them.
- **Dark emoji in the dark** (2026-12-29): 👣 🐾 🌑 🎶 🐜 and a black cat all but vanished on a dark card. An element that holds only emoji (`.page .art`, `.who`, `.quiz-emoji`, `.abc-picture`,
  the picture beside Magic pencil's words) gets a thin light edge in dark mode (tested). Add a new one to its rule at the end of that part's `styles.css`.
- **Old phones and emoji** (2026-12-29): a phone shows an empty box for emoji newer than itself, so none here came after 2020 (`tests/test_old_phones.py`): 🌸 not the lotus of 2021, 🐴 not the donkey of 2022, and 🐦 for a crow (the black bird of 2022 falls apart into 🐦 and ⬛).
- **Old browsers** (2026-12-29): everything works from about the end of 2020 (Chrome 86, Safari 14). `tests/test_older_browsers.py` refuses newer functions (`.at()`, `Object.hasOwn`…), `svh` without a `vh` before it,
  `:has()` in a list with other selectors, and `color-mix()` without a plain colour in the `@supports not` block at the end of the stylesheet.
- Dark mode: a card with a fixed pale background must also fix its text colour, or use a token (user, 2026-12-14: the stories'
  lesson card "is not visible").
- Ads: none, ever. CSP + tests block any outside script; `main` has branch protection (PRs need the
  `test` and `secrets` checks; the owner can still push directly; no force-push or deletion).

## Private notes stay private (2026-12-28)
- This repo is public. Never commit account or infrastructure ids, DNS details, home folder paths, email addresses or anything else private, not even in notes like this one.
  They go in `CLAUDE.local.md` or `TODO.local.md`, which git ignores. `check_private` in `tools/check_project.py` (the first step of every build) refuses the usual kinds.
- Changing DNS, creating or deleting repos, and anything that costs money needs the owner's approval first.
- Commit with a GitHub no-reply email.
