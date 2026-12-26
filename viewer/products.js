"use strict";
// The products: categories, address, calibers and variants, the details and print files, stand-in rounds.
// ------------------------------------------------------------------ shared UI
let cfg, set, cal, VERSION = "";                    // VERSION: the current one ("v10"); set: its {version, stacking, calibers}, for the variant
const variantNames = () => ({ insert: "Standard", ...(cfg && cfg.variants) });      // a product can name its own: "variants": {file key: name}

// Small builders shared by the panels and menus.
const plural = (n, one, many = one + "s") => `${n} ${n === 1 ? one : many}`;
const loadFailed = (err, again = () => show(true)) => { console.warn(err); status(err.status === 0 ? "No connection: the models didn't load" : err.status ? `The server didn't send ${err.message.split("/").pop().replace(/\?.*/, "")}` : "Couldn't load the models: " + err.message, 0, again); };

// Each category has its own scene, camera and address; switching keeps them.
let mode = "current", tab = "info";                  // tab: the side panel's page for the current products
const TOUCH = matchMedia("(pointer: coarse)").matches, MODES = { "m-current": "current", "m-play": "playground", "m-try": "try", "m-build": "build", "m-sim": "simulate", "m-live": "live" };
// The other pages, by the first word of their address: whether this product has one, going to it (hash: its address, if one
// was given; s: the scene kept from last time) and leaving it. The scenes of those with "again" aren't kept.
const PAGES = {
  try: { ok: () => tryOK(), enter: h => tryEnter(h), leave: () => tryLeave(), again: true }, build: { ok: () => buildOK(), enter: h => buildEnter(h), leave: () => buildLeave(), again: true },
  playground: { ok: () => playOK(), enter: (h, s) => playEnter(h, s), leave() { PL.ghost = []; PL.hover = null; shelfOff(); items = playItems(); } },
  simulate: { ok: () => simOK(), enter: (h, s) => simEnter(h, s), leave() { SIM.playing = false; } },
  live: { ok: () => liveOK(), enter: h => liveEnter(h), leave: () => liveLeave(), again: true },
};
const saved = {};                                      // page -> {items, cam, hash}
const HINTS = TOUCH ? { current: "One finger turns it, two zoom and move it. Tap a part to pick it", playground: "Tap a tile or a box to place the next one", simulate: "Tap a case to follow it", live: "Tap a case below to drop it in", try: "Drag a part to pick it up", build: "Play goes on from step to step" }
  : { current: "Drag to turn it, scroll to zoom. Click a part to pick it", playground: "Click a tile or a box to place the next one", simulate: "Click a case to follow it", live: "Click a case below to drop it in", try: "Drag a part to pick it up, drag beside it to turn the view", build: "The arrow keys go from step to step, space plays on" };
