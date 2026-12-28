"""The cartridge slider for the printer and the viewer: its models and config.json.

    python3 products/cartridge-slider/generator/build.py        (tools/build_all.py runs it, then tools/print_3mf.py)

A frame holds two small drawers or a tall one, and frames join into a wall. module.py has the numbers every part shares, frame.py the
frame and what joins it, drawer.py what is in it, and checks.py checks all of it. This runs every check, with the slicer's grams, and writes:

  models/v12/<caliber>/<caliber>_<part>.stl     a caliber's own parts, as they print: both trays, the hole deck, both cards, the
                deck-click test, and its foam pad with the cut sheet. A tray is in the drawer's coordinates (module.py), the others lie at 0, 0, 0
  models/v12/shared/<part>.stl     the parts that every caliber shares; in shared/_assembly/ what the viewer shows otherwise than it prints
  models/v12/checks.json     what the checks measured
  config.json

In config.json "at" is where the lowest corner of a part is, turned as "stand", "flip" or "side" say (viewer/mesh.js), in the lowest drawer's
coordinates, shut. Rows and print files with "per": "drawer" are for one drawer, those with "once" are tests; what is neither is for a frame,
or, if its parts are among the version's "accessories", as many as a wall needs of them. A print file with "instead" is printed in place of
the one it names and never counted: the narrow and the wide pegs, for the middle ones. "pegs" is how many a plate has; how many a wall
needs comes from its joints, not from its frames. all_countable() stops the build at a print file that says none of this.
"""
import json
import re
import shutil
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import module as M                                                   # noqa: E402  (first: it says where the others are)
import checks as K                                                   # noqa: E402
import configpack as CP                                              # noqa: E402
import drawer as D                                                   # noqa: E402
import foam as FOAM                                                  # noqa: E402  (the cartridge inserts')
import frame as F                                                    # noqa: E402
import geometry as G                                                 # noqa: E402
from checks_fittings import card_parts, silica_parts, test_parts     # noqa: E402
from checks_frame import frame_parts                                 # noqa: E402
from checks_shared import MU                                         # noqa: E402
from checks_wall import COLUMN, FEET_MU, FOOT_T                      # noqa: E402
from pool import pmap                                                # noqa: E402
from profiles import WALLS_06                                        # noqa: E402

VERSION, PROD = "v12", M.PROD
SHARED = f"models/{VERSION}/shared/"
C_FRAME, C_GREY, C_PEG, C_SILICA, C_BUMPER, C_STRIP = "#2B2E31", "#8C9299", "#B9BEC2", "#ECEBE6", "#E8542F", "#1E2328"
EXPLODE = 30.0                                         # exploded view: between parts pulled apart
CHANGE = D.CARD_T                                      # a card's filament change: what stands higher is its white label
STRIP = f"{D.STRIP[0]:g} × {D.STRIP[1]:g} mm"
BAY_NAME = {"small": "two small drawers", "tall": "one tall drawer"}
FRAME = {"small": "frame-two", "tall": "frame-one"}

# PrusaSlicer 2.7.2's figures for each file: time and grams with a 0.4 mm nozzle (0.2 mm layers, 0.45 mm lines), then with a 0.6 mm one
# (0.3 mm layers, 0.65 mm lines); the first layer as high as the others, its lines the slicer's 200 % of that, 0.40 and 0.60 mm. How each part is sliced: PRINTS in module.py, PROFILES in tools/profiles.py; with the 0.6 mm nozzle
# WALLS_06 perimeters at most. Gyroid infill; the toes, 100 %, rectilinear. Speeds, mm/s (MK3S class): perimeters 45, outer
# and small ones 25, infill and solid layers 80, top 40, first layer 20, travel 180. No skirt, no brims, no supports. Refreshed by hand after a change
# (tools/estimates.py tells which).
SLICED = {
    "frame-two": ("25h01", 257.5, "13h11", 263.2), "frame-one": ("21h11", 216.9, "11h19", 222.1), "head-small": ("1h31", 21.2, "0h49", 24.2),
    "head-tall": ("2h22", 35.9, "1h17", 42.4), "silica-cassette-small": ("1h06", 7.6, "0h37", 7.5), "silica-cassette-tall": ("2h23", 15.8, "1h20", 15.7),
    "silica-cassette-lid-small": ("0h11", 1.6, "0h06", 1.5), "silica-cassette-lid-tall": ("0h11", 1.6, "0h06", 1.5), "bumper": ("0h01", 0.04, "0h01", 0.05),
    "peg-1": ("0h18", 4.3, "0h10", 5.1), "peg-2": ("0h18", 4.4, "0h10", 5.2), "peg-3": ("0h19", 4.5, "0h11", 5.4),
    "peg-puller": ("0h13", 2.8, "0h07", 3.2), "base": ("3h21", 55.2, "2h01", 71.6), "toe-left": ("1h33", 31.5, "0h47", 31.4),
    "toe-right": ("1h33", 31.5, "0h47", 31.4), "base-link": ("0h02", 0.36, "0h01", 0.35), "cover-top": ("2h57", 46.0, "1h52", 63.5),
    "cover-side": ("2h36", 40.5, "1h39", 55.6), "test-bay": ("3h29", 37.0, "1h47", 37.1), "test-click": ("1h04", 10.5, "0h34", 10.5),
    "test-tray": ("1h31", 17.4, "0h49", 18.7), "test-stop": ("2h25", 23.6, "1h18", 23.0), "test-slot-a": ("0h57", 9.9, "0h33", 10.1),
    "test-slot-b": ("1h00", 9.9, "0h33", 10.0),
    "tray": {
        "9mm-luger": ("6h18", 66.4, "3h23", 69.8), "45-acp": ("6h32", 65.7, "3h34", 69.3), "38-tpc": ("6h19", 66.4, "3h23", 69.8),
        "38-spl": ("8h20", 82.6, "4h27", 90.7), "357-mag": ("8h25", 82.9, "4h29", 91.3), "22-lr": ("6h58", 67.7, "3h50", 71.2),
        "308-win": ("9h41", 93.5, "5h12", 103.2),
    },
    "tray-foam": {
        "9mm-luger": ("5h29", 59.8, "3h00", 62.6), "45-acp": ("5h31", 57.9, "3h00", 60.7), "38-tpc": ("5h29", 59.8, "3h00", 62.6),
        "38-spl": ("7h30", 75.9, "4h06", 83.1), "357-mag": ("7h34", 76.3, "4h05", 83.5), "22-lr": ("5h27", 58.6, "3h03", 60.9),
        "308-win": ("8h52", 87.0, "4h46", 95.5),
    },
    "hole-deck": {
        "9mm-luger": ("1h13", 13.4, "0h47", 16.5), "45-acp": ("0h55", 9.3, "0h35", 10.0), "38-tpc": ("1h13", 13.5, "0h47", 16.5),
        "38-spl": ("1h04", 11.2, "0h36", 13.3), "357-mag": ("1h04", 11.2, "0h36", 13.3), "22-lr": ("1h41", 14.5, "1h02", 15.5),
        "308-win": ("1h12", 12.8, "0h45", 15.0),
    },
    "card": {
        "9mm-luger": ("0h19", 3.6, "0h11", 4.4), "45-acp": ("0h17", 3.6, "0h10", 4.7), "38-tpc": ("0h17", 3.6, "0h10", 4.7),
        "38-spl": ("0h40", 8.7, "0h23", 10.6), "357-mag": ("0h41", 8.7, "0h24", 10.7), "22-lr": ("0h18", 3.6, "0h10", 4.5),
        "308-win": ("0h41", 8.7, "0h24", 10.7),
    },
    "card-foam": {
        "9mm-luger": ("0h18", 3.7, "0h11", 4.5), "45-acp": ("0h17", 3.7, "0h10", 4.7), "38-tpc": ("0h17", 3.7, "0h10", 4.7),
        "38-spl": ("0h40", 9.1, "0h24", 10.9), "357-mag": ("0h41", 9.1, "0h25", 10.9), "22-lr": ("0h17", 3.7, "0h10", 4.6),
        "308-win": ("0h41", 9.1, "0h25", 10.9),
    },
    "deck-click-tray": {
        "9mm-luger": ("0h50", 8.2, "0h26", 8.1), "45-acp": ("0h53", 7.8, "0h29", 7.8), "38-tpc": ("0h50", 8.2, "0h26", 8.1),
        "38-spl": ("0h55", 8.5, "0h28", 8.3), "357-mag": ("0h56", 8.6, "0h28", 8.4), "22-lr": ("1h03", 9.0, "0h34", 9.0),
        "308-win": ("1h08", 9.9, "0h37", 9.8),
    },
    "deck-click-deck": {
        "9mm-luger": ("0h19", 3.4, "0h12", 4.1), "45-acp": ("0h14", 2.3, "0h09", 2.4), "38-tpc": ("0h19", 3.4, "0h12", 4.1),
        "38-spl": ("0h17", 2.7, "0h09", 3.2), "357-mag": ("0h17", 2.7, "0h09", 3.2), "22-lr": ("0h26", 3.7, "0h16", 3.9),
        "308-win": ("0h19", 3.3, "0h12", 3.8),
    },
}
LIGHT, SHELL, SMALL, TOE = (M.prints_as(name).profile for name in ("tray", "frame", "head", "toe"))
PROFILES = {"0.4": {"nozzle": 0.4, "layer_height": 0.2, "extrusion_width": 0.45, "perimeters": LIGHT.walls, "infill": f"{LIGHT.infill} % gyroid",
                    "note": f"top / bottom layers {LIGHT.top} / {LIGHT.bottom}; the frames {SHELL.walls} perimeters; the heads, cassettes, pegs and bumpers {SMALL.walls} perimeters, "
                            f"{SMALL.infill} %, {SMALL.top} / {SMALL.bottom}; the base's toes {TOE.infill} %"},
            "0.6": {"nozzle": 0.6, "layer_height": 0.3, "extrusion_width": 0.65, "perimeters": min(LIGHT.walls, WALLS_06), "infill": f"{LIGHT.infill} % gyroid",
                    "note": "about half the print time and a little more plastic; the springs and the hexagonal holes are coarser: print the tests with it too"}}


