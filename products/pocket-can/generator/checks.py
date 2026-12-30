"""What build.py looks at before it writes the pocket can: the built parts themselves, with a round of every nose, every caliber's.

    python3 products/pocket-can/generator/checks.py [caliber …]      prints every number; stops at the first that isn't good enough

It is arithmetic on drawings: nothing has been printed, so every fit, force and lean is an estimate. FAT is how far off a printer's outlines may be.
"""
import json
import math
import sys

import numpy as np
from manifold3d import CrossSection, JoinType, Manifold, OpType

import can as C
from geometry import circle, ext, rect, size, to_mesh
sys.path.append(str(C.ROOT / "products/cartridge-slider/generator"))
from checks_shared import need, overhangs, run, torn                 # noqa: E402  what the slider's checks measure a print with
from pool import pmap                                                # noqa: E402
import nose as N                                                     # noqa: E402

TOLD = {"9mm-luger": (55, 35), "308-win": (63, 76)}                  # mm: across and high, as the user was told
NEAR = 5.0
TOUCH, RUB = 0.001, 0.02            # mm3: less is rounding; the most that two parts may share as one moves
FAT = 0.1
GRIP = 10.0                         # mm: a head stands so far over the deck, for two fingers
LEAN, LEAN_OTHERS = 3.0, 5.0        # degrees: a usual round, and one with another nose
LAYER, JOINED = 0.2, 3.0             # mm: a layer; ceilings no further apart than this a slicer lays as one, seen in PrusaSlicer 2.7
SKIN, GAP, BRIDGE, BED = 0.8, 0.4, 12.0, 180.0      # mm: the thinnest wall, the narrowest gap that stays open, the longest bridge, the bed
E_PETG, MU = 2000.0, 0.3            # MPa; their friction on each other (both assumed)
ALONG, ACROSS = 50.0, 25.0          # MPa: what printed PETG stands along its layers, and across them (assumed)
ASIDE = 0.35                        # mm: a can on another moves aside no further, as the README says
HELD, SOLID = 0.15, 1.0             # mm: each edge of the inlay is at least so far under the lid's; five layers over a bridge, over the foam and over the groove in the base
CLEAR_OF = 0.1                      # mm: whatever a round doesn't stand on stays so far from it, also when it leans
OVER = 3.0                          # so many times over a lug has to stand a pull
STRAIN = 2.5                        # %: a tongue of PETG that bends along its layers springs back from this (assumed)
PULL = 100.0                        # N: two hands that pull at a shut lid


def ov(a, b) -> float:
    return (a ^ b).volume()


