"""The checks of what a drawer runs in: rail.py. Run them with checks.py.

Three things move: the frame stands still, a runner is moved out by `moved`, the drawer by `out`. What a side does it does alone: the
left rail, runner and channels touch nothing of the right ones, so every combination of places left and right is a sum of two places
that are measured here one by one (sides_apart).

The parts are drawn as they hang, a runner lying on the channel's lip and a rail on its runner. What only moves along y is looked at
lifted to the middle of its play (frame, runner, tray); how a drawer hangs and leans as it comes out, in hangs().
"""
import functools
import math

import numpy as np

import drawer as D
import frame as B
import front as F
import module as M
import rail as R
import tests as TP
from module import DRAWER_STEP, FIRST, FULL, XC, ov
from geometry import JoinType, add, block, circle, ext, hull, rect                    # after module, which says where it is
from checks_shared import (ACROSS, ALONG, BEARING, E_PETG, E_PLA, FAT, LAYER, MU, OVER, PATCH, RUB, SLICER, TOUCH, Bricks, Flat, across, bears, last_free, need, printable,
                           printed_g, printed_off, pulled, run, section, settle, solids, squeezed, thick)

SIDES, LEVELS = ("left", "right"), tuple(range(M.LEVELS))
STEP = 2.0          # mm: from one place of a moving part to the next
SHORT = 0.5         # mm: so far before a stop a part is still free, also from a printer FAT off
FACE = 5.0          # mm2: a stop's face against its other half, on each side, at least
EDGE = 0.15         # mm2: what holds a joint sideways bites so much at least, moved a millimetre: a triangle 0.55 deep and high
LEAST = 60.0        # mm: how far each joint overlaps, fully out
FRONT = 11.0        # mm: a drawer's front stands this far in front of the frame: there it is seen to hang
FRONT_EDGE = 0.4    # mm: and so far inside the frame's outside it ends; between two in one frame as far from their middle
HAND = 20.0         # N: a hand on the front of an open drawer
SPEED, PULL = 0.3, 60.0      # m/s, N: a drawer that is pulled open without care, when it meets its stop; and a pull on it there
SOFT = 1.5          # mm: so much a spring gives at least when that drawer meets a stop
SNAP, ENDS = 2.0, 2.5        # %: what a part may bend that clicks in, once (as the fronts' hooks); and a spring's beams at SPEED: opened half as fast they bend half as far. At its slots' round
                    # ends, in a point, it is more
FINER = 1.05        # what a spring is stretched is taken as so much more than its pixels of 0.1 mm show: ones of 0.07 mm show up to so much more
SELDOM = 2.0        # so many times over a side stands that knock alone: with the other side's release held. That is rare, and if it did break nothing falls: the other side's stops still hold
BEND = 0.6          # %: what bends each time a drawer is used, as the arms that hold a runner
MUS = (0.2, MU, 0.4)         # frictions between which a drawer has to go home rail first; ...
SURE, HOMEWARD = 1.5, 8.0    # ... what holds its runner is so many times what pushes it, at least; and N: what the arms hold, on each side, at most: a hand pushes both
PUSH = (3.3, 9.5)   # N: and how hard they may be to press: a fifth more than what they began with, 2.8 and 7.9
PINCH = (0.6, 1.0)  # %: what the hinge of a release may bend: the first each time (assumed), the second only to take a drawer out
CONTACT = 10.0      # mm: so much of a rail's length bears where it is pressed hardest, at a joint's end (assumed)
SAG = {FIRST: 2.0, FULL: 4.0}            # mm: how far the front of a full drawer may hang down
SPREAD = 0.2        # mm: a printer's first two layers may be this much fatter still
PASSES = 16.0       # mm: so much further out than its stop a finger's bump is in front of the lug
PROUD = 0.5         # mm: a spring that wasn't pushed all the way into its pocket
TWEEZERS, SLANT = (2.0, 0.6, 85.0, 4.0, 8.0), 40.0        # mm, degrees: the tips of common ones, wide and thick; how long they are, and how far open and how wide at their end; and how they go in, to the wall
THIN, THIN_SLANT = ((4.0, 1.0, 12.0), (2.0, 100.0), (14.0, 100.0)), 20.0        # mm, degrees: what a stop is pushed home with, a small flat screwdriver, 4 wide, for the runner's lips are 5 apart: its blade, wide, thick, long; its
                    # shaft and its handle, radius and long; and how it goes in, to the wall. At 30 its handle would meet the bay's other side
GRIP = 10.0         # mm: a fingertip on a release, wide and high
G_N = 9.81e-3       # N a gram weighs
SLICE = 10.0        # mm: a part's weight is taken to be in pieces so long


# ---------------------------------------------------------------- what a drawer weighs
@functools.cache
def spread(name, m):
    """A part's weight along y, as it prints: ([g], [y])."""
    _, y0, _, _, y1, _ = m.bounding_box()
    n = max(1, round((y1 - y0) / SLICE))
    ends = np.linspace(y0, y1, n + 1)
    share = np.array([(m ^ block(-99, a, M.OUT[0] + 99, b, -99, 199)).volume() for a, b in zip(ends, ends[1:])])
    return share / share.sum() * printed_g(name, m), (ends[:-1] + ends[1:]) / 2


@functools.cache
def weights(cal, front, foam=False, full=True):
    """What a drawer weighs, and where along y, shut: ([g], [y]). Full: with its rounds and its silica, and its plastic taken as SLICER more than reckoned; or empty, all that comes out by hand taken out too."""
    parts = [spread(name, m) for name, m in D.parts(cal, front, foam).items() if full or not name.startswith(("hole-deck", "silica", "card"))]
    g, y = (np.concatenate(v) for v in zip(*parts))
    if not full:
        return g, y
    room = D.SILICA_ROOM[cal.bay]
    return np.r_[g * SLICER, D.silica_g(cal.bay) if M.SILICA else 0.0, [cal.round_g] * len(cal.holes)], np.r_[y, (room.y0 + room.y1) / 2, [y for _, y in cal.holes]]


def load(cal, front, foam=False, full=True):
    """The same in one: (g, how far behind the frame's edge its middle is, shut)."""
    g, y = weights(cal, front, foam, full)
    return float(g.sum()), float((g * y).sum() / g.sum())


@functools.cache
def heaviest(bay="tall" if M.LEVELS > 1 else "small"):
    """The bay's heaviest drawer: the one whose rounds weigh most, with the heavier front."""
    cal = max((c for c in M.held(True) if c.bay == bay), key=lambda c: len(c.holes) * c.round_g)
    return max(load(cal, front) for front in ("knob", "pull"))


@functools.cache
def lightest():
    """The lightest of all: a small tray for foam with a pull front, and nothing in it."""
    return min(load(c, "pull", True, False) for c in M.held() if c.bay == M.bay_for("9mm-luger"))


# ---------------------------------------------------------------- the parts, where they are
@functools.cache
def spring(side, fat=0.0):
    """A spring in the lowest pocket: from a fat printer it is longer, so it lies further back."""
    return printed_off("runner-spring", M.on_side(R.spring(), side), fat).translate((0, fat, 0))


@functools.cache
def frame(fat=0.0):
    """With its four springs, but for the ends of their arms: those give way to a runner's stop (click)."""
    ends = block(-50, R.SPRING_Y + R.SPRING_L + R.ARM_L - 2, M.OUT[0] + 50, M.DEPTH + 25, 0, 60)
    return add([printed_off("frame", B.frame(), fat)] + [(spring(s, fat) - ends).translate((0, 0, k * DRAWER_STEP)) for s in SIDES for k in LEVELS])


@functools.cache
def runner(side, fat=0.0):
    """A runner with its stop, shut, in the middle of its play."""
    parts = {"runner": R.runner_at(side, 0), "runner-stop": R.runner_stop_at(side, 0)}
    return add([printed_off(name, m, fat) for name, m in parts.items()]).translate((0, 0, R.CHANNEL_MID - R.RUN_MID))


@functools.cache
def tray(side, press=0.0, fat=0.0):
    """A side of the tray with its rail, shut, in the middle of its play in a runner that is in the middle of its own."""
    m = printed_off("rail", TP.tray_side(side, press), fat)
    return m.translate((0, 0, R.CHANNEL_MID - R.MID))


@functools.cache
def on_level(side, level, press=0.0, fat=0.0, part="tray"):
    return (tray(side, press, fat) if part == "tray" else runner(side, fat)).translate((0, 0, level * DRAWER_STEP))


