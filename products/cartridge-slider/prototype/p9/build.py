"""Prototype P9: keep a slider box where it stands when its drawer is pulled. Overrides parts of generator/slider.py (v8),
which stays as it is.

  the key    a box slides onto its base, or onto the box below, from the front, so pulling its drawer pulls it off again.
             A flat key pushed in at the front, in the seam between the two, presses a tongue in the upper box's floor
             down into a pocket in the roof below (or in the base): a square end holds the box. Pull the key: it is free.
  the base   the pocket for the key, four recesses for stick-on rubber feet, two countersunk screw holes; the rails stand
             on the plate over their whole width.

Usage: python3 products/cartridge-slider/prototype/p9/build.py     (all six calibers' checks; parts of the 9mm and .308)"""
import json
import math
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent.parent / "generator"))
import slider as C                                                    # noqa: E402
from slider import F, JoinType, Manifold, PLA, add, along_x, ext, grams, ov, poly, rect, save, sweep  # noqa: E402

# ---- the prototype's sizes (all assumptions: nothing is printed)
KEY_X = 11.0        # the key's centre, right of the box's: between the floor's seat tongue and the right floor channel
TONGUE = (8.0, 1.2, 22.0)   # the locking tongue in the floor: wide, thick, long; its free end in front, its root behind
TIP_Y = -9.0        # its free end: 5 mm behind the front of the roof below
SLIT = 0.6          # round it
CHAMBER = 1.8       # the key's slot and the chamber over the tongue: this high over the seam (0.9 mm of floor over it)
DROP = 1.0          # the key presses the tongue's end this far down, into ...
POCKET = (0.2, 1.1, 0.35)   # ... the pocket: in front of the tongue's end, deep (0.9 mm of roof under it), beside it
KEY = (8.0, 0.15, 9.0)      # the key: wide, clear all round, its tab in front of the box
KEY_IN = 6.0        # it reaches this far over the tongue
LEG = (1.0, 0.7, 14.0, 0.4)  # its two spring legs: wide, the slot beside each, long, the bump that clicks behind the slot
FOOT = (10.0, 0.8, 3.0)     # stick-on rubber feet: across, the recess's depth, thick (a common size)
SCREW = (4.4, 8.6, 45.0)    # screw holes for 4 mm countersunk screws: hole, head; their place along the box
MU_RUBBER = 0.8     # rubber on a shelf (assumption; PLA: slider.MU)
ROUND_G = {"22-lr": 3.4, "9mm-luger": 12.0, "38-tpc": 15.0, "45-acp": 21.0, "357-mag": 16.0, "308-win": 24.0}   # as build.py's
V8 = C.Box


