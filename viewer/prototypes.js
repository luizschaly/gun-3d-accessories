"use strict";
// Prototypes: finding them (folder, server listing or the GitHub API), loading, the browser panel.
// ------------------------------------------------------------------ prototypes: finding them
// Every folder under prototype/ is an iteration (h1, h2, ...). Inside it, a folder with a model.json, or with STL files, is a model;
// assembly/, renders/ and parts/ folders belong to the model above them. A caliber folder (9mm-luger/...) groups models by caliber.
const P = { catalog: null, source: "", error: "", it: null, model: null, view: "", cmp: "", level: "list", filter: "", panelHidden: false, scroll: {} };
const TREE_TTL = 120e3;

function repoInfo() {
  const known = (INDEX && INDEX.repository) || cfg.repository || {}, branch = known.branch || "main", m = location.hostname.match(/^([\w-]+)\.github\.io$/i);
  const seg = location.pathname.split("/")[1], [owner, name] = m ? [m[1], seg && !seg.includes(".") ? seg : m[1] + ".github.io"] : (known.github || "").split("/");
  return owner ? { owner, name, branch } : null;
}
const githubURL = path => { const r = repoInfo(); return r ? `https://github.com/${r.owner}/${r.name}/tree/${r.branch}/${BASE}${path}` : null; };

async function listFromGitHub(force) {
  const r = repoInfo();
  if (!r) throw new Error("no repository to ask");
  const key = `ci-tree:${r.owner}/${r.name}@${r.branch}/${BASE}`, hit = !force && JSON.parse(sessionStorage.getItem(key) || "null");
  if (hit && Date.now() - hit.t < TREE_TTL) return hit.paths;
  const res = await fetch(`https://api.github.com/repos/${r.owner}/${r.name}/git/trees/${r.branch}?recursive=1`, { headers: { Accept: "application/vnd.github+json" } });
  if (!res.ok) throw new Error(`GitHub API ${res.status}${res.status === 403 || res.status === 429 ? " (hourly limit reached, try again later)" : ""}`);
  const j = await res.json();
  const dir = BASE + "prototype/", paths = j.tree.filter(e => e.type === "blob" && e.path.startsWith(dir)).map(e => e.path.slice(BASE.length));
  try { sessionStorage.setItem(key, JSON.stringify({ t: Date.now(), paths })); } catch {}
  return paths;
}

