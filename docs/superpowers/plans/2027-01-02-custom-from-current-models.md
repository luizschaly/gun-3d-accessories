# Custom sizes from the current models: Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The page Custom size makes our own tray, slider and can in any allowed size, and exactly today's at today's size.

**Architecture:** The Python generators stay the one source. Each exports what the page needs: the numbers of its design and, for the slider, a kit of uncut parts with cutters. In the browser, sums (`fit*.js`) turn an input into a plan; a worker (`make*.js`) turns the plan into parts with Manifold, coarse first, then whole. Tests compare the page's parts with the generators'.

**Tech Stack:** Python (manifold3d 4.0.0), classic scripts, Manifold 4.0.0 wasm in a worker, Node tests, Playwright.

**Spec:** `docs/superpowers/specs/2027-01-02-custom-from-current-models-design.md`; for the page, links, messages and matching it builds on `docs/superpowers/specs/2027-01-01-custom-sizes-design.md`.

**Studies:** `.superpowers/sdd/2027-01-01-custom-sizes/studies/{slider,insert,can}/report.md`, with working prototypes beside them: `slider/patch_gen.py` (the generator with a size), `slider/stretch.py` (the kit and every part), `slider/assembly.py` (checks together), `insert/stretch.py` and `search.js`, `can/can.js`, `layout.js`, `mk.py`. Take over what works; write it in the project's manner.

## Global Constraints

- At today's sizes and counts every part equals today's within 1 mm³ of symmetric difference, for all calibers, kinds and fronts.
- No change to any ready-made product: after `tools/build_all.py`, `git status` shows only new files. The printing list doesn't change.
- No caliber is named in `viewer/`; what differs by caliber is in `calibers.json` or the exported numbers. A made-up eighth caliber works after a rebuild of the exports.
- No number is typed twice: a size that a generator has is exported, not copied.
- Every fit is described as unprinted. No grams or print times on the page.
- Strength: every sum at least 3; 2.8 to 3 is made with a warning; under 2.8 not made. The seal and the knob's force keep the generator's own limits. At most 2.5 kg of rounds to a drawer.
- No new interface pattern: card, line-up, number fields, segmented choices, `notes`. Words short, plain, British spelling.
- Work on `claude/beautiful-dirac-82y0l2`. No pull request, nothing to `main`, no release. Generated files are written by their tool only. Files that the permission settings keep from being read stay unread.
- Until Task 7 the page goes on with the simple shapes; each earlier task leaves the site working.

## Files

| File | Job |
|---|---|
| `products/cartridge-slider/generator/*.py` | take a size (`SLIDER_SIZE`), today's without one |
| `products/cartridge-slider/generator/custom.py` → `custom.json`, `kit.gz` in the product | limits, numbers and kit |
| `products/cartridge-inserts/generator/custom.py` → `custom.json` | the tray's numbers, today's holes |
| `products/pocket-can/generator/custom.py` → `custom.json` | the can's numbers, hole layouts |
| `viewer/fit.js` | reading inputs, shared sums, `Fit.plan`, `Fit.bed`, `Fit.match` |
| `viewer/fit-tray.js`, `fit-can.js`, `fit-drawer.js` | each product's sums; they add themselves to `Fit.kinds` |
| `viewer/make.js` | the worker: shared shapes, letters, mesh out, answers |
| `viewer/make-tray.js`, `make-can.js`, `make-drawer.js` | each product's shapes |
| `viewer/custom.js` | the page |
| `tools/custom_truth.py` | writes the generators' parts at given sizes for the tests, into a scratch folder |
| `tools/custom_test.js` | parts `sums`, `tray`, `can`, `drawer`, `together` |

## Interfaces all tasks share

- Input: `{kind, width, depth, height, count, multiple, by, foam, front, silica, ring}`; kinds `"insert" | "drawer" | "pocket"`; `foam`, `silica`, `ring` true or false; `front` `"knob" | "pull"`. Defaults: `foam: true, front: "knob", silica: true, ring: true`.
- `Fit.plan(kind, input, cal, data) -> plan | {error}`; `data` is the product's `custom.json`. A plan keeps today's fields `kind, cal, count, most, holes, size, beds, says, notes, warns`, and adds `drawers` (1 or 2).
- A product's shapes: `make[kind](plan, data, kit, fine) -> [part]`. `fine: false` leaves out knurl and takes plainer edges and holes; outside size and holes are the same.
- Worker: in `{id, plan, fine}`, out `{id, fine, parts, says}` or `{id, error}`. A part has today's fields (`id, name, qty`, mesh, pose) and `group`: `"set" | "column" | "test"`. `cut: svg` instead of a mesh is a sheet to cut by.

## Review Focus

