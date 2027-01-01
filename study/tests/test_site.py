"""Static checks for kids.amuse.chat/study. Stdlib only: python3 -m unittest discover tests

The site is a lessons page (site/index.html, whose only script is the visit total) plus one folder per lesson.
Lesson 1 is the AI chat (site/ai/index.html). Groups:
- HubTests: the lessons page links only to lessons that exist; "coming soon" ones aren't links.
- SiteTests: the AI chat's structure, links, CSP, script loading.
- PrivacyTests: on every page, nothing about a child can be typed, stored or sent. The only requests
  that leave the site are one fixed visit-counter pixel per page and, on the lessons page, one read of
  the public visit total (plus the Ko-fi link).
"""

import posixpath
import re
import unittest
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import parse_qsl, urlsplit

ROOT = Path(__file__).resolve().parent.parent
SITE = ROOT / "site"
REPO = ROOT.parent  # the kids.amuse.chat repo: licenses, contributing and the home page live here
KOFI = "https://ko-fi.com/ganapathy"
DOMAIN = "kids.amuse.chat"  # this part is published at https://kids.amuse.chat/study/
COUNTER_HOST = "amusechat.goatcounter.com"
# Every page and the fixed path its counter pixel reports. Add new lessons here.
PAGES = {"index.html": "/study", "ai/index.html": "/study/ai", "coding/index.html": "/study/coding",
         **{f"{page}/index.html": f"/study/{page}" for page in ("maths", "science", "tamil", "hindi", "sanskrit", "spanish", "german", "french", "mandarin")}}
CHAT = "ai/index.html"
CODING = "coding/index.html"
COUNTER_URLS = {f"https://{COUNTER_HOST}/count?p={path}" for path in PAGES.values()}
TOTAL_URL = f"https://{COUNTER_HOST}/counter/TOTAL.json"
LEVEL_COUNT_BASE = f"https://{COUNTER_HOST}/count"
AUTHOR = "Ganapathy Subramanian Ramachandran"
CC_BY = "https://creativecommons.org/licenses/by/4.0/"
MIT_URL = "https://github.com/ganapathys-ramachandran/kids.amuse.chat/blob/main/LICENSE"
REPO_URL = "https://github.com/ganapathys-ramachandran/kids.amuse.chat"
CONTRIBUTORS_URL = "https://github.com/ganapathys-ramachandran/kids.amuse.chat/blob/main/CONTRIBUTORS.md"
ALLOWED_EXTERNAL = {"https://www.ganapathy.xyz", KOFI, TOTAL_URL, LEVEL_COUNT_BASE, CC_BY, MIT_URL, REPO_URL, CONTRIBUTORS_URL} | COUNTER_URLS
# The one file allowed to count level opens (an image request, like the pixel, with fixed paths).
COUNTER_JS = "counter.js"
# The one file allowed to make a request: it reads the public visit total for the lessons page footer.
VISITS_JS = "visits.js"
# Pages that show the visit total (and so may connect to TOTAL_URL).
SHOWS_TOTAL = {"index.html"}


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
    # Includes the engine copies in js/engine/ (built from engine/js/ by engine/build.py).
    return sorted((SITE / "js").rglob("*.js"))


def strip_js_comments(src):
    src = re.sub(r"/\*.*?\*/", "", src, flags=re.S)
    return re.sub(r"(?m)^\s*//.*$|(?<=[;,{}()\s])//[^\n\"'`]*$", "", src)


def js_code_only(src):
    """Comments and string contents removed, so copy like "no locations" can't trip API checks."""
    code = strip_js_comments(src)
    return re.sub(r'"(?:\\.|[^"\\])*"|\'(?:\\.|[^\'\\])*\'|`(?:\\.|[^`\\])*`', '""', code)


def parse_page(rel=CHAT):
    page = Collector()
    page.feed(read(SITE / rel))
    return page


