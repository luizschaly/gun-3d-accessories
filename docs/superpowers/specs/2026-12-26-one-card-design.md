# One card, and calm motion: design

Approved in chat on 2026-12-26 ("build everything", after a concept picture of Build it and a list of rules). It adds to the two designs before it; where they differ, this one holds.

## Why

The owner: "do a redesign of most parts, try to only show 1 card at a time on the build it tab, dont show too much information at a time", with the motion modelled on resend.com. Today each page of the viewer shows two or three
panels at once, some with twenty rows of facts.

## One card

The viewer shows the model, the navbar and **one card**: at the right, at the bottom, 384 px wide, as tall as what is in it; on a phone at the bottom, across the screen, at most 60 % of its height, the model framed above it.
The card shows one *face* at a time. A page opens with its main face; anything else is a face behind a button, with a back button at its top. Nothing opens beside or over the card.

A main face has: a title, at most one sentence, at most two or three figures, the page's own controls, one main button. Nothing else.

| Page | Main face | Behind it |
|---|---|---|
| Build it | what is built ("9mm Luger, standard drawer") and "3 of 34"; progress in three parts (get, print, put together); the step's title, one sentence, time and grams, "Download 3MF", back, play, next | *What to build* (caliber, drawer, boxes, split); *All steps*; *a piece* (how to print it); *Files*; *Rounds and nozzle* (the plan) |
| Editor, Model | caliber's name, "Holds 50 rounds"; the line-up; drawer, rounds | *Details*; *Parts*; *a part* (picked: hide, see through, change, stress); *Change it* (the editing tools); *Stress* (with its colours) |
| Try it | "830 g"; Drop it, Restart, sound | *What to try* (caliber, drawer, boxes, rounds, base); *What it weighs*; |
| Playground (boxes) | "7 boxes", rounds and time; the line-up for the next box; Add / Remove; undo, clear | *Boxes*; *Print list*; *Options* (drawer, stress, bases and keys, what it stands on) |
| Simulate | "Pour 1 of 32", how many are sorted; the boxes; time, play, speed, next pour | *What went wrong*; *All pours*; *Look closer* |
| The sorter's own playground | what is in it; the cases to drop; by itself / by hand; Mixed handful, Empty it | *Results*; *Look closer* |
| Everywhere | | *View* (one button in the card's top line): take apart, cut, measure, first view, style, edges, grid, keys |

- **A piece on the print bed:** pointing at it shows its face in the card while the pointer is on it; the card doesn't move. A click or a tap keeps it until Back, Esc or another piece. By keyboard: the step names its pieces as buttons.
- Every key, address and function of today stays, unless this table drops it: the side panel's button and the phone's three sheet heights go, the "Files" button of the navbar becomes a face of Build it ("All files", from *All steps* and *a step*).
- Esc: a menu first, then back to the main face. The focus goes to a new face's title and returns to the button that opened it.
- A card can be put away to its title line ("Hide the card"), so nothing covers the model.
- A step's sentence is its first clause; when there is more, "More" shows it.

## Motion

Measured on resend.com on 2026-12-26: one opening, then stillness; nothing appears by scrolling; what moves are the products' own demonstrations; new things land with a small spring; menus and buttons answer in 0.15 to 0.2 s. The same here:

| When | What | How long |
|---|---|---|
| A page of the site opens | the headline block rises 16 px and fades in, once; the lamp's light comes up | 1 s ease-in-out; light 0.5 s |
| The home page opens | the products on their beds grow from 0.9 and fade in, with the headline | 1 s |
| Filtering, another category | cards glide to their new places; new ones fade in from 0.96; leaving ones fade | spring, 0.65 s, 4 % over; leaving 0.15 s |
| The card changes its face | old content fades; the card's height springs; the new content rises 6 px and fades in | 0.12 s; 0.45 s; 0.25 s |
| The next step | the title and sentence change the same way; the progress fills | 0.25 s |
| Menus, the search palette | from 0.98 and 4 px below | 0.16 s |
| Hover, press | colour and light only | 0.15 s |
| Scrolling | nothing; the navbar gets a dark, blurred ground and a hairline once the page is scrolled | 0.2 s |

With reduced motion: no movement and no scale; changes are immediate or a short fade. All durations and curves are variables in `site/site.css`.

## Approaches considered

- **One card with faces (chosen).** The model gets the screen; the same thing on a desktop and a phone, so the phone's sheet and its code go. One more click to what is behind.
- Keep the side panel, drop the dock and the floating card: less work, but still a wall of facts beside the model.
- Cards that travel to the piece pointed at: lively, but they cover the model and move under the pointer.

## Not in it

New products, new 3D functions, other colours or typefaces. The design notes ("essentials first, details folded") follow the first design.
