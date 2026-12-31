# One table of ammo sizes: Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** `calibers.json` holds every size of a caliber that a generator or the sorter needs, checked when it is read, and nothing keeps a copy.

**Architecture:** A new `tools/ammo.py` is the only Python reader of `calibers.json`: it checks the table and hands it out. The generators take their clearances from it, and the sorter's simulation builds its `CASES` from it.

**Tech Stack:** Python 3, manifold3d, trimesh, MuJoCo (`products/cartridge-inserts/generator/requirements.txt`). Tests are plain scripts, as `tools/strips_test.py`.

**Spec:** `docs/superpowers/specs/2026-12-31-ammo-table-design.md`

## Global Constraints

- `clearance.over_rim` is 1.0 and `clearance.over_case` 0.7 for all seven calibers; `fired_shorter` is 0.48 for `9mm-luger`, 0.45 for `38-tpc`, 0.3 for the others.
- Every STL and `config.json` of the inserts, the slider and the can stays byte for byte the same.
- The simulation's score is reported as it comes out, better or worse. Never leave out a bad pour.
- Every fit stays described as unprinted. No layout, blade or mechanism changes. No change in `viewer/`, `site/` or `print/`.
- Generated files are rebuilt, not edited. Work on `claude/beautiful-dirac-82y0l2`.

## Review Focus

- A new caliber entered without a clearance: the build names the caliber and the field, no `KeyError`. (Task 1)
- A size typed as text, zero, negative, or in inches (a rim of 0.392): refused with the field's name. (Task 1)
- A case longer than its round, or a neck wider than its base: refused. (Task 1)
- A shoulder's length without its diameter: refused. (Task 1)
- A changed clearance really changes the holes, in trays and in drawers and cans, and nothing keeps the old number. (Task 2)

---

### Task 1: The table and its reader

**Files:** Create `tools/ammo.py`, `tools/ammo_test.py`. Modify `calibers.json`, `tools/check.py`.

**Interfaces, produced:**
- `ammo.load(path=ROOT / "calibers.json") -> dict[str, dict]`: the entries by id, in the file's order, checked.
- `ammo.problems(calibers: list[dict]) -> list[str]`: one line for each fault, `"<id>: <field> <what is wrong>"`; empty when all is well. `load` raises `SystemExit` with these lines.

- [ ] **Step 1: Take the baseline.** Install the requirements, run `python3 tools/build_all.py`, and see `git status --short` empty. Save `find products calibration -name '*.stl' | sort | xargs sha256sum` to the scratchpad as `before.sha`.
- [ ] **Step 2: Write the failing test** `tools/ammo_test.py`:

```python
T = ammo.load()
assert len(T) == 7 and list(T)[0] == "9mm-luger"
assert all(c["clearance"] == {"over_rim": 1.0, "over_case": 0.7} for c in T.values())
assert {i: c["fired_shorter"] for i, c in T.items() if c["fired_shorter"] != 0.3} == {"9mm-luger": 0.48, "38-tpc": 0.45}

def faults(change, cid="9mm-luger"):       # the table with one entry changed
    table = copy.deepcopy(list(T.values())); change(next(c for c in table if c["id"] == cid)); return ammo.problems(table)

for change, field in [(lambda c: c.pop("clearance"), "clearance.over_rim"),
                      (lambda c: c["clearance"].pop("over_case"), "clearance.over_case"),
                      (lambda c: c["cartridge"].update(rim_diameter="9.96"), "cartridge.rim_diameter"),
                      (lambda c: c["cartridge"].update(rim_diameter=0.392), "cartridge.rim_diameter"),
                      (lambda c: c.update(case_length=-1), "case_length"),
                      (lambda c: c.update(case_length=float("nan")), "case_length"),
                      (lambda c: c.update(case_length=30.0), "case_length"),
                      (lambda c: c.update(neck_diameter=10.5), "neck_diameter"),
                      (lambda c: c.update(fired_shorter=19.15), "fired_shorter")]:
    assert any(line.startswith(f"9mm-luger: {field} ") for line in faults(change)), field
assert any(line.startswith("308-win: shoulder_diameter ") for line in faults(lambda c: c.pop("shoulder_diameter"), "308-win"))
assert ammo.problems([*T.values(), T["9mm-luger"]]) == ["9mm-luger: id is there twice"]
```

