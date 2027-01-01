# kids.amuse.chat/stories: picture-book stories

Added 2026-12-06 (user: "lets start with stories audio book sort of thing starting from panchatantra").
Served at https://kids.amuse.chat/stories/. Read the root `CLAUDE.md` first. Copy style: warm, simple, kid-friendly.

## How it works
- Stories are Markdown, never code: `content/stories/shelf.md` (page settings), one folder per book
  (`book.md`: title, emoji, order, blurb) and one file per story, `NN-story-name.md` (front matter: title,
  emoji, summary, moral). Each `## ` heading starts a page; the heading is that page's picture (emoji only).
- `python3 engine/build.py` (repo root) writes `site/<book>/<story>/index.html` (from
  `engine/templates/story.html`) and a bookshelf per language (see Languages).
  The whole story is in the HTML, so it reads fine without JavaScript (and every story has its own link and counter).
- `site/js/reader.js` turns that into a picture book: one page at a time (◀ ▶, swipe, arrow keys). The moral
  is the last page.
- **Turning pages on a phone** (loop, 2026-12-28): Next ▶ was below the screen on every page, and "Next story" showed from page 1. Now the buttons stay at the
  bottom of the screen, the big picture is for page 1 (after that it's small, beside the title; on any narrow or low screen), and "Next story" waits for the end (`inside`, `at-end` in
  `reader.js`). `tests/test_narrow.py` turns every page of every story. A swipe works on the picture too, not only on the words (2026-12-28): on page 1 it is most of the screen.
