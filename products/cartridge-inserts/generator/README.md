# Generator

The code that builds the current models (v10) from [`config.json`](../config.json).

```
cd products/cartridge-inserts
pip install -r generator/requirements.txt
python3 generator/build.py                 # every caliber, about 15 s
python3 generator/build.py 308-win         # one or more calibers
python3 generator/split.py                 # the split halves (180 mm beds), every caliber, about 20 s
python3 generator/build_foam.py            # the foam deck variant and its halves (after the two above)
```

It writes `models/v10/<caliber>/*.stl`, refreshes the viewer's small copies of them (`viewer-meshes/`, with
[`tools/viewer_meshes.py`](../../../tools/viewer_meshes.py)) and updates the computed fields of each caliber in
`config.json` (sizes, layout, hole positions, support sizes, masses, file list, note). It reads each caliber's name,
label, colour, `cartridge` (rim diameter, overall length, case base) and `clearance` (how much wider than the rim or the case a
hole is) from [`calibers.json`](../../../calibers.json), which [`tools/ammo.py`](../../../tools/ammo.py) checks first: a missing or impossible size stops it with the caliber and the field,
and its `capacity` from `config.json`, so to change a caliber edit those and run it again. The slicer print estimates
are not computed and are left as they are. Every run checks a two-layer stack with stand-in rounds, the centre
cassette and the rail columns for overlaps, that the rail columns are one piece and every part is watertight, and
measures how much of the supports meets the tray above; it exits with an error if a check fails.

| File | What it holds |
|---|---|
| `geometry.py` | shapes, text, the tray body (holes, knurl texture, end-face lettering, core pockets), the silica cassette |
| `layout.py` | the tray outline and notches, the hole layout search, the .357 Magnum's 40 + 35 layout |
| `build.py` | the tray (centre pocket, bosses, pins), the centre cassette, the rail columns, the checks, export and `config.json` update |
| `split.py` | the tray cut in two halves joined by slide-lock hooks, its checks and the `split` entry of each caliber |
| `build_foam.py` | the foam deck variant: the tray's recess, posts and floor, the pads, the SVG cut sheet and fit strip, the foam halves (with `split.py`), its checks and each caliber's `variant_fields.foam` |
| `foam.py` | foam helpers shared with the cartridge slider's foam drawer: pad outlines, posts, the cut sheet |
| `custom.py` | writes `custom.json`: the numbers above, and today's holes and posts, for the tray in other sizes in the viewer. Run it after a change to any of these files or to `calibers.json`; `tools/build_all.py` does |

`split.py` rebuilds the tray with the joint band solid, cuts it at y = 125 mm and checks that each half is one piece
and fits 180 × 180 mm, that the halves don't overlap, that the assembled tray passes the same two-layer stack check and
keeps its pin holes. It keeps the slicer estimates in each `split` entry; re-slice the halves after changing them.
Run it after `build.py`.

Design rules worth knowing before changing anything:

- Holes are hexagons 1.0 mm over the rim across flats (`clearance.over_rim`), 45 % of the round deep (30 mm at most) on a 1.6 mm floor; the
  layer pitch is floor + round length + 2 mm.
- Walls between holes are at least 1.6 mm and grow up to 2.4 mm (1.8 mm on the .308) when there's room.
- The centre cassette carries the tray above on its 6 mm end blocks, the rail columns on their tops; don't hollow the
  tray underside above them.
- The text is in DejaVu Sans Mono Bold, which comes with matplotlib, so the lettering is identical on any machine.
