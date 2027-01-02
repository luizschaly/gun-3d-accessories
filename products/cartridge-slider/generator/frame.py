"""The frame, its divider, the base with its feet, the covers, the handle and the wall tie. Coordinates: module.py. What runs in a frame: rail.py; what shuts it: front.py; what joins it to others: joints.py.

  the frame     a box closed at the back, one bay. Every one has both levels' channels, so a divider can come later (but for a low one: that is a single small bay). It prints standing on its back: what runs along its
                depth prints upright, what looks back in it is a short bridge.
  the divider   makes two small bays of it, from the front, and comes out again. It carries nothing: the upper drawer hangs in the frame's own channels.
                Its bar's ends lie in the lead-in of the frame's mouth, 45 degrees on 45 degrees. There it stops, and there no slit is left under a front's cord, which runs over
                from the frame's edge to the bar; a printer 0.1 off only puts the bar 0.24 before that edge (a fat one) or 0.44 behind it (a thin one). Shut fronts press it on its seat. Behind the seat the bar
                has room at both ends; there a piece of the fronts' cord stands in a groove (end_cords()), or a pull front's strip, which lies beside that room, would let air past.
                Behind the bar two small bays share a little air.
                Its plate lies on two guides over the lower channels, under two others further back; in front its shoulders stand under the ribs of the upper ledges.
  its catches   one a side: a barb in a pocket of the frame's wall, on a leaf that begins behind the bar and runs back beside the wall. A pull on the divider pulls that leaf long. The
                barb's face leans (CATCH_LEAN), so the pull goes past the leaf on its outer side and turns the barb further out. A tab on each stands behind the bar, well away
                from the side: thumb and finger, from the front over the bar, press the two together and pull the divider out by them.
  the base      a slab with a roof's tabs. Two feet slide in it from front to back, in undercut channels open below.
  a foot        solid. Its thick part holds it in its channel; behind that two arms end in bumps. A gate in the base lets them in by themselves, but not out again: its faces lean as
                the catches' do. To take a foot out, turn the base over, draw the foot out as far as it goes, press its two arms together near their ends with long-nosed pliers in the
                open channel, and pull. A ridge behind the gate and one at the other end of the way make the clicks. In, it is wholly under the base. To draw it out after carrying, tip
                the stack back a little: a hollow under its front end takes a fingertip.
  the covers    slots and clips' pockets as every underside has them, lying on the bed; at the back two channels for a wall tie's tongue. The plain one and the handle's are alike but
                for how they print, and for what the handle needs in the middle of its own.
  the handle    a closed, round loop, which prints lying on its side: so each of its layers holds all of it, hooks and all, and a lift pulls them along themselves. Under it two hooks, nearly
                as wide as it is, reach through the cover; their lips look forward and lie under the cover's. So a pull aside, whose line goes by the handle's middle there, still goes through them. A rib in the
                cover parts each lip in two, for a room as wide would be too long a bridge. A lift bends the cover, which the tabs hold at its sides: so it is thicker under the handle, and the hooks'
                tops are a little round. It goes down into the cover HANDLE_IN too far back and is pushed forward.
  its lock      fills the way back, behind the front hook, from below: so the cover is in the hand, not on a frame. Two arms click it in. The hook's back leans, its lower end further back: what lifts the
                handle or pushes it back drives the lock further in. And once the cover is on its frame, the frame's roof is under the lock. Nothing of it is seen: it is all under the loop.
  the tie       a plate on the wall, with two screws in upright slots, and a tongue: two prongs in the cover's channels, either side of the handle, whole between them only as far as the handle lets
                it. They lie well over the cover, for its back rises when a column tips: only the pin is to hold it. In each
                prong a row of holes, TIE_STEP apart, for as many places before the wall. It prints on the plate's back, the prongs standing up.
  the pin       one, with two legs that go down through both prongs into the cover, and a ring over its middle to pull it out by. It prints lying flat.

Every clearance is an assumption: nothing here has been printed yet.
"""
import functools
import math

import numpy as np
from manifold3d import Mesh, triangulate

import front as F
import joints as J
import rail as R
from module import BACK, BAR, BAYS, DEEPER, DEPTH, DRAWER_STEP, GAP, LEAD, LEVELS, MOUTH, OUT, T, XC, along_x, along_y, on_side, places
from geometry import JoinType, Manifold, add, block, circle, ext, hull, poly, rect, union     # after module, which says where it is

X0, X1, Z0, Z1 = J.X0, J.X1, J.Z0, J.Z1
LEFT, RIGHT = X0 + T, X1 - T             # a bay's sides
ROOF = -GAP + BAYS["small"].h            # the lower small bay's: the divider's underside

# ---------------------------------------------------------------- the frame
ROUND, SOFT = 3.5, 1.2       # its long edges' radius, and that of the edges in front and behind: the base's and the covers' too, so that all outlines meet. No more: a cover is twice
                    # ROUND high, and past SOFT the frame's edge has to be flat for the fronts' cords
BED_IN, FOOT = 0.3, 0.4      # an edge of what has to slide, on the bed, where the first layers spread: so much further in, so far up
LINES = (-24.0, -12.0, 0.0, 12.0, 24.0) if LEVELS > 1 else (-12.0, 0.0, 12.0)     # five fine lines down its smooth sides, from the middle of its height; on a low one three
LINE_Y, LINE = (34.0, 162.5 + DEEPER), (1.2, 0.4)     # they begin behind the clip beside, all at one place; wide, deep

# ---------------------------------------------------------------- the divider
PLATE = 2.0         # behind its bar: ten layers
AT_SIDES = 0.25     # its room to either side: a printer 0.1 mm fat takes 0.2 of it
AT_TOP = 0.25       # and its room up under the guides and the ribs. Only the frame's outlines change it: a fat one takes 0.2
BAR_IN = 0.15       # its face, so far behind the frame's edge: a fat printer's bar stands 0.34 further out, and the back of its fronts comes to 0.2 before that edge as the bolts draw them in
LAND_IN, LAND = 0.1, 1.2     # but for two lands under the fronts' cords, half as wide. From a thin printer they lie 0.34 deeper, from a fat one so much higher: here both leave the cords
                    # squeezed about the same
