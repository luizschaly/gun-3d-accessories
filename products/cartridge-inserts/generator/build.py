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
import itertools
import math
import sys
from pathlib import Path

from manifold3d import JoinType, Manifold

import layout as LAY
from geometry import (W, L, LAP, PLA, PETG, add, rrect, rect, circle, block, ext, prism, cut_from_top, grams, save, size, hexagon,
                      caliber, make_tray_body, hole_disks, cassette, refresh_viewer, CASSETTE)

REPO = Path(__file__).resolve().parent.parent          # the product folder, products/cartridge-inserts
ROOT = REPO.parent.parent
sys.path.insert(0, str(ROOT / "tools"))
import ammo                                              # noqa: E402  (reads calibers.json)
import configpack as CP                                # noqa: E402  (reads and writes config.json)
import rubs as RB                                      # noqa: E402
from pool import pmap                                  # noqa: E402
CALIBERS = ammo.load()
VERSION = "v10"
PIN_H = 2.4                  # support pins stand this far above the supports (into the tray above)
BL = 6.0                     # cassette end-block length
CENTRE = (2.5, 1.4)          # the centre cassette is so much longer and wider than the caliber band, at each end and side
POCKET_D, POCKET_CLR = 0.8, 0.25   # centre cassette pocket in the tray: depth, clearance per side
UNDER, SMOOTH = 1.6, 1.0      # what is left under the name there; no knurl so near the pocket
TEXT_D = 0.4                 # caliber name engraved into the pocket floor
DECK_T = 2.4                 # deck over the core pockets, but for
DECK = {"308-win": 1.6, "357-mag": 1.6, "38-spl": 1.6, "22-lr": 1.6}
CAP = 2.4                    # walls between holes grow up to this, but for
WALL_CAP = {"308-win": 1.8}
END_BAND = dict(start=1.0, end=15.0, free=0.6, side=13.0, zone=0.8)      # where the columns stand: from the tray's end, at most to there, free to the holes, and from its sides, free to the corner zones
END_Y1 = {"9mm-luger": 11.4, "38-tpc": 11.4}            # end band depth kept from v6-v7 (otherwise from the holes)
C_CAS, C_LID = "#E3A33B", "#C98A2A"
PIN_R, SOCKET_R = 1.55, 1.8  # rail columns: pins as the cassette's (Ø3.1); sockets over the tray's end-band pins
SOCKET_H = 2.6               # as deep
TIP = 0.5                    # every pin's bevelled end
STAND = dict(pin_h=2.2, pin_in=0.3, boss_r=3.6, boss_up=0.5, hole_r=1.85, hole_h=4.0)      # a tray's own: its pins on the end bands, how high and how far into the deck; under each pin of the layer below a boss, so far into the deck, with a blind hole
COLUMN = dict(low=5.6, tall=6.4, over=25.0)                  # across flats; tall: in a gap over that
RAIL_T, RAIL_H = 1.2, 2.0    # the rail: 1.2 mm wide (three lines of a 0.4 mm nozzle), 2 mm tall
MU = 0.3                     # friction of plastic on plastic (assumed, as in the sliders' checks: nothing has been measured)
# The viewer's groups of pieces, in menu order: {id: (name, the ids of its pieces, those of others that it needs to do its job)}. A piece's own group comes first in its list
GROUPS = {"tray": ("Tray", ["tray"], ["foam-pad"]),      # the pads hold a foam deck's rounds upright
          "foam": ("Foam", ["foam-pad"], []), "silica": ("Silica cassette", ["centre-cassette", "centre-cassette-lid"], []), "columns": ("Rail columns", ["rail-columns"], [])}
NOTES = {cid: (f"75 rounds in two blocks (40 + 35) with standard {CALIBERS[cid]['clearance']['over_rim']:.1f} mm clearance over the rim and 2.06 mm walls. "
               "75 is odd, so the back block has one row fewer, spaced a little wider.")
         for cid in ("357-mag", "38-spl")}        # caliber notes kept in config.json (and each caliber's "source" in calibers.json)


