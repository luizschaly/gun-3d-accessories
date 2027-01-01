"use strict";
// The Editor: changing a part of a tray or a frame by hand. A face pulled out or pushed in, a hole, a pocket, a block, a post;
// carve.js works out the shape, in a worker, from the part's STL. A changed part is changed on every page (mesh() asks
// HOST.mesh), for as long as the page is open, and a link carries the changes: "edit~<file>~<change>~<change>…" among its flags.
// Only the products' own printed parts: not the rounds, nor what is bought or cut from sheet.

// ------------------------------------------------------------------ what was changed
// The changes to a file: {file: from the repository's root, path: from the product's, ops (carve.js says what they hold), home: the bounds it had, vol, bad, pieces: carve.js's
// answers, undo, redo: the ops as text, last: now}
const EDITS = new Map(), editOf = path => {
  const file = normPath(BASE + path);
  if (!EDITS.has(file)) EDITS.set(file, { file, path, product: PRODUCT.id, ops: [], last: "[]", undo: [], redo: [], vol: [1, 1], bad: {}, pieces: [1, 1], all: new Set() });
  return EDITS.get(file);
};
const changesTo = path => { const E = path && EDITS.get(normPath(BASE + path)); return E ? E.ops.length : 0; };
const grown = path => { const E = path && EDITS.get(normPath(BASE + path)); return E && E.ops.length ? E.vol[1] / E.vol[0] : 1; };      // how much heavier or lighter a part is now
const originalMesh = file => meshes.get(file) || (mesh(file.slice(BASE.length)), meshes.get(file));

const CARVE = { ready: null, W: null, asked: 0, waits: new Map() };
async function manifoldWith(code) {                    // {W: a worker with Manifold and this code after it, wasm: what it waits for}; custom.js starts its own
  const [js, wasm] = await Promise.all([readRoot("viewer/manifold/manifold.js?v=4.0.0").then(text), readRoot("viewer/manifold/manifold.wasm.gz?v=4.0.0").then(gunzip)]), url = URL.createObjectURL(new Blob([js.replace("export default Module;", "").replace(/import\.meta\.url/g, "''"), "\n", code], { type: "text/javascript" }));
  return { W: new Worker(url), wasm };
}
function carving() {                                   // Manifold, with carve.js after it, in a worker: loaded the first time something is changed
  if (!CARVE.ready) {
    CARVE.ready = (async () => {
      const { W, wasm } = await manifoldWith(`${faceFrame}\n(${carver})();`); CARVE.W = W;
      W.onmessage = ({ data }) => { const w = CARVE.waits.get(data.id); CARVE.waits.delete(data.id); if (data.error) w[1](new Error(data.error)); else w[0](data); };
      W.postMessage({ wasm });
    })();
    CARVE.ready.catch(() => CARVE.ready = null);
  }
  return CARVE.ready;
}
const askCarver = m => new Promise((ok, no) => { CARVE.waits.set(++CARVE.asked, [ok, no]); CARVE.W.postMessage({ id: CARVE.asked, ...m }); });
function partBase(E) {                                 // the part's STL, sent to the worker once
  if (!E.base) { E.base = Promise.all([readRoot(E.file).then(stlTriangles), carving()]).then(([base]) => askCarver({ part: E.file, base, ops: [] })); E.base.catch(() => E.base = null); }
  return E.base;
}
function shaped(E, quick) {                            // its mesh with the changes made; the same promise until they change
  const key = JSON.stringify(E.ops);
  if (E.key !== key || E.quick && !quick) {
    E.key = key; E.quick = quick;
    E.made = Promise.all([originalMesh(E.file), partBase(E).then(() => askCarver({ part: E.file, ops: E.ops, quick })).then(async r => ({ ...r, g: await geometry({ P: r.P, I: r.I }, [r.P.buffer, r.I.buffer]) }))]).then(([was, r]) => {
      const m = asMesh(r.g); m.home = E.home = [was.min, was.max]; E.vol = r.vol; E.bad = r.bad; if (!quick) E.pieces = r.pieces; E.all.add(m); return m;
    });
    E.made.catch(() => { if (E.key === key) E.key = ""; });
  }
  return E.made;
}
HOST.mesh = file => { const E = EDITS.get(file); return E && E.ops.length ? shaped(E) : meshes.get(file); };
async function putShape(E, quick) {                    // the newest shape, on everything here that shows the part
  if (!E.ops.length) Object.assign(E, { vol: [1, 1], bad: {}, pieces: [1, 1] });      // whole again: what was said of the changes is over
  const m = E.ops.length ? await shaped(E, quick) : await originalMesh(E.file), on = items.filter(it => it.src && it.src.file === E.path && !it.overlay);
  for (const it of on) it.m = posed(m, it.src, E.path);
  for (const old of E.all) if (old !== m) { release(old); E.all.delete(old); }
  if (saved.playground) saved.playground.items = [];   // built again when it is opened
  redraw();
}