- Kind, front or cassette switched while a model is being made: the last choice wins, and no mix of two is shown or downloaded. (Task 7)
- A pull drawer 90 mm wide, then Knob: a message with the width that works, and the typed 90 stays. (Tasks 4, 7)
- The file with the kit doesn't load: "Couldn't work it out." and Try again, not an empty page. (Task 7)
- A box of 251 × 86, typed the other way round: today's tray, turned. (Task 2)
- A phone: the whole model comes without the page reloading for lack of memory; if a size is too much, it says so. (Task 7)

---

### Task 1: The slider's generator takes a size, and its limits

**Files:** Modify the slider's generator. Create `tools/custom_truth.py`, `products/cartridge-slider/generator/custom.py` (limits only). Test: `tools/custom_truth.py --check`.

**Interfaces, produced:**
- `SLIDER_SIZE="w,d,h"`, `SLIDER_COUNT`, `SLIDER_SILICA=0` in the environment give the generator that size; without them it is today's to the byte.
- `tools/custom_truth.py OUT drawer|insert|pocket <caliber> key=value…` writes `<part>.bin` (float32 corners, int32 triangles) and `parts.json` to OUT.
- `custom.json` `limits`: `{fronts: {knob: [box], pull: [box]}, depth: [150, 225], load: 2.5}`; `box: {w: [from, to], h: [from, to], times}`, where `times` is the least strength sum in it, worked out without a cassette too.

- [ ] **Step 1:** Take `patch_gen.py`'s changes into the generator, written properly: one place in `module.py` holds the size, the rest derives from it. Hole layout by the study's `layrule.py`.
- [ ] **Step 2:** `python3 products/cartridge-slider/generator/build.py` in full; `git status` shows no model or config changed.
- [ ] **Step 3: The knob's force on a low front over 115 mm wide.** Find why the check finds no balance: sum or bolt. Correct the check if it is at fault, showing by hand at 108 and 150 that it is right. Don't change the knob's parts. If the bolt is at fault, the limit stays at what passes. Write down the finding.
- [ ] **Step 4: The map.** Run the generator's checks of seal, knob, hooks, front and wedge for Knob and Pull over width 86 to 180 in steps of 10 and at 108 and 115, height 45, 50, 53, 55, 60, 90, 95, 100; depth 150, 175, 200, 225 where it matters. Also find out whether the pull's failed checks at 86 wide are the check's fault. Cover what passes at 2.8 or more with boxes; nothing that fails may lie in one.
- [ ] **Step 5:** Stack and clip 45, 53, 60, 90 and 100 high on today's frame with the generator's own check; fix its program error at 150 wide.
- [ ] **Step 6:** `python3 tools/check.py`; commit. The report says plainly which sizes the knob and the pull can't have.

### Task 2: The insert: sums and shapes

**Files:** Create `products/cartridge-inserts/generator/custom.py`, `viewer/fit-tray.js`, `viewer/make-tray.js`. Modify `viewer/fit.js`, `viewer/make.js` (shared shapes reachable by the new files), `tools/custom_truth.py`, `tools/custom_test.js`.

**Interfaces, produced:** plan kind `"insert"` with `{blocks: [holes, holes], band, supports: [[x]], middle: bool, deck: "standard" | "light" | "full", turned: bool}`; parts `tray`, `cassette`, `cassette-lid`, `rail`, `pad` (`cut`).

- [ ] **Step 1: Failing tests of the sums** (box inside, multiple 50, `most (count)`):
  - 86 × 251: 9mm and .38 TPC 100 (100), .45 72 (50), .38 Special and .357 80 (50), .22 180 (150), .308 70 (50), the same without the cassette; with today's count the holes are `custom.json`'s, to 0.001.
  - 251 × 86 gives the same, `turned: true`.
  - 120 × 180, 9mm: 90 (50), without the cassette 102 (100). 200 × 150: .45 90 (50) → 102 (100). 300 × 400, 9mm: 720 (700).
  - Least width 84.5 with the cassette, 44 without, .308 52; each works, 0.5 less gives the message from the spec. 401 is refused.
  - Every hole 1.6 from the next and 0.8 from pocket, pins and notches, over 300 random boxes.
