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

HARNESS = Path(__file__).resolve().parent / "browser" / "index.html"  # the AI lesson
SITE = Path(__file__).resolve().parent.parent / "site"
CODING_HARNESS = Path(__file__).resolve().parent / "browser" / "coding.html"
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
    profile = tempfile.mkdtemp(prefix="study-amuse-chrome-")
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


def make_lesson_harness(lesson, out):
    """A lesson's real page, with the CSP and counter pixel removed and the tests added: the privacy spy first,
    and a recorder in place of the chapter counter, so tests never add fake visits."""
    page = (SITE / lesson / "index.html").read_text(encoding="utf-8")
    page = re.sub(r'  <meta http-equiv="Content-Security-Policy"[^>]*>\n', "", page)
    page = re.sub(r'  <img class="gc-pixel"[^>]*>\n', "", page)
    scripts = re.findall(r'  <script src="\.\./(js/[^"]+)" defer></script>\n', page)
    page = re.sub(r'  <script src="[^"]+" defer></script>\n', "", page).replace('href="../styles.css"', 'href="../../site/styles.css"')
    tags = '<pre id="results" data-status="running">[]</pre>\n<script src="spy.js"></script>\n'
    # A pretend voice, so the tests know what was said and nobody has to listen. Only Tamil and Hindi have one.
    tags += ('<script>window.__said = []; window.SpeechSynthesisUtterance = function (text) { this.text = text; }; '
             'Object.defineProperty(window, "speechSynthesis", { value: { speaking: false, pending: false, cancel() {}, addEventListener() {}, '
             'getVoices: () => ["ta-IN", "hi-IN"].map((lang) => ({ lang, name: lang, localService: true })), '
             'speak(u) { if (u.volume !== 0) window.__said.push(u.text); u.onstart(); } } });</script>\n')
    for src in scripts:
        tags += f'<script src="../../site/{src}"></script>\n'
        if src.endswith("/counter.js"):
            tags += ("<script>window.__countSent = []; window.IdlyCount = Object.assign({}, window.IdlyCount, "
                     "window.IdlyCount.createCounter((url) => window.__countSent.push(url), window.IdlyCount.table));</script>\n")
    out.write_text(page.replace("</body>", tags + '<script src="keyboard.js"></script>\n<script src="lesson-tests.js"></script>\n</body>'), encoding="utf-8")
    return out


class BrowserTests(unittest.TestCase):
    def check(self, harness, minimum):
        chrome = find_chrome()
        if not chrome:
            if os.environ.get("CI"):
                self.fail("Chrome not found in CI")
            self.skipTest("Chrome not found; set CHROME=/path/to/chrome")
        status, results = run_harness(chrome, harness)
        failures = [r for r in results if not r["ok"]]
        report = "\n".join(f"  {'ok  ' if r['ok'] else 'FAIL'} {r['name']}" + ("" if r["ok"] else f"\n       {r['error']}") for r in results)
        if os.environ.get("VERBOSE_BROWSER_TESTS"):
            print(f"\n{harness.name}:\n" + report)
        self.assertEqual(failures, [], "\n" + report)
        self.assertEqual(status, "pass", f"harness did not finish (status {status}); ran {len(results)} tests\n{report}")
        self.assertGreaterEqual(len(results), minimum)

    def test_chat_games_and_privacy_in_a_real_browser(self):
        self.check(HARNESS, 20)

    def test_coding_lesson_robot_and_privacy_in_a_real_browser(self):
        self.check(CODING_HARNESS, 15)

    def test_quiz_lessons_in_a_real_browser(self):
        for lesson in ("maths", "science", "tamil", "hindi", "sanskrit", "spanish", "german", "french", "mandarin"):
            with self.subTest(lesson=lesson):
                harness = make_lesson_harness(lesson, HARNESS.parent / f"_{lesson}.html")
                try:
                    self.check(harness, 5)
                finally:
                    harness.unlink(missing_ok=True)


if __name__ == "__main__":
    unittest.main()
