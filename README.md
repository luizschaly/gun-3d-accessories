# Gun 3D accessories

**[Open the 3D viewer →](https://luizschaly.github.io/gun-3d-accessories/viewer.html)** (always shows the latest models on `main`; [how to use it](docs/viewer.md))

3D-printable storage and display accessories, each product in its own folder with its models, notes and the code that
builds them. The viewer shows any of them: pick the product in the menu at the top left.

The repository was called `cartridge-inserts` until December 2026. GitHub forwards the old repository links, but not the
old viewer address (`luizschaly.github.io/cartridge-inserts/…`): use the one above.

| Product | What it is | Folder |
|---|---|---|
| **Cartridge inserts** (v10) | Stackable storage trays for 9mm Luger, .45 ACP, .38 TPC, .357 Magnum, .22 LR and .308 Win in a 90 × 255 mm box; each layer carries the next on a silica gel cassette in the middle and light rail columns at the ends, and every tray also comes split in two halves for 180 mm print beds. Two variants: the **foam deck** (drop-in closed-cell foam pads with cut files and tighter holes; nothing under the pads but the floor and a few posts; the default) and the **standard** tray with hexagonal holes | [`products/cartridge-inserts/`](products/cartridge-inserts/) |
| **Cartridge slider** (v11) | A modular, sealed 50-round box (100 .22 LR) for the same six calibers that builds into a wall, every one the .308 box's width and depth and its full or half height: one low dovetail on all four faces joins it to the boxes above, below and beside it, and a seat lock clicks it in place; a drawer runs on floor rails, clicks shut, locks itself and stops on soft bumpers when open, all from the front; a base keeps a box on its own from tipping over and a small key locks it there, or to the box below; a sealing front with a sponge strip closes it; the silica cassette rides on the drawer. Two drawers: the **standard** drawer with hexagonal holes, and a light **foam** drawer with a drop-in foam pad | [`products/cartridge-slider/`](products/cartridge-slider/) |
| **Cartridge sorter** (a design, nothing to print so far) | Pour in a mixed handful of fired, empty cases, turn a crank, and they drop into six trays by caliber: a step lifts them out of a hopper, two rollers let each one fall where its rim fits, and a height wheel tells 9mm from .38 TPC. Tested in a physics simulation only; the viewer's **Simulate** page [plays the recorded pours](https://luizschaly.github.io/gun-3d-accessories/viewer.html#cartridge-sorter), misses included | [`products/cartridge-sorter/`](products/cartridge-sorter/) |

The foam inserts and the foam slider used to be products of their own; their old viewer links open the foam variant.

**Printing.** Start with the [calibration plate](calibration/): one print that checks every fit at three clearances.
Then each caliber has print-ready 3MF projects for PrusaSlicer next to its STL files (`<caliber>_print-*.3mf`): one per
print, the parts laid out in their print pose with their brims and, for the lids, the colour change; the viewer goes through
them one by one on its **Build it** page. They use your own printer and filament profiles.

## What's here

```
products.json             the products (the viewer's product menu), and where retired product links go ("moved")
calibers.json             the six calibers: id, name, label, colour, cartridge dimensions, a round's typical weight; every generator reads it
products/<product>/       one folder per product: README.md, config.json, generator/, models/, viewer-meshes/
calibration/              one print that checks every fit (pins, pocket, split joint, drawer, side joint) before a set
viewer.html, viewer/      the 3D viewer (manual: docs/viewer.md; code: viewer/README.md)
tools/build_all.py        rebuilds every product from its generators in order, then the steps below
tools/configpack.py       reads and writes the packed config.json files (templates, variants; see products/README.md)
tools/print_3mf.py        writes the print-ready 3MF projects (one per print) from the STL files
tools/viewer_meshes.py    makes the small copies of the models the viewer downloads
tools/estimates.py        warns when a slicer estimate's file changed (fingerprints in tools/estimates.json)
tools/stamp.py            puts the viewer files' fingerprints in viewer.html, so browsers don't mix old and new ones
tools/strength_test.js    checks the viewer's stress sums against exact answers (node)
tools/carve_test.js       checks the viewer's Editor against volumes worked out by hand (node)
tools/check.py            checks that every file a config.json names exists
assets/                   link preview image and icons
_config.yml               link preview for the GitHub Pages front page
```

[`products/README.md`](products/README.md) explains the config format and how to add a product.

**Only the current version is kept.** Each product has one version, in `products/<product>/models/<version>/`; a new
version replaces it, and older versions and prototypes stay in the repository's history (`git log -- products/<product>`).

**Rebuilding.** `python3 tools/build_all.py` runs every generator in the order they depend on each other (cartridge
inserts, their split halves and the foam deck; the cartridge slider with both drawers; the cartridge sorter's display models; the calibration plate), then
`tools/print_3mf.py`, `tools/viewer_meshes.py`, `tools/estimates.py`,
`tools/stamp.py` and `tools/check.py`. With nothing changed it
leaves `git status` clean (1 to 2 minutes on four cores). The generators need manifold3d, trimesh, numpy, matplotlib and mujoco
(`pip install -r products/cartridge-inserts/generator/requirements.txt`).

**Slicer estimates.** Each print time and filament mass in a config.json was read off PrusaSlicer for one file.
`tools/estimates.json` keeps a fingerprint of that file per estimate; `python3 tools/estimates.py` lists the estimates
whose file has changed since. Slice those again, update the estimate, then `python3 tools/estimates.py --record <key>`.

GitHub also previews any `.stl` in 3D when you click it, and every slicer opens them directly.
