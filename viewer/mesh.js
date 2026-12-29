"use strict";
// Meshes: reading them (the small viewer copies, or an STL), smooth normals and edges, the ways of showing one, and what is under
// the pointer. A worker does the heavy part of it, so the page never waits. shade.js draws them.
//
// A mesh is {geo, count, min, max, pose, rot, …}. geo is what its copies share: {id, P: its corners' places, I: three corners to a
// triangle (null: P has them in order, three to a triangle), pos, nrm, idx, edg: those and its edges on the GPU, ends: how many ends of edges}.

// Triangles are looked through in runs of so many: only those whose box the ray meets (meet(), at the end). runs(): those boxes, six numbers each.
const RUN = 64;
function runs(P, I, RUN) {
  const nc = I ? I.length : P.length / 3, B = new Float32Array(6 * Math.ceil(nc / 3 / RUN));
  for (let r = 0, i = 0; r < B.length; r += 6) {
    let a = Infinity, b = Infinity, c = Infinity, d = -Infinity, e = -Infinity, f = -Infinity;
    for (const end = Math.min(nc, i + 3 * RUN); i < end; i++) { const j = 3 * (I ? I[i] : i), x = P[j], y = P[j + 1], z = P[j + 2]; if (x < a) a = x; if (x > d) d = x; if (y < b) b = y; if (y > e) e = y; if (z < c) c = z; if (z > f) f = z; }
    B[r] = a; B[r + 1] = b; B[r + 2] = c; B[r + 3] = d; B[r + 4] = e; B[r + 5] = f;
  }
  return B;
}

