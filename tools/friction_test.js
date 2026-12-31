"use strict";
// node tools/friction_test.js: viewer/friction.js, how hard parts press on each other where they rub, against sums worked out by hand; and the "rubs" of every product (products/README.md): that each names
// a rule there is, or none, that its pieces are there, and that the legend's end (friction_max_n) is the most there can be. Exit 1 when something is off. The forces that Stress finds with its finite
// elements need the models and a browser: tools/site_test.js, "friction", holds these sums to those.
const fs = require("fs"), path = require("path"), root = path.join(__dirname, "..");
const read = f => fs.readFileSync(path.join(root, "viewer", f), "utf8"), any = new Proxy(function () {}, { get: (_, k) => k === Symbol.toPrimitive ? () => 0 : any, set: () => true, apply: () => any, construct: () => any });
// The scripts as the page has them, one scope for all: what they ask of the page while they load is answered by a thing that is anything
const { drawerPress, pressOf, pressNow, upright, touchSums, loadOf, frictionMost, rubGrams, layerGrams, expandCal, partsData, use } = new Function("$", "document", "addEventListener", "Card", "Pieces", "ResizeObserver", "Site", "gl", "icon", "esc", "press", "matchMedia", "canvas", "PHONE", `
  const LOOK = {}, HEAT = ["#2F9E6C"], hex = () => [0, 0, 0], drawersOf = c => c.drawers || [[0, 0, 0]], stopsOf = c => c.stops; let set;
  ${["config.js", "stress.js", "friction.js"].map(read).join("\n").replace(/"use strict";/g, "")}
  return { drawerPress, pressOf, pressNow, upright, touchSums, loadOf, frictionMost, rubGrams, layerGrams, expandCal, partsData, use: s => set = s };`)(() => any, any, () => {}, any, any, any, any, null, () => "", s => s, () => {}, () => any, any, "");
let bad = 0;
const ok = (what, good, more = "") => { if (!good) bad++; if (!good || !more.quiet) console.log(`${good ? "ok  " : "FAIL"} ${what}${more && !more.quiet ? ": " + more : ""}`); };
const near = (what, got, want, by = 0.005) => ok(what, Math.abs(got - want) <= by, `${(+got).toFixed(3)}, by hand ${want.toFixed(3)}`), sum = list => list.reduce((a, b) => a + b, 0);

