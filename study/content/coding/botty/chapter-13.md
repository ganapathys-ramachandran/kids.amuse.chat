---
chapter: 13
title: The big recipe book
hub: code13
ends: c13q3Yes | c13q3No
solved: c13find
secrets: c13secret
words: sorted | half | binary search
---

## code13 @dosa

📖 **Chapter 13: The big recipe book**

After the party, {friend} had one more wish: mango payasam! 🥭 The recipe is in Grandma's book. It has 1,000 pages, from A to Z.

Botty opened page 1. Apples. Page 2. Apples again. Page 3… At bedtime it had got to *beans*. 🥱

→ [Is there a quicker way? ▶](#c13a)
→ [Chapter 13 quiz](#c13q1)
→ [Show me the menu](#menu)

## c13a @vada

Look, the pages are **sorted**: they're in ABC order. 🕵️ So don't start at the front. Open the book in the *middle*!

It says *lemons*. M comes after L. So mango can't be in the front part. That's 500 pages you never have to look at!

→ [And then? ▶](#c13b)
→ [Chapter 13 start](#code13)

## c13b @vada

Then do it again! Open what's left in the middle. Every look throws away **half** of the pages: 1,000, 500, 250, 125… After ten looks, only one page is left. 🤯

Coders call this trick **binary search**.

→ [Find the page ▶](#c13find)
→ [Try it at home 🏠](#c13home)
→ [Chapter 13 start](#code13)

## c13find @dosa

Your turn! 📖 The pages are in ABC order, but they're all closed. Tap one to open it. How few looks do you need?

{{widget findGame}}

→ [What happens next? ▶](#c13end)
→ [🌍 A very long line?](#c13secret) when secret13
→ [Chapter 13 start](#code13)
→ [More games 🎮](#games3)

## c13secret @vada

*Vadai tapped his nose.* Imagine everybody on Earth in one line, in ABC order. That's more than 8 billion people! 🌍

How many looks would Botty need to find *you*? Only 33. Every look sends half of the line home.

🔍 *Secret 13 of 13 found! Found them all? You're a true Tiffin Town explorer.*

→ [What happens next? ▶](#c13end)
→ [Chapter 13 start](#code13)

## c13end @dosa

*Ten looks later: MANGO PAYASAM!* 🥭 Botty stirred, {friend} tasted, and everybody got a bowl.

"And who wrote this one?" asked {friend}. At the bottom of the page stood, in tiny letters: *Grandma, and a small helper called Botty.* 💛 **The end… for now!**

→ [Chapter 13 quiz](#c13q1)
→ [Try it at home 🏠](#c13home)
→ [Chapter 13 start](#code13)
→ [Show me the menu](#menu)

## c13home @dosa

🏠 **Do it together:** think of a number from 1 to 100. The other one guesses, and you only say *higher* or *lower*. If they always guess the middle, seven guesses are enough!

Got a thick dictionary? Find *mango* in it. Who needs fewer looks?

→ [Find the page ▶](#c13find)
→ [Chapter 13 start](#code13)

## c13q1 @pongal

Book quiz! 🥣 I'm thinking of a number from 1 to 100, and I'll say higher or lower. What's the best first guess?

→ [50](#c13q1Yes)
→ [1](#c13q1No)

## c13q1Yes @pongal

Correct! ✅ Whatever I say, half of the numbers are gone.

→ [Next question](#c13q2)

## c13q1No @pongal

You might be lucky! But if it isn't 1, there are still 99 left. With 50, half of them are gone at once.

→ [Next question](#c13q2)

## c13q2 @pongal

Poori dropped the book, and now the pages are all mixed up. Does the middle trick still work?

→ [No, not any more](#c13q2Yes)
→ [Yes, it always works](#c13q2No)

## c13q2Yes @pongal

Correct! ✅ It only works when things are in order. So thank you to everybody who tidies up.

→ [Last question](#c13q3)

## c13q2No @pongal

I wish it did! But if the pages are mixed up, mango could be anywhere. First sort them, then search.

→ [Last question](#c13q3)

## c13q3 @pongal

Grandma's book has 1,000 pages. How many looks does the middle trick need?

→ [About 10](#c13q3Yes)
→ [About 500](#c13q3No)

## c13q3Yes @pongal

Correct! ✅ And for 2,000 pages? Only one look more!

You finished **Chapter 13**, the last one! 🏆 You're a real Tiffin Town coder. Play again: the story and puzzles change every time.

→ [Chapter 13 start](#code13)
→ [Show me the menu](#menu)

## c13q3No @pongal

It sounds like that many! But halve 1,000 again and again, and after about 10 times there's only one page left.

You finished **Chapter 13**, the last one! 🏆 You're a real Tiffin Town coder. Play again: the story and puzzles change every time.

→ [Chapter 13 start](#code13)
→ [Show me the menu](#menu)
