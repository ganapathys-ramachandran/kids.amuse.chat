"""Checks for the kids.amuse.chat home page and the assembled site.
Stdlib only: python3 -m unittest discover tests   (from the repo root)

The home page keeps the same promises as Study and Music: no scripts, nothing to type, no cookies,
and the only request is one fixed visit-counter pixel. The assembled site must put each part at its
path with exactly one CNAME.
"""

import re
import sys
import tempfile
from datetime import datetime, timedelta, timezone
import unittest
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import parse_qsl, urlsplit

ROOT = Path(__file__).resolve().parent.parent
HOME = ROOT / "home"
sys.path.insert(0, str(ROOT / "tools"))
import assemble_site
import letter_fonts  # noqa: E402

DOMAIN = "kids.amuse.chat"
COUNTER_HOST = "amusechat.goatcounter.com"
REPO_URL = "https://github.com/ganapathys-ramachandran/kids.amuse.chat"
ALLOWED_EXTERNAL = {
    "https://www.ganapathy.xyz",
    "https://ko-fi.com/ganapathy",
    "https://amuse.chat/",  # the front page, with the side for grown-ups
    "https://creativecommons.org/licenses/by/4.0/",
    f"{REPO_URL}",
    f"{REPO_URL}/blob/main/LICENSE",
    f"{REPO_URL}/blob/main/CONTRIBUTORS.md",
    f"https://{COUNTER_HOST}/count?p=/",
}


class Page(HTMLParser):
    def __init__(self, path):
        super().__init__()
        self.tags = []
        self.feed(path.read_text(encoding="utf-8"))

    def handle_starttag(self, tag, attrs):
        self.tags.append((tag, dict(attrs)))

    def all(self, tag):
        return [a for t, a in self.tags if t == tag]


def csp(page):
    meta = next(a for a in page.all("meta") if a.get("http-equiv") == "Content-Security-Policy")
    return {p.split()[0]: p.split()[1:] for p in meta["content"].split(";") if p.strip()}


