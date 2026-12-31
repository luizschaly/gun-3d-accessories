# Print: one list, one guide, full plates

Date: 2026-12-30. Branch `feat/build-print`. Mockups: option A of "Print and Build it: two options" (a private canvas).

## Why

Someone who wants several products should print the whole order in as few runs as possible, without counting pieces or
printing one file over and over, and then see how each product goes together. The owner has no printer yet, so the page also
has to help choose one, and nobody can check a file on a real printer: what is untested must be said.

## Goals

- A printing list over all products, with editable quantities for products and for pieces.
- A guide for the reader's printer, slicer and materials, then the files. Every piece is in the files as often as it is needed.
- Steps grouped by category for every product; each category has Acquiring materials, Printing, Assembling.
- A new product works without a change to this code.

## Not goals

- Slicing in the browser, sending jobs to a printer, accounts, a server.
- Parts changed in the Editor: the list prints the standard part and says so. Their STL stays in the Editor.
- Editing the 3D renderer (`render.js`, `shade.js`, `mesh.js`, `stack.js`, `space.js`) or the product and part data. Session 1 owns those.

**It fails if** a count is wrong, a piece hangs over the bed or another piece, or the guide presents an untried fit as proven.

## Approaches

**Where it lives.** Chosen by the owner: **A, Print replaces the Build it tab**, assembly moves into the guide. The other, B,
kept both and was recommended because A hides the 3D steps. This design makes up for that: every assembly step can be watched in
3D from the guide, and one product's steps can be read without adding it to the list.

**How files are made.** Chosen: **in the browser**, from the 3MF files the site already serves; they hold every piece whole.
Files made in advance can't cover every mix and bed. A server costs money and upkeep.

## What the reader sees

### On every page
- The navbar has **Printing list** with the number of products in it.
- The viewer's Build it tab is gone. Every page of a product has **Add to printing list**: it adds the caliber, variant and front
  on show, and asks how many. Beside it **How it goes together** opens the guide for that product alone.
- Old `#<product>/build/…` links open that same guide.

### Printing list (`print.html`)
- A row for each product as chosen (picture, name, caliber, variant, front), its quantity, Remove, and its pieces when unfolded,
  each with its own quantity. Changing a product's quantity recalculates its pieces and keeps the reader's own additions or
  removals as a difference (two extra knobs stay two extra).
- A product whose config has wall `accessories` (the slider) gets a row **For the wall**: bases, feet, covers, ties, pins and
  clips for all its frames in the list, by the same sums as today's planner. It is on by default, because a column has to be
  tied to the wall, and can be removed.
- Beside it **Your printer**: printer (a list with bed, height and unreachable corners, and "Another printer" with free
  sizes), slicer (Bambu Studio, OrcaSlicer, PrusaSlicer, another), nozzle (those the products have figures for), colours at once, and the
  material for each role the products name. Then the totals, and **Print**.
- The list and the settings stay in this browser. An empty list says how to add something.

### Printing guide
1. **Get ready**: spools by material and colour, the slicer's settings, the shopping list for the whole order, the test pieces.
2. **Print the plates**: each plate drawn with its pieces, what is on it, material, colour, time, grams, brims, filament change,
   and a tick box.
3. **Build**: for each product its categories in assembly order, each with its three steps. *Acquiring materials* lists what that category needs;
   *Printing* names the plates that hold its pieces; *Assembling* has the steps in full words with their warnings. **Watch it in 3D** opens the viewer at that step.
4. **Files**: the download. A second download button stays in reach at the top, because the files are needed first.

The guide for one product alone (not in the list) has no plates: its Printing step has the button Add to printing list.

### Watching it in 3D
The viewer keeps what plays the assembly, as a page `assemble` without a tab, with only the assembling and carrying steps, grouped by category. It is
opened from the guide and leads back to it. Address: `#<product>/assemble/<caliber>/<variant>/<layers>/<flags>`.

## The eight features (all approved)

1. **Fewer colours.** The reader maps colours to one another ("print light grey as black"). Plates are merged to match. Two-colour parts keep their second colour.
2. **Test pieces first.** Offered whenever a product in the list has tests; on by default; once for the order, however many are bought; they are the first plates.
3. **Compare beds.** The plates and hours of this order on 180, 220, 256, 300 and 350 mm beds, and which pieces don't fit.
4. **Tick off plates.** Remembered in this browser for this list; a changed list starts afresh and says so.
5. **Shopping list** for the order: filament by material and colour, with cost from the prices per kilo the planner already keeps, screws, cord, foam, silica. It can be copied.
6. **Share by link.** The list and the settings in the address after `#`. Opening one shows it and asks before it replaces the reader's own.
7. **Reprint a piece.** On a plate, choose pieces and how many failed: a file with only those.
8. **A Playground wall to the list.** Its exact frames, drawers and joints; it has its own row, with the wall's real joints in place of the sums.

## Rules for counting and plates

- A piece is the same as another when file, material, colour, slicing profile and brim are the same. They are counted together over the
  whole list, whichever product asked for them.
- A plate holds one material, one colour and one height of filament change. "Colours at once" changes only whether a two-colour
  part needs a pause; mixing colours on a plate wastes filament at every layer, so it is never done.
- Pieces keep their print pose; they turn only about the vertical, by quarter turns. 5 mm between them, brims included. They stay
  inside the bed, off its unreachable corners, and under its height.
- Placed by outline, largest first, on the first plate with room. No promise of the true minimum: the check is that no plate's pieces would all fit on
  the others.
