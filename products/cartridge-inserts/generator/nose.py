"""Rounds that stand nose down: stand-ins of what stands there, for the checks and the pictures. What holds them: a seat for the nose and a hole for the case, for any product whose rounds stand so. cal is a caliber of calibers.json.

Nothing here has been printed yet, and the shapes of the noses are assumptions: only their diameters and lengths are published.
"""
import functools
import json
import math

import numpy as np
from manifold3d import CrossSection, Manifold, OpType

SEG = 64

# ---------------------------------------------------------------- the rounds
NOSES = {"usual": 1.0, "flat": 0.8, "hollow": 0.75}      # {nose: how far its bullet stands out of the case, of the longest round's}: blunt bullets are loaded shorter
BLUNT = {"flat": 0.6, "hollow": 0.5}                     # how wide their flat front is, of the bullet
WADCUTTER = ("38-spl",)                                  # what is also loaded with a flat bullet that is flush with the case's mouth
HEAD = 5.0          # mm: over its head a case is as thick as at its base


def noses(cal) -> list[str]:
    """The shapes this caliber is tried with, the usual one first: the longest round, with a round nose or, where the bullet stands far out, a pointed one."""
    return [*NOSES, *(["wadcutter"] if cal["id"] in WADCUTTER else [])]


def profile(cal, nose="usual", steps=16) -> list[tuple[float, float]]:
    """A round's outline [(radius, height), ...], nose at height 0, head up; steps: of a round or pointed nose."""
    c = cal["cartridge"]
    r, case, mouth = cal["bullet_diameter"] / 2, cal["case_length"], cal["neck_diameter"] / 2
    out = (c["overall_length"] - case) * NOSES.get(nose, 0.0)              # of the bullet, out of the case
    if nose == "wadcutter":
        line = []
    elif nose in BLUNT:
        line = [(BLUNT[nose] * r, 0.0), (r, 0.85 * out), (r, out)]
    elif out > 4 * r:                                                      # pointed: an arc that runs into the bullet's side, its tip a little blunt
        long = min(out, 4.8 * r)
        arc = (long ** 2 + r ** 2) / (2 * r)
        line = [(max(0.25, math.sqrt(arc ** 2 - (long - z) ** 2) - arc + r), float(z)) for z in np.linspace(0, long, steps + 1)] + [(r, out)]
    else:                                                                  # round: half an ellipse
        long = min(out, 2.4 * r)
        line = [(r * math.sin(t), long * (1 - math.cos(t))) for t in np.linspace(0, math.pi / 2, steps + 1)] + [(r, out)]
    top, base = out + case, c["case_base_diameter"] / 2
    if "shoulder_length" in cal:
        wide, below = cal["shoulder_diameter"] / 2, top - cal["shoulder_length"]
        line += [(mouth, out), (mouth, below - (wide - mouth) / math.tan(math.radians(20))), (wide, below)]      # a shoulder of 20 degrees (assumed)
    else:
        line += [(mouth, out)]
    return line + [(base, top - HEAD), (base, top - 3.0), (c["rim_diameter"] / 2, top - 1.5), (c["rim_diameter"] / 2, top)]


@functools.lru_cache(maxsize=None)
def _round(key, nose):
    line = profile(json.loads(key), nose)
    m = Manifold.revolve(CrossSection([[(0.0, line[0][1]), *line, (0.0, line[-1][1])]]), SEG)
    if nose == "hollow":
        r = json.loads(key)["bullet_diameter"] / 2
        m -= Manifold.cylinder(r, 0.7 * BLUNT[nose] * r, 0.0, SEG)
    return m


def round_shape(cal, nose) -> Manifold:
    """A round with this nose, which is at z = 0, head up."""
    return _round(json.dumps(cal), nose)


def stand_ins(cal, places, z: float, nose="usual") -> Manifold:
    """A round with this nose in each of the places (x, y), its nose at z."""
    one = round_shape(cal, nose)
    return Manifold.batch_boolean([one.translate((x, y, z)) for x, y in places], OpType.Add)


