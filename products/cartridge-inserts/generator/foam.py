"""Shared helpers for the foam variants: the foam regions over the trays' hole blocks, the light deck under a pad, SVG
cut sheets and fit strips. Used by build_foam.py here (the foam deck) and by the cartridge slider's generator (the foam
drawer)."""
import sys
from pathlib import Path

import numpy as np

CI = Path(__file__).resolve().parent.parent                    # products/cartridge-inserts
sys.path.insert(0, str(CI / "generator"))

from manifold3d import JoinType, Manifold, OpType   # noqa: E402

import build as B                                                  # noqa: E402
import layout as LAY                                               # noqa: E402
from geometry import L, W, circle, ext, rect, text2d, union              # noqa: E402

SHEET_PAD = 6.35          # 1/4 inch: a common closed-cell foam sheet thickness
RIM_WALL = 1.2           # printed wall kept round a foam region
PAD_CLR = 0.25           # foam pad smaller than its recess, per side
RECESS = SHEET_PAD + 0.1  # recess over the hole blocks: the pad's top sits 0.1 mm under the deck

PAST, BEFORE = 0.6, 0.8  # a region begins so far past the end band and stops so far before the centre pocket
CORE_OUT, CORE_UNDER = 1.0, 1.6      # the core pockets stop lower under a recess and so far round it, so far under it

C_FOAM = "#3B4550"


def circles(points, dia, seg=64):
    return union([circle(dia / 2, x, y, seg) for x, y in points])


def inside_pts(region, pts):
    return [(x, y) for x, y in pts if (circle(0.05, x, y, 8) - region).area() < 1e-9]


# ---------------------------------------------------------------- the foam regions
def foam_regions(d):
    """The two hole blocks as foam regions: the deck outline less RIM_WALL (with straight long sides), from the end cassette band to the centre
    pocket (front block) and mirrored (back block). Every hole of a block lies inside its region."""
    bd = B.bands(d)
    y0 = bd["end"][3] + PAST
    y1 = bd["centre"][2] - B.POCKET_CLR - BEFORE
    side = LAY.FLUTE["deep"] + RIM_WALL                                     # straight long sides, RIM_WALL behind v8's 0.8 mm flutes
    inner = d.deck_outline().offset(-RIM_WALL, JoinType.Round) ^ rect(side, -1, W - side, L + 1)
    return [inner ^ rect(-1, a, W + 1, b) for a, b in ((y0, y1), (L - y1, L - y0))]


def stand_in_rounds(cal, holes, z):
    """Stylised rounds (rim diameter and overall length only), for the assembled views."""
    r, L0 = cal["rim"] / 2, cal["oal"]
    cl = 0.64 * L0
    one = Manifold.cylinder(cl, r * 0.97, r * 0.97, 32)
    one += Manifold.cylinder(0.3 * (L0 - cl), r * 0.9, r * 0.9, 32).translate((0, 0, cl))
    one += Manifold.cylinder(0.7 * (L0 - cl), r * 0.9, r * 0.35, 32).translate((0, 0, cl + 0.3 * (L0 - cl)))
    return Manifold.batch_boolean([one.translate((x, y, z)) for x, y in holes], OpType.Add)


def min_web(cs, lo=0.1, hi=6.0):
    """Thinnest place in a region, roughly: the widest opening (erode then dilate) that keeps 99.5 % of its area."""
    a0 = cs.area()
    for _ in range(14):
        mid = (lo + hi) / 2
        back = cs.offset(-mid / 2, JoinType.Round).offset(mid / 2, JoinType.Round)
        if back.area() > a0 * 0.995:
            lo = mid
        else:
            hi = mid
    return round(lo, 1)


# ---------------------------------------------------------------- SVG cut files
SVG_EDGE = 2             # mm: free round what is on a sheet


def svg(path, layers, note):
    """layers: [(CrossSection, 'cut' | 'engrave')], millimetres. The model's y up becomes the file's y down."""
    b = union([cs for cs, _ in layers]).bounds()
    w, h = b[2] - b[0] + 2 * SVG_EDGE, b[3] - b[1] + 2 * SVG_EDGE
    ox, oy = b[0] - SVG_EDGE, b[1] - SVG_EDGE

    def d_of(cs):
        return " ".join("M" + " L".join(f"{x - ox:.3f},{h - (y - oy):.3f}" for x, y in poly) + "Z" for poly in cs.to_polygons())
    style = {"cut": 'fill="none" stroke="#ff0000" stroke-width="0.1"', "engrave": 'fill="#000000" fill-rule="evenodd"'}
    body = [f'<path d="{d_of(cs)}" {style[kind]}/>' for cs, kind in layers]
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(f'<?xml version="1.0" encoding="UTF-8"?>\n<!-- {note} Red hairlines: cut through. Black: engrave or '
                    f'mark. Units: mm, 1:1. -->\n<svg xmlns="http://www.w3.org/2000/svg" width="{w:.2f}mm" height="{h:.2f}mm" '
                    f'viewBox="0 0 {w:.2f} {h:.2f}">\n' + "\n".join(body) + "\n</svg>\n")


