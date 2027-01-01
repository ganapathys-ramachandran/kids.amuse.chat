"""Everything our characters eat is vegetarian, the little pictures beside the words too.

    python3 -m unittest tests/test_vegetarian.py
"""
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
MEAT = "🍖🍗🥩🥓🍔🌭🍤🍣🍢🍱"  # 🍳 stays: it's the only frying pan there is


class VegetarianTests(unittest.TestCase):
    def test_no_meat_or_fish_dish_among_the_pictures(self):
        files = sorted(f for part in ("fun", "stories", "study", "games", "art", "music") for f in (ROOT / part).rglob("*")
                       if f.suffix in (".md", ".js", ".html") and "node_modules" not in f.parts)
        self.assertGreater(len(files), 300)
        for f in files:
            text = f.read_text(encoding="utf-8")
            self.assertEqual([m for m in MEAT if m in text], [], str(f.relative_to(ROOT)))


if __name__ == "__main__":
    unittest.main()
