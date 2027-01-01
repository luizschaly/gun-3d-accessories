"""The cartridge sorter for the printer and the viewer: its STL files and config.json.

    python3 products/cartridge-sorter/generator/build.py        (tools/build_all.py runs it, then tools/print_3mf.py)

models/v7/<part>.stl is a part the way it prints; models/v7/_assembly/ has every part as it stands in the machine, for the
viewer: a part that turns with its axis through the file's origin. parts.py makes them all. A route per caliber
(models/v7/<caliber>_route.stl) is the way one case went in the recorded pours, from the pile to its box. The pours
(pours/*.pour.gz) are simulation/record.py's, which takes minutes; this only reads them. live.json is the machine for the
viewer's playground (simulation/live.py). The sorter comes with a crank or with a motor: config.json's variant "insert" is the
crank's, "motor" the motor's; they differ in a few parts, two plates, the shopping list and the steps.

Axes, in config.json and the files of _assembly: the machine's (sorter.py), but z from the table up.
"""
import ast
import json
import sys
from pathlib import Path

import numpy as np
import trimesh

HERE = Path(__file__).resolve().parent.parent
ROOT = HERE.parent.parent
sys.path[:0] = [str(HERE / "simulation"), str(ROOT / "tools"), str(HERE / "generator")]
import ammo                                                          # noqa: E402


def stations():
    """The calibers the sorter has a station for: ORDER in simulation/sorter_sim.py, read from its text (the simulation itself
    is imported below, and it asserts the same list: this has to stop before that)."""
    for node in ast.parse((HERE / "simulation" / "sorter_sim.py").read_text()).body:
        if isinstance(node, ast.Assign) and any(isinstance(t, ast.Name) and t.id == "ORDER" for t in node.targets):
            return ast.literal_eval(node.value)
    raise SystemExit("simulation/sorter_sim.py: there is no ORDER")


def no_station(calibers, order):
    """What is wrong when a caliber in calibers.json has no station in the sorter."""
    return [f"the sorter has no station for {c['name']}: it sorts seven calibers" for c in calibers if c["id"] not in order]


_wrong = no_station(ammo.load().values(), stations())
if _wrong:
    raise SystemExit("\n".join(_wrong))
import configpack as CP                                              # noqa: E402
import live as L                                                     # noqa: E402
import parts as P                                                    # noqa: E402
import record as R                                                   # noqa: E402
import sorter as D                                                   # noqa: E402
import sorter_sim as S                                               # noqa: E402
import rubs as RB                                                    # noqa: E402
from geometry import refresh_viewer, save                            # noqa: E402

OUT = "models/v7"
TABLE = np.array([0, 0, -D.BASE_Z])                                  # from the machine's axes to the table's
UP = D.UP                                                            # out of the deck

# PrusaSlicer 2.7.2 estimates per part, as printed: time and grams with a 0.4 mm nozzle (0.2 mm layers, 0.45 mm lines), then with a
# 0.6 mm one (0.3 mm layers, 0.65 mm lines). LIGHT parts have 2 perimeters, 10 % gyroid, 4 top and 3 bottom layers; the others 3
# perimeters (0.6: 2), 15 %, 5 and 4. Speeds, mm/s (MK3S class): perimeters 45, outer and small ones 25, infill 80, top 40, bridges
# 40, first layer 20, travel 180. No brims, no supports. Refreshed by hand after a change (tools/estimates.py tells which).
SLICED = {
    "axle": ("0h53", 12.8, "0h28", 14.3), "bar": ("0h07", 1.2, "0h04", 1.3), "base": ("4h26", 56.9, "2h46", 74.9),
    "blade": ("0h07", 1.7, "0h04", 1.7), "blade-fine": ("0h11", 2.4, "0h06", 3.0), "box-22-lr": ("1h41", 16.2, "0h38", 16.6),
    "box-308-win": ("2h18", 21.8, "0h54", 22.1), "box-357-mag": ("1h41", 16.2, "0h40", 16.7), "box-38-spl": ("1h40", 16.2, "0h41", 16.7),
    "box-38-tpc": ("1h40", 16.2, "0h40", 16.7), "box-45-acp": ("1h40", 16.2, "0h39", 16.6), "box-9mm-luger": ("2h03", 19.4, "0h48", 19.7),
    "box-again": ("1h40", 16.2, "0h40", 16.7), "box-catch": ("2h13", 20.8, "0h57", 21.4), "cap": ("0h05", 1.1, "0h03", 1.4),
    "chute": ("6h11", 58.5, "3h10", 58.8), "clip": ("0h03", 0.5, "0h02", 0.6), "coupling": ("0h08", 1.2, "0h04", 1.2),
    "crank-arm": ("0h34", 6.5, "0h20", 7.3), "crank-cap": ("0h05", 1.1, "0h03", 1.4), "crank-shaft": ("0h43", 6.8, "0h26", 6.9),
    "cup": ("7h54", 91.6, "4h44", 108.0), "deck": ("5h23", 78.3, "3h19", 104.5), "door": ("0h19", 3.1, "0h10", 3.2),
    "drive-gear": ("0h55", 10.2, "0h29", 11.2), "gear-arm": ("0h24", 3.8, "0h15", 4.1), "hood": ("4h02", 45.6, "2h12", 46.6),
    "knob": ("0h30", 5.8, "0h18", 7.4), "landing": ("1h50", 20.6, "0h55", 21.3), "motor-head": ("2h04", 24.7, "1h04", 25.7),
    "post-1": ("1h16", 16.2, "0h41", 18.1), "post-2": ("0h35", 7.6, "0h19", 8.7), "post-3": ("0h52", 11.2, "0h28", 12.7),
    "post-4": ("1h21", 17.4, "0h44", 19.7), "post-5": ("1h12", 15.3, "0h39", 17.4), "post-6": ("0h47", 10.1, "0h26", 11.5),
    "post-7": ("0h45", 9.7, "0h25", 11.1), "post-8": ("0h44", 9.3, "0h24", 10.4), "post-9": ("0h56", 11.6, "0h30", 12.8),
    "sweeper": ("0h05", 1.1, "0h03", 1.2), "thumb-wheel": ("0h05", 0.8, "0h03", 0.8), "tower": ("2h05", 25.6, "1h04", 26.4),
    "transfer-gear": ("0h53", 8.9, "0h25", 9.4), "wheel-1": ("2h33", 41.1, "1h35", 55.2), "wheel-2": ("3h33", 53.3, "2h05", 67.4),
    "wheel-3": ("2h29", 38.2, "1h29", 49.0), "wheel-4": ("2h54", 43.7, "1h44", 56.1), "wheel-5": ("3h01", 40.6, "1h52", 54.9),
}
LIGHT = ("cup", "deck", "base", "knob", "wheel-", "box-", "hood")
BRIM = {"door": 5, "landing": 5}                                     # they stand on a narrow foot
SETTINGS = ("0.2 mm layers, gyroid infill; the cup, deck, base, wheel, boxes, knob and hood with 2 perimeters, 10 % and 4 top and 3 bottom layers, everything else "
            "with 3 perimeters, 15 %, 5 and 4; a 5 mm brim on the door and the landing's wall")       # as in the 3MF files, for other slicers
