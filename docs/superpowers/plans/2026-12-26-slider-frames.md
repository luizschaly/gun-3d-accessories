# Cartridge slider v12 (frames with drawers) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the slider v11 by v12: one ribbed frame that holds two small drawers or one tall one, joined to its neighbours by tapered pegs, with hooded drawers, clip-in cards and silica in every drawer; and show it on every page of the site.

**Architecture:** The generator is written anew in five small files that share no globals: numbers (`module.py`), the frame and what joins it (`frame.py`), what is in it (`drawer.py`), the checks (`checks.py`) and the export (`build.py`). The config says where the drawers stand in a frame (`drawers`) and which printed parts there are one of per drawer (`"per": "drawer"`); the viewer reads those two things in one place each. v11 stays whole until Task 4 swaps it.

**Tech Stack:** Python 3, manifold3d, trimesh; plain browser scripts, WebGL, MuJoCo (Try it); PrusaSlicer 2.7.2 for the figures. No new library.

**Spec:** `docs/superpowers/specs/2026-12-26-slider-frames-design.md`, approved by the owner on 2026-12-26. Its picture shows the look to reach.

## Global Constraints

- **Drawn from scratch.** Nothing of the NODESTACK pack (files, renders, dimensions) goes in the repository, not even in a comment. Its name and link stand in the README, as the inspiration.
- `CLAUDE.md` holds. Generated files come from their generator. Every fit is "not printed yet". Only the current version is kept. Storage only: nothing about reloading or live ammunition.
- Print and mesh files (`*.stl`, `*.3mf`, `*.gz`, `*.pyc`), `viewer-meshes/` and `models/**/*.svg` are read by the project's own tools only: no Read, no `cat`, no listing of `viewer-meshes/`.
- Frame outside 96.8 × 82.8 mm, depth 175 mm and **at most 176**; both frames have exactly the same outside. Bays 88.0 wide, 35.8 high (two of them, a 2.4 mm shelf between) or 74.0 high (one).
- Small bay: 9mm, .45 ACP, .38 TPC (50 rounds a drawer) and .22 LR (100). Tall bay: .38 Special, .357 Magnum, .308 Win (50). The hole block is 79.65 × 143.24 mm; pitches, `LAYOUTS` and `WALL_MIN` as v11.
- No hole, slot or groove goes through a frame's wall; the least skin anywhere is **0.8 mm**. Silica per drawer: at least **7.4 g** (small), **16.7 g** (tall).
- Every part prints without supports on a 180 × 180 × 180 mm printer, brim included.
- Colours: frame, base and toes charcoal `#2B2E31`; tray, deck, head and covers grey `#8C9299`; peg and puller light grey `#B9BEC2`; cassette and lid white `#ECEBE6`; card in the caliber's colour, its label white; bumpers `#E8542F`, strip `#1E2328`, as v11.
- Words on the site: **frame**, **drawer**, **head**, **card**, **peg**, **base**, **toes**, **link**, **cover**. Not sleeve, module, dovetail or key.
- Slicer figures are PrusaSlicer's own, never guessed. No model name, no person and no email in code or commits. Commit at the end of each task, on this branch; never push, publish a release or open a pull request.
- Files changed in `viewer/` or `site/`: `python3 tools/stamp.py`, then `python3 tools/check.py`.

## Review Focus

1. **A wall link saved from v11**, with an odd number of small boxes, foam drawers and drawers pulled out: every drawer it had is there, in a frame, as far out as it was, and one line says it was converted (Task 7).
2. **Two calibers in one frame**: pulling, removing, changing, stress and the print list each act on the drawer pointed at, not on its frame mate (Task 7, 8).
3. **A printer that prints 0.2 mm fat or thin**: one of the three pegs still ends tight, and never stands out behind the frame (Task 1).
4. **Someone with 50 rounds of 9mm**: the plan says one frame and one drawer, not two (Task 5).
5. **An old link with a part changed in the Editor** (`edit~9mm-luger_sleeve~…`) or hidden parts: the page opens with the new parts, without an error (Task 5).

## The files

