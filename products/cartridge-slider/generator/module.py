"""The numbers every part of the cartridge slider shares, what a caliber needs, and small shape helpers.

One frame for everything: with its divider it holds two small drawers over each other, without it a tall one. So a wall is a
plain grid, and any drawer can be next to any other. A drawer hangs in the frame's sides on two runners (rail.py).

Coordinates, in every file here: a drawer's own. x across, y along (the frame's front edge at y = 0, its back at
y = 175), z up; the lowest tray's underside at z = 0 and its left side at x = 0. A second drawer in the frame is the
first moved up by DRAWER_STEP.

Every part can be made in another size too, for the viewer's Custom size: three variables of the environment say which, read here and nowhere else ("the size", below).
"""
import functools
import math
import os
import sys
from dataclasses import dataclass
from pathlib import Path
from typing import NamedTuple

PROD = Path(__file__).resolve().parent.parent                       # products/cartridge-slider
ROOT = PROD.parent.parent
sys.path[:0] = [str(PROD.parent / "cartridge-inserts" / "generator"), str(ROOT / "tools")]
from manifold3d import Manifold                                      # noqa: E402

import ammo                                                          # noqa: E402
import configpack as CP                                              # noqa: E402
import geometry as G                                                 # noqa: E402  (the cartridge inserts' shapes)
import nose as N                                                     # noqa: E402  (theirs too: how a round stands nose down)
from profiles import PROFILES, Profile                               # noqa: E402


class Bay(NamedTuple):
    w: float
    h: float
    drawers: int        # how many of them stand in a frame, over each other


class Room(NamedTuple):
    """An empty place, in the order block() takes it."""
    x0: float
    y0: float
    x1: float
    y1: float
    z0: float
    z1: float


# ---------------------------------------------------------------- the size
# SLIDER_SIZE="width,depth,height": a frame's outside, mm. Under TODAY's height it has one level, for one small drawer; from there on two, as today's. Without it every part is today's, for all that
# follows from a size adds what it is more than today's: then nothing.
# SLIDER_COUNT: so many rounds in a drawer; without it the most fifties that go in and weigh LOAD at most, or the most rounds where that is fewer.     SLIDER_SILICA=0: a tray without the silica cassette's room.
# What of these sizes is strong enough and shuts: custom.py. The parts of one, as files: tools/custom_truth.py
TODAY = (108.0, 175.0, 90.0)


def asked():
    """(The outside, how many rounds or 0, whether there is a cassette), as the environment has it."""
    size, count = os.environ.get("SLIDER_SIZE"), os.environ.get("SLIDER_COUNT")
    try:
        out = tuple(float(v) for v in size.split(",")) if size else TODAY
        many = int(count) if count else 0
    except ValueError:
        sys.exit(f'SLIDER_SIZE is "width,depth,height" in mm and SLIDER_COUNT a whole number, not {size!r} and {count!r}')
    if len(out) != 3 or not all(0 < v < 1000 for v in out) or many < 0:
        sys.exit(f"no frame is {size} mm with {count} rounds")
    return out, many, os.environ.get("SLIDER_SILICA") != "0"


OUT, COUNT, SILICA = asked()             # every frame's outside
READY = (OUT, COUNT, SILICA) == (TODAY, 0, True)             # the drawers that are ready-made
WIDER, DEEPER, HIGHER = (v - was for v, was in zip(OUT, TODAY))
LEVELS = 2 if HIGHER >= 0 else 1
LOAD = 2500.0       # g: so much the rounds of a drawer weigh at most in another size: what the runners, the rails and the hooks are reckoned for (custom.py)
TWO_TO = 115.0      # a divider's bar bows between two fronts: only so wide, and no higher than today's, a frame gets two small drawers; else one tall one (checks_front.py, seal_holds)

