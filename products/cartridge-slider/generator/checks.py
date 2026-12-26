"""Every check of the cartridge slider's parts, on the parts themselves: what is measured here is what gets printed.

    python3 products/cartridge-slider/generator/checks.py [frame] [drawer [caliber ...]]

prints each check's numbers: the frame's and one caliber's as they finish, several calibers' when they are done, one on each
core. The first one that fails ends it, with its name and its numbers, and exit code 1.
"""
import functools
import heapq
import json
import math
import sys

import numpy as np
from manifold3d import CrossSection, Manifold

import drawer as D
import frame as F
import module as M
from module import DEPTH, FRAME_AT, OUT, ov, sweep
from foam import stand_in_rounds                               # after module, which says where these are
from geometry import JoinType, add, block, ext, poly, rect, size, to_mesh, union
from pool import pmap

X0, _, Z0 = FRAME_AT                                    # the lowest frame's box, from corner to corner
X1, Z1 = X0 + OUT[0], Z0 + OUT[2]
TOUCH = 0.001       # mm3: less is rounding, where two parts share a face
RUB = 0.02          # mm3: the most a part may touch on its way in
HELD = 1.0          # mm3: what stops a part overlaps it at least this much ...
PLAY = 0.5          # ... once it has moved this far, mm; and the most the fronts may stand apart
FAT = 0.1           # mm: how far off a printer's outlines may be, either way
BED, BRIM, BRIDGE = 180.0, 5.0, 12.0     # mm: the printer, a frame's brim, the longest bridge
FLAT_BRIM = 2.5     # mm: the brim of the flat parts 175 mm long, a base and the covers: all the room there is on the bed
GAP = 2 * FLAT_BRIM          # mm: between parts on one plate, so that their brims just meet
LAYER = 0.2         # mm: from one slice to the next, in what is looked at layer by layer
PULL, OVER = 31.0, 3.0       # N: the pull that the link bears, v11's hardest; times this. A drawer's own is hardest_pull()
PLA_SHEAR, PLA_BEARING = 20.0, 40.0      # MPa, printed: assumptions, below half and below the whole of its usual 50 in tension


def need(ok, **numbers):
    """The numbers, for the report; or, when they are not good enough, for the error."""
    assert ok, numbers
    return numbers


def run(checks, tell=None):
    """{name: its numbers} of the checks {name: function}, up to the first that fails. Each is told as it finishes: tell(name,
    its numbers)."""
    out = {}
    for name, check in checks.items():
        try:
            out[name] = check()
        except AssertionError as e:
            raise AssertionError(f"{name}: {e}") from None
        if tell:
            tell(name, out[name])
    return out


def across(m, y):
    """A slice across the box at y, in (x, z)."""
    return m.rotate((90, 0, 0)).slice(y).mirror((0, 1))


def turned(m, degrees, x):
    """Turned about the upright axis at x on the frames' back face."""
    return m.translate((-x, -DEPTH, 0)).rotate((0, 0, degrees)).translate((x, DEPTH, 0))


# ---------------------------------------------------------------- the frame by itself
@functools.cache
def frame_parts():
    """Every part that is printed for the frame, by its file's name."""
    return {"frame-two": F.frame("small"), "frame-one": F.frame("tall"), "peg-1": F.peg(0), "peg-2": F.peg(1), "peg-3": F.peg(2),
            "peg-puller": F.puller(), "base": F.base(), "base-link": F.link(), "toe-left": F.toe("left"),
            "toe-right": F.toe("right"), "cover-top": F.cover_top(), "cover-side": F.cover_side("right")}


def outside():
    """Both frames fill the same box exactly, and only the four bosses on the roof stand out of it."""
    out = {}
    for bay in M.BAYS:
        over, body = F.frame(bay).split_by_plane((0, 0, 1), Z1)
        off = max(abs(p - q) for p, q in zip(body.bounding_box(), (X0, 0, Z0, X1, DEPTH, Z1)))
        out[bay] = need(off <= 0.001 and len(over.decompose()) == 4, off_mm=round(off, 4), bosses=len(over.decompose()),
                        bosses_mm=round(over.bounding_box()[5] - Z1, 3))
    return out


def whole(parts=None):
    """Every part is one watertight solid. Gives its volume, cm3."""
    out = {}
    for name, m in (parts or frame_parts()).items():
        need(len(m.decompose()) == 1 and to_mesh(m).is_watertight and m.volume() > 0, part=name, pieces=len(m.decompose()), mm3=m.volume())
        cm3 = m.volume() / 1000
        out[name] = round(cm3, 1 if cm3 >= 1 else 3)
    return out


def air(part):
    """The air round and in a frame with its front closed: (outside, [each bay's own, the lowest first])."""
    room = block(X0 - 2, 0, X1 + 2, DEPTH + 2, Z0 - 2, Z1 + 4)
    pieces = sorted((room - part).decompose(), key=lambda p: p.bounding_box()[2])
    return pieces[0], pieces[1:]


def closed():
    """A bay's air reaches no other bay and no outside, but through its mouth."""
    out = {}
    for bay, b in M.BAYS.items():
        cm3 = [round(a.volume() / 1000, 1) for a in air(F.frame(bay))[1]]
        out[bay] = need(len(cm3) == b.drawers and min(cm3) >= round(b.w * b.h * (DEPTH - M.BACK) / 1000, 1), bays_cm3=cm3)
    return out


def skin(which=tuple(M.BAYS)):
    """No wall under M.SKIN between a bay and the outside or another bay: in slices across the frame every 1 mm, in the shelf
    and the roof from slice to slice every 0.25 mm, and at last straight through the solid, in any direction."""
    out, least = {}, M.SKIN - 1e-4

    def thin(p, q, reach):
        return (p.offset(reach, JoinType.Round) ^ q).area() > 1e-6
    for bay, b in ((bay, M.BAYS[bay]) for bay in which):
        outer, bays = air(F.frame(bay))
        walls = [(p, q) for i, p in enumerate(bays) for q in bays[i + 1:] + [outer]]
        for p, q in walls:
            p, q = (m.rotate((90, 0, 0)) for m in (p, q))
            for y in range(int(DEPTH - M.BACK)):
                need(not thin(p.slice(y + 0.01), q.slice(y + 0.01), least), bay=bay, under_mm=M.SKIN, at_y=y)
        for p, over, (_, _, z) in zip(bays, bays[1:] + [outer], M.places(bay)):
            for z in np.arange(z + b.h - 0.01, z + b.h + M.T - M.SKIN, 0.25):
                for up in (0, 0.25, 0.5, 0.75):
                    need(not thin(p.slice(z), over.slice(z + up), math.sqrt(least ** 2 - up ** 2)), bay=bay, under_mm=M.SKIN, at_z=round(z, 2))
        thinnest = min(p.min_gap(q, 5.0) for p, q in walls)
        out[bay] = need(thinnest >= least, thinnest_mm=round(thinnest, 3))
    return out


# ---------------------------------------------------------------- frames together
def above(m, frames=1):
    return m.translate((0, 0, frames * OUT[2]))


def beside(m, frames=1):
    return m.translate((frames * OUT[0], 0, 0))


def goes_down():
    """Lowered straight down onto its place, the last 10 mm: nothing touches."""
    two, one, base, cover = F.frame("small"), F.frame("tall"), F.base(), F.cover_top()
    bases = base + beside(base)
    linked = bases + F.link()
    pairs = {"two on one": (one, above(two)), "one on two": (two, above(one)), "two on base": (base, two), "one on base": (base, one),
             "cover on two": (two, cover), "cover on one": (one, cover),
             "link into bases": (bases, F.link()), "left on linked bases": (linked, two), "right on linked bases": (linked, beside(one))}
    out = {name: sweep(still, m, (0, 0, 1), 10, 1.0) for name, (still, m) in pairs.items()}
    return need(max(out.values()) < TOUCH, **out)


def joints():
    """Every kind of joint, alone: {name: (the lowest frame's face it is on, that frame, what is pegged to it)}."""
    two, one = F.frame("small"), F.frame("tall")
    return {"frame over frame": ("roof", two, above(one)), "frame on base": ("floor", one, F.base()),
            "frame beside frame": ("right", two, beside(one)), "top cover": ("roof", one, F.cover_top()),
            "left cover": ("left", two, F.cover_side("left")), "right cover": ("right", two, F.cover_side("right"))}


