"""Build the current models (v10) from config.json and write them to models/v10/, then update config.json.

    cd products/cartridge-inserts
    pip install -r generator/requirements.txt
    python3 generator/build.py                 # every caliber
    python3 generator/build.py 9mm-luger       # one or more calibers

Then generator/split.py adds the split trays. It finishes by refreshing the viewer's small copies of the models
(tools/viewer_meshes.py at the repository root).

Inputs: each caliber's name, label, colour and cartridge sizes from ../../calibers.json (the repository root), and its
capacity from config.json (versions.v10.calibers[]). Everything else is computed here. Outputs: per caliber one tray, one centre cassette and lid and one rail
column part (two per layer), and the computed fields of the caliber's config entry. Fields the build doesn't compute
(colour, print estimates from the slicer, ...) are left as they are.

Per layer: a tray, then the supports standing on it that carry the next tray: a silica cassette in the caliber band
between the finger notches, the full gap tall, and a rail column pair on each end band (prototype K2-B of the foam
inserts). The centre cassette locates in a 0.8 mm pocket and carries the tray above on its solid end blocks; a rail
column pair stands on the end band's two pins (sockets in its feet): a hexagonal column over each pin, the full gap
tall, and a 2 mm rail along the deck that ties the two columns, so the part can't tip. Pins on top of both drop into
blind holes under the tray above. The same rail column file goes at both ends. The lid is exported plate-down, the way
it prints.
"""
import json
import math
import sys
import time
from pathlib import Path

from manifold3d import CrossSection, JoinType, Manifold

import layout as LAY
from geometry import (W, L, PLA, PETG, add, rrect, circle, ext, prism, cut_from_top, to_mesh, grams, drop, flip, hexagon,
                      caliber, make_tray_body, hole_disks, cassette, refresh_viewer)

REPO = Path(__file__).resolve().parent.parent          # the product folder, products/cartridge-inserts
ROOT = REPO.parent.parent
sys.path.insert(0, str(ROOT / "tools"))
import configpack as CP                                # noqa: E402  (reads and writes config.json)
CALIBERS = {c["id"]: c for c in json.loads((ROOT / "calibers.json").read_text())["calibers"]}
VERSION = "v10"
PIN_H = 2.4                  # support pins stand this far above the supports (into the tray above)
BL = 6.0                     # cassette end-block length
POCKET_D, POCKET_CLR = 0.8, 0.25   # centre cassette pocket in the tray: depth, clearance per side
TEXT_D = 0.4                 # caliber name engraved into the pocket floor
DECK = {"308-win": 1.6, "357-mag": 1.6, "22-lr": 1.6}   # deck over the core pockets (default 2.4)
WALL_CAP = {"308-win": 1.8}  # walls between holes grow up to this (default 2.4)
END_Y1 = {"9mm-luger": 11.4, "38-tpc": 11.4}            # end band depth kept from v6-v7 (otherwise from the holes)
C_CAS, C_LID = "#E3A33B", "#C98A2A"
PIN_R, SOCKET_R = 1.55, 1.8  # rail columns: pins as the cassette's (Ø3.1); sockets over the tray's end-band pins
RAIL_T, RAIL_H = 1.2, 2.0    # the rail: 1.2 mm wide (three lines of a 0.4 mm nozzle), 2 mm tall
NOTES = {                    # caliber notes kept in config.json (and each caliber's "source" in calibers.json)
    "357-mag": "75 rounds in two blocks (40 + 35) with standard 1.0 mm clearance over the rim and 2.06 mm walls. 75 is odd, "
               "so the back block has one row fewer, spaced a little wider.",
}


def bands(d):
    """Support footprints (x0, x1, y0, y1): the caliber band in the middle and the front end band."""
    end_y1 = END_Y1.get(d.cal["id"]) or min(hole_disks(d).bounds()[1] - 0.6, 15.0)
    s = min(d.corners, key=lambda s: s.x + s.y)
    x0 = max(13.0, s.x + s.af / math.sqrt(3) + s.chamfer + 0.8)
    pb = d.notes["plate"].bounds()
    return dict(centre=(pb[0] - 2.5, pb[2] + 2.5, pb[1] - 1.4, pb[3] + 1.4), end=(x0, W - x0, 1.0, round(end_y1, 2)))


