"use strict";
// Last: start once every other script has run. Until then the page is inert: a click or a key would call what isn't there yet.
$("app").inert = false;
new ResizeObserver(() => { relayout(true); sheetTo(); redraw(); }).observe(canvas);
let dockWas = ""; const changed = new ResizeObserver(() => {
  const h = $("dock").offsetHeight + "px", sheet = sheetOn(); if (!sheet && h !== dockWas) $("app").style.setProperty("--dock", dockWas = h);
  glide(); if (sheet && !SHEET.drag) sheetTo(); else relayout();
});
for (const id of ["top", "rail", ...Object.keys(TOOLS), "legend", "dock", "side", "sheet"]) changed.observe($(id));
if (!gl) $("open").innerHTML = '<p>This browser can\'t draw the models: it needs WebGL 2. Update it, or turn on hardware acceleration in its settings.</p>', $("open").hidden = false;
else boot();
