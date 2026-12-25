"""The cartridge sorter for the printer and the viewer: its STL files and config.json.

    python3 products/cartridge-sorter/generator/build.py        (tools/build_all.py runs it, then tools/print_3mf.py)

models/v3/<part>.stl is a part the way it prints; models/v3/_assembly/ has every part as it stands in the machine, for the
viewer: a part that turns with its axis through the file's origin. parts.py makes them all. A route per caliber
(models/v3/<caliber>_route.stl) is the way one case went in the recorded pours, from the pile to its box. The pours
(pours/*.pour.gz) are simulation/record.py's, which takes minutes; this only reads them.

Axes, in config.json and the files of _assembly: the machine's (sorter.py), but z from the table up.
"""
import json
import sys
from pathlib import Path

import numpy as np
import trimesh

HERE = Path(__file__).resolve().parent.parent
ROOT = HERE.parent.parent
sys.path[:0] = [str(HERE / "simulation"), str(ROOT / "tools"), str(HERE / "generator")]
import configpack as CP                                              # noqa: E402
import parts as P                                                    # noqa: E402
import record as R                                                   # noqa: E402
import sorter as D                                                   # noqa: E402
import sorter_sim as S                                               # noqa: E402
from geometry import refresh_viewer, save                            # noqa: E402

OUT = "models/v3"
TABLE = np.array([0, 0, -D.BASE_Z])                                  # from the machine's axes to the table's
UP = D.UP                                                            # out of the deck

# PrusaSlicer 2.7.2 estimates per part, as printed: time and grams with a 0.4 mm nozzle (0.2 mm layers, 0.45 mm lines), then with a
# 0.6 mm one (0.3 mm layers, 0.65 mm lines). LIGHT parts have 2 perimeters, 10 % gyroid, 4 top and 3 bottom layers; the others 3
# perimeters (0.6: 2), 15 %, 5 and 4. Speeds, mm/s (MK3S class): perimeters 45, outer and small ones 25, infill 80, top 40, bridges
# 40, first layer 20, travel 180. No brims, no supports. Refreshed by hand after a change (tools/estimates.py tells which).
SLICED = {
    "axle": ("1h04", 15.6, "0h34", 17.4), "base": ("4h08", 53.2, "2h35", 69.7), "blade-fine": ("0h12", 2.7, "0h07", 3.3),
    "blade": ("0h08", 1.9, "0h04", 1.9), "box-22-lr": ("2h40", 30.5, "1h20", 30.5), "box-308-win": ("3h43", 41.6, "1h46", 41.5),
    "box-357-mag": ("2h41", 30.4, "1h18", 30.4), "box-38-tpc": ("2h41", 30.5, "1h18", 30.4), "box-45-acp": ("2h41", 30.4, "1h18", 30.4),
    "box-9mm-luger": ("2h39", 30.5, "1h18", 30.5), "box-again": ("2h42", 30.4, "1h16", 30.4), "box-side": ("2h37", 29.6, "1h12", 29.5),
    "box-catch": ("3h05", 33.6, "1h27", 33.6),
    "cap": ("0h05", 1.1, "0h03", 1.4), "chute": ("3h52", 46.2, "1h57", 48.0), "crank-arm": ("0h34", 6.5, "0h20", 7.3),
    "crank-shaft": ("0h55", 8.7, "0h32", 9.0), "cup-drive": ("0h54", 10.8, "0h28", 11.7), "cup": ("14h03", 194.3, "8h14", 226.0),
    "deck": ("5h34", 90.2, "3h36", 125.8), "door": ("0h21", 3.2, "0h10", 3.2), "knob": ("0h30", 5.8, "0h18", 7.4),
    "landing": ("2h07", 24.3, "1h04", 24.7), "post-1": ("0h50", 10.5, "0h27", 11.7), "post-2": ("0h56", 12.1, "0h31", 13.7),
    "post-3": ("1h15", 15.9, "0h40", 18.1), "post-4": ("0h51", 10.9, "0h28", 12.5), "post-5": ("0h51", 10.8, "0h27", 12.2),
    "post-6": ("1h00", 12.7, "0h32", 14.2), "post-7": ("0h44", 9.2, "0h24", 10.4), "post-8": ("0h55", 11.4, "0h29", 12.8),
    "thumb-wheel": ("0h05", 0.8, "0h03", 0.8), "tower": ("1h46", 21.0, "0h53", 21.7), "wheel-1": ("3h06", 49.4, "1h52", 64.6),
    "wheel-2": ("3h00", 46.1, "1h47", 59.2), "wheel-3": ("1h57", 30.4, "1h13", 41.0), "wheel-4": ("1h58", 30.7, "1h15", 41.6),
    "wheel-5": ("2h57", 45.2, "1h46", 58.1), "wheel-6": ("2h36", 35.9, "1h38", 48.7),
}
LIGHT = ("cup", "deck", "base", "knob", "wheel-", "box-")
BRIM = {"door": 5, "landing": 5}                                     # they stand on a narrow foot
SETTINGS = ("0.2 mm layers, gyroid infill; the cup, deck, base, wheel, boxes and knob with 2 perimeters, 10 % and 4 top and 3 bottom layers, everything else "
            "with 3 perimeters, 15 %, 5 and 4; a 5 mm brim on the door and the landing's wall")       # as in the 3MF files, for other slicers