END_GROOVE = (3.1, 2.7, 2.25)            # an upright groove in each of its ends for a piece of cord: its middle; wide, a little less than the cord, so that it stays in when the divider is out;
                    # deep, which leaves the cord 2.5 to the wall. As far forward as a wall of 0.8 lets it: a pull front's strip has 1.5 of the cord under it, and what a knob front, whose cord
                    # lies before the bar, leaves open behind the seat is the smallest
BAR_BACK = MOUTH - 0.3       # the bar's ends: before the ribs of the upper ledges also where a thin printer lets it sink deeper, so nothing but the seat stops it
PLATE_END = 172.2 + DEEPER   # its plate, 0.8 before the frame's back
STIFF_Y, STIFF_X = 26.0, 6.0 # between the drawers' sides it goes on to here, which makes it stiff; so far in from the bay's sides
SHOULDER_H, SHOULDER = 6.8, (17.4, -1.6)   # beside the bar: so high, back to here, in to here
GUIDE_X = -3.0      # the guides reach so far in: no further than the channels' lips
GUIDE_Y, GUIDE_H = 64.0, 2.0 # the upper ones: from here to the back
LEAF = (17.0, 27.0) # a catch's leaf: from here, long
LEAF_T, LEAF_H = 2.6, 6.8    # thick, high
CATCH_LEAN = math.tan(math.radians(11))
POCKET_Y, POCKET = 46.0, 1.7 # the pocket's front end at the wall; as deep as the runner stops' grooves
BARB = (1.35, 0.8)  # out past the wall; its flat end, long. Behind it slopes 45 degrees, so it gives way as it goes in
BARB_GAP = 0.4      # before its face, with the bar on its seat: a fat printer takes 0.37 of it, for its bar stands 0.24 further out
TAB_X, TAB_Y, TAB_T = 16.0, (46.0, 60.0), 2.4        # a tab's outer face, where the finger is; along; thick. 16.4 mm beside the runner
TAB_H = BAR - 0.2   # its top, over the divider's underside: the upper drawer hangs over it
PRESS = 2.3         # what a finger moves it, held
SWING = 0.4         # and more room than that beside it

# ---------------------------------------------------------------- the base and its feet
BASE_T = 12.0
TOE_OUT = 46.0      # a foot stands out so far
FOOT_X = 17.0       # its middle, from the base's side
CHANNEL = [(9.8, 0.0), (11.2, 1.4), (11.2, 3.4), (6.0, 8.6)]        # half its channel, up from the bed: undercut, then closing at 45 degrees to a ceiling of 12 mm.
                    # Over it 1.8 mm stay under a clip's pocket
LIP_H = 1.4
FOOT_CLR = (0.25, 0.35)      # the foot in it: off the flanks, under the ceiling, which sags a little. A fat printer leaves 0.11 at the flanks
DOVE_L = 96.0       # its thick part: half of it is still in the base when it is out
RUBBER_Y, RUBBER_R, RUBBER_D = 7.0, 5.3, 0.8          # the recess for a stick-on rubber foot, 10 mm across: its middle from the foot's front, its radius, deep
TIP_Y = RUBBER_Y - TOE_OUT - 5.0         # that rubber's front edge: a column tips over it
FEET = [(X0 + 12.0, 164.0 + DEEPER), (X1 - 12.0, 164.0 + DEEPER), (X0 + 36.0, 9.0), (X1 - 36.0, 9.0)]          # the base's own
HOLLOW = (13.5, 14.0, 8.6, 4.5)          # for a fingertip under its front end: from here, long, half as wide, deep. Its front end is upright, to pull on
FOOT_ROUND = 4.8, 7.0        # its long edges: at its sides, whose upright part is no higher than that needs, and over their slopes
ARM_X, ARM_H = (2.35, 7.0), 7.0          # an arm, from its inner to its outer side; high
ARM = (DOVE_L, 54.0)         # from here, long
BUMP_Y, BUMP, BUMP_L, BUMP_H = 146.0, 2.2, 1.2, 4.2  # a bump's face, at the arm; out of it; its flat end, long; high
FLANK, HIND = (math.tan(math.radians(a)) for a in (50, 55))     # of what clicks, mm aside a mm: more than friction holds, less than would lock. HIND: the ridge at the back, on
                    # which only a bump's corner runs, which needs it steeper to hold as well
CREST = 7.3         # half of what gate and ridges leave: free of the arms
WIDE = 9.5          # half of the channel between them, there: free of the bumps
GATE_LEAN = math.tan(math.radians(10))
CLICK_GAP = 0.32    # before a bump's face, in both places
ARM_IN = 2.3        # an arm can be pressed in so far

LONGER = 0.1        # its clips' pockets and the covers', at both ends: flat_pockets()

# ---------------------------------------------------------------- the covers
COVER_T = 7.0
SPREAD = (0.2, 0.4) # the clips' pockets lie on the bed there: so much wider, so far up, against the first layers' spreading. The slots' own edges slope by more
TIE_U, TIE_Y, TIE_DEEP = (13.2, 25.2), 134.5 + DEEPER, 3.2    # the tie's two channels: from the cover's middle; from here to the back; deep
PIN_AT = (19.2, 166.0 + DEEPER)       # the pin's holes in their floors: from the middle; along
PIN_HOLE = (7.3, 3.6)        # wide, along: a column may stand 0.8 beside its tie, and there the legs still find them

