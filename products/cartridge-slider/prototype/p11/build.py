"""Prototype P11: the v10 slider box with fixes for its weak points. Overrides parts of generator/slider.py, which stays as it
is. The fixes, by their number in the list of weaknesses:

  1c  a deck-click test piece: a full-length strip of the tray and of its deck
  1d  every fit 0.05 mm looser
  2a  a softer drawer click
  3a  a soft bumper in front of each stop bump, in a pocket in the finger (TPU)
  3b, 3c  thicker, wider hooks on the front, four of them
  4a, 4b  the sleeve's sides 1.35 mm behind smaller pockets
  4c, 7c  the sleeve in PETG with three perimeters
  5b  a softer side spring
  6a  a 3 mm hole deck for the .308
  7b  a channel for an EPDM or silicone sponge strip
  8b  a second sleeve without the side joint, for separate columns
  12a a parking slot for the key and a tether hole on the base

Usage: python3 products/cartridge-slider/prototype/p11/build.py     (all six calibers' checks and parts, about 30 s)"""
import importlib.util
import json
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent.parent / "generator"))
import slider as C                                                    # noqa: E402
from slider import F, Manifold, both_sides, ext, ov, rect, save  # noqa: E402

_spec = importlib.util.spec_from_file_location("slider_build", HERE.parent.parent / "generator" / "build.py")
SB = importlib.util.module_from_spec(_spec)                           # the generator's build.py: the cassette, the weights
_spec.loader.exec_module(SB)

# ---------------------------------------------------------------- the prototype's sizes (assumptions: nothing is printed)
MORE = 0.05                                            # 1d: every fit this much looser ...
FITS = ("CLR", "PLATE_IN", "GAP", "HOOK_CLR", "STOP_CLR", "DECK_CLR", "RAIL_CLR", "J_CLR", "SEAT_CLR", "CAP_CLR", "ROOF_CLR", "GROOVE_CLR",
        "SILL_CLR", "CAS_CLR")
OLD = {k: getattr(C, k) for k in FITS}
for _k in FITS:
    setattr(C, _k, round(OLD[_k] + MORE, 3))
C.CAS_RIB = C.CAS_RIB[:2] + (C.CAS_RIB[2] + MORE,)
C.KEY = (C.KEY[0], C.KEY[1] + MORE, C.KEY[2])
C.KEY_LEG = C.KEY_LEG[:3] + (C.KEY_LEG[3] + MORE,)     # ... and what clicks or catches grows with them, to hold as before
C.KEY_POCKET = (C.KEY_POCKET[0] + MORE, C.KEY_POCKET[1], C.KEY_POCKET[2] + MORE)
C.BARB += MORE
C.CAP_BUMP, C.CAP_FINGER = (0.58,) + C.CAP_BUMP[1:], (C.CAP_FINGER[0], 0.64)      # the rail caps' ridge and its room
C.DECK_CLICK = (C.DECK_CLICK[0] + MORE, C.DECK_CLICK[1])
C.EDGE = round(C.EDGE - 2 * MORE, 3)                   # the module's width stays v10's
C.X0, C.SKIRT_END = C.WALL + C.CLR, -C.PLATE - C.HOOK_CLR
C.BUMP_H += MORE                                       # the click arm flexes as far as in v10 (0.3 mm)
C.ARM = (9.0, 1.2)                                     # 2a: the click arm: wide, thick (v10: 10 x 1.4)
BUMPER = (4.0, 0.7)                                    # 3a: along the box; how deep it sits in the finger (1.2 mm thick)
CRUSH = 0.35                                           # ... how much of its length it gives before the stop is hard
HOOK_T, HOOK_H = 1.5, 10.0                             # 3b: thick, tall at most (v10: 1.2 x 8)
HOOK_IN = 9.0                                          # 3c: the outer hooks this far in from the drawer's sides
C.SKIN = dict(C.SKIN, left=1.35, right=1.35)           # 4a (v10: 0.9)
SIDE_CELL = (9.0, 14.0)                                # 4b: the sides' pockets, about (v10: 13 x 21)
C.SIDE_SEAT = (1.9, 1.25, 1.1)                         # 5b: the side tongue: thick, gap, bump (v10: 2.2, 1.1, 1.0)
DECKS = {"308-win": 3.0}                               # 6a (the others: 2 mm)
C.CHAN_D = 1.8                                         # 7b: the strip stands 0.75 mm proud: 25 % squeeze (v10: 30 %)
PARK = (0.2, 1.7)                                      # 12a: the key's slot in the toe: play per side, deep
TETHER = 3.5                                           # ... and the hole beside it
C_TPU = "#E8542F"

