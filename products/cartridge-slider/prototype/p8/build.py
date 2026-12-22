"""Prototype P8: v7's slider box with a fix for each of its five biggest structural problems. It overrides the parts of
../../generator/slider.py that change and leaves v7 itself alone. Runs v7's own checks plus its own, for all six
calibers, and writes models/<caliber>/*.stl (9mm Luger and .308 Winchester) and checks.json.

  base    a lone box tips over with its full drawer open: a base plate with the roof's rails and two toes in front
  stop    the stop let a moving drawer ride over it: square bumps on long side fingers, released by pinching the fingers
          where they stand out of the mouth
  hooks   a hard pull bent the front's hooks toward letting go: barb and plate meet on a 10 degree rake that pulls them in
  panel   the full-height boxes' cassette arms print as free posts: a panel with hexagonal windows ties them together
  tongue  the wall springs' strain across the print layers: side tongues half as long again

Usage: python3 products/cartridge-slider/prototype/p8/build.py"""
import json
import math
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent.parent / "generator"))
import slider as C                                                                          # noqa: E402
from slider import JoinType, Manifold, X0, add, along_y, ext, mirror_box, ov, poly, rect    # noqa: E402

# ---- the prototype's sizes (all assumptions: nothing is printed)
TOE = 45.0                     # base: its toes reach this far in front of the box
BASE_T, BASE_BACK = 4.0, 100.0  # ... its thickness, and how far back it reaches under the box
NOTCH = 46.0                   # ... the gap between the toes: a thumb reaches the lock strip
REACH, GROOVE_CLR = 0.7, 0.2   # stop: the bump past the bore; its groove round it
BUMP_Z = (15.2, 26.0)          # ... the bump's square face, bottom and top: over the right side's lower seat dimple,
                               # under the half-height box's colour line
FIN_T, HINGE_T, HINGE_L = 1.2, 1.0, 7.0   # ... finger; its thinner root, that bends
FIN_Y0 = 106.0                 # ... its free end: 11 mm of it stand in front of the mouth when the drawer is at the stop
SLOT = (1.0, 2.0)              # ... the slot behind it, at the root and at the free end
RIB = 2.3                      # ... above the drawer body the finger is this thick, so that it turns about its root
RAKE = 10.0                    # hooks: degrees
PANEL_T, PANEL_FREE = 1.8, 25.0   # panel: thick; only where the arms stand this far over the body
SIDE_L, SIDE_T = 30.0, 2.2     # side tongues: long, thick (v7: 20, 1.6)
WEIGHT_G = {"22-lr": 3.4, "9mm-luger": 12, "38-tpc": 15, "45-acp": 21, "357-mag": 16, "308-win": 24}   # typical rounds
CIDS = list(WEIGHT_G)
EXPORT = ("9mm-luger", "308-win")
C.FIT_L = 38.0                 # the test sleeve piece takes the longer tongue whole


def both(m):
    return m + mirror_box(m, C.WS / 2)


V7 = C.Box