PROFILES = {"0.4": {"nozzle": 0.4, "layer_height": 0.2, "extrusion_width": 0.45, "perimeters": 2, "infill": "10 % gyroid",
                    "note": "top / bottom layers 4 / 3; the chute, the posts and the small parts 3 perimeters, 15 %, 5 / 4"},
            "0.6": {"nozzle": 0.6, "layer_height": 0.3, "extrusion_width": 0.65, "perimeters": 2, "infill": "10 % gyroid",
                    "note": "about half the print time and a little more plastic"}}
SOURCE = ("PrusaSlicer 2.7.2 estimates, MK3S-class speeds: 0.4 mm nozzle, 0.2 mm layers, or 0.6 mm nozzle, 0.3 mm layers; a faster printer needs "
          "less. The big parts 2 perimeters, 10 % gyroid, the others 3 perimeters, 15 % (2 with the 0.6 mm nozzle); not a timed print")

# One 3MF file each, laid out by tools/print_3mf.py on a 256 x 256 mm bed: name, material, parts, note; the crank's and the motor's own ones apart
POST = [f"post-{k + 1}" for k in range(len(D.POSTS))]
SMALL = ["blade"] * 5 + ["blade-fine"] * 2 + ["thumb-wheel"] * 2 + ["cap"] * 2 + ["clip"] * 2 + ["bar", "sweeper", "gear-arm", "axle"]
FIRST = "print these first: an M3 screw should cut its own thread in {} and hold there, and a nut should press into a thumb wheel"
SHORT = {k + m: t.format("the motor's head" if m else "the crank's arm") for m in ("", "-motor") for k, t in {"small-parts": "First try a screw in {} and a nut in a thumb wheel.",      # of a longer note, what the step's card shows
                                                       "petg-parts": "They carry the load. The door stands on its edge, with a 5 mm brim."}.items()} | {
    "chute": "They stand as in the machine, without supports; the landing has a 5 mm brim.", "posts": "They lie down, their number up.", "base": "It lies flat, its numbers up.", "deck": "It lies flat, its wall up.", "cup": "It stands on its gear, open side up.",
    "wheel-1": "They lie flat, their pins up.", "wheel-2": "They lie flat, their pins up.", "wheel-3": "The plate lies flat, the gear up.", "boxes-1": "They stand open side up. Print them in their calibers' colours, if you like.", "boxes-2": "They stand open side up. Print them in their calibers' colours, if you like."}
