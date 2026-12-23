# Cartridge sorter (v1, a design, not built yet)

Pour a mixed handful of **fired, empty** cases into a hopper, turn a crank, and they drop into bins by caliber. Hand
powered, printed, for the six calibers in [`calibers.json`](../../calibers.json).

**[Watch it sort](https://luizschaly.github.io/gun-3d-accessories/viewer.html#cartridge-sorter)**: the viewer plays the eight scored
pours of the physics test, misses included.

Nothing here has been printed, and there is nothing to print yet. The STL files in `models/` are pictures for the viewer:
the shapes the test runs on, without the gears, crank and frame, which are still to be designed.

> For empty cases only. Look through the pile for live rounds before pouring it in.

## How it works

1. **Hopper and step.** A single step, 110 mm wide and 13 mm deep, rises 50 mm through the bottom of the pile. It is
   just deep enough for one row lying down, so whatever sits on top of that row falls back.
2. **V trough.** The row rolls off the step into a 45° V. Nothing can lie crosswise in it, so the cases line up.
3. **Two rollers** (⌀24 mm) turn in the slot of the V, sloping 10°, their facing sides moving up. A shallow screw rib,
   left-handed on one and right-handed on the other, moves the cases out from under the hopper. Further down each roller
   gets thinner in sections, so the gap grows: 7.7, 10.4, 11.6, 12.8 mm. Each case falls where the gap first fits its rim.
   A .357 hangs by its rim until the third section.
4. **Height wheel, for 9mm and .38 TPC.** Both fall through the second section, nose first, within a few millimetres of
   the same spot. A narrow chute catches them there and stands them in a tube over a slowly turning wheel with ten
   pockets. Each case rides on a flat fixed floor under a **fixed bar 18.5 mm above it**. A 9mm is taller, so the bar,
   which spirals outwards, pushes it off the open edge. A .38 TPC passes under and drops through a hole further round.
5. **Slot and fingers, for .45 and .308.** Both fall in the last section. Under it is an open slot, 28.5 mm long. A .45
   (22.8 mm) drops through; a .308 (51.2 mm) lies across it until two fingers, on the same cam as the step, push it
   sideways into its own bin. A thin strip 10 mm above the roller axes keeps long cases flat on the way.

The crank turns the rollers directly (about 90 turns a minute). Gears drive the step (about 1 : 3.5), the fingers (twice
per lift) and the wheel (about 1 : 12).

| Bin | Gap | Then | Case |
|---|---|---|---|
| 1 | 7.7 mm | | .22 LR (rim 7.06) |
| 2 | 10.4 mm | under the 18.5 mm bar | .38 TPC (rim 9.95, length 18.30) |
| 3 | 10.4 mm | pushed out by the bar | 9mm (rim 9.96, length 19.15) |
| 4 | 11.6 mm | | .357 Magnum (rim 11.18) |
| 5 | 12.8 mm | through the slot | .45 ACP (rim 12.19) |
| 6 | 12.8 mm | across the slot | .308 (rim 12.01) |

### Telling 9mm from .38 TPC

Rim and body are the same; only the length differs, by 0.85 mm on paper. Fired cases vary, and
[one shooter's fired 9mm](https://smith-wessonforum.com/reloading/492674-case-trim-length.html) measured 0.735–0.745 in
(18.67–18.92 mm), so the real gap may be under 0.4 mm. The test uses 18.67–19.15 mm for 9mm and 17.85–18.30 mm for .38 TPC;
the lower .38 TPC figure is a guess, and nobody has measured fired ones for this project.

- In a separate test of the wheel alone, with the bar set at different heights (one pour of 28 cases each), every case was
  right from **18.36 to 18.66 mm**. At 18.28 and 18.75 mm the longest .38 TPC and the shortest 9mm started to go wrong.
- So the bar needs a **screw adjustment**: that ±0.15 mm is about what a printer misses by. Set it with a 9mm and a
  .38 TPC case in hand.
- Standing up is what makes it work. The case sits flat on its base or mouth, so its height is its length, either way up.

## Rules the test turned up

Each of these stopped the machine when it was wrong:

- The step's shaft must never get narrower on the way up, and should widen early (11° over the first 18 mm). A full row
  otherwise wedges between the end walls.
- The step's outer face must be flush, with no lip or notch, or a case hooks under it on the way down.
- The step should be pushed through a spring, so a trapped case stalls it instead of being crushed.
- The hopper stays level; only the rollers slope. Otherwise cases pile up standing against one wall.
- The V runs the full length. Where it narrowed into a lane, two cases side by side blocked it.
- Smooth rollers leave a slanted .45 spinning in place under the hopper; the rib frees it.
- Cases leave the rollers nose first and spinning. Catch them right under the rollers, with an upright wall on the uphill
  side, or they roll past upright.
- The chute's downhill wall must start below a .357 hanging by its rim, and the chute must stay narrower than a case is
  long, or one lies across it.
- The wheel turns under a tube that is always feeding, so a case can be half in a pocket when it moves on. The tube's wall
  on that side is a sprung flap (about 1 N) that gives way. It needs a hard stop: if it touches a waiting case, it holds it.
  Too weak (0.2 N), and the wheel drags standing cases out through it.
- The pushing side of each pocket leans 6° inwards, so only the bar can move a case outwards.
- The strip over the rollers is thin and plain. A front plate or a sloped entry blocks two cases side by side.
- The end wall behind the slot stands 52.5 mm from the last roller step: any further and a .308 slips off the near ledge.

## What the test says, and doesn't

[`simulation/sorter_sim.py`](simulation/sorter_sim.py) pours 30 cases and follows each one into a bin. On pours that were not
used for tuning (seeds 700–707 and 710–713):

| Pour | Right bin | Wrong bin or thrown clear | Not sorted | Time per pour |
|---|---|---|---|---|
| All six calibers, eight pours | 204 of 240 (85%) | 18 | 18 | 44–85 s |
| Only 9mm and .38 TPC, four pours | 103 of 120 (86%) | 12 | 5 | 58–85 s |

**9mm against .38 TPC:** over both rows, 169 reached the right bin and 1 the other's. The other
losses are not in the gauge: cases flicked out of the hopper, passing over the chute into the .357 bin, or never leaving.

Still weak:

- **The step flicks cases out of the hopper.** Seven of the 240 cases in the mixed pours left this way, and they were all
  the cases thrown clear in those pours. A case caught beside the rising step holds it up while the spring behind the step
  builds up force; when it slips free, it flies over the hopper wall. (This page first blamed the height wheel. Following
  the recorded cases showed otherwise. The two-caliber pours were not traced.) A lid, or a softer spring, is the next
  thing to try.
- Seven .308s ended up with the .45s.
- Two of the eight mixed pours blocked at the strip, with .45s side by side.
- The last one or two cases often stay standing at the bottom of the hopper.

**Correction.** An earlier version of this page claimed 94% for five bins. That test used MuJoCo's default friction, which
grips too much along the rollers. With the more accurate setting that version blocked in the last section, where a .308 dropped
nose first onto its ramp. The strip, slot and fingers replaced that ramp.

It can't tell:

- **Nesting.** Its cases are solid. A real .22 or 9mm can slide into the mouth of a larger empty case and travel with it.
- Dented, dirty or bulged cases, and plastic that flexes. Friction is assumed (0.3).
- How long fired .38 TPC cases really are, which decides where the bar goes and how much room it has.
- Whether printed rollers are straight enough. The gaps differ by about 1 mm, and the .22 to .357 gaps clear the rims by
  0.4–0.6 mm.

## The recording

`simulation/record.py` runs those eight pours again and writes `pours/*.pour.gz`, 25 frames a second. The test follows a
case only until it leaves the machine, so the chutes and trays below are a second, simpler run that starts from where and how
fast each case left. They are there to show the result; they are not part of the design yet, and don't change a score.
`generator/build.py` then writes the display models and `config.json`, and warns when the test has changed since the
recording.

## Ideas that were dropped

- **Hand-cranked drum** of barred rings with widening gaps. At best 17 of 24 cases right: tumbling cases skip rings, and
  short ones wander past their gap.
- **Swinging blade** hopper feeder. Hardly moves near its pivot, where the pile gathers.
- **Two steps** instead of one tall one: more places to jam, and it stalled in the test.
- **For .45 and .308:** a low roof over a window in the rollers (every .308 fell in); a sloping ramp where cases roll over a
  hole (they twist, or jam nose first); a second height wheel (a .308 can't swing upright into its tube); a waist in the
  rollers that only a long case can cross (its front sags below the far side).
- **For 9mm and .38 TPC:** a gutter and bend to stand the cases up (they brace across the bend). Falling straight down does
  it for free.
- **Stacked sieves**, as sold and shared online: simple, but they clog beyond a handful and don't separate .45 from .308.

## Next

1. Measure a few fired .38 TPC and 9mm cases. If the shortest 9mm isn't at least 0.3 mm longer than the longest .38 TPC, the
   wheel can't split them reliably.
2. A test piece: the height wheel with its screw-set bar, tube and flap, turned by hand. It is the finest fit in the machine.
3. A short pair of rollers with all four gaps, then the slot and fingers, the hopper and step, the gears and crank, the bins.
