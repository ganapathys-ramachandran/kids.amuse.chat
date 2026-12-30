"""On a slow or patchy connection a script may never arrive. A box that a script should fill must not stay empty without a word."""

import re
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
EMPTY = re.compile(r'<section[^>]*\bid="([a-z-]+)"[^>]*></section>')


class PatientTest(unittest.TestCase):
    def test_an_empty_box_says_what_to_do(self):
        seen = set()
        for part in sorted(p.parent for p in ROOT.glob("*/site/styles.css")):
            css = (part / "styles.css").read_text(encoding="utf-8")
            for page in part.rglob("index.html"):
                for box in EMPTY.findall(page.read_text(encoding="utf-8")):
                    with self.subTest(page=str(page.relative_to(ROOT))):
                        rule = re.search(r"#" + box + r":empty::before \{([^}]*)\}", css)
                        self.assertIsNotNone(rule, f"#{box} would stay empty without a word")
                        self.assertIn("load this page again", rule[1])
                        self.assertRegex(rule[1], r"animation: patient 0\.3s 6s forwards !important", "after the scripts had their chance, and with less motion switched on, too")
                    seen.add(box)
        self.assertEqual(seen, {"game", "fun", "art", "log"})


if __name__ == "__main__":
    unittest.main()
