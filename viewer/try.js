"use strict";
// Try it: the chosen frames or trays as loose things with their real weights, worked out live by MuJoCo (viewer/mujoco/,
// loaded when the page is first opened). Pick a part and drag it: it hangs from that point, and lets go with its speed. A
// drawer is pulled along its bay, by any part of it.
// Weights: each part's filament (config.json print_parts, or mass_g and supports), its silica gel and its rounds; where the
// weight sits and how hard a body is to turn come from the part's own mesh. Collisions use plain blocks, not the meshes.
// Address: #<product>/try/<caliber>/<variant>/<layers>/<flags>, as the Editor's, with the flag "base".
const TR = { mj: null, sim: null, data: null, bodies: [], hand: null, pull: null, noise: null, last: 0, owed: 0, still: 0, token: 0, floor: 0, box: null, base: false, feet: null, mu: null, over: 0, told: "", hash: "" };      // over: how far a slider's weight is behind the line it tips over, mm; told: the verdict said last
const DT = 0.002;                                      // the step, s
// Frictions, all assumed: plastic on plastic (a drawer in its bay too), plastic on a table, and a slider's rubber feet, from a poor to a good grip. Its config.json has the numbers its generator reckons with
const ASSUMED = { plastic: 0.3, table: 0.35 }, assumed = () => ({ ...ASSUMED, ...(set.accessories || {}).assumed });
const tryOK = () => !!(cfg && !cfg.simulation && set && set.calibers.some(c => c.layer_pitch && c.round_g && c.holes));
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
// The line a frame, or a column, tips forward over, mm in its own place: its front edge, or that of its toes' feet. Try it's "To spare" and the playground's Stress go by it
const tipEdge = based => { const { feet } = set.accessories; return based ? Math.min(...feet.at.map(p => p[1])) - feet.r : set.calibers[0].parts.find(p => p.name === "Frame").at[1]; };

