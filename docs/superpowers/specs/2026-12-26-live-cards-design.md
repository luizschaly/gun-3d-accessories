# Live, spinning 3D in the product cards: design

Approved in chat on 2026-12-26 ("Build live 3D cards", after a concept picture). It adds to `2026-12-25-product-browser-design.md`, whose page, words
and rules stay as they are.

## Why

The owner wants the cards' pictures to be 3D renders that spin, with some invention. The products are printed things that do something: the card shows
both, printing and doing.

## What one sees

1. Each card's product stands on a round print bed that turns, about 16 seconds a turn. The light stays where it is, so reflections run over the parts.
2. A side with nothing to show goes by quicker: the slider's back at about two and a half times the pace of its front.
3. Facing the visitor it does its job: the slider's drawer opens and shuts again, the trays lift apart and settle, the sorter turns its crank and sorts a recorded pour.
4. Choosing a caliber prints the new box on the bed, layer by layer, in its colour; then the rounds go in.
5. Pointing anywhere at a card, or reaching it with the keyboard: its product comes round to its best side, does its job and waits there.
6. Dragging turns it by hand, in any direction; let go, it coasts to a stop, waits 3 seconds and turns on by itself. "Drag to turn" says so until it was done once.
7. One button stops and starts the turning of all cards, and is remembered.
8. A click that isn't a drag opens the product in 3D.

## Rules

- The pictures of `assets/site/turn/` come first and stay where there is no 3D, no graphics card, a wish to save data, or an error. The change-over shows no gap.
- With reduced motion nothing moves by itself, and nothing is animated; dragging still works, and the button can start the turning.
- Rounds, print time and filament are always there, never only on hover.
- Nothing is drawn for a card that is out of sight, for a hidden tab, or while everything stands still. A device that can't keep up gets less light detail, then only the
  card pointed at moves.
- A finger moving up or down over a card scrolls the page.
- The home page asks for at most 1.2 MB in all, the 3D's part only after the page is there.
- The viewer's drawing code is shared, not copied, and the viewer looks and works as before.

## Approaches considered

- **Live 3D, one drawing surface for all cards (chosen).** Free turning, sharp, does things while it turns. 0.7 MB for three cards; needs a graphics card.
- A viewer in a frame for each card: nothing new to write, but three whole viewers and three drawing surfaces, of which browsers allow few.
- Pictures of a full turn: works everywhere, but one fixed loop, softer, and no printing or opening on the way.

## Not measured

How smoothly it runs on a phone: the machine this is built on has no graphics card. The owner tries it.
