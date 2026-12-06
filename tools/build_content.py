#!/usr/bin/env python3
"""Build the lesson stories from Markdown into the data files the site loads.

    python3 tools/build_content.py           # rebuild site/js/content-<lesson>.js
    python3 tools/build_content.py --check   # fail if any data file is out of date (CI and tests)

Each folder in content/ is one lesson: a lesson.md (settings, characters, story pieces, secrets and
shared scenes) plus chapter-NN.md files (one chapter each). The format is described in
content/README.md. Standard library only.

The output is data only: one JSON object wrapped so the page can load it with a plain <script>
(no fetching). The chat engine (site/js/lesson.js) turns it into the conversation.
"""

from __future__ import annotations

import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
CONTENT = ROOT / "content"
OUT = ROOT / "site" / "js"

ID_RX = re.compile(r"^[A-Za-z][A-Za-z0-9]{0,40}$")
HEADING_RX = re.compile(r"^## ([A-Za-z][A-Za-z0-9]{0,40})(?: @(\{face\}|[a-z]+))?$")
REPLY_RX = re.compile(r"^→ \[(.+)\]\(#([A-Za-z][A-Za-z0-9]{0,40})\)(?: when ([A-Za-z][A-Za-z0-9]{0,30}))?$")
WIDGET_RX = re.compile(r"^\{\{widget ([A-Za-z][A-Za-z0-9]{0,30})\}\}$")
SPEAKER_RX = re.compile(r"^@([a-z]+): (.+)$")
PLACEHOLDER_RX = re.compile(r"\{([a-zA-Z][a-zA-Z0-9]{0,30})\}")
PATH_RX = re.compile(r"^/study/[a-z]{2,20}$")


class ContentError(Exception):
    pass


def rel(path: Path) -> str:
    """A short name for error messages (relative to the repo when possible)."""
    try:
        return str(path.relative_to(ROOT))
    except ValueError:
        return str(path)


def fail(where: str, msg: str):
    raise ContentError(f"{where}: {msg}")


def front_matter(text: str, where: str) -> tuple[dict, str]:
    """`---` key: value lines `---`, then the body. List values are separated by " | "."""
    if not text.startswith("---\n"):
        fail(where, "must start with a --- front matter block")
    end = text.find("\n---\n", 4)
    if end < 0:
        fail(where, "front matter is not closed with ---")
    meta = {}
    for line in text[4:end].splitlines():
        if not line.strip():
            continue
        if ":" not in line:
            fail(where, f"front matter line needs 'key: value': {line!r}")
        key, value = line.split(":", 1)
        meta[key.strip()] = value.strip()
    return meta, text[end + 5:]


def as_list(value: str) -> list[str]:
    return [v.strip() for v in value.split("|") if v.strip()] if value else []


def sections(body: str, level: str) -> list[tuple[str, str]]:
    """Split on headings of exactly this level ("# " or "## "): [(heading text, section body)]."""
    out, title, lines = [], None, []
    for line in body.splitlines():
        if line.startswith(level) and not line.startswith(level + "#"):
            if title is not None:
                out.append((title, "\n".join(lines)))
            title, lines = line[len(level):].strip(), []
        elif title is not None:
            lines.append(line)
    if title is not None:
        out.append((title, "\n".join(lines)))
    return out


def table(text: str, where: str) -> list[dict]:
    """A Markdown table: header row, --- row, then data rows. Cells can't contain |."""
    rows = [ln.strip() for ln in text.splitlines() if ln.strip().startswith("|")]
    if len(rows) < 2:
        fail(where, "expected a table")
    cells = lambda row: [c.strip() for c in row.strip("|").split("|")]
    head = cells(rows[0])
    if not all(re.fullmatch(r"-{3,}", c) for c in cells(rows[1])):
        fail(where, "second table row must be |---|---|")
    out = []
    for row in rows[2:]:
        values = cells(row)
        if len(values) != len(head):
            fail(where, f"row has {len(values)} cells, header has {len(head)}: {row}")
        out.append(dict(zip(head, values)))
    return out


