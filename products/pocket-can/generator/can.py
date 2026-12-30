"""The pocket can: a round base whose holes hold rounds nose down, a lid on three lugs that turns shut over two clicks, and a ring in the caliber's colour between them. Every size is here; checks.py looks at what comes out, build.py writes it.

    can(cid)       its sizes, all of them worked out from the caliber's                 base(k, ring), lid(k), ring(k), lock_test(k)      its parts, as they stand in a shut can

Coordinates: mm, the can's axis is z, up from what it stands on; its front, where a label is, looks to -y. The lid closes clockwise, seen from above. All that has to do with the lock is told in "way": degrees clockwise, from where a lug of the lid is when the
lid comes on. Nothing here has been printed yet: every fit, force and lean is an estimate.
"""
import functools
import json
import math
import sys
from pathlib import Path
from types import SimpleNamespace

import numpy as np
from manifold3d import CrossSection, Manifold, OpType

ROOT = Path(__file__).resolve().parents[3]
sys.path[:0] = [str(ROOT / "products/cartridge-inserts/generator"), str(ROOT / "tools")]
import nose as N                                                     # noqa: E402  how a round stands nose down: its seat and its hole
from geometry import add, circle, ext, rect, text2d                  # noqa: E402

CALIBERS = {c["id"]: c for c in json.loads((ROOT / "calibers.json").read_text())["calibers"]}
SEG = 144

# ---------------------------------------------------------------- the rounds
MANY = {"22-lr": 19}                    # 12 otherwise: three in the middle, nine around them; 19 is one, six and twelve
ASIDE = 5.5                             # degrees: the twelve are turned so far, for each tongue to stand in the middle between two outer holes
WALL, HEADS = 1.2, 0.7                  # at least between two holes, and beside the outer ones; and between two rounds' heads
LEAD = 0.2                              # a hole is wider by this at its top, and the deck cut back so far at its edge, 45 degrees: more would leave a lip thinner than two lines between them. A nose finds its way in by its own shape
BESIDE = {"308-win": 0.3}               # mm: more round the outer holes, where the head of a long round that leans would meet the lid's lugs
PART_AT, GRIPS = 0.36, 10.2             # the lid begins about so far up the can: the deck is raised for it, as far as every head still stands so far over it, for two fingers
OVER_HEAD = 0.4                         # from the round that stands highest, whatever its nose, to the lid
FOAM = 2.0                              # a disc that may lie in the lid, over the rounds in the middle, flush: its thickness. The edge of a head that leans is up to 0.22 mm higher than upright, so nothing in the lid may stand out

# ---------------------------------------------------------------- the walls
FLOOR, ROOF = 1.2, 1.2                  # under the noses, and over the foam's place, where they are thinnest
SKIRT = 2.3                             # the lid's wall where it goes over the base's neck
TOP_EDGE, FOOT_EDGE = (1.5, 10.2), (0.9, 2.6)     # soft edges, the lid's top and the base's foot: both lie on the print bed, so each begins with so much at 45 degrees, and goes from there with this radius to upright
LIP = 0.8                               # the two edges at the seam: rounded so far
# ---------------------------------------------------------------- one can on another: ribs under the base in grooves of the lid. Two rings and three lines from the inner one outward: few and calm, and what they leave between them the base can bridge. It stands on its ribs alone, so a bridge that sags a little does no harm
SINK, SAG, GROOVE, NARROW, EDGE = 0.8, 0.2, 1.5, 0.7, 0.15     # how deep a groove is, and how far a rib goes into it; from the lid's top to the base over it; how wide a groove is; a rib is so much narrower; a groove's edges on the print bed are cut back so far
ROOM = 0.35                             # between the base's rim and the lid's edge
RINGS = (0.2, 0.6)                      # where the two rings are, of the way to the base's rim

