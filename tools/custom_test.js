"use strict";
// node tools/custom_test.js [part …]: the viewer's Custom size scripts, without a browser; all the parts without a name.
// - sums: viewer/fit.js for every caliber of calibers.json and a made-up eighth: what is read of a field, the counts against today's trays and a search of this test's own, every wall measured anew from the holes' outlines,
//   the least sizes its messages name, drawers that match, and the time it takes
const fs = require("fs"), path = require("path"), vm = require("vm"), root = path.join(__dirname, ".."), read = f => fs.readFileSync(path.join(root, f), "utf8");
vm.runInThisContext(read("viewer/config.js"), "config.js");      // as a page has it: its names are everybody's
const Fit = require("../viewer/fit.js");
let fails = 0;
const ok = (part, what, good, more = "") => { if (!good) fails++; console.log(`${good ? "ok  " : "FAIL"} ${part}: ${what}${more ? ", " + more : ""}`); };
const same = (part, what, got, want) => { const good = JSON.stringify(got) === JSON.stringify(want); ok(part, what, good, good ? "" : `got ${JSON.stringify(got)}, not ${JSON.stringify(want)}`); };
const none = (part, what, wrong) => ok(part, what, !wrong.length, wrong.length ? `${wrong.length} not: ${wrong.slice(0, 3).join("; ")}` : "");      // wrong: those it isn't true of

// ------------------------------------------------------------------ the calibers, and one that isn't in the table
const TABLE = JSON.parse(read("calibers.json")).calibers;
const EIGHTH = { id: "made-up", name: "Made-up", round_g: 20, clearance: { over_rim: 1, over_case: .7 }, cartridge: { rim_diameter: 14, overall_length: 65, case_base_diameter: 13.5 }, case_length: 50, neck_diameter: 9, bullet_diameter: 8.5 };
const ALL = [...TABLE, EIGHTH], T = Object.fromEntries(ALL.map(c => [c.id, c]));
const TODAY = (() => { const v = Object.values(JSON.parse(read("products/cartridge-inserts/config.json")).versions)[0]; return Object.fromEntries(v.calibers.map(c => [c.id, expandCal(c, v.templates, "insert").capacity])); })();
const at = (kind, raw, id = "9mm-luger") => Fit.plan(kind, Fit.read(kind, raw).input, T[id]);

