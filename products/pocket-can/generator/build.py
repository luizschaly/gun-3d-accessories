"""The pocket can for the printer and the viewer: its STL files and config.json.

    python3 products/pocket-can/generator/build.py        (tools/build_all.py runs it, then tools/print_3mf.py)

models/v1/<caliber>_<part>.stl is a part as it prints: base and base-plain (without the coloured ring), lid, inlay (both halves), ring, and the two pieces of the lock's test. can.py makes them, and checks.py looks at every one before it is written. The can comes
with a ring in the caliber's colour or without: config.json's variant "insert" is the one with it, "plain" the other.

In config.json: mm, z up from what the can stands on, the can's axis at x, y = 0. The lid is drawn shut; "turns" is what opens it.
"""
import json
import shutil
import sys
from pathlib import Path

import can as C
import checks as K
from geometry import refresh_viewer, save
from pool import pmap
import configpack as CP
import nose as N
import rubs as RB

HERE = Path(__file__).resolve().parent.parent
VERSION = "v1"
OUT = f"models/{VERSION}"

# PrusaSlicer 2.7.2 estimates per part, as printed: time and grams with a 0.4 mm nozzle (0.2 mm layers, 0.45 mm lines), then with a 0.6 mm one (0.3 mm layers, 0.65 mm lines, 2 perimeters). 3 perimeters, 15 % gyroid, 5 top and 4 bottom layers,
# PETG at 1.27 g/cm3. Speeds, mm/s (MK3S class): perimeters 45, outer and small ones 25, infill 80, top 40, bridges 40, first layer 20, travel 180. No brims, no supports. Refreshed by hand after a change (tools/estimates.py tells which).
SLICED = {
    "9mm-luger": {"base": ("2h39", 26.8, "1h21", 27.8), "base-plain": ("2h39", 26.9, "1h21", 28.1), "lid": ("1h33", 20.6, "0h48", 21.7), "inlay": ("0h04", 0.7, "0h02", 0.7), "ring": ("0h04", 0.6, "0h02", 0.6), "test-lock-base": ("0h53", 9.1, "0h27", 9.6), "test-lock-lid": ("0h23", 3.9, "0h12", 4.0)},
    "45-acp": {"base": ("3h16", 35.5, "1h43", 36.9), "base-plain": ("3h14", 35.5, "1h42", 37.1), "lid": ("1h56", 26.1, "1h01", 27.9), "inlay": ("0h04", 0.7, "0h02", 0.7), "ring": ("0h05", 0.6, "0h02", 0.6), "test-lock-base": ("1h06", 11.5, "0h33", 12.0), "test-lock-lid": ("0h26", 4.5, "0h14", 4.6)},
    "38-tpc": {"base": ("2h41", 26.8, "1h21", 27.9), "base-plain": ("2h40", 26.9, "1h21", 28.1), "lid": ("1h33", 20.6, "0h48", 21.6), "inlay": ("0h04", 0.7, "0h02", 0.7), "ring": ("0h04", 0.6, "0h02", 0.6), "test-lock-base": ("0h53", 9.1, "0h27", 9.6), "test-lock-lid": ("0h23", 3.9, "0h12", 4.0)},
    "38-spl": {"base": ("3h11", 32.2, "1h36", 33.0), "base-plain": ("3h10", 32.2, "1h35", 33.2), "lid": ("1h40", 20.9, "0h53", 22.5), "inlay": ("0h04", 0.7, "0h02", 0.7), "ring": ("0h04", 0.6, "0h02", 0.6), "test-lock-base": ("1h01", 10.6, "0h31", 11.2), "test-lock-lid": ("0h22", 3.5, "0h12", 3.5)},
    "357-mag": {"base": ("3h10", 32.2, "1h36", 33.2), "base-plain": ("3h10", 32.2, "1h35", 33.5), "lid": ("1h43", 20.8, "0h54", 22.3), "inlay": ("0h04", 0.7, "0h02", 0.7), "ring": ("0h04", 0.6, "0h02", 0.6), "test-lock-base": ("1h01", 10.6, "0h31", 11.2), "test-lock-lid": ("0h22", 3.5, "0h12", 3.5)},
    "22-lr": {"base": ("2h04", 17.4, "0h59", 18.0), "base-plain": ("2h04", 17.4, "0h59", 18.2), "lid": ("1h06", 14.2, "0h36", 15.5), "inlay": ("0h04", 0.7, "0h02", 0.7), "ring": ("0h04", 0.5, "0h02", 0.5), "test-lock-base": ("0h39", 6.6, "0h20", 6.9), "test-lock-lid": ("0h20", 3.2, "0h11", 3.2)},
    "308-win": {"base": ("5h34", 61.2, "2h55", 62.8), "base-plain": ("5h35", 61.5, "2h56", 63.3), "lid": ("2h47", 33.9, "1h28", 35.9), "inlay": ("0h04", 0.7, "0h02", 0.7), "ring": ("0h05", 0.6, "0h02", 0.6), "test-lock-base": ("1h08", 12.7, "0h36", 13.4), "test-lock-lid": ("0h25", 4.0, "0h13", 4.0)},
}
SETTINGS = "PETG, 0.2 mm layers, 3 perimeters, 15 % gyroid infill, 5 solid layers on top and 4 below; no supports and no brim"      # as in the 3MF files, for other slicers
PROFILES = {"0.4": {"nozzle": 0.4, "layer_height": 0.2, "extrusion_width": 0.45, "perimeters": 3, "infill": "15 % gyroid", "note": "top / bottom layers 5 / 4"},
            "0.6": {"nozzle": 0.6, "layer_height": 0.3, "extrusion_width": 0.65, "perimeters": 2, "infill": "15 % gyroid", "note": "quicker; the clicks are drawn for the 0.4 mm nozzle"}}