# ---------------------------------------------------------------- sizes (every fit is an assumption: not printed yet)
T = 4.6             # the frame's walls
BACK = 2.0          # its closed back, which it prints on: what is in a bay needs the rest
SKIN = 0.8          # the least wall left anywhere: two lines of a 0.4 mm nozzle
DEPTH = OUT[1]
GAP = 0.7           # under a tray that hangs in its runners: it leans as it comes out (checks_rail.py, off_the_floor)
FRAME_AT = (-10.35, 0.0, -(T + GAP))     # the lowest frame's corner: so a tray has 5.75 mm on each side for its runners
BAR = 9.2           # between the two small bays: the divider's front, as thick as two walls
DRAWER_STEP = OUT[2] / 2 if LEVELS > 1 else 45.0
BAYS = {"small": Bay(98.8 + WIDER, round(OUT[2] / LEVELS - 2 * T, 4), LEVELS), "tall": Bay(98.8 + WIDER, round(OUT[2] - 2 * T, 4), 1)}         # a frame with one level has no tall one
HAS = ("small",) * (LEVELS == 1 or HIGHER == 0 and OUT[0] <= TWO_TO) + ("tall",) * (LEVELS > 1)                        # those that are made in this size
MOUTH = 12.0        # behind the frame's front edge a bay is plain and flat this far ...
LEAD = 0.8          # ... but for its lead-in, at most: the knob front's cord lies right beside it
TRAY_W = 87.3 + WIDER        # a tray, without its rails
XC = TRAY_W / 2     # the middle of a tray, and of the frame
# How far a runner goes in its frame, and a tray on its runner. In a deeper frame both grow by half: if only the one did, the tray's rail would bear it all. In a shallower one the runner goes that much
# less far, and the tray a third of it too, for too little of its rail would stay in the runner; 83 at 150 deep, as less would leave the first release behind the next drawers' fronts (checks_rail.py, reach)
TRAVEL = {"each": 92.0, "deeper": 0.5, "shallower": 0.36, "first": 36.0}          # today's, of each; the share of what a deeper frame has more that each of them goes further, and of what a shallower one has less the tray less; the tray's at its first stop


def travels(deeper: float) -> tuple[float, float, float]:
    """How far a runner goes in its frame, a tray on its runner, and that at the first stop, in a frame so much deeper than today's."""
    each, share = TRAVEL["each"], TRAVEL["shallower"]
    joints = (each + TRAVEL["deeper"] * deeper,) * 2 if deeper >= 0 else (each + deeper, round(each + share * deeper, 2))
    return *joints, round(TRAVEL["first"] * max(joints[1] / each, 1.0), 2)


*JOINTS, AHEAD = travels(DEEPER)
JOINTS = tuple(JOINTS)
FIRST, FULL = JOINTS[0] + AHEAD, sum(JOINTS)                 # how far out a drawer stops by itself, and with its first releases pressed: today's 128 and 184

# ---------------------------------------------------------------- how the parts print
class Print(NamedTuple):
    material: str
    profile: Profile    # its walls, infill and solid layers
    brim: float         # mm

    @property
    def rho(self):
        """g/cm3"""
        return {"PLA": G.PLA, "PETG": G.PETG}[self.material]


# By how a part's file is named, without its caliber: the first that fits. What build.py exports and what the checks reckon with
PRINTS = {"frame": ("PETG", "shell", 5.0),
          "divider": ("PETG", "shell", 2.5),             # as deep as a frame: more brim than this the bed has no room for
          "base": ("PLA", "shell", 2.5),                 # its tabs' necks want the third wall
          "foot": ("PLA", "solid", 3.0),                 # so solid for what a column about to tip puts on it
          "cover-handle": ("PETG", "full", 2.5),         # it carries a stack
          "cover": ("PLA", "shell", 2.5),
          "handle-lock": ("PETG", "full", 0.0), "tie": ("PETG", "full", 3.0), "pin": ("PETG", "full", 0.0),
          "handle": ("PETG", "dense", 0.0),
          "channel": ("PETG", "shell", 5.0),             # pieces of a frame
          "mouth": ("PETG", "shell", 5.0),
          "corner": ("PETG", "shell", 5.0),
          "rail": ("PLA", "light", 5.0),                 # and of a tray: this piece is tall and narrow
          "tray": ("PLA", "light", 3.0),
          "hole-deck": ("PLA", "light", 0.0), "deck-click": ("PLA", "light", 0.0),
          "silica-cassette-lid": ("PETG", "full", 3.0),  # its tabs bend
          "silica-cassette": ("PETG", "full", 5.0),      # it stands on a strip 7.6 mm wide
          "runner-stop": ("PETG", "solid", 3.0),
          "runner-spring": ("PETG", "solid", 0.0),       # a brim would hang in its slots
          "runner": ("PETG", "solid", 3.0),              # solid: its edges carry the bending, and infill there would do nothing
          "front-pull": ("PETG", "full", 0.0),
          "front-knob": ("PETG", "shell", 0.0),
          "knob-bar": ("PETG", "full", 3.0),
          "knob": ("PETG", "full", 0.0),                 # with its roof and its cam
          "bolt": ("PETG", "full", 3.0),
          "clip": ("PETG", "full", 0.0),
          "card": ("PLA", "light", 0.0)}
