# Custom sizes Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A page in the viewer where an ammo type and a size or count give a printable insert, drawer or pocket holder, live in 3D.

**Architecture:** Three layers, each a classic script. `viewer/fit.js` does the sums (inputs, layout, messages, matching sizes) and knows no shapes. `viewer/make.js` turns its plan into solids with Manifold, in a worker. `viewer/custom.js` is the page. Node tests load the first two as the browser does.

**Tech Stack:** Plain JavaScript, Manifold 4.0.0 (`viewer/manifold/`), the viewer's own card and renderer; Python only for the letters' outlines and the site's tools.

**Spec:** `docs/superpowers/specs/2027-01-01-custom-sizes-design.md`

## Global Constraints

- Sizes and clearances come from `calibers.json`. No caliber's id, size or exception in the new code; a made-up eighth works.
- Least wall between holes and to an edge 1.6 mm; least wall anywhere 0.8 mm. Overhangs 45° or steeper, or a bridge of at most 12 mm. No supports.
- Boxes and frames 10 to 500 mm each way; rounds 1 to 500; multiple 1 to 500, 50 at first; pocket at most 110 × 75 mm from above, 12 rounds at first.
- An impossible input gives its message, no model and no download. The stop is never left out.
- A caliber changed by hand keeps its size: only **Match the others**, pressed for it, sets it back.
- Every fit is described as unprinted. No grams of plastic or print times on the page.
- No change to the ready-made products' models, `config.json`, or the printing list. No new interface patterns: the card, the line-up, number fields, segmented choices, `notes`.
- Words in the site's voice: short, plain, British spelling as in the README.md files. Work on `claude/beautiful-dirac-82y0l2`; no pull request, nothing to `main`.

## Review Focus

- A half-typed number ("1" on the way to "150", an empty field): no error flash that jumps the card, the old model stays until there is a new one. (Task 5)
- Comma decimals ("90,5"), spaces, and "90mm": read as 90.5 and 90. (Task 2)
- Typing fast: an older, slower answer never replaces a newer one. (Task 5)
- A drawer whose shared size is too low for the .308, and then the first caliber made taller: the .308 follows again at the shared height. (Task 2)
- A link with a caliber or number that isn't valid: the page opens on usual values and says what it left out. (Task 5)

---

### Task 1: Leftovers from section 1

**Files:** Modify `tools/ammo.py`, `tools/ammo_test.py`, `products/cartridge-sorter/simulation/sorter_sim.py`.

**Interfaces, produced:** `ammo.problems()` also reports `name`, `label` (text, not empty) and `color` (`#rrggbb`).

- [ ] **Step 1: Failing tests:** an entry without `name`, with `label: ""`, with `color: "red"` gives `"9mm-luger: name is missing"`, and lines that start `"9mm-luger: label "` and `"9mm-luger: color "`.
- [ ] **Step 2: See them fail,** then add the checks.
- [ ] **Step 3: Take today's numbers out of the tests:** expected holes, clearances and weights are worked out from the entry (`rim + over_rim`), so a changed clearance passes. Prove it: with `over_rim` 1.2 for the 9mm in a scratch copy of the table, only the tests of generated files may fail.
- [ ] **Step 4: The sorter's stop** for a caliber it has no station for says: `"the sorter has no station for <name>: it sorts seven calibers"`. `record.fingerprint()` covers this file, so change it only if the fingerprint can stay true: if the edit changes it, put the check in `generator/build.py` before the simulation is imported instead.
- [ ] **Step 5:** `python3 tools/ammo_test.py`, `python3 tools/check.py`; `git status` shows no generated file. Commit.

### Task 2: The sums

**Files:** Create `viewer/fit.js`, `tools/custom_test.js`.