def needs(ahead):
    """Which releases are held as a rail is pulled past here on its runner: the first, from its stop until its bump is through under the lug."""
    return 1.0 if R.AHEAD - SHORT < ahead < R.AHEAD + PASSES else 0.0


def places(out):
    """Where a runner is looked at: at both ends of where it may be, and in the middle. Neither joint quite at its stop."""
    a, b = R.runner_range(out)
    a, b = max(a, out - R.ON_RUNNER + SHORT), min(b, R.JOINT - SHORT)
    return sorted({a, (a + b) / 2, b})


@functools.cache
def rubs_frame(side, level, part, moved, press, fat):
    return ov(frame(fat), pulled(on_level(side, level, press, fat, part), moved))


@functools.cache
def rubs_runner(side, ahead, press, fat):
    """The tray on its runner, which it is ahead of by so much."""
    return ov(runner(side, fat), pulled(tray(side, press, fat), ahead))


def slide(fat, outs, press=needs):
    """The most that any two parts overlap with the drawer at outs, on either side and level, for each place of the runner. In the frame a finger
    may be pressed or not."""
    most = 0.0
    for out in outs:
        for side in SIDES:
            for at in places(out):
                on_rail = rubs_runner(side, round(out - at, 3), press(out - at), fat)
                most = max([most, on_rail] + [rubs_frame(side, k, "runner", round(at, 3), 0.0, fat) for k in LEVELS])
            most = max([most] + [rubs_frame(side, k, "tray", out, hold, fat) for k in (LEVELS if "small" in M.HAS else LEVELS[:1]) for hold in (0.0, 1.0)])       # a tall tray hangs in the lowest runners only
    return most


def way(upto):
    """Every STEP from shut to just before a stop; there both joints are at theirs."""
    end = upto - 2 * SHORT
    return [*np.arange(0.0, end, STEP).tolist(), end]


# ---------------------------------------------------------------- moving and stopping
def sides_apart():
    """What is on the left stays there: so left and right are measured one by one."""
    left = add([tray("left", p) for p in (0.0, 1.0, 2.0)] + [runner("left")]).bounding_box()
    right = add([tray("right", p) for p in (0.0, 1.0, 2.0)] + [runner("right")]).bounding_box()
    return need(left[3] < XC < right[0], left_up_to_x=round(left[3], 2), right_from_x=round(right[0], 2))


def slides(fat=0.0):
    """Shut to fully out, with the runners anywhere they may be: nothing rubs."""
    outs = way(FIRST) + [o for o in way(FULL) if o > FIRST]
    most = slide(fat, outs)
    return need(most <= RUB, places=len(outs), most_mm3=most)


def face(still, moving, at):
    """mm2: what of a part lies against another in the direction of the pull, half a millimetre behind where they met."""
    return round((ov(still, pulled(moving, at + 0.7)) - ov(still, pulled(moving, at + 0.5))) / 0.2, 1)


def meets(still, moving, about):
    """How far out a part comes before it meets another, near about."""
    return last_free(about - 2, about + 2, lambda y: ov(still, pulled(moving, y)) > TOUCH)


@functools.cache
def stops_at(fat=0.0):
    """{which stop: how far out a drawer is then, the least and the most of both sides and levels; "runner on spring" and each finger on its lug: mm2}: a
    runner goes so far in the frame, a rail so far on its runner, whichever goes first."""
    ends = [meets(frame(fat), on_level(s, k, 0.0, fat, "runner"), R.JOINT) for s in SIDES for k in LEVELS]
    out = {"runner on spring": min(face(frame(fat), on_level(s, k, 0.0, fat, "runner"), ends[0]) for s in SIDES for k in LEVELS)}
    for name, ahead, press in (("first", R.AHEAD, (0.0,)), ("full", R.ON_RUNNER, (0.0, 1.0))):
        on = [meets(runner(s, fat), tray(s, p, fat), ahead) for s in SIDES for p in press]
        out[name] = round(min(ends) + min(on), 2), round(max(ends) + max(on), 2)
        out[f"{name} finger on lug"] = min(face(runner(s, fat), tray(s, p, fat), on[0]) for s in SIDES for p in press)
    return out


def first_stop(fat=0.0):
    """Nothing held, a drawer that was shut stops at FIRST, on both sides and both levels, whether its runners go first or its rails; and is free from there
    back to shut."""
    at = stops_at(fat)
    faces = at["runner on spring"], at["first finger on lug"]
    back = max(rubs_runner(s, ahead, 0.0, fat) for s in SIDES for ahead in np.arange(0, R.AHEAD - SHORT, STEP))
    return need(max(abs(a - FIRST) for a in at["first"]) <= 1 and min(faces) >= FACE and back <= RUB, at_mm=at["first"], faces_mm2=faces, back_mm3=back)


@functools.cache
def aside(which, side, fat=0.0):
    """Pushed in with nothing held, how far the lug bends a release, as a part of what a press bends it, for each place of the rail on its runner; and whether it could get by at all."""
    stop, still = (R.AHEAD, R.ON_RUNNER)[which], runner(side, fat)
    ways = np.arange(stop + PASSES, stop + 1, -0.25)

    def rubs(ahead, press):
        return ov(still, pulled(tray(side, round(which + press, 3), fat), ahead)) > RUB
    return ways, np.array([last_free(1.0, 0.0, lambda p: rubs(ahead, p), 3) if rubs(ahead, 0.0) else 0.0 for ahead in ways]), not any(rubs(ahead, 1.0) for ahead in ways)


def gives_way(which, side, fat=0.0):
    """Pushed in with nothing held, a release gets out of the way of the lug by slopes, as a button does: the first one on the way home from fully out, both as a
    drawer is put into its runners. How far it bends for that, as a part of what a press bends it; and how steep that is: mm aside for a mm in."""
    _, bent, by = aside(which, side, fat)
    rise = max(np.diff(bent)) * R.PRESS / 0.25
    return need(by and bent[0] == 0 and 0.1 < max(bent) < 1 and rise <= 1.4, release=which + 1, fat=fat, bends_of_a_press=float(max(bent)), steepest_mm_a_mm=round(rise, 2))


def full_stop(fat=0.0):
    """The first releases held or not, a drawer stops at FULL, each joint after half the way. From there it goes back to shut with nothing held."""
    at = stops_at(fat)
    faces = at["runner on spring"], at["full finger on lug"]
    free = [a for a in np.arange(0, R.ON_RUNNER - SHORT, STEP) if not R.AHEAD - SHORT < a < R.AHEAD + PASSES]
    back = max(rubs_runner(s, a, 0.0, fat) for s in SIDES for a in free)
    home = [gives_way(0, s, fat) for s in SIDES]
    return need(max(abs(a - FULL) for a in at["full"]) <= 1 and min(faces) >= FACE and back <= RUB, at_mm=at["full"], faces_mm2=faces, back_mm3=back,
                past_the_first_stop=home[0])


def along(steep, mu):
    """What a slope takes along the way for each N across it."""
    return (steep + mu) / (1 - mu * steep)


@functools.cache
def shoves(fat=0.0):
    """How hard a drawer's first finger pushes its runner home, on one side, for each place of the rail on it: {friction: N}, and those places. It is bent aside by the lug there."""
    ways, bent, _ = aside(0, "left", fat)
    middle, stiff, _ = bending(0, fat)
    turn = bent * R.PRESS / (middle - R.STOP_Y[0])
    arm = middle - (ways + R.LUG_Y - R.LUG_L - (R.RUN_MID - R.RUN_H + R.UNDER - R.LUG_Z))      # to where the lug's front is, up at the bump's height
    push = stiff * turn / arm
    steep = np.clip(np.diff(turn * arm, prepend=0) / 0.25, 0, None)
    return ways, {mu: push * along(steep, mu) for mu in MUS}


