"""The pocket can: a round base whose holes hold rounds nose down, a lid on three lugs that turns shut over two clicks, a ring in the caliber's colour between them, and a dark inlay in the lid's top. Every size is here; checks.py looks at what comes out, build.py writes it.

    can(cid)       its sizes, all of them worked out from the caliber's                 base(k, ring), lid(k), inlay(k), ring(k), lock_test(k)      its parts, as they stand in a shut can
    sized(cid, at, apart, r_neck)      the same for other rounds in it: what the viewer's Custom size makes (custom.py)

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
from manifold3d import CrossSection, JoinType, Manifold, Mesh, Mesh64, OpType

ROOT = Path(__file__).resolve().parents[3]
sys.path[:0] = [str(ROOT / "products/cartridge-inserts/generator"), str(ROOT / "tools")]
import ammo                                                          # noqa: E402
import rubs as RB                                                    # noqa: E402
import nose as N                                                     # noqa: E402  how a round stands nose down: its seat and its hole
from geometry import add, circle, ext, rect, text2d                  # noqa: E402

CALIBERS = ammo.load()
SEG = 144


# ---------------------------------------------------------------- the rounds
MANY = {"22-lr": 19}                    # 12 otherwise: three in the middle, nine around them; 19 is one, six and twelve
ASIDE = 5.5                             # degrees: the twelve are turned so far, for each tongue to stand in the middle between two outer holes
WALL, HEADS = 1.2, 0.7                  # at least between two holes, and beside the outer ones; and between two rounds' heads
LEAD = 0.2                              # a hole is wider by this at its top, and the deck cut back so far at its edge, 45 degrees: more would leave a lip thinner than two lines between them. A nose finds its way in by its own shape
BESIDE = {"308-win": 0.3}               # mm: more round the outer holes, where the head of a long round that leans would meet the lid's lugs
LEANS, HEAD_FREE = 3.0, 0.3             # degrees: a round is taken to lean so far; and then there is still so much between its head and the lid, over the lock
PART_AT, GRIPS = 0.36, 10.2             # the lid begins about so far up the can: the deck is raised for it, as far as every head still stands so far over it, for two fingers
OVER_HEAD = 0.4                         # from the round that stands highest, whatever its nose, to the lid
FOAM, FOAM_IN = 2.0, 0.5                # a disc that may lie in the lid, over the rounds in the middle, flush: its thickness, and how far before the outer rounds' middles its place ends. The edge of a head that leans is up to 0.22 mm higher than upright, so nothing in the lid may stand out


# ---------------------------------------------------------------- the walls
FLOOR, ROOF = 1.2, 1.2                  # over the groove in the base's underside, and over the foam's place under the inlay: where they are thinnest
SKIRT = 2.3                             # the lid's wall where it goes over the base's neck
BEDDED = (0.9, 3.0)                     # the lid's top edge and the base's foot: both lie on the print bed, so each begins with so much at 45 degrees, and goes from there with this radius to upright
LIP = 1.0                               # the two edges at the seam: rounded so far
# ---------------------------------------------------------------- the inlay in the lid's top: two dark halves of a disc, and between them the lid itself shows as a bar. Each half's rim stands out, and goes into a groove under the next can, whichever way that is turned.
# So the base lies flat on the bed and needs no bridge but the groove's narrow roof; and the bar leaves the lid none longer than half a disc is deep
INLAY, BAR = 14.2, 6.0                  # its radius, and how wide the bar is: so the lid's roof over a half is a bridge of 11 mm
RECESS, UNDER_IT, LOW = 1.4, 0.1, 0.3   # how deep it lies in the lid; the room under it, for a bridge that sags; and how far the dark face is under the lid's
MOUTH = 0.2                             # the edge of its place begins so wide on the bed, at 45 degrees: a first layer that is squashed narrows it less, and more would show as a light line round the dark halves
ROUND_IT = 0.25                         # the room round a half: from a printer whose outlines are 0.1 mm too wide it still goes in. The one to tune, on the inlay alone
BEVEL = 0.3                             # a half's round edge begins so far in on its bed, at 45 degrees: it is tilted as it goes in, and needs the room
ENDS = 0.2                              # so much is off a half's two pointed ends: going in, it is further out than it will lie, and they would meet the round edge. From a printer 0.1 mm too wide it needs 0.1
HOOK, UNDER_BAR, LEDGE = 0.55, 0.7, 0.85        # how far its straight edge reaches under the bar's, how far there is room for it, and from how high over its underside the bar's edge is over it. A drop of glue holds it, and this edge keeps it in line
RIDGE, RIDGE_TOP = 0.7, 0.6             # how high the rim stands over the lid, and how wide it is there; its sides are at 45 degrees
DEEP, PLAY = 1.0, 0.3                   # how deep the groove under the base is, and the room beside the rim in it
SHORT = dict(bar=1.0, half=2.0)         # the bar's undercut ends so far before the round edge, and the half's own edge under it, at each end


# ---------------------------------------------------------------- the lock. A lug of the base has its lower side at 45 degrees, and the lid's lug under it its upper side: so both print without supports, and lie on each other whole
LUG, CLEAR = 1.4, 0.3                   # how far a lug of the base stands out; from it to the lid's wall, and from the lid's lug to the neck
LAND, LID_LAND = 1.0, 1.2               # how high a lug is at its tip: the base's, the lid's
UP, UNDER = 0.25, 0.3                   # how far the lid can be lifted when it is shut; under its lugs, so that they don't rub
LUG_DOWN, LUG_EDGE = 0.3, 0.3           # a base's lug begins so far under the deck; and its outer corner, and the lower one of the lid's, is cut back so far, 45 degrees
POST_DOWN = 0.5                         # the posts begin so far under the lugs' top
POST = 8.0                              # degrees: a post under the end of each of the base's lugs stops the lid both ways
BUMP_AT = (120 - POST) / 2              # way: a bump on a springy tongue, in the middle between two posts: the lid's lug is before it when it is open, and behind it when it is shut
TONGUE, PRESS, REACH = 0.9, 0.35, 6.5    # its thickness, two lines; how far the lug presses it in as it goes over it; and how long it is, from the bump back to where it is held, if the base is deep enough
BUMP, BUMP_HIGH = 0.25, 0.05            # half as wide as a bump is on top, along the neck; and so much more up and down
END, FREE = 0.4, 0.9                    # from a bump's foot to its tongue's free end, and from that foot on to where the base's lug begins
TONGUE_LOW, TONGUE_DOWN = 0.6, 0.5      # a tongue's free end reaches so far under the lid's rim; and its upper edge is so far under the deck
ROOM = dict(front=0.45, behind=0.3, under=0.7, floor=0.3)        # round a tongue: in front of it and past its end; behind it when it is pressed in; under it; and from there down to the can's floor at least
LOCK_H = 0.3 + LAND + LUG - CLEAR + UP + LID_LAND + UNDER        # from the lid's rim to the deck
SLACK = 0.4                             # mm: from the bump to the lug, open or shut
RING_H, RING_FIT, SNAP = 1.8, 0.2, 0.2  # the coloured ring: how high; between it and what it goes over; and how far it has to give to go on
RING_EDGE, SNAP_ROOM = 0.3, 0.1         # its edges, and its pills', at 45 degrees; and how much wider its groove is than the ridge
SNAP_AT, SNAP_IN = (70.0, 100.0), 0.6   # way: where the ridge is; and how far its slopes go on into the base
STEP_EDGE, STEP_DOWN = 0.3, 0.1         # what the ring goes over: its upper corner, and how far it stays under the lid's rim
ROOM_IN = dict(over=0.8, corner=0.8)    # the lid's inside: how far over the deck it gets narrower, and how far its corner under the roof is cut back


# ---------------------------------------------------------------- how it looks: two plain rounds with a deep seam between them, and few marks. A thin line runs from the bar's nose over the lid's edge down to the seam, and meets a lying pill there when the can is shut, a small circle when it is open
SEAM, GAP = 1.3, 1.6                    # how deep the seam is; and how high without the coloured ring: with it, it is the ring's
GRIP, GRIP_WIDE = 0.9, 0.4              # three upright pills to hold it by, across lid and base: how deep, with sides at 45 degrees, and how wide, of the can's radius
GRIP_AT = -30.0                         # the first one's middle, degrees: halfway between two fronts
GRIP_LINE = [(-3.5, -3.5), *[(GRIP - 0.3 + s, GRIP - 0.3 * (1 - s) ** 2) for s in np.linspace(0, 0.6, 4).tolist()], (GRIP + 0.8, GRIP + 0.07)]      # its outlines, one in the other, [(how far in, how deep), ...]: over the wall and 45 degrees down, round, and on past the floor, which is round like the wall
GRIP_LOW, GRIP_LID, GRIP_MOST, GRIP_LONG = 3.6, 0.6, 27.0, 0.2       # from the bed to their lower end; how far they go up the lid, of its height, and at most; what is at least straight between their round ends
LINE, CUT = 0.6, 0.5                    # the thin lines: how wide, how deep
PILL, PILL_WIDE, PILL_ROOM = 3.6, 9.0, 0.2       # the ring comes out to the wall as three lying pills: how high, how wide, and the room round them. They keep it from turning
LARGE = 75.0                            # mm across: in a larger can than this a few low edges are longer, so the little circle's lower one is bevelled there
DOT, DOT_DOWN = 1.4, 3.4                # the small circles: their radius; and how far the base's is under its upper edge
NOSE = dict(clear=0.3, inside=1.2, up=0.2)           # the bar's nose: its line begins so far outside the inlay's place; the circle in it is so far inside, and so far up from its middle
FINE = 0.002                            # what is less than this from a straight line is on it: a needle of a triangle on a smooth wall looks like a scratch in the viewer
LABEL, FRAME, BOLD = 0.5, 0.6, 0.05     # how deep the caliber's name is, how wide the line round it, and by how much its letters are bolder all round
TAB = dict(end=2.4, grip=0.9, before=1.7, over=1.8, up=2.0, open=0.1)       # its round end, left of the front's middle; the letters' room, from the grip and to that end; over and under them; from the lid's rim; and how much more than the line is left out at the grip
CAP, CAP_PART, SPACE = 4.6, 6.4, 0.5     # the letters: at most so high, and the can's radius over this; between two words, of their height
READ = 3.0                              # lower letters can't be read in print: then only the name's first word stands there, which is its number
BESIDE_EDGE = 0.06                      # a corner of a drawing stays so far from an edge between two of the wall's flat faces
LOCK_TEST = dict(inside=3.2, under=2.0, floor=3.0, over=3.0)     # the lock's test: how far inside the neck's wall it is cut off; how much is left under the tongues' rooms, but no lower than so far over the floor; and of the lid, so much over the deck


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
    return sized(cid, *holes(cid))


def sized(cid, at, apart, r_neck=None) -> SimpleNamespace:
    """The can for rounds that stand at these places, at least so far apart. r_neck: the base's neck; not given, it is as tight as it can be."""
    cal = CALIBERS[cid]
    k = SimpleNamespace(id=cid, cal=cal, holes=at, apart=apart, hole=N.body_hole(cal), rim=cal["cartridge"]["rim_diameter"], long=cal["cartridge"]["overall_length"])
    far = [math.hypot(*p) for p in at]
    beside = k.hole / 2 + WALL + BESIDE.get(cid, 0.0)
    k.r_neck = r_neck or round(max(far) + beside, 2)
    k.r_out = max(max(far), k.r_neck - beside - 0.01)                 # the outer rounds' middles; in a can with room to spare, where they could be: r_neck is rounded, so a hundredth less
    k.r_lug = round(k.r_neck + LUG, 2)
    k.r_skirt = round(k.r_lug + CLEAR, 2)                             # the lid's inside where it goes over the neck
    k.r = round(k.r_skirt + SKIRT, 2)
    k.z_floor = DEEP + FLOOR
    heads = [k.z_floor + stands(cal, nose)[1] for nose in N.noses(cal)]
    k.z_head = round(max(heads), 2)
    k.z_ceiling = round(k.z_head + OVER_HEAD, 2)
    k.z_top = round(k.z_ceiling + FOAM + ROOF + RECESS, 2)            # the lid's flat top
    k.high = round(k.z_top + RIDGE, 2)                                # with the inlay's rim
    k.z_deck = round(max(k.z_floor + N.least_deck_top(cal, 0.0, 10.0), min(PART_AT * (k.z_ceiling + FOAM + 2.0) + LOCK_H, min(heads) - GRIPS)), 2)
    k.r_foam = round(min(r for r in far if r > max(far) - apart / 2) - FOAM_IN, 1)      # under 0, with one round in the middle: no place for it
    k.z_lug = k.z_deck - LUG_DOWN                                     # the top of the base's lugs
    k.z_slope = k.z_lug - LAND - LUG                                  # where their lower side meets the neck
    k.z_rim = round(k.z_slope + CLEAR - UP - LID_LAND - UNDER, 2)     # the lid's rim, on the base
    k.z_bump = k.z_rim + UNDER + LID_LAND / 2
    k.grip_high = k.z_rim + min(GRIP_LID * (k.z_top - k.z_rim), GRIP_MOST)      # its upper end
    k.grip = min(GRIP_WIDE * k.r / 2, (k.grip_high - GRIP_LOW - GRIP_LONG) / 2)      # half a grip's width; in a wide, low can no wider than it is high
    k.r_top = round(k.r - reach(BEDDED)[0], 2)                        # the lid's flat top, and the base's flat foot
    k.r_inlay, k.bar = INLAY, BAR                                     # the hollow for it
    k.r_ridge = round(k.r_inlay - 0.15 - LOW - RIDGE - RIDGE_TOP / 2, 2)      # the middle of its rim, and of the groove under the next can. Not ROUND_IT: to tune the inlay's fit mustn't move the rim from the grooves of the bases that are printed
    k.nose = round(k.r_inlay + k.bar / 2, 2)                          # how far the bar's nose reaches, to the front
    k.pitch = k.z_top                                                 # from one can to the next on it
    bump = PRESS + CLEAR + BUMP                                       # half as wide as it is, at the neck: its sides are 45 degrees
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
    half, z0, z1 = k.grip, GRIP_LOW, k.grip_high
    # Its outline has a corner wherever it crosses an edge between two of the wall's flat faces, and one between them. One just beside such an edge would leave a sliver of a triangle, which the viewer shades as a crease up the wall
    edge = [math.acos(k.r * math.radians(360 / SEG) * j / half) for j in range(int(half / (k.r * math.radians(360 / SEG))), -1, -1)]
    edge = [*np.linspace(0, edge[0], 4)[:-1], *edge]
    quarter = sorted({*edge, *((a + b) / 2 for a, b in zip(edge, edge[1:]))})
    ends = [(z, first + a) for z, first in ((z1 - half, 0.0), (z0 + half, math.pi)) for a in [*quarter, *(math.pi - a for a in quarter[-2::-1])]]
    n, rings = len(ends), [[((half - in_) * math.cos(a), z + (half - in_) * math.sin(a), -deep) for z, a in ends] for in_, deep in [GRIP_LINE[0], (0.0, 0.0), *GRIP_LINE[1:]]]
    faces = [t for i in range(len(rings) - 1) for j in range(n) for a, b, c, d in [(i * n + j, i * n + (j + 1) % n, (i + 1) * n + j, (i + 1) * n + (j + 1) % n)] for t in ((a, c, b), (b, c, d))]
    faces += [(0, j, j + 1) for j in range(1, n - 1)] + [((len(rings) - 1) * n + a for a in (0, j + 1, j)) for j in range(1, n - 1)]
    pill = Manifold(Mesh(np.array([p for ring in rings for p in ring], np.float32), np.array([[*f] for f in faces], np.uint32)))
    return around(bent(pill, k.r, GRIP_AT) - turned([(0, z0 - 4), (k.r - GRIP, z0 - 4), (k.r - GRIP, z1 + 4), (0, z1 + 4)]))


