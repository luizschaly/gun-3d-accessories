"""What is in a bay: a drawer. Coordinates: module.py; every part stands where it is in the lowest drawer, shut.

  the tray      a thin floor with an opening and a low ring for each case base, and posts that carry the hole deck, or a foam
                pad. Its sides are low, so the rounds can be picked up; its front holds the head; its back is as high as the bay
                and keeps the open drawer level. It prints flat.
  the head      shuts the bay: a hood to pull, a seat for the card under it, and round it a channel for the seal strip, which is
                squeezed against the bay. It prints on its back, so up is toward the front there: what looks back in it leans
                45 degrees.
  the hooks     four, on the tray's front, for they bend along its layers. The head is pushed on once; its pockets are blind, so
                no air comes through them.
  the stop      a finger in each side of the tray, cut free but for a thin hinge at its back end. Its square bump runs in a groove of
                the bay and stops the open drawer; a soft bumper beside it lands first. Pinched, the fingers let the drawer out.
  the click     the same bumps behind a ridge in their grooves: they hold the drawer shut, but don't hold the head on.
  the card      says the caliber, and by its texture whether the drawer has a hole deck or foam. It stands in the head's seat by its
                weight. It prints on its back, the label on top in white, by one change of filament.
  the cassette  holds the silica, right behind the head: slots toward the rounds, and a lid that clicks on by a tab at each end.
                Where the tabs are a hand grips it, so it holds its lid on while it is carried.
  the tests     pieces of the real parts, to try the fits before a frame is printed.

What a frame and a head see of a drawer is the same for every caliber of a bay. Every clearance is an assumption: nothing
here has been printed yet.
"""
import functools
import math
from typing import NamedTuple

import module as M
from module import BAYS, BLOCK_Y, CLR, DECK_OVER, FRONT_T, HEAD_T, SILICA_T, along_x, along_y
import geometry as G
from foam import PAD_CLR, RECESS, SHEET_PAD, circles, pad_posts
from geometry import FILL, SILICA, JoinType, Manifold, add, block, ext, hull, poly, rect, union
from frame import (BED_EDGE, BUMP_OUT, BUMP_Y, BUMP_Z, BUMPER_Z, DEPTH, GROOVE_END, SLOT_L, SLOT_W, SOFT, X0, X1, XC, Z0, Z1, frame, loft, points,
                   two_sides)


class Room(NamedTuple):
    """An empty place, in the order block() takes it."""
    x0: float
    y0: float
    x1: float
    y1: float
    z0: float
    z1: float


# the head
GAP = 0.45          # to the bay, all round
HOOD = 11.0         # HEAD_T of it stand in the bay, and this much in front of the frame
LIP = {"small": 20.8, "tall": 54.0}      # the hood's lower edge: fingers go under it
LIP_T, LIP_H, LIP_IN = 4.1, 5.0, 7.0     # the lip: thick, its front this high, and this far in from the head's sides
STRIP = (6.0, 3.0)  # the seal: a self-adhesive closed-cell sponge strip (EPDM or silicone), wide and thick
CHANNEL = 1.8       # its channel's depth: GAP and this leave 2.25 mm, so it is squeezed 0.75, a quarter
STRIP_Y = 2.9       # its front edge: behind the bay's lead-in
# the card's seat in it: open in front, but for the hood over its upper edge and two bumps before its lower one
SEAT_Y, CARD_T = 1.6, 2.4    # the seat's back; the card's thickness
SILL, SEAT_IN = 3.4, 5.5     # its lower edge over the bay's floor; its ends, from the head's sides
UNDER = 6.0         # the seat goes on this far up behind the lip
CARD_LIFT = 1.0     # and this much over the card, so that it can be lifted over ...
CARD_BUMP = (0.45, 8.0, 25.0)        # ... the bumps before its lower edge: high, wide, from the middle. Its weight keeps it down
# the card itself. What is measured from its edge is measured from the part of it that the head shows
TEXTURES = "hexagons", "stripes"         # of a hole deck's drawer, of a foam drawer
FONT, LABEL_T = "DejaVu Sans:bold", 0.6  # the label stands out this much, over the thickness of the card: that is all that is white
LABEL_CAP = {"small": 7.4, "tall": 9.0}  # its capitals: one size for all cards of a bay, so that the longest fits
MARGIN = {"small": (4.5, 2.2, 1.25), "tall": (5.0, 5.0, 5.0)}     # the label's from the left; the texture's from the right, and from below and above
LABEL_GAP = 3.5     # between them
TEXTURE_D = 1.4     # deep: 1 mm of card stays behind it
HEXAGON = {"small": (3.4, 4.2), "tall": (4.8, 6.0)}      # across its flats, and from one to the next
STRIPE = (1.7, 3.5, 0.5)     # wide, from one to the next, its corners' radius
# the hooks: arms that stand out of the tray's front into the head, a barb on each arm's outer side
HOOKS = {"small": ((9.0, 18.0), (31.0, 18.0), (56.3, 18.0), (78.3, 18.0)),       # their middles, and their barbs' lower edges
         "tall": ((9.0, 13.0), (78.3, 13.0), (9.0, 50.0), (78.3, 50.0))}