// ------------------------------------------------------------------ this test's own measuring: holes as outlines, and how near they come
const WALL = 1.6, HAIR = 1e-6;
const corners = (hole, [x, y]) => [0, 1, 2, 3, 4, 5].map(i => { const a = (i * 60 + (hole.flats === "x" ? 30 : 0)) * Math.PI / 180, r = hole.across / Math.sqrt(3); return [x + r * Math.cos(a), y + r * Math.sin(a)]; });
const toEdge = ([x, y], [a, b], [c, d]) => { const k = Math.min(1, Math.max(0, ((x - a) * (c - a) + (y - b) * (d - b)) / ((c - a) ** 2 + (d - b) ** 2))); return Math.hypot(a + k * (c - a) - x, b + k * (d - b) - y); };
function between(hole, p, q) {                         // 0 where they overlap: no side of one has the other beyond it. Else a corner of one is nearest to an edge of the other
  const far = Math.hypot(p[0] - q[0], p[1] - q[1]); if (hole.shape === "round") return far - hole.across;
  if (![0, 1, 2].some(i => { const a = (i * 60 + (hole.flats === "x" ? 0 : 30)) * Math.PI / 180; return Math.abs((p[0] - q[0]) * Math.cos(a) + (p[1] - q[1]) * Math.sin(a)) >= hole.across; })) return 0;
  const P = corners(hole, p), Q = corners(hole, q); let least = Infinity;
  for (const [A, B] of [[P, Q], [Q, P]]) for (const a of A) for (let i = 0; i < 6; i++) least = Math.min(least, toEdge(a, B[i], B[(i + 1) % 6]));
  return least;
}
function toSides(hole, p, [x0, y0, x1, y1]) {
  const P = hole.shape === "round" ? [[p[0] - hole.across / 2, p[1] - hole.across / 2], [p[0] + hole.across / 2, p[1] + hole.across / 2]] : corners(hole, p);
  return Math.min(...P.flatMap(([x, y]) => [x - x0, y - y0, x1 - x, y1 - y]));
}
function leastWall(hole, holes, room, enough = -Infinity) {      // enough: below that it needs no more looking
  let least = Infinity; const near = hole.across * 2 / Math.sqrt(3) + 4, byX = [...holes].sort((a, b) => a[0] - b[0]);      // what is farther than near has a wall of more than 4
  byX.forEach((p, i) => { if (least < enough) return; least = Math.min(least, toSides(hole, p, room)); for (let j = i + 1; j < byX.length && byX[j][0] - p[0] < near; j++) if (Math.abs(byX[j][1] - p[1]) < near) least = Math.min(least, between(hole, p, byX[j])); });
  return least;
}
// The room a plan's holes have, from the measures in the brief and not from the plan's own
const roomOf = ({ kind, size: [w, d] }) => kind === "insert" ? [0, 0, w, d] : kind === "drawer" ? [9.6, 3, w - 9.6, d - 2.6] : [1.85, 1.85, w - 1.85, d - 1.85];
function wrongWith(plan, multiple = 1) {
  const { cal, holes, count, most, hole } = plan, wall = leastWall(hole, holes, roomOf(plan)), rim = cal.cartridge.rim_diameter, bad = [];
  if (count % multiple || count < 1 || holes.length !== count || count > most) bad.push(`${count} by ${multiple}, ${holes.length} holes, ${most} at most`);
  if (!(wall >= WALL - HAIR)) bad.push(`a wall of ${wall}`);
  if (hole.shape === "round") { const byX = [...holes].sort((a, b) => a[0] - b[0]); if (byX.some((p, i) => { for (let j = i + 1; j < byX.length && byX[j][0] - p[0] < rim + .7; j++) if (Math.hypot(byX[j][0] - p[0], byX[j][1] - p[1]) < rim + .7 - HAIR) return true; })) bad.push("rims too near"); }
  if (!plan.beds.length || ![...plan.size, ...plan.beds.flatMap(b => [b.w, b.d, b.h])].every(x => x > 0 && Number.isFinite(x))) bad.push("a size that is none");
  return bad.join(" and ");
}
// The most that fits, by trying: each pattern of up to 12 by 12, loose and tight in steps, each hole set down and each wall measured
function mostByTrying(hole, W, D) {
  let most = 0;
  for (const flats of ["x", "y"]) {
    const h = { ...hole, flats }, [w, d] = flats === "x" ? [W, D] : [D, W], ru = hole.across / 2, rv = hole.shape === "round" ? ru : hole.across / Math.sqrt(3), U = w - 2 * (ru + WALL), V = d - 2 * (rv + WALL); if (U < 0 || V < 0) continue;
    for (const kind of ["square", "equal", "alternating"]) for (let rows = 1; rows <= 12; rows++) for (let n = 1; n <= 12; n++) for (const wide of [1, .9, .8, .7]) for (const deep of [1, .9, .8, .7]) {
      const span = kind === "equal" && rows > 1 ? n - .5 : n - 1, p = span ? U / span * wide : 0, s = rows > 1 ? V / (rows - 1) * deep : 0, holes = [];
      for (let j = 0; j < rows; j++) { const k = kind === "alternating" && j % 2 ? n - 1 : n, aside = kind === "equal" && rows > 1 ? (j % 2 ? .25 : -.25) : 0; for (let i = 0; i < k; i++) { const u = w / 2 + (aside + i - (k - 1) / 2) * p, v = d / 2 + (j - (rows - 1) / 2) * s; holes.push(flats === "x" ? [u, v] : [v, u]); } }
      if (holes.length > most && holes.length * ru * ru * 3 < W * D && leastWall(h, holes, [0, 0, W, D], WALL - HAIR) >= WALL - HAIR) most = holes.length;
    }
  }
  return most;
}

