# The 3D viewer

`viewer.html` has its own renderer: no libraries, no install, no build step. Its code is in [`viewer/`](../viewer/) (see
[`viewer/README.md`](../viewer/README.md)). It shows the models of every product.

- **Online:** https://luizschaly.github.io/gun-3d-accessories/viewer.html, published by GitHub Pages from `main` a minute
  or two after every push.
- **Locally:** run `python3 -m http.server` in the repository and open http://localhost:8000/viewer.html, or
  double-click `viewer.html` and use **Open folder…** to pick the repository folder (nothing is uploaded).

## Controls

- The top-left menu picks the **product**. **Current models** shows its current version, **Prototypes** its design
  iterations when there are any.
- The **variant** menu picks the tray or drawer: the cartridge inserts' foam deck (the default) or standard tray, the
  slider's standard or foam drawer.
- **Compare with …** (when a product has more than one version, or between prototypes) shows two side by side with one
  camera. **Section** cuts the models.
- **⟷ Measure**: click two points on the models for the distance between them and its x, y and z parts (a point near a
  corner snaps to it; Esc clears).
- **Two-colour labels** shows the engraved labels in a second colour, as printed with a filament change.
- On the sliders, **Drawer open** pulls the top drawer out, **Exploded** takes the top box apart and **Side by side**
  joins the boxes in a row.
- **Print planner**: parts, filament, time, foam and silica for a number of rounds, with optional prices.
- **▶ Animate** plays how a model goes together, step by step with a caption: the trays layer by layer (split halves
  joined, foam pads, rounds, cassettes, lids and the other supports dropping in, the next layer on top) and the sliders
  locking, opening, sealing, changing the silica and joining a wall (with the foam drawer, the pad going in). For
  prototypes it plays what their model files define, listed under **Animations** in the view menu. Moving parts glow
  orange, arrows show where to push, pull or press, and parts in the way turn see-through. Pause, step (the dots),
  change the speed or close it (Esc).

## Playground (the sliders)

Build with the boxes. Pick a caliber and a drawer, then click a grey tile or a box: the new box goes on top of that
column (a box's top), in the next column (its side) or behind it, turned back to back (its back). **Remove** takes a box
away and the ones above it come down; **Drawer** opens or shuts one. Any calibers and drawers mix, since every box is the
same module. The panel counts the boxes, rounds, overall size, print time, filament, foam and silica.

**Shelf** (width × depth × height inside, mm) says whether the layout fits, makes the boxes past it glow, and counts
how many boxes of the picked caliber a shelf takes. **Bases & keys** (a base under every column and a key under every box, on unless you untick it), **Undo** (Ctrl+Z), **Clear** and **Rounds** (fill every drawer).

The build is kept in the address, so a link shares it:
[`#cartridge-slider/playground/0,0=308-win;1,0=9mm-luger+22-lr~foam`](https://luizschaly.github.io/gun-3d-accessories/viewer.html#cartridge-slider/playground/0,0=308-win;1,0=9mm-luger+22-lr~foam).
Each column is `x,y=` (`y` 0 front row, 1 the row behind) and its boxes bottom to top, joined by `+`; `~foam` marks a
box with the foam drawer and `*` an open drawer. Flags after the next `/`, comma separated: `r` (rounds shown), `nobase` (no bases and keys),
`s:<w>x<d>x<h>` (the shelf), `c:<caliber>` (the picked caliber), `v:foam` (the drawer the next box gets). The default
build is `playground.default` in the slider's `config.json`.

## Addresses

The view is kept in the address, starting with the product:
[`#cartridge-inserts/v10/308-win/foam/2`](https://luizschaly.github.io/gun-3d-accessories/viewer.html#cartridge-inserts/v10/308-win/foam/2)
is `#<product>/<version>/<caliber>/<variant>/<layers>/<flags>[/<compare version>]`. A product's README lists its
flags.

Old links keep working:

- without a product (`#v8/…`, made before the product menu): the cartridge inserts;
- `#foam-cartridge-inserts/…` and `#foam-cartridge-slider/…` (the foam products before they became variants): the
  same view with the foam variant (`moved` in `products.json`);
- a version that is gone: the current one.

## Phones and tablets

The top bar shows the product's models (swipe sideways) and a ⟲ reset button; ☰ opens the other controls, the product
menu included. Tap the bar at the bottom for the details. One finger rotates, two fingers zoom and pan, a double-tap
resets the view. **Compare with …** stacks the two models top and bottom in portrait.

## Small downloads

The viewer loads small copies of the models from each product's `viewer-meshes/` folder, about 15 times smaller than
the STL files (a 9mm tray: 0.44 MB instead of 6.5 MB) with the same triangles, positions rounded to 0.004 mm. They are
made by `python3 tools/viewer_meshes.py`, which only redoes the STL files that changed; run it after adding or changing
any STL. When a small copy is missing, the viewer loads the STL. The STL files are the ones to print.

A link to the viewer or the site shows `assets/preview.png` in chat apps and social sites.
