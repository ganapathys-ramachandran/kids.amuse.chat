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


STORY_LANGS = sorted({lang_of(md) for md in story_files()})
SHELVES = {("index.html" if c == "en" else f"{c}/index.html"): c for c in STORY_LANGS}  # a bookshelf per language
PAGES = {rel: "/stories" + ("" if c == "en" else f"/{c}") for rel, c in SHELVES.items()} | {
    page_path(md): "/stories/" + page_path(md).rsplit("/", 1)[0] for md in story_files()}
LANG = {page_path(md): lang_of(md) for md in story_files()} | SHELVES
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

    def test_a_book_does_not_count_its_own_stories(self):
        # "Ten short episodes" was wrong as soon as the eleventh was written.
        books = sorted((Path(__file__).resolve().parents[1] / "content" / "stories").glob("*/book*.md"))
        self.assertGreater(len(books), 10)
        for book in books:
            blurb = re.search(r"^blurb: (.+)$", book.read_text(encoding="utf-8"), re.M).group(1)
            self.assertNotRegex(blurb, r"(?i)\b(\d+|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|twenty)( short| little| small)* (episodes|stories|tales|parts)\b", str(book))
            self.assertNotRegex(blurb, r"(\d+|பத்து|பதினொரு|பதினொன்று|பன்னிரண்டு|பதின்மூன்று|பதினான்கு|பதினைந்து)( சின்ன\S*| சிறு)* (பகுதி|கதை)", str(book))

    def test_every_page_is_known(self):
        found = sorted(p.relative_to(SITE).as_posix() for p in SITE.rglob("*.html"))
        self.assertEqual(found, sorted(PAGES))
        self.assertGreaterEqual(len(PAGES), 11, "the index and at least five stories, in English and Tamil")

    def test_a_shelf_per_language_lists_its_stories(self):
        self.assertEqual(set(SHELVES.values()), {"en", "ta"})
        for rel, code in SHELVES.items():
            page = self.pages[rel]
            links = [a["href"] for a in page.all("a") if "corner" in a.get("class", "").split()]
            prefix = "" if code == "en" else "../"
            want = sorted(prefix + r.removesuffix("index.html") for r in PAGES if LANG.get(r) == code and r not in SHELVES)
            self.assertEqual(sorted(links), want, f"{rel}: every {code} story, once")
            self.assertIn(f'<html lang="{code}">', page.html, rel)
            # Books sit under their category: Sacred stories first, then Animal fables.
            self.assertLess(page.html.index('id="cat-sacred"'), page.html.index('id="book-ramayana"'), rel)
            self.assertLess(page.html.index('id="book-ramayana"'), page.html.index('id="cat-fables"'), rel)
            self.assertLess(page.html.index('id="cat-fables"'), page.html.index('id="book-panchatantra"'), rel)
            self.assertIn('<details class="lang-menu">', page.html, f"{rel}: the language menu")

    def test_books_fold_and_the_sacred_ones_are_itihasas_and_puranas(self):
        # User, 2026-12-27: "Sacred stories can be folded like Ramayana Mahabharata. Ithihasa puranangal"; "Book shelf is good idea".
        books = sorted(p.parent.name for p in CONTENT.glob("*/book.md"))
        for rel in SHELVES:
            html = self.pages[rel].html
            order = re.findall(r'id="((?:cat|book)-[a-z-]+)"', html)
            self.assertEqual(order[:7], ["cat-sacred", "cat-itihasas", "book-ramayana", "book-mahabharata",
                                         "cat-puranas", "book-thiruvilaiyadal", "book-little-gods"], rel)
            self.assertEqual(sorted(o[5:] for o in order if o.startswith("book-")), books, rel)
            folded = re.findall(r'<details class="shelf book-([a-z-]+)">\s*<summary>(.*?)</summary>(.*?)</details>', html, re.S)
            self.assertEqual(sorted(f[0] for f in folded), books, f"{rel}: every book starts closed")
            for book, cover, inside in folded:
                self.assertIn(f'id="book-{book}"', inside, "the link back points inside, so the browser opens the book")
                self.assertIn(str(inside.count('class="corner"')), cover, f"{book}: the cover says how many stories")
            self.assertEqual(html.count('<div class="bookcase">'), 5, rel)

    def test_buttons_above_the_daily_cards_lead_to_every_part_of_the_bookshelf(self):
        # On a phone the two daily cards fill the first screen: without these, nothing says that there are books below.
        for rel in SHELVES:
            html = self.pages[rel].html
            nav = re.search(r'<nav class="jump" aria-label="[^"]+">.*?</nav>', html, re.S)
            self.assertLess(nav.start(), html.index('id="potd"'), rel)
            parts = re.findall(r'<h2 class="category" id="([^"]+)"><span aria-hidden="true">[^<]+</span> ([^<]+)</h2>', html)
            self.assertGreaterEqual(len(parts), 4, rel)
            self.assertEqual(re.findall(r'<a href="#([^"]+)"><span aria-hidden="true">[^<]+</span> ([^<]+)</a>', nav.group(0)), parts, rel)
            # …and at bedtime nobody wants to choose a shelf: tonight's story is the first button, with the name of its card
            night = re.search(r'<nav[^>]+>\s*<a class="night" href="#tonight"><span aria-hidden="true">🌙</span> ([^<]+)</a>', nav.group(0))
            self.assertIn(f'<h2 id="tonight-h">🌙 {night.group(1)}</h2>', html, rel)

    def test_find_an_animal(self):
        # For a child who can't read yet: tap 🐘, and the stories with an elephant in them open below. Only links and :target, no JavaScript.
        for rel, code in SHELVES.items():
            html = self.pages[rel].html
            section = re.search(r'<section class="animals" id="animals".*?</section>', html, re.S).group(0)
            self.assertIn('class="find" href="#animals"', html, rel)
            taps = re.findall(r'<a href="#(animal-[a-z-]+)" aria-label="([^"]+)">([^<]+)</a>', section)
            self.assertGreaterEqual(len(taps), 18, rel)
            self.assertEqual([(i, n, f) for i, f, n in re.findall(r'id="(animal-[a-z-]+)">\s*<h3><span aria-hidden="true">([^<]+)</span> ([^<]+) <small>', section)], taps, rel)
            for ident, name, face in taps:
                block = re.search(rf'id="{ident}">.*?</ul>', section, re.S).group(0)
                links = re.findall(r'<li><a href="([^"]+)">', block)
                self.assertGreaterEqual(len(links), 2, f"{rel}: {name}: one story is not a choice")
                self.assertEqual(len(links), len(set(links)), f"{rel}: {name}")
                for href in links:
                    page = (SITE / rel).parent / href / "index.html"
                    self.assertTrue(page.is_file(), f"{rel}: {href}")
            self.assertIn("panchatantra/clever-rabbit/", re.search(r'id="animal-lions">.*?</ul>', section, re.S).group(0), rel)
        en, ta = (re.findall(r'#(animal-[a-z-]+)"', self.pages[r].html) for r in SHELVES)
        self.assertEqual(en, ta, "the same animals in both languages")

    def test_proverb_of_the_day_lists_every_proverb_with_one_showing(self):
        # User, 2026-12-07: "proverb of the day through Thenkachi Ko. Swaminathan stories" (our own stories in
        # his spirit, credited). Every proverb is in the card list; the first shows without JavaScript.
        for rel, code in SHELVES.items():
            page = self.pages[rel]
            self.assertIn('<section class="potd" id="potd"', page.html, rel)
            daily = re.search(r'id="potd".*?</section>', page.html, re.S).group(0)
            self.assertLess(page.html.index('id="potd"'), page.html.index('class="category"'), f"{rel}: the card comes first")
            links = re.findall(r'<li(?: class="today")?><a class="potd-card" href="([^"]+)"', daily)
            prefix = "" if code == "en" else "../"
            want = sorted(prefix + r.removesuffix("index.html") for r in PAGES
                          if LANG.get(r) == code and r.startswith("proverbs/"))
            self.assertEqual(sorted(links), want, f"{rel}: every {code} proverb, once")
            self.assertGreaterEqual(len(links), 7, f"{rel}: at least a week of proverbs")
            self.assertEqual(daily.count('<li class="today">'), 1, rel)
            self.assertIn('js/of-the-day.js" defer></script>', page.html, rel)
        for rel in PAGES:
            if rel.startswith("proverbs/"):
                self.assertIn("Thenkachi" if LANG.get(rel) == "en" else "தென்கச்சி", self.pages[rel].html, f"{rel}: credits him")

    def test_the_small_print_names_a_real_book(self):
        # "Retold in our own words from the Tenali Raman": he is a person, and Little Stories of the Gods is our own name. Such a book needs `credit:`.
        books = {"the Ramayana", "the Mahabharata", "the Panchatantra", "the Thiruvilaiyadal"}
        for rel, page in self.pages.items():
            for source in re.findall(r"Retold in our own words from ([^.<]*)\.", page.html):
                self.assertIn(source, books, f"{rel}: give its book.md a credit: line")

    def test_a_story_for_tonight(self):
        # For a tired parent: one gentle story a night (`bedtime: yes`), the first without JavaScript. No danger, fights or hunters before lights out.
        folder = SITE.parent / "content" / "stories"
        gentle = [p for p in folder.glob("*/*.md") if re.search(r"^bedtime: yes$", p.read_text(encoding="utf-8"), re.M)]
        self.assertGreaterEqual(len(gentle), 24, "more than three weeks of them")
        for p in gentle:
            text = p.read_text(encoding="utf-8")
            self.assertLessEqual(len(text.split()), 430, f"{p.name}: about three minutes aloud, short enough for a tired evening")
            self.assertNotRegex(text, r"(?i)\b(hunters?|snakes?|battles?|wars?|monsters?|thie(f|ves)|fought|trap(ped)?)\b(?!: )", p.name)
        want = sorted(f"{p.parent.name}/{p.name[3:].split('.')[0]}/" for p in gentle)
        for rel, code in SHELVES.items():
            card = re.search(r'id="tonight".*?</section>', self.pages[rel].html, re.S).group(0)
            links = re.findall(r'class="potd-card" href="([^"]+)"', card)
            self.assertEqual(sorted(re.sub(r"^\.\./|(?<=/)[a-z]{2}/$", "", x) for x in links), want, rel)
            self.assertEqual(card.count('<li class="today">'), 1, rel)
            self.assertRegex(card, r'<button type="button" class="[^"]*potd-more" hidden>🔀 [^<]+</button>\s*<ul', f"{rel}: hidden until the script can use it, and above the card")

    def test_sayings_from_known_people_name_them_and_the_source(self):
        # User, 2026-12-27: "if it's from some one like Buddha or Confucius mention them, with a story".
        folder = SITE.parent / "content" / "stories" / "proverbs"
        named = [p for p in sorted(folder.glob("*.md")) if lang_of(p) == "en" and re.search(r"^by: ", p.read_text(encoding="utf-8"), re.M)]
        self.assertGreaterEqual(len(named), 10)
        shelf = re.search(r'id="potd".*?</section>', self.pages["index.html"].html, re.S).group(0)
        cards = re.findall(r'<a class="potd-card"(.*?)</a>', shelf, re.S)
        has = [i for i, c in enumerate(cards) if "potd-by" in c]
        self.assertEqual(len(has), len(named))
        self.assertTrue(all(2 <= b - a <= 6 for a, b in zip(has, has[1:])), f"spread out: {has}")
        for p in named:
            by = re.search(r"^by: (.*)$", p.read_text(encoding="utf-8"), re.M).group(1)
            page = self.pages[f"proverbs/{p.stem[3:]}/index.html"].html
            self.assertIn(f'<p class="said-by">{by}</p>', page)
            self.assertIn(f"The saying: {by}, from ", page, "the source is named")

    def test_something_to_talk_about_in_every_language_of_a_story(self):
        shelf = SITE.parent / "content" / "stories"
        asks = {p: re.search(r"^ask: (.*)$", p.read_text(encoding="utf-8"), re.M) for p in shelf.glob("*/[0-9]*.md")}
        for code in ("", ".ta"):
            said = [q.group(1) for p, q in asks.items() if p.stem.partition(".")[1] + p.stem.partition(".")[2] == code]
            self.assertEqual(sorted({q for q in said if said.count(q) > 1}), [], "no question twice")
        for p, q in asks.items():
            stem, _, code = p.stem.partition(".")
            rel = f"{p.parent.name}/{stem[3:]}/{code + '/' if code else ''}index.html"
            html = self.pages[rel].html
            self.assertEqual(html.count('<p class="ask">'), 1 if q else 0, rel)
            if q:
                self.assertIn(q.group(1), html_lib.unescape(html), rel)
                self.assertLess(html.index('<article class="page moral">'), html.index('<p class="ask">'), rel)

    def test_a_riddle_with_its_hint_and_answer_closed_and_a_link_to_write_it(self):
        shelf = SITE.parent / "content" / "stories"
        pencil = (REPO / "games" / "site" / "js" / "data-trace-tales.js").read_text(encoding="utf-8")
        for p in shelf.glob("*/[0-9]*.md"):
            meta = dict(re.findall(r"^(\w+): (.*)$", p.read_text(encoding="utf-8").split("---")[1], re.M))
            stem, _, code = p.stem.partition(".")
            rel = f"{p.parent.name}/{stem[3:]}/{code + '/' if code else ''}index.html"
            html = html_lib.unescape(self.pages[rel].html)
            self.assertEqual(html.count('<div class="riddle">'), 1 if "riddle" in meta else 0, rel)
            if "riddle" not in meta:
                continue  # tools/check_project.py points it out
            block = html[html.index('<div class="riddle">'):html.index("</article>", html.index('<div class="riddle">'))]
            for key in ("riddle", "hint", "answer"):
                self.assertIn(meta[key], block, rel)
                self.assertIn(json.dumps(meta[key], ensure_ascii=False), pencil, rel)
            self.assertEqual(block.count("<details>"), 2, f"{rel}: closed until asked for")
            up = "../" * (3 if not code else 4)
            self.assertIn(f'href="{up}games/trace/#{code or "en"}-tales/{stem[3:]}"', block, rel)

    def test_now_you_tell_it_has_every_pages_picture_in_order_and_stays_closed(self):
        for rel, page in self.pages.items():
            if rel in SHELVES:
                continue
            block = re.search(r'<details class="retell"><summary>(.+?)</summary>\s*<p>.+?</p>\s*<ol>(.*?)</ol>', page.html, re.S)
            self.assertIsNotNone(block, rel)
            pages = re.findall(r'<article class="page">\s*<div class="art" aria-hidden="true">(.*?)</div>', page.html)
            self.assertEqual(re.findall(r"<li>(.*?)</li>", block.group(2)), pages, rel)
            self.assertIn("இப்போது" if LANG[rel] == "ta" else "Now you tell it!", block.group(1), rel)

    def test_story_pages_have_every_page_then_the_moral_and_link_on(self):
        for rel, page in self.pages.items():
            if rel in SHELVES:
                continue
            html = page.html
            code = LANG[rel]
            self.assertGreaterEqual(html.count('<article class="page">'), 4, rel)
            self.assertEqual(html.count('<article class="page moral">'), 1, rel)
            self.assertLess(html.rindex('<article class="page">'), html.index('<article class="page moral">'), rel)
            root = "../" * (rel.count("/"))
            shelf = (root if code == "en" else f"{root}{code}/") + f"#book-{rel.split('/')[0]}"
            self.assertIn(shelf, [a.get("href") for a in page.all("a")], f"{rel} links back to the {code} shelf")
            self.assertRegex(html, r'<p class="next-story"><a href="(\.\./)+([a-z-]+/)*(#book-[a-z-]+)?">', rel)
            self.assertIn(f'<html lang="{code}">', html, rel)
            self.assertIn('<details class="lang-menu">', html, f"{rel}: a language menu")
            self.assertIn(f'<span class="on" lang="{code}" aria-current="true">', html, f"{rel}: the current language is marked")
            ui = json.loads(html_lib.unescape(re.search(r'data-ui="([^"]*)"', html).group(1)))
            self.assertEqual(set(ui), {"back", "next", "mix", "mixHow", "mixNo", "mixDone"}, rel)
            self.assertNotRegex(html, r"🔊|data-voices|read aloud|Read to me", f"{rel}: no reading aloud")

    def test_pictures_are_local_small_and_belong_to_a_story(self):
        stories = {page_path(md).split("/")[0] + "/" + page_path(md).split("/")[1] for md in story_files()}
        pics = sorted((SITE / "pictures").rglob("*")) if (SITE / "pictures").exists() else []
        for p in pics:
            if p.is_dir():
                continue
            rel = p.relative_to(SITE / "pictures").as_posix()
            self.assertRegex(rel, r"^[a-z-]+/[a-z0-9-]+\.webp$", rel)
            self.assertIn(rel.removesuffix(".webp"), stories, f"{rel}: a picture for a story that doesn't exist")
            self.assertLess(p.stat().st_size, 500_000, f"{rel}: keep pictures small for phones")
            data = p.read_bytes()
            self.assertTrue(data[:4] == b"RIFF" and data[8:12] == b"WEBP", f"{rel}: not a WebP picture")
        for rel, page in self.pages.items():
            for img in page.all("img"):
                src = img.get("src", "")
                if src.startswith("http"):
                    continue  # the counter pixel, checked above
                self.assertTrue(((SITE / rel).parent / src).resolve().is_file(), f"{rel}: missing picture {src}")
                self.assertIn("alt", img, f"{rel}: {src} needs alt text")
            if 'class="cover"' in page.html:
                self.assertRegex(page.html, r"(AI image model|AI பட மாதிரி)", f"{rel}: say the picture was made with an AI")

    def test_text_is_readable_on_every_page_card_in_light_and_dark(self):
        css = (SITE / "styles.css").read_text(encoding="utf-8")
        light, dark = re.findall(r":root \{(.*?)\}", css, re.S)[:2]
        light, dark = (dict(re.findall(r"(--[\w-]+): (#[0-9a-f]{6});", block)) for block in (light, dark))

        def brightness(colour):
            parts = [int(colour[i:i + 2], 16) / 255 for i in (1, 3, 5)]
            parts = [p / 12.92 if p <= 0.04045 else ((p + 0.055) / 1.055) ** 2.4 for p in parts]
            return 0.2126 * parts[0] + 0.7152 * parts[1] + 0.0722 * parts[2]

        self.assertIn(".page.moral { background: var(--moral-bg);", css, "the lesson card must change with dark mode")
        for name, tokens in (("light", light), ("dark", {**light, **dark})):
            for card in ("--bg", "--card", "--potd-bg", "--night-bg", "--moral-bg"):
                low, high = sorted((brightness(tokens["--fg"]), brightness(tokens[card])))
                self.assertGreaterEqual((high + 0.05) / (low + 0.05), 7, f"{name}: --fg on {card}")

    def test_language_menus_link_to_real_pages(self):
        for rel, page in self.pages.items():
            menu = re.search(r'<details class="lang-menu">.*?</details>', page.html, re.S)
            for href in re.findall(r'href="([^"]+)"', menu.group(0)):
                target = ((SITE / rel).parent / href / "index.html").resolve()
                self.assertTrue(target.is_file(), f"{rel}: menu link {href} goes nowhere")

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

    def test_a_shared_story_shows_its_name_and_picture(self):
        """What a chat app shows when a story's address is sent to somebody. Only the app reads it: a visitor's browser fetches nothing."""
        address = "https://" + (ROOT.parent / "home" / "CNAME").read_text(encoding="utf-8").strip()
        checked = 0
        for page in SITE.glob("*/*/**/index.html"):
            html = page.read_text(encoding="utf-8")
            card = dict(re.findall(r'<meta property="(og:[a-z_:]+)" content="([^"]*)">', html))
            place = page.parent.relative_to(SITE).as_posix()
            with self.subTest(page=place):
                self.assertIn(card["og:title"], html[html.index("<h1>"):])
                self.assertEqual(card["og:description"], re.search(r'<meta name="description" content="([^"]*)">', html)[1])
                self.assertEqual(card["og:url"], f"{address}/stories/{place}/")
                picture = SITE / "pictures" / Path(*page.parent.relative_to(SITE).parts[:2]).with_suffix(".webp")
                self.assertEqual("og:image" in card, picture.exists())
                if picture.exists():
                    self.assertEqual(card["og:image"], f"{address}/stories/{picture.relative_to(SITE).as_posix()}")
                    checked += 1
        self.assertGreater(checked, 300)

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
        self.assertEqual([f.relative_to(SITE).as_posix() for f in files], ["js/of-the-day.js", "js/reader.js", "js/shared/visits.js"])
        for f in files:
            code = js_code_only(f.read_text(encoding="utf-8"))
            for b in banned:
                if b == "fetch" and f.name == "visits.js":
                    continue  # the one read of the public visit total (tested at the repo root and in Study)
                self.assertIsNone(re.search(rf"\b{b}\b", code), f"{b} used in {f.name}")
            self.assertNotRegex(code, r"\.(src|href|action)\s*=", f.name)

    def test_no_reading_aloud(self):
        # The user removed reading aloud (2026-12-07): the story pages never use the speech engine.
        for f in (SITE / "js").rglob("*.js"):
            self.assertNotRegex(f.read_text(encoding="utf-8"), r"speechSynthesis|SpeechSynthesisUtterance", f.name)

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

    def test_stories_are_kind_short_and_plain(self):
        for md in story_files():
            text = md.read_text(encoding="utf-8")
            body = text.split("\n---\n", 1)[1]
            words = len(re.findall(r"[^\s#]+", re.sub(r"(?m)^## .*$", "", body)))
            self.assertLess(words, 700, f"{md.name}: keep stories short enough to listen to in one go")
            self.assertNotRegex(body, r"(?i)\b(kill|killed|blood|die|died|dead|stupid|hate)\b", f"{md.name}: gentle words only")
            self.assertNotIn("முட்டாள்", body, f"{md.name}: gentle words only (Tamil: no name-calling)")
            for para in re.split(r"\n\s*\n", body):
                if para.strip() and not para.startswith("## "):
                    for sentence in re.split(r"(?<=[.!?])\s+", " ".join(para.split())):
                        self.assertLessEqual(len(sentence.split()), 30, f"{md.name}: a long sentence is hard to follow aloud: {sentence[:60]}")

    def broken(self, name, text, look=None):
        """Copy the part to a temp repo, drop in one story file, and run engine/build.py. `look` can read
        the built pages before the copy is thrown away."""
        with tempfile.TemporaryDirectory() as tmp:
            tmp = Path(tmp)
            shutil.copytree(REPO / "engine", tmp / "engine")
            shutil.copytree(REPO / "shared", tmp / "shared")
            shutil.copytree(ROOT, tmp / "stories", ignore=shutil.ignore_patterns("tests", "__pycache__"))
            names = [name] if isinstance(name, str) else name
            texts = [text] if isinstance(text, str) else text
            for n, t in zip(names, texts):
                (tmp / "stories" / "content" / "stories" / "panchatantra" / n).write_text(t, encoding="utf-8")
            proc = subprocess.run([sys.executable, str(tmp / "engine" / "build.py")], capture_output=True, text=True, cwd=tmp)
            if look and proc.returncode == 0:
                look(tmp / "stories" / "site")
            return proc.returncode, proc.stderr

    def test_dropping_in_a_story_file_is_enough(self):
        # A Tamil-only story, and a story in a brand-new language (Hindi) with no words for it yet.
        pages = "".join(f"## 🌳\nPage {n} of the story.\n\n" for n in range(5))
        seen = {}

        def look(site):
            seen["ta_shelf"] = (site / "ta" / "index.html").read_text(encoding="utf-8")
            seen["hi_story"] = (site / "panchatantra" / "test-hindi-tale" / "hi" / "index.html").read_text(encoding="utf-8")
            seen["hi_shelf"] = (site / "hi" / "index.html").read_text(encoding="utf-8")
            seen["en_shelf"] = (site / "index.html").read_text(encoding="utf-8")
            seen["ta_only"] = (site / "panchatantra" / "only-tamil" / "ta" / "index.html").is_file()
            seen["no_en"] = not (site / "panchatantra" / "only-tamil" / "index.html").exists()

        code, err = self.broken(
            ["97-only-tamil.ta.md", "98-test-hindi-tale.hi.md"],
            ["---\ntitle: தமிழ் மட்டும்\nemoji: 🐒\nsummary: S\nmoral: M\n---\n\n" + pages,
             "---\ntitle: चार दोस्त\nemoji: 🐢\nsummary: S\nmoral: M\nlanguage: हिन्दी\n---\n\n" + pages], look)
        self.assertEqual(code, 0, err)
        self.assertTrue(seen["ta_only"] and seen["no_en"], "a Tamil-only story gets a Tamil page and no English one")
        self.assertIn("தமிழ் மட்டும்", seen["ta_shelf"])
        self.assertNotIn("தமிழ் மட்டும்", seen["en_shelf"])
        self.assertIn('<html lang="hi">', seen["hi_story"])
        self.assertIn("◀ Back", seen["hi_story"], "no Hindi words yet: English buttons")
        self.assertIn("चार दोस्त", seen["hi_shelf"])
        self.assertIn('lang="hi" hreflang="hi">हिन्दी</a>', seen["en_shelf"], "Hindi appears in the 🌐 menu")

    def test_build_refuses_broken_stories(self):
        good_pages = "".join(f"## 🌳\nPage {n} of the story.\n\n" for n in range(4))
        cases = {
            "06-no-moral.md": "---\ntitle: T\nemoji: 🐒\nsummary: S\n---\n\n" + good_pages,
            "06-too-short.md": "---\ntitle: T\nemoji: 🐒\nsummary: S\nmoral: M\n---\n\n## 🌳\nOnly one page.\n",
            "06-words-as-art.md": "---\ntitle: T\nemoji: 🐒\nsummary: S\nmoral: M\n---\n\n## A tree\nText.\n\n" + good_pages,
            "06-ask-tells.md": "---\ntitle: T\nemoji: 🐒\nsummary: S\nmoral: M\nask: Tell me.\n---\n\n" + good_pages,
            "06-bedtime-maybe.md": "---\ntitle: T\nemoji: 🐒\nsummary: S\nmoral: M\nbedtime: maybe\n---\n\n" + good_pages,
            "06-half-a-riddle.md": "---\ntitle: T\nemoji: 🐒\nsummary: S\nmoral: M\nriddle: Who?\nanswer: cat\n---\n\n" + good_pages,
            "06-riddle-tells.md": "---\ntitle: T\nemoji: 🐒\nsummary: S\nmoral: M\nriddle: Is it a cat?\nhint: It purrs.\nanswer: cat\n---\n\n" + good_pages,
            "06-long-answer.md": "---\ntitle: T\nemoji: 🐒\nsummary: S\nmoral: M\nriddle: Who?\nhint: It purrs.\nanswer: the little cat\n---\n\n" + good_pages,
            "06-html.md": "---\ntitle: T\nemoji: 🐒\nsummary: S\nmoral: M\n---\n\n## 🌳\n<b>Bold</b> text.\n\n" + good_pages,
            "06-link.md": "---\ntitle: T\nemoji: 🐒\nsummary: S\nmoral: M\n---\n\n## 🌳\nSee https://example.com now.\n\n" + good_pages,
            "06-empty-page.md": "---\ntitle: T\nemoji: 🐒\nsummary: S\nmoral: M\n---\n\n## 🌳\n\n" + good_pages,
            "06-bad.code9.md": "---\ntitle: T\nemoji: 🐒\nsummary: S\nmoral: M\n---\n\n" + good_pages,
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