def parts(c, body=make_tray_body):
    """The parts of one layer. body(d): the tray builder (the split trays and the foam deck pass their own)."""
    cal = caliber(c)
    cid, H, P = cal["id"], cal["H"], cal["layer_pitch"]
    G = round(P - H, 2)
    d = LAY.design(cal, c["capacity"], WALL_CAP.get(cid, 2.4))
    bd = bands(d)
    ex0, ex1, ey0, ey1 = bd["end"]
    cx0, cx1, cy0, cy1 = bd["centre"]
    yc_e, yc_c = (ey0 + ey1) / 2, (cy0 + cy1) / 2
    pins_end = [(ex0 + BL / 2, yc_e), (ex1 - BL / 2, yc_e)]
    pins_cen = [(cx0 + BL / 2, yc_c), (cx1 - BL / 2, yc_c)]
    tray_pins = pins_end + [(x, L - y) for x, y in pins_end]
    deck = DECK.get(cid, 2.4)

    # tray: centre pocket with the name in its floor, core pockets stopping lower under it
    pocket2d = rrect(cx1 - cx0, cy1 - cy0, 2.0, cx0, cy0).offset(POCKET_CLR, JoinType.Round)
    d.smooth = [pocket2d.offset(1.0, JoinType.Round)]
    d.deck, d.zone, d.zone_top = deck, pocket2d.offset(1.0, JoinType.Round), H - POCKET_D - TEXT_D - 1.6
    d.extra = [cut_from_top(pocket2d, H, POCKET_D), cut_from_top(d.notes["label"], H - POCKET_D, TEXT_D)]
    tray = body(d)
    # bosses under the six support pins of the layer below, blind holes in them, pins on the end bands
    bosses = [ext(circle(3.6, x, y), 0, H - deck + 0.5) for x, y in tray_pins] + \
             [ext(circle(3.6, x, y), 0, d.zone_top + 0.5) for x, y in pins_cen]
    tray += add(bosses)
    tray -= add([ext(circle(1.85, x, y), -1, 4.0) for x, y in tray_pins + pins_cen])
    tray += add([prism(circle(1.55, x, y), H - 0.3, H + 2.2, top=("chamfer", 0.5)) for x, y in tray_pins])

    # supports (z = 0 on the deck of their tray): the centre cassette reaches POCKET_D down into the pocket
    cb, cl, _, cs = cassette((cx0, cx1, cy0, cy1), G + POCKET_D, label=cal["label"], blocks=BL)
    cb, cl = cb.translate((0, 0, -POCKET_D)), cl.translate((0, 0, -POCKET_D))
    cb += add([prism(circle(PIN_R, x, y), G - 0.01, G + PIN_H, top=("chamfer", 0.5)) for x, y in pins_cen])
    return dict(cal=cal, d=d, bd=bd, G=G, deck=deck, tray=tray, tray_pins=tray_pins, pins_cen=pins_cen,
                centre=(cb, cl, cs), rails=rail_columns(pins_end, G), back=L - ey0 - ey1)


def col_af(G):
    """Rail column size across flats: 5.6 mm (1.0 mm round the Ø3.6 socket at the flats); 6.4 mm in the 43 mm .308 gap
    (assumption: stiffer, and steadier on the bed)."""
    return 5.6 if G <= 25 else 6.4


def rail_columns(pins, G):
    """A rail column pair over the two pins of an end band, in tray coordinates (z = 0 on the deck)."""
    (xa, y), (xb, _) = sorted(pins)
    af = col_af(G)
    rail = CrossSection.square((xb - xa, RAIL_T)).translate((xa, y - RAIL_T / 2))
    m = add([ext(hexagon(af, xa, y, 0.0), 0.0, G), ext(hexagon(af, xb, y, 0.0), 0.0, G), ext(rail, 0.0, RAIL_H)])
    m -= add([ext(circle(SOCKET_R, x, y0), -1, 2.6) for x, y0 in pins])
    return m + add([prism(circle(PIN_R, x, y0), G - 0.01, G + PIN_H, top=("chamfer", 0.5)) for x, y0 in pins])


