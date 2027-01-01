"use strict";
// Friction: where parts rub, coloured by the drag there, from none to the most the product has, and the rest grey. Which faces rub, with what coefficient, and how the force that presses them together is found, a product's config says
// ("rubs", products/README.md); here are those sums, what of a face really bears, and the legend and the readout. shade.js draws it.zones. Nothing here is measured: every figure is an estimate, and a force that nobody knows
// is hatched and stays unknown.
//
// Drag is the coefficient times the press: at rest what it takes to start the two sliding. A drawer's press is a sum of its own, quick enough for every picture: where Stress lets a drawer and its runners bear (RIDE, borne(): stress.js),
// it bears here, so the two agree (tools/site_test.js, "friction"). The hand sums are in tools/friction_test.js.

// ------------------------------------------------------------------ how hard they press
// A drawer with n of its rounds in it, the front rows filled first: {g, y: how far behind the frame's front all of it has its middle, shut, mm}
function loadOf(c, n = 0) {
  const [own, at] = c.loads[c.front], in_ = c.holes.slice(0, n), g = own + in_.length * c.round_g; return { g, y: (own * at + c.round_g * in_.reduce((s, h) => s + h[1], 0)) / g };
}
// How a drawer of g grams with its middle at y presses on its two runners, and those on their channels, out mm out: N, both sides together, {rail: [front, rear], channel: [front, rear], drag: what a hand feels}; at: the same with where each bears, {on: [from, to], up: N},
// up below 0: it is held down, on the upper face. accel: how fast it is drawn out ever faster, m/s2: its weight, higher or lower than the rail, then presses on the rear as if it were further back.
// A pull of 1 mm moves the runner half of it in the frame and the drawer the other half on the runner, as the page draws them: so a hand feels half of each one's drag
function drawerPress(c, out, g, y, accel = 0) {
  const { sums: { loads: { runners: R }, runners_go }, assumed: { plastic: mu } } = set.accessories, { mouth, rail, run } = RIDE; out = Math.max(0, Math.min(2 * runners_go, +out || 0)); g = Math.max(0, +g || 0); y = +y || 0;
  const go = out / 2, [own, , z = R[2]] = c.loads?.[c.front] || [g, y], high = g ? (Math.min(own, g) * z + Math.max(0, g - own) * (c.rounds_z ?? z)) / g - R[2] : 0, all = at => at.map(h => Math.abs(h.up));
  const hangs = borne([[-N(g), y + (+accel || 0) / 9.81 * high - out]], Math.max(run.y[0] - go, rail.y[0] - out), Math.min(run.y[1] - go, rail.y[1] - out));
  const held = borne([...hangs.map(h => [-h.up, midOf(h.on)]), [-N(R[0]), R[1] - go]], Math.max(mouth, run.y[0] - go), run.y[1] - go), P = { rail: all(hangs), channel: all(held) };
  return { ...P, drag: mu * [...P.rail, ...P.channel].reduce((a, b) => a + b, 0) / 2, at: { rail: hangs, channel: held } };
}
// In motion, as Try it has it, a drawer feels more than its weight: felt = {up, side, lean, out, turn}, over the last tenth of a second (SOFT): what its rails feel of gravity and of how the frame moves, m/s2 in the frame's axes (up 9.81 while it stands, 0 while
// it falls; lean: forward is below 0), out: how fast it is drawn out ever faster, with the lean, and turn: a hand's pull times how high over the rail it has the drawer, N mm. The sum is for a frame that stands, or nearly: 10 degrees off, or falling, its
// sides and lips press in ways that it doesn't have, and then nobody knows (null)
const SOFT = .1, LEANS = .18, upright = ({ up, side, lean }) => up > 3 - 1e-9 && Math.hypot(side, lean) < LEANS * up;
function pressNow({ c, out, rounds, accel = 0, felt }) {
  const { g, y } = loadOf(c, rounds); if (!felt) return drawerPress(c, out, g, y, accel); if (!upright(felt)) return null;
  const k = felt.up / 9.81, P = drawerPress(c, out, g, y - felt.turn / (N(g) * k || 1), felt.out / k), by = at => at.map(h => ({ ...h, up: h.up * k }));
  return { rail: P.rail.map(n => n * k), channel: P.channel.map(n => n * k), drag: P.drag * k, at: { rail: by(P.at.rail), channel: by(P.at.channel) } };
}
// What touches in a simulation, rows = [{p: where, n: N, key: which two, …}], and what each two press with in all their places together, {t, rows, sums: key -> N}, over the last tenth of a second too: a knock lasts a thousandth. was: the same a moment ago; by: how much of it what touches now makes up
function touchSums(was, rows, t, by = !was || t < was.t ? 1 : Math.min(1, (t - was.t) / SOFT)) {
  const now = new Map(), sums = new Map(), old = by < 1 ? was.sums : now; for (const { key, n } of rows) now.set(key, (now.get(key) || 0) + n);
  for (const key of new Set([...old.keys(), ...now.keys()])) { const v = (old.get(key) || 0) * (1 - by) + (now.get(key) || 0) * by; if (now.has(key) || v > 1e-4) sums.set(key, v); }
  return { t, rows, sums };
}
// The rules a config's "press" names, each for one place: a side of a drawer, a tray, a bearing. What they need of the state: {c, out: mm, rounds: in this drawer, felt: in motion} for a drawer's; for the rest {grams: {part: g}, those of one layer (rubGrams()), above: g,
// what stands on it, turned: degrees from shut, rub}
const onSide = (which, over) => s => { const P = pressNow(s); return !P ? [{ n: null }] : P.at[which].map((h, i) => ({ at: h.on, n: (over ? h.up < 0 : h.up > 0) ? Math.abs(h.up) / 2 : 0, end: i ? "rear" : "front" })); };
const RUBS = {
  rail: onSide("rail"), "rail-over": onSide("rail", true), channel: onSide("channel"), "channel-over": onSide("channel", true),      // its lower face bears it, its upper one holds it down: [{at: [from, to], along the frame, n: N, end}, …]
  above: s => N(s.above), under: s => N(s.above + weighs(s)),    // a stack: what stands on it; and with what stands between
  rests: s => N(weighs(s)) * (s.rub.share ?? 1),                 // a bearing: these parts' weight, or so much of it as leans that way
  click: ({ turned = 0, rub: { n, turned: [from, to] } }) => turned >= from && turned <= to ? n : 0,      // a latch that is bent aside, while it is
  loose: () => 0,                                                // with play all round, nothing presses it while it stands still
};
const weighs = ({ grams, rub }) => (rub.of || []).reduce((a, id) => a + (grams[id] || 0), 0);
function pressOf(rule, state) {                        // N; null: nobody knows
  if (rule == null) return null; if (!RUBS[rule]) throw new Error(`no rule for "${rule}"`); const p = RUBS[rule](state); return !Array.isArray(p) ? p : p.some(q => q.n === null) ? null : p.reduce((a, q) => a + q.n, 0);
}
// What one layer's parts weigh, g, by their ids: a stackable tray's supports with their silica, a can's parts, a machine's of the chosen drive
function rubGrams(c, variant = "insert") {
  const own = {}, put = (id, g) => { own[id] = (own[id] || 0) + (g || 0); }, S = c.supports;
  if (c.mass_g) { const { "rail-columns": pair, ...one } = S.mass_g_petg; put("tray", c.mass_g.insert); put("rail-columns", 2 * pair); for (const id in one) put(id, one[id]); put("centre-cassette", S.silica_g_per_layer); }
  else if (c.layer_pitch) { for (const p of c.print_parts) if (!p.once) put(p.id, p.g); }
  else for (const p of c.parts || []) if (!p.variants || p.variants.includes(variant)) put(p.id, p.g);
  return own;
}
const layerGrams = (own, c, rounds) => Object.values(own).reduce((a, g) => a + g, 0) + rounds * (c.round_g || 0);
const STACK = 3;                                       // so many layers the pages show at most
// The most drag a caliber can have by these rubs, in one place: its legend's end is at least that. In the generators the same sum stands once more: tools/friction_test.js holds the two together
function frictionMost(c, rubs, variant) {
  let most = 0; const add = (r, p) => { most = Math.max(most, r.mu * p); }, sliding = /^(rail|channel)/, grams = rubs.some(r => r.press && !sliding.test(r.press)) ? rubGrams(c, variant) : {};
  for (const r of rubs) {
    if (sliding.test(r.press || "")) for (const rounds of [0, c.holes.length]) for (const out of [0, ...c.stops]) for (const p of RUBS[r.press]({ c, out, rounds })) add(r, p.n);
    else if (r.press) add(r, pressOf(r.press, { above: c.layer_pitch ? (STACK - 1) * layerGrams(grams, c, (c.holes || []).length) : 0, grams, turned: r.turned?.[0], rub: r }));
  }
  return most;
}

