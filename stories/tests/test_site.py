"""Static checks for kids.amuse.chat/stories. Stdlib only: python3 -m unittest discover tests

Every Stories page keeps the same promises as the rest of Amuse: nothing to type, nothing stored or
sent, first-party scripts only, one fixed visit-counter pixel per page, and reading aloud only with a
voice that runs on the device. Story pages are generated from content/stories/ by engine/build.py.
"""

import html as html_lib
import json
import re
import shutil
import subprocess
import sys
import tempfile
import unittest
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import parse_qsl, urlsplit

ROOT = Path(__file__).resolve().parent.parent  # stories/
SITE = ROOT / "site"
CONTENT = ROOT / "content" / "stories"
REPO = ROOT.parent
COUNTER_HOST = "amusechat.goatcounter.com"
TOTAL_URL = f"https://{COUNTER_HOST}/counter/TOTAL.json"
AUTHOR = "Ganapathy Subramanian Ramachandran"
CC_BY = "https://creativecommons.org/licenses/by/4.0/"
REPO_URL = "https://github.com/ganapathys-ramachandran/kids.amuse.chat"


def story_files():
    return sorted(p for p in CONTENT.glob("*/*.md") if not p.name.startswith("book."))


def lang_of(md: Path) -> str:
    parts = md.name.split(".")
    return parts[1] if len(parts) == 3 else "en"


def page_path(md: Path) -> str:
    slug = md.name.split(".")[0].split("-", 1)[1]
    lang = lang_of(md)
    return f"{md.parent.name}/{slug}/" + ("" if lang == "en" else f"{lang}/") + "index.html"


PAGES = {"index.html": "/stories"} | {page_path(md): "/stories/" + page_path(md).rsplit("/", 1)[0] for md in story_files()}
LANG = {page_path(md): lang_of(md) for md in story_files()}
ALLOWED_EXTERNAL = {
    "https://www.ganapathy.xyz", "https://ko-fi.com/ganapathy", CC_BY, REPO_URL, f"{REPO_URL}/blob/main/LICENSE", f"{REPO_URL}/blob/main/CONTRIBUTORS.md",
} | {f"https://{COUNTER_HOST}/count?p={p}" for p in PAGES.values()}


class Page(HTMLParser):
    def __init__(self, rel):
        super().__init__()
        self.html = (SITE / rel).read_text(encoding="utf-8")
        self.tags = []
        self.feed(self.html)

    def handle_starttag(self, tag, attrs):
        self.tags.append((tag, dict(attrs)))

    def all(self, tag):
        return [a for t, a in self.tags if t == tag]


def csp(page):
    meta = next(a for a in page.all("meta") if a.get("http-equiv") == "Content-Security-Policy")
    return {p.split()[0]: p.split()[1:] for p in meta["content"].split(";") if p.strip()}


def js_code_only(src):
    src = re.sub(r"/\*.*?\*/", "", src, flags=re.S)
    src = re.sub(r"(?m)^\s*//.*$|(?<=[;,{}()\s])//[^\n\"'`]*$", "", src)
    return re.sub(r'"(?:\\.|[^"\\])*"|\'(?:\\.|[^\'\\])*\'|`(?:\\.|[^`\\])*`', '""', src)


