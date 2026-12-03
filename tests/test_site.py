"""Static checks for study.amuse.chat. Stdlib only: python3 -m unittest discover tests

Two groups:
- SiteTests: structure, links, CSP, script loading.
- PrivacyTests: nothing about a child can be typed, stored or sent. The only request that leaves
  the site is one fixed visit-counter pixel (plus the Ko-fi link a grown-up may click).
"""

import re
import unittest
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import parse_qsl, urlsplit

SITE = Path(__file__).resolve().parent.parent / "site"
KOFI = "https://ko-fi.com/ganapathy"
DOMAIN = "study.amuse.chat"
COUNTER_HOST = "amusechat.goatcounter.com"
COUNTER_URL = f"https://{COUNTER_HOST}/count?p=/study"
ALLOWED_EXTERNAL = {KOFI, COUNTER_URL}


class Collector(HTMLParser):
    def __init__(self):
        super().__init__()
        self.ids, self.links, self.scripts, self.metas, self.imgs, self.tags = set(), [], [], [], [], []

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        self.tags.append((tag, a))
        if "id" in a:
            self.ids.add(a["id"])
        if tag == "a":
            self.links.append(a)
        if tag == "script":
            self.scripts.append(a)
        if tag == "meta":
            self.metas.append(a)
        if tag == "img":
            self.imgs.append(a)


def read(path):
    return path.read_text(encoding="utf-8")


def js_files():
    return sorted((SITE / "js").glob("*.js"))


def strip_js_comments(src):
    src = re.sub(r"/\*.*?\*/", "", src, flags=re.S)
    return re.sub(r"(?m)^\s*//.*$|(?<=[;,{}()\s])//[^\n\"'`]*$", "", src)


def js_code_only(src):
    """Comments and string contents removed, so copy like "no locations" can't trip API checks."""
    code = strip_js_comments(src)
    return re.sub(r'"(?:\\.|[^"\\])*"|\'(?:\\.|[^\'\\])*\'|`(?:\\.|[^`\\])*`', '""', code)


def parse_page():
    page = Collector()
    page.feed(read(SITE / "index.html"))
    return page


def csp_directives(page):
    csp = next(m["content"] for m in page.metas if m.get("http-equiv") == "Content-Security-Policy")
    out = {}
    for part in csp.split(";"):
        bits = part.split()
        if bits:
            out[bits[0]] = bits[1:]
    return out


class SiteTests(unittest.TestCase):
    def setUp(self):
        self.html = read(SITE / "index.html")
        self.page = parse_page()

    def test_cname_is_the_domain(self):
        self.assertEqual(read(SITE / "CNAME").strip(), DOMAIN)

    def test_ids_used_by_scripts_exist(self):
        for needed in ("log", "replies", "start-over"):
            self.assertIn(needed, self.page.ids)

    def test_ids_are_unique(self):
        ids = [a["id"] for _, a in self.page.tags if "id" in a]
        self.assertEqual(len(ids), len(set(ids)))

    def test_links_are_https_and_safe(self):
        for a in self.page.links:
            href = a.get("href", "")
            if href.startswith("#"):
                self.assertIn(href[1:], self.page.ids, f"broken anchor {href}")
                continue
            self.assertTrue(href.startswith("https://"), f"non-HTTPS link {href}")
            self.assertEqual(a.get("target"), "_blank", href)
            self.assertEqual(a.get("rel"), "noopener noreferrer", href)

    def test_kofi_link_matches_blog_everywhere(self):
        self.assertIn(KOFI, [a.get("href") for a in self.page.links])
        for src in [self.html] + [read(p) for p in js_files()]:
            for url in re.findall(r"https?://(?:www\.)?ko-fi\.com/[\w-]+", src):
                self.assertEqual(url, KOFI)

    def test_strict_csp(self):
        d = csp_directives(self.page)
        self.assertEqual(d.get("default-src"), ["'none'"])
        self.assertEqual(d.get("script-src"), ["'self'"])
        self.assertEqual(d.get("style-src"), ["'self'"])
        self.assertEqual(d.get("base-uri"), ["'none'"])
        self.assertEqual(d.get("form-action"), ["'none'"])
        csp = " ".join(" ".join([k] + v) for k, v in d.items())
        self.assertNotIn("unsafe-inline", csp)
        self.assertNotIn("unsafe-eval", csp)

    def test_scripts_are_local_deferred_files(self):
        self.assertTrue(self.page.scripts)
        for s in self.page.scripts:
            src = s.get("src")
            self.assertTrue(src, "inline <script> not allowed")
            self.assertNotRegex(src, r"^(https?:)?//", f"remote script {src}")
            self.assertIn("defer", s, f"{src} should be deferred")
            self.assertTrue((SITE / src).is_file(), src)

    def test_scripts_load_in_dependency_order(self):
        order = [s.get("src") for s in self.page.scripts]
        self.assertEqual(order, ["js/logic.js", "js/flow.js", "js/games.js", "js/chat.js"])

    def test_every_script_file_is_loaded(self):
        loaded = {s.get("src") for s in self.page.scripts}
        for p in js_files():
            self.assertIn(f"js/{p.name}", loaded)

    def test_no_inline_styles_or_handlers(self):
        self.assertNotRegex(self.html, r"\sstyle=")
        self.assertNotRegex(self.html, r"\son[a-z]+=")

    def test_works_without_javascript_message(self):
        self.assertIn("<noscript>", self.html)