SOURCE = "PrusaSlicer 2.7.2 estimates, MK3S-class speeds: 0.4 mm nozzle, 0.2 mm layers, 3 perimeters, or 0.6 mm nozzle, 0.3 mm layers, 2 perimeters; 15 % gyroid. A faster printer needs less; not a timed print"

BODY, LID, INLAY = "#C9CDD0", "#C9CDD0", "#1B1D1F"                  # the slider's light grey, and its black
# The viewer's groups of pieces, in menu order: {id: (name, the ids of its pieces)}. A piece's id is its row's. None shares one: the lid's lock is half in the base, but with it a group would be the whole can
GROUPS = {"body": ("Body", ["base", "test-lock-base"]), "lid": ("Lid and lock", ["lid", "inlay", "test-lock-lid"]), "ring": ("Accent ring", ["ring"])}
NAMES = {"base": "Base", "lid": "Lid", "inlay": "Lid's inlay, two halves", "ring": "Accent ring", "test-lock-base": "Lock test, base's half", "test-lock-lid": "Lock test, lid's half"}
GLUE = "superglue drops, one under each half of the lid's inlay, kept small: nothing else holds it"
FOAM_DISC = "a 2 mm closed-cell foam disc, {} mm across, for the hollow in the {} lid: it takes some of the rattle"


def groups_of(ident):
    groups = [g for g, (_, ids) in GROUPS.items() if ident in ids]
    assert groups, f"{ident} is in no group: add it to GROUPS"
    return groups


def made(cid):
    """Checks a caliber's can, writes its models, and gives what the checks found."""
    found = K.all_checks(cid)
    k = C.can(cid)
    for name, m in {"base": C.base(k), "base-plain": C.base(k, False), "lid": C.lid(k), "inlay": C.inlay(k), "ring": C.ring(k), **C.lock_test(k)}.items():
        save(C.printed(name, m), HERE / OUT / f"{cid}_{name}.stl")
    return found


