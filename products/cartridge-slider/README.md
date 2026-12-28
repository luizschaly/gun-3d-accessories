# Cartridge slider

**[Open it in the 3D viewer](https://luizschaly.github.io/gun-3d-accessories/viewer.html#cartridge-slider)** ([how to use it](../../docs/viewer.md)) ·
**[Build it, step by step](https://luizschaly.github.io/gun-3d-accessories/viewer.html#cartridge-slider/build)** ·
[print files](https://github.com/luizschaly/gun-3d-accessories/releases/tag/cartridge-slider-v12)

A wall of frames with drawers for **9mm Luger, .45 ACP, .38 TPC, .38 Special, .357 Magnum, .22 LR and .308 Winchester**. A frame is
the same size outside for every caliber, so any frame stands on or beside any other. One kind takes two small drawers, the other a tall one. Flat pegs,
pushed in from the back, join the frames, and a base with two toes carries each column.

![A wall of two columns of two frames, their drawers with cards in the calibers' colours; one drawer is open](../../assets/site/wall.webp)

This is v12. **Nothing of it is printed yet**: every fit, force and clearance below is calculated or assumed. Print the tests first.
Parts of v11 don't fit v12's.

## What fits where

| Caliber | Drawer | Rounds in a drawer | Rounds in a frame | Room over the round | Can be lifted out at the stop |
|---|---|---|---|---|---|
| 9mm Luger | small | 50 | 100 | 4.5 mm | 35 of 50 |
| .45 ACP | small | 50 | 100 | 1.8 mm | 32 of 50 |
| .38 TPC (Taurus) | small | 50 | 100 | 4.5 mm | 35 of 50 |
| .22 Long Rifle | small | 100 | 200 | 8.8 mm | 70 of 100 |
| .38 Special | tall | 50 | 50 | 33.0 mm | 35 of 50 |
| .357 Magnum | tall | 50 | 50 | 32.0 mm | 35 of 50 |
| .308 Winchester | tall | 50 | 50 | 1.3 mm | 35 of 50 |

- **A frame** is 96.8 mm wide, 82.8 mm high and 175 mm deep. The two small drawers of a frame can hold different calibers.
- **An open drawer** stops 128 mm out. The back rows are then still in the frame: for those, take the drawer out.
- **Two kinds of drawer** fit the same bay: the standard one has a printed deck with hexagonal holes, the other [foam](#foam-drawer).

## Print it and build it

The viewer's [Build it](../../docs/viewer.md#build-it) page has the shopping list, the plates and the steps for your caliber. In short:

1. **Print the fit test**: `print-fit-test-frame.3mf` in PETG and `print-fit-test-tray.3mf` in PLA. It also takes a small head, which
   stays on the test piece for good, two bumpers of the drawers' plate, and 242 mm of the seal strip. It shows whether the head closes the
   bay all round, whether the drawer stops, whether both fingers let it out and how it clicks. **Test the stop with a firm
   pull**: a light one only gets to the soft bumpers.
2. **Print the peg test**, and keep the peg that gets tight with its end just inside the back: one dot is the narrow size, three the wide
   one. For the standard drawer, print the caliber's deck-click test too.
   For a [foam drawer](#foam-drawer), **cut the fit strip first**, on the same sheet as the pad: its holes go from 0.84 to 0.96 times the case base,
   and the one that grips best is yours.
3. **Print the frames, drawers and a base for each column.** Everything stands or lies on a 180 mm bed without supports.
4. **Cut the brims away** from the slots beside the two side fingers, from the slot mouths at a frame's back and from the channels under
   the base. A finger with brim left beside it can't move, and a peg or toe won't go in.
5. **Put a drawer together**: deck or foam, two bumpers, the strip round the head, the head on the tray, card, silica.
6. **Read [Standing and tipping](#standing-and-tipping), then decide**: the wall stands on rubber feet with toes, or is screwed down without either.
   - **With feet:** stick four under each base and one under each toe, slide the toes in, lay a link between two bases.
   - **With screws:** no feet, no toes. Lay the links in and screw the bases down at the wall's own place, before a frame covers the holes. Leave room
     for a hand behind it: the pegs go in from there.
7. **Set the empty frames** on the bases and on each other, a peg in every seam, the side seams too. Put covers on now, if you want them.
8. **Push the wall into place** while it is empty (a wall on feet: build it where you can reach its back).
9. **Push the drawers in, then fill them**, the lowest ones first and one at a time. Hold the frame with the
   other hand meanwhile. Don't lift or push a wall with rounds in it.

| Part | Plastic | Walls, infill |
|---|---|---|
| Frame | PETG | 3 perimeters, 10 % gyroid |
| Head, silica cassette, pegs | PETG | 3 perimeters, 15 % |
| Tray, hole deck, card, base, covers | PLA | 2 perimeters, 10 % |
| Toes | PLA | **100 % infill**: a column that is pulled stands on them alone |
| Stop bumpers | TPU 95A | 3 perimeters, 15 % |

The print files set all this and the brims, with layers of 0.2 mm on a 0.4 mm nozzle.

**To buy**, beside filament: self-adhesive closed-cell sponge strip 6 × 3 mm (EPDM or silicone), **the softest you can find**: about 242 mm for a small drawer
and 318 mm for a tall one; six stick-on rubber feet 10 mm across for each base; silica gel, about 8 g for a small drawer and 17 g for a tall
one; for foam drawers, closed-cell foam sheet 6.35 mm (1/4 in) thick.

### Time and filament

| A frame with its drawers | Standard | Foam | Standard, 0.6 mm nozzle |
|---|---|---|---|
| 9mm Luger | 46h21, 485 g | 42h15, 445 g | 25h01, 511 g |
| .45 ACP | 46h09, 476 g | 42h17, 442 g | 24h57, 498 g |
| .38 TPC (Taurus) | 46h19, 486 g | 42h13, 445 g | 24h59, 512 g |
| .22 Long Rifle | 48h35, 490 g | 42h09, 443 g | 26h23, 512 g |
| .38 Special | 36h13, 373 g | 34h19, 355 g | 19h30, 396 g |
| .357 Magnum | 36h19, 373 g | 34h24, 356 g | 19h33, 397 g |
| .308 Winchester | 37h43, 385 g | 35h42, 366 g | 20h25, 411 g |

PrusaSlicer 2.7.2 estimates, not timed prints. The longest single print is the frame for two small drawers: 25h01 and 257 g, or 13h11
with a 0.6 mm nozzle. Besides: 6h29 and 119 g for each base with its toes and link, 0h18 and 4.4 g for a peg, 2h57 and 46 g for a top
cover, 2h36 and 41 g for a side cover, and once 10h08 and 110 g for the fit test, 3h05 and 36 g for the peg test.

**That is more filament than we wanted.** Against the same rounds in [v11](https://github.com/luizschaly/gun-3d-accessories/tree/c33e203/products/cartridge-slider),
whose boxes locked into each other, a frame with small drawers takes 9 to 10 % more (the goal was 5 % at most) and one with a tall drawer 17 to 19 % more (the goal
was 10 %). Printing takes as long as before for small drawers, and 11 to 13 % longer for tall ones.

## Standing and tipping

An open drawer moves weight to the front, and a pull on a tight drawer pulls the whole column with it. So:

- **Open one drawer at a time.**
- **Hold the frame with your other hand, or screw the base down,** whenever a column stands by itself. It must be so for a column of one or two
  frames, which slides before its drawer opens, and for any column with a tall drawer on top, which can tip from two frames up.
- **Better: two full, equally high columns side by side, with a peg in every side slot.** By our sums they stand while a drawer is opened, up to
  four frames high, *with the softest strip*. With the firmest strip sold, a tall drawer on top can still tip them. A lower
  neighbour helps less: beside a column of one frame, four frames with a .38 Special drawer on top tip at 23 N, and the drawer opens at 21 N.
- **An empty wall tips more easily.** Hold it each time you open a drawer until it is full. Two pegged columns too: empty, they tip at 11 N, and a drawer opens at 15 to 19 N.
- **Always use the base with its toes,** unless you screw it down. A frame without them can tip forwards from the weight of its open drawers alone. A single
  frame needs its base too: without one, hold it for as long as a drawer is out, not only while you pull.
- **Above four frames our sums stop.** The viewer lets you plan eight; it can't tell you that they stand.

To screw a base down, leave its toes out and use its two holes for 4 mm countersunk screws.

What is behind it, from the build's checks (`checks.json`, the worst drawer in the top frame; 10 N is what lifting 1 kg takes):

| Full, with the softest strip | A drawer opens at | It tips at | It slides at |
|---|---|---|---|
| One column, small drawer on top, 1 / 2 / 3 / 4 frames | 16 N | 20 / 19 / 18 / 18 N | from 6 / 12 / 17 / 23 N |
| One column, tall drawer on top, 1 / 2 / 3 / 4 frames | 21 N | 22 / **19 / 19 / 18 N** | from 6 / 12 / 17 / 23 N |
| Two columns of four, pegged, small drawer on top | 16 to 18 N | 36 to 39 N | |
| Two columns of four, pegged, tall drawer on top | 21 to 22 N | 36 to 38 N | |

- With the **firmest** strip a drawer opens only at 31 to 33 N (small) or 40 to 42 N (tall). Then a single column always tips first, and so do two
  pegged ones with a tall drawer on top: they reach 0.90 to 0.92 of the pull it takes.
- With **another drawer already open**, a full column tips at 12 to 17 N; an **empty** one at 6 N, long before its drawer opens.
- **Nobody pulling**, a full column of four with every drawer open has its weight 23.6 mm behind the line it would tip over, 17.7 mm as
  the toes give a little. One frame without base and toes has 36 to 39 mm to spare with one drawer open and the other full of the
  same caliber (12.4 mm at worst: .45 ACP open over a light .22 LR foam drawer), but is 6.8 mm over the line when the
  other is empty, and 10 to 21 mm over it with every drawer open.
- We asked that a full column of four stands 1.3 times the strip's own drag. The .38 Special does it 1.33 times and the .357 Magnum 1.34 times:
  hardly more. The click and the drawer's weight come on top of that drag, which is why such a column tips before its drawer opens.
- **Suction** is not in these sums. A drawer that seals well pulls a vacuum over its first 8 mm: 23 to 52 N if no air came in at all. How much
  comes in, only a print can tell. Open a drawer slowly.

## What isn't printed yet, and where it is tight

Everything is untested. These are the points to look at first, each with what to do about it.

- **A printer that prints fat (0.1 mm too much).** The narrow peg still goes in, its end 0.4 mm inside the back; the cones between
  two frames keep about 0.05 mm of play. If no peg fits, change `PEG_STEP` in `generator/frame.py`. On a printer more than
  about 0.12 mm fat, pinching the fingers no longer frees the drawer.
- **A frame in the middle that sticks.** Frames stand side by side with no gap. Loosen the pegs of its neighbours, set it in,
  then push them tight again.
- **The click** should take 4.4 N. On a printer 0.1 mm thin it is 1 N, on one 0.1 mm fat 12 N, for the fingers' hinges get thicker too. Then a drawer
  is that much harder to open: hold the frame.
- **The head is on for good.** Its hooks can't be undone, so check the strip first. A small head goes on all at once, with about
  73 N. A tall one goes on **one long edge first**, then the other: 63 N each instead of 126 N together.
- **The bumpers** are pressed in; give a loose one a drop of glue. Use TPU 95A: it takes the whole knock of a full drawer pulled open at
  0.3 m/s, while 85A takes about a third and the hard stop gets the rest.
- **Side covers** are held forwards by friction alone, and none fits on a frame right above the top cover of a lower column.
- **The seal**: the strip is squeezed by 0.75 mm all round. How well it keeps damp out, and for how long, nobody has measured.
- **The foam** alone holds the rounds upright in a foam drawer. Whether it does, its fit strip has to show.
  The .38 TPC's case base (9.93 mm), which its pad's holes follow, is not a published figure: it is the 9mm Luger's, its parent case.
- **Don't lean on the hole deck.** Under a hand that presses with 20 N (2 kg) it is only 1.7 times as strong as needed for .38 Special and .357 Magnum,
  2.0 for .45 ACP, 2.4 for .308, 2.6 for 9mm and .38 TPC, 4.7 for .22 LR.
- **The other weak spots in the sums**: the wall behind a roof slot, with the base screwed down and the firmest strip, is 1.4 times as strong as needed,
  and 1.9 times with only the lowest side peg in; a toe with the firmest strip, 2.3 times. So peg every side slot. Every other place in the checks
  bears 3 times its load or more.

<details markdown="1">
<summary markdown="1">

## Why it is as it is

</summary>

**The frame.** One outside for all calibers makes any mix of drawers a flat wall on a plain grid. Two small bays with a shelf between them take the
height of one tall bay. Pockets round an X, 2.4 mm deep, save plastic on the outside; at least 0.8 mm of wall stays, and no hole goes
through one. It prints standing on its closed back, so the bays need no supports. A caliber that is too low for its bay leaves air over
the round (33 mm over a .38 Special): the price of one size.

**The joints.** Four low cones on the roof set the next frame in place, so it can't slide forwards. A peg, 65 mm long and 1 in 10
narrower on each side toward the front, pulls the two frames together as it goes in. Three widths make up for the printer. From the back no slot
shows in front, but the back has to be in reach to build a wall or to change it: the puller hooks into a peg's notches and
draws it out.

**The base.** It is 10 mm thick so that the channels for the toes fit in. The toes reach 46 mm out in front; their feet's front edge, the line
a column tips over, is 44 mm out. Links between bases go in before the frames: one fewer than there are columns.

**The drawer** is a light tray on the bay's floor, with 0.35 mm of play on each side. Its two side fingers carry everything that moves: a click when it is shut,
the bumpers and the hard stop when it is open, 1.5 mm after them. Pinch both fingers, which then stand 10 mm out of the frame, and the drawer comes out;
43 mm of it are still in the bay at the stop, so it doesn't drop. Pushing it back in needs no pinch.

**The head** closes the bay with a strip of sponge in a channel all round, which you can buy and change. You pull at its hood; the card
stands under that, where it can be read from the front and from a little above.

**The card** says the caliber in raised letters, and its pattern says the kind: hexagons for a hole deck, stripes for foam. It lifts out over two
bumps, so it can be changed for one in other colours. The print changes filament at 2.4 mm. **A light filament for the letters reads best, with a dark one for the
drawer** round it. On the .38 Special's yellow, white letters are hard to read (contrast 2.1 to 1): use dark ones there.

**The silica cassette** stands behind the head, between it and the rounds, with slots toward them. With the drawer open it lifts out by its ends, and is filled
under its lid.

**The hole deck** has the cartridge inserts' hexagonal holes, 1 mm over the rim. The rounds stand on the tray's floor, each in a low ring; the deck, 2 mm thick (3 mm
for the .308), rests on the posts and clicks in under
four bumps.

### Foam drawer

The same drawer, with a pad of closed-cell foam (polyethylene, XLPE, or EVA) 6.35 mm thick instead of the hole deck, and
5 to 10 % less filament for a frame. The rounds stand on the tray's floor; the pad lies loose on the posts and holds them upright.

Cut it along the sheet in real size, `<caliber>_foam-pad_6.35mm.svg`. Its holes are 0.90 times the case base.

</details>

<details markdown="1">
<summary markdown="1">

## Where it comes from

</summary>

The look, a wall of drawers in open frames with an X on their sides, was inspired by
[NODESTACK](https://thangs.com/designer/Smackmax/3d-model/NODESTACK%20-%20BASE%20PACK-1399749). This is a system of its own: none of that pack's files, renders or
dimensions are in this repository.

Up to v11 the slider was one box for each drawer, and the boxes locked into each other. Its
[design record, models and generators](https://github.com/luizschaly/gun-3d-accessories/tree/c33e203/products/cartridge-slider) are in the
repository's history.

</details>

<details markdown="1">
<summary markdown="1">

## Files

</summary>

| File | What it is |
|---|---|
| `generator/module.py` | the sizes everything else follows: walls, bays, the frame's outside, each part's plastic and print settings (`PRINTS`) |
| `generator/frame.py` | frames, pegs and puller, base, toes, link, covers, the peg test |
| `generator/drawer.py` | tray, hole deck, foam pad, head, card, silica cassette, bumpers, the fit test |
| `generator/checks*.py` | the checks: that everything fits and moves, how strong it is, when a wall tips |
| `generator/build.py` | writes `models/v12/` and `config.json`, with the assembly steps and the hand-entered slicer estimates (`SLICED`) |
| `models/v12/shared/` | the parts and plates that are the same for every caliber |
| `models/v12/<caliber>/` | trays, decks, cards, the foam's sheet and the deck-click test |
| `models/v12/checks.json` | what the checks found: the forces and margins above |

The STL files are not in git: they are in the [release of v12](https://github.com/luizschaly/gun-3d-accessories/releases/tag/cartridge-slider-v12), or the generator
makes them. After a change, `python3 tools/build_all.py` builds and checks everything.

</details>
