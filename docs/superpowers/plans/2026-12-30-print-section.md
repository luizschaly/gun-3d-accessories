# Print Section Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A printing list over all products that turns into a guide and full, correctly counted plates for the reader's printer, in place of the Build it tab.

**Architecture:** A new page, `print.html`, with small classic scripts in `print/`. One adapter reads the configs; a worker packs outlines on plates; a 3MF reader and writer reuses the meshes in the site's own 3MF files. The viewer keeps only the 3D assembly, as a page without a tab.

**Tech Stack:** Plain JavaScript and CSS (no build step), Node for tests, Playwright for the site test, PrusaSlicer and OrcaSlicer command lines for proof.

**Spec:** `docs/superpowers/specs/2026-12-30-print-section-design.md`

## Global Constraints

- Work only in this worktree, on `feat/build-print`. No pull request.
- Don't edit `viewer/render.js`, `shade.js`, `mesh.js`, `stack.js`, `space.js`, `products.json`, `calibers.json`, any `config.json` or any generator. Keep changes to `viewer.html`, `index.html`, `viewer/products.js`, `_data/docs.json` to the lines a task names: Session 1 edits them too.
- No product id anywhere in `print/`, except in `STAND_IN` in `print/parts.js`.
- Each script in `print/` puts one name in the global scope (`Parts`, `PrintList`, `Printers`, `Pack`, `ThreeMF`, `Guide`), and ends with `if (typeof module !== "undefined") module.exports = <name>;`.
- 5 mm between pieces, brims included. Quarter turns only. One material, one colour, one filament-change height for each plate.
- Test scripts may open 3MF files (the owner said so on 2026-12-30). Nobody prints their contents to the terminal.
- Colours, type, times and curves come from `site/site.css`. A figure, verdict or warning never moves. Sentence case, plain words. Every fit is called unprinted.
- After a change in `viewer/`, `site/` or `print/`: `python3 tools/stamp.py`; after one to `index.html`, a README or `docs/`: `python3 tools/pages.py`.
- Commit messages end with the two attribution lines of commit `9de2836`.

## Review Focus

1. A shared link that is cut off, or names a product, caliber or variant that is gone: what can be read is offered, what can't is named, and the reader's own list is untouched. (Task 2)
2. Storage blocked, as in a private window: the list works until the page closes. (Task 2)
3. Quantities typed as nothing, 0, 2.5 or 5000: whole numbers from 0 to 999, and an order of 500 pieces doesn't freeze the page. (Tasks 2, 3)
4. The line drops while the files are fetched: no half-filled download; it says what is missing and offers to try again. (Task 6)
5. A free bed size of 0, letters, or smaller than any piece: refused, or every piece that doesn't fit is named. (Tasks 3, 5)

## Types

```
Choice  {product, caliber, variant, front, n, extra: {pieceKey: ±n}}            one row of the list
        {product, wall: {frames, drawers: [[caliber, variant, front, n]], joints: {id: n}}, n: 1, extra}     a Playground wall
Piece   {key, id, name, group, qty, file, material, color, profile: {walls, infill, top, bottom}, brim, change, once, order,
         figures: {"0.4": {g, t}, "0.6": {g, t}}, mesh: {archive, index}, halves: [Piece] | null, note}     t: minutes; archive: path from the root
Bed     {w, d, h, off: [[x0, y0, x1, y1]]}                                         off: where nothing may lie
Settings {printer, bed: Bed, slicer: "prusa"|"bambu"|"orca"|"other", nozzle: "0.4"|"0.6", colours, petg: [pieceKey], same: {color: color}}
Plate   {material, color, change, tests, pieces: [{piece, x, y, turn}]}            mm from the bed's front left corner to the piece's middle; turn: 0|90|180|270
```

`mesh.index` is the piece's place in the plate's `parts` list, or in its `on` list written out: `print_3mf.py` writes the objects in that order.

---

### Task 1: The adapter

**Files:** Create `print/parts.js`, `tools/print_test.js`.