- [ ] **Step 2:** Export the numbers; write the sums. `supports`: one set below 146 mm of tray width, from there `max(2, floor(w / 146))`. Without the cassette a middle pair from 200 mm of tray depth.
- [ ] **Step 3: Failing tests of the shapes,** against `custom_truth.py` at 86 × 251, all calibers, Standard and Foam: each part within 1 mm³. Then, for the study's sizes with and without the cassette: one closed piece each, within its size, nothing overlaps with rounds, pad, columns and the next tray, every pin over its hole.
- [ ] **Step 4:** Write the shapes. Take cutters off one after the other; `simplify(0.001)` if an edge has more than two faces; halves are not made.
- [ ] **Step 5: Measure** in Chromium here, worker and mesh included: 86 × 251 9mm Standard and Foam, 300 × 400 9mm and .22, coarse and whole. Aim 2 s and 7 s at 86 × 251. Write down the figures and what takes the time. If the whole takes over 15 s at 86 × 251, stop and report.
- [ ] **Step 6:** All earlier tests pass; commit.

### Task 3: The can: sums, layouts and shapes

**Files:** Create `products/pocket-can/generator/custom.py`, `viewer/fit-can.js`, `viewer/make-can.js`. Modify `tools/custom_truth.py`, `tools/custom_test.js`.

