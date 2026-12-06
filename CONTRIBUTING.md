# Contributing to Amuse Study

Thanks for wanting to make it better! Suggestions and fixes are welcome as pull requests on
[GitHub](https://github.com/ganapathys-ramachandran/study.amuse.chat). Not sure where to start? [Open an issue](https://github.com/ganapathys-ramachandran/study.amuse.chat/issues) and describe your idea.

## Ideas

- Fix a typo, a confusing sentence, or a fact that's wrong.
- Suggest or write a new chapter, puzzle, secret or ending. Stories are Markdown files in `content/`:
  see [content/README.md](content/README.md) for the format. No coding needed for story changes.
- Make it easier to use: screen readers, small phones, keyboard users.
- Report a bug: what you tapped, what you expected, and what happened.

## The rules this site keeps (please keep them too)

This site is for kids (about 8 to 13), so a few promises are tested and must stay true:

- **Nothing about a child is stored or sent.** No inputs or forms, no cookies or storage, no new
  network requests. The only requests are the visit counter and the fixed chapter counts in
  `site/js/counter.js`; don't add others.
- **Scripted, not a real AI.** Every line a child sees is written and reviewed in the flow files.
- **Never ask a child for personal information**, and keep the copy quirky, humble and kind.
- Copy limits: messages ≤ 240 characters, reply labels ≤ 28 (the tests check).

## Before you send a pull request

1. If you changed anything in `content/`, rebuild the lesson data: `python3 tools/build_content.py`.
2. Run all the tests (no installs needed):
   ```bash
   python3 -m unittest discover tests
   node --test tests/
   ```
   The browser tests need Chrome; they're skipped locally without it and always run in CI.
3. Add yourself to [`CONTRIBUTORS.md`](CONTRIBUTORS.md), in the same pull request.
4. Fill in the short checklist in the pull request template.

## License of your contribution

By sending a pull request you agree that your contribution is shared under the same licenses as the
project: code under [MIT](LICENSE), and lessons, stories and characters under [CC BY 4.0](LICENSE-CONTENT.md).
You'll be credited in [`CONTRIBUTORS.md`](CONTRIBUTORS.md).

## Be kind

Be friendly and patient in issues and reviews. Never post personal information about anyone,
especially children.
