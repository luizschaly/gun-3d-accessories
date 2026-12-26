# Cartridge slider v12: frames with drawers

![A sketch of the design](2026-12-26-slider-frames.webp)

A sketch, not the finished parts. Its shapes and sizes were drawn for this document and sliced once, to see that the idea holds.

## What and why

The owner uploaded a pack of 3D files (NODESTACK, Base Pack, by Smackmax) and asked for the slider to be **fully redesigned** after it. They want from it: the looks, how
one module connects to the next, how it works, the colours and the textures. What stays: **a multiple of 50 rounds in each box, and silica inside it.**

Decided by the owner:

1. **Our own system in the same style.** Nothing has to fit real NODESTACK parts, so the sizes are ours.
2. **One frame, two drawers** ([Approaches](#approaches)).

Everything else here is a proposal the owner approves with this document. The calls worth a look are listed in [Calls made](#calls-made).

## Goals

- Put beside NODESTACK, it looks like its cousin: a dark ribbed frame, grey drawers with a sloped hood, a textured colour card.
- Every frame has the same outside, so a wall is a plain grid, and any drawer can be next to any other.
- Closed and dry: each drawer has its own closed bay, its own seal and its own silica.
- About v11's plastic and time per round: a target, not a gate. Aim for at most 5 % more plastic for the small calibers and 10 % for the tall ones, and no longer to print, counted as in
  [the table below](#what-it-costs-from-the-sketch). If a part must be stronger, it may cost more; say so with the real figures.
- Prints without supports on a 180 × 180 × 180 mm printer.

**Not goals:** fitting NODESTACK parts; four drawers in a frame; other calibers; a drawer that locks; joining v11 boxes.

**Would make it a failure:** NODESTACK's files, or shapes copied from them by measuring, in this public repository; numbers nobody sliced; saying something was printed when it wasn't; a column
of full drawers that falls over as one drawer is opened with care ([Standing and tipping](#standing-and-tipping)).

## Constraints

- **Drawn from scratch.** The pack's licence is restricted (its Thangs page says so; the full terms weren't readable). It is a model for the style and the ideas only. Its files, renders of them and
  its dimensions stay out of the repository. The README names it as the inspiration, with a link.
- The project's rules (`CLAUDE.md`): only the current version is kept (v12 replaces v11; the README links to v11's commit); generated files come from the generator; every fit is "not printed yet"; storage only.
- Same seven calibers, from `calibers.json`. Same two kinds of drawer: the hole deck (standard) and foam.
- Same tools: Python, manifold3d; no new library.

## The parts

Sizes are the sketch's. The builder may move them by a few millimetres; the ones in **bold** are limits.

| Part | How many | Size, mm | Material, colour | What it does |
|---|---|---|---|---|
| Frame, two bays | one file for every caliber | 97 × 83 × 175 deep, **at most 176** | PETG, charcoal black | Closed back, a closed shelf between the bays |
| Frame, one bay | one file for every caliber | the same outside | PETG, charcoal black | For the tall drawers |
| Tray | per caliber and kind | 87.3 × 162, 35 or 73 high | PLA, grey | Carries the rounds; stop fingers at the back |
| Hole deck | per caliber | as v11's | PLA, grey | Hexagonal holes, clicks into the tray |
| Head | one small, one tall | 87.1 × 35 or 73, 21 thick | PETG, grey | Hood to pull, seat for the card, seal strip round it |
| Card | per caliber, two textures | 75 × 20 or 57, 2.4 thick | PLA, the caliber's colour | Says what is inside |
| Silica cassette and lid | one small, one tall | 80 × 8.8, 31 or 70 high | PETG, white | **At least 7.4 g (small) and 16.7 g (tall)**, v11's amounts |
| Peg | one per joint | 65 × 26 × 5, slightly tapered | PETG, light grey | Locks two frames, a frame to its base, a cover to a frame |
| Peg puller | one | about 45 × 30 × 4 | PETG | Pulls a peg out |
| Base | one per column | 97 × 175 × 10 (8 at first; the toes were too weak) | PLA, charcoal | The column stands on it and is pegged to it |
| Toes | two per base | about 26 × 140 × 10 | PLA, charcoal, 100 % infill | Slide into the base from the front and reach 46 mm out, against tipping |
| Link | one on each base's plate | small and flat, sunk into the base | PLA, charcoal | Joins two bases side by side, so that a column can't slide forward past the next |
| Top cover, side cover | as wanted | 97 × 175 and 83 × 175, 7 thick | PLA, grey | Finish a wall's bare sides |
| Bumpers | two per drawer | v11's | TPU | Soft stop |

Bought: v11's 6 × 3 mm self-adhesive sponge strip, silica beads, rubber feet or screws for the base, foam for the foam drawer.

**Which drawer goes where**

| Bay | Calibers | Rounds in a drawer | Rounds in a frame |
|---|---|---|---|
| Small, 35.8 mm high | 9mm, .45 ACP, .38 TPC, .22 LR | 50 (.22 LR: 100) | 100 (.22 LR: 200) |
| Tall, 74 mm high | .38 Special, .357 Magnum, .308 Win | 50 | 50 |

The hole block and the holes are v11's (79.65 × 143.24 mm, `LAYOUTS`), so no round stands closer to another than today.

### Frame

- Walls about 4.4 mm, with pockets about 2.4 mm deep in the outside of the four long faces. The pockets leave ribs that meet in an X, a flat plate at the back round the peg's slot, and a border. All edges
  45 degrees or upright as it prints.
- Prints standing on its closed back. The bays are then upright shafts: no bridges.
- Each bay is closed on five sides, the shelf too, so a drawer's air is its own. No hole, slot or groove may go through a wall. The least skin left anywhere is 0.8 mm.
- The bay's front edge has a lead-in for the seal.
- The faces that touch another frame are flat: nothing stands out but the four low bosses on the roof (below).

### Joining frames

- **Pegs.** Each of the four long faces has a slot in the middle of its back edge, undercut at 45 degrees. Two frames side by side or one on the other make one slot; a flat peg pushed in from the back
  fills it, so they can't come apart. The base and the covers have the same half slot, so the same peg holds them.
- **Tapered.** Slot and peg narrow a little toward the front, so the peg tightens as it goes in, takes up all play and stays by friction: no click. This matters side by side, where the peg is all there
  is: a loose one of this length would let the columns gape 1.3 to 2.6 mm at the front. With the peg tight, fronts are level and closed within 0.5 mm (calculated).
- **Three sizes.** The peg comes in three widths on one small print; a person keeps the one whose end is just inside the back when it is tight. It never stands out behind the frame. Notches in its end take
  the puller. The frames stay as they are.
- **Bosses.** Four low cones (about 1.3 mm) on the roof of every frame and on the base sit in sockets under the frame above; the top cover has the sockets too. They take the pull of a drawer being
  opened, which pegs alone would hold only by friction, and line the fronts up.
- **Link.** Side by side, pegs hold two columns together, but forward only by friction, and forward is the way a drawer is pulled. A small double wedge laid into the tops of two neighbouring bases stops that; the
  frames over it keep it in. Each base's plate has one. (Added on 2026-12-26, when the frame was built.)
- **Order.** Build from the bottom up: bases with their toes and the links between them, frame, next frame down onto the bosses, pegs from the back. A frame comes out from the top of its column once its pegs are out. This needs the back in
  reach: say so where the wall is explained.

### Drawer

- **Tray:** v11's light tray (thin floor, rings, posts, deck clicked in under bumps; foam version without rings) with low scooped sides, so the rounds can be picked up. Prints flat.
- **Head:** a part of its own that clicks onto the tray once, with four hooks. The hooks belong to the tray, so they bend along its layers. It prints on its back, hood up. That is why it is separate:
  in one piece with the tray, the hood's lip would hang in the air as it prints.
- **Hood:** slopes out of the frame by about 11 mm, over the head's whole width; the fingers go under its lip. Behind the lip it rises at 45 degrees.
- **Seal:** v11's: the sponge strip in a channel all round the head, squeezed 0.75 mm against the bay when shut. The channel runs in one plane without a break. v11's drag estimates still hold.
- **Shut:** a click you can feel. The strip and the click hold it. No separate lock ([Calls made](#calls-made)).
- **Stop:** v11's idea: opens about 128 mm, comes to rest softly on two TPU bumpers with its back end still in the bay, and comes right out when two side fingers are pinched. The grooves it needs must leave
  the skin above.
- **Silica:** the cassette stands across the drawer right behind the head, inside the seal, with slots toward the rounds. With the drawer open it lifts straight out. Nothing else has to come off.

### Card

- Clicks in **from the front**: top edge up under the hood, then the bottom edge past two small bumps. A thumb pushes it up to take it out. It works with the drawer shut.
- The caliber's label in white, large; the rest of the face is texture, about 1.4 mm deep.
- **The texture says which drawer it is:** hexagons for the hole deck, diagonal stripes for foam. Both cards exist for every caliber, so anyone can choose otherwise.
- Prints face up, with one filament change for the white label. Without the change it is one colour and still readable.
- On a small card the label is at least 7 mm tall and at least a fifth of the face is texture (.38 TPC and .45 ACP are the tight ones).

### Standing and tipping

With typical weights and a drawer open 128 mm: a frame with two small drawers stands by itself with one open (weight 37 to 44 mm behind the front) but tips with both open (6 to 21 mm in front of it). A tall
one tips (10 to 17 mm). With the base's toes 46 mm in front it never does. The frame is pegged to its base,
or it would tip off it. The base is for every column. The generator works these out and checks them.

The base is in three pieces because one with toes would be 221 mm long, too long for the bed. The toes slide into undercut channels under it and stop; they can stay off when the base is screwed down.

**Pulling a drawer open** also pulls the column. By weight alone a column on its toes stands about 18 N at its top drawer when full of the lightest rounds (.22 LR, .38 Special, .357), about 25 N with 9mm or .308, whatever its
height; empty, 6 to 7 N. v11 estimates the strip's drag at 10 to 23 N (small) and 13 to 31 N (tall), softest to firmest strip. So:

- **Must hold (checked):** every column with full drawers, with the softest strip, 1.3 times over.
- **Won't always:** an almost empty column, or a firm strip. As with v11: hold the frame with the other hand, or screw the base down (two 4 mm holes). The README and Build it say so plainly. The fit
  test shows how hard the strip pulls before anything big is printed.

## What it costs, from the sketch

PrusaSlicer 2.7.2 with the project's settings, 0.4 mm nozzle; without brims, pegs (about 6 g each), base and covers. Replace these by the real parts' figures; never quote them as final.

| | v11 | v12 sketch |
|---|---|---|
| 9mm, 100 rounds | two boxes: 46 h 54, 444 g | one frame, two drawers: 41 h 13, 452 g |
| .308, 50 rounds | 33 h 56, 330 g | 33 h 48, 362 g |
| Longest single print | 19 h 38 (tall sleeve) | 24 h 09 (two-bay frame); about 12 h with a 0.6 mm nozzle |

One frame file fits every caliber, so there are far fewer files: v11's sleeves, column sleeves, seal cups and fit tests per caliber go.

## Test prints

One set for every caliber, since the frames are the same:

- **Fit test:** the front of a small bay (about 45 mm deep) with a short tray end and the small head: seal, click, slide and card.
- **Stop test:** the tray's back end with its fingers, in the same piece of bay.
- **Peg test:** two pieces of slot and the three pegs; it picks the peg.
- v11's deck-click test stays, for the hole deck.

The calibration plate (`calibration/`) gets the peg's fits in place of the dovetail's.

## What the generator checks

As v11 does, in each `checks.json`: parts are watertight and don't overlap, shut, open and half open; the drawer slides over its whole way and stops; the strip closes the whole perimeter; wall skins; a frame goes
down onto its bosses, the pegs go in tight, and then each frame moved 0.5 mm in any direction touches another; the wall's grid is exact (width, height and depth equal for both frames); the cassette and the card come out along their
real path; at least v11's silica; tipping; strength of the hood's lip, the hooks, the shelf under a full drawer, the roof under 2 kg and the bosses under the hardest pull v11 expects (31 N at the strip), three times over.

## The website

- **Product and links** stay `cartridge-slider`, version v12, variants `insert` and `foam`.
- **What the viewer shows** for a caliber: one full frame, that is two small drawers or one tall one. The home page's card, the print list and the Editor's sentence count the same: "100 rounds" for 9mm.
- **Build it:** steps for a drawer (tray, bumpers, deck, silica, head with strip, card), the frame, and joining frames with pegs.
- **Playground:** a wall is a grid of frames on bases. Adding a small caliber adds a frame with two drawers of it; each drawer can be given another small caliber. The print list counts frames, drawers, pegs, bases and
  covers. Covers are a switch; bases and toes too. A wall saved from v11 is converted drawer by drawer (small ones pair up in frames) and says so
  in a line.
- **Try it and Stress** use the new joints: pegs and bosses instead of dovetails and the key.
- **Colours** in the viewer are the table's: charcoal frame, grey drawers, caliber cards. The frame is matt.
- Pictures, the design notes and the STL release are made again. A release is published only when the owner says so.

## Approaches

1. **One frame, two drawers** (chosen). One outside size, two insides. Closest to NODESTACK, simplest wall, fewest files; frames for small calibers need about a fifth less plastic than two boxes. The smallest
   print is a frame for two drawers, and a frame is a long print.
2. **A box for each drawer.** Print one 50-round box at a time, as in v11. Two box sizes that must add up, more plastic, more prints.
3. **New drawers in v11's sleeve.** The least work, but it keeps the dovetails and the plain sleeve, so neither the looks nor the way modules connect would change. Not offered.

Fitting real NODESTACK parts was offered first and declined.

## Calls made

Proposals of ours, for the owner to look at:

1. **No lock.** v11's drawer locks with a strip under its front. NODESTACK's opens by pulling the hood, and so does this one; the seal and a click hold it shut.
2. **The card clicks in from the front,** not from above as in the first sketch. Dropping in from above needs a slot whose roof would be a 75 mm bridge to print.
3. **Colours:** NODESTACK's black and grey, with the caliber's colour where its cards are gold.
4. **Hexagons for the hole deck, stripes for foam.**
5. **Covers are optional**, one for a top and one for a side, instead of the pack's nine panels.
6. **A base in three pieces** and **a tapered peg:** needed to print on a 180 mm bed and to keep the fronts closed.
7. **A firm pull can still tip a light column,** as today: hold it, or screw the base down.
8. **Order of work:** the website's live cards first (under way), then these parts, then the rest of the website, so that Build it and the Playground are redone once, for the new slider.

## Left to the builder

The exact rib pattern, chamfers and hood shape in the sketch's spirit; the hooks, the click, the stop's grooves and the peg's taper; how the generator's code is laid out (a fresh `slider.py` rather than v11's bent into shape);
which v11 checks carry over as they are; the wording of steps; how the Playground lets a drawer's caliber be changed.
