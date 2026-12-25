# Gun 3D accessories

**[Website](https://luizschaly.github.io/gun-3d-accessories/)** and **[3D viewer](https://luizschaly.github.io/gun-3d-accessories/viewer.html)** (they always show the latest models on `main`; [how to use the viewer](docs/viewer.md))

3D-printable storage and display accessories, each product in its own folder with its models, notes and the code that
builds them. The viewer shows any of them: pick the product in the menu beside the logo.

The repository was called `cartridge-inserts` until December 2026. GitHub forwards the old repository links, but not the
old viewer address (`luizschaly.github.io/cartridge-inserts/…`): use the one above.

| Product | What it is | Folder |
|---|---|---|
| **Cartridge inserts** (v10) | Stackable storage trays for 9mm Luger, .45 ACP, .38 TPC, .38 Special, .357 Magnum, .22 LR and .308 Win in a 90 × 255 mm box; each layer carries the next on a silica gel cassette in the middle and light rail columns at the ends, and every tray also comes split in two halves for 180 mm print beds. Two variants: the **foam deck** (drop-in closed-cell foam pads with cut files and tighter holes; nothing under the pads but the floor and a few posts; the default) and the **standard** tray with hexagonal holes | [`products/cartridge-inserts/`](products/cartridge-inserts/) |
| **Cartridge slider** (v11) | A modular, sealed 50-round box (100 .22 LR) for the same seven calibers that builds into a wall, every one the .308 box's width and depth and its full or half height: one low dovetail on all four faces joins it to the boxes above, below and beside it, and a seat lock clicks it in place; a drawer runs on floor rails, clicks shut, locks itself and stops on soft bumpers when open, all from the front; a base keeps a box on its own from tipping over and a small key locks it there, or to the box below; a sealing front with a sponge strip closes it; the silica cassette rides on the drawer. Two drawers: the **standard** drawer with hexagonal holes, and a light **foam** drawer with a drop-in foam pad | [`products/cartridge-slider/`](products/cartridge-slider/) |
| **Cartridge sorter** (v5) | Pour in a handful of fired, empty cases, turn a crank or switch on a motor, and they drop into boxes by caliber: a leaning cup picks them up one at a time, a chute stands them in the pockets of a wheel, and seven blades, each lower than the last, push them out by their height. That tells 9mm from .38 TPC too. Every part fits a 256 × 256 × 256 mm printer. Tested in a physics simulation only, not built yet; the viewer's **Simulate** page [plays the recorded pours](https://luizschaly.github.io/gun-3d-accessories/viewer.html#cartridge-sorter), misses included, and in its **Playground** you [drop cases in yourself](https://luizschaly.github.io/gun-3d-accessories/viewer.html#cartridge-sorter/live) | [`products/cartridge-sorter/`](products/cartridge-sorter/) |

The foam inserts and the foam slider used to be products of their own; their old viewer links open the foam variant.

**Printing.** Start with the [calibration plate](calibration/): one print that checks the fits of the trays and boxes at three clearances.
Then each caliber has print-ready 3MF projects for PrusaSlicer in its product's `models/` folder (`<caliber>_print-*.3mf`): one per
print, the parts laid out in their print pose with their brims and, for the lids, the colour change; the viewer goes through
them one by one on its **Build it** page. They use your own printer and filament profiles.
For another slicer, the parts are STL files in the [releases](https://github.com/luizschaly/gun-3d-accessories/releases): a ZIP per caliber.

## More

- **[Docs](https://luizschaly.github.io/gun-3d-accessories/docs/)**: where to start, and how far to trust it. The same pages are in [`docs/`](docs/) and in the products' folders.
- **[How the repository is laid out, and how to rebuild it](docs/repository.md)**: `python3 tools/build_all.py` builds everything again from the generators.
- **[Products and configs](products/README.md)**: the config format, and how to add a product.
