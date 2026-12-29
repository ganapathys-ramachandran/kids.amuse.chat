"""Does tools/check_project.py really flag what's missing? Each test breaks one thing on purpose."""

import shutil
import sys
import tempfile
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "tools"))
import check_project as c  # noqa: E402

RULE = {"min_rows": 2, "unique": "q", "columns": {"who": "face", "q": 40, "a": 20, "b": 20}, "different": ["a", "b"], "plain": ["a"]}
GOOD = ["| idly | How are you? | Fine | Hungry |", "| dosa | Who is there? | Me | *You* |"]


def table(*rows, head="| who | q | a | b |"):
    return "\n".join([head, "|---|---|---|---|", *rows])


def texts(problems):
    return " / ".join(f"{p.level} {p.line} {p.text}" for p in problems)


class TableTests(unittest.TestCase):
    def check(self, *rows, **kw):
        return c.check_table("t.md", table(*rows, **kw), RULE, {"idly", "dosa"})

    def test_a_good_table_passes(self):
        self.assertEqual(self.check(*GOOD), [])

    def test_each_mistake_is_flagged_on_its_line(self):
        for bad, words in (
            ("| pizza | Hm? | a | b |", "has no face"), ("| idly | | a | b |", "q is empty"), ("| idly | Hm? | a |", "3 cells"),
            ("| idly | How are you? | a | b |", "already in line 3"), ("| idly | Hm? | same | Same |", "must all be different"),
            (f"| idly | {'x' * 41} | a | b |", "41 letters"), ("| idly | See www.x.com | a | b |", "no links"),
            ("| idly | Write to me@x.com | a | b |", "no links"), ("| idly | What is your surname | a | b |", "personal information"),
            ("| idly | You are stupid | a | b |", "kinder"), ("| idly | Hm? | bacon | b |", "vegetarian"),
            ("| idly | <b>Hm</b> | a | b |", "no HTML"), ("| idly | Hm *so | a | b |", "* is missing"),
            ("| idly | Hm? | an *a* | b |", "stars would show"),
        ):
            with self.subTest(bad=bad):
                found = self.check(*GOOD, bad)
                self.assertIn(words, texts(found))
                self.assertEqual({(p.level, p.line) for p in found}, {("error", 5)})

    def test_wrong_columns_and_too_few_rows(self):
        self.assertIn("columns must be", texts(self.check(*GOOD, head="| who | q | a | c |")))
        self.assertIn("at least 2 rows", texts(self.check(GOOD[0])))

    def test_step_by_step_chats_have_the_right_shape(self):
        row = lambda n, topic, tap: (n, {"topic": topic, "who": "idly", "say": "x", "tap": tap})
        good = [row(1, "hello", "-"), row(2, "A", "ok"), row(3, "A", "ok"), row(4, "A", "ok"), row(5, "bye", "-")]
        self.assertEqual(c.check_guide("t", good), [])
        self.assertIn("starts with hello", texts(c.check_guide("t", good[1:])))
        self.assertIn("at least 3 steps", texts(c.check_guide("t", good[:3] + good[4:])))
        self.assertIn("tap is -", texts(c.check_guide("t", good[:1] + [row(2, "A", "-")] + good[2:])))
        self.assertIn("together", texts(c.check_guide("t", good[:4] + [row(9, "hello", "x")] + good[4:])))


