"use strict";
// The parts by hand: pulling drawers in and out with the pointer (the Editor, Stress and the playground), and in the Editor
// taking the product apart, picking a part, hiding parts and the list of them.
// Flags in the address: "shut" or "out<mm>-<mm>…" (the drawers, bottom box first), "apart<percent>", "hide<n>-<n>…" (which
// parts of the list). Old links' "exploded" and "nocas" (no supports) still work.

// ------------------------------------------------------------------ where every part is
const DRAWERS = { out: null };                         // how far each box's drawer is out, mm, bottom box first; null: the top one all the way, as the page opens
const APART = { by: 0 };                               // 0 together, 1 apart
const travel = c => c.open ? Math.hypot(...c.open) : 0;
const outOf = (c, k, layers) => DRAWERS.out ? Math.min(DRAWERS.out[k] ?? 0, travel(c)) : k === layers - 1 ? travel(c) : 0;
// How far a part of layer k goes when a stack of trays comes apart: pads, rounds, supports and lids in the order they go in
const LIFT = { tray: 0, part: 26, rounds: 46, support: 90, lid: 118 };
const lifted = (c, kind, k) => c.layer_pitch && !c.open ? [0, 0, LIFT[kind] + 128 * k] : NOWHERE;
function arrange() {
  if (!shown) return;
  const { c, layers } = shown, full = travel(c), by = c.layer_pitch && mode === "current" ? APART.by : 0;
  for (const it of items) if (it.base) {
    let out = NOWHERE;
    if (it.slides) {
      out = c.open.map(v => v / full * outOf(c, it.layer, layers));
      if (by && c.explode && it.layer === layers - 1) out = out.map((v, a) => v + (c.explode.drawer[a] - v) * by);      // boxes: only the top one comes apart
    }
    it.off = it.base.map((v, a) => v + out[a] + it.ex[a] * by);
  }
  redraw();
}
function partFlags(fl) {                               // from the address
  const has = re => (fl.find(f => re.test(f)) || "").match(/\d+/g), out = has(/^out\d/), by = has(/^apart\d/), hide = has(/^hide\d/);
  DRAWERS.out = fl.includes("shut") ? [0, 0, 0] : out ? out.map(Number) : null;
  APART.by = fl.includes("exploded") ? 1 : by ? Math.min(1, by[0] / 100) : 0;
  HIDDEN.clear(); toHide = hide ? hide.map(n => (_, i) => i === n - 1) : fl.includes("nocas") ? [p => p.kind === "support" || p.kind === "lid"] : [];
}
let toHide = [];                                       // what the address hides, until the parts are there
function partFlagsNow(c) {
  const layers = layersOf(c), out = Array.from({ length: layers }, (_, k) => Math.round(outOf(c, k, layers))), hide = shown && shown.c === c ? partRows().flatMap((p, i) => HIDDEN.has(p.name) ? i + 1 : []) : [];
  return [c.open && DRAWERS.out && (out.some(v => v) ? "out" + out.join("-") : "shut"), APART.by && c.layer_pitch && "apart" + Math.round(APART.by * 100), hide.length && "hide" + hide.join("-")].filter(Boolean);
}
function partsShown() {                                // the parts are on screen, or new ones came: put them in place
  if (toHide.length) { partRows().forEach((p, i) => { if (toHide.some(f => f(p, i))) HIDDEN.add(p.name); }); toHide = []; }
  $("apart").value = APART.by * 100; apartSays(); arrange();
  if (!items.some(it => it.name === PICK)) PICK = null;
  markPick(); pickBar(); if (tab === "partlist") partList();
}
const apartSays = () => { $("apartv").textContent = Math.round(APART.by * 100) + " %"; press($("aparttool"), APART.by > 0); $("apart").style.setProperty("--f", APART.by); };
$("apart").oninput = () => { APART.by = $("apart").value / 100; apartSays(); arrange(); };
$("apart").onchange = () => { saveCurrentHash(); frameAll(true); };