# ---------------------------------------------------------------- the files
def own(cid, name):
    """The file of a caliber's own part, or of a shared one, by its name."""
    return f"models/{VERSION}/{cid}/{cid}_{name}.stl" if name in SLICED and isinstance(SLICED[name], dict) or name == "foam-pad" else f"{SHARED}{name}.stl"


def view(name):
    return f"{SHARED}_assembly/{name}.stl"


def shared_parts():
    """Every part that all calibers share, by its file's name, where it is in the lowest frame."""
    parts = frame_parts() | {"bumper": D.bumpers()[0]} | test_parts()
    for bay in M.BAYS:
        parts |= {f"head-{bay}": D.head(bay)} | silica_parts(bay)
    return parts


def caliber_parts(cal):
    """A caliber's own, by its file's name without the caliber."""
    tray, deck = D.deck_click(cal)
    return {"tray": D.tray(cal, False), "tray-foam": D.tray(cal, True), "hole-deck": D.deck(cal), **card_parts(cal),
            "foam-pad": D.pad(cal)["solid"], "deck-click-tray": tray, "deck-click-deck": deck}


def placed(name, solid, where=None):
    """How the viewer puts a printed part (where: a solid that is somewhere else than it is drawn) in its place: {"at", "stand", "flip" or "side"}."""
    lies, there = F.printed(name, solid), where or solid
    for how, m in (({}, lies), ({"stand": True}, lies.rotate((90, 0, 0)).translate((0, lies.bounding_box()[5], 0))), ({"flip": True}, G.flip(lies)),
                   ({"side": True}, lies.rotate((0, -90, 0)).translate((lies.bounding_box()[5], 0, 0)))):
        at = [round(a - b, 3) + 0.0 for a, b in zip(there.bounding_box(), m.bounding_box()[:3])]
        if (m.translate(at) ^ there).volume() > 0.995 * there.volume():
            return {"at": at, **how}
    raise AssertionError(f"{name}: no pose of the viewer's puts it in its place")


def pad_svg(path, cal, pad):
    """The pad and a strip to try the fit (holes 0.84 to 0.96 of the case base), 1:1, as a cut sheet. Returns the strip's holes."""
    w, h, xs, yh = FOAM.strip_layout({"rim": cal.rim}, 5)
    dias = [round(f * cal.case_base, 2) for f in (0.84, 0.87, 0.90, 0.93, 0.96)]
    strip = G.rrect(w, h, 2.0) - G.union([G.circle(d / 2, x, yh) for x, d in zip(xs, dias)])
    x0, y0, x1, _ = pad["cs"].bounds()
    low = y0 - h - 8
    says = G.text2d(f"{cal.label} pad {pad['dia']:.2f} 6.35 mm closed-cell foam", 3.0).translate(((x0 + x1) / 2, low - 6))
    FOAM.svg(path, [(pad["cs"], "cut"), (strip.translate((x0, low)), "cut"), (FOAM.labels(xs, h - 3.4, dias).translate((x0, low)), "engrave"), (says, "engrave")],
             f"{cal.name}: the drawer's foam pad and a fit strip, 1:1, for 6.35 mm (1/4 in) closed-cell polyethylene (XLPE) or EVA foam. Pad holes drawn "
             f"{pad['dia']:.2f} mm (0.90 x the {cal.case_base} mm case base); the cut widens them by its kerf. Cut and try the fit strip first.")
    return dias


def build_shared():
    """Writes the shared parts and returns the places of those that the viewer shows, by their files' names."""
    parts, left_out = shared_parts(), {"bumper", "cover-side"}               # the viewer gets those two as they stand
    for name, m in parts.items():
        G.save(F.printed(name, m), PROD / f"{SHARED}{name}.stl")
    stands = {"cover-side": parts["cover-side"], "stop-bumpers": G.add(D.bumpers()), **{f"strip-{bay}": D.strip(bay, True) for bay in M.BAYS}}
    for name, m in stands.items():
        G.save(m, PROD / view(name), rest=False)
    places = {name: placed(name, m, F.peg_at("roof")[0] if name == "peg-2" else None) for name, m in parts.items()
              if name not in left_out and not name.startswith(("test", "peg-1", "peg-3", "peg-puller"))}
    steps = {"bumper-left": ("bumper", D.bumpers()[0]), "bumper-right": ("bumper", D.bumpers()[1]), "peg-side": ("peg-2", F.peg_at("left")[0]),
             "peg-puller": ("peg-puller", F.puller())}               # what only the steps of Build it show: animation()
    return places | {name: {"at": [0, 0, 0]} for name in stands} | {name: placed(file, parts[file], where) for name, (file, where) in steps.items()}


def build_caliber(cid):
    """Writes a caliber's own parts, checks them, and returns (its places, its checks, the holes of its foam's fit strip)."""
    cal, places = M.caliber(cid), {}
    card_way_is_free(cal)
    for name, m in caliber_parts(cal).items():
        tray = name.startswith("tray")
        G.save(m if tray else F.printed(name, m), PROD / own(cid, name), rest=not tray)
        if not tray and not name.startswith("deck-click"):
            places[name] = placed(name, m)
    dias = pad_svg(PROD / f"models/{VERSION}/{cid}/{cid}_foam-pad_6.35mm.svg", cal, D.pad(cal))
    return places, K.all_checks(cid), dias


