"""What joins the frames, all of it worked from the front: tabs and slots over each other, clips in the seams. Coordinates: module.py.

  the tabs      four on every roof and base, slots over them in every underside. A frame is set down HOOK_IN too far forward, its slots' wide ends
                over the tabs, and pushed back until each slot's front end meets its tab: so its front is where the lower one's is. Then their lips
                lie under the tabs' edges, on both sides, and carry what is lifted. They bear on flat faces, which push nothing apart.
  where         under the side walls, which carry the lift; under the middle of the floor it would only bend.
  printed       a tab and a slot are the same all along y but at their ends, so in a frame, which stands on its back, every layer holds a whole hook and
                is pulled along itself. Toward the bed they end at 45 degrees; a slot's front end is a bridge of a few millimetres. A base prints flat:
                a tab's edge hangs over only by what a printer can do without support, the rest of it slopes. In a cover the slots are bridges.
  the clip      a flat plate in the seam, half in each part. Its two arms go through the pocket's neck, bent inward; behind it their barbs spring out. What
                pulls one part forward presses each barb between the shoulder of the one and the back wall of the other. Both faces lean by the same
                LEAN, so they press straight through the barb, and it can't slip out, whatever the friction. Pulled by itself, the clip presses on
                the shoulders alone: their lean bends the arms in, and it comes. The lean also takes up what a printer is off: a barb that is too
                long stays a little further in.
  its bar       in each pocket a bar stands along its middle, between the clip's arms. In front it is a T: under its edges the clip's hold, so two parts
                can't part across the seam. That is what keeps two columns' fronts together. Further back it halves a cover's bridge.
  its levels    a shoulder looks back, so in a frame it prints over air: it goes down into the pocket in stairs, each as deep as a printer can do without
                support, and the barb with it.

In a seam: u along it, from the clip's middle; v along y, from the front; n out of it, into either part. Drawn at home; a clip comes out with a flat
screwdriver: slanting into its open half, in the seam, behind its post, and its handle pushed back toward the wall. Every clearance is an assumption:
nothing here has been printed yet.
"""
import functools
import math

import numpy as np

from module import DEEPER, FRAME_AT, OUT, WIDER, XC, along_x, along_y
from geometry import Manifold, add, ext, hull, poly, rect            # after module, which says where it is

X0, _, Z0 = FRAME_AT
X1, Z1 = X0 + OUT[0], Z0 + OUT[2]

# ---------------------------------------------------------------- the tabs and their slots
HOOK_IN = 16.0      # set down so far forward
TAB_X = 6.1         # their middle, from a frame's side: 2.4 mm of wall stay outside a slot
TAB_Y = (10.0, 139.0 + DEEPER)        # their front ends
TAB_L = 15.0        # long, with the slope at its back
HANG = 0.42         # what a frame can be lifted before it hangs. A printer FAT off changes four faces, 0.1 each: a fat one leaves 0.02, a thin
                    # one 0.82
SIDE = 0.22         # and what it can go aside: two faces. The clip's room follows it
LIP = 1.4           # a slot's lip, thick where it bears
NECK, FLANK, EDGE = 2.3, 0.6, 0.59       # half a tab: its neck; from there it slopes out so far; and then its edge is flat below, so far
LIP_FLAT = 3.0      # a lip is flat from here outward: so its slope never bears
TAB_H, TAB_BEVEL = 2.9, 0.4  # high; its top edges
SLOT_OVER = 0.3     # a slot's room over a tab. Beside a tab, at its neck, its edges and its nose, it is SIDE everywhere
NOSE = 2.0          # half of a tab's front end, which is the stop. From there it widens at 45 degrees: a slot's front end is a bridge no wider
MOUTH_CLR = (0.15, 1.5)      # a slot's wide end: more beside a tab than SIDE, and behind one that is set down
MOUTH_BEVEL = 0.6   # its edge

