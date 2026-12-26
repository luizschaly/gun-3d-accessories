"""The numbers every part of the cartridge slider shares, what a caliber needs, and small shape helpers.

One frame outside for everything, with one of two insides: two small drawers over each other or one tall one. So a wall is a
plain grid, and any drawer can be next to any other.

Coordinates, in every file here: a drawer's own. x across, y along (the frame's front face at y = 0, its back at
y = 175), z up; the lowest drawer's underside at z = 0 and its left side at x = 0. A second drawer in the frame is the
first moved up by DRAWER_STEP.
"""
import functools
import json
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
from profiles import PROFILES, Profile                               # noqa: E402


class Bay(NamedTuple):
    w: float
    h: float
    drawers: int        # how many of them stand in a frame, over each other


# ---------------------------------------------------------------- sizes (every fit is an assumption: not printed yet)
T = 4.4             # the frame's walls; the pockets, slots and sockets outside take up to 2.6 of it
SKIN = 0.8          # the least wall left anywhere: two lines of a 0.4 mm nozzle
CLR = 0.35          # a drawer to its bay, per side
SHELF = 2.4         # between the two small bays
BACK = 2.0          # the frame's closed back, which it prints on
BAYS = {"small": Bay(88.0, 35.8, 2), "tall": Bay(88.0, 74.0, 1)}
DRAWER_STEP = round(BAYS["small"].h + SHELF, 3)
OUT = (BAYS["tall"].w + 2 * T, 175.0, BAYS["tall"].h + 2 * T)       # 96.8 x 175 x 82.8: every frame's outside
DEPTH = OUT[1]
FRAME_AT = (-T - CLR, 0.0, -T)                                       # the lowest frame's corner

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
          "head": ("PETG", "full", 0.0),
          "silica-cassette-lid": ("PETG", "full", 3.0),
          "silica-cassette": ("PETG", "full", 5.0),      # it stands on a foot 9 mm wide
          "peg": ("PETG", "full", 0.0),                  # and the puller
          "bumper": ("TPU", "full", 3.0),
          "test-bay": ("PETG", "shell", 5.0), "test-click": ("PETG", "shell", 5.0), "test-slot": ("PETG", "shell", 5.0),      # pieces of a frame
          "test": ("PLA", "light", 3.0),                 # and of a tray, whose brim holds the ends of its fingers down. It lies in the
          "tray": ("PLA", "light", 3.0),                 # slots round them too, which are open to the outside: cut it out of there
          "hole-deck": ("PLA", "light", 0.0), "card": ("PLA", "light", 0.0), "deck-click": ("PLA", "light", 0.0),
          "toe": ("PLA", "solid", 2.5),                  # so solid for what a column about to tip puts on it: carries() in checks_wall.py
          "base": ("PLA", "light", 2.5), "cover": ("PLA", "light", 2.5)}      # 175 mm long: all the brim that a bed of 180 has room for


def prints_as(name) -> Print:
    material, profile, brim = next(how for start, how in PRINTS.items() if name.startswith(start))
    return Print(material, PROFILES[profile], brim)


# ---------------------------------------------------------------- the rounds
# 50 rounds in 10 staggered rows of 5, spread over the same block for every caliber: the .308's, at its pitch in the
# cartridge inserts. {caliber: rows, holes a row, whether every other row has one hole fewer} where that isn't it
REF_CID, COLS, ROWS = "308-win", 5, 10
LAYOUTS = {"22-lr": (20, 5, False),                    # 100 rounds: twice as many rows
           "45-acp": (11, 5, True)}                    # rows of 5 don't fit the width with walls of WALL_MIN
