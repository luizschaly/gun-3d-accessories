"""The tray outline and the hole layout.

Every tray has the same body: 85 x 250 mm, 7 mm chamfered corners, fluted sides, a faceted finger notch in the middle
of each long side. The holes are hexagonal, in staggered rows across the width, in two blocks with the caliber band
between the notches. `solve` searches the row counts and pitches that give exactly the capacity and keeps the one
with the thickest walls (at least WALL, grown up to the caliber's wall cap). The .357 Magnum and the .38 Special, whose
rims are the same, hold 75, which two equal blocks can't, so they have a layout of their own (40 + 35).
"""
import math
from dataclasses import dataclass

from manifold3d import JoinType

from geometry import (W, L, ENDS, FONT, Corner, Design, chamfer_rect, poly, union, mirror_x, text2d, hole_disks, hole_poly,
                      hole_R, corner_hexes, poly_gap)

WALL = 1.6               # minimum wall between holes and to every edge
EASE = 0.05              # and so much more to the sides and the notches, for what rounding takes
SPREAD = 1.6             # rows may spread up to this x the tight row spacing to fill the block
END_B = 12.0             # end band kept free of holes
PLATE_H_MIN, PLATE_C_W = 10.0, 56.0
CORNER = 7.0             # the outline's corners, cut off at 45 degrees
FLUTE = dict(wide=1.6, deep=0.8, pitch=3.2, end=24.0, middle=22.0)      # end, middle: none so near a tray's ends and its middle
NOTCH = dict(deep=10.0, foot=7.0, mouth=15.0)                # half as wide: at its bottom, and at the tray's side
TALL = 60.0              # layers over this are tall: their corner zones are larger
ZONE, TALL_ZONE = dict(x=8.0, y=8.6, af=7.4, chamfer=0.8), dict(x=11.0, y=11.5, af=10.4, chamfer=1.2)
PLATE = dict(corner=2.0, smooth=1.5, name=7.5, less=4.5, margin=4.0)      # the band's own; smooth: no knurl so near; name: cap height, at most and less than the band; margin: free beside the name
TOP_EDGE = dict(low=1.0, high=1.5, over=20.0)                # a tray's upper edge: high on one taller than `over`
TEXTURE = dict(pattern="knurl", pitch=1.5, depth=0.35, cell=0.72, border=3.0, keep=0.8)


def body():
    outline = chamfer_rect(W, L, CORNER)
    flutes = []
    for y0, y1 in ((FLUTE["end"], L / 2 - FLUTE["middle"]), (L / 2 + FLUTE["middle"], L - FLUTE["end"])):
        y = y0
        while y + FLUTE["wide"] <= y1:
            flutes.append(poly([(-1, y), (FLUTE["deep"], y), (FLUTE["deep"], y + FLUTE["wide"]), (-1, y + FLUTE["wide"])]))
            y += FLUTE["pitch"]
    fl = union(flutes)
    outline = outline - fl - mirror_x(fl)
    deep, foot, mouth = (NOTCH[k] for k in ("deep", "foot", "mouth"))
    out = mouth + (mouth - foot) / deep                          # a millimetre outside the tray
    nt = poly([(-1, L / 2 - out), (0, L / 2 - mouth), (deep, L / 2 - foot), (deep, L / 2 + foot), (0, L / 2 + mouth), (-1, L / 2 + out)])
    return outline, union([nt, mirror_x(nt)])


OUTLINE, NOTCHES = body()


def corners_for(cal):
    """Corner keep-out zones: larger for the tall .308."""
    z = TALL_ZONE if cal["layer_pitch"] > TALL else ZONE
    x, y = z["x"], z["y"]
    return [Corner(u, v, af=z["af"], chamfer=z["chamfer"]) for u, v in ((x, y), (W - x, y), (x, L - y), (W - x, L - y))]


@dataclass
class Layout:
    n: int             # holes in a long row
    rows: list         # [(y, count)]
    px: float          # pitch across
    s: float           # row spacing
    gap: float = 0.0   # distance between the two blocks' inner rows
    wall: float = 0.0
    holes: list = None


def _holes(rows, px):
    return [(W / 2 + (i - (c - 1) / 2) * px, y) for y, c in rows for i in range(c)]


def _probe(cal, holes):
    return Design(cal=cal, outline=OUTLINE, notches=NOTCHES, holes=holes, corners=corners_for(cal))


_DECK = None


def fits(cal, holes, keep_end=0.0, plate=None):
    """Holes clear the outline, flutes, notches and corner zones (and the caliber band) by WALL."""
    global _DECK
    d = _probe(cal, holes)
    if _DECK is None:
        _DECK = d.deck_outline().offset(-WALL, JoinType.Round)
    hd = hole_disks(d)
    if (hd - _DECK).area() > 1e-4:
        return False
    if (hole_disks(d, WALL) ^ corner_hexes(d, d.corners[0].chamfer)).area() > 1e-4:
        return False
    if plate is not None and (hole_disks(d, WALL) ^ plate).area() > 1e-4:
        return False
    b = hd.bounds()
    return b[1] >= keep_end - 1e-6 and b[3] <= L - keep_end + 1e-6


def pair_wall(cal, px, s):
    d = _probe(cal, [])
    a = hole_poly(d, 0, 0)
    return min(px - cal["d"], poly_gap(a, hole_poly(d, px / 2, s)), 2 * s - 2 * hole_R(d))


def s_tight(cal, px):
    lo, hi = 0.5 * px, 3 * px
    for _ in range(40):
        m = (lo + hi) / 2
        lo, hi = (m, hi) if pair_wall(cal, px, m) < WALL else (lo, m)
    return hi


