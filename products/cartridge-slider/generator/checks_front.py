"""The checks of what shuts a bay: front.py. Run them with checks.py.

Both fronts are looked at in the real frame, the small ones with its divider in. Out means pulled out along y; turn is the knob's, 0 locked and 90 free.

What carries the locked front: its bolts, behind the first stop's ledges. The cord and a hand push and pull it out, the bolts' tips hold on
the ledges, their bars in the front's own tunnels. The tray and its hooks only come along, so they are weighed with a pull on an open drawer.
"""
import functools
import itertools
import math

import numpy as np

import checks_joints as C
import checks_rail as CR
import frame as B
import front as F
import joints as J
import module as M
import rail as R
import tests as TP
from module import DRAWER_STEP, XC, along_y, ov, sweep
from geometry import CrossSection, JoinType, Manifold, add, block, circle, inside, poly, rect, to_mesh              # after module, which says where it is
from checks_frame import bar_step, divider, divider_at, home
from checks_shared import (ACROSS, ALONG, BEARING, E_PETG, E_PLA, FAT, MU, OVER, RUB, TOUCH, across, bears, last_free, need, printable,
                           printed_off, pulled, run, section, solids, thick)

TURNS = tuple(range(90, -1, -3))
FACE = 5.0          # mm2: what holds on a ledge, a side, at least
DRAWN_IN = (0.8, 1.2)        # mm: how far the last of the turn pulls the front in
TORQUE = 400.0      # N mm: all that thumb and finger are asked for
SPONGE_MPA = (0.014, 0.034)  # how hard the softest and the firmest soft sponge press, squeezed a quarter (ASTM D1056, 2C1) ...
FIRM = 0.062        # ... and the next grade's firmest (2C2): only told, for a cord sold as "medium" is that
WEDGE_MU, SOME_LEFT = 0.4, 0.05          # a friction at which no bolt may wedge, dusty or dry plastic's (assumed); of 1 N, so much at least moves it then
SPONGE_MU = 0.5     # its friction (assumed)
FELT = 20.0         # N mm: a knob's click that a hand can feel, from any printer: as a small rotary switch's (assumed), about 1.5 N at the end of the bar
PULL, TWIST = 60.0, 1000.0   # N on the shut front, N mm on its knob: what they have to bear
SHOVE = 30.0        # N along the knob's bar, on its end: a thumb that slips along it (assumed)
CLICK = (3.0, 6.0)  # N: what opens a drawer that nothing else holds
SPONGE = (0.5, 1.0)          # mm: the least and the most the pull front's strip may be squeezed (assumed)
TILTED = 0.3        # mm: so much at least the cord is still squeezed where the front leans away from it ...
TILTED_OFF = 0.25   # ... and so much where a printer FAT off puts the divider's bar higher or deeper than the frame's edge
SNAP, BEND = 2.0, 0.6        # %: what PETG may bend once, and each time (assumed)
SLIP, PUSH = 0.02, 80.0      # mm, N: for the hooks
CARD_HOLDS = 0.5    # mm: so much of a card's rim at least is behind the front's face, above and below, from any printer
CARD_BESIDE = 3.5   # mm: of the front's face at least between a card and the knob
FINGER = (16.0, 13.0)        # mm: a thumb or a finger beside the knob's bar: along it, and thick
PLAY_X, PLAY_Z = 0.32, 0.9   # mm: a shut drawer can go so far to either side and up in its runners; measured by play()
HANGS = F.HOOK_OVER # mm: a front hangs so much lower on its hooks than it is drawn
PATTERN = "hexagons"         # where both are alike
HEXAGONS = 3.0, 6.6, F.FIELD if M.OUT != M.TODAY else {"small": (5, 4), "tall": (5, 9)}   # the picture's: their corners' radius, from one to the next, and how many (on a front of another size
                    # so many as go on it)


# ---------------------------------------------------------------- the parts, where they are
def divided(bay):
    """Whether a divider is beside that bay: two small ones have one between them, a low frame's only bay has none."""
    return M.BAYS[bay].drawers > 1


@functools.cache
def frame(bay, fat=0.0):
    """For small drawers with its divider, which shut fronts press on its seat: there the two are one."""
    return printed_off("frame", B.frame(), fat) + (Manifold() if not divided(bay) else divider_at(0.0, 0.0, fat) if fat else B.divider())


@functools.cache
def fixed(bay, fat=0.0):
    """What of the drawer stays as the knob turns."""
    return {"front": printed_off(f"front-knob-{bay}", F.knob_front(bay, PATTERN), fat), "tray": printed_off("tray", TP.tray_end(bay), fat),
            "roof": printed_off(f"knob-roof-{bay}", F.roof(bay), fat)}


@functools.cache
def turning(bay, turn, fat=0.0):
    """What moves with it. A printer's fault turns with a part, so it is put on as a part is drawn, locked."""
    def at(name, m):
        return F.turned(printed_off(name, m, fat), bay, turn)
    now = {name: F.turned(m, bay, -turn) for name, m in F.drive(bay, turn, 2 * fat).items()}
    left, right = (printed_off(f"bolt-{bay}", b, fat) for b in F.bolts(bay, turn))
    return {"knob": at(f"knob-{bay}", F.knob(bay, 0)), "bar": at(f"knob-bar-{bay}", F.knob_bar(bay, 0)),
            **{name: at(name, m) for name, m in now.items()}, "left bolt": left, "right bolt": right}


def bolts(bay, turn, fat=0.0):
    return add([m for name, m in turning(bay, turn, fat).items() if "bolt" in name])


def rubs(parts, others=()):
    """{which two: mm3} of all pairs of parts that overlap, and of parts with others."""
    names = list(parts)
    pairs = [(a, b, parts[a], parts[b]) for i, a in enumerate(names) for b in names[i + 1:]]
    pairs += [(a, name, parts[a], m) for a in names for name, m in dict(others).items()]
    return {f"{a}, {b}": v for a, b, m, n in pairs if (v := ov(m, n)) > RUB}


@functools.cache
def out_at(bay, turn, fat=0.0):
    """How far out the front can stand with the knob turned so: as far as its bolts are from their ledges. None if they don't hold it."""
    m = bolts(bay, turn, fat)
    return last_free(-1.0, 3.0, lambda y: ov(frame(bay, fat), pulled(m, y)) > TOUCH, 3) if ov(frame(bay, fat), pulled(m, 3.0)) > TOUCH else None


def cord_long(bay):
    """mm: along its middle."""
    b = M.BAYS[bay]
    return 2 * (b.w + b.h + 4 * F.CORD_AT) - 8 * F.CORD_R + 2 * math.pi * F.CORD_R


def sponge_n(squeezed, mpa, n=1.0):
    """N a mm of the round cord: a rubber cylinder's (Lindley: 1.25 E D (squeeze / D)^1.5, without the last part, for sponge doesn't fill
    up), E from how hard the sheet presses at a quarter."""
    return 1.25 * mpa / 0.25 * F.CORD * (max(squeezed, 0.0) / F.CORD) ** 1.5 * n


def cord_n(bay, out, mpa=SPONGE_MPA[1]):
    """N on the front, stood out so far from where it is drawn shut."""
    return sponge_n(F.SQUEEZE - out, mpa) * cord_long(bay)


def parts(bay):
    """What is printed for this bay's fronts, by their files' names."""
    return {**{f"front-knob-{bay}-{p}": F.knob_front(bay, p) for p in F.PATTERNS}, f"knob-{bay}": F.knob(bay, 0), f"knob-bar-{bay}": F.knob_bar(bay, 0),
            f"knob-roof-{bay}": F.roof(bay), **F.drive(bay), f"bolt-{bay}-left": F.bolts(bay, 0)[0], f"bolt-{bay}-right": F.bolts(bay, 0)[1],
            f"front-pull-{bay}": F.pull_front(bay), f"card-knob-{bay}": F.card_blank(bay, "knob")}


# ---------------------------------------------------------------- the knob front
def whole(bay):
    """Every part one watertight solid; the cords and the strip closed rings."""
    for name, m in (("cord", F.cord(bay, False)), ("knob's ring", F.knob_ring(bay, False)), ("strip", F.strip(bay, False))):
        need(len(m.decompose()) == 1 and m.genus() == 1, ring=name, pieces=len(m.decompose()), holes_through=m.genus())
    return solids(parts(bay))


def play(bay):
    """How far a shut drawer goes aside and up in its runners: what the numbers above say."""
    runner, tray, still = R.runner_at("left", 0), TP.tray_side("left"), B.frame()
    out = sum(last_free(0.0, 2.0, lambda d: ov(a, b.translate((-d, 0, 0))) > RUB) for a, b in ((still, runner), (runner, tray)))
    up = sum(last_free(0.0, 2.0, lambda d: ov(a, b.translate((0, 0, d))) > RUB) for a, b in ((still, runner), (runner, tray)))
    return need(out <= PLAY_X + 0.01 and up <= PLAY_Z + 0.01, aside_mm=round(out, 2), up_mm=round(up, 2))


def goes_together(bay):
    """In the order of front.py: the bar into the knob, along its groove; the ring round it; both into the front from behind; the roof after
    them; the bolts from the sides, under it; the cam from behind, onto the knob and the bolts; and the whole onto the tray. Then nothing comes off:
    the bar can't slide in its groove, the knob can't go forward, the bolts not back, the roof not down or back and not round, the cam not off."""
    front, tray, roof = fixed(bay).values()
    now = turning(bay, 0)
    knob, bar, left, right, (cam,) = now["knob"], now["bar"], now["left bolt"], now["right bolt"], [now[name] for name in F.drive(bay)]
    way = {"bar into knob": sweep(knob, bar, (1, 0, 0), 30, 1.0), "knob into front": sweep(front, knob + bar, (0, 1, 0), 40, 1.0),
           "roof": sweep(front + knob, roof, (0, 1, 0), 20, 0.5),
           "left bolt into front": sweep(front + knob + roof, left, (-1, 0, 0), 60, 1.0), "right bolt": sweep(front + knob + roof, right, (1, 0, 0), 60, 1.0),
           "cam onto it": sweep(front + knob + roof + left + right, cam, (0, 1, 0), 20, 0.5),
           "front onto tray": sweep(tray - add(F.hooks(bay)), front + roof + left + right + cam, (0, -1, 0), 25, 0.5)}
    held = {"bar, along": min(ov(front + knob, bar.translate((s * 0.6, 0, 0))) for s in (-1, 1)), "bar, out": ov(knob, pulled(bar, 0.6)),
            "knob, out": ov(front, pulled(knob, 0.6)), "left bolt, back": ov(front, pulled(left, -0.6)), "right bolt, back": ov(front, pulled(right, -0.6)),
            "roof, turned": min(ov(front, roof.translate((-XC, 0, -F.AXIS[bay])).rotate((0, a, 0)).translate((XC, 0, F.AXIS[bay]))) for a in (-3, 3)),
            "roof, down": ov(left + right, roof.translate((0, 0, -0.6))), "roof, back": ov(cam, pulled(roof, -0.6)), "cam, back": ov(tray, pulled(cam, -0.6))}
    slides = [last_free(0.0, 2.0, lambda d: ov(front + knob, bar.translate((s * d, 0, 0))) > RUB) for s in (-1, 1)]
    return need(max(way.values()) <= RUB and min(held.values()) >= 1.0 and max(slides) <= 0.5, on_the_way_mm3=way, held_mm3=held, bar_slides_mm=slides)