# ---------------------------------------------------------------- the lock. A lug of the base has its lower side at 45 degrees, and the lid's lug under it its upper side: so both print without supports, and lie on each other whole
LUG, CLEAR = 1.4, 0.3                   # how far a lug of the base stands out; from it to the lid's wall, and from the lid's lug to the neck
LAND, LID_LAND = 1.0, 1.2               # how high a lug is at its tip: the base's, the lid's
UP, UNDER = 0.25, 0.3                   # how far the lid can be lifted when it is shut; under its lugs, so that they don't rub
POST = 8.0                              # degrees: a post under the end of each of the base's lugs stops the lid both ways
BUMP_AT = (120 - POST) / 2              # way: a bump on a springy tongue, in the middle between two posts: the lid's lug is before it when it is open, and behind it when it is shut
TONGUE, PRESS, REACH = 0.9, 0.35, 6.5    # its thickness, two lines; how far the lug presses it in as it goes over it; and how long it is, from the bump back to where it is held, if the base is deep enough
LOCK_H = 0.3 + LAND + LUG - CLEAR + UP + LID_LAND + UNDER        # from the lid's rim to the deck
SLACK = 0.4                             # mm: from the bump to the lug, open or shut
RING_H, RING_FIT, SNAP = 2.4, 0.2, 0.2  # the coloured ring: how high; between it and what it goes over; and how far it has to give to go on

# ---------------------------------------------------------------- how it looks: smooth, a gap between lid and base, and three times round it the same front: a line that runs from the lid's middle over its edge down to the seam, and what it meets there
GAP = 1.4                               # the seam's height without the coloured ring; with it, it is the ring's
GRIP, GRIP_WIDE = 1.3, 0.567            # three upright pills to hold it by, across lid and base: how deep, with sides at 45 degrees, and how wide, of the can's radius: their edges are then in the middle of one of the wall's SEG faces, not beside its end. The seam is as deep, so the ring comes flush in them
GRIP_LOW, GRIP_LID, GRIP_MOST = 2.2, 0.62, 27.0       # from the bed to their lower end; how far they go up the lid, of its height, and at most
LINE, CUT = 0.9, 0.6                    # the lines on the walls: how wide, how deep
TAB, TAB_WIDE, TAB_ROOM = 4.4, 7.0, 0.2       # the ring has a tab at each front, a pill's lower half: how far it hangs into the base, how wide it is, and the room round it. The lid's line meets it when it is shut, and it keeps the ring from turning
DOT = 1.7                               # a small circle under a short line, on the base: where the lid's line is when it is open. Its radius
FINE = 0.002                            # what is less than this from a straight line is on it: a needle of a triangle on a smooth wall looks like a scratch in the viewer
LABEL, FRAME = 0.5, 0.6                 # how deep the caliber's name and that circle are: what a letter or the circle leaves standing hangs over air by no more; and how wide the line round the name


def holes(cid) -> tuple[list, float]:
    """Where the rounds stand, [(x, y), ...], and how far apart two of them are at least. Between two of the outer ones there is room at the front, and at 120 degrees either side of it, for the lock's tongues."""
    cal = CALIBERS[cid]
    apart, at = max(N.body_hole(cal) + WALL, cal["cartridge"]["rim_diameter"] + HEADS), []
    ring = lambda n, r, first: [(r * math.cos(math.radians(first + 360 * k / n)), r * math.sin(math.radians(first + 360 * k / n))) for k in range(n)]      # noqa: E731
    if MANY.get(cid) == 19:
        at = [(0.0, 0.0), *ring(6, apart, 0), *ring(6, 2 * apart, 0), *ring(6, math.sqrt(3) * apart, 30)]
    else:
        r = apart / 2 / math.sin(math.radians(60))                    # the three touch each other in the sum, and the nine them
        at = [*ring(3, r, -90 + ASIDE), *ring(9, r * math.cos(math.radians(20)) + math.sqrt(apart ** 2 - (r * math.sin(math.radians(20))) ** 2), -70 + ASIDE)]
    return [(round(x, 3) + 0.0, round(y, 3) + 0.0) for x, y in at], round(apart, 3)


