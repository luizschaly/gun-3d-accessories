"""Prototype P10: the v9 slider box with less plastic. Overrides parts of generator/slider.py, which stays as it is; the
outside, the joint, the key, the springs, the front, the cassette and every fit are v9's.

  the sleeve  pockets in the walls' inner faces, between ribs, wherever nothing (joint, lock, groove, label) is near;
              flat lanes stay under the drawer's sides
  the drawer  the foam drawer's light tray (a floor, posts) with low rings that keep the case bases in place, and a thin
              printed deck with the holes that clicks in on the posts, instead of a block with deep holes
  the base    more cut-outs
  printing    two perimeters and 10 % infill for these parts and the foam drawer (v9: three, 15 %)

Usage: python3 products/cartridge-slider/prototype/p10/build.py     (all six calibers' checks and parts, about 25 s)"""
import importlib.util
import json
import math
import sys
from pathlib import Path

import numpy as np
from manifold3d import CrossSection

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent.parent / "generator"))
import slider as C                                                    # noqa: E402
from slider import F, JoinType, Manifold, add, along_x, both_sides, ext, ov, poly, rect, save, union  # noqa: E402

_spec = importlib.util.spec_from_file_location("slider_build", HERE.parent.parent / "generator" / "build.py")
SB = importlib.util.module_from_spec(_spec)                           # the generator's own build.py: the cassette, the weights
_spec.loader.exec_module(SB)

# ---- the prototype's sizes (all assumptions: nothing is printed). 0.9 = two lines of a 0.4 mm nozzle, 1.35 = three
SKIN = dict(roof=1.35, floor=1.6, left=0.9, right=0.9)     # behind a pocket: v9 has 2.0, 2.8, 5.5 and 2.0
RIB = 4.0           # between the pockets
CELL = (13.0, 21.0)     # the pockets: across the wall, along the box (about)
SMALL = 6.5         # a cell that doesn't fit is tried as its quarters, down to this size
LANE = 24.0         # the floor keeps its thickness this far in from the bore's sides: the drawer slides there
DECK, DECK_LOW, DECK_CLR = 2.0, 1.0, 0.25   # the hole deck: thick, its top under the drawer's rim, play per side
CLICK = (0.6, 10.0)     # the bumps in the tray's end walls over the deck: out of the wall, wide
RING = (0.9, 2.5)   # round each case base: wall, over the floor
POST_SPACING = 22.0     # as the foam drawer's
V9 = C.Box
V9_PRINT, PRINT = (1.35, 0.8, 0.15), (0.9, 0.6, 0.10)      # walls, flat faces, infill: for the strength figures


