# kids.amuse.chat/games: little games for curious kids

Added 2026-12-05 (user picked "Games corner" from a list of ideas). Served at https://kids.amuse.chat/games/.
Read the root `CLAUDE.md` first. Copy style: quirky, humble, kid-friendly.

## Games
| Page | Game | Code |
|---|---|---|
| `site/maze/` | Botty's maze runs: endless mazes (levels 1-3 plain, 4-6 loops, 7+ 6x6 tunnels), ⭐ for fewest steps | `js/maze.js` + shared robot game |
| `site/memory/` | Tiffin gang memory match: 6 pairs (Idly, Dosa, Poori, Vada, Pongal, Botty) | `js/memory.js` |
| `site/spot/` | Spot the AI: 8 rounds (4 real, 4 AI) from `content/data/spot-the-ai.md` | `js/spot.js` |
| `site/rhythm/` | Rhythm copycat: Botty plays a beat, kids copy it; +1 beat per round (3 to 8) | `js/rhythm.js`, `js/drums.js` |

- `js/games-logic.js`: pure logic for all four (stars, memory moves, spot rounds, rhythm patterns). Node-tested.
- `js/games-ui.js`: tiny DOM helpers. `window.IdlyRandom` makes randomness repeatable in tests.
- Shared code (`shared.txt`): `coding-logic.js` (mazes, solver) and `coding-games.js` (the robot card)
  from `shared/js/`, copied into `site/js/shared/` by `python3 engine/build.py`. The robot card calls
  `solved({ steps, best, moves })` on a win.
- Data, not code: Spot the AI rounds are a Markdown table built into `site/js/data-spot-the-ai.js`.
- `js/drums.js` is its own tiny Web Audio drum kit (Music's engine is tied to Music's instruments).
- `styles.css` copies Study's tokens, faces, buttons and robot grid (keep in step); `[hidden]` always hides.

## Privacy (tested)
- No scores saved (no storage at all), no fetch, no inputs, no microphone. Sound starts on a tap.
- One fixed counter pixel per page: `/games`, `/games/maze`, `/games/memory`, `/games/spot`, `/games/rhythm`.

## Tests
- `python3 -m unittest discover tests`: static + privacy checks for every page, plus `test_browser.py`,
  which plays each game in headless Chrome (`tests/browser/<game>.html` + `game-tests.js`, privacy spy).
- `node --test tests/logic.test.js`: logic, data and maze solvability.
- Ideas for later: puzzle of the day (same for everyone that day, from the date), more Spot the AI rounds.
