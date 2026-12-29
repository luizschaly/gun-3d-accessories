// Check viewer/strength.js, the viewer's stress worker, against beams and plates that have an exact answer.
//
//     node tools/strength_test.js          (after changing strength.js; exit 1 when something is off)
const strength = require("../viewer/strength.js");
let last; globalThis.onmessage = null; globalThis.postMessage = m => { last = m; };
strength();
const wasm = process.argv.includes("plain") ? "strength-plain.wasm" : "strength.wasm";      // node tools/strength_test.js plain: the one without SIMD
onmessage({ data: { wasm: new WebAssembly.Module(require("fs").readFileSync(require("path").join(__dirname, "../viewer", wasm))) } });
const ask = m => { onmessage({ data: m }); if (last.error) throw new Error(last.error); return last; };
let bad = 0;
const near = (what, got, want, within) => { const off = got / want - 1, ok = Math.abs(off) <= within; if (!ok) bad++; console.log(`${ok ? "ok  " : "FAIL"} ${what}: ${got.toFixed(3)}, by the book ${want.toFixed(3)} (${(off * 100).toFixed(1)} %)`); };

function block([x0, y0, z0], [x1, y1, z1]) {           // a box's 12 triangles, outside faces out
  const p = i => [i & 1 ? x1 : x0, i & 2 ? y1 : y0, i & 4 ? z1 : z0];
  return [[0, 2, 3, 1], [4, 5, 7, 6], [0, 1, 5, 4], [2, 6, 7, 3], [0, 4, 6, 2], [1, 3, 7, 5]].flatMap(([a, b, c, d]) => [a, b, c, a, c, d].flatMap(p));
}
const mises = (at, o) => { const [x, y, z, a, b, c] = at.subarray(o, o + 6); return Math.sqrt(((x - y) ** 2 + (y - z) ** 2 + (z - x) ** 2) / 2 + 3 * (a * a + b * b + c * c)); };
const all = [[-1e3, -1e3, -1e3], [1e3, 1e3, 1e3]], region = (face, lo = all[0], hi = all[1]) => ({ lo, hi, face });
const tris = (...boxes) => Float32Array.from(boxes.flatMap(b => block(...b)));
const E = 2000, F = 5;

