"use strict";
// The products: categories, address, calibers and variants, the details and print files, stand-in rounds.
// ------------------------------------------------------------------ shared UI
let cfg, set, cal, VERSION = "";                    // VERSION: the current one ("v10"); set: its {version, stacking, calibers}, for the variant
const variantNames = () => ({ insert: "Standard", ...(cfg && cfg.variants) });      // a product can name its own: "variants": {file key: name}

// Small builders shared by the card and the menus.
const plural = (n, one, many = one + "s") => `${n} ${n === 1 ? one : many}`;
const loadFailed = (err, again = () => show(true)) => status(plainly("Couldn’t load it", err), 0, again);

// Each category has its own scene, camera and address; switching keeps them.
let mode = "current";
const TOUCH = matchMedia("(pointer: coarse)").matches, MODES = { "m-current": "current", "m-play": "playground", "m-try": "try", "m-build": "build", "m-sim": "simulate", "m-live": "live" };
// The other pages, by the first word of their address: whether this product has one, going to it (hash: its address, if one
// was given; s: the scene kept from last time) and leaving it. The scenes of those with "again" aren't kept.
const PAGES = {
  try: { ok: () => tryOK(), enter: h => tryEnter(h), leave: () => tryLeave(), again: true }, build: { ok: () => buildOK(), enter: h => buildEnter(h), leave: () => buildLeave(), again: true },
  playground: { ok: () => playOK(), enter: (h, s) => playEnter(h, s), leave() { playLeave(); } },
  simulate: { ok: () => simOK(), enter: (h, s) => simEnter(h, s), leave() { SIM.playing = false; } },
  live: { ok: () => liveOK(), enter: h => liveEnter(h), leave: () => liveLeave(), again: true },
};
const saved = {};                                      // page -> {items, cam, hash}
const HINTS = TOUCH ? { current: "Tap a part to pick it", playground: "Tap a tile or a frame to place the next one, pull a drawer by its front", simulate: "Tap a case to follow it", live: "Tap a case on the card to drop it in", try: "Drag a part to pick it up", build: "Tap a piece to see how to print it" }
  : { current: "Drag to turn it, scroll to zoom. Click a part to pick it", playground: "Click a tile or a frame to place the next one, pull a drawer by its front", simulate: "Click a case to follow it", live: "Click a case on the card to drop it in", try: "Drag a part to pick it up, drag beside it to turn the view", build: "Point at a piece to see how to print it" };
