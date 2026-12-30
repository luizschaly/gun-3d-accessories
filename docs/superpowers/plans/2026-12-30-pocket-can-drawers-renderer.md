# Pocket can, nose-down drawers, isolating and friction: Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add the pocket can, turn the slider's rounds nose down, and let the viewer isolate pieces and groups and show drag force, still and in motion.

**Architecture:** Generators own all data: parts, groups and rubbing zones go into each `config.json`. The viewer gets two new classic scripts, `select.js` (what is selected, hidden, faded, undone) and `friction.js` (zones, forces, legend); the shader colours zones and contact spots from uniforms.

**Tech Stack:** Python 3 (manifold3d, trimesh, mujoco 4.2.0), plain JavaScript with WebGL 2, MuJoCo WASM 4.2.0, Playwright, PrusaSlicer 2.7.2.

**Spec:** `docs/superpowers/specs/2026-12-30-pocket-can-drawers-renderer-design.md`

## Global Constraints

- Read the repository's `CLAUDE.md` first; it binds every task. Never read or hand-edit generated files (`models/**`, `viewer-meshes/**`, `pours/**`, configs); change the generator.
- Not touched: `viewer/build.js`, `viewer/printing.js`, `viewer/prints.js`, `viewer/planner.js`, and the Build it parts of `viewer.html`, `viewer/viewer.css`, `docs/viewer.md` (another session owns them). If one must change, report it instead.
- Classic scripts share one global scope: no name twice (`tools/check.py` checks). `site/spin.js` uses `files.js`, `config.js`, `space.js`, `shade.js`, `mesh.js`, `stack.js`: those six may use nothing of the viewer's other files.
- Every fit, force and friction figure is unmeasured: say **Estimated** or **not printed yet**. Never invent a number or a slicer figure.
- The pocket can is drawn from scratch. Never open, download or trace a file of the MakerWorld reference.
- Slider stays v13 and its outside, frame, runners and fronts don't change. The stackable trays' rounds stay nose up.
- After `viewer/` or `site/` changes: `python3 tools/stamp.py`. After `index.html`, README or `docs/`: `python3 tools/pages.py`. A second `tools/build_all.py` changes nothing.
- No personal data, no model names of an AI in commits' text beyond the given trailer. Never merge to `main`; never publish a release.
- Match the prose and code style around you (long lines, plain words, comments that say why).

## Review Focus

1. Ctrl is let go outside the window, or the window loses focus while it is held: the selection waits, nothing is stuck glowing. (Task 5)
2. Something is isolated and then the caliber, front, variant or layer count changes: no empty picture; what no longer exists is dropped, and if nothing is left all is shown. (Task 5)
3. The same piece is there four times (runners): one click selects one, a list row or a group selects all. (Task 5)
4. A drawer pulled fully out with no rounds, or one round: friction stays finite, never negative or NaN. (Task 7)
5. An old `hide<n>` link, or an `only~` link to a piece that is gone: opens without an error. (Task 5)

---

### Task 1: Parts data and its reader

**Files:**
- Modify: `products/cartridge-inserts/generator/{build,split,build_foam}.py`, `products/cartridge-slider/generator/build.py`, `products/cartridge-sorter/generator/build.py`, `tools/configpack.py`, `viewer/config.js`, `tools/check.py`, `products/README.md`
- Create: `tools/parts_test.js`

**Interfaces:**
- Produces: config `"groups": [{"id","name"}]` at the top level; `id`, `groups` on every row of `print_parts`, `parts`, `supports.items`, `accessories.items`; `mat`, `qty` on every printed row.
- Produces: JS `partsData(cfg, set, c, variant, front)` and Python `parts_data(cfg, version, c, variant, front)` → `[{id, name, groups, qty, file, mat, color, g, time, bought, once}]`. `qty` is for one unit, drawers counted (`per: "drawer"` rows are multiplied). `file` is null when `bought`. `once` marks test pieces.

- [ ] **Step 1: Write the failing test** `tools/parts_test.js`: for every product, caliber, variant and front, the JS reader equals the Python one (run `python3` once, all as JSON); each row has a non-empty `id`, `name`, `groups`, `qty >= 1`, `color`, and (`bought` or an existing print file and `mat`); ids are unique in a list; every group is in `cfg.groups`; every assembled piece's `id` is in the list. Spec values: a slider frame with small drawers has 4 runners; the 9mm hole deck is `qty` 2.
- [ ] **Step 2:** `node tools/parts_test.js` fails: `partsData is not defined`.
- [ ] **Step 3:** Add ids and groups in the generators, groups as the spec's section 1 lists them. The trays get `print_parts` rows only if every reader of that field still says the same; otherwise put the rows where `partsData` finds them, and say in `products/README.md` where.
- [ ] **Step 4:** Write both readers and the same checks in `tools/check.py`.
- [ ] **Step 5:** Build, then `node tools/parts_test.js`, `python3 tools/check.py`, `node tools/site_test.js build prints pages` pass. Weights and times the pages show are what they were.
- [ ] **Step 6:** Document the fields and the reader in `products/README.md` for the other session. Commit.

