"use strict";
// How a part carries a load: linear elastic finite elements, worked out in a worker (stress.js asks, and draws the answer).
// strength() is the worker's whole code, so it uses nothing from outside itself; tools/strength_test.js checks it against
// beams and plates that have an exact answer. The two heaviest sums, the factors and solving with them, are C++: strength.cpp, built
// into strength.wasm. The page compiles it once and gives it to every worker, in the first message.
//
// The part's triangles become a grid of boxes whose lines lie on its own flat faces, so a 1.35 mm wall is one box thick and
// not a staircase. A box that is partly full is as much softer. The boxes are 8-node elements with Wilson's extra bending
// shapes, so one box through a wall bends as it should. The equations are solved directly (nested dissection, a multifrontal
// Cholesky): slow once for a part and the way it is held, then each load on it takes a moment.
//
// Messages: {wasm: the compiled module}, first; then {id, prepare: {v: triangles, mm (9 floats each), size: the boxes' size, mm, one number or one for each axis, nodes: at most about so many, E: MPa,
//   nu, fine: the longest edge to draw, mm, holds: [region] or none}} -> {id, ready: {nodes, boxes, for its triangles cut to "fine", so
//   colours have corners to sit on: count: how many corners, at: their places, map: the three corners of every triangle}}
//   {id, load: [{region, force: [N, N, N]}, …], rest: [[region, …], …], sits: [region, …], probe: [region, …]} -> {id, at: 9 floats for each
//   numbered corner, the stress (xx yy zz xy yz zx, MPa) and the movement (mm), push: what the rest pushes, N upwards, a number
//   for each of its regions, set: which rest it was, probe: how far each region moved up, mm}
// region: {lo, hi, face: [axis, sign]}: the part's faces towards sign along axis inside the box lo to hi. holds: the same,
// with "way" (the axes held; all three without it). A part without holds is free, and carried by its "rest": the regions
// that push back up (or, from above, down) so that the forces and their moments balance, those of forces aside too, which must add up
// to nothing by themselves. The first rest that only pushes is taken, or the last. Forces that balance as they are need no rest: "sits"
// says from which regions its movement is seen.
// A load, and a region, can also be many places on a floor: {spots: [[x, y], …], z: the floor's height, r: how far
// around each it reaches, face: a rest's, force: a load's}, the same share at each place.
function strength() {
  const parts = new Map(); let wasm = null;
  onmessage = ({ data }) => {
    try {
      if (data.wasm) { wasm = data.wasm; return; }
      if (data.prepare) { const P = prepare(data.prepare); parts.set(data.part, P); const { map, count } = P.show, at = P.show.at.slice(); P.show.map = null; postMessage({ id: data.id, ready: { nodes: P.nn, boxes: P.els.length / 4, at, map, count } }, [at.buffer, map.buffer]); return; }
      const P = parts.get(data.part); if (!P) throw new Error("the part is gone");
      const r = answer(P, data); postMessage({ id: data.id, ...r }, [r.at.buffer]);
    } catch (e) { postMessage({ id: data.id, error: e.message }); }
  };

  // ---------------------------------------------------------------- the grid
  function lines(v, a, lo, hi, size, least) {          // where the grid's lines go along an axis: on the flat faces, then evenly between them
    const area = new Map(), b = (a + 1) % 3, c = (a + 2) % 3;
    for (let i = 0; i < v.length; i += 9) {
      const z = v[i + a]; if (Math.abs(v[i + 3 + a] - z) > 0.004 || Math.abs(v[i + 6 + a] - z) > 0.004) continue;
      const s = Math.abs((v[i + 3 + b] - v[i + b]) * (v[i + 6 + c] - v[i + c]) - (v[i + 3 + c] - v[i + c]) * (v[i + 6 + b] - v[i + b])) / 2, k = Math.round(z * 20);
      area.set(k, (area.get(k) || 0) + s);
    }
    const whole = (hi[b] - lo[b]) * (hi[c] - lo[c]), at = [lo[a], hi[a]];
    for (const [k, s] of [...area].sort((x, y) => y[1] - x[1])) { if (s < whole * least) break; if (at.every(z => Math.abs(z - k / 20) >= 0.75)) at.push(k / 20); }
    at.sort((x, y) => x - y);
    return Float64Array.from(at.flatMap((z, i) => { if (!i) return [z]; const n = Math.max(1, Math.round((z - at[i - 1]) / size)); return Array.from({ length: n }, (_, k) => at[i - 1] + (z - at[i - 1]) * (k + 1) / n); }));
  }
  function filled(v, G) {                              // how full each box is: rays along z, three by three to a box
    const S = 3, [X, Y, Z] = G, nx = X.length - 1, ny = Y.length - 1, nz = Z.length - 1, full = new Float32Array(nx * ny * nz);
    const rays = L => { const r = new Float64Array((L.length - 1) * S); for (let i = 0; i + 1 < L.length; i++) for (let s = 0; s < S; s++) r[i * S + s] = L[i] + (L[i + 1] - L[i]) * (s + 0.5 + 0.0137 * (s + 1)) / S; return r; };
    const rx = rays(X), ry = rays(Y), hits = new Array(rx.length * ry.length), from = (r, x) => { let a = 0, b = r.length; while (a < b) { const m = a + b >> 1; if (r[m] < x) a = m + 1; else b = m; } return a; };
    for (let i = 0; i < v.length; i += 9) {
      const x0 = v[i], y0 = v[i + 1], x1 = v[i + 3], y1 = v[i + 4], x2 = v[i + 6], y2 = v[i + 7], d = (x1 - x0) * (y2 - y0) - (x2 - x0) * (y1 - y0);
      if (Math.abs(d) < 1e-9) continue;
      const xe = Math.max(x0, x1, x2), ye = Math.max(y0, y1, y2);
      for (let q = from(ry, Math.min(y0, y1, y2)); q < ry.length && ry[q] <= ye; q++) for (let p = from(rx, Math.min(x0, x1, x2)); p < rx.length && rx[p] <= xe; p++) {
        const x = rx[p] - x0, y = ry[q] - y0, s = (x * (y2 - y0) - (x2 - x0) * y) / d, t = ((x1 - x0) * y - x * (y1 - y0)) / d;
        if (s < 0 || t < 0 || s + t > 1) continue;
        (hits[q * rx.length + p] ||= []).push(v[i + 2] + s * (v[i + 5] - v[i + 2]) + t * (v[i + 8] - v[i + 2]), d > 0 ? 1 : -1);
      }
    }
    for (let q = 0; q < ry.length; q++) for (let p = 0; p < rx.length; p++) {
      const h = hits[q * rx.length + p]; if (!h) continue;
      const list = []; for (let i = 0; i < h.length; i += 2) list.push([h[i], h[i + 1]]); list.sort((a, b) => a[0] - b[0]);
      let deep = 0, z0 = 0; const col = (p / S | 0) + nx * (q / S | 0);
      for (const [z, up] of list) {                    // in through a face that looks down (-1), out through one that looks up
        const was = deep; deep -= up;
        if (was <= 0 && deep > 0) z0 = z;
        else if (was > 0 && deep <= 0) for (let k = Math.max(0, from(Z, z0) - 1); k < nz && Z[k] < z; k++) { const l = Math.min(z, Z[k + 1]) - Math.max(z0, Z[k]); if (l > 0) full[col + nx * ny * k] += l / (Z[k + 1] - Z[k]) / (S * S); }
      }
    }
    return full;
  }

  // ---------------------------------------------------------------- one box: its stiffness, and the stress at its corners
  const CORNERS = Array.from({ length: 8 }, (_, c) => [c & 1 ? 1 : -1, c & 2 ? 1 : -1, c & 4 ? 1 : -1]);
  const put = (M, n, c, x, y, z) => { M[c] = x; M[n + c + 1] = y; M[2 * n + c + 2] = z; M[3 * n + c] = y; M[3 * n + c + 1] = x; M[4 * n + c + 1] = z; M[4 * n + c + 2] = y; M[5 * n + c] = z; M[5 * n + c + 2] = x; };
  function shape(h, x, y, z, D) {                      // strains from the corners' movements (B) and from the extra bending shapes (W), times D too
    const B = new Float64Array(6 * 24), W = new Float64Array(6 * 9);
    for (let c = 0; c < 8; c++) { const [a, b, d] = CORNERS[c], p = 1 + a * x, q = 1 + b * y, r = 1 + d * z; put(B, 24, 3 * c, a * q * r / 4 / h[0], b * p * r / 4 / h[1], d * p * q / 4 / h[2]); }
    put(W, 9, 0, -4 * x / h[0], 0, 0); put(W, 9, 3, 0, -4 * y / h[1], 0); put(W, 9, 6, 0, 0, -4 * z / h[2]);
    const times = (M, n) => { const R = new Float64Array(6 * n); for (let i = 0; i < 6; i++) for (let k = 0; k < 6; k++) { const d = D[6 * i + k]; if (d) for (let j = 0; j < n; j++) R[i * n + j] += d * M[k * n + j]; } return R; };
    return { B, W, DB: times(B, 24), DW: times(W, 9) };
  }
  function box(h, D) {
    const g = 1 / Math.sqrt(3), vol = h[0] * h[1] * h[2] / 8, K = new Float64Array(576), C = new Float64Array(9 * 24), A = new Float64Array(9 * 33);
    for (const [x, y, z] of CORNERS) {
      const { B, W, DB, DW } = shape(h, x * g, y * g, z * g, D);
      for (let k = 0; k < 6; k++) {
        for (let i = 0; i < 24; i++) { const b = B[24 * k + i] * vol; if (b) for (let j = 0; j < 24; j++) K[24 * i + j] += b * DB[24 * k + j]; }
        for (let i = 0; i < 9; i++) { const w = W[9 * k + i] * vol; if (w) { for (let j = 0; j < 24; j++) C[24 * i + j] += w * DB[24 * k + j]; for (let j = 0; j < 9; j++) A[33 * i + j] += w * DW[9 * k + j]; } }
      }
    }
    for (let i = 0; i < 9; i++) for (let j = 0; j < 24; j++) A[33 * i + 9 + j] = C[24 * i + j];
    for (let p = 0; p < 9; p++) { const d = 1 / A[34 * p]; for (let j = p; j < 33; j++) A[33 * p + j] *= d; for (let i = 0; i < 9; i++) if (i !== p) { const f = A[33 * i + p]; if (f) for (let j = p; j < 33; j++) A[33 * i + j] -= f * A[33 * p + j]; } }
    for (let k = 0; k < 9; k++) for (let i = 0; i < 24; i++) { const c = C[24 * k + i]; if (c) for (let j = 0; j < 24; j++) K[24 * i + j] -= c * A[33 * k + 9 + j]; }      // the extra shapes follow the corners: X = A⁻¹C
    const S = new Float64Array(8 * 144);               // the stress at each corner from the corners' movements
    CORNERS.forEach(([x, y, z], c) => { const { DB, DW } = shape(h, x, y, z, D); for (let i = 0; i < 6; i++) { const o = 144 * c + 24 * i; for (let j = 0; j < 24; j++) S[o + j] = DB[24 * i + j]; for (let k = 0; k < 9; k++) { const w = DW[9 * i + k]; if (w) for (let j = 0; j < 24; j++) S[o + j] -= w * A[33 * k + 9 + j]; } } });
    return { K, S };
  }

  // ---------------------------------------------------------------- a part made ready: grid, stiffness, factors
  function prepare({ v, size, nodes: most = 14000, E, nu = 0.36, fine = 5, holds }) {
    const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
    for (let i = 0; i < v.length; i += 3) for (let a = 0; a < 3; a++) { if (v[i + a] < lo[a]) lo[a] = v[i + a]; if (v[i + a] > hi[a]) hi[a] = v[i + a]; }
    let G, full, n, node, els, nn;
    for (let turn = 0; turn < 6; turn++) {      // too many: a coarser one
      G = [0, 1, 2].map(a => lines(v, a, lo, hi, (size[a] ?? size) * 1.25 ** turn, 0.012 * 1.6 ** turn)); full = filled(v, G); n = G.map(L => L.length);
      node = new Int32Array(n[0] * n[1] * n[2]).fill(-1); els = []; nn = 0;
      const used = joined(full, n);
      for (let k = 0, e = 0; k + 1 < n[2]; k++) for (let j = 0; j + 1 < n[1]; j++) for (let i = 0; i + 1 < n[0]; i++, e++) if (used[e]) {
        els.push(i, j, k, full[e]); for (let c = 0; c < 8; c++) node[i + (c & 1) + n[0] * (j + (c >> 1 & 1) + n[1] * (k + (c >> 2)))] = 0;
      }
      for (let i = 0; i < node.length; i++) if (!node[i]) node[i] = nn++;
      if (nn <= most) break;
    }
    const P = { G, n, nn, node, show: cornersOf(cutUp(v, fine)), els: Float64Array.from(els), E }, l = nu / ((1 + nu) * (1 - 2 * nu)), m = 1 / (2 * (1 + nu)), many = els.length / 4;
    P.D = Float64Array.from([l + 2 * m, l, l, 0, 0, 0, l, l + 2 * m, l, 0, 0, 0, l, l, l + 2 * m, 0, 0, 0, 0, 0, 0, m, 0, 0, 0, 0, 0, 0, m, 0, 0, 0, 0, 0, 0, m]).map(x => x * E);
    P.eight = new Int32Array(8 * many); P.type = new Array(many); const kinds = new Map();      // each box's eight nodes, and its stiffness: the same for boxes of one size
    for (let e = 0; e < many; e++) {
      const i = els[4 * e], j = els[4 * e + 1], k = els[4 * e + 2]; for (let c = 0; c < 8; c++) P.eight[8 * e + c] = node[i + (c & 1) + n[0] * (j + (c >> 1 & 1) + n[1] * (k + (c >> 2)))];
      const h = [i, j, k].map((q, a) => G[a][q + 1] - G[a][q]), key = h.map(x => x.toFixed(3)).join(); let t = kinds.get(key); if (!t) kinds.set(key, t = box(h, P.D)); P.type[e] = t;
    }
    P.pos = new Float64Array(3 * nn); for (let i = 0; i < node.length; i++) { const a = node[i]; if (a >= 0) { P.pos[3 * a] = G[0][i % n[0]]; P.pos[3 * a + 1] = G[1][(i / n[0] | 0) % n[1]]; P.pos[3 * a + 2] = G[2][i / (n[0] * n[1]) | 0]; } }
    // the stiffness as rows of 3 by 3 blocks, a node and its neighbours: slot[27 a + which of the 27 places around it] is the block's number
    const slot = new Int32Array(27 * nn).fill(-1), SLOT = Int32Array.from({ length: 64 }, (_, q) => { const a = q >> 3, b = q & 7, d = s => (b >> s & 1) - (a >> s & 1) + 1; return d(0) + 3 * d(1) + 9 * d(2); }), eight = P.eight;
    for (let e = 0; e < many; e++) for (let q = 0; q < 64; q++) slot[27 * eight[8 * e + (q >> 3)] + SLOT[q]] = eight[8 * e + (q & 7)];
    const start = new Int32Array(nn + 1); let nb = 0; for (let a = 0; a < nn; a++) { for (let q = 0; q < 27; q++) if (slot[27 * a + q] >= 0) nb++; start[a + 1] = nb; }
    const to = new Int32Array(nb), W = new Float64Array(9 * nb); nb = 0; for (let q = 0; q < slot.length; q++) if (slot[q] >= 0) { to[nb] = slot[q]; slot[q] = nb++; }
    for (let e = 0; e < many; e++) {
      const f = els[4 * e + 3], { K } = P.type[e];
      for (let q = 0; q < 64; q++) { const a = q >> 3, x = 9 * slot[27 * eight[8 * e + a] + SLOT[q]], k = 72 * a + 3 * (q & 7); W[x] += f * K[k]; W[x + 1] += f * K[k + 1]; W[x + 2] += f * K[k + 2]; W[x + 3] += f * K[k + 24]; W[x + 4] += f * K[k + 25]; W[x + 5] += f * K[k + 26]; W[x + 6] += f * K[k + 48]; W[x + 7] += f * K[k + 49]; W[x + 8] += f * K[k + 50]; }
    }
    const own = a => 9 * slot[27 * a + 13];            // a node's block with itself
    // the holds: very stiff springs, whose stretch says what they push back
    P.springs = [];
    let stiff = 0; for (let a = 0; a < nn; a++) { const x = own(a); stiff = Math.max(stiff, W[x], W[x + 4], W[x + 8]); }
    if (holds) for (const H of holds) for (const [a, w] of faces(P, H)) for (let r = 0; r < 3; r++) { const k = !H.way || H.way.includes(r) ? stiff * 100 : stiff * 1e-4 * w; W[own(a) + 4 * r] += k; if (k > stiff) P.springs.push(a, r, k); }
    if (!holds) {                                      // free: three far corners keep it from drifting, and carry nothing when the forces balance
      const far = f => { let b = 0; for (let a = 1; a < nn; a++) if (f(P.pos.subarray(3 * a, 3 * a + 3)) > f(P.pos.subarray(3 * b, 3 * b + 3))) b = a; return b; };
      for (const [a, ways] of [[far(([x, y, z]) => -x - y - z), [0, 1, 2]], [far(([x, y, z]) => y - x - z), [0, 2]], [far(([x, y, z]) => x - y - z), [2]]]) for (const r of ways) { W[own(a) + 4 * r] += stiff; P.springs.push(a, r, stiff); }
    }
    if (!P.springs.length) throw new Error("nothing holds the part");
    for (let a = 0; a < nn; a++) for (let r = 0, x = own(a); r < 3; r++) W[x + 4 * r] = W[x + 4 * r] * (1 + 1e-9) + stiff * 1e-10;
    factor(P, start, to, W);
    return P;
  }
  function cutUp(v, most) {                            // triangles whose edges are at most so long: a long edge is halved for both its sides alike
    const lim = most * most, long = (v, a, b) => (v[a] - v[b]) ** 2 + (v[a + 1] - v[b + 1]) ** 2 + (v[a + 2] - v[b + 2]) ** 2 > lim, fr = Math.fround;
    for (let turn = 0; turn < 9; turn++) {
      let more = 0; const cuts = new Uint8Array(v.length / 9);
      for (let i = 0, t = 0; i < v.length; i += 9, t++) { const c = cuts[t] = long(v, i, i + 3) | long(v, i + 3, i + 6) << 1 | long(v, i + 6, i) << 2; more += (c & 1) + (c >> 1 & 1) + (c >> 2); }
      if (!more) break;
      const out = new Float32Array(v.length + 9 * more), M = new Float32Array(9); let o = 0;      // each cut edge adds a triangle
      const put = (A, a, B, b, C, c) => { out[o] = A[a]; out[o + 1] = A[a + 1]; out[o + 2] = A[a + 2]; out[o + 3] = B[b]; out[o + 4] = B[b + 1]; out[o + 5] = B[b + 2]; out[o + 6] = C[c]; out[o + 7] = C[c + 1]; out[o + 8] = C[c + 2]; o += 9; };
      for (let i = 0, t = 0; i < v.length; i += 9, t++) {
        const n = cuts[t]; if (!n) { put(v, i, v, i + 3, v, i + 6); continue; }
        const s = n === 1 || n === 3 || n === 7 ? 0 : n === 2 || n === 6 ? 1 : 2, a = i + 3 * s, b = i + 3 * ((s + 1) % 3), c = i + 3 * ((s + 2) % 3);      // turned so that a to b is cut, and b to c if two are
        for (let k = 0; k < 3; k++) { M[k] = fr((v[a + k] + v[b + k]) / 2); M[3 + k] = fr((v[b + k] + v[c + k]) / 2); M[6 + k] = fr((v[c + k] + v[a + k]) / 2); }
        if (n === 7) { put(v, a, M, 0, M, 6); put(M, 0, v, b, M, 3); put(M, 6, M, 3, v, c); put(M, 0, M, 3, M, 6); }
        else if (n === 1 || n === 2 || n === 4) { put(v, a, M, 0, v, c); put(M, 0, v, b, v, c); }
        else { put(v, a, M, 0, v, c); put(M, 0, M, 3, v, c); put(M, 0, v, b, M, 3); }
      }
      v = out; if (v.length > 9 * 260000) break;
    }
    return v;
  }
  function cornersOf(v) {                              // the same place: the same number
    const nc = v.length / 3, size = 1 << Math.ceil(Math.log2(nc * 1.5 + 8)), mask = size - 1, table = new Int32Array(size).fill(-1), map = new Int32Array(nc), first = [], w = new Int32Array(v.length); for (let i = 0; i < w.length; i++) w[i] = Math.round(v[i] * 500);
    for (let i = 0; i < nc; i++) {
      const a = w[3 * i], b = w[3 * i + 1], c = w[3 * i + 2]; let h = (Math.imul(a, 73856093) ^ Math.imul(b, 19349663) ^ Math.imul(c, 83492791)) & mask;
      for (;; h = h + 1 & mask) { const k = table[h]; if (k < 0) { map[i] = table[h] = first.length; first.push(i); break; } const j = 3 * first[k]; if (w[j] === a && w[j + 1] === b && w[j + 2] === c) { map[i] = k; break; } }
    }
    const at = new Float32Array(3 * first.length); first.forEach((i, k) => at.set(v.subarray(3 * i, 3 * i + 3), 3 * k));
    return { map, at, count: first.length };
  }
  function joined(full, n) {                           // the boxes with enough in them that hang together with the biggest lump
    const [X, Y, Z] = n.map(q => q - 1), lump = new Int32Array(full.length).fill(-1), sizes = [], ok = e => full[e] > 0.06;
    for (let s = 0; s < full.length; s++) if (ok(s) && lump[s] < 0) {
      const id = sizes.length, todo = [s]; lump[s] = id; let c = 0;
      while (todo.length) {
        const e = todo.pop(), i = e % X, j = (e / X | 0) % Y, k = e / (X * Y) | 0; c += full[e];
        for (const [on, q] of [[i > 0, e - 1], [i + 1 < X, e + 1], [j > 0, e - X], [j + 1 < Y, e + X], [k > 0, e - X * Y], [k + 1 < Z, e + X * Y]]) if (on && lump[q] < 0 && ok(q)) { lump[q] = id; todo.push(q); }
      }
      sizes.push(c);
    }
    const most = sizes.indexOf(Math.max(...sizes));
    return lump.map(l => l === most ? 1 : 0);
  }
  // The nodes on the part's faces in a region, each with its share of their area
  function faces(P, { lo, hi, face: [a, s] }) {
    const { G, n, els, eight } = P, share = new Map(), b = (a + 1) % 3, c = (a + 2) % 3, X = n[0] - 1, Y = n[1] - 1, step = [1, X, X * Y][a] * s; let all = 0;
    if (!P.on) { P.on = new Uint8Array(X * Y * (n[2] - 1)); for (let e = 0; e < els.length; e += 4) P.on[els[e] + X * (els[e + 1] + Y * els[e + 2])] = 1; }
    for (let e = 0; e < els.length; e += 4) {
      const qa = els[e + a], qb = els[e + b], qc = els[e + c], z = G[a][qa + (s > 0 ? 1 : 0)]; if (z < lo[a] - 0.01 || z > hi[a] + 0.01) continue;
      const mb = (G[b][qb] + G[b][qb + 1]) / 2, mc = (G[c][qc] + G[c][qc + 1]) / 2; if (mb < lo[b] || mb > hi[b] || mc < lo[c] || mc > hi[c]) continue;
      if (qa + s >= 0 && qa + s < n[a] - 1 && P.on[els[e] + X * (els[e + 1] + Y * els[e + 2]) + step]) continue;
      const w = (G[b][qb + 1] - G[b][qb]) * (G[c][qc + 1] - G[c][qc]) * Math.min(1, els[e + 3]) / 4; all += 4 * w;
      for (let k = 0; k < 8; k++) if ((k >> a & 1) === (s > 0 ? 1 : 0)) { const x = eight[2 * e + k]; share.set(x, (share.get(x) || 0) + w); }
    }
    return [...share].map(([x, w]) => [x, w / all]);
  }

  function seats(P, { spots, z, r }) {                 // as faces(), for things standing at these places: each on a ring, wherever the grid's lines are
    const { G, n, node } = P, share = new Map(), find = (L, v) => { let i = 0; while (i < L.length - 2 && L[i + 1] <= v) i++; return i; }, k = G[2].reduce((b, v, i) => Math.abs(v - z) < Math.abs(G[2][b] - z) ? i : b, 0); let all = 0;
    for (const [x, y] of spots) for (let q = 0; q < 8; q++) {
      const p = [x + r * Math.cos(q * Math.PI / 4), y + r * Math.sin(q * Math.PI / 4)], c = p.map((v, a) => find(G[a], v)), t = p.map((v, a) => Math.max(0, Math.min(1, (v - G[a][c[a]]) / (G[a][c[a] + 1] - G[a][c[a]])))), on = [];
      for (let i = 0; i < 4; i++) { const a = node[c[0] + (i & 1) + n[0] * (c[1] + (i >> 1) + n[1] * k)]; if (a >= 0) on.push([a, (i & 1 ? t[0] : 1 - t[0]) * (i >> 1 ? t[1] : 1 - t[1]) + 1e-6]); }
      const sum = on.reduce((s, [, w]) => s + w, 0); if (sum) all++; for (const [a, w] of on) share.set(a, (share.get(a) || 0) + w / sum);
    }
    return [...share].map(([a, w]) => [a, w / all]);
  }
  const touched = (P, region) => region.spots ? seats(P, region) : faces(P, region);

  // ---------------------------------------------------------------- solving
  // Room in the C++ module's memory for lists of numbers, one after another: {name: [kind, how many]} -> {name: the list, with .at: where it is}
  function roomFor(C, lists) {
    let top = Math.ceil(C.__heap_base.value / 16) * 16; const at = {};
    for (const [k, [Kind, many]] of Object.entries(lists)) { at[k] = top; top = Math.ceil((top + many * Kind.BYTES_PER_ELEMENT) / 16) * 16; }
    const more = Math.ceil((top - C.memory.buffer.byteLength) / 65536); if (more > 0) C.memory.grow(more);
    return Object.fromEntries(Object.entries(lists).map(([k, [Kind, many]]) => { const l = new Kind(C.memory.buffer, at[k], many); l.at = at[k]; return [k, l]; }));
  }
  const fill = (R, from) => { for (const k in from) R[k].set(from[k]); };
  // Nested dissection: the grid is cut by a sheet of nodes, both halves again, and so on; the sheets are worked out last.
  function factor(P, start, to, W) {
    const { n, node, nn } = P, place = new Int32Array(3 * nn), fronts = [], when = new Int32Array(nn), side = new Int8Array(nn);
    for (let i = 0; i < node.length; i++) { const a = node[i]; if (a >= 0) { place[3 * a] = i % n[0]; place[3 * a + 1] = (i / n[0] | 0) % n[1]; place[3 * a + 2] = i / (n[0] * n[1]) | 0; } }
    const cut = list => {                              // -> the number of the front that ends this piece
      let own = list, kids = [], best = null;
      if (list.length > 36) for (let a = 0; a < 3; a++) {
        const count = new Int32Array(n[a]); for (const x of list) count[place[3 * x + a]]++;
        for (let z = 0, before = 0; z < n[a]; z++) { const after = list.length - before - count[z], cost = count[z] * (1 + 3 * (Math.abs(before - after) / list.length) ** 2); if (before && after && count[z] && (!best || cost < best.cost)) best = { a, z, cost }; before += count[z]; }
      }
      if (best) { for (const x of list) side[x] = Math.sign(place[3 * x + best.a] - best.z); const lists = [-1, 1].map(q => list.filter(x => side[x] === q)); own = list.filter(x => !side[x]); kids = lists.filter(l => l.length).map(cut); }
      for (const x of own) when[x] = fronts.length;
      return fronts.push({ own, kids }) - 1;
    };
    cut(Int32Array.from({ length: nn }, (_, i) => i));
    // which later nodes each front leaves something to, in the order they are worked out; how much room that takes
    const mark = new Int32Array(nn).fill(-1), first = [0], put = []; let nodes = 0, kids = 0, L = 0, big = 0, top = 0, most = 0;
    fronts.forEach((F, me) => {
      const rest = [], add = y => { if (when[y] > me && mark[y] !== me) { mark[y] = me; rest.push(when[y] * nn + y); } };
      for (const x of F.own) for (let k = start[x]; k < start[x + 1]; k++) add(to[k]);
      for (const k of F.kids) fronts[k].rest.forEach(add);
      F.rest = Int32Array.from(Float64Array.from(rest).sort(), q => q % nn);
      const p = 3 * F.own.length, q = 3 * F.rest.length, m = p + q; first.push(nodes += F.own.length + F.rest.length); kids += F.kids.length; put.push(L); L += p * (p + 1) / 2 + q * p; big = Math.max(big, m);
      most = Math.max(most, top + m * m + 64 * (m + 4)); if (F.kids.length) top = fronts[F.kids[0]].spot; F.spot = top; top += q * (q + 1) / 2; most = Math.max(most, top);
    });
    const lists = { first: Int32Array.from(first), own: Int32Array.from(fronts, F => F.own.length), nodes: new Int32Array(nodes), put: Int32Array.from(put) }; fronts.forEach((F, i) => { lists.nodes.set(F.own, first[i]); lists.nodes.set(F.rest, first[i] + F.own.length); });
    const matrix = { start, to, W }, kid = [0]; for (const F of fronts) kid.push(kid[kid.length - 1] + F.kids.length);
    const need = o => Object.fromEntries(Object.entries(o).map(([k, l]) => [k, [l.constructor, l.length]])), start_up = () => new WebAssembly.Instance(wasm).exports;
    let C = start_up(), R = roomFor(C, { ...need(lists), ...need(matrix), L: [Float32Array, L], kid: [Int32Array, kid.length], kids: [Int32Array, kids], when: [Int32Array, nn], seat: [Int32Array, nn], spot: [Int32Array, fronts.length], room: [Float64Array, most] });
    fill(R, { ...lists, ...matrix, kid, kids: fronts.flatMap(F => F.kids), when });
    if (C.factor(fronts.length, R.first.at, R.own.at, R.nodes.at, R.kid.at, R.kids.at, R.when.at, R.seat.at, R.start.at, R.to.at, R.W.at, R.L.at, R.put.at, R.spot.at, R.room.at)) throw new Error("the part is not held firmly enough");
    // what the solving needs, in a fresh module: the big matrices' room is given back
    const S = start_up(), Q = roomFor(S, { ...need(lists), ...need(matrix), L: [Float32Array, L], x: [Float64Array, 3 * nn], y: [Float64Array, 3 * nn], buf: [Float32Array, big] });
    fill(Q, { ...lists, ...matrix, L: R.L }); C = R = null;
    P.through = r => { Q.x.set(r); S.through(fronts.length, Q.first.at, Q.own.at, Q.nodes.at, Q.L.at, Q.put.at, Q.x.at, Q.buf.at); return Q.x; };      // the answer by the factors alone
    P.times = p => { Q.x.set(p); S.times(nn, Q.start.at, Q.to.at, Q.W.at, Q.x.at, Q.y.at); return Q.y; };                                              // the stiffness times p
  }
  function solve(P, f) {                               // conjugate gradients with the factors, which are in single precision: two or three turns
    const N = f.length, dot = (a, b) => { let s = 0; for (let i = 0; i < N; i++) s += a[i] * b[i]; return s; };
    const x = new Float64Array(N), r = Float64Array.from(f), want = 1e-14 * dot(f, f); let z = P.through(r), p = Float64Array.from(z), rz = dot(r, z);
    for (P.turns = 0; P.turns < 12 && dot(r, r) > want; P.turns++) {
      const q = P.times(p), a = rz / dot(p, q); for (let i = 0; i < N; i++) { x[i] += a * p[i]; r[i] -= a * q[i]; }
      z = P.through(r); const next = dot(r, z), b = next / rz; rz = next; for (let i = 0; i < N; i++) p[i] = z[i] + b * p[i];
    }
    return x;
  }

  // ---------------------------------------------------------------- a load's answer, at the corners of the part's triangles
  // Three unknowns: a + b x + c y as near as can be to the values at some places (the least of them when that is not enough)
  function plane(M, t) {
    const A = M.map((r, i) => [...r, t[i]]), tr = M[0][0] + M[1][1] + M[2][2]; for (let i = 0; i < 3; i++) A[i][i] += 1e-10 * tr;
    for (let p = 0; p < 3; p++) { const d = A[p][p]; for (let j = p; j < 4; j++) A[p][j] /= d; for (let i = 0; i < 3; i++) if (i !== p) { const f = A[i][p]; for (let j = p; j < 4; j++) A[i][j] -= f * A[p][j]; } }
    return A.map(r => r[3]);
  }
  const outer = (rows, w = () => 1) => [0, 1, 2].map(i => [0, 1, 2].map(j => rows.reduce((s, r, k) => s + r[i] * r[j] * w(k), 0)));
  function under(P, set) {                             // the regions of it that touch something: where each is, and all of them about their middle, for plane()
    const R = set.map(region => { const on = touched(P, region); return { on, s: region.face && region.face[1], at: [1, ...[0, 1].map(r => on.reduce((t, [a, w]) => t + w * P.pos[3 * a + r], 0))] }; }).filter(r => r.on.length), mid = [1, 2].map(a => R.reduce((t, r) => t + r.at[a], 0) / R.length);
    return { R, mid, rows: R.map(r => [1, (r.at[1] - mid[0]) / 50, (r.at[2] - mid[1]) / 50]) };
  }
  function carried(P, f, rest) {                       // the forces that balance f, shared by the regions it rests on: [{on, at, push}]
    const { pos } = P, sum = [0, 0, 0]; let far = 0; for (let a = 0; a < P.nn; a++) { const [x, y, z] = f.subarray(3 * a, 3 * a + 3), h = pos[3 * a + 2]; sum[0] += z; sum[1] += z * pos[3 * a] - x * h; sum[2] += z * pos[3 * a + 1] - y * h; far += Math.abs(z); }
    let got; rest.some((set, k) => {
      const { R, mid, rows } = under(P, set); if (!R.length) return false;
      const y = plane(outer(rows), [-sum[0], -(sum[1] - mid[0] * sum[0]) / 50, -(sum[2] - mid[1] * sum[0]) / 50]);
      rows.forEach((r, i) => R[i].push = r[0] * y[0] + r[1] * y[1] + r[2] * y[2]); got = { set: k, R, mid, rows };
      return R.every(r => r.push * r.s <= far * 0.02);
    });
    if (!got) throw new Error("it rests on nothing");
    for (const r of got.R) for (const [a, w] of r.on) f[3 * a + 2] += w * r.push;
    return got;
  }
  function level(P, x, { R, mid, rows }) {             // seen from what it rests on: that stays where it is
    const { pos } = P, mean = (r, k) => r.on.reduce((t, [a, w]) => t + w * x[3 * a + k], 0), dz = R.map(r => mean(r, 2)), [a0, b, c] = plane(outer(rows), [0, 1, 2].map(i => rows.reduce((t, r, k) => t + r[i] * dz[k], 0))).map((v, i) => i ? v / 50 : v);
    for (let a = 0; a < P.nn; a++) { const z = pos[3 * a + 2]; x[3 * a] += b * z; x[3 * a + 1] += c * z; x[3 * a + 2] -= a0 + b * (pos[3 * a] - mid[0]) + c * (pos[3 * a + 1] - mid[1]); }
    const s = [0, 1].map(k => R.reduce((t, r) => t + mean(r, k), 0) / R.length); for (let a = 0; a < P.nn; a++) { x[3 * a] -= s[0]; x[3 * a + 1] -= s[1]; }
  }
  function answer(P, { load: loads, rest, sits, probe }) {
    const { G, n, node, nn, els, eight } = P, v = P.show.at, f = new Float64Array(3 * nn);
    const middle = on => [0, 1].map(r => on.reduce((t, [a, w]) => t + w * P.pos[3 * a + r], 0)), places = [];      // where, along x and y, each load really is
    for (const L of loads) { const { force } = L, on = touched(P, L.region || L); if (!on.length) throw new Error("the load touches nothing"); places.push(middle(on)); for (const [a, w] of on) for (let r = 0; r < 3; r++) f[3 * a + r] += w * force[r]; }
    const held = rest && carried(P, f, rest), x = solve(P, f), seen = held || sits && under(P, sits); if (seen) level(P, x, seen);
    const sig = new Float64Array(6 * nn), much = new Float64Array(nn), own = new Float64Array(24);
    for (let e = 0; e < els.length / 4; e++) {
      const w = els[4 * e + 3], { S } = P.type[e], o = 8 * e; for (let b = 0; b < 8; b++) for (let r = 0; r < 3; r++) own[3 * b + r] = x[3 * eight[o + b] + r];
      for (let c = 0; c < 8; c++) { const a = eight[o + c]; much[a] += w; for (let r = 0; r < 6; r++) { let s = 0; for (let j = 0, k = 144 * c + 24 * r; j < 24; j++) s += S[k + j] * own[j]; sig[6 * a + r] += w * s; } }
    }
    for (let a = 0; a < nn; a++) for (let r = 0; r < 6; r++) sig[6 * a + r] /= much[a];
    const at = new Float32Array(v.length * 3), find = (L, z) => { let a = 0, b = L.length - 1; while (b - a > 1) { const m = a + b >> 1; if (L[m] <= z) a = m; else b = m; } return a; }, sum = new Float64Array(9), t = [0, 0, 0], c = [0, 0, 0];
    for (let i = 0, o = 0; i < v.length; i += 3, o += 9) {
      for (let a = 0; a < 3; a++) { const L = G[a], q = c[a] = find(L, v[i + a]); t[a] = Math.max(0, Math.min(1, (v[i + a] - L[q]) / (L[q + 1] - L[q]))); }
      let all = 0; sum.fill(0);
      for (let k = 0; k < 8; k++) {
        const w = (k & 1 ? t[0] : 1 - t[0]) * (k & 2 ? t[1] : 1 - t[1]) * (k & 4 ? t[2] : 1 - t[2]) + 1e-6, a = node[c[0] + (k & 1) + n[0] * (c[1] + (k >> 1 & 1) + n[1] * (c[2] + (k >> 2)))]; if (a < 0) continue;
        all += w; for (let r = 0; r < 6; r++) sum[r] += w * sig[6 * a + r]; for (let r = 0; r < 3; r++) sum[6 + r] += w * x[3 * a + r];
      }
      if (all) for (let r = 0; r < 9; r++) at[o + r] = sum[r] / all;
    }
    let push = 0; if (!held) for (let i = 0; i < P.springs.length; i += 3) if (P.springs[i + 1] === 2) push -= P.springs[i + 2] * x[3 * P.springs[i] + 2];
    return { at, push: held ? held.R.map(r => r.push) : [push], set: held ? held.set : 0, places, rests: held ? held.R.map(r => r.at.slice(1)) : [], probe: (probe || []).map(r => { const on = touched(P, r); return on.reduce((s, [a, w]) => s + w * x[3 * a + 2], 0); }) };
  }
}
if (typeof module !== "undefined") module.exports = strength;      // for tools/strength_test.js
