# kids.amuse.chat/fun: small chats

Added 2026-12-27 (user: "have silly jokes as another section", "also like trivia's", "it could be a good chat", then "let's do all of them"
to a list of ideas, and "make sure code is modular for anyone to submit"). Read the root `CLAUDE.md` first (core principles).
Served at https://kids.amuse.chat/fun/.

## How it's made
- **`content/chats.md` is the list of chats**: one row = one page (`engine/templates/fun.html`) and one card, both made by `engine/build.py`.
  Never edit `site/<chat>/index.html` or the cards.
- **Words are tables** in `content/data/`, built into `site/js/data-*.js`. The first column of a grouped table (`kind`, `topic`, `lang`) is the
  button itself, emoji and all, so a new group needs no code. `content/rules.json` has each table's rules, enforced by `tools/check_project.py`.
- `js/fun-chat.js` draws the chat: `FunChat.start()` gives a script its tables, `say(lines, buttons)` and `guess(...)` (a wrong guess is never
  scolded). `js/fun-logic.js` is pure (dealing without repeats, story filling, of the day). One small script per kind of chat.
- **One hello, then the choices** (2026-12-28): a step-by-step chat has one `hello` row, with any safety rule in it (tested), so the first tap is already a choice.
  `settle()` in `fun-chat.js` never slides the start of the newest answer under the header (tested).
- `js/guide.js` runs any step-by-step table (whys, kitchen, feelings, festivals, screenoff, tryit, shadows, magic, wiggle): `hello` rows, topics, `bye`. New ones need no code.
- Links to other corners go under a chat: the `more` column in `chats.md` (plain links written by the builder, so the scripts still never set an address).
  More than ten topics (14 if their names are short, as in Feelings) come eight at a time, with "More of them".
- **🙋 Quiz Vadai!** (2026-12-31) after every five trivia questions: the child asks something only they know and says three answers out loud; Vadai guesses a number, never the same twice. No typing, nothing heard or kept.
- **🔮 Guess my answer** (2026-12-31) in Would you rather, for two: one thinks, the other guesses, both show one finger or two on "three!". Four turns, swapping; the score is the pair's.
- **🎲 Mix two up** (2026-12-31) in Would you rather: a child only ever answered what we wrote. One choice each from two rows, shaken together, with "🌀 Both at once!" to act out.
  So every `a`/`b` starts with what you'd do ("Have…", "Live…"), and `ifa`/`ifb` make sense alone; a row that starts with "It" is left out of the mix.
- **A good place to stop** (loop, 2026-12-28): jokes, riddles, would-you-rathers, fibs and twisters went on for ever, so a parent had to end the fun. After every
  4 to 6, Pongal counts them, suggests something to do with somebody near, and offers more or "👋 Bye for now" (`rests` in `fun-chat.js`; Trivia has its round of five). "Just one more!" after the goodbye is one, then the goodbye comes back.
- **🎲 Surprise me** (2026-12-31: 21 cards on five phone screens, and nothing for a child who can't decide or can't read yet): `shared/js/surprise.js` (Games has it too, tested in the root `tests/test_surprise.py`) adds a button before Laugh, Think and Together and taps a card for the child. Never Feelings, never the same one twice running.
- `/fun/today/` picks by the date only, the same for everybody. The home page links to it.