WALL_MIN = 1.72     # thinnest wall between holes: the 9mm's in the cartridge inserts
DECKS = {"308-win": 3.0}   # the hole deck's thickness where it isn't 2 mm (its webs are 1.8 mm wide)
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
    d: float            # the cartridge inserts' hole: 1.0 mm over the rim ...
    af: float           # ... the hexagon across its flats (x), which is d ...
    ac: float           # ... and across its corners (y)
    depth: float        # a round stands this deep in its hole
    H: float            # the hole block's height: depth + floor
    oal: float          # the round's longest length
    rim: float
    case_base: float
    floor: float        # the tray's floor under a round, and the opening in it
    opening: float
    px: float           # pitch in a row, and from row to row
    py: float
    rows: int
    cols: int
    alt: bool           # every other row has one hole fewer
    holes: tuple        # their centres (x, y), the front row first
    deck_t: float       # the hole deck's thickness
    round_g: float
    bay: str            # the lowest bay that holds the round: a key of BAYS


def hex_wall(px, py, af):
    """The thinnest wall between hexagonal holes (flats facing x) at this pitch: neighbours in a row, in the next row
    (offset half a pitch) and two rows on. Separating-axis gap over the three flat normals."""
    normals = [(1.0, 0.0), (0.5, 3 ** 0.5 / 2), (-0.5, 3 ** 0.5 / 2)]
    return min(max(abs(dx * nx + dy * ny) for nx, ny in normals) - af for dx, dy in ((px, 0), (px / 2, py), (0, 2 * py)))


_CALIBERS = {c["id"]: c for c in json.loads((ROOT / "calibers.json").read_text())["calibers"]}
CALIBERS: tuple[str, ...] = tuple(_CALIBERS)               # in the menu's order


@functools.cache
def hole_block():
    """The hole block every caliber's holes are spread over: its size (79.65 x 143.24) and the .308's pitch, which sets it."""
    inserts = next(iter(CP.load(PROD.parent / "cartridge-inserts" / "config.json")["versions"].values()))["calibers"]
    ref = next(c for c in inserts if c["id"] == REF_CID)
    (px, py), d = ref["layout"]["pitch_x_y"], G.caliber(ref)["d"]
    return (COLS - 0.5) * px + d, (ROWS - 1) * py + d * 2 / 3 ** 0.5, px, py


@functools.cache
def caliber(cid: str) -> Caliber:
    """What a drawer for this caliber needs to know."""
    entry = _CALIBERS[cid]
    hole = G.caliber(entry)                             # the cartridge inserts' sizes
    af, ac = hole["d"], hole["d"] * 2 / 3 ** 0.5
    rows, cols, alt = LAYOUTS.get(cid, (ROWS, COLS, False))
    width, length, px, py = hole_block()
    if cid != REF_CID:                                 # the .308 keeps its own pitch, to the last digit
        px, py = (width - af) / (cols - 1 if alt else cols - 0.5), (length - ac) / (rows - 1)
    assert hex_wall(px, py, af) >= WALL_MIN - 1e-9, (cid, px, py, hex_wall(px, py, af))
    x0, y0 = (BAYS["small"].w - 2 * CLR - width) / 2 + af / 2, BLOCK_Y + ac / 2
    holes = tuple((x0 + (i + (r % 2) / 2) * px, y0 + r * py) for r in range(rows) for i in range(cols - (alt and r % 2)))
    bay = next(b for b, size in BAYS.items() if size.h - hole["floor"] - hole["oal"] >= ROOM)
    return Caliber(cid, entry["name"], entry["label"], entry["color"], hole["d"], af, ac, hole["depth"], hole["H"], hole["oal"],
                   hole["rim"], entry["cartridge"]["case_base_diameter"], hole["floor"], hole["opening"], px, py, rows, cols, alt,
                   holes, DECKS.get(cid, 2.0), entry["round_g"], bay)


def places(bay: str) -> list[tuple]:
    """Where a frame's drawers stand, the lowest first."""
    return [(0.0, 0.0, k * DRAWER_STEP) for k in range(BAYS[bay].drawers)]


# ---------------------------------------------------------------- shapes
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
