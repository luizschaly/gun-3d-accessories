"""The frame and what joins it: pegs and their puller, the base with its toes and link, the covers. Coordinates: module.py.
What is in it: drawer.py.

The frame is a box closed at the back, with two small bays or a tall one. Each of its four long faces has shallow pockets,
which leave ribs that meet in an X and a flat plate round the slot in the middle of the back edge. Two faces against each
other make one slot out of two halves, and a flat peg pushed in from behind fills it. So any frame joins any other, a base
or a cover.

  the peg       its flanks are undercut at 45 degrees, so they pull the two faces together; slot and peg narrow toward the
                front, so it gets tight as it goes in, and stays by friction. Only the flanks touch.
  its sizes     three, for what a printer does to slots and pegs: a wider one stops further back.
  the bosses    four low cones on every roof and base stand in sockets under the frame above. They keep its front level and
                take the pull of a drawer. A frame comes down onto them; then its peg goes in.
  the toes      slide into undercut channels under the base, from the front, up to their shoulders.
  the link      a flat double wedge laid into the tops of two bases side by side, before the frames come. Pegs can't stop one
                column from sliding forward past the next, the way a drawer is pulled: their slots widen the other way.

A part is drawn on a flat seam and put on a face of the frame by place(): x across from the slot's middle, y along as
everywhere, z out of the face. The frame prints standing on its back, so up is toward the front there: what looks back in
its slots and pockets leans 45 degrees. Every clearance is an assumption: nothing here has been printed yet.
"""
import functools
import math

import numpy as np
from manifold3d import triangulate

from module import BACK, BAYS, CLR, DEPTH, FRAME_AT, OUT, SHELF, SKIN, along_y, places
from geometry import JoinType, Manifold, add, block, chamfer_rect, circle, ext, hull, poly, rect, union      # after module: it says where

X0, _, Z0 = FRAME_AT
X1, Z1 = X0 + OUT[0], Z0 + OUT[2]
XC, ZC = (X0 + X1) / 2, (Z0 + Z1) / 2                  # the middle of the roof and of a side: there the slots are

# the frame
EDGE = 1.0          # its long edges, chamfered: four frames meet at one
BED_EDGE = 0.6      # an edge that prints on the bed: the first layers spread, and faces that touch must stay flat
LEAD = 1.2          # the lead-in at a bay's mouth; on the shelf less, so that SKIN is left between two bays
POCKET = 2.4        # the pockets' depth: 2.0 mm of wall behind them
BORDER = (7.0, 5.0, 4.5)     # what they leave at the front, the back and the long edges ...
RIB = 3.6           # ... and between them. At their floor 2.4 mm more on each side: their sides slope
CORNER = 0.8        # their corners' radius, at their floor
HUB_Y, CROSS_Y = 87.5, 106.0      # the middle of the X; the ribs across, behind it
PLATE = 18.0        # the plate round the slot reaches this far to either side
# the bosses
BOSS = (4.6, 1.3)   # radius at the foot, tall; 45 degree flanks
BOSS_CLR = (0.15, 0.2)       # the socket's: off the flanks, over the top
BOSS_IN = 9.0       # from the frame's sides, and the front two from its front; the back two are where a rib meets the border
BOSS_PAD = 5.8      # no pocket nearer to a boss's middle
BOSSES = [(x, y) for y in (BOSS_IN, CROSS_Y) for x in (X0 + BOSS_IN, X1 - BOSS_IN)]
# the drawer's stop: two grooves inside each side of a bay, one for the bump on the drawer's finger, one for its bumper
OPEN = 128.0        # a drawer comes out this far, to where its bumpers touch the front ends of their grooves ...
SOFT = 1.5          # ... and with a knock this much further, until its bumps touch theirs: the bumpers' way to stop it softly
STOP_Y = 11.0       # those ends, square: 2 mm behind the band that the seal strip touches
BUMP_Z, BUMPER_Z = (12.4, 22.5), (26.0, 32.3)    # over a drawer's underside; short, for a groove's end is a bridge as the frame prints
BUMP_OUT, STOP_CLR = 0.6, 0.25       # the bumps reach this far into the side; the grooves are this much deeper, and wider below ...
STOP_OVER = 0.5     # ... and above: as an open drawer tips, the tray's back goes up to the bay's roof, and must get there first
BUMP_Y = STOP_Y + OPEN + SOFT        # the bumps' square fronts, with the drawer shut
GROOVE_END = BUMP_Y + 5.5            # the grooves' back ends, behind all that stands out of a finger
# the click: a ridge across the bumps' groove, just in front of them when the drawer is shut
CLICK, CLICK_PLAY = 0.3, 0.2         # the finger bends this much on its way over it; the shut drawer moves this much before
CLICK_Z = (13.4, 21.8)
# the slot, half of it in each face
SLOT_L, SLOT_D = 70.0, 2.6   # its full depth is this long; 1.8 mm of wall behind it
SLOT_W = 11.15      # half its width in the seam, at the back
TAPER = 0.1         # it narrows this much a mm toward the front, on each side. Outlines 0.1 mm off, on frames and pegs, move
                    # the flanks 0.34 mm: the peg stops 3.4 mm sooner or later, which three sizes can cover (at 1 in 20: 6.8)
