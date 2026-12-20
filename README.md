# Gun 3D accessories

**[Open the 3D viewer →](https://luizschaly.github.io/gun-3d-accessories/viewer.html)** (always shows the latest models on `main`)

3D-printable storage and display accessories, each product in its own folder with its models, notes and the code that
builds them. The viewer shows any of them: pick the product in the top-left menu.

The repository was called `cartridge-inserts` until December 2026. GitHub forwards the old repository links, but not the
old viewer address (`luizschaly.github.io/cartridge-inserts/…`): use the one above.

| Product | What it is | Folder |
|---|---|---|
| **Foam cartridge inserts** (v4, main) | Stackable storage trays for 9mm Luger, .45 ACP, .38 TPC, .357 Magnum, .22 LR and .308 Win in a 90 × 255 mm box: a foam deck with tighter holes (drop-in closed-cell foam pads with cut files; nothing under the pads but the floor and a few posts); each layer carries the next on a silica gel cassette in the middle and light rail columns at the ends. Every tray also comes split in two halves for 180 mm print beds. The viewer opens it first | [`products/foam-cartridge-inserts/`](products/foam-cartridge-inserts/) |
| **Cartridge inserts** (v10) | The same trays without foam, with the same silica cassette and rail columns, also split in two halves for 180 mm beds; the base the foam inserts are built from | [`products/cartridge-inserts/`](products/cartridge-inserts/) |
| **Cartridge slider** (v7) | A modular, sealed 50-round box (100 .22 LR) for the same six calibers that builds into a wall, every one the .308 box's width and depth and its full or half height: one low dovetail on all four faces joins it to the boxes above, below and beside it, and a seat lock clicks it in place; a drawer with our hexagonal holes runs on floor rails, clicks shut and locks itself, all from the front; a sealing front with a foam strip closes it; the silica cassette rides on the drawer | [`products/cartridge-slider/`](products/cartridge-slider/) |
| **Foam cartridge slider** (v5) | The cartridge slider with a light foam drawer, six calibers: a drop-in closed-cell foam pad over the drawer floor holds the 50 rounds upright; the same wall joint, seat lock, lock, sealing front and silica cassette on the drawer | [`products/foam-cartridge-slider/`](products/foam-cartridge-slider/) |

**Printing.** Start with the [calibration plate](calibration/): one print that checks every fit at three clearances.
Then each caliber has print-ready 3MF projects for PrusaSlicer next to its STL files (`<caliber>_print-*.3mf`): one per
print, the parts laid out in their print pose with their brims and, for the lids, the colour change; the viewer links
them under **Print files**. They use your own printer and filament profiles.

## What's here

```
products.json                     the list of products: id, name, folder (the viewer's product menu)
products/<product>/               one folder per product: README.md, config.json, models/, prototype/, its own code
calibration/                      one print that checks every fit (pins, pocket, split joint, drawer, side joint) before a set
viewer.html                       3D viewer for every product
tools/viewer_meshes.py            makes the small copies of the models the viewer downloads
tools/dedupe.py                   stores each identical file once (see below); --check lists missing files
tools/build_all.py                rebuilds every product from its generators in order, then the steps below
tools/estimates.py                warns when a slicer estimate's file changed (fingerprints in tools/estimates.json)
tools/print_3mf.py                writes the print-ready 3MF projects (one per print) from the STL files
assets/                           link preview image and icons
_config.yml                       link preview for the GitHub Pages front page
```

[`products/README.md`](products/README.md) explains how to add a product.

**Only the current version is kept.** Each product has one version, in `products/<product>/models/<version>/`; a new
version replaces it, and older versions and prototypes stay in the repository's history (`git log -- products/<product>`).

**Each file is stored once.** When several products use a byte-identical STL or SVG file, one copy is kept (in this
order: cartridge inserts, cartridge slider, foam cartridge inserts, foam cartridge slider) and every config.json points
at it, sometimes in another product's folder (`../cartridge-inserts/models/v10/…`): the foam inserts use the cartridge
inserts' cassettes and rail columns, the foam slider the cartridge slider's sleeve, sealing front and cassette. Look up a product's
files in its config.json, or download them from the viewer. `python3 tools/dedupe.py` runs after the generators (they
write every file again).

**Rebuilding.** `python3 tools/build_all.py` runs every generator in the order they depend on each other (cartridge
inserts and their split halves; foam inserts; cartridge slider; foam slider; the calibration plate), then
`tools/print_3mf.py`, `tools/dedupe.py`, `tools/viewer_meshes.py`, `tools/estimates.py` and `tools/dedupe.py --check`.
With nothing changed it leaves `git status` clean (2.5 min here). The generators need manifold3d, trimesh, numpy and matplotlib.

**Slicer estimates.** Each print time and filament mass in a config.json was read off PrusaSlicer for one file.
`tools/estimates.json` keeps a fingerprint of that file per estimate; `python3 tools/estimates.py` lists the estimates
whose file has changed since. Slice those again, update the estimate, then `python3 tools/estimates.py --record <key>`.

## Viewer

`viewer.html` is a single file with its own renderer: no libraries, no install. It shows the models of every product.

- **Online:** https://luizschaly.github.io/gun-3d-accessories/viewer.html, published by GitHub Pages from `main` a minute
  or two after every push.
- **Locally:** run `python3 -m http.server` in this folder and open http://localhost:8000/viewer.html, or double-click
  `viewer.html` and use **Open folder…** to pick this folder (nothing is uploaded).
- The top-left menu picks the **product**. **Current models** shows its current version, **Prototypes** its design
  iterations when there are any. **Compare with …** (when a product has more than one version, or between prototypes)
  shows two side by side with one camera; **Section** cuts the models. **⟷ Measure**: click two points on the models
  for the distance between them and its x, y and z parts (a point near a corner snaps to it; Esc clears).
  **Two-colour labels** shows the engraved labels in a second colour, as printed with a filament change. On the sliders, **Drawer open** pulls the top
  drawer out, **Exploded** takes the top box apart and **Side by side** joins the boxes in a row.
- **Playground** (the sliders): build with the boxes. Pick a caliber and click a grey tile or a box. The new box goes
  on top of that column (a box's top), in the next column (its side) or behind it, turned back to back (its back).
  **Remove** takes a box away and the ones above it come down; **Drawer** opens or shuts one. Any calibers mix, since every box is
  the same module. The panel counts the boxes, rounds, overall size, print time, filament, foam strip and silica.
  **Shelf** (width × depth × height inside, mm) says
  whether the layout fits, makes the boxes past it glow, and counts how many boxes of the picked caliber a shelf takes.
  **Undo** (Ctrl+Z), **Clear** and **Rounds** (fill every drawer). The build is kept in the address, so a link shares it:
  [`#cartridge-slider/playground/0,0=308-win;1,0=9mm-luger+22-lr`](https://luizschaly.github.io/gun-3d-accessories/viewer.html#cartridge-slider/playground/0,0=308-win;1,0=9mm-luger+22-lr).
- The view is kept in the address, starting with the product:
  [`#cartridge-inserts/v10/308-win/insert/2`](https://luizschaly.github.io/gun-3d-accessories/viewer.html#cartridge-inserts/v10/308-win/insert/2).
  Older links without the product (`#v8/…`) still open the cartridge inserts; a version that is gone opens the current one.
  A product's README lists what else its address can hold.
- **On a phone or tablet:** the top bar shows the product's models (swipe sideways) and a ⟲ reset button; ☰ opens the
  other controls, the product menu included. Tap the bar at the bottom for the details. One finger rotates, two fingers
  zoom and pan, a double-tap resets the view. **Compare with …** stacks the two models top and bottom in portrait.
- **Animations:** **▶ Animate** plays how a model goes together, step by step with a caption: for the current
  models, the trays layer by layer (split halves joined, foam pads, rounds, cassettes, lids and the other supports dropping in, the next
  layer stacked on top) and the sliders locking, opening, sealing, changing the silica and joining a wall (with a foam drawer, the pad going in); for prototypes, what their model files define, listed under **Animations** in the view menu. Moving parts glow orange,
  arrows show where to push, pull or press, and parts in the way turn see-through. Pause, step (the dots), change the
  speed or close it (Esc).
- **Small downloads:** the viewer loads small copies of the models from each product's `viewer-meshes/` folder, about
  15 times smaller than the STL files (a 9mm tray: 0.44 MB instead of 6.5 MB) with the same triangles, positions
  rounded to 0.004 mm. They are made by `python3 tools/viewer_meshes.py`, which only redoes the STL files that changed;
  run it after adding or changing any STL. When a small copy is missing, the viewer loads the STL. The STL files are the
  ones to print.
- **Link previews:** a link to the viewer or the site shows `assets/preview.png` in chat apps and social sites.

GitHub also previews any `.stl` in 3D when you click it, and every slicer opens them directly.
