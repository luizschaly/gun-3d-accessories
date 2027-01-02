# Gun 3D accessories

3D-printable cartridge storage: Python generators (manifold3d, trimesh) write STL/3MF files and each product's
`config.json`, and a WebGL viewer without a build step (`viewer.html` + `viewer/`; its libraries are MuJoCo, for Try it, and Manifold, for the Editor and Custom size) shows them.
The printing list (`print.html` + `print/`) takes pieces of any product, lays them out for the reader's printer and guides them through printing and assembly. GitHub Pages serves `main`:
the home page (`index.html`, a product browser), the viewer, and the README.md files and `docs/` as web pages (Jekyll).

## Map

- `products.json`: the products and their categories (the home page, the menus and the search list them by it); `moved` sends retired product links to a variant; `custom` (`insert`, `drawer`, `pocket`) gives a product the viewer's Custom size page.
- `calibers.json`: the seven calibers' name, label, colour, cartridge dimensions, a round's and an empty case's typical weight, the clearance of its holes (`clearance.over_rim`,
  `over_case`), how much shorter a fired case can be (`fired_shorter`), and other names of the same
  cartridge (`also`, for the home page's search; never another cartridge). The generators and the sorter's test read it only through `tools/ammo.py`, which checks it and stops at a missing or impossible size;
  no generator keeps a copy or a default. Edit calibers here, then rebuild; after a change to a case's size also the sorter's `simulation/record.py` first.
- `products/cartridge-inserts/`: stackable trays, v10. Variants `insert` (standard) and `foam` (foam deck, the default).
  Generators in `generator/`: `build.py` (tray, supports), `split.py` (halves), `build_foam.py` (foam deck), shared
  geometry in `geometry.py`, `layout.py`, `foam.py`; `custom.py` writes its numbers for Custom size (`custom.json`: after a change to any of these or to `calibers.json`);
  `nose.py` is how a round stands nose down (the slider and the can use it).
- `products/cartridge-slider/`: frames with drawers on runners that clip together into a wall, v13. Two fronts, `knob` (the default) and `pull`. Variants `insert` (a tray with a click-in hole deck) and `foam` (the default).
  In `generator/`: `module.py` holds the sizes and how each part prints (`PRINTS`), `frame.py` the frame, divider, base, feet, covers, handle and wall tie, `joints.py` tabs and clips, `rail.py` the runners, `front.py` both fronts, `drawer.py` the rest of a drawer, `friction.py` where it rubs, `tests.py` the test pieces, `checks*.py` the
  checks and the sums for a whole wall, `custom.py` what Custom size needs (`custom.json`, half a minute: after a change to any of these or to `calibers.json`): the sizes it may make, from `measured.json` (`custom.py measure` measures again, about three hours: after a change to a front, a runner, a check or `calibers.json`; `custom.py still` where such a change alters no part and no check), the generator's numbers, and the kit (`kit.gz`), `kit.py` the kit's pieces, from which Custom size makes its parts, `build.py` the export and the config, with the hand-entered slicer estimates in `SLICED`. Parts for every caliber are in `models/v13/shared/`.
  `SLIDER_SIZE=width,depth,height`, `SLIDER_COUNT` and `SLIDER_SILICA=0` in the environment make all of it in another size (`module.py`); without them nothing changes. `tools/custom_truth.py` writes such a size's parts.
- `products/pocket-can/`: a round can with a lid that turns shut, v1. Variants `insert` (with a coloured ring, the default) and `plain`.
  In `generator/`: `can.py` the sizes and parts, `checks.py` the checks on the built meshes (`build.py` runs them for every caliber, about 2.5 min), `build.py` the export and the config, with the hand-entered slicer estimates in `SLICED`, `custom.py` what the can's Custom size needs (`custom.json`): `can.py`'s numbers, and where the holes go for every count, which `layouts.js` (Node) looks for.
  The layouts stay as long as a caliber's holes do; for all seven anew (delete `custom.json` first, also after a change to `layouts.js`) about 12 min.
- `products/cartridge-sorter/`: a machine that sorts fired, empty cases by their height, v7. Variants `insert` (crank) and `motor`.
  `generator/sorter.py` is the design: the shapes a case touches, and their numbers. `generator/parts.py` makes the printed parts from them,
  `generator/build.py` writes the models and the config, with the hand-entered slicer estimates in `SLICED`; run `tools/print_3mf.py` after it (it adds each plate's layout to the config).
  `firmware/sorter/` is the motor's program for an Arduino; after a change to its `drive.h`: `g++ -std=c++11 -Wall firmware/test.cpp -o /tmp/t && /tmp/t`.
  `simulation/sorter_sim.py` is the physics test (MuJoCo) on the same shapes; `simulation/record.py` runs it and records pours for the
  viewer's Simulate page (`pours/`: `<seed>.pour.gz`, and beside it `<seed>.rubs.gz`, what touched; about 15 min; rerun it after any change to the test, to `sorter.py` or to a case's size in `calibers.json`, then `build.py`). `simulation/live.py` is the same machine for its Try it in the viewer (`live.json`, which `build.py` writes).
- `calibration/`: one plate that tests the fits of the trays and sliders (not the sorter's or the can's). Its README maps each test to the constant it tunes.
- `tools/`: `build_all.py` (rebuild everything), `ammo.py` (reads and checks `calibers.json`; test: `python3 tools/ammo_test.py`), `pool.py` (one caliber per process; the generators use it), `configpack.py` (config read/write), `custom_truth.py` (a product's parts at a size of one's own, from its generator; test: `python3 tools/custom_truth.py --check`), `kit_test.py` (the slider's kit at other sizes, against its generator), `exports.py` (whether what Custom size is told is still what the generators make; `check.py` asks it; test: `python3 tools/exports_test.py`), `print_3mf.py`, `profiles.py` (the print profiles),
  `letters.py` (the letters of Custom size and of the slider's cards, to `viewer/letters.js`: also after a change to a label or a card's type), `viewer_meshes.py`, `strips.py` (the order those two write meshes in; test: `python3 tools/strips_test.py`), `estimates.py`, `rubs.py` (where parts rub: the generators write it, `check.py` tests it), `pages.py` (the home page's cards, the docs' tables, navbars and search), `stamp.py`, `check.py`, `releases.py` (the STL files, in GitHub releases), `build_wasm.sh` (Stress's C++),
  `pictures.js` (takes the website's pictures from the viewer, and prints their place in the cards for `site/home.css`), `site_test.js` (the website in a browser), `parts_test.js` (the two readers of a product's parts), `friction_test.js` (the drag sums and every product's rubs), node tests of the viewer: `strength_test.js` (Stress), `carve_test.js` (Editor), `live_test.js` (the sorter's Try it), `custom_test.js` (Custom size),
  and for `print/`: `print_test.js` (node) and `slicer_check.py` (its files sliced).
- `index.html` + `site/`: the home page, and the look and behaviour every page shares, the viewer included (`site.css`, `site.js`, `fonts/`); see `site/README.md`.
  The home page's cards are written by `tools/pages.py` from `products.json`, the configs and a product's words in `_data/docs.json`. Their live 3D is `site/spin.js`, drawn by six of
  the viewer's scripts (`<template id="space">` in `index.html`), which must not use anything else of the viewer's. The view of a product stands in `site/spin.js` (`POSES`) and `tools/pictures.js` (`TURNS`): change both.
- `_layouts/default.html`, `_data/docs.json`, `site/docs.*`: the page around the docs, and their list (a new README.md page goes in it). `404.html`.
- `print.html` + `print/`: the printing list and its guide, plain classic scripts that Node can load (`print/README.md`: files, data, storage, slicers, tests).
  `parts.js` alone reads a config (the viewer loads it and `list.js` too); no product is named in `print/`.
  It writes a slicer only the settings that slicer was seen to keep (`ThreeMF.PROVEN`); the rest it says in words.
- `viewer/`: the viewer's classic scripts, loaded in order by `viewer.html` (`select.js`: pieces hidden or alone; `friction.js`: where parts rub; `motion.js`: pause and speeds), its styles, and `mujoco/` and `manifold/`, the published libraries (don't read or edit them) (see `viewer/README.md`);
  every page of it shows one card, one face at a time (`card.js`; the faces are in `viewer.html`, `data-face`);
  manual in `docs/viewer.md`. Its page `custom` (Custom size) makes the same parts for a typed size or count: `fit.js` and `fit-tray.js`, `-can`, `-drawer` (the sums), `make.js` and its three (the shapes, in a worker), `custom.js`
  (the page), `letters.js` (written by `tools/letters.py`; nothing else writes it). Its page `assemble` (how a product goes together, in 3D) has no tab: the guide leads there.
- Each product's `README.md` is the design record: what was decided, what is untested.

## Generated: don't hand-edit, don't read whole

- `products/*/config.json`: written by the generators in a packed form. Read it through
  `configpack.load()` (expands templates, `variant_fields`, `patch`) or query it with `jq`; it is large.
  ```python
  import sys; sys.path.insert(0, "tools"); import configpack as CP
  cfg = CP.load("products/cartridge-slider/config.json")
  c = cfg["versions"]["v13"]["calibers"][0]; foam = dict(CP.variants(c))["foam"]
  ```
- `products/cartridge-slider/custom.json`, `kit.gz` and `generator/measured.json`, `products/cartridge-inserts/custom.json`, `products/pocket-can/custom.json`: written by each product's `generator/custom.py`, which `build_all.py` runs (it doesn't measure).
- `products/cartridge-sorter/live.json`: written by `generator/build.py`. `products/cartridge-sorter/pours/`: written by `simulation/record.py`. Never leave out a bad pour.
- `products/*/models/**` (STL, 3MF, SVG, `checks.json`), `products/*/viewer-meshes/**`, `tools/estimates.json`.
  The STL files are not in git: a fresh clone has none until `tools/build_all.py` has run, and people get them from the GitHub releases.
- `search.json`, and in the pages what stands between the `navbar`, `foot`, `cards`, `goods` and `calibers` comments, and `#facts`: written by `tools/pages.py`.
  Edit the navbar and the foot in `index.html`, but the product menu's words in `_data/docs.json`; it copies them to the other pages.
- `assets/site/`, `assets/preview.jpg`: `node tools/pictures.js`; take them again when the models, the calibers or the renderer's look change,
  and copy the shapes it prints to `FRAMES` in `site/shots.js`.
- To change any of these, change the generator (or `calibers.json`) and rebuild.

## Build and check

```
pip install -r products/cartridge-inserts/generator/requirements.txt
python3 tools/build_all.py        # about 8 min on 4 cores; ends with estimates.py and check.py
git status                        # with no design change, nothing may differ
```

- One generator alone: `python3 products/cartridge-inserts/generator/build.py 9mm-luger`. Then run the ones after it
  in `tools/build_all.py`'s order (in a fresh clone run it whole first: `print_3mf.py` needs every STL).
- After a change to a model: `python3 tools/releases.py` says which release is behind, `--publish` updates it (it needs the models built and the
  commit pushed). Publish a new version's release before its commit gets to `main`, whose site links to it; a changed one's after.
- When `tools/estimates.py` reports a changed file, its slicer estimate needs re-slicing by hand; say so, don't invent
  numbers.
- After any change in `viewer/`, `site/` or `print/`, run `python3 tools/stamp.py`: the pages link each file with its fingerprint
  (`?v=…`), so browsers don't mix a new page with cached old scripts (a blank screen). After one to `index.html`, a
  README.md or `docs/`, run `python3 tools/pages.py`. `check.py` fails without them
  (it needs Node to see that no two scripts of a page use one name).
- `viewer/config.js` mirrors `tools/configpack.py`'s expansion rules; change both together.
- After a change in `print/` or `viewer/config.js`, or to what a config says of parts, plates or steps: `node tools/print_test.js` (a part:
  `… list`), and `node tools/site_test.js print guide adding assemble back`. After one to `threemf.js`, `pack.js` or `printers.js`, also the
  slicers: `PRINT_OUT=/tmp/plates node tools/print_test.js files && python3 tools/slicer_check.py /tmp/plates`.
- After a change to `strength.js` or `carve.js`: `node tools/strength_test.js`, `node tools/carve_test.js`. After one to
  `strength.cpp`: `sh tools/build_wasm.sh` first (it needs `pip install ziglang`), and both `node tools/strength_test.js` and `… plain`.
- After a change to how `config.js` or `configpack.py` reads parts: `node tools/parts_test.js`; to `friction.js` or a product's rubs: `node tools/friction_test.js`.
- After a change to a part of the slider or to its `kit.py`: its `custom.py`, then `python3 tools/kit_test.py` (under a minute). When `check.py` says that `measured.json` is old: measure again, or `custom.py still`.
- After a change to `machine.js` or to the sorter: `node tools/live_test.js`.
- After a change to `fit*.js`, `make*.js` or `letters.js`, to a tray's, the slider's or the can's generator or to `calibers.json`: `node tools/custom_test.js` (about 50 min; `… sums` is the sums alone, `… tray` our own tray, `… can` our own can, `… drawer together` our own slider, 20 min), and `node tools/site_test.js custom` (also after `custom.js`). The shapes are
  sliced by hand: after a change to them, slice some again.
- After any change in `viewer/`, `site/` or `print/`: `node tools/site_test.js` (Playwright; over ten minutes without a graphics card, so run it
  in the background). It works every product, both variants, every page and step of the viewer, the printing list and its guide, a phone size, windows of every width, the styles,
  old links and the home page; `node tools/site_test.js assemble` runs one part:
  `cards` after a change to `site/spin.js` or its six viewer scripts, `docs` after one to a README's folds or headings. Then look at what you changed: `python3 -m http.server`.

## Conventions

- Movement: every time and curve is a variable at the top of `site/site.css`; `Site.flow()` moves what changes place, `viewer/card.js` the card. A figure, a verdict or a warning never moves.
- In a README, never fold away what to print, a warning or what is untested; how a fold is written: `site/README.md`.
- Only the current version of a product is kept; older ones live in git history. READMEs link to commits for them.
- Every fit and clearance is unprinted until the README says otherwise; keep that honest in docs.
- Scope: storage, presentation, and sorting fired, empty cases. Nothing about reloading or live ammunition
  ("Ammo reloading" is only the name of the sorter's category).
