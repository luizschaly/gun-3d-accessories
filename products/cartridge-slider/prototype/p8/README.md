# Prototype P8: five structural fixes for the slider box

Not the current design (that is v7) and **not printed**: every size and force below is a calculation or an assumption.
`build.py` overrides the parts of `generator/slider.py` that change, runs v7's checks and its own for all six calibers
(`checks.json`), and writes the 9mm Luger and .308 Winchester parts to `models/`.

| Problem in v7 | Fix | Checked |
|---|---|---|
| A lone box tips over with its full drawer open (at 1.6 to 3.9 times what the sleeve holds) | **Base plate**: the box slides onto it as onto a box below; two toes reach 45 mm in front, a 46 mm gap between them for the lock strip | the weight stays at least 16 mm behind the toes' ends (.45 ACP, the worst; it needs 28 mm of toe), with typical cartridge weights |
| A drawer moving faster than about 0.1 m/s rides over the stop | **Solid stop**: a square bump, 15 mm² of contact over both sides, that can't be ridden over. Pinch the two side fingers where they stand 11 mm out of the mouth to take the drawer out (about 1.7 mm each, 2 to 3 N) | stops, held past the stop; pinched, it comes out touching nothing; a 45 degree back lets it push in by itself |
| A hard pull bends the front's hooks toward letting go (0.42 mm of 0.55 mm at 25 N without friction) | **Raked hooks**: barb and plate meet on a 10 degree rake | the same pull now moves them 0.23 mm the other way, held by the slot |
| The .308 and .357 boxes' cassette arms print as free posts, up to 54 mm (.357) | **Tie panel** between the arms, 1.8 mm, hexagonal windows for the silica (5 to 6 g) | clear of the rounds and the cassette's place; the half-height boxes don't need it |
| The side tongues bend 0.6 % across the sleeve's layers | **Longer tongues**: 30 × 2.2 mm (v7: 20 × 1.6) | 0.37 %; seated push 1.7 N (v7: 2.2 N) |

**Still open**

- The stop no longer gives way, so a hard pull at the stop loads the front's hooks. They are the next weakest part: print
  one front and drawer end and pull.
- The tongue still stays flexed 0.5 mm, so PLA still relaxes; only the strain is lower.
- The wall behind the pinch fingers' slot is down to about 0.6 mm beside one or two holes.
- The fingers' undersides bridge about 13 mm over the floor rail.
- Only the standard drawer: the foam drawer isn't drawn or checked. The base and the longer tongues fit v7 boxes in a
  wall; the drawer and sleeve go together (a P8 drawer needs a P8 sleeve).

**Print first:** `<caliber>_test-sleeve.stl` (standing) with `<caliber>_test-drawer.stl`, the drawer's back end: slide,
stop, pinch.
