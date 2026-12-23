# Cartridge sorter (design, not built yet)

Pour a mixed handful of **fired, empty** cases into a hopper, turn a crank, and they drop into bins by caliber. Hand
powered, printed, for the six calibers in [`calibers.json`](../../calibers.json).

There are no models yet: this is the design and the physics test behind it. Nothing here has been printed.

> For empty cases only. Look through the pile for live rounds before pouring it in.

## How it works

1. **Hopper and step.** A single step, 110 mm wide and 13 mm deep, rises 50 mm through the bottom of the pile. It is
   just deep enough for one row lying down, so whatever sits on top of that row falls back.
2. **V trough.** The row rolls off the step into a 45° V. Nothing can lie crosswise in it, so the cases line up.
3. **Two rollers** (⌀24 mm) turn in the slot of the V, sloping 10°, their facing sides moving up. A shallow screw rib,
   left-handed on one and right-handed on the other, moves the cases out from under the hopper. Further down each roller
   gets thinner in sections, so the gap grows: 7.7, 10.4, 11.6, 12.8 mm. Each case falls where the gap first fits its rim.
   A .357 hangs by its rim until the third section.
4. **Length gate.** .45 and .308 have nearly the same diameter, so both fall in the last section. They land on a 20° ramp
   and roll sideways, like logs, across a 36 mm hole with a ledge at each end. A .45 (22.8 mm) can't reach both ledges
   and drops through; a .308 (51.2 mm) spans them and rolls on.

The crank turns the rollers directly (about 90 turns a minute); one gear pair (about 1 : 3.5) lifts the step.

| Bin | Gap | Case |
|---|---|---|
| 1 | 7.7 mm | .22 LR (rim 7.06) |
| 2 | 10.4 mm | 9mm (9.96) and .38 TPC (9.95) |
| 3 | 11.6 mm | .357 Magnum (11.18) |
| 4 | 12.8 mm, through the hole | .45 ACP (12.19) |
| 5 | 12.8 mm, over the hole | .308 (12.01) |

**9mm and .38 TPC share a bin.** They have the same rim and differ by about 0.85 mm in length, too little for this kind
of gate. A finer gate for that bin could be a later prototype.

## Rules the test turned up

Each of these stopped the machine when it was wrong:

- The step's shaft must never get narrower on the way up, and should widen early (11° over the first 18 mm). A full row
  otherwise wedges between the end walls.
- The step's outer face must be flush, with no lip or notch, or a case hooks under it on the way down.
- The step should be pushed through a spring, so a trapped case stalls it instead of being crushed.
- The hopper stays level; only the rollers slope. Otherwise cases pile up standing against one wall.
- The V runs the full length. Where it narrowed into a lane, two cases side by side blocked it.
- Smooth rollers leave a slanted .45 spinning in place; the rib frees it.
- The gate's ramp is sensitive: too close under the rollers traps an upright .45, a longer fall makes it jump the hole.

## What the test says, and doesn't

[`simulation/sorter_sim.py`](simulation/sorter_sim.py) pours 30 cases (five of each caliber) and follows each one into a bin.
Eight pours that were not used for tuning:

| Right bin | Wrong bin | Stuck | Time per pour |
|---|---|---|---|
| 226 of 240 (94%) | 8 | 6 | 27–36 s |

Seven of the eight wrong ones are .45 and .308 swapped at the length gate, the weakest part.

It can't tell:

- **Nesting.** Its cases are solid. A real .22 or 9mm can slide into the mouth of a larger empty case and travel with it.
- Dented, dirty or bulged cases, and plastic that flexes. Friction is assumed (0.3).
- Whether printed rollers are straight enough. The gaps differ by about 1 mm, and the .22 to .357 gaps clear the rims by
  0.4–0.6 mm.

## Ideas that were dropped

- **Hand-cranked drum** of barred rings with widening gaps. At best 17 of 24 cases right: tumbling cases skip rings, and
  short ones wander past their gap.
- **Swinging blade** hopper feeder. Hardly moves near its pivot, where the pile gathers.
- **Two steps** instead of one tall one: more places to jam, and it stalled in the test.
- **Low roof over a window in the rollers** to split .45 from .308. Its margins were about 1 mm; every .308 fell in.
- **Stacked sieves**, as sold and shared online: simple, but they clog beyond a handful and don't separate .45 from .308.

## Next

1. A test piece: a short pair of rollers with all four gaps and the length gate, turned by hand. It answers the two
   questions the simulation can't.
2. Then the hopper and step, the gears and crank, and the bins.