def groups_of(id_):
    groups = [g for shared in (1, 2) for g, of in GROUPS.items() if id_ in of[shared]]
    assert groups, f"{id_} is in no group: add it to GROUPS"
    return groups


def bands(d):
    """Support footprints (x0, x1, y0, y1): the caliber band in the middle and the front end band."""
    end_y1 = END_Y1.get(d.cal["id"]) or min(hole_disks(d).bounds()[1] - END_BAND["free"], END_BAND["end"])
    s = min(d.corners, key=lambda s: s.x + s.y)
    x0 = max(END_BAND["side"], s.x + s.af / math.sqrt(3) + s.chamfer + END_BAND["zone"])
    pb = d.notes["plate"].bounds()
    (along, across) = CENTRE
    return dict(centre=(pb[0] - along, pb[2] + along, pb[1] - across, pb[3] + across), end=(x0, W - x0, END_BAND["start"], round(end_y1, 2)))


def parts(c, body=make_tray_body):
    """The parts of one layer. body(d): the tray builder (the split trays and the foam deck pass their own)."""
    cal = caliber(c)
    cid, H, P = cal["id"], cal["H"], cal["layer_pitch"]
    G = round(P - H, 2)
    d = LAY.design(cal, c["capacity"], WALL_CAP.get(cid, CAP))
    bd = bands(d)
    ex0, ex1, ey0, ey1 = bd["end"]
    cx0, cx1, cy0, cy1 = bd["centre"]
    yc_e, yc_c = (ey0 + ey1) / 2, (cy0 + cy1) / 2
    pins_end = [(ex0 + BL / 2, yc_e), (ex1 - BL / 2, yc_e)]
    pins_cen = [(cx0 + BL / 2, yc_c), (cx1 - BL / 2, yc_c)]
    tray_pins = pins_end + [(x, L - y) for x, y in pins_end]
    deck = DECK.get(cid, DECK_T)

    # tray: centre pocket with the name in its floor, core pockets stopping lower under it
    pocket2d = rrect(cx1 - cx0, cy1 - cy0, CASSETTE["corner"], cx0, cy0).offset(POCKET_CLR, JoinType.Round)
    d.smooth = [pocket2d.offset(SMOOTH, JoinType.Round)]
    d.deck, d.zone, d.zone_top = deck, pocket2d.offset(SMOOTH, JoinType.Round), H - POCKET_D - TEXT_D - UNDER
    d.extra = [cut_from_top(pocket2d, H, POCKET_D), cut_from_top(d.notes["label"], H - POCKET_D, TEXT_D)]
    tray = body(d)
    # bosses under the six support pins of the layer below, blind holes in them, pins on the end bands
    bosses = [ext(circle(STAND["boss_r"], x, y), 0, H - deck + STAND["boss_up"]) for x, y in tray_pins] + \
             [ext(circle(STAND["boss_r"], x, y), 0, d.zone_top + STAND["boss_up"]) for x, y in pins_cen]
    tray += add(bosses)
    tray -= add([ext(circle(STAND["hole_r"], x, y), -1, STAND["hole_h"]) for x, y in tray_pins + pins_cen])
    tray += add([prism(circle(PIN_R, x, y), H - STAND["pin_in"], H + STAND["pin_h"], top=("chamfer", TIP)) for x, y in tray_pins])

    # supports (z = 0 on the deck of their tray): the centre cassette reaches POCKET_D down into the pocket
    cb, cl, _, cs = cassette((cx0, cx1, cy0, cy1), G + POCKET_D, label=cal["label"], blocks=BL)
    cb, cl = cb.translate((0, 0, -POCKET_D)), cl.translate((0, 0, -POCKET_D))
    cb += add([prism(circle(PIN_R, x, y), G - LAP, G + PIN_H, top=("chamfer", TIP)) for x, y in pins_cen])
    return dict(cal=cal, d=d, bd=bd, G=G, deck=deck, tray=tray, tray_pins=tray_pins, pins_cen=pins_cen,
                centre=(cb, cl, cs), rails=rail_columns(pins_end, G), back=L - ey0 - ey1)