class Box(V7):
    # ---- stop
    def fin_top(self):
        return max(28.0, self.floor + C.HD + 6.0)

    def stop_y(self):
        yb0 = C.STOP_Y - C.open_y() + 0.05                     # at the stop: 0.05 from the groove's end
        return FIN_Y0, yb0, yb0 + 1.0, C.LD - 2.5

    def bump(self, grow=0.0, back=0.0):
        """The left bump: a square front face, a 45 degree back (the drawer still pushes in) and underside."""
        _, y0, y1, _ = self.stop_y()
        g, (za, zb) = grow, BUMP_Z
        xi, xo = X0 + 0.01, X0 - C.CLR - REACH - g
        d = xi - xo
        y0, y1 = y0 - g, y1 + g + back
        face = lambda e: rect(y0, za - g - (d - e), y1 + (d - e), zb + g)                    # noqa: E731
        return Manifold.batch_hull([C.along_x(face(d), xo, xo + 0.01), C.along_x(face(0), xi - 0.01, xi)])

    def fin(self):
        """The left finger alone, as printed, with its bump."""
        y0, _, _, root = self.stop_y()
        fl, top, zb = self.floor, self.fin_top(), self.floor + C.HD
        h0 = root - HINGE_L
        low = ext(poly([(X0, y0), (X0 + FIN_T, y0), (X0 + FIN_T, h0), (X0 + HINGE_T, h0 + 1), (X0 + HINGE_T, root + 0.5), (X0, root + 0.5)]), fl, top)
        rib = ext(rect(X0, y0, X0 + RIB, h0), zb + 0.6 + RIB - FIN_T, top)                   # over the body, on a 45 degree foot
        foot = Manifold.batch_hull([ext(rect(X0, y0, X0 + FIN_T, h0), zb + 0.6, zb + 0.61), ext(rect(X0, y0, X0 + RIB, h0), zb + 0.59 + RIB - FIN_T, zb + 0.6 + RIB - FIN_T)])
        grip = add([ext(rect(X0 - 1, y0 + 3 + 3 * k, X0 + 0.4, y0 + 4 + 3 * k), fl + 4, top - 3) for k in range(3)])
        # pinched, the finger moves over the sleeve's floor rail: its bottom is clear of it there (a 13 mm bridge)
        over_rail = ext(rect(X0 - 1, -C.PLATE - C.open_y() - 1, X0 + 9, h0 + 4.5), fl - 1, fl + C.RAIL[2] + C.RAIL_CLR)
        return low + rib + foot - grip - over_rail

    def stop_cut(self):
        """Behind the left finger and across its free end."""
        y0, _, _, root = self.stop_y()
        h0, z0, z1 = root - HINGE_L, self.floor - 1, self.floor + C.HD + 0.6
        return ext(poly([(X0 - 1, y0 - 1), (X0 + FIN_T + SLOT[1], y0 - 1), (X0 + FIN_T + SLOT[0], h0), (X0 + HINGE_T + SLOT[0], root),
                         (X0 - 1, root)]), z0, z1)

    def drawer(self, stop=True):
        fin = self.fin() + (self.bump() if stop else Manifold())
        d = self.drawer_body() - both(self.stop_cut()) + both(fin) - self.grooves()
        return d

    def drawer_body(self):
        keep, V7.stop_parts = V7.stop_parts, lambda s: (Manifold(), Manifold())
        try:
            d = V7.drawer(self, stop=False)
        finally:
            V7.stop_parts = keep
        return d + self.panel()

    def stop_relief(self):
        """The groove each bump runs in, from a square front end (the stop) to behind the bump's shut place."""
        y1 = self.stop_y()[2]
        T = -C.open_y()
        b = self.bump(GROOVE_CLR, back=T).translate((0, -T, 0))                               # from the stop to shut
        b = b ^ ext(rect(-10, C.STOP_Y, C.WALL + 0.001, y1 + 5), 0, 100)
        return both(b)

    def bent(self, turn):
        """Both fingers with their bumps, turned by turn degrees about their roots' middle: pinched."""
        yc, xc = self.stop_y()[3] - HINGE_L / 2, X0 + HINGE_T / 2
        f = (self.fin() + self.bump() - self.grooves()) ^ ext(rect(-50, 0, 50, yc), -1, 300)
        return both(f.translate((-xc, -yc, 0)).rotate((0, 0, turn)).translate((xc, yc, 0)))

    # ---- panel
    def panel(self):
        fl, top = self.floor, self.floor + self.hin - C.SILICA_CLR
        z0 = fl + C.HD
        if top - z0 < PANEL_FREE:
            return Manifold()
        y0, z1 = C.LD - 2.0, top - 1.0
        p = ext(rect(X0 + 1, y0, X0 + C.WD - 1, y0 + PANEL_T), z0 - 0.5, z1)
        af, px = 10.0, 12.6                                    # windows: points up (no bridges)
        r = af / 3 ** 0.5
        pz, xm = px * 3 ** 0.5 / 2, C.WS / 2
        hexa = poly([(r * math.sin(math.radians(60 * k)), r * math.cos(math.radians(60 * k))) for k in range(6)])
        n = int((z1 - z0 - 5 - 2 * r) / pz) + 1
        zs = [(z0 + z1) / 2 + (j - (n - 1) / 2) * pz for j in range(n)]
        win = [hexa.translate((xm + (i + (j % 2) / 2) * px, z)) for j, z in enumerate(zs) for i in range(-4, 5)
               if abs((i + (j % 2) / 2) * px) + af / 2 + 6 < C.WD / 2]
        return p - add([along_y(w, y0 - 1, y0 + PANEL_T + 1) for w in win])

    # ---- hooks
    def hooks(self):
        hk, slots = V7.hooks(self)
        (t, h), c, B = C.HOOK, C.HOOK_CLR, C.BARB
        k = math.tan(math.radians(RAKE))
        z0 = self.floor + C.HD + 1.0
        for g, s in ((X0 + C.WD / 4, -1), (X0 + C.WD * 3 / 4, 1)):
            e = g + s * t / 2
            hk += ext(poly([(e, c + 0.001), (e + s * B, c - k * B), (e + s * B, c + 0.001)]), z0, z0 + h)        # the tip leans forward
            w = B + 0.3
            slots += ext(poly([(e, 0.01), (e, 0), (e + s * w, -k * w), (e + s * w, 0.01)]), z0 - c, z0 + h + c)    # and so does its seat
        return hk, slots

    # ---- side tongue
    def seat_local(self, kind):
        if kind == "floor":
            return V7.seat_local(self, kind)
        with side_tongue():
            return V7.seat_local(self, kind)

    # ---- base
    def base(self):
        """The base plate, under the box (its top at z = 0): the roof's rails in one piece each, the floor tongue's
        dimple, and two toes in front."""
        yf = front_edge(self)
        x0, x1 = -C.EDGE + 0.5, C.WS - 0.5
        out = rect(x0, yf - TOE, x1, BASE_BACK).offset(-3, JoinType.Round).offset(3, JoinType.Round)
        xm = (x0 + x1) / 2
        cut = rect(xm - NOTCH / 2, yf - TOE - 10, xm + NOTCH / 2, yf - 1).offset(-4, JoinType.Round).offset(4, JoinType.Round)
        mid = rect(xm - NOTCH / 2, 12, xm + NOTCH / 2, BASE_BACK - 14).offset(-4, JoinType.Round).offset(4, JoinType.Round)   # saves plastic
        p = ext(out - cut - mid, -BASE_T, 0)
        h, n, t = C.J
        y0, y1 = -C.POCKET + 1.0 + C.J_CLR, BASE_BACK - 2
        for xc in C.jx():
            prof = poly([(xc - n / 2, -0.01), (xc + n / 2, -0.01), (xc + t / 2, h), (xc - t / 2, h)])
            foot = rect(xc - n / 2, -0.01, xc + n / 2, 0.01)
            p += Manifold.batch_hull([along_y(foot, y0, y0 + 0.01), along_y(prof, y0 + h, y0 + h + 0.01)]) + along_y(prof, y0 + h, y1 - h) \
                + Manifold.batch_hull([along_y(prof, y1 - h - 0.01, y1 - h), along_y(foot, y1 - 0.01, y1)])
        dimple = self.seat()[2].translate((0, 0, -self.hs)) ^ ext(rect(-50, -50, 200, 200), -3, 1)
        return p - dimple


