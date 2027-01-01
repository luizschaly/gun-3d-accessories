"""The checks of the frame, its divider, the base with its feet and the covers: frame.py. Run them with checks.py.

A frame stands on its back as it prints, the rest lies flat: so a printer that is FAT off moves a frame's faces across and up, and the others' across and along y.
Where a part lies on another or comes to a stop is looked for, not taken from the drawing. What bends is bent by as little as lets it pass.
"""
import functools
import math
import multiprocessing
from concurrent.futures import ProcessPoolExecutor

import numpy as np

import checks_joints as C
import checks_rail as CR
import frame as B
import front as F
import joints as J
import module as M
import rail as R
import tests as TP
from module import DEPTH, DRAWER_STEP, LEAD, MOUTH, OUT, T, XC, ov, sweep
from geometry import JoinType, Manifold, add, block, circle, ext, rect                          # after module, which says where it is
from checks_shared import (ACROSS, ALONG, BEARING, E_PETG, E_PLA, FAT, MU, RUB, TOUCH, across, bears, last_free, need, printable, printed_off, pulled,
                           run, section, solids, thick)

X0, Z0, X1, Z1 = J.X0, J.Z0, J.X1, J.Z1
BAY = (X0 + T, Z0 + T, X1 - T, Z1 - T)                   # a tall one, across
TALL = 176.0        # mm: as high at most a frame prints
FINGER = 14.0       # mm: a fingertip, wide and thick
PINCH = 1.0         # %: what a catch may bend, which is held only when a frame is changed (as checks_rail.py's second release)
BEND = 0.6          # %: and a foot's arms, which bend each time
BAR_N, BAR_MOVES = 20.0, 0.5             # N, mm: a hand on the divider's bar, and what that may move it
DRAG = 60.0         # N: what pulls the divider out: a drawer that is stuck to it, pulled as hard as one at its stop (checks_rail.py, PULL)
FOOT_GIVES = 1.0    # mm: so far at most the rubber under a foot that is out goes up before it bears
FOOT_HOLDS, FOOT_N = 30.0, 60.0          # N: a foot stays in both places against so much along y, and a hand needs no more to move it
RUBBER = (5.0, 2.2)          # mm: a stick-on foot, its radius, and how far it stands out of its recess (3 mm thick, a common size: assumed)
HANDLE_LOOSE = 0.8  # mm: so far at most the handle goes in its cover, any way: a rattle, no more
LOCK_N = (1.0, 20.0)         # N: what takes the handle's lock out of a cover that lies in the hand: more than its weight, and less than a finger's nail pulls
LOCK_MEETS = 3.0    # mm3: what a handle pushed back half a millimetre overlaps its lock, at least
OPENING = (95.0, 32.0)       # mm: the handle's, at least, from any printer
BARS = (10.0, 8.0, 16.0)     # mm: and the bars round it, at least: under it, over it, at its ends. The picture's handle is a stout one
HAND = (80.0, 25.0, 10.0)    # mm: four fingers through it, wide and thick, and how round that is at its corners
SCREW_ASIDE = 0.2       # mm: a screw's place in its slot, beside it
SCREW = (4.0, 8.0, 2.2)      # mm: a wall screw: its shaft, its countersunk head, high (common sizes, assumed)
DRIVER = (8.0, 60.0)         # mm: what turns it: across, long
UP_DOWN = 6.0       # mm: a screw may sit so much too high or too low in the wall
FINGERS = (12.0, 11.0, 14.0) # mm: a fingertip beside the pin's ring: across, along, high
GROUND = Z0 - B.BASE_T - RUBBER[1]       # the floor under the lowest frame of a column
FEET_IN = B.FEET[2][1] - RUBBER[0]       # with its feet in, a column tips over the front edge of the base's own rubber feet
FRAMES = 4          # over each other, at most
SEEN = 1.2          # mm: what is thicker of the handle's cover shows beside the handle
PIN_FIRST = 0.25    # mm: where the pin holds a tied column, so much further it could still come before it lifts the tongue: as far as a tie with its screws at the top of their slots bends under 100 N
MUS = C.MUS


def side_by_side():
    """Four processes, each begun afresh: a copy of this one would wait for ever for the threads that Manifold has started here."""
    return ProcessPoolExecutor(4, multiprocessing.get_context("spawn"))


# ---------------------------------------------------------------- the parts, where they are
@functools.cache
def parts():
    """Every part that is printed for the frame, by its file's name."""
    return {"frame": B.frame(), "divider": B.divider(), "base": B.base(), "foot": B.foot("left"), "cover-plain": B.cover("plain"), "cover-handle": B.cover("handle"),
            "handle": B.handle(), "handle-lock": B.handle_lock(), "tie": B.tie(), "pin": B.pin()}


@functools.cache
def frame(fat=0.0):
    return printed_off("frame", B.frame(), fat)


@functools.cache
def divider(press=0.0, fat=0.0):
    """Lying on its guides, which a fat printer's frame has higher."""
    return printed_off("divider", B.divider(press), fat).translate((0, 0, fat))


@functools.cache
def base(fat=0.0):
    return printed_off("base", B.base(), fat)


@functools.cache
def cover(kind, fat=0.0):
    return printed_off(f"cover-{kind}", B.cover(kind), fat)


@functools.cache
def handle(fat=0.0):
    """Standing on its cover: a fat printer's foot is lower, and so it stands higher."""
    return printed_off("handle", B.handle(), fat).translate((0, 0, fat))


@functools.cache
def lock(pressed=0.0, fat=0.0):
    return printed_off("handle-lock", B.handle_lock(pressed), fat)


@functools.cache
def foot(pressed=0.0, fat=0.0):
    """The left one, in."""
    return printed_off("foot", B.foot("left", False, pressed), fat)


def along(m, x):
    """A slice along the depth at x, in (y, z)."""
    return m.transform([[0, 1, 0, 0], [0, 0, 1, 0], [1, 0, 0, 0]]).slice(x)


# ---------------------------------------------------------------- the frame by itself
def outside():
    """The frame fills its box exactly, and only its four tabs stand out of it; base and covers are as wide and as deep, and the handle's cover is as high as the other but under its handle: there it is
    SEEN wider than that at most, on either side."""
    over, body = B.frame().split_by_plane((0, 0, 1), Z1)
    off = max(abs(p - q) for p, q in zip(body.bounding_box(), (X0, 0, Z0, X1, DEPTH, Z1)))
    high = M.printed("frame", B.frame()).bounding_box()[5]
    flat = {"base": (B.base(), Z0 - B.BASE_T, Z0 + J.TAB_H), "cover-plain": (B.cover("plain"), Z1, Z1 + B.COVER_T)}
    (half, y0, y1), more = B.SEAT, B.SEAT_T - B.COVER_T
    under = block(XC - half - more, y0, XC + half + more, y1, Z1 + B.COVER_T, Z1 + B.SEAT_T)
    need(half <= B.HANDLE[2] / 2 + SEEN and y1 <= B.HANDLE_Y + B.HANDLE[0] / 2 and (under ^ B.cover("handle")).volume() > 0, thicker_under_the_handle_mm=[2 * half, y0, y1])
    flat["cover-handle"] = B.cover("handle") - under, Z1, Z1 + B.COVER_T
    offs = {name: round(max(abs(p - q) for p, q in zip(m.bounding_box(), (X0, 0, low, X1, DEPTH, top))), 4) for name, (m, low, top) in flat.items()}
    return need(off <= 0.001 and len(over.decompose()) == 4 and high <= TALL and max(offs.values()) <= 0.001, off_mm=round(off, 4), tabs=len(over.decompose()),
                prints_high_mm=round(high, 2), others_off_mm=offs)