PETG = "the parts that carry the load, and the door, whose thin leaf has to spring: it stands on its edge, with a 5 mm brim"
PRINTS = [
    ("small-parts", "Small parts and the crank", "PLA", [*SMALL, "tower", "crank-arm", "knob", *["crank-cap"] * 2], FIRST.format("the crank's arm"), "crank"),
    ("small-parts-motor", "Small parts and the motor's head", "PLA", [*SMALL, "motor-head", "hood"], FIRST.format("the motor's head"), "motor"),
    ("petg-parts", "Gears, door and the crank's shaft", "PETG", ["drive-gear", "transfer-gear", "door", "crank-shaft"], PETG, "crank"),
    ("petg-parts-motor", "Gears, door and the motor's coupling", "PETG", ["drive-gear", "transfer-gear", "door", "coupling"], PETG, "motor"),
    ("chute", "Chute and landing", "PLA", ["chute", "landing"], "as they stand in the machine, without supports; a 5 mm brim on the landing. The slot in the tube shows a case that hangs", ""),
    ("posts", "Posts", "PLA", POST, "lying down, their number up", ""),
    ("base", "Base", "PLA", ["base"], "flat, its numbers up", ""),
    ("deck", "Deck", "PLA", ["deck"], "flat, its wall up", ""),
    ("cup", "Cup", "PLA", ["cup"], "open side up, on its gear", ""),
    ("wheel-1", "Wheel, plates 1 and 2", "PLA", ["wheel-1", "wheel-2"], "flat, their pins up", ""),
    ("wheel-2", "Wheel, plates 3 and 4", "PLA", ["wheel-3", "wheel-4"], "flat, their pins up", ""),
    ("wheel-3", "Wheel, plate 5, and a box", "PLA", ["wheel-5", "box-catch"], "flat, the gear up", ""),
    ("boxes-1", "Boxes, .308 to .38 SPL", "PLA", ["box-308-win", "box-again", "box-357-mag", "box-38-spl"], "open side up; their calibers' colours, if you like", ""),
    ("boxes-2", "Boxes, .45 to .22", "PLA", ["box-45-acp", "box-9mm-luger", "box-38-tpc", "box-22-lr"], "open side up; their calibers' colours, if you like", ""),
]
SCREWS = ("Screws", "53 of M3 × 12 mm, countersunk: all but three cut their own thread"); LONG = ("Long screws", "2 of M3 × 20 mm, countersunk, for the two fine blades")
BUY = {"crank": [SCREWS, LONG, ("Nuts", "7 of M3: four for the fine blades, three under the crank's tower")],
       "motor": [SCREWS, LONG, ("Nuts", "7 of M3: four for the fine blades, three under the motor's head"),
                 ("Motor", "a 25 mm gear motor (such as JGA25-370), 12 V, 75 turns a minute, with a 4 mm shaft flat on one side and two M3 threads 17 mm apart in its face; at most 60 mm long without the shaft"),
                 ("Motor screws", "2 of M3 × 6 mm, countersunk"),
                 ("Controller", "an Arduino Nano (5 V, 18 × 45 mm), for the program in firmware/sorter"),
                 ("Motor driver", "Pololu's DRV8874 carrier (no. 4035): it measures the motor's current, which is how the program feels a jam"),
                 ("Button and light", "a 12 mm push button that springs back, a 5 mm LED and a 1 kΩ resistor"),
                 ("Power", "a 12 V plug-in power supply, 2 A, with a cable with bare ends, and some thin wire to solder")]}
VARIANT = {"crank": "insert", "motor": "motor"}                       # the names config.json has them under: the viewer calls the first one of a product "insert"

PALE, FRAME, DARK, BLUE = "#C2C9C5", "#7F8985", "#4E5653", "#A9C4CC"
MIX = lambda c, k: "#" + "".join(f"{int(int(c[i:i + 2], 16) * k + 18):02X}" for i in (1, 3, 5))      # noqa: E731  a colour, darker


# The viewer's groups of pieces, in menu order, by what works together: {id: (name, the ids of its pieces, those of others that it needs to do its job)}. A piece's id is its part's key; its own group comes first in its list. The drive gear
# turns the cup and the wheel, and crank and motor work through it; the chute holds its door; the posts give the blades their heights, and the sweeper hangs on the landing's wall
GROUPS = {"feed": ("Cup and feed", ["cup", "deck", "bar", "clip", "drive-gear"], []),
          "chute": ("Chute", ["chute", "door", "landing"], []),
          "door": ("Chute's door", [], ["door", "chute"]),
          "wheel": ("Wheel", [*(f"wheel-{k + 1}" for k in range(len(D.BANDS))), "axle", "cap", "transfer-gear", "gear-arm"], ["drive-gear"]),
          "blades": ("Blades", ["blade", "blade-fine", "thumb-wheel", "sweeper"], ["landing", *(f"post-{k + 2}" for k, s in enumerate(D.STATIONS) if s[3])]),      # each blade lies on the shelf of a post
          "boxes": ("Boxes", [f"box-{b}" for b in D.BOXES], []),
          "crank": ("Crank", ["tower", "crank-shaft", "crank-arm", "knob", "crank-cap"], ["drive-gear"]),
          "motor": ("Motor", ["motor-head", "coupling", "hood"], ["drive-gear"]),
          "stand": ("Stand", ["base", *(f"post-{k + 1}" for k in range(len(D.POSTS)))], [])}


def groups_of(key):
    groups = [g for shared in (1, 2) for g, of in GROUPS.items() if key in of[shared]]
    assert groups, f"{key} is in no group: add it to GROUPS"
    return groups


