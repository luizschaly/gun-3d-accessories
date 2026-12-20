"""Prototype C4: C3's snap lock (B) and front service (D) on one box, in a half-height and a full-height caliber, and the
C3 joint checked between real boxes of both heights.

    cd products/cartridge-slider
    python3 generator/build_c4.py

The box is C3's: the same joint on all four faces, the sealing front with A's centre click. On it:
  B  the snap lock: a spring strip in the face's bottom edge drops its tooth into a hole in a sill under the face;
  D  front service: two arms behind the drawer carry a narrower silica cassette, which comes out with the drawer.
Nothing new is invented: every dimension is C3's (see build_c3.py), only combined, and built for 9mm Luger (a
half-height box, 39.35 mm) and .308 Winchester (a full-height box, 78.7 mm). The current calibers are all one or the
other: .45 ACP, .38 TPC and .22 LR are half-height like 9mm, .357 Magnum full-height like .308.

C3 checked its side joint against a synthetic full-height block. C4 checks walls of real boxes, each with its front
on: a mixed wall (a .308 beside two 9mm boxes, and the other way round, with 9mm boxes on a .308 and a .308 on 9mm
boxes), and a 2 x 2 wall of each caliber. Each box slides on from the front without touching the boxes already there,
and once the wall is built every box is held sideways, up, down and back.

Writes prototype/c4/ (not part of tools/build_all.py: an iteration is a snapshot).
"""
import json
import posixpath
import subprocess
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import build as SB                                                   # noqa: E402
import build_c3 as B3                                                # noqa: E402
import slider as C                                                   # noqa: E402
from slider import F, G, PLA, add, ext, grams, rect, save            # noqa: E402

OUT = C.PROD / "prototype" / "c4"
CALS = ("9mm-luger", "308-win")
FOLDER = "lock-service"
P, J = B3.P, B3.J


def use(cid):
    C.set_caliber(cid)
    C.BAY = SB.SILICA_T + SB.SILICA_CLR


def build_cal(cid):
    """One caliber's box: C3-B's sleeve (sill and lock hole) and front (arm and strip), C3-D's drawer (carrier arms)
    and cassette; with C3's checks for both, and the drawer's droop with the cassette on it."""
    use(cid)
    b = B3.C3Box()
    b.lock = True
    S = b.sleeve()
    arms, slots, fp = B3.carrier(b)
    D = b.drawer() + arms - slots - B3.groove_ext(b)
    cas, lid, cas_print, gel = B3.cassette_d(b, fp)
    plain = B3.C3Box()                                  # the product's cassette in the same box: its silica, to compare
    *_, gel_product = SB.silica_cassette(plain, plain.sleeve(), plain.drawer(), {})
    front, strip, r = B3.seal(b, S, D, D)
    B3.click_checks(b, S, D, front, r)
    B3.latch_checks(b, S, r)
    B3.cassette_checks(b, S, D, cas, lid, cas_print, fp, gel, gel_product, r)
    r["droop_deg_and_front_drop_mm"] = B3.droop(b, S, D + cas + lid, C.open_y())
    r["droop_without_cassette"] = B3.droop(b, S, D, C.open_y())
    _, _, zs = B3.joint(b.hs, b.ls)
    r["side_joint_z_mm"] = [round(z, 2) for z in zs]
    bb = S.bounding_box()
    r["module"].update(width_mm=round(bb[3] - bb[0] - J[0], 3), height_mm=round(bb[5] - bb[2] - J[0], 3),
                       height_factor="1" if b.module_h == 0 else f"1/{2 ** b.module_h}")
    assert abs(r["module"]["width_mm"] - P) < 1e-3 and abs(r["module"]["height_mm"] - b.hs) < 1e-3, r["module"]
    return dict(cid=cid, box=b, S=S, D=D, front=front, strip=strip, cas=cas, lid=lid, cas_print=cas_print, arms=arms,
                gel=gel, hs=b.hs, rep=r)