### Task 2: Nose-down drawers

**Files:**
- Modify: `calibers.json`, `products/cartridge-slider/generator/{module,drawer,tests,checks_drawer,checks_shared,checks_wall,build}.py`, `calibration/build.py` if its slider pieces follow, `viewer/stack.js`, `viewer/try.js` (`rounds()`), `viewer/stress.js` (`standing()`), `products/cartridge-slider/README.md`
- Create: `products/cartridge-inserts/generator/nose.py`

**Interfaces:**
- Produces `nose.py`: `body_hole(cal) -> float` (case_base + 0.7), `least_deck_top(cal, floor, thick) -> float`, `seat(cal) -> Manifold` (cone ring on z = 0, centred), `round_shape(cal, nose) -> Manifold` for `nose` in `usual, flat, hollow, wadcutter` (nose at z = 0, head up). `cal` is a `calibers.json` entry.
- Produces: caliber fields `bullet_diameter`, `case_length` in `calibers.json` with `*_source`; item field `"nose": "down"`, read by `roundMeshes(c)`.

- [ ] **Step 1: Write failing checks** in `checks_drawer.py`: deck top ≥ 14.1 (9mm, .38 TPC), 13.4 (.22 LR), 35.1 (.308), others no lower than today; each nose shape stands, head no higher than the longest usual round's; lean ≤ 3° usual, ≤ 5° others; head ≥ 10 mm over the deck; straight way out; `M.ROOM` kept; ≥ 2 mm of deck above the case's mouth, .308 above its shoulder.
- [ ] **Step 2:** Run the generator for `9mm-luger`: the new checks fail.
- [ ] **Step 3:** Write `nose.py`, then seats, closed floor, deck, pad and posts. Stop and report if any drawer's outside would change.
- [ ] **Step 4:** All seven calibers build, every old check passes or is rewritten to what is now true, with the reason in the commit.
- [ ] **Step 5:** Draw rounds by `nose` in `stack.js`; Try it and Stress take the seat and the round's place from it. Screenshot 9mm, .38 Special and .308, both variants: bullets down, nothing pokes through.
- [ ] **Step 6:** README: what changed, untested, a link to the commit before. `node tools/strength_test.js`, `node tools/site_test.js stress acts` pass. Commit.

### Task 3: The pocket can

**Files:**
- Create: `products/pocket-can/generator/{can,checks,build}.py`, `products/pocket-can/README.md`
- Modify: `products.json`, `_data/docs.json`, `tools/{build_all,pages,print_3mf,releases,estimates}.py` as the other products need, `site/spin.js` (`POSES`), `tools/pictures.js` (`TURNS`), `viewer/try.js` (`canBodies`), `CLAUDE.md` map

**Interfaces:**
- Consumes: `nose.py` (Task 2); the parts fields and `parts_data` (Task 1).
- Produces: product id `pocket-can`, version `v1`, variants `insert` (with the accent ring, default) and `plain`; groups `body`, `lid`, `ring`; `layer_pitch`, `holes`, `round_g`, `nose: "down"`; JS `canBodies(c, layers, list, n)` returning what `trayBodies` returns.

- [ ] **Step 1: Write failing checks** in `checks.py`: 12 rounds (.22 LR 19); width and height within 5 mm of 55 × 35 (9mm) and 63 × 76 (.308); lid 0.4 mm over the longest round and flat there; three lugs, turn ≤ 90°, click at both ends; no overlap shut, turning or lifting; walls ≥ 0.8 mm; no overhang steeper than 45° in the print pose; heads ≥ 10 mm over the deck.
- [ ] **Step 2:** They fail. **Step 3:** `can.py` makes `base`, `lid`, `ring`, `lock_test`; the look as in the spec's section 2. **Step 4:** All pass for seven calibers.
- [ ] **Step 5:** `build.py` writes models, 3MFs and the config with steps. Slicer figures come from PrusaSlicer 2.7.2 with the repository's profiles, and are entered in `SLICED`.
- [ ] **Step 6:** Register it on the site, with README and card. The viewer's pages open it: Editor, Build it (from data only), Try it with closed cans, one to three high.
- [ ] **Step 7:** `node tools/site_test.js pages cards home docs` pass, with the can added to their lists. Commit.

### Task 4: Mock-up of the controls (controller, not a subagent)

- [ ] The bar, Pieces panel, Select mode, friction legend and readout, pause and speeds, at 1440 and 390 px, made with Claude Design and the frontend-design skill in the site's own tokens. The user approves it before Tasks 5 to 7 draw any interface.

### Task 5: Selecting, isolating, groups

**Files:**
- Create: `viewer/select.js`
- Modify: `viewer/{render,parts,try,live,simulate,playground,view,stack,ui}.js`, `viewer.html`, `viewer/viewer.css`, `tools/site_test.js`, `viewer/README.md`, `docs/viewer.md`