let tabAt = "current";                                 // the page whose tab was brought into view last
function showMode() {                                  // what belongs to this category: elements marked data-for
  const page = ED.on ? "edit" : mode;                  // changing a part: tools of its own (edit.js)
  for (const el of document.querySelectorAll("[data-for]")) el.classList.toggle("off", !el.dataset.for.split(" ").includes(page));
  $("m-current").textContent = cfg && cfg.simulation ? "Model" : "Editor"; $("app").classList.toggle("editing", !!ED.on); $("app").classList.remove("fresh");
  for (const b in MODES) { press($(b), MODES[b] === mode); if (MODES[b] === mode && mode !== tabAt && phone()) $(b).scrollIntoView({ inline: "center", block: "nearest" }); }
  tabAt = phone() ? mode : "";
  $("getfiles").hidden = !buildOK() || mode === "build" && BD.tab === "files";
  $("title").textContent = PRODUCT.name + ($("modes").offsetWidth || mode === "current" ? "" : { playground: ": playground", simulate: ": simulation", live: ": playground", try: ": try it", build: ": build it" }[mode]);
  $("side").classList.toggle("slim", simOK()); $("side").classList.toggle("ways", !$("variant").hidden);      // a machine: no layers or rounds to choose, its variants (crank, motor) if it has any
  $("layersl").hidden = mode === "build" && !!(cal && productAnim(cal));      // one box is put together at a time
  $("measure").hidden = ["simulate", "live", "try", "build"].includes(mode);      // things that move
  hint(mode, HINTS[mode]);
  sync(); sheetTo(); pickBar();
}
// What a page was at (its rounds, its step) holds for the box it had then; with another one chosen since, it opens on that one
const kept = h => h && cal && `${h}/`.includes(`/${cal.id}/${$("variant").value}/${$("layers").value}/`) ? h : "";
function setMode(m, hash) {
  if (!cfg || m === mode && !hash || PAGES[m] && !PAGES[m].ok()) return;
  editOff(true); MS.pts = []; partPick(null);
  const from = PAGES[mode], mode0 = mode;
  if (from && !from.again && m !== mode) from.leave();
  if (["simulate", "live", "try", "build"].includes(m)) { if (MS.on) measureMode(false); tool(); }
  arrive(); if (m !== mode) stopClock();
  if (m !== mode) { saved[mode] = !items.length || from && from.again ? null : { items, cam: { ...cam }, hash: address() }; if (from && from.again) from.leave(); }
  const s = m === mode0 || m === "current" && saved[m] && !kept(saved[m].hash) ? null : saved[m];
  mode = m;
  if (m !== mode0) {
    status(""); items = s ? s.items : []; drawn = !!s;      // what was said was about the page left
    if (s) Object.assign(cam, s.cam);
    SHEET.at = 0;
  }
  showMode();
  redraw();
  if (m === "current") {
    if (cal) tint(cal.color);
    if (hash) applyCurrentHash(hash);
    else if (s && from && from.again) { applyCurrentHash(s.hash, true); show(true, true); }      // that page has its own rounds, and parts pulled out or hidden
    else if (s) { setAddress(s.hash); about(); }
    else if (cal) show(false);
  } else PAGES[m].enter(hash, !!s);
}
for (const b in MODES) $(b).onclick = () => setMode(MODES[b]);
$("getfiles").onclick = () => { if (mode === "playground") { playTab("prints"); if ($("app").classList.contains("noside")) $("sidebtn").click(); return; } BD.tab = "files"; if (mode === "build") { about(); buildHash(); } else setMode("build", withProduct(["build", cal.id, $("variant").value, $("layers").value, "files"].join("/"))); };
$("reset").onclick = () => { A.hand = false; frameAll(false); };
$("tabs").onclick = e => { const b = e.target.closest("button"); if (b) { if (mode === "build") { BD.tab = b.dataset.tab; about(); buildHash(); } else if (mode === "playground") playTab(b.dataset.tab); else { tab = b.dataset.tab; about(); } if (SHEET.at === 0) sheetTo(1); } };

