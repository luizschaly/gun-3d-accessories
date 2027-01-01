# The 3D viewer

`viewer.html` has its own renderer: no install, no build step, and two libraries, each loaded only when it is first needed: the
physics engine behind [Try it](#try-it-trays-and-sliders) (the [sorter's](#try-it-the-sorter) too) and the solid modeller behind the [Editor](#editor) and [Custom size](#custom-size). It needs a browser with
WebGL 2. Its code is in [`viewer/`](../viewer/) (see [`viewer/README.md`](../viewer/README.md)). It shows the models of every product.

- **Online:** https://luizschaly.github.io/gun-3d-accessories/viewer.html, published by GitHub Pages from `main` a minute
  or two after every push.
- **Locally:** run `python3 -m http.server` in the repository and open http://localhost:8000/viewer.html, or
  double-click `viewer.html` and use **Open a folder…** to pick the repository folder (nothing is uploaded).

## Controls

The model fills the window. Drag to turn it, Shift-drag (or the right button) to move it, scroll to zoom
towards the pointer. It stands on a floor whose grid says how big its squares are (1, 10 or 100 mm, by the zoom). The **cube** in the
corner shows which way you look: click a side to look from there.

- **Drawers** move by hand: drag a slider's drawer by its front out and in, on the Editor and Try it pages and in the
  playground. **O** moves the top one all the way.
- **Click a part** in the Editor to pick it: the card says its size and weight and what can be done with it. A click beside it goes back.
- **See only some of the pieces:** hold Ctrl (Cmd on a Mac), click them, and let go: [below](#see-only-some-of-the-pieces).
- **The bar at the top.** The logo leads to the home page. The name beside it is the menu: the **products**, by category, and opening a folder. Then
  the product's pages: [**Editor**](#editor), [**Try it**](#try-it-trays-and-sliders),
  [**Playground**](#playground-the-sliders) (the sliders), [**Custom size**](#custom-size) (the trays, sliders and cans), and [**Simulate**](#simulate-the-sorter) (the sorter, whose first page is
  called **Model**, and which has [its own **Try it**](#try-it-the-sorter)). At the right: the search, **copy a link** to this view, [**How it goes together**](#add-to-printing-list) and [**Add to printing list**](#add-to-printing-list) (these two not on [Custom size](#custom-size)).
- **Search** (Ctrl K, or **/**) finds everything by name: the tools, pages, products, calibers and styles of the viewer, and the parts
  of these docs. The arrow keys and Enter pick one.
- **The card.** Every page has one card, at the right, or at the bottom of a phone. It shows one thing at a time; what is behind its buttons opens
  in its place, and **Back**, at its top left, or Esc goes back. The line at its top edge, or **P**, puts it away and brings it back.
- **View**, the sliders at the card's top right (**V**), is the same on every page:
  - **Taken apart** (**E**; in the Editor, for the sliders, trays and cans) pulls the parts away from each other; a can's lid turns open first.
  - **Cut** (**X**) cuts the models across, along or level, at the position you drag to, and can keep the other side.
  - **The first view** (**0**); so does a double-click beside the model. **Measure** (**M**; in the Editor, the Playground and [Custom size](#custom-size)): click two points on the models for the distance between them and its x, y and z parts
    (a point near a corner snaps to it, and is drawn as a square; Esc clears).
  - The style: **Standard** (edges drawn), **Realistic** (plastic with its printed layers, metal rounds) or **By part**
    (each part in its own colour); **Edges**, **See-through** and the **Floor grid**; **Two-colour labels** (the engraved labels in a
    second colour, as printed with a filament change). **Hologram** (**T**; the sorter's [Simulate](#simulate-the-sorter) and Try it). The style, the edges and the grid are remembered. The list of **Keys** is here too.

  Its button is lit while something is cut, measured, taken apart or a hologram.

What you choose, the caliber, the drawer or deck and how many, stays the same from page to page; a page's load, step and view stay with the page.

## See only some of the pieces

On every page but [How it goes together](#how-it-goes-together-in-3d) and [Custom size](#custom-size), also while something moves in it:

- **Hold Ctrl** (**Cmd** on a Mac) and click the pieces you want to see. They glow; a second click takes one out. **Ctrl-drag** draws a box and takes every piece that is whole in it and in sight from there.
  Let go of the key and only those are left. With nothing clicked, nothing changes; with the last one taken out, everything is back.
- **Select**, at the bottom left, is the same without the key, for fingers and for the keyboard: tap the pieces, then **Isolate**, or **Cancel** (Esc). If the window loses the key while you hold it, the selection waits like this too.
- **Pieces**, beside it, lists the groups (the drawer, the runners, the rounds…) and every part, with a search over both. A group has what it needs to do its job, so a piece can be in two: **Drawer** has the drawer's front and its runners, and each of those is a group too. It is still one piece, counted once; take one group out of what you selected, and what another one you chose shares with it stays, unless all of it lies in that other one: then it goes. A click on a group shows only that one, Ctrl-click or Select adds it to what you have selected. The **eye** hides
  or shows all pieces of that name; **Hide** on a piece you clicked hides that one alone. A row counts for every piece of its name, also those that come with another drawer or frame. When you hide the last of what you isolated, everything is shown again. On the other pages than the Editor, a click on a part shows only that part.

While something is out of sight, a bar over the model says how many pieces there are to see, with **Show all** (Shift H), **Undo** (**U**, twenty steps back) and **Fade the others**, which leaves them faintly there.
While you select, what is hidden shows faintly too, so that you can add it.

Hidden is only not drawn: a drawer in Try it weighs and slides as before, the sorter goes on sorting, and no figure changes. What you isolated stays as you go from page to page, and with another caliber, front or number of
layers, as far as those pieces are there; if none of them is, everything is shown.

## See where parts rub

**Friction**, at the bottom left on every page but [How it goes together](#how-it-goes-together-in-3d) and [Custom size](#custom-size), turns the model grey and colours the faces that slide on each other, from green (slides freely) to red (drags the hardest). They show through what is in front of them.

- **The legend** goes from 0 N to the most this product can reach with any cartridge, so the colours mean the same whatever you change. A ring marks the place where two parts rub hardest now, and the legend names it; what drags on the table has its colour and its figure, but it isn't counted there. 1 N is about the weight of 100 g.
- **Point at a coloured face**, or tap it, to read it: the two parts, the drag now and the highest since you switched it on, and the friction coefficient. **Next place** reads them one by one, the hardest first, and the table after the parts.
- **Hatched** faces rub too, but nobody knows how hard: the grip of foam, and the seals. They are left out of the hardest.
- **In Try it and Simulate** the colours follow what happens. A drawer is braked with the very drag you see, so it gets harder to move the further out it is. Where things touch that have no face of their own, a frame on the table, a can on its side, a case in the sorter, there is a spot:
  the simulation has the force, taken over the last tenth of a second. A jam or a knock can go past the legend's end, so there it says "or more". Prints that jam give way a little and these don't: a case that jams or is wedged between two parts can press with hundreds of newtons here, and **such a figure is far too high**. What leans, falls or hangs from your hand has no figure for what only holds while it stands: it is hatched, and so are the sorter's axles while they turn. If you switch Friction on in the middle of a movement, it needs a tenth of a second of that movement before it knows what touches.

It is what it takes to start a part sliding: how hard the two press on each other, times the coefficient. It follows the rounds, how far a drawer is out, and what is stacked on top. **All of it is estimated**: the coefficients are assumed, and nothing has been measured.
On a drawer's rails a figure is for one end on one side. In a stack it is for the whole joint, because how its supports share the weight isn't known. **Taken apart**, what no longer touches is plain and has no figure; a pocket can's lid keeps its own until it leaves the can. Friction and Stress are never on together: one switches the other off.

## Editor

The first page. Its card says what you see and what it holds, and has the choices: the caliber, from cartridges drawn to one scale, the drawer (standard or foam) with its front (knob or pull), the deck, or a pocket can with or without its ring, and **Rounds**, which fills the holes.
The card's top line opens the rest:

- **Details**: what it takes to print, how many frames, trays or cans, **Side by side** (frames in a row instead of a stack), **Split in half** (the trays), the top drawer open or shut, and the facts. The first seven are there,
  **More** has the others, and a long one unfolds.
- **Pieces**: the groups, and every part with its weight and an eye to hide it, and the weight and size of what is in sight ([more](#see-only-some-of-the-pieces)). A part lights up on the model while the pointer is on its line; a click opens it.
- **A part**, from there or from the model: its size and weight, **Only this** (**I**), **Hide** (**H**; Shift H shows them all), **Fade** (only faintly there, so that what is behind it shows), **Zoom in** (**Z**), and for what can be changed or worked out **Change it** (**C**) and **Stress**.

**Change it** opens five tools, with the other parts faint:

- **Pull a face**: click a flat face, then drag the arrow out to add material or in to take it away.
- **Hole** and **Pocket** cut, **Block** and **Post** add: click where it goes, then drag its dots, or type the numbers under the
  tools: its size, depth or height, place and turn. A hole starts as deep as the wall it is put in.
- **Changes** says how many there are, and unfolds into the list (click one to change it again, or take it away), the part's new weight and size, and **Download STL**.
- **Done** goes back to the part. Undo and redo are beside it (Ctrl+Z, Ctrl+Y). Esc lets go of the chosen change first, then closes the tools.
- On a phone the part stands above the card, and its arrow and dots are dragged there with a finger. The line at the card's top edge puts it away for more room.

The shapes are worked out exactly, by [Manifold](https://github.com/elalish/manifold), the library the generators use too. A changed part is changed on
every page: Try it weighs it, and the playground builds with it, loads it and has its STL on its Print list. The [printing list](#add-to-printing-list) has the standard part. The changes last as long as the
page is open, and a link carries them.

**Stress**, for a slider's frame, its drawers' trays and their runners, draws what the part carries on it, from green to red, with the most loaded spot ringed. It says first how such a column stands, on its base with its feet out and not tied to a wall,
in [the Playground's](#playground-the-sliders) words and by the same sum; then how many times that load the plastic could take. Every drawer counts as full, and
each frame of a stack or a row is worked out, a stack clipped together as the build says; the pointer reads a spot. A drawer you pull is worked out again: until then the last estimate is dimmed, but how the column stands is said at once. The plastic is the same estimate as
[the Playground's](#stress), worth as much: solid plastic, and nothing printed to check it. On a phone the Playground's grid is coarser than this one, so that a whole wall doesn't take too long, and its figures come out lower there.

What it doesn't do: rounded edges and chamfers; moving a caliber's holes or resizing a frame (those are the generators' parameters, and
the parts would no longer fit each other); parts that aren't printed (foam, sponge) and the rounds. A whole tray and its two halves
are separate models, so a change to one isn't in the other. The 3MF files and the slicer's times never have your changes: slice the STL, with the settings that stand beside it. Clips, tabs, runners, clicks, pins and lids only fit where you leave them as they are; the
page tells you when a part has come loose in pieces, not whether it still fits.

## Custom size

Your own size or count, as STL files to print: an insert for a box, a drawer in its frame, or a pocket holder, for the trays, the sliders and the cans (the sorter has none). Pick the cartridge, type, and the model follows. These are
designs of their own, simpler than the ready-made ones: each product's README says how they differ.

| Page of | What you enter | What you get |
|---|---|---|
| [Cartridge inserts](../products/cartridge-inserts/README.md#your-own-size) | the box's inside **width** and **depth**, and **Multiple of** (50) | one insert, 0.5 mm smaller than the box on each side, its rounds heads down |
| [Cartridge slider](../products/cartridge-slider/README.md#your-own-size) | **By count**: rounds. **By size**: the frame's outside width, depth and height. Both: **Multiple of** (50) | a drawer, its frame and two clips, the rounds nose down |
| [Pocket can](../products/pocket-can/README.md#your-own-count) | **Rounds** (12) | a flat box and its cap, the rounds nose down |

**The count.**

- **By size,** a box or a frame, you get the largest multiple we find in even rows, or in two blocks of them side by side where that holds more. The page also says how many would fit without the multiple. A cleverer packing may hold more: nothing proves that this is the most. If not even one multiple fits, it says so.
- **A drawer by count** is rounded up: 120 by multiples of 50 holds 150, and the page says so. Its frame is the smallest we find for even rows, without the two blocks. A few rounds get no smaller a drawer than its rails, stop and clips need.
- **A pocket holder** holds exactly what you type, as long as it stays within 110 × 75 mm seen from above.

Rounds are 1 to 500, sizes 10 to 500 mm each way; "90,5" and "90 mm" are read too. An input that can't be made says why, and then there is no model and no download. The page says what size the thing gets and what bed it needs. If you
have chosen a printer in the [printing list](#add-to-printing-list) and it is too small, that is a warning only: you can still download.

**Drawers that match.** Drawers of different calibers should stack, so they share one size.

- At first nobody leads: each caliber opens by count with its own 50, in a frame of its own. The first one you change by hand, or download, **leads**, and every other caliber's drawer takes its size. A link that names sizes brings its leader along.
- A caliber you change after that keeps its own size. **Match the others** brings it back.
- A longer round's frame comes out higher where the shared height is too low for it, as it may be by count. It is as wide and as deep: it stacks on the others but doesn't clip beside them. Set the first one **By size** with enough height to have them all alike.
- Where the shared width and depth hold less than one multiple of a caliber, its drawer holds as many as fit, and the page says so. Where they can't take even one of its rounds, it gets no drawer, and the page says the size is too small for it.

**On the page.** Drag the drawer by its front, or the cap up; **O** does it in one go. **Cut** and **Measure** are in View. **Notes** has the print settings, and for a drawer the weight of its rounds, how to take it out and how the clips go in.

**Download STL** gives one ZIP: a file for each part, lying as it prints (a frame stands on its back), and `read-me.txt` with what you entered, how many of each part to print, the settings and a link back to the same model. Custom models don't
go on the printing list, and have no print time or weight of plastic: your slicer knows those.

**Untested: none of it is printed.** Every fit is an estimate, and so are the drawer's stop, the clips, the cap's bumps and what a drawer can carry; large sizes least of all. The parts were sliced in PrusaSlicer 2.7.2 (0.2 mm layers, 3 walls,
15 % infill, no supports, 0.4 mm nozzle), a few sizes of each kind. Most gave no warning. These did:

- the narrowest drawers, for a few rounds, in every caliber: **"Low bed adhesion"**. Print them with a brim (with 5 mm the warning is gone). For a frame up to 50 mm wide the page's **Notes** and `read-me.txt` say so.
- some drawers by size: **"Thin fragile part"**. With a tall front, from a frame about 95 mm high, at several widths and depths; and narrow ones 400 mm deep.
- the cap of pocket holders for .308 (12 and 34 rounds), .45 ACP (12, 33 and 34) and .22 (115 and 118): **"Long bridging extrusions"**. In the .308's for 12 they are over the letters of the name in its roof, and at most about 5 mm.

## Add to printing list

The white button at the top right is on every page but [Custom size](#custom-size), whose parts don't go on the list, always in the same place. It puts what you see on the [printing list](https://luizschaly.github.io/gun-3d-accessories/print.html): the caliber, the drawer or deck and the front, and as many frames or trays as stand there: a stack of two is two. Pressed again it adds as many more. It is always all of it, also while [some of its pieces](#see-only-some-of-the-pieces) are out of sight. A machine is the same whichever caliber you look at, so it is one entry.
It says how many and what beside itself, with the way to the list; so does the number at its right half, which is the number of products on it. The list lays all the pieces out on plates for your printer, and its guide says what to buy, how to print them and how they go together.

- In the [Playground](#playground-the-sliders) it adds the wall you built, with exactly the pieces of its **Print list**. There is one such wall on the list: another one takes the place of the one before and keeps its number and its extra pieces. It says so, and also when some of those pieces have to go because the new wall has none of them.
- With a part changed in the [Editor](#editor) the button says **standard part**: the list prints that one as it is on the site. Your own is under **Change it**, **Changes**, **Download STL**.

**How it goes together**, beside it (on a smaller window at the foot of the Editor's card), opens the guide for that product alone: what it takes, its steps, and under **Files** each of the site's own 3MF projects, the test pieces, the foam's cut sheet, the settings for another slicer and the STL files.

## How it goes together, in 3D

**Watch it in 3D**, at each step of the guide, opens that step here. The card shows its category, its title and what to mind; **More** shows all of its words. What can hurt, fall or be ruined always stands on the card, with a warning sign. No fit has been printed yet: it is
how each step should go.

Moving parts glow orange, arrows show where to push, pull or press, and parts in the way turn see-through. The trays go together layer by layer; the slider's drawer first, then its base, the empty frames, their covers and the wall tie, and only then the runners, the drawers and the rounds, and last how a
column of one or two frames is carried; the sorter from its base up to its first pour.

The arrow keys (or the buttons) go from step to step and space plays on from one to the next. The bars at the top of the card are the guide's categories: click them, or drag along them, to go to a step.
The view follows the steps. Turn it or go closer and it stays that way, as long as what a step is about is in view.

- **Guide**, at the card's top left, leads back to the step you came from.
- The caliber: **Which one to put together**, with the caliber, the drawer or deck, the slider's front, the layers and the split trays.
- **3 of 26**: **All steps**, under their categories.
- The sliders at its right: [**View**](#controls).

Without WebGL there is no model, but the card works.

Its address is `#<product>/assemble/<caliber>/<variant>/<layers>/<flags>`, with the flags `s<n>` (the step), `carry` (the first step of carrying) and `pull` (the pull front):
[`#cartridge-slider/assemble/9mm-luger/foam/1/s4`](https://luizschaly.github.io/gun-3d-accessories/viewer.html#cartridge-slider/assemble/9mm-luger/foam/1/s4).

## Playground (the sliders)

Build a wall of frames. The card says how many there are, their rounds and the time to print them. Pick a caliber from the line-up, then one of three tools:

- **Add:** click a tile or a frame. The new frame, with its drawers in it, goes on top of that column (a click on the roof), beside it, or behind it, turned back to back.
  A column can be 8 frames high.
- **Swap:** click a drawer to put one of the picked caliber in its place. So a frame can hold two calibers. A tall drawer needs a frame of its own.
- **Remove:** click a frame to take it away; the ones above it come down.

Undo (Ctrl+Z) and **Take every frame away** are beside them. Pull a drawer by its front to open it.

**By keyboard:** Tab goes to the wall. The left and right arrows go from column to column, up and down from drawer to drawer, **B** to the row behind, Enter does what the
tool does, and **O** opens the drawer to its first stop, or shuts it.

**Whether it stands** is the first thing on the card, and it changes as a drawer moves:

- **It tips**: a column falls forward with its drawers where they are. The card says which one, and by how much.
- **It barely stands**: it stands by itself, but a light pull at an open drawer tips it, or the pull that only draws a drawer further out is enough to. The card says which: hold it.
- **It stands, full**: with every drawer full it does, but with fewer rounds in them a light pull, drawing a drawer out, or nothing more, tips it.
- **It stands**: with any filling. A column with a drawer left out tips sooner, and the viewer doesn't reckon with that. Not tied, open one drawer at a time, to its first stop, with your other hand on the frame. A warning says so when more is open, and when the pull that opens a shut drawer can tip the column, as a pull front's can where it has few rounds in it.
- **It stands, tied**: the wall tie holds it with any drawer out, once it is screwed to the wall. If the wall would tip or barely stand without it, a warning says so.
- **It tips easily**: without a base there are no feet, and no figure.
- **Too high to judge**: our sums stop at four frames in a column, and so does our word on it.

Each column is judged by itself, with every drawer full, whether you show the rounds or not, and one that isn't tied also with fewer rounds in its drawers, as they are worst for it. These are sums, and nothing has been printed
to check them ([standing and tipping](../products/cartridge-slider/README.md#standing-and-tipping)). A warning stays in sight on every face of the card.

The card's top line opens the rest, and **Back** or Esc returns:

- **Frames** counts the rounds, frames, drawers and what goes with them, the size, print time, filament, and what to buy: rubber feet and screws, seal cord or strip, foam and silica gel, and ends with what to know **before you build it** (**Notes** on the card leads there).
- **Print list** names every file the wall takes, how often to print it, its material, time and
  filament. **Download all** packs the files into one ZIP, with `_x2` at the end of a name for a file you print twice, and the list as text, with what to buy; **Copy the list** copies that.
  A tied column with a handle takes two covers: the plain one is on while you screw the tie, and again after carrying.
  A part you changed in the Editor is there as its STL. The test pieces aren't on this list: a line leads to them in the printing guide. Print those first.
- **Options**: the drawer that comes next (standard or foam) and its front (knob or pull), **Rounds in the drawers**, **Bases and feet**, **Wall ties** (not for frames back to back: there is no wall behind them) and the **Handle** (it carries two frames at most, so a higher column keeps its plain cover), Stress and what the wall stands on, and **Shelf inside** (W, D, H in mm),
  which says whether the wall fits, makes the frames past it glow, and counts how many a shelf takes.

The build is kept in the address, so a link shares it:
[`#cartridge-slider/playground/0,0=308-win+9mm-luger&22-lr~foam;1,0=45-acp&45-acp`](https://luizschaly.github.io/gun-3d-accessories/viewer.html#cartridge-slider/playground/0,0=308-win+9mm-luger&22-lr~foam;1,0=45-acp&45-acp).
Each column is `x,y=` (`y` 0 front row, 1 the row behind) and its frames from the bottom up, joined by `+`. A frame is its drawers, the lower one first, joined by `&`; `~foam` marks a
foam drawer, `~pull` a pull front, `*` a drawer at its first stop and `*40` one that is 40 mm out. After the next `/` come flags, comma separated:

| Flag | What |
|---|---|
| `list` | the print list |
| `r` | rounds shown |
| `nobase`, `notie` | without bases and feet; without wall ties |
| `handle` | a handle on every column of one or two frames |
| `s:<w>x<d>x<h>` | the shelf, mm |
| `stress`, `on:<board><mm>` | Stress, on a table or on a board that thick |
| `limit` | in Stress, red is what breaks it |
| `c:<caliber>`, `v:foam`, `f:pull` | the caliber, the drawer and the front that come next |

Links to walls of the last two versions still open: v12's `covers` changes nothing, for every column has a cover now, and the drawers of v11's boxes are put into frames. The first build is `playground.default` in the slider's `config.json`.

### Stress

What the wall's frames and drawers carry, drawn on them from **green** (they hardly work) through yellow and orange to **red** (the most), with the most
loaded spot ringed. Anything past breaking turns violet. The bend is drawn larger than it is. Its switch is under **Options**;
**Stress**, on the card, then opens what it found. While it is on, the card always says whether anything breaks, whatever else is open on it. Whether the wall tips is said by the heading alone, by its own sum, and that comes first.
There is **no estimate** above four frames in a column, nor for a wall that stands out over its board. Whether a column would tip over its board's front or rear edge is said in any case, tied or not.

- **Every drawer counts as full.** Each round stands on its own place with a typical round's weight (`calibers.json`); the plastic weighs what the slicer
  says. A drawer hangs on its two runners, and those in the channels of the frame's sides; the divider and the bay's floor bear nothing of it. A frame stands on the sides and the back of the one under it. The wall tie's pull goes into the
  top frame and down through the others. Bases, clips and covers only add their weight.
  A hole you made in the Editor is in the stress, but not in the sum of whether it tips: that takes the parts' weights as they were drawn.
- **Pull a drawer** and it is worked out as it moves: the further out, the more its runners bend. With one far out the most loaded spot is mostly on a runner, and the frames stay green. How far a runner bends comes out about a third
  larger here than by the generator's simpler sum.
- **It is about strength.** "Nothing breaks" means the loads and the open drawers' weight, and nobody pulling. What a pull at a drawer does is in the heading, under **Frames** and in the slider's
  [design notes](../products/cartridge-slider/README.md#standing-and-tipping).
- **Red is** either the most loaded spot of what you see, so that the weak places show, or what breaks the plastic, so that the colours say how
  near to it everything is. Move the pointer over a part to read a spot: its stress, and how much of what breaks it that is.
- The wall stands **on a table**, or **on a shelf**: a board held at both ends, which bends under it. Pick the board (chipboard, MDF, plywood or pine)
  and its thickness; its width and depth are the shelf's under **Options**, or a little more than the wall. The card says how far it sags now and after
  years, and how close it is to breaking.

The parts' own models are worked out by finite elements in the browser, a second or two for each kind of part and then a moment for each new load; the
board by the beam formulas, with typical figures for each material. `node tools/strength_test.js` checks the sums against beams and plates that have an exact answer.
**These are estimates.** They take solid plastic with typical figures (it breaks at 50 MPa, and at 25 between the printed layers); infill, warmth, years
under load and the thin springs and clips are left out, and nothing has been printed to check them against. The grid is coarse, so that a whole wall
takes seconds: a finer one finds up to a third more at the worst spots. On a phone it is coarser still, and the figures lower.

## Try it (trays and sliders)

The trays, frames or cans as loose things on a table, with their real weights, worked out live by [MuJoCo](https://mujoco.org), the
physics engine the sorter was tested with.

- **Drag a part** to pick it up: it hangs from the point you took, and flies on if you let go while moving. The line shows the pull in
  newtons (10 N lift 1 kg). Drag a slider's drawer to open it: it is pulled in its middle, wherever on its front you take it. Drag beside the model to turn the view.
- **The card says how it stands**, as it happens. A slider's column is told in [the Playground's](#playground-the-sliders) words and by its sum, with the rounds that are really in it, before anything falls. A column that a drawer tips keeps its warning, and
  the reason, while it goes over and as it lies there, also when you had just dropped it or let it go. Under it stand the tilt, how far the drawers are out, and what is **spare**: how far the weight is behind the line it would tip over.
- **Tied**, the card says instead how hard the tie is pulled, in newtons. The wall itself isn't drawn, and the tie holds as if its screws were in something firm.
- **A pocket can** stays shut: its lid doesn't come off here. Each stands on the lid of the one below, and nothing locks them, so a stack is easy to knock over.
- **Drop it** (from 10 cm; a tie is taken off first), **Restart** (R) and the sound of things landing are at its foot.
- **Pause** (space) stops the clock, and **½×** and **¼×** slow it down: what happens is the same, only later. Paused, you can still turn the view, select and hide pieces, and read friction; nothing follows your hand until it goes on. On a phone that shows Friction, they stand beside its title.
- **The caliber**, in its top line, opens **What to try**: the caliber, the drawer, deck or ring and the front, the frames, trays or cans, the rounds, and three switches for the frames: **Base and feet**, **Wall tie** (it needs the base), and **Drawers may come all the way out**: without it they end
  at the first stop. R and O work here too.
- **The weight** beside it opens **What it weighs**, part by part, and under that **what it leaves out**, which has a button of its own too.

What it is made of: the sliders' and cans' weights are the slicer's grams, the trays' come from their models' volume; the silica gel is the
amount the cassette takes, and a round weighs a typical figure (`round_g` in `calibers.json`). Each part's centre of weight comes from its own mesh.

What it leaves out: **the seal**, so a real drawer with a pull front is harder to open than this one, and a light frame slides or tips before its drawer opens: hold it. **What it leaves out** has the numbers. Things
bump into each other as plain blocks; plastic doesn't bend; rounds stay in their holes; **a pull at a drawer's edge**, which could twist a real frame, doesn't here; frames on each other are one piece, whatever happens to their clips. The click is the design's estimate and all friction is assumed, also what brakes a can that rolls on its side: as if its weight pressed 0.5 mm in front of where it touches. A slow device plays it in slow motion.

Its address is `#<product>/try/<caliber>/<variant>/<layers>/<flags>`, with the flags `r<n>` (rounds), `pull` (the pull front), `base`, `notie` (on its base, but not tied) and `far` (drawers may come all the way out):
[`#cartridge-slider/try/308-win/insert/2/r50,base`](https://luizschaly.github.io/gun-3d-accessories/viewer.html#cartridge-slider/try/308-win/insert/2/r50,base).

## Simulate (the sorter)

Plays pours of the cartridge sorter's physics test: 14 empty cases each, two per caliber, in their calibers' colours. The test is 32
pours; recorded are the first four and every later one in which a case didn't reach its own box. The sorter opens on this page, with the
first pour that didn't jam.

- **The card** says which pour it is and how many cases are sorted. A mark under each caliber fills in when a case lands in its box; a stray from another caliber adds one in its own
  colour. Click a caliber to see only its cases. The time line has a tick for every landing (tall: a stray): drag it,
  play and pause (space), change the speed, or go to the **next pour**.
- **Click a case** to follow it. **Let go of it**, or Esc, goes back to the whole machine.
- **What went wrong** has the count so far and every case that didn't reach its own box: click a line to watch it happen.
- **All pours**: the recorded ones with their scores, and what the test is worth.
- **Look closer**: close-ups of the cup, the chute, the wheel and the two fine blades (what stands in the way turns see-through), and the crank or the motor.
- **Hologram** (under **View**, or T): what stands still turns into clear glass with thin outlines, and so does the cup, so the
  wheel, the gears, the crank and the cases show. The boxes keep a tint of their caliber's colour. It is kept until you
  switch it off, here and in the sorter's Try it. Without it
  every part is solid, but for what stands in the way of a close-up.
- **Model** shows the machine standing still, with the way one case of the chosen caliber took through it.

Its address is `#cartridge-sorter/simulate/<pour>/<seconds>/<view>/<caliber>`, all but the pour optional:
[`#cartridge-sorter/simulate/1/20/blades`](https://luizschaly.github.io/gun-3d-accessories/viewer.html#cartridge-sorter/simulate/1/20/blades).
With a time it waits there, paused.

## Try it (the sorter)

The machine itself, worked out live on your device by [MuJoCo](https://mujoco.org).

- **The card** says how many cases are in it. Click a case to drop one in, hold it for a stream, or take a **Mixed handful**. The number under each is how many reached their own
  box. 24 at a time is all the machine takes. **Empty it** starts over.
- **The crank** turns by itself, or **by hand**: drag it round, or hold an arrow key. It gets stiff when something jams. With the **Motor** chosen under **Look closer**
  it is on or off, and backs off from a jam by itself.
- **Click a case in the machine** to take it out; it goes back onto the pile. One that keeps the machine from turning lights up.
- **Pause** (space), **½×** and **¼×**: as in [the other Try it](#try-it-trays-and-sliders). Paused, a case you drop hangs over the pile until it goes on.
- **Hologram** (T): the same as in Simulate.
- **Results**: the count, and what went wrong. **Look closer**: the same close-ups as in Simulate.

It has a longer time step than the recorded test, so that a phone keeps up; the test's score stays the one to trust. A slow device plays it in slow motion.
Its address is `#cartridge-sorter/live/<insert or motor>/<view>`, `insert` being the crank.

## Addresses

The view is kept in the address, starting with the product:
[`#cartridge-inserts/v10/308-win/foam/2`](https://luizschaly.github.io/gun-3d-accessories/viewer.html#cartridge-inserts/v10/308-win/foam/2)
is `#<product>/<version>/<caliber>/<variant>/<layers>/<flags>`; the other pages put their name where the version is.
A product alone (`#cartridge-slider`) opens with its foam variant and a round in every place; an address that names a caliber shows as many rounds as its `r` says, and none without it.
Without a variant it opens the default one, foam: `#cartridge-slider/9mm-luger` is the foam drawer, `#cartridge-slider/9mm-luger/insert` the standard one. In a wall's address a drawer is standard unless it says `~foam`,
and so is the next one without `v:foam`. Flags, comma separated:

| Flag | What |
|---|---|
| `r<n>` | rounds shown |
| `pull` | the slider with its pull front; without it, the knob front |
| `split` | the trays in halves |
| `row` | the slider's frames side by side |
| `out<mm>-<mm>…`, `shut` | how far each drawer is out, the lowest first |
| `apart<n>` | taken apart, percent |
| `only~<piece>~…` | only these pieces are to see, on every page but the steps in 3D: `@runners` is a group, `runner` every runner, `runner.0.1.0` one of them: the part, the frame from below, the drawer, and which of the same |
| `off~<piece>~…` | these pieces are hidden, written the same way; with `only~`, hidden out of what is isolated. What comes later, a base or another frame, is there unless it is named |
| `friction` | the faces that rub are coloured by their drag, on every page but the steps in 3D |
| `faded` | with `only~` or `off~`: what is out of sight is faintly there |
| `edit~<file>~<change>~…` | a part changed in the Editor; on every page |

[Custom size](#custom-size) has its inputs in the address instead: `#cartridge-inserts/custom/9mm-luger/90x255,50` (width × depth, multiple), `#pocket-can/custom/22-lr/12` (rounds), and for the slider the caliber on show and then the sizes, the leader first:
`#cartridge-slider/custom/9mm-luger/9mm-luger:50,50;45-acp:108x175x90,50` (a count or width × depth × height, then the multiple). While nobody leads and no caliber has a size of its own, the slider's address ends at the caliber. What a link has that can't be read, or can't be made, is left out, and the page says so.

Old links keep working:

- without a product (`#v8/…`, made before the product menu): the cartridge inserts;
- `#foam-cartridge-inserts/…` and `#foam-cartridge-slider/…` (the foam products before they became variants): the
  same view with the foam variant (`moved` in `products.json`);
- a version that is gone: the current one;
- `#<product>/build/…`, a page of the viewer until the printing guide came, and the flag `plan`: [the guide](https://luizschaly.github.io/gun-3d-accessories/print.html#see/cartridge-slider) for that product, or [the step in 3D](#how-it-goes-together-in-3d) that the link meant;
- `hide<n>-<n>…`: the parts at those places in the Editor's Pieces list are hidden; the address then says `off~…`.

## Phones and tablets

The card is at the bottom, at most 60 % of the screen high, and the model stands above it. The product's pages are in a strip under the bar.
One finger turns the model, two zoom and move it, a tap picks a part, a double-tap resets the view. **Select**, **Pieces** and **Friction** stand between the model and the card (Friction's legend and figures are on the card); while you select, a tap takes a piece and the card has **Isolate** and **Cancel**. A phone held sideways has the card on the right.

## Small downloads

The viewer loads small copies of the models from each product's `viewer-meshes/` folder, about 30 times smaller than
the STL files (a 9mm tray: 0.23 MB instead of 6.5 MB) with the same triangles, positions rounded to 0.004 mm. They are
made by `python3 tools/viewer_meshes.py`, which only redoes the STL files that changed; run it after adding or changing
any STL. When a small copy is missing, the viewer looks for the STL. The STL files are the ones to print: they are not on the site
but in the [releases](https://github.com/luizschaly/gun-3d-accessories/releases), and **How it goes together**, **Files** links to a caliber's.

A link to the viewer or the site shows `assets/preview.jpg` in chat apps and social sites.