@functools.cache
def click(fat=0.0):
    """What holds a runner in its outer place: its spring's two arms, behind the ridges of its stop. For each friction N to push it in past them, and out; how much they bend, in %, and how
    far a runner can go back before they hold it. The spring is free in its pocket, up and down, so far that both arms bend alike; what of the runner's play is more than that is added to one."""
    flat, wide = coil(fat)
    y, (nx, nz) = R.SPRING_Y + R.SPRING_L + R.ARM_L + fat, flat.full.shape
    x0, _, _, x1, *_ = spring("left", fat).bounding_box()
    pairs, zone = [], rect(R.SPRING_Y + R.SPRING_L + 1, 0, M.DEPTH + 25, 20)                           # layer by layer an arm and what of the stop is as deep there. A fat printer's first two spread as well, and either face may be those
    arms, stop = (flat_on(m) for m in (spring("left", fat), runner("left", fat) ^ block(-20, 0, R.RUN_X[0], M.DEPTH + 25, 0, 60)))
    for x in np.arange(x0 + LAYER / 2, x1, LAYER):
        more = SPREAD if fat > 0 and min(x - x0, x1 - x) < 2 * LAYER else 0
        pairs.append((arms.slice(x).offset(more, JoinType.Miter) ^ zone, stop.slice(x) ^ zone.translate((R.JOINT, 0))))
    ways = np.arange(0.0, 8.0, 0.1)                              # inward of its outer place

    def touch(way, d):
        return any((stop.translate((way - R.JOINT, 0)) ^ arm.translate((0, d))).area() > TOUCH for arm, stop in pairs)
    bent = np.array([last_free(3.0, 0.0, lambda d: touch(way, d), 3) if touch(way, 0) else 0.0 for way in ways])
    i, loads = round((y - flat.at[0]) / flat.h), np.zeros((nx + 1, 2 * (nz + 1), 1))
    there = np.flatnonzero(flat.full[i])
    low, high = (min(there[there * flat.h + flat.at[1] > 0]), max(there[there * flat.h + flat.at[1] < 0]) + 1)
    loads[i, 2 * low + 1], loads[i, 2 * high + 1] = 1, -1        # apart
    u = flat.moved(loads)[..., 0]
    opens = (u[i, 2 * low + 1] - u[i, 2 * high + 1]) / 2
    at, much = flat.edge(u)
    much = max(much[(at[:, 0] > R.SPRING_Y + R.SPRING_L - R.SPRING_END[1]) & (at[:, 0] < y - 1.5)]) / opens    # % a mm; not at the pixel that is pushed
    down, up, *_ = plays(fat)
    off = max(0.0, (up + down) / 2 - (R.POCKET_CLR[1] - 2 * fat))
    steep = np.diff(bent) / 0.1
    n = 2 * E_PETG * wide / opens * bent[1:]
    back = np.flatnonzero(bent > 0.01)[0]
    return {"home_n": {mu: round(float(max(n * along(np.clip(steep, 0, None), mu))), 1) for mu in MUS}, "out_n": {mu: round(float(max(n * along(np.clip(-steep, 0, None), mu))), 1) for mu in MUS},
            "apart_mm": round(float(max(bent)), 2), "strain_pct": round(float(much * (max(bent) + off)), 2), "back_mm": round(float(ways[back]), 1)}


def arms_again():
    """Every drawer, empty or full, that was fully out and is pushed in slides over its runners first, until its first finger is behind the lug again, so wherever it is pulled again from then on it stops
    at FIRST: what holds a runner in its outer place, the arms' click and what weighs on it in the frame, is SURE times what pushes it home, which is the rail's friction and the first finger, at
    least; for every friction, and from a printer FAT off. One hand still pushes it home past the click, and that bends no more than what may bend every time. (Should a runner not be at its click, for somebody pushed it in by itself, it
    goes home first; then the drawer runs on to FULL, where it always stops, until it was shut once. The same if the first release is pressed a little before FIRST and the drawer isn't pulled out all the way.)"""
    out = {}
    for fat in (0.0, FAT, -FAT):
        holds, (ways, push) = click(fat), shoves(fat)
        least = {}
        for grams, middle in (lightest(), (400.0, heaviest()[1]), (800.0, heaviest()[1]), heaviest()):
            for ahead in (R.ON_RUNNER, 80.0, 65.0, *ways):
                a, b, c, e = map(abs, hangs(R.JOINT + ahead, R.JOINT, full=(grams, middle))["loads"])
                for mu in MUS:
                    finger = float(push[mu][list(ways).index(ahead)]) if ahead in ways else 0.0
                    sure = (holds["home_n"][mu] + mu * (a + b)) / (mu * (c + e) + finger)
                    least[round(grams)] = min(least.get(round(grams), (math.inf,)), (round(sure, 2), mu, float(ahead)))
        out[f"{fat:+.1f}"] = need(min(v[0] for v in least.values()) >= SURE and max(holds["home_n"].values()) <= HOMEWARD and holds["strain_pct"] <= BEND and holds["back_mm"] <= 1.5, fat=fat, **holds,
                                  finger_pushes_n={mu: round(float(max(n)), 1) for mu, n in push.items()}, times_at_least_friction_ahead=least)
    return out


def one_hand():
    """With the release of one side held, that side is free and the other one still stops the drawer."""
    out = {}
    for held, other in (SIDES, SIDES[::-1]):
        for name, press, ahead in (("first", 1.0, R.AHEAD), ("full", 2.0, R.ON_RUNNER)):
            loose = ov(runner(held), pulled(tray(held, press), ahead + 1))
            stops = face(runner(other), tray(other, press - 1), ahead)
            out[f"{name}, {held} held"] = need(loose <= RUB and stops >= FACE, stop=name, held=held, held_side_mm3=loose, other_side_mm2=stops)
    return out


def leaves():
    """Both second releases held, the drawer comes out of its runners; and put into them again it needs nothing held."""
    most = max(ov(runner(s), pulled(tray(s, 2.0), ahead)) for s in SIDES for ahead in np.arange(R.ON_RUNNER, R.RUN_Y[1], STEP))
    return need(most <= RUB, most_mm3=most) | {"put_in": gives_way(1, "left")}


def small_parts_fit():
    """A runner's stop and its spring in their places: they lie free there, the spring also from a printer FAT off, whose first layers spread SPREAD more, and can't come out by themselves. To click in, the stop's
    halves bend over the edges of the runner's hole. The spring can't slide a millimetre back in its pocket, and wherever a runner may be it is in the way out. Put in so that it stands PROUD of the wall, it is
    pushed in by the runner's end, which slopes there. Its arms never touch the pocket, not even as far apart as the stop bends them."""
    body, stop, case, coil_ = R.runner(), R.runner_stop(), B.frame(), R.spring()
    seats = {"runner stop": ov(body, stop)} | {f"spring, {fat:+.1f}": ov(printed_off("frame", case, fat), spring("left", fat)) for fat in (0.0, FAT, -FAT)}
    x0, x1 = R.SPRING_X
    for x in (x0 + LAYER / 2, x0 + 1.5 * LAYER, x1 - 1.5 * LAYER, x1 - LAYER / 2):             # either face may be its first layer
        seats[f"spring, spread, x {x:.1f}"] = (flat_on(printed_off("frame", case, FAT) ^ block(-20, 20, 0, 90, 5, 36)).slice(x) ^ flat_on(spring("left", FAT)).slice(x).offset(SPREAD, JoinType.Miter)
                                               .translate((SPREAD, 0))).area()
    ways = np.linspace(0, R.JOINT, 24)
    held = {"runner stop": ov(body, stop.translate((0.5, 0, 0))), "spring, back": ov(case, coil_.translate((0, 1.0, 0))),
            "spring, out": min(ov(pulled(body, at), coil_.translate((0.5, 0, 0))) for at in ways)}
    passes = max(ov(coil_, pulled(body, at)) for at in ways)
    end = body ^ block(-20, R.RUN_Y[1] - 0.02, 20, R.RUN_Y[1] + 1, 0, 60)
    slides_in = max(ov(coil_.translate((PROUD, 0, 0)), pulled(end, at)) for at in np.arange(R.RUN_Y[1] - R.SPRING_Y - R.SPRING_L - R.ARM_L - 2, R.RUN_Y[1] - R.SPRING_Y + 1, 0.5))
    lower = stop.split_by_plane((0, 0, -1), -R.RUN_MID)[0].translate((R.RIDGE - R.STOP_H - R.STOP_CLR + 0.05, 0, 0))            # its ridge in the hole
    aside_ = last_free(1.5, 0.0, lambda d: ov(body, lower.translate((0, 0, d))) > TOUCH)
    ridge = lower.translate((-0.5, 0, 0)) ^ block(-20, 0, R.RUN_X[0], M.DEPTH + 25, 0, R.RUN_MID - R.STOP_H - 0.3)
    long, wide = ridge.bounding_box()[1] - R.STOP_IN[1] + R.SPLIT[0], R.STOP_H - R.SPLIT[1]     # to the ridge's front end
    strain = 100 * 3 * wide * aside_ / (2 * long ** 2)
    apart = click(FAT)["apart_mm"]                               # an arm turned out so far at its end is as good as moved there by it
    tip = spring("left", FAT) ^ block(-20, R.SPRING_Y + R.SPRING_L + R.ARM_L - 2, 0, M.DEPTH + 25, R.CHANNEL_MID, 60)
    seats["arm, apart"] = ov(printed_off("frame", case, FAT), tip.translate((0, 0, apart)))
    return need(max(*seats.values(), passes, slides_in) <= RUB and min(held.values()) >= 0.2 and aside_ < R.SPLIT[1] and strain <= SNAP, in_place_mm3=seats, runner_passes_mm3=passes,
                proud_mm3=slides_in, moved_out_mm3=held, halves_bend_mm=aside_, strain_pct=round(strain, 2))


