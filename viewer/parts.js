"use strict";
// The parts by hand: pulling drawers in and out with the pointer (the Editor and the playground), and in the Editor
// taking the product apart, picking a part, and what can be done with it. What is out of sight, and the list of the parts, are select.js's.
// Flags in the address: "shut" or "out<mm>-<mm>…" (the drawers, from the bottom up), "apart<percent>". An old link's "exploded" still works.

// ------------------------------------------------------------------ where every part is
const DRAWERS = { out: null };                         // how far each drawer is out, mm, from the top one down, so that with more or fewer drawers each keeps its place from the top; null: the top one at its first stop, as the page opens
const APART = { by: 0 };                               // 0 together, 1 apart
const apartBy = c => c.layer_pitch && mode === "current" ? APART.by : 0;      // how far what is shown is apart
const nthDrawer = (c, layer, drawer) => layer * drawersOf(c).length + drawer;      // a drawer's number: from the bottom up, one frame after the other
const outOf = (c, k, layers) => { const down = nthDrawer(c, layers, 0) - 1 - k; return DRAWERS.out ? Math.min(DRAWERS.out[down] ?? 0, travel(c)) : down ? 0 : stopsOf(c)[0]; };      // k: by nthDrawer()
const allOut = (c, layers) => Array.from({ length: nthDrawer(c, layers, 0) }, (_, k) => outOf(c, k, layers));      // from the bottom up
const drawersFit = () => { if (DRAWERS.out) DRAWERS.out = allOut(cal, layersOf(cal)).reverse(); };      // those of what is chosen now: new ones are shut, and what one was at that is gone is forgotten
function drawerSet(down, mm) { if (!cal) return; DRAWERS.out ||= [stopsOf(cal)[0]]; DRAWERS.out[down] = mm; drawersFit(); arrange(); if (PS.name) stressStands(); }      // down: which one, from the top
function arrange() {
  if (!shown) return;
  const { c, layers } = shown, by = apartBy(c);
  for (const it of items) if (it.base) {
    let mm = it.slides ? outOf(c, nthDrawer(c, it.layer, it.drawer), layers) : 0;
    if (by && it.slides && c.explode && onTop(c, layers, it)) mm += (Math.hypot(...c.explode.drawer) - mm) * by;      // only the top drawer comes apart
    putOut(it, c, mm, { ...apartAt(c, it, by), ...(ED.on && it.src && it.src.file === ED.on.path && { free: 0 }) });      // the tools work on a part of a knob, in every drawer, as it was drawn: locked
  }
  redraw();
}
function partFlags(fl) {                               // from the address
  const has = re => (fl.find(f => re.test(f)) || "").match(/\d+/g), out = has(/^out\d/), by = has(/^apart\d/);
  DRAWERS.out = fl.includes("shut") ? [] : out ? out.map(mm => mm < CLICK ? 0 : +mm).reverse() : null;      // the address has them from the bottom up; one that is hardly open clicks shut, as by hand
  APART.by = fl.includes("exploded") ? 1 : by ? Math.min(1, by[0] / 100) : 0;
}
function partFlagsNow(c) {
  const layers = layersOf(c), out = allOut(c, layers).map(Math.round);
  return [c.open && DRAWERS.out && (out.some(v => v) ? "out" + out.join("-") : "shut"), APART.by && c.layer_pitch && "apart" + Math.round(APART.by * 100), ...Pieces.flags()].filter(Boolean);
}
function partsShown() {                                // the parts are on screen, or new ones came: put them in place
  Pieces.settle();
  $("apart").value = APART.by * 100; apartSays(); arrange();
  if (!items.some(it => it.name === PICK)) partPick(null);
  solids(); markPick(); about();
}
const apartSays = () => { $("apartv").textContent = Math.round(APART.by * 100) + " %"; viewLit(); $("apart").style.setProperty("--f", APART.by); };
$("apart").oninput = () => { APART.by = $("apart").value / 100; apartSays(); arrange(); };
$("apart").onchange = () => { saveCurrentHash(); frameAll(true); };