def turns(bay, fat=0.0):
    """The front shut and its knob turned from free to locked, nothing overlaps anything: neither where the bolts draw it to, up to 0.1 further in than
    locked, nor stood out as far as they let the cord push it, nor with the front hanging as low on its hooks as it can."""
    frame_ = frame(bay, fat)
    for turn in TURNS:
        out = min(F.SQUEEZE, o) if (o := out_at(bay, turn, fat)) is not None else F.SQUEEZE
        drawn = fixed(bay, fat) | turning(bay, turn, fat)
        now = {name: pulled(m, min(out - 0.002, 0.0)) for name, m in drawn.items()}
        found, still = rubs(now, {"frame": frame_}), {name: pulled(m, out) for name, m in drawn.items()}
        found |= {f"{pair} at {out} out": v for pair, v in rubs({k: still[k] for k in ("tray", "left bolt", "right bolt", "front")}, {"frame": frame_}).items()}
        low = {name: m.translate((0, 0, fat - HANGS)) for name, m in now.items() if name != "tray"}
        found |= {f"{pair}, hung low": v for pair, v in rubs(low, {"frame": frame_, "tray": now["tray"]}).items() if "tray" in pair or "frame" in pair}
        need(not found, turn=turn, fat=fat, overlap_mm3=found)
    return {"turns": len(TURNS), "overlap_mm3": 0.0}


def anywhere(bay):
    """The same with the drawer anywhere in the play of its runners: to either side and up, as far as the front's plug lets it. Aside, one bolt's slope is
    further on its ledge than drawn, so the front is drawn in deeper on the way; there is room for that at the plate's back."""
    front, deepest = F.knob_front(bay, PATTERN), {}
    up = last_free(0.0, PLAY_Z + HANGS, lambda d: ov(frame(bay), front.translate((0, 0, d))) > TOUCH)
    need(up < 0.8, front_goes_up_mm=up, to_the_one_over_it_mm=0.8)
    for dz in (0.0, up / 2, up):
        for dx in (-PLAY_X, 0.0, PLAY_X):
            for turn in (90, 75, 60, 52, 48, 44, 30, 0):
                m = (bolts(bay, turn) + front).translate((dx, 0, dz))
                need(ov(frame(bay), pulled(m, F.BACK + 0.05)) <= RUB, turn=turn, aside_mm=dx, up_mm=dz)
                deepest[turn] = min(deepest.get(turn, 1.0), last_free(F.BACK + 0.05, 1.0, lambda y: ov(frame(bay), pulled(m, y)) > TOUCH))
    return need(min(deepest.values()) >= F.BACK + 0.1, up_mm=up, aside_mm=PLAY_X, stands_out_mm=deepest)


def tips(bay):
    """Each end of a bolt that holds on a ledge: (side, level)."""
    return [(s, k) for s in ("left", "right") for k in range(len(F.TIPS[bay]))]


def shares(bay, z):
    """How a side's tips, lowest first, share what pulls the front out at the height z: by their levers."""
    if len(F.TIPS[bay]) < 2:
        return [1.0]
    low, high = (k * DRAWER_STEP + sum(tip) / 2 for k, tip in enumerate(F.TIPS[bay]))
    upper = min(max((z - low) / (high - low), 0.0), 1.0)
    return [1 - upper, upper]


def middle_of(bay):
    """The height of the cord's middle, where it pushes."""
    return M.BAYS[bay].h / 2 - M.GAP


def of_tip(m, side, level):
    x0, x1 = (-20, XC) if side == "left" else (XC, M.OUT[0])
    return m ^ block(x0, -60, x1, 60, level * DRAWER_STEP - 1, level * DRAWER_STEP + 40)


def locks(bay, fat=0.0):
    """Locked, a pull has the ledges in its way, at every end of a bolt. Free, the bolts leave through the mouth and past the ledges with 0.3 mm to
    spare (from a fat printer, what is left of it)."""
    m, face = pulled(bolts(bay, 0, fat), 1.5), {}
    for side, level in tips(bay):
        met = frame(bay, fat) ^ of_tip(m, side, level)
        face[f"{side} {level}"] = round(met.rotate((-90, 0, 0)).project().area(), 1)
    free, still = bolts(bay, 90, fat), frame(bay, fat) ^ block(-6, 0, 2 * XC + 6, 30, -1, 60)
    gap = min(still.min_gap(pulled(free, y), 2.0) for y in np.arange(0, 32, 0.5))
    return need(min(face.values()) >= FACE and gap >= 0.3 - 2 * max(fat, 0.0) - 1e-3, holds_on_mm2=face, free_by_mm=round(gap, 2))


def pulls_in(bay):
    """How far out the front stands as the bolts first catch, and locked: the last of the turn draws it in by the difference."""
    outs = {turn: out_at(bay, turn) for turn in range(90, -1, -1)}
    caught = {turn: out for turn, out in outs.items() if out is not None}
    first = max(caught)
    way = caught[first] - caught[0]
    return need(DRAWN_IN[0] <= way <= DRAWN_IN[1] and abs(caught[0]) <= 0.03 and caught[first] < F.SQUEEZE and 90 not in caught, drawn_in_mm=round(way, 2),
                locked_out_mm=caught[0], catches_at_turn=first, cord_squeezed_then_mm=round(F.SQUEEZE - caught[first], 2))


@functools.cache
def leaf(bay, fat=0.0):
    """The cam's leaf half way round. {where the cam is: (how far the bore bends the leaf, N on its bump, the strain in %, N mm at the knob to press it out of
    its notch)}: "aside", where the leaf itself pushes it, as far as its rim lets it; and "toward" the leaf, as far, where the bolts' pins may push it."""
    front, a, out = fixed(bay, fat)["front"], math.radians(F.LEAF_AT + 45), {}
    thick_, long, wide = F.LEAF[0] + 2 * fat, F.LEAF_LONG[bay], F.CAM_Y[1] - F.CAM_Y[0]
    bow = F.BORE[bay] - F.CAM_CLR - F.LEAF[0] / 2                # its middle's radius: it bends as a part of a hoop does
    turns_, stiff = long / bow, E_PETG * wide * thick_ ** 3 / 12
    for where, to in (("aside", -1), ("toward", 1)):
        def over(pressed, d):
            m = printed_off(f"knob-cam-{bay}", F.cam(bay, pressed), fat)
            return ov(front, F.turned(m, bay, 45).translate((to * d * math.cos(a), 0, to * d * math.sin(a)))) > TOUCH
        goes = last_free(0.0, 1.5, lambda d: over(F.LEAF_ROOM, d)) - 0.01
        bends = last_free(F.LEAF_ROOM, 0.0, lambda pressed: over(pressed, goes))
        force = bends * stiff / bow ** 3 / (turns_ / 2 - math.sin(2 * turns_) / 4)
        strain = 100 * force * bow * math.sin(min(turns_, math.pi / 2)) * thick_ / 2 / stiff
        out[where] = bends, force, strain, force * math.tan(math.radians(F.LEAF_FLANK) + math.atan(MU)) * F.BORE[bay]
    return out


def shaft_drag(bay, mpa=SPONGE_MPA[1]):
    """N mm: the knob's ring, squeezed between it and the front."""
    r = F.BORE[bay]
    return sponge_n(F.CORD - F.RING_H, mpa) * 2 * math.pi * r * SPONGE_MU * r


@functools.cache
def on_ledge(bay, level):
    """What one tip does, by how far its bolt is out: (how far, how far out the front then stands), from where it first catches."""
    left, far = of_tip(F.bolts(bay, 0)[0], "left", level), np.arange(0, F.STROKE + 0.001, 0.05)
    still = frame(bay) ^ block(-20, 0, 10, 40, -10, 100)
    out = [last_free(-1.0, 3.0, lambda y: ov(still, pulled(left.translate((F.STROKE - s, 0, 0)), y)) > TOUCH, 3) for s in far]
    held = np.array([v < 2.9 for v in out])
    return far[held], np.array(out)[held]


def stands(bay, level, s):
    """(how far out a tip lets the front stand with its bolt s out, the slope there: how much that falls by a mm)."""
    far, out = on_ledge(bay, level)
    if s < far[0]:
        return F.SQUEEZE, 0.0
    k = min(max(int(np.searchsorted(far, s)), 1), len(far) - 1)
    return float(np.interp(s, far, out)), float((out[k - 1] - out[k]) / (far[k] - far[k - 1]))


# A bolt in its guides: what a push on its pin, the ledges and the friction of all it touches come to, as one solid body. The left one; the right one is its
# mirror image, but its pin is pushed the other way up.
WAYS = {"floor": (0, 0, -1), "ceiling": (0, 0, 1), "front": (0, -1, 0), "back": (0, 1, 0)}


@functools.cache
def guides(bay, s):
    """Where a bolt, s out, lies against what guides it, by which way it goes there: {way: [(its play, the corners of what touches), ...]}. The front and the
    roof in it, lifted as far as the bore lets it, each by itself: a bolt that tips meets one or the other first."""
    front = F.knob_front(bay, PATTERN) ^ block(-20, -1, XC + 12, F.HEAD_T + 1, -10, 100)
    roof, m, out = F.roof(bay), F.bolt(bay).translate((F.STROKE - s, 0, 0)), {}
    roof = roof.translate((0, 0, last_free(0.0, 1.0, lambda d: ov(front, roof.translate((0, 0, d))) > TOUCH, 3)))
    for name, way in WAYS.items():
        found = []
        for still in (front, roof) if name == "ceiling" else (front,):
            play_ = last_free(0.0, 1.5, lambda d: ov(still, m.translate(tuple(np.multiply(way, d)))) > TOUCH, 3)
            met = still ^ m.translate(tuple(np.multiply(way, play_ + 0.03)))
            if not met.is_empty():
                found.append((play_, np.unique(np.round(to_mesh(met).vertices, 2), axis=0)))
        out[name] = found
    return out


def corners(points):
    """Of points on a wall, across x and z: those round its outline."""
    outline = CrossSection.hull_points(np.unique(points[:, (0, 2)], axis=0)).simplify(0.2).to_polygons()[0]
    return np.array([(x, points[0, 1], z) for x, z in outline])


@functools.cache
def tips_over(bay, s):
    """How a bolt's inner end goes up: (its slope, where its outer end then lies on the floor, where the inner one meets a ceiling, both the points there)."""
    g = guides(bay, s)
    (low, floor), = g["floor"]
    outer = floor[floor[:, 0] < floor[:, 0].min() + 0.06]
    ways = [((low + play_) / (points[:, 0].max() - outer[0, 0]), points[points[:, 0] > points[:, 0].max() - 0.06]) for play_, points in g["ceiling"]]
    slope, inner = min(ways, key=lambda w: w[0])
    return slope, outer, inner