class Box(V9):
    # ---- the sleeve
    def pocket_cells(self):
        """Every pocket, as (face, u0, u1, y0, y1, make): make gives (solid, the wall it needs solid in v9: the skin behind
        it and 1 mm round it)."""
        fl, ls, out = self.floor, self.ls, []
        ztop, xr = fl + self.hin, C.WS - C.WALL
        depth = dict(roof=C.WALL, floor=fl, left=C.WALL + C.EDGE, right=C.WALL)

        def make(face, u0, u1, y0, y1):
            d = depth[face] - SKIN[face]

            def solid(pts, a, b):
                return Manifold.hull_points(np.array([self._at(face, y, q, u, ztop, xr) for u in (a, b) for y, q in pts], float))
            # its front end (up, as the sleeve prints) slopes 45 degrees: no bridge
            return (solid([(y0, -0.01), (y1, -0.01), (y1, d), (min(y0 + d, y1 - 0.5), d)], u0, u1),
                    solid([(y0 - 1, 0.05), (y1 + 1, 0.05), (y1 + 1, d + SKIN[face] - 0.05), (y0 - 1, d + SKIN[face] - 0.05)], u0 - 1, u1 + 1))

        def split(a, b, w):
            n = max(1, round((b - a + RIB) / (w + RIB)))
            s = (b - a + RIB) / n
            return [(a + k * s, a + (k + 1) * s - RIB) for k in range(n)]
        us = dict(roof=split(C.WALL + 4, xr - 4, CELL[0]), floor=split(C.WALL + LANE, xr - LANE, CELL[0]),
                  left=split(fl + 3, ztop - 3, CELL[0]), right=split(fl + 3, ztop - 3, CELL[0]))
        for y in split(3.0, ls - 6.0, CELL[1]):
            out += [(f, *u, *y) for f, q in us.items() for u in q]
        return out, make

    def _at(self, face, y, q, u, ztop, xr):
        return {"roof": (u, y, ztop + q), "floor": (u, y, self.floor - q), "left": (C.WALL - q, y, u), "right": (xr + q, y, u)}[face]

    def pockets(self, S):
        """The pockets that fit; a cell that doesn't is tried again as its halves and quarters."""
        cells, make = self.pocket_cells()
        good, whole = [], 0

        def half(a, b):
            m, h = (a + b) / 2, RIB / 2
            return [(a, m - h), (m + h, b)] if m - h - a >= SMALL else [(a, b)]

        def put(face, u0, u1, y0, y1):
            p, t = make(face, u0, u1, y0, y1)
            if (t - S).volume() < 0.01:
                good.append(p)
                return True
            return False
        for face, u0, u1, y0, y1 in cells:
            if put(face, u0, u1, y0, y1):
                whole += 1
                continue
            for a, b in half(y0, y1):
                if not put(face, u0, u1, a, b):
                    for u in half(u0, u1):
                        if u != (u0, u1):
                            put(face, *u, a, b)
        self.n_pockets = dict(whole=whole, of=len(cells), all=len(good))
        return add(good)

    def sleeve(self):
        S = super().sleeve()
        if not hasattr(self, "_pockets"):                      # placed once, with the springs as printed
            self._pockets = self.pockets(S)
        return S - self._pockets

    # ---- the drawer
    def tray(self, D9):
        """(the tray, the deck, posts) from v9's drawer: as the foam drawer (build.py), with rings and a printed deck."""
        fl, CAL = self.floor, C.CAL
        top = fl + C.HD
        zd = top - DECK_LOW - DECK                                  # the deck's underside
        old, F.RECESS = F.RECESS, C.HD - (zd - fl)
        try:
            D = self.recess(D9, zd, top)
            strip, thin = C.foam_wall(self)
        finally:
            F.RECESS = old
        cav = rect(C.X0 + C.PAD_INSET, 0.8, C.X0 + C.WD - C.PAD_INSET, C.LD - 1.2)
        pts, fz = C.holes(), fl + CAL["floor"]
        light, posts = F.lighten(D, cav, pts, CAL["rim"], CAL["opening"], fl, fz, zd, POST_SPACING, near_f=1.6 if C.NROWS > C.ROWS else 1.25)
        light = light + (strip - both_sides(self.stop_cut())) - thin
        h = [self.hexagon(C.AF).translate(p) for p in pts]
        out = [self.hexagon(C.AF + 2 * RING[0]).translate(p) for p in pts]
        rings = (union(out) - union(h)) ^ cav
        light += ext(rings, fz - 0.01, fz + RING[1])
        c, w = CLICK
        bump = poly([(-0.01, -c), (c, 0), (-0.01, c)])              # (out of the wall, z), 45 degrees above and below
        zb = zd + DECK + 0.1 + c * 0.5
        bumps = []
        for x in (C.X0 + 18, C.X0 + C.WD - 18):
            bumps.append(along_x(bump.translate((0.8, zb)), x - w / 2, x + w / 2))
            bumps.append(along_x(bump.mirror((1, 0)).translate((C.LD - 1.2, zb)), x - w / 2, x + w / 2))
        light += add(bumps) ^ ext(rect(-50, 0, 200, C.LD), fl, top)
        deck_cs = cav.offset(-DECK_CLR, JoinType.Miter) - thin.project()
        cut = add([C.G.hole_cutter(C.G.Design(cal=CAL, outline=None, notches=None, holes=pts)).translate((x, y, zd + DECK - C.HD)) for x, y in pts])
        deck = ext(deck_cs, zd, zd + DECK) - cut
        return light, deck, posts

    @staticmethod
    def recess(D, zd, top):
        rec = rect(C.X0 + C.PAD_INSET, 0.8, C.X0 + C.WD - C.PAD_INSET, C.LD - 1.2)
        D = D - ext(rec, zd, top + 1)
        y = C.LD - 1.2                                              # under a tie panel: from there on 45 degrees (slider.foam_pad)
        return D - along_x(poly([(y - 0.9, top + 0.9), (y + 0.01, top + 0.9), (y + 0.01, top + 1), (y - 0.9, top + 1.91)]), C.X0 + C.PAD_INSET, C.X0 + C.WD - C.PAD_INSET)

    @staticmethod
    def hexagon(af):
        r = af / 3 ** 0.5
        return poly([(r * math.sin(math.radians(60 * k)), r * math.cos(math.radians(60 * k))) for k in range(6)])

    # ---- the base
    def base(self):
        x0, x1 = -C.EDGE + 0.5, C.WS - 0.5
        r = [rect(a, y0, c, y1).offset(-2, JoinType.Round).offset(2, JoinType.Round)
             for a, c in ((x0 + 4, C.jx()[0] - C.J[2] / 2 - 3), (C.jx()[1] + C.J[2] / 2 + 3, x1 - 4)) for y0, y1 in ((-6, 36), (54, 82))]
        return super().base() - ext(union(r), -9, 3)


