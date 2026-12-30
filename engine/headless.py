"""Starts the headless Chrome of every part's browser tests, and starts it once more if it never answers.

Now and then Chrome hangs while starting on a busy computer (seen twice in a day of runs), and a suite waited five minutes to fail.
Only silence is tried again: a page that answers with failing tests, or an exit, comes straight back, so no real fault is hidden.
"""

import os
import signal
import subprocess
import sys

LIMIT = 100  # seconds; the slowest page needs about 20 on a busy laptop
PROFILE = "--user-data-dir="


def run(cmd, limit=LIMIT):
    """`cmd` (Chrome and its flags) as a CompletedProcess. Raises TimeoutExpired if it stays silent twice."""
    try:
        return _once(cmd, limit)
    except subprocess.TimeoutExpired:
        print(f"Chrome did not answer in {limit} s; trying once more", file=sys.stderr)
    # A fresh profile inside the old one: the first may still be locked, and the caller clears both away.
    return _once([f"{a}/again" if a.startswith(PROFILE) else a for a in cmd], limit)


def _once(cmd, limit):
    # Its own process group, so that Chrome's helpers stop with it: one left behind would keep the pipes open, and us waiting.
    with subprocess.Popen(cmd, stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True, encoding="utf-8", start_new_session=True) as proc:
        try:
            out, err = proc.communicate(timeout=limit)
        except BaseException:
            try:
                os.killpg(proc.pid, signal.SIGKILL)
            except (ProcessLookupError, PermissionError):  # a Mac says "not permitted" for a group that is already on its way out
                proc.kill()  # nothing happens if it has gone; never wait for one that hasn't
            raise
    return subprocess.CompletedProcess(cmd, proc.returncode, out, err)