@functools.cache
def can(cid) -> SimpleNamespace:
    """A caliber's can. r_: a radius; z_: a height."""
    cal, (at, apart) = CALIBERS[cid], holes(cid)
    k = SimpleNamespace(id=cid, cal=cal, holes=at, apart=apart, hole=N.body_hole(cal), rim=cal["cartridge"]["rim_diameter"], long=cal["cartridge"]["overall_length"])
    k.r_out = max(math.hypot(*p) for p in at)                         # the outer rounds' middles
    k.r_neck = round(k.r_out + k.hole / 2 + WALL + BESIDE.get(cid, 0.0), 2)
    k.r_lug = round(k.r_neck + LUG, 2)
    k.r_skirt = round(k.r_lug + CLEAR, 2)                             # the lid's inside where it goes over the neck
    k.r = round(k.r_skirt + SKIRT, 2)
    k.z_floor = SINK + SAG + FLOOR
    heads = [k.z_floor + stands(cal, nose)[1] for nose in N.noses(cal)]
    k.z_head = round(max(heads), 2)
    k.z_ceiling = round(k.z_head + OVER_HEAD, 2)
    k.z_top = round(k.z_ceiling + FOAM + ROOF + SINK, 2)
    k.z_deck = round(max(k.z_floor + N.least_deck_top(cal, 0.0, 10.0), min(PART_AT * k.z_top + LOCK_H, min(heads) - GRIPS)), 2)
    k.r_foam = round(min(math.hypot(*p) for p in at[-12 if len(at) == 19 else -9:]) - 0.5, 1)
    k.z_lug = k.z_deck - 0.3                                          # the top of the base's lugs
    k.z_slope = k.z_lug - LAND - LUG                                  # where their lower side meets the neck
    k.z_rim = round(k.z_slope + CLEAR - UP - LID_LAND - UNDER, 2)     # the lid's rim, on the base
    k.z_bump = k.z_rim + UNDER + LID_LAND / 2
    k.r_top = round(k.r - reach(TOP_EDGE)[0], 2)                      # the lid's flat top
    k.r_foot = k.r_top + SINK + ROOM                                  # the base's rim, inside, on the bed: it goes round the lid's edge
    k.pitch = round(k.z_top - SINK, 2)                                # from one can to the next on it
    bump = PRESS + CLEAR + 0.25                                       # half as wide as it is, at the neck: its sides are 45 degrees
    k.bump = math.degrees(bump / k.r_neck)
    k.lug = BUMP_AT - k.bump - math.degrees(SLACK / k.r_neck)         # degrees: a lug of the lid
    k.turn = 120 - POST - k.lug                                       # from open to shut
    return k


@functools.cache
def _stands(key, nose):
    cal = json.loads(key)
    rise = 0.0 if nose == "usual" else N.rise(cal, nose)
    return rise, rise + N.round_shape(cal, nose).bounding_box()[5]


def stands(cal, nose) -> tuple[float, float]:
    """How high over the floor a round with this nose stands on its seat, and how high its head then is."""
    return _stands(json.dumps(cal), nose)


# ---------------------------------------------------------------- shapes round an axis
def turned(line) -> Manifold:
    """What a line [(radius, height), ...] makes as it goes round."""
    return Manifold.revolve(CrossSection([line if _ccw(line) else line[::-1]]), SEG)


def _ccw(line):
    return sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(line, [*line[1:], line[0]])) > 0


def bent(flat, r, middle) -> Manifold:
    """A flat piece bent round the axis: its x runs along the circle with radius r, from its middle, degrees; its y is up; its z out from r. Only its corners move."""
    def bend(p):
        a = math.radians(middle) + p[:, 0] / r
        return np.column_stack([(r + p[:, 2]) * np.cos(a), (r + p[:, 2]) * np.sin(a), p[:, 1]])
    return flat.warp_batch(bend)


def wrapped(flat, r, middle, step=1.6) -> Manifold:
    """The same for a piece that is wide or long between its corners."""
    return bent(flat.refine_to_length(step), r, middle)


def at_way(way: float) -> float:
    """The angle round the axis that is so far along the lid's way, degrees: the bump is at the front."""
    return -90.0 + BUMP_AT - way


def around(m) -> Manifold:
    """Three of it."""
    return add([m.rotate((0, 0, 120 * i)) for i in range(3)])