# ---------------------------------------------------------------- what the slicer says
def figures(name, cid=None):
    """(time, grams, time, grams) of a part; there is no config without them."""
    f = SLICED.get(name)
    f = f.get(cid) if isinstance(f, dict) else f
    assert f, f"no slicer figures for {name} {cid or ''}: slice it and enter them in SLICED"
    return f


def sum_of(rows, nozzle=0):
    """What so many parts take, [(how many, figures)]: ("46h21", 485.2)."""
    minutes = sum(n * (int(h) * 60 + int(m)) for n, f in rows for h, m in [f[2 * nozzle].split("h")])
    return f"{minutes // 60}h{minutes % 60:02d}", round(sum(n * f[2 * nozzle + 1] for n, f in rows), 1)


def estimate(name, cid=None):
    t, g, t6, g6 = figures(name, cid)
    return {"time": t, "g": g, "nozzle_0.6": {"time": t6, "g": g6}}


def row(cid, name, says, color, **kw):
    """A part in "print_parts": its file, how it prints and what that takes."""
    how = M.prints_as(name)
    return {"file": own(cid, name), "name": says, **({} if how.material == "PLA" else {"mat": how.material.lower()}), "color": color,
            **estimate(name, cid), **({"brim": int(how.brim) if how.brim == int(how.brim) else how.brim} if how.brim else {}),
            "profile": next(k for k, p in M.PROFILES.items() if p == how.profile), **kw}


def feet_at():
    """Where a base's rubber feet are: four under it, and one under each toe."""
    return F.FEET + [(x, F.TOE_FOOT - F.TOE[0]) for x in (F.X0 + F.TOE_X, F.X1 - F.TOE_X)]


def accessories(places):
    """What stands under, on and between frames: the version's "accessories"."""
    def item(id_, name, color, **kw):
        r = row(None, id_, name, color)
        return {"id": id_, **r, **(places[id_] if id_ != "cover-side" else {"view": view("cover-side"), **places[id_]}), **kw}
    return {"items": [item("base", "Base", C_FRAME), item("toe-left", "Left toe", C_FRAME), item("toe-right", "Right toe", C_FRAME),
                      item("base-link", "Link between two bases", C_FRAME), {**item("peg-2", "Peg", C_PEG), "id": "peg", "beside": places["peg-side"]},
                      item("cover-top", "Top cover", C_GREY), item("cover-side", "Side cover", C_GREY)],
            "base_t": F.BASE_T, "toe": F.TOE[0], "boss": F.BOSS[1], "cover_t": F.COVER[0], "column": COLUMN,
            "feet": {"at": [[round(v, 2) for v in p] for p in feet_at()], "r": round(F.TOE_FOOT - F.TOE[0] - F.TIP_Y, 2), "out": round(FOOT_T - F.FOOT[1], 2)},
            "assumed": {"plastic": MU, "feet": list(FEET_MU)},      # frictions, for the viewer's Try it: the checks' own
            "note": f"One set of files for every caliber. Under each column a base, {F.BASE_T:g} mm thick, with two toes that slide into it from the front and reach "
                    f"{F.TOE[0]:g} mm out, so that a column stands with every drawer open; a link between two bases; a peg in every seam, from the back; covers "
                    "for bare sides, as wanted. The left side cover is the right one turned half round. Not printed yet."}


# ---------------------------------------------------------------- the print files
BUMPERS, TEST_HEAD = "Stop bumpers, 8 (four drawers)", "Head for the fit test"
CUT_FRAME = "cut the brim out of the four slot mouths at the back (the end on the bed) before you push a peg in"
CUT_TRAY = "cut the brim out of the slots round the two side fingers, or they can't move; no slicer setting keeps it out of there"


def strip_length(bay):
    """mm: of the seal strip that goes into a head's channel."""
    return round(D.strip(bay, False).volume() / (D.STRIP[0] * D.STRIP[1]))


def brim(name):
    """A part's brim, for a note: "5 mm"."""
    return f"{M.prints_as(name).brim:g} mm"


FIT_TEST = {"test-bay": 1, "test-click": 1, "test-tray": 1, "test-stop": 1, "head-small": 1, "bumper": 8}       # all of its plates