# ---------------------------------------------------------------- strength against v9, on the sections as printed
def section(m, cut, at, pr):
    """The bending stiffness of a printed section of m, as its solid equivalent (mm4), and the distance to its outermost
    edge: walls and flat faces solid, the infill inside with density squared of the plastic's stiffness (gyroid, assumed).
    cut "y": bending along the box, (x, z); "x": across it, (y, z)."""
    M = {"y": [[1, 0, 0, 0], [0, 0, 1, 0], [0, -1, 0, 0]], "x": [[0, 1, 0, 0], [0, 0, 1, 0], [1, 0, 0, 0]]}[cut]
    cs = m.transform(M).slice(-at if cut == "y" else at)
    w, t, dens = pr
    core = cs.scale((1, w / t)).offset(-w, JoinType.Miter).scale((1, t / w)) if t else CrossSection()
    A = S = J = 0.0
    for c, f in ((cs, 1.0), (core, -(1 - dens ** 2))):
        for p in c.to_polygons():
            x, y = np.asarray(p)[:, 0], np.asarray(p)[:, 1]
            u, v = np.roll(x, -1), np.roll(y, -1)
            k = x * v - u * y
            A += f * k.sum() / 2
            S += f * ((y + v) * k).sum() / 6
            J += f * ((y * y + y * v + v * v) * k).sum() / 12
    if A <= 0:
        return 0.0, 0.0
    b, yc = cs.bounds(), S / A
    return J - A * yc * yc, max(b[3] - yc, yc - b[1])


def strength(box, S, D, S9, D9, cid):
    """The weakest section of each part against v9's and what it carries: the open drawer as a cantilever, the roof and
    the floor as strips across the box, freely supported on the side walls (they are clamped: this is the worse case)."""
    fl, out = box.floor, {}
    w = len(C.holes()) * SB.ROUND_G[cid] / 1000 * 9.81 + 1.5         # N: the rounds and the drawer
    ys = np.arange(4.0, C.LD - 3, 1.0)
    a, b = [[section(d, "y", y, p) for y in ys] for d, p in ((D, PRINT), (D9, V9_PRINT))]
    i, e = min(a)
    L = -C.open_y()                                               # how far it comes out
    out["open_drawer"] = dict(stiffness_vs_v9=round(i / min(b)[0], 2), stress_mpa=round(w * (L / C.LD) * L / 2 * e / i, 2),
                              sag_mm=round(w * (L / C.LD) * L ** 3 / (8 * C.E_PLA * i), 2))
    ls = box.ls
    for nm, z0, z1, q in (("roof", fl + box.hin - 0.01, box.hs, 20.0), ("floor", 0.0, fl, w)):
        band = ext(rect(C.WALL + 1, 0, C.WS - C.WALL - 1, ls - 3), z0, z1)
        xs = np.arange(6.0, C.WS - 6, 1.0)
        # the sleeve prints standing: its walls lie in the print's layers' plane, so both skins are walls
        a, b = [[section(s ^ band, "x", x, (p[0], p[0], p[2])) for x in xs] for s, p in ((S, PRINT), (S9, V9_PRINT))]
        i, e = min(a)
        span = C.WS - 2 * C.WALL
        out[nm] = dict(load_n=round(q, 1), stiffness_vs_v9=round(i / min(b)[0], 2), sag_mm=round(5 * q * span ** 3 / (384 * C.E_PLA * i), 2),
                       stress_mpa=round(q * span / 8 * e / i, 2))
    y = np.arange(4.0, ls - 4, 2.0)
    a, b = [min(section(s, "y", v, (p[0], p[0], p[2]))[0] for v in y) for s, p in ((S, PRINT), (S9, V9_PRINT))]
    out["sleeve_lengthways"] = dict(stiffness_vs_v9=round(a / b, 2))
    return out