def combed(m, r, thin=0.01) -> Manifold:
    """The same solid without triangles that are thin as a hair: one of those looks any way, and the viewer draws it as a scratch or shades a crease. Two corners less than `thin` apart become one; and where three lie almost on a line, the long edge is turned over to the triangle beyond. Nothing moves by more than `thin`, and nothing at all less than r from the axis: what fits another part stays exact."""
    mesh = m.to_mesh64()
    at, tris = np.asarray(mesh.vert_properties)[:, :3].copy(), [tuple(t) for t in np.asarray(mesh.tri_verts).tolist()]
    outer = np.hypot(at[:, 0], at[:, 1]) > r

    def shape(t):                                                    # its height over its longest edge, that edge, and which way it looks
        p = at[list(t)]
        long = [math.dist(p[i], p[(i + 1) % 3]) for i in range(3)]
        i, up = int(np.argmax(long)), np.cross(p[1] - p[0], p[2] - p[0])
        area = math.sqrt(up @ up)
        return area / max(long[i], 1e-12), i, up / max(area, 1e-15)

    for _ in range(4):
        T = np.array(tris)
        pairs = np.unique(np.sort(np.vstack([T[:, [0, 1]], T[:, [1, 2]], T[:, [2, 0]]]), axis=1), axis=0)
        near = pairs[(np.linalg.norm(at[pairs[:, 0]] - at[pairs[:, 1]], axis=1) < thin) & outer[pairs].all(axis=1)].tolist()
        round_, busy, gone = {v: [] for pair in near for v in pair}, set(), {}
        for n, t in enumerate(tris):
            for v in t:
                if v in round_:
                    round_[v].append(n)
        for keep, drop in [q for a, b in near for q in ((a, b), (b, a))]:
            beside = [{v for n in round_[u] for v in tris[n]} - {u} for u in (keep, drop)]
            if busy & (beside[0] | beside[1]) or len(beside[0] & beside[1]) != 2:      # one that is changed already, or a neck that would close
                continue
            stay = [(shape(tris[n]), shape([keep if v == drop else v for v in tris[n]])) for n in round_[drop] if keep not in tris[n]]
            if all(old[0] < thin or old[2] @ new[2] > 0.999 for old, new in stay):
                gone[drop] = keep
                busy |= beside[0] | beside[1]
        tris = [t for t in (tuple(gone.get(v, v) for v in t) for t in tris) if len(set(t)) == 3]
        if not gone:
            break
    edges = {(t[i], t[(i + 1) % 3]): n for n, t in enumerate(tris) for i in range(3)}
    todo = [n for n, t in enumerate(tris) if shape(t)[0] < thin]
    for _ in range(6):
        again = []
        for n in todo:
            high, i, _ = shape(tris[n])
            a, b, c = (tris[n][(i + j) % 3] for j in range(3))
            if high >= thin:
                continue
            other = edges[b, a]
            d = next(v for v in tris[other] if v not in (a, b))
            new, look = ((a, d, c), (d, b, c)), shape(tris[other])[2]
            shapes = [shape(t) for t in new]
            if not outer[[a, b, c, d]].all() or (c, d) in edges or (d, c) in edges or min(x[0] for x in shapes) <= high or min(x[2] @ look for x in shapes) < 0.99:
                continue
            del edges[a, b], edges[b, a]
            tris[n], tris[other] = new
            for k, t in ((n, new[0]), (other, new[1])):
                edges.update({(t[j], t[(j + 1) % 3]): k for j in range(3)})
            again += [k for k, x in zip((n, other), shapes) if x[0] < thin]
        todo = again
    used = {v: n for n, v in enumerate(sorted({v for t in tris for v in t}))}
    return Manifold(Mesh64(at[list(used)], np.array([[used[v] for v in t] for t in tris], np.uint64)))