def stop_comes_out(around=None):
    """Tweezers take a runner's stop out again, to change a spring, with one hand, the frame standing or on its side: with the drawer out and the runner pulled out to its spring they go in slanting from the front of the bay,
    one leg over the stop's two halves and one under them; pressed together they bend the ridges into the hole, and pulled they bring the stop along, first a hair to the front, off the back of its hole. Step by step on the solids: nothing in the way of the legs, nor of the stop.
    around: what else to look at it in than the frame alone, so far as the lowest drawer's left side sees it."""
    (wide, thick_, long, grip, back), at = TWEEZERS, R.CHANNEL_MID - R.RUN_MID
    y = 0.3 - R.JOINT                                            # so far the runner may be off its spring, and its arms still don't touch
    still, stop = R.runner().translate((0, y, at)) + (around or frame()), R.runner_stop().translate((0, y - R.STOP_CLR, at))
    (ear, deep, a, b), rear, z = R.EAR, R.STOP_IN[1] + y - R.STOP_CLR, R.CHANNEL_MID
    root = rear - R.SPLIT[0]
    held = rear - b - wide / 2 * math.sin(math.radians(SLANT)) - 0.3                 # here the legs press
    turns = root + (held - root) / 3                             # a half that is bent there is as if it had turned here
    front, upper = stop ^ block(-20, 0, 20, turns, 0, 60), stop ^ block(-20, turns, 20, M.DEPTH + 25, z, 60)
    seat = (R.STOP_X[1] - deep + 0.1 + wide / 2 * math.cos(math.radians(SLANT)), held, z)

    def leg(gap, away):
        """The upper leg, its tip so far over the middle, drawn back by so much."""
        m = hull([block(0, -wide / 2, 0.1, wide / 2, gap, gap + thick_), block(6, -wide / 2, 6.1, wide / 2, gap, gap + thick_)]) + hull(
            [block(6, -wide / 2, 6.1, wide / 2, gap, gap + thick_), block(long, -back / 2, long + 0.1, back / 2, gap + grip, gap + grip + 1)])
        return m.translate((away, 0, 0)).rotate((0, 0, -90 + SLANT)).translate(seat)

    def bent(by):
        return upper.translate((0, -turns, -z)).rotate((-math.degrees(1.5 * by / (held - root)), 0, 0)).translate((0, turns, z))
    out = {"way_in_mm3": max(ov(leg(ear + 0.05, away), still + stop) for away in np.arange(0, 40, 1.0))}
    free = last_free(R.SPLIT[1] - 0.05, 0.0, lambda by: ov(bent(by).translate((R.RIDGE - R.STOP_H, 0, 0)), still) > RUB)         # so far they are pressed until the ridges go by the hole's edge
    press = free + 0.1
    thin = R.STOP_H - R.SPLIT[1]
    force = 3 * E_PETG * (R.STOP_X[1] - R.STOP_X[0]) * thin ** 3 / 12 * press / (held - root) ** 3
    out["bent_mm3"] = ov(bent(press), still)
    out["way_out_mm3"] = max(ov(front.translate((d, 0, 0)), still) + ov(bent(press).translate((d, 0, 0)), still) + ov(leg(ear - press, 0.0).translate((d, 0, 0)), still) for d in np.arange(0, 12, 0.25))
    ends = leg(ear, 0.0).bounding_box()
    return need(max(out.values()) <= RUB and press <= R.SPLIT[1] - 0.05 and force <= 10 and 100 * 1.5 * thin * press / (held - root) ** 2 <= SNAP and ends[1] <= 15 and ends[3] <= 90, **out,
                each_half_pressed_mm=round(press, 2), free_at_mm=round(free, 2), with_n=round(force, 1), strain_pct=round(100 * 1.5 * thin * press / (held - root) ** 2, 2), tweezers_reach_x_y=(round(ends[3], 1), round(ends[1], 1)))


def in_place(m, side, level):
    """What stands in the lowest frame, as this side and level of it sees it: drawn where the lowest drawer's left side is."""
    return M.on_side(m, side).translate((0, 0, -level * DRAWER_STEP))


def with_divider():
    """A runner's stop and its spring go in and come out with the divider in its place too, on both sides and both levels: the tweezers and the stop as in stop_comes_out(), and then the stop, or a spring before its runner is in,
    forward out of the bay between the two runners. A fingertip gets the stop in only until it meets the runner; so deep the last push is, which takes something THIN: straight in from the front it reaches the stop, and goes with
    it all the way home."""
    at, y, out = R.CHANNEL_MID - R.RUN_MID, 0.3 - R.JOINT, {}
    runners = add([M.on_side(R.runner(), s) for s in SIDES]).translate((0, y, at))
    stop, coil_ = R.runner_stop().translate((0, y - R.STOP_CLR, at)), R.spring()
    (wide, thick_, long), (r, shaft), (grip, handle) = THIN
    face_, middle = R.STOP_X[1], stop.bounding_box()[4] - wide / 2 - 1
    tool = block(-thick_, -long, 0, 0, -wide / 2, wide / 2) + (ext(circle(r), 0, shaft) + ext(circle(grip), shaft, shaft + handle)).rotate((90, 0, 0)).translate((-thick_ / 2, -long, 0))
    a = math.radians(THIN_SLANT)
    tool = tool.rotate((0, 0, THIN_SLANT)).translate((face_ + 0.02 + thick_ * math.cos(a), middle, R.CHANNEL_MID))
    tip = block(face_, middle - GRIP / 2, face_ + GRIP, middle + GRIP / 2, R.CHANNEL_MID - GRIP / 2, R.CHANNEL_MID + GRIP / 2)
    for side in SIDES:
        for level in LEVELS:
            empty, full_ = (in_place(m + B.divider(), side, level) for m in (B.frame(), frame()))
            still = full_ + runners
            deep = last_free(6.0, 0.0, lambda d: ov(tip.translate((d, 0, 0)), still) > RUB)
            ways = {"stop_forward": max(ov(stop.translate((12, -d, 0)), still) for d in np.arange(0, 100, STEP)),
                    "spring": max(ov(coil_.translate((d, 0, 0)), empty) for d in np.arange(0, 22.1, 0.5)), "spring_forward": max(ov(coil_.translate((22, -d, 0)), empty) for d in np.arange(0, 100, STEP)),
                    "tool_in": max(ov(tool.translate((deep + math.sin(a) * d, -math.cos(a) * d, 0)), still + stop.translate((deep, 0, 0))) for d in np.arange(0, 100, STEP)),
                    "tool_pushes": max(ov(tool.translate((d, 0, 0)), still) for d in np.arange(0, deep + 0.1, 0.1))}
            out[f"{side}, {level}"] = need(max(ways.values()) <= RUB, side=side, level=level, last_push_mm=round(deep, 2), touch_mm3=ways) | {"tweezers": stop_comes_out(full_)}
    return out


def nothing_soft():
    """Nothing prints in anything but PLA and PETG."""
    other = {name: M.prints_as(name).material for name in M.PRINTS if M.prints_as(name).material not in ("PLA", "PETG")}
    return need(not other, other=other, parts=len(M.PRINTS))


def one_shape():
    """A runner turned upside down is the one of the other side: so is its stop. A spring is the same on both sides, and upside down it goes in as well. Its arms can only point back: end for end it doesn't."""
    def turned(m, x, y, z, about):
        return m.translate((-x, -y, -z)).rotate(about).translate((x, y, z))
    coil_, y = R.spring(), R.SPRING_Y + (R.SPRING_L + R.ARM_L) / 2
    pairs = {"runner": (turned(R.runner(), XC, 0, R.RUN_MID, (0, 180, 0)), R.runner_at("right", 0)),
             "runner-stop": (turned(R.runner_stop(), XC, 0, R.RUN_MID, (0, 180, 0)), R.runner_stop_at("right", 0)),
             "runner-spring": (coil_.translate((2 * XC - sum(R.SPRING_X), 0, 0)), M.on_side(coil_, "right"))}
    out = {name: round((a - b).volume() + (b - a).volume(), 3) + 0.0 for name, (a, b) in pairs.items()}
    upside, end_for_end = (ov(B.frame(), turned(coil_, sum(R.SPRING_X) / 2, y, R.CHANNEL_MID, about)) for about in ((0, 180, 0), (0, 0, 180)))
    return need(max(out.values()) < 0.1 and upside <= RUB and end_for_end > 20, differ_mm3=out, spring_upside_down_mm3=upside, spring_end_for_end_mm3=end_for_end)