class Box(V8):
    def key_x(self):
        return C.WS / 2 + KEY_X

    def key_cuts(self):
        """In the floor: the slot from the front, the chamber over the tongue and the slits round it."""
        x, (w, _, L), yf = self.key_x(), TONGUE, self.front_edge()
        s = KEY[0] / 2 + KEY[1]
        slot = ext(rect(x - s, yf - 1, x + s, TIP_Y - SLIT + 0.01), -1, CHAMBER)
        c = w / 2 + SLIT                                    # 45 degrees from the slot out to the chamber: the key's bumps come out again
        room = ext(poly([(x - s, TIP_Y - SLIT), (x + s, TIP_Y - SLIT), (x + c, TIP_Y - SLIT + c - s), (x + c, TIP_Y + L), (x - c, TIP_Y + L),
                         (x - c, TIP_Y - SLIT + c - s)]), -1, CHAMBER)
        return slot + room

    def bend(self, y, d):
        """The tongue's drop at y with its end dropped d (a cantilever pressed at its end)."""
        s = max(0.0, (y - TIP_Y) / TONGUE[2])
        return d * (1 - 1.5 * s + 0.5 * s ** 3)

    def key_tongue(self, d=0.0):
        x, (w, t, L) = self.key_x(), TONGUE
        ys = [TIP_Y + L * k / 11 for k in range(12)]
        top = [(y, t - self.bend(y, d)) for y in ys]
        top = [(TIP_Y, top[0][1] - 0.4), (TIP_Y + 0.4, t - self.bend(TIP_Y + 0.4, d))] + top[1:]     # a chamfer the key rides onto
        low = [(y, -self.bend(y, d)) for y in ys]
        return along_x(poly(low + [(TIP_Y + L + 1, 0), (TIP_Y + L + 1, t)] + top[::-1]), x - w / 2, x + w / 2)

    def key_pocket(self, z):
        """In the roof below (or the base), whose top is at z."""
        x, w = self.key_x(), TONGUE[0] / 2 + POCKET[2]
        y0, y1 = TIP_Y - POCKET[0], TIP_Y + TONGUE[2]          # its floor rises along the bent tongue, behind a square front
        return along_x(poly([(y0, z + 1), (y0, z - POCKET[1]), (TIP_Y, z - POCKET[1]), (y1, z - 0.1), (y1, z + 1)]), x - w, x + w)

    def sleeve(self):
        # over the key's slot the mouth's lead-in is filled up to the sill's height: it left 0.2 mm of floor there
        x, w = self.key_x(), TONGUE[0] / 2 + SLIT + 0.5
        fill = ext(rect(x - w, -C.POCKET - 0.2, x + w, -C.POCKET + C.LEAD + 0.1), CHAMBER, self.floor - C.SILL_CLR)
        return super().sleeve() + fill - self.key_cuts() + self.key_tongue(getattr(self, "key_d", 0.0)) - self.key_pocket(self.hs)

    def key(self):
        """The key, in place: its bottom presses the tongue 1.5 mm behind its end; a thin nose leads it in."""
        x, yf, (w, _, tab) = self.key_x(), self.front_edge(), KEY
        t = TONGUE[1]
        y0, y1, yp = yf - tab, TIP_Y + KEY_IN, TIP_Y + 1.5
        zt, zb = CHAMBER - 0.1, t - self.bend(yp, DROP)
        prof = poly([(y0, zb), (yp, zb), (y1, t + 0.05), (y1, zt), (y0, zt)])
        body = along_x(prof, x - w / 2, x + w / 2)
        lw, ls, ll, lb = LEG
        yr = y1 - ll
        out = Manifold()
        for s in (-1, 1):
            a = x + s * (w / 2 - lw)
            out += ext(rect(min(a, a - s * ls), yr, max(a, a - s * ls), y1 + 1), -5, 5)
        k = body - out
        yb = TIP_Y - SLIT + 0.15                              # the bumps, just behind the slot's end
        for s in (-1, 1):
            e = x + s * w / 2
            k += ext(poly([(e - s * 0.01, yb), (e + s * lb, yb + lb), (e + s * lb, yb + lb + 0.6), (e - s * 0.01, yb + 2 * lb + 1.0)]), zb, zt) ^ body.translate((s * lb, 0, 0))
        hole = ext(F.circle(1.6, x, yf - tab + 3.6), -5, 5)       # a nail, a hook or a loop of string pulls it
        corners = ext(rect(x - w / 2 - 1, y0 - 1, x + w / 2 + 1, y1 + 1) ^ rect(x - w / 2, y0, x + w / 2, y1).offset(-1.5, JoinType.Round).offset(1.5, JoinType.Round), -5, 5)
        bumps = ext(rect(x - w, TIP_Y - 2, x + w, y1 - 1), -5, 5)
        return k ^ (corners + bumps) - hole

    def feet(self):
        """The rubber feet's centres under the base: near the toes' ends and the back corners."""
        yf, m = self.front_edge(), 8.0
        x0, x1 = -C.EDGE + 0.5, C.WS - 0.5
        return [(x, y) for x in (x0 + 12, x1 - 12) for y in (yf - C.BASE_TOE + m, C.BASE_BACK - m)]

    def base(self):
        x0, x1 = -C.EDGE + 0.5, C.WS - 0.5
        b = super().base()
        for xc in C.jx():                                     # the rails' whole width on the plate, over the cut-out's edges
            b += ext(rect(xc - C.J[2] / 2 - 0.5, 5, xc + C.J[2] / 2 + 0.5, C.BASE_BACK - 5), -C.BASE_T, 0)
        b -= self.key_pocket(0.0)
        for x, y in self.feet():
            b -= ext(F.circle(FOOT[0] / 2 + 0.3, x, y), -C.BASE_T - 1, -C.BASE_T + FOOT[1])
        d, h, y = SCREW
        for x in (x0 + 9, x1 - 9):
            b -= ext(F.circle(d / 2, x, y), -9, 9)
            b -= Manifold.batch_hull([ext(F.circle(d / 2, x, y), -0.4 - (h - d) / 2, -0.39 - (h - d) / 2), ext(F.circle(h / 2, x, y), -0.4, 0.5)])
        return b