def fronts(k, m, r=None) -> Manifold:
    """A flat piece on each of the three fronts, bent round the wall."""
    return around(wrapped(m, r or k.r, -90.0, 1.0))


def carved(k, flat, deep) -> Manifold:
    """What cuts a flat drawing into the wall at each front, so deep. It is cut up along the edges between the wall's flat faces, and a corner almost on one of them is put a little beside it: so nothing leaves a sliver, which the viewer would draw as a scratch."""
    face = k.r * math.radians(360 / SEG)

    def clear(x):
        line = round(x / face) * face
        return x if abs(x - line) > BESIDE_EDGE else line + math.copysign(BESIDE_EDGE, x - line)
    flat = CrossSection([[(clear(x), y) for x, y in p] for p in flat.to_polygons()])
    x0, y0, x1, y1 = flat.bounds()
    strips = [flat ^ rect(j * face, y0 - 1, (j + 1) * face, y1 + 1) for j in range(math.floor(x0 / face), math.ceil(x1 / face))]
    return around(add([bent(ext(c, -deep, 1.0), k.r, -90.0) for c in strips if not c.is_empty()]))


def skin(line) -> Manifold:
    """The outermost CUT of what a line [(radius, height), ...] makes, over its edges too."""
    line = [(-9.0, line[0][1]), *line[1:-1], (-9.0, line[-1][1])]
    whole = CrossSection([line if _ccw(line) else line[::-1]])
    return Manifold.revolve(whole - whole.offset(-CUT, JoinType.Round), SEG)