def local_target(page_rel, href):
    """The file a relative link opens. Links that leave this part go to another section (../games/ -> games/site/)."""
    target = posixpath.normpath(posixpath.join(posixpath.dirname(page_rel), href.split("#")[0].split("?")[0]))
    if target == ".." or target.startswith("../"):
        section, _, rest = target[3:].partition("/")
        path = REPO / (section + "/site" if section else "home") / rest
    else:
        path = SITE / target
    return path / "index.html" if path.is_dir() else path


def pages():
    """Every .html page in site/, as paths relative to site/."""
    return sorted(p.relative_to(SITE).as_posix() for p in SITE.rglob("*.html"))


def csp_directives(page):
    csp = next(m["content"] for m in page.metas if m.get("http-equiv") == "Content-Security-Policy")
    out = {}
    for part in csp.split(";"):
        bits = part.split()
        if bits:
            out[bits[0]] = bits[1:]
    return out


class HubTests(unittest.TestCase):
    def setUp(self):
        self.page = parse_page("index.html")

    def test_every_page_is_known(self):
        self.assertEqual(pages(), sorted(PAGES), "add new pages to PAGES (and give them a counter path)")

    def test_lesson_1_is_ai_and_lesson_2_is_coding(self):
        lessons = [a for a in self.page.links if "lesson" in a.get("class", "").split()]
        self.assertEqual([a["href"] for a in lessons], ["ai/", "coding/", "maths/", "science/"])
        picks = [a["href"] for a in self.page.links if "lesson-pick" in a.get("class", "").split()]
        self.assertEqual(picks, ["tamil/", "hindi/", "sanskrit/", "spanish/", "german/", "french/", "mandarin/"], "the languages share one card")
        self.assertIn("Lesson 1", read(SITE / "index.html"))
        self.assertIn("Lesson 2", read(SITE / "index.html"))

    def test_internal_links_reach_real_pages(self):
        for a in self.page.links:
            href = a["href"]
            if not href.startswith(("https://", "#")):
                self.assertTrue(local_target("index.html", href).is_file(), f"broken link {href}")

    def test_coming_soon_lessons_are_not_links(self):
        html = read(SITE / "index.html")
        soon = re.findall(r'<(\w+) class="lesson soon"', html)
        self.assertTrue(all(tag != "a" for tag in soon))

    def test_lessons_page_only_loads_the_visit_total(self):
        self.assertEqual(self.page.scripts, [{"src": "js/visits.js", "defer": None}])
        self.assertEqual(csp_directives(self.page).get("script-src"), ["'self'"])
        self.assertIn('class="visits" hidden', read(SITE / "index.html"), "hidden until the total arrives")

    def test_chat_links_back_to_lessons(self):
        for rel in set(PAGES) - {"index.html"}:
            self.assertIn("../", [a.get("href") for a in parse_page(rel).links], rel)


