"""The test pieces: short pieces cut from the real parts, to try the fits before anything big is printed.

    python3 products/cartridge-slider/next/tests.py <folder>

writes their STL files into the folder, as they print.

The tray doesn't exist yet: what stands in for it here has its real rails and front end.
"""
import functools
import sys
from pathlib import Path

import frame as B
import front as F
import joints as J
import module as M
import rail as R
from module import DRAWER_STEP, FRAME_AT, OUT, T
from geometry import Manifold, add, block, to_mesh              # after module, which says where it is

X0, _, Z0 = FRAME_AT
SIDE = 3.6          # a tray's side, as v12's
SIDE_TOP = 24.0     # and how high it is at least: as the rail
# what the test has of each part, along y: both stops and what they need, no more
CHANNEL_Y, RUNNER_Y, TEST_RAIL_Y = (0.0, 84.0), (43.0, R.RUN_Y[1]), (89.0, 170.0)
MOUTH_L = 45.0      # and of the mouth: its ledges and its channels' front ends
CORNER = (38.0, 45.0, 33.0, 9.0)        # and of two frames' corners: to behind the clip and to behind the tab's slot; their side walls, over the seam and under it, as far as the spring's pocket


@functools.cache
def tray_end(bay: str) -> Manifold:
    """A tray's front end with the front ends of its rails."""
    sides = [M.on_side(R.bar() ^ block(-20, 0, 20, F.END, -20, 60), side) for side in ("left", "right")]
    return F.tray_front(bay) + add(sides)


@functools.cache
def mouth_test() -> dict[str, Manifold]:
    """The front of the lower small bay, and the front end of a tray, which takes either front, for good: print it once for each front. With the front's own
    parts, seal and card this is all that a front does: it goes on, shuts, seals, locks and clicks.
    mouth: up to the middle of the divider's bar, open at its back.     tray: the front and the ends of its sides."""
    return {"mouth": (B.frame() + test_bar()) ^ block(X0, 0, X0 + OUT[0], MOUTH_L, Z0, Z0 + DRAWER_STEP), "tray": tray_end("small")}


def test_bar() -> Manifold:
    """What the mouth's piece has in place of the divider: a bar with the same edges, but in one with the walls and down to the bed, or it would print over air."""
    x0, x1, z = X0 + T, X0 + OUT[0] - T, B.ROOF
    bar = block(x0 - 0.1, 0, x1 + 0.1, MOUTH_L, z, z + M.BAR) + block(x0 - M.LEAD, 0, x1 + M.LEAD, M.LEAD, z, z + M.BAR)
    return bar - B.lead_ins("small")


def strip() -> Manifold:
    """The left side of a tray, bare."""
    return block(0, R.RAIL_Y[0], SIDE, R.RAIL_Y[1], 0, SIDE_TOP)


@functools.cache
def tray_side(side: str, press: float = 0) -> Manifold:
    """One side of a tray with its rail."""
    return M.on_side(strip(), side) - R.rail_room(side) + R.rail(side, press)


def small_fronts() -> dict[str, Manifold]:
    """What the mouth test tries in it: both fronts of a small bay, all their parts, each with a card without letters."""
    left, right = F.bolts("small", 0)
    return {"front-knob-small": F.knob_front("small", F.PATTERNS[0]), "knob-small": F.knob("small", 0), "knob-bar-small": F.knob_bar("small", 0),
            "knob-roof-small": F.roof("small"), "knob-cam-small": F.cam("small"), "bolt-small-left": left, "bolt-small-right": right,
            "front-pull-small": F.pull_front("small"), "card-knob-small": F.card_blank("small", "knob"), "card-pull-small": F.card_blank("small", "pull")}


@functools.cache
def runner_test() -> dict[str, Manifold]:
    """Short pieces of the left side's channel, runner and rail, where they are in the parts, shut. The channel's is open at its back, so
    the other two go through it. With a runner stop and a spring they do all that a drawer does: run, stop twice, let go twice, and go home in order.
    channel: the frame's side and a strip of its floor, from the front edge to behind the spring's arms.
    runner: from its lugs to its inner end.     rail: the tray's side with both fingers."""
    z1 = R.CHANNEL_MID + R.CHANNEL_H + 2
    return {"channel": B.frame() ^ block(X0, CHANNEL_Y[0], 2, CHANNEL_Y[1], Z0, z1),
            "runner": R.runner() ^ block(-20, RUNNER_Y[0], 20, RUNNER_Y[1], -20, 60),
            "rail": tray_side("left") ^ block(-20, TEST_RAIL_Y[0], 20, TEST_RAIL_Y[1], -20, 60)}


@functools.cache
def clip_test() -> dict[str, Manifold]:
    """The front left corners of two frames over each other, where they are: with the clip all that joins frames. Each is a strip of roof or floor and of the
    side wall, with a tab or its slot and one clip's room.
    corner-low: the lower frame's.     corner-high: the upper one's, with the room for a clip beside it too. A second one turned over about y stands
    beside it as the next column does."""
    (wide, long, high, low), z, x = CORNER, Z0 + OUT[2], X0 + T
    return {"corner-low": B.frame() ^ (block(X0, 0, X0 + wide, long, z - T, z + T) + block(X0, 0, x, long, z - low, z)),
            "corner-high": B.frame().translate((0, 0, OUT[2])) ^ (block(X0, 0, X0 + wide, long, z, z + T) + block(X0, 0, x, long, z, z + high))}


if __name__ == "__main__":
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    folder = Path(sys.argv[1])
    folder.mkdir(parents=True, exist_ok=True)
    pieces = {f"runner-test-{name}": m for name, m in (runner_test() | {"runner-stop": R.runner_stop(), "runner-spring": R.spring()}).items()}
    pieces |= {f"mouth-test-{name}": m for name, m in (mouth_test() | small_fronts()).items()}
    pieces |= {f"clip-test-{name}": m for name, m in (clip_test() | {"clip": J.clip()}).items()}
    for name, m in pieces.items():
        file = folder / f"{name}.stl"
        to_mesh(M.printed(name.split("test-")[1], m)).export(file)
        print(file, "print two" if name.endswith(("test-tray", "corner-high")) else "")