def looks():
    """Frame, base and covers have one roundness along their edges: where two lie on each other, what is cut off their corners is the same from both sides, and as in the picture an edge is no chamfer: it
    is as far in as an arc at every height, but for the 45 degrees where it lies on the bed. In front and behind it is soft. Down a frame's sides go five fine lines, evenly, all from one place to
    another, and nothing else but the clip's pocket."""
    r, soft, x, heights = B.ROUND, B.SOFT, X1 - 2 * T, np.array((0.1, 0.5, 1.0, 2.0, 3.0))
    arc = r - np.sqrt(r * r - (r - heights) ** 2)
    edges = {"frame, above": (B.frame(), Z1, -1), "frame, below": (B.frame(), Z0, 1), "base, above": (B.base(), Z0, -1), "cover, above": (B.cover("plain"), Z1 + B.COVER_T, -1),
             "base, on the bed": (B.base(), Z0 - B.BASE_T, 1), "cover, on the bed": (B.cover("plain"), Z1, 1)}
    off, corner = {}, {}
    for name, (m, z, up) in edges.items():
        cs = across(m, DEPTH / 2)
        far = [X1 - (cs ^ rect(x, z + up * h - 0.005, X1 + 1, z + up * h + 0.005)).bounds()[2] for h in heights]
        want = np.where(heights < r * (1 - math.sqrt(0.5)), r * (2 - math.sqrt(2)) - heights, arc) if "bed" in name else arc
        off[name] = round(float(max(abs(far - want))), 3)
    for name, (m, z) in {"frame": (B.frame(), Z1 - 9), "base": (B.base(), Z0 - 6), "cover": (B.cover("plain"), Z1 + 3.5)}.items():
        plan = m.slice(z)
        corner[name] = [round(X1 - (plan ^ rect(x, y - 0.005, X1 + 1, y + 0.005)).bounds()[2], 2) for y in (0.05, soft, DEPTH - 0.05)]
    side = block(X0, 0, X0 + 0.02, DEPTH, Z0, Z1) - B.frame() - block(X0 - 1, -1, X0 + 1, DEPTH + 1, Z0 - 1, Z0 + r + 0.1) - block(X0 - 1, -1, X0 + 1, DEPTH + 1, Z1 - r - 0.1, Z1 + 1)
    side -= block(X0 - 1, -1, X0 + 1, soft + 0.1, Z0, Z1) + block(X0 - 1, DEPTH - soft - 0.1, X0 + 1, DEPTH + 1, Z0, Z1)
    marks = sorted((m.bounding_box() for m in side.decompose() if m.volume() > 0.01), key=lambda b: (b[4] - b[1] < 100, b[2]))
    fine = [b for b in marks if b[4] - b[1] > 100]
    at = [round((b[2] + b[5]) / 2 - (Z0 + Z1) / 2, 2) for b in fine]
    pocket = max((b[4] for b in marks if b not in fine), default=math.inf)
    alike = max(b[1] for b in fine) - min(b[1] for b in fine) + max(b[4] for b in fine) - min(b[4] for b in fine)
    return need(max(off.values()) <= 0.03 and all(0.5 <= a[0] <= soft and a[1] <= 0.01 and a[2] <= soft for a in corner.values()) and at == [-24.0, -12.0, 0.0, 12.0, 24.0] and alike < 0.01
                and fine[0][1] > pocket + 2, round_mm=r, off_mm=off, in_at_the_ends_mm=corner, lines_at=at, from_to_mm=[round(fine[0][1], 1), round(fine[0][4], 1)], pocket_to_mm=round(pocket, 1))


def whole():
    """Every part is one watertight solid; and one foot does for both sides."""
    left, right = B.foot("left"), B.foot("right")
    twin = left.translate((right.bounding_box()[0] - left.bounding_box()[0], 0, 0))
    return solids(parts()) | need((twin - right).volume() + (right - twin).volume() < 0.01, one_foot_file=True)


def airs(m):
    """The air round and in what stands in a frame's box with its front closed: the outside's, and all the rooms inside."""
    air = block(X0 - 2, 0, X1 + 2, DEPTH + 2, Z0 - 2, Z1 + 4) - m
    outer, *rooms = sorted(air.decompose(), key=lambda p: p.bounding_box()[1] - p.bounding_box()[4])
    return outer, rooms


def closed():
    """No hole through a wall or the back; and no wall between the bay and the outside thinner than M.SKIN, in any direction. It is measured behind the mouth, whose
    own edge is where the two meet."""
    outer, rooms = airs(frame())
    need(len(rooms) == 1, rooms=len(rooms))
    behind = block(X0 - 5, LEAD + 0.1, X1 + 5, DEPTH + 5, Z0 - 5, Z1 + 5)
    gap = (outer ^ behind).min_gap(rooms[0] ^ behind, 5.0)
    return need(gap >= M.SKIN, bay_cm3=round(rooms[0].volume() / 1000, 1), least_wall_mm=round(gap, 2))


def skin():
    """No wall under M.SKIN and no gap too narrow in any part, along its layers; and none through them where that is not its slope. The Ts that hold a clip are thinner on
    purpose (joints.py): their places are filled here, checks_joints.py weighs them."""
    near = block(-1.5, J.TEE_Y[0] - 0.5, 1.5, J.BODY + 1, -J.DEEP, J.DEEP)
    over = add([J.in_seam(near, "over", k) for k in (0, 1)])
    side = J.in_seam(near, "beside")
    fill = add([over, over.translate((0, 0, -OUT[2])), side, side.translate((-OUT[0], 0, 0))])
    boxes = {"frame": block(X0, 0, X1, DEPTH, Z0, Z1), "base": block(X0, 0, X1, DEPTH, Z0 - 5, Z0), "cover-plain": block(X0, 0, X1, DEPTH, Z1, Z1 + 5),
             "cover-handle": block(X0, 0, X1, DEPTH, Z1, Z1 + 5)}
    filled = {name: m + (fill ^ boxes[name]) if name in boxes else m for name, m in parts().items()}
    filled["divider"] ^= block(BAY[0], -1, BAY[2], DEPTH, 0, 100)                    # but for the tips that lie in the lead-in: a sharp edge, no wall
    flat = [name for name in filled if name != "frame"]
    out = {name: thick({name: m})["slices"][name] for name, m in filled.items()}
    for name in flat:
        C.through(name, filled[name], M.SKIN, 0.25)
    return {"walls_from_mm": M.SKIN, "slices": out, "through_the_layers": flat}