# ---------------------------------------------------------------- the parts in the machine
def standing(known):
    """Every part as it stands: {id: config.json's entry}. spin: it turns about this axis by a track of the recording, times "times";
    variants: only in the machine with the crank, or with the motor."""
    turns = P.RING / P.DRIVE; tx, ty, _ = P.drive_at()[1]; up = np.array([0, 0, 1.0])
    out, axes = {}, {"cup": (D.world((0, 0, 0)), UP, 1.0), "wheel": (np.zeros(3), up, -D.TURNS), "drive": (D.world((*P.drive_xy(), 0)), UP, -turns),
                     "transfer": (np.array([tx, ty, 0]), up, turns * P.SMALL / P.LARGE)}
    name = {**{k: c["name"] for k, c in known.items()}, "again": "once more", "catch": "missed"}
    color = {**{k: c["color"] for k, c in known.items()}, "again": "#D5DAD7", "catch": "#D5DAD7"}
    plain, fine = ([s[0] for s in D.STATIONS if s[3] and (s[3] > 3) == f] for f in (False, True))
    look = {"deck": FRAME, "chute": BLUE, "landing": BLUE, "door": "#D9A441", "tower": FRAME, "motor-head": FRAME}
    dark = ("drive-gear", "transfer-gear", "axle", "base", "crank-shaft", "knob", "cap", "crank-cap", "coupling")
    for p in P.parts():
        for i, solid in enumerate([p.solid, *p.more]):
            kind, _, of = p.key.partition("-"); at, more = np.zeros(3), {}
            if p.moves: at, axis, times = axes[p.moves]; more = dict(spin=[round(float(v), 5) for v in axis], track="turn", times=round(times, 3))
            if p.key == "door": at, on = D.door_hinge(); more = dict(spin=[round(float(v), 5) for v in (on[1], -on[0], 0)], track="door")
            col = look.get(p.key, DARK if p.key in dark else FRAME if kind == "post" else PALE); label = p.name
            if kind == "blade": c = (fine if of else plain)[i]; label, col = f"Blade, {name[c]}", color[c]
            if p.key == "cap": label = f"Cap, {('wheel', 'transfer gear')[i]}"
            if p.key == "crank-cap": label = f"Cap, {('crank', 'knob')[i]}"
            if kind == "thumb": label, col = f"Thumb wheel, {name[fine[i]]}", MIX(color[fine[i]], .8)
            if kind == "box": label, col = f"Box, {name[of]}", MIX(color[of], .62)
            key = p.key + (f"-{i + 1}" if p.more else ""); save(solid.translate(-np.asarray(at, float)), HERE / OUT / "_assembly" / f"{key}.stl", rest=False)
            out[key] = dict(id=p.key, groups=groups_of(p.key), file=f"{OUT}/_assembly/{key}.stl", at=[round(float(v), 3) for v in at + TABLE], name=label, color=col, g=SLICED[p.key][1],
                            **({"variants": [VARIANT[p.drive]]} if p.drive else {}), **more)
    assert set(D.BOXES) == {k[4:] for k in out if k.startswith("box-")}
    return out


def rubs(place):
    """Where the machine rubs, for the viewer (products/README.md, "Rubs"): what turns, on what holds it. Standing still, each lies there by its weight: the cup and the drive lean with the deck, so by a part of it. What presses the drive gear's
    upper end and the crank's shaft aside depends on the hand or the motor, and nobody has worked it out. The gears' teeth don't press on each other while nothing turns: they aren't drawn. place: standing()'s."""
    t, plates, sin, cos = RB.THICK, [f"wheel-{k + 1}" for k in range(5)], D._S, D._C
    (dx, dy), (x, y, _), (r, up, top), kx = P.drive_xy(), P.drive_at()[1], P.JOURNAL, P.crank_out()
    leans, mu = {"tilt": D.TILT}, S.PARAMS["mu"]
    base = np.array([0, D.MIDDLE[1] * cos + D.MIDDLE[2] * sin, D.MIDDLE[2] * cos - D.MIDDLE[1] * sin])      # from a standing part's "at" to the cup's axes, along these
    here = lambda q, a=(0, 0): (q[0] + a[0] + base[0], q[1] + a[1] + base[1])      # noqa: E731
    high = lambda *z: [v + base[2] for v in z]                       # noqa: E731
    disc = lambda w, r0, r1, z: RB.ring(w, (0, 0), r0, r1, z - t, z + t)      # noqa: E731
    out = [
        RB.rub("cup", "The cup on the deck", "cup", "deck", mu, "rests", [disc("a", *P.RUNNER, D.GLIDE), RB.ring("b", here((0, 0)), *P.RUNNER, *high(D.GLIDE - 0.05 - t, D.GLIDE - 0.05 + t))], of=["cup"], share=round(cos, 3), **leans),
        RB.rub("collar", "The cup's collar on the deck's wall", "cup", "deck", mu, "rests",      # it leans on the lower side
               [RB.on("a", (-9, -P.COLLAR[0] - t, P.FACE[1] + 0.2), (9, -P.COLLAR[0] + 0.7, P.COLLAR[1] - 0.2)), RB.on("b", (base[0] - 9, base[1] - P.WALL[0] - t, base[2] + P.FACE[1] + 0.2), (base[0] + 9, base[1] - P.WALL[0] + 0.7, base[2] + P.COLLAR[1] - 0.2))],
               of=["cup"], share=round(sin, 3), play=[0, round(P.COLLAR[0] - P.WALL[0], 3), 0], **leans),
        RB.rub("wheel", "The wheel on the base", "wheel-1", "base", mu, "rests", [disc("a", P.AXLE + 0.4, 19.8, -D.FLOOR_T), disc("b", P.AXLE + 0.4, 19.8, -D.FLOOR_T)], of=plates),
    ]
    for k, (part, (z0, z1, *_)) in enumerate(zip(plates, D.BANDS)):
        z1 = P.CROWN_Z[1] if k == 4 else z1
        out.append(RB.rub(f"axle-{k + 1}", f"The wheel's plate {k + 1} on its axle", part, "axle", mu, "loose", [RB.ring(w, (0, 0), P.AXLE - 0.05, P.AXLE + P.PLAY + 0.05, z0 + 0.3, z1 - 0.3) for w in "ab"]))
    out += [
        RB.rub("transfer", "The transfer gear on its arm", "transfer-gear", "gear-arm", mu, "rests", [disc("a", 4.6, 6.5, P.CROWN_Z[0]), RB.ring("b", (x, y), 4.6, 6.5, P.CROWN_Z[0] - 0.2 - t, P.CROWN_Z[0] - 0.2 + t)], of=["transfer-gear"]),
        RB.rub("transfer-pin", "The transfer gear on its pin", "transfer-gear", "gear-arm", mu, "loose", [RB.ring(w, q, 3.9, 4 + P.PLAY + 0.05, P.CROWN_Z[0] + 0.3, P.transfer_gear()[1] - 0.3) for w, q in (("a", (0, 0)), ("b", (x, y)))]),
        # a cone at 45 degrees: it presses the square root of 2 times as hard as it is pushed in; what leans over that, the upper end takes
        RB.rub("drive", "The drive gear in the deck", "drive-gear", "deck", mu, "rests", [RB.ring("a", (0, 0), r + 0.05, r + D.DECK_T, 0.1 - D.DECK_T, -0.1), RB.ring("b", here((dx, dy)), r + 0.05, r + D.DECK_T + 0.15, *high(0.1 - D.DECK_T, -0.1))],
               of=["drive-gear", "crank-shaft", "crank-arm", "knob", "crank-cap", "coupling"], share=round(cos * 2 ** 0.5, 3), **leans),
        *(RB.rub(f"drive-top{'' if of == 'tower' else '-motor'}", f"The drive gear in the {name}", "drive-gear", of, mu, None, [RB.ring("a", (0, 0), up - 0.05, up + 0.05, 15.2, top - 0.2), RB.ring("b", here((dx, dy)), up + 0.15, up + 0.25, *high(15.2, top - 0.2))], variants=[v], **leans)
          for of, name, v in (("tower", "crank's tower", "insert"), ("motor-head", "motor's head", "motor"))),
        RB.rub("shaft", "The crank's shaft in its tower", "crank-shaft", "tower", mu, None, [RB.ring("a", (0, 0), P.SHAFT - 0.05, P.SHAFT + 0.05, top + 2.6, P.ARM_Z[0] - 2.2), RB.ring("b", here((dx, dy)), P.SHAFT + 0.2, P.SHAFT + 0.3, *high(top + 2.6, P.ARM_Z[0] - 1.4))], variants=["insert"], **leans),
        RB.rub("knob", "The knob on the crank's arm", "knob", "crank-arm", mu, "rests", [RB.ring(w, kx, 4.6, 7.8, z - t, z + t) for w, z in (("a", P.ARM_Z[1] + 0.2), ("b", P.ARM_Z[1]))], of=["knob"], share=round(cos, 3), variants=["insert"], turning=True, **leans),
        RB.rub("knob-peg", "The knob round its peg", "knob", "crank-arm", mu, "rests", [RB.ring(w, kx, 3.95, 4.35, P.ARM_Z[1] + 0.5, P.ARM_Z[1] + 25) for w in "ab"], of=["knob"], share=round(sin, 3), variants=["insert"], turning=True, **leans),
    ]
    assert all(r[k] in {v["id"] for v in place.values()} for r in out for k in "ab")
    return out


