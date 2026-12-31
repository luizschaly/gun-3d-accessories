# The Print section's code

[`print.html`](https://luizschaly.github.io/gun-3d-accessories/print.html) is a printing list over all products: the reader adds what they want and says which printer and slicer they have, the page packs every piece on
plates, makes the 3MF files, and takes them through a guide: what to get ready, the plates, how each product goes together, the files. Its code is
here. Like the [viewer's](../viewer/README.md) it is plain classic scripts, no build step; each puts one name in the global scope, and Node can load it for the tests.

**Nothing it makes has been printed.** Every fit is unprinted, and so is every file it writes: they were sliced on a computer, not printed.

| File | Name | What it does |
|---|---|---|
| `parts.js` | `Parts` | The only reader of a product's `config.json`: the pieces of a choice (caliber, variant, front), what to buy, and the steps by category. Also the words of the trays' assembly, which `../viewer/anim.js` plays |
| `list.js` | `PrintList` | The printing list: rows, settings, ticks, the share link, and what a whole order takes. Every page of the site that has the navbar's number loads it, so it needs nothing to load |
| `printers.js` | `Printers` | The printers to choose from: published build volumes, areas that can't be reached, the slicer each maker recommends; and a bed of one's own |
| `pack.js` | `Pack` | Outlines of the meshes, and packing: pieces on plates by material, colour and filament change, 5 mm apart, quarter turns only, test pieces first. It is a search, not a proof of the fewest plates |
| `threemf.js` | `ThreeMF` | Reads the site's 3MF files and writes one for each plate, and the ZIP |
| `work.js` | (none) | The worker: reads the 3MF files, outlines, packs and writes, so the page never waits. `print.html` names its scripts in `<meta name="work">` |
| `plates.js` | `Plates` | Fetches the archives, runs the worker, and gives the page the plates, the same order on other beds and what merging colours would save |
| `order.js` | `Order` | An order's figures and words: the plates, what to set by hand, filament and shopping, the steps with the plates their pieces are on, the list in words |
| `guide.js` | `Guide` | Draws the guide (`#guide`) and one product's assembly (`#see/…`), makes the downloads |
| `page.js` | `PrintPage` | Draws the list and the printer panel, a shared list, and the addresses |
| `print.css` | | Their styles, over `../site/site.css` |

`print.html`'s navbar and foot are copied from `index.html` by `../tools/pages.py`. After a change here run `python3 ../tools/stamp.py`.

**Addresses:** `#list` (without one too), `#guide`, `#share/<link>`, `#see/<product>/<caliber>/<variant>/<front>`, with `/files` at its end to land on the files. The **Print files** of the home page's cards and of the doc pages lead there: `../tools/pages.py` writes both, the doc pages' into `_data/docs.json`.

## How the data flows

1. The viewer's **Add to printing list** (`../viewer/add.js`) gives `PrintList` a choice and a number, on the Playground the whole wall. A row holds only that:
   product, caliber, variant, front, number, and the pieces the reader added or took away.
2. The page reads the configs of the products on the list. `Parts` turns each row into pieces: what it is, how many, material, colour, profile, the slicer's
   figures, and where its mesh is (which of the site's 3MF files, which object).
3. `PrintList.order()` adds them up (the same pieces together, what goes with a wall, the tests once) and applies PETG and merged colours.
4. `Plates` fetches those 3MF files; the worker outlines each mesh and `Pack` lays them out for the bed.
5. `Order` and `Guide` say it in words. `ThreeMF` writes a file for each plate from the same meshes. Nothing is sliced or uploaded: it all runs in the browser.

## What `parts.js` reads from a config

The first version counts, expanded as `../viewer/config.js` does. What a part says of itself it reads as `partsData()` there does: `id`, `name`, `groups`,
`qty`, `per`, `mat`, `color`, `bought`, `once`, `g`, `time`. These are fields of the configs described in [Products and configs](../products/README.md).

| What | From | Without it |
|---|---|---|
| Calibers, variants, fronts, what one item is called | `calibers` or `items`, `variants`, `default_variant`, `fronts`, `unit` | One caliber row is enough; "Standard"; no fronts; "Tray" |
| The pieces | `print_parts`, or `tray_parts` with its figures in `print_estimate` under the same id | A row for each name on the plates (`print_files`), with quantities from `parts` and `supports`, figures from `print_estimate` |
| Name | `name` | The plate's, the assembled part's, the file's |
| Material | `mat` | PLA; the plates' `material` is only used where there are no rows |
| Colour | `color` | The assembled part's, else the caliber's |
| Figures | `g`, `time`, `nozzle_0.6` | The guide names the pieces without an estimate. None is made up |
| Walls, infill, layers, brim | the plate's `set`, `but`, `brims`, `yours` (written by `tools/print_3mf.py`) | The file sets none |
| Filament change | the plate's `change` | None |
| The mesh | the plate's `file`, `parts`, `on` | The piece can't be laid out: the page says so |
| Categories | `groups` at the top and on each row or drawn part | See below |
| What to buy | `buy`, `pad`, `silica_g`, rows with `mat: "foam"` or `bought`, `accessories.buy` | Nothing to buy is listed |
| A wall | `accessories` (`items`, `column`, `base_t`, `cover_t`), `row_pitch`, `layer_pitch` | No "For the wall" row |
| Steps | `animations`, else the trays' assembly from `parts`, `supports`, `holes`, `split` | |
| Words | `note`, `print_source`, `print.settings`, `print.profiles`, `stl`, `files.cut_sheet` | Left out |

A product that needs printed supports can't say so yet: it would need a field on its plate (`"supports": true`), a reader in `parts.js` and the setting in
`threemf.js`.

## How a new product gets its categories

It puts `"groups": [{"id", "name"}]` at the top of its config, in the order they come, and `"groups": ["<id>"]` on each row (or drawn part) of an item.
A piece in two groups is counted in the first it names. A step belongs to the group of most of the pieces it moves. Rounds that go in by themselves are
**Rounds**, last steps that only point at things are **First use**, steps with `"phase": "carry"` are **Carrying**, tests are **Test pieces**. A group with a
piece and no step stands where `groups` has it. A product without `groups` is one category, named by its `unit`.

## What is kept in the browser

| Where | Key | What |
|---|---|---|
| `localStorage` | `print.list` | `{v: 1, rows, wall, settings, done, dropped}`: the list, the printer and its settings, the plates ticked as printed |
| `localStorage` | `print.agreed` | Which pieces too large for which bed the reader leaves out |
| `localStorage` | `print.hide` | Finished plates are hidden |
| `localStorage` | `print.price.<material>` | A price per kg |
| `sessionStorage` | `print.watch` | Where to come back to after **Watch it in 3D** |

With storage blocked or full the list lasts as long as the page: `PrintList.kept()` says so, and the viewer's button then leads to the product's own page of the guide, where adding and the list are one page. Ticks are thrown away when the plates change, and the guide says so.

**Share by link** is `print.html#share/1.` and the list as JSON in base64: the rows, what was said of the walls, and the settings that differ from the
usual ones. It has no ticks and no prices. A link is read field by field; what can't be read, or is gone from the site, is named, and the reader's own list stays as
it is until they say otherwise.

## Which slicers get settings in the file

`ThreeMF.PROVEN` says it: only what a slicer was seen to keep is written. Everything else is said in words, in a table under each plate.

| Slicer | In the file | Seen in | In words |
|---|---|---|---|
| PrusaSlicer | places, walls, infill, solid layers, brim, filament change | 2.7.2 and 2.9.8, their G-code | what the site's own files leave to the reader (walls and solid layers of some pieces) |
| OrcaSlicer | places, walls, infill, solid layers, brim | 2.5.3, G-code and window | the filament change; the same walls and layers |
| Bambu Studio | places (a plain 3MF) | **never run** | all settings and the change |
| Another | places (a plain 3MF) | | all settings and the change |

No file names a printer, a filament or a print profile: the ones selected in the slicer are used. OrcaSlicer's window moves a plate's pieces together to the
middle of the bed, so on a printer with a corner it can't reach, check the first layer against it.

## How to test

- `node tools/print_test.js [part …]`: these scripts without a browser. Parts: `adapter`, `real` (every config against the viewer's reader of it), `list`, `pack`, `files`, `order`. `files` needs the built STL files for the check of the trays' shapes.
- `node tools/site_test.js print guide adding assemble back`: the pages in a browser.
- The slicers, when `threemf.js`, `pack.js` or the printers change (PrusaSlicer or OrcaSlicer on the path):


```
PRINT_OUT=/tmp/plates node tools/print_test.js files
python3 tools/slicer_check.py /tmp/plates
```

## What is untested

- Nothing has been printed: no plate, no fit, no file from this page. The hours and grams are a slicer's estimates, for an older, slower printer.
- **Bambu Studio was never run.** It could not be had; OrcaSlicer's proof isn't its.
- A **PLA part switched to PETG** keeps its figures and its brim. Its fit in PETG is untested, and a large tray may need a brim that the file doesn't give it.
- **0.6 mm nozzle:** no part was tried with one.
- The printers' beds are published figures, partly as a web search quoted them (`printers.js` says which); none was measured.
- The packing is a good search, not the fewest possible plates.