PROFILES = {"0.4": {"nozzle": 0.4, "layer_height": 0.2, "extrusion_width": 0.45, "perimeters": 2, "infill": "10 % gyroid",
                    "note": "top / bottom layers 4 / 3; the chute, the posts and the small parts 3 perimeters, 15 %, 5 / 4"},
            "0.6": {"nozzle": 0.6, "layer_height": 0.3, "extrusion_width": 0.65, "perimeters": 2, "infill": "10 % gyroid",
                    "note": "about half the print time and a little more plastic"}}
SOURCE = ("PrusaSlicer 2.7.2 estimates, MK3S-class speeds: 0.4 mm nozzle, 0.2 mm layers, or 0.6 mm nozzle, 0.3 mm layers; a faster printer needs "
          "less. The big parts 2 perimeters, 10 % gyroid, the others 3 perimeters, 15 % (2 with the 0.6 mm nozzle); not a timed print")

# One 3MF file each, laid out by tools/print_3mf.py on a 256 x 256 mm bed: name, material, parts, note
POST = [f"post-{k + 1}" for k in range(len(D.POSTS))]
PRINTS = [
    ("small-parts", "Small parts", "PLA", ["blade"] * 5 + ["blade-fine"] * 2 + ["thumb-wheel"] * 2 + ["cap"] * 4 + ["crank-arm", "knob", "tower", "axle"],
     "print these first: an M3 screw should cut its own thread in the arm and the tower and hold there, and a nut should press into a thumb wheel"),
    ("petg-parts", "Parts in PETG", "PETG", ["cup-drive", "door", "crank-shaft"],
     "the gears that carry the load, and the door, whose thin leaf has to spring: it stands on its edge, with a 5 mm brim"),
    ("chute", "Chute, landing and a box", "PLA", ["chute", "landing", "box-catch"], "as they stand in the machine, without supports; a 5 mm brim on the landing. Clear plastic lets you see a case that hangs"),
    ("posts", "Posts", "PLA", POST, "lying down, their number up"),
    ("base", "Base", "PLA", ["base"], "flat, its numbers up"),
    ("deck", "Deck", "PLA", ["deck"], "flat, the rail up. The widest part, 252 mm: no brim and no skirt"),
    ("cup", "Cup", "PLA", ["cup"], "open side up. The longest print. PrusaSlicer warns of floating bridges: they are ten short ones, 13 mm long, and need no supports"),
    ("wheel-1", "Wheel, plates 1 and 2", "PLA", ["wheel-1", "wheel-2"], "flat, their pins up"),
    ("wheel-2", "Wheel, plates 3 and 4", "PLA", ["wheel-3", "wheel-4"], "flat, their pins up"),
    ("wheel-3", "Wheel, plates 5 and 6", "PLA", ["wheel-5", "wheel-6"], "flat; plate 6 has the gear on top"),
    ("boxes-1", "Boxes, .308 to .45", "PLA", ["box-308-win", "box-again", "box-357-mag", "box-45-acp"], "open side up; their calibers' colours, if you like"),
    ("boxes-2", "Boxes, 9mm to .22", "PLA", ["box-9mm-luger", "box-38-tpc", "box-22-lr", "box-side"], "open side up; the last one hangs beside the wheel"),
]
BUY = [["Screws", "46 of M3 × 12 mm, countersunk: they cut their own thread"], ["Long screws", "2 of M3 × 20 mm, countersunk, for the two fine blades"],
       ["Nuts", "4 of M3, for the same two"], ["Skewer", "a wooden one, 3 mm thick, to free a jam"]]