LIP = 0.7           # its edge in the seam, blunt: a sharp one would break
# the peg
PEG_L, PEG_T = 65.0, 2.4     # long; half its thickness: 0.2 mm of air over and under it
PEG_FLANK = (0.4, 2.0)       # its flanks, from here to here out of the seam: clear of the slot's lip and of its corners
PEG_IN = 1.5        # the middle one's end lies this far inside the back when it is tight
PEG_STEP = 0.24     # from one size to the next, on each side: 2.4 mm further in or out
# its notches, and the puller: its prongs go in from behind, HOOK aside, and pull
PRONG, HOOK = 3.0, 2.0       # a prong's width; its hook stands out this much, on the right
HOOK_T, HOOK_CLR = 2.5, 0.25     # a hook, along the peg; clear all round
CATCH = 3.0         # what it pulls on: the notch's lip, along the peg
NOTCH_X = 1.5       # half the wall between the two notches
GRIP = (30.0, 45.0, 4.0, 10.5)   # the puller: wide, long with its prongs, thick; its finger hole's radius
GRIP_Y = 4.0        # the grip stays this far behind the frame at the middle peg, so it reaches one that is further in
# the base
BASE_T = 10.0       # so thick for the toes' sake: a column about to tip stands on them alone, and they print solid (checks_wall.py)
FOOT = (5.3, 0.8)   # the recess for a stick-on rubber foot, 10 mm across: radius, deep
FEET = [(X0 + 12, 163.0), (X1 - 12, 163.0), (X0 + 35, 12.0), (X1 - 35, 12.0)]     # beside the toes' channels
SCREW = (4.4, 8.6, 0.4)      # for a 4 mm countersunk screw: hole, head, how deep it is sunk
SCREWS = [(XC - 30, 120.0), (XC + 30, 120.0)]      # far back, where they hold best against a drawer's pull
# the toes
TOE = (46.0, 94.0, 26.0)     # in front of the base; under it; wide
TOE_X = 15.0        # its middle, from the base's side
TOE_FOOT = 7.0      # its rubber foot's middle, from its front
TIP_Y = TOE_FOOT - TOE[0] - 5.0      # that foot's front edge: a column tips over this line, 44 mm in front of the frame, not over
                    # the toe's own front: that hangs 0.8 mm lower than the foot is thick, for the foot sits in a recess
CHANNEL = [(9.4, 0.0), (10.8, 1.4), (10.8, 3.4), (6.0, 8.2)]      # half the channel's outline, up from the bed: undercut, then
                    # closing at 45 degrees to a ceiling of 12 mm, short enough to bridge
CHANNEL_LIP = (9.8, 0.4)     # its edge on the bed, blunt
TOE_CLR = (0.2, 0.4)         # the toe in it: off the flanks, under the ceiling, which sags a little
# the link, half of its pocket in either long edge of a base
LINK = (4.0, 5.5, 3.6)       # the pocket: half its width in the seam, how far it reaches into a base, deep. No further and no
                    # deeper: under it a toe's channel closes, and 1.2 mm of base stay