# ---------------------------------------------------------------- the handle
HANDLE_FRAMES, HANDLE_Y = 2, 91.0        # so many at most hang on it; its middle: from 83 to 92 is the middle of a full stack's weight, by its calibers (checks_wall.py, level)
HANDLE = (128.0, 51.0, 26.0) # long, high, wide: the picture's 122 x 46 x 24 round a hole of 88 x 24, grown with the hole, so that its bars stay nearly as stout; and 2 wider for its hooks
HANDLE_R, HANDLE_SOFT = 15.0, 4.0        # its corners, and all its edges
OPENING = (95.5, 32.5)       # long, high: a fat printer takes 0.2 of each
OPENING_R, UNDER_IT = 12.0, 10.0         # its corners; the bar under it
SEAT_T = 9.0        # its cover is so thick where it stands, for there a lift bends it most (checks_wall.py, handle_lifted); at its edges it is as every cover
SEAT = (14.1, 44.0, 138.0)   # half of that place, wide above: a wall is left of it beside the hooks' ways, and hides them; from here to here. Its sides slope: beside an upright one a lift would find a notch
LIP_T = 4.8         # the cover's lips over the hooks: they and the hooks bear about as much
HOOK_X = 12.6       # the hooks' left side, from the middle; their right one is the handle's, on the bed. Pulled aside, a handle hangs by the outer ends of its hooks: they go as far out as it hides them
HOOK_RIB = 2.2      # the cover's, between a hook's two lips: each of their two rooms is a bridge of 12 at most
HOOK_Y = (66.5, 119.5)       # the hooks' fronts, at the neck: as far before the loop's middle as behind it, so that both lift the same, and all of their room before the tie's channels
HOOK = (3.0, 7.0)   # a lip reaches so far forward; the neck, along
HOOK_CLR = (0.25, 0.35, 0.35, 0.5)       # beside a hook; before its neck; over its lip, for a cover's bridge sags a little; before its lip and, set down, behind it
CROWN = 0.3         # a hook's lip is so much lower at its ends than in its middle: a cover that is lifted bulges, and would hang by the hooks' ends alone
HOOK_CORNER = 2.25  # cut off a hook's corners and those of its way: a cover would be torn from a sharp one
HOOK_LOW = 0.4      # its underside, over the frame's roof
HOOK_FILLET = 0.8   # between neck and lip, and neck and foot, where a lift bends it most
HANDLE_IN = HOOK[0] - HOOK_CLR[1] + HOOK_CLR[3]          # set down so far back
LOCK_LEAN = math.tan(math.radians(15))   # of the front hook's back, mm a mm
LOCK_WAY = LOCK_LEAN - 0.023 # and of the cover behind the lock, along which it goes up: a little steeper. So the lock is a wedge, wider above, and a handle that is pushed back or pulled up drives it in. To let it
                    # in, hold the handle forward, for it takes 0.2 of the handle's play; from a fat printer that is all of it
LOCK_CLR = (0.3, 0.2)        # the lock's block: behind the hook, before the cover
LOCK_T = 2.2        # its arms, high
LOCK_X = 5.95       # half of its arms' room
LOCK_ARM = (80.7, 15.0, 4.1, 5.6)        # from here, long; from the middle to an arm's inner and its outer side
LOCK_BUMP = (0.8, 3.0)       # out of an arm at its end, by 45 degrees up and down; long
LOCK_IN = 1.0       # an arm can be pressed in so far
LOCK_END = 99.7     # its room's end: a nail's place behind the arms

# ---------------------------------------------------------------- the wall tie
TIE_GAP = (5.0, 30.0)        # what it bridges, from the frame to the wall: for a skirting board
TIE_STEP = 5.0
TIE_PLATE = (50.0, 37.0, 6.0)            # wide, high from the cover's underside up; its corners
TIE_T = (4.6, 6.4)  # thick: behind the cover, where the least gap leaves no more, and over it, where it bends round its screws
PRONG = (10.4, 5.0, 1.8)     # wide, thick, over its channel's floor: a column that tips turns about its front feet, and its cover's back rises, a lower one's more. The pin holds it before that is used up
PRONG_END = 43.0    # so far from the wall
TONGUE = 22.0       # and so far it is whole between the prongs: at the least gap that ends behind the handle
TONGUE_UP = PRONG[2]         # there, over the cover
PRONG_HOLE = (6.1, 3.5)      # wide, along
SCREW_AT = (13.0, 14.2)      # the slots' middles: from the tie's middle; over the cover
SCREW_SLOT, SCREW_UP = (4.6, 8.8), 6.6   # wide, behind and in front, where a countersunk head lies; what they give up and down
PIN_LEG = (5.5, 3.1)         # wide, along
PIN_BAR = (44.0, 4.5, 4.6)   # over the tongue: wide, high, along
PIN_RING, PIN_RING_UP = (9.2, 5.0), 20.6 # outer and inner radius; its middle, over the bar's underside
PIN_END = (1.2, 1.2)         # its legs' ends: over the frame's roof; and so long they get narrower
PIN_OVER = 0.2      # the bar over the tongue


# ---------------------------------------------------------------- shapes
def both(half):
    """An outline's points from those of its right half."""
    return half + [(-x, y) for x, y in reversed(half)]


def bedded(m, z):
    """What slides, drawn in for the first layers it prints with, which begin at z."""
    x0, y0, _, x1, y1, _ = m.bounding_box()
    return m - (block(x0 - 1, y0 - 1, x1 + 1, y1 + 1, z - 1, z + FOOT) - ext(m.slice(z + FOOT / 2).offset(-BED_IN, JoinType.Miter), z - 1, z + FOOT))


def bent(line, x, root, long, push, by):
    """An outline of what hangs on a leaf as the leaf is bent: its middle at x, from root back so long, pushed at push until it is moved to the right by `by` there. What is
    beyond the leaf stays stiff."""
    points = []
    for (a, b), (c, d) in zip(line, line[1:] + line[:1]):          # short pieces, so that they bend
        n = max(1, math.ceil(abs(d - b) / 1.5))
        points += [(a + (c - a) * k / n, b + (d - b) * k / n) for k in range(n)]
    p, q = np.array(points).T
    lever, s = push - root, np.clip(q - root, 0, long)
    turn = by * curves(long, lever) * (lever * s - s * s / 2)
    far = by * curves(long, lever) * (lever * s * s / 2 - s ** 3 / 6)
    return poly(np.c_[p + far + turn * np.clip(q - root - long, 0, None), q - turn * (p - x)])


def curves(long, lever):
    """How sharply a leaf is bent at its root, 1/mm, for a millimetre that it is moved at its push and a millimetre of that push's lever."""
    return 1 / (lever * long ** 2 / 2 - long ** 3 / 6 + (lever * long - long ** 2 / 2) * (lever - long))


def flat_pockets(z):
    """The clips' pockets in the top or the underside at z of what prints flat. That printer's outline error runs along y too, where a frame has none: they are longer by it at both ends, or
    a fat clip would stand out in front. The frame's own pocket, over it or under it, says where the clip lies."""
    room = J.clip_room("over").trim_by_plane((0, 0, 1), Z1 - 2)
    return add([room.translate((0, y, z - Z1)) for y in (-LONGER, 0, LONGER)])