// ------------------------------------------------------------------ the changes in the address
// A change: its letter, the way out of the face (an axis, a small letter for backwards, or n and three numbers), then its numbers
const CHANGES = { p: { k: "pull" }, o: { k: "cut", round: true }, c: { k: "cut" }, r: { k: "add", round: true }, b: { k: "add" } }, WAYS = "XYZxyz";
const letterOf = op => op.k === "pull" ? "p" : op.k === "cut" ? op.round ? "o" : "c" : op.round ? "r" : "b";
const numbersOf = { p: ["d"], o: ["d", "a", "up"], r: ["d", "a", "up"], c: ["d", "a", "b", "turn", "up"], b: ["d", "a", "b", "turn", "up"] };
function opText(op) {
  const L = letterOf(op), i = [0, 1, 2].find(a => Math.abs(op.n[a]) === 1), nums = [...(i === undefined ? op.n : []), ...op.p, ...numbersOf[L].map(f => op[f] || 0)];
  while (!nums[nums.length - 1]) nums.pop();
  return L + (i === undefined ? "n" : WAYS[i + (op.n[i] < 0 ? 3 : 0)]) + "_" + nums.map(v => +v.toFixed(5)).join("_");
}
function opRead(t) {
  const L = CHANGES[t[0]], w = WAYS.indexOf(t[1]), nums = t.slice(3).split("_").map(Number); if (!L || w < 0 && t[1] !== "n" || nums.some(v => !isFinite(v) || Math.abs(v) > 1e4)) return null;
  const n = w < 0 ? norm(nums.splice(0, 3)) : [0, 1, 2].map(a => a === w % 3 ? w < 3 ? 1 : -1 : 0), op = { ...L, p: nums.splice(0, 3), n, up: 0, turn: 0 };
  numbersOf[t[0]].forEach((f, i) => op[f] = nums[i] || 0);
  return op.p.length === 3 && op.d && (op.k === "pull" || op.d > 0 && op.a > 0 && (op.round || op.b > 0)) ? op : null;
}
const baseName = path => path.replace(/^.*\/|\.stl$/gi, "");
// The models a caliber is shown with, in a variant and with one front; everyOne: with any of each; and whether a changed one is among a caliber's: some are every caliber's (a slider's frame)
const modelsOf = (c, v) => [c.files[v], ...(c.parts || []).map(p => p.file), ...(c.supports ? c.supports.items : []).map(p => p.file), ...Object.values(c.split ? c.split.files : {})].filter(Boolean);
const everyOne = () => Object.keys(variantNames()).flatMap(v => Object.keys(cfg.versions[VERSION].fronts || { [FRONT.now]: "" }).flatMap(front => versionSet(v, front).calibers.map(c => [c.id, modelsOf(c, v)])));
const isPartOf = (path, id) => path.includes(`/${id}/`) || everyOne().some(([own, files]) => own === id && files.includes(path));
const editFlags = id => [...EDITS.values()].filter(E => E.product === PRODUCT.id && E.ops.length && (!id || isPartOf(E.path, id))).map(E => ["edit", baseName(E.path), ...E.ops.map(opText)].join("~"));
function editRead(rest) {                              // a link says all that is changed, for its caliber (the playground's: for all of them); one of another version, nothing: a hole in its tray would land in the wrong place of this one
  const h = plainHash(rest); if (!h || cfg.simulation) return;
  const files = new Map(), want = new Map(), ids = (cfg.versions[VERSION].calibers || cfg.versions[VERSION].items || []).map(c => c.id), id = ids.find(i => h.split("/").includes(i)), all = isPlayHash(h);
  if (!ofOther(rest)) for (const f of h.split("/").pop().split(",")) if (f.startsWith("edit~")) {
    if (!files.size) for (const p of everyOne().flatMap(([, own]) => own)) if (!files.has(baseName(p))) files.set(baseName(p), p);
    const [, name, ...ops] = f.split("~"), got = ops.slice(0, 80).map(opRead).filter(Boolean); if (files.has(name) && got.length) want.set(files.get(name), got);
  }
  const put = (E, ops) => { const last = JSON.stringify(ops); if (last !== E.last) Object.assign(E, { ops, last, undo: [], redo: [] }); };
  for (const E of EDITS.values()) if (E.product === PRODUCT.id && !want.has(E.path) && (all || id && isPartOf(E.path, id))) put(E, []);
  for (const [path, ops] of want) put(editOf(path), ops);
}