@functools.cache
def leans(bay, s):
    """Every way a bolt can lie in its guides at once: lists of (a point where it touches, the way the guide pushes it there). Up and down it tips one way or
    the other, or lies flat; to front and back it can twist and roll any way, and then touches in front with one side of its outline and behind with the
    other. More at once would need guides without play."""
    g = guides(bay, s)

    def at(points, way):
        return [(p, -np.array(WAYS[way], float)) for p in points]

    def end(points, x):
        """Its corners at one end."""
        there = points[np.abs(points[:, 0] - x) < 0.06]
        return there[np.isin(there[:, 1], (there[:, 1].min(), there[:, 1].max()))]
    (_, floor), (_, ceiling) = g["floor"][0], g["ceiling"][0]
    x = [(p[:, 0].min(), p[:, 0].max()) for p in (floor, ceiling)]
    _, outer, inner = tips_over(bay, s)
    in_up = at(end(inner, inner[:, 0].max()), "ceiling")
    upright = [at(end(outer, x[0][0]), "floor") + in_up, at(end(floor, x[0][1]), "floor") + at(end(ceiling, x[1][0]), "ceiling"),
               at(end(floor, x[0][0]), "floor") + at(end(floor, x[0][1]), "floor"), at(end(ceiling, x[1][0]), "ceiling") + in_up]
    front, back = corners(g["front"][0][1]), corners(g["back"][0][1])
    aside = [at(front, "front"), at(back, "back")]
    for points in (front, back):
        for p, q in zip(points, np.roll(points, -1, axis=0)):
            square = np.array((p[2] - q[2], 0.0, q[0] - p[0])) / np.linalg.norm(p - q)
            for v in (square, -square):
                a, b = front @ v, back @ v
                aside.append(at(front[a < a.min() + 0.03], "front") + at(back[b > b.max() - 0.03], "back"))
    names = [frozenset((tuple(p), tuple(n)) for p, n in a) for a in aside]
    aside = [a for a, name in zip(aside, names) if not any(name < other for other in names)]
    aside = list({frozenset((tuple(p), tuple(n)) for p, n in a): a for a in aside}.values())
    return [u + a for u in upright for a in aside]


def wrench(at, force):
    """A force and its three moments; those in cm, for the sums' sake."""
    return np.r_[force, np.cross(at, force) / 10]


@functools.cache
def sixes(n):
    return np.array(list(itertools.combinations(range(n), 6)))


def balances(forces, loads, free=False):
    """For each load, every way in which six of these forces, each as strong as need be, hold it, and together all that lies between: [their strengths, ...].
    What pushes can't pull, but the first may if it is free."""
    a, picks = np.array(forces).T, sixes(len(forces))
    some = a[:, picks].transpose(1, 0, 2)
    ok = np.abs(np.linalg.det(some)) > 1e-6
    strong, out = np.linalg.solve(some[ok], np.broadcast_to(-np.array(loads).T, (ok.sum(), 6, len(loads)))), []
    for x in strong.transpose(2, 0, 1):
        all_ = np.zeros((len(x), len(forces)))
        np.put_along_axis(all_, picks[ok], x, axis=1)
        out.append(all_[(all_[:, free:] > -1e-7).all(axis=1)])
    return out


def pushes_pin(bay, turn, side, opens, mu, holds=False):
    """What a track does to a bolt's pin half a degree before this turn: (mm the bolt goes a radian; where the pin is, as on the left bolt; the force on it as
    there, for 1 N along the bolt; N mm at the knob for that; and the force on the cam). Square to the track, and as the cam slides along it, that rubs.
    Holds: the same from the track's other side, which keeps back a bolt that runs ahead of the cam; the knob gives nothing for that."""
    way, turn = -1 if opens else 1, turn - 0.5
    rate = math.degrees(F.slide(turn - 0.5) - F.slide(turn + 0.5))
    x, z = F.pin_at(bay, turn, side)
    r = np.array((x - XC, z - F.AXIS[bay]))
    turns_ = np.array((r[1], -r[0])) * way                       # how the cam moves there, a radian
    slides = np.array((side * way * rate, 0.0)) - turns_
    slides /= np.linalg.norm(slides)
    square = np.array((-slides[1], slides[0]))
    way_ = -way if holds else way
    square *= np.sign(square[0] * side * way_)
    f = square - mu * slides
    need(f[0] * side * way_ > 0.1, turn=turn, track_locks=True)
    f /= abs(f[0])
    at = r - F.PIN * square                                      # where they touch
    return rate, (XC - abs(r[0]), z), (-side * f[0], f[1]), max(f @ np.array((at[1], -at[0])) * way, 0.0), -f


def rubbed(bay, s, opens, mu):
    """What the guides can do to a bolt that is s out and slides, by how it lies in them: [its forces and moments, for 1 N square to each place]."""
    way = -1 if opens else 1
    return [[wrench(p, n + (mu * way, 0, 0)) for p, n in lean] for lean in leans(bay, round(s, 1))]


def left_to_move(bay, turn, side, opens, mu):
    """Of 1 N along a bolt that the cam gives its pin, what the friction in the guides leaves to move it, when nothing else is on it. The rest grows with the
    push: with nothing left, or less, it is wedged, however hard the knob is turned, and with a load on the tips no better."""
    _, (x, z), (along, up), _, _ = pushes_pin(bay, turn, side, opens, mu)
    least = math.inf
    for lies in rubbed(bay, F.slide(turn - 0.5), opens, mu):
        for y in (F.CAM_Y[0], F.PIN_Y[1]):
            if len(ways := balances([wrench((x, y, z), (-along, 0, 0))] + lies, [wrench((x, y, z), (along, 0, up))], True)[0]):
                least = min(least, ways[:, 0].min())
    return need(least < math.inf, turn=turn, no_balance=True) and least


def never_wedges(bay):
    """Whichever way it turns, wherever it stands: a push of the cam moves the bolts, up to a friction of WEDGE_MU. By itself, a pin may only push where the
    guides hold the bolt on both sides of it, or its slant and the friction hold it fast."""
    out = {}
    for name, opens in (("shutting", False), ("opening", True)):
        left = {(turn, side): left_to_move(bay, turn, side, opens, WEDGE_MU) for turn in range(1, 91, 2) for side in (-1, 1)
                if pushes_pin(bay, turn, side, opens, WEDGE_MU)[0] > 1e-3}
        (turn, side), least = min(left.items(), key=lambda kv: kv[1])
        out[name] = {"left_of_1_n": round(float(least), 2), "at_turn": turn, "bolt": "left" if side < 0 else "right",
                     "wedged_at": sorted({t for (t, _), v in left.items() if v <= 0})}
    return need(min(v["left_of_1_n"] for v in out.values()) >= SOME_LEFT, mu=WEDGE_MU, **out)


def pushed(bay, s, mpa, opens=False, mu=MU):
    """The bolts s out, and the cord pressing on the front: ([N that pull at a side's tips, lowest first], [N that push them in, their friction with it], how
    far the upper tip stays behind). It tips by its bar's play, and its riser bends, from the bar up. A front that is just drawn in has the drawer in tow."""
    rho = math.atan(mu) * (-1 if opens else 1)
    share, low = shares(bay, middle_of(bay)), stands(bay, 0, s)
    tow = CR.heaviest(bay)[0] * CR.G_N * mu if (low[1] > 0) != opens else 0.0

    def at(behind):
        spots = [low] + [stands(bay, k, s - behind) for k in range(1, len(share))]
        side = (cord_n(bay, sum(a * v for a, (v, _) in zip(share, spots)), mpa) + (tow if low[0] < F.SQUEEZE else 0.0)) / 2          # where its middle stands
        pulls = [side * a for a in share]
        return pulls, [n * math.tan(math.atan(slope) + rho) for n, (_, slope) in zip(pulls, spots)]
    if len(share) < 2:
        return *at(0.0), 0.0
    z0, z1 = F.AXIS[bay] + F.BAR_TOP[bay], DRAWER_STEP + sum(F.TIPS[bay][1]) / 2
    tips_ = tips_over(bay, F.STROKE)[0] * (z1 - (F.TIP_Z[0] + z0) / 2)

    def goes(behind):
        push = at(behind)[1][1]
        return (tips_ if push > 0 else 0.0) + max(push, 0.0) * (z1 - z0) ** 3 / (3 * E_PETG * riser_stiff(bay))
    behind = last_free(0.0, 4.0, lambda v: goes(v) <= v, 3)
    return *at(behind), behind


@functools.cache
def riser_stiff(bay):
    full = M.prints_as(f"bolt-{bay}").profile
    return section(riser(F.bolts(bay, 0)[0], F.AXIS[bay] + F.BAR_TOP[bay] + 5), full, full.wall, full.wall)[1]


@functools.cache
def twists(bay, opens=False, mu=MU):
    """Every 3 degrees of the way to locked, or back: {MPa of the cord: {turn: (N mm at the knob, N on a bolt's pin, [N that push a bolt's tips in], [N that
    pull at them])}}. The cord presses the front out and the drawer hangs back, and the tips' slopes make a push inward of that. Each bolt is in balance as a
    whole: its tips on their ledges, at either end of their height, its guides at the ends of what they touch, its pin at either end; of all the ways it can
    lie, the one that takes most. On the way open the first slope of a ledge can push a tip in harder than the guides drag on a long bolt: it goes by itself then, and no push balances it, but its track
    from the other side. What the pins don't take off each other presses the cam's rim on the bore. The ring drags, and the leaf, with the rim over
    against it."""
    cords, out = (*SPONGE_MPA, FIRM), {}
    for turn in range(3, 91, 3):
        s = F.slide(turn - 0.5)
        loads = [pushed(bay, s, mpa, opens, mu)[:2] for mpa in cords]
        most, aside, total = np.zeros(len(cords)), np.zeros((len(cords), 2)), np.zeros(len(cords))
        for side in (-1, 1):
            rate, (x, z), (along, up), arm, back = pushes_pin(bay, turn, side, opens, mu)
            if rate < 1e-3:
                continue
            tips_ = [sum(wrench((R.LEDGE_X, R.LEDGE_Y, k * DRAWER_STEP + tip[end]), (push, pull, 0))
                         for k, (tip, pull, push) in enumerate(zip(F.TIPS[bay], *load))) for load in loads for end in (0, 1)]

            def takes(along, up):
                """N along the bolt that its pin gets, with each cord; -1 where that can't balance it."""
                pin = [wrench((x, y, z), (along, 0, up)) for y in (F.CAM_Y[0], F.PIN_Y[1])]
                ways = [[w[:, :2].sum(axis=1).max(initial=-1) for w in balances(pin + lies, tips_)] for lies in rubbed(bay, s, opens, mu)]
                return np.max(ways, axis=0).reshape(-1, 2).max(axis=1)
            n = takes(along, up)
            total, most, aside = total + np.maximum(n, 0) * arm, np.maximum(most, n * math.hypot(along, up)), aside + np.maximum(n, 0)[:, None] * back
            if n.min() < 0:
                _, _, (along, up), _, back = pushes_pin(bay, turn, side, opens, mu, True)
                held = np.where(n < 0, takes(along, up), 0.0)
                need(held.min() >= 0, turn=turn, no_balance=True)
                most, aside = np.maximum(most, held * math.hypot(along, up)), aside + held[:, None] * back
        total += mu * np.hypot(*aside.T) * F.BORE[bay] + 2 * leaf(bay)["toward"][1] * mu * F.BORE[bay]
        for k, mpa in enumerate(cords):
            out.setdefault(mpa, {})[turn] = float(total[k] + shaft_drag(bay, mpa)), float(most[k]), loads[k][1], loads[k][0]
    return out


