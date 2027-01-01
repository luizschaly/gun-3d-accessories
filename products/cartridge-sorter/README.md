# Cartridge sorter (v7, ready to print, not printed yet)

Pour a handful of **fired, empty** cases into a cup, turn a crank or switch on a motor, and they drop into boxes by caliber. It is
drawn for the seven calibers in [`calibers.json`](../../calibers.json).

- **[Watch it sort](https://luizschaly.github.io/gun-3d-accessories/viewer.html#cartridge-sorter)**: the viewer plays pours of the
  physics test, with everything that went wrong.
- **[Play with it](https://luizschaly.github.io/gun-3d-accessories/viewer.html#cartridge-sorter/live)**: drop cases in and turn the crank yourself, worked out live.
- **[Why it is built this way](#every-choice-weighed)**: each engineering choice, what speaks for it, and whether it stayed.
- **[How it goes together](https://luizschaly.github.io/gun-3d-accessories/print.html#see/cartridge-sorter)**: what to buy, the twelve prints and every
  step.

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
4. **Wheel.** Twelve pockets with one standing case each. Two pairs of gears tie it to the cup: it turns five times while the cup turns twelve,
   so every slot meets the next pocket. A case that is still halfway in when its pocket moves on pushes a springy door aside.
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
| 6 | **18.42 mm** | 9mm | 18.67–19.15 | 1.85 mm |
| 7 | **16.7 mm** | .38 TPC | 17.85–18.30 | **0.12 mm** |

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

What speaks for each, what against it, and what became of it. The verdicts on the tube and the speed are v7's, the others v5's and v6's. "The test" is the simulation; what it never saw is marked as a guess.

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
| The bar over the deck | Strikes off what doesn't lie flat | A long case can lean on it, and then the crank has to turn back | **Stays**: higher, it jammed far more in v4 |
| A slit and a shaft for the .22s | The thinnest case leaves first, by itself, and never meets the blades | It makes the chute a bigger print | **Stays** |
| A tube with one bend | Turns a lying case into a standing one without a moving part | It jams about one pour of thirty | **Stays**, but for the next two rows |
| 23.3 mm high at its start, 17 at its mouth (v6) | A short case can't lock across its start | **It locked lower down**, where the tube gets narrow: v6's jams. And in so high a tube two cases overtake each other | **Replaced**: 17 mm all the way, and under the hole a floor that is raised to 14.8 mm, so that nothing can stand up there |
| The hollow over the tube's start, 45° steep | A case that comes nose up slides under it | A case braced its nose against it and stood | **Replaced** by one of 62°. A wall, 90°, jammed 2 pours of 16 |
| A slot in the tube's side | To look in, and push a case that hangs | None | **Stays** |
| Cup and wheel geared together | Every slot meets a pocket: no timing to set | Two pairs of gears | **Stays** |
| Two to one, ten pockets (v6) | The wheel can't be hurried, so it turned slower than the cup | At 15 turns of the cup it was too fast again | **Replaced** by twelve pockets: the wheel turns 5 times while the cup turns 12. On the same 16 pours, with a chamfer that v7 no longer has, 215 of 224 went right, with ten 190 |
| Chamfers on the wheel's plates | A case that comes down off the middle slides into its pocket | Too high a one lets a short case lean so far that it stays leaning, and it hits a blade that is too high for it | **Changed**: no case can lean 28° any more, up to where a 9mm stands up again by itself |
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
- **Motor:** a 25 mm gear motor of 12 V and about 75 turns a minute stands in a printed head, held by two short screws in its face. A button starts and stops it. A small
  computer in the hood measures its current and does what a hand on the crank would: when it gets heavy, a second back, then on again. After the fourth jam in a row
  it stops and blinks, and after three minutes it switches itself off.
- **How strong it has to be:** 4 N m at the cup, which is 0.8 N m, 8 kg cm, on the motor's shaft. v4's test said so: with 1 or 2 N m at the cup it stalled on ordinary cases (33 and
  35 of 56 right), with 3 it didn't (56 of 56). So a small N20 motor won't do. v7 at 4 N m got 431 of 448 right in 32 pours, and none jammed; that
  was with [the earlier case sizes](#what-the-test-says-and-doesnt).
- **Which one:** the test turns the cup 15 times a minute, 75 turns of the motor. Pololu sells 25 mm motors with figures: its
  [medium-power 12 V ones](https://pololu.com/category/185/12v-medium-power-mp-25d-mm-gearmotors) draw 1.8 A held still, and the [20:1](https://pololu.com/product/3227/specs) makes 380
  turns a minute, so the 99:1 should make about 77, and hold about 19 kg cm when it is held still. That is worked out from the ratio: read its own page before you buy. Motors called JGA25-370 have
  the same shape; ask for 70 to 80 turns and at least 16 kg cm held still. A much stronger one isn't better: in a jam it presses harder than a hand does, and nobody has tested what the printed gears take.
- Buy to these sizes, and measure yours first: 25 mm across, a 4 mm shaft with one flat side, two M3 threads 17 mm apart in the face, at most 60 mm long without the
  shaft.
- **Electronics:** an [Arduino Nano](https://docs.arduino.cc/learn/hardware/nano-pcb-guide/) without its pins, [Pololu's DRV8874 carrier](https://www.pololu.com/product/4035), whose CS
  pin gives 1.1 V for every ampere, a 12 mm push button, an LED with a 1 kΩ resistor. The wiring is at the top of [`firmware/sorter/sorter.ino`](firmware/sorter/sorter.ino).
- **What counts as a jam** is `amps` in [`firmware/sorter/drive.h`](firmware/sorter/drive.h): 0.8 A, a little under half of the 1.8 A such a motor draws held still. For another
  motor enter half of its stall current; the program can measure up to 1 A.
- [`firmware/test.cpp`](firmware/test.cpp) runs that program's judgement against a make-believe motor on a computer. Nobody has run it on a real one, or built the wiring: stay
  beside the machine, and unplug it if it does anything else.

## What to print

Twelve plates for a 256 × 256 mm bed, laid out as 3MF projects for PrusaSlicer (`models/v7/print-….3mf`). No supports.

| Plate | Parts | Material | 0.4 mm nozzle | 0.6 mm nozzle |
|---|---|---|---|---|
| Small parts and the crank | 22 | PLA | 6 h 11, 77 g | 3 h 26, 85 g |
| *or* small parts and the motor's head | 19 | PLA | 8 h 58, 107 g | 4 h 54, 113 g |
| Parts in PETG: two gears, the door, the crank's shaft | 4 | PETG | 2 h 50, 29 g | 1 h 30, 31 g |
| *or* the same with the motor's coupling | 4 | PETG | 2 h 15, 23 g | 1 h 08, 25 g |
| Chute and landing | 2 | PLA | 8 h 01, 79 g | 4 h 05, 80 g |
| Posts | 9 | PLA | 8 h 28, 108 g | 4 h 36, 122 g |
| Base | 1 | PLA | 4 h 26, 57 g | 2 h 46, 75 g |
| Deck | 1 | PLA | 5 h 23, 78 g | 3 h 19, 104 g |
| Cup | 1 | PLA | 7 h 54, 92 g | 4 h 44, 108 g |
| Wheel, three plates, and the box for missed cases | 6 | PLA | 16 h 43, 237 g | 9 h 42, 304 g |
| Boxes, two plates of four | 8 | PLA | 14 h 23, 138 g | 5 h 40, 141 g |
| **All, with the crank** | **54** |  | **74 h 19, 0.90 kg** | **39 h 48, 1.05 kg** |
| **All, with the motor** | **51** |  | **76 h 31, 0.92 kg** | **40 h 54, 1.07 kg** |

PrusaSlicer 2.7.2 estimates at the speeds of a Prusa MK3S; a faster printer needs less. Not a timed print. The parts were sliced one by one and
added up; other slicers were not tried.

- **With another slicer** set the parts up yourself: it takes their shapes and places from the 3MF, not their settings. The website's [printing guide](https://luizschaly.github.io/gun-3d-accessories/print.html) has them for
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
- Turn the crank clockwise, a little more than one turn a second (75 a minute). A pour takes about 25 seconds. Turning slower is no harm, and in the test no gain either.
  Don't turn faster: at 90 turns a minute the test mixed far more cases.
- **The crank gets stiff:** turn it back one turn, then go on.
- **It gets stiff again at once:** look into the cup. A long case that leans on the bar has to be picked out and dropped on the pile.
- **Nothing comes down:** look through the slot in the tube's outer side, and push the case that hangs there on with a pencil. In the test that happened in 1 pour of 32, and with the earlier case sizes in 2 of 128.
- **The motor's light blinks:** it backed off three times and the jam came back. Free the case, then press the button.
- What lands in the boxes marked "once more" and "missed" goes back into the cup.
- **Empty the .308 box after a dozen.** It is full then, and the next ones stay standing in the wheel's way.

## What the test says, and doesn't

[`simulation/sorter_sim.py`](simulation/sorter_sim.py) pours 14 cases, two of each caliber, with chance lengths, and follows each into a
box. They fall on the same shapes the printed parts are made from, and have the sizes in [`calibers.json`](../../calibers.json). 32 pours:

| Went to | Cases |
|---|---|
| The right box | **426 of 448 (95.1 %)** |
| A box to pour in once more | 8 |
| A wrong box | 7 |
| Beside the boxes | 5 |
| Left in the machine | 2, in 1 pour |

By caliber, of 64 each: .308 62, .38 TPC 62, .38 Special 62, 9mm 61, .22 61, .357 60, .45 58.

What went wrong in the 32 pours:

- **In the .308 box:** three .357 and a 9mm. When two cases come out of one slot of the cup and stand on each other in one pocket, they are as tall as a .308. Look through that box.
- **In the .22 box:** a .38 Special, a .45 and a .308.
- **It can still jam.** In one pour a .308 and a .357 wedged in the chute and stayed there. Of 96 earlier pours at the motor's 4 N m two jammed, before the last change to the boxes, which has nothing to do with it.
- **One pour went badly without a jam:** the crank turned back 58 times, it took 49 seconds, and five of its 14 cases went astray.
- **The .45 does worst:** three fell beside the boxes, two have to be poured in once more, one is in the .22 box.
- **A few fly out of the cup:** pinched at the edge of the hole, they spring away. How a real case behaves there nobody knows.

**This is a lower score than before.** Until December 2026 the test had its own list of case sizes, a little off the table: the bodies of the 9mm and .38 TPC 0.13 mm
thinner, of the .308 0.16 and of the .45 0.04, and the .22 0.03 mm longer. The same 32 pours with those gave 431 of 448, and none jammed; the hand turned the crank back 27 times, now 99.
So few cases and one jam can be chance: 58 of the 99 come from one pour. Nothing in the machine was changed for the new sizes.

**Every other test on this page was made with those earlier sizes**, and not run again: the 32 new pours below, the motor's, the blades' heights, the choices weighed, and all of the earlier versions.

**These could flatter it:** the design was picked on them, and on 64 more. So it got another 32 that nobody had looked at, at the motor's weaker 4 N m, and v6 got the same ones (both with the earlier sizes):

| 32 new pours, 448 cases | v6 | v7 |
|---|---|---|
| The right box | 407 (90.8 %) | **431 (96.2 %)** |
| A box to pour in once more | 6 | 6 |
| A wrong box | 10 | 10 |
| Beside the boxes | 1 | 1 |
| Left in the machine | 24, in 5 pours | **0** |
| Turned back | 142 times | 81 times |
| Everything is sorted after, half of the pours | 50 s | **26 s** |

**A helping hand is counted in.** When the crank stops twice in a row at the bar, the test takes that case out and drops it on the pile, as a person
would. It did so nine times in the 32 pours; with the earlier sizes three times, and three times in the new ones. A wedged tube it leaves as it is.

It can't tell:

- **Nesting.** Its cases are solid. A real .22 or 9mm can slide into the mouth of a larger empty case and travel with it.
- Dented, dirty or bulged cases, and plastic that flexes. Friction is assumed: 0.3 everywhere, also in the viewer's Friction, which reckons a bearing's drag from the weight that rests in it. What the hand or the motor presses aside at the crank's shaft isn't known. Where a case jams or is wedged its forces are far too high, 192 to 568 N at the most in each recorded pour: nothing in the test's machine bends, as plastic and brass would.
- How long fired .38 TPC cases really are.
- How well the gears run, how stiff the door is, and how long either lasts.
- How strong the motor you buy is.

## Files

| File | What it is |
|---|---|
| `generator/sorter.py` | the design: the shapes a case touches, all the numbers near its top |
| `generator/parts.py` | the printed parts made from them, with their joints; run alone, it checks sizes, overlaps and gears |
| `firmware/sorter/` | the motor's program, for an Arduino Nano; `drive.h` is its judgement, `firmware/test.cpp` tests that without one |
| `generator/build.py` | writes `models/v7/`, `live.json` and `config.json`, with the assembly steps and the hand-entered slicer estimates (`SLICED`) |
| `simulation/sorter_sim.py` | the physics test ([MuJoCo](https://mujoco.org)) |
| `simulation/record.py` | runs the 32 pours (about 15 minutes on four cores) and records the first four and every later one with a mistake into `pours/`: `<seed>.pour.gz`, and beside it `<seed>.rubs.gz`, what the cases touched and how hard, for the viewer's Friction (65 to 220 kB each, about 1.3 MB in all, fetched only for that). Before it writes a pour it reads both back and stops if they don't agree with the run: the same frames, and every touch no more than 1 mm off its case |
| `simulation/live.py` | the same model with a longer time step, for its Try it in the viewer (`live.json`). Because that step is coarse, its boxes have deeper floors and walls that are thicker towards the foot: a case used to fall into them and stick, pressed with thousands of times its weight. Seen from inside a box nothing changed; a case outside one can stop up to 5 mm short of the drawn wall. And its table has rolling resistance, 0.2 mm, assumed. Three faults are left, counted in 40 pours of 14 cases: a case squeezed at the mouth of the chute can shoot away faster than a real one could (7 cases over 3 m/s, up to 9 m/s; 3 before these changes); two cases that hit each other end to end can stick together, and Friction then shows far too much force between them (1 pour, 97.5 N); and a case can tremble in its box and never come to rest (2 pours). The test's score and its pours don't come from this model |
| `models/v7/*.stl` | the parts, as they print. Not in git: they are in the [release of v7](https://github.com/luizschaly/gun-3d-accessories/releases/tag/cartridge-sorter-v7), or the generator makes them |
| `models/v7/print-*.3mf` | the plates |
| `models/v7/_assembly/`, `*_route.stl` | for the viewer: the parts as they stand, and the way one case of each caliber took |

After a change to the design, the test or a case's size in `calibers.json`: `simulation/record.py`, then `generator/build.py`, then `tools/print_3mf.py`. `build.py` warns when the pours are
older than any of them.

## Next

1. Measure about ten fired 9mm and ten fired .38 TPC cases. If the shortest 9mm isn't at least 0.2 mm longer than the longest .38 TPC, a
   blade can't split them.
2. Print the small parts, the base, the posts and plates 1 and 2 of the wheel. That is enough to set the two fine blades and to turn 9mm and
   .38 TPC cases past them by hand: the finest fit of the machine, before the long prints.
3. Try the motor's program on a real motor, and set its `amps`.
4. A test with hollow cases, which can get stuck in one another.

<details markdown="1">
<summary markdown="1">

## Earlier versions

</summary>

### From v6 to v7

[v6](https://github.com/luizschaly/gun-3d-accessories/blob/3423f19/products/cartridge-sorter/README.md) turned at 8 a minute: any faster, and its tube jammed or its wheel missed.

| In the first 32 pours, those without a jam | v6 | v7 |
|---|---|---|
| The cup, the wheel, turns a minute | 8, 4 | **15, 6¼** |
| From one case into the chute to the next, on average | 2.1 s | **1.1 s** |
| Waits of more than 6 s | 7 of 403 | **1 of 403** |
| The longest wait | 11 s | **7.6 s** |
| The last case is in the chute after | 33 s | **17 s** |
| Everything is sorted after | 43 s | **23 s** |
| Right, of 448 | 433 | 431 |

Each step came from following in the test's log what went wrong:

- **The tube is 17 mm high all the way**, and under the hole its floor is raised. v6's jams were a 9mm or .38 TPC that stood up at the hole's lower end and locked there.
- **Twelve pockets instead of ten:** the wheel turns slower against the cup, and a case has more time to fall in. The last pair of gears now has 12 and 72 teeth.
- **The chamfers on the wheel's second plate:** as they were, a short case could lean 30° between the plates and stayed that way. Up to 28° a 9mm falls back onto its foot. Cases that stayed leaning went from 9 in 16 pours to none in 32.
- **A high wall on the 9mm box**, as on the .308 box: now and then the blade pinches the shortest 9mm, and it shoots out over a low one. That was 5 of 448 cases, now it falls into its own box.
- **Slower isn't better any more.** At 10, 11 and 12.5 turns the same 32 pours gave 412, 418 and 403 right, at 15 they gave 415.
- **18 turns** mixed far more: 87 to 90 of 112 right.

Tried and dropped, all against the two cases in one slot: a second bar on the way up (it jammed, 185 and 129 of 224), and the bar moved nearer the top (203, against 207 where it is).

### From v5 to v6

[v5](https://github.com/luizschaly/gun-3d-accessories/blob/c523c60/products/cartridge-sorter/README.md) let you wait for every case. Its log showed why: a case is
picked up at once, but then rides two thirds of a turn to the hole, 8 seconds, and four slots of ten came empty.

| In the first 32 pours, those without a jam | v5 | v6 |
|---|---|---|
| The cup, the wheel, turns a minute | 5, 5 | 8, 4 |
| From one case into the chute to the next, on average | 3.6 s | **2.1 s** |
| Waits of more than 6 s | 59 of 416 | **7 of 403** |
| The longest wait | 24 s | **11 s** |
| The last case is in the chute after | 56 s | **33 s** |
| Everything is sorted after | 64 s | **43 s** |
| Right, of 448 | 440 | 433 |

- **The wheel is what can't be hurried**, not the cup. With both faster, 207 of 224 went right at 9 turns. So the last pair of gears changed, from 16 and 40 teeth to 12 and 60: the cup turns faster,
  the wheel slower, and every pocket has its slot.
- v4 had tried such a wheel and it mixed the cases. That was with the tube that held them up.
- **10 and 12 turns** were faster still (35 and 29 s), but two pours and one pour of 16 jammed.
- **Other slots** (deeper, wider, a longer finger, a higher bar) and another slope: none fed faster without letting pairs through.
- **Against the jam:** a tube that narrows only at its very end jammed there instead. One that doesn't narrow at all never jammed, but its .45s landed leaning, and 31 of 224 cases went wrong.

### From v4 to v5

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

### From v3 to v4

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

Tried and dropped: a wheel at half the cup's speed (it mixed cases; v6 came back to it), a bar standing higher (it jammed far more), turning back four times as far after a second jam (two cases
then landed in one pocket).

### From v2 to v3

[v2](https://github.com/luizschaly/gun-3d-accessories/blob/859cbac/products/cartridge-sorter/README.md) lost two of its 768 cases beside the boxes: one flew over the
.308 box, one fell back under the landing. v3 has a high wall for the first and a ninth box for the second, and no case was lost in either
way in its test. The test itself now pours 48 cases instead of 24.

A **hopper** for bigger pours was tried and dropped. On legs in the cup it jammed the chute; hung in the cup it sent second cases along in about one slot of five or
more. The bare cup kept up with 96 cases as well as with 24.

Other shapes of the cup's slots were tried too, to stop a 9mm that lies in front of a .357 from coming down with it. None was better.

### From v1 to v2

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

</details>
