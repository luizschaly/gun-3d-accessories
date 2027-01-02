"""What shuts a bay: a front with a knob, or one with a hood to pull, and the front end of the tray that takes either. Coordinates: module.py;
everything is drawn on the lowest drawer, shut and locked.

  the knob front  a flat plate over the frame's edge, and behind it a plug in the frame's mouth. It prints on its face. A round cord in its back is
                  pressed on the frame's edge; it doesn't rub as the drawer slides.
  the drive       a quarter turn of the knob moves two bolts outward. The knob sits in the plate's bore from behind, so a pull on it goes straight into
                  the front. Behind it are the bolts, and behind those the cam, whose key goes between them into the knob: its tracks lead the bolts'
                  pins, which stand about as high as the knob's axis, so that they are pushed straight outward, at a nearly even pace. The knob stops on
                  lugs of its own. A leaf of the cam clicks at both ends, and there the tracks run level, so nothing but the knob moves the bolts.
  the bolts       go in tunnels through the plug, whose back wall takes what the front is pulled with. In the knob's bore a roof goes on over them, as far
                  toward their pins as the cam's key lets it: a bolt held only as far as the bore would tip, and wedge. Each has a leg that reaches past the tray's corner
                  and a tip that goes behind a ledge in the frame's side (rail.py): the tip slopes, so the last of the turn draws the front in; then it lies
                  flat on the ledge. A tall front's reach up and hold on the upper drawer's ledges too: its cord is too far up to be held from below.
  together        1. the bar into the knob, along its groove; the front's hole then keeps it there. 2. a ring of cord round the knob, and both into the
                  front from behind. 3. the roof after them. 4. the bolts from the sides, under it. 5. the cam from behind: it keeps the roof in.
                  6. the cord into its groove. 7. the whole onto the tray, for good, whose front then keeps all of it in. No screw, no spring.
  the pull front  a hood to pull, a seat for the card under it, and round it a channel for the seal strip, which is squeezed against the
                  bay. It prints on its back, so up is toward the front there: what looks back in it leans 45 degrees.
  the hooks       four, on the tray's front, for they bend along its layers. Either front is pushed on once; its pockets are blind, so no air comes
                  through them.
  the click       two fingers low in the tray's corners, behind the same ledges as the bolts, which pass over them: they hold a drawer that isn't
                  locked. They begin to bite where the cord no longer pushes.

Every clearance is an assumption: nothing here has been printed yet.
"""
import functools
import math
from pathlib import Path

import numpy as np
from matplotlib import font_manager

import module as M
import rail as R
from module import BAYS, DRAWER_STEP, FRAME_AT, GAP, HEAD_T, LEAD, OUT, T, TRAY_W, XC, Room, along_x, along_y, on_side
import geometry as G
from geometry import JoinType, Manifold, add, block, circle, ext, hull, poly, rect, union       # after module, which says where it is
from profiles import LAYER

WALL = R.WALL       # a bay's left side; its floor is at -GAP
PATTERNS = "hexagons", "stripes"         # of a hole deck's drawer, of a foam drawer

# ---------------------------------------------------------------- the knob front
EDGE = 0.4          # so far inside its share of the frame's front it ends: two over each other are 0.8 apart, more than a shut one can lift
FRONT_OUT = 11.0    # its face, in front of the frame
BACK = -0.4         # the plate's back: shut, this far in front of the frame's edge
CORNER, SOFT = 6.0, 2.7      # its corners' radius, and that of its face's edge: that one lies on the bed, so it takes 1.6 of the face (arc())
BACK_CORNER, BACK_Y = 4.7, -2.1          # behind, where the cord's groove is, its corners are fuller, for the wall round that; from here on
PLUG = 0.45         # what stands in the mouth, to the bay all round
# its cord: closed-cell silicone sponge, laid in a groove
CORD, SQUEEZE = 3.0, 1.0     # round; so much flatter once it is shut
GROOVE = CORD - SQUEEZE + BACK           # deep: this and the gap at the plate's back are what the cord has left
CORD_AT = 1.9       # its middle, outward from the bay's wall: the middle of what is flat there beside lead-in and clip
CORD_R = 2.5        # its middle's radius at the corners
FLAT = T - LEAD - 1.6        # the flat it has at least, wide: a clip may take 1.6 of the frame's edge from outside
# the knob: a disc in the plate's hole, a flange behind it, two lugs before that
KNOB_R = {"small": 11.5, "tall": 14.0}
AXIS = {"small": 17.2, "tall": 18.2}     # high: the middle of a small front; as low in a tall one as its bore lets it
KNOB_CLR = 0.3      # in the hole, and the flange in its bore
BORE = {"small": 15.3, "tall": 17.0}
KNOB_Y = (-15.5, -5.6, 0.9)  # its face, 4.5 before the front's, its flange's front, its back
KNOB_SOFT = 1.0     # its face's edge
LUG = (2.4, 1.8, 15.0)       # out of the disc, along y, half as wide in degrees: short, for the hole's wall ends before them, and the bar's prongs want it deep
STOP_FREE = 1.2     # degrees it goes past either end before a lug meets its stop
RING_H = 2.5        # what a ring of the same cord has left between knob and bore: it only rubs, so it is squeezed half as much
RING_W = 1.8        # its groove's floor; in front that slopes 45 degrees, for the knob prints on its back
# its bar, which is what fingers hold: along x as it is locked
GRIP_W, GRIP_OUT, GRIP_SOFT = 8.0, 14.0, 2.4         # wide, with round ends; out of the front's face, 9.5 of it out of the knob; its outer edges' radius: they lie on the bed, so they take 1.4 of it
GRIP_IN = 0.5       # its ends, inside the knob's edge
FOOT = (3.0, 6.0, 8.0, 1.5)  # its neck, half of it, its foot, half of it, how deep in the knob, and how much of that its foot is as wide as it is. The front's hole keeps it in
PRONG = (1.1, 4.6)  # by its foot's two corners, which go on to the hole's wall and meet it over so much of its depth, from so far beside its middle: behind the disc, for white would show
                    # in the groove's open end, which is up on an open drawer. The neck and all else end as far inside that as 45 degrees let these reach. The deeper they are, the
                    # less shows; the further aside, the less from in front, but the more from above
HOLLOW = (4.2, 6.0, 0.6)     # for a thumb, in its face at that end, the upper one on an open drawer: across, along, deep. Its flanks print at 45 degrees, its floor is a bridge
FOOT_CLR = 0.2
FOOT_WALL = 0.9     # its groove is open at the right only: so much wall is left at the other end, where its corners come nearest to the knob's edge
# the bolts, the left one, locked
STROKE = 2.6
LEG_X = (-2.8, 1.1)  # its leg: 0.4 beside the ledge, more than a shut drawer can go aside in its runners
TIP_X = R.LEDGE_X - 2.2      # its tip's end, 0.35 before the frame's side: more than that too
FLAT_IN = 0.7, 0.9   # so far past the ledge's edge the tip is flat, along its face; from there it slopes. A tall one's upper tip stays behind the lower
                    # one, its bar tipped in its tunnel: so its flat is longer
DRAWS = 0.85        # the slope draws the front in by so much
TIP_BENDS = (0.2, 0.14), (0.4, 0.3), (0.6, 0.47), (0.8, 0.69)      # its bends, from the flat to its end: shares of its way out, of its way in. The
                    # harder the cord presses the gentler, so that the bolts are pushed about as hard all the way
TIP_Y = 20.0        # its back
TIP_Z = (2.6, 7.5)  # over the click's finger, under the channel's lip, with room for a front that hangs lower or is lifted
TIPS = {"small": (TIP_Z,), "tall": (TIP_Z, (2.6, 7.5))}      # one for each level of ledges
BAR_Y = (1.5, 7.4)  # its bar; behind the knob it is only as thick as up to PIN_Y[0], and the pin stands out of that
BAR_TOP = {"small": 0.6, "tall": 2.4}   # its upper side, from the axis; its underside is the tip's
PIN, PIN_Y = 2.25, (4.2, 6.0)            # radius; from here to there: short and far forward, for a push behind the bar twists it
PIN_AT = {"small": (8.4, 0.6), "tall": (8.4, 0.0)}       # from the knob's axis, locked: outward and down. At its height the cam pushes straight outward, on
                    # both sides; a small one's bar ends too low for that, and the top of its pin with it