def peg_goes_in():
    """The middle peg slid in from 70 mm behind, at every kind of joint: free up to the last 0.05 mm, tight there, its end a
    little inside the back and some slot left in front of it."""
    out = {}
    for name, (face, *halves) in joints().items():
        peg, inside = F.peg_at(face)
        rubs = max(sweep(m, peg.translate((0, 70, 0)), (0, -1, 0), 69.95) for m in halves)
        tight = min(ov(m, peg.translate((0, -0.1, 0))) for m in halves)
        _, front, _, _, end, _ = peg.bounding_box()
        rod = F.place(block(-1, front - 9, 1, front, -F.PEG_T, F.PEG_T), face)          # ahead of the peg, as thick as it is
        left = front - max((m ^ rod).bounding_box()[4] for m in halves)
        out[name] = need(rubs <= RUB and tight > RUB and 1.0 <= inside <= 2.0 and abs(DEPTH - end - inside) < 1e-6 and left >= 1.0,
                         rubs_mm3=rubs, pushed_0_1_more_mm3=tight, end_inside_mm=round(DEPTH - end, 2), slot_left_mm=round(left, 2))
    return out


def joint_holds():
    """Every kind of joint alone, the middle peg in it: one half moved PLAY off the other. With the peg, and the half that stays
    holds the peg; without it, and the peg holds the half that goes. Where there are bosses, a half moved PLAY forward or back
    runs into each of the four."""
    out, off = {}, {"roof": (0, 0, PLAY), "floor": (0, 0, -PLAY), "left": (-PLAY, 0, 0), "right": (PLAY, 0, 0)}
    for name, (face, stays, goes) in joints().items():
        peg = F.peg_at(face)[0]
        numbers = {"peg_goes_along": ov(stays, peg.translate(off[face])), "peg_stays": ov(goes.translate(off[face]), peg)}
        if face in ("roof", "floor"):
            for how, y in (("forward", -PLAY), ("back", PLAY)):
                bites = [b.volume() for b in (stays ^ goes.translate((0, y, 0))).decompose()]
                numbers[f"{how}_least_boss"] = min(bites) if len(bites) == len(F.BOSSES) else 0.0
        out[name] = {k: round(v, 2) for k, v in numbers.items()}
        need(min(numbers.values()) >= HELD, joint=name, overlap_mm3=out[name])
    return out


PEG_YS = (115.0, 160.0)      # where a joint is sliced: near both ends of the peg


def halves(fat):
    """The joints of a printer whose outlines are fat mm off: {name: (the slices across the lower half, across the upper half)},
    at PEG_YS, the seam at z = 0. A frame prints standing, so its whole slice grows by fat, its outer face too: that half then
    stands fat further off. A base and a cover print lying, so they only grow sideways."""
    def half(part, seam, up):                              # 4 mm of it, above its seam (up 1) or under it (up -1)
        m = part.translate((0, 0, -seam)) ^ block(F.XC - 20, 0, F.XC + 20, DEPTH, min(0, 4 * up), max(0, 4 * up))
        return [across(m, y) for y in PEG_YS]

    def stood(up, slices):
        return [cs.offset(fat, JoinType.Miter).translate((0, up * fat)) for cs in slices]
    box = F.frame("small")
    roof, floor = stood(-1, half(box, Z1, -1)), stood(1, half(box, Z0, 1))
    base, cover = ([wider(cs, fat) for cs in half(*part)] for part in ((F.base(), Z0, -1), (F.cover_top(), Z1, 1)))
    return {"frame on frame": (roof, floor), "frame on base": (base, floor), "cover on frame": (roof, cover)}


def wider(cs, fat):
    """A slice (x, z) of a part that printed lying: fat mm more to either side, or less."""
    a, b = (cs.translate((s * abs(fat), 0)) for s in (-1, 1))
    return a + b if fat > 0 else a ^ b


def ends_inside(size, fat, lower, upper):
    """How far inside the back a peg's end lies when it is tight between two halves(), mm. The peg prints lying, so it grows
    sideways and at its ends. In the slot it can move up and down a little, and so finds the middle of two unlike halves."""
    peg = F.peg(size).translate((0, 0, -Z1))
    end = peg.bounding_box()[4]

    def binds(inside):
        slices = [wider(across(peg, y + end + fat - (DEPTH - inside)), fat) for y in PEG_YS]
        down, up = -0.15, 0.15
        while up - down > 0.002:
            z = (down + up) / 2
            low, high = (any((cs.translate((0, z)) ^ h).area() > 1e-4 for cs, h in zip(slices, half)) for half in (lower, upper))
            if low == high:
                return low
            down, up = (down, z) if low else (z, up)           # the lower half pulls it down, the upper one up
        return True
    lo, hi = -12.0, 12.0
    while hi - lo > 0.005:
        mid = (lo + hi) / 2
        lo, hi = (lo, mid) if binds(mid) else (mid, hi)
    return lo


def peg_any_printer():
    """Everything fat, or everything thin, by up to FAT: one of the three pegs always ends tight 0 to 3 mm inside the back, and
    it is the same one in every joint, whether its halves printed standing or lying."""
    out = {}
    for k in range(-10, 11):
        fat = k * FAT / 10
        ends = {joint: [round(ends_inside(s, fat, *pair), 2) for s in range(3)] for joint, pair in halves(fat).items()}
        need(any(all(0 <= e[s] <= 3 for e in ends.values()) for s in range(3)), printer_off_mm=round(fat, 2), ends_inside_mm=ends)
        if k % 5 == 0:
            out[f"{fat:+.2f}"] = ends
    return need(F.SLOT_L - F.PEG_L - 3 - 2 * FAT >= 1, ends_inside_mm=out, slot_left_mm=F.SLOT_L - F.PEG_L - 3)


@functools.cache
def wall():
    """Two columns of two frames on linked bases, with all their pegs: {name: solid}. Names start with the column, or "seam"."""
    out = {"seam link": F.link()}
    for c in (0, 1):
        out[f"{c} base"] = beside(F.base(), c)
        for f in (0, 1):
            out[f"{c}{f} frame"] = beside(above(F.frame(("small", "tall")[(c + f) % 2]), f), c)
            out[f"{c}{f} peg under"] = beside(above(F.peg_at("floor")[0], f), c)
    for f in (0, 1):
        out[f"seam{f} peg"] = above(F.peg_at("right")[0], f)
    return out


FAN = math.degrees(math.asin(PLAY / DEPTH))      # turned this far about its back edge, a frame's front has moved PLAY


def held():
    """In that wall each frame, moved PLAY any way or turned so that its front moves PLAY, runs into a neighbour or a peg. And so
    does a whole column with its base, though no boss holds it: the two pegs of the seam do, and along y the link.

    Pegs stay where they are here, so this says that no part can leave its place, not that both halves of a joint hold the peg:
    that is joint_holds(). Along y a peg stops nothing: it goes with the column that is further back, and is loose in the other.
    And a link gives way by half before it stops anything. So there, link and pegs are moved to where they help least."""
    solids, out = wall(), {}
    moves = {f"{sign}{axis}": lambda m, d=d, k=k: m.translate(tuple(d * (i == k) for i in range(3)))
             for k, axis in enumerate("xyz") for sign, d in (("+", PLAY), ("-", -PLAY))}
    moves |= {f"turned {sign}": lambda m, d=d: turned(m, d, X1) for sign, d in (("+", FAN), ("-", -FAN))}
    for name in (n for n in solids if n.endswith("frame")):
        for how, move in moves.items():
            bite = sum(ov(move(solids[name]), m) for n, m in solids.items() if n != name)
            out[how] = min(out.get(how, 1e9), need(bite >= HELD, frame=name, moved=how, overlap_mm3=bite)["overlap_mm3"])
    first, second = ([m for n, m in solids.items() if n[0] == c] for c in "01")
    pegs, link = [solids["seam0 peg"], solids["seam1 peg"]], solids["seam link"]

    def bite(ms, stills):
        return sum(ov(m, still) for m in ms for still in stills)
    for how in ("+x", "-x", "+z", "-z", "turned +", "turned -"):
        out[f"column {how}"] = need((v := bite(map(moves[how], second), first + pegs)) >= HELD, column=1, moved=how, overlap_mm3=v)["overlap_mm3"]
    for how, y in (("+y", PLAY), ("-y", -PLAY)):
        second_there, pegs_there = [moves[how](m) for m in second], [m.translate((0, max(y, 0), 0)) for m in pegs]
        without = bite(second_there, first) + bite(pegs_there, first + second_there)
        linked = bite([link.translate((0, y / 2, 0))], first + second_there)
        # more than RUB, not HELD: the link stops a column after 0.48 mm (slides(0)), so PLAY takes it only 0.02 mm further, and
        # that is 0.3 mm3. It can't stop it sooner: with less clearance it would not go in from a fat printer
        out[f"column {how}"] = need(without < TOUCH and linked > RUB, column=1, moved=how, without_link_mm3=without, link_mm3=linked)["link_mm3"]
    return {"turned_degrees": round(FAN, 3), "least_overlap_mm3": {k: round(v, 1) for k, v in out.items()}}


