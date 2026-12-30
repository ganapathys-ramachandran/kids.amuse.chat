"""High contrast mode (Windows and some browsers) swaps a page's colours for a few strong ones. Good for words; but where the
colour is the thing itself (a paint pot, a falling block, a black piano key), every one of them must still look different."""

import html
import json
import os
import re
import sys
import tempfile
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path[:0] = [str(ROOT / "tests"), str(ROOT / "engine"), str(ROOT / "tools")]
import assemble_site  # noqa: E402
import headless  # noqa: E402
from test_narrow import find_chrome  # noqa: E402

# page, what to tap first, and the things whose colours must all differ from each other (one of each)
THINGS = [
    ["games/tumble/index.html", ["Start"], [".tumble", ".tb:not(.on)", ".tumble-next .tb.on"]],
    ["games/snake/index.html", [], [".sc:not(.snake):not(.food)", ".sc.food", ".sc.snake"]],
    ["games/quilt/index.html", ["Hint", "Hint"], [".qc:not(.ok):not(.p0):not(.p1)", ".qc.ok"]],
    ["games/chess/index.html", [], [".cb.light", ".cb.dark"]],
    ["games/rangoli/index.html", [], [f".swatch:nth-child({n})" for n in range(1, 8)]],
    ["art/draw/index.html", [], [f".swatch:nth-child({n})" for n in range(1, 10)]],
    ["art/colour/index.html#fish", [], [f".swatch:nth-of-type({n})" for n in range(1, 8)]],
    ["study/index.html", [], [".face-idly", ".face-idly span"]],
    ["music/index.html", [], [".key.white", ".key.black"]],
    ["music/index.html", [], [".logo", ".logo span"]],
]

SCRIPT = """
(async () => {
  const found = [], wait = (ms) => new Promise((r) => setTimeout(r, ms));
  for (const [page, taps, things] of THINGS) {
    const f = document.createElement("iframe");
    f.style.cssText = "width:375px;height:667px;border:0";
    f.src = page; document.body.append(f);
    await new Promise((r) => { f.onload = r; }); await wait(300);
    const d = f.contentDocument, w = f.contentWindow;
    for (const t of taps) { [...d.querySelectorAll("button")].find((b) => b.textContent.includes(t)).click(); await wait(100); }
    const looks = things.map((sel) => { const e = d.querySelector(sel); if (!e) return `${sel} is missing`; const c = w.getComputedStyle(e); return c.backgroundColor + c.backgroundImage; });
    found.push([page, w.matchMedia("(forced-colors: active)").matches, looks]); f.remove();
  }
  const out = document.createElement("pre"); out.id = "out"; out.textContent = JSON.stringify(found); document.body.append(out);
})();
"""


class HighContrastTest(unittest.TestCase):
    maxDiff = None

    def test_colours_that_mean_something_stay(self):
        chrome = find_chrome()
        if not chrome:
            if os.environ.get("CI"):
                self.fail("CI must have Chrome for this test")
            self.skipTest("Chrome not found; set CHROME=/path/to/chrome")
        with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as tmp:
            site = (Path(tmp) / "site").resolve()
            assemble_site.assemble(site)
            harness = site / "_contrast.html"
            harness.write_text(f"<!doctype html><body><script>{SCRIPT.replace('THINGS', json.dumps(THINGS))}</script>", encoding="utf-8")
            args = [chrome, "--headless=new", "--disable-gpu", "--allow-file-access-from-files", "--host-resolver-rules=MAP * 127.0.0.1:9", "--force-high-contrast",
                    f"--user-data-dir={tmp}/profile", "--virtual-time-budget=60000", "--dump-dom", harness.as_uri()]
            if os.environ.get("CI"):
                args.insert(1, "--no-sandbox")
            out = re.search(r'<pre id="out">(.*?)</pre>', headless.run(args).stdout, re.S)
            self.assertTrue(out, "the harness did not finish")
            found = json.loads(html.unescape(out.group(1)))
        self.assertEqual([f[0] for f in found if not f[1]], [], "high contrast really was on")
        for page, _, looks in found:
            with self.subTest(page=page):
                self.assertFalse([x for x in looks if x.endswith("missing")])
                self.assertEqual(len(set(looks)), len(looks), looks)


if __name__ == "__main__":
    unittest.main()
