# study.amuse.chat: learn AI by chatting with Idly

Static site teaching kids (about 8 to 13) how AI works, as a **scripted** chat
(tap-to-reply, no real AI, no backend). Started 2026-12-02. Planned sibling: `stories.amuse.chat`.

## Site layout (decided 2026-12-03: room for future subjects)
- `site/index.html`: "Pick a lesson" page. Its only script is `js/visits.js` (footer visit total). Lesson 1 = AI (live); Maths, Science,
  Coding are "coming soon" cards (not links). Each lesson gets its own folder, e.g. `site/maths/`.
- `site/ai/index.html`: the AI chat (Lesson 1). Shared `styles.css` and `js/` stay at the site root;
  when a second lesson arrives, give it its own flow file rather than growing `flow.js`.
- New pages must be added to `PAGES` in `tests/test_site.py` with their own fixed counter path
  (`/study` for the lessons page, `/study/ai` for the AI chat).

## Lesson 2: Coding (`site/coding/`, added 2026-12-05; user approved a 10-level plan, Levels 1-3 built)
- Same chat engine (`chat.js`) with its own files: `coding-logic.js` (pure: recipe order, robot grid
  `run`/`addStep`/`setRepeat`, puzzles `first` and `loops`), `coding-flow.js` (sets `IdlyFlow`; Dosa
  leads; hubs `code1..3`, lessons `c<n>*`, quizzes `c<n>q1..3`, `WORDS` per level), `coding-games.js`
  (sets `IdlyGames`: `recipe`, `robot`, `robotLoop`). The coding page never loads the AI files.
- Levels: 1 instructions (silly literal robot, dosa recipe), 2 sequences (Botty the robot on a 5x5
  grid, bugs/debugging, shortest path = 5), 3 loops (×2/×3/×4 repeat, best = 2 blocks).
  Planned next: 4 if/else, 5 debugging, 6 variables, 7 functions, 8 events, 9 algorithms, 10 build it.
  Add a chapter: nodes in `coding-flow.js`, bump `LAST_LEVEL`, add it to `menu` (counting follows
  automatically from `CHAPTERS`; a puzzle widget should call `opts.solved()` on a win).
- **Mix-and-match** (user, 2026-12-05: "create the story dynamically… more puzzling"; chose pieces we
  write over a real AI, to keep the scripted/safe and on-device promises): `site/js/story.js` picks a
  cast (Idly/Vada/Pongal + occasion), obstacles (tiffin towers/sleeping cats/pickle jars) and place
  (garden/rooftop/market street) per play from `STORY` in `coding-flow.js`, and fills `{placeholders}`
  (also in labels and `who: "{face}"`). `STORY.chance` hides each of 3 secrets in ~half of plays;
  replies with `when: "secretN"` show only then (dashed chip). Forks: `c2fork` (stove/shelf), endings
  `c3endDance/Song/Fire`. Mazes are generated per card (`makeMaze`, `solve`, 🔀 New maze); the secret
  tunnel is a 6x6 loops maze. Secrets found are counted as `/study/coding/level<n>/secret`.
  Tests check all 27 story combinations (length, placeholders), 900 generated mazes, and fixed stories
  in the browser (`IdlyChat.startOver(story)`, seeded `window.IdlyRandom`).
- Tests: `tests/coding.test.js` (Node) and `tests/browser/coding.html` + `coding-tests.js` (Chrome).

## Brand and content (decided by the user)
- **Amuse** is the umbrella brand (header, page title). **Idly** is the guide character.
- IDLY = **Intelligence, Data, Learning & You**. The menu is those four letters, 3 lessons each:
  I: what is AI, where it's used, mistakes jar. D: teach the robot, fair or unfair (bias),
  how Idly sees pictures (pixel grid). L: talk like a chatbot, can AI be wrong, mistakes jar.
  Y: be AI-smart, spot the fake, quiz.
- **Story** (user, 2026-12-05: "make the AI lesson a story too"): "Idly's Big Brain Adventure". Idly wakes
  up knowing nothing and learns chapter by chapter. Each level is a chapter: hub opens with a
  `📖 **Chapter n: Title**` card (chat.js styles lines starting with 📖) and *italic* narration; each
  quiz ends with a *To be continued…* cliffhanger; `l12grad` ends with **The end.** Copy says
  "chapter", node ids and counter paths still say `level<n>`. Picker labels: `Ch n · Title`.