def print_files(cid, bay, foam):
    """What to print, in order. "per": "drawer": so many for each drawer; "once": a test; "boxes": one plate is enough for so many drawers;
    "test": the tests take as much of it as so many drawers do; "instead": printed in place of that file, never counted; "pegs": how many are on it;
    "say": its step in Build it, in a sentence (a test's: what to do with it), in place of the note; "short": what of that Build it's card shows, whole sentences."""
    kind = "-foam" if foam else ""

    def plate(name, material, parts, note, file=None, **kw):
        """parts: names of files, with how many of each."""
        parts = {p: 1 for p in parts} if not isinstance(parts, dict) else parts
        first = next(iter(parts))
        where = own(cid, first)
        folder, stem = where.rsplit("/", 1)
        lead = f"{cid}_" if stem.startswith(cid) else ""
        how = [M.prints_as(p) for p in parts]
        assert {h.material for h in how} == {material}, (name, "one plate, one material")
        return {"name": name, "file": f"{folder}/{lead}print-{file or first}.3mf", "material": material, "parts": [own(cid, p) for p, n in parts.items() for _ in range(n)],
                "note": note, **kw}
    pegs = "flat; wide end to the back. The peg test says which of the three sizes: print that one. One peg for each seam between two frames, a frame and its base, or a frame and a cover"
    files = [
        plate("Fit test, two pieces of a frame", "PETG", ["test-bay", "test-click"],
              "print the tests first; one set does for every caliber. The front of a small bay, and a ring from its back where a drawer clicks; both standing, with a "
              f"{brim('test-bay')} brim. The test also takes the plates \"Fit test, two pieces of a tray\", \"{TEST_HEAD}\" and \"{BUMPERS}\" (two of them), and {strip_length('small')} mm of the seal strip: have them all first", file="fit-test-frame", once=True,
              say="The front of a bay, and a ring from its back where a drawer clicks."),
        plate("Fit test, two pieces of a tray", "PLA", ["test-tray", "test-stop"],
              f"flat, with a {brim('test-tray')} brim; " + CUT_TRAY + ". Push the head with its strip onto the front piece, four hooks at once, and that into the bay: it should go in all round "
              "and squeeze the strip. Press the bumpers into the fingers of the back piece and push it into the bay from the front, then pull: it stops, and comes out with both "
              "fingers pinched. In the ring it should click", file="fit-test-tray", once=True,
              say="Cut the brim out of the slots round the two side fingers, or they can't move. The front piece, with head and strip, should close the bay all round; the back one, with two bumpers, should stop in it and click in the ring."),
        plate(TEST_HEAD, "PETG", ["head-small"], "on its back, the hood up, no brim. A small head, for the tests are pieces of a small bay; it clicks onto the test piece for good, so no drawer "
              "gets this one", once=True, say="It clicks onto the front piece for good, so it is one more than your drawers need."),
        plate("Peg test", "PETG", ["test-slot-a", "test-slot-b", "peg-1", "peg-2", "peg-3", "peg-puller"],
              f"the two halves of a slot, standing, with a {brim('test-slot-a')} brim (cut it out of the slots), a peg of each size and the puller. Hold the halves together and push each peg in from the "
              "closed end: keep the size that gets tight with its end just inside. The puller hooks into its notches", file="peg-test", once=True,
              say="Cut the brim out of both halves of the slot, or no peg goes in. Then hold them together, push each peg in from the closed end, and keep the size that gets tight with its end just inside.")]
    if not foam:
        files.append(plate("Deck-click test", "PLA", ["deck-click-tray", "deck-click-deck"],
                           "flat. A strip of the tray and one of its hole deck: the deck's strip should click in under the two bumps and stay", file="deck-click", once=True,
                           say="The deck's strip should click in under the two bumps and stay."))
    files += [
        plate("Frame", "PETG", [FRAME[bay]], f"for {BAY_NAME[bay]} of any caliber of that size; standing on its closed back, with a {brim(FRAME[bay])} brim: {CUT_FRAME}",
              say="Cut the brim out of the slot mouths at its back, or no peg goes in."),
        plate("Tray", "PLA", ["tray" + kind], f"flat, with a {brim('tray')} brim: it holds the ends of the two side fingers down as they print. Then " + CUT_TRAY, per="drawer",
              say="Cut the brim out of the slots round the two side fingers, or they can't move.", short="Cut the brim out of the slots round the two side fingers, or they can't move.")]
    if not foam:
        files.append(plate("Hole deck", "PLA", ["hole-deck"], "flat, no brim; it clicks into the tray", per="drawer", say="It lies flat and needs no brim.", short="It lies flat and needs no brim."))
    files += [
        plate("Head", "PETG", [f"head-{bay}"], "on its back, the hood up, no brim; it clicks onto the tray once, for good", per="drawer", say="It lies on its back, the hood up, and needs no brim.", short="It lies on its back, the hood up, and needs no brim."),
        plate("Card, two colours", "PLA", ["card" + kind], f"on its back, no brim, in the caliber's colour; filament change to white at Z {CHANGE:g} mm: the label is all that is higher "
              "(one colour: skip the change)", per="drawer", change=CHANGE, say=f"At {CHANGE:g} mm the printer stops for white filament: only the label is higher."),
        plate("Silica cassette and lid", "PETG", [f"silica-cassette-{bay}", f"silica-cassette-lid-{bay}"],
              f"the cassette standing, with a {brim('silica-cassette')} brim, and its lid with a {brim('silica-cassette-lid')} one: trim them off",
              file=f"silica-cassette-{bay}", per="drawer", say="Trim the brims off both.", short="Trim the brims off both."),
        plate(BUMPERS, "TPU", {"bumper": 8},
              f"in TPU 95A: a softer one, 85A, takes only a third of a full drawer's knock. On their side, each with a {brim('bumper')} brim: trim it off. Two for each drawer", file="bumpers", per="drawer", boxes=4, test=1,
              say="Use TPU 95A, for a softer one takes too little of the knock, and trim the brims off.", short="Use TPU 95A and trim the brims."),
        plate("Pegs, 8, the middle size", "PETG", {"peg-2": 8}, pegs, file="pegs-2", pegs=8,
              say="Print only the size that the peg test picked: each seam takes one, and a plate has eight.", short="Print only the size that the peg test picked."),
        plate("Pegs, 8, the narrow size (instead of the middle one)", "PETG", {"peg-1": 8}, pegs, file="pegs-1", pegs=8, instead=f"{SHARED}print-pegs-2.3mf"),
        plate("Pegs, 8, the wide size (instead of the middle one)", "PETG", {"peg-3": 8}, pegs, file="pegs-3", pegs=8, instead=f"{SHARED}print-pegs-2.3mf"),
        plate("Base with its toes and a link", "PLA", ["base", "toe-left", "toe-right", "base-link"],
              f"one plate for each column. The toes print solid, {TOE.infill} % infill, for a column stands on them as it is pulled: the file sets it, for them alone. Flat, with a {brim('base')} brim, all that a "
              "180 mm bed has room for: trim it off, also out of the channels under the base. The link is for the seam to the next base", file="base",
              say="One plate for each column: trim the brim off, also out of the channels under the base, or the toes won't go in.", short="Cut all the brim off, the channels' too, or no toe fits."),
        plate("Top cover", "PLA", ["cover-top"], f"as wanted, one for each column; flat, its face down, with a {brim('cover-top')} brim"),
        plate("Side cover", "PLA", ["cover-side"], f"as wanted, one for each bare side of a frame, left or right; flat, its face down, with a {brim('cover-side')} brim")]
    return files


def all_countable(files, rows, items):
    """Stops the build when a print file doesn't say how often it is printed: "per", "once" or "instead", unless its parts are a frame's
    own (rows of "print_parts" with neither per nor once) or the accessories (items), which their own count goes for. And when a part
    that is to be printed is on none of them."""
    frames, extras = {r["file"] for r in rows if "file" in r and not {"per", "once"} & set(r)}, {i["file"] for i in items}
    for f in files:
        assert {"per", "once", "instead"} & set(f) or set(f["parts"]) <= frames or set(f["parts"]) <= extras, \
            f"{f['file']}: neither per, once nor instead, and it isn't a frame's own: how many are to be printed?"
    counted = {f["file"] for f in files if "instead" not in f}
    for f in files:
        assert f.get("instead", f["file"]) in counted, f"{f['file']}: instead of {f.get('instead')}, which isn't a counted print file"
    ways = lambda f: {"once" in f, "once" in f or "test" in f}                              # noqa: E731  (a test's part is on a test's plate, or on one that has some more for it)
    missing = {(r["file"], "once" in r) for r in [*rows, *items] if "file" in r} - {(p, way) for f in files if "instead" not in f for p in f["parts"] for way in ways(f)}
    assert not missing, f"on no print file: {', '.join(sorted(part for part, _ in missing))}"


# ---------------------------------------------------------------- putting it together: the steps that Build it plays (config.json "animations")
VARIANT = "foam"                                       # what the viewer opens with, and what its first wall is made of
OUT = -round(D.BACK_Y + EXPLODE, 2)                    # where a drawer is put together, in front of its frame, and where it is when it is out
RAISED = 60.0                                          # so far over its place a frame starts
PUSH = 80.0                                            # so far in front of its place the wall is built
CARD_WAY = {                                           # the card's way in: (y, z, degrees leaned back), up under the hood's lip and then over the bumps, as card_goes() in checks_fittings.py finds one
    "small": ((-44.2, -31, 39), (-19.2, 0, 39), (-15.1, 0, 31.4), (-11.1, 0, 23.5), (-7.1, 0, 15), (-3.1, 0, 5.5), (-2.3, 0.4, 4.3), (-1.5, 0.4, 2.5), (0, 0.5, 0), (0, 0, 0)),
    "tall": ((-31, -38, 17), (-19, 0, 17), (-11, 0, 10), (-3, 0, 2.2), (-2.2, 0.45, 2.1), (-0.6, 0.5, 0.2), (0, 0.5, 0), (0, 0, 0))}


def card_way_is_free(cal):
    """Stops the build when a card, drawn on CARD_WAY, would go through its head, or through the one under it."""
    head, way = D.head(cal.bay), CARD_WAY[cal.bay]
    head += head.translate((0, 0, -M.DRAWER_STEP)) if len(M.places(cal.bay)) > 1 else head
    for name, card in card_parts(cal).items():
        card = card.translate((0, -D.SEAT_Y, -D.SILL))         # it turns about its lower edge, at the back
        for a, b in zip(way, way[1:]):
            for k in range(21):
                y, z, lean = (p + (q - p) * k / 20 for p, q in zip(a, b))
                hit = (card.rotate((-lean, 0, 0)).translate((0, D.SEAT_Y + y, D.SILL + z)) ^ head).volume()
                assert hit < 0.2, f"{cal.id} {name}: CARD_WAY takes it {hit:.2f} mm3 into the head at {y:.1f}, {z:.1f}, {lean:.1f} degrees: draw the way card_goes() finds"
    assert way[-1] == (0, 0, 0), "CARD_WAY ends in the seat"


def moved(a, b):
    return [round(p + q, 3) + 0.0 for p, q in zip(a, b)]