def steps(k, file, ring):
    """config.json's animation: how a can goes together, is filled and shut."""
    up = round(k.long + 25)
    items = [{"id": "base", "file": file("base" if ring else "base-plain"), "name": "Base", "color": BODY}]
    if ring:
        items.append({"id": "ring", "file": file("ring"), "name": "Accent ring", "color": k.cal["color"], "flip": True, "at": ring_at(k, 40), "alpha": 0})
    items += [{"id": "rounds", "rounds": True, "at": [0, 0, up], "alpha": 0},
              {"id": "lid", "file": file("lid"), "flip": True, "name": "Lid", "color": LID, "at": [0, 0, round(k.z_rim + 2 * up, 2)], "alpha": 0, "turns": opens(k), "free": 1},
              {"id": "inlay", "file": file("inlay"), "name": NAMES["inlay"], "color": INLAY, "at": inlay_at(k, 2 * up + 25), "alpha": 0, "turns": opens(k), "free": 1}]
    shut = [0, 0, k.z_rim]
    out = [{"caption": "Glue the two halves of the inlay into the lid's top, one either side of the bar: a small drop in the middle of each place, then the half's straight edge under the bar's, and the round one down.", "short": "Put a small drop under each half. Its straight edge goes in first, under the bar's.",
            "set": [{"lid": {"alpha": 1}, "inlay": {"alpha": 1}}, {"inlay": {"at": inlay_at(k, 2 * up)}}], "duration": 1.2, "hold": 1.6}]
    if ring:
        out.append({"caption": "Press the ring over the base's three lugs, its three pills into the notches: it snaps over a small ridge, and the lid keeps it there.", "short": "Press it over the three lugs, its pills into the notches.",
                    "set": {"ring": {"at": ring_at(k), "alpha": 1}}, "duration": 1.4, "hold": 1.8})
    out += [{"caption": f"Put the rounds in, bullets down: {len(k.holes)} of them. Each nose finds its seat in the floor, and the head stays up to grip.", "short": f"Put in {len(k.holes)}, bullets down. Each head stays up to grip.",
             "set": {"rounds": {"at": [0, 0, 0], "alpha": 1}}, "duration": 1.6, "hold": 1.6},
            {"caption": "Set the lid on, its line over a small circle on the base: it goes down between the lugs.", "short": "Hold its line over a small circle. It goes down between the lugs.", "set": {"lid": {"at": shut}, "inlay": {"at": inlay_at(k)}}, "duration": 1.8, "hold": 1.4},
            {"caption": f"Turn it clockwise until it clicks, {round(k.turn)} degrees: the line then meets a {pill_(ring)}. To open it, turn it back past the same click. The lid is over the rounds and presses on none.",
             "short": f"Turn it clockwise until it clicks and the line meets a {pill_(ring)}.", "more": "how it opens", "set": {"lid": {"free": 0}, "inlay": {"free": 0}}, "duration": 1.4, "hold": 3}]
    return {"name": "Filling and shutting it", "variants": ["insert" if ring else "plain"], "items": items, "steps": out}


def pill_(ring) -> str:
    """What the line on the lid meets when it is shut."""
    return "coloured pill" if ring else "pill on the base"


def inlay_at(k, up=0.0):
    x, y, z, *_ = C.inlay(k).bounding_box()
    return [0, 0, round(z + up, 2)]


def ring_at(k, up=0.0):
    """The viewer turns a part over about the middle of its box, and the ring's isn't on the can's axis: it has a pill at the front and none at the back."""
    x0, y0, z0, x1, y1, _ = C.ring(k).bounding_box()
    return [round(x0 + x1, 2) + 0.0, round(y0 + y1, 2), round(z0 + up, 2)]


def opens(k):
    """How the lid turns, for the viewer: about the can's axis, so many degrees from shut to open."""
    return {"axis": [0, 0, 1], "about": [0, 0, 0], "free": round(k.turn, 2)}