def torque(bay):
    """Turning it shut, and open again, takes less than TORQUE with a soft cord. What more friction and the next firmer grade would ask is told."""
    def most(mpa, mu=MU):
        """[N m to shut, N m to open]"""
        return [round(max(v[0] for v in twists(bay, opens, mu)[mpa].values()) / 1000, 2) for opens in (False, True)]
    soft, firm = SPONGE_MPA
    ways = [twists(bay, opens)[firm] for opens in (False, True)]
    worst = [max(way, key=lambda t: way[t][0]) for way in ways]
    return need(max(way[t][0] for way, t in zip(ways, worst)) < TORQUE, cord_n=[round(cord_n(bay, 0.0, mpa)) for mpa in SPONGE_MPA], shut_open_n_m=most(firm),
                hardest_at_turn=worst, on_a_pin_n=[round(way[t][1]) for way, t in zip(ways, worst)], of_that_ring_n_m=round(shaft_drag(bay) / 1000, 3),
                with_the_softest_cord=most(soft), at_friction_0_35=most(firm, 0.35), with_a_medium_cord=most(FIRM))


def rests(bay):
    """At both ends the knob stays by itself. Its first degrees move no bolt, so nothing that presses on the front or the bolts can turn it; and from
    locked the front would have to go further in first. The cam's leaf lies in a notch there, and has to be pressed to get out."""
    front, now = F.knob_front(bay, PATTERN), {}
    cam = add(list(F.drive(bay).values()))
    still = {t: F.bolts(bay, t)[0].bounding_box()[0] for t in range(0, 91)}
    dwell = {"locked": max(t for t in still if abs(still[t] - still[0]) < 1e-3), "free": 90 - min(t for t in still if abs(still[t] - still[90]) < 1e-3)}
    over = out_at(bay, 0) - min(out_at(bay, t) for t in range(0, 90) if out_at(bay, t) is not None)              # so much further in, on the way out
    first_out = min(t for t in range(0, 90) if (o := out_at(bay, t)) is not None and o > out_at(bay, 0) + 0.005)
    for name, turn in (("locked", 0), ("free", 90)):
        now[name] = {"in_notch_mm3": ov(front, F.turned(cam, bay, turn)), "beside_mm3": min(ov(front, F.turned(cam, bay, turn + d)) for d in (-6, 6))}
    clicks = {f"{fat:+.1f}": leaf(bay, fat) for fat in (0.0, FAT, -FAT)}
    strain, click = clicks["+0.0"]["toward"][2], min(v["aside"][3] for v in clicks.values())
    notched = all(v["in_notch_mm3"] <= RUB and v["beside_mm3"] > 0.1 for v in now.values())
    clicks_ = strain <= BEND and click >= FELT
    return need(min(dwell.values()) >= 4 and first_out > dwell["locked"] and over >= 0.05 and notched and clicks_,
                bolts_stand_still_deg=dwell, has_to_go_in_first_mm=round(over, 2), front_comes_out_from_turn=first_out, leaf=now,
                click={name: {"bends_mm": [v["aside"][0], v["toward"][0]], "n_m": round(v["aside"][3] / 1000, 3), "strain_at_most_pct": round(v["toward"][2], 2)}
                       for name, v in clicks.items()})


def bolts_out(bay, fat=0.0):
    """Pushed in with its bolts out, they pass the mouth and meet the ledges' front: until then nothing touches, and the ledges stop it with the
    front still well outside."""
    m, tray = bolts(bay, 0, fat), fixed(bay, fat)["tray"]
    meets = last_free(40.0, 0.0, lambda y: ov(frame(bay, fat), pulled(m, y)) > RUB)
    others = add([fixed(bay, fat)["front"], fixed(bay, fat)["roof"], turning(bay, 0, fat)["knob"], tray - F.click_fingers()])
    most = max(ov(frame(bay, fat), pulled(others, y)) for y in np.arange(meets, 45, 1.0))
    side = min(R.WALL * -1 + of_tip(m, s, k).bounding_box()[0] if s == "left" else 2 * XC - R.WALL - of_tip(m, s, k).bounding_box()[3] for s, k in tips(bay))
    return need(meets > 2 and most <= RUB and side >= 0.05, meets_at_mm_out=meets, others_mm3=most, tips_inside_the_mouth_by_mm=round(side, 2))


# ---------------------------------------------------------------- its seals
def round_mouth(bay, step=0.5):
    """Points on the cord's middle, step apart, with the way outward there: [((x, z), (nx, nz)), ...]."""
    line = np.asarray(F.round_the_mouth(bay, F.CORD_AT, F.CORD_R).to_polygons()[0])
    ends = np.roll(line, -1, axis=0)
    long = np.hypot(*(ends - line).T)
    at = np.arange(0, long.sum(), step)
    k = np.clip(np.searchsorted(np.cumsum(long), at, side="right"), 0, len(line) - 1)
    share = ((at - (np.cumsum(long) - long)[k]) / long[k])[:, None]
    along = ((ends - line) / long[:, None])[k]
    return line[k] + along * (at - (np.cumsum(long) - long)[k])[:, None], np.c_[along[:, 1], -along[:, 0]]


def cord_flat(bay):
    """Every STEP along the cord: how much of the frame's edge, or of the divider's bar, lies flat under it, beside the widest lead-in and the deepest
    clip. In the frame itself, a hair behind its edge."""
    least, off = math.inf, math.inf
    flat = across(B.frame(), 0.01) + (across(B.divider(), B.LAND_IN + 0.01) if divided(bay) else rect(0, 0, 0, 0))
    line, outward = round_mouth(bay)
    ways = [np.linspace(-F.CORD / 2, F.CORD / 2, 61)] + [np.linspace(-F.CORD / 2, F.CORD / 2, 61) + d for d in (-PLUG_OFF, PLUG_OFF)]
    for k, way in enumerate(ways):
        there = inside(flat, (line[:, None] + outward[:, None] * way[None, :, None]).reshape(-1, 2)).reshape(len(line), -1)
        wide = there.sum(axis=1).min() * F.CORD / 60
        least, off = (min(least, wide), off) if k == 0 else (least, min(off, wide))
    said = abs(F.FLAT - (M.T - M.LEAD - J.DEEP)) < 1e-9 and F.FLAT >= 2
    return need(least >= 2.0 - 1e-6 and off >= 1.0 and said, places=len(line), flat_mm=round(least, 2), flat_if_the_front_sits_aside_mm=round(off, 2))


PLUG_OFF = 0.45     # mm: the front can sit so far aside in the mouth, as far as its plug lets it


def air_tight(bay):
    """Shut and locked, front, cord and the knob's ring close the bay: its air and the outside's are nowhere the same, the hollow round the drive
    included; and between the two at least M.SKIN of plastic. Only a cord, where there is one, is what is between."""
    now, x0, z0 = turning(bay, 0), M.FRAME_AT[0], M.FRAME_AT[2]
    cord = F.cord(bay, True) + pulled(F.cord(bay, True), -B.LAND_IN)                     # on the divider's bar it reaches a little deeper
    solid = one_bay(bay) + F.knob_front(bay, PATTERN) + now["knob"] + now["bar"] + cord + F.knob_ring(bay, True)
    air = block(x0 - 2, -30, x0 + M.OUT[0] + 2, M.DEPTH + 2, z0 - 2, z0 + M.OUT[2] + 2) - solid
    outer, *rooms = sorted(air.decompose(), key=lambda m: -m.bounding_box()[4] + m.bounding_box()[1])
    big = max(rooms, key=Manifold.volume, default=None)
    need(big is not None, rooms=0)
    probe = block(10, 60, 20, 70, 5, 15)
    need(ov(outer, probe) < 1 and ov(big, probe) > 990, bay_is_open=True)
    plastic = frame(bay) + F.knob_front(bay, PATTERN)
    return {"rooms": len(rooms), "bay_cm3": round(big.volume() / 1000)} | skin_between(outer, big, plastic, bay)


def one_bay(bay):
    """The frame, and for a small bay the divider's two pieces of cord and the other bay filled, its mouth's lead-in too: shut by its own front. Behind the bar the two share their air, past the plate, so
    a small bay is no tighter than the other one's front, nor than the bar's seat between the two, which leaks most beside a pull front: seat_leaks(). The room at the bar's ends stays as it is."""
    if not divided(bay):
        return frame(bay)
    other = B.lead_ins(bay).trim_by_plane((0, 0, 1), B.ROOF + M.BAR / 2).trim_by_plane((0, 1, 0), 0)
    top, x = M.BAYS["tall"].h - M.GAP, R.WALL + M.BAYS[bay].w
    return frame(bay) + B.end_cords() + block(R.WALL, 0, x, M.DEPTH, B.ROOF + M.BAR, top) + block(R.WALL, B.BAR_BACK, x, M.DEPTH, B.ROOF, top) + other


def skin_between(outer, inner, plastic, bay):
    """The least wall between two airs, but where a cord closes the way, or the bar's seat."""
    soft = (F.cord(bay, True) + F.knob_ring(bay, True)).bounding_box()
    ring = add([along_y(F.round_the_mouth(bay, F.CORD_AT + 2.6, 3) - F.round_the_mouth(bay, F.CORD_AT - 2.6, 1), -2.5, 1.0),
                along_y(circle(F.BORE[bay] + 1, XC, F.AXIS[bay]), -9, soft[4] + 3)])
    if divided(bay):                                                 # nor where the bar sits in the lead-in: seat_leaks() sums that
        ring += block(R.WALL - 3, -1, 2 * M.XC - R.WALL + 3, M.LEAD + B.AT_SIDES + M.SKIN, B.ROOF, B.ROOF + M.BAR) - block(R.WALL + 1, -2, 2 * M.XC - R.WALL - 1, 9, 0, 99)
    a, b = outer - ring, inner - ring
    gap = a.min_gap(b, 5.0)
    return need(gap >= M.SKIN - 1e-3, least_wall_mm=round(gap, 2))


def riser(bolt, z):
    """A bolt's riser, cut at z, turned so that it bends about its first axis."""
    return (bolt.slice(z) ^ rect(-10, 0, F.RISER[1] + 0.1, F.BAR_Y[1] + 0.1)).rotate(90)


