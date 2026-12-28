"use strict";
// The playground: building a wall of frames.
// Every frame is as wide, deep and high as the others; one takes two small drawers or a tall one (the calibers' "drawers"), of any calibers. They stand in columns on a grid, a frame
// on top of a frame. Row 0 faces the front (-y); row 1 stands behind it turned round, back to back. A column is a list of frames from the bottom up: taking one away brings the ones above it down.
// Address: #<product>/playground/<i>,<j>=<frame>+<frame>;…/<flags>; a frame is "<drawer>&<drawer>", the lower one first, or "<drawer>"; a drawer is "<caliber>", then "~<variant>", then "*" when it is
// open ("*40": 40 mm out). flags: "r" rounds, "c:<caliber>", "v:<variant>" (the next drawer's), "nobase" no bases, "covers", "s:<W>x<D>x<H>" a shelf (mm), "stress" or "on:<board><mm>" the
// stress, on a table or on a board this thick (shelf.js), "list" the card open at the print list (prints.js). A small caliber that stands alone there was a box of its own once (v11): playParse()
//
// cols: "<i>,<j>" -> its frames, {drawers: [{id: "<caliber>[~<variant>]", open: mm}]}. boxes: what is drawn of them, one for each frame: {frame, i, j, k, key, z, aabb, outline, drawers: [{d, c, n, head}]},
// d the frame's own drawer, c its caliber, n 0 the lower one, head where its head is while shut. joins: what holds them together and covers them (playJoins). mark: where the keyboard is
const PL = { cols: new Map(), tool: "add", cal: null, variant: "insert", rounds: false, acc: true, covers: false, shelf: null, over: new Set(), shelfItems: [], undo: [], items: [], tileItems: [], markItems: [], ghost: [], hover: null, mark: null, boxes: [], joins: [], bare: 0, cells: [], token: 0, built: 0, dims: null, last: null };
const playItems = () => PL.items.concat(SH.items.length ? SH.items : PL.tileItems.concat(PL.markItems), PL.shelfItems);
const WDH = ["width", "depth", "height"];
const PLAY_HIGH = 8, PLAY_WIDE = 40;                   // how many frames in a column, and columns to either side: more than anyone builds, and still drawn
const playTravel = () => travel(set.calibers[0]);      // how far a drawer comes out: d.open is where it is, mm
const playOK = () => !!(set && set.accessories && set.calibers.length && set.calibers.every(c => c.drawers && c.size && c.row_pitch && c.layer_pitch && c.open));
// A drawer's caliber, expanded for its variant: tok is "<caliber>" or "<caliber>~<variant>" (one the product doesn't have: the standard one)
const playCal = tok => { const [id, v = "insert"] = String(tok || "").split("~"); return set && versionSet(Object.hasOwn(variantNames(), v) ? v : "insert").calibers.find(c => c.id === id); };
const playTok = () => PL.cal + (PL.variant && PL.variant !== "insert" ? "~" + PL.variant : "");   // the next drawer
const calShort = c => c.label.replace(/WIN$/, "Win").replace(/MM$/, "mm"), drawersIn = tok => drawersOf(playCal(tok)).length;
const playFrame = tok => ({ drawers: Array.from({ length: drawersIn(tok) }, () => ({ id: tok, open: 0 })) });
const playCol = key => PL.cols.get(key) || [], playRoom = key => playCol(key).length < PLAY_HIGH;
const playOut = mm => Math.round(mm) ? "*" + (mm < playTravel() - 0.5 ? Math.round(mm) : "") : "";      // hardly open is shut: "*" alone is all the way out
const playSerial = () => [...PL.cols].filter(([, st]) => st.length).map(([k, st]) => k + "=" + st.map(f => f.drawers.map(d => d.id + playOut(d.open)).join("&")).join("+")).join(";");
// The wall an address has, {cols, old}. It keeps what it can read. old: it was made of v11's boxes, a small one for each drawer: such a one shares a frame with the next small one over it in its column, and
// the last without a mate gets a second drawer of its own caliber, shut
function playParse(str) {
  const cols = new Map(); let old = false;
  const drawer = t => { const [, tok, , mm] = /^([^*]*)(\*(\d*))?/.exec(t.trim()), [id, v] = tok.split("~"), known = v && v !== "insert" && Object.hasOwn(variantNames(), v) ? id + "~" + v : id; return playCal(known) && { id: known, open: mm === "" ? playTravel() : Math.min(playTravel(), +(mm || 0)) }; };
  for (const part of (str || "").split(";")) {
    const m = /^\s*(-?\d+),([01])=(.+)$/.exec(part); if (!m || Math.abs(+m[1]) > PLAY_WIDE) continue;
    const st = []; let alone = null;                   // alone: a frame that waits for its second drawer
    for (const t of m[3].split("+")) {
      const all = t.split("&").map(drawer).filter(Boolean), small = all.filter(d => drawersIn(d.id) > 1);
      for (const d of all) if (drawersIn(d.id) === 1) st.push({ drawers: [d] });
      if (small.length === 1 && !t.includes("&")) { old = true; if (alone) { alone.drawers.push(small[0]); alone = null; } else st.push(alone = { drawers: small }); }
      else for (let i = 0; i < small.length; i += 2) st.push({ drawers: [small[i], small[i + 1] || { id: small[i].id, open: 0 }] });
    }
    if (alone) alone.drawers.push({ id: alone.drawers[0].id, open: 0 });
    if (st.length) cols.set(`${+m[1]},${m[2]}`, st.slice(0, PLAY_HIGH));
  }
  return { cols, old };
}
function playHash() {
  const fl = [Card.at === "prints" && "list", PL.rounds && "r", !PL.acc && "nobase", PL.covers && "covers", PL.shelf && "s:" + PL.shelf.join("x"), shelfFlag(), PL.cal && "c:" + PL.cal, PL.variant !== "insert" && "v:" + PL.variant, ...editFlags()].filter(Boolean).join(",");
  setAddress(withProduct(["playground", playSerial() || "-"].concat(fl ? [fl] : []).join("/")));
}