def drawer_items(cid, foam, places, n, at, groups, whole, **kw):
    """A drawer's parts for the steps, their ids ending in n, moved by at; whole: with what a shut one hides."""
    cal, bay, kind = M.caliber(cid), M.caliber(cid).bay, "-foam" if foam else ""

    def item(id_, name, says, color, **more):
        where = places[name]
        return {"id": f"{id_}{n}", "file": own(cid, name) if not name.startswith("strip") else view(name), "name": says, "color": color, **where,
                "at": moved(where["at"], at), "group": groups, **kw, **more}
    items = [{"id": f"tray{n}", "file": own(cid, "tray" + kind), "name": "Tray", "color": C_GREY, "at": moved((0, 0, 0), at), "group": groups, **kw},
             item("head", f"head-{bay}", "Head", C_GREY), item("card", "card" + kind, "Card", cal.color)]
    if whole:
        items += [item("strip", f"strip-{bay}", "Seal strip", C_STRIP), item("deck", *(("foam-pad", "Foam pad", FOAM.C_FOAM) if foam else ("hole-deck", "Hole deck", C_GREY))),
                  item("cassette", f"silica-cassette-{bay}", "Silica cassette", C_SILICA), item("lid", f"silica-cassette-lid-{bay}", "Silica cassette lid", C_SILICA)]
    return items


def animation(cid, foam, places):
    """A drawer from its parts, a wall from empty frames, and then the drawers into it, their rounds last: nobody lifts or pushes a loaded wall. Every part goes
    the way it really goes. A drawer is put together in front of its bay, the first frame's lowest one; the others come as they are when that is done.
    The wall is built PUSH in front of its place, so that its back is in reach."""
    cal = M.caliber(cid)
    bay, stands, tall = cal.bay, M.places(cal.bay), cal.bay == "tall"
    low, (wide, _, high) = stands[0], M.OUT
    start, hidden = moved(low, (0, OUT, 0)), {"alpha": 0}

    def frame(n, at):
        """Frame n, empty, over its place, and its drawers in front of theirs; the first one's upper drawer is the one that is put together."""
        where, items = places[FRAME[bay]], []
        items.append({"id": f"shell{n}", "file": own(cid, FRAME[bay]), "name": "Frame", "color": C_FRAME, **where,
                      "at": moved(where["at"], moved(at, (0, -PUSH, RAISED))), "group": ["wall"], **hidden})
        for k, p in enumerate(stands):
            if n > 1 or k:
                items += drawer_items(cid, foam, places, f"{n}{'ab'[k]}", moved(moved(p, at), (0, OUT, 0)), [f"in{k + len(stands) * (n == 2)}"], False, **hidden)
        return items

    def loose(id_, name, says, color, by, *groups, file=None):
        """A part that joins frames, moved by so much."""
        where = places[name]
        return {"id": id_, "file": f"{SHARED}{file or name}.stl", "name": says, "color": color, **where, "at": moved(moved(where["at"], by), (0, -PUSH, 0)), "group": ["wall", *groups], **hidden}

    def by(d, start=(0, 0, 0)):
        return moved((d * wide, 0, 0), start)
    drawer = {i["id"]: i for i in drawer_items(cid, foam, places, "", start, ["drawer"], True)}
    up, front, off = 45.0, 45.0, 20.0                            # how far off its place a part starts: over the tray, in front of it, beside it
    drawer["deck"]["at"][2] += up
    for id_, y, z in (("head", -front, 0), ("strip", -2 * front, 0), ("cassette", 0, 75), ("lid", 0, 75 + 25)):
        drawer[id_] |= {"at": moved(drawer[id_]["at"], (0, y, z)), **hidden}
        drawer[id_]["group"] = drawer[id_]["group"] + [{"head": "front", "strip": "front"}.get(id_, "silica")]
    if tall:                                                     # it turns about its lower edge, which lands first
        for id_ in ("head", "strip"):
            drawer[id_]["hinge"] = moved(start, (0, M.HEAD_T - (front if id_ == "head" else 2 * front), D.GAP))
    (y, z, a), *way = CARD_WAY[bay]
    seat = drawer["card"]["at"]
    drawer["card"] |= {"at": moved(seat, (0, y, z)), "hinge": moved(start, (0, D.SEAT_Y + y, D.SILL + z)), "tilt": -a, **hidden}
    lean = [{"card": {"at": moved(seat, (0, y, z)), "tilt": -a, "alpha": 1, "hl": 1}} for y, z, a in way]
    bumper = [{"id": f"bumper-{side}", "file": f"{SHARED}bumper.stl", "name": "Stop bumper", "color": C_BUMPER, **places[f"bumper-{side}"],
               "at": moved(places[f"bumper-{side}"]["at"], moved(start, (s * off, 0, 0))), "group": ["drawer"], **hidden} for side, s in (("left", -1), ("right", 1))]
    behind, under, below = 90.0, -110.0, -high                   # where pegs start, behind the wall; toes, in front of it; and a roof's peg, from the frame under it
    items = [*drawer.values(), *bumper, {"id": "rounds", "rounds": True, "name": "Rounds", "at": moved(start, (0, 0, 90)), "group": ["drawer"], **hidden},
             *frame(1, (0, 0, 0)), *frame(2, (0, 0, high)), *frame(3, by(1)),
             *(loose(f"{name}{k + 1}", name, says, C_FRAME, by(k, (0, under if "toe" in name else 0, 0)), "bases", *(["toes"] if "toe" in name else []))
               for k in (0, 1) for name, says in (("base", "Base"), ("toe-left", "Toe"), ("toe-right", "Toe"))),
             loose("link", "base-link", "Link", C_FRAME, (0, 0, 40)),
             loose("peg1", "peg-2", "Peg", C_PEG, (0, behind, below)), loose("peg2", "peg-2", "Peg", C_PEG, (0, behind, 0)),
             loose("peg3", "peg-2", "Peg", C_PEG, by(1, (0, behind, below)), "pegs-beside"), loose("peg4", "peg-side", "Peg", C_PEG, by(1, (0, behind, 0)), "pegs-beside", file="peg-2"),
             loose("puller", "peg-puller", "Peg puller", C_PEG, (-F.HOOK, 60, 0)),
             *({"id": f"foot{k}{n}", "arrow": [0, 0, 30], "at": [round(x + k * wide, 2), round(y - PUSH + (under if y < 0 else 0), 2), round(F.Z0 - F.BASE_T - 36, 2)], "name": "Rubber foot", "group": ["feet", *(["toe-feet"] if y < 0 else [])]}
               for k in (0, 1) for n, (x, y) in enumerate(feet_at())),
             *({"id": f"screw{k}{n}", "arrow": [0, 0, -40], "at": [round(x + k * wide, 2), y - PUSH, F.Z0 + 44], "name": "Screw", "group": ["screws"]}
               for k in (0, 1) for n, (x, y) in enumerate(F.SCREWS)),
             {"id": "shove", "arrow": [0, 60, 0], "at": [round(F.XC + wide / 2, 2), -PUSH - F.TOE[0] - 70, 0], "name": "Push"},
             {"id": "pull", "arrow": [0, -30, 0], "at": moved(low, (F.XC, -F.OPEN - D.HOOD - 6, D.LIP[bay])), "name": "Pull"},
             {"id": "push", "arrow": [0, 30, 0], "at": moved(low, (F.XC, -D.HOOD - 36, D.LIP[bay])), "name": "Push"},
             *({"id": f"pinch{k}", "arrow": [d * 42, 0, 0], "at": moved(low, (x, D.FINGER_Y - F.OPEN + 4, 18)), "name": "Pinch"}
               for k, d, x in ((1, 1, -48), (2, -1, 2 * F.XC + 48)))]
    down, back = [0, 0, -RAISED], [0, -behind, 0]

    def step(caption, look, *moves, each=1.4, hold=1.8, near=None, **kw):
        """short: what of the caption the card shows under the step's name, whole sentences; more: what the rest is about ("More: the back rows"); warn: what it always shows with a sign, where something can fall or break. moves: one after the other; look: from where, round and up in radians; near: what fills the view, else all there is. A move can have both, from then on."""
        return {"caption": caption, "look": look, **({"near": near} if near else {}), "duration": each, "hold": hold, **kw, "set": moves[0] if len(moves) == 1 else list(moves)}
    see = {"alpha": 1}
    into = {**see, "move": [0, -OUT, 0]}
    lands = {"move": [0, front, 0], "hl": 1}
    steps = [
        step("Lay the foam pad into the tray. It lies loose on the posts, so a worn one is soon changed." if foam else
             "Press the hole deck into the tray. It rests on the posts and clicks in under four bumps.", [-1.0, 0.6], {"deck": {"move": [0, 0, -up], "hl": 1}}, **({} if foam else {"warn": "Don't lean on the deck."})),
        step("Press a stop bumper into each side finger. A loose one gets a drop of glue.", [-0.35, 0.5],
             {"bumper-left": {"move": [off, 0, 0], "alpha": 1, "hl": 1}, "bumper-right": {"move": [-off, 0, 0], "alpha": 1, "hl": 1}}, near=["bumper-left", "bumper-right"]),
        step("Stick the seal strip round the head. It lies in the channel, its two ends close together.", [-0.55, 0.35], {"head": see, "strip": {**see, "hl": 1}}, {"strip": {"move": [0, front, 0], "hl": 1}}, near=["head", "strip"]),
        step("Press the head onto the tray for good. One long edge goes first, then the other, until all four hooks click.", [-1.0, 0.4],
             {"front": {**lands, "tilt": 5}}, {"front": {"tilt": 0, "hl": 1}}) if tall else
        step("Press the head onto the tray for good. Its four hooks click in at once.", [-1.0, 0.4], {"front": lands}),
        step("Set the card into the head. Its upper edge goes up behind the hood's lip, then its lower edge in over two bumps.", [-0.95, 0.12], *lean, near=["card"], each=0.5, glide=True),
        step(f"Fill the cassette with about {D.silica_g(bay):.0f} g of silica and press its lid on. It goes in behind the head, its slots toward the rounds.", [-0.8, 0.6],
             {"silica": see}, {"lid": {"move": [0, 0, -25], "hl": 1}}, {"silica": {"move": [0, 0, -75], "hl": 1}}),
        step("Decide how the wall stands: on rubber feet with toes, or screwed down without either. For feet, stick four under each base and one under each toe; then slide the toes in, and lay a link between two bases.",
             [-0.9, -0.45], {"drawer": hidden, "bases": see, "feet": {"alpha": 1}}, {"toes": {"move": [0, -under, 0], "hl": 1}, "feet": see, "toe-feet": {"move": [0, -under, 0]}}, {"link": {**see, "move": [0, 0, -40], "hl": 1}, "feet": see, "look": [-0.9, 0.6]}, each=2.0,
             short="On feet: stick four under each base, one under each toe. Slide the toes in, and lay the link between two bases."),
        step(f"Or screw the bases down instead, with no feet and no toes: at the wall's own place, the link laid in, before a frame covers the holes. Leave room for a hand behind it, for the pegs, {F.PEG_L:g} mm long, go in from there.",
             [-1.0, 0.5], {"toes": {"move": [0, under, 0], **hidden}}, {"screws": {"alpha": 1}},
             short="Use no feet or toes. Lay the link in, at the wall's own place, and leave room for a hand behind."),
        step("Set an empty frame on its base and push a peg into the seam from the back. Use a base for a single frame too, for without a base a full open drawer can tip it, and hold the frame whenever a drawer is out.",
             [-1.0, 0.5], {"toes": {**see, "move": [0, -under, 0]}, "shell1": see}, {"shell1": {"move": down}}, {"peg1": {**see, "move": back, "hl": 1}, "look": [0.95, 0.4]},
             short="Always use a base.", warn="Hold the frame whenever a drawer is out."),
        step("Set the next frame on top, empty too. The pegs go in from the back: build the wall where you can reach it.", [0.95, 0.4],
             {"shell2": {**see, "move": down}}, {"peg2": {**see, "move": back, "hl": 1}}, short="It is empty too. Push its peg in from the back: build where you can reach that."),
        step("Set a frame beside it on the second base. Push a peg into every side slot too; covers for bare sides and tops go on now, each with its peg.", [0.95, 0.4],
             {"shell3": {**see, "move": down}}, {"pegs-beside": {**see, "move": back, "hl": 1}}),
        step("Keep the puller for later: it hooks into a peg's notches and pulls it out, so that a frame can come off. Take the drawers out of the wall before you do that.", [1.1, 0.5],
             {"puller": {**see, "move": [0, -60, 0]}}, {"puller": {"move": [F.HOOK, 0, 0]}}, {"puller": {"move": [0, behind, 0]}, "peg2": {"move": [0, behind, 0], "hl": 1}}, {"shell2": {"move": [0, 0, RAISED]}},
             {"shell2": {"move": down}, "puller": hidden}, {"peg2": {"move": back}}, near=["shell2", "peg2", "puller"],
             short="It hooks into a peg's notches and pulls it out, so a frame can come off.", warn="Take the drawers out of the wall first."),
        step("Push the wall into its place while it is still empty. One that is screwed down is there already.", [-1.0, 0.5], {"wall": {"move": [0, PUSH, 0]}, "shove": {}}, each=2.0),
        step("Push the empty drawers in until they click, the lowest first. Hold the frame with the other hand as you push one in or pull it open: an empty wall slides or tips easily, and so does a column by itself.", [-0.9, 0.45],
             *({key: into for key in (f"in{k}", *(["drawer"] if k == 0 else []))} | {"rounds": hidden} for k in range(2 * len(stands))),
             short="Start with the lowest.", warn="Hold the frame with your other hand, each time: an empty wall tips easily."),
        step("Put the rounds in last, the lowest drawers first and one drawer at a time. Most go in at the stop; for the back rows, pinch the two side fingers and take the drawer out.", [-0.9, 0.45],
             {"drawer": {"move": [0, -F.OPEN, 0]}, "pull": {}, "shell1": {"alpha": 0.3}}, {"drawer": {"move": [0, OUT + F.OPEN, 0]}, "pinch1": {}, "pinch2": {}}, {"rounds": {**see, "move": [0, 0, -90]}},
             {"drawer": {"move": [0, -OUT, 0]}, "push": {}, "shell1": {"alpha": 1}}, near=["drawer", "shell1"],
             short="Start with the lowest drawers.", more="the back rows", warn="Open one drawer at a time, and hold the frame with your other hand.")]
    return {"name": "A drawer, its frame and a wall", "items": items, "steps": steps}


