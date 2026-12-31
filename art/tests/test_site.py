"""Static checks for kids.amuse.chat/art. Stdlib only: python3 -m unittest discover tests

Every Art page keeps the same promises as the rest of Amuse: nothing to type, nothing stored or sent,
first-party scripts only, one fixed visit-counter pixel per page. Pictures stay on the device; the only
file the site ever makes is the picture a child chooses to save, through js/save.js.
"""

import re
import unittest
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import parse_qsl, urlsplit

ROOT = Path(__file__).resolve().parent.parent  # art/
SITE = ROOT / "site"
REPO = ROOT.parent
COUNTER_HOST = "amusechat.goatcounter.com"
TOTAL_URL = f"https://{COUNTER_HOST}/counter/TOTAL.json"
AUTHOR = "Ganapathy Subramanian Ramachandran"
CC_BY = "https://creativecommons.org/licenses/by/4.0/"
REPO_URL = "https://github.com/ganapathys-ramachandran/kids.amuse.chat"
PAGES = {"index.html": "/art", "draw/index.html": "/art/draw", "colour/index.html": "/art/colour", "dots/index.html": "/art/dots", "number/index.html": "/art/number", "mix/index.html": "/art/mix", "kolam/index.html": "/art/kolam", "flip/index.html": "/art/flip"}
ALLOWED_EXTERNAL = {
    "https://www.ganapathy.xyz", "https://ko-fi.com/ganapathy", CC_BY, REPO_URL, f"{REPO_URL}/blob/main/LICENSE",
    f"{REPO_URL}/blob/main/CONTRIBUTORS.md",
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


def strip_comments(src):
    src = re.sub(r"/\*.*?\*/", "", src, flags=re.S)
    return re.sub(r"(?m)^\s*//.*$", "", src)


def code_only(src):
    src = strip_comments(src)
    return re.sub(r'"(?:\\.|[^"\\])*"|`(?:\\.|[^`\\])*`', '""', src)


class ArtSiteTests(unittest.TestCase):
    def setUp(self):
        self.pages = {rel: Page(rel) for rel in PAGES}
        self.js = {p.relative_to(SITE).as_posix(): p.read_text(encoding="utf-8") for p in sorted((SITE / "js").rglob("*.js"))}

    def test_every_page_is_known_and_linked(self):
        found = sorted(p.relative_to(SITE).as_posix() for p in SITE.rglob("*.html"))
        self.assertEqual(found, sorted(PAGES))
        links = [a["href"] for a in self.pages["index.html"].all("a") if "corner" in a.get("class", "").split()]
        self.assertEqual(links, ["draw/", "flip/", "colour/", "kolam/", "mix/", "number/", "dots/"])
        for rel in ("draw/index.html", "colour/index.html", "dots/index.html", "flip/index.html", "number/index.html", "mix/index.html", "kolam/index.html"):
            self.assertIn("../", [a.get("href") for a in self.pages[rel].all("a")], f"{rel} links back")

    def test_strict_csp_and_no_inline_code(self):
        for rel, page in self.pages.items():
            d = csp(page)
            self.assertEqual(d["default-src"], ["'none'"], rel)
            self.assertEqual(d["style-src"], ["'self'"], rel)
            self.assertEqual(d["script-src"], ["'self'"], rel)
            self.assertEqual(d.get("connect-src"), [TOTAL_URL], f"{rel}: only the public visit total")
            self.assertEqual(sorted(d["img-src"]), sorted(["'self'", "data:", f"https://{COUNTER_HOST}"]), rel)
            self.assertNotRegex(page.html, r"\sstyle=|\son[a-z]+=|<script(?![^>]*\ssrc=)", rel)

    def test_scripts_are_local_deferred_and_exist(self):
        for rel, page in self.pages.items():
            for s in page.all("script"):
                src = s.get("src", "")
                self.assertNotRegex(src, r"^(https?:)?//|^/", f"{rel}: {src}")
                self.assertIn("defer", s, f"{rel}: {src}")
                self.assertTrue(((SITE / rel).parent / src).resolve().is_file(), f"{rel}: missing {src}")

    def test_only_the_words_are_read_out_not_the_whole_picture(self):
        for rel, page in self.pages.items():
            self.assertNotRegex(page.html, r"<(section|main|div)[^>]*aria-live", rel)

    def test_nothing_to_type(self):
        for rel, page in self.pages.items():
            for tag, a in page.tags:
                self.assertNotIn(tag, {"input", "textarea", "select", "form", "iframe", "object", "embed", "video", "audio"}, rel)
        for name, src in self.js.items():
            self.assertNotRegex(code_only(src), r"""(createElement|el)\(\s*["'](input|textarea|select|form|iframe)["']""", name)

    def test_one_fixed_counter_pixel_and_visit_total_per_page(self):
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
                        self.assertFalse(v.startswith("/"), f"{rel}: {v} must be relative")
        self.assertTrue(found <= ALLOWED_EXTERNAL, found - ALLOWED_EXTERNAL)

    def test_no_storage_network_or_tracking_in_js(self):
        banned = ["localStorage", "sessionStorage", "indexedDB", "caches", "cookie", "fetch", "XMLHttpRequest", "WebSocket",
                  "EventSource", "sendBeacon", "Image", "postMessage", "serviceWorker", "location", "history", "referrer",
                  "eval", "Function", "innerHTML", "outerHTML", "insertAdjacentHTML", "write", "import", "Worker",
                  "getUserMedia", "mediaDevices", "open", "toDataURL"]
        self.assertEqual(sorted(self.js), ["js/art-logic.js", "js/colour.js", "js/dots-pictures.js", "js/dots.js", "js/draw-steps.js", "js/draw.js", "js/flip-logic.js", "js/flip.js", "js/ideas.js", "js/kolam-logic.js", "js/kolam.js", "js/mix-logic.js", "js/mix.js", "js/number-make.js", "js/number-pictures.js", "js/number.js", "js/save.js", "js/scenes.js", "js/shared/visits.js", "js/square-grid.js"])
        for name, src in self.js.items():
            code = code_only(src)
            for b in banned:
                if b == "fetch" and name == "js/shared/visits.js":
                    continue  # the one read of the public visit total (tested at the repo root and in Study)
                if b == "location" and name == "js/colour.js":
                    self.assertEqual(re.findall(r"\blocation\b[^;]*;", code), ["location.hash) || [];"], "only read, once: which picture a story asked for")
                    continue
                self.assertIsNone(re.search(rf"\b{b}\b", code), f"{b} used in {name}")

    def test_save_only_downloads_a_local_picture(self):
        # save.js may point one link at a blob: URL made in the page (a PNG drawing or an SVG colouring
        # page), as a download, and nothing else; the URL is let go of afterwards.
        code = strip_comments(self.js["js/save.js"])
        self.assertEqual(re.findall(r"\.(src|href|action|formAction)\s*=\s*([^;]+);", code), [("href", "url")])
        self.assertIn("const url = URLs.createObjectURL(blob);", code)
        self.assertIn("a.download = name;", code)
        self.assertIn("URLs.revokeObjectURL(url)", code)
        self.assertIn('blob.type === "image/png"', code)
        self.assertIn('new root.Blob([svgText], { type: "image/svg+xml" })', code)
        self.assertNotRegex(code, r"https?:|data:|setAttribute", "no other URLs or attributes")
        for name, src in self.js.items():
            if name != "js/save.js":
                self.assertNotRegex(code_only(src), r"\b(createObjectURL|Blob|download)\b", f"{name} makes files")
                self.assertNotRegex(code_only(src), r"\.(src|href|action)\s*=", name)

    def test_author_license_and_copyright(self):
        for rel, page in self.pages.items():
            metas = {m.get("name"): m.get("content") for m in page.all("meta")}
            self.assertEqual(metas.get("author"), AUTHOR, rel)
            self.assertIn(CC_BY, [a.get("href") for a in page.all("link") if a.get("rel") == "license"], rel)
        self.assertIn(f'© 2026 <a href="https://www.ganapathy.xyz" target="_blank" rel="noopener noreferrer">{AUTHOR}</a>',
                      self.pages["index.html"].html)

    def test_shared_visits_matches_shared(self):
        self.assertEqual((SITE / "js" / "shared" / "visits.js").read_text(encoding="utf-8"),
                         (REPO / "shared" / "js" / "visits.js").read_text(encoding="utf-8"))


if __name__ == "__main__":
    unittest.main()
