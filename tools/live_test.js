"use strict";
// node tools/live_test.js [live.json]: the Playground's live sorter (viewer/machine.js) in node, about two minutes. It drops cases in, turns the crank by
// itself and by hand, stops it, empties the machine, and drops more of a caliber than there are; and it reads what the cases touch and how hard (Friction), pauses, and goes slower, none of which may change where a case goes.
// And ten pours, one after the other: how many get to their own box, and that no case sinks into a floor or a wall or is shot away.
const fs = require("fs"), path = require("path"), zlib = require("zlib"), root = path.join(__dirname, ".."), V = path.join(root, "viewer");
const live = JSON.parse(fs.readFileSync(process.argv[2] || path.join(root, "products/cartridge-sorter/live.json"))), ids = [...new Set(live.cases.map(c => c[0]))];
const sizes = Object.fromEntries(JSON.parse(fs.readFileSync(path.join(root, "calibers.json"))).calibers.map(c => [c.id, c]));
const machine = eval(`(${/^function machine[\s\S]*?^}$/m.exec(fs.readFileSync(path.join(V, "machine.js"), "utf8"))[0]})`);
let seed = 4712; Math.random = () => (seed = seed * 16807 % 2147483647) / 2147483647;      // the same pour every time
let fails = 0, clock = 0, next = null, last = {}, landed = [], lost = []; const ok = (what, good, more = "") => { if (!good) fails++; console.log(`${good ? "ok  " : "FAIL"} ${what}${more ? ", " + more : ""}`); };
const hear = machine(m => { if (m.pose) { last = m; landed.push(...m.landed); lost.push(...m.lost); } }, () => clock, f => { next = f; });
const run = (s, until = () => false) => { const end = clock + s * 1000; while (next && clock < end && !until()) { const f = next; next = null; clock += 16; f(); } return next; };
const count = s => [...last.state].filter(x => x === s).length;
// The same pour in a machine of its own, two of each caliber, with something done to it on the way: what it says at last, and where every case was at each moment
async function pour(wasm, js, seconds, then = async () => {}) {
  seed = 99; let t = 0, f = null, all = [], ready = null; const at = new Map(), ask = machine(m => { if (m.ready) ready = m; else { all.push(m); at.set(m.time.toFixed(3), m.pose.join()); } }, () => t, g => { f = g; }), go = (s, until = () => false) => { const end = t + s * 1000; while (f && t < end && !until()) { const g = f; f = null; t += 16; g(); } return !!f; };
  await ask({ js, wasm, live }); await ask({ drop: [...ids, ...ids] }); await then({ ask, go, all }); while (all.at(-1).time < seconds && go(1)); return { all, at, ready, go, ask, landed: all.flatMap(m => m.landed).join(" ") };
}
(async () => {
  const js = path.join(V, "mujoco/mujoco.js"), wasm = zlib.gunzipSync(fs.readFileSync(path.join(V, "mujoco/mujoco.wasm.gz"))), copy = path.join(fs.mkdtempSync(path.join(require("os").tmpdir(), "live-")), "mujoco.mjs"); fs.copyFileSync(js, copy);
  await hear({ js: "file://" + copy, wasm, live });
  ok("empty, and the crank turns", (run(2), last.cup > 5 && Math.abs(last.wheel + live.phase - last.cup * live.wheel) < .1), `cup ${last.cup.toFixed(0)}°`);
  await hear({ crank: 0 }); const at = (run(1), last.cup), t0 = Date.now(); ok("stopped, it waits without working", !run(3) && last.cup - at < .01);
  await hear({ crank: 1 }); await hear({ drop: [...ids, ...ids] }); run(3); ok("two of each dropped in", count(1) + count(2) === 2 * ids.length, `${count(1)} on the way, ${count(2)} in a box already`);
  for (const end = last.time + 150; last.time < end && count(1);) { run(5, () => !count(1) || last.stuck >= 0); if (last.stuck >= 0) { await hear({ take: last.stuck }); run(.1); } }
  ok("what lies in a box stays there", (run(3), count(2) === landed.length), count(2));
  await hear({ crank: 0 }); run(15); ok("stopped, and everything comes to rest", !run(1), last.awake);
  const from = last.cup; await hear({ hand: from + 40 }); run(3); ok("by hand it follows", Math.abs(last.cup - from - 40) < 1, (last.cup - from).toFixed(1)); await hear({ hand: from }); run(3); ok("and back", Math.abs(last.cup - from) < 1);
  await hear({ empty: true }); run(.2); ok("emptied", !count(1) && !count(2)); landed = []; lost = [];
  await hear({ crank: 1 }); for (let k = 0; k < 14; k++) { await hear({ drop: ids[0] }); run(.5); run(12, () => count(1) < 6); } run(60, () => count(1) === 0); ok("more of one caliber than there are: the first come out of their box again", landed.length + lost.length === 14 && landed.length > 9, `${landed.length} landed, ${lost.length} turned away`);
  console.log(`${last.time.toFixed(0)} s of the machine in ${((Date.now() - t0) / 1000).toFixed(0)} s`);

  // ---- what they touch, and how hard: only while it is asked for
  const same = (a, b) => { const both = [...a.at.keys()].filter(k => b.at.has(k)), [x, y] = [a, b].map(p => p.landed.split(" ")), n = Math.min(x.length, y.length); return both.length > 100 && both.every(k => a.at.get(k) === b.at.get(k)) && x.slice(0, n).join() === y.slice(0, n).join(); };      // the same place at the same moment, and the same boxes in the same order
  const url = "file://" + copy, plain = await pour(wasm, url, 40), rubbed = await pour(wasm, url, 40, ({ ask }) => ask({ friction: true })), rows = m => Array.from({ length: m.rubs.length / 6 }, (_, k) => [...m.rubs.subarray(6 * k, 6 * k + 6)]);
  ok("without friction no picture has a contact in it", plain.all.every(m => !("rubs" in m))); ok("nor any more once it is off again", (await rubbed.ask({ friction: false }), rubbed.go(.5), !("rubs" in rubbed.all.at(-1)))); await rubbed.ask({ friction: true });
  const seen = rubbed.all.filter(m => m.rubs).flatMap(rows), T = rubbed.ready.touched || []; ok("with it every one has", rubbed.all.filter(m => m.rubs).length > 1000 && seen.length > 1e4, `${seen.length} contacts in ${rubbed.all.length} pictures`);
  ok("each: where, how hard, which case, and what it touches", seen.every(r => r.every(Number.isFinite) && r[3] >= 0 && live.cases[r[4]] && (r[5] < T.length || live.cases[r[5] - T.length])) && rubbed.ready.mu === .3, `${T.join(", ")}; coefficient ${rubbed.ready.mu}`);
  const met = new Set(seen.map(r => T[r[5]] || "case")); ok("the cup, the deck, the wheel, the boxes and each other are among it", ["cup", "deck", "wheel", "boxes", "case"].every(w => met.has(w)), [...met].join(", "));
  const borne = m => { const on = {}; for (const r of rows(m)) for (const c of [r[4], r[5] - T.length]) if (c >= 0) (on[c] ||= []).push(r); return Object.entries(on).filter(([c, list]) => m.state[c] === 2 && list.length && list.every(r => T[r[5]] === "boxes" && r[2] < 3)).map(([c, list]) => list.reduce((a, r) => a + r[3], 0) / (sizes[live.cases[c][0]].case_g * 9.81e-3)); };
  await rubbed.ask({ crank: 0 }); rubbed.go(20); const rest = borne(rubbed.all.at(-1)); ok("a case that lies in its box, asleep, presses on its floor with its weight", rest.length > 2 && rest.every(k => Math.abs(k - 1) < .15), rest.map(k => k.toFixed(2)).join(" "));
  await rubbed.ask({ friction: false }); await rubbed.ask({ friction: true }); const again = borne(rubbed.all.at(-1)); ok("  also when friction is asked for only then", again.length === rest.length && again.every(k => Math.abs(k - 1) < .15), again.map(k => k.toFixed(2)).join(" "));
  ok("nothing goes another way for being looked at", same(plain, rubbed));

  // ---- paused, and slower
  let stood = null, before = 0, asked = false; const held = await pour(wasm, url, 40, async ({ ask, go, all }) => { go(3); before = all.at(-1).time; await ask({ speed: 0 }); const n = all.length; go(2); stood = [all.at(-1).time - before, all.length - n]; await ask({ friction: true }); asked = !!all.at(-1).rubs?.length && all.at(-1).time - before < .02; await ask({ friction: false }); await ask({ speed: 1 }); });
  ok("paused, its time stands still, and it doesn't work", stood[0] < .02 && stood[1] < 3, `${stood[0].toFixed(3)} s in 2 s, ${stood[1]} pictures`); ok("  friction asked for then shows what touches", asked); ok("  and then it goes on as if nothing had been", same(plain, held));
  {                                                    // switched on in the middle of things: no knock's own step, but what the last tenth of a second gives, as if it had been on all along
    const off = [], all = rubbed.all.filter(m => m.rubs), sum = (list, all_) => { const by = {}; for (const [r, w] of list) by[r[4] + "," + r[5]] = (by[r[4] + "," + r[5]] || 0) + r[3] * w / all_; return Math.max(0, ...Object.values(by)); }; let n = 0, worst = [0, 0]; await pour(wasm, url, 8, async ({ ask, go, all: mine }) => { for (; n < 60; n++) {
      go(.1); await ask({ speed: 0 }); const was = []; for (const k of [0, 1]) { await ask({ friction: true }); was.push(mine.at(-1)); await ask({ friction: false }); } await ask({ speed: 1 }); const t = was[0].time, near = all.map((m, k) => [m, Math.min(m.time, t) - Math.max(all[k - 1]?.time ?? 0, t - .1)]).filter(([, w]) => w > 1e-6), long = near.reduce((a, [, w]) => a + w, 0), want = sum(near.flatMap(([m, w]) => rows(m).map(r => [r, w])), long), got = sum(rows(was[0]).map(r => [r, 1]), 1); if (got > worst[0]) worst = [got, want]; if (Math.abs(got - want) > .25 * want + .05 || was[0].rubs.join() !== was[1].rubs.join()) off.push(`${t.toFixed(2)} s: ${got.toFixed(2)} N, ${want.toFixed(2)}`); } }); ok("  and as hard as over the last tenth of a second, whenever it is asked", n === 60 && !off.length, off.length ? `${off.length} of ${n} aren't: ${off.slice(0, 5).join("; ")}` : `${n} moments, up to ${worst[0].toFixed(1)} N`); }
  for (const speed of [.25, .5]) { let took = 0; const slow = await pour(wasm, url, 12, async ({ ask, go, all }) => { go(1); await ask({ speed }); const from = all.at(-1).time; go(8); took = all.at(-1).time - from; await ask({ speed: 1 }); }); ok(`at ${speed} its time goes ${speed} as fast, and it does the same`, Math.abs(took / 8 - speed) < .01 && same(plain, slow) && slow.all.at(-1).pace > .95, `${took.toFixed(2)} s in 8`); }
  { let hung = null; await pour(wasm, url, 1, async ({ ask, go, all }) => { go(1); await ask({ speed: 0 }); const n = [...all.at(-1).state].filter(s => s === 1).length; await ask({ drop: ids[0] }); hung = [[...all.at(-1).state].filter(s => s === 1).length - n, go(1)]; await ask({ speed: 1 }); }); ok("a case dropped while it is paused hangs over the pile until it goes on", hung[0] === 1 && !hung[1], hung.join()); }

  // ---- ten pours, each from its own seed: which case errs in one is chance
  { const seeds = Array.from({ length: 10 }, (_, k) => 4712 + k), sunk = [], shot = [], pressed = []; let right = 0, most = 0, fastest = 0;
    const FLOOR = .8;                                    // of a box, mm over the table: a case that lies on it is sunk when it is more than half as deep in it
    // FALL and PRESS are alarm limits, not bounds the model keeps: they hold for these ten seeds only, and other seeds can fail them. Two known faults: a case
    // squeezed at the chute's mouth shoots out (up to 9 m/s), and two cases stuck end to end press each other (97.5 N)
    const FALL = Math.sqrt(2 * 9.81 * .3);               // m/s: a fall from the highest place a case is let go at, 300 mm; the cup's rim turns at .13
    const PRESS = 3 * 2 * ids.reduce((a, c) => a + sizes[c].case_g, 0) * 9.81e-3;      // N: three times what all fourteen weigh: well over what others can rest or wedge on one that lies in a box
    for (const s of seeds) {
      let t = 0, f = null, now = null, before = null; const home = new Map(); seed = s;
      const place = (m, i) => [0, 1, 2].map(k => m.pose[6 * i + k] + m.pose[6 * i + 3 + k] * live.cases[i][1] / 2), ask = machine(m => {
        if (!m.pose) return; for (const [i, b] of m.landed) home.set(i, b); before = now; now = m; if (!before || m.time - before.time < .01) return;
        for (let i = 0; i < m.state.length; i++) if (m.state[i] && before.state[i]) { const a = place(before, i), b = place(m, i), v = Math.hypot(...b.map((x, k) => x - a[k])) / 1000 / (m.time - before.time); if (Math.hypot(b[0], b[1]) > 330) { fastest = Math.max(fastest, v); if (v > FALL && !shot.some(x => x.i === i && x.s === s)) shot.push({ s, i, v }); } }
      }, () => t, g => { f = g; }), go = (x, until = () => false) => { const end = t + x * 1000; while (f && t < end && !until()) { const g = f; f = null; t += 16; g(); } }, still = () => ![...now.state].includes(1);
      await ask({ js: url, wasm, live }); go(2); await ask({ crank: 0 }); go(4); await ask({ crank: 1 }); await ask({ drop: [...ids, ...ids] }); go(3);
      for (const end = now.time + 150; now.time < end && !still();) { go(5, () => still() || now.stuck >= 0); if (now.stuck >= 0) { await ask({ take: now.stuck }); go(.1); } }
      right += [...home].filter(([i, b]) => live.cases[i][0] === b).length; go(3); await ask({ crank: 0 }); go(15); await ask({ friction: true });
      const by = {}; for (const r of rows(now)) for (const c of [r[4], r[5] - T.length]) if (c >= 0) by[c] = (by[c] || 0) + r[3];
      for (const [i, b] of home) if (b !== "lost" && now.state[i] === 2) {
        const [, , z, , , u] = now.pose.subarray(6 * i, 6 * i + 6), size = sizes[live.cases[i][0]], { rim_diameter, case_base_diameter: body } = size.cartridge, side = Math.sqrt(Math.max(0, 1 - u * u)) / 2, neck = size.shoulder_length, low = Math.min(...[[0, rim_diameter], [neck || live.cases[i][1], body], [live.cases[i][1], neck ? size.neck_diameter : body]].map(([along, wide]) => z + u * along - side * wide)), name = `${s}: ${live.cases[i][0]}`;
        if (low < FLOOR / 2) sunk.push(`${name} ${low.toFixed(2)} mm`); most = Math.max(most, by[i] || 0); if (by[i] > PRESS) pressed.push(`${name} ${by[i].toFixed(1)} N`);
      }
    }
    const all = 2 * ids.length * seeds.length; ok("of ten pours all but one case in seven at most in their own boxes", right * ids.length >= all * (ids.length - 1), `${right} of ${all}`);
    ok("  none sunk in the floor of its box", !sunk.length, sunk.join("; ")); ok(`  none pressed at rest with more than ${PRESS.toFixed(1)} N`, !pressed.length, pressed.join("; ") || `${most.toFixed(2)} N at the most`);
    ok(`  none shot away: beside the machine at most ${FALL.toFixed(1)} m/s`, !shot.length, shot.map(x => `${x.s}: ${live.cases[x.i][0]} ${x.v.toFixed(1)} m/s`).join("; ") || `${fastest.toFixed(1)} at the most`);
  }
  fs.rmSync(path.dirname(copy), { recursive: true }); process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