def part_of(line, first, last) -> Manifold:
    """What a line makes from one place on the way to another."""
    whole = turned(line)
    r, z0, z1 = max(p[0] for p in line) + 1, min(p[1] for p in line) - 1, max(p[1] for p in line) + 1
    a = np.radians(np.linspace(at_way(last), at_way(first), 24))
    return whole ^ ext(CrossSection([[(0.0, 0.0), *[(2 * r * math.cos(t), 2 * r * math.sin(t)) for t in a]]]), z0, z1)


def reach(edge) -> tuple[float, float]:
    """How far in a soft edge goes, and how high."""
    return edge[0] + edge[1] * (1 - math.sqrt(0.5)), edge[0] + edge[1] * math.sqrt(0.5)


def soft(edge, r, z, up) -> list:
    """A soft edge's line [(radius, height), ...], from the bed at z to upright at r; up: 1, or -1 for the lid's, whose bed is over it."""
    a, h = reach(edge)
    return [(r - a, z), *[(r - edge[1] * (1 - math.cos(t)), z + up * (h - edge[1] * math.sin(t))) for t in np.linspace(math.pi / 4, 0, 13)]]


def lip(r, z, up) -> list:
    """A rounded edge at the seam, from the wall to its end at z."""
    return [(r - LIP * (1 - math.cos(t)), z - up * LIP * (1 - math.sin(t))) for t in np.linspace(0, math.pi / 2, 8)]


# ---------------------------------------------------------------- the look: grips, lines, the caliber in its tab
def grips(k) -> Manifold:
    """What is cut from lid and base for the three grips, halfway between the fronts: they are whole when the can is shut."""
    half, z0 = GRIP_WIDE * k.r / 2, GRIP_LOW
    z1 = k.z_rim + min(GRIP_LID * (k.z_top - k.z_rim), GRIP_MOST)
    # its outlines, one in the other, [(how far in, how deep), ...]: over the wall and 45 degrees down, round, and on past the floor, which is round like the wall
    levels = [(-3.5, -3.5), *[(GRIP - 0.3 + s, GRIP - 0.3 * (1 - s) ** 2) for s in np.linspace(0, 0.6, 4)], (GRIP + 0.8, GRIP + 0.07)]
    ends = [(z, a) for z, first in ((z0 + half, math.pi), (z1 - half, 0.0)) for a in np.linspace(first, first + math.pi, 37)]
    pill = Manifold.hull_points([((half - in_) * math.cos(a), z + (half - in_) * math.sin(a), -deep) for in_, deep in levels for z, a in ends])
    return around(bent(pill, k.r, -30.0) - turned([(0, z0 - 4), (k.r - GRIP, z0 - 4), (k.r - GRIP, z1 + 4), (0, z1 + 4)])).simplify(5 * FINE)


def fronts(k, m, r=None) -> Manifold:
    """A flat piece on each of the three fronts, bent round the wall."""
    return around(wrapped(m, r or k.r, -90.0, 1.0))


def line_down(k, line, z0, z1) -> Manifold:
    """The line on each front, CUT deep into the wall that line [(radius, height), ...] makes, from z0 to z1: over the lid's edge too, where it begins as wide as the groove on the top that it goes on from."""
    w, g = LINE / 2, GROOVE / 2
    seen = ext(CrossSection([[(w, -k.r), (g, -k.r_top - SINK), (g, -k.r_top - SINK + CUT), (-g, -k.r_top - SINK + CUT), (-g, -k.r_top - SINK), (-w, -k.r), (-w, -k.r - 9), (w, -k.r - 9)]]), z0, z1)
    return around(seen) ^ (turned(line) - turned([(max(0.0, r - CUT), z) for r, z in line]))


