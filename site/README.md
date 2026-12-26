# Website code

What every page of the website shares, the home page and the docs. The viewer is a page of its own on top of it: see
[`../viewer/README.md`](../viewer/README.md). Plain files, no build step; GitHub Pages turns the Markdown into the docs.

| File | What it does |
|---|---|
| `site.css` | The look: colours, type, buttons, choices, switches, the cartridge line-up, plates lit by the pointer, the navbar, the command palette, tooltips, product pictures, the foot |
| `site.js` | Everything in one name, `Site`: icons, the navbar's menus, tooltips that show a button's key, the command palette (Ctrl K, or `/`), the caliber's colour, kept from page to page. A page adds its own entries to the palette with `Site.commands()` |
| `lineup.js` | A cartridge drawn from its real dimensions, and the button it makes in a line-up |
| `shots.js` | The product pictures that move under the pointer, one for each caliber (`data-caliber`): `Shots.show(el, caliber)` changes it. An element with `data-turn` around a picture turns it from its whole width |
| `home.css`, `home.js` | The home page, `../index.html`: the stage with the live viewer, the chapters that use it, the storage planner, the caliber table |
| `docs.css`, `docs.js` | The docs: the list of pages, the parts of a page, copy buttons, tables |
| `fonts/` | The typeface: a cut of [Archivo](https://github.com/Omnibus-Type/Archivo) (weights 400 to 700, widths 84 to 125 %; licence in `OFL.txt`). What is chosen in a line-up or a list turns wider and heavier |

**The home page's stage** is the viewer itself in a frame, `viewer.html?embed#…`, without its panels. The page talks to it through `Stage`
([`../viewer/embed.js`](../viewer/embed.js)): open an address, turn the camera, pull a caliber's drawers, step through Build it, press on a box. It loads after the page; until
then, and where there is no WebGL or the visitor saves data, there is a picture.

**The docs** are the repository's own Markdown files. `../_layouts/default.html` is the page around them and `../_data/docs.json`
the list of pages, in reading order: add a new page there.

**Beside the text** a page keeps `--gutter` free: 20 px, and more on a phone held sideways, whose notch would cover it. Use it instead of a number.

## After a change

- `python3 tools/pages.py` writes what the pages share, so nothing is typed twice: the numbers on the home page (from the configs), the navbar and the foot of
  the docs and the 404 page (from `index.html`), and `search.json`, the docs' text for the search.
- `python3 tools/stamp.py` puts each file's fingerprint in the links to it, so that a browser with the old files asks for the new ones. `python3 tools/check.py`
  fails when one of the two is out of date; `python3 tools/build_all.py` runs all three.
- `node tools/pictures.js http://localhost:8000/` makes the pictures in `../assets/site/` and the link preview again, from the viewer (it needs Playwright). Only needed after a
  change to how a product looks, or for a new caliber: all of a product's calibers are seen from one place, so they are taken together. When it prints other shapes than `shots.js` has
  in `FRAMES`, change them there.

To see the docs as GitHub Pages makes them: `gem install github-pages`, then `jekyll serve` in the repository. The home page and the viewer need only
`python3 -m http.server`.
