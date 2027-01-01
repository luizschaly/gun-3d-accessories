"use strict";
// What the command palette (Ctrl K, site/site.js) can do on this page: its pages, products, calibers and tools, as they are now.
Site.commands("Do", () => {
  if (!cfg || $("modes").inert) return [];
  const here = [], add = (title, id, icon, keys, words) => { const b = $(id); if (!b.hidden && !b.closest(".off")) here.push({ title, icon, keys, words, run: () => b.click() }); };
  if (tryOK() && mode === "try") add("Drop it", "tdrop", "try", "", "fall let go");
  if (mode === "current" && !$("apartl").hidden) here.push({ title: "Take it apart", icon: "apart", keys: "E", words: "explode", run: () => tool("apart") });
  here.push({ title: "Cut it open", icon: "section", keys: "X", words: "section slice", run: () => tool("cut") }); add("Hologram", "holotool", "holo", "T", "transparent see-through moving parts"); add("Measure", "measure", "measure", "M", "distance size"); add("The first view again", "reset", "fit", "0", "reset fit camera");
  if (mode === "current" && shown && shown.c.open || mode === "try" || mode === "custom" && Custom.slides) here.push({ title: mode === "custom" ? Custom.slides : mode === "current" && allOut(shown.c, shown.layers).length > 1 ? "Top drawer out or in" : "Drawer out or in", icon: "box", keys: "O", words: "open close shut pull", run: drawerKey });
  if (Pieces.able()) { add("Select pieces", "tselect", "select", "", "isolate only hide pick several box"); add("Pieces", "tpieces", "pieces", "", "parts groups list hide show find"); add("Show all pieces", "pshow", "eye", "Shift H", "unhide isolate everything"); }
  add("Friction", "trub", "friction", "", "rub drag force newton slide coefficient");
  if (mode === "live") { add("Drop a mixed handful in", "lmix", "try", "", "cases pour"); add("Empty the machine", "lempty", "trash", "", "clear reset"); }
  if (mode === "playground") here.push({ title: "Stress", sub: SH.on ? "On" : "Off", icon: "stress", on: SH.on, words: "strength load carries weight shelf board", run: () => $("pload").click() });
  if (mode === "custom" && $("xdown").checkVisibility({ visibilityProperty: true })) here.push({ title: "Download STL", sub: "As one ZIP", icon: "download", words: "print files custom", run: () => $("xdown").click() });
  if (buildOK() && mode !== "custom") here.push({ title: "Add to printing list", sub: mode === "playground" ? "The whole wall" : cal && cal.name, icon: "plus", words: "print order download 3mf plates", run: () => $("toadd").click() }, { title: "How it goes together", sub: "In the printing guide", icon: "build", words: "steps assemble build it buy filament files stl", run: () => { location.href = Adding.see(); } });
  if (mode === "playground") here.push({ title: "Print list", sub: "The whole wall’s files", icon: "download", words: "download 3mf stl files", run: () => Card.go("prints", { from: $("wprints") }) });
  here.push({ title: "Copy a link to this view", icon: "link", words: "share address", run: () => $("share").click() }, { title: Card.folded ? "Show the card" : "Hide the card", icon: "panel", keys: "P", words: "panel put away", run: () => Card.fold() });
  return here;
}, true);
Site.commands("Look", () => !cfg ? [] : [...[...$("look").options].map(o => ({ title: o.text, sub: "How it is drawn", icon: "sliders", on: $("look").value === o.value, words: "style view", run: () => { $("look").value = o.value; $("look").onchange(); sync(); } })),
  ...[["edges", "Edges"], ["ghost", "See-through"], ["grid", "Floor grid"]].map(([id, title]) => ({ title, sub: $(id).checked ? "On" : "Off", icon: "sliders", on: $(id).checked, words: "view option", run: () => $(id).click() }))], true);
Site.commands("Caliber", () => cfg && !cfg.simulation && set ? set.calibers.map(c => ({ title: c.name, sub: plural(c.capacity || 0, "round"), color: c.color, on: cal === c && mode !== "playground", run: () => mode === "playground" ? $("pcals").querySelector(`[data-id="${c.id}"]`).click() : select(c.id) })) : [], true);
Site.commands("Go to", () => !cfg ? [] : [...$("modes").children].filter(b => !b.hidden && b.getAttribute("aria-pressed") !== "true").map(b => ({ title: b.textContent, sub: b.title || b.dataset.about || "", icon: { "m-current": "editor", "m-play": "wall", "m-try": "try", "m-sim": "simulate", "m-live": "try", "m-custom": "measure" }[b.id], run: () => b.click() })), true);
Site.commands("", () => byCategory().map(([name, goods]) => [name, goods.map(p => ({ title: p.name, sub: p === PRODUCT ? "The one shown" : "Another product", icon: "box", on: p === PRODUCT, words: name, run: () => pickProduct(p) }))]));
