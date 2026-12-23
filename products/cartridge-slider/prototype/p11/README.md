# Prototype P11: the weak points fixed

![P11](p11.png)

Sixteen fixes from the list of v10's weak points, on v10's box. `build.py` overrides `../../generator/slider.py`, which is
unchanged. Every check of v10 passes on the new parts in all six calibers, and walls of four boxes build, hold and don't
overlap. **Nothing is printed**; forces and stresses are calculated.

## Every fix

| ID | Fix | What P11 does | Result |
|---|---|---|---|
| 1c | Deck-click test piece | `_test-deck-click-tray` and `-deck`: a 20 mm strip of both parts at full length, one bump at each end | 1 h 15, 12.9 g in 9mm |
| 1d | Looser clearances | every fit +0.05 mm; what clicks or catches grows with it, or it would let go | holds as before; side play between boxes 0.32 → 0.41 mm |
| 2a | Softer drawer click | the click arm 9 × 1.2 mm (was 10 × 1.4) | 2.7 → 1.6 N |
| 3a | Bumper at the stop | a TPU block, 4 × 9.3 × 1.65 mm, in a pocket in front of each stop bump; the solid stop stays behind it | touches at 126.8 mm open (solid stop 130.8) and gives about 1.4 mm |
| 3b | Thicker, wider hooks | 1.5 × 10 mm (was 1.2 × 8) | with 3c, 3.1 times the hook section |
| 3c | Four hooks | two more, 9 mm in from the drawer's sides | strain to click on 0.7 → 0.9 % |
| 4a | 1.35 mm sides | behind the pockets (was 0.9) | three lines |
| 4b | Smaller pockets | in the sides, about 9 × 14 mm (was 13 × 21) | the thickness is 4a's |
| 4c | PETG sleeve | with 7c; its springs are recalculated for PETG, which is less stiff | tougher; roof sag under 2 kg 1.0 → 1.7 mm |
| 5b | Softer side spring | 1.9 mm thick (was 2.2), and PETG | presses with 0.7 N (was 1.7); lets go at 2.7 N (was 6.4) |
| 6a | 3 mm .308 deck | the other calibers keep 2 mm | 30 → 13 MPa |
| 7b | EPDM or silicone sponge | same 6 × 3 mm size, channel 1.8 mm deep: 25 % squeeze (was 30) | see the drag below |
| 7c | Extra wall line | the sleeve with three perimeters | with 4c |
| 8a | Accept fixed boxes in a wall | no change: the joined sleeve stays the standard one | only the drawer comes out |
| 8b | Separate columns | a second sleeve, `_sleeve-column`, without the side rails, channels and spring | boxes touch, and each column comes apart alone |
| 12a | Key storage | a slot for the key in the base's right toe, and a 3.5 mm tether hole | the key sits 0.25 mm under the surface |

8a and 8b are opposites, so both sleeves are here: use one kind for a whole wall. A column has no neighbour to steady it: keep it
low or strap it to the wall.

## Cost

PrusaSlicer 2.7.2, 0.4 mm nozzle, 0.2 mm layers, no brim.

| | v10 | P11 | P11 column sleeve |
|---|---|---|---|
| 9mm sleeve | 12h13, 118.4 g PLA | 14h29, 130.8 g PETG | 14h08, 129.7 g |
| 9mm front | 1h14, 15.0 g | 1h20, 15.5 g | |
| 9mm box | 209.5 g | 222 g | 221 g |
| .308 sleeve | 15h49, 159.3 g PLA | 19h38, 185.8 g PETG | 18h41, 174.7 g |
| .308 deck | 0h51, 9.3 g | 1h10, 12.7 g | |
| .308 box | 300.3 g | 330 g | 319 g |

In PLA with two perimeters the P11 sleeves take 123.0 g (9mm) and 165.9 g (.308): the thicker sides cost 5 to 7 g, PETG and the
extra line 8 to 20 g.

## Known weak points

- **The seal strip drags.** A soft closed-cell EPDM sponge (ASTM D1056 grade 2C1) at 25 % squeeze would drag about 10 to 23 N over the
  first millimetres in a half-height box and 13 to 31 N in a full one, far more than the click's 1.6 N and the 4.7 N that hold a full .22 LR box on its feet. v10's
  foam drags too; how much isn't known. Buy the softest sponge, try it in the seal test cup (`_seal-test-cup`) first, and screw the base down or hold
  the box. Solid (not sponge) rubber is much too firm.
- **Sliding on the shelf**, strip left out: a full .22 LR box opens at 2.9 N and its feet hold 4.7 N (v10: 4 and 4.5). Nearly
  empty small boxes only break even: 1.9 against 2.0 N.
- **Boxes let go of each other more easily** (5b with 4c): 2.7 N beside, 1.0 N on top, less than a drawer's pull. In a wall, use
  the key under every box.
- **Looser fits rattle more.** 0.05 mm is a guess like the old ones: the calibration plate and the fit test decide it.
- **The bumpers are tiny** (0.07 g each) and need a flexible filament, softer is better, and a drop of glue. Their pocket leaves
  0.5 mm of the finger behind them. The drawer opens about 3 mm less.
- **The floor sags more** in PETG: up to 2.2 mm under the full .308 drawer if nothing were under the box (it stands on a base, a
  shelf or a box).
- **Not in the prototype:** the foam drawer and the viewer's animation.

## Print first

`_test-deck-click-tray` and `-deck` (PLA, two perimeters, 10 % gyroid), then `_fit-test-sleeve` (PETG, three perimeters, 10 %) with
`_fit-test-drawer` (PLA): 7 h and 64 g together in 9mm.
