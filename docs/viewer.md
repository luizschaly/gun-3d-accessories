# The 3D viewer

`viewer.html` has its own renderer: no install, no build step, and one library, the physics engine behind
[Try it](#try-it-trays-and-sliders), loaded only there. It needs a browser with WebGL 2. Its code is in [`viewer/`](../viewer/) (see
[`viewer/README.md`](../viewer/README.md)). It shows the models of every product.

- **Online:** https://luizschaly.github.io/gun-3d-accessories/viewer.html, published by GitHub Pages from `main` a minute
  or two after every push.
- **Locally:** run `python3 -m http.server` in the repository and open http://localhost:8000/viewer.html, or
  double-click `viewer.html` and use **Open a folder…** to pick the repository folder (nothing is uploaded).

## Controls

The model fills the window. Drag to turn it, Shift-drag (or the right button) to move it, scroll to zoom
towards the pointer. It stands on a floor whose grid says how big its squares are (1, 10 or 100 mm, by the zoom). The **cube** in the
corner shows which way you look: click a side to look from there.

Keys: **1** front, **2** top, **3** right, **5** back, **6** left, **7** bottom, **0** the first angle, **F** fit, **M** measure,
**X** section, **G** grid.

- **Top bar.** The first button is the menu: the **product**, and opening a folder. Beside it, **Models** shows the
  product's current version, **Playground** builds with the sliders, **Try it** lets you handle the trays and boxes, **Simulate** plays the sorter's
  test pours, and **Prototypes** shows the design iterations. On
  the right: copy a link to this view, and hide or show the side panel.
