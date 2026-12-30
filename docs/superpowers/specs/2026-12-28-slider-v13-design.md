# Cartridge slider v13: a wall you can take a piece of

![Two mock-ups of the design: a wall with knob fronts and the same wall with pull fronts](2026-12-28-slider-v13.webp)

Mock-ups in rough sizes, not the finished parts. Nothing of v13 is modelled, sliced or printed yet.

## What and why

A wall of cartridge drawers that feels like a finished product, stays at its wall, and gives up a stack that can be carried off by a handle.

Decided by the owner:

1. **Six things to add:** a wall tie, a quarter-turn knob, clips from the front, full-extension runners, a carry handle, and a removable divider in place of the frame that is
   divided for good.
2. **Mostly at a wall,** and "don't underestimate the carrying around part".
3. **The look "Colour fronts":** the whole front in the caliber's colour, black frames, light knob bars and handle. It borrows a little from USSA's VAULT: flat fronts, a round knob, a chunky handle.
4. **A second front, by preference:** the one of v12, with a hood to pull and no knob.
5. **The functional pieces work the way VAULT's do,** in shapes and sizes of our own.

Everything else here is a proposal, approved with this document. The ones worth a look are in [Calls made](#calls-made).

## Goals

- A drawer runs smoothly and comes out far enough to reach all 50 rounds.
- Building, changing and taking apart a wall never needs a hand behind it.
- Two full frames can be carried by one handle, with the drawers staying shut.
- One kind of frame. With the divider it holds two small drawers, without it a tall one.
- Any drawer fits any place of its height, with either front, in either half of a divided frame.
- Prints without supports on a 180 × 180 × 180 mm printer.

**Not goals:** a lock against people (the knob holds a drawer shut, nothing more); fitting VAULT, NODESTACK or v12 parts; carrying more than two frames; other calibers; an airtight divider.

**Would make it a failure:** files, pictures or measurements of another maker's product in this repository; a drawer that falls out of its runners; a stack that comes apart in the hand; a column that
tips as one drawer is opened the way the README says; figures nobody sliced; saying that something was printed when it wasn't.

## Constraints

- The project's rules (`CLAUDE.md`): only the current version is kept, generated files come from the generator, every fit counts as unprinted, storage only.
- 50 rounds in a drawer (.22 LR: 100), silica in each, at least 7.4 g (small) and 16.7 g (tall).
- The same seven calibers, hole block (79.65 × 143.24 mm), hole deck and foam pad as v12.
- To buy: only seal, foam, silica and rubber feet as before, and two screws for each wall tie. No bearings, bolts or steel slides.
- Python and manifold3d, as now.

## The parts

Sizes are targets that may move by 2 mm; the ones in **bold** are limits.

| Part | How many | Size, mm | Material, colour | What it does |
|---|---|---|---|---|
| Frame | one file | 108 × 90 × 175, **at most 176 tall as it prints** | PETG, black | Closed back, one bay, 98.8 × 80.8 |
| Divider | one per frame with small drawers | 9.2 high in front, a plate about 2 thick behind | PETG, black | Makes two bays of 35.8 with the same mouth |
| Runner | two per drawer, one shape | about 160 long, 18 high, 4 to 5 thick | PETG, light | The middle part of each telescoping pair |
| Tray | per caliber and kind | 87.3 wide between the runners | PLA, dark grey | As v12's, with a rail on each side and no walls high at the back |
| Knob front | small and tall, each with hexagons and with stripes | covers its half (or all) of the frame's front, 0.4 in from each edge; 11 thick | PETG, the caliber's colour | Closes, seals and locks |
| Knob, its bars and what drives them | per knob front | knob about 23 (small) and 28 (tall) across | PETG, black with a light bar | A quarter turn moves two bolts |
| Pull front | small and tall | v12's head, widened to the new bay | PETG, the caliber's colour | Hood to pull; no lock |
| Card | per caliber and front | narrow for the knob front, wide for the pull front | PLA, black with white letters | Says what is inside |
| Silica cassette, hole deck, foam pad | as v12 | as v12 | as v12 | Unchanged where the new tray lets them be |
| Front clip | two per seam above each other, one per seam side by side | about 18 × 26, **at most 1.6 deep into each frame's edge** | PETG, light | Locks frames together from the front |
| Base with two feet | one per column | 108 × 175 × about 12 | PLA, light; feet 100 % infill | The feet slide out 46 mm in front, or in under the base |
| Top cover | plain, or for the handle | 108 × 175, about 7; about 9 under its handle | PLA, black; the handle's one PETG | Ends a column; takes the wall tie |
| Handle | one per stack to carry | 128 × 51 × 26, opening **at least 95 × 32** | PETG, light, printed lying on its side | |
| Wall tie: bracket and pin | one per column | 50 × 37 | PETG, light | Holds the column's top to the wall |

Side covers go: with no slots in the sides there is nothing to cover. The outside of a frame is black with five fine lines along each side.

### Frame and divider

- Walls about 4.6 mm. It prints standing on its closed back, so everything inside that runs along its depth prints without supports.
- **The mouth.** The first 12 mm behind the front edge are plain and flat all round, 98.8 wide, with a lead-in of at most 0.8 mm. There both kinds of seal work.
- **Behind the mouth** each side carries undercut channels for the runners, at two heights: for the lower and for the upper small drawer. A tall drawer uses the lower pair. The space they
  take, 5.75 mm on each side, is why the frame is 11 mm wider than v12's.
- **The divider** slides into a groove in each side, from the front, and clicks. It carries nothing: the upper drawer hangs in the frame's own channels. Its front bar is as thick as two frame walls, so
  each small drawer has the same mouth as every other and the fronts make an even grid: 45 mm for a small one, 90 mm for a tall one.
- A person changes it by taking the drawers out, then a press on its two catches, by hand from the front. It fits closely but isn't airtight, so the two small drawers of a frame may share a little air. Each has its own silica.

### Runners

- **Printed, telescoping:** channel in the frame, runner, rail on the tray. Undercut at 45 degrees, so nothing lifts or falls sideways.
- **First stop at about 128 mm,** as today. A drawer pulled open always ends there, softly.
- **Fully out at about 184 mm,** after a deliberate release on both sides, within reach of two fingers just in front of the frame. So far out, the last row stands about 15 mm in front of the frame, clear of the 11 mm that the shut
  front above it stands out. Under a knob, which stands out further, a round is drawn a little forward as it is lifted.
- **Out of the frame** takes a second release at the full stop. Neither release works by pulling harder.
- Fully out, the parts still overlap **at least 60 mm** on each joint. First sum, for the .308 (1.4 kg) and a hand pressing with 20 N on the front: about 60 N on a runner's ends and 12 MPa in a
  plain bar 4 × 18 mm, a quarter of what PETG bears. Its undercuts leave less than a plain bar, so the real section is worked out again.
- The drawer hangs in its runners, so nothing drags on the floor. With all play taken up, a full drawer may sag at most 2 mm at its first stop and 4 mm fully out (first sums: 0.9 and 2.6 mm).
  Trays with lower sides than the rail get higher ones there.
- Pushed in from any place, a drawer goes home without a release.

### Knob front

- Flat, 11 mm in front of the frame, corners rounded. Card at the left, knob in the middle (on a tall one below), the pattern at the right, cut in: **hexagons for a hole deck, stripes for foam**, as on v12's cards.
- **A quarter turn:** bar lying is locked, bar upright is free. The knob drives two bars behind the front; their ends reach back past the tray's sides and move outwards about 2.5 mm, each behind the front end of the runners' channels, which is the ledge that holds it.
  So no pocket weakens the frame's wall. The tray's front corners may be cut back to make room. The ledges slope, so the last of the turn pulls the front in and squeezes the seal by about 1 mm. The knob rests in both ends by itself.
- **Its seal** is a 3 mm round cord of closed-cell silicone sponge in a groove on the front's back, pressed on the frame's edge. It doesn't rub as the drawer slides. The flat it presses on is **at least 2 mm wide everywhere**, beside the clips too.
- Turned by thumb and finger, with less than 0.4 N m.
- With the knob free, a light click holds the drawer from rolling open.
- If the bolts are out while the drawer is pushed in, nothing breaks: they fit through the mouth, meet the ledges and stop it.

### Pull front

- v12's head in the wider bay: hood, wide card with letters and pattern, the 6 × 3 mm sponge strip round it. It stands inside the frame, so the black edge and the clips' ends show round it.
- The same tray, runners, stops and frame. A click holds it shut, 4.4 N as today.
- The strip rubs over the first millimetres. First sums say 10 N small and 14 N tall with the softest strip, on v12's sizes, so the click and strip together would hold a full drawer even with its front straight down, but only 1.3 times over. That is
  enough to carry a stack upright, not to swing it.

Both fronts join the tray by the same hooks, for good, as today. Which one is chosen as a person prints; one wall can have both.

### Clips from the front

- Four undercut tabs on every roof and base, slots under every frame and cover. A frame is set down about 16 mm too far forward and pushed back: it hooks in, tightens, and lines up with the one below within 0.5 mm.
- **Two clips** go into the seam from the front and stop it from sliding out again. They take the pull of a drawer; the tabs take the lift.
- **Side by side,** one clip in each seam holds two neighbours' fronts together, bases too (v12's link goes). Nothing else joins columns, so one can be drawn forward out of the wall once its own side clips and pin are out.
- Clips come out by hand or with a flat screwdriver, without breaking. Knob fronts cover them when shut; with pull fronts their ends show.