**Interfaces**
- Consumes: `expandCal`, `isObj` (`viewer/config.js`); the configs.
- Produces: `Parts.pieces(cfg, path, choice) -> Piece[]` (`qty` for one unit), `Parts.wall(cfg, path, frames) -> Piece[]`, `Parts.steps(cfg, choice) -> [{category, buy: [[what, how much]], pieces: [pieceKey], steps: [{title, say, warn, at}]}]` (`at`: the step's index in the assembly), `Parts.buy(cfg, choice) -> [[what, how much]]`, `Parts.choices(cfg) -> {calibers, variants, fronts, unit}`.
- `tools/print_test.js [part]` runs `adapter`, `list`, `pack`, `files`, `order`; it prints `ok`/`FAIL` lines like `tools/site_test.js` and exits 1 on a failure.

- [ ] Write the tests `adapter`: the slider, 9mm Luger, `insert`, `knob` has 38 pieces, 678.4 g and 57 h 11; two of its frames need 1 column (base 1, feet 2, cover 1, tie 1, pin 1, clips 6). The inserts, 9mm Luger, have 5 pieces: tray, cassette, lid and 2 rail columns; `halves` of the tray is 2 pieces. The sorter's pieces for `insert` and `motor` equal its `print_parts` with their `qty` for that variant. Every piece of every product, caliber, variant and front has a name, group, material, colour, archive and index.
- [ ] Add a made-up product with none of the new fields (one category, named by its `unit`), and one whose parts have `id`, `name`, `group`, `qty`, `file`, `material`, `color`: those win over the fallbacks.
- [ ] Add the category test. Slider: `Drawers, Frames, Wall, Drawers continued, Carrying`. Inserts: `Trays, Supports`. Sorter: the seven of the spec. Every assembly step of today is in exactly one category, in today's order.
- [ ] Run `node tools/print_test.js adapter`: it fails. Implement. The wall sums are `wallFor()` in `viewer/planner.js`; the trays' assembly has no steps in the config, so its words are lifted out of `trayAssembly()` in `viewer/anim.js` into a function both use.
- [ ] Run again: it passes. Commit.

### Task 2: The list

**Files:** Create `print/list.js`. Test: `tools/print_test.js`, part `list`.

**Interfaces**
- Produces: `PrintList.all() -> Choice[]`, `.add(choice)`, `.set(i, n)`, `.setPiece(i, key, n)`, `.remove(i)`, `.count() -> number`, `.settings(patch?) -> Settings`, `.order(configs) -> {pieces: Piece[], missing: string[]}` (`qty` for the whole order), `.link() -> string`, `.fromLink(hash) -> {list, settings, lost: string[]}`, `.done(plateKey, on?)`; the event `printlist` on `document` after each change. Storage key `print.list`.

- [ ] Write the tests: adding the same choice twice gives one row with the sum; 2 frames of 9 mm and 1 of .45 give 3 of the shared frame as one piece; an extra of +2 knobs stays +2 when `n` goes from 2 to 3; `""`, `0`, `2.5`, `5000` become 0, 0, 2, 999; tests count once however many frames; pieces with other material, colour, profile or brim stay apart; a link gives the same order back; a cut-off link and one with an unknown product give `lost` and change nothing; storage that throws still works in memory; ticks are gone after the order changes.
- [ ] Fail, implement, pass, commit.

### Task 3: Packing

**Files:** Create `print/pack.js` (also the worker), `print/printers.js`. Test: part `pack`.

**Interfaces**
- Produces: `Pack.outline(vertices, triangles, brim) -> {w, d, h, bits}` (1 mm dots); `Pack.plates(pieces, outlines, bed, settings) -> {plates: Plate[], unfit: [{piece, needs: [w, d, h]}]}`; as a worker, `postMessage({id, pieces, outlines, bed, settings})` answers `{id, plates, unfit}`. `Printers.LIST: [{id, name, bed: Bed, slicer}]`, `Printers.free(w, d, h) -> Bed | null`.

- [ ] Write the tests with made-up outlines: six of one square come on one plate when they fit; an L-shape takes a square into its corner; 5 mm stays between all pieces and to every `off` area; nothing passes the bed or its height; a turned piece only at quarter turns; two materials, two colours or two change heights never share a plate, `same` merges colours; test pieces are on the first plates; else plates follow `order`; a piece too large is in `unfit` with its size, and its `halves` are used when they fit; no plate's pieces all fit on the others; 500 pieces on 256 mm take under 20 s; the same input gives the same plates; `Printers.free` refuses 0, letters and more than 1000.
- [ ] Fail, implement (largest first, first plate with room, then try to empty the smallest plate into the others), pass, commit. Printers: published bed sizes only, each with its source in a comment.

### Task 4: 3MF files, proven in a slicer

**Files:** Create `print/threemf.js`, `tools/slicer_check.py`. Test: part `files`.

**Interfaces**
- Produces: `ThreeMF.read(buffer) -> Promise<[{name, vertices: Float64Array, triangles: Uint32Array}]>`, `ThreeMF.write(plates, meshes, settings) -> Promise<[{name, data: Uint8Array}]>` (one file for each plate, or one for all), `ThreeMF.zip(files) -> Uint8Array`, `ThreeMF.PROVEN: {prusa, bambu, orca: boolean}`.

- [ ] First, find what each slicer keeps. PrusaSlicer 2.7.2 is in Ubuntu's `universe`; OrcaSlicer and Bambu Studio may be in the Nix cache (`cache.nixos.org` is reachable). Write a two-plate file by hand with one setting that differs for each object, slice it, and look in the G-code for walls, infill, brim, filament and the filament change. An hour at most for Orca and Bambu together; then write down what couldn't be had.
- [ ] Write the tests: `read` gives every object of one 3MF of each product, with as many triangles as the file says; what `write` makes, read back, has every piece as often as it is on the plate and where the plate puts it (0.01 mm); six of one piece are one mesh placed six times; settings, brims and the change height are in it; with a 0.6 mm nozzle no part has more than 2 walls; the ZIP opens with Python's `zipfile`.
- [ ] Fail, implement, pass. `PROVEN` is true only for what the first step showed; an unproven slicer gets the plain form.
- [ ] `tools/slicer_check.py <folder>` slices every file there with the slicers that are installed and compares object counts and settings. Commit, with what was proven in the message.

### Task 5: The printing list page

**Files:** Create `print.html`, `print/page.js`, `print/print.css`. Modify `tools/stamp.py`, `tools/check.py`, `tools/pages.py` (the page and its navbar). Test: `tools/site_test.js`, part `print`.

**Interfaces**
- Consumes: Tasks 1 to 4. Produces: the addresses `print.html#list`, `#guide`, `#see/<product>/<caliber>/<variant>/<front>`, `#share/<link>`.

- [ ] The controller first draws the finished screens on the canvas (list, settings, guide, empty list, phone); the implementer follows them with the frontend-design skill.
- [ ] Write the site tests: a product's and a piece's quantity by button and by typing; Remove; the wall's row there and gone; settings kept after a reload; a free bed of 0 refused; what doesn't fit named before Print; Fewer colours lowers the number of plates; the bed comparison has 180, 220, 256, 300 and 350; a shared link asks before it replaces; the empty list says how to add; by keyboard alone; at 390 px nothing is wider than the page.
- [ ] Fail, implement, pass. Run `python3 tools/check.py`. Commit.

### Task 6: The guide and its files

**Files:** Create `print/guide.js`. Modify `print.html`, `print/print.css`. Test: `tools/site_test.js`, part `print`; `tools/print_test.js`, part `order`.

- [ ] Write the test `order`: 2 slider frames 9 mm knob, 1 of .45 pull, 3 inserts, 1 sorter with crank, tests on, for beds of 180, 220, 256 and 350 mm and each kind of file. Open the files made: every piece as often as the configs say, all in the bed and under its height, none nearer than 5 mm, one material and colour for each plate, and `unfit` names exactly the pieces that are larger than the bed.
- [ ] Write the site tests: the four parts of the guide in order; each product's categories with their three steps, the Printing step naming the plates that hold its pieces; ticks kept after a reload; the shopping list and its copy; a reprint of 2 pieces makes a file with 2 pieces; the download's names and count; with one 3MF refused by the server there is no download, its product is named and Try again works; `#see/…` shows one product's steps and changes no list.
- [ ] Fail, implement, pass. Run `tools/slicer_check.py` on the files of `order`. Commit.

### Task 7: The viewer: no Build it tab, Add to printing list, 3D assembly

**Files:** Modify `viewer.html` (the tab, the build faces, the button), `viewer/products.js` (`PAGES`, `MODES`, the old address), `viewer/build.js`, `viewer/prints.js`, `viewer/commands.js`, `site/site.js` and `index.html`'s navbar (the list's count). Delete `viewer/printing.js`, and of `viewer/planner.js` what nothing uses. Test: `tools/site_test.js`: `build` becomes `assemble`; `pages`, `onecard`, `prints`, `phone` where they name Build it.

