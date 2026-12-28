"""No page of the assembled site slides sideways on the narrowest phones (320 px). Long words, above all Tamil ones, are what breaks it.
Letters are wider on some devices, so every page is measured with wide ones (Verdana, or DejaVu on Linux). Every page is loaded in an iframe in headless Chrome, with the network off. Skipped locally without Chrome, required in CI.
"""

import html
import json
import os
import re
import shutil
import sys
import tempfile
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "tools"))
import assemble_site  # noqa: E402

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "engine"))
import headless  # noqa: E402

WIDTH = 305  # a 320 px phone, less a scrollbar
CANDIDATES = [os.environ.get("CHROME", ""), "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
              "/Applications/Chromium.app/Contents/MacOS/Chromium", "google-chrome", "google-chrome-stable", "chromium", "chromium-browser"]
SCRIPT = """
const pages = PAGES, found = [];
let i = 0, open = 0;
function next() {
  if (i >= pages.length) {
    if (!open) { const o = document.createElement("pre"); o.id = "out"; o.textContent = JSON.stringify(found); document.body.append(o); }
    return;
  }
  const page = pages[i++];
  const f = document.createElement("iframe");
  open++;
  f.style.cssText = "width:WIDTHpx;height:640px;border:0";
  f.onload = () => setTimeout(() => {
    const de = f.contentDocument.documentElement;
    found.push([page, de.clientWidth, de.scrollWidth - de.clientWidth, f.contentDocument.styleSheets.length,
      Math.min(...[...f.contentDocument.querySelectorAll(".dot, .cb, .letter")].map((e) => e.offsetWidth), 999)]);
    f.remove(); open--; next();
  }, 900);
  f.src = page;
  document.body.append(f);
}
for (let k = 0; k < 8; k++) next();
"""


def find_chrome():
    for c in filter(None, CANDIDATES):
        path = c if os.path.isabs(c) else shutil.which(c)
        if path and os.access(path, os.X_OK):
            return path
    return None


class NarrowPhoneTests(unittest.TestCase):
    maxDiff = None

    def test_no_page_slides_sideways(self):
        chrome = find_chrome()
        if not chrome:
            if os.environ.get("CI"):
                self.fail("CI must have Chrome for this test")
            self.skipTest("Chrome not found; set CHROME=/path/to/chrome")
        with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as tmp:
            site = (Path(tmp) / "site").resolve()
            assemble_site.assemble(site)
            for page in (site / "index.html", site / "404.html"):  # these two name their stylesheet from the root; there is none on file://
                page.write_text(page.read_text(encoding="utf-8").replace('"/', '"'), encoding="utf-8")
            for css in site.rglob("styles.css"):
                css.write_text(css.read_text(encoding="utf-8") + "\nhtml, body, button { font-family: Verdana, 'DejaVu Sans', 'Amuse Letters', sans-serif; }\n", encoding="utf-8")
            pages = sorted(str(p.relative_to(site)) for p in site.rglob("*.html"))
            script = SCRIPT.replace("PAGES", json.dumps(pages)).replace("WIDTH", str(WIDTH))
            harness = site / "_narrow.html"
            harness.write_text(f"<!doctype html><body><script>{script}</script>", encoding="utf-8")
            args = [chrome, "--headless=new", "--disable-gpu", "--hide-scrollbars", "--allow-file-access-from-files", "--host-resolver-rules=MAP * 127.0.0.1:9",
                    f"--user-data-dir={tmp}/profile", "--virtual-time-budget=300000", "--dump-dom", harness.as_uri()]
            if os.environ.get("CI"):
                args.insert(1, "--no-sandbox")
            dom = headless.run(args, 170).stdout
        out = re.search(r'<pre id="out">(.*?)</pre>', dom, re.S)
        self.assertTrue(out, "the harness did not finish")
        found = json.loads(html.unescape(out.group(1)))
        self.assertEqual(sorted(f[0] for f in found), pages, "every page was measured")
        self.assertEqual([f[0] for f in found if f[1] != WIDTH or not f[3]], [], "each page had its width and its styles")
        self.assertEqual([f"{page} by {over} px" for page, _, over, *_ in found if over > 0], [], "pages wider than the phone")
        boards = {page: small for page, *_, small in found if small < 999}
        self.assertEqual(sorted(boards), [f"games/{g}/index.html" for g in ("chess", "rangoli", "words")])
        self.assertEqual({p: w for p, w in boards.items() if w < 24}, {}, "squares too small for a finger")


if __name__ == "__main__":
    unittest.main()