# ---------------------------------------------------------------- the clip and its pocket
DEEP = 1.6          # a pocket in each part: the knob front's cord needs the rest of the edge (front.py, FLAT)
HALF = 1.4          # half the clip, thick: 0.2 less, and whole layers
CLIP_AT = 28.0 + WIDER / 2   # the two over each other: so far to either side of the middle
CLIP_UP = 22.5      # the one beside: over a frame's underside. The middle of a lower small front: only that one is in its way
FRONT_IN = 0.5      # its front end, behind the frame's edge: nothing stands out
END = 29.5          # its back end
POCKET_U = 5.95     # half the pocket's neck: a cover bridges it
CLIP_U = POCKET_U - SIDE / 2 - 0.14      # half the clip's body: two frames may lie SIDE aside, and from a fat printer 0.1 mm in all are still left
BODY = 10.3         # its body's back end
POST = (3.2, 2.5)   # what a 5 mm screwdriver pushes on: a post's corner, on one side of the clip's upper half. It leans on the pocket's other corner meanwhile
PRY = [(2.1, -1), (2.1, 1.25), POST, (3.95, 2.95), (1.0, 7.1), (0.2, 7.0), (-7, 2.1), (-7, -1)]         # its room in that half: it goes in at 47 degrees to the front,
                    # and at 36 the clip is out by 2 mm, more than its click
WEB = 6.2           # the lower half is whole up to here
ARM_T = 1.1         # an arm, thick
ARM = (CLIP_U - ARM_T, CLIP_U)           # from its inner to its outer side: no wider than the body
OUT_U = 8.05        # the barbs' outer ends
LEAN = math.tan(math.radians(31))        # of a barb's front, mm a mm: more than friction takes back (it would hold from 0.6 on)
LEAN_BACK = math.tan(math.radians(18))   # and of its back: by the difference a barb is a wedge, far too blunt a one to be squeezed out
SHOULDER = 24.45    # the shoulder's front edge, in the seam
STEP = 0.6          # the shoulder's stairs: each level so much further back than the one nearer to the seam
LEVELS = (0.4, 1.0, HALF)    # the clip's levels end here: whole layers as it prints
ROOMS = (0.5, 1.09, DEEP)    # and the pocket's: no stair wider than 0.6
BARB_IN = 4.25      # a barb's inner corner, at its back: bent in, it still passes the T
SNUG = 0.09         # a barb's play, before and behind it. A fat printer takes more than that: then the barb stays half a millimetre further in
OUT_CLR = 0.2       # and beside it
BACK_CLR = 0.3      # behind its slope
PAD_IN = 3.85       # the back wall meets the barbs from here outward; further in it keeps clear, for the arms pass there bent
# the bar in the pocket
BAR = 0.4           # half of it
BAR_CLR = SIDE / 2 + 0.11    # the clip's room beside it, for the same reason
TEE = 0.55          # its edges in front, over that
TEE_Y = (6.5, 10.1) # its front end; how far back its edges are whole
TEE_T = 0.6         # its edges, thick; and as much is left for the clip's, which begin at GRIP: so two parts can move 0.42 apart, as over a tab. Nowhere else
                    # is anything so thin: the pocket is no deeper, and each half has to hold what pulls two columns apart
GRIP = TEE_T + 0.21


def both(half):
    """An outline's points from those of its right half."""
    return half + [(-x, y) for x, y in reversed(half)]


# ---------------------------------------------------------------- tabs and slots
def tab_places():
    return [(x, y) for y in TAB_Y for x in (X0 + TAB_X, X1 - TAB_X)]