- **Sayings from known people** (user, 2026-12-27: "just proverb instead of Tamil… if it's from Buddha or Confucius mention them… with a
  story"): the card says "Proverb of the day"; a story may have `by:` (who said it, shown on the card and page) and its own `credit:`
  (with the source text). Only sayings with a real source: name the book and verse, never an internet quote. The builder spreads them
  among the Tamil ones. 42-51 are the first ten, in English and Tamil; pictures drawn on the Mac the same day.

- **💬 Talk about it** (loop round 12, 2026-12-28): optional `ask:` in a story's front matter, shown under the lesson: one open question with no right
  answer, never a quiz. Every story has its own, in both languages (a missing one is a
  warning in `tools/check_project.py`, so anyone can still drop a story in; no question may be used twice). In a sacred story, ask about the
  child's own life, never whether the story is true or a god was right.

- **🎬 Now you tell it!** (loop, 2026-12-30: after a story a child could talk, answer and write, but not tell it back): the pages' own little pictures, numbered, in a closed `<details>` under the
  question. Made by `retell_html` in `engine/build.py` from the page headings, so every story has it with nothing to write. A page's emoji should therefore say what happens on it.
  **🔀 Mix them up** (2026-12-31): six of them at most, mixed, to tap in the order they happened (`mixUp` in `reader.js`); a wrong tap is a hint, after two the right one is framed. Its words are `mix…` in `languages.md`.

- **✍️ Do you remember?** (user, 2026-12-28: "Book view was great should be extended to stories as well"): optional `riddle:`, `hint:`,
  `answer:` (one word) in a story's front matter, every story, in English and Tamil. After the lesson: the riddle, hint and answer in closed `<details>`
  (no JavaScript), and a link to that story's page in Magic pencil's 📚 Stories book (`games/trace/#ta-tales/blue-jackal`), to trace it and write it alone.
  `riddles_js` in `engine/build.py` collects them all. Plain facts of the plot only.

- **🖍️ Colour this story** (2026-12-28): optional `colour: monkeyride` in every language file of a story links to that picture (`art/colour/#monkeyride-ta` keeps Tamil);
  its entry in `art/site/js/scenes.js` names the story back with `story:`, for "📖 Read its story". `tests/links.test.js` checks both ways. Twenty-one so far; objects and animals, never a deity.

- **Sharing** (2026-12-29): a story sent on WhatsApp or the like shows its name, summary and picture (`og:` lines, written by `engine/build.py`; tested). Other pages have only
  their title and description, as they have no picture.

- **🌙 A story for tonight** (loop, 2026-12-28): the home page's "Bedtime" opened the whole bookshelf, so a tired parent still had to choose. Stories with
  `bedtime: yes` (24 since 2026-12-30, each at most about three minutes aloud) take turns on a second card under the proverb, `#tonight`; `of-the-day.js` picks both by
  date and never shows one story in both. Read each in full before adding it: calm, warm ending, no danger (tested words). Left out on purpose: the
  Ramayana's battle, the toothache, the hunters' trap, the shouting man, the pen that breaks. **🔀 Another one** (2026-12-30) above the card is for "we know that one":
  the next gentle story, never today's proverb. Nothing is remembered; putting the phone down for a moment keeps the card, a new day starts afresh.

- **🐾 Find an animal** (loop, 2026-12-30): under tonight's story, for a child who can't read yet: tap 🐘 and its stories open below (links and `:target`, no JavaScript). An animal's stories are
  those with its emoji on the cover or a page heading; the animals and their names are the row `animals` in `languages.md` (first emoji = the button, the others count too; the same order in every column).

## No reading aloud (user, 2026-12-07: "Voice is not right. Remove voice option for stories")
- 🔊 Read to me, character voices and the speech code were removed. Tests make sure pages never use the
  speech engine and show no listen buttons. If narration comes back, it should be recorded human audio.

## Languages (user, 2026-12-07: "a language drop down… each language its own MD file… users add stories by dropping a MD file")
- Every story file stands alone: `NN-story.md` (English) or `NN-story.<code>.md`. Any mix of languages per
  story, no English original required, translations may differ in pages. A new language needs nothing else:
  English UI words until `languages.md` gets a column; menu name from front matter `language:` (else the code).
- Pages: a bookshelf per language (`engine/templates/shelf.html`): `/stories/` (English) and `/stories/<code>/`,
  listing that language's stories; story pages `<book>/<story>/` and `<book>/<story>/<code>/`. "All stories" and
  "Next story" stay in the same language.
- 🌐 menu on every shelf and story page: a `<details>` dropdown (no JS, nothing to type; `<select>` is banned by
  the privacy tests). Tests: every menu link is a real page; a drop-in test adds a Tamil-only and a Hindi story.
- Tamil retellings were written by Claude: ask a fluent reader to check them. How to add stories: CONTRIBUTING.md.

## Pictures (user, 2026-12-07: "generate pictures for each of the stories… all the stories"; chose AI, one per story)
- `tools/story_pictures.py` (stdlib) makes one cover per story with OpenAI Images (`gpt-image-2.6-flare`, 1536x1024
  WebP), shared by all languages, saved to `stories/site/pictures/<book>/<story>.webp` and committed. Prompt = gentle
  picture-book style + the book's guidance (respectful traditional iconography for Shiva, Meenakshi, Rama) + the
  summary only (no title, dialogue or quotes: they made the model paint garbled captions). `--local` makes them free on
  this Mac with mflux + Z-Image-Turbo (user declined a paid API key). Lessons from the first batches (2026-12-07): the model draws every
  character the prompt mentions, and paints prompt sentences as text. So the prompt = style + the book's base line +
  looks only for characters the story names (`LOOKS`) + summary + first page with speech removed; and `--local` runs
  `tools/has_text.swift` (Apple Vision OCR, on-device) on each picture and retries with a new seed if it finds words,
  skipping the story after 3 tries. Pictures are 1200x800 (made at that size, ~12 min each on this Mac). Every picture
  is still looked at by Claude before it is committed. `--dry-run`, `--only book/story`, `--limit N`. An API key, if ever used, is read when the
  tool runs, and never printed or stored. Make 3 samples for review first.
- Until a picture exists, pages and cards show a coloured placeholder with the story's emoji. With a picture: an
  <img> plus "The picture was made with an AI image model" (tested). Tests: pictures are small WebP files for real stories.

## Privacy (tested)
- No storage, no inputs. One counter pixel per page (`/stories`, `/stories/<book>/<story>`) and the shared
  visit total (`js/shared/visits.js`).

## Categories and books (user, 2026-12-07: Itihasas and Thiruvilaiyadal "categorized as religious or spiritual";
   user chose the name "Sacred stories" and "Ramayana first")
- `content/stories/categories.md`: key, emoji, name per language (🕉️ sacred "Sacred stories", 🦁 fables). Each
  book.md has `category:`; shelves show category headings (h2) with books (h3) under them, in table order.