def deck_checks(box, S, D, deck, posts, cb, rep):
    fl = box.floor
    rounds = F.stand_in_rounds(C.CAL, C.holes(), fl + C.CAL["floor"])
    zt = fl + C.HD - DECK_LOW
    r = dict(rounds_in_tray_mm3=ov(rounds, D), rounds_in_deck_mm3=ov(rounds, deck), deck_in_tray_mm3=ov(deck, D),
             deck_held_mm3=ov(deck.translate((0, 0, 0.8)), D), shut_mm3=ov(box.seated, D + deck), cassette_mm3=ov(cb, D + deck),
             guided_mm=round(zt - fl - C.CAL["floor"], 2), guided_v9_mm=C.CAL["depth"], posts=len(posts), tray_in_one=C.components(D), deck_in_one=C.components(deck))
    # a finger on the deck half way between posts: a strip of it as wide as the finger's 12 mm
    web = C.PX - C.AF
    span, f = 1.3 * POST_SPACING, 20.0
    r["deck_web_mm"] = round(web, 2)
    n = max(2, round(12 / C.PX) + 1)
    z = n * web * DECK ** 2 / 6
    r["finger_stress_mpa_est"], r["finger_sag_mm_est"] = round(f * span / 8 / z, 1), round(f * span ** 3 / (192 * C.E_PLA * n * web * DECK ** 3 / 12), 2)
    assert max(r[k] for k in ("rounds_in_tray_mm3", "rounds_in_deck_mm3", "deck_in_tray_mm3", "shut_mm3", "cassette_mm3")) < 0.01, r
    assert r["deck_held_mm3"] > 1 and r["tray_in_one"] == r["deck_in_one"] == 1, r
    C.foam_stop_checks(box, S, D, deck, rep)                      # the stop's fingers against the tray and the deck
    return r


# PrusaSlicer 2.7.2, 0.4 mm nozzle, 0.2 mm layers, no brim: grams of PLA (sleeve, tray, deck) of these parts, two perimeters
# and 10 % gyroid; entered by hand. The half-height sleeves differ only in their label.
SLICED = {"9mm-luger": (118.4, 53.8, 13.4), "45-acp": (118.4, 52.9, 9.2), "38-tpc": (118.4, 53.8, 13.4), "357-mag": (159.3, 75.0, 11.1),
          "22-lr": (118.4, 54.5, 14.4), "308-win": (159.3, 87.0, 9.3)}
CIDS = ("308-win", "9mm-luger", "357-mag", "22-lr", "45-acp", "38-tpc")


def parts(cid):
    C.Box = Box
    C.set_caliber(cid)
    old = V9()
    box, S, D9, rep = C.build()                                # every v9 check, on the lighter sleeve with v9's drawer
    C.key_checks(box, S, D9, rep)                              # and the key's
    D, deck, posts = box.tray(D9)
    return old, box, S, D9, D, deck, posts, rep


def one(cid):
    old, box, S, D9, D, deck, posts, rep = parts(cid)
    S9 = old.sleeve()
    cb = SB.cassette(box, D9, rep)[0]
    g = lambda *ms: [C.grams(m, C.PLA) for m in ms]                                                        # noqa: E731
    r = {"pockets": box.n_pockets, "solid_g": {"sleeve": g(S9, S), "drawer": g(D9, D, deck), "base": g(old.base(), box.base())},
         "deck": deck_checks(box, S, D, deck, posts, cb, rep), "strength": strength(box, S, D, S9, D9, cid)}
    s, t, d = SLICED[cid]
    r["base"] = C.base_checks(box, S, D + deck, [t + d], s, SB.sliced(cid, "front")[1], SB.ROUND_G[cid])[1]     # tipping, with the new weights
    assert C.components(box.base()) == 1 and C.components(S) == 1
    out = HERE / "models" / cid
    out.mkdir(parents=True, exist_ok=True)
    save(C.stand_pose(S, box.ls), out / f"{cid}_sleeve.stl")
    save(D, out / f"{cid}_drawer.stl")
    save(deck, out / f"{cid}_deck.stl")
    if cid == C.REF_CID:
        save(box.base(), HERE / "models" / "base.stl")
    return cid, r


def main():
    from concurrent.futures import ProcessPoolExecutor
    with ProcessPoolExecutor(3) as ex:
        out = dict(ex.map(one, CIDS))
    for c, r in out.items():
        print(c, json.dumps(r))
    (HERE / "checks.json").write_text(json.dumps(out, indent=1) + "\n")


if __name__ == "__main__":
    main()