def mouth():
    """The first MOUTH behind the edge: a bay's opening is its own size, to 0.01, every half millimetre, and in front it is wider by LEAD at most. With the divider and
    its cords the same for both small ones."""
    out = {}
    for bay, m in (("tall", frame()), ("small", frame() + divider() + B.end_cords())):
        b, off, lead = M.BAYS[bay], 0.0, 0.0
        for _, _, z in M.places(bay):
            want = rect(R.WALL, z - M.GAP, R.WALL + b.w, z - M.GAP + b.h)
            for y in [LEAD + 0.01, *np.arange(1.0, MOUTH, 0.5), MOUTH - 0.31]:
                hole = next(h for h in (rect(X0, Z0, X1, Z1) - across(m, y)).decompose() if (h ^ rect(XC - 1, z + 9, XC + 1, z + 11)).area() > 1)
                hole = hole ^ want.offset(3, JoinType.Miter) if bay == "small" else hole
                seam = (hole - want).offset(-0.2, JoinType.Miter)                    # beside the bar's ends a gap is left, no wider than that
                off = max([off] + [abs(p - q) for p, q in zip((hole ^ want).bounds(), want.bounds())] + [0.0 if seam.is_empty() else math.inf])
                need((want - hole).area() < 0.01, bay=bay, y=y, stands_in_the_mouth_mm2=(want - hole).area())
            front = next(h for h in (rect(X0, Z0, X1, Z1) - across(m, 0.001 + (B.LAND_IN if bay == "small" else 0))).decompose() if (h ^ rect(XC - 1, z + 9, XC + 1, z + 11)).area() > 1)
            lead = max([lead] + [abs(p - q) for p, q in zip(front.bounds(), want.bounds())])
        out[bay] = need(off <= 0.01 and lead <= LEAD + 0.005, bay=bay, off_mm=round(off, 3), lead_in_mm=round(lead, 3))
    return out


# ---------------------------------------------------------------- the divider
@functools.cache
def home(fat=0.0):
    """How far in the divider goes until its bar's ends sit in the mouth's lead-in, from where it is drawn: + further back."""
    held = divider(1.0, fat)
    return last_free(-1.5, 1.0, lambda y: ov(frame(fat), held.translate((0, y, 0))) > RUB / 2, 3)


def divider_at(out, press=0.0, fat=0.0):
    return pulled(divider(press, fat), out - home(fat))


def catch_press(out, fat=0.0):
    """What part of a full press lets the catches pass, pulled out so far."""
    for press in np.arange(0, 1.01, 0.05):
        if ov(frame(fat), divider_at(out, round(float(press), 2), fat)) <= RUB:
            return round(float(press), 2)
    return math.inf


def divider_goes(fat=0.0):
    """Straight in from the front: it touches nothing but with its catches, which give way by themselves, and click over the last bit. Its bar's ends sit in the mouth's
    lead-in then. It can't come forward, not with one catch held either; with both held by fingertips it comes all the way. Those
    have FINGER of room beside each tab, on their way there over the bar, with every runner still in the frame."""
    way = [0.0, *np.arange(0.1, 3.0, 0.1), *np.arange(3.0, 60.0, 3.0), *np.arange(60.0, DEPTH + 1, 5.0)]
    held = max(ov(frame(fat), divider_at(float(y), 1.0, fat)) for y in way)
    needs = {float(y): catch_press(float(y), fat) for y in np.arange(0.0, 50.0, 0.1 if fat == 0 else 0.25)}
    plays = last_free(0.0, 1.5, lambda y: ov(frame(fat), divider_at(y, 0.0, fat)) > RUB)
    most = max(needs.values())
    clicks = next(y for y, p in needs.items() if p >= most - 0.05)
    one = {}
    for side, cut in (("left", block(-50, -200, XC, 300, -50, 200)), ("right", block(XC, -200, OUT[0] + 50, 300, -50, 200))):
        other = divider_at(plays + 1.0, 0.0, fat) - cut
        one[f"{side} held"] = ov(frame(fat), other + (divider_at(plays + 1.0, 1.0, fat) ^ cut))
    runners = add([CR.on_level(s, k, part="runner").translate((0, -at, 0)) for s in CR.SIDES for k in CR.LEVELS for at in (0.0, R.JOINT)])
    (y0, y1), top = B.TAB_Y, B.ROOF + B.TAB_H
    reach = {}
    for how, press in (("free", 0.0), ("held", 1.0)):
        at = tab_face(press) - 0.02
        there = block(at - FINGER, y0, at, y1, top - 6, top + FINGER)                                       # its tip beside the tab
        way_in = block(at - FINGER, -40, at, y1, B.ROOF + M.BAR + 0.2, B.ROOF + M.BAR + 0.2 + FINGER)       # and the finger, over the bar
        reach[how] = max(ov(frame() + runners + divider(press), M.on_side(there + way_in, s)) for s in CR.SIDES)
    n, strain = press_n(fat)
    return need(held <= RUB and needs[0.0] == 0 and 0.3 <= most <= 0.95 and clicks <= 2.0 and plays <= 0.5 + 3 * abs(min(fat, 0)) + 1e-9 and min(one.values()) >= 1.0 and
                max(reach.values()) <= TOUCH and y1 - y0 >= FINGER and strain <= PINCH, held_mm3=held, sits_at_mm=round(home(fat), 2), gives_way_of_a_press=most,
                clicks_over_mm=round(clicks, 2), comes_forward_mm=plays, one_catch_holds_mm3=one, finger_touches_mm3=reach, press_n=round(n, 1),
                strain_pct=round(strain, 2))


def tab_face(press):
    """How near the side the finger's face of the left catch's tab comes."""
    return (B.divider(press) ^ block(M.TRAY_W / 10, B.TAB_Y[0] - 5, XC, B.TAB_Y[1] + 5, B.ROOF + B.PLATE + 1, 100)).bounding_box()[0]


def press_n(fat=0.0):
    """(N on a catch's tab that hold it, % that its leaf bends then), the leaf measured where it is thinnest."""
    y0, long = B.LEAF
    leaf = [(divider(0.0, fat).slice(B.ROOF + fat + 3.0) ^ rect(-9, y, 0, y + 0.1)).area() / 0.1 for y in np.arange(y0 + 2, y0 + long - 2, 2.0)]
    lever = sum(B.TAB_Y) / 2 - y0
    curve = B.curves(long, lever) * B.PRESS                          # 1/mm of a mm of lever
    return E_PETG * B.LEAF_H * min(leaf) ** 3 / 12 * curve, curve * lever * max(leaf) / 2 * 100


def bar_step(fat=0.0):
    """How far behind the frame's edge (- before it) the bar's lands are, on which the fronts' cords lie: by its seat, and by what the printer adds in front. checks_front.py's seal_holds() lays the cords
    over that step."""
    return home(fat) + B.LAND_IN - fat


def seam(fat=0.0):
    """Where the bar meets the frame's edge, in front: that step, and how wide the gap is, on both sides. The fronts' cords cross it."""
    bar, still = divider_at(0.0, 0.0, fat), frame(fat)
    y = bar_step(fat)
    gaps = []
    for x in (X0 + 1, X1 - T):
        spot = rect(x, B.ROOF + F.CORD_AT - 0.5, x + T - 1, B.ROOF + F.CORD_AT + 0.5)
        cut = max(y, 0.0) + 0.02
        both = (across(bar + still, cut)) ^ spot
        gaps.append(round((spot.area() - both.area()) / 2, 3) + 0.0)
    return {"step_mm": round(y, 2), "gaps_mm": gaps}


def seam_shut():
    """The bar's ends lie in the mouth's lead-in, so in front no slit is left between the two, through which a bay's air would get out behind the cord that crosses it. A fat printer's bar stands
    before the frame's edge, a thin one's behind it."""
    out = {f"{fat:+.1f}": seam(fat) for fat in (0.0, FAT, -FAT)}
    return need(all(max(v["gaps_mm"]) <= 0.01 for v in out.values()), **out)