def lead_ins(bay):
    """The way into each mouth, 45 degrees: LEAD wider all round at the frame's edge."""
    b, out = BAYS[bay], []
    for _, _, z in places(bay):
        def room(by, y):
            return block(LEFT - by, y - 0.01, LEFT + b.w + by, y, z - GAP - by, z - GAP + b.h + by)
        out.append(hull([room(LEAD + 1, -1), room(0, LEAD)]))
    return add(out)


def softened(outline, z, r, bed=0.0):
    """What lies flat along y from z[0] to z[1], its edges round by r, and where it lies on the bed, at the far end, 45 degrees by `bed`."""
    y0, y1 = z
    return F.loft(*[(y0 + y, outline.offset(-by, JoinType.Round)) for y, by in F.arc(r)], (y1 - bed, outline), (y1, outline.offset(-bed, JoinType.Round)))


def slab(z0, z1):
    """What lies flat, as wide and as deep as a frame, with the same edges; where it lies on the bed they come down at 45 degrees."""
    half = [(X1 - XC - x, z0 + z) for z, x in F.arc(ROUND, on_bed=True)] + [(X1 - XC - x, z1 - z) for z, x in F.arc(ROUND)[::-1]]
    outline = poly(both(half)).translate((XC, 0))
    ends = [(y, outline.offset(-by, JoinType.Round)) for y, by in F.arc(SOFT)]
    ends.append((0.0, ends[0][1].translate((0, -SOFT * (math.sqrt(2) - 1)))))                # so much lower the tangent at 45 degrees ends
    return F.loft(*ends, *[(DEPTH - y, cs) for y, cs in ends])


# ---------------------------------------------------------------- the frame
def lines():
    """The fine grooves in both sides. Their front ends slope, for they are ceilings as a frame prints."""
    (wide, deep), (y0, y1) = LINE, LINE_Y
    one = hull([block(X0 - 1, y0, X0, y1, -wide / 2, wide / 2), block(X0 - 1, y0 + deep, X0 + deep, y1, -wide / 2, wide / 2)])
    left = add([one.translate((0, 0, (Z0 + Z1) / 2 + z)) for z in LINES])
    return add([on_side(left, s) for s in ("left", "right")])


def guides():
    """What the divider lies on, over the lower channels' lips, and what it lies under: the upper guides, and a little more under the ribs of the upper ledges."""
    top = ROOF + PLATE + AT_TOP
    left = [block(LEFT - 0.2, MOUTH, GUIDE_X, DEPTH - BACK + 0.2, R.CHANNEL_MID + R.CHANNEL_H - 0.1, ROOF),
            hull([block(LEFT - 0.2, GUIDE_Y, GUIDE_X, DEPTH - BACK + 0.2, top, top + GUIDE_H), block(LEFT - 0.2, GUIDE_Y - 1.5, GUIDE_X, GUIDE_Y, top + 1.5, top + GUIDE_H)])]
    foot, low = [(LEFT - 0.2, MOUTH), (R.LEDGE_X - R.HOLD, MOUTH), (R.LEDGE_X, MOUTH + R.HOLD), (R.LEDGE_X, R.LEDGE_Y + 0.2), (LEFT - 0.2, R.LEDGE_Y + 0.4 + R.LEDGE_X - LEFT)], ROOF + SHOULDER_H + AT_TOP
    left.append(ext(poly(foot), low, DRAWER_STEP - GAP - 1.9))
    return add([on_side(add(left), s) for s in ("left", "right")])


def catch_pockets():
    """Behind the divider's barbs. Their front ends lean, as the barbs' faces do."""
    floor, back = LEFT - POCKET, POCKET_Y + BARB_GAP + BARB[1] + BARB[0] + 1.5
    plan = poly([(LEFT + 0.1, POCKET_Y + 0.1 * CATCH_LEAN), (floor, POCKET_Y - POCKET * CATCH_LEAN), (floor, back), (LEFT + 0.1, back)])
    left = ext(plan, ROOF - 0.15, ROOF + LEAF_H + 0.4)
    return add([on_side(left, s) for s in ("left", "right")])


@functools.cache
def frame(whole: bool = True) -> Manifold:
    """The lowest one. Not whole: without the lines and the grooves, which kit.py has by themselves."""
    outline = F.rounded(X0, Z0, X1, Z1, ROUND)
    body = F.loft(*[(y, outline.offset(-by, JoinType.Round)) for y, by in F.arc(SOFT)], *[(DEPTH - y, outline.offset(-by, JoinType.Round)) for y, by in F.arc(SOFT, on_bed=True)])
    body -= block(LEFT, -1, RIGHT, DEPTH - BACK, Z0 + T, Z1 - T) + lead_ins("tall") + (lines() + add([R.grooves(k) for k in range(LEVELS)]) if whole else Manifold()) + (catch_pockets() if LEVELS > 1 else Manifold())
    return body + add([R.channels(k) for k in range(LEVELS)] + ([guides()] if LEVELS > 1 else []) + [J.tabs()]) - add([J.slots(), J.clip_room("over"), J.clip_room("beside")])


# ---------------------------------------------------------------- the divider
def catch(press):
    """The left one, its tab moved in by that share of PRESS."""
    out, inner = LEFT + AT_SIDES, LEFT + AT_SIDES + LEAF_T
    root, long = LEAF
    face, tip = POCKET_Y + BARB_GAP + AT_SIDES * CATCH_LEAN, LEFT - BARB[0]
    back = face - (out - tip) * CATCH_LEAN + BARB[1]
    leaf = [(out, root - 1), (out, face), (tip, face - (out - tip) * CATCH_LEAN), (tip, back), (out, back + out - tip), (out, TAB_Y[1]), (inner, TAB_Y[1]), (inner, root - 1)]
    arm = [(inner - 0.5, TAB_Y[0] + 1), (TAB_X + 0.5, TAB_Y[0] + 1), (TAB_X + 0.5, TAB_Y[1]), (inner - 0.5, TAB_Y[1])]
    tab = [(TAB_X, TAB_Y[0]), (TAB_X + TAB_T, TAB_Y[0]), (TAB_X + TAB_T, TAB_Y[1]), (TAB_X, TAB_Y[1])]

    def moved(line):
        return bent(line, (out + inner) / 2, root, long, sum(TAB_Y) / 2, press * PRESS)
    return ext(moved(leaf), 0, LEAF_H) + ext(moved(arm), 0, PLATE) + ext(moved(tab), 0, TAB_H)