# ---------------------------------------------------------------- fit strips
def strip_layout(cal, n=5):
    px = cal["rim"] + 5.0
    w, h = n * px + 6, cal["rim"] + 13
    xs = [3 + px / 2 + i * px for i in range(n)]
    return w, h, xs, 4.0 + cal["rim"] / 2 + 1.0


def labels(xs, y, dias, cap=2.4):
    return union([text2d(f"{dd:.2f}", cap).translate((x, y)) for x, dd in zip(xs, dias)])


def with_recess(builder):
    """builder's tray with a recess RECESS deep over the foam regions, the core pockets stopping CORE_UNDER under it."""
    def body(d):
        rec = union(foam_regions(d))
        d.zone = d.zone + rec.offset(CORE_OUT, JoinType.Round)
        d.zone_top = min(d.zone_top, d.H - RECESS - CORE_UNDER)
        d.extra = d.extra + [ext(rec, d.H - RECESS, d.H + 1)]
        return builder(d)
    return body


# ---------------------------------------------------------------- light deck: nothing under the foam but the floor
POST_CLR = 0.5           # a post's side to the nearest round's rim (assumption)
POST_R = (1.2, 2.0)      # post radius: at least, at most
POST_SIDES = 32          # a post's sides
POST_IN = 0.3            # a post's side to the edge of the pad's region
POST_NEAR = 1.25         # rounds up to this x the closest two apart are neighbours


def pad_posts(cav, holes, rim, spacing, near_f=POST_NEAR):
    """Where the posts that carry the pad go: centres of triangles of three neighbouring holes (the widest gaps between
    rounds; neighbours: up to near_f x the closest pair apart), at least `spacing` apart, the outermost first so the
    pad's edges are carried. Returns [(x, y, r)]."""
    P = np.array(holes, float)
    D = np.hypot(*(P[:, None, :] - P[None, :, :]).transpose(2, 0, 1))
    dmin = D[D > 0].min()
    near = D <= dmin * near_f
    after = lambda i, ok: i + 1 + np.nonzero(ok[i + 1:])[0]
    cand = {}
    for i in range(len(P)):
        for j in after(i, near[i]):
            for k in after(j, near[i] & near[j]):
                c = P[[i, j, k]].mean(axis=0)
                cand[(round(c[0], 2), round(c[1], 2))] = c
    inner = cav.offset(-POST_IN, JoinType.Round)
    mid = np.array(holes).mean(axis=0)
    out = []
    for c in sorted(cand.values(), key=lambda c: -np.hypot(*(c - mid))):
        r = min(POST_R[1], np.hypot(*(P - c).T).min() - rim / 2 - POST_CLR)
        if r < POST_R[0] or (circle(r, c[0], c[1], POST_SIDES) - inner).area() > 1e-6:
            continue
        if all(np.hypot(c[0] - x, c[1] - y) >= spacing for x, y, _ in out):
            out.append((float(c[0]), float(c[1]), float(r)))
    return out


def lighten(part, cav, holes, rim, opening, z0, floor_z, zpad, spacing, solid=None, near_f=POST_NEAR):
    """Take away everything under the foam pad (region cav, from the bottom z0 to the pad's underside zpad) and put back
    only the floor (z0 to floor_z) with its round openings under the rounds, and a few posts that carry the pad.
    The rounds stand on the floor; the foam alone holds them upright. solid: a region made solid from z0 to zpad (the
    band round cav where hollow cores would otherwise be left roofed over nothing). Returns the part and the posts."""
    posts = pad_posts(cav, holes, rim, spacing, near_f)
    out = part - ext(cav, z0 - 1, zpad)
    floor = ext(cav - circles(holes, opening), z0, floor_z)
    cols = [Manifold.cylinder(zpad - floor_z + 0.01, r, r, POST_SIDES).translate((x, y, floor_z - 0.01)) for x, y, r in posts]
    fill = [ext(solid, z0, zpad)] if solid is not None else []
    return Manifold.batch_boolean([out, floor] + cols + fill, OpType.Add), posts
