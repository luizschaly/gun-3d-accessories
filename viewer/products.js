"use strict";
// The current products: product menu, address, versions, calibers and variants, the info panel, stand-in rounds.
// ------------------------------------------------------------------ shared UI
let cfg, set, cal;                                  // set: the chosen version's {version, stacking, calibers}
const VARIANTS = { insert: "Standard", insert_ridged: "Grip ridges" };
const variantNames = () => ({ ...VARIANTS, ...(cfg && cfg.variants) });      // a product can name its own: "variants": {file key: name}
let timer;
function status(text, ms) { const s = $("status"); s.textContent = text; s.style.display = text ? "block" : "none"; clearTimeout(timer); if (ms) timer = setTimeout(() => status(""), ms); }

function labels(a, b) {                              // captions over the two halves of a comparison
  $("lblA").hidden = $("lblB").hidden = $("divider").hidden = !b;
  if (b) { $("lblA").innerHTML = a; $("lblB").innerHTML = b; }
}

// Two categories with their own scene, camera and address; switching keeps both.
let mode = "current";
const saved = { current: null, prototype: null, playground: null };
const HINT = $("hint").textContent;
function setMode(m, hash) {
  if (m === mode && !hash) return;
  MS.pts = [];
  if (A.spec) { stopAnim(false); items = []; }          // an animation isn't kept: coming back shows the view again
  if (mode === "playground" && m !== mode) { PL.ghost = []; PL.hover = null; items = PL.items.concat(PL.tileItems, PL.shelfItems); }
  if (m !== mode) saved[mode] = !items.length ? null : { items, cmpItems, cam: JSON.parse(JSON.stringify(cam)), hash: location.hash, lblA: $("lblA").innerHTML, lblB: $("lblB").innerHTML };
  const mode0 = mode;
  mode = m;
  $("m-current").setAttribute("aria-pressed", m === "current"); $("m-proto").setAttribute("aria-pressed", m === "prototype"); $("m-play").setAttribute("aria-pressed", m === "playground");
  document.querySelector("header").dataset.mode = m;
  $("g-current").hidden = m !== "current"; $("g-proto").hidden = m !== "prototype"; $("g-play").hidden = $("play").hidden = m !== "playground";
  $("hint").textContent = m === "playground" ? PLAY_HINT() : HINT;
  $("info").hidden = m !== "current" || !cal;
  $("planner").hidden = m !== "current" || !plan.open; $("hint").hidden = !$("planner").hidden;
  $("browser").hidden = m !== "prototype" || P.panelHidden; $("showpanel").hidden = m !== "prototype" || !P.panelHidden;
  $("animbtn").hidden = m === "current" ? !cal : m === "playground" || !(P.model && P.model.views && P.model.views.some(v => v.anim));
  const s = m !== mode0 ? saved[m] : null;
  if (m !== mode0) {
    items = s ? s.items : []; cmpItems = s ? s.cmpItems : null;
    if (s) { Object.assign(cam, s.cam); labels(s.lblA, s.cmpItems && s.lblB); } else labels();
  }
  redraw();
  if (m === "current") {
    if (hash) applyCurrentHash(hash);
    else if (s) history.replaceState(null, "", s.hash);
    else if (cal) show(false);
  } else if (m === "playground") playEnter(hash, !!s);
  else if (hash) protoEnter(hash);
  else if (P.catalog) { renderBrowser(); saveHash(); if (!s && P.model) showProto(false); }
  else protoEnter("#prototype");
}
$("m-current").onclick = () => setMode("current");
// phone header: the menu shows every control; the view resizes with the header
$("menu").onclick = () => {
  const open = document.querySelector("header").classList.toggle("open");
  $("menu").setAttribute("aria-expanded", open); $("menu").textContent = open ? "✕" : "☰";
};
$("reset").onclick = () => frameAll(false);
$("animbtn").onclick = () => {
  if (mode === "current") { if (cal && productAnim(cal)) configAnim(); else assemblyAnim(); return; }
  const m = P.model, a = m && m.views.find(v => v.anim && v.key === P.view) || m && m.views.find(v => v.anim);
  if (a) { P.view = a.key; $("pview").value = a.key; showProto(true); }
};
const phone = () => matchMedia("(max-width: 820px), (max-height: 500px)").matches;
$("info").classList.toggle("shut", phone());
$("info").addEventListener("click", e => { if (phone() && e.target.closest("h2")) $("info").classList.toggle("shut"); });
if (matchMedia("(pointer: coarse)").matches) $("hint").textContent = "One finger: rotate · Two fingers: zoom and pan · Double-tap: reset view";
$("m-proto").onclick = () => setMode("prototype");
$("m-play").onclick = () => setMode("playground");