def fronts():
    """How far apart two columns' fronts can stand with the peg in their seam tight, and when it stopped 0.5 mm short:
    one frame turned about its back edge, the peg half as far, until the peg stops it."""
    peg, (a, b) = F.peg_at("right")[0], (F.frame("small"), beside(F.frame("tall")))

    def gap(short):
        for k in range(1, 100):
            angle = 0.01 * k                                # its front away from the other's
            p = turned(peg.translate((0, short, 0)), angle / 2, X1)
            if max(ov(a, p), ov(turned(b, angle, X1), p)) > RUB:
                return round(DEPTH * math.sin(math.radians(angle)), 2)
        return math.inf
    tight, short = gap(0.0), gap(0.5)
    return need(max(tight, short) <= PLAY, gap_mm=tight, gap_peg_0_5_short_mm=short)


def slides(fat):
    """How far a column can slide along y past the next before the link between their bases stops it, mm, from a printer whose
    outlines are fat mm off; below 0 the link does not go in. Measured on slices from above: bases and link print lying, so
    their outlines grow all round, and the bases stand that much further apart."""
    link = F.link()
    z = (link.bounding_box()[2] + link.bounding_box()[5]) / 2
    base, link = (m.slice(z).offset(fat, JoinType.Miter) for m in (F.base(), link.translate((fat, 0, 0))))
    for k in range(200):                                        # the link goes half as far
        if (link.translate((0, 0.005 * k)) ^ (base + base.translate((OUT[0] + 2 * fat, 0.01 * k)))).area() > 1e-4:
            return round(0.01 * (k - 1), 2)
    return math.inf


def links():
    """The link: it goes in from a printer FAT off, lets a column slide no further than PLAY, lies under the base's top and is
    kept there by the frame; its pocket leaves M.SKIN to everything else in a base; and it bears the hardest pull, OVER times."""
    base, link = F.base(), F.link()
    x0, y0, z0, x1, y1, z1 = link.bounding_box()
    out = need(slides(FAT) >= 0 and slides(0) <= PLAY, slides_mm={f"{fat:+.2f}": slides(fat) for fat in (-FAT, 0.0, FAT)})
    out |= need(z1 < Z0 and ov(link.translate((0, 0, PLAY)), F.frame("small")) >= HELD, under_the_top_mm=round(Z0 - z1, 2))
    air = (block(X0, 0, X1, DEPTH, Z0 - F.BASE_T, Z0) - base).decompose()
    pockets = [a for a in air if a.bounding_box()[2] > z0 - 0.01 and abs(a.bounding_box()[1] - y0) < 1]
    need(len(pockets) == 2, pockets_that_reach_no_other_hole=len(pockets))
    gap = min(p.min_gap(q, 9.0) for p in pockets for q in [a for a in air if a not in pockets] + [F.bosses(Z0)])
    out |= need(gap >= M.SKIN, skin_mm=round(gap, 2))
    # the pull goes through its neck as shear, and turns it: so it bears on the pocket's side four times as hard at the seam
    # as it would spread evenly. Half of the neck is taken as plastic: walls, top and bottom, and little inside
    neck = (link ^ block(X1 - 0.05, y0, X1 + 0.05, y1, z0, z1)).volume() / 0.1
    shear, bearing = PULL / (neck / 2), 4 * PULL / ((z1 - z0 - F.BED_EDGE) * (x1 - x0) / 2)
    return out | need(min(PLA_SHEAR / shear, PLA_BEARING / bearing) >= OVER, neck_mm2=round(neck, 1), shear_mpa=round(shear, 1),
                      bearing_mpa=round(bearing, 1), times_over=[round(PLA_SHEAR / shear, 1), round(PLA_BEARING / bearing, 1)])


def toes():
    """Slid into the base from the front: free all the way, stopped 46 mm in front of the frame, and held any other way. The
    column tips over F.TIP_Y: a rubber foot 10 mm across, in the middle of its recess, has its front edge there."""
    out, base = {}, F.base()
    ways = {"in": (0, PLAY, 0), "up": (0, 0, PLAY), "down": (0, 0, -PLAY), "left": (-PLAY, 0, 0), "right": (PLAY, 0, 0)}
    for side in ("left", "right"):
        m = F.toe(side)
        rubs, front = sweep(base, m.translate((0, -100, 0)), (0, 1, 0), 100), m.bounding_box()[1]
        stops = {how: ov(base, m.translate(way)) for how, way in ways.items()}
        x0, y0, z0, x1, _, _ = m.bounding_box()
        recess = [b for a in (block(x0, y0, x1, 0, z0 + 0.1, z0 + 0.2) - m).decompose() if (b := a.bounding_box())[1] > y0 + 1]
        tips = (recess[0][1] + recess[0][4]) / 2 - 5.0
        out[side] = need(rubs < TOUCH and min(stops.values()) >= HELD and abs(front + 46) < 1e-6 and len(recess) == 1 and abs(tips - F.TIP_Y) < 1e-3,
                         rubs_mm3=rubs, front_at=front, tips_at=round(tips, 2), moved_0_5_mm3=stops)
    return out


def puller():
    """In the middle peg's notches: clear all round, stopped by the peg when pulled, and free to go in and out."""
    p, peg = F.puller(), F.peg_at("roof")[0]
    joint = F.frame("small") + above(F.frame("tall"))
    aside = p.translate((-F.HOOK, 0, 0))
    rubs = max(sweep(m, aside, way, upto, 0.5) for m in (peg, joint) for way, upto in (((0, 1, 0), 20), ((1, 0, 0), F.HOOK)))
    clear = min(p.min_gap(m, 5.0) for m in (peg, joint))
    hooks = [round(h.volume(), 2) for h in (p.translate((0, 1.0, 0)) ^ peg).decompose()]
    return need(rubs < TOUCH and clear >= 0.2 and len(hooks) == 2 and min(hooks) >= HELD,
                rubs_mm3=rubs, clear_mm=round(clear, 3), hooks_pulled_1mm_mm3=hooks)


# ---------------------------------------------------------------- printing
def longest_bridge(cs, below):
    """A flat ceiling's longest free way across, along x or y, whichever is better: endless if one end rests on nothing."""
    def way(cs, below):
        x0, y0, x1, y1 = cs.bounds()
        longest = 0.0
        for y in np.arange(y0 + 0.05, y1, 0.5):
            for piece in (cs ^ rect(x0 - 1, y, x1 + 1, y + 0.01)).decompose():
                a, _, b, _ = piece.bounds()
                ends = [(below ^ rect(x - 0.15, y, x + 0.15, y + 0.01)).area() > 0 for x in (a, b)]
                longest = max(longest, b - a if all(ends) else math.inf)
        return longest
    return min(way(cs, below), way(cs.rotate(90), below.rotate(90)))


def overhangs(m):
    """What prints over air: every patch of faces that lean out more than 45 degrees (half a degree for rounding) and are wider
    than 0.6 mm; and every piece of a layer that has nothing of the layer below under it, however its edge leans. Gives (how
    high, how long a bridge), endless if it is no bridge."""
    mesh = to_mesh(m)
    down = (mesh.face_normals[:, 2] < -math.sin(math.radians(45.5))) & (mesh.triangles_center[:, 2] > 0.05)
    joined = mesh.face_adjacency[down[mesh.face_adjacency].all(axis=1)]
    patch = np.arange(len(down))
    while True:                                                  # each face takes the lowest number among its neighbours'
        was = patch.copy()
        for a, b in (joined.T, joined.T[::-1]):
            np.minimum.at(patch, a, patch[b])
        if (was == patch).all():
            break
    out = []
    for k in np.unique(patch[down]):
        tris = mesh.triangles[down & (patch == k)]
        cs = CrossSection([t[::-1, :2] for t in tris])              # they face down: turned round they are counter-clockwise
        if cs.offset(-0.3, JoinType.Round).is_empty():
            continue
        z0, z1 = tris[:, :, 2].min(), tris[:, :, 2].max()
        out.append((round(float(z0), 2), round(longest_bridge(cs, m.slice(z0 - 0.05)), 2) if z1 - z0 < 0.01 else math.inf))
    below = m.slice(LAYER / 2)
    for k in range(1, math.ceil(m.bounding_box()[5] / LAYER - 0.5)):      # each layer's middle
        layer = m.slice((k + 0.5) * LAYER)
        out += [(round(k * LAYER, 2), math.inf) for piece in layer.decompose() if (piece ^ below).area() < 1e-6]
        below = layer
    return out


