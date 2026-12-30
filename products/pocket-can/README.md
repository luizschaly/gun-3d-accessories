# Pocket can (v1, not printed yet)

A small round can with a lid that turns shut: 12 cartridges, or 19 of .22 LR, for a pocket or a bag. The rounds stand bullets down, each in its own hole. It is drawn for the seven calibers in [`calibers.json`](../../calibers.json).

- **[Open it in 3D](https://luizschaly.github.io/gun-3d-accessories/viewer.html#pocket-can)**: turn it, take it apart, and knock a stack over.
- **[Build it](https://luizschaly.github.io/gun-3d-accessories/viewer.html#pocket-can/build)**: the print files, and how it goes together.

It comes with a ring in the caliber's colour between base and lid, or **plain**, without it; the switch in the viewer changes between them.

> Nobody has printed it yet. Every size, fit, force and lean here is calculated. Print the [lock's test](#print-it) before a can.

## Sizes

| Caliber | Rounds | Across × high, mm | Deck, mm | Print time | PETG | Full |
|---|---|---|---|---|---|---|
| **9mm Luger** | 12 | 56.5 × 37.5 | 17.6 | 4h25 | 45.3 g | 189 g |
| **.45 ACP** | 12 | 65.2 × 39.9 | 18.5 | 5h41 | 58.9 g | 311 g |
| **.38 TPC (Taurus)** | 12 | 56.5 × 37.5 | 17.6 | 4h25 | 45.3 g | 225 g |
| **.38 Special** | 12 | 56.3 × 47.1 | 21.1 | 5h07 | 48.9 g | 229 g |
| **.357 Magnum** | 12 | 56.3 × 47.7 | 21.3 | 5h10 | 49.1 g | 241 g |
| **.22 Long Rifle** | 19 | 47.3 × 32.7 | 15.6 | 3h26 | 30.1 g | 95 g |
| **.308 Winchester** | 12 | 65.3 × 77.6 | 35.5 | 8h50 | 87.2 g | 375 g |

With the coloured ring. **Deck** is how high the base's top stands, over which the heads come out. Times and weights are PrusaSlicer 2.7.2 estimates at the speeds of a Prusa MK3S, with a 0.4 mm nozzle; not a timed print. **Full** is the can with its rounds, at a typical round's weight.
The STL files of a caliber are one ZIP in the [releases](https://github.com/luizschaly/gun-3d-accessories/releases), as for the other products.

## Print it

1. **The lock's test first**, for your caliber: the ring of the base that has the lugs and the tongues, and the lower end of the lid. Set the lid's half on, turn it clockwise and back. It should click at both ends, and not come off when you pull.
   If it is too stiff or you feel no click, change `PRESS` in `generator/can.py`: it is how far a lug presses a tongue in, 0.35 mm.
2. **Base and lid**, on one plate: the base upright, the lid on its top, as they lie in the file. **PETG**, because the tongues have to spring. 0.2 mm layers, 3 perimeters, 15 % gyroid, 5 solid layers on top and 4 below. No supports, no brim.
3. **The ring**, flat, in any colour you like.

Everything fits a 180 mm bed. No wall leans out by more than 45°; the flat ceilings under the base and in the lid's grooves are bridges of 8 mm at most.

## Use it

- **Fill it:** bullets down. A head stands at least 10 mm out of its hole, to take between two fingers.
- **Shut it:** hold the lid with its triangles halfway between the base's, let it drop between the lugs, and turn it clockwise, about 59°, until it clicks. The triangles then point at each other.
- **Open it:** turn it back past the click, and lift.
- **Stack them:** the ribs under a can stand in the grooves on the lid of the one below. They keep it in line and don't lock: pick a stack up by the lowest can.
- **Less rattle, if you like:** a disc of 2 mm closed-cell foam in the hollow of the lid, over the rounds in the middle. Its size is in the table below. It lies flush, and presses on no head, upright or leaning.

## How the rounds stand

A nose stands in the same seat, and a case in the same hole, as in the [slider's drawers](../cartridge-slider/README.md): the hole is 0.7 mm wider than the case's base. The seat takes round, pointed, flat and hollow noses, and the .38 Special's flush wadcutter.
A nose that doesn't fit it exactly stands a little higher, so the lid is measured over the round that stands **highest**, whatever its nose, at its full length: 0.4 mm over that one, more over all others. The lid is flat there, with the foam disc in it or without, and nothing in it points at a head.
The edge of a head that leans is up to 0.2 mm higher, and further out. The lid stays clear of that too, also as it turns and lifts; the .308's can is 0.6 mm wider than its holes ask, so that its lugs pass the long rounds.

| Caliber | A head stands out at least | Highest head, over the table | Lid over a usual round | Lid over the highest, leaning | A usual round leans | Another nose leans | Between two rims | Foam disc, across |
|---|---|---|---|---|---|---|---|---|
| **9mm Luger** | 12.8 mm | 33.0 mm (blunt round nose) | 1.7 mm | 0.2 mm | 2.25° | 2.75° | 1.9 mm | 34 mm |
| **.45 ACP** | 14.6 mm | 35.4 mm (blunt round nose) | 1.4 mm | 0.2 mm | 2° | 2.25° | 1.8 mm | 40.6 mm |
| **.38 TPC (Taurus)** | 12.6 mm | 33.0 mm (blunt round nose) | 1.7 mm | 0.2 mm | 2.25° | 2.75° | 1.9 mm | 34 mm |
| **.38 Special** | 12.9 mm | 42.6 mm (blunt round nose) | 1.6 mm | 0.3 mm | 1.25° | 1.5° | 0.7 mm | 34.2 mm |
| **.357 Magnum** | 20.0 mm | 43.2 mm (blunt round nose) | 1.2 mm | 0.3 mm | 1.5° | 1.5° | 0.7 mm | 34.2 mm |
| **.22 Long Rifle** | 10.2 mm | 28.2 mm (blunt round nose) | 1.2 mm | 0.3 mm | 2° | 2° | 0.7 mm | 24.8 mm |
| **.308 Winchester** | 33.9 mm | 73.1 mm (usual) | 0.4 mm | 0.2 mm | 2° | 1° | 1.9 mm | 40.2 mm |

**Rounds can touch when they lean.** Upright, their rims are 0.7 to 1.9 mm apart. A round leans by itself as far as its hole lets it, and two that lean toward each other can then touch with their rims, in every caliber.

## Why it is built this way

| Choice | Why |
|---|---|
| Three in the middle and nine around them; .22 LR one, six and twelve | A small circle for 12 and 19 holes, with at least 1.2 mm of wall between two holes and 0.7 mm between two rims |
| Three lugs on the base, three in the lid, a turn of 59° | A lug's slope is 45° on both, so both print without supports, and they lie on each other over 150° of the circle in all. By our sum they stand 12 times a pull of 100 N |
| The click is a springy tongue in the base's neck, three of them | One bump clicks at both ends: the lid's lug is before it when open and behind it when shut. At rest the tongue isn't bent, so it doesn't tire. It is held at its side, not at its foot: it bends along its layers, where a print is strong |
| A post at the end of each lug | It stops the lid both ways, so it can't be turned past the click |
| Lid and base part about a third of the way up | At least 10 mm of every round stands out. For .308 the deck is higher, or its rounds would lean too far |
| Ribs under the base, grooves in the lid | Both lie on the print bed, so one of the two has to bridge: a honeycomb of narrow ribs and grooves keeps the bridges short, where one large recess would need supports |
| Sunk hexagons on the walls | For the grip, with 45° sides. They go 1 mm deep into a wall of 2 mm |

**The click, estimated:** a lug presses a tongue in by 0.35 mm, which takes about 5 N on each, and about 23 N at the rim to turn the lid over all three. From a printer whose outlines are 0.1 mm too narrow it is about 5 N, and from one that is 0.1 mm too wide about 66 N, which is stiff: that is what the test is for. The tongue stretches by
at most 1.8 %; we assume that printed PETG springs back from 2.5 %.

## Not tested

Nothing of it is. What matters most:

- **The click:** how hard it is, whether you hear it, and how it is after some hundred turns.
- **The lid's fit** on the neck: 0.3 mm of room all round.
- **The ring's fit:** it snaps over a ridge of 0.2 mm, and then sits loose until the lid is on.
- **The rounds in a pocket:** how far they lean, and how much they rattle, with the foam disc and without.
- **It isn't sealed.** The lid keeps dust out, not water.

The generator checks every caliber's parts before it writes them ([`generator/checks.py`](generator/checks.py); the numbers are in `models/v1/checks.json`): rounds with every nose go straight in and out; the lid comes down, turns and lifts and touches only the tongues, and no round, however it leans in its hole;
lid and foam disc stay at least 0.1 mm from every head; no wall is thinner than 0.8 mm, also between two holes at the deck's top; and nothing needs supports.

```
python3 products/pocket-can/generator/build.py          # the models and config.json; then tools/print_3mf.py and what follows it in tools/build_all.py
python3 products/pocket-can/generator/checks.py 9mm-luger
```
