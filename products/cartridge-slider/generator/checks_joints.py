"""The checks of what joins the frames: joints.py. Run them with checks.py.

Two frames on each other and side by side; and by checks_frame.py the same with a frame on its base and a cover on a frame. A seam is named by what is in it, SEAMS. From a printer
whose outlines are off frames stand as much further apart, or closer; a base and a cover print flat, so their faces in the seam stay, and what they have there moves along y too. Up to the clip what can move is moved: how far something goes before it touches says more than
that it touches after half a millimetre, and a clip goes along with what pushes it until it can't.
"""
import functools
import math

import numpy as np

import drawer as D
import frame as B
import front as F
import joints as J
import module as M
import rail as R
import tests as TP
from profiles import LAYER, LINE
from module import DEPTH, FIRST, OUT, T, XC, ov, sweep
from foam import stand_in_rounds                                  # after module, which says where these are
from geometry import JoinType, add, block, circle, ext, inside, rect, size
from checks_shared import (ACROSS, ALONG, BEARING, E_PETG, FAT, MU, OVER, PATCH, RUB, across, bears, last_free, need, pixel_stiffness, printable, printed_off,
                           run, solids, strain, thick)

PLAY = 0.5          # mm: so far at most a joint lets a frame go, at its worst corner
LOOSE = 4 * FAT     # and so much further up, or away from its neighbour, from a printer FAT thin, at a corner that tips by its lever more: the faces that lie
                    # on each other and the two that hold are four, all drawn in its layers, so a gap that a fat one can still close is as much wider from a thin one
TIGHT = 0.3         # mm: only at its last so much a frame may rub as it is pushed back
AIM = (0.3, 1.0)    # mm: a hand sets a frame down so far beside its place, and before or behind it, and the slots still take the tabs
BODY_ROOM = 0.05    # mm: and so much its body has in the neck at least, both sides together: more than nothing, from any printer
SNAP = 2.0          # %: what a clip's arms may bend
MUS = (0.2, MU, 0.4)         # frictions a click has to work at
CLIP_HOLDS, CLIP_N = 2.0, 60.0           # N: a clip stays in against so much at least, and comes out, and goes in, with no more
LIFT, PUSH = 200.0, 100.0    # N: a stack on its handle, on four tabs; a pull forward, on two clips
APART = 40.0        # N: a hand pulls two columns apart in front; each half of the clip between them holds it
BASE_OVER = 1.0     # a base's tabs have only not to break
UNEVEN = 1.5        # so many times over it still stands if one tab, or one barb, takes all that it can come to
FLAT_EDGE = 0.6     # mm: three layers: so thick are the clip's edges, and the T they hold
STRIPS = 15.0       # MPa: what tears two layers apart along each other (assumed, as in front.py's key)
BLADE = (5.0, 1.0, 12.0)     # mm: a flat screwdriver's, wide, thick, long
SHAFT, GRIP = (3.0, 100.0), (14.0, 100.0)                # its shaft and its handle: radius, long
SMALL = (10.0, 100.0)        # the handle of a small one: 20 mm thick, as those of 5 mm blades and less often are. Beside an open drawer the usual one of 28 touches a runner that stands furthest out, at a cover's right clip
COLUMNS = (-1, 0, 1)
TAKEN = 60.0        # mm: so far a clip comes straight forward before a hand takes it up


# ---------------------------------------------------------------- the frames, where they stand
@functools.cache
def frame(fat=0.0):
    return printed_off("frame", B.frame(), fat)


SEAMS = {"over": "a frame on a frame", "base": "a frame on its base", "cover": "a cover on a frame", "beside": "two frames"}


@functools.cache
def pair(seam, fat=0.0):
    """What a seam joins, where it stands: the lower one, or the left one, where the lowest frame is drawn, so its roof is a base's top; and the other one."""
    if seam == "beside":
        return frame(fat), beside(frame(fat), fat)
    if seam == "base":                                               # the frame's own underside is what a fat printer lowers
        return printed_off("base", B.base(), fat).translate((0, 0, OUT[2])), frame(fat).translate((0, 0, OUT[2] + fat))
    return frame(fat), above(frame(fat), fat) if seam == "over" else printed_off("cover-plain", B.cover("plain"), fat).translate((0, 0, fat))


def seam_at(seam, fat):
    """How high the seam is over where it is drawn."""
    return 0.0 if seam == "base" else fat


def above(m, fat=0.0, frames=1):
    return m.translate((0, 0, frames * (OUT[2] + 2 * fat)))


def beside(m, fat=0.0, frames=1):
    return m.translate((frames * (OUT[0] + 2 * fat), 0, 0))


def forward(m, by):
    return m.translate((0, -by, 0))


@functools.cache
def clip(pressed=0.0, fat=0.0):
    """One on its seam, as joints.py draws it."""
    return printed_off("clip", J.flat_clip(pressed), fat)


@functools.cache
def rooms(seam, fat=0.0):
    """The two frames' halves of a clip's surroundings, on its seam: what of both is near it. The first is the lower one, or the left one."""
    near = block(-12, -1, 12, 34, -4, 4)
    first, second = pair(seam, fat)
    if seam != "beside":
        return tuple(m.translate((J.CLIP_AT - XC, 0, -J.Z1 - seam_at(seam, fat))) ^ near for m in (first, second))
    return tuple(m.translate((-J.X1 - fat, 0, -J.Z0 - J.CLIP_UP)).rotate((0, -90, 0)) ^ near for m in (first, second))


# ---------------------------------------------------------------- a frame goes on another
@functools.cache
def stops(fat=0.0, seam="over"):
    """How far back a frame goes on the one under it, from where it is drawn: + further back."""
    low, high = pair(seam, fat)
    return last_free(-2.0, 1.0, lambda y: ov(low, high.translate((0, y, 0))) > RUB)


def hooks_in(fat=0.0, seam="over"):
    """Straight down HOOK_IN too far forward, then back: nothing touches but at its last TIGHT. And it may be set down so far off."""
    (low, high), end = pair(seam, fat), stops(fat, seam)
    start = forward(high, J.HOOK_IN)
    down = sweep(low, start, (0, 0, 1), 10, 1.0)
    back = sweep(low, start, (0, 1, 0), J.HOOK_IN + min(end, 0.0), 1.0)
    aim = {how: last_free(0.0, 4.0, lambda d: ov(low, start.translate(tuple(d * v for v in way))) > RUB)
           for how, way in (("aside", (1, 0, 0)), ("before", (0, -1, 0)), ("behind", (0, 1, 0)))}
    return need(max(down, back) <= RUB and end >= -TIGHT and aim["aside"] >= AIM[0] - 2 * max(fat, 0) and min(aim["before"], aim["behind"]) >= AIM[1],
                down_mm3=down, back_mm3=back, stops_at_mm=end, set_down_off_by_mm=aim)