// ------------------------------------------------------------------ a drawer under the pointer
// It follows the pointer along its rails, glides on a little when let go, and clicks shut over the last few millimetres.
// H: {p: the point held, a: the way out, mm, full, x, y: where the pointer took it, set(mm), start(), done()}
const CLICK = 4;
function drawerAt(e) {
  if (MS.on || ED.on) return null;
  if (mode === "playground") return playDrawerAt(e);
  if (mode !== "current" && mode !== "stress" || !shown || !shown.c.open || mode === "current" && APART.by) return null;
  const hit = pickPoint(e), { c, layers } = shown, full = travel(c);
  if (!hit || !hit.it.slides || e.pointerType !== "mouse" && !/front$/i.test(hit.it.name)) return null;      // a finger pulls the front: beside it, it turns the view
  const k = hit.it.layer;
  return { k, p: hit.at, a: c.open.map(v => v / full), full, x: e.clientX, y: e.clientY, mm: outOf(c, k, layers),
    set(mm) { if (!DRAWERS.out) DRAWERS.out = Array.from({ length: layers }, (_, n) => outOf(c, n, layers)); DRAWERS.out[k] = mm; if (shown && shown.c === c) { arrange(); if (mode === "stress") stressSoon(); } }, done: drawerDone };
}
function drawerDone() {                                // it went out of the picture: all of it in view again, unless someone zoomed in
  if (mode === "stress") stressHash(); else saveCurrentHash();
  const b = bounds(items.filter(visible)), [x, y, w, h] = cam.free; if (!b || cam.dist < cam.fit * 0.9) return;
  for (let i = 0; i < 8; i++) { const s = toScreen([0, 1, 2].map(a => b[i >> a & 1][a])); if (!s || s[0] < x || s[1] < y || s[0] > x + w || s[1] > y + h) { frameAll(true); return; } }
}
function drawerPull(H, e) {
  if (!H.on) { H.on = true; H.from = H.mm; H.v = 0; H.t = performance.now(); if (H.start) H.start(); cancelAnimationFrame(gliding); canvas.style.cursor = "grabbing"; }
  const now = performance.now(), mm = Math.max(0, Math.min(H.full, H.from + along(e, H.p, H.a, H.y)));
  H.v = 0.6 * H.v + 0.4 * (mm - H.mm) / Math.max(4, now - H.t); H.t = now; H.mm = mm; H.set(mm < CLICK / 2 ? 0 : mm);
}
function drawerLet(H) {
  const on = performance.now() - H.t < 60 && !calmed.matches ? H.v * 130 : 0, to = Math.max(0, Math.min(H.full, H.mm + on));
  canvas.style.cursor = ""; drawerGo(H, to < CLICK ? 0 : H.full - to < CLICK ? H.full : to);
}
let gliding = 0;
function drawerGo(H, to, ms = 260) {                   // to a place, easing out
  const from = H.mm, t0 = performance.now(); cancelAnimationFrame(gliding);
  const step = now => { const f = calmed.matches || from === to ? 1 : Math.min(1, Math.max(0, now - t0) / ms); H.set(from + (to - from) * (1 - (1 - f) ** 3)); if (f < 1) gliding = requestAnimationFrame(step); else H.done(); };
  step(t0);
}
function drawerKey() {                                 // the O key: the top drawer out or in, for when there is no pointer
  if (ED.on) return;
  if (mode === "try") { tryDrawer(); return; }
  if (mode !== "current" && mode !== "stress" || !shown || !shown.c.open || mode === "current" && APART.by) return;
  const { c, layers } = shown, k = layers - 1, full = travel(c), out = Array.from({ length: layers }, (_, n) => outOf(c, n, layers));
  drawerGo({ mm: out[k], set(mm) { out[k] = mm; DRAWERS.out = out; arrange(); if (mode === "stress") stressSoon(); }, done: drawerDone }, out[k] > full / 2 ? 0 : full, 520);
}