def printable(parts, brim):
    """Each part as it prints: on the bed, small enough with its brim ({name: mm}), and nothing over air but short bridges."""
    out = {}
    for name, m in parts.items():
        m = F.printed(name, m)
        (x, y, z), b, hang = size(m), 2 * brim.get(name, 0), overhangs(m)
        out[name] = {"size_mm": [x, y, z], "bridges_mm": sorted({w for _, w in hang})}
        need(abs(m.bounding_box()[2]) < 1e-6 and max(x + b, y + b, z) <= BED and all(w <= BRIDGE for _, w in hang),
             part=name, size_mm=[x, y, z], brim_mm=b / 2, over_air=hang)
    return out


def prints():
    """And a base goes on one plate with its toes and its link, in a row, each with its FLAT_BRIM."""
    out = printable(frame_parts(), {"frame-two": BRIM, "frame-one": BRIM, "cover-top": FLAT_BRIM, "cover-side": FLAT_BRIM})
    plate = [out[k]["size_mm"] for k in ("base", "toe-left", "toe-right", "base-link")]
    wide = round(sum(x for x, _, _ in plate) + GAP * (len(plate) - 1) + 2 * FLAT_BRIM, 2)
    long = round(max(y for _, y, _ in plate) + 2 * FLAT_BRIM, 2)
    return out | {"base's plate": need(max(wide, long) <= BED, with_brims_mm=[wide, long])}


def frame_checks(tell=None) -> dict:
    """The frame and what joins it: raises AssertionError with the check's name and its numbers."""
    checks = outside, whole, skin, closed, goes_down, peg_goes_in, joint_holds, peg_any_printer, held, fronts, links, toes, puller, prints
    return run({f.__name__: f for f in checks}, tell)


# ---------------------------------------------------------------- a drawer
STEP = 2.0          # mm: from one place of a sliding drawer to the next
SPONGE = (0.5, 1.0)          # mm: the least and the most the seal strip may be squeezed: a sixth and a third of its 3 mm
SNAP, PINCH = 2.0, 0.6       # %: what a hook may bend, once, and the hinge of a stop's finger, each time (v11's limit)
ALONG, ACROSS = 50.0, 25.0   # MPa: what printed PLA or PETG stands along its layers, and across them (half: an assumption)
E_PLA = 3500.0      # MPa: its stiffness (a typical value, assumed)
MU = 0.3            # friction (assumed)
STRIP_MPA, STRIP_MU = 0.034, 0.5         # how hard the firmest sponge strip presses when squeezed a quarter (ASTM D1056, 2C1:
                    # 14 to 34 kPa), and its friction (assumed)
SPEED = 0.3         # m/s: a drawer that is pulled open without care, when it meets its stop
TPU = {"85A": 12.0, "95A": 40.0}         # MPa: the bumpers' stiffness (assumed; it grows as they are pressed, which is left out)
DECK_PUSH, DECK_MPA = 20.0, 32.0         # N: a hand on the hole deck; MPa: v11's limit for it
SAG = 2.5           # mm: how far a full drawer's front may bend down by itself (v11's limit)
SPREAD = 0.2        # mm: a printer's first two layers may be this much fatter still
GAP_OPEN = 0.4      # mm: a gap in a part that has to stay open is this wide at least: a printer FAT off leaves half of it
SLIP = 0.02         # mm: a pull has to draw a hook's barb in by this much at least, for toward_release() is only a sum
PUSH = 80.0         # N: what a row of hooks may ask for as a head is pushed on, once: both palms
ATMOSPHERE = 0.1013          # MPa
DRAWER_BRIM = {"tray": 3.0, "tray-foam": 3.0, "bumper": 3.0}     # mm, v11's; the deck and the heads have none. It must stay out of the
                    # slots round the tray's fingers: cut out of there it leaves burrs, and left there it holds them fast


def pulled(m, by):
    """Pulled out by so much."""
    return m.translate((0, -by, 0))


def in_bays(m, bay):
    """A drawer's part, in every drawer of the frame."""
    return add([m.translate(p) for p in M.places(bay)])


def last_free(free, stuck, touches, digits=2):
    """How far something can go from free toward stuck before touches(how far)."""
    while abs(stuck - free) > 0.1 ** digits / 2:
        mid = (free + stuck) / 2
        free, stuck = (free, mid) if touches(mid) else (mid, stuck)
    return round(free, digits)


@functools.cache
def drawer_parts(cal):
    """Every part that is printed for a drawer, by its file's name (a caliber's own parts without the caliber)."""
    return {"tray": D.tray(cal, False), "tray-foam": D.tray(cal, True), "hole-deck": D.deck(cal), f"head-{cal.bay}": D.head(cal.bay),
            "bumper": D.bumpers()[0]}


@functools.cache
def grams(cal):
    """A full drawer, its parts taken as solid, with a silica cassette of 40 g."""
    return len(cal.holes) * cal.round_g + 1.24e-3 * sum(m.volume() for m in (D.tray(cal, False), D.deck(cal), D.head(cal.bay))) + 40


@functools.cache
def rounds(cal):
    """Stand-ins of the longest rounds, on the tray's floor."""
    return stand_in_rounds({"rim": cal.rim, "oal": cal.oal}, cal.holes, cal.floor)


def pinched(m):
    """The stop's fingers, or the bumpers in them, their free ends pinched together: each turned D.PINCH about its hinge's middle.
    What is behind the hinge's middle is left out."""
    x, y = D.HINGE_AT
    right, left = (m ^ block(-50, 0, 150, y, -1, 100)).split_by_plane((1, 0, 0), F.XC)
    return add([half.translate((-a, -y, 0)).rotate((0, 0, turn)).translate((a, y, 0))
                for half, a, turn in ((left, x, D.PINCH), (right, 2 * F.XC - x, -D.PINCH))])


def drawer_whole(cal):
    """Every part is one watertight solid, and the strip a closed ring."""
    ring = D.strip(cal.bay, False)
    need(len(ring.decompose()) == 1 and ring.genus() == 1, strip_pieces=len(ring.decompose()), holes_through=ring.genus())
    return whole(drawer_parts(cal))


def apart(cal):
    """Shut, half open and open, no two parts of either kind of drawer overlap, nor a part and the frame (but for the strip, which
    seals() measures). And the rooms for the card and the silica cassette are empty, the cassette's all the way up."""
    bay, p, worst = cal.bay, drawer_parts(cal), {}
    both = {"head": D.head(bay), "bumpers": add(D.bumpers()), "free strip": D.strip(bay, False), "strip": D.strip(bay, True)}
    kinds = {"deck": {"tray": p["tray"], "deck": p["hole-deck"], "rounds": rounds(cal)},
             "foam": {"tray": p["tray-foam"], "pad": D.pad(cal)["solid"]}}
    seat, room = D.CARD_SEAT[bay], D.SILICA_ROOM[bay]
    rooms = {"card's seat": block(*seat), "cassette's room": block(*room[:5], room.z1 + 50)}
    for kind, own in kinds.items():
        parts = own | both | rooms
        pairs = [(m, n) for i, m in enumerate(parts) for n in list(parts)[i + 1:] if (m, n) != ("free strip", "strip")]
        overlap = {f"{m}, {n}": ov(parts[m], parts[n]) for m, n in pairs}
        for by in (0.0, D.OPEN / 2, D.OPEN):
            overlap |= {f"frame, {n} at {by:g}": ov(F.frame(bay), in_bays(pulled(m, by), bay)) for n, m in (own | both).items() if "strip" not in n}
        worst[kind] = max(overlap.values())
        need(worst[kind] <= 0.01, drawer=kind, overlap_mm3={k: v for k, v in overlap.items() if v > 0.01})
    return {"most_mm3": worst}