def centre_plate(g, Rh):
    """The caliber band between the two blocks (under the centre cassette)."""
    ph = min(14.0, g - 2 * Rh - 2 * WALL)
    return chamfer_rect(PLATE_C_W, ph, PLATE["corner"], W / 2 - PLATE_C_W / 2, L / 2 - ph / 2)


def solve(cal, C, wall_cap):
    best = None
    d, Rh = cal["d"], cal["d"] / math.sqrt(3)
    for n in range(3, 10):
        # widest pitch that keeps the long rows inside the fluted sides and the short rows off the notches
        px_w = (W - 2 * (FLUTE["deep"] + WALL + EASE) - d) / (n - 1)
        px_n = (W / 2 - (NOTCH["deep"] + WALL + EASE) - d / 2) / ((n - 2) / 2) if n > 2 else 99
        for R in range(3, 41):
            for short_first in (True, False):
                px = min(px_w, px_n if px_n - d >= WALL else 99, d + wall_cap)
                if px - d < WALL:
                    continue
                counts = [n - 1 if (j % 2 == 0) == short_first else n for j in range(R)]
                if 2 * sum(counts) != C:
                    continue
                st = s_tight(cal, px)
                g, found = 2 * Rh + 2 * WALL + PLATE_H_MIN, None
                g_max = L - 2 * END_B - 2 * Rh - 2 * (R - 1) * st
                while g <= g_max + 1e-9:
                    half = [(L / 2 - g / 2 - j * st, c) for j, c in enumerate(counts)]
                    if fits(cal, _holes(sorted(half + [(L - y, c) for y, c in half]), px), END_B, centre_plate(g, Rh)):
                        found = g
                        break
                    g += 0.2
                if found is None:
                    continue
                # spread the rows inside the blocks with what is left
                s_fit = (L - 2 * END_B - 2 * Rh - found) / (2 * (R - 1)) if R > 1 else st
                s, g = min(s_fit, st * SPREAD), found
                for _ in range(60):
                    half = [(L / 2 - g / 2 - j * s, c) for j, c in enumerate(counts)]
                    rows = sorted(half + [(L - y, c) for y, c in half])
                    if fits(cal, _holes(rows, px), END_B, centre_plate(g, Rh)) or s <= st:
                        break
                    s = max(st, s - 0.1)
                lay = Layout(n, rows, round(px, 3), round(s, 3), gap=round(g, 2))
                lay.holes = _holes(lay.rows, lay.px)
                lay.wall = round(min(pair_wall(cal, lay.px, lay.s), wall_cap), 2)
                key = (lay.wall, False, -abs(lay.n - 5))
                if best is None or key > best[0]:
                    best = (key, lay)
    if best is None:
        raise ValueError(f"no layout for {cal['id']} x {C}")
    return best[1]


# .357 Magnum and .38 Special: 75 = 8 rows of 5 (front block) + 7 rows of 5 (back block), alternate rows shifted half a pitch
B75 = dict(rows=(8, 7), n=5, px=14.4, end=14.5)


def layout_75(cal):
    Rh, n, px = cal["d"] / math.sqrt(3), B75["n"], B75["px"]

    def holes_for(g):
        y_end, y_in = B75["end"] + Rh, L / 2 - g / 2
        out, rows = [], []
        for side, R in enumerate(B75["rows"]):
            s = (y_in - y_end) / (R - 1)
            for j in range(R):
                y, shift = y_end + j * s, (-1 if j % 2 == 0 else 1) * px / 4
                if side:
                    y, shift = L - y, -shift
                rows.append((round(y, 3), n))
                out += [(W / 2 + (i - (n - 1) / 2) * px + shift, y) for i in range(n)]
        return out, sorted(rows)

    g = 2 * Rh + 2 * WALL + PLATE_H_MIN
    while True:
        holes, rows = holes_for(g)
        pl = centre_plate(g, Rh)
        if fits(cal, holes, B75["end"], pl) and pl.bounds()[3] - pl.bounds()[1] >= 13.99:
            break
        g += 0.2
        if g > 60:
            raise ValueError(f"no layout for {cal['id']} x 75")
    s_f = (L / 2 - g / 2 - B75["end"] - Rh) / (B75["rows"][0] - 1)
    lay = Layout(n, rows, px, round(s_f, 3), gap=round(g, 2), wall=round(min(px - cal["d"], pair_wall(cal, px, s_f)), 2))
    lay.holes = holes
    return lay


def design(cal, capacity, wall_cap=2.4):
    """The tray design before its v8 stacking features: layout, texture, end-face label, caliber band."""
    lay = layout_75(cal) if capacity == 75 else solve(cal, capacity, wall_cap)
    Rh = cal["d"] / math.sqrt(3)
    plate = centre_plate(lay.gap, Rh)
    b = plate.bounds()
    cap = min(PLATE["name"], (b[3] - b[1]) - PLATE["less"])
    H = cal["H"]
    return Design(
        cal=cal, outline=OUTLINE, notches=NOTCHES, holes=lay.holes, corners=corners_for(cal),
        top_edge=("chamfer", TOP_EDGE["high" if H > TOP_EDGE["over"] else "low"]), texture=dict(TEXTURE),
        smooth=[plate.offset(PLATE["smooth"])], end_label=(f"{cal['label']} · {capacity}", round(min(ENDS["high"], ENDS["part"] * H), 1)),
        notes=dict(rows=[c for _, c in lay.rows], px=lay.px, s=lay.s, gap=lay.gap, wall=lay.wall, plate=plate,
                   label=text2d(cal["label"], cap, FONT, max_w=PLATE_C_W - 2 * PLATE["margin"]).translate((W / 2, L / 2))))