HOOK_T = {"small": 1.0, "tall": 1.2}     # an arm's thickness, the way it bends: a small head goes on with all four at once
HOOK_H = 8.0        # its height at the barb; it grows 45 degrees toward its root
BARB, BARB_FLAT = 0.85, 0.4  # out of the arm; thick at its tip
RAKE = 15.0         # its back, and the edge it catches on, lean this many degrees, so a pull draws the barb in. It also bends the arm,
                    # which draws it out: below about 10 degrees (tall: 10.6) that wins and the head lets go (checks_drawer.py, toward_release)
HOOK_CLR = 0.3      # a hook in its pocket
HOOK_Y = 4.45       # where the barb's back meets the arm
PLAY = M.HEAD_PLAY  # the head on the tray, forward and back
# the tray
FRONT_Y = HEAD_T + PLAY      # its front, FRONT_T thick
HOOK_ROOT = FRONT_Y + 3.2    # the arms begin this deep in it, in slots: so they are long enough to bend
HOOK_L = HOOK_ROOT - HOOK_Y + BARB_FLAT  # to the barb
SIDE = 3.6          # its sides
SILICA_Y = (FRONT_Y + FRONT_T, FRONT_Y + FRONT_T + SILICA_T)
FLOOR = 1.6
WELL_Y = (BLOCK_Y - DECK_OVER, BLOCK_Y + M.hole_block()[1] + DECK_OVER)       # the rounds' place, which the hole block fills
BACK_Y = 172.6      # its back: 0.4 mm in front of the bay's, where the drawer stops when it is pushed in
ROOF_CLR = 0.4      # its back to the bay's roof
SLOPE = 1.75        # up, for one back, where the sides rise to the front
DECK_LOW, DECK_CLR = 1.0, 0.3    # the hole deck: its top under the tray's rim, its play on each side
DECK_CLICK = (0.65, 10.0)        # the bumps over it, on the walls in front of and behind it: out of the wall, wide
RING = (0.9, 2.5)   # round each case base: wall, over the floor
POST_SPACING = 22.0          # the posts are at least this far apart, as in the inserts' foam deck
# the stop's fingers
FINGER_T, FINGER_RIB = (1.2, 1.8), 2.3   # thick, at its free end and at its hinge; and over the tray's side: so only the hinge bends
FINGER_Y = 118.0    # its free end: 10 mm in front of the frame when the drawer is open
FINGER_TOP = (33.2, 6.0)     # high at least; over the tray's side at least
HINGE = (1.1, 7.0, 30.0)     # thick, long, high: as high as the bumpers, for they push on it too
ROOT = BUMP_Y + 24.0         # the hinge's back end. The further behind the bumps, the less a finger turns to take them out of their grooves
HINGE_AT = (HINGE[0] / 2, ROOT - HINGE[1] / 2)     # its middle: there a finger turns
FINGER_SLOT = (0.6, 2.2)     # behind the finger: at its hinge, at its free end
SLOT_EDGE = 0.5     # the slot's edges on the bed, chamfered: the first layers spread, and would take that much of the finger's way
PINCH = 2.8         # degrees a finger is turned to let the drawer out; 1.8 are needed, 2.4 from a printer 0.1 mm fat (checks_drawer.py, turns)
# the bumpers, printed in TPU, each in a pocket of its finger
BUMPER_L, BUMPER_IN = 4.0, 0.6           # along the drawer; how deep in the finger
BUMPER_OUT = 0.55   # past the bay's side: less than the bump, for it is nearer to the hinge and moves less when that is pinched

