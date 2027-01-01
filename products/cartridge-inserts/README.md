# Cartridge inserts

**[Open them in the 3D viewer](https://luizschaly.github.io/gun-3d-accessories/viewer.html#cartridge-inserts)**, which always shows the latest models on `main` ([how to use it](../../docs/viewer.md)).

3D-printable storage trays for **9mm Luger, .45 ACP, .38 TPC, .38 Special, .357 Magnum, .22 LR and .308 Winchester**, sized to drop
into a 90 × 255 mm outer box (the box isn't modeled). Every tray is 85 × 250 mm, in two variants with the same hole
positions, finger notches, silica cassette, rail columns and stacking:

- **Standard:** every round loose in a hexagonal hole 1 mm over the rim.
- **[Foam deck](#foam-deck)** (the default in the viewer): each round snug in a drop-in closed-cell foam pad, with only
  the floor and a few posts under the pads; about half the plastic and print time.

The foam deck was a product of its own, the foam cartridge inserts (v1 to v4), until it became this variant; its old
viewer links open it here.

## Your own size

The viewer's page [**Custom size**](https://luizschaly.github.io/gun-3d-accessories/viewer.html#cartridge-inserts/custom) ([how to use it](../../docs/viewer.md#custom-size)) makes an insert for a box of your own: type the inside width and depth,
and it holds the largest multiple (50 at first) that we find in even rows, or in two blocks of them side by side. It is one piece, 0.5 mm smaller than the box on each side, with six-sided holes as in these trays and the caliber's name where there is room.

It is simpler than the ready-made tray: **no silica cassette, no rail columns, so nothing stacks on it, and no foam deck.** Finger notches are there only when they cost no rounds.

**Not printed.** Every fit is an estimate, the play in the box and in the holes too, and large sizes least of all. Four sizes were sliced in PrusaSlicer 2.7.2 without a warning (9mm for a 90 × 255 and a 40 × 40 mm box, .308 and, in two blocks, .45 for 90 × 255).

## Current design: v10 (centre cassette and rail columns)

Each layer is **one tray**, then the supports that carry the tray above: **one silica cassette** in the band around
the caliber name between the finger notches, and a **rail column pair** at each end. Pins locate everything; there are
no posts.

- Trays: hexagonal holes (1.0 mm over the rim) in two blocks, faceted finger notches, caliber and count on both end
  faces, fluted sides and a knurled deck.
- The centre cassette drops into a 0.8 mm pocket in the tray (0.25 mm clearance per side), with the caliber name
  engraved in the pocket floor; it is the full gap tall, carries the tray above on its solid end blocks and has the
  caliber on its lid.
- A rail column pair stands on the two pins of each end band (sockets in its feet): a hexagonal column over each pin,
  the full gap tall, tied by a 2 mm rail along the deck so the part can't tip. The same file goes at both ends.
- Each support has a Ø3.1 mm pin on top that drops into a blind hole under the tray above.

| Caliber | Rounds per tray | Layout | Tray (PLA) | Box inner height |
|---|---|---|---|---|
| 9mm Luger | 100 | two blocks of 50, rows 6-5-6-5-6-5-6-5-6 | 126.9 g | 35.9 / 69.2 mm for 100 / 200 rounds |
| .45 ACP | 50 | two blocks of 25, rows 4-3-4-3-4-3-4 | 119.9 g | 38.6 / 74.6 / 110.6 / 146.6 mm for 50 / 100 / 150 / 200 rounds |
| .38 TPC (Taurus) | 100 | two blocks of 50, rows 6-5-6-5-6-5-6-5-6 | 127.2 g | 35.9 / 69.2 mm for 100 / 200 rounds |
| .38 Special | 75 | two blocks, 8 + 7 staggered rows of 5 (40 + 35) | 148.1 g | 45.6 / 88.5 / 131.5 mm for 75 / 150 / 225 rounds |
| .357 Magnum | 75 | two blocks, 8 + 7 staggered rows of 5 (40 + 35) | 150.9 g | 46.6 / 90.6 / 134.6 mm for 75 / 150 / 225 rounds |
| .22 Long Rifle | 150 | two blocks of 75, rows 8-7-8-7-8-7-8-7-8-7 | 152.6 g | 31.6 / 60.6 mm for 150 / 300 rounds |
| .308 Winchester | 50 | two blocks of 25, rows 4-3-4-3-4-3-4 | 222.8 g | 77.3 / 152.0 / 226.8 / 301.5 mm for 50 / 100 / 150 / 200 rounds |

The box height includes the 2.4 mm pins on top of the stack. .45 ACP and .308 hold 50 per tray (100 doesn't fit with
finger notches on both sides); .38 Special and .357 Magnum hold 75 (40 + 35: the back block has one row fewer, spaced a little wider).

| Caliber | Supports per layer, PETG (centre cassette and lid + 2 rail columns) | Silica per layer | Columns across flats | Print a layer of supports, 0.4 / 0.6 mm | Supports on the tray above |
|---|---|---|---|---|---|
| 9mm Luger | 9.5 + 2 × 1.4 g = **12.3 g** | 6.7 g | 5.6 mm | 1h32 / 0h49 | 483 mm² |
| .45 ACP | 10.0 + 2 × 1.5 g = **13.0 g** | 7.3 g | 5.6 mm | 1h39 / 0h52 | 479 mm² |
| .38 TPC (Taurus) | 9.5 + 2 × 1.4 g = **12.3 g** | 6.7 g | 5.6 mm | 1h32 / 0h49 | 479 mm² |
| .38 Special | 11.5 + 2 × 1.7 g = **14.9 g** | 8.8 g | 5.6 mm | 1h52 / 1h01 | 479 mm² |
| .357 Magnum | 11.8 + 2 × 1.8 g = **15.4 g** | 9.1 g | 5.6 mm | 1h56 / 1h01 | 481 mm² |
| .22 Long Rifle | 8.7 + 2 × 1.2 g = **11.1 g** | 5.7 g | 5.6 mm | 1h23 / 0h44 | 481 mm² |
| .308 Winchester | 19.3 + 2 × 4.0 g = **27.3 g** | 16.7 g | 6.4 mm | 3h21 / 1h41 | 495 mm² |

Grams are CAD masses (PETG 1.27 g/cm³); times are PrusaSlicer 2.7.2 estimates with the cassette settings. The rail
columns came from five end supports compared in prototype K2 of the foam inserts (in the repository's history); with
them a layer takes about 45 % less PETG than with three cassettes, and holds half the silica. The columns are 5.6 mm
across flats (1.0 mm round the socket over the tray pin); the .308's, 43 mm tall, are 6.4 mm (an assumption, for
stiffness). Nothing has been printed: how a tall stack loads the columns is untested, so try two layers before
stacking a set. PrusaSlicer warns about the stability of these tall, slender parts: use a brim.

**Using them:** fill the centre cassette about 85 % with silica beads, close the lid and set it in the pocket; set a
rail column pair on the pins at each end; then the next tray on top so the pins drop into it. Lift a tray to reach the
lid below it.

## Foam deck

The same tray with a 6.45 mm recess over each block of holes (1.2 mm printed wall round it) and two foam pads in them.

- Under each recess there's only the **1.6 mm floor**, with its round openings under the rounds, and a few **posts**
  (Ø3.7–4.0 mm, at least 22 mm apart, in the gaps between three rounds) that carry the pad. The rounds stand on the
  floor; **the foam alone holds them upright**. The 1 mm band round each pad, where the tray's hollow cores reach, is
  solid up to the pad so nothing is left roofed over a hollow. The stacking pins, centre pocket and end bands are the
  standard tray's, so the same supports carry the next tray.
- Two **6.35 mm (1/4 in) pads of closed-cell polyethylene (XLPE) or EVA foam** drop into the recesses, 0.25 mm smaller
  per side. Their holes are **0.90 × the case diameter just above the rim**, so the foam closes round the case. The
  pads lift out: a worn pad is recut, not reprinted.
- Every caliber has one **SVG cut sheet** (both pads and a fit strip, 1:1, red lines cut) and the pads as STL files
  (for the viewer, or to print the pads in a foaming TPU instead).

| Caliber | Rounds | Pad holes (case base) | Fit strip | Foam per tray | Thinnest foam | Posts per tray | Post height | Tray, 0.4 / 0.6 mm nozzle | PLA |
|---|---|---|---|---|---|---|---|---|---|
| 9mm Luger | 100 | Ø8.94 (9.93) | 8.34–9.53 | 102.5 cm² | 2.1 mm | 24, Ø3.7 | 6.9 mm | 8h16 / 3h57 | 68 g |
| .45 ACP | 50 | Ø10.88 (12.09) | 10.16–11.61 | 118.8 cm² | 2.0 mm | 14, Ø4.0 | 8.1 mm | 8h26 / 4h00 | 72 g |
| .38 TPC (Taurus) | 100 | Ø8.94 (9.93*) | 8.34–9.53 | 102.5 cm² | 2.1 mm | 24, Ø3.7 | 6.9 mm | 8h19 / 3h57 | 68 g |
| .38 Special | 75 | Ø8.67 (9.63) | 8.09–9.24 | 117.0 cm² | 2.8 mm | 20, Ø4.0 | 11.3 mm | 10h00 / 4h45 | 79 g |
| .357 Magnum | 75 | Ø8.67 (9.63) | 8.09–9.24 | 117.0 cm² | 2.8 mm | 20, Ø4.0 | 11.7 mm | 10h14 / 4h49 | 81 g |
| .22 Long Rifle | 150 | Ø5.17 (5.74) | 4.82–5.51 | 128.0 cm² | 1.8 mm | 26, Ø4.0 | 5.0 mm | 8h02 / 3h52 | 67 g |
| .308 Winchester | 50 | Ø10.76 (11.96) | 10.05–11.48 | 114.0 cm² | 2.0 mm | 14, Ø4.0 | 23.6 mm | 14h53 / 7h02 | 114 g |

PrusaSlicer 2.7.2 estimates as for the standard trays; the supports and box heights are the standard tray's. A foam
deck takes about half the plastic and print time of a standard tray (9mm: 68 g and 8h16 against 126 g and 15h46). What
isn't known yet, because nothing has been printed:

- **Whether the foam alone keeps the rounds upright.** The pad holds each round 6.35 mm deep at the top of the tray;
  tall rounds (.308: 71 mm) lean the most. Try one block of rounds before printing a set.
- **The posts' size and spacing** are assumptions: the posts are as thick as the gaps between rounds allow (with
  0.5 mm to each rim) and at least 22 mm apart. The .308 posts are 23.6 mm tall for Ø4 mm and the .357 posts 11.7 mm;
  slender, so print them a little slower if they wobble.
- **The floor**, 1.6 mm with an opening under every round, spans each hole block with nothing above it but the
  rounds. A rough plate estimate (PLA, 100 rounds of 9mm) gives a few tenths of a millimetre of sag between the side
  walls: an estimate, not a measurement.

**Hole sizes are starting points.** The pad holes come from one rule, **0.90 × the case base diameter**, chosen in the
F1 prototypes (8.96 mm for 9mm). It has not been tested. Before cutting full pads, cut the **fit strip** from the same
sheet with the same settings (it's on the cut sheet: five holes from 0.84 to 0.96 × the case), push a round into each by
hand and pick the smallest hole that takes it without tearing and lets it lift out easily. Then set `GRIP` in
`generator/build_foam.py` and rebuild, or scale the hole size in your cutting software.

- **Rimmed cases (.38 Special, .357 Magnum, .22 LR):** the pad holds the case body, which is narrower than the rim (.357: 9.63 vs
  11.18 mm; .22 LR: 5.74 vs 7.06 mm), so the rim has to squeeze through the pad on the way in. Check that on the fit
  strip in particular.
- **Kerf:** a laser or knife widens every hole by its kerf (0.2–0.6 mm reported for EVA), which the fit strip includes.
- **Case diameters** (`case_base_diameter` in [`../../calibers.json`](../../calibers.json)) are from published cartridge
  tables ([.38 Special](https://en.wikipedia.org/wiki/.38_Special), [.357 Magnum](https://en.wikipedia.org/wiki/.357_Magnum), [.22 LR](https://en.wikipedia.org/wiki/.22_Long_Rifle),
  [.308 Winchester](https://en.wikipedia.org/wiki/.308_Winchester),
  [table of handgun and rifle cartridges](https://en.wikipedia.org/wiki/Table_of_handgun_and_rifle_cartridges)), not
  SAAMI drawings. \* .38 TPC has no published figure: it uses its 9mm Luger parent case (9.93 mm), like its rim.
- Tapered cases (9mm, .308) are a little narrower where the pad sits than at the base; the fit strip covers that.

**Foam:** closed-cell polyethylene (XLPE) or EVA sheet, 6.35 mm (1/4 in). Closed-cell foam doesn't soak up moisture;
open-cell polyurethane does. Cut it by laser, CNC drag knife, or a craft knife round a 1:1 paper print of the SVG. For
a laser, check the sheet's safety data sheet, and never laser foam that contains PVC. The five foam concepts this design
was chosen from (prototype F1, with its research and sources) are in the repository's history, commit `68d716f`.

## Split trays for 180 mm beds

Every tray also comes **cut in two halves**, for printers smaller than the 250 mm tray: each half is
85 × 131 mm and fits a 180 × 180 mm bed. The halves join with **slide-lock hooks** (prototype S1-D, chosen from five
joints: jigsaw knobs, latch arms, detent fingers, slide-lock hooks, arrow pegs): put them end to end 13 mm out of line, push them together, then slide them into line until the bump clicks.
Each half has one L-shaped hook in its bottom 7 mm that runs into a tunnel in the other half and ends under a tongue,
so the halves are locked sideways, end to end and up and down; slide them back to separate them.

Where the tray is the same turned round (9mm, .45 ACP, .38 TPC, .22 LR) both halves are **one file printed twice**,
the second copy turned 180°. The .38 Special and .357 Magnum (40 + 35 rounds) and .308 Winchester trays aren't, so they have a front
and a back half. The halves stack, take the supports (and the foam pads) and hold the rounds exactly like the whole
tray. Both variants come split.

| Caliber | Print | Each half (mm) | Standard: time per tray, 0.4 / 0.6 mm nozzle | PLA per tray | Whole tray | Foam deck: time per tray | PLA per tray | Whole tray |
|---|---|---|---|---|---|---|---|---|
| 9mm Luger | one half, twice | 85 × 130.9 | 15h40 / 8h00 | 129 g | 15h46 / 7h56, 126 g | 8h06 / 3h56 | 70 g | 8h16 / 3h57, 68 g |
| .45 ACP | one half, twice | 85 × 130.9 | 15h54 / 7h48 | 124 g | 15h50 / 7h38, 119 g | 8h12 / 3h56 | 74 g | 8h26 / 4h00, 72 g |
| .38 TPC (Taurus) | one half, twice | 85 × 130.9 | 15h44 / 8h00 | 129 g | 15h47 / 7h58, 126 g | 8h12 / 3h56 | 70 g | 8h19 / 3h57, 68 g |
| .38 Special | front half + back half | 85 × 130.9 | 19h49 / 10h00 | 155 g | 19h31 / 9h50, 149 g | 10h04 / 4h47 | 83 g | 10h00 / 4h45, 79 g |
| .357 Magnum | front half + back half | 85 × 130.9 | 21h08 / 10h31 | 158 g | 20h44 / 10h19, 152 g | 10h18 / 4h52 | 85 g | 10h14 / 4h49, 81 g |
| .22 Long Rifle | one half, twice | 85 × 130.9 | 23h56 / 11h16 | 160 g | 24h03 / 11h17, 156 g | 7h56 / 3h52 | 68 g | 8h02 / 3h52, 67 g |
| .308 Winchester | front half + back half | 85 × 130.9 | 26h59 / 13h49 | 237 g | 26h58 / 13h36, 228 g | 14h34 / 6h49 | 119 g | 14h53 / 7h02, 114 g |

Times and PLA are PrusaSlicer 2.7.2 estimates on the same settings as the whole trays. The halves weigh a little more
than the whole tray because the 18 mm round the joint is solid (no hollow pockets there). Within that band the caliber
name in the centre pocket is engraved twice, small, once on each half.

The fit is untested: sliding faces have 0.15 mm clearance (for a 0.4 mm nozzle). Use elephant-foot compensation,
since the hooks and tunnels start on the first layer. Print the [calibration plate](../../calibration/) (the joint,
the pin sockets and the cassette pocket at three clearances), then one tray, before printing a set.

## Printing

Print every part as exported, with no supports: trays top up, cassettes open side up, **lids plate-down** (lip up),
rail columns standing (pins up).

| | 0.4 mm nozzle (default) | 0.6 mm nozzle (fast) |
|---|---|---|
| Layer height | 0.2 mm | 0.3 mm |
| Line width | 0.45 mm | 0.65 mm |
| Perimeters | 3 | 2 |
| Top / bottom layers | 5 / 4 | 5 / 4 |
| Infill | 15 % gyroid (infill is under 1.5 % of the filament; density and pattern barely matter) | 15 % gyroid |
| Use for | best detail on the knurled deck and the lettering | about half the time; print one tray first and check the knurl texture and the lettering |

**Print files (3MF).** One PrusaSlicer project per print, laid out with the parts in their
print pose: `<caliber>_print-tray.3mf` (PLA, along the 250 mm side of the bed), `_print-tray-halves.3mf` (PLA, both
halves of one tray on a 180 × 180 mm bed), the same two for the foam deck (`_print-tray-foam.3mf`,
`_print-tray-halves-foam.3mf`), `_print-supports.3mf` (PETG: the centre cassette and the two rail column
parts of one layer, with brims on the rail columns, and on the .308 cassette) and `_print-lid.3mf` (PETG, 3 mm brim,
with the filament change for the two-colour label: the bottom 0.6 mm in the first colour). They carry the brims and the
15 % gyroid infill as per-object settings, and no printer or filament profile: PrusaSlicer uses yours, so pick PLA or
PETG before slicing. Made by `tools/print_3mf.py`; they are under [**Files** in the printing guide](https://luizschaly.github.io/gun-3d-accessories/print.html#see/cartridge-inserts/9mm-luger/insert).

Standard tray print time and filament (PrusaSlicer 2.7.2 estimates at MK3S-class speeds, PLA, not timed prints; the
foam deck's are in [its table](#foam-deck)):

| Caliber | 0.4 mm nozzle | 0.6 mm nozzle |
|---|---|---|
| 9mm Luger | 15 h 46 m · 125.8 g | 7 h 56 m · 128.3 g |
| .45 ACP | 15 h 50 m · 118.9 g | 7 h 38 m · 121.6 g |
| .38 TPC | 15 h 47 m · 126.1 g | 7 h 58 m · 128.4 g |
| .38 Special | 19 h 31 m · 148.8 g | 9 h 50 m · 149.0 g |
| .357 Magnum | 20 h 44 m · 151.8 g | 10 h 19 m · 151.4 g |
| .22 LR | 24 h 03 m · 156.5 g | 11 h 17 m · 155.9 g |
| .308 Win | 26 h 58 m · 228.2 g | 13 h 36 m · 231.3 g |

The supports for one layer (centre cassette and lid, 2 rail columns), PETG: see the table above.

The per-part figures are in `config.json` (`print_estimate`). The website's [printing list](https://luizschaly.github.io/gun-3d-accessories/print.html) adds them up for any
number of trays.

- **Materials:** trays in PLA or PETG (PETG for any set that rides in a car); cassettes, lids and rail columns in PETG. Dry the
  silica beads, not the cassettes.
- **Bed size and brim:** a tray covers 85 × 250 mm of the bed. Measured from the sliced G-code (PrusaSlicer 2.7.2):

  | Tray placed | Brim | Printed area | Fits |
  |---|---|---|---|
  | lengthwise | none | 85 × 250 mm | beds at least 250 mm long, e.g. 250 × 210 (turn off the skirt: there is no margin) |
  | lengthwise | 5 mm | 93 × 258 mm | no bed under 260 mm: **don't** use a brim this way |
  | at 45° | none | 227 × 227 mm | square beds from 227 mm |
  | at 45° | 5 mm | 235 × 235 mm | square beds from 235 mm, e.g. 256 × 256 |

  PLA trays print without a brim. For PETG or ASA trays, use the 5 mm brim only with the tray turned 45° on a bed of at
  least 235 × 235 mm; on a smaller or 250 × 210 bed, print lengthwise with no brim or skirt on a clean, degreased bed.
  Cassettes, lids and rail columns are small and take a brim on any bed: 5 mm on the .308 cassette and the rail
  columns, 3 mm on PETG lids (the slicer flags low bed adhesion on them). A brim costs 0.2 g (.308 cassette) to 6.4 g (.308 tray).
- **Colour coding:** print the cassette lids in the caliber's colour (`color` in `config.json`: 9mm blue, .45 red,
  .38 TPC green, .38 Special yellow, .357 teal, .22 purple, .308 orange). For a two-colour label, add a filament change at **Z = 0.6 mm**
  on the centre lid (after layer 3 at 0.2 mm, layer 2 at 0.3 mm): the letters, which face the bed, come out in the
  second colour.
- Don't iron the trays: it flattens the knurl texture and adds about 2 hours.
- **Foam deck:** the pads are cut, not printed (see [Foam deck](#foam-deck)); the posts under them are slender, so slow
  down if they wobble.

<details markdown="1">
<summary markdown="1">

## Earlier versions and prototypes

</summary>

Only v10 is kept here. The earlier versions (v3.2 to v9: round and square holes, posts, the H1 cassettes, the L2
cassette-carried stack) and the prototypes that led to them are in the repository's history, e.g.
[`a538232`](https://github.com/luizschaly/gun-3d-accessories/tree/a538232/products/cartridge-inserts), the last commit
with every version; the foam deck's earlier versions (foam inserts v1, v2 with end cassettes, v3 with hex fins) are
[there too](https://github.com/luizschaly/gun-3d-accessories/tree/a538232/products/foam-cartridge-inserts), and its
last version as a product of its own (v4) in
[`c24e806`](https://github.com/luizschaly/gun-3d-accessories/tree/c24e806/products/foam-cartridge-inserts). The rail
columns come from prototype K2 and the split trays from S1, both of the foam inserts. [`prototype/README.md`](prototype/README.md) says what each prototype was
for.

</details>

## What's here

Paths are relative to this folder, `products/cartridge-inserts/`. The STL files are not in git: they are in the
[release of v10](https://github.com/luizschaly/gun-3d-accessories/releases/tag/cartridge-inserts-v10), a ZIP per caliber, or the generators make them in these places.

```
models/v10/<caliber>/<caliber>_insert.stl              tray
models/v10/<caliber>/<caliber>_insert-half.stl         the tray split in two: print this half twice
                                                       (.38 Special, .357, .308: _insert-half-front.stl and _insert-half-back.stl)
models/v10/<caliber>/<caliber>_centre-cassette.stl     centre cassette, 1 per layer (+ _centre-cassette-lid)
models/v10/<caliber>/<caliber>_rail-columns.stl        rail columns, 2 per layer
models/v10/<caliber>/<caliber>_insert-foam.stl         foam deck tray (and _insert-foam-half*.stl, split like the tray)
models/v10/<caliber>/<caliber>_foam-pad-front.stl      the foam pads (+ _foam-pad-back), for the viewer
models/v10/<caliber>/<caliber>_foam-pads_6.35mm.svg    the foam cut sheet: both pads and a fit strip, 1:1
models/v10/<caliber>/<caliber>_fit-strip.stl           the fit strip
models/v10/<caliber>/<caliber>_print-*.3mf             print-ready projects: tray, tray halves (each also -foam), supports, lid
prototype/README.md                                    the prototypes the trays came from (their files are in the history)
generator/                                             the code that builds them (see generator/README.md)
config.json                                            every dimension, capacity, mass and file path; the foam deck
                                                       under each caliber's variant_fields.foam (see ../README.md)
viewer-meshes/                                         small copies of the STL files for the viewer (don't print these)
```

## In the viewer

Besides what every product has (see [the viewer's manual](../../docs/viewer.md)):

- The Editor's card picks the deck (**Foam** or **Standard**), its **Details** 1 to 3 trays, and its **Pieces** hide the supports. With the foam
  deck the pads show dark grey in the trays.
- **Split in half** (in **Details**) shows each tray as its two halves, the second one darker; the Details and the steps
  in 3D switch to the halves too. The `split` flag turns it on: [`#cartridge-inserts/v10/9mm-luger/insert/1/split`](https://luizschaly.github.io/gun-3d-accessories/viewer.html#cartridge-inserts/v10/9mm-luger/insert/1/split).
- The view is kept in the address: [`#cartridge-inserts/v10/308-win/insert/2`](https://luizschaly.github.io/gun-3d-accessories/viewer.html#cartridge-inserts/v10/308-win/insert/2)
  opens a 2-layer standard .308 stack; `foam` in place of `insert` the foam deck. Add `nocas` to the flags to hide
  the supports. Links from before the product selector (without `cartridge-inserts/`) still work, and so do the foam
  inserts' (`#foam-cartridge-inserts/…`); a link to a version that is gone opens v10.
- **Rounds** places rounds in the holes, filled front to back on every layer, from none to a full tray. They are
  stand-ins drawn from the rim diameter and overall length in `config.json`, not cartridge models. In the address the
  count is a flag: [`#cartridge-inserts/v10/9mm-luger/insert/2/r60`](https://luizschaly.github.io/gun-3d-accessories/viewer.html#cartridge-inserts/v10/9mm-luger/insert/2/r60).
- **Add to printing list** puts the tray on show on the [printing list](https://luizschaly.github.io/gun-3d-accessories/print.html), which takes a number of trays and has the pieces, filament, print time for the 0.4 or 0.6 mm nozzle, silica gel and foam sheet
  for all of them, laid out for your printer. Enter a price per kg in its guide to see the filament's cost (it is kept in your browser only). **How it goes together** says how high a tray stands, for the box it goes into.

## Notes

- Each caliber's name, colour and cartridge dimensions are in [`../../calibers.json`](../../calibers.json), shared
  with the slider.
- **.38 TPC** is sized from the Taurus/CBC drawing (rim 9.76–9.95 mm, overall length 25.40–29.69 mm; the maximum
  values are used).
- **Friction**, in the viewer, is an estimate: the friction of plastic on plastic, 0.3, is assumed, and the weights are the slicer's and the rounds' usual ones. How hard the foam grips a round nobody has measured.
- Print one tray of a caliber and check the fit before printing a set.