# ---------------------------------------------------------------- a caliber's entry
def entry(cid, foam, places, checks, dias, wall):
    """The caliber's config.json entry with the standard drawer, or the foam drawer (foam). places: of all parts, by their files' names."""
    cal, bay = M.caliber(cid), M.caliber(cid).bay
    kind, drawers, n = "-foam" if foam else "", M.places(bay), len(cal.holes)
    tray, card, seal, pad = "tray" + kind, "card" + kind, strip_length(bay), D.pad(cal)
    many, sheet = len(drawers), f"models/{VERSION}/{cid}/{cid}_foam-pad_6.35mm.svg"
    files = {"insert": own(cid, tray), "frame": own(cid, FRAME[bay]), "head": own(cid, f"head-{bay}"), "card": own(cid, card),
             "silica_cassette": own(cid, f"silica-cassette-{bay}"), "silica_cassette_lid": own(cid, f"silica-cassette-lid-{bay}"), "bumper": own(cid, "bumper")}
    files |= {"foam_pad": own(cid, "foam-pad"), "cut_sheet": sheet} if foam else {
        "hole_deck": own(cid, "hole-deck"), "deck_click_tray": own(cid, "deck-click-tray"), "deck_click_deck": own(cid, "deck-click-deck")}

    def part(name, says, color, explode=None, file=None):       # as assembled, in the lowest drawer
        ride = {"with_drawer": True, **({"explode": explode} if explode else {})} if name != FRAME[bay] else {}
        return {"file": file or own(cid, name), "name": says, "color": color, **places[name], **ride}
    front, up = [0, -EXPLODE, 0], [0, 0, EXPLODE]
    parts = [part(FRAME[bay], "Frame", C_FRAME), part(f"head-{bay}", "Head", C_GREY, front), part(card, "Card", cal.color, [0, -2 * EXPLODE, 0]),
             part(f"strip-{bay}", "Seal strip", C_STRIP, [0, -EXPLODE / 2, 0], view(f"strip-{bay}")), part("stop-bumpers", "Stop bumpers", C_BUMPER, None, view("stop-bumpers")),
             part("foam-pad", "Foam pad", FOAM.C_FOAM, up) if foam else part("hole-deck", "Hole deck", C_GREY, up),
             part(f"silica-cassette-{bay}", "Silica cassette", C_SILICA, up), part(f"silica-cassette-lid-{bay}", "Silica cassette lid", C_SILICA, [0, 0, 2 * EXPLODE])]

    per = {"per": "drawer"}
    rows = [row(cid, FRAME[bay], "Frame", C_FRAME), row(cid, tray, "Tray", C_GREY, **per), *([] if foam else [row(cid, "hole-deck", "Hole deck", C_GREY, **per)]),
            row(cid, f"head-{bay}", "Head", C_GREY, **per), row(cid, card, "Card", cal.color, **per),
            row(cid, f"silica-cassette-{bay}", "Silica cassette", C_SILICA, **per), row(cid, f"silica-cassette-lid-{bay}", "Silica cassette lid", C_SILICA, **per),
            row(cid, "bumper", "Stop bumper (TPU 95A)", C_BUMPER, qty=2, **per)]
    if foam:
        rows.append({"name": f"Foam pad (cut, {FOAM.SHEET_PAD} mm sheet)", "mat": "foam", "area_cm2": round(pad["cs"].area() / 100, 1), "thickness": FOAM.SHEET_PAD, **per})
    rows += [{"name": f"Seal strip ({STRIP}, self-adhesive)", "mat": "foam", "length_mm": seal, **per},
             {"name": "Seal strip for the fit test", "mat": "foam", "length_mm": strip_length("small"), "once": True}]
    tests = {"test-bay": ("Fit test, front of a bay", C_FRAME), "test-click": ("Fit test, click ring", C_FRAME), "test-tray": ("Fit test, front of a tray", C_GREY),
             "test-stop": ("Fit test, back of a tray", C_GREY), "head-small": (TEST_HEAD, C_GREY),
             "test-slot-a": ("Peg test, half a slot", C_FRAME), "test-slot-b": ("Peg test, the other half", C_FRAME), "peg-1": ("Peg, narrow", C_PEG),
             "peg-2": ("Peg", C_PEG), "peg-3": ("Peg, wide", C_PEG), "peg-puller": ("Peg puller", C_PEG),
             **({} if foam else {"deck-click-tray": ("Deck-click test, strip of the tray", C_GREY), "deck-click-deck": ("Deck-click test, strip of the deck", C_GREY)})}
    rows += [row(cid, name, says, color, once=True) for name, (says, color) in tests.items()] + [row(cid, "bumper", "Stop bumper for the fit test", C_BUMPER, qty=2, once=True)]

    made = [(1, figures(FRAME[bay]))] + [(many * k, figures(p, cid)) for p, k in ((tray, 1), *([] if foam else [("hole-deck", 1)]), (f"head-{bay}", 1), (card, 1),
                                                                              (f"silica-cassette-{bay}", 1), (f"silica-cassette-lid-{bay}", 1), ("bumper", 2))]
    (t, g), (t6, g6), silica = sum_of(made), sum_of(made, 1), round(many * D.silica_g(bay), 1)
    d, pulls, stops = checks["drawer"], wall["pull"][cid], checks["drawer"]["stops"]["foam" if foam else "deck"]
    room, soft, firm = d["room"]["over_the_round_mm"][0], *pulls["opens_at_n"]
    ft, fg = sum_of([(k, figures(p)) for p, k in FIT_TEST.items()])
    pt, pg = sum_of([(1, figures(p)) for p in ("test-slot-a", "test-slot-b", "peg-1", "peg-2", "peg-3", "peg-puller")])
    layout = f"{cal.rows} rows of {cal.cols}" + (f" and {cal.cols - 1} in turn" if cal.alt else "") + ", staggered"
    specs = {
        "Holds": f"{many * n} rounds of {cal.name}: {BAY_NAME[bay]} of {n}, case head down " + (f"through a foam pad onto the tray's floor ({layout})" if foam else f"in hexagonal holes ({layout})"),
        "Frame": f"{M.OUT[0]:g} × {M.OUT[1]:g} × {M.OUT[2]:g} mm outside, the same for every caliber, so any frame stands on or beside any other. Two bays {M.BAYS['small'].h:g} mm high "
                 f"for small drawers, or one of {M.BAYS['tall'].h:g} mm for a tall one, each closed at the back and to the next: no hole goes through a wall",
        "Joints": f"four low cones on every roof stand in sockets under the next frame, and a flat peg, a little tapered, is pushed into every seam from the back until it is tight. It comes in three "
                  "widths; the peg test says which. The puller takes it out. So the back of a wall has to be in reach",
        "Base": f"one under each column: {F.BASE_T:g} mm thick, two solid toes that reach {F.TOE[0]:g} mm out in front, and recesses for six stick-on rubber feet 10 mm across. A column up to "
                f"{COLUMN} frames high then stands with every drawer open. A link holds two bases together, and two 4 mm countersunk screws can hold a base down instead of its toes",
        "Opening": f"pull the hood. A click ({d['click']['pull_n']:g} N), the seal strip and the drawer's own weight hold against it: {soft:.0f} N with the softest strip, {firm:.0f} N with the firmest. "
                   f"A full column by itself tips at {pulls['tips_at_n']:.0f} N or a little more, an empty one at {pulls['empty_tips_at_n']:.0f}, and less with another drawer open: hold the frame with the other hand, or screw the base down. "
                   "Columns pegged side by side hold each other. All of it calculated",
        "Stop": f"the drawer comes to rest {F.OPEN:g} mm out on two soft bumpers, {stops['still_in_mm']:g} mm of it still in the frame. Pinch the two side fingers, which then stand {d['stops']['fingers_in_front_mm']:g} mm out of "
                "the frame, and it comes out; pushed back in, it lets itself in",
        "Seal": f"a self-adhesive closed-cell sponge strip (EPDM or silicone), {STRIP}, about {seal} mm of it in a channel round each head, squeezed {d['seals']['squeezed_mm'][0]:g} mm against the bay all round",
        "Card": "says the caliber, in white; its hexagons mean a hole deck, its stripes foam. It stands in the head's seat: lift it, and tilt its lower edge out over the two bumps",
        "Drawer": (f"a light tray and a {FOAM.SHEET_PAD} mm closed-cell foam pad on its {d['holes']['posts']} posts: the rounds stand on the floor, the foam holds them upright. "
                   f"{round(pad['cs'].area() / 100, 1)} cm² of polyethylene (XLPE) or EVA foam, holes Ø{pad['dia']:.2f} (0.90 of the case base; fit strip {dias[0]} to {dias[-1]}): {Path(sheet).name}") if foam else
                  (f"a light tray and a {cal.deck_t:g} mm hole deck that clicks in on its {d['holes']['posts']} posts: hexagonal holes {cal.d:.2f} mm across flats, the cartridge inserts', and a ring on the floor round each case base; "
                   f"walls between the holes of {d['holes']['least_wall_mm']:g} mm at least"),
        "Silica": f"about {D.silica_g(bay):g} g of silica gel in each drawer, in a cassette right behind the head, with slots toward the rounds. With the drawer open it lifts out by its ends, and refills under its lid",
        "Fit": f"a drawer has {M.CLR:g} mm to its bay on each side; {room:g} mm are left over the longest round ({cal.oal:g} mm)",
        "Print": f"about {t} and {g:g} g for a frame with its drawers, or {t6} and {g6:g} g with a 0.6 mm nozzle; pegs, base and covers come on top. PETG for the frame, head, cassette and pegs, PLA for the tray, "
                 "deck, card, base and covers, TPU 95A for the bumpers. Everything fits a 180 mm bed without supports; the print files set the walls, the infill and the brims",
        "Tests": f"print them first, one set for every caliber: the fit test, pieces of a bay and of a tray with a small head and a plate of eight stop bumpers ({ft}, {fg:g} g; it also takes {strip_length('small')} mm of the seal strip), and the peg test ({pt}, {pg:g} g)"
                 + ("; cut the foam's fit strip before a pad" if foam else "; then the deck-click test, for this caliber's hole deck"),
    }
    shorts = {                                         # what the viewer's closed rows say of the long ones: whole facts
        "Holds": f"{many * n} rounds, {n} in each drawer" if many > 1 else f"{n} rounds in one drawer", "Frame": f"{M.OUT[0]:g} × {M.OUT[1]:g} × {M.OUT[2]:g} mm outside",
        "Joints": "cones on the roof, pegs at the back", "Base": f"one under each column, {F.BASE_T:g} mm thick", "Opening": f"with {soft:.0f} to {firm:.0f} N, by our sums",
        "Stop": f"{F.OPEN:g} mm out, on two soft bumpers", "Seal": f"a sponge strip, {STRIP}, round each head", "Card": "says the caliber, and lifts out",
        "Drawer": f"a light tray with a {FOAM.SHEET_PAD} mm foam pad" if foam else f"a light tray with a {cal.deck_t:g} mm hole deck", "Silica": f"about {D.silica_g(bay):g} g in each drawer",
        "Fit": f"{M.CLR:g} mm on each side of a drawer", "Print": f"about {t} and {g:g} g", "Tests": "print them first",
    }
    assert set(shorts) == set(specs)
    note = "Nothing has been printed yet: the fits, the springs and every force are assumptions or calculated for a 0.4 mm nozzle, so print the tests first. "
    if room < 2:
        note += f"Only {room:g} mm are left over a round at its longest. "
    if foam:
        note += "Whether the foam alone keeps the rounds upright is untested: cut the fit strip first. "
    note += "How much silica a drawer needs is an assumption, not a measured humidity."
    return {
        "id": cid, "name": cal.name, "label": cal.label, "color": cal.color, "capacity": many * n,
        "cartridge": {"rim_diameter": cal.rim, "overall_length": cal.oal, "case_base_diameter": cal.case_base}, "round_g": cal.round_g,
        "bay": bay, "drawers": [list(p) for p in drawers], "holes": [[round(x, 2), round(y, 2)] for x, y in cal.holes],
        "height": round(cal.H, 2), "hole_depth": round(cal.depth, 2), "silica_g": silica,
        "layer_pitch": M.OUT[2], "row_pitch": M.OUT[0], "size": list(M.OUT),
        "open": [0, -F.OPEN, 0], "stop": F.OPEN, "click_n": d["click"]["pull_n"], "strip_n": [pulls["softest_strip_n"], pulls["firmest_strip_n"]], "explode": {"drawer": [0, -round(D.BACK_Y + EXPLODE, 2), 0]},
        "files": files, "stl": CP.stl_zip(PROD.name, VERSION, cid), "parts": parts, "specs": specs, "spec_shorts": shorts, "print_parts": rows, "print_files": print_files(cid, bay, foam),
        "animations": [animation(cid, foam, places)], "buy": [["Under each base", f"{len(F.FEET) + 2} stick-on rubber feet, 10 mm across, or {len(F.SCREWS)} countersunk screws of 4 mm"]],
        "print_source": "PrusaSlicer 2.7.2 estimates, MK3S-class speeds: 0.4 mm nozzle, 0.2 mm layers, or 0.6 mm nozzle, 0.3 mm layers. Trays, decks, cards, base and covers (PLA) "
                        f"{LIGHT.walls} perimeters, {LIGHT.infill} % gyroid; the frames (PETG) {SHELL.walls} perimeters, {SHELL.infill} %; heads, cassettes, pegs (PETG) and bumpers (TPU) {SMALL.walls} perimeters, "
                        f"{SMALL.infill} % (all {WALLS_06} perimeters with the 0.6 mm nozzle); toes solid. Brims left out; not a timed print",
        "note": note}


