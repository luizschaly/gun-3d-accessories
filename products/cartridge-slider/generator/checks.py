"""Every check of the cartridge slider's parts, on the parts themselves: what is measured here is what gets printed.

    python3 products/cartridge-slider/generator/checks.py [rail] [front] [joints] [frame] [drawer [caliber ...]] [tests] [wall]

prints each check's numbers as it finishes, several calibers' when they are done, one on each core. The first one that fails ends it, with its name and its numbers, and exit code 1. The
checks themselves: checks_rail.py, checks_front.py, checks_joints.py, checks_frame.py, checks_drawer.py, checks_fittings.py (cards, silica cassettes, test pieces), checks_wall.py (columns, and stacks that are carried).
"""
import json
import os
import sys

os.environ.setdefault("OPENBLAS_NUM_THREADS", "1")           # before numpy: its small sums side by side only wait for each other, thirty times as long

import module as M          # noqa: E402
from checks_drawer import FRONTS, drawer_checks                            # noqa: E402
from checks_fittings import card_checks, silica_checks, test_checks        # noqa: E402
from checks_frame import frame_checks, side_by_side                        # noqa: E402
from checks_front import front_checks          # noqa: E402
from checks_joints import joint_checks         # noqa: E402
from checks_rail import rail_checks            # noqa: E402
from checks_shared import need                 # noqa: E402
from checks_wall import wall_checks            # noqa: E402


def under(name, tell):
    """tell(), with a name before each check's."""
    return tell and (lambda check, numbers: tell(f"{name} {check}", numbers))


def fronts(tell=None) -> dict:
    """Both bays' fronts."""
    return {bay: front_checks(bay, under(bay, tell)) for bay in M.BAYS}


def all_checks(cid, tell=None) -> dict:
    """Everything that is a caliber's own: its drawer with either front, its cards, and the silica cassette in it. What every caliber shares is in the other groups."""
    cal = M.caliber(cid)
    return {"drawer": drawer_checks(cal, tell), **{f"card, {front}": card_checks(cal, front, under(f"card, {front}:", tell)) for front in FRONTS}, "silica": silica_checks(cal.bay, under("silica", tell))}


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
        return {cids[0]: all_checks(cids[0], under(cids[0], tell))}
    with side_by_side() as pool:
        all_ = list(pool.map(_one, cids))
    for cid, _, told, _ in all_:
        for name, numbers in told if tell else ():
            tell(f"{cid} {name}", numbers)
    need(not any(failed for *_, failed in all_), **{cid: failed for cid, *_, failed in all_ if failed})
    return {cid: numbers for cid, numbers, *_ in all_}


GROUPS = {"rail": rail_checks, "front": fronts, "joints": joint_checks, "frame": frame_checks, "drawer": drawers, "tests": test_checks, "wall": lambda tell=None: wall_checks(tell=tell)}


if __name__ == "__main__":
    asked = {} if sys.argv[1:] else {group: [] for group in GROUPS}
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