// ------------------------------------------------------------------ where everything is
// A frame's size, drawers shut and heads left out: its left side x0, front y0, back y1, how far its underside is below a drawer's zero (fl), how far the heads stand out (lip). Row 1 turns round about (wx, wy)
function playDims() {
  const c = set.calibers[0], P = c.row_pitch, at = name => c.parts.find(p => p.name === name).at, [x0, y0, z0] = at("Frame"), y1 = y0 + c.size[1];
  return { P, x0, y0, y1, fl: -z0, wx: x0 + P / 2, wy: y1, lip: y0 - at("Head")[1] };
}
// Where a part at a (in a frame's own place) goes in column i, row j: its turn for mesh(), and its place when moved by dm
const playAt = (i, j, a) => ({ turn: j ? [PL.dims.wx - a[0], PL.dims.wy - a[1]] : null,
  off: (z, dm = NOWHERE) => [i * PL.dims.P + a[0] + (j ? -dm[0] : dm[0]), a[1] + (j ? -dm[1] : dm[1]), z + a[2] + dm[2]] });
function playAABB(i, j, z) {                           // a frame, without its heads: [lo, hi]
  const D = PL.dims, x = i * D.P + D.x0, zb = z - D.fl, depth = D.y1 - D.y0;
  return [[x, j ? D.y1 : D.y0, zb], [x + D.P, j ? D.y1 + depth : D.y1, zb + set.calibers[0].layer_pitch]];
}
const playFloor = () => -PL.dims.fl - (PL.acc ? set.accessories.base_t : 0) - 0.8;      // the grid, under the bases
const beside = ({ i, j }, side) => `${i + (j ? -side : side)},${j}`;      // the column at a frame's own right (1) or left (-1)
// What goes with the frames, [{a: the accessory, box: with which frame, at, how: its pose, half: turned half round about the frame's middle}]: a peg under each one, to its base or to the frame below,
// and one between every two side by side; the bases with their toes, linked; the covers, each with its peg. bare: the side covers left out, for there is no room beside a lower column's top cover
function playJoins(boxes) {
  const A = Object.fromEntries(set.accessories.items.map(a => [a.id, a])), { peg } = A, wide = PL.dims.P, high = set.calibers[0].layer_pitch, out = []; let bare = 0;
  for (const box of boxes) {
    const { k, key } = box, put = (a, at = a.at, more) => out.push({ a, box, at, how: { flip: a.flip }, ...more }), side = (shift = 0) => put(peg, add(peg.beside.at, [shift, 0, 0]), { how: { side: true } }), next = s => playCol(beside(box, s)).length;
    if (k || PL.acc) put(peg, sub(peg.at, [0, 0, high]));
    if (!k && PL.acc) { for (const id of ["base", "toe-left", "toe-right"]) put(A[id]); if (next(1)) put(A["base-link"]); }
    if (next(-1) > k) side();
    if (!PL.covers) continue;
    if (k === playCol(key).length - 1) { put(A["cover-top"]); put(peg); }
    for (const s of [-1, 1]) { const n = next(s); if (n > k) continue; if (n && n === k) { bare++; continue; } put(A["cover-side"], undefined, s < 0 ? { half: true, how: { flip: true } } : {}); side(s < 0 ? 0 : wide); }
  }
  return { joins: out, bare };
}

