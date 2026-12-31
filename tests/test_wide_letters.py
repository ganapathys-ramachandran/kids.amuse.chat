"""Every browser test uses letters as wide as GitHub's (engine/wide-letters.css), so what doesn't fit there fails here first."""

import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent


class WideLetters(unittest.TestCase):
    def test_every_browser_test_page_has_them_after_the_real_styles(self):
        pages = sorted(ROOT.glob("*/tests/browser/*.html"))
        self.assertGreater(len(pages), 30)
        for page in pages:
            text = page.read_text(encoding="utf-8")
            with self.subTest(page=str(page.relative_to(ROOT))):
                self.assertIn("engine/wide-letters.css", text)
                self.assertGreater(text.index("engine/wide-letters.css"), text.index("site/styles.css"))
        for part in ("fun", "stories"):  # their pages are made by the test itself
            self.assertIn("wide-letters.css", (ROOT / part / "tests" / "test_browser.py").read_text(encoding="utf-8"), part)


if __name__ == "__main__":
    unittest.main()
