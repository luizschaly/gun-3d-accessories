"""The test pieces: short pieces cut from the real parts, to try the fits before anything big is printed.

    python3 products/cartridge-slider/next/tests.py <folder>

writes their STL files into the folder, as they print.

The frame and the tray don't exist yet. What stands in for them here has their real channels and rails: a box with the frame's
walls, and the side of a tray.
"""
import functools
import sys
from pathlib import Path

import module as M
import rail as R
from module import DEPTH, FRAME_AT, OUT, T
from geometry import Manifold, add, block, to_mesh              # after module, which says where it is

X0, _, Z0 = FRAME_AT
SIDE = 3.6          # a tray's side, as v12's
SIDE_TOP = 24.0     # and how high it is at least: as the rail
# what the test has of each part, along y: both stops and what they need, no more
CHANNEL_Y, RUNNER_Y, TEST_RAIL_Y = (0.0, 60.0), (43.0, 137.0), (90.5, 170.0)


@functools.cache
def frame_box() -> Manifold:
    """A frame's walls round a tall bay, with both levels' channels."""
    box = block(X0, 0, X0 + OUT[0], DEPTH, Z0, Z0 + OUT[2]) - block(X0 + T, -1, X0 + OUT[0] - T, DEPTH - T, Z0 + T, Z0 + OUT[2] - T)
    return box - add([R.grooves(k) for k in (0, 1)]) + add([R.channels(k) for k in (0, 1)])


def strip() -> Manifold:
    """The left side of a tray, bare."""
    return block(0, R.RAIL_Y[0], SIDE, R.RAIL_Y[1], 0, SIDE_TOP)


@functools.cache
def tray_side(side: str, press: float = 0) -> Manifold:
    """One side of a tray with its rail."""
    return M.on_side(strip(), side) - R.rail_room(side) + R.rail(side, press)


@functools.cache
def runner_test() -> dict[str, Manifold]:
    """Short pieces of the left side's channel, runner and rail, where they are in the parts, shut. The channel's is open at its back, so
    the other two go through it. With a runner stop and two bumpers they do all that a drawer does: run, stop twice, let go twice.
    channel: the frame's side and a strip of its floor, from the front edge to behind the groove's front end.
    runner: from its lugs to its stop's hole.     rail: the tray's side with both fingers."""
    z1 = R.CHANNEL_MID + R.CHANNEL_H + 2
    return {"channel": frame_box() ^ block(X0, CHANNEL_Y[0], 2, CHANNEL_Y[1], Z0, z1),
            "runner": R.runner() ^ block(-20, RUNNER_Y[0], 20, RUNNER_Y[1], -20, 60),
            "rail": tray_side("left") ^ block(-20, TEST_RAIL_Y[0], 20, TEST_RAIL_Y[1], -20, 60)}


if __name__ == "__main__":
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    folder = Path(sys.argv[1])
    folder.mkdir(parents=True, exist_ok=True)
    for name, m in (runner_test() | {"runner-stop": R.runner_stop(), "bumper": R.bumper()}).items():
        file = folder / f"runner-test-{name}.stl"
        to_mesh(M.printed(name, m)).export(file)
        print(file, "print two" if name == "bumper" else "")