PALE, FRAME, DARK, CLEAR = "#C2C9C5", "#7F8985", "#4E5653", "#A9C4CC"
MIX = lambda c, k: "#" + "".join(f"{int(int(c[i:i + 2], 16) * k + 18):02X}" for i in (1, 3, 5))      # noqa: E731  a colour, darker


# ---------------------------------------------------------------- the parts in the machine
def standing(known):
    """Every part as it stands: {id: config.json's entry}. spin: it turns about this axis by a track of the recording, times "times"; clear:
    see-through while it runs."""
    out, axes = {}, {"cup": (D.world((0, 0, 0)), UP, 1.0), "wheel": (np.zeros(3), np.array([0, 0, 1.0]), -1.0),
                     "crank": (D.world((P.CRANK_X, 0, 0)), UP, -P.CUP_TEETH / P.CRANK_TEETH)}
    name = {**{k: c["name"] for k, c in known.items()}, "again": "once more", "catch": "missed"}
    color = {**{k: c["color"] for k, c in known.items()}, "again": "#D5DAD7", "catch": "#D5DAD7"}
    plain, fine = ([s[0] for s in D.STATIONS if (s[3] > 3) == f] for f in (False, True))
    look = {"cup": (PALE, .22), "deck": (FRAME, .16), "chute": (CLEAR, .22), "landing": (CLEAR, .22), "door": ("#D9A441", .6), "tower": (FRAME, .5)}
    dark = ("cup-drive", "axle", "base", "crank-shaft", "knob", "cap")
    for p in P.parts():
        for i, solid in enumerate([p.solid, *p.more]):
            kind, _, of = p.key.partition("-"); at, more = np.zeros(3), {}
            moves = {"cap": ("wheel", "cup", "crank", "crank")[i]}.get(p.key, p.moves) if p.key == "cap" else p.moves
            if moves: at, axis, times = axes[moves]; more = dict(spin=[round(float(v), 5) for v in axis], track="turn", times=round(times, 3))
            if p.key == "door": at, more = np.array([D.HOLE_X[0], 0, D.door_pivot()]), dict(spin=[0, -1, 0], track="door")
            col, clear = look.get(p.key, (DARK if p.key in dark else FRAME if kind == "post" else PALE, None)); label = p.name
            if kind == "blade": c = (fine if of else plain)[i]; label, col = f"Blade, {name[c]}", color[c]
            if kind == "cap": label = f"Cap, {('wheel', 'cup', 'crank', 'knob')[i]}"
            if kind == "thumb": label, col = f"Thumb wheel, {name[fine[i]]}", MIX(color[fine[i]], .8)
            if kind == "box": c = "22-lr" if of == "side" else of; label, col, clear = f"{'Side box' if of == 'side' else 'Box'}, {name[c]}", MIX(color[c], .62), .3 if of == "side" else .55
            key = p.key + (f"-{i + 1}" if p.more else ""); save(solid.translate(-at), HERE / OUT / "_assembly" / f"{key}.stl", rest=False)
            out[key] = dict(file=f"{OUT}/_assembly/{key}.stl", at=[round(float(v), 3) for v in at + TABLE], name=label, color=col, g=SLICED[p.key][1],
                            **({"clear": clear} if clear else {}), **more)
    assert set(D.BOXES) == {k[4:] for k in out if k.startswith("box-")} - {"side"}
    return out