# What is up as a part prints, by the same names; z where it isn't here. What is of a frame stands on its back, and so do the pull front, the
# knob, its roof, its cam and a card; the knob front and the knob's bar lie on their faces, the silica cassette's lid on its top. A runner lies on the side that looks at the tray,
# and so do its stop and its spring, a handle on its right side, a tie on the plate's back; what is of a tray prints as it is
UP = {"frame": "-y", "channel": "-y", "mouth": "-y", "corner": "-y", "card": "-y", "front-pull": "-y", "front-knob": "y", "knob-bar": "y", "knob": "-y", "runner": "x",
      "handle-lock": "z", "handle": "x", "tie": "-y", "pin": "-y", "silica-cassette-lid": "-z"}


def by_name(table, name, otherwise=None):
    return next((how for start, how in table.items() if name.startswith(start)), otherwise)


def prints_as(name) -> Print:
    material, profile, brim = by_name(PRINTS, name)
    return Print(material, PROFILES[profile], brim)


def prints_up(name: str) -> int:
    """Which way a part's layers lie, by its file's name: the axis that is up as it prints, 0 to 2 for x to z."""
    return "xyz".index(by_name(UP, name, "z")[-1])


def printed(name: str, m: Manifold) -> Manifold:
    """A part, by its file's name, turned and set down as it prints."""
    m = m.rotate({"x": (0, 90, 0), "-y": (-90, 0, 0), "y": (90, 0, 0), "z": (0, 0, 0), "-z": (180, 0, 0)}[by_name(UP, name, "z")])
    b = m.bounding_box()
    return m.translate((-b[0], -b[1], -b[2]))


# ---------------------------------------------------------------- the rounds
# 50 rounds in 10 staggered rows of 5, spread over the same block for every caliber: the .308's, at its pitch in the
# cartridge inserts. {caliber: rows, holes a row, whether every other row has one hole fewer} where that isn't it
REF_CID, COLS, ROWS = "308-win", 5, 10
LAYOUTS = {"22-lr": (20, 5, False),                    # 100 rounds: twice as many rows
           "45-acp": (11, 5, True)}                    # rows of 5 don't fit the width with walls of WALL_MIN
RIMS = 2.4          # in another size best_layout() lays them out, and finds the same for today's: there so much air is left between two rims at least, for fingers ...
FIVES = 0.6         # ... and rows of five are taken, which are easy to count, where that costs no more of the wall between two holes than this
WALL_MIN = 1.72     # thinnest wall between holes: the 9mm's in the cartridge inserts
DECKS = {"308-win": 3.0}   # the hole deck's thickness where it isn't 2 mm
DECK_LOW = 1.0             # the hole deck's top is so far under the hole block's
NOSE_LOW = {"45-acp": (0.8, 0.2)}      # where a round nose as blunt as half a ball would come too near the bay's roof: its seats are sunk so far into the floor, and their cone stays so far beside the usual nose (nose.py)
HOLE_X = 4.75       # from the tray's outside to a case's hole: its side, the deck's play, and SKIN for the deck's edge (drawer.py)
ROOM = 1.0          # least room over the longest round
# what stands behind each other in a bay, from its front to the first hole's front corner
HEAD_T, HEAD_PLAY = 10.0, 0.2          # the head, and its play on the tray
FRONT_T = 4.4       # the tray's front: two walls with little between them, for the head's hooks pull at it
SILICA_T, SILICA_WALL = 9.6, 1.3       # the silica cassette's room, and the wall behind it
DECK_OVER = 1.1     # the rounds' place goes on this far in front of the holes, and behind them: SKIN for the deck's edge, and its play
SIDE_IN, CORNER_Y = (4.9, 3.2), 20.6   # the tray's sides at its front end, inside: so SKIN is left beside a bolt's leg, whose room goes back to there; and behind that
FINGERS = 4.1       # without the cassette the first row's rims are so far behind the tray's front: as today's behind the cassette's lid
BLOCK_Y = round(HEAD_T + HEAD_PLAY + FRONT_T + SILICA_T + SILICA_WALL + DECK_OVER, 3)