def lines_up():
    """Pushed back until it stops, its front is where the lower one's is: from any printer."""
    out = {f"{fat:+.1f}": stops(fat) for fat in (0.0, FAT, -FAT)}
    return need(max(map(abs, out.values())) <= PLAY, further_back_mm=out)


# ---------------------------------------------------------------- the clip goes in, and stays
def least_press(seam, out, fat=0.0, aside=0.0):
    """How far a clip's arms have to be pressed in, pulled out so far: nothing of it touches then. The second frame may stand so far aside; the clip goes between."""
    a, b = rooms(seam, fat)
    still = a + b.translate((aside, 0, 0))
    for pressed in np.arange(0, 3.01, 0.05):
        if ov(still, forward(clip(round(float(pressed), 2), fat), out).translate((aside / 2, 0, 0))) <= RUB:
            return round(float(pressed), 2)
    return math.inf


@functools.cache
def rests(seam, fat=0.0, aside=0.0):
    """Where a clip stays once it is in: (how far its arms are pressed in, how far forward it lies). Its arms spring out as far as they can."""
    return min((least_press(seam, float(out), fat, aside), abs(round(float(out), 2)), round(float(out), 2)) for out in np.arange(-0.3, 0.61, 0.05))[::2]


def spring(fat=0.0):
    """An arm: (N that press its barb in by a millimetre, %, what a millimetre bends it, mm, how long its lever is). Its thickness is measured."""
    at, root = J.SHOULDER + J.LEAN * (J.OUT_U - J.POCKET_U), J.BODY + 1.0            # where its corner's bevel ends it is thinnest
    x0, _, x1, _ = (clip(0.0, fat).slice(0.0) ^ rect(2, 14, 9, 14.1)).bounds()
    thick_, step = x1 - x0, 0.05
    curved = float(J.bends(root + step)[1] - J.bends(root)[1]) / step
    return E_PETG * 2 * J.HALF * thick_ ** 3 / 12 * curved / (at - root), curved * thick_ / 2 * 100, at - root


def comes_with(mu, fat=0.0):
    """N that pull a clip out against its two shoulders: at each barb the pull presses its leaning front on the frame, and what that has inward, less the
    friction, has to bend the arm. The bend itself turns the front further in, which helps, and is left out."""
    k, _, _ = spring(fat)
    inward = (J.LEAN - mu) / (1 + mu * J.LEAN)
    return 2 * k * (J.OUT_U - J.POCKET_U + 2 * fat) / inward if inward > 0 else math.inf


def goes_with(mu, fat=0.0):
    """And N that push it in: its barbs' 45 degree slopes on the pocket's front corners. The push also turns an arm outward about its root: counted."""
    k, _, lever = spring(fat)
    push = (1 + mu) / (1 - mu)                                       # along y, of 1 inward
    aside = J.OUT_U - sum(J.ARM) / 2
    left = 1 - push * aside / lever * 1.5
    return 2 * k * (J.OUT_U - J.POCKET_U + 2 * fat) * push / left if left > 0 else math.inf


@functools.cache
def aside(fat=0.0, seam="over"):
    """How far to a side a frame can lie on the one under it: its tabs stop it."""
    low, high = pair(seam, fat)
    return min(last_free(0.0, 3.0, lambda d: ov(low, high.translate((s * d, 0, 0))) > RUB) for s in (1, -1))


def clip_goes(fat=0.0, seams=("over", "beside")):
    """From the front, straight in: at every step its arms are bent as little as lets it through, and no more than SNAP. Then they spring out
    over the last two millimetres, and draw it home: the click. Out of the same way it comes with a pull that a friction from 0.2 to 0.4 doesn't lock. In both seams,
    also where the one frame lies as far aside on the other as it can; and there its body, which can't give way, has room in the neck."""
    out, (_, percent, _) = {}, spring(fat)
    for seam in seams:
        play = aside(fat, seam if seam != "beside" else "over")
        for where, off in (("", 0.0), (", aside", play), (", aside the other way", -play)):
            ways = [*np.arange(0.0, 2.0, 0.1), *np.arange(2.0, 30.0, 1.0)]
            pressed = {round(float(way), 1): least_press(seam, float(way), fat, off) for way in ways}
            rest, at = rests(seam, fat, off)
            pressed = {way: p for way, p in pressed.items() if way >= at}
            most = max(pressed.values())
            clicks = round(next(way for way, p in sorted(pressed.items()) if p >= most - 0.1) - at, 2)
            a, b = rooms(seam, fat)
            free = 18 - ((a.slice(-0.1) + b.translate((off, 0, 0)).slice(0.1)) ^ rect(-9, 2, 9, 2.1)).area() / 0.1
            body = (clip(0.0, fat).slice(-0.1) ^ rect(-9, 2, 9, 2.1)).area() / 0.1
            out[seam + where] = need(most * percent <= SNAP and most - rest >= 1.0 and clicks <= 2.0 and free - body >= BODY_ROOM, seam=seam + where, pressed_mm=most,
                                     strain_pct=round(most * percent, 2), pressed_at_rest_mm=rest, clicks_over_mm=clicks, body_has_mm=round(free - body, 2))
    pull, push = ({mu: round(n(mu, fat), 1) for mu in MUS} for n in (comes_with, goes_with))
    return need(min(pull.values()) >= CLIP_HOLDS and max(*pull.values(), *push.values()) <= CLIP_N, **out, pull_out_n=pull, push_in_n=push)


def screwdriver(seam, out, slant, fat=0.0, back=0.0, handle=GRIP):
    """A flat one in a seam, slanting so many degrees to the front: one side of its blade against the pocket's corner, its tip half a millimetre behind the
    post's corner of a clip that is out so far; and drawn back along itself."""
    wide, thick_, long = BLADE
    (r, shaft), (grip, handle) = SHAFT, handle
    m = block(-wide, -long, 0, 0, -thick_ / 2, thick_ / 2)
    m += (ext(circle(r), 0, shaft) + ext(circle(grip), shaft, shaft + handle)).rotate((90, 0, 0)).translate((-wide / 2, -long, 0))
    a = math.radians(slant)
    along, side = np.array([math.cos(a), math.sin(a)]), np.array([math.sin(a), -math.cos(a)])
    corner = np.array([-J.POCKET_U + fat, 0.0])
    post = np.array([J.POST[0] - fat, J.POST[1] - out + fat])
    at = corner + side * (wide + 0.02) + along * ((post - corner) @ along + 0.5 - back)
    return J.in_seam(m.rotate((0, 0, slant - 90)).translate((*at, (J.DEEP + fat) / 2)), "beside" if seam == "beside" else "over")