LINK_SLOPE = 1 / 8  # it widens this much a mm away from the seam, on each side
LINK_Y = 17.9       # its middle: as far to the front as the boss there lets it
LINK_CLR = (0.24, 0.3, 0.2)  # the link in it: on each side along y, at its ends, under the base's top. No less than 0.24: a printer
                    # 0.1 mm fat takes 0.21 of it. No more: a column slides twice as far, because the link moves too
# the covers
COVER = (7.0, 3.8, 2.4)      # thick; upright so far, then sloping in at 45 degrees; the skin over its pockets


# ---------------------------------------------------------------- shapes
def loft(*stations):
    """The convex solid through outlines [(x, z), ...] standing at y: (y, outline), ..."""
    return Manifold.hull_points(np.array([(x, y, z) for y, outline in stations for x, z in outline], float))


def both(half):
    """An outline's points, from those of its right half."""
    return half + [(-x, z) for x, z in reversed(half)]


def points(cs):
    return [tuple(p) for p in cs.to_polygons()[0]]


def place(m, face):
    """A part drawn on the seam, on a face of the lowest frame."""
    if face == "roof":
        return m.translate((XC, 0, Z1))
    if face == "floor":
        return m.mirror((0, 0, 1)).translate((XC, 0, Z0))
    return m.rotate((0, 90, 0)).translate((X1, 0, ZC)) if face == "right" else m.rotate((0, -90, 0)).translate((X0, 0, ZC))


def ribs(width, pads):
    """Where a face this wide has its pockets: everywhere but at its border, the ribs, the plate and, with pads, the bosses."""
    (front, back, side), w = BORDER, width / 2
    hub = np.array([0.0, HUB_Y])

    def arm(corner):
        d = (corner - hub) / math.dist(corner, hub) * RIB / 2
        n = np.array([-d[1], d[0]])
        return poly([hub - n, corner - n, corner + n, hub + n])
    keep = [arm(np.array([s * w, 0.0])) for s in (-1, 1)] + [rect(-w, CROSS_Y - RIB / 2, w, CROSS_Y + RIB / 2),
            poly([(0, HUB_Y - 9), (PLATE, HUB_Y + 4), (PLATE, DEPTH), (-PLATE, DEPTH), (-PLATE, HUB_Y + 4)])]     # the plate, its nose in the X
    if pads:
        keep += [circle(BOSS_PAD, x - XC, y) for x, y in BOSSES]
    return rect(-w + side, front, w - side, DEPTH - back) - union(keep)


def pockets(outlines):
    """Pockets under the seam, their sides sloping 45 degrees from the outlines to the floor. An outline need not be convex: a
    cone goes over each triangle of its floor."""
    floors = outlines.offset(-POCKET - CORNER, JoinType.Round).offset(CORNER, JoinType.Round, quality=24).to_polygons()
    corners, up = np.concatenate(floors), POCKET + 0.5           # a bit past the seam
    ring = np.array([(up * math.cos(a), up * math.sin(a), up) for a in np.radians(np.arange(0, 360, 15))])
    triangles = [np.c_[corners[t], [-POCKET] * 3] for t in triangulate(floors)]
    return add([Manifold.hull_points(np.concatenate([t] + [p + ring for p in t])) for t in triangles])


# ---------------------------------------------------------------- the joint
def slot_w(y):
    """Half the slot's width in the seam at y."""
    return SLOT_W - TAPER * (DEPTH - y)


def slot():
    """Half a slot, under the seam. Its front end slopes up to the seam: a ceiling, as the frame prints."""
    def under(y, w, d):                                    # the undercut, d deep ...
        return y, both([(w, 0), (w + d, -d)])

    def neck(y, w, z):                                     # ... and the way to it past the lip
        return y, both([(w + LIP, 1), (w + LIP, z)])
    past, front = DEPTH + 1, DEPTH - SLOT_L
    end, wide = front - SLOT_D, DEPTH - BED_EDGE           # from wide on it opens at 45 degrees: the first layers, and a way in
    return add([loft(under(past, slot_w(past), SLOT_D), under(front, slot_w(front), SLOT_D), under(end, slot_w(end), 0)),
                loft(neck(past, slot_w(past), -LIP), neck(end + LIP, slot_w(end), -LIP), neck(end - 1, slot_w(end), 1)),
                loft(under(wide, slot_w(wide), SLOT_D), under(wide + 2, slot_w(wide) + 2, SLOT_D)),
                loft(neck(wide, slot_w(wide), -LIP), neck(wide + 2, slot_w(wide) + 2, -LIP))])