class side_tongue:
    def __enter__(self):
        self.keep = C.SEAT_L, C.SIDE_SEAT
        C.SEAT_L, C.SIDE_SEAT = SIDE_L, (SIDE_T, *self.keep[1][1:])

    def __exit__(self, *_):
        C.SEAT_L, C.SIDE_SEAT = self.keep


def front_edge(box):
    return (box.sleeve() ^ ext(rect(-400, -400, 400, 400), 0, 0.1)).bounding_box()[1]


def com(m):
    import numpy as np
    import trimesh
    a = m.to_mesh()
    return trimesh.Trimesh(np.array(a.vert_properties)[:, :3], np.array(a.tri_verts)).center_mass


# ---- v7's checks that have to know about the changes
v7_seat_checks = C.seat_checks


def seat_checks(box, rep):
    r0, r1 = {}, {}
    a = v7_seat_checks(box, r0)["seated_d_mm"]
    with side_tongue():
        b = v7_seat_checks(box, r1)["seated_d_mm"]
    rep["seat"] = {**r0["seat"], "side": r1["seat"]["side"]}
    return {"seated_d_mm": (a[0], b[1])}


def stop_checks(box, S, D, rep):
    T = -C.open_y()
    cuts, _, dimples = box.seat()
    feats = add([box.joint()[1], cuts, dimples, box.side_line(), box.click_groove()])
    grown = add([feats.translate((dx, 0, dz)) for dx in (-1, 0, 1) for dz in (-1, 0, 1)])
    _, yb0, yb1, root = box.stop_y()
    yc = root - HINGE_L / 2
    past = D.translate((0, -T - 0.5, 0)) ^ S
    turn = math.degrees((REACH + 0.1) / (yc - yb1))      # the bump clear of the bore, all of it
    pinched, rest = box.bent(turn), box.drawer_body() - both(box.stop_cut())
    rounds = C.F.stand_in_rounds(C.CAL, C.holes(), box.floor + C.CAL["floor"])
    hh = box.fin_top() - box.floor
    th, lp = math.radians(turn), yc - (FIN_Y0 + 5)
    M = C.E_PLA * hh * HINGE_T ** 3 / 12 * th / HINGE_L
    r = {"shut_mm3": ov(S, D), "at_stop_mm3": ov(S, D.translate((0, -T, 0))), "held_0_5mm_past_mm3": round(past.volume(), 2),
         "slides_mm3": max(ov(S, D.translate((0, -v, 0))) for v in range(0, int(T), 5)),
         "stop_face_mm2": round(past.volume() / 0.45, 1), "relief_to_features_mm3": round((box.stop_relief() ^ grown).volume(), 4),
         "pinch_deg": round(turn, 2), "pinch_travel_mm": round(lp * th, 2), "pinch_n_est": round(M / lp, 1),
         "hinge_strain_pct": round(100 * th * HINGE_T / (2 * HINGE_L), 2),
         "pinched_hits_drawer_mm3": ov(pinched, rest), "pinched_hits_rounds_mm3": ov(pinched, rounds),
         "pinched_out_mm3": max(ov(S, pinched.translate((0, -T - v, 0))) for v in range(0, 40, 2)),
         "grip_out_of_mouth_mm": round(-C.POCKET - (FIN_Y0 - T), 1)}
    assert max(r["shut_mm3"], r["at_stop_mm3"], r["slides_mm3"], r["pinched_out_mm3"], r["pinched_hits_drawer_mm3"], r["pinched_hits_rounds_mm3"]) < 0.02, r
    assert r["held_0_5mm_past_mm3"] > 3 and r["relief_to_features_mm3"] == 0 and r["hinge_strain_pct"] < 0.6, r
    rep["stop"] = r