def thin(sections) -> CrossSection:
    """Only the outline of a shape, LINE wide."""
    return sections - sections.offset(-LINE, JoinType.Round)


def pill(x0, x1, y0, y1) -> CrossSection:
    """A bar with round ends, lying or upright."""
    r = min(x1 - x0, y1 - y0) / 2
    return CrossSection.batch_hull([circle(r, x, y) for x, y in ((x0 + r, y0 + r), (x1 - r, y1 - r))])


def marks(k) -> Manifold:
    """On the lid: the bar's nose, outside the inlay, with a small circle in it, and the line from there over the edge down to the seam."""
    nose = thin(pill(-k.bar / 2, k.bar / 2, -k.nose, 0.0)) - circle(k.r_inlay + NOSE["clear"])
    dot = thin(circle(min(DOT, k.bar / 2 - NOSE["inside"]), 0, k.bar / 2 - k.nose - NOSE["up"]))
    wall = [(0, k.z_rim), *lip(k.r, k.z_rim, -1)[::-1], *soft(BEDDED, k.r, k.z_top, -1)[::-1], (0, k.z_top)]
    return ext(nose + dot, k.z_top - CUT, k.z_top + 1) + (skin(wall) ^ ext(rect(-LINE / 2, -k.r - 1, LINE / 2, LINE / 2 - k.nose), k.z_rim - 1, k.z_top + 1))