# the silica cassette, and the tabs of its lid
CASSETTE_CLR = (0.3, 0.4, 0.5)       # in its room: at each end, in front and behind, over it
CASSETTE_WALL = 1.2                  # its walls, its floor and its lid
TAB_T, TAB_W, TAB_L = 1.0, 6.0, 13.0     # thick, wide, long under the lid
TAB_GAP, TAB_BUMP, TAB_CLR = 0.2, 0.65, 0.15     # to the cassette's end; its bump, out of it; the bump in its catch
RIM = (1.0, 1.5, 0.2)                # the rim under the lid: thick, deep, clear of the walls
VENT, VENT_WALL, VENT_L = 1.0, 1.4, 14.0         # the slots: wide, the wall between them, long at most
# the tests
TEST_CID = "9mm-luger"       # the tray's pieces are this one's; the fits they try are the same for all
TEST_BAY = 45.0              # the front of a bay: the whole head, and the front ends of the stop's grooves

CARD_SEAT = {bay: Room(-CLR + GAP + SEAT_IN + 0.3, SEAT_Y - CARD_T, b.w - CLR - GAP - SEAT_IN - 0.3, SEAT_Y, SILL, LIP[bay] + UNDER - CARD_LIFT)
             for bay, b in BAYS.items()}         # the card itself, 0.3 mm of play at each end: 75.5 x 22.4 or 55.6, 2.4 thick
SILICA_FLOOR = {"small": FLOOR, "tall": FLOOR + 3.0}     # thicker under a tall one: the root of the front, which the head's hooks pull on
SILICA_ROOM = {bay: Room(SIDE, SILICA_Y[0], 2 * XC - SIDE, SILICA_Y[1], SILICA_FLOOR[bay], b.h - 1.5)
               for bay, b in BAYS.items()}       # what the cassette has, walls of the tray to all sides but up


# ---------------------------------------------------------------- the head
def ring(bay, inset):
    """The head's outline (x, z), so far inside itself."""
    (w, h, _), g = BAYS[bay], GAP + inset
    return rect(-CLR + g, g, w - CLR - g, h - g)


def strip(bay: str, squeezed: bool) -> Manifold:
    """The seal strip in the head's channel, as it is with the drawer shut or by itself."""
    outer = ring(bay, -GAP if squeezed else CHANNEL - STRIP[1])
    return along_y(outer - ring(bay, CHANNEL), STRIP_Y, STRIP_Y + STRIP[0])


def side_of(x):
    """-1 for what is left in the drawer, 1 for what is right: which way out is."""
    return -1 if x < XC else 1


def under(z, y):
    """The lower edge of a hook whose barb's is at z: it rises 45 degrees toward the front, for the tray prints flat."""
    return z + HOOK_Y - BARB_FLAT - y


def hooks(bay: str) -> list:
    """The tray's four hooks, with their roots in its front."""
    out, lean = [], math.tan(math.radians(RAKE))
    tip, root = HOOK_Y - BARB_FLAT - BARB, HOOK_ROOT + 0.5
    for x, z in HOOKS[bay]:
        s = side_of(x)
        e, i, top = x + s * HOOK_T[bay] / 2, x - s * HOOK_T[bay] / 2, z + HOOK_H     # the arm's outer and inner side

        def from_below(m, outward):
            """Cut off under(): and as much a mm more, outward from the arm's side."""
            size = math.sqrt(outward ** 2 + 2)
            return m.trim_by_plane((-s * outward / size, 1 / size, 1 / size), (under(z, 0) - s * outward * e) / size)
        arm = from_below(block(min(e, i), tip, max(e, i), root, 0, top), 0)
        barb = ext(poly([(i, tip), (e, tip), (e + s * BARB, tip + BARB), (e + s * BARB, HOOK_Y + lean * BARB), (e, HOOK_Y), (i, HOOK_Y)]), 0, top)
        out.append(arm + from_below(from_below(barb, 0), lean + 0.05))       # its edge leans back: cut level, it would begin in the air
    return out


def pockets(bay):
    """The room for them in the head: a neck wide enough for a barb on its way in, and behind the edge it catches on the room
    for it to spring out."""
    out, lean = [], math.tan(math.radians(RAKE))
    c, end, half = HOOK_CLR, HOOK_Y - BARB_FLAT - BARB - HOOK_CLR, HOOK_T[bay] / 2
    for x, z in HOOKS[bay]:
        s = side_of(x)
        e, i, far = x + s * (half + c), x - s * (half + BARB + c), x + s * (half + BARB + c)
        edge = HOOK_Y + PLAY + lean * c
        plan = poly([(i, HEAD_T + 1), (i, end), (far, end), (far, edge + lean * BARB), (e, edge), (e, HEAD_T + 1)])
        low, high = [(y, under(z, y) - 1.5 * c) for y in (end, HEAD_T + 1)], z + HOOK_H + c
        out.append(ext(plan, 0, 100) ^ along_x(poly(low + [(HEAD_T + 1, high), (end, high)]), -10, 100))
        a, b = sorted((e, i))                                    # the way in, 0.5 wider: the bed spreads its edge
        z0, z1 = under(z, HEAD_T) - 1.5 * c, z + HOOK_H + c
        out.append(loft((HEAD_T - 0.5, points(rect(a, z0, b, z1))), (HEAD_T + 0.01, points(rect(a - 0.5, z0 - 0.5, b + 0.5, z1 + 0.5)))))
    return add(out)