# ---------------------------------------------------------------- all of it
def run(job):
    fn, *args = job
    return fn(*args)


def main():
    shutil.rmtree(PROD / "models" / VERSION, ignore_errors=True)
    grams = {f"{cid}_{name}" if cid else name: f[1] for name, of in SLICED.items() for cid, f in (of.items() if isinstance(of, dict) else [(None, of)])}
    shared, frames, tests, wall, *cals = pmap(run, [(build_shared,), (K.frame_checks,), (K.test_checks,), (K.wall_checks, grams), *((build_caliber, cid) for cid in M.CALIBERS)])
    checks = {"frame": frames, "tests": tests, "wall": wall, "calibers": {cid: c for cid, (_, c, _) in zip(M.CALIBERS, cals)}}
    (PROD / f"models/{VERSION}/checks.json").write_text(json.dumps(checks, indent=1) + "\n")
    entries, extra = [], accessories(shared)
    for cid, (places, checked, dias) in zip(M.CALIBERS, cals):
        standard, foam = (entry(cid, kind, shared | places, checked, dias, wall) for kind in (False, True))
        for e in (standard, foam):
            all_countable(e["print_files"], e["print_parts"], extra["items"])
        entries.append({**standard, "variant_fields": {"foam": foam}})
    CP.save(PROD / "config.json", {
        "title": "Cartridge slider",
        "description": "A wall of drawers for seven calibers. Every frame has the same outside and holds two small drawers or a tall one, 50 rounds in each (100 of .22 LR); frames stand on each other and beside each "
                       "other, joined by pegs from the back. A drawer is pulled by its hood, closes on a sponge strip, comes to a soft stop and has its own silica gel; a card in the caliber's colour says what is in "
                       "it. The rounds stand in hexagonal holes, or in a drop-in closed-cell foam pad.",
        "status": VERSION, "calibers": {c["id"]: c["name"] for c in entries}, "variants": {"insert": "Standard drawer", "foam": "Foam drawer"},
        "default_variant": VARIANT, "unit": "Frame", "angle": [-1.0, 0.28], "print": {"profiles": PROFILES, "bed": [180, 180]},
        "pack": {"group_by": "bay"},                             # configpack: one template for each kind of frame
        "playground": {"default": re.sub(r"[\w-]+(?=[+&;]|$)", rf"\g<0>~{VARIANT}", "0,0=308-win+9mm-luger&22-lr;1,0=45-acp&38-tpc+357-mag;2,0=38-spl+22-lr&9mm-luger")},   # the viewer's first wall, of the drawers it adds
        "versions": {VERSION: {"title": "Frames with drawers", "version": "12.0",
                               "description": "One ribbed frame, two insides: two small drawers or a tall one. Tapered pegs join frames, bases and covers; the drawers have a hood to pull, a card that says what is in "
                                              "them, a seal and a silica cassette. Every part prints on a 180 mm bed without supports.",
                               "calibers": entries, "accessories": extra}}})
    G.refresh_viewer()


if __name__ == "__main__":
    main()
