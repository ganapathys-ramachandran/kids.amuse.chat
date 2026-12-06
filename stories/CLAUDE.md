# kids.amuse.chat/stories: stories to read or hear

Added 2026-12-06 (user: "lets start with stories audio book sort of thing starting from panchatantra").
Served at https://kids.amuse.chat/stories/. Read the root `CLAUDE.md` first. Copy style: warm, simple, kid-friendly.

## How it works
- Stories are Markdown, never code: `content/stories/shelf.md` (page settings), one folder per book
  (`book.md`: title, emoji, order, blurb) and one file per story, `NN-story-name.md` (front matter: title,
  emoji, summary, moral). Each `## ` heading starts a page; the heading is that page's picture (emoji only).
- `python3 engine/build.py` (repo root) writes `site/<book>/<story>/index.html` (from
  `engine/templates/story.html`) and the story cards in `site/index.html` between the `stories` markers.
  The whole story is in the HTML, so it reads fine without JavaScript (and every story has its own link and counter).
- `site/js/reader.js` turns that into a picture book: one page at a time (◀ ▶, swipe, arrow keys), and
  🔊 Read to me: the Web Speech API reads sentence by sentence, lighting each one up, and turns pages by itself.
  🐢 Slower. Pause stops at once. The moral is the last page.

## Privacy (tested)
- Reading aloud uses only voices with `localService` (on the device), so the story text never goes to a
  speech server. No on-device English voice: the button hides and a note says "let's read it together".
- No storage, no inputs. One counter pixel per page (`/stories`, `/stories/<book>/<story>`) and the shared
  visit total (`js/shared/visits.js`).

## Stories so far (Panchatantra, retold in our own words)
1. The Monkey and the Crocodile 2. The Clever Rabbit and the Lion 3. The Talkative Tortoise
4. The Crows and the Snake 5. The Blue Jackal. Ideas next: more Panchatantra (The Lion and the Mouse is
Aesop, not Panchatantra; try The Brahmin and the Mongoose, The Four Friends and the Hunter), then Hindu
mythology for kids (Ganesha and the race around the world, Krishna and the butter, Prahlada), Akbar–Birbal,
Tenali Rama. Keep them gentle (tests ban scary words) and sentences short (max 30 words; < 700 words a story).

## Tests
- `python3 -m unittest discover tests`: static + privacy checks for every page, story Markdown rules, the
  builder refusing broken stories, and `test_browser.py`: a real story page in headless Chrome with a fake
  voice (reads every sentence in order, pause, on-device voices only, no-voice fallback, privacy spy).
- `node --test tests/reader.test.js`: sentence splitting and voice picking.
