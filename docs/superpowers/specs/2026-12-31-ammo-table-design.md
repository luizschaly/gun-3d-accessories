# One table of ammo sizes: design (section 1 of 4)

Approved 2026-12-31. Sections 2 (generated inserts, drawers, pocket holders), 3 (Print it) and 4 (the sorter's new feed) get their own designs.

**Why.** A new box size or caliber should never need modelling by hand. So every generator, and the sorter, reads one table.

**Goal.** `calibers.json` is that table. It gains, for each caliber:

| Field | What | Starts at |
|---|---|---|
| `clearance.over_rim` | a tray's hole is so much wider than the rim, mm | 1.0 |
| `clearance.over_case` | a round hole for a round that stands nose down (drawers, pocket can) is so much wider than the case's base, mm | 0.7 |
| `fired_shorter` | how much shorter than `case_length` a fired case can be, mm | 0.48 for 9mm, 0.45 for .38 TPC, 0.3 for the others |

- The sorter's own copy of the case sizes goes; its simulation reads the table. It is run again and its score reported, better or worse.
- A build stops with a plain message, naming the caliber and the field, if a size is missing or impossible.
- Trays, drawers and cans come out identical to today's.

**Not in it.** Layouts set by hand for one caliber (the .45 drawer's rows, 19 rounds of .22 in a can): section 2 works them out. The sorter's blades and mechanism: section 4.
The foam pads' own fits stay with the foam. No change to the website's look.

**Constraints.** Every fit stays marked as unprinted. A bad pour is never left out. Work goes to the branch `claude/beautiful-dirac-82y0l2`.

**Approaches.** (1) Extend `calibers.json`: chosen, everything reads it already. (2) A second table for the new generators: the numbers would drift apart, as the sorter's did.
One clearance instead of two was dropped: a tray holds a round at its rim, a drawer and a can at its case, and one number would change today's fits.

**Left to the builder.** Where the check lives, and how the sorter gets what the table doesn't have (a case's weight).