# ---------------------------------------------------------------- walls of real boxes
# Each wall: its boxes (caliber, column, height) in the order they go on. A box slides on from the front onto the box
# below and the one to its left (its floor and left channels take their rails, the channels closed at the front), so a
# box goes on before the box to its right and the one above it.
WALLS = {
    "mixed": ("A .308 with two 9mm boxes stacked to its right; on top, two 9mm boxes on the .308 and a .308 on the 9mm "
              "pair, beside them", [("308-win", 0, 0), ("9mm-luger", 1, 0), ("9mm-luger", 1, 1), ("9mm-luger", 0, 2),
                                   ("9mm-luger", 0, 3), ("308-win", 1, 2)]),
    "9mm_2x2": ("Four 9mm boxes", [("9mm-luger", 0, 0), ("9mm-luger", 1, 0), ("9mm-luger", 0, 1), ("9mm-luger", 1, 1)]),
    "308_2x2": ("Four .308 boxes", [("308-win", 0, 0), ("308-win", 1, 0), ("308-win", 0, 2), ("308-win", 1, 2)]),
}
HALF = None                                                  # the half-height step: set from the 9mm box


def wall_boxes(wall):
    """(caliber, x, z) for each box of a wall: z counts half-height steps."""
    return [(cid, col * P, k * HALF) for cid, col, k in WALLS[wall][1]]


def wall_checks(units, wall):
    """Build the wall box by box: each slides on from the front (its whole travel, 5 mm steps) touching none of the boxes
    already there. Then, with every box on: each one moved 0.5 mm sideways, up, down or back hits another (held); only the
    last one on can come forward."""
    placed, out = [], []
    ls = next(iter(units.values()))["box"].ls
    travel = ls + C.POCKET + 10
    for cid, x, z in wall_boxes(wall):
        u = units[cid]["unit"].translate((x, 0, z))
        rest = add(placed) if placed else None
        out.append(dict(box=f"{cid} at x {x:.2f}, z {z:.2f}", slide_on_mm3=B3.sweep(rest, u, (0, -1, 0), travel) if rest else 0.0))
        placed.append(u)
    for i, (u, o) in enumerate(zip(placed, out)):
        others = add(placed[:i] + placed[i + 1:])
        o["held_mm3"] = {k: B3.ov(others, u.translate(v)) for k, v in (("right", (0.5, 0, 0)), ("left", (-0.5, 0, 0)), ("up", (0, 0, 0.5)),
                                                                        ("down", (0, 0, -0.5)), ("back", (0, 0.5, 0)))}
        o["forward_mm3"] = B3.ov(others, u.translate((0, -0.5, 0)))
    r = {"description": WALLS[wall][0], "boxes": out, "overlap_mm3": max(B3.ov(a, b) for i, a in enumerate(placed) for b in placed[i + 1:])}
    r["slide_on_max_mm3"] = max(o["slide_on_mm3"] for o in out)
    # the first box on (bottom left) is the wall's anchor: the boxes on it and beside it can't go further back than it,
    # but nothing in the joint stops it going back (its rails' fronts are what hold the others): a shelf's back does
    r["held_min_mm3"] = min(min(v for k, v in o["held_mm3"].items() if not (i == 0 and k == "back")) for i, o in enumerate(out))
    r["anchor_back_mm3"] = out[0]["held_mm3"]["back"]
    assert r["overlap_mm3"] < 0.01 and r["slide_on_max_mm3"] < 0.01, (wall, r)
    assert r["held_min_mm3"] > 0.5 and r["anchor_back_mm3"] < 0.01, (wall, r)
    assert out[-1]["forward_mm3"] < 0.01 and min(o["forward_mm3"] for o in out[:-1]) > 0.5, (wall, r)
    return r


