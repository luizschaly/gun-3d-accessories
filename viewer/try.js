"use strict";
// Try it: the chosen frames, trays or cans as loose things with their real weights, worked out live by MuJoCo (viewer/mujoco/,
// loaded when the page is first opened). Pick a part and drag it: it hangs from that point, and lets go with its speed. A
// drawer is pulled along its bay, by any part of it.
// Weights: each part's filament (config.json print_parts, or mass_g and supports), its silica gel and its rounds; where the
// weight sits and how hard a body is to turn come from the part's own mesh. Collisions use plain blocks, not the meshes.
// A slider's column is what the Playground draws and columnSum() reckons with: on its base with its feet drawn out, clipped, a plain cover on top, tied to the wall or not. MuJoCo says what happens; whether it stands is said by the
// sum, before anything falls. The two must agree (tools/site_test.js, "try").
// Address: #<product>/try/<caliber>/<variant>/<layers>/<flags>, as the Editor's, with the flags "base", "notie" (on its base, but not tied to the wall) and "far" (its drawers may come all the way out).
// base: it is on its base, as it is until an address that names a caliber says otherwise; tie: tied, when it is on one; rope: what the tie holds it with; low: where its feet meet the table in front; untied: "Drop it" took the tie off; by: what moved it last, "hand" (the frame itself was taken), "drop" (the button) or "" (a drawer, or nothing); sent: O was pressed since, so a column that its drawer tips went over by that; fell: how it went over (tryFell()); word: how it stands (trySteady()); pulls: how hard the tie is pulled, N; told: the verdict said last
const TR = { mj: null, sim: null, data: null, bodies: [], hand: null, noise: null, last: 0, owed: 0, still: 0, token: 0, floor: 0, box: null, base: true, tie: true, far: false, rope: null, low: null, untied: false, by: "", sent: false, fell: null, word: null, pulls: 0, feet: null, mu: null, told: "", hash: "", speed: 1, rubs: null, moved: 0 };      // speed: 1, .5, .25, or 0: paused (motion.js); rubs: what touches (tryRubs()), only while Friction is on
const DT = 0.002;                                      // the step, s
// Frictions, all assumed: plastic on plastic (a drawer on its runners too), plastic on a table, and a slider's rubber feet, from a poor to a good grip. Its config.json has the numbers its generator reckons with.
// roll: what brakes a can that rolls on its side, mm: as if its weight pressed so far in front of where it touches. A guess, kept small: nobody has measured it for these prints, and it depends on the table
const ASSUMED = { plastic: 0.3, table: 0.35, roll: 0.5 }, assumed = () => ({ ...ASSUMED, ...(set.accessories || {}).assumed });
const tryOK = () => !!(cfg && !cfg.simulation && set && set.calibers.some(c => c.layer_pitch && c.round_g && c.holes));
const SPIN = 0.0005;                                   // m: the same for turning on the spot. Only what rolls is asked about either (condim 6)
const mjc = (...mm) => mm.map(v => (v / 1000).toFixed(6)).join(" ");      // millimetres to MuJoCo's metres

function physics() {                                   // MuJoCo, once; a failed load may be tried again
  if (!TR.mj) {
    TR.mj = (async () => {
      const [js, wasm] = await Promise.all([readRoot("viewer/mujoco/mujoco.js?v=4.2.0"), readRoot("viewer/mujoco/mujoco.wasm.gz?v=4.2.0").then(gunzip)]);
      const url = URL.createObjectURL(new Blob([js], { type: "text/javascript" }));
      try { return await (await import(url)).default({ wasmBinary: wasm, locateFile: f => f }); } finally { URL.revokeObjectURL(url); }
    })();
    TR.mj.catch(() => TR.mj = null);
  }
  return TR.mj;
}

// ------------------------------------------------------------------ weights
// A piece of a body: {g, at: its centre (mm), s: its spread, the mean of (p - at)(p - at) as [xx, yy, zz, xy, xz, yz]}
const spreads = new Map();
function meshSpread(m) {                               // of a mesh as if it were solid, in the file's coordinates
  if (!spreads.has(m.geo.id)) {
    const v = loose(m); let V = 0; const c = [0, 0, 0], q = [0, 0, 0, 0, 0, 0], IJ = [[0, 0], [1, 1], [2, 2], [0, 1], [0, 2], [1, 2]], [ox, oy, oz] = [v[0], v[1], v[2]];
    for (let i = 0; i < v.length; i += 9) {            // the tetrahedra between the first point and every triangle
      const a = [v[i] - ox, v[i+1] - oy, v[i+2] - oz], b = [v[i+3] - ox, v[i+4] - oy, v[i+5] - oz], d = [v[i+6] - ox, v[i+7] - oy, v[i+8] - oz], w = dot(a, cross(b, d)) / 6, s = [a[0] + b[0] + d[0], a[1] + b[1] + d[1], a[2] + b[2] + d[2]];
      V += w; for (let k = 0; k < 3; k++) c[k] += w * s[k] / 4;
      IJ.forEach(([k, l], n) => q[n] += w / 20 * (s[k] * s[l] + a[k] * a[l] + b[k] * b[l] + d[k] * d[l]));
    }
    const at = c.map(x => x / V); spreads.set(m.geo.id, { at: at.map((x, k) => x + v[k]), s: IJ.map(([k, l], n) => q[n] / V - at[k] * at[l]) });
  }
  return spreads.get(m.geo.id);
}
const SPOT = [[0, 3, 4], [3, 1, 5], [4, 5, 2]];        // where [row][column] is in a spread
function meshPiece(it, g) {
  const { at, s } = meshSpread(it.m), P = it.m.pose, off = shifts(it.m, it.off);
  return { g, at: P.map(([k, sg], a) => sg * at[k] + off[a]), s: [[0, 0], [1, 1], [2, 2], [0, 1], [0, 2], [1, 2]].map(([a, b]) => P[a][1] * P[b][1] * s[SPOT[P[a][0]][P[b][0]]]) };
}
const boxPiece = ([lo, hi], g) => ({ g, at: lo.map((v, a) => (v + hi[a]) / 2), s: [...lo.map((v, a) => (hi[a] - v) ** 2 / 12), 0, 0, 0] });
function inertial(pieces) {                            // all of a body's pieces as MuJoCo's <inertial>
  const g = pieces.reduce((a, p) => a + p.g, 0), at = [0, 1, 2].map(a => pieces.reduce((s, p) => s + p.g * p.at[a], 0) / g), S = [0, 0, 0, 0, 0, 0];
  for (const p of pieces) { const d = sub(p.at, at); [[0, 0], [1, 1], [2, 2], [0, 1], [0, 2], [1, 2]].forEach(([a, b], n) => S[n] += p.g * (p.s[n] + d[a] * d[b])); }
  const I = [S[1] + S[2], S[0] + S[2], S[0] + S[1], -S[3], -S[4], -S[5]].map(v => (v * 1e-9).toExponential(6));
  return { g, at, xml: `<inertial pos="${mjc(...at)}" mass="${g / 1000}" fullinertia="${I.join(" ")}"/>` };
}
// What an item weighs, where it is: itself, and the silica gel in a slider's cassette. The rounds are counted apart
function piecesOf(c, it) {
  const g = it.kind === "rounds" ? 0 : partGrams(c, it); return [...(g ? [meshPiece(it, g)] : []), ...(c.open && it.name === "Silica cassette" ? [boxPiece(boxOf(it), c.silica_g / drawersOf(c).length)] : [])];
}