def catches_hold():
    """DRAG on the bar, half of it a catch. A catch's face leans, so what it holds goes past its leaf on the outer side: the harder the pull, the further out it goes, also without
    friction. And the face, the leaf and the barb bear it."""
    n = DRAG / 2
    play = last_free(0.0, 1.5, lambda y: ov(frame(), divider_at(y)) > TOUCH)
    met = frame() ^ divider_at(play + 0.2) ^ block(-20, 0, XC, 100, 0, 100)
    x0, y0, z0, x1, y1, z1 = met.bounding_box()
    face, x, y = met.volume() / 0.2, (x0 + x1) / 2, (y0 + y1) / 2 + play
    root, long = B.LEAF
    leaf = (divider().slice(B.ROOF + 3.0) ^ rect(-9, root + long / 2, 0, root + long / 2 + 0.1)).bounds()
    middle, thick_ = (leaf[0] + leaf[2]) / 2, leaf[2] - leaf[0]
    s = np.linspace(root, root + long, 200)
    turns = B.CATCH_LEAN * (y - s) - (middle - x)                    # mm: the pull's lever about the leaf at every place; positive turns it further out
    outward = float((turns * (y - s)).sum() * (s[1] - s[0]))
    need(outward > 0, pull_turns_the_catch_in=outward)
    bend = n * float(np.abs(turns).max()) * 6 / (B.LEAF_H * thick_ ** 2) + n / (B.LEAF_H * thick_)
    out = {"on_a_catch_n": n, "face_mm2": round(face, 1), "turned_out": round(outward / 100, 1)}
    return out | {"face": bears("catch's face", n / face, BEARING), "leaf": bears("catch's leaf", bend, ALONG),
                  "barb": bears("barb", 1.5 * n / ((B.BARB[1] + 1.0) * B.LEAF_H), C.STRIPS)}


def bar_bends(n):
    """mm that the bar bends in its middle under n: with a strip of its plate, on the shoulders beside it. Every section as it prints."""
    how, xs = M.prints_as("divider").profile, np.linspace(BAY[0] + 2.3, XC, 12)
    stiff = [E_PETG * section(along(B.divider(), x) ^ rect(0, 0, 28, 90), how, how.wall, how.face)[1] for x in xs]
    s = xs - xs[0]
    return float(np.trapezoid((n / 2 * s) * s / np.array(stiff), s) * 2 / 2)


def divider_apart():
    """It takes nothing from the upper drawer's channels, and nothing that slides touches it: both levels' drawers and runners all the way out, wherever a runner is and lifted
    as far as it goes; both fronts over it and under it, shut, with their knobs turning. The upper drawer leaning out over it as the lower one does over the floor. And BAR_N on
    its bar moves it less than BAR_MOVES."""
    m, most = divider(), 0.0
    channels = ov(m, add([R.channels(k) for k in CR.LEVELS]))
    for out in CR.way(M.FULL):
        for side in CR.SIDES:
            for k in CR.LEVELS:
                rides = [CR.on_level(side, k, part="runner").translate((0, -at, lift)) for at in CR.places(out) for lift in ((-R.PLAY_Z, R.PLAY_Z) if out in (0, *CR.places(out)) else (R.PLAY_Z,))]
                most = max([most, *(ov(m, pulled(CR.on_level(side, k, hold), out)) for hold in (0.0, 1.0))] + [ov(m, r) for r in rides])
    shut = 0.0
    for turn in (0, 45, 90):
        for front in (F.knob_front("small", "hexagons") + add(list(F.drive("small", turn).values())) + add(F.bolts("small", turn)) + TP.tray_end("small"), F.pull_front("small")):
            shut = max([shut] + [ov(m, pulled(front.translate((0, 0, k * DRAWER_STEP)), y)) for k in CR.LEVELS for y in (0.0, 2.0, 6.0, 15.0, 30.0)])
    hangs = {f"{fat:+.1f}": CR.over_floor(divider(0.0, fat).translate((0, 0, -DRAWER_STEP)), fat) for fat in (0.0, -FAT)}
    under = {f"{fat:+.1f}": runner_under(fat) for fat in (0.0, -FAT)}               # a thin printer's can be lifted against the bar: it only stops there
    bend = bar_bends(BAR_N)

    def goes(way):
        return last_free(0.0, 1.5, lambda d: ov(frame(), divider().translate(tuple(d * v for v in way))) > RUB)
    moves = {"down": bend, "up": goes((0, 0, 1)) + bend, "aside": goes((1, 0, 0)), "forward": goes((0, -1, 0)), "back": goes((0, 1, 0))}
    return need(channels <= 0.0 and most <= 0.0 and shut <= RUB and min(v["over_mm"] for v in hangs.values()) > 0 and min(v["leaning_mm"] for v in under.values()) > 0 and under["+0.0"]["lifted_mm"] >= 0 and max(moves.values()) < BAR_MOVES,
                in_the_channels_mm3=channels, drawers_mm3=most, fronts_mm3=shut, upper_tray_over_it=hangs, lower_runner_under_it=under,
                moved_mm={k: round(v, 2) for k, v in moves.items()}, bends_mm=round(bend, 2))


def runner_under(fat):
    """How much is left between the divider and the lower runners, wherever they are: as they lean under the heaviest drawer, the inner end up; and lifted by hand as far as they go."""
    rides = CR.runner("left", fat)
    loaded = min(last_free(-1.0, 2.0, lambda d: ov(divider(0.0, fat), CR.leaning(rides, CR.hangs(y, at, 0.0, fat)["runner"], at).translate((0, 0, d))) > RUB)
                 for y in CR.way(M.FULL) for at in CR.places(y))
    up = last_free(0.0, 1.5, lambda d: ov(frame(fat), rides.translate((0, 0, d))) > RUB, 3)
    by_hand = min(last_free(-1.0, 2.0, lambda d: ov(divider(0.0, fat), rides.translate((0, -at, up + d))) > RUB) for at in np.arange(0.0, R.JOINT + 1, 4.0))
    return {"leaning_mm": loaded, "lifted_mm": by_hand}


# ---------------------------------------------------------------- what stands on what
def stack(seam_, fat):
    """Task 3's checks of a joint, with the real base or cover in it."""
    clip = C.clip_goes(fat, (seam_,))
    out = {"hooks_in": C.hooks_in(fat, seam_), "held": C.held(fat, seam_), "clip_goes": clip[seam_], "clip_behind_the_edge_mm": C.stands_back(seam_, fat), "pries": C.pried(fat, (seam_,))["slants"]}
    need(out["clip_behind_the_edge_mm"] >= 0, seam=seam_, fat=fat, clip_stands_out_mm=-out["clip_behind_the_edge_mm"])
    return seam_, f"{fat:+.1f}", out


def stacks():
    """A frame on the base and a cover on a frame, as drawn and from a printer FAT off: it hooks in, is held, its clips go in, stay behind the edge and come out. A frame on a frame is
    checks_joints.py's. And a cover slides out between two others."""
    jobs = [(s, fat) for s in ("base", "cover") for fat in (0.0, FAT, -FAT)]
    out = {}
    with side_by_side() as pool:
        for seam_, fat, numbers in pool.map(stack, *zip(*jobs)):
            out.setdefault(seam_, {})[fat] = numbers
    handle = ov(B.cover("handle"), frame()) + sum(ov(B.cover("handle"), J.clip_at("over", k)) for k in (0, 1))
    return need(handle <= RUB, handle_cover_mm3=handle, **out)