def tab():
    """One on the seam z = 0, its front end at y = 0."""
    out, flat = NECK + FLANK, LIP + HANG
    outline = poly(both([(NECK, -0.2), (NECK, flat - FLANK), (out, flat), (out + EDGE, flat), (out + EDGE, TAB_H - TAB_BEVEL), (out + EDGE - TAB_BEVEL, TAB_H)]))
    wide = out + EDGE
    plan = poly(both([(NOSE, 0), (wide, wide - NOSE), (wide, TAB_L + 1)]))
    slope = along_x(poly([(-1, -1), (TAB_L + 1, -1), (TAB_L - TAB_H - 1, TAB_H + 1), (-1, TAB_H + 1)]), -wide - 1, wide + 1)
    return along_y(outline, 0, TAB_L) ^ ext(plan, -1, TAB_H + 1) ^ slope


def slot():
    """What a tab needs over it, on the seam: its lips along the tab at home, and behind them the wide end that a tab goes into. In front both are stopped by
    the same flat end; what is beside it keeps clear."""
    top, edge, wide = TAB_H + SLOT_OVER, NECK + SIDE, NECK + FLANK + EDGE + SIDE
    outline = poly(both([(edge, -1), (edge, LIP - LIP_FLAT + edge), (LIP_FLAT, LIP), (wide, LIP), (wide, top)]))
    room, (aside, behind) = wide + MOUTH_CLR[0], MOUTH_CLR
    nose, end = NOSE + SIDE, HOOK_IN + TAB_L + behind
    lips = along_y(outline, 0, HOOK_IN) ^ ext(poly(both([(nose, 0), (room, room - nose), (room, HOOK_IN)])), -2, top + 1)
    from_y = HOOK_IN - behind                                       # here it is wide; the lips end toward it at 45 degrees
    mouth = poly(both([(edge, from_y - room + edge), (room, from_y), (room, end)]))
    e = MOUTH_BEVEL
    bevel = hull([ext(rect(-room - e, from_y, room + e, end + e), -1, 0), ext(rect(-room, from_y, room, end), -1, e)])
    return lips + ext(mouth, -1, top) + bevel


def tabs() -> Manifold:
    """Four, on a roof at the frame's top: to add."""
    return add([tab().translate((x, y, Z1)) for x, y in tab_places()])


def slots() -> Manifold:
    """Their room in the underside: to cut out."""
    return add([slot().translate((x, y, Z0)) for x, y in tab_places()])


# ---------------------------------------------------------------- the clip
def bends(v):
    """How far an arm goes inward at v, of what its barb's front corner goes, and how far it is turned there, a mm: a beam held at the body and pushed there; its
    barb is stiff."""
    root, stiff, at = BODY, SHOULDER - 0.2, SHOULDER + LEAN * (OUT_U - POCKET_U)

    def beam(s):
        return (at - root) * s * s / 2 - s ** 3 / 6, (at - root) * s - s * s / 2
    s, free = np.clip(np.asarray(v, float) - root, 0, None), stiff - root
    (far, turn), (end, most) = beam(np.minimum(s, free)), beam(free)
    whole = end + most * (at - root - free)
    return (far + most * np.clip(s - free, 0, None)) / whole, turn / whole


def barb_front(u, level, clear=0.0):
    """Where a barb's front is, on a level; or the shoulder before it, clear of it."""
    return SHOULDER + level * STEP + LEAN * (np.asarray(u) - POCKET_U) - clear


def arm(level, pressed):
    """The right one with its barb, on one level, pressed inward so far."""
    (inner, outer), last = ARM, len(LEVELS) - 1
    side = barb_front(OUT_U, last) + 0.2                           # from here its outside slopes in, so the neck bends it as it comes
    tip = OUT_U - (END - side)
    line = [(outer, BODY - 0.5), (outer, barb_front(outer, level)), (OUT_U, barb_front(OUT_U, level)), (OUT_U, side), (tip, END),
            (BARB_IN, END - LEAN_BACK * (tip - BARB_IN)), (BARB_IN, SHOULDER + 0.5), (inner, SHOULDER - 1.0), (inner, BODY + 1.0), (inner - 1.0, BODY),
            (inner - 1.0, BODY - 0.5)]
    points = []
    for (u, v), (p, q) in zip(line, line[1:] + line[:1]):          # short pieces, so that they bend
        n = max(1, math.ceil(abs(q - v)))
        points += [(u + (p - u) * k / n, v + (q - v) * k / n) for k in range(n)]
    (u, v), middle = np.array(points).T, sum(ARM) / 2
    far, turn = (pressed * b for b in bends(v))
    return poly(np.c_[u - far, v + (u - middle) * turn])


