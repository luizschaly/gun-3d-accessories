// node tools/carve_test.js: the Editor's worker (viewer/carve.js) on a box, against volumes worked out by hand.
const fs = require("fs"), path = require("path"), zlib = require("zlib"), dir = path.join(__dirname, "../viewer/");
const src = fs.readFileSync(dir + "manifold/manifold.js", "utf8").replace("export default Module;", "").replace(/import\.meta\.url/g, "''").replace(/globalThis\.process/g, "undefined");      // as in a browser
globalThis.Module = new Function(src + "\nreturn Module;")();
const answers = new Map(); globalThis.postMessage = m => answers.get(m.id)(m); require(dir + "carve.js")();
let asked = 0, fails = 0; const ask = m => new Promise(ok => { answers.set(++asked, ok); globalThis.onmessage({ data: { id: asked, part: "box", ...m } }); });
const near = (what, got, want, by = 1e-3) => { const ok = Math.abs(got - want) <= Math.abs(want) * by; if (!ok) fails++; console.log(`${ok ? "ok  " : "FAIL"} ${what}: ${got.toFixed(2)}, by hand ${want.toFixed(2)}`); };
const [W, L, H] = [40, 60, 10], c = i => [i & 1 ? W : 0, i & 2 ? L : 0, i & 4 ? H : 0], box = [[0, 2, 3, 1], [4, 5, 7, 6], [0, 1, 5, 4], [2, 6, 7, 3], [0, 4, 6, 2], [1, 3, 7, 5]].flatMap(([a, b, d, e]) => [a, b, d, a, d, e]).flatMap(c);
(async () => {
  globalThis.onmessage({ data: { wasm: new Uint8Array(zlib.gunzipSync(fs.readFileSync(dir + "manifold/manifold.wasm.gz"))) } });
  const V = W * L * H, top = [0, 0, 1], hole = { k: "cut", p: [10, 20, H], n: top, d: H + 1, round: true, a: 6 }, pocket = { k: "cut", p: [28, 40, H], n: top, d: 4, a: 10, b: 12, turn: 30 };
  let r = await ask({ base: new Float32Array(box), ops: [] }); if (r.error) throw new Error(r.error); near("the box", r.vol[1], V); near("its triangles", r.v.length / 9, 12);
  r = await ask({ ops: [hole] }); near("a hole through it", r.vol[1], V - Math.PI * 9 * H, 2e-3);
  r = await ask({ ops: [hole, pocket] }); const two = r.vol[1]; near("and a turned pocket", two, V - Math.PI * 9 * H - 480, 2e-3);
  r = await ask({ ops: [hole, pocket, { k: "pull", p: [2, 2, H], n: top, d: 5 }] }); near("the top pulled out 5 mm, holes and all", r.vol[1], two + 5 * (W * L - Math.PI * 9 - 120), 2e-3);
  r = await ask({ ops: [hole, pocket, { k: "pull", p: [28, 40, 6], n: top, d: -2 }] }); near("the pocket's floor pushed in 2 mm", r.vol[1], two - 240, 2e-3);
  r = await ask({ ops: [{ k: "pull", p: [W, 5, 5], n: [1, 0, 0], d: -10 }] }); near("a side pushed in 10 mm", r.vol[1], (W - 10) * L * H);
  r = await ask({ ops: [{ k: "add", p: [20, 0, 5], n: [0, -1, 0], d: 8, a: 10, b: 4 }] }); near("a block on the front", r.vol[1], V + 320, 2e-3);
  r = await ask({ ops: [{ k: "add", p: [20, 30, H], n: top, d: 8, round: true, a: 10 }] }); near("a round post", r.vol[1], V + Math.PI * 25 * 8, 2e-3);
  r = await ask({ ops: [hole], face: { p: [2, 2, H], n: top } }); near("the top face's area", r.area, W * L - Math.PI * 9, 2e-3);
  r = await ask({ ops: [{ k: "pull", p: [2, 2, H], n: top, d: -H - 1 }] }); near("pushed through: left alone,", r.vol[1], V); if (!r.bad[0]) { fails++; console.log("FAIL and it says why"); } else console.log("ok   and it says why: " + r.bad[0]);
  r = await ask({ ops: [{ k: "cut", p: [20, 30, H], n: top, d: H + 1, a: W + 2, b: 4 }] }); near("cut in two: pieces", r.pieces[1], 2);
  r = await ask({ ops: [{ k: "add", p: [20, 30, H], n: top, d: 8, a: 10, b: 10, up: 0.4 }] }); near("a block that starts under a rough face", r.vol[1], V + 800, 2e-3);
  const at = [Math.cos(Math.PI / 36), Math.sin(Math.PI / 36)], in3 = 3 * at[0];      // the middle of its first facet
  r = await ask({ ops: [hole], face: { p: [10 + in3 * at[0], 20 + in3 * at[1], 5], n: [-at[0], -at[1], 0] } }); console.log((r.curved ? "ok   " : (fails++, "FAIL ")) + "the wall of a hole is a round surface");
  r = await ask({ ops: [hole], face: { p: [W, 5, 5], n: [1, 0, 0] } }); console.log((r.area && !r.curved ? "ok   " : (fails++, "FAIL ")) + "a side is not");
  r = await ask({ ops: [{ k: "pull", p: [2, 2, 7], n: top, d: 2 }] }); console.log((r.bad[0] ? "ok   " : (fails++, "FAIL ")) + "no face there: " + r.bad[0]);
  console.log(fails ? fails + " FAILED" : "the editor's worker agrees with the sums"); process.exit(fails ? 1 : 0);
})().catch(e => { console.log("FAIL", e.stack || e); process.exit(1); });
