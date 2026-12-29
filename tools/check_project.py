#!/usr/bin/env python3
"""Checks what people send in, and flags what's missing. Runs on every pull request; standard library only.

    python3 tools/check_project.py                 # words, tables and missing pieces
    python3 tools/check_project.py --base <commit> # also: what changed since that commit, without a test?

On GitHub each problem shows up beside the line it's about. An error stops the pull request;
a warning asks a person to look. What it checks:

  words    every table in <part>/content/data against <part>/content/rules.json: columns, lengths, a friend with
           a face, no repeats, no links or contact details, kind words, vegetarian food friends
  pieces   every part has tests, notes, a place in the published site, the sections bar and the CI; every test
           file really runs in CI; every table is checked by something; every script is used by a page; a story
           without a picture, a question or a riddle is pointed out, and still welcome
  private  no account ids, home folders or private notes in what git publishes
  changes  code changed without tests, tests that got shorter, safety files touched
"""

from __future__ import annotations

import argparse
import json
import os
import re
import subprocess
import sys
from dataclasses import dataclass
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "engine"))
sys.path.insert(0, str(ROOT / "tools"))
import assemble_site  # noqa: E402
import build  # noqa: E402

WORKFLOW = ".github/workflows/pages.yml"
UNKIND = re.compile(r"\b(stupid|idiot|dumb|ugly|fatso|loser|shut up|hate you|kill(?:s|ed|ing)?|murder(?:s|ed)?|guns?|beer|wine|whisky|vodka|cigarettes?|drunk)\b", re.I)
NOT_VEGETARIAN = re.compile(r"\b(chicken|beef|pork|ham|bacon|sausages?|meat|mutton|prawns?|shrimps?|tuna|salmon|steaks?)\b", re.I)
CONTACT = re.compile(r"https?://|www\.|[\w.+-]+@[\w-]+\.\w+|\+?\d[\d ()-]{8,}\d")
PERSONAL = re.compile(r"\b(your (?:full name|surname|last name|address|phone|school'?s name|password|email)|where do you live)\b", re.I)
PLACEHOLDER = re.compile(r"\{([a-z]+)\}")
# Private things that don't belong in a public repo. (Keys and passwords: .github/scripts/secrets_audit.py.)
PRIVATE = {
    "a hosted zone id": re.compile(r"\bZ(?=[A-Z]*\d)[0-9A-Z]{12,31}\b"),
    "a cloud account's resource name": re.compile(r"\barn:aws[\w-]*:[\w-]*:[\w-]*:\d{12}:"),
    "a cloud network or server id": re.compile(r"\b(?:vpc|subnet|sg|eni|i|ami|vol)-[0-9a-f]{8}(?:[0-9a-f]{9})?\b"),
    "somebody's home folder": re.compile(r"/Users/[a-z][\w.-]*"),
}
# Files where a small change can undo a promise to parents: always worth a careful look by the owner.
SAFETY = (WORKFLOW, ".github/scripts/", "tools/check_project.py", "shared/js/visits.js", "engine/js/counter.js", "home/CNAME", "/rules.json")


@dataclass(frozen=True)
class Problem:
    level: str  # "error" or "warning"
    file: str
    line: int
    text: str


def error(file, line, text):
    return Problem("error", str(file), line, text)


def warning(file, line, text):
    return Problem("warning", str(file), line, text)


def numbered_rows(text: str) -> list[tuple[int, list[str]]]:
    """The table's rows with their line numbers: the header first, without the |---| row."""
    rows = [(n, [c.strip() for c in ln.strip().strip("|").split("|")]) for n, ln in enumerate(text.splitlines(), 1) if ln.strip().startswith("|")]
    return rows[:1] + rows[2:]


def check_words(file: str, line: int, text: str) -> list[Problem]:
    out = []
    for rx, why in ((CONTACT, "no links, email addresses or phone numbers in a chat"), (PERSONAL, "never ask a child for personal information"),
                    (UNKIND, "please find a kinder or safer word"), (NOT_VEGETARIAN, "the food here is vegetarian")):
        if m := rx.search(text):
            out.append(error(file, line, f"{m.group(0)!r}: {why}"))
    if re.search(r"<[a-z/]", text, re.I):
        out.append(error(file, line, "plain text only, no HTML"))
    if len(re.sub(r"\*\*[^*]+\*\*|\*[^*]+\*", "", text).split("*")) > 1:
        out.append(error(file, line, "a * is missing: use *slanted* or **bold**"))
    return out