# the sleeve is PETG: its springs (seat tongues, cap fingers, the key's tongue) and its walls are less stiff
SOFT = C.E_PETG / C.E_PLA
_spring, _section, _set, _joint = C.spring, C.section, C.set_caliber, C.Box.joint
C.spring = lambda w, t, L, d, E=C.E_PETG: _spring(w, t, L, d, E)
C.section = lambda m, cut, at, **kw: _section(m, cut, at, wall=1.35, face=1.35) if cut == "x" else _section(m, cut, at, **kw)   # "x": the sleeve's


def set_caliber(cid):
    _set(cid)
    C.DECK = DECKS.get(cid, 2.0)
    room = C.Box().hin - C.HD - 1.0 - C.HOOK_CLR - C.GAP - C.SKIRT - 0.6
    C.HOOK = (HOOK_T, min(HOOK_H, round(room - 0.05, 1)))


C.set_caliber = set_caliber


class Box(C.Box):
    alone = False           # 8b: without the side joint

    def joint(self, clr=None):
        self.no_sides = self.alone
        out = _joint(self, C.J_CLR if clr is None else clr)
        self.no_sides = False
        return out

    def seat_frames(self):
        self.no_sides = self.alone
        out = super().seat_frames()
        self.no_sides = False
        return out

    def side_zs(self, z0, half):
        return [] if getattr(self, "no_sides", False) else super().side_zs(z0, half)

    # 4b: smaller pockets in the sides
    def pocket_cells(self):
        cells, make = super().pocket_cells()
        was, C.P_CELL = C.P_CELL, SIDE_CELL
        small = super().pocket_cells()[0]
        C.P_CELL = was
        return [c for c in cells if c[0] in ("roof", "floor")] + [c for c in small if c[0] in ("left", "right")], make

    # 3a: the bumper, in a pocket in the finger in front of the stop's bump
    def bumper(self, grow=0.0):
        yb0 = self.stop_y()[1]
        za, zb = C.STOP_Z
        return ext(rect(C.X0 - C.CLR - C.STOP_OUT + 0.1, yb0 - BUMPER[0] - grow, C.X0 + BUMPER[1] + grow, yb0), za + 1.2 - grow, zb - 0.3 + grow)

    def fin(self):
        return super().fin() - self.bumper(0.05)

    # 3b, 3c: four hooks
    def hooks(self):
        wd, x0, out, slots = C.WD, C.X0, Manifold(), Manifold()
        for w in (wd, 4 * (wd / 2 - HOOK_IN)):         # slider.py puts a hook a quarter of WD either side of the middle
            C.WD, C.X0 = w, x0 + (wd - w) / 2
            try:
                h, s = super().hooks()
            finally:
                C.WD, C.X0 = wd, x0
            out, slots = out + h, slots + s
        return out, slots

    def arm_notch(self):
        n = super().arm_notch()
        return n + n.translate((0, 0, -2 * MORE))

    # 12a: the key's parking slot in the right toe, a tether hole beside it
    def park_xy(self):
        m = 8.0
        return C.WS - 0.5 - 13.0, self.front_edge() - C.BASE_TOE + m + 1.0

    def base(self):
        x, y0 = self.park_xy()
        w, tab = C.KEY[0] / 2 + PARK[0], C.KEY[2]
        ln = C.KEY_TIP + C.KEY_IN - (self.front_edge() - tab)
        slot = ext(rect(x - w, y0 - 0.3, x + w, y0 + ln + 0.3), -PARK[1], 1)
        nail = ext(F.circle(6.0, x + w, y0 + 4.0), -PARK[1], 1)            # a fingernail lifts the key's tab
        hole = ext(F.circle(TETHER / 2, x - w - 5.0, y0 + 2.0), -9, 9)
        return super().base() - slot - nail - hole

    def parked_key(self):
        x, y0 = self.park_xy()
        k = self.key()
        b = k.bounding_box()
        return k.translate((x - self.key_x(), y0 - b[1], -PARK[1] + 0.05 - b[2]))


C.Box = Box


def turned(box, m, turn):
    """m turned with the left finger about its root (slider.Box.bent), and mirrored."""
    yc, xc = box.stop_y()[3] - C.HINGE_L / 2, C.X0 + C.HINGE_T / 2
    return both_sides(m.translate((-xc, -yc, 0)).rotate((0, 0, turn)).translate((xc, yc, 0)))