@functools.cache
def pries(seam, fat=0.0):
    """How the screwdriver has to slant for a clip that is out so far, at least: {mm out: degrees}. When it falls all the way, a handle pushed back toward the
    wall drives the clip out, for a clip further in would be in the blade's way."""
    a, b = rooms(seam, fat)
    out = {}
    for way in np.arange(0.0, 2.21, 0.2):
        way = round(float(way), 1)
        c = forward(clip(least_press(seam, way, fat), fat), way) + a + b
        out[way] = next((s for s in np.arange(25.0, 60.0, 0.5) if ov(c, flat_in(seam, screwdriver(seam, way, s, fat))) <= RUB), math.inf)
    return out


def flat_in(seam, m):
    """What stands in a seam laid flat, as rooms() are."""
    if seam != "beside":
        return m.translate((J.CLIP_AT - XC, 0, -J.Z1))
    return m.translate((-J.X1, 0, -J.Z0 - J.CLIP_UP)).rotate((0, -90, 0))


def fronts(drop, bay="small"):
    """Shut knob fronts with their knobs in three columns of two frames, but those that are taken out: (column, frame, drawer)."""
    front = add([F.knob_front(bay, "hexagons"), F.knob(bay, 0), F.knob_bar(bay, 0)])
    return add([in_bay(front, *at) for at in ((c, f, k) for c in COLUMNS for f in (0, 1) for k in range(M.BAYS[bay].drawers)) if at not in drop])


def in_bay(m, column, frame_, drawer):
    """What is drawn in the lowest frame's lower place, in another."""
    return beside(above(m.translate((0, 0, drawer * M.DRAWER_STEP)), frames=frame_), frames=column)


def pried(fat=0.0, seams=("over", "beside")):
    """That it does so in both seams from any printer."""
    slants = {seam: list(pries(seam, fat).values()) for seam in seams}
    return need(all(b < a for s in slants.values() for a, b in zip(s, s[1:])), slants={k: [float(s[0]), float(s[-1])] for k, s in slants.items()})


def tool():
    """A 5 mm screwdriver goes in slanting beside the clip's post and drives the clip out over its click: the handle has only to go back toward the wall, and
    touches nothing on the way. Only the two drawers at the clip are out; those of the columns beside are shut, with their knobs."""
    wall = add([beside(above(frame(), frames=f), frames=c) for c in COLUMNS for f in (0, 1)])
    seams = {"over": [(0, 0, 1), (0, 1, 0)], "beside": [(0, 0, 0), (1, 0, 0)]}
    out = {}
    for seam, drop in seams.items():
        still, slants = wall + fronts(drop), pries(seam)
        falls = all(b < a for a, b in zip(slants.values(), list(slants.values())[1:]))
        enters = max(ov(still + J.in_seam(clip(), seam), screwdriver(seam, 0.0, slants[0.0], back=back)) for back in np.arange(0, 20, 1.0))
        turns_ = max(ov(still, screwdriver(seam, way, s)) for way, s in slants.items())
        out[seam] = need(falls and max(enters, turns_) <= RUB, drawers_out=len(drop), enters_mm3=enters, turns_mm3=turns_, slants={k: float(v) for k, v in slants.items()})
    return out


@functools.cache
def open_drawer(bay, out, runner):
    """All of a full drawer with a knob front, its knob free, pulled out so far, and its runners so far: with the bay's rounds that stand highest."""
    cal = max((c for c in map(M.caliber, M.CALIBERS) if c.bay == bay), key=lambda c: c.floor + c.oal)
    rides = [D.tray(cal, False), D.deck(cal), D.cassette(bay), D.cassette_lid(bay), F.card(cal, "knob"), stand_in_rounds({"rim": cal.rim, "oal": cal.oal}, cal.holes, cal.floor), *F.on_tray(bay, "knob", turn=90).values()]
    return forward(add(rides), out) + add([m for s in ("left", "right") for m in (R.runner_at(s, runner), R.runner_stop_at(s, runner))])


def carried_free(opened=FIRST):
    """To carry a column its clips come out with full drawers with knob fronts standing open at them, no further than their first stop: the one between two neighbours with the two drawers beside it, a cover's two with the drawer under
    it. A small screwdriver goes in as in tool() and drives the clip over its click, and the clip comes forward out of the seam: all the way nothing touches anything, wherever the runners are. With those drawers shut the fronts are in the
    way of both. Every other drawer is shut, and its knob locked."""
    stands = [B.base(), B.foot("left"), B.foot("right"), frame(), above(frame()), above(B.cover("plain"))]
    wall, out = add([beside(add(stands), frames=c) for c in COLUMNS]), {}
    for bay, b in M.BAYS.items():
        for seam, at in (("beside", [(0, 0, 0), (1, 0, 0)]), ("cover", [(0, 1, b.drawers - 1)])):
            slants, places = pries(seam), [(0, 0, 0)] if seam == "beside" else [(0, 0, OUT[2]), (2 * J.CLIP_AT, 0, OUT[2])]
            ways = {"tool": [screwdriver(seam, 0.0, slants[0.0], back=back, handle=SMALL) for back in np.arange(0, 20, 2.0)] + [screwdriver(seam, way, slant, handle=SMALL) for way, slant in slants.items()],
                    "clip": [J.in_seam(forward(clip(least_press(seam, float(way)) if way <= J.END else 0.0), float(way)), "beside" if seam == "beside" else "over") for way in [*np.arange(0.0, 2.0, 0.2), *np.arange(2.0, TAKEN + 1, 2.0)]]}
            most = {}
            for name, stills in (("open", [(opened, runner) for runner in R.runner_range(opened)]), ("shut", [(0.0, 0.0)])):
                for drawer, runner in stills:
                    still = wall + fronts(at, bay) + add([in_bay(open_drawer(bay, drawer, runner), *one) for one in at])
                    for what, ms in ways.items():
                        most[f"{what}, {name}"] = max(most.get(f"{what}, {name}", 0.0), *(ov(still, m.translate(p)) for m in ms for p in places))
            out[f"{bay}, {seam}"] = need(max(most["tool, open"], most["clip, open"]) <= RUB and min(most["tool, shut"], most["clip, shut"]) > 10, bay=bay, seam=seam, drawers_open=len(at), open_to=opened, touch_mm3=most)
    return out