def key_checks(box, S, D, rep):
    """The key between this box and what is under it: a box or the base."""
    box.seat_d, box.cap_d = tuple(rep["seat"][k]["bump_mm"] - rep["seat"][k]["dimple_mm"] for k in ("floor", "side")), 0.1
    box.key_d = DROP
    up = box.sleeve()                                          # as it sits, keyed
    box.key_d, box.seat_d, box.cap_d = 0.0, (0.0, 0.0), 0.0
    k, base, below = box.key(), box.base(), box.seated.translate((0, 0, -box.hs))
    w, t, L = TONGUE
    hole = V8.sleeve(box) - box.key_cuts() - box.key_pocket(box.hs)     # the sleeve without the tongue
    legs_in = k ^ ext(rect(box.key_x() - KEY[0] / 2, -100, box.key_x() + KEY[0] / 2, 100), -5, 5)
    lift = 0.32                                                 # the joint's play upwards (joint_play)
    a = L - 1.5
    lw, _, ll, lb = LEG
    lever = (TIP_Y - SLIT + 0.15 + lb) - (TIP_Y + KEY_IN - ll)   # the bump from the leg's root
    flex = lb - KEY[1]
    fl_n = 3 * C.E_PLA * (1.5 * lw ** 3 / 12) * flex / lever ** 3
    front_g = box.front + D
    r = {"key_in_box_mm3": ov(k, up), "key_on_box_below_mm3": ov(k, below + box.front.translate((0, 0, -box.hs))), "key_on_base_mm3": ov(k, base),
         "tongue_in_pocket_mm3": max(ov(up, below), ov(up, base)),
         "slides_in_mm3": sweep(hole + below, legs_in, (0, -1, 0), 30, 1.0),
         "held_mm3": {nm: ov(up.translate((0, -0.5, 0)), m) - ov(box.seated.translate((0, -0.5, 0)), m) for nm, m in (("on_box", below), ("on_base", base))},
         "held_lifted_mm3": ov(up.translate((0, -0.5, lift)) ^ ext(rect(box.key_x() - 6, -30, box.key_x() + 6, 30), -5, 5), base),
         "drawer_above_mm3": max(ov(k, front_g.translate((0, -v, 0))) for v in range(0, 60, 2)),
         "drawer_below_mm3": max(ov(k, front_g.translate((0, -v, -box.hs))) for v in range(0, 60, 2)),
         "unlocked_slides_on_mm3": max(sweep(m, box.flush, (0, -1, 0), 170) for m in (base,)),
         "engaged_mm": round(DROP - 0.0, 2), "engaged_box_lifted_mm": round(DROP - lift, 2),
         "tongue_strain_pct": round(100 * 1.5 * t * DROP / L ** 2, 2),
         "tongue_push_n_est": round(3 * C.E_PLA * (w * t ** 3 / 12) * DROP / a ** 3, 1),
         "leg_strain_pct": round(100 * 1.5 * lw * flex / lever ** 2, 2), "key_pull_out_n_est": round(2 * fl_n * (1 + C.MU) / (1 - C.MU), 1),
         # the tongue is pushed along itself: it buckles (root fixed, end guided by the key and the pocket; Euler), or its end crushes
         "tongue_buckles_n_est": round(2.05 * math.pi ** 2 * C.E_PLA * (w * t ** 3 / 12) / L ** 2), "end_crushes_n_est": round(w * (DROP - lift) * 40)}
    # the floor left over the key: a 0.65 mm skin just over the slot and the chamber must be solid (but for the lock's hole)
    skin = ext(rect(box.key_x() - 4, box.front_edge() + 0.1, box.key_x() + 4, TIP_Y + L), CHAMBER + 0.01, CHAMBER + 0.65)
    r["floor_skin_missing_mm3"] = round((skin - S).volume(), 3)
    roof = ext(rect(box.key_x() - 4, TIP_Y, box.key_x() + 4, TIP_Y + L), box.hs - 1.95, box.hs - POCKET[1] - 0.05)
    r["roof_skin_missing_mm3"] = round((roof - S).volume(), 3)
    assert max(r["floor_skin_missing_mm3"], r["roof_skin_missing_mm3"]) < 0.01, r
    r["held_mm3"] = {q: round(v, 2) for q, v in r["held_mm3"].items()}
    bad = max(r[q] for q in ("key_in_box_mm3", "key_on_box_below_mm3", "key_on_base_mm3", "tongue_in_pocket_mm3", "slides_in_mm3", "drawer_above_mm3",
                             "drawer_below_mm3", "unlocked_slides_on_mm3"))
    assert bad < 0.02 and min(r["held_mm3"].values()) > 1 and r["held_lifted_mm3"] > 1 and C.components(k) == 1, r
    assert max(r["tongue_strain_pct"], r["leg_strain_pct"]) < 0.8, r
    return k, base, r


