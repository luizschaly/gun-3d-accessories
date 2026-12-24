"use strict";
// Stress: what a full tray or box carries, drawn on it. The parts are worked out by finite elements in workers
// (strength.js); here are the loads, where the parts touch each other, and the page. The playground's shelf (shelf.js) uses the same.
//
// Every part is free and its forces balance: a drawer by its rounds and by what the sleeve's floor and roof push back, a sleeve by the drawer, by
// what stands on it and by its two long feet. So a part is made ready once (1 to 2 s) and each new load on it takes a moment.
// Address: #<product>/stress/<caliber>/<variant>/<layers>/<flags>, the flags the Editor's and "kg<n>" (on top), "table"
// (a tray on a table, not lifted) and "at<layer>-<t|d|s>-<x>-<y>" (pressed there, not spread out).
const ST = { token: 0, kg: 2, spot: null, table: false, show: true, bodies: [], top: 5, busy: false, again: false, wait: false, hash: "", worst: null, hover: null };
const FLAT = 50, ACROSS = 25, STIFF = { PLA: 3500, PETG: 2100 };      // MPa, typical of prints: what breaks them, what parts their layers, how stiff they are (the last two as in slider.py)
const N = g => g * 9.81e-3;
const stressOK = () => !!(cfg && !cfg.simulation && set && set.calibers.some(c => c.layer_pitch && c.round_g && c.holes));

// ------------------------------------------------------------------ the workers
// A model is a part made ready in a worker of its own: {src: its mesh, count, at: the places it has figures for, m: the mesh to draw, of: which place each of its corners is}
// era: goes up when other parts are shown; what was asked for the ones before is dropped, begun or not
const CREW = { models: new Map(), busy: 0, wait: [], url: null, wasm: null, era: 0, made() {} }, STALE = new Error("no longer shown"), HANDS = Math.max(1, Math.min(4, (navigator.hardwareConcurrency || 2) - 1)), KEEP = 8;
async function aHand(M, ask, job) {                    // so many at a time. ask: {era}, moved on when the same is asked again
  while (CREW.busy >= HANDS) await new Promise(r => CREW.wait.push(r));
  CREW.busy++; M.using++;
  try { if (ask.era !== CREW.era) throw STALE; M.era = CREW.era; return await job(); }
  finally { CREW.busy--; M.using--; const next = CREW.wait.shift(); if (next) next(); }
}
function newEra() { CREW.era++; for (const M of CREW.models.values()) if (M.using && !M.done) stop(M, STALE); }      // half made ready for nothing
function stop(M, why) { if (M.W) M.W.terminate(); M.W = M.ready = null; M.done = false; const all = [...M.waits.values()]; M.waits.clear(); for (const [, no] of all) no(why); }
function model(m, base, E, size = phone() ? 5 : 4) {
  const key = [m.geo.id, E, size].join("/"), M = CREW.models.get(key) || { key, src: m, base, E, size, cases: new Map(), waits: new Map(), asked: 0, using: 0, era: 0, W: null, ready: null, done: false, m: null };
  CREW.models.delete(key); CREW.models.set(key, M); return M;      // the last used comes last
}
const tell = (M, msg, give = []) => new Promise((ok, no) => { M.waits.set(++M.asked, [ok, no]); M.W.postMessage({ id: M.asked, part: 1, ...msg }, give); });
// The C++ part of strength.js, compiled once for all of them; browsers without SIMD get the plain one
const SIMD = () => WebAssembly.validate(new Uint8Array([0, 97, 115, 109, 1, 0, 0, 0, 1, 5, 1, 96, 0, 1, 123, 3, 2, 1, 0, 10, 10, 1, 8, 0, 65, 0, 253, 15, 253, 98, 11]));
function sums() {
  CREW.wasm = CREW.wasm || readRoot(document.querySelector(`meta[name=${SIMD() ? "sums" : "sums-plain"}]`).content).then(b => WebAssembly.compile(b)); CREW.wasm.catch(() => CREW.wasm = null);
  return CREW.wasm;
}
function readied(M) {                                  // in a job of its own hand's: made ready, unless it is
  return M.ready = M.ready || (async () => {
    const idle = [...CREW.models.values()].filter(k => k.W && !k.using); if (idle.length >= KEEP) stop(idle[0], STALE);      // the longest unused makes room
    CREW.url = CREW.url || URL.createObjectURL(new Blob([`(${strength})()`], { type: "text/javascript" }));
    const wasm = await sums(); if (M.era !== CREW.era) throw STALE; M.W = new Worker(CREW.url); M.W.postMessage({ wasm }); M.W.onmessage = ({ data }) => { const w = M.waits.get(data.id); M.waits.delete(data.id); if (data.error) w[1](new Error(data.error)); else w[0](data); };
    const v = loose(M.src), { pose } = M.src, off = shifts(M.src, M.base), out = new Float32Array(v.length); for (let i = 0; i < v.length; i += 3) pose.forEach(([k, s], a) => out[i + a] = s * v[i + k] + off[a]);
    const { ready: r } = await tell(M, { prepare: { v: out, size: M.size, E: M.E, fine: M.size > 6 ? 10 : 6.5, nodes: M.size > 4.5 ? 14000 : M.size === 4 ? 18000 : 90000 } }, [out.buffer]);
    if (!M.m) { const g = await geometry({ P: r.at, I: r.map }); M.count = r.count; M.at = r.at; M.of = g.of; M.m = asMesh(g); }
    M.done = true; CREW.made(M);
  })().catch(e => { stop(M, e); throw e; });
}
const warm = M => { if (!M.ready) aHand(M, { era: CREW.era }, () => readied(M)).catch(() => {}); };      // begun ahead: what loads it is still being worked out
function solved(M, key, load, rest, probe) {           // one load's answer, kept: {at, push, set, probe}
  const old = M.cases.get(key); if (old) { old.ask.era = CREW.era; return old.p; }
  const ask = { era: CREW.era }, p = aHand(M, ask, async () => { await readied(M); return tell(M, { load, rest, probe }); }); p.catch(() => M.cases.delete(key));
  M.cases.set(key, { p, ask }); if (M.cases.size > 24) M.cases.delete(M.cases.keys().next().value);
  return p;
}
// Several loads at once: their answers added up, each so many times. mix: [[answer, times], …]
function blend(M, mix) {
  const out = new Float32Array(9 * M.count);
  for (const [{ at }, k] of mix) if (k) for (let i = 0; i < out.length; i++) out[i] += k * at[i];
  return out;
}
// How hard each corner has it: its stress (von Mises), MPa, and how much of what breaks it that is, the layers' weaker grip counted in
function judge(M, at) {
  const mpa = new Float32Array(M.count), shares = new Float32Array(M.count), a = M.src.pose.findIndex(p => p[0] === 2), pull = a, [s1, s2] = [[3, 5], [3, 4], [4, 5]][a]; let top = 0, worst = 0, most = 0, moved = 0, split = false;      // a: the way its layers are stacked
  for (let i = 0, o = 0; i < M.count; i++, o += 9) {
    const x = at[o], y = at[o + 1], z = at[o + 2], p = at[o + 3], q = at[o + 4], r = at[o + 5], vm = mpa[i] = Math.sqrt(((x - y) ** 2 + (y - z) ** 2 + (z - x) ** 2) / 2 + 3 * (p * p + q * q + r * r));
    const layers = Math.max(at[o + pull], Math.hypot(at[o + s1], at[o + s2])) / ACROSS, share = Math.max(vm / FLAT, layers); shares[i] = share; if (share > most) { most = share; worst = i; split = layers === share; }
    top = Math.max(top, vm); moved = Math.max(moved, Math.hypot(at[o + 6], at[o + 7], at[o + 8]));
  }
  return { mpa, shares, top, worst, share: most, split, sag: moved };      // split: its layers would part before the plastic breaks
}

