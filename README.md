# Gun 3D accessories

**[Website](https://luizschaly.github.io/gun-3d-accessories/)** and **[3D viewer](https://luizschaly.github.io/gun-3d-accessories/viewer.html)** (they always show the latest models on `main`; [how to use the viewer](docs/viewer.md))

3D-printable storage and display accessories, each product in its own folder with its models, notes and the code that
builds them. The viewer shows any of them: pick the product in the menu beside the logo.

The repository was called `cartridge-inserts` until December 2026. GitHub forwards the old repository links, but not the
old viewer address (`luizschaly.github.io/cartridge-inserts/…`): use the one above.

| Product | What it is | Folder |
|---|---|---|
| **Cartridge inserts** (v10) | Stackable storage trays for 9mm Luger, .45 ACP, .38 TPC, .38 Special, .357 Magnum, .22 LR and .308 Win in a 90 × 255 mm box; each layer carries the next on a silica gel cassette in the middle and light rail columns at the ends, and every tray also comes split in two halves for 180 mm print beds. Two variants: the **foam deck** (drop-in closed-cell foam pads with cut files and tighter holes; nothing under the pads but the floor and a few posts; the default) and the **standard** tray with hexagonal holes | [`products/cartridge-inserts/`](products/cartridge-inserts/) |
| **Cartridge slider** (v13) | A wall of frames with drawers for the same seven calibers. Every frame is the same: with its divider it takes two small drawers of 50 rounds each (100 of .22 LR), without it a tall one of 50 (.38 Special, .357 Magnum, .308). Tabs and clips join the frames from the front, each column stands on a base with feet, and a wall tie holds it to the wall; a handle carries two frames. A drawer runs out on two printed runners, behind a **knob front** that locks and seals with a quarter turn or a **pull front** with a hood, and has a card with its caliber's name and a cassette of silica gel. Two drawers: the **standard** one with round holes, and a **foam** one with a drop-in foam pad; the rounds stand in both bullets down | [`products/cartridge-slider/`](products/cartridge-slider/) |
| **Pocket can** (v1) | A small round can for a pocket, for the same seven calibers: 12 rounds (19 of .22 LR) stand in it bullets down, under a flat lid, light grey with a black inlay, that turns shut on three lugs with a click. Cans stack on each other, whichever way they are turned. With a **ring** in the caliber's colour, or **plain**. Prints in PETG without supports, on a 180 mm bed. Not printed yet: every fit, and how hard it clicks, is calculated | [`products/pocket-can/`](products/pocket-can/) |
| **Cartridge sorter** (v7) | Pour in a handful of fired, empty cases, turn a crank or switch on a motor, and they drop into boxes by caliber: a leaning cup picks them up one at a time, a chute stands them in the pockets of a wheel, and seven blades, each lower than the last, push them out by their height. That tells 9mm from .38 TPC too. Every part fits a 256 × 256 × 256 mm printer. Tested in a physics simulation only, not built yet; the viewer's **Simulate** page [plays the recorded pours](https://luizschaly.github.io/gun-3d-accessories/viewer.html#cartridge-sorter), misses included, and in its **Try it** you [drop cases in yourself](https://luizschaly.github.io/gun-3d-accessories/viewer.html#cartridge-sorter/live) | [`products/cartridge-sorter/`](products/cartridge-sorter/) |

The foam inserts and the foam slider used to be products of their own; their old viewer links open the foam variant.

**Printing.** Start with the [calibration plate](calibration/): one print that checks the fits of the trays, the drawers' runners and what joins the frames. The pocket can has a small [test of its lock](products/pocket-can/#print-it) instead.
Then each caliber has print-ready 3MF projects for PrusaSlicer in its product's `models/` folder (`<caliber>_print-*.3mf`; what every slider shares, in `shared/`): one per
print, the parts laid out in their print pose with their brims and colour changes. They use your own printer and filament profiles. Or let the website lay them out for your printer: add products to its
[printing list](https://luizschaly.github.io/gun-3d-accessories/print.html), and its guide goes from what to buy to the last step of putting them together.
For another slicer, the parts are STL files in the [releases](https://github.com/luizschaly/gun-3d-accessories/releases): a ZIP per caliber.

## More

- **[Docs](https://luizschaly.github.io/gun-3d-accessories/docs/)**: where to start, and how far to trust it. The same pages are in [`docs/`](docs/) and in the products' folders.
- **[How the repository is laid out, and how to rebuild it](docs/repository.md)**: `python3 tools/build_all.py` builds everything again from the generators.
- **[Products and configs](products/README.md)**: the config format, and how to add a product.