class HomeTests(unittest.TestCase):
    def setUp(self):
        self.page = Page(HOME / "index.html")

    def test_the_readme_counts_the_games(self):
        # It said 18 for a while after two more had come.
        root = Path(__file__).resolve().parent.parent
        cards = (root / "games/site/index.html").read_text(encoding="utf-8").count('class="corner-name"')
        self.assertIn(f"{cards} little games", (root / "README.md").read_text(encoding="utf-8"))

    def test_domain(self):
        self.assertEqual((HOME / "CNAME").read_text().strip(), DOMAIN)

    def test_links_to_every_part(self):
        corners = [a["href"] for a in self.page.all("a") if "corner" in a.get("class", "").split()]
        self.assertEqual(corners, ["study/", "games/", "stories/", "fun/", "art/", "music/"], "the same order as the sections bar")
        # 📅 Proverb of the day (user, 2026-12-07): a small card to today's proverb on the Stories bookshelf.
        today = [a["href"] for a in self.page.all("a") if a["href"] == "stories/#potd"]
        self.assertEqual(today, ["stories/#potd"])
        for part in ("study", "music", "games", "stories", "fun", "art"):
            self.assertTrue((ROOT / part / "site" / "index.html").is_file(), part)

    def test_two_of_us_says_how_two_can_play(self):
        # Snakes & Ladders opens on a child and the robot, so the link names the button for two.
        page = (ROOT / "home" / "index.html").read_text(encoding="utf-8")
        words = re.search(r'href="games/ladders/">.*?</a>', page, re.S).group(0)
        self.assertIn("🐘🦚", words)

    def test_every_moment_leads_to_a_real_page(self):
        moments = [a["href"] for a in self.page.all("a") if a.get("class") == "moment"]
        self.assertEqual(len(moments) % 4, 0, "two or four in a row, with no gap at the end")
        self.assertEqual(len(moments), len(set(moments)), "each moment leads somewhere of its own")
        for href in moments:
            address, _, place = href.partition("#")
            part, _, rest = address.partition("/")
            page = ROOT / part / "site" / rest / "index.html"
            self.assertTrue(page.is_file(), href)
            if place:
                self.assertIn(f'id="{place}"', page.read_text(encoding="utf-8"), f"{href}: that place is on the page")

    def test_whats_new_leads_to_real_pages_and_the_newest_is_first(self):
        fresh = [a["href"] for a in self.page.all("a") if a.get("class") == "moment fresh"]
        self.assertGreaterEqual(len(fresh), 4)
        self.assertEqual(len(fresh) % 2, 0, "two in a row on a phone, with no gap at the end")
        self.assertEqual(len(fresh), len(set(fresh)), "each leads somewhere of its own")
        for href in fresh:
            address, _, place = href.partition("#")
            part, _, rest = address.partition("/")
            page = ROOT / part / "site" / rest / "index.html"
            self.assertTrue(page.is_file(), href)
            if place and address == "art/colour/":  # this page opens the picture of that name
                self.assertIn(f"\n    {place}: {{ label:", (ROOT / "art/site/js/scenes.js").read_text(encoding="utf-8"), href)
            elif place:
                self.assertIn(f'id="{place}"', page.read_text(encoding="utf-8"), href)
            if part == "stories" and rest.count("/") == 2:  # a new story is only news with its picture
                self.assertTrue((ROOT / "stories/site/pictures" / f"{rest.rstrip('/')}.webp").is_file(), f"{href}: no picture yet")
        days = [a["datetime"] for a in self.page.all("time")]
        self.assertEqual(days, sorted(days, reverse=True))
        self.assertIn("#new", [a["href"] for a in self.page.all("a")], "a link near the top")

    def test_whats_new_refuses_what_would_look_wrong(self):
        sys.path.insert(0, str(ROOT / "engine"))
        import build
        page = f"<p>{build.NEW_START}{build.NEW_END}</p>"
        row = {"date": "2026-12-29", "emoji": "🎲", "title": "A game", "words": "for two", "link": "games/ladders/"}
        self.assertEqual(build.whats_new(page, [row] * 4, "t").count("<li>"), 4)
        self.assertNotIn("<details>", build.whats_new(page, [row] * 4, "t"))
        self.assertIn("<details>", build.whats_new(page, [row] * 6, "t"))
        self.assertIn("&lt;b&gt;", build.whats_new(page, [{**row, "words": "<b>"}] * 4, "t"))
        for wrong in ({"date": "29 Dec"}, {"link": "https://example.com/"}, {"link": "//example.com/"}, {"title": "t" * 25}, {"words": "w" * 41}):
            with self.assertRaises(build.ContentError, msg=wrong):
                build.whats_new(page, [{**row, **wrong}] * 4, "t")
        for rows in ([row] * 3, [row] * 13, [row] * 3 + [{**row, "date": "2026-12-30"}]):
            with self.assertRaises(build.ContentError):
                build.whats_new(page, rows, "t")

    def test_the_line_under_each_section_name_is_short(self):
        # "games for curious kids" took two rows beside the coffee button, so the Games header was taller than the others.
        for part in ("art", "fun", "games", "music", "stories", "study"):
            line = re.search(r"Amuse <small>([^<]*)</small>", (ROOT / part / "site" / "index.html").read_text(encoding="utf-8")).group(1)
            self.assertLessEqual(len(line), 17, f"{part}: {line}")

    def test_only_the_visit_total_script_nothing_to_type_strict_csp(self):
        tags = {t for t, _ in self.page.tags}
        for banned in ("input", "textarea", "select", "form", "iframe", "object", "embed"):
            self.assertNotIn(banned, tags)
        self.assertEqual([a for t, a in self.page.tags if t == "script"], [{"src": "js/visits.js", "defer": None}, {"src": "js/updated.js", "defer": None}, {"src": "js/newyear.js", "defer": None}, {"src": "js/quickgame.js", "defer": None}])
        d = csp(self.page)
        self.assertEqual(d["default-src"], ["'none'"])
        self.assertEqual(d["script-src"], ["'self'"])
        self.assertEqual(d["connect-src"], [f"https://{COUNTER_HOST}/counter/TOTAL.json"], "only the public visit total")
        self.assertIn('<p class="visits" hidden>', (HOME / "index.html").read_text(encoding="utf-8"))
        self.assertEqual(sorted(d["img-src"]), sorted(["'self'", "data:", f"https://{COUNTER_HOST}"]))
        self.assertNotRegex((HOME / "index.html").read_text(encoding="utf-8"), r"\sstyle=|\son[a-z]+=")

    def test_the_new_year_card_is_hidden_until_its_day_and_keeps_nothing(self):
        self.assertRegex((HOME / "index.html").read_text(encoding="utf-8"), r'<section class="ball-drop"[^>]* hidden>')
        for script in ("newyear.js", "quickgame.js"):
            self.assertNotRegex((HOME / "js" / script).read_text(encoding="utf-8"), r"localStorage|sessionStorage|cookie|fetch\(|XMLHttpRequest|geolocation|innerHTML")

    def test_every_visits_js_is_the_shared_one(self):
        shared = (ROOT / "shared" / "js" / "visits.js").read_text(encoding="utf-8")
        for copy in (HOME / "js" / "visits.js", ROOT / "study" / "site" / "js" / "visits.js", ROOT / "music" / "site" / "js" / "visits.js",
                     ROOT / "games" / "site" / "js" / "shared" / "visits.js", ROOT / "stories" / "site" / "js" / "shared" / "visits.js",
                     ROOT / "art" / "site" / "js" / "shared" / "visits.js", ROOT / "fun" / "site" / "js" / "shared" / "visits.js"):
            self.assertEqual(copy.read_text(encoding="utf-8"), shared, copy)

    def test_one_fixed_counter_pixel_and_only_known_links(self):
        remote = [a for a in self.page.all("img") if a.get("src", "").startswith("http")]
        self.assertEqual(len(remote), 1)
        url = urlsplit(remote[0]["src"])
        self.assertEqual((url.netloc, url.path, parse_qsl(url.query)), (COUNTER_HOST, "/count", [("p", "/")]))
        self.assertEqual(remote[0].get("referrerpolicy"), "no-referrer")
        found = set()
        for t, a in self.page.tags:
            for attr in ("href", "src"):
                v = a.get(attr, "")
                if re.match(r"^(https?:)?//", v):
                    found.add(v)
                    if t == "a":
                        self.assertEqual((a.get("target"), a.get("rel")), ("_blank", "noopener noreferrer"), v)
        self.assertEqual(found, ALLOWED_EXTERNAL)

    def test_footer_credits_and_licenses(self):
        html = (HOME / "index.html").read_text(encoding="utf-8")
        self.assertIn('© 2026 <a href="https://www.ganapathy.xyz" target="_blank" rel="noopener noreferrer">Ganapathy Subramanian Ramachandran</a>', html, "the name links to www.ganapathy.xyz")
        self.assertIn("CC BY 4.0", html)
        self.assertIn("Suggest a change on GitHub", html)

    def test_not_found_page_links_home(self):
        nf = Page(HOME / "404.html")
        self.assertEqual([a["href"] for a in nf.all("a")], ["/", "/study/", "/games/", "/music/", "/stories/", "/fun/", "/art/"])
        self.assertEqual([t for t, _ in nf.tags if t == "script"], [])


