---
groups: Laugh | Think | Together
---

# The Fun chats

One row is one chat: `engine/build.py` makes its page (`site/<id>/`, from `engine/templates/fun.html`) and its card on the Fun page.
`script` is a file in `site/js/`, `tables` are files in `content/data/` (separated by spaces). To add a step-by-step chat with **no code**,
write a table like `content/data/kitchen.md`, add a row here with `guide` as the script, and add the table's rules to `content/rules.json`.

| id | group | icon | name | card | go | description | script | tables | note |
|---|---|---|---|---|---|---|---|---|---|
| today | Laugh | 📅 | Today's fun | One joke, one riddle and one question, new every day. | What's today's? → | A joke, a riddle and a trivia question for kids, new every day, told as a chat. | today | jokes riddles trivia | Everybody gets the same three today, and three new ones tomorrow. |
| jokes | Laugh | 🤪 | Silly jokes | Knock, knock! Jokes about food, animals and school, and a turn for you to tell one. | Make me laugh → | Knock, knock! Silly, kind jokes for kids about food, animals and school, told as a chat. | jokes | jokes | The jokes are all written down ahead of time; no AI is making them up as you go. |
| twisters | Laugh | 👅 | Tongue twisters | Six languages to trip over. Slowly, then fast, then it's the grown-up's turn. | Twist my tongue → | Tongue twisters for kids in English, Tamil, Hindi, Spanish, German and Mandarin, with how to say them. | twisters | twisters | Do you speak one of these languages? Corrections and new ones are very welcome on GitHub. |
| rather | Laugh | 🙃 | Would you rather? | Fly like a crow, or swim like a fish? Every answer is right. | Hmm, let me think → | Silly would-you-rather questions for kids and the whole family, told as a chat. | rather | rather | There are no wrong answers here, only strange ones. |
| riddles | Think | 🤔 | Riddles | What has hands, but can't clap? Guess out loud, with a hint if you want one. | Riddle me → | Easy riddles for kids with hints, to guess out loud together. | riddles | riddles | Guess out loud: there's nothing to type here. |
| trivia | Think | 🧠 | Trivia | Which animal has three hearts? Strange but true, with Vadai. Try to beat a grown-up! | Ask me → | Strange but true: a trivia chat for kids about animals, space, food, the world, movies and your body. | trivia | trivia | Spotted a mistake? Corrections are very welcome on GitHub. |
| fib | Think | 🕵️ | Spot the fib | Vadai says three things. One is made up. Which one? | I'll catch you → | Two truths and a fib: a chat for kids about things many people believe, and what's really true. | fib | fibs | A good question for everything you hear: how do we know? |
| story | Together | 📖 | Make a story | You choose the hero, the place and the trouble. The story is different every time. | Once upon a time → | Make your own story: kids pick the hero, the place and the trouble, and read it out loud. | story | story-pieces story-plans | Your story is not saved anywhere. Tell it to somebody, and it's yours for ever. |
| kitchen | Together | 🥣 | Kitchen corner | Easy vegetarian things to make with a grown-up: idlis, tacos, onigiri, pizza, hummus and more. | Wash your hands → | Easy vegetarian recipes for kids to make with a grown-up, one step at a time, told by the food itself. | guide | kitchen | For grown-ups: please stay in the kitchen the whole time, do the 🧑‍🍳 steps yourself, and check for allergies first. |
| feelings | Together | 💛 | Feelings | Cross, worried, shy or very happy? Pongal has time for you. | Sit with me → | A short, gentle chat for kids about feeling cross, worried, sad, shy, scared or happy. | guide | feelings | For grown-ups: these are small things to try together, not medical advice. If you're worried about your child, talk to your doctor. What your child taps isn't stored or sent. |
| festivals | Together | 🎊 | Festivals | Ten festivals, from Pongal, Holi and Eid to Vesak and Christmas: a story and something to make. | Let's visit → | Festivals from round the world for kids: how to say hello, why people celebrate, and something to make. | guide | festivals | Does your family do it differently? We'd love to hear: suggest a change on GitHub. |
| screenoff | Together | 🔋 | Screen off! | Games for the car, the table, a rainy day or a long queue. Read one, then put me away. | Let's play → | Easy family games with no screen and nothing to buy: for the car, the table, a rainy day, a queue, a walk or bedtime. | guide | screenoff | For grown-ups: if you're driving, let somebody else hold the screen and read. |
| tryit | Together | 🔬 | Try it! | Running pepper, dancing raisins, a floating egg: small experiments from the kitchen. | Guess first → | Easy kitchen-table experiments for kids and a grown-up: guess first, try it, and find out why. No heat, nothing sharp. | guide | tryit | For grown-ups: please stay close, wipe up spills, and keep raisins and coins away from very little ones. |