// ------------------------------------------------------------------ the bodies
// The scene's items sorted into bodies, with the weights and the collision boxes. body: {name, pieces, geoms, items, drawers}
const solid = ([lo, hi], more = "") => `<geom type="box" pos="${mjc(...lo.map((v, a) => (v + hi[a]) / 2))}" size="${mjc(...lo.map((v, a) => Math.max(0.2, (hi[a] - v) / 2)))}" ${more}/>`;
function rounds(c, n, off) {                           // the rounds in their holes: a cylinder's weight each
  const R = c.cartridge.rim_diameter / 2, L = c.cartridge.overall_length, z = c.height - c.hole_depth, s = [R * R / 4, R * R / 4, L * L / 12, 0, 0, 0];
  return c.holes.slice(0, n).map(([x, y]) => ({ g: c.round_g, at: add([x, y, z + L / 2], off), s }));
}
const roundsTop = c => c.height - c.hole_depth + c.cartridge.overall_length;
// A slider's column: one body, for its clips hold its frames together, with the drawers sliding in it, from the bottom up. A drawer: {stops: stopsOf(), last: the one it ends at now, free: how far its knob is turned, 0 to 1, knob: it has
// one, goal: {to: mm, t: s since} while it goes somewhere by itself, taken: a hand has it, runners: the items that go only a part of its way}. Half as far, half the weight: that much of a runner is in the drawer, the rest in the frame
async function sliderBodies(c, layers, list, n) {
  const A = set.accessories, high = c.layer_pitch, col = { name: "Frame", pieces: [], geoms: "", items: [], drawers: [] }, places = drawersOf(c), stops = stopsOf(c), own = (it, B) => { B.items.push(it); B.pieces.push(...piecesOf(c, it)); return boxOf(it); };
  for (let k = 0; k < layers; k++) {
    const ds = places.map((at, nth) => { const m = roundsOf(c, n, nth), off = add(at, [0, 0, k * high]); return { name: "Drawer", k, nth, rounds: m, pieces: rounds(c, m, off), geoms: "", items: [], runners: [], stops, last: tryLast(stops), free: 0, goal: null, taken: false, top: m ? off[2] + roundsTop(c) : -Infinity }; });
    for (const it of list.filter(i => i.layer === k)) {
      const d = it.slides && ds[it.drawer];
      if (d && it.slides < 1) { d.runners.push(it); for (const p of piecesOf(c, it)) { d.pieces.push({ ...p, g: p.g * it.slides }); col.pieces.push({ ...p, g: p.g * (1 - it.slides) }); } continue; }
      const b = own(it, d || col);
      if (it.name === "Frame") col.geoms += solid([b[0], [b[1][0], b[1][1], b[0][2] + high]]);      // closed as it is
      else if (it.kind === "tray") d.geoms += solid([b[0], [b[1][0], b[1][1], Math.max(b[1][2], d.top)]]);
      else if (d && isFront(it)) d.geoms += solid(b);
      if (d && it.part?.turns) d.knob = true;
    }
    col.drawers.push(...ds);
  }
  const boxes = Array.from({ length: layers }, (_, k) => ({ key: "0,0", k })), joins = playJoins(boxes, { acc: TR.base, tie: TR.base }), got = await Promise.all(joins.map(({ a, how }) => mesh(a.view || a.file, how))), z = A.sums.ground, front = Math.min(...A.feet.at.map(p => p[1]));
  // A free column leans before it falls, by the play its feet have and what they bend, so many mm for each metre of its height (the sum's "leans_a_metre"): so the rubber that is out in front stands that much off the table until then
  const lift = A.sums.free.leans_a_metre / 1000 * (A.sums.tied.line - A.sums.free.line);
  joins.forEach(({ a, box, at }, i) => {
    const it = { m: got[i], off: add(at, [0, 0, box.k * high]), col: hex(a.color), id: a.id, groups: a.groups, layer: box.k, name: a.name, kind: "part", part: a, src: a }; it.base = it.off;
    if (/^(tie|pin)$/.test(a.id)) { (col.tie ||= []).push(it); return; }      // the wall has them: they stay where they are
    const b = own(it, col), out = /^foot/.test(a.id); it.gives = out && lift; if (a.id !== "clip") col.geoms += solid(out ? [[b[0][0], b[0][1], b[0][2] + lift], b[1]] : b);
  });
  if (TR.base) {                                       // rubber feet under it
    const { at, r, out } = A.feet, ahead = p => p[1] === front; TR.feet ||= [false, true].map(o => lathe([[0, 0], [r, 0], [r, out], [0, out]], at.filter(p => ahead(p) === o).map(p => [...p, z])));
    TR.feet.forEach((m, o) => col.items.push({ m, off: NOWHERE, base: NOWHERE, col: hex("#1E2328"), id: "rubber-foot", groups: ["base"], layer: 0, name: "Rubber foot", kind: "part", part: {}, gives: o && lift }));
    for (const p of at) col.geoms += `<geom type="cylinder" pos="${mjc(...p, z + out / 2 + (ahead(p) && lift))}" size="${mjc(r, out / 2)}" friction="${TR.mu.feet[1]} 0.005 0.0001"/>`;
    TR.low = [(col.items[0].m.min[0] + col.items[0].m.max[0]) / 2 + col.items[0].off[0], front - r, z];
    const { z: up, gives } = A.sums.tied, b = boxOf(col.tie[0]), y = b[0][1]; TR.rope = { top: (layers - 1) * high + up, y, x: [b[0][0], b[1][0]], gives };
  }
  return [col];
}
const tryLast = stops => TR.far ? stops.at(-1) : stops[0], tied = () => TR.base && TR.tie;
const ends = (it, h, wide) => {                        // the pins on top of a support, this wide: the middles of what is highest
  const { m, off } = it, s = shifts(m, off), { P } = m.geo, top = boxOf(it)[1][2] - 0.4, out = [];
  for (let i = 0; i < P.length; i += 3) {
    const p = shown3(m.pose, s, P, i); if (p[2] < top) continue;
    const near = out.find(q => Math.hypot(q.p[0] - p[0], q.p[1] - p[1]) < wide + 1);
    if (near) { near.lo = near.lo.map((v, a) => Math.min(v, p[a])); near.hi = near.hi.map((v, a) => Math.max(v, p[a])); } else out.push({ p, lo: p, hi: p });
  }
  return out.map(q => [(q.lo[0] + q.hi[0]) / 2, (q.lo[1] + q.hi[1]) / 2, top + 0.4 - h]);
};
function trayBodies(c, layers, list, n) {     // trays with their supports on top; the pins of one stand in the holes of the next
  const st = set.stacking, r = st.pin_diameter / 2, h = c.supports.pin_height, out = []; let pins = null;
  for (let k = 0; k < layers; k++) {
    const up = k * c.layer_pitch, b = { name: layers > 1 ? `Tray ${k + 1}` : "Tray", pieces: rounds(c, n, [0, 0, up]), geoms: "", items: list.filter(i => i.layer === k), drawers: [] }, tops = [];
    for (const it of b.items) {
      const B = boxOf(it);
      if (it.kind === "tray") { b.pieces.push(meshPiece(it, partGrams(c, it))); b.geoms += solid([B[0], [B[1][0], B[1][1], up + c.height]]); b.foot = B[0]; }
      else if (it.kind === "support" || it.kind === "lid") {
        b.pieces.push(meshPiece(it, partGrams(c, it)));
        if (it.kind === "lid") continue;
        const own = ends(it, h, st.pin_diameter); tops.push(...own);
        if (/cassette/i.test(it.name)) { b.pieces.push(boxPiece(B, c.supports.silica_g_per_layer)); b.geoms += solid([[B[0][0], B[0][1], up + c.height], [B[1][0], B[1][1], B[1][2] - h]]); }
        else for (const [x, y, z] of own) b.geoms += solid([[x - 3.5, y - 3.5, up + c.height], [x + 3.5, y + 3.5, z]]);
      }
    }
    if (n) for (const half of [0, 1]) {                // what stands up out of the holes, in front of the cassette and behind it
      const hs = c.holes.slice(0, n).filter(q => q[1] > c.supports.centre_footprint[2] === !!half), R = c.cartridge.rim_diameter / 2, xs = hs.map(q => q[0]), ys = hs.map(q => q[1]);
      if (hs.length) b.geoms += solid([[Math.min(...xs) - R, Math.min(...ys) - R, up + c.height], [Math.max(...xs) + R, Math.max(...ys) + R, up + roundsTop(c)]]);
    }
    for (const [x, y, z] of tops) b.geoms += `<geom type="cylinder" pos="${mjc(x, y, z + h / 2)}" size="${mjc(r, h / 2)}" contype="2" conaffinity="0"/>`;
    pins = pins || tops.map(p => [p[0], p[1]]);
    const q = r + 0.3, t = 0.8, wall = (x0, x1, y0, y1) => solid([[x0, y0, up], [x1, y1, up + h]], 'contype="0" conaffinity="2"');
    for (const [x, y] of pins) b.geoms += wall(x - q - 2 * t, x - q, y - q, y + q) + wall(x + q, x + q + 2 * t, y - q, y + q) + wall(x - q, x + q, y - q - 2 * t, y - q) + wall(x - q, x + q, y + q, y + q + 2 * t);
    out.push(b);
  }
  return out;
}
// Cans with their lids shut, each a round body with a soft edge above and below. The one above stands on the lid's flat top, flat on flat: with a plate in each, of three square blocks whose twelve corners lie on the edge of that flat, as far out as the
// real ones touch, and the physics finds more points to rest on there than between two round ends. The rim on the lid (bit 4) meets only the ring of blocks round it in the can above: it keeps that one in line and carries nothing, and nothing else holds it
function canBodies(c, layers, list, n) {
  const [wide, , high] = c.size, R = wide / 2, { top_r, edge, ridge, tall, play } = c.foot, top = high - tall, side = top_r * Math.SQRT1_2, N = 12, inner = ridge + play, half = inner * Math.tan(Math.PI / N), thick = 3;
  return Array.from({ length: layers }, (_, k) => {
    const up = k * c.layer_pitch, own = list.filter(i => i.layer === k), round = (rad, lo, hi, more = "") => `<geom type="cylinder" pos="${mjc(0, 0, up + (lo + hi) / 2)}" size="${mjc(rad, (hi - lo) / 2)}" ${more}/>`, plate = (lo, hi) => [0, 30, 60].map(a => solid([[-side, -side, up + lo], [side, side, up + hi]], `euler="0 0 ${a}"`)).join("");
    const roll = `condim="6" friction="${TR.mu.plastic} ${SPIN} ${TR.mu.roll / 1000}"`, held = Array.from({ length: N }, (_, i) => { const a = (i + .5) * 2 * Math.PI / N, m = inner + thick / 2; return `<geom type="box" pos="${mjc(m * Math.cos(a), m * Math.sin(a), up + tall)}" size="${mjc(thick / 2, half, tall)}" euler="0 0 ${(a * 180 / Math.PI).toFixed(3)}" contype="0" conaffinity="4"/>`; }).join("");
    return { name: layers > 1 ? `Can ${k + 1}` : "Can", pieces: [...rounds(c, n, [0, 0, up]), ...own.flatMap(it => piecesOf(c, it))], items: own, drawers: [],
      geoms: held + round(ridge, top, high, 'contype="4" conaffinity="0"') + plate(0, edge) + round((R + top_r) / 2, edge / 3, top - edge / 3, roll) + round(R, edge, top - edge, roll) + plate(top - edge, top) };
  });
}
// The tie, as ropes from its place in the cover, each to a point a metre off: what is held back is only what moves away from there, and only once the play is used up. Forward first (tryForces() reads how hard those two are pulled), then
// back, to the sides and up: a tied column is neither pushed over nor lifted off. A rope at each side, so that it doesn't turn about the tie, and one down from the cover's front: the tie lies deep in the cover, and its front can't be
// swung up about it either
const ropes = () => {
  const R = TR.rope; if (!R) return []; const [l, r] = R.x.map(x => [x, R.y, R.top]), up = 2 * R.gives;      // up: more, for the back rises as the column leans forward
  return [[l, [0, 1e3, 0]], [r, [0, 1e3, 0]], [l, [0, -1e3, 0]], [r, [0, -1e3, 0]], [l, [1e3, 0, 0]], [l, [-1e3, 0, 0]], [l, [0, 0, -1e3], up], [r, [0, 0, -1e3], up], [[(l[0] + r[0]) / 2, 0, R.top], [0, 0, -1e3], up]];
};
function scene(bodies, floor) {                        // as MuJoCo's XML. noslip: or a column that leans on its tie creeps forward on its feet, a millimetre in four seconds, for MuJoCo's friction gives a little
  let id = 0; const R = ropes(), site = (n, at) => `<site name="${n}" pos="${mjc(...at)}"/>`;
  const xml = bodies.map(b => {
    const root = Object.assign(b, { id: ++id, root: id, w: inertial(b.pieces) });
    const inner = b.drawers.map(d => {
      Object.assign(d, { id: ++id, root: root.id, w: inertial(d.pieces) });
      return `<body>${d.w.xml}<joint type="slide" axis="0 -1 0" range="0 ${d.last / 1000}" frictionloss="${(d.drag = TR.mu.plastic * d.w.g * G_N).toFixed(4)}" damping="0.4" solreflimit="0.006 0.6" solreffriction="0.004 1" solimpfriction="0.999 0.9999 0.001"/>${d.geoms}</body>`;
    }).join("");
    return `<body>${root.w.xml}<freejoint/>${b.geoms}${b.drawers.length ? R.map(([at], i) => site("c" + i, at)).join("") : ""}${inner}</body>`;
  }).join("");
  return `<mujoco><compiler balanceinertia="true"/><option timestep="${DT}" integrator="implicitfast" cone="elliptic" impratio="5"${bodies[0].drawers.length ? ' noslip_iterations="4"' : ""}/><size memory="24M"/>
    <default><geom mass="0" friction="${TR.mu.plastic} ${SPIN} 0.0001" solref="0.006 0.9" solimp="0.9 0.98 0.0005"/></default>
    <worldbody><geom type="plane" size="0 0 1" pos="${mjc(0, 0, floor)}" friction="${TR.mu.table} ${SPIN} 0.0001" conaffinity="3"/>${R.map(([at, to], i) => site("w" + i, add(at, to))).join("")}${xml}</worldbody>
    ${R.length ? `<tendon>${R.map(([, , gives = TR.rope.gives], i) => `<spatial name="t${i}" limited="true" range="0 ${1 + gives / 1000}" solreflimit="0.006 1" solimplimit="0.95 0.99 0.0005"><site site="w${i}"/><site site="c${i}"/></spatial>`).join("")}</tendon><sensor><tendonlimitfrc tendon="t0"/><tendonlimitfrc tendon="t1"/></sensor>` : ""}</mujoco>`;
}
function tryTie() {                                    // on or off, as it is now; its parts are there while it is on
  if (TR.rope) ropes().forEach(([, , gives = TR.rope.gives], i) => TR.sim.tendon_range[2 * i + 1] = tied() ? 1 + gives / 1000 : 1e3);
  items = TR.all.flatMap(b => [...b.items, ...(b.runners || [])]).concat(tied() && TR.bodies[0].tie || []); TR.pulls = 0; Pieces.settle();
}