// ------------------------------------------------------------------ a drawer under the pointer
// It follows the pointer along its rails, to its first stop; taken from there, on to the last one. Let go, it glides on a little, or between two stops to the nearer one, and clicks shut over the last few millimetres.
// Its knob turns first, as the hand begins to pull, and back when the drawer is shut.
// H: {p: the point held, a: the way out, mm, stops: stopsOf() its caliber, knob: it has one, x, y: where the pointer took it, e: where it is now, set(mm), start(), done()}
const CLICK = 4, GRIP = 8;                             // GRIP: the hand's first few mm turn the knob, and as many more bring the drawer up to it
const isFront = p => / front$/.test(p.name), onFront = p => isFront(p) || /^(Card$|Knob)/.test(p.name);      // a drawer's front, whichever it has; and what one sees or takes hold of there
const hasKnob = (layer, drawer) => items.some(it => it.layer === layer && it.drawer === drawer && it.part && it.part.turns);
function drawerAt(e) {
  if (MS.on || ED.on) return null;
  if (mode === "playground") return playDrawerAt(e); if (mode === "custom") return Custom.grab(e);
  if (mode !== "current" || !shown || !shown.c.open || APART.by) return null;
  const hit = pickPoint(e), { c, layers } = shown;
  if (!hit || !hit.it.slides || e.pointerType !== "mouse" && !onFront(hit.it)) return null;      // a finger pulls the front, by any part of it: beside that, it turns the view
  const k = nthDrawer(c, hit.it.layer, hit.it.drawer);
  return { k, p: hit.at, a: c.open.map(v => v / travel(c)), stops: stopsOf(c), knob: hasKnob(hit.it.layer, hit.it.drawer), x: e.clientX, y: e.clientY, mm: outOf(c, k, layers),
    set: mm => drawerSet(nthDrawer(c, layers, 0) - 1 - k, mm), done: drawerDone };
}
function drawerDone() {                                // where it is goes to the address; it went out of the picture: all of it in view again, unless someone zoomed in
  saveCurrentHash(); if (PS.name) stressRun(); keepInView();
}
function keepInView() {
  const b = bounds(items.filter(visible)), [x, y, w, h] = cam.free; if (!b || cam.dist < cam.fit * 0.9) return;
  for (let i = 0; i < 8; i++) { const s = toScreen([0, 1, 2].map(a => b[i >> a & 1][a])); if (!s || s[0] < x || s[1] < y || s[0] > x + w || s[1] > y + h) { frameAll(true); return; } }
}
function handAt({ from, last, knob }, by) {            // where it is with the hand that far from where it took it
  const mm = Math.max(0, Math.min(last, from + by)), shut = mm < CLICK / 2;
  return !knob ? shut ? 0 : mm : from ? shut ? UNLOCK : mm : mm < GRIP ? mm / GRIP * UNLOCK : mm < 2 * GRIP ? UNLOCK + (mm - GRIP) * (2 * GRIP - UNLOCK) / GRIP : mm;      // pushed shut, its knob stays free until it is let go
}
const inHand = () => !!(held?.on || gliding);          // a drawer is pulled, or on its way: nothing is laid out anew until it is at rest (relayout(), wallSays()), or it would go from under the hand
function drawerPull(H, e) {                           // the one before it is there, and the view stays put under the hand: on its way elsewhere, it stays where it is
  if (!H.on) { glideEnd(); if (move) { move = null; cam.space = cam.free; } H.on = true; H.from = H.mm; H.last = H.stops.find(s => s > H.mm + 1) ?? H.stops.at(-1); H.v = 0; H.t = performance.now(); if (H.start) H.start(); canvas.style.cursor = "grabbing"; }
  H.e = e; const now = performance.now(), mm = handAt(H, along(e, H.p, H.a, H.y));
  H.v = 0.6 * H.v + 0.4 * (mm - H.mm) / Math.max(4, now - H.t); H.t = now; H.mm = mm; H.set(mm);
}
function drawerLet(H) {
  const on = performance.now() - H.t < 60 && !calmed.matches ? H.v * 130 : 0, to = Math.max(0, Math.min(H.last, H.mm + on)), stop = H.stops.reduce((a, b) => Math.abs(b - to) < Math.abs(a - to) ? b : a);
  canvas.style.cursor = ""; drawerGo(H, to < CLICK ? 0 : to > H.stops[0] || stop - to < CLICK ? stop : to);
}
let gliding = null;                                    // {H, to, raf}: the drawer that glides
function glideStop() { if (gliding) cancelAnimationFrame(gliding.raf); gliding = null; }      // the scene it is in is gone
function glideEnd() { const g = gliding; glideStop(); if (g) { g.H.set(g.to); g.H.done(); relayout(); } }      // something else comes: it is there at once
function drawerGo(H, to, ms = 260) {                   // to a place, easing out. Its knob turns before it, or, when it shuts, after it
  glideEnd(); const from = H.mm, me = gliding = { H, to, raf: 0 }, turn = H.knob ? Site.timeOf("--knob") : 0, go = Math.max(from, UNLOCK), end = Math.max(to, UNLOCK), before = from < UNLOCK ? turn : 0, slid = before + (go === end ? 0 : ms), all = slid + (to < UNLOCK ? turn : 0);
  const at = t => t < before ? from + (go - from) * t / before : t < slid ? go + (end - go) * (1 - (1 - (t - before) / (slid - before)) ** 3) : end + (to - end) * (t - slid) / (all - slid);
  let start = performance.now(), was = 0;
  const step = now => {
    let t = Math.max(0, now - start); const next = [before / 2, before, slid, (slid + all) / 2].find(v => was < v && t > v); if (next) { start = now - next; t = next; }      // however slow the device, it shows the knob turning and turned, the drawer shut
    was = t; const there = calmed.matches || from === to || t >= all; H.set(there ? to : at(t)); if (there) { gliding = null; H.done(); relayout(); } else me.raf = requestAnimationFrame(step);
  };
  step(start);
}
const drawerSwing = H => drawerGo(H, H.mm > H.stops[0] / 2 ? 0 : H.stops[0], 520);      // out to its first stop, or shut
function drawerKey() {                                 // the O key: the top drawer out or in, for when there is no pointer
  if (ED.on) return; glideEnd();
  if (mode === "try") { tryDrawer(); return; }
  if (mode === "playground") { playDrawerKey(); return; } if (mode === "custom") { Custom.swing(); return; }
  if (mode !== "current" || !shown || !shown.c.open || APART.by) return;
  const { c, layers } = shown, mm = outOf(c, nthDrawer(c, layers, 0) - 1, layers);
  drawerSwing({ mm, stops: stopsOf(c), knob: hasKnob(layers - 1, drawersOf(c).length - 1), set: mm => drawerSet(0, mm), done: drawerDone });
}

