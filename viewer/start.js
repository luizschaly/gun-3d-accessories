"use strict";
// Last: start once every other script has run.
new ResizeObserver(() => { relayout(true); sheetTo(); redraw(); }).observe(canvas);
const changed = new ResizeObserver(() => { $("app").style.setProperty("--dock", $("dock").offsetHeight + "px"); glide(); if (sheetOn() && !SHEET.drag) sheetTo(); else relayout(); });
for (const id of ["top", "rail", ...Object.keys(TOOLS), "dock", "side", "anim"]) changed.observe($(id));
if (!gl) $("open").innerHTML = '<p>This browser can\'t draw the models: it needs WebGL 2. Update it, or turn on hardware acceleration in its settings.</p>', $("open").hidden = false;
else boot();
