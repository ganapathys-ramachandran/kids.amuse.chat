#!/usr/bin/env python3
"""Make one cover picture per story with an image AI, for the Stories bookshelf.

Two ways to make them:
  --local   on this Mac, free and private: the open Z-Image-Turbo model (Apache-2.0) through mflux
            (`uv tool install mflux`; the model downloads once, then everything runs offline)
  default   the OpenAI Images API (needs a key, see below)

    python3 tools/story_pictures.py --local --only ramayana/bridge   # one picture on this Mac
    python3 tools/story_pictures.py --local                          # every missing picture
    python3 tools/story_pictures.py --dry-run              # show what would be made (no key, no network)
    python3 tools/story_pictures.py --only ramayana/bridge  # make one picture (to check the style)
    python3 tools/story_pictures.py --limit 5               # make up to 5 missing pictures
    python3 tools/story_pictures.py                         # make every missing picture

Pictures are saved to stories/site/pictures/<book>/<story>.webp and committed, so the site stays static:
nothing is generated in the browser and no child's data is involved. Existing pictures are kept unless
--force. One picture per story, shared by all its languages; the prompt is built from the English
version (its summary only) plus a gentle picture-book style and the book's own guidance.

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
import shutil
import subprocess
import sys
import tempfile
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
MFLUX = Path.home() / ".local" / "bin" / "mflux-generate-z-image-turbo"
MFLUX_PY = Path.home() / ".local" / "share" / "uv" / "tools" / "mflux" / "bin" / "python"  # has Pillow
LOCAL_W, LOCAL_H = 1200, 800  # the final size: making them smaller saves about 40% of the time
SHRINK = """
import sys
from PIL import Image
im = Image.open(sys.argv[1]).convert("RGB")
im.thumbnail((1200, 800))
im.save(sys.argv[2], "WEBP", quality=72, method=6)
"""


def generate_local(prompt: str, seed: int) -> bytes:
    """Z-Image-Turbo on this Mac through mflux (9 steps, 8-bit), then a small WebP via mflux's own Pillow."""
    if not MFLUX.exists() or not MFLUX_PY.exists():
        raise SystemExit("mflux isn't installed: uv tool install mflux")
    with tempfile.TemporaryDirectory() as tmp:
        png = Path(tmp) / "picture.png"
        webp = Path(tmp) / "picture.webp"
        run = subprocess.run([str(MFLUX), "--steps", "9", "--quantize", "8", "--seed", str(seed),
                              "--width", str(LOCAL_W), "--height", str(LOCAL_H), "--prompt", prompt, "--output", str(png)],
                             capture_output=True, text=True)
        if run.returncode != 0 or not png.exists():
            raise SystemExit(f"mflux failed: {(run.stderr or run.stdout)[-400:]}")
        subprocess.run([str(MFLUX_PY), "-c", SHRINK, str(png), str(webp)], check=True)
        return webp.read_bytes()


HAS_TEXT_SRC = ROOT / "tools" / "has_text.swift"


def painted_text(image: bytes) -> str:
    """Words the image model painted on the picture ("" if none), found with Apple's on-device Vision OCR
    (tools/has_text.swift, compiled once into a temp folder). Without Swift (not a Mac) it can't check: ""."""
    if sys.platform != "darwin" or not shutil.which("swiftc"):
        return ""
    binary = Path(tempfile.gettempdir()) / "amuse_has_text"
    if not binary.exists() or binary.stat().st_mtime < HAS_TEXT_SRC.stat().st_mtime:
        subprocess.run(["swiftc", "-O", str(HAS_TEXT_SRC), "-o", str(binary)], check=True, capture_output=True)
    with tempfile.TemporaryDirectory() as tmp:
        pic = Path(tmp) / "picture.webp"
        pic.write_bytes(image)
        out = subprocess.run([str(binary), str(pic)], capture_output=True, text=True).stdout
    return out.split(" ", 2)[2].strip() if out.startswith("TEXT ") and len(out.split(" ", 2)) == 3 else ""


def generate_local_clean(prompt: str, seed: int, tries: int = 3) -> bytes | None:
    """Make a picture, and make it again with the next seed if words got painted on it. None if every try had words."""
    for k in range(tries):
        img = generate_local(prompt, seed + 1000 * k)
        words = painted_text(img)
        if not words:
            return img
        print(f"  words painted on it ({words[:60]}), trying another seed", flush=True)
    return None

