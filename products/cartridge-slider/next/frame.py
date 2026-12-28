"""The frame, its divider, the base with its feet, and the covers. Coordinates: module.py. What runs in a frame: rail.py; what shuts it: front.py; what joins it to others: joints.py.

  the frame     a box closed at the back, one bay. Every one has both levels' channels, so a divider can come later. It prints standing on its back: what runs along its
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
                for how they print: the handle's own place is the middle, HANDLE.

Every clearance is an assumption: nothing here has been printed yet.
"""
import functools
import math

import numpy as np

import front as F
import joints as J
import rail as R
from module import BACK, BAR, BAYS, DEPTH, DRAWER_STEP, GAP, LEAD, MOUTH, OUT, T, XC, along_y, on_side, places
from geometry import JoinType, Manifold, add, block, circle, ext, hull, poly, rect            # after module, which says where it is

X0, X1, Z0, Z1 = J.X0, J.X1, J.Z0, J.Z1
LEFT, RIGHT = X0 + T, X1 - T             # a bay's sides
ROOF = -GAP + BAYS["small"].h            # the lower small bay's: the divider's underside

# ---------------------------------------------------------------- the frame
ROUND, SOFT = 3.5, 1.2       # its long edges' radius, and that of the edges in front and behind: the base's and the covers' too, so that all outlines meet. No more: a cover is twice
                    # ROUND high, and past SOFT the frame's edge has to be flat for the fronts' cords
BED_IN, FOOT = 0.3, 0.4      # an edge of what has to slide, on the bed, where the first layers spread: so much further in, so far up
LINES = (-24.0, -12.0, 0.0, 12.0, 24.0)  # five fine lines down its smooth sides, from the middle of its height
LINE_Y, LINE = (34.0, 162.5), (1.2, 0.4)     # they begin behind the clip beside, all at one place; wide, deep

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
PLATE_END = 172.2   # its plate, 0.8 before the frame's back
DEEPER, DEEPER_X = 26.0, 6.0 # between the drawers' sides it goes on to here, which makes it stiff; so far in from the bay's sides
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
FEET = [(X0 + 12.0, 164.0), (X1 - 12.0, 164.0), (X0 + 36.0, 9.0), (X1 - 36.0, 9.0)]          # the base's own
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
TIE_U, TIE_Y, TIE_DEEP = (12.0, 24.0), 134.5, 3.2    # the tie's two channels: from the cover's middle; from here to the back; deep
PIN_AT, PIN_R = (18.0, 166.0), 3.2       # the pins' holes in their floors: from the middle; along; radius
HANDLE = (-11.5, 30.5, 11.5, 155.5)      # from the middle: what is left whole for the handle, about its middle at 93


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
def frame() -> Manifold:
    """The lowest one."""
    outline = F.rounded(X0, Z0, X1, Z1, ROUND)
    body = F.loft(*[(y, outline.offset(-by, JoinType.Round)) for y, by in F.arc(SOFT)], *[(DEPTH - y, outline.offset(-by, JoinType.Round)) for y, by in F.arc(SOFT, on_bed=True)])
    body -= block(LEFT, -1, RIGHT, DEPTH - BACK, Z0 + T, Z1 - T) + lead_ins("tall") + lines() + add([R.grooves(k) for k in (0, 1)]) + catch_pockets()
    return body + add([R.channels(k) for k in (0, 1)] + [guides(), J.tabs()]) - add([J.slots(), J.clip_room("over"), J.clip_room("beside")])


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
    bar = ext(bar + rect(a + DEEPER_X, BAR_BACK - 1, far - a - DEEPER_X, DEEPER), 0, BAR)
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


@functools.cache
def base() -> Manifold:
    """What a column stands on: a roof's tabs and pockets on top, under it the feet's channels and recesses for four rubber feet. It prints flat."""
    channel = along_y(poly(both(CHANNEL)), -1, DOVE_L + CLICK_GAP) + trough()
    channel += ext(channel.slice(0.01).offset(BED_IN, JoinType.Miter), -1, FOOT)             # its edges on the bed
    cuts = [channel.translate((x, 0, 0)) for x in (X0 + FOOT_X, X1 - FOOT_X)] + [ext(circle(RUBBER_R, x, y), -1, RUBBER_D) for x, y in FEET]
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
@functools.cache
def cover(kind: str) -> Manifold:
    """On the lowest frame's roof: "plain", or "handle", in whose middle HANDLE is left whole for what checks and holds the handle."""
    pockets, (wider, up) = flat_pockets(Z1), SPREAD
    on_bed = pockets.slice(Z1 + 0.05)
    grown = on_bed.offset(wider, JoinType.Miter)
    for cs in on_bed.decompose():
        grown -= cs.hull() - cs                                      # what holds a clip stays as it is: it is thin enough
    under = J.slots().translate((0, 0, OUT[2])) + pockets + ext(grown, Z1 - 1, Z1 + up)
    (u0, u1), floor = TIE_U, Z1 + COVER_T - TIE_DEEP
    tie = [block(XC + s * (u0 + u1) / 2 - (u1 - u0) / 2, TIE_Y, XC + s * (u0 + u1) / 2 + (u1 - u0) / 2, DEPTH + 1, floor, floor + 10) for s in (-1, 1)]
    pins = [ext(circle(PIN_R, XC + s * PIN_AT[0], PIN_AT[1]), Z1 - 1, floor + 1) for s in (-1, 1)]
    return slab(Z1, Z1 + COVER_T) - add([under] + tie + pins)