def entry(cid, found, ring=True):
    """A caliber's can as config.json has it, with the coloured ring or without."""
    k = C.can(cid)
    cal, color = k.cal, k.cal["color"]
    file = lambda name: f"{OUT}/{cid}_{name}.stl"                    # noqa: E731
    sliced = lambda name: SLICED.get(cid, {}).get(name) or ("0h01", 0.1, "0h01", 0.1)      # noqa: E731  all_sliced() stops the build at one that is missing

    def row(ident, name, col, **more):
        time, g, time6, g6 = sliced(name)
        return {"id": ident, "groups": groups_of(ident), "name": NAMES[ident], "file": file(name), "time": time, "g": g, "nozzle_0.6": {"time": time6, "g": g6}, "color": col, "qty": 1, "mat": "petg", "profile": "full", **more}
    rows = [row("base", "base" if ring else "base-plain", BODY), row("lid", "lid", LID), row("inlay", "inlay", INLAY)] + ([row("ring", "ring", color)] if ring else []) + [row(t, t, c, once=True) for t, c in (("test-lock-base", BODY), ("test-lock-lid", LID))]
    whole = [r for r in rows if not r.get("once")]
    minutes = lambda t: int(t[:-3]) * 60 + int(t[-2:])               # noqa: E731
    of = lambda what: (lambda m, g: (f"{m // 60}h{m % 60:02d}", round(g, 1)))(sum(minutes(r["time"]) for r in what), sum(r["g"] for r in what))      # noqa: E731
    (time, grams), (t_time, t_grams) = of(whole), of([r for r in rows if r.get("once")])

    # taken apart: the ring over the neck, the rounds out of their holes above it, the lid over their heads; and the next can on top of all that
    ring_up = round(k.z_deck - k.z_rim + C.RING_H + 5)
    rounds_up = round(k.z_deck - k.z_floor + 14)
    lid_up = round(k.z_head + rounds_up + 8 - k.z_rim)
    parts = [{"id": "lid", "groups": groups_of("lid"), "file": file("lid"), "name": NAMES["lid"], "color": LID, "flip": True, "at": [0, 0, k.z_rim], "explode": [0, 0, lid_up], "turns": opens(k)},
             {"id": "inlay", "groups": groups_of("inlay"), "file": file("inlay"), "name": NAMES["inlay"], "color": INLAY, "at": inlay_at(k), "explode": [0, 0, lid_up + 12], "turns": opens(k)}]
    if ring:
        parts.append({"id": "ring", "groups": groups_of("ring"), "file": file("ring"), "name": NAMES["ring"], "color": color, "flip": True, "at": ring_at(k), "explode": [0, 0, ring_up]})

    plates = [{"name": "Lock test", "file": f"{OUT}/{cid}_print-test.3mf", "material": "PETG", "parts": [file("test-lock-base"), file("test-lock-lid")], "once": True,
               "note": "the lock alone, one for each caliber: it should go on between the lugs, turn with a click at both ends, and not come off when it is shut",
               "say": "Print the lock alone first, once for each caliber. Set the lid's half on the base's, turn it clockwise and back: it should click at both ends, and hold when you pull. If it is too stiff or doesn't click, change PRESS in can.py before you print a can.",
               "short": "Put the halves together and turn: it should click at both ends, and hold when you pull.", "more": "what to change if not"},
              {"name": "Base and lid", "file": f"{OUT}/{cid}_print-can{'' if ring else '-plain'}.3mf", "material": "PETG", "parts": [file("base" if ring else "base-plain"), file("lid")],
               "note": "the base upright, the lid on its top; no supports", "short": "The base stands upright and the lid lies on its top. They need no supports."},
              {"name": "Lid's inlay", "file": f"{OUT}/{cid}_print-inlay.3mf", "material": "PETG", "parts": [file("inlay")], "note": "both halves, flat, the rim up; in black, or in any dark colour", "short": "Both halves lie flat, the rim up. Print them in black, or any dark colour."}]
    if ring:
        plates.append({"name": "Accent ring", "file": f"{OUT}/{cid}_print-ring.3mf", "material": "PETG", "parts": [file("ring")], "note": "flat, its pills up, in the caliber's colour, or in any you like", "short": "It lies flat, pills up. Print it in the caliber's colour, or any you like."})

    usual, others = found["stands"]["usual"], [v for n, v in found["stands"].items() if n != "usual"]
    click, room = found["clicks"], found["lid_room"]["over_mm"]
    lean = max(v["leans_deg"] for v in found["stands"].values())
    disc = f"{found['lid_room']['foam_disc_mm'][0]:g}"
    near = min(found["lid_room"]["leaning_mm"][n] for n in ("lid", "disc"))
    n = len(k.holes)
    specs = {
        "Holds": f"{n} rounds of {cal['name']}, bullets down: {'one in the middle, six and twelve around it' if n == 19 else 'three in the middle and nine around them'}",
        "Size": f"{2 * k.r:.1f} mm across, {k.high:.1f} mm high",
        "Rounds": f"each stands with its nose in a seat and its case in a round hole, {k.hole:.2f} mm wide. At least {min(v['over_the_deck_mm'] for v in found['stands'].values()):.1f} mm of it stands out, to grip. Estimated: by itself it leans up to {usual['leans_deg']:g}°"
                  + (f", with another nose up to {max(v['leans_deg'] for v in others):g}°" if others else "") + ", so two that lean toward each other can touch with their rims",
        "Lid": f"flat inside, {C.OVER_HEAD:g} mm over the round that stands highest, whatever its nose, and {room['usual']:g} mm over a usual one. Estimated: the edge of a head that leans still has {near:g} mm, so it presses on none. A hollow in its middle takes a 2 mm foam disc, {disc} mm across, flush with the rest, if you want less rattle",
        "Lock": f"three lugs and a turn of {k.turn:.0f}°, clockwise to shut. A click at both ends, about {click['as drawn']['at_the_rim_n']:.0f} N at the rim, {click['thin']['at_the_rim_n']:.0f} to {click['fat']['at_the_rim_n']:.0f} N from a printer that is 0.1 mm off (Estimated). Shut, the line on the lid meets a {pill_(ring)}; open, it is over a small circle",
        "Stacking": f"the rim of the lid's inlay stands out {C.RIDGE:g} mm and goes into a groove under the next can, whichever way that is turned. It keeps a stack in line and doesn't lock: hold the lowest can to lift a stack. Each can adds {k.pitch:.1f} mm",
        "Print": f"about {time} and {grams:g} g of PETG, without supports: the base upright, the lid on its top",
        "Test": f"print the lock's test first ({t_time}, {t_grams:g} g)",
    }
    shorts = {"Holds": f"{n} rounds, bullets down", "Rounds": f"{usual['over_the_deck_mm']:.0f} mm of each stands out", "Lid": f"{C.OVER_HEAD:g} mm over the highest round", "Lock": f"a turn of {k.turn:.0f}°, with a click", "Stacking": "keeps them in line, doesn't lock",
              "Print": f"about {time} and {grams:g} g"}
    return {
        "id": cid, "name": cal["name"], "label": cal["label"], "color": color, "capacity": n, "cartridge": {**cal["cartridge"], "case_length": cal["case_length"], "bullet_diameter": cal["bullet_diameter"]}, "round_g": cal["round_g"],
        "nose": "down", "seat_r": round(N.foot(cal), 2), "round": [*map(list, dict.fromkeys((round(r, 2), round(z, 2)) for r, z in N.profile(cal, steps=8)))],      # a round's outline, from its nose up (viewer/stack.js)
        "holes": [[round(x, 2), round(y, 2)] for x, y in k.holes], "height": k.z_deck, "hole_depth": round(k.z_deck - k.z_floor, 2), "size": [round(2 * k.r, 2), round(2 * k.r, 2), k.high], "layer_pitch": k.pitch,
        "foot": {"top_r": round(k.r_top, 2), "edge": round(C.reach(C.BEDDED)[1], 2), "ridge": round(k.r_ridge + (C.RIDGE_TOP + C.RIDGE) / 2, 2), "tall": C.RIDGE, "play": C.PLAY},      # how one can stands on another, for Try it (products/README.md)
        "explode": {"rounds": [0, 0, rounds_up], "next": [0, 0, round(k.z_top + lid_up + 24)]},
        "files": {"insert": file("base"), "plain": file("base-plain")}, "stl": CP.stl_zip(HERE.name, VERSION, cid), "parts": parts, "rubs": C.rubs(k, ring, {p["id"]: p["at"] for p in parts}, click["as drawn"]["n_each"], K.MU), "specs": specs, "spec_shorts": shorts, "print_parts": rows, "print_files": plates,
        "animations": [steps(k, file, ring)], "buy": [["Glue", GLUE], ["Foam, if you like", FOAM_DISC.format(disc, cal["name"])]], "print_source": SOURCE,
        "note": f"Not printed yet: every fit, the click and the lean (up to {lean:g}°) are calculated, so print the lock's test first."}


