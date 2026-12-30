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
from geometry import add, circle, ext, hexagon, rect, text2d         # noqa: E402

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
SKIRT = 2.0                             # the lid's wall where it goes over the base's neck
BEVEL, FOOT_BEVEL, FACETS = 5.0, 1.2, 12        # the lid's top edge, cut in so many faces; and the base's lower edge
# ---------------------------------------------------------------- one can on another: ribs under the base in grooves of the lid, in a honeycomb, which has 19 whole cells on every can and runs out over its edge
SINK, GROOVE, NARROW, EDGE = 0.8, 0.116, 0.7, 0.3     # how deep one goes into the other; a groove's width, of the lid's top; a rib is so much narrower; their edges on the print bed are cut back so far
ROOM = 0.35                             # between the base's rim and the lid's bevel
CELLS = [(q, r) for q in range(-3, 4) for r in range(-3, 4) if abs(q + r) <= 3]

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

# ---------------------------------------------------------------- how it looks
PITCH, SUNK, DEEP = 5.4, 0.45, 0.6      # the grip: hexagons so far apart, so far under the surface, with grooves so deep between them
WINDOW = 17.0                           # mm: smooth between two fields of them, for the label and the marks
LABEL, MARK = 0.5, 0.8                  # how deep they are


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
    k.z_floor = SINK + FLOOR
    heads = [k.z_floor + stands(cal, nose)[1] for nose in N.noses(cal)]
    k.z_head = round(max(heads), 2)
    k.z_ceiling = round(k.z_head + OVER_HEAD, 2)
    k.z_top = round(k.z_ceiling + FOAM + ROOF + SINK + 0.1, 2)
    k.z_deck = round(max(k.z_floor + N.least_deck_top(cal, 0.0, 10.0), min(PART_AT * k.z_top + LOCK_H, min(heads) - GRIPS)), 2)
    k.r_foam = round(min(math.hypot(*p) for p in at[-12 if len(at) == 19 else -9:]) - 0.5, 1)
    k.z_lug = k.z_deck - 0.3                                          # the top of the base's lugs
    k.z_slope = k.z_lug - LAND - LUG                                  # where their lower side meets the neck
    k.z_rim = round(k.z_slope + CLEAR - UP - LID_LAND - UNDER, 2)     # the lid's rim, on the base
    k.z_bump = k.z_rim + UNDER + LID_LAND / 2
    k.r_top = k.r - BEVEL                                             # the lid's top face, to the middle of an edge
    k.groove = round(GROOVE * k.r_top, 2)                             # the honeycomb between two cans: at its six corners half a millimetre of a tile is left at the edge
    k.cell = round((k.r_top - 0.5 - k.groove / 2) / 2.5, 2)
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


def wrapped(flat, r, middle, step=1.6) -> Manifold:
    """A flat piece bent round the axis: its x runs along the circle with radius r, from its middle, degrees; its y is up; its z out from r."""
    def bend(p):
        a = math.radians(middle) + p[:, 0] / r
        return np.column_stack([(r + p[:, 2]) * np.cos(a), (r + p[:, 2]) * np.sin(a), p[:, 1]])
    return flat.refine_to_length(step).warp_batch(bend)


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


def frustum(af0, z0, af1, z1, x=0.0, y=0.0, rot=0.0) -> Manifold:
    """A hexagon that is af0 across its flats at z0 and af1 at z1."""
    pts = [(*p, z) for af, z in ((af0, z0), (af1, z1)) for p in hexagon(af, x, y, rot).to_polygons()[0]]
    return Manifold.hull_points(pts)


# ---------------------------------------------------------------- the look: fields of hexagons, a label, marks
def field(k, z0, z1) -> tuple[list, float]:
    """The middles [(along the circle, height)] of the hexagons in a third of a wall from z0 to z1, and how far apart: whole ones only, in the middle of it."""
    wide, edge = 2 * math.pi * k.r / 3 - WINDOW, SUNK + DEEP + 0.5
    rows = max(1, int((z1 - z0 - 2 * edge - PITCH * 2 / math.sqrt(3)) / (PITCH * math.sqrt(3) / 2) + 1e-6) + 1)
    pitch = min(PITCH, (z1 - z0 - 2 * edge) * math.sqrt(3) / 2)
    n = int((wide - pitch) / pitch + 0.5) + 1
    out = [((i - (n - 1 - j % 2) / 2) * pitch, (z0 + z1) / 2 + (j - (rows - 1) / 2) * pitch * math.sqrt(3) / 2) for j in range(rows) for i in range(n - j % 2)]
    return out, pitch