// ------------------------------------------------------------------ one part under the tools
// ED: {on: its changes (null: nothing is being changed), it: the item under the tools, tool, sel: the chosen change (a pull of 0 mm isn't in on.ops yet), face: the flat face it
// pulls, drawn over the part, wall: mm of wall where it was put, hand: what the pointer holds}
const ED = { on: null, it: null, tool: "pull", sel: null, face: null, wall: 0, hand: null, busy: false, again: false, t: 0, sizes: { hole: { a: 5 }, pocket: { a: 12, b: 12 }, block: { a: 10, b: 10, d: 5 }, post: { a: 8, d: 8 } } };
const KINDS = { pull: ["Pull a face", "Click a flat face, then drag its arrow or type how far it goes."], hole: ["Hole", "Click where a hole goes."], pocket: ["Pocket", "Click where a pocket goes."], block: ["Block", "Click where a block goes."], post: ["Post", "Click where a round post goes."] };
const kindOf = op => op.k === "pull" ? "pull" : op.k === "cut" ? op.round ? "hole" : "pocket" : op.round ? "post" : "block";
const editable = it => !!it.src && !cfg.simulation && it.kind !== "rounds" && !it.overlay && it.m.printed && !/foam/i.test(it.name);
const toWorld = (it, p) => shown3(it.m.pose, shifts(it.m, it.off), p, 0), wayOut = (it, n) => it.m.pose.map(([k, s]) => s * n[k]);
const toFile = (it, p) => { const o = [], off = shifts(it.m, it.off); it.m.pose.forEach(([k, s], a) => o[k] = s * (p[a] - off[a])); return o; };
const mm = v => +(+v).toFixed(2);

function editOn(name, from) {                          // take a part under the tools: the face "edit"
  Pieces.quit(); Pieces.bring(Pieces.row(name)); const it = items.filter(i => i.name === name && editable(i) && visible(i)).pop(); if (!it) return;
  if (MS.on) measureMode(false);
  const E = editOf(it.src.file); Object.assign(ED, { on: E, it, sel: null, face: null, hand: null });
  Card.go("edit", { title: name, from }); solids(); arrange(); markPick();
  status("Loading the part…"); partBase(E).then(() => { if (ED.on === E) { status(""); editSays(); } }, err => { if (ED.on === E) { editOff(); status(plainly("Couldn’t load the part", err), 5000); } });
  editSays(); frameAll(true, boxOf(it), 600);
}
function editOff(quiet) {                              // done; quiet: another scene comes
  if (!ED.on) return;
  editFace(null); if (ED.hand) editLet();
  ED.on = ED.it = ED.sel = null; canvas.style.cursor = ""; Card.leave("edit"); solids(); arrange();
  if (!quiet) { markPick(); about(); saveCurrentHash(); frameAll(true); }
}
function editRun() {                                   // the newest changes win: while one shape is worked out, only the last is remembered
  const E = ED.on; if (!E) return; if (ED.busy) { ED.again = true; return; }
  ED.busy = true; ED.again = false;
  putShape(E, !!ED.hand).catch(err => status(plainly("Couldn’t change the part", err) + (err.status === undefined ? ": " + err.message : ""), 5000)).then(() => { ED.busy = false; if (ED.again) editRun(); else if (ED.on === E && !ED.hand) editSays(); });
}
function editCommit() {                                // a change is finished: it can be undone from here
  const E = ED.on, now = JSON.stringify(E.ops);
  if (now !== E.last) { E.undo.push(E.last); E.redo = []; E.last = now; }
  editRun(); editSays(); saveCurrentHash();
}
function editBack(from, to) {                          // undo, or redo
  const E = ED.on; if (!E || !E[from].length) return;
  E[to].push(E.last); E.last = E[from].pop(); E.ops = JSON.parse(E.last); editPick(null); editRun(); editSays(); saveCurrentHash();
}
function editSet(op, more) {                           // a change's numbers
  Object.assign(op, more); const { ops } = ED.on, i = ops.indexOf(op);
  if (op.k === "pull" && !op.d) { if (i >= 0) ops.splice(i, 1); } else if (i < 0) ops.push(op);
  if (op.k !== "pull") { const { a, b, d } = op; ED.sizes[kindOf(op)] = op.k === "cut" ? { a, b } : { a, b, d }; }
  editFaceMove(); redraw();
}
function editPick(op) {                                // choose a change, to go on with it
  ED.sel = op; ED.wall = 0; editFace(op && op.k === "pull" ? op : null); if (op) ED.tool = kindOf(op); editSays(); redraw();
}
async function editFace(op) {                          // the flat face a pull works on, lit up; false: there is no such face
  if (ED.face) { items = items.filter(i => i !== ED.face.it); release(ED.face.m); ED.face = null; redraw(); }
  if (!op) return true;
  const E = ED.on, r = await partBase(E).then(() => askCarver({ part: E.file, ops: E.ops, face: { p: op.p.map((v, a) => v + op.n[a] * op.d), n: op.n } }));
  if (ED.on !== E || ED.sel !== op) return true;
  if (!r.area) return false; const m = finish(r.v); m.home = E.home || (await originalMesh(E.file).then(w => [w.min, w.max])); m.geo.asked = true;
  ED.face = { m, op, d: op.d, area: r.area, curved: r.curved, it: { m: posed(m, ED.it.src, E.path), off: ED.it.off, col: ED.it.col, name: "", overlay: true, alpha: 1 } };
  items = items.concat(ED.face.it); editFaceMove(); redraw(); return true;
}
function editFaceMove() { const F = ED.face; if (F) { const w = wayOut(ED.it, F.op.n); F.it.off = ED.it.off.map((v, a) => v + w[a] * (F.op.d - F.d)); } }