// ------------------------------------------------------------------ the bodies
// The scene's items sorted into bodies, with the weights and the collision boxes. body: {name, pieces, geoms, items, drawers}
const solid = ([lo, hi], more = "") => `<geom type="box" pos="${mjc(...lo.map((v, a) => (v + hi[a]) / 2))}" size="${mjc(...lo.map((v, a) => Math.max(0.2, (hi[a] - v) / 2)))}" ${more}/>`;
function rounds(c, n, off) {                           // the rounds in their holes: a cylinder's weight each
  const R = c.cartridge.rim_diameter / 2, L = c.cartridge.overall_length, z = c.height - c.hole_depth, s = [R * R / 4, R * R / 4, L * L / 12, 0, 0, 0];
  return c.holes.slice(0, n).map(([x, y]) => ({ g: c.round_g, at: add([x, y, z + L / 2], off), s }));
}
const roundsTop = c => c.height - c.hole_depth + c.cartridge.overall_length;
async function sliderBodies(c, layers, list, n) {      // frames joined by their pegs and bosses: one body, with the drawers sliding in it, from the bottom up
  const A = set.accessories, col = { name: "Frame", pieces: [], geoms: "", items: [], drawers: [], edge: tipEdge(TR.base) }, places = drawersOf(c), own = (it, B) => { B.items.push(it); B.pieces.push(...piecesOf(c, it)); return boxOf(it); };
  for (let k = 0; k < layers; k++) {
    const ds = places.map((at, nth) => { const m = roundsOf(c, n, nth), off = add(at, [0, 0, k * c.layer_pitch]); return { name: "Drawer", pieces: rounds(c, m, off), geoms: "", items: [], open: c.stop, top: m ? off[2] + roundsTop(c) : -Infinity }; });
    for (const it of list.filter(i => i.layer === k)) {
      const d = it.slides && ds[it.drawer], b = own(it, d || col);
      if (!d) { col.geoms += solid([b[0], [b[1][0], b[1][1], b[0][2] + c.layer_pitch]]); }      // a frame, closed as it is; without its bosses, which stand in the next one
      else if (it.kind === "tray") d.geoms += solid([b[0], [b[1][0], b[1][1], Math.max(b[1][2], d.top)]]);
      else if (it.name === "Head") d.geoms += solid(b);
    }
    col.drawers.push(...ds);
  }
  const of = id => A.items.find(a => a.id === id), peg = of("peg"), more = Array.from({ length: layers }, (_, k) => [peg, add(peg.at, [0, 0, (k - 1) * c.layer_pitch])]).slice(TR.base ? 0 : 1);      // a peg under every frame that stands on something it is joined to
  if (TR.base) more.push(...["base", "toe-left", "toe-right"].map(id => [of(id), of(id).at]));
  const got = await Promise.all(more.map(([a]) => mesh(a.view || a.file, a)));
  more.forEach(([a, at], i) => { const b = own({ m: got[i], off: at, col: hex(a.color), name: a.name, kind: "part", part: a, src: a }, col); if (a !== peg) col.geoms += solid(b); });
  if (TR.base) {                                       // rubber feet under it
    const { at, r, out } = A.feet, z = of("base").at[2] - out; TR.feet ||= lathe([[0, 0], [r, 0], [r, out], [0, out]], at.map(p => [...p, z]));
    col.items.push({ m: TR.feet, off: NOWHERE, col: hex("#1E2328"), name: "Rubber foot", kind: "part", part: {} });
    for (const p of at) col.geoms += `<geom type="cylinder" pos="${mjc(...p, z + out / 2)}" size="${mjc(r, out / 2)}" friction="${TR.mu.feet[1]} 0.005 0.0001"/>`;
  }
  return [col];
}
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
function scene(bodies, floor) {                        // as MuJoCo's XML
  let id = 0;
  const xml = bodies.map(b => {
    const root = Object.assign(b, { id: ++id, root: id, w: inertial(b.pieces) });
    const inner = b.drawers.map(d => {
      Object.assign(d, { id: ++id, root: root.id, w: inertial(d.pieces) });
      return `<body>${d.w.xml}<joint type="slide" axis="0 -1 0" range="0 ${d.open / 1000}" frictionloss="${(TR.mu.plastic * d.w.g * 9.81e-3).toFixed(4)}" damping="0.4" solreflimit="0.006 0.6" solreffriction="0.004 1" solimpfriction="0.999 0.9999 0.001"/>${d.geoms}</body>`;
    }).join("");
    return `<body>${root.w.xml}<freejoint/>${b.geoms}${inner}</body>`;
  }).join("");
  return `<mujoco><compiler balanceinertia="true"/><option timestep="${DT}" integrator="implicitfast" cone="elliptic" impratio="5"/><size memory="24M"/>
    <default><geom mass="0" friction="${TR.mu.plastic} 0.005 0.0001" solref="0.006 0.9" solimp="0.9 0.98 0.0005"/></default>
    <worldbody><geom type="plane" size="0 0 1" pos="${mjc(0, 0, floor)}" friction="${TR.mu.table} 0.005 0.0001" conaffinity="3"/>${xml}</worldbody></mujoco>`;
}