def seal_holds(bay):
    """The locked front leans and bows under its cord. It can lean about its bolts until the cord presses evenly round them, the tray no help at all; and
    it bows between and beside them. How much the cord is still squeezed where it is least, against its even squeeze. A small front, lower or upper, has one side of its cord on the divider's bar,
    which from a printer FAT off lies higher or deeper than the frame's edge, and leans by that too."""
    line, _ = round_mouth(bay)
    z = line[:, 1]
    ends = [k * DRAWER_STEP + v for k, tip in enumerate(F.TIPS[bay]) for v in (tip[0], tip[1])]
    low, high = min(ends), max(ends)

    def leans_on(deeper):
        """(How far it leans over its height, mm a mm; how much is left of the cord's squeeze then, where), the edge under the cord so much deeper at each place."""
        def moment(angle):
            """About the bolts' upper end; above 0 the cord still leans the front out over it. The front's place there is fixed by the bolts."""
            press = np.array([sponge_n(F.SQUEEZE - d - (v - high) * angle, SPONGE_MPA[1]) for v, d in zip(z, deeper)]) * 0.5
            return (press * (z - high)).sum()
        angle = last_free(0.0, 0.05, lambda a: moment(a) < 0, 5) if moment(0.0) > 0 else 0.0
        return angle, F.SQUEEZE - deeper - (z - high) * angle
    lean = leans_on(0.0 * z)[0]
    behind = pushed(bay, F.STROKE, SPONGE_MPA[1])[2]
    stays_out = max(0.0, stands(bay, 1, F.STROKE - behind)[0]) if behind else 0.0
    leans = lean * (z.max() - high) + stays_out * (z.max() - low) / (high - low)
    # bowing, as a beam across between the bolts and as one that stands up over them: its weakest slices, solid but for the infill
    front, full = F.knob_front(bay, PATTERN), M.prints_as(f"front-knob-{bay}").profile
    load = cord_n(bay, 0.0)
    upright = front.transform([[0, 0, 1, 0], [0, 1, 0, 0], [-1, 0, 0, 0]])                      # (z, y, -x): cut at x
    wide = min(section(upright.slice(-x), full, full.wall, full.face)[1] for x in np.arange(4.0, 2 * XC - 3, 2.0))
    tall = min(section(front.slice(v), full, full.wall, full.face)[1] for v in np.arange(high, z.max() - 4, 2.0))
    span, over = M.BAYS[bay].w, z.max() - high
    bows = 5 * load * span ** 3 / (384 * E_PETG * wide) + load / 2 * over ** 3 / (8 * E_PETG * tall)
    left, bars = F.SQUEEZE - leans - bows, {}
    for level in range(M.BAYS[bay].drawers if divided(bay) else 0):
        there = inside(across(B.divider(), B.LAND_IN + 0.01), line + (0.0, level * DRAWER_STEP))
        for fat in (0.0, FAT, -FAT):
            squeezed = leans_on(np.where(there, bar_step(fat), 0.0))[1] - bows
            bars[f"{('lower', 'upper')[level]}, {fat:+.1f}"] = {"on_the_bar_mm": round(squeezed[there].min(), 2), "on_the_frame_mm": round(squeezed[~there].min(), 2)}
            need(there.any() and squeezed.min() >= (TILTED_OFF if fat else TILTED) - 0.005, **bars)
    return need(left >= TILTED, squeezed_at_least_mm=round(left, 2), leans_out_mm=round(leans, 2), upper_tips_lag_mm=round(behind, 2),
                bows_mm=round(bows, 2), bolts_hold_from_z=round(low, 1), to_z=round(high, 1), **({"beside_the_divider": bars} if bars else {}))


# ---------------------------------------------------------------- strength
def knob_strong(bay):
    """PULL on the shut front at its knob, with the cord's push: the bolts' tips and legs, their ledges, the straps of the front behind their bars. TWIST on
    the knob: its stops, its bar in its groove. What the drive passes on as it turns. A drawer pulled at its stop by the knob: the flange. All OVER times over."""
    of_cord = shares(bay, middle_of(bay))
    loads = [(PULL * a + cord_n(bay, 0.0) * b) / 2 for a, b in zip(shares(bay, F.AXIS[bay]), of_cord)]          # two sides
    out = {"on_a_tip_n": [round(v, 1) for v in loads]}
    left, frame_ = F.bolts(bay, 0)[0], frame(bay)
    full, way = M.prints_as(f"bolt-{bay}").profile, [v for opens in (False, True) for v in twists(bay, opens)[SPONGE_MPA[1]].values()]
    behind = pushed(bay, F.STROKE, SPONGE_MPA[1])[2]             # the upper tip bears where it stays behind to
    for level, each in enumerate(loads):
        there = of_tip(left, "left", level).translate((behind * level, 0, 0))
        met = frame_ ^ pulled(there, 0.05 + last_free(-1.0, 3.0, lambda y: ov(frame_, pulled(there, y)) > TOUCH, 3))
        area, box = met.volume() / 0.05, met.bounding_box()
        out[f"tip {level}, on its ledge"] = {"mm2": round(area, 1), "behind_mm": round(behind * level, 2)} | bears("tip on ledge", each / area, BEARING)
        x = (box[0] + box[3]) / 2
        worst = turning_ = 0.0
        for y in np.arange(F.BAR_Y[1] + 0.3, R.LEDGE_Y - 0.2, 0.5):                          # its leg: pulled, and bent, for the tip stands out of it
            cs = across(of_tip(left, "left", level), y)
            a, i, e, middle = section(cs.rotate(90), full, full.wall, full.wall)             # its second axis is x then
            b, d = cs.bounds(), cs.area()
            up = (box[2] + box[5]) / 2 - (b[1] + b[3]) / 2
            worst = max(worst, each / a + each * abs(x - middle) * e / i + each * abs(up) * 6 / (d * (b[3] - b[1])))
            far = R.LEDGE_Y + F.DRAWS - y
            turning_ = max(turning_, *((pull[level] * abs(x - middle) + push[level] * far) * e / i + pull[level] / a for _, _, push, pull in way))
        out[f"leg {level}"] = bears("leg", worst, ALONG)
        out[f"leg {level}, as it is pushed out"] = bears("leg pushed out", turning_, ALONG)
        root = R.LEDGE_Y - R.LEAN * (R.LEDGE_X - R.WALL) - M.MOUTH                             # the ledge's root, on the frame's wall
        high = min(R.CHANNEL_MID - R.CHANNEL_H + M.GAP, box[5] - box[2] + 2 * (x - R.WALL))    # it spreads 45 degrees up and down on the way there
        out[f"ledge {level}"] = bears("ledge", each * (x - R.WALL) / (high * root ** 2 / 6) + each / (high * root), ALONG)
    front, shell = F.knob_front(bay, PATTERN), M.prints_as(f"front-knob-{bay}").profile
    for level, (each, (z0, z1, y1)) in enumerate(zip(loads, F.STRAPS[bay])):                 # from wall to wall of the tunnel, along its layers
        x0 = F.NOTCH_X[bay]
        z = (z0 + z1) / 2
        beam = min((front ^ block(x - 0.05, y1 + 0.05, x + 0.05, F.HEAD_T + 1, z - 1, z + 1)).volume() / 0.2 for x in np.arange(x0 + 0.3, x0 + 6, 0.5))
        out[f"strap {level}"] = {"thick_mm": round(beam, 1)} | bears("strap", each * (z1 - z0) / 8 / (6.0 * beam ** 2 / 6), ALONG)
        out[f"strap {level}, off its walls"] = bears("strap's walls", each / (6.0 * 2 * 2 * shell.wall), ACROSS)
    if len(loads) > 1:
        push = max(v[2][1] for v in way)
        out["riser"] = bears("riser", max(push * (box[2] - z) * e / i for z in np.arange(F.AXIS[bay] + F.BAR_TOP[bay] + 0.5, F.ARM[0] - 8, 1.0)
                                          for _, i, e, _ in [section(riser(left, z), full, full.wall, full.wall)]), ACROSS)
    # the knob
    r_lug = F.KNOB_R[bay] + F.LUG[0] / 2
    lugs = F.knob(bay, -4.0)
    face = ov(front, lugs) / (math.radians(4.0 - F.STOP_FREE) * r_lug)
    out["stops"] = {"mm2": round(face, 1)} | bears("stops", TWIST / (r_lug * face), BEARING)
    out["lugs, sheared"] = bears("lugs", TWIST / (r_lug * 2 * (F.LUG[1] * 2 * math.radians(F.LUG[2]) * r_lug)), 0.6 * ALONG)
    neck, deep = across(F.knob_bar(bay, 0), F.KNOB_Y[0] + 0.5), F.FOOT[2]
    long = neck.bounds()[2] - neck.bounds()[0]
    out["bar in its groove"] = bears("bar in its groove", TWIST * 6 / (long ** 2 * deep), BEARING)
    out["bar's neck, pulled"] = bears("bar's neck", PULL / neck.area(), ACROSS)
    knob, bar = F.knob(bay, 0), F.knob_bar(bay, 0)
    for side, s in (("right", 1), ("left", -1)):                # it slides as far as the hole's wall there, or its groove's end; after 0.1 more, on how much?
        stops = front + knob
        far = last_free(0.0, 2.0, lambda d: ov(stops, bar.translate((s * d, 0, 0))) > TOUCH, 3) + 0.1
        area = ov(stops, bar.translate((s * far, 0, 0))) / 0.1
        out[f"bar, shoved {side}"] = {"mm2": round(area, 1)} | bears("bar, shoved along", SHOVE / area, BEARING)
    ring = math.pi * (F.BORE[bay] ** 2 - (F.KNOB_R[bay] + F.KNOB_CLR) ** 2) * (1 - 4 * (90 + 2 * F.LUG[2] + 2 * F.STOP_FREE) / 720)
    out["flange"] = bears("flange", PULL / ring, BEARING)
    # the drive, as it turns; and held up by something in the bolts' way, which nothing but the plastic stops
    most, pin = max(v[0] for v in way), max(v[1] for v in way)
    a, b, deep = F.KEY
    out["key"] = bears("key", most / (deep * a ** 2 / 6), BEARING)
    # twisted off its cam, across its layers: by a rule for rectangles, less what the tracks take of it
    root = across(F.cam(bay), F.CAM_Y[0] + 0.3) ^ across(F.cam(bay), F.CAM_Y[0] - 0.3)
    off = root.area() * b / (3 + 1.8 * b / a)
    out["key, twisted"] = {"holds_on_mm2": round(root.area(), 1)} | bears("key twisted", most / off, 0.6 * ACROSS)
    x, z = F.pin_at(bay, 0)
    each_pin = across(left, F.PIN_Y[0] + 0.1) ^ rect(x - F.PIN - 0.1, z - 9, x + F.PIN + 0.1, z + F.PIN + 0.1)
    i, e = section(each_pin.rotate(90), full, full.wall, full.wall)[1:3]
    lever = (F.CAM_Y[0] + F.PIN_Y[1]) / 2 - F.PIN_Y[0]              # it stands out of the bar, its track round it from the cam's face on
    out["pins"] = {"load_n": round(pin)} | bears("pins", pin / each_pin.area(), 0.6 * ALONG) | {"bent": bears("pins, bent", pin * lever * e / i, ALONG)}
    level = min(v for t in range(0, 90) if (v := math.degrees(F.slide(t) - F.slide(t + 1))) > 1e-3)           # where a turn pushes hardest
    r = math.hypot(*F.PIN_AT[bay]) - F.PIN
    stuck = TWIST / 2 / (r * math.tan(math.atan(level / r) + math.atan(MU)))
    out["held up, 1 N m"] = {"on_a_pin_n": round(stuck)} | bears("pins held up", stuck / each_pin.area(), 0.6 * ALONG, 1.5) | {
        "bent": bears("pins held up, bent", stuck * lever * e / i, ALONG, 1.5),
        "key": bears("key held up", TWIST / (deep * a ** 2 / 6), BEARING, 1.5),
        "key, twisted": bears("key held up, twisted", TWIST / off, 0.6 * ACROSS, 1.5)}
    return out


