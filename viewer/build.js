"use strict";
// Build it: from the shopping list to the finished stack or wall, step by step. What to buy; each print, in the pose it prints in,
// growing from the bed; cutting the foam; then how it goes together (anim.js).
// It is all on the card (card.js): "step", the main face, "steps", "files", "plan" (planner.js), "choose", and "piece" and "plate" (printing.js).
// Address: #<product>/build/<caliber>/<variant>/<layers>/<flags>, as the Editor's, with "s<n>" (the step), and "files" or "plan" (that face).
// steps, at: all of them, and the one chosen, which the card shows: its words and files are there before its models. on: what the stage shows, all that the picture depends on
// (sceneOf()); it changes in one go, when a step's models are there. t: seconds into that; playing: it runs; run: and goes on to the next
// step by itself. want: the step to go to when the models that are on their way (after another caliber was chosen) are here; null: none are.
// more: the step whose words are shown whole; main: what the big button does
const BD = { steps: [], at: 0, on: null, t: 0, playing: false, run: false, last: 0, token: 0, go: 0, want: null, more: null, main: "", hash: "" };
const buildOK = () => !!(cfg && set && set.calibers.some(c => c.print_files));
const PHASES = { get: "Get", print: "Print", join: "Put it together" }, BED_T = 1.6;