def most_drag(entries):
    """The most drag there can be in a stack of three, as many as the viewer shows, N: what stands on the lowest can's lid and rim (viewer/friction.js, frictionMost()); or on a click."""
    most = 0.0
    for e in (v for c in entries for _, v in CP.variants(c)):
        g = {r["id"]: r["g"] for r in e["print_parts"] if not r.get("once")}
        most = max(most, K.MU * 9.81e-3 * (2 * (sum(g.values()) + e["capacity"] * e["round_g"]) + g["lid"] + g["inlay"]), *(K.MU * r["n"] for r in e["rubs"] if "n" in r))
    return most


def all_sliced():
    """Every part has its slicer's figures, and no figure is of a part that isn't there."""
    want = {"base", "base-plain", "lid", "inlay", "ring", "test-lock-base", "test-lock-lid"}
    wrong = {cid: sorted(want ^ set(SLICED.get(cid, {}))) for cid in C.CALIBERS if set(SLICED.get(cid, {})) != want}
    if wrong:
        raise SystemExit(f"SLICED doesn't have exactly the parts: {wrong}")


def main():
    if "--unsliced" not in sys.argv:                                 # for the first models of a new part, to slice them
        all_sliced()
    shutil.rmtree(HERE / OUT, ignore_errors=True)
    found = dict(zip(C.CALIBERS, pmap(made, list(C.CALIBERS))))
    (HERE / OUT / "checks.json").write_text(json.dumps(found, indent=1) + "\n")
    items = [{**entry(cid, found[cid]), "variant_fields": {"plain": entry(cid, found[cid], False)}} for cid in C.CALIBERS]
    CP.save(HERE / "config.json", {
        "title": "Pocket can", "description": "A small round can with a lid that turns shut, for 12 cartridges (19 of .22 LR) in a pocket. The rounds stand bullets down in the same seats as in the slider's drawers. Cans stack on each other. In PETG, without supports.",
        "about": "Written by generator/build.py: don't edit by hand.", "angle": [-1.9, 0.42], "unit": "Can", "variants": {"insert": "Accent ring", "plain": "Plain"}, "default_variant": "insert", "print": {"profiles": PROFILES, "settings": SETTINGS, "bed": [180, 180]},
        "groups": [{"id": i, "name": n} for i, (n, _) in GROUPS.items()],
        "versions": {VERSION: {"title": "Twist-lock can", "version": "1.0", "friction_max_n": RB.legend_end(most_drag(items)), "calibers": items}}})
    print(f"{len(items)} calibers; " + ", ".join(f"{c['id']} {c['size'][0]:g} x {c['size'][2]:g} mm" for c in items))
    refresh_viewer()


if __name__ == "__main__":
    main()