// ------------------------------------------------------------------ where things touch
const near = (face, x, y, z, by = 1) => ({ lo: [x[0], y[0], z - by], hi: [x[1], y[1], z + by], face: [2, face] }), TOP = 1, UNDER = -1;
const cross2 = (xs, ys, f) => ys.flatMap(y => xs.map(x => f(x, y)));
const weigh = (c, name, kind = "part") => partGrams(c, { name, kind, part: {} }) || 0;
// A slider box, drawer shut, in the drawer's own place (its underside at 0): the parts, what they weigh and where they meet
async function boxPlan(c, file, size) {
  const sl = c.parts.find(p => p.stand), [mD, mS] = await Promise.all([mesh(file), mesh(sl.file, sl)]), D = mD.home, S = mS.home.map(p => add(p, sl.at)), mid = (D[0][0] + D[1][0]) / 2, half = c.row_pitch / 2, fl = -sl.at[2], top = c.layer_pitch - fl;
  const xs = c.holes.map(h => h[0]), ys = c.holes.map(h => h[1]), R = c.cartridge.rim_diameter / 2, ym = (S[0][1] + S[1][1]) / 2;
  const g = { rounds: c.holes.length * c.round_g + weigh(c, "Drawer", "tray") + weigh(c, "Hole deck"), front: weigh(c, "Sealing front"), back: weigh(c, "Silica cassette") + weigh(c, "Silica cassette lid") + (c.silica_g || 0), sleeve: weigh(c, "Sleeve") };
  return { c, g, D, S, fl, top, mid, all: g.rounds + g.front + g.back + g.sleeve, drawer: model(mD, NOWHERE, STIFF.PLA, size), sleeve: model(mS, sl.at, STIFF.PETG, size),
    lanes: [[D[0][0] - 1, D[0][0] + 24], [D[1][0] - 24, D[1][0] + 1]], sides: [[mid - half - 1, mid - half + 9], [mid + half - 9, mid + half + 1]], halves: [[mid - half, mid], [mid, mid + half]],
    ends: [[S[0][1] - 1, ym], [ym, S[1][1] + 1]], floor: near(TOP, [Math.min(...xs) - R, Math.max(...xs) + R], [Math.min(...ys) - R, Math.max(...ys) + R], c.height - c.hole_depth) };
}
const pressed = (p, z) => ({ region: { lo: [p.x - 10, p.y - 10, z[0]], hi: [p.x + 10, p.y + 10, z[1]], face: [2, TOP] }, force: [0, 0, -p.n] });      // on 2 x 2 cm
// A drawer so far out, mm, and what holds it: the sleeve's floor under all of it, or its edge and, when the drawer would tip, the roof above its back
async function drawerCase(P, out, press) {
  const { g, D, S, lanes, halves, floor } = P, a = Math.max(D[0][1], S[0][1] + out), b = D[1][1], mid = (a + b - 9) / 2, edge = lanes.map(x => near(UNDER, x, [a - 1, a + 12], 0));
  const rest = [cross2(lanes, [[a - 1, mid], [mid, b]], (x, y) => near(UNDER, x, y, 0)), edge.concat(lanes.map(x => near(UNDER, x, [a - 1, b], 0))), edge.concat(halves.map(x => near(TOP, x, [b - 14, b + 1], D[1][2] - 1, 2.2)))];
  const load = [{ region: floor, force: [0, 0, -N(g.rounds)] }, { region: near(TOP, [-1e3, 1e3], [D[0][1] - 1, D[0][1] + 8], 0, 1e3), force: [0, 0, -N(g.front)] }, { region: near(TOP, [-1e3, 1e3], [b - 10, b + 1], 0, 1e3), force: [0, 0, -N(g.back)] }];
  if (press) load.push(pressed(press, [-1e3, press.z + 1]));
  const r = await solved(P.drawer, [Math.round(out), press && [press.x, press.y, press.n].map(Math.round)].join("/"), load, rest);
  return { r, on: rest[r.set].map((R, i) => ({ R, up: r.push[i] })) };
}
// Every box of a column, from the bottom up. boxes: [{P, out, press: {on: "d" or "s", x, y, z, n}}]; spread: N laid evenly on the top box
// -> [{drawer: mix, sleeve: mix, under: N on what is under it}]. The lowest box's floor lies flat on something, so nothing bends it.
async function boxColumn(boxes, spread = 0) {
  for (const { P } of boxes) { warm(P.drawer); warm(P.sleeve); }
  const drawers = await Promise.all(boxes.map(({ P, out, press }) => drawerCase(P, out, press && press.on === "d" ? press : null))), res = []; let above = 0;
  for (let k = boxes.length; k--;) {
    const { P, out, press } = boxes[k], { r, on } = drawers[k], M = P.sleeve, feet = [cross2(P.sides, P.ends, (x, y) => near(UNDER, x, y, -P.fl))], mix = [], last = k === boxes.length - 1;
    const inside = on.map(({ R, up }) => { const [u, w] = [R.lo[1] - out, R.hi[1] - out], roof = R.face[1] === TOP; return !roof && !k ? null : { region: near(roof ? UNDER : TOP, [R.lo[0], R.hi[0]], [u, w], roof ? P.top - 2 : 0, 1.4), force: [0, 0, -up] }; }).filter(l => l && l.force[2]);
    if (inside.length) mix.push([solved(M, ["in", k ? 1 : 0, Math.round(out), press && press.on === "d" && [press.x, press.y, press.n].map(Math.round)].join("/"), inside, feet), 1]);
    if (last && spread) mix.push([solved(M, "roof", [{ region: near(TOP, [-1e3, 1e3], [-1e3, 1e3], P.top), force: [0, 0, -1] }], feet), spread]);
    if (above || !mix.length) mix.push([solved(M, "walls", P.sides.map(x => ({ region: near(TOP, x, [-1e3, 1e3], P.top), force: [0, 0, -0.5] })), feet), above]);
    if (press && press.on === "s") mix.push([solved(M, ["spot", press.x, press.y].map(v => typeof v === "number" ? Math.round(v) : v).join("/"), [pressed({ ...press, n: 1 }, [P.top - 1.4, P.top + 2.4])], feet), press.n]);
    above += N(P.all) + (last ? spread : 0) + (press ? press.n : 0);
    res[k] = { drawer: [[r, 1]], sleeve: await Promise.all(mix.map(async ([p, n]) => [await p, n])), under: above };
  }
  return res;
}
// A tray and what is between two trays: the supports at both ends and the cassette in the middle, all three at the same places on every tray
async function trayPlan(c, file, size) {
  const [m, ...ms] = await Promise.all([mesh(file), ...c.supports.items.map(i => mesh(i.file, i))]), M = model(m, NOWHERE, STIFF.PLA, size), sup = c.supports.items.map((i, k) => ({ i, m: ms[k] })).filter(s => !(s.i.flip || /lid/i.test(s.i.name))), W = m.max[0], L = m.max[1], halves = [[-1, W / 2], [W / 2, W + 1]];
  const spans = sup.map(({ i, m }) => [m.home[0][1] + i.at[1] - 0.5, m.home[1][1] + i.at[1] + 0.5]), centre = spans.find(([a, b]) => a < L / 2 && b > L / 2), ends = spans.filter(s => s !== centre), xs = c.holes.map(h => h[0]), ys = c.holes.map(h => h[1]), R = c.cartridge.rim_diameter / 2, [q0, q1] = centre;
  const g = { tray: weigh(c, "Tray", "tray") + c.holes.length * c.round_g, between: (c.supports.mass_g_petg ? Object.values(c.supports.mass_g_petg).reduce((a, b) => a + b, 0) : 0) + (c.supports.silica_g_per_layer || 0) };
  return { c, M, g, W, L, floor: near(TOP, [Math.min(...xs) - R, Math.max(...xs) + R], [Math.min(...ys) - R, Math.max(...ys) + R], c.height - c.hole_depth),
    top: { ends: ends.map(y => near(TOP, [-1, W + 1], y, c.height, 2)), centre: [near(TOP, [-1, W + 1], centre, c.height, 2)] },
    under: { ends: cross2(halves, ends, (x, y) => near(UNDER, x, y, 0)), centre: cross2(halves, [[q0, (q0 + q1) / 2], [(q0 + q1) / 2, q1]], (x, y) => near(UNDER, x, y, 0)), hands: cross2(halves, [[-1, 14], [L - 14, L + 1]], (x, y) => near(UNDER, x, y, 0)) } };
}
// A stack of trays, from the bottom up. table: the lowest stands on one; or it is lifted by its two ends. spread, press: N on the top one, or where it is pressed
async function trayStack(P, layers, { table, spread = 0, press }) {
  const { M, g, top, under } = P, res = [], share = list => f => list.map(region => ({ region, force: [0, 0, f / list.length] })), middle = near(UNDER, [-1, P.W + 1], [under.centre[0].lo[1], under.centre[3].hi[1]], 0);
  const down = (where, held) => solved(M, `${where}/${held}`, share(top[where])(-1), [under[held]]), full = [{ region: P.floor, force: [0, 0, -N(g.tray)] }];
  let ends = spread / 2, centre = spread / 2;
  for (let k = layers; k--;) {
    const mix = [], put = press && press.k === k ? press : null, spot = held => put && [solved(M, ["spot", held, Math.round(put.x), Math.round(put.y)].join("/"), [pressed({ ...put, n: 1 }, [-1e3, put.z + 1])], [held === "table" ? cross2([[put.x - 16, put.x], [put.x, put.x + 16]], [[put.y - 16, put.y], [put.y, put.y + 16]], (x, y) => near(UNDER, x, y, 0)) : under[held]], [middle]), put.n];
    if (k || table) {
      mix.push([down("ends", "ends"), ends], [down("centre", "centre"), centre]);
      if (k) {                                         // on three supports: the middle one pushes just enough to stay level with the ends
        const lift = solved(M, "lift", share(under.centre)(1), [under.ends], [middle]), own = [[solved(M, "full/ends", full, [under.ends], [middle]), 1], spot("ends")].filter(Boolean); let mid = 0;
        for (const [p, n] of own) mid -= (await p).probe[0] * n / (await lift).probe[0];
        mid = Math.max(0, mid); mix.push(...own, [lift, mid]); const all = N(g.tray) + (put ? put.n : 0); ends += all - mid + N(g.between) * 0.4; centre += mid + N(g.between) * 0.6;
      } else if (put) mix.push(spot("table"));
    } else mix.push([down("ends", "hands"), ends], [down("centre", "hands"), centre], [solved(M, "full/hands", full, [under.hands]), 1], ...(put ? [spot("hands")] : []));
    res[k] = await Promise.all(mix.map(async ([p, n]) => [await p, n]));
  }
  return res;
}