# ---------------------------------------------------------------- what they hold
def lets_go(seam, way, fat=0.0):
    """How far the second frame can go along way before the clip, which goes along as far as it can, touches both: no further is looked than 1.5 mm. Across its
    arms only its body counts: they give way."""
    a, b = rooms(seam, fat)
    pressed, at = rests(seam, fat)
    c = forward(clip(pressed, fat), at)
    if way[0]:
        c ^= block(-20, -5, 20, J.BODY - 0.2, -5, 5)

    def touches(d):
        moved = b.translate(tuple(d * v for v in way))
        return min(ov(c.translate(tuple(d * v * s for v in way)), a) + ov(c.translate(tuple(d * v * s for v in way)), moved) for s in np.linspace(-0.25, 1.25, 31)) > RUB
    return last_free(0.0, 1.5, touches)


def turns(fat=0.0, seam="over"):
    """How far a corner of the upper frame goes, turned about the opposite edge, before the tabs stop it: upright to either side, and tipped up on each
    side and end. It stands as far forward as its clips let it, clear of the tabs' front ends."""
    low, high = pair(seam, fat)
    high, seam, out = forward(high, lets_go(seam, (0, -1, 0), fat) - stops(fat, seam)), J.Z1 + seam_at(seam, fat), {}
    for how, axis, at, arm in (("right corner, turned", 2, (J.X0, 0, 0), OUT[0]), ("back, turned", 2, (J.X0, 0, 0), DEPTH), ("front, turned", 2, (J.X0, DEPTH, 0), DEPTH),
                               ("front, tipped up", 0, (0, DEPTH, seam), DEPTH), ("back, tipped up", 0, (0, 0, seam), DEPTH),
                               ("right side, tipped up", 1, (J.X0, 0, seam), OUT[0]), ("left side, tipped up", 1, (J.X1, 0, seam), OUT[0])):
        def touches(d, sign):
            angle = np.zeros(3)
            angle[axis] = sign * math.degrees(d / arm)
            return ov(low, high.translate(tuple(-v for v in at)).rotate(tuple(angle)).translate(at)) > RUB
        up = {"front, tipped up": (-1,), "back, tipped up": (1,), "right side, tipped up": (-1,), "left side, tipped up": (1,)}
        out[how] = max(last_free(0.0, 3.0, functools.partial(touches, sign=s)) for s in up.get(how, (1, -1)))
    return out


def held(fat=0.0, seam="over"):
    """How far a frame that is joined to the one under it can go, any way: aside and up by its tabs alone, also where it lies aside in them; forward by its
    clips, which go along until they stop. And how far one beside another, by one clip alone. LOOSE more where a thin printer's four faces add up:
    with a base or a cover, which lie flat as the clip does, that is forward too."""
    low, high = pair(seam, fat)

    def goes(way, at=(0, 0, 0)):
        return last_free(0.0, 3.0, lambda d: ov(low, high.translate(tuple(p + d * v for p, v in zip(at, way)))) > RUB)
    aside = goes((1, 0, 0)), goes((-1, 0, 0))
    slips = lets_go(seam, (0, -1, 0), fat)
    over = {"right": aside[0], "left": aside[1], "back": goes((0, 1, 0)), "forward": slips, "up": goes((0, 0, 1)),
            "up, from aside": goes((0, 0, 1), (max(aside[0] - 0.01, 0), 0, 0)), "up, from forward": goes((0, 0, 1), (0, -slips, 0))} | turns(fat, seam)
    next_to = {} if seam != "over" else {"apart": lets_go("beside", (0, 0, 1), fat), "up": lets_go("beside", (-1, 0, 0), fat), "down": lets_go("beside", (1, 0, 0), fat),
               "forward": lets_go("beside", (0, -1, 0), fat), "back": lets_go("beside", (0, 1, 0), fat)}
    if next_to:
        next_to["fronts apart, turned"] = round(next_to["apart"] * DEPTH / (DEPTH - J.TEE_Y[0]), 2)
    loose = {k for k in over if "up" in k} | {"apart", "up", "down", "fronts apart, turned"} | ({"forward"} if seam != "over" else set())
    lever = DEPTH / (J.TAB_Y[1] + J.TAB_L - J.TAB_H)                 # tipped about its front edge a frame's back goes further than its tabs

    def limit(k):
        return PLAY + 1e-9 + (LOOSE * (lever if "tipped" in k else 1) if fat < 0 and k in loose else 0)
    bad = {k: v for where in (over, next_to) for k, v in where.items() if v > limit(k)}
    return need(not bad, too_far=bad, over_mm=over, beside_mm=next_to)


def stands_back(seam, fat=0.0):
    """How far behind both parts' edges a clip's front end rests, mm: below 0 it stands out."""
    pressed, at = rests(seam, fat)
    edges = [m.bounding_box()[1] + y for m, y in zip(pair(seam, fat), (0.0, stops(fat, seam)))]
    return round(forward(clip(pressed, fat), at).bounding_box()[1] - max(edges), 2)


def never_slips():
    """What pulls two frames apart along y goes straight through each barb, from its back to its front: some of the one lies behind the other along the push.
    The faces are nearly parallel. What they lean apart, and what the arm's bend at rest turns them by, would squeeze a barb inward: the friction on
    both holds more than that, the least of MUS too."""
    b = clip()
    level = b.slice(0.1) ^ rect(J.BARB_IN, J.SHOULDER - 2, 10, J.END + 1)
    pts = np.concatenate([np.asarray(p) for p in level.to_polygons()])
    a, z = rooms("over")
    fronts_, backs = [], []
    for u in np.arange(J.BARB_IN + 0.05, J.OUT_U, 0.05):                                # the lower one's shoulder, the upper one's back wall
        s, w = (m.slice(n) ^ rect(u, J.SHOULDER - 3, u + 0.01, J.END + 1) for m, n in ((a, -0.1), (z, 0.1)))
        s = [p.bounds() for p in s.decompose() if p.bounds()[1] < J.SHOULDER - 2.9]
        w = [p.bounds() for p in w.decompose() if p.bounds()[3] > J.END + 0.9]
        if u > J.POCKET_U and u < J.OUT_U:
            fronts_.append((u, s[0][3]))
        if u < J.tip_u():
            backs.append((u, w[0][1]))
    lean = [math.degrees(math.atan(np.polyfit(*np.array(p).T, 1)[0])) for p in (fronts_, backs)]
    push = math.tan(math.radians(sum(lean) / 2))
    across_ = [np.array([u + v * push for u, v in p]) for p in (fronts_, backs)]         # along the push this stays the same
    shared = min(across_[0].max(), across_[1].max()) - max(across_[0].min(), across_[1].min())
    turned = max(math.degrees(rests(s, f)[0] * J.bends(J.END)[1]) for s in ("over", "beside") for f in (0.0, FAT, -FAT))
    safe = 2 * math.degrees(math.atan(min(MUS))) - (lean[0] - lean[1]) - turned
    return need(len(pts) and shared >= 1.0 and safe >= 5.0, faces_lean_degrees=[round(v, 1) for v in lean], straight_through_mm=round(float(shared), 2),
                arm_turns_it_degrees=round(turned, 1), friction_to_spare_degrees=round(safe, 1))


