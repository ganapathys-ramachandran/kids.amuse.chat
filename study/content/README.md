# Writing the stories

Every word kids read in a lesson lives here, in Markdown. The code in `site/js/` only plays it.

```
content/
  ai/          Lesson 1: Idly's Big Brain Adventure
    lesson.md        settings, characters, story pieces, secrets, shared scenes
    chapter-01.md    one file per chapter
    …
  coding/      Lesson 2: Botty's Big Day
    lesson.md
    chapter-01.md …
  maths/, science/, languages/    Lessons 3 to 7
  data/        tables of words and things for the quiz games
```

After editing, rebuild and test (no installs needed):

```bash
python3 engine/build.py              # from the repo root: lesson data, lesson pages and cards (don't edit those by hand)
python3 -m unittest discover tests
node --test tests/
```

CI fails if you forget to rebuild, and the builder stops with a clear message if something is off
(a reply to a scene that doesn't exist, an unknown speaker, a `{placeholder}` that isn't a story
piece, and so on).

## Scenes

A scene is one step of the chat: some messages, then the buttons a child can tap.

```markdown
## c4if @dosa

Coders have a trick for choices. It's called **if**. 🤔

@vada: Detective Vadai here. Clue: it's raining! 🕵️

- 🚦 If the light is green, go. Else, wait.
- 🎮 If you press jump, the character jumps.

{{widget ifElse}}

→ [Help Botty choose](#c4ifQ)
→ [🌬️ What's that whoosh?](#c4secret) when secret4
→ [Chapter 4 start](#code4)
```

- `## sceneId` starts a scene. Add `@speaker` to say who talks (otherwise the lesson's narrator).
  `@{face}` means "the friend this play's story is about" (a story piece).
- **One message per line**, with a blank line between messages. Keep each under 240 characters.
- `*italic*` and `**bold**` work. Introduce new words in **bold**.
- `@speaker: text` is one message from someone else.
- A block of `- ` lines is a list in one bubble.
- `{{widget name}}` shows a game card (the names are in `widgets:` in `lesson.md`).
  `{{kofi}}` shows the Ko-fi link (only in the grown-ups note).
- `→ [label](#sceneId)` lines come **last**: the buttons. Labels are at most 28 characters.
  Add `when secretN` to show that button only in plays where that secret is hidden.
- A line starting with `📖` is shown as a storybook chapter title card.
- Text before the first `## ` heading is a note for people editing the file; kids never see it.

## Questions

A question is three scenes: the question, a right answer `…Yes` that starts with **Correct!**, and a
wrong answer `…No`. Both answers continue to the same buttons.

## Chapter files

Each `chapter-NN.md` starts with settings:

```markdown
---
chapter: 4
title: The weather wobble
hub: code4                 # where the chapter starts (counted as "opened")
ends: c4q3Yes | c4q3No     # the quiz's last answers (counted as "finished")
solved: c4rule             # the chapter's puzzle (counted when it's won)
secrets: c4secret          # secret scenes (counted when found)
words: if | else | condition   # new words this chapter teaches, in **bold** somewhere
---
```

The counting is described for grown-ups in the lesson's grown-ups note: only these fixed events are
ever counted, never answers or anything a child chooses.

## Story pieces and secrets (lesson.md)

Every play picks one row from each table under `# Story pieces`, and fills `{column}` anywhere in
the scenes. Every row of a table must fill in the same columns. Under `# Secrets`, each secret has a
chance (0.5 = shows in about half of plays).

## Rules that keep the site safe for kids

- Never ask a child for personal information (name, age, school, address, photos…).
- The story is scripted: everything a child sees is written and reviewed here.
- Keep it quirky, humble and kind.