const tabName = () => $(Object.keys(MODES).find(b => MODES[b] === mode)).textContent;
let tabAt = "current";                                 // the page whose tab was brought into view last
function showMode() {                                  // what belongs to this category: elements marked data-for
  Card.main(mode);
  for (const el of document.querySelectorAll("[data-for]")) el.classList.toggle("off", !el.dataset.for.split(" ").includes(mode));
  $("m-current").textContent = cfg && cfg.simulation ? "Model" : "Editor"; $("app").classList.remove("fresh");
  for (const b in MODES) { press($(b), MODES[b] === mode); if (MODES[b] === mode && mode !== tabAt && phone()) $(b).scrollIntoView({ inline: "center", block: "nearest" }); }
  tabAt = phone() ? mode : "";
  $("getfiles").hidden = !buildOK(); $("h1").textContent = `${PRODUCT.name}, ${tabName()}`;
  $("title").textContent = PRODUCT.name + ($("modes").offsetWidth || mode === "current" ? "" : { playground: ": playground", simulate: ": simulation", live: ": try it", try: ": try it", build: ": build it" }[mode]);
  $("layersl").hidden = mode === "build" && !!(cal && productAnim(cal));      // one box is put together at a time
  $("measure").hidden = ["simulate", "live", "try", "build"].includes(mode); viewLit();      // things that move
  hint(mode, HINTS[mode]);
  sync(); found();
}
// What a page was at (its rounds, its step) holds for the box it had then; with another one chosen since, it opens on that one
const kept = h => h && cal && `${h}/`.includes(`/${cal.id}/${$("variant").value}/${$("layers").value}/`) && frontOf(h.split("/").pop().split(",")) === FRONT.now ? h : "";
function setMode(m, hash) {
  if (!cfg || m === mode && !hash || PAGES[m] && !PAGES[m].ok()) return;
  glideEnd(); editOff(true); MS.pts = []; partPick(null); Pieces.quit(); if (hash) Pieces.read(flagsIn(hash));      // without an address, what is isolated goes along to the next page
  const from = PAGES[mode], mode0 = mode;
  if (from && !from.again && m !== mode) from.leave();
  if (["simulate", "live", "try", "build"].includes(m)) { if (MS.on) measureMode(false); }
  arrive(); if (m !== mode) stopClock();
  if (m !== mode) { saved[mode] = !items.length || from && from.again ? null : { items, cam: { ...cam }, hash: address() }; if (from && from.again) from.leave(); }
  const s = m === mode0 || m === "current" && saved[m] && !kept(saved[m].hash) ? null : saved[m];
  mode = m;
  if (m !== mode0) {
    status(""); items = s ? s.items : []; drawn = !!s;      // what was said was about the page left
    if (s) Object.assign(cam, s.cam);
  }
  showMode();
  redraw();
  if (m === "current") {
    if (cal) tint(cal.color);
    if (hash) applyCurrentHash(hash);
    else if (s && from && from.again) { applyCurrentHash(s.hash, true); show(true, true); }      // that page has its own rounds, and parts pulled out or hidden
    else if (s) { Pieces.settle(); saveCurrentHash(); about(); }
    else if (cal) show(false);
  } else PAGES[m].enter(hash, !!s);
}
for (const b in MODES) $(b).onclick = () => setMode(MODES[b]);
$("getfiles").onclick = () => { if (mode === "playground") { Card.go("prints", { from: $("getfiles") }); return; } setMode("build"); Card.go("files", { from: $("getfiles") }); };
$("reset").onclick = () => { A.hand = false; frameAll(false); };
$("mbuild").onclick = () => setMode("build"); $("mopen").onclick = () => { if (APART.by) { $("apart").value = 0; $("apart").oninput(); $("apart").onchange(); } drawerKey(); };      // put together first

