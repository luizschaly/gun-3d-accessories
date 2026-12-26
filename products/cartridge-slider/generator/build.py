"""The cartridge slider for the printer and the viewer: its models and config.json.

    python3 products/cartridge-slider/generator/build.py        (tools/build_all.py runs it, then tools/print_3mf.py)

A frame holds two small drawers or a tall one, and frames join into a wall. module.py has the numbers every part shares, frame.py the
frame and what joins it, drawer.py what is in it, and checks.py checks all of it. This runs every check, with the slicer's grams, and writes:

  models/v12/<caliber>/<caliber>_<part>.stl     a caliber's own parts, as they print: both trays, the hole deck, both cards, the
                deck-click test, and its foam pad with the cut sheet. A tray is in the drawer's coordinates (module.py), the others lie at 0, 0, 0
  models/v12/shared/<part>.stl     the parts that every caliber shares; in shared/_assembly/ what the viewer shows otherwise than it prints
  models/v12/checks.json     what the checks measured
  config.json

In config.json "at" is where the lowest corner of a part is, turned as "stand" or "flip" say (viewer/mesh.js), in the lowest drawer's
coordinates, shut. Rows and print files with "per": "drawer" are for one drawer, those with "once" are tests; what is neither is for a frame,
or, if its parts are among the version's "accessories", as many as a wall needs of them. A print file with "instead" is printed in place of
the one it names and never counted: the narrow and the wide pegs, for the middle ones. "pegs" is how many a plate has; how many a wall
needs comes from its joints, not from its frames. all_countable() stops the build at a print file that says none of this.
"""
import json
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
from checks_wall import COLUMN                                       # noqa: E402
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
    """How the viewer puts a printed part (where: a solid that is somewhere else than it is drawn) in its place: {"at", "stand" or "flip"}."""
    lies, there = F.printed(name, solid), where or solid
    for how, m in (({}, lies), ({"stand": True}, lies.rotate((90, 0, 0)).translate((0, lies.bounding_box()[5], 0))), ({"flip": True}, G.flip(lies))):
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
    parts, left_out = shared_parts(), {"bumper", "cover-side"}               # the viewer has no pose for those two: it gets them as they stand
    for name, m in parts.items():
        G.save(F.printed(name, m), PROD / f"{SHARED}{name}.stl")
    stands = {"cover-side": parts["cover-side"], "stop-bumpers": G.add(D.bumpers()), **{f"strip-{bay}": D.strip(bay, True) for bay in M.BAYS}}
    for name, m in stands.items():
        G.save(m, PROD / view(name), rest=False)
    places = {name: placed(name, m, F.peg_at("roof")[0] if name == "peg-2" else None) for name, m in parts.items()
              if name not in left_out and not name.startswith(("test", "peg-1", "peg-3", "peg-puller"))}
    return places | {name: {"at": [0, 0, 0]} for name in stands}


def build_caliber(cid):
    """Writes a caliber's own parts, checks them, and returns (its places, its checks, the holes of its foam's fit strip)."""
    cal, places = M.caliber(cid), {}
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


def accessories(places):
    """What stands under, on and between frames: the version's "accessories"."""
    def item(id_, name, color, **kw):
        r = row(None, id_, name, color)
        return {"id": id_, **r, **(places[id_] if id_ != "cover-side" else {"view": view("cover-side"), **places[id_]}), **kw}
    return {"items": [item("base", "Base", C_FRAME), item("toe-left", "Left toe", C_FRAME), item("toe-right", "Right toe", C_FRAME),
                      item("base-link", "Link between two bases", C_FRAME), {**item("peg-2", "Peg", C_PEG), "id": "peg"},
                      item("cover-top", "Top cover", C_GREY), item("cover-side", "Side cover", C_GREY)],
            "base_t": F.BASE_T, "toe": F.TOE[0],
            "note": f"One set of files for every caliber. Under each column a base, {F.BASE_T:g} mm thick, with two toes that slide into it from the front and reach "
                    f"{F.TOE[0]:g} mm out, so that a column stands with every drawer open; a link between two bases; a peg in every seam, from the back; covers "
                    "for bare sides, as wanted. The left side cover is the right one turned half round. Not printed yet."}


