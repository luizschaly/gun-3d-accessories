# Custom sizes, modelled on the current products

Status: approved by the owner 2027-01-02. It replaces "The three models", "Rules for the count", the limits in "Messages" and "How it is built" of [the first design](2027-01-01-custom-sizes-design.md). Everything else there stays: the page, live typing, links, the worker, the printer's bed as a warning, and how drawers follow the first one that is set.

## Why
The page **Custom size** works, but its insert, drawer and pocket holder are simpler shapes of their own. The owner wants them modelled after the current ones: "They should still be modeled after our current model", "Same for the inserts", "Model the pocket holder after our current can too", and "Make an option for having the cassette or not, same for the drawer".

## Goal
Type a size or a count, and get **our tray, our slider or our can** in that size. At today's size it is today's model. Details (knob, label card, runners, clips, pins, cassette, lock, inlay) keep their exact shape and size; what lies between them gets longer or shorter, and the holes are laid out again.

**Not in it:** halves of a tray for a small printer; feet and handle for custom frames; a change to the ready-made models; custom models in the printing list; grams and print times.

**It has failed if** it looks like another product, differs from today's model at today's size, hands out something that can't be printed or put together, or names a count that isn't true.

## Three studies came first
Each built trial parts in memory and checked them: one watertight piece each, no overlap shut, moving or stacked, held at the stops. **Nothing was printed.** At today's size the difference to today's parts is nothing for the trays and cans, and at most 0.5 mm³ a part for the slider.