def base_checks(box, S, D, front, rep):
    b, yf = box.base(), front_edge(box)
    Sw = box.seated
    sl = {"22-lr": (138.9, 121.5, 14.6), "9mm-luger": (138.9, 101.6, 14.5), "38-tpc": (138.9, 101.6, 14.6), "45-acp": (138.9, 102.9, 14.6),
          "357-mag": (191.0, 139.8, 25.2), "308-win": (191.0, 189.7, 25.2)}[C.CID]            # v7's sliced weights
    ms, ys = sl[0], com(S)[1]
    pts = C.holes()
    parts = [(sl[1], com(D)[1]), (sl[2], com(front)[1]), (len(pts) * WEIGHT_G[C.CID], sum(p[1] for p in pts) / len(pts))]
    md = sum(p[0] for p in parts)
    yd = sum(p[0] * p[1] for p in parts) / md + C.open_y()
    ratio = lambda e: round(ms * (ys - e) / max(md * (e - yd), 1e-9), 2)                                          # noqa: E731
    need = (md * (yf - yd) - ms * (ys - yf)) / (md + ms)
    r = {"overlap_mm3": ov(b, Sw), "held_up_mm3": ov(b.translate((0, 0, -0.5)), Sw), "slides_on_mm3": C.sweep(b, box.flush, (0, -1, 0), 170),
         "drawer_open_overlap_mm3": ov(b, (D + front).translate((0, C.open_y(), 0))), "size_mm": [round(b.bounding_box()[k + 3] - b.bounding_box()[k], 1) for k in range(3)],
         "g_solid": C.grams(b, C.PLA), "hold_over_tip_v7": ratio(yf), "toe_needed_mm": round(need, 1), "toe_mm": TOE,
         "weight_behind_toe_mm": round((ms * ys + md * yd) / (ms + md) - (yf - TOE), 1)}
    assert max(r["overlap_mm3"], r["slides_on_mm3"], r["drawer_open_overlap_mm3"]) < 0.02 and r["held_up_mm3"] > 1 and need + 10 < TOE, r
    assert max(r["size_mm"]) <= 180, r
    rep["base"] = r
    return b