def drawer_slides(cal):
    """Both kinds of drawer, full, pulled from shut to OPEN, on the bay's floor and lifted to its roof, then with the fingers
    pinched until they are out of the frame: nothing touches it but the click's ridges, which click() measures. The pinched
    fingers touch nothing in the drawer."""
    bay, frame, ridges = cal.bay, F.frame(cal.bay), F.ridges(cal.bay)
    fingers, bumpers = D.fingers(cal), add(D.bumpers())
    trays, deck, full, turned_in = D.tray(cal, False) + D.tray(cal, True), D.deck(cal), rounds(cal), pinched(fingers + bumpers)
    body, rest = trays - fingers, add([deck, D.head(bay), full])
    free, slim = in_bays(add([trays, rest, bumpers]), bay), in_bays(add([body, rest, turned_in]), bay)
    ways = [pulled(free, y).translate((0, 0, up)) for up in (0, D.ROOF_CLR - 0.01) for y in np.arange(0, D.OPEN, STEP)]
    opens = max(ov(frame, m) - ov(ridges, m) for m in ways)
    leaves = max(ov(frame, pulled(slim, y)) for y in np.arange(D.OPEN, DEPTH + STEP, STEP))
    hits = {n: ov(turned_in, m) for n, m in (("tray", body), ("deck", deck), ("pad", D.pad(cal)["solid"]), ("rounds", full))}
    return need(max(opens, leaves, *hits.values()) <= RUB, opens_mm3=round(opens, 3), leaves_pinched_mm3=leaves, pinched_hits_mm3=hits)


def hinge(turn, lever):
    """What it takes to turn a stop's finger by so many degrees: (N on it, lever mm from its hinge's middle; the strain, %)."""
    (thick, long, high), angle = D.HINGE, math.radians(turn)
    return E_PLA * high * thick ** 3 / 12 * angle / long / lever, 100 * angle * thick / (2 * long)


@functools.cache
def click(cal):
    """Shut, the fingers' bumps lie free behind the ridges in the stop's grooves. To open, they climb them: how far the fingers
    bend for that, and what the pull is, both together. Nothing else of the drawer touches a ridge."""
    bay, ridges, fingers = cal.bay, F.ridges(cal.bay), D.fingers(cal)
    others = add([D.tray(cal, False) - fingers, D.deck(cal), D.head(bay)] + D.bumpers())
    left, way = fingers.split_by_plane((-1, 0, 0), -F.XC)[0], np.arange(0, 5, 0.05)

    def hits(m, ys):
        return max(ov(ridges, in_bays(pulled(m, y), bay)) for y in ys)
    shut, stray = hits(fingers, (-0.3, 0, 0.1)), hits(others, np.arange(0, D.OPEN, STEP))
    bends = last_free(1.0, 0.0, lambda d: hits(left.translate((d, 0, 0)), way) > TOUCH)
    lever = D.HINGE_AT[1] - F.BUMP_Y
    aside, strain = hinge(math.degrees(bends / lever), lever)
    pull = 2 * aside * (1 + MU) / (1 - MU)                  # both of them, up flanks of 45 degrees
    return need(max(shut, stray) < TOUCH and 2 <= pull <= 6, shut_mm3=shut, others_mm3=stray, bends_mm=bends, pull_n=round(pull, 1),
                strain_pct=round(strain, 2))


def hardest_pull(cal):
    """N: what opens a shut drawer with the firmest strip. The strip drags where it lies on the bay's wall, all round the mouth,
    and over the same first millimetres the bumps climb the click's ridges. The suction of a tight bay is left out: suction()."""
    w, h, _ = M.BAYS[cal.bay]
    return STRIP_MPA * STRIP_MU * D.STRIP[0] * 2 * (w + h) + click(cal)["pull_n"]


def suction(cal):
    """N: what the bay's thinned air would add to that if the strip let none in, just before it leaves the bay's wall. A real one
    lets some in, more so if it is pulled slowly: this is the most it can be."""
    (w, h, _), way, room = M.BAYS[cal.bay], D.STRIP_Y + D.STRIP[0] - F.LEAD, block(*D.SILICA_ROOM[cal.bay]).volume()
    empty = w * h * (DEPTH - M.BACK - D.HEAD_T) - room / 2 - rounds(cal).volume()                  # a full cassette: half beads, half air
    air = empty - max(D.tray(cal, False).volume() + D.deck(cal).volume(), D.tray(cal, True).volume() + D.pad(cal)["solid"].volume())
    return ATMOSPHERE * w * h * (1 - air / (air + w * h * way))


def on_hinge(force, out, z):
    """MPa in the hinge of a stop's finger, when it is pressed along itself so far outside the bay's side and so high up."""
    thick, _, tall = D.HINGE
    aside, above = D.HINGE_AT[0] + M.CLR + out, abs(z - tall / 2)
    return force / (thick * tall) + force * aside / (tall * thick ** 2 / 6) + force * above / (thick * tall ** 2 / 6)


def knock(cal, way):
    """The heaviest full drawer of the bay meets its stop at SPEED. Its bumpers give way mm before the bumps are on: in the
    firmer TPU they take all of it, and the fingers' hinges, half of it each, stand that OVER times over. In the softer one the
    bumps get the rest, hard."""
    face = ov(F.frame(cal.bay), pulled(add(D.bumpers()), D.OPEN + 0.5)) / 0.5         # mm2, both
    heaviest = max(grams(c) for c in map(M.caliber, M.CALIBERS) if c.bay == cal.bay)
    energy, out = heaviest * SPEED ** 2 / 2, {}                                       # g (m/s)2 is N mm
    for tpu, mpa in TPU.items():
        stiff = mpa * face / D.BUMPER_L
        gives = min(way, math.sqrt(2 * energy / stiff))
        out[tpu] = {"take_nmm": round(stiff * gives ** 2 / 2, 1), "give_mm": round(gives, 2), "peak_n": round(stiff * gives)}
    mpa = on_hinge(out["95A"]["peak_n"] / 2, D.BUMPER_OUT / 2, sum(F.BUMPER_Z) / 2)
    return need(out["95A"]["give_mm"] < way and mpa * OVER <= ALONG, drawer_g=round(heaviest), energy_nmm=round(energy, 1), **out,
                hinge_mpa=round(mpa, 1), hinge_times_over=round(ALONG / mpa, 1))


def turns(cal, fat):
    """A finger of the stop, from a printer whose outlines are fat mm off, its first two layers SPREAD more: (how many degrees it
    can turn before it touches the tray, the deck or the pad, how many it has to until its bumps and its bumper are clear of the
    bay's side). In slices from above, as the tray and the deck print; the left one, for the right one is the same."""
    (x, y), tray, foam = D.HINGE_AT, D.tray(cal, False), D.tray(cal, True)
    fingers, front = D.fingers(cal), rect(-50, 0, F.XC, D.ROOT - D.HINGE[1])                       # up to its hinge
    body, moves = (tray + foam) - fingers + D.deck(cal) + D.pad(cal)["solid"], fingers + add(D.bumpers())
    can, has = 9.0, 0.0
    for z in [LAYER / 2, 1.5 * LAYER, *np.arange(0.5, moves.bounding_box()[5], 1.0)]:
        off = fat + SPREAD * (z < 2 * LAYER)
        still, turned_ = body.slice(z).offset(off, JoinType.Miter), (moves.slice(z) ^ front).offset(off, JoinType.Miter)

        def turn(a):
            return turned_.translate((-x, -y)).rotate(a).translate((x, y))
        can = min(can, last_free(0.0, 9.0, lambda a: (turn(a) ^ still).area() > TOUCH))
        has = max(has, last_free(9.0, 0.0, lambda a: turn(a).bounds()[0] < fat - M.CLR))
    return can, has


def lets_go(cal):
    """Pinched, the fingers can turn as far as they have to, also from a printer FAT off: otherwise nothing gets an open drawer out."""
    out = {f"{fat:+.2f}": dict(zip(("can_turn", "has_to"), turns(cal, fat))) for fat in (-FAT, 0.0, FAT)}
    return need(all(v["can_turn"] >= v["has_to"] for v in out.values()) and D.PINCH <= out["+0.00"]["can_turn"], degrees=out)


def stops(cal):
    """Pulled out, both kinds of tray stop on the front ends of the stop's grooves: the bumpers first, at OPEN, then the bumps on
    both fingers, with enough of the tray still in the bay. To let it out the fingers are pinched, in front of the frame."""
    frame, trays = F.frame(cal.bay), {"deck": D.tray(cal, False), "foam": D.tray(cal, True)}

    def meets(m):
        return last_free(D.OPEN - 3, D.OPEN + 3, lambda y: ov(frame, pulled(m, y)) > TOUCH)
    soft, stop = meets(add(D.bumpers())), {}
    for kind, tray in trays.items():
        hard = meets(tray)
        met = [p.volume() for p in (frame ^ pulled(tray, D.OPEN + 2)).decompose()]
        faces = [round(v / (D.OPEN + 2 - hard), 1) for v in met if v > TOUCH]
        still_in = (tray - D.fingers(cal)).bounding_box()[4] - hard
        stop[kind] = need(len(faces) == 2 and min(faces) >= 5 and 1.2 <= hard - soft <= 1.6 and still_in >= 35 and abs(soft - D.OPEN) < 0.02,
                          bumpers_at_mm=soft, bumps_at_mm=hard, faces_mm2=faces, still_in_mm=round(still_in, 1))
    force, strain = hinge(D.PINCH, D.HINGE_AT[1] - D.FINGER_Y - 5)              # a fingertip, 5 mm from the free end
    in_front = D.OPEN - D.FINGER_Y
    return stop | {"knock": knock(cal, hard - soft)} | need(strain <= PINCH and in_front >= 8, fingers_in_front_mm=round(in_front, 1),
                                                            pinch_n=round(force, 1), pinch_strain_pct=round(strain, 2))


