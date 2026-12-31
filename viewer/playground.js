"use strict";
// The playground: building a wall of frames.
// Every frame is as wide, deep and high as the others; one takes two small drawers or a tall one (the calibers' "drawers"), of any calibers. They stand in columns on a grid, a frame
// on top of a frame. Row 0 faces the front (-y); row 1 stands behind it turned round, back to back. A column is a list of frames from the bottom up: taking one away brings the ones above it down.
// Address: #<product>/playground/<i>,<j>=<frame>+<frame>;…/<flags>; a frame is "<drawer>&<drawer>", the lower one first, or "<drawer>"; a drawer is "<caliber>", then "~<variant>" and "~<front>" when they
// aren't the first ones, then "*" when it is at its first stop ("*40": 40 mm out). flags: "r" rounds, "c:<caliber>", "v:<variant>", "f:<front>" (the next drawer's), "nobase" no bases, "notie" no wall ties,
// "handle", "s:<W>x<D>x<H>" a shelf (mm), "stress" or "on:<board><mm>" the stress, on a table or on a board this thick (shelf.js), "list" the card open at the print list (prints.js). "covers" was one of v12's:
// every column has a cover now. A small caliber that stands alone there was a box of its own once (v11): playParse()
//
// cols: "<i>,<j>" -> its frames, {drawers: [{id: "<caliber>[~<variant>][~<front>]", open: mm}]}. boxes: what is drawn of them, one for each frame: {frame, i, j, k, key, z, aabb, outline, drawers: [{d, c, n, front}]},
// d the frame's own drawer, c its caliber, n 0 the lower one, front where its front is while shut. joins: what holds them together and covers them (playJoins). pulled: {e, box, n}, the drawer that O pulled with the pointer at e. told: what was last said aloud. mark: where the keyboard is
const PL = { cols: new Map(), tool: "add", cal: null, variant: "insert", front: "knob", rounds: false, acc: true, tie: true, handle: false, shelf: null, over: new Set(), shelfItems: [], undo: [], items: [], tileItems: [], markItems: [], ghost: [], hover: null, mark: null, boxes: [], joins: [], cells: [], token: 0, built: 0, dims: null, last: null, pulled: null, told: "" };
const playItems = () => PL.items.concat(SH.items.length ? SH.items : PL.tileItems.concat(PL.markItems), PL.shelfItems);
const WDH = ["width", "depth", "height"];
const PLAY_HIGH = 8, PLAY_WIDE = 40;                   // how many frames in a column, and columns to either side: more than anyone builds, and still drawn
const playTravel = () => travel(set.calibers[0]), playFirst = () => stopsOf(set.calibers[0])[0];      // how far a drawer comes out, and its first stop: d.open is where it is, mm
const playOK = () => !!(set && set.accessories && set.calibers.length && set.calibers.every(c => c.drawers && c.size && c.row_pitch && c.layer_pitch && c.open));
// What an id says, "<caliber>[~<variant>][~<front>]", in any order: {id, v, front}, the product's first ones for what isn't there or is none of its
function playKind(tok) { const [id, ...more] = String(tok || "").split("~"), fronts = Object.keys(set.fronts || {}), one = (known, usual) => more.find(k => known.includes(k)) || usual; return { id, v: one(Object.keys(variantNames()), "insert"), front: one(fronts, fronts[0]) }; }
const playId = ({ id, v, front }) => [id, v !== "insert" && v, front !== Object.keys(set.fronts || {})[0] && front].filter(Boolean).join("~");
const playCal = tok => { if (!set) return; const { id, v, front } = playKind(tok); return versionSet(v, front).calibers.find(c => c.id === id); };      // a drawer's caliber, expanded for its variant and with its front
const playTok = () => playId({ id: PL.cal, v: PL.variant, front: PL.front }), kindSay = ({ v, front }) => (variantNames()[v] || v) + (front ? `, ${set.fronts[front].toLowerCase()} front` : "");      // the next drawer; and a kind in words
const calShort = c => c.label.replace(/WIN$/, "Win").replace(/MM$/, "mm"), drawersIn = tok => drawersOf(playCal(tok)).length;
const playFrame = tok => ({ drawers: Array.from({ length: drawersIn(tok) }, () => ({ id: tok, open: 0 })) });
const playCol = key => PL.cols.get(key) || [], playRoom = key => playCol(key).length < PLAY_HIGH;
const playOut = mm => Math.round(mm) ? "*" + (Math.abs(mm - playFirst()) > 0.5 ? Math.round(mm) : "") : "";      // hardly open is shut: "*" alone is at the first stop, which was v12's only one
const playSerial = () => [...PL.cols].filter(([, st]) => st.length).map(([k, st]) => k + "=" + st.map(f => f.drawers.map(d => d.id + playOut(d.open)).join("&")).join("+")).join(";");
// The wall an address has, {cols, old}. It keeps what it can read. old: it was made of v11's boxes, a small one for each drawer: such a one shares a frame with the next small one over it in its column, and
// the last without a mate gets a second drawer of its own caliber, shut
function playParse(str) {
  const cols = new Map(); let old = false;
  const drawer = t => { const [, tok, , mm] = /^([^*]*)(\*(\d*))?/.exec(t.trim()); return playCal(tok) && { id: playId(playKind(tok)), open: mm === "" ? playFirst() : Math.min(playTravel(), +(mm || 0)) }; };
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
  const fl = [Card.at === "prints" && "list", PL.rounds && "r", !PL.acc && "nobase", !PL.tie && "notie", PL.handle && "handle", PL.shelf && "s:" + PL.shelf.join("x"), shelfFlag(), PL.cal && "c:" + PL.cal, PL.variant !== "insert" && "v:" + PL.variant, PL.front !== Object.keys(set.fronts || {})[0] && "f:" + PL.front, ...Pieces.flags(), ...editFlags()].filter(Boolean).join(",");
  setAddress(withProduct(["playground", playSerial() || "-"].concat(fl ? [fl] : []).join("/")));
}

// ------------------------------------------------------------------ where everything is
// A frame's size, drawers shut and fronts left out: its left side x0, front y0, back y1, how far its underside is below a drawer's zero (fl). Row 1 turns round about (wx, wy)
function playDims() {
  const c = set.calibers[0], P = c.row_pitch, at = name => c.parts.find(p => p.name === name).at, [x0, y0, z0] = at("Frame"), y1 = y0 + c.size[1];
  return { P, x0, y0, y1, fl: -z0, wx: x0 + P / 2, wy: y1 };
}
// Where a part at a (in a frame's own place) goes in column i, row j: its turn for mesh(), and its place when moved by dm
const playAt = (i, j, a) => ({ turn: j ? [PL.dims.wx - a[0], PL.dims.wy - a[1]] : null,
  off: (z, dm = NOWHERE) => [i * PL.dims.P + a[0] + (j ? -dm[0] : dm[0]), a[1] + (j ? -dm[1] : dm[1]), z + a[2] + dm[2]] });