### Wall tie

- A bracket screwed to the wall with **two 4 mm screws**, in slots that allow 6 mm up and down. A tongue on it lies over the top cover, and a pin drops through both, by hand from above.
- It bridges 5 to 30 mm between frame and wall, for a skirting board.
- It must hold **100 N** forwards. By the sums, four frames with every drawer fully out need 21 N there by their weight, and 58 N with a firm pull of 40 N on a stuck drawer.
- Which screw and plug the wall takes depends on the wall. The README says so, and says to pull at the column before filling it.

### Carrying

- Pull the pin, take the side clips out, draw the stack forward, push the feet in, lift. The handle runs from front to back over the middle of the weight (83 to 92 mm behind the front for full mixes, by their calibers; its middle is at 91 mm), so a full stack hangs within 5 degrees of level.
- **At most two frames.** v12's parts weigh 2.3 to 5.2 kg for two full frames; the check allows 7 kg.
- Handle, cover, tabs and clips bear **200 N**, about three times that, along the layers wherever they are pulled.
- The handle's tabs slide into its cover and are locked by a clip that can't work loose while it is lifted. The plain cover changes for the handle's without taking the column down.
- The feet click in both places. The stack is put down first, then the feet are drawn out, before any drawer is opened.
- Rounds can't leave a shut drawer. A foam drawer rattles less than one with a hole deck.

