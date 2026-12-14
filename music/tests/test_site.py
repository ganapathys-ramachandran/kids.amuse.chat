"""Static checks for kids.amuse.chat/music. Stdlib only: python3 -m unittest discover tests

Two groups:
- SiteTests: structure, links, CSP, script loading.
- PrivacyTests: nothing about a child can be typed, recorded, stored or sent. No microphone, no
  audio files: every sound is synthesized. The only requests that leave the site are one fixed
  visit-counter pixel and one read of the public visit total (plus the Ko-fi link a grown-up may click).
"""

import re
import unittest
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import parse_qsl, urlsplit

ROOT = Path(__file__).resolve().parent.parent
SITE = ROOT / "site"
REPO = ROOT.parent  # the kids.amuse.chat repo: licenses, contributing and the home page live here
KOFI = "https://ko-fi.com/ganapathy"
DOMAIN = "kids.amuse.chat"  # this part is published at https://kids.amuse.chat/music/
COUNTER_HOST = "amusechat.goatcounter.com"
COUNTER_URL = f"https://{COUNTER_HOST}/count?p=/music"
TOTAL_URL = f"https://{COUNTER_HOST}/counter/TOTAL.json"
AUTHOR = "Ganapathy Subramanian Ramachandran"
CC_BY = "https://creativecommons.org/licenses/by/4.0/"
MIT_URL = "https://github.com/ganapathys-ramachandran/kids.amuse.chat/blob/main/LICENSE"
REPO_URL = "https://github.com/ganapathys-ramachandran/kids.amuse.chat"
CONTRIBUTORS_URL = "https://github.com/ganapathys-ramachandran/kids.amuse.chat/blob/main/CONTRIBUTORS.md"
ALLOWED_EXTERNAL = {"https://www.ganapathy.xyz", KOFI, COUNTER_URL, TOTAL_URL, CC_BY, MIT_URL, REPO_URL, CONTRIBUTORS_URL}
# The one file allowed to make a request: it reads the public visit total for the footer.
VISITS_JS = "visits.js"
# The one file allowed to make a link: a local blob: URL for "Save my song", made from the loop.
SAVE_JS = "save.js"


