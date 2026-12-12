"""Checks for tools/story_pictures.py prompts (no network, no image model). Run from the repo root:
    python3 -m unittest discover tests
"""

from __future__ import annotations

import contextlib
import importlib.util
import io
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
_spec = importlib.util.spec_from_file_location("story_pictures", ROOT / "tools" / "story_pictures.py")
sp = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(sp)


def _story(book: str, sid: str) -> dict:
    for s in sp.stories():
        if s["book"] == book and s["id"] == sid:
            return s
    raise AssertionError(f"no story {book}/{sid}")


class ScenePromptTest(unittest.TestCase):
    def test_every_scene_override_names_a_real_story(self):
        known = {f"{s['book']}/{s['id']}" for s in sp.stories()}
        for key in sp.SCENE:
            self.assertIn(key, known, f"SCENE has {key}, but there is no such story")

    def test_override_replaces_the_opening_scene(self):
        s = _story("proverbs", "know-the-depth")
        prompt = sp.prompt_for(s)
        self.assertIn(sp.SCENE["proverbs/know-the-depth"], prompt)
        self.assertNotIn("ready to jump", prompt)  # the first page's unsafe moment is not drawn
        self.assertIn("Nobody is in the water", prompt)
        self.assertIn(sp.STYLE, prompt)
        self.assertTrue(prompt.endswith(sp.NO_TEXT))

    def test_overrides_are_plain_words(self):
        for key, scene in sp.SCENE.items():
            for ch in "\"“”‘’":
                self.assertNotIn(ch, scene, f"{key}: quotes make the model paint lettering")
            self.assertIsNone(
                __import__("re").search(r"\b(said|says|asked|shouted|told)\b", scene, __import__("re").I),
                f"{key}: speech words make the model paint lettering",
            )

    def test_our_own_scene_comes_first_and_adds_nobody(self):
        """The tool's own wording must not bring in children or temple towers that the scene doesn't have."""
        scene = sp.SCENE["thiruvilaiyadal/serpent-hill"]
        prompt = sp.prompt_for(_story("thiruvilaiyadal", "serpent-hill"))
        self.assertTrue(prompt.startswith(scene))
        self.assertNotRegex(prompt.removeprefix(scene).lower(), r"\b(child|children|crowd|towers?|gopurams?)\b")

    def test_a_look_needs_the_whole_name(self):
        # "Rama" used to match inside "Raman", which drew Lord Rama into the Tenali Raman stories.
        for s in sp.stories():
            if s["book"] == "tenali-raman":
                self.assertNotIn(sp.LOOKS["Rama"], sp.prompt_for(s), s["id"])
        self.assertIn(sp.LOOKS["Rama"], sp.prompt_for(_story("ramayana", "bridge")))

    def test_stories_without_override_keep_story_and_first_page(self):
        s = _story("proverbs", "one-tree")
        prompt = sp.prompt_for(s)
        self.assertIn("The village tries to pull the temple chariot", prompt)
        self.assertIn("The scene: It was the day of the temple chariot festival.", prompt)

    def test_proverb_prompts_leave_out_the_saying(self):
        # The transliterated saying and its meaning got painted on as lettering, so they stay out of the prompt.
        for s in sp.stories():
            if s["book"] != "proverbs":
                continue
            saying = s["summary"].split(":", 1)[0].strip()
            self.assertNotIn(saying, sp.prompt_for(s), s["id"])

    def test_story_part(self):
        self.assertEqual(
            sp.story_part("proverbs", "Varumun kaappom: protect yourself before trouble comes. Arun skips brushing."),
            "Arun skips brushing.",
        )
        self.assertEqual(sp.story_part("proverbs", "Saying: meaning only."), "")
        self.assertEqual(sp.story_part("ramayana", "Rama: a prince. He goes."), "Rama: a prince. He goes.")


class BookFilterTest(unittest.TestCase):
    def _dry_run(self, *args: str) -> str:
        out = io.StringIO()
        with contextlib.redirect_stdout(out):
            sp.main(["--dry-run", "--force", *args])
        return out.getvalue()

    def test_book_option_lists_only_that_book(self):
        text = self._dry_run("--book", "proverbs")
        paths = [line for line in text.splitlines() if line.startswith("stories/site/pictures/")]
        self.assertGreaterEqual(len(paths), 31)
        self.assertTrue(all(p.startswith("stories/site/pictures/proverbs/") for p in paths))

    def test_unknown_book_is_an_error(self):
        with self.assertRaises(SystemExit):
            self._dry_run("--book", "no-such-book")


if __name__ == "__main__":
    unittest.main()
