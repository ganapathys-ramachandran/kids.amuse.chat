"""A grandparent's phone, with its letters set to 150% or 200%: on every kind of page the header stays small or scrolls away, nothing slides
sideways, and the buttons that turn a story's pages are on the screen (2026-12-29: at 200% the header had been two thirds of it)."""
import html
import json
import os
import re
import sys
import tempfile
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path[:0] = [str(ROOT / "tools"), str(ROOT / "engine"), str(ROOT / "tests")]
import assemble_site  # noqa: E402
import headless  # noqa: E402
from test_narrow import WIDE, find_chrome  # noqa: E402

PAGES = ["index.html", "study/index.html", "games/index.html", "games/chess/index.html", "games/ladders/index.html", "stories/index.html",
         "stories/panchatantra/little-birds-and-the-sea/ta/index.html", "fun/index.html", "art/index.html", "music/index.html"]
SCRIPT = """
const found = [], wait = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  for (const page of PAGES) {
    const f = document.createElement("iframe");
    f.style.cssText = "width:375px;height:667px;border:0";
    f.src = page; document.body.append(f);
    await new Promise((r) => { f.onload = r; }); await wait(300);
    const d = f.contentDocument, w = f.contentWindow, bad = [], css = (e) => w.getComputedStyle(e);
    const head = d.querySelector(".site-header, header"), tall = head.getBoundingClientRect().height;
    if (tall > 667 * (css(head).position === "sticky" ? 0.28 : 0.5)) bad.push(`the header is ${Math.round(tall)} px tall`);
    const over = d.documentElement.scrollWidth - 375;
    if (over > 0) bad.push(`slides sideways by ${over} px`);
    for (const e of d.querySelectorAll(".reader-bar .btn, .chess-modes .btn, .chess-options .btn, .seg-btn, .sections a, .pad")) {
      const r = e.getBoundingClientRect(), t = d.createRange(); t.selectNodeContents(e); const q = t.getBoundingClientRect();
      if (r.left < -1 || r.right > 376) bad.push(`${e.textContent.trim()} is off the screen`);
      if (e.matches(".btn, .seg-btn, .pad") && (q.left < r.left - 2 || q.right > r.right + 2)) bad.push(`${e.textContent.trim()} sticks out of its button`);
    }
    found.push([page, css(d.documentElement).fontSize, bad]); f.remove();
  }
  const out = document.createElement("pre"); out.id = "out"; out.textContent = JSON.stringify(found); document.body.append(out);
})();
"""


class BigLettersTest(unittest.TestCase):
    maxDiff = None

    def test_every_kind_of_page_copes_with_big_letters(self):
        chrome = find_chrome()
        if not chrome:
            if os.environ.get("CI"):
                self.fail("CI must have Chrome for this test")
            self.skipTest("Chrome not found; set CHROME=/path/to/chrome")
        with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as tmp:
            site = (Path(tmp) / "site").resolve()
            assemble_site.assemble(site)
            home = site / "index.html"  # it names its stylesheet from the root; there is none on file://
            home.write_text(home.read_text(encoding="utf-8").replace('"/', '"'), encoding="utf-8")
            for css in site.rglob("styles.css"):  # letters as wide as on Linux and some phones: with a Mac's own the test passed here and failed on GitHub (2026-12-29)
                css.write_text(css.read_text(encoding="utf-8") + WIDE, encoding="utf-8")
            harness = site / "_big.html"
            harness.write_text(f"<!doctype html><body><script>{SCRIPT.replace('PAGES', json.dumps(PAGES))}</script>", encoding="utf-8")
            for size in (24, 32):
                with self.subTest(size=size):
                    args = [chrome, "--headless=new", "--disable-gpu", "--hide-scrollbars", "--allow-file-access-from-files", "--host-resolver-rules=MAP * 127.0.0.1:9",
                            f"--blink-settings=defaultFontSize={size}", f"--user-data-dir={tmp}/profile{size}", "--virtual-time-budget=60000", "--dump-dom", harness.as_uri()]
                    if os.environ.get("CI"):
                        args.insert(1, "--no-sandbox")
                    out = re.search(r'<pre id="out">(.*?)</pre>', headless.run(args).stdout, re.S)
                    self.assertTrue(out, "the harness did not finish")
                    found = json.loads(html.unescape(out.group(1)))
                    self.assertEqual([f[1] for f in found], [f"{size}px"] * len(PAGES), "the letters really were that big")
                    self.assertEqual({f[0]: f[2] for f in found if f[2]}, {})


if __name__ == "__main__":
    unittest.main()
