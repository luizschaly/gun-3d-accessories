# C4: lock and front service on one box, in both box heights

**9mm Luger and .308 Winchester. In progress: nothing printed yet.** Built by
[`generator/build_c4.py`](../../generator/build_c4.py) from the parts in `build_c3.py`; geometry checks in
[`checks.json`](checks.json).

C4 puts two C3 drawers on one box:

- **C3-B's snap lock.** A spring strip in the face's bottom edge drops its tooth into a hole in a sill under the face.
- **C3-D's front service.** Two arms behind the drawer carry the silica cassette. It comes out with the drawer and
  lifts off.

The box itself is C3's: the same dovetail on all four faces, and the sealing front with A's centre click. No dimension
is new. C4 builds the box in a half-height caliber and a full-height one, and checks their side rails against each
other with real boxes.

## The box

| | 9mm Luger | .308 Winchester |
|---|---|---|
| Module | 95.355 × 39.35 mm (half height) | 95.355 × 78.7 mm (full height) |
| Side rails (from the box's floor) | 1, at 19.68 mm | 2, at 19.68 and 59.03 mm |
| Silica | 7.4 g in a 79.05 mm cassette (v6: 8.0 g) | 16.7 g, full height (v6: 18.3 g) |
| Open drawer tips (rigid, until it touches the roof) | 0.7° with the cassette, 5.9° without | 0.7° with the cassette, 3.7° without |
| Lock | tooth 4 × 1.1 mm behind a 1.0 mm lip; lift the strip's end 1.75 mm (slot 1.9) | the same |
| Click | about 4.5 N to pull out of the groove (estimate) | the same |
| Box, sliced (PLA) | 23h48, 253.5 g: sleeve 13h16, 137.4 g; drawer 9h16, 101.6 g; front 1h16, 14.5 g | 37h02, 403.8 g: sleeve 17h36, 188.9 g; drawer 17h28, 189.7 g; front 1h58, 25.2 g |
| Cassette and lid, sliced (PETG) | 1h17, 8.9 g | 2h20, 18.7 g |
| v6, sliced the same way | sleeve 13h43, 131.7 g; drawer 9h17, 100.7 g | sleeve 17h04, 170.1 g; drawer 17h25, 188.5 g |

The 9mm drawer, front and cassette are C3-D's drawer, C3-B's front and C3-D's cassette, unchanged. Only the sleeve is
new: C3-B's sill and lock hole, without the dimples that held the v6 cassette.

**A result of combining them.** Shut, the cassette sits 0.5 mm under the roof. With the drawer open, it holds the
drawer's back down the way C3-C's rear wall does: 0.7° of tip instead of 5.9°. Unlike C3-C, there is no stop, so the
drawer still comes all the way out to change the silica.

## Half-height and full-height boxes in one wall

The side rails sit in the middle of each half-height step of the module. A half-height box has one rail, 19.68 mm up.
A full-height box has two, at 19.68 and 59.03 mm. So a full-height box takes two half-height boxes stacked beside it,
on either side.

C3 checked this only against a synthetic full-height block. C4 checks walls of real boxes, each with its sealing front
on:

| Wall | Boxes, in the order they go on |
|---|---|
| Mixed | .308 · 9mm beside it · 9mm on that (beside the .308's upper rail) · 9mm on the .308 · 9mm on that · .308 on the two 9mm boxes, beside the two on the left |
| 9mm 2 × 2 | four 9mm boxes |
| .308 2 × 2 | four .308 boxes |

Checked by geometry, in every wall:

- No two boxes overlap.
- Each box slides on from the front, over its whole travel, without touching the boxes already there.
- With all boxes on, each one moved 0.5 mm right, left, up, down or back hits another: at least 2.1 mm³ of overlap.
- Only the last box on (top right) can come forward.

**Finding: the first box is the anchor.** Every box is held back against the boxes below it and to its left. Nothing
holds the first box (bottom left), though: its channels are open at the back. Pushing its drawer shut hard could push
it out of the back of the wall. This was already true of C3 but went unchecked there. Stand the wall against a
shelf's back. Every box's closed end is flush, so the shelf stops them all.

**The other calibers.** Every current caliber is one of these two heights:

- half height: 9mm, .45 ACP, .38 TPC, .22 LR;
- full height: .357 Magnum, .308.

All six boxes are the same length. The joint depends only on a box's height and length, so the outsides of the other
four calibers match these two. Only 9mm and .308 are built in C4.

## Opening, from the front only

1. **Unlock.** Lift the lock strip's free end with a thumbnail under its chamfered corner.
2. **Open.** Pull by the finger pull: the centre click lets go. Let go of the strip; the drawer comes out with the
   cassette on its back.
3. **Change the silica.** Keep pulling until the drawer is all the way out, then lift the cassette straight up off its
   arms. Inside the sleeve it can't lift out of its slots: 0.5 mm to the roof, 12.9 mm of rib in the slot (9mm), 29.5 mm
   (.308).
4. **Shut.** Push the drawer home. The sill's edge lifts the tooth on its 45° back, and the tooth drops into the hole as
   the face meets the sleeve: clicked and locked.

The viewer has both steps as animations ("Unlock, open, change the silica") and a mixed wall being built
("Building a mixed wall").

## Verified and assumed

Verified, by geometry on the models (see `checks.json`):

- the fits: overlaps, slide-on clearance, what holds each box in a wall;
- the lock and the click engage;
- the cassette is held by the drawer and lifts off;
- the drawer and its front come out through the mouth;
- the droop angles;
- the module sizes.

Assumed or estimated:

- the joint's 0.2 mm clearance;
- the spring dimensions;
- every force (PLA at an assumed 3.5 GPa, friction 0.3).

Times and grams are PrusaSlicer 2.7.2 estimates (0.4 mm nozzle, 0.2 mm layers, 3 perimeters, 15 % gyroid). The model's
"weight" figures are for solid parts.

## Limitations

- Nothing has been printed. Print a joint coupon and one box before a wall.
- The first box of a wall has to stand against something at its back (above).
- A wall comes apart from the top right.
- The drawer has to come all the way out for the cassette to come off.
- B's tooth face is a 1.1 mm overhang when the front prints face down. Lifting the strip with a thumbnail is untested.
- The .308 sleeve is 19 g heavier than v6's (its 5.5 mm left wall is solid) and takes 32 minutes longer.
- PrusaSlicer warns about the stability of the fronts, the .308 drawer and the tall .308 cassette: print them a little
  slower.
