# Website code

What every page of the website shares, the home page and the docs. The viewer is a page of its own on top of it: see
[`../viewer/README.md`](../viewer/README.md). Plain files, no build step; GitHub Pages turns the Markdown into the docs.

| File | What it does |
|---|---|
| `site.css` | The look: colours, type, buttons, choices, switches, the cartridge line-up, plates lit by the pointer, the navbar, the command palette, tooltips, product pictures, the foot |
| `site.js` | Everything in one name, `Site`: icons, the navbar's menus, tooltips that show a button's key, the command palette (Ctrl K, or `/`; on the home page `/` goes to its search bar), the caliber's colour, kept from page to page. A page adds its own entries to the palette with `Site.commands()` |
| `lineup.js` | A cartridge drawn from its real dimensions, and the button it makes in a line-up |
| `shots.js` | The product pictures that move under the pointer, one for each caliber (`data-caliber`): `Shots.show(el, caliber)` changes it. An element with `data-turn` around a picture turns it from its whole width. `Shots.at(el)` is how far through its pictures one is, `Shots.end(el, f)` lets it go only so far, `Shots.sleep(el, true)` stops it while live 3D stands in its place |
| `spin.js` | The live 3D in the home page's cards: the product on a print bed that turns, and what the pointer, a finger and the keyboard do with it |
| `home.css`, `home.js` | The home page, `../index.html`: the products' cards, the caliber chosen for all of them, the search bar and the categories |
| `docs.css`, `docs.js` | The docs: the list of pages, the parts of a page, copy buttons, tables, folds |
| `fonts/` | The typeface: a cut of [Archivo](https://github.com/Omnibus-Type/Archivo) (weights 400 to 700, widths 84 to 125 %; licence in `OFL.txt`). What is chosen in a line-up or a list turns wider and heavier |

**The home page** is the product browser: a card for each product, in sections by category. The cards, for 9mm, and what `home.js` needs for the other
calibers and for the search (`#facts`) are written by `../tools/pages.py`, from `../products.json` (the categories, and each product's `category`), the configs and
`../_data/docs.json`; so the page shows every product without JavaScript, only not the search bar and the line-up. Whenever a caliber is chosen, the first time included, `home.js` sends the event
`caliber` on `document` (`detail`: its id) and writes it in `data-caliber` on the root. The search bar finds the start of words in a product's name, category, sentence and `words`, and in its
parts' names; "trays" finds "tray". A caliber may be spelled "9mm", "9 mm" or ".38spl": it is chosen, and leaves every product. Its other names
("9x19") are `also` in `../calibers.json`, only for the same cartridge. Of a caliber that isn't there (".380 ACP", ".45 Colt") nothing is found, also not in a size, and the page says which there are. "50 rounds" finds what holds so many of some caliber, and says of which;
"50 rounds 9mm", which nothing holds just so, what holds more, and "500 rounds 9mm" says the most one holds.
`?in=<category>&q=<words>` in the address is what is chosen and typed.

**A product's picture stands on a print bed** (`.stage` in `home.css`), an ellipse drawn as the camera of the pictures sees a circle on the ground. A product's numbers there
(`#cartridge-slider .stage { --over: …; }`) belong to its shape, and to the pictures' angle and crop. `../tools/pictures.js` prints that rule whole after it has taken the product's pictures: put it in, or the product jumps when the
live 3D takes over. How big it all is on a card of any width (`--k`) and how high it stands (`--up`) follow from them, by one rule for all products, whether they fill the card's width or its height. So does `--low` in `docs.css`, how much of a picture's height 9mm takes (the air over it is left out on a product's
page), and `--sink`, how much of the air under it: all of a product's calibers are cut out by one frame, so a new caliber or another crop changes it.

**The live 3D** (`spin.js`) comes once the page is there. It is drawn by the viewer's own scripts, those listed in `index.html`'s `<template id="space">`: a new one they need goes in that list. One canvas
that is never shown (`#view`) draws for all cards, and each card gets its picture on a canvas of its own, over the bed, which `spin.js` draws there too. The bed turns, not the camera, so the light stays where it is.
Every time and pace stands in one table, `T`, at the top of the file (how it turns by hand is the viewer's too: `HAND` in `../viewer/space.js`), and the room left around a product in `ROOM` (the px of `--k` and `--up` in `home.css` are the same); a product's sizes, parts and what slides come from its config, and only `POSES`, the side it is seen from and what it does in its pictures,
is written by hand: it has to match `TURNS` and `T` in `../tools/pictures.js`. The pictures stay without a graphics card, with a wish to save data, and when a file doesn't come; they are back when the browser takes the graphics memory for good.
Nothing is drawn for a card out of sight, for a hidden tab, or while everything stands still. On a device too slow for all of them only the card in hand moves, and the button says "Start turning": pressed, they
are tried again. "Stop turning" is remembered (`spin` in the browser's storage), and so is that somebody dragged once (`dragged`): then the hint is left out. With reduced motion it starts stopped, and nothing is animated;
"Start turning" is remembered only then.

**The docs** are the repository's own Markdown files. `../_layouts/default.html` is the page around them and `../_data/docs.json`
the list of pages, in reading order: add a new page there. A product's page has more in it: `frames`, `open` and `print` (its picture and its buttons), and for its card on the
home page `show` (the address in the viewer of what the picture shows), `text` (its sentence) and `words` (other names people look for it by).

**A fold** in a doc holds what explains or tells the history, never what to print, a warning or what is untested. Its heading is in its summary, so it is seen while the fold is closed.
The empty lines and both `markdown="1"` are needed: GitHub wants the ones, Jekyll the others.

```
<details markdown="1">
<summary markdown="1">

## Earlier versions

</summary>

The text, in Markdown, with headings of its own if it needs them.

</details>
```

Every way to a heading opens the fold it is in (`Site.unfold`, `docs.js`): a link, an address, the search, the way back. On paper all are open. What one opened is open again after a reload and on the way back, not on a new visit. `node tools/site_test.js docs` tests it.

**What moves.** A page opens once, then it is still; what goes on moving is the products. Scrolling moves nothing: only the navbar gets its ground, once the page is scrolled (`.top` on the root says that it isn't). What is
pointed at or pressed changes its colour and its light, never its place or size. Every time and curve is a variable at the top of `site.css`, also for scripts (`Site.timeOf("--glide")`); a page has none of its own:

| Variable | For |
|---|---|
| `--open`, `--lamp` | The page opens: the headline rises, the products grow on their beds; the light behind them. Plain CSS, so without JavaScript too. Not on the way back to a page (`.back`), nor for a card that was filtered away (`.still`) |
| `--glide`, `--leave` | The home page's cards go to their new places; those that are filtered out fade |
| `--swap`, `--grow`, `--in` | The viewer's card: the old words fade, its edge goes to the new height, the new words come |
| `--menu`, `--quick`, `--bar` | Menus, the search and the mark of what is chosen; what is pointed at or pressed; the navbar's ground |
| `--wait`, `--round` | Before a load is said to be one, and its ring |
| `--spring`, `--out` | The curves: a damped spring that goes 4 % too far once, and a plain slowing down |

`Site.flow(elements, change)` does `change()` and lets those of the elements that are still there glide from where they were, by their transform alone, so the live 3D in them goes on. New ones fade in; those that are gone fade where
they stood, `inert` and out of reach at once. Called again in the middle of it, each goes on from where it is. The elements may have no `translate`, `scale` or `opacity` of their own. `Site.move(element, from, time, curve)` is one
movement from these looks to its own. Both change things at once with reduced motion and in a hidden tab. `Site.opened` is when the opening is over: the live 3D waits for it. `node tools/site_test.js motion cardmotion` tests all of it.

**Beside the text** a page keeps `--gutter` free: 20 px, and more on a phone held sideways, whose notch would cover it. Use it instead of a number.

## After a change

- `python3 tools/pages.py` writes what the pages share, so nothing is typed twice: the home page's cards and the tables in `../docs/README.md` (from the configs), the products in the navbar's menu, the navbar and the foot of
  the docs and the 404 page (from `index.html`), and `search.json`, the docs' text for the search.
- `python3 tools/stamp.py` puts each file's fingerprint in the links to it, so that a browser with the old files asks for the new ones. `python3 tools/check.py`
  fails when one of the two is out of date; `python3 tools/build_all.py` runs all three.
- `node tools/pictures.js http://localhost:8000/` makes the pictures in `../assets/site/` and the link preview again, from the viewer (it needs Playwright). Only needed after a
  change to how a product looks, or for a new caliber: all of a product's calibers are seen from one place, so they are taken together. A name after the address takes only that one (`slider`, `wall`: the script's head lists them). When it prints other shapes than `shots.js` has
  in `FRAMES`, change them there; it also prints the rule for the pictures' place on the print bed, for `home.css`.

To see the docs as GitHub Pages makes them: `gem install github-pages`, then `jekyll serve` in the repository. The home page and the viewer need only
`python3 -m http.server`.
