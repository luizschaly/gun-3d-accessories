"""Foam cartridge slider: the cartridge slider's box (v7: the same dovetail joint on all four faces, the seat lock, a
drawer that clicks shut and locks itself, the sealing front, the silica cassette on the drawer) with a light foam drawer,
for every caliber.

    cd products/foam-cartridge-slider
    python3 generator/build.py

The geometry and the builder are the cartridge slider's (../cartridge-slider/generator/build.py and slider.py): the
same sleeve, sealing front and silica cassette, and the drawer with a 6.45 mm recess for a drop-in 6.35 mm closed-cell
foam pad (the foam cartridge inserts' pad, holes 0.90 x the case base). Under the pad only the floor with the round
openings and a few posts that carry the pad are left: the rounds stand on the floor and the foam holds them upright.
50 rounds (the .22 LR 100), sized from the cartridge inserts' hole, pitch and height.

Writes models/v5/<caliber>/, module.json, walls.json and config.json, then refreshes the viewer's small copies.
"""
import sys
from pathlib import Path

PROD = Path(__file__).resolve().parent.parent                       # products/foam-cartridge-slider
sys.path.insert(0, str(PROD.parent / "cartridge-slider" / "generator"))
import build as S                                                    # noqa: E402  (the cartridge slider's builder)

VERSION = dict(key="v5", drawer="light", title="A wall of boxes with a light foam drawer", version="5.0",
               description="The cartridge slider's v7 box with a light foam drawer, for all six calibers in the modular size "
                           "(the .308 box's width and depth, its height or half of it), 50 rounds each (the .22 LR 100): a "
                           "6.35 mm closed-cell foam pad over the floor and a few posts that carry it. The same dovetail joins it "
                           "to the boxes above, below and beside it and a seat lock clicks it in place; the drawer clicks shut "
                           "and locks itself, a sealing front closes the sleeve's mouth with a foam strip, and the silica "
                           "cassette rides behind the drawer.")


def main():
    S.write_config(PROD, VERSION, {
        "title": "Foam cartridge slider",
        "description": "A sealed box for 50 rounds in six calibers that builds into a wall: the cartridge slider's sleeve, "
                       "locking drawer and sealing front, with a drop-in 6.35 mm closed-cell foam pad. Under the pad only the floor and a few posts that carry it: the "
                       "rounds stand on the floor and the foam holds them upright.",
        "variants": {"insert": "Foam drawer"},
        "unit": "Box"})


if __name__ == "__main__":
    main()