class SiteTests(unittest.TestCase):
    def setUp(self):
        self.html = read(SITE / CHAT)
        self.page = parse_page()

    def test_cname_is_the_domain(self):
        # One domain for the whole repo, set on the home page; this folder is served under it.
        self.assertEqual(read(REPO / "home" / "CNAME").strip(), DOMAIN)
        self.assertFalse((SITE / "CNAME").exists(), "only the home page sets the domain")

    def test_ids_used_by_scripts_exist(self):
        for needed in ("log", "replies", "start-over"):
            self.assertIn(needed, self.page.ids)

    def test_ids_are_unique(self):
        ids = [a["id"] for _, a in self.page.tags if "id" in a]
        self.assertEqual(len(ids), len(set(ids)))

    def test_links_are_https_and_safe(self):
        for rel in PAGES:
            page = parse_page(rel)
            for a in page.links:
                href = a.get("href", "")
                if href.startswith("#"):
                    self.assertIn(href[1:], page.ids, f"{rel}: broken anchor {href}")
                    continue
                if not re.match(r"^[a-z][a-z0-9+.-]*:|^//", href):
                    self.assertTrue(local_target(rel, href).is_file(), f"{rel}: broken link {href}")
                    continue
                self.assertTrue(href.startswith("https://"), f"{rel}: non-HTTPS link {href}")
                self.assertEqual(a.get("target"), "_blank", href)
                self.assertEqual(a.get("rel"), "noopener noreferrer", href)

    def test_kofi_link_matches_blog_everywhere(self):
        for rel in PAGES:
            self.assertIn(KOFI, [a.get("href") for a in parse_page(rel).links], rel)
        for src in [read(SITE / rel) for rel in PAGES] + [read(p) for p in js_files()]:
            for url in re.findall(r"https?://(?:www\.)?ko-fi\.com/[\w-]+", src):
                self.assertEqual(url, KOFI)

    def test_strict_csp(self):
        for rel in PAGES:
            d = csp_directives(parse_page(rel))
            self.assertEqual(d.get("default-src"), ["'none'"], rel)
            self.assertEqual(d.get("style-src"), ["'self'"], rel)
            self.assertEqual(d.get("base-uri"), ["'none'"], rel)
            self.assertEqual(d.get("form-action"), ["'none'"], rel)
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
            self.assertTrue(local_target(CHAT, src).is_file(), src)

    def test_scripts_load_in_dependency_order(self):
        order = [s.get("src") for s in self.page.scripts]
        self.assertEqual(order, ["../js/logic.js", "../js/games.js", "../js/content-ai.js", "../js/engine/lesson.js", "../js/engine/counter.js", "../js/engine/story.js", "../js/engine/chat.js", "../js/shared/keep-place.js"])

    def test_every_script_file_is_loaded_somewhere(self):
        loaded = set()
        for rel in PAGES:
            for sc in parse_page(rel).scripts:
                loaded.add(local_target(rel, sc["src"]).resolve())
        for p in js_files():
            self.assertIn(p.resolve(), loaded, f"{p.name} isn't loaded by any page")

    def test_stylesheet_resolves_on_every_page(self):
        for rel in PAGES:
            sheets = [a["href"] for t, a in parse_page(rel).tags if t == "link" and a.get("rel") == "stylesheet"]
            self.assertEqual(len(sheets), 1, rel)
            self.assertEqual(local_target(rel, sheets[0]).resolve(), (SITE / "styles.css").resolve(), rel)

    def test_no_inline_styles_or_handlers(self):
        for rel in PAGES:
            html = read(SITE / rel)
            self.assertNotRegex(html, r"\sstyle=", rel)
            self.assertNotRegex(html, r"\son[a-z]+=", rel)
            self.assertNotRegex(html, r"<script(?![^>]*\ssrc=)", f"inline script in {rel}")

    def test_works_without_javascript_message(self):
        self.assertIn("<noscript>", self.html)


class CodingPageTests(unittest.TestCase):
    def setUp(self):
        self.html = read(SITE / CODING)
        self.page = parse_page(CODING)

    def test_ids_used_by_scripts_exist(self):
        for needed in ("log", "replies", "start-over"):
            self.assertIn(needed, self.page.ids)

    def test_scripts_load_in_dependency_order(self):
        order = [s.get("src") for s in self.page.scripts]
        self.assertEqual(order, ["../js/shared/coding-logic.js", "../js/shared/coding-games.js", "../js/content-coding.js", "../js/engine/lesson.js", "../js/engine/counter.js", "../js/engine/story.js", "../js/engine/chat.js", "../js/shared/keep-place.js"])
        for s in self.page.scripts:
            self.assertIn("defer", s, s["src"])
            self.assertTrue(local_target(CODING, s["src"]).is_file(), s["src"])

    def test_loads_only_its_own_lesson(self):
        srcs = " ".join(s.get("src") for s in self.page.scripts)
        for other in ("/content-ai.js", "/games.js", "/logic.js"):
            self.assertNotIn(other, srcs.replace("coding-", "x"))

    def test_strict_csp(self):
        d = csp_directives(self.page)
        self.assertEqual(d.get("default-src"), ["'none'"])
        self.assertEqual(d.get("script-src"), ["'self'"])
        self.assertNotIn("connect-src", d)

    def test_works_without_javascript_message_and_says_coding(self):
        self.assertIn("<noscript>", self.html)
        self.assertIn("Lesson 2: Coding", self.html)