// A tray and a frame bump as plain blocks, whose corners stand out where the model's are cut off: for every corner of its blocks, the nearest one of the model, within 25 mm. Friction draws there what touches at that corner (friction.js). Looked for once, for a model has a hundred
// thousand of them. A can's blocks are round, as it is
function skinCorners(b) {
  const S = TR.sim, out = []; if (twists(cal)) return out;
  for (let g = 0; g < S.ngeom; g++) if (S.geom_bodyid[g] === b.id && S.geom_type[g] === 6 && S.geom_contype[g] & 1) for (let i = 0; i < 8; i++) out.push({ at: [0, 1, 2].map(a => (S.geom_pos[3 * g + a] + (i >> a & 1 ? 1 : -1) * S.geom_size[3 * g + a]) * 1000), near: 625 });
  for (const it of b.items) { if (it.kind === "rounds" || !it.m.geo.P) continue; const P = it.m.geo.P, s = shifts(it.m, it.off), [[x0, y0, z0], [x1, y1, z1]] = boxOf(it), ask = out.filter(({ at: [x, y, z] }) => x > x0 - 25 && x < x1 + 25 && y > y0 - 25 && y < y1 + 25 && z > z0 - 25 && z < z1 + 25);
    if (ask.length) for (let i = 0, [[ka, sa], [kb, sb], [kc, sc]] = it.m.pose; i < P.length; i += 3) { const x = sa * P[i + ka] + s[0], y = sb * P[i + kb] + s[1], z = sc * P[i + kc] + s[2]; for (const c of ask) { const d = (x - c.at[0]) ** 2 + (y - c.at[1]) ** 2 + (z - c.at[2]) ** 2; if (d < c.near) { c.near = d; c.on = [x, y, z]; } } } }
  return out.filter(c => c.on && c.near > 1);
}

