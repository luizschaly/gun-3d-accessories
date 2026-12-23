"use strict";
// The current products: modes, address, versions, calibers and variants, the details and print files, stand-in rounds.
// ------------------------------------------------------------------ shared UI
let cfg, set, cal;                                  // set: the chosen version's {version, stacking, calibers}
const variantNames = () => ({ insert: "Standard", ...(cfg && cfg.variants) });      // a product can name its own: "variants": {file key: name}

// Small builders shared by the panels and menus.
const plural = (n, one, many = one + "s") => `${n} ${n === 1 ? one : many}`;
const loadFailed = (err, again = () => show(true)) => status("Couldn't load the models: " + err.message, 0, again);

const caption = (name, text) => `<b>${esc(name)}</b><small>${text}</small>`;
function labels(a, b) {                              // captions over the two halves of a comparison
  $("lblA").hidden = $("lblB").hidden = $("divider").hidden = !b;
  if (b) { $("lblA").innerHTML = a; $("lblB").innerHTML = b; }
}

// Three categories with their own scene, camera and address; switching keeps them.
let mode = "current", tab = "info";                  // tab: the side panel's page for the current products
const saved = { current: null, prototype: null, playground: null, simulate: null, try: null };
const TOUCH = matchMedia("(pointer: coarse)").matches;
const HINTS = TOUCH ? { current: "One finger turns it, two zoom and move it", playground: "Tap a tile or a box to place the next one", simulate: "Tap a case to follow it", try: "Drag a part to pick it up" }
  : { current: "Drag to turn it, Shift-drag to move it, scroll to zoom", playground: "Click a tile or a box to place the next one", simulate: "Click a case to follow it", try: "Drag a part to pick it up, drag beside it to turn the view" };
function showMode() {                                  // what belongs to this category: elements marked data-for
  for (const el of document.querySelectorAll("[data-for]")) el.classList.toggle("off", !el.dataset.for.split(" ").includes(mode));
  for (const [b, m] of [["m-current", "current"], ["m-play", "playground"], ["m-try", "try"], ["m-sim", "simulate"], ["m-proto", "prototype"]]) press($(b), m === mode);
  $("title").textContent = PRODUCT.name + ($("modes").offsetWidth || mode === "current" ? "" : { playground: ": playground", simulate: ": simulation", try: ": try it" }[mode] || ": prototypes");
  $("dock").classList.toggle("slim", mode === "current" && simOK());      // no variants, layers or rounds to choose
  $("measure").hidden = mode === "simulate" || mode === "try";      // things that move
  if (mode !== "prototype") $("dock").hidden = false;
  hint(mode, HINTS[mode]);
  sync(); sheetTo();
}
function setMode(m, hash) {
  if (m === mode && !hash) return;
  MS.pts = [];
  if (A.spec) { stopAnim(false); items = []; }          // an animation isn't kept: coming back shows the view again
  if (mode === "playground" && m !== mode) { PL.ghost = []; PL.hover = null; items = playItems(); }
  if (mode === "simulate" && m !== mode) SIM.playing = false;
  if (m === "simulate" || m === "try") { if (MS.on) measureMode(false); tool(); }
  arrive();
  if (m !== mode) saved[mode] = !items.length ? null : { items, cmpItems, cam: { ...cam }, hash: location.hash, lblA: $("lblA").innerHTML, lblB: $("lblB").innerHTML };
  if (mode === "try" && m !== mode) { tryLeave(); saved.try = null; }      // built again when coming back
  const mode0 = mode, s = m !== mode0 ? saved[m] : null;
  mode = m;
  $("animbtn").hidden = m === "current" ? !cal : m !== "prototype" || !(P.model && P.model.views && P.model.views.some(v => v.anim));
  if (m !== mode0) {
    items = s ? s.items : []; cmpItems = s ? s.cmpItems : null; drawn = !!s;
    if (s) { Object.assign(cam, s.cam); labels(s.lblA, s.cmpItems && s.lblB); } else labels();
    SHEET.at = 0;
  }
  showMode();
  redraw();
  if (m === "current") {
    if (cal) tint(cal.color);
    if (hash) applyCurrentHash(hash);
    else if (s && mode0 === "try") applyCurrentHash(s.hash);      // that page has its own caliber and rounds
    else if (s) { history.replaceState(null, "", s.hash); about(); }
    else if (cal) show(false);
  } else if (m === "playground") playEnter(hash, !!s);
  else if (m === "simulate") simEnter(hash, !!s);
  else if (m === "try") tryEnter(hash);
  else {
    sheetTo(1);                                        // the list is what this category is about
    if (hash) protoEnter(hash);
    else if (P.catalog) { renderBrowser(); saveHash(); if (!s && P.model) showProto(false); }
    else protoEnter("#prototype");
  }
}
for (const [b, m] of [["m-current", "current"], ["m-proto", "prototype"], ["m-play", "playground"], ["m-try", "try"], ["m-sim", "simulate"]]) $(b).onclick = () => setMode(m);
$("reset").onclick = () => { if (A.spec) { A.hand = false; animLook(A.look, true); } else frameAll(false); };
$("animbtn").onclick = () => {
  if (mode === "current" && simOK()) { setMode("simulate"); return; }
  if (mode === "current") { if (cal && productAnim(cal)) configAnim(); else assemblyAnim(); return; }
  const m = P.model, a = m && m.views.find(v => v.anim && v.key === P.view) || m && m.views.find(v => v.anim);
  if (a) { P.view = a.key; $("pview").value = a.key; showProto(true); }
};
$("tabs").onclick = e => { const b = e.target.closest("button"); if (b) { tab = b.dataset.tab; about(); if (cal) saveCurrentHash(); if (SHEET.at === 0) sheetTo(1); } };