def tool_low():
    """The screwdriver at the lowest seam, on a base with its rubber feet on, both feet out: it gets there and turns the clip out, and its handle stays over the ground."""
    back = -OUT[2]
    still = frame() + base() + pulled(foot(), B.TOE_OUT) + M.on_side(pulled(foot(), B.TOE_OUT), "right") + F.knob_front("small", "hexagons").translate((0, 0, DRAWER_STEP))
    out = {}
    slants = C.pries("over")
    for name, there in (("goes in", [C.screwdriver("over", 0.0, slants[0.0], back=b) for b in np.arange(0, 20, 2.0)]), ("turns", [C.screwdriver("over", w, s) for w, s in slants.items()])):
        out[name] = max(ov(still, m.translate((0, 0, back))) for m in there)
        low = min(m.bounding_box()[2] for m in there) + back
    return need(max(out.values()) <= RUB and low - GROUND > 0, touches_mm3=out, handle_over_the_ground_mm=round(low - GROUND, 2), without_rubber_mm=round(low - GROUND - RUBBER[1], 2))


def base_free():
    """With its feet in, a column comes forward out from between two others by its whole depth, whose feet are out; nothing of it stands in front of the frame before."""
    def column(c, in_):
        by = 0.0 if in_ else B.TOE_OUT
        ms = [frame(), base(), pulled(foot(), by), M.on_side(pulled(foot(), by), "right"), B.cover("plain")]
        return C.beside(add(ms), frames=c)
    moves = column(0, True)
    most = sweep(column(-1, False) + column(1, False), moves, (0, -1, 0), DEPTH)
    return need(most <= 0.0 and moves.bounding_box()[1] >= -1e-6, overlap_mm3=most, in_front_mm=round(-moves.bounding_box()[1], 3) + 0.0)


# ---------------------------------------------------------------- the feet
@functools.cache
def arms_press(out, fat=0.0):
    """How far a foot's arms have to be pressed in, that far out, mm at their bumps."""
    def stuck(pressed):
        return ov(base(fat), pulled(foot(round(pressed, 2), fat), out)) > RUB
    if not stuck(0.0):
        return 0.0
    return math.inf if stuck(B.ARM_IN) else round(last_free(B.ARM_IN, 0.0, stuck), 2)


def arm_spring(fat=0.0):
    """An arm: (N that press its bump in by a millimetre, % that bends it). Its thickness is measured."""
    _, long = B.ARM
    thick_ = min((foot(0.0, fat).slice(Z0 - B.BASE_T + 5.5) ^ rect(X0 + B.FOOT_X, y, X0 + 40, y + 0.1)).area() / 0.1 for y in np.arange(B.ARM[0] + 3, B.ARM[0] + long - 6, 4.0))
    curve = B.curves(long, B.BUMP_Y + 1 - B.ARM[0])
    return E_PLA * B.ARM_H * thick_ ** 3 / 12 * curve, curve * (B.BUMP_Y + 1 - B.ARM[0]) * thick_ / 2 * 100


def pushes(ways, fat, mu):
    """N along y that take a foot along these places, one after the other: its arms are pressed in by as much as the base has there, and as steep as it gets."""
    k, _ = arm_spring(fat)
    pressed = [arms_press(round(float(w), 2), fat) for w in ways]
    most = 0.0
    for a, b, c in zip(pressed, pressed[1:], pressed[2:]):
        steep = (c - a) / abs(ways[2] - ways[0])                     # over two steps: a press is found in steps too
        if steep > 0:
            most = max(most, 2 * k * b * (steep + mu) / (1 - mu * steep) if mu * steep < 1 else math.inf)
    return most


def feet(fat=0.0):
    """A foot slides between out and in, its arms giving way by themselves, and clicks in both places: there they are free. FOOT_HOLDS don't move it from either, and a hand's FOOT_N do. Out, it can't go
    further: its bumps meet the base's gate with faces that lean, so a pull turns them further out; in, its thick part meets the channel's end. It hangs in its channel and doesn't fall out.
    A new one goes in from the front."""
    out_, whole_way = B.TOE_OUT, np.round(np.arange(0.0, B.TOE_OUT + 0.01, 1.0), 2)
    most = max(ov(base(fat), pulled(foot(arms_press(float(w), fat), fat), float(w))) for w in whole_way)
    presses = {float(w): arms_press(float(w), fat) for w in whole_way}
    new = max(ov(base(fat), pulled(foot(B.ARM_IN, fat), float(w))) for w in np.arange(out_, 160.0, 3.0))
    leaves_in, leaves_out = np.round(np.arange(0.0, 6.0, 0.1), 2), np.round(np.arange(out_, out_ - 6.0, -0.1), 2)
    holds = {how: {mu: round(pushes(ways, fat, mu), 1) for mu in MUS} for how, ways in (("in", leaves_in), ("out", leaves_out))}
    stops = {"out": last_free(out_, out_ + 2.0, lambda w: ov(base(fat), pulled(foot(0.0, fat), w)) > RUB) - out_,
             "in": -last_free(0.0, -2.0, lambda w: ov(base(fat), pulled(foot(0.0, fat), w)) > RUB)}
    faces = {"out": CR.face(base(fat), foot(0.0, fat), out_ + stops["out"]),
             "in": round((ov(base(fat), pulled(foot(0.0, fat), -stops["in"] - 0.7)) - ov(base(fat), pulled(foot(0.0, fat), -stops["in"] - 0.5))) / 0.2, 1)}
    hangs = {w: last_free(0.0, 2.0, lambda d: ov(base(fat), pulled(foot(0.0, fat), w).translate((0, 0, -d))) > RUB) for w in (0.0, out_)}
    rises = last_free(0.0, 2.0, lambda d: ov(base(fat), pulled(foot(0.0, fat), out_).translate((0, 0, d))) > RUB)
    _, strain = arm_spring(fat)
    bent = max(max(presses.values()), 0.0) * strain
    limit = BEND + (0.15 if fat > 0 else 0)
    front = foot(0.0, fat).bounding_box()[1]
    return need(most <= RUB and new <= RUB and presses[0.0] == 0 and presses[float(out_)] == 0 and min(h[MU] for h in holds.values()) >= FOOT_HOLDS and
                max(h[MU] for h in holds.values()) <= FOOT_N and max(abs(v) for v in stops.values()) <= 0.6 and min(faces.values()) >= 8.0 and max(hangs.values()) <= 1.0 and bent <= limit and
                front >= -max(fat, 0) - 1e-6, slides_mm3=most, new_one_mm3=new, arms_give_mm=max(presses.values()), strain_pct=round(bent, 2), moves_at_n=holds, goes_on_mm={k: round(v, 2) for k, v in stops.items()},
                stops_mm2=faces, hangs_mm=hangs, rises_mm=rises)


@functools.cache
def foot_rises(fat=0.0):
    """mm that the rubber under a foot that is out goes up, from level with the base's own, until the foot bears: it rises and tilts in its channel until its top meets the ceiling in front and its
    back end lies on the channel's edges. A column that tips forward leans so far first."""
    level = Z0 - B.BASE_T
    held, lever, most = pulled(foot(0.0, fat), B.TOE_OUT).translate((0, 0, -level)), B.TOE_OUT - B.RUBBER_Y, 0.0
    for up in np.arange(-0.6, 0.6, 0.05):                            # so high at the base's front edge, and tilted about that
        free = [a for a in np.arange(0.0, 2.0, 0.04) if ov(base(fat), held.rotate((-float(a), 0, 0)).translate((0, 0, level + up))) <= RUB]
        most = max([most] + [up + math.tan(math.radians(a)) * lever for a in free])
    return round(most, 2)


def column_leans(fat=0.0):
    """Degrees that a column leans forward, on the base's front rubber feet, before the feet that are out bear."""
    return math.degrees(math.atan(foot_rises(fat) / (B.FEET[2][1] + B.TOE_OUT - B.RUBBER_Y)))


