# Pocket can, nose-down drawers, and a renderer that isolates parts and shows friction

Status: approved and built. Branch `feat/pocket-ammo-renderer`. Session 1 of 2.

## Why

The site is for people who decide what to print and want to see how it works. They get a container that fits a pocket, drawers whose
rounds stand nose down, and a viewer in which they can take any piece or group out of the crowd and see where parts rub, also while a
simulation runs.

## Goals

1. A new product, the **pocket can**, on the site like the others: seven calibers, parts data, print files, steps, README.
2. The slider's drawers, both variants, hold rounds nose down; the rounds fit and the drawer shuts.
3. Select, isolate, Show all, groups and friction, on every product and every page but Build it, standing still and in motion.
4. Extras a–h: Select button, undo, fade instead of hide, links, friction readout, pause and slow motion, search, box select.
5. One way to read parts data, which Session 2's Print section can use.

**Not goals:** the stackable trays' rounds stay nose up. No fit or clearance colours. No wear. Nothing in Build it or the Print section.
**It fails if** friction figures look measured, if a simulation stops because something is hidden, or if anything is copied from the
reference model (its licence forbids it; none of its files are ever downloaded).

## Decided by the user

Concept 1 (twist can); friction means drag force in newtons; extras a–h; subagents build it; plan approved before building.

## Approaches

**Rounds nose down**
- *A seat for the nose, and the deck at the case's body (picked).* A cone in the floor centres the nose, the deck holds the case. Works for all seven.
- *Hang the round by its rim.* Only the rimmed calibers have a rim wide enough.
- *One deep, solid hole block.* Simple, but far more plastic and hours.

**Where friction is drawn**
- *Contact zones written by the generators, coloured in the shader (picked).* The generators know the rubbing faces exactly; colours change
  every frame at almost no cost. Moving cases, which touch anywhere, are drawn as spots at the simulation's own contact points.
- *Find touching surfaces live from the meshes.* Too slow for a phone, and it would show closeness, which is fit, not friction.
- *Colour the meshes' corners, as Stress does.* A large flat face has corners only at its ends, so a narrow rubbing strip can't be shown.

**What a selection holds**
- *Single pieces by a stable key (picked).* *Part names, as today,* can't tell one runner from the other three.

The user left the how to us; these picks are ours.

## 1. Parts data

Existing fields keep their names: `name`, `file`, `color`, `mat`, `qty`, `variants`, `front`, `g`, `time`. Added: `id` and `groups`.

- Every row of `print_parts`, and every assembled piece in `parts`, `supports.items` and `accessories.items`, gets `id` (short, unique in its
  product, the same across calibers) and `groups` (a list of group ids). An assembled piece has the id of the row that prints it. Bought things
  (cords, strips, rubber feet) have an id and groups, and no print file.
- `mat` and `qty` become explicit on every printed row; `qty` is for one unit (a frame, a tray, a can, a machine).
- The trays have no `print_parts` today: they get rows, with the masses and times they already have elsewhere. The viewer must show the same
  weights as before.
- Each product's config gets `"groups": [{"id", "name"}]`, in menu order. A group holds the piece and all it depends on to do its job, so a piece can be in two:
  - **Slider:** Drawer (tray, deck or foam, and all of Front, Silica and Runners), Front (knob or pull: front, knob, bar, bolts, cam, roof, cord or strip, card), Runners (runner, stop, spring; the rails they carry are one piece with the tray, so they are in Drawer), Silica,
    Frame and divider (with the plain cover), Base and feet, Joining (clips, tie, pin, and the plain cover the pin goes through), Carrying (handle, lock, its cover, and the clips that keep that on the column).
  - **Trays:** Tray (with the pads of a foam deck), Foam, Silica cassette, Rail columns.
  - **Sorter:** Cup and feed, Chute, Chute's door (with the chute), Wheel, Blades (with the posts they lie on, the sweeper and the landing's wall it hangs on), Boxes, Crank, Motor, Stand. The drive gear is in Cup and feed, Wheel, Crank and Motor. By what works together, from its README.
  - **Pocket can:** Body, Lid and lock, Accent ring. None shares a piece: with the base, Lid and lock would be the whole can.
  - **Rounds** (in the sorter **Cases**) is a group everywhere; the viewer makes it.
- One reader, `partsData(c, variant, front)` in `viewer/config.js`, and its twin in `tools/configpack.py`:
  `[{id, name, groups, qty, file, mat, color, g, time, bought}]`. `tools/check.py` fails when a field is missing, an id repeats, a group is unknown,
  or a print file isn't there. This is what Session 2 reads. It is built and pushed first.

## 2. Pocket can (`products/pocket-can/`, v1, category Ammo storage)