def seals(cal):
    """Shut, the strip lies squeezed between the floor of the head's channel and the bay's wall, SPONGE deep: measured every 0.5 mm
    round the mouth, at both edges of the strip and in its middle, in every bay. So head and strip shut the bay: its air
    reaches the outside nowhere, and M.SKIN at least is between them."""
    bay, size_, frame, head = cal.bay, M.BAYS[cal.bay], F.frame(cal.bay), D.head(cal.bay)
    free, tight, squeezed, gaps = D.strip(bay, False), D.strip(bay, True), [], 0.0
    y0, y1 = free.bounding_box()[1] + 0.05, free.bounding_box()[4] - 0.05
    for (_, _, z), y in ((p, y) for p in M.places(bay) for y in (y0, (y0 + y1) / 2, y1)):
        core = poly(max(across(head, y).to_polygons(), key=lambda p: np.ptp(p[:, 0])))
        room = rect(-M.CLR - 2, -1.8, size_.w - M.CLR + 2, size_.h + 1.8) - across(frame.translate((0, 0, -z)), y) - core
        gaps = max(gaps, (room - across(tight, y)).area())
        a, c, b, d = core.bounds()
        u, v = (a + b) / 2, (c + d) / 2
        probes = [rect(k, zs[0], k + 0.01, zs[1]) for k in np.arange(a + 0.01, b, 0.5) for zs in ((c - 3, v), (v, d + 3))]
        probes += [rect(xs[0], k, xs[1], k + 0.01) for k in np.arange(c + 0.01, d, 0.5) for xs in ((a - 3, u), (u, b + 3))]
        squeezed += [D.STRIP[1] - (room ^ probe).area() / 0.01 for probe in probes]
    out = need(SPONGE[0] <= min(squeezed) and max(squeezed) <= SPONGE[1] and gaps < 0.01, places=len(squeezed),
                squeezed_mm=[round(min(squeezed), 2), round(max(squeezed), 2)], gaps_mm2=round(gaps, 3))
    outer, *inside = sorted((block(X0 - 2, -20, X1 + 2, DEPTH + 2, Z0 - 2, Z1 + 4) - frame - in_bays(head + tight, bay)).decompose(),
                               key=lambda m: -m.volume())
    need(len(inside) == size_.drawers, closed_rooms_cm3=[round(m.volume() / 1000, 1) for m in inside])
    thinnest = min(outer.min_gap(m, 6.0) for m in inside)
    return out | need(thinnest >= M.SKIN - 1e-4, thinnest_mm=round(thinnest, 2)) | {"suction_if_none_leaked_n": round(suction(cal))}


def arm(n=200):
    """The hooks' arms, in n slices from the barb to the root: how far from the barb, and how high. Their undersides slope 45 degrees."""
    s = (np.arange(n) + 0.5) * D.HOOK_L / n
    return s, D.HOOK_H + s


def bent(hook, by):
    """One of the tray's hooks with its barb pushed in by so much, as its arm bends that is held at its root."""
    (s, high), way = arm(), 1 if hook.bounding_box()[0] < F.XC else -1
    lean = np.r_[0, np.cumsum((s / high)[::-1])]                 # from the root out: how steeply it stands, and how far aside
    aside = np.r_[0, np.cumsum((lean[1:] + lean[:-1]) / 2)]
    at, lean, aside = np.linspace(0, D.HOOK_L, len(lean)), by * lean[-1] / aside[-1] * len(s) / D.HOOK_L, by * aside / aside[-1]

    def move(points):
        u = np.clip(D.HOOK_ROOT - points[:, 1], 0, None)
        off = np.interp(u, at, aside) + lean * np.clip(u - D.HOOK_L, 0, None)
        return points + np.c_[way * off, 0 * u, 0 * u]
    return hook.refine_to_length(1.0).warp_batch(move)


def hook_spring(bay, by):
    """What it takes to push a hook's barb aside by so much: (N on it, the strain at its arm's root in %)."""
    (s, high), t = arm(), D.HOOK_T[bay]
    force = by * E_PLA / ((s ** 2 / (high * t ** 3 / 12)).sum() * D.HOOK_L / len(s))
    return float(force), float(100 * force * D.HOOK_L / ((D.HOOK_H + D.HOOK_L) * t ** 2 / 6) / E_PLA)


def hook_pull(cal, hardest):
    """A pull on the hood turns the head about its lower edge, so the highest row of hooks carries it all, and more than the pull
    where the hood is higher: (how high that row is, in its middle, N on it, where its hooks are)."""
    high = max(z for _, z in D.HOOKS[cal.bay]) + D.HOOK_H / 2
    row = [x for x, z in D.HOOKS[cal.bay] if z + D.HOOK_H / 2 == high]
    return high, hardest * max(1.0, (D.LIP[cal.bay] + 2 - D.GAP) / (high - D.GAP)), row


def hook_aside(bay):
    """From an arm's middle to the middle of where its barb is held."""
    return D.HOOK_T[bay] / 2 + D.HOOK_CLR + (D.BARB - D.HOOK_CLR) / 2


def toward_release(bay, pull, lean):
    """How far such a pull on a hook moves its barb toward letting go, mm (v11's sum, without friction): it pulls beside the arm's
    middle, which bends the arm in, and the barb's back leans (mm a mm), which pushes it out. Below 0 it only goes in deeper."""
    k = math.sqrt(pull / (E_PLA * D.HOOK_H * D.HOOK_T[bay] ** 3 / 12))
    return hook_aside(bay) * (1 - 1 / math.cosh(k * D.HOOK_L)) - lean * (D.HOOK_L - math.tanh(k * D.HOOK_L) / k)


def head_goes_on(cal):
    """Pushed onto the tray from the front, the head bends the four hooks aside, with room in their slots to bend as far as their
    barbs are high, and they catch behind the edges of its pockets, each. Those faces lean, enough for the drawer's hardest pull
    to draw the barbs in, and three times that too."""
    head, hooks, tray = D.head(cal.bay), D.hooks(cal.bay), D.tray(cal, False)
    body, ways = tray - add(hooks), [1 if h.bounding_box()[0] < F.XC else -1 for h in hooks]
    most = max(last_free(D.BARB + 0.3, 0.0, lambda d: ov(pulled(head, y), add([bent(h, d) for h in hooks])) > TOUCH) for y in np.arange(0, 9, 0.5))
    in_slots = block(-50, 0, 150, D.HOOK_ROOT, -1, 100)
    rubs = max(ov(add([bent(h, D.BARB) for h in hooks]) ^ in_slots, body), sweep(body, pulled(head, 12), (0, 1, 0), 12, 0.5), ov(head, add(hooks)))
    force, strain = hook_spring(cal.bay, most)[0] * (1 + MU) / (1 - MU), hook_spring(cal.bay, D.BARB)[1]          # up slopes of 45 degrees
    rows = [sum(z == row for _, z in D.HOOKS[cal.bay]) for row in sorted({z for _, z in D.HOOKS[cal.bay]})]
    play = last_free(0.0, 1.0, lambda y: ov(pulled(head, y), add(hooks)) > TOUCH), last_free(0.0, 1.0, lambda y: ov(pulled(head, -y), tray) > TOUCH)
    catch = [round(ov(pulled(head, play[0] + 0.1), h) / 0.1, 1) for h in hooks]
    leans = []
    for h, way in zip(hooks, ways):                         # the barb's back: it looks at the tray, and away from its own tip
        mesh = to_mesh(h)
        n = mesh.face_normals[(mesh.face_normals[:, 1] > 0.8) & (mesh.triangles_center[:, 1] < D.HOOK_ROOT - 5)]
        leans.append(round(float((way * n[:, 0] / n[:, 1]).min()), 3) + 0.0 if len(n) else 0.0)
    _, pull, row = hook_pull(cal, hardest_pull(cal))
    slips = [round(toward_release(cal.bay, times * pull / len(row), min(leans)), 3) for times in (1, OVER)]
    return need(len(hooks) == 4 and most <= D.BARB and rubs <= RUB and strain <= SNAP and min(catch) >= 0.6 and max(slips) <= -SLIP
                and sum(play) <= 0.5 and max(rows) * force <= PUSH, bends_mm=most, strain_at_most_pct=round(strain, 2), rubs_mm3=rubs,
                push_n={"a row": round(max(rows) * force), "all at once": round(4 * force)}, play_mm=play, catch_mm2=catch,
                leans=leans, toward_release_mm=dict(zip(("at the pull", "at three times"), slips)))