def light_click(bay):
    """With the knob free the tray's two click fingers hold the drawer behind the same ledges: free over the way that the cord pushes it out, then they have
    to be bent past the ledges' edge. How far, and what pull that is; from a printer FAT off, only told."""
    out = {}
    for fat in (0.0, FAT, -FAT):
        still = frame(bay, fat)
        left = printed_off("tray", F.click_finger(), fat)
        ways = np.arange(0, 6, 0.05)
        begins = last_free(0.0, 6.0, lambda y: ov(still, pulled(left, y)) > TOUCH)
        bends = max(last_free(1.6, 0.0, lambda d: ov(still, pulled(left.translate((d, 0, 0)), y)) > TOUCH) for y in ways)
        thick_, long, high = F.CLICK[0] + 2 * fat, F.CLICK[1], F.CLICK[2]
        aside = 3 * E_PLA * high * thick_ ** 3 / 12 * bends / long ** 3
        pull, strain = 2 * aside * (1 + MU) / (1 - MU), 100 * 1.5 * thick_ * bends / long ** 2         # both, up flanks of 45 degrees
        out[f"{fat:+.1f}"] = {"free_mm": begins, "bends_mm": bends, "pull_n": round(pull, 1), "strain_pct": round(strain, 2)}
    drawn, tray = out["+0.0"], TP.tray_end(bay)
    before = block(-10, 0, 10, F.CLICK_Y + F.CLICK[1] - 2, -1, 9)                                 # all of it but its root
    room = max(ov(tray - F.click_fingers(), F.click_finger(d) ^ before) for d in (0.0, drawn["bends_mm"], drawn["bends_mm"] + 2 * FAT))
    stays = ov(frame(bay), tray)
    shuts = max(last_free(1.6, 0.0, lambda d: ov(frame(bay), pulled(F.click_finger().translate((d, 0, 0)), y)) > TOUCH) for y in np.arange(3, 9, 0.1))
    return need(CLICK[0] <= drawn["pull_n"] <= CLICK[1] and drawn["strain_pct"] <= BEND and drawn["free_mm"] >= F.SQUEEZE and room <= RUB and stays <= RUB
                and shuts <= drawn["bends_mm"] + 0.05, **out, in_its_room_mm3=room)


# ---------------------------------------------------------------- the pull front
def seals(bay):
    """Shut, the strip is squeezed SPONGE deep between its channel and the bay, every 0.5 mm all round, at both its edges and in its middle; and
    front and strip close the bay, with M.SKIN at least. Beside the divider's bar the strip lies along the room at its two ends: the divider's cords shut that, under the strip's front half."""
    b, still, head = M.BAYS[bay], frame(bay), F.pull_front(bay)
    free, tight, squeezed, gaps = F.strip(bay, False), F.strip(bay, True), [], 0.0
    y0, y1 = free.bounding_box()[1] + 0.05, free.bounding_box()[4] - 0.05
    for y in (y0, (y0 + y1) / 2, y1):
        core = poly(max(across(head, y).to_polygons(), key=lambda p: np.ptp(p[:, 0])))
        room = rect(R.WALL, -M.GAP, R.WALL + b.w, b.h - M.GAP) - across(still, y) - core
        gaps = max(gaps, (room - across(tight, y)).area())
        a, c, d, e = core.bounds()
        u, v = (a + d) / 2, (c + e) / 2
        probes = [rect(k, zs[0], k + 0.01, zs[1]) for k in np.arange(a + 0.01, d, 0.5) for zs in ((c - 3, v), (v, e + 3))]
        probes += [rect(xs[0], k, xs[1], k + 0.01) for k in np.arange(c + 0.01, e, 0.5) for xs in ((a - 3, u), (u, d + 3))]
        squeezed += [F.STRIP[1] - (room ^ probe).area() / 0.01 for probe in probes]
    if divided(bay):
        y = (y0 + B.END_GROOVE[0] + B.END_GROOVE[1] / 2) / 2         # where the strip and the cords lie on each other
        core = poly(max(across(head, y).to_polygons(), key=lambda p: np.ptp(p[:, 0])))
        shut = across(still + B.end_cords(), y)
        gaps = max(gaps, (rect(R.WALL - 1.8, -M.GAP - 1.8, R.WALL + b.w + 1.8, b.h - M.GAP + 1.8) - shut - core - across(tight, y)).area())
    out = need(SPONGE[0] <= min(squeezed) and max(squeezed) <= SPONGE[1] and gaps < 0.01, places=len(squeezed),
               squeezed_mm=[round(min(squeezed), 2), round(max(squeezed), 2)], gaps_mm2=round(gaps, 3))
    x0, z0 = M.FRAME_AT[0], M.FRAME_AT[2]
    solid = one_bay(bay) + head + tight
    rooms = (block(x0 - 2, -20, x0 + M.OUT[0] + 2, M.DEPTH + 2, z0 - 2, z0 + M.OUT[2] + 2) - solid).decompose()
    probe = block(10, 60, 20, 70, 5, 15)
    outer, inner = min(rooms, key=lambda m: m.bounding_box()[1]), next(m for m in rooms if ov(m, probe) > 990)
    need(ov(outer, probe) < 1, bay_is_open=True)
    return out | need((gap := outer.min_gap(inner, 6.0)) >= M.SKIN - 1e-4, thinnest_mm=round(gap, 2))


CORDS_IN = 0.25     # mm: so much at least the cords in the bar's ends are squeezed ...
CORDS_UNDER = 1.0   # ... and so wide at least they and a pull front's strip lie on each other
SEAT_OPEN = 0.05    # mm: how far the bar's seat in the lead-in, plastic on plastic, stands open on average (assumed: the layers' ridges)
SEAT_G = 1.0        # g of water a year: so much at most comes in past both ends of the bar by it. A small bay's silica takes 1.5 to 2


def bar_ends(bay):
    """The two pieces of cord in the ends of the divider's bar. In place each is squeezed CORDS_IN at least on the frame's wall, and no harder on its way in; it goes in past the edge of the mouth's
    lead-in without catching. Both pull fronts' strips lie CORDS_UNDER at least on its ends. The groove is narrower than the cord, so it stays in; and all that a hand feels of them is a little drag.
    A knob front's cord lies before the bar, so in front of these cords the bay's air reaches the bar's seat, between the two fronts' cords: seat_leaks()."""
    y, _, deep = B.END_GROOVE
    z, out = B.ROOF + M.BAR / 2, {}
    for fat in (0.0, FAT, -FAT):
        still, floor, squeezed = printed_off("frame", B.frame(), fat), R.WALL + B.AT_SIDES + deep, []
        for way in np.arange(0.0, y - M.LEAD, 0.5):
            at = y + home(fat) - way
            room = rect(R.WALL - 3, at - 0.005, floor + 1, at + 0.005) - (still + divider_at(float(way), 1.0, fat)).slice(z)
            squeezed.append(F.CORD - max(c.bounds()[2] - c.bounds()[0] for c in room.decompose()))              # from the groove's floor to the wall
        end = R.WALL + B.AT_SIDES - fat
        opening = (rect(end + 0.005, y - 2, end + 0.015, y + 2) - divider(0.0, fat).slice(z)).area() / 0.01
        edge = B.end_cords(False).bounding_box()[0] - fat - (R.WALL - M.LEAD + fat)
        under = y + opening / 2 + home(fat) - F.strip(bay, False).bounding_box()[1]
        out[f"{fat:+.1f}"] = need(min(squeezed) >= CORDS_IN and opening < F.CORD and edge >= 0 and under >= CORDS_UNDER, fat=fat, squeezed_mm=[round(min(squeezed), 2), round(max(squeezed), 2)],
                                  under_the_strips_mm=round(under, 2), groove_holds_by_mm=round(F.CORD - opening, 2), passes_the_edge_by_mm=round(edge, 2),
                                  drag_n=round(2 * sponge_n(max(squeezed), SPONGE_MPA[1], M.BAR) * SPONGE_MU, 2))
    return out | {"a_piece_mm": M.BAR, "pieces": 2, "leaks": {f"{fat:+.1f}": seat_leaks(fat) for fat in (0.0, FAT, -FAT)}}


def seat_leaks(fat=0.0):
    """g of water a year that come to a small bay with a knob front past the bar's seat, both ends, the bay dry and the room at 21 degrees and half humid (9 g in a m3; it spreads
    2.5e-5 m2/s in still air). The way in: through the seat where it is bare, between the two fronts' cords, SEAT_OPEN wide, and along the room between the seat and the bar's own cord, to the bay past the
    front's cord. Beside a pull front, whose strip lies behind that room, the seat is bare as far as the bar's edge, and there the room is open to the outside."""
    y, wide, _ = B.END_GROOVE
    room = (rect(R.WALL - M.LEAD - 0.1, 0, R.WALL + B.AT_SIDES + 0.1, y - wide / 2 - fat) - (frame("tall", fat) + divider_at(0.0, 0.0, fat)).slice(B.ROOF + M.BAR / 2)).decompose()
    room = max((c for c in room if c.bounds()[3] > M.LEAD + 0.5), key=lambda c: c.area()).area()                 # mm2 across
    under = F.CORD_AT + math.sqrt(F.SQUEEZE * (2 * F.CORD - F.SQUEEZE)) / 2              # mm from the bay's edge to where the seat is bare: the cord lies so wide
    bare, long, pull = M.BAR - 2 * under, M.LEAD * math.sqrt(2), M.BAR - under
    seat = SEAT_OPEN / long                                          # open, by the way through: for each mm along the bar's end
    ways = {"past_the_seat": math.sqrt(room * seat) * math.tanh(bare * math.sqrt(seat / room)), "beside_a_pull_front": math.sqrt(room * seat) / math.tanh(pull * math.sqrt(seat / room))}
    grams = {f"{name}_g_a_year": round(2 * 2.5e-5 * 9 / 1000 / (under / room + 1 / way) * 365 * 86400, 2) for name, way in ways.items()}
    return need(bare > 0 and max(grams.values()) <= SEAT_G, fat=fat, behind_the_seat_mm2=round(room, 2), **grams)


def strip_drag(bay, mpa):
    """N: how hard a strip that presses so hard drags on the bay's wall, all round the mouth."""
    return mpa * SPONGE_MU * F.STRIP[0] * 2 * (M.BAYS[bay].w + M.BAYS[bay].h)


def hardest_pull(bay):
    """N: what opens a shut drawer with the firmest strip: its drag and the click together."""
    return strip_drag(bay, SPONGE_MPA[1]) + light_click(bay)["+0.0"]["pull_n"]


def arm(n=200):
    """The hooks' arms, in n slices from the barb to the root: how far from the barb, and how high. Their undersides slope 45 degrees."""
    s = (np.arange(n) + 0.5) * F.HOOK_L / n
    return s, F.HOOK_H + s


def bent(hook, by):
    """One of the tray's hooks with its barb pushed in by so much, as its arm bends that is held at its root."""
    (s, high), way = arm(), 1 if hook.bounding_box()[0] < XC else -1
    lean = np.r_[0, np.cumsum((s / high)[::-1])]                 # from the root out: how steeply it stands, and how far aside
    aside = np.r_[0, np.cumsum((lean[1:] + lean[:-1]) / 2)]
    at, lean, aside = np.linspace(0, F.HOOK_L, len(lean)), by * lean[-1] / aside[-1] * len(s) / F.HOOK_L, by * aside / aside[-1]

    def move(points):
        u = np.clip(F.HOOK_ROOT - points[:, 1], 0, None)
        off = np.interp(u, at, aside) + lean * np.clip(u - F.HOOK_L, 0, None)
        return points + np.c_[way * off, 0 * u, 0 * u]
    return hook.refine_to_length(1.0).warp_batch(move)


