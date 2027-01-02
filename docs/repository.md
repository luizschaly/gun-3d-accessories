# The repository

What is in the folders of [the source](https://github.com/luizschaly/gun-3d-accessories), and how to build everything again after a change.

## What's here

| Where | What |
|---|---|
| `products.json` | The products and their categories (the home page, the menus and the search list them by it), and where retired product links go ("moved"), and which have the viewer's Custom size ("custom") |
| `calibers.json` | The seven calibers: id, name, label, colour, other names of the same cartridge (for the search), cartridge dimensions, a round's and an empty case's typical weight, how much wider than the rim or the case its holes are (`clearance`), how much shorter a fired case can be (`fired_shorter`) |
| `products/<product>/` | One folder per product: README.md, config.json, generator/, models/, viewer-meshes/ |
| `calibration/` | One print that checks the fits of the trays and the slider (pins, pocket, split joint, runner, frame corners, clip) before a set |
| `index.html`, `site/` | The home page with its live 3D, and what every page of the website shares (site/README.md) |
| `viewer.html`, `viewer/` | The 3D viewer (manual: docs/viewer.md; code: viewer/README.md) |
| `print.html`, `print/` | The printing list over all products, its plates for the reader's printer and the guide to print them (print/README.md) |
| `docs/` | These pages; _layouts/ and _data/docs.json are the page around them and their list |
| `404.html`, `search.json` | The page for a wrong address, and the docs' text for the search |
| `assets/` | Pictures, icons, the link preview |
| `_config.yml` | The website's settings for GitHub Pages |
| `tools/build_all.py` | Rebuilds every product from its generators in order, then runs the steps below |
| `tools/ammo.py` | Reads calibers.json for every generator and the sorter's test, and stops when a size is missing or can't be right |
| `tools/ammo_test.py` | Checks that, and that they all use the table's sizes (python) |
| `tools/configpack.py` | Reads and writes the packed config.json files (templates, variants; see products/README.md) |
| `tools/letters.py` | Writes viewer/letters.js, the letters that Custom size cuts into its parts |
| `tools/print_3mf.py` | Writes the print-ready 3MF projects (one per print) from the STL files |
| `tools/viewer_meshes.py` | Makes the small copies of the models the viewer downloads |
| `tools/strips.py` | Orders a mesh's triangles and vertices so the two above write small files |
| `tools/strips_test.py` | Checks that order, and what the two write with it (python) |
| `tools/releases.py` | Publishes the STL files: one GitHub release per product version, a ZIP per caliber |
| `tools/estimates.py` | Warns when a slicer estimate's file changed (fingerprints in tools/estimates.json) |
| `tools/pages.py` | Writes the home page's cards, the tables of what each caliber takes, the navbar on every page, and search.json |
| `tools/stamp.py` | Puts the site's files' fingerprints in the pages, so browsers don't mix old and new ones |
| `tools/check.py` | Checks that every file a config.json names exists, and every print file that a README, these pages or a config.json's words name, that every product has a category, that the two above are up to date, and that no two scripts of one page use one name |
| `tools/site_test.js` | Works the website in a browser: every page of the viewer, every step of how a product goes together, the printing list and its guide, a phone, windows of every width, the home page and its live 3D (node, Playwright) |
| `tools/print_test.js` | Checks the printing list's scripts: what each choice takes, the packing and the files written (node) |
| `tools/slicer_check.py` | Slices those files with PrusaSlicer and OrcaSlicer and compares what comes out with what should (python, the slicers) |
| `tools/strength_test.js` | Checks the viewer's stress sums against exact answers (node) |
| `tools/carve_test.js` | Checks the viewer's Editor against volumes worked out by hand (node) |
| `tools/custom_test.js` | Checks Custom size's sums and shapes, for every caliber over many sizes and counts (node) |
| `tools/kit_test.py` | Makes the slider's parts at other sizes from its kit and holds them against its generator's |
| `tools/exports.py` | Says whether what Custom size is told (`custom.json`, `kit.gz`, `measured.json`) is still what the generators make; `check.py` asks it. `exports_test.py` tests it |
| `tools/custom_truth.py` | Writes a product's parts at a size of one's own, as its generator makes them, to hold Custom size's against; `--check` tests that and the sizes' limits |
| `tools/build_wasm.sh` | Builds the C++ part of Stress |
| `tools/pictures.js` | Takes the website's pictures from the viewer (node, Playwright) |

**Only the current version is kept.** Each product has one version, in `products/<product>/models/<version>/`; a new
version replaces it, and older versions and prototypes stay in the repository's history (`git log -- products/<product>`).

**The STL files are not in git.** They are big and the generators make them again, so they are in the
[releases](https://github.com/luizschaly/gun-3d-accessories/releases), and `build_all.py` puts them in the `models/` folders of your copy. In
git are the 3MF projects, the foam's cut sheets and the viewer's small copies of the shapes. Until December 2026 the STL files were there too, and
the history still has them: `git clone --depth 1` leaves it out.

## Change something

- **A caliber:** edit [`calibers.json`](../calibers.json), the one place its name, label, colour, dimensions, clearances and weights are written.
  After a change to a case's size run the sorter's test again before you rebuild: `python3 products/cartridge-sorter/simulation/record.py`, about 15 minutes.
- **A shape:** edit the product's generator. Models, configs and the viewer's meshes are written by it: don't edit them by hand.
- **A product:** see [Products and configs](../products/README.md).

Then rebuild.

## Rebuild

```
pip install -r products/cartridge-inserts/generator/requirements.txt
python3 tools/build_all.py
```

It runs every generator in the order they depend on each other (cartridge inserts, their split halves and the foam deck; the
cartridge slider with both drawers; the pocket can; the cartridge sorter's parts, but not its recorded pours: those take minutes; the calibration plate), then the steps listed above, from
`letters.py` and `print_3mf.py` to `check.py`. It takes about 8 minutes on four cores, and with nothing changed it leaves `git status` clean.
The generators need manifold3d, trimesh, numpy, matplotlib and mujoco, and `print_3mf.py` needs deflate.

## Publish the STL files

`python3 tools/releases.py` compares the releases with the models described here, and `--publish` replaces the ZIPs that are behind (it needs GitHub's
`gh` command, signed in, the models built and your commit pushed). Without `gh`, `--pack <folder>` writes the ZIPs and a page with a link
for each release, its name and notes filled in: drop the ZIPs on it and publish. Do it after a change to a model: for a new version before it gets to `main`, because the
site links to the new release, otherwise after.

## Slicer estimates

Each print time and filament mass in a `config.json` was read off PrusaSlicer for one file.
`tools/estimates.json` keeps a fingerprint of that file per estimate; `python3 tools/estimates.py` lists the estimates
whose file has changed since. Slice those again, update the estimate, then `python3 tools/estimates.py --record <key>`.