def slides_out():
    """A column between two others, both side clips out, comes forward by its whole depth: two frames high, with its clips over each other and all fronts shut."""
    def column(c):
        ms = [above(frame(), frames=f) for f in (0, 1)] + [J.clip_at("over", k) for k in (0, 1)]
        return beside(add(ms + [above(F.knob_front("tall", "hexagons"), frames=f) for f in (0, 1)]), frames=c)
    still, moves = column(-1) + column(1), column(0)
    most = sweep(still, moves, (0, -1, 0), DEPTH)
    wide = moves.bounding_box()
    return need(most <= 0.0 and wide[3] - wide[0] <= OUT[0] + 1e-6, overlap_mm3=most, wide_mm=round(wide[3] - wide[0], 3))


# ---------------------------------------------------------------- what they leave of a frame
def clip_shallow():
    """At the frame's front: how deep the clips' room is in its edge, and what of the edge stays flat between it and the widest lead-in at the bay. All that
    the cord lies on is whole. And nothing of a clip stands out in front, where a shut front is."""
    edge = across(frame(), 0.01)                                 # it is round (B.SOFT): so deep is meant from the frame's sides
    outer = edge.hull()
    gaps = [g.bounds() for g in (outer - edge).decompose() if g.bounds()[2] - g.bounds()[0] < 90]
    deep = [min(b[2] - J.X0, J.X1 - b[0], b[3] - J.Z0, J.Z1 - b[1]) for b in gaps]
    need(deep, rooms=0)
    flat = T - M.LEAD - max(deep)

    cord = F.round_the_mouth("tall", M.LEAD + F.FLAT, F.CORD_R + M.LEAD + F.FLAT - F.CORD_AT) - rect(J.X0 + T - M.LEAD, J.Z0 + T - M.LEAD, J.X1 - T + M.LEAD, J.Z1 - T + M.LEAD)
    missing = (cord - edge).area()
    clips = [J.clip_at("over", 0), J.clip_at("over", 1), J.clip_at("beside")]
    behind = min(m.bounding_box()[1] for m in clips)
    shut = [F.knob_front("tall", "hexagons"), F.pull_front("tall")]
    near = min(m.min_gap(f, 5.0) for m in clips for f in shut)
    return need(len(deep) == 6 and max(deep) <= 1.6 + 1e-6 and flat >= 2.0 and missing < 1e-3 and behind >= 0 and near > 0, deep_mm=round(max(deep), 2), rooms=len(deep),
                flat_mm=round(flat, 2), cord_lies_over_air_mm2=round(missing, 3), clip_behind_the_edge_mm=round(behind, 2), to_a_shut_front_mm=round(near, 2))


def through(name, m, least, h=0.1):
    """The thinnest a part is through its layers, as it prints: thick() only looks along them. In columns h apart: every run of layers that is less than least, with
    room for a line's width square. Slopes run out thin, but narrow."""
    m = M.printed(name, m)
    x, y, z = size(m)
    layers = [m.slice((k + 0.5) * LAYER) for k in range(round(z / LAYER))]
    xs, ys = np.arange(h / 2, x, h), np.arange(h / 2, y, h)
    grid = np.stack(np.meshgrid(xs, ys, indexing="ij"), -1).reshape(-1, 2)
    full = np.array([inside(cs, grid).reshape(len(xs), len(ys)) for cs in layers] + [np.zeros((len(xs), len(ys)), bool)])
    run_, thin, k = np.zeros(full.shape[1:], int), [], math.ceil(LINE / h)
    for at, layer in enumerate(full):
        short = ~layer & (run_ > 0) & (run_ * LAYER < least - 1e-6)
        if short.any():
            found = np.lib.stride_tricks.sliding_window_view(short, (k, k)).all((2, 3))
            thin += [(round(float(run_[a, b] * LAYER), 2), round(at * LAYER, 1), round(float(xs[a]), 1), round(float(ys[b]), 1)) for a, b in np.argwhere(found)]
        run_ = np.where(layer, run_ + 1, 0)
    return need(not thin, part=name, thin_z_x_y=sorted(thin)[:4], thin=len(thin))


def walls():
    """No wall under M.SKIN, no gap too narrow, in the clip and the two corners; what is left between the bay and all that is cut from outside; and nothing thin
    through the layers either: the clip's edges and the T, only they, are FLAT_EDGE."""
    bay = block(J.X0 + T, 0, J.X1 - T, DEPTH - M.BACK, J.Z0 + T, J.Z1 - T) + add([TP.R.grooves(k) for k in (0, 1)])
    left = {name: round(bay.min_gap(cut ^ block(-50, 0, 150, DEPTH, -50, 150), 9.0), 2)
            for name, cut in (("slots", J.slots()), ("clips over", J.clip_room("over")), ("clip beside", J.clip_room("beside")))}
    through("clip", clip(), FLAT_EDGE)
    near = block(-1.5, J.TEE_Y[0] - 0.5, 1.5, J.BODY + 1, -J.DEEP, J.DEEP)           # the T's place, filled: a frame's thin edges are measured by edges_bear()
    ts = add([J.in_seam(near, "over"), J.in_seam(near, "beside").translate((-OUT[0], 0, OUT[2]))])
    corners = {name: m + (ts ^ (block(J.X0, 0, 60, 60, -50, J.Z1) if name == "corner-low" else block(J.X0, 0, 60, 60, J.Z1, 200))) for name, m in TP.clip_test().items()}
    for name, m in corners.items():
        through(name, m, M.SKIN, 0.2)
    return need(min(left.values()) >= M.SKIN, left_to_the_bay_mm=left) | thick({"clip": clip(), **corners})