// ------------------------------------------------------------------ current products
// Hash: #<version>/<caliber>/<variant>/<layers>/<flags>[/<compare version>]. flags: "posts" and/or "nocas" (cassettes or fins hidden), comma separated.
// The versions come from config.json ("versions", newest first: the first is the current design). Links without a version
// are v3.2 links (from before v4).
// Every address starts with the product: #<product>/<the rest as above>. Links without a known product are the first
// product's (all links from before products.json).
let VERSIONS = [], INDEX = null, PRODUCT = null;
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
  else setMode("current", rest || "#");
});
$("product").onchange = () => useProduct(INDEX.products.find(p => p.id === $("product").value), mode === "playground" ? "#playground" : "#");

// Switch to a product: forget the other product's scene and prototype list, read its config.json and show it.
let productToken = 0;
async function useProduct(prod, rest) {
  const t = ++productToken;
  stopAnim(false);
  PRODUCT = prod; BASE = prod.path; $("product").value = prod.id;
  document.title = `${prod.name}: viewer`;
  items = []; cmpItems = null; shown = { a: null, b: null }; saved.current = saved.prototype = saved.playground = null; cal = null; cfg = null; expanded.clear();
  Object.assign(P, { catalog: null, source: "", error: "", it: null, model: null, view: "", cmp: "", level: "list", scroll: {} });
  labels(); $("info").hidden = $("planner").hidden = $("browser").hidden = true; redraw();
  let config;
  try {
    [config, meshIndex] = await Promise.all([readJSON("config.json"), readJSON("viewer-meshes/index.json").catch(() => ({}))]);
  } catch (e) { if (t === productToken) status(`Could not read ${prod.name}: ${e.message}`, 6000); return; }
  if (t !== productToken) return;
  if (mode !== "current") setMode("current");
  start(config, rest);
}
// A product's config.json may use the generic names: "items" for the button row and "files.main" for the model, "parts"
// for extra parts ({file, at, color, name, flip}) and "specs" ({label: text}) for the info panel (versionSet() reads
// them as calibers and files.insert).
function start(config, hash = "#") {
  cfg = config; expanded.clear();
  VERSIONS = Object.keys(cfg.versions || {});
  $("m-current").hidden = !VERSIONS.length;           // a product with prototypes only opens on them
  if (!VERSIONS.length) { cal = null; set = null; setMode("prototype", isProtoHash(hash) ? hash : "#prototype"); return; }
  $("version").replaceChildren(...VERSIONS.map(v => new Option(`${v} · ${cfg.versions[v].title}`, v)));
  $("version").hidden = VERSIONS.length < 2;
  if (isProtoHash(hash)) {
    applyCurrentHash("", true);
    setMode("prototype", hash);
  } else if (isPlayHash(hash) && (applyCurrentHash("", true), playOK())) setMode("playground", hash);
  else applyCurrentHash(isPlayHash(hash) ? "#" : hash);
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
  $("posts").checked = fl.includes("posts");
  $("cas").checked = !fl.includes("nocas");
  $("split").checked = fl.includes("split");
  $("dopen").checked = !fl.includes("shut");
  $("explode").checked = fl.includes("exploded");
  $("row").checked = fl.includes("row");
  const r = fl.find(f => /^r\d+$/.test(f));
  pendingRounds = r ? +r.slice(1) : 0;
  if (fl.includes("plan")) plan.open = true;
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
  $("variant").replaceChildren(...keys.map(k => new Option(names[k], k)));
  $("variant").value = keys.includes(variant) ? variant : keys.includes(cfg.default_variant) ? cfg.default_variant : "insert";
  $("variant").hidden = keys.length < 2;
  set = versionSet(version);
  $("cals").replaceChildren(...set.calibers.map(c => {
    const b = document.createElement("button"); b.className = "cal"; b.textContent = c.name; b.style.setProperty("--c", c.color);
    b.onclick = () => select(c.id); b.dataset.id = c.id; return b;
  }));
  $("casl").hidden = !set.calibers.some(sup);
  $("casn").textContent = set.calibers.some(c => c.supports) ? "Supports" : "Cassettes";
  $("splitl").hidden = !set.calibers.some(c => c.split);                // split trays for 180 mm beds
  $("postsl").hidden = !set.calibers.some(c => c.files.post);
  $("layers").hidden = !set.calibers.some(c => c.layer_pitch);         // stacking products only
  $("layers").options[0].text = cfg.unit ? "1 " + cfg.unit.toLowerCase() : "1 layer";
  $("openl").hidden = !set.calibers.some(c => c.open);                  // a drawer that slides out
  $("explodel").hidden = !set.calibers.some(c => c.explode);           // parts that can be pulled apart
  $("rowl").hidden = !set.calibers.some(c => c.row_pitch);             // boxes that join side by side
  $("planbtn").hidden = !set.calibers.some(c => c.capacity && (c.mass_g || c.print_parts));
  $("m-play").hidden = !playOK();
  select(set.calibers.some(c => c.id === id) ? id : set.calibers[0].id, quiet);
}
$("version").onchange = () => { pendingCmp = $("ccmp").value === $("version").value ? "" : $("ccmp").value; useVersion($("version").value, cal && cal.id, $("variant").value); };
for (const id of ["layers", "posts", "cas", "split", "dopen", "explode", "row", "ccmp"]) $(id).onchange = () => show(true);
$("variant").onchange = () => {                       // the calibers again, expanded for the variant
  set = versionSet($("version").value); cal = set.calibers.find(c => c.id === (cal && cal.id)) || set.calibers[0];
  if (plan.open) planner();
  show(true);
};
const splitOn = c => !!(c && c.split && !$("splitl").hidden && $("split").checked);