def end_groove(out=1.0):
    """The left one, from so far outside the bar's end inward."""
    y, wide, deep = END_GROOVE
    x = LEFT + AT_SIDES
    return rect(x - out, y - wide / 2, x + deep, y + wide / 2)


def end_cords(squeezed: bool = True) -> Manifold:
    """What is bought for a divider: two pieces of the fronts' round cord, each as long as its bar is high, BAR. One stands in either end; squeezed as it is on the frame's wall with the divider in place,
    or by itself."""
    y, _, deep = END_GROOVE
    cs = end_groove(AT_SIDES) if squeezed else circle(F.CORD / 2, LEFT + AT_SIDES + deep - F.CORD / 2, y)
    return add([on_side(ext(cs, ROOF, ROOF + BAR), s) for s in ("left", "right")])


@functools.cache
def divider(press: float = False) -> Manifold:
    """In its place. press: its two catches held, or a share of that."""
    a, b, far = LEFT, LEFT + AT_SIDES, 2 * XC
    bar = poly([(a - LEAD, 0), (b, LEAD + AT_SIDES), (b, BAR_BACK), (far - b, BAR_BACK), (far - b, LEAD + AT_SIDES), (far - a + LEAD, 0)])
    line = F.round_the_mouth("small", F.CORD_AT + LAND, F.CORD_R + LAND) - F.round_the_mouth("small", F.CORD_AT - LAND, F.CORD_R - LAND)
    recess = block(a - 1, -1, far - a + 1, BAR_IN, ROOF, ROOF + BAR) - add([along_y(line, LAND_IN, 1).translate((0, 0, k * DRAWER_STEP)) for k in (0, 1)])
    recess += add([on_side(ext(end_groove(), ROOF - 1, ROOF + BAR + 1), s) for s in ("left", "right")])              # over the inset first layers too: the cord fills those
    bar = ext(bar + rect(a + STIFF_X, BAR_BACK - 1, far - a - STIFF_X, STIFF_Y), 0, BAR)
    # the plate, and in it on either side the room for a catch to swing
    e = 0.6
    plate = hull([block(b, BAR_BACK - 1, far - b, PLATE_END - e, 0, PLATE), block(b + e, BAR_BACK - 1, far - b - e, PLATE_END, 0, PLATE - e)])
    inner, (y0, y1), reach = b + LEAF_T, TAB_Y, PRESS + SWING
    room = rect(a - 1, SHOULDER[0], inner + reach - 0.3, y0 - 1) + rect(a - 1, y0 - 1.5, TAB_X + TAB_T + reach, y1 + 1.5)
    shoulder = block(b, BAR_BACK - 1, SHOULDER[1], SHOULDER[0], 0, SHOULDER_H)
    held = catch(press)
    plate = plate - add([on_side(ext(room, -1, PLATE + 1), s) for s in ("left", "right")]) + add([on_side(shoulder + held, s) for s in ("left", "right")])
    return bedded(bar + plate, 0).translate((0, 0, ROOF)) - lead_ins("small") - recess


# ---------------------------------------------------------------- the base and its feet
def trough():
    """What a foot's arms run in, behind its channel, about the foot's middle: narrow where gate and ridges stand, and between them wide, up to over the bumps. Its ceiling closes at 45 degrees."""
    end, out = ARM[0] + ARM[1] + 1.0, BUMP_Y - TOE_OUT
    side = WIDE - CREST
    slope = side / FLANK
    narrow = along_y(poly(both([(CREST, -1), (CREST, ARM_H + 0.4), (6.0, ARM_H + 0.4 + CREST - 6.0)])), DOVE_L, end)
    under = along_y(poly(both([(WIDE, -1), (WIDE, BUMP_H + 0.3), (CREST, BUMP_H + 0.3 + side)])), DOVE_L, end)
    tip = ARM_X[1] + BUMP
    # the bumps' faces: out, at the gate; in, at a ridge's back
    gate = out - CLICK_GAP - (WIDE - ARM_X[1]) * GATE_LEAN                                 # its back face, at the wide part's side
    behind = out + BUMP_L + BUMP / FLANK - BUMP * GATE_LEAN + CLICK_GAP                    # there an arm's bump ends, out
    first = behind - (CREST - ARM_X[1]) / FLANK                                            # the ridge's front flank, at CREST
    last = BUMP_Y - BUMP * GATE_LEAN - CLICK_GAP - (tip - CREST) / HIND                    # the other ridge's back flank there
    rooms = [[(WIDE, DOVE_L - 1), (WIDE, DOVE_L + CLICK_GAP), (CREST, DOVE_L + CLICK_GAP + slope), (CREST - 1, DOVE_L + CLICK_GAP + slope), (CREST - 1, DOVE_L - 1)],
             [(CREST - 1, gate + (WIDE - CREST + 1) * GATE_LEAN), (WIDE, gate), (WIDE, first - slope), (CREST, first), (CREST - 1, first)],
             [(CREST - 1, first + 1.0), (CREST, first + 1.0), (WIDE, first + 1.0 + slope), (WIDE, last - 1.0 - slope), (CREST, last - 1.0), (CREST - 1, last - 1.0)],
             [(CREST - 1, last), (CREST, last), (WIDE, last + side / HIND), (WIDE, end), (CREST - 1, end)]]
    plans = [poly(line) for line in rooms]
    return narrow + add([ext(cs + cs.mirror((1, 0)), -1, BUMP_H + 0.3 + side) ^ under for cs in plans])


def foot_rooms():
    """What the two feet slide in, from a base's underside at z = 0."""
    channel = along_y(poly(both(CHANNEL)), -1, DOVE_L + CLICK_GAP) + trough()
    channel += ext(channel.slice(0.01).offset(BED_IN, JoinType.Miter), -1, FOOT)             # its edges on the bed
    return [channel.translate((x, 0, 0)) for x in (X0 + FOOT_X, X1 - FOOT_X)]


@functools.cache
def base(whole: bool = True) -> Manifold:
    """What a column stands on: a roof's tabs and pockets on top, under it the feet's channels and recesses for four rubber feet. It prints flat. Not whole: without the channels."""
    cuts = (foot_rooms() if whole else []) + [ext(circle(RUBBER_R, x, y), -1, RUBBER_D) for x, y in FEET]
    down = (0, 0, -OUT[2])
    return (slab(0, BASE_T) - add(cuts)).translate((0, 0, Z0 - BASE_T)) - flat_pockets(Z0) + J.tabs().translate(down)


