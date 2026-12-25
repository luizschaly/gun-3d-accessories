# Cartridge sorter (v5, ready to print, not printed yet)

Pour a handful of **fired, empty** cases into a cup, turn a crank or switch on a motor, and they drop into boxes by caliber. Printed,
for the seven calibers in [`calibers.json`](../../calibers.json).

- **[Watch it sort](https://luizschaly.github.io/gun-3d-accessories/viewer.html#cartridge-sorter)**: the viewer plays pours of the
  physics test, with everything that went wrong.
- **[Play with it](https://luizschaly.github.io/gun-3d-accessories/viewer.html#cartridge-sorter/live)**: drop cases in and turn the crank yourself, worked out live.
- **[Why it is built this way](#every-choice-weighed)**: each engineering choice, what speaks for it, and whether it stayed.
- **[Build it](https://luizschaly.github.io/gun-3d-accessories/viewer.html#cartridge-sorter/build)**: what to buy, the twelve prints and how it
  goes together, step by step.

It comes with a **crank** or with a **motor**; the switch in the viewer changes between them. Every part fits a printer of 256 × 256 × 256 mm.
With its crank the machine takes 239 × 275 mm of table and is 302 mm high, with the motor 238 × 284 mm.

> For empty cases only. Look through the pile for live rounds before pouring it in.

Nobody has built it yet: every fit is a calculation, and what it sorts right is a simulation's word
([what the test says, and doesn't](#what-the-test-says-and-doesnt)).

## How it works

The cases travel standing up, and fixed blades hit the ones that are too tall. Each blade is lower than the one before, so the
longest case leaves first and the shortest last.

1. **Cup.** 165 mm wide, it leans back 48.5° on a fixed deck and turns. The pile lies in its lower side. Each of its five slots picks up one
   case, lying down, and carries it up the right side and over the top. A second case in the same slot rolls out on the way: there the slot is
   open towards the middle. A bar over the deck strikes what doesn't lie flat.
2. **Slit.** A .22 is thin enough to drop through a slit in the deck, down its own shaft into its box under the wheel, beside the others.
3. **Chute.** Past the top the slot points downhill, over a hole in the deck. The case slides through it along its own length, round
   one bend, and falls, standing, into a pocket of the wheel.
4. **Wheel.** Ten pockets with one standing case each. Two pairs of gears tie it to the cup, one turn to one turn, so every slot meets every
   second pocket. A case that is still halfway in when its pocket moves on pushes a springy door aside.
5. **Blades.** Seven, fixed round the wheel. They reach in between its five plates. A blade's edge is a spiral: it pushes a case that is
   too tall out of its pocket by the top, and lets a shorter one pass underneath. After the last one a sweeper clears any pocket that is still full.
6. **Boxes** under the wheel's rim: one per caliber, one for what should be poured in once more, and one under the landing for a case that
   misses its pocket.

| Blade | Height over the wheel's floor | What it pushes out | Case length in the test, mm | Room under the blade before |
|---|---|---|---|---|
| 1 | 47.2 mm | .308 Win | 50.88–51.18 | |
| 2 | 34.0 mm | two short cases that stand on each other: pour them in once more | | |
| 3 | 30.9 mm | .357 Magnum | 32.47–32.77 | 1.23 mm |
| 4 | 27.5 mm | .38 Special | 29.04–29.34 | 1.56 mm |
| 5 | 21.0 mm | .45 ACP | 22.51–22.81 | 4.69 mm |
| 6 | **18.48 mm** | 9mm | 18.67–19.15 | 1.85 mm |
| 7 | **16.7 mm** | .38 TPC | 17.85–18.30 | **0.18 mm** |

A case may stand on its head or on its mouth: its height is the same.

### Telling 9mm from .38 TPC

Rim and body are the same; only the length differs, by 0.85 mm on paper. Fired cases vary, and
[one shooter's fired 9mm](https://smith-wessonforum.com/reloading/492674-case-trim-length.html) measured 0.735–0.745 in
(18.67–18.92 mm), so the real gap may be under 0.4 mm. The test uses 18.67–19.15 mm for 9mm and 17.85–18.30 mm for .38 TPC;
the lower .38 TPC figure is a guess, and nobody has measured fired ones for this project.

- In a test of v3's wheel and blades alone, with only the shortest 9mm and the longest .38 TPC, every case went right with
  the 9mm blade anywhere from **18.30 to 18.65 mm**. At 18.28 and 18.67 mm every case of one kind went wrong.
- A printer misses by about as much. So the blades for 9mm and .38 TPC stand on **thumb wheels, 0.05 mm a mark**: seven marks of room.
- Set them with cases in hand: turn until the shortest fired 9mm just touches the 9mm blade and the longest .38 TPC passes under it;
  the .38 TPC should touch the next blade. Then tighten the nuts on top.

## Every choice, weighed

What speaks for each, what against it, and what became of it in v5. "The test" is the simulation; what it never saw is marked as a guess.

**How it tells the cases apart**

| Choice | For it | Against it | Verdict |
|---|---|---|---|
| By height, standing up | One number for all seven, and it doesn't matter which end is up. v1 went by the rims and got 85 % right | 9mm and .38 TPC differ by less than 1 mm | **Stays** |
| The tallest leaves first | Every blade needs one height, and no gate or sensor | A case that a blade misses goes on to a later, wrong box | **Stays** |
| Spiral blades that don't move | They push a case out slowly, by its top, with nothing to time | Seven of them have to stand at the right height | **Stays** |
| Thumb wheels under the two fine blades | 0.05 mm a mark, seven marks of room: a printer's own error is about as big | Two long screws, four nuts, and you have to set them | **Stays**: without them it depends on luck |
| Fixed heights for the other five | At least 1.2 mm of room under the blade before | None | **Stays** |
| A "once more" blade at 34 mm | Two short cases on top of each other don't end up in a wrong box | One box more | **Stays** |

**How it feeds them**

| Choice | For it | Against it | Verdict |
|---|---|---|---|
| A cup that leans 48.5°, with five slots | Picks up one at a time from a loose pile, 165 mm wide. Drums, turntables and hoppers all did worse in the test | 14 cases a pour | **Stays** |
| A fixed deck under a turning cup | The cup needs no floor, and the holes stay in one place | Cases rub on it; nobody knows how it wears | **Stays** |
| The bar over the deck | Strikes off what doesn't lie flat | A long case can lean on it, and then the crank has to turn back | **Stays**: higher, it jammed far more |
| A slit and a shaft for the .22s | The thinnest case leaves first, by itself, and never meets the blades | It makes the chute a bigger print | **Stays** |
| A tube with one bend | Turns a lying case into a standing one without a moving part | It jammed 3 pours of 32 | **Stays**, but for the next two rows |
| 17 mm high | Keeps two cases from lying on each other | **The cause of the jams.** Where it starts, the hole over it gives 22 mm: a 9mm, 19 mm long, stood up there and could go neither on nor over | **Replaced**: 23.3 mm. A .45, the longest of the short ones, can stand in it, so none of them can wedge across it |
| The hollow over the tube's start, 23° steep | A case that comes nose up slides under it | Under so flat a slope a case that stands locks: with friction 0.3 anything under 33° does | **Replaced** by one of 45° |
| A closed tube | Simple | When a case hung you had to take the cup off | **Replaced**: a slot in its side, to look in and push |
| Cup and wheel geared one to one | One turn, one case. A wheel at half the speed mixed them | Two pairs of gears | **Stays** |
| The springy door | Gives way when a case is still halfway in | Must be PETG; how long it lasts is a guess | **Stays** |

**What drives it**

| Choice | For it | Against it | Verdict |
|---|---|---|---|
| Crank and motor on the same gear | Three screws change one for the other | None | **Stays** |
| A 25 mm gear motor | Strong enough in the test; an N20 wasn't | Bigger, dearer | **Stays** |
| A switch: forward, off, back | Three wires, nothing to program | The test's motor backs off from a jam by itself. The real one wouldn't: it would stand there and get hot | **Replaced** by a small program that measures the current |

**How it is made**

| Choice | For it | Against it | Verdict |
|---|---|---|---|
| No supports, everything within 256 mm | Prints on common machines, nothing to clean up | 54 parts | **Stays** |
| One screw, M3 × 12, nuts only where one comes out again | One thing to buy; a broken part can be changed | 53 of them | **Stays** |
| Nine single posts | Flat, strong along their lines, and a wrong one is a short reprint | Eighteen screws | **Stays**: in one piece with the base they would need supports, by judgement |
| Boxes with 1.6 mm walls | Stiff | The most plastic of all parts for the least load | **Replaced**: 0.9 mm, two lines of the nozzle |
| Wheel plates without holes | The slicer fills them with 10 % and goes fast | Together the heaviest, 216 g | **Stays**: holes saved 16 g, but took 35 minutes longer to print |
| Cup 2 mm, tube 2.5 mm thick | Safe | More than they need, by judgement, not by a test | **Changed**: 1.35 and 1.8 mm, three and four lines |

## Crank or motor

Both sit on the same drive gear: three screws from under the deck change one for the other.

- **Crank:** a tower, a shaft, an arm and a knob. Five turns of it are one turn of the cup.
- **Motor:** a 25 mm gear motor of 12 V and 30 turns a minute stands in a printed head, held by two short screws in its face. A button starts and stops it. A small
  computer in the hood measures its current and does what a hand on the crank would: when it gets heavy, a second back, then on again. After the fourth jam in a row
  it stops and blinks, and after three minutes it switches itself off.
- **How strong it has to be:** 4 N m at the cup, which is 0.8 N m, 8 kg cm, on the motor's shaft. v4's test said so: with 1 or 2 N m at the cup it stalled on ordinary cases (33 and
  35 of 56 right), with 3 it didn't (56 of 56). So a small N20 motor won't do. v5 at 4 N m got 428 of 448 right in 32 pours; one of them jammed.
- One that is sold with figures: Pololu's 227:1 in 25 mm for 12 V, held still at [16 kg cm in its low-power version](https://www.pololu.com/product/3257). Cheaper
  motors called JGA25-370 have the same shape; their sellers' torque figures differ, so ask for the 30-turn one's. A stronger motor than that isn't better: in a jam it
  presses harder than a hand on the crank does, and nobody has tested what the printed gears take.
- Buy to these sizes, and measure yours first: 25 mm across, a 4 mm shaft with one flat side, two M3 threads 17 mm apart in the face, at most 60 mm long without the
  shaft.
- **Electronics:** an [Arduino Nano](https://docs.arduino.cc/learn/hardware/nano-pcb-guide/) without its pins, [Pololu's DRV8874 carrier](https://www.pololu.com/product/4035), whose CS
  pin gives 1.1 V for every ampere, a 12 mm push button, an LED with a 1 kΩ resistor. The wiring is at the top of [`firmware/sorter/sorter.ino`](firmware/sorter/sorter.ino).
- **What counts as a jam** is `amps` in [`firmware/sorter/drive.h`](firmware/sorter/drive.h): 0.5 A, a little over half of the 0.9 A that
  [Pololu's low-power 227:1](https://www.pololu.com/product/3257/specs) draws held still. For another motor enter half of its stall current.
- [`firmware/test.cpp`](firmware/test.cpp) runs that program's judgement against a make-believe motor on a computer. Nobody has run it on a real one, or built the wiring: stay
  beside the machine, and unplug it if it does anything else.

## What to print

Twelve plates for a 256 × 256 mm bed, laid out as 3MF projects for PrusaSlicer (`models/v5/print-….3mf`). No supports.

| Plate | Parts | Material | 0.4 mm nozzle | 0.6 mm nozzle |
|---|---|---|---|---|
| Small parts and the crank | 22 | PLA | 6 h 11, 77 g | 3 h 26, 85 g |
| *or* small parts and the motor's head | 19 | PLA | 8 h 58, 107 g | 4 h 54, 113 g |
| Parts in PETG: two gears, the door, the crank's shaft | 4 | PETG | 3 h 04, 33 g | 1 h 39, 35 g |
| *or* the same with the motor's coupling | 4 | PETG | 2 h 29, 27 g | 1 h 17, 29 g |
| Chute and landing | 2 | PLA | 8 h 16, 82 g | 4 h 13, 83 g |
| Posts | 9 | PLA | 8 h 29, 109 g | 4 h 36, 123 g |
| Base | 1 | PLA | 4 h 26, 57 g | 2 h 46, 75 g |
| Deck | 1 | PLA | 5 h 23, 78 g | 3 h 19, 104 g |
| Cup | 1 | PLA | 7 h 54, 92 g | 4 h 44, 108 g |
| Wheel, three plates, and the box for missed cases | 6 | PLA | 16 h 26, 237 g | 9 h 35, 303 g |
| Boxes, two plates of four | 8 | PLA | 14 h 00, 135 g | 5 h 31, 138 g |
| **All, with the crank** | **54** |  | **74 h 09, 0.90 kg** | **39 h 49, 1.06 kg** |
| **All, with the motor** | **51** |  | **76 h 21, 0.92 kg** | **40 h 55, 1.08 kg** |

PrusaSlicer 2.7.2 estimates at the speeds of a Prusa MK3S; a faster printer needs less. Not a timed print. The parts were sliced one by one and
added up; other slicers were not tried.

- **With another slicer** set the parts up yourself: it takes their shapes and places from the 3MF, not their settings. The viewer's Build it shows them for
  every plate.
- **Print the small parts first.** They show whether an M3 screw cuts its thread and holds, and whether a nut fits its trap, before the
  long prints.
- The front left corner of every plate is free (18 × 28 mm): some printers can't reach it.
- The door is a 0.8 mm leaf that has to bend: PETG, on its edge, with a 5 mm brim. In PLA it would be stiffer and more brittle.

**To buy:** 53 screws M3 × 12 mm and two M3 × 20 mm, countersunk, and seven M3 nuts. All but three of the short screws cut their own thread in
the plastic. Nuts are only where a screw comes out again: under the two fine blades, which you adjust, and under the drive, which you may
swap. With the motor also the motor, two screws M3 × 6 mm, the electronics and a 12 V power supply. No bearings, no glue.

## Using it

- Pour in **up to 14 cases** at a time. That is what the test did; with 21 it still sorted, but more pairs came down together.
- Turn the crank clockwise, about five turns in twelve seconds. A pour takes about three quarters of a minute.
- **The crank gets stiff:** turn it back half a turn, then go on.
- **It gets stiff again at once:** look into the cup. A long case that leans on the bar has to be picked out and dropped on the pile.
- **Nothing comes down:** look through the slot in the tube's outer side, and push the case that hangs there on with a pencil. In the test that happened in 1 pour of 64.
- **The motor's light blinks:** it backed off three times and the jam came back. Free the case, then press the button.
- What lands in the boxes marked "once more" and "missed" goes back into the cup.
- **Empty the .308 box after a dozen.** It is full then, and the next ones stay standing in the wheel's way.

## What the test says, and doesn't

[`simulation/sorter_sim.py`](simulation/sorter_sim.py) pours 14 cases, two of each caliber, with chance lengths, and follows each into a
box. They fall on the same shapes the printed parts are made from. 32 pours:

| Went to | Cases |
|---|---|
| The right box | **440 of 448 (98.2 %)** |
| A box to pour in once more | 7 |
| A wrong box | 1 |
| Nowhere | 0 |

By caliber, of 64 each: .22 64, .308 64, .357 64, .38 Special 63, .38 TPC 63, .45 61, 9mm 61.

**These flatter it a little.** The tube's new shape was picked on half of the same 32 pours. So v4 and v5 both got 32 others, that neither had seen, at the motor's weaker 4 N m:

| 32 new pours, 448 cases | v4 | v5 |
|---|---|---|
| The right box | 414 (92.4 %) | **428 (95.5 %)** |
| A box to pour in once more | 4 | 4 |
| A wrong box, or beside the boxes | 8 | 7 |
| Left in the machine | 22, in 4 pours | 9, in 1 pour |
| Turned back | 264 times | 137 times |

- **It can still jam.** In that one pour a .308 and shorter cases came down together and lay side by side in the bend.
- **Three of the seven flew out of the cup:** pinched at the edge of the hole, they sprang away. How a real case behaves there nobody knows.

**A helping hand is counted in.** When the crank stops twice in a row at the bar, the test takes that case out and drops it on the pile, as a person
would. It did so seven times in the first 32 pours, three times in the others. A wedged tube it leaves as it is.

**Speed:** all of it ran at 25 turns a minute on the crank. v4 at 35 turns put 7 cases of 448 into a wrong box, and none at 25. Slower is the safer way to be wrong.

It can't tell:

- **Nesting.** Its cases are solid. A real .22 or 9mm can slide into the mouth of a larger empty case and travel with it.
- Dented, dirty or bulged cases, and plastic that flexes. Friction is assumed.
- How long fired .38 TPC cases really are.
- How well the gears run, how stiff the door is, and how long either lasts.
- How strong the motor you buy is.

## From v4 to v5

[v4](https://github.com/luizschaly/gun-3d-accessories/blob/cd6f6cd/products/cartridge-sorter/README.md) worked until a case stuck in its tube.

| | v4 | v5 |
|---|---|---|
| Right in the test | 93.3 % | 98.2 % |
| Pours that jammed, of 32 | 3 | 0 |
| Times the crank had to turn back | 141 | 36 |
| All of it with the crank, 0.4 mm nozzle | 82 h 54, 1.04 kg | 74 h 09, 0.90 kg |
| The boxes | 265 g, 23 h 40 | 156 g, 16 h 13 |
| The tube | 17 mm high | 23.3 mm |
| The motor in a jam | stands still until you switch it back | backs off by itself |

**What jammed.** The test's log of the three pours shows the same thing each time: one 9mm, 19 mm long, standing across the start of the tube. The tube was 17 mm high,
with the hole over it 22, and between them the deck came down at 23°. A case held between two faces can't slide out as long as the angle between them is less than twice that
of friction: 33° at the friction of 0.3 that the test takes.

- **Only a steeper slope, 45°:** the three pours that had jammed went through. But of all 32, two others jammed (429 of 448 right, 5 in a wrong box): one 9mm stood up in the hole
  itself, held by the cases behind it, and once two cases lay side by side in the bend.
- **The same, with the tube 6 mm shorter:** dropped. No jam in 19 pours, but 4 cases of 266 went into a wrong box.
- **A tube of 23.3 mm with that slope:** no short case can lock in it any more. This is v5.

How both do on pours they had not seen: [above](#what-the-test-says-and-doesnt).

Tried and dropped: holes in the wheel's plates. They saved 16 g and cost 35 minutes, for all their edges.

## From v3 to v4

[v3](https://github.com/luizschaly/gun-3d-accessories/blob/a01a734/products/cartridge-sorter/README.md) was mostly cup: 252 mm across, with ten slots and a box
for the .22s up beside it.

| | v3 | v4 |
|---|---|---|
| Widest part | 252 mm | 165 mm the cup, 231 mm the base |
| The cup | 194 g, 14 h 03 | 114 g, 9 h 04 |
| All of it, 0.4 mm nozzle | 85 h 47, 1.12 kg | 82 h 54, 1.04 kg |
| On the table, and high | 305 × 280, 274 mm | 239 × 275, 302 mm |
| Calibers | 6 | 7 |
| A pour in the test | 48 | 14 |
| Right in the test | 95.4 % | 93.3 % |

- Five slots instead of ten, and the case leaves along its own length instead of tipping over an edge: that is what made the cup small. It
  takes a smaller pour for it.
- The .22s fall down a shaft into a box in the ring, so every caliber has one box and there is none on top.
- The wheel has five plates instead of six, and the .38 Special has a blade of its own.
- Screws hold what carries load; nuts came only to the drive.

Tried and dropped: a wheel at half the cup's speed (it mixed cases), a bar standing higher (it jammed far more), turning back four times as far after a second jam (two cases
then landed in one pocket).

## From v2 to v3

[v2](https://github.com/luizschaly/gun-3d-accessories/blob/859cbac/products/cartridge-sorter/README.md) lost two of its 768 cases beside the boxes: one flew over the
.308 box, one fell back under the landing. v3 has a high wall for the first and a ninth box for the second, and no case was lost in either
way in its test. The test itself now pours 48 cases instead of 24.

A **hopper** for bigger pours was tried and dropped. On legs in the cup it jammed the chute; hung in the cup it sent second cases along in about one slot of five or
more. The bare cup kept up with 96 cases as well as with 24.

Other shapes of the cup's slots were tried too, to stop a 9mm that lies in front of a .357 from coming down with it. None was better.

## From v1 to v2

[v1](https://github.com/luizschaly/gun-3d-accessories/blob/dc3a15c/products/cartridge-sorter/README.md) laid the cases down between two rollers and sorted
them by their rims; only 9mm and .38 TPC stood up, under one bar. It got 204 of 240 cases right (85 %) and was never drawn as
parts. Since v2 every caliber is told apart standing up, by height alone, and every part can be printed.

Rules the test turned up:

- **One turn, one case.** The cup and the wheel must be geared together. A wheel with its own rhythm drops cases on pocket walls.
- The slot's inner wall ends just behind the first 9mm in it. Then a second case has nothing to lean on and rolls out. It starts again at the
  slot's front end: without that bit a .308's front end strays inwards, and the cup's floor carries it over the hole, round after round.
- The slit for the .22s and the slits across the track must not meet. Where they did, a 9mm dropped through standing up.
- The hole's first edge has to be round (20 mm radius), or the cases tumble into the chute.
- The chute narrows at 30°. A steeper one jams on fewer of the cases that come down flat, but starts to jam on ordinary ones.
- Between the wheel's plates the pocket's inner wall steps back 1 mm, no more. A deeper gap lets a short case lean in, a sharp ledge
  catches a falling one.

Tried in the test and dropped, because more cases jammed or went wrong: drum feeders, a turntable with notches in no fixed step with
the chute, a hopper in the cup, a wheel turning over a fixed floor, landing on a flat disc without pockets, funnel-shaped pockets, twelve pockets for ten
slots, a narrower tube, a finger over the slots, a wedge in the tube, a lip on the blades.

## Files

| File | What it is |
|---|---|
| `generator/sorter.py` | the design: the shapes a case touches, all the numbers near its top |
| `generator/parts.py` | the printed parts made from them, with their joints; run alone, it checks sizes, overlaps and gears |
| `firmware/sorter/` | the motor's program, for an Arduino Nano; `drive.h` is its judgement, `firmware/test.cpp` tests that without one |
| `generator/build.py` | writes `models/v5/`, `live.json` and `config.json`, with the assembly steps and the hand-entered slicer estimates (`SLICED`) |
| `simulation/sorter_sim.py` | the physics test ([MuJoCo](https://mujoco.org)) |
| `simulation/record.py` | runs the 32 pours (about 15 minutes on four cores) and records the first four and every later one with a mistake into `pours/` |
| `simulation/live.py` | the same model with a longer time step, for the viewer's Playground (`live.json`) |
| `models/v5/*.stl` | the parts, as they print. Not in git: they are in the [release of v5](https://github.com/luizschaly/gun-3d-accessories/releases/tag/cartridge-sorter-v5), or the generator makes them |
| `models/v5/print-*.3mf` | the plates |
| `models/v5/_assembly/`, `*_route.stl` | for the viewer: the parts as they stand, and the way one case of each caliber took |

After a change to the design or the test: `simulation/record.py`, then `generator/build.py`, then `tools/print_3mf.py`. `build.py` warns when the pours are
older than the design.

## Next

1. Measure about ten fired 9mm and ten fired .38 TPC cases. If the shortest 9mm isn't at least 0.2 mm longer than the longest .38 TPC, a
   blade can't split them.
2. Print the small parts, the base, the posts and plates 1 and 2 of the wheel. That is enough to set the two fine blades and to turn 9mm and
   .38 TPC cases past them by hand: the finest fit of the machine, before the long prints.
3. Try the motor's program on a real motor, and set its `amps`.
4. A test with hollow cases, which can get stuck in one another.