function select(id, quiet) {
  cal = set.calibers.find(c => c.id === id);
  $("animbtn").hidden = !cal || mode !== "current";
  for (const b of $("cals").children) {
    b.setAttribute("aria-pressed", b.dataset.id === id);
    if (b.dataset.id === id) b.scrollIntoView({ block: "nearest", inline: "nearest" });   // the phone header scrolls sideways
  }
  // versions to compare with: the others that have this caliber
  const others = VERSIONS.filter(v => v !== $("version").value && versionSet(v).calibers.some(c => c.id === id));
  const keep = pendingCmp || $("ccmp").value;
  $("ccmp").replaceChildren(new Option("Compare: off", ""), ...others.map(v => new Option("Compare with " + v, v)));
  $("ccmp").value = others.includes(keep) ? keep : "";
  $("ccmp").disabled = !others.length; $("ccmp").hidden = !others.length; pendingCmp = "";   // one version: nothing to compare
  if (!quiet) show(false);
}

// The items of a product stack: inserts, posts between the layers (and on top of a single layer when asked) and, from v6,
// the parts between the layers (sup(c).items: silica cassettes or fins, placed relative to the layer's deck at z = height).
// split: the tray as its two halves (c.split): one file drawn twice, the second copy turned round, or front and back files.
// Other products: c.parts are drawn on every layer; "variants" limits a part to some variants, "stand" lays down a part
// stored in its print pose, and "with_drawer" moves it with the main model when the drawer is open (c.open: how far).
// Exploded (c.explode): the top box taken apart, its drawer moved by c.explode.drawer instead of c.open and each part
// by its own "explode" on top of that (a part "with_drawer") or of its place.
// The parts between two layers: the silica cassettes (v6 to v8) or, from v10, c.supports (the centre cassette and other supports, same shape of entry).
const sup = c => c && (c.supports || c.cassettes);
const openOn = c => !!(c && c.open && !$("openl").hidden && $("dopen").checked);
const explodeOn = c => !!(c && c.explode && !$("explodel").hidden && $("explode").checked);
const rowOn = c => !!(c && c.row_pitch && !$("rowl").hidden && $("row").checked);
const boxOff = (c, k) => rowOn(c) ? [k * c.row_pitch, 0, 0] : [0, 0, k * (c.layer_pitch || 0)];   // box k: beside or above box 1
const drawerMove = (c, k, layers) => k !== layers - 1 ? [0, 0, 0] : explodeOn(c) ? c.explode.drawer : openOn(c) ? c.open : [0, 0, 0];   // only the top box
async function productItems(c, variant, layers, posts, cas = true, split = false) {
  const casItems = cas && sup(c) ? sup(c).items : [], sp = split && c.split;
  const extra = (c.parts || []).filter(i => !i.variants || i.variants.includes(variant));
  const halves = !sp ? null : sp.files.half ? [mesh(sp.files.half), mesh(sp.files.half, false, sp.turn_about)] : [mesh(sp.files.front), mesh(sp.files.back)];
  const [ins, post, ...cm] = await Promise.all([halves ? Promise.all(halves) : mesh(c.files[variant]), c.files.post ? mesh(c.files.post) : null, ...casItems.concat(extra).map(i => mesh(i.file, !!i.flip, null, !!i.stand))]);
  const col = hex(c.color), dark = [0.18, 0.2, 0.23], floor = c.post_floor_z ?? c.height - c.hole_depth;
  const out = [];
  for (let k = 0; k < layers; k++) {
    const [x, , z] = boxOff(c, k), dm = drawerMove(c, k, layers), ex = explodeOn(c) && k === layers - 1;
    // kind and layer: for the assembly animation
    if (halves) ins.forEach((m, n) => out.push({ m, off: [x, 0, z], col: n ? col.map(v => v * 0.72) : col, kind: "tray", half: n, layer: k,
      name: (sp.same_half ? (n ? "Tray half (second copy, turned)" : "Tray half") : (n ? "Back half" : "Front half")) + `, layer ${k + 1}` }));
    else out.push({ m: ins, off: [x + dm[0], dm[1], z + dm[2]], col, name: c.open ? `Drawer, box ${k + 1}` : `Insert, layer ${k + 1}`, kind: "tray", layer: k });
    if (post && c.post_sockets && (k < layers - 1 || (layers === 1 && posts)))
      for (const [px, py] of c.post_sockets) out.push({ m: post, off: [x + px, py, z + floor], col: dark, name: "Stack post", kind: "post", layer: k });
    casItems.forEach((i, n) => out.push({ m: cm[n], off: [x + i.at[0], i.at[1], z + c.height + i.at[2]], col: hex(i.color), name: `${i.name}, layer ${k + 1}`,
      kind: i.flip || /lid/i.test(i.name) ? "lid" : "cassette", layer: k }));
    extra.forEach((i, n) => { const a = i.at || [0, 0, 0], e = ex && i.explode || [0, 0, 0], at = a.map((v, ax) => v + (i.with_drawer ? dm[ax] : 0) + e[ax]); out.push({ m: cm[casItems.length + n], off: [x + at[0], at[1], z + at[2]], col: hex(i.color || c.color), name: i.name || "Part", kind: "part", layer: k }); });
  }
  return out;
}