def check_table(file: str, text: str, rule: dict, faces: set[str]) -> list[Problem]:
    """One table against its rule from rules.json."""
    rows = numbered_rows(text)
    if not rows:
        return [error(file, 1, "expected a Markdown table")]
    (head_line, head), body = rows[0], rows[1:]
    if head != list(rule["columns"]):
        return [error(file, head_line, f"the columns must be: {', '.join(rule['columns'])}")]
    out, seen, sizes = [], {}, {}
    if len(body) < rule.get("min_rows", 1):
        out.append(error(file, head_line, f"needs at least {rule['min_rows']} rows, has {len(body)}"))
    for line, cells in body:
        if len(cells) != len(head):
            out.append(error(file, line, f"this row has {len(cells)} cells, the header has {len(head)}"))
            continue
        row = dict(zip(head, cells))
        for name, want in rule["columns"].items():
            value = row[name]
            if not value:
                out.append(error(file, line, f"{name} is empty (use - if there's nothing to say)"))
            elif want == "face":
                if value not in faces:
                    out.append(error(file, line, f"{name} {value!r} has no face. Friends: {', '.join(sorted(faces))}"))
            elif isinstance(want, list):
                if value not in want:
                    out.append(error(file, line, f"{name} must be one of: {', '.join(want)}"))
            elif len(value) > want:
                out.append(error(file, line, f"{name} is {len(value)} letters long; {want} is the most that reads well on a phone"))
        for name in rule.get("plain", []):  # shown on a button, or already in bold
            if "*" in row[name]:
                out.append(error(file, line, f"{name} can't have *slanted* or **bold** words: the stars would show"))
        out += check_words(file, line, " ".join(cells))
        if (key := rule.get("unique")) and (first := seen.setdefault(row[key].lower(), line)) != line:
            out.append(error(file, line, f"the same {key} is already in line {first}"))
        if (group := rule.get("group")):
            sizes.setdefault(row[group], [line, 0])[1] += 1
        if (keys := rule.get("different")) and len({row[k].lower() for k in keys}) != len(keys):
            out.append(error(file, line, f"{', '.join(keys)} must all be different"))
    for name, (line, count) in sizes.items():
        if count < rule.get("min_group", 1):
            out.append(error(file, line, f"{name} has {count} rows; a {rule['group']} needs at least {rule['min_group']}"))
    if rule.get("guide") and not out:
        out += check_guide(file, [(n, dict(zip(head, c))) for n, c in body])
    return out


def check_guide(file: str, rows: list[tuple[int, dict]]) -> list[Problem]:
    """A step-by-step chat: hello rows first, whole topics of 3 steps or more, bye last."""
    out, order = [], []
    for line, row in rows:
        if not order or order[-1][0] != row["topic"]:
            order.append([row["topic"], line, 0])
        order[-1][2] += 1
    names = [o[0] for o in order]
    if names[0] != "hello" or names[-1] != "bye":
        out.append(error(file, rows[0][0], "a step-by-step chat starts with hello rows and ends with bye rows"))
    if len(set(names)) != len(names):
        out.append(error(file, rows[0][0], "keep all the rows of a topic together"))
    for name, line, steps in order:
        if name not in ("hello", "bye") and steps < 3:
            out.append(error(file, line, f"{name} needs at least 3 steps"))
    ends = {max(n for n, r in rows if r["topic"] == t) for t in ("hello", "bye") if t in names}
    for line, row in rows:
        if (row["tap"] == "-") != (line in ends):
            out.append(error(file, line, "tap is - on the last hello row and the last bye row, and a button everywhere else"))
    return out


def check_story_pieces(part: Path) -> list[Problem]:
    """The Make a story tables fit together: every trouble has its plans, and no name is used before it's picked."""
    folder = part / "content" / "data"
    pieces, plans = folder / "story-pieces.md", folder / "story-plans.md"
    if not pieces.exists() or not plans.exists():
        return []
    out, troubles = [], set()
    known = {"hero": {"hero"}, "place": {"hero", "place"}, "trouble": {"hero", "place"}}
    for line, (kind, ident, _, name, text) in numbered_rows(pieces.read_text(encoding="utf-8"))[1:]:
        if kind == "trouble":
            troubles.add(ident)
        if kind in ("hero", "place", "helper") and name == "-":
            out.append(error(build.rel(pieces), line, f"a {kind} needs a name"))
        for used in PLACEHOLDER.findall(text):
            if used not in known.get(kind, {"hero", "place", "helper"}):
                out.append(error(build.rel(pieces), line, f"{{{used}}} isn't known yet in a {kind}"))
    planned = set()
    for line, (trouble, _, text) in numbered_rows(plans.read_text(encoding="utf-8"))[1:]:
        planned.add(trouble)
        if trouble not in troubles:
            out.append(error(build.rel(plans), line, f"there is no trouble called {trouble!r} in story-pieces.md"))
        if set(PLACEHOLDER.findall(text)) - {"hero", "place", "helper"}:
            out.append(error(build.rel(plans), line, "only {hero}, {helper} and {place} can be used"))
    for missing in sorted(troubles - planned):
        out.append(error(build.rel(plans), 1, f"the trouble {missing!r} has no plans"))
    return out