| File | Holds |
|---|---|
| `products/cartridge-slider/generator/module.py` | Numbers every part shares, `caliber(cid)`, small shape helpers |
| `…/generator/frame.py` | Frame, pegs, puller, base, toe, covers |
| `…/generator/drawer.py` | Tray, hole deck, foam pad, head, strip, card, cassette and lid, bumper, test pieces |
| `…/generator/checks.py` | Every check; also runs alone |
| `…/generator/build.py` | Exports, `SLICED`, the config |
| `…/models/v12/<caliber>/`, `…/models/v12/shared/` | A caliber's own parts; the parts every caliber shares |
| `viewer/stack.js`, `parts.js`, `mesh.js`, `products.js`, `planner.js` | A frame and its drawers, in the Editor and on the home page's card |
| `viewer/build.js`, `prints.js`, `printing.js` | Its steps and its print files |
| `viewer/playground.js`, `shelf.js`, `stress.js`, `try.js` | The wall, what it carries, how it moves |

**Coordinates**, in every generator file and in the config: a drawer's own. x across, y along (the frame's front face at y = 0, its back at y = 175), z up; the lowest drawer's underside at z = 0 and its left side at x = 0. The frame's
corner is `FRAME_AT = (-4.75, 0, -4.4)`. A second drawer is the first moved by `(0, 0, 38.2)`.

---

### Task 1: The frame and what joins it

**Files:**
- Create: `products/cartridge-slider/generator/module.py`, `frame.py`, `checks.py`

**Interfaces:**
- Consumes: `geometry.py` and `foam.py` of the cartridge inserts, as v11's `slider.py` does (its imports are the example).
- Produces:
```python
# module.py
T, CLR, SHELF, OUT, FRAME_AT = 4.4, 0.35, 2.4, (96.8, 175.0, 82.8), (-4.75, 0.0, -4.4)
BAYS = {"small": Bay(w=88.0, h=35.8, drawers=2), "tall": Bay(w=88.0, h=74.0, drawers=1)}   # NamedTuple
CALIBERS: tuple[str, ...]                       # calibers.json's order
def caliber(cid: str) -> Caliber                # frozen dataclass: id name label color d af ac depth H oal rim case_base floor opening px py rows cols alt holes deck_t round_g bay
def places(bay: str) -> list[tuple]             # where its drawers stand: [(0,0,0), (0,0,38.2)] or [(0,0,0)]
def along_y(cs, y0, y1), along_x(cs, x0, x1), ov(a, b) -> float, sweep(still, m, vec, upto, step=5.0) -> float
# frame.py: every part where it stands round the lowest frame
def frame(bay: str) -> Manifold
def peg(size: int) -> Manifold                  # 0, 1, 2: narrow, middle, wide; in the roof's slot, pushed fully in
def peg_at(face: str) -> tuple[Manifold, float] # face "roof" | "floor" | "left" | "right" -> the middle peg there, tight, and how far its end then lies inside the back, mm
def puller() -> Manifold; def base() -> Manifold; def toe(side: str) -> Manifold      # "left" | "right"
def link() -> Manifold                         # in the seam between a base and the one to its right; added after Task 1's first report
def cover_top() -> Manifold; def cover_side(side: str) -> Manifold
def printed(name: str, m) -> Manifold           # turned and set down as it prints
# checks.py
def frame_checks() -> dict                      # raises AssertionError with the check's name and its numbers
```

What the numbers are: pockets 2.4 mm deep in the outer faces, ribs meeting in an X, a flat plate round the peg's slot, borders 4.5 to 7 mm. Slots 2.6 mm deep, undercut at 45 degrees, 70 mm long from the back edge, half of the peg in each. Slot and peg narrow
by 1 in 10 on each side toward the front; the pegs are 65 mm long, their sizes 0.24 mm apart per side, and the middle one is tight with its end 1.5 mm inside the back. Bosses 1.3 mm tall, 45 degree flanks, 0.15 mm clearance, at the same four places on roof and base. Lead-in 1.2 mm at the bay's front edge. Base about 8 mm thick, with rubber foot recesses, two
4 mm countersunk holes and undercut channels for the toes, which stop 46 mm in front of the frame.

- [ ] **Step 1: Write `frame_checks()` and `python3 …/generator/checks.py frame`** (prints the dict; a failed check exits 1 with its name). It asserts:

