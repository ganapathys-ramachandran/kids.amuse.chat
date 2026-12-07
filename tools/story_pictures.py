#!/usr/bin/env python3
"""Make one cover picture per story with an image AI (OpenAI Images API), for the Stories bookshelf.

    python3 tools/story_pictures.py --dry-run              # show what would be made (no key, no network)
    python3 tools/story_pictures.py --only ramayana/bridge  # make one picture (to check the style)
    python3 tools/story_pictures.py --limit 5               # make up to 5 missing pictures
    python3 tools/story_pictures.py                         # make every missing picture

Pictures are saved to stories/site/pictures/<book>/<story>.webp and committed, so the site stays static:
nothing is generated in the browser and no child's data is involved. Existing pictures are kept unless
--force. One picture per story, shared by all its languages; the prompt is built from the English
version (title, summary, first page) plus a gentle picture-book style and the book's own guidance.

The API key is read from the macOS Keychain (service "openai-api"; add it once with
`security add-generic-password -a "$USER" -s openai-api -w`) or the OPENAI_API_KEY environment variable.
It is never printed, logged or written to disk. Standard library only.
"""

from __future__ import annotations

import argparse
import base64
import json
import os
import re
import subprocess
import sys
import urllib.error
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
CONTENT = ROOT / "stories" / "content" / "stories"
PICTURES = ROOT / "stories" / "site" / "pictures"
API_URL = "https://api.openai.com/v1/images/generations"
MODEL = "gpt-image-2.6-flare"
SIZE = "1536x1024"
MAX_BYTES = 400_000  # keep each picture small for phones

STYLE = (
    "A gentle children's picture-book illustration, soft watercolour and gouache, warm glowing colours, "
    "rounded friendly shapes, calm and joyful mood, set in India. Wide landscape scene. "
    "No text, letters, numbers or writing anywhere in the picture. Nothing scary: no injuries, no blood, "
    "no weapons pointed at anyone, no angry or frightening faces."
)
BOOK_GUIDE = {
    "panchatantra": "Talking animals of an Indian forest and village, drawn kindly with expressive faces.",
    "ramayana": (
        "A scene from the Ramayana, drawn respectfully and devotionally in a traditional Indian style: "
        "Lord Rama as a gentle blue-skinned prince with a bow, Sita graceful in a sari, Lakshmana beside Rama, "
        "Hanuman as a kind and mighty monkey devotee."
    ),
    "thiruvilaiyadal": (
        "A scene from the Thiruvilaiyadal, the sacred plays of Lord Shiva in Madurai, drawn respectfully and "
        "devotionally in a traditional South Indian style: Lord Shiva as Sundareswarar with matted hair, a "
        "crescent moon and the Ganga in his hair and a blue throat; Goddess Meenakshi in green, holding a parrot; "
        "Madurai with its temple towers (gopurams), the golden lotus tank and the Vaigai river where it fits."
    ),
}


def front_matter(text: str) -> tuple[dict, str]:
    end = text.find("\n---\n", 4)
    meta = {}
    for line in text[4:end].splitlines():
        if ":" in line:
            k, v = line.split(":", 1)
            meta[k.strip()] = v.strip()
    return meta, text[end + 5:]


def stories() -> list[dict]:
    """Every story with an English version: book, id, title, summary and first page (for the prompt)."""
    out = []
    for md in sorted(CONTENT.glob("*/*.md")):
        m = re.fullmatch(r"(\d{2})-([a-z][a-z0-9-]{1,40})\.md", md.name)
        if not m:
            continue  # book.md, translations
        meta, body = front_matter(md.read_text(encoding="utf-8"))
        first = re.split(r"(?m)^## .*$", body)[1].strip() if "## " in body else ""
        out.append({"book": md.parent.name, "id": m.group(2), "title": meta["title"], "summary": meta["summary"],
                    "first": " ".join(first.split())[:600]})
    return out


def prompt_for(s: dict) -> str:
    title = re.sub(r"^\d+\.\s*", "", s["title"])
    guide = BOOK_GUIDE.get(s["book"], "")
    return f"{STYLE} {guide} The story: \"{title}\". {s['summary']} The opening scene: {s['first']}"


def picture_path(s: dict) -> Path:
    return PICTURES / s["book"] / f"{s['id']}.webp"


def api_key() -> str:
    key = os.environ.get("OPENAI_API_KEY", "")
    if not key and sys.platform == "darwin":
        r = subprocess.run(["security", "find-generic-password", "-s", "openai-api", "-w"], capture_output=True, text=True)
        key = r.stdout.strip() if r.returncode == 0 else ""
    if not key:
        raise SystemExit('No OpenAI key. Add it to the Keychain: security add-generic-password -a "$USER" -s openai-api -w')
    return key


def generate(prompt: str, key: str) -> bytes:
    body = json.dumps({"model": MODEL, "prompt": prompt, "size": SIZE, "quality": "medium", "n": 1,
                       "output_format": "webp", "output_compression": 60}).encode()
    req = urllib.request.Request(API_URL, data=body, method="POST",
                                 headers={"Authorization": f"Bearer {key}", "Content-Type": "application/json"})
    try:
        with urllib.request.urlopen(req, timeout=300) as r:
            data = json.load(r)
    except urllib.error.HTTPError as e:
        detail = e.read().decode("utf-8", "replace")[:300]
        raise SystemExit(f"OpenAI said {e.code}: {detail}") from None  # the key is never in this message
    return base64.b64decode(data["data"][0]["b64_json"])


def main(argv: list[str]) -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--dry-run", action="store_true", help="list the pictures and prompts; no key, no network")
    ap.add_argument("--only", help="one story, as book/story (e.g. ramayana/bridge)")
    ap.add_argument("--limit", type=int, default=0, help="make at most this many pictures")
    ap.add_argument("--force", action="store_true", help="make pictures again even if they exist")
    args = ap.parse_args(argv)
    todo = [s for s in stories() if (not args.only or f"{s['book']}/{s['id']}" == args.only)]
    if args.only and not todo:
        raise SystemExit(f"no story {args.only}")
    todo = [s for s in todo if args.force or not picture_path(s).exists()]
    if args.limit:
        todo = todo[: args.limit]
    if args.dry_run:
        for s in todo:
            print(f"{picture_path(s).relative_to(ROOT)}\n  {prompt_for(s)}\n")
        print(f"{len(todo)} picture(s) would be made")
        return 0
    key = api_key() if todo else ""
    for k, s in enumerate(todo, 1):
        path = picture_path(s)
        print(f"[{k}/{len(todo)}] {s['book']}/{s['id']} ...", flush=True)
        img = generate(prompt_for(s), key)
        if not img.startswith(b"RIFF") or img[8:12] != b"WEBP":
            raise SystemExit("the reply was not a WebP picture")
        if len(img) > MAX_BYTES:
            print(f"  note: {len(img) // 1000} KB, over the {MAX_BYTES // 1000} KB goal", flush=True)
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_bytes(img)
        print(f"  saved {path.relative_to(ROOT)} ({len(img) // 1000} KB)", flush=True)
    print(f"done: {len(todo)} picture(s). Run python3 engine/build.py to put them on the pages.")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