def section_page(href):
    """The page a link to another section opens: ../ is the home page, ../games/ is games/site/."""
    name = href.removeprefix("../").strip("/")
    return (REPO / name / "site" if name else REPO / "home") / "index.html"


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
        # One domain for the whole repo, set on the home page; this folder is served under it.
        self.assertEqual(read(REPO / "home" / "CNAME").strip(), DOMAIN)
        self.assertFalse((SITE / "CNAME").exists(), "only the home page sets the domain")

    def test_ids_used_by_scripts_exist(self):
        app = read(SITE / "js" / "app.js")
        made_by_js = set(re.findall(r'\.id\s*=\s*"([\w-]+)"', app))
        used = set(re.findall(r"""\$\(\s*"([\w-]+)"\s*\)""", app)) - made_by_js
        self.assertGreater(len(used), 30)
        for needed in used:
            self.assertIn(needed, self.page.ids, f"app.js looks up #{needed}")
        for needed in ("layout-standard", "layout-advanced", "instruments", "kits", "songs", "lesson", "grid", "tempo-box"):
            self.assertIn(needed, self.page.ids)

    def test_browser_harness_has_the_real_pages_elements(self):
        harness = Collector()
        harness.feed(read(SITE.parent / "tests" / "browser" / "index.html"))
        missing = self.page.ids - harness.ids
        self.assertEqual(missing, set(), "regenerate tests/browser/index.html from site/index.html")

    def test_advanced_only_parts_start_hidden(self):
        # Without JavaScript (or before it runs) the page shows the standard layout.
        for tag, a in self.page.tags:
            if "adv-only" in a.get("class", "").split():
                self.assertIn("hidden", a, f"<{tag} class=adv-only> should start hidden")

    def test_ids_are_unique(self):
        ids = [a["id"] for _, a in self.page.tags if "id" in a]
        self.assertEqual(len(ids), len(set(ids)))

    def test_links_are_https_and_safe(self):
        for a in self.page.links:
            href = a.get("href", "")
            if href.startswith("#"):
                self.assertIn(href[1:], self.page.ids, f"broken anchor {href}")
                continue
            if href.startswith("../"):
                self.assertTrue(section_page(href).is_file(), f"broken link {href}")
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
        self.assertEqual(order, ["js/instruments.js", "js/logic.js", "js/sound.js", "js/save.js", "js/app.js", "js/visits.js"])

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
            # Microphone, camera, recording and anything that would load audio from somewhere
            "getUserMedia", "mediaDevices", "MediaRecorder", "createMediaStreamSource",
            "createMediaElementSource", "decodeAudioData", "audioWorklet", "AudioWorklet", "addModule",
            "RTCPeerConnection", "requestMIDIAccess", "getDisplayMedia",
        ]
        for name, src in self.js.items():
            code = js_code_only(src)
            for b in banned:
                if b == "fetch" and name == VISITS_JS:
                    continue  # checked by test_visit_total_is_one_fixed_cookieless_read
                self.assertIsNone(re.search(rf"\b{b}\b", code), f"{b} used in {name}")

    def test_visit_total_is_one_fixed_cookieless_read(self):
        code = strip_js_comments(self.js[VISITS_JS])
        self.assertEqual(re.findall(r"https?://[^\s\"'`]+", code), [TOTAL_URL], "one fixed URL")
        self.assertEqual(len(re.findall(r"\bfetch\b", js_code_only(code))), 2, "fetch only in the one guarded call")
        self.assertIn("get(TOTAL_URL, OPTIONS)", code)
        self.assertIn('credentials: "omit"', code)
        self.assertIn('referrerPolicy: "no-referrer"', code)
        self.assertNotRegex(code, r"TOTAL_URL\s*[+`]|\$\{", "nothing appended to the URL")
        self.assertNotRegex(code, r"innerHTML|insertAdjacentHTML|outerHTML", "number is shown as text only")
        self.assertIn('class="visits" hidden', self.html, "hidden until the total arrives")

    def test_api_ban_catches_real_use_but_not_copy(self):
        self.assertIsNone(re.search(r"\blocation\b", js_code_only('say("no locations here");')))
        self.assertIsNotNone(re.search(r"\blocation\b", js_code_only("root.location.href = x;")))
        self.assertIsNotNone(re.search(r"\bfetch\b", js_code_only("await fetch(u) // fetch")))

    def test_js_never_sets_a_url_from_data(self):
        # The only URL JS ever creates is the Ko-fi constant: no src= or href= built from anything else.
        for name, src in self.js.items():
            code = strip_js_comments(src)
            if name == SAVE_JS:
                continue  # checked by test_save_only_downloads_a_local_file
            self.assertNotRegex(code, r"\.(src|href|action|formAction)\s*=", name)
            self.assertNotRegex(code, r"""setAttribute\(\s*["'](src|href|action)""", name)
            for m in re.finditer(r"href:\s*([^,}]+)", code):
                self.assertEqual(m.group(1).strip(), "KOFI_URL", f"{name}: href from {m.group(1)}")

    def test_save_only_downloads_a_local_file(self):
        # save.js may point one link at a blob: URL made from the song's bytes, as a download, and
        # nothing else: no other URL, no network, no storage, and the URL is let go of afterwards.
        code = strip_js_comments(self.js[SAVE_JS])
        self.assertEqual(re.findall(r"\.(src|href|action|formAction)\s*=\s*([^;]+);", code), [("href", "url")])
        self.assertIn("const url = URLs.createObjectURL(blob);", code)
        self.assertIn('new root.Blob([bytes], { type: "audio/wav" })', code)
        self.assertIn("a.download = name;", code)
        self.assertIn("URLs.revokeObjectURL(url)", code)
        self.assertNotRegex(code, r"https?:|data:|setAttribute", "no other URLs or attributes")
        for name, src in self.js.items():
            if name != SAVE_JS:
                self.assertNotRegex(js_code_only(src), r"\b(createObjectURL|Blob|download)\b", f"{name} makes files")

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
                    target = section_page(v) if tag == "a" and v.startswith("../") else SITE / v
                    self.assertTrue(target.is_file(), f"missing local file {v}")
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
        self.assertEqual(parse_qsl(url.query), [("p", "/music")], "fixed path only: no title, referrer, size or ids")
        self.assertEqual(px.get("referrerpolicy"), "no-referrer")
        self.assertEqual(px.get("alt"), "")

    def test_csp_blocks_every_other_connection(self):
        d = csp_directives(self.page)
        # connect-src allows exactly one URL, the public visit total. Every other fetch/XHR/WebSocket/beacon is blocked.
        self.assertEqual(d.get("connect-src"), [TOTAL_URL])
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


    def test_only_web_files_are_published(self):
        # Every sound is synthesized: no audio, video, fonts or other binaries in the site.
        allowed = {".html", ".css", ".js", ""}
        for p in SITE.rglob("*"):
            if p.is_file():
                self.assertIn(p.suffix, allowed, f"unexpected file {p.relative_to(SITE)}")

    def test_no_permission_or_media_policy_loopholes(self):
        for tag, a in self.page.tags:
            self.assertNotIn("allow", a, f"<{tag} allow=...>")
            self.assertNotIn("autoplay", a, f"<{tag} autoplay>")
        d = csp_directives(self.page)
        for k in ("worker-src", "child-src", "manifest-src", "font-src"):
            self.assertNotIn(k, d, k)

    def test_sliders_are_not_form_controls(self):
        # Knobs and faders are role="slider" divs, so the no-inputs promise holds.
        app = read(SITE / "js" / "app.js")
        self.assertIn('setAttribute("role", "slider")', app)
        self.assertNotRegex(app, r"""el\(\s*["']input""")