def slide_checks(box, base, base_r, parts_g, silica_g, cid):
    """Whether opening the drawer moves the box: the pull (the click and the drawer's friction; the foam strip's drag isn't
    known) against what holds. And the feet: the base now tips over their front edge."""
    n, g = len(C.holes()), 9.81e-3
    out = {}
    for nm, rounds in (("full", n * ROUND_G[cid]), ("empty", 0.0)):
        drawer = parts_g["drawer"] + parts_g["rest"] + silica_g + rounds
        total = drawer + parts_g["sleeve"]
        out[nm] = dict(opening_pull_n=round(2.7 + C.MU * drawer * g, 1), v8_box_leaves_base_n=round(1.6 + C.MU * total * g, 1),
                       v8_base_slides_n=round(C.MU * (total + grams(base, PLA)) * g, 1), p9_base_on_feet_slides_n=round(MU_RUBBER * (total + grams(base, PLA)) * g, 1))
    toe = box.front_edge() - C.BASE_TOE
    out["weight_behind_front_feet_mm"] = round(min(base_r["on_base_weight_behind_toes_mm"]) - (min(y for _, y in box.feet()) - FOOT[0] / 2 - toe), 1)
    assert out["weight_behind_front_feet_mm"] > 8, out
    return out


C.Box = Box


def main():
    root = HERE.parents[3]
    sys.path.insert(0, str(root / "tools"))
    import configpack as CP
    cfg = {c["id"]: c for c in CP.load(root / "products/cartridge-slider/config.json")["versions"]["v8"]["calibers"]}
    out, units = {}, {}
    for cid in ("9mm-luger", "45-acp", "38-tpc", "357-mag", "22-lr", "308-win"):
        C.set_caliber(cid)
        box, S, D, rep = C.build()                             # every v8 check, with the new sleeve
        k, base, r = key_checks(box, S, D, rep)
        g = {p["name"].lower(): p["g"] for p in cfg[cid]["print_parts"] if "g" in p}
        pg = dict(sleeve=g["sleeve"], drawer=g["drawer"], rest=g["sealing front"] + g["silica cassette"] + g["silica cassette lid"])
        _, br = C.base_checks(box, S, D, [pg["drawer"]], pg["sleeve"], g["sealing front"], ROUND_G[cid])
        out[cid] = {"key": r, "base": br, "pull": slide_checks(box, base, br, pg, cfg[cid]["silica_g"], cid)}
        rails = add([ext(rect(x - C.J[2] / 2, 6, x + C.J[2] / 2, C.BASE_BACK - 6), -1, -0.5) for x in C.jx()])
        out[cid]["base"]["rail_over_nothing_mm3"] = round((rails - base).volume(), 2)
        assert out[cid]["base"]["rail_over_nothing_mm3"] < 0.01, out[cid]["base"]
        print(cid, json.dumps(out[cid]), flush=True)
        if cid in ("9mm-luger", "308-win"):
            units[cid] = (box.seated, box.flush, box.front), box.hs
            m = HERE / "models" / cid
            m.mkdir(parents=True, exist_ok=True)
            save(C.stand_pose(S, box.ls), m / f"{cid}_sleeve.stl")
            dc, sc, sy = C.coupons(box, S, D, rep)
            save(C.stand_pose(sc, sy), m / f"{cid}_test-sleeve.stl")
            save(base, HERE / "models" / "base.stl")
            save(k, HERE / "models" / "key.stl", flip_it=True)
    H = units["9mm-luger"][1]
    P = C.MW
    boxes = [("308-win", 0, 0), ("9mm-luger", P, 0), ("9mm-luger", P, H), ("9mm-luger", 0, 2 * H), ("9mm-luger", 0, 3 * H), ("308-win", P, 2 * H)]
    out["wall_mixed"] = {q: v for q, v in C.wall_checks({c: u[0] for c, u in units.items()}, boxes).items() if q != "boxes"}
    print("wall", out["wall_mixed"])
    (HERE / "checks.json").write_text(json.dumps(out, indent=1) + "\n")


if __name__ == "__main__":
    main()
