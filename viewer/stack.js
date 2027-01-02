"use strict";
// What stands where: a product's parts as they are put together, the rounds in them, and the sorter's parts and cases at a moment of a recorded pour. It takes what it needs from config.json and
// asks nothing of the page: the viewer's pages and the home page's cards (site/spin.js) both draw with it.
// ------------------------------------------------------------------ a stack of frames or trays
// The parts of a product stack, shut and together: the tray of every layer (in a frame, one for each of its drawers: c.drawers says where they are), its supports (c.supports: the
// parts between the layers, placed relative to the layer's deck at z = height) and c.parts, drawn on every layer:
// "variants" limits a part to some variants, "front" to one of the fronts a drawer can have (withFront() leaves the other's out), "stand" lays down a part stored in its print pose. A part "with_drawer"
// is there once for each drawer and slides with it, or, with a "slides", only that much of its way (a runner: half). split: the tray as its two halves (c.split): one file drawn twice, the second copy turned round, or
// front and back files. row: the frames stand beside each other. route: it is a caliber's way through a machine. The page then opens
// the drawers and takes things apart (arrange() in parts.js). id and groups are the part's (products/README.md, "Parts"): what the viewer selects by (select.js). base is a part's place, ex how far it goes when apart; of what slides, layer is the frame it is in and drawer which of its drawers, 0 the lowest.
const boxOff = (c, k, row) => row ? [k * c.row_pitch, 0, 0] : [0, 0, k * (c.layer_pitch || 0)];   // frame or tray k: beside or above the first
const drawersOf = c => c.drawers || [[0, 0, 0]];         // a product without them is one drawer, or a tray
const roomFor = c => (c.holes || []).length * drawersOf(c).length;      // how many rounds a frame or a tray takes
const onTop = (c, layers, it) => it.layer === layers - 1 && it.drawer === drawersOf(c).length - 1;      // the last frame's upper drawer: the one that is open first, and the one that comes apart
// How far a part of layer k goes when a stack of trays comes apart: pads, rounds, supports and lids in the order they go in
const LIFT = { tray: 0, part: 26, rounds: 46, support: 90, lid: 118 };
const lifted = (c, kind, k, part) => !c.layer_pitch || c.open ? NOWHERE : twists(c) ? add(kind === "rounds" ? c.explode.rounds : part && part.explode || NOWHERE, nextUp(c, k)) : [0, 0, LIFT[kind] + 128 * k];
// A product with a lid that turns (the pocket can) says its own ways, in c.explode and each part's explode: first the lid turns, then it comes off, and once it is over the heads the rest comes out of the base. next: how far the one on top goes, all the while
const TURNED = .25, CLEAR = .6;                        // f of the way: the lid is turned open; and it is over the heads
const twists = c => !c.open && (c.parts || []).some(p => p.turns), nextUp = (c, k) => c.explode.next.map(v => v * k);
function apartAt(c, it, f) {                           // f, 0 to 1, of the way from together to apart: what putOut() needs
  if (!twists(c)) return { aside: it.ex.map(v => v * f) };
  const turns = it.part && it.part.turns, from = turns ? TURNED : CLEAR, own = Math.max(0, (f - from) / (1 - from)), up = nextUp(c, it.layer);
  return { aside: it.ex.map((v, a) => (v - up[a]) * own + up[a] * f), free: turns ? Math.min(1, f / TURNED) : 0 };
}
// A caliber with only that front's rows, wherever it lists some, and the front's name; a product without fronts: the caliber itself
const withFront = (c, front) => !(c.parts || []).some(p => p.front) ? c : { ...c, front, ...Object.fromEntries(["parts", "print_parts", "print_files"].map(k => [k, c[k].filter(r => !r.front || r.front === front)])), animations: c.animations.map(a => ({ ...a, front, ...Object.fromEntries(["items", "steps"].map(k => [k, a[k].filter(r => !r.front || r.front === front)])) })) };
const partsOf = (c, variant) => (c.parts || []).filter(p => !p.variants || p.variants.includes(variant));
async function productItems(c, variant, layers, { split, row, route } = {}) {
  const sup = c.supports ? c.supports.items : [], parts = partsOf(c, variant), drawers = drawersOf(c), file = c.files[variant];
  const made = (c.print_parts || []).find(p => p.file === file), row1 = made || (c.tray_parts || []).find(p => p.id === "tray") || { id: "tray" };      // its row among the parts; half a tray is the tray
  const tray = !split ? [{ file, name: twists(c) && made ? made.name : c.open || c.layer_pitch ? "Tray" : route ? `Route, ${c.name}` : c.name }]
    : c.split.files.half ? [{ file: c.split.files.half, name: "Tray half" }, { file: c.split.files.half, turn: c.split.turn_about, name: "Tray half" }]
    : [{ file: c.split.files.front, name: "Front half" }, { file: c.split.files.back, name: "Back half" }];
  const load = list => Promise.all(list.map(i => mesh(i.file, i)));
  const [mTray, mSup, mParts] = await Promise.all([tray, sup, parts].map(load)), col = hex((made && made.color ? made : c).color), out = [];
  for (let k = 0; k < layers; k++) {
    const box = boxOff(c, k, row), put = (m, at, color, name, kind, src, more) => { const base = add(box, at), { id, groups } = kind === "tray" ? row1 : src; out.push({ m, src, id, groups, off: base, base, col: color, name, kind, layer: k, ex: lifted(c, kind, k, more && more.part), ...more }); };
    tray.forEach((i, n) => drawers.forEach((at, drawer) => put(mTray[n], at, n ? col.map(v => v * 0.72) : col, i.name, "tray", i, { drawer, slides: +!!c.open, through: route })));
    sup.forEach((i, n) => put(mSup[n], add(i.at, [0, 0, c.height]), hex(i.color), i.name.replace(/, (front|back)$/, ""), i.flip || /lid/i.test(i.name) ? "lid" : "support", i));
    parts.forEach((i, n) => (i.with_drawer ? drawers : [NOWHERE]).forEach((at, nth) => {
      const drawer = i.with_drawer ? nth : undefined, apart = i.explode && (!i.with_drawer ? k === layers - 1 : onTop(c, layers, { layer: k, drawer })) ? i.explode : NOWHERE;
      put(mParts[n], add(at, i.at || NOWHERE), hex(i.color || c.color), (i.name || "Part").replace(/, (front|back)$/, ""), "part", i, { drawer, alpha: i.alpha, part: i, slides: i.with_drawer ? i.slides ?? 1 : 0, ...(c.open && { ex: apart }) });
    }));
  }
  return out;
}