function playAABB(i, j, z) {                           // a frame, without its fronts: [lo, hi]
  const D = PL.dims, x = i * D.P + D.x0, zb = z - D.fl, depth = D.y1 - D.y0;
  return [[x, j ? D.y1 : D.y0, zb], [x + D.P, j ? D.y1 + depth : D.y1, zb + set.calibers[0].layer_pitch]];
}
const playFloor = () => -PL.dims.fl - (PL.acc ? set.accessories.base_t : 0) - 0.8;      // the grid, under the bases
const beside = ({ i, j }, side) => `${i + (j ? -side : side)},${j}`;      // the column at a frame's own right (1) or left (-1)
const playTied = () => PL.tie && !PL.boxes.some(b => b.j);      // is every column tied to a wall? Not back to back with another: then there is no wall behind it
const playHandled = (by, high) => by.handle && high <= set.accessories.handle_frames;
// What goes with the frames, [{a: the accessory, box: with which frame, at, how: its pose}]: a base and its feet under a column, two clips in every seam (the lowest frame's to the base too) and one to the
// neighbour on its own right, and on top a cover with the wall tie and its pin in it, or the handle's cover with the handle. The places are the config's, for the lowest frame. by: which of them there are, {acc, tie, handle}: the
// wall's own, or Try it's (try.js)
function playJoins(boxes = PL.boxes, by = PL) {
  const A = Object.fromEntries(set.accessories.items.map(a => [a.id, a])), high = set.calibers[0].layer_pitch, out = [], put = (box, ...ids) => ids.forEach(id => out.push({ a: A[id], box, at: A[id].at, how: A[id] })), clip = (box, at, how = A.clip) => out.push({ a: A.clip, box, at, how });
  for (const box of boxes) {
    if (!box.k && by.acc) { put(box, "base", "foot-left", "foot-right"); for (const at of A.clip.over) clip(box, add(at, [0, 0, -high])); }
    for (const at of A.clip.over) clip(box, at);
    if (boxes.some(b => b.key === beside(box, 1) && b.k === box.k)) clip(box, A.clip.beside, { side: -1 });
    const n = boxes.filter(b => b.key === box.key).length; if (box.k < n - 1) continue;
    if (playHandled(by, n)) put(box, "cover-handle", "handle", "handle-lock"); else put(box, "cover-plain");
    if (by.tie && !boxes.some(b => b.j)) put(box, "tie", "pin");
  }
  return out;
}
// How many of each accessory the wall takes: {n: {its id: how many}, spare}. It is what is drawn, and spare plain covers: one for each column that has a tie and a handle both, for the tie's screws go in past that one, and it is on whenever the column isn't carried
function playCounts() {
  const n = {}, on = id => new Set(PL.joins.filter(({ a }) => a.id === id).map(({ box }) => box)), tied = on("tie"), spare = [...on("cover-handle")].filter(box => tied.has(box)).length;
  for (const { a } of PL.joins) n[a.id] = (n[a.id] || 0) + 1; if (spare) n["cover-plain"] = (n["cover-plain"] || 0) + spare; return { n, spare };
}