def parse_scenes(body: str, where: str) -> dict:
    """`## id` or `## id @speaker`, then blocks separated by blank lines:
    a message line, `@speaker: text`, a `- ` list, `{{widget name}}`, `{{kofi}}`, and finally the
    replies: `→ [label](#target)` lines, optionally ending in `when <secret flag>`."""
    scenes = {}
    current = None
    blocks: list[list[str]] = []

    def finish():
        if current is None:
            return
        sid, who = current
        say, replies = [], []
        filled = [b for b in blocks if b]
        for i, block in enumerate(filled):
            w = f"{where} ## {sid}"
            if all(ln.startswith("→ ") for ln in block):
                if i != len(filled) - 1:
                    fail(w, "replies (→ lines) must come last")
                for ln in block:
                    m = REPLY_RX.match(ln)
                    if not m:
                        fail(w, f"bad reply line: {ln!r}  (use: → [label](#target) or ... when secretN)")
                    reply = {"label": m.group(1), "to": m.group(2)}
                    if m.group(3):
                        reply["when"] = m.group(3)
                    replies.append(reply)
            elif all(ln.startswith("- ") for ln in block):
                say.append({"list": [ln[2:] for ln in block]})
            elif len(block) != 1:
                fail(w, f"one message per line, with a blank line between messages: {block[0][:60]!r}…")
            else:
                ln = block[0]
                if ln == "{{kofi}}":
                    say.append({"kofi": True})
                elif WIDGET_RX.match(ln):
                    say.append({"widget": WIDGET_RX.match(ln).group(1)})
                elif SPEAKER_RX.match(ln):
                    m = SPEAKER_RX.match(ln)
                    say.append({"who": m.group(1), "text": m.group(2)})
                elif ln.startswith(("→", "- ", "{{", "#")):
                    fail(w, f"line looks like special syntax but isn't valid: {ln[:60]!r}")
                else:
                    say.append(ln)
        if not say:
            fail(f"{where} ## {sid}", "a scene needs at least one message")
        if not replies:
            fail(f"{where} ## {sid}", "a scene needs at least one reply (→ line)")
        node = {}
        if who is not None:
            node["who"] = who
        node["say"] = say
        node["replies"] = replies
        if sid in scenes:
            fail(where, f"scene {sid} is defined twice")
        scenes[sid] = node

    for raw in body.splitlines():
        line = raw.rstrip()
        if line.startswith("## "):
            finish()
            m = HEADING_RX.match(line)
            if not m:
                fail(where, f"bad scene heading: {line!r}  (use: ## sceneId or ## sceneId @speaker)")
            current, blocks = (m.group(1), m.group(2)), []
        elif current is None:
            continue  # notes for people editing the file, before the first scene
        elif not line.strip():
            if blocks and blocks[-1]:
                blocks.append([])
        else:
            if not blocks:
                blocks.append([])
            blocks[-1].append(line)
    finish()
    return scenes


def build_lesson(folder: Path) -> dict:
    lesson_md = folder / "lesson.md"
    where = rel(lesson_md)
    meta, body = front_matter(lesson_md.read_text(encoding="utf-8"), where)
    for key in ("lesson", "start", "narrator", "count", "widgets"):
        if key not in meta:
            fail(where, f"front matter needs `{key}:`")
    if meta["lesson"] != folder.name:
        fail(where, f"lesson: {meta['lesson']} doesn't match the folder name {folder.name}")
    if not PATH_RX.match(meta["count"]):
        fail(where, "count: must look like /study/<lesson>")

    parts = dict(sections(body, "# "))
    for needed in ("Characters", "Scenes"):
        if needed not in parts:
            fail(where, f"needs a `# {needed}` section")
    characters = {}
    for row in table(parts["Characters"], f"{where} # Characters"):
        if not re.fullmatch(r"[a-z]+", row.get("id", "")):
            fail(where, f"character id must be lowercase letters: {row}")
        characters[row["id"]] = {"name": row["name"], "role": row["role"]}

    story = None
    if "Story pieces" in parts or "Secrets" in parts:
        pick = {}
        for group, text in sections(parts.get("Story pieces", ""), "## "):
            if not ID_RX.match(group):
                fail(where, f"story piece group must be a simple name: {group!r}")
            rows = table(text, f"{where} ## {group}")
            if not rows:
                fail(where, f"story piece group {group} has no rows")
            pick[group] = rows
        chance = {}
        if "Secrets" in parts:
            for row in table(parts["Secrets"], f"{where} # Secrets"):
                try:
                    p = float(row["chance"])
                except (KeyError, ValueError):
                    fail(where, f"secret chance must be a number: {row}")
                if not 0 <= p <= 1:
                    fail(where, f"secret chance must be between 0 and 1: {row}")
                chance[row["flag"]] = p
        story = {"pick": pick, "chance": chance}

    scenes = parse_scenes(parts["Scenes"], where)
    chapters = []
    for path in sorted(folder.glob("chapter-*.md")):
        w = rel(path)
        cmeta, cbody = front_matter(path.read_text(encoding="utf-8"), w)
        for key in ("chapter", "title", "hub"):
            if key not in cmeta:
                fail(w, f"front matter needs `{key}:`")
        n = int(cmeta["chapter"])
        if path.name != f"chapter-{n:02d}.md":
            fail(w, f"chapter: {n} should be in chapter-{n:02d}.md")
        own = parse_scenes(cbody, w)
        for sid, node in own.items():
            if sid in scenes:
                fail(w, f"scene {sid} is already defined elsewhere")
            scenes[sid] = node
        chapters.append({
            "n": n,
            "title": cmeta["title"],
            "hub": cmeta["hub"],
            "ends": as_list(cmeta.get("ends", "")),
            "solved": as_list(cmeta.get("solved", "")),
            "secrets": as_list(cmeta.get("secrets", "")),
            "words": as_list(cmeta.get("words", "")),
            "scenes": list(own),
        })

    content = {
        "lesson": meta["lesson"],
        "start": meta["start"],
        "narrator": meta["narrator"],
        "countBase": meta["count"],
        "graduated": meta.get("graduated") or None,
        "widgets": as_list(meta["widgets"]),
        "characters": characters,
        "story": story,
        "chapters": chapters,
        "scenes": scenes,
    }
    validate(content, where)
    return content