**Interfaces, produced:** `custom.json` `layouts: {<caliber>: {<count>: {r, holes}}}` from 1 to the most at 110 mm across; plan `{across, high, holes, label}`; parts `base`, `lid`, `inlay-plate`, `inlay-light` (as today's are split), `ring`, and `lock-test-*` in the group `test`.

- [ ] **Step 1: Failing tests of the sums:** 9mm 12: 57.1 across, 38.9 high; 20: 70.9; 30: 83.8; 50: 104.7. 1 to 3: 39.0. 22 no remark; 23: "For a bag rather than a pocket"; 56 made, 57 refused, and the message names 56. .22: 19 is today's; the most at 110 is the one the layouts reach. Every layout: holes at least hole + 1.2 and rim + 0.7 apart, clear of the tongues' pockets, none outside the neck.
- [ ] **Step 2:** Write the layouts with the study's rule given more time; today's own holes at today's count. Look at a sheet of all of them: no empty crescent where a rounder layout of the same size exists.
- [ ] **Step 3: Failing tests of the shapes:** against the truth at today's counts, ring and plain, all calibers; then 9mm 1, 6, 20, 30, 50, 56, .22 50, 100 and the most, .308 1 and the most, .357 3: one closed piece each, no overlap from open to shut, three lugs hold against a lift of 0.5, one stacks on another, no overhang today's hasn't.
- [ ] **Step 4:** Write the shapes, with a bevel under the little circle where the check asks for it, and only the number on a label whose letters would be under 3 mm.
- [ ] **Step 5:** Run `products/pocket-can/generator/checks.py`'s checks on the page's parts too, for three of the sizes. Measure as in Task 2. Commit.

### Task 4: The drawer: sums and matching

**Files:** Modify `products/cartridge-slider/generator/custom.py`, `viewer/fit.js`. Create `viewer/fit-drawer.js`. Test `tools/custom_test.js sums`.

**Interfaces, produced:** plan `{frame: [w, d, h], drawers: 1 | 2, bay: "low" | "tall", stretch: {dw, dd, dh, joint}, layout, strength: {least, at}, cord: [mm], foam: [mm]}`; `count` is the frame's, `each` a drawer's. `Fit.match` as now, and `.choice(front)` asks again for all.

- [ ] **Step 1: Failing tests by count,** Knob, with the cassette: 50 of 9mm 108 × 175 × 45; 50 of .38 Special, .357 and .308 108 × 175 × 90; 100 of 9mm 108 × 175 × 90, `drawers: 2`; 100 of .22 108 × 175 × 45; 200 of .22 today's; 150 of 9mm one drawer 175 deep, at most 180 wide, 45 or 90 high as the map allows; 100 of .308 the message `"100 rounds of .308 Winchester are too heavy for one drawer. Enter 50, and print two."`
- [ ] **Step 2: Failing tests by size:** 108 × 175 × 90 gives today's plan for all seven: two drawers of 50 of 9mm, `each: 50`, and the layout of `config.json`. 150 × 200 × 90 .45: 50, without the cassette 100. 180 × 225 × 90 .308: the largest light enough, and it says so. 75 high: names 45 to 60 and 90 to 100, as far as the map has them. 90 wide with Knob: "With the knob a frame is at least 108 mm wide. Use the pull, or 108."
- [ ] **Step 3:** Write the sums; the runners' sum from the generator's numbers, held against Python's `checks_rail` in 30 cases to 1 %. Every plan in 500 random inputs lies within the map.
- [ ] **Step 4: Matching:** today's tests of `Fit.match` go on passing with the new sizes; a low leader gives .308 and .357 the same width and depth and 90 high, and says that it stacks; front, kind and cassette belong to all; a size that isn't possible with the chosen front gives its message and keeps the typed size. Old links open. A caliber of its own, in a link whose leader can't be made, leads once it is changed.
- [ ] **Step 5:** Commit.

### Task 5: The kit

**Files:** Modify `products/cartridge-slider/generator/custom.py`, `tools/build_all.py`, `tools/check.py`. Create `products/cartridge-slider/kit.gz`.

**Interfaces, produced:** `custom.json` `kit: {<name>: {at: byte, corners, triangles, off: [x, y, z], step, grow: {x: [planes], y: [planes], z: [planes]}}}`; `kit.gz`: int16 corners, then uint16 or uint32 triangles of each. `tools/build_all.py` runs the three `custom.py` after the generators; `check.py` fails when an export is older than its generator or its `calibers.json`.

- [ ] **Step 1:** A test that stretches the kit in Python by `custom.json` alone and compares with the generator at 150 × 175 × 90, 108 × 150 × 45, 180 × 225 × 90, 120 × 200 × 100 and today's: each part within 1 mm³.
- [ ] **Step 2:** Export as `stretch.py`'s `kit()` does, one-level frame included. Under 400 kB.
- [ ] **Step 3:** Build twice: the same bytes. Commit.

### Task 6: The drawer: shapes

**Files:** Create `viewer/make-drawer.js`. Modify `tools/custom_truth.py`, `tools/custom_test.js`.

**Interfaces, produced:** the parts by today's names (`frame`, `divider`, `runner`, `runner-stop`, `runner-spring`, `tray`, `hole-deck` or `pad` (`cut`), `silica-cassette`, `silica-cassette-lid`, `front-*`, `card-*`, the knob set, `clip`) in the group `set`; `base`, `foot`, `cover-plain`, `tie`, `pin` in the group `column`.

- [ ] **Step 1: Failing tests:** against the truth at today's size, all calibers, Standard and Foam, Knob and Pull; and at the sizes of Task 5, with and without the cassette: each part within 1 mm³, the cassette's ends and the base's place of lengthening excepted by name and reason.
- [ ] **Step 2:** Write the kit's reader (check that the section is the same on both sides of a plane, else an error) and the parts that are made anew.
- [ ] **Step 3: Together** (`custom_test.js together`), over those sizes and the corners of the map: shut, pulled by steps of 6 mm to the last stop, the knob in 8 steps, two frames stacked and clipped, on today's frame too: no overlap over 0.5 mm³; both stops hold.
- [ ] **Step 4:** The deck's click without the cassette: work out the front wall's give with the generator's sum; if it is over its limit, move the deck's bump or thin the wall behind it, in the generator first.
- [ ] **Step 5:** Measure as in Task 2. Commit.

### Task 7: The page

**Files:** Modify `viewer/custom.js`, `viewer/fit.js`, `viewer/make.js`, `viewer.html`, the styles, `tools/site_test.js`, `tools/custom_test.js`. Delete the simple shapes with their sums and tests.

- [ ] **Step 1: Failing site tests:** each product opens with the spec's "Opens with"; each choice changes the model, the address and the result line; the five lines of Review Focus; the ZIP holds the plan's parts, the column's in a folder `column`, the SVG, and a text with what was entered, how many of each, cord and foam lengths, "Tie the column to a wall", the lock's test first for a can, and that nothing was printed.
- [ ] **Step 2:** Switch the page to the new plans and shapes: choices in the Editor's order and words; coarse, then whole; the download waits for the whole; the kit and a product's numbers load when they are first needed.
- [ ] **Step 3:** The assembled view stands as the product does in the viewer, rounds in their places, and Section cuts it. Put pictures of today's model and the page's at today's size side by side: no difference to see.
- [ ] **Step 4: Put right:** the tab under the search icon at 1,200 px and every width from 360 to 1,600; the lines and **Match the others** after the Editor and back, each with a test.
- [ ] **Step 5:** Delete what isn't used any more; `stamp.py`, `custom_test.js`, `site_test.js custom edit cards`. Commit.

### Task 8: Words, slicing, the whole test

**Files:** Modify `docs/viewer.md`, `viewer/README.md`, the three products' README.md, `CLAUDE.md`, `tools/custom_test.js` where slicing finds something.

- [ ] **Step 1:** The docs say what the page makes, its limits and why, what was checked and that nothing was printed. Remove every sentence about the simple shapes. `CLAUDE.md`: the new files, what to run after which change.
- [ ] **Step 2: Slice** with PrusaSlicer: each product at today's size, its smallest and its largest, both fronts, with and without the cassette. Write down errors and warnings beside those of today's own models; a new one that isn't harmless is fixed.
- [ ] **Step 3:** `tools/build_all.py`, `git status` clean; `pages.py`, `stamp.py`, `check.py`, `custom_test.js`, `parts_test.js`, `friction_test.js`, `print_test.js`, and `site_test.js` in full, in the background. Commit.
