"""Where a drawer rubs, for config.json's "rubs" (products/README.md, "Rubs"): its rails in the runners, those in the frame's channels, and what is soft: the pull front's strip in the bay's mouth, the cord round the knob, the foam
round the rounds. A zone is a whole face; what of it bears a load, and how hard, the viewer works out (viewer/friction.js). Everything is the shapes' own sizes, on the left of the lowest drawer, shut, and mirrored for the right: rail.py.
"""
import front as F
import module as M
import rail as R
import rubs as RB                                                    # tools/rubs.py; module puts tools/ on the path
from checks_front import SPONGE_MU
from checks_shared import MU
from foam import SHEET_PAD

ENDS = 10.0         # mm: over so much of an edge a part bears whose load is outside its hold, as in Stress (viewer/stress.js, RIDE.ends)


def sides(where, x, y, z, **more):
    """A zone (x, y and z: from, to) on both sides of a drawer: relative to the "at" of what it is on, [left, right], and named by nth if that is two pieces."""
    out = []
    for n, (at, xs) in enumerate(zip(where, (x, (M.TRAY_W - x[1], M.TRAY_W - x[0])))):
        lo, hi = zip(xs, y, z)
        out.append(({"nth": n} if where[0] is not where[1] else {}) | {"box": ([v - a for v, a in zip(lo, at)], [v - a for v, a in zip(hi, at)])} | more)
    return out


def zones(which, made):
    return [RB.on(which, *m.pop("box"), **m) for m in made]


def rubs(cal, places, pad=None):
    """A caliber's. places: of all parts, by their files' names; pad: the foam's (drawer.py), None without."""
    bay, tray = cal.bay, [0, 0, 0]
    left, right, frame = places["runner"]["at"], places["runner-right"]["at"], places["frame"]["at"]
    t, lane = RB.THICK, (M.MOUTH, R.RUN_Y[1])
    in_frame = lambda x, z: [m | {"drawer": n} for n, (_, _, up) in enumerate(M.places(bay)) for m in sides([frame, frame], x, lane, [v + up for v in z])]      # noqa: E731  its two bays' channels are one part
    # the rail lies on three steps, the runner's a little further out than its own; they meet from the runner's edge to the last step's
    steps, low = (-0.7 - 2 * R.STAIR, R.RUN_X[1]), R.RUN_MID - R.LIP - 2 * R.STAIR
    under, lift = (low - t, low + 2 * R.STAIR + t), 2 * R.RAIL_Z
    top = R.MID + R.LIP - R.RAIL_Z                                   # the rail's upper face, flat; over it the runner's lip, where it is narrowest
    edge, foot, high = (R.RUN_X[0], R.EDGE_X), R.RUN_MID - R.RUN_H, R.RUN_MID + R.RUN_H
    lip = (steps[0], steps[0] + R.STAIR)
    at = lambda z: (z - t, z + t)                                    # noqa: E731
    out = [
        RB.rub("rail", "The tray's rail on its runner", "tray", "runner", MU, "rail", zones("a", sides([tray, tray], steps, R.RAIL_Y, under)) + zones("b", sides([left, right], steps, R.RUN_Y, under))),
        RB.rub("rail-over", "The tray's rail, held down by its runner", "tray", "runner", MU, "rail-over", zones("a", sides([tray, tray], lip, R.RAIL_Y, at(top))) + zones("b", sides([left, right], lip, R.RUN_Y, at(top + lift))), play=[0, 0, round(lift, 3)]),
        RB.rub("channel", "The runner on the frame's rail", "runner", "frame", MU, "channel", zones("a", sides([left, right], edge, R.RUN_Y, at(foot))) + zones("b", in_frame(edge, at(foot)))),
        RB.rub("channel-over", "The runner, held down by the frame's rail", "runner", "frame", MU, "channel-over",
               zones("a", sides([left, right], edge, R.RUN_Y, at(high))) + zones("b", in_frame(edge, at(high + 2 * R.PLAY_Z))), play=[0, 0, round(2 * R.PLAY_Z, 3)]),
    ]
    # the strip fills the mouth all round: at its sides, below, above. Once the drawer is so far out it is free
    b, (y0, y1) = M.BAYS[bay], (F.STRIP_Y, F.STRIP_Y + F.STRIP[0])
    x0, z0, x1, z1 = R.WALL, -M.GAP, R.WALL + b.w, b.h - M.GAP
    faces = [((x, y0, z0), (x, y1, z1)) for x in (x0, x1)] + [((x0, y0, z), (x1, y1, z)) for z in (z0, z1)]
    out.append(RB.rub("strip", "The seal strip in the frame's mouth", "strip", "frame", SPONGE_MU, None, [RB.on("a", [v - t * (k != 1) for k, v in enumerate(lo)], [v + t * (k != 1) for k, v in enumerate(hi)]) for lo, hi in faces],
                      front="pull", within=F.STRIP[0], **({"or": "divider"} if bay == "small" else {})))
    bore, y = F.BORE[bay], F.KNOB_Y[2] - 0.9 - F.CORD / 2
    out.append(RB.rub("knob-cord", "The knob's cord in the front", "knob-cord", "front-knob", SPONGE_MU, None, [RB.ring("a", (M.XC, F.AXIS[bay]), bore - 0.2, bore + t, y - 1.0, y + 1.0, axis=1)], front="knob"))
    if pad:
        z, r, xs, ys = places["foam-pad"]["at"][2], cal.case_base / 2, *zip(*cal.holes)
        out.append(RB.rub("foam", "The rounds in the foam", "rounds", "foam-pad", None, None, [RB.on("a", (min(xs) - r - 1, min(ys) - r - 1, z + t), (max(xs) + r + 1, max(ys) + r + 1, z + SHEET_PAD - t))],
                          squeezed=round((cal.case_base - pad["dia"]) / 2 + 0.05, 2)))
    return out


# ---------------------------------------------------------------- the legend's end
def borne(forces, a, b):
    """What bears these forces, [(N upwards, at mm)], from a to b: viewer/stress.js, borne()."""
    def two(p, q):
        up, turn, far = -sum(f for f, _ in forces), sum(f * (at - p) for f, at in forces), q - p
        rear = -turn / far
        return up - rear, rear
    mid, quarter = (a + b) / 2, (b - a) / 4
    halves = mid - quarter, mid + quarter
    if min(got := two(*halves)) >= 0:
        return list(zip(got, halves))
    ends = a + ENDS / 2, b - ENDS / 2
    return list(zip(two(*ends), ends))


def most(entries, column):
    """The most drag that any drawer's face has, N: any caliber and front, full or empty, shut or at a stop. The viewer's sum once more (viewer/friction.js, drawerPress()); tools/friction_test.js holds the two together."""
    newton, (own, middle, _) = 9.81e-3, column["loads"]["runners"]
    worst = 0.0
    for c in entries:
        for g0, y0, _ in c["loads"].values():
            for n in (0, len(c["holes"])):
                g = g0 + n * c["round_g"]
                y = (g0 * y0 + c["round_g"] * sum(h[1] for h in c["holes"][:n])) / g
                for out in (0, *c["stops"]):
                    go = out / 2
                    hangs = borne([(-newton * g, y - out)], max(R.RUN_Y[0] - go, R.RAIL_Y[0] - out), min(R.RUN_Y[1] - go, R.RAIL_Y[1] - out))
                    held = borne([*[(-up, at) for up, at in hangs], (-newton * own, middle - go)], max(M.MOUTH, R.RUN_Y[0] - go), R.RUN_Y[1] - go)
                    worst = max(worst, *(MU * abs(up) / 2 for up, _ in hangs + held))
    return worst
