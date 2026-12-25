# Product browser, hover print card, smaller files: design

Approved in chat on 2026-12-25. Order of work: files first, then the browser, the print card, the other UI fixes.

## Why

The home page is a long show; the owner wants to land on the products. In Build it the print card fills the side panel all the
time. The repository is 57 MB, nearly all of it print files and the viewer's small models. The website has small faults found in
a scan of every page.

## Goals

1. **Smaller files, same shapes.** The generators write print files and viewer models more compactly. Measured on one tray, in memory:
   print files -29 % (triangles in strips, no trailing zeros, libdeflate), viewer models -50 % (triangles in strips), 35 % together. The STL files, the
   slicer estimates and the viewer's file format stay as they are.
2. **Product browser** in place of the landing page: a card per product with a preview that moves under the pointer, the caliber line-up
   above them, which recolours the page and changes each card's picture, figures and links. Three actions a card: open in 3D, print files, design notes.
3. **Print card on hover** in Build it's print steps: pointing at a piece on the bed lights it and opens its card beside it; a click or a tap
   pins it; the keyboard reaches it through the list of pieces. The side panel keeps one line: material, time, download.
4. **UI fixes**: step dots that can be tapped, one answer for the walls per nozzle, a summary that waits for the pour to end, caliber names that don't
   touch, one meaning for "Playground", the slider opening with its foam drawer full, design notes with the essentials first, headings in the viewer.

## Not in it

Rewriting git history. Changing any part's shape, or anything the engineering advice named. Live 3D on the home page. A storage calculator (Build it's
Plan page does that job). Publishing releases.

## Approaches considered

- Files: compact writing (chosen); print files moved to GitHub releases (saves more, but the Playground's print list fetches them from the site).
- Previews: pictures that turn with the pointer (chosen); live 3D (heavier, slow on phones). Pictures are taken per caliber, so that
  the card shows the box one chose: small ones, 1.2 MB in all at most.
- Old content: the calculator goes; the caliber table and what is tested move to the docs (chosen) or everything stays below the cards.

## Constraints

- The look is the site's own (`site/site.css`): black plates with lit edges, Archivo, the caliber's colour, the shelf. No new colours or typefaces.
- No build step and no new dependency on the site; Python may gain `deflate`.
- Every fit stays "not printed yet" in words. Scope: storage, presentation, sorting fired, empty cases.
- Works with a keyboard, on a phone, without WebGL and with reduced motion.