def lettered(text, cap, wide) -> tuple[CrossSection, float]:
    """The caliber's name, with less room between its words than a typewriter leaves, and a little bolder: so its lines are wide enough to print. And how high its letters are: lower than cap if it would be too wide."""
    out, x = CrossSection(), 0.0
    for word in text.split():
        w = text2d(word, cap)
        x0, _, x1, _ = w.bounds()
        out, x = out + w.translate((x - x0, 0)), x + x1 - x0 + SPACE * cap
    x -= SPACE * cap
    s = min(1.0, (wide - 2 * BOLD) / x)
    return out.translate((-x / 2, 0)).scale((s, s)).offset(BOLD, JoinType.Round), cap * s


def named(text, cap, wide) -> CrossSection:
    """The name, or only its first word where the whole couldn't be read."""
    name, high = lettered(text, cap, wide)
    return name if high >= READ else lettered(text.split()[0], cap, wide)[0]


def label(k) -> Manifold:
    """The caliber on the lid, left of each front's middle, in a tab drawn with a thin line: one end is round, the other open at the grip."""
    first, last = k.grip - GRIP - k.r * math.radians(60), -TAB["end"]
    left, right = first + GRIP + TAB["grip"], last - TAB["before"]
    name = named(k.cal["label"], min(CAP, k.r / CAP_PART), right - left)
    half = (name.bounds()[3] - name.bounds()[1]) / 2 + TAB["over"]
    tab = CrossSection([[(first, -half), *[(last - half + half * math.cos(a), half * math.sin(a)) for a in np.linspace(-math.pi / 2, math.pi / 2, 37)], (first, half)]])
    frame = tab - tab.offset(-FRAME) - rect(first - 1, FRAME - half, first + FRAME + TAB["open"], half - FRAME)
    z = k.z_rim + TAB["up"] + half
    return carved(k, (frame + name.translate(((left + right) / 2, 0))).translate((0, z)), LABEL)


def lying(k, more=0.0) -> CrossSection:
    """One of the ring's pills, seen from the front, so much larger all round. Its upper edge lies on the bed as the ring prints: so its ends begin there at 45 degrees and are round from there."""
    w, r, mid = PILL_WIDE / 2 - PILL / 2, PILL / 2, k.z_rim - PILL / 2
    end = [(w + r * math.cos(a), mid + r * math.sin(a)) for a in np.linspace(-math.pi / 2, math.pi / 4, 28)] + [(w + r * (math.sqrt(2) - 1), mid + r)]
    out = CrossSection([[*end, *[(-x, z) for x, z in end[::-1]]]])
    return out.offset(more, JoinType.Round) if more else out


# ---------------------------------------------------------------- the parts
def groove(k) -> Manifold:
    """Under the base, for the rim of the inlay below: PLAY wider at every height, and round, so a can stands on another whichever way it is turned."""
    top = RIDGE_TOP / 2 + PLAY + RIDGE - DEEP
    return turned([(k.r_ridge - top - DEEP - 0.1, -0.1), (k.r_ridge + top + DEEP + 0.1, -0.1), (k.r_ridge + top, DEEP), (k.r_ridge - top, DEEP)])


def hollow(k) -> Manifold:
    """What the inlay lies in: two halves, with the bar between them. Its edge is cut back on the bed, and the bar is undercut for the halves' straight edges: level above as a print can be, and back at 45 degrees to the roof, so the roof is a bridge no longer than the opening."""
    roof, r, b = k.z_top - RECESS, k.r_inlay, k.bar / 2
    held = roof + UNDER_IT + LEDGE
    half = lambda more: circle(r + more) ^ rect(b - more, -99, 99, 99)      # noqa: E731
    m = ext(half(0.0), roof, k.z_top + 1)
    m += Manifold.hull_points([(x, y, z) for more, z in ((0.0, k.z_top - MOUTH), (MOUTH, k.z_top), (MOUTH, k.z_top + 1)) for x, y in half(more).to_polygons()[0]])
    long = math.sqrt(r ** 2 - b ** 2) - SHORT["bar"]
    m += Manifold.hull_points([(x, y * long, z) for y in (-1, 1) for x, z in ((b + 0.5, roof), (b, roof), (b - UNDER_BAR, roof + UNDER_BAR), (b - UNDER_BAR, held), (b + 0.5, held))])
    return (m + m.rotate((0, 0, 180))).trim_by_plane((0, 0, 1), roof)      # nothing goes into the roof: a slicer lays its bridge over the short way only if it is flat