// ------------------------------------------------------------------ in the worker
// In: {id, buf}: a file, or {id, P, I}: triangles -> {id, P, I, N: a normal per corner (four signed bytes), E: its edges, two corners each, B: runs(), lo, hi, of: each corner's number in the given P};
//     {id, v}: loose triangles -> {id, N, E}, for its corners as they are.
// Corners whose faces meet at less than 32 degrees are shaded as one round surface; a sharper meeting is an edge, drawn as a line.
function geometer() {
  const SAME = Math.cos(32 * Math.PI / 180);
  async function unpack(buf) {                         // a small copy (tools/viewer_meshes.py has the format), or an STL
    let u = new Uint8Array(buf);
    if (u[0] === 0x1f && u[1] === 0x8b) u = new Uint8Array(await new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream("gzip"))).arrayBuffer());      // a server may have unpacked it already
    const dv = new DataView(u.buffer), n = u.length;
    if (n < 36 || dv.getUint32(0, true) !== 0x3148534d) {      // not "MSH1"
      const nt = n >= 84 ? dv.getUint32(80, true) : 0, v = new Float32Array(9 * nt); if (!nt || 84 + 50 * nt !== n) throw new Error("not a model file");
      for (let i = 0; i < nt; i++) for (let k = 0; k < 9; k++) v[9 * i + k] = dv.getFloat32(96 + 50 * i + 4 * k, true);
      return weld(v);
    }
    const nv = dv.getUint32(4, true), nc = 3 * dv.getUint32(8, true), P = new Float32Array(3 * nv), I = new Uint32Array(nc), lo = [0, 1, 2].map(a => dv.getFloat32(12 + 4 * a, true)), step = lo.map((l, a) => (dv.getFloat32(24 + 4 * a, true) - l) / 65535), q = [0, 0, 0];
    let p = 36; const next = () => { let c = u[p++], x = c & 127; for (let s = 7; c & 128; s += 7) { c = u[p++]; x |= (c & 127) << s; } return x; };
    for (let i = 0; i < 3 * nv;) for (let a = 0; a < 3; a++) { const z = next(); q[a] += (z >>> 1) ^ -(z & 1); P[i++] = lo[a] + q[a] * step[a]; }
    for (let i = 0, top = 0; i < nc; i++) { const j = top - next(); if (j === top) top++; I[i] = j; }
    if (p !== n) throw new Error("viewer mesh: bad length");
    return { P, I };
  }
  function weld(v) {                                   // loose triangles: the same place is the same corner
    const nc = v.length / 3, size = 1 << Math.ceil(Math.log2(nc * 1.5 + 8)), mask = size - 1, table = new Int32Array(size).fill(-1), I = new Uint32Array(nc), first = new Int32Array(nc), q = new Int32Array(v.length); let nv = 0;
    for (let i = 0; i < v.length; i++) q[i] = Math.round(v[i] * 500);
    for (let i = 0; i < nc; i++) {
      const a = q[3 * i], b = q[3 * i + 1], c = q[3 * i + 2]; let h = (Math.imul(a, 73856093) ^ Math.imul(b, 19349663) ^ Math.imul(c, 83492791)) & mask;
      for (;; h = (h + 1) & mask) { const k = table[h]; if (k < 0) { table[h] = nv; first[nv] = i; I[i] = nv++; break; } const j = 3 * first[k]; if (q[j] === a && q[j + 1] === b && q[j + 2] === c) { I[i] = k; break; } }
    }
    const P = new Float32Array(3 * nv); for (let k = 0; k < nv; k++) for (let a = 0; a < 3; a++) P[3 * k + a] = v[3 * first[k] + a];
    return { P, I, first };
  }
  const acos = x => { const y = Math.abs(x), r = Math.sqrt(Math.max(0, 1 - y)) * (1.5707288 + y * (-0.2121144 + y * (0.074261 - 0.0187293 * y))); return x < 0 ? Math.PI - r : r; };      // to a few thousandths: it only weighs the faces
  function shade(P, I) {                               // -> {N: a packed normal per corner of a triangle, E: the edges, as numbers of those corners}
    const nc = I.length, nt = nc / 3, nv = P.length / 3, F = new Float32Array(nc), W = new Float32Array(nc), at = new Int32Array(nv + 1), of = new Int32Array(nc);
    for (let i = 0; i < nc; i += 3) {
      const a = 3 * I[i], b = 3 * I[i + 1], c = 3 * I[i + 2], ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[c] - P[b], vy = P[c + 1] - P[b + 1], vz = P[c + 2] - P[b + 2], wx = P[a] - P[c], wy = P[a + 1] - P[c + 1], wz = P[a + 2] - P[c + 2];
      const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx, l = 1 / (Math.sqrt(x * x + y * y + z * z) || 1), u = 1 / (Math.sqrt(ux * ux + uy * uy + uz * uz) || 1), v = 1 / (Math.sqrt(vx * vx + vy * vy + vz * vz) || 1), w = 1 / (Math.sqrt(wx * wx + wy * wy + wz * wz) || 1);
      F[i] = x * l; F[i + 1] = y * l; F[i + 2] = z * l;
      W[i] = acos(-(ux * wx + uy * wy + uz * wz) * u * w); W[i + 1] = acos(-(ux * vx + uy * vy + uz * vz) * u * v); W[i + 2] = acos(-(vx * wx + vy * wy + vz * wz) * v * w);
      at[I[i] + 1]++; at[I[i + 1] + 1]++; at[I[i + 2] + 1]++;
    }
    for (let i = 0; i < nv; i++) at[i + 1] += at[i];
    const next = at.slice(); for (let i = 0; i < nc; i++) of[next[I[i]]++] = i;      // the corners at each place, in their order
    const N = new Int32Array(nc), E = new Uint32Array(2 * nc); let ne = 0;
    for (let i = 0; i < nc; i++) {
      const f = i - i % 3, a = F[f], b = F[f + 1], c = F[f + 2], v = I[i]; let x = 0, y = 0, z = 0;
      for (let k = at[v], end = at[v + 1]; k < end; k++) { const j = of[k], g = j - j % 3, d = F[g] * a + F[g + 1] * b + F[g + 2] * c; if (d > SAME) { const w = W[j]; x += w * F[g]; y += w * F[g + 1]; z += w * F[g + 2]; } }
      const l = 127 / (Math.sqrt(x * x + y * y + z * z) || 1); N[i] = Math.round(x * l) & 255 | (Math.round(y * l) & 255) << 8 | (Math.round(z * l) & 255) << 16;
      const n = i % 3 === 2 ? i - 2 : i + 1, to = I[n]; if (v > to) continue;      // each edge once, from its lower corner
      for (let k = at[to], end = at[to + 1]; k < end; k++) { const j = of[k]; if (I[j % 3 === 2 ? j - 2 : j + 1] !== v) continue; const g = j - j % 3; if (F[g] * a + F[g + 1] * b + F[g + 2] * c < SAME) { E[ne++] = i; E[ne++] = n; } break; }
    }
    return { N, E: E.slice(0, ne), at, of };
  }
  function sorted(P, I) {                              // triangles near each other in space, near each other in the list: a ray then passes most runs of them by (meet())
    const nt = I.length / 3, lo = [Infinity, Infinity, Infinity], hi = lo.map(v => -v), code = new Float64Array(nt), J = new Uint32Array(3 * nt), third = x => { x = (x | x << 16) & 0x30000ff; x = (x | x << 8) & 0x300f00f; x = (x | x << 4) & 0x30c30c3; return (x | x << 2) & 0x9249249; };
    for (let i = 0; i < P.length; i++) { const a = i % 3; if (P[i] < lo[a]) lo[a] = P[i]; if (P[i] > hi[a]) hi[a] = P[i]; }
    const k = 1023 / 3 / (Math.max(...hi.map((h, a) => h - lo[a])) || 1);
    for (let t = 0; t < nt; t++) { const a = 3 * I[3 * t], b = 3 * I[3 * t + 1], c = 3 * I[3 * t + 2], at = x => third((P[a + x] + P[b + x] + P[c + x] - 3 * lo[x]) * k | 0); code[t] = (at(0) | at(1) << 1 | at(2) << 2) * 2 ** 21 + t; }
    code.sort(); for (let i = 0; i < nt; i++) { const t = 3 * (code[i] % 2 ** 21); J[3 * i] = I[t]; J[3 * i + 1] = I[t + 1]; J[3 * i + 2] = I[t + 2]; }
    return J;
  }
  function whole({ P, I }) {                           // corners with the same place and the same normal are one
    I = sorted(P, I); const { N, E, at, of } = shade(P, I), nc = I.length, J = new Uint32Array(nc); let n = 0;
    for (let i = 0; i < nc; i++) { let j = i; for (let k = at[I[i]]; of[k] < i; k++) if (N[of[k]] === N[i]) { j = of[k]; break; } J[i] = j === i ? n++ : J[j]; }
    const Q = new Float32Array(3 * n), M = new Int32Array(n), from = new Uint32Array(n), lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
    for (let i = 0; i < nc; i++) { const j = J[i], v = I[i]; from[j] = v; M[j] = N[i]; for (let a = 0; a < 3; a++) Q[3 * j + a] = P[3 * v + a]; }
    for (let i = 0; i < Q.length; i += 3) for (let a = 0; a < 3; a++) { const c = Q[i + a]; if (c < lo[a]) lo[a] = c; if (c > hi[a]) hi[a] = c; }
    const slim = l => n < 65536 ? Uint16Array.from(l) : l; for (let i = 0; i < E.length; i++) E[i] = J[E[i]];
    return { P: Q, I: slim(J), N: new Int8Array(M.buffer), E: slim(E), B: runs(Q, J, RUN), lo, hi, of: from };
  }
  onmessage = async ({ data: { id, buf, P, I, v } }) => {
    try {
      let r; if (v) { const w = weld(v), s = shade(w.P, w.I); r = { N: new Int8Array(s.N.buffer), E: s.E }; } else r = whole(buf ? await unpack(buf) : { P, I });
      postMessage({ id, ...r }, Object.values(r).filter(x => x.buffer).map(x => x.buffer));
    } catch (e) { postMessage({ id, error: String(e && e.message || e) }); }
  };
}