STYLE = (
    "A gentle children's picture-book illustration, soft watercolour and gouache, warm glowing colours, "
    "rounded friendly shapes, calm and joyful mood, set in India. Wide landscape scene. "
    "No text, letters, numbers or writing anywhere in the picture. Nothing scary: no injuries, no blood, "
    "no weapons pointed at anyone, no angry or frightening faces."
)
NO_TEXT = "Remember: a picture only, with no words, captions, titles, speech bubbles or signs."
ONLY_NAMED = "Draw only the characters this scene names, doing what it says; no extra gods, heroes, animals or children."
BOOK_GUIDE = {
    "proverbs": (
        "Everyday life in a small Tamil village: a grandfather on the front porch (thinnai), his grandchildren Meena "
        "(a girl of about ten) and Arun (her little brother), their grandmother, fields, a temple and a pond, drawn warmly."
    ),
    "panchatantra": (
        "Only the animals this scene names, drawn kindly with expressive faces in an Indian setting. Each animal looks "
        "like its real self, never part child; no other animals, and no people unless the scene names one."
    ),
    "ramayana": "A scene from the Ramayana, drawn respectfully and devotionally in a traditional Indian style.",
    "mahabharata": "A scene from the Mahabharata, drawn respectfully in a traditional Indian style, long ago in palaces and forests.",
    "little-gods": "A scene from a beloved Hindu story for children, drawn respectfully and devotionally in a traditional Indian style.",
    "tenali-raman": (
        "A funny scene at the royal court of Vijayanagara, about 500 years ago, drawn with gentle humour. When they "
        "appear: Tenali Raman is a cheerful, clever poet with a tuft of hair and a big grin; King Krishnadevaraya wears a crown."
    ),
    "thiruvilaiyadal": (
        "A scene from the Thiruvilaiyadal, the sacred plays of Lord Shiva in Madurai, drawn respectfully and "
        "devotionally in a traditional South Indian style, with Madurai's temple towers (gopurams) where it fits."
    ),
}
# How a character looks, added only when the story's own words name them (so the model doesn't draw them all).
LOOKS = {
    "Rama": "Lord Rama is a gentle blue-skinned prince with a bow.",
    "Sita": "Sita is graceful in a sari.",
    "Lakshmana": "Lakshmana is Rama's loyal younger brother.",
    "Hanuman": "Hanuman is a kind and mighty monkey devotee.",
    "Krishna": "Krishna is blue-skinned with a peacock feather in his hair.",
    "Ganesha": "Ganesha has an elephant head, a round tummy and a little mouse.",
    "Murugan": "Murugan is a young god with a peacock and a spear.",
    "Vishnu": "Vishnu is four-armed, holding a conch and a discus.",
    "Narasimha": "Narasimha is half lion, half man, calm and protective.",
    "Shiva": "Lord Shiva has matted hair, a crescent moon in it and a blue throat.",
    "Sokkanathar": "Lord Shiva has matted hair, a crescent moon in it and a blue throat.",
    "Meenakshi": "Goddess Meenakshi wears green and holds a parrot.",
    "Parvati": "Goddess Parvati is graceful and kind.",
    "Drona": "Drona is an old teacher with a white beard.",
    "Draupadi": "Draupadi is graceful in a sari.",
    "Arjuna": "Arjuna is a young archer prince.",
    "Yudhishthira": "Yudhishthira is the calm, kind eldest prince.",
    "Bhima": "Bhima is a very strong, cheerful prince.",
}


# The scene to draw, for stories whose summary and first page would picture the wrong moment.
# Use it when the opening shows the very thing the moral warns against (a child must never be
# drawn doing the unsafe thing a story teaches them not to do). Plain words, no speech or quotes.
SCENE = {
    "proverbs/know-the-depth": (
        "A grandfather stands at the edge of a village pond on a hot summer day, pushing a long wooden stick "
        "straight down into the water to measure how deep it is; the stick goes in almost to his shoulder. "
        "His little grandson Arun stands safely on the dry bank beside him, watching the stick with wide, "
        "curious eyes, his friends waiting behind him. Nobody is in the water."
    ),
    # Says nothing about the furnace: naming it, even to forbid it, put the children right beside the flames twice.
    "proverbs/fly-at-the-forge": (
        "Little Arun sits beside his grandfather on the front porch, leaning against him and pointing up in wonder "
        "at one small, funny housefly buzzing in the air. Far away across the wide lane, small in the background, "
        "the friendly village blacksmith rests beside a plain anvil with his hammer laid down, his work finished "
        "for the day."
    ),
    "proverbs/truth-wins": (
        "A boy, Arun, stands in front of his grandfather on the front porch, holding a cricket ball in both hands and "
        "looking down, a little ashamed but brave. Behind them one window pane has a small crack. The grandfather "
        "listens kindly. Nothing is flying or falling, and nobody is hurt."
    ),
    # These openings had only speech, sound words or a spelled-out word, which got painted on as lettering.
    "proverbs/easy-to-say": (
        "A little boy, Arun, waters a row of young tomato plants in a small village garden with a watering can, "
        "while his grandmother watches from nearby with a warm smile. A few small red tomatoes hang on the plants."
    ),
    "proverbs/protect-before": (
        "Evening in a cosy village home lit by a small lamp. A little boy, Arun, in his night clothes, brushes his "
        "teeth at an outdoor water tap with a toothbrush, while his grandfather sits nearby on the porch, smiling."
    ),
    "proverbs/mustard-seed": (
        "Beside two big stones in a village lane, the smallest girl in the village, Selvi, reaches her tiny hand into "
        "a narrow crack between the stones to fetch a dropped key, while a tea-shop man and a few taller children "
        "watch in surprise."
    ),
    "proverbs/elephant-slips": (
        "On a village street on a festival day, a gentle temple elephant with festival decorations has just sat down "
        "on the road with a surprised, funny face, unhurt. A grandfather and his granddaughter Meena watch from "
        "nearby and smile kindly."
    ),
}

