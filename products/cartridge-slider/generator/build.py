"""The cartridge slider for the printer and the viewer: its models and config.json.

    python3 products/cartridge-slider/generator/build.py        (tools/build_all.py runs it, then tools/print_3mf.py)

One frame holds two small drawers, or without its divider a tall one, and frames join into a wall. module.py has the numbers every part shares, frame.py the frame and what stands under and on it,
rail.py what a drawer runs in, front.py its two fronts, drawer.py the rest of it, joints.py the clips, tests.py the test pieces. This writes:

  models/v13/<caliber>/<caliber>_<part>.stl     a caliber's own parts, as they print: both trays, the hole deck, its cards, the deck-click test, and its foam pad with the cut sheet.
                A tray is in the drawer's coordinates (module.py), the others lie at 0, 0, 0
  models/v13/shared/<part>.stl     the parts that every caliber shares; in shared/_assembly/ what is bought and only shown: cords and strips, as they lie squeezed
  models/v13/checks.json     what wall_checks() found with the slicer's grams
  config.json

It stops when a part has no slicer figure, or is on more or fewer print files of its front than are asked for, or has no place in the viewer, or isn't the same with both fronts and doesn't say so. Of the design's checks it runs only
those that want the slicer's grams, the wall's. The others take ten minutes and 9 GB: run checks.py after a change to a part.

In config.json "at" is where the lowest corner of a part is, turned as "stand", "flip" or "side" say (viewer/mesh.js; "side": -1 is a quarter turn the other way), in the lowest drawer's coordinates, shut.
What has a "front" goes with that front only. Rows and print files with "per": "drawer" are for one drawer, those with "once" are tests; what is neither is for a frame, or, if its parts are among the
version's "accessories", as many as a wall needs of them. "clips" is how many a plate has; how many a wall needs comes from its seams: at "over" a clip lies as its file does, at "beside" it is turned as "side": -1. on_plates() counts it all.
"""
import json
import math
import re
import shutil
import sys
from collections import Counter
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parent))
import module as M                                                   # noqa: E402  (first: it says where the others are)
import checks_wall as W                                              # noqa: E402
import configpack as CP                                              # noqa: E402
import drawer as D                                                   # noqa: E402
import foam as FOAM                                                  # noqa: E402  (the cartridge inserts')
import frame as B                                                    # noqa: E402
import friction as FR                                                # noqa: E402
import front as F                                                    # noqa: E402
import geometry as G                                                 # noqa: E402
import joints as J                                                   # noqa: E402
import nose as N                                                     # noqa: E402  (the cartridge inserts', too)
import rail as R                                                     # noqa: E402
import rubs as RB                                                    # noqa: E402
import tests as TP                                                   # noqa: E402
from checks_fittings import pull_way                                 # noqa: E402
from checks_frame import GROUND, RUBBER, SCREW, tilt_for_a_finger                               # noqa: E402
from checks_front import SPONGE_MPA, card_way, light_click, strip_drag    # noqa: E402
from checks_rail import GRIP                                         # noqa: E402
from checks_shared import MU                                         # noqa: E402
from pool import pmap                                                # noqa: E402
from profiles import WALLS_06                                        # noqa: E402

VERSION, PROD = "v13", M.PROD
SHARED = f"models/{VERSION}/shared/"
C_BLACK, C_TRAY, C_LIGHT, C_SILICA, C_SEAL = "#1B1D1F", "#4A4F54", "#C9CDD0", "#ECEBE6", "#1E2328"
EXPLODE = 30.0                                         # exploded view: between parts pulled apart
CARD_CHANGE = 2.4                                      # a card's filament change: what stands higher is its white label
FRONTS = {"knob": "Knob", "pull": "Pull"}              # the first is what the viewer opens with
VARIANT = "foam"                                       # and with this drawer; its first wall is of standard ones, whose fronts have hexagons
PARTS = {"frame": ("Frame", C_BLACK), "divider": ("Divider", C_BLACK), "runner-stop": ("Runner's stop", C_LIGHT), "runner-spring": ("Runner's spring", C_LIGHT), "runner": ("Runner", C_LIGHT), "tray": ("Tray", C_TRAY),
         "hole-deck": ("Hole deck", C_TRAY), "silica-cassette-lid": ("Silica cassette's lid", C_SILICA), "silica-cassette": ("Silica cassette", C_SILICA), "front-knob": ("Knob front", None), "front-pull": ("Pull front", None),
         "knob-bar": ("Knob's bar", C_LIGHT), "knob-roof": ("Knob's roof", C_BLACK), "knob-cam": ("Knob's cam", C_BLACK), "knob": ("Knob", C_BLACK), "bolt": ("Bolt", C_BLACK), "card": ("Card", C_BLACK)}
                                                       # what a frame and its drawers have, by how their files' names begin: what it is called, and its colour, or the caliber's
WALL = {"base": ("Base", C_LIGHT), "foot": ("Foot", C_LIGHT), "cover-plain": ("Cover", C_BLACK), "cover-handle": ("Handle's cover", C_BLACK), "handle-lock": ("Handle's lock", C_LIGHT), "handle": ("Handle", C_LIGHT),
        "tie": ("Wall tie", C_LIGHT), "pin": ("Pin", C_LIGHT), "clip": ("Clip", C_LIGHT)}      # and what goes with a wall
TESTS = {"test-mouth": "Mouth test, front of a bay", "test-tray": "Mouth test, front of a tray", "test-card": "Mouth test, card without its letters", "test-channel": "Runner test, a frame's side",
         "test-runner": "Runner test, a runner", "test-rail": "Runner test, a tray's side", "runner-stop": "Runner test, a runner's stop", "runner-spring": "Runner test, a runner's spring",
         "test-corner-low": "Clip test, a frame's upper corner", "test-corner-high": "Clip test, a frame's lower corner", "clip": "Clip test, a clip", "deck-click-tray": "Deck-click test, strip of the tray",
         "deck-click-deck": "Deck-click test, strip of the deck"}      # and the tests' pieces; what isn't here is of a small front, for the mouth test
BOUGHT = [("base", len(B.FEET) + 2, "stick-on rubber feet, 10 mm across and 3 mm thick"), ("tie", 2, "countersunk 4 mm screws, with plugs for your wall")]        # what is bought for each: an accessory's id, how many, what
BOUGHT_PIECES = {"base": {"id": "rubber-foot", "groups": ["base"], "name": "Rubber foot", "color": C_SEAL, "bought": True}}      # what of it the viewer draws
FEET_MU = 0.5, 0.8                                     # friction: rubber feet on a table, or whatever they stand on, a poor one and a good one (assumed)
CORD = f"{F.CORD:g} mm round, soft closed-cell silicone sponge, ASTM 2C1"
STRIP = f"{F.STRIP[0]:g} × {F.STRIP[1]:g} mm"
BAY_NAME = {"small": "two small drawers", "tall": "one tall drawer"}
# The viewer's groups of pieces, in menu order: {id: (name, the ids of its pieces, a test's without "test-", those of others that it needs to do its job)}. A piece's own group comes first in its list.
# A drawer is no drawer without its front, and its runners are its hinges; the tie's pin goes down through the plain cover; by the handle a column hangs from its cover, which the clips keep on it. The rails a runner carries are one piece with the tray
FRONT = ["front-knob", "front-pull", "knob", "knob-bar", "knob-roof", "knob-cam", "bolt-left", "bolt-right", "card-knob", "card-pull", "cord", "knob-cord", "strip"]
RUNNERS, SILICA = ["runner", "runner-stop", "runner-spring"], ["silica-cassette", "silica-cassette-lid"]
GROUPS = {"drawer": ("Drawer", ["tray", "hole-deck", "foam-pad", "deck-click-tray", "deck-click-deck"], [*FRONT, *SILICA, *RUNNERS]),
          "front": ("Front", FRONT, []),
          "runners": ("Runners", [*RUNNERS, "channel", "rail"], []),      # the last two are only tests' pieces
          "silica": ("Silica", SILICA, []),
          "frame": ("Frame and divider", ["frame", "divider", "divider-cords", "cover-plain", "mouth"], []),      # and the cover on a column
          "base": ("Base and feet", ["base", "foot", "rubber-foot"], []),
          "joining": ("Joining", ["clip", "tie", "pin", "corner-low", "corner-high"], ["cover-plain"]),
          "carrying": ("Carrying", ["handle", "handle-lock", "cover-handle"], ["clip"])}