// ------------------------------------------------------------------ onto the model
let felts = 0;
// What an item feels, for shade.js. b: {M, at: how its corners move (blend's), shares: what breaks}; val: its colours' figures, of top;
// more(x, y): how much further up or down it is carried; turned: it stands back to front
function feel(it, { M, at, shares }, val, top, more, turned) {
  const n = M.of.length, out = new Float32Array(4 * n), way = turned ? -1 : 1;
  for (let c = 0, o = 0; c < n; c++, o += 4) {
    const i = M.of[c], k = 9 * i + 6; out[o] = way * at[k]; out[o + 1] = way * at[k + 1]; out[o + 2] = at[k + 2] + (more ? more(M.at[3 * i], M.at[3 * i + 1]) : 0); out[o + 3] = shares[i] >= 1 ? 2 : Math.min(1, val[i] / top);
  }
  feltDrop(it); it.felt = { id: ++felts, buf: buffer(out) };
}
function follow(it, dz) {                              // a part that isn't worked out goes along with the one that carries it
  const { geo: { P }, pose: [[kx, sx], [ky, sy]] } = it.m, [ox, oy] = shifts(it.m, it.base || it.off), out = new Float32Array(P.length / 3 * 4);
  for (let i = 0, o = 0; i < P.length; i += 3, o += 4) { out[o + 2] = dz(sx * P[i + kx] + ox, sy * P[i + ky] + oy); out[o + 3] = -1; }
  feltDrop(it); it.felt = { id: ++felts, buf: buffer(out) };
}
const feltDrop = it => { if (it.felt) { drop(it.felt.buf); it.felt = null; } };
function sagOf(M, at) {                                // how far a part has moved up or down along its length: its mean at every 4 mm of y
  const lo = M.m.min[1], n = Math.ceil((M.m.max[1] - lo) / 4) + 1, sum = new Float64Array(n), many = new Float64Array(n);
  for (let i = 0; i < M.count; i++) { const k = Math.round((M.at[3 * i + 1] - lo) / 4); sum[k] += at[9 * i + 8]; many[k]++; }
  const z = [...sum].map((s, k) => many[k] ? s / many[k] : NaN); for (let k = 1; k < n; k++) if (isNaN(z[k])) z[k] = z[k - 1];
  return (x, y) => { const t = Math.max(0, Math.min(n - 1.001, (y - lo) / 4)), k = Math.floor(t); return z[k] + (z[k + 1] - z[k]) * (t - k); };
}
const SCALES = [0.2, 0.5, 1, 2, 5, 10, 20, 50], scaleFor = v => SCALES.find(s => s >= v) || 50, LARGER = [500, 200, 100, 50, 20, 10, 5, 2, 1];
let bending = 0;
function bendTo(to) {                                  // the drawn bending grows or shrinks to this
  const from = LOOK.bend, t0 = performance.now(); cancelAnimationFrame(bending);
  const step = now => { const f = calmed.matches ? 1 : Math.min(1, Math.max(0, now - t0) / 420); LOOK.bend = from + (to - from) * (1 - (1 - f) ** 3); redraw(); if (f < 1) bending = requestAnimationFrame(step); };
  if (from !== to) step(t0);
}

