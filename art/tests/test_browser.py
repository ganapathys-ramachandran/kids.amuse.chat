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
import sys
import tempfile
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent.parent / "engine"))
import headless  # noqa: E402

BROWSER = Path(__file__).resolve().parent / "browser"
HARNESS = BROWSER / "draw.html"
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
    profile = tempfile.mkdtemp(prefix="art-amuse-chrome-")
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
        proc = headless.run(cmd)
    finally:
        shutil.rmtree(profile, ignore_errors=True)
    m = re.search(r'<pre id="results" data-status="(\w+)">(.*?)</pre>', proc.stdout, re.S)
    if not m:
        raise AssertionError(f"no results from Chrome (exit {proc.returncode}): {proc.stderr[-500:]}")
    return m.group(1), json.loads(html.unescape(m.group(2)))


class BrowserTests(unittest.TestCase):
    """Each Art tool in headless Chrome: draw, colour and save, then check nothing was stored or sent."""

    def check(self, tool, minimum):
        chrome = find_chrome()
        if not chrome:
            if os.environ.get("CI"):
                self.fail("Chrome not found in CI")
            self.skipTest("Chrome not found; set CHROME=/path/to/chrome")
        status, results = run_harness(chrome, BROWSER / f"{tool}.html")
        failures = [r for r in results if not r["ok"]]
        report = "\n".join(f"  {'ok  ' if r['ok'] else 'FAIL'} {r['name']}" + ("" if r["ok"] else f"\n       {r['error']}") for r in results)
        if os.environ.get("VERBOSE_BROWSER_TESTS"):
            print(f"\n{tool}:\n" + report)
        self.assertEqual(failures, [], "\n" + report)
        self.assertEqual(status, "pass", f"harness did not finish (status {status})\n{report}")
        self.assertGreaterEqual(len(results), minimum)

    def test_draw(self):
        self.check("draw", 8)

    def test_colour(self):
        self.check("colour", 7)

    def test_mix(self):
        self.check("mix", 4)

    def test_kolam(self):
        self.check("kolam", 6)

    def test_number(self):
        self.check("number", 5)

    def test_dots(self):
        self.check("dots", 7)

    def test_flip(self):
        self.check("flip", 6)


if __name__ == "__main__":
    unittest.main()