def divider_room():
    """Between the two levels the frame's sides are free for the divider's plate and its guides, behind its front bar; and nothing of the
    lower drawer's comes up to that bar, its runners lifted as far as they go."""
    all_ = add([R.channels(k) for k in LEVELS] + [pulled(R.runner_at(s, 0), at).translate((0, 0, 2 * R.PLAY_Z)) for s in SIDES for at in (0, R.JOINT)])
    x0, x1 = R.WALL, 2 * XC - R.WALL
    roof = M.FRAME_AT[2] + M.T + M.BAYS["small"].h              # the lower small bay's
    low = (all_ ^ block(x0, -200, x1, M.DEPTH + 25, 0, 38)).bounding_box()[5]
    lips = (add([R.channels(k) for k in LEVELS]) ^ block(x0, 0, x1, M.DEPTH + 25, 0, 38)).bounding_box()[5]
    high = (all_ ^ block(x0, -200, x1, M.DEPTH + 25, 38, 80)).bounding_box()[2]
    return need(low <= roof and lips <= roof and high - roof >= 6, bay_s_roof_z=round(roof, 2), runner_up_to_z=round(low, 2),
                sides_free_from_z=round(lips, 2), sides_free_to_z=round(high, 2))


def bolts_can_catch():
    """What the knob front's bolts will need in each place of a drawer: with it shut, a ledge's face that looks back, and room to move out
    2.5 mm behind it; and in again, room to leave with the drawer, whose runners are never so far forward in it. A stand-in for a
    bolt's end is 5 along and 7 high."""
    out, x = {}, R.LEDGE_X + 0.3                                 # its outer side when it is free
    free = block(x, R.LEDGE_Y + 0.1, x + 2.5, R.LEDGE_Y + 5.1, 0, 7)
    for level, name in enumerate(("lower and tall", "upper")):
        shut, m = frame() + on_level("left", level, part="runner"), free.translate((0, 0, level * DRAWER_STEP))
        rubs = max(ov(shut, m.translate((-by, 0, 0))) for by in np.arange(0, 2.6, 0.5))
        goes = max(ov(frame(), pulled(m, by)) for by in np.arange(0, 30, STEP))
        out[name] = need(max(rubs, goes) <= RUB and face(frame(), m.translate((-2.5, 0, 0)), 0.1) >= FACE, place=name, rubs_mm3=rubs, leaves_mm3=goes,
                         held_by_mm2=face(frame(), m.translate((-2.5, 0, 0)), 0.1))
    return out


def fronts():
    """The shut drawers' fronts round an open lower one: beside it, over it and under it."""
    x0, w, z0, h = M.FRAME_AT[0], M.OUT[0], M.FRAME_AT[2], M.OUT[2]
    own = block(x0 + FRONT_EDGE, -FRONT - 1, x0 + w - FRONT_EDGE, 1, z0 + FRONT_EDGE, z0 + h / 2 - FRONT_EDGE)
    return block(x0 - w, -FRONT, x0 + 2 * w, 0, z0 - h, z0 + h) - own


def reach():
    """At each stop a fingertip, GRIP wide and high, gets at that stop's release from beside the drawer, on either side: it meets nothing else, not even with the release pressed all the way, nor the fronts of the drawers all round, which are
    shut. And how hard it has to press."""
    out = {}
    for which, (name, stop) in enumerate((("first", FIRST), ("full", FULL))):
        y0 = R.STOP_Y[which] + 0.2

        def tip(x):
            return block(-30, y0 - stop, x, y0 + GRIP - stop, 0, GRIP)
        far = last_free(-20.0, 5.0, lambda x: ov(tip(x), pulled(tray("left", which + 1.0), stop)) > TOUCH)
        others = fronts() + add([frame()] + [pulled(runner(s), R.JOINT) for s in SIDES])
        hit = max(ov(others, M.on_side(tip(far), s)) for s in SIDES)
        window = block(-30, y0, 0, y0 + GRIP, 0, GRIP)
        shows = (R.fingers(which) ^ window).rotate((0, 90, 0)).project().area() / GRIP ** 2
        middle, stiff, much = bending(which)
        turn = R.PRESS / (middle - R.STOP_Y[which])
        force = stiff * turn / (middle - y0 - GRIP / 2)
        front = round(stop - y0 - GRIP, 1), round(stop - y0, 1)
        out[name] = need(FRONT < front[0] and front[1] <= 60 and hit <= RUB and shows > 0.99 and force <= PUSH[which] and 100 * turn * much <= PINCH[which],
                         stop=name, in_front_mm=front, seen=round(shows, 2), hits_mm3=hit, press_n=round(force, 1),
                         strain_pct=round(100 * turn * much, 2))
    return out


def turns_free():
    """A finger has room behind it: from free to pressed all the way it touches nothing of its tray but at its root, also from a printer FAT
    off; and not in the first two layers either, which spread SPREAD more."""
    body = (D.body(M.caliber(TP.TRAYS["small"]), False) ^ block(-20, -20, D.SIDE, M.DEPTH + 25, -1, 100)) - F.click_fingers() + R.bar()
    away = add([block(-10, root - 1, 10, root + 1, -1, 40) for root, *_ in R.HINGE])         # their roots, where they are one with it
    out = {}
    for fat in (0.0, FAT):
        still = printed_off("rail", body, fat)
        out[f"{fat:+.1f}"] = most = max(ov(still, printed_off("rail", R.fingers(p), fat) - away) for p in np.linspace(0, 2, 9))
        need(most <= RUB, fat=fat, most_mm3=most)
    off = FAT + SPREAD
    spread = max(((body.slice(z).offset(off, JoinType.Miter)) ^ (R.fingers(p) - away).slice(z).offset(off, JoinType.Miter)).area()
                 for z in (LAYER / 2, 1.5 * LAYER) for p in (0.0, 1.0, 2.0))
    return need(spread <= TOUCH, first_layers_mm2=round(spread, 3)) | {"most_mm3": out}


def held_sideways():
    """Moved a millimetre in or out, up or down, a runner overlaps the frame and a rail its runner, anywhere on their way: over LEAST of
    their length and EDGE deep there, not only where a stop is. Also from a printer whose outlines are FAT thin."""
    least, long = {}, math.inf
    for fat in (0.0, -FAT):
        rides, side = runner("left", fat), tray("left", 0.0, fat)
        for at in np.arange(0, R.JOINT + 0.1, 4):
            for name, still, m in (("runner", frame(fat), rides), ("upper runner", frame(fat), rides.translate((0, 0, DRAWER_STEP))), ("rail", rides, side)):
                for x, z in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                    met = still ^ pulled(m, at).translate((x, 0, z))
                    length = sum(p.bounding_box()[4] - p.bounding_box()[1] for p in met.decompose())
                    key = f"{name}, {'x' if x else 'z'} {x + z:+d}, {fat:+.1f}"
                    deep, long = met.volume() / length if length else 0.0, min(long, length)
                    least[key] = min(least.get(key, math.inf), deep)
    return need(min(least.values()) >= EDGE and long >= LEAST, least_mm2={k: round(v, 2) for k, v in least.items()}, least_length_mm=round(long, 1))


def overlap():
    """Fully out, and a little before, with the runner anywhere: how long each joint still is, by where its two halves would meet."""
    out = {"runner in frame": math.inf, "rail in runner": math.inf}
    for full in (FULL - 1, FULL):
        for at in R.runner_range(full):
            for name, still, m in (("runner in frame", frame(), pulled(R.runner_at("left", 0), at)),
                                   ("rail in runner", R.runner_at("left", at), pulled(TP.tray_side("left"), full))):
                met = (still ^ m.translate((0, 0, -0.5))).bounding_box()
                out[name] = min(out[name], met[4] - met[1])
    return need(min(out.values()) >= LEAST, **{k: round(v, 1) for k, v in out.items()})


# ---------------------------------------------------------------- strength
RUNNER, RAIL = (M.prints_as(name).profile for name in ("runner", "rail"))


