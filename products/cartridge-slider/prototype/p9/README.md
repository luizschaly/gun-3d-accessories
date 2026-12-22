# Prototype P9: boxes that stay put when you pull the drawer

Not the current design (that is v8) and **not printed**: every size and force is a calculation or an assumption.
`build.py` overrides parts of `generator/slider.py`, runs v8's checks and its own for all six calibers (`checks.json`) and
writes the 9mm Luger and .308 Winchester sleeves, the base and the key to `models/`. Drawers and fronts are v8's.

![The key, the base and how the key holds](p9.png)

A box slides onto its base, or onto the box below, from the front. So pulling its drawer pulls the box off again.

| Problem in v8 | Fix | Checked |
|---|---|---|
| Opening a full drawer pulls with about 4 to 7 N; a box leaves its base at 3.5 to 6.4 N | **Key**: a flat 8 × 1.5 mm key pushed in at the front, in the seam, presses a tongue in the box's floor 1 mm down into a pocket in the base. The tongue's square end holds the box | held; still 0.68 mm deep with the box lifted by the joint's whole play |
| The top box of a stack comes off the same way | The **same key**: every roof has the pocket | a keyed stack; both drawers open past the key; a mixed wall still slides together |
| A full .22 LR box on its base slides on the shelf at about 2 N | **Four recesses** for Ø10 × 3 mm stick-on rubber feet, and **two countersunk holes** for 4 mm screws under the box | on rubber (friction 0.8 assumed) a full box slides at 5.4 to 13 N; the weight stays 13.6 mm or more behind the front feet with the drawer open |
| The base's rails overhang its cut-out by 1.4 mm | The plate is wider under them | nothing overhangs |

**Use:** slide the box on until it clicks, push the key in under the front's right half until its two bumps click. Pull
the key by its tab (about 2.4 N; a nail or a loop of string through its hole) to take the box off.

**Still open**

- The key is a small loose part, and its tab sticks out 9 mm.
- The tongue stays bent while the key is in (0.37 % strain), so it may stay down a little afterwards and rub or catch in
  its pocket when the box slides off.
- The floor over the key's slot is 0.7 mm at the sill and 1 mm behind it; the roof under the pocket is 0.9 mm.
- The pocket's square front prints as a 1.1 mm overhang (the sleeve prints standing).
- How hard a pull it takes isn't known: the tongue buckles at about 170 N by calculation, so the front's hooks should fail first.
- A nearly empty half-height box can still slide on its rubber feet (2.5 N against about 3 N to open it): hold it, or use the screws.
- A v8 sleeve has no pocket or tongue, so the key needs P9 sleeves (and the P9 base). They still join v8 boxes in a wall.
- The foam strip's drag isn't in the opening forces: they may be higher.

**Print first:** two `<caliber>_test-sleeve.stl` (standing) and `key.stl`: join them, push the key in, pull.