// ------------------------------------------------------------------ asking it
const SMITHS = { all: [], asked: 0, waits: new Map(), url: null };
const SMITHS_MOST = Math.max(1, Math.min(4, (navigator.hardwareConcurrency || 2) - 1));
function smith() {
  SMITHS.url = SMITHS.url || URL.createObjectURL(new Blob([`const RUN = ${RUN}; ${runs}; (${geometer})()`], { type: "text/javascript" }));
  const w = { W: new Worker(SMITHS.url), busy: 0 }; SMITHS.all.push(w);
  w.W.onmessage = ({ data }) => { const [ok, no] = SMITHS.waits.get(data.id); SMITHS.waits.delete(data.id); w.busy--; if (data.error) no(new Error(data.error)); else ok(data); };
  return w;
}
if (gl) for (let i = Math.min(2, SMITHS_MOST); i--;) smith();      // the first two start with the page, while the files are on their way
function geometry(job, give = []) {                    // to the worker with the least to do
  let w = SMITHS.all.reduce((a, b) => !a || b.busy < a.busy ? b : a, null);
  if (!w || w.busy && SMITHS.all.length < SMITHS_MOST) w = smith();
  w.busy++;
  return new Promise((ok, no) => { SMITHS.waits.set(++SMITHS.asked, [ok, no]); w.W.postMessage({ id: SMITHS.asked, ...job }, give); });
}