// ------------------------------------------------------------------ a drawer on its runners
// 1000 g, their middle 90 mm behind the frame's front, on runners of 31.6 g, theirs 92.46 mm behind it (all four figures for both sides together). W = 1000 x 0.00981 = 9.81 N; the runners 0.310 N.
// The rail is 10.8 to 170 mm, the runner 12.7 to 171, the channel begins at 12; a runner goes half as far as its drawer. Upwards is +, y is mm behind the frame's front.
use({ accessories: { assumed: { plastic: 0.3 }, sums: { runners_go: 92, loads: { runners: [31.6, 92.46, 20.25] } } } });
const c = { drawers: [[0, 0, 0]], stops: [128, 184], front: "knob", loads: { knob: [150, 40, 14], pull: [110, 50, 13] }, rounds_z: 20, round_g: 16, holes: [[10, 33], [20, 33], [10, 98], [20, 163]] };
const HAND = {
  // Shut: rail on runner from 12.7 to 170, its weight over that: two halves, their middles at 52.025 and 130.675, 78.65 apart. Rear 9.81 x (90 - 52.025) / 78.65 = 4.737, front 9.81 - 4.737 = 5.073.
  // Runner in channel from 12.7 to 171: middles 52.275 and 131.425, 79.15 apart. Rear (5.073 x (52.025 - 52.275) + 4.737 x (130.675 - 52.275) + 0.310 x (92.46 - 52.275)) / 79.15 = 4.833, front 10.120 - 4.833 = 5.287
  0: { rail: [5.073, 4.737], channel: [5.287, 4.833] },
  // 128 out: the runner is 64 out. Rail on runner from -51.3 to 42, the weight at -38. By halves the rear one would be 9.81 x (-38 + 27.975) / 46.65 = -2.1: it would have to pull. So the ends bear, 10 mm of each,
  // their middles at -46.3 and 37, 83.3 apart: rear 9.81 x (-38 + 46.3) / 83.3 = 0.977, front 8.833: both still up.
  // Runner in channel from 12 to 107: the ends, at 17 and 102, 85 apart: rear (8.833 x (-46.3 - 17) + 0.977 x (37 - 17) + 0.310 x (28.46 - 17)) / 85 = -6.306, front 10.120 + 6.306 = 16.426
  128: { rail: [8.833, 0.977], channel: [16.426, -6.306] },
  // 184 out: the runner is 92 out. Rail on runner from -79.3 to -14, the weight at -94, in front of all of that. The ends, at -74.3 and -19, 55.3 apart: rear 9.81 x (-94 + 74.3) / 55.3 = -3.495: held down; front 13.305.
  // Runner in channel from 12 to 79: the ends, at 17 and 74, 57 apart: rear (13.305 x (-74.3 - 17) - 3.495 x (-19 - 17) + 0.310 x (0.46 - 17)) / 57 = -19.193, front 10.120 + 19.193 = 29.313
  184: { rail: [13.305, -3.495], channel: [29.313, -19.193] },
};
const W = 9.81, own = 0.31, moment = (at, load) => sum(at.map(h => h.up * (h.on[0] + h.on[1]) / 2)) - sum(load.map(([n, y]) => n * y));
for (const [mm, by] of Object.entries(HAND)) {
  const out = +mm, go = out / 2, P = drawerPress(c, out, 1000, 90, 0), { rail, channel } = P.at;
  for (const [k, at] of [["rail", rail], ["channel", channel]]) at.forEach((h, i) => { near(`${mm} mm out, the ${k}'s ${i ? "rear" : "front"}, N upwards`, h.up, by[k][i]); near(`  and how hard it presses`, P[k][i], Math.abs(by[k][i])); });
  near(`${mm} mm out, the runners bear the drawer`, sum(rail.map(h => h.up)), W, 1e-6); near("  the channels bear both", sum(channel.map(h => h.up)), W + own, 0.001);
  near("  nothing turns the drawer, N mm", moment(rail, [[W, 90 - out]]), 0, 1e-6); near("  nor its runners", moment(channel, [...rail.map(h => [h.up, (h.on[0] + h.on[1]) / 2]), [N(31.6), 92.46 - go]]), 0, 1e-6);
  // A pull of 1 mm moves the runner half of that in the frame and the drawer the other half on the runner: so a hand feels half of each joint's 0.3 x press
  near("  what a hand feels, N", P.drag, 0.3 * (sum(P.rail) + sum(P.channel)) / 2, 1e-6);
}
function N(g) { return g * 9.81e-3; }
const full = drawerPress(c, 184, 1000, 90, 0), first = drawerPress(c, 128, 1000, 90, 0), times = list => sum(list) / W;
// The plan expected 1.5 and 4 times the weight at 184 mm. That is for edges as sharp as knives: 1 + 2 x (94 - 79.3) / 65.3 = 1.45, and over 12 to 79 mm 4.2. An edge bears on some length: with Stress's 10 mm it is 1.7 and 4.9
near("184 mm out, the rails press so many times its weight", times(full.rail), 1.712, 0.002); near("and the channels", times(full.channel), 4.944, 0.002);
ok("the further out, the harder to move", drawerPress(c, 0, 1000, 90, 0).drag < first.drag && first.drag < full.drag, [0, 128, 184].map(mm => drawerPress(c, mm, 1000, 90, 0).drag.toFixed(2)).join(" < ") + " N");
near("shut, a hand feels about 0.3 of its weight, N", drawerPress(c, 0, 1000, 90, 0).drag, 0.3 * (W + own / 2), 0.001);
// Drawn out faster and faster, 2 m/s2, its weight 20 mm high and the rail at 20.25: hardly any lever. 100 mm over the rail the same acts as if the weight were 2 / 9.81 x 100 = 20.387 mm further back
{ const high = { ...c, loads: { knob: [1000, 90, 120.25] }, holes: [] }, a = drawerPress(high, 184, 1000, 90, 2), b = drawerPress(high, 184, 1000, 90 + 20.387, 0); near("drawn out ever faster, its rear is pressed on, N", a.rail[0], b.rail[0], 0.001); }

