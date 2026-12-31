"use strict";
// Last: start once every other script has run. Until then the page is inert: a click or a key would call what isn't there yet.
$("app").inert = false;
new ResizeObserver(() => { relayout(true); redraw(); }).observe(canvas);
const changed = new ResizeObserver(() => { for (const [name, px] of [["--card", $("card").offsetHeight], ["--tools", $("tools").offsetWidth]]) document.body.style.setProperty(name, px + "px"); glide(); relayout(); });
for (const id of ["top", "card", "pbar", "tools"]) changed.observe($(id));
if (!gl) { $("app").classList.add("flat"); $("open").innerHTML = '<p>This browser can\'t draw the models: it needs WebGL 2. Update it, or turn on hardware acceleration in its settings. The steps on the card work without, and so does the <a href="print.html">printing guide</a>.</p>'; $("open").hidden = false; }
boot();