| | Pictures |
|---|---|
| Drawer: today's above, 150 mm wide below | ![](pictures/custom-drawer.webp) |
| Insert: today's and three other sizes | ![](pictures/custom-insert.webp) |
| Insert without the cassette | ![](pictures/custom-insert-no-cassette.webp) |
| Can: 12 (today's), 6, 20, 30 and 50 rounds of 9mm | ![](pictures/custom-can.webp) |

## The insert
| | |
|---|---|
| **Choices** | Ammo type · box inside width and depth · multiple of (50) · **Standard or Foam** (Foam at first, as in the Editor) · **Silica cassette: with or without** (with at first) |
| **Opens with** | 86 × 251 mm by 50: the inside of today's 90 × 255 box, the tray 0.5 mm smaller on each side. That is exactly today's tray, but for .38 Special and .357, which hold 75 today: there a multiple of 25 gives it |
| **Parts** | Tray, cassette with lid (or none), rail columns; for Foam also a sheet to cut the pads by (SVG, true to size) |

- **Same look:** chamfered corners, flutes, knurl, a finger notch in the middle of each long side, two blocks of six-sided holes, the name between them, caliber and count on both ends, pins and sockets. So layers stack.
- **Without the cassette** the band between the blocks is 10 mm and plain, with the name sunk into it. The pair of columns at each end stays. From 200 mm of tray depth a third, equal pair stands across the band, because the cassette no longer carries the tray above.
- **Sizes:** at least 84.5 mm wide with the cassette, 44 without (52 for .308); the least depth goes by caliber (63 to 74.5 with, 57 to 69.5 without). At most 400 mm a side. The long side is the tray's depth, and for a wide box the whole tray is turned; only where that is too narrow is the tray made wider than deep.
- **Wide trays** have a second set of cassette and columns from 146 mm of tray width.
- **Foam** uses today's light deck where a pad is at most 82 mm one way and has at least 3 posts, else the full deck.
- **Count:** the most in this layout, then the largest multiple. It is fewer than the simple insert held, as notches, band and columns take room (9mm in 120 × 180: 90 with the cassette, 102 without; by fifties 50 and 100). The page names the most that fits.
- **Same as today at today's size and count,** to the hole: there today's own hole places are used. The rule for all other sizes gives the same pattern, up to 0.8 mm beside them.

## The drawer
| | |
|---|---|
| **Choices** | Ammo type · by count or by size (the frame's outside) · multiple of (50) · **Standard or Foam** (Foam at first) · **Knob or Pull** (Knob at first) · **Silica cassette: with or without** (with at first) |
| **Opens with** | By count, 50 |
| **Parts** | Today's set: frame, runners with stops and springs, tray, deck or the pad's sheet, front with its card, knob set, cassette; two clips; and in a folder of their own what every column needs: base, cover, wall tie, pin |

- **One frame is low or tall.** Low: from 45 mm high, one low drawer. Tall: from 90, one tall drawer. Two frames of 45 are as high as one of today's.
- **Two low drawers in a tall frame, as today,** where the frame is exactly 90 high, at most 115 wide, and the caliber fits a low drawer. So 108 × 175 × 90 is today's slider for every caliber.
- **"Multiple of" is for each drawer:** today's size gives two drawers of 50 9mm, not 75 and 75.
- **Limits come from the generator's own sums,** not from single numbers: what width, height, depth, front and load go together. The first step of the build works that map out and exports it. As far as the study ran them:

| | Knob | Pull |
|---|---|---|
| Width | 108 to 180; low frames surely to 115 | about 86 to 150 |
| Height | 45 to about 53 low, 90 to 100 tall | 45 to 60 low, 90 to 100 tall |
| Depth | 150 to 225 | 150 to 225 |

- **Where the map turns out narrower, the page's limits follow it,** and the owner is told. Wide low frames with the knob are the open case: one sum of the force to turn it is unsolved, and at 150 × 53 the seal doesn't close.
- **Strong enough** means: every strength sum at least 3 times; from 2.8 it is made with a warning; under 2.8 it isn't made. The seal and the knob's force have to keep the generator's own limits. And no drawer holds more than 2.5 kg of rounds.
- **Between low and tall** (60 to 90 mm) no caliber needs a frame, and the knob's seal fails: the page names the two ranges.
- **Least height:** 45 for 9mm, .38 TPC, .45 and .22; 52 for .38 Special, 53 for .357; 90 for .308.
- **Depth:** under 150 mm the runners fall below 2.8; over 225 mm a full drawer gets too heavy for them.
- **Runners** get longer with the depth, so that the last row always comes free of the frame.
- **Too heavy:** by size a drawer holds the largest multiple that is light enough, and the page says so. By count there is no model then, but what to do: "100 rounds of .308 Winchester are too heavy for one drawer. Enter 50, and print two."
- **By count** the frame is 45 or 90 high, never between: (1) 108 × 175 × 45, or 90 for a caliber that doesn't fit 45; (2) if the count is two equal multiples that each fit a low drawer, today's frame with two drawers, so 100 rounds of 9mm is today's slider; (3) one drawer, wider, then deeper, 45 high where the chosen front allows that, else 90; (4) none of these: the message above. So the footprint stays today's as long as it can.
- **Without the cassette** the rounds begin further forward: 7 to 9 mm more for them. The page says that nothing dries the air then, and that a cassette can't be added later, as the tray is another.
- **They go with the frames people have:** a custom frame of 108 × 175 stacks on today's and clips to them. Beside today's any size clips if the bottoms are level. (Tried at 60, 90 and 120 high; the build tries 45 to 100.)
- **Matching:** as now. The first drawer set by hand or downloaded gives its outside size to the others; one changed later keeps its own. A caliber that is too long for a low frame gets the same width and depth, 90 high: it still stacks, and clips beside where the bottoms are level. Kind, front and cassette are one choice for all calibers on the page, so a wall looks alike.
- **Always tied to a wall,** as today's: the page says it in place of "Hold the frame". Seal cord and foam strips are bought and cut: the text in the ZIP gives their lengths.

## The pocket can
| | |
|---|---|
| **Choices** | Ammo type · rounds (12) · **Coloured ring or plain** (ring at first) |
| **Parts** | Base, lid, inlay, ring; and the lock's test piece, to print first |

- **Our can at any diameter:** the same height, lock with three lugs and its click, grips, inlay with the light bar, seam, label. For 12 rounds (19 of .22) it is today's. The page opens with 12 for every caliber.
- **Sizes, 9mm:** 12 rounds 57 mm across, 20: 71, 30: 84, 50: 105; always 38.9 high.
- **Up to 75 mm across** (22 rounds of 9mm) it is a pocket can. **From 75 to 110** (56 rounds) it is made, and the page says "For a bag rather than a pocket". **Over 110** it isn't, and the page names the most.
- **Smallest 39 mm across,** because the inlay stays as it is: one to three rounds of 9mm stand further apart in it.
- **Large .22 cans:** over about 75 mm across the little circle on the base overhangs a little; its lower edge gets a bevel there. Cans of .22 were tried up to 75 rounds; the build goes on to 110 mm (about 133).
- **Small cans:** where the letters would be under 3 mm, only the number stands there (".357", not ".357 MAG").

## Words on the page
The result stays large on top ("100 rounds of 9mm Luger"), with "in two drawers" where there are two. The new choices are the segmented controls the Editor has, in the Editor's order and with its words; nothing new is invented for the page. The size line, the bed, "Not test-printed yet." and **Download STL** stay. Every limit has its message with the number that works: "With the knob a frame is at least 108 mm wide. Use the pull, or 108."

Too small for the cassette but not without it: "With the silica cassette the box has to be at least 84.5 mm wide. Without it, 44." Nothing switches by itself.

Old links with sizes still open; sizes outside the new limits give their message.

## How it is built
**Approaches.** (1) *Cut today's finished parts and stretch them:* fails where details lie on different planes, and a tray has no plain section at all. (2) *Write everything again in JavaScript:* right for the tray and the can, which are few numbers; for the slider it would mean keeping some 1,200 lines twice. (3) *A mix, chosen:*
- **Tray and can:** written again in JavaScript from the same numbers, which the Python generators export, so that no number is typed twice.
- **Slider:** the Python generator exports a **kit**: its parts before holes and openings are cut, the cutters beside them, the planes where each may be lengthened, and the limits. About 330 kB, loaded only by this page for a drawer. Tray, deck, pad, vents, pull front and letters are made in JavaScript, by the same rules.
- **One design, held together by tests:** at today's size, and for the slider at some others, a test compares what the page makes with what the Python generator makes. After a change to a generator the exported file is rebuilt, and the test fails until both agree.
- **Holes:** each kind has one rule without exceptions for a caliber. It gives today's pattern at today's size (for a tray see above). The can's layouts are worked out beforehand and shipped as a small table.
- The simple shapes, their sums and their tests go.

**Speed.** These models have far more detail than the simple ones. Measured outside the browser: a can 1.3 to 2.3 s, a tray 3 s (13 to 16 s at 300 × 400), a drawer 0.3 to 1.6 s. A browser may take twice as long or more. Aim on a usual computer, at today's sizes: the sums and the words at once, a coarser first model (no knurl, plainer edges) within about 2 seconds, the whole one within about 7. It is measured early in the build, and the owner is told if it is slower. The old model stays until the new one is there, and a download always waits for the whole one.

## How we know it works
In Node, for every caliber, both kinds, both fronts, with and without cassette or ring, at today's sizes, the limits and a few hundred random ones:
- at today's sizes the parts are today's, within 1 mm³ (the curves of letters differ by that much);
- the count is a multiple, each hole is there, and walls are as today's rules ask;
- each part is one closed piece, as large as the page says, and needs no more supports than today's;
- put together, nothing overlaps: rounds, cassette, a second layer; the drawer from shut to its last stop, the knob from locked to free, frames stacked and clipped, also on today's; the lid from open to shut, and held;
- each limit named in a message works; where the shape sets it, a millimetre beyond it doesn't;
- a made-up eighth caliber works.

The website test gets the new choices. Each kind is sliced, among them the largest and the smallest. **No test replaces a print:** every fit stays marked as unprinted.

## Put right on the way
- The tab "Custom size" lies under the search icon in some window widths.
- After the Editor and back, the lines under the heading and **Match the others** are gone.
- A caliber with its own size, in a link whose first drawer can't be made, never leads.

## Left to the builder
Files and their split; the form of the kit and the exported numbers; how first and whole model follow each other; the wording within the site's voice; how choices are written in the address.