{ // a cantilever, one box thick: its end's sag FL³/3EI and the stress at its root 6FL/bh² (a box gives its middle's: half a box nearer the load)
  const L = 100, b = 10, h = 2, v = tris([[0, 0, 0], [L, b, h]]);
  for (const size of [5, 2.5]) {
    const t = performance.now(), r = ask({ part: 1, prepare: { v, size, E, nu: 0, holds: [region([0, -1])] } }).ready, { at } = ask({ part: 1, load: [{ region: region([0, 1]), force: [0, 0, -F] }] });
    let sag = 0, s = 0; for (let o = 0; o < at.length; o += 9) { sag = Math.max(sag, -at[o + 8]); s = Math.max(s, mises(at, o)); }
    console.log(`     cantilever, ${size} mm boxes: ${r.nodes} nodes, ${(performance.now() - t).toFixed(0)} ms`);
    near("its sag, mm", sag, 4 * F * L ** 3 / (E * b * h ** 3), 0.02); near("its stress, MPa", s, 6 * F * (L - size / 2) / (b * h * h), 0.03);
  }
}
{ // a wall that isn't on the grid by itself: an open box section, clamped at one end, against thin-walled beam theory
  const L = 160, w = 60, h = 40, t = 2, v = tris([[0, 0, 0], [L, w, t]], [[0, 0, h - t], [L, w, h]], [[0, 0, t], [L, t, h - t]], [[0, w - t, t], [L, w, h - t]]);
  const I = (w * h ** 3 - (w - 2 * t) * (h - 2 * t) ** 3) / 12, A = 2 * t * (h - 2 * t), G = E / 2.72, bend = 200 * L ** 3 / (3 * E * I), shear = 200 * L / (G * A);
  const webs = [[-1, t], [w - t, w + 1]].map(([a, b]) => region([0, 1], [-1e3, a, -1e3], [1e3, b, 1e3]));
  const t0 = performance.now(), r = ask({ part: 2, prepare: { v, size: 8, E, nu: 0.36, holds: [region([0, -1])] } }).ready;
  const { push, probe } = ask({ part: 2, load: webs.map(r => ({ region: r, force: [0, 0, -100] })), probe: webs });      // on its two upright sides, which carry it
  console.log(`     box section: ${r.nodes} nodes, ${(performance.now() - t0).toFixed(0)} ms`);
  near("its sag, mm", -probe[0], bend + shear, 0.08); near("what holds it pushes back, N", push[0], 200, 0.001);
}
{ // a square plate, evenly loaded, its edges held up but free to turn: sag 0.00406 qa⁴/D and stress 0.0479·6 qa²/t² (nu 0.3)
  const a = 120, t = 2, q = 0.002, D = E * t ** 3 / 12 / (1 - 0.09), c = a / 2;
  const v = tris([[0, 0, 0], [a, a, t]], [[c - 1, c - 1, 0], [c + 1, c + 1, t]]);      // the small block in it only gives corners to read the middle at
  const t0 = performance.now(), r = ask({ part: 3, prepare: { v, size: 5, E, nu: 0.3, holds: [[0, -1], [0, 1], [1, -1], [1, 1]].map(f => ({ ...region(f), way: [2] })) } }).ready;
  const { at } = ask({ part: 3, load: [{ region: region([2, 1]), force: [0, 0, -q * a * a] }] }); let sag = 0, s = 0;
  for (let o = 0; o < at.length; o += 9) if (-at[o + 8] > sag) { sag = -at[o + 8]; s = Math.abs(at[o]); }
  console.log(`     plate: ${r.nodes} nodes, ${(performance.now() - t0).toFixed(0)} ms`);
  near("its sag, mm", sag, 0.00406 * q * a ** 4 / D, 0.03); near("its stress, MPa", s, 0.0479 * 6 * q * a * a / t ** 2, 0.03);
}
{ // free, carried by its rest: a beam on two strips, pressed in the middle: sag FL³/48EI, stress 3FL/2bh², half on each
  const L = 100, b = 10, h = 4, v = tris([[0, 0, 0], [L, b, h]]), at2 = (x, w, face) => region(face, [x - w, -1, -1], [x + w, b + 1, 9]), rest = [[at2(-1, 3.6, [2, -1]), at2(L + 1, 3.6, [2, -1])]];
  ask({ part: 5, prepare: { v, size: 2.5, E, nu: 0 } });
  const { at, push, probe } = ask({ part: 5, load: [{ region: at2(L / 2, 2.6, [2, 1]), force: [0, 0, -F] }], rest, probe: [at2(L / 2, 2.6, [2, -1])] }), span = L - 2.5;
  console.log(`     beam on two strips: they push ${push.map(p => p.toFixed(3)).join(" and ")} N`);
  let s = 0; for (let o = 0; o < at.length; o += 9) s = Math.max(s, at[o]);
  near("its sag, mm", -probe[0], F * span ** 3 / (4 * E * b * h ** 3), 0.03); near("its stress, MPa", s, 1.5 * F * (span - 2.5) / (b * h * h), 0.05); near("each strip, N", push[0], F / 2, 0.001);
}
{ // the same beam with two things standing on it, a quarter of the way in from each strip: sag Fa(3L²−4a²)/48EI, stress 3Fa/bh² all the way between them
  const L = 120, b = 12, h = 4, a = 30, v = tris([[0, 0, 0], [L, b, h]]), strip = x => region([2, -1], [x - 1.6, -1, -1], [x + 1.6, b + 1, 9]);
  ask({ part: 6, prepare: { v, size: 3, E, nu: 0 } });
  const { at, probe, push } = ask({ part: 6, load: [{ spots: [[a, b / 2], [L - a, b / 2]], z: h, r: 2.5, force: [0, 0, -F] }], rest: [[strip(0), strip(L)]], probe: [strip(L / 2)] }), span = L - 3, x = a - 1.5; let s = 0;
  for (let o = 0; o < at.length; o += 9) s = Math.max(s, at[o]);
  console.log(`     two things standing on a beam: the strips push ${push.map(p => p.toFixed(3)).join(" and ")} N`);
  near("its sag, mm", -probe[0], F * x * (3 * span ** 2 - 4 * x * x) / (4 * E * b * h ** 3), 0.03); near("its stress, MPa", s, 3 * F * x / (b * h * h), 0.05); near("each strip, N", push[0], F / 2, 0.001);
}
{ // pushed aside at its top and held back at its foot, a tower stands on its edges: FH / span more on the one, less on the other
  const v = tris([[0, 0, 0], [12, 20, 60]]), strip = (y, z, face) => ({ spots: [3, 6, 9].map(x => [x, y]), z, r: 0.4, face: [2, face] });
  ask({ part: 7, prepare: { v, size: [4, 5, 10], E } });
  const { push } = ask({ part: 7, load: [{ ...strip(10, 60), force: [0, F, 0] }, { ...strip(10, 0), force: [0, -F, 0] }, { ...strip(10, 60), force: [0, 0, -40] }], rest: [[strip(2, 0, -1), strip(18, 0, -1)]] });
  near("a push aside, the edge it leans away from, N", push[0], 20 - F * 60 / 16, 0.001); near("and the other", push[1], 20 + F * 60 / 16, 0.001);
}
{ // long and thin, in boxes as long as they like: a beam whose forces balance as they are, seen from where it is held: sag FL³/48EI
  const L = 160, b = 6, h = 12, v = tris([[0, 0, 0], [b, L, h]]), at = (y, z) => ({ spots: [1.5, 4.5].map(x => [x, y]), z, r: 0.4 }), load = [{ ...at(80, h), force: [0, 0, -40] }, { ...at(20, 0), force: [0, 0, 20] }, { ...at(140, 0), force: [0, 0, 20] }];
  const { nodes } = ask({ part: 8, prepare: { v, size: [1.5, 4, 1.5], E, nu: 0 } }).ready, { probe, at: out } = ask({ part: 8, load, sits: [at(20, 0), at(140, 0)], probe: [at(80, 0), at(20, 0), at(140, 0)] }), I = b * h ** 3 / 12; let s = 0; for (let o = 0; o < out.length; o += 9) s = Math.max(s, out[o + 1]);
  console.log(`     a long beam: ${nodes} nodes`); near("its sag, mm", -probe[0], 40 * 120 ** 3 / (48 * E * I) + 40 * 120 / (4 * (E / 2) * b * h * 5 / 6), 0.02); near("its two holds stay where they are, mm", 1 + Math.hypot(probe[1], probe[2]), 1, 1e-6); near("its stress, MPa", s, 40 * 120 / 4 / (b * h * h / 6), 0.05);
}
console.log(bad ? `${bad} off` : "the stress worker agrees with the book");
process.exit(bad ? 1 : 0);
