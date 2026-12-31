"""Static checks for kids.amuse.chat/fun. Stdlib only: python3 -m unittest discover tests

Every Fun page keeps the same promises as the rest of Amuse: nothing to type, nothing stored or sent,
first-party scripts only, one fixed visit-counter pixel per page. What a child taps stays on
the device.
"""

import re
import sys
import unittest
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import parse_qsl, urlsplit

ROOT = Path(__file__).resolve().parent.parent  # fun/
SITE = ROOT / "site"
REPO = ROOT.parent
sys.path.insert(0, str(REPO / "engine"))
import build  # noqa: E402

COUNTER_HOST = "amusechat.goatcounter.com"
TOTAL_URL = f"https://{COUNTER_HOST}/counter/TOTAL.json"
AUTHOR = "Ganapathy Subramanian Ramachandran"
CC_BY = "https://creativecommons.org/licenses/by/4.0/"
REPO_URL = "https://github.com/ganapathys-ramachandran/kids.amuse.chat"
CHATS = build.table(build.front_matter((ROOT / "content" / "chats.md").read_text(encoding="utf-8"), "chats.md")[1], "chats.md")
PAGES = {"index.html": "/fun"} | {f"{c['id']}/index.html": f"/fun/{c['id']}" for c in CHATS}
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


