"""Every check of the cartridge slider's parts, on the parts themselves: what is measured here is what gets printed.

    python3 products/cartridge-slider/generator/checks.py [frame] [drawer [caliber ...]] [tests] [wall]

prints each check's numbers: the frame's, the test pieces', a whole wall's and one caliber's as they finish, several calibers' when
they are done, one on each core. The first one that fails ends it, with its name and its numbers, and exit code 1. The checks
themselves: checks_frame.py, checks_drawer.py, checks_fittings.py (cards, silica cassettes, test pieces), checks_wall.py.
"""
import json
import sys

import module as M
from pool import pmap                                             # after module, which says where it is
from checks_drawer import drawer_checks
from checks_fittings import card_checks, silica_checks, test_checks
from checks_frame import frame_checks
from checks_shared import need
from checks_wall import wall_checks


def all_checks(cid, tell=None) -> dict:
    """Everything that is a caliber's own: its drawer, its cards, and the silica cassette in it. What every caliber shares is in
    frame_checks(), test_checks() and wall_checks()."""
    def part(name):
        return tell and (lambda check, numbers: tell(f"{name}{check}", numbers))
    cal = M.caliber(cid)
    return {"drawer": drawer_checks(cal, part("")), "card": card_checks(cal, part("card ")), "silica": silica_checks(cal.bay, part("silica "))}


def _one(cid):
    """For one core: (the caliber, its numbers, what it has to tell, what failed)."""
    told = []
    try:
        return cid, all_checks(cid, lambda name, numbers: told.append((name, numbers))), told, None
    except AssertionError as e:
        return cid, {}, told, str(e)


def drawers(tell=None, cids=M.CALIBERS) -> dict:
    """Every caliber's all_checks(), one on each core."""
    if len(cids) == 1:
        return {cids[0]: all_checks(cids[0], tell and (lambda name, numbers: tell(f"{cids[0]} {name}", numbers)))}
    all_ = pmap(_one, cids)
    for cid, _, told, _ in all_:
        for name, numbers in told if tell else ():
            tell(f"{cid} {name}", numbers)
    need(not any(failed for *_, failed in all_), **{cid: failed for cid, *_, failed in all_ if failed})
    return {cid: numbers for cid, numbers, *_ in all_}


GROUPS = {"frame": frame_checks, "drawer": drawers, "tests": test_checks, "wall": lambda tell: wall_checks(tell=tell)}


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
