#!/usr/bin/env python3
"""Assemble the published site for kids.amuse.chat from its parts.

    python3 tools/assemble_site.py _site

    home/        ->  /            (the home page, its 404 page and the CNAME for the whole site)
    study/site/  ->  /study/
    music/site/  ->  /music/
    games/site/  ->  /games/

Each part keeps its own folder, tests and relative links, so it works the same under its path.
The home page also gets the time of publishing ("Last updated ..."), so nobody has to remember to change it.
Standard library only. The output folder is created fresh (it must not exist yet, or be named _site).
"""

from __future__ import annotations

import re
import shutil
import sys
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
PARTS = {"": ROOT / "home", "study": ROOT / "study" / "site", "music": ROOT / "music" / "site", "games": ROOT / "games" / "site", "stories": ROOT / "stories" / "site", "art": ROOT / "art" / "site", "fun": ROOT / "fun" / "site"}
SKIP = {".DS_Store"}


def stamp(page: str, now: datetime) -> str:
    """The home page with the time it was published, in UTC (home/js/updated.js shows it in the reader's own time)."""
    utc = now.astimezone(timezone.utc)
    shown = f"{utc.day} {utc:%B %Y}, {utc.hour % 12 or 12}:{utc:%M} {'am' if utc.hour < 12 else 'pm'} UTC"
    line = f'<p class="updated">Last updated <time datetime="{utc:%Y-%m-%dT%H:%MZ}">{shown}</time></p>'
    page, found = re.subn(r'<p class="updated"><!-- updated: .*?--></p>', line, page)
    if found != 1:
        raise SystemExit("home/index.html: there must be one place for the time of publishing")
    return page


def assemble(out: Path, now: datetime | None = None) -> list[str]:
    if out.exists():
        if out.name != "_site":
            raise SystemExit(f"refusing to replace {out}: pass a new folder, or one named _site")
        shutil.rmtree(out)
    for prefix, src in PARTS.items():
        if not src.is_dir():
            raise SystemExit(f"missing {src.relative_to(ROOT)}")
        if prefix and (src / "CNAME").exists():
            raise SystemExit(f"{src.relative_to(ROOT)}/CNAME: only home/ may set the domain")
        dest = out / prefix if prefix else out
        shutil.copytree(src, dest, dirs_exist_ok=True, ignore=shutil.ignore_patterns(*SKIP, "__pycache__"))
    home = out / "index.html"
    home.write_text(stamp(home.read_text(encoding="utf-8"), now or datetime.now(timezone.utc)), encoding="utf-8")
    return sorted(str(p.relative_to(out)) for p in out.rglob("*") if p.is_file())


if __name__ == "__main__":
    if len(sys.argv) != 2:
        raise SystemExit(__doc__)
    files = assemble(Path(sys.argv[1]).resolve())
    print(f"assembled {len(files)} files into {sys.argv[1]}")
