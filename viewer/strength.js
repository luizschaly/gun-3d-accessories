"use strict";
// How a part carries a load: linear elastic finite elements, worked out in a worker (stress.js asks, and draws the answer).
// strength() is the worker's whole code, so it uses nothing from outside itself; tools/strength_test.js checks it against
// beams and plates that have an exact answer.
//
// The part's triangles become a grid of boxes whose lines lie on its own flat faces, so a 1.35 mm wall is one box thick and
// not a staircase. A box that is partly full is as much softer. The boxes are 8-node elements with Wilson's extra bending
// shapes, so one box through a wall bends as it should. The equations are solved directly (nested dissection, a multifrontal
// Cholesky): slow once for a part and the way it is held, then each load on it takes a moment.
//
// Messages: {id, prepare: {v: triangles, mm (9 floats each), size: the boxes' size, mm, nodes: at most about so many, E: MPa,
//   nu, fine: the longest edge to draw, mm, holds: [region] or none}} -> {id, ready: {nodes, boxes, v: the triangles cut to
//   "fine", so colours have corners to sit on, map: each corner's number, count: how many different ones}}
//   {id, load: [{region, force: [N, N, N]}, …], rest: [[region, …], …], probe: [region, …]} -> {id, at: 9 floats for each
//   numbered corner, the stress (xx yy zz xy yz zx, MPa) and the movement (mm), push: what the rest pushes, N upwards, a number
//   for each of its regions, set: which rest it was, probe: how far each region moved up, mm}
// region: {lo, hi, face: [axis, sign]}: the part's faces towards sign along axis inside the box lo to hi. holds: the same,
// with "way" (the axes held; all three without it). A part without holds is free, and carried by its "rest": the regions
// that push back up (or, from above, down) so that the forces balance. The first rest that only pushes is taken, or the last.
function strength() {
  const parts = new Map();
  onmessage = ({ data }) => {
    try {
      if (data.forget) { parts.delete(data.part); return; }
      if (data.prepare) { const P = prepare(data.prepare); parts.set(data.part, P); const { v, map, count } = P.show; P.show.v = P.show.map = null; postMessage({ id: data.id, ready: { nodes: P.nn, boxes: P.els.length / 4, v, map, count } }, [v.buffer, map.buffer]); return; }
      const P = parts.get(data.part); if (!P) throw new Error("the part is gone");
      const r = answer(P, data.load, data.rest, data.probe); postMessage({ id: data.id, ...r }, [r.at.buffer]);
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
  function shape(h, xi, D) {                           // strains from the corners' movements (B) and from the extra bending shapes (W), times D too
    const B = new Float64Array(6 * 24), W = new Float64Array(6 * 9), put = (M, n, c, [x, y, z]) => { M[c] = x; M[n + c + 1] = y; M[2 * n + c + 2] = z; M[3 * n + c] = y; M[3 * n + c + 1] = x; M[4 * n + c + 1] = z; M[4 * n + c + 2] = y; M[5 * n + c] = z; M[5 * n + c + 2] = x; };
    CORNERS.forEach((s, c) => { const f = s.map((q, a) => 1 + q * xi[a]); put(B, 24, 3 * c, [0, 1, 2].map(a => s[a] * f[(a + 1) % 3] * f[(a + 2) % 3] / 4 / h[a])); });
    for (let m = 0; m < 3; m++) put(W, 9, 3 * m, [0, 1, 2].map(a => a === m ? -4 * xi[a] / h[a] : 0));
    const times = (M, n) => { const R = new Float64Array(6 * n); for (let i = 0; i < 6; i++) for (let k = 0; k < 6; k++) { const d = D[6 * i + k]; if (d) for (let j = 0; j < n; j++) R[i * n + j] += d * M[k * n + j]; } return R; };
    return { B, W, DB: times(B, 24), DW: times(W, 9) };
  }
  function box(h, D) {
    const g = 1 / Math.sqrt(3), vol = h[0] * h[1] * h[2] / 8, K = new Float64Array(576), C = new Float64Array(9 * 24), A = new Float64Array(9 * 33);
    for (const s of CORNERS) {
      const { B, W, DB, DW } = shape(h, s.map(q => q * g), D);
      for (let k = 0; k < 6; k++) {
        for (let i = 0; i < 24; i++) { const b = B[24 * k + i] * vol; if (b) for (let j = 0; j < 24; j++) K[24 * i + j] += b * DB[24 * k + j]; }
        for (let i = 0; i < 9; i++) { const w = W[9 * k + i] * vol; if (w) { for (let j = 0; j < 24; j++) C[24 * i + j] += w * DB[24 * k + j]; for (let j = 0; j < 9; j++) A[33 * i + j] += w * DW[9 * k + j]; } }
      }
    }
    for (let i = 0; i < 9; i++) for (let j = 0; j < 24; j++) A[33 * i + 9 + j] = C[24 * i + j];
    for (let p = 0; p < 9; p++) { const d = 1 / A[34 * p]; for (let j = p; j < 33; j++) A[33 * p + j] *= d; for (let i = 0; i < 9; i++) if (i !== p) { const f = A[33 * i + p]; if (f) for (let j = p; j < 33; j++) A[33 * i + j] -= f * A[33 * p + j]; } }
    const X = (i, j) => A[33 * i + 9 + j];              // the extra shapes follow the corners: X = A⁻¹C
    for (let i = 0; i < 24; i++) for (let j = 0; j < 24; j++) { let s = 0; for (let k = 0; k < 9; k++) s += C[24 * k + i] * X(k, j); K[24 * i + j] -= s; }
    const S = new Float64Array(8 * 144);               // the stress at each corner from the corners' movements
    CORNERS.forEach((s, c) => { const { DB, DW } = shape(h, s, D); for (let i = 0; i < 6; i++) for (let j = 0; j < 24; j++) { let t = DB[24 * i + j]; for (let k = 0; k < 9; k++) t -= DW[9 * i + k] * X(k, j); S[144 * c + 24 * i + j] = t; } });
    return { K, S };
  }

  // ---------------------------------------------------------------- a part made ready: grid, stiffness, factors
  function prepare({ v, size, nodes: most = 14000, E, nu = 0.36, fine = 5, holds }) {
    const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
    for (let i = 0; i < v.length; i += 3) for (let a = 0; a < 3; a++) { if (v[i + a] < lo[a]) lo[a] = v[i + a]; if (v[i + a] > hi[a]) hi[a] = v[i + a]; }
    let G, full, n, node, els, nn;
    for (let turn = 0; turn < 6; turn++, size *= 1.25) {      // too many: a coarser one
      G = [0, 1, 2].map(a => lines(v, a, lo, hi, size, 0.012 * 1.6 ** turn)); full = filled(v, G); n = G.map(L => L.length);
      node = new Int32Array(n[0] * n[1] * n[2]).fill(-1); els = []; nn = 0;
      const used = joined(full, n);
      for (let k = 0, e = 0; k + 1 < n[2]; k++) for (let j = 0; j + 1 < n[1]; j++) for (let i = 0; i + 1 < n[0]; i++, e++) if (used[e]) {
        els.push(i, j, k, full[e]); for (let c = 0; c < 8; c++) node[i + (c & 1) + n[0] * (j + (c >> 1 & 1) + n[1] * (k + (c >> 2)))] = 0;
      }
      for (let i = 0; i < node.length; i++) if (!node[i]) node[i] = nn++;
      if (nn <= most) break;
    }
    const P = { G, n, node, nn, show: cornersOf(cutUp(v, fine)), els: Float64Array.from(els), boxes: new Map(), E }, l = nu / ((1 + nu) * (1 - 2 * nu)), m = 1 / (2 * (1 + nu));
    P.D = Float64Array.from([l + 2 * m, l, l, 0, 0, 0, l, l + 2 * m, l, 0, 0, 0, l, l, l + 2 * m, 0, 0, 0, 0, 0, 0, m, 0, 0, 0, 0, 0, 0, m, 0, 0, 0, 0, 0, 0, m]).map(x => x * E);
    P.type = (i, j, k) => { const h = [i, j, k].map((q, a) => G[a][q + 1] - G[a][q]), key = h.map(x => x.toFixed(3)).join(); let t = P.boxes.get(key); if (!t) P.boxes.set(key, t = box(h, P.D)); return t; };
    P.at = (i, j, k, c) => node[i + (c & 1) + n[0] * (j + (c >> 1 & 1) + n[1] * (k + (c >> 2)))];
    P.pos = new Float64Array(3 * nn); for (let i = 0; i < node.length; i++) if (node[i] >= 0) P.pos.set([G[0][i % n[0]], G[1][(i / n[0] | 0) % n[1]], G[2][i / (n[0] * n[1]) | 0]], 3 * node[i]);
    // the stiffness as rows of 3 by 3 blocks, a node and its neighbours
    const near = Array.from({ length: nn }, () => new Map()), blocks = []; let nb = 0;
    const block = (a, b) => { let x = near[a].get(b); if (x === undefined) { near[a].set(b, x = nb++); blocks.push(0, 0, 0, 0, 0, 0, 0, 0, 0); } return 9 * x; };
    for (let e = 0; e < P.els.length; e += 4) {
      const [i, j, k, f] = P.els.subarray(e, e + 4), { K } = P.type(i, j, k), N = [0, 1, 2, 3, 4, 5, 6, 7].map(c => P.at(i, j, k, c));
      for (let a = 0; a < 8; a++) for (let b = 0; b < 8; b++) { const x = block(N[a], N[b]); for (let r = 0; r < 3; r++) for (let s = 0; s < 3; s++) blocks[x + 3 * r + s] += f * K[24 * (3 * a + r) + 3 * b + s]; }
    }
    // the holds: very stiff springs, whose stretch says what they push back
    P.springs = [];
    let stiff = 0; for (let a = 0; a < nn; a++) { const x = block(a, a); stiff = Math.max(stiff, blocks[x], blocks[x + 4], blocks[x + 8]); }
    if (holds) for (const H of holds) for (const [a, w] of faces(P, H)) for (let r = 0; r < 3; r++) { const k = !H.way || H.way.includes(r) ? stiff * 100 : stiff * 1e-4 * w; blocks[block(a, a) + 4 * r] += k; if (k > stiff) P.springs.push(a, r, k); }
    if (!holds) {                                      // free: three far corners keep it from drifting, and carry nothing when the forces balance
      const far = f => { let b = 0; for (let a = 1; a < nn; a++) if (f(P.pos.subarray(3 * a, 3 * a + 3)) > f(P.pos.subarray(3 * b, 3 * b + 3))) b = a; return b; };
      for (const [a, ways] of [[far(([x, y, z]) => -x - y - z), [0, 1, 2]], [far(([x, y, z]) => y - x - z), [0, 2]], [far(([x, y, z]) => x - y - z), [2]]]) for (const r of ways) { blocks[block(a, a) + 4 * r] += stiff; P.springs.push(a, r, stiff); }
    }
    if (!P.springs.length) throw new Error("nothing holds the part");
    for (let a = 0; a < nn; a++) { const x = block(a, a); for (let r = 0; r < 3; r++) blocks[x + 4 * r] *= 1 + 1e-9, blocks[x + 4 * r] += stiff * 1e-10; }
    P.near = near; P.blocks = Float64Array.from(blocks);
    factor(P);
    P.near = P.blocks = null;
    return P;
  }
  function cutUp(v, most) {                            // triangles whose edges are at most so long: a long edge is halved for both its sides alike
    for (let turn = 0; turn < 9; turn++) {
      const out = []; let cut = false; const lim = most * most, put = (...p) => { for (const q of p) out.push(q[0], q[1], q[2]); };
      for (let i = 0; i < v.length; i += 9) {
        const P = [0, 3, 6].map(k => [v[i + k], v[i + k + 1], v[i + k + 2]]), long = [0, 1, 2].map(k => { const a = P[k], b = P[(k + 1) % 3]; return (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2 > lim; }), n = long[0] + long[1] + long[2];
        if (!n) { put(...P); continue; }
        cut = true; const s = n === 1 ? long.indexOf(true) : n === 2 ? (long.indexOf(false) + 1) % 3 : 0, [a, b, c] = [0, 1, 2].map(k => P[(s + k) % 3]), mid = (p, q) => p.map((x, k) => Math.fround((x + q[k]) / 2)), ab = mid(a, b);
        if (n === 1) put(a, ab, c, ab, b, c); else if (n === 2) { const bc = mid(b, c); put(a, ab, c, ab, bc, c, ab, b, bc); } else { const bc = mid(b, c), ca = mid(c, a); put(a, ab, ca, ab, b, bc, ca, bc, c, ab, bc, ca); }
      }
      if (!cut) break; v = Float32Array.from(out); if (v.length > 9 * 260000) break;
    }
    return v;
  }
  function cornersOf(v) {                              // the same place: the same number
    const nc = v.length / 3, size = 1 << Math.ceil(Math.log2(nc * 1.5 + 8)), mask = size - 1, table = new Int32Array(size).fill(-1), map = new Int32Array(nc), first = [], q = x => Math.round(x * 500);
    for (let i = 0; i < nc; i++) {
      const a = q(v[3 * i]), b = q(v[3 * i + 1]), c = q(v[3 * i + 2]); let h = (Math.imul(a, 73856093) ^ Math.imul(b, 19349663) ^ Math.imul(c, 83492791)) & mask;
      for (;; h = h + 1 & mask) { const k = table[h]; if (k < 0) { map[i] = table[h] = first.length; first.push(i); break; } const j = 3 * first[k]; if (q(v[j]) === a && q(v[j + 1]) === b && q(v[j + 2]) === c) { map[i] = k; break; } }
    }
    const at = new Float32Array(3 * first.length); first.forEach((i, k) => at.set(v.subarray(3 * i, 3 * i + 3), 3 * k));
    return { v: Float32Array.from(v), map, at, count: first.length };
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
    const { G, n, els } = P, share = new Map(), b = (a + 1) % 3, c = (a + 2) % 3, X = n[0] - 1, Y = n[1] - 1, on = new Uint8Array(X * Y * (n[2] - 1)), id = q => q[0] + X * (q[1] + Y * q[2]); let all = 0;
    for (let e = 0; e < els.length; e += 4) on[id(els.subarray(e, e + 3))] = 1;
    for (let e = 0; e < els.length; e += 4) {
      const q = Array.from(els.subarray(e, e + 3)), to = [...q]; to[a] += s;
      if (to[a] >= 0 && to[a] < n[a] - 1 && on[id(to)]) continue;
      const z = G[a][q[a] + (s > 0 ? 1 : 0)], mb = (G[b][q[b]] + G[b][q[b] + 1]) / 2, mc = (G[c][q[c]] + G[c][q[c] + 1]) / 2;
      if (z < lo[a] - 0.01 || z > hi[a] + 0.01 || mb < lo[b] || mb > hi[b] || mc < lo[c] || mc > hi[c]) continue;
      const w = (G[b][q[b] + 1] - G[b][q[b]]) * (G[c][q[c] + 1] - G[c][q[c]]) * Math.min(1, els[e + 3]) / 4; all += 4 * w;
      for (let k = 0; k < 8; k++) if ((k >> a & 1) === (s > 0 ? 1 : 0)) { const x = P.at(...q, k); share.set(x, (share.get(x) || 0) + w); }
    }
    return [...share].map(([x, w]) => [x, w / all]);
  }

  // ---------------------------------------------------------------- solving
  // Nested dissection: the grid is cut by a sheet of nodes, both halves again, and so on; the sheets are worked out last.
  function factor(P) {
    const { n, node, nn, near, blocks } = P, place = new Int32Array(3 * nn), fronts = [], when = new Int32Array(nn).fill(-1);
    for (let i = 0; i < node.length; i++) if (node[i] >= 0) place.set([i % n[0], (i / n[0] | 0) % n[1], i / (n[0] * n[1]) | 0], 3 * node[i]);
    const cut = list => {                              // -> the number of the front that ends this piece
      let own = list, kids = [];
      if (list.length > 36) {
        let best = null;
        for (let a = 0; a < 3; a++) {
          const count = new Int32Array(n[a]); for (const x of list) count[place[3 * x + a]]++;
          let before = 0;
          for (let z = 0; z < n[a]; z++) { const after = list.length - before - count[z], cost = count[z] * (1 + 3 * (Math.abs(before - after) / list.length) ** 2); if (before && after && count[z] && (!best || cost < best.cost)) best = { a, z, cost }; before += count[z]; }
        }
        if (best) { const { a, z } = best, side = s => list.filter(x => Math.sign(place[3 * x + a] - z) === s); own = side(0); kids = [side(-1), side(1)].filter(l => l.length).map(cut); }
      }
      for (const x of own) when[x] = fronts.length;
      const me = fronts.length; fronts.push({ own, kids }); return me;
    };
    cut(Array.from({ length: nn }, (_, i) => i));
    const seat = new Int32Array(nn);
    fronts.forEach((F, me) => {
      const rest = new Set(); for (const x of F.own) for (const y of near[x].keys()) if (when[y] > me) rest.add(y);
      for (const k of F.kids) for (const y of fronts[k].rest) if (when[y] > me) rest.add(y);
      F.rest = [...rest].sort((x, y) => when[x] - when[y] || x - y);
      const all = F.own.concat(F.rest), m = 3 * all.length, p = 3 * F.own.length, M = new Float64Array(m * m);
      all.forEach((x, i) => seat[x] = i);
      F.own.forEach((x, i) => { for (const [y, q] of near[x]) if (when[y] >= me) { const j = seat[y]; if (when[y] === me && j > i) continue; for (let r = 0; r < 3; r++) for (let s = 0; s < 3; s++) { const w = blocks[9 * q + 3 * r + s]; if (j <= i) M[(3 * i + r) * m + 3 * j + s] += w; else M[(3 * j + s) * m + 3 * i + r] += w; } } });
      for (const k of F.kids) {                        // what is left of the pieces already worked out
        const C = fronts[k], q = 3 * C.rest.length, to = C.rest.flatMap(x => [3 * seat[x], 3 * seat[x] + 1, 3 * seat[x] + 2]);
        for (let i = 0; i < q; i++) for (let j = 0; j <= i; j++) { const a = to[i], b = to[j]; M[a > b ? a * m + b : b * m + a] += C.left[i * q + j]; }
        C.left = null;
      }
      cholesky(M, m, p);
      const L = F.L = new Float32Array(p * (p + 1) / 2 + (m - p) * p); let o = 0;
      for (let i = 0; i < m; i++) for (let j = 0, e = Math.min(i + 1, p); j < e; j++) L[o++] = M[i * m + j];
      const q = m - p, left = new Float64Array(q * q); for (let i = 0; i < q; i++) for (let j = 0; j <= i; j++) left[i * q + j] = M[(p + i) * m + p + j];
      F.left = q ? left : null;
    });
    P.fronts = fronts;
    // the matrix itself, to polish the answers with (the factors are kept in single precision)
    const start = new Int32Array(nn + 1), to = new Int32Array(blocks.length / 9), W = new Float64Array(blocks.length); let o = 0;
    for (let x = 0; x < nn; x++) { for (const [y, q] of near[x]) { to[o] = y; W.set(blocks.subarray(9 * q, 9 * q + 9), 9 * o++); } start[x + 1] = o; }
    P.A = { start, to, W };
  }
  function cholesky(M, m, p) {                         // the first p rows and columns, and what they take from the rest; the lower half, by rows
    const T = 48, dot = (a, b, k) => { let s = 0, t = 0, i = 0; for (; i + 3 < k; i += 4) { s += M[a + i] * M[b + i] + M[a + i + 1] * M[b + i + 1]; t += M[a + i + 2] * M[b + i + 2] + M[a + i + 3] * M[b + i + 3]; } for (; i < k; i++) s += M[a + i] * M[b + i]; return s + t; };
    for (let b = 0; b < p; b += T) {
      const e = Math.min(p, b + T);
      for (let j = b; j < e; j++) {                    // the block's own columns
        const d = M[j * m + j] - dot(j * m + b, j * m + b, j - b); if (!(d > 0)) throw new Error("the part is not held firmly enough");
        const r = 1 / Math.sqrt(d); M[j * m + j] = d * r;
        for (let i = j + 1; i < m; i++) M[i * m + j] = (M[i * m + j] - dot(i * m + b, j * m + b, j - b)) * r;
      }
      for (let jb = e; jb < m; jb += T) for (let i = jb; i < m; i++) for (let j = jb, je = Math.min(i + 1, jb + T); j < je; j++) M[i * m + j] -= dot(i * m + b, j * m + b, e - b);      // and what they take from the later ones
    }
  }
  function solveOnce(P, f) {                           // through the factors: forwards, then back
    const x = Float64Array.from(f), F = P.fronts, buf = new Float64Array(3 * P.nn), get = (F, i) => { const a = i / 3 | 0, k = F.own.length; return 3 * (a < k ? F.own[a] : F.rest[a - k]) + i % 3; };
    for (const f of F) {
      const p = 3 * f.own.length, m = p + 3 * f.rest.length, { L } = f; let o = 0;
      for (let i = 0; i < m; i++) { const g = get(f, i), e = Math.min(i, p); let s = x[g]; for (let j = 0; j < e; j++) s -= L[o + j] * buf[j]; o += e; if (i < p) s = buf[i] = s / L[o++]; x[g] = s; }
    }
    for (let q = F.length; q--;) {
      const f = F[q], p = 3 * f.own.length, m = p + 3 * f.rest.length, { L } = f; let o = L.length;
      for (let i = 0; i < p; i++) buf[i] = x[get(f, i)];
      for (let i = m; i-- > p;) { o -= p; const s = x[get(f, i)]; for (let j = 0; j < p; j++) buf[j] -= L[o + j] * s; }
      for (let i = p; i--;) { o -= i + 1; const s = buf[i] /= L[o + i]; for (let j = 0; j < i; j++) buf[j] -= L[o + j] * s; x[get(f, i)] = s; }
    }
    return x;
  }
  function solve(P, f) {                               // conjugate gradients with the factors: two or three turns
    const { start, to, W } = P.A, N = f.length, dot = (a, b) => { let s = 0; for (let i = 0; i < N; i++) s += a[i] * b[i]; return s; };
    const times = x => { const y = new Float64Array(N); for (let a = 0; a < P.nn; a++) { let p = 0, q = 0, r = 0; for (let k = start[a]; k < start[a + 1]; k++) { const b = 3 * to[k], w = 9 * k, u = x[b], v = x[b + 1], z = x[b + 2]; p += W[w] * u + W[w + 1] * v + W[w + 2] * z; q += W[w + 3] * u + W[w + 4] * v + W[w + 5] * z; r += W[w + 6] * u + W[w + 7] * v + W[w + 8] * z; } y[3 * a] = p; y[3 * a + 1] = q; y[3 * a + 2] = r; } return y; };
    const x = new Float64Array(N), r = Float64Array.from(f), want = 1e-14 * dot(f, f); let z = solveOnce(P, r), p = z.slice(), rz = dot(r, z);
    for (let turn = 0; turn < 12 && dot(r, r) > want; turn++) {
      const q = times(p), a = rz / dot(p, q); for (let i = 0; i < N; i++) { x[i] += a * p[i]; r[i] -= a * q[i]; }
      z = solveOnce(P, r); const next = dot(r, z), b = next / rz; rz = next; for (let i = 0; i < N; i++) p[i] = z[i] + b * p[i];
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
  function carried(P, f, rest) {                       // the forces that balance f, shared by the regions it rests on: [{on, at, push}]
    const { pos } = P, sum = [0, 0, 0]; let far = 0; for (let a = 0; a < P.nn; a++) { const z = f[3 * a + 2]; sum[0] += z; sum[1] += z * pos[3 * a]; sum[2] += z * pos[3 * a + 1]; far += Math.abs(z); }
    let got; rest.some((set, k) => {
      const R = set.map(region => { const on = faces(P, region); return { on, s: region.face[1], at: [1, ...[0, 1].map(r => on.reduce((t, [a, w]) => t + w * pos[3 * a + r], 0))] }; }).filter(r => r.on.length);
      if (!R.length) return false;
      const mid = [1, 2].map(a => R.reduce((t, r) => t + r.at[a], 0) / R.length), rows = R.map(r => [1, (r.at[1] - mid[0]) / 50, (r.at[2] - mid[1]) / 50]), y = plane(outer(rows), [-sum[0], -(sum[1] - mid[0] * sum[0]) / 50, -(sum[2] - mid[1] * sum[0]) / 50]);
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
  function answer(P, loads, rest, probe) {
    const { G, n, node, nn, els } = P, v = P.show.at, f = new Float64Array(3 * nn);
    for (const { region, force } of loads) { const on = faces(P, region); if (!on.length) throw new Error("the load touches nothing"); for (const [a, w] of on) for (let r = 0; r < 3; r++) f[3 * a + r] += w * force[r]; }
    const held = rest && carried(P, f, rest), x = solve(P, f); if (held) level(P, x, held);
    const sig = new Float64Array(6 * nn), much = new Float64Array(nn);
    for (let e = 0; e < els.length; e += 4) {
      const [i, j, k, w] = els.subarray(e, e + 4), { S } = P.type(i, j, k), N = [0, 1, 2, 3, 4, 5, 6, 7].map(c => P.at(i, j, k, c));
      for (let c = 0; c < 8; c++) { much[N[c]] += w; for (let r = 0; r < 6; r++) { let s = 0; for (let b = 0; b < 8; b++) { const o = 144 * c + 24 * r + 3 * b, g = 3 * N[b]; s += S[o] * x[g] + S[o + 1] * x[g + 1] + S[o + 2] * x[g + 2]; } sig[6 * N[c] + r] += w * s; } }
    }
    for (let a = 0; a < nn; a++) for (let r = 0; r < 6; r++) sig[6 * a + r] /= much[a];
    const at = new Float32Array(v.length * 3), find = (L, z) => { let a = 0, b = L.length - 1; while (b - a > 1) { const m = a + b >> 1; if (L[m] <= z) a = m; else b = m; } return a; };
    for (let i = 0, o = 0; i < v.length; i += 3, o += 9) {
      const c = [0, 1, 2].map(a => find(G[a], v[i + a])), t = c.map((q, a) => Math.max(0, Math.min(1, (v[i + a] - G[a][q]) / (G[a][q + 1] - G[a][q])))); let all = 0;
      for (let k = 0; k < 8; k++) {
        const w = (k & 1 ? t[0] : 1 - t[0]) * (k & 2 ? t[1] : 1 - t[1]) * (k & 4 ? t[2] : 1 - t[2]) + 1e-6, a = node[c[0] + (k & 1) + n[0] * (c[1] + (k >> 1 & 1) + n[1] * (c[2] + (k >> 2)))]; if (a < 0) continue;
        all += w; for (let r = 0; r < 6; r++) at[o + r] += w * sig[6 * a + r]; for (let r = 0; r < 3; r++) at[o + 6 + r] += w * x[3 * a + r];
      }
      if (all) for (let r = 0; r < 9; r++) at[o + r] /= all;
    }
    let push = 0; if (!held) for (let i = 0; i < P.springs.length; i += 3) if (P.springs[i + 1] === 2) push -= P.springs[i + 2] * x[3 * P.springs[i] + 2];
    return { at, push: held ? held.R.map(r => r.push) : [push], set: held ? held.set : 0, probe: (probe || []).map(r => { const on = faces(P, r); return on.reduce((s, [a, w]) => s + w * x[3 * a + 2], 0); }) };
  }
}
if (typeof module !== "undefined") module.exports = strength;      // for tools/strength_test.js
