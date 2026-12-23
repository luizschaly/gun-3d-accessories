# Prototype P10: less plastic

![P10 against v9](p10.png)

The v9 box with less plastic in its sleeve, standard drawer and base. The outside, the wall joint, the key, the front, the
cassette, the drawer stop and every clearance are v9's, so P10 and v9 parts can be mixed. `build.py` overrides
`../../generator/slider.py`, which is unchanged. **Nothing is printed.**

## Result

PrusaSlicer 2.7.2, 0.4 mm nozzle, 0.2 mm layers, no brim. v9 and P10 went through the same slicer, v9 with its own profile
(three perimeters, 15 % gyroid), P10 with two perimeters, 10 % gyroid and 4 top / 3 bottom layers.

| Caliber | Sleeve, v9 → P10 | Drawer, v9 → P10 (tray + deck) | Both | Less |
|---|---|---|---|---|
| 9mm Luger | 137.3 → 118.4 g | 105.6 → 67.2 g | 242.9 → 185.6 g | 24 % |
| .45 ACP | 137.3 → 118.4 g | 106.6 → 62.1 g | 243.9 → 180.5 g | 26 % |
| .38 TPC | 137.3 → 118.4 g | 105.6 → 67.2 g | 242.9 → 185.6 g | 24 % |
| .357 Magnum | 191.8 → 159.3 g | 151.4 → 86.1 g | 343.2 → 245.4 g | 28 % |
| .22 LR | 137.3 → 118.4 g | 126.8 → 69.0 g | 264.1 → 187.4 g | 29 % |
| .308 Winchester | 191.8 → 159.3 g | 200.3 → 96.3 g | 392.1 → 255.6 g | 35 % |

The sleeves were sliced in 9mm and .308; the others of the same height differ only in their label. Print time of both: 9mm
24 h 46 min → 21 h 14 min, .308 36 h 47 min → 28 h 05 min. The base goes from 32.6 to 23.4 g. The front, cassette and lid
(about 23 g in 9mm) are unchanged and not in the table.

The new profile alone, on v9's shapes, gives the 9mm sleeve 128.9 g and drawer 81.2 g, the .308's 173.1 and 154.4 g. On the
foam drawer it gives 47.3 instead of 54.1 g (9mm) and 80.2 instead of 93.7 g (.308).

## What changed

- **Drawer:** the foam drawer's light tray instead of a deep block of holes. Low rings (0.9 × 2.5 mm) on the floor keep the case
  bases in place; a 2 mm printed deck with the holes rests on 15 to 18 posts and clicks in under four bumps.
- **Sleeve:** pockets in the walls' inner faces between 4 mm ribs, only where the joint, lock, grooves, key and label aren't
  near. Behind them the roof is 1.35 mm, the floor 1.6 mm and the sides 0.9 mm thick. The drawer still slides on flat lanes.
- **Base:** four more cut-outs.
- **Tried and dropped:** a tube round each hole, joined by webs. The 9mm drawer came out heavier than v9's (108 g) and took 6 h
  longer: the block prints mostly hollow already, and every new wall is two or three lines more.

## Strength

Calculated on the sections as printed (walls solid, infill by its density squared), PLA at 3500 MPa; PLA breaks at about 50 MPa.
All checks of v9 and of the key pass for all six calibers. Full numbers: `checks.json`.

| | Stiffness against v9 | Worst stress | Worst sag |
|---|---|---|---|
| Drawer, full and open at the stop | 14 % (.22 LR) to 39 % (.308) | 3.1 MPa | 0.5 mm |
| Roof with 2 kg on its middle | 50 % | 5.6 MPa | 1.0 mm |
| Floor under the full drawer | the same | 3.4 MPa | 1.2 mm |
| Sleeve, lengthways | 74 to 77 % | – | – |
| Deck, a 2 kg push between two posts | – | 30 MPa (.308), 7 to 19 MPa (others) | 0.3 mm |

So it is less stiff than v9 but far from breaking, except the .308 deck, whose webs are 1.8 mm wide: don't press on it hard.
Tipping: on its base the full open box keeps its weight 14.9 mm or more behind the toes (v9: 16.6 mm).

## Known weak points

- One more part to print and click in per box, and the deck's bumps are untested.
- The deck sits 1 mm lower than v9's top, so the rounds are guided 1 mm less. The outer holes are open at the deck's edge; the
  tray's wall closes them.
- The sides are two lines thick behind the pockets: a hard knock could crack one, and a gap in a line could let air through
  (the box has a sealed front).
- The pockets and thin walls are meant for a 0.4 mm nozzle; a 0.6 mm nozzle isn't checked.
- Two perimeters also weaken the springs that are part of these prints (stop fingers, key tongue, seat lock) where they are
  thicker than two lines. v9's spring figures assume them solid. Print the fit test with the same profile first.