// What is in it: nothing, one round, all of them. 4 rounds of 16 g at 33, 33, 98 and 163 mm: all (150 x 40 + 16 x 327) / 214 = 52.486 mm; one, at the front, (150 x 40 + 16 x 33) / 166 = 39.325
{ const e = loadOf(c, 0), one = loadOf(c, 1), all = loadOf(c, 4); near("empty, g", e.g, 150); near("  its middle, mm", e.y, 40); near("one round, g", one.g, 166); near("  its middle, mm", one.y, 39.325); near("full, g", all.g, 214); near("  its middle, mm", all.y, 52.486); }
for (const n of [0, 1, 4]) for (const out of [0, 1, 92, 127.9, 128, 183.9, 184, 200, -3, NaN]) { const { g, y } = loadOf(c, n), P = drawerPress(c, out, g, y, 0), all = [...P.rail, ...P.channel, P.drag]; ok(`${n} rounds, ${out} mm out: ${all}`, all.every(v => Number.isFinite(v) && v >= 0), { quiet: true }); }
for (const g of [0, NaN, undefined]) { const P = drawerPress(c, 184, g, g, g), all = [...P.rail, ...P.channel, P.drag]; ok(`a drawer of ${g} g: ${all}`, all.every(v => Number.isFinite(v) && v >= 0), { quiet: true }); }
ok("no rounds, one round and all of them, anywhere on its way: every figure is finite, and none below 0", !bad);

// ------------------------------------------------------------------ in motion, as Try it has it
// felt: what the drawer's rails feel of it, m/s2 in the frame's axes: up, side and lean (forward is below 0): 9.81, 0 and 0 while it stands; out: the drawer's own, with the lean; turn: a hand's pull x how high over the rail it has it, N mm
{ const F = { up: 9.81, side: 0, lean: 0, out: 0, turn: 0 }, at = (felt, out = 184, rounds = 4) => pressNow({ c, out, rounds, felt }), still = pressNow({ c, out: 184, rounds: 4 }), { g, y } = loadOf(c, 4), sin = Math.sin(5 * Math.PI / 180), cos = Math.cos(5 * Math.PI / 180);
  near("nothing moves: as standing still, N", at(F).drag, still.drag, 1e-9);
  near("lifted ever faster, 0.5 g: half as much again on each rail, N", at({ ...F, up: 1.5 * 9.81 }).rail[0], 1.5 * still.rail[0], 1e-9);
  // A hand draws at it with 6 N, 40 mm over the rail: 240 N mm. That is its weight, 214 g x 9.81e-3 = 2.099 N, 114.3 mm further out
  near("drawn at 40 mm over the rail with 6 N, its front presses as if its weight were 114 mm further out, N", at({ ...F, turn: 240 }).rail[0], drawerPress(c, 184, g, y - 240 / 2.09934, 0).rail[0], 1e-6); ok("  so it goes harder than drawn at the rail", at({ ...F, turn: 240 }).drag > still.drag);
  // The frame leans 5 degrees forward: its weight presses with cos 5 on the rails, and as if it lay tan 5 x (how high it is over them) further out. All of it at 120.25, 100 over the rail: 8.749 mm
  { const high = { ...c, loads: { knob: [1000, 90, 120.25] }, holes: [] }, P = pressNow({ c: high, out: 128, rounds: 0, felt: { up: 9.81 * cos, side: 0, lean: -9.81 * sin, out: -9.81 * sin, turn: 0 } }); near("leaned 5 degrees forward, N", P.rail[0], cos * drawerPress(high, 128, 1000, 90 - 8.749, 0).rail[0], 1e-3); }
  for (const [what, felt] of [["on its side", { ...F, up: 0, side: 9.81 }], ["falling", { ...F, up: 0.01 }], ["upside down", { ...F, up: -9.81 }], ["leaned 15 degrees forward", { ...F, up: 9.476, lean: -2.539, out: -2.539 }], ["leaned 15 degrees to the side", { ...F, up: 9.476, side: 2.539 }]]) ok(`${what}: nobody knows, and no number is made up`, !upright(felt) && at(felt) === null && ["rail", "rail-over", "channel", "channel-over"].every(q => pressOf(q, { c, out: 184, rounds: 4, felt, rub: {} }) === null));
  let odd = 0; for (const rounds of [0, 1, 4]) for (const out of [0, 1, 128, 184, 200, NaN]) for (const up of [3, 9.81, 40]) for (const o of [-60, 0, 60]) for (const turn of [-4e3, 0, 4e3]) { const P = at({ up, side: 0, lean: 0, out: o, turn }, out, rounds), all = P && [...P.rail, ...P.channel, P.drag]; if (!all || !all.every(v => Number.isFinite(v) && v >= 0)) odd++; } ok("no rounds, one or all, jerked, lifted and drawn at anywhere on its way: finite, and never below 0", !odd, odd ? `${odd} aren't` : ""); }
