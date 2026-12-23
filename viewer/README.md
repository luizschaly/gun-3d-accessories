# Viewer code

`viewer.html` is the markup; these files are its code. The manual is [`../docs/viewer.md`](../docs/viewer.md).

They are plain classic scripts (no modules, no build), so the page also works opened straight from disk (`file://`).
All of them share one global scope, and `viewer.html` loads them in this order: each file uses what the ones before it
define (the others only define functions and hook up controls); `start.js` starts the viewer.

| File | What it does |
|---|---|
| `viewer.css` | All the styles: colours and type first, then the parts, the page, and the small-screen layouts. `fonts/` holds Archivo (SIL Open Font License) |
| `files.js` | Helpers (`$`, `esc`) and reading files: from the web server, or a picked or dropped folder |
| `config.js` | Expands a packed `config.json` the way [`tools/configpack.py`](../tools/configpack.py) does (templates, `variant_fields`, `patch`); the two must stay in step |
| `ui.js` | The interface's parts: icons, segmented controls (each mirrors a hidden `<select data-seg>`, which keeps the value), the caliber line-up, facts and folds, the product menu, messages, the tools' cards, the phone's sheet, and `freeArea()`, the space the panels leave for the model |
| `shade.js` | How the scene is drawn (WebGL 2, on a see-through canvas over the page's background): the shaders, the light and its two maps (what the lamp sees; the height of everything from straight above, which darkens holes and gaps), the floor and its grid, smooth normals and drawn edges (a worker works them out after a mesh first shows), the styles, and `PACE`, which lowers the detail on a device that can't keep up and brings it back at rest |
| `render.js` | Meshes (STL and the small `viewer-meshes/` copies; each file is decoded and uploaded once, and turned over, laid down or turned round by the shader), the scene's items (`body` on one: where physics has put it), camera and framing in the free area, section, pointer controls, measuring |
| `view.js` | The display's choices, the view cube and the keys |
| `products.js` | The categories (models, playground, try it, simulate, prototypes), address (`#<product>/<version>/<caliber>/<variant>/…`, `moved` products, old links), versions, calibers and variants, the side panel's Details and Print pages, stand-in rounds, compare |
| `anim.js` | **Animate**: plays a list of steps; a config's own animations, or the tray assembly it builds |
| `planner.js` | The print planner, the side panel's Plan page |
| `playground.js` | The sliders' playground: building walls of boxes |
| `simulate.js` | The sorter's Simulate page: reads recorded pours and plays them on the machine's models |
| `try.js` | **Try it**: sorts the shown parts into bodies, weighs them, and runs them live in MuJoCo; dragging, the drawer, dropping, the read-outs |
| `mujoco/` | [MuJoCo](https://mujoco.org) 4.2.0 for the browser, as published in the npm package `@mujoco/mujoco` (`mujoco.wasm` gzipped), with its licences (Apache 2.0 and others). The one library here; `try.js` loads it when that page is first opened, 1.8 MB |
| `prototypes.js` | Prototypes: finding them, loading `prototype.json` and `model.json`, the browser panel, compare with the product |
| `start.js` | Last: starts the viewer once everything is defined |

How it finds files:

- **Current models:** `products.json`, then the product's `config.json`; each STL is loaded as its small copy in
  `viewer-meshes/` (made by `tools/viewer_meshes.py`), or the STL itself when there is none.
- **Prototypes:** the folders under `prototype/`, from the picked folder, the local server's directory listing, or the
  GitHub API when served from GitHub Pages; see
  [`../products/cartridge-inserts/prototype/README.md`](../products/cartridge-inserts/prototype/README.md).
- Opened from disk, when the browser blocks reading local files, the page asks for the repository folder (**Open
  a folder…** or drop it on the page).

After a change here, run `python3 tools/stamp.py`: it puts each file's fingerprint in `viewer.html`'s links (`?v=…`), so
a browser that has the old files asks for the new ones. To check it, serve the repository (`python3 -m http.server`) and open `viewer.html` in a browser with the
console open: the products, both variants, **Animate**, the planner, the playground, **Try it** (pick a part up, open the drawer, the base, a stack), the three styles, the sorter's **Simulate** and an old link
(`#foam-cartridge-slider/playground`, `#v8/45-acp/insert/1`), at desktop and phone sizes.

Interface rules worth keeping: `--cal` is the chosen caliber's colour and everything chosen or adjustable is drawn in
`--tint`, made from it; brass is for the rounds; an element marked `data-for="current|playground|try|simulate|prototype"` shows only in
that category (or several: `data-for="current try"`); `data-peek` marks the last thing the phone's sheet shows at rest. The breakpoint for phones is written
twice, in `viewer.css` and as `PHONE` in `ui.js`.
