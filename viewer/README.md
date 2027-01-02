# Viewer code

`viewer.html` is the markup; these files are its code. The manual is [`../docs/viewer.md`](../docs/viewer.md).

They are plain classic scripts (no modules, no build), so the page also works opened straight from disk (`file://`).
All of them share one global scope, and `viewer.html` loads them in this order: each file uses what the ones before it
define (the others only define functions and hook up controls); `start.js` starts the viewer. Until the first product's
data is here, `#app` has the class `fresh`, which keeps the card and the pages' buttons out of sight: they come all at once
(`showMode()`). The home page's cards are drawn by six of them, `files.js`, `config.js`, `space.js`, `shade.js`, `mesh.js` and `stack.js`
(see [`../site/README.md`](../site/README.md)): these use nothing of the viewer's page or of its other files. Before the scripts comes
[`../site/`](../site/), which every page of the website shares: `site.css` (colours, type, buttons, choices, the navbar),
`site.js` (icons, tooltips, the command palette; all of it in one name, `Site`), `lineup.js` (the cartridges the calibers are
picked by) and the typeface; and two of [`../print/`](../print/), `parts.js` (`Parts`: the pieces and steps of a product, the only reader of their categories) and `list.js` (`PrintList`);
[the Print section's own notes](../print/README.md) say what they read and keep.

| File | What it does |
|---|---|
| `viewer.css` | The viewer's own styles, over the site's: the card and what else lies over the stage, what is on it, and the small-screen layouts |
| `files.js` | Helpers (`$`, `esc`) and reading files from the web server (a hiccup is tried again twice; `viewer.html` asks for the first three before the scripts are here) |
| `folder.js` | Starting (`boot()`), and the files from a picked or dropped folder instead of the web server's |
| `config.js` | Expands a packed `config.json` the way [`tools/configpack.py`](../tools/configpack.py) does (templates, `variant_fields`, `patch`), and reads a product's parts (`partsData()`, [`../products/README.md`](../products/README.md)); the two must stay in step |
| `ui.js` | The interface's parts: segmented controls (each mirrors a hidden `<select data-seg>`, which keeps the value), the caliber line-up, facts and folds, the product menu (by category, from `products.json`), messages (`plainly()`: a failed load in plain words, its file and reason in the console), the face **View** (`tool()`), and `freeArea()`, the space the card, and Friction's legend while it stands there, leave for the model |
| `card.js` | The card (`Card`): the one plate over the stage, on every page. It shows one face of `viewer.html` at a time, with the way back, the focus and putting it away, and knows nothing of what is on them |
| `space.js` | Vectors, where an item is in the world, boxes, the camera (`cam`, `matrices()`) and from how far a box is all in view |
| `shade.js` | How the scene is drawn (WebGL 2, on a see-through canvas over the page's background): the shaders, the light and its two maps (what the lamp sees; the height of everything from straight above, which darkens holes and gaps), the floor and its grid, the drawn edges, the styles, the buffers (kept, so the picture comes back when the browser takes the graphics memory away), and `PACE`, which lowers the detail on a device that can't keep up and brings it back at rest. Of the page it needs only the canvas; the rest it asks of `HOST`, which `render.js` fills in (on the home page `../site/spin.js`, which also sets `LOOK.bed`: a round bed instead of the floor) |
| `mesh.js` | Meshes: a worker reads the files (the small `viewer-meshes/` copies, or an STL), puts the triangles in order and works out smooth normals and edges; each file is decoded and uploaded once, and turned over, laid down or turned round by the shader. `meet()`: what is under the pointer |
| `stack.js` | What stands where: a product's parts put together (`productItems()`), a frame's drawers (`drawersOf()`), a caliber with one of its fronts (`withFront()`), a lid that turns and lifts (`twists()`, `apartAt()`), a drawer and its knob on their way (`putOut()`), the rounds in them, the sorter's parts and cases at a moment of a recorded pour (`pourAt()`). All of it from the config, nothing from the page |
| `render.js` | The scene's items (`body` on one: where physics has put it), the camera's ways and framing in the free area, section, pointer controls (`pickPoint()`: what is under the pointer), measuring. One picture per frame: a page with something moving runs on `tick()`, and `redraw()` waits for it |
| `view.js` | The display's choices, the view cube and the keys |
| `products.js` | The pages (`PAGES`: whether a product has one, entering, leaving), addresses (`#<product>/<version>/<caliber>/<variant>/…`, `moved` products, old links; every page changes its address through `setAddress()`), calibers, variants and fronts (`FRONT`), the Editor's faces `model` and `details`, how many rounds stand in it. While a product loads there is no page (`mode` is empty), so nothing acts on parts that aren't there |
| `carve.js` | The Editor's worker: cuts, blocks and pulled faces, with Manifold. [`tools/carve_test.js`](../tools/carve_test.js) checks it |
| `edit.js` | Changing a part, the Editor's face `edit`: the changes to each file (`EDITS`), the handles, the numbers, undo, the address's `edit~` flags, the STL to download. `HOST.mesh` gives every page the changed part |
| `parts.js` | The parts by hand: pulling drawers, taking apart, picking (`solids()` fades the rest while a part is changed), and the Editor's face `part` |
| `select.js` | Selecting and isolating, on every page but the assembly (`Pieces`): the key and the button, the box, what is hidden or faint, Undo, the bar, the plate at the bottom left, the card's faces `parts` and `selected`, and its part of the address (`only~…`, `off~…`, `faded`, and an old link's `hide<n>`) |
| `anim.js` | How a product goes together, as a list of steps: a config's own animation, or the tray assembly it builds. `build.js` plays them |
| `planner.js` | What a part's rows in a config take, for the nozzle chosen (`plan.nozzle`): the Editor's Details and the Playground's sums. How many a number of products takes is the printing list's (`../print/`) |
| `playground.js` | The slider's playground: building walls of frames. `wallVerdict()` is whether it stands, the card's heading, from `columnSum()`, which is the generator's `drawn()` (`checks_wall.py`) over again: change both together. `worstFill()` finds the rounds that are worst for a column. `wallFacts()` and `wallNotes()` are what else the card says of the wall, `playPanel()` fills its main face, and what is behind it is filled when it opens (`playFace()`) |
| `simulate.js` | The sorter's Simulate page: plays recorded pours on the machine's models. `SIM.run` is empty while a pour is on its way: nothing of the one before is shown then. What its cases touched and how hard (`parseRubs()`, `simTouch()`) lies beside the pour and is fetched when Friction is on |
| `machine.js` | The sorter live: MuJoCo in a worker, dropping, turning, counting. It runs the product's `live.json`. `{speed}` slows or stops its clock; only after `{friction: true}` do its pictures have `rubs`, six numbers for each place where a case touches something: x, y, z in mm, N, the case, and what (a place in `ready.touched`, or past its end another case). [`tools/live_test.js`](../tools/live_test.js) runs it in node |
| `live.js` | The sorter's **Try it** (`mode` and address `live`): starts that worker, draws what it says, the crank under the pointer, the counts |
| `try.js` | **Try it**: sorts the shown parts into bodies, weighs them, and runs them live in MuJoCo; dragging, the drawers, dropping, and its faces: the verdict (`tryLive()`), what to try, the weights and what is left out. Frames that stand on each other are one body with their drawers sliding in it. Its frictions are assumed (`ASSUMED`; a slider's from its config). A drawer is braked with what Friction shows (`tryFelt()`, `pressNow()`), whether that is on or not; `tryRubs()` reads what touches, only while it is, and knows nothing (`known`) until it has a tenth of a second of it |
| `motion.js` | **Pause** and the speeds of both Try its: `TR.speed` and `LV.speed`, 1, .5, .25, or 0. The buttons are wherever `viewer.html` says `data-motion`. A step of the physics is never changed, only how many go into a picture |
| `mujoco/` | [MuJoCo](https://mujoco.org) 4.2.0 for the browser, as published in the npm package `@mujoco/mujoco` (`mujoco.wasm` gzipped), with its licences (Apache 2.0 and others); `try.js` loads it when that page is first opened, 1.8 MB |
| `manifold/` | [Manifold](https://github.com/elalish/manifold) 4.0.0, as published in the npm package `manifold-3d` (the `.wasm` gzipped), with its licence (Apache 2.0); `edit.js` loads it with the first change, and Custom size with its first model, 0.3 MB |
| `strength.js` | How a part carries a load: finite elements in a worker. [`tools/strength_test.js`](../tools/strength_test.js) checks it against exact answers |
| `strength.cpp`, `.wasm` | Its two heaviest sums in C++, as WebAssembly: 3 to 5 times faster than the same in JavaScript, with the same answers. [`tools/build_wasm.sh`](../tools/build_wasm.sh) builds `strength.wasm` and, for browsers without SIMD, `strength-plain.wasm` |
| `friction.js` | **Friction**, on every page but the assembly: how hard parts press where they rub (`drawerPress()`, and the rules a config's `rubs` name, `pressOf()`), and `Friction`: the zones of each item for `shade.js` (`it.zones`), worked out anew for every picture, the legend, and what is read at a place. A new page gives it its frames in `unitOf()`; `LOOK.spots` is for contacts that aren't in the config: what a simulation says touches (`touching()`), the 32 hardest; one on the table is never "the hardest now". In motion the sums get what the thing feels (`felt`: gravity and its own acceleration, over `SOFT` seconds), and give nothing (`null`) for what doesn't stand |
| `stress.js` | **Stress**, its sums: the loads on a column's frames, on each drawer with its rounds in it and on its two runners, which it hangs on (`framePlan()`, `drawerCase()`, `boxColumn()`; where they touch: `RIDE`), asking the workers, drawing the answer (green to red, `HEAT` in `shade.js`). The parts used last stay ready (`KEEP`); what was asked for parts no longer shown is dropped (`newEra()`). At its end, the Editor's face `stress`: the same sums for one part of what is shown (`PS`) |
| `shelf.js` | Stress in the playground: every frame of the wall, its drawers and their runners, on a table or on a shelf, that board's bend, and what the card says of what breaks: `shelfVerdict()`, in sight on every face while Stress is on. Whether the wall tips is said by the verdict alone (`columnSum()`, `columnsSay()` in `playground.js`), over a board's edge too |
| `prints.js` | The playground's **Print list**: the files a wall takes and how many of each (`wallPlates()`: plates that calibers share are counted together), and all of them as a ZIP it writes itself |
| `build.js` | How a product goes together in 3D (`mode` and address `assemble`), step by step under the guide's categories; without a tab, the printing guide leads here and `guideAt()` back. `buildOld()` reads the addresses of Build it, a page that is gone. A step's scene is made whole before it replaces the one on the stage (`sceneOf()`, `BD.on`); the last step asked for wins. It fills the card's faces; the steps' words are there before the models |
| `fit.js` | [**Custom size**](../docs/viewer.md#custom-size), its sums (`Fit`): what was typed, how many fit and where the holes are, how large the parts get, what the page says, the printer's bed (`Fit.bed()`) and the drawers that match (`Fit.match()`). No shapes, no page, no caliber by its name |
| `fit-tray.js` | The sums of our own tray in any size, with the numbers of its generator (`custom.json`): it adds itself to `Fit.kinds`, and `Fit.plan()` asks it when it is given those numbers. The page doesn't load it yet |
| `letters.js` | The outlines of the letters cut into a custom part, written by [`tools/letters.py`](../tools/letters.py) (`build_all.py` runs it): don't edit |
| `fit-can.js` | The same for our own can, for any count: how far across, and where its holes are, which its `custom.json` has for every count up to 110 mm across. The page doesn't load it yet |
| `make.js` | Custom size's shapes: a plan of `fit.js` becomes parts, by Manifold, each lying as it prints. It runs in a worker: Manifold's own file with `maker()` after it, as the Editor's worker is. It answers one plan at a time. `maker({kind: …})` takes the shapes of our current products from files of their own, and gives them its tools |
| `make-tray.js` | Those shapes for the tray: at today's size the generator's own parts, within 1 mm³. Coarse it leaves out the knurl and has plainer edges and holes. Unprinted in any other size; the page doesn't load it yet |
| `make-can.js` | The can's shapes for any count: at today's the generator's own parts, within 1 mm³. Coarse it has fewer sides. Unprinted in any other size; the page doesn't load it yet |
| `custom.js` | Custom size's page (`Custom`): the fields and the address, the sums a moment after a key, the newest plan to the worker (an older answer is thrown away), a check of every model before it is offered, the 3D items, and **Download STL**. [`tools/custom_test.js`](../tools/custom_test.js) runs `fit.js` and `make.js` in node |
| `add.js` | **Add to printing list** (`Adding`): what is on show goes on the printing list (`PrintList`, `../print/list.js`), on the Playground the wall; what it says of it, and the links to the printing guide |
| `commands.js` | What the command palette (Ctrl K, or `/`) can do here: go to a page, a product or a caliber, use a tool, change how it is drawn |
| `start.js` | Last: starts the viewer once everything is defined |

How it finds files:

- **Current models:** `products.json`, then the product's `config.json`; each STL is loaded as its small copy in
  `viewer-meshes/` (made by `tools/viewer_meshes.py`), or the STL itself when there is none (the site has no STL files: `stlZip()` is the link to
  a caliber's in the GitHub releases).
- Opened from disk, when the browser blocks reading local files, the page asks for the repository folder (**Open
  a folder…** or drop it on the page).

After a change here, run `python3 tools/stamp.py`: it puts each file's fingerprint in the pages' links (`?v=…`), so
a browser that has the old files asks for the new ones. To check it, serve the repository (`python3 -m http.server`) and open `viewer.html` in a browser with the
console open: the products, both variants, the **Editor** (a part picked, hidden, faded; a face, a hole, undo; its stress; the view), **Try it** (pick a part up, open the drawer, the base, a stack), **Watch it in 3D** from the printing guide (play it, each face of the card, the keyboard alone, and back), the **Playground** with its Stress, its shelf and its print list, **Add to printing list** on each page, the three styles, the sorter's **Simulate** and **Try it**, with crank and motor, and an old link
(`#foam-cartridge-slider/playground`, `#v8/45-acp/insert/1`), at desktop and phone sizes.

A page on the card: give its faces `class="face" data-face="<name>" data-for="<page>"` in `viewer.html`, the main one `data-main` too, the others a `data-title`. A button with `data-go="<name>"`
opens one; `Card.go()`, `Card.back()`, `Card.at` and `Card.fold()` do the same from code (the header of `card.js`). What fills a face listens for `face` on the document. The main face has at most
40 words; a step shows its `short` (or its first sentence) and, always, its `warn`, which the generators write ([`../products/README.md`](../products/README.md)); **More** shows all of its words. `data-takes="<id>"` lends a face a control that several pages show (`#cals`, the variant, the rounds, Stress's colours…; they wait in the hidden block after the card). `data-view` puts the View button beside a face's title.
A face that stands for something going on (a part picked, being changed, its stress) is left with `Card.leave()`, and what goes on ends when `Card.has()` says that the face is gone, whichever way it went. `Card.holds()` is for what Esc lets go of before it closes a face.

What is hidden is `select.js`'s business alone. A piece is known by `keyOf(item)`, `<part>.<frame>.<drawer>.<which of the same>`, the same on every page: so give a new item its part's `id` and `groups` (from the config), and the `drawer`
and `layer` it is in; one without an `id` is never hidden. `render.js` asks `visible(item)`, `Pieces.look(item)` for how to draw it (a copy: the item itself stays as it is), and `Pieces.grab()`, `drag()` and `drop()` before it gives the pointer to
a drawer, the crank or a body. A simulation never asks: hidden is only not drawn. A page calls `Pieces.settle()` when its items are complete, puts `Pieces.flags()` in its address, and what it does to its pieces survives another caliber, as it is
kept as marks (a key, the beginning of one, or `@group`), not as the items. `only()`, `hide()`, `bring()` and `through()` take marks: `Pieces.row(name)` for every piece of that name, also those to come, a key for one piece. `Pieces.quit()` ends a selection when a click is to mean something else.
Under 720 px high on a phone's layout the bar stands beside the plate `#tools`, from where that ends (`--tools`, its width, set in `start.js`): a third button there still fits at 320 px, more than that needs another place for the bar.

How the card moves is in `card.js`, its times in `../site/site.css`. The card has its new face and its new height at once, so nothing on it goes from under the pointer and the model is framed once, for the height it ends at; only the plate
it stands on (`#cplate`) springs there. The old face fades where it stood, `inert`; the new words come once it is gone. Only another face, another step (`Card.turn()`) and putting the card away move: a figure or a verdict that changes on a face
doesn't, and a warning (`.warn`, `.bad`, `.verdict`, or `data-now` in `viewer.html`) is there at once, also with a new face. Give a new verdict's element `data-now`.

Interface rules worth keeping: `--cal` is the chosen caliber's colour and everything chosen or adjustable is drawn in
`--tint`, made from it; the rounds are graphite with a tip in that tint, brass is for the logo; an element marked `data-for="current|try|assemble|playground|simulate|live"` shows only on
that page (or several: `data-for="current try"`; `current` is the Editor, `live` the sorter's Try it). The breakpoint for phones is written
twice, in `viewer.css` and as `PHONE` in `files.js`.