// ------------------------------------------------------------------ picking a part
let PICK = null, over = null, inList = null;           // the picked part's name; the drawer the pointer is over; the part whose row of the list it is over
const tintRGB = () => cal ? hex(cal.color).map(v => v * 0.62 + 0.38) : [1, 1, 1];      // near --tint (viewer.css)
const markPick = () => { for (const it of items) it.mark = mode === "current" && !ED.on && (it.name === PICK || it.name === inList); redraw(); };
function partPick(name) {
  if (PICK === name && !name) return;
  PICK = name; markPick(); pickBar(); if (tab === "partlist" && mode === "current") partMarks();
}
function partClick(e) {
  if (ED.on) { editClick(e); return; }
  const hit = pickPoint(e), name = hit && hit.it.name;
  partPick(name && name !== PICK ? name : null);
}
function partZoom(e) {                                 // closer to what is under the pointer; false: nothing is
  const hit = pickPoint(e); if (!hit) return false;
  if (ED.on) { frameAll(true, boxOf(ED.it), 600); return true; }
  partPick(hit.it.name); partLook(); return true;
}
const partLook = () => { const b = bounds(items.filter(it => it.name === PICK)); if (b) frameAll(true, b, 600); };
let hovering = 0;
function partHover(e) {                                // over a drawer: it can be pulled
  if (hovering || !shown) return;
  hovering = requestAnimationFrame(() => {
    hovering = 0; if (mode !== "current" && mode !== "stress" || ptrs.size) return;
    if (ED.on) { editHover(e); return; }
    const H = drawerAt(e), k = H ? H.k : null; if (k === over) return;
    over = k; canvas.style.cursor = H ? "grab" : MS.on ? "crosshair" : "";
  });
}
const partHide = name => { if (!HIDDEN.delete(name)) HIDDEN.add(name); if (HIDDEN.has(PICK)) PICK = null; partsChanged(); };
const alone = () => { const all = partRows().map(p => p.name).filter(n => n !== PICK); return all.length > 0 && all.every(n => HIDDEN.has(n)); };
function partAlone() {                                 // only the picked part, or everything again
  const was = alone(); HIDDEN.clear();
  if (!was) for (const p of partRows()) if (p.name !== PICK) HIDDEN.add(p.name);
  partsChanged(); frameAll(true);
}
function partsChanged() { markPick(); pickBar(); if (tab === "partlist") partList(); saveCurrentHash(); }
const showAll = () => { HIDDEN.clear(); partsChanged(); frameAll(true); };
function partKey(k, shift) {                           // H hide, Shift+H show all, I only this one, Z closer to it, C change it
  if (ED.on) return editKey(k, shift);
  if (k === "h" && shift) showAll(); else if (!PICK) return false; else if (k === "h") partHide(PICK); else if (k === "i") partAlone(); else if (k === "z") partLook(); else if (k === "c") editOn(PICK); else if (k === "escape") partPick(null); else return false;
  return true;
}

