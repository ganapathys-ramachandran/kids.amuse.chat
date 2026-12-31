"""Runs every chat in content/chats.md in headless Chrome (a new chat is tested without writing a test) and reports each in-browser test.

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
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

BROWSER = Path(__file__).resolve().parent / "browser"
SITE = BROWSER.parent.parent / "site"
sys.path.insert(0, str(BROWSER.parent.parent.parent / "engine"))
import build  # noqa: E402
import headless  # noqa: E402

CHATS = build.table(build.front_matter((SITE.parent / "content" / "chats.md").read_text(encoding="utf-8"), "chats.md")[1], "chats.md")
HARNESS = """<!DOCTYPE html>
<html lang="en">
<head><meta charset="utf-8"><title>Fun browser tests</title><link rel="stylesheet" href="{css}"></head>
<body data-tool="{id}" data-script="{script}">
  <section id="fun" class="fun-chat" data-tables="{tables}"></section>
  <pre id="results" data-status="running">[]</pre>
  {scripts}
</body>
</html>"""


def harness_for(chat):
    """The same element and scripts as the chat's real page, with the spy first and the tests last."""
    js = SITE / "js"
    files = [BROWSER / "spy.js", *(js / f"data-{n}.js" for n in chat["tables"].split()), js / "fun-logic.js", js / "fun-chat.js",
             js / f"{chat['script']}.js", BROWSER / "fun-tests.js"]
    tags = "\n  ".join(f'<script src="{f.as_uri()}"></script>' for f in files)
    return HARNESS.format(css=(SITE / "styles.css").as_uri(), scripts=tags, id=chat["id"], script=chat["script"], tables=chat["tables"])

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


def run_harness(chrome, harness):
    profile = tempfile.mkdtemp(prefix="fun-amuse-chrome-")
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
    """Each Fun chat in headless Chrome: every joke and question, then check nothing was stored or sent."""

    def check(self, tool, minimum):
        chrome = find_chrome()
        if not chrome:
            if os.environ.get("CI"):
                self.fail("Chrome not found in CI")
            self.skipTest("Chrome not found; set CHROME=/path/to/chrome")
        with tempfile.TemporaryDirectory() as tmp:
            page = Path(tmp) / f"{tool}.html"
            page.write_text(harness_for(next(c for c in CHATS if c["id"] == tool)), encoding="utf-8")
            status, results = run_harness(chrome, page)
        failures = [r for r in results if not r["ok"]]
        report = "\n".join(f"  {'ok  ' if r['ok'] else 'FAIL'} {r['name']}" + ("" if r["ok"] else f"\n       {r['error']}") for r in results)
        if os.environ.get("VERBOSE_BROWSER_TESTS"):
            print(f"\n{tool}:\n" + report)
        self.assertEqual(failures, [], "\n" + report)
        self.assertEqual(status, "pass", f"harness did not finish (status {status})\n{report}")
        self.assertGreaterEqual(len(results), minimum)

    def test_surprise_me_on_the_front_page(self):
        """The real page's own cards, with every tap on one caught before it leads away."""
        chrome = find_chrome()
        if not chrome:
            self.skipTest("Chrome not found; set CHROME=/path/to/chrome") if not os.environ.get("CI") else self.fail("Chrome not found in CI")
        main = re.search(r"<main.*?</main>", (SITE / "index.html").read_text(encoding="utf-8"), re.S).group(0)
        with tempfile.TemporaryDirectory() as tmp:
            page = Path(tmp) / "front.html"
            page.write_text(f"""<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><title>Fun</title></head><body>{main}
              <pre id="results" data-status="running">[]</pre><script src="{(SITE / "js" / "surprise.js").as_uri()}"></script>
              <script>
                const went = [];
                document.addEventListener("click", (e) => {{ const a = e.target.closest("a"); if (a) {{ e.preventDefault(); went.push(a.getAttribute("href")); }} }});
                const all = document.querySelectorAll(".jump button");
                for (let i = 0; i < 600; i++) all[0].click();
                const out = document.getElementById("results");
                out.textContent = JSON.stringify({{ buttons: [...all].map((b) => b.textContent), first: document.querySelector(".jump").firstElementChild === all[0], went }});
                out.dataset.status = "pass";
              </script></body></html>""", encoding="utf-8")
            _, got = run_harness(chrome, page)
        self.assertEqual((got["buttons"], got["first"]), (["🎲 Surprise me"], True))
        self.assertEqual(len(got["went"]), 600)
        self.assertEqual(set(got["went"]), {f"{c['id']}/" for c in CHATS} - {"feelings/"}, "every chat turns up, but never Feelings")
        self.assertFalse([a for a, b in zip(got["went"], got["went"][1:]) if a == b], "never the same one twice running")

    def test_every_chat(self):
        # Three at a time: each is its own Chrome.
        with ThreadPoolExecutor(3) as pool:
            for chat, done in [(c, pool.submit(self.check, c["id"], 2)) for c in CHATS]:
                with self.subTest(chat=chat["id"]):
                    done.result()


if __name__ == "__main__":
    unittest.main()
