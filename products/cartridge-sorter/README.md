# Cartridge sorter (v2, ready to print, not printed yet)

Pour a mixed handful of **fired, empty** cases into a cup, turn a crank, and they drop into boxes by caliber. Hand powered,
printed, for the six calibers in [`calibers.json`](../../calibers.json).

- **[Watch it sort](https://luizschaly.github.io/gun-3d-accessories/viewer.html#cartridge-sorter)**: the viewer plays pours of the
  physics test, with everything that went wrong.
- **[Build it](https://luizschaly.github.io/gun-3d-accessories/viewer.html#cartridge-sorter/build)**: what to buy, the twelve prints and how it
  goes together, step by step.

Every part fits a printer of 256 × 256 × 256 mm. With its crank the machine takes 305 × 273 mm of table and is 274 mm high.

> For empty cases only. Look through the pile for live rounds before pouring it in.

Nobody has built it yet: every fit is a calculation, and what it sorts right is a simulation's word
([what the test says, and doesn't](#what-the-test-says-and-doesnt)).

## How it works

The cases travel standing up, and fixed blades hit the ones that are too tall. Each blade is lower than the one before, so the
longest case leaves first and the shortest last.

1. **Cup.** It leans back 45° on a fixed deck and turns. The pile lies in its lower side. Each of its ten slots picks up one case, lying
   down, and carries it up the right side and over the top. A second case in the same slot rolls out on the way: there the slot
   has no inner wall.
2. **Slit.** A .22 is thin enough to drop through a slit in the deck, into a box of its own beside the wheel. Slits across the track catch
   those that lie crosswise.
3. **Chute.** At the top the slot passes a hole with a round lip. The case tips over it, slides round a bend and falls, standing,
   into a pocket of the wheel. The tube is wider than a .22 is long and narrower than a .38 TPC, so nothing can stand crosswise in it.
4. **Wheel.** Ten pockets with one standing case each. Two bevel gears tie it to the cup, one to one, so a pocket is under the
   chute when a slot is above it. A case that is still halfway in when its pocket moves on pushes a springy door aside.
5. **Blades.** Seven, fixed round the wheel. They reach in between its six plates. A blade's edge is a spiral: it pushes a case that is
   too tall out of its pocket by the top, and lets a shorter one pass underneath.
6. **Boxes** under the wheel's rim, one per blade.

| Blade | Height over the wheel's floor | What it pushes out | Case length in the test, mm | Room under the blade before |
|---|---|---|---|---|
| 1 | 47.2 mm | .308 Win | 50.88–51.18 | |
| 2 | 34.0 mm | two short cases that stand on each other: pour them in once more | | |
| 3 | 27.5 mm | .357 Magnum | 32.47–32.77 | 1.23 mm |
| 4 | 21.0 mm | .45 ACP | 22.51–22.81 | 4.69 mm |
| 5 | **18.48 mm** | 9mm | 18.67–19.15 | 1.85 mm |
| 6 | **16.7 mm** | .38 TPC | 17.85–18.30 | **0.18 mm** |
| 7 | 6.0 mm | a .22 LR that missed the slit | 15.30–15.60 | 1.10 mm |

A case may stand on its head or on its mouth: its height is the same.

### Telling 9mm from .38 TPC

Rim and body are the same; only the length differs, by 0.85 mm on paper. Fired cases vary, and
[one shooter's fired 9mm](https://smith-wessonforum.com/reloading/492674-case-trim-length.html) measured 0.735–0.745 in
(18.67–18.92 mm), so the real gap may be under 0.4 mm. The test uses 18.67–19.15 mm for 9mm and 17.85–18.30 mm for .38 TPC;
the lower .38 TPC figure is a guess, and nobody has measured fired ones for this project.

- In a test of the wheel and its blades alone, with only the shortest 9mm and the longest .38 TPC, every case went right with
  blade 5 anywhere from **18.30 to 18.65 mm**. At 18.28 and 18.67 mm every case of one kind went wrong.
- A printer misses by about as much. So the blades for 9mm and .38 TPC stand on **thumb wheels, 0.05 mm a mark**: seven marks of room.
- Set them with cases in hand: turn until the shortest fired 9mm just touches blade 5 and the longest .38 TPC passes under it;
  the .38 TPC should touch blade 6. Then tighten the nuts on top.

## What to print

Twelve plates for a 256 × 256 mm bed, laid out as 3MF projects for PrusaSlicer (`models/v2/print-….3mf`). No supports.

| Plate | Parts | Material | 0.4 mm nozzle | 0.6 mm nozzle |
|---|---|---|---|---|
| Small parts | 17 | PLA | 5 h 28, 70 g | 2 h 57, 77 g |
| Parts in PETG: two gears, the door | 3 | PETG | 2 h 10, 23 g | 1 h 10, 24 g |
| Chute and landing | 2 | PLA | 5 h 59, 70 g | 3 h 01, 73 g |
| Posts | 8 | PLA | 7 h 22, 94 g | 3 h 58, 106 g |
| Base | 1 | PLA | 4 h 08, 53 g | 2 h 35, 70 g |
| Deck | 1 | PLA | 5 h 34, 90 g | 3 h 36, 126 g |
| Cup | 1 | PLA | 14 h 03, 194 g | 8 h 14, 226 g |
| Wheel, three plates of two | 6 | PLA | 15 h 34, 238 g | 9 h 31, 314 g |
| Boxes, two plates of four | 8 | PLA | 21 h 21, 243 g | 10 h 17, 243 g |
| **All** | **47** | | **81 h 39, 1.07 kg** | **45 h 19, 1.26 kg** |

PrusaSlicer 2.7.2 estimates at the speeds of a Prusa MK3S; a faster printer needs less. Not a timed print. All twelve plates were
sliced as they are, with both nozzles; other slicers were not tried.

- **With another slicer** set the parts up yourself: it takes their shapes and places from the 3MF, not their settings. 0.2 mm layers and gyroid
  infill; the cup, deck, base, wheel, boxes and knob with 2 perimeters, 10 % infill, 4 top and 3 bottom layers; everything else with 3
  perimeters, 15 %, 5 top and 4 bottom layers; a 5 mm brim on the door and the landing's wall.
- **Print the small parts first.** They show whether an M3 screw cuts its thread and holds, and whether a nut fits its trap, before the
  long prints.
- The deck is the widest part: 252 mm. It leaves 2 mm at each side of the bed, so no brim and no skirt.
- The front left corner of every plate is free (18 × 28 mm): some printers can't reach it.
- The door is a 0.8 mm leaf that has to bend: PETG, on its edge, with a 5 mm brim. In PLA it would be stiffer and more brittle.

**To buy:** 46 screws M3 × 12 mm, countersunk; two M3 × 20 mm, countersunk, and four M3 nuts for the two fine blades; a 3 mm
wooden skewer. The screws cut their own thread in the plastic. No bearings, no glue, no motor.

## Using it

- Pour in **up to 24 cases** at a time. With 36, one of four pours in the test jammed.
- Turn the crank clockwise, about two turns in three seconds. A pour takes about a minute and a half.
- **The crank gets stiff:** turn it back half a turn, then go on.
- **Nothing comes down:** a case hangs in the chute. Push it **up** with the skewer, through the slit in the tube's back. Pushing it
  down wedges it tighter. In a test of the chute alone this freed 108 of 111 wedged cases.
- What lands in the box marked "once more" goes back into the cup.

## What the test says, and doesn't

[`simulation/sorter_sim.py`](simulation/sorter_sim.py) pours 24 cases, four of each caliber, with chance lengths, and follows each into a
box. They fall on the same shapes the printed parts are made from. 32 pours:

| Went to | Cases |
|---|---|
| The right box | **758 of 768 (98.7 %)** |
| The box to pour in once more | 1 |
| A wrong box | 4 |
| Beside the boxes | 2 |
| Still in the cup when the pour ended, after 140 s | 3 |

By caliber, of 128 each: .308 128, .22 127, .45 127, .38 TPC 126, 9mm 125, .357 125. The crank had to be turned back five times.

None of these 32 pours jammed for good. In all the runs of this design together, small changes included, 3 of 156 did: then a
case hangs in the chute, and the rest of the pour stays in the cup until the skewer frees it.

How much it minds, in four to six pours each:

| Changed | Right |
|---|---|
| Friction 0.2 or 0.4 instead of 0.3 | 92 and 95 of 96 |
| Cranked faster or slower (5 and 7 turns of the cup a minute instead of 3.5) | 94 of 96, both |
| 36 cases at once | 127 of 144, one pour jammed |
| The cup's floor level with the deck's rail, or 0.3 mm above it, instead of 0.2 | 143 of 144 and 96 of 96 |
| That floor 0.15 mm below the rail, or 0.45 mm above it | 79 of 96, and 118 of 144 with one pour jammed |

The last two lines are the ones to watch when printing: that height may come out 0.2 mm lower or 0.1 mm higher than drawn, not much more.

It can't tell:

- **Nesting.** Its cases are solid. A real .22 or 9mm can slide into the mouth of a larger empty case and travel with it.
- Dented, dirty or bulged cases, and plastic that flexes. Friction is assumed.
- How long fired .38 TPC cases really are.
- How well the gears run, how stiff the door is, and how long either lasts.

## From v1 to v2

[v1](https://github.com/luizschaly/gun-3d-accessories/blob/dc3a15c/products/cartridge-sorter/README.md) laid the cases down between two rollers and sorted
them by their rims; only 9mm and .38 TPC stood up, under one bar. It got 204 of 240 cases right (85 %) and was never drawn as
parts. In v2 every caliber is told apart standing up, by height alone, and every part can be printed.

Rules the test turned up:

- **One turn, one case.** The cup and the wheel must be geared together. A wheel with its own rhythm drops cases on pocket walls.
- The slot's inner wall ends just behind the first 9mm in it. Then a second case has nothing to lean on and rolls out.
- The slit for the .22s and the slits across the track must not meet. Where they did, a 9mm dropped through standing up.
- The hole's first edge has to be round (20 mm radius), or the cases tumble into the chute.
- The chute narrows at 30°. A steeper one jams on fewer of the cases that come down flat, but starts to jam on ordinary ones.
- Between the wheel's plates the pocket's inner wall steps back 1 mm, no more. A deeper gap lets a short case lean in, a sharp ledge
  catches a falling one.

Tried in the test and dropped, because more cases jammed or went wrong: drum feeders, a turntable with notches in no fixed step with
the chute, a wheel turning over a fixed floor, landing on a flat disc without pockets, funnel-shaped pockets, twelve pockets for ten
slots, a narrower tube, a finger over the slots, a wedge in the tube, a lip on the blades.

## Files

| File | What it is |
|---|---|
| `generator/sorter.py` | the design: the shapes a case touches, all the numbers near its top |
| `generator/parts.py` | the printed parts made from them, with their joints; run alone, it checks sizes, overlaps and gears |
| `generator/build.py` | writes `models/v2/` and `config.json`, with the assembly steps and the hand-entered slicer estimates (`SLICED`) |
| `simulation/sorter_sim.py` | the physics test ([MuJoCo](https://mujoco.org)) |
| `simulation/record.py` | runs the 32 pours (about 14 minutes on four cores) and records the first eight and every later one with a mistake into `pours/` |
| `models/v2/*.stl` | the parts, as they print. Not in git: they are in the [release of v2](https://github.com/luizschaly/gun-3d-accessories/releases/tag/cartridge-sorter-v2), or the generator makes them |
| `models/v2/print-*.3mf` | the twelve plates |
| `models/v2/_assembly/`, `*_route.stl` | for the viewer: the parts as they stand, and the way one case of each caliber took |

After a change to the design or the test: `simulation/record.py`, then `generator/build.py`, then `tools/print_3mf.py`. `build.py` warns when the pours are
older than the design.

## Next

1. Measure about ten fired 9mm and ten fired .38 TPC cases. If the shortest 9mm isn't at least 0.2 mm longer than the longest .38 TPC, a
   blade can't split them.
2. Print the small parts, the base, the posts and plates 1 and 2 of the wheel. That is enough to set blades 5 and 6 and to turn 9mm and
   .38 TPC cases past them by hand: the finest fit of the machine, before the long prints.
3. The two cases that fell beside the boxes: a higher outer wall on the .308 box and a tray under the landing.