def side_joints(units):
    """Where the side rails and channels sit, from each box's floor and in the wall (z of the wall's boxes added)."""
    return {cid: u["rep"]["side_joint_z_mm"] for cid, u in units.items()}


def build():
    global HALF
    units = {cid: build_cal(cid) for cid in CALS}
    HALF = units["9mm-luger"]["hs"]
    assert abs(units["308-win"]["hs"] - 2 * HALF) < 1e-9
    for u in units.values():
        u["unit"] = u["S"] + u["front"]
    rep = {cid: u["rep"] for cid, u in units.items()}
    rep["walls"] = {w: wall_checks(units, w) for w in WALLS}
    rep["side_joint_z_mm"] = side_joints(units)
    return units, rep


# ---------------------------------------------------------------- files, views, animations
# PrusaSlicer 2.7.2 estimates (0.4 mm nozzle, 0.2 mm layers, 3 perimeters, 15 % gyroid; PLA, the cassette PETG), filled in
# by hand. The 9mm drawer, front and cassette are C3-D's drawer, C3-B's front and C3-D's cassette, unchanged.
# The v6 .308 sleeve, sliced the same way: 17h04, 170.1 g; its drawer 17h25, 188.5 g. PrusaSlicer warns about the
# stability of the fronts, the .308 drawer and the .308 cassette (tall and thin standing up): print them a little slower.
SLICED = {"9mm-luger": {"sleeve": ("13h16", 137.4), "drawer": ("9h16", 101.6), "front": ("1h16", 14.5), "cassette": ("1h09", 7.6), "lid": ("0h08", 1.3)},
          "308-win": {"sleeve": ("17h36", 188.9), "drawer": ("17h28", 189.7), "front": ("1h58", 25.2), "cassette": ("2h12", 17.4),
                      "lid": ("0h08", 1.3)}}
PROD_REL = "../../../../models/v6/{cid}/"


def files_of(cid):
    st = f"{cid}_c4"
    a = "_assembly/" + st
    return dict(sleeve=f"{st}_sleeve.stl", drawer=f"{st}_drawer.stl", front=f"{a}_front.stl", front_print=f"{st}_front.stl",
                body=f"{a}_front-body.stl", latch=f"{a}_latch.stl", sill=f"{a}_sill.stl", carrier=f"{a}_carrier.stl",
                cas=f"{a}_silica-cassette.stl", cas_print=f"{st}_silica-cassette.stl", lid=f"{st}_silica-cassette-lid.stl",
                rounds=f"{cid}_rounds.stl", arm=f"{a}_click-arm.stl", groove=f"{a}_click-groove.stl", rails=f"{a}_rails.stl",
                chans=f"{a}_channels.stl", strip=PROD_REL.format(cid=cid) + f"_assembly/{cid}_foam-strip.stl")


def ref(here, cid, key):
    """A file of caliber cid's model, from the model folder of caliber here."""
    f = files_of(cid)[key]
    return f if here == cid else posixpath.normpath(f"../../{cid}/{FOLDER}/{f}")