BAR_BEVEL = {"small": (2.0, 2.0), "tall": (4.5, 2.0)}    # its back edges, the lower and the upper: so its tunnel's ceiling is short enough to print
ROOF = (1.2, 4.2, 0.25, 0.1)             # the roof over them in the knob's bore: its front, its back; its play in the bore, and over the bars. Lifted, it
                    # still ends a tipping bolt's way before the tunnels do
ROOF_EAR = (0.55, 2.6)       # its ears: out of the bore, high
TUNNEL = (0.1, 0.3, 0.3)     # play under a bar, over it, before and behind it
NOTCH_X = {"small": 4.0, "tall": 6.3}    # the plug's sides are cut back to here for the legs, and for a tall one's
RISER = (-5.2, 3.4)  # ... riser, which pushes its upper tip out: from side to side in the mouth, for a leg's thickness would bend by millimetres
ARM = (DRAWER_STEP - 4.5, DRAWER_STEP, 9.0, 5.0)         # its second bar: its underside at its end, its top, how far in, how thick (from BAR_Y's front, to here)
# the cam
CAM_Y = (4.5, 9.9)
TRACK, TRACK_CLR = 6.3, 0.25             # its tracks' floor; their play round a pin
CAM_CLR = 0.25      # its rim in the bore: the leaf presses it over to the other side
DWELL = 5.0         # degrees at each end over which the bolts stand still
EASE = 0.8          # the bolts go so many times faster at first, where nothing presses yet, than at last, and 1 more. Much faster and they would wedge there
KEY = (10.4, 6.4, 6.0)       # its key: wide, thick, deep in the knob; less what the tracks take of its corners. It prints upright, so a twist shears it across
                    # its layers: as thick as the pins leave room for
KEY_CLR = 0.25
LEAF_PRESSED = 0.3  # and so much further than its bump stands out the bore presses it in, between the knob's ends
LEAF = (1.4, 1.7)   # the leaf in its rim: thick, its bump out of the bore's radius. Long and bent far, for a printer 0.1 off changes that by
                    # 0.4, and the cam's play by as much
LEAF_LONG = {"small": 30.0, "tall": 28.0}        # about as long as its hoop lets it: it is bent on every turn
LEAF_FLANK = 55.0   # its bump's flanks, degrees: steeper clicks harder, from about 70 on it would lock
LEAF_ROOM = 2.3     # behind it
LEAF_AT = 25.0      # its bump's place, degrees over the right
# the card's place in it: a card goes in as a sliding door does
CARD_SHOWS = {"small": (-6.35, 28.0, 1.65, 32.75), "tall": (-6.35, 24.75, 31.7, 79.1)}         # its opening: x0, x1, z0, z1. The shorter way, 31.1, is all that goes: the plate behind it
                    # prints over that hole, so it closes at 45 degrees to a ceiling of CEILING, and has to be closed SKIN before the bolts' tunnels
CARD_R = 4.0        # its corners
CARD_OUT = 0.6      # its face, before the front's
LIP_FACE = 0.8      # what of the front's face is before its rim, thick
RIM_T, POST = 0.8, 0.9       # its rim, which is wider than its face above and below and holds it, thick; and two posts across the rim's room, wide: they make three bridges of that. So
                    # it is black all along the gap over the card, round its corners too, but for the posts
CARD_DOWN, CARD_UP, CARD_LIFT = 0.5, 1.0, 0.9        # the rim goes so far behind the face, below and above; and the card can be lifted so far, which the gap over it shows. 0.4 of the
                    # upper goes when a printer makes all thin
