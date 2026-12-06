"""Runs tests/browser/index.html in headless Chrome and reports each in-browser test.

No dependencies: uses the Chrome already on the machine (macOS app, or google-chrome on Linux/CI).
Timers are fast-forwarded with --virtual-time-budget, so the chat's typing delays cost nothing.

Locally, if no Chrome is found the test is skipped. In CI (CI=true) a missing Chrome is a failure.
Set CHROME=/path/to/chrome to choose a browser.
"""

import html
import json
import os
import re
import shutil
import subprocess
import tempfile
import unittest
from pathlib import Path

BROWSER = Path(__file__).resolve().parent / "browser"
SITE = Path(__file__).resolve().parent.parent / "site"
HARNESS = BROWSER / "_story.html"
CANDIDATES = [
    os.environ.get("CHROME", ""),
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    "/Applications/Chromium.app/Contents/MacOS/Chromium",
    "google-chrome",
    "google-chrome-stable",
    "chromium",
    "chromium-browser",
]


def find_chrome():
    for c in CANDIDATES:
        if not c:
            continue
        path = c if os.path.isabs(c) else shutil.which(c)
        if path and os.access(path, os.X_OK):
            return path
    return None


def run_harness(chrome, harness=HARNESS):
    profile = tempfile.mkdtemp(prefix="stories-amuse-chrome-")
    try:
        cmd = [
            chrome,
            "--headless=new",
            "--disable-gpu",
            "--no-first-run",
            "--no-default-browser-check",
            "--disable-extensions",
            "--disable-background-networking",
            f"--user-data-dir={profile}",
            "--virtual-time-budget=14400000",
            "--dump-dom",
            harness.as_uri(),
        ]
        if os.environ.get("CI"):
            cmd.insert(1, "--no-sandbox")  # CI containers lack the user namespaces Chrome's sandbox needs
        proc = subprocess.run(cmd, capture_output=True, text=True, timeout=300)
    finally:
        shutil.rmtree(profile, ignore_errors=True)
    m = re.search(r'<pre id="results" data-status="(\w+)">(.*?)</pre>', proc.stdout, re.S)
    if not m:
        raise AssertionError(f"no results from Chrome (exit {proc.returncode}): {proc.stderr[-500:]}")
    return m.group(1), json.loads(html.unescape(m.group(2)))



STORY = SITE / "panchatantra" / "monkey-and-crocodile" / "index.html"
TAMIL = SITE / "panchatantra" / "monkey-and-crocodile" / "ta" / "index.html"


def make_harness(story: Path, out: Path, voices: str) -> Path:
    """The real story page, with the CSP and counter pixel removed and the test scripts added: a fake
    speech engine (so reading aloud can be checked without sound), the privacy spy, then the tests."""
    page = story.read_text(encoding="utf-8")
    page = re.sub(r'  <meta http-equiv="Content-Security-Policy"[^>]*>\n', "", page)
    page = re.sub(r'  <img class="gc-pixel"[^>]*>\n', "", page)
    root = "../../../" if story.parent.name == "ta" else "../../"
    page = page.replace(f'  <script src="{root}js/shared/visits.js" defer></script>\n', "")  # the visit total has its own tests
    page = page.replace(f'href="{root}styles.css"', 'href="../../site/styles.css"')
    page = page.replace(f'<script src="{root}js/reader.js" defer></script>',
                        f'<script>window.__voices = {voices};</script>\n  <script src="spy.js"></script>\n  <script src="fake-speech.js"></script>\n'
                        '  <script src="../../site/js/reader.js" defer></script>\n  <script src="story-tests.js" defer></script>')
    page = page.replace("</body>", '  <pre id="results" data-status="running">[]</pre>\n</body>')
    out.write_text(page, encoding="utf-8")
    return out


class BrowserTests(unittest.TestCase):
    """A real story page in headless Chrome: page turning, reading aloud (fake voice), privacy."""

    def check(self, voices, minimum, story=STORY):
        chrome = find_chrome()
        if not chrome:
            if os.environ.get("CI"):
                self.fail("Chrome not found in CI")
            self.skipTest("Chrome not found; set CHROME=/path/to/chrome")
        harness = make_harness(story, BROWSER / "_story.html", voices)
        try:
            status, results = run_harness(chrome, harness)
        finally:
            harness.unlink(missing_ok=True)
        failures = [r for r in results if not r["ok"]]
        report = "\n".join(f"  {'ok  ' if r['ok'] else 'FAIL'} {r['name']}" + ("" if r["ok"] else f"\n       {r['error']}") for r in results)
        if os.environ.get("VERBOSE_BROWSER_TESTS"):
            print("\n" + report)
        self.assertEqual(failures, [], "\n" + report)
        self.assertEqual(status, "pass", f"harness did not finish (status {status})\n{report}")
        self.assertGreaterEqual(len(results), minimum)

    def test_story_with_a_voice(self):
        self.check('[{"name": "Cloud", "lang": "en-US", "localService": false}, {"name": "Local", "lang": "en-GB", "localService": true}]', 6)

    def test_tamil_story_with_a_tamil_voice(self):
        self.check('[{"name": "Local", "lang": "en-IN", "localService": true}, {"name": "Vani", "lang": "ta-IN", "localService": true}]', 5, TAMIL)

    def test_story_without_an_on_device_voice(self):
        self.check('[{"name": "Cloud", "lang": "en-US", "localService": false}]', 3)


if __name__ == "__main__":
    unittest.main()
