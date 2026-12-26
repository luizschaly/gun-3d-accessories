# Product browser, hover print card, smaller files: implementation plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the landing page by a product browser, show the print card only for the piece pointed at, shrink the generated files by a third, and fix the UI faults found in the scan.

**Architecture:** Python generators write the files (`tools/`), `tools/pages.py` writes product data into static HTML, plain classic scripts run the pages (no build step). The viewer (`viewer/*.js`) shares one global scope.

**Tech Stack:** Python 3 (numpy, trimesh, manifold3d, new: `deflate`), vanilla JS/CSS, WebGL2, Playwright for tests.

**Spec:** `docs/superpowers/specs/2026-12-25-product-browser-design.md`, and for the cards' 3D `docs/superpowers/specs/2026-12-26-live-cards-design.md` (order of work: 1, 2, 4, 3, 8, 5, 6, 7)

## Global Constraints

- Read `CLAUDE.md` first. Generated files are never edited by hand: change the generator, rebuild.
- Never open, print or parse `*.stl`, `*.3mf`, `*.gz`, `products/*/viewer-meshes/**` or `products/*/models/**/*.svg` yourself (project permission rule), nor list `viewer-meshes`. The project's own tools may read and write them. Sizes come from the tools' printed totals. A denied call is not worked around: report it.
- After any change in `viewer/` or `site/`: `python3 tools/stamp.py`. After one to `index.html`, a README.md or `docs/`: `python3 tools/pages.py`. `python3 tools/check.py` must pass before every commit.
- Look: only `site/site.css`'s variables and components (`.plate`, `.btn`, `.seg`, `.lineup`, `.shot`, `--cal`, `--tint`). No new colours, no new typeface, no all-caps labels, no arrows appended to link text.
- Words: plain, sentence case, British-neutral, as on the site now. Keep "not printed yet" honest. Nothing about reloading or live ammunition.
- Works by keyboard, at 320 px width, with `prefers-reduced-motion`, and without WebGL (home page and docs).
- Code style: match the file (dense one-line JS, comments that say why). No model names in code, comments or commits.
- Commit on `claude/vigilant-ramanujan-tihehj`, message ends with the two attribution lines given in the dispatch. Don't push. Never open a pull request.
- Long commands: run independent parts of `tools/site_test.js` in parallel (`node tools/site_test.js home`, `… build`, …); every part a task touches must pass.

## Review Focus