CARD_CLR = (0.3, 0.2)        # beside it, and beside the posts; and over it when it is lifted, under it, and behind the front's face
CEILING = 12.0      # the longest bridge
# the pattern
PATTERN_D = 2.6     # deep: most of its floor is in shadow, so that it is darker than the face, as in the picture
HEXAGON = (3.0, 6.6, 5.7)    # its corners' radius; from one to the next, and from row to row
TALLER = {bay: b.h - {"small": 35.8, "tall": 80.8}[bay] for bay, b in BAYS.items()}        # what a bay is higher than today's: there the pattern goes on, and a pull front's hood goes up
FIELD = {bay: (5 + int(M.WIDER / 2 // HEXAGON[1]), rows + int((TALLER[bay] + 1e-6) // HEXAGON[2])) for bay, rows in (("small", 4), ("tall", 9))}           # so many side by side, points up, and so many
                    # rows, about the card's middle, or as far over it as the front is higher
FIELD_X = 17.0      # the first one's middle, from the knob's
STRIPE = (3.4, 5.6, 0.6)     # the stripes in the same field: wide, from one to the next, their corners' radius
STRIPE_ENDS = (24, 2)        # of any stripes: the sides of a whole circle at their corners; and what is left of one is at least so many times the square of its width

# ---------------------------------------------------------------- the pull front
HEAD_GAP = 0.45     # to the bay, all round
HOOD = 11.0         # HEAD_T of it stand in the bay, and this much in front of the frame
HEAD_EDGE = 0.4     # the bevel of its back
HOOD_IN = 1.0       # in front of the frame it is so much smaller all round, at 45 degrees; from there it slopes to the lip
HOOD_EDGE = (0.8, 0.4)       # and its face is bevelled: so deep, and so much out and in from the lip's outline
LIP = {"small": 20.1 + TALLER["small"], "tall": 60.1 + TALLER["tall"]}      # the hood's lower edge: fingers go under it
LIP_T, LIP_H, LIP_IN = 4.1, 5.0, 7.0     # the lip: thick, its front this high, and this far in from the head's sides
STRIP = (6.0, 3.0)  # the seal: a self-adhesive closed-cell sponge strip (EPDM or silicone), wide and thick
CHANNEL = 1.8       # its channel's depth: HEAD_GAP and this leave 2.25 mm, so it is squeezed 0.75, a quarter
STRIP_Y = 2.9       # its front edge: behind the bay's lead-in
STRIP_CLR = 0.1     # its channel is so much wider, before it and behind it
SEAT_Y, CARD_T = 1.6, 2.4    # the card's seat: its back; the card's thickness
SILL, SEAT_IN = 3.4, 5.5     # its lower edge over the bay's floor; its ends, from the head's sides
UNDER = 6.0         # the seat goes on this far up behind the lip
SEAT_LIFT = 1.0     # and this much over the card, so that it can be lifted over ...
CARD_BUMP = (0.45, 8.0, 25.0)        # ... the bumps before its lower edge: high, wide, from the middle. Its weight keeps it down
BUMP_CLR = 0.25     # they stand so far before the card
BUMP_LEAN = (0.05, 0.3, 0.5)         # lean back so much; are so thick at their tops; and so far under the seat they begin, and so much more than 45 degrees their front slopes
SEAT_CLR = 0.3      # the card's play at either end
CARD_EDGE = 0.6     # its back's bevel

# ---------------------------------------------------------------- what the cards say
FONT = "DejaVu Sans:bold"
for file in ("card.ttf", "card-narrow.ttf", "card-small.ttf"):                      # by name, so that a missing one stops everything here: matplotlib would only take another type
    font_manager.fontManager.addfont(Path(__file__).parent / "fonts" / file)
LABEL_T = 0.6       # its letters, white: three layers, the last ones, so a card takes one change of filament. They stand on its face
# the knob front's, as in the picture: the caliber, and small under it how many rounds, in the picture's own type (Archivo; fonts/OFL.txt). Its thin strokes are thinner than two lines of a nozzle
# at this size: so every letter is made fatter all round, and up and down some more, and then they are moved apart
LABEL = {"small": ("Slider Card:bold", 5.3, 0.1, 0.0, 0.1), "tall": ("Slider Card Narrow:bold", 4.4, 0.1, 0.05, 0.26)}          # the type, its capitals, one size for all cards of a bay, so
                    # that the longest of its ready-made drawers fits; so much fatter, so much more up and down, and so much more between two letters
ROUNDS = ("Slider Card Small:500", 3.4, 0.08, 0.0, 0.3)          # the same of the small line
LABEL_X, LABEL_RIGHT = 2.7, 2.5          # from the plate's left side; and so far from its right one the name ends at least
LABEL_Z, ROUNDS_Z = 1.5, 5.7             # the name's lower edge under the plate's middle, and the small line's under that
# the pull front's: the caliber, and beside it, on a tall one over it, a texture that says what is in the drawer
PULL_CAP = {"small": 7.4, "tall": 9.0}   # one size for all cards of a bay, so that the longest fits; smaller only where a narrow frame's card has no room for the name between its margins
READ = 3.0          # on either card: lower capitals can't be read in print; then only the name's first word stands there, as on the can
MARGIN = {"small": (4.5, 2.2, 1.25), "tall": (5.0, 5.0, 5.0)}        # the label's from the left; the texture's from the right, and from below and above
LABEL_GAP = 3.5     # between them
TEXTURE_D = 1.4     # deep: 1 mm of card stays behind it
CELL = {"small": (3.4, 4.2), "tall": (4.8, 6.0)}         # its hexagons, for a hole deck: across the flats, and from one to the next
RIB = (1.7, 3.5, 0.5)        # its stripes, for foam: wide, from one to the next, their corners' radius

# ---------------------------------------------------------------- the hooks, and the tray's front end
# arms that stand out of the tray's front into the front, a barb on each arm's outer side: their middles, and their barbs' lower edges. Beside the
# knob's bore and over its bolts
HOOKS = {"small": ((9.0, 21.4), (25.0 + M.WIDER / 2, 21.4), (62.3 + M.WIDER / 2, 21.4), (78.3 + M.WIDER, 21.4)),
         "tall": ((9.0, 24.6), (78.3 + M.WIDER, 24.6), (9.0, 7.0 + DRAWER_STEP), (78.3 + M.WIDER, 7.0 + DRAWER_STEP))}
HOOK_T = {"small": 1.0, "tall": 1.2}     # an arm's thickness, the way it bends: a small front goes on with all four at once
HOOK_H = 8.0        # its height at the barb; it grows 45 degrees toward its root
BARB, BARB_FLAT = 0.85, 0.4  # out of the arm; thick at its tip
RAKE = 15.0         # its back, and the edge it catches on, lean this many degrees, so a pull draws the barb in. It also bends the arm, which draws it out:
                    # below about 10 degrees that wins and the front lets go (checks_front.py, toward_release)
HOOK_CLR, HOOK_OVER = 0.3, 0.15          # a hook in its pocket; and over it, for there the front hangs on it
HOOK_Y = 4.45       # where the barb's back meets the arm
PLAY = M.HEAD_PLAY  # the front on the tray, forward and back
FRONT_Y, FRONT_T = HEAD_T + PLAY, M.FRONT_T          # the tray's front, and how thick it is
HOOK_ROOT = FRONT_Y + 3.2    # the arms begin this deep in it, in slots: so they are long enough to bend
HOOK_L = HOOK_ROOT - HOOK_Y + BARB_FLAT  # to the barb
SIDE_IN = M.SIDE_IN  # the tray's sides at its front end, inside
CORNER_X, CORNER_Y = 4.1, M.CORNER_Y           # its corners are cut back so far for the legs, free and with their front sitting aside
CORNER_Z = 8.1      # up to here, then 45 degrees
END = 36.0          # so far back the tray's front end goes here
SIDE_TOP = 24.0     # its sides, as high as the rail; they rise to the front by
SLOPE = {"small": 6.0, "tall": 1.75}     # this much for one back: a small one's steeply, so that a finger gets at the silica cassette's ends over them
# the click's finger, the left one: it stands on the bed, so it is low; the bolts pass over it
CLICK = (1.7, 16.0, 1.9)     # thick, long from its bump to its root, high
CLICK_X = -1.0      # its outer side
CLICK_Y = R.LEDGE_Y + 1.2    # its flank meets the ledge's edge, once the drawer has come out so far; 45 degrees
CLICK_HOLD = 0.6    # over the edge
CLICK_ROOM = 0.8    # behind it


# ---------------------------------------------------------------- shapes
def rounded(x0, z0, x1, z1, r):
    return rect(x0 + r, z0 + r, x1 - r, z1 - r).offset(r, JoinType.Round, quality=64)


def points(cs):
    return [tuple(p) for p in cs.to_polygons()[0]]


def loft(*stations):
    """The convex solid through outlines standing at y: (y, outline), ..."""
    return Manifold.hull_points(np.array([(x, y, z) for y, cs in stations for x, z in points(cs)], float))


def arc(r, on_bed=False):
    """A round edge: [(how far behind its end, how far in from the side there), ...], from the end on, in steps no higher than a layer. on_bed: that end lies on the bed, where an arc would
    begin in the air: it comes down to 45 degrees, and goes on straight."""
    a = np.radians(np.linspace(45 if on_bed else 0, 90, math.ceil(r * math.pi / 2 / LAYER) + 1))
    return [(0.0, r * (2 - math.sqrt(2)))] * on_bed + list(zip(r - r * np.cos(a), r - r * np.sin(a)))


def round_the_mouth(bay: str, out, r):
    """An outline (x, z) so far outside the bay's walls, its corners r round."""
    b = BAYS[bay]
    return rounded(WALL - out, -GAP - out, WALL + b.w + out, b.h - GAP + out, r)


def face(bay: str, corner_r=CORNER):
    """The knob front's outline: its share of the frame's front but for EDGE."""
    x0, z0, high = FRAME_AT[0], FRAME_AT[2], OUT[2] / BAYS[bay].drawers
    return rounded(x0 + EDGE, z0 + EDGE, x0 + OUT[0] - EDGE, z0 + high - EDGE, corner_r)


def turned(m: Manifold, bay: str, turn: float) -> Manifold:
    """What turns with the knob, drawn locked: seen from the front it goes round against the clock to free."""
    z = AXIS[bay]
    return m.translate((-XC, 0, -z)).rotate((0, -turn, 0)).translate((XC, 0, z))


def round_axis(bay, cs):
    """An outline drawn round (0, 0), put round the knob's axis."""
    return cs.translate((XC, AXIS[bay]))


def sector(r0, r1, a0, a1):
    """Part of a ring round (0, 0), from one angle to another."""
    a = np.radians(np.linspace(a0, a1, max(3, int((a1 - a0) / 3))))
    return poly(np.r_[np.c_[r1 * np.cos(a), r1 * np.sin(a)], np.c_[r0 * np.cos(a[::-1]), r0 * np.sin(a[::-1])]])


# ---------------------------------------------------------------- the drive
def slide(turn):
    """How far out the bolts are at a turn: 0 free, STROKE locked. Level at both ends, and slower the harder they press, so that it turns about evenly."""
    p = np.clip((90 - DWELL - turn) / (90 - 2 * DWELL), 0, 1)
    return float(STROKE * math.log(1 + EASE * p) / math.log(1 + EASE))


def pin_at(bay, turn, side=-1):
    """The middle of a bolt's pin (x, z): the left one's, or with 1 the right one's."""
    out, down = PIN_AT[bay]
    return XC + side * (out - STROKE + slide(turn)), AXIS[bay] - down


def drop(r):
    """A pin (x, z) round (0, 0): a circle, below drawn to a point, for it prints lying."""
    k = r / math.sqrt(2)
    return circle(r) + poly([(-k, -k), (0, -r * math.sqrt(2)), (k, -k)])


@functools.cache
def track(bay, side):
    """Where a pin goes in the cam that turns over it: round (0, 0), the cam as it is locked. A little further at both ends."""
    out, z = [], AXIS[bay]
    for turn in np.arange(-3, 93.1, 1.5):
        x, h = pin_at(bay, turn, side)
        out.append(drop(PIN + TRACK_CLR).translate((x - XC, h - z)).rotate(-turn))
    return union([a.hull() if (a := p + q) else a for p, q in zip(out, out[1:])])


def bump(bay, grow=0.0):
    """The leaf's bump, out of the cam's rim into its notch in the bore; or the notch, wider all round."""
    r, high = BORE[bay], LEAF[1] + grow
    flank = (high + 0.5) / math.tan(math.radians(LEAF_FLANK))
    tip = 0.4 + grow * 0.4
    return poly([(r - 0.5, -tip - flank), (r + high, -tip), (r + high, tip), (r - 0.5, tip + flank)]).rotate(LEAF_AT)


@functools.cache
def key(bay):
    """The key's outline, round (0, 0), locked."""
    a, b, _ = KEY
    return rect(-a / 2, -b / 2, a / 2, b / 2) - track(bay, -1) - track(bay, 1)


@functools.cache
def cam(bay: str, pressed: float = 0) -> Manifold:
    """The cam as it is locked: its tracks forward, its key into the knob, a leaf in its rim, in its notch or pressed in so far by the bore. It prints
    on its back."""
    r, (thick, _), long, (y0, y1) = BORE[bay] - CAM_CLR, LEAF, LEAF_LONG[bay], CAM_Y
    end = LEAF_AT + math.degrees(long / (r - thick / 2))         # its root
    a = math.radians(end)
    leaf, root = sector(r - thick, r, LEAF_AT - 7, end) + (bump(bay) - circle(r - 0.5)), ((r - thick / 2) * math.cos(a), (r - thick / 2) * math.sin(a))
    if pressed:                                                  # turned round its root, about as it bends
        leaf = leaf.translate((-root[0], -root[1])).rotate(-math.degrees(pressed / (r - thick / 2) / math.sin(a - math.radians(LEAF_AT)))).translate(root)
    disc = circle(r) - sector(r - thick - LEAF_ROOM, r + 3, LEAF_AT - 11, end) + leaf + sector(r - thick, r, end - 1, end + 1)
    solid = along_y(round_axis(bay, disc), y0, y1)
    tracks = along_y(round_axis(bay, track(bay, -1) + track(bay, 1)), y0 - 1, TRACK)
    return solid - tracks + along_y(round_axis(bay, key(bay)), KNOB_Y[2] - KEY[2], y0 + 0.1)


def drive(bay: str, turn: float = 0, more: float = 0) -> dict[str, Manifold]:
    """What the knob needs besides its bar and the bolts, by its file's name. Between its ends its leaf is pressed in, or by more in a tight bore."""
    return {f"knob-cam-{bay}": turned(cam(bay, LEAF[1] + LEAF_PRESSED + more if turn % 90 else 0), bay, turn)}


def foot(clear=0.0):
    """The bar's neck and its foot in the knob (z, y), round z = 0; or their groove."""
    (neck, wide, deep, flat), y = FOOT, KNOB_Y[0]
    neck, wide, end = neck + clear, wide + clear, y + deep + clear
    slope = end - flat - clear * math.sqrt(2)                     # its flanks, 45 degrees, clear by as much
    half = [(neck, y - 1.0), (neck, slope - (wide - neck)), (wide, slope), (wide, end)]
    return poly([(v, h) for h, v in half] + [(v, -h) for h, v in reversed(half)])


def foot_end(bay, clear=0.0):
    """Where the left end of the bar's foot is, from the knob's axis; or that of its groove, clear of it."""
    return FOOT_CLR - clear - math.sqrt((KNOB_R[bay] - FOOT_WALL) ** 2 - (FOOT[1] + FOOT_CLR) ** 2)


@functools.cache
def knob_locked(bay):
    r, bore, (y0, y1, y2) = KNOB_R[bay], BORE[bay] - KNOB_CLR, KNOB_Y
    out, long, half = LUG
    disc = loft(*[(y0 + y, round_axis(bay, circle(r - by))) for y, by in arc(KNOB_SOFT)], (y1 + 0.1, round_axis(bay, circle(r))))
    lugs = along_y(round_axis(bay, sector(r - 1, r + out, -half, half) + sector(r - 1, r + out, 180 - half, 180 + half)), y1 - long, y1 + 0.1)
    # the ring's groove: its back wall, its floor, its front wall at 45 degrees
    floor, back = BORE[bay] - RING_H, y2 - 0.9
    lathe = poly([(0, y1), (bore, y1), (bore, back - RING_W - (bore - floor)), (floor, back - RING_W), (floor, back), (bore, back), (bore, y2), (0, y2)])
    flange = Manifold.revolve(lathe, 96).rotate((-90, 0, 0))
    flange = flange.translate((XC, 0, AXIS[bay]))
    groove = along_x(foot(FOOT_CLR), XC + foot_end(bay, FOOT_CLR), XC + 40).translate((0, 0, AXIS[bay]))
    wide, floor = FOOT[1] + FOOT_CLR, y0 + FOOT[2] + FOOT_CLR     # its open end's corners, which would be sharp, lead the foot in
    edge = math.sqrt(r ** 2 - wide ** 2)
    corner = poly([(edge - 0.6, wide - 0.1), (edge + 1, wide - 0.1), (edge + 1, wide + 1.6), (edge - 0.6, wide)])
    groove += along_y(round_axis(bay, corner + corner.mirror((0, 1))), floor - FOOT[3], floor)
    return disc + lugs + flange - groove - along_y(round_axis(bay, key(bay).offset(KEY_CLR, JoinType.Miter)), y2 - KEY[2] - 0.3, y2 + 1)


def knob(bay: str, turn: float) -> Manifold:
    return turned(knob_locked(bay), bay, turn)


@functools.cache
def bar_locked(bay):
    r, y0, top, end = KNOB_R[bay], -FRONT_OUT - GRIP_OUT, KNOB_Y[0] - 0.2, KNOB_Y[0] + FOOT[2]
    long, half = r - GRIP_IN, GRIP_W / 2
    plan = rounded(-long, -half, long, half, half - 0.01)
    grip = loft(*[(y0 + y, round_axis(bay, plan.offset(-by, JoinType.Round))) for y, by in arc(GRIP_SOFT, on_bed=True)], (top, round_axis(bay, plan)))
    wide, along, deep = HOLLOW
    rim = (GRIP_W - 2 * arc(GRIP_SOFT, on_bed=True)[0][1] - wide) / 2           # as far from the face's end as from its sides
    x = long - GRIP_W / 2 + wide / 2
    hollow = [rounded(x - along + d, d - wide / 2, x - d, wide / 2 - d, wide / 2 - d - 0.01) for d in (0.0, deep)]
    # the foot's corners, up to the hole's wall, at 45 degrees from where the foot first is wide enough for them
    (_, wide, _, flat), (meets, beside) = FOOT, PRONG
    right = math.sqrt(r ** 2 - beside ** 2) - (flat + wide - beside - meets)
    held = along_x(foot(), foot_end(bay), right)
    prongs = along_x(foot(), right - 1, r) ^ along_y(circle(r, seg=96), top, end)
    prongs = (prongs - block(right, top - 1, r, end + 1, -beside, beside)) ^ ext(poly([(right - 1, top), (right, end - flat - wide + beside), (r, end - flat - wide + beside + r - right), (r, end), (right - 1, end)]), -wide, wide)
    return grip - loft((y0, round_axis(bay, hollow[0])), (y0 + deep, round_axis(bay, hollow[1]))) + (held + prongs).translate((XC, 0, AXIS[bay]))


def knob_bar(bay: str, turn: float) -> Manifold:
    """The light one that fingers hold: its own print, in the knob's groove."""
    return turned(bar_locked(bay), bay, turn)


def tip(y0, z0, z1, level=0):
    """A leg from y0 back with its tip, locked. The tip's face: along the ledge's as far as FLAT_IN, then sloping back."""
    (x0, x1), edge, lean = LEG_X, (R.LEDGE_X, R.LEDGE_Y), R.LEAN

    def on_ledge(x):
        return edge[1] - lean * (edge[0] - x)
    flat = edge[0] - FLAT_IN[level]
    a, b = np.array((flat, on_ledge(flat))), np.array((TIP_X, edge[1] + DRAWS))
    slope = [tuple(a + (b - a) * share) for share in reversed(TIP_BENDS)]
    return ext(poly([(x0, y0), (x1, y0), (x1, TIP_Y), (TIP_X + 0.6, TIP_Y), (TIP_X, TIP_Y - 0.6), (TIP_X, edge[1] + DRAWS), *slope, (flat, on_ledge(flat)),
                     (x0, on_ledge(x0))]), z0, z1)


def key_room(bay):
    """Where the cam's key turns, seen from the left bolt, which goes along meanwhile; and the other way round, as the right one sees it."""
    room = key(bay).offset(TRACK_CLR, JoinType.Miter)
    return union([round_axis(bay, seen).translate((slide(turn) - STROKE, 0)) for turn in range(0, 93, 3)
                  for seen in (room.rotate(turn), room.rotate(turn).mirror((1, 0)))])


@functools.cache
def bolt(bay):
    """The left one, locked. It prints on its underside, so that a pull bends its leg along its layers."""
    (y0, y1), (x0, x1), (z0, z1), top, (e, f) = BAR_Y, LEG_X, TIP_Z, AXIS[bay] + BAR_TOP[bay], BAR_BEVEL[bay]
    x, z = pin_at(bay, 0)
    profile = poly([(y0, z0), (y1 - e, z0), (y1, z0 + e), (y1, top - f), (y1 - f, top), (y0, top)])
    end = XC - BORE[bay] - STROKE                                # free, the thick part ends beside the bore: there the cam is
    solid = along_x(profile, x0, end) + along_x(profile ^ rect(y0, z0, PIN_Y[0], top), end - 0.1, x + PIN + 0.4)
    solid += along_y(drop(PIN).translate((x, z)), PIN_Y[0] - 0.1, PIN_Y[1]) ^ along_x(profile, 0, XC)               # it goes in through the tunnel too
    solid -= along_y(key_room(bay), -20, CAM_Y[0] + 0.2)
    solid += tip(y1 - e - 0.1, z0, z1)
    if len(TIPS[bay]) > 1:                                       # up along the plug's side, in to hold there, and back to the upper ledge
        under, over, deep, thick = ARM
        a, b = RISER
        solid += block(a, y0, b, y1, z0, DRAWER_STEP + z1)
        solid += along_y(poly([(b - 0.1, under - (deep - b) - 0.1), (deep, under), (deep, over), (b - 0.1, over)]), y0, thick)
        upper = tip(y1 - 0.1, 20, DRAWER_STEP + z1, 1)
        upper = upper.trim_by_plane((0, -1, 1), (DRAWER_STEP + z0 - TIP_Y) / math.sqrt(2))                 # its underside, 45 degrees up to the back ...
        # ... and out to the tip's end
        solid += upper.trim_by_plane((1, 0, 1), (DRAWER_STEP + z0 + TIP_X) / math.sqrt(2)) + (upper ^ block(x0, 0, x1, 30, 0, 99))
    return solid


def bolts(bay: str, turn: float) -> list[Manifold]:
    """The left one and the right one."""
    left = bolt(bay).translate((STROKE - slide(turn), 0, 0))
    return [on_side(left, side) for side in ("left", "right")]


def ears(bay, clear=0.0):
    """The roof's lower corners, out of the bore's round, round the knob's axis; or their room in the front, wider by its play."""
    r, low, (out, high) = BORE[bay], BAR_TOP[bay] + ROOF[3], ROOF_EAR
    right = rect(r - 2.5, low - clear, r + out + clear, low + high + clear)
    return right + right.mirror((1, 0))


@functools.cache
def roof(bay: str) -> Manifold:
    """Half a disc in the knob's bore, on the bolts' bars. The front's tunnels have to end at that bore, which the knob goes in through; here their ceiling
    goes on, up to the cam's key and so over most of a locked bolt's pin: the cam's push can't tip a bolt till it wedges. One bolt pushes it up beside its middle: its ears
    keep it from turning in the bore and leaning on the other."""
    (y0, y1, clear, over), r = ROOF, BORE[bay]
    disc = circle(r - clear) ^ rect(-r, BAR_TOP[bay] + over, r, r)
    return along_y(round_axis(bay, disc + ears(bay)) - round_axis(bay, circle(math.hypot(*KEY[:2]) / 2 + 0.25)), y0, y1)


def tunnels(bay):
    """What the left bolt needs in the front: its tunnels through the plug, from the side to the bore, and the plug's side cut back for its leg."""
    (y0, y1), top, (e, f), (under, over, aside) = BAR_Y, AXIS[bay] + BAR_TOP[bay], BAR_BEVEL[bay], TUNNEL
    a, b, c, d = y0 - aside, y1 + aside, TIP_Z[0] - under, top + over
    r, notch = XC - BORE[bay], NOTCH_X[bay]
    out = [along_x(poly([(a, c), (b - e, c), (b, c + e), (b, d - f), (b - f, d), (a, d)]), notch - 0.1, XC),
           block(r, b - 2, XC, HEAD_T + 1, c + e, d - f),        # beside the round bore its ceiling would end in the air
           block(WALL - 0.5, a, notch, HEAD_T + 1, c - 0.4, d if len(TIPS[bay]) == 1 else DRAWER_STEP + TIP_Z[1] + 0.8)]
    if len(TIPS[bay]) > 1:
        low, high, deep, thick = ARM
        out.append(block(notch - 0.1, a, deep + STROKE + aside, thick + aside, low - (deep - notch + STROKE) - 0.3, high + over))
    return add(out)


# Where the bolts' bars press as the front is pulled, by level: from z0 to z1, on what is behind y
STRAPS = {bay: tuple([(TIP_Z[0], AXIS[bay] + BAR_TOP[bay], BAR_Y[1] + TUNNEL[2])] + [(ARM[0] - 5.0, ARM[1], ARM[3] + TUNNEL[2])] * (len(TIPS[bay]) - 1))
          for bay in BAYS}


# ---------------------------------------------------------------- the front round it
def cord(bay: str, squeezed: bool) -> Manifold:
    """The front's cord in its groove, by itself or pressed on the frame's edge."""
    floor, half = BACK - GROOVE, CORD / 2
    if squeezed:
        return along_y(round_the_mouth(bay, CORD_AT + half, CORD_R + half) - round_the_mouth(bay, CORD_AT - half, CORD_R - half), floor, 0)
    return add([along_y(round_the_mouth(bay, CORD_AT + w, CORD_R + w) - round_the_mouth(bay, CORD_AT - w, CORD_R - w), y, y + 0.1)
                for y, w in ((floor + k * 0.1, math.sqrt(half ** 2 - ((k + 0.5) * 0.1 - half) ** 2)) for k in range(round(CORD / 0.1)))])


def knob_ring(bay: str, squeezed: bool) -> Manifold:
    """A ring of the same cord round the knob: without it the bay's air went out past the drive."""
    out, y = BORE[bay], KNOB_Y[2] - 0.9 - CORD / 2
    flat = (RING_H if squeezed else CORD) / 2
    half = circle(CORD / 2).scale((flat / (CORD / 2), 1)).translate((out - RING_H + flat, y))
    return Manifold.revolve(half, 96).rotate((-90, 0, 0)).translate((XC, 0, AXIS[bay]))


def seal_long(bay: str, front: str) -> float:
    """mm: how long the seal round a front is, by itself: a "knob" front's cord, a "pull" front's strip; or the "ring" of cord round a knob."""
    round_ = math.pi * CORD ** 2 / 4
    return strip(bay, False).volume() / (STRIP[0] * STRIP[1]) if front == "pull" else (cord if front == "knob" else knob_ring)(bay, False).volume() / round_


def seat(bay: str, front: str) -> Room:
    """The card's place, for a card as big as that: front "knob" or "pull". The knob front's has round corners, CARD_R less what is free beside it, and its rim stands out of that above and
    below (card_blank()). Its letters stand on it, forward."""
    if front == "knob":
        (x0, x1, z0, z1), (aside, over) = CARD_SHOWS[bay], CARD_CLR
        return Room(x0 + aside, -FRONT_OUT - CARD_OUT, x1 - aside, LIP_FACE + over + RIM_T - FRONT_OUT, z0 + over, z1 - CARD_LIFT - over)
    x0, x1 = WALL + HEAD_GAP + SEAT_IN + SEAT_CLR, WALL + BAYS[bay].w - HEAD_GAP - SEAT_IN - SEAT_CLR
    return Room(x0, SEAT_Y - CARD_T, x1, SEAT_Y, SILL - GAP, LIP[bay] + UNDER - SEAT_LIFT)


def card_blank(bay: str, front: str) -> Manifold:
    """A card without its letters, in its place. The knob front's is a plate in the front's opening, held by its rim behind the face."""
    s = seat(bay, front)
    if front == "pull":
        outline, e = rect(s.x0, s.z0, s.x1, s.z1), CARD_EDGE           # chamfered on the bed: the first layers spread
        return loft((s.y0, outline), (s.y1 - e, outline), (s.y1, outline.offset(-e, JoinType.Miter)))
    _, _, z0, z1 = CARD_SHOWS[bay]
    outline = rounded(s.x0, s.z0, s.x1, s.z1, CARD_R - CARD_CLR[0])
    plate = loft(*[(s.y0 + y, outline.offset(-by, JoinType.Round)) for y, by in arc(0.4)], (s.y1, outline))
    aside, top = CARD_CLR[0], z1 + CARD_UP           # square above, for that leaves last, lower down, where the opening is as wide; below, its corners are the opening's, which they go in through
    rim = rounded(s.x0, z0 - CARD_DOWN, s.x1, top, CARD_R - aside) + rounded(s.x0, top - 9, s.x1, top, aside) - posts(bay, s.z0, s.z1, aside)
    return plate + along_y(rim, s.y1 - RIM_T, s.y1)


def stripes(zone, wide, step, r):
    """(x, z) Slanting up to the right, as far as the field reaches; what is left of one in a corner has to be worth it."""
    x0, z0, x1, z1 = zone
    long, xm, zm = x1 - x0 + z1 - z0, (x0 + x1) / 2, (z0 + z1) / 2
    n = int(long / step)
    cs = union([rect(-long, i * step - wide / 2, long, i * step + wide / 2) for i in range(-n, n + 1)]).rotate(45).translate((xm, zm)) ^ rect(*zone)
    cs = cs.offset(-r, JoinType.Round).offset(r, JoinType.Round, quality=STRIPE_ENDS[0])
    return union([c for c in cs.decompose() if c.area() > STRIPE_ENDS[1] * wide ** 2])


def cells(zone, af, step):
    """(x, z) As many whole hexagons as go into the field, points up, in the middle of it: rows of n, every other one half a step aside."""
    x0, z0, x1, z1 = zone
    rise, high = step * math.sqrt(3) / 2, 2 * af / math.sqrt(3)
    n, rows = int((x1 - x0 - af) / step + 0.5), int((z1 - z0 - high) / rise) + 1
    return union([G.hexagon(af, (x0 + x1) / 2 + (i - (n - 0.5) / 2 + r % 2 / 2) * step, (z0 + z1) / 2 + (r - (rows - 1) / 2) * rise, 30) for r in range(rows) for i in range(n)])


def left_low(cs, x, z):
    """An outline, its left and lower edge there."""
    b = cs.bounds()
    return cs.translate((x - b[0], z - b[1]))


def line(text, font, cap, fat, high, more):
    """A line of a knob front's card, from (0, 0): LABEL and ROUNDS say how."""
    letters = sorted(G.text2d(text, cap - 2 * (fat + high), font).decompose(), key=lambda c: c.bounds()[0])          # every one is a piece
    fatter = [c.translate((i * more, 0)).offset(fat, JoinType.Miter) for i, c in enumerate(letters)]
    return left_low(union([c.translate((0, z)) for c in fatter for z in (-high, 0, high)]), 0, 0)


def knob_name(text, bay):
    """A name on a knob front's card, from (0, 0): in its bay's type; where the plate is too narrow for it, in the tall card's, which is narrower, and if that is too wide as well, lower. Its strokes stay as much fatter."""
    s = seat(bay, "knob")
    room = s.x1 - s.x0 - LABEL_X - LABEL_RIGHT
    for how in (LABEL[bay], LABEL["tall"]):
        name = line(text, *how)
        if name.bounds()[2] <= room:
            return name
    font, cap, fat, high, more = how
    fixed, thick = 2 * fat + more * (len(text.replace(" ", "")) - 1), 2 * (fat + high)         # of its width, what doesn't go by its height; and of its height
    cap = thick + (cap - thick) * (room - fixed) / (name.bounds()[2] - fixed)
    return knob_name(text.split()[0], bay) if cap < READ and " " in text else line(text, font, cap, fat, high, more)


def says(cal):
    """(x, z) What the knob front's card says: the name over the middle of the plate, the rounds under it, both from the left."""
    s = seat(cal.bay, "knob")
    x, z = s.x0 + LABEL_X, (s.z0 + s.z1) / 2 - LABEL_Z
    return knob_name(cal.label.upper(), cal.bay).translate((x, z)) + line(f"{len(cal.holes)} rounds", *ROUNDS).translate((x, z - ROUNDS_Z))


def pull_name(cal):
    """(x, z) The name on a pull front's card: as high as its bay's, or as fits between the margins."""
    s, (aside, right, _), cap = seat(cal.bay, "pull"), MARGIN[cal.bay], PULL_CAP[cal.bay]
    name, room = cal.label.upper(), s.x1 - right - s.x0 - aside
    b = G.text2d(name, cap, FONT).bounds()
    if cap * room / (b[2] - b[0]) < READ:
        name = name.split()[0]
    return G.text2d(name, cap, FONT, max_w=room)


@functools.cache
def card(cal, front: str, foam: bool = False) -> Manifold:
    """A caliber's card in its seat. front: "knob", one for both kinds of drawer, for that front has the pattern; or "pull", whose own says whether the drawer has a hole deck or foam. It prints
    on its back, its letters last, in white."""
    blank, s = card_blank(cal.bay, front), seat(cal.bay, front)
    if front == "knob":
        return blank + along_y(says(cal), s.y0 - LABEL_T, s.y0 + 0.01)
    (aside, right, edge), top, words = MARGIN[cal.bay], LIP[cal.bay], pull_name(cal)
    wide, high = (words.bounds()[k + 2] - words.bounds()[k] for k in (0, 1))
    tall = cal.bay == "tall"
    low = s.z0 + aside if tall else (s.z0 + top - high) / 2
    zone = (s.x0 + aside, low + high + LABEL_GAP, s.x1 - right, top - edge) if tall else (s.x0 + aside + wide + LABEL_GAP, s.z0 + edge, s.x1 - right, top - edge)
    hollows = stripes(zone, *RIB) if foam else cells(zone, *CELL[cal.bay])
    return blank - along_y(hollows, s.y0 - 1, s.y0 + TEXTURE_D) + along_y(left_low(words, s.x0 + aside, low), s.y0 - LABEL_T, s.y0 + 0.01)


def posts(bay, z0, z1, clear=0.0):
    """The posts across the rim's room, under z0 and over z1; or the slots for them in the rim, wider by the play."""
    x0, x1, half = *CARD_SHOWS[bay][:2], POST / 2 + clear
    return union([rect(x - half, a, x + half, b) for x in ((2 * x0 + x1) / 3, (x0 + 2 * x1) / 3) for a, b in ((z0 - 9, z0), (z1, z1 + 9))])


def card_place(bay):
    """What of the knob front is empty for the card, and behind it, for the plate prints over that hole: its opening; behind the face its rim's room, square, so that the rim goes round the
    corners too, with 0.3 more behind for it to tip in, which prints as bridges from post to post; and the hollow, which closes at 45 degrees."""
    (x0, x1, z0, z1), lip, back = CARD_SHOWS[bay], LIP_FACE - FRONT_OUT, seat(bay, "knob").y1
    rise, top = (min(x1 - x0, z1 - z0) - CEILING) / 2, z1 + CARD_UP + CARD_LIFT + CARD_CLR[1]
    room = [along_y(rect(x0, z0 - CARD_DOWN, x1, top) - rect(x0 - 1, z0 + in_, x1 + 1, z1 - in_) - posts(bay, z0 + in_, z1 - in_), lip, back + in_) for in_ in (0.0, 0.3)]
    return add([along_y(rounded(x0, z0, x1, z1, CARD_R), -FRONT_OUT - 1, back), along_y(rect(x0, z0, x1, z1), lip, back), *room,
                loft((back, rect(x0, z0, x1, z1)), (back + rise, rect(x0 + rise, z0 + rise, x1 - rise, z1 - rise)))])


def pattern_cut(bay, pattern):
    """The hexagons or the stripes (x, z), right of the knob: every other row of the hexagons half a step aside."""
    (r, step, rise), (n, rows), (_, _, low, high) = HEXAGON, FIELD[bay], CARD_SHOWS[bay]
    hexagons = union([G.hexagon(r * math.sqrt(3), XC + FIELD_X + (i + j % 2 / 2) * step, (low + high + TALLER[bay]) / 2 + (j - (rows - 1) / 2) * rise, 30) for j in range(rows) for i in range(n)])
    if pattern == "hexagons":
        return hexagons
    return stripes(hexagons.bounds(), *STRIPE)


def knob_blank(bay: str) -> Manifold:
    """The knob front with its cord's groove and the knob's rooms, but without what knob_front() cuts."""
    outline, plug, r = face(bay), round_the_mouth(bay, -PLUG, 1.0), KNOB_R[bay] + KNOB_CLR
    solid = loft(*[(y - FRONT_OUT, outline.offset(-by, JoinType.Round)) for y, by in arc(SOFT, on_bed=True)], *[(y, face(bay, BACK_CORNER)) for y in (BACK_Y, BACK)])
    solid += loft((BACK - 0.1, plug), (HEAD_T - 1, plug), (HEAD_T, plug.offset(-1, JoinType.Miter)))
    half = CORD / 2
    groove = round_the_mouth(bay, CORD_AT + half, CORD_R + half) - round_the_mouth(bay, CORD_AT - half, CORD_R - half)
    solid -= along_y(groove - plug, BACK - GROOVE, BACK + 0.2)
    # the knob: its hole, its bore from behind, the ways of its lugs, the notches of the cam's leaf
    out, long, wide = LUG
    a, b = -wide - STOP_FREE, 90 + wide + STOP_FREE
    ways = sector(r - 1, r + out, a, b) + sector(r - 1, r + out, a + 180, b + 180)
    rim = -FRONT_OUT + 0.4
    solid -= loft((-FRONT_OUT - 0.1, round_axis(bay, circle(r + 0.5))), (rim, round_axis(bay, circle(r)))) + along_y(round_axis(bay, circle(r)), rim - 0.1, 0)
    solid -= along_y(round_axis(bay, circle(BORE[bay], seg=96)), KNOB_Y[1] - 0.1, HEAD_T + 1) + along_y(round_axis(bay, ways), KNOB_Y[1] - long - 0.3, 0)
    solid -= along_y(round_axis(bay, bump(bay, 0.25) + bump(bay, 0.25).rotate(90)), CAM_Y[0] - 0.3, HEAD_T + 1)
    solid -= along_y(round_axis(bay, ears(bay, ROOF[2])), ROOF[0] - 0.3, HEAD_T + 1)
    return solid


@functools.cache
def knob_front(bay: str, pattern: str) -> Manifold:
    """One piece, for every caliber of a bay. It prints on its face."""
    left, cut = tunnels(bay), along_y(pattern_cut(bay, pattern), -FRONT_OUT - 1, PATTERN_D - FRONT_OUT)
    return knob_blank(bay) - on_side(left, "left") - on_side(left, "right") - pockets(bay) - card_place(bay) - cut


# ---------------------------------------------------------------- the hooks
def side_of(x):
    """-1 for what is left in the drawer, 1 for what is right: which way out is."""
    return -1 if x < XC else 1


def under(z, y):
    """The lower edge of a hook whose barb's is at z: it rises 45 degrees toward the front, for the tray prints flat."""
    return z + HOOK_Y - BARB_FLAT - y


def hooks(bay: str) -> list:
    """The tray's four hooks, with their roots in its front."""
    out, lean = [], math.tan(math.radians(RAKE))
    end, root = HOOK_Y - BARB_FLAT - BARB, HOOK_ROOT + 0.5
    for x, z in HOOKS[bay]:
        s = side_of(x)
        e, i, top = x + s * HOOK_T[bay] / 2, x - s * HOOK_T[bay] / 2, z + HOOK_H     # the arm's outer and inner side

        def from_below(m, outward):
            """Cut off under(): and as much a mm more, outward from the arm's side."""
            long = math.sqrt(outward ** 2 + 2)
            return m.trim_by_plane((-s * outward / long, 1 / long, 1 / long), (under(z, 0) - s * outward * e) / long)
        arm = from_below(block(min(e, i), end, max(e, i), root, 0, top), 0)
        barb = ext(poly([(i, end), (e, end), (e + s * BARB, end + BARB), (e + s * BARB, HOOK_Y + lean * BARB), (e, HOOK_Y), (i, HOOK_Y)]), 0, top)
        out.append(arm + from_below(from_below(barb, 0), lean + 0.05))       # its edge leans back: cut level, it would begin in the air
    return out


@functools.cache
def pockets(bay):
    """The room for them in either front: a neck wide enough for a barb on its way in, and behind the edge it catches on the room for it to spring out."""
    out, lean = [], math.tan(math.radians(RAKE))
    c, end, half = HOOK_CLR, HOOK_Y - BARB_FLAT - BARB - HOOK_CLR, HOOK_T[bay] / 2
    for x, z in HOOKS[bay]:
        s = side_of(x)
        e, i, far = x + s * (half + c), x - s * (half + BARB + c), x + s * (half + BARB + c)
        edge = HOOK_Y + PLAY + lean * c
        plan = poly([(i, HEAD_T + 1), (i, end), (far, end), (far, edge + lean * BARB), (e, edge), (e, HEAD_T + 1)])
        low, high = [(y, under(z, y) - 1.5 * c) for y in (end, HEAD_T + 1)], z + HOOK_H + HOOK_OVER
        out.append(ext(plan, 0, 100) ^ along_x(poly(low + [(HEAD_T + 1, high), (end, high)]), -10, 100 + M.WIDER))
        a, b = sorted((e, i))                                    # the way in, 0.5 wider: the pull front's bed spreads its edge
        z0, z1 = under(z, HEAD_T) - 1.5 * c, z + HOOK_H + HOOK_OVER
        out.append(loft((HEAD_T - 0.5, rect(a, z0, b, z1)), (HEAD_T + 0.01, rect(a - 0.5, z0 - 0.5, b + 0.5, z1 + 0.5))))
    return add(out)


def slots(bay):
    """Room for the hooks to bend, in the tray's front."""
    out, y0 = [], FRONT_Y - 1
    for x, z in HOOKS[bay]:
        a, b = sorted((x - side_of(x) * (HOOK_T[bay] / 2 + 0.6), x + side_of(x) * (HOOK_T[bay] / 2 + 0.5)))
        high = z + HOOK_H + 0.6
        out.append(along_x(poly([(y0, under(z, y0) - 1.2), (HOOK_ROOT, under(z, HOOK_ROOT) - 1.2), (HOOK_ROOT, high), (y0, high)]), a, b))
    return add(out)


# ---------------------------------------------------------------- the pull front
def head_ring(bay, inset):
    """Its outline (x, z), so far inside itself."""
    b, g = BAYS[bay], HEAD_GAP + inset
    return rect(WALL + g, g - GAP, WALL + b.w - g, b.h - GAP - g)


def strip(bay: str, squeezed: bool) -> Manifold:
    """The seal strip in the pull front's channel, as it is with the drawer shut or by itself."""
    outer = head_ring(bay, -HEAD_GAP if squeezed else CHANNEL - STRIP[1])
    return along_y(outer - head_ring(bay, CHANNEL), STRIP_Y, STRIP_Y + STRIP[0])


@functools.cache
def pull_front(bay: str) -> Manifold:
    """For every caliber of a bay. It prints on its back."""
    outline, core, (x0, _, x1, _), lip = head_ring(bay, 0), head_ring(bay, CHANNEL), head_ring(bay, 0).bounds(), LIP[bay]
    solid = loft((HEAD_T, outline.offset(-HEAD_EDGE, JoinType.Miter)), (HEAD_T - HEAD_EDGE, outline), (0, outline))
    nose = rect(x0 + LIP_IN, lip, x1 - LIP_IN, lip + LIP_H)
    solid += loft((0, outline), (-HOOD_IN, outline.offset(-HOOD_IN, JoinType.Miter)), (HOOD_EDGE[0] - HOOD, nose.offset(HOOD_EDGE[1], JoinType.Miter)),
                  (-HOOD, nose.offset(-HOOD_EDGE[1], JoinType.Miter)))
    # the strip's channel. Its front wall slopes 45 degrees: it hangs over the channel as the front prints
    y0, y1 = STRIP_Y - STRIP_CLR, STRIP_Y + STRIP[0] + STRIP_CLR
    solid -= along_y(outline.offset(1, JoinType.Miter), y0 - CHANNEL, y1) - along_y(core, y0 - CHANNEL - 1, y1 + 1) - loft((y0 - CHANNEL, outline), (y0, core))
    # the card's seat, up behind the lip, and the bumps in front of the card
    back, top, front, sill = SEAT_Y, lip + UNDER, LIP_T - HOOD, SILL - GAP
    room = poly([(-20, sill), (back, sill), (back, top), (front + UNDER, top), (front, lip), (-20, lip)])
    solid -= along_x(room, x0 + SEAT_IN, x1 - SEAT_IN)
    (high, wide, aside), (lean, thick, foot) = CARD_BUMP, BUMP_LEAN
    before = SEAT_Y - CARD_T - BUMP_CLR                              # the bumps' backs, this near to the card
    ridge = poly([(before + lean, sill - foot), (before, sill + high), (before - thick, sill + high), (before - thick - high - foot, sill - foot)])
    solid += add([along_x(ridge, x - wide / 2, x + wide / 2) for x in (XC - aside, XC + aside)])
    return solid - pockets(bay)


# ---------------------------------------------------------------- the tray's front end
def click_finger(bent: float = 0.0) -> Manifold:
    """The left one, or bent in by so much at its bump, all of it moved: its shape at its bump is what the ledge meets."""
    (thick, long, high), x0, far = CLICK, CLICK_X + bent, R.LEDGE_X - CLICK_HOLD + bent
    free, y = R.LEDGE_Y + 0.6, CLICK_Y + CLICK_HOLD
    end = y + long + 1                                           # in the tray's side, 0.5 behind its root
    cs = poly([(x0 + thick, free), (far + (y - free), free), (far, y), (far, y + 1), (x0, y + 1 + x0 - far), (x0, end), (x0 + thick, end)])
    return R.on_bed(cs, high)


def click_fingers() -> Manifold:
    left = click_finger()
    return on_side(left, "left") + on_side(left, "right")


def on_tray(bay: str, front: str, pattern: str = PATTERNS[0], turn: float = 0) -> dict[str, Manifold]:
    """All that is printed of a front but its card, by its file's name, on the tray, the knob turned so."""
    if front == "pull":
        return {f"front-pull-{bay}": pull_front(bay)}
    left, right = bolts(bay, turn)
    return {f"front-knob-{bay}-{pattern}": knob_front(bay, pattern), f"knob-{bay}": knob(bay, turn), f"knob-bar-{bay}": knob_bar(bay, turn), f"knob-roof-{bay}": roof(bay), **drive(bay, turn),
            f"bolt-{bay}-left": left, f"bolt-{bay}-right": right}


def corner(bay):
    """What the left corner of a tray hasn't got: the room of the bolt's leg, over each ledge, and that of the click's finger."""
    (thick, long, high), low = CLICK, TIP_Z[0] - 0.6
    out = [along_y(poly([(-1, z0), (CORNER_X, z0), (CORNER_X, z1), (-1, z1 + CORNER_X + 1)]), FRONT_Y - 1, CORNER_Y)
           for z0, z1 in ((low, CORNER_Z), (DRAWER_STEP - 11.5, DRAWER_STEP + CORNER_Z))[:len(TIPS[bay])]]
    x, y = CLICK_X + thick + CLICK_ROOM, CLICK_Y + CLICK_HOLD + 0.5 + long
    z = high + 0.4
    room = along_y(poly([(-1, -1), (x, -1), (x, z), (-1, z + x + 1)]), R.LEDGE_Y + 0.1, y)
    e = R.FOOT                                                   # its edges on the bed, chamfered: the first layers spread
    edge = hull([block(-1, R.LEDGE_Y + 0.1 - e, x + e, y + e, -0.01, 0), block(-1, R.LEDGE_Y + 0.1, x, y, e, e + 0.01)])
    return add(out + [room, edge])


def side_top(bay, y):
    """How high the tray's sides are there: from the front's height down to SIDE_TOP."""
    return max(SIDE_TOP, front_top(bay) - SLOPE[bay] * max(0.0, y - FRONT_Y - FRONT_T))


def front_top(bay):
    return max(z for _, z in HOOKS[bay]) + HOOK_H + 4


@functools.cache
def tray_front(bay: str, sloped: bool = True) -> Manifold:
    """The front end of every tray of a bay, as far as END: its front with the hooks, the front ends of its sides, its corners cut back for the bolts,
    and the click's fingers. Without a floor, and without its rails: those are the tray's. Not sloped: its sides as high as its front all along, for kit.py."""
    top, y1, e = front_top(bay), FRONT_Y + FRONT_T, 0.6
    down = y1 + (top - SIDE_TOP) / SLOPE[bay]
    level = [(down, SIDE_TOP)] if down < END else []
    profile = poly([(FRONT_Y, 0), (END, 0), (END, side_top(bay, END)), *level, (y1, top), (FRONT_Y + e, top), (FRONT_Y, top - e)]) if sloped else poly([(FRONT_Y, 0), (END, 0), (END, top), (FRONT_Y + e, top), (FRONT_Y, top - e)])
    solid = hull([block(e, FRONT_Y + e, TRAY_W - e, END, 0, 1), block(0, FRONT_Y, TRAY_W, END, e, top)]) ^ along_x(profile, 0, TRAY_W)
    a, b = SIDE_IN
    half = [(a, y1), (a, CORNER_Y + M.SKIN), (b, CORNER_Y + M.SKIN + a - b), (b, END + 1)]
    solid -= ext(poly(half[::-1] + [(TRAY_W - x, y) for x, y in half]), -1, 100)
    solid = solid - slots(bay) - on_side(corner(bay), "left") - on_side(corner(bay), "right")
    return add([solid, click_fingers()] + hooks(bay))
