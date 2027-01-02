# Pocket can (v1, not printed yet)

A small round can with a lid that turns shut: 12 cartridges, or 19 of .22 LR, for a pocket or a bag. The rounds stand bullets down, each in its own hole. It is drawn for the seven calibers in [`calibers.json`](../../calibers.json).

- **[Open it in 3D](https://luizschaly.github.io/gun-3d-accessories/viewer.html#pocket-can)**: turn it, take it apart, and knock a stack over.
- **[Print it](https://luizschaly.github.io/gun-3d-accessories/print.html#see/pocket-can)**: the print files, and how it goes together.

It comes with a ring in the caliber's colour between base and lid, or **plain**, without it; the switch in the viewer changes between them.

Base and lid are light grey, with straight walls, a flat top and round edges. A black inlay lies in the lid's top, in two halves, and the lid itself is the bar between them. A thin line runs from the bar over the edge and down to the seam, where it shows whether the can is shut.
The caliber stands on the lid three times, and three sunk grips go across lid and base. The look follows USSA Design's Vault, as was asked: the dark disc with a light bar and a small circle, the label's tab with one round end, the line that ends in a circle and the lying pills are recognisably after it. No logo, lettering, part or file of it is copied.

> Nobody has printed it yet. Every size, fit, force and lean here is calculated. Print the [lock's test](#print-it) before a can.

## Your own count

The viewer's page [**Custom size**](https://luizschaly.github.io/gun-3d-accessories/viewer.html#pocket-can/custom) ([how to use it](../../docs/viewer.md#custom-size)) makes a pocket holder for as many rounds as you type (12 at first), at most 110 × 75 mm
seen from above. It is **not this can**: a flat box with rounded corners, the rounds nose down in rows, and a cap that slips over it and holds with two small bumps. No turning lock, ring or inlay.

**Not printed.** Every fit is an estimate, the cap's bumps above all, and it isn't sealed. Sliced in PrusaSlicer 2.7.2 without supports: 9mm for 1, 12 and 48 rounds without a warning; the cap of the .308's for 12, and of .45 ACP and .22 ones, got "Long bridging extrusions":
on the .308's over the letters of the name in its roof, at most about 5 mm each.

## Sizes

| Caliber | Rounds | Across × high, mm | Deck, mm | Print time | PETG | Full |
|---|---|---|---|---|---|---|
| **9mm Luger** | 12 | 57.1 × 38.9 | 17.7 | 4h20 | 48.7 g | 193 g |
| **.45 ACP** | 12 | 65.8 × 41.2 | 18.5 | 5h21 | 62.9 g | 315 g |
| **.38 TPC (Taurus)** | 12 | 57.1 × 38.9 | 17.7 | 4h22 | 48.7 g | 229 g |
| **.38 Special** | 12 | 56.9 × 48.5 | 21.1 | 4h59 | 54.4 g | 234 g |
| **.357 Magnum** | 12 | 56.9 × 49.1 | 21.4 | 5h01 | 54.3 g | 246 g |
| **.22 Long Rifle** | 19 | 47.9 × 34.1 | 15.8 | 3h18 | 32.8 g | 97 g |
| **.308 Winchester** | 12 | 65.9 × 79.0 | 35.7 | 8h30 | 96.4 g | 384 g |

With the coloured ring and the inlay, whose rim, 0.7 mm, is in the height. **Deck** is how high the base's top stands, over which the heads come out. Times and weights are PrusaSlicer 2.7.2 estimates at the speeds of a Prusa MK3S, with a 0.4 mm nozzle; not a timed print. Plain, it takes a few minutes and half a gram less. **Full** is the can with its rounds, at a typical round's weight.
The STL files of a caliber are one ZIP in the [releases](https://github.com/luizschaly/gun-3d-accessories/releases), as for the other products.

## Print it

1. **The lock's test first**, for your caliber: the ring of the base that has the lugs and the tongues, and the lower end of the lid. Set the lid's half on, turn it clockwise and back. It should click at both ends, and not come off when you pull.
   If it is too stiff or you feel no click, change `PRESS` in `generator/can.py`: it is how far a lug presses a tongue in, 0.35 mm.
2. **Base and lid**, on one plate: the base upright, the lid on its top, as they lie in the file. Light grey in the pictures; any colour will do. **PETG**, because the tongues have to spring. 0.2 mm layers, 3 perimeters, 15 % gyroid, 5 solid layers on top and 4 below. No supports, no brim.
3. **The lid's inlay**, in black or any dark colour: both halves are in one file, flat, the rim up. About 4 minutes and 0.7 g for the two, the same for every caliber. It is glued in: have a drop of superglue at hand.
4. **The ring**, flat, its three pills up, in the caliber's colour or any you like. The plain can has none.

Each is a plate of one colour, so no print needs a colour change. Print the inlay for the plain can too: its rim keeps a stack in line.

Everything fits a 180 mm bed. No wall leans out by more than 45°; the flat ceilings are bridges, sliced for every caliber: 6.7 mm at most over the groove under the base, and 11.3 mm over the inlay's place in the lid.

## Put it together

- **The inlay is glued:** nothing else keeps it in the lid. First lay both halves in dry, one on each side of the bar: the straight edge goes in first, under the bar's edge, and then the round one down. They are alike, so either goes on either side.
  Then take them out, put a small drop of superglue in the middle of each half's place, lay them in again, and push them until the gap round them looks even. A small drop is enough; more lifts the half or comes out at its edge.
  If a half doesn't go in, change the inlay and never the lid: see [below](#if-the-inlay-is-too-tight-or-too-loose).
- **The ring:** press it over the base's three lugs with its pills hanging down, into the three notches in the base's edge. It goes on only that way up, and snaps over a small ridge.

### If the inlay is too tight or too loose

Print the inlay again, not the lid: it is 4 minutes and 0.7 g, the same for every caliber. There is no test piece for it, because it is its own. One number in `generator/can.py` sets the fit: **`ROUND_IT`**, 0.25 mm, is the room round a half. Too tight: 0.35. A gap that looks too wide: 0.15.

This writes `inlay.stl` alone. `build.py` stops at such a value, because its check wants a fit for every printer and not for yours:

```
python3 -c "import sys; sys.path.insert(0, 'products/pocket-can/generator'); import can as C; from geometry import save; save(C.printed('inlay', C.inlay(C.can('9mm-luger'))), C.Path('inlay.stl'))"
```

## Use it

- **Fill it:** bullets down. A head stands at least 10 mm out of its hole, to take between two fingers.
- **Shut it:** hold the lid with its line over one of the three small circles on the base, let it drop between the lugs, and turn it clockwise, about 59°, until it clicks. The line then meets a pill, coloured or, on the plain can, drawn on the base. It goes on in any of three positions.
- **Open it:** turn it back past the click, and lift.
- **Stack them:** the foot of a can stands flat on the lid of the one below, and the inlay's rim goes into the round groove under it, whichever way you turn it. The rim keeps it in line, with 0.3 mm of play, and carries nothing. It doesn't lock: pick a stack up by the lowest can.
- **Less rattle, if you like:** a disc of 2 mm closed-cell foam in the hollow of the lid, over the rounds in the middle. Its size is in the table below. It lies flush, and presses on no head, upright or leaning.

## How the rounds stand

A nose stands in the same seat, and a case in the same hole, as in the [slider's drawers](../cartridge-slider/README.md): the hole is 0.7 mm wider than the case's base. The seat takes round, pointed, flat and hollow noses, and the .38 Special's flush wadcutter.
A nose that doesn't fit it exactly stands a little higher, so the lid is measured over the round that stands **highest**, whatever its nose, at its full length: 0.4 mm over that one, more over all others. The lid is flat there, with the foam disc in it or without, and nothing in it points at a head.
The edge of a head that leans is up to a quarter of a millimetre higher, and further out. The lid stays clear of that too, also as it turns and lifts; the .308's can is 0.6 mm wider than its holes ask, so that its lugs pass the long rounds.

| Caliber | A head stands out at least | Highest head, over the table | Lid over a usual round | Lid over the highest, leaning | A usual round leans | Another nose leans | Between two rims | Foam disc, across |
|---|---|---|---|---|---|---|---|---|
| **9mm Luger** | 12.9 mm | 33.1 mm (blunt round nose) | 1.7 mm | 0.16 mm | 2.25° | 2.75° | 1.9 mm | 34 mm |
| **.45 ACP** | 14.8 mm | 35.5 mm (blunt round nose) | 1.4 mm | 0.17 mm | 2° | 2.25° | 1.8 mm | 40.6 mm |
| **.38 TPC (Taurus)** | 12.7 mm | 33.2 mm (blunt round nose) | 1.7 mm | 0.18 mm | 2.25° | 2.75° | 1.9 mm | 34 mm |
| **.38 Special** | 13.1 mm | 42.8 mm (blunt round nose) | 1.6 mm | 0.23 mm | 1.5° | 1.5° | 0.7 mm | 34.2 mm |
| **.357 Magnum** | 20.2 mm | 43.4 mm (blunt round nose) | 1.2 mm | 0.24 mm | 1.5° | 1.5° | 0.7 mm | 34.2 mm |
| **.22 Long Rifle** | 10.2 mm | 28.4 mm (blunt round nose) | 1.2 mm | 0.29 mm | 2° | 2° | 0.7 mm | 24.8 mm |
| **.308 Winchester** | 33.9 mm | 73.3 mm (usual) | 0.4 mm | 0.23 mm | 2° | 1° | 1.9 mm | 40.2 mm |

**Rounds can touch when they lean.** Upright, their rims are 0.7 to 1.9 mm apart. A round leans by itself as far as its hole lets it, and two that lean toward each other can then touch with their rims, in every caliber.

## Why it is built this way

| Choice | Why |
|---|---|
| Three in the middle and nine around them; .22 LR one, six and twelve | A small circle for 12 and 19 holes, with at least 1.2 mm of wall between two holes and 0.7 mm between two rims |
| Three lugs on the base, three in the lid, a turn of 59° | A lug's slope is 45° on both, so both print without supports, and they lie on each other over 150° of the circle in all. By our sum they stand 17 times a pull of 100 N |
| The click is a springy tongue in the base's neck, three of them | One bump clicks at both ends: the lid's lug is before it when open and behind it when shut. At rest the tongue isn't bent, so it doesn't tire. It is held at its side, not at its foot: it bends along its layers, where a print is strong |
| A post at the end of each lug | It stops the lid both ways, so it can't be turned past the click |
| Lid and base part about a third of the way up | At least 10 mm of every round stands out. For .308 the deck is higher, or its rounds would lean too far |
| An inlay in the lid's top, in two halves | A dark face in a light lid without a colour change. The bar between the halves is the lid itself: it holds their straight edges, and cuts the ceiling over them, which would need supports, into two bridges of 11.3 mm |
| The stacking rim on the inlay, a groove under the base | The lid prints on its top, so nothing can stand out of it there; the inlay prints with its rim up. A round groove fits any way round, and is so narrow that it bridges |
| The inlay is glued, not snapped in | A printer that lays its outlines 0.1 mm too wide or too narrow changes the room between the bar and the round edge by 0.4 mm. A stiff half that goes in with the one is loose with the other, and springs that suit both need slits, through which the light lid shows in the dark disc |
| A can stands on the lid's flat top, not on the rim | There is 0.3 mm of room over the rim, so the weight of a stack goes from can to can and not through the inlay |
| The ring's three pills | They keep it from turning, and show where the line stands when the can is shut. They hang lower than the ring, so it goes on one way up only |
| Three sunk grips across lid and base | For turning it, with 45° sides, 0.9 mm deep. They are in one line when the can is shut |

**The click, estimated:** a lug presses a tongue in by 0.35 mm, which takes about 5 N on each, and about 23 N at the rim to turn the lid over all three. From a printer whose outlines are 0.1 mm too narrow it is about 5 N, and from one that is 0.1 mm too wide about 66 N, which is stiff: that is what the test is for. The tongue stretches by
at most 1.8 %; we assume that printed PETG springs back from 2.5 %.

## Not tested

Nothing of it is. What matters most:

- **The inlay:** by our sum it goes in from a printer that is 0.1 mm off either way, and before it is glued it can move by 0.1 to 0.9 mm, 0.5 mm as drawn. How well a drop of glue holds it on PETG is untested.
  So is how much the ceiling under it, the longest bridge of the can, sags: there is 0.1 mm of room for that.
- **The stack:** how a can sits on another, and whether the rim finds its groove by feel.
- **The grips:** whether 0.9 mm is enough to turn a stiff lid by.
- **The click:** how hard it is, whether you hear it, and how it is after some hundred turns.
- **Friction:** 0.3 for plastic on plastic is assumed, in the sums above and in the viewer's Friction.
- **The lid's fit** on the neck: 0.3 mm of room all round.
- **The ring's fit:** it snaps over a ridge of 0.2 mm, and then sits loose until the lid is on. It is 1.8 mm high and thin, so it may bend as you press it on.
- **The rounds in a pocket:** how far they lean, and how much they rattle, with the foam disc and without.
- **It isn't sealed.** The lid keeps dust out, not water.

The generator checks every caliber's parts before it writes them ([`generator/checks.py`](generator/checks.py); the numbers are in `models/v1/checks.json`): rounds with every nose go straight in and out; the lid comes down, turns and lifts and touches only the tongues, and no round, however it leans in its hole;
lid and foam disc stay at least 0.1 mm from every head; the inlay's halves go in, lie on a whole ceiling, move aside by 0.95 mm at most and have their straight edge under the bar's, also with outlines 0.1 mm off (that the glue holds them, no check can say); a can stands on another whichever way it is turned, and moves aside by 0.35 mm at most; the floor over the groove and the roof under the inlay are at least 1 mm thick; no wall is thinner than 0.8 mm, also between two holes at the deck's top; and nothing needs supports or a bridge over 12 mm.

```
python3 products/pocket-can/generator/build.py          # the models and config.json; then tools/print_3mf.py and what follows it in tools/build_all.py
python3 products/pocket-can/generator/checks.py 9mm-luger
python3 products/pocket-can/generator/custom.py         # custom.json: the numbers, and the holes for every count, for the can in other sizes in the viewer; after a change to can.py or calibers.json
```