## Words
- **Why, why, why?** (2026-12-28; the home page's "But why?" used to open the whole Study page): the reply to each answer is the next why; say "nobody knows"
  when nobody does; end with something to look at together. Sky, sea, leaves, yawns, teeth, onions, cats and sleep were looked up (NASA, NOAA, Library of
  Congress…); Moon, bubbles, ice and sweets are textbook science. Not called "But Why": that's a well-known kids' radio show.
  20 questions since 2026-12-28: rainbows, thunder, hiccups, wrinkly fingers, goosebumps, chillies, burps and toots were looked up (NOAA, Harvard Health,
  NIDDK, Scientific American); falling off the Earth is textbook science. Thunder is counted from inside the house.
- Jokes: kind, never about looks, countries, families or being clever. 80 jokes (☔ Rain and garden added 2026-12-30) and 67 riddles. No jokes about keeping secrets, and none that
  need a grown-up's words (Nobel, salad dressing went). Trivia and fibs: easy to check, won't change soon.
- Kitchen: vegetarian; 🧑‍🍳 marks every hot or sharp step for the grown-up. Nothing small, hard and raw (idli faces use boiled carrot and peas). The first eight recipes need no stove (2026-12-28; "pick 🍋 or anything after it" was a puzzle for a hurried parent); the ones that cook are under 🔽. 🍲 Sweet pongal (2026-12-29): the host had no recipe of its own; amounts from vegrecipesofindia.com and others. No cashews, for the smallest ones. Feelings: every feeling is allowed; its `bye` always says to tell a
  grown-up you trust. 12 feelings (2026-12-30: 😖 I can't do it!, with Dosa's first dosa of the day; a reply never puts words in a child's mouth that may not be true, as Scared's only "It's the dark" did). The rest (2026-12-28): lonely, embarrassed, somebody was mean and missing somebody (away, or died) follow Child Mind Institute,
  Understood, StopBullying.gov, the NHS and Winston's Wish. A child can stop halfway, so the hard ones say "tell a grown-up" inside, too. 15 festivals (2026-12-30: 🎆 New Year's Day; Kiritimati first, twelve grapes, 108 bells and the Danish jump looked up; grapes only cut up, they are a choking danger)  and 13 recipes (2026-12-28; Navaratri and its Golu dolls read against Wikipedia; muesli read against House of Switzerland and Wikipedia; Vaisakhi, Day of the Dead and Tanabata read against Wikipedia;
  recipes not cooked by us). Festivals: as a respectful guest, "many families", never "everybody".
- Something for the parent in every chat: my turn, ask somebody near you, do it together. Nothing is kept, stored or sent.

## Tests
- `python3 -m unittest discover tests`: privacy and links for every row of `chats.md`; `test_browser.py` opens every chat in Chrome, taps 250 random
  replies, and runs the tests written for that chat (`browser/fun-tests.js`). `node --test tests/fun.test.js`: the logic, and every part of all 240,000 stories
  (the Story maker shows six of each piece at a time, `hand` in `fun-logic.js`, so its tables can keep growing). "🔀 Change it" (2026-12-31) swaps one piece of a finished story and tells it again; new trouble asks for a new plan.
- Faces in `site/styles.css` are copied from Study; a test keeps them the same. A new friend needs a face there and a name in `fun-chat.js`.
- **Spot the fib, "My turn!"** (2026-12-31): "🤷 Help me think!" gives something to talk about and a small fib to borrow, a new one each tap (`IDEAS` in `fib.js`). Never an unkind one.
- **Fibs** (2026-12-30, three more): the daytime Moon (NASA), raindrops (US Geological Survey), petrichor (Met Office), crossed eyes (American Academy of Ophthalmology). Neptune's year and the Moon's mountains are common knowledge. Dogs seeing only black and white was left out: no good source found that day.
- **Whys: a new year, birds** (2026-12-30): 1 January and Janus (National Geographic, Encyclopaedia Romana); birdsong (Cornell's Bird Academy, RSPB: why at dawn isn't settled, so the chat says so). The Earth's speed, about 30 km a second, is common knowledge, not looked up.
- **Trivia: Plants** (2026-12-30, 7 questions): touch-me-not (Science News Explores), Venus flytrap (Science News "counts to five", NOVA), Great Banyan (Botanical Survey of India; sources disagree on the number of roots, so only "thousands"),
  redwood Hyperion (Guinness 116.07 m; closed to visitors, NPR), titan arum (Edinburgh and Harvard gardens), saguaro (US Park Service; the age of its first arm is disputed, so left out). Tree rings are common knowledge, not looked up.
