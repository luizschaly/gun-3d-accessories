"use strict";
// Stress, its sums: what a frame and its drawers carry with their rounds in them, drawn on them from green to red, for the playground's wall and for one part in the Editor. The parts are worked out by
// finite elements in workers (strength.js); here are the loads and where the parts touch each other, and at the end the Editor's face for it. The wall and the shelf are shelf.js.
//
// The loads: every round stands on its own place in its drawer; the tray with its deck, the head with its card, the cassette with its silica gel and
// the frame weigh what they weigh. A frame stands with its two sides and its closed back on those of the one under it. Every part is free and its forces balance: a
// drawer by its rounds and by what its bay pushes back, the floor or the shelf from below and, when it is open, the shelf or the roof on its back end; a frame by its drawers, by what stands on it
// and by what it stands on. What one part pushes with, the other bears. So a part is made ready once (about a second) and each new load on it takes a moment.
const ST = { limit: false, top: 1, read: null, hover: 0 };      // limit: red is what breaks the plastic, not the most loaded spot; top: how much of that is red; read, hover: the pointer's
const FLAT = 50, ACROSS = 25, STIFF = { PLA: 3500, PETG: 2100 };      // MPa, typical of prints: what breaks them, what parts their layers, how stiff they are (as in the generator's checks_shared.py)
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
function model(m, base, E, size = phone() ? 7 : 5) {      // size: its grid's boxes, mm (a wall on a phone has coarser ones, for its many parts). A finer one finds up to a third more at the worst spots, for twice the time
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
function solved(M, key, load, rest) {                  // one load's answer, kept: {at, push, set, places, rests}: the last two are where the loads and what it rests on really are, [x, y] each, for the grid has them a little beside where they were asked for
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
// The line a frame, or a column, tips forward over, mm in its own place: its front edge, or that of its feet
const tipEdge = based => { const { feet } = set.accessories; return based ? Math.min(...feet.at.map(p => p[1])) - feet.r : set.calibers[0].parts.find(p => p.name === "Frame").at[1]; };
// Where a full drawer's weight is while it is shut, or its frame's: [g, g × mm behind the frame's front]
async function leanOf(c, drawer) {
  const parts = c.parts.filter(p => !!p.with_drawer === drawer).map(p => ({ part: p, name: p.name, kind: "part", off: p.at })), all = (drawer ? [{ part: { file: c.files.insert }, name: "Tray", kind: "tray", off: NOWHERE }] : []).concat(parts).filter(it => partGrams(c, it));
  await Promise.all(all.map(async it => it.m = await mesh(it.part.file, it.part)));
  return [...all.flatMap(it => piecesOf(c, it)), ...(drawer ? rounds(c, c.holes.length, NOWHERE) : [])].reduce(([g, m], p) => [g + p.g, m + p.g * p.at[1]], [0, 0]);
}
// What clips, covers and bases weigh together, and where, as leanOf
const together = loads => loads.reduce(([a, b], [c, d]) => [a + c, b + d], [0, 0]), leans = (frame, drawers) => [leanOf(frame, false), ...drawers.map(([c, out]) => leanOf(c, true).then(([g, m]) => [g, m - g * out]))];      // a frame's and its drawers', each so far out
const past = over => `${-over < 1 ? "less than 1" : (-over).toFixed(0)} mm`;      // how far the weight is past the edge, in words
const joinsLean = acc => acc.reduce(([g, m], it) => { const y = meshPiece(it, it.acc.g).at[1]; return [g + it.acc.g, m + it.acc.g * (it.box.j ? 2 * PL.dims.wy - y : y)]; }, [0, 0]);
// What stands by itself: columns side by side are clipped together, the back row isn't to the front one. acc: the items of what joins and covers them, board: a shelf's place, or null
// -> [{j: its row, cols: which columns, g, over: how far its weight is from the line it would tip over, mm, edge: what that line is, back: it is the board's rear edge}]
async function wallBodies(boxes, acc, board) {
  const own = (j, y) => j ? 2 * PL.dims.wy - y : y, bodies = [];
  for (const { i, j } of boxes.filter(b => !b.k).sort((a, b) => a.j - b.j || a.i - b.i)) { const last = bodies[bodies.length - 1]; if (last && last.j === j && last.cols[last.cols.length - 1] === i - 1) last.cols.push(i); else bodies.push({ j, cols: [i] }); }
  return Promise.all(bodies.map(async b => {
    const mine = box => box.j === b.j && b.cols.includes(box.i), loads = await Promise.all(boxes.filter(mine).flatMap(({ drawers }) => leans(drawers[0].c, drawers.map(({ d, c }) => [c, d.open]))));
    loads.push(joinsLean(acc.filter(it => mine(it.box))));
    const [g, m] = together(loads), foot = tipEdge(PL.acc), [end, rear] = board ? [board.y, board.y + board.D].map(y => own(b.j, y)).sort((a, b) => a - b) : [-Infinity, Infinity], front = m / g - Math.max(foot, end), back = rear - m / g < front;
    return { ...b, g, back, over: back ? rear - m / g : front, edge: back || end > foot ? "the board’s edge" : PL.acc ? "the front edge of its feet" : "its front edge" };
  }));
}
// A drawer of this caliber, in its own place (its underside at 0): its tray, what goes in it (g) and where all that lies
async function drawerPlan(c, size) {
  const m = await mesh(c.files.insert), D = m.home, silica = c.parts.find(p => p.name === "Silica cassette").at, xs = c.holes.map(h => h[0]), ys = c.holes.map(h => h[1]), R = c.cartridge.rim_diameter / 2, all = [-1e3, 1e3];
  const g = { tray: weigh(c, "Tray", "tray") + weigh(c, "Hole deck"), head: c.parts.filter(p => p.with_drawer && !/^Runner|^Silica|deck|pad/.test(p.name)).reduce((a, p) => a + weigh(c, p.name), 0), silica: weigh(c, "Silica cassette") + weigh(c, "Silica cassette's lid") + c.silica_g / drawersOf(c).length };
  const [all_g, all_m] = await leanOf(c, true), lo = Math.min(...ys) - R, hi = Math.max(...ys) + R;
  const y = (all_m - c.round_g * ys.reduce((a, b) => a + b, 0) - g.head * (D[0][1] + 4) - g.silica * (silica[1] + 4.4)) / g.tray, half = Math.min(y - lo, hi - y);      // the middle of the tray's weight, so that the drawer's is where it is
  return { c, D, lean: all_m / all_g, model: model(m, NOWHERE, STIFF.PLA, size), full: total(g) + c.holes.length * c.round_g, lanes: [[D[0][0] - 1, D[0][0] + 24], [D[1][0] - 24, D[1][0] + 1]], halves: [[D[0][0] - 1, (D[0][0] + D[1][0]) / 2], [(D[0][0] + D[1][0]) / 2, D[1][0] + 1]],
    load: [standing(c), { region: near(TOP, [Math.min(...xs) - R, Math.max(...xs) + R], [y - half, y + half], c.height - c.hole_depth), force: [0, 0, -N(g.tray)] },
      { region: near(TOP, all, [D[0][1] - 1, D[0][1] + 8], 0, 1e3), force: [0, 0, -N(g.head)] }, { spots: [1, 3, 5, 7].map(k => [D[0][0] + k * (D[1][0] - D[0][0]) / 8, silica[1] + 4.4]), z: silica[2], r: 3, force: [0, 0, -N(g.silica)] }] };
}
// A frame with its drawers shut, in the lower one's own place: {drawers: their plans, frame: its model, lean: leanOf's, bays: [[a drawer's floor, the ceiling over it], …], and where it stands (feet)
// and carries the next one (roof): each side's front half, each side's rear half, the back between them}
async function framePlan({ drawers: ds }, size) {
  const cs = ds.map(d => playCal(d.id)), part = cs[0].parts.find(p => p.name === "Frame"), [m, lean, ...drawers] = await Promise.all([mesh(part.file, part), leanOf(cs[0], false), ...cs.map(c => drawerPlan(c, size))]);
  const [x0, y0, z0] = part.at, [wide, deep, high] = cs[0].size, x1 = x0 + wide, y1 = y0 + deep, ym = (y0 + y1) / 2, top = z0 + high, floors = drawersOf(cs[0]).map(p => p[2]), bay = top + z0 - floors[floors.length - 1];      // its roof is as thick as its floor, and its bays are alike
  const stands = (face, z) => [...cross2([[x0 - 1, x0 + 9], [x1 - 9, x1 + 1]], [[y0 - 1, ym], [ym, y1 + 1]], (x, y) => near(face, x, y, z)), near(face, [x0 + 9, x1 - 9], [y1 - 5, y1 + 1], z)];
  return { drawers, frame: model(m, part.at, STIFF.PETG, size), lean, bays: floors.map(z => [z, z + bay]), feet: stands(UNDER, z0), roof: stands(TOP, top) };
}
const SHARES = [[0, 1], [2, 3], [4]];                  // which of those go together: a drawer and all else in a frame weigh on its left and right alike
// A full drawer, so far out, mm, and what holds it: its bay's floor under all of it, or that floor's edge and, when the drawer would tip, the ceiling above its back
async function drawerCase({ D, model: M, lanes, halves, load }, out) {
  const a = Math.max(D[0][1], out), b = D[1][1], mid = (a + b - 9) / 2, edge = lanes.map(x => near(UNDER, x, [a - 1, a + 12], 0));
  const rest = [cross2(lanes, [[a - 1, mid], [mid, b]], (x, y) => near(UNDER, x, y, 0)), edge.concat(lanes.map(x => near(UNDER, x, [a - 1, b], 0))), edge.concat(halves.map(x => near(TOP, x, [b - 14, b + 1], D[1][2] - 1, 2.2)))];
  const r = await solved(M, Math.round(out), load, rest), set = rest[r.set];
  return { r, on: [0, 2].map(i => ({ R: set.slice(i, i + 2), mid: r.rests.slice(i, i + 2), up: r.push[i] + r.push[i + 1] })) };      // left and right of the same place are one
}
// Every frame of a column, all drawers full, from the bottom up. frames: [{P: framePlan's, out: [mm, …], more: what is clipped to it, [g, g × mm]}]
// -> {parts: [{frame, drawers: [part, …]}, …], under: N on what is under it, and mid: how far behind the frame's front that is, mm}, a part: {mix: [[answer, times], …] for blend(), forces: all that acts on it, N upwards}.
// The lowest frame's floor lies flat on something, so nothing bends it. at_y: the same forces, each with how far behind the frame's front it is, [N, mm]: the weights where the parts have them, what comes from
// another part where it has it. meets: where a drawer's push is on it and on the frame, mm
async function boxColumn(frames) {
  const pads = ({ lo, hi }, [x, y], z) => {            // a region as spots about the middle of what really touches there, so that the push keeps its lever
    const [p, q] = [[x, 0], [y, 1]].map(([m, a]) => { const half = Math.max(1, Math.min(m - lo[a], hi[a] - m)), n = Math.max(4, Math.round(half / 5)); return Array.from({ length: n }, (_, i) => m + half * 0.9 * ((2 * i + 1) / n - 1)); });
    return { spots: cross2(p, q, (a, b) => [a, b]), z, r: 1 };
  };
  const asked = frames.map(({ P, out }) => Promise.all(P.drawers.map((D, n) => drawerCase(D, out[n])))); for (const { P } of frames) warm(P.frame);
  const cases = await Promise.all((await Promise.all(asked)).map(async (own, k) => {      // each frame's answers to 1 N at each place where something presses on it
    const { P, out } = frames[k], unit = (key, loads) => solved(P.frame, key, loads.map(load => ({ ...load, force: [0, 0, -1 / loads.length] })), [P.feet]);
    const inside = own.flatMap(({ on }, n) => on.map(({ R, mid, up }) => { const lid = R[0].face[1] === TOP, back = out[n], to = mid.map(([x, y]) => [x, y - back]); return { up, y: (to[0][1] + to[1][1]) / 2, flat: !lid && !n && !k, pads: R.map(({ lo, hi }, i) => pads({ lo: [lo[0], lo[1] - back], hi: [hi[0], hi[1] - back] }, to[i], P.bays[n][lid ? 1 : 0])), n, lid }; }));
    const bent = inside.filter(l => !l.flat && l.up), [roof, bays] = await Promise.all([Promise.all(SHARES.map((of, i) => unit("on/" + i, of.map(q => ({ region: P.roof[q] }))))), Promise.all(bent.map(({ pads, n, lid }) => unit(["in", n, lid, ...pads.flatMap(({ spots: [a, ...more] }) => [...a, ...more.pop()].map(v => v.toFixed(1)))].join("/"), pads)))]);
    return { own, roof, bays, bent, flat: inside.filter(l => l.flat).map(l => [l.up, l.y]) };
  }));
  const parts = []; let above = [0, 0, 0], from = [0, 0, 0], under = 0, mid = 0;
  for (let k = frames.length; k--;) {                  // what a frame pushes down with, the next one bears at the same places
    const { P, more } = frames[k], { own, roof, bays, bent, flat } = cases[k], ups = bent.map(l => l.up), [g, m] = P.lean.map((v, i) => v + more[i]);
    const y = roof.map(r => r.places.reduce((s, p) => s + p[1], 0) / r.places.length), off = above.reduce((s, v, i) => s + v * (from[i] - y[i]), 0), rear = (N(g) * (m / g - y[0]) + off) / (y[1] - y[0]), on = [above[0] + N(g) - rear, above[1] + rear, above[2]];      // its own weight, on its sides' two halves so that it is where it is; off: this frame's grid has the places a little beside where the one above has them
    const mix = [...roof.map((r, i) => [r, on[i]]), ...bays.map((r, i) => [r, ups[i]])], push = P.feet.map((_, q) => mix.reduce((s, [r, times]) => s + times * r.push[q], 0));
    const feet = push.map((v, q) => [v, roof[0].rests[q][1]]), at_y = [...above.map((v, i) => [-v, from[i]]), [-N(g), m / g], ...bent.map(l => [-l.up, l.y]), ...feet];
    above = SHARES.map(of => of.reduce((s, q) => s + push[q], 0)); from = SHARES.map(of => of.reduce((s, q) => s + feet[q][1], 0) / of.length); under = [...feet, ...flat].reduce((s, [n]) => s + n, 0); mid = [...feet, ...flat].reduce((s, [n, y]) => s + n * y, 0) / under;
    parts[k] = { frame: { mix, forces: [...on.concat(ups).map(v => -v), ...push], at_y, meets: bent.map((l, i) => [l.y, (bays[i].places[0][1] + bays[i].places[1][1]) / 2]) },
      drawers: own.map(({ r }, n) => ({ mix: [[r, 1]], forces: [-N(P.drawers[n].full), ...r.push], at_y: [[-N(P.drawers[n].full), P.drawers[n].lean], ...r.push.map((v, i) => [v, r.rests[i][1]])] })) };
  }
  return { parts, under, mid };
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
const WORTH = `Estimates for solid PLA (drawers) and PETG (frames) that break at ${FLAT} MPa, and at ${ACROSS} between the printed layers: infill, warmth, years under load and the thin springs and clips are left out, and nothing has been printed to check them.`;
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
// Whether they would tip over comes first, by the playground's rule: they stand here without a base, clipped together.
// PS: {name: the part ("": none), token, busy, felt: [{layer, drawer, M, at, mpa, shares, …, it}], was: what the items were before, worst, over: how far their weight is behind the edge they tip over, mm, failed, said: what was told last}
const PS = { name: "", token: 0, busy: false, felt: [], was: new Map(), worst: null, big: 1, over: 0, failed: false, said: "" };
const bears = name => !!cal.open && /^(Frame|Tray)$/.test(name);      // what the sums know: a frame, and a drawer's tray
function stressOn(name, from) {
  if (MS.on) measureMode(false); HIDDEN.delete(name); PS.name = name; Card.go("stress", { title: `Stress in the ${name.toLowerCase()}`, from }); solids(); markPick(); stressRun(); frameAll(true, bounds(items.filter(it => it.name === name)), 600);
}
function stressOff() {
  PS.token++; if (PS.busy) newEra(); stressPlain(); cancelAnimationFrame(bending); LOOK.bend = 0;
  Object.assign(PS, { name: "", busy: false, felt: [], worst: null, failed: false, said: "" }); $("bsaid").textContent = ""; $("readout").hidden = true; legendAt(); $("msvg").innerHTML = ""; status(""); Card.leave("stress"); solids(); arrange(); frameAll(true);
}
function stressPlain() { for (const [it, was] of PS.was) { feltDrop(it); Object.assign(it, was); } PS.was.clear(); }      // the parts as they were
async function clipLean(row) {                         // the clips that join a frame to the one beside or under it: [g, g × mm]
  const { g, over, beside, file, name } = set.accessories.items.find(a => a.id === "clip"), m = await mesh(file); return together((row ? [beside] : over).map(off => [g, g * meshPiece({ m, off, name }, g).at[1]]));
}
async function stressRun() {
  const t = ++PS.token, { c, layers } = shown, each = drawersOf(c).length, outs = allOut(c, layers), id = c.id + ($("variant").value === "insert" ? "" : "~" + $("variant").value), { name } = PS; PS.busy = true; PS.failed = false; stressSays();
  try {
    CREW.made = () => {}; const P = await framePlan({ drawers: Array(each).fill({ id }) }, 5), /* the fine grid on a phone too: 6 to 10 s on one four times slower than this was tried on, and the coarse one flatters */ judged = (M, { mix }, own) => { const at = blend(M, mix); return { M, at, ...own, ...judge(M, at) }; };
    const row = isOn("row", c), clips = layers > 1 ? await clipLean(row) : [0, 0], all = Array.from({ length: layers }, (_, k) => ({ P, out: outs.slice(k * each, (k + 1) * each), more: k ? clips : [0, 0] })), done = (await Promise.all((row ? all.map(f => [f]) : [all]).map(boxColumn))).flatMap(r => r.parts);      // side by side, each stands on its own
    const [g, m] = together([...await Promise.all(all.flatMap(f => leans(P.drawers[0].c, P.drawers.map((D, n) => [D.c, f.out[n]])))), ...all.map(f => f.more)]);
    if (t !== PS.token) return;
    PS.over = m / g - tipEdge(false); PS.felt = done.flatMap(({ frame, drawers }, layer) => name === "Frame" ? [judged(P.frame, frame, { layer })] : drawers.map((r, drawer) => judged(P.drawers[drawer].model, r, { layer, drawer })));
    PS.busy = false; stressShow(); stressTell();
  } catch (e) { if (t === PS.token && e !== STALE) { stressPlain(); Object.assign(PS, { busy: false, failed: true, felt: [], worst: null }); LOOK.bend = 0; arrange(); console.warn(e); stressSays(); stressTell(); } }
}
function stressShow() {                                // each one's own mesh, bent and coloured, in place of the plain one
  stressPlain(); const w = PS.worst = PS.felt.reduce((a, b) => b.share > a.share ? b : a), frame = PS.name === "Frame" && partsOf(shown.c, $("variant").value).find(p => p.name === "Frame").at;
  ST.top = ST.limit ? 1 : w.share; legend(w.share);
  for (const f of PS.felt) {
    const it = f.it = items.find(i => i.name === PS.name && i.layer === f.layer && (frame || i.drawer === f.drawer)); PS.was.set(it, { m: it.m, col: it.col, base: it.base });
    it.m = f.M.m; it.col = hex(HEAT[0]); if (frame) it.base = sub(it.base, frame); feel(it, f, ST.top, () => 0);      // the sums have a frame where it stands round its drawer
  }
  const sag = Math.max(...PS.felt.map(f => f.sag)), far = Math.hypot(...sub(w.M.m.max, w.M.m.min)); PS.big = LARGER.find(k => k * sag <= far * 0.05) || 1; bendTo(PS.big); arrange(); stressSays();
}
function stressSays() {
  const w = PS.worst, more = PS.felt.length > 1 ? `, in the most loaded of ${PS.felt.length}` : ""; $("stressed").classList.toggle("stale", PS.busy); $("heat").hidden = !w;
  const breaks = w && w.share >= 1, tight = w && spare(w.share) < 4 ? ", but without much to spare" : "", could = w && `its most loaded spot could take ${times(spare(w.share))} as much.`;
  const says = w && (PS.over < 0 ? [`By our estimate the ${shown.layers < 2 ? "frame" : isOn("row", shown.c) ? "row" : "stack"} would tip over: its weight is ${past(PS.over)} past its front edge.`, breaks ? "And its plastic would break here." : `The plastic itself bears it${tight}: ${could}`]
    : [breaks ? "By our estimate the plastic would break here." : `By our estimate nothing breaks or tips as it stands${tight}: ${could}`]), alone = shown.layers < 2 || !isOn("row", shown.c);      // alone: no column stands beside it
  if (w) fill($("stressed"), `<p class="lead">${says[0]}</p>${says[1] ? `<p>${says[1]}</p>` : ""}${alone ? `<p class="warn">${icon("alert")}<span>A column by itself can tip: hold it.</span></p>` : ""}<div class="figs"><span><b>${mpaOf(w.mpa[w.worst])} MPa</b> there</span><span><b>${percent(w.share)}</b> of what breaks it</span></div>`);
  else if (PS.failed) $("stressed").innerHTML = '<p class="lead">Couldn’t work it out.</p><button class="btn" id="sagain">Try again</button>';
  else $("stressed").innerHTML = '<p class="lead">Working it out…</p>';
  fill($("stressnote"), `<p class="note">For solid plastic, with every drawer full${more}, ${shown.layers > 1 ? "the frames clipped together, " : ""}and no base under ${shown.layers > 1 ? "them" : "it"}. Nothing has been printed to check it.</p>${fold("What it is worth", `Every round is on its own place, and every frame stands on the sides and the back of the one under it. Bending drawn ${PS.big > 1 ? `${PS.big} times ` : ""}larger. ${WORTH}${phone() ? " The Playground’s figures are a little lower on a phone: its grid is coarser." : ""}`)}`);
}
function stressTell() { const said = [...$("stressed").querySelectorAll("p")].map(p => p.textContent).join(" "); if (said !== PS.said) $("bsaid").textContent = PS.said = said; }      // aloud, once
$("stressed").onclick = e => { if (e.target.closest("#sagain")) { stressRun(); $("ctitle").focus({ preventScroll: true }); } };
function stressMarks() {                               // the most loaded spot
  readoutOld(); const w = PS.worst; if (!w || !w.it) return; const i = w.worst, at = toScreen([0, 1, 2].map(a => w.it.off[a] + w.M.at[3 * i + a] + LOOK.bend * w.at[9 * i + 6 + a]));
  $("msvg").innerHTML = at ? `<circle class="ring" cx="${at[0]}" cy="${at[1]}" r="8"/>` + label(at, `${mpaOf(w.mpa[i])} MPa`) : "";
}
function stressHover(e) {                              // the stress under the pointer
  if (MS.on || !PS.felt.length) return; const hit = pickPoint(e), f = hit && PS.felt.find(f => f.it === hit.it); $("readout").hidden = !f; if (f) readoutOf(f, PS.name, nearestOf(f.M, sub(hit.at, f.it.off)), e); else legendAt();
}
