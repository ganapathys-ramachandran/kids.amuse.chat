# Contributing to Amuse

Thanks for wanting to make it better! Suggestions and fixes are welcome as pull requests on
[GitHub](https://github.com/ganapathys-ramachandran/kids.amuse.chat). Not sure where to start? [Open an issue](https://github.com/ganapathys-ramachandran/kids.amuse.chat/issues) and describe your idea.

## What's where

| Folder | Live at | What |
|---|---|---|
| `home/` | [kids.amuse.chat](https://kids.amuse.chat) | The home page: pick Study, Music or Stories |
| `study/` | [kids.amuse.chat/study](https://kids.amuse.chat/study/) | Story lessons (AI, Coding). Stories are Markdown in `study/content/` |
| `games/` | [kids.amuse.chat/games](https://kids.amuse.chat/games/) | Little games. Spot the AI rounds are Markdown in `games/content/data/` |
| `art/` | [kids.amuse.chat/art](https://kids.amuse.chat/art/) | Draw pad and colouring pages. New colouring pages are shape data in `art/site/js/art-logic.js` |
| `stories/` | [kids.amuse.chat/stories](https://kids.amuse.chat/stories/) | Stories to read or hear. Each story is one Markdown file in `stories/content/stories/<book>/`: retell it in your own words (see `shelf.md`) |
| `music/` | [kids.amuse.chat/music](https://kids.amuse.chat/music/) | A little instrument in the browser |

## Ideas

- Fix a typo, a confusing sentence, or a fact that's wrong.
- Write a new chapter, puzzle, secret or ending. Lesson stories are Markdown files in
  `study/content/`: see [study/content/README.md](study/content/README.md). No coding needed.
- Suggest a new sound, knob, drum or tip for Music.
- Make it easier to use: screen readers, small phones, keyboard users.
- Report a bug: what you tapped or played, what you expected, and what happened.

## Add a story, or a whole language

Stories are plain Markdown in `stories/content/stories/<book>/`. English is the original; Tamil sits next
to it (`01-monkey-and-crocodile.ta.md`). To bring the stories to **your language** (Hindi, Telugu,
Kannada, Malayalam, Bengali, …), one pull request is enough:

1. In `stories/content/stories/languages.md`, add a column with your language code (like `hi`) and
   translate each row (the buttons and little phrases on a story page).
2. Add `book.<code>.md` (the book's title and blurb) and one `NN-story.<code>.md` per story you translate:
   the same pages (the `## 🌳🐒` picture lines) as the English story, in your own words.
3. Optional: `voices: monkey=squeaky | lion=deep` in the front matter, using the characters' names in
   your language, so each character sounds different when the story is read aloud.
4. Run `python3 engine/build.py`, then the stories tests (below). Your pages appear at
   `/stories/<book>/<story>/<code>/`, with a link to switch languages.

Reading aloud uses the device's own voice for that language, if it has one; otherwise the page simply
asks to read it together. Please keep stories gentle and sentences short.

## The rules this site keeps (please keep them too)

This site is for kids, so a few promises are tested and must stay true:

- **Nothing about a child is stored or sent.** No inputs or forms, no cookies or storage, no new
  network requests. The only requests are the visit counters (and Study's fixed chapter counts in
  `engine/js/counter.js`); don't add others. Music never uses the microphone or audio files.
- **Scripted, not a real AI.** Every line a child sees is written and reviewed.
- **Never ask a child for personal information**, and keep the copy quirky, humble and kind.

## Before you send a pull request

1. If you changed `study/content/`, rebuild the lesson data: `python3 engine/build.py`.
2. Run the tests for what you changed (no installs needed):
   ```bash
   python3 -m unittest discover tests                         # home page and the published site
   (cd study && python3 -m unittest discover tests && node --test tests/)
   (cd games && python3 -m unittest discover tests && node --test tests/)
   (cd stories && python3 -m unittest discover tests && node --test tests/reader.test.js)
   (cd art && python3 -m unittest discover tests && node --test tests/art.test.js)
   (cd music && python3 -m unittest discover tests && node --test tests/)
   ```
   The browser tests need Chrome; they're skipped locally without it and always run in CI.
3. Add yourself to [`CONTRIBUTORS.md`](CONTRIBUTORS.md), in the same pull request.
4. Fill in the short checklist in the pull request template.

## License of your contribution

By sending a pull request you agree that your contribution is shared under the same licenses as the
project: code under [MIT](LICENSE), and content under [CC BY 4.0](LICENSE-CONTENT.md).
You'll be credited in [`CONTRIBUTORS.md`](CONTRIBUTORS.md).

## Be kind

Be friendly and patient in issues and reviews. Never post personal information about anyone,
especially children.