# ---------------------------------------------------------------- what holds them
PLAY = 0.7          # a case's hole is so much wider than its base
HOLD = 2.0          # so much of what the hole is in is above the case's mouth, or its shoulder: under that a round is thinner
UPRIGHT, PIVOT = 18.0, 0.6       # a round leans about a point PIVOT of its bullet's diameter over the floor; its hole is UPRIGHT times its play at the mouth over that: a little under 3 degrees
LEAD_IN = 0.6       # the hole is wider by this at its top, 45 degrees
CONE, RIM_T = 1.3, 0.9           # the seat's inside: up so much for 1 aside (52 degrees); its wall on top
FOOT = 0.12         # inside, the floor in it is at least so many bullets in radius: a real point isn't as sharp as a drawn one
BESIDE = 0.05       # so far the longest round's nose stays from it, all round: it stands on the floor
SIDEWAYS = 0.6      # it catches a flat nose that comes down so far beside the middle


def body_hole(cal) -> float:
    """The diameter of the round hole a case stands in: its rim stays above."""
    return round(cal["cartridge"]["case_base_diameter"] + PLAY, 2)


def least_deck_top(cal, floor: float, thick: float) -> float:
    """How high over 0 the top of a deck with these holes has to be at least, over a floor so high: it holds the longest round by its case, and nearly upright. A deck thinner than HOLD is all on the case."""
    mouth = cal["cartridge"]["overall_length"] - cal.get("shoulder_length", cal["case_length"])
    upright = PIVOT * cal["bullet_diameter"] + UPRIGHT * (body_hole(cal) - cal.get("shoulder_diameter", cal["neck_diameter"])) / 2
    return round(floor + max(mouth + min(HOLD, thick), upright), 2)


def foot(cal) -> float:
    """The radius of the floor inside a seat."""
    wide = cal["bullet_diameter"]
    return max(FOOT * wide, max(r - z / CONE for r, z in profile(cal) if z < wide / 2) + BESIDE)


def seat(cal) -> Manifold:
    """What a nose stands in, on a floor at 0: a low ring, a cone inside. The longest round's nose reaches the floor and just doesn't touch the cone; a blunter one of a shorter round stands on it by its edge, a wadcutter on top of the ring."""
    low, top = foot(cal), BLUNT["flat"] * cal["bullet_diameter"] / 2 + SIDEWAYS
    return Manifold.revolve(CrossSection([[(low, 0.0), (top + RIM_T, 0.0), (top + RIM_T, CONE * (top - low)), (top, CONE * (top - low))]]), SEG)


def hole_cutter(cal, thick: float) -> Manifold:
    """What makes a case's hole in a deck so thick, its top at 0, with a lead-in for the nose."""
    r = body_hole(cal) / 2
    return Manifold.revolve(CrossSection([[(0.0, -thick - 1), (r, -thick - 1), (r, -LEAD_IN), (r + LEAD_IN + 1, 1.0), (0.0, 1.0)]]), SEG)


# ---------------------------------------------------------------- how a round stands
FRICTION = 0.3      # of a round on the plastic (assumed): up a steeper slope it doesn't stay
STEP, SLIDE = 0.25, 0.05         # degrees, mm: from one leaning round that is looked at to the next, and from one place of its nose to the next


def lands(still, m, low=-2.0, high=6.0) -> float:
    """How far m is moved up, from low to high mm, to rest on what is under it."""
    for _ in range(12):
        z = (low + high) / 2
        low, high = (z, high) if (still ^ m.translate((0, 0, z))).volume() > 1e-4 else (low, z)
    return high


def leans(under, over, m, middle: float, most=20.0) -> float:
    """How far a round leans by itself, degrees: m, with its nose at 0, 0, 0 over its seat (under), in its hole (over). It leans on as long as its middle, so high over its nose, sinks, its nose slides to where it gets lowest, but for FRICTION, and the
    hole lets it."""
    nose, best, low, near = m.trim_by_plane((0, 0, -1), -8.0), 0.0, None, range(-30, 31)
    for k in range(int(most / STEP) + 1):
        turn = (0, k * STEP, 0)
        tip, whole = nose.rotate(turn), m.rotate(turn)
        z = {i: lands(under, tip.translate((i * SLIDE, 0, 0))) for i in range(min(near) - 3, max(near) + 4)}
        free = [i for i in z if min(near) - 2 <= i <= max(near) + 2 and (over ^ whole.translate((i * SLIDE, 0, z[i]))).volume() <= 1e-3]
        if not free:
            break
        down = min(z[i] for i in free)
        near = [i for i in free if z[i] <= down + 0.005 or k and abs(z[i + 1] - z[i - 1]) <= 2 * SLIDE * FRICTION]
        now = down + middle * math.cos(math.radians(k * STEP))
        if low is not None and now > low + 0.01:
            break
        best, low = k * STEP, now if low is None else min(low, now)
    return best