// Pocket holders of so many, by trying: rows and the steps between them in steps of half a mm, the last row in the middle, each wall measured. {flat: the least depth, size(d): the least area of those no deeper than d}
function pocketsByTrying(hole, count) {
  const found = [], least = hole.across + WALL, skin = 2 * (1.85 + WALL) + hole.across;
  for (const way of [0, 1]) for (const kind of ["square", "equal", "alternating"]) for (let rows = 1; rows <= count; rows++) for (let n = Math.ceil(count / rows); n <= count; n++) {
    const lengths = Array.from({ length: rows }, (_, j) => kind === "alternating" && j % 2 ? n - 1 : n), over = lengths.reduce((a, b) => a + b, 0) - count; if (over < 0) continue; if (over >= lengths[rows - 1]) break;
    lengths[rows - 1] -= over; const pulled = kind === "square" || rows === 1 ? 0 : least;      // in line there is nothing to gain from pulling
    for (let p = least + HAIR; p <= least + pulled + HAIR; p += .5) for (let s = rows > 1 ? 0 : least; s <= least + .5; s += .5) {
      const places = lengths.flatMap((k, j) => Array.from({ length: k }, (_, i) => { const aside = kind === "equal" && !(j === rows - 1 && over) ? (j % 2 ? .25 : -.25) : 0, at = [(aside + i - (k - 1) / 2) * p, j * s]; return way ? at.reverse() : at; }));
      const [w, d] = [0, 1].map(k => Math.max(...places.map(h => h[k])) - Math.min(...places.map(h => h[k])) + skin); if (w > 110 || d > 75) break;
      if (leastWall(hole, places, [-1e3, -1e3, 1e3, 1e3], WALL - HAIR) >= WALL - HAIR) { found.push([w, d]); break; }
    }
  }
  return { flat: Math.min(...found.map(f => f[1])), area: most => Math.min(...found.filter(f => f[1] <= most).map(([w, d]) => w * d)) };
}