def inlay(k) -> Manifold:
    """Its two halves, as they lie in the lid, with the same room all round. They are alike."""
    z0, z1, edge = k.z_top - RECESS + UNDER_IT, k.z_top - LOW, k.bar / 2 + ROUND_IT
    r, up, held = k.r_inlay - ROUND_IT, RIDGE_TOP / 2 + LOW + RIDGE, z0 + LEDGE - 0.1
    rim = turned([(k.r_ridge - up, z1), (k.r_ridge + up, z1), (k.r_ridge + RIDGE_TOP / 2, k.high), (k.r_ridge - RIDGE_TOP / 2, k.high)])
    m = turned([(0, z0), (r - BEVEL, z0), (r, z0 + BEVEL), (r, z1), (0, z1)]) + (rim ^ ext(circle(r), 0, 200))
    m = m.trim_by_plane((1, 0, 0), edge).trim_by_plane((1, 0, -1), (edge - z1) / math.sqrt(2))      # the rim's ends lean back like its sides
    tip = math.sqrt(r ** 2 - edge ** 2)
    m, long = m.trim_by_plane((0, 1, 0), ENDS - tip).trim_by_plane((0, -1, 0), ENDS - tip), tip - SHORT["half"]
    m += Manifold.hull_points([(edge + x, y * long, z) for y in (-1, 1) for x, z in ((0.5, z0), (0, z0), (-HOOK, z0 + HOOK), (-HOOK, held), (0.5, held))])
    return m + m.rotate((0, 0, 180))


def base(k, ring=True) -> Manifold:
    """With the coloured ring it has a step for it, and a notch for each of its pills; without it, a narrow gap under the lid, and a pill's outline where one would be."""
    r, z_step = k.r, k.z_rim - (RING_H if ring else GAP)
    wall = [(0, 0), *soft(BEDDED, r, 0.0, 1), *lip(r, z_step, 1), (0, z_step)]
    z = z_step - DOT_DOWN - DOT                                       # where the lid's line is when it is open: a short line that ends in a circle, in the grip
    mark = circle(DOT, 0, z) - circle(DOT - LINE, 0, z) + rect(-LINE / 2, z + DOT - 0.2, LINE / 2, z_step + 1)
    mark = ext(mark, -CUT, 1.0)
    if 2 * r > LARGE:
        low, half = z - DOT + LINE, DOT - LINE
        mark += Manifold.hull_points([(x, low + up, out) for x in (-half, half) for up, out in ((0.0, -CUT), (0.0, 1.0), (CUT + 1.0, 1.0))]) ^ ext(circle(DOT - LINE / 2, 0, z), -CUT, 1.0)
    mark = fronts(k, mark, r - GRIP).rotate((0, 0, k.turn))
    if ring:
        step = k.r_lug
        cut = fronts(k, ext(lying(k, PILL_ROOM), step - r, 1.0))
        core = turned([(0, z_step - 1), (step, z_step - 1), (step, k.z_rim - STEP_DOWN - STEP_EDGE), (step - STEP_EDGE, k.z_rim - STEP_DOWN), (0, k.z_rim - STEP_DOWN)]) + around(part_of(snap(k, step), *SNAP_AT))
    else:
        cut = fronts(k, ext(thin(lying(k)), -CUT, 1.0))
        core = turned([(0, z_step - 1), (r - SEAM, z_step - 1), (r - SEAM, k.z_rim), (0, k.z_rim)]) - mark
    # only the outside is made simpler, and it is cut level again where the ring lies on it: the lid's seat and the lock stay exact, and their walls are as thin as they may be
    body = (turned(wall) - grips(k) - cut - mark).simplify(FINE).trim_by_plane((0, 0, -1), -z_step) + core
    neck = turned([(0, z_step - 1), (k.r_neck, z_step - 1), (k.r_neck, k.z_deck - LEAD), (k.r_neck - LEAD, k.z_deck), (0, k.z_deck)])
    lug = [(k.r_neck - 1, k.z_lug), (k.r_lug - LUG_EDGE, k.z_lug), (k.r_lug, k.z_lug - LUG_EDGE), (k.r_lug, k.z_lug - LAND), (k.r_neck, k.z_slope), (k.r_neck - 1, k.z_slope)]
    post = [(k.r_neck - 1, k.z_lug - POST_DOWN), (k.r_lug, k.z_lug - POST_DOWN), (k.r_lug, k.z_rim - 0.5), (k.r_neck - 1, k.z_rim - 0.5)]
    m = body + neck + around(part_of(lug, free(k), 120.0)) + around(part_of(post, 120.0 - POST, 120.0))
    m = m - around(pocket(k)) + around(tongue(k))
    m -= groove(k)
    hole = Manifold.cylinder(k.z_deck, k.hole / 2, k.hole / 2, 64).translate((0, 0, k.z_floor)) + Manifold.cylinder(LEAD + 0.5, k.hole / 2, k.hole / 2 + LEAD + 0.5, 64).translate((0, 0, k.z_deck - LEAD))
    m -= add([hole.translate((x, y, 0)) for x, y in k.holes])
    m += add([N.seat(k.cal).translate((x, y, k.z_floor - 0.01)) for x, y in k.holes])
    return combed(m, r - SEAM - 0.2)


