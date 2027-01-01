# kids.amuse.chat/music: a little instrument in the browser

Part of the Amuse family of playful learning sites for kids (about 8 to 13), next to
`study.amuse.chat`. A piano/synth keyboard, four drum pads with volume faders, four sound knobs and
a 2-bar loop recorder. Every sound is synthesized with the Web Audio API. Started 2026-12-02.

## What's on the page (v2, 2026-12-05)
- **Keys first** (2026-12-28): a small phone's first screen was twelve settings and no key at all. Now the keyboard comes first, then "Change the sound".
  A lesson moves right above the keys (or the pads, for a rhythm) and scrolls into sight: before, a child read the words in one place while the glowing key was
  off the screen. Its notes are one line that follows the tune. Check a lesson at 375x667 after a layout change: words and whole keys must fit together.
- **Layouts** (`#layout-standard` / `#layout-advanced`, top of the page, in memory only): Standard is
  the kid-sized set. Advanced unhides every `.adv-only` element (they start `hidden` in the HTML, so
  no-JS shows Standard): 4 more knobs, grown-up names under each knob ("filter cutoff", "release"…),
  the Beat maker panel, the step-sequencer tip, all 17 keys on phones, and a readout with octave and Hz.
  Switching layout keeps everything you made (knobs, loop, lesson). Since 2026-12-06 (user said the
  difference wasn't clear) everything Advanced adds wears a dashed outline and an "ADV" tag, and the
  mode bar shows jump buttons ("4 more knobs", "Beat maker") that scroll there without changing the URL.
  The user floated email login for Advanced; not done: it would break the no-data promise for kids.
- **Keys** (bigger since 2026-12-04): 17 keys, C4 to E5 (phones show one octave in Standard). Home row
  `A S D F G H J K L ;` white keys, `W E T Y U O P` black keys, `Z`/`X` octave (deep, low, middle,
  high). Multitouch and glissando. **Instruments** (user asked, 2026-12-05), grouped by family:
  Classic (Piano, Synth), From India (Flute, Veena, Harmonium) and **Amuse originals** (user asked for
  "our own AI instruments with unique sounds"): Glass Garden (FM bell, inharmonic 3.5 ratio), Robo
  Choir (saws through an "aah" formant bank), Bubble Bass (pitch drops an octave into each note). Each
  has a one-line "about"; originals say they were made up with help from an AI. **Note names**: `C D E` or Carnatic sargam
  `Sa Ri Ga` with C as Sa (black keys Ri₁, Ga₁, Ma₂, Da₁, Ni₁).
- **Instruments say hello** (2026-12-30: a tap on "Veena" made no sound, and the keys were scrolled away; eight buttons with words only): each has an `emoji` (one each, tested) and plays C E G C when picked
  (`HELLO`, `sayHello`). Never recorded, cut short by a key, silent in a lesson and while the loop runs. The veena's picture is a banjo and the harmonium's a puff of air: emoji has neither instrument.
- **Two buttons under the keys** (2026-12-30: "🎵 Learn a song ↓", "🥁 Drums ↓"): the first screen of a phone shows only the piano, and nothing said there was more below. They also
  lead from a finished song back to the list.
- **A picture for every song** (2026-12-30: twenty-one buttons with words only, so a child who can't read yet couldn't choose): `emoji` in `SONGS`, a different one each (tested), hidden from screen readers.
- **Learn a song** (both layouts): pick a song, the next key glows (`.key.guide`), the lesson waits for
  the right key (gentle "a little higher/lower" hint, no timer or score), note strip shows progress,
  Listen plays it on the current instrument (Done cancels), From the top restarts. Songs are only
  traditional or public domain: Sarali varisai 1 to 3, Janta varisai 1, Hot Cross Buns, Twinkle, Ode to Joy,
  Mary Had a Little Lamb, Jingle Bells chorus, Row Your Boat, Old MacDonald, Happy Birthday (2026-12-07); Hänschen klein,
  London Bridge, When the Saints, This Old Man, Brahms' Lullaby (2026-12-28: notes checked against Wikipedia's scores, a harmonica tab and
  karnatik.com's lesson book; how long to hold each note in Saints and This Old Man is from memory);
  Jasmine Flower (Mo Li Hua), first half (2026-12-31: no tune was from East Asia): notes from the score in Wikipedia's page source, the same in English and Chinese; the second half goes below the lowest key.
  Sri Gananatha, the tune only (2026-12-31: swaras from dhanyasy.org's copy of Ganamrutha Bodhini, Geetham 1; raga and tala from Artium Academy; needs a Carnatic ear). Buttons are in `SONG_GROUPS`, easy first. Format in `logic.js` `SONGS` (`C D E`, `#`, `'` up, `,` down, `-` per extra beat,
  `|` phrase); tests check every song fits the phone keyboard.
  Jingle Bells (2026-12-30): one E was missing in line 3; mended by counting the bars and with noobnotes.net (in G there). In half beats now, as are Ode to Joy and Happy Birthday, whose lines were a beat too long or uneven (a test adds up the lines).
  Not sure without a score: how long the notes of When the Saints and This Old Man are.
  The Frogs' Song (2026-12-30, Froschgesang / Kaeru no uta): the tune is a 19th-century German children's song (Japanese Wikipedia), notes read from the score on help.flat.io, counted in
  half beats. No words on the site: the Japanese ones are by Okamoto Toshiaki.
  Au clair de la lune (2026-12-30): from the score on French Wikipedia, moved down from C to F so it needs only the white keys C to A. 
  Auld Lang Syne (2026-12-30, for New Year's Eve): in F, white keys only, notes compared with noobnotes.net (in G there; its small ornaments left out), in half beats. It spans 14 semitones: `isLong` gives the
  keyboard the class `longer`, and a phone shows two keys more, C# and D (nine narrower white keys), until the lesson closes. Frère Jacques (2026-12-30, 14, in F with one black key, a round; the score on English Wikipedia) came the same way, and Sakura (2027-01-01, 13): every note read from the score on English Wikipedia, moved up two keys.
- **The Carnatic exercises are in raga Mayamalavagowla** (2026-12-29): they were written on the white keys only, which is another scale. Checked with
  NIOS's Carnatic course and Wikipedia: Sa Ri₁ Ga₃ Ma₁ Pa Da₁ Ni₃, so C# and G#. A test keeps every exercise to those notes.
- In the browser tests `eq` compares elements themselves (2026-12-29): as text every element was "{}", so a check like "this key glows" could never fail.
- **🙈 By heart** (2026-12-28): a learnt song ended in one plain sentence. Now a light runs along the keys (`lightWave`, off with reduced motion) and the lesson offers
  the same song by heart: notes are question marks, only the first key glows, and a note missed twice glows (`lessonGlows` in `logic.js`), so nobody is stuck.
  The button takes Listen's place, so the keys don't move. Rhythms too. The end counts the glow's help kindly; nothing is kept.
- **Now with 🎋 Flute** (2026-12-31: nobody thought of playing a learnt song on another instrument): at the end of a song, where the words about it were, a button starts it again
  on the next instrument in `INSTRUMENTS` (`nextInstrument` in `logic.js`), all the way round. By heart stays by heart, a round keeps its parrot. Not for rhythms.
- **🦜 Copy the parrot** (2026-12-30: once a child knew the songs there was nothing more to play *with*): an ear game in the lesson box, button under the keys. The parrot plays 2 notes of C D E G A
  (`createParrot`, `parrotPress` in `logic.js`), the child plays them back, and the tune grows by one, up to 10. Keys pressed in the parrot's turn are only sounds. A slip loses nothing: it plays again, and after
  two the keys glow. Any octave counts. (Games has the same idea for drums: Rhythm copycat.)
- **🦜 Play it as a round** (2026-12-30: two songs said "round" and never explained it): a button in the lesson of a song with `round: true` in `SONGS` (Row Your Boat, The Frogs' Song). The parrot sings the
  same song one line behind, softly, in a voice that isn't yours, and sits on the key it sings. It follows the child (`parrotBehind`, `followPace`): it sings only what fits under the note just played, so nobody
  has to keep time. Listen plays both voices. Tests check that the lines are equally long and fit together. Row Your Boat was written in even beats; it is in 6/8 now, from the score on Wikipedia.
- **🎶 Make up a tune** (2026-12-30: everything else has a next note to find; this has none): button under the keys, lesson box of kind `tune`. Pick a raga; its five keys wear a dot, the others turn grey
  (they still sound, and never count as a mistake), and a soft tambura plays underneath (`TAMBURA`, `strings`: low Pa Sa Sa, low Sa; Ma instead of Pa in Hindolam, which has no Pa). It falls asleep after a few
  plucks with nobody playing, and stops on Done, another lesson or a hidden page. **Listen** plays the tune back (the last 32 notes, long waits shortened). No score, nothing kept. A new raga is one row in `RAGAS`:
  five notes, the same up and down, checked against a source. `playNote` takes a `level`, so the tambura stays behind the keys.
- **Rhythms made of words** (2026-12-31): 🍉 Fruit salad and 🍛 Idli, vadai, sambar have `words`, a syllable for each stroke (`withWords` checks the fit), on the strip and in "Say “wa”!".
- **🧺 My own words** (2026-12-31): pick up to six fruits and vegetables (`LARDER`; each word is one bar of four steps, so any mix keeps the beat), hear them, then learn them as an ordinary rhythm lesson (`startRhythm` takes a rhythm, too). Box of kind `mix` while picking; never kept.
- **🐢 Slower, 🐇 Faster** (2026-12-31: Listen had one speed, so a quick bit stayed quick): when Listen has played a song or rhythm to its end, the same button offers it slower, then faster, then as before (`PACES`, `nextPace`). A new lesson starts at its own speed.
- **🙋 My name's tune** (2026-12-31): tap the letters of a name (at most 10, never kept) and hear it, one white key a letter, by the French rule (rows of seven under A to G: `letterNote`, `nameSong`); lesson box of kind `name` while picking, then an ordinary song lesson (`startSong`).
- **🎧 Guess the song** (2026-12-31: the songs were only there to be learnt): button under the keys, lesson box of kind `guess` (`GUESS`, `createGuess` in `logic.js`; third of the `EARS` games in `app.js`). The first two lines of a tune play by themselves, three pictures to choose from, then the keys show it. At the end three of its songs are a tap away from being learnt, the missed ones first (`guessOffers`). Five of ten well-known songs; a new one must fit on a phone's keys and begin like no other.
- **👂 Who's playing?** (2026-12-31: eight instruments, and nobody had to listen to how they differ): `WHO`, `createWho`, fourth of the `EARS`. The same seven notes from six of the instruments, two to choose from and then three;
  `lesson.voice` plays them, so the child's own instrument stays. The end offers three to play (`offer`, shared with Guess the song).
- **🐦 Up or down?** (2026-12-31: the first thing an ear learns was missing): button under the keys, lesson box of kind `climb` (`createClimb` and friends in `logic.js`). The child plays C G, G C and E E, then says of six
  hidden pairs whether they go up 🐦, down 🐟 or stay the same 🐢: far apart first, then closer, never a half step. Both ear games share one set of functions in `app.js` (`EARS`, `startEar`, `earKey`, `playEar`); a third is a new entry there.
- **😀 Happy or sad?** (2026-12-30: everything else is one note at a time): button under the keys, lesson box of kind `mood` (`createMood`, `moodStep`, `moodPress`, `moodGuess` in `logic.js`). The child plays C E G, then
  C E♭ G, the same from F (keys in any order; then all three sound together), then says of four hidden chords which mood it hears. "Many people say": how a chord feels isn't a fact. No score is kept; a wrong ear hears it again with its keys lit.
- **Rhythms on the ordinary drums** (2026-12-30: only the mridangam had lessons, and a child hits boom, tak, tss first): Stomp, stomp, clap; Good old pop song; Choo-choo train; Elephant and mouse; since 2026-12-31 Merry-go-round (a waltz) and Two steps, three hops (fives, 2 + 3, as Khanda Chapu counts), for all the others count in fours. One stroke at a time, so one finger can do it.
  Same lesson as below; the kit comes from the strokes (`kitOf`), and the strokes are called by their sound ("boom"). Every rhythm has its own emoji.
- **Learn a mridangam rhythm** (v3, 2026-12-06, user asked): chips under the songs. Picking one switches
  the kit to Mridangam and the next pad glows (`.pad.guide`); a wrong pad says which stroke it was;
  Listen plays it on the mridangam with the pads lighting. Rhythms in `logic.js` `RHYTHMS` (strokes
  `thom tha dhi nam`, `-` per extra step, `|` phrase, `perBeat` 1 or 2 for first/second speed): Thom and
  Nam, Tha Dhi Thom Nam (first and second speed), an 8-beat Adi talam groove. Tests check each fills
  whole 4-beat bars. Piano keys never count as strokes; pads never count in a song lesson.
- **Drums**: kit switch Drums (Kick, Snare, Hi-hat, Clap) or **Mridangam** (Thom bass head, Tha slap,
  Dhi short ring, Nam bell ring; right head tuned to Sa), keys `1 2 3 4`, a volume fader each.
- **Knobs**: Brightness, Echo, Wobble, Fade out; Advanced adds Fade in (attack), Squelch (resonance),
  Thickness (detune), Keys volume.
- **Beat maker** (Advanced): tempo 60–160 bpm, loop length 1/2/4 bars (both locked while the loop
  plays, with a note why), metronome, and a 16-step grid per drum of the current kit. Grid hits are
  loop events with `grid: true` and play in every bar; 🎲 **Give me a beat** (2026-12-30; `BEATS` in `logic.js`) fills and plays a ready-made one to change; the playhead lights the current column.
- **Loop**: Record (overdubs, clicks while recording or with the metronome on), Play, Stop, Clear
  (also clears the grid; it turns into Undo until something new is played or the speed or length changes, 2026-12-31), "Tidy timing", and "↶ Oops!" (2026-12-31: takes back the newest played sound, one a tap; never a Beat maker square). In memory only; gone on reload.
- **Save my song** (v4, 2026-12-06, user asked for a way to download what they played): `#loop-save`
  in the loop bar. `logic.js` `exportPlan` (the loop twice round plus a 2 s tail for echoes, fewer
  passes if it would pass 60 s), `AmuseSound.renderLoop` (OfflineAudioContext with the live knobs,
  faders and tempo), `logic.js` `encodeWav` (16-bit mono 44.1 kHz), then `save.js` downloads
  `amuse-loop.wav`. All on the device; status says so.
- **Tiny tips**: notes, beats (shows the current bpm), loops, knobs, Sa Ri Ga, the Indian
  instruments, step sequencer (Advanced), "no sound?".
- Copy style: quirky, humble, kid-friendly. Instruments are described as "friendly cousins" of the
  real ones, since they are synthesized.

## Ideas not built yet
- More rhythms (third speed, korvais), more songs and varisais, and
  instrument-specific playing (veena slides between notes, flute breath pressure).

## Privacy promise (tested, keep it true)
- Nothing about a child is stored, recorded or sent. No inputs, forms or uploads: knobs and faders are
  `role="slider"` divs, not `<input>`. No microphone, camera, MIDI, audio files or media elements.
- No cookies, localStorage, sessionStorage, IndexedDB, XHR/beacons, or URL/history changes.
- Outbound requests: the no-JS visit-counter pixel `https://amusechat.goatcounter.com/count?p=/music`
  (`referrerpolicy="no-referrer"`), and (added 2026-12-04, user asked for a blog-style counter) one
  read of the public total `https://amusechat.goatcounter.com/counter/TOTAL.json` by `site/js/visits.js`
  (`credentials: "omit"`, `referrerPolicy: "no-referrer"`). It fills the footer line "👀 N visits and
  counting", which stays `hidden` if JS is off or the read fails. `visits.js` is the only file allowed
  to call `fetch` (tests enforce it); CSP `connect-src` allows exactly that one URL. Same GoatCounter
  site as study (`amusechat`, "allow visitor counts" on); keep its optional data fields turned off.
- The Ko-fi link (`https://ko-fi.com/ganapathy`) is the only other external URL, opened only on a tap.
- Save my song is the one file the page makes: `site/js/save.js` is the only file allowed a link (`href`)
  or `createObjectURL`/`Blob`, and only a local `blob:` URL of an `audio/wav` made from the loop, as a
  `download`, removed from the page after the click and revoked after 30 s (`test_site.py`
  `test_save_only_downloads_a_local_file`). `spy.js` records `createObjectURL` and anchor clicks; the
  browser privacy test allows only WAV files and their download clicks.
- CSP: `default-src 'none'`, first-party scripts and styles only, `img-src` self, data: and the counter.
  Web Audio needs no CSP permission. JS sets layout through CSSOM (`el.style.gridColumn`,
  `style.setProperty("--v")`), which CSP allows; never `style=` attributes in HTML.

## Stack
- Plain HTML + CSS + first-party scripts, no build step, no dependencies.
- `site/js/logic.js`: pure logic, exported for Node: key map, note maths, instruments, kits, knob/fader
  curves, loop timing (quantize, `recordEvent`, `eventsBetween`, `beatsBetween`), tempo and bars
  (`setTempo` stretches sounds with the beat; `setBars` repeats or trims), the step grid
  (`toggleStep`), sargam names, songs (`parseSong`) and lessons (`createLesson`, `lessonPress`). Each recorded event has
  `bornPass` so it isn't replayed in the same pass it was played live; it's reset when the loop restarts.
- `site/js/instruments.js` (loaded first): the **registry** of every instrument, family, kit and drum.
  Each is a recipe (`voice(v)` / `hit(h)`) using a small toolkit (`tone`, `fm`, `noise`, `filter`,
  filter bank, `envelope`; drums `ring`, `burst`), never Web Audio directly. `problems()` validates
  entries. Adding an instrument = one entry here (guide in `CONTRIBUTING.md`). `logic.js` re-exports it.
- `site/js/sound.js`: `AmuseSound.createEngine(ctx)` builds the audio graph on any (Offline)AudioContext
  and implements the toolkit: `startVoice` runs the recipe (unknown ids play as piano; clamps
  frequencies; Thickness adds a detuned twin to every tone), `drumKit` does the same for drums. `setTempo` keeps the echo
  on a dotted eighth. Chain: keys -> brightness filter (+ echo loop) -> master -> compressor -> soft-clip curve (never
  above 0.95) -> speakers. Max 12 held notes (oldest is let go). `AmuseSound.start()` makes the one
  real AudioContext on the first tap or key press.
- `site/js/app.js`: builds the DOM with `createElement`/`textContent`, wires pointer + keyboard events,
  runs the loop scheduler (25 ms timer, 120 ms lookahead on the audio clock; skips ahead rather than
  bursting after the tab sleeps). Exposes `window.AmuseMusic` for the browser tests only.

## Tests (run all before pushing)
- `python3 -m unittest discover tests`: static site + privacy checks (`test_site.py`), plus
  `test_browser.py`, which runs `tests/browser/index.html` in headless Chrome (no deps,
  `--virtual-time-budget` fast-forwards the loop). Skipped locally without Chrome, required in CI.
  `VERBOSE_BROWSER_TESTS=1` lists each in-browser test.
- `node --test tests/`: logic and timing corner cases (`logic.test.js`), the visit total
  (`visits.test.js`), and the registry (`instruments.test.js`: `problems()`, every recipe run against a
  pretend toolkit on low/middle/high notes). CI lists each Node test file in `pages.yml`; add new ones there.
- Browser harness: `spy.js` wraps storage, network, history, microphone/MIDI and audio-loading APIs
  before the site loads; `fake-engine.js` swaps in a recording engine so UI tests check exactly what
  would play and when. The real engine is rendered with OfflineAudioContext (drums audible then quiet,
  release fades, echo dies away, everything at once never clips, fader 0 is silent). Offline renders
  wait in 1 ms steps because they run outside Chrome's virtual clock.
- `tests/browser/index.html` is the real page's body (minus the counter pixel); `test_site.py` fails if
  an id on the page is missing there, so regenerate it after changing `site/index.html`.
- The virtual-time budget is 5,000,000 ms: the offline renders poll in 1 ms steps and use it up.
- On 2026-12-05, 11 more injected bugs in the v2 features (lesson accepts any key, grid can't turn off,
  tempo doesn't move sounds, sargam off by one, Advanced visible at start, keys ignore the kit, Done
  doesn't stop Listen, tempo unlocked while playing, innerHTML, veena slide, harmonium never stops)
  were all caught.
- On 2026-12-05 (registry refactor), 10 injected bugs (slide never settles, notes never stop, unknown
  instrument crashes, decay ignored, formant bank unwired, FM carrier silent, fader 0 leaks, family
  check off, picker drops originals, lesson accepts any key) were all caught.
- On 2026-12-06 (rhythm lessons), 8 injected bugs (any pad accepted, second speed same as first, holds
  ignored, piano keys count as strokes, kit not switched, pads never glow, Done doesn't stop Listen,
  kit switch doesn't refresh the lesson) were all caught.
- On 2026-12-06 (Save my song), 11 injected bugs (plays once, no tail, WAV says stereo, no clamp, faders
  ignored, URL sent to a server, link left in the page, URL never revoked, Save on an empty loop,
  double save, storage write) were all caught.
- On 2026-12-02, 12 injected bugs (storage write, fetch, tracking image, getUserMedia, HTML injection,
  double replay, no quantize, echo feedback runaway, stuck note on blur, URL change, no clip guard,
  key-repeat retrigger) were each caught. Repeat after big test changes.

## License (user decided 2026-12-05)
- Code: MIT (`LICENSE`). Page text and design: CC BY 4.0 (`LICENSE-CONTENT.md`), so reuse needs credit and a link.
- Author name everywhere: **Ganapathy Subramanian Ramachandran** (full name, user's choice). It's in the
  copyright line (page footer), `<meta name="author">` and `<link rel="license">` on every page, and README.
  Tests (`LicenseTests`) keep these in place.

## Hosting
- Part of the **kids.amuse.chat** monorepo (merged 2026-12-05 from `music.amuse.chat`, history kept): served at
  https://kids.amuse.chat/music/. Read the root `CLAUDE.md` first. The root workflow runs this folder's tests,
  then `tools/assemble_site.py` puts `music/site/` at `/music/`. Only `home/CNAME` sets the domain (no CNAME here).
- Licenses, CONTRIBUTING, CONTRIBUTORS and the PR template live at the repo root (tests read them via `REPO`).
- Keep links inside `site/` relative (no leading `/`), so it works under `/music/` (root tests enforce this).
- GoatCounter paths are unchanged (`/music...`), so counts carried over from music.amuse.chat.

## Preview
- `music-amuse` in `ai-lab/.claude/launch.json` (port 8020).
- Phone screenshots: headless Chrome's window can't go narrower than ~500 px. Use Playwright at 390x844,
  or (if Playwright is busy) Chrome's DevTools protocol with `Emulation.setDeviceMetricsOverride`
  from a small Node script (Node's built-in WebSocket; no installs).
- **On a phone** (2026-12-28): words about a computer's keys go in `onComputer(...)` (class `on-computer`), which the stylesheet hides, with the letters on the keys, on touch-only devices.
  On a small phone the empty recording bar has no beats and the keys are a little shorter, so the whole piano shows at once (2026-12-30).
  On a small phone the recording bar steps aside while a song or rhythm is open and nothing is recorded or playing, so the whole piano shows. `tests/test_narrow.py` checks both in a Chrome that pretends to be a phone.
- **A phone turned sideways** (2026-12-28, 667x375): the header scrolls away, the recording bar steps aside during a lesson, and the lesson's words fit above the whole piano or the pads. `tests/test_narrow.py` checks.
