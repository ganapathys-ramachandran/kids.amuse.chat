# music.amuse.chat: a little instrument in the browser

Part of the Amuse family of playful learning sites for kids (about 8 to 13), next to
`study.amuse.chat`. A piano/synth keyboard, four drum pads with volume faders, four sound knobs and
a 2-bar loop recorder. Every sound is synthesized with the Web Audio API. Started 2026-12-02.

## What's on the page
- **Keys** (made bigger 2026-12-04: page max width 60rem, keyboard `clamp(13rem, 30vh, 17rem)` tall, 14rem on phones): 17 keys, C4 to E5 (phones show one octave, C to C). Computer keys: home row `A S D F G
  H J K L ;` are the white keys, `W E T Y U O P` the black keys, `Z`/`X` change octave
  (deep, low, middle, high). Piano/Synth switch. Multitouch and sliding across keys (glissando).
- **Drums**: Kick, Snare, Hi-hat, Clap on keys `1 2 3 4`, each with a volume fader.
- **Knobs**: Brightness (low-pass), Echo (dotted-eighth delay), Wobble (vibrato), Fade out (release).
- **Loop**: 2 bars at 96 bpm (5 s). Record (overdubs, metronome clicks while recording), Play,
  Stop, Clear, and a "Tidy timing" toggle (snap to 16th notes). In memory only; gone on reload.
- **Tiny tips**: `<details>` blocks on notes, beats, loops, knobs, and "no sound?" (iPhone silent switch).
- Copy style: quirky, humble, kid-friendly.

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
- CSP: `default-src 'none'`, first-party scripts and styles only, `img-src` self, data: and the counter.
  Web Audio needs no CSP permission. JS sets layout through CSSOM (`el.style.gridColumn`,
  `style.setProperty("--v")`), which CSP allows; never `style=` attributes in HTML.

## Stack
- Plain HTML + CSS + first-party scripts, no build step, no dependencies.
- `site/js/logic.js`: pure logic, exported for Node: key map, note maths, knob/fader curves, loop
  timing (quantize, `recordEvent`, `eventsBetween`, `beatsBetween`). Each recorded event has
  `bornPass` so it isn't replayed in the same pass it was played live; it's reset when the loop restarts.
- `site/js/sound.js`: `AmuseSound.createEngine(ctx)` builds the audio graph on any (Offline)AudioContext.
  Chain: keys -> brightness filter (+ echo loop) -> master -> compressor -> soft-clip curve (never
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
- `node --test tests/`: logic and timing corner cases (`logic.test.js`) and the visit total (`visits.test.js`).
- Browser harness: `spy.js` wraps storage, network, history, microphone/MIDI and audio-loading APIs
  before the site loads; `fake-engine.js` swaps in a recording engine so UI tests check exactly what
  would play and when. The real engine is rendered with OfflineAudioContext (drums audible then quiet,
  release fades, echo dies away, everything at once never clips, fader 0 is silent). Offline renders
  wait in 1 ms steps because they run outside Chrome's virtual clock.
- On 2026-12-02, 12 injected bugs (storage write, fetch, tracking image, getUserMedia, HTML injection,
  double replay, no quantize, echo feedback runaway, stuck note on blur, URL change, no clip guard,
  key-repeat retrigger) were each caught. Repeat after big test changes.

## License (user decided 2026-12-05)
- Code: MIT (`LICENSE`). Page text and design: CC BY 4.0 (`LICENSE-CONTENT.md`), so reuse needs credit and a link.
- Author name everywhere: **Ganapathy Subramanian Ramachandran** (full name, user's choice). It's in the
  copyright line (page footer), `<meta name="author">` and `<link rel="license">` on every page, and README.
  Tests (`LicenseTests`) keep these in place.

## Hosting
- GitHub Pages via `.github/workflows/pages.yml` (all tests, then publishes `site/`). `site/CNAME`.
- Repo: `ganapathys-ramachandran/music.amuse.chat` (public). Commit with the GitHub no-reply email.
- DNS: `amuse.chat` is a Route 53 hosted zone (`Z008145038PYZ8CH2EH8V`) in the user's AWS account.
  `music` should be a CNAME to `ganapathys-ramachandran.github.io`. Change DNS only after the user
  approves the exact record.

## Preview
- `music-amuse` in `ai-lab/.claude/launch.json` (port 8020).
- Phone screenshots: headless Chrome can't go narrower than ~500 px, so use Playwright at 390x844.