// ------------------------------------------------------------------ the steps
const sentence = t => t && t[0].toUpperCase() + t.slice(1) + (/[.!?]$/.test(t) ? "" : ".");
// The plates of the slider and the sorter name the parts on them (config.json print_files, products/README.md), each part's figures are its row in print_parts or the accessories'.
// A part can have two rows, one of them a test's ("once")
const extras = () => set.accessories ? set.accessories.items : [], extra = f => f.parts && extras().find(a => a.file === f.parts[0]);
const rowsOf = (c, f) => f.parts.map(p => { const all = [...c.print_parts, ...extras()].filter(r => r.file === p); return all.find(r => !r.once === !f.once) || all[0]; });
// How often a plate is printed for so many {units, drawers, and accessories by their ids} (planned(), planner.js): a test once, one in place of another plate never. "test": the tests take some of it, as for so many more
function timesOf(f, need) {
  if (f.once || f.instead) return f.once ? 1 : 0;
  const it = extra(f); return Math.ceil((it ? need[it.id] || 0 : f.per === "drawer" ? need.drawers + (f.test || 0) : need.units) / (f.boxes || f.pegs || 1));
}
// The trays' by their names after "print-": the parts on one, by their files' names, and the rows of the slicer's figures that are for it
const PRINTS = {
  tray: { parts: ["insert"], rows: /^tray$/i }, "tray-foam": { parts: ["insert-foam"], rows: /^tray$/i }, "tray-halves": { rows: /^tray (half|front half|back half)/i },
  supports: { parts: ["centre-cassette", "rail-columns", "rail-columns"], rows: /^(centre cassette|rail columns)$/i }, lid: { parts: ["centre-cassette-lid"], rows: /cassette lid$/i },
};
const jobOf = f => baseName(f.file).replace(/^.*print-|\.3mf$/gi, "").replace(/^tray-halves.*/, "tray-halves");
// The slicer's figures for what is on a tray's print file, for one layer: [{name, qty, g (each), t (minutes each)}]
const slicedOf = (c, f) => planParts(c, 1).map(r => ({ ...r, name: r.name.replace(/ \(.*/, "") })).filter(r => PRINTS[jobOf(f)].rows.test(r.name));
// What is on a print file's plate, for its print card (printing.js): {f: the file, part: its model's, name, n: how many like it are on the plate, row: the slicer's
// figures for one of it, {g, t}, for the nozzle that is set now; undefined where they were counted together}. rows: a plate that names its parts has them
function platePieces(c, f, parts, rows) {
  const on = f.on || [[f.name.replace(/, two colours$/, ""), 1]], names = rows ? rows.map(r => r.name) : on.flatMap(([name, n]) => Array(n).fill(name));
  return parts.map((part, i) => ({ f, part, name: names[i], n: (on.find(o => o[0] === names[i]) || [0, 1])[1], get row() { return rows ? { g: atNozzle(rows[i]).g, t: minutes(atNozzle(rows[i]).time) } : slicedOf(c, f).find(r => r.name === names[i]); } }));
}
// What a plate takes: {g, t: minutes}
function figuresOf(c, f) {
  const list = f.parts ? rowsOf(c, f).map(r => ({ qty: 1, g: atNozzle(r).g, t: minutes(atNozzle(r).time) })) : slicedOf(c, f);
  return list.length ? { g: list.reduce((a, r) => a + r.qty * (r.g || 0), 0), t: list.reduce((a, r) => a + r.qty * r.t, 0) } : {};
}
const TWICE = ["", "", "twice", "three times", "four times"], often = (n, test) => { const all = `Print it ${TWICE[n] || n + " times"}`; return n > 1 ? test ? [all + ", the one with the test pieces included. ", "One of them came with the test pieces. "] : [all + ". ", ""] : test ? ["Done already, if you printed it with the test pieces. ", "It’s done, if you printed the test pieces. "] : ["", ""]; };      // [all of it, what the card shows: its figures have the number]
const first = t => (/^.*?[.!?](?= [A-Z]|$)/.exec(t) || [t])[0];      // a text's first whole sentence
// The printing steps of what names its parts: the tests in one step, then a plate each, as often as "times" says. A plate in place of another (the narrow and the wide pegs) is beside
// that one, in "instead". What goes with a wall is a step when it is used in putting it together (the covers aren't)
function plateSteps(c) {
  const own = productAnim(c), used = new Set(own ? own.items.map(i => i.file) : []), tests = c.print_files.filter(f => f.once || f.test), out = [];
  const step = (title, say, files, more) => { const rows = files.flatMap(f => rowsOf(c, f)), all = files.map(f => figuresOf(c, f)); return { title, say, files, parts: files.flatMap(f => f.parts), rows, pieces: files.flatMap(f => platePieces(c, f, f.parts, rowsOf(c, f))), g: all.reduce((a, r) => a + r.g, 0), t: all.reduce((a, r) => a + r.t, 0), ...more }; };
  if (tests.length) out.push(step("Print the test pieces first", "No fit has been tried in print yet: try them all before the long prints. The fit test takes two of the stop bumpers, whose plate is the last one here, and some of the strip.", tests, { short: "No fit is tried yet. Add two stop bumpers and some sponge strip.", once: true, loose: true }));
  for (const f of c.print_files) {
    if (f.once || f.instead || extra(f) && !used.has(f.parts[0])) continue;
    const times = timesOf(f, planned(c)), name = f.say ? f.name.replace(/, .*/, "") : f.name, instead = c.print_files.filter(o => o.instead === f.file);
    const [count, shown] = f.say ? often(times, f.test) : ["", ""], body = sentence(f.say || f.note);
    out.push(step("Print the " + name[0].toLowerCase() + name.slice(1), count + body, [f], { short: shown + (f.short || first(body)), warn: f.warn, more: f.more, count: shown ? "" : count, per: f.per, times, bed: f.bed_mm, ...(instead.length && { instead }) }));
    if (f.parts.includes(c.files.insert)) out.push(...foamStep(c, planned(c).drawers));      // a pad goes in the tray
  }
  return out;
}
function foamStep(c, times) {                          // cutting the pads, with their cut sheet; times: for how many trays, when it isn't one
  if (!c.files.cut_sheet) return [];
  const pads = Object.keys(c.files).filter(k => /^foam_pad/.test(k)).map(k => c.files[k]);
  return [{ title: pads.length * (times || 1) > 1 ? "Cut the foam pads" : "Cut the foam pad", say: `Print the cut sheet at 100 %, lay it on ${(c.pad && c.pad.thickness) || 6.35} mm closed-cell foam and cut along the red lines with a craft knife and a ruler, or a laser or drag-knife cutter. Start with its fit strip: it has five sizes of hole to try a round in.`, warn: "Never laser PVC foam.", short: "Print the sheet at 100 %. Cut its fit strip first.", parts: pads, cut: c.files.cut_sheet, loose: true, ...(times && { per: "drawer", times }) }];
}
function traySteps(c) {
  const files = new Map([...Object.values(c.files), ...Object.values(c.split ? c.split.files : {})].filter(f => /\.stl$/i.test(f)).map(f => [baseName(f).replace(c.id + "_", ""), f])), halves = c.split && (c.split.files.half ? [c.split.files.half, c.split.files.half] : [c.split.files.front, c.split.files.back]), out = [];
  for (const f of c.print_files) {
    const job = jobOf(f), split = job === "tray-halves", P = PRINTS[job]; if (!P || c.split && /^tray/.test(job) && split !== isOn("split", c)) continue;
    const made = split ? halves : P.parts.map(n => files.get(n)).filter(Boolean), name = f.name.replace(/, .*| for one layer$/g, "");
    out.push({ title: "Print the " + (split ? "tray’s two halves" : name[0].toLowerCase() + name.slice(1)), say: sentence(f.note), short: f.short, warn: f.warn, more: f.more, files: [f], parts: made, pieces: platePieces(c, f, made), times: timesOf(f, planned(c)), ...figuresOf(c, f), bed: f.bed_mm });
  }
  return [...out, ...foamStep(c)];
}
// All the steps up to putting it together
function headSteps(c) {
  const { units, drawers, each, says } = planned(c), rounds = drawers * each, tests = c.print_files.some(f => f.once), strip = (c.print_parts || []).some(r => r.length_mm);
  const say = !c.capacity ? `For one ${cfg.unit.toLowerCase()}. Every print fits a bed of ${by(c.print_files[0].bed_mm)} mm. The list of all things names its parts.`
    : `For ${plural(rounds, "round")}, in ${plural(units, (cfg.unit || "Tray").toLowerCase())}${says ? ` (${says})` : ""}${tests ? ", with the test pieces" : ""}. ` + (strip ? "Take the softest sponge strip you find: with a firm one a column can tip as you pull a drawer." : "For more, change the rounds in the list of all things.");
  return [{ phase: "get", title: "Get the material", say, short: !c.capacity ? `Every print fits a bed of ${by(c.print_files[0].bed_mm)} mm.` : strip ? `This is for ${plural(rounds, "round")}. Take the softest sponge strip.` : `This is for ${plural(rounds, "round")}, in ${plural(units, (cfg.unit || "Tray").toLowerCase())}.` }, ...(c.print_files[0].parts ? plateSteps(c) : traySteps(c)).map(s => ({ phase: "print", c, ...s }))];      // c: whose they are, for the card can be drawn while another caliber's are on their way
}
function buildPlanned() { headSteps(cal).forEach((s, i) => { const S = BD.steps[i]; if (S && S.phase === s.phase) Object.assign(S, s); }); buildSays(); if (PIECE.p) pieceFill(); }      // other rounds or another nozzle: the same steps, other figures
// A caption told as a title and the rest: "…and it drops into the sill's hole; the click arm's bump drops…" -> "It drops into the sill's hole", "The click arm's bump drops…"
function told(t) {
  const s = t.replace(/^…\s*(and )?|^(first, )?once: /i, ""), head = (/^.{12,}?(?=[:;,(…]|\.(\s|$)|$)/.exec(s) || [s.replace(/\.$/, "")])[0], up = x => x && x[0].toUpperCase() + x.slice(1);
  const rest = s.slice(head.length).replace(/^[\s.:;,…]+|…$/g, "").replace(/^\(([^)]*)\)\.?$/, "$1").replace(/^\(([^)]*)\) /, "$1, ");
  return { title: up(head.trim()), say: rest && up(rest) + (/[.!?]$/.test(rest) ? "" : ".") };
}
function shopping(c) {                                 // [what, how much], for the rounds planned
  const need = planned(c), { units, drawers } = need, rows = orderParts(c, need), of = mat => rows.filter(r => r.mat === mat).reduce((a, r) => a + r.qty * (r.g || 0), 0), strip = rows.filter(r => r.length), foam = rows.find(r => r.area);
  const tpu = rows.find(r => r.mat === "tpu"), silica = c.silica_g ? drawers * c.silica_g / drawersOf(c).length : c.supports && units * c.supports.silica_g_per_layer;
  return [["PLA", grams(of("tray"))], ["PETG", of("petg") && grams(of("petg"))], [tpu && (/TPU \w+/.exec(tpu.name) || ["TPU"])[0], tpu && `${of("tpu").toFixed(1)} g`], ["For the wall", need.says && `${need.says}: ${plural(need.base, "base")} and ${plural(need.peg, "peg")}, all of it in the sums`],
    ...(c.buy || []), ["Sponge strip", strip.length && `${(strip.reduce((a, r) => a + r.qty * r.length, 0) / 1000).toFixed(2)} m, 6 × 3 mm, self-adhesive, closed-cell (EPDM or silicone)`], ["Foam sheet", foam && `${Math.ceil(foam.area * foam.qty)} cm², ${foam.thickness} mm, closed-cell`],
    ["Silica gel", silica && `${g1(silica)} g of beads`]].filter(r => r[1]);
}

