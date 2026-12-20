# Prototypes

Design iterations of the cartridge slider. Each iteration gets its own folder (`c3/`, `c4/` …) and shows up in the
viewer under **Prototypes** by itself.

- **C4: lock and front service** (9mm Luger and .308 Winchester, in development): C3-B's snap lock and C3-D's front
  service on one box, in a half-height and a full-height caliber, with the joint checked in walls of real boxes of both
  heights. See [`c4/README.md`](c4/README.md).

- **C3: a wall of boxes** (9mm Luger, in development): one low dovetail joint on all four faces (a box slides on from
  the front onto the box below and the box to its left), and five drawers that hold shut and open from the front only,
  nothing at the sides: A centre click, B snap lock, C stay-open, D front service (the silica cassette rides on the
  drawer), E wide pull. See [`c3/README.md`](c3/README.md).

- **C2: sealed slider** (9mm Luger): a sealing front locked onto the drawer that seals the sleeve's open end, so the
  silica cassette dries a closed box. A: foam strip seal, B: TPU wipers. A is the product's design (v5); C2 is in the
  repository's history:
  [`0bf1bb3`](https://github.com/luizschaly/gun-3d-accessories/tree/0bf1bb3/products/cartridge-slider/prototype/c2).

- **C1: sleeve and drawer, five ways** (9mm Luger): matchbox, click drawer, stop drawer, locking stack, foam drawer. D
  (locking stack) was chosen and is the product's design; the foam drawer became the foam cartridge slider. C1 is in the
  repository's history:
  [`a538232`](https://github.com/luizschaly/gun-3d-accessories/tree/a538232/products/cartridge-slider/prototype/c1).

The folder layout, `prototype.json` and `model.json` work as in the cartridge inserts; see
[`../../cartridge-inserts/prototype/README.md`](../../cartridge-inserts/prototype/README.md). One addition: a view item
with `"stand": true` is stored standing on its end, the way it prints, and the viewer lays it down (its top end to the
front, y = 0, z = 0) before moving it by `at`. Folders starting with `_` hold files the models use and are not listed
as models.