// ------------------------------------------------------------------ picking a part
let PICK = null, ONE = null, over = null, inList = null;      // the picked part's name; its one piece that was clicked on the model (keyOf()), or none: all of that name; the drawer the pointer is over; the part whose row of the list it is over
const tintRGB = () => cal ? hex(cal.color).map(v => v * 0.62 + 0.38) : [1, 1, 1];      // near --tint (viewer.css)
const markPick = () => { for (const it of items) it.mark = mode === "current" && !ED.on && ((ONE ? keyOf(it) === ONE : it.name === PICK) || it.name === inList); redraw(); };
function partPick(name, from, one = null) {            // its face of the card, or back to what was there before it; from: the button that did it; one: which of that name
  if (PICK === name && !name) return;
  PICK = name; ONE = one; if (name) Card.go("part", { title: name, from }); else Card.leave("part"); markPick();
}
document.addEventListener("face", () => {              // a face that is left lets go of what it was for
  if (ED.on && !Card.has("edit")) editOff(); if (PS.name && !Card.has("stress")) stressOff();
  if (PICK && !Card.has("part")) { PICK = ONE = null; markPick(); } if (Card.at !== "parts") listOver(null); about();
});
function partClick(e) {
  if (ED.on) { editClick(e); return; } if (PS.name) return;
  const hit = pickPoint(e), name = hit && hit.it.name;
  const one = hit && keyOf(hit.it) || null; if (name && (name !== PICK || one !== ONE)) partPick(name, null, one); else partPick(null);
}
function partZoom(e) {                                 // closer to what is under the pointer; false: nothing is
  const hit = pickPoint(e); if (!hit) return false;
  if (ED.on) { frameAll(true, boxOf(ED.it), 600); return true; } if (PS.name) return false;
  partPick(hit.it.name, null, keyOf(hit.it)); partLook(); return true;
}
const partLook = () => { const b = bounds(items.filter(it => ONE ? keyOf(it) === ONE : it.name === PICK)); if (b) frameAll(true, b, 600); };
let hovering = 0;
function partHover(e) {                                // over a drawer: it can be pulled
  if (hovering || !shown || Pieces.choosing) return;
  hovering = requestAnimationFrame(() => {
    hovering = 0; if (mode !== "current" || ptrs.size || Pieces.choosing) return;
    if (ED.on) { editHover(e); return; } if (PS.name) stressHover(e);
    const H = drawerAt(e), k = H ? H.k : null; if (k === over) return;
    over = k; canvas.style.cursor = H ? "grab" : MS.on ? "crosshair" : "";
  });
}
const pickedMarks = () => ONE ? [ONE] : Pieces.row(PICK), isHidden = marks => Pieces.keysOf(marks).every(k => Pieces.hidden.has(k));      // the piece clicked on the model, or all of that name
function partHide(name, marks = Pieces.row(name)) { if (isHidden(marks)) Pieces.bring(marks); else { Pieces.hide(marks); if (name === PICK) partPick(null); } }
const partThrough = () => Pieces.through(pickedMarks());
const alone = () => { const marks = pickedMarks(), keys = Pieces.keysOf(marks); return !isHidden(marks) && Pieces.apart() && !items.some(it => keyOf(it) && visible(it) && !Pieces.faint(it) && !keys.includes(keyOf(it))); };
const partAlone = () => alone() ? Pieces.show() : Pieces.only(pickedMarks());      // only the picked part, or everything again
// How solid each part is drawn: as it is, or faintly beside the one that is changed or whose stress is shown
const FAINT = 0.09;
function solids() {
  for (const it of items) if (!it.overlay) {
    if (!("own" in it)) it.own = it.alpha; const aside = ED.on ? !it.src || it.src.file !== ED.it.src.file : PS.name && it.name !== PS.name; it.alpha = aside ? FAINT : it.own;
  }
  redraw();
}
function partKey(k, shift) {                           // H hide, Shift+H show all, I only this one, Z closer to it, C change it
  if (ED.on) return editKey(k); if (PS.name) return false;
  if (k === "h" && shift) Pieces.show(); else if (!PICK) return false; else if (k === "h") partHide(PICK, pickedMarks()); else if (k === "i") partAlone(); else if (k === "z") partLook(); else if (k === "c") editOn(PICK); else return false;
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
  if (c.print_parts) { const row = c.print_parts.find(p => !p.once && p.name.replace(/ \(.*/, "") === name); return row && row.g || null; }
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
const listOver = name => { if (name !== inList) { inList = name; markPick(); } };      // its part lights up on the model
function partFace() {                                  // the face "part": the picked one, and what can be done with it
  const p = partRows().find(r => r.name === PICK); if (!p) return; const n = changesTo(p.it.src && p.it.src.file), marks = pickedMarks(), off = isHidden(marks), can = editable(p.it), clear = Pieces.keysOf(marks).every(k => Pieces.faded.has(k));
  const figs = [p.g && [grams(p.g), p.n > 1 ? `each, ${p.n} of them` : ""], n && [plural(n, "change"), ""]].filter(Boolean), chip = (id, text, title, on) => `<button class="btn" id="${id}" title="${title}"${on === undefined ? "" : ` aria-pressed="${on}"`}>${text}</button>`;
  fill($("part"), `<p class="soft num">${[size([p.m.min, p.m.max]), off && "hidden"].filter(Boolean).join(", ")}</p>${figs.length ? `<div class="figs">${figs.map(([v, what]) => `<span><b>${v}</b> ${what}</span>`).join("")}</div>` : ""}
    <div class="chips">${chip("palone", alone() ? "Show all" : "Only this", "Hide everything else, or show it again (I)")}${chip("phide", off ? "Show" : "Hide", "Hide it, or show it again (H)")}${chip("pthrough", "Fade", "Only faintly there, so that what is behind it shows", clear)}${chip("pzoom", "Zoom in", "Closer to it (Z)")}${n ? chip("pstl", "Download STL", "Your changed part: the 3MF print files don't have the changes") : ""}${can && bears(p.name) ? chip("pstress", "Stress", "What it carries, from green to red") : ""}</div>
    ${cal.open && !bears(p.name) ? '<p class="note">Stress is worked out for the frame, the tray and the runners.</p>' : ""}
    ${can ? '<div class="acts"><button class="btn main" id="pedit" title="Change its shape (C)">Change it</button></div>' : ""}`);
}
$("part").onclick = e => { const b = e.target.closest("button"); if (b) ({ pedit: () => editOn(PICK, b), pstress: () => stressOn(PICK, b), palone: partAlone, phide: () => partHide(PICK, pickedMarks()), pthrough: partThrough, pzoom: partLook, pstl: () => saveSTL(partRows().find(r => r.name === PICK).it.src.file) })[b.id](); };
