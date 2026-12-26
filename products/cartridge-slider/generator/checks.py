"""Every check of the cartridge slider's parts, on the parts themselves: what is measured here is what gets printed.

    python3 products/cartridge-slider/generator/checks.py [frame] [drawer [caliber ...]]

prints each check's numbers: the frame's and one caliber's as they finish, several calibers' when they are done, one on each
core. The first one that fails ends it, with its name and its numbers, and exit code 1. The checks themselves: checks_frame.py,
checks_drawer.py.
"""
import json
import sys

import module as M
from pool import pmap                                             # after module, which says where it is
from checks_drawer import drawer_checks
from checks_frame import frame_checks
from checks_shared import need


def _drawer(cid):
    """For one core: (the caliber, its numbers, what failed)."""
    try:
        return cid, drawer_checks(M.caliber(cid)), None
    except AssertionError as e:
        return cid, {}, str(e)


def drawers(tell=None, cids=M.CALIBERS) -> dict:
    """Every caliber's drawer, one on each core."""
    if len(cids) == 1:
        return {cids[0]: drawer_checks(M.caliber(cids[0]), tell and (lambda name, numbers: tell(f"{cids[0]} {name}", numbers)))}
    all_ = pmap(_drawer, cids)
    for cid, numbers, _ in all_:
        for name in numbers if tell else ():
            tell(f"{cid} {name}", numbers[name])
    need(not any(failed for _, _, failed in all_), **{cid: failed for cid, _, failed in all_ if failed})
    return {cid: numbers for cid, numbers, _ in all_}


GROUPS = {"frame": frame_checks, "drawer": drawers}


if __name__ == "__main__":
    asked = {g: [] for g in GROUPS} if len(sys.argv) == 1 else {}
    for word in sys.argv[1:]:
        if word in GROUPS:
            asked[word] = []
        elif word in M.CALIBERS and list(asked)[-1:] == ["drawer"]:
            asked["drawer"].append(word)
        else:
            sys.exit(f"no group {word}: there is {', '.join(GROUPS)}; and after drawer any of {', '.join(M.CALIBERS)}")
    for group, cids in asked.items():
        try:
            GROUPS[group](lambda name, numbers: print(f"{group} {name}: {json.dumps(numbers)}", flush=True), *[cids] if cids else [])
        except AssertionError as e:
            sys.exit(f"{group}: failed: {e}")