def body(narrow):
    """The clip's front part, with its slot for the bar: narrow where the clip's edges hold the T."""
    half = BAR + BAR_CLR + (0 if narrow else TEE)
    plate = poly(both([(CLIP_U - 0.5, FRONT_IN), (CLIP_U, FRONT_IN + 0.5), (CLIP_U, BODY)]))
    return plate - rect(-half, WEB, half, BODY + 1)


def flat_clip(pressed: float = 0.0) -> Manifold:
    """The clip on the seam z = 0; its arms pressed inward so far, at their barbs' front corners."""
    out, low = [], 0.0
    for level, high in enumerate(LEVELS):
        cs = arm(level, pressed) + arm(level, pressed).mirror((1, 0))
        out += [ext(cs, low, high), ext(cs, -high, -low)]
        low = high
    out += [ext(body(narrow=False), -GRIP, GRIP), ext(body(narrow=True), GRIP, HALF), ext(body(narrow=True), -HALF, -GRIP)]
    return add(out) - ext(poly(PRY), 0, HALF + 1)


def flat_room() -> Manifold:
    """Its pocket, both halves of it, on the seam z = 0."""
    out, low = [], 0.0
    front, whole = TEE_Y
    tip, end = tip_u(), END + BACK_CLR
    wall = [(tip, end), (tip, END + SNUG), (PAD_IN, END + SNUG - LEAN_BACK * (tip - PAD_IN)), (PAD_IN, end), (0, end)]
    for level, high in enumerate(ROOMS):
        edge, side = float(barb_front(POCKET_U, level, SNUG)), OUT_U + OUT_CLR
        plan = poly(both([(POCKET_U, -1), (POCKET_U, edge), (side, float(barb_front(side, level, SNUG))), (side, end)] + wall))
        out += [ext(plan, low, high), ext(plan, -high, -low)]
        low = high
    edges = poly(both([(BAR + TEE, front), (BAR + TEE, whole), (BAR, whole + TEE)]))
    return add(out) - ext(rect(-BAR, front, BAR, end + 1), -DEEP - 1, DEEP + 1) - ext(edges, -TEE_T, TEE_T)


def tip_u():
    """The inner end of a barb's slope, where its back begins."""
    return OUT_U - (END - float(barb_front(OUT_U, len(LEVELS) - 1)) - 0.2)


def in_seam(m: Manifold, seam: str, nth: int = 0) -> Manifold:
    """What is drawn on the seam z = 0, in the seam over the lowest frame, on the left or on the right, or in the one to its right."""
    if seam == "over":
        return m.translate((XC + (CLIP_AT if nth else -CLIP_AT), 0, Z1))
    return m.rotate((0, 90, 0)).translate((X1, 0, Z0 + CLIP_UP))


@functools.cache
def clip_room(seam: str) -> Manifold:
    """What clips need of a frame, to cut out: "over", both places in its roof and in its underside; "beside", in both its sides."""
    if seam == "over":
        roof = add([in_seam(flat_room(), seam, k) for k in (0, 1)])
        return roof + roof.translate((0, 0, -OUT[2]))
    right = in_seam(flat_room(), seam)
    return right + right.translate((-OUT[0], 0, 0))


@functools.cache
def clip() -> Manifold:
    """As it prints: flat."""
    return flat_clip()


def clip_at(seam: str, nth: int = 0, pressed: float = 0.0) -> Manifold:
    """In its place: "over", nth 0 or 1, between the lowest frame and the one above; "beside", to the one on the right."""
    return in_seam(flat_clip(pressed) if pressed else clip(), seam, nth)
