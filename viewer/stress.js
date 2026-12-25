"use strict";
// The playground's Stress, its sums: what a slider box with its rounds in it carries, drawn on it from green to red. The parts are worked out by
// finite elements in workers (strength.js); here are the loads and where the parts touch each other. The wall, the shelf and the panel are shelf.js.
//
// The loads: every round stands on its own place in the drawer; the drawer with its deck, the front, the cassette with its silica gel and
// the sleeve weigh what they weigh; the full boxes above stand on the sleeve's two walls. Every part is free and its forces balance: a
// drawer by its rounds and by what the sleeve's floor and roof push back, a sleeve by the drawer, by what stands on it and by its two long
// feet. So a part is made ready once (about a second) and each new load on it takes a moment.
const ST = { limit: false, top: 1, read: null, hover: 0 };      // limit: red is what breaks the plastic, not the most loaded spot; top: how much of that is red; read, hover: the pointer's
const FLAT = 50, ACROSS = 25, STIFF = { PLA: 3500, PETG: 2100 };      // MPa, typical of prints: what breaks them, what parts their layers, how stiff they are (the last two as in slider.py)
const N = g => g * 9.81e-3;

// ------------------------------------------------------------------ the workers
// A model is a part made ready in a worker of its own: {src: its mesh, count, at: the places it has figures for, m: the mesh to draw, of: which place each of its corners is}
// era: goes up when other parts are shown; what was asked for the ones before is dropped, begun or not
const CREW = { models: new Map(), busy: 0, wait: [], url: null, wasm: null, era: 0, made() {} }, STALE = new Error("no longer shown"), HANDS = Math.max(1, Math.min(4, (navigator.hardwareConcurrency || 2) - 1)), KEEP = 4;
async function aHand(M, ask, job) {                    // so many at a time. ask: {era}, moved on when the same is asked again
  while (CREW.busy >= HANDS) await new Promise(r => CREW.wait.push(r));
  CREW.busy++; M.using++; CREW.models.delete(M.key); CREW.models.set(M.key, M);      // the last used comes last
  try { if (ask.era !== CREW.era) throw STALE; return await job(); }
  finally { CREW.busy--; M.using--; const next = CREW.wait.shift(); if (next) next(); }
}
function newEra() { CREW.era++; for (const M of CREW.models.values()) if (M.using && !M.done) stop(M, STALE); }      // half made ready for nothing
function stop(M, why) {                                 // its worker, and what it was asked and hasn't answered: asked again, that begins anew
  if (M.W) M.W.terminate(); M.W = M.ready = null; M.done = false;
  const all = [...M.waits.values()]; M.waits.clear(); for (const [, no] of all) no(why); for (const [key, c] of M.cases) if (!c.done) M.cases.delete(key);
}
function model(m, base, E, size = phone() ? 7 : 5) {      // size: its grid's boxes, mm. A finer one finds up to a third more at the worst spots, for twice the time
  const key = [m.geo.id, E, size].join("/"); if (!CREW.models.has(key)) CREW.models.set(key, { key, src: m, base, E, size, cases: new Map(), waits: new Map(), asked: 0, using: 0, W: null, ready: null, done: false, m: null });
  return CREW.models.get(key);
}
const tell = (M, msg, give = []) => new Promise((ok, no) => { M.waits.set(++M.asked, [ok, no]); M.W.postMessage({ id: M.asked, part: 1, ...msg }, give); });
// The C++ part of strength.js, compiled once for all of them; browsers without SIMD get the plain one
const SIMD = () => WebAssembly.validate(new Uint8Array([0, 97, 115, 109, 1, 0, 0, 0, 1, 5, 1, 96, 0, 1, 123, 3, 2, 1, 0, 10, 10, 1, 8, 0, 65, 0, 253, 15, 253, 98, 11]));
function sums() {
  CREW.wasm = CREW.wasm || readRoot(document.querySelector(`meta[name=${SIMD() ? "sums" : "sums-plain"}]`).content).then(b => WebAssembly.compile(b)); CREW.wasm.catch(() => CREW.wasm = null);
  return CREW.wasm;
}
function readied(M) {                                  // in a job of its own hand's: made ready, unless it is
  if (M.ready) return M.ready;
  const still = () => { if (M.ready !== run) throw STALE; }, run = M.ready = (async () => {      // still: it wasn't stopped while something was waited for
    const idle = [...CREW.models.values()].filter(k => k.W && !k.using); if (idle.length >= KEEP) stop(idle[0], STALE);      // the longest unused makes room
    CREW.url = CREW.url || URL.createObjectURL(new Blob([`(${strength})()`], { type: "text/javascript" }));
    const wasm = await sums(); still(); M.W = new Worker(CREW.url); M.W.postMessage({ wasm }); M.W.onmessage = ({ data }) => { const w = M.waits.get(data.id); M.waits.delete(data.id); if (data.error) w[1](new Error(data.error)); else w[0](data); };
    const v = loose(M.src), { pose } = M.src, off = shifts(M.src, M.base), out = new Float32Array(v.length); for (let i = 0; i < v.length; i += 3) pose.forEach(([k, s], a) => out[i + a] = s * v[i + k] + off[a]);
    const { ready: r } = await tell(M, { prepare: { v: out, size: M.size, E: M.E, fine: 10 } }, [out.buffer]);
    if (!M.m) { const g = await geometry({ P: r.at, I: r.map }); still(); M.count = r.count; M.at = r.at; M.of = g.of; M.m = asMesh(g); }
    M.done = true; CREW.made(M);
  })();
  run.catch(e => { if (M.ready === run) stop(M, e); }); return run;
}
const warm = M => { if (CREW.busy < HANDS && !M.ready && !M.cases.size) aHand(M, { era: CREW.era }, () => readied(M)).catch(() => {}); };      // a new one, begun ahead by a hand that is free: what loads it is still being worked out
function solved(M, key, load, rest) {                  // one load's answer, kept: {at, push, set}
  const old = M.cases.get(key); if (old) { M.cases.delete(key); M.cases.set(key, old); old.ask.era = CREW.era; return old.p; }
  const ask = { era: CREW.era }, p = aHand(M, ask, async () => { await readied(M); return tell(M, { load, rest }); }), c = { p, ask, done: false };
  p.then(() => c.done = true, () => { if (M.cases.get(key) === c) M.cases.delete(key); }); M.cases.set(key, c); if (M.cases.size > 24) M.cases.delete(M.cases.keys().next().value);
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
  const mpa = new Float32Array(M.count), shares = new Float32Array(M.count), a = M.src.pose.findIndex(p => p[0] === 2), [s1, s2] = [[3, 5], [3, 4], [4, 5]][a]; let worst = 0, share = 0, sag = 0;      // a: the way its layers are stacked
  for (let i = 0, o = 0; i < M.count; i++, o += 9) {
    const x = at[o], y = at[o + 1], z = at[o + 2], p = at[o + 3], q = at[o + 4], r = at[o + 5]; mpa[i] = Math.sqrt(((x - y) ** 2 + (y - z) ** 2 + (z - x) ** 2) / 2 + 3 * (p * p + q * q + r * r));
    shares[i] = Math.max(mpa[i] / FLAT, Math.max(at[o + a], Math.hypot(at[o + s1], at[o + s2])) / ACROSS); if (shares[i] > share) { share = shares[i]; worst = i; }
    sag = Math.max(sag, Math.hypot(at[o + 6], at[o + 7], at[o + 8]));
  }
  return { mpa, shares, worst, share, sag };
}