// Touches: all the places where the same two touch are one drag, over a tenth of a second
{ const row = (key, n) => ({ key, n, p: [0, 0, 0] }), a = touchSums(null, [row("can,table", 1), row("can,table", 3), row("b", 2)], 5); near("the first look: all the two press with, N", a.sums.get("can,table"), 4);
  const b = touchSums(a, [row("can,table", 14)], 5.02); near("0.02 s later 14 N: a fifth of the way there", b.sums.get("can,table"), 6); near("  and what no longer touches is on its way to nothing", b.sums.get("b"), 1.6); near("  0.1 s later it is there", touchSums(a, [row("can,table", 14)], 5.1).sums.get("can,table"), 14);
  near("paused, it stays", touchSums(b, [row("can,table", 14)], 5.02).sums.get("can,table"), 6); near("put back to the start, it is new", touchSums(b, [row("can,table", 2)], 0).sums.get("can,table"), 2); }

// ------------------------------------------------------------------ the rules
{ const at = out => rule => pressOf(rule, { c, out, rounds: 4, rub: {} }), P = out => { const { g, y } = loadOf(c, 4); return drawerPress(c, out, g, y, 0); };
  near("a rail on one side, shut: half of what both press, N", at(0)("rail"), sum(P(0).rail) / 2, 1e-6); near("  its upper side isn't pressed", at(0)("rail-over"), 0); near("184 mm out the lower side takes the front", at(184)("rail"), P(184).rail[0] / 2, 1e-6); near("  and the upper one the rear", at(184)("rail-over"), P(184).rail[1] / 2, 1e-6);
  near("so do the channel's lips, below", at(184)("channel"), P(184).channel[0] / 2, 1e-6); near("  and above", at(184)("channel-over"), P(184).channel[1] / 2, 1e-6); }
