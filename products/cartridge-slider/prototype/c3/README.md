# C3: one joint on all four faces, drawers that open from the front

**9mm Luger. In progress: nothing printed yet.** Built by
[`generator/build_c3.py`](../../generator/build_c3.py); geometry checks in [`checks.json`](checks.json).

In a wall of boxes, nothing at a box's sides can be reached. C3 changes the v6 box in two ways and keeps everything
else: the module size, the hole block, the floor rails, the sealing front with its foam strip, and the silica bay.

1. **One stacking joint on every face.** It is the same in all five models.
2. **Five drawers that hold shut and open from the front only**, A to E.

## The joint

A low dovetail with the same profile everywhere: 1.3 mm tall, 4.5 mm at the neck, 6.5 mm at the tip, and 0.2 mm
clearance all round. That leaves 0.8 mm of undercut per side.

- **Rails** stand on the roof (two, a quarter of the module in from each side) and on the right side.
- **Channels** to match are cut into the floor and the left side.
- Each channel is closed at the front by a 45° end and open at the back.
- Each rail is two 30 mm pieces with 45° ends. Everything runs along the box, so the sleeve still prints standing on its
  closed end with no overhangs.

A box slides on from the front, onto the box below and the box to its left at once, and stops with the fronts in line.

| | v6 | C3 |
|---|---|---|
| Joins | top/bottom: ribs in grooves; sides: a 2.5 mm rail into a channel block | the same dovetail on all four faces |
| Holds a box on top | sideways and along the box; it lifts off | sideways, up and back; it slides off forward |
| Width | 91.855 + 3.5 block = the 95.355 module | 95.355 body, sides flat and touching |
| Side joint height | 8.5 mm | middle of each half-height step: 19.68, and 59.03 on a full-height box |
| Sleeve, 9mm (sliced) | 13h43, 131.7 g | 13h15, 136.8 g |

Checked by geometry:

- A 2 × 2 wall, and a full-height block with two half-height boxes beside it, have no overlap.
- Each box slides on from the front without touching anything.
- Once on, a box is held when moved 0.5 mm sideways, up, down or back, and is free to move forward.
- The floor under the channels is 1.3 mm.

**Taking a wall apart.** A box can't come forward while another box sits on it or to its right, so a wall comes apart
from the top right. C4 found that nothing holds the first box of a wall (bottom left) back: stand a wall against a
shelf's back.

## The five drawers

v6 holds its drawer shut with two arms in the drawer's sides, which click into dimples in the sleeve walls. C3 has
nothing at the sides. All five keep the v6 sealing front and its finger pull.

| | Holds shut | Opens by | Measured or estimated | Print (box, sliced) |
|---|---|---|---|---|
| **A · Centre click** | a 10 × 1.4 mm spring arm on the front; its bump clicks into a groove across the roof | the finger pull | flexes 0.3 mm, 0.31 % strain; about 4.5 N to pull out of the groove (estimate); rubs 14.3 mm | 23h42, 251.9 g |
| **B · Snap lock** | A, plus a tooth that drops into a hole in a sill under the face | lift the strip's free end 1.75 mm with a thumbnail, then the pull | tooth 4 × 1.1 mm behind a 1.0 mm lip; strip strain 0.54 % | 23h42, 252.4 g |
| **C · Stay-open** | A | the pull; stops at full extension with 8 of 10 rows out | stops with about 12 N (estimate); tips 0.6° there instead of A's 9.8° | 24h23, 254.2 g |
| **D · Front service** | A | the pull; the silica cassette comes out on the drawer's back | cassette 79.05 mm wide, 7.4 g of silica (v6: 8.0) | 23h45, 253.0 g + cassette 1h17, 8.9 g PETG |
| **E · Wide pull** | A | a 61.7 mm finger pull (v6: 30 mm) | hooks moved 9 mm from the drawer's sides | 23h44, 251.2 g |

All five build on **A**. The front's arm runs under the skirt's top wall, rises 45° behind it and reaches over the
drawer's plate through a slot. Its bump sits in a 45° groove across the roof, just behind the plate.