// ------------------------------------------------------------------ where things touch
const near = (face, x, y, z, by = 1) => ({ lo: [x[0], y[0], z - by], hi: [x[1], y[1], z + by], face: [2, face] }), TOP = 1, UNDER = -1;
const cross2 = (xs, ys, f) => ys.flatMap(y => xs.map(x => f(x, y)));
const weigh = (c, name, kind = "part") => partGrams(c, { name, kind, part: {} }) || 0, total = o => Object.values(o).reduce((a, b) => a + b, 0);
// Its rounds, each standing on its rim at its own place
const standing = c => ({ spots: c.holes.map(h => [h[0], h[1]]), z: c.height - c.hole_depth, r: 0.36 * c.cartridge.rim_diameter, force: [0, 0, -N(c.holes.length * c.round_g)] });
// A slider box, drawer shut, in the drawer's own place (its underside at 0): the parts, what they weigh (full: all of them with every round, g) and where they meet
async function boxPlan(c) {
  const sl = c.parts.find(p => p.stand), [mD, mS] = await Promise.all([mesh(c.files.insert), mesh(sl.file, sl)]), D = mD.home, S = mS.home.map(p => add(p, sl.at)), mid = (D[0][0] + D[1][0]) / 2, half = c.row_pitch / 2, fl = -sl.at[2], top = c.layer_pitch - fl;
  const xs = c.holes.map(h => h[0]), ys = c.holes.map(h => h[1]), R = c.cartridge.rim_diameter / 2, ym = (S[0][1] + S[1][1]) / 2;
  const g = { drawer: weigh(c, "Drawer", "tray") + weigh(c, "Hole deck"), front: weigh(c, "Sealing front"), back: weigh(c, "Silica cassette") + weigh(c, "Silica cassette lid") + (c.silica_g || 0), sleeve: weigh(c, "Sleeve") };
  return { c, g, full: total(g) + c.holes.length * c.round_g, D, S, fl, top, drawer: model(mD, NOWHERE, STIFF.PLA), sleeve: model(mS, sl.at, STIFF.PETG),
    lanes: [[D[0][0] - 1, D[0][0] + 24], [D[1][0] - 24, D[1][0] + 1]], sides: [[mid - half - 1, mid - half + 9], [mid + half - 9, mid + half + 1]], halves: [[mid - half, mid], [mid, mid + half]],
    ends: [[S[0][1] - 1, ym], [ym, S[1][1] + 1]], floor: near(TOP, [Math.min(...xs) - R, Math.max(...xs) + R], [Math.min(...ys) - R, Math.max(...ys) + R], c.height - c.hole_depth) };
}
// A full drawer, so far out, mm, and what holds it: the sleeve's floor under all of it, or its edge and, when the drawer would tip, the roof above its back
async function drawerCase(P, out) {
  const { g, D, S, lanes, halves, floor } = P, a = Math.max(D[0][1], S[0][1] + out), b = D[1][1], mid = (a + b - 9) / 2, edge = lanes.map(x => near(UNDER, x, [a - 1, a + 12], 0));
  const rest = [cross2(lanes, [[a - 1, mid], [mid, b]], (x, y) => near(UNDER, x, y, 0)), edge.concat(lanes.map(x => near(UNDER, x, [a - 1, b], 0))), edge.concat(halves.map(x => near(TOP, x, [b - 14, b + 1], D[1][2] - 1, 2.2)))];
  const load = [standing(P.c), { region: floor, force: [0, 0, -N(g.drawer)] }, { region: near(TOP, [-1e3, 1e3], [D[0][1] - 1, D[0][1] + 8], 0, 1e3), force: [0, 0, -N(g.front)] }, { region: near(TOP, [-1e3, 1e3], [b - 10, b + 1], 0, 1e3), force: [0, 0, -N(g.back)] }];
  const r = await solved(P.drawer, Math.round(out), load, rest);
  return { r, on: rest[r.set].map((R, i) => ({ R, up: r.push[i] })) };
}
// Every box of a column, all full, from the bottom up. boxes: [{P, out: mm}] -> [{drawer: mix, sleeve: mix, under: N on what is under it}].
// The lowest box's floor lies flat on something, so nothing bends it.
async function boxColumn(boxes) {
  const asked = boxes.map(({ P, out }) => drawerCase(P, out)), res = []; for (const { P } of boxes) warm(P.sleeve);
  const drawers = await Promise.all(asked); let above = 0;
  for (let k = boxes.length; k--;) {
    const { P, out } = boxes[k], { r, on } = drawers[k], M = P.sleeve, feet = [cross2(P.sides, P.ends, (x, y) => near(UNDER, x, y, -P.fl))], mix = [];
    const inside = on.map(({ R, up }) => { const [u, w] = [R.lo[1] - out, R.hi[1] - out], lid = R.face[1] === TOP; return !lid && !k ? null : { region: near(lid ? UNDER : TOP, [R.lo[0], R.hi[0]], [u, w], lid ? P.top - 2 : 0, 1.4), force: [0, 0, -up] }; }).filter(l => l && l.force[2]);
    if (inside.length) mix.push([solved(M, `in/${k ? 1 : 0}/${Math.round(out)}`, inside, feet), 1]);
    if (above || !mix.length) mix.push([solved(M, "walls", P.sides.map(x => ({ region: near(TOP, x, [-1e3, 1e3], P.top), force: [0, 0, -0.5] })), feet), above]);
    above += N(P.full); res[k] = { drawer: [[r, 1]], sleeve: await Promise.all(mix.map(async ([p, n]) => [await p, n])), under: above };
  }
  return res;
}