class LetterFontTests(unittest.TestCase):
    """User, 2026-12-27: "Tamil is not rendering in Tesla". Screens without these letters get them from our own site."""

    def test_every_page_with_such_letters_can_use_our_fonts(self):
        for part in ("", *letter_fonts.PARTS):
            folder = ROOT / part / "site" if part else HOME
            css = (folder / "styles.css").read_text(encoding="utf-8")
            text = "".join(f.read_text(encoding="utf-8") for f in folder.rglob("*") if f.suffix in (".html", ".js"))
            needs = any(letter_fonts.in_range(ch, name) for ch in set(text) for name in letter_fonts.RANGES)
            if part in letter_fonts.PLAIN:
                self.assertFalse(needs, f"{part} shows Tamil, Devanagari or Chinese now: give it the fonts and take it out of PLAIN")
                self.assertNotIn("@font-face", css, part)
                continue
            self.assertIn(letter_fonts.css_block("../" if part else ""), css, f"{part or 'home'}/styles.css")
            self.assertRegex(css, r'font-family: [^;]*"Amuse Letters", system-ui', part)
            for page in folder.rglob("*.html"):
                self.assertEqual(csp(Page(page)).get("font-src"), ["'self'"], page)

    def test_fonts_are_small_licensed_and_ours(self):
        for name in letter_fonts.RANGES:
            data = (letter_fonts.FONTS / f"{name}.woff2").read_bytes()
            self.assertEqual(data[:4], b"wOF2", name)
            self.assertLess(len(data), 200_000, name)
            self.assertIn("SIL Open Font License", (letter_fonts.FONTS / f"OFL-{name}.txt").read_text(encoding="utf-8"))
        self.assertEqual(letter_fonts.missing(), "", "new Chinese characters: python3 tools/letter_fonts.py --fetch")