class StoriesSiteTests(unittest.TestCase):
    def setUp(self):
        self.pages = {rel: Page(rel) for rel in PAGES}

    def test_every_page_is_known(self):
        found = sorted(p.relative_to(SITE).as_posix() for p in SITE.rglob("*.html"))
        self.assertEqual(found, sorted(PAGES))
        self.assertGreaterEqual(len(PAGES), 11, "the index and at least five stories, in English and Tamil")

    def test_index_lists_every_story_once(self):
        links = [a["href"] for a in self.pages["index.html"].all("a") if "corner" in a.get("class", "").split()]
        self.assertEqual(sorted(links), sorted(rel.removesuffix("index.html") for rel in PAGES if LANG.get(rel) == "en"))
        tamil = [a["href"] for a in self.pages["index.html"].all("a") if a.get("lang") == "ta"]
        self.assertEqual(sorted(tamil), sorted(rel.removesuffix("index.html") for rel in PAGES if LANG.get(rel) == "ta"))
        self.assertIn('<h2 id="book-panchatantra">', self.pages["index.html"].html)

    def test_story_pages_have_every_page_then_the_moral_and_link_on(self):
        for rel, page in self.pages.items():
            if rel == "index.html":
                continue
            html = page.html
            self.assertGreaterEqual(html.count('<article class="page">'), 4, rel)
            self.assertEqual(html.count('<article class="page moral">'), 1, rel)
            self.assertLess(html.rindex('<article class="page">'), html.index('<article class="page moral">'), rel)
            root = "../" * (rel.count("/"))
            self.assertIn(root, [a.get("href") for a in page.all("a")], f"{rel} links back to all stories")
            self.assertRegex(html, r'<p class="next-story"><a href="(\.\./)+([a-z-]+/)*">', rel)
            self.assertIn(f'<html lang="{LANG[rel]}">', html, rel)
            private = {"en": "device's own voice: nothing is sent anywhere", "ta": "சாதனத்தின் சொந்தக் குரலில்"}[LANG[rel]]
            self.assertIn(private, html, rel)
            self.assertIn('<p class="langs">', html, f"{rel}: a link to the other language")
            ui = json.loads(html_lib.unescape(re.search(r'data-ui="([^"]*)"', html).group(1)))
            self.assertEqual(set(ui), {"back", "next", "read", "pause", "slower", "normal", "theEnd", "noVoice", "tip"}, rel)

    def test_strict_csp_and_no_inline_code(self):
        for rel, page in self.pages.items():
            d = csp(page)
            self.assertEqual(d["default-src"], ["'none'"], rel)
            self.assertEqual(d["style-src"], ["'self'"], rel)
            self.assertEqual(d["script-src"], ["'self'"], rel)
            self.assertEqual(d.get("connect-src"), [TOTAL_URL], f"{rel}: only the public visit total")
            self.assertEqual(sorted(d["img-src"]), sorted(["'self'", "data:", f"https://{COUNTER_HOST}"]), rel)
            self.assertNotIn("media-src", d, rel)
            self.assertNotRegex(page.html, r"\sstyle=|\son[a-z]+=|<script(?![^>]*\ssrc=)", rel)

    def test_scripts_are_local_deferred_and_exist(self):
        for rel, page in self.pages.items():
            for s in page.all("script"):
                src = s.get("src", "")
                self.assertNotRegex(src, r"^(https?:)?//|^/", f"{rel}: {src}")
                self.assertIn("defer", s, f"{rel}: {src}")
                self.assertTrue(((SITE / rel).parent / src).resolve().is_file(), f"{rel}: missing {src}")

    def test_nothing_to_type(self):
        for rel, page in self.pages.items():
            for tag, a in page.tags:
                self.assertNotIn(tag, {"input", "textarea", "select", "form", "iframe", "object", "embed", "video", "audio"}, rel)
                self.assertNotIn("contenteditable", a, rel)

    def test_one_fixed_counter_pixel_per_page(self):
        for rel, page in self.pages.items():
            remote = [a for a in page.all("img") if a.get("src", "").startswith("http")]
            self.assertEqual(len(remote), 1, rel)
            url = urlsplit(remote[0]["src"])
            self.assertEqual((url.netloc, url.path, parse_qsl(url.query)), (COUNTER_HOST, "/count", [("p", PAGES[rel])]), rel)
            self.assertEqual(remote[0].get("referrerpolicy"), "no-referrer", rel)
            self.assertEqual(page.html.count('<p class="visits" hidden>'), 1, rel)

    def test_only_known_external_links_and_safe_new_tabs(self):
        found = set()
        for rel, page in self.pages.items():
            for tag, a in page.tags:
                for attr in ("href", "src"):
                    v = a.get(attr, "")
                    if re.match(r"^(https?:)?//", v):
                        found.add(v)
                        if tag == "a":
                            self.assertEqual((a.get("target"), a.get("rel")), ("_blank", "noopener noreferrer"), v)
                    elif v and not v.startswith(("data:", "#")):
                        self.assertFalse(v.startswith("/"), f"{rel}: {v} must be relative, so /stories/ works under any path")
        self.assertTrue(found <= ALLOWED_EXTERNAL, found - ALLOWED_EXTERNAL)

    def test_no_storage_network_or_tracking_in_js(self):
        banned = ["localStorage", "sessionStorage", "indexedDB", "caches", "cookie", "fetch", "XMLHttpRequest", "WebSocket",
                  "EventSource", "sendBeacon", "Image", "postMessage", "serviceWorker", "location", "history", "referrer",
                  "eval", "Function", "innerHTML", "outerHTML", "insertAdjacentHTML", "write", "import", "Worker",
                  "getUserMedia", "mediaDevices", "MediaRecorder", "Audio", "open"]
        files = sorted((SITE / "js").rglob("*.js"))
        self.assertEqual([f.relative_to(SITE).as_posix() for f in files], ["js/reader.js", "js/shared/visits.js"])
        for f in files:
            code = js_code_only(f.read_text(encoding="utf-8"))
            for b in banned:
                if b == "fetch" and f.name == "visits.js":
                    continue  # the one read of the public visit total (tested at the repo root and in Study)
                self.assertIsNone(re.search(rf"\b{b}\b", code), f"{b} used in {f.name}")
            self.assertNotRegex(code, r"\.(src|href|action)\s*=", f.name)

    def test_reading_aloud_uses_only_on_device_voices(self):
        code = (SITE / "js" / "reader.js").read_text(encoding="utf-8")
        self.assertIn("v.localService", code, "cloud voices would send the story text to a server")
        no_comments = re.sub(r"(?m)^\s*//.*$", "", code)
        self.assertEqual(len(re.findall(r"\bspeechSynthesis\b", no_comments)), 1, "speech is set up in one place")
        self.assertIn("u.voice = voice;", code, "always speak with the chosen on-device voice")

    def test_author_license_and_copyright(self):
        for rel, page in self.pages.items():
            metas = {m.get("name"): m.get("content") for m in page.all("meta")}
            self.assertEqual(metas.get("author"), AUTHOR, rel)
            self.assertIn(CC_BY, [a.get("href") for a in page.all("link") if a.get("rel") == "license"], rel)
        self.assertIn('© 2026 <a href="https://www.ganapathy.xyz" target="_blank" rel="noopener noreferrer">Ganapathy Subramanian Ramachandran</a>', self.pages["index.html"].html, "the name links to www.ganapathy.xyz")

    def test_shared_visits_matches_shared(self):
        self.assertEqual((SITE / "js" / "shared" / "visits.js").read_text(encoding="utf-8"),
                         (REPO / "shared" / "js" / "visits.js").read_text(encoding="utf-8"))


