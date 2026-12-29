"""Somebody using a keyboard must always see where they are. The header stays at the top of the page, and a browser is happy to
put the button you just reached (with Shift+Tab, going up) right behind it."""
import re
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


class FocusTest(unittest.TestCase):
    def test_a_reached_button_is_never_behind_the_sticky_header(self):
        sheets = [f for f in sorted(ROOT.glob("*/site/styles.css")) if re.search(r"\.site-header \{[^}]*position: sticky", f.read_text(encoding="utf-8"))]
        self.assertGreaterEqual(len(sheets), 6)
        for sheet in sheets:
            rule = re.search(r"^:focus-visible \{([^}]*)\}", sheet.read_text(encoding="utf-8"), re.M)
            self.assertIsNotNone(rule, sheet)
            self.assertRegex(rule.group(1), r"scroll-margin-top: 7\.5rem", f"{sheet.relative_to(ROOT)}: the header would hide the button")


if __name__ == "__main__":
    unittest.main()