@dataclass(frozen=True)
class Caliber:
    id: str
    name: str
    label: str
    color: str
    af: float           # a round's place: the cartridge inserts' hexagon, over the rim, across its flats (x) ...
    ac: float           # ... and across its corners (y)
    hole: float         # the round hole for its case
    H: float            # the hole block's height: the deck is DECK_LOW under it, the pad 0.1
    oal: float          # the round's longest length
    rim: float
    case_base: float
    floor: float        # the tray's floor, closed ...
    stands: float       # ... and where a round's nose stands: on it, or in a seat that is sunk into it
    beside: float       # its seat's cone stays so far beside the usual nose
    px: float           # pitch in a row, and from row to row
    py: float
    rows: int
    cols: int
    alt: bool           # every other row has one hole fewer
    holes: tuple        # their centres (x, y), the front row first
    deck_t: float       # the hole deck's thickness
    round_g: float
    bay: str            # the lowest bay that holds the round: a key of BAYS


_CALIBERS = ammo.load()
CALIBERS: tuple[str, ...] = tuple(_CALIBERS)               # in the menu's order


@functools.cache
def hole_block():
    """The hole block every caliber's rounds are spread over (79.65 x 143.24, and what a frame is more than today's): the .308's pitch sets it."""
    inserts = next(iter(CP.load(PROD.parent / "cartridge-inserts" / "config.json")["versions"].values()))["calibers"]
    ref = next(c for c in inserts if c["id"] == REF_CID)
    (px, py), d = ref["layout"]["pitch_x_y"], G.caliber(ref)["d"]
    return (COLS - 0.5) * px + d + WIDER, (ROWS - 1) * py + d * 2 / 3 ** 0.5 + DEEPER


def first_row(entry, x0) -> float:
    """Where its middle is, its first hole at x0. Without the cassette it stands as far forward as fingers have room for, and as the deck has an edge round the tray's two front corners, past which the
    bolts' legs go."""
    if SILICA:
        return BLOCK_Y + G.caliber(entry)["d"] / 3 ** 0.5
    aside, r = x0 - SIDE_IN[0], N.body_hole(entry) / 2 + DECK_OVER + 0.01
    return max(HEAD_T + HEAD_PLAY + FRONT_T + FINGERS + entry["cartridge"]["rim_diameter"] / 2, CORNER_Y + SKIN + math.sqrt(r * r - aside * aside) if aside < r else 0.0)


@functools.cache
def place_of(cid: str):
    """(The first hole's middle, across and along; from it how far to the last one across; and to the last row's): what a caliber's holes are spread over."""
    entry = _CALIBERS[cid]
    width, length = hole_block()
    d = G.caliber(entry)["d"]
    x0, y0 = max((TRAY_W - width) / 2 + d / 2, HOLE_X + N.body_hole(entry) / 2), BLOCK_Y + d / 3 ** 0.5
    first = first_row(entry, x0)
    return x0, first, TRAY_W - 2 * x0, length - d * 2 / 3 ** 0.5 + y0 - first


def apart(cid: str) -> float:
    """So far the middles of two holes are from each other at least."""
    return max(N.body_hole(_CALIBERS[cid]) + WALL_MIN, _CALIBERS[cid]["cartridge"]["rim_diameter"] + RIMS)


