"""Static checks for kids.amuse.chat/games. Stdlib only: python3 -m unittest discover tests

Every Games page keeps the same promises as the rest of Amuse: nothing to type, nothing stored or
sent, first-party scripts only, and one fixed visit-counter pixel per page.
"""

import re
import unittest
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import parse_qsl, urlsplit

ROOT = Path(__file__).resolve().parent.parent  # games/
SITE = ROOT / "site"
REPO = ROOT.parent
COUNTER_HOST = "amusechat.goatcounter.com"
AUTHOR = "Ganapathy Subramanian Ramachandran"
CC_BY = "https://creativecommons.org/licenses/by/4.0/"
REPO_URL = "https://github.com/ganapathys-ramachandran/kids.amuse.chat"
TOTAL_URL = f"https://{COUNTER_HOST}/counter/TOTAL.json"
PAGES = {
    "index.html": "/games",
    "maze/index.html": "/games/maze",
    "memory/index.html": "/games/memory",
    "spot/index.html": "/games/spot",
    "rhythm/index.html": "/games/rhythm",
    "abc/index.html": "/games/abc",
    "tamil/index.html": "/games/tamil",
    "trace/index.html": "/games/trace",
    "words/index.html": "/games/words",
    "sudoku/index.html": "/games/sudoku",
    "snake/index.html": "/games/snake",
    "rangoli/index.html": "/games/rangoli",
    "trail/index.html": "/games/trail",
    "quilt/index.html": "/games/quilt",
    "bike/index.html": "/games/bike",
    "tumble/index.html": "/games/tumble",
    "slice/index.html": "/games/slice",
    "ladders/index.html": "/games/ladders",
    "chess/index.html": "/games/chess",
    "learnchess/index.html": "/games/learnchess",
    "pallanguzhi/index.html": "/games/pallanguzhi",
    "three/index.html": "/games/three",
    "clocks/index.html": "/games/clocks",
    "boxes/index.html": "/games/boxes",
    "tower/index.html": "/games/tower",
    "jigsaw/index.html": "/games/jigsaw",
    "twins/index.html": "/games/twins",
}
ALLOWED_EXTERNAL = {
    "https://www.ganapathy.xyz", "https://ko-fi.com/ganapathy", CC_BY, REPO_URL, f"{REPO_URL}/blob/main/LICENSE", f"{REPO_URL}/blob/main/CONTRIBUTORS.md",
} | {f"https://{COUNTER_HOST}/count?p={p}" for p in PAGES.values()}


class Page(HTMLParser):
    def __init__(self, rel):
        super().__init__()
        self.rel = rel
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