# PrusaSlicer 2.7.2's figures for each file: time and grams with a 0.4 mm nozzle (0.2 mm layers, 0.45 mm lines), then with a 0.6 mm one
# (0.3 mm layers, 0.65 mm lines); the first layer as high as the others, its lines the slicer's 200 % of that, 0.40 and 0.60 mm. How each part is sliced, its brim too: PRINTS in module.py, PROFILES in
# tools/profiles.py; with the 0.6 mm nozzle WALLS_06 perimeters at most. Gyroid infill; what is 100 %, rectilinear. Speeds, mm/s (MK3S class): perimeters 45, outer and small ones 25, infill and solid
# layers 80, top 40, first layer 20, travel 180, bridges the slicer's own. No skirt, no supports. Each file alone, in the middle of a 180 mm bed. Refreshed by hand after a change (tools/estimates.py tells which).
SLICED = {
    "frame": ("23h31", 278.6, "11h50", 292.0), "divider": ("2h32", 40.6, "1h32", 52.0), "runner": ("1h03", 15.5, "0h33", 15.6), "runner-stop": ("0h02", 0.3, "0h02", 0.33),
    "runner-spring": ("0h10", 1.5, "0h05", 1.5), "front-knob-small-hexagons": ("2h22", 31.7, "1h15", 35.9), "front-knob-small-stripes": ("2h20", 31.9, "1h15", 36.1),
    "front-knob-tall-hexagons": ("3h51", 55.6, "1h59", 63.0), "front-knob-tall-stripes": ("3h43", 55.8, "1h58", 63.2), "knob-small": ("0h28", 5.7, "0h15", 6.3),
    "knob-tall": ("0h32", 6.8, "0h17", 7.7), "knob-bar-small": ("0h12", 2.3, "0h07", 2.5), "knob-bar-tall": ("0h13", 2.7, "0h07", 3.0),
    "knob-roof-small": ("0h04", 0.9, "0h02", 1.1), "knob-roof-tall": ("0h05", 1.0, "0h03", 1.3), "knob-cam-small": ("0h19", 3.6, "0h11", 4.2),
    "knob-cam-tall": ("0h21", 4.2, "0h12", 5.0), "bolt-small-left": ("0h16", 3.2, "0h08", 3.3), "bolt-small-right": ("0h16", 3.2, "0h08", 3.2),
    "bolt-tall-left": ("0h39", 6.9, "0h21", 7.0), "bolt-tall-right": ("0h39", 6.9, "0h21", 6.9), "front-pull-small": ("1h40", 23.5, "0h54", 27.0),
    "front-pull-tall": ("2h46", 42.7, "1h31", 50.9), "silica-cassette-small": ("1h06", 7.7, "0h37", 7.7), "silica-cassette-tall": ("2h38", 17.8, "1h32", 17.7),
    "silica-cassette-lid-small": ("0h12", 1.8, "0h07", 1.8), "silica-cassette-lid-tall": ("0h12", 1.8, "0h07", 1.8), "base": ("4h27", 72.4, "2h28", 88.5),
    "foot": ("1h19", 21.8, "0h40", 22.1), "cover-plain": ("3h16", 53.9, "1h55", 69.8), "cover-handle": ("4h10", 69.7, "2h21", 88.0), "handle": ("4h28", 56.1, "2h09", 59.1),
    "handle-lock": ("0h06", 1.2, "0h03", 1.2), "tie": ("0h58", 11.2, "0h33", 12.8), "pin": ("0h12", 2.3, "0h06", 2.6), "clip": ("0h04", 0.51, "0h02", 0.51),
    "test-mouth": ("4h18", 50.3, "2h12", 51.7), "test-tray": ("1h56", 20.5, "1h05", 23.8), "test-channel": ("2h01", 20.4, "0h58", 19.8),
    "test-runner": ("0h51", 12.5, "0h27", 12.6), "test-rail": ("0h41", 7.2, "0h24", 8.3), "test-corner-low": ("0h43", 8.7, "0h21", 7.9),
    "test-corner-high": ("1h12", 13.7, "0h37", 14.1), "test-card-knob": ("0h09", 2.2, "0h06", 3.0), "test-card-pull": ("0h15", 4.0, "0h10", 5.5),
    "tray": {
        "9mm-luger": ("6h33", 74.6, "3h35", 81.4), "45-acp": ("6h24", 72.0, "3h32", 79.1), "38-tpc": ("6h36", 74.8, "3h35", 81.6), "38-spl": ("7h33", 83.7, "4h11", 94.2),
        "357-mag": ("7h25", 82.7, "4h06", 93.3), "22-lr": ("6h19", 71.8, "3h28", 79.1), "308-win": ("9h08", 99.3, "5h01", 111.0),
    },
    "tray-foam": {
        "9mm-luger": ("6h25", 73.8, "3h30", 80.7), "45-acp": ("6h15", 71.2, "3h29", 78.4), "38-tpc": ("6h27", 73.9, "3h30", 80.8), "38-spl": ("7h23", 82.8, "4h07", 93.5),
        "357-mag": ("7h16", 81.8, "4h00", 92.5), "22-lr": ("6h14", 71.4, "3h25", 78.8), "308-win": ("9h00", 98.7, "4h59", 110.4),
    },
    "hole-deck": {
        "9mm-luger": ("1h21", 14.9, "0h53", 18.6), "45-acp": ("1h08", 11.3, "0h41", 13.2), "38-tpc": ("1h21", 14.9, "0h53", 18.6), "38-spl": ("1h22", 15.4, "0h54", 19.3),
        "357-mag": ("1h22", 15.4, "0h54", 19.3), "22-lr": ("1h42", 17.6, "1h08", 21.9), "308-win": ("1h28", 14.9, "0h56", 18.3),
    },
    "card-knob": {
        "9mm-luger": ("0h10", 2.3, "0h06", 3.0), "45-acp": ("0h10", 2.3, "0h06", 3.1), "38-tpc": ("0h10", 2.3, "0h06", 3.1), "38-spl": ("0h12", 3.0, "0h08", 4.2),
        "357-mag": ("0h12", 3.1, "0h08", 4.2), "22-lr": ("0h09", 2.3, "0h06", 3.0), "308-win": ("0h12", 3.1, "0h08", 4.2),
    },
    "card-pull": {
        "9mm-luger": ("0h22", 4.1, "0h12", 5.0), "45-acp": ("0h20", 4.1, "0h12", 5.2), "38-tpc": ("0h20", 4.1, "0h12", 5.2), "38-spl": ("0h52", 11.0, "0h30", 13.3),
        "357-mag": ("0h52", 11.0, "0h30", 13.3), "22-lr": ("0h20", 4.1, "0h12", 5.1), "308-win": ("0h52", 11.1, "0h30", 13.3),
    },
    "card-pull-foam": {
        "9mm-luger": ("0h21", 4.3, "0h12", 5.1), "45-acp": ("0h19", 4.2, "0h12", 5.3), "38-tpc": ("0h20", 4.2, "0h12", 5.3), "38-spl": ("0h52", 11.6, "0h31", 13.6),
        "357-mag": ("0h52", 11.7, "0h31", 13.7), "22-lr": ("0h20", 4.2, "0h12", 5.2), "308-win": ("0h52", 11.7, "0h31", 13.7),
    },
    "deck-click-tray": {
        "9mm-luger": ("0h57", 10.2, "0h29", 10.0), "45-acp": ("0h54", 9.4, "0h28", 9.4), "38-tpc": ("0h58", 10.2, "0h29", 10.1), "38-spl": ("1h00", 10.5, "0h31", 10.4),
        "357-mag": ("0h58", 10.2, "0h30", 10.1), "22-lr": ("0h50", 9.0, "0h26", 9.1), "308-win": ("1h20", 12.8, "0h41", 12.6),
    },
    "deck-click-deck": {
        "9mm-luger": ("0h20", 3.7, "0h13", 4.6), "45-acp": ("0h17", 2.7, "0h10", 3.1), "38-tpc": ("0h20", 3.7, "0h13", 4.6), "38-spl": ("0h20", 3.9, "0h13", 4.7),
        "357-mag": ("0h20", 3.9, "0h13", 4.7), "22-lr": ("0h26", 4.5, "0h17", 5.5), "308-win": ("0h22", 3.8, "0h14", 4.4),
    },
}
LIGHT, SHELL, FULL_, SOLID = (M.PROFILES[name] for name in ("light", "shell", "full", "solid"))
PROFILES = {"0.4": {"nozzle": 0.4, "layer_height": 0.2, "extrusion_width": 0.45, "perimeters": LIGHT.walls, "infill": f"{LIGHT.infill} % gyroid",
                    "note": f"top / bottom layers {LIGHT.top} / {LIGHT.bottom}; frames, dividers, knob fronts, bases and plain covers {SHELL.walls} perimeters; the smaller parts {FULL_.walls} perimeters, "
                            f"{FULL_.infill} %, {FULL_.top} / {FULL_.bottom}, the handle {M.PROFILES['dense'].infill} %; runners and feet {SOLID.infill} %"},
            "0.6": {"nozzle": 0.6, "layer_height": 0.3, "extrusion_width": 0.65, "perimeters": min(LIGHT.walls, WALLS_06), "infill": f"{LIGHT.infill} % gyroid",
                    "note": "about half the print time and a little more plastic; the springs, the knob's cam and the seats for the noses are coarser: print the tests with it too"}}


# ---------------------------------------------------------------- the files
OWN = (*W.OWN, "deck-click", "foam-pad")               # what is a caliber's own: its file's name begins with the caliber


def own(cid, name):
    """The file of a caliber's own part, or of a shared one, by its name."""
    return f"models/{VERSION}/{cid}/{cid}_{name}.stl" if name.startswith(OWN) else f"{SHARED}{name}.stl"


def view(name):
    return f"{SHARED}_assembly/{name}.stl"


def prints_as(name):
    """How a part's file is printed: a test piece as what it is cut from."""
    return M.prints_as(name.removeprefix("test-"))


def printed(name, m):
    return M.printed(name.removeprefix("test-"), m)


def shared_parts():
    """Every part that all calibers share, by its file's name, where it is in the lowest frame, its drawer shut and locked."""
    parts = {"frame": B.frame(), "divider": B.divider(), "runner": R.runner(), "runner-stop": R.runner_stop(), "runner-spring": R.spring(), "base": B.base(), "foot": B.foot("left"),
             "cover-plain": B.cover("plain"), "cover-handle": B.cover("handle"), "handle": B.handle(), "handle-lock": B.handle_lock(), "tie": B.tie(), "pin": B.pin(), "clip": J.clip()}
    for bay in M.BAYS:
        parts |= {f"silica-cassette-{bay}": D.cassette(bay), f"silica-cassette-lid-{bay}": D.cassette_lid(bay)} | F.on_tray(bay, "pull")
        for pattern in F.PATTERNS:
            parts |= F.on_tray(bay, "knob", pattern)
    cards = {f"card-{front}": F.card_blank("small", front) for front in FRONTS}
    return parts | {f"test-{name}": m for name, m in (TP.mouth_test() | cards | TP.runner_test() | TP.clip_test()).items()}


def caliber_parts(cal):
    """A caliber's own, by its file's name without the caliber."""
    tray, deck = D.deck_click(cal)
    return {name: m for foam in (False, True) for front in FRONTS for name, m in D.parts(cal, front, foam).items() if name.startswith(OWN)} | {
        "foam-pad": D.pad(cal)["solid"], "deck-click-tray": tray, "deck-click-deck": deck}


def bought():
    """What is only shown, not printed, where it lies."""
    out = {"divider-cords": B.end_cords()}
    for bay in M.BAYS:
        out |= {f"cord-{bay}": F.cord(bay, True), f"knob-cord-{bay}": F.knob_ring(bay, True), f"strip-{bay}": F.strip(bay, True)}
    return out


def poses(m):
    """Every way the viewer turns a file (viewer/mesh.js, posed()): (its name in the config, the part so)."""
    def low(k):
        b = k.bounding_box()
        return k.translate((-b[0], -b[1], -b[2]))
    for how, turns in (({}, ()), ({"stand": True}, ((90, 0, 0),)), ({"flip": True}, ((180, 0, 0),)), ({"side": True}, ((0, -90, 0),)), ({"flip": True, "stand": True}, ((180, 0, 0), (90, 0, 0))), ({"side": -1}, ((0, 90, 0),))):
        k = m
        for turn in turns:
            k = k.rotate(turn)
        yield how, low(k)


def placed(name, solid, where=None):
    """How the viewer puts a printed part (where: a solid that is somewhere else than it is drawn) in its place: {"at", and how it is turned}."""
    there = where or solid
    for how, m in poses(printed(name, solid)):
        at = [round(b, 3) + 0.0 for b in there.bounding_box()[:3]]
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


def on_the_right():
    """What is one file for both sides, on the right."""
    return {"runner": R.runner_at("right", 0), "runner-stop": R.runner_stop_at("right", 0), "runner-spring": M.on_side(R.spring(), "right"), "foot": B.foot("right")}


def build_shared():
    """Writes the shared parts and returns the places of those that the viewer shows, by their files' names; what is on the right too as "runner-right", the second clip in a seam as "clip-2", the one between neighbours as "clip-beside"."""
    parts, places = shared_parts(), {}
    also = {f"{name}-right": (name, m) for name, m in on_the_right().items()} | {"clip": ("clip", J.clip_at("over", 0)), "clip-2": ("clip", J.clip_at("over", 1)), "clip-beside": ("clip", J.clip_at("beside"))}
    for name, m in parts.items():
        G.save(printed(name, m), PROD / f"{SHARED}{name}.stl")
        if not name.startswith("test"):
            places[name] = placed(name, m)
    return places | {name: placed(file, parts[file], where) for name, (file, where) in also.items()}


def build_bought():
    """The same for bought()."""
    for name, m in bought().items():
        G.save(m, PROD / view(name), rest=False)
    return {name: {"at": [0, 0, 0]} for name in bought()}


def build_caliber(cid):
    """Writes a caliber's own parts, and returns (its places, the holes of its foam's fit strip)."""
    cal, places = M.caliber(cid), {}
    same_with_both(cal)
    for name, m in caliber_parts(cal).items():
        tray = name.startswith("tray")
        G.save(m if tray else printed(name, m), PROD / own(cid, name), rest=not tray)
        if not name.startswith(("tray", "deck-click")):
            places[name] = placed(name, m)
    return places, pad_svg(PROD / f"models/{VERSION}/{cid}/{cid}_foam-pad_6.35mm.svg", cal, D.pad(cal))


# ---------------------------------------------------------------- what goes with which front
def by_front(of):
    """[(name, how many, {} or {"front": that front})] of {front: {name: how many}}: first what every front has."""
    first = next(iter(of.values()))
    both = {name: n for name, n in first.items() if all(names.get(name) == n for names in of.values())}
    return [(name, n, {}) for name, n in both.items()] + [(name, n, {"front": front}) for front, names in of.items() for name, n in names.items() if name not in both]


def same_with_both(cal, parts=D.parts):
    """Stops the build when a file that a drawer has with either front isn't the same part with both, for it has no "front"."""
    for foam in (False, True):
        knob, pull = (parts(cal, front, foam) for front in FRONTS)
        for name in knob.keys() & pull.keys():
            a, b = knob[name], pull[name]
            off = (a - b).volume() + (b - a).volume()
            assert off < 0.01, f"{cal.id} {name}: {off:.2f} mm3 differ between the knob front's and the pull front's, but it has one file and no \"front\""


# ---------------------------------------------------------------- what the slicer says
def figures(name, cid=None):
    """(time, grams, time, grams) of a part; there is no config without them."""
    f = SLICED.get(name)
    f = f.get(cid) if isinstance(f, dict) else f
    assert f, f"no slicer figures for {name}{f' of {cid}' if name.startswith(OWN) else ''}: slice it and enter them in SLICED"
    return f


def all_sliced():
    """Stops the build at a part without figures, all of them at once; and at figures of a part that there isn't."""
    names = {(name, None) for name in shared_parts()} | {(name, cid) for cid in M.CALIBERS for name in caliber_parts(M.caliber(cid)) if name != "foam-pad"}
    have = {(name, cid) for name, of in SLICED.items() for cid in (of if isinstance(of, dict) else [None])}
    say = lambda some: ", ".join(sorted(f"{cid}_{name}" if cid else name for name, cid in some))                  # noqa: E731
    assert not names - have, f"no slicer figures: slice these and enter them in SLICED: {say(names - have)}"
    assert not have - names, f"slicer figures of no part: {say(have - names)}"