def head(bay: str) -> Manifold:
    """The drawer's front, for every caliber of a bay."""
    face, core, (x0, z0, x1, z1), lip = ring(bay, 0), ring(bay, CHANNEL), ring(bay, 0).bounds(), LIP[bay]
    solid = loft((HEAD_T, points(face.offset(-0.4, JoinType.Miter))), (HEAD_T - 0.4, points(face)), (0, points(face)))
    nose = rect(x0 + LIP_IN, lip, x1 - LIP_IN, lip + LIP_H)
    solid += loft((0, points(face)), (-1, points(face.offset(-1, JoinType.Miter))), (0.8 - HOOD, points(nose.offset(0.4, JoinType.Miter))),
                  (-HOOD, points(nose.offset(-0.4, JoinType.Miter))))
    # the strip's channel. Its front wall slopes 45 degrees: it hangs over the channel as the head prints
    y0, y1 = STRIP_Y - 0.1, STRIP_Y + STRIP[0] + 0.1
    solid -= along_y(face.offset(1, JoinType.Miter), y0 - CHANNEL, y1) - along_y(core, y0 - CHANNEL - 1, y1 + 1) - loft(
        (y0 - CHANNEL, points(face)), (y0, points(core)))
    # the card's seat, up behind the lip, and the bumps in front of the card
    back, top, front = SEAT_Y, lip + UNDER, LIP_T - HOOD
    seat = poly([(-20, SILL), (back, SILL), (back, top), (front + UNDER, top), (front, lip), (-20, lip)])
    solid -= along_x(seat, x0 + SEAT_IN, x1 - SEAT_IN)
    high, wide, aside = CARD_BUMP
    before = SEAT_Y - CARD_T - 0.25                              # the bumps' backs, this near to the card
    bump = poly([(before + 0.05, SILL - 0.5), (before, SILL + high), (before - 0.3, SILL + high), (before - 0.3 - high - 0.5, SILL - 0.5)])
    solid += add([along_x(bump, x - wide / 2, x + wide / 2) for x in (XC - aside, XC + aside)])
    return solid - pockets(bay)


# ---------------------------------------------------------------- the tray
def well():
    """Where the rounds stand (x, y), and the deck or the pad over them."""
    return rect(SIDE, WELL_Y[0], 2 * XC - SIDE, WELL_Y[1])


def rest_z(cal, foam):
    """The underside of the hole deck, or of the foam pad."""
    return cal.H - RECESS if foam else cal.H - DECK_LOW - cal.deck_t


def bump(y0, long, z0, z1, x):
    """What stands out of the left finger as far as x: square in front, its back and its lower side at 45 degrees, so that a drawer
    pushes in and the tray prints."""
    far = along_x(rect(y0, z0, y0 + long, z1), x, x + 0.01)
    return hull([far, along_x(rect(y0, z0 + x, y0 + long - x, z1), 0, 0.01)])


def bumper(grow=0.0):
    """The left bumper, SOFT in front of the finger's bump; or its pocket, a little wider all round."""
    y0 = BUMP_Y - SOFT
    return block(-CLR - BUMPER_OUT, y0 - grow, BUMPER_IN + grow, y0 + BUMPER_L + grow, BUMPER_Z[0] + 0.1 - grow, BUMPER_Z[1] - 0.1 + grow)