def snap(k, r):
    """The ridge that keeps the coloured ring on, or the groove for it in the ring: at r, half as high as the ring."""
    z, out = k.z_rim - RING_H / 2, RING_FIT + SNAP
    return [(r - SNAP_IN, z - out - SNAP_IN), (r, z - out), (r + out, z), (r, z + out), (r - SNAP_IN, z + out + SNAP_IN)]


def ring(k) -> Manifold:
    """Deep in the seam; its three pills come out to the wall."""
    inner, r, z0, z1, e = k.r_lug + RING_FIT, k.r - SEAM, k.z_rim - RING_H, k.z_rim, RING_EDGE
    m = turned([(inner + e, z0), (r, z0), (r, z1), (inner + e, z1), (inner, z1 - e), (inner, z0 + e)])
    z, d = (z0 + z1) / 2, SNAP + SNAP_ROOM
    m -= turned([(inner - 1, z - d - 1), (inner + d, z), (inner - 1, z + d + 1)])
    front = lying(k)
    return combed(m + fronts(k, ext(front, inner - k.r, -e) + Manifold.batch_hull([ext(front, -e - 0.01, -e), ext(front.offset(-e), -0.01, 0.0)])), r - 0.05)


def free(k) -> float:
    """Way: where the tongue's free end is past, and the base's lug begins."""
    return BUMP_AT + k.bump + math.degrees(FREE / k.r_neck)


def tongue_size(k) -> tuple[float, float]:
    """mm along the neck: from the bump's middle to the tongue's free end, and back to its root."""
    end = math.radians(k.bump) * k.r_neck + END
    return end, round(min(REACH, k.z_rim - TONGUE_LOW - ROOM["under"] - end - k.z_floor - ROOM["floor"]), 2)


def tongue(k) -> Manifold:
    """Springs in as a lug goes over its bump. It is held along one side, and its lower edge rises from there at 45 degrees: so it prints without supports, and bends along its layers, never across them."""
    end, root = tongue_size(k)
    low = k.z_rim - TONGUE_LOW
    leaf = ext(CrossSection([[(-root - 1.5, k.z_deck - TONGUE_DOWN), (-root - 1.5, low - end - root - 1.5), (end, low), (end, k.z_deck - TONGUE_DOWN)]]), -TONGUE, 0.0)
    b, h = PRESS + CLEAR, BUMP
    leaf += Manifold.hull_points([(x * (h + (0 if out else b)), k.z_bump + z * (h + BUMP_HIGH + (0 if out else b)), b if out else 0.0) for x in (-1, 1) for z in (-1, 1) for out in (0, 1)] + [(0.0, k.z_bump, -0.3)])
    return wrapped(leaf.mirror((1, 0, 0)), k.r_neck, at_way(BUMP_AT), 1.0)


def pocket(k) -> Manifold:
    """The room round a tongue: in front of it, behind it, under it and past its end."""
    end, root = tongue_size(k)
    low, gap = k.z_rim - TONGUE_LOW, ROOM["front"]
    room = CrossSection([[(-root, k.z_deck + 1), (-root, low - end - root - ROOM["under"]), (end + gap, low - ROOM["under"] + gap), (end + gap, k.z_deck + 1)]])
    return wrapped(ext(room, -TONGUE - PRESS - ROOM["behind"], gap).mirror((1, 0, 0)), k.r_neck, at_way(BUMP_AT), 1.0)


def lid(k) -> Manifold:
    top = k.z_top
    wall = [(0, k.z_rim), *lip(k.r, k.z_rim, -1)[::-1], *soft(BEDDED, k.r, top, -1)[::-1], (0, top)]
    wide, up, corner = inside(k), k.z_deck + ROOM_IN["over"], ROOM_IN["corner"]
    foam = [(k.r_foam, k.z_ceiling), (k.r_foam, k.z_ceiling + FOAM), (0, k.z_ceiling + FOAM)] if k.r_foam > 0 else [(0, k.z_ceiling)]
    room = turned([(0, k.z_rim - 1), (k.r_skirt, k.z_rim - 1), (k.r_skirt, up), (wide, up + k.r_skirt - wide), (wide, k.z_ceiling - corner), (wide - corner, k.z_ceiling), *foam])
    m = (turned(wall) - grips(k) - marks(k) - label(k)).simplify(FINE) - hollow(k) - room
    tip, z = k.r_neck + CLEAR, k.z_slope + CLEAR - UP
    lug = [(tip + LUG_EDGE, z - LID_LAND), (k.r_skirt + 0.5, z - LID_LAND), (k.r_skirt + 0.5, z + LUG + 0.5), (tip, z), (tip, z - LID_LAND + LUG_EDGE)]
    return combed((m + around(part_of(lug, 120 - POST - k.lug, 120 - POST))).simplify(FINE).trim_by_plane((0, 0, 1), k.z_rim), k.r - SEAM - 0.2)      # level again where it lies on the base


def inside(k) -> float:
    """The lid's inside over the lock: beside the heads, also of rounds that lean."""
    return round(min(k.r_skirt, k.r_out + beside_head(k)), 2)


def beside_head(k) -> float:
    """How far past a round's middle its head reaches as it leans, and the room beside it."""
    return k.rim / 2 + k.long * math.sin(math.radians(LEANS)) + HEAD_FREE


