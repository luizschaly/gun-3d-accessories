# Viewer code

`viewer.html` is the markup; these files are its code. The manual is [`../docs/viewer.md`](../docs/viewer.md).

They are plain classic scripts (no modules, no build), so the page also works opened straight from disk (`file://`).
All of them share one global scope, and `viewer.html` loads them in this order: each file uses what the ones before it
define (the others only define functions and hook up controls); `start.js` starts the viewer.

| File | What it does |
|---|---|
| `viewer.css` | All the styles, phone layout included |
| `files.js` | Helpers (`$`, `esc`) and reading files: from the web server, or a picked or dropped folder |
| `config.js` | Expands a packed `config.json` the way [`tools/configpack.py`](../tools/configpack.py) does (templates, `variant_fields`, `patch`); the two must stay in step |
| `render.js` | Meshes (STL and the small `viewer-meshes/` copies; each file is decoded and uploaded once, and turned over, laid down or turned round by the shader), WebGL drawing, camera, section, pointer controls, measuring |
| `products.js` | Status line, product menu, address (`#<product>/<version>/<caliber>/<variant>/…`, `moved` products, old links), versions, calibers and variants, the info panel, stand-in rounds, compare |
| `anim.js` | **▶ Animate**: plays a list of steps; a config's own animations, or the tray assembly it builds |
| `planner.js` | The print planner |
| `playground.js` | The sliders' playground: building walls of boxes |
| `prototypes.js` | Prototypes: finding them, loading `prototype.json` and `model.json`, the browser panel, compare with the product |
| `start.js` | Last: starts the viewer once everything is defined |

How it finds files:

- **Current models:** `products.json`, then the product's `config.json`; each STL is loaded as its small copy in
  `viewer-meshes/` (made by `tools/viewer_meshes.py`), or the STL itself when there is none.
- **Prototypes:** the folders under `prototype/`, from the picked folder, the local server's directory listing, or the
  GitHub API when served from GitHub Pages; see
  [`../products/cartridge-inserts/prototype/README.md`](../products/cartridge-inserts/prototype/README.md).
- Opened from disk, when the browser blocks reading local files, the page asks for the repository folder (**Open
  folder…** or drop it on the page).

To check a change, serve the repository (`python3 -m http.server`) and open `viewer.html` in a browser with the
console open: the products, both variants, **▶ Animate**, the planner, the playground and an old link
(`#foam-cartridge-slider/playground`, `#v8/45-acp/insert/1`).
