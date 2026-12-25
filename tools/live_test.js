"use strict";
// node tools/live_test.js [live.json]: the Playground's live sorter (viewer/machine.js) in node, about 20 seconds. It drops cases in, turns the crank by
// itself and by hand, stops it, empties the machine, and drops more of a caliber than there are.
const fs = require("fs"), path = require("path"), zlib = require("zlib"), root = path.join(__dirname, ".."), V = path.join(root, "viewer");
const live = JSON.parse(fs.readFileSync(process.argv[2] || path.join(root, "products/cartridge-sorter/live.json"))), ids = [...new Set(live.cases.map(c => c[0]))];
const machine = eval(`(${/^function machine[\s\S]*?^}$/m.exec(fs.readFileSync(path.join(V, "machine.js"), "utf8"))[0]})`);
let seed = 4712; Math.random = () => (seed = seed * 16807 % 2147483647) / 2147483647;      // the same pour every time
let fails = 0, clock = 0, next = null, last = {}, landed = [], lost = []; const ok = (what, good, more = "") => { if (!good) fails++; console.log(`${good ? "ok  " : "FAIL"} ${what}${more ? ", " + more : ""}`); };
const hear = machine(m => { if (m.pose) { last = m; landed.push(...m.landed); lost.push(...m.lost); } }, () => clock, f => { next = f; });
const run = (s, until = () => false) => { const end = clock + s * 1000; while (next && clock < end && !until()) { const f = next; next = null; clock += 16; f(); } return next; };
const count = s => [...last.state].filter(x => x === s).length;
(async () => {
  const js = path.join(V, "mujoco/mujoco.js"), copy = path.join(fs.mkdtempSync(path.join(require("os").tmpdir(), "live-")), "mujoco.mjs"); fs.copyFileSync(js, copy);
  await hear({ js: "file://" + copy, wasm: zlib.gunzipSync(fs.readFileSync(path.join(V, "mujoco/mujoco.wasm.gz"))), live }); fs.rmSync(path.dirname(copy), { recursive: true });
  ok("empty, and the crank turns", (run(2), last.cup > 5 && Math.abs(last.wheel + live.phase - last.cup * live.wheel) < .1), `cup ${last.cup.toFixed(0)}°`);
  await hear({ crank: 0 }); const at = (run(1), last.cup), t0 = Date.now(); ok("stopped, it waits without working", !run(3) && last.cup - at < .01);
  await hear({ crank: 1 }); await hear({ drop: [...ids, ...ids] }); run(3); ok("two of each dropped in", count(1) + count(2) === 2 * ids.length, `${count(1)} on the way, ${count(2)} in a box already`);
  let taken = 0; for (const end = last.time + 150; last.time < end && count(1);) { run(5, () => !count(1) || last.stuck >= 0); if (last.stuck >= 0) { taken++; await hear({ take: last.stuck }); run(.1); } } const right = landed.filter(([i, b]) => live.cases[i][0] === b).length; ok("all but two at most in their own boxes", right >= 2 * ids.length - 2, `${right} of ${2 * ids.length} after ${last.time.toFixed(0)} s, the crank turned back ${last.backs} times, ${taken} taken out`);
  ok("what lies in a box stays there", (run(3), count(2) === landed.length), count(2));
  await hear({ crank: 0 }); run(15); ok("stopped, and everything comes to rest", !run(1), last.awake);
  const from = last.cup; await hear({ hand: from + 40 }); run(3); ok("by hand it follows", Math.abs(last.cup - from - 40) < 1, (last.cup - from).toFixed(1)); await hear({ hand: from }); run(3); ok("and back", Math.abs(last.cup - from) < 1);
  await hear({ empty: true }); run(.2); ok("emptied", !count(1) && !count(2)); landed = []; lost = [];
  await hear({ crank: 1 }); for (let k = 0; k < 14; k++) { await hear({ drop: ids[0] }); run(.5); run(12, () => count(1) < 6); } run(60, () => count(1) === 0); ok("more of one caliber than there are: the first come out of their box again", landed.length + lost.length === 14 && landed.length > 9, `${landed.length} landed, ${lost.length} turned away`);
  console.log(`${last.time.toFixed(0)} s of the machine in ${((Date.now() - t0) / 1000).toFixed(0)} s`); process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
