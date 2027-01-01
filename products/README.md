# Products

One folder per product. Each is self-contained: its models, its notes and the code that builds it. Nothing in one
product's folder changes another.

## Adding a product

1. Make a folder `products/<id>/`, with a short lowercase id (`display-block`, `cover-plate`).
2. Put the STL files in `products/<id>/models/<version>/…` (git leaves them out: the generators make them, and people get them from the
   releases; add a hand-made one with `git add -f`) and write `products/<id>/config.json` (below) and a
   `README.md`. Keep only the current version: a new one replaces it (older ones stay in the repository's history).
3. Add it to [`../products.json`](../products.json): `{"id": "<id>", "name": "…", "path": "products/<id>/", "category": "<category>", "summary": "…"}`.
   `category` is the `id` of one of its `"categories"`; add one there when none fits (one without products isn't shown).
   The first product in the list is the one the viewer opens by default. `"legacy_links": true` marks the product
   that addresses without a product id (links made before the product menu) open. A product that is folded into another
   goes under `"moved": {"<old id>": {"to": "<id>", "variant": "<variant>"}}`, so its old links open that variant.
   `"custom": "insert"`, `"drawer"` or `"pocket"` gives a product the viewer's [Custom size](../docs/viewer.md#custom-size) page.
4. Run `python3 tools/viewer_meshes.py` from the repository root, so the viewer gets the small copies of the models.
5. To give people the STL files, name their ZIP in the config (`"stl"` below) and publish it: `python3 tools/releases.py --publish`.
6. Give it a page in [`_data/docs.json`](https://github.com/luizschaly/gun-3d-accessories/blob/main/_data/docs.json) with the words and the picture of its card on the home page (see [`../site/README.md`](../site/README.md)), and
   what the card counts in `../tools/pages.py`; then run that.
7. Push. The home page, the menus and the search list it under its category; its address in the viewer starts with `#<id>/`.

## `config.json`

The smallest config the viewer can show: a version with the models of its caliber row (the viewer shows the first version listed).
Paths are relative to the product folder.

```json
{
  "versions": {
    "v1": {
      "title": "first release",
      "version": "1.0",
      "items": [
        {
          "id": "small",
          "name": "Small",
          "color": "#3E6FB0",
          "files": {"main": "models/v1/small.stl"},
          "parts": [{"file": "models/v1/small_lid.stl", "name": "Lid", "at": [0, 0, 20], "color": "#C98A2A", "flip": true}],
          "specs": {"Size": "60 × 40 × 20 mm", "Material": "PETG"},
          "mass_g": {"insert": 18.2},
          "note": "Optional line under the specs."
        }
      ]
    }
  }
}
```

- A product that names what it is made of gives its pieces and rows an `id` and `groups`, and the config its `"groups"` ([Parts](#parts)).
- `color` is `#rrggbb`. `parts` are drawn with the main model; `at` moves a part (mm) and `flip` turns a part that is
  stored in its print pose (upside down) over about X. `specs` fills the Details page (a long one is folded: `spec_shorts`, `{label: text}`, has the few words that stand for it, a whole fact), `mass_g.insert` adds a mass line.
- Everything else is optional. The cartridge inserts' config uses more fields (calibers, layers, supports, hole
  positions, print estimates) that switch on the viewer's stacking, rounds and nozzle controls; a product
  without them simply doesn't show those controls.
- **Categories in the printing guide:** `"groups": [{"id", "name"}]` at the top and `"groups": ["<id>"]` on each row (or drawn part) of an item sort its pieces and
  steps; without them a product is one category, named by its `unit`. How: [the Print section's code](../print/README.md#how-a-new-product-gets-its-categories).
- `split` (optional, per item) adds the **Split in half** switch: the tray drawn as two halves instead of the whole.
  `files.half` is one half printed twice (the viewer turns the second copy 180° about `turn_about`, `[x, y]`), or
  `files.front` and `files.back` are two different halves. `mass_g` (`half`, or `front` and `back`), `size_mm`,
  `assembly` and `print_estimate` (as the item's own, per half) fill the Details page and the printing guide. `joining`
  (optional) is the second half's moves from apart to joined, `[[x, y, z], …, [0, 0, 0]]` in mm, for the animation.
- File paths are relative to the product folder; they may lead into another product's (`../cartridge-inserts/…`).
  `python3 tools/check.py` checks that every file a config names exists (of an STL: the viewer's small copy).
- `"stl": "<release>/<file>.zip"` (per item): where its STL files are in the repository's GitHub releases. **Files** in the printing guide links to it, and
  `tools/releases.py` makes the release and the ZIP: every STL the item's config names, but those in an `_assembly/` folder.
- An item with `print_files` has its steps in the printing guide (`print/`) and in 3D in the viewer. They are made from these fields by themselves: each layer's insert (or halves),
  `parts`, rounds (`holes`), `supports` and lids drop in, layer by layer. Nothing to add.
- `light_deck` (per item; the inserts' foam deck): `{posts, post_diameter_min, floor, saves_g}` adds an **Under the pads**
  row to the Details page for a tray with nothing under its foam pads but the floor and posts.
- More for products that aren't trays (the cartridge slider uses them all):
  - `"variants": {"insert": "Standard drawer", "foam": "Foam drawer"}` at the top of the config names the variant
    choices: `insert` is the item as written, any other key a variant in the items' `variant_fields` (below)
    or a `files` key holding another main model. `"default_variant"` is the one the viewer opens with.
  - `"unit": "Frame"` at the top: what one item is called in the layer menu and the printing guide (default: tray).
  - In `parts`: `"variants": [...]` draws a part only with those variants; `"stand": true` lays down a part stored
    standing on its end, its top end to the front at y = 0, z = 0; `"with_drawer": true` moves it with the main model when the drawer is open.
  - `"open": [x, y, z]`: how far the main model slides out when it is pulled.
  - `"variant_specs": {"<variant>": {label: text}}`: Details page lines that replace or add to `specs` for that variant.
  - `"bay": "small"` or `"tall"`, `"drawers": [[x, y, z], …]`: which drawer a frame takes, and where each of them is, measured from the lowest, shut. The main
    model, its rounds (`holes`) and the `parts` with `with_drawer` are there once and belong in every one of these places. `capacity`, `silica_g`
    and `size` (the outside, mm) are a whole frame's; `layer_pitch` and `row_pitch` lead to the next frame up and beside. `"explode": {"drawer": [x, y, z]}`: how far the
    drawers come out in the exploded view, each part's own `explode` on top.
  - A lid that turns (the pocket can): the part has `"turns": {axis, about, free}`, `free` the degrees from shut to open. Taken apart it turns first and then lifts by its own `explode`; the item's
    `"explode": {"rounds": [x, y, z], "next": [x, y, z]}` is how far the rounds come out, and the next one of a stack goes up. `"foot": {top_r, edge, ridge, tall, play}` (mm), for **Try it**, where the lid stays shut: the
    radius of the lid's flat top and of the flat foot that stands on it; how high the round edge above and below is; and of the rim that stands out of the lid and only keeps the next one in line, its outer radius at half its height, how high it is, and its play in the groove.
  - `"print_parts"` and `"print_source"`: a row for each part of an item, `{id, groups, file, name, time, g, "nozzle_0.6": {time, g}, color}` for one piece of it
    (`id` and `groups`: [Parts](#parts)), and
    - `qty`: how many (the generators always write it; 1 without it); `"per": "drawer"`: so many for each of `drawers`, not for the frame. What an item takes is the sum of `qty` ×
      (`"per": "drawer"`: how many `drawers`) × `g`, without the `once` and the foam;
    - `"once": true`: one for the whole order, like a test, never a part of an item;
    - `mat`: `"petg"` or `"tpu"`, totalled apart from the PLA (no `mat`); `"foam"` for what is bought and cut, without a `file`: a pad's `area_cm2` and
      `thickness`, a cord's or a seal strip's `length_mm`;
    - `profile`: how it is sliced, a name in [`../tools/profiles.py`](../tools/profiles.py) (walls, infill, solid layers); `brim`: mm, none without it. `tools/print_3mf.py` sets both in the
      3MF files; `variants`: only with those (the sorter).
  - `"print_files"`: the plates, in the order they are printed: `{name, file, material, parts, note}`, `parts` the STL files on it, one entry for each piece. Two entries, and two
    rows of `print_parts`, may share a file. So count entries, not files.
    - How often it is printed, in one of these ways: `"per": "drawer"`, once for each drawer; `"once": true`, a test, once for the whole order; or neither: once for
      each frame when its parts are a frame's own rows, and as often as the wall asks when they are the version's `accessories` (bases, covers, clips), once for one that no wall
      needs (the handle, which the guide only offers). The slider's build stops at a plate that is none of this.
    - `"clips": n`: so many clips are on it. How many a wall needs comes from its seams, not from its frames. `"front"`: only with that front.
    - `"say"`: what the guide says of the plate under **Files**, in a sentence (a test's: what to do with it), in place of the `note`.
    - `"short"`: what a plate and a piece say of it in the guide: one or two whole sentences. A step of `animations` has one too: what its card in 3D shows, which holds 40 words with its title and buttons.
      **More** opens the full text. Without it the card shows the text's first sentence. `"warn"`: one short sentence that is always shown, with a warning sign: only where something can
      hurt, fall or be ruined for good, and only what the product's README or checks say. Few steps have one, or nobody reads them. `tools/site_test.js` checks both.
      `"more"`: when the card leaves out something the step needs, what that is, in a few words: the button then says "More: the back rows".
    - `"change": z`: the filament changes at this height, mm (a label in a second colour).
    - `tools/print_3mf.py` adds `bed_mm`; `layout`, each part's `[x, y, degrees]` from the bed's middle, and what the file sets in the slicer:
      `set`, `[walls, infill %, solid layers on top, below]` for most of its parts; `but`, `[[name, walls, infill, top, below], …]` for the others (the base's solid
      feet); `brims`, `[[name, mm], …]`; `on`, `[[name, how many], …]` when there is more than one part.
  - `"accessories": {items, base_t, cover_t, foot_out, column, handle_frames, tie_gap, tie_out, handle_up, feet, assumed, tipping, sums, buy, note}` in a version: what goes with a wall and not with one frame (base, feet, covers, handle, wall tie, pin,
    clips). An item is a row as in `print_parts`, with an `id` and its place (`at`, `stand` or `flip`); a clip's places are `over`, two in a seam over a frame, and `beside`, one at a frame's side (`side`: lying, a quarter turn
    about y). `base_t` and `cover_t`: how thick the base and a cover are, `foot_out`: how far the feet slide out, mm; `column`: how many frames may stand over each other, from which `Parts.wall()` (`print/parts.js`) works out columns,
    bases and clips; `handle_frames`: how many the handle carries; `tie_gap`: the least and the most between a frame and its wall; `tie_out`: how far a wall tie stands out behind the frame, there at the least gap, and with its pin over a plain cover, and `handle_up`: how far a handle does, mm, for a shelf's inside. `feet`: the rubber feet under a base and its feet, for **Try it**: where their middles are (`at`),
    their radius `r`, and how far they reach `out` below it. `assumed`: the frictions the generator's checks reckon with, `plastic` on plastic and rubber `feet` on a table, `[poor, good]`. `tipping` and `sums`: what the
    checks work out for a whole wall. `buy`: `{for, n, what}`, how many of what is bought for each accessory with that `id`, for the Playground's list; what the viewer draws of it (the rubber feet) also has
    `{id, groups, name, color, bought}`.
  - `"animations": [{name, variants, items, steps}]`: The viewer plays the first one for the chosen variant instead
    of building an assembly: `name`, `items` and `steps`, with files relative to the product folder. An item or a step with `variants` or a `front` is only for those, so one list can serve
    both kinds of drawer and both fronts:
    ```json
    {"name": "Opening and shutting", "items": [
      {"id": "frame", "file": "x_frame.stl", "stand": true, "color": "#7E8A94"},
      {"id": "drawer", "file": "x_drawer.stl", "at": [0, 0, 2], "group": ["drawer"]},
      {"id": "latch", "file": "_assembly/x_latch.stl", "at": [0, 0, 2], "group": ["drawer"], "overlay": true},
      {"id": "pull", "arrow": [0, -30, 0], "at": [40, -7, 19], "group": ["drawer"]}],
     "steps": [
      {"caption": "Shut.", "set": {"frame": {"alpha": 0.3}, "latch": {"hl": 1}}, "duration": 1, "hold": 2},
      {"caption": "Pull the plate.", "set": {"drawer": {"move": [0, -80, 0]}, "pull": {}}}]}
    ```
    An item has an `id`, optional `group` names, `at` (mm), `flip`, `stand` or `side` (a quarter turn about y) for a part in its print pose, a starting
    `alpha` (0 hidden, 1 solid), and two extras: `overlay` (a copy of part of another item, drawn over it and shown only while
    highlighted) and `arrow` (a vector from `at`, drawn as an orange arrow). `{"id": "rounds", "rounds": true, "at": [...]}` is the
    stand-in rounds of `holes`. Each step changes items by id or group: `at` (absolute), `move` (relative), `alpha`, `hl`
    (1: glow), over `duration` seconds (with `"once": true` what appears is there at once, not faded in), then holds for `hold` seconds; highlights and arrows last only the step that names them. Items without a `file`:
    `lathe`, `[[radius, height], …]`, is round about `dir` (up without it) at each of its `spots`; `box`, `[wide, deep, high]`, is a slab from `at`; and `"like": [ids or groups]` is a copy of each of those, whole and in its
    place, so far away as each of its `places` says, under this item's own `id` and `group`. `places` works with a `file` too. `from`: how far from `at` a part starts; `at` is then its place in the finished thing. `turns` and `locks`, as in `parts`, are for what
    a knob moves, and `free`, 0 to 1 in an item or in `set`, is how far it is turned. A step with `"phase": "carry"` is in a part of its own, **Carrying**, after **Put it together**. The
    caption's first clause is the step's name in the list; `short`, `more` and `warn` are what the card shows of the rest, as in `print_files`. Where a part has to turn on its way: `hinge`, a point of it where it starts, and `tilt`, degrees about the x
    axis through that point, in the item and in `set`; `lean` in `set`, `[degrees, y, z]`, tips all that is named about the line along x through there, back when the degrees are below 0. `set` can be a list: moves one after the other, `duration` seconds each. `"look": [round, up]`, radians, is from
    where a step is seen, and those after it until another says otherwise; `"near": [ids or groups]` is what then fills the view, instead of all there is. A move in a list can have either, for the rest of the step. `"glide": true`: a step's moves run into one another.
  - `"playground": {"default": "<build>/<flags>"}`: the playground's starting build, as its address has it (the sliders; see
    [`../docs/viewer.md`](../docs/viewer.md)). The playground shows up when the version has `accessories` and the items have `drawers`, `size`, `row_pitch`, `layer_pitch` and `open`,
    **Try it** when they have `holes`, `layer_pitch` and `round_g` (a round's weight, which the playground's **Stress** loads the drawers with too; `click_n` is the drawer's click with each front, N, and `stops` how far out it stops, mm).
  - `"simulation": {pours, test, views}`: recorded runs of a machine; adds **Simulate**, which the product then opens on (the
    sorter, whose generator writes it; the recordings' format is in
    [`cartridge-sorter/simulation/record.py`](cartridge-sorter/simulation/record.py)). `test` has the score of the whole test, the
    runs that aren't recorded included. A view has a `box` (mm) to frame, a `look` (as `angle` below) and `faint`, the names of the
    parts to look through. Moving `parts` have `"spin": [axis]`, the `track` of the recording that turns them, and `times`, how far
    they turn with it; `clear` is how solid a part is drawn there (0 to 1).
  - `"print": {"settings": text}` at the top: what the 3MF files set, in words, for people with another slicer than PrusaSlicer; the printing guide says
    it under **Files**.
  - `"print": {"profiles": {"0.4": {nozzle, layer_height, extrusion_width, perimeters, infill, note}, "0.6": {…}}}`: the nozzles there are figures for. The Playground's **Print list** offers them and names their
    layers and walls; the printing guide takes the layer height from them for a filament change. The 3MF files are for the 0.4 mm one.
  - `"print": {"bed": [180, 180]}`: the square bed that the 3MF files are laid out on, mm; without it 256 × 256. `tools/print_3mf.py` stops at a plate that doesn't fit.
  - `"light": true` in a `print_parts` row (the sorter's): the part is sliced with few walls and little infill, the profile `light` in
    [`../tools/profiles.py`](../tools/profiles.py); without it, `full`. A row's `"profile"` names any of them.
  - `"buy": [[what, how much]]` adds to the list of what to get (the sorter's, the pocket can's).
  - `alpha` in `parts`: how solid it is drawn (0 to 1). `"angle": [round, up]` at the top: the first view, in radians.

## Parts

What an item is made of, one way for every product: what the viewer selects and isolates by, and what a list of parts is made from. Read it with
`partsData()` in the viewer ([`../viewer/config.js`](../viewer/config.js)) or `parts_data()` in Python ([`../tools/configpack.py`](../tools/configpack.py));
don't put it together from the config's fields.

```js
partsData(cfg, set, cal, $("variant").value, FRONT.now)      // in the viewer: set and cal as versionSet() gives them for that variant and front
```

```python
cfg = CP.load("products/cartridge-slider/config.json"); v = cfg["versions"]["v13"]
CP.parts_data(cfg, v, v["calibers"][0], "foam", "pull")      # variant and front: without them, the ones the viewer opens with
```

Both take the version, one of its calibers, a variant and a front, and give a list in the config's order: the rows that print or buy the parts of one
unit (a frame with its drawers, a tray with its supports, a machine), and after them what goes with a wall of them. The caliber: in the viewer, one that
`versionSet()` or `expandCal()` has expanded for that variant, never one as the config packs it; in Python, one as `CP.load` gives it.

| Field | What it is |
|---|---|
| `id` | Short, once in a list, the same for every caliber and variant: `runner`, `hole-deck`, `front-knob`. A test piece's begins with `test-`. |
| `name` | What it is called. |
| `groups` | The groups it is in, one or more ids of the config's `"groups": [{"id", "name"}]` (at its top, in menu order). A group has what it needs to do its job, not all it touches: a runner is in `runners` and in `drawer`. The first is its own, where a list that names it once puts it. It is one row all the same: add up rows, not groups. |
| `qty` | How many one unit takes, drawers counted (a row with `"per": "drawer"` times the number of `drawers`). A test piece's is for the whole order, a rubber foot's for one base, another accessory's is 1: how many a wall needs comes from its seams and columns (`wallFor()`, [`../viewer/planner.js`](../viewer/planner.js)). |
| `file` | The print file (STL), relative to the product folder; of a foam pad, its cut sheet (SVG); `null` when it is bought. |
| `mat` | `pla`, `petg`, `tpu` or `foam`; of what is bought, `foam` (a cord, a strip) or `null`. |
| `color` | `#rrggbb`, as it is drawn. |
| `g`, `time` | Grams and time (`"15h46"`) for one piece, the slicer's estimate for the 0.4 mm nozzle; `null` for what isn't printed. |
| `bought` | Bought, not made: no print file. |
| `once` | A test piece, printed once for the whole order, or bought for a test. |

A row is **printed** when `!bought && mat !== "foam"`: then it has a `file`, `g` and `time`.

A foam pad's `file` is its cut sheet, which may hold more than one pad, so its `qty` is how many pads and not how often to cut the sheet. A tray's sheet holds
both of its pads and a fit strip: cut it once for its `qty` of 2, not once for each pad, which would be four. The slider's holds one pad and a fit strip:
cut it once for each.

Where the rows stand in a config:

- `print_parts`, and a wall's `accessories` (its `items`, and what of its `buy` has an `id`).
- The trays have `tray_parts` instead: `{id, groups, name, file, mat, color, qty}`, without figures. Their weights and times are in `print_estimate`,
  under the same ids (`tray` is the whole figure, the others are in its `parts`). It is a field of its own because `print_parts` says that a product
  is built from parts, and the planner, the parts list and `tools/estimates.py` read it so. The halves of a split tray (`split`) aren't rows: they are the
  tray, printed another way.
- In a config's rows, no `mat` means PLA (the planner adds up by that); the readers name it.

A **piece** that is drawn assembled, in `parts`, `supports.items` or `accessories.items`, has the `id` and `groups` of the row that prints or buys it,
whatever its own `name` says (`Blade, 9mm Luger` is printed by the row `blade`). The main model (`files.insert`) is the row with that `file`, where there
is one. Rounds and cases aren't parts: the viewer makes their group.

`tools/check.py` stops at a field that is missing, an id that is there twice, a group that isn't known, a print file that isn't there, or a piece without
its row. After a change to either reader: `node tools/parts_test.js` (the two read the same).

## Rubs

Where a product's parts slide on each other, for the viewer's **Friction** ([`../viewer/friction.js`](../viewer/friction.js)): `"rubs"` in an item, and `"friction_max_n"` in its version, the most newtons of drag any one face of the product can have, where the
legend ends. The generators write both, from their own sizes ([`../tools/rubs.py`](../tools/rubs.py) has the helpers); a product without `rubs` has no Friction. `drag = mu × press`, and no figure of it is measured.

```json
{"id": "rail", "name": "The tray's rail on its runner", "a": "tray", "b": "runner", "mu": 0.3, "press": "rail", "zones": [{"on": "a", "at": [[-1.7, 10.8, 16.65], [-0.45, 170, 17.85]]}]}
```

| Field | What it is |
|---|---|
| `a`, `b` | The two parts, by their ids; `rounds` for the cartridges. |
| `name` | The two in words, for the readout. |
| `mu` | The coefficient, an assumed one; `null` when nobody has one, and then `press` is `null` too. |
| `press` | How the force between them is found, a rule of `friction.js`: `rail`, `rail-over`, `channel` and `channel-over` (a drawer's lever arms), `above` (what stands on it), `under` (that, and what stands between: `of`), `rests` (the weight of the parts `of`, times `share` where it leans), `click` (`n` newtons, while it is `turned` from so many degrees to so many), `loose` (play all round: 0 while it stands still). `null`: not known, and hatched. Never a guess. |
| `zones` | The faces: `on` (`a` or `b`), and `at`, a box round the face, `[from, to]` in mm, as the part stands in the product, from the piece's own `at`. |
| in a zone | `ring: [from, to]`: of the box only what is so far from its middle, about `axis` (0, 1 or 2; 2, upright, without it). `nth`: of the pieces with that id this one, from 0. `drawer`: which drawer's joint it is, on a part that carries several. |
| `front`, `variants` | Only with this front, or in these variants. |
| `next` | `b` is a part of the unit that stands on top; `any_way`: that one may stand turned. |
| `tilt`, `turning` | The boxes stand in axes leaned so many degrees about x, as the sorter's cup does; and they turn with the part. |
| `within` | Only while the drawer is less than so many mm out. |
| `play`, `squeezed`, `or` | For the check alone: how far `a` moves from where it is drawn until it meets `b`; how far the two may be drawn into each other; another part that `b` is made up with. |

A piece shows eight zones at most, so give it no more (those of `rail` and `channel` apart: of them only what bears is shown). `tools/check.py` puts points on every zone and stops at one that isn't on its part, or doesn't come within 0.3 mm of the other somewhere
on its way; `python3 tools/rubs.py cartridge-slider` says it for one product, zone by zone.
After a change: `node tools/friction_test.js`.

## Variants and the packed form

A product with variants (the inserts' foam deck, the slider's foam drawer) keeps them in one config: each item holds the
standard variant, and `"variant_fields": {"foam": {fields that differ}}` the rest. The viewer merges a variant's fields
over the item, so the foam variant only lists what changes (its files, specs, print parts, notes).

The generators write their configs through [`../tools/configpack.py`](../tools/configpack.py), which stores the values
the items share once, so the files stay small enough to read:

- `"templates": {name: {field: value}}` in a version, and `"template": [names]` in an item (or a variant): the templates
  apply in order, then the item's own fields.
- Merging is one level deep: an object merges key by key, unless the new one has every key of the old one, which then
  replaces it. `null` removes a field or a key. In strings `{id}`, `{name}`, `{label}` and `{color}` stand for the
  item's own.
- `"patch": {"/json/pointer": value}` changes single values in what the templates give (a caption that names the
  caliber, one coordinate).
- `"pack": {"group_by": "bay"}` at the top makes one template per group of items (the slider's two kinds of frame).

Hand-written configs don't need any of this: a config without `templates`, `variant_fields` or `patch` is read as it is.
To see an item whole, load it in Python:

```python
import sys; sys.path.insert(0, "tools"); import configpack as CP
cfg = CP.load("products/cartridge-slider/config.json")          # every item whole, variants under variant_fields
dict(CP.variants(cfg["versions"]["v13"]["calibers"][0]))["foam"]  # one caliber's foam drawer, whole
```

`viewer/config.js` expands the same way; the two must stay in step. `CP.save` checks that what it writes expands back
to exactly what it was given.