// ------------------------------------------------------------------ entering, and the scene of each step
function buildEnter(hash) {
  const h = hash || kept(BD.hash); let want = 0, face;
  if (h) {
    const rest = splitHash(h).rest.replace(/^#?build\/?/, ""), fl = (rest.split("/")[3] || "").split(","), s = fl.find(f => /^s\d+$/.test(f)); want = s ? Math.max(0, +s.slice(1) - 1) : 0; applyCurrentHash("#" + rest, true);
    face = ["plan", "files"].find(f => fl.includes(f));
  }
  const built = buildBuild(want); if (face) Card.go(face); else Card.back(true); return built;
}
function buildLeave() { BD.token++; BD.go++; BD.playing = BD.run = false; BD.steps = []; BD.on = BD.want = BD.more = BD.shows = null; A.spec = null; A.list = []; LOOK.grow = LOOK.floor = null; if (mode === "build") Card.back(true); pieceGone(false); }
function buildHash() {
  const c = cal, flags = [isOn("split", c) && "split", (BD.want ?? BD.at) && "s" + ((BD.want ?? BD.at) + 1), ["plan", "files"].includes(Card.at) && Card.at, ...editFlags(c.id)].filter(Boolean).join(",");
  BD.hash = ["build", c.id, $("variant").value, $("layers").value].concat(flags || []).join("/");
  setAddress(withProduct(BD.hash));
}
// The steps for what is chosen. want: the step to open them at; without it, the one they were at: the same print, or as far into putting it together
async function buildBuild(want) {
  const t = ++BD.token, c = cal, variant = c.files[$("variant").value] ? $("variant").value : "insert", own = productAnim(c), layers = layersOf(c), was = BD.steps[BD.at], at = BD.at, first0 = was ? BD.steps.findIndex(s => s.phase === was.phase) : 0;
  pieceHide(); BD.go++; BD.playing = BD.run = false; want ??= BD.want;
  const name = c.capacity ? c.name : PRODUCT.name, heads = headSteps(c), joins = list => list.map((s, j) => ({ phase: "join", ...told(s.caption), short: s.short, warn: s.warn, more: s.more, j }));
  const where = steps => {                              // the step to be at, among these
    if (want !== null) return Math.min(want, steps.length - 1); if (!was) return 0; const first = steps.findIndex(s => s.phase === was.phase), last = steps.reduce((a, s, i) => s.phase === was.phase ? i : a, 0);
    const same = steps.findIndex((s, i) => s.phase === was.phase && s.title === was.title && (was.phase !== "join" || i === at)); return same >= 0 ? same : Math.min(first + at - first0, last);
  };
  tint(c.color); $("layers").options[1].text = "Stack of 2"; $("layers").options[2].text = "Stack of 3"; sync(); status("Loading " + name + "…");
  // The card doesn't wait for the models. How a tray goes together is only known with them: until then a step of that stays as it was
  const early = [...heads, ...(own ? joins(own.steps) : [])], soon = own || !was || (want ?? (was.phase === "join" ? Infinity : 0)) < heads.length; if (soon) { BD.steps = early; BD.at = where(early); }
  const asked = BD.want = want ?? BD.at; BD.more = null; buildSays();
  let made; try { made = await (own ? ownAssembly(c, own) : trayAssembly(c, variant, layers)); } catch (err) { if (t === BD.token) loadFailed(err, () => buildBuild()); return; }
  if (t !== BD.token || mode !== "build") return;
  status(""); animSet(...made); BD.variant = variant;
  const steps = [...heads, ...joins(made[0].steps)]; if (BD.want !== asked) want = BD.want;      // gone on meanwhile
  const n = where(steps); BD.steps = steps; BD.want = null; await buildGo(n, !n);
  if (t === BD.token) for (const s of steps) if (s.parts) for (const f of s.parts) mesh(f).catch(() => {});      // the other steps' models, ahead
}
// What a step shows: {S, items, box, len: how long it plays, s, high: the height it prints up to, floor}
function sceneOf(S) {
  if (S.j !== undefined) { const e = A.ends[S.j]; return { S, items: A.list, box: A.views[S.j][0].box, len: e.end - e.start }; }
  if (!S.scene) { S.scene = (S.phase === "print" && S.parts.length ? printScene(S) : apartScene(S)); S.scene.catch(() => { S.scene = null; }); }      // a failed one can be asked for again
  return S.scene;
}
async function apartScene(S) {                         // all the parts of one, apart
  const c = cal, list = (await productItems(c, BD.variant, 1, laid(c))).filter(it => !it.through); for (const it of list) it.off = it.base.map((v, a) => v + it.ex[a] + (it.slides && c.explode ? c.explode.drawer[a] : 0));
  return { S, items: list, box: bounds(list, true), len: 0.01 };
}
async function printScene(S) {                         // the parts of one print file, in rows on the printer's bed
  const c = cal, ms = await Promise.all(S.parts.map(f => mesh(f))), gap = 10, side = m => sub(m.max, m.min);
  const across = S.bed && ms.length === 1 && side(ms[0])[1] > S.bed[1] && side(ms[0])[1] <= S.bed[0], [W, D] = !S.bed ? [230, 0] : across ? [S.bed[1], S.bed[0]] : S.bed, rows = [[]];      // rows of parts, as they fit
  for (const m of ms) { const r = rows[rows.length - 1], w = r.reduce((a, q) => a + side(q)[0] + gap, 0); if (r.length && w + side(m)[0] > W) rows.push([m]); else r.push(m); }
  const deep = rows.map(r => Math.max(...r.map(m => side(m)[1]))), items = [], spots = S.bed && S.files[0].layout; let y = -(deep.reduce((a, b) => a + b, 0) + gap * (rows.length - 1)) / 2;
  const colours = new Map([...(c.parts || []), ...(c.supports ? c.supports.items : [])].map(p => [p.file, p.color])), colour = m => { const i = ms.indexOf(m); return hex(S.rows ? S.rows[i].color : colours.get(S.parts[i]) || c.color); };      // as when it is put together
  if (spots) ms.forEach((m, i) => { const [x, y, deg] = spots[i]; items.push({ m, off: [0, 1].map(a => -(m.min[a] + m.max[a]) / 2).concat(-m.min[2]), body: { R: turned([0, 0, 1], deg), t: [x, y, 0] }, col: hex(S.rows[i].color), name: S.rows[i].name, print: S.pieces[i] }); });
  else rows.forEach((r, i) => { let x = -(r.reduce((a, m) => a + side(m)[0], 0) + gap * (r.length - 1)) / 2; for (const m of r) { const s = side(m), print = S.pieces && S.pieces[items.length]; items.push({ m, off: [x - m.min[0], y + (deep[i] - s[1]) / 2 - m.min[1], -m.min[2]], col: colour(m), name: print ? print.name : S.title, print }); x += s[0] + gap; } y += deep[i] + gap; });
  const box = bounds(items, true), room = Math.max(6, (spots ? 0.12 : 0.3) * Math.max(...sub(box[1], box[0]))), bed = [[-W / 2, -D / 2, -BED_T], [W / 2, D / 2, 0]];
  const all = !S.bed ? box : spots && (box[1][0] - box[0][0]) * (box[1][1] - box[0][1]) > .07 * W * D ? around([box, bed]) : around([box, [box[0].map((v, a) => Math.max(v - room, bed[0][a])), box[1].map((v, a) => a < 2 ? Math.min(v + room, bed[1][a]) : v)]]);      // with some of the bed around it: a small part beside the whole bed would be hard to see
  if (S.bed) items.push(bedItem(W, D));
  return { S, items, box: all, len: 2.6, high: box[1][2], floor: S.bed ? -BED_T : null };
}
const beds = new Map();
function bedItem(W, D) {
  const a = [-W / 2, -D / 2, -BED_T], b = [W / 2, D / 2, 0], c = i => [i & 1 ? b[0] : a[0], i & 2 ? b[1] : a[1], i & 4 ? b[2] : a[2]], v = [[0, 2, 3, 1], [4, 5, 7, 6], [0, 1, 5, 4], [2, 6, 7, 3], [0, 4, 6, 2], [1, 3, 7, 5]].flatMap(([p, q, r, s]) => [p, q, r, p, r, s]).flatMap(c);
  const key = W + "x" + D; if (!beds.has(key)) beds.set(key, finish(new Float32Array(v)));
  return { m: beds.get(key), off: NOWHERE, col: [0.2, 0.225, 0.22], name: "Print bed", tile: true };
}

// ------------------------------------------------------------------ playing them
function stepOff(S) {                                  // to another step: what the card shows of the one before goes
  if (S !== BD.steps[BD.at]) BD.more = null;
  if (PIECE.kept && !(S.pieces || []).some(p => alike(p, PIECE.kept.p))) { PIECE.kept = null; Card.back(true); }
  if (PIECE.p && !(S.pieces || []).some(p => alike(p, PIECE.p))) pieceHide(); else if (Card.at === "plate" && S !== BD.steps[BD.at]) Card.back(true);
}
async function buildGo(n, play = true) {               // to a step; play: show it happening
  if (BD.want !== null) { BD.want = Math.max(0, n); if (BD.steps[n]) { stepOff(BD.steps[n]); BD.at = n; buildHash(); buildSays(); } return; }      // models are on their way: there, once they are here
  const t = ++BD.go, S = BD.steps[n]; if (!S) return;
  stepOff(S); BD.at = n; BD.playing = false; buildHash(); buildSays();
  const slow = setTimeout(() => t === BD.go && status(`Loading “${S.title}”…`), 200); let scene;
  try { scene = await sceneOf(S); } catch (err) { if (t === BD.go) { BD.run = false; loadFailed(err, () => buildGo(n, play)); } return; } finally { clearTimeout(slow); }
  if (t !== BD.go || mode !== "build") return;
  status(""); buildStage(scene, play && !calmed.matches);
}
function buildStage(scene, play) {                     // the only place where the picture changes to another step
  const { S, items: list, box, len } = scene, was = BD.on, joins = S.j !== undefined, fresh = !was || !joins || was.items !== list;
  BD.on = scene; BD.t = play ? 0 : len; BD.playing = play; BD.run = BD.run && play; BD.last = 0;
  items = list; LOOK.floor = scene.floor ?? null; buildPose(); hint("build", list.some(it => it.print) ? HINTS.build : "");      // only where there is a piece to point at
  if (fresh) A.hand = false;
  if (joins) animLook(S.j, fresh); else { frameAll(!!was && !A.look, box); A.look = null; }
  buildKick(); buildSays();
}
function buildPose() {                                 // the stage as it is BD.t seconds into its step
  const { S, items: list, len, high } = BD.on, f = high ? BD.t / (len - 0.2) : 1;
  LOOK.grow = f < 1 ? high * f ** 1.4 : null;          // slow over the first layers
  if (list === A.list) { A.t = A.ends[S.j].start + Math.min(BD.t, len - 0.001); animApply(); if (!BD.playing) for (const it of list) if (!it.overlay) it.glow = 0; }
}
const buildKick = () => tick(buildFrame);
function buildFrame(ts) {
  const on = BD.on; if (mode !== "build" || !on) { redraw(); return; }
  if (BD.playing) {
    BD.t += Math.min(0.1, BD.last ? (ts - BD.last) / 1000 : 0); BD.last = ts;
    if (BD.t >= on.len + (BD.run && on.S.j === undefined ? 1.6 : 0)) { if (BD.run && BD.at < BD.steps.length - 1) { buildGo(BD.at + 1); return; } BD.t = on.len; BD.playing = BD.run = false; buildSays(); buildPose(); if (on.S.j !== undefined && !A.hand) animLook(on.S.j); }
    if (BD.playing) buildKick();
  }
  buildPose(); if (BD.playing && on.S.j !== undefined && viewAt(on.S.j) !== A.view) animLook(on.S.j);      // to the other side, for the rest of the step
  if (on.S === BD.steps[BD.at]) wayFill(Math.min(1, BD.t / on.len));
  draw();
}
$("bnext").onclick = () => { BD.run = false; buildGo(BD.at + 1); };
$("bback").onclick = () => { BD.run = false; buildGo(BD.at - 1); };
$("bplay").onclick = () => {                           // on from here, step after step; or stop
  if (BD.playing) { BD.playing = BD.run = false; buildSays(); return; }
  const on = BD.on, last = BD.at === BD.steps.length - 1; if (!on || calmed.matches) { buildGo(last ? 0 : BD.at + 1); return; }      // without motion: a step at a time
  BD.run = true; if (on.S !== BD.steps[BD.at]) buildGo(BD.at); else if (BD.t < on.len) { BD.playing = true; BD.last = 0; buildKick(); buildSays(); } else buildGo(last ? 0 : BD.at + 1);
};
addEventListener("keydown", e => {
  if (mode !== "build" || e.ctrlKey || e.metaKey || e.altKey || e.defaultPrevented || e.target.closest("input, select, summary, dialog") || Card.at !== "step" && e.target.closest("#card")) return;      // on another face they scroll it
  if (e.key === "ArrowRight") { BD.run = false; buildGo(BD.at + 1); } else if (e.key === "ArrowLeft") { BD.run = false; buildGo(BD.at - 1); } else if (e.key === " " && !e.target.closest("button, a")) $("bplay").click(); else return;
  e.preventDefault();
});

// ------------------------------------------------------------------ the card's faces
const stepWords = () => [$("bname"), $("bsay").querySelector("p")];
function buildSays() {
  const S = BD.steps[BD.at], key = S && `${BD.at} ${S.title}`, other = BD.shows && BD.shows !== key; if (!S) return; BD.shows = key;      // shows: the step on the card. Another one's title and sentence come as another face does
  if (other && Card.at === "step") Card.turn(stepWords, () => stepFace(S)); else stepFace(S); buildFace();
}
function buildFace() {                                 // the other face that is shown
  const make = { steps: stepList, plan: planner, choose: chooseFace, plate: plateFace, files: () => files(cal) }[Card.at]; $("planner").dataset.title = cal && cal.capacity ? "Rounds and nozzle" : "Parts and nozzle"; if (make) make();
}
document.addEventListener("face", e => {
  if (e.detail.at === "piece") pieceBack(); else pieceGone(e.detail.at && e.detail.at !== "step"); if (mode !== "build" || !cal) return;
  buildFace(); if (BD.steps.length) buildHash(); if (e.detail.at === "steps") { const row = $("bs" + BD.at), el = $("steps"); if (row) el.scrollTop = Math.max(0, row.offsetTop - el.offsetTop - el.clientHeight / 2); }
});

// The words a step shows: its "short" and "warn" (the generators write them, or the code above), or its first sentence. "More" has all of "say"; "more" is what the rest is about
const refresh = (id, html) => { const el = $(id); if (el.made !== html) { fill(el, html); el.made = html; } };      // what is the same stays, with the focus on it
const variantName = () => { const o = $("variant").hidden ? null : $("variant").selectedOptions[0]; return o ? o.text[0].toLowerCase() + o.text.slice(1) + (o.text === "Standard" ? " tray" : "") : ""; };
function whatButton(id, c, layered = true) {            // a page's button that opens what it shows, with its name: Build it's and Try it's
  const n = layersOf(c); refresh(id, `<i style="background:${c.color}"></i><b>${esc(c.capacity ? c.name : PRODUCT.name)}</b><span>${esc(variantName()).replace(/ .*/, "<em>$&</em>")}${layered && n > 1 ? ", " + plural(n, (cfg.unit || "Tray").toLowerCase()) : ""}</span>${icon("down")}`);
}
function stepFace(S) {                                 // the main one: which step, its title, a sentence, its figures, and what to do
  const n = BD.steps.length, c = S.c || cal, last = BD.at === n - 1, waits = BD.want !== null, load = [], figs = [], links = [];
  whatButton("bwhat", c, !productAnim(c)); refresh("bnum", `${BD.at + 1} of ${n}${icon("down")}`);
  if (S.phase === "get") { const KINDS = ["PLA", "PETG", "Foam sheet", "Sponge strip", "Motor"], all = shopping(c).filter(r => r[0] !== "For the wall"), rows = [...all].sort((a, b) => [a, b].map(r => (KINDS.indexOf(r[0]) + 9) % 9).reduce((x, y) => x - y)).slice(0, 4);      // what this one is made of, then the small things
     figs.push(`<dl class="facts">${rows.map(([k, v]) => `<div><dt>${k}</dt><dd>${String(v).split(/, |; /)[0]}</dd></div>`).join("")}</dl>`); links.push(`<button class="btn" id="ball" data-go="plan">All ${all.length} things</button>`); }
  else if (S.cut) { const foam = planParts(c, 1, S.times).find(r => r.area); figs.push(`<span><b>${plural(S.parts.length * (S.times || 1), "pad")}</b></span>`, foam ? `<span><b>${Math.ceil(foam.area * foam.qty)} cm²</b> of foam</span>` : ""); load.push(loadLink(S.cut, "Download the cut sheet", "bmain", "main")); }
  else if (S.phase === "print") {
    const mats = [...new Set(S.files.map(f => f.material))], own = kindsOf(S.pieces), stl = changedIn(S.pieces), k = stl.length && S.pieces.length === 1 ? grown(S.pieces[0].part) : 1, times = S.once ? 1 : S.times || 1;
    if (S.t) figs.push(`<span><b>${times > 1 ? times + "\u00a0×\u00a0" : ""}${hm(S.t)}</b> to print</span>`); if (S.g) figs.push(`<span><b>${stl.length ? "about " : ""}${gramsOf(S.g * k)}</b> ${mats.length > 1 ? "in all" : mats[0]}${times > 1 ? " each" : ""}</span>`);
    for (const f of S.files) { const parts = changedIn(ofFile(S, f)); if (parts.length) load.push(...parts.map(x => loadPart(x, "bmain", "main"))); else load.push(loadLink(f.file, S.instead ? "Download " + sizeOf(f) : "Download 3MF", "bmain", "main")); }
    if (own.length === 1) links.push(pieceButton(S, own[0]).replace(/>.*<\/button>$/, ">How to print it</button>")); else if (S.files.length === 1 && own.map(p => p.name).join(" ").split(" ").length <= 6) links.push(...own.map(p => pieceButton(S, p))); else links.push(`<button class="btn" id="bpieces" data-go="plate">Its ${S.pieces.length} pieces</button>`);
    if (S.instead) links.push('<button class="btn" id="bsizes" data-go="plate">Other sizes</button>');
  }
  const next = !load.length, big = !next ? load.length > 1 ? `<button class="btn main" id="bmain" data-do="all">${icon("download")}Download ${load.length} files</button>` : load[0] : `<button class="btn main" id="bmain" data-do="${last ? "first" : "next"}">${last ? icon("restart") + "From the start" : "Next step"}</button>`;
  const shown = S.short || first(S.say), open = BD.more === S, left = shown !== S.say && shown !== S.say.slice((S.count || "").length);
  refresh("bname", esc(S.title)); refresh("bsay", `<p>${esc(open ? S.say : shown)}</p>${S.warn ? `<p class="warn">${icon("alert")}<span>${esc(S.warn)}</span></p>` : ""}${left ? `<button id="bmore" aria-expanded="${open}">${open ? "Less" : "More" + (S.more ? ": " + esc(S.more) : "")}</button>` : ""}`);
  refresh("bfigs", figs.join("")); refresh("blinks", links.join("")); $("bfigs").hidden = !figs.length; $("blinks").hidden = !links.length;
  const at = document.activeElement, was = BD.main; BD.main = next ? "next" : "load"; refresh("bdo", big); $("bnext").hidden = next; if (was !== BD.main) { if (next && at === $("bnext")) $("bmain").focus(); else if (!next && was && at && at.id === "bmain") $("bnext").focus(); }      // the same key, pressed again, goes on: it doesn't start to download
  const here = BD.on && BD.on.S === S && !waits, state = BD.playing ? "pause" : last && here && BD.t >= BD.on.len ? "restart" : "play", say2 = { pause: "Stop", restart: "From the start", play: "Play on from here" }[state], play = $("bplay");
  if (play.dataset.state !== state) { play.dataset.state = state; play.innerHTML = icon(state); play.title = say2 + (state === "play" ? " (Space)" : ""); play.setAttribute("aria-label", say2); } play.hidden = state === "restart"; $("bback").disabled = !BD.at; $("bnext").disabled = last;
  wayFill(BD.playing && here ? Math.min(1, BD.t / BD.on.len) : 1); const way = $("way"), now = `${BD.at + 1} of ${n}: ${S.title}${S.warn ? ". " + S.warn : ""}`; way.setAttribute("aria-valuemax", n); way.setAttribute("aria-valuenow", BD.at + 1); way.setAttribute("aria-valuetext", now);
  const said = Site.units("Step " + now); if (!waits && BD.said !== said) { BD.said = said; $("bsaid").textContent = document.activeElement === way ? "" : said; }      // with the focus on the bars, they say it themselves
}
$("bsay").onclick = e => { if (e.target.closest("#bmore")) { const S = BD.steps[BD.at]; BD.more = BD.more === S ? null : S; stepFace(S); } };
$("bdo").onclick = async e => {
  const b = e.target.closest("button"), S = BD.steps[BD.at], what = b && b.dataset.do; if (!b) return; BD.run = false;
  if (b.dataset.stl) saveSTL(b.dataset.stl); else if (what === "next") buildGo(BD.at + 1); else if (what === "first") buildGo(0);
  else if (what === "all") for (const f of S.files) { const parts = changedIn(ofFile(S, f)); if (parts.length) for (const x of parts) await saveSTL(x); else Object.assign(document.createElement("a"), { href: assetURL(f.file), download: f.file.split("/").pop() }).click(); await new Promise(later => setTimeout(later, 400)); }      // one after another: a browser drops those that come at once
};

// The progress: getting, printing and putting together, each bar as wide as its number of steps. f: how far the step on screen is
const barsOf = () => Object.keys(PHASES).map(p => [BD.steps.findIndex(s => s.phase === p), BD.steps.filter(s => s.phase === p).length]);
function wayFill(f) { barsOf().forEach(([first, n], i) => { const bar = $("way").children[i]; bar.style.flexGrow = n; bar.hidden = !n; bar.style.setProperty("--f", n ? Math.max(0, Math.min(1, (BD.at - first + f) / n)) : 0); }); }
function wayAt(x) {                                    // the step at this place of the window
  let best = [Infinity, 0]; barsOf().forEach(([first, n], i) => { if (!n) return; const r = $("way").children[i].getBoundingClientRect(), off = Math.max(r.left - x, x - r.right, 0); if (off < best[0]) best = [off, first + Math.max(0, Math.min(n - 1, Math.floor((x - r.left) / r.width * n)))]; }); return best[1];
}
{
  const way = $("way"), tag = way.querySelector("b"); let held = false;
  const hold = on => { held = on; if (on) $("card").style.height = $("card").offsetHeight + "px"; else if ($("card").style.height) Card.turn(() => [], () => { $("card").style.height = ""; }); };      // the card stays as high as it is: else the bars would go from under the pointer
  const name = x => { const i = wayAt(x), S = BD.steps[i], r = way.getBoundingClientRect(); if (!S) return i; tag.hidden = false; tag.textContent = `${i + 1}, ${Site.units(S.title)}`; const half = tag.offsetWidth / 2; tag.style.left = Math.max(half, Math.min(r.width - half, x - r.left)) + "px"; return i; };
  way.addEventListener("pointerdown", e => { if (e.button) return; hold(true); way.setPointerCapture(e.pointerId); BD.run = false; const i = name(e.clientX); if (i !== BD.at) buildGo(i); });
  way.addEventListener("pointermove", e => { if (!held && e.pointerType !== "mouse") return; const i = name(e.clientX); if (held && i !== BD.at) buildGo(i, false); });
  for (const type of ["pointerup", "pointercancel"]) way.addEventListener(type, e => { hold(false); if (e.pointerType !== "mouse") tag.hidden = true; });
  way.addEventListener("pointerleave", () => { if (!held) tag.hidden = true; });
  way.addEventListener("keydown", e => { const to = { ArrowRight: BD.at + 1, ArrowUp: BD.at + 1, ArrowLeft: BD.at - 1, ArrowDown: BD.at - 1, Home: 0, End: BD.steps.length - 1 }[e.key]; if (to === undefined || e.ctrlKey || e.metaKey || e.altKey) return; e.preventDefault(); BD.run = false; buildGo(to); });
}

function stepList() {                                  // all of them, in their three parts
  const S = BD.steps[BD.at]; if (!S) return;
  fill($("steps"), `<div class="chips"><button class="btn" id="bplan" data-go="plan">${esc($("planner").dataset.title)}</button><button class="btn" id="bfiles" data-go="files">All files</button></div>` + Object.entries(PHASES).map(([p, name]) => { const list = BD.steps.map((s, i) => [s, i]).filter(([s]) => s.phase === p); return list.length ? `<section><h3>${name}</h3><ol>${list.map(([s, i]) =>
    `<li${s === S ? ' aria-current="step"' : ""}><button id="bs${i}" data-n="${i}">${i < BD.at ? icon("check") : "<i></i>"}<span>${esc(s.title)}</span>${s.t ? `<small class="num">${s.times > 1 ? s.times + "\u00a0×\u00a0" : ""}${hm(s.t)}</small>` : ""}</button></li>`).join("")}</ol></section>` : ""; }).join(""));
}
$("steps").addEventListener("click", e => { const b = e.target.closest("[data-n]"); if (!b) return; BD.run = false; Card.back(true); if (+b.dataset.n !== BD.at) buildGo(+b.dataset.n); });
function chooseFace() {                                // what to build: the choices are in viewer.html; here, what they come to
  const c = cal, need = planned(c), rounds = c.capacity && (plan.rounds[c.id] || c.capacity), over = (c.print_files || []).filter(f => !f.instead && extra(f) && !BD.steps.some(s => (s.files || []).some(o => o.file === f.file))).map(f => f.name.toLowerCase() + "s");
  fill($("bsum"), !rounds ? "" : `<p>For ${plural(rounds, "round")}: ${[plural(need.units, (cfg.unit || "Tray").toLowerCase()), need.says && plural(need.base, "base"), need.says && plural(need.peg, "peg")].filter(Boolean).join(", ")}${need.says ? ` (${need.says})` : ""}.</p>${over.length ? `<p class="note">${esc(over.join(" and ").replace(/^./, x => x.toUpperCase()))} are extra: their plates are under All files.</p>` : ""}<div class="chips"><button class="btn" id="bmoreof" data-go="plan">${esc($("planner").dataset.title)}</button><button class="btn" id="bfilesof" data-go="files">All files</button></div>`);
}
