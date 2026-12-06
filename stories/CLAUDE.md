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

## Reading aloud like a storyteller (user, 2026-12-06: "not human touch… ups and downs and be slow")
- Slow narrator (rate 0.85, 🐢 0.68), pauses (part 220 ms, sentence 650, page 1500), questions rise,
  exclamations lift, whispers ("whispered", கிசுகிசு) go soft and slow; gentle pitch ups and downs.
- Character voices: story front matter `voices: monkey=squeaky | crocodile=low` (squeaky/high/low/deep).
  `script()` works out who says each quote per paragraph: the name right after the quote ("said the
  monkey", "என்றது குரங்கு"), else the character most recently mentioned ("they"/அவை/அவர்கள் = a group;
  he/she/அது = one); a quote split by "she said," keeps its speaker. Checked line by line for all stories.
- Prefers "Enhanced/Premium/Natural" on-device voices; a tip tells grown-ups how to add one.
- A truly human voice would mean recorded narration (offered to the user as a next step).

## Languages (user, 2026-12-06: "tamil, english, for other languages ppl can write a github MR")
- English is the original (`NN-story.md`); a translation is `NN-story.<code>.md` with the same pages
  (tested: same pictures), plus `book.<code>.md`. UI words: `content/stories/languages.md` (one column per
  language). Pages: `/stories/<book>/<story>/<code>/` (counter path the same), `<html lang>` set, 🌐 links
  between languages, and the index shows "தமிழில் படிக்க" links. Reading aloud picks an on-device voice
  for the page's language only (never an English voice for Tamil text).
- Tamil retellings were written by Claude: ask a fluent reader to check them. How to add a language:
  CONTRIBUTING.md.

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