- **Shape:** a round can with straight walls, a flat top and round edges, three sunk grips, the caliber's name on the lid, and one thin line from the top to the seam that shows when it is shut. Base and lid light grey, a black inlay in
  two halves in the lid's top, accent ring in the caliber's colour. The user asked for it on 2026-12-30, after USSA Design's Vault, and it follows that: dark disc, light bar with a small circle, label tab with one round end, line that ends in a circle, lying pills. No logo, lettering, part or file is copied. (It was a faceted lid with hexagons, in graphite, before.)
- **Capacity:** 12 rounds, .22 LR 19. About 55 mm across and 35 mm high for 9mm, 63 × 76 mm for .308. The sizes come out of the generator; if one is over 5 mm
  larger than told to the user, tell them.
- **Rounds:** nose down in the same seats and body holes as the drawers. At least 10 mm of each stands over the deck, to grip.
- **Lid:** flat inside, nothing that points at a round's head, 0.4 mm over the longest round. It never presses on one. A shallow recess takes an
  optional 2 mm foam disc against the rattle of shorter rounds.
- **Lock:** a bayonet with three lugs, a quarter turn at most, a click at each end, and a line that meets a pill when it is shut. Slopes of 45° so it needs no supports.
- **Stacking:** a can stands flat on the lid of the one below, whichever way it is turned; the inlay's rim goes into a groove under it. It only keeps them in line; it doesn't lock.
- **Variants:** with the accent ring (default) and without.
- **Print:** PETG, base upright, lid on its top, inlay and ring flat, one colour each, 0.2 mm layers, 0.4 mm nozzle, no supports. A lock test piece comes first. Everything is unprinted, and the README says so.
- **On the site:** card, live 3D, docs page, menus, search, Editor, the steps Build it reads, and Try it: closed cans as loose bodies with their weights, stacked or knocked over. Taken apart
  (E) lifts the lid off. The lid turns and lifts in the Editor.
- **Checks** in the generator: rounds go in and out, lid turns and clicks, room over the round, thinnest wall, nothing overlaps shut or open, the inlay goes in with outlines 0.1 mm off (a drop of glue holds it), cans stack at any angle, no bridge over 12 mm.

## 3. Drawers (slider, stays v13)

- `calibers.json` gets `bullet_diameter` and `case_length`, each with its source. The .38 TPC's are provisional if nothing is published, and marked so.
- **Seat:** the floor is closed under each round, and a low cone ring centres the nose. It takes round, pointed, flat and hollow noses, and the .38 Special's flush wadcutter. The caliber's
  longest round stands on the floor, so the room over it stays what it is today. A shorter, blunter one may stand on the ring a little higher, but its head never comes above the longest round's.
  The generator tries a stand-in of each shape, for the seat is one design and the shapes aren't.
- **Deck:** a round hole at the case's body, `case_base` + 0.7 mm, with a lead-in. It holds at least 2 mm above the case's mouth, and for the .308 above its shoulder. The case's head stands at least 10 mm over it. The top of the deck has to be at least at 14.1 mm (9mm, .38 TPC),
  13.4 (.22 LR) and 35.1 (.308), against 14.0, 12.0 and 30.6 today; the other three keep today's height, which is already above their least. Posts and
  bumps follow; only the .308's tray walls have to rise, inside its tall bay. Hexagons stay on the fronts and cards.
- **Foam:** the pad goes to the same height; its holes stay 0.90 × the case base.
- **Drawer height:** outside sizes stay, so frames, runners and fronts are unchanged and old drawers still fit. If a check shows a drawer must be
  taller, stop and tell the user: a new frame is a new version.
- **Checks:** each round goes in straight, stands within 3° of upright (5° for noses other than the usual one), clears the bay's roof as the drawer moves and is lifted by its play, and comes out by its head. All existing checks still pass,
  and those about the old floor openings and hexagon holes are rewritten to say what is now true.
- Stress, the calibration plate and the deck-click test follow the new shape. The config says `"nose": "down"`; the viewer draws rounds by it. Trays stay as they are.
- **It stays v13** because it is unprinted and everything outside the drawer is the same. README and card are updated, and the README links to the commit before.

## 4. Renderer

### Selecting and isolating
- **Key:** Ctrl, or Cmd on a Mac. While it is held, a click on a piece adds it, a second click takes it out; selected pieces glow. Pieces that are hidden show faintly, so they can be added.
  Letting go hides all but the selected. An empty selection changes nothing; taking the last one out shows everything. If the window loses focus with the key down, the selection waits.
