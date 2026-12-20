"use strict";
// The playground: building walls with the slider boxes.
// ------------------------------------------------------------------ playground
// Build with the boxes of a modular product (every caliber's c.module: the same width and depth, a full or half height):
// columns on a grid, one box on top of the other. Row 0 faces the front (-y); row 1 stands behind it turned round, back to
// back. A column is a list of boxes from the bottom up: taking one away brings the ones above it down.
// Address: #<product>/playground/<i>,<j>=<caliber>+<caliber>~foam*;.../<flags>: "~<variant>" a box with that drawer, "*" an
// open drawer; flags: "r" rounds, "c:<caliber>", "v:<variant>" (the next box's drawer), "a" bases and covers,
// "s:<W>x<D>x<H>" a shelf (mm).
const PL = { cols: new Map(), tool: "add", cal: null, variant: "insert", rounds: false, acc: false, shelf: null, over: new Set(), shelfItems: [], undo: [], items: [], tileItems: [], ghost: [], hover: null, boxes: [], token: 0, dims: null, tiles: null, last: null, framed: false };
const PLAY_MAX_H = 4;                                  // full module heights in one column
const playOK = () => !!(set && set.calibers.length && set.calibers.every(c => c.module && c.row_pitch && c.layer_pitch && c.open));
// A box's caliber, expanded for its drawer: tok is "<caliber>" or "<caliber>~<variant>".
const playCal = tok => { const [id, v = "insert"] = String(tok || "").split("~"), s = versionSet($("version").value, v); return s && s.calibers.find(c => c.id === id); };
const playTok = () => PL.cal + (PL.variant && PL.variant !== "insert" ? "~" + PL.variant : "");   // the next box
const playRoom = (key, c) => playColHeight(key) + c.layer_pitch <= PLAY_MAX_H * Math.max(...set.calibers.map(x => x.layer_pitch)) + 0.01;
const PLAY_HINT = () => matchMedia("(pointer: coarse)").matches ? "Tap: place · One finger: rotate · Two fingers: zoom and pan"
  : "Click: place · Drag: rotate · Right-drag or Shift-drag: pan · Wheel: zoom · Ctrl+Z: undo";
