"use strict";
// Last: start once every other script has run. Until then the page is inert: a click or a key would call what isn't there yet.
$("app").inert = false;
new ResizeObserver(() => { relayout(true); sheetTo(); redraw(); }).observe(canvas);
const changed = new ResizeObserver(() => {
  dockAside(); glide(); if (sheetOn() && !SHEET.drag) sheetTo(); else relayout();
});
// The colours and the note about the grid stand at the dock's left: it moves aside for them. Without room for that they go above it (.crowded).
let aside = "";
function dockAside() {
  const app = $("app"), side = $("side").offsetWidth, room = canvas.clientWidth - (side && side + 14), w = $("dock").offsetWidth, left = (room - w) / 2;
  const push = Math.max(0, ($("legend").offsetWidth ? 260 : 134) - left), alone = !$("sheet").offsetWidth, fits = left + push + w <= room - 10;      // alone: not in the small screens' sheet
  const now = `--dock:${$("dock").offsetHeight}px;--push:${fits ? push : 0}px`; app.classList.toggle("crowded", !alone || !fits); if (alone && now !== aside) app.style.cssText = aside = now;
}
for (const id of ["top", "rail", ...Object.keys(TOOLS), "legend", "dock", "side", "sheet"]) changed.observe($(id));
if (!gl) $("open").innerHTML = '<p>This browser can\'t draw the models: it needs WebGL 2. Update it, or turn on hardware acceleration in its settings.</p>', $("open").hidden = false;
else boot();