def save_cal(u):
    """Writes one caliber's files; returns where the viewer puts them (the files are saved rested)."""
    cid = u["cid"]
    use(cid)
    b, S = u["box"], u["S"]
    fl, hs, ls = b.floor, b.hs, b.ls
    d = OUT / cid / FOLDER
    for f in d.rglob("*.stl") if d.exists() else []:
        f.unlink()
    fs = {k: d / v for k, v in files_of(cid).items() if not v.startswith("..")}
    save(C.stand_pose(S, ls), fs["sleeve"])
    save(u["D"], fs["drawer"])
    save(C.front_print(u["front"]), fs["front_print"])
    save(u["front"], fs["front"], rest=False)
    b.flexed = False
    save(u["front"] - b.latch(), fs["body"], rest=False)
    save(b.latch(), fs["latch"], rest=False)
    xc = C.WS / 2
    save(S ^ ext(rect(xc - 20, -C.POCKET - C.FACE_T - 0.1, xc + 20, -C.POCKET + 1.5), -0.1, fl), fs["sill"], rest=False)
    save(u["arms"], fs["carrier"])
    save(u["cas_print"], fs["cas_print"])
    save(u["cas"], fs["cas"])
    save(u["lid"], fs["lid"], flip_it=True)
    save(F.stand_in_rounds(C.CAL, C.holes(), 0.0), fs["rounds"])
    save(b.arm(), fs["arm"], rest=False)
    _, _, _, yb, _ = b.arm_y()
    save(S ^ ext(rect(xc - B3.ARM[0] / 2 - 3, yb - 4, xc + B3.ARM[0] / 2 + 3, yb + 4), b.zr() - 0.01, hs + 0.01), fs["groove"], rest=False)
    rails, chans, _ = B3.joint(hs, ls)
    save(rails, fs["rails"], rest=False)
    save(S ^ add([ext(rect(q[0] - 0.6, q[1], q[3] + 0.6, q[4]), q[2] - 0.6, q[5] + 0.6) for q in (c.bounding_box() for c in chans.decompose())]),
         fs["chans"], rest=False)
    return dict(sl_y=round(S.bounding_box()[1], 2), d_z=round(u["D"].bounding_box()[2], 2), rz=round(b.rounds_z(), 2), fl=fl, hs=hs,
                cas_z=round(u["cas"].bounding_box()[2], 2), lid_z=round(u["lid"].bounding_box()[2], 2), zc=(fl + hs) / 2)


def it(file, name, color, at=(0, 0, 0), role="part", **kw):
    return {"file": file, "name": name, "color": color, "at": [round(v, 2) for v in at], "role": role, **kw}


def box_items(here, cid, pos, x=0.0, z=0.0, dy=0.0, rounds=False, lift=0.0, cdy=None):
    """A whole box of caliber cid at (x, z), its drawer out by dy (the cassette by cdy, lifted by lift)."""
    q = pos[cid]
    cdy = dy if cdy is None else cdy
    col = next(c["color"] for c in C.CI_CALS if c["id"] == cid)
    r = lambda k: ref(here, cid, k)
    out = [it(r("sleeve"), "Sleeve", C.C_SLEEVE, (x, q["sl_y"], z), stand=True),
           it(r("drawer"), "Drawer", col, (x, dy, z + q["d_z"])),
           it(r("front"), "Sealing front", C.C_FRONT, (x, dy, z)),
           it(r("strip"), "Foam strip (bought)", C.C_STRIP, (x, dy, z), "accessory"),
           it(r("cas"), "Silica cassette", B3.C_CAS_D, (x, cdy, z + q["cas_z"] + lift), "accessory"),
           it(r("lid"), "Silica cassette lid", SB.C_LID, (x, cdy, z + q["lid_z"] + lift), "accessory", flip=True)]
    if rounds:
        out.append(it(r("rounds"), "Rounds (stand-ins)", C.C_ROUND, (x, dy, z + q["rz"]), "rounds"))
    return out


def sliced(cid):
    parts = SLICED[cid]
    if any(v is None for v in parts.values()):
        return "not sliced yet"
    box = [parts[k] for k in ("sleeve", "drawer", "front")]
    mins = sum(int(t.split("h")[0]) * 60 + int(t.split("h")[1]) for t, _ in box)
    g = round(sum(v for _, v in box), 1)
    return (f"about {mins // 60}h{mins % 60:02d}, {g:g} g PLA: sleeve {parts['sleeve'][0]}, {parts['sleeve'][1]:g} g standing on its closed end; "
            f"drawer {parts['drawer'][0]}, {parts['drawer'][1]:g} g flat; front {parts['front'][0]}, {parts['front'][1]:g} g face down; "
            f"cassette {parts['cassette'][0]}, {parts['cassette'][1]:g} g and lid {parts['lid'][0]}, {parts['lid'][1]:g} g PETG "
            "(slicer estimates, 0.4 mm nozzle)")


