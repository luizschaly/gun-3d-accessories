# Docs

Storage for cartridges in seven calibers that you print yourself: frames with drawers that build into a wall, trays that stack in
a box, and a small can for a pocket. Python scripts draw every part as a solid model, and write the print files, the figures and the steps you see on this
site. These pages are the notes behind them: what was decided, why, and what nobody has tested yet.

## Where to start

| You want to | Read |
|---|---|
| Look at the models, change a part or plan a wall | [The 3D viewer](viewer.md): its pages, tools, keys and addresses |
| Print something | [Calibration plate](../calibration/README.md) first, one print that checks the fits of the trays, the drawers' runners and what joins the frames. The viewer's [Build it](viewer.md#build-it) page then goes from the shopping list to the finished wall or stack |
| Know why a part is the way it is | The design notes: [cartridge slider](../products/cartridge-slider/README.md), [cartridge inserts](../products/cartridge-inserts/README.md), [pocket can](../products/pocket-can/README.md), [cartridge sorter](../products/cartridge-sorter/README.md) |
| Change a size, or add a caliber | [The repository](repository.md): edit `calibers.json` or a generator, then rebuild everything with one command |
| Add a product | [Products and configs](../products/README.md) |
| Work on the website | [The viewer's code](../viewer/README.md) and [the website's code](../site/README.md) |

### From file to shelf

1. **Print the calibration plate.** One print tests how trays, runners and clips fit. Too tight or too loose? Change one number and build again:
   [how to read the plate](../calibration/README.md). For the slider also print [its three tests](../products/cartridge-slider/README.md#print-the-three-tests-first): the plate has no front, seal or knob.
   A pocket can has [a test of its own](../products/pocket-can/README.md#print-it), for its lock.
2. **Print a frame with its drawers, or a tray.** The 3MF projects are for PrusaSlicer, one per print, the parts laid out with their brims and colour changes. Your own profiles
   apply. They are under Files in the viewer's [Build it](viewer.md#build-it).
3. **Cut the foam.** Closed-cell sheet, 6.35 mm thick, along a drawing in real size. A test strip finds the hole that grips best:
   [the foam drawer](../products/cartridge-slider/README.md#foam-drawer).
4. **Put it up.** Empty frames go on a base with its feet out and on each other, and clips from the front hold them together. **Tie each column to the wall** before a drawer goes in, then fill it. By itself a column
   tips easily: [what stands and what tips](../products/cartridge-slider/README.md#standing-and-tipping).

## What each caliber takes

With foam, and a 0.4 mm nozzle; a frame with its drawers but without clips, base and cover, a tray with its supports, a can with its coloured ring. A size is what one more of them adds to a wall or a stack. Times and
filament are PrusaSlicer's estimates.

<!-- calibers -->

### A frame with its drawers

| Caliber | Rounds | Size, mm | Full, kg | Print time | Filament, g |
|---|---|---|---|---|---|
| **9mm Luger** | 100 | 108 × 175 × 90 | 1.85 | 53 h 01 | 639 |
| **.45 ACP** | 100 | 108 × 175 × 90 | 2.75 | 52 h 59 | 634 |
| **.38 TPC (Taurus)** | 100 | 108 × 175 × 90 | 2.15 | 53 h 03 | 639 |
| **.38 Special** | 50 | 108 × 175 × 90 | 1.26 | 41 h 57 | 492 |
| **.357 Magnum** | 50 | 108 × 175 × 90 | 1.31 | 41 h 58 | 492 |
| **.22 Long Rifle** | 200 | 108 × 175 × 90 | 1.33 | 53 h 11 | 639 |
| **.308 Winchester** | 50 | 108 × 175 × 90 | 1.72 | 43 h 04 | 502 |

### A tray

| Caliber | Rounds | Size, mm | Full, kg | Print time | Filament, g |
|---|---|---|---|---|---|
| **9mm Luger** | 100 | 85 × 250 × 33 | 1.29 | 9 h 48 | 80 |
| **.45 ACP** | 50 | 85 × 250 × 36 | 1.15 | 10 h 05 | 85 |
| **.38 TPC (Taurus)** | 100 | 85 × 250 × 33 | 1.59 | 9 h 51 | 80 |
| **.38 Special** | 75 | 85 × 250 × 43 | 1.23 | 11 h 52 | 94 |
| **.357 Magnum** | 75 | 85 × 250 × 44 | 1.31 | 12 h 10 | 96 |
| **.22 Long Rifle** | 150 | 85 × 250 × 29 | 0.60 | 9 h 25 | 78 |
| **.308 Winchester** | 50 | 85 × 250 × 75 | 1.36 | 18 h 14 | 141 |

### A pocket can

| Caliber | Rounds | Size, mm | Full, kg | Print time | Filament, g |
|---|---|---|---|---|---|
| **9mm Luger** | 12 | 56 × 56 × 37 | 0.19 | 4 h 25 | 45 |
| **.45 ACP** | 12 | 65 × 65 × 39 | 0.31 | 5 h 41 | 59 |
| **.38 TPC (Taurus)** | 12 | 56 × 56 × 37 | 0.23 | 4 h 25 | 45 |
| **.38 Special** | 12 | 56 × 56 × 46 | 0.23 | 5 h 07 | 49 |
| **.357 Magnum** | 12 | 56 × 56 × 47 | 0.24 | 5 h 10 | 49 |
| **.22 Long Rifle** | 19 | 47 × 47 × 32 | 0.09 | 3 h 26 | 30 |
| **.308 Winchester** | 12 | 65 × 65 × 77 | 0.38 | 8 h 50 | 87 |

<!-- /calibers -->

## How far to trust it

Nothing here has been printed yet.

- **Checked by the scripts, at every build:** that the parts fit into and past each other without touching where they shouldn't, that every
  mesh is watertight, that each part fits its print bed, and how the drawer's click, its stops, the knob and the clips work.
- **Worked out, not measured:** what a frame carries ([Stress](viewer.md#stress), in the playground), when a wall [tips over](../products/cartridge-slider/README.md#standing-and-tipping), how loose things fall
  ([Try it](viewer.md#try-it-trays-and-sliders)). The sums are checked against exact answers; the plastic's figures are typical ones.
- **Assumed:** every clearance, for a 0.4 mm nozzle. Your printer decides, which is what the [calibration plate](../calibration/README.md) is for.
- **Estimated by PrusaSlicer:** print times and filament. No print has been timed. A file that changes is flagged until it is sliced again.
- **Open until it is printed:** how well the sponge cord and strip keep damp out, how the foam holds a round, how the clicks and springs feel, and how long they last.
- **The sorter** has only sorted cases in a [simulation](../products/cartridge-sorter/README.md#what-the-test-says-and-doesnt), misses included. What it makes of
  real ones, dented, dirty or stuck in one another, is open.

## Words used here

| Word | What it is |
|---|---|
| **Frame** | A slider's outside, the same for every caliber: it takes two small **drawers** or a tall one |
| **Divider** | What makes two small bays of a frame; it goes in and comes out from the front |
| **Knob front**, **pull front** | The two fronts a drawer can have: one locks and seals with a quarter turn, the other has a hood to pull |
| **Card** | The plate in the front that names the caliber |
| **Runner** | The printed bar on each side that a drawer slides out on |
| **Tray** | An insert, which holds the rounds upright in a 90 × 255 mm box |
| **Hole deck** | The plate with round holes that clicks into the standard drawer |
| **Foam deck**, **foam drawer** | The variants with a drop-in pad of closed-cell foam in place of the printed holes |
| **Cassette** | The small box of silica gel: it rides in the drawer, right behind the front, or stands in the middle of a tray and carries the next one |
| **Can**, **accent ring** | The round box for a pocket, a base with a lid that turns shut, and the coloured ring between the two |
| **Rail columns** | The light supports at a tray's ends, for the tray above |
| **Clip** | The flat piece that locks two frames together; it goes into the seam between them from the front |
| **Base**, **feet** | What a column of frames stands on, and the two pieces that slide out of it in front, so it doesn't tip over so easily |
| **Cover** | The plate on top of a column: the plain one, or the one that takes the **handle** a column is carried by |
| **Wall tie**, **pin** | What holds the top of a column to the wall, and what joins the two |