def grips(k, z0, z1) -> Manifold:
    """What is cut from the outside for three fields of hexagons: each hexagon stands in a pit of its own shape. All sides are 45 degrees."""
    places, p = field(k, z0, z1)
    low = -SUNK - DEEP
    pits = add([frustum(p + 0.9 - 0.02, low, p + 0.9 + 2 * (1.0 - low), 1.0, x, y, 30.0) for x, y in places])
    left = add([frustum(p - 1.0 + 2 * DEEP, low - 0.01, p - 1.0, -SUNK, x, y, 30.0) for x, y in places])
    return around(wrapped(pits - left, k.r, -30.0))


def label(k, z, high) -> Manifold:
    return around(wrapped(ext(text2d(k.cal["label"], high, max_w=WINDOW - 3.5), -LABEL, 1.0).translate((0, z, 0)), k.r, -90.0, 1.0))


def mark(k, z, up=True) -> Manifold:
    """A triangle whose tip is at z, on the base (up) or on the lid: when it is shut they point at each other."""
    s = -1 if up else 1
    tri = CrossSection([[(0.0, z), (2.8, z + s * 3.0), (-2.8, z + s * 3.0)][::s]])
    return around(wrapped(ext(tri, -MARK, 1.0), k.r, -90.0))


# ---------------------------------------------------------------- the parts
def comb(k, z0, z1, wide, edge_z) -> Manifold:
    """The honeycomb that ribs and grooves make, so wide, from z0 to z1. Its edges are cut back at edge_z, on the print bed: ribs get narrower there, grooves wider."""
    f = lambda q, r: ((q + r / 2) * k.cell, r * k.cell * math.sqrt(3) / 2)      # noqa: E731
    inner, down = k.cell - wide, edge_z == z0
    cells = add([frustum(k.cell + wide, z0, k.cell + wide, z1, *f(*c), 30.0) for c in CELLS])
    holes_ = [frustum(inner, z0 - 0.5, inner, z1 + 0.5, *f(*c), 30.0) for c in CELLS]
    if down:                                                          # ribs under the base
        holes_ += [frustum(inner + 2 * EDGE + 0.2, z0 - 0.1, inner, z0 + EDGE, *f(*c), 30.0) for c in CELLS]
        return cells - add(holes_)
    return cells - add([h.trim_by_plane((0, 0, -1), -(edge_z - EDGE)) for h in holes_] + [frustum(inner, edge_z - EDGE - 0.001, inner - 2 * EDGE, edge_z, *f(*c), 30.0) for c in CELLS])


def base(k, ring=True) -> Manifold:
    """With the coloured ring it has a step for it; without it is as wide as the ring there."""
    r, foot = k.r, k.r_top + SINK + ROOM
    z_step = k.z_rim - (RING_H if ring else 0.0)
    body = turned([(0, 0), (r - FOOT_BEVEL, 0), (r, FOOT_BEVEL), (r, z_step - 0.4), (r - 0.4, z_step), (0, z_step)])
    if ring:
        step = k.r_lug
        body += turned([(0, z_step - 1), (step, z_step - 1), (step, k.z_rim - 0.4), (step - 0.3, k.z_rim - 0.1), (0, k.z_rim - 0.1)])
        body += around(part_of(snap(k, step), 70.0, 100.0))
    neck = turned([(0, z_step - 1), (k.r_neck, z_step - 1), (k.r_neck, k.z_deck - LEAD), (k.r_neck - LEAD, k.z_deck), (0, k.z_deck)])
    lug = [(k.r_neck - 1, k.z_lug), (k.r_lug - 0.3, k.z_lug), (k.r_lug, k.z_lug - 0.3), (k.r_lug, k.z_lug - LAND), (k.r_neck, k.z_slope), (k.r_neck - 1, k.z_slope)]
    post = [(k.r_neck - 1, k.z_lug - 0.5), (k.r_lug, k.z_lug - 0.5), (k.r_lug, k.z_rim - 0.5), (k.r_neck - 1, k.z_rim - 0.5)]
    m = body + neck + around(part_of(lug, free(k), 120.0)) + around(part_of(post, 120.0 - POST, 120.0))
    m = m - around(pocket(k)) + around(tongue(k))
    # underneath: a rim that goes round the lid of the can below, and ribs that go into its grooves
    m -= gem(foot + 0.1, -0.1, foot - SINK, SINK) - comb(k, -0.1, SINK, k.groove - NARROW, -0.1)
    hole = Manifold.cylinder(k.z_deck, k.hole / 2, k.hole / 2, 64).translate((0, 0, k.z_floor)) + Manifold.cylinder(LEAD + 0.5, k.hole / 2, k.hole / 2 + LEAD + 0.5, 64).translate((0, 0, k.z_deck - LEAD))
    m -= add([hole.translate((x, y, 0)) for x, y in k.holes])
    m += add([N.seat(k.cal).translate((x, y, k.z_floor - 0.01)) for x, y in k.holes])
    return m - grips(k, FOOT_BEVEL, z_step - 0.4) - mark(k, z_step - 0.7)