def specs(cid, units, rep):
    u, r = units[cid], rep[cid]
    use(cid)
    box, c = r["module"]["box_mm"], r["click"]
    other = "308-win" if cid == "9mm-luger" else "9mm-luger"
    wm = rep["walls"]["mixed"]
    return {
        "Holds": (f"50 rounds of {C.INS['name']} ({C.layout_text()}) and a silica cassette with {r['silica_g']:g} g of silica gel "
                  f"(the product's cassette: {r['silica_g_product']:g} g)"),
        "Box": (f"{box[0]} × {box[1]} × {box[2]} mm with the rails; the module is {P:.2f} wide and {u['hs']:g} tall "
                f"({r['module']['height_factor']} of the full 78.7)"),
        "Stacking joint": (f"C3's: one {J[0]:g} mm dovetail on all four faces; two rails on the roof, "
                           f"{len(r['side_joint_z_mm'])} on the right side at {', '.join(f'{z:g}' for z in r['side_joint_z_mm'])} mm, channels to match "
                           f"in the floor and the left side. Checked with real boxes: a wall of four {C.INS['name']} boxes and a mixed wall "
                           f"of 9mm and .308 boxes go together touching nothing and hold every box sideways, up and down "
                           f"(at least {wm['held_min_mm3']:g} mm³ of overlap 0.5 mm off)"),
        "Holds shut": (f"C3-A's centre click: a {B3.ARM[0]:g} × {B3.ARM[1]:g} mm spring arm on the front, its bump in a groove across the "
                       f"roof; about {c['pull_out_force_n_est']:g} N to pull out (an estimate)"),
        "Lock": (f"C3-B's: a {B3.STRIP[0]:g} × {B3.STRIP[1]:g} mm spring strip in the face's bottom edge drops its {B3.TOOTH[0]:g} mm tooth "
                 f"{B3.TOOTH[1]:g} mm into a hole in the sill under the face. It locks by itself as the drawer shuts; lift the strip's free end "
                 f"{r['strip_end_lift_mm']:g} mm with a thumbnail to open"),
        "Silica": (f"C3-D's: the cassette ({r['cassette_footprint_mm'][0]:g} mm wide) rides on two arms behind the drawer, a rib down each "
                   f"end in a slot in each arm. It comes out with the drawer and lifts off; the box stays in the wall"),
        "Open drawer": (f"the cassette on its back keeps the drawer level: it tips {r['droop_deg_and_front_drop_mm'][0]:g}° when open, "
                        f"{r['droop_without_cassette'][0]:g}° without the cassette"),
        "Print": sliced(cid),
        "Weight": f"sleeve {r['sleeve_g']:g} g, drawer {r['drawer_g']:g} g, front {r['front_g']:g} g PLA, solid (the slicer's grams are lower)",
    }