**Interfaces, produced** (one global, `Fit`; `module.exports` for Node). `cal` is an entry of `calibers.json`. Lengths in mm.
- `Fit.read(kind, raw) -> {input} | {bad: {field: text}}`; kinds `"insert"`, `"drawer"`, `"pocket"`; fields `width`, `depth`, `height`, `count`, `multiple`, and `by: "count" | "size"` for a drawer.
- `Fit.plan(kind, input, cal) -> {kind, cal, count, most, holes: [[x, y]], hole, size: [w, d, h], beds: [{part, w, d, h}], says: [text], …measures make.js needs} | {error: text}`. `most`: what fits without the multiple. `beds`: each part as it prints.
- `Fit.bed(plan, printer) -> text | null`: the warning; `printer` is `{name, bed: {w, d, h}}` or null. A quarter turn is allowed.
- `Fit.match(calibers)`: the drawers' sizes: `.set(id, input)`, `.of(id) -> {input, own, leader}`, `.follow(id)`, `.text() -> string`, `.load(string) -> [what was left out]`.

**Measures:**
- Hole pitch: inserts, a hexagon `d = rim + over_rim` across flats, flats facing ±x; drawers and pocket, a circle `case_base_diameter + over_case`, pitch at least hole + 1.6 and rim + 0.7.
- Insert: box − 1.0 mm each way; height `min(0.45 × overall length, 30) + 1.6`.
- Drawer, across: frame wall 4.6, then 5.0 for rail and stop, each side; so its body is the frame's width − 19.2. Along: front plate 3.0, frame's back 2.0, 0.6 free behind the drawer. Up: wall 4.6, ledge 2.0, drawer floor 1.6, the round, 1.0 free, wall 4.6.
- A nose-down hole block is as high as `least_deck_top()` in `products/cartridge-inserts/generator/nose.py` says, by the same formula.
- Pocket: cap wall 1.6, 0.25 all round between cap and neck, neck wall 1.6, 1.2 floor and roof, 0.8 over the longest round.

**Layout search:** try both directions, every number of rows and holes a row, staggered (equal or alternating rows) and square. A pattern counts if all walls are at least 1.6 mm. `most` is the best count. For the wanted count take the pattern that still holds it with the thickest least wall once spread evenly over the room; leave surplus places off the last row, which stays centred. Drawers by count: among patterns whose frame is within 5 % of the smallest area from above, the squarest.

- [ ] **Step 1: Failing tests** in `tools/custom_test.js sums`:

```js
const at = (kind, raw, id = "9mm-luger") => Fit.plan(kind, Fit.read(kind, raw).input, T[id]);
// reading
same(Fit.read("insert", { width: "90,5", depth: " 255mm", multiple: "50" }).input, { width: 90.5, depth: 255, multiple: 50 });
for (const width of ["", "x", "0", "-5", "9.9", "500.1"]) ok(Fit.read("insert", { width, depth: "255", multiple: "50" }).bad.width);
ok(Fit.read("pocket", { count: "12.5" }).bad.count);
// inserts: never fewer than today's tray in today's box
for (const c of TABLE) ok(at("insert", { width: "90", depth: "255", multiple: "1" }, c.id).most >= TODAY[c.id]);   // capacity, from the inserts' config.json
same(at("insert", { width: "90", depth: "255", multiple: "50" }).count, 100);
ok(/multiples of 50/.test(at("insert", { width: "60", depth: "60", multiple: "50" }).error));
// drawers
const d = at("drawer", { by: "count", count: "120", multiple: "50" }); same(d.count, 150); ok(d.says.some(t => /120 isn’t a multiple of 50/.test(t)));
same(at("drawer", { by: "size", width: d.size[0], depth: d.size[1], height: d.size[2], multiple: "50" }).count, 150);
ok(at("drawer", { by: "count", count: "1", multiple: "1" }).size.every(x => x >= 29));
// pocket
same(at("pocket", { count: "13" }).count, 13); ok(/still fits a pocket/.test(at("pocket", { count: "400" }).error));
```