- [ ] **Step 3: Run it:** `python3 tools/ammo_test.py`. Expected: fails, no module `ammo`.
- [ ] **Step 4: Add the fields to `calibers.json`:** `clearance`, `fired_shorter`, and `case_g`, an empty case's estimated weight, from the sorter's list (.65, 3.9, 3.7, 5.2, 4.4, 5.6 and 10.7 g for .22, 9mm, .38 TPC, .357, .38 Special, .45, .308). Its `about` says what each is and that the clearances are unprinted.
- [ ] **Step 5: Write `tools/ammo.py`.** Limits: diameters 2 to 30 mm, lengths 5 to 150 mm, each clearance over 0 and at most 3 mm, `fired_shorter` from 0 to 2 mm, weights over 0. Then: `case_length` < overall length; bullet ≤ neck ≤ case base ≤ rim; `shoulder_length` and `shoulder_diameter` both or neither, the shoulder before the case's mouth, its diameter from the neck's to the base's.
- [ ] **Step 6: Run the test.** Expected: exits 0 and prints `ok`. Make `tools/check.py` report `ammo.problems()` among its faults; `python3 tools/check.py` passes.
- [ ] **Step 7: Commit.**

### Task 2: The generators read it

**Files:** Modify `products/cartridge-inserts/generator/{geometry,nose,build,build_foam}.py`, `products/cartridge-slider/generator/{module,checks_wall}.py`, `products/pocket-can/generator/can.py`, `products/cartridge-sorter/generator/{parts,build}.py`. Test: `tools/ammo_test.py`.

**Interfaces:** Consumes `ammo.load()`. `geometry.caliber(c, …)` loses its `clearance` argument and looks `over_rim` up by `c["id"]`: `c` may be a config's entry, which doesn't carry it, and must not start to. `nose.body_hole(cal)` adds `cal["clearance"]["over_case"]`; `nose.PLAY` goes.

- [ ] **Step 1: Add the failing test:** with `over_rim` 1.4 and `over_case` 0.9 patched into the loaded 9mm entry, `geometry.caliber(entry)["d"] == 11.36` and `nose.body_hole(entry) == 10.83`; unpatched 10.96 and 10.63.
- [ ] **Step 2: Run it.** Expected: the patched numbers fail.
- [ ] **Step 3: Change both functions, and every `json.loads(… "calibers.json" …)` in the files above to `ammo.load()`.** `grep -rn 'calibers.json").read_text' products calibration` then finds only the sorter's `simulation/`.
- [ ] **Step 4: Run the test** (`ok`), then `python3 tools/build_all.py`. `git status --short` shows no generated file, and the STL sums equal `before.sha`.
- [ ] **Step 5: Commit.**

### Task 3: The sorter reads it

**Files:** Modify `products/cartridge-sorter/simulation/{sorter_sim,record}.py`, `products/cartridge-sorter/README.md`. Rebuilt: `pours/`, `live.json`, its `config.json`. Test: `tools/ammo_test.py`.

**Interfaces:** `CASES` keeps its shape, `{id: (rim, body, length, mass, (neck, shoulder start) or None)}`, and `SHORTER` becomes `{id: mm}` for all seven; both are worked out from `ammo.load()`, `body` from `case_base_diameter`. Their users stay as they are.

- [ ] **Step 1: Add the failing test:** for every caliber `CASES[c]` equals the table's rim, case base, case length, `case_g`, and for the .308 `(8.72, 39.6)`; `SHORTER[c] == fired_shorter`.
- [ ] **Step 2: Run it.** Expected: fails at the .22's length, 15.6 against 15.57.
- [ ] **Step 3: Build both from the table,** and make `record.fingerprint()` cover those values, so that a changed size asks for new pours.
- [ ] **Step 4: Run the test** (`ok`), then `python3 products/cartridge-sorter/simulation/record.py` in the background (about 15 min), then `tools/build_all.py`.
- [ ] **Step 5: Bring the README in step:** the score and the numbers by caliber from `pours/index.json`, each older test marked as made with the earlier case sizes. If the score is lower than 431 of 448, it says so.
- [ ] **Step 6: Run** `node tools/live_test.js`, `node tools/parts_test.js`, `node tools/friction_test.js`, `node tools/print_test.js`, `node tools/site_test.js`, `python3 tools/check.py`. Expected: all pass.
- [ ] **Step 7: Say it in the docs:** the table's new fields and `tools/ammo.py` in `CLAUDE.md`, `docs/repository.md` and `products/cartridge-inserts/generator/README.md`; then `tools/pages.py` and `tools/check.py`. Commit and push.
