#!/usr/bin/env python3
"""The outlines of the letters that Custom size cuts into its parts, in the font of the generators: python3 tools/letters.py writes viewer/letters.js.

LETTERS: {cap: how high a capital is, glyphs: {character: {wide: how far on the next one starts, loops: [[x, y, x, y, ...], ...]}}}, lines only; a point is inside where an odd
number of loops is around it. What the names and labels of calibers.json have beside the usual characters is in it too.
"""
import json
import string
import sys
from pathlib import Path

from matplotlib.font_manager import FontProperties
from matplotlib.path import Path as Outline
from matplotlib.textpath import TextPath, TextToPath

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "tools"))
import ammo                                                          # noqa: E402

FONT = FontProperties(family="DejaVu Sans Mono", weight="bold", size=1.0)      # FONT in products/cartridge-inserts/generator/geometry.py
USUAL = string.ascii_uppercase + string.ascii_lowercase + string.digits + " .-/&×·"
CAP, STEPS = 500, 3                                                  # whole numbers are fine enough: 0.016 mm at 8 mm; lines to a curve


def loops(char, scale):
    """A character's outlines, its curves as lines, each corner once."""
    out = []
    if char.isspace():
        return out
    for points, code in TextPath((0, 0), char, size=1.0, prop=FONT).iter_segments(curves=True):
        end = points[-2:]
        if code == Outline.MOVETO:
            out.append([tuple(end)])
        elif code == Outline.LINETO:
            out[-1].append(tuple(end))
        elif code == Outline.CURVE3:
            (x0, y0), (x1, y1, x2, y2) = out[-1][-1], points
            for t in (i / STEPS for i in range(1, STEPS + 1)):
                out[-1].append(tuple((1 - t) ** 2 * a + 2 * t * (1 - t) * b + t ** 2 * c for a, b, c in ((x0, x1, x2), (y0, y1, y2))))
        elif code != Outline.CLOSEPOLY:
            raise ValueError(f"{char}: a kind of curve this doesn't know, {code}")
    whole = [[(round(x * scale), round(y * scale)) for x, y in loop] for loop in out]
    return [flat for loop in whole if len(flat := [v for i, p in enumerate(loop) if p != loop[i - 1] for v in p]) >= 6]


def letters():
    scale = CAP / TextPath((0, 0), "H", size=1.0, prop=FONT).get_extents().height
    named = "".join(c["name"] + c["label"] for c in ammo.load().values())
    wide = {c: round(TextToPath().get_text_width_height_descent(c, FONT, ismath=False)[0] * scale) for c in sorted({*USUAL, *named})}
    return {"cap": CAP, "glyphs": {c: {"wide": w, "loops": loops(c, scale)} for c, w in wide.items()}}


def main():
    data = letters()
    lines = ",\n".join(f"  {json.dumps(c, ensure_ascii=False)}: {json.dumps(g, separators=(',', ':'))}" for c, g in data["glyphs"].items())
    text = ('"use strict";\n// Written by tools/letters.py: the outlines of the letters that Custom size cuts into its parts (make.js), from DejaVu Sans Mono Bold. See there for what is what\n'
            f'const LETTERS = {{ cap: {data["cap"]}, glyphs: {{\n{lines}\n}} }};\nif (typeof module !== "undefined") module.exports = LETTERS;\n')
    path = ROOT / "viewer" / "letters.js"
    path.write_text(text, encoding="utf-8")
    print(f"{path.relative_to(ROOT)}: {len(data['glyphs'])} characters, {len(text.encode()) / 1024:.1f} KB")


if __name__ == "__main__":
    main()