def sum_of(rows, nozzle=0):
    """What so many parts take, [(how many, figures)]: ("46h21", 485.2)."""
    minutes = sum(n * (int(h) * 60 + int(m)) for n, f in rows for h, m in [f[2 * nozzle].split("h")])
    return f"{minutes // 60}h{minutes % 60:02d}", round(sum(n * f[2 * nozzle + 1] for n, f in rows), 1)


RUNS = {"runner": 2, "runner-stop": 2, "runner-spring": 2}        # what a drawer runs on
CLIP_TEST, RUNNER_TEST = {"test-corner-low": 1, "test-corner-high": 2, "clip": 1}, {"test-channel": 1, "test-runner": 1, "runner-stop": 1, "runner-spring": 1}
DECK_CLICK = {"deck-click-tray": 1, "deck-click-deck": 1}
CLIPS = 8                                              # on their plate


def in_a_frame(cal):
    """What is printed for a frame itself: {name: how many}."""
    return {"frame": 1, **({"divider": 1} if cal.bay == "small" else {})}


def in_a_drawer(cal, front, foam):
    """And for each of its drawers."""
    return RUNS | dict.fromkeys(D.parts(cal, front, foam), 1)


def full_frame(cid, front, foam):
    """All that is printed for a frame with its drawers: [(how many, a part's name)]."""
    cal = M.caliber(cid)
    return [(n, name) for name, n in in_a_frame(cal).items()] + [(M.BAYS[cal.bay].drawers * n, name) for name, n in in_a_drawer(cal, front, foam).items()]


def small_front(front):
    """The names of a small front's parts, but its card, for the mouth test."""
    return list(F.on_tray("small", front))


def tests(front):
    """All that the tests print with that front, but the deck-click test: {name: how many}."""
    return {"test-mouth": 1, **dict.fromkeys(small_front(front), 1), "test-tray": 1, f"test-card-{front}": 1, "test-rail": 1, **RUNNER_TEST, **CLIP_TEST}


def ident(name, once=False):
    """A piece's id, from its file's name: the same for every caliber, both sizes of drawer and both kinds; a test's begins with "test-"."""
    i = re.sub(r"-(small|tall|hexagons|stripes|foam)(?=-|$)", "", name)
    return "test-" + i if once and not i.startswith("test-") else i


def groups_of(i):
    """The groups a piece is in; a test is in the group of what it tries."""
    groups = [g for shared in (1, 2) for g, of in GROUPS.items() if i.removeprefix("test-") in of[shared]]
    assert groups, f"{i} is in no group: add it to GROUPS"
    return groups


def row(cid, name, says, color, **kw):
    """A part in "print_parts": its file, how it prints and what that takes."""
    how, (t, g, t6, g6), i = prints_as(name), figures(name, cid), ident(name, kw.get("once"))
    # no "mat" is PLA: the viewer's planner adds up by that (partsData() names it)
    return {"id": i, "groups": groups_of(i), "file": own(cid, name), "name": says, **({} if how.material == "PLA" else {"mat": how.material.lower()}), "color": color, "qty": 1, "time": t, "g": g, "nozzle_0.6": {"time": t6, "g": g6},
            **({"brim": int(how.brim) if how.brim == int(how.brim) else how.brim} if how.brim else {}), "profile": next(k for k, p in M.PROFILES.items() if p == how.profile), **kw}


# ---------------------------------------------------------------- what stands under, on and between frames
def tips(w):
    """How far each column of 1 to COLUMN frames is from tipping, in the worst mix there is for it (checks_wall.py, tipping()): "free", on its feet, and "tied", with its feet in: mm to spare, below 0 it tips.
    pull_n: free, the lightest pull forward at an open drawer that tips it; opening_n: at a shut one, with every drawer shut, by its front (opening()). tie_n: tied, what the tie holds then, with a firm pull at the top drawer."""
    free, tied = ({out: [W.tipping(w, n, out, tie) for n in range(1, W.COLUMN + 1)] for out in W.OUTS} for tie in (False, True))
    take = lambda of, key: {out: [v[key] for v in row_] for out, row_ in of.items()}            # noqa: E731
    return {"free": take(free, "spare_mm"), "tied": take(tied, "spare_mm"), "pull_n": take(free, "a_pull_tips_it_n"), "opening_n": {front: [W.tips_shut(w, n, front)[0] for n in range(1, W.COLUMN + 1)] for front in FRONTS}, "tie_n": take(tied, "and_pulled_n")}


def accessories(places, w):
    """The version's "accessories"."""
    def item(id_, name=None, place=None, **kw):
        r = row(None, name or id_, *WALL[name or id_])
        return {**r, "id": id_, **places[place or name or id_], **kw}
    column, _ = W.numbers(w)
    cover, tie, pin, handle = (m.bounding_box() for m in (B.cover("plain"), B.tie(), B.pin(), B.handle()))
    assert not {*places["clip"], *places["clip-2"]} - {"at"} and places["clip-beside"].get("side") == -1, "a clip lies as its file does in a seam over a frame, and is turned as \"side\": -1 beside one: the viewer knows no other"
    return {"items": [item("base"), item("foot-left", "foot"), item("foot-right", "foot", "foot-right"), *(item(name) for name in ("cover-plain", "cover-handle", "handle", "handle-lock", "tie", "pin")),
                      item("clip", over=[places[name]["at"] for name in ("clip", "clip-2")], beside=places["clip-beside"]["at"])],
            "base_t": B.BASE_T, "cover_t": B.COVER_T, "foot_out": B.TOE_OUT, "column": W.COLUMN, "handle_frames": B.HANDLE_FRAMES, "tie_gap": list(B.TIE_GAP),
            "tie_out": [round(tie[4] - cover[4], 1), round(max(tie[5], pin[5]) - cover[5], 1)], "handle_up": round(handle[5] - cover[5], 1),      # what they take of a shelf: behind the frame, where the wall is nearest, and over a plain cover
            "feet": {"at": [list(p) for some in rubber() for p in some], "r": RUBBER[0], "out": RUBBER[1]},
            "assumed": {"plastic": MU, "feet": list(FEET_MU)},      # frictions, for the viewer's Try it: the checks' own, and the feet's
            "tipping": tips(w), "sums": column, "buy": [{"for": id_, "n": n, "what": what, **BOUGHT_PIECES.get(id_, {})} for id_, n, what in BOUGHT],
            "note": f"One set of files for every caliber. Under each column a base, {B.BASE_T:g} mm thick, whose two feet slide {B.TOE_OUT:g} mm out in front, or in for carrying; two clips in every seam above each other and "
                    "one between neighbours, from the front; on top a cover, and at a wall the wall tie with its pin. The handle and its cover are for carrying: at most "
                    f"{B.HANDLE_FRAMES} frames. Not printed yet."}


# ---------------------------------------------------------------- the assembly's pictures
def moved(a, b, k=1):
    return [round(p + k * q, 3) + 0.0 for p, q in zip(a, b)]


def rubber():
    """The middles of a base's rubber feet, (x, y): its own four, and those under its two feet, which are out."""
    return [[(round(x, 2), round(y, 2)) for x, y in some] for some in (B.FEET, [(x, B.RUBBER_Y - B.TOE_OUT) for x in (B.X0 + B.FOOT_X, B.X1 - B.FOOT_X)])]


def in_steps(way, n=8):
    """A way, [(back, up, degrees)], in so many moves as long as each other: 5 degrees count as a millimetre."""
    way = np.array(way, float)
    along = np.r_[0, np.cumsum(np.linalg.norm(np.diff(way * (1, 1, 0.2), axis=0), axis=1))]
    return [[round(float(np.interp(at, along, way[:, k])), 2) for k in range(3)] for at in np.linspace(0, along[-1], n + 1)]


def card_moves(cal, front):
    """How a card goes into its place, by the way its check takes it out: (where it starts, the point it turns about when it is in, how far it leans at the start, the moves). It is there at once:
    half faded in, its letters would flicker."""
    if front == "knob":
        seat = F.seat(cal.bay, front)
        way, about = [(0, 0, 0)] + [(-out, up, -lean) for out, up, lean in card_way(cal.bay)], (seat.y0, seat.z1)
    else:
        way, about, _ = pull_way(cal)
        way = [(y, z, -lean) for y, z, lean in way]
    way = in_steps(way + [(way[-1][0] - 35, *way[-1][1:])])[::-1]
    return [0, *way[0][:2]], [round(M.XC, 3), *(round(v, 3) for v in about)], way[0][2], [{"card": {"move": [0, *moved(b[:2], a[:2], -1)], "tilt": b[2], "hl": 1, **({} if n else {"alpha": 1, "once": True})}} for n, (a, b) in enumerate(zip(way, way[1:]))]