function saveCurrentHash(c, cv) {
  const n = roundsWanted(), fl = [$("posts").checked && "posts", !$("cas").checked && "nocas", splitOn(c) && "split", c.open && !$("dopen").checked && "shut", explodeOn(c) && "exploded", rowOn(c) && "row", n && "r" + n, plan.open && "plan"].filter(Boolean);
  history.replaceState(null, "", withProduct([$("version").value, c.id, $("variant").value, $("layers").value, fl.join(",")].concat(cv ? [cv] : []).join("/")));
}

let token = 0, shown = { a: null, b: null };
async function show(keepAngle) {
  if (mode !== "current") return;
  stopAnim(false);
  const t = ++token, c = cal, chosen = $("variant").value, variant = c.files[chosen] ? chosen : "insert", layers = c.layer_pitch ? +$("layers").value : 1, posts = $("posts").checked, cas = $("cas").checked;
  [2, 3].forEach(n => $("layers").options[n - 1].text = (rowOn(c) ? "Row of " : "Stack of ") + n);
  const cv = $("ccmp").value, cset = cv && versionSet(cv), cc = cset && cset.calibers.find(x => x.id === c.id);
  roundsSlider(c);
  saveCurrentHash(c, cc && cv);
  info(c, variant);
  if (plan.open && !$("planbtn").hidden) planner(); else $("planner").hidden = true;
  status("Loading " + c.name + "…");
  let list, other = null;
  try {
    [list, other] = await Promise.all([productItems(c, variant, layers, posts, cas, splitOn(c)),
      cc ? productItems(cc, cc.files[chosen] ? chosen : "insert", layers, posts, cas, splitOn(cc)) : null]);
  } catch (err) { if (t === token) status("Could not load the models: " + err.message, 6000); return; }
  if (t !== token || mode !== "current") return;      // a newer selection won
  status("");
  shown = { a: { c, layers }, b: cc ? { c: cc, layers } : null };
  items = list.concat(roundItems(c, layers)); cmpItems = other && other.concat(roundItems(cc, layers));
  labels(`<b>${esc($("version").value)}</b> · ${esc(c.name)} · ${size(bounds(items))}`,
         other && `<b>${esc(cv)}</b> · ${esc(cc.name)} · ${size(bounds(other))}`);
  frameAll(keepAngle);
}