@functools.cache
def flat_foot(pressed):
    """A foot about its middle, in, its front end at y = 0 and lying on z = 0; its arms pressed in so far at their bumps."""
    flank, over = FOOT_CLR
    high, (side, slope), wide = CHANNEL[-1][1] - over, FOOT_ROUND, 40.0
    channel = poly(both([(CHANNEL[0][0] - 1, -1.0)] + CHANNEL[1:])).offset(-flank, JoinType.Miter) ^ rect(-wide, 0, wide, high)
    (x, z), top = CHANNEL[2], CHANNEL[3]                         # its two edges on either side, each rounded by itself: what lies under them goes on far enough
    upper = poly(both([(top[0] + wide, top[1] - wide), top])).offset(-flank, JoinType.Miter) ^ rect(-wide - 9, -wide, wide + 9, high)
    lower = poly(both([(x, -wide), (x, z), top])).offset(-flank, JoinType.Miter)
    for cs, r in ((lower, side), (upper, slope)):
        channel ^= cs.offset(-r, JoinType.Round).offset(r, JoinType.Round, quality=96)
    ends = [(y, channel.offset(-by, JoinType.Round)) for y, by in F.arc(SOFT)]
    thick = add([F.loft(*[(at, cs.translate((0, down))) for (at, cs), (_, by) in zip(ends, F.arc(SOFT)) for down in (0.0, -by)]), along_y(channel, SOFT, DOVE_L)])
    y, long, half, deep = HOLLOW
    hollow = along_y(poly(both([(half + 1, -1), (half - deep, deep)])), y, y + long)
    m = thick - ext(circle(RUBBER_R, 0, RUBBER_Y), -1, RUBBER_D) - hollow
    (inner, outer), (root, more), tip = ARM_X, ARM, ARM_X[1] + BUMP
    face = BUMP_Y - BUMP * GATE_LEAN
    line = [(inner, root - 1), (outer, root - 1), (outer, BUMP_Y), (tip, face), (tip, face + BUMP_L), (outer, face + BUMP_L + BUMP / FLANK), (outer, root + more), (inner, root + more)]

    def moved(points):
        return bent([(-x, y) for x, y in points], -sum(ARM_X) / 2, root, more, BUMP_Y + 1, pressed)
    arm = ext(moved(line), 0, BUMP_H) + ext(moved([p for p in line if p[0] != tip]), 0, ARM_H)
    return bedded(m + arm + arm.mirror((1, 0, 0)), 0)


def foot(side: str, out: bool = True, pressed: float = 0.0) -> Manifold:
    """In its channel, standing out in front or wholly under the base. Left and right are the same part."""
    return flat_foot(pressed).translate((X0 + FOOT_X if side == "left" else X1 - FOOT_X, -TOE_OUT if out else 0, Z0 - BASE_T))


# ---------------------------------------------------------------- the covers
def tie_rooms():
    """In a cover: the channels for the tie's two prongs, and the pin's holes in their floors."""
    (u0, u1), floor = TIE_U, Z1 + COVER_T - TIE_DEEP
    tie = [block(XC + s * (u0 + u1) / 2 - (u1 - u0) / 2, TIE_Y, XC + s * (u0 + u1) / 2 + (u1 - u0) / 2, DEPTH + 1, floor, floor + 10) for s in (-1, 1)]
    (wide, long), (u, y) = PIN_HOLE, PIN_AT
    return tie + [block(XC + s * u - wide / 2, y - long / 2, XC + s * u + wide / 2, y + long / 2, Z1 - 1, floor + 1) for s in (-1, 1)]


@functools.cache
def cover(kind: str, whole: bool = True) -> Manifold:
    """On the lowest frame's roof: "plain", or "handle", with the rooms for the handle's hooks and their lock. Not whole: without the tie's rooms."""
    pockets, (wider, up) = flat_pockets(Z1), SPREAD
    on_bed = pockets.slice(Z1 + 0.05)
    grown = on_bed.offset(wider, JoinType.Miter)
    for cs in on_bed.decompose():
        grown -= cs.hull() - cs                                      # what holds a clip stays as it is: it is thin enough
    under = J.slots().translate((0, 0, OUT[2])) + pockets + ext(grown, Z1 - 1, Z1 + up)
    m = slab(Z1, Z1 + COVER_T) + (seat() if kind == "handle" else Manifold())
    return m - add([under] + (tie_rooms() if whole else []) + ([hook_rooms()] if kind == "handle" else []))


# ---------------------------------------------------------------- the handle, on the lowest frame's cover
def seat():
    """What the cover is thicker under the handle: seen, it is a black line round that one's foot."""
    (half, y0, y1), up = SEAT, SEAT_T - COVER_T
    return hull([block(XC - half - up + d, y0 + d, XC + half + up - d, y1 - d, Z1 + COVER_T - 1, Z1 + COVER_T + d) for d in (0.0, up)])


def through(stations):
    """The solid through outlines with as many corners each: [(x, corners as (y, z)), ...]."""
    n, m = len(stations[0][1]), len(stations)
    corners = np.array([(x, y, z) for x, line in stations for y, z in line], np.float32)
    k = np.arange((m - 1) * n)
    after = k - k % n + (k + 1) % n
    cap = triangulate([np.array(stations[0][1], float)])
    sides = np.r_[np.c_[k, after, after + n], np.c_[k, after + n, k + n]]
    return Manifold(Mesh(corners, np.r_[cap[:, ::-1], cap + (m - 1) * n, sides].astype(np.uint32)))


def hook(k, x):
    """The front one or the rear one, 0 or 1, so far beside the middle: its outline from the side, (y, over the cover's top). At its ends its corners are cut off, but not behind the front one, where the lock's
    block comes: there its back leans, further back below."""
    (lip, neck), low, e, half = HOOK, HOOK_LOW - SEAT_T, HOOK_FILLET, HANDLE[2] / 2
    cut, toe = max(0.0, HOOK_CORNER - (half if x > 0 else HOOK_X) + abs(x)), 0.0 if k else LOCK_LEAN
    top, front, back = -LIP_T - HOOK_CLR[2] - CROWN * (x / half) ** 2, HOOK_Y[k] + cut, HOOK_Y[k] + neck - k * cut
    return [(front - e, 1.5), (front - e, 0), (front, -e), (front, top + e), (front - e, top), (front - lip + 0.4, top), (front - lip, top - 0.4), (front - lip, low),
            (back - low * toe, low), (back, 0), (back, 1.5)]


