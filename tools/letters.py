#!/usr/bin/env python3
"""The outlines of the letters that Custom size cuts into its parts, in the fonts of the generators: python3 tools/letters.py writes viewer/letters.js.

LETTERS: {cap: how high a capital is, glyphs: {character: {wide: how far on the next one starts, loops: [[x, y, x, y, ...], ...]}}, cards: {type: glyphs}}, lines only; widths to a tenth, for they add up. A point is inside where an odd
number of loops is around it. What the names and labels of calibers.json have beside the usual characters is in it too.
The glyphs are for the tray, the can and the foam's sheet. The cards are the slider's (its front.py): "small" and "tall" for the name on a knob front's card, "rounds" for the small line on it, "pull" for the
name on a pull front's card. Of those only what a card can say: a label in capitals, or a number and "rounds".
"""
import json
import string
import sys
from pathlib import Path

from matplotlib.font_manager import FontProperties, findfont, get_font
from matplotlib.textpath import TextPath, TextToPath

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "tools"))
sys.path.insert(0, str(ROOT / "products" / "cartridge-slider" / "generator"))
import ammo                                                          # noqa: E402
import front as F                                                    # noqa: E402  (the slider's: which type a card has; it makes the three in its fonts/ known)
import geometry as G                                                 # noqa: E402  (the cartridge inserts': FONT)

CARDS = {"small": F.LABEL["small"][0], "tall": F.LABEL["tall"][0], "rounds": F.ROUNDS[0], "pull": F.FONT}
USUAL = string.ascii_uppercase + string.ascii_lowercase + string.digits + " .-/&×·"
CAP = 4000                                                           # whole numbers are fine enough: 0.002 mm at 8 mm


def font(name):
    """A font as the generators name it, "family:weight"."""
    family, _, weight = name.partition(":")
    return FontProperties(family=family, weight=weight or "normal", size=1.0)


def has(type_, char):
    """Whether the font itself can write it: for what it lacks, matplotlib would take another's."""
    return get_font(type_.get_file() or findfont(type_)).get_char_index(ord(char)) > 0


def loops(char, type_, scale):
    """A character's outlines, its curves as lines, each corner once: the very lines that the generators cut (to_polygons(), as in geometry.py)."""
    if char.isspace():
        return []
    whole = [[(round(x * scale), round(y * scale)) for x, y in loop] for loop in TextPath((0, 0), char, size=1.0, prop=type_).to_polygons()]
    return [flat for loop in whole if len(flat := [v for i, p in enumerate(loop) if p != loop[i - 1] for v in p]) >= 6]


def glyphs(name, chars):
    type_ = font(name)
    scale = CAP / TextPath((0, 0), "H", size=1.0, prop=type_).get_extents().height
    wide = {c: round(TextToPath().get_text_width_height_descent(c, type_, ismath=False)[0] * scale, 1) for c in sorted(set(chars)) if has(type_, c)}
    return {c: {"wide": int(w) if w.is_integer() else w, "loops": loops(c, type_, scale)} for c, w in wide.items()}


def letters():
    table = ammo.load().values()
    labels = "".join(c["label"] for c in table).upper() + string.digits + " ."
    says = {"small": labels, "tall": labels, "rounds": string.digits + " rounds", "pull": labels}
    return {"cap": CAP, "glyphs": glyphs(G.FONT, USUAL + "".join(c["name"] + c["label"] for c in table)), "cards": {which: glyphs(name, says[which]) for which, name in CARDS.items()}}


def main():
    data = letters()
    table = lambda of, pad: ",\n".join(f"{pad}{json.dumps(c, ensure_ascii=False)}: {json.dumps(g, separators=(',', ':'))}" for c, g in of.items())
    cards = ",\n".join(f"  {which}: {{\n{table(of, '    ')}\n  }}" for which, of in data["cards"].items())
    text = ('"use strict";\n// Written by tools/letters.py: the outlines of the letters that Custom size cuts into its parts (make.js), from DejaVu Sans Mono Bold, and for the drawers\' cards from the slider\'s own types. See there for what is what\n'
            f'const LETTERS = {{ cap: {data["cap"]}, glyphs: {{\n{table(data["glyphs"], "  ")}\n}}, cards: {{\n{cards}\n}} }};\nif (typeof module !== "undefined") module.exports = LETTERS;\n')
    path = ROOT / "viewer" / "letters.js"
    path.write_text(text, encoding="utf-8")
    print(f"{path.relative_to(ROOT)}: {len(data['glyphs'])} characters, {' + '.join(str(len(of)) for of in data['cards'].values())} for cards, {len(text.encode()) / 1024:.1f} KB")


if __name__ == "__main__":
    main()