### Standing and tipping

Sums with v13's parts, on its feet, in the worst mix there is (`checks_wall.py`, `free`; nothing is printed yet). A mix may have empty frames and half-empty drawers. The millimetres are what the weight alone has to spare; the
newtons, how light a pull forward at an open drawer tips it. What less than 5 N tips is "barely", never "stands":

| Free-standing on its feet | One drawer, first stop | One drawer, fully out | Every drawer, first stop | Every drawer, fully out |
|---|---|---|---|---|
| One frame | barely: 25 mm, 4.0 N | **tips** (13 mm over) | barely: 15 mm, 3.0 N | **tips** (26 mm over) |
| Two frames | barely: 39 mm, 3.8 N | barely: 5 mm, 0.6 N | barely: 8 mm, 1.4 N | **tips** (34 mm over) |
| Three frames | barely: 48 mm, 3.6 N | barely: 16 mm, 1.5 N | barely: 4 mm, 0.7 N | **tips** (38 mm over) |
| Four frames | barely: 54 mm, 3.6 N | barely: 25 mm, 1.9 N | barely: 1 mm, 0.1 N | **tips** (42 mm over) |

At the first stop none of them tips by weight alone. So the rules the README gives:

- **At a wall:** every column is tied. Then any drawer may be fully out.
- **Free, as after carrying:** feet out, one drawer at a time, to its first stop only, however many frames.
- Runners and the knob's seal take away most of the pull that tips a column in v12. The pull front keeps its strip's drag.