def validate(c: dict, where: str):
    scenes, chars = c["scenes"], c["characters"]
    flags = set((c["story"] or {}).get("chance", {}))
    vars_ = {k for rows in ((c["story"] or {}).get("pick") or {}).values() for row in rows for k in row}
    for sid in [c["start"], c["graduated"]] + [ch[k] for ch in c["chapters"] for k in ("hub",)]:
        if sid and sid not in scenes:
            fail(where, f"{sid} is named in settings but there's no ## {sid} scene")
    for ch in c["chapters"]:
        for key in ("ends", "solved", "secrets"):
            for sid in ch[key]:
                if sid not in scenes:
                    fail(where, f"chapter {ch['n']} {key}: no scene called {sid}")
    if c["narrator"] not in chars:
        fail(where, f"narrator {c['narrator']} isn't a character")
    for sid, node in scenes.items():
        w = f"{where} ## {sid}"
        if "who" in node and node["who"] not in chars and not (node["who"] == "{face}" and "face" in vars_):
            fail(w, f"unknown speaker @{node['who']}")
        for item in node["say"]:
            if isinstance(item, dict) and "who" in item and item["who"] not in chars:
                fail(w, f"unknown speaker @{item['who']}")
            if isinstance(item, dict) and "widget" in item and item["widget"] not in c["widgets"]:
                fail(w, f"widget {item['widget']} isn't listed in widgets:")
            texts = [item] if isinstance(item, str) else [item.get("text", "")] + item.get("list", [])
            for t in texts:
                for k in PLACEHOLDER_RX.findall(t):
                    if k not in vars_:
                        fail(w, f"{{{k}}} isn't a story piece")
        for r in node["replies"]:
            if r["to"] not in scenes:
                fail(w, f"reply goes to {r['to']}, but there's no such scene")
            if "when" in r and r["when"] not in flags:
                fail(w, f"reply needs secret {r['when']}, which isn't in # Secrets")


def render(content: dict) -> str:
    data = json.dumps(content, ensure_ascii=False, indent=1)
    return (
        f"// GENERATED by tools/build_content.py from content/{content['lesson']}/*.md. Do not edit this file:\n"
        f"// edit the Markdown, then run `python3 tools/build_content.py`. Data only, no code.\n"
        "(function (root) {\n"
        '  "use strict";\n'
        f"  const CONTENT = {data};\n"
        '  if (typeof module !== "undefined" && module.exports) module.exports = CONTENT;\n'
        "  else root.IdlyContent = CONTENT;\n"
        '})(typeof window !== "undefined" ? window : undefined);\n'
    )


def main(argv: list[str]) -> int:
    check = "--check" in argv
    stale = []
    for folder in sorted(p for p in CONTENT.iterdir() if p.is_dir() and (p / "lesson.md").exists()):
        try:
            text = render(build_lesson(folder))
        except ContentError as e:
            print(f"error: {e}", file=sys.stderr)
            return 1
        out = OUT / f"content-{folder.name}.js"
        if check:
            if not out.exists() or out.read_text(encoding="utf-8") != text:
                stale.append(rel(out))
        else:
            out.write_text(text, encoding="utf-8")
            print(f"wrote {rel(out)}")
    if stale:
        print("out of date (run python3 tools/build_content.py): " + ", ".join(stale), file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