// ------------------------------------------------------------------ what the parts weigh, and the list of them
// A printed part's grams: the slicer's figure (print_parts), or its model's (mass_g, supports.mass_g_petg), in proportion when it was changed (edit.js); null: not printed
function partGrams(c, p) {
  const at = p.file || p.src && p.src.file || (p.kind === "tray" ? c.files[$("variant").value] || c.files.insert : ((c.parts || []).concat(c.supports ? c.supports.items : []).find(q => q.name.replace(/, (front|back)$/, "") === p.name) || {}).file);
  const g = gramsMade(c, p); return g && g * grown(at);
}
function gramsMade(c, { name, kind, part }) {
  if (kind === "part" && part.g) return part.g;
  if (c.print_parts) { const as = kind === "tray" ? /drawer$/i : null, p = c.print_parts.find(p => !p.once && (as ? as.test(p.name) : p.name.replace(/ \(.*/, "") === name)); return p && p.g || null; }
  if (kind === "tray") { const m = c.split && c.split.mass_g; return name === "Tray half" ? m.half : name === "Front half" ? m.front : name === "Back half" ? m.back : c.mass_g ? c.mass_g[$("variant").value] ?? c.mass_g.insert : null; }
  const g = c.supports && c.supports.mass_g_petg;
  return g && kind !== "part" ? (kind === "lid" ? g["centre-cassette-lid"] : /cassette/i.test(name) ? g["centre-cassette"] : g["rail-columns"]) : null;
}
// The parts by name, in the order they are drawn: {name, kind, n, g (each), col, m}
function partRows(list = items, c = cal) {
  const rows = new Map();
  for (const it of list) {
    if (!it.name || it.overlay) continue;
    if (rows.has(it.name)) { if (it.kind !== "rounds") rows.get(it.name).n++; continue; }
    rows.set(it.name, { name: it.name, kind: it.kind, n: it.kind === "rounds" ? layersOf(c) * roundsWanted() : 1, g: it.kind === "rounds" ? c.round_g : partGrams(c, it), col: it.col, m: it.m, it });
  }
  return [...rows.values()];
}
const grams = g => g < 1000 ? `${g1(g)} g` : `${(g / 1000).toFixed(2)} kg`;
function partList() {
  const rows = partRows(), seen = rows.filter(p => !HIDDEN.has(p.name)), sum = seen.reduce((a, p) => a + p.n * (p.g || 0), 0), all = size(bounds(items.filter(visible))), css = c => `rgb(${c.map(v => Math.round(v * 255)).join(" ")})`;
  fill($("partlist"), `<ul class="parts-list">${rows.map((p, i) => `<li><button class="pickrow" id="pl${i}" data-pick="${esc(p.name)}"><i class="swatch" style="background:${css(p.col)}"></i><span>${esc(p.name)}</span>${p.n > 1 ? `<small class="num">×${p.n}</small>` : ""}${changesTo(p.it.src && p.it.src.file) ? "<small>changed</small>" : ""}</button><span class="num soft">${p.g ? grams(p.g * p.n) : ""}</span>
    <button class="btn icon bare" id="pe${i}" data-eye="${esc(p.name)}"></button></li>`).join("")}</ul>
    ${facts([["Weight", sum && `${grams(sum)}${seen.some(p => p.kind === "rounds") ? ", rounds included" : ""}`], ["Size", all && all]])}
    <p class="note">${sum ? (cal.print_parts ? "Printed parts weigh what the slicer says. " : "Printed parts weigh what their models say. ") : ""}Pick a part here or on the model${rows.some(p => editable(p.it)) ? ", then Edit to change its shape" : " to see it alone"}.</p>`);
  partMarks();
}
function partMarks() {
  for (const b of $("partlist").querySelectorAll("[data-pick]")) press(b, b.dataset.pick === PICK);
  for (const b of $("partlist").querySelectorAll("[data-eye]")) { const off = HIDDEN.has(b.dataset.eye); if (b.dataset.off !== String(off)) { b.innerHTML = icon(off ? "hidden" : "eye"); b.dataset.off = off; } b.title = (off ? "Show " : "Hide ") + b.dataset.eye; b.setAttribute("aria-label", b.title); b.closest("li").classList.toggle("away", off); }
}
const listOver = name => { if (name !== inList) { inList = name; markPick(); } };      // its part lights up on the model
$("partlist").onpointerover = e => { const row = e.pointerType === "mouse" && e.target.closest("li"), b = row && row.querySelector("[data-pick]"); listOver(b ? b.dataset.pick : null); };
$("partlist").onpointerleave = () => listOver(null);
$("partlist").onclick = e => { const b = e.target.closest("button"); if (!b) return; if (b.dataset.eye) partHide(b.dataset.eye); else partPick(b.dataset.pick === PICK ? null : b.dataset.pick); };
// The line over the dock: the picked part with what can be done to it, or how many parts are hidden
function pickBar() {
  const el = $("pick"), on = mode === "current", rows = on ? partRows() : [], p = rows.find(r => r.name === PICK), gone = rows.filter(r => HIDDEN.has(r.name)).length;
  if (mode === "stress" && ST.spot && stressKg()) { el.hidden = false; el.innerHTML = `<b>${stressKg()} kg</b><span class="soft">on 2 × 2 cm</span><span class="acts"><button class="btn bare" data-do="spread">Spread it out</button></span>`; return; }
  if (ED.on && on) {
    const E = ED.on, step = (id, name, list, key) => `<button class="btn icon bare" data-do="${id}" title="${name} (${key})" aria-label="${name}"${list.length ? "" : " disabled"}>${icon(id)}</button>`;
    el.hidden = false; el.innerHTML = `<b>${esc(ED.it.name)}</b><span class="soft num">${E.ops.length ? plural(E.ops.length, "change") : "unchanged"}</span><span class="acts">${step("undo", "Undo", E.undo, "Ctrl+Z")}${step("redo", "Redo", E.redo, "Ctrl+Shift+Z")}<button class="btn bare" data-do="done" title="Leave the tools (Esc)">Done</button></span>`; return;
  }
  el.hidden = !p && !gone;
  if (p) el.innerHTML = `<b>${esc(p.name)}</b><span class="soft num">${[size([p.m.min, p.m.max]), p.g && grams(p.g) + (p.n > 1 ? " each" : "")].filter(Boolean).join(", ")}</span><span class="acts">${editable(p.it) ? '<button class="btn bare" data-do="edit" title="Change its shape (C)">Edit</button>' : ""}<button class="btn bare" data-do="alone" title="Hide everything else (I)">${alone() ? "Show all" : "Only this"}</button><button class="btn bare" data-do="hide" title="Hide it (H)">Hide</button><button class="btn bare" data-do="zoom" title="Closer to it (Z)">Zoom in</button><button class="btn icon bare" data-do="none" title="Let go (Esc)" aria-label="Let go">${icon("close")}</button></span>`;
  else if (gone) el.innerHTML = `<span class="soft">${plural(gone, "part")} hidden</span><span class="acts"><button class="btn bare" data-do="all" title="Shift+H">Show all</button></span>`;
}
$("pick").onclick = e => { const b = e.target.closest("button"); if (b) ({ edit: () => editOn(PICK), done: () => editOff(), undo: () => editBack("undo", "redo"), redo: () => editBack("redo", "undo"), alone: partAlone, hide: () => partHide(PICK), zoom: partLook, none: () => partPick(null), all: showAll, spread: () => stressSpot(null) })[b.dataset.do](); };
