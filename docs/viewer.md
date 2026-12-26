# The 3D viewer

`viewer.html` has its own renderer: no install, no build step, and two libraries, each loaded only when it is first needed: the
physics engine behind [Try it](#try-it-trays-and-sliders) and the solid modeller behind the [Editor](#editor). It needs a browser with
WebGL 2. Its code is in [`viewer/`](../viewer/) (see [`viewer/README.md`](../viewer/README.md)). It shows the models of every product.

- **Online:** https://luizschaly.github.io/gun-3d-accessories/viewer.html, published by GitHub Pages from `main` a minute
  or two after every push.
- **Locally:** run `python3 -m http.server` in the repository and open http://localhost:8000/viewer.html, or
  double-click `viewer.html` and use **Open a folder…** to pick the repository folder (nothing is uploaded).

## Controls

The model fills the window. Drag to turn it, Shift-drag (or the right button) to move it, scroll to zoom
towards the pointer. It stands on a floor whose grid says how big its squares are (1, 10 or 100 mm, by the zoom). The **cube** in the
corner shows which way you look: click a side to look from there.

- **Drawers** move by hand: drag a slider's drawer or its front out and in, on the Editor and Try it pages and in the
  playground. **O** moves the top one all the way.
- **Click a part** to pick it: a bar says its name, size and weight, and offers **Edit** (below), **Only this**, **Hide** and **Zoom in**.
- **The bar at the top.** The logo leads to the home page. The name beside it is the menu: the **products**, by category, and opening a folder. Then
  the product's pages: [**Editor**](#editor), [**Try it**](#try-it-trays-and-sliders), [**Build it**](#build-it),
  [**Playground**](#playground-the-sliders) (the sliders), the sorter's own [**Playground**](#playground-the-sorter), and [**Simulate**](#simulate-the-sorter) (the sorter, whose first page is
  called **Model**). At the right: the search, **copy a link** to this view, the side panel (**P**), and **Files**, what to print for the one you see.
- **Search** (Ctrl K, or **/**) finds everything by name: the tools, pages, products, calibers and styles of the viewer, and the parts
  of these docs. The arrow keys and Enter pick one.
- **Tools**, at the left:
  - **Take it apart** (**E**): a slider pulls the parts away from each other.
  - **Section** (**X**) cuts the models across, along or level, at the position you drag to, and can keep the other side.
  - **Measure** (**M**): click two points on the models for the distance between them and its x, y and z parts (a point near a
    corner snaps to it, and is drawn as a square; Esc clears).
  - **The first view again** (**0**); so does a double-click beside the model.
  - **View options** (**V**): the style: **Standard** (edges drawn), **Realistic** (plastic with its printed layers, metal rounds) or **By part**
    (each part in its own colour); **Edges**, **See-through** and the **Floor grid**; **Two-colour labels** (the engraved labels in a
    second colour, as printed with a filament change); **Side by side** (the sliders in a row instead of a stack) and **Split in half**
    (the trays). The style, the edges and the grid are remembered. The list of **Keys** is here too.
- **The dock**, at the bottom: the cartridges, drawn to one scale, pick the caliber. Beside them is what a page does: drop the box, go
  through the steps, add or remove boxes. The box you choose stays the same from page to page; its load, step and view stay with the page.
- **The side panel**, at the right. First the choices: the variant (the inserts' foam deck, the default, or standard tray; the slider's
  standard or foam drawer), how many trays or boxes, and **Rounds**, which fills the holes. Then **Details**, the figures and facts (a long
  one unfolds), and **Parts**, every part with its weight and an eye to hide it, and the total weight and size. A part lights up on
  the model while the pointer is on its line.

## Editor

The first page. Pick a part of a tray or a box and press **Edit** (or **C**): the side panel makes way for five tools.

- **Pull a face**: click a flat face, then drag the arrow out to add material or in to take it away.
- **Hole** and **Pocket** cut, **Block** and **Post** add: click where it goes, then drag its dots, or type the numbers under the
  tools: its size, depth or height, place and turn. A hole starts as deep as the wall it is put in.
- The side panel lists the changes (click one to change it again, or take it away), the part's new weight, and **Download STL**.
  Undo and redo are in the bar over the part (Ctrl+Z, Ctrl+Y); **Done** or Esc leaves.

The shapes are worked out exactly, by [Manifold](https://github.com/elalish/manifold), the library the generators use too. A changed part is changed on
every page: Try it weighs it, Build it prints it and the playground builds with it and loads it. The changes last as long as the
page is open, and a link carries them.

What it doesn't do: rounded edges and chamfers; moving a caliber's holes or resizing a box (those are the generators' parameters, and
the parts would no longer fit each other); parts that aren't printed (foam, sponge) and the rounds. A whole tray and its two halves
are separate models, so a change to one isn't in the other. The 3MF files and the slicer's times never have your changes: slice the STL. Rails, clicks, pins and lids only fit where you leave them as they are; the
page tells you when a part has come loose in pieces, not whether it still fits.

## Build it

From the shopping list to the finished tray or box, a step at a time.

1. **Get the material**: filament by kind, sponge strip or foam, silica gel, for the rounds set on the **Plan** page. **Copy the list** puts it on the clipboard.
2. **Print** each file: the part in the pose it prints in, growing from the bed (the smallest bed the 3MF is laid out for). The panel has the material, how long and how much, the **3MF** to download, and the pieces on the plate.
   Point at a piece on the bed, or at its name in the panel, and it lights up with its print card beside it: its own time and filament, a drawing of the walls, solid layers, infill and brim to set for your nozzle, the layers, the heat and the bed.
   The card goes when you leave the piece and the card. A click on the piece keeps it, until you close it (**Esc**), click beside the pieces or go to another step; on a phone, tap the piece. From the keyboard, **Tab** goes through the names and
   **Enter** keeps the card. Where the slicer counted several pieces together, the card says that its time is the whole plate's.
   For the sliders the test pieces come first. A part changed in the Editor offers its STL instead. With the foam variant,
   cutting the foam comes after the prints, with its cut sheet. The sorter's plates show every part where the 3MF has it on the bed.
3. **Put it together**: the trays layer by layer (split halves joined, foam pads, rounds, the cassette, lids and columns dropping in, the
   next layer on top); the sliders' front, silica cassette and deck going on, locking, opening, changing the silica and joining a wall; the sorter from its base up. Moving parts glow
   orange, arrows show where to push, pull or press, and parts in the way turn see-through.

The arrow keys (or the buttons) go from step to step and space plays on from one to the next; each step has a bar to click, and a line in the
side panel's **Steps**. The view follows the steps. Turn it or go closer and it stays that way, as long as what a step is about is in view. The panel's other two tabs: **Files**, every 3MF project of the caliber,
also those no step needs (the seal test cup, the sleeve for columns), and **Plan**, the parts, filament, time, foam and silica for a number of rounds and a nozzle, with
optional prices.

Its address is `#<product>/build/<caliber>/<variant>/<layers>/<flags>`, with the flags `s<n>` (the step), `files` and `plan`:
[`#cartridge-slider/build/9mm-luger/foam/1/s4`](https://luizschaly.github.io/gun-3d-accessories/viewer.html#cartridge-slider/build/9mm-luger/foam/1/s4).

## Playground (the sliders)

Build with the boxes. Pick a caliber and a drawer, then click a tile or a box: the new box goes on top of that
column (a box's top), in the next column (its side) or behind it, turned back to back (its back). **Remove** takes a box
away and the ones above it come down; drag a drawer to open it. Any calibers and drawers mix, since every box is the
same module. The panel's **Wall** page counts the boxes, rounds, overall size, print time, filament, foam and silica.

Its **Print list** page (also under **Files** in the top bar) names every file the wall takes: how many times to print it, its material, its time and
its filament, by caliber, with the bases, keys and bumpers for all of them last. The test pieces come first, of one caliber only: the joints are the same for
all. **Download all** packs the files into one ZIP, with `_x2` at the end of a name for a file you print twice, and the list as text; **Copy the list** copies that.
A part you changed in the Editor is there as its STL.

**Shelf** (width × depth × height inside, mm) says whether the layout fits, makes the boxes past it glow, and counts
how many boxes of the picked caliber a shelf takes. Undo (Ctrl+Z) and
clear are next to the tools; the view options have **Bases and keys** (a base under every column and a key under every
box, on unless you switch it off) and **Rounds in the drawers**.

The build is kept in the address, so a link shares it:
[`#cartridge-slider/playground/0,0=308-win;1,0=9mm-luger+22-lr~foam`](https://luizschaly.github.io/gun-3d-accessories/viewer.html#cartridge-slider/playground/0,0=308-win;1,0=9mm-luger+22-lr~foam).
Each column is `x,y=` (`y` 0 front row, 1 the row behind) and its boxes bottom to top, joined by `+`; `~foam` marks a
box with the foam drawer, `*` an open drawer and `*40` one that is 40 mm out. Flags after the next `/`, comma separated: `list` (the print list), `r` (rounds shown), `nobase` (no bases and keys),
`s:<w>x<d>x<h>` (the shelf), `stress` (on a table) or `on:<board><mm>` (on a board that thick), `limit` (red is what breaks it), `c:<caliber>` (the picked caliber), `v:foam` (the drawer the next box gets). The default
build is `playground.default` in the slider's `config.json`.

### Stress

What the wall's boxes carry, drawn on them from **green** (they hardly work) through yellow and orange to **red** (the most), with the most
loaded spot ringed. Anything past breaking turns violet. The bend is drawn larger than it is. Its switch is in the side panel.

- **Every box counts as full.** Each round stands on its own place in the drawer with a typical round's weight (`calibers.json`); the drawer with
  its deck, the front, the cassette with its silica gel and the sleeve weigh what the slicer says; the boxes above stand on the sleeve's two walls.
- **Pull a drawer** and it is worked out as it moves: the further out, the more it tips.
- **Red is** either the most loaded spot of what you see, so that the weak places show, or what breaks the plastic, so that the colours say how
  near to it everything is. Move the pointer over a part to read a spot: its stress, and how much of what breaks it that is.
- The wall stands **on a table**, or **on a shelf**: a board held at both ends, which bends under it. Pick the board (chipboard, MDF, plywood or pine)
  and its thickness; its width and depth are the shelf's above, or a little more than the wall. The panel says how far it sags now and after
  years, and how close it is to breaking.

The parts' own models are worked out by finite elements in the browser, a second or two for each kind of part and then a moment for each new load; the
board by the beam formulas, with typical figures for each material. `node tools/strength_test.js` checks the sums against beams and plates that have an exact answer.
**These are estimates.** They take solid plastic with typical figures (it breaks at 50 MPa, and at 25 between the printed layers); infill, warmth, years
under load and the thin springs and clips are left out, and nothing has been printed to check them against. The grid is coarse, so that a whole wall
takes seconds: a finer one finds up to a third more at the worst spots.

## Try it (trays and sliders)

The trays or boxes as loose things on a table, with their real weights, worked out live by [MuJoCo](https://mujoco.org), the
physics engine the sorter was tested with.

- **Drag a part** to pick it up: it hangs from the point you took, and flies on if you let go while moving. The line shows the pull in
  newtons. Drag a slider's drawer to open it. Drag beside the model to turn the view.
- **The dock:** **Drop it** (from 10 cm), **Restart** (R), **On its base** (stands the boxes on the printed base) and the sound of things
  landing. The caliber, variant, layers and rounds are chosen as in the Editor.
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

Plays pours of the cartridge sorter's physics test: 14 empty cases each, two per caliber, in their calibers' colours. The test is 32
pours; recorded are the first four and every later one in which a case didn't reach its own box. The sorter opens on this page, with the
first pour that didn't jam.

- **The dock:** a mark under each caliber fills in when a case lands in its box; a stray from another caliber adds one in its own
  colour. Click a caliber to see only its cases. The time line has a tick for every landing (tall: a stray): drag it,
  pause (space), change the speed, or go to the **next pour**.
- **Click a case** to follow it (Esc lets go).
- **Side panel:** the count so far, close-ups of the cup, the chute, the wheel and the two fine blades (what stands in the way turns
  see-through), and **What went wrong**: click a line to watch it happen. Below it, the recorded pours with their scores.
- **Hologram** (in the tools on the left, or T): what stands still turns into clear glass with thin outlines, and so does the cup, so the
  wheel, the gears, the crank and the cases show. The boxes keep a tint of their caliber's colour. It is kept until you
  switch it off, here and in the sorter's Playground. Without it
  every part is solid, but for what stands in the way of a close-up.
- **Model** shows the machine standing still, with the way one case of the chosen caliber took through it.

Its address is `#cartridge-sorter/simulate/<pour>/<seconds>/<view>/<caliber>`, all but the pour optional:
[`#cartridge-sorter/simulate/1/20/blades`](https://luizschaly.github.io/gun-3d-accessories/viewer.html#cartridge-sorter/simulate/1/20/blades).
With a time it waits there, paused.

## Playground (the sorter)

The machine itself, worked out live on your device by [MuJoCo](https://mujoco.org).

- **The dock:** click a case to drop one in, hold it for a stream, or take a **Mixed handful**. The number under each is how many reached their own
  box. 24 at a time is all the machine takes. **Empty it** starts over.
- **The crank** turns by itself, or **by hand**: drag it round, or hold an arrow key. It gets stiff when something jams. With the **Motor** chosen in the side
  panel it is on or off, and backs off from a jam by itself.
- **Click a case in the machine** to take it out; it goes back onto the pile. One that keeps the machine from turning lights up.
- **Hologram** (T): the same as in Simulate.
- **Side panel:** the count, close-ups, and what went wrong.

It has a longer time step than the recorded test, so that a phone keeps up; the test's score stays the one to trust. A slow device plays it in slow motion.
Its address is `#cartridge-sorter/live/<insert or motor>/<view>`, `insert` being the crank.

## Addresses

The view is kept in the address, starting with the product:
[`#cartridge-inserts/v10/308-win/foam/2`](https://luizschaly.github.io/gun-3d-accessories/viewer.html#cartridge-inserts/v10/308-win/foam/2)
is `#<product>/<version>/<caliber>/<variant>/<layers>/<flags>`; the other pages put their name where the version is. Flags, comma separated:

| Flag | What |
|---|---|
| `r<n>` | rounds shown |
| `split` | the trays in halves |
| `row` | the sliders side by side |
| `out<mm>-<mm>…`, `shut` | how far each drawer is out, the bottom box first |
| `apart<n>` | taken apart, percent |
| `hide<n>-<n>…` | parts hidden, by their place in the Parts list |
| `edit~<file>~<change>~…` | a part changed in the Editor; on every page |

Old links keep working:

- without a product (`#v8/…`, made before the product menu): the cartridge inserts;
- `#foam-cartridge-inserts/…` and `#foam-cartridge-slider/…` (the foam products before they became variants): the
  same view with the foam variant (`moved` in `products.json`);
- a version that is gone: the current one;
- the flag `plan`: Build it, on its Plan page.

## Phones and tablets

The dock and the side panel share one sheet at the bottom. At rest it shows the calibers and what the page does; drag it up, or tap its
top line, for the choices and the panels. The product's pages are in a strip under the bar, and the tools in a row above the sheet.
One finger turns the model, two zoom and move it, a tap picks a part, a double-tap resets the view. A phone held sideways has the sheet
as a panel on the right.

## Small downloads

The viewer loads small copies of the models from each product's `viewer-meshes/` folder, about 30 times smaller than
the STL files (a 9mm tray: 0.23 MB instead of 6.5 MB) with the same triangles, positions rounded to 0.004 mm. They are
made by `python3 tools/viewer_meshes.py`, which only redoes the STL files that changed; run it after adding or changing
any STL. When a small copy is missing, the viewer looks for the STL. The STL files are the ones to print: they are not on the site
but in the [releases](https://github.com/luizschaly/gun-3d-accessories/releases), and **Build it**, **Files** links to a caliber's.

A link to the viewer or the site shows `assets/preview.jpg` in chat apps and social sites.