function info(c, variant) {
  const row = (k, v) => `<tr><td>${k}</td><td>${v}</td></tr>`;
  const prints = c.print_files ? row("Print files", c.print_files.map(f => `<a href="${assetURL(f.file)}" download title="${esc(f.note)}">${esc(f.name)}</a> <small>${esc(f.material)}</small>`).join("<br>") +
    `<br><small>3MF projects for PrusaSlicer: parts laid out, brims, the lid's colour change; your own printer and filament profiles</small>`) : "";
  if (c.hole_diameter === undefined) {               // another product: its "specs" (and "variant_specs" over them), mass and note
    const specs = { ...c.specs, ...((c.variant_specs || {})[variant] || {}) };
    $("info").innerHTML = `<h2 style="color:${c.color || "inherit"}"><span>${esc(c.name)} <small style="color:#5b636d;font-weight:400">v${esc(set.version || $("version").value)}</small></span><span class="more"></span></h2><table>` +
      Object.entries(specs).map(([k, v]) => row(esc(k), esc(v))).join("") +
      (c.mass_g && c.mass_g[variant] !== undefined ? row("Mass", `${c.mass_g[variant]} g`) : "") + prints + `</table>` + (c.note ? `<div class="note">${esc(c.note)}</div>` : "");
    $("info").hidden = mode !== "current";
    return;
  }
  const n = c.finger_notches, lay = c.layout;
  const hole = c.hole_label || (c.hole_shape === "hex" ? `Hex ${c.hole_diameter} across flats` : `Ø${c.hole_diameter}`);
  $("info").innerHTML = `<h2 style="color:${c.color}"><span>${c.name} <small style="color:#5b636d;font-weight:400">v${set.version}</small></span><span class="more"></span></h2><table>` +
    (c.grid ? row("Capacity", `${c.capacity} rounds (${c.grid[0]} × ${c.grid[1]})`)
            : row("Capacity", `${c.capacity} rounds (${c.layout.pattern})`)) +
    row("Insert", `${cfg.insert.envelope[0]} × ${cfg.insert.envelope[1]} × ${c.height} mm`) +
    (c.light_deck ? row("Holes", hole) + row("Under the pads", `only the ${c.light_deck.floor} mm floor, with Ø${c.floor_opening.toFixed(2)} openings under the rounds, and ` +
      `${c.light_deck.posts} posts (Ø${c.light_deck.post_diameter_min} and up) that carry the pads: the rounds stand on the floor, the foam holds them upright`)
    : row("Holes", `${hole} × ${c.hole_depth} deep` + (lay ? `, walls ${lay.min_wall_between_holes}` : `, pitch ${c.pitch}`))) +
    (n ? row("Finger notches", n.mode === "end bays" ? `4 end bays, ${n.width_x_depth[0]} × ${n.width_x_depth[1]}` : `2 side${n.shape ? ", " + n.shape : ""}, ${n.width_x_depth[0]} × ${n.width_x_depth[1]}`) : "") +
    (c.pad ? row("Foam pads", `${c.pad.count} × ${c.pad.thickness} mm per tray, ${c.pad.area_cm2} cm² of sheet; holes Ø${c.pad.hole_diameter} (${c.pad.rule}, case ${c.cartridge.case_base_diameter} mm); fit strip ${c.pad.fit_strip[0]}–${c.pad.fit_strip[c.pad.fit_strip.length - 1]}`) : "") +
    row("Round above insert", `${c.round_exposed_above_insert} mm`) +
    (splitOn(c) ? row("Split in half", `${c.split.same_half ? "one half, printed twice (the second copy turns round)" : "a front half and a back half"}, ` +
      `${c.split.size_mm[0]} × ${c.split.size_mm[1]} mm each: fits a 180 mm bed. Slide-lock hooks: ${esc(c.split.assembly)}`) +
      row("Mass (PLA)", (c.split.same_half ? `2 × ${c.split.mass_g.half} g halves` : `${c.split.mass_g.front} g front + ${c.split.mass_g.back} g back half`) + ` (whole tray ${c.mass_g.insert} g)`)
    : row("Mass (PLA)", `${c.mass_g[variant]} g insert` + (c.mass_g.post ? ` · ${c.mass_g.post} g per post` : ""))) +
    (!c.post_sockets ? row("Stacking", `no posts: the ${set.stacking.supports_per_layer || "cassettes"} carry the tray above, located by ${set.stacking.pins_per_layer} pins Ø${set.stacking.pin_diameter}; layer pitch ${c.layer_pitch}`) :
    row("Stacking", `${set.stacking.posts_per_layer} posts ${c.post_af ? "hex AF " + c.post_af : "Ø" + set.stacking.post_diameter} × ${c.post_length}` + (c.post_mode && c.post_mode.startsWith("notch") ? " in the end bays" : "") + `, layer pitch ${c.layer_pitch}`)) +
    (c.supports ? row(c.supports.label || "Supports", `${c.supports.per_layer}; ${c.supports.silica_g_per_layer ? c.supports.silica_g_per_layer + " g silica gel and " : ""}${c.mass_g.supports_per_layer} g PETG per layer${c.supports.silica_g_per_layer ? "" : ", no silica gel"}; ${c.supports.height} mm tall, in the bands between the rounds. The cassettes of the version before fit the same pins.`) : "") +
    (c.cassettes ? row("Silica cassettes", `${c.cassettes.per_layer}; ${c.cassettes.silica_g_per_layer} g silica gel and ${c.mass_g.cassettes_per_layer} g PETG per layer; ${c.cassettes.height} mm tall, in the bands between the rounds`) : "") +
    (c.stacks ? row("Rounds by stacking", Object.entries(c.stacks).map(([r, s]) => `${r}: ${s.trays.length > 1 ? s.trays.join(" + ") + " stacked" : "one " + s.trays[0] + "-round tray"}, box ${s.box_inner_height} mm inside`).join("<br>")) : "") +
    row("Box", `${cfg.box.outer[0]} × ${cfg.box.outer[1]} outer`) + prints +
    `</table>` + (c.note ? `<div class="note">${c.note}</div>` : "");
  $("info").hidden = mode !== "current";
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
  $("nroundsv").textContent = `${s.value} / ${max}`;
}
// one lathed surface, copied to every position: prof [[r, z], ...] bottom to top; normals smooth around, flat along
function lathe(prof, places, seg = 18, dir = null) {
  // dir: the lathe's axis (unit vector) instead of +z
  let B = null;
  if (dir) { const d = norm(dir), x = norm(cross(d, Math.abs(d[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0])), y = cross(d, x); B = [x, y, d]; }
  const put = (arr, o, v0, v1, v2) => { if (!B) { arr[o] = v0; arr[o+1] = v1; arr[o+2] = v2; return; } for (let a = 0; a < 3; a++) arr[o+a] = B[0][a]*v0 + B[1][a]*v1 + B[2][a]*v2; };
  const per = (prof.length - 1) * seg * 6, pos = new Float32Array(places.length * per * 3), nrm = new Float32Array(pos.length);
  const cs = Array.from({ length: seg + 1 }, (_, i) => [Math.cos(2 * Math.PI * i / seg), Math.sin(2 * Math.PI * i / seg)]);
  let o = 0;
  for (const [px, py, pz] of places) for (let j = 0; j + 1 < prof.length; j++) {
    const [r0, z0] = prof[j], [r1, z1] = prof[j + 1], l = Math.hypot(r1 - r0, z1 - z0) || 1, nr = (z1 - z0) / l, nz = -(r1 - r0) / l;
    for (let i = 0; i < seg; i++) for (const [r, z, k] of [[r0, z0, i], [r1, z1, i], [r1, z1, i + 1], [r0, z0, i], [r1, z1, i + 1], [r0, z0, i + 1]]) {
      const [c, s] = cs[k];
      put(pos, o, r * c, r * s, z); pos[o] += px; pos[o + 1] += py; pos[o + 2] += pz;
      put(nrm, o, nr * c, nr * s, nz); o += 3;
    }
  }
  let min = [0, 1, 2].map(a => Math.min(...places.map(p => p[a])) - (a < 2 ? prof[0][0] : 0));
  let max = [0, 1, 2].map(a => Math.max(...places.map(p => p[a])) + (a < 2 ? prof[0][0] : Math.max(...prof.map(q => q[1]))));
  if (B) { min = [Infinity, Infinity, Infinity]; max = [-Infinity, -Infinity, -Infinity];
    for (let i = 0; i < o; i += 3) for (let a = 0; a < 3; a++) { min[a] = Math.min(min[a], pos[i+a]); max[a] = Math.max(max[a], pos[i+a]); } }
  return { pos: up(pos), nrm: up(nrm), count: o / 3, min, max };
}
const roundCache = new Map();                        // insert file -> {n, m: [cases, bullets]}: one tray's rounds, rebuilt when n changes
function roundMeshes(c, n) {
  const key = BASE + c.files.insert, old = roundCache.get(key);
  if (old && old.n === n) return old.m;
  if (old) for (const m of old.m) { gl.deleteBuffer(m.pos); gl.deleteBuffer(m.nrm); }
  const z = c.height - c.hole_depth, m = roundPair(c, c.holes.slice(0, n).map(([x, y]) => [x, y, z]));
  roundCache.set(key, { n, m });
  return m;
}
function roundPair(c, places) {                        // [cases, bullets] at these places (rim down)
  const R = c.cartridge.rim_diameter / 2, L = c.cartridge.overall_length, cl = 0.64 * L, rc = 0.97 * R, rb = 0.9 * R;
  const nose = [0, 0.2, 0.4, 0.6, 0.75, 0.88, 1].map(t => [rb * Math.sqrt(1 - 0.9 * t * t), cl + (L - cl) * (0.3 + 0.7 * t)]);
  return [lathe([[R, 0], [R, 0.04 * L], [rc, 0.06 * L], [rc, cl], [rb, cl]], places), lathe([[rb, cl], ...nose, [0, L]], places)];
}
function roundItems(c, layers, want = roundsWanted()) {
  const n = Math.min(want, c && c.holes ? c.holes.length : 0);
  if (!n || !gl) return [];
  const [cases, bullets] = roundMeshes(c, n), out = [];
  for (let k = 0; k < layers; k++) {
    const dm = drawerMove(c, k, layers), b = boxOff(c, k), off = [b[0] + dm[0], dm[1], b[2] + dm[2]];
    out.push({ m: cases, off, col: BRASS, name: "Rounds", round: true, kind: "rounds", layer: k }, { m: bullets, off: off.slice(), col: COPPER, name: "Rounds", round: true, kind: "rounds", layer: k });
  }
  return out;
}
$("nrounds").oninput = () => {
  if (!shown.a) return;
  $("nroundsv").textContent = `${$("nrounds").value} / ${$("nrounds").max}`;
  items = items.filter(i => !i.round).concat(roundItems(shown.a.c, shown.a.layers));
  if (cmpItems && shown.b) cmpItems = cmpItems.filter(i => !i.round).concat(roundItems(shown.b.c, shown.b.layers));
  saveCurrentHash(shown.a.c, shown.b && $("ccmp").value);
  redraw();
};