class StoryContentTests(unittest.TestCase):
    """The Markdown itself, and that broken Markdown stops the build."""

    def test_translations_have_the_same_pictures_as_the_english(self):
        for md in story_files():
            if lang_of(md) == "en":
                continue
            english = md.with_name(md.name.split(".")[0] + ".md")
            arts = lambda f: re.findall(r"(?m)^## (.+)$", f.read_text(encoding="utf-8"))
            self.assertEqual(arts(md), arts(english), md.name)

    def test_stories_are_kind_short_and_plain(self):
        for md in story_files():
            text = md.read_text(encoding="utf-8")
            body = text.split("\n---\n", 1)[1]
            words = len(re.findall(r"[^\s#]+", re.sub(r"(?m)^## .*$", "", body)))
            self.assertLess(words, 700, f"{md.name}: keep stories short enough to listen to in one go")
            self.assertNotRegex(body, r"(?i)\b(kill|killed|blood|die|died|dead|stupid|hate)\b", f"{md.name}: gentle words only")
            for para in re.split(r"\n\s*\n", body):
                if para.strip() and not para.startswith("## "):
                    for sentence in re.split(r"(?<=[.!?])\s+", " ".join(para.split())):
                        self.assertLessEqual(len(sentence.split()), 30, f"{md.name}: a long sentence is hard to follow aloud: {sentence[:60]}")

    def broken(self, name, text):
        """Copy the part to a temp repo, add one broken story, and expect engine/build.py to refuse it."""
        with tempfile.TemporaryDirectory() as tmp:
            tmp = Path(tmp)
            shutil.copytree(REPO / "engine", tmp / "engine")
            shutil.copytree(REPO / "shared", tmp / "shared")
            shutil.copytree(ROOT, tmp / "stories", ignore=shutil.ignore_patterns("tests", "__pycache__"))
            (tmp / "stories" / "content" / "stories" / "panchatantra" / name).write_text(text, encoding="utf-8")
            proc = subprocess.run([sys.executable, str(tmp / "engine" / "build.py")], capture_output=True, text=True, cwd=tmp)
            return proc.returncode, proc.stderr

    def test_build_refuses_broken_stories(self):
        good_pages = "".join(f"## 🌳\nPage {n} of the story.\n\n" for n in range(4))
        cases = {
            "06-no-moral.md": "---\ntitle: T\nemoji: 🐒\nsummary: S\n---\n\n" + good_pages,
            "06-too-short.md": "---\ntitle: T\nemoji: 🐒\nsummary: S\nmoral: M\n---\n\n## 🌳\nOnly one page.\n",
            "06-words-as-art.md": "---\ntitle: T\nemoji: 🐒\nsummary: S\nmoral: M\n---\n\n## A tree\nText.\n\n" + good_pages,
            "06-html.md": "---\ntitle: T\nemoji: 🐒\nsummary: S\nmoral: M\n---\n\n## 🌳\n<b>Bold</b> text.\n\n" + good_pages,
            "06-link.md": "---\ntitle: T\nemoji: 🐒\nsummary: S\nmoral: M\n---\n\n## 🌳\nSee https://example.com now.\n\n" + good_pages,
            "06-empty-page.md": "---\ntitle: T\nemoji: 🐒\nsummary: S\nmoral: M\n---\n\n## 🌳\n\n" + good_pages,
            "06-bad-voices.md": "---\ntitle: T\nemoji: 🐒\nsummary: S\nvoices: lion=roaring\nmoral: M\n---\n\n" + good_pages,
            "01-monkey-and-crocodile.xx.md": "---\ntitle: T\nemoji: 🐒\nsummary: S\nmoral: M\n---\n\n" + good_pages,
            "09-no-english.ta.md": "---\ntitle: T\nemoji: 🐒\nsummary: S\nmoral: M\n---\n\n" + good_pages,
            "01-monkey-and-crocodile.ta.md": "---\ntitle: T\nemoji: 🐒\nsummary: S\nmoral: M\n---\n\n" + good_pages,
            "bad name.md": "---\ntitle: T\nemoji: 🐒\nsummary: S\nmoral: M\n---\n\n" + good_pages,
        }
        for name, text in cases.items():
            code, err = self.broken(name, text)
            self.assertNotEqual(code, 0, f"{name} should fail the build")
            self.assertIn("error:", err, name)
        code, err = self.broken("06-a-good-one.md", "---\ntitle: T\nemoji: 🐒\nsummary: S\nmoral: M\n---\n\n" + good_pages)
        self.assertEqual(code, 0, err)


if __name__ == "__main__":
    unittest.main()