CARD_STEPS = 0.1, 0.05       # mm: how the card's way is searched, along y and up; tilted, its far edge moves as far as along y


def card_goes(cal):
    """The card goes into its seat and comes out by the same way, also when it and the head are both FAT: lifted over the bumps
    before it, its lower edge first, clear of the hood and of the head under it. Searched in the section through a bump; between
    its ends there is room for it too. The head prints on its back and the card lying: neither grows along y."""
    bay, head, seat = cal.bay, D.head(cal.bay), D.CARD_SEAT[cal.bay]
    if M.BAYS[bay].drawers > 1:
        head += head.translate((0, 0, -M.DRAWER_STEP))
    cut = head.transform([[0, 1, 0, 0], [0, 0, 1, 0], [1, 0, 0, 0]]).slice(F.XC - D.CARD_BUMP[1] / 4 - D.CARD_BUMP[2])            # (y, z)
    beside = rect(0, seat.z0 + 5, 2 * F.XC, seat.z0 + 5.01) - across(head, seat.y1 - 1)
    ends = max(c.bounds()[2] - c.bounds()[0] for c in beside.decompose()) - (seat.x1 - seat.x0) - 4 * FAT
    (dy, dz), high = CARD_STEPS, seat.z1 - seat.z0 + 2 * FAT
    da, still = math.degrees(dy / high), cut + cut.translate((0, FAT)) + cut.translate((0, -FAT))
    card, tried = rect(seat.y0 - seat.y1, 0, 0, high), {}

    def at(k):
        return card.rotate(-k[2] * da).translate((seat.y1 - 0.01 + k[0] * dy, seat.z0 + FAT + 0.01 + k[1] * dz))

    def free(k):
        if k not in tried:
            tried[k] = (at(k) ^ still).area() < 1e-4
        return tried[k]
    start = (0, 0, 0)
    way, ways = {start: None} if free(start) else {}, [(0.0, start)]
    steps = [(y, z, a) for y in (-1, 0, 1) for z in (-1, 0, 1) for a in (-1, 0, 1)]
    while way and ways and len(way) < 60000:
        _, k = heapq.heappop(ways)
        if (out := at(k).bounds()[2]) < -D.HOOD:
            break
        for step in steps:
            n = tuple(a + b for a, b in zip(k, step))
            if n not in way and abs(n[1] * dz) < high and free(n):
                way[n] = k
                heapq.heappush(ways, (at(n).bounds()[2], n))
    else:
        out = math.inf
    trail = []
    while k:
        trail, k = trail + [k], way.get(k)
    return need(out < -D.HOOD and ends >= FAT, both_fat_mm=FAT, comes_out=out < -D.HOOD, lifted_mm=round(max(k[1] for k in trail) * dz, 2),
                tilted_degrees=round(max(k[2] for k in trail) * da), left_beside_it_mm=round(ends, 2))


def room(cal):
    """Over the longest round, with the drawer on the bay's floor, up to the bay's roof."""
    (x0, y0, _, x1, y1, top), h, over = rounds(cal).bounding_box(), M.BAYS[cal.bay].h, []
    for _, _, z in M.places(cal.bay):
        over.append((F.frame(cal.bay) ^ block(x0, y0, x1, y1, z + h / 2, z + h + 1)).bounding_box()[2] - z - top)
    return need(min(over) >= M.ROOM, over_the_round_mm=[round(v, 2) for v in over])


def holes(cal):
    """The hole deck: as many holes as rounds, with M.WALL_MIN between them, each over an opening in the tray's floor; held under
    the tray's bumps, carried by its posts; and it guides a round 1 mm less deep than the cartridge inserts, as v11's."""
    deck, tray, n = D.deck(cal), D.tray(cal, False), 100 if cal.id == "22-lr" else 50
    x0, y0, z0, x1, y1, z1 = deck.bounding_box()
    plate = rect(x0, y0, x1, y1)

    def through(m, z):
        """What goes through at z, but for slits at the edges."""
        return [c for c in (plate - m.slice(z)).decompose() if cal.opening ** 2 / 2 < c.area() < cal.af * cal.ac]

    def meet(cut, wall):
        grown = [c.offset(wall / 2, JoinType.Miter) for c in cut]
        return sum(c.area() for c in grown) - union(grown).area() > 0.001
    cut, floor = through(deck, (z0 + z1) / 2), through(tray, cal.floor / 2)
    wall, guided = last_free(0.0, 9.0, lambda w: meet(cut, w)), round(z1 - cal.floor, 2)
    on_posts = (deck.translate((0, 0, -0.1)) ^ tray ^ ext(plate.offset(-2, JoinType.Miter), 0, 100)).decompose()
    held, stands = ov(deck.translate((0, 0, 0.8)), tray), ov(rounds(cal).translate((0, 0, -0.1)), tray)
    return need(len(cut) == len(floor) == len(cal.holes) == n and wall >= M.WALL_MIN - 0.01 and len(on_posts) >= 10 and min(held, stands) >= HELD
                and abs(guided - (cal.depth - 1)) < 0.01, holes=len(cut), openings=len(floor), least_wall_mm=wall, posts=len(on_posts),
                guided_mm=guided, raised_0_8_mm3=held, rounds_lowered_0_1_mm3=stands)


def droops(cal):
    """Open and full, the drawer tips forward until the back of its tray meets the roof (rigid, about the edge of the bay's
    floor): how far its front drops, and how far it bends down besides. Nothing else touches anything then, not even the
    drawer below, shut."""
    bay, tray, head, fingers = cal.bay, D.tray(cal, False), D.head(cal.bay), D.fingers(cal)
    frame, pivot, others = F.frame(bay), F.LEAD, add([fingers, D.deck(cal), head, rounds(cal)] + D.bumpers())
    below = head.translate((0, 0, -M.DRAWER_STEP)) if M.BAYS[bay].drawers > 1 else Manifold()

    def tipped(m, degrees):                                      # and pushed back a little, off the stop
        return pulled(m, D.OPEN - PLAY).translate((0, -pivot, 0)).rotate((degrees, 0, 0)).translate((0, pivot, 0))
    degrees = last_free(0.0, 3.0, lambda a: ov(frame, tipped(tray - fingers, a)) > RUB)
    met = (frame ^ tipped(tray, degrees + 0.05)).bounding_box()
    others_mm3 = ov(frame + below, tipped(others, degrees))
    front = D.OPEN + pivot - head.bounding_box()[1]
    return need(met[1] > tray.bounding_box()[4] - D.OPEN - 10 and met[2] > M.BAYS[bay].h - 1 and others_mm3 <= RUB and degrees < 1,
                degrees=degrees, front_drops_mm=round(front * math.sin(math.radians(degrees)), 1), others_mm3=others_mm3)


def section(cs, wall, face, infill):
    """A printed section's area and bending stiffness about its first axis, as their solid equivalent (mm2, mm4), and how far its
    outermost edge is: walls and faces solid, the infill inside with its density squared (gyroid, assumed)."""
    core = cs.scale((1, wall / face)).offset(-wall, JoinType.Miter).scale((1, face / wall))
    a = s = i = 0.0
    for part, f in ((cs, 1.0), (core, infill ** 2 - 1)):
        for p in part.to_polygons():
            (x, y), (u, v) = np.asarray(p).T, np.roll(np.asarray(p), -1, axis=0).T
            k = x * v - u * y
            a, s, i = a + f * k.sum() / 2, s + f * ((y + v) * k).sum() / 6, i + f * ((y * y + y * v + v * v) * k).sum() / 12
    b, middle = cs.bounds(), s / a
    return a, i - a * middle ** 2, max(b[3] - middle, middle - b[1]), middle


WALLS, FACES = 0.9, 0.6      # mm: section()'s two walls and three layers of a light part, and ...
HEAD_WALLS = 1.35            # ... a head's three walls


