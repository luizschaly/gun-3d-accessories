"use strict";
// The playground: building walls with the slider boxes.
// Build with the boxes of a modular product (every caliber's c.module: the same width and depth, a full or half height):
// columns on a grid, one box on top of the other. Row 0 faces the front (-y); row 1 stands behind it turned round, back to
// back. A column is a list of boxes from the bottom up: taking one away brings the ones above it down.
// Address: #<product>/playground/<i>,<j>=<caliber>+<caliber>~foam*;.../<flags>: "~<variant>" a box with that drawer, "*" an
// open drawer ("*40": 40 mm out); flags: "r" rounds, "c:<caliber>", "v:<variant>" (the next box's drawer), "nobase" no bases,
// "s:<W>x<D>x<H>" a shelf (mm), "stress" or "on:<board><mm>" the stress, on a table or on a board this thick (shelf.js),
// "list" the side panel open at the print list (prints.js).
const PL = { cols: new Map(), tab: "play", tool: "add", cal: null, variant: "insert", rounds: false, acc: true, shelf: null, over: new Set(), shelfItems: [], undo: [], items: [], tileItems: [], ghost: [], hover: null, boxes: [], cells: [], token: 0, dims: null, last: null };
const playItems = () => PL.items.concat(SH.items.length ? SH.items : PL.tileItems, PL.shelfItems);
const WDH = ["width", "depth", "height"];
const PLAY_MAX_H = 4;                                  // full module heights in one column
const playTravel = () => travel(set.calibers[0]);      // how far a drawer comes out: b.open is where it is, mm
const playOK = () => !!(set && set.calibers.length && set.calibers.every(c => c.module && c.row_pitch && c.layer_pitch && c.open));
// A box's caliber, expanded for its drawer: tok is "<caliber>" or "<caliber>~<variant>".
const playCal = tok => { const [id, v = "insert"] = String(tok || "").split("~"), c = set && versionSet(v).calibers.find(c => c.id === id); return c; };
const playTok = () => PL.cal + (PL.variant && PL.variant !== "insert" ? "~" + PL.variant : "");   // the next box
const playRoom = (key, c) => playColHeight(key) + c.layer_pitch <= PLAY_MAX_H * Math.max(...set.calibers.map(x => x.layer_pitch)) + 0.01;
function playSerial() {
  return [...PL.cols].filter(([, st]) => st.length).map(([k, st]) => k + "=" + st.map(b => b.id + (b.open ? "*" + (b.open < playTravel() - 0.5 ? Math.round(b.open) : "") : "")).join("+")).join(";");
}
function playParse(str) {
  const cols = new Map();
  for (const part of (str || "").split(";")) {
    const m = /^(-?\d+),([01])=(.+)$/.exec(part.trim()); if (!m) continue;
    const st = m[3].split("+").map(t => /^([^*]*)(\*(\d*))?$/.exec(t)).filter(Boolean).map(([, id, open, mm]) => ({ id, open: open ? Math.min(playTravel(), +mm || Infinity) : 0 })).filter(b => playCal(b.id));
    if (st.length) cols.set(`${+m[1]},${m[2]}`, st);
  }
  return cols;
}
function playHash() {
  const fl = [PL.tab === "prints" && "list", PL.rounds && "r", !PL.acc && set.accessories && "nobase", PL.shelf && "s:" + PL.shelf.join("x"), shelfFlag(), PL.cal && "c:" + PL.cal, PL.variant !== "insert" && "v:" + PL.variant, ...editFlags()].filter(Boolean).join(",");
  setAddress(withProduct(["playground", playSerial() || "-"].concat(fl ? [fl] : []).join("/")));
}
// The box's size from its sleeve and front (drawer shut), in the drawer's frame: the module's left side x0 (the channel
// block's face), front y0, back y1, the sleeve's floor below the drawer (fl). Row 1 turns round about (x0 + P/2, y1).
async function playDims() {
  const c = set.calibers[0], P = c.row_pitch;
  const sl = c.parts.find(p => p.stand), fr = c.parts.find(p => /front/i.test(p.name) && p.with_drawer);
  const [ms, mf] = await Promise.all([mesh(sl.file, sl), fr ? mesh(fr.file, fr) : null]);
  const [lo, hi] = ms.home, y0 = Math.min(lo[1] + sl.at[1], mf ? mf.home[0][1] + fr.at[1] : Infinity), y1 = hi[1] + sl.at[1], x0 = lo[0] + sl.at[0];
  return { P, x0, y0, y1, fl: -sl.at[2], wx: x0 + P / 2, wy: y1, rail: Math.max(0, hi[0] + sl.at[0] - (x0 + P)), rib: c.stack_extra || 0 };
}
// Where a part at a (in a box's frame) goes in column i, row j: its turn for mesh(), and its place when moved by dm
const playAt = (i, j, a) => ({ turn: j ? [PL.dims.wx - a[0], PL.dims.wy - a[1]] : null,
  off: (z, dm = NOWHERE) => [i * PL.dims.P + a[0] + (j ? -dm[0] : dm[0]), a[1] + (j ? -dm[1] : dm[1]), z + a[2] + dm[2]] });