def label(k) -> Manifold:
    """The caliber on the lid, left of each line, in a tab drawn with a thin line: one end is round, the other open at the grip."""
    first, last = GRIP_WIDE * k.r / 2 - GRIP - k.r * math.radians(60), -2.8
    left, right = first + GRIP + 0.5, last - 1.9
    name = text2d(k.cal["label"], min(4.2, k.r / 7), max_w=right - left)
    half = (name.bounds()[3] - name.bounds()[1]) / 2 + 1.8
    pill = CrossSection([[(first, -half), *[(last - half + half * math.cos(a), half * math.sin(a)) for a in np.linspace(-math.pi / 2, math.pi / 2, 37)], (first, half)]])
    frame = pill - pill.offset(-FRAME) - rect(first - 1, FRAME - half, first + FRAME + 0.1, half - FRAME)
    return fronts(k, ext((frame + name.translate(((left + right) / 2, 0))).translate((0, k.z_rim + 2.0 + half)), -LABEL, 1.0))


def tab(k, more=0.0) -> CrossSection:
    """The ring's tab, seen from the front: a pill's lower half, so much larger all round, up into the ring."""
    w, low = TAB_WIDE / 2, k.z_rim - RING_H
    return CrossSection([[(w + more, low + 1.0), (-w - more, low + 1.0), *[((w + more) * math.cos(a), low - TAB + w + (w + more) * math.sin(a)) for a in np.linspace(-math.pi, 0, 37)]]])


# ---------------------------------------------------------------- the parts
def figure(k, *sections) -> Manifold:
    """What ribs and grooves are made of: two rings and three lines, whose sections [(aside, height), ...] are all convex."""
    out = []
    for s in sections:
        out += [turned([(k.r_foot * q + x, z) for x, z in s]) for q in RINGS]
        out.append(around(Manifold.hull_points([(x, -y, z) for x, z in s for y in (k.r_foot * RINGS[0], k.r_foot + 1.0)])))
    return add(out)


def ribs(k) -> Manifold:
    w = (GROOVE - NARROW) / 2
    return figure(k, [(-w, 0.0), (w, 0.0), (w, SINK + SAG + 0.1), (-w, SINK + SAG + 0.1)])


def grooves(k) -> Manifold:
    w, z = GROOVE / 2, k.z_top
    return figure(k, [(-w, z - SINK), (w, z - SINK), (w, z + 0.1), (-w, z + 0.1)], [(-w, z - EDGE), (w, z - EDGE), (w + EDGE + 0.1, z + 0.1), (-w - EDGE - 0.1, z + 0.1)])


def base(k, ring=True) -> Manifold:
    """With the coloured ring it has a step for it, and a notch for each of its tabs; without it, a narrow gap under the lid, and a line where the tab would be."""
    r, z_step = k.r, k.z_rim - (RING_H if ring else GAP)
    wall = [(0, 0), *soft(FOOT_EDGE, r, 0.0, 1), *lip(r, z_step, 1), (0, z_step)]
    z = z_step - 2.6 - DOT                                            # where the lid's line is when it is open: a short line that ends in a circle, in the grip
    mark = circle(DOT, 0, z) - circle(DOT - LINE + 0.2, 0, z) + rect(-LINE / 2, z + DOT - 0.2, LINE / 2, z_step + 1)
    mark = fronts(k, ext(mark, -LABEL, 1.0), r - GRIP).rotate((0, 0, k.turn))
    if ring:
        step = k.r_lug
        cut = fronts(k, ext(tab(k, TAB_ROOM), step - r, 1.0))
        core = turned([(0, z_step - 1), (step, z_step - 1), (step, k.z_rim - 0.4), (step - 0.3, k.z_rim - 0.1), (0, k.z_rim - 0.1)]) + around(part_of(snap(k, step), 70.0, 100.0))
    else:
        cut = line_down(k, wall, -1, z_step)
        core = turned([(0, z_step - 1), (r - GRIP - 0.05, z_step - 1), (r - GRIP - 0.05, k.z_rim), (0, k.z_rim)]) - mark      # a hair behind the grips' floor, so that no two faces almost meet
    # only the outside is made simpler, and it is cut level again where the ring lies on it: the lid's seat and the lock stay exact, and their walls are as thin as they may be
    body = (turned(wall) - grips(k) - cut - mark).simplify(FINE).trim_by_plane((0, 0, -1), -z_step) + core
    neck = turned([(0, z_step - 1), (k.r_neck, z_step - 1), (k.r_neck, k.z_deck - LEAD), (k.r_neck - LEAD, k.z_deck), (0, k.z_deck)])
    lug = [(k.r_neck - 1, k.z_lug), (k.r_lug - 0.3, k.z_lug), (k.r_lug, k.z_lug - 0.3), (k.r_lug, k.z_lug - LAND), (k.r_neck, k.z_slope), (k.r_neck - 1, k.z_slope)]
    post = [(k.r_neck - 1, k.z_lug - 0.5), (k.r_lug, k.z_lug - 0.5), (k.r_lug, k.z_rim - 0.5), (k.r_neck - 1, k.z_rim - 0.5)]
    m = body + neck + around(part_of(lug, free(k), 120.0)) + around(part_of(post, 120.0 - POST, 120.0))
    m = m - around(pocket(k)) + around(tongue(k))
    # underneath: a rim that goes round the lid of the can below, and ribs that go into its grooves
    m -= turned([(0, -0.1), (k.r_foot + 0.1, -0.1), (k.r_foot - SINK - SAG, SINK + SAG), (0, SINK + SAG)]) - ribs(k)
    hole = Manifold.cylinder(k.z_deck, k.hole / 2, k.hole / 2, 64).translate((0, 0, k.z_floor)) + Manifold.cylinder(LEAD + 0.5, k.hole / 2, k.hole / 2 + LEAD + 0.5, 64).translate((0, 0, k.z_deck - LEAD))
    m -= add([hole.translate((x, y, 0)) for x, y in k.holes])
    m += add([N.seat(k.cal).translate((x, y, k.z_floor - 0.01)) for x, y in k.holes])
    return m