class FunSiteTests(unittest.TestCase):
    def setUp(self):
        self.pages = {rel: Page(rel) for rel in PAGES}
        self.js = {p.relative_to(SITE).as_posix(): p.read_text(encoding="utf-8") for p in sorted((SITE / "js").rglob("*.js"))}

    def test_every_page_is_known_and_linked(self):
        found = sorted(p.relative_to(SITE).as_posix() for p in SITE.rglob("*.html"))
        self.assertEqual(found, sorted(PAGES))
        links = [a["href"] for a in self.pages["index.html"].all("a") if "corner" in a.get("class", "").split()]
        self.assertEqual(sorted(links), sorted(f"{c['id']}/" for c in CHATS))
        for rel in set(PAGES) - {"index.html"}:
            self.assertIn("../", [a.get("href") for a in self.pages[rel].all("a")], f"{rel} links back")

    def test_buttons_at_the_top_lead_to_every_group(self):
        html = (SITE / "index.html").read_text(encoding="utf-8")
        nav = re.search(r'<nav class="jump" aria-label="[^"]+">.*?</nav>', html, re.S).group(0)
        groups = re.findall(r'<h2 class="fun-group" id="([a-z]+)">(.+?)</h2>', html)
        self.assertEqual({c["group"].lower() for c in CHATS}, {g for g, _ in groups})
        self.assertEqual(re.findall(r'<a href="#([a-z]+)">(.+?)</a>', nav), groups)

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

    def test_the_links_under_a_chat_lead_to_real_pages_and_pictures(self):
        scenes = (REPO / "art/site/js/scenes.js").read_text(encoding="utf-8")
        found = {rel: re.findall(r'<a href="\.\./\.\./([a-z]+)/([^"#]*)(?:#([a-z]+))?">', page.html) for rel, page in self.pages.items()}
        self.assertEqual({rel for rel, links in found.items() if links}, {f"{c['id']}/index.html" for c in CHATS if c["more"] != "-"})
        for rel, links in found.items():
            for part, folder, place in links:
                self.assertTrue((REPO / part / "site" / folder / "index.html").is_file(), f"{rel}: {part}/{folder}")
                if place:
                    self.assertEqual((part, folder), ("art", "colour/"), rel)
                    self.assertIn(f"\n    {place}: {{ label:", scenes, rel)

    def test_a_link_under_a_chat_must_stay_on_this_site(self):
        self.assertEqual(build.chat_more("-", "x"), "")
        self.assertIn('<a href="../../art/colour/#fish">🐟 A fish</a>', build.chat_more("🐟 A fish = art/colour/#fish", "x"))
        for bad in ("Go = https://example.com/", "Go = //example.com/", "Go = ../art/", "Go = javascript:x", "art/colour/", ", ".join(["Go = art/"] * 6)):
            with self.assertRaises(build.ContentError, msg=bad):
                build.chat_more(bad, "x")

    def test_no_storage_network_or_tracking_in_js(self):
        banned = ["localStorage", "sessionStorage", "indexedDB", "caches", "cookie", "fetch", "XMLHttpRequest", "WebSocket",
                  "EventSource", "sendBeacon", "Image", "postMessage", "serviceWorker", "location", "history", "referrer",
                  "eval", "Function", "innerHTML", "outerHTML", "insertAdjacentHTML", "write", "import", "Worker",
                  "getUserMedia", "mediaDevices", "open", "toDataURL"]
        scripts = {f"js/{c['script']}.js" for c in CHATS} | {f"js/data-{n}.js" for c in CHATS for n in c["tables"].split()}
        self.assertEqual(set(self.js), scripts | {"js/fun-chat.js", "js/fun-logic.js", "js/shared/surprise.js", "js/shared/visits.js"})
        for name, src in self.js.items():
            code = code_only(src)
            for b in banned:
                if b == "fetch" and name == "js/shared/visits.js":
                    continue  # the one read of the public visit total (tested at the repo root and in Study)
                self.assertIsNone(re.search(rf"\b{b}\b", code), f"{b} used in {name}")

    def test_js_sets_no_addresses_and_makes_no_files(self):
        for name, src in self.js.items():
            if name != "js/shared/visits.js":
                self.assertNotRegex(code_only(src), r"\b(createObjectURL|Blob|download|href|src|action)\b", name)

    def test_faces_are_the_same_as_in_study(self):
        rule = r"(?m)^\s*\.(?:face\b|who-)[-a-z, .]*\{[^}]*\}"
        mine, study = (re.findall(rule, (p / "site" / "styles.css").read_text(encoding="utf-8")) for p in (ROOT, REPO / "study"))
        self.assertGreaterEqual(len(mine), 25)
        self.assertEqual(mine, study)

    def test_the_twisters_card_counts_its_languages(self):
        # It said "Eight" for a while after French and Japanese came.
        table = (ROOT / "content/data/twisters.md").read_text(encoding="utf-8")
        langs = {m.split(" ", 1)[1] for m in re.findall(r"(?m)^\| (\S+ \w+) \|", table)}
        card = next(c for c in CHATS if c["id"] == "twisters")
        words = "Zero One Two Three Four Five Six Seven Eight Nine Ten Eleven Twelve Thirteen Fourteen Fifteen".split()
        self.assertTrue(card["card"].startswith(f"{words[len(langs)]} languages"), f"{len(langs)}: {sorted(langs)}")
        for lang in langs:
            self.assertIn(lang, card["description"])

    def test_author_license_and_copyright(self):
        for rel, page in self.pages.items():
            metas = {m.get("name"): m.get("content") for m in page.all("meta")}
            self.assertEqual(metas.get("author"), AUTHOR, rel)
            self.assertIn(CC_BY, [a.get("href") for a in page.all("link") if a.get("rel") == "license"], rel)
        self.assertIn(f'© 2026 <a href="https://www.ganapathy.xyz" target="_blank" rel="noopener noreferrer">{AUTHOR}</a>',
                      self.pages["index.html"].html)

    def test_shared_code_matches_shared(self):
        for name in ("surprise.js", "visits.js"):
            self.assertEqual((SITE / "js" / "shared" / name).read_text(encoding="utf-8"), (REPO / "shared" / "js" / name).read_text(encoding="utf-8"), name)


class FriendsTests(unittest.TestCase):
    def test_every_friend_who_speaks_has_a_name_a_face_and_a_colour(self):
        site = Path(__file__).resolve().parents[1] / "site"
        speakers = {w for f in (site / "js").glob("data-*.js") for w in re.findall(r'"who": "([a-z]+)"', f.read_text(encoding="utf-8"))}
        chat, css = (site / "js/fun-chat.js").read_text(encoding="utf-8"), (site / "styles.css").read_text(encoding="utf-8")
        self.assertIn("baguette", speakers)
        for who in sorted(speakers):
            for needle, text in ((f'{who}: "', chat), (f".face-{who} {{", css), (f".who-{who}", css)):
                self.assertIn(needle, text, who)


if __name__ == "__main__":
    unittest.main()