class Built:
    """A caliber's parts, made once."""
    def __init__(self, cid):
        k = self.k = C.can(cid)
        self.base, self.plain, self.lid, self.inlay, self.ring = C.base(k), C.base(k, False), C.lid(k), C.inlay(k), C.ring(k)
        self.test = C.lock_test(k)
        self.shapes = {nose: N.round_shape(k.cal, nose) for nose in N.noses(k.cal)}
        # one round's seat and hole, its middle at 0, 0; and how high each nose stands there, on the built part
        x, y = k.holes[-1]
        self.seat = (self.base ^ ext(circle(k.hole / 2 + 0.7, x, y), k.z_floor - 1, k.z_floor + 8)).translate((-x, -y, 0))
        self.hole = (self.base ^ ext(circle(k.hole / 2 + 1.0, x, y), k.z_floor - 1, k.z_deck + 1)).translate((-x, -y, 0))
        self.z = {nose: N.lands(self.seat, m, high=12.0) for nose, m in self.shapes.items()}
        self.rounds = {nose: N.stand_ins(k.cal, k.holes, z + 0.002, nose) for nose, z in self.z.items()}
        # leaning: how each nose stands from upright to as far as it goes by itself; and all the room its head takes over the deck then, to whatever side it leans, there or half way, at one hole and at all of them
        self.leaning = {nose: N.leaning(self.seat, self.hole, m, m.bounding_box()[5] / 2) for nose, m in self.shapes.items()}
        self.head = {nose: self.head_room(nose) for nose in self.shapes}
        self.heads = {nose: Manifold.batch_boolean([m.translate((x, y, 0)) for x, y in k.holes], OpType.Add) for nose, m in self.head.items()}
        self.tongues = C.around(C.tongue(k))
        # without the outermost, which the grips, the label and the lines are cut into and nothing touches: far fewer faces
        smooth = ext(circle(k.r - C.GRIP), -1, 200)
        self.core, self.inner = self.base ^ smooth, self.lid ^ smooth
        out = self.tongues - ext(circle(k.r_neck), 0, 99)
        self.stiff = {name: m - C.around(C.pocket(k)) - out for name, m in (("ring", self.base), ("plain", self.plain))}      # without what springs

    def head_room(self, nose):
        poses, top = self.leaning[nose], []
        for deg, x, _, far in {poses[0], poses[len(poses) // 2], poses[-1]} if poses else ():
            turned = [self.shapes[nose].rotate((0, deg, 0)).translate((at, 0, 0)) for at in (x, far)]      # each stands as high as its nose does there: further aside is higher
            leant = [m.translate((0, 0, N.lands(self.seat, m.trim_by_plane((0, 0, -1), -8.0)) + 0.002)).trim_by_plane((0, 0, 1), self.k.z_deck + 0.5) for m in turned]
            top += [m.rotate((0, 0, a)) for m in leant for a in range(0, 360, 10)]
        return Manifold.batch_hull(top)

    def lid_at(self, turn=0.0, up=0.0):
        return self.lid.rotate((0, 0, turn)).translate((0, 0, up))


def whole(b):
    """Every part is one watertight solid, and the inlay two; and no two corners of a print file are one when tools/print_3mf.py writes them to 0.0001 mm."""
    out = {}
    for name, m in {"base": b.base, "base-plain": b.plain, "lid": b.lid, "inlay": b.inlay, "ring": b.ring, **b.test}.items():
        out[name] = round(m.volume() / 1000, 1)
        file = to_mesh(C.printed(name, m))
        corners = len(np.unique(np.round(file.vertices - [*file.bounds.mean(axis=0)[:2], 0], 4), axis=0))      # about the middle of its box, as they are written there
        need(len(m.decompose()) == (2 if name == "inlay" else 1) and file.is_watertight and m.volume() > 0 and corners == len(file.vertices) and abs(file.volume - m.volume()) < 0.1, part=name, pieces=len(m.decompose()), corners=len(file.vertices), apart=corners)
    return {"cm3": out}


def holds(b):
    """As many rounds as told, and a size that is about what was told. Between two rims there is room as the rounds stand upright."""
    k = b.k
    across, _, high = size(b.base + b.lid + b.inlay + b.ring)
    told = TOLD.get(k.id)
    gap = min(math.dist(p, q) for i, p in enumerate(k.holes) for q in k.holes[:i]) - k.rim
    return need(len(k.holes) == (19 if k.id == "22-lr" else 12) and gap >= 0.5 and (not told or max(abs(across - told[0]), abs(high - told[1])) <= NEAR), rounds=len(k.holes), across_mm=across, high_mm=high, told_mm=told, between_rims_mm=round(gap, 2))


def stands(b):
    """Rounds with every nose stand in all of the holes, on their seats, and touch nothing else; each goes in and comes out straight; its head is far enough over the deck; by itself it leans no further than it may. Two that lean toward each
    other may touch with their rims: heads_touch says so."""
    k, out = b.k, {}
    gap = min(math.dist(p, q) for i, p in enumerate(k.holes) for q in k.holes[:i]) - k.rim
    for nose, m in b.shapes.items():
        z, tall = b.z[nose], m.bounding_box()[5]
        on = sum(ov(b.core, m.translate((x, y, z - 0.1))) > TOUCH for x, y in k.holes)
        way = max(ov(b.core, b.rounds[nose].translate((0, 0, up))) for up in np.arange(0.0, k.z_deck, 1.0))
        lean = b.leaning[nose][-1][0] if b.leaning[nose] else None
        now = {"stands_higher_mm": round(z - k.z_floor, 2), "head_mm": round(z + tall, 2), "over_the_deck_mm": round(z + tall - k.z_deck, 2), "on_its_way_mm3": round(way, 3), "leans_deg": lean}
        if lean is not None:
            now["heads_touch"] = 2 * math.sin(math.radians(lean)) * tall > gap
        out[nose] = need(on == len(k.holes) and way <= RUB and z >= k.z_floor - 0.01 and now["over_the_deck_mm"] >= GRIP and lean is not None and lean <= (LEAN if nose == "usual" else LEAN_OTHERS), nose=nose, stand=on, **now)
    return out


def lid_room(b):
    """Shut, the lid is 0.4 mm over the round that stands highest, whatever its nose, upright; there it is flat, and nothing in it is lower over any round. A round that leans has the edge of its head higher and further out: lid and foam disc stay at
    least CLEAR_OF from it too, to whatever side it leans, and so do the lid's lugs as they go past."""
    k = b.k
    heads = {nose: b.z[nose] + m.bounding_box()[5] for nose, m in b.shapes.items()}
    free = {nose: round(k.z_ceiling - h, 2) for nose, h in heads.items()}
    highest = max(heads, key=heads.get)
    foam = Manifold.cylinder(C.FOAM, k.r_foam - 0.5, k.r_foam - 0.5, 64).translate((0, 0, k.z_ceiling))
    met = {nose: ov(b.lid + foam, r) for nose, r in b.rounds.items()}
    outer = [p for p in k.holes if math.hypot(*p) > k.r_foam]
    over = min(ov(b.lid, b.shapes[highest].translate((x, y, b.z[highest] + C.OVER_HEAD + 0.05))) for x, y in outer)        # every outer round meets the flat first
    met_leaning = {name: max(ov(m, r) for r in b.heads.values()) for name, m in (("lid", b.lid), ("disc", foam))}
    peak = max(m.bounding_box()[5] for m in b.head.values())
    leaning = {"lid": k.z_ceiling - peak, "disc": k.z_ceiling - peak, "lugs": k.r_neck + C.CLEAR - k.r_out - max(m.bounding_box()[3] for m in b.head.values())}
    under = b.lid ^ ext(circle(k.r_out + k.rim / 2 + 0.2), k.z_deck + 1.5, k.z_ceiling - 0.01)
    return need(abs(free[highest] - C.OVER_HEAD) <= 0.02 and min(free.values()) >= C.OVER_HEAD - 0.02 and max(met.values()) <= TOUCH and over > TOUCH and under.volume() <= TOUCH and max(met_leaning.values()) <= TOUCH and min(leaning.values()) >= CLEAR_OF - 0.005,
                over_mm=free, highest=highest, most_met_mm3=round(max(met.values()), 3), lower_mm3=round(under.volume(), 3), middle_ones_mm=round(C.FOAM + C.OVER_HEAD, 2), foam_disc_mm=[round(2 * k.r_foam - 1, 1), C.FOAM],
                leaning_mm={n: round(v, 2) for n, v in leaning.items()}, leaning_met_mm3={n: round(v, 3) for n, v in met_leaning.items()})


def turns(b):
    """The lid comes straight down between the lugs, turns shut and is stopped at both ends; on its way it touches nothing but the tongues' bumps, and at either end not those; and no round, also not one that leans to whatever side, turning or lifted. Shut it is held by its three lugs. The same without the coloured ring."""
    k, out = b.k, {}
    need(k.turn <= 90, turn=k.turn)
    for name, stiff, whole_, ring in (("ring", b.stiff["ring"], b.base, b.ring), ("plain", b.stiff["plain"], b.plain, Manifold())):
        still, low = (stiff + ring).trim_by_plane((0, 0, 1), k.z_rim - C.RING_H - 1), b.lid.trim_by_plane((0, 0, -1), -(k.z_deck + 2))      # where the two are near each other
        way = max(max(ov(still, low.rotate((0, 0, t))), *(ov(r, b.inner.rotate((0, 0, t))) for r in b.heads.values())) for t in np.append(np.arange(0, k.turn, 2.0), k.turn))
        ends = [ov(whole_ + ring, b.lid_at(t)) for t in (0.0, k.turn)]
        bump = max(ov(b.tongues, low.rotate((0, 0, t))) for t in np.arange(0, k.turn, 2.0))
        lifts = max(max(ov(whole_ + ring, m), *(ov(r, m) for r in b.heads.values())) for up in np.arange(0.0, k.z_deck - k.z_rim + 2, 0.5) for m in [b.inner.rotate((0, 0, k.turn)).translate((0, 0, up))])
        lifts = max([lifts] + [ov(r, b.inner.rotate((0, 0, k.turn)).translate((0, 0, up))) for r in b.heads.values() for up in np.arange(k.z_deck - k.z_rim + 2, k.z_top, 1.0)])
        stops = [ov(stiff, b.lid_at(t)) for t in (-1.0, k.turn + 1.0)]
        rises = next((up for up in np.arange(0.0, 2.0, 0.01) if ov(stiff, b.lid_at(0.0, up)) > TOUCH), math.inf)      # without its lugs, for ever
        held = (stiff ^ b.lid_at(0.0, 0.8)).decompose()
        out[name] = need(way <= RUB and max(ends) <= TOUCH and bump > 0.05 and lifts <= RUB and min(stops) > TOUCH and len(held) == 3 and rises <= 0.4, turn_deg=round(k.turn, 1), turning_mm3=round(way, 3), shut_and_open_mm3=[round(v, 3) for v in ends],
                         lifting_mm3=round(lifts, 3), lugs=len(held), can_be_lifted_mm=round(float(rises), 2))
    return out


def clicks(b):
    """A tongue is a strip of the base, held along one side and higher there, with a bump that a lug of the lid presses in: how far, how hard, how much it stretches, from a printer that is thin, right or fat. Then what a hand needs to turn the lid
    over all three. Pressed in it has room behind it. All by a beam's sum: Estimated, not measured."""
    k, out = b.k, {}
    end, root = C.tongue_size(k)
    x = (np.arange(200) + 0.5) / 200 * root                          # from the bump back to the root
    high = np.minimum(k.z_deck - 0.5 - (k.z_rim - 0.6) + end + x, k.z_deck - 0.5)
    for name, off in (("thin", -FAT), ("", 0.0), ("fat", FAT)):
        t, press = C.TONGUE + 2 * off, C.PRESS + 2 * off
        inertia = high * t ** 3 / 12
        bends = float(np.sum(x ** 2 / (E_PETG * inertia)) * root / 200)             # mm for each N at the bump
        n = press / bends
        strain = float(np.max(n * x / inertia * t / 2) / E_PETG * 100)
        slope = 1.0                                                 # the bump's sides: 45 degrees
        turn = 3 * n * (slope + MU) / (1 - MU * slope)
        out[name or "as drawn"] = need(press > 0.1 and strain <= STRAIN, pressed_mm=round(press, 2), n_each=round(n, 1), strain_pct=round(strain, 2), at_the_rim_n=round(turn * k.r_neck / k.r, 1), torque_ncm=round(turn * k.r_neck / 10, 1))
    pressed = C.around(C.tongue(k).translate((0.0, C.PRESS + FAT, 0.0)))
    hits = ov(pressed ^ C.around(C.pocket(k)), b.stiff["ring"])
    real = max(ov(b.tongues, b.lid_at(t)) for t in (k.turn / 2,))
    need(hits <= TOUCH and real > 0.05, behind_it_mm3=hits, bump_in_the_lug_mm3=real)
    return out


def pulls(b):
    """What a pull at the shut lid does to its lugs and the base's: they bear on their 45 degree sides, and are sheared off a wall that is printed in one with them, layer on layer, so half its strength counts. A slope pushes the lid's wall out as hard as
    the pull; it is a hoop."""
    k = b.k
    bears = 120 - C.POST - max(C.free(k), 120 - C.POST - k.lug)      # shut, so much of a lid's lug is under one of the base's
    arc = 3 * math.radians(bears)
    shear = {"base": PULL / (arc * k.r_neck * (C.LAND + C.LUG)), "lid": PULL / (arc * k.r_skirt * (C.LID_LAND + C.LUG))}
    hoop = PULL / (2 * math.pi) / ((C.SKIRT - C.GRIP) * 4.0)
    times = min(0.6 * ACROSS / max(shear.values()), ALONG / hoop)
    return need(times >= OVER, pull_n=PULL, lugs_bear_deg=round(3 * bears), shear_mpa={n: round(v, 2) for n, v in shear.items()}, hoop_mpa=round(hoop, 2), times_over=round(times, 1))


def as_printed(m, off, z0, z1, step=0.05) -> Manifold:
    """A part between two heights, as a printer lays it whose outlines are `off` mm too wide: in slices, each so much larger all round."""
    return Manifold.batch_boolean([ext(cs.offset(off, JoinType.Miter), z, z + step) for z in np.arange(z0, z1 - step / 2, step) if not (cs := m.slice(z + step / 2)).is_empty()], OpType.Add)


def first(good, steps):
    """The first of some steps at which it is good, or None."""
    return next((round(float(x), 3) for x in steps if good(x)), None)


def solid_over(m, where, z) -> float:
    """How thick a part is over a hollow under it, mm: from height z up it is whole, all over that place."""
    return first(lambda up: (m.slice(z + up) ^ where).area() < 0.999 * where.area(), np.arange(0.05, 3.0, 0.05)) or 3.0


def stacks(b):
    """A can stands on another's lid, flat on flat, the rim of the inlay in its groove: it touches it, shares nothing with it, lifts straight off, and can't move aside by more than the play. So it does whichever way it is turned, and nothing locks."""
    k = b.k
    under, upper = b.lid + b.inlay, b.base.translate((0, 0, k.pitch))
    far = lambda a: max((d for d in np.arange(0, 1.5, 0.02) if ov(under, upper.translate((d * math.cos(a), d * math.sin(a), 0))) <= TOUCH), default=0.0)      # noqa: E731
    aside = {way: far(a) for way, a in (("x", 0.0), ("y", math.pi / 2), ("back", math.pi))}
    lifts = max(ov(under, upper.translate((0, 0, up))) for up in np.arange(0, 3, 0.2))
    rests = ov(b.lid, upper.translate((0, 0, -0.05)))
    on_it = ov(b.inlay, upper.translate((0, 0, -C.DEEP + C.RIDGE + 0.02)))      # the inlay carries nothing: over its rim there is room
    turned = max(ov(under, b.base.rotate((0, 0, a)).translate((0, 0, k.pitch))) for a in (17, 45, 90, 133))
    floor = solid_over(b.base, circle(k.r_ridge + C.RIDGE_TOP / 2) - circle(k.r_ridge - C.RIDGE_TOP / 2), C.DEEP)
    return need(ov(under, upper) <= TOUCH and floor >= SOLID and lifts <= TOUCH and rests > 5.0 and on_it <= TOUCH and min(aside.values()) >= 0.2 and max(aside.values()) <= ASIDE and turned <= TOUCH, pitch_mm=k.pitch, rim_mm=C.RIDGE, over_the_rim_mm=round(C.DEEP - C.RIDGE, 2), floor_over_the_groove_mm=floor, aside_mm={n: round(float(v), 2) for n, v in aside.items()}, rests_on_mm2=round(rests / 0.05))


def inlay_holds(b):
    """A half of the inlay in the lid's top, both cut out of the built parts, from a printer that is thin, right or fat. It goes in as a hand would do it: tilted, the straight edge first, under the bar, then the round one, whose two arms have to spring in past the
    lid's edge. In there it lies free but for its arms, and both its edges are under the lid's: measured at each by lifting it, wherever it may lie loose. What an arm needs is a beam's sum: Estimated, not measured."""
    k, out = b.k, {}
    low, top = k.z_top - C.RECESS + C.UNDER_IT, k.z_top + 0.05
    whole_half = max(b.inlay.decompose(), key=lambda m: m.bounding_box()[3])
    cut = (whole_half.trim_by_plane((0, 0, 1), low + 0.001), b.lid ^ ext(rect(-6, -18, 18, 18), low - 0.3, top))
    root, nose = C.ARM_AT[1], sum((C.ARM_AT[0], C.NOSE_TO)) / 2
    mid = k.r_inlay + C.OUT - C.ARM / 2
    long = math.radians(root - nose) * mid                           # from where an arm is held to the middle of its nose; pressed there it swings as if about a point a third of the way
    at = math.radians(root - (root - nose) / 3)
    pivot = np.array([mid * math.cos(at), mid * math.sin(at)])
    room = lambda more: ext(C.arms_room(k), 0, k.z_top - C.LOW + more)      # noqa: E731
    near_bar, near_edge = (ext(rect(x0, -8, x1, 8), 0, 200) for x0, x1 in ((-9, k.bar / 2 + 2), (k.bar / 2 + 2, 30)))
    for name, off in (("thin", -FAT), ("", 0.0), ("fat", FAT)):
        half, lid = as_printed(cut[0], off, low, k.high), as_printed(cut[1], off, low - 0.3, top)
        body, arm = half - room(0.001), max((half ^ ext(C.arc(0, math.degrees(at)), 0, 200) ^ room(-0.001)).decompose(), key=Manifold.volume, default=Manifold())      # not a film of the rim beside it
        numbers = {"printer": name or "as drawn"}
        need(arm.volume() > 1 and body.volume() > 100, wrong="the half has no arm where one should be", **numbers)

        def bent(by, x=0.0, up=0.0):                                 # an arm whose nose is pressed in so far
            a = -by / (2 * long / 3)
            return arm.translate((-pivot[0], -pivot[1], 0)).rotate((0, 0, math.degrees(a))).translate((pivot[0] + x, pivot[1], up))
        clear = lambda m: ov(lid, m) <= TOUCH                        # noqa: E731
        springs = lambda x, up=0.0: first(lambda by: clear(bent(by, x, up)), np.arange(0, 2.0, 0.02))      # noqa: E731
        # how far the stiff part of it may lie from one side to the other
        free = [x for x in np.arange(-1.2, 1.2, 0.02) if clear(body.translate((x, 0, 0)))]
        numbers["play_mm"] = round(float(max(free) - min(free)), 2) if free else None
        need(free and numbers["play_mm"] >= 0.04, wrong="a half is wider than its place", **numbers)
        x = min(free) + 0.01                                         # at the bar, where the arms press it
        rest, way = springs(x), [springs(x, up) for up in np.arange(0.0, k.z_top - low + 0.1, 0.05)]
        need(rest is not None and None not in way, wrong="an arm finds no way in", **numbers)
        most = max(way)
        numbers |= {"arms_pressed_mm": rest, "arms_give_mm": most}
        need(ov(bent(most + 0.05, x), body.translate((x, 0, 0))) <= TOUCH, wrong="an arm has no room to give so much", **numbers)
        tilts = [first(lambda n: clear(body.translate((-k.bar / 2, 0, -low - 0.4)).rotate((0, -deg, 0)).translate((k.bar / 2 + x + n % 8 * 0.05 - 0.1, 0, low + 0.4 + n // 8 * 0.05 - 0.1))), range(96)) for deg in (1, 2, 4, 6, 8)]
        need(None not in tilts, wrong="it can't come in tilted, its straight edge first", **numbers)
        thick_, inertia = C.ARM + 2 * off, (C.ARM + 2 * off) ** 3 * (k.z_top - C.LOW - low) / 12
        numbers |= {"arm_n": round(3 * E_PETG * inertia * most / long ** 3, 2), "strain_pct": round(150 * thick_ * most / long ** 2, 2)}
        # loose as far as no arm is pressed more than at the bar: at both ends of that, how far under the lid's edge is each of its own?
        loose = [x, max(v for v in free if v >= x - 0.02 and (by := springs(v)) is not None and by <= rest + 0.001)]
        up = first(lambda u: not clear((body + bent(rest)).translate((x, 0, u))), np.arange(0.0, 1.0, 0.02))
        numbers["lifts_mm"] = up
        need(up is not None, wrong="nothing holds it", **numbers)
        lifted, under = up + 0.04, lambda m, way: min((first(lambda d: clear(m(v).translate((way * d, 0, 0))), np.arange(0, 1.5, 0.02)) or 0.0) for v in loose)      # noqa: E731
        numbers |= {"under_the_bar_mm": under(lambda v: (body ^ near_bar).translate((v, 0, lifted)), 1), "under_the_edge_mm": under(lambda v: bent(rest if v == x else springs(v), v, lifted) ^ near_edge, -1)}
        need(up <= 0.3 and min(numbers["under_the_bar_mm"], numbers["under_the_edge_mm"]) >= HELD, wrong="an edge of it isn't under the lid's", **numbers)
        need(numbers["strain_pct"] <= STRAIN, wrong="an arm is bent too far", **numbers)
        out[numbers.pop("printer")] = numbers
    roof = solid_over(b.lid, circle(k.r_foam - 0.5), k.z_ceiling + C.FOAM)
    need(roof >= SOLID, roof_over_the_foam_mm=roof)
    return {**out, "roof_over_the_foam_mm": roof}


def ring_fits(b):
    """The coloured ring goes over the lugs, gives a little over its ridge, and then lies loose under the lid."""
    k = b.k
    down = [ov(b.base, b.ring.translate((0, 0, up))) for up in np.arange(0, k.z_deck, 0.2)]
    stretch = 100 * C.SNAP / (k.r_lug + C.RING_FIT)
    return need(down[0] <= TOUCH and 0.01 < max(down) and max(down[8:]) <= TOUCH and stretch <= STRAIN, on_mm3=round(down[0], 3), over_the_ridge_mm3=round(max(down), 2), stretch_pct=round(stretch, 2))


def longest_bridge(cs, below):
    """How far a flat ceiling has to reach at most: from every place in it the shortest way across, of twelve directions, that rests on something at both ends; endless where none does. The slider's own looks along x and y only, and takes a ceiling whole.
    A slicer lays all lines of one ceiling the same way, so some are longer than this says: that is what laid() measures."""
    inside_, held = cs.offset(-0.15, JoinType.Miter), below.offset(0.12, JoinType.Miter)      # below is a slice a little lower: a side at 45 degrees has come out by so much here
    x0, y0, x1, y1 = cs.bounds()
    spots = [(x, y) for x in np.arange(x0 + 0.05, x1, 0.8) for y in np.arange(y0 + 0.05, y1, 0.8)]
    grid = {p: math.inf for p in spots if not (inside_ ^ rect(p[0], p[1], p[0] + 0.01, p[1] + 0.01)).is_empty()}
    for deg in range(0, 180, 15):
        turned_, under = cs.rotate(deg), held.rotate(deg)
        c, s = math.cos(math.radians(deg)), math.sin(math.radians(deg))
        rows = {}
        for x, y in grid:
            rows.setdefault(round((s * x + c * y) / 0.2) * 0.2, []).append(((x, y), c * x - s * y))
        for y, row in rows.items():
            rests = [piece.bounds()[::2] for piece in (under ^ rect(-200, y, 200, y + 0.01)).decompose()]
            for piece in (turned_ ^ rect(-200, y, 200, y + 0.01)).decompose():
                a, _, b, _ = piece.bounds()
                if all(any(lo - 0.15 <= e <= hi + 0.15 for lo, hi in rests) for e in (a, b)):
                    for p, u in row:
                        if a - 0.05 <= u <= b + 0.05:
                            grid[p] = min(grid[p], b - a)
    return max(grid.values(), default=0.0)


def laid(m) -> list:
    """The bridges as a slicer lays them, [(how high, how long at most), ...]: layer by layer, what has nothing under it, and all lines of what is joined or nearly so one way: over the side on which it is narrowest.
    What is about as wide on every side may be laid any way, so there the longest counts. It leaves out what is narrower than two lines. PrusaSlicer 2.7 laid 11.2 mm over the inlay's place, as this says, and 27 and 32 under the can before this one, where this says 36 and 44."""
    out, below = [], m.slice(LAYER / 2)
    for n in range(1, math.ceil(m.bounding_box()[5] / LAYER - 0.5)):
        layer = m.slice((n + 0.5) * LAYER)
        new = CrossSection.batch_boolean([c for c in (layer - below.offset(LAYER, JoinType.Miter)).decompose() if not c.offset(-0.3, JoinType.Round).is_empty()] or [CrossSection()], OpType.Add)
        for group in new.offset(JOINED / 2, JoinType.Round).decompose() if not new.is_empty() else ():
            free = new ^ group
            x0, y0, x1, y1 = free.bounds()
            dots = CrossSection.batch_boolean([rect(x, y, x + 0.02, y + 0.02) for x in np.arange(x0, x1, 0.7) for y in np.arange(y0, y1, 0.7)] or [free], OpType.Add) ^ free
            at = np.array([p.to_polygons()[0].mean(axis=0) for p in dots.decompose()])
            ways = range(0, 180, 15)
            if len(at) > 3:
                spread, axes = np.linalg.eigh(np.cov(at.T))
                if spread[0] < 0.85 * spread[1]:
                    ways = [math.degrees(math.atan2(axes[1, 0], axes[0, 0]))]
            longest = 0.0
            for deg in ways:
                flat = free.rotate(-deg)
                _, y0, _, y1 = flat.bounds()
                rows = CrossSection.batch_boolean([rect(-200, y, 200, y + 0.01) for y in np.arange(y0 + 0.1, y1, 0.45)] or [CrossSection()], OpType.Add)
                longest = max([longest] + [c.bounds()[2] - c.bounds()[0] for c in (flat ^ rows).decompose()])
            out.append((round(n * LAYER, 2), round(longest + 2 * LAYER, 2)))      # both ends were cut back so much
        below = layer
    return out


def poses(b):
    """The parts as they print: the base upright, the lid on its top, the inlay and the ring flat."""
    return {"base": b.base, "base-plain": b.plain, "lid": C.printed("lid", b.lid), "inlay": C.printed("inlay", b.inlay), "ring": C.printed("ring", b.ring), **{n: C.printed(n, m) for n, m in b.test.items()}}


def prints(b):
    """Each part as it prints stands on the bed, and has nothing steeper than 45 degrees over air but short bridges."""
    out = {}
    for name, m in poses(b).items():
        hang = overhangs(m, longest_bridge) + laid(m)
        out[name] = need(abs(m.bounding_box()[2]) < 1e-6 and max(size(m)) <= BED and all(w <= BRIDGE for _, w in hang), part=name, size_mm=size(m), bridges_mm=sorted({w for _, w in hang}), at=sorted({(z, w) for z, w in hang if w > BRIDGE})[:5])
        out[name].pop("part"), out[name].pop("at")
    return out


def behind(cs, r) -> list:
    """Where an outside wall is thinner than SKIN, [(degrees, mm)]: along a ray every two degrees, all that is left of it, where that ends in what thick() leaves out, r from the axis."""
    rays = CrossSection([[(1.0, -0.005), (99.0, -0.005), (99.0, 0.005), (1.0, 0.005)]])
    star, out = CrossSection.batch_boolean([rays.rotate(a) for a in range(0, 360, 2)], OpType.Add), []
    for piece in (cs ^ star).decompose():
        p = piece.to_polygons()[0]
        far = np.hypot(p[:, 0], p[:, 1])
        if piece.area() < 0.005 * (far.max() - far.min()):            # not the whole ray: the side of a mark runs along it
            continue
        if far.max() > r - max(C.GRIP + C.CUT, C.SEAM) - 0.05 and far.max() - far.min() < SKIN - 0.01:
            x, y = p.mean(axis=0)
            out.append((round(math.degrees(math.atan2(y, x))), round(float(far.max() - far.min()), 2)))
    return out


def thick(b):
    """No wall thinner than SKIN, nor a gap narrower than GAP. The outside wall is measured along rays, with all that is cut into it. The rest without the outermost, as deep as the grips, that the label and the lines are cut into: so what is left behind them is what counts. In slices about every half millimetre as it prints. A slope that runs out is thin in one slice, but not in the next at the same place; the deck's very top, where the holes and its edge are cut back, is looked at by itself."""
    k, out = b.k, {}
    for name, m in poses(b).items():
        full = m
        if name not in ("ring", "inlay"):
            m = m ^ ext(circle(b.k.r - C.GRIP), -1, 200)
        top = m.bounding_box()[5]
        zs = np.linspace(0.45, top - 0.55, max(3, round(2 * top)))
        cuts = [m.slice(z) for z in zs]

        def lost(there, back, how):
            found = [how(cs.offset(there, JoinType.Miter).offset(back, JoinType.Miter), cs) for cs in cuts]
            return [(round(float(z), 1), *(round(v, 1) for v in c.bounds())) for z, p, q, r in zip(zs, found, found[1:], found[2:]) for c in (p ^ q ^ r).decompose() if c.area() > 0.15]
        r, q = SKIN / 2 - 0.005, GAP / 2 - 0.005
        thin, tight = lost(-r, r + 0.02, lambda moved, cs: cs - moved), lost(q, -q - 0.02, lambda moved, cs: moved - cs)
        points = [torn(cs, r) for cs in cuts]
        at = [round(float(z), 1) for z, a, c, d in zip(zs, points, points[1:], points[2:]) if a and c and d]
        shell = []
        for z in zs if name not in ("ring", "inlay") else ():
            hits = behind(full.slice(z), k.r)
            near = {deg for up in (-0.03, 0.03) for deg, _ in behind(full.slice(z + up), k.r)} if hits else ()      # a slice that grazes the level edge of a mark finds a film there, and just over and under it none
            shell += [(round(float(z), 1), *hit) for hit in hits if hit[0] in near]
        lip = [tuple(round(v, 1) for v in c.bounds()) for cs in ([full.slice(top - 0.02)] if name in ("base", "base-plain") else []) for c in (cs - cs.offset(-r, JoinType.Miter).offset(r + 0.02, JoinType.Miter)).decompose() if c.area() > 0.15]
        need(not thin and not tight and not at and not shell and not lip, part=name, outside_at_z_deg_mm=shell[:4], deck_top_at_x_y=lip[:4], thin_at_z_x_y=thin[:4], tight_at_z_x_y=tight[:4], thin_at_a_point_at_z=at[:4])
        out[name] = len(cuts)
    return {"walls_from_mm": SKIN, "gaps_from_mm": GAP, "slices": out}


CHECKS = {f.__name__: f for f in (whole, holds, stands, lid_room, turns, clicks, pulls, stacks, inlay_holds, ring_fits, prints, thick)}


def all_checks(cid, tell=None) -> dict:
    b = Built(cid)
    return run({name: (lambda f=f: f(b)) for name, f in CHECKS.items()}, tell)


def tried(cid):
    """For the report: every check, those that fail too."""
    b, out = Built(cid), {}
    for name, f in CHECKS.items():
        try:
            out[name] = f(b), True
        except AssertionError as e:
            out[name] = str(e), False
    return cid, out


if __name__ == "__main__":
    wrong = 0
    for cid, found in pmap(tried, sys.argv[1:] or list(C.CALIBERS)):
        for name, (numbers, good) in found.items():
            wrong += not good
            print(f"{cid} {name}: {'' if good else 'FAILED '}{json.dumps(numbers) if good else numbers}")
    sys.exit(f"{wrong} failed" if wrong else 0)