// ------------------------------------------------------------------ what is drawn
const playPart = async (p, i, j, z, at, how = p) => { const to = playAt(i, j, at); return { m: await mesh(p.view || p.file, { flip: how.flip, stand: how.stand, side: how.side, turn: to.turn }), off: to.off(z), name: p.name, col: hex(p.color), place: dm => to.off(z, dm) }; };
async function playJoinItem({ a, box, at, how, half }) {
  const { i, j, z } = box, D = PL.dims; if (!half) return { ...await playPart(a, i, j, z, at, how), box, acc: a };
  const mid = [D.wx, (D.y0 + D.y1) / 2];               // turned about the middle; in the back row that and the row's own turn are a move
  return { m: await mesh(a.view || a.file, { ...how, turn: j ? null : mid }), off: add(at, [i * D.P, j ? 2 * (D.wy - mid[1]) : 0, z]), name: a.name, col: hex(a.color), box, acc: a };
}
// The items of one frame and its drawers, shut. ghost: the frame and the drawers' fronts, see-through, in the caliber's colour
async function playBoxItems({ frame, i, j, z }, ghost) {
  const jobs = [], first = playCal(frame.drawers[0].id), seen = p => ghost ? /^(Head|Card)$/.test(p.name) : !SH.on || !/deck|pad|strip/i.test(p.name), look = it => Object.assign(it, ghost ? { alpha: 0.38, ghost, col: hex(first.color) } : SH.on ? { col: SLATE } : {});
  for (const p of first.parts) if (!p.with_drawer) jobs.push(playPart(p, i, j, z, p.at).then(look));
  frame.drawers.forEach((d, n) => {
    const c = playCal(d.id), by = drawersOf(c)[n], own = { d, drawer: n, slides: true }, tray = { file: c.files.insert, name: "Tray", color: ((c.print_parts || []).find(r => r.file === c.files.insert) || c).color || c.color };
    for (const p of [tray, ...c.parts.filter(p => p.with_drawer)]) if (seen(p)) jobs.push(playPart(p, i, j, z, add(by, p.at || NOWHERE)).then(it => Object.assign(look(it), own)));
    if ((PL.rounds || SH.on) && !ghost && c.holes && c.cartridge) { const at = playAt(i, j, by); jobs.push(...roundsAt(c, c.holes.length, at.off(z), { ...own, kind: "rounds", place: dm => at.off(z, dm) }, at.turn).map(it => SH.on ? veil(it, 0.5) : it)); }
  });
  return Promise.all(jobs);
}
const playPut = it => { if (it.d) it.off = it.place(set.calibers[0].open.map(v => v / playTravel() * it.d.open)); };      // a drawer's part, as far out as the drawer is
// The grid tiles: under every column and one further out on each side, both rows.
function playTiles() {
  const is = [...PL.cols.keys()].filter(k => playCol(k).length).map(parseFloat), lo = is.length ? Math.max(-PLAY_WIDE, Math.min(...is) - 1) : -1, hi = is.length ? Math.min(PLAY_WIDE, Math.max(...is) + 1) : 2;
  const cells = [], v = [], z = playFloor(), e = 4;
  for (let i = lo; i <= hi; i++) for (const j of [0, 1]) {
    const [a, b] = playAABB(i, j, 0), x0 = a[0] + e, x1 = b[0] - e, y0 = a[1] + e, y1 = b[1] - e;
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
async function playBuild(reframe, says) {      // says: a line about the wall, once it is there
  const t = ++PL.token; PL.dims ||= playDims();
  const boxes = [...PL.cols].flatMap(([key, st]) => { const [i, j] = key.split(",").map(Number); return st.map((frame, k) => { const z = k * set.calibers[0].layer_pitch; return { frame, i, j, k, key, z, aabb: playAABB(i, j, z), drawers: frame.drawers.map((d, n) => ({ d, c: playCal(d.id), n })) }; }); });
  const { joins, bare } = playJoins(boxes), jobs = [...boxes.map(box => playBoxItems(box).then(list => { for (const it of list) it.box = box; return list; })), Promise.all(joins.map(playJoinItem))];
  const slow = setTimeout(() => t === PL.token && mode === "playground" && status("Loading the frames…"), 250);
  let lists;
  try { lists = await Promise.all(jobs); } catch (err) { if (t === PL.token && mode === "playground") playBlank("Couldn’t load it"), loadFailed(err, () => playBuild(reframe, says)); return; } finally { clearTimeout(slow); }
  if (t !== PL.token || mode !== "playground") return;
  status("");
  for (const it of PL.items) feltDrop(it);
  if (!SH.on) shelfDrop();
  Object.assign(PL, { boxes, joins, bare, cut: editFlags().length > 0, items: lists.flat(), hover: null, ghost: [], ghostSig: null });
  const reach = new Map(boxes.map(b => [b, []]));      // how far each frame goes with its drawers shut and what is on it, and its heads
  for (const it of PL.items) if (it.kind !== "rounds") { const b = boxOf(it); reach.get(it.box).push(b); if (it.name === "Head") it.box.drawers[it.drawer].head = b; }
  for (const box of boxes) box.outline = around(reach.get(box));
  PL.items.forEach(playPut); playTiles(); playShelf(); playMarkFit();
  playScene();
  playPanel(); playHash(); PL.built = t;
  if (reframe) frameAll(false); else relayout();
  if (PL.mark) playMarkShow(); else if (PL.last) playHover(PL.last);
  if (says) status(says, 8000);
  shelfSoon();
}
// What a shut drawer has in it can't be seen, unless the wall is see-through, cut open or under Stress, or a part was changed in the Editor (cut: it can have a hole): left out, a big wall turns as
// smoothly as a small one (a tray has five times the triangles of its frame)
const playShut = it => it.d && it.d.open < 0.01 && !/^(Head|Card|Seal strip)$/.test(it.name) && !SH.on && !LOOK.ghost && !PL.cut && !$("sec").value;
function playScene() {
  const lit = it => PL.hover && it.box === PL.hover.box && (PL.hover.n === undefined || it.drawer === PL.hover.n);      // hover: {box, n: of its drawers, or none: all of it}
  for (const it of PL.items) it.glow = lit(it) ? 0.6 : PL.over.has(it.box) ? 0.5 : 0;
  items = playItems().concat(PL.ghost);
  redraw();
}

// ------------------------------------------------------------------ what is pointed at
// Where a ray meets a box, in world coordinates.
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
// A drawer's head and what is out behind it: [[lo, hi], …], the head first
function playDrawerBoxes({ aabb: [a, b], j }, { d, head: [lo, hi] }) {
  const s = j ? 1 : -1, y = s * d.open, at = [[lo[0], lo[1] + y, lo[2]], [hi[0], hi[1] + y, hi[2]]];
  return d.open ? [at, j ? [[lo[0], b[1], lo[2]], [hi[0], at[1][1], hi[2]]] : [[lo[0], at[0][1], lo[2]], [hi[0], a[1], hi[2]]]] : [at];
}
// What is under the pointer, for the tool that is chosen: {box, n: the drawer there, p: the point, drawer, head: it is on the drawer itself, on its head}, and for Add {key: the column the next frame goes on}
function playTarget(e) {
  if (!PL.dims || !cam.free) return null;              // the wall isn't there yet
  const ray = rayAt(e); let best = null; const look = (h, more) => { if (h && (!best || h.t < best.t)) best = { t: h.t, face: h.n, ...more }; };
  for (const box of PL.boxes) {
    look(hitAABB(ray, ...box.aabb), { box });
    for (const own of box.drawers) playDrawerBoxes(box, own).forEach((b, i) => look(hitAABB(ray, ...b), { box, n: own.n, drawer: true, head: !i }));
  }
  if (!best && ray.d[2] < -1e-6) {                     // the grid
    const z = playFloor(), t = (z - ray.o[2]) / ray.d[2], p = ray.o.map((o, a) => o + t * ray.d[a]), cell = PL.cells.find(c => p[0] >= c.lo[0] && p[0] <= c.hi[0] && p[1] >= c.lo[1] && p[1] <= c.hi[1]);
    return cell ? { key: `${cell.i},${cell.j}` } : null;
  }
  if (!best) return null;
  const { box, face, drawer, head } = best, p = ray.o.map((v, a) => v + best.t * ray.d[a]), far = ({ head: [lo, hi] }) => Math.abs((lo[2] + hi[2]) / 2 - p[2]);
  const n = best.n ?? box.drawers.reduce((a, b) => far(b) < far(a) ? b : a).n, tg = { box, n, p, drawer, head };      // on the frame: the drawer at that height
  if (PL.tool !== "add") return tg;
  if (drawer || face[2] > 0.5 || (box.j ? face[1] > 0.5 : face[1] < -0.5)) tg.key = box.key;      // its top or its front, a drawer's too: on top of its column
  else if (Math.abs(face[0]) > 0.5) { if (Math.abs(box.i + face[0]) <= PLAY_WIDE) tg.key = `${box.i + face[0]},${box.j}`; }      // its side: the next column
  else if (Math.abs(face[1]) > 0.5) tg.key = `${box.i},${1 - box.j}`;      // its back: the other row
  return tg;
}
async function playShow(tg) {                          // what the tool would do there: where the frame would stand, or what it would take
  let ghost = [], hover = null; const { key, box, n } = tg || {};
  if (PL.tool === "add" && key && playRoom(key)) {
    const [i, j] = key.split(",").map(Number), k = playCol(key).length, sig = `${key}|${playTok()}|${k}`; if (tg.mark && box) hover = { box, n };
    if (PL.ghostSig === sig) ghost = PL.ghost; else { PL.ghostSig = sig; ghost = await playBoxItems({ frame: playFrame(playTok()), i, j, z: k * set.calibers[0].layer_pitch }, true); if (PL.ghostSig !== sig || mode !== "playground") return; }
  } else { PL.ghostSig = null; if (box && (PL.tool !== "add" || tg.mark)) hover = PL.tool === "remove" ? { box } : { box, n }; }
  canvas.style.cursor = tg && tg.mark ? "" : tg && tg.drawer ? "grab" : ghost.length || hover ? "pointer" : "";
  const same = (a, b) => a === b || a && b && a.box === b.box && a.n === b.n; if (same(hover, PL.hover) && ghost === PL.ghost) return;
  if (!ghost.length && !PL.ghost.length && same(hover, PL.hover)) return;
  PL.ghost = ghost; PL.hover = hover; playScene();
}
function playHover(e) {
  PL.last = e; if (PL.mark && e) playMarkOff();
  if (e && PL.dims && mode === "playground") return playShow(playTarget(e));
  PL.ghostSig = null; if (!PL.mark && (PL.ghost.length || PL.hover)) { PL.ghost = []; PL.hover = null; playScene(); }
}

// ------------------------------------------------------------------ changing it
function playKeep(was) { PL.undo.push(was); if (PL.undo.length > 100) PL.undo.shift(); }      // a wall to come back to
function playDo(f) {                                   // a change, undoable
  glideEnd(); playKeep(playSerial());
  f(); return playBuild(false);
}
function playAct(tg) {                                 // the chosen tool, there
  const tok = playTok(), c = playCal(tok); if (!tg || !c) return;
  if (PL.tool === "add") {
    if (!tg.key) return;
    if (!playRoom(tg.key)) { status(`A column is at most ${PLAY_HIGH} frames high here`, 2500); return; }
    return playDo(() => PL.cols.set(tg.key, [...playCol(tg.key), playFrame(tok)]));
  }
  if (!tg.box) return;
  const { box, n } = tg, { frame, key, k } = box;
  if (PL.tool === "remove") return playDo(() => { const st = playCol(key); st.splice(k, 1); if (!st.length) PL.cols.delete(key); });
  if (drawersIn(tok) !== frame.drawers.length) { status(`A ${calShort(c)} drawer ${frame.drawers.length > 1 ? "needs a frame of its own" : "goes into a frame for two small ones"}`, 3500); return; }
  if (frame.drawers[n].id !== tok) return playDo(() => { frame.drawers[n].id = tok; });
}
const playClick = e => { if (PL.dims) playAct(playTarget(e)); };
function playSlide(box, n, mm) {                       // its drawer n, so far out
  const { d } = box.drawers[n]; d.open = mm; for (const it of PL.items) if (it.d === d) playPut(it);
  redraw();
}
function playPull(box, n, more) {                      // for parts.js: a drawer that is pulled, undone in one go
  const { d } = box.drawers[n]; let was;
  return { full: playTravel(), mm: d.open, ...more, start() { was = playSerial(); playKeep(was); PL.last = null; if (!PL.mark) playHover(null); }, set(mm) { playSlide(box, n, mm); shelfSoon(); },
    done() { if (playSerial() === was && PL.undo[PL.undo.length - 1] === was) PL.undo.pop(); playHash(); if (PL.mark) playMarkShow(); } };
}
function playDrawerAt(e) {                             // the drawer under the pointer (drawerPull()); a finger pulls it by its head: beside that, it turns the view
  const tg = playTarget(e); if (!tg || !tg.drawer || e.pointerType !== "mouse" && !tg.head) return null;
  return playPull(tg.box, tg.n, { p: tg.p, a: [0, tg.box.j ? 1 : -1, 0], x: e.clientX, y: e.clientY });
}
function playDrawerKey() {                             // the O key: the drawer the arrows or the pointer are at
  const tg = PL.mark ? playMarkAt() : PL.last && playTarget(PL.last); if (!tg || !tg.box) { status("Point at a drawer first", 1800); return; }
  glideEnd(); const H = playPull(tg.box, tg.n); H.start(); drawerGo(H, H.mm > H.full / 2 ? 0 : H.full, 520);
}

// ------------------------------------------------------------------ by keyboard
// mark: {i, j, m}: a column and, from the bottom up, one of its drawers, or past the last one the free place on top
const playSlots = key => PL.boxes.filter(b => b.key === key).sort((a, b) => a.k - b.k).flatMap(box => box.drawers.map(({ n }) => ({ box, n })));
const playMarkAt = () => { const { i, j, m } = PL.mark, key = `${i},${j}`; return { key, mark: true, ...playSlots(key)[m] }; };
function playMarkFit() { if (PL.mark) { const is = PL.cells.map(c => c.i); PL.mark.i = Math.max(Math.min(...is), Math.min(Math.max(...is), PL.mark.i)); PL.mark.m = Math.min(PL.mark.m, playSlots(`${PL.mark.i},${PL.mark.j}`).length); } }
function playMarkShow() {
  const tg = playMarkAt(), { i, j } = PL.mark, { box, n } = tg, z = playFloor() + 0.4, [a, b] = playAABB(i, j, 0), v = box ? [] : [a[0], a[1], z, b[0], a[1], z, b[0], b[1], z, a[0], a[1], z, b[0], b[1], z, a[0], b[1], z];
  PL.markItems = playSolid(PL.markItems, v, hex(playCal(PL.cal).color), "Grid"); playScene(); playShow(tg);
  const first = Math.min(i, ...PL.cells.map(c => c.i + 1)), high = playCol(tg.key).length, which = box && (box.drawers.length > 1 ? n ? "upper drawer" : "lower drawer" : "drawer");
  $("pmark").textContent = `Column ${i - first + 1}, ${j ? "back" : "front"} row: ` + (box ? `frame ${box.k + 1}, ${which}, ${box.drawers[n].c.name}, ${box.drawers[n].d.open > 1 ? "open" : "shut"}` : high ? `on top of ${plural(high, "frame")}` : "nothing here yet");
}
function playMarkOff() { if (!PL.mark) return; PL.mark = null; PL.markItems = playSolid(PL.markItems, []); PL.ghost = []; PL.hover = null; PL.ghostSig = null; $("pmark").textContent = ""; playScene(); }
canvas.addEventListener("keydown", e => {
  if (mode !== "playground" || !PL.dims || MS.on || e.ctrlKey || e.metaKey || e.altKey) return;
  const k = e.key.toLowerCase(), step = { arrowleft: [-1, 0], arrowright: [1, 0], arrowup: [0, 1], arrowdown: [0, -1] }[k], go = k === "enter" || k === " ", fresh = !PL.mark; if (!step && !go && k !== "b") return;
  e.preventDefault(); e.stopPropagation(); PL.last = null; if (fresh) { const key = [...PL.cols.keys()][0]; PL.mark = { i: key ? parseInt(key) : 0, j: key ? +key.split(",")[1] : 0, m: PL.tool === "add" ? Infinity : playSlots(key).length - 1 }; if (PL.mark.m < 0) PL.mark.m = 0; }
  if (step) { PL.mark.i += step[0]; playMarkFit(); PL.mark.m = Math.max(0, PL.mark.m + step[1]); } else if (k === "b") PL.mark.j = 1 - PL.mark.j;
  playMarkFit(); const tg = playMarkAt(); if (!go) { playMarkShow(); return; }
  if (PL.tool !== "add" && !tg.box) { playMarkShow(); status("No frame here", 1600); return; }
  if (PL.tool === "add") PL.mark.m = Infinity; if (!playAct(tg)) { playMarkFit(); playMarkShow(); }
});
canvas.addEventListener("blur", playMarkOff);

// ------------------------------------------------------------------ how much room it takes
const playOutline = () => around(PL.boxes.map(b => b.outline));      // all of it, drawers shut: [lo, hi] or null
// The shelf (W × D × H, mm): a wire frame from the wall's left, front, bottom corner; frames past it glow
function playShelf() {
  const o = playOutline(), S = PL.shelf, v = [];
  PL.over = new Set();
  if (!S) { PL.shelfItems = playSolid(PL.shelfItems, v); return; }
  const lo = o ? o[0] : [PL.dims.x0, PL.dims.y0, playFloor() + 0.8], hi = lo.map((v, k) => v + S[k]), e = 0.01;
  for (const box of PL.boxes) { const [a, b] = box.outline; if (a.some((v, k) => v < lo[k] - e) || b.some((v, k) => v > hi[k] + e)) PL.over.add(box); }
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
// How many frames a shelf takes: columns side by side, frames on each other as high as the sums go, one row (two back to back in a shelf open at the back: the back row's drawers open to the back)
function playShelfFit(S) {
  const D = PL.dims, A = set.accessories, high = set.calibers[0].layer_pitch, cover = PL.covers ? A.cover_t : 0, whole = v => Math.max(0, Math.floor(v + 1e-9));
  const cols = whole((S[0] - 2 * cover) / D.P), room = whole((S[2] - (PL.acc ? A.base_t : 0) - (cover || A.boss)) / high), levels = Math.min(A.column, room), depth = D.y1 - D.y0 + (PL.acc ? A.toe : D.lip), rows = Math.min(2, whole(S[1] / depth));      // the bases' toes, or else the heads, stand in front
  return { cols, levels, more: room > levels, rows, n: cols * levels * rows, depth };
}

// ------------------------------------------------------------------ what the card has to say, and its faces
// {frames, rounds, sum (wallPrints()), calibers: [{c, v: its variant, n: drawers}], size, kinds: how many frames for two, for one, joins: [[name, how many]], strip: mm, pad: cm², silica: g}
function wallFacts() {
  const per = new Map(), joins = new Map(), out = { frames: PL.boxes.length, rounds: 0, sum: wallPrints().sum, kinds: [0, 0], strip: 0, pad: 0, silica: 0 }, o = playOutline();
  for (const { a } of PL.joins) joins.set(a.name, (joins.get(a.name) || 0) + 1);
  for (const { drawers } of PL.boxes) {
    out.kinds[drawers.length > 1 ? 0 : 1]++;
    for (const { d, c } of drawers) {
      const n = drawersOf(c).length, row = per.get(d.id) || { c, v: d.id.split("~")[1], n: 0, each: c.capacity / n }; row.n++; per.set(d.id, row); out.rounds += row.each; out.silica += c.silica_g / n;
      for (const r of c.print_parts) if (r.mat === "foam" && !r.once) { out.strip += r.length_mm || 0; out.pad += r.area_cm2 || 0; }
    }
  }
  return { ...out, calibers: [...per.values()], joins: [...joins], size: o ? sub(o[1], o[0]) : NOWHERE };
}
function wallNotes() {                                 // what to know before building it, a sentence or two each
  const most = set.accessories.column, high = Math.max(0, ...[...PL.cols.values()].map(st => st.length)), keys = [...PL.cols].filter(([, st]) => st.length).map(([k]) => k); if (!high) return [];
  return [
    `Pull one drawer at a time. By our sums two full, equally high columns stand with the softest seal strip and a peg in every side slot. Hold the frame, or screw the bases down, while the wall is empty or half full, and for a column by itself.`,
    high > most && `The sums stop at ${most} frames in a column: they don’t cover one of ${high}.`,
    !PL.acc && "The sums are for a wall on its bases: without one, a full open drawer can tip a single frame, so hold it for as long as a drawer is out.",
    keys.some(k => k.endsWith(",1")) && "Two rows are two walls, back to back: their pegs go in from the back, so put them in before the two meet.",
    PL.bare && `${plural(PL.bare, "side cover")} left out: just above a lower column there is no room for one beside that column’s top cover.`,
  ].filter(Boolean);
}
// "" or what to do about a column with none beside it: the first note's rule (the slider's README, Standing and tipping). Only a base can be screwed down
const wallAlone = () => PL.boxes.filter(({ i, j, k }) => !k && !PL.boxes.some(b => b.j === j && Math.abs(b.i - i) === 1)), wallLone = () => wallAlone().length ? `A column by itself can tip: hold it${PL.acc ? " or screw it down" : ""}.` : "";
const wallHigh = () => Math.max(0, ...PL.boxes.map(b => b.k + 1)) > set.accessories.column;      // above what our sums cover
// What would make this wall fall or not fit, a line each, for the main face. tips, high: the verdict of Stress says already that it would tip over, that it is too high
function wallWarns(size, tips, high) {
  const lone = wallLone(), over = PL.shelf && WDH.map((k, i) => [size[i] - PL.shelf[i], k]).filter(([v]) => v > 0.005);
  return [lone, !high && wallHigh() && `Higher than our sums go: ${set.accessories.column} frames in a column.`, !PL.acc && !tips && wallAlone().length < PL.boxes.filter(b => !b.k).length && "Without bases, hold an open frame.", over && over.length && `Too big for the shelf by ${over.map(([v, k]) => `${v.toFixed(1)} mm in ${k}`).join(", ")}.`].filter(Boolean);
}
const playBack = () => { $("pundo").disabled = !PL.undo.length; $("pclear").disabled = !PL.cols.size; };
const playBlank = title => { $("wname").textContent = title; for (const id of ["wsay", "wover", "wrow"]) $(id).hidden = true; refresh("wwarn", ""); playBack(); };      // no wall there to say anything about
function playPanel() {                                 // the main face, and the one on screen: the others are filled when they open
  const W = wallFacts(), { frames: n, rounds, sum } = W;
  $("wname").textContent = n ? plural(n, "frame") : "No frames yet"; refresh("wfigs", n ? `<span><b>${rounds}</b> rounds</span><span><b>${hm(sum.t)}</b> printing</span>` : ""); $("wfigs").hidden = SH.on; /* the verdict and its warnings need the room: they are under Frames then too */ $("wrow").hidden = !n; $("wstress").hidden = !SH.on;
  playBack(); shelfSays(); playFace(W);
}
function playFace(W = wallFacts()) {
  if (Card.at === "frames") framesFace(W); else if (Card.at === "prints") printList(); else if (Card.at === "options") optionsFace(W);
}
document.addEventListener("face", ({ detail: { at, was } }) => { if (mode !== "playground" || PL.product !== PRODUCT.id || !PL.built) return; playFace(); if (at === "prints" || was === "prints") playHash(); });
function framesFace(W) {                               // the face "frames": which calibers, how big, what of, and what to know before building it
  const { frames: n, rounds, sum, size, kinds: [two, one] } = W, row = (name, more, ...td) => `<tr><th scope="row">${name}<small>${esc(more)}</small></th><td>${td.join("</td><td>")}</td></tr>`;
  fill($("play"), !n ? `<p class="soft">No frames yet. Pick a caliber, then a tile on the grid: a frame comes with its drawers, two small ones or a tall one. The next goes on top of a frame, beside it or behind it, wherever you pick it.</p>` : `<p class="lead">Holds ${plural(rounds, "round")}. Printing it takes ${hm(sum.t)} and ${g1(printed(sum))} g of filament.</p>
    <table class="parts"><thead><tr><th>Caliber</th><th>Drawers</th><th>Rounds</th></tr></thead><tbody>
    ${W.calibers.map(p => row(swatch(p.c.color) + esc(p.c.name), variantNames()[p.v || "insert"] || p.v || "", p.n, p.n * p.each)).join("")}</tbody></table>
    <div>${facts([
      ["Size", `${size.map(v => v.toFixed(1)).join(" × ")} mm`],
      ["Frames", [two && `${two} for two small drawers`, one && `${one} for a tall one`].filter(Boolean).join("<br>")],
      ["Filament", `${g1(sum.PLA)} g of PLA<br>${g1(sum.PETG)} g of PETG<br>${sum.TPU.toFixed(1)} g of TPU`],
      ["Goes with them", W.joins.map(([name, k]) => `${k} × ${esc(name)}`).join("<br>")],
      ["Sponge strip", W.strip && `${(W.strip / 1000).toFixed(2)} m`],
      ["Foam pads", W.pad && `${W.pad.toFixed(0)} cm² of 6.35 mm sheet`],
      ["Silica gel", W.silica && `${g1(W.silica)} g, a cassette in every drawer`],
    ], false)}</div>
    <section class="stack" id="wnotes"><h3>Before you build it</h3>${wallNotes().map(t => `<p class="note">${t}</p>`).join("")}
    <p class="note">The times are the slicer’s for a ${plan.nozzle} mm nozzle, one print after another, without the test pieces. Nothing of it has been printed yet.</p></section>`);
}
function optionsFace({ frames: n, size }) {            // the face "options": below its switches, the shelf the wall is to go in
  const S = PL.shelf, cal = playCal(playTok()), fit = S && cal && playShelfFit(S), over = S && sub(size, S), verdict = (ok, html) => `<p class="verdict ${ok ? "ok" : "no"}">${icon(ok ? "check" : "alert")}<span>${html}</span></p>`;
  fill($("wshelf"), `<h3>Shelf inside, mm</h3>
    <div class="wdh">${WDH.map((k, i) => `<label class="input"><span>${k[0].toUpperCase()}</span><input type="number" min="0" step="1" id="pl-s${i}" inputmode="decimal" aria-label="Shelf ${k}, mm" value="${S ? S[i] : ""}"></label>`).join("")}</div>
    ${S && n ? (over.every(v => v <= 0.005) ? verdict(true, `<b>The wall fits.</b> <span class="soft">${over.map((v, k) => `${(-v).toFixed(1)} mm to spare in ${WDH[k]}`).join(", ")}. Leave room in front to pull the drawers out.</span>`)
      : verdict(false, `<b>Too big by ${over.map((v, k) => v > 0.005 ? `${v.toFixed(1)} mm in ${WDH[k]}` : "").filter(Boolean).join(", ")}.</b> <span class="soft">${plural(PL.over.size, "frame")} past it glow${PL.over.size === 1 ? "s" : ""}.</span>`)) : ""}
    ${fit ? `<p class="soft">It takes <b class="num">${fit.n}</b> frames, ${fit.n * cal.capacity} rounds of ${esc(cal.name)}: ${fit.cols} across, ${fit.levels} high${fit.more ? ", as high as the sums go" : ""}${fit.rows === 2 ? ", 2 back to back in a shelf that opens at the back" : ""}${fit.rows ? "" : `; a frame needs ${fit.depth.toFixed(1)} mm of depth`}${PL.acc ? PL.covers ? ", with bases and covers" : ", with bases" : PL.covers ? ", with covers" : ""}.</p>` : ""}
    ${S ? `<button class="btn" id="pl-snone">Remove the shelf</button>` : ""}`);
  const setShelf = shelf => { PL.shelf = shelf; playShelf(); playScene(); playPanel(); playHash(); SH.big = 0; shelfSoon(); };
  const shelfIn = () => {
    const v = [0, 1, 2].map(i => parseFloat($("pl-s" + i).value)), all = v.every(x => x > 0);
    if (all || !v.some(x => x > 0)) setShelf(all ? v.map(x => Math.round(x * 10) / 10) : null);       // else half typed in
  };
  for (const i of [0, 1, 2]) $("pl-s" + i).onchange = shelfIn;
  if ($("pl-snone")) $("pl-snone").onclick = () => { setShelf(null); $("pl-s0").focus({ preventScroll: true }); };
}
$("wknow").onclick = () => { Card.go("frames", { from: $("wknow") }); $("play").scrollTop = $("wnotes").offsetTop - $("play").offsetTop - 6; };

// ------------------------------------------------------------------ the tools, and coming in
function playCals() {
  $("pcals").replaceChildren(...set.calibers.map(c => calButton(c, `${c.name}: ${drawersOf(c).length > 1 ? "two drawers to a frame" : "one drawer to a frame"}, ${c.capacity} rounds`, () => { PL.cal = c.id; if (PL.tool === "remove") playTool("add"); else playAim(); playPick(); playHash(); if (PL.shelf) playFace(); })));
  $("pcals").classList.remove("ready");
  playPick();
}
function playPick() {                                 // the picked caliber: its cartridge, and the interface in its colour
  for (const b of $("pcals").children) press(b, b.dataset.id === PL.cal);
  tint(playCal(PL.cal).color); glide();
}
const playAim = () => { PL.ghostSig = null; if (PL.mark) playMarkShow(); else playHover(PL.last); };      // another tool, caliber or variant: what it would do now, where the pointer or the keyboard is
function playTool(t) {
  PL.tool = t;
  for (const b of $("ptools").children) press(b, b.dataset.tool === t);
  glide();
  playAim();
}
for (const b of $("ptools").children) b.onclick = () => playTool(b.dataset.tool);
$("pvariant").onchange = () => { PL.variant = $("pvariant").value; playHash(); playAim(); playFace(); };
for (const [id, key] of [["prounds", "rounds"], ["pacc", "acc"], ["pcover", "covers"]]) $(id).onchange = () => { PL[key] = $(id).checked; playBuild(false); };
$("pundo").onclick = () => { glideEnd(); if (PL.undo.length) { PL.cols = playParse(PL.undo.pop()).cols; playBuild(false); } };
$("pclear").onclick = () => { if (PL.cols.size) playDo(() => PL.cols.clear()); };
canvas.addEventListener("pointermove", e => { if (mode === "playground" && !MS.on && !ptrs.size && e.pointerType === "mouse") { playHover(e); if (SH.on) shelfHover(e); } });
canvas.addEventListener("pointerleave", () => { if (mode === "playground") playHover(null); });
addEventListener("keydown", e => {
  if (mode === "playground" && (e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z" && !/INPUT|SELECT|TEXTAREA/.test(e.target.tagName)) { e.preventDefault(); $("pundo").click(); }
});
function playEnter(hash, restored) {
  const parts = (hash ? splitHash(hash).rest : "").replace(/^#/, "").split("/"); let says;
  if (parts[0] === "playground" || !restored) {
    const was = PL.product === PRODUCT.id ? playSerial() : null;      // the wall this one takes the place of: Undo brings it back
    if (was === null) { Object.assign(PL, { dims: null, undo: [], items: [], boxes: [], joins: [], cells: [], product: PRODUCT.id, built: 0 }); }
    const layout = parts[0] === "playground" ? parts[1] : undefined, fl = (parts[2] || "").split(",");
    const { cols, old } = playParse(layout === undefined || layout === "" ? (cfg.playground || {}).default || "" : layout === "-" ? "" : layout);   // config.json "playground": {"default": layout}
    PL.cols = cols; if (was !== null && was !== playSerial()) playKeep(was); if (old) says = "This wall was made with the old boxes. Its drawers are in frames now.";
    const flag = k => (fl.find(f => f.startsWith(k + ":")) || "").slice(k.length + 1), shelf = flag("s").split("x").map(Number), want = flag("c");
    PL.rounds = fl.includes("r"); PL.acc = !fl.includes("nobase"); PL.covers = fl.includes("covers"); if (fl.includes("list")) Card.go("prints"); else if (Card.at === "prints") Card.back(true);
    PL.shelf = shelf.length === 3 && shelf.every(x => x > 0 && x < 1e5) ? shelf : null;
    PL.cal = (playCal(want) || cal && playCal(cal.id) || playCal(PL.cal) || set.calibers[0]).id;      // the one chosen on the page before
    PL.variant = flag("v") || (layout ? "insert" : currentVariant());      // a wall's address names any other than the standard drawer
    shelfRead(flag("on"), fl.includes("stress")); if (SH.on) ST.limit = fl.includes("limit");
  }
  // the drawers the next ones are: the product's variants (the main view's menu)
  $("pvariant").replaceChildren(...[...$("variant").options].map(o => o.cloneNode(true)));
  if (![...$("pvariant").options].some(o => o.value === PL.variant)) PL.variant = "insert";
  $("pvariant").value = PL.variant; $("pvariant").hidden = $("pvariant").options.length < 2; if (!PL.boxes.length) playBlank("Loading…");
  $("prounds").checked = PL.rounds; $("pacc").checked = PL.acc; $("pcover").checked = PL.covers; canvas.tabIndex = 0; canvas.setAttribute("aria-label", "The wall: the arrow keys go along it, B to its other row, Enter does what the tool does, O pulls a drawer");
  playCals(); playTool(PL.tool); sync();
  playBuild(!restored, says);
}
function playLeave() { playMarkOff(); Object.assign(PL, { ghost: [], ghostSig: null, hover: null, last: null }); canvas.tabIndex = -1; canvas.removeAttribute("aria-label"); canvas.style.cursor = ""; shelfOff(); $("wover").hidden = true; items = playItems(); }