def hook_spring(bay, by):
    """What it takes to push a hook's barb aside by so much: (N on it, the strain at its arm's root in %)."""
    (s, high), t = arm(), F.HOOK_T[bay]
    force = by * E_PLA / ((s ** 2 / (high * t ** 3 / 12)).sum() * F.HOOK_L / len(s))
    return float(force), float(100 * force * F.HOOK_L / ((F.HOOK_H + F.HOOK_L) * t ** 2 / 6) / E_PLA)


def hook_pull(bay, hardest, at):
    """A pull at the height at turns the front about its lower edge, so the highest row of hooks carries it all, and more than the pull where that is
    higher: (how high that row is, in its middle, N on it, where its hooks are)."""
    foot, high = -M.GAP, max(z for _, z in F.HOOKS[bay]) + F.HOOK_H / 2
    row = [x for x, z in F.HOOKS[bay] if z + F.HOOK_H / 2 == high]
    return high, hardest * max(1.0, (at - foot) / (high - foot)), row


def hook_aside(bay):
    """From an arm's middle to the middle of where its barb is held."""
    return F.HOOK_T[bay] / 2 + F.HOOK_CLR + (F.BARB - F.HOOK_CLR) / 2


def toward_release(bay, pull, lean):
    """How far such a pull on a hook moves its barb toward letting go, mm (without friction): it pulls beside the arm's middle, which bends
    the arm in, and the barb's back leans (mm a mm), which pushes it out. Below 0 it only goes in deeper."""
    k = math.sqrt(pull / (E_PLA * F.HOOK_H * F.HOOK_T[bay] ** 3 / 12))
    return hook_aside(bay) * (1 - 1 / math.cosh(k * F.HOOK_L)) - lean * (F.HOOK_L - math.tanh(k * F.HOOK_L) / k)


def goes_on(bay, front, at):
    """Either front, pushed onto the tray, bends the four hooks aside, with room in their slots, and they catch in its pockets,
    each; a pull at the height at, the drawer's hardest and three times that, only draws them in."""
    hooks, tray = F.hooks(bay), TP.tray_end(bay)
    body, ways = tray - add(hooks), [1 if h.bounding_box()[0] < XC else -1 for h in hooks]
    most = max(last_free(F.BARB + 0.3, 0.0, lambda d: ov(pulled(front, y), add([bent(h, d) for h in hooks])) > TOUCH) for y in np.arange(0, 9, 0.5))
    in_slots = block(-50, 0, M.OUT[0] + 50, F.HOOK_ROOT, -1, 100)
    rub = max(ov(add([bent(h, F.BARB) for h in hooks]) ^ in_slots, body), sweep(body, pulled(front, 12), (0, 1, 0), 12, 0.5), ov(front, add(hooks)))
    force, strain = hook_spring(bay, most)[0] * (1 + MU) / (1 - MU), hook_spring(bay, F.BARB)[1]             # up slopes of 45 degrees
    rows = [sum(z == row for _, z in F.HOOKS[bay]) for row in sorted({z for _, z in F.HOOKS[bay]})]
    slack = last_free(0.0, 1.0, lambda y: ov(pulled(front, y), add(hooks)) > TOUCH), last_free(0.0, 1.0, lambda y: ov(pulled(front, -y), tray) > TOUCH)
    catch = [round(ov(pulled(front, slack[0] + 0.1), h) / 0.1, 1) for h in hooks]
    leans = []
    for h, way in zip(hooks, ways):                         # the barb's back: it looks at the tray, and away from its own tip
        mesh = to_mesh(h)
        n = mesh.face_normals[(mesh.face_normals[:, 1] > 0.8) & (mesh.triangles_center[:, 1] < F.HOOK_ROOT - 5)]
        leans.append(round(float((way * n[:, 0] / n[:, 1]).min()), 3) + 0.0 if len(n) else 0.0)
    _, pull, row = hook_pull(bay, hardest_pull(bay), at)
    slips = [round(toward_release(bay, times * pull / len(row), min(leans)), 3) for times in (1, OVER)]
    return need(len(hooks) == 4 and most <= F.BARB and rub <= RUB and strain <= SNAP and min(catch) >= 0.6 and max(slips) <= -SLIP and sum(slack) <= 0.5
                and max(rows) * force <= PUSH, bends_mm=most, strain_at_most_pct=round(strain, 2), rubs_mm3=rub,
                push_n={"a row": round(max(rows) * force), "all at once": round(4 * force)}, play_mm=slack, catch_mm2=catch, leans=leans,
                toward_release_mm=dict(zip(("at the pull", "at three times"), slips)))


def hooks_strong(bay, hardest, at):
    """The hooks and the tray's front they root in, pulled so hard at the height at."""
    (high, pull, row), thick_ = hook_pull(bay, hardest, at), F.HOOK_T[bay]
    each, catch, light = pull / len(row), F.BARB - F.HOOK_CLR, M.prints_as("tray").profile
    out = {"pull_n": round(hardest, 1), "hook": bears("hook", each / (thick_ * F.HOOK_H) + each * hook_aside(bay) / (F.HOOK_H * thick_ ** 2 / 6), ALONG),
           "barb, pressed": bears("barb", each / (F.HOOK_H * catch), BEARING)}
    front, beam, (a, b) = F.tray_front(bay), [], (1.8, 2 * XC - 1.8)
    # the sides help it: 8 mm of them, and further down more, a third as far as the pull is up from there (both assumed)
    up = [(section(front.slice(z) ^ rect(-1, 0, 2 * XC + 1, F.FRONT_Y + F.FRONT_T + max(8, (high - z) / 3)), light, light.wall, light.wall), z)
          for z in np.arange(2.0, high - F.HOOK_H / 2, 1.0)]
    out["front, across its layers"] = bears("front, across", max(pull * (high - z) * e / i for (_, i, e, _), z in up), ACROSS)
    plate = (front ^ block(-1, 0, 2 * XC + 1, F.FRONT_Y + F.FRONT_T, 2, 100)).transform([[0, 0, 1, 0], [0, 1, 0, 0], [-1, 0, 0, 0]])           # (z, y, -x)
    for x in np.arange(6, XC, 0.25):                              # beside each hook it is weakest, over half a millimetre
        _, i, e, _ = section(plate.slice(-x), light, light.face, light.wall)
        beam.append((sum(each * (b - h) / (b - a) for h in row) * (x - a) - sum(each * (x - h) for h in row if h < x)) * e / i)
    return out | {"front, along its layers": bears("front, along", max(beam), ALONG)}


def pull_front(bay):
    """The pull front's own: its seal, how it goes on, its strength and its click."""
    front, at = F.pull_front(bay), F.LIP[bay] + 2
    hardest, full, hood = hardest_pull(bay), M.prints_as(f"front-pull-{bay}").profile, []
    for y in np.arange(1 - F.HOOD, F.HOOK_Y, 0.25):              # pulled at its lip's edge the hood bends over the card, layer from layer
        area, i, e, middle = section(across(front, y) ^ rect(-50, F.LIP[bay], M.OUT[0] + 50, 150), full, full.wall, full.wall)
        hood.append(hardest / area + hardest * abs(middle - F.LIP[bay]) * e / i)
    return {"seals": seals(bay), "goes_on": goes_on(bay, front, at), "strong": {"hood": bears("hood", max(hood), ACROSS)} | hooks_strong(bay, hardest, at),
            "click_n": light_click(bay)["+0.0"]["pull_n"], "strip_n": [round(strip_drag(bay, mpa), 1) for mpa in SPONGE_MPA], "in_the_frame_mm3": need(
                (v := ov(frame(bay), front + TP.tray_end(bay))) <= RUB, frame_mm3=v)["frame_mm3"]}


def fronts_alike(bay):
    """The knob front goes onto the same tray by the same hooks. Its hooks carry no lock and no strip, only a hand that pulls the open drawer: at its stop, with
    PULL, they still bear it, and so do the pull front's."""
    knob = goes_on(bay, F.knob_front(bay, PATTERN), F.AXIS[bay])
    hard = {}
    for name, at in (("knob", F.AXIS[bay]), ("pull", F.LIP[bay] + 2)):
        _, pull, row = hook_pull(bay, PULL, at)
        each, thick_ = pull / len(row), F.HOOK_T[bay]
        lean = min(knob["leans"])
        hard[name] = {"slips_mm": round(toward_release(bay, each, lean), 3)} | bears(
            "hook at a stop", each / (thick_ * F.HOOK_H) + each * hook_aside(bay) / (F.HOOK_H * thick_ ** 2 / 6), ALONG, 1.5)
        need(hard[name]["slips_mm"] <= -SLIP, front=name, **hard[name])
    return {"goes_on": knob, "pulled_60_n_at_a_stop": hard}


# ---------------------------------------------------------------- how it looks and what a hand needs
def grid(bay):
    """A front covers its share of the frame's front but for EDGE all round, and stands FRONT_OUT in front of it; two over each other, the lower one lifted and
    the upper one hung as far as they go once they are shut, don't touch."""
    x0, z0, step = M.FRAME_AT[0], M.FRAME_AT[2], M.OUT[2] / M.BAYS[bay].drawers
    want = (x0 + F.EDGE, z0 + F.EDGE, x0 + M.OUT[0] - F.EDGE, z0 + step - F.EDGE)
    front = F.knob_front(bay, PATTERN)
    b = front.bounding_box()
    up = last_free(0.0, 2.0, lambda d: ov(frame(bay), front.translate((0, 0, d))) > TOUCH)
    apart = step - (b[5] - b[2]) - up - HANGS
    return need(np.allclose((b[0], b[2], b[3], b[5]), want, atol=0.01) and abs(b[1] + F.FRONT_OUT) < 0.01 and apart > 0,
                covers_mm=[round(b[3] - b[0], 2), round(b[5] - b[2], 2)], in_front_mm=round(-b[1], 2), apart_mm=round(step - (b[5] - b[2]), 2), at_worst_mm=round(apart, 2))


def pattern(bay):
    """Beside the card, level with it, stand the picture's whole hexagons, or the stripes in the same field; both clear of the knob's hole and of the face's round edge, and as deep. What is behind them is
    SKIN thick at least."""
    out, card, (r, step, many) = {}, F.CARD_SHOWS[bay], HEXAGONS
    n, rows = many[bay]
    hole, flat = circle(F.KNOB_R[bay] + F.KNOB_CLR + 0.5, XC, F.AXIS[bay]), F.face(bay).offset(-F.arc(F.SOFT, on_bed=True)[0][1] - 0.005)
    want, wide = 1.5 * math.sqrt(3) * r ** 2, (n - 0.5) * step + r * math.sqrt(3)          # of one; and all of them, side by side
    for name in F.PATTERNS:
        front = F.knob_front(bay, name)
        cut = [c for c in (flat - across(front, 0.05 - F.FRONT_OUT) - hole - rect(-20, -20, XC, 150)).decompose() if c.area() > 0.1]
        b = np.array([c.bounds() for c in cut])
        x0, z0, x1, z1 = b[:, 0].min(), b[:, 1].min(), b[:, 2].max(), b[:, 3].max()
        shape = functools.reduce(lambda p, q: p + q, cut)
        floor = along_y(shape.offset(-0.02), F.PATTERN_D - F.FRONT_OUT + 0.001, F.PATTERN_D - F.FRONT_OUT + M.SKIN) - front                # nothing but plastic there
        clear = (shape.offset(M.SKIN) - flat).area() + (shape.offset(M.SKIN) ^ hole).area()
        out[name] = need(floor.volume() < TOUCH and (name != "hexagons" or len(cut) == n * rows and max(abs(c.area() - want) for c in cut) < 0.05) and clear < 0.01 and abs(x1 - x0 - wide) < 0.1
                         and abs((z0 + z1) - (card[2] + card[3] + F.TALLER[bay])) < 0.6, pattern=name, bay=bay, pieces=len(cut), field_mm=[round(float(v), 1) for v in (x0, z0, x1, z1)], deep_mm=F.PATTERN_D,
                         too_thin_mm3=round(floor.volume(), 3), smallest_mm2=round(min(c.area() for c in cut), 1))
    return out