class PrivacyTests(unittest.TestCase):
    def setUp(self):
        self.html = read(SITE / "index.html")
        self.page = parse_page()
        self.js = {p.name: read(p) for p in js_files()}

    def test_no_way_to_type_or_upload_anything(self):
        banned_tags = {"input", "textarea", "select", "form", "iframe", "object", "embed", "video", "audio", "canvas"}
        for tag, attrs in self.page.tags:
            self.assertNotIn(tag, banned_tags, f"<{tag}> in index.html")
            self.assertNotIn("contenteditable", attrs)
        for name, src in self.js.items():
            self.assertNotRegex(src, r"""(createElement|el)\(\s*["'](input|textarea|select|form|iframe|object|embed|video|audio|canvas)["']""", name)
            self.assertNotIn("contentEditable", src, name)

    def test_no_storage_network_or_tracking_apis_in_js(self):
        banned = [
            "localStorage", "sessionStorage", "indexedDB", "caches", "cookie", "cookieStore",
            "fetch", "XMLHttpRequest", "WebSocket", "EventSource", "sendBeacon", "navigator",
            "Image", "postMessage", "serviceWorker", "location", "history", "referrer",
            "eval", "Function", "innerHTML", "outerHTML", "insertAdjacentHTML", "write",
            "import", "Worker", "SharedWorker", "BroadcastChannel", "open",
        ]
        for name, src in self.js.items():
            code = js_code_only(src)
            for b in banned:
                self.assertIsNone(re.search(rf"\b{b}\b", code), f"{b} used in {name}")

    def test_api_ban_catches_real_use_but_not_copy(self):
        self.assertIsNone(re.search(r"\blocation\b", js_code_only('say("no locations here");')))
        self.assertIsNotNone(re.search(r"\blocation\b", js_code_only("root.location.href = x;")))
        self.assertIsNotNone(re.search(r"\bfetch\b", js_code_only("await fetch(u) // fetch")))

    def test_js_never_sets_a_url_from_data(self):
        # The only URL JS ever creates is the Ko-fi constant: no src= or href= built from anything else.
        for name, src in self.js.items():
            code = strip_js_comments(src)
            self.assertNotRegex(code, r"\.(src|href|action|formAction)\s*=", name)
            self.assertNotRegex(code, r"""setAttribute\(\s*["'](src|href|action)""", name)
            for m in re.finditer(r"href:\s*([^,}]+)", code):
                self.assertEqual(m.group(1).strip(), "KOFI_URL", f"{name}: href from {m.group(1)}")

    def test_only_allowed_external_urls_anywhere(self):
        found = set()
        for tag, a in self.page.tags:
            for attr in ("href", "src", "action", "data", "poster", "srcset"):
                v = a.get(attr)
                if not v or v.startswith("#"):
                    continue
                if v.startswith("data:"):
                    self.assertEqual((tag, a.get("rel")), ("link", "icon"), "data: URLs only for the favicon")
                    continue
                if re.match(r"^(https?:)?//", v):
                    found.add(v)
                else:
                    self.assertTrue((SITE / v).is_file(), f"missing local file {v}")
        for src in self.js.values():
            found |= set(re.findall(r"""https?://[^\s"'<>)`]+""", src))
        self.assertTrue(found <= ALLOWED_EXTERNAL, f"unexpected URLs: {found - ALLOWED_EXTERNAL}")

    def test_counter_pixel_carries_nothing_about_the_visitor(self):
        remote = [i for i in self.page.imgs if i.get("src", "").startswith("http")]
        self.assertEqual(len(remote), 1, "exactly one remote image: the counter")
        px = remote[0]
        url = urlsplit(px["src"])
        self.assertEqual(url.scheme, "https")
        self.assertEqual(url.netloc, COUNTER_HOST)
        self.assertEqual(url.path, "/count")
        self.assertEqual(parse_qsl(url.query), [("p", "/study")], "fixed path only: no title, referrer, size or ids")
        self.assertEqual(px.get("referrerpolicy"), "no-referrer")
        self.assertEqual(px.get("alt"), "")

    def test_csp_blocks_every_other_connection(self):
        d = csp_directives(self.page)
        # No connect-src: falls back to default-src 'none', so fetch/XHR/WebSocket/beacon are blocked.
        self.assertNotIn("connect-src", d)
        self.assertNotIn("frame-src", d)
        self.assertNotIn("media-src", d)
        self.assertEqual(sorted(d.get("img-src")), sorted(["'self'", "data:", f"https://{COUNTER_HOST}"]))

    def test_no_third_party_fonts_or_styles(self):
        for tag, a in self.page.tags:
            if tag == "link" and a.get("rel") == "stylesheet":
                self.assertNotRegex(a.get("href", ""), r"^(https?:)?//")
        self.assertNotRegex(read(SITE / "styles.css"), r"@import|url\(\s*['\"]?(https?:)?//")

    def test_referrer_policy_is_strict(self):
        policy = next(m["content"] for m in self.page.metas if m.get("name") == "referrer")
        self.assertIn(policy, {"no-referrer", "strict-origin-when-cross-origin", "same-origin"})


if __name__ == "__main__":
    unittest.main()