class QuizLessonPageTests(unittest.TestCase):
    """Maths, Science and the language lessons share the quiz games; each page loads only what it needs."""

    def test_scripts_load_in_dependency_order(self):
        data = {"maths": [], "science": ["science-things", "science-steps"]}
        for lesson in ("maths", "science", "tamil", "hindi", "sanskrit", "spanish", "german", "french", "mandarin"):
            words = data.get(lesson, ["language-letters", "language-words"])
            order = [s.get("src") for s in parse_page(f"{lesson}/index.html").scripts]
            self.assertEqual(order, [f"../js/data-{d}.js" for d in words] + (["../js/shared/voice.js", "../js/say-it.js"] if "language-words" in words else []) + ["../js/quiz-logic.js", "../js/quiz-games.js", f"../js/content-{lesson}.js"]
                             + [f"../js/engine/{e}.js" for e in ("lesson", "counter", "story", "chat")] + ["../js/shared/keep-place.js"], lesson)

    def test_lesson_numbers_match_the_lessons_page(self):
        cards = re.findall(r'<span class="lesson-num">(Lesson \d+)</span>(.*?)\n      </li>', read(SITE / "index.html"), re.S)
        self.assertEqual(len(cards), 5)
        links = dict(re.findall(r'<a class="lesson" href="([a-z]+)/">\s*<span class="lesson-num">(Lesson \d+)<', read(SITE / "index.html")))
        for number, card in cards:
            links.update({page: number for page in re.findall(r'class="lesson-pick" href="([a-z]+)/"', card)})
        self.assertEqual(len(links), 11)
        for lesson, number in list(links.items())[1:]:
            self.assertIn(f"<title>{number}: ", read(SITE / lesson / "index.html"), lesson)


class CharacterTests(unittest.TestCase):
    def test_every_character_has_a_drawn_face_and_a_name_colour(self):
        css = read(SITE / "styles.css")
        for lesson in sorted((SITE.parent / "content").glob("*/*/lesson.md")):
            people = re.findall(r"^\| ([a-z]+) \| ", read(lesson).split("# Characters")[1].split("\n# ")[0], re.M)
            for who in (w for w in people if w != "id"):
                self.assertRegex(css, rf"\.face-{who}\b", f"{lesson.parent.name}: {who}")
                self.assertRegex(css, rf"\.who-{who}\b", f"{lesson.parent.name}: {who}")