## What it will cost

More than v12, which already took more filament than wanted. By volume I expect **about a third more** for a full frame: v12 takes 485 g for two 9mm drawers and 385 g for a .308. The wider frame, runners, divider and knob all add. That is an
estimate; the slicer decides. If it comes out over 40 % more, the ribs, walls and divider are lightened first, and the README gives the real figure either way. The pull front is the cheaper one.

## Test prints

Printed before anything big, in place of v12's:

1. **Mouth test:** the front of a small bay with both fronts, seal, bolts and card.
2. **Runner test:** a short piece of channel, runner and tray rail, with both stops.
3. **Clip test:** two corners of frames with tabs, slot and clip.

The calibration plate gets pieces of 2 and 3 in place of the drawer slide and the pegs. The deck-click test stays.

## What the generator checks

As v12's, plus: a drawer moves over its whole way in both frames' places and stops at both stops; the overlap at full extension; the runner's stress and sag; the bolts' path with the knob turning, and that no bolt touches when it is free; the cord's flat all round, with clips in; that a
frame hooks in and then can't move 0.5 mm in any direction; that a column slides out between two neighbours; tab, clip, cover and handle at 200 N; the tie at 100 N; the tipping table above, with real weights; the front straight down for both
fronts; that small drawers fit both halves; that everything fits a 180 mm bed.

## The website