@functools.cache
def layouts(cid: str) -> list:
    """Every way to lay out a caliber's rounds, staggered: [(how many, the wall between two holes, rows, holes a row, whether every other row has one fewer), ...]. Walls of WALL_MIN at least, RIMS between two rims, and
    LOAD in all at most."""
    entry, (_, _, wide, long) = _CALIBERS[cid], place_of(cid)
    hole, out = N.body_hole(entry), []
    least = apart(cid)
    for alt in (False, True):
        for cols in range(1 + alt, int(wide / least) + 2):
            px = wide / (cols - 1 if alt else cols - 0.5)
            for rows in range(2, int(2 * long / least) + 2):
                py = long / (rows - 1)
                near = min(px, math.hypot(px / 2, py), 2 * py)
                n = rows * cols - (rows // 2 if alt else 0)
                if near >= least and n * entry["round_g"] <= LOAD:
                    out.append((n, near - hole, rows, cols, alt))
    return out


def most_rounds(cid: str) -> int:
    return max((n for n, *_ in layouts(cid)), default=0)


def best_layout(cid: str, count: int = 0) -> tuple:
    """(Rows, holes a row, whether every other one has one fewer) for so many rounds, or for the most fifties: even rows before those that alternate; then rows of five, if their wall is at most FIVES thinner
    than the thickest; then the thickest."""
    ways = layouts(cid)
    count = count or max((n for n, *_ in ways if n % 50 == 0), default=most_rounds(cid))
    ways = [w for w in ways if w[0] == count]
    assert ways, f"no layout for {count} rounds of {cid} in a frame of {OUT}: {most_rounds(cid)} at most"
    ways = [w for w in ways if not w[4]] or ways
    thick = max(w[1] for w in ways)
    return max(ways, key=lambda w: (w[1] >= thick - FIVES and w[3] % COLS == 0, w[1]))[2:]


def high_for(cid: str) -> float:
    """So high a frame with one level has to be for the round."""
    hole = G.caliber(_CALIBERS[cid])
    return GAP + hole["floor"] + hole["oal"] + ROOM + 2 * T


def bay_for(cid: str) -> str:
    """The lowest bay that holds the round: one of HAS."""
    bay = next((b for b in HAS if BAYS[b].h + 2 * T >= high_for(cid)), None)
    assert bay, f"a frame {OUT[2]:g} high is too low for {cid}: {high_for(cid):.1f} at least"
    return bay


@functools.cache
def caliber(cid: str, count: int = COUNT) -> Caliber:
    """What a drawer for this caliber needs to know."""
    entry = _CALIBERS[cid]
    hole = G.caliber(entry)                             # the cartridge inserts' sizes
    af, ac = hole["d"], hole["d"] * 2 / 3 ** 0.5
    rows, cols, alt = LAYOUTS.get(cid, (ROWS, COLS, False)) if READY and not count else best_layout(cid, count)
    x0, y0, wide, long = place_of(cid)
    px, py = wide / (cols - 1 if alt else cols - 0.5), long / (rows - 1)
    wall = min(math.hypot(dx, dy) for dx, dy in ((px, 0), (px / 2, py), (0, 2 * py))) - N.body_hole(entry)
    assert wall >= WALL_MIN, (cid, px, py, wall)
    holes = tuple((x0 + (i + (r % 2) / 2) * px, y0 + r * py) for r in range(rows) for i in range(cols - (alt and r % 2)))
    bay = bay_for(cid)
    deck_t = DECKS.get(cid, 2.0)
    low, beside = NOSE_LOW.get(cid, (0.0, N.BESIDE))
    stands = round(hole["floor"] - low, 2)
    assert stands >= SKIN, (cid, stands)
    high = max(hole["H"], round(N.least_deck_top(entry, stands, deck_t, beside) + DECK_LOW, 2))       # as high as in the inserts, or as the deck has to be
    return Caliber(cid, entry["name"], entry["label"], entry["color"], af, ac, N.body_hole(entry), high, hole["oal"],
                   hole["rim"], entry["cartridge"]["case_base_diameter"], hole["floor"], stands, beside, px, py, rows, cols, alt,
                   holes, deck_t, entry["round_g"], bay)


def held(full: bool = False) -> list[Caliber]:
    """The calibers that this size holds, in a low frame not the longest: each as caliber() gives it; or, full, in another size than today's, with the most rounds that go in and weigh LOAD at most."""
    def made(cid):
        try:
            return caliber(cid, most_rounds(cid)) if full and not READY else caliber(cid)
        except AssertionError:
            return None
    return [c for c in map(made, CALIBERS) if c]


def entry_of(cal: Caliber) -> dict:
    """The caliber as calibers.json has it, for nose.py."""
    return _CALIBERS[cal.id]


def places(bay: str) -> list[tuple]:
    """Where a frame's drawers stand, the lowest first."""
    return [(0.0, 0.0, k * DRAWER_STEP) for k in range(BAYS[bay].drawers)]


# ---------------------------------------------------------------- shapes
def on_side(left, side: str):
    """What is drawn on a drawer's left side, on its "left" or its "right" one."""
    return left if side == "left" else left.mirror((1, 0, 0)).translate((TRAY_W, 0, 0))


def along_y(cs, y0, y1):
    """A cross-section drawn in (x, z), extruded along y from y0 to y1."""
    return Manifold.extrude(cs, y1 - y0).rotate((90, 0, 0)).translate((0, y1, 0))


def along_x(cs, x0, x1):
    """A cross-section drawn in (y, z), extruded along x from x0 to x1."""
    return Manifold.extrude(cs, x1 - x0).transform([[0, 0, 1, x0], [1, 0, 0, 0], [0, 1, 0, 0]])


def ov(a, b) -> float:
    """How much two solids overlap, mm3."""
    return round((a ^ b).volume(), 3) + 0.0             # and no -0.0


def sweep(still, m, vec, upto, step=5.0) -> float:
    """The most m overlaps still, moved along vec (a unit step) from 0 to upto."""
    n = int(upto / step) + 1
    return max(ov(still, m.translate(tuple(v * min(k * step, upto) for v in vec))) for k in range(n + 1))