- The arm is on the front, which prints face down, so it prints standing.
- The groove is a recess inside the seal, so the box stays closed.
- Geometry check: shut, the bump touches nothing; pulled 0.5 mm, it presses into the roof.

**B** adds a sill: the sleeve's floor carried forward under the face, which also makes the box's front flat.

- A spring strip is cut into the face's bottom edge. Every cut is in front of the skirt's bottom wall, so the seal stays
  closed.
- Its tooth drops into a hole in the sill. The tooth's back is 45°, so the sill's edge lifts it when you shut the drawer,
  and it latches by itself.
- Lift the strip's free end to open. The strip slot leaves 1.9 mm for the 1.75 mm that lifting takes.
- Use it where boxes are carried with their drawers in.

**C** puts a full-height wall at the drawer's back, 0.3 mm under the roof.

- Two bridge springs on the wall's top carry 45° ridges that run free in roof grooves.
- The grooves end in a 45° ramp. The drawer stops there and the wall keeps it level.
- Pull harder (about 12 N, an estimate) to take the drawer out. The springs then rub the roof for the last 29 mm.
- Without that wall, an open drawer in a wall tips forward until its rounds touch the roof: 9.8°, with the front about
  28 mm low. C tips 0.6°, about 1.7 mm. Both found by tipping the rigid drawer with its rounds in the model.

**D** carries the drawer's side walls on behind it as two arms that hold a narrower cassette. A rib down each of the
cassette's ends sits in a slot in each arm, open at the top.

- Inside the sleeve the cassette can rise only 0.5 mm, and 12.9 mm of each rib stays in its slot, so it can't come off.
- Pull the drawer all the way out and lift the cassette straight off.
- The bay's side dimples are gone.

**E** moves the front's hooks to its ends. That makes room for a finger pull twice as wide: four fingers instead of two.

## Recommendation

**C** fixes a real problem in a wall: without it, a fully open drawer hangs on its rounds against the roof. **D** is the
other change a wall needs, because the silica can be changed without moving the box.

Both work on the drawer's back and fit together. With both, you pull past C's stop to change the silica. A combined C +
D (with A's click) is the candidate for the product. B and E are options: B for boxes that get carried, E for heavy
drawers.

## Files

| File | What |
|---|---|
| `_shared/9mm-luger_c3_sleeve.stl` | A and E's sleeve, standing on its closed end as it prints |
| `_shared/9mm-luger_c3_drawer.stl` | A and B's drawer (slot in the plate for the click arm) |
| `_shared/9mm-luger_c3_front.stl` | A, C and D's sealing front, face down (foam strip as v6) |
| `9mm-luger/b-snap-lock/` | B's sleeve (with the sill) and front (with the strip) |
| `9mm-luger/c-stay-open/` | C's sleeve (stop grooves) and drawer (rear wall and springs) |
| `9mm-luger/d-front-service/` | D's sleeve (no dimples), drawer (carrier arms), cassette and lid (PETG) |
| `9mm-luger/e-wide-pull/` | E's drawer (hook slots moved) and front (wide pull) |

The silica cassette for A, B, C and E is v6's. Slicer settings: PrusaSlicer 2.7.2, 0.4 mm nozzle, 0.2 mm layers, 3
perimeters, 15 % gyroid, PLA (the cassette PETG).

## Limitations

Every force above is an estimate: PLA's stiffness (an assumed 3.5 GPa) and the friction (0.3) are assumptions. Print a
coupon of the joint, then one box, before a wall.

- **Joint.** The 0.8 mm undercut holds a wall together, but it isn't for pulling hard apart.
- **v6 compatibility.** C3 boxes don't join v6 boxes, and v6's stack base and end covers don't fit them.
- **B.** The tooth's front face prints as a 1.1 mm overhang. The lip in front of it is 1.0 mm. Lifting the strip with a
  thumbnail is untested.
- **C.** Its springs strain about 1 % at full flex, the most of any spring here.
- **Caliber.** Only 9mm Luger, a half-height box.