def animation(cid, places, w):
    """How the viewer puts it together (viewer/anim.js): a drawer from its parts, a wall from empty frames, the drawers into it and the first one filled; then, a part of its own ("phase": "carry"), how two frames are carried. One list for both
    kinds of drawer and both fronts: an item or a step that isn't for all says for which. Every part goes the way its check moves it (goes_together, card_way, pull_way, hooks_in, divider_goes, feet, handle_goes, cover_swaps, tie_reaches; the runners'
    stop_comes_out the other way round), and "at" is where it is in the end: the drawer is put together where it will be, the wall comes later.
    The wall is two columns, for a column that is carried stands between others: two frames, whose lowest drawer is the one that is made, and one. A knob front lies over the clips at its bay, so there they come out with the drawers open, before the column
    is untied or one at a time after it (checks_joints.py, tool())."""
    cal, bay = M.caliber(cid), M.caliber(cid).bay
    small, stands, (wide, deep, high) = bay == "small", M.places(bay), M.OUT
    knob, pull, hidden, see = {"front": "knob"}, {"front": "pull"}, {"alpha": 0}, {"alpha": 1}
    first, upper, beside = (0, 0, 0), (0, 0, high), (wide, 0, 0)     # where its three frames are
    under = moved(first, upper, -1)                                  # from a seam over a frame to the one under it
    items = []

    def item(id_, name, *groups, at=(0, 0, 0), start=None, place=None, file=None, called=None, **kw):
        """A part: its name as a file, how far its place is from the lowest frame's, and how far from there it starts."""
        label, color = called or WALL.get(name) or M.by_name(PARTS, name)
        where = places[place or name]
        items.append({"id": id_, "file": file or own(cid, name), "name": label, **({"color": color} if color else {}), **where, "at": moved(where["at"], at), **({"from": moved(start, (0, 0, 0))} if start else {}),
                      **({"group": list(groups)} if groups else {}), **hidden, **kw})

    # the first drawer. Its front lies on its face, in front of the tray, until it goes on
    away, turn = -75.0, {"hinge": [round(M.XC, 3), -F.FRONT_OUT, F.AXIS[bay]], "tilt": 90}
    mine, on, off = ("drawer", "column"), (0, 0, 45), (0, away, 0)
    lies = lambda *more: moved(off, more)                            # noqa: E731
    items.append({"id": "tray", "file": own(cid, "tray"), "name": "Tray", "color": C_TRAY, "at": [0, 0, 0], "group": list(mine), "variants": ["insert"]})
    items.append({**items[0], "file": own(cid, "tray-foam"), "variants": ["foam"]})
    item("deck", "hole-deck", *mine, start=on, variants=["insert"], alpha=1)
    item("deck", "foam-pad", *mine, start=on, called=("Foam pad", FOAM.C_FOAM), variants=["foam"], alpha=1)
    patterns = [(f"front-knob-{bay}-{p}", {"variants": [v]}) for v, p in zip(("insert", "foam"), F.PATTERNS)]
    for name, only in patterns:
        item("front", name, *mine, "front", start=off, **turn, **knob, **only)
    item("front", f"front-pull-{bay}", *mine, "front", start=off, **turn, **pull)
    item("seal", f"cord-{bay}", *mine, "front", start=lies(0, 0, 45), file=view(f"cord-{bay}"), called=("Seal cord", C_SEAL), **turn, **knob)
    item("seal", f"strip-{bay}", *mine, "front", start=lies(0, 0, 45), file=view(f"strip-{bay}"), called=("Seal strip", C_SEAL), **turn, **pull)
    over, turns = 55, {"turns": {"about": [round(M.XC, 3), 0, F.AXIS[bay]], "axis": [0, -1, 0], "free": 90}}
    item("knob", f"knob-{bay}", *mine, "front", "knobs", start=lies(0, 0, over), **turn, **turns, **knob)
    item("bar", f"knob-bar-{bay}", *mine, "front", "knobs", start=lies(45, 0, over), **turn, **turns, **knob)
    item("ring", f"knob-cord-{bay}", *mine, "front", "knobs", start=lies(0, 0, over + 25), file=view(f"knob-cord-{bay}"), called=("Knob's cord", C_SEAL), **turn, **knob)
    item("roof", f"knob-roof-{bay}", *mine, "front", start=lies(0, 0, 40), **turn, **knob)
    for side, s in (("left", 1), ("right", -1)):
        item(f"bolt-{side}", f"bolt-{bay}-{side}", *mine, "front", start=lies(-60 * s, 0, 0), locks=[s * F.STROKE, 0, 0], **turn, **knob)
    item("cam", f"knob-cam-{bay}", *mine, "front", start=lies(0, 0, 40), **turn, **turns, **knob)
    cards = {}
    for front, name, only in (("knob", "card-knob", {}), ("pull", "card-pull", {"variants": ["insert"]}), ("pull", "card-pull-foam", {"variants": ["foam"]})):
        start, about, lean, cards[front] = card_moves(cal, front)
        item("card", name, *mine, start=start, hinge=about, tilt=lean, front=front, **only)
    item("cassette", f"silica-cassette-{bay}", *mine, "silica", start=(0, 0, 80))
    item("lid", f"silica-cassette-lid-{bay}", *mine, "silica", start=(0, 0, 105))
    items.append({"id": "rounds", "rounds": True, "name": "Rounds", "from": [0, 0, 90], "group": list(mine), **hidden})

    # what stands under it and round it: k is the column
    lower, foot_in, floor = 25, -60, round(places["base"]["at"][2] - RUBBER[1], 3)
    for k, at, column in ((1, first, "column"), (2, beside, "side")):
        item(f"base{k}", "base", column, at=at)
        for name, place in (("left", "foot"), ("right", "foot-right")):
            item(f"foot-{name}{k}", "foot", column, f"feet{k}", at=at, place=place, **({"start": (0, foot_in, 0)} if k == 1 else {}))
        for spots, groups in zip(rubber(), ((), (f"feet{k}",))):
            items.append({"id": "rubber", "lathe": [[0, 0], [RUBBER[0], 0], [RUBBER[0], RUBBER[1]], [0, RUBBER[1]]], "spots": [[*p, 0] for p in spots], "name": "Rubber foot", "color": C_SEAL, "at": moved(at, (0, 0, floor)),
                          **({"from": [0, foot_in if groups else 0, -lower]} if k == 1 else {}), "group": [column, *groups, f"rubber{k}"], **hidden})
    drop, out = (0, -J.HOOK_IN, 55), (0, -60, 0)                     # a frame or a cover, before it is set down, too far forward; and a clip, before it goes in
    for k, at, column in ((1, first, "column"), (2, upper, "column"), (3, beside, "side")):
        item(f"frame{k}", "frame", column, at=at, start=drop)
        item(f"clips{k}", "clip", column, at=moved(at, under), start=out, places=[[0, 0, 0], moved(places["clip-2"]["at"], places["clip"]["at"], -1)])
    item("beside", "clip-beside", start=out, file=own(cid, "clip"), called=WALL["clip"])
    if small:
        for id_, group, at in (("divider", ("column",), {}), ("dividers", ("column",), {"at": upper}), ("dividers", ("side",), {"at": beside})):
            item(id_, "divider", *group, start=(0, -220, 0), **at)
            item(id_.replace("divider", "cord-in-divider"), "divider-cords", *group, start=(0, -245 if id_ == "divider" else -220, 0), file=view("divider-cords"), called=("Divider's cords", C_SEAL), **at)
    for k, at, column in ((1, upper, "column"), (2, beside, "side")):
        item(f"cover{k}", "cover-plain", column, "covers", at=at, start=drop)
        item(f"clips-cover{k}", "clip", column, "clips-covers", at=at, start=out, places=[[0, 0, 0], moved(places["clip-2"]["at"], places["clip"]["at"], -1)])
        item(f"tie{k}", "tie", "ties", at=at, start=(0, 0, 45))
        item(f"pin{k}", "pin", "pins", at=at, start=(0, 0, 40))
    wall, (shaft, _, cone), long = deep + B.TIE_GAP[0], SCREW, 20.0
    r, face = [shaft / 2, SCREW[1] / 2], long + B.TIE_T[1]
    for k, (x, _, z) in ((1, upper), (2, beside)):
        items.append({"id": f"screws{k}", "lathe": [[0, 0], [r[0], 0], [r[0], round(face - cone, 2)], [r[1], round(face, 2)], [0, round(face, 2)]], "dir": [0, -1, 0], "name": "Screw", "color": C_BLACK, "from": [0, -45, 0], "group": ["screws"], **hidden,
                      "spots": [[round(M.XC + s * B.SCREW_AT[0] + x, 2), wall + long, round(B.Z1 + B.COVER_T + B.SCREW_AT[1] + z, 2)] for s in (-1, 1)]})
    items.append({"id": "wall", "box": [round(3 * wide, 1), 6, round(3.5 * high, 1)], "at": [round(-0.6 * wide, 1), wall, floor], "name": "The wall", "color": "#30383A", **hidden})

    # what the first drawer runs in, and copies of it all in the other bays: two open for the clips behind their fronts, of the rest only the front is ever seen
    half, top = R.JOINT, moved(upper, stands[-1])
    for side, s in (("left", 1), ("right", -1)):
        of = "" if side == "left" else "-right"
        item(f"spring-{side}", "runner-spring", "column", "springs", place="runner-spring" + of, start=(22 * s, 0, 0))
        item(f"runner-{side}", "runner", "column", "runners", place="runner" + of, start=(0, -300, 0))
        item(f"stop-{side}", "runner-stop", "column", "runners", "stops", place="runner-stop" + of, start=(16 * s, -half, 0))
    rest = {column: [p for at in frames for up in stands if (p := moved(at, up)) not in ([*first], [*beside], top)] for column, frames in (("column", (first, upper)), ("side", (beside,)))}
    for id_, column, all_, at in (("next", "side", True, [beside]), ("top", "column", True, [top]), *(("more", column, False, at) for column, at in rest.items() if at)):
        items += [{"id": id_, "like": ["drawer"] if all_ else ["front", "card"], "places": at, "group": [column, "fronts"], **hidden}, {"id": f"{id_}-runners", "like": ["runners"], "places": at, "group": [column, "runners-more"], **hidden}]
    drawn, air = 120, 110                                            # so far a column comes forward to be carried, and so high over it the handle goes into its cover
    hand = moved((0, -drawn, air), (0, 0, 0))
    item("cover-handle", "cover-handle", "carrier", at=upper, start=hand)
    item("handle", "handle", "carrier", at=upper, start=moved(hand, (0, B.HANDLE_IN, 60)))
    item("lock", "handle-lock", "carrier", at=upper, start=moved(hand, (0, 25 * B.LOCK_WAY, -25)))
    grip = [round(v, 1) for v in (R.STOP_Y[0] + GRIP / 2 - M.FIRST, GRIP / 2)]   # where a fingertip presses, with the drawer at either stop: on both sides of the front
    items += [{"id": f"press-{side}", "arrow": [s * 55, 0, 0], "at": [round(M.XC - s * (wide / 2 + 55), 1), *grip], "name": "Press"} for side, s in (("left", 1), ("right", -1))]

    def step(caption, look, *moves, each=1.2, hold=1.6, near=None, **kw):
        """short: what of the caption the card shows under the step's name, whole sentences; more: what the rest is about; warn: what it always shows with a sign, where something can fall or break. moves: one after the other;
        look: from where, round and up in radians; near: what fills the view, else all there is. A move can have either, from then on."""
        return {"caption": caption, "look": look, **({"near": near} if near else {}), "duration": each, "hold": hold, **kw, "set": moves[0] if len(moves) == 1 else list(moves)}

    def go(y=0, z=0, x=0, **kw):
        return {"move": [x, y, z], **kw}
    lit, by_hand, bare = {"hl": 1}, {"phase": "carry"}, {"tray": hidden, "deck": hidden}

    def set_down(name, clips, more={}):
        """A frame or a cover: set down too far forward, pushed back, and its two clips."""
        return [{name: see, **more}, {name: go(z=-drop[2])}, {name: go(J.HOOK_IN, **lit)}] + ([{clips: see, "look": [-1.15, 0.35], "near": [clips]}, {clips: go(60, **lit)}] if clips else [])

    def clear(alpha):
        """The first column, to look through."""
        return dict.fromkeys(("frame1", "frame2", "cover1", "clips1", "clips2", "divider", "dividers", "base1", "feet1", "rubber1"), {"alpha": alpha})
    aside, most = 60, {1: "one", 2: "two"}[B.HANDLE_FRAMES]          # it is put down so far to the left of where it was; and how many frames at most
    top_drawer = [{"top": {"free": 1}}, {"top": go(-M.FIRST), "top-runners": go(-M.FIRST / 2)}], [{"top": go(M.FIRST), "top-runners": go(M.FIRST / 2)}, {"top": {"free": 0}}]

    def tipped(deg):
        """The drawn-out column, tipped back so far on the back edge of its rubber feet."""
        return {k: {"lean": [-deg, B.FEET[0][1] + RUBBER[0] - drawn, round(GROUND, 3)]} for k in ("column", "carrier")}
    close, whole = {"look": [-1.15, 0.5], "near": ["clips-cover1"]}, {"look": [-0.85, 0.45], "near": ["column", "carrier"]}
    steps = [
        step("Press the hole deck into the tray. It rests on the posts and clicks in under four bumps.", [-1.0, 0.6], {"deck": go(z=-on[2], **lit)}, variants=["insert"], warn="Don't lean on the deck."),
        step("Lay the foam pad into the tray. It lies loose on the posts, so a worn one is soon changed.", [-1.0, 0.6], {"deck": go(z=-on[2], **lit)}, variants=["foam"]),
        step("Press the cord into the front's groove. Cut it a little short rather than stretch it, and fix it with a drop of glue if need be.", [-0.7, 0.8], {**bare, "front": see, "knobs": hidden, "roof": hidden, "bolt-left": hidden, "bolt-right": hidden, "cam": hidden},
             {"seal": go(z=-45, **lit)}, near=["front", "seal"], **knob),
        step("Stick the seal strip round the front. It lies in the channel, its two ends close together.", [-0.7, 0.8], {**bare, "front": see}, {"seal": go(z=-45, **lit)}, near=["front", "seal"], **pull),
        step("Put the bar and a ring of cord on the knob. The bar slides in from the side, and the ring goes on from behind.", [-0.7, 0.7], {"front": hidden, "seal": hidden, "knob": see, "bar": see}, {"bar": go(x=-45, **lit)}, {"ring": go(z=-25, **see, **lit)},
             near=["knobs"], **knob),
        step("Put the knob into the front. It goes in from behind, then the roof over it, the bolts from both sides, and the cam. Only the bolts keep the roof in.", [-0.7, 0.8], {"front": see, "seal": see, "roof": hidden, "bolt-left": hidden, "bolt-right": hidden, "cam": hidden}, {"knobs": go(z=-over, **lit)},
             {"roof": go(z=-40, **see, **lit)}, {"bolt-left": go(x=60, **see, **lit), "bolt-right": go(x=-60, **see, **lit)}, {"cam": go(z=-40, **see, **lit)}, near=["front"], short="It goes in from behind, then roof, bolts and cam.", more="which way", warn="Keep the front on its face until the bolts are in.", **knob),
        step("Press the front onto the tray for good. Its four hooks click in.", [-1.0, 0.4], {"front": {"tilt": 0}, "tray": see, "deck": see}, {"front": go(-away, **lit)}),
        *(step(says, [-0.8, 0.2], *cards[front], each=0.45, near=["card", "front"], glide=True, front=front) for front, says in (
            ("knob", "Set the card into the front. Its upper edge goes up behind the face, then the card drops into its place."), ("pull", "Set the card into the front. Its upper edge goes up under the hood, then its lower edge in over two bumps."))),
        step(f"Fill the cassette with silica. About {D.silica_g(bay):g} g go in; press the lid on, and set it in right behind the front, its slots toward the rounds.", [-0.8, 0.6], {"silica": see}, {"lid": go(z=-25, **lit)}, {"silica": go(z=-80, **lit)}, near=["tray", "front", "silica"]),
        step("Put the base on its feet. Stick four rubber feet under the base and one under each foot, and slide the feet in from the front until they click.", [-0.9, -0.5], {"drawer": hidden, "base1": see, "feet1": see, "rubber1": see}, {"rubber1": go(z=lower, **lit)}, {"feet1": go(-foot_in, **lit)}),
        step("Set an empty frame on the base. Put it down a little too far forward, then push it back until it stops.", [-1.0, 0.5], *set_down("frame1", None, {"drawer": go(-300)})),
        step("Push two clips into the seam. They go in from the front and keep the frame from sliding forward again.", [-1.15, 0.35], {"clips1": see}, {"clips1": go(60, **lit)}, near=["clips1"]),
        step("Set the next frame on top. It goes on the same way, with two clips.", [-1.0, 0.45], *set_down("frame2", "clips2"), {"look": [-1.0, 0.45], "near": ["column"]}),
        step("Set a frame beside it on a base of its own. One more clip from the front holds the two neighbours together.", [-0.6, 0.45], {"base2": see, "feet2": see, "rubber2": see}, *set_down("frame3", None), {"clips3": see, "beside": see, "look": [-1.2, 0.35], "near": ["clips3", "beside"]}, {"clips3": go(60, **lit)}, {"beside": go(60, **lit)}, {"look": [-0.8, 0.45], "near": ["column", "side"]})]
    if small:
        steps.append(step("Push a divider into each frame. A piece of cord goes into both its ends, then it slides in until it clicks.", [-0.6, 0.35], {"divider": see, "cord-in-divider": see}, {"cord-in-divider": go(25, **lit)}, {"divider": go(220, **lit), "cord-in-divider": go(220), "look": [-0.75, 0.5], "near": ["divider", "frame1"]},
                          {"dividers": go(220, **see), "cord-in-dividers": go(220, **see), "look": [-1.0, 0.4], "near": ["column", "side"]}, near=["cord-in-divider"]))
    steps += [
        step("Put a cover on each column. It goes on as a frame does, with two clips.", [-0.85, 0.6], *set_down("covers", "clips-covers"), {"look": [-0.85, 0.5], "near": ["column", "side"]}),
        step(f"Tie each column to the wall. Which screw and plug depends on your wall. Measure the gap behind the frame, {B.TIE_GAP[0]:g} to {B.TIE_GAP[1]:g} mm: the pin goes through the holes in the tie that fit it; "
             "leave about 1.5 mm, two bank cards, between the cover and the tie's tongue, and tighten the screws while the plain cover is on, for the handle's is in their way. "
             f"Nothing hangs on the tie: the floor or a board bears it all, up to {W.heaviest(w, W.COLUMN, 'cover-plain') / 1000:.1f} kg for {W.COLUMN} frames. A board has to be at least {M.OUT[1] + B.TOE_OUT:g} mm deep plus the gap, and fixed for that load.",
             [-0.6, 0.55], {"wall": see, "ties": see}, {"ties": go(z=-45, **lit)}, {"screws": see}, {"screws": go(45, **lit)}, {"pins": see}, {"pins": go(z=-40, **lit)}, {"look": [-0.8, 0.45]}, near=["tie1", "screws1", "pin1"], short="Which screw and plug depends on your wall.", more="gap and board", warn="It carries no weight; pull at the column before you fill it."),
        step("Put in two runners for each drawer. On each side the spring goes in, then the runner, then its stop. The stop clicks in through the runner from the inside, with the runner about half out; its last push takes something thin, a screwdriver's end. "
             "Then push the runner home.", [-2.1, 0.5], {"springs": see, **clear(0.12), "cord-in-divider": hidden, "cord-in-dividers": hidden}, {"springs": lit, "spring-left": go(x=-22, **lit), "spring-right": go(x=22, **lit)}, {"runner-left": see, "runner-right": see, "near": ["springs", "runners"]},
             {"runner-left": go(300 - half, **lit), "runner-right": go(300 - half, **lit)}, {"stops": see, "near": ["stops"]}, {"stop-left": go(x=-16, **lit), "stop-right": go(x=16, **lit)}, {"runners": go(half), "near": ["springs", "runners"]},
             {**clear(1), "cord-in-divider": see, "cord-in-dividers": see, "runners-more": see, "look": [-0.7, 0.45]}, near=["springs"], short="On each side the spring goes in, then the runner, then its stop.", more="the stop"),
        *(step(f"{title}. A press on both sides lets it past its first stop. That one is {M.FIRST:g} mm out; at {M.FULL:g} mm even its last row is free, and there it stops again. To take it out, press a second time.", [-0.8, 0.45], {"drawer": {**see, **turned}, "rounds": hidden},
               {"drawer": go(300)}, {"drawer": go(-M.FIRST), "runners": go(-M.FIRST / 2)}, {"press-left": {}, "press-right": {}, "near": ["drawer", "runners"]}, {"drawer": go(M.FIRST - M.FULL), "runners": go((M.FIRST - M.FULL) / 2), "press-left": {}, "press-right": {}},
               {"drawer": go(M.FULL), "runners": go(M.FULL / 2), "near": ["drawer", "frame1"]}, near=["drawer", "frame1"], short="A press on both sides lets it past its first stop.", warn=f"Untied, {why}hold the frame, one drawer, to its first stop.", front=front)
          for front, title, turned, why in (("knob", "Slide the drawer in with its knob upright", {"free": 1}, ""), ("pull", "Slide the drawer in", {}, "opening can tip it: "))),
        *(step(f"{title}. {says} The rounds go in bullets down, each with its nose in a seat.", [-0.8, 0.45], {"drawer": go(-M.FULL), "runners": go(-M.FULL / 2)}, {"rounds": go(z=-90, **see)}, {"drawer": go(M.FULL), "runners": go(M.FULL / 2)}, *shut, {"fronts": see, "near": ["column", "side"], "look": [-1.05, 0.28]},
               near=["drawer", "frame1"], short=says, more="which way up", front=front)
          for front, title, says, shut in (("knob", "Fill the drawer and lock it", "Press the front in lightly as the knob starts to turn; with the others filled too, the wall is done.", [{"drawer": {"free": 0}, "knobs": lit, "near": ["front"]}]),
                                           ("pull", "Fill the drawer and shut it", "Push it until it clicks; with the others filled too, the wall is done.", []))),
        *(step(f"To carry a column: take out the clips at its side while it is still tied. {how} This is only for moving the wall. A higher column stays tied, or comes down in pieces: still tied, take its drawers out, then its side clips and the pin, then its cover and its frames from the top.", view, *before, {"beside": go(-60, **lit)}, {"beside": hidden, **{k: v for m in after[:1] for k, v in m.items()}, "look": [-0.95, 0.3], "near": ["column", "side"]},
               *after[1:], near=["beside"], short=short, warn=f"Only for a column of {'one or ' * (B.HANDLE_FRAMES > 1)}{most} frames.", front=front, **by_hand)
          for front, view, how, short, before, after in (
              ("knob", [-1.35, 0.85], "A knob front covers them, so open the two drawers at each clip to their first stop, pry it out with a small screwdriver, and shut and lock the drawers again.", "Take out its side clips while it is still tied, with the two drawers there open.",
               [{"drawer": {"free": 1}, "next": {"free": 1}, "look": [-1.2, 0.3], "near": ["drawer", "next"]}, {"drawer": go(-M.FIRST), "next": go(-M.FIRST), "runners": go(-M.FIRST / 2), "next-runners": go(-M.FIRST / 2)}, {"look": [-1.35, 0.85], "near": ["beside"]}],
               [{"drawer": go(M.FIRST), "next": go(M.FIRST), "runners": go(M.FIRST / 2), "next-runners": go(M.FIRST / 2)}, {"drawer": {"free": 0}, "next": {"free": 0}}]),
              ("pull", [-1.2, 0.3], "There is one in each seam between two frames side by side; a small screwdriver pries it out.", "Take out the clips at its side while it is still tied.", [], []))),
        *(step("Pull its pin. Lift it by its ring.", [-0.7, 0.5], {"pin1": go(z=45, **lit)}, {"pin1": hidden}, near=["pin1", "tie1"], warn=f"Before that: every side clip out, every drawer shut{locked}.", front=front, **by_hand)
          for front, locked in (("knob", ", every knob locked"), ("pull", ""))),
        *(step(f"Draw it forward. {how}, a hand on top: higher it can tip. {why}A heavy pair drags on its rubber feet.", [-0.85, 0.35], {"column": go(-drawn, **lit)}, near=["column", "side"], short=f"{how}, a hand on top: higher it can tip.",
               warn="If it sticks, put the pin back before a drawer opens.", front=front, **by_hand)
          for front, how, why in (("knob", "Pull the lowest knob", ""), ("pull", "Pull its feet", "Take one and then the other; a hood would open its drawer. "))),
        step("Put the handle into its cover. Do it in your hand: set the handle in, push it forward, and press the lock in from below.", [-0.8, 0.5], {"carrier": see, "lock": hidden}, {"handle": go(z=-60)}, {"handle": go(-B.HANDLE_IN, **lit)}, {"lock": see, "look": [-0.8, -0.5], "near": ["carrier"]},
             {"lock": go(-25 * B.LOCK_WAY, 25, **lit)}, near=["carrier"], **by_hand),
        *(step(f"Change the covers. {says}", [-0.85, 0.45], *before, {"clips-cover1": go(-60, **lit), **close}, {"clips-cover1": hidden, "cover1": go(-J.HOOK_IN), **whole}, {"cover1": go(z=60, **hidden), "carrier": go(-J.HOOK_IN)}, {"carrier": go(z=-air)}, {"carrier": go(J.HOOK_IN, **lit)},
               {"clips-cover1": see, **close}, {"clips-cover1": go(60, **lit)}, {**whole, **{k: v for m in after[:1] for k, v in m.items()}}, *after[1:], each=1.0, near=["column", "carrier"], front=front, **more, **by_hand)
          for front, says, before, after, more in (
              ("knob", "The same two clips hold the handle's, with only the top drawer open.", *top_drawer,
               {"warn": "Untied, open one drawer, to its first stop; hold the frame."}),
              ("pull", "The handle's cover goes on as the plain one did, with the same two clips.", [], [], {}))),
        step("Slide its feet in and lift. Hold the lowest frame from behind as you push each foot until it clicks. With its drawers shut the column stands on the base's own rubber feet meanwhile. Then lift straight up by the handle's middle, with your whole hand.",
             [-0.85, 0.35], {"feet1": go(B.TOE_OUT, **lit)}, {"column": go(z=70), "carrier": go(z=70)}, near=["column", "carrier"], short="Hold the lowest frame from behind; push each foot until it clicks; lift mid-handle.",
             warn=f"Carry {most} frames at most, and don't swing them.", **by_hand),
        step("Put it down and slide its feet out. Set it a hand's breadth off the wall, so that its top has room; on a table all six rubber feet have to stand on it, well clear of its edge. Tip it back and pull, thumb against the base. A finger goes into the hollow under the foot's front end, behind its rubber. "
             "Pull until it clicks: the thumb keeps the column where it is.", [-0.85, 0.4], {"column": go(z=-70, x=-aside), "carrier": go(z=-70, x=-aside)}, {**tipped(tilt_for_a_finger()), "look": [-1.3, -0.12], "near": ["feet1"]}, {"feet1": go(-B.TOE_OUT, **lit)},
             {**tipped(0), "look": [-0.85, 0.4], "near": ["column", "carrier"]}, near=["column", "carrier"], short="Tip it back and pull, thumb against the base.", warn="Hold the handle; clear of edges, feet out before drawers open.", **by_hand),
        *(step(f"Tie it again. Change the covers back, push it to the wall and tie it. {says}The handle's cover is in the way of the tie's screws, and at a new place the tie comes along. The clips at its side go in last, as they came out.", [-0.85, 0.45],
               {"tie1": go(z=45, x=-aside, **hidden), "screws1": go(-45, x=-aside, **hidden), **{k: v for m in before[:1] for k, v in m.items()}}, *before[1:], {"clips-cover1": go(-60, **lit), **close}, {"clips-cover1": hidden, "carrier": go(-J.HOOK_IN), **whole}, {"carrier": go(z=air, **hidden), "cover1": see},
               {"cover1": go(z=-60)}, {"cover1": go(J.HOOK_IN, **lit)}, {"clips-cover1": see, **close}, {"clips-cover1": go(60, **lit)}, {**whole, **{k: v for m in after[:1] for k, v in m.items()}}, *after[1:], {"column": go(drawn, **lit), "near": ["column", "tie1"]},
               {"tie1": see, "look": [-0.6, 0.55], "near": ["tie1", "screws1", "pin1"]}, {"tie1": go(z=-45, **lit)}, {"screws1": see}, {"screws1": go(45, **lit)}, {"pin1": {"move": [-aside, 0, 0], **see}}, {"pin1": go(z=-45, **lit)}, {"look": [-0.8, 0.45], "near": ["column", "side"]},
               each=1.0, near=["column", "carrier"], short="Change the covers back, push it to the wall and tie it.", warn=warn, front=front, **by_hand)
          for front, says, warn, (before, after) in (("knob", "For its clips open only the top drawer. ", "Untied, open only the top drawer, to its first stop; hold the frame.", top_drawer),
                                                     ("pull", "", "Untied, keep drawers shut, or hold the frame: a pull can tip it.", ([], []))))]
    return {"name": "A drawer, a wall, and how to carry it", "items": items, "steps": steps}