@functools.cache
def plays(fat=0.0):
    """mm: how far a runner goes down and up in its channel, and a rail in its runner, from where they are drawn. In the middle of it they are free, or it would seem to be none, and a drawer to hang less."""
    out = []
    for still, m, lift in ((frame(fat), runner("left", fat), R.CHANNEL_MID - R.RUN_MID), (runner("left", fat), tray("left", 0.0, fat), R.RUN_MID - R.MID)):
        need((rubs := ov(still, m)) <= 0.05, fat=fat, rubs_in_the_middle_of_its_play_mm3=rubs)
        out += [round(last_free(0.0, 1.0, lambda d: ov(still, m.translate((0, 0, s * d))) > 0.05, 3) + s * lift, 3) + 0.0 for s in (-1, 1)]
    return out


@functools.cache
def runner_sections(fat=0.0):
    """Every millimetre of a runner from its front: (how far that is in it, its stiffness, to its outermost edge), as it prints."""
    m, out = printed_off("runner", R.runner(), fat), []
    for y in np.arange(R.RUN_Y[0] + 0.5, R.RUN_Y[1], 1.0):
        _, i, e, _ = section(across(m, y), RUNNER, RUNNER.face, RUNNER.wall)
        out.append((y, i, e))
    return np.array(out)


def hangs(out, at, hand=0.0, fat=0.0, full=None):
    """The heaviest drawer, or one with that load(), out so far, its runners at at: what one side's joints carry, N, at (the channel's front, its other end; the runner's
    front, the rail's other end), up being positive, on what is held; what bends the runner along it, N mm; and how far the
    drawer's front hangs down, mm; and how high the runner and the drawer are then, over where they are drawn, at any y. Each joint
    touches at its two ends, as it does once its play is taken up."""
    grams, middle = full or heaviest()
    weight, force = grams * G_N / 2, hand / 2
    front, back = R.RUN_Y[0] - at, R.RUN_Y[1] - at               # the runner; the frame holds it from a to b, it holds the rail from c to e
    a, b = max(M.MOUTH, front), back
    c, e = max(front, R.RAIL_Y[0] - out), min(back, R.RAIL_Y[1] - out)
    y_w, y_h = middle - out, -out                              # where the weight is, and the hand
    on_c = (weight * (e - y_w) + force * (e - y_h)) / (e - c)
    on_e = weight + force - on_c
    on_a = (on_c * (b - c) + on_e * (b - e)) / (b - a)
    on_b = on_c + on_e - on_a
    q, i, edge = runner_sections(fat).T
    y = q - at

    def arm(p):
        return np.clip(y - p, 0, None)
    bends = on_c * arm(c) + on_e * arm(e) - on_a * arm(a)        # from the front on; what is over b is nothing again
    lean = np.cumsum(bends / (E_PETG * i))                       # it bends down toward the front
    bent = np.cumsum(lean)
    down, up, rail_down, rail_up = plays(fat)

    def held(at_y, load, low, high):
        return -low if load > 0 else high

    def line(p0, z0, p1, z1):
        return lambda p: z0 + (z1 - z0) * (p - p0) / (p1 - p0)

    def shape(p):
        return -np.interp(p, y, bent)
    level = line(a, held(a, on_a, down, up) - shape(a), b, held(b, on_b, down, up) - shape(b))

    def where(p):
        return level(p) + shape(p)
    drawer = line(c, where(c) + held(c, on_c, rail_down, rail_up), e, where(e) + held(e, on_e, rail_down, rail_up))
    return {"loads": (on_a, on_b, on_c, on_e), "mpa": float((np.abs(bends) * edge / i).max()), "drops": -float(drawer(-out - FRONT)),
            "runner": where, "drawer": drawer}


def strong(full=None):
    """Fully out, with a hand on its front, the heaviest drawer, or one with that load(): the runner bent, its edges and steps pressed, the lips that hold them,
    the rail's neck. The runner bends along its layers; its opening's lips, across them. A frame's layers and a tray's lie so that
    its lips and its rail bend along them. CONTACT of each is taken to bear."""
    now = hangs(FULL, R.JOINT, HAND, full=full)
    most = max(abs(v) for v in now["loads"])
    web = min((across(R.runner(), y) ^ rect(-10, R.RUN_MID + 1, 10, R.RUN_MID + 1.01)).area() / 0.01 for y in np.arange(R.RUN_Y[0] + 1, R.STOP_IN[0] - 1, 1.0))
    need(web >= M.SKIN, runner_s_web_mm=round(web, 2))           # through its layers, where walls don't look
    out = {"web_mm": round(web, 2), "a_joint_s_end_n": [round(v) for v in now["loads"]], "runner": bears("runner", now["mpa"], ALONG)}

    def pressed_on(still, m, way_):
        """How wide a step is that bears: what a tenth of a millimetre further in overlaps, over the length of it."""
        gap = plays()[0 if still is frame() else 2]
        met = still ^ m.translate((0, 0, way_ * (gap + 0.05)))
        box = met.bounding_box()
        return met.volume() / 0.05 / (box[4] - box[1])
    for name, still, m in (("runner on lip", frame(), R.runner_at("left", R.JOINT)),
                           ("rail on runner", R.runner_at("left", R.JOINT), pulled(TP.tray_side("left"), FULL))):
        wide = pressed_on(still, m, -1)
        out[name] = {"wide_mm": round(wide, 2)} | bears(name, most / (wide * CONTACT), BEARING)
    lip = R.CHANNEL_H - R.RUN_H - R.PLAY_Z                       # in the frame, from its wall: as thick as here, bent by a runner's edge
    out["channel's lip"] = bears("channel's lip", most * ((R.EDGE_X + R.RUN_X[0]) / 2 - R.WALL) / (CONTACT * lip ** 2 / 6), ALONG)
    lip, reach_ = R.RUN_H - R.UNDER - (R.LIP + R.UNDER), -1.0 - R.WEB_X                  # in the runner, from its web
    out["runner's lip"] = bears("runner's lip", most * reach_ / (CONTACT * lip ** 2 / 6), ACROSS)
    push, aside_ = max(abs(v) for v in now["loads"][2:]), -1.2 - (R.EDGE_X + R.RUN_X[0]) / 2   # the rail pushes the opening's steps down, the channel's lip holds the runner further out
    out["runner's web"] = bears("runner's web", push * aside_ / ((CONTACT + 2 * lip) * web ** 2 / 6), ALONG)             # bent by that over a length that widens at 45 degrees through the lip
    neck = 2 * (R.LIP - R.RAIL_Z)
    out["rail"] = bears("rail", most * 1.25 / (CONTACT * neck ** 2 / 6), ALONG)
    return out


def sag():
    """The same drawer by itself, all play taken up and the runner bent: how far its front hangs down at each stop, wherever its runners are.
    The tray is taken as stiff. The limits are for the parts as drawn; from a printer FAT off it is only worked out."""
    out = {}
    for fat in (0.0, FAT, -FAT):
        out[f"{fat:+.1f}"] = now = {"plays_mm": plays(fat)}
        for stop, limit in SAG.items():
            drops = [hangs(stop, at, 0.0, fat)["drops"] for at in np.linspace(*R.runner_range(stop), 9)]
            now[f"at_{stop:g}_mm"] = drop = [round(min(drops), 2), round(max(drops), 2)]
            need(fat or max(drops) <= limit, stop=stop, limit=limit, front_drops_mm=drop)
    return out


def leaning(m, high, y):
    """A part, y further out, each point of it moved up by high(where it is then)."""
    return pulled(m, y).warp_batch(lambda v: v + np.c_[np.zeros((len(v), 2)), high(v[:, 1])])


def over_floor(floor, fat=0.0):
    """The least that is left between the heaviest drawer's underside, as it hangs and leans by its own weight, and what is under it, all the way out and wherever its runners are."""
    side, over = tray("left", 0.0, fat).translate((0, 0, R.MID - R.CHANNEL_MID)), {}
    floor = floor ^ block(R.WALL - 1, 0, XC, M.DEPTH, M.FRAME_AT[2], 4)
    for y in [*way(FIRST), *(o for o in way(FULL) if o > FIRST)]:
        for at in places(y):
            m = leaning(side, hangs(y, at, 0.0, fat)["drawer"], y)
            over[y] = min(over.get(y, math.inf), last_free(-1.0, 2.0, lambda d: ov(floor, m.translate((0, 0, -d))) > TOUCH))
    worst = min(over, key=over.get)
    return {"over_mm": over[worst], "with_the_drawer_out_mm": worst, "shut_mm": over[0.0]}