- Ctrl + a shortcut (Ctrl+K, Ctrl+Z) does what it does today. A Ctrl+click never grabs a drawer, the crank or a body in a simulation.
- **Box:** Ctrl+drag draws a box and adds what is inside it whole, and seen from there.
- **Select button** in the viewer's tools: the same by taps, with **Isolate** and **Cancel**. For touch and for keyboards.
- **A simulation goes on:** hidden is only undrawn; bodies, weights and scores don't change.
- **Bar** over the model while something is hidden: how many pieces show, **Show all**, **Undo**, **Fade the others**.
- **Undo** (U too) steps back through hide, isolate, show and fade, 20 deep. Changing product or caliber clears it; changing page keeps what still exists there.
- **Pieces panel** on every page but Build it: groups first (click: isolate, Ctrl+click: add), then the parts, an eye on each, and a search over both. In the Editor it is today's Parts list, grown.
- Hiding by a row of the list hides every piece of that name, as today; hiding a clicked piece hides that one.
- **Links:** a flag `only~<key>~…` and `faded`; today's `hide<n>` links still open.
- Rounds and cases are hidden by isolating other things, and come back by their group.
- Touching a piece from the Editor's Stress or Change it works as it does today.

### Friction
- A switch in the tools, on every page but Build it. All goes to a muted grey; rubbing faces are coloured from low to high, with a legend in newtons from 0 to the product's highest expected drag, which does not
  change while it runs. It says **Estimated**. Stress and friction are never on together.
- **Force** = friction coefficient × the force that presses the two faces together. At rest it is what it would take to start them sliding.
- **Zones:** each product's config lists `rubs`: two part ids, what each zone is (a box in the part's own coordinates, on the rubbing face), the coefficient, and how the pressing force is found.
  A check fails if a zone isn't on the surface of both parts.
- **Press, standing still:** from weights and lever arms, with what is chosen: rounds, how far a drawer is out, layers. For the slider it is a lever-arm sum of its own, quick enough for every frame, checked against the forces Stress finds.
- **Press, Try it:** the same, with the acceleration and the hand's pull from the simulation, smoothed over 0.1 s. Today Try it brakes a drawer with a constant 0.3 × its weight, however
  far it is out; it gets this sum instead, so the page never shows two different drags. A drawer far out is then harder to move than today. The tests that compare Try it with the tipping sums must still pass. Stack contacts and the floor come from the simulation's contacts.
- **Sorter, Try it:** the worker reports contact points with their forces; they are drawn as spots on case and machine. Axles and bearings are zones.
- **Sorter, Simulate:** recorded pours hold no forces. They are recorded beside the pours, by running the same seeds again. If a rerun doesn't give the same pour to the byte, Simulate shows where
  cases touch as **rubs, force not known**, and only Try it has their forces. The rerun is tried before anything else of this is planned. The pours and their scores don't change.
- **Pocket can:** the lid's lugs and click. **Trays:** pins and column ends.
- Where two parts rub but no force can be reckoned (the grip of foam, seals not in our sums), the face is hatched grey and the legend says **rubs, force not known**. Never a guessed number.
- **Readout:** hover or tap a coloured face: the two parts, the force now, its highest so far, the coefficient.

### Pause and slow motion
Try it, for every product: pause, 1×, ½×, ¼×. Selecting, friction and the camera work while paused. Simulate keeps its own speeds.

### Look
The site's own colours, type, buttons and card rules (`viewer/README.md`, `site/README.md`). A mock-up of the bar, panel and legend is made with Claude Design and the frontend-design skill, at desktop
and phone sizes, and the user sees it before it is built. Contrast and keyboard use to WCAG AA. Colours are never the only sign: the readout has the number.

## 5. With Session 2

- Not touched: `viewer/build.js`, `printing.js`, `prints.js`, `planner.js`, and the Build it parts of `viewer.html`, `viewer.css` and `docs/viewer.md`.
- Shared files (`viewer.html`, `viewer.css`, `render.js`, `config.js`, `tools/site_test.js`): small, separate blocks, to keep merges easy.
- The renderer's new code stands in new files: `viewer/select.js`, `viewer/friction.js`.

## 6. Order and who builds it

Each task gets its own agent, then a review of what it did. The model and effort are told to the user in a line before each starts.

1. Parts data, reader, checks. Pushed first.
2. At the same time: **pocket can** (own agent); **drawers**; **selecting, groups, undo, links**.
3. Friction: zones and sums, then each simulation. Pause and slow motion with it.
4. Pictures, docs, slicer estimates (PrusaSlicer 2.7.2, the version used so far), full tests.

The generators' shared seat and hole are written with the drawers and used by the can, so the can's rounds part waits for that.

## 7. Testing

- `tools/build_all.py`, `tools/check.py`; a second build changes nothing.
- `tools/site_test.js` whole, with new parts: `select` and `friction` on every product, page and variant, still and in motion, at desktop and phone size.
- A node test of the friction sums against hand-worked cases; `live_test.js`, `strength_test.js`, `carve_test.js`.
- While a selection is hidden, a simulation with the same start gives the same movement.
- Screenshots of every product looked at by eye.

## 8. Calls made after a builder's check

The drawer's drag in Try it follows the new sum; the seat takes every common nose; no forces guessed for recorded pours; the tray isn't in the Runners group.

## 9. Left to the user

- **GitHub releases:** the site's STL links need a new release for the can and an updated one for the slider. We prepare them and publish only when told to.
- Merging to `main`. Only the feature branch is pushed.
