"""Two quick taps are two taps. On an iPhone they can zoom the page instead, unless the button says touch-action: manipulation. Pinching still zooms."""

import re
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SHEETS = [ROOT / "home" / "styles.css", *sorted(ROOT.glob("*/site/styles.css"))]


class QuickTapsTest(unittest.TestCase):
    def test_a_quick_double_tap_does_not_zoom(self):
        self.assertEqual(len(SHEETS), 7)
        for sheet in SHEETS:
            with self.subTest(sheet=str(sheet.relative_to(ROOT))):
                self.assertRegex(sheet.read_text(encoding="utf-8"), r"(?m)^a, button, summary \{ touch-action: manipulation; \}")

    def test_quick_taps_never_select_the_words_on_a_button(self):
        for sheet in SHEETS:
            with self.subTest(sheet=str(sheet.relative_to(ROOT))):
                self.assertRegex(sheet.read_text(encoding="utf-8"), r"(?m)^button, summary \{ -webkit-user-select: none; user-select: none; \}")

    def test_pinching_is_never_switched_off(self):
        for page in [*ROOT.glob("home/**/*.html"), *ROOT.glob("*/site/**/*.html"), *ROOT.glob("engine/templates/*.html")]:
            viewport = re.search(r'<meta name="viewport" content="([^"]*)"', page.read_text(encoding="utf-8"))
            if viewport:
                self.assertNotRegex(viewport[1], r"user-scalable|maximum-scale", str(page.relative_to(ROOT)))

    def test_a_touch_rule_never_forgets_pinching(self):
        for sheet in SHEETS:
            for rule in re.findall(r"touch-action: ([^;}]+)", sheet.read_text(encoding="utf-8")):
                self.assertTrue(rule in ("none", "auto", "manipulation") or "pinch-zoom" in rule, f"{sheet.relative_to(ROOT)}: {rule}")


if __name__ == "__main__":
    unittest.main()