class GamesSiteTests(unittest.TestCase):
    def setUp(self):
        self.pages = {rel: Page(rel) for rel in PAGES}

    def test_reduce_motion_never_takes_away_time(self):
        for js in (SITE / "js").rglob("*.js"):
            self.assertNotRegex(js.read_text(encoding="utf-8"), r"reduceMotion \? 0", f"{js.name}: a child still needs time to look and listen")

    def test_every_page_is_known(self):
        found = sorted(p.relative_to(SITE).as_posix() for p in SITE.rglob("*.html"))
        self.assertEqual(found, sorted(PAGES))

    def test_index_lists_every_game_once_by_category(self):
        links = [a["href"] for a in self.pages["index.html"].all("a") if "corner" in a.get("class", "")]
        games = sorted(rel.split("/")[0] + "/" for rel in PAGES if rel != "index.html")
        self.assertEqual(sorted(links), games, "every game is on the index exactly once")
        html = self.pages["index.html"].html
        self.assertEqual(re.findall(r'<h2 id="cat-[a-z]+">([^<]+)</h2>', html),
                         ["🧩 Puzzles", "🔤 Words and letters", "🏁 Arcade", "🎨 Make and explore"])
        jumps = [a["href"] for a in self.pages["index.html"].all("a") if a.get("href", "").startswith("#cat-")]
        self.assertEqual(jumps, ["#" + i for i in re.findall(r'<h2 id="(cat-[a-z]+)">', html)], "a jump link to every kind of game, in order")
        self.assertNotRegex(html, r"(?i)\bages?\s*\d", "no ages: levels are Beginner, Intermediate and Advanced")
        for game in set(links):
            self.assertIn("../", [a.get("href") for a in self.pages[f"{game}index.html"].all("a")], f"{game} links back")

    def test_only_the_words_are_read_out_not_the_whole_board(self):
        # A live region round the whole game made a screen reader say everything twice. Each game has its own line for that.
        for rel, page in self.pages.items():
            self.assertNotRegex(page.html, r"<(section|main|div)[^>]*aria-live", rel)

    def test_strict_csp_and_no_inline_code(self):
        for rel, page in self.pages.items():
            d = csp(page)
            self.assertEqual(d["default-src"], ["'none'"], rel)
            self.assertEqual(d["style-src"], ["'self'"], rel)
            self.assertEqual(d.get("connect-src"), [TOTAL_URL], f"{rel}: only the public visit total")
            self.assertEqual(sorted(d["img-src"]), sorted(["'self'", "data:", f"https://{COUNTER_HOST}"]), rel)
            if page.all("script"):
                self.assertEqual(d.get("script-src"), ["'self'"], rel)
            else:
                self.assertNotIn("script-src", d, rel)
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

    def test_chess_and_its_lessons_know_each_other(self):
        self.assertIn('href="../learnchess/"', (SITE / "chess" / "index.html").read_text(encoding="utf-8"))
        self.assertIn('href="../chess/"', (SITE / "learnchess" / "index.html").read_text(encoding="utf-8"))

    def test_one_fixed_counter_pixel_per_page(self):
        for rel, page in self.pages.items():
            remote = [a for a in page.all("img") if a.get("src", "").startswith("http")]
            self.assertEqual(len(remote), 1, rel)
            url = urlsplit(remote[0]["src"])
            self.assertEqual((url.netloc, url.path, parse_qsl(url.query)), (COUNTER_HOST, "/count", [("p", PAGES[rel])]), rel)
            self.assertEqual(remote[0].get("referrerpolicy"), "no-referrer", rel)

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
                        self.assertFalse(v.startswith("/"), f"{rel}: {v} must be relative, so /games/ works under any path")
        self.assertTrue(found <= ALLOWED_EXTERNAL, found - ALLOWED_EXTERNAL)

    def test_no_storage_network_or_tracking_in_js(self):
        banned = ["localStorage", "sessionStorage", "indexedDB", "caches", "cookie", "fetch", "XMLHttpRequest", "WebSocket",
                  "EventSource", "sendBeacon", "Image", "postMessage", "serviceWorker", "location", "history", "referrer",
                  "eval", "Function", "innerHTML", "outerHTML", "insertAdjacentHTML", "write", "import", "Worker",
                  "getUserMedia", "mediaDevices", "MediaRecorder", "requestMIDIAccess", "open"]
        files = sorted((SITE / "js").rglob("*.js"))
        self.assertGreaterEqual(len(files), 8)
        for f in files:
            code = js_code_only(f.read_text(encoding="utf-8"))
            if f.name == "trace.js":
                # Its one read of the address: /games/trace/#ta opens on Tamil. Compared with our own names, never kept or sent.
                self.assertEqual(code.count("root.location"), 1)
                code = code.replace("=== root.location.hash)", "")
            for b in banned:
                if b == "fetch" and f.relative_to(SITE).as_posix() == "js/shared/visits.js":
                    continue  # the one read of the public visit total: checked in test_visit_total_on_every_page
                self.assertIsNone(re.search(rf"\b{b}\b", code), f"{b} used in {f.name}")
            self.assertNotRegex(code, r"\.(src|href|action)\s*=", f.name)

    def test_author_license_and_copyright(self):
        for rel, page in self.pages.items():
            metas = {m.get("name"): m.get("content") for m in page.all("meta")}
            self.assertEqual(metas.get("author"), AUTHOR, rel)
            self.assertIn(CC_BY, [a.get("href") for a in page.all("link") if a.get("rel") == "license"], rel)
        self.assertIn('© 2026 <a href="https://www.ganapathy.xyz" target="_blank" rel="noopener noreferrer">Ganapathy Subramanian Ramachandran</a>', self.pages["index.html"].html, "the name links to www.ganapathy.xyz")

    def test_visit_total_on_every_page(self):
        code = js_code_only((SITE / "js" / "shared" / "visits.js").read_text(encoding="utf-8"))
        self.assertEqual(len(re.findall(r"\bfetch\b", code)), 2, "fetch only in the one guarded call")
        raw = (SITE / "js" / "shared" / "visits.js").read_text(encoding="utf-8")
        self.assertIn(f'const TOTAL_URL = "{TOTAL_URL}";', raw)
        self.assertIn('credentials: "omit"', raw)
        self.assertIn('referrerPolicy: "no-referrer"', raw)
        for rel, page in self.pages.items():
            self.assertEqual(page.html.count('<p class="visits" hidden>'), 1, f"{rel}: hidden until the total arrives")
            self.assertIn("js/shared/visits.js", [s.get("src", "").replace("../", "") for s in page.all("script")], rel)

    def test_every_game_you_can_win_celebrates(self):
        js = SITE / "js"
        self.assertIn("function celebrate(", (js / "games-ui.js").read_text(encoding="utf-8"))
        for rel in PAGES:
            if rel in ("index.html", "rangoli/index.html"):  # the index, and the rangoli maker (nothing to win)
                continue
            own = [s["src"].split("/")[-1] for s in self.pages[rel].all("script")]
            game = [f for f in own if f not in ("games-logic.js", "games-ui.js", "keep-place.js", "visits.js")
                    and not f.endswith("-logic.js") and not f.startswith("data-")]
            self.assertTrue(any("GamesUI.celebrate(" in (js / f).read_text(encoding="utf-8") for f in game if (js / f).exists()),
                            f"{rel}: celebrate a win")

    def test_a_letter_or_piece_never_stretches_its_square(self):
        """A square grows with what's in it unless min-height is 0; then its whole row is taller than the others."""
        css = (SITE / "styles.css").read_text(encoding="utf-8")
        for square in (".letter", ".sc", ".cb"):
            rule = re.search(r"(?m)^" + re.escape(square) + r" \{([^}]*aspect-ratio: 1;[^}]*)\}", css)
            self.assertIsNotNone(rule, square)
            self.assertIn("min-height: 0;", rule[1], square)

    def test_hidden_really_hides(self):
        self.assertIn("[hidden] { display: none !important; }", (SITE / "styles.css").read_text(encoding="utf-8"))

    def test_shared_code_matches_shared(self):
        for name in ("coding-logic.js", "coding-games.js", "keep-place.js", "surprise.js", "visits.js"):
            self.assertEqual((SITE / "js" / "shared" / name).read_text(encoding="utf-8"),
                             (REPO / "shared" / "js" / name).read_text(encoding="utf-8"), name)


if __name__ == "__main__":
    unittest.main()
