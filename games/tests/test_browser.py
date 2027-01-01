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
HARNESS = BROWSER / "maze.html"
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
    profile = tempfile.mkdtemp(prefix="games-amuse-chrome-")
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
    """Each game's harness page: play it in headless Chrome, then check nothing was stored or sent."""

    def check(self, game, minimum):
        chrome = find_chrome()
        if not chrome:
            if os.environ.get("CI"):
                self.fail("Chrome not found in CI")
            self.skipTest("Chrome not found; set CHROME=/path/to/chrome")
        status, results = run_harness(chrome, BROWSER / f"{game}.html")
        failures = [r for r in results if not r["ok"]]
        report = "\n".join(f"  {'ok  ' if r['ok'] else 'FAIL'} {r['name']}" + ("" if r["ok"] else f"\n       {r['error']}") for r in results)
        if os.environ.get("VERBOSE_BROWSER_TESTS"):
            print(f"\n{game}:\n" + report)
        self.assertEqual(failures, [], "\n" + report)
        self.assertEqual(status, "pass", f"harness did not finish (status {status}); ran {len(results)} tests\n{report}")
        self.assertGreaterEqual(len(results), minimum)

    def test_maze(self):
        self.check("maze", 6)

    def test_memory(self):
        self.check("memory", 6)

    def test_spot(self):
        self.check("spot", 5)

    def test_rhythm(self):
        self.check("rhythm", 5)

    def test_abc(self):
        self.check("abc", 5)

    def test_tamil(self):
        self.check("tamil", 5)

    def test_trace(self):
        self.check("trace", 18)

    def test_words(self):
        self.check("words", 5)

    def test_sudoku(self):
        self.check("sudoku", 6)

    def test_snake(self):
        self.check("snake", 5)

    def test_rangoli(self):
        self.check("rangoli", 8)

    def test_trail(self):
        self.check("trail", 7)

    def test_quilt(self):
        self.check("quilt", 7)

    def test_bike(self):
        self.check("bike", 7)

    def test_tumble(self):
        self.check("tumble", 5)

    def test_slice(self):
        self.check("slice", 6)

    def test_ladders(self):
        self.check("ladders", 5)

    def test_pallanguzhi(self):
        self.check("pallanguzhi", 5)

    def test_jigsaw(self):
        self.check("jigsaw", 6)

    def test_twins(self):
        self.check("twins", 5)

    def test_tower(self):
        self.check("tower", 6)

    def test_three(self):
        self.check("three", 5)

    def test_clocks(self):
        self.check("clocks", 4)

    def test_boxes(self):
        self.check("boxes", 5)

    def test_learnchess(self):
        self.check("learnchess", 8)

    def test_chess(self):
        self.check("chess", 10)


if __name__ == "__main__":
    unittest.main()