- **Buttons to the bookshelf** (2026-12-30; 🌙 tonight's story is the first one): the main categories, above the two daily cards, made by `build.py` from `categories.md`; on a phone the books start two screens down.
- **Foldable bookshelf** (user, 2026-12-27: "Sacred stories can be folded… Ithihasa puranangal", "Book shelf is good idea"): a category
  row can sit `under` another: 📜 Itihasas (Ramayana, Mahabharata) and 🌸 Puranas (Thiruvilaiyadal, Little Stories) are under sacred.
  Each book is a `<details>` cover on a wooden shelf, closed at first, no JavaScript. "← All stories" links to `#book-<id>`, which is
  *inside* the details, so the browser opens that book. A new book gets a default cover colour; add its own in `styles.css`.
- **An open book on a phone** (loop, 2026-12-28): small covers two in a row, with the name and the number of pages (the summary shows on wider screens). Each
  story was a card a whole phone tall, so Thiruvilaiyadal's 62 were one endless scroll. `tests/test_narrow.py` checks.
- 🕉️ Ramayana (`ramayana/`, 16 episodes, English + Tamil; 6, the sandals on the throne (2026-12-31), from Valmiki, Ayodhya Kanda 84, 89, 96-97, 112-115 (sanskritdocuments.org): Lakshmana's threats and King Dasharatha's death are left out; 10, Hanuman and the giant mouth (2026-12-31), from Valmiki, Sundara Kanda 1 (greenmesg.org, vedapath.app): Mainaka and Surasa; Surasa is "the great mother of all the snakes", asked by the devas to test him; Simhika, who is met next, is left out; 13, Angada's foot (2026-12-31), from Tulsidas's Lanka Kand as retold by Daily Excelsior and Hindu Blog; the seat made of his tail is a folk detail, so "some people tell it like this"; Rama's asking for peace comes first, and Angada's father isn't mentioned; 14, the sleeping giant, from Yuddha Kanda 60-63 without the meat and the clubs, from Valmiki and Kamban, told gently: no violent
  words, "Ravana fell"): four princes, Vishwamitra, Sita's swayamvara, the forest, Guha and the boat (2026-12-28; Valmiki, Ayodhya Kanda 50-52: only fodder for the horses, the night watch; "now we are five" is from Kamban's Guha chapter, குகப் படலம்; his fish is left out), golden deer, Shabari's berries (2026-12-28; her welcome is in Valmiki, Aranya Kanda 74; the tasted berries are later, and the story's `credit:` says so; her end is left out), Hanuman's leap,
  Sampati, the old eagle by the sea (2026-12-29; Valmiki, Kishkindha Kanda 56-63. Told after the leap, as "how did Hanuman know where to go?", because the leap is where children meet Hanuman. There the monkeys mean to starve themselves: here they are only tired and sad),
  the bridge (squirrel), the flying mountain (2026-12-28; Valmiki, Yuddha Kanda: Sushena, the herb he can't tell and the healing smell are in Griffith's canto 102; putting the mountain back is in sarga 74. "Hurt" and "as if asleep", nothing more), coming home (lamps).
- 🐚 The Boy Who Lay Down in the Mud (2027-01-01, Mahabharata 17): Aruni, from Ganguli's Adi Parva, section 3 (Wikisource). The frog, the soup, the bath and mending the wall together are ours, and so is "next time, call us": a child shouldn't face water alone. The pinch of salt is Chandogya Upanishad 6.13.
- 🐚 Savitri (2026-12-30, Mahabharata 9, the later ones moved up by one): Vana Parva, told by Markandeya; checked against the outline on English Wikipedia. The seven steps that make friends, the cool-water words, the father's
  sight and land and the wish for children are in the old tale; two gifts are left out (sons for her father, and the numbers), and Satyavan "has one more year in this world" and lies "very still": no other word for it. She chooses, she argues, she wins: not a tale about obeying.