def most_drag(place, found):
    """The most of these when nothing turns, N (viewer/friction.js, frictionMost())."""
    g = lambda r, drive: sum(v["g"] for v in place.values() if v["id"] in r["of"] and drive in v.get("variants", [drive]))      # noqa: E731
    return max(r["mu"] * 9.81e-3 * g(r, drive) * r.get("share", 1) for r in found if r["press"] == "rests" for drive in r.get("variants", VARIANT.values()))


# ---------------------------------------------------------------- putting it together
def assembly(place, drive):
    """config.json's animation for the machine with the crank, or with the motor: each step brings its parts from beside their place into it."""
    place = {k: v for k, v in place.items() if v.get("variants", [VARIANT[drive]]) == [VARIANT[drive]]}
    of = lambda *starts: [k for k in place if k.startswith(starts)]                 # noqa: E731
    at = {k: np.array(v["at"]) for k, v in place.items()}; now, steps = {k: at[k] for k in place}, []
    start = {k: at[k] for k in ("base",)}
    AIR = np.array([-60.0, 40, 70])

    def step(caption, *moves, hold=1.6, duration=1.4, **words):
        """moves: (parts, where they come from, where they go to, from their places). words: short, what of the caption the viewer's card shows, whole sentences; more: what the rest is about; warn: what it always shows with a sign"""
        sets = {}
        for keys, come, go in moves:
            for n, k in enumerate(keys):
                c = come(n, k) if callable(come) else come; g = np.asarray(go, float)
                if k not in start: start[k] = at[k] + g + c
                now[k] = at[k] + g; sets[k] = dict(at=now[k].round(2).tolist(), alpha=1)
        steps.append(dict(caption=caption, **words, set=sets, duration=duration, hold=hold))
    out_ = lambda b, r, z=0.0: np.array([*D.at(r, b), z])                           # noqa: E731  outwards at a bearing
    tip = {s[0]: s[1] + D.POST_AT for s in D.STATIONS}
    plain, fine = ([s[0] for s in D.STATIONS if s[3] and (s[3] > 3) == f] for f in (False, True))
    bearing = lambda k: tip[(fine if "fine" in k or "thumb" in k else plain)[int(k.split("-")[-1]) - 1]]          # noqa: E731
    box = lambda k: D.box_middle(D.BOXES.index(k[4:]))                                                             # noqa: E731
    step("Screw the axle to the base: one screw from below. Its flat side fits the hole one way only.", (["axle"], (0, 0, 90), 0), short="One screw from below holds it. Its flat side fits one way only.")
    step("Stand the nine posts on the arms: post 1 on arm 1, and so on, each with two screws from below.", (of("post-"), (0, 0, 70), 0), short="Post 1 goes on arm 1, and so on. Two screws from below hold each.")
    step("Stack the wheel's five plates on the axle: plate 1 first, the pins of each in the holes of the next.", (of("wheel-"), lambda n, k: np.array([0, 0, 60 + 22 * n]), 0), hold=2, short="Plate 1 goes first. The pins of each go in the holes of the next.")
    step("Close it with a cap and a screw: the wheel should now turn freely, without wobbling.", (["cap-1"], (0, 0, 60), 0))
    step("Screw the transfer gear's arm onto post 5: two screws from above. The gear goes on its pin and into the wheel's teeth, and a cap with a screw keeps it there.",
         (["gear-arm"], out_(D.POSTS[4], 60), 0), (["transfer-gear"], (0, 0, 60), 0), (["cap-2"], (0, 0, 90), 0), hold=2.2,
         short="Two screws from above hold it. The gear goes on its pin, and a cap with a screw keeps it there.")
    step("Push the five plain blades in: from outside, between the wheel's plates, each onto the shelf of its post, with one screw. They are all the same; the posts give them their heights.",
         ([k for k in of("blade-") if "fine" not in k], lambda n, k: out_(bearing(k), 60), 0), hold=2.4, short="Each lies on the shelf of its post, between the wheel's plates. One screw holds it.")
    step("The blades for 9mm and .38 TPC stand on thumb wheels: a long screw comes up through the shelf, then the thumb wheel with a nut in it, the blade, and a nut on top.",
         (of("blade-fine", "thumb-wheel"), lambda n, k: out_(bearing(k), 60), 0), hold=2.8,
         short="A long screw from below carries the thumb wheel, a nut in it, then the blade and a nut.")
    step("Screw the door to the chute: two screws, its thin leaf down. It gives way when a case is still halfway in as the wheel moves on.",
         (["chute"], (0, 0, 0), AIR), (["door"], out_(D.LAND + 90, 60), AIR), short="Two screws hold it, its thin leaf down.")
    step("Screw the chute onto the landing: two screws from above. The landing keeps a falling case in its pocket; under it goes the sweeper, with one screw, which clears a pocket that is still full.",
         (["landing"], (0, 0, -60), AIR), (["sweeper"], (0, 0, -90), AIR), hold=2.2, short="Two screws from above hold it. The sweeper goes under the landing, with one screw.")
    step("Set them between posts 9 and 1: four screws, from the sides.", (["chute", "door", "landing", "sweeper"], 0, 0), short="Four screws from the sides hold them.")
    step("Lay the deck on its three posts and the chute: eight screws from above. The posts are 1, 4 and 5. The bar goes on the raised middle, over the chute's hole, with one screw.",
         (["deck"], UP * 110, 0), (["bar"], UP * 150, 0), hold=2.4, short="Eight screws hold it on posts 1, 4 and 5. One more holds the bar over the chute's hole.")
    step("Drop the drive gear into the deck: first turn the wheel until its dot points to post 1. The bevel gear under the deck meets the transfer gear's.", (["drive-gear"], UP * 80, 0), hold=2.2)
    step("Set the cup on the deck: its dot at the deck's dot, its teeth between the drive gear's. Two clips on the deck's wall, each with a screw, keep it down, and it turns freely under them.",
         (["cup"], UP * 110, 0), (of("clip"), UP * 150, 0), hold=2.4, short="Put its dot at the deck's dot. Two clips, each with a screw, keep it down, and it turns freely.")
    if drive == "crank":
        step("Screw the crank's tower over the drive gear: three screws from under the deck, into nuts in its foot. The shaft goes down through it, into the gear's six sides.",
             (["tower"], UP * 70, 0), (["crank-shaft"], UP * 130, 0), hold=2.2, short="Three screws from under the deck go into nuts in its foot. The shaft goes down through it, into the gear.")
        step("The arm and the knob go on the shaft: each with a cap and a screw.", (["crank-arm"], UP * 50, 0), (["crank-cap-1"], UP * 75, 0), (["knob"], UP * 80, 0), (["crank-cap-2"], UP * 105, 0), short="A cap and a screw hold each.")
        run = "turn the crank clockwise: a little more than one turn a second. If it gets stiff, turn it back a turn and go on."
    else:
        step("Slide the motor into its head. Two short screws from below hold it. Push the coupling onto its shaft, flat side to flat side.", (["motor-head", "coupling"], UP * 40, UP * 70), hold=2.2, short="Two short screws from below hold it. Push the coupling onto its shaft, flat side to flat side.")
        step("Set the head over the drive gear, until the coupling sits in the gear's six sides: three screws from under the deck, into nuts in its foot.", (["motor-head", "coupling"], 0, 0), hold=2.2, short="The coupling goes into the gear's six sides. Three screws from under the deck go into nuts in its foot.")
        step("Load the program from firmware/sorter onto the Arduino, and wire it as the top of sorter.ino says. Button and light go in the hood's top, the Arduino, without its pins, slides between its two ribs, and the motor driver, wrapped in tape, lies beside it: a drop of hot glue keeps each in place. "
             "The cable leaves through the hole behind, and two screws hold the hood.", (["hood"], UP * 90, 0), hold=2.8,
             short="Wire it as the top of sorter.ino says. Two screws hold the hood.", more="what goes where", warn="Wrap the motor driver in tape.")
        run = "press the button; the cup should turn clockwise, seen from above (if not, swap the motor's two wires). It backs off from a jam by itself, and stops after three minutes. If the light blinks, a case hangs: free it, then press again."
    step("Push the nine boxes in between the posts: their names say where they go. The .22s come down their own shaft into the first one; the last, behind, catches a case that misses its pocket.",
         (of("box-"), lambda n, k: out_(box(k), 90), 0), hold=2.8, short="Their names say where they go. The one for missed cases goes behind.")
    steps.append(dict(caption="Set the two fine blades: turn their thumb wheels, 0.05 mm a notch, until your shortest fired 9mm just touches the 9mm blade and your longest .38 TPC passes under it; "
                              "the .38 TPC should touch the next one. Then tighten the nuts on top.", short="Turn the thumb wheels until your shortest fired 9mm touches its blade and your longest .38 TPC passes under it, touching the next. Tighten the nuts.", set={k: dict(hl=1) for k in of("blade-fine", "thumb-wheel")}, duration=.6, hold=4))
    steps.append(dict(caption=f"Pour in a handful, up to {R.EACH * len(S.CASES)} cases: then {run} Empty the .308 box when a dozen are in it.",
                      short=(f"At most {R.EACH * len(S.CASES)} cases: crank clockwise, back a turn if it's stiff. Empty the .308 box after 12." if drive == "crank" else f"At most {R.EACH * len(S.CASES)} cases: press the button. Empty the .308 box after 12."), more="how fast" if drive == "crank" else "which way, the light",
                      warn="Take out any live rounds first.",
                      set={k: dict(hl=1) for k in (("crank-arm", "knob") if drive == "crank" else ("hood",))}, duration=.6, hold=4))
    assert set(start) == set(place), set(place) - set(start)
    items = [dict(id=k, file=v["file"], name=v["name"], color=v["color"], at=start[k].round(2).tolist(), **({} if k == "base" else {"alpha": 0})) for k, v in place.items()]
    return dict(name="Assembly", variants=[VARIANT[drive]], items=items, steps=steps)