- [ ] **Step 2: A property test** for every caliber and a made-up eighth (rim 14, base 13.5, case 50, overall 65), over sizes 10 to 500, counts and multiples, and 300 random inputs from a fixed seed: `count % multiple === 0`, `holes.length === count`, every wall ≥ 1.6 − 1e-6, all holes inside. Every least size in an error works, and 1 mm less gives the error again.
- [ ] **Step 3: Tests of `match`:** set 9mm to 108 × 175 × 90: all others follow. Set the .45 to its own: it is `own`. Set 9mm again: the .45 is unchanged, the rest follow. `follow("45-acp")` brings it back. 9mm by count 50: the .308 gets the same width and depth and its own least height; 9mm then set 100 high: the .308 is 100 high. `load(text())` gives the same state; `load("nope:1x2")` leaves it out and says so.
- [ ] **Step 4: See them fail; write `viewer/fit.js`;** `node tools/custom_test.js sums` passes. A plan takes under 50 ms. Commit.

### Task 3: Shapes: insert and pocket holder

**Files:** Create `viewer/make.js`, `viewer/letters.js` (written by a new `tools/letters.py`). Modify `tools/custom_test.js`, `tools/build_all.py` (runs `letters.py`).

**Interfaces:**
- Consumes: `Fit.plan()`.
- Produces: `maker()`, a self-contained function for the worker, as `carver()` in `viewer/carve.js` is: in `{id, wasm}` once, then `{id, plan}`; out `{id, parts: [{id, name, qty, P, I, at: [x, y, z], turn: [rx, ry, rz], file}]}`, lying as they print; `at` and `turn` put them together. `LETTERS`: `{cap, glyphs: {char: {wide, loops}}}` for what names and labels can hold: A to Z, a to z, 0 to 9, space, `. - / & ×`.

**Shapes:** the spec's; the insert's holes as in `geometry.py`'s `hole_cutter` (lead-in 0.6, a round opening `max(rim − 2, 3.5)` in the floor), its edges chamfered 1.0 at the top and 0.6 at the bottom. Finger notches 20 mm wide where no hole comes nearer than 1.6 mm. The cap holds with two bumps 0.35 mm high in a groove, on the long sides, 45° both ways. Names 0.5 mm deep, letters at least 4 mm high, else left out with a line in `says`.

- [ ] **Step 1: Failing tests** in `custom_test.js shapes`, for every caliber and the eighth, at a small, a usual and a large size: each part's status is fine, `decompose()` gives one piece, its bounds equal `plan.beds` within 0.01 mm, its lowest face is at 0 and its volume is over 0; `printable(part)`: no face that looks down by more than 45° from upright unless it lies on the bed or is a bridge of at most 12 mm; a stand-in round (rim, case, overall length from the table) in every hole overlaps nothing, its neighbours and the cap included.
- [ ] **Step 2: See them fail;** write `letters.py`, `letters.js` and `make.js`; they pass. Prove that `printable()` can fail: a plate on a stem must be refused.
- [ ] **Step 3: Speed** in node: 100 rounds under 0.5 s, 500 under 3 s. Commit.

### Task 4: Shapes: the drawer, its frame and clips

**Files:** Modify `viewer/make.js`, `tools/custom_test.js`.

**Interfaces:** `maker()` also answers a drawer's plan: parts `drawer`, `frame`, `clip` (`qty: 2`); adds `slide: {stop, free}`, mm the drawer comes out to its stop and in all.

**Shapes** (x across, y from the front back, z up):
- The drawer's rail is a flange at its underside, 3.0 wide and 3.0 high, as long as the drawer: it starts on the bed. In the frame it runs between a ledge 2.0 high and one over it, 0.4 free.
- The stop: in the frame, near its front, a block between the two ledges on each side, 1.6 out from the wall. On the drawer, a tongue cut out of the flange, 1.2 thick, at least 16 long, bends inwards; its bump stands 1.6 past the flange and meets the block when two thirds of the drawer are out. Then the tongue's free part is in front of the frame, where a finger presses it. Bump and block overlap at least 1.0 with all play on one side; the bend's strain stays under 1 % (`1.5 × thick × way / length²`).
- The frame prints standing on its back: ledges and grooves run upward, the block bridges between the ledges.
- Clip grooves: a dovetail in the middle of each outside face along its whole depth, 2.4 deep, leaving 2.2 of the wall; clips 0.2 smaller all round, at most 40 long.
- The front, 3.0 thick, covers the frame's face, 0.5 smaller all round; its hood stands out 10, its underside at 45°.