def bumper_checks(box, S, Dt, rep):
    """The bumpers: held in their pockets, sliding free, first at the groove's end, and coming out with the fingers pinched."""
    T, b = -C.open_y(), both_sides(box.bumper())
    soft = T - BUMPER[0]                               # here they touch
    hard = T - BUMPER[0] * (1 - CRUSH)
    face = (S ^ b.translate((0, -soft - 0.5, 0))).volume() / 2 / 0.45                      # mm2 per bumper that meets the sleeve
    k = [2 * E * face / BUMPER[0] for E in (12.0, 40.0)]                                   # TPU 85A, 95A in compression (assumed)
    kg = (len(C.holes()) * SB.ROUND_G[C.CID] + 150) / 1000
    e = 0.5 * kg * 0.3 ** 2 * 1000                     # N mm: the full drawer at 0.3 m/s
    pin = rep["stop"]["pinch_deg"]
    out = turned(box, box.bumper(), pin)
    r = dict(size_mm=[round(v, 2) for v in (np_size(box.bumper()))], in_drawer_mm3=ov(b, Dt), shut_mm3=ov(b, S),
             slides_mm3=max(ov(S, b.translate((0, -v, 0))) for v in [*range(0, int(soft), 5), soft - 0.1]),
             stops_mm3=ov(S, b.translate((0, -soft - 0.5, 0))), pinched_out_mm3=max(ov(S, out.translate((0, -soft - v, 0))) for v in range(0, 40, 2)),
             touches_open_mm=round(soft, 1), gives_mm=round(BUMPER[0] * CRUSH, 1), about_hard_at_mm=round(hard, 1), face_mm2_each=round(face, 1),
             peak_n_est={n: round((2 * e * q) ** 0.5) for n, q in zip(("85A", "95A"), k)}, crush_mm_est={n: round((2 * e / q) ** 0.5, 2) for n, q in zip(("85A", "95A"), k)})
    assert max(r[q] for q in ("in_drawer_mm3", "shut_mm3", "slides_mm3", "pinched_out_mm3")) < 0.02 and r["stops_mm3"] > 2, r
    return r


def np_size(m):
    b = m.bounding_box()
    return [b[k + 3] - b[k] for k in range(3)]


def deck_test(box, D, deck, rep):
    """1c: a strip of the tray along its whole length, one bump at each end, and the deck's strip."""
    fl, x = box.floor, C.X0 + 18
    keep = ext(rect(x - 11, -C.PLATE, x + 11, C.LD), -1, fl + C.HD + 0.01)
    t = D ^ keep
    d = deck ^ ext(rect(x - 10, -9, x + 10, C.LD), -1, 200)
    d = max(d.decompose(), key=lambda m: m.volume())
    r = dict(tray_mm=[round(v, 1) for v in np_size(t)], tray_g=C.grams(t, C.PLA), deck_g=C.grams(d, C.PLA), overlap_mm3=ov(t, d),
             held_mm3=ov(d.translate((0, 0, 0.8)), t), held_pushed_to_one_end_mm3=min(ov(d.translate((0, s * C.DECK_CLR, 0.8)), t) for s in (-1, 1)))
    assert C.components(t) == 1 and r["overlap_mm3"] < 0.01 and r["held_pushed_to_one_end_mm3"] > 0.3, (C.components(t), r)
    rep["deck_click_test"] = r
    return t, d


def column(box, D):
    """8b: the sleeve without the side joint, and its checks: two stand side by side, touching, and one slides out alone;
    they stack, locked, as before."""
    c = Box()
    c.alone = True
    S = c.sleeve()
    c.seat_d, c.cap_d = box.seated_d
    Sw = c.sleeve()
    c.seat_d, c.cap_d = (C.FLOOR_SEAT[2], C.SIDE_SEAT[2]), C.CAP_BUMP[0]
    Sf = c.sleeve()
    b = Sw.bounding_box()
    r = dict(width_mm=round(b[3] - b[0], 2), beside_mm3=ov(Sw, Sw.translate((C.MW, 0, 0))),
             slides_out_between_mm3=max(ov(Sw.translate((s * C.MW, 0, 0)), Sf.translate((0, -v, 0))) for s in (-1, 1) for v in range(0, 180, 10)),
             stacked_mm3=ov(Sw, Sw.translate((0, 0, c.hs))), stack_held_mm3={k: ov(Sw, Sw.translate((dx, dy, c.hs + dz))) for k, dx, dy, dz in
                                                                           (("side", 0.6, 0, 0), ("forward", 0, -0.5, 0), ("back", 0, 0.5, 0), ("up", 0, 0, 0.6))},
             drawer_mm3=ov(Sw, D), less_g=round(C.grams(box.seated, C.G.PETG) - C.grams(Sw, C.G.PETG), 1))
    assert max(r[k] for k in ("beside_mm3", "slides_out_between_mm3", "stacked_mm3", "drawer_mm3")) < 0.02 and min(r["stack_held_mm3"].values()) > 0.05, r
    assert C.components(S) == 1
    return S, r