def rib():
    """Between a hook's two lips: from here to here across, in the middle of their room."""
    middle = (HANDLE[2] / 2 - HOOK_X) / 2
    return XC + middle - HOOK_RIB / 2, XC + middle + HOOK_RIB / 2


def lying(m):
    """What is drawn with y and x changed round."""
    return m.transform([[0, 1, 0, 0], [1, 0, 0, 0], [0, 0, 1, 0]])


@functools.cache
def handle() -> Manifold:
    """Home in cover("handle"). Its right side is on the bed: there its edges come down at 45 degrees, and its foot and its hooks go straight on to the bed."""
    (long, high, wide), top, right = HANDLE, Z1 + SEAT_T, XC + HANDLE[2] / 2
    outline = F.rounded(HANDLE_Y - long / 2, top, HANDLE_Y + long / 2, top + high, HANDLE_R)
    hole = F.rounded(HANDLE_Y - OPENING[0] / 2, top + UNDER_IT, HANDLE_Y + OPENING[0] / 2, top + UNDER_IT + OPENING[1], OPENING_R)
    edges = [(XC - wide / 2 + x, by) for x, by in F.arc(HANDLE_SOFT)] + [(right - x, by) for x, by in F.arc(HANDLE_SOFT, on_bed=True)[::-1]]
    loop = F.loft(*[(x, outline.offset(-by, JoinType.Round)) for x, by in edges])
    flare = [(edges[0][0] - 1, edges[0][1])] + edges + [(edges[-1][0] + 1, edges[-1][1])]
    loop -= add([F.loft((a, hole.offset(p, JoinType.Round)), (b, hole.offset(q, JoinType.Round))) for (a, p), (b, q) in zip(flare, flare[1:])])
    # its foot: between the corners the loop has no round edge below, so that it stands on its whole width and hides the hooks; toward the corners that edge comes back
    half, up = long / 2 - HANDLE_R, HANDLE_SOFT
    under, side = rect(HANDLE_Y - half, top, HANDLE_Y + half, top + up), poly([(HANDLE_Y - half + 2.5 * up, top), (HANDLE_Y + half - 2.5 * up, top), (HANDLE_Y + half, top + up), (HANDLE_Y - half, top + up)])
    small = side.offset(-BED_IN, JoinType.Miter)
    foot = F.loft((XC - wide / 2, small), (XC - wide / 2 + BED_IN, side), (XC - wide / 2 + up, under), (right - up, under), (right - FOOT, side), (right, small))
    (a, b), hooks = (x + s * HOOK_CLR[0] for x, s in zip(rib(), (-1, 1))), []
    for k, front in enumerate(HOOK_Y):
        reach, end = HOOK[0] + 1, right - FOOT
        one = through([(x, hook(k, x - XC)) for x in (XC - HOOK_X, *np.linspace(XC - HOOK_X + HOOK_CORNER, right - HOOK_CORNER, 16), end)])
        one += along_x(poly(hook(k, end - XC)).offset(-BED_IN, JoinType.Miter), end - 0.01, right)
        # room for the rib; beyond it a lip can't begin in the air: it grows out of the neck at 45 degrees
        hooks.append(one.translate((0, 0, top)) - ext(poly([(b, front), (a, front), (a - reach, front - reach), (b, front - reach)]), Z1, top))
    return lying(loop + foot) + add(hooks)


def hook_rooms():
    """In the cover: the ways down for the hooks, their lips' rooms before those, a rib in the middle of each, and the lock's room behind the front one."""
    (lip, neck), (beside, front_, _, before), top, e = HOOK, HOOK_CLR, Z1 + SEAT_T, HOOK_FILLET
    left, right = XC - HOOK_X - beside, XC + HANDLE[2] / 2 + beside
    out = []
    for k, (front, back) in enumerate(zip(HOOK_Y, (lock_block()[1] + LOCK_CLR[1], HOOK_Y[1] + neck + HANDLE_IN + before))):
        def way(cut):
            edge, end, lean = front - front_ + cut, back - k * cut, 0.0 if k else LOCK_WAY
            return [(edge - e, 1), (edge - e, 0), (edge, -e), (edge, e - LIP_T), (edge - e, -LIP_T), (edge - e, -SEAT_T - 1), (end + (SEAT_T + 1) * lean, -SEAT_T - 1), (end - lean, 1)]
        out.append(through([(left, way(HOOK_CORNER)), (left + HOOK_CORNER, way(0.0)), (right - HOOK_CORNER, way(0.0)), (right, way(HOOK_CORNER))]).translate((0, 0, top)))
        out += [block(a, front - lip - before, b, front + HOOK_CORNER, Z1 - 1, top - LIP_T) for a, b in ((left, rib()[0]), (rib()[1], right))]
        for end, inward in ((left, 1), (right, -1)):                 # where a way's corner is filled, the lip would print over air: there it slopes up from the side
            slope = poly([(end, top - LIP_T - 1), (end, top - LIP_T), (end + inward * HOOK_CORNER, top - LIP_T + HOOK_CORNER), (end + inward * HOOK_CORNER, top - LIP_T - 1)])
            out.append(along_y(slope, front - front_ - e, front + HOOK_CORNER))
    back = lock_block()[1]
    out.append(block(XC - LOCK_X, back, XC + LOCK_X, LOCK_END, Z1 - 1, Z1 + LOCK_T + HOOK_LOW + 0.4))
    out += [lock_bump(0.15).translate((XC, 0, 0)), lock_bump(0.15).mirror((1, 0, 0)).translate((XC, 0, 0))]
    cuts = add(out)
    return cuts + ext(cuts.slice(Z1 + 0.05).offset(SPREAD[0], JoinType.Miter), Z1 - 1, Z1 + SPREAD[1])