def rubs(k, with_ring, places, press, mu) -> list:
    """Where it rubs, for the viewer (products/README.md, "Rubs"): the lid's rim on what is under it, its three lugs under the base's and over their clicks, and a can on the one below: on that one's flat lid, with the inlay's rim in
    its groove. The inlay itself is glued in. places: the "at" of each part; press: how hard a lug presses on a click as it goes over it, N, and mu, the friction: the checks'."""
    t, tip, low, free_ = RB.THICK, k.r_neck + CLEAR, k.z_slope + CLEAR - UP, k.r_lug - 0.05      # low: where the slope of a lid's lug begins
    lid_, inlay_, axis = places["lid"][2], places["inlay"][2], (0, 0)
    under, (x, y, z) = ("ring", places["ring"]) if with_ring else ("base", (0, 0, 0))
    seat, top = (k.r_lug + RING_FIT + 0.35, k.r - SEAM - 0.05), (k.r_inlay + MOUTH + 0.1, k.r_top - 0.05)      # what of the lid's rim lies on that; and of its top, on the next can's foot: outside the inlay, ...
    bar = lambda which, z: RB.flat(which, 0, 0, z, (k.bar / 2 - 0.3, k.r_ridge - 1.5))      # noqa: E731  ... and the bar between its halves
    over, bump = k.r_neck + PRESS + CLEAR, 0.25                       # a bump's flat top: where, and half as wide
    at = [(over * math.cos(a), over * math.sin(a)) for a in (math.radians(-90 + 120 * i) for i in range(3))]
    edge = degrees_free(k)
    side = RIDGE_TOP / 2 + RIDGE + 0.05
    return [
        RB.rub("seat", f"The lid's rim on the {'ring' if with_ring else 'base'}", "lid", under, mu, "under", [RB.ring("a", axis, *seat, k.z_rim - lid_ - t, k.z_rim - lid_ + t), RB.ring("b", (-x, -y), *seat, k.z_rim - z - t, k.z_rim - z + t)], of=["lid", "inlay"]),
        RB.rub("lugs", "The lid's lugs under the base's", "lid", "base", mu, "loose",      # shut, the lid can still be lifted a little: they only bear when it is pulled
               [RB.ring("a", axis, tip + 0.05, free_, low + 0.05 - lid_, low + LUG - CLEAR - lid_), RB.ring("b", axis, tip, free_, k.z_slope + CLEAR, k.z_slope + LUG)], play=[0, 0, UP]),
        RB.rub("click", "The lid's lugs over the clicks", "lid", "base", mu, "click",
               [RB.ring("a", axis, tip - 0.05, tip + 0.05, low - LID_LAND + 0.35 - lid_, low - lid_)] + [RB.on("b", (x - 0.35, y - 0.35, k.z_bump - bump - 0.05), (x + 0.35, y + 0.35, k.z_bump + bump + 0.05)) for x, y in at],
               n=press, turned=[round(edge, 2), round(k.turn - edge, 2)], squeezed=PRESS + 0.05),
        RB.rub("top", "A can on the lid below", "lid", "base", mu, "above", [RB.ring("a", axis, *top, k.z_top - lid_ - t, k.z_top - lid_ + t), bar("a", k.z_top - lid_), RB.ring("b", axis, *top, -t, t), bar("b", 0)], next=True, any_way=True),
        RB.rub("rim", "The inlay's rim in the next can's groove", "inlay", "base", mu, "loose",
               [RB.ring("a", axis, k.r_ridge - side, k.r_ridge + side, k.z_top + 0.05 - inlay_, k.high - 0.05 - inlay_), RB.ring("b", axis, k.r_ridge - side - PLAY, k.r_ridge + side + PLAY, 0.02, RIDGE - 0.05)], next=True, any_way=True),
    ]


def degrees_free(k) -> float:
    """How far the lid turns from either end before its lugs are on the clicks."""
    return math.degrees(SLACK / k.r_neck)


def lock_test(k) -> dict:
    """The lock alone, to try before the can: the ring of the base that has the tongues and the lugs, and the lower end of the lid."""
    end, root = tongue_size(k)
    low = k.z_rim - TONGUE_LOW - end - root - LOCK_TEST["under"]
    hollow = turned([(k.r_neck - LOCK_TEST["inside"], 0.0), (k.r + 1, 0.0), (k.r + 1, k.z_deck + 1), (k.r_neck - LOCK_TEST["inside"], k.z_deck + 1)])
    return {"test-lock-base": (base(k, False) ^ hollow).trim_by_plane((0, 0, 1), max(low, k.z_floor + LOCK_TEST["floor"])), "test-lock-lid": lid(k).trim_by_plane((0, 0, -1), -(k.z_deck + LOCK_TEST["over"]))}


def printed(name, m) -> Manifold:
    """A part as it prints: the lid, and its end in the lock's test, on their top, and the ring with its pills up; the inlay lies as it does in the lid. Everything on the bed."""
    m = combed(m.rotate((180, 0, 0)) if "lid" in name or name == "ring" else m, 0.0, 0.0003)      # tools/print_3mf.py writes 0.0001 mm: two corners nearer than that would become one there
    return m.translate((0, 0, -m.bounding_box()[2]))


def rounds(k, nose="usual") -> Manifold:
    """Stand-ins of the rounds in their seats."""
    return N.stand_ins(k.cal, k.holes, k.z_floor + stands(k.cal, nose)[0], nose)


def lid_at(k, turn=0.0, up=0.0) -> Manifold:
    """The lid, so many degrees back from shut, so far up."""
    return lid(k).rotate((0, 0, turn)).translate((0, 0, up))