# Books whose summary opens with a saying ("Transliteration: meaning. Story..."). Image models paint that
# saying onto the picture as lettering (every skipped proverb on 2026-12-09 had it written on), so the prompt
# keeps only the story part after it.
SAYING_FIRST = {"proverbs"}


def story_part(book: str, summary: str) -> str:
    """The summary without its opening saying, for books in SAYING_FIRST; otherwise unchanged."""
    if book not in SAYING_FIRST or ":" not in summary:
        return summary
    after = summary.split(":", 1)[1]
    parts = re.split(r"(?<=[.!?])\s+", after.strip(), maxsplit=1)
    return parts[1] if len(parts) == 2 else ""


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
    # The summary and the first page, with every spoken line and quotation mark taken out: quoted words and
    # speech make image models paint lettering on the picture (the first Ramayana sample had a garbled caption).
    guide = BOOK_GUIDE.get(s["book"], "")
    override = SCENE.get(f"{s['book']}/{s['id']}")
    if override:
        looks = " ".join(dict.fromkeys(look for name, look in LOOKS.items() if re.search(rf"\b{name}", override)))
        return f"{STYLE} {guide} {looks} {ONLY_NAMED} The scene: {override} {NO_TEXT}"
    first = re.sub(r"[\"“][^\"”]*[\"”]", " ", s["first"])
    scene = re.sub(r"[\"“”‘’]", "", f"{story_part(s['book'], s['summary'])} The scene: {first}")
    scene = " ".join(scene.split())
    # Leftover speech tags ("he said,") still invite lettering, so drop every sentence that talks.
    talk = re.compile(r"\b(said|says|asked|cried|shouted|whispered|told|replied|laughed|beeped|sang|yawned|grumbled|sighed|groaned|giggled|called|muttered|exclaimed|answered|announced)\b", re.I)
    scene = " ".join(s for s in re.split(r"(?<=[.!?])\s+", scene) if not talk.search(s))
    looks = " ".join(dict.fromkeys(look for name, look in LOOKS.items() if re.search(rf"\b{name}", scene)))
    return f"{STYLE} {guide} {looks} {ONLY_NAMED} {scene} {NO_TEXT}"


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
    ap.add_argument("--book", help="only the stories in this book (e.g. proverbs)")
    ap.add_argument("--limit", type=int, default=0, help="make at most this many pictures")
    ap.add_argument("--force", action="store_true", help="make pictures again even if they exist")
    ap.add_argument("--local", action="store_true", help="make pictures on this Mac with Z-Image-Turbo (free, offline)")
    ap.add_argument("--seed", type=int, default=7, help="starting seed for --local (change it to get a different picture)")
    args = ap.parse_args(argv)
    todo = [s for s in stories() if (not args.only or f"{s['book']}/{s['id']}" == args.only)]
    if args.only and not todo:
        raise SystemExit(f"no story {args.only}")
    if args.book:
        todo = [s for s in todo if s["book"] == args.book]
        if not todo:
            raise SystemExit(f"no book {args.book}")
    todo = [s for s in todo if args.force or not picture_path(s).exists()]
    if args.limit:
        todo = todo[: args.limit]
    if args.dry_run:
        for s in todo:
            print(f"{picture_path(s).relative_to(ROOT)}\n  {prompt_for(s)}\n")
        print(f"{len(todo)} picture(s) would be made")
        return 0
    key = "" if args.local or not todo else api_key()
    for k, s in enumerate(todo, 1):
        path = picture_path(s)
        print(f"[{k}/{len(todo)}] {s['book']}/{s['id']} ...", flush=True)
        img = generate_local_clean(prompt_for(s), args.seed + k) if args.local else generate(prompt_for(s), key)
        if img is None:
            print("  skipped: every try had words on it (the page keeps its placeholder)", flush=True)
            continue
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