def finger(cal):
    """The left finger, with its bump and what holds its bumper from behind."""
    (thick, _, high), h0, foot, top = HINGE, ROOT - HINGE[1], cal.H + 0.6, max(FINGER_TOP[0], cal.H + FINGER_TOP[1])
    y0, (t, t1) = FINGER_Y, FINGER_T
    blade = ext(poly([(0, y0), (t, y0), (t1, h0), (0, h0)]), 0, top)
    hinge = ext(poly([(0, h0 - 0.01), (t1, h0 - 0.01), (t1, h0), (thick, h0 + t1 - thick), (thick, ROOT + 0.5), (0, ROOT + 0.5)]), 0, high)
    rib = hull([block(0, y0, t, h0, foot, foot + 0.01), block(0, y0, FINGER_RIB, h0, foot + FINGER_RIB - t, top)])      # over the side, on a slope
    grip = add([block(-1, y0 + 3 + 3 * k, 0.4, y0 + 4 + 3 * k, 4, top - 3) for k in range(3)])
    stop = bump(BUMP_Y, 1.0, *BUMP_Z, -CLR - BUMP_OUT)
    heel = bump(BUMP_Y - SOFT + BUMPER_L + 0.05, 0.6, *BUMPER_Z, -CLR - BUMPER_OUT + 0.05)
    return blade + hinge + rib - grip - bumper(0.05) + stop + heel - slot_edges()


def finger_slot(cal):
    """What is cut out of the tray's left side for it."""
    y0, h0, (t, t1), (root, free) = FINGER_Y, ROOT - HINGE[1], FINGER_T, FINGER_SLOT
    return ext(poly([(-1, y0 - 1), (t + free, y0 - 1), (t1 + root, h0), (HINGE[0] + root, ROOT), (-1, ROOT)]), -1, cal.H + 0.6)


def slot_edges():
    """The chamfers on the bed along what is left of that slot: in front of the left finger, behind it and behind its hinge."""
    y0, h0, thick, (t, t1), (root, free), e = FINGER_Y, ROOT - HINGE[1], HINGE[0], FINGER_T, FINGER_SLOT, SLOT_EDGE
    left = [rect(-1, y0 - 1, t + free, y0), poly([(t, y0), (t + free, y0 - 1), (t1 + root, h0), (t1, h0)]),
            poly([(t1, h0), (t1 + root, h0), (thick + root, ROOT), (thick, ROOT), (thick, h0 + t1 - thick)])]
    return add([hull([ext(cs.offset(e + 0.01, JoinType.Miter), -0.01, 0), ext(cs, e, e + 0.01)]) for cs in left])


def fingers(cal) -> Manifold:
    """Both fingers, as they are in the tray."""
    return two_sides(finger(cal))


def bumpers() -> list:
    """The left one and the right one: the same part."""
    right, left = two_sides(bumper()).split_by_plane((1, 0, 0), XC)
    return [left, right]


def shell(cal):
    """The tray's walls, a block without what is empty in it."""
    top, front = BAYS[cal.bay].h - ROOF_CLR, max(z for _, z in HOOKS[cal.bay]) + HOOK_H + 4
    y1, x1, side = FRONT_Y + FRONT_T, 2 * XC, cal.H
    profile = poly([(FRONT_Y, 0), (BACK_Y, 0), (BACK_Y, top - 0.8), (BACK_Y - 0.8, top), (BACK_Y - 5, top), (ROOT, max(side, HINGE[2] + 1)),
                    (ROOT, side), (y1 + (front - side) / SLOPE, side), (y1, front), (FRONT_Y + 0.6, front), (FRONT_Y, front - 0.6)])
    e = 0.6                                                      # its lower edges: the first layers spread
    box = hull([block(e, FRONT_Y + e, x1 - e, BACK_Y - e, 0, 1), block(0, FRONT_Y, x1, BACK_Y, e, top)])
    empty = [ext(well(), -1, 100), block(*SILICA_ROOM[cal.bay][:5], 100), block(SIDE, SILICA_Y[1] - 1, x1 - SIDE, BLOCK_Y, side, 100)]
    if cal.bay == "tall":                                        # between its two pairs of hooks the front is lower
        empty.append(along_y(poly([(18, 100), (18, front), (XC, front - XC + 18), (x1 - 18, front), (x1 - 18, 100)]), 0, y1 + 0.01))
    return (box ^ along_x(profile, 0, x1)) - add(empty) - windows(side + 2.5, top - 3.5)


def windows(z0, z1):
    """Windows in the tray's high back: hexagons, their points up and at 45 degrees, so they print without bridges."""
    (half, up), wall = (4.2, 2.0), 2.0                           # half as wide, half as high at the sides; between them
    step = 2 * half + wall + 0.2
    rise = 2 * up + 2 * half + wall * 2 ** 0.5 - step / 2
    cell = poly([(half, -up), (half, up), (0, up + half), (-half, up), (-half, -up), (0, -up - half)])
    rows = int((z1 - z0 - 2 * (up + half)) / rise) + 1
    low = (z0 + z1 - (rows - 1) * rise) / 2
    cells = [cell.translate((XC + (i + (r % 2) / 2) * step, low + r * rise)) for r in range(rows) for i in range(-3, 4 - r % 2)]
    return along_y(union(cells), BACK_Y - 5, BACK_Y + 1)