- [ ] Write the site tests: every page of every product has Add to printing list, which adds the caliber, variant, front and number on show; the navbar's count is right on the viewer, home and docs; old `#…/build/…` links open `print.html#see/…`; `#…/assemble/…` plays every assembling and carrying step of today in order under its category; Watch it in 3D and back keep the place; a Playground wall in the list has the pieces of its own print list.
- [ ] Fail, implement, pass. A changed part: the button says that the list prints the standard part. Commit.

### Task 8: Docs, whole test, merge notes

**Files:** Modify `docs/viewer.md`, `viewer/README.md`, `products/README.md` (what a new product needs for its categories), `README.md`, `CLAUDE.md`'s map, `_data/docs.json`; create `print/README.md`.

- [ ] Update every mention of Build it. Run `python3 tools/pages.py`, `stamp.py`, `check.py`, `node tools/print_test.js`, and all of `node tools/site_test.js` in the background. Fix what fails; note what failed before this branch, tested at `79befad`.
- [ ] Look at every new screen at desktop and phone size. Write what Session 1 has to know in `print/README.md`: the fields the adapter takes and `STAND_IN` to delete. Commit and push.

## Who does what

| Task | Model, effort | Why |
|---|---|---|
| 1 Adapter | Opus, high | Every count depends on it, and the configs are intricate |
| 2 List | Sonnet, medium | Small and fully specified |
| 3 Packing | Opus, high | An algorithm where a small mistake ruins a print |
| 4 3MF files | Opus, high | Undocumented formats, to be proven by trying |
| 5 List page | Opus, medium | Design judgement, on finished drawings |
| 6 Guide | Opus, medium | The same, and ties all the parts together |
| 7 Viewer | Opus, high | Removing things from dense code that other pages use |
| 8 Docs | Sonnet, medium | Mostly words and running tests |
| Review of each task | Sonnet, high; Opus, high for 1, 3, 4 and 7 | The riskiest get the strongest reader |
| Review of the whole | Opus, high | Last check before the merge |

Tasks run one after another. Each choice is told again, in a line, when its agent starts.