// ------------------------------------------------------------------ the address
// Every address starts with the product: #<product>/<version>/<caliber>/<variant>/<layers>/<flags>. flags, comma
// separated: those of SWITCHES, "pull" (the front, when it isn't the first), "r<n>" (rounds shown), those of parts.js and of select.js (what is hidden: every page has them). Only the
// current version is kept, the first in config.json: a link to an older one opens it. Links without a known product are
// the first product's (from before products.json).
let INDEX = null, PRODUCT = null;
const byCategory = () => !INDEX ? [] : [...(INDEX.categories || []), { name: "Products" }].map(k => [k.name, INDEX.products.filter(p => p.category === k.id)]).filter(([, goods]) => goods.length);      // [[a category's name, its products]]; last, those that name none
// The view's switches: [checkbox (its label is <id>l), the caliber field it needs, its flag in the address]
const SWITCHES = [["split", "split", "split"], ["row", "row_pitch", "row"]];
const isOn = (id, c) => mode !== "try" && !!(c && c[SWITCHES.find(s => s[0] === id)[1]] && $(id).checked);
// Which front a drawer has, where a product names some (its version's "fronts": {key: name}): the first, unless the address names the other
const FRONT = { now: "knob" }, frontOf = flags => { const keys = Object.keys(cfg.versions[VERSION].fronts || {}); return keys.slice(1).find(k => flags.includes(k)) || keys[0] || "knob"; };
const frontFlag = () => $("front").selectedIndex > 0 && FRONT.now;      // for an address
// The version with its calibers expanded (viewer/config.js) for a variant and with one front: the chosen ones unless named.
const expanded = new Map();
const currentVariant = () => $("variant").value || (cfg && cfg.default_variant) || "insert";
function versionSet(variant = currentVariant(), front = FRONT.now) {
  const key = `${variant} ${front}`;
  if (!expanded.has(key)) {
    const raw = cfg.versions[VERSION];
    const s = { ...raw, calibers: (raw.calibers || raw.items || []).map(c => withFront(expandCal(c, raw.templates, variant), front)) };
    delete s.templates;
    for (const c of s.calibers) { c.files = c.files || {}; if (!c.files.insert && c.files.main) c.files.insert = c.files.main; }
    expanded.set(key, s);
  }
  return expanded.get(key);
}
const plainHash = h => (h || "").replace(/^#/, "").replace(/(%[0-9a-f]{2})+/gi, m => { try { return decodeURIComponent(m); } catch { return ""; } });      // an address as text; what is no text in it is left out
function splitHash(h) {
  const raw = plainHash(h), first = raw.split(/[/?]/)[0];
  const p = INDEX && INDEX.products.find(x => x.id === first);
  if (p) return { prod: p, rest: "#" + raw.slice(first.length).replace(/^\//, "") };
  // a product that became another's variant (products.json "moved"): its address, in that product with the variant
  const mv = INDEX && INDEX.moved && Object.hasOwn(INDEX.moved, first) && INDEX.moved[first], to = mv && INDEX.products.find(x => x.id === mv.to);
  if (to) return { prod: to, rest: movedRest(raw.slice(first.length).replace(/^\//, ""), mv.variant) };
  // An address without a product: an old link (they predate the product menu) goes to the product they were made for.
  const legacy = raw && INDEX && INDEX.products.find(x => x.legacy_links);
  return { prod: legacy || (INDEX && INDEX.products[0]), rest: "#" + raw };
}
function movedRest(rest, variant) {
  const p = rest.split("/");
  if (p[0] === "playground") {                         // every drawer of the layout, and the next one, in the variant
    if (p[1] && p[1] !== "-") p[1] = p[1].split(";").map(col => col.replace(/=(.*)$/, (m, st) => "=" + st.split("+").map(t => t.replace(/(\*\d*)?$/, (m, open = "") => "~" + variant + open)).join("+"))).join(";");
    p[2] = [p[2], "v:" + variant].filter(Boolean).join(",");
    return "#" + p.join("/");
  }
  if (!isVersion(p[0])) p.unshift("v0");   // its versions are gone: the current one
  while (p.length < 3) p.push("");
  p[2] = variant;
  return "#" + p.join("/");
}
const isPlayHash = h => /^#?playground(\/|$)/.test(splitHash(h).rest);
// Stress was a page of its own: a link to it opens its drawers in as many frames as they take, in the playground, its Stress on; a tray, in the Editor
function stressAt(at) {
  if (!playOK()) return "#" + at;
  const [id, v = "insert", layers = 1, flags = ""] = at.split("/"), tok = id + (v !== "insert" ? "~" + v : ""), c = playCal(tok); if (!c) return "#playground//stress";
  const each = drawersOf(c).length, on = /\btop(\d+)/.exec(flags), frames = Math.min(set.accessories.column, Math.ceil((+layers + (on ? +on[1] : 2)) / each)) || 1;
  return `#playground/0,0=${Array(frames).fill(Array(each).fill(tok).join("&")).join("+")}/stress${/\blimit\b/.test(flags) ? ",limit" : ""},c:${id},v:${v}`;
}
function pageOf(rest) {                                // [the page an address is for, its address there]
  rest = liveOK() ? rest.replace(/^#?playground(?=\/|$)/, "#live") : rest.replace(/^#?live(\/.*)?$/, "#playground");      // a machine's playground is another one
  const old = /^#?stress(?:\/|$)(.*)/.exec(rest); if (old) rest = stressAt(old[1]);
  const h = rest.replace(/^#?v[\d.]+\/((?:[^/]*\/){3}(?:[^/]*,)?plan(?:,|$))/, "#build/$1"), page = h.replace(/^#/, "").split("/")[0] || (simOK() ? "simulate" : "");      // the print plan was a page beside the model; a machine opens on its simulation
  return !Object.hasOwn(PAGES, page) ? ["current", h || "#"] : PAGES[page].ok() ? [page, h] : [simOK() ? "simulate" : "current", "#"];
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
  glideEnd();                                          // a drawer on its way is there; what it says of itself (address()) loses to the link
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
  stopClock(); editOff(true); Card.back(true); tryLeave(); buildLeave(); glideStop(); playLeave(); TR.hash = BD.hash = "";
  $("app").classList.add("fresh");      // the card is about the product left: out of sight, until showMode()
  PRODUCT = prod; BASE = prod.path;
  document.title = `${prod.name}: viewer`;
  items = []; shown = null; for (const k in saved) saved[k] = null;
  partPick(null); Pieces.reset(); DRAWERS.out = null; liveEnd(); APART.by = 0;
  Object.assign(SIM, { run: null, playing: false, shapes: null, follow: -1, token: SIM.token + 1 });
  cal = null; cfg = null; expanded.clear(); awake(false); mode = "";      // no page until it is here: nothing on the stage or the keyboard has anything to act on
  cam.box = null; drawn = false; $("title").textContent = $("h1").textContent = prod.name; status(`Loading ${prod.name}…`); redraw();
  let config;
  try {
    meshIndex(BASE);                                  // fetched alongside
    config = await readJSON("config.json");
  } catch (e) { if (t === productToken) status(plainly(`Couldn’t load ${prod.name}`, e), 0, () => useProduct(prod, rest)); return; }
  if (t !== productToken) return;
  mode = "current"; awake(true); status("");
  start(config, asked);
}
const awake = on => { for (const id of ["modes", "card"]) $(id).inert = !on; };      // while a product loads there is nothing its controls could act on
// A product's config.json may use the generic names: "items" for the button row and "files.main" for the model, "parts"
// for extra parts ({file, at, color, name, flip}) and "specs" ({label: text}) for the facts (versionSet() reads
// them as calibers and files.insert).
function start(config, hash = "#") {
  cfg = config; expanded.clear(); VERSION = Object.keys(cfg.versions)[0];
  [cam.theta, cam.phi] = cfg.angle || FIRST; editRead(hash);      // the side it is first seen from
  $("m-sim").hidden = !simOK(); $("m-live").hidden = !liveOK();
  applyCurrentHash("", true);
  const [page, h] = pageOf(hash);
  if (!gl && buildOK()) setMode("build", page === "build" ? h : "");      // nothing can be drawn: the page that is worth something without it
  else if (page === "current") { Pieces.read(flagsIn(h)); applyCurrentHash(h); } else setMode(page, h === "#" + page && PAGES[page].again ? "" : h);
}

const isVersion = v => /^v\d+(\.\d+)*$/.test(v || "");
// An address from a version of the slider before this one, which had other parts: what it hid by number or changed by name is something else now
const ofOther = hash => { const v = splitHash(hash).rest.replace(/^#/, "").split("/")[0]; return isVersion(v) && v !== VERSION && versionSet("insert").calibers.some(c => c.drawers); };
const flagsIn = hash => plainHash(hash).split(/[/,]/).filter(f => !(/^hide/.test(f) && ofOther(hash)));      // what an address says of the pieces, wherever a page has its flags
function applyCurrentHash(hash, quiet) {
  const parts = splitHash(hash).rest.replace(/^#/, "").split("/").filter((x, i) => x || i);
  if (isVersion(parts[0])) parts.shift();
  const [id, variant, layers, flags = ""] = parts;
  const fl = flags.split(",");
  if (/^[123]$/.test(layers)) $("layers").value = layers;
  for (const [box, , flag] of SWITCHES) $(box).checked = fl.includes(flag);
  partFlags(fl);
  const r = fl.find(f => /^r\d+$/.test(f));
  FRONT.now = frontOf(fl);
  pendingRounds = r ? +r.slice(1) : id ? 0 : 1e4;      // a bare product opens full; an address that names a caliber says itself how many
  useCalibers(id, variant, quiet);
}
let pendingRounds = null;

function useCalibers(id, variant, quiet) {
  const raw = cfg.versions[VERSION], rawCals = raw.calibers || raw.items || [];
  const names = variantNames(), base = versionSet("insert");
  const keys = Object.keys(names).filter(k => k === "insert" || rawCals.some(c => (c.variant_fields || {})[k]) || base.calibers.some(c => c.files[k]));
  const word = (keys.map(k => names[k].match(/ (\S+)$/)).find(Boolean) || ["", "type"])[1], stack = (cfg.unit || "Tray") + "s";      // "Foam drawer": the row is called Drawer, the button Foam
  $("variant").replaceChildren(...keys.map(k => { const o = new Option(names[k], k); o.dataset.short = names[k].replace(" " + word, ""); return o; }));
  for (const id of ["variant", "pvariant"]) $(id).previousElementSibling.textContent = word[0].toUpperCase() + word.slice(1);
  $("layers").previousElementSibling.textContent = stack; $("layers").options[0].dataset.short = "1";
  $("variant").value = keys.includes(variant) ? variant : keys.includes(cfg.default_variant) ? cfg.default_variant : "insert";
  $("variant").hidden = keys.length < 2;
  set = versionSet();
  $("front").replaceChildren(...Object.entries(set.fronts || {}).map(([k, name]) => new Option(name, k))); $("front").value = FRONT.now; $("front").hidden = !set.fronts;
  $("cals").replaceChildren(...set.calibers.map(c => calButton(c, c.name, () => select(c.id), simOK()))); $("cals").classList.remove("ready");
  for (const [box, field] of SWITCHES) $(box + "l").hidden = !set.calibers.some(c => c[field]);
  $("layers").hidden = !set.calibers.some(c => c.layer_pitch);         // stacking products only
  $("layers").options[0].text = cfg.unit ? "1 " + cfg.unit.toLowerCase() : "1 layer";
  $("m-play").hidden = !playOK(); $("m-try").hidden = !tryOK(); $("m-build").hidden = !buildOK();
  $("apartl").hidden = !set.calibers.some(c => c.layer_pitch);
  select(set.calibers.some(c => c.id === id) ? id : set.calibers[0].id, quiet);
}
for (const id of ["layers", ...SWITCHES.map(s => s[0])]) $(id).onchange = () => show(true);
$("variant").onchange = $("front").onchange = () => {   // the calibers again, expanded for the variant and with the front
  if ($("front").value) FRONT.now = $("front").value;
  set = versionSet(); cal = set.calibers.find(c => c.id === (cal && cal.id)) || set.calibers[0];
  show(true);
};
function select(id, quiet) {
  if (cal && cal.id !== id) Pieces.clear();
  cal = set.calibers.find(c => c.id === id);
  for (const b of $("cals").children) press(b, b.dataset.id === id);
  if (mode !== "playground") tint(cal.color);
  if (!quiet) show(true);
}

const layersOf = c => c.layer_pitch ? +$("layers").value : 1, laid = c => ({ split: isOn("split", c), row: isOn("row", c), route: !!cfg.simulation });      // for productItems (stack.js)
function saveCurrentHash() {
  const c = cal, n = roundsWanted(), fl = SWITCHES.filter(([box, field]) => c[field] && $(box).checked).map(s => s[2]).concat(frontFlag() || [], partFlagsNow(c));
  if (n) fl.push("r" + n);
  fl.push(...editFlags(c.id));
  const at = [VERSION, c.id, $("variant").value, $("layers").value]; if (fl.length) at.push(fl.join(","));
  setAddress(withProduct(at.join("/")));
}

let token = 0, shown = null;                          // shown: the caliber whose parts are on screen, and its layers
async function show(keepAngle, keepView) {
  if (mode === "try") { tryBuild(keepAngle); return; }
  if (mode === "build") { showMode(); buildBuild(); return; }
  if (mode === "simulate" && SIM.n >= 0) { showMode(); simVariant(); return; }
  if (mode === "live") { showMode(); liveEnter(["live", $("variant").value, LV.view.toLowerCase()].join("/")); return; }
  if (mode !== "current") return;
  editOff(true); Card.leave("stress"); showMode();
  const t = ++token, c = cal, chosen = $("variant").value, layers = layersOf(c);
  [2, 3].forEach(n => $("layers").options[n - 1].text = (isOn("row", c) ? "Row of " : "Stack of ") + n);
  tint(c.color);
  roundsSlider(c); drawersFit();
  saveCurrentHash();
  about(); sync();
  status("Loading " + c.name + "…");
  let list;
  try { list = await productItems(c, c.files[chosen] ? chosen : "insert", layers, laid(c)); }
  catch (err) { if (t === token && mode === "current") { items = []; shown = null; partPick(null); redraw(); about(); loadFailed(err); } return; }      // not the one before, under the name of this one
  if (t !== token || mode !== "current") return;      // a newer selection won
  status("");
  shown = { c, layers }; items = list.concat(roundItems(c, layers)); partsShown(); saveCurrentHash();      // once more: what is hidden goes by the parts' numbers
  if (keepView) relayout(); else frameAll(keepAngle);
}

// ------------------------------------------------------------------ the Editor's card: what it is ("model"), and all there is to say about it ("details"). The parts' faces are in parts.js, changing one in edit.js, its stress in stress.js
function about() {                                     // the face on screen, for what is chosen now; one that isn't is filled when it opens
  if (!cal || mode !== "current") return;
  const gone = Pieces.hidden.size;
  refresh("mdetails", "Details" + icon("down")); refresh("mparts", `Pieces${gone ? `, ${gone} hidden` : ""}${icon("down")}`);
  ({ model: modelFace, details: detailsFace, parts: Pieces.list, part: partFace })[Card.at]?.();
}
const COUNT = ["no", "one", "two", "three"];
function modelFace() {
  const c = cal, n = layersOf(c), unit = (cfg.unit || "Tray").toLowerCase(), way = (c.specs || {})["The line"];
  $("mname").textContent = c.capacity ? c.name : PRODUCT.name; $("mbuild").hidden = !buildOK();
  $("msay").textContent = c.capacity ? `Holds ${plural(c.capacity * n, "round")}${n > 1 ? c.drawers ? ` in ${COUNT[n]} ${unit}s` : `, ${c.capacity} in each ${unit}` : c.drawers ? ` in ${COUNT[c.drawers.length]} drawer${c.drawers.length > 1 ? "s" : ""}` : ""}.` : way ? `For fired, empty cases: the line is ${way}.` : "";
}
function detailsFace() {
  info(cal, cal.files[$("variant").value] ? $("variant").value : "insert");
  $("mopen").hidden = !cal.open;
}
const ROWS = 7;                                        // so many facts are to be read at once; the rest is folded away
function info(c, variant) {
  const rows = [], row = (k, v, short) => v && rows.push([k, v, short]), names = [cfg.simulation && c.name, $("variant").hidden ? "" : $("variant").selectedOptions[0].text, `version ${set.version || VERSION}`].filter(Boolean).join(", ");
  if (c.hole_diameter !== undefined) trayRows(c, row);
  else {                                             // another product: its "specs" (and "variant_specs" over them) and mass
    for (const [k, v] of Object.entries({ ...c.specs, ...(c.variant_specs || {})[variant] })) row(esc(k), esc(v), esc((c.spec_shorts || {})[k] || ""));
    if (c.mass_g && c.mass_g[variant] !== undefined) row("Mass", `${c.mass_g[variant]} g`);
  }
  if (c.note && !cfg.simulation) row("Notes", esc(c.note));
  fill($("info"), `<p class="soft">${esc(names[0].toUpperCase() + names.slice(1))}</p>` + toPrint(c)
    + (cfg.simulation ? `<p class="note">${esc(c.note)}</p>` : "") + (/untested|printed yet/i.test(c.note || "") ? `<p class="note">Not printed yet: every fit is an estimate. Print the test pieces first.</p>` : ""));
  fill($("mfacts"), facts(rows.slice(0, ROWS)) + (rows.length > ROWS ? fold("More", facts(rows.slice(ROWS), false)) : ""));
}
function toPrint(c) {                                 // rounds, time and filament: a tray with its supports, or the whole frame or machine, without the test pieces, as the home page's cards have it (tools/pages.py)
  if (!c.capacity && !c.print_parts) return "";
  const rows = c.mass_g || c.print_parts ? planParts(c, 1).filter(r => r.mat !== "foam" && !r.once) : [], sum = f => rows.reduce((a, r) => a + r.qty * (f(r) || 0), 0), t = sum(r => r.t), g = sum(r => r.g);
  if (c.drawers) { const n = c.drawers.length; return `<p class="lead">A ${cfg.unit.toLowerCase()} with ${n > 1 ? "two drawers" : "one drawer"}, ${c.capacity / n} rounds${n > 1 ? " each" : ""}. All of it takes ${hm(t)} to print and ${g1(g)} g of filament.</p>`; }
  if (!c.capacity) return `<p class="lead">${sum(() => 1)} printed parts, ${hm(t)} and ${grams(g)} of filament in all.</p>`;
  return `<p class="lead">Holds ${c.capacity} rounds.${t && g ? ` A ${(cfg.unit || "Tray").toLowerCase()} takes ${hm(t)} to print and ${g1(g)} g of filament.` : ""}</p>`;
}
const stlZip = (c, what = "download") => c.stl && INDEX && INDEX.repository ? `https://github.com/${INDEX.repository.github}/releases/${what}/${what === "tag" ? c.stl.split("/")[0] : c.stl}` : "";      // the STL files aren't on the site
function files(c) {
  const rows = c.print_files.map(f => ({ ...f, small: f.material + (f.bed_mm ? `, bed ${by(f.bed_mm)} mm` : ""), href: assetURL(f.file) }));
  if (stlZip(c)) rows.push({ name: "The parts as STL files", small: "ZIP, for any slicer", href: stlZip(c), file: c.stl, note: `Every part as it prints${c.variant_fields ? ", of both kinds" : ""}, the test pieces too. The ZIP comes from the project's releases on GitHub.` });
  fill($("files"), rows.map(f => `<details class="fold" data-k="${esc(f.name)}"><summary><span><b>${esc(f.name)}</b><small>${esc(f.small)}</small></span>${icon("down")}</summary><div>${esc(f.note)}</div></details>`).join("")
    + `<p class="note">3MF projects for PrusaSlicer, with the parts laid out${c.capacity ? ", their brims and colour changes" : ", their brims and their infill"}. Your own printer and filament profiles apply.</p>${cfg.print && cfg.print.settings ? `<p class="note">Another slicer opens the parts without their settings. Set them there: ${esc(cfg.print.settings)}.</p>` : ""}`);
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
    `${light.posts} posts (Ø${light.post_diameter_min} and up) that carry the pads: the rounds stand on the floor, the foam holds them upright`, light && `only the ${light.floor} mm floor`);
  row("Finger notches", notch && `2 side${notch.shape ? ", " + notch.shape : ""}, ${by(notch.width_x_depth)}`);
  row("Foam pads", pad && `${pad.count} × ${pad.thickness} mm per tray, ${pad.area_cm2} cm² of sheet; holes Ø${pad.hole_diameter} (${pad.rule}, case ${c.cartridge.case_base_diameter} mm); fit strip ${pad.fit_strip[0]}–${pad.fit_strip[pad.fit_strip.length - 1]}`, pad && `${pad.count} × ${pad.thickness} mm per tray`);
  row("Round above insert", `${c.round_exposed_above_insert} mm`);
  if (isOn("split", c)) {
    row("Split in half", `${split.same_half ? "one half, printed twice (the second copy turns round)" : "a front half and a back half"}, ${by(split.size_mm, " mm")} each: fits a 180 mm bed. Slide-lock hooks: ${esc(split.assembly)}`, "two halves that fit a 180 mm bed");
    row("CAD mass", (split.same_half ? `2 × ${split.mass_g.half} g halves` : `${split.mass_g.front} g front + ${split.mass_g.back} g back half`) + ` (whole tray ${g.insert} g)`);
  } else row("CAD mass", `${g.insert} g`);
  row("Stacking", `no posts: the ${st.supports_per_layer} carry the tray above, located by ${st.pins_per_layer} pins Ø${st.pin_diameter}; layer pitch ${c.layer_pitch}`, `on pins, a tray every ${c.layer_pitch} mm`);
  row(sup && (sup.label || "Supports"), sup && `${sup.per_layer}; ${sup.silica_g_per_layer ? sup.silica_g_per_layer + " g silica gel and " : ""}${g.supports_per_layer} g PETG per layer${sup.silica_g_per_layer ? "" : ", no silica gel"}; ${sup.height} mm tall, in the bands between the rounds. The cassettes of the version before fit the same pins.`);
  row("Rounds by stacking", c.stacks && Object.entries(c.stacks).map(([r, s]) => `${r}: ${s.trays.length > 1 ? s.trays.join(" + ") + " stacked" : "one " + s.trays[0] + "-round tray"}, box ${s.box_inner_height} mm inside`).join("<br>"));
  row("Box", `${by(cfg.box.outer)} outer`);
}

// ------------------------------------------------------------------ stand-in rounds
// Rounds drawn in the holes (config.json "holes", from v8), filled front to back on every layer of the stack.
// They're a picture made from the two sizes config.json gives for each caliber, rim diameter and overall length: the
// case / bullet split and the nose shape are the same for every caliber. They stand rim down on the floor of the hole.
const roundsWanted = () => $("roundsl").hidden ? 0 : +$("nrounds").value;
function roundsSlider(c) {
  const s = $("nrounds"), max = roomFor(c), was = +s.value, wasMax = +s.max;
  $("roundsl").hidden = !max;
  if (!max) return;
  const want = pendingRounds !== null ? pendingRounds : was && was === wasMax ? max : was;   // a full tray stays full
  s.max = max; s.value = Math.min(want, max); pendingRounds = null;
  $("nroundsv").textContent = `${s.value} of ${max}`; s.style.setProperty("--n", max > 100 ? max / 4 : max);      // more marks than that would run into each other
  s.style.setProperty("--gap-n", max > 60 ? "1px" : "1.5px");
}
const roundItems = (c, layers, want = roundsWanted()) => roundsIn(c, layers, Math.min(want, c ? roomFor(c) : 0), isOn("row", c));
$("nrounds").oninput = () => {
  if (mode === "try") { $("nroundsv").textContent = `${$("nrounds").value} of ${$("nrounds").max}`; clearTimeout(TR.wait); TR.wait = setTimeout(tryBuild, 120); return; }
  if (!shown) return;
  $("nroundsv").textContent = `${$("nrounds").value} of ${$("nrounds").max}`;
  items = items.filter(i => i.kind !== "rounds").concat(roundItems(shown.c, shown.layers));
  partsShown(); saveCurrentHash();
};