# ---------------------------------------------------------------- strength
def filled(cs, how, flat):
    """What of a section is walls and solid layers as it prints, the rest is infill. Of what stands on its back the walls run along this section, so they follow its outline; of what lies flat
    they stand to both sides of it, and the solid layers lie on top and below, where a top goes on under a wall."""
    if not flat:
        return cs - cs.offset(-how.wall, JoinType.Miter)
    moved = [cs.translate(way) for way in ((how.wall, 0), (-how.wall, 0), (0, -how.faces[0]), (0, how.faces[1]))]
    out = cs - (moved[0] ^ moved[1] ^ moved[2] ^ moved[3])
    for by in np.linspace(-how.wall, how.wall, 7):
        out += (cs - moved[2]).translate((by, 0)) ^ cs
    return out


@functools.cache
def lifted(seam="over", h=0.2):
    """A tab in its slot, lifted, seen along y: the slices of what a seam joins at the tab's middle, in pixels h wide, from the side wall to the middle of the bay.
    The lower wall is held. A frame is pulled up by its own wall; a cover from its middle, where the handle stands: so that end is moved up, straight, and only what is near the tab is looked at,
    for further in the load spreads along the cover (checks_frame.py bends it). The lips press on the tab's edges where they
    only push. So the plastic itself says how much of the lift goes over the outer lip and how much over the inner one. Every slice is taken to carry its own share: what lies before
    and behind the tab would help. Filled as it prints: walls and solid layers, and between them the infill, as stiff as its density squared; the walls are what counts for the stress.
    A base needs three walls for this, as a frame has: with two, a tab's neck has a third less. (PrusaSlicer fills so small a neck whole; other slicers don't, so it isn't counted.)
    Per newton a millimetre of tab: {"outer": its share, "tab" and "slot": the hardest pull, MPa, and of it what goes straight up: "..., up"; "um": what the joint gives}."""
    y, (high, wide) = J.TAB_Y[1] + 6, (10.0, 14.0 if seam == "cover" else 40.0)
    names = "base" if seam == "base" else "frame", "cover-handle" if seam == "cover" else "frame"
    low, up = pair(seam)
    if seam == "cover":
        up = B.cover("handle")
    low, up = across(low, y), across(up.translate((0, 0, J.HANG)), y)
    face = J.Z1 + J.LIP + J.HANG                                     # where they meet: between two rows of pixels
    nx, nz = round(wide / h), round(2 * high / h)
    x0, z0 = J.X0, face - nz // 2 * h
    xs, zs = np.meshgrid(x0 + (np.arange(nx) + 0.5) * h, z0 + (np.arange(nz) + 0.5) * h, indexing="ij")
    full = [inside(cs, np.c_[xs.ravel(), zs.ravel()]).reshape(nx, nz) for cs in (low, up)]
    hows = [M.prints_as(name).profile for name in names]
    walls_ = [inside(filled(cs, how, name != "frame"), np.c_[xs.ravel(), zs.ravel()]).reshape(nx, nz) for cs, how, name in zip((low, up), hows, names)]
    solid = [np.where(w, 1.0, (how.infill / 100) ** 2) for w, how in zip(walls_, hows)]
    stiff, elastic = pixel_stiffness(E_PETG)
    n = 4 * (nz + 1)                                                 # unknowns in a column of corners: both parts', x and z

    def at(part, row, way):
        return 2 * (part * (nz + 1) + row) + way
    own, link = np.zeros((nx + 1, n, n)), np.zeros((nx, n, n))
    for part, has in enumerate(full):
        for i in range(nx):
            j = np.flatnonzero(has[i])
            to, e = np.stack([at(part, j, 0), at(part, j, 1), at(part, j + 1, 0), at(part, j + 1, 1)], 1), solid[part][i, j]
            left, right = [0, 1, 6, 7], [2, 3, 4, 5]
            for p in range(4):
                for q in range(4):
                    np.add.at(own[i], (to[:, p], to[:, q]), stiff[left[p], left[q]] * e)
                    np.add.at(own[i + 1], (to[:, p], to[:, q]), stiff[right[p], right[q]] * e)
                    np.add.at(link[i], (to[:, p], to[:, q]), stiff[left[p], right[q]] * e)
    push, hard = np.zeros((nx + 1, n)), 1e8
    for i in range(nx + 1):                                          # the lower wall held, the upper one moved up by 1; at the bay's middle nothing goes aside
        for part, row, to in ((0, 0, 0.0),) if seam == "cover" else ((0, 0, 0.0), (1, nz, 1.0)):
            for way in (0, 1):
                own[i][at(part, row, way), at(part, row, way)] += hard
                push[i][at(part, row, way)] += hard * to * way
        if i == nx:
            for k in (at(part, row, 0) for part in (0, 1) for row in range(nz + 1)):
                own[i][k, k] += hard
            for k in (at(1, row, 1) for row in range(nz + 1) if seam == "cover"):
                own[i][k, k] += hard
                push[i][k] += hard
        empty = np.flatnonzero(np.abs(np.diag(own[i])) < 1e-9)
        own[i][empty, empty] = 1.0
    row = nz // 2
    meet = [i for i in range(nx + 1) if any(full[1][k, row - 1] and full[0][k, row] for k in (i - 1, i) if 0 <= k < nx)]
    while True:
        a = own.copy()
        lip, edge = at(1, row, 1), at(0, row, 1)
        for i in meet:
            for p, q, s in ((lip, lip, 1), (edge, edge, 1), (lip, edge, -1), (edge, lip, -1)):
                a[i][p, q] += s * 1e7
        r, back = push.copy(), []
        for i in range(nx):                                          # column by column to the right, and back
            w = np.linalg.solve(a[i], np.c_[link[i], r[i]])
            back.append(w)
            a[i + 1] -= link[i].T @ w[:, :-1]
            r[i + 1] -= link[i].T @ w[:, -1]
        u = [np.linalg.solve(a[nx], r[nx])]
        for w in reversed(back):
            u.append(w[:, -1] - w[:, :-1] @ u[-1])
        u = np.array(u[::-1])
        press = {i: 1e7 * (u[i][lip] - u[i][edge]) for i in meet}
        if min(press.values()) >= 0:
            break
        meet = [i for i in meet if press[i] >= 0]
    total, out = sum(press.values()), {}
    for part, name in enumerate(("tab", "slot")):
        i, j = np.nonzero(full[part] & walls_[part])
        ways = np.stack([u[i + p, at(part, j + q, way)] for p, q in ((0, 0), (1, 0), (1, 1), (0, 1)) for way in (0, 1)], 1) / total / h
        s = ways @ strain(0, 0).T @ elastic.T
        k = round(PATCH / h)
        for what, pull in ((name, (s[:, 0] + s[:, 1]) / 2 + np.hypot((s[:, 0] - s[:, 1]) / 2, s[:, 2])), (name + ", up", s[:, 1])):
            most = np.full(full[part].shape, np.nan)
            most[i, j] = pull
            most = np.lib.stride_tricks.sliding_window_view(most, (k, k)).mean((2, 3))
            out[what] = float(np.nanmax(most))
    middle = J.X0 + J.TAB_X
    return out | {"outer": sum(v for i, v in press.items() if x0 + i * h < middle) / total, "um": 1000 / total}