@functools.cache
def tilt_for_a_finger():
    """Degrees that a column with its feet in is tipped back, on the back edge of its base's rubber feet, for a finger to draw a foot out: FINGER wide and thick, it lies flat on the floor and reaches from in front, under the foot's own
    rubber, all along the hollow. Tipped so far nothing touches it."""
    radius, stands = RUBBER
    rubbers = [ext(circle(radius, x, y), Z0 - B.BASE_T - stands, Z0 - B.BASE_T + 0.5) for x, y in (*B.FEET[2:], (X0 + B.FOOT_X, B.RUBBER_Y))]
    finger = block(X0 + B.FOOT_X - FINGER / 2, -60, X0 + B.FOOT_X + FINGER / 2, sum(B.HOLLOW[:2]), GROUND, GROUND + FINGER)
    low, back = base() + foot() + add(rubbers), B.FEET[0][1] + radius
    return last_free(15.0, 0.0, lambda deg: ov(low.translate((0, -back, -GROUND)).rotate((-deg, 0, 0)).translate((0, back, GROUND)), finger) > RUB, digits=1)


def foot_gives():
    """How loose a foot is that is out: how far its rubber rises, how far a column leans by that, and what that is at the top of four frames with their base."""
    high = B.BASE_T + 4 * OUT[2]
    out = {f"{fat:+.1f}": {"rubber_rises_mm": foot_rises(fat), "leans_deg": round(column_leans(fat), 2), "at_the_top_mm": round(math.tan(math.radians(column_leans(fat))) * high, 1)}
           for fat in (0.0, FAT, -FAT)}
    return need(out["+0.0"]["rubber_rises_mm"] <= FOOT_GIVES, **out)


def foot_comes_out():
    """With the base turned over a foot that is out comes the rest of the way, its arms pressed together as far as they go. Two tips of long-nosed pliers, 2 wide, find room beside the ends of the arms;
    so they do from below in the open channel, all the way until the arms are out of the gate."""
    m, low = B.foot("left", False, B.ARM_IN), Z0 - B.BASE_T
    most = max(ov(base(), pulled(m, float(y))) for y in np.arange(B.TOE_OUT, 160.0, 1.0))
    x, y0, beside = X0 + B.FOOT_X, B.BUMP_Y - 14.0, B.ARM_X[1] + 1.05
    tips = add([block(x + s * beside - 1, y0, x + s * beside + 1, y0 + 6, low - 20, low + 4) for s in (-1, 1)])
    room = max(ov(base() + pulled(B.foot("left", False), B.TOE_OUT), pulled(tips, B.TOE_OUT)), max(ov(base(), pulled(tips, float(y))) for y in np.arange(B.TOE_OUT, 62.0, 1.0)))
    k, strain = arm_spring()
    return need(most <= RUB and room <= RUB and B.ARM_IN * strain <= PINCH, comes_mm3=most, pliers_mm3=room, press_n=round(k * B.ARM_IN, 1), strain_pct=round(B.ARM_IN * strain, 2))


# ---------------------------------------------------------------- the covers
def covers_bear():
    """LIFT at the handle goes through the handle cover to the lowest frame's four tabs: C.OVER times over, and UNEVEN times where one tab takes half. Beside a tab its slot's lip is pulled across its
    layers. Further in the cover bends, along them, from the tab to its middle, as if the hooks pulled only there, which is harder than they do: over the width that the load has spread to at 45 degrees, less what the
    hooks' rooms and the tie's channels and holes take of it. Close to the hooks: checks_wall.py, handle_lifted."""
    share, joint, m, how = C.tab_shares(), C.lifted("cover"), B.cover("handle"), M.prints_as("cover-handle").profile
    long, tab = C.bearing_faces()[0]["drawn"][2], X0 + J.TAB_X
    out = {"outer_lip_takes": round(float(joint["outer"]), 2), "a_tab_n": round(share["back"], 1)}
    for case, n, over in (("shared", share["back"], C.OVER), ("one takes half", C.LIFT / 2, C.UNEVEN)):
        worst = (0.0, 0.0)
        for x in (*np.arange(tab + 6.0, XC, 1.0), XC):
            spread = rect(J.TAB_Y[1] - (x - tab), Z1, J.TAB_Y[1] + J.TAB_L + (x - tab), Z1 + 10)
            _, i, e, _ = section(along(m, x) ^ spread, how, how.wall, how.face)
            worst = max(worst, (n * (x - tab) * e / i, float(x - X0)))
        out[case] = {"lip": bears("cover's slot, across its layers", joint["slot, up"] * n / long, ACROSS, over), "lip, along them": bears("cover's slot", joint["slot"] * n / long, ALONG, over),
                     "cover": bears("cover", worst[0], ALONG, over) | {"from_its_side_mm": round(worst[1], 1)}}
    return out


# ---------------------------------------------------------------- the handle in its cover
def lock_out(m, by):
    """The lock, or what goes with it, so far down out of the cover: along its block's slant."""
    return m.translate((0, by * B.LOCK_WAY, -by))


@functools.cache
def handle_forward(fat):
    """How far forward the handle goes from its place, until its necks meet the cover."""
    return last_free(0.0, 5.0, lambda d: ov(cover("handle", fat), handle(fat).translate((0, -d, 0))) > RUB) - 0.01


@functools.cache
def lock_press(by, fat=0.0):
    """How far the lock's arms have to be pressed in, mm at their bumps, so far out, with the handle held forward."""
    still = cover("handle", fat) + handle(fat).translate((0, -handle_forward(fat), 0))

    def stuck(pressed):
        return ov(still, lock_out(lock(round(pressed, 2), fat), by)) > RUB
    if not stuck(0.0):
        return 0.0
    return math.inf if stuck(B.LOCK_IN) else round(last_free(B.LOCK_IN, 0.0, stuck), 2)


def lock_spring(fat=0.0):
    """An arm of the lock: (N that press its bump in by a millimetre, % that bends it). Its thickness is measured."""
    root, long = B.LOCK_ARM[:2]
    thick_ = min((lock(0.0, fat).slice(Z1 + 1.5) ^ rect(XC + 1, y, XC + 20, y + 0.1)).area() / 0.1 for y in np.arange(root + 1, root + long - 4, 2.0))
    lever = long - B.LOCK_BUMP[1] / 2
    return 3 * E_PETG * B.LOCK_T * thick_ ** 3 / 12 / lever ** 3, 100 * 1.5 * thick_ / lever ** 2