// ------------------------------------------------------------------ the address
// Every address starts with the product: #<product>/<version>/<caliber>/<variant>/<layers>/<flags>. flags, comma
// separated: those of SWITCHES, "r<n>" (rounds shown) and those of parts.js. Only the
// current version is kept, the first in config.json: a link to an older one opens it. Links without a known product are
// the first product's (from before products.json).
let INDEX = null, PRODUCT = null;
const byCategory = () => !INDEX ? [] : [...(INDEX.categories || []), { name: "Products" }].map(k => [k.name, INDEX.products.filter(p => p.category === k.id)]).filter(([, goods]) => goods.length);      // [[a category's name, its products]]; last, those that name none
// The view's switches: [checkbox (its label is <id>l), the caliber field it needs, its flag in the address]
const SWITCHES = [["split", "split", "split"], ["row", "row_pitch", "row"]];
const isOn = (id, c) => mode !== "try" && !!(c && c[SWITCHES.find(s => s[0] === id)[1]] && $(id).checked);
// The version with its calibers expanded (viewer/config.js) for a variant: the chosen one unless named.
const expanded = new Map();
const currentVariant = () => $("variant").value || (cfg && cfg.default_variant) || "insert";
function versionSet(variant = currentVariant()) {
  if (!expanded.has(variant)) {
    const raw = cfg.versions[VERSION];
    const s = { ...raw, calibers: (raw.calibers || raw.items || []).map(c => expandCal(c, raw.templates, variant)) };
    delete s.templates;
    for (const c of s.calibers) { c.files = c.files || {}; if (!c.files.insert && c.files.main) c.files.insert = c.files.main; }
    expanded.set(variant, s);
  }
  return expanded.get(variant);
}
function splitHash(h) {
  const raw = decodeURIComponent((h || "").replace(/^#/, "")), first = raw.split(/[/?]/)[0];
  const p = INDEX && INDEX.products.find(x => x.id === first);
  if (p) return { prod: p, rest: "#" + raw.slice(first.length).replace(/^\//, "") };
  // a product that became another's variant (products.json "moved"): its address, in that product with the variant
  const mv = INDEX && INDEX.moved && INDEX.moved[first], to = mv && INDEX.products.find(x => x.id === mv.to);
  if (to) return { prod: to, rest: movedRest(raw.slice(first.length).replace(/^\//, ""), mv.variant) };
  // An address without a product: an old link (they predate the product menu) goes to the product they were made for.
  const legacy = raw && INDEX && INDEX.products.find(x => x.legacy_links);
  return { prod: legacy || (INDEX && INDEX.products[0]), rest: "#" + raw };
}
function movedRest(rest, variant) {
  const p = rest.split("/");
  if (p[0] === "playground") {                         // every box of the layout, and the next one placed, in the variant
    if (p[1] && p[1] !== "-") p[1] = p[1].split(";").map(col => col.replace(/=(.*)$/, (m, st) => "=" + st.split("+").map(t => t.replace(/(\*?)$/, "~" + variant + "$1")).join("+"))).join(";");
    p[2] = [p[2], "v:" + variant].filter(Boolean).join(",");
    return "#" + p.join("/");
  }
  if (!/^v\d+(\.\d+)*$/.test(p[0] || "")) p.unshift("v0");   // its versions are gone: the current one
  while (p.length < 3) p.push("");
  p[2] = variant;
  return "#" + p.join("/");
}
const isPlayHash = h => /^#?playground(\/|$)/.test(splitHash(h).rest);
// Stress was a page of its own: a link to it opens that box, with as many on it, in the playground, its Stress on; a tray, in the Editor
function stressAt(at) {
  if (!playOK()) return "#" + at;
  const [id, v = "insert", layers = 1, flags = ""] = at.split("/"), tok = id + (v !== "insert" ? "~" + v : ""), c = playCal(tok); if (!c) return "#playground//stress";
  const most = Math.floor(PLAY_MAX_H * Math.max(...set.calibers.map(x => x.layer_pitch)) / c.layer_pitch + 0.01), on = /\btop(\d+)/.exec(flags);
  return `#playground/0,0=${Array(Math.min(most, +layers + (on ? +on[1] : 2))).fill(tok).join("+")}/stress${/\blimit\b/.test(flags) ? ",limit" : ""},c:${id},v:${v}`;
}
function pageOf(rest) {                                // [the page an address is for, its address there]
  rest = liveOK() ? rest.replace(/^#?playground(?=\/|$)/, "#live") : rest.replace(/^#?live(\/.*)?$/, "#playground");      // a machine's playground is another one
  const old = /^#?stress(?:\/|$)(.*)/.exec(rest); if (old) rest = stressAt(old[1]);
  const h = rest.replace(/^#?v[\d.]+\/((?:[^/]*\/){3}(?:[^/]*,)?plan(?:,|$))/, "#build/$1"), page = h.replace(/^#/, "").split("/")[0] || (simOK() ? "simulate" : "");      // the print plan was a page beside the model; a machine opens on its simulation
  return PAGES[page] && !PAGES[page].ok() ? [simOK() ? "simulate" : "current", "#"] : PAGES[page] ? [page, h] : ["current", h || "#"];
}
const withProduct = rest => "#" + PRODUCT.id + (rest.replace(/^#/, "") ? "/" + rest.replace(/^#/, "") : "");
// The address follows what is on screen: at once, or a moment later while something is dragged (Safari allows 100 changes in half a minute).
const ADDRESS = { next: null, mine: null, t: -1e3, wait: 0 };      // mine: what the start read, or what it was set to last; anything else is a link just opened, which wins
function setAddress(hash) { ADDRESS.next = hash; if (!ADDRESS.wait) { const ms = ADDRESS.t + 320 - performance.now(); if (ms <= 0) address(); else ADDRESS.wait = setTimeout(address, ms); } }
function address() {                                   // -> the address, with the last change in it
  const { next, mine } = ADDRESS; clearTimeout(ADDRESS.wait); ADDRESS.wait = 0; ADDRESS.next = null;
  if (next === null || mine !== location.hash) return location.hash;
  ADDRESS.t = performance.now();
  try { history.replaceState(null, "", next); ADDRESS.mine = location.hash; } catch { ADDRESS.next = next; ADDRESS.wait = setTimeout(address, 5000); }
  return next;
}
addEventListener("pagehide", address);
addEventListener("hashchange", () => {                // a link or the address bar changed the view (replaceState doesn't fire this)
  clearTimeout(ADDRESS.wait); Object.assign(ADDRESS, { next: null, wait: 0, mine: location.hash });
  if (!INDEX) return;                                  // the start reads the address itself
  const { prod, rest } = splitHash(location.hash);
  if (prod !== PRODUCT) { useProduct(prod, rest); return; }
  if (!cfg) { asked = rest; return; }                  // its config.json is on the way: this page of it, then
  editOff(true); editRead(rest);
  setMode(...pageOf(rest));
});
const pickProduct = p => p !== PRODUCT && useProduct(p, mode ? "#" + (mode === "simulate" || mode === "current" ? "" : mode) : asked);      // the same page of it

// Switch to a product: forget the other product's scene, read its config.json and show it.
let productToken = 0, asked = "#";                    // asked: the page of the product that is on its way
async function useProduct(prod, rest) {
  const t = ++productToken; asked = rest;
  stopClock(); editOff(true); tryLeave(); buildLeave(); shelfOff(); TR.hash = BD.hash = "";
  PRODUCT = prod; BASE = prod.path;
  document.title = `${prod.name}: viewer`;
  items = []; shown = null; for (const k in saved) saved[k] = null;
  partPick(null); HIDDEN.clear(); DRAWERS.out = null; liveEnd(); APART.by = 0;
  Object.assign(SIM, { run: null, playing: false, shapes: null, follow: -1, token: SIM.token + 1 });
  cal = null; cfg = null; expanded.clear(); awake(false); mode = "";      // no page until it is here: nothing on the stage or the keyboard has anything to act on
  cam.box = null; drawn = false; $("title").textContent = prod.name; status(`Loading ${prod.name}…`); redraw();
  let config;
  try {
    meshIndex(BASE);                                  // fetched alongside
    config = await readJSON("config.json");
  } catch (e) { if (t === productToken) status(`Couldn't read ${prod.name}: ${e.message}`, 0, () => useProduct(prod, rest)); return; }
  if (t !== productToken) return;
  mode = "current"; awake(true); status("");
  start(config, asked);
}
const awake = on => { for (const id of ["modes", "rail", "sheet"]) $(id).inert = !on; };      // while a product loads there is nothing its controls could act on
// A product's config.json may use the generic names: "items" for the button row and "files.main" for the model, "parts"
// for extra parts ({file, at, color, name, flip}) and "specs" ({label: text}) for the info panel (versionSet() reads
// them as calibers and files.insert).
function start(config, hash = "#") {
  cfg = config; expanded.clear(); [cam.theta, cam.phi] = cfg.angle || FIRST;      // the side it is first seen from
  VERSION = Object.keys(cfg.versions)[0]; editRead(hash);
  $("m-sim").hidden = !simOK(); $("m-live").hidden = !liveOK();
  applyCurrentHash("", true);
  const [page, h] = pageOf(hash);
  if (page === "current") applyCurrentHash(h); else setMode(page, h === "#" + page && PAGES[page].again ? "" : h);
}

function applyCurrentHash(hash, quiet) {
  const parts = decodeURIComponent(splitHash(hash).rest.replace(/^#/, "")).split("/").filter((x, i) => x || i);
  if (/^v\d+(\.\d+)*$/.test(parts[0] || "")) parts.shift();
  const [id, variant, layers, flags = ""] = parts;
  const fl = flags.split(",");
  if (/^[123]$/.test(layers)) $("layers").value = layers;
  for (const [box, , flag] of SWITCHES) $(box).checked = fl.includes(flag);
  partFlags(fl);
  const r = fl.find(f => /^r\d+$/.test(f));
  pendingRounds = r ? +r.slice(1) : 0;
  useCalibers(id, variant, quiet);
}
let pendingRounds = null;

function useCalibers(id, variant, quiet) {
  const raw = cfg.versions[VERSION], rawCals = raw.calibers || raw.items || [];
  const names = variantNames(), base = versionSet("insert");
  const keys = Object.keys(names).filter(k => k === "insert" || rawCals.some(c => (c.variant_fields || {})[k]) || base.calibers.some(c => c.files[k]));
  const word = (keys.map(k => names[k].match(/ (\S+)$/)).find(Boolean) || ["", "type"])[1], stack = cfg.unit === "Box" ? "Boxes" : "Trays";      // "Foam drawer": the row is called Drawer, the button Foam
  $("variant").replaceChildren(...keys.map(k => { const o = new Option(names[k], k); o.dataset.short = names[k].replace(" " + word, ""); return o; }));
  for (const id of ["variant", "pvariant"]) $(id).previousElementSibling.textContent = word[0].toUpperCase() + word.slice(1);
  $("layers").previousElementSibling.textContent = stack; $("layers").options[0].dataset.short = "1";
  $("variant").value = keys.includes(variant) ? variant : keys.includes(cfg.default_variant) ? cfg.default_variant : "insert";
  $("variant").hidden = keys.length < 2;
  set = versionSet();
  for (const id of ["cals", "bcals"]) { $(id).replaceChildren(...set.calibers.map(c => calButton(c, c.name, () => select(c.id), simOK()))); $(id).classList.remove("ready"); }
  for (const [box, field] of SWITCHES) $(box + "l").hidden = !set.calibers.some(c => c[field]);
  $("layers").hidden = !set.calibers.some(c => c.layer_pitch);         // stacking products only
  $("layers").options[0].text = cfg.unit ? "1 " + cfg.unit.toLowerCase() : "1 layer";
  $("m-play").hidden = !playOK(); $("m-try").hidden = !tryOK(); $("m-build").hidden = !buildOK();
  $("aparttool").hidden = !set.calibers.some(c => c.layer_pitch);
  select(set.calibers.some(c => c.id === id) ? id : set.calibers[0].id, quiet);
}
for (const id of ["layers", ...SWITCHES.map(s => s[0])]) $(id).onchange = () => show(true);
$("variant").onchange = () => {                       // the calibers again, expanded for the variant
  set = versionSet(); cal = set.calibers.find(c => c.id === (cal && cal.id)) || set.calibers[0];
  show(true);
};
function select(id, quiet) {
  cal = set.calibers.find(c => c.id === id);
  for (const b of [...$("cals").children, ...$("bcals").children]) press(b, b.dataset.id === id);
  if (mode !== "playground") tint(cal.color);
  if (!quiet) show(true);
}

// The parts of a product stack, shut and together: the insert (or drawer) of every layer, its supports (c.supports: the
// parts between the layers, placed relative to the layer's deck at z = height) and c.parts, drawn on every layer:
// "variants" limits a part to some variants, "stand" lays down a part stored in its print pose. A part "with_drawer" slides
// with the drawer. split: the tray as its two halves (c.split): one file drawn twice, the second copy turned round, or
// front and back files. arrange() (parts.js) then opens the drawers and takes things apart: base is a part's place, ex how
// far it goes when apart.
const NOWHERE = [0, 0, 0];
const layersOf = c => c.layer_pitch ? +$("layers").value : 1;
const boxOff = (c, k) => isOn("row", c) ? [k * c.row_pitch, 0, 0] : [0, 0, k * (c.layer_pitch || 0)];   // box k: beside or above box 1
async function productItems(c, variant, layers, split = isOn("split", c)) {
  const sup = c.supports ? c.supports.items : [], parts = (c.parts || []).filter(i => !i.variants || i.variants.includes(variant));
  const tray = !split ? [{ file: c.files[variant], name: c.open ? "Drawer" : c.layer_pitch ? "Tray" : cfg.simulation ? `Route, ${c.name}` : c.name }]
    : c.split.files.half ? [{ file: c.split.files.half, name: "Tray half" }, { file: c.split.files.half, turn: c.split.turn_about, name: "Tray half" }]
    : [{ file: c.split.files.front, name: "Front half" }, { file: c.split.files.back, name: "Back half" }];
  const load = list => Promise.all(list.map(i => mesh(i.file, i)));
  const [mTray, mSup, mParts] = await Promise.all([tray, sup, parts].map(load)), col = hex(c.color), out = [];
  for (let k = 0; k < layers; k++) {
    const box = boxOff(c, k), put = (m, at, color, name, kind, src, more) => { const base = add(box, at); out.push({ m, src, off: base, base, col: color, name, kind, layer: k, ex: lifted(c, kind, k), ...more }); };
    tray.forEach((i, n) => put(mTray[n], NOWHERE, n ? col.map(v => v * 0.72) : col, i.name, "tray", i, { slides: !!c.open, through: !!cfg.simulation }));
    sup.forEach((i, n) => put(mSup[n], add(i.at, [0, 0, c.height]), hex(i.color), i.name.replace(/, (front|back)$/, ""), i.flip || /lid/i.test(i.name) ? "lid" : "support", i));
    parts.forEach((i, n) => put(mParts[n], i.at || NOWHERE, hex(i.color || c.color), (i.name || "Part").replace(/, (front|back)$/, ""), "part", i, { alpha: i.alpha, part: i, slides: !!i.with_drawer, ...(c.open && { ex: k === layers - 1 && i.explode || NOWHERE }) }));
  }
  return out;
}

function saveCurrentHash() {
  const c = cal, n = roundsWanted(), fl = SWITCHES.filter(([box, field]) => c[field] && $(box).checked).map(s => s[2]).concat(partFlagsNow(c));
  if (n) fl.push("r" + n);
  fl.push(...editFlags(c.id));
  const at = [VERSION, c.id, $("variant").value, $("layers").value]; if (fl.length) at.push(fl.join(","));
  setAddress(withProduct(at.join("/")));
}

let token = 0, shown = null;                          // shown: the caliber whose parts are on screen, and its layers
async function show(keepAngle, keepView) {
  if (mode === "try") { tryBuild(keepAngle); return; }
  if (mode === "build") { showMode(); buildBuild(); return; }
  if (mode === "simulate" && SIM.run) { showMode(); simVariant(); return; }
  if (mode === "live") { showMode(); liveEnter(["live", $("variant").value, LV.view.toLowerCase()].join("/")); return; }
  if (mode !== "current") return;
  editOff(true); showMode();
  const t = ++token, c = cal, chosen = $("variant").value, layers = layersOf(c);
  [2, 3].forEach(n => $("layers").options[n - 1].text = (isOn("row", c) ? "Row of " : "Stack of ") + n);
  tint(c.color);
  roundsSlider(c);
  saveCurrentHash();
  about(); sync();
  status("Loading " + c.name + "…");
  let list;
  try { list = await productItems(c, c.files[chosen] ? chosen : "insert", layers); }
  catch (err) { if (t === token) loadFailed(err); return; }
  if (t !== token || mode !== "current") return;      // a newer selection won
  status("");
  shown = { c, layers }; items = list.concat(roundItems(c, layers)); partsShown();
  if (keepView) relayout(); else frameAll(keepAngle);
}

// The side panel's pages for the chosen caliber and variant.
function about() {
  const c = cal, variant = c && c.files[$("variant").value] ? $("variant").value : "insert";
  if (!c || mode !== "current" && mode !== "build" || ED.on) return;
  const make = { steps: stepList, files: () => files(c), planner }, look = { info: () => info(c, variant), partlist: partList }, pages = mode === "build" ? make : look, on = mode === "build" ? BD.tab : tab;
  for (const b of $("tabs").children) press(b, b.dataset.tab === on);
  for (const p in { ...make, ...look }) $(p).hidden = p !== on;
  if (mode === "current") grab(c.name, c.capacity ? plural(c.capacity, "round") : "");
  pages[on]();
}
function info(c, variant) {
  const rows = [], row = (k, v) => v && rows.push([k, v]), names = [$("variant").hidden ? "" : $("variant").selectedOptions[0].text, `${$("variant").hidden ? "V" : "v"}ersion ${set.version || VERSION}`];
  if (c.hole_diameter !== undefined) trayRows(c, row);
  else {                                             // another product: its "specs" (and "variant_specs" over them) and mass
    for (const [k, v] of Object.entries({ ...c.specs, ...(c.variant_specs || {})[variant] })) row(esc(k), esc(v));
    if (c.mass_g && c.mass_g[variant] !== undefined) row("Mass", `${c.mass_g[variant]} g`);
  }
  if (c.note && !cfg.simulation) row("Notes", esc(c.note));
  fill($("info"), `<p class="soft">${esc(names.filter(Boolean).join(", "))}</p>` + toPrint(c)
    + (cfg.simulation ? `<p class="note">${esc(c.note)}</p>` : "") + (/untested|printed yet/i.test(c.note || "") ? `<p class="note">Not printed yet: every fit is an estimate. Print the test pieces first.</p>` : "") + `<div>${facts(rows)}</div>`);
}
function toPrint(c) {                                 // rounds, time and filament: a tray with its supports, or the whole box or machine, without the test pieces, as the home page's cards have it (tools/pages.py)
  if (!c.capacity && !c.print_parts) return "";
  const rows = c.mass_g || c.print_parts ? planParts(c, 1).filter(r => r.mat !== "foam" && !r.once) : [], sum = f => rows.reduce((a, r) => a + r.qty * (f(r) || 0), 0), t = sum(r => r.t), g = sum(r => r.g);
  if (!c.capacity) return `<p class="lead">${sum(() => 1)} printed parts, ${hm(t)} and ${grams(g)} of filament in all.</p>`;
  return `<p class="lead">Holds ${c.capacity} rounds.${t && g ? ` A ${(cfg.unit || "Tray").toLowerCase()} takes ${hm(t)} to print and ${g1(g)} g of filament.` : ""}</p>`;
}
const stlZip = (c, what = "download") => c.stl && INDEX && INDEX.repository ? `https://github.com/${INDEX.repository.github}/releases/${what}/${what === "tag" ? c.stl.split("/")[0] : c.stl}` : "";      // the STL files aren't on the site
function files(c) {
  const rows = c.print_files.map(f => ({ ...f, small: f.material + (f.bed_mm ? `, bed ${by(f.bed_mm)} mm` : ""), href: assetURL(f.file) }));
  if (stlZip(c)) rows.push({ name: "The parts as STL files", small: "ZIP, for any slicer", href: stlZip(c), file: c.stl, note: `Every part as it prints${c.variant_fields ? ", of both kinds" : ""}, the test pieces too. The ZIP comes from the project's releases on GitHub.` });
  fill($("files"), rows.map(f => `<details class="fold" data-k="${esc(f.name)}"><summary><span><b>${esc(f.name)}</b><small>${esc(f.small)}</small></span>${icon("down")}</summary><div>${esc(f.note)}</div></details>`).join("")
    + `<p class="note">3MF projects for PrusaSlicer, with the parts laid out${c.capacity ? ", their brims and the lid's colour change" : ", their brims and their infill"}. Your own printer and filament profiles apply.</p>${cfg.print && cfg.print.settings ? `<p class="note">Another slicer opens the parts without their settings. Set them there: ${esc(cfg.print.settings)}.</p>` : ""}`);
  $("files").querySelectorAll("details").forEach((d, i) => {          // beside the title, not in it: a link in a <summary> would fold it too
    const a = document.createElement("a"), f = rows[i], box = document.createElement("div");
    Object.assign(a, { className: "btn icon", href: f.href, download: f.file.split("/").pop(), title: "Download " + f.name, innerHTML: icon("download") }); a.setAttribute("aria-label", a.title);
    box.className = "file"; d.replaceWith(box); box.append(d, a);
  });
}
const by = (a, unit = "") => `${a[0]} × ${a[1]}${unit}`;
function trayRows(c, row) {                          // the cartridge inserts' own fields
  const { finger_notches: notch, layout, light_deck: light, pad, split, mass_g: g, supports: sup } = c, st = set.stacking;
  const hole = c.hole_label || (c.hole_shape === "hex" ? `Hex ${c.hole_diameter} across flats` : `Ø${c.hole_diameter}`);
  row("Pattern", esc(layout.pattern));
  row("Size", `${by(cfg.insert.envelope)} × ${c.height} mm`);
  row("Holes", light ? hole : `${hole} × ${c.hole_depth} deep, walls ${layout.min_wall_between_holes}`);
  row("Under the pads", light && `only the ${light.floor} mm floor, with Ø${c.floor_opening.toFixed(2)} openings under the rounds, and ` +
    `${light.posts} posts (Ø${light.post_diameter_min} and up) that carry the pads: the rounds stand on the floor, the foam holds them upright`);
  row("Finger notches", notch && `2 side${notch.shape ? ", " + notch.shape : ""}, ${by(notch.width_x_depth)}`);
  row("Foam pads", pad && `${pad.count} × ${pad.thickness} mm per tray, ${pad.area_cm2} cm² of sheet; holes Ø${pad.hole_diameter} (${pad.rule}, case ${c.cartridge.case_base_diameter} mm); fit strip ${pad.fit_strip[0]}–${pad.fit_strip[pad.fit_strip.length - 1]}`);
  row("Round above insert", `${c.round_exposed_above_insert} mm`);
  if (isOn("split", c)) {
    row("Split in half", `${split.same_half ? "one half, printed twice (the second copy turns round)" : "a front half and a back half"}, ${by(split.size_mm, " mm")} each: fits a 180 mm bed. Slide-lock hooks: ${esc(split.assembly)}`);
    row("CAD mass", (split.same_half ? `2 × ${split.mass_g.half} g halves` : `${split.mass_g.front} g front + ${split.mass_g.back} g back half`) + ` (whole tray ${g.insert} g)`);
  } else row("CAD mass", `${g.insert} g`);
  row("Stacking", `no posts: the ${st.supports_per_layer} carry the tray above, located by ${st.pins_per_layer} pins Ø${st.pin_diameter}; layer pitch ${c.layer_pitch}`);
  row(sup && (sup.label || "Supports"), sup && `${sup.per_layer}; ${sup.silica_g_per_layer ? sup.silica_g_per_layer + " g silica gel and " : ""}${g.supports_per_layer} g PETG per layer${sup.silica_g_per_layer ? "" : ", no silica gel"}; ${sup.height} mm tall, in the bands between the rounds. The cassettes of the version before fit the same pins.`);
  row("Rounds by stacking", c.stacks && Object.entries(c.stacks).map(([r, s]) => `${r}: ${s.trays.length > 1 ? s.trays.join(" + ") + " stacked" : "one " + s.trays[0] + "-round tray"}, box ${s.box_inner_height} mm inside`).join("<br>"));
  row("Box", `${by(cfg.box.outer)} outer`);
}

// ------------------------------------------------------------------ stand-in rounds
// Rounds drawn in the holes (config.json "holes", from v8), filled front to back on every layer of the stack.
// They're a picture made from the two sizes config.json gives for each caliber, rim diameter and overall length: the
// case / bullet split and the nose shape are the same for every caliber. They stand rim down on the floor of the hole.
const GRAPHITE = hex("#6E7875"), tipOf = c => hex(c.color).map(v => v * .55 + .45);      // the stand-in rounds: a body like the interface, a tip in their caliber's tint
const roundsWanted = () => $("roundsl").hidden ? 0 : +$("nrounds").value;
function roundsSlider(c) {
  const s = $("nrounds"), max = c.holes ? c.holes.length : 0, was = +s.value, wasMax = +s.max;
  $("roundsl").hidden = !max;
  if (!max) return;
  const want = pendingRounds !== null ? pendingRounds : was && was === wasMax ? max : was;   // a full tray stays full
  s.max = max; s.value = Math.min(want, max); pendingRounds = null;
  $("nroundsv").textContent = `${s.value} of ${max}`; s.style.setProperty("--n", max); s.style.setProperty("--gap-n", max > 60 ? "1px" : "1.5px");
}
// one lathed surface, copied to every place, one after the other: prof [[r, z], ...] bottom to top, about +z or dir (a
// unit vector); normals smooth around, flat along
function lathe(prof, places, seg = 18, dir = [0, 0, 1]) {
  const x = norm(cross(dir, Math.abs(dir[2]) < 0.9 ? [0, 0, 1] : [0, 1, 0])), y = cross(dir, x), one = [], n = [], tri = [];
  const ring = Array.from({ length: seg + 1 }, (_, i) => { const a = 2 * Math.PI * i / seg; return [0, 1, 2].map(k => Math.cos(a) * x[k] + Math.sin(a) * y[k]); });
  for (let j = 0; j + 1 < prof.length; j++) {
    const p0 = prof[j], p1 = prof[j + 1], l = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]) || 1, nr = (p1[1] - p0[1]) / l, nz = (p0[0] - p1[0]) / l, at = one.length / 3;
    for (const u of ring) for (const [r, z] of [p0, p1]) { for (let k = 0; k < 3; k++) { one.push(r * u[k] + z * dir[k]); n.push(127 * (nr * u[k] + nz * dir[k])); } n.push(0); }
    for (let i = 0; i < seg; i++) { const a = at + 2 * i; if (p0[0]) tri.push(a, a + 3, a + 2); if (p1[0]) tri.push(a, a + 1, a + 3); }
  }
  const nv = one.length / 3, P = new Float32Array(one.length * places.length), N = new Int8Array(n.length * places.length), I = new (nv * places.length < 65536 ? Uint16Array : Uint32Array)(tri.length * places.length), lo = [Infinity, Infinity, Infinity], hi = lo.map(v => -v);
  places.forEach((p, j) => { for (let i = 0, o = j * one.length; i < one.length; i++, o++) { const a = i % 3, v = P[o] = one[i] + p[a]; if (v < lo[a]) lo[a] = v; if (v > hi[a]) hi[a] = v; } N.set(n, j * n.length); for (let i = 0; i < tri.length; i++) I[j * tri.length + i] = tri[i] + j * nv; });
  const m = asMesh({ P, I, N, E: new Uint16Array(0), lo, hi }); m.geo.through = true; return m;      // the pointer goes through them
}
const roundCache = new Map();                        // insert file -> [cases, bullets]: one tray's rounds, all of them
function roundMeshes(c) {
  const key = BASE + c.files.insert;
  if (!roundCache.has(key)) {
    const R = c.cartridge.rim_diameter / 2, L = c.cartridge.overall_length, cl = 0.64 * L, rc = 0.97 * R, rb = 0.9 * R;
    const nose = [0, 0.2, 0.4, 0.6, 0.75, 0.88, 1].map(t => [rb * Math.sqrt(1 - 0.9 * t * t), cl + (L - cl) * (0.3 + 0.7 * t)]);
    const places = c.holes.map(([x, y]) => [x, y, c.height - c.hole_depth]);
    roundCache.set(key, [lathe([[R, 0], [R, 0.04 * L], [rc, 0.06 * L], [rc, cl], [rb, cl]], places), lathe([[rb, cl], ...nose, [0, L]], places)]);
  }
  return roundCache.get(key);
}
// Two items, the cases and the bullets, of the first n rounds of a tray at off; turn: as mesh()'s
const roundsAt = (c, n, off, more, turn) => roundMeshes(c).map((m, i) =>
  ({ m: { ...posed(m, { turn }), count: m.count / c.holes.length * n }, off, col: i ? tipOf(c) : GRAPHITE, name: "Rounds", ...more }));
function roundItems(c, layers, want = roundsWanted()) {
  const n = Math.min(want, c && c.holes ? c.holes.length : 0), out = [];
  if (n) for (let k = 0; k < layers; k++) { const base = boxOff(c, k); out.push(...roundsAt(c, n, base, { base, kind: "rounds", layer: k, slides: !!c.open, ex: lifted(c, "rounds", k) })); }
  return out;
}
$("nrounds").oninput = () => {
  if (mode === "try") { $("nroundsv").textContent = `${$("nrounds").value} of ${$("nrounds").max}`; clearTimeout(TR.wait); TR.wait = setTimeout(tryBuild, 120); return; }
  if (!shown) return;
  $("nroundsv").textContent = `${$("nrounds").value} of ${$("nrounds").max}`;
  items = items.filter(i => i.kind !== "rounds").concat(roundItems(shown.c, shown.layers));
  partsShown(); saveCurrentHash();
};