1. A mesh with several shells, or an edge shared by more than two triangles (the sorter's plates, text engravings): strips must keep every triangle exactly once and its winding. (Task 1)
2. The pointer leaves a piece on its way to the card, or crosses another piece: the card must stay reachable, and never flicker. (Task 4)
3. The step, the caliber, the nozzle or the page changes while a card is open or pinned: no card about a piece that is gone. (Task 4)
4. A stored `tint` that isn't a caliber's colour (the sorter's grey, an old value): the home page still opens on a caliber. (Task 3)
5. An old link to a part of the landing page (`./#calibers`, `./#tested`): the page opens at its top without an error. (Task 3)
6. The page left and come back to (a hidden tab, the browser's back button), a lost graphics context, a window dragged to a screen with another pixel density: the cards go on, sharp, without a jump of the angle. (Task 8)

---

### Task 1: Compact print files and viewer models

**Files:**
- Create: `tools/strips.py`, `tools/strips_test.py`
- Modify: `tools/viewer_meshes.py`, `tools/print_3mf.py`, `products/cartridge-inserts/generator/requirements.txt`, `docs/repository.md` (tools table), `CLAUDE.md` (tools list)
- Regenerated: every 3MF and viewer model

**Interfaces:**
- Produces: `strips.in_strips(faces) -> np.ndarray` (n, 3) int: the same triangles, each once and with its winding, ordered so that a triangle follows its neighbour. `strips.by_first_use(verts, faces) -> (verts, faces)`: vertices renumbered in the order the triangles first use them, unused ones dropped.
- Produces: `print_3mf.zipped(files: dict[str, str]) -> bytes`: a ZIP whose entries are deflated by libdeflate level 12, dated `DATE`.
- `viewer_meshes.py --again` rebuilds every small copy whose STL is here, changed or not.

- [ ] **Step 1: Write `tools/strips_test.py`** (plain asserts, runs with `python3 tools/strips_test.py`, meshes made in memory: trimesh boxes, two separate boxes, a manifold3d cube minus a cylinder, and a hand-made edge shared by four triangles). Assertions:
  - `sorted(rotated-to-smallest-first(t) for t in in_strips(F)) == sorted(rotated-to-smallest-first(t) for t in F)` for each mesh (same triangles, same winding, none lost or doubled);
  - on a 5,000-triangle mesh at least 80 % of consecutive triangles share an edge;
  - `by_first_use`: `verts[faces]` gives the same corner positions as before, and `np.maximum.accumulate` of the new indices grows by at most 1 per corner;
  - `zipped({"a.xml": "x" * 5000, "b/c": "é"})` read back by `zipfile` from memory gives the same text, passes `testzip()`, and two calls give the same bytes;
  - `viewer_meshes.encode(...)` of an in-memory binary STL (`trimesh.Trimesh.export(file_type="stl")`) decoded by a small MSH1 decoder in the test gives the same set of triangles within the quantisation step.
- [ ] **Step 2: Run it.** Expected: fails on the missing module.
- [ ] **Step 3: Write `tools/strips.py`.** Depth first over shared edges, starting at the lowest unvisited triangle: from triangle (a, b, c) push the neighbour across (c, a) then the one across (b, c), so the latter comes next; a neighbour across directed edge (p, q) is written starting with the shared edge as it sees it: (q, p, its third corner). An edge used by more than two triangles: any one unvisited neighbour, no exception.
- [ ] **Step 4: Use it.** `viewer_meshes.encode`: strips before the renumbering that is there (same format, so `viewer/mesh.js` doesn't change). `print_3mf.load`: strips, first-use numbering, coordinates to 3 decimals with trailing zeros and a bare point dropped (`-0` written `0`). `write_3mf` writes `zipped(files)`. Add `deflate==0.9.0` to the requirements. Correct both docstrings.
- [ ] **Step 5: Run the test.** Expected: all pass.
- [ ] **Step 6: Rebuild:** note `python3 tools/viewer_meshes.py`'s totals before, then `python3 tools/viewer_meshes.py --again`, `python3 tools/print_3mf.py`, then `python3 tools/build_all.py` whole. Expected: 57 MB of tracked files falls by at least 15 MB (`git ls-files -z | xargs -0 du -ch | tail -1` before and after; it only adds sizes up), `git diff --stat` shows no config, STL-fingerprint (`index.json`) or `tools/estimates.json` change, and a second `build_all.py` leaves `git status` as the first did.
- [ ] **Step 7: Check in the viewer:** `node tools/site_test.js pages`, `… build`, `… prints`, `… stress`, `node tools/strength_test.js`, `node tools/carve_test.js` pass.
- [ ] **Step 8: Commit** "Print files and viewer models a third smaller: triangles in strips, a better deflate".

### Task 2: A picture per caliber, and the picture tool on its own feet

**Files:**
- Modify: `tools/pictures.js`, `site/shots.js`, `site/site.css` (`.shot`), `_layouts/default.html` only if its markup needs it
- Create: `assets/site/turn/<product>-<caliber>.webp` (slider, inserts: 7 each) and `assets/site/turn/sorter.webp`
- Delete: `assets/site/{slider,inserts,sorter}-frames.webp`

**Interfaces:**
- Produces: `data-frames="slider|inserts|sorter"` as before, plus `data-caliber="<id>"` (left out: `9mm-luger`; ignored by the sorter). `Shots.show(el, caliber)`: another caliber's picture in a `.shot`, once it has loaded (the old one stays until then). An element with `data-turn` round a `.shot` turns it from its whole width.
- Produces: the picture tool holds its own `WALL` address, `VIEW` and stage functions, and needs neither `site/home.js` nor `viewer/embed.js`.

- [ ] **Step 1: Move the stage into the tool.** `tools/pictures.js` opens `viewer.html` (no `?embed`), hides the page's panels with a style it injects, replaces `freeArea` in the page (`freeArea = () => room`), turns the storage off, and defines what it used of `Stage` (`go`, `look`, `drawers`, `room`) itself, copied from `viewer/embed.js`. `wall` (the landing page's pictures) goes; `preview` stays, with its words.
- [ ] **Step 2: Prove it draws the same:** take `slider`, `empty` and `preview` with the old and the new tool here, compare by eye and by size (within 3 %). Then `git checkout` those not meant to change (`preview.jpg`, `empty.webp`, the three tiles).
- [ ] **Step 3: Frames per caliber.** 16 frames in rows of 4, at most 300 px high, WebP quality .6. All calibers of a product share one crop (the union of what any reaches), so a .308 box stands taller than a 9mm one on the same shelf. Trays: two layers. Total of `assets/site/turn/` at most 1.2 MB; lower the height first if it is over. Print the three shapes for `FRAMES`.
- [ ] **Step 4: `site/shots.js`:** `N = 16, COLS = 4`, the new names, `Shots.show`, `data-turn`. The picture is asked for when it comes within 700 px, as now.
- [ ] **Step 5: Look** at the present home page and a docs page (`products/cartridge-slider/` needs Jekyll; a scratch HTML with the same markup will do) at 1440 and 390 px: the pictures turn, stand on the shelf, are not blurred.
- [ ] **Step 6:** `node tools/site_test.js home` passes. **Commit** "Product pictures for every caliber; the picture tool no longer needs the landing page".

### Task 3: The product browser

**Files:**
- Rewrite: `index.html` (between the head and the foot), `site/home.js`, `site/home.css`
- Modify: `tools/pages.py`, `_data/docs.json`, `docs/README.md`, `tools/site_test.js` (parts `home`, `pages`), `site/site.js` (the clear navbar, if nothing uses it any more), `viewer.html`, `viewer/{ui,files,render,view}.js`, `viewer/viewer.css`, `site/README.md`, `viewer/README.md`, `docs/repository.md`, `CLAUDE.md`
- Delete: `viewer/embed.js`, `assets/site/wall*.webp`

**Interfaces:**
- Consumes: `Shots.show(el, caliber)`, `data-frames`, `data-caliber`, `data-turn` (Task 2); `calButton(c, title, onclick)` from `site/lineup.js`; `Site.tint`, `Site.keep`, `Site.commands`, `slide`.
- Produces: in `index.html`, `<!-- cards -->…<!-- /cards -->` written by `pages.py` from the pages in `_data/docs.json` that have `frames`, in that order. Each: `<article class="card plate" id="<open>" data-turn>` with `<a class="stage" …><svg class="bed">…</svg><span class="shot" data-frames="…"></span></a>` (`.stage`: the part Task 8 draws in). The docs' `.shot` keeps its shelf.
- Produces: `document` event `caliber` (`detail`: the id) whenever `home.js` changes the caliber, the first time included; `document.documentElement.dataset.caliber` holds it. In `docs/README.md`, `<!-- calibers -->…<!-- /calibers -->`, two Markdown tables (boxes, trays) with the columns of today's table.
- `#facts`: `{"calibers": [{id, name, label, color, cartridge}], "cards": {"<frames>": {"<caliber id>": [[label, value], …]}}}`, values already worded by `pages.py`; the sorter's under `"all"`.

**The page** (left-aligned, 1280 px wide at most, first card row visible at 1440 × 800):

```
nav
h1 Cartridge storage you print yourself          line-up of seven, "Caliber"
┌ card ──────────┐ ┌ card ──────────┐ ┌ card ──────────┐
│ picture        │ │                │ │                │   about 290 px high, edge to edge; the product stands on a round print bed
│   (  bed  )    │ │                │ │                │   (an ellipse with a rim and degree marks, SVG), glowing faintly in --tint
│ Cartridge slider (h2)                                │
│ one or two sentences                                 │
│ Holds        50 rounds                               │
│ Size         95 × 174 × 39 mm                        │
│ Print time   21 h 26                                 │
│ Filament     202 g                                   │
│ [Open in 3D]  Print files  Design notes              │
└────────────────┘
Worked out and simulated, not printed yet. What that means (docs/#how-far-to-trust-it)
foot
```

Sorter's figures: Sorts "7 calibers, by height"; In simulation "431 of 448 right" (from the config); Print time; Filament (sums of the crank's `print_parts`). Card texts live in `docs.json` as `"text"`: the slider's and trays' from today's page, shortened to one or two sentences; the sorter's "Pour in fired, empty cases and turn the crank, or let a motor do it: blades, each lower than the last, push them into boxes by their height." What the figures are for (foam, 0.4 mm nozzle, a box without base and key, PrusaSlicer's estimates) is one line under the cards.

Behaviour: choosing a caliber recolours the page (kept from page to page, as now), swaps the figures, the picture, and the caliber in the "Open in 3D" and "Print files" links; the pointer over a card turns its picture and lights its bed and edge; the picture is a link to the same place as "Open in 3D"; everything works without JavaScript for 9mm. One column under 720 px, two from 720 (the third spans both), three from 1040. In this task nothing moves by itself: the turning is Task 8's, which draws on a canvas over the picture. A concept picture of the look: `/tmp/claude-0/s/485890576204/scratchpad/spin/concept.png` (its upper half).

- [ ] **Step 1: Write the tests** in `tools/site_test.js`, part `home` (the chapters' tests go; the search's and the docs list's stay):
  - each `docs.json` page with `frames` has a card with its title in an `h2`, a picture, and three links whose `viewer.html#…` or folder exists (`products/<id>/README.md`), and no `iframe` is on the page;
  - clicking `.308` in the line-up: the slider card says `95 × 174 × 79 mm`, its print link contains `/308-win/`, its picture's URL ends `slider-308-win.webp`, `--cal` is `#D9822B`; reload: still .308;
  - `localStorage.tint = "#123456"`, then open: a caliber is pressed and there is no page error; `index.html#calibers`: no page error, `scrollY === 0`;
  - moving the mouse from the left to the right of a card changes the picture's `background-position`;
  - at 320, 390, 820 and 1440 px wide nothing is wider than the page, and each action is at least 24 px high;
  - with JavaScript off (`javaScriptEnabled: false`) the three cards and their links are there;
  - the page asks for less than 900 KB in all.
- [ ] **Step 2: Run** `node tools/site_test.js home`. Expected: the new checks fail.
- [ ] **Step 3: `pages.py`, `docs.json`, `docs/README.md`.** `search()` must see the docs' new text in the same run. "How far to trust it" takes in what the landing page's "Open until it is printed" list has and it lacks (foam seal, how long the springs last, real cases, no timed print). The four "From file to shelf" steps become a short numbered list "From file to shelf" under "Where to start".
- [ ] **Step 4: The page, its script and styles.** `home.js` under 60 lines, `home.css` under 60.
- [ ] **Step 5: Take the embed out of the viewer:** `EMBED`, `.embed`, `?embed`, `embed.js`, their tests in `pages`; delete the wall pictures. `grep -rn "embed\|EMBED" viewer viewer.html site tools` finds nothing that belongs to it.
- [ ] **Step 6: Texts that name the landing page:** the READMEs, `docs/repository.md`, `CLAUDE.md`, `404.html` stay true. The navbar keeps its menus.
- [ ] **Step 7: Look** at 1440, 1024, 820, 390 and 320 px, each with 9mm, .308 and the keyboard's focus; fix what looks off.
- [ ] **Step 8:** `node tools/site_test.js home`, `… pages`, `… windows`, `… phone` and `python3 tools/check.py` pass. **Commit** "A product browser in place of the landing page".

### Task 4: The print card, for the piece pointed at

**Files:**
- Modify: `viewer/printing.js`, `viewer/build.js` (`printSteps`, `machineSteps`, `printScene`, `stepMore`, `buildGo`), `viewer/render.js` (pointer), `viewer.html` (`#pcard`), `viewer/viewer.css`, `tools/site_test.js` (part `build`, `phone`), `docs/viewer.md`

**Interfaces:**
- Produces: `it.print = {f, name, row, n}` on every item of a print scene but the bed: its print file, its name, its row of the slicer's figures (or `undefined`), how many like it are on the plate.
- Produces: `cardOver(e)` and `cardClick(e)` for `mode === "build"`, `cardShow(it, pin)`, `cardHide()`; `CARD = {it, pin}`.

Behaviour:
- Pointing (mouse) at a piece on the bed: it glows (`glow = 0.6`), and `#pcard` (a `.plate`, 300 px wide) opens beside it, on the side with room, inside `freeArea()`, not under the pointer; it scrolls inside when it is taller than the space.
- It stays while the pointer is on the piece or the card, and for 250 ms after it left both; over another piece it changes at once unless the pointer is heading for the card within those 250 ms.
- A click on a piece pins it: a close button shows, it stays until that button, Esc, a click on the empty stage, or another piece's click. Dragging the view is no click. While pinned, hovering other pieces lights them only.
- A tap pins. On a phone the card is at the bottom of the screen over the sheet, full width less 12 px each side, at most 62dvh high.
- Another step, caliber, variant, page or a loaded folder: the card goes. The nozzle's switch in it keeps it, with the new figures.
- In it: the piece's name; its own material, time, grams and metres; with more pieces on the plate, "Whole plate: 8 h 01, 79 g"; the nozzle; the cut drawing with this piece's own walls, infill, layers (`f.but` before `f.set`) and brim (`f.brims`); layers, supports, second colour, heat, bed, how many; today's notes.
- The side panel's open step: per file one line with material, time, grams and "Download 3MF" (a changed part's STL button instead, as now); under it the list of pieces as buttons (`2 × Fit test, sleeve piece`), which light the piece and show its card on focus or hover, and pin it on click (`aria-expanded`); and one line, "Point at a piece on the bed for how to print it" ("Tap a piece …" without a mouse). The select of test pieces goes. The foam's cut sheet step stays as it is.

- [ ] **Step 1: Write the tests** in part `build`:
  - on the slider's sleeve step no `.cut` drawing is shown; after moving the mouse to the middle of the sleeve on screen (`toScreen` of its box's middle) `#pcard` shows, says "Sleeve" and "PETG", and `it.glow === 0.6`; after moving to an empty corner and 400 ms it is hidden and `glow` is 0;
  - from the piece to the card with the mouse: still shown; clicking the piece, then moving away: still shown; Esc: hidden;
  - pinned, then `#bnext`: hidden; pinned, then the 0.6 mm nozzle in the card: still shown, says 2 walls;
  - the test-pieces step has one "Download 3MF" per file, and pointing at the drawer piece says PLA while a sleeve piece says PETG;
  - the sorter's "Chute and landing" plate: the landing's card has its own time (1 h 50) and "5 mm brim", the chute's has "no brim", both name the whole plate's;
  - from the list with the keyboard: Tab to a piece, Enter: pinned, `aria-expanded="true"`;
  - part `phone`: a tap on a piece opens the card inside the screen, the page doesn't scroll sideways.
- [ ] **Step 2: Run** `node tools/site_test.js build`. Expected: the new checks fail.
- [ ] **Step 3: Implement.** The pick reuses `pickPoint(e)`; the hover is throttled to a frame like `partHover`.
- [ ] **Step 4: Look** at the slider's sleeve and test steps, a tray, and the sorter's biggest plate at 1440 × 900, 1024 × 700 and a phone: the card never covers the piece it is about when there is room beside it.
- [ ] **Step 5:** `docs/viewer.md` says how it works. `node tools/site_test.js build`, `… phone`, `… windows` pass. **Commit** "Build it: the print card shows for the piece pointed at".

### Task 8: Live 3D in the cards (after Task 3)

**Files:**
- Create: `site/spin.js` (the cards' 3D), `viewer/space.js` (moved out of `render.js`: vectors, `cam`, `LENS`, `matrices`, boxes, `fitDist`), `viewer/stack.js` (moved out of `products.js` and
  `simulate.js`: what stands where: `productItems`, `lifted`, `lathe`, the rounds, `parsePour`, `caseMesh`, `turned`, the machine's parts and a case at a moment of a pour)
- Modify: `viewer/{render,products,simulate,shade,mesh,files}.js`, `viewer.html` (the new files, in order), `index.html`, `site/home.css`, `tools/{stamp,check,site_test}.js|py` as needed,
  `viewer/README.md`, `site/README.md`, `docs/repository.md`

**Interfaces:**
- Consumes: `.stage`, `.shot`, `data-frames`, the `caliber` event and `data-caliber` on the root (Task 3); `Shots` (Task 2); `config.json` of each product through `viewer/config.js`; the small
  models through `mesh()`; one recorded pour of the sorter through `config.json`'s `simulation.pours`.
- Produces: `viewer/shade.js` draws without any element of the viewer's page but its canvas (`#view`): what it asked `$("sec")`, `$("tone")`, `$("scale")`, `status()` for comes from `LOOK` or a hook the viewer sets.
  `viewer/files.js` gives `readRoot`, `read`, `normPath`, `gunzip`, `parseJSON` without the folder picker's elements (those move to a file of the viewer's own).
- Produces for tests: `Spin.cards` = `[{name, live, theta, phi, open, grow, held, box}]`, `Spin.still` (nobody has asked for a frame).

**How it is drawn**
- One WebGL canvas, never shown (`<canvas id="view" hidden>` in the page); each `.stage` has a 2D canvas that gets its picture by `drawImage`. Sizes follow the stage and the screen (at most 2x).
- The bed turns, not the camera: every item gets the same `body` (`{R, t}`, as physics gives it in Try it), so the light stays put. The light's box is the bed's, the same at every angle, or shadows would crawl. Each card
  keeps its own two maps (1024 and 512), drawn again only when its parts or its angle changed.
- The bed: drawn by the 2D canvas under the product, from its circle projected with the card's own camera, its marks turning along; the product's shadow on it comes from the floor's shader without grid.
- Rest views as the pictures' (`tools/pictures.js` `TURNS`): the live view takes over from the picture in the same pose, in 200 ms, then starts turning.
- Slider: opening moves the whole box back by half the drawer's way, so it stays in the middle of the bed. The camera has room for the tallest caliber opened: a .308 box is twice as tall as a 9mm one.
- `getContext("webgl2", {failIfMajorPerformanceCaveat: true, …})`: without a graphics card the pictures stay. Also with `navigator.connection.saveData`.

**Motion** (all times in one table at the top of `spin.js`): a turn 16 s, pace by angle for the slider (front : back = 1 : 2.5); the drawer out while the front is within 50° of the visitor; trays apart by .2 once a turn; the sorter plays its pour at
real speed over and over; printing 1.4 s with `LOOK.grow`, the rounds after it (trays: they come down 30 mm in .35 s; slider: they are in when it opens); pointed at: 0.7 s to the best side by the short way; drag .008 rad a pixel, height between .1 and 1.2;
coasting as in the viewer; 3 s of waiting; idle cards at 30 frames a second, the one in hand at the screen's pace. Slow device: `PACE`'s levels, then only the card in hand moves.

**Words:** the hint "Drag to turn" (a small plate at the stage's lower edge, `aria-hidden`), the button "Stop turning" / "Start turning" (`aria-pressed` not needed: the words change), above the cards' right end.

- [ ] **Step 1: Tests first**, a new part `cards` in `tools/site_test.js` (the test's browser has no graphics card: an init script takes `failIfMajorPerformanceCaveat` out of `getContext`'s options):
  - within 60 s all three cards are `live`; the picture is out of sight, the canvas isn't blank (pixels), there is one WebGL context on the page (count `getContext("webgl2")` calls that gave one);
  - `theta` of each grows by itself; "Stop turning": it doesn't any more, `Spin.still` is true, and still after a reload; "Start turning": it grows again;
  - choosing `.308`: `grow` runs from low to null, the canvas' colours change (orange), the box is taller; three calibers chosen in one go end on the last one;
  - the mouse over the slider's words: `open` reaches 1 and `theta` holds at the best side; away: it shuts and turns on;
  - a drag of 200 px to the left changes `theta` by about 1.6 and doesn't follow the link; a click without a drag opens the viewer's address; a drag up changes `phi`, not past its ends;
  - reduced motion: nothing changes by itself, `Spin.still`, a drag still turns; the button starts it;
  - a card scrolled out of sight isn't drawn (its frame count stands still); a hidden tab neither;
  - with `getContext` giving null, and with a config that answers 500: the pictures stay and follow the pointer, no page error, no "undefined" on the page;
  - the context lost and restored (`WEBGL_lose_context`): the cards draw again; lost for good: the pictures are back;
  - on a phone: a finger down the card scrolls the page, one across it turns the product; at 320 px nothing is wider than the page;
  - the page asks for at most 1.2 MB in all.
- [ ] **Step 2: Run it.** Expected: it fails.
- [ ] **Step 3: Move the shared code** (no copy, no change in what it does): `space.js`, `stack.js`, the hooks in `shade.js` and `files.js`. `node tools/site_test.js pages`, `… hands`, `… build`, `… prints`, `… stress` and `node tools/live_test.js` pass before anything else is written. **Commit** "Viewer: what a card needs too, in files of its own".
- [ ] **Step 4: `site/spin.js`** and its styles.
- [ ] **Step 5: Look:** screenshots of a whole turn of each card in steps of 45°, the printing in four steps, pointed at, .308, a phone, at 1440 and 390 px; the product never leaves its card, the bed is under it, nothing flickers between two frames.
- [ ] **Step 6:** all parts of `site_test.js` and `check.py` pass. **Commit** "Product cards: live 3D on a turning print bed".

### Task 5: The viewer's small faults

**Files:** `viewer/build.js`, `viewer/simulate.js`, `viewer/products.js`, `viewer/viewer.css`, `site/site.css`, `site/site.js`, `viewer.html`, `tools/print_3mf.py`, `products/cartridge-slider/generator/build.py`, `products/cartridge-sorter/firmware/sorter/drive.h` (a comment), `_config.yml`, `tools/site_test.js`, `docs/viewer.md`, `products/cartridge-sorter/README.md`, `CLAUDE.md`

- [ ] **Step 1: Tests first**, in the parts named: 
  - `phone`: on a phone a finger dragged along `#bdots` (44 px high there) names the step under it while it moves and opens it when let go;
  - `build`: no print step's words contain "perimeter" or "0.6 mm nozzle";
  - `hands` (Simulate): halfway through a pour without a miss, the panel says "So far nothing: N cases are still in the machine."; at its end "Nothing: every case reached its own box.";
  - `windows`: in the line-ups of the home page (320, 390, 1440 px) and of Build it no two caliber names' boxes overlap or stand closer than 3 px, with each caliber chosen;
  - `pages`: every page of the viewer has one `h1`, which names the product and the page ("Cartridge slider, Build it"); `viewer.html#cartridge-slider` opens with the foam drawer and its rounds in it; the sorter's tabs are Model, Try it, Build it, Simulate, in the order they have now, and no product shows two pages of one name.
- [ ] **Step 2: Run them.** Expected: they fail.
- [ ] **Step 3: Implement.** `h1` is `.sr`, written by `about()`. The sorter's live page (`#m-live`, `/live` in its address, which stays) is called "Try it" in the tab, docs and search. The slider's config gets `"default_variant": "foam"` from its generator, and a bare product address (`#cartridge-slider`: no caliber in it) opens with every place full; an address that names a caliber means what it always did (no `r<n>`: no rounds). The sleeve's note in `print_3mf.py` loses "with a 0.6 mm nozzle set 2 perimeters" (the card says it); rebuild the config. `_config.yml`: seven calibers, and the sorter (the plans' folder is excluded there already). `drive.h`'s comment: a pour takes about 25 seconds. The dead rule `#sgo`. Links in the foot at least 24 px high.
- [ ] **Step 4:** the parts touched, `node tools/live_test.js`, `python3 tools/build_all.py` with a clean second run, `check.py` pass. **Commit** "Viewer: steps one can tap, one name per page, the slider opens full".

### Task 6: Design notes with the essentials first

**Files:** `products/cartridge-slider/README.md`, `products/cartridge-sorter/README.md`, `site/docs.js`, `site/docs.css`, `site/README.md`, `search.json` (by `pages.py`)

- [ ] **Step 1: The slider's notes.** Order: what it is (a paragraph) and the link to the viewer; what is printed so far (nothing) and what to print first; a table of seven rows with rounds, outside size, time and grams for the whole box at 0.4 and 0.6 mm; the parts in one line each, without "new in v…"; materials; print files; then "How each part works", today's sections, each in `<details markdown="1"><summary>…</summary>` with its heading inside; the wide table and the version history (`v11: the weak points fixed`, `What changed from v7 to v10`) last, folded. No fact is lost: every number and sentence of substance in the old text is still in the new one or was said twice.
- [ ] **Step 2: The sorter's notes:** the six "From v… to v…" sections move to the end under one folded "Earlier versions", each keeping its heading.
- [ ] **Step 3: `docs.js`:** a link to a heading inside a closed `<details>` (from the page's own list, the address, or the search) opens it and scrolls there. `docs.css`: the folds look like the site's (a line above, the chevron that turns, the summary at least 44 px high).
- [ ] **Step 4: Check:** every anchor used elsewhere still exists (`grep -rno "cartridge-slider/[^)]*#[a-z0-9-]*"` and the same for the sorter, against the new headings); the `python3 tools/pages.py` search has the same section titles as before, but for the ones moved; render both pages (Jekyll if it installs, else kramdown) at 1440 and 390 px: the slider's page is at most 12,000 px high on the phone when closed.
- [ ] **Step 5:** `check.py` passes. **Commit** "Design notes: the essentials first, the history folded".

### Task 7: The whole thing once more

- [ ] `python3 tools/build_all.py` (then `git status` clean), `python3 tools/strips_test.py`, every part of `node tools/site_test.js`, `strength_test.js`, `carve_test.js`, `live_test.js`, `check.py`.
- [ ] Pictures of the home page, a hovered piece in Build it, and a phone, for the owner.