def check(p):
    """Two layers with stand-in rounds, and between them the centre cassette and lid and the rail columns at both ends:
    nothing overlaps; the rail columns are one piece; the bosses stay clear of the holes. Returns (clashes, bosses clear,
    the area where the supports' tops meet the tray above in mm², pins left out)."""
    cal, H, P = p["cal"], p["cal"]["H"], p["cal"]["layer_pitch"]
    r = cal["rim"] / 2
    rnd = add([Manifold.cylinder(cal["oal"], r, r, 32).translate((x, y, cal["floor"])) for x, y in p["d"].holes])
    cb, cl, _ = p["centre"]
    placed = [("rails", p["rails"].translate((0, 0, H))), ("rails_back", p["rails"].translate((0, p["back"], H))),
              ("centre", cb.translate((0, 0, H))), ("lid", cl.translate((0, 0, H)))]
    solids = [("tray0", p["tray"]), ("tray1", p["tray"].translate((0, 0, P))), ("rounds0", rnd), ("rounds1", rnd.translate((0, 0, P)))] + placed
    clashes = []
    for i in range(len(solids)):
        for j in range(i + 1, len(solids)):
            if solids[i][0].startswith("rounds") and solids[j][0].startswith("rounds"):
                continue
            v = (solids[i][1] ^ solids[j][1]).volume()
            if v > 0.05:
                clashes.append((solids[i][0], solids[j][0], round(v, 2)))
    if len(p["rails"].decompose()) != 1:
        clashes.append(("rails", "in pieces", 0))
    boss = add([ext(circle(4.6, x, y), 0, H) for x, y in p["tray_pins"] + p["pins_cen"]])
    pins = add([ext(circle(PIN_R + 0.01, x, y), P - 0.5, P + 5) for x, y in p["tray_pins"] + p["pins_cen"]])
    top = (add([m for _, m in placed]) - pins) ^ ext(CrossSection.square((350, 350)).translate((-50, -50)), P - 0.05, P + 0.05)
    return clashes, (boss ^ ext(hole_disks(p["d"]), 0, H)).volume() < 1e-3, round(top.volume() / 0.1)


