"use strict";
// Stress, its sums: what a frame, its runners and its drawers carry with their rounds in them, drawn on them from green to red, for the Playground's wall and for one part in the Editor. The parts are worked out by
// finite elements in workers (strength.js); here are the loads and where the parts touch each other, and at the end the Editor's face for it. The wall and the shelf are shelf.js.
//
// The loads: every round stands on its own place in its drawer; what else is in a drawer, its runners, the frame with its divider, and a cover weigh what accessories.sums says, where it says: Stress and the verdict that a
// column stands (columnSum(), playground.js) are of the same loads. Every part is free and its forces balance, and what one part pushes with, the other bears:
//   a drawer hangs by the rails of its tray on two runners. They bear it where rail and runner overlap: all along that while its weight is over it, and else at the two ends: the front one up, the rear one down
//   a runner is borne by its channel in the frame's side in the same way, where those overlap. A rail lies on it nearer to the tray than the channel's lip is under it, and that would turn it over: the channel's two lips hold it upright
//   a frame bears its runners in its channels, on its sides and its back what stands on it, and stands on those of the one under it, or on its base. Nothing of a drawer is on the divider or on a bay's floor
//   a tie pulls the cover back, that the uppermost frame's four tabs, and so on down to the base: every frame is pushed aside by that at its top and held at its foot
// So a part is made ready once (about a second) and each new load on it takes a moment.
const ST = { limit: false, top: 1, read: null, hover: 0 };      // limit: red is what breaks the plastic, not the most loaded spot; top: how much of that is red; read, hover: the pointer's
const FLAT = 50, ACROSS = 25, STIFF = { PLA: 3500, PETG: 2000 };      // MPa, assumed, typical of prints: what breaks them, what parts their layers, how stiff they are (as in the generator's checks_shared.py)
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
function model(m, base, E, size = phone() ? 7 : 5, fine = 10) {      // size: its grid's boxes, mm, or for each axis; fine: the longest edge that is drawn, and has a figure at each end (a wall on a phone has coarser ones, for its many parts). A finer one finds up to a third more at the worst spots, for twice the time
  const key = [m.geo.id, E, size].join("/"); if (!CREW.models.has(key)) CREW.models.set(key, { key, src: m, base, E, size, fine, cases: new Map(), waits: new Map(), asked: 0, using: 0, W: null, ready: null, done: false, m: null });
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
    const { ready: r } = await tell(M, { prepare: { v: out, size: M.size, E: M.E, fine: M.fine } }, [out.buffer]);
    if (!M.m) { const g = await geometry({ P: r.at, I: r.map }); still(); M.count = r.count; M.at = r.at; M.of = g.of; M.m = asMesh(g); }
    M.done = true; CREW.made(M);
  })();
  run.catch(e => { if (M.ready === run) stop(M, e); }); return run;
}
const warm = M => { if (CREW.busy < HANDS && !M.ready && !M.cases.size) aHand(M, { era: CREW.era }, () => readied(M)).catch(() => {}); };      // a new one, begun ahead by a hand that is free: what loads it is still being worked out
function solved(M, key, load, more) {                  // one load's answer, kept; more: what holds it, for strength.js: {at, push, set, probe, places, rests}: the last two are where the loads and what it rests on really are, [x, y] each, for the grid has them a little beside where they were asked for
  const old = M.cases.get(key); if (old) { M.cases.delete(key); M.cases.set(key, old); old.ask.era = CREW.era; return old.p; }
  const ask = { era: CREW.era }, p = aHand(M, ask, async () => { await readied(M); return tell(M, { load, ...more }); }), c = { p, ask, done: false };
  p.then(() => c.done = true, () => { if (M.cases.get(key) === c) M.cases.delete(key); }); M.cases.set(key, c); if (M.cases.size > 48) M.cases.delete(M.cases.keys().next().value);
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
// A line of places along y, one at every 5 mm from a to b, at each x: what lies on a narrow edge
const strip = (xs, [a, b], z, face) => { const n = Math.max(2, Math.round((b - a) / 5)); return { spots: cross2(xs, Array.from({ length: n }, (_, i) => a + (i + 0.5) * (b - a) / n), (x, y) => [x, y]), z, r: 0.4, face: [2, face] }; };
const weigh = (c, name, kind = "part") => partGrams(c, { name, kind, part: {} }) || 0;
// Its rounds, each standing at its own place, on its rim or, nose down, in its seat
const standing = c => ({ spots: c.holes.map(h => [h[0], h[1]]), z: c.height - c.hole_depth, r: c.seat_r || 0.36 * c.cartridge.rim_diameter, force: [0, 0, -N(c.holes.length * c.round_g)] });
// How a drawer hangs, mm: on the left of a frame's lower one, shut, as its generator draws it (rail.py, joints.py); tools/site_test.js asks that for a runner's stress and how far it bends, and compares.
// rail: along, the middle of the steps it lies on the runner with, and how high they are and its upper side; run: a runner, along, the middle of its lower edge, how high that and its upper one are, and its opening, which bears the rail and holds it
// down; lip: the channel's, how high they are; ends: so much of an overlap's end bears, if only that does; upright: over so much a channel holds its runner upright; tabs: a roof's four, where they are pushed
const RIDE = { mouth: 12, ends: 10, upright: 40, rail: { y: [10.8, 170], x: -1.1, z: [17.5, 22.35] }, run: { y: [12.7, 171], x: -4.8, z: [10.25, 30.25], open: [17.5, 22.75] }, lip: [10.25, 30.75], tabs: { x: -4.25, y: [12, 141] } };
const halvesOf = (a, b) => [[a, (a + b) / 2], [(a + b) / 2, b]], endsOf = (a, b) => [[a, a + RIDE.ends], [b - RIDE.ends, b]], midOf = ([a, b]) => (a + b) / 2;
// What bears these forces, [[N upwards, at, mm], …], where two things overlap from a to b: its front and its rear half, both up; or its ends, the rear one down. -> [{on: [from, to], up: N}, …]
function borne(forces, a, b) {
  const by = places => { const [p, q] = places.map(midOf), all = forces.reduce((s, [n]) => s - n, 0), rear = forces.reduce((s, [n, y]) => s - n * (y - p), 0) / (q - p); return places.map((on, i) => ({ on, up: i ? rear : all - rear })); };
  const even = by(halvesOf(a, b)); return even.every(p => p.up >= 0) ? even : by(endsOf(a, b));
}
// A drawer of this caliber, in its own place (its underside at 0): its tray, what goes in it (g) and where all that lies; lean: how far behind the frame's front all of it has its middle, shut
async function drawerPlan(c, size) {
  const m = await mesh(c.files.insert), D = m.home, silica = c.parts.find(p => p.name === "Silica cassette").at, xs = c.holes.map(h => h[0]), ys = c.holes.map(h => h[1]), R = c.cartridge.rim_diameter / 2, all = [-1e3, 1e3], [own, at] = c.loads[c.front], full = own + c.holes.length * c.round_g;
  const head = c.parts.filter(p => p.with_drawer && !/^Runner|^Silica|deck|pad/.test(p.name)).reduce((a, p) => a + weigh(c, p.name), 0), dry = weigh(c, "Silica cassette") + weigh(c, "Silica cassette's lid") + c.silica_g / drawersOf(c).length, tray = own - head - dry;      // head: its front, with all that is on it
  const y = (own * at - head * (D[0][1] + 4) - dry * (silica[1] + 4.4)) / tray, half = Math.min(y - Math.min(...ys), Math.max(...ys) - y) + R, five = (lo, hi) => [0, 1, 2, 3, 4].map(i => lo + (i + 0.5) * (hi - lo) / 5);      // the middle of the tray's weight, so that the drawer's is where it is
  return { c, full, lean: (own * at + c.round_g * ys.reduce((a, b) => a + b, 0)) / full, model: model(m, NOWHERE, STIFF.PLA, size),
    load: [standing(c), { spots: cross2(five(Math.min(...xs) - R, Math.max(...xs) + R), five(y - half, y + half), (x, y) => [x, y]), z: c.height - c.hole_depth, r: 3, force: [0, 0, -N(tray)] },
      { region: near(TOP, all, [D[0][1] - 1, D[0][1] + 8], 0, 1e3), force: [0, 0, -N(head)] }, { spots: [1, 3, 5, 7].map(k => [D[0][0] + k * (D[1][0] - D[0][0]) / 8, silica[1] + 4.4]), z: silica[2], r: 3, force: [0, 0, -N(dry)] }] };
}
// A frame with its drawers shut, in the lower one's own place: {drawers: their plans, frame and runner (the left one): their models, lean: what it weighs, its divider and its runners' springs with it, and how far behind its front, top: its roof, XR: x on its right, for
// one on its left, and where it stands (feet) and carries the next one (roof): each side's front half, each side's rear half, the back between them}
async function framePlan({ drawers: ds }, size) {
  const cs = ds.map(d => playCal(d.id)), { loads: L } = set.accessories.sums, own = name => cs[0].parts.find(p => p.name === name), part = own("Frame"), run = own("Runner"), [m, r, ...drawers] = await Promise.all([mesh(part.file, part), mesh(run.file, run), ...cs.map(c => drawerPlan(c, size))]);
  const [x0, y0, z0] = part.at, [wide, deep, high] = cs[0].size, x1 = x0 + wide, y1 = y0 + deep, ym = (y0 + y1) / 2, top = z0 + high, weights = [[L.frame[0] * grown(part.file), L.frame[1]], ds.length > 1 && L.divider, ...ds.map(() => L.springs)].filter(Boolean), g = weights.reduce((s, [g]) => s + g, 0);
  const stands = (face, z) => [...cross2([[x0 - 1, x0 + 9], [x1 - 9, x1 + 1]], [[y0 - 1, ym], [ym, y1 + 1]], (x, y) => near(face, x, y, z)), near(face, [x0 + 9, x1 - 9], [y1 - 5, y1 + 1], z)];
  const runner = model(r, run.at, STIFF.PETG, [1.2, 3.5, 1.2], 5); runner.roll = [(x0 + x1) / 2, midOf(RIDE.run.z)];      // fine across, for its web is 2.4 mm thick; roll: about where it is turned to be the right one
  return { drawers, runner, frame: model(m, part.at, STIFF.PETG, size), lean: [g, weights.reduce((s, [g, y]) => s + g * y, 0) / g], z0, top, XR: x => x0 + x1 - x, feet: stands(UNDER, z0), roof: stands(TOP, top) };
}
const SHARES = [[0, 1], [2, 3], [4]];                  // which of those go together: a drawer and all else in a frame weigh on its left and right alike
// A full drawer, so far out, mm, on its two runners, each half as far out, and those in their channels. -> {r: its tray's answer, hangs: [{on, up}, …]: how both its runners bear it, runs: a left runner's answer and a right one's, each: [[N, mm], …]: all that acts
// upwards on one, and where, held: how the frame bears one, twist: N, how hard its upper lip pulls that outward and its lower one pushes it inward, over so much of it (upright), sinks: y -> how far the runners let it down there}. Along the frame, from its front, all of it
async function drawerCase({ XR, runner, drawers }, n, out) {
  const { model: M, load } = drawers[n], { rail, run } = RIDE, { loads: L, runners_go } = set.accessories.sums, mid = midOf(run.z), go = Math.min(out / 2, runners_go), a = Math.max(run.y[0] - go, rail.y[0] - out), b = Math.min(run.y[1] - go, rail.y[1] - out), by = mm => ([p, q]) => [p + mm, q + mm];
  const on = places => (...ways) => places.flatMap((p, i) => [rail.x, XR(rail.x)].map(x => strip([x], by(out)(p), rail.z[ways[i] === TOP ? 1 : 0], ways[i]))), ends = on(endsOf(a, b)), r = await solved(M, out.toFixed(1), load, { rest: [on(halvesOf(a, b))(UNDER, UNDER), ends(UNDER, UNDER), ends(UNDER, TOP)] });
  const hangs = (r.set ? endsOf : halvesOf)(a, b).map((on, i) => ({ on, up: r.push[2 * i] + r.push[2 * i + 1] })), own = [-N(L.runners[0] / 2), L.runners[1] - go], held = borne([...hangs.map(h => [-h.up / 2, midOf(h.on)]), own], Math.max(RIDE.mouth, run.y[0] - go), run.y[1] - go);
  const from = held[0].on[0], upright = [from, Math.min(from + RIDE.upright, run.y[1] - go)], twist = hangs.reduce((s, h) => s + h.up / 2, 0) * (rail.x - run.x) / (run.z[1] - run.z[0]);
  // the right one is the left one turned over about y (rail.py): so it is worked out as that, with all that acts on it upside down
  const side = way => { const at = (x, on, z, x1, z1) => ({ ...strip([x], by(go)(on), way > 0 ? z : 2 * mid - z), force: [x1, 0, way * z1] });
    return solved(runner, [way, go.toFixed(1), ...hangs.map(h => h.up.toFixed(2))].join("/"), [...hangs.map(h => at(rail.x, h.on, run.open[h.up < 0 ? 1 : 0], 0, -h.up / 2)), ...held.map(h => at(run.x, h.on, run.z[h.up < 0 ? 1 : 0], 0, h.up)), at(run.x, by(-go)(run.y), run.z[1], 0, own[0]), at(run.x, upright, run.z[1], -twist, 0), at(run.x, upright, run.z[0], twist, 0)],
      { sits: held.map(h => at(run.x, h.on, run.z[0], 0, 0)), probe: hangs.map(h => at(rail.x, h.on, run.open[0], 0, 0)) }); };
  const runs = await Promise.all([side(1), side(-1)]), [p, q] = hangs.map(h => midOf(h.on)), [u, v] = runs[0].probe;
  return { r, out, go, hangs, runs, held, twist, upright, each: [...hangs.map(h => [-h.up / 2, midOf(h.on)]), ...held.map(h => [h.up, midOf(h.on)]), own], sinks: y => u + (v - u) * (y - p) / (q - p) };
}
// Every frame of a column, all drawers full, from the bottom up. frames: [{P: framePlan's, out: [mm, …]}], cover: the uppermost one's, [g, mm], base: [[g, mm], …] what is under the lowest one, tie: N it is pulled back with
// -> {parts: [{frame, drawers: [part, …], runners: [[left, right], …]}, …], under: N on what is under it, and mid: how far behind the frame's front that is, mm}, a part: {mix: [[answer, times], …] for blend(), forces: all that acts on it, N upwards}.
// at_y: the same forces, each with how far behind the frame's front it is, [N, mm]; hung: how the frame bears its runners, and holds them upright, [{n: which drawer, force, spots, z}, …]
async function boxColumn(frames, { cover = [0, 0], base = [], tie = 0 } = {}) {
  const asked = frames.map(({ P, out }) => Promise.all(P.drawers.map((_, n) => drawerCase(P, n, out[n])))); for (const { P } of frames) warm(P.frame);
  const cases = await Promise.all((await Promise.all(asked)).map(async (own, k) => {      // each frame's answers: to what each drawer does to it, to 1 N on each part of its roof, and to 1 N of the tie's
    const { P } = frames[k], { XR, feet } = P, { run, lip, tabs } = RIDE, both = x => [x, XR(x)], ask = (key, load) => solved(P.frame, key, load, { rest: [feet] });
    const bears = own.map(({ held, twist, upright }, n) => { const up = drawersOf(P.drawers[n].c)[n][2], aside = (z, f) => both(run.x).map((x, i) => ({ ...strip([x], upright, z + up), force: [i ? -f : f, 0, 0], n })); return [...held.map(h => ({ ...strip(both(run.x), h.on, lip[h.up < 0 ? 1 : 0] + up), force: [0, 0, -2 * h.up], n })), ...aside(lip[1], twist), ...aside(lip[0], -twist)]; });
    const pulled = (z, f) => ({ spots: cross2(both(tabs.x), tabs.y, (x, y) => [x, y]), z, r: 1, force: [0, f, 0] });
    const [roof, ins, ties] = await Promise.all([Promise.all(SHARES.map((of, i) => ask("on/" + i, of.map(q => ({ region: P.roof[q], force: [0, 0, -1 / of.length] }))))), Promise.all(bears.map((load, n) => ask(["in", n, own[n].out.toFixed(1), ...own[n].held.map(h => h.up.toFixed(2))].join("/"), load))), tie ? ask("tie", [pulled(P.top, 1), pulled(P.z0, -1)]) : null]);
    return { own, roof, ins, ties, hung: bears.flat() };
  }));
  const parts = [], { tied, ground } = set.accessories.sums; let above = [0, 0, 0], from = [0, 0, 0], under = 0, mid = 0;
  for (let k = frames.length; k--;) {                  // what a frame pushes down with, the next one bears at the same places
    const { P } = frames[k], { own, roof, ins, ties, hung } = cases[k], lid = k === frames.length - 1 ? cover : [0, 0], g = P.lean[0] + lid[0], m = P.lean[0] * P.lean[1] + lid[0] * lid[1], lever = lid === cover ? tie * (tied.z - P.top) : 0;      // lever: the tie pulls a little over the roof
    const y = roof.map(r => r.places.reduce((s, p) => s + p[1], 0) / r.places.length), off = above.reduce((s, v, i) => s + v * (from[i] - y[i]), 0), rear = (N(g) * (m / g - y[0]) + off + lever) / (y[1] - y[0]), on = [above[0] + N(g) - rear, above[1] + rear, above[2]];      // its own weight, on its sides' two halves so that it is where it is; off: this frame's grid has the places a little beside where the one above has them
    const mix = [...roof.map((r, i) => [r, on[i]]), ...ins.map(r => [r, 1]), ...(tie ? [[ties, tie]] : [])], push = P.feet.map((_, q) => mix.reduce((s, [r, times]) => s + times * r.push[q], 0)), feet = push.map((v, q) => [v, roof[0].rests[q][1]]);
    const at_y = [...above.map((v, i) => [-v, from[i]]), [-N(g), m / g], ...own.flatMap(({ held }) => held.map(h => [-2 * h.up, midOf(h.on)])), ...feet];
    above = SHARES.map(of => of.reduce((s, q) => s + push[q], 0)); from = SHARES.map(of => of.reduce((s, q) => s + feet[q][1], 0) / of.length); under = feet.reduce((s, [n]) => s + n, 0); mid = feet.reduce((s, [n, y]) => s + n * y, 0) / under;
    parts[k] = { frame: { mix, forces: at_y.map(f => f[0]), at_y, turned: tie * (P.top - P.z0) + lever, hung }, runners: own.map(({ runs, go, twist, each }) => runs.map(r => ({ mix: [[r, 1]], go, twist, forces: each.map(f => f[0]), at_y: each }))),
      drawers: own.map(({ r, out, sinks }, n) => ({ mix: [[r, 1]], sinks: y => sinks(y - out), forces: [-N(P.drawers[n].full), ...r.push], at_y: [[-N(P.drawers[n].full), P.drawers[n].lean], ...r.push.map((v, i) => [v, r.rests[i][1]])] })) };
  }
  const all = base.reduce((s, [g]) => s + N(g), under); return { parts, under: all, mid: (under * mid + base.reduce((s, [g, y]) => s + N(g) * y, 0) + tie * (frames[0].P.z0 - ground)) / all };
}
// What is under and on a column, for that: a plain cover, or the handle's; on a table its base and its feet, in when it is tied
const columnEnds = (based, tied, handled) => { const { loads: L } = set.accessories.sums, two = ([g, y]) => [g, y]; return { cover: two(L[handled ? "cover-handle" : "cover-plain"]), base: based ? [L.base, L[tied ? "feet-in" : "feet-out"]].map(two) : [] }; };

// ------------------------------------------------------------------ onto the model
let felts = 0;
// A part as it is worked out, {M, part, …}, with its answers added up and judged; its sag has in it what its runners let it down
function judged(own, M, { mix, sinks, go, ...sums }) { const at = blend(M, mix), J = judge(M, at); return { M, at, sinks, go, ...sums, ...own, ...J, sag: J.sag + (sinks ? Math.abs(sinks(0)) : 0) }; }
// What an item feels, for shade.js. f: judged()'s; top: the share that is red; more(x, y): how much further up or down it is carried, x as it is drawn and y in the part's own place
function feel(it, f, top, more) {
  const { M, at, shares } = f, { pose } = it.m, off = shifts(it.m, it.off), n = M.of.length, out = new Float32Array(4 * n); f.more = (v, i) => more(pose[0][1] * v[i + pose[0][0]] + off[0], v[i + 1]);
  for (let c = 0, o = 0; c < n; c++, o += 4) {
    const i = M.of[c], k = 9 * i + 6; for (let a = 0; a < 3; a++) out[o + a] = pose[a][1] * at[k + pose[a][0]]; out[o + 2] += f.more(M.at, 3 * i); out[o + 3] = shares[i] >= 1 ? 2 : Math.min(1, shares[i] / top);
  }
  feltDrop(it); it.felt = { id: ++felts, buf: buffer(out) };
}
// Where the most loaded corner of such a part is drawn, bent and all; and a point of the picture in the part's own place
function feltAt({ M, it, at, more, worst: i }) { const k = LOOK.bend, p = shown3(it.m.pose, shifts(it.m, it.off), [0, 1, 2].map(a => M.at[3 * i + a] + k * at[9 * i + 6 + a]), 0); p[2] += k * more(M.at, 3 * i); return p; }
const inOwn = (it, q) => { const off = shifts(it.m, it.off), p = [0, 0, 0]; it.m.pose.forEach(([k, s], a) => p[k] = s * (q[a] - off[a])); return p; };
function follow(it, dz) {                              // a part that isn't worked out goes along with the one that carries it
  const { geo: { P }, pose: [[kx, sx], [ky, sy]] } = it.m, [ox, oy] = shifts(it.m, it.off), out = new Float32Array(P.length / 3 * 4), [ux, uy, uz] = carryBack({ R: (it.body || STILL).R, t: NOWHERE }, [0, 0, 1]);      // up, for one that is turned besides: a knob
  for (let i = 0, o = 0; i < P.length; i += 3, o += 4) { const z = dz(sx * P[i + kx] + ox, sy * P[i + ky] + oy); out[o] = ux * z; out[o + 1] = uy * z; out[o + 2] = uz * z; out[o + 3] = -1; }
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
const WORTH = `Estimates for solid PLA (drawers) and PETG (frames, runners), assumed to break at ${FLAT} MPa, and at ${ACROSS} between the printed layers: infill, warmth, years under load and the thin springs and clips are left out, and nothing has been printed to check them.`;
// What the colours say: red is the most loaded spot (share: how much of what breaks it), or what breaks the plastic
function legend(share) {
  $("sscale").value = ST.limit ? "limit" : "here"; sync();
  $("rampt").innerHTML = `${ST.limit ? "100 %" : percent(share)}<span> of what breaks it</span>`; $("broke").hidden = share < 1;
}
function legendAt(share) { $("tick").hidden = share === undefined; if (share !== undefined) $("tick").style.left = Math.min(1, share / ST.top) * 100 + "%"; }      // where the spot under the pointer is on it
const percent = s => `${(100 * s).toFixed(s < 0.0995 ? 1 : 0)} %`, spare = s => s >= 1 ? 0 : 1 / Math.max(s, 1e-4), times = x => x >= 100 ? "over 100×" : x >= 10 ? x.toFixed(0) + "×" : x.toFixed(1) + "×", mpaOf = v => v.toFixed(v < 9.95 ? v < 0.095 ? 2 : 1 : 0);
function nearestOf({ at, count }, p) { let i = 0, d = Infinity; for (let k = 0; k < count; k++) { const q = (at[3 * k] - p[0]) ** 2 + (at[3 * k + 1] - p[1]) ** 2 + (at[3 * k + 2] - p[2]) ** 2; if (q < d) { d = q; i = k; } } return i; }      // the corner nearest to p
function readoutAt(e) { const c = canvas.getBoundingClientRect(), out = $("readout"); out.style.transform = `translate(${Math.min(c.width - out.offsetWidth - 8, e.clientX - c.left + 18)}px, ${Math.max(8, e.clientY - c.top - 58)}px)`; }
function readoutOf(p, name, i, e) { ST.read = [viewNow()]; $("readout").innerHTML = `<b class="num">${mpaOf(p.mpa[i])} MPa</b><small>${esc(name)}, ${percent(p.shares[i])} of what breaks it</small>`; legendAt(p.shares[i]); readoutAt(e); }
function readoutOld() { if (ST.read && ST.read[0] !== viewNow()) { $("readout").hidden = true; legendAt(); ST.read = null; } }      // the view has turned since
$("sscale").onchange = () => { ST.limit = $("sscale").value === "limit"; if (mode === "playground") { playHash(); if (SH.res) shelfShow(); } else if (PS.felt.length) stressShow(); };
const viewNow = () => [cam.theta, cam.phi, cam.dist, ...cam.target].join();

// ------------------------------------------------------------------ one part in the Editor: the face "stress"
// The frames as they are shown, every drawer full; of the chosen part, each one there is, in its colours, and the rest faint. A drawer pulled meanwhile is worked out again.
// How they stand is said by the Playground's verdict: its words, by its sum, for such a column on its base and not tied (columnHow(), columnsSay()). It comes first, and before the finite elements are done.
// PS: {name: the part ("": none), token, busy, felt: [{layer, drawer, side, M, at, mpa, shares, …, it}], was: what the items were before, worst, verdict, moved: a drawer is no longer where it was worked out, or is being pulled, failed, said: what was told last}
const PS = { name: "", token: 0, busy: false, felt: [], was: new Map(), worst: null, big: 1, verdict: null, moved: false, failed: false, said: "" };
const bears = name => !!cal.open && /^(Frame|Tray|Runner)$/.test(name);      // what the sums know: a frame, a drawer's tray and its runners
function stressOn(name, from) {
  if (MS.on) measureMode(false); Pieces.quit(); Pieces.bring(Pieces.named(name)); PS.name = name; Card.go("stress", { title: `Stress in the ${name.toLowerCase()}`, from }); solids(); markPick(); stressRun(); frameAll(true, bounds(items.filter(it => it.name === name)), 600);
}
function stressOff() {
  PS.token++; if (PS.busy) newEra(); stressPlain(); cancelAnimationFrame(bending); LOOK.bend = 0;
  Object.assign(PS, { name: "", busy: false, moved: false, felt: [], worst: null, failed: false, said: "" }); $("bsaid").textContent = ""; $("readout").hidden = true; legendAt(); $("msvg").innerHTML = ""; status(""); Card.leave("stress"); solids(); arrange(); frameAll(true);
}
function stressPlain() { for (const [it, was] of PS.was) { feltDrop(it); Object.assign(it, was); } PS.was.clear(); }      // the parts as they were
const stressCols = () => { const { c, layers } = shown, each = drawersOf(c).length, outs = allOut(c, layers).map(outAt), all = Array.from({ length: layers }, (_, k) => outs.slice(k * each, (k + 1) * each)); return isOn("row", c) ? all.map(o => [o]) : [all]; }, stressId = () => playId({ id: shown.c.id, v: $("variant").value, front: FRONT.now });      // the columns, each frame's drawers' openings, from the bottom up; the kind of drawer
function stressStands() {                              // that needs no finite elements: it is there before they are, while a drawer is pulled, and when they fail
  const c = playCal(stressId()); PS.moved = true; PS.verdict = columnsSay(stressCols().map((col, i) => columnHow(col.map(outs => outs.map((out, n) => ({ c, n, out }))), { key: i + ",0", tied: false, based: true })), false); stressSays();
}
async function stressRun() {
  const t = ++PS.token, each = drawersOf(shown.c).length, id = stressId(), cols = stressCols(), { name } = PS, at = JSON.stringify(cols), ends = () => { PS.busy = false; PS.moved = JSON.stringify(stressCols()) !== at; };      // moved: a drawer is held somewhere else by now; let go, it is worked out there
  PS.busy = true; PS.failed = false; stressStands();
  try {
    CREW.made = () => {}; const P = await framePlan({ drawers: Array(each).fill({ id }) }, 5), /* the fine grid on a phone too: 6 to 10 s on one four times slower than this was tried on, and the coarse one flatters */ done = (await Promise.all(cols.map(col => boxColumn(col.map(out => ({ P, out })), columnEnds(true, false, false))))).flatMap(r => r.parts);      // side by side, each stands on its own
    if (t !== PS.token) return;
    PS.felt = done.flatMap(({ frame, drawers, runners }, layer) => name === "Frame" ? [judged({ layer }, P.frame, frame)] : name === "Tray" ? drawers.map((r, drawer) => judged({ layer, drawer }, P.drawers[drawer].model, r)) : runners.flatMap((two, drawer) => two.map((r, i) => judged({ layer, drawer, side: i ? -1 : 1 }, P.runner, r))));
    ends(); stressShow(); if (!PS.moved) stressTell();
  } catch (e) { if (t === PS.token && e !== STALE) { stressPlain(); ends(); Object.assign(PS, { failed: true, felt: [], worst: null }); LOOK.bend = 0; arrange(); console.warn(e); stressSays(); if (!PS.moved) stressTell(); } }
}
function stressShow() {                                // each one's own mesh, bent and coloured, in place of the plain one
  stressPlain(); const w = PS.worst = PS.felt.reduce((a, b) => b.share > a.share ? b : a);
  ST.top = ST.limit ? 1 : w.share; legend(w.share);
  for (const f of PS.felt) {
    const it = f.it = items.find(i => i.name === PS.name && i.layer === f.layer && (f.drawer === undefined || i.drawer === f.drawer) && (!f.side || i.part.side < 0 === f.side < 0)); PS.was.set(it, { m: it.m, col: it.col, base: it.base });
    it.m = f.side < 0 ? posed(f.M.m, { roll: f.M.roll }) : f.M.m; it.col = hex(HEAT[0]); if (it.part) it.base = sub(it.base, it.part.at); feel(it, f, ST.top, (x, y) => f.sinks ? f.sinks(y) : 0);      // the sums have a part where it is in its frame or its drawer
  }
  const sag = Math.max(...PS.felt.map(f => f.sag)), far = Math.hypot(...sub(w.M.m.max, w.M.m.min)); PS.big = LARGER.find(k => k * sag <= far * 0.05) || 1; bendTo(PS.big); arrange(); stressSays();
}
function stressSays() {
  const w = PS.worst, V = PS.verdict, more = PS.felt.length > 1 ? `, in the most loaded of ${PS.felt.length}` : "", sign = icon("alert"), high = shown.layers > 1, old = PS.busy || PS.moved, breaks = !old && w?.share >= 1; $("stressed").classList.toggle("stale", old); $("heat").hidden = !w;
  const says = w && (w.share >= 1 ? "By our estimate the plastic would break here." : `By our estimate nothing breaks${spare(w.share) < 4 ? ", but without much to spare" : ""}: its most loaded spot could take ${times(spare(w.share))} as much.`);
  const does = old ? "Working it out…" : PS.failed ? "Couldn’t work it out." : says, bad = V.bad || V.care;
  refresh("stressed", `<p class="lead">${V.title}.</p><p${bad ? ` class="warn">${sign}<span` : ""}>${V.say}${bad ? "</span>" : ""}</p><p${breaks ? ` class="warn">${sign}<span` : ""}>${does}${breaks ? "</span>" : ""}</p>${w ? `<div class="figs"><span><b>${mpaOf(w.mpa[w.worst])} MPa</b> there</span><span><b>${percent(w.share)}</b> of what breaks it</span></div>` : PS.failed && !old ? '<button class="btn" id="sagain">Try again</button>' : ""}`);
  refresh("stressnote", `<p class="note">For solid plastic, with every drawer full${more}, ${high ? "the frames clipped together, " : ""}on a base with its feet out and not tied to a wall. Nothing has been printed to check it.</p>${fold("What it is worth", `Every round is on its own place, a drawer hangs on its two runners, and every frame stands on the sides and the back of the one under it. Bending drawn ${PS.big > 1 ? `${PS.big} times ` : ""}larger. ${WORTH}${phone() ? " The Playground’s figures are a little lower on a phone: its grid is coarser." : ""}`)}`);
}
function stressTell() { const said = [...$("stressed").querySelectorAll("p")].map(p => p.textContent).join(" "); if (said !== PS.said) $("bsaid").textContent = PS.said = said; }      // aloud, once
$("stressed").onclick = e => { if (e.target.closest("#sagain")) { stressRun(); $("ctitle").focus({ preventScroll: true }); } };
function stressMarks() {                               // the most loaded spot
  readoutOld(); const w = PS.worst; if (!w || !w.it) return; const at = toScreen(feltAt(w));
  $("msvg").innerHTML = at ? `<circle class="ring" cx="${at[0]}" cy="${at[1]}" r="8"/>` + label(at, `${mpaOf(w.mpa[w.worst])} MPa`) : "";
}
function stressHover(e) {                              // the stress under the pointer
  if (MS.on || !PS.felt.length) return; const hit = pickPoint(e), f = hit && PS.felt.find(f => f.it === hit.it); $("readout").hidden = !f; if (f) readoutOf(f, PS.name, nearestOf(f.M, inOwn(f.it, hit.at)), e); else legendAt();
}