// ------------------------------------------------------------------ on the part
function wallAt(v, p, n) {                             // how far it is from p on a face to the part's other side
  let best = Infinity;
  for (let i = 0; i < v.length; i += 9) {
    const a = [v[i], v[i + 1], v[i + 2]], e1 = [v[i + 3] - a[0], v[i + 4] - a[1], v[i + 5] - a[2]], e2 = [v[i + 6] - a[0], v[i + 7] - a[1], v[i + 8] - a[2]], d = [-n[0], -n[1], -n[2]], q = cross(d, e2), det = dot(e1, q); if (det > -1e-9) continue;      // out through a back
    const t = sub(p, a), u = dot(t, q) / det, r = cross(t, e1), w = dot(d, r) / det, k = dot(e2, r) / det; if (u >= 0 && w >= 0 && u + w <= 1 && k > 0.05 && k < best) best = k;
  }
  return best;
}
function faceAt(hit) {                                 // the point and the way out of the face there, in the file's coordinates; rough: the knurl of a tray's deck, taken as flat
  const c = cornersOf(hit.it.m.geo, hit.n), x = cross(sub(c[1], c[0]), sub(c[2], c[0])), area = Math.hypot(...x) / 2;
  let n = norm(x), rough = false; const a = [0, 1, 2].reduce((m, k) => Math.abs(n[k]) > Math.abs(n[m]) ? k : m, 0), square = Math.abs(n[a]) > 0.9999;
  if (!square && area < 1.5 && Math.abs(n[a]) > 0.6) rough = true;
  if (square || rough) n = [0, 1, 2].map(k => k === a ? Math.sign(n[a]) : 0);
  const p = toFile(hit.it, hit.at); if (square) p[a] = c[0][a];
  return { p, n: n.map(k => +k.toFixed(6)), rough };
}
const EDGES = ["From left", "From front", "From below"], SIDES3 = ["Width", "Length", "Height"];
function placeOf(op) {                                 // the two directions on its face as the part is shown: [{u: in the file, a: the axis, lo: the part's edge there}]; none on a tilted face
  if (![0, 1, 2].some(a => Math.abs(op.n[a]) === 1)) return [];
  return faceFrame(op.n).slice(0, 2).map(u => { const w = wayOut(ED.it, u), a = [0, 1, 2].find(k => Math.abs(w[k]) > 0.5); return { u, a, lo: ED.it.m.home[0][a] + ED.it.off[a] }; });
}
const moved = (op, axis, to) => { const w = toWorld(ED.it, op.p); w[axis] = to; return toFile(ED.it, w).map(mm); };
const snapTo = (v, e) => { const q = e && e.shiftKey ? 0.1 : 0.5; return mm(Math.round(v / q) * q); };
async function editClick(e) {
  const now = performance.now(), again = now - ED.t < 350; ED.t = now; if (again) return;      // a double click is one
  const hit = pickPoint(e), E = ED.on, on = hit && hit.it.src && hit.it.src.file === E.path;
  if (!on) { editPick(null); return; }
  if (hit.it !== ED.it) { ED.it = hit.it; }
  const { p, n, rough } = faceAt(hit), wall = wallAt(loose(hit.it.m), p, n);
  if (ED.tool === "pull") {
    const op = { k: "pull", p: p.map(v => +v.toFixed(3)), n, d: 0 }; ED.sel = op; ED.wall = wall; editSays();
    const no = why => { if (ED.sel === op) { editPick(null); status(why, 3000); } };
    try { if (!await editFace(op)) no("No flat face there: pick a flat one"); else if (ED.sel === op && ED.face && ED.face.curved) no("That surface is round: pick a flat face"); else if (ED.sel === op && ED.face && ED.face.area < 0.5) no("That face is too small to pull"); }
    catch (err) { no("Couldn't pick that face: " + err.message); }
    return;
  }
  const cut = ED.tool === "hole" || ED.tool === "pocket", op = { k: cut ? "cut" : "add", p, n, d: 0, round: ED.tool === "hole" || ED.tool === "post", a: 0, turn: 0, up: 0, ...ED.sizes[ED.tool] };
  if (!op.round) op.turn = 0; else delete op.b;
  for (const { a, lo } of placeOf(op)) op.p = moved(op, a, lo + snapTo(toWorld(ED.it, op.p)[a] - lo));
  op.p = op.p.map(v => +v.toFixed(3)); const thick = isFinite(wall) ? wall : 5;
  if (ED.tool === "hole") op.d = mm(Math.ceil((thick + 0.2) * 10) / 10); else if (ED.tool === "pocket") op.d = mm(Math.max(0.4, Math.min(2, Math.floor(thick * 5) / 10)));
  op.up = rough ? 0.6 : cut || thick < 1 ? 0 : 0.4;
  ED.sel = op; editFace(null); ED.wall = isFinite(wall) ? wall : 0; editSet(op, {}); editCommit();
}