# ---------------------------------------------------------------- putting it together
def assembly(place):
    """config.json's animation: each step brings its parts from beside their place into it."""
    of = lambda *starts: [k for k in place if k.startswith(starts)]                 # noqa: E731
    at = {k: np.array(v["at"]) for k, v in place.items()}; now, steps = {k: at[k] for k in place}, []
    start = {k: at[k] for k in ("base",)}
    AIR, DECK = np.array([0, 150.0, 70]), UP * 130

    def step(caption, *moves, hold=1.6, duration=1.4):
        """moves: (parts, where they come from, where they go to, from their places)"""
        sets = {}
        for keys, come, go in moves:
            for n, k in enumerate(keys):
                c = come(n, k) if callable(come) else come; g = np.asarray(go, float)
                if k not in start: start[k] = at[k] + g + c
                now[k] = at[k] + g; sets[k] = dict(at=now[k].round(2).tolist(), alpha=1)
        steps.append(dict(caption=caption, set=sets, duration=duration, hold=hold))
    out_ = lambda b, r, z=0.0: np.array([*D.at(r, b), z])                           # noqa: E731  outwards at a bearing
    tip = {s[0]: s[1] + D.POST_AT for s in D.STATIONS}
    plain, fine = [s[0] for s in D.STATIONS if s[3] < 3], [s[0] for s in D.STATIONS if s[3] > 3]
    bearing = lambda k: tip[(fine if "fine" in k or "thumb" in k else plain)[int(k.split("-")[-1]) - 1]]          # noqa: E731
    box = lambda k: D.box_middle(D.BOXES.index(k[4:]))                                                             # noqa: E731
    step("Screw the axle to the base: one screw from below. Its flat side fits the hole one way only.", (["axle"], (0, 0, 90), 0))
    step("Stand the eight posts on the arms: post 1 on arm 1, and so on, each with two screws from below.", (of("post-"), (0, 0, 70), 0))
    step("Stack the wheel's six plates on the axle: plate 1 first, the pins of each in the holes of the next.", (of("wheel-"), lambda n, k: np.array([0, 0, 60 + 22 * n]), 0), hold=2)
    step("Close it with a cap and a screw: the wheel should now turn freely, without wobbling.", (["cap-1"], (0, 0, 60), 0))
    step("Screw the door to the chute: two screws, its thin leaf down. It gives way when a case is still halfway in as the wheel moves on.",
         (["chute"], (0, 0, 0), AIR), (["door"], (60, 0, 0), AIR))
    step("Screw the chute onto the landing: two screws from above. The landing keeps a falling case in its pocket.", (["landing"], (0, 0, -60), AIR))
    step("Set them between posts 8 and 1: four screws, from the sides.", (["chute", "door", "landing"], 0, 0))
    step("Push the five plain blades in: from outside, between the wheel's plates, each onto the shelf of its post, with one screw. They are all the same; the posts give them their heights.",
         ([k for k in of("blade-") if "fine" not in k], lambda n, k: out_(bearing(k), 60), 0), hold=2.4)
    step("The blades for 9mm and .38 TPC stand on thumb wheels: a long screw comes up through the shelf, then the thumb wheel with a nut in it, the blade, and a nut on top.",
         (of("blade-fine", "thumb-wheel"), lambda n, k: out_(bearing(k), 60), 0), hold=2.8)
    step("Put the crank's shaft into its tower: from below. Its hollow end goes over the pin on the deck, and three screws hold the tower, from under the deck.",
         (["deck"], (0, 0, 0), DECK), (["crank-shaft"], UP * 40, DECK), (["tower"], UP * 90, DECK), hold=2.2)
    step("Push the cup's drive up through the deck: from below. A strip of tape holds it until the cup is on.", (["cup-drive"], -UP * 60, DECK))
    step("Lay the deck on posts 3 to 6 and the chute: nine screws from above. On the way down the two bevel gears meet, a dotted tooth in a dotted gap; otherwise the wheel is half a pocket off.",
         (["deck", "crank-shaft", "tower", "cup-drive"], 0, 0), hold=2.8)
    step("Set the cup on the drive's five sides: any way round. A cap and a screw hold it.", (["cup"], UP * 110, 0), (["cap-2"], UP * 170, 0))
    step("The arm and the knob go on the crank: each with a cap and a screw.", (["crank-arm"], UP * 50, 0), (["cap-3"], UP * 75, 0), (["knob"], UP * 80, 0), (["cap-4"], UP * 105, 0))
    step("Push the eight boxes in between the posts: their names say where they go, from the high one for .308 behind on the right, clockwise. The last of them, behind, catches a case that misses its pocket. "
         "The ninth box hangs beside the wheel, under the deck: most .22s drop straight into it.",
         ([k for k in of("box-") if k != "box-side"], lambda n, k: out_(box(k), 90), 0), (["box-side"], (90, 0, 0), 0), hold=2.8)
    steps.append(dict(caption="Set the two fine blades: turn their thumb wheels, 0.05 mm a notch, until your shortest fired 9mm just touches the 9mm blade and your longest .38 TPC passes under it; "
                              "the .38 TPC should touch the next one. Then tighten the nuts on top.", set={k: dict(hl=1) for k in of("blade-fine", "thumb-wheel")}, duration=.6, hold=4))
    steps.append(dict(caption="Pour in up to 48 cases and turn the crank clockwise: about two turns in three seconds. Empty the .308 box when a dozen are in it. If it gets stiff, turn it back half a turn and go on. If a case hangs in the chute, "
                              "push it up with the skewer, through the slit in the chute's back.", set={k: dict(hl=1) for k in ("crank-arm", "knob")}, duration=.6, hold=4))
    assert set(start) == set(place), set(place) - set(start)
    items = [dict(id=k, file=v["file"], name=v["name"], color=v["color"], at=start[k].round(2).tolist(), **({} if k == "base" else {"alpha": 0})) for k, v in place.items()]
    return dict(name="Assembly", items=items, steps=steps)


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
            p = mid[:end] - TABLE - centre; low = np.flatnonzero((p @ uphill < -60) & (p @ UP > 0))      # the pile lies in the lower part of the cup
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
    k = [s[0] for s in D.STATIONS].index(cid); z, high = D.STATIONS[k][2], S.CASES[cid][2]; low = high - S.SHORTER.get(cid, .3); out = {}
    if cid == "22-lr": out["Leaves"] = "through a slit in the deck, into the box beside the wheel; one that misses it goes on to the last blade"
    else: out["Leaves at"] = f"blade {k + 1} of {len(D.STATIONS)}, {z:g} mm over the wheel's floor"
    out["Case length"] = f"{low:.2f} to {high:.2f} mm in the test"
    if k and cid != "22-lr":
        above, _, over, _ = D.STATIONS[k - 1]; out["Passes under"] = f"the {known[above]['name'] if above in known else 'once-more'} blade at {over:g} mm, with {over - high:.2f} mm to spare"
    if cid != "22-lr": out["Caught by"] = f"at least {low - z:.2f} mm"
    return {**out, "In the test": f"{test['calibers'][cid]} of {test['cases'] // len(S.CASES)} reached the right box", "The line": f"the way one {known[cid]['name']} case took in the test"}


