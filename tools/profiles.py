"""How a part is sliced: the walls, infill and solid layers of each print profile. One table, so what the 3MF files set
(print_3mf.py) is what the cartridge slider's checks reckon with (its generator/checks_*.py).

    light    trays, decks, cards                       shell    frames, dividers, knob fronts, bases, plain covers
    full     small parts that bear something           solid    a base's feet, which hold up a column, and what a drawer runs on
    dense    a handle, whose hooks bend: their walls bear only with what fills them

The walls and layers are a 0.4 mm nozzle's; with a 0.6 mm one shell and full are sliced with 2 walls, which are as thick.
"""
from typing import NamedTuple

LINE, LAYER = 0.45, 0.2      # mm: a line's width and a layer's height, 0.4 mm nozzle
WALLS_06 = 2                 # with a 0.6 mm nozzle no part has more walls than this


class Profile(NamedTuple):
    walls: int
    infill: int              # %
    top: int                 # solid layers
    bottom: int

    @property
    def wall(self):
        """mm: its walls."""
        return round(self.walls * LINE, 3)

    @property
    def faces(self):
        """mm: its solid layers, on top and below."""
        return round(self.top * LAYER, 3), round(self.bottom * LAYER, 3)

    @property
    def face(self):
        """mm: the thinner of them."""
        return min(self.faces)

    @property
    def settings(self):
        """PrusaSlicer's names for them. Gyroid can't fill a part whole."""
        return {"fill_density": f"{self.infill}%", "fill_pattern": "gyroid" if self.infill < 100 else "rectilinear",
                "perimeters": self.walls, "top_solid_layers": self.top, "bottom_solid_layers": self.bottom}


PROFILES = {"light": Profile(2, 10, 4, 3), "shell": Profile(3, 10, 4, 3), "full": Profile(3, 15, 5, 4), "solid": Profile(2, 100, 4, 3), "dense": Profile(3, 30, 5, 4)}