// The items of one box at column i, row j, its drawer's z; ghost: the sleeve and front only, see-through.
async function playBoxItems(c, i, j, z, open, ghost) {
  const parts = [{ file: c.files.insert, color: c.color, with_drawer: true, name: "Drawer" }, ...c.parts].filter(p => ghost ? p.stand || /front/i.test(p.name) : !SH.on || !/deck|pad|strip/i.test(p.name));
  const own = hex(c.color), dm = c.open.map(v => v / travel(c) * open);
  const out = await Promise.all(parts.map(async p => {
    const at = playAt(i, j, p.at || NOWHERE), col = hex(p.color || c.color);
    return { m: await mesh(p.file, { flip: p.flip, stand: p.stand, turn: at.turn }), off: at.off(z, p.with_drawer ? dm : NOWHERE), name: p.name, slides: p.with_drawer, alpha: ghost ? 0.38 : 1, ghost,
      col: SH.on && !ghost ? SLATE : !p.stand ? col : ghost ? own : col.map((v, a) => v * 0.45 + own[a] * 0.55) };              // the sleeve, tinted by caliber
  }));
  if ((PL.rounds || SH.on) && !ghost && c.holes && c.cartridge) { const at = playAt(i, j, NOWHERE); out.push(...roundsAt(c, c.holes.length, at.off(z, dm), { slides: true }, at.turn).map(it => SH.on ? veil(it, 0.5) : it)); }
  return out;
}
const playCol = key => PL.cols.get(key) || [];
const playAcc = () => PL.acc && set.accessories ? set.accessories : null;
const playFloor = () => -PL.dims.fl - (playAcc() ? playAcc().base_t : 0) - 0.8;      // the grid, under the stack bases
// The accessories of a box: the key that locks it to what is under it; the base, under a column's bottom box.
function playAccFor(box) {
  const A = playAcc();
  return A ? A.items.filter(a => a.id === "key" || box.k === 0) : [];
}
const playAccItems = (box, list) => Promise.all(list.map(async a => {
  const at = playAt(box.i, box.j, a.at);
  return { m: await mesh(a.view, { turn: at.turn }), off: at.off(box.z), col: hex(a.color), name: a.name, box, acc: a };
}));
const playColHeight = key => playCol(key).reduce((a, b) => a + playCal(b.id).layer_pitch, 0);
// A box's module (drawer shut), world coordinates: [lo, hi]
function playAABB(i, j, z, c) {
  const D = PL.dims, x = i * D.P + D.x0, zb = z - D.fl, depth = D.y1 - D.y0;
  return [[x, j ? D.y1 : D.y0, zb], [x + D.P, j ? D.y1 + depth : D.y1, zb + c.layer_pitch]];
}
// The grid tiles: under every column and one further out on each side, both rows.
function playTiles() {
  const is = [...PL.cols.keys()].filter(k => playCol(k).length).map(parseFloat), lo = is.length ? Math.min(...is) - 1 : -1, hi = is.length ? Math.max(...is) + 1 : 2;
  const cells = [], v = [], z = playFloor(), e = 4;
  for (let i = lo; i <= hi; i++) for (const j of [0, 1]) {
    const [a, b] = playAABB(i, j, PL.dims.fl, set.calibers[0]), x0 = a[0] + e, x1 = b[0] - e, y0 = a[1] + e, y1 = b[1] - e;
    cells.push({ i, j, lo: a, hi: b });
    v.push(x0, y0, z, x1, y0, z, x1, y1, z, x0, y0, z, x1, y1, z, x0, y1, z);
  }
  PL.cells = cells;
  PL.tileItems = playSolid(PL.tileItems, v, [0.29, 0.325, 0.315], "Grid");
}
function playSolid(old, v, col, name) {                // a drawn aid (the grid, the shelf) from its triangles, in place of the old one
  if (old.length) release(old[0].m);
  return v.length ? [{ m: finish(new Float32Array(v)), off: NOWHERE, col, name, tile: true }] : [];
}
async function playBuild(reframe) {
  const t = ++PL.token;
  if (!PL.dims) {
    let dims; try { dims = await playDims(); } catch (err) { if (t === PL.token && mode === "playground") loadFailed(err, () => playBuild(reframe)); return; }
    if (t !== PL.token || mode !== "playground") return; PL.dims = dims;
  }
  const jobs = [], boxes = [];
  for (const [key, st] of PL.cols) {
    const [i, j] = key.split(",").map(Number); let z = 0;
    st.forEach((b, k) => { const c = playCal(b.id), box = { b, c, i, j, k, key, z, aabb: playAABB(i, j, z, c) }; boxes.push(box);
      jobs.push(playBoxItems(c, i, j, z, b.open, false).then(list => { list.forEach(it => it.box = box); return list; })); z += c.layer_pitch; });
  }
  for (const box of boxes) jobs.push(playAccItems(box, playAccFor(box)));
  const slow = setTimeout(() => t === PL.token && mode === "playground" && status("Loading the boxes…"), 250);
  let lists;
  try { lists = await Promise.all(jobs); } catch (err) { if (t === PL.token && mode === "playground") loadFailed(err, () => playBuild(reframe)); return; } finally { clearTimeout(slow); }
  if (t !== PL.token || mode !== "playground") return;
  status("");
  for (const it of PL.items) feltDrop(it);
  if (!SH.on) shelfDrop();
  PL.boxes = boxes; PL.items = lists.flat(); playTiles(); playShelf();
  PL.hover = null; PL.ghost = [];
  playScene();
  playPanel(); playHash();
  if (reframe) frameAll(false); else relayout();
  if (PL.last) playHover(PL.last);
  shelfSoon();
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
  if (!PL.dims || !cam.free) return null;              // the wall isn't there yet
  const ray = rayAt(e); let best = null;
  for (const box of PL.boxes) {
    const h = hitAABB(ray, ...box.aabb), d = box.b.open && hitAABB(ray, ...playDrawerBox(box));      // the box, or its drawer standing out of it
    if (h && (!best || h.t < best.t)) best = { ...h, box };
    if (d && (!best || d.t < best.t)) best = { ...d, box, drawer: true };
  }
  if (!best && ray.d[2] < -1e-6) {                     // the grid
    const z = playFloor(), t = (z - ray.o[2]) / ray.d[2], p = ray.o.map((o, a) => o + t * ray.d[a]);
    const cell = PL.cells.find(c => p[0] >= c.lo[0] && p[0] <= c.hi[0] && p[1] >= c.lo[1] && p[1] <= c.hi[1]);
    if (cell) return { key: `${cell.i},${cell.j}` };
  }
  if (!best) return null;
  const { box, n } = best, front = best.drawer || (box.j ? n[1] > 0.5 : n[1] < -0.5), p = ray.o.map((v, a) => v + best.t * ray.d[a]);
  if (PL.tool !== "add" || best.drawer) return { box, front, p };
  let key = null;
  if (n[2] > 0.5) key = box.key;                                     // its top: on top of its column
  else if (Math.abs(n[0]) > 0.5) key = `${box.i + n[0]},${box.j}`;   // its side: the next column
  else if (box.j === 0 ? n[1] > 0.5 : n[1] < -0.5) key = `${box.i},${1 - box.j}`;   // its back: the other row
  return key ? { key, box } : { box, front, p };
}
const playDrawerBox = ({ aabb: [a, b], b: { open }, j }) => j ? [[a[0], b[1], a[2]], [b[0], b[1] + open, b[2]]] : [[a[0], a[1] - open, a[2]], [b[0], a[1], b[2]]];
function playSlide(box, mm) {                          // its drawer, so far out
  const by = (mm - box.b.open) * (box.j ? 1 : -1); box.b.open = mm; for (const it of PL.items) if (it.box === box && it.slides) it.off = add(it.off, [0, by, 0]);
  redraw();
}
function playDrawerAt(e) {                             // the drawer under the pointer, to be pulled (parts.js drawerPull)
  const tg = playTarget(e); if (!tg || !tg.front) return null;
  const { box } = tg, a = [0, box.j ? 1 : -1, 0], was = playSerial();
  return { p: tg.p, a, full: playTravel(), x: e.clientX, y: e.clientY, mm: box.b.open,
    start() { PL.undo.push(was); playHover(null); },
    set(mm) { playSlide(box, mm); shelfSoon(); }, done: playHash };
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
  canvas.style.cursor = ghost.length || hover ? "pointer" : tg && tg.front ? "grab" : "";
  if (hover === PL.hover && !ghost.length && !PL.ghost.length) return;
  PL.ghost = ghost; PL.hover = hover; playScene();
}
function playScene() {
  for (const it of PL.items) it.glow = PL.hover && it.box === PL.hover ? 0.6 : PL.over.has(it.box) ? 0.5 : 0;
  items = playItems().concat(PL.ghost);
  redraw();
}
function playDo(f) {                                   // a change, undoable
  PL.undo.push(playSerial()); if (PL.undo.length > 100) PL.undo.shift();
  f(); PL.ghostSig = null; playBuild(false);
}
function playClick(e) {
  if (!PL.dims) return;
  const tg = playTarget(e); if (!tg) return;
  if (PL.tool === "add") {
    const c = playCal(playTok()); if (!tg.key || !c) return;
    if (!playRoom(tg.key, c)) { status(`A column is at most ${PLAY_MAX_H} full boxes tall here`, 2500); return; }
    playDo(() => PL.cols.set(tg.key, [...playCol(tg.key), { id: playTok(), open: 0 }]));
  } else if (tg.box) playDo(() => {
    const { key, k } = tg.box, st = playCol(key);
    st.splice(k, 1); if (!st.length) PL.cols.delete(key);
  });
}
// A box's outline, drawers shut: its module, the rail out of one side and the ribs on top.
function playBoxOutline({ aabb: [a, b], j }) {
  const D = PL.dims, lo = a.slice(), hi = b.slice();
  if (j) lo[0] -= D.rail; else hi[0] += D.rail; hi[2] += D.rib;
  return [lo, hi];
}
// The whole layout's outline, bases included: [lo, hi] or null.
const playOutline = () => around(PL.boxes.map(playBoxOutline).concat(PL.items.filter(it => it.acc).map(it => boxOf(it))));
// The shelf (W × D × H, mm): a wire frame from the layout's left, front, bottom corner; boxes past it glow.
function playShelf() {
  const o = playOutline(), S = PL.shelf, v = [];
  PL.over = new Set();
  if (!S) { PL.shelfItems = playSolid(PL.shelfItems, v); return; }
  const lo = o ? o[0] : [PL.dims.x0, PL.dims.y0, playFloor() + 0.8], hi = lo.map((v, k) => v + S[k]), e = 0.01;
  for (const box of PL.boxes) { const [a, b] = playBoxOutline(box); if (a.some((v, k) => v < lo[k] - e) || b.some((v, k) => v > hi[k] + e)) PL.over.add(box); }
  const w = 1.5, beam = (...ab) => {                   // a cuboid from a to b: two faces across each axis
    for (let a = 0; a < 3; a++) for (const s of [0, 1]) for (const [p, q] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]) {
      const at = [p, q]; at.splice(a, 0, s); v.push(...at.map((t, k) => ab[t][k]));
    }
  };
  for (let a = 0; a < 3; a++) for (const s of [0, 1]) for (const t of [0, 1]) {   // the 12 edges, outside the shelf's inner space
    const [b, c] = [0, 1, 2].filter(k => k !== a), p = lo.slice(), q = hi.slice();
    p[a] = lo[a] - w; q[a] = hi[a] + w;
    for (const [k, u] of [[b, s], [c, t]]) { p[k] = u ? hi[k] : lo[k] - w; q[k] = u ? hi[k] + w : lo[k]; }
    beam(p, q);
  }
  PL.shelfItems = playSolid(PL.shelfItems, v, PL.over.size ? [0.85, 0.3, 0.2] : [0.25, 0.55, 0.35], "Shelf");
}
// How many boxes of one caliber a shelf takes: columns side by side, levels one on another, one row (two back to back
// in a shelf open at the back: the back row's drawers open to the back).
function playShelfFit(S, c) {
  const D = PL.dims, A = playAcc(), depth = D.y1 - D.y0;
  const cols = Math.max(0, Math.floor((S[0] - D.rail) / D.P + 1e-9));
  const levels = Math.max(0, Math.floor((S[2] - D.rib - (A ? A.base_t : 0)) / c.layer_pitch + 1e-9));
  const deep = depth + ((A && A.toe) || 0), rows = S[1] + 1e-9 >= 2 * deep ? 2 : S[1] + 1e-9 >= deep ? 1 : 0;   // the bases' toes stand in front
  return { cols, levels, rows, n: cols * levels * rows, depth: deep };
}
function playPanel() {                                 // the side panel: the wall, or its print list
  const n = PL.boxes.length, rounds = PL.boxes.reduce((a, { c }) => a + c.capacity, 0); grab(plural(n, "box", "boxes"), plural(rounds, "round"));
  for (const b of $("tabs").children) press(b, b.dataset.tab === PL.tab); for (const p of ["play", "prints"]) $(p).hidden = p !== PL.tab;
  if (PL.tab === "prints") { printList(); return; }
  const per = new Map(), accN = new Map(), { sum } = wallPrints(); let strip = 0, pad = 0, silica = 0;
  const count = (map, id, v) => { map.set(id, map.get(id) || { ...v, n: 0 }); map.get(id).n++; };
  for (const { acc } of PL.items) if (acc) count(accN, acc.id, acc);
  for (const { c, b } of PL.boxes) {
    count(per, b.id, { c, v: b.id.split("~")[1] }); silica += c.silica_g || 0;
    for (const r of c.print_parts) if (r.mat === "foam") { strip += r.length_mm || 0; pad += r.area_cm2 || 0; }
  }
  const o = playOutline(), size = o ? sub(o[1], o[0]) : NOWHERE, S = PL.shelf, cal = playCal(playTok());
  const fit = S && cal && playShelfFit(S, cal), over = S && sub(size, S), row = (name, more, ...td) => `<tr><th scope="row">${name}<small>${esc(more)}</small></th><td>${td.join("</td><td>")}</td></tr>`;
  const height = c => c.module.height === "1" ? "Full height" : "Half height", verdict = (ok, html) => `<p class="verdict ${ok ? "ok" : "no"}">${icon(ok ? "check" : "alert")}<span>${html}</span></p>`;
  fill($("play"), `${SH.on && n ? shelfPanel() : ""}
    ${n ? `<p class="lead">Holds ${plural(rounds, "round")}. Printing it takes ${hm(sum.t)} and ${g1(printed(sum))} g of filament.</p>` + `
    <table class="parts"><thead><tr><th>Caliber</th><th>Boxes</th><th>Rounds</th></tr></thead><tbody>
    ${[...per.values()].map(p => row(swatch(p.c.color) + esc(p.c.name), height(p.c) + (p.v ? ", " + (variantNames()[p.v] || p.v).toLowerCase() : ""), p.n, p.n * p.c.capacity)).join("")}</tbody></table>`
    : `<p class="soft">No boxes yet. Pick a caliber, then a tile on the grid. The next box goes on top of a box, beside it or behind it, wherever you pick it.</p>`}
    <div>${nozzleMenu("pl-noz")}${n ? facts([
      ["Size", `${size.map(v => v.toFixed(1)).join(" × ")} mm`],
      ["Filament", `${g1(sum.PLA)} g of PLA<br>${g1(sum.PETG)} g of PETG<br>${sum.TPU.toFixed(1)} g of TPU`],
      ["Bases, keys", [...accN.values()].map(a => `${a.n} × ${esc(a.name)}`).join("<br>")],
      ["Sponge strip", strip && `${(strip / 1000).toFixed(2)} m`],
      ["Foam pads", pad && `${pad.toFixed(0)} cm² of 6.35 mm sheet`],
      ["Silica gel", silica && `${g1(silica)} g, one cassette per box`],
    ], false) : ""}</div>
    <h3>Shelf inside, mm</h3>
    <div class="wdh">${WDH.map((k, i) => `<label class="input"><span>${k[0].toUpperCase()}</span><input type="number" min="0" step="1" id="pl-s${i}" inputmode="decimal" aria-label="Shelf ${k}, mm" value="${S ? S[i] : ""}"></label>`).join("")}</div>
    ${S && n ? (over.every(v => v <= 0.005) ? verdict(true, `<b>The wall fits.</b> <span class="soft">${over.map((v, k) => `${(-v).toFixed(1)} mm to spare in ${WDH[k]}`).join(", ")}. Leave room in front to pull the drawers out.</span>`)
      : verdict(false, `<b>Too big by ${over.map((v, k) => v > 0.005 ? `${v.toFixed(1)} mm in ${WDH[k]}` : "").filter(Boolean).join(", ")}.</b> <span class="soft">${plural(PL.over.size, "box", "boxes")} past it glow${PL.over.size === 1 ? "s" : ""}.</span>`)) : ""}
    ${fit ? `<p class="soft">It takes <b class="num">${fit.n}</b> ${esc(cal.name)} boxes (${fit.n * cal.capacity} rounds): ${fit.cols} across, ${fit.levels} high${fit.rows === 2 ? ", 2 back to back in a shelf that opens at the back" : ""}${fit.rows ? "" : `; a box needs ${fit.depth.toFixed(1)} mm of depth`}${playAcc() ? ", with bases" : ""}.</p>` : ""}
    ${S ? `<button class="btn" id="pl-snone">Remove the shelf</button>` : ""}
    <p class="note">The times are the slicer’s, one print after another, without the test pieces: the print list has them all. Sleeves are tinted by caliber here to tell them apart.</p>`);
  if ($("pl-noz")) $("pl-noz").onchange = ev => { plan.nozzle = ev.target.value; playPanel(); };
  const setShelf = shelf => { PL.shelf = shelf; playShelf(); playScene(); playPanel(); playHash(); SH.big = 0; shelfSoon(); };
  const shelfIn = () => {
    const v = [0, 1, 2].map(i => parseFloat($("pl-s" + i).value)), all = v.every(x => x > 0);
    if (all || !v.some(x => x > 0)) setShelf(all ? v.map(x => Math.round(x * 10) / 10) : null);       // else half typed in
  };
  for (const i of [0, 1, 2]) $("pl-s" + i).onchange = shelfIn;
  if (SH.on && n) shelfHook();
  if ($("pl-snone")) $("pl-snone").onclick = () => setShelf(null);
}
function playTab(tab) { PL.tab = tab; playPanel(); playHash(); }
function playCals() {
  $("pcals").replaceChildren(...set.calibers.map(c => calButton(c, `${c.name}: ${c.capacity} rounds, ${c.module.height === "1" ? "full" : "half"} height`, () => { PL.cal = c.id; playTool("add"); playPick(); playHash(); if (PL.shelf) playPanel(); })));
  $("pcals").classList.remove("ready");
  playPick();
}
function playPick() {                                 // the picked caliber: its cartridge, and the interface in its colour
  for (const b of $("pcals").children) press(b, b.dataset.id === PL.cal);
  tint(playCal(PL.cal).color); glide();
}
function playTool(t) {
  PL.tool = t; PL.ghostSig = null;
  for (const b of $("ptools").children) press(b, b.dataset.tool === t);
  glide();
  playHover(PL.last);
}
for (const b of $("ptools").children) b.onclick = () => playTool(b.dataset.tool);
$("pvariant").onchange = () => { PL.variant = $("pvariant").value; PL.ghostSig = null; playHash(); playHover(PL.last); };
$("prounds").onchange = () => { PL.rounds = $("prounds").checked; playBuild(false); };
$("pacc").onchange = () => { PL.acc = $("pacc").checked; playBuild(false); };
$("pundo").onclick = () => { if (!PL.undo.length) return; PL.cols = playParse(PL.undo.pop()); PL.ghostSig = null; playBuild(false); };
$("pclear").onclick = () => { if (PL.cols.size) playDo(() => PL.cols.clear()); };
canvas.addEventListener("pointermove", e => { if (mode === "playground" && !MS.on && !ptrs.size && e.pointerType === "mouse") { playHover(e); if (SH.on) shelfHover(e); } });
canvas.addEventListener("pointerleave", () => { if (mode === "playground") playHover(null); });
addEventListener("keydown", e => {
  if (mode === "playground" && (e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z" && !/INPUT|SELECT|TEXTAREA/.test(e.target.tagName)) { e.preventDefault(); $("pundo").click(); }
});
function playEnter(hash, restored) {
  const parts = (hash ? splitHash(hash).rest : "").replace(/^#/, "").split("/");
  if (parts[0] === "playground" || !restored) {
    if (PL.product !== PRODUCT.id) { Object.assign(PL, { dims: null, undo: [], items: [], boxes: [], cells: [], product: PRODUCT.id }); }
    const layout = parts[0] === "playground" ? parts[1] : undefined, fl = (parts[2] || "").split(",");
    PL.cols = playParse(layout === undefined || layout === "" ? (cfg.playground || {}).default || "" : layout === "-" ? "" : layout);   // config.json "playground": {"default": layout}
    const flag = k => (fl.find(f => f.startsWith(k + ":")) || "").slice(k.length + 1), shelf = flag("s").split("x").map(Number), want = flag("c");
    PL.rounds = fl.includes("r"); PL.acc = !fl.includes("nobase"); PL.tab = fl.includes("list") ? "prints" : "play";
    PL.shelf = shelf.length === 3 && shelf.every(x => x > 0) ? shelf : null;
    PL.cal = playCal(want) ? want : PL.cal && playCal(PL.cal) ? PL.cal : set.calibers[0].id;
    PL.variant = flag("v") || currentVariant(); shelfRead(flag("on"), fl.includes("stress")); if (SH.on) ST.limit = fl.includes("limit");
  }
  // the drawers new boxes get: the product's variants (the main view's menu)
  $("pvariant").replaceChildren(...[...$("variant").options].map(o => o.cloneNode(true)));
  if (![...$("pvariant").options].some(o => o.value === PL.variant)) PL.variant = "insert";
  $("pvariant").value = PL.variant; $("pvariant").hidden = $("pvariant").options.length < 2;
  $("prounds").checked = PL.rounds; $("pacc").checked = PL.acc; $("paccl").hidden = !set.accessories;
  playCals(); playTool(PL.tool); sync();
  playBuild(!restored);
}
