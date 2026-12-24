# Gun 3D accessories

3D-printable cartridge storage: Python generators (manifold3d, trimesh) write STL/3MF files and each product's
`config.json`, and a WebGL viewer without a build step (`viewer.html` + `viewer/`; its libraries are MuJoCo, for Try it, and Manifold, for the Editor) shows them. GitHub Pages serves `main`.

## Map

- `products.json`: the products (viewer menu); `moved` sends retired product links to a variant.
- `calibers.json`: the six calibers' name, label, colour, cartridge dimensions and a round's typical weight. Edit calibers here, then rebuild.
- `products/cartridge-inserts/`: stackable trays, v10. Variants `insert` (standard) and `foam` (foam deck, the default).
  Generators in `generator/`: `build.py` (tray, supports), `split.py` (halves), `build_foam.py` (foam deck), shared
  geometry in `geometry.py`, `layout.py`, `foam.py`.
- `products/cartridge-slider/`: modular slider boxes, v11. Variants `insert` (standard drawer, a light tray with a click-in hole deck) and `foam` (foam drawer).
  `generator/slider.py` holds the geometry and checks; the box's parameters are the UPPER_CASE constants near its top
  (`set_caliber()` sizes the per-caliber ones). `generator/build.py` exports both drawers, a second sleeve for columns, and the base, key and stop bumper (`models/v11/accessories/`), and writes the config, with
  the hand-entered slicer estimates in `SLICED`.
- `products/cartridge-sorter/`: a machine that sorts fired, empty cases, v1; a design, nothing printable yet.
  `simulation/sorter_sim.py` is the design and its physics test (MuJoCo); `simulation/record.py` records its pours for the
  viewer's Simulate page (`pours/`, about 5 min; rerun it after any change to the test); `generator/build.py` writes the
  display models, taken from the test's geometry, and the config.
- `calibration/`: one plate that tests every fit. Its README maps each test to the constant it tunes.
- `tools/`: `build_all.py` (rebuild everything), `pool.py` (one caliber per process; the generators use it), `configpack.py` (config read/write), `print_3mf.py`,
  `viewer_meshes.py`, `estimates.py`, `stamp.py`, `check.py`, `build_wasm.sh` (Stress's C++), and two node tests of the viewer's workers: `strength_test.js` (Stress), `carve_test.js` (Editor).
- `viewer/`: the viewer's classic scripts, loaded in order by `viewer.html`, its styles and font, and `mujoco/` and `manifold/`, the published libraries (don't read or edit them) (see `viewer/README.md`);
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
- `products/cartridge-sorter/pours/`: written by `simulation/record.py`. Never leave out a bad pour.
- `products/*/models/**` (STL, 3MF, SVG, `checks.json`), `products/*/viewer-meshes/**`, `tools/estimates.json`.
- To change any of these, change the generator (or `calibers.json`) and rebuild.

## Build and check

```
pip install -r products/cartridge-inserts/generator/requirements.txt
python3 tools/build_all.py        # about 1 min on 4 cores; ends with estimates.py and check.py
git status                        # with no design change, nothing may differ
```

- One generator alone: `python3 products/cartridge-inserts/generator/build.py 9mm-luger`. Then run the ones after it
  in `tools/build_all.py`'s order.
- When `tools/estimates.py` reports a changed file, its slicer estimate needs re-slicing by hand; say so, don't invent
  numbers.
- After any change in `viewer/`, run `python3 tools/stamp.py`: `viewer.html` links each file with its fingerprint
  (`?v=…`), so browsers don't mix a new page with cached old scripts (a blank screen). `check.py` fails without it.
- `viewer/config.js` mirrors `tools/configpack.py`'s expansion rules; change both together.
- After a change to `strength.js` or `carve.js`: `node tools/strength_test.js`, `node tools/carve_test.js`. After one to
  `strength.cpp`: `sh tools/build_wasm.sh` first (it needs `pip install ziglang`), and both `node tools/strength_test.js` and `… plain`.
- Viewer check: `python3 -m http.server`, open `viewer.html` with Playwright and watch the console. Try every product,
  both variants, every page (Editor with a change to a part, Try it, Build it with its Plan, Stress, the playground and its shelf), a phone size, the three styles (View options), the sorter's Simulate and an old link (`#foam-cartridge-slider/playground`, `#v8/45-acp/insert/1`).

## Conventions

- Only the current version of a product is kept; older ones live in git history. READMEs link to commits for them.
- Every fit and clearance is unprinted until the README says otherwise; keep that honest in docs.
- Scope: storage, presentation, and sorting fired, empty cases. Nothing about reloading or live ammunition.