def tight(size):
    """How far inside the back a peg's end lies when it is tight, printed as drawn, mm."""
    return PEG_IN - (size - 1) * PEG_STEP / TAPER


def seam_peg(size):
    """A peg on the seam, tight: a piece of the slot's own wedge, a wider size taken further back. As many dots as its number."""
    end = DEPTH - tight(size)
    (a, b), ys = PEG_FLANK, (end - PEG_L, end)
    upper = loft(*((y, both([(slot_w(y) + a, a), (slot_w(y) + b, b), (slot_w(y) + b, PEG_T)])) for y in ys))
    waist = loft(*((y, both([(slot_w(y) + a, -b), (slot_w(y) + a, b)])) for y in ys))
    dots = union([circle(1.2, 5.0 * (k - size / 2), end - 14.0) for k in range(size + 1)])
    return upper + upper.mirror((0, 0, 1)) + waist - ext(notches(end), -5, 5) - ext(dots, PEG_T - 0.6, PEG_T + 1)


def prong_xs():
    """The left edges of the puller's two prongs, hooked in."""
    aside = HOOK + HOOK_CLR                                # in a notch there is this much beside a prong, on either side
    return [-NOTCH_X - 2 * aside - PRONG + aside, NOTCH_X + aside]


def notches(end):
    """The two notches in the end of a peg (at y = end), from above: a way in for a prong with its hook, and behind the lip on
    its right the room for the hook."""
    floor = end - CATCH - HOOK_T - 2 * HOOK_CLR
    return union([rect(x - HOOK - HOOK_CLR, floor, x + PRONG + HOOK_CLR, end + 1) + rect(x, floor, x + PRONG + HOOK + HOOK_CLR, end - CATCH)
                  for x in prong_xs()])


def peg(size: int) -> Manifold:
    """0, 1, 2: the narrow, the middle and the wide one, in the roof's slot, tight."""
    return place(seam_peg(size), "roof")


def peg_at(face: str) -> tuple[Manifold, float]:
    """The middle peg in a face's slot, tight, and how far its end then lies inside the back, mm."""
    return place(seam_peg(1), face), tight(1)


def puller() -> Manifold:
    """The puller, hooked into the middle peg in the roof's slot. The ends of its prongs also push a peg in."""
    wide, long, thick, hole = GRIP
    tip = DEPTH - tight(1) - CATCH - HOOK_CLR - HOOK_T
    y0, y1 = DEPTH + GRIP_Y, tip + long
    prongs = [rect(x, tip, x + PRONG, y0 + 1) + rect(x, tip, x + PRONG + HOOK, tip + HOOK_T) for x in prong_xs()]
    grip = rect(-wide / 2, y0, wide / 2, y1).offset(-6, JoinType.Round).offset(6, JoinType.Round) - circle(hole, 0, (y0 + y1) / 2)
    return place(ext(union([grip] + prongs), -thick / 2, thick / 2), "roof")


# ---------------------------------------------------------------- the frame
def bosses(z):
    r, h = BOSS
    one = Manifold.revolve(poly([(0, -1), (r, -1), (r, 0), (r - h, h), (0, h)]), 48)
    return add([one.translate((x, y, z)) for x, y in BOSSES])


def sockets(z):
    """What the bosses need over them."""
    r, h = BOSS[0] + BOSS_CLR[0] * math.sqrt(2), BOSS[1] + BOSS_CLR[1]
    one = Manifold.revolve(poly([(0, -1), (r + 1, -1), (r - h, h), (0, h)]), 48)
    return add([one.translate((x, y, z)) for x, y in BOSSES])


