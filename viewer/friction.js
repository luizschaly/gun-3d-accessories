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
// The rules a config's "press" names, each for one place: a side of a drawer, a tray, a bearing. What they need of the state: {c, out: mm, rounds: in this drawer} for a drawer's; {above, own}: grams on it, and what bears that itself; {grams: {part: g}, rub}
const onSide = (which, over) => s => { const { g, y } = loadOf(s.c, s.rounds); return drawerPress(s.c, s.out, g, y, s.accel).at[which].map((h, i) => ({ at: h.on, n: (over ? h.up < 0 : h.up > 0) ? Math.abs(h.up) / 2 : 0, end: i ? "rear" : "front" })); };
const RUBS = {
  rail: onSide("rail"), "rail-over": onSide("rail", true), channel: onSide("channel"), "channel-over": onSide("channel", true),      // its lower face bears it, its upper one holds it down: [{at: [from, to], along the frame, n: N, end}, …]
  above: s => N(s.above), under: s => N(s.above + s.own),        // a stack: what stands on it; and with what stands between
  rests: ({ grams, rub }) => N(rub.of.reduce((a, id) => a + (grams[id] || 0), 0)) * (rub.share ?? 1),      // a bearing: these parts' weight, or so much of it as leans that way
  loose: () => 0,                                                // with play all round, nothing presses it while it stands still
};
function pressOf(rule, state) {                        // N; null: nobody knows
  if (rule == null) return null; if (!RUBS[rule]) throw new Error(`no rule for "${rule}"`); const p = RUBS[rule](state); return Array.isArray(p) ? p.reduce((a, q) => a + q.n, 0) : p;
}
// A layer of a stack, g: its tray, with what is in it, and what stands on that: the cassette with its silica and the columns
const layerGrams = (c, n) => ({ tray: c.mass_g.insert + n * c.round_g, on: c.mass_g.supports_per_layer + c.supports.silica_g_per_layer });
const STACK = 3;                                       // so many layers the pages show at most
const gramsOf = parts => parts.reduce((o, p) => { o[p.id] = (o[p.id] || 0) + (p.g || 0); return o; }, {});
// The most drag a caliber can have by these rubs, in one place: its legend's end is at least that. In the generators the same sum stands once more: tools/friction_test.js holds the two together
function frictionMost(c, rubs) {
  let most = 0; const add = (r, p) => { most = Math.max(most, r.mu * p); };
  for (const r of rubs) {
    if (/^(rail|channel)/.test(r.press || "")) for (const rounds of [0, c.holes.length]) for (const out of [0, ...c.stops]) for (const p of RUBS[r.press]({ c, out, rounds })) add(r, p.n);
    else if (r.press) { const L = c.mass_g && layerGrams(c, c.holes.length); add(r, pressOf(r.press, { above: L ? (STACK - 1) * (L.tray + L.on) : 0, own: L ? L.on : 0, grams: gramsOf(c.parts || []), rub: r })); }
  }
  return most;
}