def hook_checks(box, D, rep):
    """The hook under a pull: how far it moves toward letting go without friction (a beam-column: the load on the barb,
    off the arm's middle; PETG)."""
    hk = box.hooks()[0]
    t, h = C.HOOK
    P, L = 24.5 / 2, C.POCKET + C.HOOK_CLR + 0.4                      # half the .308's v7 stop force: the same pull for both
    EI = C.E_PETG * h * t ** 3 / 12
    k = math.sqrt(P / EI)
    lev = t / 2 + C.HOOK_CLR + (C.BARB - C.HOOK_CLR) / 2
    inward = lev * (1 - 1 / math.cosh(k * L))
    outward = math.tan(math.radians(RAKE)) * (L - math.tanh(k * L) / k)                            # the rake's push
    r = {"rake_deg": RAKE, "pull_n": 24.5, "v7_toward_release_mm": round(inward, 2), "toward_release_mm": round(inward - outward, 2),
         "at_rest_mm3": ov(D, hk), "caught_mm3": ov(D, hk.translate((0, -2 * C.HOOK_CLR - 0.1, 0)))}
    assert r["at_rest_mm3"] < 0.01 and r["caught_mm3"] > 0.5 and r["toward_release_mm"] < 0, r
    rep["hooks"] = r


C.Box, C.seat_checks, C.stop_checks = Box, seat_checks, stop_checks


def main():
    out = {}
    units = {}
    for cid in CIDS:
        C.set_caliber(cid)
        box, S, D, rep = C.build()
        base = base_checks(box, S, D, box.front, rep)
        hook_checks(box, D, rep)
        free = box.hin - C.SILICA_CLR - C.HD
        rep["arms"] = {"free_mm": round(free, 1), "panel": free >= PANEL_FREE, "panel_g": C.grams(box.panel(), C.PLA) if free >= PANEL_FREE else 0,
                       "panel_overlaps_rounds_mm3": ov(box.panel(), C.F.stand_in_rounds(C.CAL, C.holes(), box.floor + C.CAL["floor"]))}
        assert rep["arms"]["panel_overlaps_rounds_mm3"] < 0.01, rep["arms"]
        assert C.components(D) == 1 and C.components(base) == 1
        out[cid] = rep
        if cid in EXPORT:
            units[cid] = (box.seated, box.flush, box.front)
            d = HERE / "models" / cid
            d.mkdir(parents=True, exist_ok=True)
            C.save(C.stand_pose(S, box.ls), d / f"{cid}_sleeve.stl")
            C.save(D, d / f"{cid}_drawer.stl")
            C.save(C.front_print(box.front), d / f"{cid}_sealing-front.stl")
            C.save(base, d / f"{cid}_base.stl")
            C.save(C.stand_pose(S ^ ext(rect(-400, -50, 400, C.FIT_L), -50, 300), C.FIT_L), d / f"{cid}_test-sleeve.stl")
            C.save(D ^ ext(rect(-400, FIN_Y0 - 5, 400, 400), -1, 300), d / f"{cid}_test-drawer.stl")
        print(cid, {k: rep[k] for k in ("base", "stop", "hooks", "arms")}, rep["seat"]["side"], flush=True)
    C.set_caliber("308-win")
    half, full = 39.35, 78.7
    out["wall"] = C.wall_checks(units, [("308-win", 0, 0), ("9mm-luger", C.MW, 0), ("9mm-luger", C.MW, half), ("9mm-luger", 0, full)])
    (HERE / "checks.json").write_text(json.dumps(out, indent=1, default=float) + "\n")
    print("wall", out["wall"]["overlap_mm3"], out["wall"]["slide_on_max_mm3"], out["wall"]["held_min_mm3"])


if __name__ == "__main__":
    main()