| Check | Passes when |
|---|---|
| `outside` | both frames' bounding boxes without the bosses are `OUT` to 0.001 mm |
| `whole` | each part: one solid, watertight, volume > 0 |
| `skin` | sliced every 1 mm along y (and every 0.25 mm along z in the shelf and the roof): no wall between a bay and the outside, between the two bays, or behind a slot, under 0.8 mm |
| `closed` | a bay's air, filled from its mouth, reaches no other bay and no outside (`Manifold.decompose` of the closed complement) |
| `goes_down` | a frame lowered onto a frame, onto the base, and the top cover onto a frame: overlap 0 over the last 10 mm |
| `peg_goes_in` | the middle peg slid in from 70 mm behind to where it ends: overlap ≤ 0.02 mm³ until the last 0.05 mm; its end is then 1.0 to 2.0 mm inside the back, with ≥ 1 mm of slot left in front of it |
| `peg_any_printer` | slots and pegs both grown, or both shrunk, by 0.1 mm per side, in steps of 0.01: one of the three sizes ends tight 0 to 3 mm inside the back, never outside it |
| `held` | with the pegs in, and the links between bases: a frame, and a whole column with its base, moved 0.5 mm along ±x, ±y, ±z, and turned 0.5 mm at the front about z at its back, overlaps a neighbour or a peg, in a 2 × 2 of frames on bases |
| `fronts` | the gap at the front that is left with the peg tight, from the check above: ≤ 0.5 mm |
| `puller` | it hooks into the peg's notches with ≥ 0.2 mm clearance and its hooks overlap the peg when pulled |
| `prints` | `printed()` parts: fit 180 × 180 × 180 with a 5 mm brim (frame) or none; no face steeper than 45 degrees from upright over air wider than 0.6 mm except bridges ≤ 12 mm |

- [ ] **Step 2: Run it.** Expected: `ModuleNotFoundError` or the first check failing, because the parts are not there.
- [ ] **Step 3: Write `module.py`,** `caliber()` from v11's `set_caliber()` without its globals. Check: for all seven, `holes` equals v11's `C.holes()` moved to the new x and y to 0.001 mm (one throwaway script; put its output in the report).
- [ ] **Step 4: Write `frame.py`** until `python3 products/cartridge-slider/generator/checks.py frame` passes. If a number above can't pass a check, move the number, not the check, and say so in the report.
- [ ] **Step 5: Look at it.** Render both frames, a peg going in, the base with its toes and both covers to a PNG in the scratchpad and compare with the spec's picture: ribs, borders, the X.
- [ ] **Step 6: Commit** "Slider v12: the frame, its pegs, base and covers".

### Task 2: The drawer

**Files:**
- Create: `products/cartridge-slider/generator/drawer.py`
- Modify: `products/cartridge-slider/generator/checks.py`, `frame.py` (the bays' grooves for the stop and the click, and `printed()` for the new parts)

**Interfaces:**
- Consumes: Task 1's `module.py`, `frame.frame(bay)`.
- Produces, each where it stands in the lowest drawer, shut:
```python
def tray(cal, foam: bool) -> Manifold; def deck(cal) -> Manifold
def pad(cal) -> dict                            # as v11's foam_pad(): {"cs", "dia", "solid"}
def head(bay: str) -> Manifold; def strip(bay: str, squeezed: bool) -> Manifold; def bumpers() -> list[Manifold]
OPEN: float                                     # how far a drawer comes out, about 128
CARD_SEAT, SILICA_ROOM                          # the room the head leaves for Task 3's card, and the tray for its cassette: 7.4 g and 16.7 g fit
# checks.py
def drawer_checks(cal) -> dict
```

Carried over from v11 with their numbers: floor, rings, posts, deck click, foam pad and cut sheet, strip 6 × 3 mm squeezed 0.75 mm, hooks' barbs and rake, stop fingers, bumps, grooves and TPU bumpers. New: tray 87.3 wide; scooped sides; the hooks on the tray's front, four, bending along its layers, into blind pockets in the head's back;
head 87.1 wide with a hood that comes 11 mm out, its lip rising at 45 degrees behind; the strip's channel in one plane, its upper wall at 45 degrees; the click (a bump on the head against the bay's roof or side). No lock, no rails, no key.

- [ ] **Step 1: Write `drawer_checks(cal)`** and `checks.py drawer [caliber]`:

