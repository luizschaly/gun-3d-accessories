# Gun 3D accessories

3D-printable cartridge storage: Python generators (manifold3d, trimesh) write STL/3MF files and each product's
`config.json`, and a WebGL viewer without a build step (`viewer.html` + `viewer/`; its libraries are MuJoCo, for Try it, and Manifold, for the Editor) shows them. GitHub Pages serves `main`:
the home page (`index.html`), the viewer, and the README.md files and `docs/` as web pages (Jekyll).

## Map

- `products.json`: the products (viewer menu); `moved` sends retired product links to a variant.
- `calibers.json`: the seven calibers' name, label, colour, cartridge dimensions and a round's typical weight. Edit calibers here, then rebuild.
- `products/cartridge-inserts/`: stackable trays, v10. Variants `insert` (standard) and `foam` (foam deck, the default).
  Generators in `generator/`: `build.py` (tray, supports), `split.py` (halves), `build_foam.py` (foam deck), shared
  geometry in `geometry.py`, `layout.py`, `foam.py`.
- `products/cartridge-slider/`: modular slider boxes, v11. Variants `insert` (standard drawer, a light tray with a click-in hole deck) and `foam` (foam drawer).
  `generator/slider.py` holds the geometry and checks; the box's parameters are the UPPER_CASE constants near its top
  (`set_caliber()` sizes the per-caliber ones). `generator/build.py` exports both drawers, a second sleeve for columns, and the base, key and stop bumper (`models/v11/accessories/`), and writes the config, with
  the hand-entered slicer estimates in `SLICED`.
- `products/cartridge-sorter/`: a machine that sorts fired, empty cases by their height, v6. Variants `insert` (crank) and `motor`.
  `generator/sorter.py` is the design: the shapes a case touches, and their numbers. `generator/parts.py` makes the printed parts from them,
  `generator/build.py` writes the models and the config, with the hand-entered slicer estimates in `SLICED`; run `tools/print_3mf.py` after it (it adds each plate's layout to the config).
  `firmware/sorter/` is the motor's program for an Arduino; after a change to its `drive.h`: `g++ -std=c++11 -Wall firmware/test.cpp -o /tmp/t && /tmp/t`.
  `simulation/sorter_sim.py` is the physics test (MuJoCo) on the same shapes; `simulation/record.py` runs it and records pours for the
  viewer's Simulate page (`pours/`, about 15 min; rerun it after any change to the test or to `sorter.py`, then `build.py`). `simulation/live.py` is the same machine for the viewer's Playground (`live.json`, which `build.py` writes).
- `calibration/`: one plate that tests the fits of the trays and sliders (not the sorter's). Its README maps each test to the constant it tunes.
- `tools/`: `build_all.py` (rebuild everything), `pool.py` (one caliber per process; the generators use it), `configpack.py` (config read/write), `print_3mf.py`,
  `viewer_meshes.py`, `estimates.py`, `pages.py` (the website's numbers, navbars and search), `stamp.py`, `check.py`, `releases.py` (the STL files, in GitHub releases), `build_wasm.sh` (Stress's C++),
  `pictures.js` (takes the website's pictures from the viewer), `site_test.js` (the website in a browser), and three node tests of the viewer's workers: `strength_test.js` (Stress), `carve_test.js` (Editor), `live_test.js` (the sorter's Playground).
- `index.html` + `site/`: the home page, and the look and behaviour every page shares, the viewer included (`site.css`, `site.js`, `fonts/`); see `site/README.md`.
  The home page's 3D is the viewer in a frame (`viewer.html?embed`, `viewer/embed.js`).
- `_layouts/default.html`, `_data/docs.json`, `site/docs.*`: the page around the docs, and their list (a new README.md page goes in it). `404.html`.
- `viewer/`: the viewer's classic scripts, loaded in order by `viewer.html`, its styles, and `mujoco/` and `manifold/`, the published libraries (don't read or edit them) (see `viewer/README.md`);
  manual in `docs/viewer.md`.
- Each product's `README.md` is the design record: what was decided, what is untested.

## Generated: don't hand-edit, don't read whole

- `products/*/config.json`: written by the generators in a packed form. Read it through
  `configpack.load()` (expands templates, `variant_fields`, `patch`) or query it with `jq`; it is large.
  ```python
  import sys; sys.path.insert(0, "tools"); import configpack as CP
  cfg = CP.load("products/cartridge-slider/config.json")
  c = cfg["versions"]["v11"]["calibers"][0]; foam = dict(CP.variants(c))["foam"]
  ```
- `products/cartridge-sorter/live.json`: written by `generator/build.py`. `products/cartridge-sorter/pours/`: written by `simulation/record.py`. Never leave out a bad pour.
- `products/*/models/**` (STL, 3MF, SVG, `checks.json`), `products/*/viewer-meshes/**`, `tools/estimates.json`.
  The STL files are not in git: a fresh clone has none until `tools/build_all.py` has run, and people get them from the GitHub releases.
- `search.json`, and in the pages what stands between the `navbar`, `foot` and `calibers` comments, `data-fact` and `#facts`: written by `tools/pages.py`.
  Edit the navbar and the foot in `index.html`; it copies them to the other pages.
- `assets/site/`, `assets/preview.jpg`: `node tools/pictures.js`; take them again when the models or the renderer's look change.
- To change any of these, change the generator (or `calibers.json`) and rebuild.

## Build and check

```
pip install -r products/cartridge-inserts/generator/requirements.txt
python3 tools/build_all.py        # about 1 min on 4 cores; ends with estimates.py and check.py
git status                        # with no design change, nothing may differ
```

- One generator alone: `python3 products/cartridge-inserts/generator/build.py 9mm-luger`. Then run the ones after it
  in `tools/build_all.py`'s order (in a fresh clone run it whole first: `print_3mf.py` needs every STL).
- After a change to a model: `python3 tools/releases.py` says which release is behind, `--publish` updates it (it needs the models built and the
  commit pushed). Publish a new version's release before its commit gets to `main`, whose site links to it; a changed one's after.
- When `tools/estimates.py` reports a changed file, its slicer estimate needs re-slicing by hand; say so, don't invent
  numbers.
- After any change in `viewer/` or `site/`, run `python3 tools/stamp.py`: the pages link each file with its fingerprint
  (`?v=…`), so browsers don't mix a new page with cached old scripts (a blank screen). After one to `index.html`, a
  README.md or `docs/`, run `python3 tools/pages.py`. `check.py` fails without them.
- `viewer/config.js` mirrors `tools/configpack.py`'s expansion rules; change both together.
- After a change to `strength.js` or `carve.js`: `node tools/strength_test.js`, `node tools/carve_test.js`. After one to
  `strength.cpp`: `sh tools/build_wasm.sh` first (it needs `pip install ziglang`), and both `node tools/strength_test.js` and `… plain`.
- After a change to `machine.js` or to the sorter: `node tools/live_test.js`.
- After any change in `viewer/` or `site/`: `node tools/site_test.js` (Playwright; two and a half minutes without a graphics
  card). It works every product, both variants, every page and step of the viewer, a phone size, windows of every width, the styles,
  old links and the home page; `node tools/site_test.js build` runs one part. Then look at what you changed: `python3 -m http.server`.

## Conventions

- Only the current version of a product is kept; older ones live in git history. READMEs link to commits for them.
- Every fit and clearance is unprinted until the README says otherwise; keep that honest in docs.
- Scope: storage, presentation, and sorting fired, empty cases. Nothing about reloading or live ammunition.