def col_af(G):
    """Rail column size across flats: 5.6 mm (1.0 mm round the Ø3.6 socket at the flats); 6.4 mm in the 43 mm .308 gap
    (assumption: stiffer, and steadier on the bed)."""
    return COLUMN["low"] if G <= COLUMN["over"] else COLUMN["tall"]


def rail_columns(pins, G):
    """A rail column pair over the two pins of an end band, in tray coordinates (z = 0 on the deck)."""
    (xa, y), (xb, _) = sorted(pins)
    af = col_af(G)
    rail = rect(xa, y - RAIL_T / 2, xb, y + RAIL_T / 2)
    m = add([ext(hexagon(af, xa, y, 0.0), 0.0, G), ext(hexagon(af, xb, y, 0.0), 0.0, G), ext(rail, 0.0, RAIL_H)])
    m -= add([ext(circle(SOCKET_R, x, y0), -1, SOCKET_H) for x, y0 in pins])
    return m + add([prism(circle(PIN_R, x, y0), G - LAP, G + PIN_H, top=("chamfer", TIP)) for x, y0 in pins])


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
    clashes = [(a, b, round(v, 2)) for (a, m), (b, n) in itertools.combinations(solids, 2)
               if not (a.startswith("rounds") and b.startswith("rounds")) and (v := (m ^ n).volume()) > 0.05]
    if len(p["rails"].decompose()) != 1:
        clashes.append(("rails", "in pieces", 0))
    boss = add([ext(circle(4.6, x, y), 0, H) for x, y in p["tray_pins"] + p["pins_cen"]])
    pins = add([ext(circle(PIN_R + 0.01, x, y), P - 0.5, P + 5) for x, y in p["tray_pins"] + p["pins_cen"]])
    top = (add([m for _, m in placed]) - pins) ^ block(-50, -50, 300, 300, P - 0.05, P + 0.05)
    return clashes, (boss ^ ext(hole_disks(p["d"]), 0, H)).volume() < 1e-3, round(top.volume() / 0.1)


def tray_part(id_, name, file, mat, color, qty=1):
    """A row of "tray_parts": the trays' "print_parts", under a name of their own, because print_parts says that a product is built from parts
    (the planner, the parts list and tools/estimates.py read it so). What a row weighs and takes is in print_estimate, under its id ("tray": the whole figure)."""
    return dict(id=id_, groups=groups_of(id_), name=name, **({"file": file} if file else {}), mat=mat, color=color, qty=qty)


