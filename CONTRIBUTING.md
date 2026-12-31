# Contributing to Amuse

Thanks for wanting to make it better! Suggestions and fixes are welcome as pull requests on
[GitHub](https://github.com/ganapathys-ramachandran/kids.amuse.chat). Not sure where to start? [Open an issue](https://github.com/ganapathys-ramachandran/kids.amuse.chat/issues) and describe your idea.

## What's where

| Folder | Live at | What |
|---|---|---|
| `home/` | [kids.amuse.chat](https://kids.amuse.chat) | The home page: pick Study, Music or Stories |
| `study/` | [kids.amuse.chat/study](https://kids.amuse.chat/study/) | Story lessons (AI, coding, maths, science, languages). Stories are Markdown in `study/content/` |
| `games/` | [kids.amuse.chat/games](https://kids.amuse.chat/games/) | Little games. Spot the AI rounds are Markdown in `games/content/data/` |
| `fun/` | [kids.amuse.chat/fun](https://kids.amuse.chat/fun/) | Small chats: jokes, riddles, trivia, twisters, a story maker, recipes, feelings, festivals, screen-off games, experiments. Every word is in a table in `fun/content/data/` |
| `art/` | [kids.amuse.chat/art](https://kids.amuse.chat/art/) | Draw pad, flip book and colouring pages. New colouring pages go in `art/site/js/scenes.js`, new drawing ideas in `art/site/js/ideas.js` |
| `stories/` | [kids.amuse.chat/stories](https://kids.amuse.chat/stories/) | Stories to read or hear. Each story is one Markdown file in `stories/content/stories/<book>/`: retell it in your own words (see `shelf.md`) |
| `music/` | [kids.amuse.chat/music](https://kids.amuse.chat/music/) | A little instrument in the browser |

## Ideas

- Fix a typo, a confusing sentence, or a fact that's wrong.
- Write a new chapter, puzzle, secret or ending. Lesson stories are Markdown files in
  `study/content/`: see [study/content/README.md](study/content/README.md). No coding needed.
- Suggest a new sound, knob, drum or tip for Music.
- Make it easier to use: screen readers, small phones, keyboard users.
- Report a bug: what you tapped or played, what you expected, and what happened.

## Add a joke, a trivia question or a riddle (no coding, 5 minutes)

1. Open the table in `fun/content/data/`: `jokes.md`, `trivia.md`, `riddles.md`, `rather.md`, `twisters.md`, `fibs.md`,
   `story-pieces.md`, `kitchen.md`, `feelings.md`, `festivals.md`, `screenoff.md`, `tryit.md`, `shadows.md`, `magic.md` or `wiggle.md`. A new animal for Guess my animal is one row in `animals.md`.
2. Add a row. A new `kind`, `topic` or `lang` becomes a button by itself: a few `🎬 Movies` rows made the Movies topic.
3. Run `python3 engine/build.py` and `python3 tools/check_project.py`. The second one tells you, line by line, what to fix.

## Tell everybody: What's new

When something new for a child goes in, add a row at the top of `whats-new.md` and run `python3 engine/build.py`: it shows on the home page.
The newest four show; keep twelve at most. A story waits for its picture first.

## Add a whole new chat (still no coding)

Say you want one about movies, where a friend explains step by step how a film is made:

1. Write `fun/content/data/movies.md`, with the same columns as `kitchen.md`: one `hello` row (put any safety rule here), your topics, and a `bye` row.
2. Add a row to `fun/content/chats.md` with `guide` as its script. That makes the page and its card.
3. Add `movies` to `fun/content/rules.json` (copy the line for `kitchen`). The checks insist on it.

It's tested in a real browser without you writing a test. A chat that works in a new way needs a small script in
`fun/site/js/` (look at `rather.js`, the shortest one) and a test for it.

New Chinese characters anywhere? Run `python3 tools/letter_fonts.py --fetch`, so they also show on screens without a Chinese font.
Tamil and Hindi letters need nothing.

## Add a colouring page

Every picture is one entry in [`art/site/js/scenes.js`](art/site/js/scenes.js): a button label, a group, and its shapes from back to
front (circles, ellipses, boxes, paths and stars on a 300 by 300 page). Copy an entry, change it, and open `art/site/colour/`. Its button
appears by itself, and the tests check it stays on the page, can be finished, and has at least two parts that move at the end. Draw it
yourself: no logos, no characters from films or shows.

## Add a story, or a whole language

Every story is one Markdown file in `stories/content/stories/<book>/`. Drop a file in and it appears:

- `06-four-friends.md` is an English story; `06-four-friends.ta.md` is Tamil; `06-four-friends.hi.md` is Hindi,
  and so on (any language code). The number sets the order; the name after it is the story's address.
- A story can be in any mix of languages: Tamil only is fine, and translations don't need the same pages.
- Inside: front matter (`title`, `emoji`, `summary`, `moral`), then one `## 🌳🐒` line per page (the page's
  picture, emoji only) with a few short sentences under it. Retell old stories in your own words.
- Optional `ask:` in the front matter is one question for the child and the grown-up to talk about, with no right answer.
  In a sacred story, ask about the child's own life. Without it (or a riddle, or a picture) the project check leaves a friendly note, not an error.
- Optional `bedtime: yes` (in one language is enough) adds the story to 🌙 A story for tonight: only calm ones with a warm ending, no danger or fights.
- Optional `riddle:`, `hint:` and `answer:` (all three together) ask about the story itself. The answer is **one short word** from the story;
  the riddle and hint must not contain it. It appears after the lesson, and as a page in Magic pencil's 📚 Stories book to trace and write.
  If a test says a letter isn't in `games/content/data/trace-strokes.md`, pick another word or ask us to draw it.
- Optional `colour: monkeyride` links the story to its colouring picture, named in `art/site/js/scenes.js`; add `story: "book/story"` to that picture
  so it links back. Put the line in every language file of the story.
- A **new language** works straight away: it gets its own bookshelf and a place in the 🌐 menu. Until someone
  adds a column for it to `stories/content/stories/languages.md`, its buttons use English words; add
  `language: हिन्दी` to the front matter so the menu shows its name. Optional `book.<code>.md` gives the
  book's title and blurb in that language.
- A **new book** is a folder with a `book.md` (title, emoji, order, blurb, and `category:` from
  `stories/content/stories/categories.md`, like `itihasas`, `puranas` or `fables`). Sacred stories are told with care:
  gently, respectfully, and true to the tradition (please say which telling you followed).
- Run `python3 engine/build.py`, then the stories tests (below). Please keep stories gentle and sentences short.

## The rules this site keeps (please keep them too)

This site is for kids, so a few promises are tested and must stay true:

- **Nothing about a child is stored or sent.** No inputs or forms, no cookies or storage, no new
  network requests. The only requests are the visit counters (and Study's fixed chapter counts in
  `engine/js/counter.js`); don't add others. Music never uses the microphone or audio files.
- **Scripted, not a real AI.** Every line a child sees is written and reviewed.
- **Never ask a child for personal information**, and keep the copy quirky, humble and kind.

## Before you send a pull request

1. Rebuild the pages, then check your work: `python3 engine/build.py`, then `python3 tools/check_project.py`. On your pull
   request the same checks run by themselves and write beside the line what's missing: words that are too long or unkind, a
   table without rules, code without a test, a test that never runs. Errors must be fixed; warnings are for a person to look at.
2. Run the tests for what you changed (no installs needed):
   ```bash
   python3 -m unittest discover tests                         # home page and the published site
   (cd study && python3 -m unittest discover tests && node --test tests/)
   (cd games && python3 -m unittest discover tests && node --test tests/)
   (cd stories && python3 -m unittest discover tests && node --test tests/reader.test.js)
   (cd art && python3 -m unittest discover tests && node --test tests/art.test.js)
   (cd fun && python3 -m unittest discover tests && node --test tests/fun.test.js)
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