# ---------------------------------------------------------------- the routes
def tube(path, r, seg=8):
    """A round line of radius r along a path."""
    path = np.asarray(path, float); t = np.gradient(path, axis=0); t /= np.linalg.norm(t, axis=1)[:, None]; n = len(path)
    u = np.cross(t[0], [0, 0, 1] if abs(t[0][2]) < .9 else [1, 0, 0]); rings = []
    for p, d in zip(path, t):                                        # carried along, so it doesn't twist
        u = u - d * (u @ d); u /= np.linalg.norm(u); w = np.cross(d, u); a = 2 * np.pi * np.arange(seg) / seg
        rings.append(p + r * (np.outer(np.cos(a), u) + np.outer(np.sin(a), w)))
    q = lambda i, j: i * seg + j % seg; f = []                       # noqa: E731
    for i in range(n - 1):
        for j in range(seg): f += [(q(i, j), q(i, j + 1), q(i + 1, j + 1)), (q(i, j), q(i + 1, j + 1), q(i + 1, j))]
    for j in range(1, seg - 1): f += [(0, j + 1, j), (q(n - 1, 0), q(n - 1, j), q(n - 1, j + 1))]
    return trimesh.Trimesh(np.concatenate(rings), f, process=False)


def routes(pours):
    """Per caliber: the quickest way out of the pile and into the right box that a case took, as a line."""
    best, centre = {}, D.world((0, 0, 0)); uphill = D.world((0, 1, 0)) - centre
    for head, _, cases in pours:
        for c, x in zip(head["cases"], cases):
            if c.get("bin") != c["id"]: continue
            mid = x[:, :3] + x[:, 3:] * c["length"] / 2; end = int(c["at"] * head["fps"]) - c["first"]
            p = mid[:end] - TABLE - centre; low = np.flatnonzero((p @ uphill < -25) & (p @ UP > 0))      # the pile lies in the lower part of the cup
            if len(low) and (c["id"] not in best or end - low[-1] < len(best[c["id"]])): best[c["id"]] = mid[low[-1]:end + 1]
    out = {}
    for cid, p in best.items():
        keep = [p[0]]                                                # points 4 mm apart, then smoothed
        for q in p[1:]:
            if np.linalg.norm(q - keep[-1]) > 4: keep.append(q)
        p = np.array(keep)
        for _ in range(2): p[1:-1] = (p[:-2] + 2 * p[1:-1] + p[2:]) / 4
        out[cid] = f"{OUT}/{cid}_route.stl"; tube(p, 1.7).export(HERE / out[cid])
    return out