def bays(bay):
    """The room in a frame: its bays with their lead-ins, open at the front."""
    size, out, stands = BAYS[bay], [], places(bay)
    on_shelf = (SHELF - SKIN) / 2
    for x, _, z in stands:
        x0, x1, z1 = x - CLR, x - CLR + size.w, z + size.h
        low, high = LEAD if z == stands[0][2] else on_shelf, LEAD if z == stands[-1][2] else on_shelf
        mouth = points(rect(x0 - LEAD, z - low, x1 + LEAD, z1 + high))
        out += [along_y(rect(x0, z, x1, z1), -1, DEPTH - BACK), loft((LEAD, points(rect(x0, z, x1, z1))), (0, mouth), (-1, mouth))]
    return add(out)


def two_sides(left):
    """What is in the left side of a drawer, or of its bay, in both sides."""
    return left + left.translate((-XC, 0, 0)).mirror((1, 0, 0)).translate((XC, 0, 0))


def stop_grooves(bay):
    """The stop's grooves. Their lower flanks slope 45 degrees, as the bumps' do: those print over them."""
    deep = BUMP_OUT + STOP_CLR

    def groove(z0, z1):
        z0, z1 = z0 - STOP_CLR, z1 + STOP_OVER
        return along_y(poly([(-CLR + 0.1, z0 - deep - 0.1), (-CLR + 0.1, z1), (-CLR - deep, z1), (-CLR - deep, z0)]), STOP_Y, GROOVE_END)
    return add([two_sides(groove(*BUMP_Z) + groove(*BUMPER_Z)).translate(p) for p in places(bay)])


def ridges(bay):
    """The click's ridges in those grooves, 45 degrees up and down."""
    floor, high = -CLR - BUMP_OUT - STOP_CLR, STOP_CLR + CLICK           # the bump's edge meets the ridge STOP_CLR over the floor
    foot = BUMP_Y - CLICK_PLAY + STOP_CLR
    outline = poly([(floor - high, foot), (floor, foot), (floor + high, foot - high), (floor + high, foot - high - 0.4),
                    (floor, foot - 2 * high - 0.4), (floor - high, foot - 2 * high - 0.4)])
    return add([two_sides(ext(outline, *CLICK_Z)).translate(p) for p in places(bay)])


@functools.cache
def frame(bay: str) -> Manifold:
    """The lowest frame, with its "small" bays or its "tall" one. It fits every caliber's drawer of that bay."""
    outline = chamfer_rect(OUT[0], OUT[2], EDGE, X0, Z0)
    body = loft((0, points(outline)), (DEPTH - BED_EDGE, points(outline)), (DEPTH, points(outline.offset(-BED_EDGE, JoinType.Miter))))
    flat, side = pockets(ribs(OUT[0], pads=True)) + slot(), pockets(ribs(OUT[2], pads=False)) + slot()
    cuts = [place(flat, "roof"), place(flat, "floor"), place(side, "left"), place(side, "right"), sockets(Z0), bays(bay)]
    return body - add(cuts + [stop_grooves(bay) - ridges(bay)]) + bosses(Z1)


# ---------------------------------------------------------------- the base and its toes
def base() -> Manifold:
    """What a column stands on. Its top is a roof's: bosses and half a slot. Under it are the toes' channels and recesses for
    rubber feet; two screws can hold it where the wall is to stay."""
    e, (hole, head, sunk) = BED_EDGE, SCREW
    plate = hull([block(X0 + e, e, X1 - e, DEPTH - e, 0, BASE_T), block(X0, 0, X1, DEPTH, e, BASE_T)])
    channel = along_y(poly(both(CHANNEL)) + rect(-CHANNEL_LIP[0], -1, CHANNEL_LIP[0], CHANNEL_LIP[1]), -1, TOE[1] + 0.5)
    neck, top = BASE_T - sunk - (head - hole) / 2, BASE_T - sunk
    screw = Manifold.revolve(poly([(0, -1), (hole / 2, -1), (hole / 2, neck), (head / 2, top), (head / 2, BASE_T + 1), (0, BASE_T + 1)]), 48)
    cuts = [channel.translate((x, 0, 0)) for x in (X0 + TOE_X, X1 - TOE_X)] + [ext(circle(FOOT[0], x, y), -1, FOOT[1]) for x, y in FEET]
    cuts += [screw.translate((x, y, 0)) for x, y in SCREWS]
    seam, reach, deep = LINK
    wedge = poly([(-1, -seam), (0, -seam), (reach, -seam - reach * LINK_SLOPE), (reach, seam + reach * LINK_SLOPE), (0, seam), (-1, seam)])
    cuts += [ext(cs.translate((x, LINK_Y)), BASE_T - deep, BASE_T + 1) for x, cs in ((X0, wedge), (X1, wedge.mirror((1, 0))))]
    return (plate - add(cuts)).translate((0, 0, Z0 - BASE_T)) - slot().translate((XC, 0, Z0)) + bosses(Z0)