def slots(bay):
    """Room for the hooks to bend, in the tray's front."""
    out, y0 = [], FRONT_Y - 1
    for x, z in HOOKS[bay]:
        a, b = sorted((x - side_of(x) * (HOOK_T[bay] / 2 + 0.6), x + side_of(x) * (HOOK_T[bay] / 2 + 0.5)))
        high = z + HOOK_H + 0.6
        out.append(along_x(poly([(y0, under(z, y0) - 1.2), (HOOK_ROOT, under(z, HOOK_ROOT) - 1.2), (HOOK_ROOT, high), (y0, high)]), a, b))
    return add(out)


@functools.cache
def tray(cal, foam: bool) -> Manifold:
    """For the hole deck or, without rings round the case bases, for a foam pad."""
    z, cav = rest_z(cal, foam), well()
    posts = pad_posts(cav, cal.holes, cal.rim, POST_SPACING, near_f=1.6 if cal.rows > 10 else 1.25)
    parts = [shell(cal) - two_sides(finger_slot(cal)) - slots(cal.bay), fingers(cal), ext(cav - circles(cal.holes, cal.opening), 0, cal.floor)]
    parts += hooks(cal.bay) + [Manifold.cylinder(z - cal.floor + 0.01, r, r, 32).translate((x, y, cal.floor - 0.01)) for x, y, r in posts]
    parts.append(two_sides(block(SIDE - 0.1, FINGER_Y - 3, SIDE + 0.6, ROOT - HINGE[1], 0, z)))      # behind a finger the side is thin: more
    if not foam:
        parts.append(ext(rings(cal), cal.floor - 0.01, cal.floor + RING[1]))
        parts.append(deck_clicks(cal, z + cal.deck_t))
    (t, t1), (root, free) = FINGER_T, FINGER_SLOT                # and none over the deck's underside, as far back as it is under SKIN there
    thin = FINGER_Y - 1 + (t + free + M.SKIN - SIDE) / (t + free - t1 - root) * (ROOT - HINGE[1] - FINGER_Y + 1)
    return add(parts) - two_sides(block(t1 + 0.01, FINGER_Y - 1, SIDE + 0.01, thin, z, cal.H + 0.5) + slot_edges())


def rings(cal):
    """Round each case base; where they come nearer than 0.4 to each other or to a wall, one wall without a slit."""
    cav, near = well(), 0.21
    solid = hexagons(cal, cal.af + 2 * RING[0]) + (cav.offset(5, JoinType.Miter) - cav)
    return (solid.offset(near, JoinType.Miter).offset(-near, JoinType.Miter) - hexagons(cal, cal.af)) ^ cav


def deck_clicks(cal, top):
    """The bumps over the hole deck, on the walls in front of it and behind it."""
    (c, w), (y0, y1) = DECK_CLICK, WELL_Y
    cs, z = poly([(-0.01, -c), (c, 0), (-0.01, c)]), top + 0.1 + c / 2
    ends = cs.translate((y0, z)) + cs.mirror((1, 0)).translate((y1, z))
    return add([along_x(ends, x - w / 2, x + w / 2) for x in (18, 2 * XC - 18)]) ^ block(0, 0, 100, 200, 0, cal.H)


def hexagons(cal, af):
    return union([G.hexagon(af, x, y, 30) for x, y in cal.holes])


@functools.cache
def deck(cal) -> Manifold:
    """The hole deck: the cartridge inserts' hexagonal holes in a thin plate."""
    z, top = rest_z(cal, False), cal.H - DECK_LOW
    hole = G.hole_cutter(G.Design(cal={"d": cal.d, "H": cal.H, "depth": cal.depth, "opening": cal.opening}, outline=None, notches=None, holes=[]))
    return ext(well().offset(-DECK_CLR, JoinType.Miter), z, top) - add([hole.translate((x, y, top - cal.H)) for x, y in cal.holes])


@functools.cache
def pad(cal) -> dict:
    """The foam pad, cut from a 6.35 mm sheet: its outline with its holes, their diameter, the pad."""
    z, dia = rest_z(cal, True), round(0.90 * cal.case_base, 2)
    cs = well().offset(-PAD_CLR, JoinType.Round) - circles(cal.holes, dia)
    return {"cs": cs, "dia": dia, "solid": ext(cs, z, z + SHEET_PAD)}