def handle_goes(fat=0.0):
    """Off the column, the handle goes straight down into its cover, B.HANDLE_IN too far back, and forward: nothing touches. Then its hooks lie under the cover's lips. From below the lock goes up behind
    the front hook and clicks. With it the handle can't go HANDLE_LOOSE any way. Pushed back, up or not, the handle meets the lock with a face that leans, and that drives the lock further in: up, into the
    cover. And once the cover is on a frame, the lock can't fall out either: the frame's roof is under it, and lying on that it holds as well."""
    plate, grip = cover("handle", fat), handle(fat)
    back = grip.translate((0, B.HANDLE_IN, 0))
    down, home = sweep(plate, back, (0, 0, 1), 10, 0.5), sweep(plate, back, (0, -1, 0), B.HANDLE_IN, 0.3)
    ways = np.round(np.arange(0.0, 9.0, 0.1), 2)
    press = {float(w): lock_press(float(w), fat) for w in ways}
    most = max(press.values())
    k, percent = lock_spring(fat)
    out_n = 2 * k * most * (1 + MU) / (1 - MU)                       # up slopes of 45 degrees
    still = plate + lock(0.0, fat)

    def goes(way, still=still, at=(0, 0, 0)):
        return last_free(0.0, 5.0, lambda d: ov(still, grip.translate(tuple(p + d * v for p, v in zip(at, way)))) > RUB)
    loose = {"up": goes((0, 0, 1)), "back": goes((0, 1, 0)), "forward": handle_forward(fat), "aside": max(goes((1, 0, 0)), goes((-1, 0, 0)))}
    loose["back, pulled up"] = goes((0, 1, 0), at=(0, 0, loose["up"] - 0.01))
    pressed = {}
    for how, up in (("standing", 0.0), ("pulled up", loose["up"])):
        meets = grip.translate((0, last_free(0.0, 5.0, lambda d: ov(lock(0.0, fat), grip.translate((0, d, up))) > RUB) + 0.15, up))
        pressed[how] = [ov(meets, lock_out(lock(0.0, fat), by)) for by in (-0.3, 0.0, 0.3)]                  # the lock further in, in its place, further out
    drop = J.HANG + 2 * abs(min(fat, 0)) + (lock(0.0, fat).bounding_box()[2] - Z1)                           # down to the roof of the frame, with the cover lifted as far as it goes
    low = ov(lock_out(lock(B.LOCK_IN, fat), drop), grip.translate((0, 0.5 + loose["back"], loose["up"])))
    limit = HANDLE_LOOSE + (C.LOOSE if fat < 0 else 0)
    return need(max(down, home) <= RUB and press[0.0] == 0 and 0.2 <= most <= B.LOCK_IN and most * percent <= PINCH and LOCK_N[0] / (4 if fat < 0 else 1) <= out_n <= LOCK_N[1] and max(loose.values()) <= limit
                and all(a < b < c for a, b, c in pressed.values()) and low >= LOCK_MEETS, down_mm3=down, forward_mm3=home, lock_gives_mm=most, strain_pct=round(most * percent, 2), lock_out_n=round(out_n, 1),
                loose_mm=loose, meets_the_lock_mm3=pressed, lock_lies_on_the_roof_mm=round(drop, 2), and_holds_mm3=low)


def handle_room():
    """The opening, seen from the side through all of the handle: from a printer FAT fat it is OPENING at least, and four fingers go through. And as drawn the bars round it are BARS at least."""
    out = {}
    for fat in (0.0, FAT):
        seen = handle(fat).transform([[0, 1, 0, 0], [0, 0, 1, 0], [1, 0, 0, 0]]).project()
        hole = max((seen.hull() - seen).decompose(), key=lambda c: c.area())
        a, b, c, d = hole.bounds()
        if not fat:
            (y0, _, y1, z1), low = seen.bounds(), Z1 + B.SEAT_T
            bars = {"under": b - low, "over": z1 - d, "ends": min(a - y0, y1 - c)}
            out["bars_mm"] = need(all(v >= least - 1e-6 for v, least in zip(bars.values(), BARS)), bars_mm={k: round(v, 2) for k, v in bars.items()})["bars_mm"]
        y, z = (a + c) / 2, (b + d) / 2
        wide, high = (hole ^ rect(a - 1, z, c + 1, z + 0.01)).area() / 0.01, (hole ^ rect(y, b - 1, y + 0.01, d + 1)).area() / 0.01
        fingers = F.rounded(y - HAND[0] / 2, d - HAND[1], y + HAND[0] / 2, d, HAND[2])
        out[f"{fat:+.1f}"] = need(wide >= OPENING[0] and high >= OPENING[1] and (fingers - hole).area() < 0.01, fat=fat, opening_mm=[round(wide, 2), round(high, 2)],
                                  no_room_for_fingers_mm2=round((fingers - hole).area(), 2))
    b = B.handle().bounding_box()
    return out | {"middle_y": need(abs((b[1] + b[4]) / 2 - B.HANDLE_Y) < 1e-6, middle_y=(b[1] + b[4]) / 2)["middle_y"], "handle_mm": [round(b[4] - b[1], 2), round(b[5] - Z1 - B.SEAT_T, 2), round(b[3] - b[0], 2)]}


def cover_swaps():
    """On a column that is drawn off its tie, between two others: the plain cover comes HOOK_IN forward and up, and the handle's goes down there and back with its handle on. No frame moves, and the
    fronts under it are shut."""
    shut = F.knob_front("tall", "hexagons") + F.knob("tall", 0) + F.knob_bar("tall", 0)
    still = add([frame() + shut] + [C.beside(add([frame(), shut, C.above(frame()), C.above(shut)]), frames=c) for c in (-1, 1)])        # they are a frame higher
    out = {}
    for name, m in (("plain, off", B.cover("plain")), ("handle's, on", B.cover("handle") + B.handle() + B.handle_lock())):
        out[name] = max(sweep(still, m, (0, -1, 0), J.HOOK_IN, 1.0), sweep(still, pulled(m, J.HOOK_IN), (0, 0, 1), 70, 1.0))
    return need(max(out.values()) <= RUB, touches_mm3=out)


# ---------------------------------------------------------------- the wall tie
def tie_reaches():
    """Behind a column with either cover, the handle on its own: with the frame 5 to 30 mm from its wall, in steps of B.TIE_STEP, one pair of holes in the tongue lies over the cover's, the pin goes in
    from above and out again, and neither can the column go forward then nor touches anything. The screws may sit UP_DOWN too high or too low. Two fingers find the pin's ring beside them. With the pin out
    the column comes straight forward off the tongue; nothing reaches past its sides, where its neighbours are. All of it also from a printer FAT off."""
    gaps, out = np.arange(B.TIE_GAP[0], B.TIE_GAP[1] + 0.01, B.TIE_STEP), {}
    need(tuple(B.TIE_GAP) == (5.0, 30.0) and gaps[-1] == B.TIE_GAP[1], gaps=[float(g) for g in gaps])
    for fat in (0.0, FAT, -FAT):
        pin, most, play, room = printed_off("pin", B.pin(), fat), 0.0, [], 0.0
        for gap in gaps:
            tie = printed_off("tie", B.tie(float(gap)), fat)
            for kind in ("plain", "handle"):
                column = cover(kind, fat) + frame(fat).translate((0, 0, -max(fat, 0))) + (handle(fat) + lock(0.0, fat) if kind == "handle" else B.cover("plain"))        # nothing stands on a plain cover: as drawn once more, so that a thin one is tried at its full size too
                most = max(most, ov(column, tie), sweep(column + tie, pin, (0, 0, 1), 30, 2.0), sweep(tie, column, (0, -1, 0), 60, 4.0))
                a, b = (last_free(0.0, 3.0, lambda d: ov(still, moved.translate((0, -s * d, 0))) > RUB) for still, moved, s in ((cover(kind, fat), pin, -1), (tie, pin, 1)))
                play.append(a + b)
                if not fat:
                    ring = pin.bounding_box()
                    wide, deep, high = FINGERS
                    tips = add([block(XC + s * (B.PIN_RING[0] + wide / 2) - wide / 2, B.PIN_AT[1] - deep / 2, XC + s * (B.PIN_RING[0] + wide / 2) + wide / 2, B.PIN_AT[1] + deep / 2, ring[5] - high, ring[5] + 5) for s in (-1, 1)])
                    room = max(room, ov(column + tie + pin, tips))
        b = B.tie().bounding_box()
        out[f"{fat:+.1f}"] = need(most <= RUB and room <= RUB and max(play) <= 1.5 and b[0] > X0 and b[3] < X1, fat=fat, touches_mm3=most, fingers_mm3=room, forward_mm=round(max(play), 2))
    shaft, head, high = SCREW
    wall, screws = DEPTH + B.TIE_GAP[0], 0.0
    for up in (-UP_DOWN, 0.0, UP_DOWN):
        for s in (-1, 1):
            for aside in (-SCREW_ASIDE, SCREW_ASIDE):
                one = add([ext(circle(shaft / 2), -5, 20), Manifold.cylinder(high, shaft / 2, head / 2, 48).translate((0, 0, B.TIE_T[1] - high + 0.01)), ext(circle(DRIVER[0] / 2), B.TIE_T[1] + 0.01, B.TIE_T[1] + DRIVER[1])])
                screws = max(screws, ov(B.tie(), one.rotate((90, 0, 0)).translate((XC + s * B.SCREW_AT[0] + aside, wall, Z1 + B.COVER_T + B.SCREW_AT[1] + up))))
    return out | need(screws <= RUB, screws_mm3=screws) | {"gaps_mm": [float(g) for g in gaps]}