# PrusaSlicer 2.7.2, 0.4 mm nozzle, 0.2 mm layers, no brim: (time, grams) of these parts, entered by hand. Sleeves: PETG, three
# perimeters, 10 % gyroid, 4 / 3; tray, deck, base, tests: PLA, two perimeters; front: PETG, three perimeters, 15 %, 5 / 4.
# Sliced in 9mm and .308; the others' sleeves and fronts are those of their height, their trays and decks v10's estimates.
SLICED = {
    "9mm-luger": {"sleeve": ("14h29", 130.8), "sleeve_column": ("14h08", 129.7), "front": ("1h20", 15.5), "tray": ("5h13", 53.5), "deck": ("1h12", 13.3),
                  "test_deck_click": ("1h15", 12.9), "fit_test_sleeve": ("4h24", 39.1), "fit_test_drawer": ("1h19", 12.3)},
    "308-win": {"sleeve": ("19h38", 185.8), "sleeve_column": ("18h41", 174.7), "front": ("1h57", 26.5), "tray": ("8h54", 86.4), "deck": ("1h10", 12.7),
                "test_deck_click": ("1h42", 16.2), "fit_test_sleeve": ("5h58", 54.3), "fit_test_drawer": ("1h55", 16.2)},
    "accessories": {"base": ("1h41", 23.5), "bumper": ("0h01", 0.07)},
}
HEIGHT = {"357-mag": "308-win", "22-lr": "9mm-luger", "45-acp": "9mm-luger", "38-tpc": "9mm-luger"}
CIDS = ("308-win", "9mm-luger", "357-mag", "22-lr", "45-acp", "38-tpc")


def grip(w, cas_g, click, cid):
    """The pull that opens the drawer (its click, and its weight sliding with MU) against what holds the box on its base's
    rubber feet (friction 0.8 assumed), full and empty. Estimates; the seal strip's drag comes on top (strip_drag)."""
    out, inner = {}, w["tray"] + w["deck"] + w["front"] + cas_g
    for k, n in (("full", len(C.holes())), ("empty", 0)):
        d = inner + n * SB.ROUND_G[cid]
        out[k] = dict(opens_at_n=round(click + C.MU * d * 9.81e-3, 1), feet_hold_n=round(0.8 * (d + w["sleeve"] + SLICED["accessories"]["base"][1]) * 9.81e-3, 1))
    return out


def strip_drag(rep):
    """The seal strip's drag over the first millimetres: its whole band pressed on the bore at the pressure a soft closed-cell
    sponge gives at 25 % (ASTM D1056 grade 2C1: 14 to 34 kPa), friction 0.5 assumed."""
    area = rep["strip_length_mm"] * C.FOAM[0]
    return [round(0.5 * p * 1e-3 * area) for p in (14, 34)]