- 🐚 Mahabharata (`mahabharata/`, 17 episodes, en+ta, written 2026-12-07 in the autonomous run; 12, an army or a friend (2026-12-31), from Ganguli's Udyoga Parva, section 7, comes right before Krishna's Song; 11, the prince with the big words (2026-12-31), from Ganguli's Virata Parva, sections 35-65 or so: the upside-down armour, the dolls' cloth, the bows in the shami tree, the army asleep, Bhishma awake. What hung in the tree with the bows, the wounds, and the king's anger at Yudhishthira are left out; Brihannala is never a joke): five brothers, bird's eye,
  house of wax, Draupadi's swayamvara (fish), Bhima and the old monkey's tail (2026-12-28; Ganguli's Vana Parva, sections 145-150: the left hand, the hug, Arjuna's flag), akshaya patra, Manu and the little fish (2026-12-29; Ganguli's Vana Parva, section 186, told to the Pandavas by Markandeya. There the fish is Brahma, later Vishnu: the `credit:` says so. Nobody is lost in the flood here, and the world is "young"), Damayanti and the five Nalas (2026-12-29; Ganguli's Vana Parva, sections 53-57: the golden swans, no shadow, no blinking, fresh flowers, feet off the ground. It stops at the wedding: the dice and the sad years are left out), Yaksha's questions (brothers fall asleep, not die; Nakula goes first, and the fair choice, Nakula because each mother should have a son awake, was added 2026-12-29), the Gita,
  the half-golden mongoose (2026-12-28; Ganguli's Ashvamedhika Parva, section 90. There a famine, and the family is taken to heaven; here a dry year, and "hungry days were over". The horse is left out),
  Yudhishthira and the dog. Left out: dice game, Draupadi's humiliation, Ekalavya's thumb, war violence. Ask a fluent, devout reader to check.
- 🔱 Thiruvilaiyadal (`thiruvilaiyadal/`; user: "Add all of thiruvizhaiyadal", 2026-12-07). File NN = padalam number
  (traditional order from Tamil Wikipedia's list of 64: Madurai kandam 1-18, Koodal 19-48, Thiruvalavai 49-64).
  Tamil titles are the padalam names. Each retelling is based on that padalam's Tamil Wikipedia article (English
  Wikipedia where thin), fetched per batch; where sources disagree, follow the padalam title. Told gently (user's
  choice). Batches: 1-18 done; then 19-33, 34-48, 49-64. Kids' site leaves out #26 (மாபாதகம்) and #63
  (சமணரைக் கழுவேற்றிய) per the user; the book blurb says so. User idea: a separate grown-ups site for the
  complete traditional tellings (needs its own domain and DNS: ask before setting up).
  In 4 and 5 the princess is born with "a special mark" that disappears when she meets Shiva (user, 2026-12-29), not the legend's three breasts.

## 📅 Proverb of the day (user, 2026-12-07: "proverb of the day through Thenkachi Ko. Swaminathan stories")
- His radio stories are his own work (not copied). The user chose: old Tamil proverbs (folk sayings) with short
  stories of our own in his warm everyday spirit, credited "in loving memory" (book.md `credit:` line, tested).
- `content/stories/proverbs/` is a normal book with `daily: yes` and category 💬 proverbs. Recurring cast in the
  village of Poonthottam: Thatha on the thinnai, Meena (about ten), little brother Arun, Paati, little Selvi (the smallest girl; give nobody else that name), Muthu Anna's tea
  shop. English title = meaning; Tamil title = the proverb; English summary starts with the transliteration.
- The shelf template's `{{potd}}` lists every proverb as a card; the first shows without JS and `site/js/of-the-day.js`
  shows today's (days since 1970 by local date, mod count; same for everyone, nothing stored). Home page has a
  static 📅 card linking to `stories/#potd` above the corners. Tests: tests/of-the-day.test.js and test_site.py.
- 52 proverbs; 32-41 added 2026-12-13 (new stories of our own; Tamil by Claude, ask a fluent reader to check), 42-52 are the sayings from known people and other lands (52, 2026-12-30: Korean, 백지장도 맞들면 낫다; meaning checked, everyday cooperation even in a tiny job).
- All read in full on 2026-12-28. The barking dog (23) is about gruff people, so it ends with what to do near a real dog: a proverb a child could take
  literally needs a line like that.
- Add a proverb by dropping `NN-slug.md` (+ `.ta.md`) in proverbs/; it joins the daily rotation automatically.

## Other books (autonomous run, 2026-12-07)
- 🪔 Little Stories of the Gods (`little-gods/`, sacred; 18, Three Small Steps (2026-12-31), from Bhagavata Purana 8.18 to 8.22: the hall stands up, three steps of his own feet, the teacher's warning, water to seal it, clouds in his hair, Vishnu at the king's door; the fighting and the ropes are left out, and Onam is named as Kerala's own telling; 17, Krishna Dances on the Snake (2026-12-31), from Bhagavata Purana 10.16: 101 heads with jewels, the kadamba tree, the footprints among the cows', Ramanaka island, Garuda; the fight and the blood are left out, and nobody may jump into water alone): mango of wisdom, laughing moon, butter pot, Govardhana,
  Sudama, Dhruva, Prahlada (Narasimha: "the proud king's power came to an end"),
  the fruit seller (2026-12-28; Bhagavata Purana 10.11.10-11: grain spilled on the way, a basket of jewels. She has no name there),
  roasted fruit (2026-12-29; Avvaiyar and Murugan at Pazhamudircholai, a folk tale told in many ways. "What I have learnt is a handful of sand" is the saying linked to her. She laughs at herself: nobody is put to shame),
  Andal and the garland (2026-12-29; from the tradition of Srivilliputhur: found under a tulasi plant, the garland that slipped down, the dream. In popular tellings she looks into a well: here a stone water tub, so nobody leans over one. Her marriage to Ranganatha is left out),
  the king who brought a river (2026-12-29; Bhagiratha and Ganga: Valmiki, Bala Kanda 42-44. The 60,000 sons burnt to ash are only "family from long ago who could find no peace". Jahnu let her out through his ears),
  little Hanuman and the sun (2026-12-29; Valmiki, Uttara Kanda 35-36, and Kishkindha 66. Rahu is left out; the thunderbolt bumps his chin and he is caught before he lands. Page 2 says never to look straight at the sun. The riddle's answer is the mango: Magic pencil has no strokes for சூ, and every answer must be traceable. It ends at Jambavan's "You can", as in the Ramayana book),
  Kubera's feast (2026-12-29; Amar Chitra Katha "How Kubera Learnt Humility", Chinmaya Mission, Story Museum. In some tellings Ganesha threatens to eat Kubera: left out. Shiva or Parvati gives the puffed rice: here Parvati),
  Ganesha and the very long story (2026-12-29; Mahabharata 1.1.75-79 in the Bombay edition, a later addition: Vyasa must not pause, Ganesha must understand first. The broken pen and the tusk are from later tellings; it comes off with a click, like the cap of a pen, so nothing hurts),
  Narada and the bowl of oil (2026-12-29; a parable of Sri Ramakrishna: the farmer says the name twice a day, Narada carries a full cup round a city. A hill, the butterfly and the evening at the farm are ours. Vishnu loves the farmer "just as much": nobody is put down).
  The rice on the chessboard (2026-12-30; the temple legend of Ambalappuzha, Kerala: https://en.wikipedia.org/wiki/Ambalappuzha_Sree_Krishna_Swamy_Temple. The older tale: Ibn Khallikan, 13th century, https://en.wikipedia.org/wiki/Wheat_and_chessboard_problem.
  Sums at about 0.02 g a grain: row 1 = 255 grains, a spoonful; row 2 = 1.3 kg, a pot; row 3 = 336 kg, a cart; row 4 = 86 tonnes, a granary. The bath, the cat and the crown are ours. The picture shows the king and the sage, not Krishna).
- 😄 Tenali Raman (`tenali-raman/`, new category `funny`): thieves water the garden, counting crows, pot of wisdom,
  the portrait, the proud scholar (Tilakashta Mahisha Bandhanam). 6 (2026-12-28): the root of the laddu
  (told online as the root of the rasgulla, a sweet far younger than this king; the visitor is a guest, never the joke). 7-8 (2026-12-28):
  the king's name on the list (told as a list of fools: here "the silliest things", and the trader is just someone he had never met) and the hill on
  Raman's shoulders (both widely told: MomJunction, Katha Kids; the strong man keeps his prize and laughs first). 9 (2026-12-28): the king's face on the coins (Katha Kids "Face-saving formula", MomJunction; the running general and the stuck cook are ours). 10 (2026-12-28): the red peacocks (HinduTone, Kids Ultimate Zone; in the tale Raman brings more painted birds and the painter; the rain that washes them clean, and the puddles, are ours. The colour is flower juice). 11 (2026-12-29): the goddess with a thousand noses, how he got his wit (Amar Chitra Katha, Gokulam, MomJunction; often she is angry first, and in some tellings "vikatakavi" is a curse: here she laughs. The picture shows Raman, not her). 15 (2026-12-31): the pots that had babies (shortstorylovers.com, "Tales of Clever Tenali Raman"; elsewhere it is Nasreddin's, Wikipedia "The Pot Bears a Son"; in the tale the lender loses his pots for good: here Raman gives them back). Skipped cruel ones (golden mangoes, hot milk cat).
  12. The Night It Rained on One Roof (2026-12-30; the brinjal curry, read in retellings: MomJunction, DT Next, Vedantu). In many versions Raman gets away with it; here he owns up, because his son told the truth and
  nobody believed him. The garden to water, the seeds and the boy at the shawl are ours.
  13 (2026-12-30): the man of many languages. In the old tale Raman stamps on his foot; here it is a feather, and his mother tongue is Tamil ("five more minutes, Amma!").

## Stories so far (Panchatantra, retold in our own words)
1. The Monkey and the Crocodile 2. The Clever Rabbit and the Lion 3. The Talkative Tortoise
4. The Crows and the Snake 5. The Blue Jackal 6. The Four Friends and the Hunter 7. The Mice Who Freed the
Elephants 8. The Daydreamer and the Pot of Flour 9. The Donkey Who Wanted to Sing 10. The Jackal and the Drum
11. The Brahmin and the Three Tricksters 12. The Mouse Maiden 13. The Monkey and the Wedge
14. The Mice That Ate Iron (2026-12-28; in the old tale the boy is shut in a cave: here he goes to his own grandmother's). 15. The Cave That Talked (2026-12-28;
book 3; Dadhipuchcha means curd-tail. the Moon Lake opens like number 7, so it waited until number 21). 16. The Little Birds and the Sea (2026-12-29;
book 1, the tittibha birds. In the old tale Garuda or Vishnu threatens the sea; here Vishnu asks, and the sea is sorry. The chicks at the end are ours). 17. The Bird with Two Heads (2026-12-29; book 2, the Bharunda birds. In the old
tale the second head takes poison and the bird dies: here it is bitter berries Mother had warned about, a tummy ache, and two sorries. The tortoise and the second fruit are ours). 18. The Friends Who Made a Lion (2026-12-30; book 5, the lion-makers, read in retellings, not in Ryder's own text. In the old
tale the lion kills the three scholars: here Subuddhi pulls them up into the tree and the lion eats the lunch. The credit says so; the lunch, the pickle and the rabbit are ours). 19. Three Fish and a Net (2026-12-30; book 1, Ryder's Forethought, Readywit and Fatalist, told from memory of the well-known tale. In the old
tale the third fish is caught for good: here both lie still, and doing nothing is what he does best. The credit says so; the snacks, the fly and the clouds are ours). (The Lion and the Mouse is
Aesop, not Panchatantra; The Brahmin and the Mongoose is too sad.) Ideas next: Hindu mythology for kids (Ganesha and the race around the world, Krishna and the butter, Prahlada), Akbar–Birbal,
Tenali Rama. Keep them gentle (tests ban scary words) and sentences short (max 30 words; < 700 words a story).

## Tests
  14 (2026-12-30): the palace in the sky, after MomJunction's retelling (https://www.momjunction.com/articles/story-of-tenali-raman-and-dream-palace-of-king-krishnadevaraya_00578554); the school with no roof is ours, to show what the king's wish costs.
- `python3 -m unittest discover tests`: static + privacy checks for every page, story Markdown rules, the
  builder refusing broken stories, and `test_browser.py`: a real story page (English and Tamil) in headless
  Chrome (page turning, no reading aloud, privacy spy).
- `node --test tests/reader.test.js`: no story, no reader; no speech code.
- **The Net That Flew** (2026-12-30, Panchatantra 20): checked against two old texts, Edwin Arnold's *Book of Good Counsels* (Gutenberg 13268) and *Folk-lore of the Telugus* (Wikisource): the king warns, isn't cross with the one who wanted the rice, all fly up at once, and he asks the mouse to free the others first.
- **The Rabbit and the Moon Lake** (2026-12-31, Panchatantra 21; Ryder's translation on Wikisource, book 3): it begins with the thirsty elephants, not with the trampling, so it isn't number 7 again. In the old tale rabbits die and the elephants never return: here doors and soup are flattened, and the elephants drink on the far side. The credit says so.