def snap(k, r):
    """The ridge that keeps the coloured ring on, or the groove for it in the ring: at r, half as high as the ring."""
    z, out = k.z_rim - RING_H / 2, RING_FIT + SNAP
    return [(r - 0.6, z - out - 0.6), (r, z - out), (r + out, z), (r, z + out), (r - 0.6, z + out + 0.6)]


def ring(k) -> Manifold:
    """As deep in the seam as the grips are; its tabs come out to the wall."""
    inner, r, z0, z1, e = k.r_lug + RING_FIT, k.r - GRIP, k.z_rim - RING_H, k.z_rim, 0.3
    m = turned([(inner + e, z0), (r, z0), (r, z1), (inner + e, z1), (inner, z1 - e), (inner, z0 + e)])
    z, d = (z0 + z1) / 2, SNAP + 0.1
    m -= turned([(inner - 1, z - d - 1), (inner + d, z), (inner - 1, z + d + 1)])
    front = tab(k) + rect(-TAB_WIDE / 2, z0, TAB_WIDE / 2, z1)
    return m + fronts(k, ext(front, inner - k.r, -e) + Manifold.batch_hull([ext(front, -e - 0.01, -e), ext(front.offset(-e), -0.01, 0.0)]))


def free(k) -> float:
    """Way: where the tongue's free end is past, and the base's lug begins."""
    return BUMP_AT + k.bump + math.degrees(0.9 / k.r_neck)


def tongue_size(k) -> tuple[float, float]:
    """mm along the neck: from the bump's middle to the tongue's free end, and back to its root."""
    end = math.radians(k.bump) * k.r_neck + 0.4
    return end, round(min(REACH, k.z_rim - 1.3 - end - k.z_floor - 0.3), 2)


def tongue(k) -> Manifold:
    """Springs in as a lug goes over its bump. It is held along one side, and its lower edge rises from there at 45 degrees: so it prints without supports, and bends along its layers, never across them."""
    end, root = tongue_size(k)
    low = k.z_rim - 0.6
    leaf = ext(CrossSection([[(-root - 1.5, k.z_deck - 0.5), (-root - 1.5, low - end - root - 1.5), (end, low), (end, k.z_deck - 0.5)]]), -TONGUE, 0.0)
    b, h = PRESS + CLEAR, 0.25
    leaf += Manifold.hull_points([(x * (h + (0 if out else b)), k.z_bump + z * (h + 0.05 + (0 if out else b)), b if out else 0.0) for x in (-1, 1) for z in (-1, 1) for out in (0, 1)] + [(0.0, k.z_bump, -0.3)])
    return wrapped(leaf.mirror((1, 0, 0)), k.r_neck, at_way(BUMP_AT), 1.0)