// The handles: an arrow at the end of a change for its size, a dot in the middle of a hole, pocket, block or post to move it
function editTip(op) {                                 // the arrow: from s on the screen to its knob k; out: the way that makes d more
  const sign = op.k === "cut" ? -1 : 1, out = wayOut(ED.it, op.n).map(v => v * sign), p = toWorld(ED.it, op.p.map((v, a) => v + op.n[a] * sign * op.d)), s = toScreen(p), t = toScreen(p.map((v, a) => v + out[a] * cam.dist * 0.02)); if (!s || !t) return null;
  let d = [t[0] - s[0], t[1] - s[1]], l = Math.hypot(...d), full = cam.free[3] * 0.02 / (2 * LENS); if (l < full * 0.3) { d = [0, dot(out, backward(cam.theta, cam.phi)) > 0 ? 1 : -1]; l = 1; }      // looking along it: towards you is down
  return { p, out, s, u: d.map(v => v / l), k: [s[0] + d[0] / l * 40, s[1] + d[1] / l * 40] };
}
function editNear(e) {                                 // the handle under the pointer: {op, what: "size" or "move"}
  const c = canvas.getBoundingClientRect(), at = [e.clientX - c.left, e.clientY - c.top], reach = e.pointerType === "mouse" ? 13 : 26, far = q => q ? Math.hypot(q[0] - at[0], q[1] - at[1]) : Infinity, op = ED.sel;
  if (op) { const T = editTip(op); if (T && far(T.k) < reach) return { op, what: "size" }; if (op.k !== "pull" && far(toScreen(toWorld(ED.it, op.p))) < reach) return { op, what: "move" }; }
  for (const o of ED.on.ops) if (o !== op && o.k !== "pull" && far(toScreen(toWorld(ED.it, o.p))) < reach - 3) return { op: o, what: "move" };
  return null;
}
function editGrab(e) {                                 // true: the pointer has a handle, so it doesn't turn the view
  if (MS.on || e.button || e.shiftKey && !ED.sel) return false; const H = editNear(e); if (!H) return false;
  if (H.op !== ED.sel) editPick(H.op);
  ED.hand = { ...H, id: e.pointerId, y: e.clientY, x: e.clientX, d: H.op.d, p: toWorld(ED.it, H.op.p) };
  if (H.what === "size") { const T = editTip(H.op); ED.hand.T = T; ED.hand.t = along(e, T.p, T.out, e.clientY); }
  canvas.style.cursor = "grabbing"; return true;
}
function editDrag(e) {
  const H = ED.hand, op = H.op; if (!H.on && Math.hypot(e.clientX - H.x, e.clientY - H.y) < 3) return; H.on = true;
  if (H.what === "size") { const d = snapTo(H.d + along(e, H.T.p, H.T.out, H.y) - H.t, e); editSet(op, { d: op.k === "pull" ? d : Math.max(e.shiftKey ? 0.1 : 0.5, d) }); }
  else {
    const { o, d } = rayAt(e), n = wayOut(ED.it, op.n), b = dot(d, n); if (Math.abs(b) < 0.05) return;
    const to = o.map((v, a) => v + d[a] * dot(sub(H.p, o), n) / b), place = placeOf(op); if (place.length) for (const { a, lo } of place) to[a] = lo + snapTo(to[a] - lo, e);
    editSet(op, { p: toFile(ED.it, to).map(v => +v.toFixed(3)) });
  }
  editRun(); editFields();
}
function editLet() { const H = ED.hand; ED.hand = null; canvas.style.cursor = ""; if (H.on) editCommit(); }
function editHover(e) { const c = editNear(e) ? "grab" : ""; if (canvas.style.cursor !== c) canvas.style.cursor = c; }
function outlineOf(op, at) {                           // a hole's or a block's outline as a path on the screen, d mm along its way
  const [u, v] = faceFrame(op.n), t = (op.turn || 0) * Math.PI / 180, flat = op.round ? Array.from({ length: 40 }, (_, i) => [op.a / 2 * Math.cos(i * Math.PI / 20), op.a / 2 * Math.sin(i * Math.PI / 20)])
    : [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, y]) => { x *= op.a / 2; y *= op.b / 2; return [x * Math.cos(t) - y * Math.sin(t), x * Math.sin(t) + y * Math.cos(t)]; });
  const q = flat.map(([x, y]) => toScreen(toWorld(ED.it, op.p.map((c, a) => c + u[a] * x + v[a] * y + op.n[a] * at)))); return q.every(Boolean) ? "M" + q.map(c => c.map(v => v.toFixed(1)).join(" ")).join("L") + "Z" : "";
}
function editMarks() {                                 // drawn over the view: the chosen change's outline and handles, a dot on the others
  const op = ED.sel, dot2 = (p, r) => { const s = toScreen(p); return s ? `<circle class="mark" cx="${s[0]}" cy="${s[1]}" r="${r}"/>` : ""; }; let h = "";
  for (const o of ED.on.ops) if (o !== op && o.k !== "pull") h += dot2(toWorld(ED.it, o.p), 3.5);
  if (op) {
    if (op.k !== "pull") h += `<path class="cutline" d="${outlineOf(op, 0)}"/><path class="cutline" d="${outlineOf(op, op.k === "cut" ? -op.d : op.d)}"/>` + dot2(toWorld(ED.it, op.p), 6);
    const T = editTip(op); if (T) {
      const { s, u, k } = T, w = [-u[1], u[0]], head = [k[0] + u[0] * 11, k[1] + u[1] * 11], b = [1, -1].map(q => [k[0] - u[0] * 5 + w[0] * 8 * q, k[1] - u[1] * 5 + w[1] * 8 * q]), at = `x1="${s[0]}" y1="${s[1]}" x2="${k[0]}" y2="${k[1]}"`;
      h += `<line class="under" ${at}/><line class="pull" ${at}/><path class="arrowhead" d="M${head.join(" ")}L${b[0].join(" ")}L${b[1].join(" ")}Z"/><text x="${head[0] + (u[0] < -0.3 ? -8 : 14)}" y="${head[1] + 6}"${u[0] < -0.3 ? ' text-anchor="end"' : ""}>${mm(op.d)} mm</text>`;
    }
  }
  $("msvg").innerHTML = h;
}

