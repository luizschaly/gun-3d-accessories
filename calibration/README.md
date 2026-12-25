# Calibration print

One plate that checks the printed fits of the trays and boxes before you print a set: pins in sockets, the centre cassette
in its pocket, the split trays' joint, the slider's drawer and its joint. Each fit with a clearance is printed at the products'
value and one step tighter and one looser, so the print says what to change. The cartridge sorter isn't on it: its own
[small parts](../products/cartridge-sorter/README.md#what-to-print), printed first, show how its screws and nuts fit.

![The calibration plate](calibration.png)

**Not printed yet.** Every clearance here is an assumption for a 0.4 mm nozzle; this plate is how to find out.

## Print

[`calibration-plate.stl`](https://github.com/luizschaly/gun-3d-accessories/releases/download/calibration-plate/calibration-plate.stl), as laid out: 142 × 90 mm, the tallest piece 54 mm (44 mm in the picture, which is older).
PrusaSlicer 2.7.2 estimates, PLA, 15 %
gyroid, MK3S-class speeds: **4h57, 51.4 g** with a 0.4 mm nozzle (0.2 mm layers, 3 perimeters); 2h33, 54.0 g with a
0.6 mm nozzle (0.3 mm layers, 2 perimeters). Not timed prints. PrusaSlicer warns about stability: put a brim on the
standing sleeve piece (the tallest one), as on the slider's own fit test, and a 3 mm brim on the drawer piece and
on the two side joint pieces (narrow and standing: with a 3 mm brim they slice without the warning).

The support plug (the orange one), the standing sleeve piece and the two side joint pieces stand in for parts printed in PETG: print
them in PETG for the real fit, or everything in PLA to check the printer first. To print them apart, split the plate to objects in the slicer.

| Piece | Tests | How to read it | What to change |
|---|---|---|---|
| **Tray plate** (PLA), 114 × 19 mm | The tray's Ø3.1 pin (from the end bands), and the centre cassette pocket at 0.15, 0.25 and 0.35 mm clearance per side, 0.8 mm deep, the value engraved in its floor | The plug should drop into the **0.25** pocket by its own weight and sit flat, without rocking. | `POCKET_CLR` in `products/cartridge-inserts/generator/build.py`: the smallest pocket the plug drops into |
| **Support plug** (PETG), 30 × 12 × 6 mm | Three blind sockets in its bed face, Ø3.4, 3.6 and 3.8 (the size on top), 2.6 mm deep, over the tray plate's pin | The **3.6** socket (the rail columns') should go over the pin with a light push, all the way down, and lift off by hand. The tray's holes under the support pins are Ø3.7. | `SOCKET_R` (rail columns) and the Ø3.7 holes under the tray (`1.85` in `parts()`), same file |
| **Split joint** (PLA), two 68 × 20 × 10 mm halves | The split trays' slide-lock hooks (S1-D), 0.15 mm clearance, cut from a short block: same hooks, same click | Put them end to end 13 mm out of line, push together, slide into line: they should slide by hand and click at the end. | `CLR` in `products/cartridge-inserts/generator/split.py` (the bump: `joint()`) |
| **Drawer slide**, a drawer piece 19 × 24 mm (PLA) and a standing sleeve piece (PETG) | The cartridge slider's drawer fit: 0.35 mm clearance per side, the floor rails in the drawer's grooves (0.2 mm per flank). The .22 LR fit test (a half-module drawer, as are the 9mm, .45 and .38) with its middle taken out: 23.6 mm wide | Slide the drawer piece through the sleeve piece: it should run freely on the rails without rubbing its sides. (The click, the lock and the seat lock are on the slider's own fit test.) | `CLR`, `RAIL_CLR` in `products/cartridge-slider/generator/slider.py` |
| **Side joint** (PETG), a rail piece 5 × 16 × 30 mm tall and a channel block 4 × 36 × 36 mm tall, both standing | The cartridge slider's dovetail (the same on all four faces): a 30 mm rail piece (1.3 mm out, 4.5 to 6.5 mm wide) on a piece of wall, and three channels at 0.15, 0.25 and 0.35 mm clearance all round, the value engraved on the block's back; closed at the bed end (the front) as on the sleeve | Slide each channel down over the rail from its open end (the top) to the closed end. The **0.25** channel should slide by hand without rattling; the rail must not come out sideways in any of them. | `J_CLR` in `products/cartridge-slider/generator/slider.py`: the channel that slides by hand without play |

After a change, rebuild (`python3 tools/build_all.py`) and print the plate again: the pieces come from the same code.
The caliber's own slider fit test (`<caliber>_coupon-sleeve.stl` and `_coupon-drawer.stl`) is still there, for the
full width of one caliber's box.

**Not on the plate:** the hexagonal holes (the rounds' fit depends on the caliber: print one tray, or a split half), the
slider's hole deck (print the caliber's `_deck-click-tray.stl` and `_deck-click-deck.stl`) and the foam fit strip, which is foam: cut it
from the caliber's foam cut sheet (`<caliber>_foam-pads_6.35mm.svg` in the cartridge inserts, `_foam-pad_6.35mm.svg` in the slider).

## Files

```
build.py                  builds the plate from the products' generators (python3 calibration/build.py)
calibration-plate.stl     every piece, laid out as it prints (not in git: the link above, or build.py)
checks.json               the build's checks: sizes, masses, the joint sliding, the drawer shut and riding on its bumps
calibration.png           the picture above
```
