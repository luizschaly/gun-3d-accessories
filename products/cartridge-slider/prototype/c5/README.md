# C5 · Five looks for the v7 box

Five visual treatments for the cartridge slider, each on a 9mm Luger (half-height) and a .308 Winchester (full-height)
box. Open them in the viewer under **Prototypes**; each has a Front, a Shut and a Wall view.

| | Look | Front | Sleeve sides |
|---|---|---|---|
| A | Stencil | frame, stencilled caliber and count, braced crate panel | framed panels |
| B | Headstamp | cartridge head emblem with stamped caliber, serif caliber, big count | rivet dots and a line |
| C | Hex field | hexagon tiling, hex-ended name plate, coloured outer cells | hex band |
| D | Band | big caliber and count, rule, full name and ROUNDS small | one colour line |
| E | Chevron | hazard stripes at the ends, caliber in the middle, arrows at the pull | diagonal grip grooves |

Built by `generator/build_looks.py`; it takes v7's sleeve and sealing front and only cuts them: 0.6 mm in the face for
the second colour, 0.4 mm for tonal texture, 0.4–0.6 mm in the sleeve's long sides between the joint's rail pieces and
clear of the side joints. `checks.json` records each cut's volume, the parts' weights and that the side cuts stay 1 mm
clear of the joint and the seat lock. Nothing is printed; see `prototype.json` for the limits.

To make one the product, move its face and side functions into `slider.py`'s `face()` and `sleeve()`, rebuild, and
re-slice the sleeve, sealing front and fit test.
