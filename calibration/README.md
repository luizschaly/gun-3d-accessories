# Calibration print

One plate that checks the printed fits of the trays and the slider before you print a set: pins in sockets, the centre cassette
in its pocket, the split trays' joint, and of the slider a drawer's runner and what joins its frames. The pockets and the sockets come at the
products' value and one step tighter and one looser, so the print says what to change; the slider's pieces are its real parts, cut short. The cartridge sorter isn't on it: its own
[small parts](../products/cartridge-sorter/README.md#what-to-print), printed first, show how its screws and nuts fit.

![The calibration plate, each piece with its name](calibration.jpg)

The picture still shows the plate with the slider's version 12, a drawer slide and pegs in place of the runner and the corners.

**Not printed yet.** Every clearance here is an assumption for a 0.4 mm nozzle; this plate is how to find out.

## Print

[`calibration-plate.stl`](https://github.com/luizschaly/gun-3d-accessories/releases/download/calibration-plate/calibration-plate.stl), as laid out: 166 × 133 mm, the tallest piece 84 mm. PrusaSlicer 2.7.2 estimates, PLA, 15 %
gyroid, MK3S-class speeds: **8h15, 93.7 g** with a 0.4 mm nozzle (0.2 mm layers, 3 perimeters); 4h12, 96.5 g with a
0.6 mm nozzle (0.3 mm layers, 2 perimeters). Not timed prints. PrusaSlicer warns about stability: put a 5 mm brim on the
standing pieces (the channel, the rail and the three corners) and a 3 mm brim on the runner and its stop. Trim them off clean,
also out of the channel, out of the runner's long groove, where the rail runs, out of the stop's split, or it can't click in, and out of the rooms behind the rail's two fingers, or the fingers can't move.

The orange pieces (the support plug, the channel, the runner with its stop and spring, the corners and the clip) stand in for parts printed in PETG: print
them in PETG for the real fit, or everything in PLA to check the printer first. To print them apart, split the plate to objects in the slicer.

| Piece | Tests | How to read it | What to change |
|---|---|---|---|
| **Tray plate** (PLA), 114 × 19 mm | The tray's Ø3.1 pin (from the end bands), and the centre cassette pocket at 0.15, 0.25 and 0.35 mm clearance per side, 0.8 mm deep, the value engraved in its floor | The plug should drop into the **0.25** pocket by its own weight and sit flat, without rocking. | `POCKET_CLR` in `products/cartridge-inserts/generator/build.py`: the smallest pocket the plug drops into |
| **Support plug** (PETG), 30 × 12 × 6 mm | Three blind sockets in its bed face, Ø3.4, 3.6 and 3.8 (the size on top), 2.6 mm deep, over the tray plate's pin | The **3.6** socket (the rail columns') should go over the pin with a light push, all the way down, and lift off by hand. The tray's holes under the support pins are Ø3.7. | `SOCKET_R` (rail columns) and the Ø3.7 holes under the tray (`1.85` in `parts()`), same file |
| **Split joint** (PLA), two 68 × 20 × 10 mm halves | The split trays' slide-lock hooks (S1-D), 0.15 mm clearance, cut from a short block: same hooks, same click | Put them end to end 13 mm out of line, push together, slide into line: they should slide by hand and click at the end. | `CLR` in `products/cartridge-inserts/generator/split.py` (the bump: `joint()`) |
| **Runner**: a standing piece of a frame's side with its channel 12 × 40 × 84 mm, a runner cut to 128 mm, its stop and its spring (PETG), and a piece of a tray's rail 81 mm long with its two fingers (PLA) | All that the cartridge slider's drawer runs on, on one side: the runner in the channel, the rail in the runner, both stops, the light click that holds the runner out, and both releases | Press the spring into its pocket and slide the runner in over it; then push the stop in through the runner's web until it clicks. Slide the rail in. It should run freely, stop softly, go on when you press the first finger, stop again, and come out when you press the second | In `products/cartridge-slider/generator/rail.py`: the runner in the channel, `PLAY_Z` and `PLAY_EDGE`; the rail in the runner, `RAIL_Z` and `RAIL_EDGE`; the spring in its pocket, `POCKET_CLR`; the stop in the web, `STOP_CLR` |
| **Corners** (PETG), one low and two high ones 38 × 33 × 45 mm, standing, and a clip | What joins the slider's frames: a tab in its slot, and a clip in the seam between two frames above each other or beside each other | Set a high corner on the low one, too far forward, and push it back: it should hook in and hardly move sideways. Push the clip into the seam from the front until it clicks; a small screwdriver takes it out. The other high corner, turned over, stands beside the first, with the clip between them | In `products/cartridge-slider/generator/joints.py`: the tab sideways, `SIDE`, and up, `HANG`; the clip's width, `CLIP_U`, and its click, `SNUG` |

After a change, rebuild (`python3 tools/build_all.py`) and print the plate again: the pieces come from the same code.
The slider's own tests print the same runner (`print-test-runner.3mf`, `print-test-rail.3mf`) and corners (`print-test-clip.3mf`), with their brims set.

**Not on the plate:** the slider's fronts, with their seals and the click that holds them shut (print its mouth test, three plates: `print-test-mouth.3mf`, and for the knob front `print-test-tray-knob.3mf` and `print-test-front-knob.3mf`, or for the pull front `print-test-tray-pull.3mf` and `print-test-front-pull.3mf`), the hexagonal holes (the rounds' fit depends on the caliber: print one tray, or a split half), the
slider's hole deck (print the caliber's `_deck-click-tray.stl` and `_deck-click-deck.stl`) and the foam fit strip, which is foam: cut it
from the caliber's foam cut sheet (`<caliber>_foam-pads_6.35mm.svg` in the cartridge inserts, `_foam-pad_6.35mm.svg` in the slider).

## Files

```
build.py                  builds the plate from the products' generators (python3 calibration/build.py)
calibration-plate.stl     every piece, laid out as it prints (not in git: the link above, or build.py)
checks.json               the build's checks: sizes, masses, the split joint sliding, the slider's runner, corners and clip going together
calibration.jpg           the picture above (node tools/pictures.js <address> plate)
```
