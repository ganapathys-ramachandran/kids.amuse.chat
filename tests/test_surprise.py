"""🎲 Surprise me (shared/js/surprise.js) on the real front pages of Fun and Games: every card can turn up, and never the same one twice running."""
import html
import json
import os
import re
import sys
import tempfile
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path[:0] = [str(ROOT / "engine"), str(ROOT / "tests")]
import headless  # noqa: E402
from test_narrow import find_chrome  # noqa: E402

# Every tap on a card is caught before it leads away.
TAPS = """
const went = [];
document.addEventListener("click", (e) => { const a = e.target.closest("a"); if (a) { e.preventDefault(); went.push(a.getAttribute("href")); } });
const all = document.querySelectorAll(".jump button");
for (let i = 0; i < 700; i++) all[0].click();
const out = document.createElement("pre"); out.id = "out";
out.textContent = JSON.stringify({ buttons: [...all].map((b) => b.textContent), first: document.querySelector(".jump").firstElementChild === all[0], went });
document.body.append(out);
"""


class SurpriseTest(unittest.TestCase):
    def test_every_card_turns_up(self):
        chrome = find_chrome()
        if not chrome:
            if os.environ.get("CI"):
                self.fail("CI must have Chrome for this test")
            self.skipTest("Chrome not found; set CHROME=/path/to/chrome")
        for part, never in (("fun", {"feelings/"}), ("games", set())):
            with self.subTest(part=part), tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as tmp:
                site = ROOT / part / "site"
                front = (site / "index.html").read_text(encoding="utf-8")
                self.assertIn('<script src="js/shared/surprise.js" defer></script>', front)
                main = re.search(r"<main.*?</main>", front, re.S).group(0)
                page = Path(tmp) / "front.html"
                page.write_text(f'<!doctype html><html lang="en"><meta charset="utf-8"><title>Front</title><body>{main}'
                                f'<script src="{(site / "js" / "shared" / "surprise.js").as_uri()}"></script><script>{TAPS}</script>', encoding="utf-8")
                args = [chrome, "--headless=new", "--disable-gpu", "--host-resolver-rules=MAP * 127.0.0.1:9", f"--user-data-dir={tmp}/profile", "--dump-dom", page.as_uri()]
                if os.environ.get("CI"):
                    args.insert(1, "--no-sandbox")
                out = re.search(r'<pre id="out">(.*?)</pre>', headless.run(args).stdout, re.S)
                self.assertTrue(out, "the page did not finish")
                got = json.loads(html.unescape(out.group(1)))
                cards = set(re.findall(r'class="corner" href="([^"]+)"', main))
                self.assertGreater(len(cards), 15)
                self.assertEqual((got["buttons"], got["first"], len(got["went"])), (["🎲 Surprise me"], True, 700))
                self.assertEqual(set(got["went"]), cards - never)
                self.assertFalse([a for a, b in zip(got["went"], got["went"][1:]) if a == b], "the same one twice running")


if __name__ == "__main__":
    unittest.main()