// ------------------------------------------------------------------ entering, building, starting again
async function tryEnter(hash) {
  const h = hash || kept(TR.hash), fl = h && h.split("/").length > 2 ? h.split("/").pop().split(",") : h || !TR.hash ? ["base"] : null; if (fl) Object.assign(TR, { base: fl.includes("base"), tie: !fl.includes("notie"), far: fl.includes("far") });
  if (h) applyCurrentHash("#" + splitHash(h).rest.replace(/^#?try\/?/, ""), true);
  else if (cal && !+$("nrounds").value) pendingRounds = 1e4;      // full: the weight is what this page is about
  Motion.start(); await tryBuild(false);
}
async function tryBuild(keep = true) {
  const t = ++TR.token, c = cal, layers = layersOf(c), variant = c.files[$("variant").value] ? $("variant").value : "insert";
  tryStop(); for (const id of ["tbasel", "ttiel", "tfarl"]) $(id).hidden = !c.open; TR.mu = assumed(); TR.rope = null;
  tint(c.color); roundsSlider(c); trySwitches(); sync(); tryHash();
  $("layers").options[1].text = "Stack of 2"; $("layers").options[2].text = "Stack of 3";
  const n = roundsWanted(); status(TR.data ? "Loading " + c.name + "…" : "Loading the physics…"); tryFree(); tryBlank("Loading…"); whatButton("twhat", c);      // what still stands there is another one, and stands still
  let mj, list, bodies;
  try {
    [mj, list] = await Promise.all([physics(), productItems(c, variant, layers)]);
    list.push(...roundItems(c, layers, n));
    bodies = c.open ? await sliderBodies(c, layers, list, n) : twists(c) ? canBodies(c, layers, list, n) : trayBodies(c, layers, list, n);
  } catch (err) { if (t === TR.token) { items = []; TR.bodies = []; redraw(); tryBlank("Couldn’t load it", "The models or the physics didn’t come.", () => tryBuild(keep)); status(""); console.warn(err); if (Card.folded) Card.fold(false); } return; }      // the card says it, so it has to be there
  if (t !== TR.token || mode !== "try") return;
  status("");
  TR.bodies = bodies; TR.all = bodies.flatMap(b => [b, ...b.drawers]); TR.click = c.click_n ? c.click_n[FRONT.now] : 0; for (const b of TR.all) for (const it of [...b.items, ...(b.runners || [])]) it.of = b;
  TR.floor = LOOK.floor = Math.min(...TR.all.flatMap(b => b.items.map(it => boxOf(it)[0][2])));
  TR.sim = mj.MjModel.from_xml_string(scene(bodies, TR.floor)); TR.data = new mj.MjData(TR.sim); TR.lib = mj;
  Object.assign(TR, { by: "", fell: null, word: null, rubs: null, moved: 0 }); for (const b of TR.all) b.corners = skinCorners(b); tryTie(); mj.mj_forward(TR.sim, TR.data); tryApply();
  const b = bounds(items, true); TR.box = c.open ? [add(b[0], [0, -bodies[0].drawers[0].last, 0]), b[1]] : [b[0], add(b[1], [0, 0, 25])];
  frameAll(keep); tryPanel(); tryKick();
}
function tryStop() { stopClock(); TR.hand = null; TR.owed = TR.last = 0; }
function tryFree() { if (TR.data) { TR.data.delete(); TR.sim.delete(); } TR.data = TR.sim = null; }
function tryLeave() { TR.token++; clearTimeout(TR.wait); tryStop(); tryFree(); TR.bodies = []; TR.rubs = null; LOOK.floor = null; tryBlank(); refresh("twhat", ""); }
function tryHash() {
  const c = cal, at = [c.id, $("variant").value, $("layers").value, [frontFlag(), roundsWanted() && "r" + roundsWanted(), ...(c.open ? [TR.base && "base", TR.base && !TR.tie && "notie", TR.far && "far"] : []), ...Pieces.flags(), ...editFlags(c.id)].filter(Boolean).join(",")];
  TR.hash = "try/" + at.join("/").replace(/\/+$/, ""); setAddress(withProduct(TR.hash));
}
function trySwitches() { $("tbase").checked = TR.base; $("ttie").disabled = !TR.base; $("ttie").checked = tied(); $("tfar").checked = TR.far; }
function tryRestart() {
  if (!TR.data) return;
  Object.assign(TR, { hand: null, untied: false, by: "", sent: false, fell: null, word: null, rubs: null, moved: 0 }); for (const b of TR.bodies) for (const d of b.drawers) { Object.assign(d, { free: 0, goal: null, taken: false, felt: null, table: undefined, held: false }); TR.sim.dof_frictionloss[6 + d.id - 2] = d.drag = TR.mu.plastic * d.w.g * G_N; }      // its brake too as at the first, or the next run would be another one
  TR.lib.mj_resetData(TR.sim, TR.data); TR.lib.mj_forward(TR.sim, TR.data); tryKick();
}

// ------------------------------------------------------------------ running
const tryKick = () => { TR.still = 0; if (!ticking && TR.data) { TR.last = 0; tick(tryFrame); } };
function tryFrame(ts) {
  if (mode !== "try" || !TR.data) return;
  TR.owed = Math.min(0.05, TR.owed + (TR.last ? (ts - TR.last) / 1000 : DT) * TR.speed); TR.last = ts; if (!TR.speed) { TR.owed = TR.last = 0; tryApply(); tryRubs(); tryLive(); draw(); return; }      // paused: what is asked for is seen, but no time goes by
  tryRubs(); const t0 = performance.now(), was = tryPace();       // a slow device gets slow motion, not a frozen page
  while (TR.owed >= DT && performance.now() - t0 < 14) { tryForces(); TR.lib.mj_step(TR.sim, TR.data); TR.owed -= DT; if (Friction.live) tryRubs(); }      // every step's: a knock is over in one or two, and a picture's last would stand for all of them
  tryKnock(was); tryApply(); tryLive();
  const speed = TR.data.qvel.reduce((a, v) => Math.max(a, Math.abs(v)), 0); if (speed >= 0.004) TR.moved = TR.data.time;
  TR.still = speed < 0.004 && !TR.hand && !TR.all.some(d => d.goal || d.free % 1) ? TR.still + 1 : 0;
  if (TR.still < 30 || TR.word?.late) tick(tryFrame);                   // at rest: nothing to work out until it is touched
  draw();
}
function tryApply() {                                  // where MuJoCo has every body
  const { xpos, xmat } = TR.data;
  for (const b of TR.all) {
    const p = 3 * b.id, m = 9 * b.id;
    b.body = { R: new Float32Array([0, 3, 6, 1, 4, 7, 2, 5, 8].map(i => xmat[m + i])), t: [0, 1, 2].map(a => xpos[p + a] * 1000) };
    for (const it of b.items) {
      it.body = b.body; if (it.gives) { const low = carry(b.body, TR.low)[2]; it.off = add(it.base, [0, 0, Math.max(0, Math.min(it.gives, TR.floor - low))]); }      // a foot's play, as the column leans on it
      if (b.knob && it.part && (it.part.turns || it.part.locks)) { it.off = it.base; knobTurn(it, b.free, b.body); }
    }
    for (const it of b.runners || []) it.body = { R: b.body.R, t: carry({ R: b.body.R, t: b.body.t }, [0, (1 - it.slides) * slid(b), 0]) };
  }
}
// As it stands at the start, with not a step done: each presses on what is under it with its own weight and that of all on it. Where: a few steps of a copy settle it, a hundredth of a millimetre
function tryStanding() {
  const { lib, sim, bodies } = TR, e = new lib.MjData(sim); for (let i = 0; i < 10; i++) lib.mj_step(sim, e); const rows = tryTouches(e), sums = new Map(rows.map(r => [r.key, 0])); e.delete(); let g = 0;
  for (let i = bodies.length; i--;) { g += [bodies[i], ...bodies[i].drawers].reduce((a, b) => a + b.w.g, 0); sums.set(`${i ? bodies[i - 1].id : 0},${bodies[i].id}`, g * G_N); }
  return { t: 0, rows, sums, v: new Map(bodies.map(b => [b.id, [0, 0, 0]])), felt: new Map(bodies.map(b => [b.id, { up: 9.81, side: 0, lean: 0 }])), from: -1, known: true };
}
// What touches what, for Friction (touchSums(), friction.js), as MuJoCo has it after the last step: {key, a, b: the bodies' ids, a the lower one, 0 the table, p: mm, n: N, mu}; pins: only what keeps a stack in line. It only reads
function tryTouches(D) {
  const S = TR.sim, all = D.contact, rows = [], root = id => TR.all.find(b => b.id === id)?.root;
  for (let k = 0; k < D.ncon; k++) {
    const c = all.get(k), at = c.efc_address; if (at >= 0) { const g = c.geom, [a, b] = [S.geom_bodyid[g[0]], S.geom_bodyid[g[1]]].sort((x, y) => x - y), pins = !!a && !!((S.geom_contype[g[0]] | S.geom_contype[g[1]]) & 6), p = c.pos;
      if (root(a) !== root(b)) rows.push({ key: `${a},${b}${pins ? ",pins" : ""}`, a, b, p: [p[0] * 1000, p[1] * 1000, p[2] * 1000], n: D.efc_force[at], mu: c.friction[0] }); } c.delete();
  }
  all.delete(); return rows;
}
// That, over the last tenth of a second (SOFT), and what each tray or can feels of gravity and of how it moves (felt), from how much faster it is than a step before. A single step's figures say nothing: in a knock they are ten times what it gives over all of that. So the first ones after Friction is switched on are the mean from then on, and until that has a tenth of a second they aren't known; paused, they stay so.
// But what has been at rest for so long presses in every step alike; and what was just put here, and stands, presses with its weight (tryStanding())
function tryRubs() {
  if (!Friction.live) return; const D = TR.data, t = D.time, T = TR.rubs, was = T && t > T.t && t - T.t < 1.5 * DT ? T : null, again = !was; if (T && t === T.t) return; if (again && !t && D.qpos.every((v, i) => v === TR.sim.qpos0[i])) { TR.rubs = tryStanding(); return; }
  const from = again ? t - TR.moved > SOFT ? -1 : t : was.from, by = again ? 1 : Math.min(1, (t - was.t) / Math.min(SOFT, t - from)), v = new Map(), felt = new Map(); TR.rubs = { ...touchSums(was, tryTouches(D), t, by), v, felt, from, known: t - from > SOFT - DT / 2 };
  TR.bodies.forEach((b, i) => { const now = [0, 1, 2].map(k => D.qvel[6 * i + k]); v.set(b.id, now); const old = !again && was.felt.get(b.id);
    const f = feltBy(b, again ? [0, 1, 2].map(k => D.qacc[6 * i + k]) : now.map((x, k) => (x - was.v.get(b.id)[k]) / (t - was.t))), F = { up: f[2], side: f[0], lean: -f[1] }; if (old) for (const k in F) F[k] = old[k] + (F[k] - old[k]) * by; felt.set(b.id, F); });
}
const slideAt = d => 7 + d.id - 2;                     // a drawer's place in qpos (one column: its free joint is first)
const slid = d => TR.data.qpos[slideAt(d)] * 1000;
// A drawer that is shut is held by its knob until that is turned: when a hand takes it, or when it goes somewhere by itself (tryGo()); shut again, it is turned back. And its last stop is the one that is chosen, once it is no further out
const tryGo = (d, to) => { d.goal = { to, t: 0 }; };
function tryHeld(d, at) {
  const turn = Site.timeOf("--knob") / 1000, on = d.taken || d.goal?.to > 0 || at > SHUT, last = tryLast(d.stops), by = calmed.matches ? 1 : DT / turn;
  d.free = !d.knob || at > SHUT ? 1 : Math.max(0, Math.min(1, d.free + (on ? by : -by))); if (last > d.last || at < last + 0.5) d.last = last; TR.sim.jnt_range[2 * (d.id - 1) + 1] = d.free < 1 ? 0 : d.last / 1000;
}
const SHUT = 0.8, CATCH = 2.4;                         // mm: so far out a drawer is still shut; and the click that holds it there has let go
function tryForces() {
  const D = TR.data, x = D.xfrc_applied, q = D.qfrc_applied; x.fill(0); q.fill(0); if (TR.rope) TR.pulls += (D.sensordata[0] + D.sensordata[1] - TR.pulls) * 0.04;      // over some steps: a knock isn't what the tie is pulled with
  for (const b of TR.bodies) b.drawers.forEach(d => {
    const at = slid(d), v = 6 + d.id - 2, u = D.qvel[v]; tryHeld(d, at);
    if (at < CATCH) q[v] -= TR.click * Math.min(1, Math.max(0, at) / 0.4) * (at < CATCH / 2 ? 1 : (CATCH - at) / (CATCH / 2));
    if (d.goal && d.free === 1) {
      const left = d.goal.to - at, go = Math.sign(left) * Math.min(0.32, 0.02 + Math.abs(left) / 60);      // slower as it comes near
      if (Math.abs(left) < 0.5 || (d.goal.t += DT) > 2) d.goal = null; else q[v] += Math.max(-14, Math.min(14, (go - u) * d.w.g * 0.12 + Math.sign(go) * (at < 3 ? TR.click : 0))) + Math.sign(go) * d.drag;
    } else if (d.goal && !(d.goal.to > 0)) d.goal = null;      // it is shut
  });
  if (TR.fell && D.qvel.some(v => Math.abs(v) > 0.01)) TR.fell.t = D.time;
  const H = TR.hand; if (!H) { tryFelt(0); return; }      // a spring from the held point to the pointer, as strong as the thing is heavy
  const b = H.b, p = carry(bodyNow(b), H.at), root = 6 * b.id, m = TR.bodies.find(r => r.id === b.root), kg = [m, ...m.drawers].reduce((a, r) => a + r.w.g, 0) / 1000;
  const c = [0, 1, 2].map(a => D.xipos[3 * b.id + a] * 1000), r = sub(H.a ? carry(bodyNow(b), [b.w.at[0], H.at[1], H.at[2]]) : p, c), w = [0, 1, 2].map(a => D.cvel[root + a]), rc = [0, 1, 2].map(a => D.subtree_com[3 * b.root + a] * 1000);
  const v = add([0, 1, 2].map(a => D.cvel[root + 3 + a] * 1000), cross(w, sub(p, rc)));      // cvel is about the whole tree's centre. r: a drawer is pulled in its middle, as by its knob, wherever on its front it was taken: at a corner so hard a pull would swing the frame round
  let F = [0, 1, 2].map(a => kg * (320 * (H.to[a] - p[a]) - 26 * v[a]) / 1000); const f = Math.hypot(...F), top = Math.max(12, 40 * kg); if (f > top) F = F.map(k => k * top / f);
  if (H.a) { const a = railOf(H, bodyNow(b)), at = slid(b), behind = dot(sub(H.to, p), a), goes = behind > 0 ? at < b.last - 0.3 : at > 0.3, along = Math.max(-top, Math.min(top, dot(F, a) + (goes ? b.drag * Math.max(-1, Math.min(1, behind / 2)) : 0))); F = a.map(v => b.free < 1 ? 0 : v * along); }      // a drawer: only along its runners, once its knob is turned; and the hand pulls against its drag too, once it is 2 mm behind, or far out, where that is hard, it would stay behind. At a stop it goes no further, and drags on nothing
  const T = cross(r, F).map((k, a) => k / 1000 - w[a] * kg * 0.004);
  F.forEach((k, a) => { x[root + a] = k; x[root + 3 + a] = T[a]; });
  H.n = H.n * 0.98 + Math.hypot(...F) * 0.02; H.now = p; tryFelt(H.a ? dot(F, railOf(H, bodyNow(b))) : 0);
}
// What brakes a drawer: the drag that Friction shows (pressNow(), friction.js), from how far out it is, what is in it, how it and its frame are moving, and how hard and how high a hand pulls it. Where that sum doesn't go, for the frame lies or falls, or the
// drawer's front has come down on the table and that bears some of it (held; it takes a frame that leans), it is 0.3 of its weight, as good a guess as any, and nothing is shown. pull: the hand's, N
function tryFelt(pull) {
  const D = TR.data, H = TR.hand, F = TR.bodies[0]; if (!F.drawers.length) return; const f = feltBy(F, [D.qacc[0], D.qacc[1], D.qacc[2]]), high = set.accessories.sums.loads.runners[2];
  if (D.xmat[9 * F.id + 8] < .9995) { const all = D.contact; for (let k = 0; k < D.ncon; k++) { const c = all.get(k), on = [c.geom[0], c.geom[1]].map(g => TR.sim.geom_bodyid[g]), d = F.drawers.find(d => on.includes(d.id)); if (d && on.includes(0)) d.table = D.time; c.delete(); } all.delete(); }
  for (const d of F.drawers) {
    const now = { up: f[2], side: f[0], lean: -f[1], out: D.qacc[6 + d.id - 2] - f[1], turn: H?.b === d ? pull * (H.at[2] - high - drawersOf(cal)[d.nth][2] - d.k * cal.layer_pitch) : 0 }, was = d.felt; d.felt = now; if (was) for (const k in now) now[k] = was[k] + (now[k] - was[k]) * DT / SOFT;
    d.held = D.time - (d.table ?? -1) < SOFT; const P = d.held ? null : pressNow({ c: cal, out: slid(d), rounds: d.rounds, felt: now }); TR.sim.dof_frictionloss[6 + d.id - 2] = d.drag = P ? P.drag : TR.mu.plastic * d.w.g * G_N;
  }
}
const feltBy = (b, a) => { const { R } = bodyNow(b), w = [a[0], a[1], a[2] + 9.81]; return [0, 1, 2].map(i => dot(R.slice(3 * i, 3 * i + 3), w)); };      // gravity and a body's own acceleration a, m/s2, along its axes
const bodyNow = b => { const { xpos, xmat } = TR.data, p = 3 * b.id, m = 9 * b.id; return { R: [0, 3, 6, 1, 4, 7, 2, 5, 8].map(i => xmat[m + i]), t: [0, 1, 2].map(a => xpos[p + a] * 1000) }; };

// ------------------------------------------------------------------ a hand on it
function tryGrab(e) {                                  // true: the pointer has a part, so it doesn't turn the view
  if (!TR.data || !TR.speed || TR.hand || e.button || e.shiftKey) return false;      // paused, nothing follows a hand: the view turns
  const hit = pickPoint(e); if (!hit || !hit.it.of) return false;
  const { f } = matrices(), b = hit.it.of;
  TR.hand = { id: e.pointerId, b, at: carryBack(b.body, hit.at), plane: dot(hit.at, f), to: hit.at, now: hit.at, n: 0, a: b.stops ? [0, -1, 0] : null, from: hit.at, y: e.clientY }; if (b.stops) { b.taken = true; b.goal = null; } if (!TR.fell) TR.by = b.stops || TR.word?.V.how === "tips" ? "" : "hand"; soundOn();
  canvas.style.cursor = "grabbing"; tryKick(); return true;
}
canvas.addEventListener("pointermove", e => {
  const H = TR.hand; if (mode !== "try" || !H || H.id !== e.pointerId) return;
  if (H.a) { const a = railOf(H), mm = along(e, H.from, a, H.y); H.to = H.from.map((v, i) => v + a[i] * mm); tryKick(); return; }
  const { o, d } = rayAt(e), { f } = matrices(), t = (H.plane - dot(o, f)) / dot(d, f);
  H.to = o.map((v, a) => v + d[a] * t); H.to[2] = Math.max(TR.floor + 1, H.to[2]); tryKick();
});
for (const type of ["pointerup", "pointercancel"]) canvas.addEventListener(type, e => { if (TR.hand && TR.hand.id === e.pointerId) { TR.hand.b.taken = false; TR.hand = null; canvas.style.cursor = ""; tryKick(); } });
const railOf = (H, at = H.b.body) => carry({ R: at.R, t: NOWHERE }, H.a);      // the way out of its frame, as that stands now
function tryMarks() {                                  // the pull, drawn from the held point to the pointer
  const H = TR.hand; if (!H) return;
  const [a, b] = [H.now, H.to].map(toScreen); if (!a || !b) return;
  const at = `x1="${a[0]}" y1="${a[1]}" x2="${b[0]}" y2="${b[1]}"`;
  $("msvg").innerHTML = `<line class="under" ${at}/><line class="pull" ${at}/><circle class="mark" cx="${a[0]}" cy="${a[1]}" r="5"/><text x="${b[0] + 14}" y="${b[1] - 14}">${H.n.toFixed(1)} N</text>`;
}
$("trestart").onclick = tryRestart;
$("tdrop").onclick = () => {                           // everything 10 cm up, and let go. Tied it can't go up: the tie is taken off first
  if (!TR.data) return; soundOn(); const was = tied();
  if (was) tryTied(false); tryRestart(); TR.bodies.forEach((b, i) => TR.data.qpos[7 * i + 2] += 0.1); TR.lib.mj_forward(TR.sim, TR.data); Object.assign(TR, { untied: was, by: "drop" }); tryApply(); tryLive();
};
function tryDrawer() {                                 // the O key (parts.js): the top drawer out, to the last stop it may go to, or in
  const ds = TR.data ? TR.bodies[0].drawers : [], d = ds[ds.length - 1]; if (!d) return;
  TR.sent = true; tryGo(d, (d.goal ? d.goal.to : slid(d)) > d.stops[0] / 2 ? 0 : d.last); tryKick();
}
function tryTied(on) {                                 // screwed on where it stands; if it no longer stands there, all of it is put back first
  TR.tie = on; Object.assign(TR, { untied: false, word: null }); if (!TR.data) return; const { R, t } = TR.bodies[0].body, p = [(TR.rope.x[0] + TR.rope.x[1]) / 2, TR.rope.y, TR.rope.top]; if (on && Math.hypot(...sub(carry({ R, t }, p), p)) > 2 * TR.rope.gives) tryRestart();
  tryTie(); trySwitches(); tryHash(); tryTips(); tryKick();
}
$("tbase").onchange = () => { TR.base = $("tbase").checked; tryBuild(); };
$("ttie").onchange = () => { tryTied($("ttie").checked); tryApply(); };
$("tfar").onchange = () => { TR.far = $("tfar").checked; tryHash(); if (!TR.data) return; for (const d of TR.bodies[0].drawers) if (slid(d) > tryLast(d.stops) + 0.5) tryGo(d, tryLast(d.stops)); const b = TR.box; b[0] = add(b[0], [0, (TR.far ? -1 : 1) * (stopsOf(cal).at(-1) - stopsOf(cal)[0]), 0]); frameAll(true); tryKick(); };
const tryTips = () => { $("tdrop").title = tied() ? "Take its tie off, lift it 10 cm and let go" : "Lift it 10 cm and let go"; };
addEventListener("keydown", e => { if (mode === "try" && e.key.toLowerCase() === "r" && !e.ctrlKey && !e.metaKey && !e.altKey && !Site.typing(e)) tryRestart(); });

// ------------------------------------------------------------------ sound
// Knocks, from what the physics says: a body that suddenly changes speed has hit something, a drawer that stops at either
// end has clicked shut or met its stop. Hollow plastic is two short ringing notes and a bit of noise; heavier is lower.
let sound = stored("sound") !== "0";
const soundOn = () => { if (sound && !TR.noise) try {
  const ac = new AudioContext(), buf = ac.createBuffer(1, ac.sampleRate / 10, ac.sampleRate), v = buf.getChannelData(0); for (let i = 0; i < v.length; i++) v[i] = (Math.random() * 2 - 1) * (1 - i / v.length) ** 3;
  TR.noise = { ac, buf, last: 0 };
} catch {} };
function knock(loud, low) {                            // loud: 0 to 1; low: the lower note, Hz
  const N = TR.noise; if (!sound || !N || N.ac.currentTime - N.last < 0.05) return; N.last = N.ac.currentTime;
  const { ac } = N, t = ac.currentTime, to = (node, g, s) => { const k = ac.createGain(); k.gain.setValueAtTime(g * loud, t); k.gain.exponentialRampToValueAtTime(1e-4, t + s); node.connect(k).connect(ac.destination); node.start(t); node.stop(t + s); };
  for (const [f, g, s] of [[low, 0.5, 0.09], [low * 2.7, 0.18, 0.045]]) { const o = ac.createOscillator(); o.frequency.setValueAtTime(f * 1.2, t); o.frequency.exponentialRampToValueAtTime(f, t + 0.03); to(o, g, s); }
  const n = ac.createBufferSource(); n.buffer = N.buf; to(n, 0.16, 0.05);
}
const tryPace = () => TR.bodies.map(b => ({ v: Math.hypot(...[3, 4, 5].map(k => TR.data.cvel[6 * b.id + k])), at: b.drawers.map(slid) }));
function tryKnock(was) {
  if (!TR.noise) return;
  const now = tryPace();
  TR.bodies.forEach((b, i) => {
    const dv = was[i].v - now[i].v, g = b.w.g + b.drawers.reduce((a, d) => a + d.w.g, 0);
    if (dv > 0.12 && !(TR.hand && TR.hand.b.root === b.id)) knock(Math.min(1, dv * 0.6), 210 / (1 + g / 700) + 70);
    b.drawers.forEach((d, k) => {
      const a = was[i].at[k], z = now[i].at[k];
      if (a > 0.8 && z <= 0.8) knock(0.35, 620); else if (a < 1.6 && z >= 1.6 && TR.hand) knock(0.12, 900); else if (a < d.last - 1 && z >= d.last - 1) knock(0.3, 330);
    });
  });
}
$("tsound").onclick = () => { sound = !sound; store("sound", sound ? "1" : "0"); soundOn(); trySound(); if (sound) knock(0.35, 620); };
function trySound() { const b = $("tsound"); b.innerHTML = icon(sound ? "sound" : "muted"); b.title = sound ? "Mute" : "Turn the sound on"; b.setAttribute("aria-label", b.title); }
trySound();

// ------------------------------------------------------------------ the card: how it stands ("try"), what is tried ("trywhat"), what it weighs and what the sums leave out ("weights")
// A verdict is only for what stands on the stage. Until something does: this title and sentence, nothing to press but (again) a way to try once more
function tryBlank(title = "", say = "", again) {
  TR.told = $("bsaid").textContent = ""; sameHigh(["tname", "trysay", "tfigs"], false); refresh("tfigs", ""); wrongSays(""); refresh("tname", title); refresh("trysay", say); $("trysay").classList.remove("bad"); refresh("tweight", ""); fill($("weights"), title && `<p class="soft">${title}</p>`); tryShut(true);
  $("tdrop").hidden = !!again; $("tagain").hidden = !again; $("tagain").onclick = () => { status(""); again(); $("tname").focus({ preventScroll: true }); }; if (again) $("bsaid").textContent = `${title}. ${say}`;
}
const tryShut = shut => { for (const id of ["tdrop", "trestart"]) $(id).disabled = shut; $("tweight").hidden = $("tleft").hidden = shut; };
function tryPanel() {
  const c = cal, rows = partRows(items.filter(it => it.of)).filter(p => p.g).map(p => [p.kind === "rounds" ? plural(p.n, "round") : p.name + (p.n > 1 ? ` ×${p.n}` : ""), p.n * p.g]), total = TR.all.reduce((a, b) => a + b.w.g, 0);
  const gel = c.silica_g || c.supports && c.supports.silica_g_per_layer; if (gel) rows.push(["Silica gel", layersOf(c) * gel]);
  whatButton("twhat", c); refresh("tweight", grams(total) + icon("down"));
  fill($("weights"), `<table class="parts"><tbody>${rows.map(([k, g]) => `<tr><th scope="row">${esc(k)}</th><td>${grams(g)}</td></tr>`).join("")}</tbody><tfoot><tr><th scope="row">In all</th><td>${grams(total)}</td></tr></tfoot></table>
    <div class="stack"><h3 id="tout">What it leaves out</h3>${tryNotes(c).map(t => `<p class="note">${t}</p>`).join("")}</div>`);
  TR.told = ""; tryShut(false); tryTips(); tryLive();
}
$("tleft").onclick = () => { Card.go("weights", { from: $("tleft") }); $("weights").scrollTop = $("tout").offsetTop - $("weights").offsetTop - 6; };
function tryNotes(c) {                                 // what the page reckons with, and what it leaves out
  const d = c.open && TR.bodies[0].drawers.at(-1), opens = d && TR.click + pressNow({ c, out: 0, rounds: d.rounds }).drag;
  return [
    d && `${d.knob ? "The cord that seals a drawer is left out: its knob presses it, and lets go of it as it is turned." : `The seal strip is left out: with it a drawer takes up to ${set.accessories.sums.opens_n.pull[c.bay].toFixed(0)} N to open.`} Without it, by our sums, a drawer opens at about ${opens.toFixed(0)} N. A light frame slides or tips before that: hold it with the other hand.`,
    d && "A drawer is pulled in its middle, wherever you take hold of it.",      // tryForces(): at a corner so hard a pull would swing the frame round
    d && "Every drawer is in its frame here: a column with one left out tips sooner.",
    TR.rope && "The wall isn’t drawn. The tie holds as if its screws were in something firm.",
    `${d || twists(c) ? "The prints’ weights are the slicer’s, the rounds’ are typical. " : "The prints’ weights are from the models, the rounds’ are typical. "}${twists(c) ? "The lids stay shut. " : !d || /foam/.test($("variant").value) ? "Foam pads weigh next to nothing and are left out. " : ""}Friction is assumed, and nothing has been printed to check it against. Things bump into each other as plain blocks${d ? ", clips hold the frames together whatever happens" : ""}, ${twists(c) ? "the rounds don’t rattle, and what brakes a can that rolls on its side is a guess" : "and the rounds stay in their holes even upside down"}.`,
  ].filter(Boolean);
}
// The column as columnSum() takes it, with the rounds that are really in it and each drawer where it is now
const tryMix = () => { const mix = []; for (const d of TR.bodies[0].drawers) (mix[d.k] ||= []).push({ c: cal, n: d.nth, out: slid(d) > 1 ? slid(d) : 0, rounds: d.rounds }); return mix; };
// How a column stands, in the Playground's words and by its sum, whatever is about to happen; tied, by what the tie is pulled with here
function tryStands() {
  const on = tied(), v = columnHow(tryMix(), { key: "0,0", tied: on, based: TR.base, only: true, pulls: on ? TR.pulls : undefined }), V = { ...columnsSay([v], on), spare: on ? undefined : v.spare_mm };
  if (v.how === "gives") V.say = `It is pulled with ${TR.pulls.toFixed(0)} N. It is meant to hold ${set.accessories.sums.tied.holds_n} N.`; else if (on) Object.assign(V, { care: false, say: "Screwed to the wall, the tie holds it with any drawer out." });      // here it is screwed on
  return trySteady(V);
}
const STEADY = 0.4;                                    // s: near a limit a worse word comes at once, and a better one only once it has been true for so long: it doesn't go back and forth
function trySteady(V) {
  const { time } = TR.data, was = TR.word, good = v => 2 * WORST.indexOf(v.how) + !v.care, late = !!was && good(V) > good(was.V) && time - was.t < STEADY;
  TR.word = late ? { ...was, late } : { V, t: time, late }; return TR.word.V;
}
// A column that goes over keeps its warning until it stands again: why it fell, as the sum had it when it left its feet, and what to do; or, when the sum says that it stands, that it was pulled over. TR.fell: {V: tryStands()'s then, pulled: it was a hand, t: when it last moved, rest: it lies there}
const FELL = 4;                                        // degrees: a free column leans 2.5 on its feet and still stands (the sum's "leans_a_metre")
function tryFell(V, tilt, up) {
  const F = TR.fell, { time } = TR.data, by = TR.sent && (F || { V }).V.bad ? "" : TR.by; if (F && tilt < FELL - 1 && !up) TR.fell = null;
  else if (!F && tilt > FELL) TR.fell = { V, pulled: by === "hand" || !V.bad, t: time, rest: false };
  else if (F && !F.rest && (!TR.by || TR.sent) && V.how === "tips" && (F.pulled || F.V.how !== "tips")) Object.assign(F, { V, pulled: false });      // the drawer that was pulled at came out further as it went
  const now = TR.fell; if (!now) { if (TR.still > 4) Object.assign(TR, { by: "", sent: false }); return null; }
  now.rest ||= TR.still > 4 || time - now.t > 0.25; const title = now.rest ? "It tipped over" : "It tips over", back = "Restart puts it back.";
  if (by === "drop") return { title: now.rest ? title : "It is moving", say: back };      // that was asked for
  if (now.pulled) return { title, bad: true, say: `It was pulled over${now.V.how === "stands" ? ", though by our sum it stands" : ""}. ${back}` };
  const why = now.V.how === "drawn" ? "Drawing a drawer out tipped it." : now.V.say.split(/(?<=\.) /)[0].replace("It falls", "It fell");      // what "can" tip it has
  return { title, bad: true, say: now.rest ? `${why} ${back}` : now.V.say };
}
// How it stands, in a title, a sentence and figures: the tilt; for a column, how far its weight is behind the line it tips over, or what the tie holds, and how far the drawers are out. Told aloud once it is at rest. What is wrong is under the title of every other face too
function tryLive() {
  if (mode !== "try" || !TR.data) return;
  const b = TR.bodies[0], tilt = Math.max(...TR.bodies.map(k => Math.acos(Math.max(-1, Math.min(1, k.body.R[8]))) * 180 / Math.PI)), figs = [[`${tilt.toFixed(tilt < 9.95 ? 1 : 0)}°`, "tilt"]], up = (b.drawers.length && TR.base ? carry(b.body, TR.low)[2] - TR.floor : b.body.t[2]) > 1.5, moving = "It is moving", sign = icon("alert");
  let says, bad = false, care = false;
  if (b.drawers.length) {
    const most = Math.max(0, ...b.drawers.map(slid)), stands = tryStands(), fell = tied() ? null : tryFell(stands, tilt, up), V = fell || (up && TR.by && !(TR.sent && stands.bad) ? { title: moving, say: TR.untied ? "Its tie is off." : TR.by === "drop" ? "It was let go 10 cm up." : "It goes where you take it." } : stands);
    if (tied()) figs.push([`${TR.pulls.toFixed(0)} N`, "at the tie"]); else if (V.spare >= 0) figs.push([`${V.spare.toFixed(0)} mm`, "spare"]);
    if (most > 1) figs.push([`${most.toFixed(0)} mm`, "out"]);
    says = [V.title, V.say]; bad = !!V.bad; care = !!V.care;
  } else {
    const apart = TR.bodies.some(k => { const d = carryBack(b.body, k.body.t); return Math.hypot(d[0], d[1]) > 5 || Math.abs(d[2]) > 5; });      // each starts at 0, where the others do
    says = tilt > 20 ? [TR.still ? "It tipped over" : moving, "Restart puts everything back."] : apart ? ["The stack came apart", "Restart puts everything back."] : up ? [moving, "Let go, and it falls."] : ["It stands", `Pick a ${(cfg.unit || "tray").toLowerCase()} up by any point and let go.`];
  }
  if (!TR.speed && !bad && !care && says[0] === moving) says = ["Paused", "It goes on from here."];
  if (TR.hand && !bad && !care) says[1] = `You are pulling with ${TR.hand.n.toFixed(0)} N, about ${grams(TR.hand.n / G_N)}.`;      // a warning goes before that
  sameHigh(["tname", "trysay", "tfigs"], !!TR.hand || b.drawers.some(d => d.goal));
  refresh("tfigs", figs.map(([v, what]) => `<span><b>${v}</b> ${what}</span>`).join("")); refresh("tname", `${bad ? sign : ""}<span>${says[0]}</span>`); refresh("trysay", `${care ? sign : ""}<span>${says[1]}</span>`); $("trysay").classList.toggle("bad", bad || care); wrongSays(bad || care ? `<p>${sign}<span><b>${says[0]}.</b> ${says[1]}</span></p>` : "", !!TR.hand);
  if ((TR.still > 20 || TR.fell?.rest) && TR.told !== says[0]) { TR.told = says[0]; $("bsaid").textContent = `${says[0]}. ${says[1]}`; }
}
