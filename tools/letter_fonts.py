#!/usr/bin/env python3
"""Our own Tamil, Devanagari and Chinese letters, for screens that have none (like a car's browser).

    python3 tools/letter_fonts.py            # is every letter we use in our fonts? (also run by the tests)
    python3 tools/letter_fonts.py --fetch    # get the Chinese font again, after adding new characters

Tamil and Devanagari fonts have the whole script. The Chinese one has only the characters the site uses, listed in
home/fonts/han.txt, because a whole Chinese font is several megabytes. All three are Noto Sans (SIL Open Font License,
texts beside them), served from our own site: visitors never contact a font company. Standard library only.
"""

from __future__ import annotations

import re
import sys
import urllib.parse
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
FONTS = ROOT / "home" / "fonts"
PARTS = ("study", "music", "games", "stories", "art", "fun")
FAMILY = "Amuse Letters"
PLAIN = ("music", "art")  # no such letters there, so no fonts; tests/test_home.py speaks up if that changes
RANGES = {"tamil": "U+0B80-0BFF", "devanagari": "U+0900-097F", "han": "U+3000-30FF, U+4E00-9FFF, U+FF00-FFEF"}
CSS_API = "https://fonts.googleapis.com/css2?family=Noto+Sans+SC:wght@400..800&text="
HEADERS = {"User-Agent": "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36"}


def css_block(prefix: str) -> str:
    """The @font-face rules every stylesheet carries; prefix is the way to the site's root from that stylesheet."""
    faces = "\n".join(
        f'@font-face {{ font-family: "{FAMILY}"; src: url("{prefix}fonts/{name}.woff2") format("woff2"); '
        f"font-weight: 400 800; font-display: swap; unicode-range: {spans}; }}" for name, spans in RANGES.items())
    return ("/* Letters of our own, for screens that have none; fetched only by pages that show them (tools/letter_fonts.py) */\n"
            f"{faces}\n/* end of the letters */")


def in_range(ch: str, name: str) -> bool:
    return any(int(a, 16) <= ord(ch) <= int(b, 16) for a, b in re.findall(r"U\+([0-9A-F]+)-([0-9A-F]+)", RANGES[name]))


def han_used() -> str:
    files = [*(ROOT / "home").glob("*.html"), *(f for p in PARTS for f in (ROOT / p / "site").rglob("*") if f.suffix in (".html", ".js"))]
    return "".join(sorted({ch for f in files for ch in f.read_text(encoding="utf-8") if in_range(ch, "han")}))


def missing() -> str:
    have = set((FONTS / "han.txt").read_text(encoding="utf-8"))
    return "".join(ch for ch in han_used() if ch not in have)


def fetch() -> None:
    chars = han_used()
    with urllib.request.urlopen(urllib.request.Request(CSS_API + urllib.parse.quote(chars), headers=HEADERS), timeout=30) as r:
        found = re.search(r"url\((https://fonts\.gstatic\.com/[^)]+)\) format\('woff2'\)", r.read().decode())
    if not found:
        raise SystemExit("no font in the answer; nothing changed")
    with urllib.request.urlopen(urllib.request.Request(found.group(1), headers=HEADERS), timeout=30) as r:
        data = r.read(400_000)
    if data[:4] != b"wOF2":
        raise SystemExit("that wasn't a font; nothing changed")
    (FONTS / "han.woff2").write_bytes(data)
    (FONTS / "han.txt").write_text(chars + "\n", encoding="utf-8")
    print(f"han.woff2: {len(chars)} characters, {len(data) // 1024} KB")


if __name__ == "__main__":
    if sys.argv[1:] == ["--fetch"]:
        fetch()
    elif sys.argv[1:]:
        raise SystemExit(__doc__)
    elif missing():
        raise SystemExit(f"not in our Chinese font yet: {missing()}\nRun: python3 tools/letter_fonts.py --fetch")
    else:
        print("every letter is in our fonts")