@functools.cache
def bearing_faces():
    """How much of a slot's lips lies under a tab's edges, hanging: {"outer", "inner"} mm2, and how long along y. As drawn, and aside as far as the slopes under
    the edges let a hanging frame lie."""
    low, high = frame(), above(frame())

    def hung(aside):
        return high.translate((aside, 0, J.HANG - 0.001))
    far = last_free(0.0, 1.0, lambda d: ov(low, hung(-d)) > 1e-4)
    out = {}
    for where, aside in (("drawn", 0.0), ("aside", -far)):
        met = low ^ hung(aside).translate((0, 0, 0.051)) ^ block(J.X0, J.TAB_Y[1] - 5, J.X0 + 2 * J.TAB_X, DEPTH, J.Z1 + J.LIP, J.Z1 + 5)
        flat = met.slice(J.Z1 + J.LIP + J.HANG + 0.025)
        middle = J.X0 + J.TAB_X
        halves = [flat ^ rect(J.X0, 0, middle, DEPTH), flat ^ rect(middle, 0, J.X0 + 20, DEPTH)]
        b = flat.bounds()
        out[where] = [h.area() for h in halves] + [b[3] - b[1]]
    return out, far


def tab_shares():
    """N on a back tab and on a front one: a lever's two ends about the handle."""
    long = bearing_faces()[0]["drawn"][2]
    front, back = (y + long / 2 for y in J.TAB_Y)
    return {"back": LIFT / 2 * (B.HANDLE_Y - front) / (back - front), "front": LIFT / 2 * (back - B.HANDLE_Y) / (back - front)}


def tabs_bear():
    """LIFT, up at the handle. How the four tabs share it their stiffness has no say in: the front pair and the back pair are a lever's two ends, and each side
    takes half. The back ones take more. Within a tab the two lips share as they give (lifted()). One tab alone can come to half of all, where the frames
    are warped or a tab is lower: then it bears on that and the one across from it. A base's tabs, across their layers, are told: when a wall is carried they
    hold nothing but the base."""
    (faces, far), share, joint, base = bearing_faces(), tab_shares(), lifted(), lifted("base")
    long = faces["drawn"][2]
    out = {"on_a_tab_n": {k: round(v, 1) for k, v in share.items()}, "outer_lip_takes": round(float(joint["outer"]), 2),
           "gives_mm": round(float(share["back"] / long * joint["um"] / 1000), 3),
           "edge_mm2": [round(v, 1) for v in faces["drawn"][:2]], "edge_if_aside_mm2": [round(v, 1) for v in faces["aside"][:2]], "aside_mm": far}
    for how, n, over in (("back", share["back"], OVER), ("one takes half", LIFT / 2, UNEVEN)):
        def side(where):                                            # the lip that bears hardest; aside the outer one has less under it
            outer = joint["outer"]
            return max(n * outer / faces[where][0], n * (1 - outer) / faces[where][1])
        out[how] = {"edges": bears("tab's edge", side("drawn"), BEARING, over), "edges, aside": bears("tab's edge, aside", side("aside"), BEARING, over),
                    "slot in a frame": bears("slot", joint["slot"] * n / long, ALONG, over), "tab on a frame": bears("tab", joint["tab"] * n / long, ALONG, over),
                    "tab on a base": bears("tab on a base", base["tab"] * n / long, ACROSS, BASE_OVER)}
    return out


def barb_faces():
    """What of a barb bears, once a clip is squeezed: mm2 on the lower frame's shoulder, on the upper one's back wall, and what of it crosses the seam."""
    a, b = rooms("over")
    pressed, at = rests("over")
    c = forward(clip(pressed), at) ^ block(0, 0, 12, 40, -4, 4)
    slip = 2 * J.SNUG + 0.1
    held_by, pushed_by = forward(c, slip) ^ a, forward(b, slip) ^ c
    pushed_by ^= block(0, J.SHOULDER, 12, 40, -4, 4)
    faces = [m.rotate((90, 0, 0)).project().area() for m in (held_by, pushed_by)]
    seam = (c.slice(0.0) ^ rect(J.BARB_IN - 0.01, J.SHOULDER, 12, 40)).area()
    return faces, seam


def clips_bear():
    """PUSH forward on the upper frame, on two clips: in each its two barbs are alike and alike far from its middle, so they share it. One alone would take a
    clip's half. A barb is pressed on by both frames and shorn off in the seam between them, where two of its layers lie on each other."""
    (shoulder, wall), seam = barb_faces()
    out = {"on_a_barb_n": PUSH / 4, "shoulder_mm2": round(shoulder, 2), "back_wall_mm2": round(wall, 2)}
    for how, n, over in (("shared", PUSH / 4, OVER), ("one barb takes a clip's", PUSH / 2, UNEVEN)):
        out[how] = {"pressed": bears("barb", n / min(shoulder, wall), BEARING, over), "shorn": bears("barb", 1.5 * n / seam, STRIPS, over)}
    return out


def post_bears():
    """The screwdriver on the clip's post. It pushes at right angles to its blade, so aside too, and the clip rubs along its pocket for that. The post is shorn
    off the clip's side and off the half below it, which count as they are strong. At MU it stands that OVER times; at the most friction, with an arm FAT
    thick, UNEVEN times."""
    (u, v), (end, back), high = J.POST, J.PRY[3], J.HALF
    foot = (clip().slice(0.05) ^ rect(0, 0, end, back)).area()
    side = (clip() ^ block(end - 0.05, 0, end, back, 0, high)).volume() / 0.05
    slant = math.radians(pries("over")[0.0])
    out = {"foot_mm2": round(foot, 2), "side_mm2": round(side, 2)}
    for how, mu, fat, over in (("usual", MU, 0.0, OVER), ("worst", max(MUS), FAT, UNEVEN)):
        n = comes_with(mu, fat) / (math.cos(slant) - mu * math.sin(slant))
        out[how] = {"on_the_post_n": round(n, 1), "at_the_handle_n": round(n * 10 / (BLADE[2] + SHAFT[1] + GRIP[1] / 2), 1)} | bears(
            "clip's post", 1.5 * n / (foot + side * ALONG / math.sqrt(3) / STRIPS), STRIPS, over)
    return out