def export(c, p, bearing):
    cid, cal, d = c["id"], p["cal"], p["d"]
    out = REPO / "models" / VERSION / cid
    out.mkdir(parents=True, exist_ok=True)
    cb, cl, cs = p["centre"]
    files, mass, size, place, watertight = {}, {}, {}, {}, True
    for name, m in (("insert", p["tray"]), ("centre-cassette", cb), ("centre-cassette-lid", cl), ("rail-columns", p["rails"])):
        mz, z0 = drop(m)
        if name.endswith("-lid"):
            mz = flip(mz)                       # plate on the bed, lip up
        mesh = to_mesh(mz)
        watertight &= bool(mesh.is_watertight)
        fn = f"{cid}_{name}.stl"
        mesh.export(out / fn)
        files[name] = f"models/{VERSION}/{cid}/{fn}"
        mass[name] = grams(m, PLA if name == "insert" else PETG)
        b = mz.bounding_box()
        size[name] = [round(b[3] - b[0], 2), round(b[4] - b[1], 2), round(b[5] - b[2], 2)]
        place[name] = round(z0, 3)
    item = lambda f, n, at, col, fl=False: dict(file=files[f], name=n, at=at, color=col, **({"flip": True} if fl else {}))
    items = [item("centre-cassette", "Centre cassette", [0, 0, place["centre-cassette"]], C_CAS),
             item("centre-cassette-lid", "Centre cassette lid", [0, 0, place["centre-cassette-lid"]], C_LID, True),
             item("rail-columns", "Rail columns, front", [0, 0, place["rail-columns"]], C_CAS),
             item("rail-columns", "Rail columns, back", [0, round(p["back"], 2), place["rail-columns"]], C_CAS)]
    P, G = cal["layer_pitch"], p["G"]
    c.update(cartridge=dict(CALIBERS[cid]["cartridge"]), height=cal["H"], hole_diameter=cal["d"],
             hole_depth=cal["depth"], floor_opening=cal["opening"], round_exposed_above_insert=cal["exposed"], layer_pitch=P)
    c["layout"].update(rows=d.notes["rows"], pitch_x_y=[d.notes["px"], d.notes["s"]], min_wall_between_holes=d.notes["wall"])
    c["holes"] = [[round(x, 2), round(y, 2)] for x, y in sorted(d.holes, key=lambda h: (round(h[1], 3), h[0]))]
    c["centre_pocket"] = dict(depth=POCKET_D, clearance_per_side=POCKET_CLR, label_engraved=TEXT_D)
    c["deck_over_core"] = p["deck"]
    sup = ("centre-cassette", "centre-cassette-lid", "rail-columns")
    per_layer = round(mass["centre-cassette"] + mass["centre-cassette-lid"] + 2 * mass["rail-columns"], 1)
    c["supports"] = dict(
        label="Centre cassette and rail columns",
        per_layer="the centre silica cassette (with its lid) and a rail column pair at each end; they carry the tray above",
        caption="The centre cassette drops into its pocket; a rail column pair goes on the pins at each end.",
        height=G, pin_height=PIN_H, silica_g_per_layer=cs, centre_footprint=[round(x, 2) for x in p["bd"]["centre"]],
        column_across_flats=col_af(G), mass_g_petg={k: mass[k] for k in sup}, size_mm={k: size[k] for k in sup}, items=items,
        print="PETG. The cassette open side up (pins up), the lid plate-down, lip up, as exported; the rail columns standing as "
              "they are used (pins up), rail on the bed. No supports. PrusaSlicer warns about stability on the tall, slender "
              "rail columns: use a brim.",
        touches_tray_above_mm2=bearing)
    c["files"] = {k.replace("-", "_"): f for k, f in files.items()}
    c["mass_g"] = dict(insert=mass["insert"], supports_per_layer=per_layer)
    for st in c["stacks"].values():
        st["box_inner_height"] = round(len(st["trays"]) * P + PIN_H + 0.2, 1)
    c["note"] = (f"Per layer: the centre silica cassette ({cs} g of silica) and a rail column pair at each end, {per_layer} g of "
                 "PETG. Not printed yet: the rail columns' load in a tall stack is untested." +
                 "".join(" " + n for n in (CALIBERS[cid].get("source"), NOTES.get(cid)) if n))
    return watertight


def load_config():
    """config.json, expanded, with each caliber's name, label, colour and cartridge from calibers.json."""
    cfg = CP.load(REPO / "config.json")
    for c in cfg["versions"][VERSION]["calibers"]:
        src = CALIBERS[c["id"]]
        c.update({k: src[k] for k in ("name", "label", "color")}, cartridge=dict(src["cartridge"]))
    return cfg


def write_config(cfg):
    CP.save(REPO / "config.json", cfg)


def main(only):
    cfg = load_config()
    ok = True
    for c in cfg["versions"][VERSION]["calibers"]:
        if only and c["id"] not in only:
            continue
        t0 = time.time()
        p = parts(c)
        clashes, bosses_clear, bearing = check(p)
        watertight = export(c, p, bearing)
        ok &= not clashes and bosses_clear and watertight
        print(f"{c['id']:9s} tray {c['mass_g']['insert']:6.1f} g  supports {c['mass_g']['supports_per_layer']:5.1f} g  "
              f"silica {c['supports']['silica_g_per_layer']:5.1f} g/layer  walls {c['layout']['min_wall_between_holes']}  "
              f"watertight {watertight}  bosses clear {bosses_clear}  clashes {clashes or 'none'}  ({time.time() - t0:.0f} s)", flush=True)
    write_config(cfg)
    refresh_viewer()
    return ok


if __name__ == "__main__":
    sys.exit(0 if main(sys.argv[1:]) else 1)