# ---------------------------------------------------------------- the print files
EXTRA = "It is only for carrying, so it isn't in the sums."
NO_SETTING = "no slicer setting keeps it out of there"
CUT_TRAY = "Trim the brim off, also out of the rooms behind the three fingers on each side, or they can't move."


def seal(bay, front):
    """mm: how long the seal round a front is, its cord or its strip."""
    return round(F.cord(bay, False).volume() / (math.pi * F.CORD ** 2 / 4) if front == "knob" else F.strip(bay, False).volume() / (F.STRIP[0] * F.STRIP[1]))


def knob_seal(bay):
    """mm: the ring of cord round a knob."""
    return round(F.knob_ring(bay, False).volume() / (math.pi * F.CORD ** 2 / 4))


def brim(name):
    """A part's brim, for a note: "5 mm"."""
    return f"{prints_as(name).brim:g} mm"


def print_files(cid, foam):
    """What to print, in order. "front": with that front only. "per": "drawer": so many for each drawer; "once": a test; "clips": how many are on it;
    "say": what the printing guide says of it, in a sentence (a test's: what to do with it), in place of the note; "short": what a plate and a piece say of that there, whole sentences."""
    kind, bay = "-foam" if foam else "", M.caliber(cid).bay

    def plate(name, material, parts, note, file=None, **kw):
        """parts: names of files, with how many of each."""
        parts = {p: 1 for p in parts} if not isinstance(parts, dict) else parts
        first = next(iter(parts))
        folder, stem = own(cid, first).rsplit("/", 1)
        lead = f"{cid}_" if stem.startswith(cid) else ""
        assert {prints_as(p).material for p in parts} == {material}, (name, "one plate, one material")
        return {"name": name, "file": f"{folder}/{lead}print-{file or first}.3mf", "material": material, "parts": [own(cid, p) for p, n in parts.items() for _ in range(n)], "note": note, **kw}
    once, drawer_ = {"once": True}, {"per": "drawer"}
    files = [plate("Mouth test, the front of a bay", "PETG", ["test-mouth"], f"a small bay's, standing, with a {brim('test-mouth')} brim: trim it off. Print it once: either front is tried in it", **once,
                   say="Trim the brim off. Print it once: either front is tried in it.")]
    for front, order, does in (
            ("knob", f"on its face, and with it its knob, bar, roof, cam and bolts, the bar and the bolts with a {brim('bolt')} brim: trim it off clean, also beside the bolts' tips. Together, in this order: the bar into the knob; {knob_seal('small')} mm of cord round the knob; both into the "
             f"front from behind; the roof after them; the bolts from the sides, under it; the cam from behind; {seal('small', 'knob')} mm of cord into the front's groove; then all of it onto the test's piece of a tray, for good. "
             "In the bay, a quarter turn of the knob should draw it in all round",
             "Trim the brims off, also beside the bolts' tips. Bar into the knob, cord round it, both in from behind; then roof, bolts, cam, and cord into the groove. Press it onto the tray's end, for good. A quarter turn should draw it in."),
            ("pull", f"on its back, no brim. {seal('small', 'pull')} mm of the strip into the channel round it; then press it onto the test's piece of a tray, for good. In the bay it should squeeze the strip all round, and click",
             "Stick the strip into the channel round it and press it onto the tray's end, for good. In the bay it should squeeze the strip all round, and click.")):
        files += [
            plate(f"Mouth test, the front of a tray and a {front} front's card", "PLA", ["test-tray", f"test-card-{front}"],
                  f"the tray's front end, with a {brim('test-tray')} brim, and a card without its letters, on its back. Trim the brim off, or the front doesn't go on, also out of the room behind the finger on each side, or it can't move: {NO_SETTING}. The {front} front goes onto that "
                  "end for good: to try the other front too, print that one's two plates as well. The card goes into the front last: it should stay, and lift out again", file=f"test-tray-{front}", front=front, **once,
                  say="Trim the brim off, also out of the room behind the finger on each side, or it can't move. The card goes into the front last: it should stay, and lift out. To try both fronts, print the other's two plates too."),
            plate(f"Mouth test, a {front} front", "PETG", small_front(front), f"a small one, in any colour, {order}", file=f"test-front-{front}", front=front, **once, say=does)]
    files += [
        plate("Runner test, a piece of a tray's side", "PLA", ["test-rail"], f"standing as a tray does, with a {brim('test-rail')} brim. Trim it off, also out of the rooms behind the two fingers, or they can't move: {NO_SETTING}", **once,
              say="Trim the brim off, also out of the rooms behind the two fingers, or they can't move."),
        plate("Runner test, pieces of a frame and a runner", "PETG", RUNNER_TEST,
              f"a piece of a frame's side, standing, with a {brim('test-channel')} brim: cut it out of the channel too. And a piece of a runner, lying, with its stop, both with a {brim('test-runner')} brim: trim it off clean, for they slide, also out of the runner's long groove, where the tray's side runs, and out of the stop's split, or it can't click in. And a spring. "
              "The spring goes into its pocket, the runner into the channel over it, the stop through the runner until it clicks, then the tray's side into the runner. It does all that a drawer does: it runs, stops, goes on when the first finger is pressed, "
              "stops again, and comes out when the second is", file="test-runner", **once,
              say="Trim the brims off, also out of the channel, the runner's long groove, and the stop's split, or it can't click in. Spring into its pocket, runner over it, stop through the runner, then the tray's side. It should run, and stop twice: press a finger to go on."),
        plate("Clip test, the corners of three frames", "PETG", CLIP_TEST,
              f"standing, with a {brim('test-corner-low')} brim: trim it off clean, or they don't meet. Set a high corner on the low one, too far forward, and push it back until it hooks in; the clip goes into the seam from the front. "
              "The other high one, turned over, stands beside the first, with the clip between them", file="test-clip", **once,
              say="Trim the brims off clean, or they don't meet. Set a high corner on the low one, too far forward, and push it back: it should hook in, and the clip click into the seam from the front.")]
    if not foam:
        files.append(plate("Deck-click test", "PLA", DECK_CLICK,
                           "flat. A strip of the tray and one of its hole deck: the deck's strip should click in under the two bumps and stay. Your own rounds should stand in its holes nearly upright, bullets down, and lift out straight", file="deck-click", **once,
                           say="The deck's strip should click in under the two bumps and stay. Your own rounds should stand in its holes nearly upright, bullets down, and lift out straight."))
    files.append(plate("Frame", "PETG", ["frame"], f"the same for every caliber; standing on its closed back, with a {brim('frame')} brim: trim it off",
                       say="It stands on its closed back. Trim the brim off."))
    if bay == "small":
        files.append(plate("Divider", "PETG", ["divider"], f"one for each frame with small drawers; flat, with a {brim('divider')} brim: trim it off, also beside the two catches, or they can't bend, and out of the groove in each end of its front bar, for the cord",
                           say="Trim the brim off, also beside the two catches, or they can't bend, and out of the cord's groove at each end.", short="Trim the brim off, also beside the two catches and in the groove at each end."))
    files += [
        plate("Runners, two, with their stops and springs", "PETG", RUNS,
              f"solid, {SOLID.infill} % infill: the file sets it. Lying on their sides, the runners and stops with a {brim('runner')} brim: trim it off clean, for it lies where they slide, also out of the runners' long groove, or the tray can't go in, and out of the stops' split, or they can't click in", file="runners", **drawer_,
              say="They print solid. Trim the brims off clean, also out of the runners' long groove, where the tray slides, and out of the stops' split, or they can't click in.", short="Trim the brims off clean, also in the runners' groove and the stops' split."),
        plate("Tray", "PLA", ["tray" + kind], f"flat, with a {brim('tray')} brim: it holds the ends of the fingers down as they print. Trim it off, or the front doesn't go on, also out of the rooms behind the three fingers on each side, two for the stops and one, at the front, for the click, or they can't move: {NO_SETTING}", **drawer_,
              say=CUT_TRAY, short="Trim the brim off, also behind the three fingers on each side, or they can't move.")]
    if not foam:
        files.append(plate("Hole deck", "PLA", ["hole-deck"], "flat, no brim; it clicks into the tray", **drawer_, say="It lies flat and needs no brim.", short="It lies flat and needs no brim."))
    pattern = F.PATTERNS[foam]
    white = f"filament change to white at Z {CARD_CHANGE:g} mm: the letters are all that is higher (one colour: skip the change)"
    files += [
        plate(f"Knob front, with {pattern}", "PETG", [f"front-knob-{bay}-{pattern}"], f"in the caliber's colour, on its face, no brim: a smooth bed makes it smooth. The {pattern} say "
              f"{'foam' if foam else 'hole deck'}", front="knob", **drawer_, say="It lies on its face, in the caliber's colour, and needs no brim.", short="It lies on its face, in the caliber's colour, and needs no brim."),
        plate("Knob, with its roof, cam and bolts", "PETG", [f"knob-{bay}", f"knob-roof-{bay}", f"knob-cam-{bay}", f"bolt-{bay}-left", f"bolt-{bay}-right"],
              f"in the frame's black. On their backs, the bolts lying, with a {brim('bolt')} brim: trim it off clean, for they slide, also beside their tips, which hold on to the frame there", front="knob", **drawer_,
              say="Print them in black. Trim the bolts' brims off clean, also beside their tips: they slide.", short="Print them in black. Trim the bolts' brims off clean, their tips' too."),
        plate("Knob's bar", "PETG", [f"knob-bar-{bay}"], f"in the runners' light colour, on its face, with a {brim('knob-bar')} brim: trim it off", front="knob", **drawer_,
              say="It is light, as the runners are. Trim the brim off.", short="It is light, as the runners are. Trim the brim off."),
        plate("Pull front", "PETG", [f"front-pull-{bay}"], "in the caliber's colour, on its back, the hood up, no brim", front="pull", **drawer_,
              say="It lies on its back, in the caliber's colour, and needs no brim.", short="It lies on its back, in the caliber's colour, and needs no brim."),
        *(plate("Card, two colours", "PLA", [card], f"in black, on its back, no brim; {white}", front=front, change=CARD_CHANGE, **drawer_, say=f"At {CARD_CHANGE:g} mm the printer stops for white filament: only the letters are higher.")
          for front, card in (("knob", "card-knob"), ("pull", f"card-pull{kind}"))),
        plate("Silica cassette and lid", "PETG", [f"silica-cassette-{bay}", f"silica-cassette-lid-{bay}"],
              f"the cassette standing, with a {brim('silica-cassette')} brim, and its lid on its top with a {brim('silica-cassette-lid')} one: trim them off", file=f"silica-cassette-{bay}", **drawer_,
              say="Trim the brims off both.", short="Trim the brims off both."),
        plate(f"Clips, {CLIPS}", "PETG", {"clip": CLIPS}, "flat, no brim. Two in every seam above each other, a frame's or a base's or a cover's, and one between two neighbours", file="clips", clips=CLIPS,
              say="Two go into each seam above each other, and one between two neighbours.", short="Two go into each seam above each other, and one between two neighbours."),
        plate("Base", "PLA", ["base"], f"one for each column; flat, with a {brim('base')} brim, all that a 180 mm bed has room for: trim it off, also out of the channels under it, or the feet won't go in",
              say="One for each column. Trim the brim off, also out of the channels under it, or the feet won't go in.", short="Trim the brim off, the channels' too, or no foot fits."),
        plate("Feet, two", "PLA", {"foot": 2}, f"one plate for each base. They print solid, {SOLID.infill} % infill, for a column stands on them as it is pulled: the file sets it. Flat, with a {brim('foot')} brim: trim it off clean, for they slide, also from between the two arms, or they can't be pressed in", file="feet",
              say="One plate for each base. They print solid. Trim the brims off clean, also from between the two arms, or they can't be pressed in.", short="Trim the brims off, also from between the two arms, or they can't be pressed in."),
        plate("Cover", "PLA", ["cover-plain"], f"one for each column; flat, its face up, with a {brim('cover-plain')} brim: trim it off, also out of the slots for the tabs and the clips",
              say="One for each column. Trim the brim off, also out of the slots for the tabs and the clips.", short="Trim the brim off, also out of the slots for the tabs and the clips."),
        plate("Handle's cover", "PETG", ["cover-handle"], f"only for a stack that is carried, in place of its other cover; flat, its face up, with a {brim('cover-handle')} brim: trim it off, also out of the slots for the tabs and the clips",
              say=f"{EXTRA} Trim the brim off, also out of the slots for the tabs and the clips.", short="It is only for carrying. Trim the brim off, its slots' too."),
        plate("Handle with its lock", "PETG", ["handle", "handle-lock"], f"goes with the handle's cover, for at most {B.HANDLE_FRAMES} frames; on its side, no brim, {prints_as('handle').profile.infill} % infill: the file sets it",
              say=f"{EXTRA} It lies on its side and needs no brim.", short=EXTRA),
        plate("Wall tie and pin", "PETG", ["tie", "pin"], f"one for each column at a wall; the tie on its back, with a {brim('tie')} brim, and the pin on its own: trim the brim off", say="One for each column. Trim the brim off the tie.", short="Trim the brim off the tie.")]
    return files