class ProjectTests(unittest.TestCase):
    def test_this_project_has_nothing_to_fix(self):
        found = [p for part in c.build.parts() for p in c.check_content(part)] + c.check_pieces(ROOT)
        self.assertEqual([p for p in found if p.level == "error"], [])

    def test_a_table_without_rules_and_a_misfit_story_are_flagged(self):
        with tempfile.TemporaryDirectory(dir=ROOT, prefix=".check-") as tmp:
            part = Path(tmp) / "fun"
            shutil.copytree(ROOT / "fun", part, ignore=shutil.ignore_patterns("__pycache__"))
            data = part / "content" / "data"
            self.assertEqual(c.check_content(part), [])
            plans = data / "story-plans.md"
            plans.write_text(plans.read_text(encoding="utf-8").replace("| giant |", "| gaint |"), encoding="utf-8")
            self.assertIn("'giant' has no plans", texts(c.check_content(part)))
            (data / "movies.md").write_text(table(*GOOD), encoding="utf-8")
            self.assertIn("no rules yet", texts(c.check_content(part)))

    def test_a_story_without_a_question_or_a_riddle_is_welcome_but_pointed_out(self):
        story = "---\ntitle: T\nmoral: M\n{}---\n\n## 🌳\nask: this is not the front matter\n"
        self.assertEqual(c.missing_from_story(story.format("ask: Why?\nriddle: Who?\n")), [])
        self.assertIn("no ask:", " ".join(c.missing_from_story(story.format("riddle: Who?\n"))))
        self.assertIn("no riddle:", " ".join(c.missing_from_story(story.format("ask: Why?\nriddle:\n"))))

    def test_a_part_with_missing_pieces_is_flagged(self):
        with tempfile.TemporaryDirectory(dir=ROOT, prefix=".check-") as tmp:
            root = Path(tmp)
            for name in ("README.md", "CONTRIBUTING.md", "CLAUDE.md", c.WORKFLOW):
                (root / name).parent.mkdir(parents=True, exist_ok=True)
                shutil.copy(ROOT / name, root / name)
            (root / "movies" / "site" / "js").mkdir(parents=True)
            (root / "movies" / "tests").mkdir()
            (root / "movies" / "site" / "js" / "lost.js").write_text("")
            (root / "movies" / "tests" / "movies.test.js").write_text("")
            found = texts(c.check_pieces(root))
            for words in ("has no CLAUDE.md", "has no tests/test_site.py", "has no tests/test_browser.py", "not in PARTS", "not in SECTIONS",
                          "no step runs the tests", "movies.test.js never runs", "no page uses this script", "not mentioned"):
                self.assertIn(words, found)

    def test_private_things_are_refused_without_repeating_them(self):
        zone, account = "Z" + "0123456789" + "ABCDEF", "1234" * 3
        for line, words in ((f"zone `{zone}`", "hosted zone"), (f"arn:aws:iam::{account}:role/x", "resource name"),
                            ("in vpc-" + "0a1b2c3d", "network or server"), ("see /Users" + "/somebody/notes", "home folder")):
            with self.subTest(words=words):
                found = c.check_private({"CLAUDE.md": f"fine\n{line}\n"})
                self.assertIn(words, texts(found))
                self.assertEqual([(p.level, p.line) for p in found], [("error", 2)])
                self.assertNotIn(zone, texts(found))
        self.assertIn("keep this file out of git", texts(c.check_private({"TODO.local.md": "hello"})))
        self.assertEqual(c.check_private({"a.md": "ZZZZZZZZZZZZZZ, i-am-a-robot, a zebra crossing, vpc-less"}), [])

    def test_nothing_private_is_published(self):
        files = c.tracked_files(ROOT)
        self.assertGreater(len(files), 300)
        self.assertEqual(c.check_private(files), [])

    def test_changes_without_tests_are_flagged(self):
        flagged = lambda s: texts(c.check_changes(s))
        self.assertIn("no test did", flagged("5\t1\tfun/site/js/riddles.js"))
        self.assertEqual(flagged("5\t1\tfun/site/js/riddles.js\n3\t0\tfun/tests/fun.test.js"), "")
        self.assertEqual(flagged("2\t0\tfun/content/data/jokes.md\n2\t0\tfun/site/js/data-jokes.js"), "", "words alone need no new test")
        self.assertIn("got shorter", flagged("1\t9\tfun/tests/fun.test.js"))
        self.assertIn("read this change carefully", flagged("1\t1\t.github/workflows/pages.yml"))

    def test_github_gets_the_line_and_nothing_can_break_out_of_the_message(self):
        out = c.report([c.error("a.md", 3, "50% off\n::error::boo")], on_github=True)
        self.assertEqual(out, "::error file=a.md,line=3::50%25 off%0A::error::boo")


if __name__ == "__main__":
    unittest.main()
