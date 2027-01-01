# Custom sizes: inserts, drawers and pocket holders (section 2 of 4)

Status: the models and counts are replaced by [a second design](2027-01-02-custom-from-current-models-design.md). Approved 2027-01-01, with one addition by the owner: drawers of different calibers match in size (below). Section 1 (one table of ammo sizes) is done; sections 3 (Print it) and 4 (the sorter's new feed) get their own designs.

## Why
Today every product has one size. People have boxes, shelves and counts of their own. They should type what they have and get a model that prints, without anyone drawing it.

## Goal
Ammo type and a size or a count go in; a correct, printable model comes out, shown in 3D while they type, with no change by hand. It works for every caliber in `calibers.json`, and for one added later.

**Not in it:** a changed look or model of the ready-made products; the turning knob, seals, silica, foam, handle, feet and wall ties on custom drawers; several layers of rounds;
trays split for a small printer; custom models in the printing list; grams and print times (only a slicer knows those).

**It has failed if** it hands out a model that can't be printed or a count that isn't true, or says nothing when something doesn't fit.

## What people see
A new page, **Custom size**, beside Editor and Playground in the viewer, for the inserts, the slider and the pocket can (the sorter has none). It uses what the viewer has: the card, the line-up of calibers, number fields, segmented choices, the 3D view, View and Section.

```
┌─ Custom size ───────────────────┐
│ 100 rounds of 9mm Luger         │  ← the result, large
│ Up to 133 would fit this box.   │
│                                 │
│ [ line-up of the 7 calibers ]   │
│ Box inside, width   [  90 ] mm  │
│ Box inside, depth   [ 255 ] mm  │
│ Multiple of         [  50 ]     │
│                                 │
│ Insert 89 × 254 × 15 mm         │
│ Needs a bed of 254 × 89 mm      │
│ Not test-printed yet.           │
│ [ Download STL ]                │
└─────────────────────────────────┘
```

(The figures are from a first sum, to show the idea.)

- **Inserts:** ammo type, box inside width and depth, multiple of (50).
- **Drawers:** ammo type; a choice **By count** (rounds) or **By size** (the frame's outside width, depth and height); multiple of (50).
- **Pocket:** ammo type, rounds (12).
- The model follows the inputs without a button. While a new one is worked out, the old one stays. The address holds the inputs, so a link opens the same model.
- **Download STL:** one ZIP with a file for each part, lying as it prints, and a short text: what was entered, how many of each part, settings, and that the fits are unprinted.
- It is fast: a usual size is there within half a second. The largest, 2,950 rounds of .22, takes longer: measured 4.4 s in Node, about 5 s in the page.

## Rules for the count
- **By size (inserts, drawers):** the most rounds found in even rows, or in two blocks of them (the room cut once, each side with rows of its own) where that holds more; then down to the multiple. The page also says how many would fit without it. Nothing proves that it is the most there can be.
- **Drawers by count:** the count is rounded up to the multiple, and the page says so: "120 isn't a multiple of 50, so this drawer holds 150." The frame takes as little space as it can with even rows, seen from above; of the
  shapes within 5 % of that it takes the squarest. The printer doesn't change it, so a link gives everybody the same drawer. A drawer for a few rounds is no smaller than its rails, stop and clips need, and the page says so.
- **Pocket:** exactly the count.
- Places that the multiple leaves over are not drawn. The holes spread evenly, so walls get thicker, and the block stays in the middle.

## Drawers that match
Drawers of several calibers should stack, so they share one outside size.
- Until somebody sets a size nobody leads: each caliber opens by count with its own usual 50, and the address names no size. The first caliber changed by hand or downloaded leads, whichever it is; so does the first in a link that names sizes.
- The leader's size, set by size or by count, becomes the size of every other caliber's frame. Each then holds as many of its own rounds as fit, by the same multiple;
  where not even one multiple fits, as many as fit, and the page says so: no caliber is left without a drawer because it follows.
- A caliber whose size or count is changed by hand keeps its own from then on. Nothing sets it back: not a change to the shared size, nor another caliber. Its change doesn't touch the others either.
- A change to the first caliber's size goes on to all that still follow it.
- A round too long for the shared height gets the same width and depth and the least height it needs, and the page says so: that frame still stacks on the others, but doesn't clip beside them.
- The page says which it is: "Same size as your 9mm Luger drawer: they stack." or "Its own size." with **Match the others** to go back, only when it is pressed.
- A link holds the shared size and every caliber's own.

## Messages
Every field says at once what is wrong, in place. With an impossible input there is no model and no download.

| When | It says |
|---|---|
| Empty, text, zero, negative, a fraction of a round | "Enter a width in mm." / "Enter a whole number of rounds." |
| Outside the limits | "Between 10 and 500 mm." Box and frame: 10 to 500 mm each way; rounds: 1 to 500; multiple: 1 to 500 |
| Not one round fits | "Not one .308 Winchester fits: the box has to be at least N × N mm." |
| Fewer fit than the multiple | "Only 36 fit, and you asked for multiples of 50. Use a multiple of 36 or less, or a larger box." |
| A frame too low for the round, or too small for its rails, stop and clips | "A .308 Winchester needs a frame at least N mm high.", or wide, or deep. The stop is never left out |
| Too many for a pocket | "N is the most .308 Winchester that still fits a pocket." |
| Larger than the printer's bed | A warning, not a refusal: "Needs a bed of 254 × 199 mm. Your A1 mini has 180 × 180." Each part counts as it lies when it prints, its height too: a frame prints standing, so its depth is its height The printer is the one chosen in the printing list; without one only the size needed is said |
| The browser can't do it | "Couldn't work it out." and Try again |

## The three models
All take clearances and sizes from `calibers.json`. None needs supports. Least wall between holes and to an edge: 1.6 mm. Least wall anywhere: 0.8 mm (two lines of a 0.4 mm nozzle). Every overhang is 45° or steeper, or a bridge of at most 12 mm.

**Insert.** One piece, 0.5 mm smaller than the box on each side. Rounds stand heads down in six-sided holes as in today's trays: rim plus `over_rim`, 45 % of the round deep (30 mm at most), a 1.6 mm floor with an opening under each round. The caliber's name
is cut into the top where there is room, else into an end face; if neither has room, it is left out and the page says so. Finger notches in two sides only when they cost no rounds. For today's box it holds at least as many as today's tray.

**Drawer.** A frame, a drawer and two clips.
- *Drawer:* rounds stand nose down in round holes (case plus `over_case`), one piece with its front. The front has a hood to pull, and the caliber's name.
- *Frame:* open at the front, closed at the back; it prints standing on its back. Ledges in its sides carry the drawer's rails, which run its whole depth.
- *Stop:* the drawer stops by itself with at least a third of its depth still in the frame. Two springy tongues, pressed in, let it out.
- *Clips:* a groove in each outside face takes a printed clip, which joins it to another: above or below one of the same width and depth, beside one of the same height and depth. They don't fit the ready-made frames.
- *Size:* the outside is the frame's with its front closed; the hood stands out 10 mm more, and the page says so. By size, spare height stays empty above the rounds.
- *Weight:* the page says what the rounds weigh (`round_g`), that no load was tested, and to hold the frame while the drawer is out: a single one tips.

**Pocket holder.** A flat box with rounded corners and a cap that slips over it and holds with two small bumps in a groove. Rounds stand nose down in rows. Of the shapes hardly thicker (2 mm) than the flattest it is the smallest, and at most 110 × 75 mm seen from above; that is what "fits a pocket" means here.
It is new and simpler than the round can, whose turning lid only works out for the 12 and 19 rounds it was drawn for.

## How it is built
**Approaches.** (1) *A new generator in the browser, with Manifold, the library the Editor already loads:* chosen. It is live, needs no server, and can be tested over many sizes. The cost is a second design beside the ready-made ones. (2) *Today's Python generators, made to take any size, run in the browser:* one design,
but a large download, no ready browser build of its 3D library, and a slider tuned to 108 × 175 × 90 mm throughout. (3) *Sizes made in advance:* out, since any input has to work.

- **One step from inputs to parts.** The sums (what fits, where the holes are, which message) are apart from the shapes, and both apart from the page. They run in Node too, so tests use the very code people get. The shapes are made in a worker, so typing never waits.
- **Sizes** come from `calibers.json` itself, fetched by the page. No caliber is named in the code, and no caliber has a rule of its own.
- **Letters:** the outlines that the Python generators use, written once to a small file.
- The page checks every model before it offers it: closed, one piece per part, inside the size it says.

## How we know it works
A test in Node, for every caliber, over a grid of sizes, counts and multiples, the limits, and a few hundred random inputs:
- the count is a multiple, its holes are really there, and no hole is nearer than 1.6 mm to another or to an edge;
- a round stands in each hole without touching the plastic beside it, a neighbour or the cap; the drawer runs in and out of its frame without touching, as far as its stop;
- each part is closed, in one piece, within its stated size, lies flat on the bed and has no overhang beyond the rule above;
- impossible inputs give the right message and no model; for the least sizes named in a message, that size works and 1 mm less doesn't;
- frames of all calibers at a shared size join by their clips, above and beside; a caliber changed by hand keeps its size whatever is changed after it;
- an eighth, made-up caliber works without a change in code.

Also: the search for the count is held against today's tray. The website test gets the new page: typing, links, messages, download, phone size. Each kind is sliced once if a slicer can be had here. **No test replaces a print:** the fits, the stop's tongues, the clips and the cap's bumps stay marked as unprinted until somebody prints them.

Two leftovers from section 1 are done on the way: the table's tests no longer pin today's clearances, and `tools/ammo.py` also checks names and colours. The sorter says plainly that it has no station for an eighth caliber.

## Left to the builder
File names and the split into files; the shape of the hood, tongues, grooves and bumps within the rules above; how the search for the best layout works; the exact wording of messages, in the site's voice; how the worker drops outdated requests.