def main():
    index = json.loads((HERE / "pours" / "index.json").read_text()); pours = [R.read(HERE / p["file"]) for p in index["pours"]]
    if index["sim"] != R.fingerprint(): print("warning: the test or the design changed since the pours were recorded: run simulation/record.py")
    known = {c["id"]: c for c in json.loads((ROOT / "calibers.json").read_text())["calibers"]}
    rep, wrong = P.checks()
    if wrong: raise SystemExit("\n".join(wrong))
    for p in P.parts(): save(P.printed(p), HERE / OUT / f"{p.key}.stl")
    place, way = standing(known), routes(pours); files = {p.key: f"{OUT}/{p.key}.stl" for p in P.parts()}
    est = lambda k: dict(time=SLICED[k][0], g=SLICED[k][1], **{"nozzle_0.6": dict(time=SLICED[k][2], g=SLICED[k][3])})             # noqa: E731
    color = lambda key: next(v["color"] for k, v in place.items() if k == key or k.rsplit("-", 1)[0] == key)                       # noqa: E731
    prints = [dict(name=p.name, file=files[p.key], color=PALE if p.key.startswith(("blade", "thumb")) else color(p.key), **est(p.key), **({"qty": 1 + len(p.more)} if p.more else {}), **({"mat": "petg"} if p.material == "PETG" else {}),
                   **({"light": True} if p.key.startswith(LIGHT) and p.key != "cup-drive" else {}), **({"brim": BRIM[p.key]} if p.key in BRIM else {})) for p in P.parts()]
    assert sorted(k for _, _, _, ks, _ in PRINTS for k in ks) == sorted(p.key for p in P.parts() for _ in range(1 + len(p.more))), "PRINTS doesn't have every part"
    items, tall = [], sorted(S.CASES, key=lambda c: S.CASES[c][2])   # from the shortest case to the longest
    shared = dict(parts=list(place.values()), print_parts=prints, print_source=SOURCE, buy=BUY, animations=[assembly(place)], note=NOTE,
                  print_files=[dict(name=name, file=f"{OUT}/print-{key}.3mf", material=mat, parts=[files[k] for k in ks], note=note) for key, name, mat, ks, note in PRINTS])
    for cid in tall:
        rim, body, length, _, neck = S.CASES[cid]
        items.append(dict(id=cid, name=known[cid]["name"], label=known[cid]["label"], color=known[cid]["color"], cartridge=known[cid]["cartridge"], files={"insert": way[cid]}, stl=CP.stl_zip(HERE.name, "v3"),
                          **shared, specs=specs(cid, known, index["test"]), case=dict(rim=rim, body=body, length=length, **({"neck": neck} if neck else {}))))
    above = [v["name"] for k, v in place.items() if k in ("cup", "cup-drive", "deck", "tower", "crank-shaft", "crank-arm", "knob", "box-side", "cap-2", "cap-3", "cap-4")]
    view = lambda x, y, z, look, faint=(): dict(box=[[x[0], y[0], z[0]], [x[1], y[1], z[1]]], look=look, **({"faint": faint} if faint else {}))       # noqa: E731
    CP.save(HERE / "config.json", {
        "about": "Written by generator/build.py: don't edit by hand.", "angle": [-2.35, .38], "unit": "Machine", "print": {"profiles": PROFILES, "settings": SETTINGS},
        "versions": {"v3": {"title": "a bigger pile, a box for strays", "version": "3", "calibers": items}},
        "simulation": {"pours": [dict(n=p["seed"] - R.SEEDS[0] + 1, **{k: v for k, v in p.items() if k != "seed"}) for p in index["pours"]], "test": index["test"],
                       "views": {"All": view((-110, 150), (-140, 115), (0, 277), [-2.4, .3]), "Cup": view((-112, 112), (-120, 80), (120, 260), [-1.75, .75]),
                                 "Chute": view((-45, 45), (0, 60), (45, 230), [2.2, .3]), "Wheel": view((-118, 118), (-118, 118), (20, 140), [-1.9, .6], above),
                                 "Blades": view((-105, 0), (-108, 5), (45, 112), [-2.45, .22], above)}}})
    (HERE / OUT / "checks.json").write_text(json.dumps(rep, indent=1) + "\n")
    print(f"{len(place)} parts in {len(files)} files, {len(way)} routes; config.json {(HERE / 'config.json').stat().st_size / 1000:.0f} kB")
    refresh_viewer()


if __name__ == "__main__":
    main()
