# Prototypes

Design iterations that are not production models yet. Production models stay in [`models/`](../models) and are listed in
[`config.json`](../config.json); nothing in this folder changes them.

Every iteration gets its own folder and is never overwritten: a series letter and a number (`l1/`, `l2/` …), the next
round of a series goes in the next number. The [viewer](https://luizschaly.github.io/gun-3d-accessories/viewer.html#cartridge-inserts/prototype) finds new folders by itself:
**adding an iteration means adding files, nothing else.** You don't edit the viewer or `config.json`.

There are no prototypes in development right now. Earlier iterations are preserved in the repository history (the
foam inserts' F1, S1, K1 and K2 and the slider's C1 were last in commit
[`a538232`](https://github.com/luizschaly/gun-3d-accessories/tree/a538232/products)):

**From the foam inserts** (a product of its own until it became the foam deck variant):

- **F1: five foam concepts** (9mm). C (the tray with a foam deck) became the foam deck (commit `68d716f`).
- **S1: split trays** (9mm). The tray cut in half to fit a 180 mm bed, five ways to join the halves. D (slide-lock
  hooks) is the split trays of both variants.
- **K1: lighter tray supports** (9mm). Five ways to carry the tray above with less plastic than three silica cassettes.
  C (hex fins) was released and then replaced by K2's design, which keeps a cassette in every layer.
- **K2: end supports with the centre cassette kept** (9mm). Five ways to replace only the two end cassettes. B (rail
  columns) is the supports of both variants.

**H-series (humidity).** H1 compared five concepts. H1-C Band Cassettes became the production design (**v6**); the other four concepts were retired (H1-E was kept as a reference until v7 and then removed too; its last version is
in commit [`f2c54e5`](https://github.com/luizschaly/gun-3d-accessories/tree/f2c54e5/prototype/h1-e)). Everything H1 contained,
including the original H1-C files and the five-concept report, is preserved in commit
[`032227f`](https://github.com/luizschaly/gun-3d-accessories/tree/032227f/prototype/h1), the last commit before the clean-up.

**L-series (load-bearing cassettes).** L1–L3 tested whether the v6 silica cassettes could lift and space the layers
instead of the corner posts; L4 (interlocking trays) and L5 (spine carriers) tried substantially different stacking.
**L2 Distributed Cassette Support became the production design (v7**); L1, L3, L4 and L5 were removed.
All five, with their renders and the six-way comparison, are preserved in commit
[`a738fb2`](https://github.com/luizschaly/gun-3d-accessories/tree/a738fb2/prototype).

## Layout

```
prototype/
  README.md                                  this file
  l6/                                        one folder per iteration: <series letter><number>, lowercase
    README.md                                identifier, objective, changes, calibers, status, limitations
    prototype.json                           the same facts for the viewer (optional but recommended)
    report.html                              optional: research, comparison, recommendation
    9mm-luger/                               one folder per caliber, named like the caliber ids in config.json
      a-base-tray/                           one folder per model: <letter>-<short-name>
        model.json                           name, summary, specs, parts and the views the viewer draws (optional)
        README.md                            optional
        9mm-luger_h1a_base-tray.stl          printed parts: <caliber>_<iteration><letter>_<part>.stl
        assembly/9mm-luger_h1a_silica.stl    extra pieces for the assembled/service views (fill, purchased parts, poses)
        renders/9mm-luger_h1a_iso.jpg        images; renders/<...>_thumb.jpg is the card picture in the viewer
```

Naming rules:

- Iteration folders: a series letter and a number (`h1`, `l1`, `l2`, … `l10`); a single model kept from an iteration can
  have its own folder (`h1-e`, as before). Shown as L1, L2 … (or the `id` in `prototype.json`); sorted by name, newest first.
- Models inside an iteration: a letter and a short name (`a-base-tray`, `b-drawer-box`). The viewer shows `b-drawer-box`
  in `h2` as **H2-B · Drawer box** when there's no `model.json` to name it.
- Caliber folders use the ids from `config.json` (`9mm-luger`, `45-acp`, `38-tpc`, `357-mag`, `22-lr`, `308-win`); the viewer
  groups models by caliber and shows the caliber's name. A model can also sit straight in the iteration folder.
- Files: `<caliber>_<iteration><letter>_<part>.stl`, lowercase with hyphens, for example `9mm-luger_h2b_drawer-cover.stl`.
- Folders or files starting with `_` or `.` are ignored at any depth (use `_drafts/` for work in progress, `_shared/` for
  files several models use;
  `_config.yml` lists `_shared` and `_assembly` so GitHub Pages publishes them; list any new `_` folder there too).

## Adding an iteration (L6, H2 …)

1. Create `prototype/l6/` with a `README.md` (as [H1-E's README](https://github.com/luizschaly/gun-3d-accessories/blob/f2c54e5/prototype/h1-e/README.md) did): identifier, design
   objective, changes from previous iterations, calibers, status, known limitations.
2. Add `prototype.json` (below). Without it the viewer still lists the iteration, titled from the README's first heading.
3. Add one folder per model with its STL files. That's enough for the viewer to show each part and all parts laid out.
4. Optional: add `model.json` for names, specs, an assembled view and a service view, and `renders/` images.
5. Commit and push to `main`. GitHub Pages republishes in a minute or two (the CDN can hold old files for up to 10 minutes),
   and the viewer's **Prototypes** list shows L6. The ↻ button in the list looks again.

Never change or delete the files of an earlier iteration; add a new one. To reuse a production part, reference it from
`model.json` (for example `../../../../models/v10/9mm-luger/9mm-luger_insert.stl`) instead of copying it.

## prototype.json

Every field is optional.

```json
{
 "id": "H2",
 "title": "Twist-Capsule Box, second round",
 "status": "in progress",
 "date": "2027-01-10",
 "revision": 1,
 "based_on": "H1-E Twist-Capsule Box",
 "objective": "What this iteration is for.",
 "changes": ["What changed from the previous iteration."],
 "calibers": ["9mm-luger"],
 "limitations": ["What is not done or not checked yet."],
 "report": "report.html",
 "recommended": "9mm-luger/a-capsule-box",
 "notes": "Anything else."
}
```

`status` drives the badge colour: *recommended, approved, released, chosen* show green; *in review, testing, pending*
amber; *concept, draft, in progress, planned* blue; *archived, superseded, rejected* grey. Any other word shows grey.
`recommended` is a model folder path inside the iteration.

## model.json

Every field is optional. Paths are relative to the model folder.

```json
{
 "code": "H1-E",
 "name": "Twist-Capsule Box",
 "caliber": "9mm-luger",
 "status": "recommended",
 "summary": "One or two sentences.",
 "specs": { "Silica gel": "43.5 g", "Added height": "+18.4 mm" },
 "parts": [
  { "file": "9mm-luger_h1e_box.stl", "name": "Box", "material": "PETG", "mass_g": 274.1, "size_mm": [90, 255, 85.03], "color": "#3B4550" }
 ],
 "views": {
  "assembly": { "name": "Assembled", "description": "Two layers as stored.", "items": [
   { "file": "9mm-luger_h1e_box.stl", "name": "Box", "color": "#3B4550", "at": [0, 0, 0], "role": "part" },
   { "file": "../../../../models/v10/9mm-luger/9mm-luger_insert.stl", "name": "Insert, layer 1", "color": "#7E8A94", "at": [2.5, 2.5, 18.4], "role": "product" }
  ] },
  "service": { "name": "Service", "items": [] }
 },
 "renders": { "iso": "renders/9mm-luger_h1e_iso.jpg" },
 "thumbnail": "renders/9mm-luger_h1e_thumb.jpg",
 "compare": { "product": "v10/9mm-luger", "variant": "foam", "layers": 2 }
}
```

- `views`: each view is a list of STL files placed by a move (`at`, in mm; no rotation). The first view opens by default.
  Two flags show a part stored in its print pose: `"flip": true` turns it over about X (a lid printed plate-down);
  `"stand": true` lays down a part printed standing on its end (a slider sleeve), its top end to the front at y = 0, z = 0.
  The viewer adds **All parts, laid out** and one view per part from `parts` (or from the STL files in the folder).
- `animations` (optional): step-by-step animations, listed under **Animations** in the view menu and played by
  **▶ Animate**. Each has `name`, `description`, `items` and `steps`:
  ```json
  "animations": { "open": { "name": "Opening and shutting", "items": [
      { "id": "sleeve", "file": "x_sleeve.stl", "stand": true, "color": "#7E8A94" },
      { "id": "drawer", "file": "x_drawer.stl", "at": [0, 0, 2], "group": ["drawer"] },
      { "id": "latch", "file": "_assembly/x_drawer-latch.stl", "at": [0, 0, 2], "group": ["drawer"], "overlay": true },
      { "id": "pull", "arrow": [0, -30, 0], "at": [40, -7, 19], "group": ["drawer"] } ],
    "steps": [
      { "caption": "Shut.", "set": { "sleeve": { "alpha": 0.3 }, "latch": { "hl": 1 } }, "duration": 1, "hold": 2 },
      { "caption": "Pull the plate.", "set": { "drawer": { "move": [0, -80, 0] }, "pull": {} } } ] } }
  ```
  Items are view items with an `id`, optional `group` names, a starting `alpha` (0 hidden, 1 solid), and two extras:
  `overlay` (a copy of part of another item, drawn over it and shown only while highlighted) and `arrow` (a vector
  from `at`, drawn as an orange arrow). Each step changes items by id or group: `at` (absolute), `move` (relative),
  `alpha`, `hl` (1: glow), over `duration` seconds, then holds for `hold` seconds. Highlights and arrows last only the
  step that names them. The viewer frames everything the animation passes through.
- `role` sorts items into groups the viewer can hide: `part` (printed), `product` (production inserts and supports),
  `fill` (silica gel), `accessory` (cards, windows, purchased parts) and `context` (reference objects such as your
  existing box; hidden until ticked).
- `roles` (in `model.json`) renames the groups for that model, and can name groups of its own:
  `"roles": {"silica": "v8 silica cassettes", "rounds": "Rounds (stand-ins)"}`. Only `context` starts hidden.
- `compare` names the current product shown next to the prototype in **Compare with current** (version/caliber id from
  `config.json`, variant: `insert` or `foam`, layers; `"cassettes": false` hides the supports between them). Without it the viewer uses
  the newest version of the model's caliber, 2 layers.

## How the viewer finds prototypes

- **On GitHub Pages** it asks the GitHub API for the repository's file list (one request, cached for 2 minutes in the tab).
- **With `python3 -m http.server`** it reads the server's folder listings.
- **With Open folder… or a dropped folder** it uses the files you picked.

A folder with a `model.json` or with STL files is a model; `assembly/`, `renders/` and `parts/` belong to the model above
them. Missing or unreadable `prototype.json` or `model.json` files, empty iterations and missing STL files are reported in
the panel instead of stopping the viewer. Prototype links look like
`viewer.html#cartridge-inserts/prototype/l6/9mm-luger/a-model-name?view=service&cmp=product`.

The prototype files were generated from the CAD scripts that built the concepts (manifold3d); the STLs are the source of truth here.