// ------------------------------------------------------------------ a drawer on its way
// Where a drawer is, is one number, mm: over the first of them its knob turns a quarter and nothing else moves; from there on it is how far the drawer is out. One without a knob waits as long: nobody sees 1 mm
const UNLOCK = 1, travel = c => c.open ? Math.hypot(...c.open) : 0, stopsOf = c => c.stops || [travel(c)];      // how far it comes out in all; and where it stops on the way, the last of them all the way out
const freeAt = mm => Math.min(1, mm / UNLOCK), outAt = mm => Math.max(0, Math.min(mm, 2 * (mm - UNLOCK)));      // how far its knob is turned, 0 to 1, and how far it is out by then
const wayTo = (to, f) => f < 0.2 ? f / 0.2 * UNLOCK : UNLOCK + (to - UNLOCK) * (f - 0.2) / 0.8;      // f, 0 to 1, of the way from shut to there: a fifth of it is the knob's
// The knob's parts, k: 0 locked, 1 free. What "turns" does so about its axis, what "locks" is drawn in by it. on: the body that all of it is on, if there is one (an item's: where it is turned and moved to)
function knobTurn(it, k, on) {
  const { turns, locks, at } = it.part || {}; it.body = on;
  if (locks) it.off = it.off.map((v, a) => v + locks[a] * k);
  if (!turns || !k) return;
  const R = turned(turns.axis, turns.free * k), c = add(turns.about, sub(it.off, at)), t = sub(c, carry({ R, t: NOWHERE }, c)); it.body = on ? { R: new Float32Array([0, 3, 6].flatMap(i => carry({ R: on.R, t: NOWHERE }, [...R.slice(i, i + 3)]))), t: carry(on, t) } : { R, t };
}
// An item where it is when its drawer is that many mm on its way; aside: how far it is pulled off its place besides; free: how far its knob is turned
function putOut(it, c, mm, { aside = NOWHERE, free = freeAt(mm), on } = {}) {
  const part = c.open ? outAt(mm) / travel(c) * it.slides : 0; it.off = it.base.map((v, a) => v + (part && c.open[a] * part) + aside[a]); knobTurn(it, free, on);
}