def on_plates(files, rows, items):
    """Stops the build unless the print files print what is asked for, no more and no fewer: with each front, for a frame, for a drawer ("per") and as a test ("once") every file as often as the "qty" of the rows (of "print_parts") says;
    of the accessories (items) each plate one set, of clips "clips". And only a card's plate, and every one, has a change of colour; the tests' cards have no letters."""
    extras = Counter(i["file"] for i in items)

    def goes_for(x, file):
        return "a test" if x.get("once") else f"a {x['per']}" if "per" in x else "a wall" if file in extras else "a frame"
    for f in files:
        letters = any(re.match(r"[\w-]+_card-", Path(p).name) for p in f["parts"])
        assert f.get("change") == (CARD_CHANGE if letters else None), f"{f['file']}: its colour changes at {f.get('change')}, but it has {'a' if letters else 'no'} card with letters"
        assert "clips" not in f or f["parts"] == [f"{SHARED}clip.stl"] * f["clips"], f"{f['file']}: it says {f['clips']} clips and has {len(f['parts'])} parts"
    for front in FRONTS:
        on, asked = Counter(), Counter({(file, "a wall"): n for file, n in extras.items()})
        for f in (f for f in files if f.get("front", front) == front):
            on.update((p, goes_for(f, p)) for p in (f["parts"][:1] if "clips" in f else f["parts"]))
        for r in (r for r in rows if "file" in r and r.get("front", front) == front):
            asked[r["file"], goes_for(r, r["file"])] += r.get("qty", 1)
        wrong = [f"{Path(file).name} for {what}: {on[file, what]} printed, {asked[file, what]} asked for" for file, what in sorted(on.keys() | asked.keys()) if on[file, what] != asked[file, what]]
        assert not wrong, f"the {front} front's print files: {'; '.join(wrong)}"