def check_content(part: Path) -> list[Problem]:
    rules_file = part / "content" / "rules.json"
    tables = sorted((part / "content" / "data").glob("*.md"))
    if not tables:
        return []
    out = []
    if not rules_file.exists():
        tests = "".join(p.read_text(encoding="utf-8") for p in (part / "tests").rglob("*") if p.suffix in (".js", ".py", ".html"))
        return [error(build.rel(t), 1, "nothing checks this table: add rules.json, or a test that reads it") for t in tables if t.stem not in tests]
    rules = json.loads(rules_file.read_text(encoding="utf-8"))
    css = (part / "site" / "styles.css").read_text(encoding="utf-8")
    faces = set(re.findall(r"\.face-([a-z]+) \{", css))
    for md in tables:
        if md.stem not in rules:
            out.append(error(build.rel(md), 1, f"this table has no rules yet: add {md.stem!r} to {build.rel(rules_file)}"))
        else:
            out += check_table(build.rel(md), md.read_text(encoding="utf-8"), rules[md.stem], faces)
    for name in sorted(set(rules) - {t.stem for t in tables}):
        out.append(error(build.rel(rules_file), 1, f"rules for {name!r}, but there is no such table"))
    return out + (check_story_pieces(part) if not out else [])


def check_pieces(root: Path) -> list[Problem]:
    """Every part has everything a part needs, and every test really runs."""
    out = []
    ci = (root / WORKFLOW).read_text(encoding="utf-8")
    docs = {name: (root / name).read_text(encoding="utf-8") for name in ("README.md", "CONTRIBUTING.md", "CLAUDE.md")}
    sections = {folder for folder, _, _ in build.SECTIONS}
    for site in sorted(root.glob("*/site")):
        part, name = site.parent, site.parent.name
        for needed, why in (("CLAUDE.md", "notes for the next person"), ("tests/test_site.py", "the privacy and link tests"),
                            ("tests/test_browser.py", "tests in a real browser")):
            if not (part / needed).exists():
                out.append(error(f"{name}/site/index.html", 1, f"the part {name}/ has no {needed} ({why})"))
        if name not in assemble_site.PARTS:
            out.append(error("tools/assemble_site.py", 1, f"{name}/ is not in PARTS, so it would never be published"))
        if name not in sections:
            out.append(error("engine/build.py", 1, f"{name}/ is not in SECTIONS, so nobody can find it"))
        if f"working-directory: {name}\n" not in ci:
            out.append(error(WORKFLOW, 1, f"no step runs the tests of {name}/"))
        for doc, text in docs.items():
            if f"`{name}/`" not in text:
                out.append(error(doc, 1, f"{name}/ is not mentioned"))
        for test in sorted((part / "tests").glob("*.test.js")):
            if f"tests/{test.name}" not in ci:
                out.append(error(WORKFLOW, 1, f"{name}/tests/{test.name} never runs: add it to the {name} step"))
        for test in sorted((part / "tests").glob("*.py")):
            text = test.read_text(encoding="utf-8")
            if "unittest.TestCase" in text and not test.name.startswith("test_"):
                out.append(error(build.rel(test), 1, "never runs: the file name must start with test_"))
        pages = "".join(p.read_text(encoding="utf-8") for p in site.rglob("*.html"))
        for js in sorted((site / "js").rglob("*.js")):
            if not re.search(rf'src="[^"]*{re.escape(js.relative_to(site / "js").as_posix())}"', pages):
                out.append(error(build.rel(js), 1, "no page uses this script"))
    pictures = root / "stories" / "site" / "pictures"
    for md in sorted((root / "stories" / "content" / "stories").glob("*/[0-9][0-9]-*.md")):
        if md.stem.count(".") == 0 and not (pictures / md.parent.name / f"{md.stem[3:]}.webp").exists():
            out.append(warning(build.rel(md), 1, "this story has no picture yet (the page shows its emoji instead)"))
        out += [warning(build.rel(md), 1, text) for text in missing_from_story(md.read_text(encoding="utf-8"))]
    return out