# ---------------------------------------------------------------- the card
def hexes(zone, bay):
    """As many whole hexagons as go in, points up, in the middle of it: rows of n, every other one half a step aside."""
    (x0, z0, x1, z1), (af, step) = zone, HEXAGON[bay]
    rise, high = step * math.sqrt(3) / 2, 2 * af / math.sqrt(3)
    n, rows = int((x1 - x0 - af) / step + 0.5), int((z1 - z0 - high) / rise) + 1
    return union([G.hexagon(af, (x0 + x1) / 2 + (i - (n - 0.5) / 2 + r % 2 / 2) * step, (z0 + z1) / 2 + (r - (rows - 1) / 2) * rise, 30)
                  for r in range(rows) for i in range(n)])


def stripes(zone, _):
    """Slanting up to the right, as far as it reaches; what is left of one in a corner has to be worth it."""
    (x0, z0, x1, z1), (wide, step, r) = zone, STRIPE
    long, xm, zm = x1 - x0 + z1 - z0, (x0 + x1) / 2, (z0 + z1) / 2
    n = int(long / step)
    cs = union([rect(-long, i * step - wide / 2, long, i * step + wide / 2) for i in range(-n, n + 1)]).rotate(45).translate((xm, zm)) ^ rect(*zone)
    cs = cs.offset(-r, JoinType.Round).offset(r, JoinType.Round, quality=24)
    return union([c for c in cs.decompose() if c.area() > 2 * wide ** 2])


@functools.cache
def card(cal, texture: str) -> Manifold:
    """In its seat: the caliber's name beside its texture, on a tall card under it."""
    x0, front, x1, back, z0, z1 = CARD_SEAT[cal.bay]
    (aside, right, edge), top, words = MARGIN[cal.bay], LIP[cal.bay], G.text2d(cal.label.upper(), LABEL_CAP[cal.bay], FONT)
    a, b, c, d = words.bounds()
    low = z0 + aside if cal.bay == "tall" else (z0 + top - (d - b)) / 2
    words = words.translate((x0 + aside - a, low - b))
    if cal.bay == "tall":
        zone = x0 + aside, low + d - b + LABEL_GAP, x1 - right, top - edge
    else:
        zone = x0 + aside + c - a + LABEL_GAP, z0 + edge, x1 - right, top - edge
    hollows = {"hexagons": hexes, "stripes": stripes}[texture](zone, cal.bay)
    outline, e = rect(x0, z0, x1, z1), BED_EDGE
    solid = hull([along_y(outline, front, back - e), along_y(outline.offset(-e, JoinType.Miter), front, back)])
    return solid - along_y(hollows, front - 1, front + TEXTURE_D) + along_y(words, front - LABEL_T, front + 0.01)


# ---------------------------------------------------------------- the silica cassette
def cassette_box(bay):
    """Its outside with the lid on, and the room in it for the beads, up to the lid."""
    room, (end, face, over), wall = SILICA_ROOM[bay], CASSETTE_CLR, CASSETTE_WALL
    out = Room(room.x0 + end, room.y0 + face, room.x1 - end, room.y1 - face, room.z0, room.z1 - over)
    aside = TAB_T + TAB_BUMP + TAB_CLR * math.sqrt(2) + M.SKIN   # a tab, its catch, and what is left behind that
    return out, Room(out.x0 + aside, out.y0 + wall, out.x1 - aside, out.y1 - wall, out.z0 + wall, out.z1 - wall)


def tab_bump(x, z, grow=0.0):
    """The left tab's bump (x, z), its tip toward the cassette, 45 degrees up and down; or its catch, wider all round."""
    high = TAB_BUMP + grow * math.sqrt(2)
    return poly([(x - 1, z - high - 1), (x + high, z), (x - 1, z + high + 1)])


