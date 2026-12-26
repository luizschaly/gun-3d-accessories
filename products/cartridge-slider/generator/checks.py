"""Every check of the cartridge slider's parts, on the parts themselves: what is measured here is what gets printed.

    python3 products/cartridge-slider/generator/checks.py [frame]

prints each check's numbers as it finishes. The first one that fails ends it, with its name and its numbers, and exit code 1.
"""
import functools
import json
import math
import sys

import numpy as np
from manifold3d import CrossSection

import frame as F
import module as M
from module import DEPTH, FRAME_AT, OUT, ov, sweep
from geometry import JoinType, block, rect, size, to_mesh      # after module, which says where it is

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
PULL, OVER = 31.0, 3.0       # N: the hardest pull on a drawer, v11's (the firmest strip, a tall one); times this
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


def whole():
    """Every part is one watertight solid. Gives its volume, cm3."""
    out = {}
    for name, m in frame_parts().items():
        need(len(m.decompose()) == 1 and to_mesh(m).is_watertight and m.volume() > 0, part=name, pieces=len(m.decompose()), mm3=m.volume())
        out[name] = round(m.volume() / 1000, 1)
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


def skin():
    """No wall under M.SKIN between a bay and the outside or another bay: in slices across the frame every 1 mm, in the shelf
    and the roof from slice to slice every 0.25 mm, and at last straight through the solid, in any direction."""
    out, least = {}, M.SKIN - 1e-4

    def thin(p, q, reach):
        return (p.offset(reach, JoinType.Round) ^ q).area() > 1e-6
    for bay, b in M.BAYS.items():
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
        # that is 0.3 mm3. With no more clearance than now it can't stop it sooner, or it won't go in from a fat printer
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


GROUPS = {"frame": frame_checks}


if __name__ == "__main__":
    groups = sys.argv[1:] or list(GROUPS)
    if unknown := [g for g in groups if g not in GROUPS]:
        sys.exit(f"no group {', '.join(unknown)}: there is {', '.join(GROUPS)}")
    for group in groups:
        try:
            GROUPS[group](lambda name, numbers: print(f"{group} {name}: {json.dumps(numbers)}", flush=True))
        except AssertionError as e:
            sys.exit(f"{group}: failed: {e}")