- A tray too long for the bed is printed as its two halves when the product has them. A piece that fits no way is named, with the bed it needs, and is left out of the files only after the reader agrees.
- Times and grams are the sums of the products' slicer estimates, called that. They are for an MK3S-class printer; no figure is invented for others. With another material than the estimate's, say so.

## Files

- **PrusaSlicer**: one 3MF for each plate in a ZIP, with a text copy of the list, in the form `tools/print_3mf.py` writes: walls, infill, solid layers, brims and
  filament change for each object.
- **Bambu Studio, OrcaSlicer**: one 3MF with every plate, filaments assigned, the same settings under their names.
- **Another slicer**: a plain 3MF for each plate; the guide lists what to set by hand.
- A piece printed six times is one mesh placed six times.
- Risk: Bambu Studio ignores settings in files it doesn't take for its own. The first task proves the form with a real slicer. If it can't be proven, Bambu
  and Orca get one plain 3MF for each plate and the guide says what to set.

## Data: one adapter

`print/parts.js` is the only file that reads a product's config. It gives, for a product as chosen, its parts `{id, name, group, qty, file, material, color}` and what printing
needs (profile, brim, filament change, figures, the 3MF that holds the mesh), its purchases, and its assembly steps with their category. Field by field it takes Session 1's data, and falls back to today's:

| Field | Without it |
|---|---|
| id | the STL path, or the 3MF path and the object's name (the trays name no STL) |
| name, material, colour | the row in `print_parts` or `accessories`, the plate's `on` and `material`, the assembled part's colour |
| qty | the row's `qty` and `per`, or the plate's `on` |
| print file | the `print_files` entry that has the part |
| group | a stand-in by part name inside the adapter for today's three products, deleted once Session 1's groups are in; for any other product one category, named by its `unit` |

- A step belongs to the group of the parts it moves, brings in or lights up (most of them). Steps never change order. A group that comes back later is a second
  category, "Drawers, continued": the slider's drawers only go in after the wall is tied. `"phase": "carry"` is **Carrying**.
- Expected: slider: Drawers, Frames, Wall, Drawers continued, Carrying. Inserts: Trays, Supports. Sorter: see the calls below.
- A purchase without a group stands under its product, before the categories.

## Code

- New: `print.html` and `print/`: `parts.js` (adapter), `list.js` (the stored list; the viewer loads it too), `printers.js`, `pack.js` (a worker), `threemf.js` (reads and writes 3MF), `guide.js`, `print.css`. Plain classic
  scripts, no build step, on `site/site.css`, `site.js`, and the viewer's `files.js` and `config.js` as they are.
- Changed: `build.js` becomes the assembly page; `printing.js` and `planner.js` go once nothing uses them; `prints.js` (the Playground's list) gains Add to printing list; the tab, the navbar and
  the docs. `tools/stamp.py`, `pages.py`, `check.py` and `site_test.js` learn the new page.
- Shared with Session 1, so changed as little as possible: `viewer.html`, `index.html`'s navbar, `products.js`, `_data/docs.json`.

## Look

The site's own: black plates, Archivo, the caliber's tint. The one bold thing is the drawn plates: the real outlines in the real colours. Works at phone size, by keyboard and with
reduced motion. Designed on the canvas first, built with the frontend-design skill.

## Proof

- `tools/print_test.js` (node), on a mixed list with duplicates (2 slider frames 9 mm knob, 1 of .45 pull, 3 inserts, 1 sorter with crank), for 180, 220, 256 and 350 mm beds and each kind of file: opens the files it made
  and counts every piece against the configs; every piece inside the bed and height; none closer than 5 mm; one material and colour for each plate; no plate that could be emptied.
- A made-up fourth product with none of Session 1's fields, and one with all of them.
- The files load in PrusaSlicer's command line and, if it can be had here, OrcaSlicer's, with the same number of objects. What wasn't opened in a slicer is said in the guide and in the report.
- `site_test.js`: a part `print` for the page; its `build` part rewritten for `assemble`. The rest must pass unchanged.

## Calls made after the review

- **Session 1's fields.** Built on today's data first. The adapter reads `id`, `name`, `group`, `qty` (or `quantity`), `file`, `material` and `color` from a part when they are there; other
  names are changed in the adapter at the merge. Stand-in categories for the sorter: Base and wheel, Blades, Chute, Deck and cup, Drive, Boxes, First pour.
- **Materials.** Each part starts with the material its product recommends. PLA parts can be switched to PETG, with the brim the product names for that and the words that this fit is untested. Parts
  recommended in PETG stay PETG: they carry load or spring. Quarter turns only, so a PETG tray that would need 45 degrees goes on a larger bed or in halves.
- **Test pieces** are the parts marked `once`. Other plates follow the order of each product's own print files, so the sorter's "print these first" plate stays first among its plates, with its words. The
  guide links the separate `calibration/` plate.
- **Nozzle.** It changes the file too: with 0.6 mm no part has more than 2 walls, as in `tools/profiles.py`. The guide says that the 0.6 mm files are untried.
- **Proof for each slicer.** Settings are written only for a slicer that was seen to keep the walls, infill, brims, filaments and the filament change, not just the pieces. OrcaSlicer's proof doesn't
  count for Bambu Studio. One without proof gets plain 3MFs and the settings in words.

## Left to the builder

File formats inside storage and links, the printers in the list (published bed sizes only), the exact words, the packing's details within the rules.