# ---------------------------------------------------------------- a caliber's entry
def turns_so(cal, foam, parts):
    """Stops the build when "turns" and "locks" of a knob front's parts, or neither, don't free them as front.py does."""
    solids, free = D.parts(cal, "knob", foam), F.on_tray(cal.bay, "knob", F.PATTERNS[foam], 90)
    for p in (p for p in parts if Path(p["file"]).stem in free):
        name = Path(p["file"]).stem
        now = solids[name].translate(p.get("locks", (0, 0, 0)))
        if "turns" in p:
            (x, y, z), way = p["turns"]["about"], p["turns"]["axis"][1] * p["turns"]["free"]
            now = now.translate((-x, -y, -z)).rotate((0, way, 0)).translate((x, y, z))
        off = (now - free[name]).volume() + (free[name] - now).volume()
        assert off < 0.5, f"{name}: moved as the config says, it is {off:.1f} mm3 off where it is free"


def entry(cid, foam, places, dias, w):
    """The caliber's config.json entry with the standard drawer, or the foam drawer (foam). places: of all parts, by their files' names."""
    cal, bay = M.caliber(cid), M.caliber(cid).bay
    kind, drawers, n, known = "-foam" if foam else "", M.places(bay), len(cal.holes), M.entry_of(cal)
    tray, pad, many, sheet, pattern = "tray" + kind, D.pad(cal), len(drawers), f"models/{VERSION}/{cid}/{cid}_foam-pad_6.35mm.svg", F.PATTERNS[foam]
    small, cards = bay == "small", {"knob": "card-knob", "pull": f"card-pull{kind}"}
    drawer = by_front({front: in_a_drawer(cal, front, foam) for front in FRONTS})
    files = {"insert": own(cid, tray), "frame": own(cid, "frame"), **({"divider": own(cid, "divider")} if small else {}), "runner": own(cid, "runner"), "front_knob": own(cid, f"front-knob-{bay}-{pattern}"),
             "front_pull": own(cid, f"front-pull-{bay}"), "card_knob": own(cid, cards["knob"]), "card_pull": own(cid, cards["pull"]), "silica_cassette": own(cid, f"silica-cassette-{bay}"),
             "silica_cassette_lid": own(cid, f"silica-cassette-lid-{bay}")}
    files |= {"foam_pad": own(cid, "foam-pad"), "cut_sheet": sheet} if foam else {
        "hole_deck": own(cid, "hole-deck"), "deck_click_tray": own(cid, "deck-click-tray"), "deck_click_deck": own(cid, "deck-click-deck")}

    # as assembled, in the lowest drawer
    def says(name):
        """What a part is called, and its colour."""
        label, color = M.by_name(PARTS, name)
        return label, color or cal.color
    turns = {"turns": {"about": [round(M.XC, 3), 0, F.AXIS[bay]], "axis": [0, -1, 0], "free": 90}}
    moves = {f"knob-{bay}": turns, f"knob-bar-{bay}": turns, f"knob-cam-{bay}": turns, f"bolt-{bay}-left": {"locks": [F.STROKE, 0, 0]}, f"bolt-{bay}-right": {"locks": [-F.STROKE, 0, 0]}}
    apart = {f"front-knob-{bay}-{pattern}": 1, f"front-pull-{bay}": 1, f"knob-{bay}": 1.5, f"knob-bar-{bay}": 2.5, f"knob-roof-{bay}": 0.6, f"knob-cam-{bay}": 0.4, f"bolt-{bay}-left": 0.7, f"bolt-{bay}-right": 0.7,
             **dict.fromkeys(cards.values(), 2)}                    # exploded: so many times EXPLODE to the front

    def part(name, file=None, place=None, called=None, **kw):
        label, color = called or says(name)
        i = ident(name)
        return {"id": i, "groups": groups_of(i), "file": file or own(cid, name), "name": label, "color": color, **places[place or name], **kw}

    def rides(name, explode, **kw):
        return part(name, with_drawer=True, explode=explode, **kw)
    ahead, up = (lambda k: [0, round(-k * EXPLODE, 1), 0]), [0, 0, EXPLODE]
    parts = [part("frame")]
    if small:
        parts += [part("divider"), part("divider-cords", view("divider-cords"), called=("Divider's cords", C_SEAL))]
    for level in range(many):                                        # they stay in the frame, by every drawer
        for side in ("", "-right"):
            spring = part("runner-spring", place="runner-spring" + side)
            parts.append({**spring, "at": [*spring["at"][:2], round(spring["at"][2] + level * M.DRAWER_STEP, 3)]})
    parts += [part(name, place=name + side, with_drawer=True, slides=0.5) for side in ("", "-right") for name in ("runner", "runner-stop")]
    parts += [rides("foam-pad", up, called=("Foam pad", FOAM.C_FOAM)) if foam else rides("hole-deck", up), rides(f"silica-cassette-{bay}", up), rides(f"silica-cassette-lid-{bay}", [0, 0, 2 * EXPLODE])]
    parts += [rides(name, ahead(apart[name]), **moves.get(name, {}), **front) for name, _, front in drawer if front]
    parts += [rides(name, ahead(k), file=view(name), called=(label, C_SEAL), front=front) for name, k, label, front in (
        (f"cord-{bay}", 0.5, "Seal cord", "knob"), (f"knob-cord-{bay}", 1.25, "Knob's cord", "knob"), (f"strip-{bay}", 0.5, "Seal strip", "pull"))]
    turns_so(cal, foam, parts)

    per = {"per": "drawer"}

    def asked(what, called=says, **kw):
        """A row for every part that is printed, of by_front()."""
        return [row(cid, name, *called(name), **({"qty": n} if n > 1 else {}), **kw, **front) for name, n, front in what]
    rows = asked([(name, n, {}) for name, n in in_a_frame(cal).items()]) + asked(drawer, **per)
    if foam:
        rows.append({"id": "foam-pad", "groups": groups_of("foam-pad"), "name": f"Foam pad (cut, {FOAM.SHEET_PAD} mm sheet)", "mat": "foam", "color": FOAM.C_FOAM, "qty": 1, "area_cm2": round(pad["cs"].area() / 100, 1),
                     "thickness": FOAM.SHEET_PAD, **per})

    def cord(what, name, long, **kw):
        i = ident(what, kw.get("once"))
        return {"id": i, "groups": groups_of(i), "name": name, "mat": "foam", "color": C_SEAL, "qty": 1, "bought": True, "length_mm": long, **kw}
    knob, pull = {"front": "knob"}, {"front": "pull"}
    rows += [cord("cord", f"Seal cord ({CORD})", seal(bay, "knob"), **per, **knob), cord("knob-cord", "Cord round the knob", knob_seal(bay), **per, **knob),
             cord("strip", f"Seal strip ({STRIP}, self-adhesive)", seal(bay, "pull"), **per, **pull)]
    rows += [cord("divider-cords", "Cord in the divider's ends", round(2 * M.BAR, 1))] if small else []
    rows += [cord("cord", "Cord for the mouth test", seal("small", "knob") + knob_seal("small"), once=True, **knob), cord("strip", "Seal strip for the mouth test", seal("small", "pull"), once=True, **pull)]

    def test_says(name):
        return M.by_name(TESTS, name) or f"Mouth test, {says(name)[0].lower()}", C_TRAY if prints_as(name).material == "PLA" else C_LIGHT
    rows += asked(by_front({front: tests(front) | ({} if foam else DECK_CLICK) for front in FRONTS}), test_says, once=True)

    whole = {front: [(k, figures(name, cid)) for k, name in full_frame(cid, front, foam)] for front in FRONTS}
    (t, g), (t6, g6), (tp, gp) = sum_of(whole["knob"]), sum_of(whole["knob"], 1), sum_of(whole["pull"])
    tt, tg = sum_of([(k, figures(name)) for name, k in tests("knob").items()])
    room = M.BAYS[bay].h - M.GAP - cal.stands - cal.oal
    blunt = room - N.rise(known, "blunt", cal.beside) if "blunt" in N.noses(known) else room      # under a round nose as blunt as half a ball
    click, (soft, firm) = light_click(bay)["+0.0"]["pull_n"], (strip_drag(bay, mpa) for mpa in SPONGE_MPA)
    tipping = W.tipping(w, 1, "one-full", False)
    shut = [math.floor(W.tips_shut(w, n, "pull")[0] + .5) for n in (W.COLUMN, 1)]      # N, a half rounded up, as the viewer rounds the figure that the config holds
    layout = f"{cal.rows} rows of {cal.cols}" + (f" and {cal.cols - 1} in turn" if cal.alt else "") + ", staggered"
    specs = {
        "Holds": f"{many * n} rounds of {cal.name}: {BAY_NAME[bay]} of {n}, bullets down, " + (f"through a foam pad onto the tray's floor ({layout})" if foam else f"in round holes ({layout})"),
        "Frame": f"{M.OUT[0]:g} × {M.OUT[1]:g} × {M.OUT[2]:g} mm outside, one for every caliber, closed at the back. With its divider it has two bays {M.BAYS['small'].h:g} mm high for small drawers, without it one of "
                 f"{M.BAYS['tall'].h:g} mm for a tall one. The divider goes in from the front, clicks, and comes out by two fingers",
        "Joints": "tabs on every roof go into slots under the next frame: set it down 16 mm too far forward and push it back. Two clips in that seam, from the front, keep it there, and one clip holds two neighbours together. "
                  "Nothing needs a hand behind the wall",
        "Base": f"one under each column: {B.BASE_T:g} mm thick, on four stick-on rubber feet 10 mm across, with two solid feet, a rubber one under each, that slide {B.TOE_OUT:g} mm out in front, or in under it for carrying",
        "Standing": f"free on its feet, one frame with one drawer fully out {'tips' if not tipping['stands'] else 'barely stands'} in the worst case, and a light pull can tip any column. Opening a pull front takes up to {W.opens('pull', bay):.0f} N, and {shut[0]} to {shut[1]} N can tip a shut "
                    "column with next to nothing in it: hold the frame with your other hand. So tie each column to the wall: with "
                    f"every drawer fully out, up to {W.COLUMN} frames stand then. All of it calculated",
        "Wall tie": f"two countersunk 4 mm screws hold it on the wall, a pin joins it to the cover, and it bridges {B.TIE_GAP[0]:g} to {B.TIE_GAP[1]:g} mm behind the frame. It carries no weight: the floor or a board does. It is drawn for {W.TIE_N:g} N; which screw and plug the wall takes depends on the wall",
        "Carrying": f"at most {B.HANDLE_FRAMES} frames, by the handle on its own cover. In this order: the side clips out while it is still tied, every drawer shut and every knob locked, the pin out, the column drawn forward by the lowest knob, or by the feet with pull fronts, the other hand on top, the handle's cover on, the feet in, and then "
                    "the lift. A higher column comes down in pieces, from the top: first, still tied, its drawers out, then its side clips and the pin",
        "Runners": f"a drawer runs on two printed runners and stops softly {M.FIRST:g} mm out. Press one finger on each side and it goes on to {M.FULL:g} mm, where even the last row is free. A second finger on each side lets it out",
        "Fronts": f"two, by choice. The knob front lies flat over the frame's edge: a quarter turn moves two bolts, draws it in and holds the drawer. The pull front has a hood to pull, and nothing to turn: a click ({click:g} N) and its seal "
                  f"strip hold it, together {soft + click:.0f} N with the softest strip and {firm + click:.0f} N with the firmest. With the knob free the same click keeps a drawer from rolling open",
        "Seal": f"the knob front presses a cord on the frame's edge, {CORD}, {seal(bay, 'knob')} mm of it, and has a ring of {knob_seal(bay)} mm round its knob. The pull front has a self-adhesive closed-cell sponge strip (EPDM or "
                f"silicone), {STRIP}, {seal(bay, 'pull')} mm of it",
        "Card": "says the caliber, in white. It lifts out. Hexagons mean a hole deck and stripes foam: on the knob front itself, on the pull front's card",
        "Drawer": (f"a light tray and a {FOAM.SHEET_PAD} mm closed-cell foam pad on its posts: each round stands with its nose in a seat on the floor, the foam holds it upright by its case. "
                   f"{round(pad['cs'].area() / 100, 1)} cm² of polyethylene (XLPE) or EVA foam, holes Ø{pad['dia']:.2f} (0.90 of the case base; fit strip {dias[0]} to {dias[-1]}): {Path(sheet).name}") if foam else
                  (f"a light tray and a {cal.deck_t:g} mm hole deck that clicks in on its posts: round holes, {cal.hole:.2f} mm, for the cases, {M.entry_of(cal)['clearance']['over_case']:g} mm wider than a case's base, and under each a seat on the floor for the nose"),
        "Silica": f"about {D.silica_g(bay):g} g of silica gel in each drawer, in a cassette right behind the front, with slots toward the rounds. With the drawer open it lifts out by its ends, and refills under its lid",
        "Fit": f"{room:.1f} mm are left over the longest round ({cal.oal:g} mm)" + (f", {blunt:.1f} mm if its nose is as blunt as half a ball" if blunt < room else ""),
        "Print": f"about {t} and {g:g} g for a frame with its drawers and knob fronts, or {t6} and {g6:g} g with a 0.6 mm nozzle; {tp} and {gp:g} g with pull fronts. Clips, base, cover and tie come on top. PLA for the tray, "
                 "deck, card, base, feet and plain cover, PETG for all else. Everything fits a 180 mm bed without supports; the print files set the walls, the infill and the brims",
        "Tests": f"print them first, one set for every caliber: short pieces of the real parts that try the mouth with a front, a runner and a clip ({tt}, {tg:g} g with a knob front)"
                 + ("; cut the foam's fit strip before a pad" if foam else "; then the deck-click test, for this caliber's hole deck"),
    }
    shorts = {                                         # what the viewer's closed rows say of the long ones: whole facts
        "Holds": f"{many * n} rounds, {n} in each drawer" if many > 1 else f"{n} rounds in one drawer", "Frame": f"{M.OUT[0]:g} × {M.OUT[1]:g} × {M.OUT[2]:g} mm outside",
        "Joints": "tabs, and clips from the front", "Base": f"one under each column, {B.BASE_T:g} mm thick", "Standing": "tie each column to the wall", "Wall tie": "two 4 mm screws and a pin",
        "Carrying": f"at most {B.HANDLE_FRAMES} frames", "Runners": f"{M.FIRST:g} mm out, or {M.FULL:g} fully", "Fronts": "a knob to turn, or a hood to pull", "Seal": f"a {F.CORD:g} mm cord, or a strip, {STRIP}",
        "Card": "says the caliber, and lifts out", "Drawer": f"a light tray with a {FOAM.SHEET_PAD} mm foam pad" if foam else f"a light tray with a {cal.deck_t:g} mm hole deck",
        "Silica": f"about {D.silica_g(bay):g} g in each drawer", "Fit": f"{room:.1f} mm over the longest round", "Print": f"about {t} and {g:g} g", "Tests": "print them first",
    }
    assert set(shorts) == set(specs)
    note = "Nothing has been printed yet: the fits, the springs and every force are assumptions or calculated for a 0.4 mm nozzle, so print the tests first. "
    note += f"Only {blunt:.1f} mm are left over the longest round with a blunt nose. " if blunt < 2 else ""
    note += "Whether the foam alone keeps the rounds upright is untested: cut the fit strip first. " if foam else ""
    note += "How much silica a drawer needs is an assumption, not a measured humidity."
    load = W.numbers(w)[1][cid]
    return {
        "id": cid, "name": cal.name, "label": cal.label, "color": cal.color, "capacity": many * n,
        "cartridge": {"rim_diameter": cal.rim, "overall_length": cal.oal, "case_base_diameter": cal.case_base, "case_length": known["case_length"], "bullet_diameter": known["bullet_diameter"]}, "round_g": cal.round_g,
        "nose": "down", "seat_r": round(N.foot(known, cal.beside), 2), "round": [*map(list, dict.fromkeys((round(r, 2), round(z, 2)) for r, z in N.profile(known, steps=8)))],      # a round's outline, from its nose up (viewer/stack.js)
        "bay": bay, "drawers": [list(p) for p in drawers], "holes": [[round(x, 2), round(y, 2)] for x, y in cal.holes],
        "height": round(cal.H, 2), "hole_depth": round(cal.H - cal.stands, 2), "silica_g": round(many * D.silica_g(bay), 1),      # hole_depth: from the hole block's top down to where a round stands, not how deep a hole is: the viewer takes a round's place from it
        "layer_pitch": M.OUT[2], "row_pitch": M.OUT[0], "size": list(M.OUT),
        "open": [0, -M.FULL, 0], "stops": [M.FIRST, M.FULL], "click_n": dict.fromkeys(FRONTS, click), "loads": load["loads"]["foam" if foam else "insert"], "rounds_z": load["rounds_z"],
        "explode": {"drawer": [0, -round(D.BACK_Y + EXPLODE, 2), 0]},
        "files": files, "stl": CP.stl_zip(PROD.name, VERSION, cid), "parts": parts, "rubs": FR.rubs(cal, places, pad if foam else None), "specs": specs, "spec_shorts": shorts, "print_parts": rows, "print_files": print_files(cid, foam),
        "animations": [animation(cid, places, w)], "buy": [[{"base": "Under each base", "tie": "For each wall tie"}[id_], f"{n} {what}"] for id_, n, what in BOUGHT],
        "print_source": "PrusaSlicer 2.7.2 estimates, MK3S-class speeds: 0.4 mm nozzle, 0.2 mm layers, or 0.6 mm nozzle, 0.3 mm layers. Trays, decks and cards (PLA) "
                        f"{LIGHT.walls} perimeters, {LIGHT.infill} % gyroid; frames, dividers, knob fronts (PETG), bases and plain covers (PLA) {SHELL.walls} perimeters, {SHELL.infill} %; the other PETG parts {FULL_.walls} perimeters, "
                        f"{FULL_.infill} % (all {WALLS_06} perimeters with the 0.6 mm nozzle), the handle {prints_as('handle').profile.infill} %; runners, with their stops and springs, and feet solid. With the brims; not a timed print",
        "note": note}