// ------------------------------------------------------------------ meshes ready to draw
// A file is decoded and sent to the GPU once; each way of showing it is a "pose" of that one mesh, which the shader and
// pickPoint apply. pose: for x, y and z as shown, [the file's axis, its sign, a shift] (only quarter and half turns).
const AS_FILED = [[0, 1, 0], [1, 1, 0], [2, 1, 0]], PLAIN = new Float32Array([1, 0, 0, 0, 1, 0, 0, 0, 1]);
let made = 0;
const asMesh = ({ P, I, N, E, B, lo, hi }) => ({ count: I.length, min: lo, max: hi, pose: AS_FILED, rot: PLAIN,
  geo: { id: ++made, P, I, B, pos: buffer(P), nrm: buffer(N), idx: buffer(I, ORDER), edg: buffer(E, ORDER), ends: E.length, asked: true } });
function faceNormals(v) {                              // a normal per face, as four signed bytes per corner
  const nrm = new Int8Array(v.length / 3 * 4);
  for (let i = 0, o = 0; i < v.length; i += 9) {
    const ax = v[i+3]-v[i], ay = v[i+4]-v[i+1], az = v[i+5]-v[i+2], bx = v[i+6]-v[i], by = v[i+7]-v[i+1], bz = v[i+8]-v[i+2];
    const x = ay*bz - az*by, y = az*bx - ax*bz, z = ax*by - ay*bx, l = 127 / (Math.sqrt(x*x + y*y + z*z) || 1);
    const nx = Math.round(x * l), ny = Math.round(y * l), nz = Math.round(z * l);
    for (const end = o + 12; o < end; o += 4) { nrm[o] = nx; nrm[o+1] = ny; nrm[o+2] = nz; }
  }
  return nrm;
}
function finish(v) {                                   // from loose triangles, 9 numbers each: flat until refine() has its normals and edges
  const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < v.length; i += 3) for (let a = 0; a < 3; a++) { const c = v[i+a]; if (c < min[a]) min[a] = c; if (c > max[a]) max[a] = c; }
  return { count: v.length / 3, min, max, pose: AS_FILED, rot: PLAIN, geo: { id: ++made, P: v, I: null, pos: buffer(v), nrm: buffer(faceNormals(v)), idx: null, edg: null, ends: 0, asked: false } };
}
function refine({ geo }) {
  if (geo.asked) return; geo.asked = true;
  geometry({ v: geo.P }).then(({ N, E }) => {
    if (geo.gone) return;
    drop(geo.nrm); geo.nrm = buffer(N); geo.edg = buffer(E, ORDER); geo.ends = E.length; HOST.redraw();
  }, e => console.warn("flat shading only:", e));
}
const release = m => { if (m) { const g = m.geo; [g.pos, g.nrm, g.idx, g.edg].forEach(drop); g.gone = true; } };
const cornersOf = ({ P, I }, n) => [0, 1, 2].map(k => { const j = 3 * (I ? I[n + k] : n + k); return [P[j], P[j + 1], P[j + 2]]; });      // of the triangle that starts at corner n
// A mesh's triangles, 9 numbers each, in the file's coordinates (a changed part's file, weights, a wall's thickness)
function loose({ geo }) {
  if (!geo.I) return geo.P; if (geo.loose) return geo.loose;
  const { P, I } = geo, v = new Float32Array(3 * I.length); for (let i = 0; i < I.length; i++) { const j = 3 * I[i]; v[3 * i] = P[j]; v[3 * i + 1] = P[j + 1]; v[3 * i + 2] = P[j + 2]; }
  return geo.loose = v;
}
function stlTriangles(buf) {                           // the same from an STL
  const dv = new DataView(buf), n = buf.byteLength >= 84 ? dv.getUint32(80, true) : 0, v = new Float32Array(9 * n); if (84 + 50 * n !== buf.byteLength) throw new Error("not a binary STL");
  for (let i = 0; i < n; i++) for (let k = 0; k < 9; k++) v[9 * i + k] = dv.getFloat32(96 + 50 * i + 4 * k, true);
  return v;
}

