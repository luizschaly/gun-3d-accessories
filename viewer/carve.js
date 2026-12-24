"use strict";
// Changing a part's shape for the Editor (edit.js), in a worker: cuts, blocks and pulled faces, by the boolean operations
// of Manifold (viewer/manifold/, the library the generators use too). The worker is Manifold's own file with these functions
// after it; tools/carve_test.js runs it in node.
//
// In:  {id, wasm}  once; then
//      {id, part, base: Float32 triangles, in the first message about a part only, ops: [...]}  -> {id, P: the corners' places, I: three corners to a triangle, vol: [before, after, mm³], pieces: [before, after],
//        bad: {index of a change: what is wrong with it}}
//      {id, part, ops, face: {p, n}}  -> {id, v: the flat face's triangles, area, curved: it is one facet of a round surface}
// A change (op), in the part's own file coordinates: p a point on a face, n the way out of it, d mm;
//   {k: "pull", p, n, d}  the flat face around p, d further out (or in, below 0)
//   {k: "cut" or "add", p, n, d, round, a, b, turn, up}  a hole d deep or a block d high: a circle a across, or a by b, turned
//     (degrees). up: how far past the face it starts, for a rough one: a cut above it, a block below it
// The directions on a face: across, along and out of it, a right-handed set; exact ones for a face square to the axes. edit.js uses it too
function faceFrame(n) {
  const i = [0, 1, 2].find(k => Math.abs(n[k]) > 0.99999), s = i === undefined ? 0 : Math.sign(n[i]);
  if (i === 2) return [[1, 0, 0], [0, s, 0], [0, 0, s]];
  if (i === 1) return [[-s, 0, 0], [0, 0, 1], [0, s, 0]];
  if (i === 0) return [[0, s, 0], [0, 0, 1], [s, 0, 0]];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], unit = a => { const l = Math.hypot(...a) || 1; return a.map(v => v / l); };
  const w = unit(n), u = unit(cross(Math.abs(w[2]) < 0.9 ? [0, 0, 1] : [0, 1, 0], w)); return [u, cross(w, u), w];
}
function carver() {
  const parts = new Map(); let lib = null, ready = null;      // part -> {stages: [the part, then after each change]: {op, man, bad}}
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], unit = a => { const l = Math.hypot(...a) || 1; return a.map(v => v / l); };
  function solid(v) {                                  // from loose triangles: the same place is the same corner
    const n = v.length / 3, size = 1 << Math.ceil(Math.log2(n * 1.5 + 8)), mask = size - 1, table = new Int32Array(size).fill(-1), at = new Uint32Array(n), pts = [], b = new Int32Array(v.buffer, v.byteOffset, v.length); let nv = 0;
    for (let i = 0; i < v.length; i++) if (v[i] === 0) v[i] = 0;      // no -0
    for (let i = 0; i < n; i++) {
      const x = b[3 * i], y = b[3 * i + 1], z = b[3 * i + 2]; let h = (Math.imul(x, 73856093) ^ Math.imul(y, 19349663) ^ Math.imul(z, 83492791)); h = (h ^ h >>> 15) & mask;
      for (;; h = (h + 1) & mask) { const k = table[h]; if (k < 0) { table[h] = nv; pts.push(v[3 * i], v[3 * i + 1], v[3 * i + 2]); at[i] = nv++; break; } if (pts[3 * k] === v[3 * i] && pts[3 * k + 1] === v[3 * i + 1] && pts[3 * k + 2] === v[3 * i + 2]) { at[i] = k; break; } }
    }
    const tri = []; for (let i = 0; i < n; i += 3) if (at[i] !== at[i + 1] && at[i + 1] !== at[i + 2] && at[i] !== at[i + 2]) tri.push(at[i], at[i + 1], at[i + 2]);
    const mesh = new lib.Mesh({ numProp: 3, vertProperties: new Float32Array(pts), triVerts: new Uint32Array(tri) });
    try { return new lib.Manifold(mesh); } catch { mesh.merge(); return new lib.Manifold(mesh); }
  }
  function shape(man) {                                // {P: the corners' places, I: three corners to a triangle}
    const { vertProperties: p, triVerts: t, numProp: k } = man.getMesh(), n = p.length / k, P = new Float32Array(3 * n);
    for (let i = 0; i < n; i++) for (let a = 0; a < 3; a++) P[3 * i + a] = p[k * i + a];
    return { P, I: Uint32Array.from(t) };
  }
  // The flat face around a point: its triangles and its outline, [across, along] in the frame of n; null: there is none
  function face(man, { p, n }) {
    const { vertProperties: q, triVerts: t, numProp: k } = man.getMesh(), [u, v, w] = faceFrame(unit(n)), at = i => [q[k * i], q[k * i + 1], q[k * i + 2]], level = dot(p, w), flat = [];
    for (let i = 0; i < t.length; i += 3) {
      const o = k * t[i]; if (Math.abs(q[o] * w[0] + q[o + 1] * w[1] + q[o + 2] * w[2] - level) > 0.02) continue;
      const c = [at(t[i]), at(t[i + 1]), at(t[i + 2])]; if (Math.abs(dot(c[1], w) - level) > 0.02 || Math.abs(dot(c[2], w) - level) > 0.02) continue;
      const x = cross(c[1].map((e, a) => e - c[0][a]), c[2].map((e, a) => e - c[0][a])); if (dot(x, w) > 0) flat.push({ i: [t[i], t[i + 1], t[i + 2]], c, area: dot(x, w) / 2 });
    }
    if (!flat.length) return null;
    const P = [dot(p, u), dot(p, v)], flatOf = c => c.map(e => [dot(e, u), dot(e, v)]);      // the one the point is in, or the nearest within a millimetre
    const far = c => { const f = flatOf(c); let out = 0; for (let a = 0; a < 3; a++) { const [x0, y0] = f[a], [x1, y1] = f[(a + 1) % 3], l = Math.hypot(x1 - x0, y1 - y0) || 1; out = Math.max(out, -((x1 - x0) * (P[1] - y0) - (y1 - y0) * (P[0] - x0)) / l); } return out; };
    let first = null, d = 1; for (const f of flat) { const e = far(f.c); if (e < d) { d = e; first = f; } } if (!first) return null;
    const edges = new Map(), key = (a, b) => a * 67108864 + b; for (const f of flat) for (let a = 0; a < 3; a++) edges.set(key(f.i[a], f.i[(a + 1) % 3]), f);
    const got = new Set([first]), go = [first], next = new Map();
    while (go.length) { const f = go.pop(); for (let a = 0; a < 3; a++) { const i = f.i[a], j = f.i[(a + 1) % 3], g = edges.get(key(j, i)); if (g) { if (!got.has(g)) { got.add(g); go.push(g); } } else next.set(i, [...(next.get(i) || []), j]); } }
    const outline = []; for (const [i, to] of next) while (to.length) { const loop = [i]; let j = to.pop(); while (j !== i) { loop.push(j); const on = next.get(j); if (!on || !on.length) break; j = on.pop(); } outline.push(loop.map(e => { const c = at(e); return [dot(c, u), dot(c, v)]; })); }
    let edge = 0, soft = 0; const rim = new Map([...got].flatMap(f => [0, 1, 2].filter(a => !got.has(edges.get(key(f.i[(a + 1) % 3], f.i[a])))).map(a => [key(f.i[(a + 1) % 3], f.i[a]), 1])));
    for (let i = 0; i < t.length; i += 3) for (let a = 0; a < 3; a++) if (rim.has(key(t[i + a], t[i + (a + 1) % 3]))) {      // what it meets: mostly faces a little out of line with it means a round surface
      const c = [at(t[i]), at(t[i + 1]), at(t[i + 2])], x = unit(cross(c[1].map((e, k) => e - c[0][k]), c[2].map((e, k) => e - c[0][k]))), l = Math.hypot(...c[a].map((e, k) => e - c[(a + 1) % 3][k])); edge += l; if (dot(x, w) > 0.8) soft += l;
    }
    const list = [...got]; return { curved: soft > edge * 0.4, outline, level: dot(first.c[0], w), area: list.reduce((s, f) => s + f.area, 0), v: Float32Array.from(list.flatMap(f => f.c.flat())) };
  }
  function change(man, op) {
    const [u, v, w] = faceFrame(unit(op.n)), put = (flat, h, from) => { const e = lib.Manifold.extrude(flat, h), m = e.transform([...u, 0, ...v, 0, ...w, 0, ...w.map(c => c * from), 1]); e.delete(); return m; };
    let body, away = op.k === "cut";
    if (op.k === "pull") {
      if (!op.d) return man; away = op.d < 0;
      const f = face(man, op); if (!f) throw new Error("its face is gone");
      body = put(f.outline, Math.abs(op.d) + 0.01, away ? f.level + op.d : f.level - 0.01);
    } else {
      const c = [dot(op.p, u), dot(op.p, v)], level = dot(op.p, w), n = Math.max(24, Math.min(96, 4 * Math.round(op.a * 1.5))), t = (op.turn || 0) * Math.PI / 180;
      const flat = op.round ? Array.from({ length: n }, (_, i) => { const a = 2 * Math.PI * i / n; return [c[0] + op.a / 2 * Math.cos(a), c[1] + op.a / 2 * Math.sin(a)]; })
        : [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, y]) => { x *= op.a / 2; y *= op.b / 2; return [c[0] + x * Math.cos(t) - y * Math.sin(t), c[1] + x * Math.sin(t) + y * Math.cos(t)]; });
      const over = 0.05 + (op.up || 0); body = put([flat], op.d + over, away ? level - op.d : level - over);
    }
    const out = away ? man.subtract(body) : man.add(body); body.delete();
    if (out.isEmpty()) { out.delete(); throw new Error("nothing would be left"); }
    return out;
  }
  const count = man => { const all = man.decompose(), n = all.length; for (const m of all) m.delete(); return n; };
  async function work({ part, base, ops, face: ask, quick }) {      // quick: a hand is still on it, no need to count the pieces
    await ready; if (base) parts.set(part, { stages: [{ man: solid(base), op: "" }] });
    const { stages } = parts.get(part), want = ops.map(o => JSON.stringify(o)); let k = 0; while (k < want.length && stages[k + 1] && stages[k + 1].op === want[k]) k++;
    const old = stages.splice(k + 1); for (; k < want.length; k++) { const was = stages[k].man; try { stages.push({ man: change(was, ops[k]), op: want[k] }); } catch (e) { stages.push({ man: was, op: want[k], bad: String(e.message || e) }); } }
    for (const s of old) if (!stages.some(t => t.man === s.man)) try { s.man.delete(); } catch { /* shared with one already gone */ }
    const { man } = stages[stages.length - 1];
    if (ask) { const f = face(man, ask); return f ? { v: f.v, area: f.area, curved: f.curved } : { v: new Float32Array(0), area: 0 }; }
    if (!stages[0].n) stages[0].n = count(stages[0].man);
    return { ...shape(man), vol: [stages[0].man.volume(), man.volume()], pieces: [stages[0].n, stages.length > 1 && !quick ? count(man) : stages[0].n], bad: Object.fromEntries(stages.flatMap((s, i) => s.bad ? [[i - 1, s.bad]] : [])) };
  }
  let line = Promise.resolve();                        // one at a time, in order
  globalThis.onmessage = ({ data }) => {
    if (data.wasm) { ready = Module({ wasmBinary: data.wasm, locateFile: f => f }).then(m => { m.setup(); lib = m; }); ready.catch(() => {}); return; }
    line = line.then(() => work(data)).then(r => postMessage({ id: data.id, ...r }, r.v ? [r.v.buffer] : [r.P.buffer, r.I.buffer]), e => postMessage({ id: data.id, error: String(e && e.message || e) }));
  };
}
if (typeof module !== "undefined") module.exports = carver;