def hand(bay):
    """Thumb and finger hold the bar on both sides and turn it, a quarter, with every drawer round it shut, their knobs in either place: they touch nothing but
    the front's face, which they stay clear of too. And the thumb finds its hollow in the bar's face: at its right end, locked; at its upper end, free."""
    r, half, high, (along, thick_) = F.KNOB_R[bay], F.GRIP_W / 2, F.KNOB_Y[0] + F.FRONT_OUT + F.GRIP_OUT, FINGER      # high: out of the disc
    y0, y1 = -F.FRONT_OUT - F.GRIP_OUT - 6, F.KNOB_Y[0] - 0.5
    pads = add([along_y(rect(-along / 2, s * half if s > 0 else -half - thick_, along / 2, half + thick_ if s > 0 else -half), y0, y1) for s in (-1, 1)])
    pads = pads.translate((XC, 0, F.AXIS[bay]))
    others = [F.knob_front(bay, PATTERN)]
    for name in M.HAS:                                          # beside it, over it and under it, each of either height
        over, under = (M.OUT[2] / M.BAYS[k].drawers for k in (bay, name))
        shut = [F.knob_front(name, PATTERN) + F.knob(name, turn) + F.knob_bar(name, turn) for turn in (0, 90)] + [F.pull_front(name)]
        others += [m.translate((dx, 0, dz)) for m in shut for dx, dz in ((-M.OUT[0], 0), (M.OUT[0], 0), (0, over), (0, -under))]
    most = max(ov(m, F.turned(pads, bay, t)) for t in range(0, 91, 10) for m in others)
    y0, hollows = -F.FRONT_OUT - F.GRIP_OUT, []
    for turn in (0, 90):
        bar = F.knob_bar(bay, turn)
        x0, z0, x1, z1 = across(bar, y0 + 0.1).bounds()
        found = [c.bounds() for c in (rect(x0, z0, x1, z1) - across(bar, y0 + 0.1)).decompose()]
        a, b, c, d = max((f for f in found if f[0] > x0 + 0.1 and f[1] > z0 + 0.1 and f[2] < x1 - 0.1 and f[3] < z1 - 0.1), key=lambda f: f[2] - f[0], default=(0.0,) * 4)
        spot = along_y(circle(0.5), y0 - 1, y0 + 5).translate(((a + c) / 2, 0, (b + d) / 2))
        hollows.append([round(v, 1) for v in (c - a, d - b, last_free(0.0, 5.0, lambda t: ov(bar, spot ^ block(-99, -99, 199, y0 + t, -99, 199)) > TOUCH), (a + c) / 2 - XC, (b + d) / 2 - F.AXIS[bay])])
    (w, h, deep, right, _), (h_, w_, _, _, up) = hollows
    need(4 <= h == h_ and 5.5 <= w == w_ <= 7 and 0.5 <= deep <= 1 and min(right, up) >= (r - F.GRIP_IN) / 2, hollows_x_z_deep_from_the_axis=hollows)
    return need(most <= RUB and high >= 8, touches_mm3=most, hollow_mm=[w, h, deep], bar_mm=[round(2 * (r - F.GRIP_IN), 1), F.GRIP_W, round(high, 1)])


def card_way(bay, up=F.CARD_LIFT):
    """How a card comes out of the knob front, from its seat, as points on the way: [(forward, up, how far it leans, degrees)], all about the upper front edge of its place. Lifted; tipped till its foot is out of the face; down
    along the face, leaning more as less of it is behind that, till its rim's corners are under the place's; and out. The viewer draws it so (build.py)."""
    seat, down = F.seat(bay, "knob"), 7.0
    high, lean = seat.z1 - seat.z0, math.atan((seat.y1 + F.FRONT_OUT + 0.25) / (seat.z1 - seat.z0))
    more = lambda d: math.degrees(math.atan(math.tan(lean) * high / (high - d)))
    return [(0, up, float(a)) for a in np.linspace(0, math.degrees(lean), 9)] + [(0, up - float(d), more(d)) for d in np.arange(0, down, 0.25)] + [(float(out), up - down, more(down)) for out in np.arange(0, 4, 0.25)]


def card_fits(bay, fat=0.0, card=None):
    """A blank card, or that one, goes into its place in the knob front as a sliding door does: its rim up behind the face, in, and down with its lower edge behind it. There it stands by its weight with
    its rim behind the face, above and below, and can't come out until it is lifted by more than half a millimetre."""
    front, blank, seat = fixed(bay, fat)["front"], printed_off("card-knob", card or F.card_blank(bay, "knob"), fat), F.seat(bay, "knob")
    y, z = seat.y0, seat.z1

    def tipped(degrees, up, out=0.0):
        return blank.translate((0, -y, -z)).rotate((-degrees, 0, 0)).translate((0, y - out, z + stands + up))
    stands = 0.0                                                  # as it is drawn, till it is known how high it stands
    stands = last_free(0.5, -0.5, lambda d: ov(front, tipped(0, d)) > RUB)
    lifts = last_free(0.02, 2.0, lambda d: ov(front, tipped(0, d)) > RUB)
    way = max(ov(front, tipped(a, up, out)) for out, up, a in card_way(bay, min(F.CARD_LIFT, lifts - 0.05)))
    lean = card_way(bay)[8][2]
    x, middle = (seat.x0 + seat.x1) / 2, (seat.z0 + seat.z1) / 2                              # straight out it meets the face, from here to there behind it
    behind = [(front ^ tipped(0, 0, 0.6) ^ block(x - 1, -40, x + 1, 0, a, b)).bounding_box() for a, b in ((middle, 99), (-9, middle))]
    behind = {name: round(b[5] - b[2], 2) for name, b in zip(("above", "below"), behind)}
    held = {"out": ov(front, tipped(0, 0, 0.8)), "out, lifted by 0.5": ov(front, tipped(0, 0.5, 0.8)),
            "tipped out": ov(front, tipped(lean / 2, 0.0)), "tipped out, lifted by 0.3": ov(front, tipped(lean / 2, 0.3))}
    return need(way <= RUB and min(held.values()) >= 1 and min(behind.values()) >= CARD_HOLDS - 0.01,
                lifts_mm=lifts, on_the_way_mm3=way, held_mm3=held, behind_the_face_mm=behind)


def card(bay):
    """The knob front's card: how it goes in and stays, a wall's thickness all over, and the face that is left between it and the knob, which the picture shows. The pull front's: in its place."""
    blank, x = F.card_blank(bay, "knob"), F.CARD_SHOWS[bay]
    C.through(f"card-knob-{bay}", blank, M.SKIN, 0.25)
    room = across(F.knob_front(bay, PATTERN), F.seat(bay, "knob").y1 - F.RIM_T / 2)                # the posts in its room are too short for thick(), which looks for walls that go on
    thin = [c for c in (room - room.offset(0.005 - M.SKIN / 2, JoinType.Miter).offset(M.SKIN / 2 + 0.015, JoinType.Miter)).decompose() if c.area() > 0.1]
    need(not thin, posts_thin_at_x_z=[c.bounds() for c in thin])
    away = rect(x[0] - 1, x[2] - 1, XC + F.KNOB_R[bay] + 1, x[3] + 1) - across(F.knob_front(bay, PATTERN), F.LIP_FACE / 2 - F.FRONT_OUT)          # the holes in the face: the card's and the knob's
    of_card, of_knob = (max((c for c in away.decompose() if c.bounds()[0] <= at <= c.bounds()[2]), key=lambda c: c.area()) for at in (x[0] + 1, XC))
    face = along_y(of_card, 0, 1).min_gap(along_y(of_knob, 0, 1), 20.0)
    pull = F.card_blank(bay, "pull")
    return need(face >= CARD_BESIDE and ov(F.knob_front(bay, PATTERN), blank) <= RUB and ov(F.pull_front(bay), pull) <= RUB,
                shows_mm=[round(v, 1) for v in x], to_the_knob_mm=round(face, 2),
                pull_mm=[round(v, 1) for v in (pull.bounding_box()[3] - pull.bounding_box()[0], pull.bounding_box()[5] - pull.bounding_box()[2])]) | card_fits(bay)


# ---------------------------------------------------------------- printing, and the test (checks_fittings.py runs that)
def any_printer(bay):
    """Turning, locking, pushed in with the bolts out, and the card, from a printer whose outlines are FAT off, either way."""
    return {f"{fat:+.1f}": {"turns_mm3": turns(bay, fat)["overlap_mm3"], "locks": locks(bay, fat), "bolts_out": bolts_out(bay, fat), "card": card_fits(bay, fat)} for fat in (FAT, -FAT)}


def test_is_real():
    """The test's pieces are cut from the real parts, whole: the mouth with its ledges, and the end of a tray, which takes either front, that goes in and shuts."""
    test, real = TP.mouth_test(), {"mouth": B.frame() + TP.test_bar(), "tray": TP.tray_end("small")}
    extra = {name: round(m.volume() - ov(m, real[name]), 2) + 0.0 for name, m in test.items()}
    need(all(abs(v) < 0.01 for v in extra.values()), not_in_the_real_part_mm3=extra)
    fits = {}
    for name, front in (("knob", add([F.knob_front("small", PATTERN), *F.bolts("small", 90)])), ("pull", F.pull_front("small"))):
        ways = [ov(test["mouth"], pulled(front + (test["tray"] - F.click_fingers()), y)) for y in np.arange(0, 50, 2.0)]
        caught = [round(ov(pulled(front, 0.4), h), 2) for h in F.hooks("small")]
        fits[name] = need(max(ways) <= RUB and min(caught) > 0.3 and ov(front, test["tray"]) <= RUB, front=name, on_the_way_mm3=max(ways), hooks_mm3=caught)
    held = [round((test["mouth"] ^ pulled(b, 1.5)).rotate((-90, 0, 0)).project().area(), 1) for b in F.bolts("small", 0)]
    return need(min(held) >= FACE, bolts_hold_on_mm2=held) | {"fits": fits, "cm3": solids(test), "prints": printable(test)}


def front_checks(bay, tell=None) -> dict:
    """What shuts a bay: raises AssertionError with the check's name and its numbers."""
    checks = {f.__name__: f for f in (whole, play, goes_together, turns, anywhere, locks, pulls_in, rests, never_wedges, torque, bolts_out, cord_flat, air_tight,
                                      seal_holds, knob_strong, light_click, pull_front, fronts_alike, grid, pattern, hand, card, any_printer)}
    checks |= {"walls": lambda b: thick(parts(b)), "prints": lambda b: printable(parts(b))}
    if divided(bay):
        checks["bar_ends"] = bar_ends
    return run({name: functools.partial(check, bay) for name, check in checks.items()}, tell)