// ------------------------------------------------------------------ onto the model
let felts = 0;
// What an item feels, for shade.js. b: {M, at: how its corners move (blend's), shares: of what breaks it}; top: the share that is red;
// more(x, y): how much further up or down it is carried; turned: it stands back to front
function feel(it, { M, at, shares }, top, more, turned) {
  const n = M.of.length, out = new Float32Array(4 * n), way = turned ? -1 : 1;
  for (let c = 0, o = 0; c < n; c++, o += 4) {
    const i = M.of[c], k = 9 * i + 6; out[o] = way * at[k]; out[o + 1] = way * at[k + 1]; out[o + 2] = at[k + 2] + more(M.at[3 * i], M.at[3 * i + 1]); out[o + 3] = shares[i] >= 1 ? 2 : Math.min(1, shares[i] / top);
  }
  feltDrop(it); it.felt = { id: ++felts, buf: buffer(out) };
}
function follow(it, dz) {                              // a part that isn't worked out goes along with the one that carries it
  const { geo: { P }, pose: [[kx, sx], [ky, sy]] } = it.m, [ox, oy] = shifts(it.m, it.off), out = new Float32Array(P.length / 3 * 4);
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
const LARGER = [500, 200, 100, 50, 20, 10, 5, 2, 1];
let bending = 0;
function bendTo(to) {                                  // the drawn bending grows or shrinks to this
  const from = LOOK.bend, t0 = performance.now(); cancelAnimationFrame(bending);
  const step = now => { const f = calmed.matches ? 1 : Math.min(1, Math.max(0, now - t0) / 420); LOOK.bend = from + (to - from) * (1 - (1 - f) ** 3); redraw(); if (f < 1) bending = requestAnimationFrame(step); };
  if (from !== to) step(t0);
}

// ------------------------------------------------------------------ what it looks like, and in words
const SLATE = hex("#59676A"), veil = (it, alpha) => Object.assign(it, { alpha, skin: true });      // what isn't worked out; what is seen through
// What the colours say: red is the most loaded spot (share: how much of what breaks it), or what breaks the plastic
function legend(share) {
  $("legend").hidden = false; $("sscale").value = ST.limit ? "limit" : "here"; sync();
  $("rampt").innerHTML = `${ST.limit ? "100 %" : percent(share)}<span> of what breaks it</span>`; $("broke").hidden = share < 1;
}
function legendAt(share) { $("tick").hidden = share === undefined; if (share !== undefined) $("tick").style.left = Math.min(1, share / ST.top) * 100 + "%"; }      // where the spot under the pointer is on it
const percent = s => `${(100 * s).toFixed(s < 0.0995 ? 1 : 0)} %`, spare = s => s >= 1 ? 0 : 1 / Math.max(s, 1e-4), times = x => x >= 100 ? "over 100×" : x >= 10 ? x.toFixed(0) + "×" : x.toFixed(1) + "×", mpaOf = v => v.toFixed(v < 9.95 ? v < 0.095 ? 2 : 1 : 0);
function nearestOf({ at, count }, p) { let i = 0, d = Infinity; for (let k = 0; k < count; k++) { const q = (at[3 * k] - p[0]) ** 2 + (at[3 * k + 1] - p[1]) ** 2 + (at[3 * k + 2] - p[2]) ** 2; if (q < d) { d = q; i = k; } } return i; }      // the corner nearest to p
function readoutAt(e) { const c = canvas.getBoundingClientRect(), out = $("readout"); out.style.transform = `translate(${Math.min(c.width - out.offsetWidth - 8, e.clientX - c.left + 18)}px, ${Math.max(8, e.clientY - c.top - 58)}px)`; }
const viewNow = () => [cam.theta, cam.phi, cam.dist, ...cam.target].join();
