"""The numbers every part of the cartridge slider shares, what a caliber needs, and small shape helpers.

One frame for everything: with its divider it holds two small drawers over each other, without it a tall one. So a wall is a
plain grid, and any drawer can be next to any other. A drawer hangs in the frame's sides on two runners (rail.py).

Coordinates, in every file here: a drawer's own. x across, y along (the frame's front edge at y = 0, its back at
y = 175), z up; the lowest tray's underside at z = 0 and its left side at x = 0. A second drawer in the frame is the
first moved up by DRAWER_STEP.
"""
import functools
import json
import math
import sys
from dataclasses import dataclass
from pathlib import Path
from typing import NamedTuple

PROD = Path(__file__).resolve().parent.parent                       # products/cartridge-slider
ROOT = PROD.parent.parent
sys.path[:0] = [str(PROD.parent / "cartridge-inserts" / "generator"), str(ROOT / "tools")]
from manifold3d import Manifold                                      # noqa: E402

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


# ---------------------------------------------------------------- sizes (every fit is an assumption: not printed yet)
T = 4.6             # the frame's walls
BACK = 2.0          # its closed back, which it prints on: what is in a bay needs the rest
SKIN = 0.8          # the least wall left anywhere: two lines of a 0.4 mm nozzle
OUT = (108.0, 175.0, 90.0)               # every frame's outside
DEPTH = OUT[1]
GAP = 0.7           # under a tray that hangs in its runners: it leans as it comes out (checks_rail.py, off_the_floor)
FRAME_AT = (-10.35, 0.0, -(T + GAP))     # the lowest frame's corner: so a tray has 5.75 mm on each side for its runners
BAR = 9.2           # between the two small bays: the divider's front, as thick as two walls
DRAWER_STEP = 45.0
BAYS = {"small": Bay(98.8, 35.8, 2), "tall": Bay(98.8, 80.8, 1)}
MOUTH = 12.0        # behind the frame's front edge a bay is plain and flat this far ...
LEAD = 0.8          # ... but for its lead-in, at most: the knob front's cord lies right beside it
TRAY_W = 87.3       # a tray, without its rails
XC = TRAY_W / 2     # the middle of a tray, and of the frame
FIRST, FULL = 128.0, 184.0               # how far out a drawer stops by itself, and with its first releases pressed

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
BLOCK_Y = round(HEAD_T + HEAD_PLAY + FRONT_T + SILICA_T + SILICA_WALL + DECK_OVER, 3)


@dataclass(frozen=True)
class Caliber:
    id: str
    name: str
    label: str
    color: str
    af: float           # a round's place: the cartridge inserts' hexagon, 1.0 mm over the rim, across its flats (x) ...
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


_CALIBERS = {c["id"]: c for c in json.loads((ROOT / "calibers.json").read_text())["calibers"]}
CALIBERS: tuple[str, ...] = tuple(_CALIBERS)               # in the menu's order


@functools.cache
def hole_block():
    """The hole block every caliber's rounds are spread over (79.65 x 143.24): the .308's pitch sets it."""
    inserts = next(iter(CP.load(PROD.parent / "cartridge-inserts" / "config.json")["versions"].values()))["calibers"]
    ref = next(c for c in inserts if c["id"] == REF_CID)
    (px, py), d = ref["layout"]["pitch_x_y"], G.caliber(ref)["d"]
    return (COLS - 0.5) * px + d, (ROWS - 1) * py + d * 2 / 3 ** 0.5


@functools.cache
def caliber(cid: str) -> Caliber:
    """What a drawer for this caliber needs to know."""
    entry = _CALIBERS[cid]
    hole = G.caliber(entry)                             # the cartridge inserts' sizes
    af, ac = hole["d"], hole["d"] * 2 / 3 ** 0.5
    rows, cols, alt = LAYOUTS.get(cid, (ROWS, COLS, False))
    width, length = hole_block()
    x0, y0 = max((TRAY_W - width) / 2 + af / 2, HOLE_X + N.body_hole(entry) / 2), BLOCK_Y + ac / 2
    px, py = (TRAY_W - 2 * x0) / (cols - 1 if alt else cols - 0.5), (length - ac) / (rows - 1)
    wall = min(math.hypot(dx, dy) for dx, dy in ((px, 0), (px / 2, py), (0, 2 * py))) - N.body_hole(entry)
    assert wall >= WALL_MIN, (cid, px, py, wall)
    holes = tuple((x0 + (i + (r % 2) / 2) * px, y0 + r * py) for r in range(rows) for i in range(cols - (alt and r % 2)))
    bay = next(b for b, size in BAYS.items() if size.h - GAP - hole["floor"] - hole["oal"] >= ROOM)
    deck_t = DECKS.get(cid, 2.0)
    low, beside = NOSE_LOW.get(cid, (0.0, N.BESIDE))
    stands = round(hole["floor"] - low, 2)
    assert stands >= SKIN, (cid, stands)
    high = max(hole["H"], round(N.least_deck_top(entry, stands, deck_t, beside) + DECK_LOW, 2))       # as high as in the inserts, or as the deck has to be
    return Caliber(cid, entry["name"], entry["label"], entry["color"], af, ac, N.body_hole(entry), high, hole["oal"],
                   hole["rim"], entry["cartridge"]["case_base_diameter"], hole["floor"], stands, beside, px, py, rows, cols, alt,
                   holes, deck_t, entry["round_g"], bay)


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