// ------------------------------------------------------------------ the page
const SLATE = hex("#59676A"), stressKg = () => +$("sload").value;
async function stressEnter(hash) {
  const h = hash || ST.hash;
  if (h) {
    const rest = splitHash(h).rest.replace(/^#?stress\/?/, ""), fl = (rest.split("/")[3] || "").split(","), kg = fl.find(f => /^kg[\d.]+$/.test(f)), at = /(?:^|,)at(\d)-([tds])-(-?\d+)-(-?\d+)/.exec(fl.join());
    ST.kg = kg ? Math.min(20, +kg.slice(2)) : 2; ST.table = fl.includes("table"); ST.spot = at ? { k: +at[1], on: at[2], x: +at[3], y: +at[4], z: 1e3 } : null;
    applyCurrentHash("#" + rest, true);
  }
  $("sload").value = ST.kg; await stressBuild(false);
}
function stressLeave() { ST.token++; newEra(); for (const b of items) feltDrop(b); cancelAnimationFrame(bending); LOOK.bend = 0; LOOK.floor = null; ST.bodies = []; ST.worst = ST.hover = null; ST.busy = ST.again = false; ST.spot = null; $("legend").hidden = $("readout").hidden = true; $("msvg").innerHTML = ""; pickBar(); }
function stressHash() {
  const c = cal, fl = [...partFlagsNow(c).filter(f => /^(out|shut)/.test(f)), "kg" + stressKg(), ST.table && !c.open && "table", ST.spot && `at${ST.spot.k}-${ST.spot.on}-${Math.round(ST.spot.x)}-${Math.round(ST.spot.y)}`, ...editFlags(c.id)].filter(Boolean);
  ST.hash = ["stress", c.id, $("variant").value, $("layers").value, fl.join(",")].join("/"); setAddress(withProduct(ST.hash));
}
async function stressBuild(keep = true) {              // the chosen parts, then what they feel
  const t = ++ST.token, c = cal, variant = c.files[$("variant").value] ? $("variant").value : "insert", layers = layersOf(c);
  newEra(); ST.busy = ST.again = false; ST.wait = true; tint(c.color); $("sheldl").hidden = !!c.open; $("sheld").value = ST.table ? "table" : "lift"; $("layers").options[1].text = "Stack of 2"; $("layers").options[2].text = "Stack of 3"; sync();
  if (ST.spot && (ST.spot.k >= layers || (ST.spot.on === "t") === !!c.open)) ST.spot = null;
  status("Loading " + c.name + "…"); let list, P;
  try { [list, P] = await Promise.all([productItems(c, variant, layers, false), c.open ? boxPlan(c, c.files[variant]) : trayPlan(c, c.files[variant])]); } catch (e) { if (t === ST.token) loadFailed(e, () => stressBuild(keep)); return; }
  if (t !== ST.token || mode !== "stress") return;
  for (const it of items) feltDrop(it);
  for (const it of list) { it.M = c.open ? it.kind === "tray" ? P.drawer : it.part && it.part.stand ? P.sleeve : null : it.kind === "tray" ? P.M : null; it.own = it.kind === "tray" ? c.open ? "d" : "t" : "s"; it.col = it.M ? hex(HEAT[0]) : SLATE; }
  items = list.filter(it => !/deck|pad|strip/i.test(it.name));      // these lie over what is worth seeing: only their weight counts here
  shown = { c, layers }; ST.P = P; ST.wait = false; ST.bodies = []; ST.worst = null; ST.big = 0; LOOK.bend = 0;
  stressFloor(); arrange(); frameAll(keep); stressHash(); stressPanel(); status("Working out the stress…"); stressSoon();
}
const stressFloor = () => { LOOK.floor = !cal.open && !ST.table ? -34 : null; };      // lifted: clear of the floor
const stressSoon = () => { if (ST.wait) return; if (ST.busy) ST.again = true; else stressRun(); };      // wait: the parts are on their way, and are worked out as soon as they are here
async function stressRun() {                           // the newest loads win: while one is worked out, only the last change is remembered
  const t = ST.token, { c, layers } = shown, P = ST.P, n = N(1000 * stressKg()), s = ST.spot, press = s && n ? { ...s, n } : null, spread = press ? 0 : n;
  ST.busy = true; ST.again = false; stressSays();
  try {
    const col = c.open ? await boxColumn(Array.from({ length: layers }, (_, k) => ({ P, out: outOf(c, k, layers), press: press && press.k === k ? press : null })), spread) : (await trayStack(P, layers, { table: ST.table, spread, press })).map(tray => ({ tray }));
    if (t !== ST.token) return;
    ST.bodies = items.filter(it => it.M).map(it => { const mix = col[it.layer][c.open ? it.kind === "tray" ? "drawer" : "sleeve" : "tray"], at = blend(it.M, mix); return { it, M: it.M, at, ...judge(it.M, at) }; });
    status(""); stressShow();
  } catch (e) { if (t === ST.token && e !== STALE) { console.error(e); status("Couldn't work out the stress: " + e.message, 0, stressSoon); } }
  finally { if (t === ST.token) { ST.busy = false; if (ST.again) stressRun(); else stressSays(); } }
}
function stressShow() {
  const B = ST.bodies, c = shown.c, worst = B.reduce((a, b) => b.share > a.share ? b : a), sag = Math.max(...B.map(b => b.sag)); ST.top = scaleFor(Math.max(...B.map(b => b.top)));
  // lifted trays: the lowest one bends, and those on it go along; a drawer's front, deck and cassette go along with it
  const low = !c.open && B.find(b => b.it.layer === 0), sink = low && sagOf(low.it.M, low.at);
  for (const b of B) feel(b.it, b, b.mpa, ST.top, sink && b !== low ? sink : null);
  for (const it of items) if (!it.M) { const by = c.open ? it.slides && B.find(b => b.it.layer === it.layer && b.it.kind === "tray") : low; if (by) follow(it, by === low ? sink : sagOf(by.it.M, by.at)); }
  for (const b of B) if (b.it.m !== b.it.M.m) { b.it.m = b.it.M.m; b.it.base = [0, 0, b.it.layer * c.layer_pitch]; }
  arrange();
  const far = cam.box ? Math.hypot(...sub(cam.box[1], cam.box[0])) : 300, fits = LARGER.find(k => k * sag <= far * 0.05) || 1;
  if (!ST.big || ST.big * sag > far * 0.12) ST.big = fits;      // stays while the load changes, so more load looks like more
  ST.worst = worst; bendTo(ST.show ? ST.big : 0); legend(`${ST.top} MPa`, B.some(b => b.share >= 1)); stressSays();
}
function legend(top, broke) {                          // what the colours say
  $("legend").hidden = false;
  $("legend").innerHTML = `<span class="num">0</span><i></i><span class="num">${top}</span>${broke ? `<b class="broke">${icon("alert")}past breaking</b>` : ""}`;
}
const partName = b => { const { it } = b, { c, layers } = shown, n = c.open ? it.kind === "tray" ? "Drawer" : "Sleeve" : "Tray"; return layers > 1 ? `${n} ${it.layer + 1}` : n; };
const spare = s => s >= 1 ? 0 : 1 / Math.max(s, 1e-4), times = x => x >= 100 ? "over 100×" : x >= 10 ? x.toFixed(0) + "×" : x.toFixed(1) + "×", mpaOf = v => v.toFixed(v < 9.95 ? v < 0.095 ? 2 : 1 : 0);
function whereAt(b) {                                  // the most loaded spot, in words
  const i = 3 * b.worst, at = b.it.M.at, m = b.it.M.m, [y, z] = [1, 2].map(a => (at[i + a] - m.min[a]) / (m.max[a] - m.min[a]));
  return `${partName(b)}, ${z < 0.12 ? "its floor" : z > 0.88 ? b.it.own === "s" ? "its roof" : b.it.own === "d" ? "its top edge" : "its top" : "partway up"}, ${y < 0.3 ? "near the front" : y > 0.7 ? "near the back" : "in the middle"}`;
}
function stressPanel() {
  const c = cal, names = variantNames(), foam = $("variant").value === "foam"; grab(c.name, "");
  fill($("stress"), `<div><h2 class="name dup">${esc(c.name)}</h2><p class="soft" id="sname">${esc(names[$("variant").value] || "")}</p></div><p class="lead" id="slead">Working it out…</p><div id="sfigs"></div>
    <div><label class="check"><input type="checkbox" id="sbend" ${ST.show ? "checked" : ""}><span id="sbendl">Show it bending</span></label><button class="btn" id="sgo">Go to the most loaded spot</button></div>
    <p class="note">${c.open ? `The drawer, full, and the sleeve are worked out; the front, the cassette and the ${foam ? "foam" : "hole deck"}, which isn’t drawn, only add their weight. Pull the drawer, or click a roof or an open drawer to press there.` : `The trays are worked out, full; the supports between them${foam ? " and the foam, which isn’t drawn," : ""} only add their weight. Click a tray to press there.`}</p>
    <p class="note">Estimates by finite elements for solid ${c.open ? "PLA (drawer) and PETG (sleeve)" : "PLA"}, with typical strengths: ${FLAT} MPa, and ${ACROSS} between the printed layers. Thin springs and clips are too fine for it, and infill, warmth and years under load are left out. Nothing has been printed to check it against.</p>`);
  $("sbend").onchange = () => { ST.show = $("sbend").checked; bendTo(ST.show ? ST.big : 0); };
  $("sgo").onclick = () => { const w = ST.worst; if (!w) return; const p = worstAt(w), r = 34; frameAll(true, [p.map(v => v - r), p.map(v => v + r)], 600); };
  stressSays();
}
function stressSays() {
  if (!$("sfigs")) return; $("sloadv").textContent = `${stressKg()} kg`; $("sload").style.setProperty("--f", stressKg() / 20); $("sfigs").classList.toggle("stale", ST.busy); pickBar();
  const w = ST.worst; if (!w || !ST.bodies.length) return;
  const s = spare(w.share), here = mpaOf(w.mpa[w.worst]), rows = ST.bodies.slice().sort((a, b) => b.it.layer - a.it.layer || a.it.own.localeCompare(b.it.own));
  $("slead").textContent = w.share >= 1 ? (w.split ? `Its printed layers would come apart here: ${here} MPa, and they hold about ${ACROSS}.` : `It would break here: ${here} MPa, and the plastic takes about ${FLAT}.`)
    : `${s < 2 ? "On the edge: a knock or a warm room would finish it." : s < 4 ? "It holds, without much to spare." : "Strong enough."} The most loaded spot could take ${times(s)} as much.`;
  $("sfigs").innerHTML = facts([["Where", whereAt(w)]], false) + `<table class="parts"><thead><tr><th>Part</th><th>Stress</th><th>To spare</th><th>Bends</th></tr></thead><tbody>${rows.map(b => `<tr><th scope="row">${partName(b)}</th><td>${mpaOf(b.mpa[b.worst])} MPa</td><td>${b.share >= 1 ? "none" : times(spare(b.share))}</td><td>${b.sag < 0.095 ? b.sag.toFixed(2) : b.sag.toFixed(1)} mm</td></tr>`).join("")}</tbody></table>`;
  $("sbendl").textContent = ST.big > 1 ? `Show it bending, ${ST.big} times larger` : "Show it bending";
  if (sheetOn()) grab(cal.name, `${here} MPa, ${w.share >= 1 ? "breaks" : times(s) + " to spare"}`);
}
const bentAt = (b, i) => [0, 1, 2].map(a => b.it.M.at[3 * i + a] + b.it.off[a] + b.at[9 * i + 6 + a] * LOOK.bend), worstAt = b => bentAt(b, b.worst);
function stressMarks() {                               // the most loaded spot, and where it is pressed
  if (ST.read && !MS.on && (ST.read[0] !== viewNow() || ST.read[1] !== ST.bodies)) { $("readout").hidden = true; ST.read = null; }      // the view turned, or new numbers: what the pointer read is old
  if (!ST.bodies.length) return; let h = "";
  const w = ST.worst, a = toScreen(worstAt(w)), s = ST.spot, kg = stressKg(), b = s && kg && ST.bodies.find(b => b.it.layer === s.k && b.it.own === s.on);
  const say = (p, t, dy) => `<text x="${p[0] + 13}" y="${p[1] + dy}">${t}</text>`;
  if (a) h += `<circle class="ring" cx="${a[0]}" cy="${a[1]}" r="8"/>` + say(a, `${mpaOf(w.mpa[w.worst])} MPa`, 5);
  if (b) { const p = [s.x + b.it.off[0], s.y + b.it.off[1], Math.min(s.z, b.it.M.m.max[2]) + b.it.off[2]], u = toScreen(p), v = toScreen(add(p, [0, 0, 26])); if (u && v) h += `<path class="press" d="M${v[0]} ${v[1]}L${u[0]} ${u[1]}m-6 -9l6 9l6 -9"/>` + say(v, `${kg} kg`, 4); }
  $("msvg").innerHTML = h;
}
function stressAt(e) {                                 // the stress under the pointer: {b, i, hit}
  const hit = pickPoint(e), b = hit && ST.bodies.find(b => b.it === hit.it); if (!b) return hit && { hit };
  const p = sub(hit.at, b.it.off), { at, count } = b.it.M; let i = 0, d = Infinity; for (let k = 0; k < count; k++) { const q = (at[3 * k] - p[0]) ** 2 + (at[3 * k + 1] - p[1]) ** 2 + (at[3 * k + 2] - p[2]) ** 2; if (q < d) { d = q; i = k; } }
  return { b, i, hit };
}
const viewNow = () => [cam.theta, cam.phi, cam.dist, ...cam.target].join();
function stressHover(e) {
  if (ST.hover) return; ST.hover = requestAnimationFrame(() => {
    ST.hover = null; if (mode !== "stress") return; const s = ptrs.size ? null : stressAt(e), out = $("readout"); out.hidden = MS.on || !(s && s.b); if (out.hidden) return; ST.read = [viewNow(), ST.bodies];
    out.innerHTML = `<b class="num">${mpaOf(s.b.mpa[s.i])} MPa</b><small>${partName(s.b)}</small>`; const c = canvas.getBoundingClientRect(); out.style.transform = `translate(${Math.min(c.width - out.offsetWidth - 8, e.clientX - c.left + 18)}px, ${Math.max(8, e.clientY - c.top - 58)}px)`;
  });
}
function stressClick(e) {                              // press there, on what is under the pointer; beside the model: spread out again
  const hit = pickPoint(e) || null; if (!hit) { if (ST.spot) stressSpot(null); return; }
  const { it } = hit, own = it.slides ? "d" : shown.c.open ? "s" : "t", body = ST.bodies.find(b => b.it.layer === it.layer && b.it.own === own); if (!body) return;
  const p = sub(hit.at, body.it.off), m = body.it.M.m, top = ST.P.top, lid = own === "s" && (it.layer < shown.layers - 1 || p[2] < top - 2.5); if (lid) { status("Press on the top box's roof, or on an open drawer", 2600); return; }
  if (!stressKg()) { $("sload").value = 2; $("sload").dispatchEvent(new Event("input")); }
  stressSpot({ k: it.layer, on: own, x: Math.max(m.min[0] + 6, Math.min(m.max[0] - 6, p[0])), y: Math.max(m.min[1] + 6, Math.min(m.max[1] - 6, p[1])), z: p[2] });
}
function stressSpot(s) { ST.spot = s; pickBar(); stressHash(); stressSoon(); redraw(); }
$("sload").oninput = () => { ST.kg = stressKg(); stressSays(); stressSoon(); redraw(); };
$("sload").onchange = stressHash;
$("sheld").onchange = () => { ST.table = $("sheld").value === "table"; ST.big = 0; stressFloor(); stressHash(); stressSoon(); };
