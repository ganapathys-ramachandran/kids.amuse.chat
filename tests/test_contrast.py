"""Text is easy to see, in light and dark mode: the colours each stylesheet names meet the usual guideline (WCAG AA, 4.5 to 1)."""

import re
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SHEETS = [ROOT / "home" / "styles.css", *sorted(ROOT.glob("*/site/styles.css"))]


def brightness(colour):
    h = colour.lstrip("#")
    h = "".join(c * 2 for c in h) if len(h) == 3 else h
    parts = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    r, g, b = (v / 12.92 if v <= 0.03928 else ((v + 0.055) / 1.055) ** 2.4 for v in parts)
    return 0.2126 * r + 0.7152 * g + 0.0722 * b


def contrast(a, b):
    x, y = sorted((brightness(a), brightness(b)))
    return (y + 0.05) / (x + 0.05)


def tokens(css):
    """The colour names in :root, for light mode and (light, then overridden) for dark mode."""
    named = [dict(re.findall(r"--([\w-]+): (#[0-9a-fA-F]{3,6});", block)) for block in re.findall(r":root \{(.*?)\}", css, re.S)]
    return {"light": named[0], "dark": {**named[0], **named[1]}}


class ContrastTests(unittest.TestCase):
    def test_words_links_and_buttons(self):
        self.assertAlmostEqual(contrast("#fff", "#000"), 21, places=3)
        faint = []
        for sheet in SHEETS:
            for mode, t in tokens(sheet.read_text(encoding="utf-8")).items():
                pairs = [(text, back) for text in ("fg", "muted", "accent") for back in ("bg", "card") if text in t and back in t]
                for text, back in pairs:
                    if contrast(t[text], t[back]) < 4.5:
                        faint.append(f"{sheet.relative_to(ROOT)} {mode}: --{text} on --{back} is {contrast(t[text], t[back]):.2f}")
                if contrast("#fff", t["kofi"]) < 4.5:
                    faint.append(f"{sheet.relative_to(ROOT)} {mode}: white on --kofi is {contrast('#fff', t['kofi']):.2f}")
        self.assertEqual(faint, [])

    def test_every_friend_s_name(self):
        faint = []
        for part in ("fun", "study"):
            css = (ROOT / part / "site" / "styles.css").read_text(encoding="utf-8")
            light = tokens(css)["light"]["bg"]
            first = {}
            for who, colour in re.findall(r"\.who-(\w+) \{ --c: (#[0-9a-fA-F]{3,6}); \}", css):
                first.setdefault(who, colour)  # the light one comes first; dark mode has its own further down
            self.assertGreater(len(first), 5)
            faint += [f"{part}: {who} {contrast(c, light):.2f}" for who, c in first.items() if contrast(c, light) < 4.5]
        self.assertEqual(faint, [])


if __name__ == "__main__":
    unittest.main()
