"""A phone that no longer gets updates keeps its old browser. The site works from about the end of 2020 (Chrome 86, Safari 14): one newer
function stops a whole page, and one newer style is dropped, sometimes with everything beside it."""

import re
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SCRIPTS = [*ROOT.glob("*/site/js/**/*.js"), *ROOT.glob("engine/js/*.js"), *ROOT.glob("shared/js/*.js"), *ROOT.glob("home/js/*.js")]
SHEETS = [ROOT / "home" / "styles.css", *sorted(ROOT.glob("*/site/styles.css"))]
NEWER = re.compile(r"(?<!\.)\.at\(|Object\.(hasOwn|groupBy)\b|structuredClone|\.findLast(Index)?\(|\.to(Sorted|Reversed|Spliced)\(|\.(isWellFormed|toWellFormed)\(|\(\?<[=!]|Promise\.(any|withResolvers)|randomUUID|\.roundRect = |\?\?=|\|\|=|&&=")


def rules(css):
    """(selector, body) of every plain rule, also those inside @media."""
    css = re.sub(r"/\*.*?\*/", "", css, flags=re.S)
    return [(m[1].strip(), m[2]) for m in re.finditer(r"([^{};]+)\{([^{}]*)\}", css)]


def split_list(selector):
    parts, depth, now = [], 0, ""
    for ch in selector:
        depth += (ch == "(") - (ch == ")")
        if ch == "," and not depth:
            parts.append(now.strip())
            now = ""
        else:
            now += ch
    return [*parts, now.strip()]


class OlderBrowsersTest(unittest.TestCase):
    def test_no_newer_functions(self):
        self.assertGreater(len(SCRIPTS), 50)
        found = [f"{f.relative_to(ROOT)}: {m[0]}" for f in SCRIPTS if not f.name.startswith(("content-", "data-")) for m in NEWER.finditer(f.read_text(encoding="utf-8"))]
        self.assertEqual(found, [])

    def test_a_newer_height_has_an_older_one_before_it(self):
        for sheet in SHEETS:
            for selector, body in rules(sheet.read_text(encoding="utf-8")):
                said = [d.split(":", 1) for d in body.split(";") if ":" in d]
                for i, (name, value) in enumerate(said):
                    if re.search(r"\d[sd]vh", value):
                        older = [v.strip() for n, v in said[:i] if n.strip() == name.strip()]
                        self.assertIn(re.sub(r"(\d)[sd]vh", r"\1vh", value).strip(), older, f"{sheet.relative_to(ROOT)}: {selector}")

    def test_has_never_takes_its_neighbours_down(self):
        """A browser that doesn't know :has() drops the whole list it stands in."""
        for sheet in SHEETS:
            for selector, _ in rules(sheet.read_text(encoding="utf-8")):
                parts = split_list(selector)
                self.assertIn(sum(":has(" in p for p in parts), (0, len(parts)), f"{sheet.relative_to(ROOT)}: {selector}")

    def test_a_mixed_colour_has_a_plain_one(self):
        """`background: plain; background: color-mix(... var(--x))` does not work: with a var() inside, an old browser finds out too late and shows nothing."""
        for sheet in SHEETS:
            css = sheet.read_text(encoding="utf-8")
            plain = "".join(re.findall(r"@supports not \(color: color-mix\(in srgb, red, red\)\) \{(.*?)\n\}", css, re.S))
            for selector, body in rules(css):
                if "color-mix(in srgb, var" in body:
                    self.assertIn(f"  {selector} {{", plain, f"{sheet.relative_to(ROOT)}: {selector}")


if __name__ == "__main__":
    unittest.main()