@functools.cache
def cassette(bay: str) -> Manifold:
    """In its room. At its ends it is narrower for the lid's tabs; under them a nail gets hold of one."""
    (x0, y0, x1, y1, z0, z1), room = cassette_box(bay)
    under, foot, e = room.z1, room.z1 - TAB_L, 0.6               # the lid's underside; the tabs' ends
    side = x0 + TAB_T + TAB_GAP
    end = poly([(x0 - 1, foot - 1.5), (side, foot - 1.5), (side, under - e), (side + e, under), (side + e, under + 1), (x0 - 1, under + 1)])
    end += tab_bump(x0 + TAB_T, foot + TAB_BUMP, TAB_CLR) ^ rect(x0, foot - 1.5, side + 5, under)
    body = hull([block(x0 + e, y0 + e, x1 - e, y1 - e, z0, z0 + 1), block(x0, y0, x1, y1, z0 + e, under)])
    # the slots, in rows with a band between them, clear of the lid's rim
    low, high, band, step = room.z0 + 1, under - RIM[1] - 1, 1.6, VENT + VENT_WALL
    rows = math.ceil((high - low + band) / (VENT_L + band))
    long, n = (high - low + band) / rows - band, int((room.x1 - room.x0 - VENT) / step)
    slots = union([rect(x, z, x + VENT, z + long) for x in (XC + (i - n / 2) * step - VENT / 2 for i in range(n + 1))
                   for z in (low + r * (long + band) for r in range(rows))])
    return body - two_sides(along_y(end, y0 - 1, y1 + 1)) - block(*room[:5], z1 + 1) - along_y(slots, room.y1 - 0.01, y1 + 1)


@functools.cache
def cassette_lid(bay: str) -> Manifold:
    """On its cassette. It prints lying on its top: the rim that finds the cassette's walls, and the tabs, stand up."""
    (x0, y0, x1, y1, _, z1), room = cassette_box(bay)
    under, foot, e, (thick, deep, clear) = room.z1, room.z1 - TAB_L, 0.4, RIM
    plate = hull([block(x0 + e, y0 + e, x1 - e, y1 - e, under, z1), block(x0, y0, x1, y1, under, z1 - e)])
    rim = rect(room.x0, room.y0, room.x1, room.y1).offset(-clear, JoinType.Miter)
    tab = rect(x0, foot, x0 + TAB_T, under + 0.01) + (tab_bump(x0 + TAB_T, foot + TAB_BUMP) ^ rect(x0, foot, x0 + 5, under))
    middle = (y0 + y1) / 2
    return plate + ext(rim - rim.offset(-thick, JoinType.Miter), under - deep, under + 0.01) + two_sides(
        along_y(tab, middle - TAB_W / 2, middle + TAB_W / 2))


@functools.cache
def silica_g(bay: str) -> float:
    """What goes in, g: the room but for 0.2 mm along the walls, filled to FILL of its height."""
    x0, y0, x1, y1, z0, z1 = cassette_box(bay)[1]
    return round((x1 - x0 - 0.4) * (y1 - y0 - 0.4) * ((z1 - z0) * FILL - 0.2) / 1000 * SILICA, 1)


# ---------------------------------------------------------------- the test pieces
@functools.cache
def tests() -> dict:
    """Pieces cut from the real parts, where they are in them:

    bay      the front of a small bay: the whole head with its strip and any small card go in, and the drawer's stop is there
    click    a ring of the same bay round the click's ridges
    tray     a tray's front end with its hooks, for the head
    stop     a tray's back end with its fingers: for the bay's piece and for the ring
    slot-a, slot-b     the half slots of a roof and of the floor on it, for the peg. A strip of the closed back is their foot"""
    bay, tray_ = frame("small"), tray(M.caliber(TEST_CID), True)
    shelf, wide, front = M.DRAWER_STEP, SLOT_W + 5, DEPTH - SLOT_L - 6
    return {"bay": bay ^ block(X0, 0, X1, TEST_BAY, Z0, shelf),
            "click": bay ^ block(X0, BUMP_Y - 5, X1, GROOVE_END + 2, Z0, shelf),
            "tray": tray_ ^ block(-1, 0, 90, WELL_Y[0], 0, 100),
            "stop": tray_ ^ block(-1, FINGER_Y - 3, 90, DEPTH, 0, 100),
            "slot-a": bay ^ block(XC - wide, front, XC + wide, DEPTH, Z1 - M.T - 4, Z1),
            "slot-b": bay ^ block(XC - wide, front, XC + wide, DEPTH, Z0, 4)}


def deck_click(cal) -> tuple:
    """A strip of the tray, from the wall in front of the deck to the one behind it, over one pair of its bumps, and a strip of the
    deck that clicks into it."""
    (y0, y1), wall, x = WELL_Y, M.SILICA_WALL, 18
    strip_ = tray(cal, False) ^ block(x - 11, y0 - wall, x + 11, y1 + wall, 0, cal.H)
    return strip_, max((deck(cal) ^ block(x - 10, 0, x + 10, DEPTH, 0, 100)).decompose(), key=Manifold.volume)
