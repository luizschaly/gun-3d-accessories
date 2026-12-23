"use strict";
// Last: start once every other script has run.
new ResizeObserver(() => { relayout(true); sheetTo(); redraw(); }).observe(canvas);
const changed = new ResizeObserver(() => { glide(); if (sheetOn() && !SHEET.drag) sheetTo(); else relayout(); });
for (const id of ["top", "rail", "sectip", "opttip", "dock", "side", "anim"]) changed.observe($(id));
if (!gl) $("open").innerHTML = '<p>This browser has WebGL turned off, so the models can\'t be shown.</p>', $("open").hidden = false;
else boot();