# ---------------------------------------------------------------- the print files
BUMPERS = "Stop bumpers, 8 (four drawers)"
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
    "instead": printed in place of that file, never counted; "pegs": how many are on it."""
    kind, tall = "-foam" if foam else "", bay == "tall"
    head_plate = "Small head, for the fit test" if tall else "Head"

    def plate(name, material, parts, note, file=None, **kw):
        """parts: names of files, with how many of each."""
        parts = {p: 1 for p in parts} if not isinstance(parts, dict) else parts
        first = next(iter(parts))
        where = own(cid, first)
        folder, stem = where.rsplit("/", 1)
        lead = f"{cid}_" if stem.startswith(cid) else ""
        how = [M.prints_as(p) for p in parts]
        assert {h.material for h in how} == {material}, (name, "one plate, one material")
        if max(h.profile.walls for h in how) > WALLS_06:
            note += f". With a 0.6 mm nozzle set {WALLS_06} perimeters"
        return {"name": name, "file": f"{folder}/{lead}print-{file or first}.3mf", "material": material, "parts": [own(cid, p) for p, n in parts.items() for _ in range(n)],
                "note": note, **kw}
    pegs = "flat; wide end to the back. The peg test says which of the three sizes: print that one. One peg for each seam between two frames, a frame and its base, or a frame and a cover"
    files = [
        plate("Fit test, two pieces of a frame", "PETG", ["test-bay", "test-click"],
              "print the tests first; one set does for every caliber. The front of a small bay, and a ring from its back where a drawer clicks; both standing, with a "
              f"{brim('test-bay')} brim. The test also takes the plates \"Fit test, two pieces of a tray\", \"{head_plate}\" (a small head: it stays on the test piece"
              f"{'' if tall else ', so print one more than the drawers need'}) and \"{BUMPERS}\" (two of them), and {strip_length('small')} mm of the seal strip: have them all first", file="fit-test-frame", once=True),
        plate("Fit test, two pieces of a tray", "PLA", ["test-tray", "test-stop"],
              f"flat, with a {brim('test-tray')} brim; " + CUT_TRAY + ". Push the head with its strip onto the front piece, four hooks at once, and that into the bay: it should go in all round "
              "and squeeze the strip. Press the bumpers into the fingers of the back piece and push it into the bay from the front, then pull: it stops, and comes out with both "
              "fingers pinched. In the ring it should click", file="fit-test-tray", once=True)]
    if tall:
        files.append(plate("Small head, for the fit test", "PETG", ["head-small"], "on its back; the tests are pieces of a small bay, so they need the small head", once=True))
    files += [
        plate("Peg test", "PETG", ["test-slot-a", "test-slot-b", "peg-1", "peg-2", "peg-3", "peg-puller"],
              f"the two halves of a slot, standing, with a {brim('test-slot-a')} brim (cut it out of the slots), a peg of each size and the puller. Hold the halves together and push each peg in from the "
              "closed end: keep the size that gets tight with its end just inside. The puller hooks into its notches", file="peg-test", once=True)]
    if not foam:
        files.append(plate("Deck-click test", "PLA", ["deck-click-tray", "deck-click-deck"],
                           "flat. A strip of the tray and one of its hole deck: the deck's strip should click in under the two bumps and stay", file="deck-click", once=True))
    files += [
        plate("Frame", "PETG", [FRAME[bay]], f"for {BAY_NAME[bay]} of any caliber of that size; standing on its closed back, with a {brim(FRAME[bay])} brim: {CUT_FRAME}"),
        plate("Tray", "PLA", ["tray" + kind], f"flat, with a {brim('tray')} brim: it holds the ends of the two side fingers down as they print. Then " + CUT_TRAY, per="drawer")]
    if not foam:
        files.append(plate("Hole deck", "PLA", ["hole-deck"], "flat, no brim; it clicks into the tray", per="drawer"))
    files += [
        plate("Head", "PETG", [f"head-{bay}"], "on its back, the hood up, no brim; it clicks onto the tray once, for good", per="drawer"),
        plate("Card, two colours", "PLA", ["card" + kind], f"on its back, no brim, in the caliber's colour; filament change to white at Z {CHANGE:g} mm: the label is all that is higher "
              "(one colour: skip the change)", per="drawer", change=CHANGE),
        plate("Silica cassette and lid", "PETG", [f"silica-cassette-{bay}", f"silica-cassette-lid-{bay}"],
              f"the cassette standing, with a {brim('silica-cassette')} brim, and its lid with a {brim('silica-cassette-lid')} one: trim them off",
              file=f"silica-cassette-{bay}", per="drawer"),
        plate(BUMPERS, "TPU", {"bumper": 8},
              f"in TPU 95A: a softer one, 85A, takes only a third of a full drawer's knock. On their side, each with a {brim('bumper')} brim: trim it off. Two for each drawer", file="bumpers", per="drawer", boxes=4),
        plate("Pegs, 8, the middle size", "PETG", {"peg-2": 8}, pegs, file="pegs-2", pegs=8),
        plate("Pegs, 8, the narrow size (instead of the middle one)", "PETG", {"peg-1": 8}, pegs, file="pegs-1", pegs=8, instead=f"{SHARED}print-pegs-2.3mf"),
        plate("Pegs, 8, the wide size (instead of the middle one)", "PETG", {"peg-3": 8}, pegs, file="pegs-3", pegs=8, instead=f"{SHARED}print-pegs-2.3mf"),
        plate("Base with its toes and a link", "PLA", ["base", "toe-left", "toe-right", "base-link"],
              f"one plate for each column. The toes print solid, {TOE.infill} % infill, for a column stands on them as it is pulled: the file sets it, for them alone. Flat, with a {brim('base')} brim, all that a "
              "180 mm bed has room for: trim it off, also out of the channels under the base. The link is for the seam to the next base", file="base"),
        plate("Top cover", "PLA", ["cover-top"], f"as wanted, one for each column; flat, its face down, with a {brim('cover-top')} brim"),
        plate("Side cover", "PLA", ["cover-side"], f"as wanted, one for each bare side of a frame, left or right; flat, its face down, with a {brim('cover-side')} brim")]
    return files


def all_countable(files, rows, items):
    """Stops the build when a print file doesn't say how often it is printed: "per", "once" or "instead", unless its parts are a frame's
    own (rows of "print_parts" with neither per nor once) or the accessories (items), which their own count goes for."""
    frames, extras = {r["file"] for r in rows if "file" in r and not {"per", "once"} & set(r)}, {i["file"] for i in items}
    for f in files:
        assert {"per", "once", "instead"} & set(f) or set(f["parts"]) <= frames or set(f["parts"]) <= extras, \
            f"{f['file']}: neither per, once nor instead, and it isn't a frame's own: how many are to be printed?"
    counted = {f["file"] for f in files if "instead" not in f}
    for f in files:
        assert f.get("instead", f["file"]) in counted, f"{f['file']}: instead of {f.get('instead')}, which isn't a counted print file"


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
    rows.append({"name": f"Seal strip ({STRIP}, self-adhesive)", "mat": "foam", "length_mm": seal, **per})
    tests = {"test-bay": ("Fit test, front of a bay", C_FRAME), "test-click": ("Fit test, click ring", C_FRAME), "test-tray": ("Fit test, front of a tray", C_GREY),
             "test-stop": ("Fit test, back of a tray", C_GREY), **({"head-small": ("Fit test, small head", C_GREY)} if bay == "tall" else {}),
             "test-slot-a": ("Peg test, half a slot", C_FRAME), "test-slot-b": ("Peg test, the other half", C_FRAME), "peg-1": ("Peg, narrow", C_PEG),
             "peg-2": ("Peg", C_PEG), "peg-3": ("Peg, wide", C_PEG), "peg-puller": ("Peg puller", C_PEG),
             **({} if foam else {"deck-click-tray": ("Deck-click test, strip of the tray", C_GREY), "deck-click-deck": ("Deck-click test, strip of the deck", C_GREY)})}
    rows += [row(cid, name, says, color, once=True) for name, (says, color) in tests.items()]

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
        "open": [0, -F.OPEN, 0], "stop": F.OPEN, "click_n": d["click"]["pull_n"], "explode": {"drawer": [0, -round(D.BACK_Y + EXPLODE, 2), 0]},
        "files": files, "stl": CP.stl_zip(PROD.name, VERSION, cid), "parts": parts, "specs": specs, "print_parts": rows, "print_files": print_files(cid, bay, foam),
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
        "unit": "Frame", "print": {"profiles": PROFILES, "bed": [180, 180]},
        "pack": {"group_by": "bay"},                             # configpack: one template for each kind of frame
        "playground": {"default": "0,0=308-win;1,0=9mm-luger+22-lr;2,0=357-mag;3,0=45-acp+38-tpc;4,0=38-spl"},   # the viewer's first layout
        "versions": {VERSION: {"title": "Frames with drawers", "version": "12.0",
                               "description": "One ribbed frame, two insides: two small drawers or a tall one. Tapered pegs join frames, bases and covers; the drawers have a hood to pull, a card that says what is in "
                                              "them, a seal and a silica cassette. Every part prints on a 180 mm bed without supports.",
                               "calibers": entries, "accessories": extra}}})
    G.refresh_viewer()


if __name__ == "__main__":
    main()