def pin_first(fat=0.0):
    """A tied column, one to FRAMES high, that tips forward turns about its front feet, which are in: so the cover's back rises toward the tie's prongs and tongue as its top comes forward. Before it lifts them, which would
    bend them up across their layers, the pin holds it, and PIN_FIRST is left for what gives under the pull; and the frame's roof, which rises too, doesn't push the pin out. Told for each height, in the worst of all gaps and
    both covers: how far forward the cover's hole has come until the pin bears, leaning as far as its holes let it, and until the tongue would be lifted; how much lower than drawn the tie could sit; and how much of the leg's
    whole thickness is in the cover then. A column that somebody pushed back as far as its pin lets it has twice the way to go: there too the pin bears first."""
    near = block(XC, 150, XC + 40, DEPTH + 10, Z1 - 4, Z1 + 25)
    y, hole = B.PIN_AT[1], Z1 + (B.COVER_T - B.TIE_DEEP) / 2
    pin = printed_off("pin", B.pin(), fat)
    leg = (pin ^ near) ^ block(XC, 0, XC + 40, 200, 0, Z1 + B.COVER_T - B.TIE_DEEP)
    thick_ = [z for z in np.arange(leg.bounding_box()[2] + 0.05, leg.bounding_box()[5], 0.1) if leg.slice(z).area() > 0.95 * B.PIN_LEG[0] * B.PIN_LEG[1] - 2 * abs(fat) * B.PIN_LEG[1]]
    behind, before = (block(XC, a, XC + 40, b, Z1 - 4, Z1 + 25) for a, b in ((y, DEPTH + 10), (150, y)))      # what of a cover pulls the pin forward, and what pushes it back
    columns = {kind: (cover(kind, fat) + (handle(fat) + lock(0.0, fat) if kind == "handle" else Manifold()),
                      cover(kind, fat) ^ behind, cover(kind, fat) ^ before) for kind in ("plain", "handle")}
    out = {}
    for frames in range(1, FRAMES + 1):
        foot_z, now, from_back = GROUND - (frames - 1) * OUT[2], [], []

        def turned(m, forward):
            return m.translate((0, -FEET_IN, -foot_z)).rotate((math.degrees(forward / (hole - foot_z)), 0, 0)).translate((0, FEET_IN, foot_z))
        for gap in np.arange(B.TIE_GAP[0], B.TIE_GAP[1] + 0.01, B.TIE_STEP):
            tie, places = printed_off("tie", B.tie(float(gap)), fat), leaning_pins(float(gap), fat)
            for kind, (column, pulls, pushes) in columns.items():
                def way(back):
                    return [last_free(0.0, 6.0, lambda d: all(ov(turned(m, d).translate((0, back, 0)), other) > TOUCH for other in others)) for m, others in ((pulls, places), (column, [tie]))]
                back = last_free(0.0, 3.0, lambda d: all(ov(pushes.translate((0, d, 0)), m) > TOUCH for m in leaning_pins(float(gap), fat, 1)))
                (bears_, lifted), pushed = way(0.0), way(back)
                now.append((lifted - bears_, bears_, lifted, float(gap), kind))
                from_back.append((pushed[1] - pushed[0], *pushed, back))
        (spare, bears_, lifted, gap, kind), pushed = min(now), min(from_back)
        rises = (y - FEET_IN) / (hole - foot_z)                      # mm up at the pin for a mm forward
        roof = leg.bounding_box()[2] - Z1 - bears_ * rises
        out[f"{frames} frames"] = need(spare >= PIN_FIRST and pushed[0] >= 0 and roof >= 0, frames=frames, fat=fat, pin_bears_at_mm=bears_, tongue_lifted_at_mm=lifted, spare_mm=round(spare, 2),
                                       could_sit_lower_mm=round((spare - PIN_FIRST) * rises, 2), leg_in_the_cover_mm=round(float(B.COVER_T - B.TIE_DEEP + bears_ * rises - (min(thick_) - Z1)), 2), pin_over_the_roof_mm=round(roof, 2),
                                       gap=gap, cover=kind, pushed_back={"by_mm": round(pushed[3], 2), "pin_bears_at_mm": pushed[1], "tongue_lifted_at_mm": pushed[2]})
    return out


@functools.cache
def leaning_pins(gap, fat, way=-1):
    """The pin's one leg, as far forward in the tie's hole as it goes, upright and leaning forward below, as a pull leans it: all that has room. way: 1 for back, as a push does."""
    near = block(XC, 150, XC + 40, DEPTH + 10, Z1 - 4, Z1 + 25)
    tie, pin, middle = printed_off("tie", B.tie(gap), fat) ^ near, printed_off("pin", B.pin(), fat) ^ near, Z1 + B.COVER_T - B.TIE_DEEP + B.PRONG[2] + B.PRONG[1] / 2
    out = []
    for lean in np.arange(0.0, 9.0, 0.5):
        m = pin.translate((0, -B.PIN_AT[1], -middle)).rotate((way * float(lean), 0, 0)).translate((0, B.PIN_AT[1], middle + 1.0))              # off the tongue, on which it sinks again
        free = [y for y in np.arange(-0.4, 0.41, 0.05) if ov(tie, m.translate((0, float(y), 0))) <= TOUCH]
        if free:
            m = m.translate((0, way * float(max(way * y for y in free)), 0))
            out.append(m.translate((0, 0, -last_free(0.0, 1.5, lambda d: ov(tie, m.translate((0, 0, -d))) > TOUCH))))
    return out


# ---------------------------------------------------------------- printing
def any_printer():
    """The divider, the feet, the handle and the tie of a column that tips, from a printer whose outlines are FAT off, either way."""
    jobs = [(check, fat) for fat in (FAT, -FAT) for check in (divider_goes, feet, handle_goes, pin_first)]
    with side_by_side() as pool:
        runs = [pool.submit(check, fat) for check, fat in jobs]
        return {f"{check.__name__}, {fat:+.1f}": r.result() for (check, fat), r in zip(jobs, runs)}


def prints():
    return printable(parts())


def frame_checks(tell=None) -> dict:
    """The frame, its divider, the base and the covers: raises AssertionError with the check's name and its numbers."""
    checks = (outside, looks, whole, closed, skin, mouth, divider_goes, seam_shut, catches_hold, divider_apart, stacks, tool_low, base_free, feet, foot_gives, foot_comes_out,
              covers_bear, handle_goes, handle_room, cover_swaps, tie_reaches, pin_first, any_printer, prints)
    return run({f.__name__: f for f in checks}, tell)
