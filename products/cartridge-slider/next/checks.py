"""Every check of the cartridge slider's parts, on the parts themselves: what is measured here is what gets printed.

    python3 products/cartridge-slider/next/checks.py [rail] [front] [joints] [frame]

prints each check's numbers as it finishes. The first one that fails ends it, with its name and its numbers, and exit code 1. The
checks themselves: checks_rail.py, checks_front.py, checks_joints.py, checks_frame.py.
"""
import json
import os
import sys

os.environ.setdefault("OPENBLAS_NUM_THREADS", "1")           # before numpy: its small sums side by side only wait for each other, thirty times as long

import module as M          # noqa: E402
from checks_frame import frame_checks          # noqa: E402
from checks_front import front_checks          # noqa: E402
from checks_joints import joint_checks        # noqa: E402
from checks_rail import rail_checks            # noqa: E402


def fronts(tell=None) -> dict:
    """Both bays' fronts."""
    return {bay: front_checks(bay, tell and (lambda name, numbers: tell(f"{bay} {name}", numbers))) for bay in M.BAYS}


GROUPS = {"rail": rail_checks, "front": fronts, "joints": joint_checks, "frame": frame_checks}


if __name__ == "__main__":
    asked = list(dict.fromkeys(sys.argv[1:])) or list(GROUPS)
    if unknown := [word for word in asked if word not in GROUPS]:
        sys.exit(f"no group {unknown[0]}: there is {', '.join(GROUPS)}")
    for group in asked:
        try:
            GROUPS[group](lambda name, numbers: print(f"{group} {name}: {json.dumps(numbers)}", flush=True))
        except AssertionError as e:
            sys.exit(f"{group}: failed: {e}")