def open_animation(cid, pos, rep):
    S_ = C.S_
    use(cid)
    q, r = pos[cid], rep[cid]
    f = files_of(cid)
    oy, full = C.open_y(), B3.d_full()
    lift_c = round(C.HD + 8)
    col = next(c["color"] for c in C.CI_CALS if c["id"] == cid)
    G_ = {"sleeve": {"alpha": 0.3}}
    zc = q["zc"]
    items = [C.A_item("sleeve", f["sleeve"], "Sleeve", C.C_SLEEVE, (0, q["sl_y"], 0), stand=True),
             C.A_item("drawer", f["drawer"], "Drawer", col, (0, 0, q["d_z"]), ["drawer"]),
             C.A_item("rounds", f["rounds"], "Rounds", C.C_ROUND, (0, 0, q["rz"]), ["drawer"]),
             C.A_item("front", f["body"], "Sealing front", C.C_FRONT, (0, 0, 0), ["drawer"]),
             C.A_item("strip", f["strip"], "Foam strip", C.C_STRIP, (0, 0, 0), ["drawer"]),
             C.A_item("latch", f["latch"], "Lock strip", B3.C_LATCH, (0, 0, 0), ["drawer", "latch"]),
             C.A_item("sill", f["sill"], "Sill", C.C_SLEEVE, (0, 0, 0), ["lockzone"], overlay=True),
             C.A_item("arm", f["arm"], "Click arm", C.C_FRONT, (0, 0, 0), ["drawer", "click"], overlay=True),
             C.A_item("groove", f["groove"], "Roof groove", C.C_SLEEVE, (0, 0, 0), ["click"], overlay=True),
             C.A_item("cas", f["cas"], "Silica cassette", B3.C_CAS_D, (0, 0, q["cas_z"]), ["drawer", "cassette"]),
             C.A_item("caslid", f["lid"], "Silica cassette lid", SB.C_LID, (0, 0, q["lid_z"]), ["drawer", "cassette"], flip=True),
             C.A_item("carrier", f["carrier"], "Carrier arms", col, (0, 0, q["fl"]), ["drawer", "carry"], overlay=True),
             C.arrow("pull", (0, -30, 0), (C.WS / 2, -C.POCKET - C.FACE_T - 3, zc), ["drawer"]),
             C.arrow("push", (0, 30, 0), (C.WS / 2, -C.POCKET - C.FACE_T - 35, zc), ["drawer"])]
    lift = B3.TOOTH[1] + 0.2
    steps = [
        S_("Shut and locked: the strip in the bottom edge of the face has dropped its tooth into a hole in the sill under the face; "
           "the centre click's bump sits in its roof groove.", {"latch": {"hl": 1}, "lockzone": {"hl": 1}}, 0.8, 3.0),
        S_(f"To open, lift the strip's free end ({r['strip_end_lift_mm']:g} mm) with a thumbnail under its chamfered corner…",
           {"latch": {"move": [0, 0, lift], "hl": 1}}, 0.8, 1.6),
        S_("…and pull by the finger pull: the click lets go.", {**G_, "drawer": {"move": [0, -4, 0]}, "pull": {}, "click": {"hl": 1}}, 1.0, 1.0),
        S_("Let go of the strip; the drawer slides out with the silica cassette on its back.",
           {**G_, "latch": {"move": [0, 0, -lift]}, "drawer": {"move": [0, oy + 4, 0]}, "pull": {}, "cassette": {"hl": 1}}, 2.4, 0.6),
        S_(f"Open: {C.rows_out(oy)} of the {C.NROWS} rows are out. The cassette at the back keeps the drawer level "
           f"({r['droop_deg_and_front_drop_mm'][0]:g}° of tip instead of {r['droop_without_cassette'][0]:g}°).", {"sleeve": {"alpha": 1}}, 0.6, 2.8),
        S_("To change the silica, keep pulling: the drawer comes all the way out with the cassette.",
           {**G_, "drawer": {"move": [0, full - oy, 0]}, "pull": {}, "cassette": {"hl": 1}}, 1.4, 0.6),
        S_("Lift the cassette straight up off its arms, recharge it and drop it back the same way. The box stays in the wall.",
           {"sleeve": {"alpha": 1}, "cassette": {"move": [0, 0, lift_c], "hl": 1}, "carry": {"hl": 1}}, 1.2, 2.6),
        S_("Back on, and back in…", {**G_, "cassette": {"move": [0, 0, -lift_c]}, "drawer": {"move": [0, oy - full, 0]}, "push": {}}, 1.6, 0.3),
        S_("…push it home…", {**G_, "drawer": {"move": [0, -oy - 2.6, 0]}, "push": {}}, 2.2, 0.2),
        S_("…the sill's edge meets the tooth's 45° back and lifts it…", {**G_, "drawer": {"move": [0, 1.4, 0]}, "latch": {"move": [0, 0, lift], "hl": 1}, "push": {}}, 0.6, 0.6),
        S_("…and it drops into the hole as the face meets the sleeve: clicked and locked.",
           {**G_, "drawer": {"move": [0, 1.2, 0]}, "latch": {"move": [0, 0, -lift], "hl": 1}, "click": {"hl": 1}}, 0.6, 2.2),
        S_("Locked.", {"sleeve": {"alpha": 1}}, 0.6, 1.2)]
    return {"name": "Unlock, open, change the silica", "description": "From the front only.", "items": items, "steps": steps}