// ------------------------------------------------------------------ the face "edit"
const TILT = "Turn, °";
function fieldsOf(op) {                                // [key, label, value]
  if (op.k === "pull") return [["d", "Distance", op.d]];
  const place = placeOf(op), side = place.length ? place.map(q => SIDES3[q.a]) : ["Width", "Length"], w = toWorld(ED.it, op.p), deep = op.k === "cut" ? "Depth" : "Sticks out";
  return [...(op.round ? [["a", "Across", op.a]] : [["a", side[0], op.a], ["b", side[1], op.b]]), ["d", deep, op.d], ...place.map(({ a, lo }) => ["xyz"[a], EDGES[a], w[a] - lo]), ...(op.round ? [] : [["turn", TILT, op.turn]])];
}
function editFields() {
  const op = ED.sel, list = op ? fieldsOf(op) : [], key = op ? list.map(f => f[1]).join() : "", el = $("enums");
  if (el.dataset.key !== key) { el.dataset.key = key; el.innerHTML = list.map(([k, label]) => `<label class="input"><span>${label}</span><input type="number" id="en-${k}" data-f="${k}" step="0.5" inputmode="decimal"></label>`).join(""); }
  for (const [k, , v] of list) { const i = $("en-" + k); if (document.activeElement !== i || ED.hand) i.value = mm(v); }
}
$("enums").onchange = e => {                           // a number was typed
  const op = ED.sel, f = e.target.dataset.f, v = +e.target.value; if (!op || !f) return;
  if (!isFinite(v) || e.target.value === "" || Math.abs(v) > 1000 || "abd".includes(f) && op.k !== "pull" && v <= 0) { e.target.blur(); editFields(); status("It has to be more than 0", 1800); return; }
  const q = "xyz".indexOf(f); editSet(op, q >= 0 ? { p: moved(op, q, placeOf(op).find(p => p.a === q).lo + v) } : { [f]: mm(v) }); editCommit();
};
$("enums").onkeydown = e => { if (e.key === "Enter") e.target.blur(); };
function opName(op) {
  const k = kindOf(op), s = op.round ? `${mm(op.a)} mm across` : `${mm(op.a)} × ${mm(op.b)} mm`;
  return k === "pull" ? [op.d > 0 ? "Face pulled out" : "Face pushed in", `${mm(Math.abs(op.d))} mm`] : [KINDS[k][0], `${s}, ${mm(op.d)} mm ${op.k === "cut" ? "deep" : "out"}`];
}
function editSays() {                                  // its words and numbers, the list of changes, what they do to the part
  const E = ED.on; if (!E) return;
  for (const b of $("etools").children) press(b, b.dataset.tool === ED.tool);
  const op = ED.sel, i = op ? E.ops.indexOf(op) : -1, bad = E.bad[i], wall = ED.wall ? ` The wall is ${mm(ED.wall)} mm thick here.` : "";
  $("esay").innerHTML = bad && !ED.busy ? `${icon("alert")}<span>This change does nothing: ${esc(bad)}.</span>` : esc(!op ? KINDS[ED.tool][1] : (op.k === "pull" ? "Drag the arrow, out of the part or into it (below 0)." : `Drag the dot to move it, the arrow for ${op.k === "cut" ? "how deep" : "how far out"} it goes.`) + wall);
  editFields(); $("eundo").disabled = !E.undo.length; $("eredo").disabled = !E.redo.length;
  const c = cal, p = { name: ED.it.name, kind: ED.it.kind, part: ED.it.part, file: E.path }, now = partGrams(c, p), k = grown(E.path), extra = E.pieces[1] - E.pieces[0], names = variantNames(), whole = size([ED.it.m.min, ED.it.m.max]);
  const weighs = now && `${k !== 1 ? "about " : ""}${grams(now)}${k !== 1 ? `, ${grams(Math.abs(now - now / k))} ${k > 1 ? "more" : "less"}` : ""}`;
  fill($("edit"), `${extra > 0 ? `<p class="verdict no">${icon("alert")}<span>It is now in ${E.pieces[1]} loose pieces.</span></p>` : ""}
    ${fold("Changes", `<p>${esc([c.name, names[$("variant").value]].filter(Boolean).join(", "))}</p>
    ${E.ops.length ? `<ul class="parts-list">${E.ops.map((o, n) => { const [a, b] = opName(o); return `<li><button class="pickrow two" id="eo${n}" data-op="${n}" aria-pressed="${o === op}"><span>${a}</span><small class="num">${E.bad[n] ? "does nothing" : b}</small></button><button class="btn icon bare" id="ex${n}" data-drop="${n}" title="Take this change away" aria-label="Take this change away: ${a}">${icon("trash")}</button></li>`; }).join("")}</ul>`
      : `<p class="soft">No changes yet. Choose a tool, then click the part where it goes.</p>`}
    ${facts([["Weight", weighs], ["Size", whole]], false)}
    ${E.ops.length ? `<div class="chips"><button class="btn" id="estl">${icon("download")}Download STL</button><button class="btn" id="eclear">Undo all</button></div>
    <p class="note">The 3MF print files don't have your changes: slice this STL${sliceSays(E.path) ? `, for a ${plan.nozzle} mm nozzle with ${sliceSays(E.path)}` : ""}. Slots, clicks, pins and lids only fit where you leave them as they are.</p>` : ""}`, E.ops.length ? `${E.ops.length}, not in the 3MF files` : "none yet")}`);
}
$("edone").onclick = () => editOff(); $("eundo").onclick = () => editBack("undo", "redo"); $("eredo").onclick = () => editBack("redo", "undo");
Card.holds(() => { if (!ED.on || !ED.sel) return false; editPick0(); return true; });
$("edit").onclick = e => {
  const b = e.target.closest("button"), E = ED.on; if (!b || !E) return;
  if (b.dataset.op) { const op = E.ops[b.dataset.op]; editPick(op === ED.sel ? null : op); }
  else if (b.dataset.drop) { const [op] = E.ops.splice(b.dataset.drop, 1); if (op === ED.sel) editPick(null); else if (ED.sel && ED.sel.k === "pull") editPick(ED.sel); editCommit(); }
  else if (b.id === "eclear") { E.ops = []; editPick(null); editCommit(); }
  else if (b.id === "estl") saveSTL(E.path);
};
$("etools").onclick = e => { const b = e.target.closest("button"); if (!b) return; ED.tool = b.dataset.tool; if (ED.sel) editPick0(); editSays(); };
const editPick0 = () => { const t = ED.tool; editPick(null); ED.tool = t; };      // let go of the change, not of the tool
function editKey(k) {
  if ((k === "delete" || k === "backspace") && ED.sel) { const i = ED.on.ops.indexOf(ED.sel); if (i >= 0) ED.on.ops.splice(i, 1); editPick0(); editCommit(); }
  else return false;
  return true;
}
addEventListener("keydown", e => { if (ED.on && (e.ctrlKey || e.metaKey) && /^[zy]$/i.test(e.key) && !e.target.closest("input")) { e.preventDefault(); if (e.shiftKey || /y/i.test(e.key)) editBack("redo", "undo"); else editBack("undo", "redo"); } });

