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

## Brand and content (decided by the user)
- **Amuse** is the umbrella brand (header, page title). **Idly** is the guide character.
- IDLY = **Intelligence, Data, Learning & You**. The menu is those four letters, 3 lessons each:
  I: what is AI, where it's used, mistakes jar. D: teach the robot, fair or unfair (bias),
  how Idly sees pictures (pixel grid). L: talk like a chatbot, can AI be wrong, mistakes jar.
  Y: be AI-smart, spot the fake, quiz.
- **Levels** (added 2026-12-05, user: "let's slowly increase levels"): Level 1 = the IDLY letters
  above. Level 2 (`level2` hub, node ids `l2*`, "a bit harder"): guess-check-nudge + hot-and-cold game
  (weights, loss, small nudges), parrot vs owl (overfitting), tokens + context window, better prompts
  (2 rounds + recipe), where your words go (server, apps may keep text), 4-question quiz. Reached from
  the greeting ("I've done Level 1!"), the menu, and the end of the Level 1 quiz. Level 3 is "still
  cooking"; add it as `level3`/`l3*` the same way, one level at a time. Tests keep each level self-contained.
- The tiffin gang (`CHARACTERS` in flow.js, CSS-drawn faces `.face-<id>`): Idly (guide),
  Dosa (word game), Poori (AI can be confidently wrong), Vada (safety detective, spot the fake),
  Pongal (quizmaster, grown-ups corner). Nodes set `who`; items can override with `{ who, text }`.
- Copy style: quirky, humble, kid-friendly.

## Privacy promise (tested, keep it true)
- Nothing about a child is stored or sent. There is nowhere to type: no inputs, forms or uploads.
- No cookies, localStorage, sessionStorage, IndexedDB, XHR/beacons, or URL/history changes.
- Visit total (added 2026-12-04, user asked for a blog-style counter): the lessons page footer shows
  "👀 N visits and counting" from one read of `https://amusechat.goatcounter.com/counter/TOTAL.json` by
  `site/js/visits.js` (`credentials: "omit"`, `referrerPolicy: "no-referrer"`, line stays `hidden` if JS
  is off or the read fails). Only that file may call `fetch`, only the lessons page loads it, and only
  that page's CSP has `connect-src` (exactly that URL). Same file as in music.amuse.chat.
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

## Hosting
- GitHub Pages via `.github/workflows/pages.yml` (all tests, then publishes `site/`). `site/CNAME`.
- DNS: `amuse.chat` is a Route 53 hosted zone (`Z008145038PYZ8CH2EH8V`) in the user's AWS account.
  `study` should be a CNAME to `ganapathys-ramachandran.github.io`. Change DNS only after the user
  approves the exact record.

## Preview
- `study-amuse` in `ai-lab/.claude/launch.json` (port 8010).
