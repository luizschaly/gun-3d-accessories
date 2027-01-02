"use strict";
// node tools/custom_test.js [part …]: the viewer's Custom size scripts, without a browser; all the parts without a name.
// - sums: viewer/fit.js for every caliber of calibers.json and a made-up eighth: what is read of a field, the counts against today's trays and a search of this test's own, in one pattern and in two blocks, every wall measured anew from the holes' outlines,
//   the least sizes its messages name, drawers that match, and the time it takes
//   Then our current tray in any box: viewer/fit-tray.js with the numbers of its generator (custom.json), the counts and limits of the plan, today's own holes at today's size, and every hole's walls over 300 boxes at random
// - tray: viewer/make-tray.js: at today's size each part against the generator's own (custom_truth.py), for every caliber, Standard and Foam; then other sizes, with and without the cassette, put together in a stack of two: nothing is in anything else's way, and every pin has its hole
//   And our current can for any count: viewer/fit-can.js, its sizes, limits and words, and every layout of holes measured anew
//   And our current slider in any frame: viewer/fit-drawer.js, its counts, holes, limits, strength and words, against the slider's own config, its generator and the map of its limits (custom.json); what every message suggests is typed back in; and sliders that match
// - can: viewer/make-can.js: at today's count each part against the generator's own, for every caliber, with the coloured ring and plain, and at other counts too; then from one round to the most, put together: nothing is in anything's way from open to shut, three lugs hold the lid, one can stands on another;
//   then the generator's own checks on three of them, and every tenth can only built
// - drawer: viewer/make-drawer.js: at today's size each part against the generator's own, for every caliber, Standard and Foam, either front; then at sizes up to the limits, with the cassette and without; named, as many and in their places as the ready-made ones;
//   the pad's sheet against the generator's; an eighth caliber; and a few hundred sizes at random, only built: each part closed, in one piece and as large as the plan says
// - together: those parts at the corners of the limits: shut, pulled open to both stops by steps of 6 mm, the knob turned in 8 steps, two frames over each other with their clips, also on today's and under it: nothing is in anything's way, and the stops hold
// - shapes: viewer/make.js, in its worker, for the same calibers at small, usual and large sizes: whole parts of the size the plan says that print without supports, rounds that stand in them and touch nothing, names that read right,
//   the cap's hold, the time it takes, and that Manifold's memory doesn't grow
// - drawers: the same of a drawer, its frame and clips, from the least a caliber can have to 500 rounds; that the drawer runs to its stop and no further, comes out and goes in with its tongues pressed, and that clips join frames;
//   and that these checks fail for a part that is a little wrong
const fs = require("fs"), os = require("os"), { execFile, execFileSync } = require("child_process"), path = require("path"), vm = require("vm"), zlib = require("zlib"), root = path.join(__dirname, ".."), read = f => fs.readFileSync(path.join(root, f), "utf8");
vm.runInThisContext(read("viewer/config.js"), "config.js");      // as a page has it: its names are everybody's
const Fit = require("../viewer/fit.js");
let fails = 0;
const ok = (part, what, good, more = "") => { if (!good) fails++; console.log(`${good ? "ok  " : "FAIL"} ${part}: ${what}${more ? ", " + more : ""}`); };
const same = (part, what, got, want) => { const good = JSON.stringify(got) === JSON.stringify(want); ok(part, what, good, good ? "" : `got ${JSON.stringify(got)}, not ${JSON.stringify(want)}`); };
const none = (part, what, wrong) => ok(part, what, !wrong.length, wrong.length ? `${wrong.length} not: ${wrong.slice(0, 3).join("; ")}` : "");      // wrong: those it isn't true of

// ------------------------------------------------------------------ the calibers, and one that isn't in the table
const TABLE = JSON.parse(read("calibers.json")).calibers;
const EIGHTH = { id: "made-up", name: "Made-up", round_g: 20, clearance: { over_rim: 1, over_case: .7 }, cartridge: { rim_diameter: 14, overall_length: 65, case_base_diameter: 13.5 }, case_length: 50, neck_diameter: 9, bullet_diameter: 8.5 };
const TAPERED = [[9.5, 36], [10, 36], [9, 45]].map(([neck, long], i) => ({ id: `tapered-${i}`, name: `Tapered ${i + 1}`, round_g: 10, clearance: { over_rim: 1, over_case: .7 }, cartridge: { rim_diameter: 13.5, overall_length: long, case_base_diameter: 13 }, case_length: long - 8, neck_diameter: neck, bullet_diameter: neck - .5 }));      // narrower to the mouth by much, and no shoulder is given
const ALL = [...TABLE, EIGHTH, TAPERED[0]], T = Object.fromEntries([...ALL, ...TAPERED].map(c => [c.id, c]));
const TODAY = (() => { const v = Object.values(JSON.parse(read("products/cartridge-inserts/config.json")).versions)[0]; return Object.fromEntries(v.calibers.map(c => [c.id, expandCal(c, v.templates, "insert").capacity])); })();
const at = (kind, raw, id = "9mm-luger") => Fit.plan(kind, Fit.read(kind, raw).input, T[id]);

