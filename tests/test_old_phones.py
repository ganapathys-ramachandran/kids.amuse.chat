"""New emoji come every year, and a phone keeps the ones it was made with: anything newer is an empty box. Here an emoji is often the
whole picture (a story's cover, a clue in a game), so we use none that came after 2020 (Emoji 13)."""

import re
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
WHERE = ["*/content/**/*.md", "*/site/js/**/*.js", "engine/js/*.js", "shared/js/*.js", "home/*.html", "engine/templates/*.html", "*/site/**/*.html"]


def span(text):
    return {n for part in text.split() for a, _, b in [part.partition("-")] for n in range(int(a, 16), int(b or a, 16) + 1)}


# The blocks where new emoji are added, and what was in them by 2020. Anything else there is too new, also what comes in later years.
BLOCKS = span("1FA70-1FAFF 1F6D3-1F6DF 1F6F9-1F6FF 1F7EC-1F7FF 1F979 1F9CC")
BY_2020 = span("1FA70-1FA74 1FA78-1FA7A 1FA80-1FA86 1FA90-1FAA8 1FAB0-1FAB6 1FAC0-1FAC2 1FAD0-1FAD6 1F6D5-1F6D7 1F6F9-1F6FC")
# Newer signs made of older ones, glued together: an old phone draws the parts side by side, so a crow is a blue bird and a black square.
GLUED = ["🐦\u200d⬛", "🐦\u200d🔥", "🍋\u200d🟩", "🍄\u200d🟫", "⛓️\u200d💥", "🙂\u200d↔️", "🙂\u200d↕️"]
TOO_NEW = re.compile("|".join(GLUED) + "|[" + "".join(sorted(map(chr, BLOCKS - BY_2020))) + "]")


class OldPhonesTest(unittest.TestCase):
    def test_no_emoji_newer_than_2020(self):
        files = {f for pattern in WHERE for f in ROOT.glob(pattern)}
        self.assertGreater(len(files), 700)
        found = [f"{f.relative_to(ROOT)}:{n}: {hit[0]}" for f in sorted(files)
                 for n, line in enumerate(f.read_text(encoding="utf-8").splitlines(), 1) for hit in TOO_NEW.finditer(line)]
        self.assertEqual(found[:10], [], f"{len(found)} emoji are an empty box on a phone from 2020: use an older one")

    def test_the_line_is_drawn_in_the_right_place(self):
        self.assertEqual(TOO_NEW.findall("🪵🪨🪙🪔🪁🧊🛖🛼🙂🐦🐈\u200d⬛"), [])
        self.assertEqual(TOO_NEW.findall("🪷🫏🫧🫙🪺🛞🥹"), list("🪷🫏🫧🫙🪺🛞🥹"))
        self.assertEqual(TOO_NEW.findall("a crow: 🐦\u200d⬛"), ["🐦\u200d⬛"])


if __name__ == "__main__":
    unittest.main()
