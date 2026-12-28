# kids.amuse.chat/fun: silly jokes and trivia

Added 2026-12-27 (user: "have silly jokes as another section", "also like trivia's", "it could be a good chat").
Read the root `CLAUDE.md` first (core principles). Served at https://kids.amuse.chat/fun/.

- `/fun/jokes/` and `/fun/trivia/` are **chats**: food friends talk in bubbles, the child taps replies. `js/fun-chat.js` draws the chat,
  `js/jokes.js` and `js/trivia.js` run the talk, `js/fun-logic.js` is pure (dealing without repeats, joke steps, shuffled answers).
- Jokes and questions are tables: `content/data/jokes.md`, `content/data/trivia.md` -> `site/js/data-*.js` by `engine/build.py`.
  Kind jokes only (never about looks, countries, families or being clever). Trivia: only facts that are easy to check and won't change soon.
- For the parent beside the child: "🙋 My turn!" (tell a joke aloud) and "🙋 Ask a grown-up" (read the question out).
- A wrong guess is never scolded; you can keep guessing. Nothing is kept, stored or sent.
- Faces in `site/styles.css` are copied from Study; a test keeps them the same. A new teller needs a face there and a name in `fun-chat.js`.
- Tests: `python3 -m unittest discover tests` (static, privacy, browser) and `node --test tests/fun.test.js`.