async function listFromServer(dir = "prototype/", depth = 0, out = []) {   // a server's directory listing, e.g. python3 -m http.server
  const res = await fetch(BASE + dir, { cache: "no-store" });
  if (!res.ok) throw new Error(`${dir}: ${res.status}`);
  const page = await res.text();
  if (!/Directory listing for|Index of \//i.test(page)) throw new Error("the server shows no directory listing");
  const subs = [];
  for (const a of new DOMParser().parseFromString(page, "text/html").querySelectorAll("a[href]")) {
    const h = a.getAttribute("href");
    if (/^(\.\.?\/|[?#]|[a-z]+:|\/)/i.test(h)) continue;
    const name = decodeURIComponent(h.split("?")[0]);
    if (name.endsWith("/")) { if (depth < 6) subs.push(listFromServer(dir + name, depth + 1, out)); }
    else out.push(dir + name);
  }
  await Promise.all(subs);
  return out;
}

async function discover(force) {
  const github = ["GitHub", () => listFromGitHub(force)], server = ["this server", () => listFromServer()], dir = BASE + "prototype/";
  const tries = localFiles ? [["your folder", async () => localFiles.filter(f => f.path.startsWith(dir)).map(f => f.path.slice(BASE.length))]]
    : /\.github\.io$/i.test(location.hostname) ? [github, server] : [server, github];
  const errs = [];
  for (const [name, fn] of tries) {
    try { const paths = await fn(); P.source = name; P.error = ""; return buildCatalog(paths); }
    catch (e) { errs.push(`${name}: ${e.message}`); }
  }
  P.error = errs.join(" · ");
  return buildCatalog([]);
}

const natural = (a, b) => a.localeCompare(b, undefined, { numeric: true, sensitivity: "base" });
const pretty = s => { s = s.replace(/\.[a-z0-9]+$/i, "").replace(/[-_]+/g, " ").trim(); return s.charAt(0).toUpperCase() + s.slice(1); };
const parent = d => d.includes("/") ? d.slice(0, d.lastIndexOf("/")) : "";
const groupBy = (list, key) => { const m = new Map(); for (const x of list) { const k = key(x); if (!m.has(k)) m.set(k, []); m.get(k).push(x); } return m; };
const calName = id => { const c = knownCalibers().get(id); return c ? c.name : pretty(id); };
const codeName = m => (m.code ? m.code + " · " : "") + m.name, codeOf = m => m.code || m.it.id.toUpperCase();
const optgroup = (label, options) => { const g = document.createElement("optgroup"); g.label = label; g.append(...options); return g; };
const SUBDIRS = /^(assembly|renders|parts|stl|images)$/i;

function knownCalibers() {
  const m = new Map();
  for (const v of VERSIONS) for (const c of versionSet(v).calibers) if (!m.has(c.id)) m.set(c.id, c);
  for (const [id, name] of Object.entries(cfg.calibers || {})) if (!m.has(id)) m.set(id, { id, name });   // names for prototype-only products
  return m;
}

function buildCatalog(paths) {
  const its = new Map(), cals = knownCalibers();
  for (const p of paths) {
    const seg = p.split("/");
    if (seg[0] !== "prototype" || seg.length < 3 || seg.slice(1).some(s => /^[._]/.test(s))) continue;   // _drafts/, _shared/, .files
    if (!its.has(seg[1])) its.set(seg[1], { id: seg[1], dir: `prototype/${seg[1]}/`, files: [], models: [] });
    its.get(seg[1]).files.push(seg.slice(2).join("/"));
  }
  for (const it of its.values()) {
    const has = new Set(it.files), dirs = new Set();
    for (const f of it.files) {
      if (!/\.stl$/i.test(f) && !/(^|\/)model\.json$/i.test(f)) continue;
      let d = parent(f), found = null;
      for (let a = d; ; a = parent(a)) { if (has.has((a ? a + "/" : "") + "model.json")) { found = a; break; } if (!a) break; }
      if (found === null) { found = d; while (SUBDIRS.test(found.split("/").pop()) ) found = parent(found); }
      dirs.add(found);
    }
    for (const d of [...dirs].sort(natural)) {
      const own = it.files.filter(f => d ? f.startsWith(d + "/") : (!f.includes("/") || SUBDIRS.test(f.split("/")[0]))).map(f => d ? f.slice(d.length + 1) : f);
      const seg = d.split("/"), cal = seg.find(s => cals.has(s)) || "";
      const leaf = seg.pop() || it.id, lm = leaf.match(/^([a-z])-(.+)$/i);
      it.models.push({ it, path: d, dir: it.dir + (d ? d + "/" : ""), files: own, caliber: cal,
        code: lm ? `${it.id.toUpperCase()}-${lm[1].toUpperCase()}` : "", name: pretty(lm ? lm[2] : leaf), meta: null });
    }
    it.title = it.id.toUpperCase(); it.meta = null;
  }
  return [...its.values()].sort((a, b) => natural(b.id, a.id));        // newest iteration first
}

const iterLabel = it => { const c = it.code || it.id.toUpperCase(); return it.title && it.title !== c ? `${c} · ${it.title}` : c; };
function loadIterMeta(it) { return it.metaP || (it.metaP = iterMeta(it)); }
async function iterMeta(it) {
  if (it.files.includes("prototype.json")) {
    try { it.meta = await readJSON(it.dir + "prototype.json"); } catch (e) { it.metaError = "prototype.json: " + e.message; }
  }
  if (!it.meta && it.files.includes("README.md")) {               // no metadata: the README's first heading is the title
    try { const h = (await readText(it.dir + "README.md")).match(/^#\s+(.+)$/m); if (h) it.meta = { title: h[1].replace(/^[\w-]+\s*[·:–-]\s*/, "") }; } catch {}
  }
  const m = it.meta || {};
  it.title = m.title || it.id.toUpperCase();
  it.code = m.id || it.id.toUpperCase();
  return it;
}

function loadModelMeta(model) { return model.metaP || (model.metaP = modelMeta(model)); }
async function modelMeta(model) {
  if (model.files.includes("model.json")) {
    try {
      model.meta = await readJSON(model.dir + "model.json");
      model.name = model.meta.name || model.name; model.code = model.meta.code || model.code;
      if (model.meta.caliber) model.caliber = model.meta.caliber;
    } catch (e) { model.metaError = "model.json: " + e.message; }
  }
  model.views = modelViews(model);
  return model;
}

const resolvePath = (base, rel) => normPath(rel.startsWith("/") ? rel : base + rel);        // base: a folder path ending in "/"; may leave the product's folder

const ROLE_COLORS = [[/insert/i, "#7E8A94"], [/post/i, "#5E6A75"], [/silica|gel|desiccant/i, "#F4C35A"], [/lid|cover|cap/i, "#56616E"],
                     [/box|shell|case/i, "#3B4550"], [/card/i, "#EEF2F6"], [/pane|window/i, "#A9D3E8"]];
const PALETTE = ["#E3A33B", "#4F86C6", "#6AA46A", "#C46B5B", "#8C6BB1", "#3AA0A0"];
const colorFor = (name, i) => (ROLE_COLORS.find(([re]) => re.test(name)) || [0, PALETTE[i % PALETTE.length]])[1];

function partName(model, file) {
  const base = file.split("/").pop().replace(/\.stl$/i, "");
  const tail = base.includes("_") ? base.slice(base.lastIndexOf("_") + 1) : base;   // <caliber>_<model>_<part> -> part
  return pretty(tail);
}

function modelViews(model) {
  const meta = model.meta || {}, views = [];
  const item = (i, n) => ({ path: i.file ? resolvePath(model.dir, i.file) : null, name: i.name || (i.file ? partName(model, i.file) : "Arrow"),
    color: i.color || (i.arrow ? ARROW : colorFor(i.name || i.file || "", n)), at: i.at || NOWHERE, role: i.role || "part", flip: !!i.flip, stand: !!i.stand });
  for (const [key, v] of Object.entries(meta.views || {})) if (v && Array.isArray(v.items))
    views.push({ key, name: v.name || pretty(key), description: v.description || "", items: v.items.map(item) });
  for (const [key, a] of Object.entries(meta.animations || {})) if (a && Array.isArray(a.items) && Array.isArray(a.steps))     // played by playAnim; listed under "Animations"
    views.push({ key: "anim:" + key, name: a.name || pretty(key), description: a.description || "", anim: true, steps: a.steps, items: a.items.map((i, n) => ({ ...item(i, n), ...animItem(i, n) })) });
  let parts = (meta.parts || []).filter(p => p && p.file).map(p => ({ path: resolvePath(model.dir, p.file), name: p.name || partName(model, p.file), color: p.color }));
  if (!parts.length) {                                // no list: the folder's STL files, or those in its subfolders
    const stl = model.files.filter(f => /\.stl$/i.test(f)), top = stl.filter(f => !f.includes("/"));
    parts = (top.length ? top : stl).map(f => ({ path: model.dir + f, name: partName(model, f) }));
  }
  parts.forEach((p, i) => p.color = p.color || colorFor(p.name, i));
  if (parts.length > 1 || !views.length)
    views.push({ key: "parts", name: parts.length > 1 ? "All parts, laid out" : "Part", layout: true, description: "Every printed part side by side.",
      items: parts.map(p => ({ ...p, at: [0, 0, 0], role: "part" })) });
  if (parts.length > 1) for (const p of parts)
    views.push({ key: "part:" + p.path.split("/").pop(), name: p.name, single: true, group: "Single part", items: [{ ...p, at: [0, 0, 0], role: "part" }] });
  return views;
}

// ------------------------------------------------------------------ prototypes: loading a view
async function loadView(view, progress) {
  let done = 0;
  const missing = new Set(), got = await Promise.all(view.items.map(i => mesh(i.path, i).catch(() => { missing.add(i.path); return null; })
    .finally(() => progress && progress(++done, view.items.length))));
  const list = view.items.map((i, n) => ({ m: got[n], off: i.at, col: hex(i.color), name: i.name, role: i.role })).filter(it => it.m);
  if (view.layout) {                                  // parts side by side along x, on the bed, 15 mm apart
    let x = 0;
    for (const it of list) { it.off = [x - it.m.min[0], -it.m.min[1], -it.m.min[2]]; x += it.m.max[0] - it.m.min[0] + 15; }
  }
  return { list, missing: [...missing] };
}

function productSpecFor(model) {                    // the current product a model is compared with
  const c = model.meta && model.meta.compare, cals = knownCalibers();
  const [ver, id] = c && c.product ? c.product.split("/") : [VERSIONS.find(v => versionSet(v).calibers.some(x => x.id === model.caliber)), model.caliber];
  // "variant": one of the config's variants ("insert", "foam"), or an older file key such as "insert"
  const cv = c && c.variant, named = cv && cfg && cfg.variants && cfg.variants[cv];
  const s = cfg && ver && versionSet(ver, named ? cv : "insert"), cc = s && s.calibers.find(x => x.id === id);
  if (!cc) return null;
  return { version: ver, c: cc, vname: named && cv !== "insert" ? named : "", variant: cv && !named && cc.files[cv] ? cv : "insert", layers: (c && c.layers) || 2, cas: !c || c.cassettes !== false };
}

// ------------------------------------------------------------------ prototypes: state, address and header controls
// Hash: #prototype · #prototype/<iteration> · #prototype/<iteration>/<model path>?view=<key>&cmp=<product | iteration/model path>
function protoHash() {
  let h = "#prototype";
  if (P.level !== "list" && P.it) h += "/" + P.it.id;
  if (P.level === "model" && P.model) {
    h += "/" + P.model.path;
    const q = [], enc = v => encodeURIComponent(v).replace(/%2F/g, "/").replace(/%3A/g, ":");
    if (P.view && P.model.views && P.view !== P.model.views[0].key) q.push("view=" + enc(P.view));
    if (P.cmp) q.push("cmp=" + enc(P.cmp));
    if (q.length) h += "?" + q.join("&");
  }
  return h;
}
const saveHash = () => { if (mode === "prototype") history.replaceState(null, "", withProduct(protoHash())); };

async function protoEnter(hash) {
  hash = splitHash(hash).rest;
  const [path, query] = decodeURIComponent((hash || "").replace(/^#/, "")).split("?");
  const seg = path.split("/").filter(Boolean).slice(1), q = new URLSearchParams(query || "");
  if (!P.catalog) {
    status("Finding prototypes…");
    P.catalog = await discover(false);
    status("");
    fillIterSelect(); fillModelSelect(); fillViewSelects();
  }
  const it = seg[0] && P.catalog.find(i => i.id === seg[0]);
  if (it) {
    const mp = seg.slice(1).join("/"), model = it.models.find(m => m.path === mp);
    if (model) { await openModel(model, q.get("view") || "", q.get("cmp") || "", false); return; }
    await openIteration(it);
    if (mp) status(`No model "${mp}" in ${it.id}`, 4000);
    return;
  }
  if (seg[0]) status(`No prototype iteration "${seg[0]}"`, 4000);
  P.level = "list"; renderBrowser(); saveHash();
}

async function fillIterSelect() {
  const its = P.catalog || [];
  await Promise.all(its.map(loadIterMeta));
  $("pit").replaceChildren(new Option(its.length ? "All prototypes" : "No prototypes found", ""),
    ...its.map(i => new Option(iterLabel(i), i.id)));
  $("pit").value = P.it ? P.it.id : "";
  if (P.level === "list") renderBrowser();
}

function fillModelSelect() {
  const it = P.it, sel = $("pmodel");
  if (!it) { sel.replaceChildren(new Option("Model", "")); sel.disabled = true; return; }
  sel.disabled = !it.models.length;
  const opts = [new Option(it.models.length ? "Choose a model…" : "No models yet", "")];
  for (const [k, ms] of groupBy(it.models, m => m.caliber)) opts.push(optgroup(k ? calName(k) : "Models", ms.map(m => new Option(codeName(m), m.path))));
  sel.replaceChildren(...opts);
  sel.value = P.model && P.model.it === it ? P.model.path : "";
}

function fillViewSelects() {
  const m = P.model, v = $("pview"), c = $("pcmp");
  if (!m || !m.views) { $("animbtn").hidden = true; v.replaceChildren(new Option("View", "")); c.replaceChildren(new Option("Compare: off", "")); v.disabled = c.disabled = true; return; }
  v.disabled = false;
  const opts = m.views.filter(x => !x.single && !x.anim).map(x => new Option(x.name, x.key));
  for (const [label, kind, mark] of [["Animations", "anim", "▶ "], ["Single part", "single", ""]]) {
    const vs = m.views.filter(x => x[kind]);
    if (vs.length) opts.push(optgroup(label, vs.map(x => new Option(mark + x.name, x.key))));
  }
  $("animbtn").hidden = !m.views.some(x => x.anim);
  v.replaceChildren(...opts); v.value = P.view;
  // compare: the current product of the same caliber, and every other prototype model of that caliber
  const prod = productSpecFor(m), copts = [new Option("Compare: off", "")];
  if (prod) copts.push(new Option(`Compare with current: ${prod.version} ${prod.c.name}`, "product"));
  for (const it of P.catalog) for (const o of it.models) if (o !== m && (!m.caliber || o.caliber === m.caliber))
    copts.push(new Option(`Compare with ${codeOf(o)} · ${o.name}`, it.id + "/" + o.path));
  c.replaceChildren(...copts); c.value = [...c.options].some(o => o.value === P.cmp) ? P.cmp : "";
  c.disabled = copts.length < 2;
}

$("pit").onchange = () => { const it = P.catalog.find(i => i.id === $("pit").value); if (it) openIteration(it); else { P.level = "list"; P.it = null; fillModelSelect(); renderBrowser(); saveHash(); } };
$("pmodel").onchange = () => { const m = P.it && P.it.models.find(x => x.path === $("pmodel").value); if (m) openModel(m, "", P.cmp, true); };
$("pview").onchange = () => { P.view = $("pview").value; showProto(true); };
$("pcmp").onchange = () => { P.cmp = $("pcmp").value; showProto(true); };

async function openIteration(it) {
  rememberScroll();
  P.it = it; P.level = "iteration";
  $("pit").value = it.id;
  fillModelSelect();
  await Promise.all([loadIterMeta(it), ...it.models.map(loadModelMeta)]);
  fillModelSelect();
  renderBrowser(); saveHash();
}

async function openModel(model, view, cmp, keepAngle) {
  rememberScroll();
  P.it = model.it; P.model = model; P.level = "model";
  if (innerWidth < 700 && !P.panelHidden) { showPanel(false); }   // phones: show the model, panel on demand
  $("pit").value = model.it.id;
  await Promise.all([loadIterMeta(model.it), loadModelMeta(model)]);
  await Promise.all(P.catalog.flatMap(i => i.models).filter(o => !model.caliber || o.caliber === model.caliber).map(loadModelMeta));   // names for "Compare with"
  P.view = model.views.some(v => v.key === view) ? view : model.views[0].key;
  P.cmp = cmp || "";
  fillModelSelect(); fillViewSelects();
  P.cmp = $("pcmp").value;
  renderBrowser();
  await showProto(keepAngle);
}

let ptoken = 0;
async function showProto(keepAngle) {
  const m = P.model, t = ++ptoken;
  if (!m) return;
  saveHash();
  const view = m.views.find(v => v.key === P.view) || m.views[0];
  if (view.anim) { await playProtoAnim(m, view, t); return; }
  stopAnim(false);
  P.lastView = view.key;
  let other = null, otherLabel = "";
  if (P.cmp === "product") {
    const s = productSpecFor(m);
    if (s) { other = productItems(s.c, s.variant, s.layers, s.cas, false); otherLabel = `<b>Current ${esc(s.version)}</b> · ${esc(s.c.name)}${s.vname ? ", " + esc(s.vname) : ""}, ${plural(s.layers, "layer")}`; }
  } else if (P.cmp) {
    const [iid, ...rest] = P.cmp.split("/"), it = P.catalog.find(i => i.id === iid), o = it && it.models.find(x => x.path === rest.join("/"));
    if (o) {
      await loadModelMeta(o);
      const ov = o.views.find(v => v.key === view.key) || o.views[0];
      other = loadView(ov).then(r => r.list);
      otherLabel = `<b>${esc(codeOf(o))}</b> · ${esc(o.name)} · ${esc(ov.name)}`;
    }
  }
  status("Loading " + (m.code || m.name) + "…");
  let res, cmpList;
  try { [res, cmpList] = await Promise.all([loadView(view, (d, n) => t === ptoken && n > 3 && status(`Loading ${m.code || m.name}: ${d} / ${n} files`)), other]); }
  catch (err) { if (t === ptoken) status("Could not load: " + err.message, 6000); return; }
  if (t !== ptoken || mode !== "prototype") return;
  status(res.missing.length ? `${plural(res.missing.length, "file")} could not be loaded` : "", res.missing.length ? 5000 : 0);
  P.missing = res.missing;
  items = res.list; cmpItems = cmpList || null;
  labels(`<b>${esc(codeOf(m))}</b> · ${esc(m.name)} · ${esc(view.name)} · ${size(bounds(items))}`,
         cmpItems && `${otherLabel} · ${size(bounds(cmpItems))}`);
  if (!items.length) status("Nothing to show in this view", 4000);
  frameAll(keepAngle);
  renderBrowser();
}

async function playProtoAnim(m, view, t) {
  status("Loading " + (m.code || m.name) + "…");
  const got = await Promise.all(view.items.map(i => animMesh(i).catch(() => null)));
  if (t !== ptoken || mode !== "prototype") return;
  const keep = view.items.filter((i, n) => got[n]), lost = view.items.length - keep.length;
  const list = keep.map(i => ({ m: got[view.items.indexOf(i)], off: i.at, col: hex(i.color), name: i.name, role: i.arrow ? "arrow" : i.role, overlay: i.overlay }));
  status(lost ? `${plural(lost, "file")} could not be loaded` : "", 4000);
  renderBrowser();
  playAnim({ name: view.name, label: `${m.code || ""} ${m.name}`.trim(), items: keep, steps: view.steps }, list, () => {
    P.view = P.lastView && m.views.some(v => v.key === P.lastView) ? P.lastView : m.views.find(v => !v.anim).key;
    $("pview").value = P.view; showProto(true);
  });
}

// ------------------------------------------------------------------ prototypes: the browser panel
const joined = (...xs) => xs.filter(Boolean).map(esc).join(" · ");
const link = (url, name) => `<a href="${url}" target="_blank" rel="noopener">${name}</a>`;
const isRecommended = x => x.it.meta && x.it.meta.recommended === x.path;
const reportOf = it => it.meta && it.meta.report && it.files.includes(it.meta.report) ? assetURL(it.dir + it.meta.report) : null;
const STATUS_COLORS = [[/recommend|approved|released|chosen|final/i, "green"], [/review|testing|test|evaluat|pending/i, "amber"],
                       [/concept|draft|progress|wip|active|planned/i, "blue"], [/archiv|supersed|rejected|dropped|retired/i, "grey"]];
const badge = s => s ? `<span class="badge ${(STATUS_COLORS.find(([re]) => re.test(s)) || [0, "grey"])[1]}">${esc(s)}</span>` : "";
function rememberScroll() { P.scroll[P.level + (P.it ? P.it.id : "")] = $("browser").scrollTop; }

function renderBrowser() {
  if (mode !== "prototype") return;
  const b = $("browser"), key = P.level + (P.it ? P.it.id : "");
  const html = P.level === "model" && P.model ? modelPanel(P.model) : P.level === "iteration" && P.it ? iterPanel(P.it) : listPanel();
  b.innerHTML = `<button class="shut" title="Hide panel" data-act="hide">×</button>` + html;
  b.scrollTop = P.scroll[key] || 0;
  const f = b.querySelector("#pfilter");
  if (f) { f.oninput = () => { P.filter = f.value; filterList(); }; filterList(); }
}

function crumbs() {
  const out = [`<button data-act="list">Prototypes</button>`];
  if (P.it && P.level !== "list") out.push("›", `<button data-act="iter">${esc(P.it.code || P.it.id.toUpperCase())}</button>`);
  if (P.level === "model" && P.model) out.push("›", `<span>${esc(P.model.code || P.model.name)}</span>`);
  return `<div class="crumbs">${out.join(" ")}</div>`;
}

function listPanel() {
  const its = P.catalog || [];
  let h = `<h2>Prototypes</h2><div class="tools"><input type="search" id="pfilter" placeholder="Filter by name, caliber, status…" value="${esc(P.filter)}"><button data-act="refresh" title="Look for new prototypes">↻</button></div>`;
  if (P.error && !its.length) h += `<p class="warn">Couldn't list the prototype folders (${esc(P.error)}).</p><p>Open the repository folder with <b>Open folder…</b>, serve it with <code>python3 -m http.server</code>, or try again in a few minutes.</p>`;
  else if (!its.length) h += `<p>No prototypes yet. Add a folder such as <code>${esc(BASE)}prototype/l6/</code>; see <code>${esc(BASE)}prototype/README.md</code>.</p>`;
  for (const it of its) {
    const m = it.meta || {}, cal = [...new Set(it.models.map(x => x.caliber).filter(Boolean))];
    const text = [it.id, it.title, m.status, m.objective, ...cal, ...it.models.map(x => x.name)].join(" ").toLowerCase();
    h += `<button class="card noimg" data-act="open-iter" data-id="${esc(it.id)}" data-text="${esc(text)}" aria-current="${P.it === it}">
      <span><b>${esc(iterLabel(it))}</b> ${badge(m.status || (it.meta ? "" : "no metadata"))}
      <span class="meta">${joined(m.date, m.revision && "rev. " + m.revision, plural(it.models.length, "model"))}</span><br>
      ${cal.map(c => `<span class="chip">${esc(calName(c))}</span>`).join("")}</span></button>`;
  }
  if (P.source) h += `<p class="meta">Found ${plural(its.length, "iteration")} via ${esc(P.source)}.</p>`;
  return h;
}

function filterList() {
  const q = P.filter.trim().toLowerCase().split(/\s+/).filter(Boolean);
  for (const c of $("browser").querySelectorAll("[data-act=open-iter]")) c.hidden = !q.every(w => c.dataset.text.includes(w));
}

function iterPanel(it) {
  const m = it.meta || {};
  let h = crumbs() + `<h2>${esc(iterLabel(it))} ${badge(m.status)}</h2>`;
  h += `<div class="meta">${joined(m.date, m.revision && "revision " + m.revision, m.based_on && "based on " + m.based_on)}</div>`;
  if (it.metaError) h += `<p class="warn">${esc(it.metaError)}</p>`;
  if (!it.files.includes("prototype.json")) h += `<p class="meta">No <code>prototype.json</code> in this folder, so only the files are shown.</p>`;
  if (m.objective) h += `<p>${esc(m.objective)}</p>`;
  const report = reportOf(it), gh = githubURL(it.dir), links = report ? [link(report, "Report")] : [];
  if (gh) links.push(link(gh, "README and files on GitHub"));
  else if (it.files.includes("README.md")) links.push(link(assetURL(it.dir + "README.md"), "README"));
  if (links.length) h += `<p>${links.join(" · ")}</p>`;
  if (m.notes) h += `<p class="meta">${esc(m.notes)}</p>`;
  const list = (t, xs) => Array.isArray(xs) && xs.length ? `<details><summary>${t}</summary><ul>${xs.map(x => `<li>${esc(x)}</li>`).join("")}</ul></details>` : "";
  h += list("Changes from previous iterations", m.changes) + list("Known limitations", m.limitations);
  if (!it.models.length) h += `<p class="warn">No models in this iteration yet.</p>`;
  for (const [k, ms] of groupBy(it.models, x => x.caliber)) {
    h += `<h3>${esc(k ? calName(k) : "Models")}</h3>`;
    for (const x of ms) {
      const mm = x.meta || {}, th = mm.thumbnail && x.files.includes(mm.thumbnail) ? assetURL(x.dir + mm.thumbnail) : "";
      const sp = mm.specs ? Object.entries(mm.specs).slice(1, 3).map(([a, v]) => `${esc(a)}: ${esc(v)}`).join("<br>") : `${x.files.filter(f => /\.stl$/i.test(f)).length} STL files`;
      h += `<button class="card${th ? "" : " noimg"}" data-act="open-model" data-path="${esc(x.path)}" aria-current="${P.model === x}">
        ${th ? `<img src="${th}" alt="" loading="lazy">` : ""}
        <span><b>${esc(codeName(x))}</b> ${badge(mm.status || (isRecommended(x) ? "recommended" : ""))}
        <span class="meta">${sp}</span></span></button>`;
    }
  }
  return h;
}

// model.json can name its own roles: "roles": {"rounds": "Rounds (stand-ins)"}; these are the defaults.
const ROLE_LABELS = { part: "Printed parts", product: "Inserts and supports", fill: "Silica gel", accessory: "Card and window", context: "Your existing box" };
function modelPanel(x) {
  const mm = x.meta || {}, view = x.views && (x.views.find(v => v.key === P.view) || x.views[0]);
  let h = crumbs() + `<h2>${esc(codeName(x))} ${badge(mm.status || (isRecommended(x) ? "recommended" : ""))}</h2>`;
  h += `<div class="meta">${joined(x.it.title, x.caliber && calName(x.caliber), mm.formerly && "formerly " + mm.formerly)}</div>`;
  if (x.metaError) h += `<p class="warn">${esc(x.metaError)}</p>`;
  if (mm.summary) h += `<p>${esc(mm.summary)}</p>`;
  if (view) {
    h += `<h3>${esc(view.name)}</h3>${view.description ? `<p class="meta">${esc(view.description)}</p>` : ""}`;
    const roles = [...new Set(view.items.map(i => i.role))];
    if (roles.length > 1) h += `<div class="roles">${roles.map(r => `<label><input type="checkbox" data-role="${esc(r)}" ${hiddenRoles.has(r) ? "" : "checked"}> ${esc((mm.roles && mm.roles[r]) || ROLE_LABELS[r] || pretty(r))}</label>`).join("")}</div>`;
    const b = bounds(items);
    if (b && P.model === x) h += `<p class="meta">Overall size shown: ${size(b)}</p>`;
    if (P.missing && P.missing.length) h += `<p class="warn">Missing: ${P.missing.map(esc).join(", ")}</p>`;
  }
  if (mm.specs) h += `<h3>Specifications</h3><table>${Object.entries(mm.specs).map(([k, v]) => tr(esc(k), esc(v))).join("")}</table>`;
  if (mm.parts && mm.parts.length)
    h += `<h3>Printed parts</h3><table class="parts">${mm.parts.map(p => `<tr class="click" data-act="part" data-file="${esc(p.file.split("/").pop())}" title="Show this part on its own">
      <td>${esc(p.name)}</td><td>${esc(p.material || "")}</td><td>${p.mass_g != null ? esc(p.mass_g) + " g" : ""}</td><td>${p.size_mm ? esc(p.size_mm.join(" × ")) : ""}</td></tr>`).join("")}</table>`;
  const rn = mm.renders ? Object.entries(mm.renders).filter(([, f]) => x.files.includes(f)) : [];
  if (rn.length) h += `<h3>Renders</h3><div class="renders">${rn.map(([k, f]) => `<a href="${assetURL(x.dir + f)}" target="_blank" rel="noopener" title="${esc(pretty(k))}"><img src="${assetURL(x.dir + f)}" alt="${esc(k)}" loading="lazy"></a>`).join("")}</div>`;
  const gh = githubURL(x.dir), report = reportOf(x.it), links = [];
  if (gh) links.push(link(gh, "Files on GitHub"));
  if (report) links.push(link(report, "Iteration report"));
  if (links.length) h += `<p>${links.join(" · ")}</p>`;
  return h;
}

$("browser").addEventListener("click", e => {
  const el = e.target.closest("[data-act]");
  if (!el) return;
  const act = el.dataset.act;
  if (act === "hide") { showPanel(false); redraw(); }
  else if (act === "list") { rememberScroll(); P.level = "list"; renderBrowser(); saveHash(); }
  else if (act === "iter") openIteration(P.it);
  else if (act === "open-iter") openIteration(P.catalog.find(i => i.id === el.dataset.id));
  else if (act === "open-model") { const m = P.it.models.find(x => x.path === el.dataset.path); if (m) openModel(m, P.model === m ? P.view : "", P.cmp, P.model && P.model.caliber === m.caliber); }
  else if (act === "part") { const v = P.model.views.find(v => v.single && v.key === "part:" + el.dataset.file) || P.model.views.find(v => v.key === "parts"); if (v) { P.view = v.key; $("pview").value = v.key; showProto(false); } }
  else if (act === "refresh") refreshCatalog();
});
$("browser").addEventListener("change", e => {
  const r = e.target.dataset.role;
  if (!r) return;
  if (e.target.checked) hiddenRoles.delete(r); else hiddenRoles.add(r);
  redraw(); renderBrowser();
});
async function refreshCatalog() {
  status("Looking for prototypes…");
  const keep = P.model && P.model.it.id + "/" + P.model.path;
  P.catalog = await discover(true);
  status("");
  P.it = null; P.level = "list";
  const [iid, ...rest] = (keep || "").split("/"), it = P.catalog.find(i => i.id === iid);
  P.model = it ? it.models.find(m => m.path === rest.join("/")) || null : null;      // the loaded model stays selected
  if (P.model) await loadModelMeta(P.model);
  fillModelSelect(); fillViewSelects(); await fillIterSelect(); renderBrowser(); saveHash();
}
function showPanel(on) { P.panelHidden = !on; $("browser").hidden = !on; $("showpanel").hidden = on; }
$("showpanel").onclick = () => { showPanel(true); redraw(); };