class PrivacyTests(unittest.TestCase):
    def setUp(self):
        self.pages = {rel: parse_page(rel) for rel in PAGES}
        self.js = {p.name: read(p) for p in js_files()}

    def test_no_way_to_type_or_upload_anything(self):
        banned_tags = {"input", "textarea", "select", "form", "iframe", "object", "embed", "video", "audio", "canvas"}
        for rel, page in self.pages.items():
            for tag, attrs in page.tags:
                self.assertNotIn(tag, banned_tags, f"<{tag}> in {rel}")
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
                if b == "fetch" and name == VISITS_JS:
                    continue  # checked by test_visit_total_is_one_fixed_cookieless_read
                if b == "Image" and name == COUNTER_JS:
                    continue  # checked by test_level_counter_sends_only_fixed_paths
                self.assertIsNone(re.search(rf"\b{b}\b", code), f"{b} used in {name}")

    def test_level_counter_sends_only_fixed_paths(self):
        code = strip_js_comments(self.js[COUNTER_JS])
        self.assertEqual(re.findall(r"https?://[^\s\"'`]+", code), [LEVEL_COUNT_BASE], "one fixed URL")
        self.assertEqual(re.findall(r"\.src\s*=\s*([^;]+);", code), ["url"], "img.src only from urlFor")
        self.assertIn("const urlFor = (path) => `${COUNT_URL}?p=${path}`;", code)
        # Paths come from each lesson's flow, but must match this pattern both when built and when sent.
        self.assertEqual(code.count("PATH_RX.test(path)"), 2, "checked when the table is built and again when sending")
        self.assertLess(code.index('img.referrerPolicy = "no-referrer"'), code.index("img.src = url"), "no referrer, set before src")
        self.assertEqual(len(re.findall(r"\bImage\b", js_code_only(code))), 1, "one image, nowhere else")
        self.assertNotRegex(code, r"fetch|XMLHttpRequest|sendBeacon|innerHTML", "nothing else")
        chat = read(SITE / "js" / "engine" / "chat.js")
        self.assertIn("root.IdlyCount.seen(id)", chat, "chat passes only the node id")
        self.assertIn("root.IdlyCount.seen(`${nodeId}:solved`)", chat, "puzzles report only which node was solved")
        self.assertIn(r"const PATH_RX = /^\/[a-z]{2,20}\/[a-z][a-z0-9-]{1,30}\/(level[1-9][0-9]?(\/(done|solved|secret))?|graduated)$/;", code)

    def test_visit_total_is_one_fixed_cookieless_read(self):
        code = strip_js_comments(self.js[VISITS_JS])
        self.assertEqual(re.findall(r"https?://[^\s\"'`]+", code), [TOTAL_URL], "one fixed URL")
        self.assertEqual(len(re.findall(r"\bfetch\b", js_code_only(code))), 2, "fetch only in the one guarded call")
        self.assertIn("get(TOTAL_URL, OPTIONS)", code)
        self.assertIn('credentials: "omit"', code)
        self.assertIn('referrerPolicy: "no-referrer"', code)
        self.assertNotRegex(code, r"TOTAL_URL\s*[+`]|\$\{", "nothing appended to the URL")
        self.assertNotRegex(code, r"innerHTML|insertAdjacentHTML|outerHTML", "number is shown as text only")

    def test_api_ban_catches_real_use_but_not_copy(self):
        self.assertIsNone(re.search(r"\blocation\b", js_code_only('say("no locations here");')))
        self.assertIsNotNone(re.search(r"\blocation\b", js_code_only("root.location.href = x;")))
        self.assertIsNotNone(re.search(r"\bfetch\b", js_code_only("await fetch(u) // fetch")))

    def test_js_never_sets_a_url_from_data(self):
        # The only URLs JS ever creates are constants: Ko-fi, and the Magic pencil on this same site (fixed links, and fixed shelves).
        self.assertIn('const DOTS = "../../art/dots/";', self.js["quiz-games.js"])
        self.assertRegex(self.js["quiz-games.js"], r'const WRITE = \{( \w+: "-(words|lines)/[a-z]+",?)+ \};')
        self.assertIn('const PENCIL = { ' + ", ".join(f'{c}: "../../games/trace/#{c}"' for c in ("ta", "hi", "sa", "es", "de", "fr", "zh")) + " };", self.js["quiz-games.js"])
        for name, src in self.js.items():
            code = strip_js_comments(src)
            if name == COUNTER_JS:
                continue  # its one img.src is checked by test_level_counter_sends_only_fixed_paths
            self.assertNotRegex(code, r"\.(src|href|action|formAction)\s*=", name)
            self.assertNotRegex(code, r"""setAttribute\(\s*["'](src|href|action)""", name)
            for m in re.finditer(r"href:\s*([^,}]+)", code):
                self.assertIn(m.group(1).strip(), ("KOFI_URL", "PENCIL[lang]", "PENCIL[lang] + WRITE[set]", "DOTS"), f"{name}: href from {m.group(1)}")

    def test_only_allowed_external_urls_anywhere(self):
        found = set()
        for rel, page in self.pages.items():
            for tag, a in page.tags:
                for attr in ("href", "src", "action", "data", "poster", "srcset"):
                    v = a.get(attr)
                    if not v or v.startswith("#"):
                        continue
                    if v.startswith("data:"):
                        self.assertEqual((tag, a.get("rel")), ("link", "icon"), "data: URLs only for the favicon")
                        continue
                    if re.match(r"^[a-z][a-z0-9+.-]*:|^//", v):
                        found.add(v)
                    else:
                        self.assertTrue(local_target(rel, v).is_file(), f"{rel}: missing local file {v}")
        for name, src in self.js.items():
            if name == "quiz-games.js":  # the fixed XML name for drawing SVG; never requested
                src = src.replace('"http://www.w3.org/2000/svg"', "")
            found |= set(re.findall(r"""https?://[^\s"'<>)`]+""", src))
        self.assertTrue(found <= ALLOWED_EXTERNAL, f"unexpected URLs: {found - ALLOWED_EXTERNAL}")

    def test_counter_pixel_carries_nothing_about_the_visitor(self):
        for rel, page in self.pages.items():
            remote = [i for i in page.imgs if i.get("src", "").startswith("http")]
            self.assertEqual(len(remote), 1, f"{rel}: exactly one remote image, the counter")
            px = remote[0]
            url = urlsplit(px["src"])
            self.assertEqual(url.scheme, "https")
            self.assertEqual(url.netloc, COUNTER_HOST)
            self.assertEqual(url.path, "/count")
            self.assertEqual(parse_qsl(url.query), [("p", PAGES[rel])], f"{rel}: fixed path only, no title, referrer, size or ids")
            self.assertEqual(px.get("referrerpolicy"), "no-referrer", rel)
            self.assertEqual(px.get("alt"), "", rel)

    def test_counter_paths_are_distinct(self):
        self.assertEqual(len(set(PAGES.values())), len(PAGES))

    def test_csp_blocks_every_other_connection(self):
        for rel, page in self.pages.items():
            d = csp_directives(page)
            # connect-src: only the public visit total, only where it's shown. Without it, connect-src
            # falls back to default-src 'none', so every fetch/XHR/WebSocket/beacon is blocked.
            if rel in SHOWS_TOTAL:
                self.assertEqual(d.get("connect-src"), [TOTAL_URL], rel)
            else:
                self.assertNotIn("connect-src", d, rel)
            self.assertNotIn("frame-src", d, rel)
            self.assertNotIn("media-src", d, rel)
            self.assertEqual(sorted(d.get("img-src")), sorted(["'self'", "data:", f"https://{COUNTER_HOST}"]), rel)

    def test_no_third_party_fonts_or_styles(self):
        for page in self.pages.values():
            for tag, a in page.tags:
                if tag == "link" and a.get("rel") == "stylesheet":
                    self.assertNotRegex(a.get("href", ""), r"^(https?:)?//")
        self.assertNotRegex(read(SITE / "styles.css"), r"@import|url\(\s*['\"]?(https?:)?//")

    def test_referrer_policy_is_strict(self):
        for rel, page in self.pages.items():
            policy = next(m["content"] for m in page.metas if m.get("name") == "referrer")
            self.assertIn(policy, {"no-referrer", "strict-origin-when-cross-origin", "same-origin"}, rel)


class LicenseTests(unittest.TestCase):
    """Code is MIT; lessons, stories and characters are CC BY 4.0, so anyone reusing them must credit the author."""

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
        for rel in PAGES:
            page = parse_page(rel) if True else parse_page()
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


class TranslatorTest(unittest.TestCase):
    def test_a_translator_leaves_the_words_to_learn_alone(self):
        """Otherwise "What does hola mean?" would become "What does hello mean?"."""
        js = (Path(__file__).resolve().parent.parent / "site" / "js" / "quiz-games.js").read_text(encoding="utf-8")
        self.assertIn('el("span", { textContent: round.word.text, lang: round.word.lang, translate: false })', js)
        self.assertRegex(js, r"if \(round\.optionLang\) \{\s+b\.lang = round\.optionLang;\s+b\.translate = false;")


if __name__ == "__main__":
    unittest.main()