def off_the_floor():
    """The same drawer, all the way from shut to fully out, wherever its runners are: as it hangs there by its own weight, its underside
    stays over the bay's floor, whose front edge is where it comes nearest; and a runner whose inner end that lifts stays under a small bay's
    roof. Also from a printer FAT thin, whose joints have the most play."""
    roof, out = M.FRAME_AT[2] + M.T + M.BAYS["small"].h, {}
    for fat in (0.0, -FAT):
        rides, under = runner("left", fat).translate((0, 0, R.RUN_MID - R.CHANNEL_MID)), math.inf
        for y in [*way(FIRST), *(o for o in way(FULL) if o > FIRST)]:
            for at in places(y):
                under = min(under, roof - (leaning(rides, hangs(y, at, 0.0, fat)["runner"], at) ^ block(-20, M.MOUTH, 20, M.DEPTH + 25, 0, 60)).bounding_box()[5])
        floor = over_floor(frame(fat), fat)
        out[f"{fat:+.1f}"] = need(floor["over_mm"] > 0 and under > 0, fat=fat, tray_over_floor_mm=floor["over_mm"], with_the_drawer_out_mm=floor["with_the_drawer_out_mm"],
                                  shut_mm=floor["shut_mm"], runner_under_roof_mm=round(under, 2))
    return out


def bending(which, fat=0.0):
    """Its hinge: where its finger turns, in y; how hard that is, N mm for each radian; and what it is stretched by that, at most, for each radian."""
    root, end, *_ = R.HINGE[which]
    s = (np.arange(200) + 0.5) * (root - end) / 200
    inner, outer = R.hinge_faces(which, s)
    thick = inner - outer + 2 * fat                              # it stands on the bed
    soft = 12 / (E_PLA * R.FINGER_TOP * thick ** 3)
    one = 1 / (soft.sum() * s[0] * 2)                            # N mm bend all of it by a radian
    return end + (s * soft).sum() / soft.sum(), one, (one * soft * thick / 2).max()


@functools.cache
def rests(which, fat=0.0):
    """What a stop's lug pushes a finger with, as the box they share just past the stop; and how far the finger's free end can go outward there, until its tail meets its post, and until it meets the lug's side."""
    at, stop = (R.AHEAD, R.ON_RUNNER)[which], R.STOP_Y[which]
    free = R.fingers(0) ^ block(-20, 0, 20, stop - fat - 0.05, -1, 40) - block(-20, 0, 20, R.ROOMS[which][0], -1, 40)
    free, posts, run = printed_off("rail", free, fat), printed_off("rail", R.bar(), fat), runner("left", fat).translate((0, at, 0))
    gaps = [last_free(0.0, 2.0, lambda d: ov(free.translate((-d, 0, 0)), other) > TOUCH) for other in (posts, run)]
    return max((runner("left", fat) ^ pulled(tray("left", 0, fat), at + 0.3 - 2 * fat)).decompose(), key=lambda m: m.volume()).bounding_box(), gaps


@functools.lru_cache(maxsize=1)                                  # one takes three quarters of a GB
def finger_bends(which, force, fat=0.0):
    """A finger as bricks, pushed so hard at its stop by the lug: the bricks, where something can push on it (the lug's back, its post, the lug's side), and where its corners go under each of these. The lug pushes higher than the post
    holds: so it twists, too."""
    (x0, _, z0, x1, _, z1), _ = rests(which, fat)
    (root, end, thick, lean), stop, free, tail, (side, _), low = R.HINGE[which], R.STOP_Y[which] - fat, R.END[which] - fat, R.STOP_Y[which] - R.TAIL_L - fat, R.BLADE_X, R.TAIL[0] - fat
    side, inside_ = side - fat, side + thick + fat

    def steps(a, b, wide):
        return np.linspace(a, b, max(1, round((b - a) / wide)) + 1)
    xs = np.unique(np.round(np.r_[R.THICK - fat, -2.2, steps(x0, x1, 0.45), steps(low, side, 0.45), side - 0.12, side - 0.24, steps(side, inside_, 0.22), inside_ + 0.12, inside_ + 0.25, R.BLADE_X[1] + fat], 4))
    xs = xs[np.r_[True, np.diff(xs) > 0.06]]
    ys = np.unique(np.round(np.r_[steps(tail, free, 1), steps(free, stop, 0.7), steps(stop, end, 0.45), steps(end, root - fat, PATCH)], 4))
    zs = np.unique(np.round(np.r_[0, steps(R.FOOT, R.LOW, 1), steps(z0, z1, 1), steps(z1, R.FINGER_TOP, PATCH)], 4))
    m = Bricks(printed_off("rail", R.fingers(0), fat), xs, ys, zs, lambda y: lean * max(0.0, y - end), E_PLA, force, stop)
    at, (a, b) = np.argmin(np.abs(ys - stop)), (np.argmin(np.abs(xs - v)) for v in (low, side))
    lug = [(at, m.way(i, k, 1)) for i in range(len(xs)) for k in range(len(zs)) if x0 - 0.06 <= xs[i] <= x1 - 0.02 and z0 - 1e-3 <= zs[k] <= z1 + 1e-3 and m.there[at, m.way(i, k, 1)]]
    post = [(j, m.way(a, k, 0)) for j in range(at) for k in range(len(zs)) if ys[j] <= R.STOP_Y[which] - 0.4 + fat and R.FOOT - 1e-3 <= zs[k] <= R.LOW + 1e-3]
    beside = [(j, m.way(b, k, 0)) for j in range(at + 1) for k in range(len(zs)) if ys[j] >= free - 1e-3 and z0 - 1e-3 <= zs[k] <= z1 + 1e-3]
    where = lug + post + beside
    loads = np.zeros((len(ys), 3 * len(xs) * len(zs), len(where)))
    loads[(*np.transpose(where), range(len(where)))] = 1
    return m, [len(lug), len(post), len(beside)], where, m.moved(loads)


def finger_bears(which, force, gaps, fat=0.0):
    """MPa in a finger that is pushed so hard at its stop, at most, in its hinge, in the rest of it and in its tail, not where things press on it; and how hard its post and the lug's side hold its free end, and how far from its own root the post is held on average: so far away these two are (None: not there)."""
    m, many, where, u = finger_bends(which, force, fat)
    ways, lug = np.transpose(where), np.repeat((1.0, 0.0, 0.0), many)
    here = np.repeat([True] + [gap is not None for gap in gaps], many)
    apart, opens = np.repeat([0.0] + [gap or 0.0 for gap in gaps], many)[here], u[tuple(ways)][np.ix_(here, here)]
    lug, less, more, on = lug[here], 0.0, None, range(many[0])
    push, far = 0 * lug, 0.05                                     # so far the lug goes, all of it alike. At first the finger may give way under it, until its free end is held
    while abs(push @ lug - force) > force / 500:
        push, on = settle(opens, apart - lug * far, on)
        less, more = (far, more) if push @ lug < force else (less, far)
        need(far < 5 and (more is None or more - less > 1e-9), finger=which, pushed_so_hard_n=push @ lug)
        far = (less + more) / 2 if more else 2 * far
    whole = np.zeros(len(here))
    whole[here] = push
    y, _, _, mpa = m.stress(u @ whole).T
    stop, (root, end, *_) = R.STOP_Y[which], R.HINGE[which]
    parts = {"hinge": (y > end) & (y < root - 0.3), "finger": (y > stop + 2.5) & (y < end), "tail": y < stop - 0.7}
    held = [float(v.sum()) for v in np.split(whole, np.cumsum(many)[:2])[1:]]
    on_post = slice(many[0], sum(many[:2]))
    return {name: float(mpa[there].max()) for name, there in parts.items()}, held, float(whole[on_post] @ (m.ys[ways[0][on_post]] - R.ROOMS[which][0])) / max(held[0], 0.1)


def flat_on(m):
    """Seen from the runner: (y, up from the channel's middle)."""
    return m.transform([[0, 1, 0, 0], [0, 0, 1, -R.CHANNEL_MID], [1, 0, 0, 0]])


@functools.cache
def coil(fat=0.0):
    """A spring as pixels, as it lies in its pocket and seen from there; and how thick it is."""
    x0, *_, x1, _, _ = spring("left", fat).bounding_box()
    return Flat(flat_on(spring("left", fat)).slice((x0 + x1) / 2), 0.1), x1 - x0