const shifts = (m, off) => m.pose.map(([, , t], a) => t + off[a]);                       // the shift of a mesh drawn at off
const shown3 = (pose, off, v, i) => pose.map(([k, s], a) => s * v[i + k] + off[a]);      // the file's point v[i..] as shown
// how.flip: the file is stored in its print pose (from v8 the lids lie plate-down); turn it 180 degrees about X inside
// its own bounding box to show it assembled. how.stand: the file is stored standing on its end, the way it prints
// (a slider's frame, its closed back down; its card, on its back); lay it down, its top end towards -y, at y = 0; the file's y is its height. how.side: a quarter turn about y stands up what prints on its side
// (a slider's left runner), its top at x = 0; -1: the other way (its right one), its top away from there. how.turn: [x, y], turn
// it 180 degrees about the vertical line through that point (the second copy of a split tray's half). how.roll: [x, z], the same about the line along y there (a left runner as the right one). In that order.
function posed(m, { flip, stand, side, roll, turn }, path = "") {
  let { min, max, pose } = m, home = m.home || [min, max];      // home: the bounds before the part was changed (edit.js), so it stays where it sits
  const step = (...to) => {
    const over = ([lo, hi]) => [[lo, hi], [hi, lo]].map(([a, b]) => to.map(([k, s, t]) => s * (s > 0 ? a : b)[k] + t));
    pose = to.map(([k, s, t]) => [pose[k][0], s * pose[k][1], s * pose[k][2] + t]); [min, max] = over([min, max]); home = over(home);
  };
  if (flip) step([0, 1, 0], [1, -1, home[0][1] + home[1][1]], [2, -1, home[0][2] + home[1][2]]);
  if (stand) step([0, 1, 0], [2, -1, home[1][2]], [1, 1, 0]);
  if (side) step(...side < 0 ? [[2, 1, 0], [1, 1, 0], [0, -1, home[1][0]]] : [[2, -1, home[1][2]], [1, 1, 0], [0, 1, 0]]);
  if (roll) step([0, -1, 2 * roll[0]], [1, 1, 0], [2, -1, 2 * roll[1]]);
  if (turn) step([0, -1, 2 * turn[0]], [1, -1, 2 * turn[1]], [2, 1, 0]);
  const rot = new Float32Array(9);                   // the pose's axes as the shader's matrix, by columns
  pose.forEach(([k, s], a) => rot[3 * k + a] = s);
  return { ...m, min, max, home, pose, rot, tone: labelFace(path, flip, turn, stand), raised: RAISED.test(path), printed: !!path && !/\/_assembly\/|_route\.stl$/.test(path) };      // printed: the file's z is the printer's
}
// The face a part's two-colour label is on, as [axis, sign] in the mesh as shown (after flip / stand / turn): the sliders' cards (standing in a drawer's front: the face towards -y; as
// printed: up) and the trays' cassette lids (plate down in the file, up when flipped). The generators make both 0.6 mm deep, where the 3MF files change filament: a lid's
// is engraved, a card's stands out (RAISED), so there the second colour is in front.
const RAISED = /_card-(knob|pull)(-foam)?\.stl$/i;
function labelFace(path, flip, turn, stand) {
  const f = RAISED.test(path) ? stand ? [1, -1] : [2, 1] : /cassette-lid\.stl$/i.test(path) ? [2, flip ? 1 : -1] : null;
  return f && turn && f[0] < 2 ? [f[0], -f[1]] : f;
}