def pocket(k) -> Manifold:
    """The room round a tongue: in front of it, behind it, under it and past its end."""
    end, root = tongue_size(k)
    low, gap = k.z_rim - 0.6, 0.45
    room = CrossSection([[(-root, k.z_deck + 1), (-root, low - end - root - 0.7), (end + gap, low - 0.7 + gap), (end + gap, k.z_deck + 1)]])
    return wrapped(ext(room, -TONGUE - PRESS - 0.3, gap).mirror((1, 0, 0)), k.r_neck, at_way(BUMP_AT), 1.0)


def lid(k) -> Manifold:
    top = k.z_top
    wall = [(0, k.z_rim), *lip(k.r, k.z_rim, -1)[::-1], *soft(TOP_EDGE, k.r, top, -1)[::-1], (0, top)]
    wide = inside(k)
    room = turned([(0, k.z_rim - 1), (k.r_skirt, k.z_rim - 1), (k.r_skirt, k.z_deck + 0.8), (wide, k.z_deck + 0.8 + k.r_skirt - wide), (wide, k.z_ceiling - 0.8), (wide - 0.8, k.z_ceiling), (k.r_foam, k.z_ceiling), (k.r_foam, k.z_ceiling + FOAM),
                   (0, k.z_ceiling + FOAM)])
    m = turned(wall) - grips(k) - line_down(k, wall, k.z_rim, top) - label(k) - grooves(k) - room
    tip, z = k.r_neck + CLEAR, k.z_slope + CLEAR - UP
    lug = [(tip + 0.3, z - LID_LAND), (k.r_skirt + 0.5, z - LID_LAND), (k.r_skirt + 0.5, z + LUG + 0.5), (tip, z), (tip, z - LID_LAND + 0.3)]
    return (m + around(part_of(lug, 120 - POST - k.lug, 120 - POST))).simplify(FINE).trim_by_plane((0, 0, 1), k.z_rim)      # level again where it lies on the base


def inside(k) -> float:
    """The lid's inside over the lock: beside the heads, also of rounds that lean."""
    lean = k.long * math.sin(math.radians(3.0))
    return round(min(k.r_skirt, k.r_out + k.rim / 2 + lean + 0.3), 2)


def lock_test(k) -> dict:
    """The lock alone, to try before the can: the ring of the base that has the tongues and the lugs, and the lower end of the lid."""
    end, root = tongue_size(k)
    low = k.z_rim - 0.6 - end - root - 2.0
    hollow = turned([(k.r_neck - 3.2, 0.0), (k.r + 1, 0.0), (k.r + 1, k.z_deck + 1), (k.r_neck - 3.2, k.z_deck + 1)])
    return {"test-lock-base": (base(k, False) ^ hollow).trim_by_plane((0, 0, 1), max(low, k.z_floor + 3)), "test-lock-lid": lid(k).trim_by_plane((0, 0, -1), -(k.z_deck + 3.0))}


def printed(name, m) -> Manifold:
    """A part as it prints: the lid, and its end in the lock's test, on their top, and the ring with its tabs up; everything on the bed."""
    m = m.rotate((180, 0, 0)) if "lid" in name or name == "ring" else m
    return m.translate((0, 0, -m.bounding_box()[2]))


def rounds(k, nose="usual") -> Manifold:
    """Stand-ins of the rounds in their seats."""
    return N.stand_ins(k.cal, k.holes, k.z_floor + stands(k.cal, nose)[0], nose)


def lid_at(k, turn=0.0, up=0.0) -> Manifold:
    """The lid, so many degrees back from shut, so far up."""
    return lid(k).rotate((0, 0, turn)).translate((0, 0, up))