- Product `cartridge-slider`, version v13, variants `insert` and `foam` as now. Old links and walls keep opening: a v12 frame becomes a frame with or without a divider, with knob fronts.
- **Front: Knob or Pull** is a choice beside the variant, on the Editor, Build it and Try it; in the Playground each drawer has its own. It is in the address, knob being the default, and the print list, plates and steps follow it.
- **Editor and home page** open with the knob front. The knob turns before a drawer moves; a drawer shows its two stops.
- **Build it:** drawer (tray, front with seal, knob or hood, card, silica), base, frames with clips, tie, runners and drawers, rounds. Then a short part on carrying.
- **Playground:** divider in or out is chosen by adding small or tall drawers. Switches for tie (on) and handle (up to two frames). The verdict follows [Standing and tipping](#standing-and-tipping), tied and free.
- **Try it and Stress** use the new joints; the tie holds a column's top in both.
- New pictures, design notes, manual and release.

## Approaches

**The look:** quiet grey (closest to VAULT), dark with the X (v12's frames, coloured knob), or **colour fronts (chosen)**.

**The runners:**

1. **Printed runners in a wider frame (picked).** Keeps 50 rounds, nothing to buy. 11 mm wider, and the wear is unknown until printed.
2. Steel ball-bearing slides. Smoother and stronger, but about 13 mm on each side, a cost for every drawer, and lengths that don't match.
3. Printed runners in v12's width. Room for 40 rounds in a drawer. That breaks the 50.

**The seal behind the knob:** a cord on the frame's edge (picked) lets the drawer slide freely. Keeping only v12's strip round the head would need no new flat, but it rubs, and the knob would gain nothing.

**The divider:** a bar as thick as two walls (picked) makes all small drawers alike, for 7 mm more height a frame. A thin one saves that, but needs different fronts for the upper and the lower drawer.

## Calls made

1. **Sizes:** 108 × 90 mm a frame, against 96.8 × 82.8. No v12 part fits.
2. **A drawer comes fully out in two steps,** since a small free-standing stack can tip.
3. **A tall drawer is its own print.** Two small ones don't join into one; the divider changes the frame.
4. **Two frames at most on a handle.**
5. **The two small drawers of a frame may share a little air.**
6. **The knob front is the default** on the website.
7. **The front is on its tray for good,** as today. Changing your mind means printing a tray too.
8. **About a third more filament** is accepted for what it adds.
9. **Order of work:** test pieces first (mouth, runner, clip), because they decide whether the idea holds; then frame and base, drawer and both fronts, tie and handle; the website last. The work doesn't wait for a print, but a print of the tests can still change sizes.

## Settled after a review

A second reader looked for sizes that don't fit together. Three didn't, and were settled as proposals: a drawer comes out 184 mm instead of 172, or the front above would cover its last row; the runners are 18 mm high instead of 14, against
sagging; the bolts move 2.5 mm instead of 4 and hold behind the channels, so they need no pocket in the wall.

## Left to the builder

The exact profile of channel, runner and rail; how the stops and releases are made (v12's side fingers may stay, above the rail); the knob's drive; the tabs' taper; ribs, chamfers and the knob's shape, drawn from scratch in the mock-ups'
spirit; whether the bumpers stay; the label's size on the narrow card (all calibers alike, two lines allowed); how the code is divided; the wording of steps; how the address says the front.

## As it was built

Written on 2026-12-30, when v13 was drawn, checked and sliced. Nothing of it is printed. Where this part differs from what is above, this part is what was built; the figures are in the
[design notes](../../../products/cartridge-slider/README.md) and in `checks.json`.

- **Frame:** the back is 2.0 mm thick, for the drawers need the length; the other walls are as above. The gap under a tray is 0.7 mm. Five fine lines run along each side in place of ribs.
- **Runners:** each has a flat zigzag spring behind it, printed in the runner's own plastic, that softens both stops. So no rubbery filament and no bumpers. The first stop is on the runner: a light click holds that out until the drawer is home, so a drawer pulled from shut
  always stops at 128 mm. A release pressed too early skips that stop until the drawer has been shut once.
- **Sag:** 1.5 to 1.7 mm at the first stop and 2.9 to 3.9 mm fully out by the generator's sum, within the limits above. Stress in the viewer finds the bending part 32 to 36 % larger, so the design notes say up to 4.5 mm. From a printer 0.1 mm thin it is about 2 mm more.
- **Knob front:** the bolts have tracks in a cam behind them. The names on the cards stand on one line, in the site's own typeface. A thumb's hollow in the bar shows which way it stands.
- **Divider:** a piece of the fronts' cord stands in each end of its bar. By the sums about 1 g of water a year gets past it.
- **Clips** are 29 mm long, and there is none between two bases: the lowest frames are clipped, and they stand on the bases' tabs. Two columns shouldn't be pulled apart with more than 2 to 3 kg.
- **Feet** print on a plate of their own.
- **Handle:** its middle is 91 mm behind the front. Its cover is thicker right under it, 9 mm. A lock from below holds the two together.
- **Wall tie:** it bridges 5 to 30 mm in steps of 5, with one pin through two prongs.
- **Carrying** goes in another order. The clips at the side come out first, while the column is still tied, for a shut knob front covers them and two drawers have to be open for it. Then the drawers are shut and locked, the pin is pulled and the
  column drawn forward, the covers are changed, and the feet go in last, before the lift. The feet come out again before anything else.
- **Weights** for two full frames: 2.7 to 5.8 kg.
- **Standing and tipping:** reckoned again with the slicer's grams. The figures in the table above move by about 1 mm and 0.1 N, and no verdict changes.
- **Filament:** 678 g for two 9mm drawers and 521 g for a .308, with knob fronts and brims: 40 and 35 % more than v12. Small foam frames take 43 to 44 % more, and all frames with pull fronts 27 to 33 % more.