# ---------------------------------------------------------------- all of it
def run(job):
    fn, *args = job
    return fn(*args)


def main():
    shutil.rmtree(PROD / "models" / VERSION, ignore_errors=True)
    shared, shown, *cals = pmap(run, [(build_shared,), (build_bought,), *((build_caliber, cid) for cid in M.CALIBERS)])
    all_sliced()
    grams = {f"{cid}_{name}" if cid else name: f[1] for name, of in SLICED.items() for cid, f in (of.items() if isinstance(of, dict) else [(None, of)])}
    wall, w = W.wall_checks(grams), W.weights(grams)
    (PROD / f"models/{VERSION}/checks.json").write_text(json.dumps({"wall": wall}, indent=1) + "\n")
    entries, extra = [], accessories(shared, w)
    for cid, (places, dias) in zip(M.CALIBERS, cals):
        standard, foam = (entry(cid, kind, shared | shown | places, dias, w) for kind in (False, True))
        for e in (standard, foam):
            on_plates(e["print_files"], e["print_parts"], extra["items"])
        entries.append({**standard, "variant_fields": {"foam": foam}})
    CP.save(PROD / "config.json", {
        "title": "Cartridge slider",
        "description": "A wall of drawers for seven calibers. Every frame has the same outside and holds two small drawers or, without its divider, a tall one, 50 rounds in each (100 of .22 LR). Frames hook onto each other, held "
                       "by clips from the front, and a tie holds each column to the wall. A drawer runs out on printed runners behind a front with a knob to turn or a hood to pull; it has a seal, its own silica gel and a card that "
                       "says what is in it. The rounds stand bullets down, in a printed deck with round holes or in a drop-in closed-cell foam pad.",
        "status": VERSION, "calibers": {c["id"]: c["name"] for c in entries}, "variants": {"insert": "Standard drawer", "foam": "Foam drawer"},
        "default_variant": VARIANT, "unit": "Frame", "angle": [-1.0, 0.28], "print": {"profiles": PROFILES, "bed": [180, 180]},
        "groups": [{"id": i, "name": n} for i, (n, *_) in GROUPS.items()],
        "pack": {"group_by": "bay"},                             # configpack: one template for each kind of frame
        "playground": {"default": "0,0=9mm-luger&9mm-luger+308-win+22-lr&45-acp;1,0=357-mag+9mm-luger&45-acp*+38-spl;2,0=45-acp&22-lr+308-win/r"},   # the viewer's first wall: with its rounds (r), one drawer at its first stop
        "versions": {VERSION: {"title": "Runners, two fronts, and a wall that comes apart from the front", "version": "13.0",
                               "description": "One frame with a divider that comes out; drawers on telescoping printed runners, with a knob front or a pull front; clips from the front; a wall tie, and a handle to carry two "
                                              "frames by. Every part prints on a 180 mm bed without supports.",
                               "fronts": FRONTS, "friction_max_n": RB.legend_end(FR.most([k for e in entries for _, k in CP.variants(e)], extra["sums"])), "calibers": entries, "accessories": extra}}})
    print(f"{len(shared_parts())} shared files, {len(cals)} calibers; a frame full of {VARIANT} drawers with knob fronts, g: " + ", ".join(f"{e['id']} {sum_of([(k, figures(n, e['id'])) for k, n in full_frame(e['id'], 'knob', VARIANT == 'foam')])[1]:g}" for e in entries))
    G.refresh_viewer()


if __name__ == "__main__":
    main()