def lock_block():
    """The lock's block along y at the cover's top: from here to here."""
    front = HOOK_Y[0] + HOOK[1]
    return front + LOCK_CLR[0], front + HANDLE_IN + (SEAT_T - HOOK_LOW) * LOCK_LEAN + HOOK_CLR[3] - LOCK_CLR[1]


def lock_bump(grow=0.0):
    """The right arm's bump, about the lock's middle; or its room, wider all round."""
    root, long, _, outer = LOCK_ARM
    (out, end), more, middle = LOCK_BUMP, grow * math.sqrt(2), Z1 + HOOK_LOW + LOCK_T / 2
    cs = poly([(outer - 1, middle - out - more - 1), (outer + out + more, middle), (outer - 1, middle + out + more + 1)])
    return along_y(cs, root + long - end - 2 * grow, root + long + 2 * grow) ^ block((LOCK_X if grow else outer) - 0.1, 0, 20, DEPTH, Z1, Z1 + SEAT_T)


@functools.cache
def handle_lock(pressed: float = 0.0) -> Manifold:
    """Home behind the handle's front hook; its arms pressed in so far at their bumps. It prints as it stands."""
    (a, b), (root, long, inner, outer), low = lock_block(), LOCK_ARM, HOOK_LOW - SEAT_T
    side = [(a - low * LOCK_LEAN, low), (b - low * LOCK_WAY, low), (b + 0.3 * LOCK_WAY, -0.3), (a + 0.3 * LOCK_LEAN, -0.3)]
    m = along_x(poly(side), XC - HOOK_X, XC + HANDLE[2] / 2).translate((0, 0, Z1 + SEAT_T))
    arm = block(inner, b, outer, root + long, Z1 + HOOK_LOW, Z1 + HOOK_LOW + LOCK_T) + lock_bump()
    if pressed:
        lever = long - LOCK_BUMP[1] / 2

        def bend(points):
            s = np.clip(points[:, 1] - root, 0, None)
            return points - np.c_[pressed * np.where(s < lever, (3 * lever * s * s - s ** 3) / (2 * lever ** 3), 1 + 1.5 * (s - lever) / lever), 0 * s, 0 * s]
        arm = arm.refine_to_length(1.0).warp_batch(bend)
    return bedded(m + add([arm, arm.mirror((1, 0, 0))]).translate((XC, 0, 0)), Z1 + HOOK_LOW)


# ---------------------------------------------------------------- the wall tie, behind the lowest frame with a cover on it
@functools.cache
def tie(gap: float = TIE_GAP[0]) -> Manifold:
    """With the frame so far from the wall."""
    wall, (wide, high, r), (thin, thick), (broad, deep, over) = DEPTH + gap, TIE_PLATE, TIE_T, PRONG
    top, low = Z1 + COVER_T, Z1 + COVER_T - TIE_DEEP + over
    lip = low + deep                                                 # the tongue's upper side
    plate = softened(F.rounded(XC - wide / 2, Z1, XC + wide / 2, Z1 + high, r), (wall - thick, wall), 1.0, 0.4)
    plate -= block(0, wall - thick - 1, 2 * XC, wall - thin, Z1 - 1, lip)
    u, e = PIN_AT[0], 1.2
    prong = hull([block(-broad / 2 + e, wall - PRONG_END, broad / 2 - e, wall - thin, low + e, lip - e / 2), block(-broad / 2, wall - PRONG_END + e, broad / 2, wall - thin + 0.1, low, lip)])
    holes = [block(-PRONG_HOLE[0] / 2, wall - y - PRONG_HOLE[1] / 2, PRONG_HOLE[0] / 2, wall - y + PRONG_HOLE[1] / 2, 0, 200) for y in np.arange(TIE_GAP[0], TIE_GAP[1] + 0.01, TIE_STEP) + DEPTH - PIN_AT[1]]
    prong -= add(holes)
    m = plate + add([prong.translate((XC + s * u, 0, 0)) for s in (-1, 1)]) + block(XC - u, wall - TONGUE, XC + u, wall - thin + 0.1, top + TONGUE_UP, lip) - add([h.translate((XC + s * u, 0, 0)) for h in holes for s in (-1, 1)])
    (narrow, head), sink = SCREW_SLOT, (SCREW_SLOT[1] - SCREW_SLOT[0]) / 2

    def slot(w):
        return union([rect(-w / 2, -SCREW_UP, w / 2, SCREW_UP), *(circle(w / 2, 0, z) for z in (-SCREW_UP, SCREW_UP))])
    cut = along_y(slot(narrow), wall - thick - 1, wall + 1) + F.loft((-sink, slot(narrow)), (0.01, slot(head + 0.02))).mirror((0, 1, 0)).translate((0, wall - thick, 0))
    return m - add([cut.translate((XC + s * SCREW_AT[0], 0, top + SCREW_AT[1])) for s in (-1, 1)])


@functools.cache
def pin() -> Manifold:
    """Down in its holes. Its back is on the bed."""
    (leg, along), (wide, high, deep), (outer, inner), (u, y) = PIN_LEG, PIN_BAR, PIN_RING, PIN_AT
    back, low = y + along / 2, Z1 + COVER_T - TIE_DEEP + sum(PRONG[1:]) + PIN_OVER
    front, e, middle = back - deep, 1.0, low + PIN_RING_UP
    bar = softened(F.rounded(XC - wide / 2, low, XC + wide / 2, low + high, 2.0), (front, back), e, 0.4)
    ring = softened(circle(outer, XC, middle), (front, back), e, 0.4)
    stem = softened(rect(XC - 3.5, low + 1, XC + 3.5, middle - inner - 1), (front, back), e, 0.4)
    hole = [(front - 1, inner + e), *[(front + d, inner + by) for d, by in F.arc(e)], (back - 0.4, inner), (back, inner + 0.4), (back + 1, inner + 0.4)]
    ring -= add([F.loft((a, circle(p, XC, middle)), (b, circle(q, XC, middle))) for (a, p), (b, q) in zip(hole, hole[1:])])
    end, t = Z1 + PIN_END[0], PIN_END[1]
    one = hull([block(-leg / 2, back - along, leg / 2, back, end + t, low + 1), block(-leg / 2 + 1, back - along + 0.8, leg / 2 - 1, back, end, low)])
    return bar + ring + stem - along_y(circle(inner, XC, middle), front, back) + add([one.translate((XC + s * u, 0, 0)) for s in (-1, 1)])