- [ ] **Step 1: Failing tests** in `custom_test.js drawers`: all of Task 3's checks for the three parts; the drawer, with its rounds, moved from shut to `slide.stop` in 20 steps overlaps nothing; 1 mm further the bump meets the block; with the tongues pressed it comes out whole; at the stop a third of its depth is inside; the clip joins two frames of the same width and depth one above the other, and two of the same height and depth side by side, without overlap, and two calibers at a shared size too.
- [ ] **Step 2: See them fail; write the shapes;** tests pass, the least drawer `Fit` allows for each caliber included. If a measure here can't work, change it in `fit.js` too and say so in the report. Commit.

### Task 5: The page

**Files:** Create `viewer/custom.js`. Modify `viewer.html`, `viewer/products.js` (`PAGES.custom`, `MODES`), `viewer/viewer.css` if needed, `viewer/commands.js`, `tools/site_test.js`.

**Interfaces:** Consumes `Fit`, `maker`, `LETTERS`, `geometry()`/`asMesh()`/`posed()` (`mesh.js`), `zipped()`/`saveFile()`, `PrintList`'s chosen printer, `calibers.json`. Shown for the products `cartridge-inserts` (insert), `cartridge-slider` (drawer) and `pocket-can` (pocket): a field `"custom": "insert" | "drawer" | "pocket"` in `products.json`, so no product is named in the code.

**Addresses:** `#<product>/custom/<caliber>/…`, then `90x255,50` · `12` · for drawers `Fit.match().text()`.

- The card's main face as in the spec. Usual values at first: insert 90 × 255, drawer by count 50, pocket 12; multiple 50. For a drawer one line says whether it matches the others, with **Match the others** when it has its own size.
- A new plan is made 150 ms after the last key; only the newest answer is drawn, the old model stays till then. An error takes the model's place in words, the download goes, and the card keeps its height.
- Rounds stand in the holes; **Section**, **View** and measuring work. A drawer can be pulled out to its stop by its front.
- **Download STL:** `<product>-<caliber>-<count>.zip`, binary STL for each part (`clip_x2.stl`), and `read-me.txt`: the inputs, the parts and how many, 0.2 mm layers, 3 walls, 15 % infill, no supports, PLA or PETG, and that nothing of it was test-printed.

- [ ] **Step 1: Failing test:** a part `custom` in `tools/site_test.js`, at 1200 and 390 px: the tab is there for three products and not for the sorter; typing 90 and 255 gives 100 rounds; 20 × 20 with multiples of 50 gives the message and no download; 120 by 50 says 150; the 9mm drawer's size is the .45's, the .45 changed by hand stays when the 9mm changes, and **Match the others** brings it back; a link opens the same model, a broken one opens with a message; the ZIP holds the parts, each a closed STL; typing ten digits quickly ends on the last; nothing in the console.
- [ ] **Step 2: See it fail; build the page;** `python3 tools/stamp.py`; `node tools/site_test.js custom` passes. Look at it: pictures of all three kinds, both widths, an error, light and dark if the site has both.
- [ ] **Step 3: The rest of the site:** `node tools/site_test.js` whole, in the background. Commit.

### Task 6: Say it, and slice it

**Files:** Modify `docs/viewer.md`, `viewer/README.md`, the three products' `README.md`, `CLAUDE.md`, `docs/repository.md`; `_data/docs.json` if a card gains a link.

- [ ] **Step 1: Slice** one of each kind, small and usual, with the slicer `tools/slicer_check.py` uses. No warning of floating parts or missing supports. If no slicer can be had here, say so in the READMEs and the report; invent nothing.
- [ ] **Step 2: Docs:** what the page does, its rules for count and matching sizes, the files and their test, what is untested (every fit, the stop's tongues, clips, cap, loads, large sizes). In `CLAUDE.md`'s map and its list of checks: `node tools/custom_test.js`.
- [ ] **Step 3:** `python3 tools/pages.py`, `stamp.py`, `check.py`; `node tools/custom_test.js`; `node tools/site_test.js docs custom home`; `git status` shows no changed model. Commit and push.
