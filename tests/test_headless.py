"""The browser starter: silence is tried once more, an answer (good or bad) never is."""

import subprocess
import sys
import tempfile
import time
import unittest
from contextlib import redirect_stderr
from io import StringIO
from pathlib import Path
from unittest import mock

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "engine"))
import headless  # noqa: E402

# A stand-in for Chrome: notes each start, then does what its script says. sys.argv: log, profile flag.
START = "import sys, time, subprocess\nopen(sys.argv[1], 'a').write(sys.argv[2] + '\\n')\n"


class HeadlessTests(unittest.TestCase):
    def play(self, script, limit=1.5):
        with tempfile.TemporaryDirectory() as tmp:
            log = Path(tmp) / "log"
            said = StringIO()
            try:
                with redirect_stderr(said):
                    result = headless.run([sys.executable, "-c", START + script, str(log), f"--user-data-dir={tmp}"], limit)
            except subprocess.TimeoutExpired:
                result = None
            starts = [line.replace(tmp, "") for line in log.read_text().splitlines()]
        return result, starts, said.getvalue()

    def test_an_answer_comes_straight_back_even_a_bad_one(self):
        result, starts, said = self.play("print('ö'); sys.exit(3)", 20)
        self.assertEqual((result.stdout, result.returncode, starts, said), ("ö\n", 3, ["--user-data-dir="], ""))

    def test_silence_is_tried_once_more_with_a_fresh_profile_and_said_aloud(self):
        result, starts, said = self.play("time.sleep(0 if sys.argv[2].endswith('again') else 60); print('hello')")
        self.assertEqual((result.stdout, starts), ("hello\n", ["--user-data-dir=", "--user-data-dir=/again"]))
        self.assertIn("trying once more", said)

    def test_silent_twice_is_a_failure_and_helpers_do_not_keep_us_waiting(self):
        began = time.monotonic()
        result, starts, _ = self.play("subprocess.Popen([sys.executable, '-c', 'import time; time.sleep(60)']); time.sleep(60)")
        self.assertEqual((result, len(starts)), (None, 2))
        self.assertLess(time.monotonic() - began, 20)

    def test_a_group_that_cannot_be_stopped_still_gets_its_second_try(self):
        with mock.patch.object(headless.os, "killpg", side_effect=PermissionError(1, "Operation not permitted")):
            result, starts, _ = self.play("time.sleep(60)")
        self.assertEqual((result, len(starts)), (None, 2))

    def test_every_part_starts_its_browser_here(self):
        runners = sorted(ROOT.glob("*/tests/test_browser.py")) + [ROOT / "tests/test_narrow.py"]
        self.assertGreaterEqual(len(runners), 7)
        for path in runners:
            with self.subTest(path=path.relative_to(ROOT)):
                code = path.read_text(encoding="utf-8")
                self.assertIn("headless.run(", code)
                self.assertNotIn("subprocess", code)


if __name__ == "__main__":
    unittest.main()