- **Mix-and-match** (user, 2026-12-05, same engine as Coding: `story.js`): `STORY` in `flow.js` picks the
  weather Idly wakes up to, who sends the Ch 3 letter, the name of Dosa's chatbot cousin (Ch 7-8) and
  Pongal's trip (Ch 10); 81 combinations. Secrets (each ~half of plays, `when: "secretN"`): `l1secret`
  (mistakes jar), `l6secret` (brightest light), `l12secret` (old tiffin), counted as `/level<n>/secret`.
  Graduation `l12grad` offers 3 endings: `l12endSchool`, `l12endStars`, `l12endCafe` (Botty cameo).
- **Levels** (user, 2026-12-05: "slowly increase levels", then "all the way to level 12"). Level 1 =
  the IDLY letters. Level 2 (`level2`, `l2*`) is in `flow.js`. Levels 3 to 12 are data in
  `site/js/levels.js` (loaded before `flow.js`, merged into `FLOW`; it throws on duplicate ids):
  3 everyday jobs, 4 seeing & hearing, 5 making things, 6 number brains (neural nets), 7 data
  detectives, 8 inside a chatbot, 9 AI that acts (agents, robots), 10 AI and our world, 11 tricky
  questions (ethics, incl. one no-right-answer debate), 12 be a builder (ends at `l12grad`, "AI Master Chef").
  Each level: hub `level<n>` (4 lessons, quiz, All levels, menu), lessons `l<n>*`, `ask()` questions
  (`<id>Yes` starts "Correct!", `<id>No`), 3-question quiz `l<n>q1..3` ending at the next level, and a
  `words` list the tests require in **bold**. Pickers: `levels` -> `levelsA` (2-6) / `levelsB` (7-12),
  from the greeting and the menu. No progress is saved (privacy), so kids pick their level.
- The tiffin gang (`CHARACTERS` in flow.js, CSS-drawn faces `.face-<id>`): Idly (guide),
  Dosa (word game), Poori (AI can be confidently wrong), Vada (safety detective, spot the fake),
  Pongal (quizmaster, grown-ups corner). Nodes set `who`; items can override with `{ who, text }`.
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
- Chapter counts (user chose this 2026-12-05 to see where kids stop): `site/js/counter.js` sends one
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
- Plain HTML + CSS + first-party scripts, no build step, no dependencies.
- `site/js/logic.js`: pure game logic (counting classifier, bias demo data, pixel pictures, bigram
  next word). Exported for Node.
- `site/js/flow.js`: the whole conversation as data. Edit copy here. Reply labels <= 28 chars,
  messages <= 240 chars, balanced `**bold**`, no raw HTML, never ask a child for personal info.
- `site/js/games.js`: the four game widgets (teach, words, bias, pixels). `site/js/chat.js`: renders the chat; exposes
  `window.IdlyChat` (`rich`, `startOver`) for the browser tests only.
- DOM is built with `textContent`/`createElement` only, never HTML strings.

## Tests (run all before pushing)
- `python3 -m unittest discover tests`: static site + privacy checks, plus `test_browser.py`, which
  runs `tests/browser/index.html` in headless Chrome (no deps; `--virtual-time-budget`
  fast-forwards typing delays). Skipped locally without Chrome, required in CI. `CHROME=` overrides;
  `VERBOSE_BROWSER_TESTS=1` lists each in-browser test.
- `node --test tests/app.test.js tests/visits.test.js`: game logic, conversation-graph corner cases, visit total.
- `tests/browser/spy.js` wraps every storage/network/history API before the site loads; the last
  browser tests assert it recorded nothing after visiting every node and playing both games.
- On 2026-12-03, 10 deliberately injected bugs (storage write, fetch, tracking image, double tap,
  start-over race, broken link, leaky pixel, asking for a name, NaN maths, HTML injection) were each
  caught by the suites. Repeat that check after big test changes.

## License (user decided 2026-12-05)
- Code: MIT (`LICENSE`). Lessons, stories and characters (Idly, Dosa, Poori, Vada, Pongal, Botty): CC BY 4.0 (`LICENSE-CONTENT.md`), so reuse needs credit and a link.
- Author name everywhere: **Ganapathy Subramanian Ramachandran** (full name, user's choice). It's in the
  copyright line (lessons page footer; the grown-ups note in both chats), `<meta name="author">` and `<link rel="license">` on every page, and README.
  Tests (`LicenseTests`) keep these in place.

## Hosting
- GitHub Pages via `.github/workflows/pages.yml` (all tests, then publishes `site/`). `site/CNAME`.
- DNS: `amuse.chat` is a Route 53 hosted zone (`Z008145038PYZ8CH2EH8V`) in the user's AWS account.
  `study` should be a CNAME to `ganapathys-ramachandran.github.io`. Change DNS only after the user
  approves the exact record.

## Preview
- `study-amuse` in `ai-lab/.claude/launch.json` (port 8010).