| Check | Passes when |
|---|---|
| `whole` | each part is one watertight solid |
| `apart` | no two parts overlap by more than 0.01 mm³, with the drawer shut, half open and open (the strip against the bay and the click's bump excepted; each is measured by itself) |
| `slides` | tray, head and rounds swept 0 to `OPEN` in 2 mm steps, and on to fully out with the fingers pinched: overlap 0 with the frame |
| `stops` | at `OPEN` + 2 mm the finger bumps overlap the groove's end by ≥ 5 mm² of face; the bumpers touch 1.2 to 1.6 mm earlier and take the knock of the heaviest drawer at 0.3 m/s; at least 35 mm of tray are still in the bay |
| `seals` | the squeezed strip touches the bay round the whole mouth: no gap in 0.5 mm steps |
| `skin` | the frame with this drawer's grooves: Task 1's `skin` again |
| `head_goes_on` | pushed on from the front the hooks bend ≤ 2 % and then catch by ≥ 0.6 mm² each; pulling draws them in (rake) |
| `room` | a round of the caliber's longest length has ≥ 1.0 mm over it (report each: 9mm about 4.5, .45 about 1.8, .308 about 1.3) |
| `holes` | hole count 50 (100), walls ≥ 1.72 mm, guided depth as v11's `deck_checks` |
| `strong` | hood lip, hooks, the tray's front and stop each take the bay's own hardest pull (firmest strip and click, about 38 N tall), three times over, by v11's `section()` and `spring()` sums |
| `prints` | as Task 1's; the head on its back, the tray and the deck flat |

- [ ] **Step 2: Run it for `9mm-luger`,** see it fail for want of `drawer.py`.
- [ ] **Step 3: Write `drawer.py`** until it passes for 9mm (small) and `.308` (tall), then for all seven: `python3 …/checks.py drawer`.
- [ ] **Step 4: Look at it:** a frame with one drawer open, from the front and from above, and a head from behind, beside the spec's picture.
- [ ] **Step 5: Commit** "Slider v12: the drawer and its head".

### Task 3: Card, silica, test pieces, and what the whole wall must stand

**Files:**
- Modify: `products/cartridge-slider/generator/drawer.py`, `checks.py`

**Interfaces:**
- Consumes: Tasks 1 and 2.
- Produces:
```python
def card(cal, texture: str) -> Manifold         # "hexagons" | "stripes"; the label is its front 0.6 mm
def cassette(bay: str) -> Manifold; def cassette_lid(bay: str) -> Manifold; def silica_g(bay: str) -> float
def tests() -> dict[str, Manifold]              # "bay", "tray", "stop", "slot-a", "slot-b"
def deck_click(cal) -> tuple[Manifold, Manifold]
# checks.py
def card_checks(cal) -> dict; def silica_checks(bay) -> dict; def wall_checks(grams=None) -> dict;      # grams: the slicer's, from build.py (Task 4); without them, estimates from the parts' volumes
def all_checks(cid) -> dict
```

- [ ] **Step 1: Write the checks.**

| Check | Passes when |
|---|---|
| `card` | goes in from the front along its real path (top edge up, then the bottom past two bumps, bending ≤ 1.5 %) and comes out the same way with the drawer shut; its play is ≤ 0.3 mm |
| `label` | ≥ 7 mm tall; at least a fifth of the face is texture; the label is the only thing in the front 0.6 mm |
| `silica` | ≥ 7.4 g and ≥ 16.7 g at v11's density and fill; with the drawer open the cassette lifts straight up with overlap 0; its slots face the rounds and are ≤ 1.0 mm |
| `tests` | `tests()` are cut from the real parts, not drawn again: their overlap with the real part is their own volume |
| `stands` | on base and toes, with typical weights: every column of one to four full frames, every drawer open at once, keeps its weight behind the toes' front; and one frame without a base, one small drawer open, stands |
| `pull` | on base and toes, full: the pull at the top drawer's hood that tips the column is ≥ 1.3 × the softest strip's drag (v11's sum: 14 kPa, friction 0.5). Reported beside it and in the README, not asserted: an empty column, and the firmest strip |
| `carries` | the shelf under a full tall-caliber-weight drawer, the roof under 2 kg, the bosses and the peg under 31 N: each three times over |

- [ ] **Step 2: Run them,** see them fail, **then write the parts** until `python3 …/checks.py` (everything, seven calibers) passes. Time it: at most two minutes on four cores with `tools/pool.py`.
- [ ] **Step 3: Look at it:** all seven cards, both textures; a 2 × 2 wall with mixed calibers; one drawer taken apart.
- [ ] **Step 4: Commit** "Slider v12: cards, silica, test pieces, and the sums for a whole wall".

### Task 4: The models, the figures, the config and the print files

**Files:**
- Rewrite: `products/cartridge-slider/generator/build.py`; Delete: `generator/slider.py`, `models/v11/`
- Modify: `tools/print_3mf.py`, `tools/estimates.py`, `tools/pages.py`, `tools/build_all.py`, `tools/releases.py`, `products.json`, `calibration/build.py`
- Generated: `config.json`, `models/v12/**`, `viewer-meshes/**`, `tools/estimates.json`

**Interfaces:**
- Consumes: Tasks 1 to 3.
- Produces the config every later task reads. A caliber's entry (its foam drawer in `variant_fields.foam`), v11's fields of the same name unless said here:
```jsonc
{ "capacity": 100,                                  // of a whole frame: 100, 200 (.22 LR) or 50
  "bay": "small", "drawers": [[0,0,0],[0,0,38.2]],  // where each drawer stands, the lowest first
  "holes": [[x,y]],                                 // one drawer's
  "silica_g": 14.8,                                 // of a whole frame
  "layer_pitch": 82.8, "row_pitch": 96.8, "size": [96.8,175,82.8],
  "open": [0,-128,0], "stop": 128, "click_n": 0,    // click_n from checks.py
  "files": { "insert": "…tray.stl", "frame", "head", "card", "hole_deck" | "foam_pad"+"cut_sheet", "silica_cassette", "silica_cassette_lid", "bumper", "deck_click_tray", "deck_click_deck" },
  "parts": [ { "file","name","color","at","stand"?,"flip"?,"with_drawer"?,"explode"? } ],   // a part with_drawer once: the viewer repeats it for each of "drawers"
  "print_parts": [ { "file","name","mat","color","time","g","nozzle_0.6","brim","profile", "per":"drawer"?, "once":true? } ],
  "print_files": [ { "name","file","material","note","parts":[…], "per":"drawer"?, "once":true?, "boxes":4?, "change":2.4? } ] }
```
  Gone: `module`, `row_extra`, `stack_extra`, `options`, `files.sleeve*`, `files.front`, `files.coupon_*`, `files.seal_test`. The version's `accessories`: `{"items": [base, toe left, toe right, peg, cover top, cover side], "base_t", "toe": 46, "note"}`, each item `{"id","name","file","at","color","g","time","nozzle_0.6"}`,
  `at` where it stands round the lowest frame. `"unit": "Frame"`. `"print": {"profiles", "bed": [180,180]}`. `profile` is `"light"` (tray, deck, card, base, toes, covers), `"shell"` (frames: three walls, 10 %) or `"full"` (head, cassette, lid, pegs, bumpers).

Files: `<caliber>_tray`, `_tray-foam`, `_hole-deck`, `_card`, `_card-foam`, `_deck-click-tray`, `_deck-click-deck`; shared `frame-two`, `frame-one`, `head-small`, `head-tall`, `silica-cassette-small`, `-tall`, `silica-cassette-lid-small`, `-tall`, `peg-1`, `-2`, `-3`, `peg-puller`, `base`, `toe-left`, `toe-right`, `cover-top`, `cover-side`, `bumper`, `test-bay`, `test-tray`, `test-stop`, `test-slot-a`, `test-slot-b`; `models/v12/checks.json`.
Print files: one per file above, but for: base with both toes and one link; three pegs with the puller and the two slot pieces (the peg test); eight pegs of each size, three files (the print list counts the middle one and says to swap it for the size the test picked); eight bumpers (four drawers); a cassette with its lid; the fit test (bay, tray end, stop end); the deck-click test. Tests are `once`.

- [ ] **Step 1: Give `print_3mf.py` one way to lay out a plate:** a print file that lists its `parts` gets them nested on the product's `print.bed` (default 256, the sorter's; a file too big for 180 fails), with the settings of each row's `profile` and `brim`, and a filament change at `change`. The slider's half of `plates()` and `build_accessories()` go. Test: the sorter's and the inserts' 3MF files come out byte for byte the same (`git status` clean after a rebuild of those two).
- [ ] **Step 2: Write `build.py`,** `SLICED` empty; run it for one caliber, then all.
- [ ] **Step 3: Slice every printed part,** both nozzles, with PrusaSlicer 2.7.2 (`prusa-slicer` is installed here; it is not a dependency of the project) and the settings in v11's `build.py` comment above `SLICED`; run four at a time. Enter time and grams by hand in `SLICED`, grouped by part, with that comment kept true. A missing figure is an error in `build.py`, not a zero.
- [ ] **Step 4: Compare with the target** in the report, real parts, per frame: 9mm against 46 h 54 and 444 g, .308 against 33 h 56 and 330 g. Over the target is not a failure; hiding it is.
- [ ] **Step 5: The tools:** `estimates.py` takes a row's own `file` (its `SLIDER_FILES` go); `pages.py`'s `box()` counts `per: "drawer"` rows once for each of `drawers`; `releases.py` puts the shared parts in every caliber's ZIP; `calibration/build.py` takes the drawer slide from `drawer.tests()` and, in place of the dovetail, two slot pieces with the three pegs; `products.json`'s summary says what v12 is.
- [ ] **Step 6: `python3 tools/build_all.py`** ends with `check.py` passing, and run twice leaves `git status` the same. `python3 tools/releases.py` only reports. The website's pages for the slider don't work until Task 5: say so in the commit.
- [ ] **Step 7: Commit** "Slider v12: its models, slicer figures, config and print files, in place of v11".

### Task 5: The viewer shows a frame

**Files:**
- Modify: `viewer/stack.js`, `parts.js`, `mesh.js`, `products.js`, `planner.js`, `edit.js`, `commands.js`, `site/spin.js`, `site/home.js`, `tools/site_test.js`

**Interfaces:**
- Consumes: Task 4's config.
- Produces:
```js
const drawersOf = c => c.drawers || [[0, 0, 0]];                  // stack.js; a product without them is one drawer, or a tray
// productItems(): a sliding item is there once for each drawer: it.layer (the frame) and it.drawer (0 the lowest); roundItems() likewise
const nthDrawer = (c, layer, drawer) => layer * drawersOf(c).length + drawer;   // parts.js: what DRAWERS.out and "out<mm>-<mm>…" are numbered by
planParts(c, units, drawers = units * drawersOf(c).length)        // planner.js: a row "per": "drawer" counts drawers, another counts units
```

- [ ] **Step 1: Write the tests** in `site_test.js` (parts `hands` and `home`), each on `#cartridge-slider/9mm-luger/insert/1`:
  - 1 frame, 2 trays, 2 heads, 2 cards, 100 rounds with `r999`; `.308` has one of each and 50; the top drawer is out as the page opens, the lower one shut;
  - dragging the lower drawer's head moves only it, and the address says `out<mm>-128`; opened again from that address both are where they were; **O** moves the top one;
  - "Stack of 2" is two frames 82.8 mm apart with four drawers; "Row of 2" 96.8 mm apart;
  - with rounds set to 30 the top drawer has them and the lower one none;
  - the Plan page: 100 rounds of 9mm → 1 frame and 2 of each drawer part; **50 → 1 frame and 1 of each drawer part**; 150 → 2 frames, 3 drawers;
  - `#cartridge-slider/v11/9mm-luger/insert/1/edit~9mm-luger_sleeve~oY_34_40.35_29.237_2.6_20,hide3` opens the frame with no error on the page and no changed part;
  - home page: the slider's card says "100 rounds" for 9mm, "200 rounds" for .22 LR; its live model opens the top drawer.
- [ ] **Step 2: Run them, see them fail. Step 3: Make them pass.** `stand` lays down frame, head and card alike. `labelFace()` knows a card: `[1, -1]` standing in the drawer, `[2, 1]` as printed. The Editor's sentence reads "A frame with two drawers, 50 rounds each" or "A frame with one drawer". Frames are matt charcoal: look that their ribs can be seen on the stage in every look and on a phone; if not, lift the light, not the colour.
- [ ] **Step 4:** parts `hands`, `home` and `cards` pass whole. For the others, list what still fails and which later task owns it; nothing else may fail.
- [ ] **Step 5: Commit** "Viewer: a frame with its drawers".

### Task 6: Build it, for a frame

**Files:**
- Modify: `viewer/build.js`, `prints.js` (what it takes from `build.js`), `printing.js`, `anim.js`, `products/cartridge-slider/generator/build.py` (`animations`), `tools/site_test.js`

**Interfaces:**
- Consumes: `print_files[].parts`, `per`, `once`, `boxes`, `change`; `planParts()`.
- Produces: one way to make a print step for every product whose print files name their `parts` (today's `machineSteps`), so `PRINTS`, `TESTS` and `SKIPPED` keep the inserts' rows only; `stepsOf(c)` steps carry `per` and `once`.

Order of the steps: what to buy; the test pieces, in one step; frame; tray; hole deck, or cutting the foam; head; card; cassette with lid; bumpers; pegs; base with toes. Then together, from `animations`: 1 deck or pad into the tray; 2 bumpers in; 3 strip round the head; 4 head onto the tray; 5 card into the head; 6 silica in; 7 drawer into the frame, stops, opens, shuts; 8 toes into the base, frame onto it; 9 next frame on top, pegs from the back; 10 a frame beside it; 11 out again: drawer pinched out, peg pulled with the puller. A caption is one short sentence, then at most one more.

- [ ] **Step 1: Tests** (part `build`): the steps' titles in that order for 9mm standard and foam and for .308; the frame's print card says PETG, 3 walls, 5 mm brim and its real hours; the tray's step says "Print it twice" for a small caliber and nothing for a tall one; the card's shows its filament change at 2.4 mm; the last step's picture has a peg in it; the buying list has strip, silica, bumpers' TPU and foam for the rounds on the Plan page; the sorter's and the inserts' steps are what they were.
- [ ] **Step 2: See them fail. Step 3: Make them pass.** Step 9 says it plainly: "The pegs go in from the back: build the wall where you can reach it, then push it into place."
- [ ] **Step 4:** part `build` passes whole. **Step 5: Commit** "Build it: a frame, its drawers and its pegs".

### Task 7: The Playground, a wall of frames

**Files:**
- Modify: `viewer/playground.js`, `prints.js`, `viewer.html` (its tools), `products/cartridge-slider/generator/build.py` (`playground.default`), `tools/pictures.js` (`WALL`), `tools/site_test.js`

**Interfaces:**
- Produces:
```js
// PL.cols: "<i>,<j>" -> frames, the lowest first; a frame: { drawers: [{ id: "<caliber>[~foam]", open: mm }] }, two of the small bay's or one of the tall one's
// Address: "<i>,<j>=<frame>+<frame>;…"; a frame "<drawer>&<drawer>" or "<drawer>"; a drawer "<caliber>[~foam][*[mm]]"
function playParse(str) -> { cols: Map, old: boolean }            // old: it was a v11 wall
// PL.boxes: one entry per frame { frame, i, j, k, key, z, aabb, drawers: [{ d, c, n }] }; playTarget() names the drawer: { box, n, … }
```
  A small caliber that stands alone in an address is v11's: it shares a frame with the next small one over it in its column; the last one without a mate gets a second drawer of its own caliber, shut. Then `status("This wall was made with the old boxes. Its drawers are in frames now.")`, once.
- `wallPrints()` counts frames by kind, drawers by kind, bumpers (two a drawer, plates of eight), bases with toes and a link (one plate a column), pegs: one at every place where two frames, or a frame and a base or a cover, meet; covers when they are on.

- [ ] **Step 1: Tests** (a new part `wall`, and `prints`):
  - an empty grid, 9mm chosen, one click: a frame with two 9mm drawers; `.308`: a frame with one; the next click goes on top, 82.8 mm up;
  - **Swap** (a tool beside Add and Remove): .22 LR chosen, a click on the lower 9mm drawer makes only that one .22; a .308 chosen on a small frame changes nothing and says "A .308 Win drawer needs a frame of its own"; undo brings it back;
  - Remove takes the whole frame, and the ones above come down; pulling the lower drawer moves only it, and the address has `9mm-luger*40&22-lr`;
  - `0,0=9mm-luger~foam*40+22-lr+45-acp;1,0=308-win` → column 0: [9mm foam 40 mm out, .22], [.45, .45]; column 1: [.308]; the line is shown; the new address opened again shows no line;
  - bases and toes, and covers, each with a switch; **Covers** puts a top cover on every column's top and a side cover on every bare outer side, and the wall's size and shelf fit count them;
  - the print list for a 2 × 2 wall of 9mm: 4 × frame, 8 × tray, 8 × head, 8 × card, 8 × cassette, 2 plates of bumpers, 2 × base; pegs 2 (base to frame) + 2 (frame on frame) + 2 (side by side) = 6; its sums are the rows' sums.
- [ ] **Step 2: See them fail. Step 3: Make them pass.** A wall of two rows is two walls back to back, whose pegs go in before they meet: the panel says so when there is a back row. Frames keep their charcoal; the cards tell the calibers.
- [ ] **Step 4:** parts `wall` and `prints` pass whole, but for what is Stress's. **Step 5: Commit** "Playground: a wall of frames".

### Task 8: Try it and Stress

**Files:**
- Modify: `viewer/try.js`, `stress.js`, `shelf.js`, `tools/site_test.js`, `tools/strength_test.js` (only where it names slider parts)

**Interfaces:**
- Consumes: Task 5's items (`layer`, `drawer`), Task 7's `PL.boxes`.
- Produces: `framePlan(frame) -> {drawers: [plan], frame: model, …}` in place of `boxPlan`; `boxColumn()` takes frames.

- [ ] **Step 1: Tests:** Try it: 9mm opens with one body and two sliding drawers, each stops at `c.stop`, the click holds with `c.click_n`; on the table both drawers pulled out tip the frame within 3 s, one doesn't; with base and toes neither does; `.308` full and open tips on the table and stands on its base. Stress (part `stress`): the frame and each drawer have their own figures; an open upper drawer doesn't change the lower one's; eight frames press more on the lowest than two; the most loaded part is named "frame" or "drawer"; the forces on every part add up to nothing within 1 %.
- [ ] **Step 2: See them fail. Step 3: Make them pass:** frames joined by pegs are one body; the closed back and the shelf count as contacts. Words: "frame", "pegs".
- [ ] **Step 4:** every part of `node tools/site_test.js` passes, and `strength_test.js`, `carve_test.js`, `live_test.js`. **Step 5: Commit** "Try it and Stress: frames".

### Task 9: Pictures and words

**Files:**
- Modify: `tools/pictures.js`, `site/shots.js`, `site/site.js`, `_data/docs.json`, `README.md`, `products/README.md`, `docs/README.md`, `docs/viewer.md`, `viewer/README.md`, `calibration/README.md`; Rewrite: `products/cartridge-slider/README.md`
- Generated: `assets/site/**`, `assets/preview.jpg`, `search.json`, the pages' generated parts, `calibration/`

- [ ] **Step 1: The design record,** at most 250 lines (v11's was 536), essentials first: what it is and one picture; print and build in short; what fits where (table); standing, tipping and what to do about it, with `wall_checks()`'s real numbers; what isn't printed yet, plainly; then why each part is as it is; the inspiration, with its link; v11's commit; the files.
- [ ] **Step 2: Every other page:** `grep -rniE "sleeve|dovetail|sealing front|half.height|full.height|\bkey\b" --include=*.md --include=*.html --include=*.js --include=*.json` (not generated files, `docs/superpowers/`, libraries) leaves nothing that is about the slider.
- [ ] **Step 3: Pictures:** `node tools/pictures.js` for the slider, the wall, the tile, the empty state and the preview. Look at each at full size beside the spec's picture.
- [ ] **Step 4:** `python3 tools/build_all.py`, `pages.py`, `stamp.py`, `check.py`, all of `site_test.js`. **Step 5: Commit** "Slider v12: pictures and words".

## After this plan

The website plan goes on with its Tasks 9 to 12, 5, 6 and 7 (`2026-12-25-product-browser.md`); where their text names a sleeve, a box, a key or half height, it means the frame, the drawer, the peg and the bay. Its Task 7 is the last check of both plans, with one review of the whole branch.
Not done here, for the owner: publishing release `cartridge-slider-v12` (before the branch reaches `main`), and the test prints.
