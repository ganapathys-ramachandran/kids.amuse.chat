# Contributing to Amuse music

Thanks for wanting to make it better! Suggestions and fixes are welcome as pull requests on
[GitHub](https://github.com/ganapathys-ramachandran/music.amuse.chat). Not sure where to start? [Open an issue](https://github.com/ganapathys-ramachandran/music.amuse.chat/issues) and describe your idea.

## Ideas

- Fix a typo or a confusing tip.
- Suggest a new sound, knob, drum or tip.
- Make it easier to use: screen readers, small phones, keyboard users.
- Report a bug: what you played, what you expected, and what happened.

## Add an instrument (or invent one)

Every instrument and drum lives in [`site/js/instruments.js`](site/js/instruments.js). Add one entry
and you're done: the picker, keyboard, loop, lessons and tests pick it up by themselves.

```js
{
  id: "wobbler", family: "original", name: "Wobbler",
  about: "Made up for Amuse. Two waves a tiny bit out of tune, so every note wobbles like jelly.",
  voice(v) {
    v.filter({ type: "lowpass", hz: 4 * v.f, q: 3 });
    v.tone("square", v.f, { level: 0.3 });
    v.tone("square", v.f, { level: 0.3, detune: 14 });
    v.envelope({ attack: 0.02, sustain: 0.8 });
  },
},
```

- `voice(v)` describes one note with a small toolkit (listed at the top of the file): `tone`, `fm`,
  `noise`, `filter` (one filter, or a bank for vowel sounds) and `envelope`. It never touches Web Audio
  directly, so the engine can keep every sound safe for small ears (limits, a soft-clip, max 12 notes).
- Families: `classic`, `india` or `original` ("Amuse originals", sounds that don't exist anywhere
  else). A drum is the same idea with `hit(h)`, `h.ring` and `h.burst`; each kit needs four drums on keys 1 to 4.
- `node --test tests/` runs `problems()` and plays every recipe with a pretend toolkit, so a typo or a
  wild number fails before it reaches anyone's ears.

## The rules this site keeps (please keep them too)

This site is for kids (about 8 to 13), so a few promises are tested and must stay true:

- **Nothing is recorded, stored or sent.** No microphone, no audio files, no inputs, no storage,
  no new network requests. Every sound is synthesized with the Web Audio API.
- Keep the copy quirky, humble and kind.

## Before you send a pull request

1. Run all the tests (no installs needed):
   ```bash
   python3 -m unittest discover tests
   node --test tests/
   ```
   The browser tests need Chrome; they're skipped locally without it and always run in CI.
2. Add yourself to [`CONTRIBUTORS.md`](CONTRIBUTORS.md), in the same pull request.
3. Fill in the short checklist in the pull request template.

## License of your contribution

By sending a pull request you agree that your contribution is shared under the same licenses as the
project: code under [MIT](LICENSE), and page text and design under [CC BY 4.0](LICENSE-CONTENT.md).
You'll be credited in [`CONTRIBUTORS.md`](CONTRIBUTORS.md).

## Be kind

Be friendly and patient in issues and reviews. Never post personal information about anyone,
especially children.
