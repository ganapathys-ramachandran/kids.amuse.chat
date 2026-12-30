---
chapter: 2
title: Hot and cold
hub: level2
ends: l2quiz4Yes | l2quiz4No
solved: l2hotWin
words: weights | loss | overfitting | tokens | context window | prompt | server
---

## level2

📖 **Chapter 2: Hot and cold**

*Idly made a mistake. Then another. Then a really big one.* 🙈 "How do I get better?"

Let's find out how AI improves, how chatbots read, and how to use AI like a pro. 🌶️

→ [How AI learns from oops](#l2loss)
→ [Memorise or understand?](#l2exam)
→ [How chatbots read words](#l2tokens)
→ [Ask AI better questions](#l2prompt1)
→ [Where do my words go?](#l2privacy)
→ [Chapter 2 quiz](#l2quiz1)
→ [Show me the menu](#menu)

## l2loss

How does AI actually *get better*? It plays a giant game of **hot and cold**. 🔥🧊

- 1️⃣ **Guess:** make a guess, like "this is a cat".
- 2️⃣ **Check:** compare it with the right answer.
- 3️⃣ **Nudge:** tweak its numbers a tiny bit, so the next guess is closer.
- 🔁 **Repeat**, millions of times!

Want to try being my teacher?

→ [Play hot and cold](#l2hot1)
→ [Chapter 2 start](#level2)

## l2hot1

I'm guessing how many idlis fit in a tiffin box. The real answer is **12**, but pretend I don't know. 🤫

My first guess: **4**. Which way should I nudge?

→ [Higher! 🔥](#l2hot2)
→ [Lower! 🧊](#l2hot1Oops)

## l2hot1Oops

Hmm, 4 is already less than 12. Going lower would make me *more* wrong! 🙈

→ [Try again](#l2hot1)

## l2hot2

Okay, higher! My next guess: **20**. 🤔

→ [Higher! 🔥](#l2hot2Oops)
→ [Lower! 🧊](#l2hot3)

## l2hot2Oops

Hmm, 20 is already more than 12. Going higher would take me further away! 🙈

→ [Try again](#l2hot2)

## l2hot3

Closer! My guess: **13**. I'm only 1 away now. How big a nudge?

→ [Way, way lower!](#l2hot3Oops)
→ [A teeny bit lower](#l2hotWin)

## l2hot3Oops

Careful! I'm only 1 away. A giant jump would zoom right past 12. Near the answer, **small nudges** work best.

→ [Try again](#l2hot3)

## l2hotWin

**12!** 🎉 Guess, check, nudge… you just trained me!

Real AI does this with millions of numbers called **weights**. The score for "how wrong was I?" is called the **loss**.

Training means nudging the weights again and again until the loss is tiny. And near the answer, small nudges work best, just like you saw.

→ [Memorise or understand?](#l2exam)
→ [Chapter 2 start](#level2)
→ [Show me the menu](#menu)

## l2exam @pongal

Story time! 📚 Two students get the same practice test before a big exam.

- 🦜 **Parrot** memorises every answer: "Q1 is B, Q2 is C…"
- 🦉 **Owl** learns *why* each answer is right.

On exam day, all the questions are **new**. Who does better?

→ [Parrot!](#l2examParrot)
→ [Owl!](#l2examOwl)

## l2examOwl @pongal

Correct! ✅ Owl understood the pattern, so new questions are no problem. 🦉

→ [How is AI like that?](#l2overfit)

## l2examParrot @pongal

Not quite! Parrot only knows the old questions. New ones? Total panic. 🦜💦 Owl understood the pattern, so Owl wins.

→ [How is AI like that?](#l2overfit)

## l2overfit

AI can be a parrot too! When it memorises its examples instead of learning the pattern, that's called **overfitting**.

That's why AI is always tested on examples it has **never seen**, like the lion in my teaching game. 🦁

More examples, and more *different* examples, help an AI become an owl. 🦉

→ [How chatbots read words](#l2tokens)
→ [Chapter 2 start](#level2)
→ [Show me the menu](#menu)

## l2tokens @dosa

Dosai again! 🥞 In Chapter 1 I said chatbots write one word at a time. Tiny fib: they use **tokens**.

A token is a chunk of text. Common words are one token. Long or rare words get chopped into pieces, a bit like this:

- 🍰 **cake** → cake
- 🤯 **unbelievable** → un · believ · able
- 🦖 **dinosaurs** → din · osaurs

Each token becomes a **number**, because computers only do maths. Then the chatbot guesses the next token, again and again.

→ [Do chatbots remember?](#l2context)
→ [Chapter 2 start](#level2)

## l2context @dosa

Only a bit! A chatbot can look back at a limited number of tokens. That's its **context window**, like a short-term memory. 🧠

In a very long chat, it can lose track of what you said at the start.

But some apps also keep **notes about you** from one chat to the next. That can be handy, or a bit nosy! A grown-up can look at the notes in the settings, and switch them off. 🔒

@idly: So if a chatbot "forgets" something, it isn't being rude. It's just a full plate! 🍽️

→ [Ask AI better questions](#l2prompt1)
→ [Chapter 2 start](#level2)
→ [Show me the menu](#menu)

## l2prompt1

What you type into an AI is called a **prompt**. Better prompts get better answers! Let's practise. ✍️

**Round 1:** you want help with a science project on volcanoes. 🌋

- 🅰️ "volcano"
- 🅱️ "Explain how volcanoes erupt, in 3 simple steps for a kid."

→ [Prompt A](#l2prompt1No)
→ [Prompt B](#l2prompt1Yes)

## l2prompt1Yes

Correct! ✅ B says **what** you want, **how** you want it, and **who** it's for. "volcano" could mean anything!

→ [Round 2](#l2prompt2)

## l2prompt1No

Not quite! "volcano" is so short, the AI has to guess what you want. B says **what** you want, **how**, and **who** it's for.

→ [Round 2](#l2prompt2)

## l2prompt2

**Round 2:** you're stuck on a maths problem. 🧮

- 🅰️ "Just give me the answer."
- 🅱️ "Give me a hint, but let me solve it myself."

→ [Prompt A](#l2prompt2No)
→ [Prompt B](#l2prompt2Yes)

## l2prompt2Yes

Correct! ✅ A hint makes your brain do the workout. That's using AI to **learn**, not to copy. 💪

→ [Prompt tips, please](#l2promptTips)

## l2prompt2No

Not quite! Copying the answer means your brain skips its workout. Asking for a hint keeps **you** in charge. 💪

→ [Prompt tips, please](#l2promptTips)

## l2promptTips

My prompt recipe: 🍳

- 🎯 **Be clear:** say exactly what you want.
- 🧒 **Say who it's for:** "explain it for a kid".
- 📋 **Ask for a shape:** "in 3 steps" or "as a list".
- 🔒 **No secrets:** never put your name, address or school in a prompt.

@poori: And even a perfect prompt can get a puffed-up wrong answer. Always double-check! 🎈

→ [Where do my words go?](#l2privacy)
→ [Chapter 2 start](#level2)
→ [Show me the menu](#menu)

## l2privacy @vada

Good question, detective! 🕵️ When you type into a real AI app, your words travel to a big computer far away, called a **server**, to get the answer. 📡

Some apps **keep** what you type, and might use it to train their next AI. So a secret typed once might not stay secret.

That's why rule number one is **keep secrets secret**. Use AI apps with a grown-up who has checked the settings.

Psst… this site isn't a real AI. Your answers here never leave your device. 🔍

→ [Chapter 2 quiz](#l2quiz1)
→ [Try it at home 🏠](#l2home)
→ [Chapter 2 start](#level2)
→ [Show me the menu](#menu)

## l2home @idly

🏠 **Do it together:** hide a spoon and play hot and cold. Far away? Take big steps. Very close? Tiny ones. That's just how AI finds the answer. Then swap, so everybody gets to hide it. 🥄

→ [Chapter 2 quiz](#l2quiz1)
→ [All chapters](#levels)

## l2quiz1 @pongal

Chapter 2 quiz! 🥣 Four questions, no rush.

Question 1 of 4: an AI made a wrong guess while training. **What does it do next?**

→ [Gives up and cries](#l2quiz1No)
→ [Nudges its weights](#l2quiz1Yes)

## l2quiz1Yes @pongal

Correct! ✅ Guess, check, nudge, repeat. That's training.

→ [Next question](#l2quiz2)

## l2quiz1No @pongal

Not quite! AI has no feelings to cry with. 😄 It nudges its weights so the next guess is a little better.

→ [Next question](#l2quiz2)

## l2quiz2 @pongal

Question 2 of 4: **An AI that memorised its examples will be great at brand-new ones.** True or false?

→ [True](#l2quiz2No)
→ [False](#l2quiz2Yes)

## l2quiz2Yes @pongal

Correct! ✅ Memorising is the parrot problem, called **overfitting**. 🦜 Understanding the pattern is what works on new things.

→ [Next question](#l2quiz3)

## l2quiz2No @pongal

Not quite! That's the parrot problem, called **overfitting**. 🦜 Memorising doesn't help with new questions.

→ [Next question](#l2quiz3)

## l2quiz3 @pongal

Question 3 of 4: chatbots read text in small chunks. **What are they called?**

→ [Crumbs](#l2quiz3No)
→ [Tokens](#l2quiz3Yes)

## l2quiz3Yes @pongal

Correct! ✅ Tokens. Each one becomes a number, and the chatbot guesses the next one.

@dosa: Unrolled perfectly! 🥞

→ [Last question](#l2quiz4)

## l2quiz3No @pongal

Not quite! Crumbs are for snacks like us. 😄 Chatbots read **tokens**.

→ [Last question](#l2quiz4)

## l2quiz4 @pongal

Last one! An AI app asks which school you go to, *very* nicely. **Should you tell it?**

→ [It asked nicely…](#l2quiz4No)
→ [Nope, that's a secret](#l2quiz4Yes)

## l2quiz4Yes @pongal

Correct! ✅ Asking nicely doesn't make it safe. Your words may be kept on a server.

@vada: Case closed! 🕵️

You finished **Chapter 2**! 🏅

*Next morning, a letter slid under the door. It said: "Dear Idly…"* 📬 To be continued…

→ [Go to Chapter 3 ▶](#level3)
→ [Chapter 2 start](#level2)
→ [Show me the menu](#menu)

## l2quiz4No @pongal

Not quite! Asking nicely doesn't make it safe. Your words may be kept on a server, so keep secrets secret.

@vada: Tell a grown-up if an app asks for personal stuff. 🕵️

Still, you finished **Chapter 2**! 🏅

*Next morning, a letter slid under the door. It said: "Dear Idly…"* 📬 To be continued…

→ [Go to Chapter 3 ▶](#level3)
→ [Chapter 2 start](#level2)
→ [Show me the menu](#menu)