// ------------------------------------------------------------------ loading them
// Prefers the product's small copy in viewer-meshes/ when viewer-meshes/index.json lists the file; falls back to the STL.
const meshes = new Map();                            // path from the repository root -> Promise<mesh>
const meshIndexes = new Map();                       // product folder -> Promise<its viewer-meshes/index.json>
function meshIndex(dir) {
  if (!meshIndexes.has(dir)) meshIndexes.set(dir, readRoot(dir + "viewer-meshes/index.json").then(parseJSON).catch(() => (meshIndexes.delete(dir), {})));
  return meshIndexes.get(dir);
}
async function loadGeometry(full) {
  const [, dir, rel] = /^(products\/[^/]+\/|)(.*)$/.exec(full), get = p => readRoot(p).then(buf => geometry({ buf }, [buf])).then(asMesh), hash = (await meshIndex(dir))[rel];
  if (!hash) return get(full);
  const small = dir + "viewer-meshes/" + rel.replace(/\.stl$/i, ".mesh.gz");
  return get(small + "?v=" + String(hash).slice(0, 10)).catch(err => { if (err.status !== undefined && err.status !== 404) throw err; console.warn(small, err); return get(full); });      // no connection: the much bigger STL wouldn't come either
}
function mesh(path, how = {}) {                      // how: {flip, stand, turn}, or an item that has them
  const full = normPath(BASE + path);
  if (!meshes.has(full)) {
    const p = loadGeometry(full);
    p.catch(() => meshes.delete(full));              // a failed load may be retried later
    meshes.set(full, p);
  }
  return HOST.mesh(full).then(m => posed(m, how, path));
}

// ------------------------------------------------------------------ what is under the pointer
// The nearest triangle a ray meets before top: {t: how far along, n: its first corner}. ok(t): false where it is cut away
function meet(geo, [ox, oy, oz], [dx, dy, dz], top, ok) {
  const { P, I } = geo, B = geo.B = geo.B || runs(P, I, RUN), nc = I ? I.length : P.length / 3, ix = 1 / dx, iy = 1 / dy, iz = 1 / dz; let best = null;
  for (let r = 0, i0 = 0; r < B.length; r += 6, i0 += 3 * RUN) {
    const x0 = (B[r] - ox) * ix, x1 = (B[r + 3] - ox) * ix, y0 = (B[r + 1] - oy) * iy, y1 = (B[r + 4] - oy) * iy, z0 = (B[r + 2] - oz) * iz, z1 = (B[r + 5] - oz) * iz;
    if (Math.max(Math.min(x0, x1), Math.min(y0, y1), Math.min(z0, z1), 0) > Math.min(Math.max(x0, x1), Math.max(y0, y1), Math.max(z0, z1), top)) continue;
    for (let i = i0, end = Math.min(nc, i0 + 3 * RUN); i < end; i += 3) {      // Möller–Trumbore
      const a = 3 * (I ? I[i] : i), b = 3 * (I ? I[i + 1] : i + 1), c = 3 * (I ? I[i + 2] : i + 2), ax = P[a], ay = P[a + 1], az = P[a + 2], e1x = P[b] - ax, e1y = P[b + 1] - ay, e1z = P[b + 2] - az, e2x = P[c] - ax, e2y = P[c + 1] - ay, e2z = P[c + 2] - az;
      const px = dy * e2z - dz * e2y, py = dz * e2x - dx * e2z, pz = dx * e2y - dy * e2x, det = e1x * px + e1y * py + e1z * pz; if (Math.abs(det) < 1e-12) continue;
      const inv = 1 / det, tx = ox - ax, ty = oy - ay, tz = oz - az, u = (tx * px + ty * py + tz * pz) * inv; if (u < 0 || u > 1) continue;
      const qx = ty * e1z - tz * e1y, qy = tz * e1x - tx * e1z, qz = tx * e1y - ty * e1x, w = (dx * qx + dy * qy + dz * qz) * inv; if (w < 0 || u + w > 1) continue;
      const t = (e2x * qx + e2y * qy + e2z * qz) * inv; if (t <= 0 || t >= top || !ok(t)) continue;
      top = t; best = { t, n: i };
    }
  }
  return best;
}