- **Trivia: chess** (2026-12-30, 4 questions in The world; a tenth topic button would be one too many): checkmate (https://en.wikipedia.org/wiki/Checkmate: "the king is helpless"; others say "is dead", so the chat says both), the adviser who became a queen
  (https://en.wikipedia.org/wiki/Shatranj). The elephant's names are common knowledge, not looked up.
- **Facts** (2026-12-27): the ones most open to doubt in trivia, fibs and festivals were looked up (NASA, National Geographic, Guinness, Wikipedia) and
  five lines softened. Avoid facts that expire (Jupiter's storm is shrinking) and absolutes (a few penguins live on the equator). No fluent
  speaker has read the tongue twisters yet; the 2026-12-28 ones (Italian and Polish are new) were looked up, though
  sources differ on small words; the four English ones are well known and were not.
  2026-12-30: French (Baguette is new; the face is in Study's stylesheet too, which a test wants the same) and Japanese twisters, 3 each: Nippon.com, italki, Lingoda, Connexion. Japanese is in hiragana, as for small children. A Telugu one (crow and peacock feathers) was left out: no two sources agreed on the words.
  New Chinese or Japanese letters: build first, then `python3 tools/letter_fonts.py --fetch`.
  2026-12-30: 💡 Inventions (8) and 2 more for Music. Looked up: bubble wrap, the ice lolly (sources disagree on the city: not named), bread for rubbing out, *champo*. Not looked up, only well known: Velcro, the wooden mouse, paper, Brahmagupta.
  2026-12-28: 18 more trivia (57, with a Music topic) and 15 more would-you-rathers (50). Looked up: bee eyes, otters (paw-holding is rare, so it's the
  seaweed), Sweden's islands, root bridges, the 1913 film (historians argue about "first"), maple syrup, tummy noises, veena strings.
  2026-12-28: nine more fibs (33). Every line was looked up except the thunder one (plain physics). Napoleon's height was left out: historians disagree.
- **Try it, 14 experiments** (2026-12-29: 🌱 Clever seed, the first living one: laid on its side, a root bends down again, Science Buddies and Wikipedia "Gravitropism". A leaf making bubbles in water was left out: they aren't clear proof of anything. 2026-12-28): three were checked first: turning arrow (a round glass of water is a lens: FLEET "Moving Arrows", Science Sparks),
  orange's jacket (air pockets in the peel: CSIRO Double Helix, FLEET "Sinking Oranges"), bendy water (static on a comb: UCL, National Geographic Kids;
  no balloon, because a burst one is a choking danger, and the last line keeps children away from wall sockets).
- **Screen off, 15 places** (2026-12-30: ☎️ Family far away, voice only, rung up with a grown-up. 2026-12-29: 🛁 Bath time, whose first line is the rule: a grown-up stays the whole time, everybody sits, the phone keeps away from the water. 2026-12-28: 🚆 Train, bus or plane, quiet and in your seat, and 🧹 Tidying up, nothing sharp or glass): 🛒 At the shops (stay within reach of the trolley) and 🤒 Ill in bed (quiet, lying down; feeling worse means telling a grown-up).
- **Guess my animal** (2026-12-30: every other chat has the site asking; here the child has the secret, then chooses the questions): `animals.md` (58) and `animal-questions.md` (36), `guess.js`, `guesser` in `fun-logic.js`
  (each answer makes an animal more or less likely, so one slip doesn't spoil it). An animal is what a child sees, not what a book says. `fun.test.js` plays each one 40 times: about 7 questions, and nearly always found.
  Add the animal, run the test; if it's hard to find, give it fewer `maybe`s or add a question. Vadai says which clue told: no pretend magic. No facts to look up here.
- **📚 From our story shelf** (2026-12-31): the twelve "Which story?" puzzles were Goldilocks and Cinderella, and none was ours. Eight now are; check a new one against our telling, not from memory.
- **🙈 My own** (Picture puzzles, 2026-12-31: "now make one yourself" needed paper): seven shelves of twelve pictures (`SHELVES` in `pictures.js`), two to six in a row, then `forget()` and somebody else guesses. The writer gives the hint. Pictures from 2019 or earlier, vegetarian.
- **🖼️ Picture puzzles** (2026-12-30: everything in Fun was words to read; this one starts with pictures): `pictures.js`, `content/data/pictures.md`. Word sums, stories, sayings, and since that night 🍲 What's cooking? (a recipe in pictures: guess the dish). A bubble with no letters
  is shown big (`.bubble.pictures`, in `fun-chat.js`). A wrong guess gives the hint. After four, Pongal asks for one drawn on paper. Emoji from 2019 or before only.
- **🧶 Make one up** (Tongue twisters, 2026-12-31: a child only ever said other people's): a sound, then who, what and where (`PIECES` in `twisters.js`, 27 for each sound); then slow, fast and a grown-up, as for the others. Every piece needs the sound (tested).
- **🎪 Put on a show** (2026-12-30: a child heard jokes, riddles and twisters every day but was never the one on stage): `show.js` with the tables of the other chats, plus `stage-names.md`. A stage name, four acts, each
  whispered to the end first (`practise`), then the show, with the phone as prompter: only lines with a 🎤 are said aloud. `stage` in `fun-logic.js` leaves out jokes a food tells about itself ("What did I say…"); choices are 56 letters at most, because they are buttons (elsewhere 28: here there are never more than four).
- **Shadow show** (2026-12-30; Screen off only asked "Can you make an elephant?"): a torch, never a flame or a hot lamp (tested). Bird, dog, rabbit and snail
  are the well-known hand shapes (Art of Manliness, ParentCircle); crocodile, spider and elephant are plain to see. Left out: the deer or fox with two fingers
  up, which is also a political sign in some countries. Kerala's tholpavakoothu and its 21 days: Wikipedia. Not yet tried on a real wall by a person.
- **New Year countdown** (2026-12-30): first in Festivals and in What's new until about 2 January, then below New Year's Day. The child and Taco count down in turns by tapping, at any hour, because midnight is late. Greetings: Omniglot, Duolingo.
- **Treasure hunt** (2026-12-30: everything here was played on one spot; a hunt takes the whole home and needed a printer elsewhere): `js/hunt.js`, places in `data/hunt-clues.md`. The hider hears a place first, and `forget()` in `fun-chat.js`
  takes that bubble away before the others come back (tested). "We haven't got one" gives another clue. Only places a small child can reach and touch safely, and never a hurry: silly walks, no running.
- **🔎 Clue by clue** in Riddles (2026-12-31: riddles were for one child, this is for the whole room): a secret thing and four true clues, hard to easy, in `data/riddle-clues.md`.
- **♨️ Fortune idlis** (2026-12-31, for a table full of people waiting for midnight): `fortunes.js`, notes in `data/fortunes.md`. Three idlis to pick from, but the note comes from the pile. Kind and silly only; the end says that nobody can see the future.
- **🥄 The golden spoons** (2026-12-31: nothing for a whole family at a party that needs no skill): `awards.js`, prizes in `data/awards.md`. Everybody points, the winner does something silly. The chat never asks who won, counts nothing, and has a button for whoever has no spoon yet. Prizes nobody minds winning: never looks, never being bad at something.
- **Act it out** (2026-12-31: Laugh had only things to say): charades, `js/act.js`, secrets in `data/acts.md` (and `data/acts-two.md` for "👯 We're two actors"), each with an emoji pair for a child who can't read yet and a tip for the actor. `forget()` takes the secret away before the
  others look (tested). No points and no clock; animals, things and moments, never a kind of person.
- **Wiggle time** (2026-12-30: nothing on the site got a child out of the chair): eleven moving games in `data/wiggle.md`, each easy to do sitting down or on wheels; nothing about anybody's size or strength.