def rubs(p, items):
    """Where a stack rubs, for the viewer (products/README.md, "Rubs"): the ends of what carries the next tray, and the pins, which have play. The columns' feet and the cassette's underside, which stand on this tray, are
    drawn on themselves only: a part shows eight zones, and a tray has its pins and what stands under it. items: the supports as config.json has them."""
    G, H, high = p["G"], p["cal"]["H"], PIN_H - 0.6                  # high: a pin, without its chamfered end
    (cx0, cx1, cy0, cy1), low, half = p["bd"]["centre"], next(i["at"][2] for i in items if i["id"] == "centre-cassette"), col_af(G) / 2
    pair, ends = p["tray_pins"][:2], ((cx0, cx0 + BL), (cx1 - BL, cx1))         # the front pair of columns: the back one is the same part
    foot = [RB.on("a", (x0 + 0.5, cy0 + 0.5, -POCKET_D - low - RB.THICK), (x1 - 0.5, cy1 - 0.5, -POCKET_D - low + RB.THICK)) for x0, x1 in ends]      # the cassette's end blocks, of its own height
    return [
        RB.rub("columns", "The rail columns under the next tray", "rail-columns", "tray", MU, "above",
               [RB.ring("a", q, PIN_R + 0.05, half, G - RB.THICK, G + RB.THICK) for q in pair] + [RB.ring("b", q, 1.9, half, -RB.THICK, RB.THICK) for q in p["tray_pins"]], next=True),
        RB.rub("cassette", "The centre cassette under the next tray", "centre-cassette", "tray", MU, "above", [RB.ring("a", q, PIN_R + 0.05, BL / 2 - 0.1, G - low - RB.THICK, G - low + RB.THICK) for q in p["pins_cen"]], next=True),      # its end blocks, where the tray over them is solid for sure: round the pins'
        RB.rub("columns-foot", "The rail columns on their tray", "rail-columns", "tray", MU, "under", [RB.ring("a", q, SOCKET_R + 0.05, half, -RB.THICK, RB.THICK) for q in pair], of=["rail-columns"]),
        RB.rub("cassette-foot", "The centre cassette in its tray", "centre-cassette", "tray", MU, "under", foot, of=["centre-cassette", "centre-cassette-lid"]),
        RB.rub("pins", "The tray's pins in the rail columns", "tray", "rail-columns", MU, "loose", [RB.ring("a", q, 0, 1.6, H + RB.THICK, H + STAND["pin_h"] - TIP) for q in p["tray_pins"]]),
        RB.rub("columns-pins", "The rail columns' pins in the next tray", "rail-columns", "tray", MU, "loose", [RB.ring("a", q, 0, PIN_R + 0.05, G + RB.THICK, G + high) for q in pair], next=True),
        RB.rub("cassette-pins", "The cassette's pins in the next tray", "centre-cassette", "tray", MU, "loose", [RB.ring("a", q, 0, PIN_R + 0.05, G - low + RB.THICK, G - low + high) for q in p["pins_cen"]], next=True),
    ]


def most_drag(cals):
    """The most drag a joint of the highest stack that the viewer shows has, three layers, N: what stands on the lowest one, on its way through the cassette or the columns (viewer/friction.js, frictionMost())."""
    each = [e["mass_g"]["insert"] + e["capacity"] * e["round_g"] + e["mass_g"]["supports_per_layer"] + e["supports"]["silica_g_per_layer"] for c in cals for _, e in CP.variants(c)]
    own = [max(e["supports"]["mass_g_petg"]["centre-cassette"] + e["supports"]["mass_g_petg"]["centre-cassette-lid"] + e["supports"]["silica_g_per_layer"], 2 * e["supports"]["mass_g_petg"]["rail-columns"]) for c in cals for _, e in CP.variants(c)]
    return max(MU * 9.81e-3 * (2 * g + o) for g, o in zip(each, own))