# ---------------------------------------------------------------- config.json
NOTE = ("Tested in a physics simulation only, not as a machine: every fit and the height of every blade is a calculation until someone builds it. "
        "For fired, empty cases: check the pile for live rounds before pouring.")


def specs(cid, known, test):
    """What pushes this caliber out of the wheel, and by how much."""
    k = [s[0] for s in D.STATIONS].index(cid); z, high = D.STATIONS[k][2], S.CASES[cid][2]; low = high - S.SHORTER[cid]; out = {}
    if cid == "22-lr": out["Leaves"] = "through a slit in the deck and down its own shaft into its box; one that misses it goes on to the sweeper, into the last box"
    else: out["Leaves at"] = f"blade {k} of {len(D.STATIONS) - 1}, {z:g} mm over the wheel's floor"
    out["Case length"] = f"{low:.2f} to {high:.2f} mm in the test"
    if k > 1:
        above, _, over, _ = D.STATIONS[k - 1]; out["Passes under"] = f"the {known[above]['name'] if above in known else 'once-more'} blade at {over:g} mm, with {over - high:.2f} mm to spare"
    if cid != "22-lr": out["Caught by"] = f"at least {low - z:.2f} mm"
    return {**out, "In the test": f"{test['calibers'][cid]} of {test['cases'] // len(S.CASES)} reached the right box", "The line": f"the way one {known[cid]['name']} case took in the test"}