// ------------------------------------------------------------------ rounds
const GRAPHITE = hex("#6E7875"), tipOf = c => hex(c.color).map(v => v * .55 + .45);      // the stand-in rounds: a body like the interface, a tip in their caliber's tint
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
// [cases, bullets], one at each of the places. Which way up they stand: head down, or with c.nose "down" as c.round draws them, its outline from the nose up
function roundShapes(c, places, seg) {
  const R = c.cartridge.rim_diameter / 2, L = c.cartridge.overall_length; let cases, bullets;
  if (c.nose === "down") { const mouth = c.round.findIndex(p => p[1] >= L - c.cartridge.case_length - .02); bullets = [[0, 0], ...c.round.slice(0, mouth + 1)]; cases = [...c.round.slice(mouth), [0, L]]; }
  else {
    const cl = 0.64 * L, rc = 0.97 * R, rb = 0.9 * R, nose = [0, 0.2, 0.4, 0.6, 0.75, 0.88, 1].map(t => [rb * Math.sqrt(1 - 0.9 * t * t), cl + (L - cl) * (0.3 + 0.7 * t)]);
    cases = [[R, 0], [R, 0.04 * L], [rc, 0.06 * L], [rc, cl], [rb, cl]]; bullets = [[rb, cl], ...nose, [0, L]];
  }
  return [lathe(cases, places, seg), lathe(bullets, places, seg)];
}
const roundCache = new Map();                        // insert file -> those of one tray, all of them
function roundMeshes(c) {
  const key = BASE + c.files.insert; if (!roundCache.has(key)) roundCache.set(key, roundShapes(c, c.holes.map(([x, y]) => [x, y, c.height - c.hole_depth])));
  return roundCache.get(key);
}
// Two items, the cases and the bullets, of the first n rounds of a tray at off; turn: as mesh()'s
const roundsAt = (c, n, off, more, turn) => roundMeshes(c).map((m, i) =>
  ({ m: { ...posed(m, { turn }), count: m.count / c.holes.length * n }, off, col: i ? tipOf(c) : GRAPHITE, id: "rounds", name: "Rounds", ...more }));
const roundsOf = (c, n, drawer) => { const each = (c.holes || []).length; return Math.max(0, Math.min(each, n - (drawersOf(c).length - 1 - drawer) * each)); };      // of n in a frame, how many are in this drawer: the upper one is filled first, for that is the one the page opens
function roundsIn(c, layers, n, row) {                 // n rounds in each frame or tray of a stack
  const out = [], drawers = drawersOf(c);
  for (let k = 0; k < layers; k++) drawers.forEach((at, drawer) => {
    const base = add(boxOff(c, k, row), at), here = roundsOf(c, n, drawer);
    if (here) out.push(...roundsAt(c, here, base, { base, kind: "rounds", layer: k, drawer, slides: +!!c.open, ex: lifted(c, "rounds", k) }));
  });
  return out;
}