// ------------------------------------------------------------------ entering, building, starting again
async function tryEnter(hash) {
  const h = hash || kept(TR.hash); if (h) TR.base = /(^|[/,])base(,|$)/.test(h);
  if (h) applyCurrentHash("#" + splitHash(h).rest.replace(/^#?try\/?/, ""), true);
  else if (cal && !+$("nrounds").value) pendingRounds = 1e4;      // full: the weight is what this page is about
  await tryBuild(false);
}
async function tryBuild(keep = true) {
  const t = ++TR.token, c = cal, layers = layersOf(c), variant = c.files[$("variant").value] ? $("variant").value : "insert";
  tryStop(); $("tbasel").hidden = !c.open; if (!c.open) TR.base = false; TR.mu = assumed();
  tint(c.color); roundsSlider(c); $("tbase").checked = TR.base; sync(); tryHash();
  $("layers").options[1].text = "Stack of 2"; $("layers").options[2].text = "Stack of 3";
  const n = roundsWanted(); status(TR.data ? "Loading " + c.name + "…" : "Loading the physics…"); tryFree(); tryBlank("Loading…"); whatButton("twhat", c);      // what still stands there is another one, and stands still
  let mj, list, bodies;
  try {
    [mj, list] = await Promise.all([physics(), productItems(c, variant, layers)]);
    list.push(...roundItems(c, layers, n));
    bodies = c.open ? await sliderBodies(c, layers, list, n) : trayBodies(c, layers, list, n);
  } catch (err) { if (t === TR.token) { items = []; TR.bodies = []; redraw(); tryBlank("Couldn’t load it", "The models or the physics didn’t come.", () => tryBuild(keep)); status(""); console.warn(err); if (Card.folded) Card.fold(false); } return; }      // the card says it, so it has to be there
  if (t !== TR.token || mode !== "try") return;
  status("");
  items = bodies.flatMap(b => [b, ...b.drawers].flatMap(d => d.items.map(it => Object.assign(it, { of: d }))));
  TR.floor = LOOK.floor = Math.min(...items.map(it => boxOf(it)[0][2]));
  TR.bodies = bodies; TR.all = bodies.flatMap(b => [b, ...b.drawers]); TR.click = c.click_n || 0;
  TR.sim = mj.MjModel.from_xml_string(scene(bodies, TR.floor)); TR.data = new mj.MjData(TR.sim); TR.lib = mj;
  mj.mj_forward(TR.sim, TR.data); tryApply();
  const b = bounds(items, true); TR.box = c.open ? [add(b[0], [0, -bodies[0].drawers[0].open, 0]), b[1]] : [b[0], add(b[1], [0, 0, 25])];
  frameAll(keep); tryPanel(); tryKick();
}
function tryStop() { stopClock(); TR.hand = TR.pull = null; TR.owed = TR.last = 0; }
function tryFree() { if (TR.data) { TR.data.delete(); TR.sim.delete(); } TR.data = TR.sim = null; }
function tryLeave() { TR.token++; clearTimeout(TR.wait); tryStop(); tryFree(); TR.bodies = []; LOOK.floor = null; tryBlank(); refresh("twhat", ""); }
function tryHash() {
  const c = cal, at = [c.id, $("variant").value, $("layers").value, [roundsWanted() && "r" + roundsWanted(), TR.base && "base", ...editFlags(c.id)].filter(Boolean).join(",")];
  TR.hash = "try/" + at.join("/").replace(/\/+$/, ""); setAddress(withProduct(TR.hash));
}
function tryRestart() {
  if (!TR.data) return;
  TR.hand = TR.pull = null; TR.lib.mj_resetData(TR.sim, TR.data); TR.lib.mj_forward(TR.sim, TR.data); tryKick();
}

// ------------------------------------------------------------------ running
const tryKick = () => { TR.still = 0; if (!ticking && TR.data) { TR.last = 0; tick(tryFrame); } };
function tryFrame(ts) {
  if (mode !== "try" || !TR.data) return;
  TR.owed = Math.min(0.05, TR.owed + (TR.last ? (ts - TR.last) / 1000 : DT)); TR.last = ts;
  const t0 = performance.now(), was = tryPace();       // a slow device gets slow motion, not a frozen page
  while (TR.owed >= DT && performance.now() - t0 < 14) { tryForces(); TR.lib.mj_step(TR.sim, TR.data); TR.owed -= DT; }
  tryKnock(was); tryApply(); tryLive();
  const speed = TR.data.qvel.reduce((a, v) => Math.max(a, Math.abs(v)), 0);
  TR.still = speed < 0.004 && !TR.hand && !TR.pull ? TR.still + 1 : 0;
  if (TR.still < 30) tick(tryFrame);                   // at rest: nothing to work out until it is touched
  draw();
}
function tryApply() {                                  // where MuJoCo has every body
  const { xpos, xmat } = TR.data;
  for (const b of TR.all) {
    const p = 3 * b.id, m = 9 * b.id;
    b.body = { R: new Float32Array([0, 3, 6, 1, 4, 7, 2, 5, 8].map(i => xmat[m + i])), t: [0, 1, 2].map(a => xpos[p + a] * 1000) };
    for (const it of b.items) it.body = b.body;
  }
}
const slideAt = d => 7 + d.id - 2;                     // a drawer's place in qpos (one frame or stack: its free joint is first)
const slid = d => TR.data.qpos[slideAt(d)] * 1000;
function tryForces() {
  const D = TR.data, x = D.xfrc_applied, q = D.qfrc_applied; x.fill(0); q.fill(0);
  for (const b of TR.bodies) b.drawers.forEach(d => {
    const at = slid(d), v = 6 + d.id - 2, u = D.qvel[v];
    if (at < 2.4) q[v] -= TR.click * Math.min(1, Math.max(0, at) / 0.4) * (at < 1.2 ? 1 : (2.4 - at) / 1.2);      // the click that holds it shut lets go within 2.4 mm
    if (TR.pull && TR.pull.d === d) {
      const go = TR.pull.out ? 0.32 : -0.32, left = TR.pull.out ? d.open - at : at;
      if (left < 0.5 || (TR.pull.t += DT) > 2) TR.pull = null; else q[v] += Math.max(-14, Math.min(14, (go - u) * d.w.g * 0.12 + Math.sign(go) * (TR.mu.plastic * d.w.g * 9.81e-3 + (at < 3 ? TR.click : 0))));
    }
  });
  const H = TR.hand; if (!H) return;                   // a spring from the held point to the pointer, as strong as the thing is heavy
  const b = H.b, p = carry(bodyNow(b), H.at), root = 6 * b.id, m = TR.bodies.find(r => r.id === b.root), kg = [m, ...m.drawers].reduce((a, r) => a + r.w.g, 0) / 1000;
  const c = [0, 1, 2].map(a => D.xipos[3 * b.id + a] * 1000), r = sub(p, c), w = [0, 1, 2].map(a => D.cvel[root + a]), rc = [0, 1, 2].map(a => D.subtree_com[3 * b.root + a] * 1000);
  const v = add([0, 1, 2].map(a => D.cvel[root + 3 + a] * 1000), cross(w, sub(p, rc)));      // cvel is about the whole tree's centre
  let F = [0, 1, 2].map(a => kg * (320 * (H.to[a] - p[a]) - 26 * v[a]) / 1000); const f = Math.hypot(...F), top = Math.max(12, 40 * kg); if (f > top) F = F.map(k => k * top / f);
  if (H.a) { const a = railOf(H), along = dot(F, a); F = a.map(v => v * along); }      // a drawer: only along its rails
  const T = cross(r, F).map((k, a) => k / 1000 - w[a] * kg * 0.004);
  F.forEach((k, a) => { x[root + a] = k; x[root + 3 + a] = T[a]; });
  H.n = H.n * 0.98 + Math.hypot(...F) * 0.02; H.now = p;
}
const bodyNow = b => { const { xpos, xmat } = TR.data, p = 3 * b.id, m = 9 * b.id; return { R: [0, 3, 6, 1, 4, 7, 2, 5, 8].map(i => xmat[m + i]), t: [0, 1, 2].map(a => xpos[p + a] * 1000) }; };

// ------------------------------------------------------------------ a hand on it
function tryGrab(e) {                                  // true: the pointer has a part, so it doesn't turn the view
  if (!TR.data || TR.hand || e.button || e.shiftKey) return false;
  const hit = pickPoint(e); if (!hit || !hit.it.of) return false;
  const { f } = matrices(), b = hit.it.of;
  TR.hand = { id: e.pointerId, b, at: carryBack(b.body, hit.at), plane: dot(hit.at, f), to: hit.at, now: hit.at, n: 0, a: b.open ? [0, -1, 0] : null, from: hit.at, y: e.clientY }; TR.pull = null; soundOn();
  canvas.style.cursor = "grabbing"; tryKick(); return true;
}
canvas.addEventListener("pointermove", e => {
  const H = TR.hand; if (mode !== "try" || !H || H.id !== e.pointerId) return;
  if (H.a) { const a = railOf(H), mm = along(e, H.from, a, H.y); H.to = H.from.map((v, i) => v + a[i] * mm); tryKick(); return; }
  const { o, d } = rayAt(e), { f } = matrices(), t = (H.plane - dot(o, f)) / dot(d, f);
  H.to = o.map((v, a) => v + d[a] * t); H.to[2] = Math.max(TR.floor + 1, H.to[2]); tryKick();
});
for (const type of ["pointerup", "pointercancel"]) canvas.addEventListener(type, e => { if (TR.hand && TR.hand.id === e.pointerId) { TR.hand = null; canvas.style.cursor = ""; tryKick(); } });
const railOf = H => carry({ R: H.b.body.R, t: NOWHERE }, H.a);      // the way out of its frame, as that stands now
function tryMarks() {                                  // the pull, drawn from the held point to the pointer
  const H = TR.hand; if (!H) return;
  const [a, b] = [H.now, H.to].map(toScreen); if (!a || !b) return;
  const at = `x1="${a[0]}" y1="${a[1]}" x2="${b[0]}" y2="${b[1]}"`;
  $("msvg").innerHTML = `<line class="under" ${at}/><line class="pull" ${at}/><circle class="mark" cx="${a[0]}" cy="${a[1]}" r="5"/><text x="${b[0] + 14}" y="${b[1] - 14}">${H.n.toFixed(1)} N</text>`;
}
$("trestart").onclick = tryRestart;
$("tdrop").onclick = () => {                           // everything 10 cm up, and let go
  if (!TR.data) return; soundOn();
  tryRestart(); TR.bodies.forEach((b, i) => TR.data.qpos[7 * i + 2] += 0.1); TR.lib.mj_forward(TR.sim, TR.data);
};
function tryDrawer() {                                 // the O key (parts.js): the top drawer out or in
  const ds = TR.data ? TR.bodies[0].drawers : [], d = ds[ds.length - 1]; if (!d) return;
  TR.pull = { d, out: slid(d) < d.open / 2, t: 0 }; tryKick();
}
$("tbase").onchange = () => { TR.base = $("tbase").checked; tryBuild(); };
addEventListener("keydown", e => { if (mode === "try" && e.key.toLowerCase() === "r" && !e.ctrlKey && !e.metaKey && !e.altKey && !e.target.closest("input, select")) tryRestart(); });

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
      if (a > 0.8 && z <= 0.8) knock(0.35, 620); else if (a < 1.6 && z >= 1.6 && TR.hand) knock(0.12, 900); else if (a < d.open - 1 && z >= d.open - 1) knock(0.3, 330);
    });
  });
}
$("tsound").onclick = () => { sound = !sound; store("sound", sound ? "1" : "0"); soundOn(); trySound(); if (sound) knock(0.35, 620); };
function trySound() { const b = $("tsound"); b.innerHTML = icon(sound ? "sound" : "muted"); b.title = sound ? "Mute" : "Turn the sound on"; b.setAttribute("aria-label", b.title); }
trySound();