function playSerial() {
  return [...PL.cols].filter(([, st]) => st.length).map(([k, st]) => k + "=" + st.map(b => b.id + (b.open ? "*" : "")).join("+")).join(";");
}
function playParse(str) {
  const cols = new Map();
  for (const part of (str || "").split(";")) {
    const m = /^(-?\d+),([01])=(.+)$/.exec(part.trim()); if (!m) continue;
    const st = m[3].split("+").map(t => ({ id: t.replace(/\*$/, ""), open: t.endsWith("*") })).filter(b => playCal(b.id));
    if (st.length) cols.set(`${+m[1]},${m[2]}`, st);
  }
  return cols;
}
function playHash() {
  const fl = [PL.rounds && "r", PL.acc && "a", PL.shelf && "s:" + PL.shelf.join("x"), PL.cal && "c:" + PL.cal, PL.variant !== "insert" && "v:" + PL.variant].filter(Boolean).join(",");
  history.replaceState(null, "", withProduct(["playground", playSerial() || "-"].concat(fl ? [fl] : []).join("/")));
}
// The box's size from its sleeve and front (drawer shut), in the drawer's frame: the module's left side x0 (the channel
// block's face), front y0, back y1, the sleeve's floor below the drawer (fl). Row 1 turns round about (x0 + P/2, y1).
async function playDims() {
  const c = set.calibers[0], P = c.row_pitch;
  const sl = c.parts.find(p => p.stand), fr = c.parts.find(p => /front/i.test(p.name) && p.with_drawer);
  const [ms, mf] = await Promise.all([mesh(sl.file, false, null, true), fr ? mesh(fr.file, !!fr.flip) : null]);
  const y0 = Math.min(ms.min[1] + sl.at[1], mf ? mf.min[1] + fr.at[1] : Infinity), y1 = ms.max[1] + sl.at[1], x0 = ms.min[0] + sl.at[0];
  return { P, x0, y0, y1, fl: -sl.at[2], wx: x0 + P / 2, wy: y1, rail: Math.max(0, ms.max[0] + sl.at[0] - (x0 + P)), rib: c.stack_extra || 0 };
}
function playRounds(c, turned) {                       // the rounds of one drawer, turned round for row 1
  const key = BASE + c.files.insert + (turned ? "#t" : ""), D = PL.dims;
  if (roundCache.has(key)) return roundCache.get(key).m;
  const z = c.height - c.hole_depth, places = c.holes.map(([x, y]) => turned ? [2 * D.wx - x, 2 * D.wy - y, z] : [x, y, z]);
  const m = roundPair(c, places); roundCache.set(key, { n: -1, m }); return m;
}
// The items of one box at column i, row j, its drawer's z; ghost: the sleeve and front only, see-through.
async function playBoxItems(c, i, j, z, open, ghost) {
  const D = PL.dims, X = i * D.P, turned = j === 1;
  const parts = [{ file: c.files.insert, at: [0, 0, 0], color: c.color, with_drawer: true, name: "Drawer" }].concat(c.parts)
    .filter(p => !ghost || p.stand || /front/i.test(p.name));
  const ms = await Promise.all(parts.map(p => { const a = p.at || [0, 0, 0]; return mesh(p.file, !!p.flip, turned ? [D.wx - a[0], D.wy - a[1]] : null, !!p.stand); }));
  const out = parts.map((p, n) => {
    const a = p.at || [0, 0, 0], dm = open && p.with_drawer ? c.open : [0, 0, 0], sg = turned ? -1 : 1;
    const o = { m: ms[n], off: [X + a[0] + sg * dm[0], a[1] + sg * dm[1], z + a[2] + dm[2]], col: ghost && p.stand ? hex(c.color) : hex(p.color || c.color),
      name: `${p.name}, ${c.name}`, alpha: ghost ? 0.38 : 1 };
    if (p.stand && !ghost) { const g = hex(p.color || c.color), k = hex(c.color); o.col = g.map((v, a) => v * 0.45 + k[a] * 0.55); }
    return o;
  });
  if (PL.rounds && !ghost && c.holes && c.cartridge) {
    const dm = open ? c.open : [0, 0, 0], sg = turned ? -1 : 1, off = [X + sg * dm[0], sg * dm[1], z + dm[2]], [cases, bullets] = playRounds(c, turned);
    out.push({ m: cases, off, col: BRASS, name: "Rounds" }, { m: bullets, off: off.slice(), col: COPPER, name: "Rounds" });
  }
  return out;
}
const playCol = key => PL.cols.get(key) || [];
const playAcc = () => PL.acc && set.accessories ? set.accessories : null;
const playFloor = () => -PL.dims.fl - (playAcc() ? playAcc().base_t : 0) - 0.8;      // the grid, under the stack bases
// The bases and covers of a box: a stack base under a column's bottom box; a cover on each side where no box stands
// beside its foot. (A box beside it at the same height takes the dovetail; a taller one's wall closes the channel, which
// leaves no room for a cover, and the rail stands in the gap between the two walls.) Row 0 has its channel on the left
// (-x), row 1, turned round, on the right.
function playAccFor(box, boxes) {
  const A = playAcc(); if (!A) return [];
  const beside = di => boxes.some(o => o.i === box.i + di && o.j === box.j && o.z <= box.z + 0.01 && o.z + o.c.layer_pitch > box.z + 0.01), ch = box.j ? 1 : -1;
  const ids = [box.k === 0 && "stack-base", !beside(ch) && "channel-cover", !beside(-ch) && "rail-cover"];
  return A.items.filter(a => ids.includes(a.id));
}
async function playAccItems(box, list) {
  const D = PL.dims, X = box.i * D.P, turned = box.j === 1;
  const ms = await Promise.all(list.map(a => mesh(a.view, false, turned ? [D.wx - a.at[0], D.wy - a.at[1]] : null)));
  return list.map((a, n) => ({ m: ms[n], off: [X + a.at[0], a.at[1], box.z + a.at[2]], col: hex(a.color), name: a.name, box, acc: a }));
}
const playColHeight = key => playCol(key).reduce((a, b) => a + playCal(b.id).layer_pitch, 0);
// A box's module (drawer shut), world coordinates: [lo, hi]
function playAABB(i, j, z, c) {
  const D = PL.dims, x = i * D.P + D.x0, zb = z - D.fl, depth = D.y1 - D.y0;
  return [[x, j ? D.y1 : D.y0, zb], [x + D.P, j ? D.y1 + depth : D.y1, zb + c.layer_pitch]];
}
// The grid tiles: under every column and one further out on each side, both rows.
function playTiles() {
  const D = PL.dims, keys = [...PL.cols.keys()].filter(k => playCol(k).length).map(k => k.split(",").map(Number));
  const is = keys.map(k => k[0]), lo = is.length ? Math.min(...is) - 1 : -1, hi = is.length ? Math.max(...is) + 1 : 2;
  const cells = [], v = [];
  for (let i = lo; i <= hi; i++) for (const j of [0, 1]) {
    const [a, b] = playAABB(i, j, D.fl, set.calibers[0]), e = 4, z = playFloor();
    cells.push({ i, j, lo: a, hi: b });
    const x0 = a[0] + e, x1 = b[0] - e, y0 = a[1] + e, y1 = b[1] - e;
    v.push(x0, y0, z, x1, y0, z, x1, y1, z, x0, y0, z, x1, y1, z, x0, y1, z);
  }
  if (PL.tiles) { gl.deleteBuffer(PL.tiles.pos); gl.deleteBuffer(PL.tiles.nrm); }
  const m = finish(new Float32Array(v));
  PL.tiles = { pos: up(m.v), nrm: up(m.nrm), count: m.v.length / 3, min: m.min, max: m.max };
  PL.cells = cells;
  PL.tileItems = [{ m: PL.tiles, off: [0, 0, 0], col: [0.8, 0.83, 0.87], name: "Grid", tile: true }];
}
async function playBuild(reframe) {
  const t = ++PL.token;
  if (!PL.dims) PL.dims = await playDims();
  const jobs = [], boxes = [];
  for (const [key, st] of PL.cols) {
    const [i, j] = key.split(",").map(Number); let z = 0;
    st.forEach((b, k) => { const c = playCal(b.id), box = { b, c, i, j, k, key, z, aabb: playAABB(i, j, z, c) }; boxes.push(box);
      jobs.push(playBoxItems(c, i, j, z, b.open, false).then(list => { list.forEach(it => it.box = box); return list; })); z += c.layer_pitch; });
  }
  for (const box of boxes) { const acc = playAccFor(box, boxes); if (acc.length) jobs.push(playAccItems(box, acc)); }
  const slow = setTimeout(() => t === PL.token && status("Loading the boxes…"), 250);
  let lists;
  try { lists = await Promise.all(jobs); } catch (err) { clearTimeout(slow); if (t === PL.token) status("Could not load the models: " + err.message, 6000); return; }
  clearTimeout(slow);
  if (t !== PL.token || mode !== "playground") return;
  status("");
  PL.boxes = boxes; PL.items = lists.flat(); playTiles(); playShelf();
  PL.hover = null; PL.ghost = [];
  items = PL.items.concat(PL.tileItems, PL.shelfItems); cmpItems = null;
  for (const it of PL.items) it.glow = PL.over.has(it.box) ? 0.5 : 0;
  playPanel(); playHash();
  if (reframe) frameAll(false); else redraw();
  if (PL.last) playHover(PL.last);
}
// A ray through a point of the canvas, in world coordinates.
function hitAABB(ray, lo, hi) {                        // slab test: the entry distance and the face's normal
  let tn = -Infinity, tf = Infinity, n = null;
  for (let a = 0; a < 3; a++) {
    const d = ray.d[a], o = ray.o[a];
    if (Math.abs(d) < 1e-9) { if (o < lo[a] || o > hi[a]) return null; continue; }
    let t1 = (lo[a] - o) / d, t2 = (hi[a] - o) / d, s = -1;
    if (t1 > t2) { [t1, t2] = [t2, t1]; s = 1; }
    if (t1 > tn) { tn = t1; n = [0, 0, 0]; n[a] = s; }
    tf = Math.min(tf, t2);
  }
  return tn <= tf && tf > 0 && n ? { t: tn, n } : null;
}
// What a click there would do: {box} (the box under the pointer) and, for the add tool, {key, z} (where the new box goes).
function playTarget(e) {
  const ray = rayAt(e); let best = null;
  for (const box of PL.boxes) { const h = hitAABB(ray, ...box.aabb); if (h && (!best || h.t < best.t)) best = { ...h, box }; }
  if (!best && ray.d[2] < -1e-6) {                     // the grid
    const z = playFloor(), t = (z - ray.o[2]) / ray.d[2], p = ray.o.map((o, a) => o + t * ray.d[a]);
    const cell = PL.cells.find(c => p[0] >= c.lo[0] && p[0] <= c.hi[0] && p[1] >= c.lo[1] && p[1] <= c.hi[1]);
    if (cell) return { key: `${cell.i},${cell.j}` };
  }
  if (!best) return null;
  const { box, n } = best;
  if (PL.tool !== "add") return { box };
  let key = null;
  if (n[2] > 0.5) key = box.key;                                     // its top: on top of its column
  else if (Math.abs(n[0]) > 0.5) key = `${box.i + n[0]},${box.j}`;   // its side: the next column
  else if (box.j === 0 ? n[1] > 0.5 : n[1] < -0.5) key = `${box.i},${1 - box.j}`;   // its back: the other row
  return key ? { key, box } : { box };
}
async function playHover(e) {
  PL.last = e;
  if (!e || !PL.dims || mode !== "playground") { if (PL.ghost.length || PL.hover) { PL.ghost = []; PL.hover = null; playScene(); } return; }
  const tg = playTarget(e), c = playCal(playTok());
  let ghost = [], hover = null;
  if (PL.tool === "add" && tg && tg.key && c && playRoom(tg.key, c)) {
    const [i, j] = tg.key.split(",").map(Number), sig = `${tg.key}|${playTok()}|${playColHeight(tg.key)}`;
    if (PL.ghostSig === sig) return;
    PL.ghostSig = sig;
    ghost = await playBoxItems(c, i, j, playColHeight(tg.key), false, true);
    if (PL.ghostSig !== sig || mode !== "playground") return;
  } else if (PL.tool !== "add" && tg && tg.box) hover = tg.box;
  if (!ghost.length) PL.ghostSig = null;
  if (hover === PL.hover && !ghost.length && !PL.ghost.length) return;
  PL.ghost = ghost; PL.hover = hover; playScene();
  canvas.style.cursor = ghost.length || hover ? "pointer" : "";
}
function playScene() {
  for (const it of PL.items) it.glow = PL.hover && it.box === PL.hover ? (PL.tool === "remove" ? 0.6 : 0.4) : PL.over.has(it.box) ? 0.5 : 0;
  items = PL.items.concat(PL.tileItems, PL.shelfItems, PL.ghost);
  redraw();
}
function playDo(f) {                                   // a change, undoable
  PL.undo.push(playSerial()); if (PL.undo.length > 100) PL.undo.shift();
  f(); PL.ghostSig = null; playBuild(false);
}
function playClick(e) {
  if (!PL.dims) return;
  const tg = playTarget(e); if (!tg) return;
  const c = playCal(playTok());
  if (PL.tool === "add" && tg.key && c) {
    if (!playRoom(tg.key, c)) { status(`A column is at most ${PLAY_MAX_H} full boxes tall here`, 2500); return; }
    playDo(() => { const st = playCol(tg.key).slice(); st.push({ id: playTok(), open: false }); PL.cols.set(tg.key, st); });
  } else if (PL.tool === "remove" && tg.box) {
    playDo(() => { const st = playCol(tg.box.key).slice(); st.splice(tg.box.k, 1); if (st.length) PL.cols.set(tg.box.key, st); else PL.cols.delete(tg.box.key); });
  } else if (PL.tool === "drawer" && tg.box) {
    playDo(() => { const st = playCol(tg.box.key).map(b => ({ ...b })); st[tg.box.k].open = !st[tg.box.k].open; PL.cols.set(tg.box.key, st); });
  }
}
// A box's outline, drawers shut: its module, the rail out of one side and the ribs on top.
function playBoxOutline({ aabb: [a, b], j }) {
  const D = PL.dims, lo = a.slice(), hi = b.slice();
  if (j) lo[0] -= D.rail; else hi[0] += D.rail; hi[2] += D.rib;
  return [lo, hi];
}
// The whole layout's outline, bases and covers included: [lo, hi] or null.
function playOutline() {
  let lo = null, hi = null;
  const grow = (a, b) => { lo = lo ? lo.map((v, k) => Math.min(v, a[k])) : a.slice(); hi = hi ? hi.map((v, k) => Math.max(v, b[k])) : b.slice(); };
  for (const box of PL.boxes) grow(...playBoxOutline(box));
  for (const it of PL.items) if (it.acc) grow(it.m.min.map((v, k) => v + it.off[k]), it.m.max.map((v, k) => v + it.off[k]));
  return lo && [lo, hi];
}
// The shelf (W × D × H, mm): a wire frame from the layout's left, front, bottom corner; boxes past it glow.
function playShelf() {
  const o = playOutline(), S = PL.shelf;
  PL.over = new Set(); PL.shelfItems = [];
  if (PL.shelfMesh) { gl.deleteBuffer(PL.shelfMesh.pos); gl.deleteBuffer(PL.shelfMesh.nrm); PL.shelfMesh = null; }
  if (!S) return;
  const lo = o ? o[0] : [PL.dims.x0, PL.dims.y0, playFloor() + 0.8], hi = lo.map((v, k) => v + S[k]), e = 0.01;
  for (const box of PL.boxes) { const [a, b] = playBoxOutline(box); if (a.some((v, k) => v < lo[k] - e) || b.some((v, k) => v > hi[k] + e)) PL.over.add(box); }
  const v = [], w = 1.5, quad = (p, q, r, s) => v.push(...p, ...q, ...r, ...p, ...r, ...s);
  const beam = (a, b) => {                             // a cuboid from a to b
    const c = (x, y, z) => [x ? b[0] : a[0], y ? b[1] : a[1], z ? b[2] : a[2]];
    quad(c(0,0,0), c(1,0,0), c(1,1,0), c(0,1,0)); quad(c(0,0,1), c(1,0,1), c(1,1,1), c(0,1,1));
    quad(c(0,0,0), c(1,0,0), c(1,0,1), c(0,0,1)); quad(c(0,1,0), c(1,1,0), c(1,1,1), c(0,1,1));
    quad(c(0,0,0), c(0,1,0), c(0,1,1), c(0,0,1)); quad(c(1,0,0), c(1,1,0), c(1,1,1), c(1,0,1));
  };
  for (let a = 0; a < 3; a++) for (const s of [0, 1]) for (const t of [0, 1]) {   // the 12 edges, outside the shelf's inner space
    const [b, c] = [0, 1, 2].filter(k => k !== a), p = lo.slice(), q = hi.slice();
    p[a] = lo[a] - w; q[a] = hi[a] + w;
    for (const [k, u] of [[b, s], [c, t]]) { p[k] = u ? hi[k] : lo[k] - w; q[k] = u ? hi[k] + w : lo[k]; }
    beam(p, q);
  }
  const m = finish(new Float32Array(v));
  PL.shelfMesh = { pos: up(m.v), nrm: up(m.nrm), count: m.v.length / 3, min: m.min, max: m.max };
  PL.shelfItems = [{ m: PL.shelfMesh, off: [0, 0, 0], col: PL.over.size ? [0.85, 0.3, 0.2] : [0.25, 0.55, 0.35], name: "Shelf", tile: true }];
}
// How many boxes of one caliber a shelf takes: columns side by side, levels one on another, one row (two back to back
// in a shelf open at the back: the back row's drawers open to the back).
function playShelfFit(S, c) {
  const D = PL.dims, A = playAcc(), depth = D.y1 - D.y0;
  const cols = Math.max(0, Math.floor((S[0] - (A ? A.cover_t - D.x0 : D.rail)) / D.P + 1e-9));
  const levels = Math.max(0, Math.floor((S[2] - D.rib - (A ? A.base_t : 0)) / c.layer_pitch + 1e-9));
  const rows = S[1] + 1e-9 >= 2 * depth ? 2 : S[1] + 1e-9 >= depth ? 1 : 0;
  return { cols, levels, rows, n: cols * levels * rows, depth };
}
function playPanel() {
  const per = new Map(), nozzle = plan.nozzle, D = PL.dims, accN = new Map();
  let t = 0, pla = 0, petg = 0, strip = 0, pad = 0, silica = 0;
  for (const it of PL.items) if (it.acc) {
    const a = it.acc, e = a["nozzle_" + nozzle] || a, q = accN.get(a.id) || { a, n: 0 }; q.n++; accN.set(a.id, q);
    t += minutes(e.time) || 0; pla += e.g || 0;
  }
  for (const { c, b } of PL.boxes) {
    const p = per.get(b.id) || { c, n: 0, v: b.id.split("~")[1] }; p.n++; per.set(b.id, p);
    for (const r of c.print_parts || []) {
      if (r.once) continue;
      const e = r["nozzle_" + nozzle] || r;
      if (r.mat === "foam") { strip += r.length_mm || 0; pad += r.area_cm2 || 0; continue; }
      t += minutes(e.time) || 0; if (r.mat === "petg") petg += e.g || 0; else pla += e.g || 0;
    }
    silica += c.silica_g || 0;
  }
  const [lo, hi] = playOutline() || [[0, 0, 0], [0, 0, 0]], size = hi.map((v, k) => v - lo[k]), S = PL.shelf, cal = playCal(playTok());
  const fit = S && cal && playShelfFit(S, cal), over = S && size.map((v, k) => v - S[k]);
  const rounds = [...per.values()].reduce((a, p) => a + p.n * p.c.capacity, 0), n = PL.boxes.length;
  const noz = cfg.print && cfg.print.profiles ? `<select id="pl-noz" aria-label="Nozzle">${Object.keys(cfg.print.profiles).map(k => `<option value="${k}"${k === nozzle ? " selected" : ""}>${k} mm nozzle</option>`).join("")}</select>` : "";
  $("play").innerHTML = `<h2><span>Playground · ${esc(PRODUCT.name)} <small style="color:#5b636d;font-weight:400">v${esc(set.version)}</small></span><span class="more"></span></h2>
    <p>Pick a caliber, then click the grid or a box: the new box goes on top of that column, in the next column (a box's side) or behind it, back to back (a box's back). Every box is the .308 box's width and depth; half-height boxes stack two to one full height. The sleeves are tinted by caliber here, to tell them apart.</p>
    ${n ? `<table><tr><th>Caliber</th><th>Boxes</th><th>Rounds</th></tr>
    ${[...per.values()].map(p => `<tr><td><span class="swatch" style="background:${p.c.color}"></span>${esc(p.c.name)} <small style="color:#5b636d">${p.c.module.height === "1" ? "full" : "half"}${p.v ? ", " + esc((variantNames()[p.v] || p.v).toLowerCase()) : ""}</small></td><td>${p.n}</td><td>${p.n * p.c.capacity}</td></tr>`).join("")}
    <tr class="tot"><td>Total</td><td>${n}</td><td>${rounds}</td></tr></table>
    ${accN.size ? `<table style="margin-top:8px"><tr><th>Bases &amp; covers</th><th>Parts</th></tr>${[...accN.values()].map(q => `<tr><td>${esc(q.a.name)}</td><td>${q.n}</td></tr>`).join("")}</table>` : ""}
    <dl><dt>Size</dt><dd>${size.map(v => v.toFixed(1)).join(" × ")} mm (W × D × H)</dd>
      <dt>Print</dt><dd>${hm(t)}, ${g1(pla)} g PLA, ${g1(petg)} g PETG ${noz}</dd>
      ${strip ? `<dt>Foam strip</dt><dd>${(strip / 1000).toFixed(2)} m</dd>` : ""}${pad ? `<dt>Foam pads</dt><dd>${pad.toFixed(0)} cm² of 6.35 mm sheet</dd>` : ""}
      ${silica ? `<dt>Silica gel</dt><dd>${g1(silica)} g, one cassette per box</dd>` : ""}</dl>
    <p style="font-size:12px;margin-top:8px">Slicer estimates per box (sleeve, drawer, front, cassette and lid)${accN.size ? " and per base and cover" : ""}, one after another; the fit test and seal cup not included. Boxes join side by side by the dovetail at their foot.</p>`
    : `<p><b>No boxes yet.</b> Click a grey tile.</p>`}
    <div class="shelf"><b>Shelf</b> <small style="color:#5b636d">inside, mm</small><br>
      ${["W", "D", "H"].map((k, i) => `<input type="number" min="0" step="1" id="pl-s${i}" aria-label="Shelf ${["width", "depth", "height"][i]}, mm" placeholder="${k}" value="${S ? S[i] : ""}">`).join(" × ")}
      ${S ? `<button id="pl-snone" title="No shelf">✕</button>` : ""}
      ${S && n ? `<p style="margin:6px 0 0">${over.every(v => v <= 0.005) ? `<b style="color:#2d7a47">The layout fits</b>: ${size.map((v, k) => (S[k] - v).toFixed(1)).join(" / ")} mm to spare (W / D / H)`
        : `<b style="color:#b8402a">Too big</b> by ${over.map((v, k) => v > 0.005 ? `${v.toFixed(1)} mm in ${["width", "depth", "height"][k]}` : "").filter(Boolean).join(", ")}; ${PL.over.size} box${PL.over.size === 1 ? "" : "es"} past it glow`}.
        Leave room in front to pull the drawers out.</p>` : ""}
      ${fit ? `<p style="margin:6px 0 0">${esc(cal.name)} only: ${fit.cols} across × ${fit.levels} high${fit.rows === 2 ? " × 2 back to back" : ""} = <b>${fit.n} boxes</b>, ${fit.n * cal.capacity} rounds${fit.rows === 2 ? " (the back row opens to the back: a shelf open at the back)" : fit.rows ? "" : ` (a box needs ${fit.depth.toFixed(1)} mm of depth)`}${playAcc() ? ", with bases and covers" : ""}.</p>` : ""}
    </div>`;
  if ($("pl-noz")) $("pl-noz").onchange = ev => { plan.nozzle = ev.target.value; playPanel(); };
  const shelfIn = () => {
    const v = [0, 1, 2].map(i => parseFloat($("pl-s" + i).value));
    PL.shelf = v.every(x => x > 0) ? v.map(x => Math.round(x * 10) / 10) : null;
    if (!PL.shelf && v.some(x => x > 0)) return;      // half typed in
    playShelf(); playScene(); playPanel(); playHash();
  };
  for (const i of [0, 1, 2]) $("pl-s" + i).onchange = shelfIn;
  if ($("pl-snone")) $("pl-snone").onclick = () => { PL.shelf = null; playShelf(); playScene(); playPanel(); playHash(); };
}
$("play").addEventListener("click", e => { if (phone() && e.target.closest("h2")) $("play").classList.toggle("shut"); });
function playCals() {
  $("pcals").replaceChildren(...set.calibers.map(c => {
    const b = document.createElement("button"); b.className = "cal"; b.style.setProperty("--c", c.color); b.dataset.id = c.id;
    b.textContent = c.label || c.name; b.title = `${c.name}: ${c.capacity} rounds, ${c.module.height === "1" ? "full" : "half"} height`;
    b.setAttribute("aria-pressed", c.id === PL.cal);
    b.onclick = () => { PL.cal = c.id; playTool("add"); playCals(); playHash(); };
    return b;
  }));
}
function playTool(t) {
  PL.tool = t; PL.ghostSig = null;
  for (const b of $("ptools").children) b.setAttribute("aria-pressed", b.dataset.tool === t);
  playHover(PL.last);
}
for (const b of $("ptools").children) b.onclick = () => playTool(b.dataset.tool);
$("pvariant").onchange = () => { PL.variant = $("pvariant").value; PL.ghostSig = null; playHash(); playHover(PL.last); };
$("prounds").onchange = () => { PL.rounds = $("prounds").checked; playBuild(false); };
$("pacc").onchange = () => { PL.acc = $("pacc").checked; playBuild(false); };
$("pundo").onclick = () => { if (!PL.undo.length) return; PL.cols = playParse(PL.undo.pop()); PL.ghostSig = null; playBuild(false); };
$("pclear").onclick = () => { if (PL.cols.size) playDo(() => PL.cols.clear()); };
$("pfit").onclick = () => frameAll(false);
addEventListener("keydown", e => {
  if (mode === "playground" && (e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z" && !/INPUT|SELECT|TEXTAREA/.test(e.target.tagName)) { e.preventDefault(); $("pundo").click(); }
});
function playEnter(hash, restored) {
  const parts = (hash ? splitHash(hash).rest : "").replace(/^#/, "").split("/");
  if (parts[0] === "playground" || !restored) {
    if (PL.product !== PRODUCT.id) { PL.dims = null; PL.undo = []; PL.product = PRODUCT.id; }
    const layout = parts[0] === "playground" ? parts[1] : undefined, fl = (parts[2] || "").split(",");
    PL.cols = playParse(layout === undefined || layout === "" ? (cfg.playground || {}).default || "" : layout === "-" ? "" : layout);   // config.json "playground": {"default": layout}
    PL.rounds = fl.includes("r"); PL.acc = fl.includes("a");
    const sf = fl.find(f => f.startsWith("s:")), sv = sf && sf.slice(2).split("x").map(Number);
    PL.shelf = sv && sv.length === 3 && sv.every(x => x > 0) ? sv : null;
    const cf = fl.find(f => f.startsWith("c:")), want = cf && cf.slice(2);
    PL.cal = playCal(want) ? want : PL.cal && playCal(PL.cal) ? PL.cal : set.calibers[0].id;
    const vf = fl.find(f => f.startsWith("v:"));
    PL.variant = vf ? vf.slice(2) : currentVariant();
  }
  // the drawers new boxes get: the product's variants (the main view's menu)
  $("pvariant").replaceChildren(...[...$("variant").options].map(o => new Option(o.text, o.value)));
  if (![...$("pvariant").options].some(o => o.value === PL.variant)) PL.variant = "insert";
  $("pvariant").value = PL.variant; $("pvariant").hidden = $("pvariant").options.length < 2;
  $("prounds").checked = PL.rounds; $("pacc").checked = PL.acc; $("paccl").hidden = !set.accessories;
  playCals(); playTool(PL.tool);
  $("play").classList.toggle("shut", phone());
  playBuild(!restored);
}