def make(cid):
    """All the parts of one caliber, with every check of v10 on them."""
    C.set_caliber(cid)
    box, S, D, rep = C.build()
    cb, cl, cp, gel = SB.cassette(box, D, rep)
    Dt, deck, posts = C.hole_deck(box, D)
    C.deck_checks(box, S, Dt, deck, posts, cb + cl, SB.ROUND_G[cid], rep)
    for k in ("roof", "floor"):                        # PETG
        rep["deck"]["strength_est"][k]["sag_mm"] = round(rep["deck"]["strength_est"][k]["sag_mm"] / SOFT, 2)
    dc, sc, sy1 = C.coupons(box, S, Dt, rep)
    key = C.key_checks(box, S, Dt + deck, rep)
    for k in ("tongue_push_n_est", "tongue_buckles_n_est"):
        rep["key"][k] = round(rep["key"][k] * SOFT, 1)
    rep["bumper"] = bumper_checks(box, S, Dt, rep)
    tt, td = deck_test(box, Dt, deck, rep)
    Sc, rep["column"] = column(box, Dt + deck)
    pk, base = box.parked_key(), box.base()
    legs = ov(pk, base)                                # the key's two bumps press on the slot's sides
    lift = pk.bounding_box()[5]
    rep["key_parking"] = dict(bumps_press_mm3=legs, top_over_base_mm=round(lift, 2),
                              drawer_above_mm3=max(ov(pk, (box.front + Dt).translate((0, -v, 0))) for v in range(0, 140, 5)),
                              box_mm3=ov(pk, box.seated), floor_under_mm=round(C.BASE_T - PARK[1] - C.BASE_FOOT[1], 2))
    assert 0 < legs < 1 and rep["key_parking"]["drawer_above_mm3"] == 0 and rep["key_parking"]["box_mm3"] == 0, rep["key_parking"]
    own, tall = SLICED.get(cid, {}), SLICED[HEIGHT.get(cid, cid)]
    w = dict(sleeve=tall["sleeve"][1], front=tall["front"][1], tray=own.get("tray", SB.sliced(cid, "drawer"))[1], deck=own.get("deck", SB.sliced(cid, "deck"))[1])
    rep["base"] = C.base_checks(box, S, Dt + deck, [w["tray"] + w["deck"]], w["sleeve"], w["front"], SB.ROUND_G[cid])[1]
    rep["slides_on_shelf"] = grip(w, gel + SB.sliced(cid, "cassette")[1] + SB.sliced(cid, "cassette-lid")[1], rep["click"]["pull_out_force_n_est"], cid)
    rep["slides_on_shelf"]["strip_drag_n"] = strip_drag(rep)
    p = dict(sleeve=C.stand_pose(S, box.ls), sleeve_column=C.stand_pose(Sc, box.ls), tray=Dt, hole_deck=deck, sealing_front=C.front_print(box.front),
             silica_cassette=cp, bumper=box.bumper().rotate((0, 90, 0)), test_deck_click_tray=tt, test_deck_click_deck=td, fit_test_drawer=dc,
             fit_test_sleeve=C.stand_pose(sc, sy1))
    cup, back = box.seal_cup()
    p["seal_test_cup"] = C.stand_pose(cup, back)                                        # on its back, the mouth up
    return box, p, dict(cl=cl, key=key, base=base, S=S, Dt=Dt, deck=deck, rounds=F.stand_in_rounds(C.CAL, C.holes(), box.rounds_z())), rep


def one(cid):
    box, p, x, rep = make(cid)
    out = HERE / "models" / cid
    for n, m in p.items():
        save(m, out / f"{cid}_{n.replace('_', '-')}.stl")
    save(x["cl"], out / f"{cid}_silica-cassette-lid.stl", flip_it=True)
    if cid == C.REF_CID:
        save(x["base"], HERE / "models" / "base.stl")
        save(x["key"], HERE / "models" / "key.stl")
    keep = ("click", "seat", "cap_click", "stop", "bumper", "deck", "deck_click_test", "column", "key", "key_parking", "base", "slides_on_shelf", "module", "hook_arm_strain_pct",
            "hook_toward_release_25n_mm", "barb_catch_mm", "foam_reach_mm", "foam_squeeze_pct", "strip_length_mm", "arms", "layout")
    r = {k: rep[k] for k in keep}
    r["hook_mm"], r["pockets"] = list(C.HOOK), box.n_pockets
    return cid, r


def wall(which):
    """Walls of P11 boxes, joined, built box by box (slider.wall_checks)."""
    cid = which
    C.set_caliber(cid)
    box = C.build()[0]
    return cid, C.wall_checks({cid: (box.seated, box.flush, box.front)}, [(cid, i * C.MW, k * box.hs) for k in range(2) for i in range(2)])


def main():
    from concurrent.futures import ProcessPoolExecutor
    with ProcessPoolExecutor(4) as ex:
        walls = ex.map(wall, ("9mm-luger", "308-win"))
        out = dict(ex.map(one, CIDS))
        out["walls"] = {c: {k: v for k, v in r.items() if k != "boxes"} for c, r in walls}
    (HERE / "checks.json").write_text(json.dumps(out, indent=1) + "\n")
    for c in CIDS:
        r = out[c]
        print(c, r["click"]["pull_out_force_n_est"], r["hook_mm"], r["seat"]["side"]["push_seated_n_est"], r["bumper"]["peak_n_est"], r["deck"]["strength_est"])


if __name__ == "__main__":
    main()