def check_private(files: dict[str, str]) -> list[Problem]:
    """Private notes and ids in what git would publish. Says where, never what."""
    out = [error(name, 1, "private notes: keep this file out of git") for name in files if re.search(r"\.local(\.|$)", Path(name).name)]
    for name, text in files.items():
        for n, ln in enumerate(text.splitlines(), 1):
            out += [error(name, n, f"this looks like {what}: move it to CLAUDE.local.md, which git ignores") for what, rx in PRIVATE.items() if rx.search(ln)]
    return out


def tracked_files(root: Path) -> dict[str, str]:
    """Every text file git publishes, or would with the next commit."""
    names = subprocess.run(["git", "ls-files", "-z", "--cached", "--others", "--exclude-standard"], cwd=root, capture_output=True, text=True, check=True).stdout.split("\0")
    out = {}
    for name in filter(None, names):
        path = root / name
        data = path.read_bytes() if path.is_file() else b""
        if b"\0" not in data[:8000]:
            out[name] = data.decode("utf-8", "replace")
    return out


def missing_from_story(text: str) -> list[str]:
    """What a story can do without, but is nicer with."""
    front = text.split("---")[1] if text.startswith("---") else ""
    return [f"this story has no {key}: line yet ({why})" for key, why in (
        ("ask", "a question to talk about together"), ("riddle", "with hint: and answer:, for the Stories book"),
    ) if not re.search(rf"^{key}: \S", front, re.M)]


def check_changes(numstat: str) -> list[Problem]:
    """What a pull request changed, from `git diff --numstat`."""
    changed = {}
    for ln in numstat.splitlines():
        added, removed, name = ln.split("\t", 2)
        changed[name] = (int(added) if added.isdigit() else 0, int(removed) if removed.isdigit() else 0)
    is_test = lambda f: "/tests/" in f"/{f}"
    generated = lambda f: re.search(r"/site/js/(data-|content-|shared/|engine/)", f)
    code = [f for f in changed if f.endswith((".js", ".py")) and not is_test(f) and not generated(f)]
    out = []
    if code and not any(is_test(f) for f in changed):
        out.append(warning(code[0], 1, f"code changed but no test did ({', '.join(code[:4])}). Is there a test for this?"))
    for f, (added, removed) in changed.items():
        if is_test(f) and removed > added:
            out.append(warning(f, 1, f"this test file got shorter (+{added}, -{removed}). Please say why in the pull request"))
        if any(s in f"/{f}" if s.startswith("/") else f.startswith(s) for s in SAFETY):
            out.append(warning(f, 1, "this file keeps a promise to parents: the owner should read this change carefully"))
    return out


def report(problems: list[Problem], on_github: bool) -> str:
    clean = lambda s: s.replace("%", "%25").replace("\r", "%0D").replace("\n", "%0A")
    if on_github:
        return "\n".join(f"::{p.level} file={p.file},line={p.line}::{clean(p.text)}" for p in problems)
    return "\n".join(f"{p.level}: {p.file}:{p.line}: {p.text}" for p in problems)


def main(argv: list[str]) -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--base", default="", help="compare with this commit (a pull request's base)")
    args = ap.parse_args(argv)
    problems = [p for part in build.parts() for p in check_content(part)] + check_pieces(ROOT) + check_private(tracked_files(ROOT))
    if args.base:
        if not re.fullmatch(r"[0-9a-f]{7,40}", args.base):
            raise SystemExit("--base must be a commit id")
        diff = subprocess.run(["git", "diff", "--numstat", f"{args.base}...HEAD"], cwd=ROOT, capture_output=True, text=True, check=True)
        problems += check_changes(diff.stdout)
    errors = sum(p.level == "error" for p in problems)
    if problems:
        print(report(problems, os.environ.get("GITHUB_ACTIONS") == "true"))
    summary = f"{errors} to fix, {len(problems) - errors} to look at" if problems else "Everything is in its place."
    print(summary)
    if path := os.environ.get("GITHUB_STEP_SUMMARY"):
        with open(path, "a", encoding="utf-8") as f:
            f.write(f"### Project checks\n\n{summary}\n\n" + "".join(f"- **{p.level}** `{p.file}:{p.line}` {p.text}\n" for p in problems))
    return 1 if errors else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