class LicenseTests(unittest.TestCase):
    """Code is MIT; the page text and design are CC BY 4.0, so anyone reusing them must credit the author."""

    def test_license_files_name_the_author(self):
        mit = read(REPO / "LICENSE")
        self.assertTrue(mit.startswith("MIT License"))
        self.assertIn(f"Copyright (c) 2026 {AUTHOR}", mit)
        content = read(REPO / "LICENSE-CONTENT.md")
        self.assertIn(CC_BY, content)
        self.assertIn(AUTHOR, content)
        self.assertIn("give credit", content)
        readme = read(REPO / "README.md")
        self.assertIn("(LICENSE)", readme)
        self.assertIn("(LICENSE-CONTENT.md)", readme)

    def test_every_page_names_the_author_and_license(self):
        for rel in ["index.html"]:
            page = parse_page(rel) if False else parse_page()
            metas = {m.get("name"): m.get("content") for m in page.metas}
            self.assertEqual(metas.get("author"), AUTHOR, rel)
            self.assertIn(("link", CC_BY), [(t, a.get("href")) for t, a in page.tags if t == "link" and a.get("rel") == "license"], rel)

    def test_copyright_line_links_both_licenses(self):
        html = read(SITE / "index.html")
        m = re.search(r'<p class="copyright">(.*?)</p>', html, re.S)
        self.assertIsNotNone(m, "copyright line")
        line = m.group(1)
        self.assertIn(f'© 2026 <a href="https://www.ganapathy.xyz" target="_blank" rel="noopener noreferrer">{AUTHOR}</a>', line, "the name links to www.ganapathy.xyz")
        self.assertIn(f'href="{MIT_URL}"', line)
        self.assertIn(f'href="{CC_BY}"', line)
        self.assertIn("credit", line)
        self.assertIn(f'href="{REPO_URL}"', line, "invites changes on GitHub")
        self.assertIn(f'href="{CONTRIBUTORS_URL}"', line, "says contributors are thanked")

    def test_contributing_files_exist_and_link_up(self):
        contributors = read(REPO / "CONTRIBUTORS.md")
        self.assertIn(AUTHOR, contributors)
        self.assertIn("Add yourself below", contributors)
        contributing = read(REPO / "CONTRIBUTING.md")
        for needed in ("CONTRIBUTORS.md", "python3 -m unittest discover tests", "node --test tests/", "(LICENSE)", "(LICENSE-CONTENT.md)"):
            self.assertIn(needed, contributing)
        template = read(REPO / ".github" / "pull_request_template.md")
        self.assertIn("I added myself to `CONTRIBUTORS.md`", template)
        self.assertIn("[CONTRIBUTING.md](CONTRIBUTING.md)", read(REPO / "README.md"))


if __name__ == "__main__":
    unittest.main()