// ------------------------------------------------------------------ the card: how it stands ("try"), what is tried ("trywhat"), what it weighs and what the sums leave out ("weights")
// A verdict is only for what stands on the stage. Until something does: this title and sentence, nothing to press but (again) a way to try once more
function tryBlank(title = "", say = "", again) {
  TR.told = TR.figs = $("bsaid").textContent = $("tfigs").innerHTML = ""; $("tname").textContent = title; $("trysay").textContent = say; refresh("tweight", ""); fill($("weights"), title && `<p class="soft">${title}</p>`); tryShut(true);
  $("tdrop").hidden = !!again; $("tagain").hidden = !again; $("tagain").onclick = () => { status(""); again(); $("tname").focus({ preventScroll: true }); }; if (again) $("bsaid").textContent = `${title}. ${say}`;
}
const tryShut = shut => { for (const id of ["tdrop", "trestart"]) $(id).disabled = shut; $("tweight").hidden = $("tleft").hidden = shut; };
function tryPanel() {
  const c = cal, rows = partRows().filter(p => p.g).map(p => [p.kind === "rounds" ? plural(p.n, "round") : p.name + (p.n > 1 ? ` ×${p.n}` : ""), p.n * p.g]), total = TR.all.reduce((a, b) => a + b.w.g, 0);
  rows.push(["Silica gel", layersOf(c) * (c.silica_g || c.supports.silica_g_per_layer)]);
  whatButton("twhat", c); refresh("tweight", grams(total) + icon("down"));
  fill($("weights"), `<table class="parts"><tbody>${rows.map(([k, g]) => `<tr><th scope="row">${esc(k)}</th><td>${grams(g)}</td></tr>`).join("")}</tbody><tfoot><tr><th scope="row">In all</th><td>${grams(total)}</td></tr></tfoot></table>
    <div class="stack"><h3 id="tout">What it leaves out</h3>${tryNotes(c).map(t => `<p class="note">${t}</p>`).join("")}</div>`);
  TR.told = ""; tryShut(false); tryLive();
}
$("tleft").onclick = () => { Card.go("weights", { from: $("tleft") }); $("weights").scrollTop = $("tout").offsetTop - $("weights").offsetTop - 6; };
function tryNotes(c) {                                 // what the page reckons with, and what it leaves out
  const d = c.open && TR.bodies[0].drawers[TR.bodies[0].drawers.length - 1], opens = d && c.click_n + c.strip_n[0] + TR.mu.plastic * d.w.g * 9.81e-3;
  return [
    d && `The seal strip is left out: it holds a shut drawer with ${c.strip_n[0].toFixed(0)} N more, or up to ${c.strip_n[1].toFixed(0)} with a firm one (assumed). So by our sums a real one opens at about ${opens.toFixed(0)} N, and a light frame slides or tips before that: hold it with the other hand.`,
    `${d ? "The prints’ weights are the slicer’s, the rounds’ are typical. " : "The prints’ weights are from the models, the rounds’ are typical. "}${!d || /foam/.test($("variant").value) ? "Foam pads weigh next to nothing and are left out. " : ""}Friction is assumed, and nothing has been printed to check it against. Things bump into each other as plain blocks${d ? ", frames hold together by their pegs and bosses" : ""}, and the rounds stay in their holes even upside down.`,
  ].filter(Boolean);
}
// How it stands, in a title, a sentence and figures: the tilt; for frames, where the weight is over the edge they tip over, and how far the drawers are out. Told aloud once it is at rest
function tryLive() {
  if (mode !== "try" || !TR.data) return;
  const b = TR.bodies[0], tilt = Math.max(...TR.bodies.map(k => Math.acos(Math.max(-1, Math.min(1, k.body.R[8]))) * 180 / Math.PI)), figs = [[`${tilt.toFixed(tilt < 9.95 ? 1 : 0)}°`, "tilt"]], up = b.body.t[2] > 1.5, moving = "It is moving", fell = [TR.still ? "It tipped over" : moving, "Restart puts it back."];
  let says;
  if (b.drawers.length) {
    const out = b.drawers.map(slid), open = out.filter(v => v > 1), most = Math.max(0, ...out).toFixed(0), over = carryBack(b.body, [0, 1, 2].map(a => TR.data.subtree_com[3 * b.id + a] * 1000))[1] - b.edge, edge = TR.base ? "its toes’ feet" : "its front edge", mm = `${Math.abs(over).toFixed(0)} mm`; TR.over = over;
    if (tilt < 3) figs.push([(over < 0 ? "−" : "") + mm, "to spare"]); if (open.length) figs.push([`${most} mm`, out.length > 1 && open.length > 1 ? `out, ${open.length} of ${out.length}` : "out"]);
    says = tilt > 3 ? fell : up ? [moving, "It goes where you take it."] : over < 0 ? ["It leans on its drawer", `Its weight is ${mm} past ${edge}.`] : ["It stands", open.length ? `Its weight is ${mm} behind ${edge}.` : "Pull a drawer by its head, or pick the frame up."];
  } else {
    const apart = TR.bodies.some(k => { const d = carryBack(b.body, k.body.t); return Math.hypot(d[0], d[1]) > 5 || Math.abs(d[2]) > 5; });      // each starts at 0, where the others do
    says = tilt > 20 ? [fell[0], "Restart puts everything back."] : apart ? ["The stack came apart", "Restart puts everything back."] : up ? [moving, "Let go, and it falls."] : ["It stands", "Pick a tray up by any point and let go."];
  }
  if (TR.hand) says[1] = `You are pulling with ${TR.hand.n.toFixed(0)} N, about ${grams(TR.hand.n / 9.81e-3)}.`;
  const html = figs.map(([v, what]) => `<span><b>${v}</b> ${what}</span>`).join(""); if (TR.figs !== html) $("tfigs").innerHTML = TR.figs = html;
  for (const [id, text] of [["tname", says[0]], ["trysay", says[1]]]) if ($(id).textContent !== text) $(id).textContent = text;
  if (TR.still > 20 && TR.told !== says[0]) { TR.told = says[0]; $("bsaid").textContent = `${says[0]}. ${says[1]}`; }
}