def wall_animation(here, pos, rep):
    """The mixed wall, box by box: each slides on from the front onto the box below and the one to its left."""
    S_ = C.S_
    far = 200.0
    items = []
    boxes = wall_boxes("mixed")
    for n, (cid, x, z) in enumerate(boxes):
        q = pos[cid]
        col = next(c["color"] for c in C.CI_CALS if c["id"] == cid)
        r = lambda k: ref(here, cid, k)
        g = [f"b{n}"]
        y0 = 0 if n == 0 else -far
        items += [C.A_item(f"s{n}", r("sleeve"), "Sleeve", C.C_SLEEVE, (x, q["sl_y"] + y0, z), g, stand=True),
                  C.A_item(f"d{n}", r("drawer"), "Drawer", col, (x, y0, z + q["d_z"]), g),
                  C.A_item(f"f{n}", r("front"), "Sealing front", C.C_FRONT, (x, y0, z), g),
                  C.A_item(f"r{n}", r("rails"), "Rails", C.C_SLEEVE, (x, y0, z), g + ["rails"], overlay=True),
                  C.A_item(f"c{n}", r("chans"), "Channels", C.C_SLEEVE, (x, y0, z), g + ["chans"], overlay=True)]
    zs = rep["side_joint_z_mm"]
    h = pos["9mm-luger"]["hs"]
    hl = {"rails": {"hl": 1}}
    steps = [
        S_(f"A .308 box (full height, {2 * h:g} mm) is the first. Its right side has two rails, at {zs['308-win'][0]:g} and "
           f"{zs['308-win'][1]:g} mm: the middle of each half-height step. A 9mm box ({h:g} mm) has one, at {zs['9mm-luger'][0]:g}.",
           {"rails": {"hl": 1}, "chans": {"hl": 1}}, 0.6, 3.4),
        S_("A 9mm box slides on beside it from the front: its left channel takes the .308's lower rail…", {"b1": {"move": [0, far, 0]}, **hl}, 2.4, 0.6),
        S_(f"…and a second 9mm box goes on top of it: its channel ({h:g} + {zs['9mm-luger'][0]:g} mm up) takes the .308's upper rail.",
           {"b2": {"move": [0, far, 0]}, **hl}, 2.4, 1.2),
        S_("Two 9mm boxes go on the .308: the roof rails are the same on every box…", {"b3": {"move": [0, far, 0]}, **hl}, 2.4, 0.4),
        S_("…", {"b4": {"move": [0, far, 0]}, **hl}, 2.4, 0.4),
        S_("…and a .308 goes on the two 9mm boxes, its two left channels on the two 9mm boxes' rails beside it.",
           {"b5": {"move": [0, far, 0]}, **hl}, 2.4, 1.6),
        S_("Every box is held sideways, up and down, and can't go further back than the boxes under it and to its left. Only the "
           "last one on (top right) comes forward: take a wall apart from the top right. Stand it against a shelf's back: nothing "
           "stops the first box going back.", {}, 0.4, 3.6)]
    return {"name": "Building a mixed wall", "description": "9mm (half height) and .308 (full height) boxes in one wall.", "items": items, "steps": steps}