// ------------------------------------------------------------------ on the model
// Which of an item's faces rub now, and how hard: worked out for every picture from what stands there (scene()), so that it follows whatever is moved. A piece that is hidden shows none; the other of the two still does.
//   Friction.set(on, from)  the button's; from: it, for the focus. Off by itself when Stress comes: the two are never on together
//   Friction.look()         asked by draw() (render.js) before each picture
//   Friction.marks()        and after it
//   Friction.tap(e)         a finger, or in the Editor a click, on a coloured face reads it: true, and then it picks and places nothing
//   Friction.places         what the last picture had: [{it, rub, on, n: N of drag (null: not known), apart: true: taken apart, so without a figure (n null) or a colour, key, lo, hi, …}, …]; where a simulation has two things touch: {spot: true, table: one of them is the table, p, r, rub, n, key}. What is asked is where parts rub on each other: the table has its colour and its figure, but is never the hardest
// In a simulation the weights are its own: Try it's drawers feel what pressNow() says (it brakes them with that), its trays and cans press with what MuJoCo has between them, the sorter's cases with what machine.js or a recording says. What no zone is for is
// a spot (touching()): the floor, a can that lies on another one, a case in the machine. Where the sums are for what stands and it doesn't, nobody knows.
const Friction = (() => {
  let on = false, page = "", scene_ = "", stood = "", places = [], hardest = null, read = null, held = { key: "", till: 0 };      // page: where the card was opened for it last; scene_: what stands there, in short; stood: where the legend was when the model was last framed; read: {key, pin: a finger chose it, e}: the place one reads; held: the hardest, for as long as one needs to read it while all of it moves
  const most = new Map(), memo = new Map(), sorted = new WeakMap(), LOW = matchMedia("(max-height: 520px) and (min-width: 600px)");      // most: the highest so far, by place; LOW: a low window, where the card has the legend too
  const can = () => !!gl && !!cfg && !!set && !!mode && mode !== "assemble" && mode !== "custom" && set.friction_max_n > 0, live = () => on && can() && !ED.on, onCard = () => phone() || LOW.matches;
  const stressed = () => !!PS.name || mode === "playground" && SH.on;      // the wall's Stress stays on while one is elsewhere
  const rubsOf = (c, variant) => { if (!sorted.has(c)) sorted.set(c, new Map()); const by = sorted.get(c); if (!by.has(variant)) by.set(variant, (c.rubs || []).filter(r => (!r.front || r.front === c.front) && (!r.variants || r.variants.includes(variant)))); return by.get(variant); };

  // ---- what stands there: of the frame, the tray or the can an item is in, {key, drawers: n -> {c, out: mm, rounds}, over, under: something stands on it, it stands on something, above, below: g on it, and on the one under it, grams, turn}
  function unitOf(it) {
    const variant = $("variant").value;
    if (mode === "simulate" || mode === "live") return { key: "m", c: set.calibers[0], variant, turning: mode === "live" ? LV.turning : simTurning(), drawers: () => ({ c: set.calibers[0] }) };
    if (mode === "playground") {
      const b = it.box; if (!b || it.acc || it.ghost) return null;
      return { key: `${b.i},${b.j},${b.k}`, c: b.drawers[0].c, variant, turn: b.j, count: b.drawers.length, drawers: n => { const { c, d } = b.drawers[n]; return { c, out: outAt(d.open), rounds: PL.rounds ? c.holes.length : 0 }; } };
    }
    const c = mode === "try" ? cal : shown && shown.c, layers = mode === "try" ? layersOf(cal) : shown && shown.layers, k = it.layer ?? 0; if (!c) return null;
    const n = roundsWanted(), U = { key: "" + k, c, variant, count: drawersOf(c).length };
    if (c.open) return { ...U, drawers: nth => { const d = mode === "try" && TR.data && TR.bodies[0]?.drawers[nthDrawer(c, k, nth)]; return mode === "try" ? { c, out: d ? slid(d) : 0, rounds: d ? d.rounds : 0, felt: d?.felt, held: d?.held } : { c, out: outAt(outOf(c, nthDrawer(c, k, nth), layers)), rounds: roundsOf(c, n, nth) }; } };
    if (!c.layer_pitch) return { ...U, drawers: () => ({ c }) };
    const grams = keep("g" + variant, () => rubGrams(c, variant)), each = layerGrams(grams, c, n), beside = isOn("row", c); let over = 0; while (!beside && k + over + 1 < layers && stacked(k + over, c)) over++;
    const under = !beside && k > 0 && stacked(k - 1, c); if (mode === "try") return { ...U, grams, over: over > 0, under, presses: (r, side) => pressTry(r, side, k, over > 0, grams), drawers: () => ({ c, rounds: n }) };
    return { ...U, grams, over: over > 0, under, above: apartBy(c) ? 0 : over * each, below: (over + 1) * each, turned: twists(c) ? lidTurned(it.layer) : 0, drawers: () => ({ c, rounds: n }) };
  }
  // In Try it a stack can fall: does the one above k still stand on it, upright and in its place?
  function stacked(k, c) {
    if (mode !== "try") return true; const [a, b] = [TR.bodies[k]?.body, TR.bodies[k + 1]?.body]; if (!a || !b) return true;
    const d = carryBack(a, carry(b, [0, 0, 0])); return Math.hypot(...d) < 3 && [6, 7, 8].reduce((s, i) => s + a.R[i] * b.R[i], 0) > .999;
  }
  // How hard two of a stack press in Try it, N: what stands on another, with what MuJoCo has between the two; within one, its own part of that, as it is lifted or let down. Not known while it lies, falls, or hangs from a hand
  function pressTry(r, side, k, over, grams) {
    const T = TR.rubs, B = TR.bodies, between = (i, pins) => T.sums.get(`${B[i].id},${B[i + 1].id}${pins ? ",pins" : ""}`) || 0; if (!T?.known || r.press === null) return null; if (r.next) return between(side === "b" ? k - 1 : k, r.press === "loose");
    const F = T.felt.get(B[k].id); return !upright(F) || TR.hand?.b === B[k] ? null : r.press === "under" ? (over ? between(k) : 0) + weighs({ grams, rub: r }) * F.up / 1000 : pressOf(r.press, { grams, turned: 0, rub: r });
  }
  const lidTurned = k => { const lid = mode === "current" && items.find(it => it.layer === k && it.part?.turns); return lid ? Math.abs(lid.part.turns.free) * Math.min(1, apartBy(shown.c) / TURNED) : 0; };
  // Taken apart (the Editor's slider): do the two of this rub no longer touch? A stack's layers part at once, its parts as far as each has gone; a drawer loses its front and its load at once, so what is left on its rails isn't worked out
  function parted(r, it, c, n) {
    const by = apartBy(c), k = it.layer; if (!by) return false; if (c.open) return onTop(c, shown.layers, { layer: k, drawer: n }); if (r.next) return true;
    const [a, b] = [r.a, r.b].map(id => { const o = items.find(o => o.id === id && o.layer === k); return o && apartAt(c, o, by).aside; }); return !!a && !!b && Math.hypot(...sub(a, b)) > 1e-3;
  }
  const keep = (key, make) => { if (!memo.has(key)) memo.set(key, make()); return memo.get(key); };      // for one picture

  // ---- the zones of an item, for shade.js, and what one reads there
  function zonesOf(it) {
    const U = keep(it.box || it.layer || 0, () => unitOf(it)), out = []; if (!U) return out; const nth = (it.part?.side ?? it.side) < 0 ? 1 : 0;
    for (const n of it.drawer !== undefined ? [it.drawer] : U.count > 1 ? [...Array(U.count).keys()] : [0]) {
      const s = keep(U.key + "|" + n, () => U.drawers(n));
      for (const r of rubsOf(s.c, U.variant)) for (const side of ["a", "b"]) if (r[side] === it.id && !(r.next && !(side === "a" ? U.over : U.under)) && !(r.within && s.out >= r.within)) {
        const from = r.next && side === "b" ? "under " + U.key : U.key, name = [from, n, r.id].join("|"), off = keep(name + "?", () => parted(r, it, s.c, n)), slides = !off && /^(rail|channel)/.test(r.press || ""), part = slides && r[side] !== "tray" && s.c.parts.find(p => p.id === r[side]), by = slides ? s.out * (part ? part.with_drawer ? part.slides ?? 1 : 0 : 1) - (part ? part.at[1] : 0) : 0;
        const bears = keep(name + side, () => slides ? s.held ? [{ n: null }] : RUBS[r.press](s).filter(p => p.n === null || p.n > 0) : off ? [{ n: null }] : U.presses ? [{ n: U.presses(r, side) }] : U.turning && r.press === "loose" ? [{ n: null }] : [{ n: pressOf(r.press, { grams: U.grams || keep("machine", () => rubGrams(s.c, U.variant)), above: side === "b" && r.next ? U.below : U.above, turned: U.turned, rub: r }) }]);
        for (const z of r.zones) if (z.on === side && (z.nth === undefined || z.nth === nth) && (z.drawer === undefined || z.drawer === n)) for (const p of bears) {
          let [lo, hi] = z.at; if (p.at) { lo = [lo[0], Math.max(lo[1], p.at[0] + by), lo[2]]; hi = [hi[0], Math.min(hi[1], p.at[1] + by), hi[2]]; if (lo[1] >= hi[1]) continue; }
          if (U.turn) { const { turn } = playAt(it.box.i, 1, partAt(it, s.c, n)); [lo, hi] = [[2 * turn[0] - hi[0], 2 * turn[1] - hi[1], lo[2]], [2 * turn[0] - lo[0], 2 * turn[1] - lo[1], hi[2]]]; }
          const drag = p.n === null || r.mu === null ? null : r.mu * p.n; out.push({ it, rub: r, on: side, n: drag, end: p.end, lo, hi, r0: z.ring?.[0], r1: z.ring?.[1], axis: z.axis ?? 2, apart: off, heat: off ? -9 : drag === null ? -1 : Math.min(1, drag / set.friction_max_n), key: (r.next && side === "b" ? `${+U.key - 1}` : U.key) + `|${n}|${r.id}|${p.end || ""}` });
        }
        const M = r.tilt && turned([1, 0, 0], r.tilt), R = r.turning && it.m.rot; if (M) it.zrot = back(R ? times(R, M) : M);
      }
    }
    return out.sort((a, b) => b.heat - a.heat).slice(0, 8);      // more than that are not drawn; the hardest are
  }
  // ---- what touches in a simulation, and has no zone: T = {rows, sums, known: false while it isn't yet, r: how large a spot is, mm, of(row): the coefficient, table(row): it is the table that is touched, name(row), items(row): whose it is}. Two that touch in several places have one drag, that of all of them, and each place its colour
  const WHAT = { table: ["the table"], deck: ["the deck", /^(deck|bar|clip)$/], chute: ["the chute", /^chute$/], shell: ["the landing’s wall", /^landing$/], blades: ["the blades", /^(blade|sweeper)/], posts: ["a post", /^post-/], boxes: ["a box", /^box-/], cup: ["the cup", /^cup$/], wheel: ["the wheel", /^wheel-/], door: ["the chute’s door", /^door$/] };
  function onSkin(b, p) {                              // where a corner of its block touches, the model's (skinCorners(), try.js)
    if (!b?.corners.length) return p; const q = carryBack(b.body, p), c = b.corners.find(c => Math.hypot(...sub(c.at, q)) < 1); return c ? carry(b.body, c.on) : p;
  }
  function touching() {
    if (mode === "try") {
      const T = TR.rubs; if (!T) return null; const body = new Map(TR.all.map(b => [b.id, b])), its = id => { const b = body.get(id); return b ? [...b.items, ...(b.runners || [])] : []; }, name = id => { const { name: n, drawers } = body.get(id); return /\d$/.test(n) ? n : drawers ? "The " + n.toLowerCase() : "A " + n.toLowerCase(); };
      const over = TR.bodies.map((b, k) => k + 1 < TR.bodies.length && stacked(k, cal) ? `${b.id},${TR.bodies[k + 1].id}` : "");      // these have their zones
      return { ...T, rows: T.rows.filter(({ a, b }) => !over.includes(`${a},${b}`)).map(row => ({ ...row, p: onSkin(body.get(row.b), row.p) })), r: 3, of: row => row.mu, table: ({ a }) => !a, name: ({ a, b }) => a ? `${name(b)} on ${lower(name(a))}` : `${name(b)} on the table`, items: ({ a, b }) => [...its(a), ...its(b)] };
    }
    const live = mode === "live", T = live ? LV.touch : mode === "simulate" ? simTouch() : null; if (!T) return null; const cases = live ? LV.cases : SIM.cases, machine = live ? LV.machine : SIM.machine, one = i => `${simCal((live ? LV.L.cases[i][0] : SIM.run.cases[i].id)).name} case`;
    return { ...T, r: 3, of: () => T.mu, table: ({ what }) => what === "table", name: ({ a, what }) => `A ${one(a)} on ${typeof what === "number" ? "a " + one(what) : WHAT[what]?.[0] || what}`, items: ({ a, what }) => [cases[a], ...(typeof what === "number" ? [cases[what]] : keep("w" + what, () => machine.filter(it => WHAT[what]?.[1]?.test(it.id))))] };
  }
  function spotsOf() {
    const T = touching(), out = [], seen = new Map(); if (!T) return out;
    for (const row of [...T.rows].sort((a, b) => b.n - a.n)) {      // the shader has room for so many: the hardest
      if (out.length === 32) break; const key = "t|" + row.key; if (out.some(o => o.key === key && Math.hypot(...sub(o.p, row.p)) < T.r)) continue;
      if (!seen.has(key)) seen.set(key, T.items(row).filter(it => visible(it) && (it.alpha ?? 1) > .01)); const its = seen.get(key); if (!its.length) continue;      // of two that are both hidden nothing shows
      const mu = T.of(row), n = T.known === false ? null : mu * (T.sums.get(row.key) ?? row.n); for (const it of its) it.touched ||= mode === "try" || it.id === "cases"; out.push({ spot: true, table: T.table(row), p: row.p, r: T.r, n, heat: n === null ? -1 : Math.min(1, n / set.friction_max_n), key, rub: { id: "touch", name: T.name(row), mu, press: "touch" } });
    }
    return out;
  }
  const partAt = (it, c, n) => add(it.d ? drawersOf(c)[n] : NOWHERE, it.id === "tray" || it.kind === "rounds" ? NOWHERE : (c.parts.find(p => p.id === it.id && (!p.side || p.side < 0 === it.side < 0)) || {}).at || NOWHERE);
  const back = M => new Float32Array([0, 3, 6, 1, 4, 7, 2, 5, 8].map(i => M[i])), times = (A, B) => [0, 3, 6].flatMap(c => [0, 1, 2].map(r => A[r] * B[c] + A[3 + r] * B[c + 1] + A[6 + r] * B[c + 2]));      // a turn the other way, and one after the other; both by columns

  const plate = () => { $("flegend").hidden = !live() || onCard(); }, legend = () => { plate(); return $("flegend").hidden ? null : $("flegend").getBoundingClientRect(); };      // the room it takes from the model (freeArea(), ui.js): null on a card, and on a page without it
  function room() { const L = legend(), is = L ? [L.right, L.top].map(Math.round).join() : ""; if (is !== stood) { stood = is; relayout(); } }      // it came, went or grew: the model moves over, as for the card
  function look() {
    if (on && stressed()) set_(false);
    const now = live(); LOOK.rub = now; if (!now && SIM.run?.asked === "failed") SIM.run.asked = false;      // what a pour touched didn't come: switched on again, it is asked for once more
    $("trub").hidden = !can(); press($("trub"), now);      // pressed: the colours are there to see. While a part is changed (edit.js) they aren't
    if (LV.W && LV.L && mode === "live" && LV.rubbing !== now) { LV.rubbing = now; LV.touch = null; liveTell({ friction: now }); }      // only then does the worker look what touches
    plate(); if (!now) { places = []; LOOK.spots = []; readout(); room(); return; }
    const is = [PRODUCT.id, mode, cal && cal.id, $("variant").value, FRONT.now, $("layers").value, mode === "playground" && PL.built, isOn("row", cal)].join("|"); if (is !== scene_) { scene_ = is; most.clear(); read = null; }
    if (page !== PRODUCT.id + mode) { page = PRODUCT.id + mode; if (onCard()) Card.go("friction"); }      // another page, or an address: its legend is there
    memo.clear(); places = [];
    for (const it of items) { it.zones = null; it.touched = false; if (it.id && it.id !== "cases" && visible(it) && !it.overlay && !it.ghost && (it.alpha ?? 1) > .01) { it.zones = zonesOf(it); places.push(...it.zones); } }
    LOOK.spots = spotsOf(); places.push(...LOOK.spots);
    hardest = places.reduce((a, z) => z.n !== null && !z.table && (!a || z.n > a.n) ? z : a, null); const t = performance.now(), last = runs() && t < held.till && places.find(z => z.key === held.key && z.n !== null); if (last) hardest = last; else held = { key: hardest?.key, till: t + 400 };      // so many change places while it runs that nobody could read which it is
    for (const z of places) if (z.n !== null && z.n > (most.get(z.key) ?? -1)) most.set(z.key, z.n);
    says(); readout(); room();
  }

  const runs = () => mode === "try" ? !!TR.speed && TR.still < 1 : mode === "live" ? !!LV.speed && performance.now() - LV.heard < 200 : mode === "simulate" && SIM.playing;
  // A ring round the hardest place, so that not only the colour says where it is
  function marks() {
    for (const old of $("msvg").querySelectorAll(".fmark")) old.remove(); if (!live() || MS.on) return;
    const first = hardest && [hardest, ...places.filter(z => z !== hardest && z.n !== null && !z.table && z.n > hardest.n - 1e-6)].find(z => placeOf(z));      // of several as hard, one that isn't cut away
    for (const [z, r] of [[first, 9], [read && read.by && chosen(), 4]]) { const at = z && placeOf(z); if (at) $("msvg").insertAdjacentHTML("beforeend", `<circle class="ring fmark" cx="${at[0]}" cy="${at[1]}" r="${r}"/>`); }      // the smaller one: what the button reads
  }
  // Where that is in the canvas: its middle, or, of a ring, the place nearest to the front. Cut open, the nearest to that which is still there; null: all of it is cut away
  const ROUND = [0, ...Array.from({ length: 12 }, (_, i) => [15 * (i + 1), -15 * (i + 1)]).flat()].map(a => a * Math.PI / 180), ALONG = [0, .25, -.25, .48, -.48], GRID = ALONG.flatMap(x => ALONG.flatMap(y => ALONG.map(z => [x, y, z]))).sort((a, b) => Math.hypot(...a) - Math.hypot(...b));
  function placeOf({ it, p, lo, hi, r0, r1, axis }) {
    const clip = clipPlane(), there = q => dot(q, clip) <= clip[3] + .01; if (p) return there(p) ? toScreen(p) : null;
    const mid = lo.map((v, a) => (v + hi[a]) / 2), M = it.zrot, R = (r0 + r1) / 2, world = v => { const q = add(M ? [0, 1, 2].map(a => dot(M.slice(3 * a, 3 * a + 3), v)) : v, it.off); return it.body ? carry(it.body, q) : q; };
    const at = (r1 ? ROUND.map(a => { const v = [...mid], s = R * Math.sin(a), c = R * Math.cos(a); if (axis === 2) { v[0] += s; v[1] -= c; } else { v[axis === 0 ? 1 : 0] += s; v[2] += c; } return v; }) : GRID.map(k => mid.map((v, a) => v + k[a] * (hi[a] - lo[a])))).map(world).find(there); return at ? toScreen(at) : null;
  }

  // ---- the pointer: the coloured face under it, seen or behind something. A ray against the zones themselves: they are few, and thin
  const rayIn = (it, v, far) => { const p = it.body ? carryBack(far ? it.body : { R: it.body.R, t: NOWHERE }, v) : v, q = far ? sub(p, it.off) : p, M = it.zrot; return !M ? q : [0, 1, 2].map(r => M[r] * q[0] + M[3 + r] * q[1] + M[6 + r] * q[2]); };
  function zoneAt(e) {
    if (!cam.free || !places.length) return null; const ray = rayAt(e), clip = clipPlane(), hit = pickPoint(e, true), px = cam.dist * 2 * LENS / cam.free[3]; let best = null;
    for (const near of [.05, 4 * px]) {                // on it; else within a few pixels, for an edge is hard to meet
      for (const z of places) {
        if (z.spot) { const v = sub(z.p, ray.o), t = dot(v, ray.d); if (t > 0 && dot(z.p, clip) <= clip[3] && Math.hypot(...sub(v, ray.d.map(k => k * t))) < z.r + near) { const open = !hit || t < Math.hypot(...sub(hit.at, ray.o)) + near + z.r + .3; if (!best || open > best.open || open === best.open && t < best.t) best = { z, t, open }; } continue; }
        const o = rayIn(z.it, ray.o, true), d = rayIn(z.it, ray.d), lo = z.lo.map(v => v - near), hi = z.hi.map(v => v + near); let t0 = 0, t1 = Infinity;
        for (let a = 0; a < 3; a++) { if (Math.abs(d[a]) < 1e-9) { if (o[a] < lo[a] || o[a] > hi[a]) t1 = -1; continue; } const [p, q] = [(lo[a] - o[a]) / d[a], (hi[a] - o[a]) / d[a]].sort((x, y) => x - y); t0 = Math.max(t0, p); t1 = Math.min(t1, q); }
        { const by = dot(ray.d, clip), room = clip[3] - dot(ray.o, clip); if (by > 0) t1 = Math.min(t1, room / by); else if (by < 0) t0 = Math.max(t0, room / by); }      // of what is cut open, only what is still there
        if (t0 > t1) continue; let t = t0;
        if (z.r1) { const mid = z.lo.map((v, a) => (v + z.hi[a]) / 2), n = 40, wide = near + (t1 - t0) / n; let i = 0; for (; i <= n; i++) { t = t0 + (t1 - t0) * i / n; const q = o.map((v, a) => a === z.axis ? 0 : v + t * d[a] - mid[a]), r = Math.hypot(...q); if (r >= z.r0 - wide && r <= z.r1 + wide) break; } if (i > n) continue; }
        const open = !hit || t < Math.hypot(...sub(hit.at, ray.o)) + near + .3; if (!best || open > best.open || open === best.open && t < best.t) best = { z, t, open };      // what is in sight goes before what shows through
      }
      if (best) return best.z;
    }
    return null;
  }
  const newton = v => `${v === 0 ? 0 : v < .005 ? "under 0.01" : v.toFixed(set.friction_max_n < 2 && v < 10 ? 2 : 1)} N`;
  const shares = (r, c) => /^(above|under)$/.test(r.press) && (c.rubs || []).filter(q => q.press === r.press).length > 1;      // one of several supports under the same weight: which bears how much of it nobody knows, so each has the whole joint's drag
  const YET = "Not known yet: that takes a tenth of a second of its movement";
  function note({ it, rub: r, n, end, apart }) {       // what of the two the figure is for
    if (apart) return "Taken apart: no figure until it is together again"; if (r.press === "touch") return n === null ? YET : "Everywhere the two touch, over the last tenth of a second, by the simulation";
    if (r.press !== null && n === null) return mode === "try" && TR.rubs?.known === false && !cal.open ? YET : mode === "try" ? "Not known while it leans, falls, or something else holds it up" : "Not known while it turns: what pushes it sideways isn’t in the sums";
    if (shares(r, cal)) return "For the whole joint: its supports share it, how isn’t known";
    if (r.press === null) return "How hard they press on each other isn’t known"; if (end) return `At its ${end === "front" ? "front" : "rear"} end, on one side`;
    if (mode === "try" && r.next) return "As hard as the simulation has the two press, over the last tenth of a second";
    return { above: "By all the weight that stands on it", under: "By all the weight that stands on it", click: n ? "The lid is on its way over them" : `Up to ${newton(r.mu * (r.n || 0))} while the lid turns over them`, loose: "They have play: standing still, nothing presses here" }[r.press] || "By the weight that rests there";
  }
  const words = z => `<p class="fnow">${z.apart ? `<b>Apart</b>${most.has(z.key) ? `<span class="num">${newton(most.get(z.key))} at most so far</span>` : ""}` : z.n === null ? "<b>Not known</b>" : `<b class="num">${newton(z.n)}</b><span class="num">now, ${newton(most.get(z.key) ?? z.n)} at most so far</span>`}</p><p>${esc(named(z.rub))}</p><p class="soft">${note(z)}</p><p class="soft">${z.rub.mu === null ? "Friction coefficient not known" : `Friction coefficient ${z.rub.mu}, assumed`}</p>`;
  const named = r => { const n = r.name.replace(/^The /, ""); return n[0].toUpperCase() + n.slice(1); }, lower = n => n[0].toLowerCase() + n.slice(1);
  const none = () => { const parts = places.filter(z => !z.table); return !places.length ? "Nothing that rubs is in sight" : !parts.length ? "No parts rub on each other" : !parts.every(z => z.apart) ? /^(try|live|simulate)$/.test(mode) ? "How hard its parts rub isn’t known" : "Nothing that rubs is in sight" : shown.c.open ? "Taken apart: no figure until it is together again" : "Nothing touches: it is taken apart"; };
  const chosen = () => read && places.find(z => z.key === read.key && z.it === read.it) || read && places.find(z => z.key === read.key);
  function readout() {                                 // on the card, or beside the pointer
    const out = $("readout"), z = live() && !MS.on ? chosen() : null, card = onCard() && Card.at === "friction";
    if (card && live()) { const w = z || hardest; refresh("fread", w ? `${words(w)}<p class="soft fhint"${z ? ' style="visibility: hidden"' : ""}><i class="fring" aria-hidden="true"></i>Hardest between parts. Tap a face to read it</p>` : `<p class="soft">${none()}</p>`); }      // the hint under the figures, and its place kept: they stay where they are
    const by = !!z && !card && (read.view === viewNow() || !read.pin); if (!by) { if (out.classList.contains("rubs")) { out.classList.remove("rubs"); out.hidden = true; } return; }
    const w = words(z); if (out.made !== w || !out.classList.contains("rubs")) { out.innerHTML = Site.units(w); out.made = w; } out.classList.add("rubs"); out.hidden = false; beside(out, read.at);
  }
  // Beside the pointer where it covers neither the legend nor a bar, a plate or the card
  function beside(out, [x, y]) {
    const c = canvas.getBoundingClientRect(), w = out.offsetWidth, h = out.offsetHeight, taken = ["flegend", "tools", "pbar", "card", "cube", "status"].map(id => $(id)).filter(el => el.offsetWidth && !el.hidden).map(el => el.getBoundingClientRect()), top = $("top").getBoundingClientRect().bottom - c.top + 6;
    const at = [[x + 18, y - h - 14], [x - w - 18, y - h - 14], [x + 18, y + 18], [x - w - 18, y + 18], [c.width - w - 8, top], [8, top]].map(([l, t]) => [Math.max(8, Math.min(c.width - w - 8, l)), Math.max(top, Math.min(c.height - h - 8, t))]);
    const free = ([l, t]) => !taken.some(r => l + c.left < r.right + 6 && l + c.left + w > r.left - 6 && t + c.top < r.bottom + 6 && t + c.top + h > r.top - 6), off = ([l, t]) => x < l - 6 || x > l + w + 6 || y < t - 6 || y > t + h + 6, [l, t] = at.find(p => free(p) && off(p)) || at.find(free) || at[0]; out.style.transform = `translate(${l}px, ${t}px)`;
  }
  // The same by a button, for the keyboard and for who can't meet a line that thin: from the hardest place to the next, then the table, those that aren't known, and after them what is apart
  const rows = () => [...new Map(places.map(z => [z.key, z]).reverse()).values()].sort((a, b) => order(b) - order(a)), order = z => z.apart ? -2 : z.n === null ? -1 : z.table ? -1 / (2 + z.n) : z.n;
  $("fnext").onclick = () => {
    const all = rows(); if (!all.length) return; const z = all[(all.findIndex(z => read && read.by && z.key === read.key) + 1) % all.length];
    read = { key: z.key, it: z.it, pin: true, by: true, at: placeOf(z) || [0, 0], view: viewNow() }; readout(); marks(); $("bsaid").textContent = (onCard() ? $("fread") : $("readout")).innerText.replace(/\s+/g, " ");
  };
  function reads(e, pin) {
    const z = zoneAt(e), c = canvas.getBoundingClientRect(), was = read; read = z && { key: z.key, it: z.it, pin, at: [e.clientX - c.left, e.clientY - c.top], view: viewNow() }; if (read || was) readout(); return !!z;
  }

  // ---- the legend. On a desktop a plate over the tools, on a phone the card's face "friction"
  function says() {
    if ($("fscale").parentElement !== (onCard() ? $("fplace") : $("flegend"))) (onCard() ? $("fplace") : $("flegend")).append($("fscale"));
    refresh("fends", `<span>0 N<i>, slides freely</i></span><span class="soft fest">Estimated</span><span>${+set.friction_max_n} N${/^(try|live|simulate)$/.test(mode) ? " or more" : "<i>, hardest</i>"}</span>`);      // in motion a knock or a jam can be harder than anything standing still
    refresh("fhard", hardest ? `<i class="fring" aria-hidden="true"></i>Hardest now between parts: <b class="num">${newton(hardest.n)}</b>${shares(hardest.rub, cal) ? " for the whole joint" : ""}, ${esc(lower(named(hardest.rub)))}` : none()); $("fnone").hidden = mode !== "try" && !set.calibers.some(c => rubsOf(c, $("variant").value).some(r => r.press === null || r.mu === null));      // by the product and its variant, not by what is in sight: nothing in the legend moves. In Try it anything may fall over
  }

  // ---- on and off
  function set_(to, from) {
    if (to === on) return; if (to) { if (!can()) return; if (ED.on || PS.name || MS.on) { Card.back(true); measureMode(false); } if (PS.name) stressOff(); if (stressed()) { $("pload").checked = false; $("pload").dispatchEvent(new Event("change", { bubbles: true })); } }
    on = to; press($("trub"), on); page = PRODUCT.id + mode; most.clear(); read = null; if (on) { if (onCard()) Card.go("friction", { from }); } else Card.leave("friction"); if (cfg && mode && mode !== "assemble") Pieces.save(); redraw(); awakes();
  }
  const awakes = () => { if (mode === "try") tryKick(); else if (mode === "simulate") simKick(); else if (mode === "live") tick(liveFrame); };      // a page whose own clock rests draws once more
  $("trub").onclick = () => { if (on && (ED.on || onCard() && (Card.at !== "friction" || Card.folded))) { if (ED.on) Card.back(true); if (onCard()) Card.go("friction", { from: $("trub") }); redraw(); awakes(); } else set_(!on, $("trub")); };
  const fits = () => { if (!live()) return; if (onCard()) Card.go("friction"); else Card.leave("friction"); redraw(); awakes(); }; matchMedia(PHONE).addEventListener("change", fits); LOW.addEventListener("change", fits);
  canvas.addEventListener("pointermove", e => { if (live() && !MS.on && e.pointerType === "mouse" && !e.buttons && !Pieces.choosing) reads(e, false); });
  canvas.addEventListener("pointerleave", () => { if (read && !read.pin) { read = null; readout(); } });
  let down = null; canvas.addEventListener("pointerdown", e => { down = [e.clientX, e.clientY]; });
  canvas.addEventListener("pointerup", e => { if (mode === "try" && down && Math.hypot(e.clientX - down[0], e.clientY - down[1]) < 8) tap(e); });      // there a hand takes the parts: the tap comes here by itself
  function tap(e) { if (mode === "live" && LV.now?.stuck >= 0) return false; if (!live() || MS.on || Pieces.choosing || e.pointerType === "mouse" && mode !== "current" && mode !== "try") return false; return reads(e, e.pointerType !== "mouse"); }
  document.addEventListener("face", () => { if (live()) readout(); });

  const show = (z, at) => { read = z && { key: z.key, it: z.it, pin: false, at, view: viewNow() }; readout(); };      // for the tests: read this place as if the pointer were there

  return { set: set_, legend, look, marks, tap, show, zoneAt, rubsOf, get on() { return on; }, get live() { return live(); }, get places() { return places; }, get hardest() { return hardest; }, get rows() { return rows().length; }, get most() { return most; },
    flags: () => on && can() ? ["friction"] : [], read(fl) { const to = fl.includes("friction"); if (to !== on) { on = to; page = ""; most.clear(); read = null; } } };
})();
