"use strict";
// Last: start once every other script has run.
new ResizeObserver(redraw).observe(canvas);
if (!gl) $("open").innerHTML = "<p>This browser has WebGL turned off, so the models can't be shown.</p>", $("open").style.display = "grid";
else boot();