def write(units, rep):
    pos = {cid: save_cal(u) for cid, u in units.items()}
    for cid, u in units.items():
        use(cid)
        q = pos[cid]
        oy, full = C.open_y(), B3.d_full()
        lift_c = round(C.HD + 8)
        f = files_of(cid)
        hs = q["hs"]
        own = lambda **kw: box_items(cid, cid, pos, rounds=True, **kw)
        wall = []
        k = 1 if cid == "9mm-luger" else 2
        for n, (xx, zz) in enumerate(((0, 0), (P, 0), (0, k * HALF), (P, k * HALF))):
            wall += box_items(cid, cid, pos, xx, zz, oy if n == 3 else 0.0)
        mixed = []
        for n, (c2, xx, zz) in enumerate(wall_boxes("mixed")):
            mixed += box_items(cid, c2, pos, xx, zz, oy if n == 2 else 0.0)
        views = {
            "shut": {"name": "Shut", "description": "Drawer shut, locked and sealed; rounds and the silica cassette inside.", "items": own()},
            "open": {"name": "Drawer open", "description": "Unlocked and pulled out by the front, 30 mm left in the sleeve: the silica cassette comes with it.",
                     "items": own(dy=oy)},
            "service": {"name": "Changing the silica", "description": "Drawer all the way out: the cassette lifts off its arms.",
                        "items": own(dy=full, lift=lift_c)},
            "mixed": {"name": "Mixed wall", "description": ".308 and 9mm boxes in one wall: a .308 beside two 9mm boxes, two 9mm boxes "
                                                           "on the .308 and a .308 on two 9mm boxes. One 9mm drawer open.", "items": mixed},
            "wall": {"name": f"Wall of 4 ({C.INS['name']})", "description": "Four boxes joined top, bottom and sides; the top right drawer open.",
                     "items": wall},
        }
        parts = [{"file": f["sleeve"], "name": "Sleeve (prints standing on its closed end)", "color": C.C_SLEEVE},
                 {"file": f["drawer"], "name": "Drawer with the carrier arms (prints flat)", "color": C.C_DRAWER},
                 {"file": f["front_print"], "name": "Sealing front with the click arm and lock strip (prints face down)", "color": C.C_FRONT},
                 {"file": f["cas_print"], "name": "Silica cassette, with ribs (PETG)", "color": B3.C_CAS_D},
                 {"file": f["lid"], "name": "Silica cassette lid (PETG)", "color": SB.C_LID}]
        meta = {"code": "C4", "name": f"Lock + front service, {C.INS['name']}", "status": "concept",
                "summary": ("C3-B's snap lock and C3-D's front service on one box: the drawer locks by itself when it shuts, and its silica "
                            "cassette comes out with it, all from the front. " + ("A half-height box." if hs < 50 else "A full-height box.")
                            + " Its side rails are checked against real boxes of the other height."),
                "specs": specs(cid, units, rep), "caliber": cid, "parts": parts, "views": views,
                "roles": {"part": "Box", "rounds": "Rounds (stand-ins)", "accessory": "Silica cassette and foam strip"},
                "animations": {"open": open_animation(cid, pos, rep), "wall": wall_animation(cid, pos, rep)}}
        d = OUT / cid / FOLDER
        thumb = d / "renders" / f"{cid}_c4_thumb.jpg"
        if thumb.exists():
            meta["thumbnail"] = f"renders/{thumb.name}"
        (d / "model.json").write_text(json.dumps(meta, indent=1, ensure_ascii=False) + "\n")
    (OUT / "checks.json").write_text(json.dumps(rep, indent=1) + "\n")


def main():
    units, rep = build()
    write(units, rep)
    print(json.dumps({k: {kk: v for kk, v in rep["walls"][k].items() if kk != "boxes"} for k in WALLS}))
    print(json.dumps(rep["side_joint_z_mm"]))
    subprocess.run([sys.executable, str(C.ROOT / "tools" / "viewer_meshes.py")], check=True, cwd=C.ROOT)


if __name__ == "__main__":
    main()