def link() -> Manifold:
    """In the seam between the base and the one to its right."""
    (seam, reach, deep), (side, end, under) = LINK, LINK_CLR
    c, x, thick = 0.6, reach - end, deep - under         # its corners, cut: the pocket's print rounded

    def half(x):
        return seam - side + x * LINK_SLOPE
    right = poly([(-1.5, -half(-1.5)), (x - c, -half(x - c)), (x, c - half(x)), (x, half(x) - c), (x - c, half(x - c)), (-1.5, half(-1.5))])
    right = hull([ext(right.offset(-BED_EDGE, JoinType.Miter), 0, thick), ext(right, BED_EDGE, thick)])
    return (right + right.mirror((1, 0, 0))).translate((X1, LINK_Y, Z0 - deep))


def toe(side: str) -> Manifold:
    """In its channel, its shoulders against the base's front. Left and right are the same part."""
    (front, under, wide), (flank, over) = TOE, TOE_CLR
    w, e, c = wide / 2, BED_EDGE, 1.5                      # its front part's edges: on the bed, and above
    tail = poly(both([(CHANNEL[0][0] - 1, -1.0)] + CHANNEL[1:])).offset(-flank, JoinType.Miter) ^ rect(-w, 0, w, CHANNEL[-1][1] - over)
    head = hull([block(-w + e, -front + e, w - e, 0, 0, 1), block(-w, -front, w, 0, e, BASE_T - c), block(-w + c, -front + c, w - c, 0, 1, BASE_T)])
    m = along_y(tail, -1, under) + head - ext(circle(FOOT[0], 0, TOE_FOOT - front), -1, FOOT[1])
    return m.translate((X0 + TOE_X if side == "left" else X1 - TOE_X, 0, Z0 - BASE_T))


# ---------------------------------------------------------------- the covers
def cover(width, pads):
    """A cover on the seam, for a face this wide: a roof's half slot and pockets under it, open to the frame."""
    thick, edge, skin = COVER
    w, c = width / 2, thick - edge
    m = hull([block(-w, 0, w, DEPTH, 0, edge), block(-w + c, c, w - c, DEPTH - c, 0, thick)])
    inside = ribs(width, pads).offset(-CORNER, JoinType.Round).offset(CORNER, JoinType.Round, quality=24)
    return m - slot().mirror((0, 0, 1)) - ext(inside, -1, thick - skin)


def cover_top() -> Manifold:
    """On a column's highest roof, over its bosses."""
    return place(cover(OUT[0], pads=True), "roof") - sockets(Z1)


def cover_side(side: str) -> Manifold:
    """On a wall's bare side. Left and right are the same part."""
    return place(cover(OUT[2], pads=False), side)


# ---------------------------------------------------------------- printing
def printed(name: str, m: Manifold) -> Manifold:
    """A part, by its file's name, turned and set down as it prints: a frame and what is cut from one stand on their backs, a head and
    a card lie on theirs, a cover and the silica cassette's lid on their faces, a bumper on its side, the others as they are."""
    if name.startswith(("frame", "head", "card", "test-bay", "test-click", "test-slot")):
        m = m.rotate((-90, 0, 0))
    elif name == "cover-top" or name.startswith("silica-cassette-lid"):
        m = m.rotate((180, 0, 0))
    elif name == "bumper":
        m = m.rotate((0, 90, 0))
    elif name == "cover-side":
        m = m.rotate((0, 90 if m.bounding_box()[0] > 0 else -90, 0))
    b = m.bounding_box()
    return m.translate((-b[0], -b[1], -b[2]))