def main():
    index = json.loads((HERE / "pours" / "index.json").read_text()); pours = [R.read(HERE / p["file"]) for p in index["pours"]]
    if index["sim"] != R.fingerprint(): print("warning: the test or the design changed since the pours were recorded: run simulation/record.py")
    known = ammo.load()
    rep, wrong = P.checks()
    if wrong: raise SystemExit("\n".join(wrong))
    for p in P.parts(): save(P.printed(p), HERE / OUT / f"{p.key}.stl")
    place, way = standing(known), routes(pours); files = {p.key: f"{OUT}/{p.key}.stl" for p in P.parts()}
    est = lambda k: dict(time=SLICED[k][0], g=SLICED[k][1], **{"nozzle_0.6": dict(time=SLICED[k][2], g=SLICED[k][3])})             # noqa: E731
    color = lambda key: next(v["color"] for k, v in place.items() if k == key or k.rsplit("-", 1)[0] == key)                       # noqa: E731
    prints = [dict(id=p.key, groups=groups_of(p.key), name=p.name, file=files[p.key], color=PALE if p.key.startswith(("blade", "thumb")) else color(p.key), qty=1 + len(p.more), **est(p.key), **({"mat": "petg"} if p.material == "PETG" else {}),
                   **({"light": True} if p.key.startswith(LIGHT) else {}), **({"brim": BRIM[p.key]} if p.key in BRIM else {}), **({"variants": [VARIANT[p.drive]]} if p.drive else {})) for p in P.parts()]
    plates = lambda drive: [dict(name=name, file=f"{OUT}/print-{key}.3mf", material=mat, parts=[files[k] for k in ks], note=note, **({"short": SHORT[key]} if key in SHORT else {})) for key, name, mat, ks, note, of in PRINTS if of in ("", drive)]       # noqa: E731
    for drive in VARIANT: assert sorted(f for r in plates(drive) for f in r["parts"]) == sorted(files[p.key] for p in P.parts() if p.drive in ("", drive) for _ in range(1 + len(p.more))), "PRINTS doesn't have every part"
    items, tall = [], sorted(S.CASES, key=lambda c: S.CASES[c][2])   # from the shortest case to the longest
    rub = rubs(place)
    shared = dict(parts=list(place.values()), rubs=rub, print_parts=prints, print_source=SOURCE, animations=[assembly(place, drive) for drive in VARIANT], note=NOTE)
    for cid in tall:
        rim, body, length, _, neck = S.CASES[cid]
        c = dict(id=cid, name=known[cid]["name"], label=known[cid]["label"], color=known[cid]["color"], cartridge=known[cid]["cartridge"], files={"insert": way[cid], "motor": way[cid]}, stl=CP.stl_zip(HERE.name, "v7"),
                 **shared, print_files=plates("crank"), buy=[list(r) for r in BUY["crank"]], specs=specs(cid, known, index["test"]), **({"spec_shorts": {"Leaves": "down its own shaft into its box"}} if cid == "22-lr" else {}), case=dict(rim=rim, body=body, length=length, **({"neck": neck} if neck else {})))
        items.append({**c, "variant_fields": {"motor": {**c, "print_files": plates("motor"), "buy": [list(r) for r in BUY["motor"]]}}})
    above = [v["name"] for k, v in place.items() if k in ("cup", "deck", "bar", "clip-1", "clip-2", "tower", "crank-shaft", "crank-arm", "knob", "crank-cap-1", "crank-cap-2", "motor-head", "coupling", "hood", "drive-gear")]
    view = lambda x, y, z, look, faint=(): dict(box=[[x[0], y[0], z[0]], [x[1], y[1], z[1]]], look=look, **({"faint": faint} if faint else {}))       # noqa: E731
    arm, xy = P.crank_out() / P.ARM_R, P.drive_xy(); out = D.world((*arm, 0)) - D.world((0, 0, 0)); r3 = lambda v: [round(float(x), 3) for x in v]       # noqa: E731  the knob's circle, for the hand on it
    crank = dict(at=r3(D.world((*xy, P.ARM_Z[1] + 14)) + TABLE), u=r3(out), v=r3(np.cross(UP, out)), r=P.ARM_R, times=-P.RING / P.DRIVE)
    (HERE / "live.json").write_text(json.dumps({**L.machine(), "crank": crank}, separators=(",", ":")) + "\n")
    CP.save(HERE / "config.json", {
        "about": "Written by generator/build.py: don't edit by hand.", "angle": [-2.35, .38], "unit": "Machine", "variants": {"insert": "Crank", "motor": "Motor"}, "print": {"profiles": PROFILES, "settings": SETTINGS},
        "groups": [{"id": i, "name": n} for i, (n, *_) in GROUPS.items()],
        "versions": {"v7": {"title": "nearly twice as fast: a pour in 24 seconds", "version": "7", "friction_max_n": RB.legend_end(most_drag(place, rub)), "calibers": items}},
        "simulation": {"pours": [dict(n=p["seed"] - R.SEEDS[0] + 1, **{k: v for k, v in p.items() if k != "seed"}) for p in index["pours"]], "test": index["test"], "live": "live.json",
                       "views": {"All": view((-118, 122), (-135, 130), (0, 302), [-2.4, .3]), "Cup": view((-85, 85), (-75, 88), (150, 290), [-1.75, .75]),
                                 "Chute": view((-80, 30), (-20, 85), (62, 256), [2.2, .3]), "Wheel": view((-118, 118), (-118, 118), (20, 140), [-1.9, .6], above),
                                 "Blades": view((-105, 0), (-108, 5), (45, 112), [-2.45, .22], above)}}})
    (HERE / OUT / "checks.json").write_text(json.dumps(rep, indent=1) + "\n")
    print(f"{len(place)} parts in {len(files)} files, {len(way)} routes; config.json {(HERE / 'config.json').stat().st_size / 1000:.0f} kB")
    refresh_viewer()


if __name__ == "__main__":
    main()