class AssembleTests(unittest.TestCase):
    def test_the_home_page_says_when_it_was_published(self):
        india = timezone(timedelta(hours=5, minutes=30))
        with tempfile.TemporaryDirectory() as tmp:
            out = Path(tmp) / "_site"
            assemble_site.assemble(out, datetime(2026, 12, 31, 0, 5, tzinfo=india))
            page = (out / "index.html").read_text(encoding="utf-8")
            self.assertIn('Last updated <time datetime="2026-12-30T18:35Z">30 December 2026, 6:35 pm UTC</time>', page)
            assemble_site.assemble(out)  # by itself: now
            shown = re.search(r'Last updated <time datetime="([^"]+)Z"', (out / "index.html").read_text(encoding="utf-8")).group(1)
            self.assertLess(abs(datetime.now(timezone.utc) - datetime.fromisoformat(shown + "+00:00")), timedelta(minutes=2))
        self.assertNotIn("Last updated", re.sub(r"<!--.*?-->", "", (HOME / "index.html").read_text(encoding="utf-8")), "the source has no time to go stale")
        with self.assertRaises(SystemExit):
            assemble_site.stamp("<main></main>", datetime.now(timezone.utc))

    def test_each_part_at_its_path_with_one_cname(self):
        with tempfile.TemporaryDirectory() as tmp:
            out = Path(tmp) / "_site"
            files = assemble_site.assemble(out)
            for needed in ("index.html", "404.html", "CNAME", "styles.css",
                           "study/index.html", "study/ai/index.html", "study/coding/index.html", "study/maths/index.html", "study/science/index.html", "study/tamil/index.html", "study/hindi/index.html", "study/sanskrit/index.html", "study/spanish/index.html", "study/french/index.html", "study/styles.css",
                           "music/index.html", "music/styles.css", "games/index.html", "games/maze/index.html", "games/js/shared/coding-logic.js",
                           "stories/index.html", "stories/panchatantra/monkey-and-crocodile/index.html", "stories/js/reader.js",
                           "fun/index.html", "fun/jokes/index.html", "fun/trivia/index.html",
                           "art/index.html", "art/draw/index.html", "art/colour/index.html", "art/js/save.js"):
                self.assertIn(needed, files)
            self.assertEqual([f for f in files if f.endswith("CNAME")], ["CNAME"])
            self.assertEqual((out / "CNAME").read_text().strip(), DOMAIN)
            self.assertFalse(any(".DS_Store" in f or "__pycache__" in f for f in files))
            # Study and Music keep only relative links between their own pages, so they work under a path.
            for part in ("study", "music", "games", "stories", "fun", "art"):
                for html in (out / part).rglob("*.html"):
                    for m in re.finditer(r'(?:href|src)="(/[^"]*)"', html.read_text(encoding="utf-8")):
                        self.fail(f"{html.relative_to(out)} uses a root-absolute link {m.group(1)}")

    def test_every_section_and_lesson_links_to_every_other_section(self):
        with tempfile.TemporaryDirectory() as tmp:
            out = (Path(tmp) / "_site").resolve()
            assemble_site.assemble(out)
            sections = [out] + [out / p for p in ("study", "games", "stories", "fun", "art", "music")]
            pages = [p / "index.html" for p in sections[1:]] + sorted((out / "study").glob("*/index.html")) + [out / "stories/ta/index.html"]
            self.assertGreaterEqual(len(pages), 13)
            for page in pages:
                with self.subTest(page=str(page.relative_to(out))):
                    nav = re.search(r'<nav class="wrap sections".*?</nav>', page.read_text(encoding="utf-8"), re.S).group(0)
                    links = [(page.parent / h).resolve() for h in re.findall(r'href="([^"]+)"', nav)]
                    self.assertEqual(links, sections)
                    here = re.findall(r'href="([^"]+)" aria-current="true"', nav)
                    self.assertEqual([(page.parent / h).resolve() for h in here], [out / page.relative_to(out).parts[0]])

    def test_big_screens_get_bigger_letters_everywhere(self):
        # The same few lines in every part (Music has its own wide layout), so no page feels different in the car.
        parts = ("home", "study/site", "games/site", "stories/site", "fun/site", "art/site")
        blocks = {re.search(r"/\* A big screen.*?/\* end of the big screen \*/", (ROOT / p / "styles.css").read_text(encoding="utf-8"), re.S).group(0) for p in parts}
        self.assertEqual(len(blocks), 1, "the big screen styles differ between parts")
        self.assertRegex(blocks.pop(), r"@media screen and \(min-width: 62rem\).*html \{ font-size: 1\d\d(\.\d+)?%; \}")

    def test_grown_ups_find_their_own_side(self):
        links = re.findall(r'<a [^>]*href="https://amuse\.chat/"[^>]*>', (HOME / "index.html").read_text(encoding="utf-8"))
        self.assertEqual(len(links), 2, "one near the top, one in the footer")

    def test_the_words_for_grown_ups_are_there_and_true(self):
        def words(page):
            return re.sub(r"\s+", " ", re.sub(r"<[^>]+>", "", (ROOT / page).read_text(encoding="utf-8")))
        for part in ("home", "study/site", "games/site", "stories/site", "fun/site", "art/site", "music/site"):
            with self.subTest(part=part):
                self.assertRegex(words(f"{part}/index.html"), r"For grown-ups: free, no ads.{0,260}?visits")
        for page in ("home/index.html", "study/site/index.html"):  # lessons count more than visits (engine/js/counter.js), so these two say so
            with self.subTest(page=page):
                self.assertRegex(words(page), r"counts: visits, and how often a chapter is opened or finished, a puzzle solved or a secret found")
        self.assertIn("unless you tap Save", words("music/site/index.html"))
        self.assertNotRegex((ROOT / "study/site/index.html").read_text(encoding="utf-8"), "More subjects on the way")

    def test_narrow_phones_get_the_same_small_header_everywhere(self):
        rx = re.compile(r"/\* A narrow phone, .*?/\* end of the narrow phone \*/", re.S)
        blocks = {css: rx.findall(css.read_text(encoding="utf-8")) for css in [HOME / "styles.css", *ROOT.glob("*/site/styles.css")]}
        self.assertEqual(len(blocks), 7)
        self.assertEqual(len({tuple(b) for b in blocks.values()}), 1, "the same block in every part")
        self.assertTrue(all(len(b) == 1 for b in blocks.values()))

    def test_the_sections_bar_looks_the_same_everywhere(self):
        blocks = {re.search(r"/\* The sections bar.*?/\* end of the sections bar \*/", (ROOT / p / "site/styles.css").read_text(encoding="utf-8"), re.S).group(0)
                  for p in ("study", "games", "stories", "fun", "art", "music")}
        self.assertEqual(len(blocks), 1)

    def test_refuses_to_replace_an_unexpected_folder(self):
        with tempfile.TemporaryDirectory() as tmp:
            with self.assertRaises(SystemExit):
                assemble_site.assemble(Path(tmp))


if __name__ == "__main__":
    unittest.main()