- **Bottom.** The cartridges, drawn to one scale, pick the caliber. Next to them: the variant (the inserts' foam deck,
  the default, or standard tray; the slider's standard or foam drawer), how many layers or boxes, and **Rounds**, which
  fills the holes.
- **Side panel.** **Details** has the figures and facts (a long one unfolds), **Print** the 3MF projects to download, and
  **Plan** the parts, filament, time, foam and silica for a number of rounds, with optional prices.
- **Tools**, on the left:
  - **Animate** plays how a model goes together, step by step with a caption: the trays layer by layer (split halves
    joined, foam pads, rounds, cassettes, lids and the other supports dropping in, the next layer on top) and the sliders
    locking, opening, sealing, changing the silica and joining a wall (with the foam drawer, the pad going in). For
    prototypes it plays what their model files define, listed under **Animations** in the view menu. Moving parts glow
    orange, arrows show where to push, pull or press, and parts in the way turn see-through. The view follows each step
    until you move it yourself. Pause (space), pick a step (the bars), change the speed or close it (Esc).
  - **Section** cuts the models across, along or level, at the position you drag to; the button in its corner keeps the
    other side.
  - **Measure**: click two points on the models for the distance between them and its x, y and z parts (a point near a
    corner snaps to it, and is drawn as a square; Esc clears).
  - **View options**: the style: **Standard** (edges drawn), **Realistic** (plastic with its printed layers, metal rounds) or **By part**
    (each part in its own colour); **See-through**; and the **Floor grid**. The style and the grid are remembered. Below them, the inserts' supports and **Split in half**; on the sliders **Drawer open** pulls the top drawer
    out, **Taken apart** separates the top box and **Side by side** joins the boxes in a row. **Two-colour labels** shows
    the engraved labels in a second colour, as printed with a filament change. When a product has more than one version,
    the version and the one to compare with are here too.
  - **Fit the view** goes back to the first angle; so does a double-click.

Comparing (two versions, or a prototype with another or with the product) shows both side by side with one camera.

## Playground (the sliders)

Build with the boxes. Pick a caliber and a drawer, then click a tile or a box: the new box goes on top of that
column (a box's top), in the next column (its side) or behind it, turned back to back (its back). **Remove** takes a box
away and the ones above it come down; **Drawer** opens or shuts one. Any calibers and drawers mix, since every box is the
same module. The panel counts the boxes, rounds, overall size, print time, filament, foam and silica.

**Shelf** (width × depth × height inside, mm) says whether the layout fits, makes the boxes past it glow, and counts
how many boxes of the picked caliber a shelf takes. Undo (Ctrl+Z) and
clear are next to the tools; the view options have **Bases and keys** (a base under every column and a key under every
box, on unless you switch it off) and **Rounds in the drawers**.

The build is kept in the address, so a link shares it:
[`#cartridge-slider/playground/0,0=308-win;1,0=9mm-luger+22-lr~foam`](https://luizschaly.github.io/gun-3d-accessories/viewer.html#cartridge-slider/playground/0,0=308-win;1,0=9mm-luger+22-lr~foam).
Each column is `x,y=` (`y` 0 front row, 1 the row behind) and its boxes bottom to top, joined by `+`; `~foam` marks a
box with the foam drawer and `*` an open drawer. Flags after the next `/`, comma separated: `r` (rounds shown), `nobase` (no bases and keys),
`s:<w>x<d>x<h>` (the shelf), `c:<caliber>` (the picked caliber), `v:foam` (the drawer the next box gets). The default
build is `playground.default` in the slider's `config.json`.

## Try it (trays and sliders)

The trays or boxes as loose things on a table, with their real weights, worked out live by [MuJoCo](https://mujoco.org), the
physics engine the sorter was tested with.

- **Drag a part** to pick it up: it hangs from the point you took, and flies on if you let go while moving. The line shows the pull in
  newtons. Drag a slider's front to open the drawer. Drag beside the model to turn the view.
- **Below:** **Open the drawer** (the top one), **Base** (stands the boxes on the printed base), **Drop it** (from 10 cm) and
  **Put everything back** (R); the caliber, variant, layers and rounds are chosen as on Models.
- **Side panel:** the tilt, how far the drawer is out, and how far the weight is behind the front of the foot: below zero, the box
  leans forward. Under it, what everything weighs.

What it is made of: the sliders' weights are the slicer's grams, the trays' come from their models' volume; the silica gel is the
amount the cassette takes, and a round weighs a typical figure (`round_g` in `calibers.json`). Each part's centre of weight comes from its own mesh.
What it leaves out: things bump into each other as plain boxes; plastic doesn't bend; rounds stay in their holes; a stack of
boxes is one piece, held by its rails and keys; the drawer's click is the design's estimate and all friction is assumed (0.35 on the
table, 0.8 under the base's rubber feet, 0.3 for the drawer); the sponge strip's drag is left out. A slow device plays it in slow motion.

Its address is `#<product>/try/<caliber>/<variant>/<layers>/<flags>`, with the flags `r<n>` (rounds) and `base`:
[`#cartridge-slider/try/308-win/insert/2/r50,base`](https://luizschaly.github.io/gun-3d-accessories/viewer.html#cartridge-slider/try/308-win/insert/2/r50,base).

## Simulate (the sorter)

Plays eight pours of the cartridge sorter's physics test: 30 empty cases each, five per caliber, in their calibers' colours.
They are recordings of the test, all the scored ones, including what went wrong. The sorter opens on this page.

- **Below:** a mark under each caliber fills in when a case lands in its tray; a stray from another caliber adds one in its own
  colour. Click a caliber to see only its cases. The time line has a tick for every landing (tall: a stray): drag it,
  pause (space), change the speed, or go to the **next pour**.
- **Click a case** to follow it (Esc lets go).
- **Side panel:** the count so far, close-ups of the hopper, rollers, wheel and slot, and **What went wrong**: click a line to
  watch it happen. Below it, all the pours with their scores.
- **Models** shows the machine standing still, with the way one case of the chosen caliber took through it.

Its address is `#cartridge-sorter/simulate/<pour>/<seconds>/<view>/<caliber>`, all but the pour optional:
[`#cartridge-sorter/simulate/1/48/hopper`](https://luizschaly.github.io/gun-3d-accessories/viewer.html#cartridge-sorter/simulate/1/48/hopper).
With a time it waits there, paused.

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

Everything sits in one sheet at the bottom. At rest it shows the calibers and the variant; drag it up, or tap its top
line, for the rounds and the panels. The tools are in a row above it, and the button at the top left also holds
**Models**, **Playground**, **Try it**, **Simulate** and **Prototypes**. One finger turns the model, two zoom and move it, a double-tap resets the
view. A phone held sideways has the sheet as a panel on the right. Comparing puts one model above the other in portrait.

## Small downloads

The viewer loads small copies of the models from each product's `viewer-meshes/` folder, about 15 times smaller than
the STL files (a 9mm tray: 0.44 MB instead of 6.5 MB) with the same triangles, positions rounded to 0.004 mm. They are
made by `python3 tools/viewer_meshes.py`, which only redoes the STL files that changed; run it after adding or changing
any STL. When a small copy is missing, the viewer loads the STL. The STL files are the ones to print.

A link to the viewer or the site shows `assets/preview.png` in chat apps and social sites.
