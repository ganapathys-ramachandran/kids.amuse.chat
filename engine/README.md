# The Amuse story engine

The shared engine for every chat-style story on kids.amuse.chat: Study's lessons today, and Stories
and Games next. Stories are **Markdown** (data); the engine is **code**; the two never mix.

```
engine/
  js/lesson.js      turns a lesson's data into the conversation the chat plays
  js/chat.js        shows the chat: typing dots, bubbles, reply buttons, game cards
  js/story.js       mix-and-match: picks story pieces and hidden secrets for each play
  js/counter.js     counts chapters opened / finished / solved / secrets found (fixed paths only)
  templates/lesson.html   the page every lesson gets
  build.py          Markdown -> data, pages and cards (stdlib only)
  tests/            the engine's own tests
```

## How a part uses it

A part is a folder like `study/` with a `content/site.md` (brand, author, license, counter host,
Ko-fi link, icon) and subjects:

```
study/content/
  site.md
  ai/subject.md                 name, order (and `soon:` text if it has no lessons yet)
  ai/idly/lesson.md             the lesson: page + card settings, characters, story pieces, secrets
  ai/idly/chapter-01.md …       one chapter each
  maths/subject.md              no lessons yet: shows a "Coming soon" card
```

`python3 engine/build.py` (from the repo root) then writes, for every part:

- `site/js/content-<lesson>.js`: the lesson as data (JSON in a fixed loader, no code)
- `site/<page>/index.html`: the lesson's page, from `templates/lesson.html`
- the lesson cards in `site/index.html` (between the `lessons` markers), in subject order
- `site/js/engine/*.js`: copies of `engine/js/`, so each part's `site/` works on its own

Everything generated is committed. `python3 engine/build.py --check` fails if anything is stale, and CI
runs it, so a forgotten rebuild can't go live.

## Games are plug-ins

A lesson lists the game scripts it needs in `lesson.md` (`games: coding-logic.js | coding-games.js`),
and the widgets it uses (`widgets: robot | ifElse`). A game script adds functions to
`window.IdlyGames`; the chat calls `IdlyGames[name]({ solved, story, rand })` for a `{{widget name}}`
line and the game calls `solved()` when it's won. A story-only lesson needs no game scripts at all.

## Adding things

- **A chapter**: a new `chapter-NN.md`, linked from the lesson's menu; rebuild.
- **A lesson**: a new folder in a subject with `lesson.md` and chapters; rebuild. It gets its page,
  card, counting and the shared checks in `study/tests/every-lesson.test.js` automatically.
- **A subject**: a new folder with `subject.md`; it shows as "Coming soon" until it has a lesson.

How to write scenes: `study/content/README.md`.

## Promises the engine keeps

No storage, no network except the fixed counter paths, nothing a child chooses ever leaves the
device, DOM built with `textContent` only. Each part's tests check these on the built site.

## Tests

```bash
python3 engine/build.py --check
node --test engine/tests/
```