def strong(cal):
    """The hood's lip, the hooks with the tray's front they root in, and the stop's fingers take hardest_pull() each, OVER times
    over, and the open tray its full load. The deck carries a hand. Estimates, on the weakest printed sections: MPa, and how
    many times over the plastic stands it."""
    bay, head, tray, silica = cal.bay, D.head(cal.bay), D.tray(cal, False), D.SILICA_ROOM[cal.bay]
    hardest = hardest_pull(cal)
    out = {"pull_n": round(hardest, 1)}

    def stands(name, mpa, limit, over=OVER):
        mpa = float(mpa)
        out[name] = {"mpa": round(mpa, 1), "times_over": round(limit / mpa, 1)}
        need(mpa * over <= limit, part=name, **out[name])
    # the hood: pulled at its lip's edge it bends over the card, layer from layer
    lip, hood = D.LIP[bay], []
    for y in np.arange(1 - D.HOOD, D.HOOK_Y, 0.25):
        area, i, e, middle = section(across(head, y) ^ rect(-50, lip, 150, 100), HEAD_WALLS, HEAD_WALLS, 0.15)
        hood.append(hardest / area + hardest * abs(middle - lip) * e / i)
    stands("hood", max(hood), ACROSS)
    # the hooks, where their arms are lowest: at the barb
    (high, pull, row), thick = hook_pull(cal, hardest), D.HOOK_T[bay]
    each, catch = pull / len(row), D.BARB - D.HOOK_CLR
    stands("hook", each / (thick * D.HOOK_H) + each * hook_aside(bay) / (D.HOOK_H * thick ** 2 / 6), ALONG)
    stands("barb, sheared", each / (D.HOOK_H * (D.BARB_FLAT + D.BARB)), PLA_SHEAR)
    stands("barb, pressed", each / (D.HOOK_H * catch), PLA_BEARING)
    # the tray's front, with its sides as far as the cassette reaches: standing up from the floor, layer from layer; and as a
    # beam from side to side
    front, beam, (a, b) = tray ^ block(-1, 0, 90, silica.y1, 0, 100), [], (1.8, 2 * F.XC - 1.8)
    up = [(section(front.slice(z), WALLS, WALLS, 0.10), z) for z in np.arange(cal.floor + 0.1, high - D.HOOK_H / 2, 1.0)]
    stands("front, across its layers", max(pull * (high - z) * e / i for (_, i, e, _), z in up), ACROSS)
    plate = (front ^ block(-1, 0, 90, silica.y0, cal.floor, 100)).transform([[0, 0, 1, 0], [0, 1, 0, 0], [-1, 0, 0, 0]])      # (z, y, -x)
    for x in np.arange(6, F.XC, 1.0):
        _, i, e, _ = section(plate.slice(-x), FACES, WALLS, 0.10)
        beam.append((sum(each * (b - h) / (b - a) for h in row) * (x - a) - sum(each * (x - h) for h in row if h < x)) * e / i)
    stands("front, along its layers", max(beam), ALONG)
    # the stop, half on each finger: its bump sheared off and pressed, its hinge pressed and bent
    each, bump = hardest / 2, F.BUMP_Z[1] - F.BUMP_Z[0]
    foot = max(c.area() for c in D.fingers(cal).transform([[0, 0, 1, 0], [0, 1, 0, 0], [-1, 0, 0, 0]]).slice(0.05).decompose())
    stands("stop's bump, sheared", each / foot, PLA_SHEAR)
    stands("stop's bump, pressed", each / (bump * F.BUMP_OUT), PLA_BEARING)
    stands("stop's hinge", on_hinge(each, F.BUMP_OUT / 2, sum(F.BUMP_Z) / 2), ALONG)
    # open: the weight in front of the frame, on the weakest section anywhere
    body, long = tray - D.fingers(cal), tray.bounding_box()[4]
    moment = grams(cal) * 9.81e-3 * D.OPEN / long * D.OPEN / 2
    sections = [section(across(body, y), WALLS, FACES, 0.10) for y in np.arange(silica.y1 + 2, D.HINGE_AT[1] + 5, 1.0)]
    _, i, e, _ = min(sections, key=lambda q: q[1] / q[2])
    stands("open tray", moment * e / i, ALONG)
    sag = moment * D.OPEN ** 2 / (4 * E_PLA * i)
    # the deck: its webs under a fingertip, 12 mm across, between two posts
    webs, span = max(2, round(12 / cal.px) + 1) * (cal.px - cal.af), 1.3 * D.POST_SPACING
    stands("deck", DECK_PUSH * span / 8 / (webs * cal.deck_t ** 2 / 6), DECK_MPA, 1.0)
    return out | need(sag <= SAG, open_tray_sags_mm=round(sag, 2))


def walls(cal):
    """No wall of a drawer's part is thinner than M.SKIN, and no gap in one narrower than GAP_OPEN: in slices about every millimetre,
    as it prints. A slope that runs out is thin in one slice, but not in the next at the same place: that is no wall. The first
    layers spread, so what stands on the bed may begin narrower."""
    out = {}
    for name, m in drawer_parts(cal).items():
        m = F.printed(name, m)
        top = m.bounding_box()[5]
        zs = np.linspace(0.5, top - 0.5, max(2, round(top)))                 # not in the bevels on top
        cuts = [m.slice(z) for z in zs]

        def lost(there, back, how):
            """What of a slice, or of the gaps in it, is gone once its edges were moved there and back."""
            found = [how(cs.offset(there, JoinType.Miter).offset(back, JoinType.Miter), cs) for cs in cuts]
            return [(round(float(z), 1), *(round(v, 1) for v in c.bounds())) for z, p, q in zip(zs, found, found[1:]) for c in (p ^ q).decompose() if c.area() > 0.1]
        r, q = M.SKIN / 2 - 0.005, GAP_OPEN / 2 - 0.005
        thin, tight = lost(-r, r + 0.02, lambda moved, cs: cs - moved), lost(q, -q - 0.02, lambda moved, cs: moved - cs)
        out[name] = need(not thin and not tight, part=name, thin_at_z_x_y=thin[:3], thin=len(thin), tight_at_z_x_y=tight[:3], tight=len(tight)) and len(cuts)
    return {"walls_from_mm": M.SKIN, "gaps_from_mm": GAP_OPEN, "slices": out}


def drawer_prints(cal):
    """Each part as it prints, with its brim: the head on its back, the bumper on its side, the others flat."""
    return printable(drawer_parts(cal), DRAWER_BRIM)


def drawer_checks(cal, tell=None) -> dict:
    """A caliber's drawer, with its hole deck and with foam: raises AssertionError with the check's name and its numbers."""
    checks = {"whole": drawer_whole, "apart": apart, "slides": drawer_slides, "click": click, "stops": stops, "lets_go": lets_go, "seals": seals,
              "skin": lambda c: skin((c.bay,)), "head_goes_on": head_goes_on, "card_goes": card_goes, "room": room, "holes": holes,
              "droops": droops, "strong": strong, "walls": walls, "prints": drawer_prints}
    return run({name: functools.partial(check, cal) for name, check in checks.items()}, tell)


def _drawer(cid):
    """For one core: (the caliber, its numbers, what failed)."""
    try:
        return cid, drawer_checks(M.caliber(cid)), None
    except AssertionError as e:
        return cid, {}, str(e)


def drawers(tell=None, cids=M.CALIBERS) -> dict:
    """Every caliber's drawer, one on each core."""
    if len(cids) == 1:
        return {cids[0]: drawer_checks(M.caliber(cids[0]), tell and (lambda name, numbers: tell(f"{cids[0]} {name}", numbers)))}
    all_ = pmap(_drawer, cids)
    for cid, numbers, _ in all_:
        for name in numbers if tell else ():
            tell(f"{cid} {name}", numbers[name])
    need(not any(failed for _, _, failed in all_), **{cid: failed for cid, _, failed in all_ if failed})
    return {cid: numbers for cid, numbers, _ in all_}


GROUPS = {"frame": frame_checks, "drawer": drawers}


if __name__ == "__main__":
    asked = {g: [] for g in GROUPS} if len(sys.argv) == 1 else {}
    for word in sys.argv[1:]:
        if word in GROUPS:
            asked[word] = []
        elif word in M.CALIBERS and list(asked)[-1:] == ["drawer"]:
            asked["drawer"].append(word)
        else:
            sys.exit(f"no group {word}: there is {', '.join(GROUPS)}; and after drawer any of {', '.join(M.CALIBERS)}")
    for group, cids in asked.items():
        try:
            GROUPS[group](lambda name, numbers: print(f"{group} {name}: {json.dumps(numbers)}", flush=True), *[cids] if cids else [])
        except AssertionError as e:
            sys.exit(f"{group}: failed: {e}")