def gem(r0, z0, r1, z1) -> Manifold:
    """What twelve faces enclose, their middles r0 from the axis at z0 and r1 at z1."""
    pts = [(*p, z) for r, z in ((r0, z0), (r1, z1)) for p in CrossSection.circle(r / math.cos(math.pi / FACETS), FACETS).rotate(180 / FACETS).to_polygons()[0]]
    return Manifold.hull_points(pts)


def snap(k, r):
    """The ridge that keeps the coloured ring on, or the groove for it in the ring: at r, half as high as the ring."""
    z, out = k.z_rim - RING_H / 2, RING_FIT + SNAP
    return [(r - 0.6, z - out - 0.6), (r, z - out), (r + out, z), (r, z + out), (r - 0.6, z + out + 0.6)]


def ring(k) -> Manifold:
    inner, z0, z1, e = k.r_lug + RING_FIT, k.z_rim - RING_H, k.z_rim, 0.4
    m = turned([(inner + e, z0), (k.r - e, z0), (k.r, z0 + e), (k.r, z1 - e), (k.r - e, z1), (inner + e, z1), (inner, z1 - e), (inner, z0 + e)])
    z, d = (z0 + z1) / 2, SNAP + 0.1
    return m - turned([(inner - 1, z - d - 1), (inner + d, z), (inner - 1, z + d + 1)])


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
    r, top = k.r, k.z_top
    outside = turned([(0, k.z_rim), (r - 0.4, k.z_rim), (r, k.z_rim + 0.4), (r, top), (0, top)]) ^ gem(k.r_top, top, k.r_top + top, 0.0)
    wide = inside(k)
    room = turned([(0, k.z_rim - 1), (k.r_skirt, k.z_rim - 1), (k.r_skirt, k.z_deck + 0.8), (wide, k.z_deck + 0.8 + k.r_skirt - wide), (wide, k.z_ceiling - 0.8), (wide - 0.8, k.z_ceiling), (k.r_foam, k.z_ceiling), (k.r_foam, k.z_ceiling + FOAM),
                   (0, k.z_ceiling + FOAM)])
    m = outside - room
    tip, z = k.r_neck + CLEAR, k.z_slope + CLEAR - UP
    lug = [(tip + 0.3, z - LID_LAND), (k.r_skirt + 0.5, z - LID_LAND), (k.r_skirt + 0.5, z + LUG + 0.5), (tip, z), (tip, z - LID_LAND + 0.3)]
    m += around(part_of(lug, 120 - POST - k.lug, 120 - POST))
    z0, z1 = k.z_rim + 0.4, top - BEVEL
    return m - comb(k, top - SINK - 0.1, top + 0.1, k.groove, top + 0.1) - grips(k, z0, z1) - label(k, (z0 + z1) / 2 + 1.0, min(4.2, k.r / 7)) - mark(k, k.z_rim + 0.7, False)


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
    """A part as it prints: the lid, and its end in the lock's test, on their top; everything on the bed."""
    m = m.rotate((180, 0, 0)) if "lid" in name else m
    return m.translate((0, 0, -m.bounding_box()[2]))


def rounds(k, nose="usual") -> Manifold:
    """Stand-ins of the rounds in their seats."""
    return N.stand_ins(k.cal, k.holes, k.z_floor + stands(k.cal, nose)[0], nose)


def lid_at(k, turn=0.0, up=0.0) -> Manifold:
    """The lid, so many degrees back from shut, so far up."""
    return lid(k).rotate((0, 0, turn)).translate((0, 0, up))