def export(c, p, bearing):
    cid, cal, d = c["id"], p["cal"], p["d"]
    cb, cl, cs = p["centre"]
    files, mass, sizes, place = {}, {}, {}, {}
    for name, m in (("insert", p["tray"]), ("centre-cassette", cb), ("centre-cassette-lid", cl), ("rail-columns", p["rails"])):
        files[name] = f"models/{VERSION}/{cid}/{cid}_{name}.stl"
        place[name] = save(m, REPO / files[name], flip_it=name.endswith("-lid"))   # the lid: plate on the bed, lip up
        mass[name], sizes[name] = grams(m, PLA if name == "insert" else PETG), size(m)
    item = lambda f, n, at, col, fl=False: dict(id=f, groups=groups_of(f), file=files[f], name=n, at=at, color=col, **({"flip": True} if fl else {}))
    items = [item("centre-cassette", "Centre cassette", [0, 0, place["centre-cassette"]], C_CAS),
             item("centre-cassette-lid", "Centre cassette lid", [0, 0, place["centre-cassette-lid"]], C_LID, True),
             item("rail-columns", "Rail columns, front", [0, 0, place["rail-columns"]], C_CAS),
             item("rail-columns", "Rail columns, back", [0, round(p["back"], 2), place["rail-columns"]], C_CAS)]
    P, G = cal["layer_pitch"], p["G"]
    c.update(cartridge=dict(CALIBERS[cid]["cartridge"]), round_g=CALIBERS[cid]["round_g"], height=cal["H"], hole_diameter=cal["d"],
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
        column_across_flats=col_af(G), mass_g_petg={k: mass[k] for k in sup}, size_mm={k: sizes[k] for k in sup}, items=items,
        print="PETG. The cassette open side up (pins up), the lid plate-down, lip up, as exported; the rail columns standing as "
              "they are used (pins up), rail on the bed. No supports. PrusaSlicer warns about stability on the tall, slender "
              "rail columns: use a brim.",
        touches_tray_above_mm2=bearing)
    c["rubs"] = rubs(p, items)
    c["files"] = {k.replace("-", "_"): f for k, f in files.items()}
    c["tray_parts"] = [tray_part("tray", "Tray", files["insert"], "pla", c["color"]),
                       tray_part("centre-cassette", "Centre cassette", files["centre-cassette"], "petg", C_CAS),
                       tray_part("centre-cassette-lid", "Centre cassette lid", files["centre-cassette-lid"], "petg", C_LID),
                       tray_part("rail-columns", "Rail columns", files["rail-columns"], "petg", C_CAS, 2)]
    c["stl"] = CP.stl_zip(REPO.name, VERSION, cid)
    c["mass_g"] = dict(insert=mass["insert"], supports_per_layer=per_layer)
    for st in c["stacks"].values():
        st["box_inner_height"] = round(len(st["trays"]) * P + PIN_H + 0.2, 1)
    c["note"] = (f"Per layer: the centre silica cassette ({cs} g of silica) and a rail column pair at each end, {per_layer} g of "
                 "PETG. Not printed yet: the rail columns' load in a tall stack is untested." +
                 "".join(" " + n for n in (CALIBERS[cid].get("source"), NOTES.get(cid)) if n))


def load_config():
    """config.json, expanded, with each caliber's name, label, colour and cartridge from calibers.json."""
    cfg = CP.load(REPO / "config.json")
    for c in cfg["versions"][VERSION]["calibers"]:
        src = CALIBERS[c["id"]]
        c.update({k: src[k] for k in ("name", "label", "color")}, cartridge=dict(src["cartridge"]), round_g=src["round_g"])
    return cfg


def write_config(cfg):
    cfg["groups"] = [{"id": i, "name": n} for i, (n, *_) in GROUPS.items()]
    v = cfg["versions"][VERSION]
    v["friction_max_n"] = RB.legend_end(most_drag(v["calibers"]))
    CP.save(REPO / "config.json", cfg)


def each_caliber(fn, only):
    """The config with fn's entry for each caliber (or those named in only) in place of the caliber's."""
    cfg = load_config()
    cals = cfg["versions"][VERSION]["calibers"]
    ix = [i for i, c in enumerate(cals) if not only or c["id"] in only]
    for i, c in zip(ix, pmap(fn, [cals[i] for i in ix])):
        cals[i] = c
    return cfg


def build_caliber(c):
    p = parts(c)
    clashes, bosses_clear, bearing = check(p)
    export(c, p, bearing)
    print(f"{c['id']:9s} tray {c['mass_g']['insert']:6.1f} g  supports {c['mass_g']['supports_per_layer']:5.1f} g  "
          f"silica {c['supports']['silica_g_per_layer']:5.1f} g/layer  walls {c['layout']['min_wall_between_holes']}  "
          f"bosses clear {bosses_clear}  clashes {clashes or 'none'}", flush=True)
    assert bosses_clear and not clashes, c["id"]
    return c


if __name__ == "__main__":
    write_config(each_caliber(build_caliber, sys.argv[1:]))
    refresh_viewer()