const PARTS = {
  sums() {
    const t = "sums", size = (width, depth, height, multiple = 50) => ({ by: "size", width, depth, height, multiple }), says = (plan, re) => plan.says.some(s => re.test(s));
    // ---- reading
    same(t, "commas, spaces and mm are read", Fit.read("insert", { width: "90,5", depth: " 255mm", multiple: "50" }).input, { width: 90.5, depth: 255, multiple: 50 });
    same(t, "so are numbers, and a point at the end", Fit.read("insert", { width: 90, depth: "255.", multiple: "50 " }).input, { width: 90, depth: 255, multiple: 50 });
    none(t, "no width", ["", " ", "x", "0", "-5", "9.9", "500.1", "9 0", "1e2", undefined, null, NaN].filter(width => !Fit.read("insert", { width, depth: "255", multiple: "50" }).bad?.width));
    same(t, "what it says of them", ["", "0", "9.9", "501"].map(width => Fit.read("insert", { width, depth: "255", multiple: "50" }).bad), ["Enter a width in mm.", "Enter a width in mm.", "Between 10 and 500 mm.", "Between 10 and 500 mm."].map(width => ({ width })));
    same(t, "and of rounds", ["12.5", "", "0", "-3", "501", "12mm"].map(count => Fit.read("pocket", { count }).bad), ["Enter a whole number of rounds.", "Enter a whole number of rounds.", "Enter a whole number of rounds.", "Enter a whole number of rounds.", "Between 1 and 500 rounds.", "Enter a whole number of rounds."].map(count => ({ count })));
    none(t, "no whole number", ["1,000", "2.000", "1.5", "50,0", "1 000"].filter(n => { const { bad = {} } = Fit.read("drawer", { by: "count", count: n, multiple: n }); return !(bad.count && bad.multiple); }));
    same(t, "every field that is wrong, and no others", [Object.keys(Fit.read("drawer", { by: "size", width: "1", depth: "x", height: "90", multiple: "0", count: "x" }).bad), Object.keys(Fit.read("drawer", { by: "count", count: "x", multiple: "50", width: "1" }).bad)], [["width", "depth", "multiple"], ["count"]]);

    // ---- inserts
    none(t, "at least today's tray in today's box", TABLE.filter(c => !(at("insert", { width: "90", depth: "255", multiple: "1" }, c.id).most >= TODAY[c.id])).map(c => c.name));
    const tray = at("insert", { width: "90", depth: "255", multiple: "50" }); same(t, "today's box, 9mm by 50", [tray.count, tray.size], [100, [89, 254, 14.96]]);
    ok(t, "and how many would fit", says(tray, new RegExp(`Up to ${tray.most} would fit this box`)));
    const few = at("insert", { width: "60", depth: "60", multiple: "50" }); ok(t, "fewer than the multiple", /^Only \d+ fit, and you asked for multiples of 50\. Use a multiple of \d+ or less, or a larger box\.$/.test(few.error), few.error);
    same(t, "only one", at("insert", { width: 20, depth: 20, multiple: 50 }).error, "Only 1 fits, and you asked for multiples of 50. Use a multiple of 1, or a larger box.");
    none(t, "a box turned round holds as many", ALL.filter(c => at("insert", { width: 90, depth: 255, multiple: 1 }, c.id).most !== at("insert", { width: 255, depth: 90, multiple: 1 }, c.id).most).map(c => c.name));
    const trying = []; for (const c of ALL) for (const [w, d] of [[17, 17], [30, 45], [45, 30], [52, 52], [64, 41], [75, 75]]) { const p = at("insert", { width: w, depth: d, multiple: 1 }, c.id), want = mostByTrying({ shape: "hex", across: c.cartridge.rim_diameter + 1 }, w - 1, d - 1); if ((p.most || 0) !== want) trying.push(`${c.name} ${w} × ${d}: ${p.most}, by trying ${want}`); }
    for (const c of ALL) for (const [w, d] of [[60, 60], [75, 110], [95, 70]]) { const p = at("drawer", size(w, d, 100, 1), c.id), want = mostByTrying({ shape: "round", across: c.cartridge.case_base_diameter + .7 }, w - 19.2, d - 5.6); if (p.most !== want) trying.push(`${c.name} drawer ${w} × ${d}: ${p.most}, by trying ${want}`); }
    none(t, "the most, as a search of this test's own has it", trying);

    // ---- drawers
    same(t, "a count that rounds up to too many", [at("drawer", { by: "count", count: "500", multiple: "499" }).error, at("drawer", { by: "count", count: "499", multiple: "499" }).count], ["500 by multiples of 499 would be 998 rounds; 500 is the most.", 499]);
    const d = at("drawer", { by: "count", count: "120", multiple: "50" }); same(t, "120 by 50", d.count, 150); ok(t, "and it says so", says(d, /120 isn’t a multiple of 50, so this drawer holds 150/), d.says.join(" "));
    const again = at("drawer", { by: "size", width: d.size[0], depth: d.size[1], height: d.size[2], multiple: "50" }); same(t, "the same by its size, hole for hole", [again.count, again.holes], [150, d.holes]);
    const one = at("drawer", { by: "count", count: "1", multiple: "1" }); ok(t, "one round", one.size.every(x => x >= 29), one.size.join(" × ")); ok(t, "and why it is no smaller", says(one, /rails, stop and clips/)); ok(t, "which a usual one doesn't say", !says(d, /rails, stop and clips/));
    ok(t, "a drawer's weight, hood and warning", says(d, /150 rounds weigh about 1\.8 kg/) && says(d, /10 mm/) && says(d, /No load was tested/) && says(d, /Hold the frame/));
    const sums = at("drawer", size(108, 175, 90)), { stop, front } = sums, body = 175 - 5.6;
    same(t, "a drawer as its frame leaves room for it", [sums.body, front.z + front.h, sums.beds.map(b => b.part)], [[88.8, 169.4], 89.5, ["drawer", "frame", "clip"]]);
    ok(t, "the .308's hole block, by nose.py's formula", Math.abs(at("drawer", size(108, 175, 90), "308-win").block - (1.6 + 71.12 - 39.6 + 2)) < .01);
    const stops = ALL.flatMap(c => [1, 7, 50, 200].map(count => at("drawer", { by: "count", count, multiple: 1 }, c.id))).concat(sums).filter(({ size: [, D], stop: s }) => { const B = D - 5.6, end = s.bump.y + s.bump.long;
      return !(s.way <= B * 2 / 3 + HAIR && B - s.way >= B / 3 - HAIR && Math.abs(s.bump.y - s.way - (3 + s.block.long)) < .02 && s.tongue.y >= 6 && Math.abs(s.bump.y - s.tongue.y - 20) < HAIR && D - 2.6 - end - s.end >= 6 - .02); });      // behind the bump and its gap, 6 of whole rail
    none(t, "the stop: a third stays inside, the bump meets the block there, its tongue is 20 long, and behind it the rail is whole", stops.map(p => `${p.cal.name} ${p.size}`)); ok(t, "two thirds come out", stop.way > body * 2 / 3 - .02);
    // A lever held at its root, pressed at a, its end moved by d, L from the root: 3 · thick · d / (a · (3L − a)): 7 mm short of the bump a finger still has room
    const lever = stop.bump.y - stop.tongue.y, press = lever - 7, strain = 3 * stop.tongue.thick * stop.bump.out / (press * (3 * lever - press)); ok(t, "pressed in, the tongue bends by less than 1 %", strain < .01, `${(strain * 100).toFixed(2)} %`);
    const side = sums.room[0] - sums.wall, meet = sums.rail.wide + stop.bump.out + stop.block.out - side - .4; ok(t, "bump and block meet by 0.8 with the drawer 0.4 to one side", meet >= .8 - HAIR, meet.toFixed(2)); ok(t, "and the bump stays 0.4 from the wall", side - sums.rail.wide - stop.bump.out >= .4 - HAIR);
    ok(t, "a groove leaves 2.2 of the wall", sums.wall - sums.groove.deep >= 2.2 - HAIR);
    const least = []; for (const c of ALL) for (const count of [1, 5, 12, 20, 50]) {      // no frame of less than what it took, by more than the 5 % it may waste and the whole mm it rounds to, holds them
      const { size: [W, D, H] } = at("drawer", { by: "count", count, multiple: 1 }, c.id);
      for (let w = 34; w <= 300; w += 1) { const depth = Math.floor((W - 1) * (D - 1) / 1.05 / w); if (depth < 44 || depth > 500) continue; const p = at("drawer", size(w, depth, H, 1), c.id); if (p.most >= count) { least.push(`${count} ${c.name} in ${w} × ${depth}, not ${W} × ${D}`); break; } }
    }
    none(t, "by count, the frame is about the smallest", least);
    const middle = ALL.flatMap(c => Array.from({ length: 120 }, (_, i) => at("drawer", { by: "count", count: i + 1, multiple: 1 }, c.id))).filter(p => ![0, 1].some(way => {      // along one side or the other
      const rows = new Map(); for (const h of p.holes) { const key = h[1 - way].toFixed(4); rows.set(key, [...(rows.get(key) || []), h[way]]); }
      const last = [...rows].reduce((a, b) => +b[0] > +a[0] ? b : a)[1], full = Math.max(...[...rows.values()].map(r => r.length)); return last.length >= full - 1 || Math.abs((Math.min(...last) + Math.max(...last)) / 2 - (p.room[way] + p.room[way + 2]) / 2) < HAIR; }));
    none(t, "by count, a last row with places left over is in the middle", middle.map(p => `${p.count} ${p.cal.name}`));
    const mini = { name: "A1 mini", bed: { w: 180, d: 180, h: 180 } };

    // ---- pocket holders
    same(t, "a pocket holder for exactly 13", at("pocket", { count: "13" }).count, 13); const full = at("pocket", { count: "400" }); ok(t, "400", /^\d+ is the most 9mm Luger that still fits a pocket\.$/.test(full.error), full.error);
    const pockets = [], flat = []; for (const c of ALL) { const top = parseInt(at("pocket", { count: 500 }, c.id).error); for (let count = 1; count <= top; count++) { const p = at("pocket", { count }, c.id), bad = p.error || wrongWith(p) || (p.count !== count || p.most !== top || p.size[0] > 110 || p.size[1] > 75 ? p.size.join(" × ") : ""); if (bad) pockets.push(`${count} ${c.name}: ${bad}`); }
      if (!at("pocket", { count: top + 1 }, c.id).error) pockets.push(`${top + 1} ${c.name}`);
      const row = Math.floor((110 - 3.7 - 3.2 - c.cartridge.case_base_diameter - .7) / Math.max(c.cartridge.case_base_diameter + 2.3, c.cartridge.rim_diameter + .7) + 1), p = at("pocket", { count: row }, c.id); if (new Set(p.holes.map(h => h[1].toFixed(6))).size !== 1) flat.push(`${row} ${c.name}`); }
    none(t, "every count a pocket holds", pockets); none(t, "as flat as 110 mm allow: one row as long as it goes", flat);

    none(t, "a pocket's height: floor, round, 0.8 and roof", ALL.filter(c => Math.abs(at("pocket", { count: 5 }, c.id).size[2] - (1.2 + c.cartridge.overall_length + .8 + 1.2)) > .006).map(c => c.name));
    const twelve = at("pocket", { count: 12 }); ok(t, "12 rounds of 9mm stand close", Math.abs(twelve.size[0] - 85) < 1 && Math.abs(twelve.size[1] - 28) < 1, twelve.size.join(" × "));
    const large = []; for (const c of [T["22-lr"], T["9mm-luger"], T["308-win"], EIGHTH]) for (const count of [2, 5, 9, 12, 13, 20]) { const [w, d] = at("pocket", { count }, c.id).size, tried = pocketsByTrying({ shape: "round", across: c.cartridge.case_base_diameter + .7 }, count);
      if (d > tried.flat + 2.1 || (w - .1) * (d - .1) > tried.area(tried.flat + 1.5)) large.push(`${count} ${c.name}: ${w} × ${d}, by trying ${tried.flat.toFixed(1)} deep and ${tried.area(tried.flat + 1.5).toFixed(0)} mm²`); }
    none(t, "at most 2 mm deeper than the flattest, and of those the smallest from above", large);

    // ---- what the printer can take
    same(t, "a bed", [Fit.bed(tray, mini), Fit.bed(tray, { name: "X", bed: { w: 260, d: 100, h: 100 } }), Fit.bed(tray, null)], ["Needs a bed of 254 × 89 mm. Your A1 mini has 180 × 180.", null, "Needs a bed of 254 × 89 mm."]);
    const tall = at("drawer", size(108, 175, 90)); same(t, "a frame prints standing: its depth is its height", [Fit.bed(tall, { name: "Low", bed: { w: 250, d: 250, h: 170 } }), Fit.bed(tall, { name: "High", bed: { w: 250, d: 250, h: 173 } })], ["Needs 172 mm of height. Your Low has 170.", null]); same(t, "and without a printer", Fit.bed(tall, null), "Needs a bed of 182.4 × 107 mm, and 172 mm of height.");

    const a1 = { name: "A1", bed: { w: 256, d: 256, h: 250, off: [[0, 0, 18, 28]] } }, lies = (w, d) => Fit.bed({ beds: [{ part: "insert", w, d, h: 15 }] }, a1); same(t, "a bed with a corner kept free", [[238, 250], [250, 238], [250, 228], [239, 239], [257, 20]].map(([w, d]) => !lies(w, d)), [true, true, true, false, false]);
    same(t, "and what it says", lies(250, 250), "Needs a bed of 250 × 250 mm. Your A1 has 256 × 256, but a part of that has to stay free.");

    // ---- every caliber, over the sizes, counts and multiples there are, and at random
    const wrong = [], plain = [], asked = []; let slowest = 0, when = "";
    const check = (kind, raw, c) => {
      const from = process.hrtime.bigint(), p = at(kind, raw, c.id), ms = Number(process.hrtime.bigint() - from) / 1e6, is = `${c.name} ${kind} ${Object.values(raw).join(" ")}`; if (ms > slowest) { slowest = ms; when = is; }
      if (p.error) { plain.push(p.error); if (!/^(Not one|Only \d+ fits?,|\d+ is the most|.+ needs a frame at least|\d+ are more than|\d+ by multiples of \d+ would be)/.test(p.error)) wrong.push(`${is}: ${p.error}`); leastOf(kind, raw, c, p.error, is); return; }
      const bad = wrongWith(p, raw.multiple); if (bad) wrong.push(`${is}: ${bad}`);
      if (raw.by !== "count" && raw.multiple && p.count !== Math.floor(p.most / raw.multiple) * raw.multiple) wrong.push(`${is}: ${p.count} of ${p.most}`);
      if (raw.by === "count" && p.count !== Math.ceil(raw.count / raw.multiple) * raw.multiple) wrong.push(`${is}: ${p.count}`);
      if (kind === "drawer" && raw.by === "size" && JSON.stringify(p.size) !== JSON.stringify([raw.width, raw.depth, raw.height])) wrong.push(`${is}: ${p.size}`);
    };
    const leastOf = (kind, raw, c, error, is) => {     // the least size a message names works, and 1 mm less gets the message again
      const box = /at least (\d+) × (\d+) mm/.exec(error), sides = [...error.matchAll(/(\d+) mm (wide|deep|high)/g)], fine = more => { const e = at(kind, { ...raw, multiple: 1, ...more }, c.id).error; return !e || !/Not one|needs a frame/.test(e); };
      if (box) { const [w, d] = [+box[1], +box[2]]; asked.push(is); if (!fine({ width: w, depth: d }) || w > 10 && fine({ width: w - 1, depth: d }) || d > 10 && fine({ width: w, depth: d - 1 })) wrong.push(`${is}: ${error}`); }
      if (sides.length) { const all = Object.fromEntries(sides.map(([, mm, side]) => [{ wide: "width", deep: "depth", high: "height" }[side], +mm])); asked.push(is); if (!fine(all) || Object.keys(all).some(k => fine({ ...all, [k]: all[k] - 1 }))) wrong.push(`${is}: ${error}`); }
    };
    at("insert", { width: 500, depth: 500, multiple: 50 });      // the first time is the slowest: the page has that once
    const SIZES = [10, 17, 33, 50, 90, 175, 255, 400, 500];
    for (const c of ALL) {
      for (const multiple of [1, 7, 50, 500]) for (const width of SIZES) for (const depth of SIZES) { check("insert", { width, depth, multiple }, c); check("drawer", { by: "size", width, depth, height: width === 90 ? 44 : 90, multiple }, c); }
      for (const multiple of [1, 7, 50, 499]) for (const count of [1, 2, 3, 13, 50, 120, 333, 500]) check("drawer", { by: "count", count, multiple }, c);
    }
    let seed = 20270101; const random = (lo, hi) => { seed = Math.imul(seed ^ seed >>> 15, 2246822519) + 0x6D2B79F5 | 0; return lo + (seed >>> 0) % (hi - lo + 1); }, mm = () => random(100, 5000) / 10;
    for (let i = 0; i < 300; i++) { const c = ALL[random(0, ALL.length - 1)], multiple = random(1, i % 2 ? 60 : 500); [() => check("insert", { width: mm(), depth: mm(), multiple }, c), () => check("drawer", { by: "size", width: mm(), depth: mm(), height: mm(), multiple }, c), () => check("drawer", { by: "count", count: random(1, 500), multiple }, c), () => check("pocket", { count: random(1, 60) }, c)][i % 4](); }
    none(t, "the count, its holes and every wall, over all sizes and 300 at random", wrong); ok(t, "messages among them, and least sizes tried", plain.length > 100 && asked.length > 50, `${plain.length} and ${asked.length}`);
    ok(t, "each under 50 ms", slowest < 50, `the slowest ${slowest.toFixed(1)} ms: ${when}`);

    // ---- drawers that match
    const ids = ALL.map(c => c.id), m = Fit.match(ALL), others = ids.filter(id => id !== "9mm-luger"), A = { by: "size", width: 108, depth: 175, height: 90, multiple: 50 }, B = { by: "size", width: 120, depth: 200, height: 100, multiple: 25 }, own = { by: "count", count: 30, multiple: 10 };
    same(t, "no size yet", [m.of("45-acp").input, m.text()], [null, ""]);
    m.set("9mm-luger", A); none(t, "all the others follow", others.filter(id => { const o = m.of(id); return o.own || o.leader !== "9mm-luger" || JSON.stringify(o.input) !== JSON.stringify({ ...A, follows: true }); })); same(t, "and say so", [m.of("45-acp").says, m.of("9mm-luger").says], ["Same size as your 9mm Luger drawer: they stack.", ""]);
    m.set("45-acp", own); same(t, "one changed by hand has its own", [m.of("45-acp").own, m.of("45-acp").input, m.of("45-acp").says, m.of("9mm-luger").input], [true, own, "Its own size.", A]);
    m.set("9mm-luger", B); same(t, "and keeps it when the first changes", m.of("45-acp").input, own); none(t, "the rest follow", others.filter(id => id !== "45-acp" && JSON.stringify(m.of(id).input) !== JSON.stringify({ ...B, follows: true })));
    const copy = Fit.match(ALL), left = copy.load(m.text()); same(t, "a link gives the same", [left, copy.text(), ids.map(copy.of)], [[], m.text(), ids.map(m.of)]); ok(t, "in characters a link can have", /^[\w.,:;-]+$/.test(m.text()), m.text());
    m.follow("45-acp"); same(t, "until it is told to match", [m.of("45-acp").own, m.of("45-acp").input], [false, { ...B, follows: true }]);
    const n = Fit.match(ALL); n.set("9mm-luger", { by: "count", count: 50, multiple: 50 }); const lead = at("drawer", { by: "count", count: 50, multiple: 50 }).size, long = n.of("308-win");
    same(t, "a round too long for it: the same from above, as high as it needs", [long.input.width, long.input.depth, long.input.height], [lead[0], lead[1], 85]); ok(t, "and it says so", /stacks/.test(long.says) && /doesn’t clip beside/.test(long.says), long.says);
    n.set("9mm-luger", { ...A, height: 100 }); same(t, "once the first is higher it follows again", [n.of("308-win").input.height, n.of("308-win").says], [100, "Same size as your 9mm Luger drawer: they stack."]);
    const few50 = Fit.plan("drawer", n.of("308-win").input, T["308-win"]), small = Fit.match(ALL); small.set("9mm-luger", { by: "count", count: 50, multiple: 50 }); const part = Fit.plan("drawer", small.of("308-win").input, T["308-win"]);
    ok(t, "one that follows and has room for the multiple keeps to it", few50.count === 50); same(t, "one without holds what fits, and says so", [part.count, part.holes?.length, part.says?.[0]], [part.most, part.most, `Only ${part.most} fit at this size, not 50, so it holds ${part.most}.`]); ok(t, "with walls as thick", part.holes && !wrongWith(part));
    small.set("308-win", size(118, 81, 90)); same(t, "its own size stays strict", /multiples of 50/.test(Fit.plan("drawer", small.of("308-win").input, T["308-win"]).error), true);
    small.set("9mm-luger", size(118, 81, 90, 500)); same(t, "so does the first's", /multiples of 500/.test(Fit.plan("drawer", small.of("9mm-luger").input, T["9mm-luger"]).error), true);
    small.set("9mm-luger", size(33.1, 60, 50, 1)); const narrow = small.of("45-acp"); none(t, "too narrow for another's parts: an error, and nothing that it stacks", [!narrow.own ? "" : "own", /needs a frame at least \d+ mm wide/.test(Fit.plan("drawer", narrow.input, T["45-acp"]).error) ? "" : "no error", /stack/.test(narrow.says) || !narrow.says ? narrow.says || "nothing said" : ""].filter(Boolean));
    const lost = Fit.match(ALL); same(t, "what a link has that isn't there is left out", [lost.load("nope:1x2"), lost.text()], [["nope:1x2"], ""]);
    same(t, "the rest of it is not", [lost.load("9mm-luger:108x175x90,50;45-acp:5x5x5,50;nope;22-lr:100,50;22-lr:50,50"), lost.text()], [["45-acp:5x5x5,50", "nope", "22-lr:50,50"], "9mm-luger:108x175x90,50;22-lr:100,50"]);
    const alone = Fit.match(ALL), gone = alone.load("9mm-luger:5x5x5,50;45-acp:108x175x90,50;22-lr:100,50"); same(t, "the first broken: the others keep their own, and nobody leads", [gone, alone.of("45-acp"), alone.of("22-lr").own, alone.of("9mm-luger").input, alone.of("308-win").input], [["9mm-luger:5x5x5,50"], { input: A, own: true, leader: null, says: "Its own size." }, true, null, null]);
    const linked = Fit.match(ALL); same(t, "and so it is in its own link", [linked.load(alone.text()), ids.map(linked.of)], [[], ids.map(alone.of)]); alone.follow("45-acp"); ok(t, "with nobody to match it keeps its size", alone.of("45-acp").own);
    alone.set("45-acp", B); alone.set("9mm-luger", A); same(t, "the next one set leads", [alone.of("45-acp").input, alone.of("308-win").leader], [B, "9mm-luger"]);
  },
};

(async () => {
  const asked = process.argv.slice(2), lost = asked.filter(p => !PARTS[p]); if (lost.length) { console.log(`no part ${lost.join(", ")}: there is ${Object.keys(PARTS).join(", ")}`); process.exit(1); }
  for (const p of asked.length ? asked : Object.keys(PARTS)) await PARTS[p]();
  console.log(fails ? fails + " FAILED" : "all as it should be"); process.exit(fails ? 1 : 0);
})().catch(e => { console.log("FAIL", e.stack || e); process.exit(1); });