// ------------------------------------------------------------------ this test's own measuring: holes as outlines, and how near they come
const WALL = 1.6, HAIR = 1e-6;
const corners = (hole, [x, y, flats = hole.flats]) => [0, 1, 2, 3, 4, 5].map(i => { const a = (i * 60 + (flats === "x" ? 30 : 0)) * Math.PI / 180, r = hole.across / Math.sqrt(3); return [x + r * Math.cos(a), y + r * Math.sin(a)]; });
const toEdge = ([x, y], [a, b], [c, d]) => { const k = Math.min(1, Math.max(0, ((x - a) * (c - a) + (y - b) * (d - b)) / ((c - a) ** 2 + (d - b) ** 2))); return Math.hypot(a + k * (c - a) - x, b + k * (d - b) - y); };
function between(hole, p, q) {                         // 0 where they overlap: no side of one has the other beyond it. Else a corner of one is nearest to an edge of the other
  const far = Math.hypot(p[0] - q[0], p[1] - q[1]); if (hole.shape === "round") return far - hole.across;
  const P = corners(hole, p), Q = corners(hole, q), ways = [0, 30, 60, 90, 120, 150].map(deg => deg * Math.PI / 180);      // all the ways a side of either can face
  const reach = (R, a) => { const along = R.map(([x, y]) => x * Math.cos(a) + y * Math.sin(a)); return [Math.min(...along), Math.max(...along)]; };
  if (!ways.some(a => { const [p0, p1] = reach(P, a), [q0, q1] = reach(Q, a); return p0 >= q1 || q0 >= p1; })) return 0;
  let least = Infinity; for (const [A, B] of [[P, Q], [Q, P]]) for (const a of A) for (let i = 0; i < 6; i++) least = Math.min(least, toEdge(a, B[i], B[(i + 1) % 6]));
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
function toBox(hole, p, [x0, y0, x1, y1]) {            // from a hole to a rectangle, 0 where they overlap
  const P = hole.shape === "round" ? Array.from({ length: 72 }, (_, i) => [p[0] + hole.across / 2 * Math.cos(i * Math.PI / 36), p[1] + hole.across / 2 * Math.sin(i * Math.PI / 36)]) : corners(hole, p), R = [[x0, y0], [x1, y0], [x1, y1], [x0, y1]]; let least = Infinity;
  const inside = ([x, y], Q) => Q.every(([a, b], i) => { const [c, d] = Q[(i + 1) % Q.length]; return (c - a) * (y - b) - (d - b) * (x - a) >= 0; }); if (P.some(q => inside(q, R)) || R.some(q => inside(q, P))) return 0;
  for (const [A, B] of [[P, R], [R, P]]) for (const a of A) for (let i = 0; i < B.length; i++) least = Math.min(least, toEdge(a, B[i], B[(i + 1) % B.length]));
  return least;
}
// The room a plan's holes have, from the measures in the brief and not from the plan's own
const roomOf = ({ kind, size: [w, d] }) => kind === "insert" ? [0, 0, w, d] : kind === "drawer" ? [9.6, 3, w - 9.6, d - 2.6] : [1.85, 1.85, w - 1.85, d - 1.85];
function wrongWith(plan, multiple = 1) {
  const { cal, holes, count, most, hole } = plan, wall = leastWall(hole, holes, roomOf(plan)), rim = cal.cartridge.rim_diameter, bad = [];
  if (count % multiple || count < 1 || holes.length !== count || count > most) bad.push(`${count} by ${multiple}, ${holes.length} holes, ${most} at most`);
  if (!(wall >= WALL - HAIR)) bad.push(`a wall of ${wall}`);
  if (hole.shape === "round") { const byX = [...holes].sort((a, b) => a[0] - b[0]); if (byX.some((p, i) => { for (let j = i + 1; j < byX.length && byX[j][0] - p[0] < rim + .7; j++) if (Math.hypot(byX[j][0] - p[0], byX[j][1] - p[1]) < rim + .7 - HAIR) return true; })) bad.push("rims too near"); }
  const open = { ...hole, across: hole.across + 2 * plan.lead }, [x0, y0, x1, y1] = roomOf(plan), top = leastWall(open, holes, [x0 + plan.top, y0 + plan.top, x1 - plan.top, y1 - plan.top]); if (!(plan.lead > .2 && plan.top > .2 && top >= .8 - HAIR)) bad.push(`${top} of a wall left by bevels of ${plan.lead} and ${plan.top}`);
  for (const [a, b, c, e] of plan.notches || []) {
    const [w, d] = plan.size, far = (h, more) => Math.min(...holes.map(p => toBox(h, p, [a - more, b - more, c + more, e + more]))), wide = a && c < w ? c - a : e - b;
    if (plan.notches.length !== 2 || Math.abs(wide - 20) > HAIR || a < 0 || b < 0 || c > w || e > d || far(hole, 0) < WALL - HAIR || far(open, plan.top) < .8 - HAIR) bad.push(`a notch at ${[a, b, c, e]}`);
  }
  if (!plan.beds.length || ![...plan.size, ...plan.beds.flatMap(b => [b.w, b.d, b.h])].every(x => x > 0 && Number.isFinite(x))) bad.push("a size that is none");
  return bad.join(" and ");
}
// The most that fits, by trying: each pattern of up to 12 by 12, loose and tight in steps, each hole set down and each wall measured
function mostByTrying(hole, W, D, most = 0) {      // most: so many are known to fit
  for (const flats of ["x", "y"]) {
    const h = { ...hole, flats }, [w, d] = flats === "x" ? [W, D] : [D, W], ru = hole.across / 2, rv = hole.shape === "round" ? ru : hole.across / Math.sqrt(3), U = w - 2 * (ru + WALL), V = d - 2 * (rv + WALL); if (U < 0 || V < 0) continue;
    for (const kind of ["square", "equal", "alternating"]) for (let rows = 1; rows <= 12; rows++) for (let n = 1; n <= 12; n++) for (const wide of [1, .9, .8, .7]) for (const deep of [1, .9, .8, .7]) {
      const count = kind === "alternating" ? n * rows - (rows >> 1) : n * rows; if (count <= most || count * ru * ru * 3 >= W * D) break;
      const span = kind === "equal" && rows > 1 ? n - .5 : n - 1, p = span ? U / span * wide : 0, s = rows > 1 ? V / (rows - 1) * deep : 0, holes = []; if (n > 1 && p < hole.across || rows > 2 && 2 * s < hole.across) break;      // two in a row, or in every other one, would be in each other
      for (let j = 0; j < rows; j++) { const k = kind === "alternating" && j % 2 ? n - 1 : n, aside = kind === "equal" && rows > 1 ? (j % 2 ? .25 : -.25) : 0; for (let i = 0; i < k; i++) { const u = w / 2 + (aside + i - (k - 1) / 2) * p, v = d / 2 + (j - (rows - 1) / 2) * s; holes.push(flats === "x" ? [u, v] : [v, u]); } }
      if (leastWall(h, holes, [0, 0, W, D], WALL - HAIR) >= WALL - HAIR) most = holes.length;
    }
  }
  return most;
}

// The same of a room cut once, across or along, in steps of half a mm: on each side of the cut the most by trying, and a wall between them
function mostInTwo(hole, W, D) {
  let most = 0;
  for (const [long, far] of [[W, D], [D, W]]) {
    const held = []; for (let i = 0; i <= 2 * long; i++) held.push(mostByTrying(hole, i / 2, far, held[i - 1]));      // a longer one holds no fewer
    for (let i = 0; i <= 2 * long; i++) most = Math.max(most, held[i] + (held[Math.floor(2 * (long + WALL) - i)] || 0));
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
  async sums() {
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
    same(t, "its bevels as today's tray has them, the opening under a round and how deep its name is", [tray.lead, tray.top, tray.bottom, tray.open, tray.name], [.6, 1, .6, 7.96, .5]); const thin = at("insert", { width: "90", depth: "255", multiple: "1" }); ok(t, "smaller ones where walls are thin", thin.lead < .6 && thin.top < 1, `${thin.lead} and ${thin.top}`);
    none(t, "a block is at most 0.6 of a round high, and lower than the cap's room", [...ALL, ...TAPERED].flatMap(c => [at("pocket", { count: 2 }, c.id), at("drawer", { by: "count", count: 5, multiple: 1 }, c.id)]).filter(p => !(p.block - p.floor <= .6 * p.cal.cartridge.overall_length + .006 && (p.kind !== "pocket" || p.block < p.size[2] - p.floor))).map(p => `${p.cal.name} ${p.kind}: ${p.block}`));
    same(t, "the table's own are as high as they were", TABLE.map(c => at("pocket", { count: 2 }, c.id).block), [15.43, 15.11, 15.7, 13.23, 12.94, 13.03, 34.72]);
    const ends = at("insert", { width: "90", depth: "255", multiple: "50" }), [near, back] = ends.notches; ok(t, "a usual insert has a notch in the middle of both short ends, and as many rounds", ends.count === 100 && ends.most === 140 && near && near[1] === 0 && back[3] === 254 && [near, back].every(([a, , b]) => a === 34.5 && b === 54.5), JSON.stringify(ends.notches));
    const turned = at("insert", { width: "255", depth: "90", multiple: "50" }).notches; ok(t, "so has one turned round", turned.length === 2 && turned[0][0] === 0 && turned[0][1] === 34.5, JSON.stringify(turned)); console.log(`     with notches, 90 × 255 by 50: ${TABLE.filter(c => at("insert", { width: 90, depth: 255, multiple: 50 }, c.id).notches.length).map(c => c.name).join(", ")}`);
    const can = at("pocket", { count: "12" }), { bump, groove, z } = can.hold; same(t, "a pocket holder's name leaves 0.8 of the roof", +(can.floor - can.name).toFixed(6), .8); same(t, "its bumps hold by 0.2 a side", +(bump.out - can.play).toFixed(6), .2); ok(t, "they are on the neck, and their groove leaves 1 of the cap's wall", z - bump.out > can.shoulder && z + bump.out < can.block - can.top && groove.deep > bump.out && can.wall - groove.deep >= 1 && groove.long > bump.long + 2 * can.play);
    ok(t, "and how many would fit", says(tray, new RegExp(`Up to ${tray.most} would fit this box`)));
    const few = at("insert", { width: "60", depth: "60", multiple: "50" }); ok(t, "fewer than the multiple", /^Only \d+ fit, and you asked for multiples of 50\. Use a multiple of \d+ or less, or a larger box\.$/.test(few.error), few.error);
    same(t, "only one", at("insert", { width: 20, depth: 20, multiple: 50 }).error, "Only 1 fits, and you asked for multiples of 50. Use a multiple of 1, or a larger box.");
    none(t, "a box turned round holds as many", ALL.filter(c => at("insert", { width: 90, depth: 255, multiple: 1 }, c.id).most !== at("insert", { width: 255, depth: 90, multiple: 1 }, c.id).most).map(c => c.name));
    const trying = [], split = { rooms: 0, more: 0, equal: 0 };
    const hexOf = c => ({ shape: "hex", across: c.cartridge.rim_diameter + 1 }), roundOf = c => ({ shape: "round", across: c.cartridge.case_base_diameter + .7 });
    for (const c of ALL) for (const [w, d] of [[17, 17], [30, 45], [45, 30], [52, 52], [64, 41], [75, 75]]) { const p = at("insert", { width: w, depth: d, multiple: 1 }, c.id), want = mostByTrying(hexOf(c), w - 1, d - 1); if (!((p.most || 0) >= want)) trying.push(`${c.name} ${w} × ${d}: ${p.most}, by trying ${want}`); }
    for (const c of ALL) for (const [w, d] of [[60, 60], [75, 110], [95, 70]]) { const p = at("drawer", size(w, d, 100, 1), c.id), want = mostByTrying(roundOf(c), w - 19.2, d - 5.6); if (!(p.most >= want)) trying.push(`${c.name} drawer ${w} × ${d}: ${p.most}, by trying ${want}`); }
    for (const c of ALL) for (const [kind, hole, [w, d]] of [["insert", hexOf(c), [52, 63]], ["insert", hexOf(c), [41, 76]], ["drawer", roundOf(c), [60, 60]], ["drawer", roundOf(c), [52, 71]]]) {
      const p = kind === "insert" ? at(kind, { width: w + 1, depth: d + 1, multiple: 1 }, c.id) : at(kind, size(w + 19.2, d + 5.6, 100, 1), c.id), one = mostByTrying(hole, w, d), two = Math.max(one, mostInTwo(hole, w, d));
      split.rooms++; split.more += two > one; split.equal += two === p.most; if (!(p.most >= two)) trying.push(`${c.name} ${kind}'s room of ${w} × ${d}: ${p.most}, by trying ${two} in two blocks`); const bad = wrongWith(p); if (bad) trying.push(`${c.name} ${kind}'s room of ${w} × ${d}: ${bad}`);
    }
    none(t, "as many as a search of this test's own finds, in one pattern or in two blocks, with its walls", trying); ok(t, "in some rooms two blocks hold more", split.more > 3, `${split.more} of ${split.rooms}; as many as the search in ${split.equal}`);
    const acp = at("insert", { width: 90, depth: 255, multiple: 50 }, "45-acp"); same(t, ".45 ACP in today's box by 50: 100, in two blocks", [acp.count, acp.most, acp.holes.length, acp.says], [100, 100, 100, []]); same(t, "with every wall", wrongWith(acp, 50), "");

    // ---- drawers
    same(t, "a count that rounds up to too many", [at("drawer", { by: "count", count: "500", multiple: "499" }).error, at("drawer", { by: "count", count: "499", multiple: "499" }).count], ["500 by multiples of 499 would be 998 rounds; 500 is the most.", 499]);
    const d = at("drawer", { by: "count", count: "120", multiple: "50" }); same(t, "120 by 50", d.count, 150); ok(t, "and it says so", says(d, /120 isn’t a multiple of 50, so this drawer holds 150/), d.says.join(" "));
    const again = at("drawer", { by: "size", width: d.size[0], depth: d.size[1], height: d.size[2], multiple: "50" }); same(t, "the same by its size, hole for hole", [again.count, again.holes], [150, d.holes]);
    const one = at("drawer", { by: "count", count: "1", multiple: "1" }); ok(t, "one round", one.size.every(x => x >= 29), one.size.join(" × ")); ok(t, "and why it is no smaller", says(one, /rails, stop and clips/)); ok(t, "which a usual one doesn't say", !says(d, /rails, stop and clips/));
    ok(t, "a drawer's weight, hood and warning", [/150 rounds weigh about 1\.8 kg/, /10 mm/, /No load was tested/].every(re => d.notes.some(s => re.test(s))) && d.warns.some(s => /Hold the frame/.test(s)));
    const brim = p => p.notes.includes("The drawer is narrow: print it with a brim of 5 mm.");
    same(t, "a narrow drawer says to print it with a brim, up to a frame 50 wide", [at("drawer", { by: "count", count: "1", multiple: "1" }), at("drawer", size(50, 175, 90, 1)), at("drawer", size(51, 175, 90, 1)), at("drawer", { by: "count", count: "50", multiple: "50" })].map(brim), [true, true, false, false]);
    none(t, "in every caliber, at its narrowest", ALL.filter(c => !brim(at("drawer", { by: "count", count: "1", multiple: "1" }, c.id))).map(c => c.name));
    const sums = at("drawer", size(108, 175, 90)), { stop, front } = sums, body = 175 - 5.6;
    same(t, "a drawer as its frame leaves room for it", [sums.body, front.z + front.h, sums.beds.map(b => b.part)], [[88.8, 169.4], 89.5, ["drawer", "frame", "clip"]]);
    ok(t, "the .308's hole block, by nose.py's formula", Math.abs(at("drawer", size(108, 175, 90), "308-win").block - (1.6 + 71.12 - 39.6 + 2)) < .01);
    const stops = ALL.flatMap(c => [1, 7, 50, 200].map(count => at("drawer", { by: "count", count, multiple: 1 }, c.id))).concat(sums).filter(({ size: [, D], stop: s }) => { const B = D - 5.6, end = s.bump.y + s.bump.long;
      return !(s.way <= B * 2 / 3 + HAIR && B - s.way >= B / 3 - HAIR && Math.abs(s.bump.y + 1.2 * Math.tan(s.lean * Math.PI / 180) - s.way - (3 + s.block.long)) < .001 && s.tongue.y >= 6 && Math.abs(s.bump.y - s.tongue.y - 20) < HAIR && D - 2.6 - end - s.end >= 6 - .02); });      // behind the bump and its gap, 6 of whole rail
    none(t, "the stop: a third stays inside, the bump meets the block there, its tongue is 20 long, and behind it the rail is whole", stops.map(p => `${p.cal.name} ${p.size}`)); ok(t, "two thirds come out", stop.way > body * 2 / 3 - .02);
    // A lever held at its root, pressed at a, its end moved by d, L from the root: it bends by 3 · thick · d / (a · (3L − a)). A finger against the frame's face presses 11 to 12 mm short of the bump
    const lever = stop.bump.y - stop.tongue.y, strain = (short, d) => 3 * stop.tongue.thick * d / ((lever - short) * (2 * lever + short)) * 100, far = [[11, 1.2], [12, 1.2], [11, 1.6], [12, 1.6]].map(x => strain(...x)); ok(t, "pressed in by a finger the tongue bends by about 1 % as far as a drawer in the middle needs, and by less than 1.4 % at worst", far[0] < 1 && far[1] < 1.05 && far[3] < 1.4, far.map(x => x.toFixed(2)).join(", "));
    const gap = sums.rail.wide - stop.tongue.thick, over = [7, 11, 12].map(short => (3 * stop.tongue.long - lever + short) / (2 * lever + short) * stop.bump.out); ok(t, "behind it there is room for that, and at its loose end, which goes further, wherever it is pressed", gap > stop.bump.out + .1 && gap + stop.tongue.slant > Math.max(...over) + .1 && stop.tongue.thick - stop.tongue.slant >= .8 - HAIR, `${over.map(x => x.toFixed(2)).join(", ")} of ${(gap + stop.tongue.slant).toFixed(2)}`);
    // A pull on the drawer: the block pushes the bump back, out from the tongue's middle, which bends it in (that force · off · L² / 2), and out by the faces' lean (· tan · L³ / 3)
    const lean = Math.tan(stop.lean * Math.PI / 180), off = stop.bump.out + stop.tongue.thick / 2; ok(t, "a pull draws bump and block together, even where only the bump's tip holds", lean * lever / 3 > off / 2, `${(lean * lever / 3).toFixed(2)} out, ${(off / 2).toFixed(2)} in`); ok(t, "pushed in by about 0.3 they are free of each other", stop.back >= 1.6 * lean && stop.back < .35, String(stop.back));
    const grooves = ALL.map(c => at("drawer", { by: "count", count: 1, multiple: 1 }, c.id)).concat(sums).filter(p => !(Math.abs(p.groove.long - p.clip.long - .5) < HAIR && p.size[1] - 3 - p.groove.long >= 2 - HAIR && p.clip.long <= 40)); none(t, "a groove ends 0.5 behind its clip, and 2 before the frame's back", grooves.map(p => p.size.join(" × "))); same(t, "a usual clip is 40 long", sums.clip.long, 40);
    same(t, "a hood at the top of a usual front, and no higher than 120 on a tall one", [[90], [127], [400]].map(([h]) => at("drawer", size(108, 175, h)).front).map(f => [f.top, f.h]), [[82.9, 82.9], [119.9, 119.9], [120, 392.9]]); ok(t, "the play between the frame's ledges and the drawer leaves the bump its way", sums.rail.play === .4 && sums.name === .5);
    ok(t, "a groove leaves 2.2 of the wall", sums.wall - sums.groove.deep >= 2.2 - HAIR);
    const least = []; for (const c of ALL) for (const count of [1, 5, 12, 20, 50]) {      // no frame of less than what it took, by more than the 5 % it may waste and the whole mm it rounds to, holds them
      const { size: [W, D, H] } = at("drawer", { by: "count", count, multiple: 1 }, c.id);
      for (let w = 34; w <= 300; w += 1) { const depth = Math.floor((W - 1) * (D - 1) / 1.05 / w); if (depth < 44 || depth > 500) continue; const p = at("drawer", size(w, depth, H, 1), c.id); if (p.most >= count && mostByTrying(roundOf(c), w - 19.2, depth - 5.6) >= count) { least.push(`${count} ${c.name} in ${w} × ${depth}, not ${W} × ${D}`); break; } }
    }
    none(t, "by count, the frame is about the smallest that holds them in one pattern", least);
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
    const wrong = [], plain = [], asked = []; let slowest = 0, when = "";      // slowest: of two tries, or what else the computer does would count
    const check = (kind, raw, c) => {
      const from = process.hrtime.bigint(), p = at(kind, raw, c.id), once = Number(process.hrtime.bigint() - from) / 1e6, again = performance.now(), ms = once > slowest ? (at(kind, raw, c.id), Math.min(once, performance.now() - again)) : once, is = `${c.name} ${kind} ${Object.values(raw).join(" ")}`; if (ms > slowest) { slowest = ms; when = is; }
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
    ok(t, "each under 150 ms", slowest < 150, `the slowest ${slowest.toFixed(1)} ms: ${when}`);
    { const ms = ALL.map(c => { const t0 = performance.now(); for (let i = 0; i < 5; i++) at("insert", { width: 90, depth: 255, multiple: 50 }, c.id); return (performance.now() - t0) / 5; }); ok(t, "a usual one under 50 ms", Math.max(...ms) < 50, ms.map(x => x.toFixed(1)).join(", ")); }

    // ---- drawers that match
    const ids = ALL.map(c => c.id), m = Fit.match(ALL), others = ids.filter(id => id !== "9mm-luger"), A = { by: "size", width: 108, depth: 175, height: 90, multiple: 50 }, B = { by: "size", width: 120, depth: 200, height: 100, multiple: 25 }, own = { by: "count", count: 30, multiple: 10 };
    same(t, "no size yet", [m.of("45-acp").input, m.text()], [null, ""]);
    { const f = Fit.match(ALL), big = { by: "size", width: 30, depth: 60, height: 90, multiple: 500 }; f.set("9mm-luger", { ...A, follows: true }); f.load("9mm-luger:108x175x90,50;45-acp:30,10"); f.set("45-acp", { ...big, follows: true }); f.set("9mm-luger", { ...A, follows: true }); same(t, "what is set by hand follows nobody", [f.of("9mm-luger").input, f.of("45-acp").input], [A, big]); }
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
    alone.set("45-acp", B); same(t, "the next one set leads, also one that had its own", [alone.of("45-acp").own, alone.of("308-win").leader, alone.of("308-win").input.width, alone.of("22-lr").own], [false, "45-acp", 120, true]);
    // nobody leads until somebody sets a size
    const open = Fit.match(ALL); same(t, "looking at the others makes nobody lead", [ids.filter(id => open.of(id).input || open.of(id).leader || open.of(id).says), open.text()], [[], ""]);
    open.set("308-win", B); same(t, "the first one set leads, whichever it is", [open.of("308-win").own, open.of("308-win").leader, open.text()], [false, "308-win", "308-win:120x200x100,25"]);
    none(t, "and all the others follow it", ids.filter(id => id !== "308-win" && !(open.of(id).leader === "308-win" && open.of(id).input.width === 120 && !open.of(id).own)));
    open.set("9mm-luger", A); same(t, "the second one set has its own", [open.of("9mm-luger").own, open.of("45-acp").leader], [true, "308-win"]);
    same(t, "nothing that only the page's first showing had is left", Object.keys(open).sort(), ["choice", "follow", "load", "of", "set", "text"]);
    const usual = Fit.match(ALL); usual.set("9mm-luger", { by: "count", count: 50, multiple: 50 }); same(t, "one that follows says whether it clips beside", ["45-acp", "22-lr"].map(id => usual.of(id).clips), [false, true]);
    // what can be read but not made is left out as what can't be read
    for (const entry of ["9mm-luger:400,300", "22-lr:40x50x40,50"]) { const f = Fit.match(ALL); same(t, `a link whose first can't be made, ${entry}`, [f.load(entry), f.text(), f.of("308-win").input], [[entry], "", null]); }
    { const f = Fit.match(ALL); same(t, "one of the others that can't be made", [f.load("9mm-luger:50,50;45-acp:400,300"), f.text()], [["45-acp:400,300"], "9mm-luger:50,50"]); }
    trays(); cans(); await drawers();
  },
  async shapes() {
    const t = "shapes", { ask, lib, memory } = await worker(), M = lib.Manifold;
    // ---- the judge of overhangs, judged
    { const box = (x0, y0, z0, x1, y1, z1) => M.cube([x1 - x0, y1 - y0, z1 - z0]).translate([x0, y0, z0]), judge = (...men) => printable(meshOf(M.union(men)));
      const cone = M.cylinder(5, 0, 5, 32).translate([9, 0, 5]), edge = M.extrude([[[6, 5], [11, 10], [1, 10]]], 8), pit = box(-5, -5, 0, 5, 5, 10).subtract(M.cylinder(5, 0, 5, 32).translate([0, 0, 5.01]));
      const [stem, wide, legs, far, slope, flat] = [judge(box(-2, -2, 0, 2, 2, 10), box(-8, -8, 10, 8, 8, 12)), judge(box(-2, -20, 0, 2, 20, 10), box(-10, -20, 10, 10, 20, 12)), judge(box(0, 0, 0, 2, 20, 10), box(13, 0, 0, 15, 20, 10), box(0, 0, 10, 15, 20, 12)), judge(box(0, 0, 0, 2, 20, 10), box(15, 0, 0, 17, 20, 10), box(0, 0, 10, 17, 20, 12)),
        printable(meshOf(M.cylinder(5, 5, 10, 32))), printable(meshOf(M.cylinder(4, 5, 10, 32)))];
      ok(t, "a plate on a stem is refused", stem.length > 0, stem[0]); ok(t, "so is one over a wall", wide.length > 0); none(t, "a bridge of 11 mm is not", legs); ok(t, "one of 13 mm is", far.length > 0, far[0]); none(t, "45° is fine", slope); ok(t, "flatter isn't", flat.length > 0);
      const lintel = edge.rotate([90, 0, 0]).translate([0, 4, 0]), hung = [judge(cone, box(4, -5, 9.9, 14, 5, 12), box(-20, -5, 0, 4, 5, 12)), judge(lintel, box(1, -4, 9.9, 11, 4, 12), box(-20, -4, 0, 1, 4, 12))]; ok(t, "a cone that hangs by its wide end is refused, though its side is at 45°", hung[0].some(s => /in the air/.test(s)), hung[0][0]); ok(t, "so is a wedge with its edge down", hung[1].some(s => /in the air/.test(s)), hung[1][0]); none(t, "a pit's lowest point is not", printable(meshOf(pit)));
      // a level keel with sides at 45°, its edge down, at 5, and a wall at one end or at both
      const keel = (long, walls) => judge(M.extrude([[[0, 5], [5, 10], [-5, 10]]], long + 2).rotate([90, 0, 90]).translate([-1, 0, 0]), ...[[-4, 0], [long, long + 4]].slice(0, walls).map(([a, b]) => box(a, -5, 0, b, 5, 10)));
      const [beside, wider, held] = [keel(20, 1), keel(30, 2), keel(11, 2)]; ok(t, "a keel of 20 mm off a wall is refused", beside.some(s => /keel/.test(s)), beside[0]); ok(t, "so is one of 30 mm between two", wider.some(s => /keel/.test(s)), wider[0]); none(t, "one of 11 mm between two is a bridge", held);
      const tilted = (long, tilt) => judge(M.extrude([[[0, 5], [5, 10], [-5, 10]]], long + 2).rotate([90, 0, 90]).translate([-1, 0, 0]).rotate([0, tilt, 0]), box(-4, -5, -3, 0, 5, 9.5)), [rising, sinking] = [-2, 2].map(a => tilted(20, a)); ok(t, "one that rises or sinks by 2° is refused too", [rising, sinking].every(x => x.some(s => /keel/.test(s))), rising[0]); none(t, "one that rises by 10° from its wall isn't taken for level", tilted(20, -10).filter(s => /keel/.test(s))); }

    // ---- every kind, at small, usual and large sizes
    const { check, wrong, times, whole } = checks(ask, lib);
    await check("insert", { width: 90, depth: 255, multiple: 50 }, T["9mm-luger"]); times.length = 0;      // the first time is the slowest
    const smallest = ALL.reduce((a, c) => c.cartridge.rim_diameter < a.cartridge.rim_diameter ? c : a);
    for (const c of ALL) {
      const box = /at least (\d+) × (\d+) mm/.exec(fit("insert", { width: 10, depth: 10, multiple: 1 }, c).error), most = fit("pocket", { count: 500 }, c).error.match(/^\d+/)[0];
      await check("insert", { width: box ? box[1] : 10, depth: box ? box[2] : 10, multiple: 1 }, c, true); await check("insert", { width: 90, depth: 255, multiple: 50 }, c, true); await check("insert", { width: 90, depth: 255, multiple: 1 }, c, true); await check("insert", { width: 255, depth: 62, multiple: 1 }, c, true); await check("insert", { width: 280, depth: 300, multiple: 50 }, c); if (c === smallest) await check("insert", { width: 500, depth: 500, multiple: 50 }, c);
      await check("insert", { width: 120, depth: 100, multiple: fit("insert", { width: 50, depth: 50, multiple: 1 }, c).most }, c, true);
      for (const count of [1, 2, 5, 12, most]) await check("pocket", { count }, c, true);
    }
    await check("insert", { width: 90, depth: 255, multiple: 50 }, T["45-acp"], true); same(t, "100 rounds of .45 ACP in two blocks, made", times.at(-1)[1].split(",")[0], "100 rounds");
    { const raw = { width: 90, depth: 255, multiple: 1 }, p = fit("insert", raw, T["308-win"]), other = p.holes.filter(h => h[2] && h[2] !== p.hole.flats).length; ok(t, "two blocks whose hexagons don't face the same way", other > 0 && other < p.count, `${other} of ${p.count}`); await check("insert", raw, T["308-win"], true); }
    let seed = 7; const random = (lo, hi) => { seed = seed * 16807 % 2147483647; return lo + seed % (hi - lo + 1); };
    for (let i = 0; i < 40; i++) { const c = ALL[i % ALL.length]; await check("insert", { width: random(200, 2500) / 10, depth: random(200, 2500) / 10, multiple: random(1, 4) }, c, true); }
    whole(t, 150);
    { const plan = fit("insert", { width: 90, depth: 255, multiple: 50 }, T["9mm-luger"]), a = await ask({ plan }), man = solid(lib, a.parts[0]), hits = more => { const one = standin(lib, { ...T["9mm-luger"], cartridge: { ...T["9mm-luger"].cartridge, rim_diameter: 9.96 + more } }, true), all = copies(lib, one, plan); return common(man, all); };
      ok(t, "a rim as wide as the hole still goes in, one wider doesn't", hits(.85) < 1e-3 && hits(1.2) > 1, `${hits(1.2).toFixed(1)} mm³`); }

    // ---- notches, where they cost nothing
    { const plan = fit("insert", { width: 90, depth: 255, multiple: 50 }, T["308-win"]), few = { ...fit("insert", { width: 60, depth: 60, multiple: 1 }, { ...T["9mm-luger"], cartridge: { ...T["9mm-luger"].cartridge, rim_diameter: 28 } }) }, a = await ask({ plan: few });
      same(t, "no notch in a full insert", plan.notches, []); const [[x0, y0, x1, y1] = []] = few.notches; ok(t, "two beside a few thick rounds", few.notches.length === 2 && (y1 - y0 === 20 || x1 - x0 === 20), JSON.stringify(few.notches));
      const man = solid(lib, a.parts[0]), air = M.cube([x1 - x0, y1 - y0, 30]).translate([x0, y0, few.notch]); ok(t, "and it is open there", few.notches.length === 2 && common(man, air) < 1e-3); none(t, "without an overhang", printable(a.parts[0])); }

    // ---- names: L's, whose weight is low and to the left
    const L = { ...T["9mm-luger"], name: "LLLL", label: "L" };
    { const few = raw => { const p = fit("insert", raw, L); return { ...p, holes: p.holes.slice(0, 1), notches: [] }; }, h = few({ width: 90, depth: 60, multiple: 1 }).size[2];
      let a = await ask({ plan: few({ width: 90, depth: 60, multiple: 1 }) }); letters(t, solid(lib, a.parts[0]).translate([0, 0, -h]), "a name on an insert's top", 4); same(t, "and nothing to say", a.says, []);
      a = await ask({ plan: few({ width: 24, depth: 120, multiple: 1 }) }); letters(t, solid(lib, a.parts[0]).translate([0, 0, -h]).rotate([0, 0, -90]), "along a narrow one", 4);
      const many = { ...L, name: "L".repeat(12), label: "L".repeat(12) }, full = fit("insert", { width: 90, depth: 255, multiple: 1 }, many); a = await ask({ plan: full }); letters(t, solid(lib, a.parts[0]).rotate([-90, 0, 0]), "on its front where the top is full", 12); none(t, "which prints without supports", printable(a.parts[0]));
      const across = fit("insert", { width: 255, depth: 90, multiple: 1 }, many); a = await ask({ plan: across }); letters(t, solid(lib, a.parts[0]).rotate([0, 0, 90]).rotate([-90, 0, 0]), "on its left side, where that is the end", 12); none(t, "without supports too", printable(a.parts[0]));
      const box = fit("pocket", { count: 12 }, L), b = await ask({ plan: box }), cap = b.parts[1]; letters(t, posed(solid(lib, cap), cap).translate([0, 0, -box.size[2]]), "on the cap, from outside", 4);
      const heights = new Set(); for (let i = 2; i < cap.P.length; i += 3) heights.add(cap.P[i].toFixed(2)); ok(t, "its letters leave 0.8 of the roof", heights.has("0.40") && heights.has("1.20") && ![...heights].some(z => z > .4 && z < 1));
      const long = { ...L, name: "L".repeat(99), label: many.label }; a = await ask({ plan: { ...full, cal: long } }); letters(t, solid(lib, a.parts[0]).rotate([-90, 0, 0]), "the label where only that fits", 12);
      a = await ask({ plan: { ...full, cal: { ...long, label: long.name } } }); same(t, "neither", a.says, ["There is no room for the name."]); a = await ask({ plan: fit("pocket", { count: 1 }, T["308-win"]) }); same(t, "nor on a cap for one", a.says, ["There is no room for the name."]);
      a = await ask({ plan: { ...full, cal: { ...L, name: "九", label: "九" } } }); same(t, "a character it doesn't have", a.says, ["The name has a character that can’t be cut here."]);
      const close = []; for (const name of ["WMWM", "M8&W"]) for (const [kind, raw] of [["insert", { width: 34, depth: 40, multiple: 1 }], ["insert", { width: 90, depth: 255, multiple: 1 }], ["pocket", { count: 1 }], ["pocket", { count: 5 }]]) {
        const plan = fit(kind, raw, L), [made, bare] = await Promise.all([name, "~"].map(n => ask({ plan: { ...plan, holes: kind === "insert" && raw.width < 90 ? [] : plan.holes, cal: { ...L, name: n, label: n } } }))), last = made.parts.length - 1;
        if (made.says.length) continue; const [m, b] = [made, bare].map(r => solid(lib, r.parts[last])), cut = b.subtract(m), boxes = cut.decompose().map(x => x.boundingBox()).filter(x => x.max[2] - x.min[2] > .1), k = [0, 1, 2].reduce((a, i) => { const s = i => Math.max(...boxes.map(x => x.max[i])) - Math.min(...boxes.map(x => x.min[i])); return s(i) > s(a) ? i : a; }, 0); boxes.sort((x, y) => x.min[k] - y.min[k]);
        close.push([name, kind, ...Object.values(raw), Math.min(...boxes.slice(1).map((x, i) => x.min[k] - boxes[i].max[k]))]); }
      none(t, "wide letters stand 0.8 apart", close.filter(x => !(x[x.length - 1] > .795)).map(String)); ok(t, "where there are names", close.length > 3, `${close.length}, ${Math.min(...close.map(x => x[x.length - 1])).toFixed(2)} at least`);
      const miss = TABLE.filter(c => [...c.name + c.label].some(x => !LETTERS.glyphs[x])); none(t, "every name and label of the table can be written", miss.map(c => c.name)); none(t, "and the usual characters", [..."ABCXYZabcxyz0189 .-/&×"].filter(x => !LETTERS.glyphs[x])); }

    { const near = []; for (const c of ALL) for (const raw of [{ width: 90, depth: 255, multiple: 50 }, { width: 50, depth: 175, multiple: 7 }, { width: 120, depth: 100, multiple: 3 }]) {      // on top, a name stays 1 mm clear of everything else that is cut there
        const plan = fit("insert", raw, c), [named, bare] = await Promise.all([c, { ...c, name: "~", label: "~" }].map(cal => ask({ plan: { ...plan, cal } }))), h = plan.size[2], [a, b] = [named, bare].map(r => solid(lib, r.parts[0]).slice(h - .001)), cut = b.subtract(a).offset(-.01), room = b.subtract(cut.offset(.98)).area() - b.area() + cut.offset(.98).area();
        if (cut.area() > .1) near.push([Math.abs(room), `${c.name} ${Object.values(raw)}`]); }
      none(t, "a name on top is 1 mm clear of holes, notches and edges", near.filter(([gap]) => gap > 1e-3).map(([gap, is]) => `${is}: ${gap}`)); ok(t, "and there are some", near.length > 3, String(near.length)); }

    // ---- the cap's hold
    { const over = []; for (const c of TAPERED) for (const count of [1, 5]) { const { parts } = await ask({ plan: fit("pocket", { count }, c) }), [box, cap] = parts.map(p => posed(solid(lib, p), p)); if (common(box, cap) > 1e-3) over.push(`${count} ${c.name}: ${common(box, cap)} mm³`); } none(t, "box and cap of a tapered round aren't in each other", over); }
    const loose = [];
    for (const c of ALL) for (const count of [1, 2, 12]) {
      const plan = fit("pocket", { count }, c), { parts } = await ask({ plan }), [box, cap] = parts.map(p => posed(solid(lib, p), p)), at = (...v) => { const m = cap.translate(v), hit = common(box, m); m.delete(); return hit; }, is = `${count} ${c.name}`;
      if ([[0, .24, 0], [0, -.24, 0], [.24, 0, 0], [0, 0, .2], [0, 0, plan.block - plan.hold.z + 1]].some(v => at(...v) > 1e-3)) loose.push(`${is}: shut it has no room, or off it isn't free`);
      if (!(at(0, .3, 0) > .01)) loose.push(`${is}: more than 0.25 of play`); if (!(at(0, 0, 1) > .01)) loose.push(`${is}: the bumps don't hold it`); if (!(at(0, 0, -.1) > 1)) loose.push(`${is}: it doesn't rest on the shoulder`);
      box.delete(); cap.delete();
    }
    none(t, "a shut cap has 0.25 to either side, rests on the shoulder, meets the bumps as it comes up, and is free past them", loose);

    // ---- time, and memory
    const time = (count, most) => { const slow = times.filter(x => parseInt(x[1]) >= count[0] && parseInt(x[1]) <= count[1]).sort((a, b) => b[0] - a[0])[0]; ok(t, `${count.join(" to ")} rounds under ${most} s`, slow && slow[0] < most * 1000, slow && `the slowest ${Math.round(slow[0])} ms: ${slow[1]}`); };
    const five = fit("insert", { width: 310, depth: 310, multiple: 500 }, T["9mm-luger"]), t0 = performance.now(); await ask({ plan: five }); times.push([performance.now() - t0, `${five.count} rounds, 9mm Luger 310 310`]); time([1, 100], .5); time([101, 500], 3); time([501, 9999], 10);
    { const { ask, memory } = await worker(), plans = [fit("insert", { width: 90, depth: 255, multiple: 1 }, T["9mm-luger"]), fit("pocket", { count: 48 }, T["9mm-luger"])], go = async n => { for (let i = 0; i < n; i++) await ask({ plan: plans[i % 2] }); return memory() / 1e6; };
      const early = await go(10), late = await go(50); ok(t, "50 answers more take no more memory", late <= early * 1.1, `${early.toFixed(1)} and ${late.toFixed(1)} MB`); const bad = await ask({ plan: { kind: "nothing" } }); ok(t, "an answer that fails says so, and the next one comes", !!bad.error && !(await ask({ plan: plans[1] })).error);
      const odd = []; for (const kind of ["constructor", "toString", "__proto__"]) { const a = await ask({ plan: { ...plans[1], kind } }); if (!/no shape for/.test(a.error)) odd.push(`${kind}: ${a.error}`); } none(t, "a word of the language is no kind", odd); }
    { const { ask, early, jam } = await worker(fit("pocket", { count: 1 }, T["9mm-luger"])); ok(t, "a plan before the wasm waits for it", early.parts?.length === 2, early.error); jam(); const a = await ask({ plan: fit("pocket", { count: 1 }, T["9mm-luger"]) }); ok(t, "an answer that can't be sent says so", a.error === "jammed", a.error); ok(t, "and the next one comes", (await ask({ plan: fit("pocket", { count: 2 }, T["9mm-luger"]) })).parts?.length === 2); }
  },
  async drawers() {
    const t = "drawers", { ask, lib } = await worker(), M = lib.Manifold, { check, times, whole } = checks(ask, lib), size = (width, depth, height, multiple = 1) => ({ by: "size", width, depth, height, multiple }), count = (count, multiple = 1) => ({ by: "count", count, multiple });
    const leastOf = c => { const mm = Object.fromEntries([...fit("drawer", size(10, 10, 10), c).error.matchAll(/(\d+) mm (wide|deep|high)/g)].map(([, n, side]) => [side, +n])); return size(mm.wide || 10, mm.deep || 10, mm.high || 10); };
    const match = Fit.match(ALL), planned = (raw, c) => raw.follows ? Fit.plan("drawer", raw, c) : fit("drawer", raw, c); match.set("9mm-luger", count(50, 50)); const shared = c => match.of(c.id).input;      // what follows holds what fits
    await check("drawer", size(108, 175, 90, 50), T["9mm-luger"]); times.length = 0;
    for (const c of ALL) for (const raw of [leastOf(c), count(1), count(5), count(50, 50), size(108, 175, 90), shared(c)]) await check("drawer", raw, c, true);
    for (const c of [T["9mm-luger"], T["22-lr"], T["308-win"], EIGHTH]) await check("drawer", count(500, 50), c);
    await check("drawer", size(60, 80, 300), T["45-acp"], true); await check("drawer", size(300, 60, 130), T["45-acp"], true); await check("drawer", size(35, 300, 60), T["9mm-luger"], true); await check("drawer", size(500, 500, 500, 500), T["308-win"]);
    let seed = 11; const random = (lo, hi) => { seed = seed * 16807 % 2147483647; return lo + seed % (hi - lo + 1); };
    for (let i = 0; i < 20; i++) { const c = ALL[i % ALL.length], { width, depth, height } = leastOf(c); await check("drawer", size(width + random(0, 900) / 10, depth + random(0, 1500) / 10, height + random(0, 400) / 10), c, true); }
    const two = size(115, 165, 90, 50); same(t, "a frame that holds 100 in two blocks", fit("drawer", two, T["9mm-luger"]).count, 100); await check("drawer", two, T["9mm-luger"], true);
    whole(t, 200);

    // ---- a drawer on its way. made: the plan, and its parts where they belong, the drawer shut, with its rounds; at(): how much of it is in the frame, out so far, moved by x and z
    async function made(plan, { frameOf = plan } = {}) {
      const [a, b] = await Promise.all([plan, frameOf].map(plan => ask({ plan }))), of = (a, id) => { const p = a.parts.find(p => p.id === id); return posed(solid(lib, p), p); }, one = standin(lib, plan.cal, false), rounds = copies(lib, one, plan);
      const body = of(a, "drawer"), frame = of(b, "frame"), at = (out, x = 0, z = 0, man = body) => { const m = man.translate([x, -out, z]), v = common(frame, m); m.delete(); return v; }; return { plan, body, frame, rounds, clip: of(a, "clip"), at, slide: a.slide };
    }
    // What is wrong with how it runs
    function runs({ plan, body, frame, rounds, at, slide: { stop, free } }) {
      const wrong = [], { stop: s, size: [w, d], rail } = plan, steps = (a, b, n, good, what) => { for (let i = 0; i <= n; i++) { const out = a + (b - a) * i / n, v = good(out); if (v > 1e-3) { wrong.push(`${what}: ${v.toFixed(3)} mm³ at ${out.toFixed(2)}`); return; } } };
      steps(0, stop, 20, out => at(out) + at(out, 0, 0, rounds), "on its way to the stop"); for (const [x, z] of [[.38, 0], [-.38, 0], [0, .38]]) steps(0, stop - .1, 5, out => at(out, x, z), `moved by ${x} and ${z}`);      // with the drawer aside one leaning face is met a little sooner
      if (!(at(stop / 2, .5) > .01 && at(stop / 2, -.5) > .01 && at(stop / 2, 0, .5) > .01 && at(stop / 2, 0, -.05) > .01)) wrong.push("it has more play than 0.4, or doesn't rest on its ledges");
      // At the stop: on each side so much of the bump is behind the block, over its whole height, also with the drawer pushed away from that side
      const side = (x, right) => { const m = body.translate([x, -stop - 1, 0]), hit = frame.intersect(m), half = M.cube([w / 2, 2 * d, 600]).translate([right ? w / 2 : 0, -d, 0]), both = hit.intersect(half), { min, max } = both.boundingBox(), wide = both.isEmpty() || max[2] - min[2] < rail.high - .01 ? 0 : max[0] - min[0]; for (const q of [m, hit, half, both]) q.delete(); return wide; };
      const holds = [side(0, false), side(0, true), side(.4, false), side(-.4, true)]; if (holds.some((v, i) => Math.abs(v - (i < 2 ? 1.2 : .8)) > .02)) wrong.push(`at the stop ${holds.map(v => v.toFixed(2))} hold`); if (at(stop + .1) < .1) wrong.push("it goes past its stop");
      if (!(Math.abs(stop - s.way) < 1e-6 && free - stop >= free / 3 - 1e-6 && Math.abs(free - (d - 5.6)) < .02)) wrong.push(`a stop at ${stop} of ${free}`);
      const sum = (men, out, x = 0) => men.reduce((all, m) => all + at(out, x, 0, m), 0), bent = (way, short, use) => { const { men, clash } = pressed(body, plan, way, short); use(men, clash); for (const m of men) m.delete(); };
      bent(.5, 12, men => { if (!(sum(men, stop) > .05)) wrong.push("a pull lets the tongues slip in"); });      // drawn together, they hold each other
      for (const way of [.4, .8, 1.2]) bent(way, 12, men => { for (const x of [0, .35, -.35]) if (sum(men, stop - s.back, x) > 1e-3) wrong.push(`pushed in by ${s.back} the tongues are still caught, bent by ${way}, ${x} aside`); });
      for (const short of [7, 12]) bent(1.6, short, (men, clash) => { if (clash > 1e-3) wrong.push(`a pressed tongue is in the drawer by ${clash.toFixed(3)} mm³, pressed ${short} short`); for (const x of [0, .35, -.35]) steps(stop - s.back, free, 20, out => sum(men, out, x) + at(out, x, 0, rounds), `with its tongues pressed, ${x} aside`); });
      if (body.boundingBox().max[1] - free > 3 + 1e-3) wrong.push("it isn't out");
      const nose = s.bump.y + s.bump.long - 3 - .35; if (at(nose) > 1e-3) wrong.push("going in, the bump's slope doesn't lead it past the block"); if (!(at(nose - 1) > .1)) wrong.push("nothing to lead it past");
      for (const x of [[-25, 6.5], [w - 6.5, w + 25]]) { const finger = M.cube([x[1] - x[0], 17, 14]).translate([x[0], -14, 1]); if (at(0, 0, 0, finger) + common(body.translate([0, -stop, 0]), finger) > 1e-3) wrong.push("no room for a finger at a tongue"); }
      return wrong;
    }
    // The drawer with its tongues bent in, as levers held at their roots and pressed so far short of the bump, so that each bump moves by way: {men: its pieces, clash: how much of a tongue is in the rest of it}
    function pressed(body, { room, size: [w], front, stop: { tongue: k, bump } }, way, short) {
      const L = bump.y - k.y, a = L - short, bend = y => { const x = Math.max(0, y - k.y); return way * (x < a ? x * x * (3 * a - x) : a * a * (3 * x - a)) / (a * a * (3 * L - a)); }, men = [], zones = [-1, 1].map(side => { const from = side < 0 ? room[0] - 5 : room[2] - .2; return M.cube([5.2, k.long + .3, 4]).translate([from, k.y, front.z - .5]); });
      const rest = body.subtract(M.union(zones)); zones.forEach((zone, i) => {
        // the body's own side reaches into the zone by 0.2, and stays
        const all = body.intersect(zone).decompose(), mine = all.filter(m => { const { min, max } = m.boundingBox(); return i ? max[0] > room[2] + 1 : min[0] < room[0] - 1; }); for (const m of all) if (!mine.includes(m)) men.push(m);
        if (mine.length !== 1) throw new Error(`${mine.length} pieces where a tongue should be`);
        men.push(mine[0].refineToLength(1).warp(v => { v[0] += (i ? -1 : 1) * bend(v[1]); }));
      });
      const clash = men.reduce((sum, m) => sum + common(m, rest), 0) + men.reduce((sum, m, i) => sum + men.slice(0, i).reduce((s, n) => s + common(m, n), 0), 0); return { men: [rest, ...men], clash };
    }
    // Two drawers' frames and a clip between them: over each other, or beside
    function joined(low, other, beside) {
      const wrong = [], [w, d, h] = low.plan.size, { clip: k, groove } = low.plan, move = beside ? [w, 0, 0] : [0, 0, h], next = other.frame.translate(move), pin = low.clip, lie = beside ? pin.translate([-w / 2, 0, -h]).rotate([0, 90, 0]).translate([w, 0, h / 2]) : pin;
      const hits = [common(low.frame, next), common(low.frame, lie), common(next, lie)]; if (hits.some(v => v > 1e-3)) wrong.push(`${hits.map(v => v.toFixed(3))} mm³ in each other`);
      const { min, max } = lie.boundingBox(); if (min[1] < 3 - 1e-3 || max[1] > d + 1e-3) wrong.push("it stands out"); const pulled = v => { const m = next.translate(v), q = lie.translate(v.map(x => x / 2)), hit = common(low.frame, q) + common(m, q); m.delete(); q.delete(); return hit; };
      const [off, across] = beside ? [[1, 0, 0], [0, 0, 1]] : [[0, 0, 1], [1, 0, 0]], by = (v, x) => v.map(a => a * x); if (pulled(by(off, .5)) > 1e-3) wrong.push("it is tight"); if (!(pulled(by(off, .7)) > .1)) wrong.push("it doesn't hold"); if (!(pulled(by(across, .7)) > .1 && pulled(by(across, -.7)) > .1)) wrong.push("they can be aside"); if (pulled(by(across, .5)) > 1e-3) wrong.push("it is tight aside");
      if (!(low.plan.wall - groove.deep >= 2.2 - 1e-9) || !(k.long <= 40)) wrong.push("the groove's wall");
      for (const f of [low.frame, next]) { const into = by => { const m = lie.translate([0, by, 0]), v = common(f, m); m.delete(); return v; }; if (into(.49) > 1e-3 || !(into(.6) > .1)) wrong.push("pushed to the groove's end it isn't flush, or up to 0.5 behind the face"); } { const m = lie.translate([0, -.1, 0]); if (!(common(low.body, m) > .05)) wrong.push("the shut front doesn't keep it in"); m.delete(); } next.delete(); return wrong;
    }

    const bad = []; for (const c of ALL) for (const raw of [leastOf(c), size(108, 175, 90), shared(c)]) { const m = await made(planned(raw, c)); bad.push(...runs(m).map(s => `${c.name} ${m.plan.size}: ${s}`)); }
    { const m = await made(fit("drawer", count(500, 50), T["9mm-luger"])); bad.push(...runs(m).map(s => `500: ${s}`)); } none(t, "shut to its stop it touches nothing, there each bump meets its block by 1.2, and 0.8 at worst, a third is inside; with the tongues pressed it comes out, and it goes in again", bad);
    const first = await made(planned(shared(T["9mm-luger"]), T["9mm-luger"])), clips = []; for (const c of ALL) { const other = await made(planned(shared(c), c)); for (const beside of other.plan.size[2] === first.plan.size[2] ? [false, true] : [false]) clips.push([c.name, beside, joined(first, other, beside)], [c.name, beside, joined(other, first, beside)]); }
    for (const c of ALL) { const m = await made(fit("drawer", leastOf(c), c)); clips.push([`${c.name}, the least`, false, joined(m, m, false)], [`${c.name}, the least`, true, joined(m, m, true)]); }
    none(t, "a clip joins two frames flush, one over another and side by side, of two calibers and of the least", clips.filter(x => x[2].length).map(([name, beside, w]) => `${name}${beside ? " beside" : ""}: ${w}`)); ok(t, "both ways", clips.filter(x => x[1]).length > 10 && clips.length > 25, String(clips.length));

    // ---- these checks, judged: each has to see what is planted
    { const plan = fit("drawer", size(108, 175, 90), T["9mm-luger"]), { rail, stop, groove, clip } = plan, plant = async (drawer, frame = plan) => runs(await made({ ...plan, ...drawer }, { frameOf: frame }));
      const seen = (what, found, re) => ok(t, `${what} is seen`, found.some(s => re.test(s)), found[0]); same(t, "nothing wrong without", await plant({}), []);
      seen("a rail 0.5 higher", await plant({ rail: { ...rail, high: rail.high + .5 } }), /on its way/); seen("one 0.5 wider", await plant({ rail: { ...rail, wide: rail.wide + .5 } }), /on its way|moved by/); seen("a bump 1 mm shorter", await plant({ stop: { ...stop, bump: { ...stop.bump, out: .6 } } }), /hold/); seen("a stop 1 mm early", await plant({ stop: { ...stop, bump: { ...stop.bump, y: stop.bump.y - 1 }, tongue: { ...stop.tongue, y: stop.tongue.y - 1 } } }), /on its way/);
      seen("a tongue too thick to bend away", await plant({ stop: { ...stop, tongue: { ...stop.tongue, thick: 1.8 } } }), /in the drawer/);
      const turn = 2 * 1.2 * Math.tan(stop.lean * Math.PI / 180), other = { stop: { ...stop, lean: -stop.lean, bump: { ...stop.bump, y: stop.bump.y + turn }, tongue: { ...stop.tongue, y: stop.tongue.y + turn } } }; seen("faces that lean the other way", (await plant(other, { ...plan, ...other })).filter(s => /slip/.test(s)), /slip/);
      const open = await made({ ...plan, groove: { ...groove, long: 172 } }); const a = await made(plan), b = await made({ ...plan, groove: { ...groove, wide: groove.wide - .5, mouth: groove.mouth - .5 } }); seen("a groove 0.5 narrower", joined(a, b, false), /in each other|tight/); const loose = await made({ ...plan, clip: { ...clip, wide: clip.wide - 1, waist: clip.waist - 1 } }); seen("a clip 1 mm too thin", joined(loose, a, true), /hold/); seen("a groove that goes on behind the clip", joined(a, open, false), /groove's end/); }

    // ---- the name on the front
    { const L = { ...T["9mm-luger"], name: "LLLL", label: "L" }, face = async (raw, cal, name, want) => { const plan = fit("drawer", raw, cal), a = await ask({ plan }), p = a.parts[0], { w, top, lip, hood } = plan.front, man = solid(lib, p), part = man.intersect(M.cube([w - 3, 3, top - lip - hood - 2]).translate([1.5, hood - 1, 1])); letters(t, part.translate([0, -hood, 0]).rotate([-90, 0, 0]), name, want); same(t, "and nothing to say", a.says, []); none(t, "without supports", printable(p)); };
      await face(size(108, 175, 90), L, "the name on the front", 4); await face(count(50, 50), L, "on a small one", 4); await face(leastOf(L), { ...L, name: "L".repeat(30), label: "LL" }, "the label on the least", 2);
      const a = await ask({ plan: fit("drawer", leastOf(L), { ...L, name: "L".repeat(99), label: "L".repeat(99) }) }); same(t, "where neither fits it says so", a.says, ["There is no room for the name."]); const miss = []; for (const c of TABLE) for (const raw of [leastOf(c), shared(c)]) { const a = await ask({ plan: planned(raw, c) }); if (a.says.length) miss.push(`${c.name} ${Object.values(raw)}`); } console.log(`     without a name: ${miss.join("; ") || "none"}`); }

    const time = (from, to, most) => { const slow = times.filter(x => parseInt(x[1]) >= from && parseInt(x[1]) <= to).sort((a, b) => b[0] - a[0])[0]; ok(t, `${from} to ${to} rounds under ${most} s`, slow && slow[0] < most * 1000, slow && `the slowest ${Math.round(slow[0])} ms: ${slow[1]}`); }; time(1, 100, .5); time(101, 9999, 3);
  },
  async tray() {
    const t = "tray", { ask, lib, memory } = await worker(), wide = (w, d, more, id) => trayOf(w, d, { multiple: 1, ...more }, id);
    // ---- at today's size: the generator's own parts, within 1 mm³
    const HIS = { tray: "insert", cassette: "centre-cassette", "cassette-lid": "centre-cassette-lid", rail: "rail-columns" }, kinds = TABLE.flatMap(c => [[c, false], [c, true]]), truth = await Promise.all(kinds.map(([c, foam]) => truthOf("insert", c.id, `foam=${+foam}`))), off = [], coarse = []; let worst = 0;
    for (const [i, [c, foam]] of kinds.entries()) {
      const plan = wide(86, 251, { multiple: TRAY.calibers[c.id].today.count, foam }, c.id), is = `${c.name} ${foam ? "Foam" : "Standard"}`, his = await truth[i], a = await ask({ plan }); if (a.error || !a.parts.length || plan.count !== his.count) { off.push(`${is}: ${a.error || `${plan.count}, ${a.parts.length} parts`}`); continue; }
      const mine = Object.fromEntries(a.parts.filter(p => !p.cut).map(p => { const m = solid(lib, p), q = posed(m, p); m.delete(); return [p.id, q]; })), sheet = a.parts.find(p => p.cut); if (sheet) padsOf(lib, plan, sheet.cut).forEach((m, k) => { mine[`pad ${k}`] = m; });
      const names = { ...HIS, ...(foam && { "pad 0": "foam-pad-front", "pad 1": "foam-pad-back" }) }; if (Object.keys(mine).join() !== Object.keys(names).join()) off.push(`${is}: ${Object.keys(mine)}`);
      for (const [name, file] of Object.entries(names)) { if (!mine[name]) continue; const other = solid(lib, his.read(file)), far = mine[name].volume() + other.volume() - 2 * common(mine[name], other); worst = Math.max(worst, far); if (!(far < 1)) off.push(`${is}, ${name}: ${far.toFixed(2)} mm³`); other.delete(); }
      const b = await ask({ plan, fine: false }), box = p => p.P && JSON.stringify(["min", "max"].map(k => { const m = solid(lib, p), v = m.boundingBox()[k].map(x => x.toFixed(2)); m.delete(); return v; })); if (b.error || b.fine || !a.fine || b.parts.some((p, k) => box(p) !== box(a.parts[k])) || b.parts[0].I.length > a.parts[0].I.length * .6) coarse.push(is);
      for (const m of Object.values(mine)) m.delete();
    }
    none(t, "today's trays, cassettes, columns and pads are the generator's, within 1 mm³", off); ok(t, "at most", worst < 1, `${worst.toFixed(3)} mm³`); none(t, "the coarse ones are as large, with fewer faces", coarse);
    // ---- any other size: built and put together
    const wrong = [], times = []; let parts = 0;
    async function look(c, w, d, more = {}, data) {
      const plan = Fit.plan("insert", { width: w, depth: d, multiple: 1, ...more }, c, data || TRAY), is = `${c.name} ${w} × ${d} ${JSON.stringify(more)}`; if (plan.error) { wrong.push(`${is}: ${plan.error}`); return; }
      const t0 = performance.now(), a = await ask({ plan, ...(data && { data: { insert: data } }) }); times.push([performance.now() - t0, is]); if (a.error) { wrong.push(`${is}: ${a.error}`); return; } parts += a.parts.length;
      wrong.push(...together(lib, plan, a, data).map(s => `${is}: ${s}`));
    }
    const [nine, small, long] = ["9mm-luger", "22-lr", "308-win"].map(id => T[id]), bare = { silica: false }, hard = { foam: false };
    for (const c of TABLE) { const w = c === long ? 52 : 44, deep = +/least ([\d.]+) mm deep/.exec(wide(w, w, bare, c.id).error)[1]; await look(c, w, deep, bare); await look(c, 60, 100, { ...bare, ...hard }); await look(c, 84.5, 84.5); }
    for (const silica of [true, false]) for (const foam of [true, false]) await look(nine, 120, 180, { silica, foam, multiple: 50 }); await look(small, 120, 180, { ...bare, multiple: 50 }); await look(long, 120, 180, hard); await look(T["45-acp"], 120, 180);
    for (const [w, d] of [[200, 150], [147, 190], [90, 201]]) for (const silica of [true, false]) await look(nine, w, d, { silica }); await look(T["45-acp"], 86, 251, bare); await look(long, 147, 260, bare); await look(nine, 256, 256, hard);
    await look(nine, 300, 400, { ...bare, ...hard, multiple: 50 }); await look(small, 300, 400, { multiple: 50 }); await look(long, 400, 400);
    const data = withEighth(); await look({ ...EIGHTH, label: "MADE UP" }, 110, 200, {}, data); await look({ ...EIGHTH, label: "MADE UP" }, 110, 220, bare, data);
    // The other way round, wider than deep, where a box is too shallow; each at its least, which is 84.5 wide
    for (const c of TABLE) { const [, deep] = /at least ([\d.]+) mm deep/.exec(wide(84.5, 60, {}, c.id).error), plan = wide(84.5, +deep, {}, c.id); if (!(plan.size?.[0] > plan.size?.[1])) wrong.push(`${c.name}: no tray 84.5 × ${deep}`); await look(c, 84.5, +deep); } await look(small, 64, 200, hard); await look(nine, 400, 70);
    // Depths and widths where a pin's boss or a wall only touches a rib (every 22 mm): a tray there was open along that line
    for (const [id, w, d, more] of [["9mm-luger", 86, 201, {}], ["38-tpc", 86, 201, hard], ["45-acp", 86, 201, {}], ["308-win", 150, 201, bare], ["9mm-luger", 146.5, 201, hard], ["357-mag", 148, 179, {}], ["45-acp", 171, 223, hard], ["38-spl", 251, 311, {}]]) await look(T[id], w, d, more);
    none(t, "each part is closed, in one piece and as large as the plan says; in a stack nothing is in the way, and every pin stands in a hole", wrong); ok(t, "parts made", parts > 130, String(parts));
    times.sort((a, b) => b[0] - a[0]); console.log(`     the slowest here: ${times.slice(0, 3).map(([ms, is]) => `${(ms / 1000).toFixed(1)} s ${is}`).join("; ")}; ${(memory() / 1048576).toFixed(0)} MB of memory`);
    // ---- and a few dozen at random: only built, which stops at an open part or one in pieces. Every other one as deep as a rib's edge
    let seed = 20270103; const random = (lo, hi) => { seed = Math.imul(seed ^ seed >>> 15, 2246822519) + 0x6D2B79F5 | 0; return lo + (seed >>> 0) % (hi - lo + 1); }, open = [];
    for (let i = 0; i < 42; i++) { const c = TABLE[i % 7], box = [random(169, 400) / 2, i % 2 ? 22 * random(4, 10) + 3 : random(169, 500) / 2], more = { silica: i % 3 > 0, foam: i % 5 > 1 }, a = await ask({ plan: wide(...box, more, c.id), fine: i % 4 > 0 }); if (a.error) open.push(`${c.name} ${box.join(" × ")} ${JSON.stringify(more)}: ${a.error}`); }
    none(t, "42 boxes at random can be made", open);
    // ---- and the judge, judged: a tray with something a little wrong is found
    const plan = wide(120, 180, { silica: false }), a = await ask({ plan, data: { insert: TRAY } }), now = together(lib, plan, a), tray = a.parts[0], rail = a.parts.find(p => p.id === "rail"), other = (part, more) => ({ ...a, parts: a.parts.map(p => p === part ? { ...p, ...more } : p) }), found = {
      "a column 0.5 to the side": other(rail, { places: rail.places.map(([x, y, z], i) => [x + (i ? 0 : .5), y, z]) }), "a column left out": other(rail, { places: rail.places.slice(1) }), "a column 0.2 higher": other(rail, { places: rail.places.map(([x, y, z]) => [x, y, z + .2]) }), "a tray 0.2 longer": other(tray, { P: tray.P.map((v, i) => i % 3 === 1 ? v * 1.0012 : v) }) };
    same(t, "one that is right passes", now, []); none(t, "one that isn't doesn't", Object.entries(found).filter(([, a]) => !together(lib, plan, a).length).map(([name]) => name));
  },
  async drawer() {
    const t = "drawer", { ask, lib, memory } = await worker(), both = (size, id, front, i) => [true, false].map(silica => ({ size, id, front, silica, foam: silica === !!(i % 2) }));
    // ---- against the generator's own, within 1 mm³: today's size, every caliber, Standard and Foam, either front; then the sizes of the plan, with the cassette and without
    const TODAYS = [108, 175, 90], KNOB = [[[108, 175, 45], "9mm-luger"], [[150, 175, 90], "308-win"], [[108, 150, 45], "22-lr"], [[140, 200, 45], "45-acp"], [[120, 225, 96], "357-mag"], [[155, 225, 90], "38-spl"], [[115, 160, 90], "38-tpc"], [[115, 225, 54], "9mm-luger"], [[108, 175, 54], "357-mag"], [[120, 175, 53], "357-mag"], [[120, 200, 100], "308-win"], [[120, 200, 100], "9mm-luger"]];
    const PULL = [[[86, 150, 60], "38-spl"], [[86, 225, 45], "22-lr"], [[180, 150, 45], "9mm-luger"], [[140, 225, 60], "357-mag"], [[86, 150, 90], "45-acp"], [[86, 200, 100], "308-win"], [[125, 175, 90], "308-win"], [[180, 225, 45], "45-acp"]];
    const POSTS = [[[113.5, 151, 90], "22-lr", false], [[133.5, 151.5, 47.5], "9mm-luger", false], [[174, 155, 45], "9mm-luger", true], [[148.5, 171, 46], "45-acp", true], [[93, 194.5, 100], "38-spl", false]];      // where the browser's posts stand elsewhere
    const jobs = [...TABLE.flatMap(c => [true, false].flatMap(foam => ["knob", "pull"].map(front => ({ id: c.id, size: TODAYS, silica: true, foam, front })))), ...["9mm-luger", "357-mag"].flatMap((id, i) => both(TODAYS, id, "knob", i).slice(1)), ...[["knob", KNOB], ["pull", PULL]].flatMap(([front, all]) => all.flatMap(([size, id], i) => both(size, id, front, i))), ...POSTS.map(([size, id, silica], i) => ({ size, id, silica, front: "pull", foam: i % 2 > 0 }))];
    const off = [], moved = [], coarse = [], most = {}, truth = jobs.map(j => { const plan = sliderOf(frame(...j.size, { foam: j.foam, front: j.front, silica: j.silica, multiple: 1 }), j.id), ready = j.size === TODAYS ? sliderOf(frame(...j.size, { foam: j.foam, front: j.front, silica: j.silica }), j.id) : plan; return { plan: ready, ready: j.size === TODAYS && j.silica, is: `${T[j.id].name} ${j.size.join(" × ")} ${j.foam ? "Foam" : "Standard"} ${j.front}${j.silica ? "" : " bare"}`, his: ready.error ? null : truthOf("drawer", j.id, ...j.size.map((v, i) => `${["width", "depth", "height"][i]}=${v}`), `count=${ready.each}`, `foam=${+j.foam}`, `front=${j.front}`, `silica=${+j.silica}`) }; });
    truth.forEach(v => v.his?.catch(() => {}));
    for (const { plan, is, ready, his: soon } of truth) {
      if (plan.error) { off.push(`${is}: ${plan.error}`); continue; } const his = await soon, a = await ask({ plan }); if (a.error || !a.parts.length) { off.push(`${is}: ${a.error || "no parts"}`); continue; }
      const swaps = [], far = farFrom(lib, plan, a, his, ready ? null : swaps); moved.push(...swaps.map(n => ({ ...n, is }))); for (const [id, v] of Object.entries(far)) { if (v > (most[id]?.[0] ?? -1)) most[id] = [v, is]; if (!(v < 1)) off.push(`${is}, ${id}: ${v.toFixed(2)} mm³`); }
      const names = new Set(a.parts.map(p => p.cut ? "foam-pad" : fileOf(plan, p.id))), left = his.names.filter(n => !names.has(n)); if (left.length || a.says.length) off.push(`${is}: without ${left}; ${a.says}`); off.push(...madeRight(lib, plan, a).map(w => `${is}, ${w}`));
      const b = await ask({ plan, fine: false }), box = p => p.P && JSON.stringify(["min", "max"].map(k => { const m = solid(lib, p), v = m.boundingBox()[k].map(x => x.toFixed(2)); m.delete(); return v; })); if (b.error || b.fine || !a.fine || b.parts.length !== a.parts.length || b.parts.some((p, k) => box(p) !== box(a.parts[k]))) coarse.push(`${is} ${b.error || ""}`);
    }
    none(t, `every part is the generator's, within 1 mm³, in ${jobs.length} drawers`, off); for (const [id, [v, is]] of Object.entries(most)) console.log(`     ${id}: ${v.toFixed(2)} mm³ at most, ${is}`); none(t, "the coarse ones are as large", coarse);
    console.log(`     with posts elsewhere that carry as well: ${moved.length} of ${jobs.length}; from under the deck to one on average at most ${Math.max(0, ...moved.map(n => n.far[0] - n.was[0])).toFixed(3)} mm farther than the generator's, and ${Math.max(0, ...moved.map(n => n.far[1] - n.was[1])).toFixed(2)} at the widest gap; more posts than it has: ${moved.filter(n => n.posts !== n.other).map(n => `${n.is}, ${n.posts}, not ${n.other}`).join("; ") || "none"}`);
    // ---- named and standing as the ready-made ones in config.json, and as many
    const ready = Object.values(JSON.parse(read("products/cartridge-slider/config.json")).versions)[0], where = [];
    for (const [id, foam] of [["9mm-luger", true], ["308-win", false]]) { const c = expandCal(ready.calibers.find(c => c.id === id), ready.templates, foam ? "foam" : "insert"); for (const front of ["knob", "pull"]) {
      const { parts } = await ask({ plan: sliderOf(frame(...TODAYS, { foam, front }), id) }), key = list => list.map(at => at.map(v => (Math.round(v * 100) / 100 + 0).toFixed(2)).join()).sort().join(" ");
      for (const p of parts.filter(p => p.group === "set" && p.id !== "clip")) { const lowest = p.id === "tray" ? [{ name: "Tray", at: [-4.3, 3.2, 0] }] : c.parts.filter(q => q.id === p.id && (!q.front || q.front === front)), his = lowest.length === p.qty ? lowest : c.drawers.flatMap(by => lowest.map(q => ({ ...q, at: q.at.map((v, k) => v + by[k]) }))), mine = p.cut ? (p.places || [p.at]) : standing(lib, p).map(m => { const { min } = m.boundingBox(); m.delete(); return min; }), moved = mine.map(at => at.map((v, k) => v + SLIDER.sizes.at[k])); if (key(moved) !== key(his.map(q => q.at)) || his.some(q => q.name !== p.name) || p.qty !== his.length) where.push(`${id} ${front} ${p.id}: ${p.qty} ${p.name} at ${key(moved)}, not ${his.length} ${his[0]?.name} at ${key(his.map(q => q.at))}`); } } }
    none(t, "named as the ready-made ones, as many, and in their places", where);
    // ---- the pad's sheet (his has three decimals: along 2 m of holes that is 1 mm²) is the generator's: pad and strip, diameters and line, and what it says
    const sheets = await inSlider(["import build as B, module as M, drawer as D, pathlib", `out = pathlib.Path(${JSON.stringify(SCRATCH)})`, "said = {}", "for c in M.CALIBERS:", "    cal = M.caliber(c); B.pad_svg(out / 'pad.svg', cal, D.pad(cal)); said[c] = (out / 'pad.svg').read_text()", "print(json.dumps(said))"]), sheet = [], note = svg => /<!--([^]*?)-->/.exec(svg)[1].trim();
    for (const [id, his] of Object.entries(sheets)) {
      const svg = (await ask({ plan: sliderOf(frame(...TODAYS), id) })).parts.at(-1).cut, [a, b] = [svg, his].map(sheetPaths); if (note(svg) !== note(his)) sheet.push(`${id}: ${note(svg)}`); if (a.length !== b.length || a.some((p, i) => p.style !== b[i].style)) { sheet.push(`${id}: ${a.length} paths, not ${b.length}`); continue; }
      a.forEach((p, i) => { const [m, n] = [p, b[i]].map(q => lib.CrossSection.evenOdd(q.loops)), x = m.subtract(n), y = n.subtract(m), far = x.area() + y.area(); if (!(far < 1.5)) sheet.push(`${id}, path ${i + 1}: ${far.toFixed(2)} mm²`); [m, n, x, y].forEach(c => c.delete()); });
    }
    none(t, "the pad's sheet is the generator's, its strip, its numbers and its words too", sheet);
    // ---- a caliber that isn't in the table, with its own numbers; and one whose name can't be written
    const data = await eighthSlider(), EIGHTH_IS = { ...EIGHTH, label: ".45 LAMP" }, wrong = []; let made = 0;
    async function look(c, raw, fine, more) {
      const plan = Fit.plan("drawer", { by: "size", multiple: 1, ...raw }, c, more || SLIDER), is = `${c.name} ${JSON.stringify(raw)}${fine ? "" : " coarse"}`; if (plan.error) return plan.error; const a = await ask({ plan, fine, ...(more && { data: { drawer: more } }) }); if (a.error) { wrong.push(`${is}: ${a.error}`); return ""; } made++;
      wrong.push(...madeRight(lib, plan, a).map(s => `${is}: ${s}`)); return a;
    }
    for (const foam of [true, false]) for (const [front, w] of [["knob", 115], ["pull", 100]]) { const a = await look(EIGHTH_IS, frame(w, 190, 90, { front, foam }), true, data); if (!a.parts || a.says.length) wrong.push(`the eighth: ${a.says || a}`); } { const a = await look({ ...EIGHTH, label: "WÜ" }, frame(110, 175, 90), true, data); if (a.says?.length !== 1 || !/can’t be cut/.test(a.says)) wrong.push(`a name that can't be written: ${a.says}`); } await ask({ plan: { kind: "nothing" }, data: { drawer: SLIDER } });
    // ---- a name too wide for its card, a narrow pull card or a knob front's, is cut smaller, or only its first word; the same as the generator's, and never over the card's margins
    const LONG = [".45 WIN MAG", "300 WIN MAG", ".45 WIN MAG SPL TPC ACP 22 LR"], names = [["308-win", [86, 175, 90]], ["357-mag", [86, 175, 90]], ["357-mag", [95, 175, 90]], ...["22-lr", "38-spl"].flatMap(id => LONG.map(label => [id, [86, 175, id === "22-lr" ? 45 : 90], label]))].map(v => ["pull", ...v]), narrow = [];
    names.push(["knob", "357-mag", [108, 175, 54]], ["knob", "357-mag", [120, 175, 53]], ...["9mm-luger", "38-spl"].flatMap(id => LONG.map(label => ["knob", id, [108, 175, 90], label])));
    const cards = await Promise.all(names.map(([front, id, size, label]) => inSlider(["import module as M, front as F, dataclasses", `cal = M.caliber("${id}")`, `cal = dataclasses.replace(cal, label=${JSON.stringify(label || "")} or cal.label)`, `s = F.seat(cal.bay, "${front}")`, `print(json.dumps([(s.x1, F.LABEL_RIGHT if '${front}' == 'knob' else F.MARGIN[cal.bay][1])] + [(lambda m: [m.vert_properties[:, :3].ravel().tolist(), m.tri_verts.ravel().tolist()])(F.card(cal, '${front}', foam).to_mesh()) for foam in (False, True)]))`], { SLIDER_SIZE: size.join() })));
    for (const [i, [front, id, size, label]] of names.entries()) for (const foam of [false, true]) {
      const c = TABLE.find(c => c.id === id), plan = Fit.plan("drawer", { by: "size", multiple: front === "knob" ? 50 : 1, ...frame(...size, { front, foam }) }, label ? { ...c, label } : c, SLIDER), a = await ask({ plan }), is = `${front} ${label || id} ${size}${foam ? " foam" : ""}`, p = a.parts?.find(p => p.id === `card-${front}`); if (!p) { narrow.push(`${is}: ${a.error || plan.error}`); continue; }
      const [[x1, free], ...both] = cards[i], [P, I] = both[+foam], his = solid(lib, { P: new Float32Array(P), I: new Uint32Array(I) }), here = his.translate([-SLIDER.sizes.at[0], -SLIDER.sizes.at[1], -SLIDER.sizes.at[2]]), [mine] = standing(lib, p), far = mine.volume() + here.volume() - 2 * common(mine, here), { min } = mine.boundingBox();
      if (!(far < 1)) narrow.push(`${is}: ${far.toFixed(2)} mm³ off`); narrow.push(...madeRight(lib, plan, a).map(w => `${is}: ${w}`));
      const face = mine.rotate([90, 0, 0]), cut = face.slice(min[1] + .2), right = x1 - SLIDER.sizes.at[0] - cut.bounds().max[0]; if (!(right > free - .02)) narrow.push(`${is}: its letters end ${right.toFixed(2)} from the edge, not ${free}`);      // the letters alone: they stand on the face
      [his, here, mine, face, cut].forEach(x => x.delete());
    }
    none(t, `a name too wide for its card is cut smaller, as the generator cuts it, on ${2 * names.length} cards`, narrow);
    // ---- many sizes at random, most of them coarse: each part closed, in one piece, as large as its bed says and as often as it stands somewhere
    let seed = 20270104, tries = 0; const random = (lo, hi) => { seed = Math.imul(seed ^ seed >>> 15, 2246822519) + 0x6D2B79F5 | 0; return lo + (seed >>> 0) % (hi - lo + 1); }, start = made;
    while (made - start < 240 && tries++ < 4000) { const i = made - start, half = i % 3 ? 1 : 2; await look(TABLE[i % 7], frame(random(86 * half, 180 * half) / half, random(150 * half, 225 * half) / half, [45, 90, 90, random(45, 60), random(90, 100)][random(0, 4)], { front: i % 2 ? "knob" : "pull", foam: random(0, 1) > 0, silica: random(0, 2) > 0 }), i % 5 === 0); }
    none(t, `parts closed, in one piece and as large as the plan says, in ${made} drawers`, wrong); ok(t, "a few hundred of them", made > 240, `${made}, ${(memory() / 1048576).toFixed(0)} MB of memory`);
    // ---- and the judge, judged: a tray that lacks a post is found, also where the widest gap stays as it is; and a post in a round's way
    { const plan = sliderOf(frame(174, 155, 45, { foam: false, front: "pull", multiple: 1 })), { parts } = await ask({ plan }), [[tray], [deck]] = ["tray", "hole-deck"].map(id => standing(lib, parts.find(p => p.id === id))), { min, max } = deck.boundingBox(), z = min[2] - .2, over = [min[0], min[1], max[0], max[1]], posts = postsIn(tray, z);
      const without = k => { const [x, y, r] = posts[k], less = tray.subtract(lib.Manifold.cylinder(200, r + .05, r + .05).translate([x, y, 2 - SLIDER.sizes.at[2]])); return carried(lib, less, tray, z, over); }, all = posts.map((_, k) => without(k)), blind = all.filter(n => n && n.far[1] <= n.was[1] + WIDER[1]).length;
      ok(t, "a tray that lacks any one of its posts is found", asWell(carried(lib, tray, tray, z, over)) && !all.some(asWell) && all.every(n => !n || n.far[0] > n.was[0] + WIDER[0]), `${posts.length} tried; ${blind} leave the widest gap as it is`);
      const [x, y] = plan.holes[20], bad = tray.add(lib.Manifold.cylinder(z + .2 - 2, 1.5, 1.5, 32).translate([x, y, 2])); ok(t, "a post in a round's way is found", !inTheWay(plan, tray).length && inTheWay(plan, bad).length === 1); }
    // ---- and the judge, judged: a kit that isn't the same on both sides of a plane is refused
    const bent = structuredClone(SLIDER); bent.kit.runner.grow.y[0][0] = 13.2; const no = await ask({ plan: sliderOf(frame(108, 200, 45)), data: { drawer: bent } }); ok(t, "a plane where a piece changes is refused", /runner is not the same on both sides of y 13.2/.test(no.error), no.error || "made");
  },
  async together() {
    const t = "together", { ask, lib } = await worker(), wrong = [], top = [0, ""], KNOB = [[[108, 175, 90], "9mm-luger"], [[108, 175, 90], "308-win"], [[115, 225, 90], "38-tpc"], [[108, 150, 45], "22-lr"], [[108, 175, 45], "45-acp"], [[140, 225, 45], "9mm-luger"], [[155, 150, 90], "308-win"], [[155, 225, 90], "357-mag"], [[108, 175, 54], "38-spl"], [[120, 200, 96], "38-spl"]];
    const PULL = [[[86, 150, 90], "22-lr"], [[115, 150, 90], "9mm-luger"], [[86, 225, 45], "38-tpc"], [[180, 150, 45], "45-acp"], [[180, 225, 45], "9mm-luger"], [[140, 225, 60], "357-mag"], [[86, 200, 100], "308-win"], [[86, 175, 90], "357-mag"], [[125, 175, 90], "38-spl"], [[108, 175, 60], "357-mag"]];
    const today = (await ask({ plan: sliderOf(frame(108, 175, 90)) })).parts.find(p => p.id === "frame"), jobs = [["knob", KNOB], ["pull", PULL]].flatMap(([front, all]) => all.flatMap(([size, id], i) => [true, false].map(silica => ({ size, id, front, silica, foam: silica === !!(i % 2) }))));
    const all = jobs.map(j => { const plan = sliderOf(frame(...j.size, { foam: j.foam, front: j.front, silica: j.silica, multiple: 1 }), j.id); return { ...j, plan, is: `${T[j.id].name} ${j.size.join(" × ")} ${j.foam ? "Foam" : "Standard"} ${j.front}${j.silica ? "" : " bare"}`, his: plan.error ? null : truthOf("drawer", j.id, ...j.size.map((v, i) => `${["width", "depth", "height"][i]}=${v}`), `count=${plan.each}`, `foam=${+j.foam}`, `front=${j.front}`, `silica=${+j.silica}`, "moving=1") }; }); all.forEach(v => v.his?.catch(() => {}));
    for (const { plan, size, is, his } of all) { if (plan.error) { wrong.push(`${is}: ${plan.error}`); continue; } const a = await ask({ plan }); if (a.error) { wrong.push(`${is}: ${a.error}`); continue; } const { most, bad } = goes(lib, plan, a, await his, size[0] === 108 && size[1] === 175 && size[2] !== 90 && today); wrong.push(...bad.map(b => `${is}: ${b}`)); if (most[0] > top[0]) { top[0] = most[0]; top[1] = `${is}, ${most[1]}`; } }
    none(t, `shut, pulled to both stops, unlocked, stacked and clipped: nothing in anything's way, and the stops hold, in ${all.length} drawers`, wrong); console.log(`     the most that two parts share: ${top[0].toFixed(3)} mm³, ${top[1]}`);
    // ---- and the judge, judged: each of these is a little wrong
    const { plan, his } = all.find(v => v.front === "knob" && v.size[2] === 45 && v.silica), a = await ask({ plan }), shift = (id, by) => ({ ...a, parts: a.parts.map(p => p.id !== id ? p : { ...p, at: p.at.map((v, k) => v + by[k]), ...(p.places && { places: p.places.map(at => at.map((v, k) => v + by[k])) }) }) }), truth = await his;
    const found = { "a tray 0.4 to the side": shift("tray", [.4, 0, 0]), "a runner 0.5 higher": shift("runner", [0, 0, .5]), "springs 4 mm further back": shift("runner-spring", [0, 4, 0]), "a bolt 0.5 further out": shift("bolt-left", [-.5, 0, 0]), "clips 1 mm to the side": shift("clip", [1, 0, 0]), "a frame 0.5 wider": { ...a, parts: a.parts.map(p => p.id === "frame" ? { ...p, P: p.P.map((v, i) => i % 3 ? v : v * (1 + .5 / plan.frame[0])) } : p) } };
    none(t, "what is a little wrong is found", Object.entries(found).filter(([, b]) => !goes(lib, plan, b, truth).bad.length).map(([name]) => name));
  },
  async can() {
    const t = "can", { ask, lib, memory } = await worker(), lone = T["308-win"], small = T["22-lr"], nine = T["9mm-luger"];
    // ---- at today's count, and at some others: the generator's own parts, within 1 mm³
    const HIS = { base: "base", lid: "lid", inlay: "inlay", ring: "ring", "lock-test-base": "test-lock-base", "lock-test-lid": "test-lock-lid" }, kinds = [...TABLE.flatMap(c => [true, false].map(ring => [c, 0, ring])), ...[[nine, 1], [nine, 6], [nine, 50], [small, 60], [small, topOf(small.id)], [lone, topOf(lone.id)], [T["357-mag"], 3]].map(([c, n]) => [c, n, true])];
    const truth = await Promise.all(kinds.map(([c, n, ring]) => truthOf("pocket", c.id, `count=${n}`, `ring=${+ring}`))), off = [], coarse = []; let worst = 0;
    for (const [i, [c, n, ring]] of kinds.entries()) {
      const plan = canOf(n || CAN.calibers[c.id].today, { ring }, c.id), is = `${c.name} ${n || "today's"} ${ring ? "ring" : "plain"}`, his = await truth[i], a = await ask({ plan }); if (a.error || !a.parts.length || plan.count !== his.count) { off.push(`${is}: ${a.error || `${plan.count}, ${a.parts.length} parts`}`); continue; }
      const mine = shutCan(lib, plan, a); if (Object.keys(mine).map(id => HIS[id]).sort().join() !== [...his.names].sort().join()) off.push(`${is}: ${Object.keys(mine)}`);
      for (const [id, man] of Object.entries(mine)) { const other = solid(lib, his.read(HIS[id])), far = man.volume() + other.volume() - 2 * common(man, other); worst = Math.max(worst, far); if (!(far < 1)) off.push(`${is}, ${id}: ${far.toFixed(2)} mm³`); other.delete(); man.delete(); }
      const b = await ask({ plan, fine: false }), box = p => { const m = solid(lib, p), { min, max } = m.boundingBox(); m.delete(); return [...min, ...max]; }, near = (p, q) => box(p).every((v, k) => Math.abs(v - box(q)[k]) < .25); if (b.error || b.fine || !a.fine || b.parts.some((p, k) => !near(p, a.parts[k])) || b.parts[0].I.length > a.parts[0].I.length * .7) coarse.push(`${is} ${b.error || ""}`);
    }
    none(t, "the parts are the generator's, within 1 mm³", off); ok(t, "at most", worst < 1, `${worst.toFixed(3)} mm³`); none(t, "the coarse ones are as large, with fewer faces", coarse);
    // ---- put together: shut, open and between
    const wrong = [], data = eighthCan(), look = async (c, count, ring = true, data) => { const plan = Fit.plan("pocket", { count, ring }, c, data || CAN), a = plan.error ? plan : await ask({ plan, ...(data && { data: { pocket: data } }) }); wrong.push(...(a.error ? [a.error] : turnedCan(lib, plan, a, data)).map(s => `${c.name} ${count}${ring ? "" : " plain"}: ${s}`)); };
    for (const n of [1, 6, 20, 30, 50, 56]) await look(nine, n); for (const n of [50, 100, topOf(small.id)]) await look(small, n); for (const n of [1, topOf(lone.id)]) await look(lone, n); await look(T["357-mag"], 3); for (const [c, n] of [[nine, 30], [small, 1], [lone, 20]]) await look(c, n, false);
    for (const n of [1, 15, topOf("made-up", data)]) await look({ ...EIGHTH, label: "MADE UP" }, n, true, data); await ask({ plan: canOf(1), data: { pocket: CAN } });
    none(t, "each part is closed and in one piece; nothing is in the way from open to shut, three lugs hold the lid, and one can stands on another", wrong);
    // ---- the generator's own checks on the page's parts
    const sizes = [[nine, 20], [small, 56], [lone, 1]], said = await Promise.all(sizes.map(async ([c, count]) => {
      const out = path.join(SCRATCH, `looks-${c.id}-${count}`), plan = canOf(count, {}, c.id), a = shutCan(lib, plan, await ask({ plan })), b = shutCan(lib, plan, await ask({ plan: canOf(count, { ring: false }, c.id) })), parts = {}; fs.mkdirSync(out);
      for (const [name, man] of [["base-plain", b.base], ...Object.entries(a).map(([id, man]) => [HIS[id], man])]) { const { P, I } = meshOf(man); parts[name] = { corners: P.length / 3, triangles: I.length / 3 }; fs.writeFileSync(path.join(out, `${name}.bin`), Buffer.concat([P, I].map(x => Buffer.from(x.buffer, x.byteOffset, x.byteLength)))); } for (const man of [...Object.values(a), ...Object.values(b)]) man.delete();
      fs.writeFileSync(path.join(out, "parts.json"), JSON.stringify({ parts })); return new Promise(done => execFile("python3", ["tools/custom_truth.py", "--looks", out, c.id, `count=${count}`], { cwd: root }, (e, told, err) => done(e ? told + err.slice(-900) || "failed" : "")));
    })); none(t, "the can's own checks, of 9mm 20, .22 56 and .308 1", said.filter(Boolean));
    // ---- a can of every tenth count, which stops at an open part or one in pieces; with the ring or plain, whole or coarse in turn
    const open = []; let many = 0; for (const c of TABLE) for (let n = 1; n <= topOf(c.id); n++, many++) if (n % 10 === c.name.length % 10 || n === topOf(c.id)) { const a = await ask({ plan: canOf(n, { ring: many % 2 > 0 }, c.id), fine: many % 3 > 0 }); if (a.error) open.push(`${c.name} ${n}: ${a.error}`); } none(t, "every tenth count can be made", open);
    // ---- the name on a small can, and one that can't be cut
    const words = async (label, count) => { const plan = { ...canOf(count), label }, a = await ask({ plan }), v = shutCan(lib, plan, a).lid.volume(); return [v, a.says]; }, [both1, short1] = [await words("9MM LUGER", 1), await words("9MM", 1)], [both30, short30] = [await words("9MM LUGER", 50), await words("9MM", 50)];
    ok(t, "where the letters would be too low to read only the number is on it", Math.abs(both1[0] - short1[0]) < 1e-3 && both30[0] < short30[0] - 1, JSON.stringify([both1[0] - short1[0], both30[0] - short30[0]])); same(t, "a character that isn't there is said", (await words("9мм", 12))[1], ["The name has a character that can’t be cut here."]);
    // ---- and the judge, judged
    const plan = canOf(20), a = await ask({ plan }), [base, lid] = a.parts, other = (part, by) => ({ ...a, parts: a.parts.map(p => p === part ? { ...p, at: p.at.map((v, i) => v + by[i]) } : p) }), cutLid = (() => { const { z } = CAN.calibers["9mm-luger"], { clear, up, lug, lid_land } = CAN.sizes, y = z.slope + clear - up, m = solid(lib, lid), n = m.subtract(lib.Manifold.cylinder(lid_land + lug + .2, plan.r.skirt, plan.r.skirt, 180).translate([plan.across / 2, plan.across / 2, z.top - y - lug - .1])); return { ...a, parts: a.parts.map(p => p === lid ? { ...p, ...meshOf(n) } : p) }; })();
    same(t, "one that is right passes", turnedCan(lib, plan, a), []); none(t, "one that isn't doesn't", Object.entries({ "a lid 0.5 to the side": other(lid, [.5, 0, 0]), "a lid 0.3 lower": other(lid, [0, 0, -.3]), "a lid 0.6 higher": other(lid, [0, 0, .6]), "an inlay 0.4 higher": other(a.parts[2], [0, 0, .4]), "a lid without lugs": cutLid }).filter(([, a]) => !turnedCan(lib, plan, a).length).map(([name]) => name));
    console.log(`     ${(memory() / 1048576).toFixed(0)} MB of memory`);
  },
};

// ------------------------------------------------------------------ our current tray, its sums
const TRAY = JSON.parse(read("products/cartridge-inserts/custom.json")); require("../viewer/fit-tray.js");
const trayOf = (width, depth, more = {}, id = "9mm-luger", data = TRAY) => Fit.plan("insert", { width, depth, multiple: 50, ...more }, T[id], data);
const SCRATCH = fs.mkdtempSync(path.join(os.tmpdir(), "custom-")); process.on("exit", () => fs.rmSync(SCRATCH, { recursive: true, force: true }));
const python = (...args) => execFileSync("python3", args, { cwd: root, stdio: ["ignore", "ignore", "inherit"] });
// The trays' numbers for a table of ammo sizes with a made-up eighth in it, as its generator writes them
const withEighth = () => { const [table, out] = ["calibers.json", "custom.json"].map(f => path.join(SCRATCH, f)); fs.writeFileSync(table, JSON.stringify({ calibers: [...TABLE, { ...EIGHTH, label: "MADE UP", color: "#808080", case_g: 10, fired_shorter: .2 }] })); python("products/cartridge-inserts/generator/custom.py", out, table); return JSON.parse(fs.readFileSync(out)); };
function apart(P, Q) {                                 // two convex outlines, counterclockwise: how far from each other, 0 where they overlap
  const inside = ([x, y], R) => R.every(([a, b], i) => { const [c, d] = R[(i + 1) % R.length]; return (c - a) * (y - b) - (d - b) * (x - a) >= 0; }); if (P.some(p => inside(p, Q)) || Q.some(q => inside(q, P))) return 0;
  let least = Infinity; for (const [A, B] of [[P, Q], [Q, P]]) for (const a of A) for (let i = 0; i < B.length; i++) least = Math.min(least, toEdge(a, B[i], B[(i + 1) % B.length])); return least;
}
// What is wrong with a tray's plan, measured anew: 1.6 between two holes and to the sides' flutes, 0.8 to the cassettes' pocket or the plain band, to both notches and to what stands round each pin; 12 free at each end
function wrongTray(plan, { multiple, silica = true, foam = true }, data = TRAY) {
  const { cal, holes, blocks, size: [w, d], count, most, supports, cassettes, pinsAt, middle, pads, posts } = plan, hole = { shape: "hex", across: cal.cartridge.rim_diameter + cal.clearance.over_rim, flats: "x" }, bad = [], rim = cal.cartridge.rim_diameter;
  if (count % multiple || count < 1 || count > most || holes.length !== count || blocks.flat().length !== count || blocks[0].some(([, y]) => y > d / 2) || blocks[1].some(([, y]) => y < d / 2)) bad.push(`${count} by ${multiple}, ${holes.length} holes in ${blocks.map(b => b.length)}, ${most} at most`);
  const wall = leastWall(hole, holes, [.8, 12 - 1.6, w - .8, d - 12 + 1.6]); if (!(wall >= 1.6 - 1e-4)) bad.push(`a wall of ${wall}`);
  const notch = [[0, d / 2 - 15], [10, d / 2 - 7], [10, d / 2 + 7], [0, d / 2 + 15]], off = [notch, notch.map(([x, y]) => [w - x, y]).reverse(), ...(silica ? cassettes.map(x => [x - 30.75, x + 30.75]) : [[0, w]]).map(([a, b]) => { const half = silica ? 8.65 : 5; return [[a, d / 2 - half], [b, d / 2 - half], [b, d / 2 + half], [a, d / 2 + half]]; })];
  const pins = supports.flat().flatMap(x => [[x, pinsAt], [x, d - pinsAt], ...(middle ? [[x, d / 2]] : [])]), boss = ([x, y]) => Array.from({ length: 48 }, (_, i) => [x + 3.6 * Math.cos(i * Math.PI / 24), y + 3.6 * Math.sin(i * Math.PI / 24)]);
  const far = Math.min(...holes.flatMap(h => [...off, ...pins.filter(p => Math.hypot(p[0] - h[0], p[1] - h[1]) < 20).map(boss)].map(o => apart(corners(hole, h), o)))); if (!(far >= .8 - 1e-4)) bad.push(`${far} to a notch, the pocket or a pin`);
  const ends = supports.flat(); if (Math.min(...ends) < 13 || Math.max(...ends) > w - 13 || supports.some(([a, b]) => b - a < 6.9) || ends.some((x, i) => i && x - ends[i - 1] < 6.9) || cassettes.length !== (silica ? supports.length : 0) || cassettes.some((x, i) => x < 41.549 || x > w - 41.549 || i && x - cassettes[i - 1] < 62.299) || middle !== (!silica && d >= 200)) bad.push(`supports at ${ends}, cassettes at ${cassettes}`);
  if (!foam !== (plan.deck === "standard") || (foam ? holes.some(h => !pads.some(([x0, y0, x1, y1]) => toSides(hole, h, [x0, y0, x1, y1]) >= -.0051)) : pads.length)) bad.push(`a ${plan.deck} deck, pads ${JSON.stringify(pads)}`);
  const near = posts.map(([x, y, r]) => Math.min(...holes.map(([u, v]) => Math.hypot(x - u, y - v) - r - rim / 2), ...off.slice(0, 2).map(o => apart([[x - r, y], [x, y - r], [x + r, y], [x, y + r]], o)))); if (near.some(v => v < .499) || posts.some(([, , r]) => r < 1.2 || r > 2) || plan.deck === "light" && [0, 1].some(k => posts.filter(p => p[1] > d / 2 === !!k).length < 3)) bad.push(`posts ${near}`);
  if (Math.abs(size3(plan) - (data.calibers[cal.id].height)) > 1e-6) bad.push(`${plan.size} high`);
  return bad.join(" and ");
}
const size3 = plan => plan.size[2];
function trays() {
  const t = "sums", is = (w, d, more, ids) => ids.map(id => { const p = trayOf(w, d, more, id); return p.error || `${p.most} (${p.count})`; }), ids = ["9mm-luger", "38-tpc", "45-acp", "38-spl", "357-mag", "22-lr", "308-win"], mm = (a, b) => Math.max(...a.flat().map((v, i) => Math.abs(v - b.flat()[i])));
  const now = ["100 (100)", "100 (100)", "72 (50)", "80 (50)", "80 (50)", "180 (150)", "70 (50)"];
  for (const silica of [true, false]) {
    const is2 = silica ? "" : ", without the cassette"; same(t, `today's box holds${is2}`, is(86, 251, { silica }, ids), now); same(t, "typed the other way round too", is(251, 86, { silica }, ids), now);
    none(t, `with today's count the holes are today's${is2}`, ids.filter(id => { const own = TRAY.calibers[id].today, p = trayOf(86, 251, { silica, multiple: own.count }, id); return !(p.count === own.count && mm(p.holes, own.holes) < .001 && p.end === own.end); }));
  }
  const [deep, wide] = [trayOf(86, 251), trayOf(251, 86)]; same(t, "a wide box is the same tray, turned", [deep.turned, { ...wide, turned: false }], [false, deep]); same(t, "0.5 smaller on each side, as today", deep.size, [85, 250, 14.96]);
  same(t, "what a plan says of it", [deep.kind, deep.from, deep.drawers, deep.supports.length, deep.middle, deep.deck, trayOf(86, 251, { foam: false }).deck, trayOf(300, 400).deck, deep.says, deep.beds.map(b => b.part)], ["insert", "today", 1, 1, false, "light", "standard", "full", [], ["tray", "cassette", "cassette-lid", "rail"]]);
  same(t, "the most that would fit", trayOf(86, 251, {}, "45-acp").says, ["Up to 72 would fit this box."]);
  same(t, "120 × 180 and 200 × 150, with the cassette and without", [is(120, 180, {}, ["9mm-luger"]), is(120, 180, { silica: false }, ["9mm-luger"]), is(200, 150, {}, ["45-acp"]), is(200, 150, { silica: false }, ["45-acp"])], [["90 (50)"], ["102 (100)"], ["90 (50)"], ["102 (100)"]]);
  same(t, "300 × 400", is(300, 400, {}, ["9mm-luger"]), ["720 (700)"]);
  same(t, "a second set of supports from 146 mm of width, a middle pair from 200 of depth", [146.5, 147, 300, 400].map(w => trayOf(w, 400).supports.length).concat([200.5, 201].map(d => trayOf(100, d, { silica: false }).middle)), [1, 2, 2, 2, false, true]);
  // ---- the limits
  const few = { multiple: 1 }, without = (least, side, other = 44) => `With the silica cassette the box has to be at least ${least} mm ${side}. Without it, ${other}.`, LOW = { "9mm-luger": 69.5, "38-tpc": 69.5, "45-acp": 74.5, "38-spl": 72.5, "357-mag": 72.5, "22-lr": 63, "308-win": 74 };
  for (const [id, least] of ids.map(id => [id, id === "308-win" ? 52 : 44])) {
    none(t, `${T[id].name}: the least width works, 0.5 less gets its message`, [[true, 84.5, 80, without(84.5, "wide", least)], [false, least, 251, `The box has to be at least ${least} mm wide.`]].filter(([silica, w, d, says]) => trayOf(w, d, { ...few, silica }, id).error || trayOf(w - .5, silica ? w - .5 : d, { ...few, silica }, id).error !== says).map(String));
    // Too shallow for its long side to be the depth: the tray lies the other way, and is wider than deep
    const low = LOW[id], across = trayOf(84.5, low, few, id), down = trayOf(low, 84.5, few, id); same(t, `84.5 × ${low} works with the cassette, typed either way`, [across.size?.slice(0, 2), across.turned, { ...down, turned: false }, down.turned], [[83.5, low - 1], false, across, true]);
    same(t, "0.5 less, and its message", [[84.5, low - .5], [low - .5, 84.5], [84, low], [low, 84], [251, low - 10]].map(([w, d]) => trayOf(w, d, few, id).error), [without(low, "deep", least), without(low, "wide", least), without(84.5, "wide", least), without(84.5, "deep", least), trayOf(251, low - 10, few, id).error]);
    none(t, "and the same in any longer box", [[251, low + 1], [low + 1, 400], [150, low + 1]].filter(([w, d]) => { const p = trayOf(w, d, few, id); return p.error || p.turned !== w < d || wrongTray(p, few); }).map(String));
    const { error = "" } = trayOf(least, least, { ...few, silica: false }, id), deep = +(/^.+ needs a box at least ([\d.]+) mm deep\.$/.exec(error) || [])[1]; ok(t, "the least depth that its message names too", deep > least && !trayOf(least, deep, { ...few, silica: false }, id).error && trayOf(least, deep - .5, { ...few, silica: false }, id).error === error, error);
  }
  same(t, "a box typed the other way round is told so", [trayOf(251, 50, few).error.replace(/[\d.]+ mm/, "… mm"), trayOf(50, 44, { ...few, silica: false }).error], ["With the silica cassette the box has to be at least … mm deep. Without it, 44.", "9mm Luger needs a box at least 64 mm wide."]);
  same(t, "400 is the most", [trayOf(400, 400).error, trayOf(401, 100).error, trayOf(100, 400.5).error], [undefined, "A box can be at most 400 mm a side.", "A box can be at most 400 mm a side."]);
  same(t, "fewer than the multiple", trayOf(84.5, 84.5).error, "Only 12 fit, and you asked for multiples of 50. Use a multiple of 12 or less, or a larger box.");
  // ---- every wall, at random; a made-up eighth caliber among them
  const data = withEighth(), all = [...TABLE, { ...EIGHTH, label: "MADE UP" }], wrong = [], counts = { light: 0, full: 0, standard: 0, error: 0 }; same(t, "an eighth caliber changes nothing of the seven", TABLE.filter(c => JSON.stringify(data.calibers[c.id]) !== JSON.stringify(TRAY.calibers[c.id])), []);
  let seed = 20270102, slowest = 0, when = ""; const random = (lo, hi) => { seed = Math.imul(seed ^ seed >>> 15, 2246822519) + 0x6D2B79F5 | 0; return lo + (seed >>> 0) % (hi - lo + 1); };
  for (let i = 0; i < 300; i++) {
    const c = all[i % all.length], silica = i % 3 > 0, side = () => random(silica ? 845 : 440, i % 4 ? 4000 : 1500) / 10, input = { width: side(), depth: side(), multiple: random(1, i % 2 ? 1 : 50), silica, foam: i % 5 > 0 }, t0 = performance.now(), p = Fit.plan("insert", input, c, data), ms = performance.now() - t0;
    if (i > 5 && ms > slowest) { slowest = ms; when = JSON.stringify(input); } counts[p.error ? "error" : p.deck]++; if (p.error) continue;
    const bad = wrongTray(p, input, data); if (bad) wrong.push(`${c.name} ${JSON.stringify(input)}: ${bad}`);
  }
  none(t, "300 boxes at random: each count, wall, pin, pad and post", wrong); ok(t, "of every deck, and few of them no tray", counts.light > 30 && counts.full > 30 && counts.standard > 30 && counts.error < 60, JSON.stringify(counts)); ok(t, "each under 150 ms", slowest < 150, `the slowest ${slowest.toFixed(1)} ms: ${when}`);
  const lies = []; let refused = 0; for (let i = 0; i < 400; i++) {      // a message's number: with it the box works, or the other side is named next; 0.5 less doesn't
    const c = TABLE[i % 7], input = { width: random(60, i % 4 ? 180 : 600) / 2, depth: random(60, 200) / 2, multiple: 1, silica: i % 3 > 0 }, { error } = Fit.plan("insert", input, c, TRAY); if (!error) continue; refused++;
    const [, mm, way, bare] = /at least ([\d.]+) mm (wide|deep)\.(?: Without it, ([\d.]+)\.)?$/.exec(error) || [], side = way === "wide" ? "width" : "depth", at = (v, more) => Fit.plan("insert", { ...input, [side]: +v, ...more }, c, TRAY).error, next = mm && at(mm);
    if (!mm || +mm <= input[side] || !at(mm - .5) || next && next.includes(way) || bare && at(bare, { silica: false })) lies.push(`${c.name} ${JSON.stringify(input)}: ${error}`);
  }
  none(t, "what a message asks for works, and 0.5 less doesn't", lies); ok(t, "boxes refused", refused > 100, String(refused));
  const huge = structuredClone(TRAY); Object.assign(huge.calibers["9mm-luger"], { hole: 450, today: null }); for (const silica of [true, false]) same(t, "a hole that fits no box ends with a message", [[50, 50], [86, 251], [400, 400]].map(([width, depth]) => Fit.plan("insert", { width, depth, multiple: 1, silica }, T["9mm-luger"], huge).error), [0, 1, 2].map(() => "9mm Luger fits no box up to 400 mm a side."));
  const free = Fit.plan("insert", { width: 86, depth: 251, multiple: 1 }, all[7], data); ok(t, "the eighth in today's box", free.count > 40 && !wrongTray(free, { multiple: 1 }, data), free.error || `${free.count} ${wrongTray(free, { multiple: 1 }, data)}`);
}

// ------------------------------------------------------------------ our current can, its sums
const CAN = JSON.parse(read("products/pocket-can/custom.json")); require("../viewer/fit-can.js");
const canOf = (count, more = {}, id = "9mm-luger", data = CAN) => Fit.plan("pocket", { count, ring: true, ...more }, T[id], data), topOf = (id, data = CAN) => Math.max(...Object.keys(data.layouts[id]));
// What is wrong with where a can's holes are, measured anew: 1.2 between two and to the neck's outside, 0.7 between two rims, and 0.85 to the room round each tongue, which is 1.55 deep in the neck and from 1.75 before the click to 6.5 behind it. And how large the largest empty circle is, of a hole
function wrongHoles({ cal, holes, count, across }, { beside }) {
  const half = (cal.cartridge.case_base_diameter + cal.clearance.over_case) / 2, neck = across / 2 - 4, at = holes.map(p => p.map(v => v - across / 2)), bad = [], rooms = [-90, 30, 150].flatMap(front => Array.from({ length: 60 }, (_, i) => { const a = front * Math.PI / 180 + (-1.75 + 8.25 * i / 59) / neck; return [(neck - 1.55) * Math.cos(a), (neck - 1.55) * Math.sin(a)]; }));
  const near = (p, list) => list.reduce((m, q) => q === p ? m : Math.min(m, Math.hypot(p[0] - q[0], p[1] - q[1])), Infinity), all = list => Math.min(...at.map(p => near(p, list))), pair = all(at), out = Math.max(...at.map(p => Math.hypot(...p)));
  if (at.length !== count) bad.push(`${at.length} holes`); if (pair < Math.max(2 * half + 1.2, cal.cartridge.rim_diameter + .7) - .0015) bad.push(`two ${pair} apart`); if (neck - out - half - beside < 1.2 - .006) bad.push(`${neck - out - half} to the neck's edge`); if (all(rooms) - half < .85 - .006) bad.push(`${all(rooms) - half} to a tongue`);
  let gap = 0; for (let x = -neck; x < neck; x += half / 4) for (let y = -neck; y < neck; y += half / 4) { const edge = neck - 1.2 - Math.hypot(x, y); if (edge > gap) gap = Math.max(gap, Math.min(edge, near([x, y], at) - half, near([x, y], rooms))); } return { bad: bad.join(" and "), gap: gap / half };
}
function cans() {
  const t = "sums", ids = TABLE.map(c => c.id), wide = count => canOf(count).across.toFixed(1);
  same(t, "9mm: 12, 20, 30 and 50 rounds across, and how high", [[12, 20, 30, 50].map(wide), canOf(12).high.toFixed(1), canOf(50).high], [["57.1", "70.9", "83.6", "104.7"], "38.9", canOf(12).high]); same(t, "the smallest can holds 1 to 3", [1, 2, 3].map(wide), ["39.0", "39.0", "39.0"]);
  same(t, "up to 75 mm across it is for a pocket: 22, not 23", [canOf(22).says, canOf(23).says, canOf(22).across < 75, canOf(23).across > 75], [[], ["For a bag rather than a pocket."], true, true]);
  same(t, "up to 110 mm: 56, not 57, and the message names it", [canOf(56).error, canOf(56).most, canOf(57).error, canOf(500).error], [undefined, 56, "56 is the most 9mm Luger for a can up to 110 mm across.", "56 is the most 9mm Luger for a can up to 110 mm across."]);
  none(t, "the most of every caliber is the last of its layouts, and no count before it is left out", ids.filter(id => { const top = topOf(id); return Object.keys(CAN.layouts[id]).length !== top || !canOf(top + 1, {}, id).error?.startsWith(`${top} is the most ${T[id].name} `) || canOf(top, {}, id).across > 110; }));
  const now = canOf(19, {}, "22-lr"); same(t, "what a plan says of it", [now.kind, now.from, now.drawers, now.size, now.across.toFixed(1), now.label, now.beds.map(b => b.part), canOf(12, { ring: false }).beds.map(b => b.part).includes("ring"), [now.notes, now.warns]], ["pocket", "today", 1, [now.across, now.across, now.high], "47.9", ".22 LR", ["base", "lid", "inlay", "ring", "lock-test-base", "lock-test-lid"], false, [[], []]]);
  const config = JSON.parse(read("products/pocket-can/config.json")), ready = Object.values(config.versions)[0].calibers; none(t, "at today's count it is as large as today's", ready.filter(c => { const k = expandCal(c, Object.values(config.versions)[0].templates, "insert"), own = CAN.calibers[c.id].today, p = canOf(own, {}, c.id); return !(k.capacity === own && p.size.every((v, i) => Math.abs(v - k.size[i]) < .011)); }).map(c => c.id));
  const narrower = (data, id) => Array.from({ length: topOf(id, data) - 1 }, (_, i) => i + 1).filter(n => data.layouts[id][n].r > data.layouts[id][n + 1].r).map(n => `${id} ${n}`); none(t, "no can is wider than the one for a round more", ids.flatMap(id => narrower(CAN, id)));
  const wrong = [], gaps = []; let many = 0; for (const c of TABLE) for (let n = 1; n <= topOf(c.id); n++, many++) { const plan = canOf(n, {}, c.id), { bad, gap } = wrongHoles(plan, CAN.calibers[c.id]); if (bad) wrong.push(`${c.name} ${n}: ${bad}`); if (n > 3 && plan.across > 39 && n !== CAN.calibers[c.id].today) gaps.push([gap, `${c.name} ${n}`]); }
  none(t, "every layout: walls between the holes, to the neck's edge and to the tongues", wrong); gaps.sort((a, b) => b[0] - a[0]); const left = { "9mm-luger": [53, 54], "38-tpc": [53, 54], "38-spl": [53, 54], "357-mag": [53, 54], "22-lr": [11, 53, 54, 83, 84, 108], "308-win": [6] }, large = gaps.filter(([g]) => g > .95), known = ids.flatMap(id => (left[id] || []).map(n => `${T[id].name} ${n}`));      // left: one or two fewer than a full honeycomb, in its can, and few round the middle
  ok(t, `${many} of them`, many > 400); same(t, "a gap as large as a hole only where nothing rounder was found", large.map(([, is]) => is).sort(), known.sort()); ok(t, "and none much larger", gaps[0][0] < 1.2, gaps.slice(0, 3).map(([g, is]) => `${g.toFixed(2)} ${is}`).join(", "));
  // ---- a made-up eighth, and one too thick for any can
  const data = eighthCan(), plan = canOf(20, {}, "made-up", data), top = topOf("made-up", data); none(t, "nor of the eighth's", narrower(data, "made-up")); same(t, "an eighth caliber changes nothing of the seven", TABLE.filter(c => JSON.stringify(data.layouts[c.id]) !== JSON.stringify(CAN.layouts[c.id])), []); none(t, `the eighth: every count up to ${top}`, Array.from({ length: top }, (_, i) => wrongHoles(canOf(i + 1, {}, "made-up", data), data.calibers["made-up"]).bad).filter(Boolean)); ok(t, "at most 110 across", top > 20 && plan.across < 110 && /is the most Made-up/.test(canOf(top + 1, {}, "made-up", data).error));
  const thick = JSON.parse(execFileSync("node", [path.join(root, "products/pocket-can/generator/layouts.js"), JSON.stringify({ ...CAN.asked["9mm-luger"], ask: "sizes", hole: 120, apart: 121.2 })])); same(t, "a hole too wide for any can ends with a message", [thick, canOf(1, {}, "9mm-luger", { ...CAN, layouts: { "9mm-luger": {} } }).error], [{ necks: [] }, "9mm Luger fits no can up to 110 mm across."]);
}
// The can's numbers and layouts with the made-up eighth caliber, as its generator writes them
function eighthCan() { if (eighthCan.data) return eighthCan.data; const out = path.join(SCRATCH, "can.json"); withEighth(); python("products/pocket-can/generator/custom.py", out, path.join(SCRATCH, "calibers.json"), "quick"); return eighthCan.data = JSON.parse(fs.readFileSync(out)); }

// ------------------------------------------------------------------ our current slider, its sums
const SLIDER = JSON.parse(read("products/cartridge-slider/custom.json")); require("../viewer/fit-drawer.js");
const sliderOf = (input, id = "9mm-luger", data = SLIDER) => Fit.plan("drawer", { multiple: 50, by: input.count ? "count" : "size", ...input }, T[id], data), frame = (width, depth, height, more = {}) => ({ width, depth, height, ...more });
const ENDS_HIGH = /at (?:least|most) (?:\d+(?: mm)? (?:wide|deep)(?:, | and ))*\d+(?: mm)? high/;      // a height that is a least or a most, and no range
// What a message suggests, as inputs, each with the count it promises or 0: read from its words alone
function suggested(says, input, size = []) {
  const ways = [], [w, d, h] = [input.width, input.depth, input.height], sides = { wide: "width", deep: "depth", high: "height" }, other = { knob: "pull", pull: "knob" }[input.front || "knob"], add = (more, count = 0) => ways.push([{ ...input, ...more }, count]); let m;
  if (m = /nter (\d+)(?: by multiples of (\d+))?, and print (\w+)\./.exec(says)) add({ count: +m[1], multiple: m[2] ? +m[2] : input.multiple }, +m[1]);
  if (/[Uu]se the (knob|pull)/.test(says)) { const use = /[Uu]se the (knob|pull)/.exec(says)[1]; if (use !== other) ways.push([null, 0]); add({ front: use }); }
  if (m = /by size: (\d+) × (\d+) × (\d+) mm/.exec(says)) ways.push([{ by: "size", width: +m[1], depth: +m[2], height: +m[3], multiple: input.multiple, front: input.front, silica: input.silica }, -input.count]);
  if (input.by === "count") return ways;
  const less = /[Uu]se a multiple of (\d+)/.exec(says), multiple = less ? +less[1] : input.multiple, at = {};
  for (const [, v, side] of says.replace(/ mm/g, "").matchAll(/(\d+) (wide|deep|high)/g)) at[sides[side]] = +v;
  if (/^Only|too heavy/.test(says)) { if (less) add({ multiple }, multiple); if (Object.keys(at).length) add(at); return ways; }
  if (m = /nearest is (\d+) × (\d+) × (\d+)/.exec(says)) add({ width: +m[1], depth: +m[2], height: +m[3], multiple });
  else if (m = /can’t be [\d.]+ mm wide\..* (\d+) or (\d+)\.$|can’t be [\d.]+ mm wide\. Use (\d+) or (\d+)/.exec(says)) for (const v of m.slice(1).filter(Boolean)) add({ width: +v });
  else {
    const two = /((?:\d+ to )?\d+) mm high(?:, or ([^.,]+))?[.,]/.exec(says), list = two && !ENDS_HIGH.test(says) ? `${two[1]} ${two[2] || ""}`.match(/\d+/g) : null;
    if (list) for (const v of list) add({ ...at, height: +v, multiple }); else if (Object.keys(at).length) add({ ...at, multiple });
  }
  return ways;
}
// What is wrong with a slider's plan: looked up anew in the map, and its holes measured
function wrongDrawer(plan, input, data = SLIDER) {
  const { limits, sizes, calibers } = data, { size: [w, d, h], each, drawers: two, count, most, holes, cal, front, silica } = plan, g = each * cal.round_g, own = calibers[cal.id], bad = [], within = (x, [a, b]) => x >= a && x <= b;
  if (count !== each * two || holes.length !== each || each > most / two || !input.follows && each % input.multiple || input.by === "count" && count < input.count) bad.push(`${count} of ${most} in ${two}, ${holes.length} holes`);
  const low = h < 90 || two > 1, boxes = (two > 1 ? limits.two : limits.fronts)[front].filter(b => within(w, b.w) && within(h, b.h) && b.load * 1000 >= g - 1e-6), t = limits.carries[low ? "low" : "tall"], i = t.w.findIndex(v => v >= w), deep = t.d.flatMap((v, k) => v === d || v < d && t.d[k + 1] > d || v > d && t.d[k - 1] < d ? [k] : []);
  if (!boxes.length || !within(d, limits.depth) || g > 2500 || deep.some(k => t.least[i][k] < g - 1e-6) || (two > 1) !== (h === 90 && w <= 115 && own.needs <= 45) || own.needs > (two > 1 ? 45 : h)) bad.push("outside the map");
  if (!(plan.strength.least >= 2.795) || plan.strength.least < 2.995 !== plan.warns.some(s => /weaker/.test(s)) || plan.strength.least > Math.max(...boxes.map(b => b.times)) + .006 || deep.some(k => t.good[i][k] < g) && plan.strength.least >= 3.006) bad.push(`strength ${plan.strength.least} at its ${plan.strength.at}`);
  const [x0, y0, wide, long] = own.place[silica ? "silica" : "bare"], [ax, ay] = sizes.at, xs = holes.map(p => p[0] + ax - x0), ys = holes.map(p => p[1] + ay - y0), E = 1e-6; let near = Infinity; holes.forEach((p, a) => { for (let b = 0; b < a; b++) near = Math.min(near, Math.hypot(p[0] - holes[b][0], p[1] - holes[b][1])); });
  if (Math.min(...xs) < -E || Math.min(...ys) < -E || Math.max(...xs) > wide + w - 108 + E || Math.max(...ys) > long + d - 175 + E || near < own.apart - E || Math.abs(near - plan.layout.hole - plan.layout.wall) > .0011) bad.push(`holes ${near} apart`);
  if (/\d g\b|kg|hour/.test([...plan.says, ...plan.notes, ...plan.warns].join(" "))) bad.push("a weight or a time"); if (plan.beds.some(b => ![b.w, b.d, b.h].every(v => v > 0 && Number.isFinite(v)))) bad.push("a size that is none");
  return bad.join(" and ");
}
// The map read anew: what a slider's frame may be for a caliber, and for so many at a time. may(w, d, h): null or {two, bears: g of rounds}; counts(w, d): every n its rows make; holds(multiple): (w, d, h) => whether a multiple goes in
function mapOf(id, front, silica, { limits, sizes, calibers } = SLIDER) {
  const own = calibers[id], [, , W, L] = own.place[silica ? "silica" : "bare"], g = T[id].round_g, within = (x, [a, b]) => x >= a && x <= b, kept = new Map();
  const may = (w, d, h) => {
    const two = h === 90 && w <= sizes.two && own.needs <= 45, boxes = (two ? limits.two : limits.fronts)[front].filter(b => within(w, b.w) && within(h, b.h)); if (!boxes.length || !within(d, limits.depth)) return null;
    const t = limits.carries[two || h < 90 ? "low" : "tall"], i = t.w.findIndex(v => v >= w), deep = t.d.flatMap((v, k) => v === d || v < d && t.d[k + 1] > d || v > d && t.d[k - 1] < d ? [k] : []); return { two, bears: own.needs > (two ? 45 : h) ? 0 : Math.min(2500, 1000 * Math.max(...boxes.map(b => b.load)), ...deep.map(k => t.least[i][k])) };
  };
  const counts = (w, d) => { const key = `${w} ${d}`; if (kept.has(key)) return kept.get(key); const wide = W + w - 108, long = L + d - 175, all = new Set(); for (const fewer of [0, 1]) for (let c = 1 + fewer; c < 40; c++) for (let n = 2; n < 80; n++) { const x = wide / (fewer ? c - 1 : c - .5), y = long / (n - 1); if (Math.min(x, 2 * y, Math.hypot(x / 2, y)) >= own.apart) all.add(n * c - fewer * (n >> 1)); } const list = [...all].sort((a, b) => a - b); kept.set(key, list); return list; };
  return { may, counts, holds: multiple => (w, d, h) => { const m = may(w, d, h); return !!m && m.bears > 0 && counts(w, d).some(n => n % multiple === 0 && n * g <= m.bears); } };
}
const SIDES = { wide: 0, deep: 1, high: 2 }, WIDTHS = Array.from({ length: 95 }, (_, i) => 86 + i), DEEPS = Array.from({ length: 16 }, (_, i) => 150 + 5 * i), HEIGHTS = Array.from({ length: 56 }, (_, i) => 45 + i);
// What of a refusal isn't so, over the whole map, with both fronts where it names none: a least or a most, for what it names ("this wide" is at the typed width, and so on); ranges that aren't all that works there; and a nearest that isn't
function untrue(says, { width, depth, height, multiple, front = "knob", silica = true }, id) {
  const typed = [width, depth, height], map = mapOf(id, front, silica), named = /^With the (knob|pull)/.exec(says)?.[1], maps = (named ? [named] : ["knob", "pull"]).map(f => mapOf(id, f, silica)), either = of => { const ways = maps.map(of); return (w, d, h) => ways.some(can => can(w, d, h)); }, first = says.split(/\. (?=[A-Z])/)[0], bad = []; if (/^Only|too heavy|can’t be/.test(first)) return "";
  const near = /nearest is (\d+) × (\d+) × (\d+)/.exec(says), less = /Also use a multiple of (\d+)/.exec(says), by = /^(?:With the (?:knob|pull),? )?(?:[Aa]t this [a-z ]+ )?(\d+) rounds|holds (\d+) rounds/.exec(first), frames = /^(With the (knob|pull) (a|no) frame (?!of)|A frame)/.test(first), can = frames && !near ? either(m => (w, d, h) => !!m.may(w, d, h)) : either(m => m.holds(near ? less ? +less[1] : multiple : by ? +(by[1] || by[2]) : 1));
  if (/^No frame|no frame of/.test(first) && can(...typed)) return "the typed one does";
  if (near) { const at = near.slice(1).map(Number), far = s => s.reduce((sum, v, i) => sum + Math.abs(v - typed[i]), 0), least = far(at); for (const w of WIDTHS) for (const d of new Set([...DEEPS, depth])) for (const h of HEIGHTS) if (far([w, d, h]) < least - HAIR && can(w, d, h)) return `${[w, d, h]} is nearer`; return ""; }
  const here = (axis, all) => new RegExp(`this ${["wide|[Aa]t this width", "depth|and depth", "high|[Aa]t this height|and height"][axis]}`).test(first) ? [typed[axis]] : all, [ws, ds, hs] = [here(0, WIDTHS), here(1, DEEPS), here(2, HEIGHTS)];
  const [claims, ranges] = first.split(", and at that width "); for (const [, side, list] of claims.matchAll(/at (least|most) ((?:\d+(?: mm)? (?:wide|deep|high)(?:, | and )?)+)/g)) for (const [, v, axis] of list.matchAll(/(\d+)(?: mm)? (wide|deep|high)/g)) {
    const i = SIDES[axis]; search: for (const w of ws) for (const d of ds) for (const h of hs) { const x = [w, d, h][i]; if ((side === "least" ? x < +v : x > +v) && can(w, d, h)) { bad.push(`${side} ${v} ${axis}, but ${[w, d, h]} works`); break search; } }
  }
  const high = /((?:\d+ to )?\d+) mm high(?:, or ([^,]+?))?(?:, and at .*)?\.?$/.exec(ranges || (ENDS_HIGH.test(claims) ? "" : claims)); if (high) {
    const at = axis => +(new RegExp(`(\\d+)(?: mm)? ${axis}`).exec(claims) || [])[1], W = at("wide") || width, D = at("deep") || depth, runs = [high[1], ...(high[2] || "").split(" or ").filter(Boolean)].map(r => r.split(" to ").map(Number)), in_ = h => runs.some(([a, b = a]) => h >= a && h <= b), by = less ? map.holds(+less[1]) : map.holds(multiple);
    const off = HEIGHTS.filter(h => (ranges || ds.length === 1 ? [D] : DEEPS).some(d => can(W, d, h)) !== in_(h) || in_(h) && !by(W, D, h)); if (off.length) bad.push(`${off} high`);
  }
  return bad.join(", ");
}
// Python in the slider's generator, in a slider of another size: the lines given, with CU its custom.py; gives what they print
const inSlider = (lines, env = {}) => new Promise((done, no) => execFile("python3", ["-c", ["import sys, json, os", `sys.path.insert(0, ${JSON.stringify(path.join(root, "products/cartridge-slider/generator"))})`, ...lines].join("\n")], { cwd: root, env: { ...process.env, ...env }, maxBuffer: 1 << 26 }, (e, out, said) => e ? no(new Error(said)) : done(JSON.parse(out.trim().split("\n").at(-1)))));
async function drawers() {
  const t = "sums", ids = TABLE.map(c => c.id), low = ["9mm-luger", "38-tpc", "45-acp", "22-lr"], tall = ids.filter(id => !low.includes(id)), is = p => p.error || `${p.frame.join("×")} ${p.count} in ${p.drawers}`, count = (n, id, more = {}) => is(sliderOf({ count: n, ...more }, id));
  // ---- by count
  same(t, "the slider: 50 of 9mm, and of the longer ones", ["9mm-luger", ...tall].map(id => count(50, id)), ["108×175×45 50 in 1", ...tall.map(() => "108×175×90 50 in 1")]);
  same(t, "100 of 9mm is today's, 100 of .22 one low drawer, 200 today's", [count(100, "9mm-luger"), count(100, "22-lr"), count(200, "22-lr")], ["108×175×90 100 in 2", "108×175×45 100 in 1", "108×175×90 200 in 2"]);
  same(t, "150 of 9mm: too heavy with the knob, one drawer with the pull", [count(150, "9mm-luger"), count(150, "9mm-luger", { front: "pull" })], ["With the knob 150 rounds of 9mm Luger are too heavy for one drawer. Use the pull, or enter 50, and print three.", "177×175×45 150 in 1"]);
  same(t, "100 of .308", count(100, "308-win"), "100 rounds of .308 Winchester are too heavy for one drawer. Enter 50, and print two.");
  same(t, "a count that is no multiple, and one that no even rows make", [sliderOf({ count: 80 }, "22-lr").says, sliderOf({ count: 58, multiple: 1 }).says], [["80 isn’t a multiple of 50, so this drawer holds 100."], ["58 don’t fill even rows, so this drawer holds 59."]]);
  same(t, "150 of .22 with the knob: the first that is 2.8 or more, with its warning", [count(150, "22-lr"), sliderOf({ count: 150 }, "22-lr").warns.some(w => /weaker/.test(w))], ["121×175×45 150 in 1", true]);
  { const first = [], other = []; for (const id of ids) for (const front of ["knob", "pull"]) for (const silica of [true, false]) { const map = mapOf(id, front, silica), g = T[id].round_g; for (const multiple of [25, 50]) for (let n = multiple; n <= 300; n += multiple) {
    let want = null; search: for (let d = 175; d <= 225; d += 5) for (let w = 108; w <= 180; w++) for (const h of [45, 90]) { const m = map.may(w, d, h), each = m?.two ? n / 2 : n; if (m && each % multiple === 0 && each * g <= m.bears && map.counts(w, d).includes(each)) { want = `${w}×${d}×${h} ${n} in ${m.two ? 2 : 1}`; break search; } }
    const p = sliderOf({ count: n, multiple, front, silica }, id), got = p.error ? null : is(p); first.push(got); if (got !== want) other.push(`${id} ${front} ${silica} ${n}/${multiple}: ${got}, not ${want}`); } } none(t, `by count, the first in the design's order: wider, then deeper, 45 before 90 (${first.length}, ${first.filter(Boolean).length} of them made)`, other); }
  // ---- by size
  const config = JSON.parse(read("products/cartridge-slider/config.json")), version = Object.values(config.versions)[0], ready = Object.fromEntries(version.calibers.map(c => [c.id, expandCal(c, version.templates, "foam")]));
  const today = Object.fromEntries(ids.map(id => [id, sliderOf(frame(108, 175, 90), id)])), off = (p, c) => Math.max(...p.holes.flatMap((h, i) => [Math.abs(h[0] - c.holes[i][0] - 10.35), Math.abs(h[1] - c.holes[i][1])]));
  none(t, "108 × 175 × 90 is today's slider for all seven: its rounds, drawers and holes", ids.filter(id => { const p = today[id], c = ready[id]; return !(p.count === c.capacity && p.drawers === c.drawers.length && p.each === SLIDER.calibers[id].today.count && off(p, c) < .0051 && p.warns.length === 1 && p.strength.least >= 3); }));
  const nine = today["9mm-luger"]; same(t, "what a plan says of it", [nine.kind, nine.from, nine.drawers, nine.each, nine.bay, nine.deck, nine.front, nine.silica, nine.stretch, nine.cord, nine.foam, nine.notes, nine.warns], ["drawer", "today", 2, 50, "low", "foam", "knob", true, { dw: 0, dd: 0, dh: 0, joint: [92, 92, 36] }, [281, 90, 281, 90, 9, 9], [], ["The knob stands out 25 mm more."], ["Always tie it to a wall: with a drawer out, a frame tips."]]);
  { const words = JSON.stringify(ready["9mm-luger"]) + JSON.stringify(ready["308-win"]), said = [...nine.cord.slice(0, 2), ...today["308-win"].cord, ...sliderOf(frame(108, 175, 90, { front: "pull" })).foam.slice(0, 1)]; none(t, "the cords and the strip are as long as the slider's own steps say", said.filter(mm => !words.includes(`${mm} mm`))); }
  const kinds = sliderOf(frame(108, 175, 45, { foam: false, front: "pull", silica: false })); same(t, "the other kind, the other front, no cassette", [kinds.deck, kinds.foam.length, kinds.cord, kinds.beds.map(b => b.part), kinds.notes[1]], ["standard", 1, [], ["frame", "runner", "runner-stop", "runner-spring", "tray", "hole-deck", "front-pull", "card-pull", "clip", "base", "cover-plain", "tie", "pin"], "Without the silica cassette nothing dries the air, and one can’t be added later: the tray is another."]);
  same(t, "room of the cassette: .45 in 150 × 200 × 45 with the pull", [true, false].map(silica => sliderOf(frame(150, 200, 45, { front: "pull", silica }), "45-acp").count), [50, 100]);
  { const p = sliderOf(frame(140, 220, 90), "308-win"); same(t, "the largest multiple light enough, and it says so", [p.count, p.says, p.warns.length], [50, ["100 would fit this frame, but 50 are the most that isn’t too heavy."], 2]); }
  same(t, "75 high: the low ones and the tall ones", [sliderOf(frame(108, 175, 75)).error, sliderOf(frame(108, 175, 75, { front: "pull" })).error], ["With the knob a frame this wide is 45 to 54 mm high, or 90 to 98.", "With the pull a frame this wide is 45 to 60 mm high, or 90 to 98."]);
  same(t, "90 wide with the knob, with the pull it is one", [sliderOf(frame(90, 175, 45)).error, is(sliderOf(frame(90, 175, 45, { front: "pull" })))], ["With the knob a frame this high is at least 108 mm wide. Use the pull, or 108.", "90×175×45 50 in 1"]);
  same(t, "all that is wrong at once", [sliderOf(frame(10, 10, 10)).error, sliderOf(frame(108, 100, 45)).error, sliderOf(frame(108, 175, 45), "357-mag").error], ["With the knob no frame is 10 × 10 × 10 mm. The nearest is 108 × 150 × 45 mm.", "A frame is at least 150 mm deep.", ".357 Magnum needs a frame at least 53 mm high."]);
  same(t, "a least height only where nothing lower works", [sliderOf(frame(90, 175, 75)), sliderOf(frame(70, 175, 80, { front: "pull" }), "22-lr"), sliderOf(frame(100, 175, 45), "38-spl"), sliderOf(frame(140, 175, 75), "45-acp")].map(p => p.error), [
    "With the knob no frame is 90 × 175 × 75 mm. The nearest is 100 × 175 × 91 mm.", "With the pull a frame is at least 86 mm wide, and at that width 45 to 60 mm high, or 90 to 100.", "With the knob, at this width .38 Special needs a frame at least 90 mm high.", "With the knob, at this width 50 rounds of .45 ACP need a frame 45 mm high, or 90 or 94 to 96."]);
  same(t, "a limit of one front alone names it, one of both doesn't", [sliderOf(frame(178, 204, 50, { front: "pull" }), "308-win"), sliderOf(frame(108, 175, 45), "357-mag"), sliderOf(frame(90, 175, 90), "308-win")].map(p => p.error), ["With the pull .308 Winchester needs a frame at least 90 mm high and at most 125 mm wide.", ".357 Magnum needs a frame at least 53 mm high.", "At this height and depth 50 rounds of .308 Winchester need a frame at least 101 mm wide."]);
  none(t, "a count that only deep frames hold", [[116, 46], [90, 49]].flatMap(([width, height]) => { const input = { by: "size", width, depth: 175, height, multiple: 100 }, e = sliderOf(input, "38-spl").error, bad = untrue(e, input, "38-spl"); return bad ? [`${e} ${bad}`] : []; }));
  // ---- at random: every plan lies in the map, and every suggestion works
  let seed = 20270102; const random = (lo, hi) => { seed = Math.imul(seed ^ seed >>> 15, 2246822519) + 0x6D2B79F5 | 0; return lo + (seed >>> 0) % (hi - lo + 1); }, one = list => list[random(0, list.length - 1)];
  const wrong = [], back = [], mute = [], lies = []; let long = ""; let slowest = 0, when = "", plans = 0, errors = 0, tried = 0;
  function look(input, id, data = SLIDER) {
    const t0 = performance.now(), p = sliderOf(input, id, data), ms = performance.now() - t0, name = `${T[id].name} ${JSON.stringify(input)}`; if (ms > slowest) [slowest, when] = [ms, name];
    if (!p.error) { plans++; const bad = wrongDrawer(p, input, data); if (bad) wrong.push(`${name}: ${bad}`); return; }
    if (input.by === "size" && data === SLIDER) { const bad = untrue(p.error, input, id); if (bad) lies.push(`${name}: ${p.error} ${bad}`); if (p.error.length > long.length) long = p.error; }
    errors++; const ways = suggested(p.error, input); if (!ways.length && !/fits none/.test(p.error) || /\b1 rounds|undefined|NaN/.test(p.error)) mute.push(`${name}: ${p.error}`);
    for (const [to, n] of ways) { tried++; const q = to && sliderOf(to, id, data); if (!q || q.error || n > 0 && q.count !== n && input.by === "count" || n > 0 && input.by === "size" && q.each % n || n < 0 && q.count < -n) back.push(`${name}: ${p.error} ${q?.error || q?.count}`); }
  }
  for (let i = 0; i < 1500; i++) {
    const id = one(ids), more = { front: one(["knob", "pull"]), silica: !!random(0, 2), foam: !!random(0, 1), multiple: one([1, 7, 10, 20, 25, 50, 50, 50, 100, random(1, 500)]) };
    look(i % 3 === 0 ? { by: "count", count: random(1, i % 2 ? 500 : 150), ...more } : { by: "size", ...(i % 3 === 1 ? frame(random(80, 185), random(140, 235), random(40, 105)) : i % 2 ? frame(random(860, 1600) / 10, random(150, 225), one([45, 50, 52, 54, 57, 90, 91, 92, 95])) : frame(random(10, 500), random(10, 500), random(10, 500))), ...more }, id);
  }
  for (const id of ids) for (const front of ["knob", "pull"]) { for (const n of [50, 100, 150, 200, 500]) look({ by: "count", count: n, multiple: 50, front }, id); for (let w = 84; w < 184; w += 7) for (const h of [44, 45, 52, 61, 75, 80, 90, 92, 97, 101]) look({ by: "size", multiple: 50, front, ...frame(w, 175, h) }, id); for (let w = 70; w < 184; w += 15) for (const d of [140, 230]) for (const h of [45, 80]) look({ by: "size", multiple: 50, front, ...frame(w, d, h) }, id); }
  none(t, `${plans} plans, each in the map, its holes apart`, wrong); none(t, `${errors} messages, and the ${tried} things they suggest work`, back); none(t, "every message suggests something", mute); none(t, "what they say is so over the whole map: each least and most, every range, each nearest", lies); ok(t, "and short", long.length < 190, `the longest: ${long}`); ok(t, "each under 500 ms", slowest < 500, `the slowest ${slowest.toFixed(0)} ms: ${when}`);
  // ---- against the generator
  const sizes = [[108, 175, 45], [130, 200, 60], [180, 225, 53], [150, 150, 45], [108, 160, 90], [130, 185, 100], [150, 225, 90], [120, 190, 97]], free = { ...SLIDER, limits: { ...SLIDER.limits, ...Object.fromEntries(Object.entries({ fronts: [[86, 180], [45, 100]], two: [[86, 115], [90, 90]] }).map(([of, [w, h]]) => [of, { knob: [{ w, h, times: 99, load: 2.5 }], pull: [{ w, h, times: 99, load: 2.5 }] }])) } };      // free: a front that bears anything, so that it is the runners alone
  const cases = sizes.map(([w, d, h]) => { const id = h < 90 ? "45-acp" : "308-win", counts = new Set(); for (const multiple of [50, 33, 21, 12, 9, 28]) { const p = sliderOf(frame(w, d, h, { multiple }), id, free); if (!p.error && counts.size < 4) counts.add(p.each); } return { size: [w, d, h], id, plans: [...counts].map(n => sliderOf(frame(w, d, h, { multiple: n, follows: false }), id, free)).filter(p => !p.error) }; });
  const jobs = cases.flatMap((c, i) => [true, false].map(silica => [i, c.size, silica, c.plans.map(p => p.each * p.cal.round_g)]));
  const [times, outlines, layouts] = await Promise.all([
    inSlider(["import custom as CU", "from concurrent.futures import ThreadPoolExecutor", `jobs = json.loads(${JSON.stringify(JSON.stringify(jobs))})`, "with ThreadPoolExecutor(4) as pool: print(json.dumps(list(pool.map(lambda j: CU.process('stands', j[1], j[2], *map(str, j[3])), jobs))))"]),
    inSlider(["import custom as CU", "print(json.dumps([CU.process('outlines', s, True, bay) for s, bay in (((123, 160, 50), 'small'), ((123, 190, 96), 'tall'), ((112, 190, 90), 'small'))]))"]),
    Promise.all([[108, 175, 90], [123, 160, 50], [140, 220, 90], [167, 205, 47]].map(s => inSlider([`os.environ["SLIDER_SIZE"] = "${s}"`, "import module as M", "print(json.dumps({c: {n: M.best_layout(c, n) for n in {w[0] for w in M.layouts(c)}} for c in M.CALIBERS}))"]).then(of => [s, of]))),
  ]);
  const table = SLIDER.limits.carries.low, runs = cases.flatMap((c, i) => c.plans.map((p, k) => ({ p, at: c.size, want: Math.min(times[2 * i][k], times[2 * i + 1][k]) }))), exact = ({ at: [w, d, h] }) => table.w.includes(w) && table.d.includes(d) && [60, 100].includes(h), say = ({ p, at, want }) => `${at}, ${p.each} of ${p.cal.name}: ${p.strength.least}, not ${want.toFixed(3)}`;
  ok(t, "the runners in 30 cases", runs.length >= 30 && runs.every(r => r.p.strength.at === "runners"), `${runs.length}`); console.log(runs.map(r => `     ${say(r)} (${(100 * (r.p.strength.least / r.want - 1)).toFixed(1)} %)`).join("\n"));
  none(t, "never more than 1 % over the generator's own sum", runs.filter(r => r.p.strength.least > r.want * 1.01).map(say)); none(t, "and within 1 % where it was measured", runs.filter(r => exact(r) && Math.abs(r.p.strength.least / r.want - 1) > .01).map(say));
  none(t, "the layout of every count is the generator's own, at four sizes", layouts.flatMap(([[w, d], of]) => ids.flatMap(id => Object.entries(of[id]).flatMap(([n, [rows, cols, alt]]) => { const p = sliderOf(frame(w, d, 91, { multiple: +n, front: "knob" }), id, { ...free, limits: { ...free.limits, carries: Object.fromEntries(Object.entries(free.limits.carries).map(([bay, v]) => [bay, { ...v, least: v.least.map(r => r.map(() => 1e4)), good: v.good }])) } }); return p.error ? [`${id} ${w} ${n}: ${p.error}`] : p.each === +n && (p.layout.rows !== rows || p.layout.cols !== cols || p.layout.alt !== alt) ? [`${id} ${w} ${n}`] : []; }))));
  none(t, "how large the parts get, and the seals, in sizes that were not measured", [[123, 160, 50, "9mm-luger"], [123, 190, 96, "308-win"], [112, 190, 90, "9mm-luger"]].flatMap(([w, d, h, id], i) => ["knob", "pull"].flatMap(front => { const p = sliderOf(frame(w, d, h, { front, multiple: 1 }), id, free), { parts, seals, out } = outlines[i]; return [...p.beds.filter(b => i < 2 || b.part !== "frame" && b.part !== "divider").filter(b => { const want = parts[b.part]; return !want || [b.w, b.d, ...(b.part === "tray" ? [] : [b.h])].some((v, k) => Math.abs(v - want[k]) > .06); }).map(b => `${w} ${b.part} ${[b.w, b.d, b.h]}, not ${parts[b.part]}`), ...(front === "knob" ? [[p.cord[0], seals.knob], [p.cord[1], seals.ring]] : [[p.foam[0], seals.pull]]).filter(([a, b]) => Math.abs(a - b) > .7).map(String), ...(Math.abs(+/(\d+(?:\.\d)?) mm/.exec(p.notes[0])[1] - out[front]) > .11 ? [`${p.notes[0]} ${out[front]}`] : [])]; })));
  // ---- a made-up eighth
  const data = await eighthSlider(), eighth = input => sliderOf(input, "made-up", data); same(t, "an eighth caliber changes nothing of the seven", [ids.filter(id => JSON.stringify(data.calibers[id]) !== JSON.stringify(SLIDER.calibers[id])), JSON.stringify(data.sizes) === JSON.stringify(SLIDER.sizes)], [[], true]);
  same(t, "the eighth gets its own", [is(eighth({ count: 50 })), eighth({ count: 50 }).error ? "" : wrongDrawer(eighth({ count: 50 }), { by: "count", count: 50, multiple: 50 }, data)], ["122×175×90 50 in 1", ""]); { const was = [wrong.length, back.length]; for (let i = 0; i < 100; i++) look(i % 2 ? { by: "count", count: random(1, 300), multiple: one([1, 10, 50]), front: one(["knob", "pull"]) } : { by: "size", multiple: one([1, 10, 50]), front: one(["knob", "pull"]), ...frame(random(80, 185), random(140, 235), random(40, 105)) }, "made-up", data); none(t, "and at random its plans and messages are as good", [...wrong.slice(was[0]), ...back.slice(was[1])]); }
  // ---- sliders that match
  const A = { by: "size", ...frame(108, 175, 90), multiple: 50 }, B = { ...A, width: 120, depth: 200, height: 95 }, table7 = () => Fit.match(TABLE, SLIDER), lead = "9mm-luger", follows = { ...A, follows: true }, planned = (m, id) => Fit.plan("drawer", { ...m.of(id).input, ...m.choice() }, T[id], SLIDER);
  const m = table7(); m.set(lead, A); none(t, "sliders: the others follow the first", ids.filter(id => id !== lead && JSON.stringify(m.of(id)) !== JSON.stringify({ input: follows, own: false, leader: lead, clips: true, says: "Same size as your 9mm Luger drawer: they stack." })));
  m.set("45-acp", { by: "count", count: 50, multiple: 50, front: "pull" }); m.set(lead, B); same(t, "one changed by hand isn't forced again", [m.of("45-acp").own, m.of("45-acp").input, m.of("22-lr").input.width], [true, { by: "count", count: 50, multiple: 50 }, 120]); { const c = table7(); same(t, "a link gives the same", [c.load(m.text()), c.text(), ids.map(c.of)], [[], m.text(), ids.map(m.of)]); }
  m.follow("45-acp"); same(t, "until it is told to match", m.of("45-acp").own, false);
  const n = table7(); n.set(lead, { by: "count", count: 50, multiple: 50 }); same(t, "a low one leads: the longer rounds get the same from above, and 90 high", tall.map(id => [n.of(id).input.width, n.of(id).input.depth, n.of(id).input.height, n.of(id).clips, planned(n, id).count]), tall.map(() => [108, 175, 90, false, 50]));
  same(t, "and it says that it stacks", n.of("308-win").says, "As wide and deep as your 9mm Luger drawer, but 90 mm high, for the longer round: it stacks on the others, and clips beside them where the bottoms are level.");
  // Kind, front and cassette are one choice for all
  const p = table7(); same(t, "front, kind and cassette, to begin with", p.choice(), { front: "knob", foam: true, silica: true }); p.choice("pull"); p.set(lead, { ...A, width: 90 }); p.set("22-lr", { ...A, width: 95 }); same(t, "with the pull 90 wide leads", [planned(p, lead).count, p.of("38-tpc").input.width, planned(p, "38-tpc").front], [100, 90, "pull"]);
  p.choice({ front: "knob" }); same(t, "then the knob: its message, the typed 90 stays, and it leads nobody", [planned(p, lead).error, p.of(lead), p.of("38-tpc").input, p.of("22-lr").input.width, p.choice().front], ["With the knob a frame this high is at least 108 mm wide. Use the pull, or 108.", { input: { ...A, width: 90 }, own: false, leader: null, says: "" }, null, 95, "knob"]);
  const link = p.text(); p.choice("pull"); same(t, "the pull again, and it leads again", [p.of("38-tpc").leader, p.of("38-tpc").input.width], [lead, 90]); p.choice("knob"); p.set("38-tpc", A); same(t, "or another is changed, and leads in its place", [p.of("38-tpc").own, p.of("45-acp").leader, p.of(lead).own, p.of(lead).input.width], [false, "38-tpc", true, 90]);
  const q = table7(); same(t, "a link with a size that the front can't have keeps it", [q.load(link), q.text(), q.of(lead).input.width, q.of("45-acp").input], [[], link, 90, null]); q.set("22-lr", A); same(t, "one of its own leads once it is changed", [q.of("22-lr").own, q.of("22-lr").leader, q.of("45-acp").leader, q.of(lead).own], [false, "22-lr", "22-lr", true]);
  { const old = table7(); same(t, "an old link opens", [old.load("9mm-luger:33.1x60x50,1;45-acp:30,10;nope:1,2;22-lr:x,3"), old.of(lead).input.width, old.of("45-acp").own, planned(old, "45-acp").count >= 30], [["nope:1,2", "22-lr:x,3"], 33.1, true, true]); same(t, "and says what its frame has to be", planned(old, lead).error, "With the knob a frame this high is at least 108 mm wide and 150 deep."); }
  { const r = table7(); r.choice("pull"); r.set("22-lr", { ...A, width: 90, height: 52 }); const o = r.of("357-mag"); same(t, "a low 90 wide: the longer round still gets one", [o.input.height, planned(r, "357-mag").count > 0], [90, true]); r.choice("knob"); r.set("22-lr", { ...A, width: 104, height: 92 }); r.choice("pull"); r.set("22-lr", { ...A, width: 170, height: 46 }); same(t, "no tall one is so wide: it says so, and its plan why", [r.of("308-win").says, /125 mm/.test(planned(r, "308-win").error)], ["It can’t have the size of your .22 LR drawer.".replace(".22 LR", T["22-lr"].name), true]); }
}
// The slider's numbers with the made-up eighth, as its generator writes them
async function eighthSlider() { const out = path.join(SCRATCH, "slider.json"); withEighth(); python("products/cartridge-slider/generator/custom.py", out, path.join(SCRATCH, "calibers.json")); return JSON.parse(fs.readFileSync(out)); }

// ------------------------------------------------------------------ and its parts
// What a generator makes, its parts by name: {count, names, read(file): {P, I}}
function truthOf(kind, id, ...more) {
  const out = path.join(SCRATCH, [kind, id, ...more].join("-")), run = () => new Promise((done, no) => execFile("python3", ["tools/custom_truth.py", out, kind, id, ...more], { cwd: root }, (e, _, said) => e ? no(new Error(said)) : done()));
  const mine = (truthOf.lanes ||= Array.from({ length: 4 }, () => Promise.resolve())), k = truthOf.next = ((truthOf.next ?? -1) + 1) % 4; mine[k] = mine[k].then(run);      // four at a time
  return mine[k].then(() => { const { count, moves, parts } = JSON.parse(fs.readFileSync(path.join(out, "parts.json"))); return { count, moves, names: Object.keys(parts), read: f => { const raw = fs.readFileSync(path.join(out, `${f}.bin`)), { corners, triangles } = parts[f], all = raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.length); return { P: new Float32Array(all, 0, corners * 3), I: new Uint32Array(all, corners * 12, triangles * 3) }; } }; });
}
// The pads that a sheet has cut, where they lie in the tray: each path of it, its y turned up again and moved to its rectangle in the plan
function padsOf(lib, { pads, size: [, , h] }, svg) {
  const { foam } = TRAY.sizes, paths = [...svg.matchAll(/<path d="([^"]+)"/g)].map(m => m[1].split("Z").filter(s => s.trim()).map(s => s.trim().slice(1).split(" L").map(p => p.split(",").map(Number)).map(([x, y]) => [x, -y]))), [, w, high] = /width="([\d.]+)mm" height="([\d.]+)mm"/.exec(svg);
  if (paths.length !== 2 || !svg.includes(`viewBox="0 0 ${w} ${high}"`) || paths.flat(2).some(([x, y]) => x < 1.9 || x > w - 1.9 || y > -1.9 || y < 1.9 - high)) throw new Error("the sheet is not two pads inside its page");
  return paths.map((loops, k) => { const all = loops.flat(), lo = [0, 1].map(i => Math.min(...all.map(p => p[i]))), flat = lib.CrossSection.evenOdd(loops), up = lib.Manifold.extrude(flat, foam.thick), m = up.translate([pads[k][0] + foam.play - lo[0], pads[k][1] + foam.play - lo[1], h - foam.recess]); flat.delete(); up.delete(); return m; });
}
function pinchedEdges({ P, I }) {                      // edges, by the places of their ends, that are there more than once the same way
  const at = new Map(), ids = Array.from({ length: P.length / 3 }, (_, i) => { const k = `${P[3 * i] + 0},${P[3 * i + 1] + 0},${P[3 * i + 2] + 0}`; if (!at.has(k)) at.set(k, i); return at.get(k); }), seen = new Set(); let twice = 0;
  for (let i = 0; i < I.length; i++) { const k = ids[I[i]] * 67108864 + ids[I[i % 3 === 2 ? i - 2 : i + 1]]; if (seen.has(k)) twice++; seen.add(k); } return twice;
}
// What is wrong with a tray's parts: each by itself, and with rounds, pads, supports and the next tray on it
function together(lib, plan, { parts, says, fine }, data = TRAY) {
  const bad = [], { cal, pinsAt, supports, cassettes, middle, size: [, d, h] } = plan, { pitch } = data.calibers[cal.id], { rail: { pin_h: high }, pocket, cassette: { block } } = data.sizes, M = lib.Manifold; if (!fine || says.length) bad.push(`it says ${says}`);
  const meshes = parts.filter(p => !p.cut), sheet = parts.find(p => p.cut); if (meshes.map(p => p.id).join() !== plan.beds.map(b => b.part).join() || !sheet !== (plan.deck === "standard")) bad.push(`parts ${parts.map(p => p.id)}`);
  const all = meshes.flatMap((p, i) => {
    const m = solid(lib, p), pieces = m.decompose(), { min, max } = m.boundingBox(), { w, d, h } = plan.beds[i], twice = pinchedEdges(p), at = p.places || [p.at]; if (m.status() !== "NoError" || pieces.length !== 1 || twice || p.group !== "set" || !p.name || !/^[\w-]+\.stl$/.test(p.file) || p.qty !== at.length) bad.push(`${p.id}: ${m.status()}, ${pieces.length} pieces, ${twice} edges pinched, ${p.qty} at ${at.length}`);
    if ([...min, max[0] - w, max[1] - d, max[2] - h].some(x => Math.abs(x) > .01)) bad.push(`${p.id}: ${min} to ${max}, not ${[w, d, h]}`); const out = at.map(at => ({ id: p.id, m: posed(m, { ...p, at }) })); for (const x of [m, ...pieces]) x.delete(); return out;
  });
  const [{ m: tray }, ...stands] = all, next = tray.translate([0, 0, pitch]), one = standin(lib, cal, true), rounds = copies(lib, one, { holes: plan.holes, floor: data.calibers[cal.id].floor }), pads = sheet ? padsOf(lib, plan, sheet.cut) : [], carry = M.union(stands.map(s => s.m)), inside = pads.length ? M.union([rounds, ...pads]) : rounds.translate([0, 0, 0]);
  const clash = (what, a, b, most = .05) => { const v = common(a, b); if (v > most) bad.push(`${what}: ${v.toFixed(2)} mm³`); }; clash("rounds in the tray", rounds, tray); clash("rounds in the next", rounds, next); clash("the two trays", tray, next); clash("supports in the tray", carry, tray); clash("supports in the next", carry, next); clash("supports and what the tray holds", carry, inside);
  for (const p of pads) { const n = p.decompose(); if (n.length !== 1) bad.push(`a pad of ${n.length} pieces`); n.forEach(x => x.delete()); clash("a pad in the tray", p, tray, .5); clash("a pad in the next", p, next); }
  stands.forEach((a, i) => stands.slice(0, i).forEach(b => clash(`${a.id} and ${b.id}`, a.m, b.m)));
  const pins = [...supports.flat().flatMap(x => [pinsAt, d - pinsAt, ...(middle ? [d / 2] : [])].map(y => [x, y])), ...cassettes.flatMap(x => [-1, 1].map(s => [x + s * (pocket.long - block) / 2, d / 2]))];
  for (const [x, y] of pins) {                         // a pin stands up out of the support, the next tray has a hole round it, and rests on the support beside it
    const at = (r, z, long) => { const c = M.cylinder(long, r, r, 32), m = c.translate([x, y, z]); c.delete(); return m; }, pin = at(1.5, pitch + .1, high - .7), outer = at(2.7, pitch - .05, .1), core = at(1.9, pitch - 1, 2), ring = outer.subtract(core), whole = ring.volume() / 2;
    if (common(pin, carry) < pin.volume() * .99 || common(pin, next) > .001 || common(ring, carry) < whole * .95 || common(ring, next) < whole * .95) bad.push(`the pin at ${x.toFixed(1)}, ${y.toFixed(1)}: ${[common(pin, carry), common(pin, next), common(ring, carry), common(ring, next)].map(v => v.toFixed(2))}`); for (const m of [pin, outer, core, ring]) m.delete();
  }
  for (const m of [...all.map(a => a.m), next, one, rounds, carry, inside, ...pads]) m.delete(); return bad;
}

// ------------------------------------------------------------------ our current slider's parts
const KIT = new Uint8Array(zlib.gunzipSync(fs.readFileSync(path.join(root, "products/cartridge-slider/kit.gz"))));
const standing = (lib, p) => { const m = solid(lib, p), all = (p.places || [p.at]).map((at, i) => posed(m, { at, turn: p.turns ? p.turns[i] : p.turn })); m.delete(); return all; };      // each of a part's, where it belongs
// The generator's file of each part, by a plan
function fileOf({ bay, deck, front }, id) {
  const size = bay === "low" ? "small" : "tall", foam = deck === "foam"; return { tray: foam ? "tray-foam" : "tray", "silica-cassette": `silica-cassette-${size}`, "silica-cassette-lid": `silica-cassette-lid-${size}`, "front-knob": `front-knob-${size}-${foam ? "stripes" : "hexagons"}`, "front-pull": `front-pull-${size}`,
    "card-pull": foam ? "card-pull-foam" : "card-pull", ...Object.fromEntries(["knob", "knob-bar", "knob-roof", "knob-cam"].map(k => [k, `${k}-${size}`])), "bolt-left": `bolt-${size}-left`, "bolt-right": `bolt-${size}-right` }[id] || id;
}
const sheetPaths = svg => [...svg.matchAll(/<path d="([^"]+)" ([^>]+)\/>/g)].map(m => ({ style: m[2], loops: m[1].split("Z").filter(s => s.trim()).map(s => s.trim().slice(1).split(" L").map(p => p.split(",").map(Number)).map(([x, y]) => [x, -y])) }));
// Posts of a tray, [x, y, radius], in a cut right under what they carry
const postsIn = (tray, z) => { const cut = tray.slice(z), all = cut.decompose(), out = []; for (const c of all) { const { min, max } = c.bounds(), r = (max[0] - min[0]) / 2; if (c.numContour() === 1 && r < 2.1 && Math.abs(c.area() / (Math.PI * r * r) - 1) < .02) out.push([(min[0] + max[0]) / 2, (min[1] + max[1]) / 2, r]); c.delete(); } cut.delete(); return out; };
// Two places for a post that mirror each other are as good, and in the generator the last bit of a number decides; the first one taken decides on the next. So in other sizes than today's the browser's posts often stand elsewhere. What counts is that they carry as well:
// {posts, other: how many, mine and his; far, was: from everywhere under the deck or the pad to the nearest post, [the mean, the most], mine and his}, or null if anything else in the tray differs, or a post is thinner than his thinnest. deck: [x0, y0, x1, y1]
function carried(lib, mine, his, z, [x0, y0, x1, y1]) {
  const [a, b] = [mine, his].map(m => postsIn(m, z)), thin = posts => Math.min(...posts.map(p => p[2])), nx = Math.ceil((x1 - x0) / .5), ny = Math.ceil((y1 - y0) / .5);      // the steps are even from side to side, or a mirror image would measure otherwise
  const gaps = posts => { let sum = 0, most = 0; for (let i = 0; i <= nx; i++) for (let j = 0; j <= ny; j++) { const x = x0 + i * (x1 - x0) / nx, y = y0 + j * (y1 - y0) / ny; let near = Infinity; for (const [u, v, r] of posts) near = Math.min(near, Math.hypot(x - u, y - v) - r); sum += near; most = Math.max(most, near); } return [sum / (nx + 1) / (ny + 1), most]; };
  const columns = lib.Manifold.union([...a, ...b].map(([x, y, r]) => lib.Manifold.cylinder(200, r + .05, r + .05, 48).translate([x, y, -50]))), [m, n] = [mine, his].map(t => t.subtract(columns)), far = m.volume() + n.volume() - 2 * common(m, n); [columns, m, n].forEach(x => x.delete());
  return far < 1 && a.length && thin(a) > thin(b) - .02 ? { posts: a.length, other: b.length, far: gaps(a), was: gaps(b) } : null;
}
// Whether mine carry as well: as many posts, and neither the widest gap nor the mean one is wider. The widest alone is blind to a post that is missing elsewhere. The mean of 49 honest other places was at most 0.031 mm wider, that of 813 trays with one post left out at least 0.155
const WIDER = [.08, .25], asWell = n => !!n && n.posts >= n.other && n.far.every((v, k) => v <= n.was[k] + WIDER[k]);      // mm: the mean, the most
// The posts of a plan's tray that stand nearer to a round's rim than the generator lets them; tray: where it belongs in the frame. It looks right under the deck or the pad
function inTheWay(plan, tray) {
  const { post, pad, deck } = SLIDER.sizes.made, own = SLIDER.calibers[plan.cal.id], under = own && own.high - (plan.deck === "foam" ? pad.recess : deck.under + own.deck) - SLIDER.sizes.at[2]; if (!own) return [];
  return postsIn(tray, under - .2).filter(([x, y, r]) => plan.holes.some(([u, v]) => Math.hypot(x - u, y - v) - r - plan.cal.cartridge.rim_diameter / 2 < post.free - .01)).map(([x, y]) => `a post at ${x.toFixed(1)}, ${y.toFixed(1)} stands in a round's way`);
}
// How far each part is from the generator's own, mm³: {id: far}; the clip where it prints, for his lies nowhere
function farFrom(lib, plan, { parts }, his, swaps) {
  const [dx, dy, dz] = SLIDER.sizes.at, out = {};
  for (const p of parts) {
    const other = solid(lib, his.read(p.cut ? "foam-pad" : fileOf(plan, p.id))); let m;
    if (p.cut) { const { min } = other.boundingBox(), { loops } = sheetPaths(p.cut)[0], flat = lib.CrossSection.evenOdd(loops), up = lib.Manifold.extrude(flat, SLIDER.sizes.made.pad.thick), lo = up.boundingBox().min; m = up.translate([min[0] - lo[0], min[1] - lo[1], p.at[2] + dz]); flat.delete(); up.delete(); }
    else if (p.id === "clip") { const { min } = other.boundingBox(), q = solid(lib, p); m = q.translate(min); q.delete(); }
    else { const all = standing(lib, p); m = all[0].translate([dx, dy, dz]); all.forEach(q => q.delete()); }
    out[p.id] = Math.max(0, m.volume() + other.volume() - 2 * common(m, other)); if (p.id === "tray" && out.tray >= 1 && swaps) { const over = solid(lib, his.read(plan.deck === "foam" ? "foam-pad" : "hole-deck")), { min, max } = over.boundingBox(), n = carried(lib, m, other, min[2] - .2, [min[0], min[1], max[0], max[1]]); over.delete(); if (asWell(n)) { swaps.push(n); delete out.tray; } } m.delete(); other.delete();
  }
  return out;
}

// What is wrong with a drawer's parts, each by itself
function madeRight(lib, plan, { parts }) {
  const bad = [], solids = parts.filter(p => !p.cut); if (solids.map(p => p.id).join() !== plan.beds.map(b => b.part).join() || parts.length - solids.length !== +(plan.deck === "foam")) bad.push(`parts ${parts.map(p => p.id)}`);
  solids.forEach((p, i) => {
    const m = solid(lib, p), pieces = m.decompose(), { min, max } = m.boundingBox(), { w, d, h } = plan.beds[i], twice = pinchedEdges(p), at = p.places || [p.at]; if (m.status() !== "NoError" || pieces.length !== 1 || twice || !["set", "column"].includes(p.group) || !p.name || !/^[\w-]+\.stl$/.test(p.file) || p.qty !== at.length || p.turns && p.turns.length !== at.length) bad.push(`${p.id}: ${m.status()}, ${pieces.length} pieces, ${twice} edges pinched, ${p.qty} at ${at.length}`);
    if ([...min, max[0] - w, max[1] - d, max[2] - h].some(x => Math.abs(x) > .02)) bad.push(`${p.id}: ${min.map(v => v.toFixed(2))} to ${max.map(v => v.toFixed(2))}, not ${[w, d, h]}`); if (p.id === "tray") { const stands = standing(lib, p); bad.push(...inTheWay(plan, stands[0])); stands.forEach(x => x.delete()); } [m, ...pieces].forEach(x => x.delete());
  }); return bad;
}
// ---- and how they go together. All of a plan's parts where they belong, by part: {id: [solid, …]}, those of an upper drawer and of the right side after the others; the pad too
function stand(lib, { parts }, own) {
  const out = {}; for (const p of parts) out[p.id] = p.cut ? (p.places || [p.at]).map(at => { const flat = lib.CrossSection.evenOdd(sheetPaths(p.cut)[0].loops), up = lib.Manifold.extrude(flat, SLIDER.sizes.made.pad.thick), { min } = up.boundingBox(), m = own(up.translate([at[0] - min[0], at[1] - min[1], at[2]])); flat.delete(); up.delete(); return m; }) : standing(lib, p).map(own); return out;
}
const DRAWN = ["tray", "hole-deck", "foam-pad", "silica-cassette", "silica-cassette-lid", "front-knob", "knob", "knob-bar", "knob-roof", "knob-cam", "bolt-left", "bolt-right", "card-knob", "front-pull", "card-pull"], RUNS = ["runner", "runner-stop"];
const OVER = .5;                                       // mm³: what two parts may share, for a mesh is rounded where they only touch
// {most: [mm³, which two], bad}: what gets in anything's way, shut, pulled open to both stops, as the knob turns, and with a frame of its own on it, or today's on it or under it; and a stop that doesn't hold. his: the generator's parts that bend
function goes(lib, plan, answer, his, today) {
  const bin = [], own = m => (bin.push(m), m), at = stand(lib, answer, own), bad = [], most = [0, ""], { frame: [w, , h], stretch: { joint: [runner, tray, first] }, front, drawers } = plan, [dx, dy, dz] = SLIDER.sizes.at, home = m => { const t = own(m.translate([-dx, -dy, -dz])); return t; };
  const clash = (what, a, b, may = OVER) => { const v = common(a, b); if (v > most[0]) { most[0] = v; most[1] = what; } if (v > may) bad.push(`${what}: ${v.toFixed(2)} mm³`); return v; }, move = (m, x, y, z = 0) => own(m.translate([x, y, z])), all = list => own(lib.Manifold.union(list)), some = name => own(solid(lib, his.read(name)));
  // ---- shut: every two
  const list = Object.entries(at).flatMap(([id, ms]) => ms.map((m, i) => [`${id}${i ? ` ${i + 1}` : ""}`, m])); list.forEach(([a, m], i) => list.slice(0, i).forEach(([b, n]) => clash(`${b} and ${a}, shut`, n, m)));
  // ---- the knob, from locked to free: it, its bar and its cam go round, seen from the front against the clock, and the bolts in
  const { moves } = his, axis = [w / 2, 0, moves.axis - dz], round = (m, turn, up) => { const a = own(m.translate([-axis[0], 0, -axis[2] - up])), b = own(a.rotate([0, -turn, 0])); return own(b.translate([axis[0], 0, axis[2] + up])); }, still = ["frame", "divider", "tray", "silica-cassette", "silica-cassette-lid", "front-knob", "knob-roof", "card-knob"], free = Array.from({ length: drawers }, () => null), step = drawers > 1 ? h / 2 : 0;
  if (front === "knob") for (let k = 0; k < drawers; k++) for (const [turn, out] of Object.entries(moves.slides)) {
    const up = k * step, by = moves.slides[0] - out, cam = +turn % 90 ? move(home(some("cam-pressed")), 0, 0, up) : at["knob-cam"][k], now = { knob: round(at.knob[k], turn, up), "knob-bar": round(at["knob-bar"][k], turn, up), "knob-cam": round(cam, turn, up), "bolt-left": move(at["bolt-left"][k], by, 0), "bolt-right": move(at["bolt-right"][k], -by, 0) }, names = Object.keys(now);
    names.forEach((a, i) => { names.slice(0, i).forEach(b => clash(`${b} and ${a}, the knob at ${turn}°`, now[b], now[a])); still.forEach(b => (at[b] || []).forEach(m => clash(`${b} and ${a}, the knob at ${turn}°`, m, now[a]))); }); if (+turn === 90) free[k] = now;
  }
  // ---- pulled open: a drawer and, anywhere they may be, its runners. What bends is the generator's: the releases past the first stop, and a spring's arms, which give way to a runner's stop
  const ends = own(lib.Manifold.cube([w + 40, 30, h])), { max: [, far] } = at["runner-spring"][0].boundingBox(), arms = move(ends, -20, far - 12), fixed = all([at.frame[0], ...(at.divider || []), ...at["runner-spring"].map(m => own(m.subtract(arms)))]), springs = all(at["runner-spring"]), hold = (what, a, b) => { const v = common(a, b); if (!(v > 1)) bad.push(`${what} doesn't hold: ${v.toFixed(2)} mm³`); };
  const rails = [1, 2].map(k => home(some(`rails-${k}`))), loose = home(some("rails-0"));
  for (let k = 0; k < drawers; k++) {
    const up = k * step, runners = all(RUNS.flatMap(id => at[id].slice(2 * k, 2 * k + 2))), rest = DRAWN.filter(id => at[id]).map(id => free[k]?.[id] || at[id][k]), bare = own(at.tray[k].subtract(move(loose, 0, 0, up))), pressed = press => all([...rest.filter(m => m !== at.tray[k]), bare, move(rails[press - 1], 0, 0, up)]), [closed, open] = [all(rest), pressed(1)], is = drawers > 1 ? `drawer ${k + 1}, ` : "";
    const full = runner + tray, stopAt = runner + first, outs = []; for (let out = 6; out < full - .5; out += 6) outs.push(out); outs.push(stopAt - .5, full - .5);
    for (const out of outs) {
      const from = Math.max(0, out - tray + .5), to = Math.min(runner - .5, out), places = [...new Set([from, (from + to) / 2, to])].filter(v => v >= from - 1e-9), one = { false: move(closed, 0, -out), true: move(open, 0, -out) }, need = v => out - v > first - .5 && out - v < first + 16;
      clash(`${is}drawer and frame, ${out.toFixed(1)} out`, one[out > stopAt - .5], fixed); for (const v of places) { const r = move(runners, 0, -v); clash(`${is}runners and frame, ${v.toFixed(1)} out`, r, fixed); clash(`${is}drawer and runners, ${out.toFixed(1)} and ${v.toFixed(1)} out`, one[need(v)], r); }
    }
    hold(`${is}the runners' stop`, move(runners, 0, -runner - .6), springs); hold(`${is}the first stop`, move(closed, 0, -first - .6), runners); hold(`${is}the last stop, its first release pressed`, move(open, 0, -tray - .6), runners);
  }
  // ---- frames over each other, clipped
  const clips = all(at.clip), over = (low, high, what) => { clash(`${what}: the two frames`, low, high); clash(`${what}: the clips in the lower one`, clips, low); clash(`${what}: the clips in the upper one`, clips, high); hold(`${what}: the tabs, lifted`, low, move(high, 0, 0, .9)); hold(`${what}: the clips, pulled`, clips, move(high, 0, -2)); hold(`${what}: the clips, pulled`, move(clips, 0, -2), low); };
  over(at.frame[0], move(at.frame[0], 0, 0, h), "two of it"); clash("the cover on it", at["cover-plain"][0], clips);
  if (today) { const his = own(solid(lib, today).rotate([90, 0, 0])), { min } = his.boundingBox(), low = own(his.translate([-min[0], -min[1], -min[2]])); over(at.frame[0], move(low, 0, 0, h), "today's on it"); const down = move(clips, 0, 0, 90 - h); clash("on today's: the two frames", low, move(at.frame[0], 0, 0, 90)); clash("on today's: the clips", down, move(at.frame[0], 0, 0, 90)); clash("on today's: the clips in today's", down, low); }
  bin.forEach(m => m.delete()); return { most, bad };
}

// ------------------------------------------------------------------ make.js in its worker, without a browser: as tools/carve_test.js
async function worker(first) {                         // {ask, lib: its Manifold, memory: how much it has taken, early: the answer to first, a plan that comes before the wasm, jam: its next answer can't be posted}
  const src = read("viewer/manifold/manifold.js").replace("export default Module;", "").replace(/import\.meta\.url/g, "''").replace(/globalThis\.process/g, "undefined"), real = new Function(src + "\nreturn Module;")(), { instantiate } = WebAssembly;
  const answers = new Map(), room = { performance }; let lib, grown, asked = 0, stuck = false;
  WebAssembly.instantiate = async (...a) => { const r = await instantiate(...a); grown = Object.values((r.instance || r).exports).find(x => x instanceof WebAssembly.Memory); return r; };
  globalThis.Module = o => real(o).then(m => lib = m); globalThis.postMessage = m => { if (stuck) { stuck = false; throw new Error("jammed"); } const w = answers.get(m.id); answers.delete(m.id); w(m); }; new Function(`(${require("../viewer/make.js")})({ insert: ${require("../viewer/make-tray.js")}, pocket: ${require("../viewer/make-can.js")}, drawer: ${require("../viewer/make-drawer.js")} });`)(); const hear = globalThis.onmessage, post = globalThis.postMessage;
  const ask = m => { globalThis.postMessage = post; return new Promise(done => { answers.set(++asked, done); hear({ data: { id: asked, ...m } }); }); }, soon = first && ask({ plan: first });
  if (first) await new Promise(done => setTimeout(done, 20));
  hear({ data: { wasm: new Uint8Array(zlib.gunzipSync(fs.readFileSync(path.join(root, "viewer/manifold/manifold.wasm.gz")))), letters: LETTERS, data: { insert: TRAY, pocket: CAN, drawer: SLIDER }, kit: { drawer: KIT } } });
  await ask({ plan: { kind: "nothing" } }); WebAssembly.instantiate = instantiate; return { ask, lib, memory: () => grown.buffer.byteLength, early: await soon, jam: () => { stuck = true; } };
}
const LETTERS = (() => { try { return require("../viewer/letters.js"); } catch { return { glyphs: {} }; } })();
const solid = (lib, { P, I }) => new lib.Manifold(new lib.Mesh({ numProp: 3, vertProperties: P, triVerts: I })), meshOf = man => { const { vertProperties, triVerts } = man.getMesh(); return { P: vertProperties, I: triVerts }; };
const posed = (man, { at, turn }) => { const r = man.rotate(turn), m = r.translate(at); r.delete(); return m; }, common = (a, b) => { const m = a.intersect(b), v = m.volume(); m.delete(); return v; };      // as a part goes together: turned about x, y, z, then moved
function standin(lib, c, heads) {                      // the longest round, straight and as thick as it gets; heads: down, or its nose
  const out = 1 / Math.cos(Math.PI / 24), { rim_diameter: rim, overall_length: all, case_base_diameter: base } = c.cartridge, line = [[0, 0], [rim / 2, 0], [rim / 2, 1.5], [base / 2, 1.5], [base / 2, c.case_length], [c.bullet_diameter / 2, c.case_length], [c.bullet_diameter / 2, all], [0, all]];
  return lib.Manifold.revolve([(heads ? line : line.map(([r, z]) => [r, all - z]).reverse()).map(([r, z]) => [r * out, z])], 24);
}
function copies(lib, one, { holes, floor, front }) {          // a round in every hole, as one mesh
  const { P, I } = meshOf(one), n = P.length / 3, all = { P: new Float32Array(P.length * holes.length), I: new Uint32Array(I.length * holes.length) };
  holes.forEach((at, k) => { P.forEach((v, i) => all.P[k * P.length + i] = v + [at[0], at[1], floor + (front ? front.z : 0)][i % 3]); I.forEach((v, i) => all.I[k * I.length + i] = v + k * n); }); return solid(lib, all);
}
const fit = (kind, raw, c) => { const { input, bad } = Fit.read(kind, raw); return bad ? { error: JSON.stringify(bad) } : Fit.plan(kind, input, c); };
// Whether L's, whose weight is low and to the left, read right
function letters(t, man, name, want) {      // man: turned so that what is read lies up, its top at z = 0
  const s = man.slice(-.1), deep = man.slice(-.75), cut = deep.subtract(s), all = cut.decompose().filter(x => x.area() > .5 && x.toPolygons().length === 1), good = all.filter(x => { const { min, max } = x.bounds(), poly = x.toPolygons()[0]; let A = 0, X = 0, Y = 0; poly.forEach(([a, b], i) => { const [c, d] = poly[(i + 1) % poly.length], k = a * d - c * b; A += k / 2; X += (a + c) * k / 6; Y += (b + d) * k / 6; }); return X / A < (min[0] + max[0]) / 2 - .2 && Y / A < (min[1] + max[1]) / 2 - .2 && max[1] - min[1] >= 3.99; });
  ok(t, name, all.length === want && good.length === want, `${good.length} of ${all.length} read right`);
}
// What is true of every part, whatever it is for: ask for a plan's parts by check(), walls: its thinnest walls too; whole() says what was wrong
function checks(ask, lib) {
  const wrong = { says: [], part: [], size: [], overhang: [], round: [], stands: [], wall: [], order: [] }, times = []; let parts = 0;
  async function check(kind, raw, c, walls) {
    const plan = raw.follows ? Fit.plan(kind, raw, c) : fit(kind, raw, c), is = `${c.name} ${kind} ${Object.values(raw).join(" ")}`; if (plan.error) { wrong.part.push(`${is}: ${plan.error}`); return; }
    const t0 = performance.now(), a = await ask({ plan }); times.push([performance.now() - t0, `${plan.count} rounds, ${is}`]); if (a.error) { wrong.part.push(`${is}: ${a.error}`); return; }
    if (!Array.isArray(a.says)) wrong.says.push(is);
    if (plan.stop && JSON.stringify(a.slide) !== JSON.stringify({ stop: plan.stop.way, free: plan.body[1] })) wrong.says.push(`${is}: ${JSON.stringify(a.slide)}`);
    if (JSON.stringify(a.parts.map(p => p.id)) !== JSON.stringify(plan.beds.map(b => b.part))) wrong.order.push(`${is}: ${a.parts.map(p => p.id)}`);
    const put = a.parts.map((p, i) => {
      parts++; const man = solid(lib, p), all = man.decompose(), { min, max } = man.boundingBox(), { w, d, h } = plan.beds[i], name = `${is}, ${p.id}`;
      if (man.status() !== "NoError" || all.length !== 1 || !(man.volume() > 0) || !p.name || !(p.qty > 0) || !/^[\w-]+\.stl$/.test(p.file)) wrong.part.push(`${name}: ${man.status()}, ${all.length} pieces, ${man.volume()} mm³`);
      if ([...min, max[0] - w, max[1] - d, max[2] - h].some(x => Math.abs(x) > .01)) wrong.size.push(`${name}: ${min.map(x => x.toFixed(3))} to ${max.map(x => x.toFixed(3))}, not ${[w, d, h]}`);
      wrong.overhang.push(...printable(p).slice(0, 1).map(s => `${name}: ${s}`)); for (const m of all) m.delete(); const q = posed(man, p); man.delete(); return q;
    });
    const one = standin(lib, c, kind === "insert"), crowd = copies(lib, one, plan), low = crowd.translate([0, 0, -.05]), { rim_diameter: rim } = c.cartridge, close = plan.holes.some(([x, y], i) => plan.holes.some(([u, v], j) => j < i && Math.hypot(x - u, y - v) < rim));      // straight rounds: one touches another where two rims do
    const hit = put.map(m => common(m, crowd)), rest = common(put[0], low) / plan.count; if (close || hit.some(v => v > 1e-3)) wrong.round.push(`${is}: ${close ? "two rims touch, " : ""}${hit.map(v => v.toFixed(3))} mm³ in the parts`);
    const on = Math.PI / 4 * .05 * (kind === "insert" ? c.cartridge.rim_diameter ** 2 - plan.open ** 2 : c.bullet_diameter ** 2); if (rest < on * .95) wrong.stands.push(`${is}: on ${(rest / .05).toFixed(1)} mm², not ${(on / .05).toFixed(1)}`);
    put.forEach((m, i) => { for (let j = 0; j < i; j++) if (common(put[j], m) > 1e-3) wrong.round.push(`${is}: ${a.parts[j].id} and ${a.parts[i].id} are in each other by ${common(put[j], m)} mm³`); });
    for (const m of [one, crowd, low, ...put]) m.delete();
    if (walls) {                                      // again without a name: no wall of a slice is thinner than 0.8
      const bare = await ask({ plan: { ...plan, cal: { ...c, name: "~", label: "~" } } });
      bare.parts.forEach((p, i) => {
        const man = solid(lib, p), h = plan.beds[i].h;
        for (const z of [.001, 1, 1.4, h / 3, h / 2, h - .5, h - .001, ...(plan.hold ? [plan.hold.z, h - plan.hold.z + plan.shoulder] : []), ...(plan.stop && p.id === "drawer" ? [plan.block - .001, plan.front.top - 1, plan.front.top - plan.front.lip - .01] : []), ...(plan.stop && p.id === "frame" ? [h - 1.5] : [])].filter(z => z < h)) {
          const s = man.slice(z), less = s.offset(-.39), n = s.toPolygons().length, k = less.toPolygons().length, pieces = less.decompose();
          if (n !== k || pieces.length !== 1) wrong.wall.push(`${is}, ${p.id} at ${z.toFixed(2)}: ${n} outlines and ${k}, ${pieces.length} pieces`);
          for (const x of [s, less, ...pieces]) x.delete();
        }
        man.delete();
      });
    }
  }
  function whole(t, least) {
    ok(t, "parts made", parts > least, String(parts)); none(t, "each is closed and in one piece", wrong.part); none(t, "with what to say of it", wrong.says); none(t, "the parts the plan names", wrong.order); none(t, "as large as the plan says, its lowest face on the bed", wrong.size); none(t, "none needs supports", wrong.overhang);
    none(t, "a round in every hole touches nothing, nor does another or a part", wrong.round); none(t, "and stands on its floor", wrong.stands); none(t, "no wall under 0.8, names left out", wrong.wall);
  }
  return { check, wrong, times, whole };
}
// A can's parts where they stand in it, shut, its axis at 0, 0
const shutCan = (lib, { across }, { parts }) => Object.fromEntries(parts.map(p => { const m = solid(lib, p), q = posed(m, { ...p, at: [p.at[0] - across / 2, p.at[1] - across / 2, p.at[2]] }); m.delete(); return [p.id, q]; }));
// What is wrong with a can's parts: each by itself, and together. Today's cans have a few edges in the air, shorter than 1.3 mm, and longer ones and corners only in what is cut 0.5 deep into the wall
function turnedCan(lib, plan, a, data = CAN) {
  const bad = [], used = [], keep = m => (used.push(m), m), split = m => keep(m).decompose().map(keep), M = { union: men => keep(lib.Manifold.union(men)), sphere: (...a) => keep(lib.Manifold.sphere(...a)), cylinder: (...a) => keep(lib.Manifold.cylinder(...a)) }, { across, ring, holes, cal, r, lock, beds } = plan, { z } = data.calibers[cal.id], { lug, press } = data.sizes, all = shutCan(lib, plan, a); if (!a.fine || a.says.length) bad.push(`it says ${a.says}`); if (a.parts.map(p => p.id).join() !== beds.map(b => b.part).join()) bad.push(`parts ${a.parts.map(p => p.id)}`);
  a.parts.forEach((p, i) => {
    const m = solid(lib, p), pieces = split(m).length, twice = pinchedEdges(p), { min, max } = m.boundingBox(), { w, d, h } = beds[i], want = p.id === "inlay" ? 2 : 1, hangs = printable(p).filter(h => { const long = /([\d.]+) mm/.exec(h), [x, y] = h.match(/(?:at|from) ([\d.]+),([\d.]+)/)?.slice(1).map(Number) || []; return !(Math.hypot(x + p.at[0] - across / 2, p.turn[0] ? p.at[1] - y - across / 2 : p.at[1] + y - across / 2) > r.out - .6 && (!long || +long[1] < 2.5)) && !(+long?.[1] < 1.3); }); if (m.status() !== "NoError" || pieces !== want || twice || p.group !== (/test/.test(p.id) ? "test" : "set") || p.qty !== 1 || !p.name || !/^[\w-]+\.stl$/.test(p.file)) bad.push(`${p.id}: ${m.status()}, ${pieces} pieces, ${twice} edges pinched`);
    if (min.some(v => Math.abs(v) > .01) || [w, d, h].some((v, k) => max[k] > v + .02 || max[k] < v - .1)) bad.push(`${p.id}: ${max.map(v => v.toFixed(3))} for ${[w, d, h]}`); if (hangs.length) bad.push(`${p.id}: ${hangs}`);
  });
  const still = ring ? M.union([all.base, all.ring]) : all.base, bumps = M.union([-90, 30, 150].map(d => keep(M.sphere(2.2, 24).translate([r.neck * Math.cos(d * Math.PI / 180), r.neck * Math.sin(d * Math.PI / 180), z.bump])))), stiff = keep(still.subtract(bumps)), { lid, inlay } = all, heads = M.union(holes.map(([x, y]) => keep(M.cylinder(z.ceiling - .35 - z.deck - .5, cal.cartridge.rim_diameter / 2, cal.cartridge.rim_diameter / 2, 24).translate([x - across / 2, y - across / 2, z.deck + .5]))));
  const say = (is, v, most) => { if (!(v <= most)) bad.push(`${is}: ${v.toFixed(3)} mm³`); }, way = Array.from({ length: 13 }, (_, i) => lock.turn * i / 12), up = (man, by, turn = 0) => keep(keep(man.rotate([0, 0, turn])).translate([0, 0, by]));
  if (ring) say("the ring in the base", common(all.ring, all.base), .001); say("the inlay in the lid", common(inlay, lid), .001); for (const d of way) { say(`turned ${d.toFixed(0)}° from shut`, common(stiff, up(lid, 0, d)), .02); say(`its rounds, at ${d.toFixed(0)}°`, common(heads, up(lid, 0, d)), .001); } for (const d of [0, lock.turn]) say(`the bumps at ${d.toFixed(0)}°`, common(still, up(lid, 0, d)), .02);
  const click = Math.max(...way.slice(1, -1).map(d => common(still, up(lid, 0, d)))); if (!(click > .05)) bad.push(`no click: ${click}`); for (const h of [.5, 1, 2, 4]) say(`lifted ${h} when open`, common(still, up(lid, h, lock.turn)), .02);
  const held = split(still.intersect(up(lid, .5))).filter(m => m.volume() > .2).length; if (held !== 3) bad.push(`${held} lugs hold it`); for (const d of [-3, lock.turn + 3]) if (!(common(stiff, up(lid, 0, d)) > .1)) bad.push(`no stop at ${d.toFixed(0)}°`);
  const next = up(all.base, z.top), under = M.union([lid, inlay]); say("one can on another", common(under, next), .001); if (!(common(under, up(next, -.05)) > 1)) bad.push("the next can rests on nothing"); if (Math.abs(M.union([under, all.base]).boundingBox().max[2] - plan.high) > .005) bad.push("not as high as the plan says");
  for (const m of [...Object.values(all), ...used]) m.delete(); return bad;
}
// What of a part, as it lies, can't print without supports: faces that look down by more than 45° and aren't on the bed, unless there is a way across such a face that is a bridge: at most 12 mm, and held at both ends by what goes down from there
function printable({ P, I }, longest = 12) {
  const at = i => [P[3 * i], P[3 * i + 1], P[3 * i + 2]], tris = [], edges = new Map(), key = (a, b) => a * 67108864 + b, out = []; let low = Infinity; for (let i = 2; i < P.length; i += 3) low = Math.min(low, P[i]);
  for (let i = 0; i < I.length; i += 3) for (let a = 0; a < 3; a++) edges.set(key(I[i + a], I[i + (a + 1) % 3]), i);
  for (let i = 0; i < I.length; i += 3) {
    const [a, b, c] = [at(I[i]), at(I[i + 1]), at(I[i + 2])], u = b.map((x, k) => x - a[k]), v = c.map((x, k) => x - a[k]), n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...n);
    if (l > 1e-5 && n[2] / l < -Math.SQRT1_2 - .005 && Math.max(a[2], b[2], c[2]) > low + .01) tris.push(i);
  }
  const root = Uint32Array.from({ length: P.length / 3 }, (_, i) => i), top = i => { while (root[i] !== i) i = root[i] = root[root[i]]; return i; }, z = i => P[3 * i + 2], same = (a, b) => Math.abs(z(a) - z(b)) < 1e-4;      // what starts in the air: a point, an edge or a face with no neighbour lower, and under it nothing
  for (const k of edges.keys()) { const a = Math.floor(k / 67108864), b = k % 67108864; if (same(a, b)) root[top(a)] = top(b); }
  const held = new Set(), down = new Float64Array(P.length / 3); for (const k of edges.keys()) { const a = Math.floor(k / 67108864), b = k % 67108864; if (!same(a, b)) held.add(top(z(a) > z(b) ? a : b)); }
  for (let i = 0; i < I.length; i += 3) for (let a = 0; a < 3; a++) {      // the way out at each corner, by its faces' angles there: down where nothing is under it, up in the bottom of a hole
    const [p, q, r] = [0, 1, 2].map(k => at(I[i + (a + k) % 3])), u = q.map((x, k) => x - p[k]), v = r.map((x, k) => x - p[k]), n = u[0] * v[1] - u[1] * v[0], l = Math.hypot(u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], n); if (l > 1e-9) down[I[i + a]] += n / l * Math.atan2(l, u[0] * v[0] + u[1] * v[1] + u[2] * v[2]);
  }
  const told = new Set(); for (let i = 0; i < I.length; i++) { const p = I[i], k = top(p); if (down[p] < -1e-3 && z(p) > low + .01 && !held.has(k) && !told.has(k)) { told.add(k); out.push(`starts in the air at ${at(p).map(x => x.toFixed(2))}`); } }
  // A level edge, or one that leans by less than 3°, that both its faces rise from, nothing under it: a bridge if it is straight, no longer than one may be, and held at both ends. At a corner with something lower it is held
  const lower = new Set(), keels = [], line = Uint32Array.from({ length: P.length / 3 }, (_, i) => i), end = i => { while (line[i] !== i) i = line[i]; return i; }, TILT = Math.tan(3 * Math.PI / 180);
  const level = (a, b) => Math.abs(z(a) - z(b)) <= TILT * Math.hypot(P[3 * a] - P[3 * b], P[3 * a + 1] - P[3 * b + 1]) + 1e-4, minus = (p, q) => p.map((x, k) => x - q[k]), dot = (p, q) => p[0] * q[0] + p[1] * q[1] + p[2] * q[2], cross3 = (p, q) => [p[1] * q[2] - p[2] * q[1], p[2] * q[0] - p[0] * q[2], p[0] * q[1] - p[1] * q[0]];
  for (const k of edges.keys()) { const a = Math.floor(k / 67108864), b = k % 67108864; if (!level(a, b)) lower.add(z(a) > z(b) ? a : b); }
  for (let i = 0; i < I.length; i += 3) for (let a = 0; a < 3; a++) {      // or a face goes straight down from it, between two edges that are nearly level
    const [p, q, r] = [0, 1, 2].map(k => at(I[i + (a + k) % 3])), u = minus(q, p), v = minus(r, p), n = cross3(u, v), l = Math.hypot(...n); if (l < 1e-9) continue;
    const down = [n[0] * n[2] / l / l, n[1] * n[2] / l / l, n[2] * n[2] / l / l - 1]; if (down[2] < -.01 && dot(cross3(u, down), n) > 0 && dot(cross3(down, v), n) > 0) lower.add(I[i + a]);
  }
  const beside = (i, p, q) => {                        // up: the face rises from the edge p, q; looks: where it faces, -1 is straight down
    const r = [0, 1, 2].map(k => I[i + k]).find(k => k !== p && k !== q), [a, b, c] = [I[i], I[i + 1], I[i + 2]].map(at), n = cross3(minus(b, a), minus(c, a)), e = minus(at(q), at(p)), v = minus(at(r), at(p)), w = v.map((x, k) => x - e[k] * dot(v, e) / dot(e, e)); return { up: w[2] > .02 * Math.hypot(...w), looks: n[2] / (Math.hypot(...n) || 1) };
  };
  for (const [k, i] of edges) { const a = Math.floor(k / 67108864), b = k % 67108864; if (a > b || !level(a, b) || Math.max(z(a), z(b)) < low + .01) continue; const two = [beside(i, a, b), beside(edges.get(key(b, a)), a, b)]; if (two.every(f => f.up && f.looks < TILT) && two.some(f => f.looks < -1e-3)) keels.push([a, b]); }
  for (const [a, b] of keels) if (!lower.has(a) && !lower.has(b)) line[end(a)] = end(b);
  const runs = new Map(); for (const [a, b] of keels) { const k = lower.has(a) ? lower.has(b) ? key(a, b) : end(b) : end(a), run = runs.get(k) || { long: 0, ends: [], at: a }; run.long += Math.hypot(...at(a).map((x, i) => x - at(b)[i])); run.ends.push(...[a, b].filter(i => lower.has(i))); runs.set(k, run); }
  for (const { long, ends, at: a } of runs.values()) if (ends.length !== 2 || long > longest || long > Math.hypot(...at(ends[0]).map((x, i) => x - at(ends[1])[i])) + .01) out.push(`a keel in the air at ${at(a).map(x => x.toFixed(2))}, ${long.toFixed(2)} mm, held at ${ends.length} ends`);
  const bad = new Set(tris), seen = new Set();
  for (const first of tris) {
    if (seen.has(first)) continue;
    const group = [first], rim = []; seen.add(first);
    for (const i of group) for (let a = 0; a < 3; a++) {
      const p = I[i + a], q = I[i + (a + 1) % 3], j = edges.get(key(q, p)); if (bad.has(j)) { if (!seen.has(j)) { seen.add(j); group.push(j); } continue; }
      const other = [0, 1, 2].map(k => I[j + k]).find(k => k !== p && k !== q), z = at(other)[2]; rim.push([at(p), at(q), z < Math.min(at(p)[2], at(q)[2]) - 1e-4]);
    }
    let least = "", fine = false;
    for (let way = 0; way < 12 && !fine; way++) {
      const [c, s] = [Math.cos(way * Math.PI / 12), Math.sin(way * Math.PI / 12)], flat = rim.map(([p, q, held]) => [[p[0] * c + p[1] * s, p[1] * c - p[0] * s], [q[0] * c + q[1] * s, q[1] * c - q[0] * s], held]), levels = [...new Set(flat.flatMap(([p, q]) => [p[1], q[1]]))].sort((a, b) => a - b); fine = true;
      for (let k = 1; k < levels.length && fine; k++) {
        if (levels[k] - levels[k - 1] < 1e-3) continue;
        const y = (levels[k] + levels[k - 1]) / 2, cross = flat.filter(([p, q]) => p[1] < y !== q[1] < y).map(([p, q, held]) => [p[0] + (q[0] - p[0]) * (y - p[1]) / (q[1] - p[1]), held]).sort((a, b) => a[0] - b[0]);
        for (let e = 0; e + 1 < cross.length; e += 2) if (cross[e + 1][0] - cross[e][0] > 1e-3 && (!cross[e][1] || !cross[e + 1][1] || cross[e + 1][0] - cross[e][0] > longest)) { fine = false; least ||= `${(cross[e + 1][0] - cross[e][0]).toFixed(2)} mm, ${cross[e][1] && cross[e + 1][1] ? "held" : "loose"}`; }
      }
    }
    if (!fine) out.push(`from ${at(I[first]).map(x => x.toFixed(2))} ${least}`);
  }
  return out;
}

(async () => {
  const asked = process.argv.slice(2), lost = asked.filter(p => !PARTS[p]); if (lost.length) { console.log(`no part ${lost.join(", ")}: there is ${Object.keys(PARTS).join(", ")}`); process.exit(1); }
  for (const p of asked.length ? asked : Object.keys(PARTS)) await PARTS[p]();
  console.log(fails ? fails + " FAILED" : "all as it should be"); process.exit(fails ? 1 : 0);
})().catch(e => { console.log("FAIL", e.stack || e); process.exit(1); });