// ------------------------------------------------------------------ the sorter
// A recorded pour's file (its format is in products/cartridge-sorter/simulation/record.py)
function parsePour(buf) {
  const b = new Uint8Array(buf);
  if (text(buf.slice(0, 4)) !== "POUR") throw new Error("not a recorded pour");
  let p = 8 + new DataView(buf).getUint32(4, true);
  const run = parseJSON(buf.slice(8, p));
  const track = (n, scale) => {                       // zigzag differences, as varints
    const out = new Float32Array(n);
    for (let i = 0, v = 0; i < n; i++) { let c = b[p++], x = c & 127; for (let s = 7; c & 128; s += 7) { c = b[p++]; x |= (c & 127) << s; } v += (x >>> 1) ^ -(x & 1); out[i] = v / scale; }
    return out;
  };
  run.tracks = Object.fromEntries(run.tracks.map(k => [k, track(run.frames, 10)]));
  for (const c of run.cases) c.path = [10, 10, 10, 500, 500, 500].map(s => track(run.frames - c.first, s));
  if (p !== b.length) throw new Error("recorded pour: bad length");
  return run;
}
// An empty case, base down at the origin: rim, body, the neck if it has one, and the hollow mouth
function caseMesh({ rim, body, length: L, neck }) {
  const R = rim / 2, r = body / 2, m = neck ? neck[0] / 2 : r, wall = .45, top = neck ? [[r, neck[1] - 5], [m, neck[1]]] : [];
  return lathe([[0, 0], [R - .3, 0], [R, .3], [R, 1.2], [r * .92, 1.3], [r * .92, 2], [r, 2.5], ...top, [m, L], [m - wall, L], [m - wall, L * .45], [0, L * .45]], [NOWHERE], 20);
}
const turned = (axis, deg) => {                       // a turn about an axis, as the shader's matrix (by columns)
  const [x, y, z] = axis, a = deg * Math.PI / 180, c = Math.cos(a), s = Math.sin(a), k = 1 - c;
  return new Float32Array([c + x * x * k, y * x * k + z * s, z * x * k - y * s, x * y * k - z * s, c + y * y * k, z * y * k + x * s, x * z * k + y * s, y * z * k - x * s, c + z * z * k]);
};
// The machine's parts, a mesh for each caliber's case, and a case with its head at a point, along a direction
const machineItems = (parts, meshes) => parts.map((p, i) => ({ m: { ...meshes[i] }, off: p.at, col: hex(p.color), id: p.id, groups: p.groups, name: p.name, alpha: 1, part: p }));
const caseShapes = cals => new Map(cals.map(c => [c.id, { c, m: caseMesh(c.case) }]));
const caseItem = ({ c, m }, length) => ({ m: { ...m }, off: NOWHERE, col: hex(c.color).map(v => v * .8 + .2), id: "cases", name: c.name, length, stretch: length / c.case.length });
function caseAt(it, at, dir) {
  const d = norm(dir), u = norm(cross(d, Math.abs(d[2]) < .9 ? [0, 0, 1] : [1, 0, 0])), w = cross(d, u), s = it.stretch;
  it.off = at; it.m.rot = new Float32Array([...u, ...w, d[0] * s, d[1] * s, d[2] * s]); it.mid = add(at, d.map(v => v * it.length / 2));
}
// A recorded pour t seconds in: the machine's parts turned, and each case in its place, or not there yet (alpha 0)
function pourAt(run, t, machine, cases) {
  const f = Math.min(run.frames - 1, t * run.fps), k = Math.floor(f), a = f - k, at = (v, i) => v[i] + ((v[i + 1] ?? v[i]) - v[i]) * a;
  for (const it of machine) { const p = it.part; if (p.spin) it.m.rot = turned(p.spin, at(run.tracks[p.track], k) * (p.times ?? 1)); }
  run.cases.forEach((c, n) => { const i = k - c.first, p = i < 0 ? null : c.path.map(v => at(v, i)); cases[n].alpha = p ? 1 : 0; if (p) caseAt(cases[n], p.slice(0, 3), p.slice(3)); });
}