def edge_strength(half, aside):
    """N that a clip's edges and the T they hold bear before one breaks, in the half that lies in the first part (0) or the second (1), the clip so far aside. Measured
    where they meet once the parts are pulled as far apart as they go: how long, how far from where each is rooted, how thick there. An edge gives as its
    lever cubed, so the one with the shorter lever takes more. Both bend along their layers."""
    near = block(-2, 4, 2, J.BODY + 0.5, -4, 4)
    c, part = clip().translate((aside, 0, 0)) ^ near, rooms("beside")[half] ^ near
    way = (-1, 1)[half]
    gap = last_free(0.0, 1.0, lambda d: ov(c, part.translate((0, 0, way * d))) > 1e-3)
    pulled_ = part.translate((0, 0, way * (gap + 0.05)))
    met = c ^ pulled_
    flat, z = met.project(), sum(met.bounding_box()[2::3]) / 2
    held = []
    for spot in (p for p in flat.decompose() if p.area() > 0.02):
        x0, y0, x1, y1 = spot.bounds()
        u, long, side = (x0 + x1) / 2, spot.area() / (x1 - x0), 1 if x0 + x1 > 0 else -1
        post = block(u - 0.02, (y0 + y1) / 2 - 0.02, u + 0.02, (y0 + y1) / 2 + 0.02, -4, 4)
        for m, root in ((c, side * (J.BAR + J.BAR_CLR + J.TEE) + aside), (pulled_, side * J.BAR)):
            thick_ = next(p.volume() / 0.04 ** 2 for p in (m ^ post).decompose() if p.bounding_box()[2] - 0.06 < z < p.bounding_box()[5] + 0.06)
            held.append((m is c, long, abs(root - u), thick_))
    out = {}
    for name, of_clip in (("clip", True), ("t", False)):
        edges = [(long, lever, thick_) for mine, long, lever, thick_ in held if mine is of_clip]
        share = np.array([long * t ** 3 / lever ** 3 for long, lever, t in edges])
        out[name] = min(ALONG * long * t ** 2 / 6 / lever / q for (long, lever, t), q in zip(edges, share / share.sum()))
        out[name + "_thick"] = min(t for *_, t in edges)
    return out | {"long": sum(long for mine, long, *_ in held if mine)}


def edges_bear():
    """What pulls two columns apart in front goes through the clip beside: from one part's T to that half's edges, through the clip, and out by the other half's. So
    each half has to hold all of it; the one with the screwdriver's room has a shorter edge. And the same with the clip as far aside as it goes, where one side has the longer lever."""
    out = {}
    for half, name in enumerate(("whole half", "half with the room")):
        e, aside = edge_strength(half, 0.0), min(edge_strength(half, d)[k] for d in (-J.BAR_CLR + 0.01, J.BAR_CLR - 0.01) for k in ("clip", "t"))
        out[name] = {"clip_n": round(float(e["clip"]), 1), "t_n": round(float(e["t"]), 1), "clip_aside_n": round(float(aside), 1), "long_mm": round(e["long"], 2),
                     "thick_mm": [round(e["clip_thick"], 2), round(e["t_thick"], 2)]}
    return need(all(min(v["clip_n"], v["t_n"], v["clip_aside_n"]) >= APART and min(v["thick_mm"]) >= FLAT_EDGE - 0.02 for v in out.values()), **out)


# ---------------------------------------------------------------- printing, and the test (checks_fittings.py runs that)
def any_printer():
    """All of it from a printer whose outlines are FAT off, either way."""
    return {f"{fat:+.1f}": {"hooks_in": hooks_in(fat), "held": held(fat), "clip_goes": clip_goes(fat), "pries": pried(fat)} for fat in (FAT, -FAT)}


def prints():
    """A frame stands on its back; the clip lies flat."""
    return printable({"frame": B.frame(), "clip": clip(), **TP.clip_test()})


def test_is_real():
    """The test's corners are cut from the real frames, whole; one goes on the other as frames do, a clip holds them, and a second high one turned over stands beside
    the first with a clip between them."""
    test, real = TP.clip_test(), {"corner-low": B.frame(), "corner-high": above(B.frame())}
    extra = {name: round(m.volume() - ov(m, real[name]), 2) + 0.0 for name, m in test.items()}
    need(all(abs(v) < 0.01 for v in extra.values()), not_in_the_real_part_mm3=extra)
    low, high, own = test["corner-low"], test["corner-high"], J.clip_at("over", 0)
    down = sweep(low, forward(high, J.HOOK_IN), (0, 0, 1), 10, 1.0)
    back = sweep(low, forward(high, J.HOOK_IN), (0, 1, 0), J.HOOK_IN, 1.0)
    bites = {"up": ov(low, high.translate((0, 0, 0.5))), "clip on the low one": ov(low, forward(own, 0.5)), "on the high one": ov(high, forward(own, -0.5))}
    up = J.Z1 + J.CLIP_UP
    other = high.translate((-J.X0, 0, -up)).rotate((0, 180, 0)).translate((J.X0, 0, up))
    side = J.in_seam(clip(), "beside").translate((-OUT[0], 0, OUT[2]))
    pair = {"stand_mm3": ov(high, other), "clip_mm3": ov(high + other, side), "apart_mm3": ov(side, high) + ov(side.translate((0.6, 0, 0)), high)}
    return need(max(down, back, ov(low + high, own), pair["stand_mm3"], pair["clip_mm3"]) <= RUB and min(bites.values()) >= 1.0 and pair["apart_mm3"] > 0.5,
                down_mm3=down, back_mm3=back, moved_0_5_mm3=bites, beside=pair) | {"size_mm": {k: size(M.printed(k, m)) for k, m in test.items()}, "cm3": solids(test)}


def whole():
    """Each is one watertight solid."""
    return solids({"frame": B.frame(), "clip": clip(), **TP.clip_test()})


def joint_checks(tell=None) -> dict:
    """What joins the frames: raises AssertionError with the check's name and its numbers."""
    checks = (whole, hooks_in, lines_up, held, clip_goes, tool, carried_free, never_slips, clip_shallow, slides_out, any_printer, tabs_bear, clips_bear, post_bears, edges_bear, walls,
              prints)
    return run({f.__name__: f for f in checks}, tell)