**Interfaces:**
- Consumes: `partsData` and groups (Task 1); the approved mock-up (Task 4).
- Produces: `keyOf(it) -> string` (stable across pages: part id, frame, drawer, which of the same); `Pieces = {picked:Set, hidden:Set, faded:Set, only(keys), show(), undo(), group(id) -> keys, holding, flags() -> [string], read(flags)}`; `visible(it)` and `pickPoint(e)` read it. `HIDDEN` and `THROUGH` are gone.

- [ ] **Step 1: Write failing tests**, a part `select` in `tools/site_test.js`, on every product and each of `current, try, playground, simulate, live`: Ctrl+click two pieces, let go, only those two are visible; Cmd when the platform is a Mac; second click takes out; Show all; Undo; group isolate; box; Select button by touch; the address restores it; `hide3` still works; a simulation's time goes on while isolated, and with the same start its `qpos` equals an unisolated run's; Ctrl+click grabs no drawer; Ctrl+K still opens search; Review Focus 1, 2, 3 and 5.
- [ ] **Step 2:** `node tools/site_test.js select` fails. **Step 3:** Write `select.js` and its hooks. **Step 4:** Bar, panel, search, Select button as in the mock-up; keyboard and WCAG AA.
- [ ] **Step 5:** `select faces acts wall try simulate live windows` pass. Docs, `stamp.py`, `pages.py`. Commit.

### Task 6: Friction, standing still

**Files:**
- Create: `viewer/friction.js`, `tools/friction_test.js`
- Modify: the four products' generators (`rubs`), `viewer/shade.js`, `viewer.html`, `viewer/viewer.css`, `tools/check.py`, `tools/site_test.js`

**Interfaces:**
- Produces: config `"rubs": [{"id", "a", "b", "mu", "press", "zones": [{"on": "a"|"b", "at": [[x,y,z],[x,y,z]]}]}]`, boxes in the part's own coordinates, `press` naming a rule in `friction.js` or null (force not known); `friction_max_n` for the legend.
- Produces: `pressOf(rule, state) -> N`; `drawerPress(c, out, g, y, accel) -> {rail:[front, rear], channel:[front, rear], drag}`; an item's `it.zones = [{lo, hi, heat}]` (heat −1: not known) and `LOOK.spots = [{p, r, heat}]`, drawn by `shade.js` (at most 8 zones an item, 32 spots).

- [ ] **Step 1: Write failing tests** `tools/friction_test.js`: `drawerPress` against hand sums at 0, 128 and 184 mm: supports sum to the weight, moments to zero; at 184 mm rail presses add to about 1.5 × and channel presses about 4 × the drawer's weight; no rounds or one round gives finite numbers ≥ 0; drag = 0.3 × press; against Stress's support forces within 10 %.
- [ ] **Step 2:** Fails. **Step 3:** The sums. **Step 4:** Zones from the generators' own sizes; `check.py` samples each zone and fails unless it lies within 0.3 mm of both parts' surfaces somewhere along their travel.
- [ ] **Step 5:** Shader, grey rest, hatch for not known, legend in N with **Estimated**, readout. Off with Stress on, and the other way.
- [ ] **Step 6:** `site_test.js` part `friction` on every product and variant in the Editor and Playground: something is coloured, nothing outside a zone is, a full drawer's figure is over an empty one's. Commit.

### Task 7: Friction in motion, pause and slow motion

**Files:**
- Modify: `viewer/{friction,try,machine,live,simulate}.js`, `products/cartridge-sorter/simulation/record.py`, `tools/{live_test,site_test}.js`, `viewer.html`

**Interfaces:**
- Consumes: Task 6's `drawerPress`, `it.zones`, `LOOK.spots`.
- Produces: worker message `{rubs: Float32Array [x, y, z, N, case, …]}` in the picture, only while `{friction: true}` was asked; `TR.speed` and `LV.speed` in `{0, .25, .5, 1}`.

- [ ] **Step 1 (controller, before this task):** Rerun three recorded seeds with `record.py` into a scratch folder and compare bytes. Same: forces are recorded beside every pour as `pours/<seed>.rubs.gz`, the pours untouched. Not the same: Simulate marks touching places as not known.
- [ ] **Step 2: Write failing tests:** the drag Try it applies equals the one shown; it rises from 128 to 184 mm; colours change while a drawer moves and while the sorter runs; paused, `time` stands still but the view turns and pieces can be isolated; at ¼ the simulated time is a quarter; `tries falls` still agree with the tipping sums; `live_test.js` score and pace unchanged with friction off.
- [ ] **Step 3:** Fails. **Step 4:** Build it. **Step 5:** All pass, also Review Focus 4. Commit.

### Task 8: Finish

- [ ] Slicer figures of every changed slider part, sliced with 2.7.2 and entered in `SLICED`; README tables follow.
- [ ] `node tools/pictures.js`, its shapes into `site/shots.js`; look at every picture.
- [ ] Docs: `docs/viewer.md` (not its Build it part), `viewer/README.md`, `CLAUDE.md`, `README.md`.
- [ ] `tools/build_all.py` twice, the second changes nothing; `check.py`; every node test; `site_test.js` whole.
- [ ] Whole-branch review, fixes, push. A list for Session 2.