@functools.cache
def cushions():
    """The heaviest drawer, pulled open at SPEED, meets a stop with its two springs: how far they give and how hard they push then, by the shape they really have; and what their plastic is stretched: along the
    beams' edges, and in the slots' round ends, where it is most. Each gives SOFT at least and bends no more than SNAP and ENDS. With one release held the other side's spring takes all of it alone, or all of
    PULL: then its beams meet, which is reckoned, and along them it stays under what the plastic stands (ALONG); in the ends of some slots it yields. Also from a printer FAT off. It bends in its layers. Friction is left out."""
    whole, out = heaviest()[0] * SPEED ** 2 / 2, {}              # g (m/s)2 is N mm
    straight, beams = R.SPRING_H[0] - R.SLOT[0] / 2, R.SPRING_Y + R.SPRING_L
    for fat in (0.0, FAT, -FAT):
        flat, wide = coil(fat)
        n = E_PETG * wide
        steps = squeezed(flat, R.STOP_H - R.STOP_NOSE + fat, whole / n, PULL / n)

        def when(what, much):
            """So far, so hard, and stretched: as it takes up so much, or pushes so hard."""
            k = next(k for k, step in enumerate(steps) if step[what] >= much / n)
            a, b = steps[k - 1], steps[k]
            f = (much / n - a[what]) / (b[what] - a[what])
            at, most = flat.edge(a[3] + f * (b[3] - a[3]))
            on = at[:, 0] < beams
            beam = on & (abs(at[:, 1]) <= straight)
            return {"gives_mm": round(a[0] + f * (b[0] - a[0]), 2), "pushes_n": round(float(a[1] + f * (b[1] - a[1])) * n, 1), "beams_pct": round(float(max(most[beam])) * FINER, 2), "slots_ends_pct": round(float(max(most[on])) * FINER, 2)}
        both, one, pull = when(2, whole / 2), when(2, whole), when(1, PULL)
        need(both["gives_mm"] >= SOFT and both["beams_pct"] <= SNAP and both["slots_ends_pct"] <= ENDS, fat=fat, both_sides=both, one_side=one, pull=pull)
        for case, now in (("one side", one), ("pull", pull)):
            now |= bears(f"spring, {case}, {fat:+.1f}", E_PETG * now["beams_pct"] / 100, ALONG, 1.0)
        out[f"{fat:+.1f}"] = {"both sides": both, "one side": one, "pulled by one side": pull, "beams_meet_after_mm": next((round(s[0], 1) for s in steps if s[4]), None)}
    return out


def yank():
    """The same drawer at either stop, or somebody pulls at it there with PULL. If one side's release is held the other side takes all of that: it stands PULL as often as anything has to, and the knock, as hard
    as its spring passes it on, SELDOM times. A finger gets pressed further in by it, until its free end rests on its post or on the lug's side: whichever is met first, for the tray and the runner have play sideways, so each is tried,
    and the post alone. A printer FAT off changes how far away they are, and the finger: from a thin one it stands PULL SELDOM times only."""
    knocks, out = {fat: v["one side"]["pushes_n"] for fat, v in zip((0.0, FAT, -FAT), cushions().values())}, {}
    knock = max(knocks.values())
    force = max(PULL, knock * SELDOM / OVER)                     # so what stands this OVER times stands both
    out |= {"pull_n": PULL, "knock_on_one_side_n": knocks, "reckoned_with_n": round(force, 1)}
    for which, name in enumerate(("first", "full")):
        for fat, hard in knocks.items():
            post, side = rests(which, fat)[1]
            for case, n, over in (("pull", PULL, SELDOM if fat < 0 else OVER), ("knock", hard, SELDOM)):
                for rest, gaps in (("post", (post, None)), ("lug's side", (post, side))):
                    mpa, (on_post, on_side), arm = finger_bears(which, n, gaps, fat)
                    worst = max(mpa, key=mpa.get)
                    out[f"{name}, {fat:+.1f}, {case}, on {rest}"] = {"gap_mm": gaps[rest != "post"], "rests_n": round(on_post + on_side, 1), "most_in": worst, **bears(f"{name} finger, {fat:+.1f}, {case}, on {rest}", mpa[worst], ALONG, over),
                                                                "post": bears(f"{name} finger's post", on_post * arm / (R.LOW * R.POST ** 2 / 6), ALONG, over)["times_over"] if on_post else None}
    # the same force, on through the runner into the frame
    foot = R.RUN_MID - R.RUN_H + R.UNDER                         # where the lug begins
    lug_y, arm = R.LUG_L + foot - R.LUG_Z, foot - R.LUG_Z        # as if all of it pressed at the lug's end
    out["lug"] = bears("lug", force * arm / ((R.LUG_X[1] - R.LUG_X[0]) * lug_y ** 2 / 6), ALONG)
    stop = R.runner_stop_at("left", 0)
    met = (frame() ^ pulled(stop, R.JOINT + 0.3)).bounding_box()
    need(met[3] < R.RUN_X[0], stop="full", runner_stop_meets_up_to_x=met[3])                        # outside its hole: that turns it further out
    out["runner stop, pressed"] = bears("runner stop, pressed", force / face(frame(), stop, R.JOINT), BEARING)
    (ear, deep, *_), (_, split) = R.EAR, R.SPLIT
    halves = 2 * ((ear - split) * deep + (R.STOP_H - split) * (R.STOP_X[1] - R.STOP_X[0] - deep))           # where the tweezers' steps are
    out["runner stop's halves"] = bears("runner stop's halves", force / halves, ALONG)
    out["runner stop in its hole"] = bears("runner stop in its hole", force / face(R.runner_stop(), R.runner(), 0.0), BEARING)
    out["spring on frame"] = bears("spring on frame", force / face(B.frame(), R.spring(), 0.0), BEARING)
    return out


# ---------------------------------------------------------------- printing, and the test (checks_fittings.py runs that)
def parts():
    """By their files' names. The channel is a frame, whose walls checks_frame.py looks through; the rail is a tray's side, behind its front end."""
    return {"channel": B.frame(), "runner": R.runner(), "runner-stop": R.runner_stop(), "runner-spring": R.spring(), "rail": TP.tray_side("left") ^ block(-20, F.END, 20, M.DEPTH + 25, -1, 100)}


def any_printer():
    """All of it again from a printer whose outlines are FAT off, either way."""
    return {f"{fat:+.1f}": {"slides_mm3": slides(fat)["most_mm3"], "first_stop": first_stop(fat), "full_stop": full_stop(fat)} for fat in (FAT, -FAT)}


def test_is_real():
    """The test's pieces are cut from the real parts, whole: nothing of them is anywhere else. Each is one solid that prints, and together
    they stop where the real ones do."""
    test, real = TP.runner_test(), parts()
    extra = {name: round(m.volume() - ov(m, real[name]), 2) + 0.0 for name, m in test.items()}
    need(all(abs(v) < 0.01 for v in extra.values()), not_in_the_real_part_mm3=extra)
    rides = (test["runner"] + R.runner_stop()).translate((0, 0, R.CHANNEL_MID - R.RUN_MID))
    moves, still = test["rail"].translate((0, 0, R.CHANNEL_MID - R.MID)), test["channel"] + R.spring()
    at = {"runner": meets(still, rides, R.JOINT), "first": meets(rides, moves, R.AHEAD), "full": meets(rides, moves, R.ON_RUNNER)}
    faces = [face(still, rides, at["runner"]), face(rides, moves, at["first"]), face(rides, moves, at["full"])]
    long = {name: round(m.bounding_box()[4] - m.bounding_box()[1], 1) for name, m in test.items()}
    behind = test["channel"].bounding_box()[4] - R.spring().bounding_box()[4]                   # its arms have to be in it too
    return need(min(faces) >= FACE and behind >= 1 and abs(at["runner"] + at["first"] - FIRST) <= 1 and abs(at["runner"] + at["full"] - FULL) <= 1, stops_at_mm=at, faces_mm2=faces, channel_behind_the_arms_mm=round(behind, 2)) | {
        "not_in_the_real_part_mm3": extra, "long_mm": long, "cm3": solids(test), "prints": printable(test)}


def rail_checks(tell=None) -> dict:
    """What a drawer runs in: raises AssertionError with the check's name and its numbers."""
    return run({"whole": lambda: solids(parts()), "sides_apart": sides_apart, "slides": slides, "first_stop": first_stop, "full_stop": full_stop,
                "arms_again": arms_again, "one_hand": one_hand, "leaves": leaves, "small_parts_fit": small_parts_fit, "stop_comes_out": stop_comes_out, "with_divider": with_divider, "nothing_soft": nothing_soft, "one_shape": one_shape,
                "divider_room": divider_room, "bolts_can_catch": bolts_can_catch, "cushions": cushions, "yank": yank, "reach": reach, "turns_free": turns_free,
                "held_sideways": held_sideways, "overlap": overlap, "strong": strong, "sag": sag, "off_the_floor": off_the_floor, "any_printer": any_printer,
                "walls": lambda: thick({name: m for name, m in parts().items() if name != "channel"}), "prints": lambda: printable(parts())}, tell)