// ------------------------------------------------------------------ current products
// Hash: #<version>/<caliber>/<variant>/<layers>/<flags>[/<compare version>]. flags, comma separated: those of SWITCHES,
// "r<n>" (rounds shown) and "plan" (the side panel's Plan page).
// The versions come from config.json ("versions", newest first: the first is the current design). Links without a version
// are v3.2 links (from before v4).
// Every address starts with the product: #<product>/<the rest as above>. Links without a known product are the first
// product's (all links from before products.json).
let VERSIONS = [], INDEX = null, PRODUCT = null;
// The view's switches: [checkbox (its label is <id>l), the caliber field it needs, its flag in the address, on by default]
const SWITCHES = [["cas", "supports", "nocas", true], ["split", "split", "split"], ["dopen", "open", "shut", true], ["explode", "explode", "exploded"], ["row", "row_pitch", "row"]];
const isOn = (id, c) => mode !== "try" && !!(c && c[SWITCHES.find(s => s[0] === id)[1]] && $(id).checked);
// A version with its calibers expanded (viewer/config.js) for a variant: the chosen one unless named.
const expanded = new Map();
const currentVariant = () => $("variant").value || (cfg && cfg.default_variant) || "insert";
function versionSet(v, variant = currentVariant()) {
  const raw = (cfg.versions || {})[v];
  if (!raw) return raw;
  const key = v + "|" + variant;
  if (!expanded.has(key)) {
    const s = { ...raw, calibers: (raw.calibers || raw.items || []).map(c => expandCal(c, raw.templates, variant)) };
    delete s.templates;
    for (const c of s.calibers) { c.files = c.files || {}; if (!c.files.insert && c.files.main) c.files.insert = c.files.main; }
    expanded.set(key, s);
  }
  return expanded.get(key);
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
  if (p[0] === "prototype") return "#" + rest;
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
const isProtoHash = h => /^#?prototype(\/|\?|$)/.test(splitHash(h).rest);
const isPlayHash = h => /^#?playground(\/|$)/.test(splitHash(h).rest);
const withProduct = rest => "#" + PRODUCT.id + (rest.replace(/^#/, "") ? "/" + rest.replace(/^#/, "") : "");
addEventListener("hashchange", () => {                // a link or the address bar changed the view (replaceState doesn't fire this)
  if (!cfg) return;
  const { prod, rest } = splitHash(location.hash);
  if (prod !== PRODUCT) { useProduct(prod, rest); return; }
  if (isProtoHash(rest)) setMode("prototype", rest);
  else if (isPlayHash(rest) && playOK()) setMode("playground", rest);
  else if (isTryHash(rest) && tryOK()) setMode("try", rest);
  else if (simOK() && (isSimHash(rest) || rest === "#")) setMode("simulate", rest);
  else setMode("current", rest || "#");
});
const pickProduct = p => p !== PRODUCT && useProduct(p, mode === "playground" ? "#playground" : mode === "try" ? "#try" : "#");

// Switch to a product: forget the other product's scene and prototype list, read its config.json and show it.
let productToken = 0;
async function useProduct(prod, rest) {
  const t = ++productToken;
  stopAnim(false); tryLeave(); TR.hash = "";
  PRODUCT = prod; BASE = prod.path;
  document.title = `${prod.name}: viewer`;
  items = []; cmpItems = null; shown = { a: null, b: null }; for (const k in saved) saved[k] = null;
  Object.assign(SIM, { run: null, playing: false, shapes: null, token: SIM.token + 1 });
  cal = null; cfg = null; expanded.clear();
  Object.assign(P, { catalog: null, source: "", error: "", it: null, model: null, view: "", cmp: "", level: "list", scroll: {} });
  cam.box = null; drawn = false; labels(); $("title").textContent = prod.name; redraw();
  let config;
  try {
    meshIndex(BASE);                                  // fetched alongside
    config = await readJSON("config.json");
  } catch (e) { if (t === productToken) status(`Couldn't read ${prod.name}: ${e.message}`, 0, () => useProduct(prod, rest)); return; }
  if (t !== productToken) return;
  mode = "current";
  start(config, rest);
}
// A product's config.json may use the generic names: "items" for the button row and "files.main" for the model, "parts"
// for extra parts ({file, at, color, name, flip}) and "specs" ({label: text}) for the info panel (versionSet() reads
// them as calibers and files.insert).
function start(config, hash = "#") {
  cfg = config; expanded.clear();
  VERSIONS = Object.keys(cfg.versions || {});
  showMode();
  $("m-sim").hidden = !simOK(); $("m-proto").hidden = simOK();
  $("m-current").hidden = !VERSIONS.length;           // a product with prototypes only opens on them
  if (!VERSIONS.length) { cal = null; set = null; setMode("prototype", isProtoHash(hash) ? hash : "#prototype"); return; }
  $("version").replaceChildren(...VERSIONS.map(v => new Option(`${v}: ${cfg.versions[v].title}`, v)));
  $("version").hidden = VERSIONS.length < 2;
  if (isProtoHash(hash)) {
    applyCurrentHash("", true);
    setMode("prototype", hash);
  } else if (isPlayHash(hash) && (applyCurrentHash("", true), playOK())) setMode("playground", hash);
  else if (isTryHash(hash) && (applyCurrentHash("", true), tryOK())) setMode("try", hash === "#try" ? "" : hash);
  else if (simOK() && (isSimHash(hash) || hash === "#")) { applyCurrentHash("", true); setMode("simulate", hash); }      // it opens on this
  else applyCurrentHash(isPlayHash(hash) || isTryHash(hash) ? "#" : hash);
}

function applyCurrentHash(hash, quiet) {
  if (!VERSIONS.length) { if (!quiet) setMode("prototype", "#prototype"); return; }
  hash = splitHash(hash).rest;
  let parts = decodeURIComponent(hash.replace(/^#/, "")).split("/").filter((x, i) => x || i);
  let version = VERSIONS[0];
  if (VERSIONS.includes(parts[0])) version = parts.shift();
  else if (/^v\d+(\.\d+)*$/.test(parts[0] || "")) parts.shift();   // a version that is gone: the current one, same caliber
  const [id, variant, layers, flags = "", cmp] = parts;
  const fl = flags.split(",");
  if (layers) $("layers").value = layers;
  for (const [box, , flag, on = false] of SWITCHES) $(box).checked = fl.includes(flag) !== on;
  const r = fl.find(f => /^r\d+$/.test(f));
  pendingRounds = r ? +r.slice(1) : 0;
  if (fl.includes("plan")) tab = "planner";
  pendingCmp = cmp || "";
  useVersion(version, id, variant, quiet);
}
let pendingCmp = "", pendingRounds = null;

function useVersion(version, id, variant, quiet) {
  if (!cfg.versions[version]) version = VERSIONS[0];
  $("version").value = version;
  const raw = cfg.versions[version], rawCals = raw.calibers || raw.items || [];
  const names = variantNames(), base = versionSet(version, "insert");
  const keys = Object.keys(names).filter(k => k === "insert" || rawCals.some(c => (c.variant_fields || {})[k]) || base.calibers.some(c => c.files[k]));
  const last = names.insert.match(/ \S+$/), same = last && keys.every(k => names[k].endsWith(last[0]));      // "Standard drawer", "Foam drawer": the buttons leave the shared word out
  $("variant").replaceChildren(...keys.map(k => { const o = new Option(names[k], k); if (same) o.dataset.short = names[k].slice(0, -last[0].length); return o; }));
  $("variant").value = keys.includes(variant) ? variant : keys.includes(cfg.default_variant) ? cfg.default_variant : "insert";
  $("variant").hidden = keys.length < 2;
  set = versionSet(version);
  $("cals").replaceChildren(...set.calibers.map(c => calButton(c, c.name, () => select(c.id), simOK()))); $("cals").classList.remove("ready");
  for (const [box, field] of SWITCHES) $(box + "l").hidden = !set.calibers.some(c => c[field]);
  $("layers").hidden = !set.calibers.some(c => c.layer_pitch);         // stacking products only
  $("layers").options[0].text = cfg.unit ? "1 " + cfg.unit.toLowerCase() : "1 layer";
  $("m-play").hidden = !playOK(); $("m-try").hidden = !tryOK();
  select(set.calibers.some(c => c.id === id) ? id : set.calibers[0].id, quiet);
}
$("version").onchange = () => { pendingCmp = $("ccmp").value === $("version").value ? "" : $("ccmp").value; useVersion($("version").value, cal && cal.id, $("variant").value); };
for (const id of ["layers", "ccmp", ...SWITCHES.map(s => s[0])]) $(id).onchange = () => show(true);
$("variant").onchange = () => {                       // the calibers again, expanded for the variant
  set = versionSet($("version").value); cal = set.calibers.find(c => c.id === (cal && cal.id)) || set.calibers[0];
  show(true);
};
function select(id, quiet) {
  cal = set.calibers.find(c => c.id === id);
  $("animbtn").hidden = !cal || mode !== "current";
  for (const b of $("cals").children) press(b, b.dataset.id === id);
  if (mode === "current" || mode === "try") tint(cal.color);
  // versions to compare with: the others that have this caliber
  const others = VERSIONS.filter(v => v !== $("version").value && versionSet(v).calibers.some(c => c.id === id));
  const keep = pendingCmp || $("ccmp").value;
  $("ccmp").replaceChildren(new Option("Don't compare", ""), ...others.map(v => new Option("Compare with " + v, v)));
  $("ccmp").value = others.includes(keep) ? keep : "";
  $("ccmp").disabled = !others.length; $("ccmp").hidden = !others.length; pendingCmp = "";   // one version: nothing to compare
  if (!quiet) show(true);
}

// The items of a product stack: the insert (or drawer) of every layer, its supports (c.supports: the parts between the
// layers, placed relative to the layer's deck at z = height) and c.parts, drawn on every layer: "variants" limits a part
// to some variants, "stand" lays down a part stored in its print pose, and "with_drawer" moves it with the main model
// when the drawer is open (c.open: how far).
// split: the tray as its two halves (c.split): one file drawn twice, the second copy turned round, or front and back files.
// Exploded (c.explode): the top box taken apart, its drawer moved by c.explode.drawer instead of c.open and each part
// by its own "explode" on top of that (a part "with_drawer") or of its place.
const NOWHERE = [0, 0, 0];
const layersOf = c => c.layer_pitch ? +$("layers").value : 1;
const boxOff = (c, k) => isOn("row", c) ? [k * c.row_pitch, 0, 0] : [0, 0, k * (c.layer_pitch || 0)];   // box k: beside or above box 1
const drawerMove = (c, k, layers) => mode === "try" || k < layers - 1 ? NOWHERE : isOn("explode", c) ? c.explode.drawer : isOn("dopen", c) ? c.open : NOWHERE;   // only the top box
async function productItems(c, variant, layers, cas = $("cas").checked, split = isOn("split", c)) {
  const sup = cas && c.supports ? c.supports.items : [], parts = (c.parts || []).filter(i => !i.variants || i.variants.includes(variant));
  const tray = !split ? [{ file: c.files[variant], name: c.open ? "Drawer, box" : "Insert, layer" }]
    : c.split.files.half ? [{ file: c.split.files.half, name: "Tray half, layer" }, { file: c.split.files.half, turn: c.split.turn_about, name: "Tray half (second copy, turned), layer" }]
    : [{ file: c.split.files.front, name: "Front half, layer" }, { file: c.split.files.back, name: "Back half, layer" }];
  const load = list => Promise.all(list.map(i => mesh(i.file, i)));
  const [mTray, mSup, mParts] = await Promise.all([tray, sup, parts].map(load)), col = hex(c.color), out = [];
  for (let k = 0; k < layers; k++) {
    const box = boxOff(c, k), drawer = drawerMove(c, k, layers), ex = isOn("explode", c) && k === layers - 1;
    // kind and layer: for the assembly animation
    const put = (m, at, color, name, kind, more) => out.push({ m, off: add(box, at), col: color, name, kind, layer: k, ...more });
    tray.forEach((i, n) => put(mTray[n], drawer, n ? col.map(v => v * 0.72) : col, `${i.name} ${k + 1}`, "tray", { half: n }));
    sup.forEach((i, n) => put(mSup[n], add(i.at, [0, 0, c.height]), hex(i.color), `${i.name}, layer ${k + 1}`, i.flip || /lid/i.test(i.name) ? "lid" : "support"));
    parts.forEach((i, n) => put(mParts[n], add(add(i.at || NOWHERE, i.with_drawer ? drawer : NOWHERE), ex && i.explode || NOWHERE), hex(i.color || c.color), i.name || "Part", "part", { alpha: i.alpha, part: i }));
  }
  return out;
}

function saveCurrentHash() {
  const c = cal, n = roundsWanted(), fl = SWITCHES.filter(([box, field, , on = false]) => c[field] && $(box).checked !== on).map(s => s[2]);
  if (n) fl.push("r" + n);
  if (tab === "planner") fl.push("plan");
  const at = [$("version").value, c.id, $("variant").value, $("layers").value, fl.join(",")];
  if ($("ccmp").value) at.push($("ccmp").value);
  history.replaceState(null, "", withProduct(at.join("/")));
}

let token = 0, shown = { a: null, b: null };
async function show(keepAngle) {
  if (mode === "try") { tryBuild(keepAngle); return; }
  if (mode !== "current") return;
  stopAnim(false);
  const t = ++token, c = cal, chosen = $("variant").value, pick = c => c.files[chosen] ? chosen : "insert", layers = layersOf(c);
  [2, 3].forEach(n => $("layers").options[n - 1].text = (isOn("row", c) ? "Row of " : "Stack of ") + n);
  tint(c.color);
  const cv = $("ccmp").value, cc = cv && versionSet(cv).calibers.find(x => x.id === c.id);
  roundsSlider(c);
  saveCurrentHash();
  about(); sync();
  status("Loading " + c.name + "…");
  let list, other;
  try { [list, other] = await Promise.all([productItems(c, pick(c), layers), cc ? productItems(cc, pick(cc), layers) : null]); }
  catch (err) { if (t === token) loadFailed(err); return; }
  if (t !== token || mode !== "current") return;      // a newer selection won
  status("");
  shown = { a: { c, layers }, b: cc ? { c: cc, layers } : null };
  items = list.concat(roundItems(c, layers)); cmpItems = other && other.concat(roundItems(cc, layers));
  labels(caption(`${c.name}, ${$("version").value}`, size(bounds(items))), other && caption(`${cc.name}, ${cv}`, size(bounds(other))));
  frameAll(keepAngle);
}

// The side panel's three pages for the chosen caliber and variant.
function about() {
  const c = cal, variant = c && c.files[$("variant").value] ? $("variant").value : "insert";
  if (!c || mode !== "current") return;
  const pages = { info: true, files: !!c.print_files, planner: !!(c.capacity && (c.mass_g || c.print_parts)) };
  if (!pages[tab]) tab = "info";
  $("tabs").hidden = !pages.files && !pages.planner;
  for (const b of $("tabs").children) { b.hidden = !pages[b.dataset.tab]; press(b, b.dataset.tab === tab); }
  for (const p in pages) $(p).hidden = p !== tab;
  grab(c.name, c.capacity ? plural(c.capacity, "round") : "");
  if (tab === "info") info(c, variant); else if (tab === "files") files(c); else planner();
}
function info(c, variant) {
  const rows = [], row = (k, v) => v && rows.push([k, v]), names = [$("variant").hidden ? "" : $("variant").selectedOptions[0].text, `version ${set.version || $("version").value}`];
  if (c.hole_diameter !== undefined) trayRows(c, row);
  else {                                             // another product: its "specs" (and "variant_specs" over them) and mass
    for (const [k, v] of Object.entries({ ...c.specs, ...(c.variant_specs || {})[variant] })) row(esc(k), esc(v));
    if (c.mass_g && c.mass_g[variant] !== undefined) row("Mass", `${c.mass_g[variant]} g`);
  }
  if (c.note && !cfg.simulation) row("Notes", esc(c.note));
  fill($("info"), `<div><h2 class="name dup">${esc(c.name)}</h2><p class="soft">${esc(names.filter(Boolean).join(", "))}</p></div>` + toPrint(c)
    + (cfg.simulation ? `<p class="note">${esc(c.note)}</p>` : "") + (/untested|printed yet/i.test(c.note || "") ? `<p class="note">Not printed yet: every fit is an estimate. Print the test pieces first.</p>` : "") + `<div>${facts(rows)}</div>`);
}
function toPrint(c) {                                 // rounds, time and filament: the tray alone, or the whole box
  if (!c.capacity) return "";
  const rows = c.mass_g || c.print_parts ? planParts(c, 1).filter(r => c.print_parts ? r.mat !== "foam" : r.mat === "tray") : [], sum = f => rows.reduce((a, r) => a + r.qty * (f(r) || 0), 0), t = sum(r => r.t), g = sum(r => r.g);
  return figures([[c.capacity, "rounds"], [t && hm(t), `to print a ${(cfg.unit || "Tray").toLowerCase()}`], [g && g1(g) + " g", c.print_parts ? "of filament" : "of PLA"]]);
}
function files(c) {
  fill($("files"), c.print_files.map(f => `<details class="fold" data-k="${esc(f.name)}"><summary><span><b>${esc(f.name)}</b><small>${esc(f.material)}${f.bed_mm ? `, bed ${by(f.bed_mm)} mm` : ""}</small></span>${icon("down")}</summary><div>${esc(f.note)}</div></details>`).join("")
    + `<p class="note">3MF projects for PrusaSlicer, with the parts laid out, their brims and the lid's colour change. Your own printer and filament profiles apply.</p>`);
  $("files").querySelectorAll("details").forEach((d, i) => {          // beside the title, not in it: a link in a <summary> would fold it too
    const a = document.createElement("a"), f = c.print_files[i], box = document.createElement("div");
    Object.assign(a, { className: "btn icon", href: assetURL(f.file), download: f.file.split("/").pop(), title: "Download " + f.name, innerHTML: icon("download") }); a.setAttribute("aria-label", a.title);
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
const BRASS = hex("#C9A54C"), COPPER = hex("#B4703F");
const roundsWanted = () => $("roundsl").hidden ? 0 : +$("nrounds").value;
function roundsSlider(c) {
  const s = $("nrounds"), max = c.holes ? c.holes.length : 0, was = +s.value, wasMax = +s.max;
  $("roundsl").hidden = !max;
  if (!max) return;
  const want = pendingRounds !== null ? pendingRounds : was && was === wasMax ? max : was;   // a full tray stays full
  s.max = max; s.value = Math.min(want, max); pendingRounds = null;
  $("nroundsv").textContent = `${s.value} of ${max}`;
}
// one lathed surface, copied to every place, one after the other: prof [[r, z], ...] bottom to top, about +z or dir (a
// unit vector); normals smooth around, flat along
function lathe(prof, places, seg = 18, dir = [0, 0, 1]) {
  const x = norm(cross(dir, Math.abs(dir[2]) < 0.9 ? [0, 0, 1] : [0, 1, 0])), y = cross(dir, x), one = [], n = [];
  const ring = Array.from({ length: seg + 1 }, (_, i) => { const a = 2 * Math.PI * i / seg; return [0, 1, 2].map(k => Math.cos(a) * x[k] + Math.sin(a) * y[k]); });
  for (let j = 0; j + 1 < prof.length; j++) {
    const p0 = prof[j], p1 = prof[j + 1], l = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]) || 1, nr = (p1[1] - p0[1]) / l, nz = (p0[0] - p1[0]) / l;
    for (let i = 0; i < seg; i++) for (const [[r, z], u] of [[p0, ring[i]], [p1, ring[i]], [p1, ring[i + 1]], [p0, ring[i]], [p1, ring[i + 1]], [p0, ring[i + 1]]]) {
      for (let k = 0; k < 3; k++) { one.push(r * u[k] + z * dir[k]); n.push(127 * (nr * u[k] + nz * dir[k])); }
      n.push(0);
    }
  }
  const v = new Float32Array(one.length * places.length), nrm = new Int8Array(n.length * places.length);
  places.forEach((p, j) => { for (let i = 0, o = j * one.length; i < one.length; i++, o++) v[o] = one[i] + p[i % 3]; nrm.set(n, j * n.length); });
  return { ...finish(v, nrm), v: null };                // no triangles kept: measuring skips the rounds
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
  ({ m: { ...posed(m, { turn }), count: m.count / c.holes.length * n }, off, col: i ? COPPER : BRASS, name: "Rounds", ...more }));
function roundItems(c, layers, want = roundsWanted()) {
  const n = Math.min(want, c && c.holes ? c.holes.length : 0), out = [];
  if (n) for (let k = 0; k < layers; k++) out.push(...roundsAt(c, n, add(boxOff(c, k), drawerMove(c, k, layers)), { round: true, kind: "rounds", layer: k }));
  return out;
}
$("nrounds").oninput = () => {
  if (mode === "try") { $("nroundsv").textContent = `${$("nrounds").value} of ${$("nrounds").max}`; clearTimeout(TR.wait); TR.wait = setTimeout(tryBuild, 120); return; }
  if (!shown.a) return;
  $("nroundsv").textContent = `${$("nrounds").value} of ${$("nrounds").max}`;
  items = items.filter(i => !i.round).concat(roundItems(shown.a.c, shown.a.layers));
  if (cmpItems && shown.b) cmpItems = cmpItems.filter(i => !i.round).concat(roundItems(shown.b.c, shown.b.layers));
  saveCurrentHash();
  redraw();
};