// ------------------------------------------------------------------ what is drawn
const playPart = async (p, i, j, z, at, how = p) => { const to = playAt(i, j, at), base = to.off(z); return { m: await mesh(p.view || p.file, { flip: how.flip, stand: how.stand, side: how.side, turn: to.turn }), off: base, base, id: p.id, groups: p.groups, name: p.name, col: hex(p.color) }; };
const playJoinItem = async ({ a, box, at, how }) => ({ ...await playPart(a, box.i, box.j, box.z, at, how), box, acc: a });
const knobSeen = p => isFront(p) || /^(Card|Knob|Knob's bar)$/.test(p.name);      // of a shut drawer: the rest of its knob is behind the front
// What of a part turns or locks with the knob (knobTurn()), in the wall's own place: by: its drawer's place in the frame
const playKnob = (p, i, j, z, by, base) => { const way = v => j ? [-v[0], -v[1], v[2]] : v; return { at: base, turns: p.turns && { ...p.turns, axis: way(p.turns.axis), about: playAt(i, j, add(by, p.turns.about)).off(z) }, locks: p.locks && way(p.locks) }; };
// The items of one frame and its drawers, shut. ghost: the frame and the drawers' fronts, see-through, in the caliber's colour
async function playBoxItems({ frame, i, j, z }, ghost) {
  const jobs = [], first = playCal(frame.drawers[0].id), seen = p => ghost ? knobSeen(p) : !SH.on || !/deck|pad|strip|cord/i.test(p.name), look = it => Object.assign(it, ghost ? { alpha: 0.38, ghost, col: hex(first.color) } : SH.on ? { col: SLATE } : {});
  for (const p of first.parts) if (!p.with_drawer) jobs.push(playPart(p, i, j, z, p.at).then(look));
  frame.drawers.forEach((d, n) => {
    const c = playCal(d.id), by = drawersOf(c)[n], own = { d, drawer: n, slides: 1 }, row = (c.print_parts || []).find(r => r.file === c.files.insert) || c, tray = { file: c.files.insert, id: "tray", groups: row.groups, name: "Tray", color: row.color || c.color };
    for (const p of [tray, ...c.parts.filter(p => p.with_drawer)]) if (seen(p)) jobs.push(playPart(p, i, j, z, add(by, p.at || NOWHERE)).then(it => Object.assign(look(it), own, { slides: p.slides ?? 1, side: p.side < 0 ? -1 : 1 }, (p.turns || p.locks) && { part: playKnob(p, i, j, z, by, it.base) })));
    if ((PL.rounds || SH.on) && !ghost && c.holes && c.cartridge) { const at = playAt(i, j, by), base = at.off(z); jobs.push(...roundsAt(c, c.holes.length, base, { ...own, kind: "rounds", base }, at.turn).map(it => SH.on ? veil(it, 0.5) : it)); }
  });
  return Promise.all(jobs);
}
const playPut = it => { if (it.d) putOut(it, { open: set.calibers[0].open.map(v => it.box.j ? -v : v) }, it.d.open); };      // a drawer's part, as far out as the drawer is, its knob turned before that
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
  const joins = playJoins(boxes), jobs = [...boxes.map(box => playBoxItems(box).then(list => { for (const it of list) it.box = box; return list; })), Promise.all(joins.map(playJoinItem))];
  const slow = setTimeout(() => t === PL.token && mode === "playground" && status("Loading the frames…"), 250);
  let lists;
  try { lists = await Promise.all(jobs); } catch (err) { if (t === PL.token && mode === "playground") playBlank("Couldn’t load it"), loadFailed(err, () => playBuild(reframe, says)); return; } finally { clearTimeout(slow); }
  if (t !== PL.token || mode !== "playground") return;
  status("");
  for (const it of PL.items) feltDrop(it);
  if (!SH.on) shelfDrop();
  Object.assign(PL, { boxes, joins, cut: editFlags().length > 0, items: lists.flat(), hover: null, ghost: [], ghostSig: null });
  const reach = new Map(boxes.map(b => [b, []]));      // how far each frame goes with its drawers shut and what is on it, and its fronts
  for (const it of PL.items) if (it.kind !== "rounds") { const b = boxOf(it); reach.get(it.box).push(b); if (isFront(it)) it.box.drawers[it.drawer].front = b; }
  for (const box of boxes) box.outline = around(reach.get(box));
  PL.items.forEach(playPut); playTiles(); playShelf(); playMarkFit();
  playScene(); Pieces.settle();
  playPanel(); playHash(); PL.built = t;
  if (reframe) frameAll(false); else relayout();
  if (PL.mark) playMarkShow(); else if (PL.last) playHover(PL.last);
  if (says) status(says, 8000);
  shelfSoon();
}
// What a shut drawer has in it can't be seen, nor what a frame has round it while all of its drawers are shut, unless the wall is see-through, cut open, under Stress or shown with its friction, or a part was changed in the Editor (cut: it can have a hole): left out, a big wall turns as
// smoothly as a small one (a tray has five times the triangles of its frame)
const INNER = /^(Runner's spring|Divider's cords)$/;
const playShut = it => (it.d ? it.d.open < 0.01 && !knobSeen(it) : INNER.test(it.name) && it.box?.drawers.every(({ d }) => d.open < 0.01)) && !SH.on && !Friction.on && !LOOK.ghost && !PL.cut && !$("sec").value;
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
// A drawer's front and what is out behind it: [[lo, hi], …], the front first
function playDrawerBoxes({ aabb: [a, b], j }, { d, front: [lo, hi] }) {
  const s = j ? 1 : -1, y = s * d.open, at = [[lo[0], lo[1] + y, lo[2]], [hi[0], hi[1] + y, hi[2]]];
  return d.open ? [at, j ? [[lo[0], b[1], lo[2]], [hi[0], at[1][1], hi[2]]] : [[lo[0], at[0][1], lo[2]], [hi[0], a[1], hi[2]]]] : [at];
}
// What is under the pointer, for the tool that is chosen: {box, n: the drawer there, p: the point, drawer, front: it is on the drawer itself, on its front}, and for Add {key: the column the next frame goes on}
function playTarget(e) {
  if (!PL.dims || !cam.free) return null;              // the wall isn't there yet
  const ray = rayAt(e); let best = null; const look = (h, more) => { if (h && (!best || h.t < best.t)) best = { t: h.t, face: h.n, ...more }; };
  for (const box of PL.boxes) {
    look(hitAABB(ray, ...box.aabb), { box });
    for (const own of box.drawers) playDrawerBoxes(box, own).forEach((b, i) => look(hitAABB(ray, ...b), { box, n: own.n, drawer: true, front: !i }));
  }
  if (!best && ray.d[2] < -1e-6) {                     // the grid
    const z = playFloor(), t = (z - ray.o[2]) / ray.d[2], p = ray.o.map((o, a) => o + t * ray.d[a]), cell = PL.cells.find(c => p[0] >= c.lo[0] && p[0] <= c.hi[0] && p[1] >= c.lo[1] && p[1] <= c.hi[1]);
    return cell ? { key: `${cell.i},${cell.j}` } : null;
  }
  if (!best) return null;
  const { box, face, drawer, front } = best, p = ray.o.map((v, a) => v + best.t * ray.d[a]), far = ({ front: [lo, hi] }) => Math.abs((lo[2] + hi[2]) / 2 - p[2]);
  const n = best.n ?? box.drawers.reduce((a, b) => far(b) < far(a) ? b : a).n, tg = { box, n, p, drawer, front };      // on the frame: the drawer at that height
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
function playDo(f, says) {                             // a change, undoable; says: a line about it, once it is there
  glideEnd(); playKeep(playSerial());
  f(); return playBuild(false, says);
}
function playAct(tg) {                                 // the chosen tool, there
  const tok = playTok(), c = playCal(tok); if (!tg || !c) return;
  if (PL.tool === "add") {
    if (!tg.key) return; const most = set.accessories.handle_frames;
    if (!playRoom(tg.key)) { status(`A column is at most ${PLAY_HIGH} frames high here`, 2500); return; }
    return playDo(() => PL.cols.set(tg.key, [...playCol(tg.key), playFrame(tok)]), PL.handle && playCol(tg.key).length === most && `The handle carries ${most === 2 ? "two" : most} frames at most: this column has a plain cover now`);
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
  wallSays(); redraw();
}
function playPull(box, n, more) {                      // for parts.js: a drawer that is pulled, undone in one go
  const { d, c } = box.drawers[n]; let was;
  return { stops: stopsOf(c), knob: c.parts.some(p => p.turns), mm: d.open, ...more, start() { was = playSerial(); playKeep(was); PL.last = null; if (!PL.mark) playHover(null); }, set(mm) { playSlide(box, n, mm); shelfSoon(); },
    done() { if (playSerial() === was && PL.undo[PL.undo.length - 1] === was) PL.undo.pop(); playHash(); wallSays(); wallTell(); if (PL.mark) playMarkShow(); else if (this.e?.pointerType === "mouse" && !PL.last) Object.assign(PL, { last: this.e, pulled: { e: this.e, box, n } }); } };      // the pointer rests on it: O is for this drawer
}
function playDrawerAt(e) {                             // the drawer under the pointer (drawerPull()); a finger pulls it by its front: beside that, it turns the view
  const tg = playTarget(e); if (!tg || !tg.drawer || e.pointerType !== "mouse" && !tg.front) return null;
  return playPull(tg.box, tg.n, { p: tg.p, a: [0, tg.box.j ? 1 : -1, 0], x: e.clientX, y: e.clientY });
}
function playDrawerKey() {                             // the O key: the drawer the arrows or the pointer are at
  const e = PL.last, was = PL.pulled, again = was && was.e === e && PL.boxes.includes(was.box), tg = PL.mark ? playMarkAt() : again ? was : e && playTarget(e); if (!tg || !tg.box) { status("Point at a drawer first", 1800); return; }      // again: the pointer hasn't moved since, but the drawer has gone from under it
  glideEnd(); const H = playPull(tg.box, tg.n); H.start(); if (!PL.mark) Object.assign(PL, { last: e, pulled: { e, box: tg.box, n: tg.n } }); drawerSwing(H);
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
  const D = PL.dims, A = set.accessories, c = playCal(playTok()), high = c.layer_pitch, front = D.y0 - Math.min(...c.parts.filter(onFront).map(p => p.at[1])), whole = v => Math.max(0, Math.floor(v + 1e-9));
  const cols = whole(S[0] / D.P), bare = D.y1 - D.y0 + (PL.acc ? A.foot_out : front), two = S[1] >= 2 * bare, tie = PL.tie && !two, depth = bare + (tie ? A.tie_out[0] : 0), rows = two ? 2 : Math.min(1, whole(S[1] / depth));      // the bases' feet, or else the fronts, stand out furthest, and a tie behind; two rows have none
  const held = n => PL.handle && n <= A.handle_frames, takes = n => (PL.acc ? A.base_t : 0) + n * high + A.cover_t + Math.max(tie ? A.tie_out[1] : 0, held(n) ? A.handle_up : 0) <= S[2] + 1e-9, levels = Array.from({ length: A.column }, (_, i) => i + 1).findLast(takes) || 0;
  return { cols, levels, more: levels === A.column && takes(levels + 1), rows, n: cols * levels * rows, depth, tie, handle: held(levels || 1) };
}

// ------------------------------------------------------------------ what the card has to say, and its faces
// {frames, rounds, sum (wallPrints()), calibers: [{c, kind: in words, n: drawers, each: rounds in one}], size, kinds: how many frames for two, for one, joins: [[name, how many]], bought: [how many, and what] for the bases and ties, cord, strip: mm, pad: cm², silica: g}
function wallFacts() {
  const per = new Map(), joins = new Map(), A = set.accessories, { n: many } = playCounts(), out = { frames: PL.boxes.length, rounds: 0, sum: wallPrints().sum, kinds: [0, 0], cord: 0, strip: 0, pad: 0, silica: 0 }, o = playOutline();
  for (const [id, k] of Object.entries(many)) { const { name } = A.items.find(a => a.id === id); joins.set(name, (joins.get(name) || 0) + k); }
  const foam = (c, drawer) => { for (const r of c.print_parts) if (r.mat === "foam" && !r.once && (r.per === "drawer") === drawer) { if (r.length_mm) out[/strip/i.test(r.name) ? "strip" : "cord"] += r.length_mm; out.pad += r.area_cm2 || 0; } };
  for (const { drawers } of PL.boxes) {
    out.kinds[drawers.length > 1 ? 0 : 1]++; foam(drawers[0].c, false);
    for (const { d, c } of drawers) {
      const n = drawersOf(c).length, row = per.get(d.id) || { c, kind: kindSay(playKind(d.id)), n: 0, each: c.capacity / n }; row.n++; per.set(d.id, row); out.rounds += row.each; out.silica += c.silica_g / n; foam(c, true);
    }
  }
  return { ...out, calibers: [...per.values()], joins: [...joins], bought: A.buy.flatMap(b => many[b.for] ? [`${b.n * many[b.for]} ${b.what}`] : []), size: o ? sub(o[1], o[0]) : NOWHERE };
}
const wallBuys = W => [["Seal cord", W.cord && `${(W.cord / 1000).toFixed(2)} m, 3 mm round`], ["Seal strip", W.strip && `${(W.strip / 1000).toFixed(2)} m, 6 × 3 mm`], ["Foam pads", W.pad && `${W.pad.toFixed(0)} cm² of 6.35 mm sheet`], ["Silica gel", W.silica && `${g1(W.silica)} g, a cassette in every drawer`]].filter(r => r[1]);
function wallNotes() {                                 // what to know before building it, a sentence or two each
  const A = set.accessories, high = Math.max(0, ...PL.boxes.map(b => b.k + 1)), back = PL.boxes.some(b => b.j), [near, far] = A.tie_gap, held = "one drawer at a time, to its first stop only, your other hand on the frame", pulls = PL.boxes.flatMap(b => b.drawers).filter(({ c }) => c.front === "pull").map(({ c }) => A.sums.opens_n.pull[c.bay]); if (!high) return [];
  return [
    "Whether it stands is by our sums, each column by itself and every drawer full, whether you show the rounds or not. One that isn’t tied is also summed with fewer rounds in its drawers, as they are worst for it: “It stands, full” means that with fewer a light pull, drawing a drawer out, or nothing more, tips it.",
    "The sums have every drawer in its frame: a column with one left out tips sooner.",
    playTied() ? `A wall tie reaches a wall ${near} to ${far} mm behind its frame. It carries no weight: the floor or a board does. Until it is screwed there, open ${held}.` : `A column that isn’t tied has both feet pulled out: open ${held}${back ? "" : ", or tie it to the wall"}.`,
    pulls.length && `Hold it above all with pull fronts. A pull front takes up to ${Math.max(...pulls).toFixed(0)} N to open, and ${PL.acc ? `with few rounds in an untied column ${A.tipping.opening_n.pull[Math.min(high, A.column) - 1].toFixed(0)} N can tip it` : "without feet a column tips more easily still"}.`,
    back && "Two rows are two walls, back to back: nothing ties or clips one to the other.",
    high > A.column && `The sums stop at ${A.column} frames in a column: they don’t cover one of ${high}.`,
    !PL.acc && "The sums are for columns on their bases: without one, hold a column for as long as a drawer is out.",
  ].filter(Boolean);
}

// ------------------------------------------------------------------ whether it stands
// The generator's sum for a column under a plain cover, drawn() in checks_wall.py, from the config's numbers alone (accessories.sums, a caliber's loads and rounds_z). The two must say the same: the site's test runs both.
// mix: its frames from the bottom up, [{c: playCal()'s, n: 0 the lower drawer, out: mm, rows: how many rows of its rounds are there, from its front, or rounds: how many, front row first; all of them unless it says so}]
// board: it stands on one that is only there from this y to that one: its front edge is one more line to tip over, and so is its rear one, over which nothing has to lean first
// -> {g, y: what it weighs, free, and where its middle is; spare_mm: free, its feet out: how far its middle is behind the line it tips over, edge: "board" when that is one of the board's, back: its rear one, a_pull_tips_it_n: the pull forward at an open drawer that is enough for that, opening_spare_n: how much more it takes at a shut drawer than opens that one, the least of all that are shut: below 0 it can tip as the drawer opens, at_the_tie_n, and_pulled_n: tied, its feet in: what
// the tie holds, and with a pull at a drawer besides, board_mm: how far its middle is from the board's nearer edge}. Both pulls are null while every drawer is shut, opening_spare_n while none is
const G_N = 9.81e-3;                                   // N a gram weighs
function columnSum(mix, [from, to] = [-Infinity, Infinity]) {
  const { loads: L, hand, ground, runners_go, free, tied, opens_n } = set.accessories.sums, pitch = set.calibers[0].layer_pitch, top = (mix.length - 1) * pitch, parts = [[L.base, 0, 0], [L["cover-plain"], 0, top]], hands = [], shut = [];      // parts: each one's load, [g, y, z of its middle], how far out, how far up
  mix.forEach((drawers, k) => {
    const small = drawers.some(({ c }) => drawersOf(c).length > 1); parts.push([L.frame, 0, k * pitch]); if (small) parts.push([L.divider, 0, k * pitch]);
    for (const { c, n, out, rows = Infinity, rounds = Infinity } of drawers) {
      const up = k * pitch + drawersOf(c)[n][2], last = [...new Set(c.holes.map(h => h[1]))].sort((a, b) => a - b).slice(0, rows).at(-1) ?? -Infinity, ys = c.holes.map(h => h[1]).filter(y => y <= last).slice(0, rounds);
      parts.push([c.loads[c.front], out, up], [[ys.length * c.round_g, ys.reduce((a, y) => a + y, 0) / Math.max(1, ys.length), c.rounds_z], out, up], [L.runners, Math.min(out, runners_go), up], [L.springs, 0, up]);
      const bay = small ? "small" : "tall", at = hand[bay] + up - ground; if (out) hands.push(at); else shut.push([at, opens_n[c.front][bay]]);
    }
  });
  const behind = (feet, line, leans) => {              // -> [its weight, g, how far its middle is behind that line while it leans so much]
    const [g, y, z] = [...parts, [L[feet], 0, 0]].reduce((a, [[m, y, z], out, up]) => [a[0] + m, a[1] + m * (y - out), a[2] + m * (z + up)], [0, 0, 0]); return [g, (y - leans * (z - ground * g)) / g - line, y / g];
  };
  const [g, ahead, y] = behind("feet-out", Math.max(free.line, from), free.leans_a_metre / 1000), behindIt = to - y, arm = tied.z - ground + top, [heavy, back] = behind("feet-in", tied.line, tied.gives / arm), holds = Math.max(0, -back * heavy * G_N / arm), high = hands.length ? Math.max(...hands) : null;
  return { g, y, spare_mm: Math.min(ahead, behindIt), edge: behindIt < ahead || from > free.line ? "board" : "feet", back: behindIt < ahead, a_pull_tips_it_n: high && Math.max(0, ahead * g * G_N / high), opening_spare_n: shut.length ? Math.min(...shut.map(([at, n]) => ahead * g * G_N / at - n)) : null, at_the_tie_n: holds, and_pulled_n: high && holds + tied.pulled_n * high / arm, board_mm: Math.min(y - from, to - y) };
}
// The same column with the rounds in it that are worst for it, free: a row does it harm as far as its middle is in front of the line that the column tips over, and that is each row's own matter, so there are only the front ones that are
function worstFill(mix, [from] = [-Infinity]) {
  const { ground, free } = set.accessories.sums, pitch = set.calibers[0].layer_pitch;
  return mix.map((drawers, k) => drawers.map(d => ({ ...d, rows: new Set(d.c.holes.map(h => h[1]).filter(y => y - d.out - free.leans_a_metre / 1000 * (d.c.rounds_z + k * pitch + drawersOf(d.c)[d.n][2] - ground) < Math.max(free.line, from))).size })));
}
// The least that moves a drawer is its drag (friction.js), the more the further out and the more is in it; a shut knob front asks its click first (a pull front's strip and click are in opens_n). Is such a pull enough to tip the column?
// -> {out: at a drawer that is out, shut: at a shut knob front}. mix: columnSum()'s; fills: the drawer that is pulled is tried with every number of its rows, not only with what mix has
function pulledOver(mix, board, fills) {
  const { hand, ground, opens_n } = set.accessories.sums, pitch = set.calibers[0].layer_pitch, said = { out: false, shut: false }, bay = k => mix[k].some(({ c }) => drawersOf(c).length > 1) ? "small" : "tall", high = (d, k) => hand[bay(k)] + k * pitch + drawersOf(d.c)[d.n][2] - ground;
  mix.forEach((drawers, k) => drawers.forEach(d => {
    if (!d.out && d.c.front !== "knob") return;
    const ys = [...new Set(d.c.holes.map(h => h[1]))].sort((a, b) => a - b);
    for (const rows of fills ? Array.from({ length: ys.length + 1 }, (_, n) => n) : [d.rows ?? ys.length]) {
      const pulled = { ...d, rows, out: d.out || 1e-9 }, as = mix.map((f, j) => j !== k ? f : f.map(e => e === d ? pulled : e)), top = Math.max(...as.flatMap((f, j) => f.filter(e => e.out).map(e => high(e, j))));      // shut: as good as, so that the sum says what a pull at it would take
      const tips = columnSum(as, board).a_pull_tips_it_n * top / high(d, k), rounds = Math.min(d.rounds ?? Infinity, d.c.holes.filter(h => ys.indexOf(h[1]) < rows).length);
      if (tips <= pressNow({ c: d.c, out: d.out, rounds }).drag + (d.out ? 0 : opens_n.knob[bay(k)])) said[d.out ? "out" : "shut"] = true;
    }
  }));
  return said;
}
const standsHow = s => s.spare_mm < 0 ? "tips" : s.a_pull_tips_it_n !== null && s.a_pull_tips_it_n < set.accessories.sums.barely_n ? "barely" : "stands";      // free, in a word
// How a column stands (columnHow(): any one, mix: columnSum()'s; based: on its base), in the Playground as it is drawn, every drawer full, its handle's cover counted as the lighter plain one: {key, tied, how: "tips", "bare" (no base: tips easily, there is no sum), "high" (more than the sums cover),
// "gives" (more than the tie holds), "barely", "drawn" (only drawing a drawer out can tip it: pulledOver()), "full" (it stands, but not with every filling: least, the worst one's sum), "drawnfew" (the same, by drawing out) or "stands", stands, out: which of accessories.tipping it is like ("one-first", …; "": shut), opens: free, the pull that opens one of its shut drawers can tip it, ...columnSum()'s}
const playVerdict = key => columnHow(playCol(key).map(f => f.drawers.map((d, n) => ({ c: playCal(d.id), n, out: outAt(d.open) }))), { key, tied: playTied(), based: PL.acc, board: shelfEdges(+key.split(",")[1]) });
// only: with the rounds that mix has and no others; pulls: N that its tie is really pulled with (Try it). A tie holds a column at a wall, not on a board: past its edge it is told as a free one
function columnHow(mix, { key, tied, based, board, only, pulls }) {
  const A = set.accessories, open = mix.flat().map(d => d.out).filter(mm => mm > 0), out = open.length && `${open.length > 1 ? "all" : "one"}-${Math.max(...open) > stopsOf(set.calibers[0])[0] + 0.5 ? "full" : "first"}`;
  const sum = based && mix.length <= A.column ? columnSum(mix, board) : {}, past = tied && sum.board_mm < 0, least = !tied && !only && sum.spare_mm !== undefined && standsHow(sum) === "stands" ? columnSum(worstFill(mix, board), board) : null;
  if (past && sum.edge !== "board") Object.assign(sum, { spare_mm: sum.board_mm, edge: "board", back: false });
  if (pulls !== undefined) sum.at_the_tie_n = sum.and_pulled_n = pulls;
  const drawn = !tied && sum.spare_mm !== undefined ? pulledOver(mix, board) : {}, few = least ? pulledOver(worstFill(mix, board), board, true) : {};      // free, what a pull does: as it is, and with fewer rounds
  const how = !based ? "bare" : mix.length > A.column ? "high" : past ? "tips" : !tied ? standsHow(sum) !== "stands" ? standsHow(sum) : drawn.out ? "drawn" : least && standsHow(least) !== "stands" ? "full" : few.out ? "drawnfew" : "stands" : Math.max(sum.at_the_tie_n, sum.and_pulled_n) > A.sums.tied.holds_n ? "gives" : "stands";
  return { key, tied, based, how, stands: how === "stands", out: out || "", least, opens: !!(drawn.shut || few.shut) || !tied && (least || sum).opening_spare_n < 0, ...sum };
}
// The wall's: the worst that any of its columns is, first the word that everything hangs on: {title, say, bad: it doesn't stand, care: it does, but for what is said}; null: there is no wall
const WORST = ["tips", "bare", "high", "gives", "barely", "drawn", "full", "drawnfew", "stands"];
const wallVerdict = () => columnsSay([...PL.cols.keys()].filter(k => playCol(k).length).map(playVerdict), playTied(), PL.tie);
// all: playVerdict()'s, or Try it's own; tied: every column is; wants: ties are asked for, whether or not they can be had
function columnsSay(all, tied, wants = tied) {
  const how = WORST.find(w => all.some(v => v.how === w)), these = all.filter(v => v.how === how), A = set.accessories; if (!how) return null;
  const least = k => Math.min(...these.map(v => v[k])), most = Math.max(...these.map(v => Math.max(v.at_the_tie_n, v.and_pulled_n))), rows = new Set(all.map(v => v.key.split(",")[1])), newton = n => `${n.toFixed(n < 9.95 ? 1 : 0)} N`;
  const at = v => { const [i, j] = v.key.split(","); return { j, n: all.map(v => v.key).filter(k => k.endsWith("," + j)).map(parseFloat).sort((a, b) => a - b).indexOf(+i) + 1 }; };      // counted from the left, seen from the front
  const some = these.map(at), one = rows.size > 1 ? ` in the ${+some[0].j ? "back" : "front"} row` : "", who = all.length === 1 ? "It" : these.length === all.length ? "Every column" : these.length === 1 ? `Column ${some[0].n}${one}` : rows.size > 1 ? `${these.length} columns` : `Columns ${some.map(a => a.n).sort((a, b) => a - b).join(", ").replace(/, (\d+)$/, " and $1")}`;
  const many = these.length > 1 && these.length < all.length, low = who[0].toLowerCase() + who.slice(1), shuts = `${these.some(v => /^all/.test(v.out)) ? "all but one" : "a drawer"}${these.length > 1 ? " in each" : ""}`, less = `Shut ${shuts}${rows.size > 1 || wants ? "" : `, or tie ${these.length > 1 ? "them" : "it"}`}.`;
  const open = all.filter(v => v.out), more = open.length > 1 || open.some(v => /^all/.test(v.out)), far = open.some(v => /full$/.test(v.out)), few = these.some(v => v.least?.spare_mm < 0);      // more, far: what breaks the rule for a free wall, one drawer at a time, to its first stop: a second drawer, in the same column or another; one that is further out. The card has few words: with fewer rounds it says the half that is broken, the notes say both
  const opens = these.some(v => v.opens);      // opens: a pull front, by the generator's sum for a shut column (opening() in checks_wall.py); a knob front, by its click and drag (pulledOver())
  const loose = WORST.find(w => these.some(v => v.based && v.how === "stands" && standsHow(v) === w));      // how it stood if its ties weren't screwed on yet
  const worst = these.reduce((a, b) => b.spare_mm < a.spare_mm ? b : a);      // the one that is furthest over
  const rule = [(more || !far) && "One drawer at a time.", far && "First stop only."].filter(Boolean).join(" ");
  return { how, bad: how !== "stands", ...{
    tips: { title: "It tips", say: `${who} ${many ? "fall" : "falls"} ${worst.back ? "backward" : "forward"}, ${-worst.spare_mm < 1 ? "less than 1" : (-worst.spare_mm).toFixed(0)} mm past ${worst.edge === "board" ? "the board’s edge" : many ? "their feet" : "its feet"}. ${worst.edge === "board" ? "Use a deeper board." : less}` },
    bare: { title: "It tips easily", say: "No base, no feet. Hold it as a drawer opens, until it shuts." },
    high: { title: "Too high to judge", say: `Our sums stop at ${A.column} frames in a column. ${who} ${many ? "have" : "has"} more.` },
    gives: { title: "Too much for the tie", say: `${who} ${many ? "pull" : "pulls"} it with ${newton(most)}. It is meant to hold ${newton(A.sums.tied.holds_n)}. Shut a drawer.` },
    barely: { title: "It barely stands", say: `A light pull, ${newton(least("a_pull_tips_it_n"))}, tips ${low}: hold it, and shut ${shuts}.` },
    drawn: { title: "It barely stands", say: `Drawing out can tip ${low}: hold it, and shut ${these.length > 1 || these.some(v => /^all/.test(v.out)) ? "the drawers" : "the drawer"}.` },
    full: { title: "It stands, full", say: `Half-empty, ${few ? `${low} ${many ? "tip" : "tips"}` : `a light pull tips ${low}`}: hold it. ${rule}` },
    drawnfew: { title: "It stands, full", say: `Half-empty, drawing out tips ${low}: hold it. ${rule}` },
    stands: tied ? { title: "It stands, tied", care: loose !== "stands", say: loose === "stands" ? "Screwed to the wall, the tie holds it with any drawer out." : `Until the tie is screwed to the wall, ${loose === "tips" ? "it tips as it is" : "a light pull tips it"}.` }
      : opens ? { title: "It stands", care: true, say: "Hold it: opening a drawer can tip it. One drawer, to its first stop." }
      : more || far ? { title: "It stands", care: true, say: "Free, hold the frame: only one drawer, to its first stop." }
      : { title: "It stands", say: rows.size > 1 && wants ? "Back to back, untied: hold the frame. One drawer, to its first stop." : "Untied: hold the frame. One drawer at a time, to its first stop." },
  }[how] };
}
// The main face from its top: whether it stands, and what of it, what Stress says, whether the shelf is too small (by how much is under Options); the figures, unless Stress or the shelf has the room: they are under Frames too. While another
// face is shown, or the card is put away, what is wrong stands under the card's title. While a drawer is in the hand or on its way (inHand()), each line keeps the height it has: a longer one is whole once the drawer is at rest
function wallSays() {
  const v = wallVerdict(), load = shelfVerdict(), sign = icon("alert"), line = load ? `${load.bad ? sign : ""}<span>${esc(load.text)}</span>` : v ? "" : "Pick a caliber, then a tile on the grid.", o = PL.shelf && playOutline(), big = !!o && sub(o[1], o[0]).some((v, k) => v > PL.shelf[k] + 0.005), put = (id, html) => { refresh(id, html); $(id).hidden = !html; };
  sameHigh(["wname", "wtell", "wsay"], inHand());
  refresh("wname", v ? `${v.bad ? sign : ""}<span>${v.title}</span>` : "No frames yet"); put("wtell", v ? `${v.care ? sign : ""}<span>${v.say}</span>` : ""); put("wsay", line); $("wtell").classList.toggle("bad", !!(v?.bad || v?.care)); $("wsay").classList.toggle("bad", !!load?.bad); $("wfigs").hidden = !v || big || !!load; refresh("wwarn", big ? `<p class="warn">${sign}<span>Too big for the shelf.</span></p>` : "");
  wrongSays((v?.bad || v?.care ? `<p>${sign}<span><b>${v.title}.</b> ${v.say}</span></p>` : "") + (load ? `<p>${line}</p>` : ""), inHand());
}
// What is wrong, under the title of a face that hides the main one; Try it's too. hold: a drawer is in the hand, so what goes away leaves its room. Where the card can't grow, the face goes up by as much: a switch that brought it stays under the finger
function wrongSays(html, hold) {
  const e = $("wover"), off = !html && (!hold || e.hidden), face = off !== e.hidden && [...$("card").querySelectorAll(".face")].find(f => f.offsetHeight), top = face && face.getBoundingClientRect().top - $("card").getBoundingClientRect().top, high = face && face.clientHeight;
  if (html || !hold) refresh("wover", html); e.style.visibility = html ? "" : "hidden"; e.hidden = off; if (face && face.clientHeight !== high) face.scrollTop += face.getBoundingClientRect().top - $("card").getBoundingClientRect().top - top;
}
function sameHigh(ids, on) { for (const id of ids) { const e = $(id), high = on && !e.style.height && e.getBoundingClientRect().height; if (!on) e.style.height = ""; else if (high) e.style.height = high + "px"; } }      // on: each keeps the height that it has
function wallTell() { const v = wallVerdict(), said = v ? `${v.title}. ${v.say}` : ""; if (said !== PL.told) $("bsaid").textContent = PL.told = said; }      // aloud, once a drawer is where it goes
const playBack = () => { $("pundo").disabled = !PL.undo.length; $("pclear").disabled = !PL.cols.size; };
const playBlank = title => { refresh("wname", title); for (const id of ["wtell", "wsay", "wover", "wrow"]) $(id).hidden = true; refresh("wwarn", ""); playBack(); };      // no wall there to say anything about
function playPanel() {                                 // the main face, and the one on screen: the others are filled when they open
  const W = wallFacts(), { frames: n, rounds, sum } = W;
  refresh("wfigs", n ? `<span><b>${n}</b> ${n > 1 ? "frames" : "frame"}</span><span><b>${rounds}</b> rounds</span><span><b>${hm(sum.t)}</b> printing</span>` : ""); $("wrow").hidden = !n; $("wstress").hidden = !SH.on;
  playBack(); shelfSays(); wallTell(); playFace(W);
}
function playFace(W = wallFacts()) {
  if (Card.at === "frames") framesFace(W); else if (Card.at === "prints") printList(); else if (Card.at === "options") optionsFace(W);
}
document.addEventListener("face", ({ detail: { at, was } }) => { if (mode !== "playground" || PL.product !== PRODUCT.id || !PL.built) return; playFace(); if (at === "prints" || was === "prints") playHash(); });
function framesFace(W) {                               // the face "frames": which calibers, how big, what of, and what to know before building it
  const { frames: n, rounds, sum, size, kinds: [two, one] } = W, row = (name, more, ...td) => `<tr><th scope="row">${name}<small>${esc(more)}</small></th><td>${td.join("</td><td>")}</td></tr>`;
  fill($("play"), !n ? `<p class="soft">No frames yet. Pick a caliber, then a tile on the grid: a frame comes with its drawers, two small ones or a tall one. The next goes on top of a frame, beside it or behind it, wherever you pick it.</p>` : `<p class="lead">Holds ${plural(rounds, "round")}. Printing it takes ${hm(sum.t)} and ${g1(printed(sum))} g of filament.</p>
    <table class="parts"><thead><tr><th>Caliber</th><th>Drawers</th><th>Rounds</th></tr></thead><tbody>
    ${W.calibers.map(p => row(swatch(p.c.color) + esc(p.c.name), p.kind, p.n, p.n * p.each)).join("")}</tbody></table>
    <div>${facts([
      ["Size", `${size.map(v => v.toFixed(1)).join(" × ")} mm`],
      ["Frames", [two && `${two} for two small drawers`, one && `${one} for a tall one`].filter(Boolean).join("<br>")],
      ["Filament", `${g1(sum.PLA)} g of PLA<br>${g1(sum.PETG)} g of PETG`],
      ["Goes with them", W.joins.map(([name, k]) => `${k} × ${esc(name)}`).join("<br>")],
      ["To buy for them", W.bought.map(esc).join("<br>")],
      ...wallBuys(W),
    ], false)}</div>
    <section class="stack" id="wnotes"><h3>Before you build it</h3>${wallNotes().map(t => `<p class="note">${t}</p>`).join("")}
    <p class="note">The times are the slicer’s for a ${plan.nozzle} mm nozzle, one print after another, without the test pieces. Nothing of it has been printed yet.</p></section>`);
}
function optionsFace({ frames: n, size }) {            // the face "options": what goes with its switches, and below them the shelf the wall is to go in
  const most = set.accessories.handle_frames, back = PL.boxes.some(b => b.j), first = PL.boxes[0]?.drawers[0].d.id, kind = first ? playKind(first) : { id: PL.cal, v: PL.variant, front: PL.front };
  $("ptie").disabled = back; $("ptie").checked = PL.tie && !back; fill($("ptiesay"), back ? "Back to back, nothing is tied: there is no wall behind it." : ""); $("ptiesay").hidden = !back;
  fill($("phandlesay"), `The handle carries two frames at most${PL.boxes.some(b => b.k >= most) ? ": a higher column keeps its plain cover" : ""}. <a href="#${PRODUCT.id}/assemble/${kind.id}/${kind.v}/1/${kind.front !== Object.keys(set.fronts)[0] ? kind.front + "," : ""}carry">How to carry it</a>`); $("phandlesay").hidden = !PL.handle;
  const S = PL.shelf, cal = playCal(playTok()), fit = S && cal && playShelfFit(S), over = S && sub(size, S), verdict = (ok, html) => `<p class="verdict ${ok ? "ok" : "no"}">${icon(ok ? "check" : "alert")}<span>${html}</span></p>`;
  fill($("wshelf"), `<h3>Shelf inside, mm</h3>
    <div class="wdh">${WDH.map((k, i) => `<label class="input"><span>${k[0].toUpperCase()}</span><input type="number" min="0" step="1" id="pl-s${i}" inputmode="decimal" aria-label="Shelf ${k}, mm" value="${S ? S[i] : ""}"></label>`).join("")}</div>
    ${S && n ? (over.every(v => v <= 0.005) ? verdict(true, `<b>The wall fits.</b> <span class="soft">${over.map((v, k) => `${(-v).toFixed(1)} mm to spare in ${WDH[k]}`).join(", ")}. Leave room in front to pull the drawers out.</span>`)
      : verdict(false, `<b>Too big by ${over.map((v, k) => v > 0.005 ? `${v.toFixed(1)} mm in ${WDH[k]}` : "").filter(Boolean).join(", ")}.</b> <span class="soft">${plural(PL.over.size, "frame")} past it glow${PL.over.size === 1 ? "s" : ""}.</span>`)) : ""}
    ${fit ? `<p class="soft">It takes <b class="num">${fit.n}</b> ${fit.n === 1 ? "frame" : "frames"}, ${fit.n * cal.capacity} rounds of ${esc(cal.name)}: ${fit.cols} across, ${fit.levels} high${fit.more ? ", as high as the sums go" : ""}${fit.rows === 2 ? ", 2 back to back in a shelf that opens at the back" : ""}${fit.rows ? "" : `; a frame needs ${fit.depth.toFixed(1)} mm of depth`}${PL.acc ? ", on bases and under covers" : ", under covers"}${fit.tie || fit.handle ? `, with ${[fit.tie && "a wall tie", fit.handle && "a handle"].filter(Boolean).join(" and ")} on each column` : ""}.</p>` : ""}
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
for (const [id, key] of [["pvariant", "variant"], ["pfront", "front"]]) $(id).onchange = () => { PL[key] = $(id).value; playHash(); playAim(); playFace(); };
for (const [id, key] of [["prounds", "rounds"], ["pacc", "acc"], ["ptie", "tie"], ["phandle", "handle"]]) $(id).onchange = () => { PL[key] = $(id).checked; playBuild(false); };
$("pundo").onclick = () => { glideEnd(); if (PL.undo.length) { PL.cols = playParse(PL.undo.pop()).cols; playBuild(false); } };
$("pclear").onclick = () => { if (PL.cols.size) playDo(() => PL.cols.clear()); };
canvas.addEventListener("pointermove", e => { if (mode === "playground" && !MS.on && !ptrs.size && !Pieces.choosing && e.pointerType === "mouse") { playHover(e); if (SH.on) shelfHover(e); } });
canvas.addEventListener("pointerleave", () => { if (mode === "playground") playHover(null); });
addEventListener("keydown", e => {
  if (mode === "playground" && (e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z" && !/INPUT|SELECT|TEXTAREA/.test(e.target.tagName)) { e.preventDefault(); $("pundo").click(); }
});
function playEnter(hash, restored) {
  const parts = (hash ? splitHash(hash).rest : "").replace(/^#/, "").split("/"); let says;
  if (parts[0] === "playground" || !restored) {
    const was = PL.product === PRODUCT.id ? playSerial() : null;      // the wall this one takes the place of: Undo brings it back
    if (was === null) { Object.assign(PL, { dims: null, undo: [], items: [], boxes: [], joins: [], cells: [], product: PRODUCT.id, built: 0 }); }
    const layout = parts[0] === "playground" ? parts[1] : undefined, [first, more] = layout ? [] : ((cfg.playground || {}).default || "").split("/"), fl = (parts[2] || more || "").split(",");      // config.json "playground": {"default": "<layout>/<flags>"}
    const { cols, old } = playParse(layout === "-" ? "" : layout || first);
    PL.cols = cols; if (was !== null && was !== playSerial()) playKeep(was); if (old) says = "This wall was made with the old boxes. Its drawers are in frames now.";
    const flag = k => (fl.find(f => f.startsWith(k + ":")) || "").slice(k.length + 1), shelf = flag("s").split("x").map(Number), want = flag("c");
    PL.rounds = fl.includes("r"); PL.acc = !fl.includes("nobase"); PL.tie = !fl.includes("notie"); PL.handle = fl.includes("handle"); if (fl.includes("list")) Card.go("prints"); else if (Card.at === "prints") Card.back(true);
    PL.shelf = shelf.length === 3 && shelf.every(x => x > 0 && x < 1e5) ? shelf : null;
    PL.cal = (playCal(want) || cal && playCal(cal.id) || playCal(PL.cal) || set.calibers[0]).id;      // the one chosen on the page before
    ({ v: PL.variant, front: PL.front } = playKind(`${PL.cal}~${flag("v") || (layout ? "" : currentVariant())}~${flag("f") || (layout ? "" : FRONT.now)}`));      // a wall's address names any other than the standard drawer and the first front
    shelfRead(flag("on"), fl.includes("stress")); if (SH.on) ST.limit = fl.includes("limit");
  }
  if (SH.on && Friction.on) { SH.on = false; shelfSwitch(); }      // the two are never on together: friction was chosen since, on another page
  // the drawers the next ones are: the product's variants (the main view's menu)
  $("pvariant").replaceChildren(...[...$("variant").options].map(o => o.cloneNode(true)));
  $("pfront").replaceChildren(...Object.entries(set.fronts || {}).map(([k, name]) => new Option(name, k))); $("pfront").value = PL.front;
  $("pvariant").value = PL.variant; $("pvariant").hidden = $("pvariant").options.length < 2; if (!PL.boxes.length) playBlank("Loading…");
  $("prounds").checked = PL.rounds; $("pacc").checked = PL.acc; $("ptie").checked = PL.tie; $("phandle").checked = PL.handle; canvas.tabIndex = 0; canvas.setAttribute("aria-label", "The wall: the arrow keys go along it, B to its other row, Enter does what the tool does, O pulls a drawer");
  playCals(); playTool(PL.tool); sync();
  playBuild(!restored, says);
}
function playLeave() { playMarkOff(); Object.assign(PL, { ghost: [], ghostSig: null, hover: null, last: null, pulled: null, told: "" }); canvas.tabIndex = -1; canvas.removeAttribute("aria-label"); canvas.style.cursor = ""; shelfOff(); $("wover").hidden = true; items = playItems(); }
