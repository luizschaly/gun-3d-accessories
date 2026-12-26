# Calibration print

One plate that checks the printed fits of the trays and the slider before you print a set: pins in sockets, the centre cassette
in its pocket, the split trays' joint, the slider's drawer and its pegs. The pockets, the sockets and the pegs come at the products'
value and one step tighter and one looser, so the print says what to change. The cartridge sorter isn't on it: its own
[small parts](../products/cartridge-sorter/README.md#what-to-print), printed first, show how its screws and nuts fit.

![The calibration plate](calibration.png)

**Not printed yet.** Every clearance here is an assumption for a 0.4 mm nozzle; this plate is how to find out.

## Print

[`calibration-plate.stl`](https://github.com/luizschaly/gun-3d-accessories/releases/download/calibration-plate/calibration-plate.stl), as laid out: 152 × 164 mm, the tallest pieces 76 mm. The picture
is older: it shows the slider's joint and drawer of before, not its bay, slots and pegs. PrusaSlicer 2.7.2 estimates, PLA, 15 %
gyroid, MK3S-class speeds: **7h19, 80.1 g** with a 0.4 mm nozzle (0.2 mm layers, 3 perimeters); 4h00, 85.4 g with a
0.6 mm nozzle (0.3 mm layers, 2 perimeters). Not timed prints. PrusaSlicer warns about stability: put a 5 mm brim on the
standing pieces (the bay's piece and the two slot pieces; cut it out of the slots afterwards) and a 3 mm brim on the tray's piece.

The support plug (the orange one), the bay's piece, the slot pieces, the pegs and the puller stand in for parts printed in PETG: print
them in PETG for the real fit, or everything in PLA to check the printer first. To print them apart, split the plate to objects in the slicer.

| Piece | Tests | How to read it | What to change |
|---|---|---|---|
| **Tray plate** (PLA), 114 × 19 mm | The tray's Ø3.1 pin (from the end bands), and the centre cassette pocket at 0.15, 0.25 and 0.35 mm clearance per side, 0.8 mm deep, the value engraved in its floor | The plug should drop into the **0.25** pocket by its own weight and sit flat, without rocking. | `POCKET_CLR` in `products/cartridge-inserts/generator/build.py`: the smallest pocket the plug drops into |
| **Support plug** (PETG), 30 × 12 × 6 mm | Three blind sockets in its bed face, Ø3.4, 3.6 and 3.8 (the size on top), 2.6 mm deep, over the tray plate's pin | The **3.6** socket (the rail columns') should go over the pin with a light push, all the way down, and lift off by hand. The tray's holes under the support pins are Ø3.7. | `SOCKET_R` (rail columns) and the Ø3.7 holes under the tray (`1.85` in `parts()`), same file |
| **Split joint** (PLA), two 68 × 20 × 10 mm halves | The split trays' slide-lock hooks (S1-D), 0.15 mm clearance, cut from a short block: same hooks, same click | Put them end to end 13 mm out of line, push together, slide into line: they should slide by hand and click at the end. | `CLR` in `products/cartridge-inserts/generator/split.py` (the bump: `joint()`) |
| **Drawer slide**, a piece of a tray 24 × 22 mm (PLA) and a standing piece of its bay (PETG) | The cartridge slider's drawer fit: 0.35 mm clearance per side. The slider's own fit test pieces with their middle taken out | Slide the tray's piece through the bay's: it should run freely without rubbing its sides. (The head with its seal, the stop and the click are on the slider's own fit test.) | `CLR` in `products/cartridge-slider/generator/module.py` |
| **Peg slot** (PETG), two standing halves 32 × 8 × 76 mm, three pegs 65 mm long and their puller | The peg that joins two of the slider's frames, in its three widths: 25.5, 26.0 and 26.5 mm at the back | Hold the two halves together, flat side to flat side, and push a peg in from the closed end. Keep the size that gets tight with its end just inside the back; it must not stand out. The puller hooks into its notches and takes it out | No change: print the pegs in that size, each has its print file. If none fits, `PEG_STEP` in `products/cartridge-slider/generator/frame.py` |

After a change, rebuild (`python3 tools/build_all.py`) and print the plate again: the pieces come from the same code.
The slider's own fit test (`print-fit-test-frame.3mf` and `print-fit-test-tray.3mf`) is still there, for the full width of a drawer,
its seal, its stop and its click; the pegs and their slots are the same as in its peg test.

**Not on the plate:** the hexagonal holes (the rounds' fit depends on the caliber: print one tray, or a split half), the
slider's hole deck (print the caliber's `_deck-click-tray.stl` and `_deck-click-deck.stl`) and the foam fit strip, which is foam: cut it
from the caliber's foam cut sheet (`<caliber>_foam-pads_6.35mm.svg` in the cartridge inserts, `_foam-pad_6.35mm.svg` in the slider).

## Files

```
build.py                  builds the plate from the products' generators (python3 calibration/build.py)
calibration-plate.stl     every piece, laid out as it prints (not in git: the link above, or build.py)
checks.json               the build's checks: sizes, masses, the split joint sliding, the drawer sliding, the pegs' widths
calibration.png           the picture above
```