// ------------------------------------------------------------------ the changed part as a file
function saveFile(name, blob) { const a = Object.assign(document.createElement("a"), { href: URL.createObjectURL(blob), download: name }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); }
const saveSTL = async path => { const [name, data] = await stlOf(path); saveFile(name, new Blob([data], { type: "model/stl" })); };
async function stlOf(path) {                           // [its name, its bytes]
  const E = EDITS.get(normPath(BASE + path)), m = E && E.ops.length ? await shaped(E) : await originalMesh(normPath(BASE + path));
  return [baseName(path) + (E && E.ops.length ? "-changed" : "") + ".stl", stlBytes(loose(m))];
}
function stlBytes(v) {                                 // a binary STL of loose triangles, 9 numbers each
  const n = v.length / 9, out = new DataView(new ArrayBuffer(84 + 50 * n)); out.setUint32(80, n, true);
  for (let i = 0, o = 84; i < v.length; i += 9, o += 50) {
    const ax = v[i + 3] - v[i], ay = v[i + 4] - v[i + 1], az = v[i + 5] - v[i + 2], bx = v[i + 6] - v[i], by = v[i + 7] - v[i + 1], bz = v[i + 8] - v[i + 2], x = ay * bz - az * by, y = az * bx - ax * bz, z = ax * by - ay * bx, l = Math.sqrt(x * x + y * y + z * z) || 1;
    out.setFloat32(o, x / l, true); out.setFloat32(o + 4, y / l, true); out.setFloat32(o + 8, z / l, true); for (let k = 0; k < 9; k++) out.setFloat32(o + 12 + 4 * k, v[i + k], true);
  }
  return new Uint8Array(out.buffer);
}