near("what stands on it, 1500 g, N", pressOf("above", { above: 1500 }), 14.715); near("  and with 80 and 20 g between", pressOf("under", { above: 1500, grams: { a: 80, b: 20, c: 7 }, rub: { of: ["a", "b"] } }), 15.696);
near("what rests in a bearing: 200 and 50 g, leaning, 0.66 of it, N", pressOf("rests", { grams: { a: 200, b: 50, other: 9 }, rub: { of: ["a", "b", "gone"], share: 0.66 } }), 1.619); near("loose, standing still, N", pressOf("loose", {}), 0);
{ const rub = { n: 4.8, turned: [0.9, 58] }; near("a lid's lug on its click, 10 degrees from shut, N", pressOf("click", { turned: 10, rub }), 4.8); near("  shut: it is past it", pressOf("click", { rub }), 0); near("  and far open", pressOf("click", { turned: 70, rub }), 0); }
// A stackable tray of 100 g with two pairs of columns of 1.4 g, a cassette of 8 g with its lid, 1.5 g, and 6.7 g of silica: 119 g; with 2 rounds of 12 g, 143 g
{ const t = { mass_g: { insert: 100 }, round_g: 12, supports: { silica_g_per_layer: 6.7, mass_g_petg: { "centre-cassette": 8, "centre-cassette-lid": 1.5, "rail-columns": 1.4 } } }, own = rubGrams(t); near("a layer of a stack, g", layerGrams(own, t, 0), 119); near("  with 2 rounds", layerGrams(own, t, 2), 143); near("  its cassette with the silica", own["centre-cassette"], 14.7); }
ok("a force that nobody knows stays one", pressOf(null, {}) === null && pressOf(undefined, {}) === null);

// ------------------------------------------------------------------ the products' rubs
for (const p of JSON.parse(fs.readFileSync(path.join(root, "products.json"))).products) {
  const cfg = JSON.parse(fs.readFileSync(path.join(root, p.path, "config.json"))), raw = Object.values(cfg.versions)[0]; let many = 0, most = 0; use({ ...raw });
  for (const packed of raw.calibers) for (const variant of ["insert", ...Object.keys(packed.variant_fields || {})]) for (const front of Object.keys(raw.fronts || { "": 1 })) {
    const e = expandCal(packed, raw.templates, variant), at = [p.id, e.id, variant, front].filter(Boolean).join(" "), rubs = (e.rubs || []).filter(r => (!r.front || r.front === front) && (!r.variants || r.variants.includes(variant))), ids = new Set([...partsData(cfg, { ...raw }, e, variant, front || undefined).map(r => r.id), "rounds"]);
    const zones = new Map(), q = v => ok(v[0], v[1], { quiet: true });
    for (const r of rubs) {
      many++; q([`${at}: ${r.id} has a name, two pieces, a coefficient, or no force either`, r.name && r.a && r.b && r.mu === null ? r.press === null : r.mu > 0 && r.mu < 1.5]); q([`${at}: ${r.id}: ${r.a} and ${r.b} are there`, ids.has(r.a) && ids.has(r.b)]);
      let rule = true; try { pressOf(r.press, { c: { ...e, front }, out: 0, rounds: 0, above: 0, grams: {}, rub: r }); } catch { rule = false; } q([`${at}: ${r.id}: there is a rule "${r.press}"`, rule && (r.press === null || typeof r.press === "string")]);
      for (const z of r.zones) { q([`${at}: ${r.id}: a zone is a box on one of the two`, /^[ab]$/.test(z.on) && z.at.length === 2 && z.at.flat().every(Number.isFinite) && z.at[0].every((v, i) => v < z.at[1][i])]); const k = [r[z.on], z.nth, z.drawer].join(" "), n = /^(rail|channel)/.test(r.press || "") ? 0 : 1; zones.set(k, (zones.get(k) || 0) + n); }
      q([`${at}: ${r.id} has a zone`, r.zones.length > 0]);
    }
    for (const [k, n] of zones) q([`${at}: ${k} has ${n} zones of one place, and 8 are drawn, 4 of them for its runners`, n <= (/^cartridge-slider/.test(at) ? 4 : 8)]);
    if (rubs.length) most = Math.max(most, frictionMost({ ...e, front }, rubs, variant));
  }
  if (!many) { ok(`${p.id}: no rubs, no legend`, !raw.friction_max_n); continue; }
  ok(`${p.id}: the legend ends where the most drag there can be does`, raw.friction_max_n >= most && raw.friction_max_n <= Math.max(1.25 * most, most + 1), `${raw.friction_max_n} N, the most is ${most.toFixed(2)}`);
}
console.log(bad ? `${bad} off` : "the friction sums agree with those by hand");
process.exit(bad ? 1 : 0);
