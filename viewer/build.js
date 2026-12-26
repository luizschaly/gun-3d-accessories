"use strict";
// Build it: from the shopping list to the finished stack or wall, step by step. What to buy; each print, in the pose it prints in,
// growing from the bed; cutting the foam; then how it goes together (anim.js).
// Address: #<product>/build/<caliber>/<variant>/<layers>/<flags>, as the Editor's, with "s<n>" (the step), and "files" or "plan" (that page of the side panel).
// steps, at: all of them, and the one chosen, which the dock and the list show. on: what the stage shows, all that the picture depends on
// (sceneOf()); it changes in one go, when a step's models are there. t: seconds into that; playing: it runs; run: and goes on to the next
// step by itself. want: where to open the steps that are on their way (after another caliber was chosen); null: none are
const BD = { steps: [], at: 0, on: null, t: 0, playing: false, run: false, last: 0, token: 0, go: 0, want: null, tab: "steps", hash: "" };
const buildOK = () => !!(cfg && set && set.calibers.some(c => c.print_files));
const PHASES = { get: "Get", print: "Print", join: "Put it together" }, BED_T = 1.6;

// ------------------------------------------------------------------ the steps
const sentence = t => t && t[0].toUpperCase() + t.slice(1) + (/[.!?]$/.test(t) ? "" : ".");
// Frames or trays, and drawers, for the rounds on the Plan page (planFor(), planner.js); a peg to a frame and a base, as for one column
const planned = c => { const p = planFor(c, plan.rounds[c.id] || c.capacity); return { ...p, peg: p.units, base: 1 }; };
// The plates of the slider and the sorter name the parts on them (config.json print_files, products/README.md), each part's figures are its row in print_parts or the accessories'.
// A part can have two rows, one of them a test's ("once")
const extras = () => set.accessories ? set.accessories.items : [], extra = f => f.parts && extras().find(a => a.file === f.parts[0]);
const rowsOf = (c, f) => f.parts.map(p => { const all = [...c.print_parts, ...extras()].filter(r => r.file === p); return all.find(r => !r.once === !f.once) || all[0]; });
// How often a plate is printed for so many {units, drawers, and accessories by their ids}: a test once, one in place of another plate never
function timesOf(f, need) {
  if (f.once || f.instead) return f.once ? 1 : 0;
  const it = extra(f); return Math.ceil((it ? need[it.id] || 0 : f.per === "drawer" ? need.drawers : need.units) / (f.boxes || f.pegs || 1));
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
const TWICE = ["", "", "twice", "three times", "four times"], often = n => n > 1 ? `Print it ${TWICE[n] || n + " times"}. ` : "";
// The printing steps of what names its parts: the tests in one step, then a plate each, as often as "times" says. A plate in place of another (the narrow and the wide pegs) is beside
// that one, in "instead". What goes with a wall is a step when it is used in putting it together (the covers aren't)
function plateSteps(c) {
  const own = productAnim(c), used = new Set(own ? own.items.map(i => i.file) : []), tests = c.print_files.filter(f => f.once), out = [];
  const step = (title, say, files, more) => { const rows = files.flatMap(f => rowsOf(c, f)), all = files.map(f => figuresOf(c, f)); return { title, say, files, parts: files.flatMap(f => f.parts), rows, pieces: files.flatMap(f => platePieces(c, f, f.parts, rowsOf(c, f))), g: all.reduce((a, r) => a + r.g, 0), t: all.reduce((a, r) => a + r.t, 0), ...more }; };
  if (tests.length) out.push(step("Print the test pieces first", "Nothing has been printed yet, so every fit is an estimate: try them before the long prints. The fit test also takes two stop bumpers and some of the strip, so print the bumpers’ plate with these.", tests, { once: true, loose: true }));
  for (const f of c.print_files) {
    if (f.once || f.instead || extra(f) && !used.has(f.parts[0])) continue;
    const times = timesOf(f, planned(c)), name = f.say ? f.name.replace(/, .*/, "") : f.name, instead = c.print_files.filter(o => o.instead === f.file);
    out.push(step("Print the " + name[0].toLowerCase() + name.slice(1), (f.say ? often(times) : "") + sentence(f.say || f.note), [f], { per: f.per, times, bed: f.bed_mm, ...(instead.length && { instead }) }));
    if (f.parts.includes(c.files.insert)) out.push(...foamStep(c, planned(c).drawers));      // a pad goes in the tray
  }
  return out;
}
function foamStep(c, times) {                          // cutting the pads, with their cut sheet; times: for how many trays, when it isn't one
  if (!c.files.cut_sheet) return [];
  const pads = Object.keys(c.files).filter(k => /^foam_pad/.test(k)).map(k => c.files[k]);
  return [{ title: pads.length * (times || 1) > 1 ? "Cut the foam pads" : "Cut the foam pad", say: `Print the cut sheet at 100 %, lay it on ${(c.pad && c.pad.thickness) || 6.35} mm closed-cell foam and cut along the red lines. Start with its fit strip: it has five sizes of hole to try a round in.`, parts: pads, cut: c.files.cut_sheet, loose: true, ...(times && { per: "drawer", times }) }];
}
function traySteps(c) {
  const files = new Map([...Object.values(c.files), ...Object.values(c.split ? c.split.files : {})].filter(f => /\.stl$/i.test(f)).map(f => [baseName(f).replace(c.id + "_", ""), f])), halves = c.split && (c.split.files.half ? [c.split.files.half, c.split.files.half] : [c.split.files.front, c.split.files.back]), out = [];
  for (const f of c.print_files) {
    const job = jobOf(f), split = job === "tray-halves", P = PRINTS[job]; if (!P || c.split && /^tray/.test(job) && split !== isOn("split", c)) continue;
    const made = split ? halves : P.parts.map(n => files.get(n)).filter(Boolean), name = f.name.replace(/, .*| for one layer$/g, "");
    out.push({ title: "Print the " + (split ? "tray’s two halves" : name[0].toLowerCase() + name.slice(1)), say: sentence(f.note), files: [f], parts: made, pieces: platePieces(c, f, made), times: timesOf(f, planned(c)), ...figuresOf(c, f), bed: f.bed_mm });
  }
  return [...out, ...foamStep(c)];
}
// All the steps up to putting it together
function headSteps(c) {
  const { units, drawers, each } = planned(c), rounds = drawers * each, tests = c.print_files.some(f => f.once), strip = (c.print_parts || []).some(r => r.length_mm);
  const say = !c.capacity ? `For one ${cfg.unit.toLowerCase()}. Every print fits a bed of ${by(c.print_files[0].bed_mm)} mm. The Plan page lists the parts, and has the figures for a 0.6 mm nozzle.`
    : `For ${plural(rounds, "round")}, in ${plural(units, (cfg.unit || "Tray").toLowerCase())}${tests ? ", with the test pieces" : ""}. ` + (strip ? "Take the softest sponge strip you find: with a firm one a column can tip as you pull a drawer." : "The Plan page works it out for more.");
  return [{ phase: "get", title: "Get the material", say }, ...(c.print_files[0].parts ? plateSteps(c) : traySteps(c)).map(s => ({ phase: "print", c, ...s }))];      // c: whose they are, for the panel can be drawn while another caliber's are on their way
}
function buildPlanned() { headSteps(cal).forEach((s, i) => { const S = BD.steps[i]; if (S && S.phase === s.phase) Object.assign(S, s); }); buildSays(); if (CARD.it) cardFill(); }      // other rounds or another nozzle: the same steps, other figures
// A caption told as a title and the rest: "…and it drops into the sill's hole; the click arm's bump drops…" -> "It drops into the sill's hole", "The click arm's bump drops…"
function told(t) {
  const s = t.replace(/^…\s*(and )?|^(first, )?once: /i, ""), head = (/^.{12,}?(?=[:;,(…]|\.(\s|$)|$)/.exec(s) || [s.replace(/\.$/, "")])[0], up = x => x && x[0].toUpperCase() + x.slice(1);
  const rest = s.slice(head.length).replace(/^[\s.:;,…]+|…$/g, "").replace(/^\(([^)]*)\)\.?$/, "$1").replace(/^\(([^)]*)\) /, "$1, ");
  return { title: up(head.trim()), say: rest && up(rest) + (/[.!?]$/.test(rest) ? "" : ".") };
}
function shopping(c) {                                 // [what, how much], for the rounds on the Plan page
  const { units, drawers } = planned(c), rows = planParts(c, units, drawers), of = mat => rows.filter(r => r.mat === mat).reduce((a, r) => a + r.qty * (r.g || 0), 0), strip = rows.filter(r => r.length), foam = rows.find(r => r.area);
  const tpu = rows.find(r => r.mat === "tpu"), plate = id => c.print_files.find(f => !f.once && !f.instead && extra(f)?.id === id), base = plate("base"), peg = plate("peg"), silica = c.silica_g ? drawers * c.silica_g / drawersOf(c).length : c.supports && units * c.supports.silica_g_per_layer;
  return [["PLA", grams(of("tray"))], ["PETG", of("petg") && grams(of("petg"))], [tpu && (/TPU \w+/.exec(tpu.name) || ["TPU"])[0], tpu && `${of("tpu").toFixed(1)} g`], ["For each column", base && `${g1(figuresOf(c, base).g)} g more PLA: its base with the toes and a link`], ["For each peg", peg && `${g1(atNozzle(rowsOf(c, peg)[0]).g)} g more PETG`],
    ...(c.buy || []), ["Sponge strip", strip.length && `${(strip.reduce((a, r) => a + r.qty * r.length, 0) / 1000).toFixed(2)} m, 6 × 3 mm, self-adhesive, closed-cell (EPDM or silicone)`], ["Foam sheet", foam && `${Math.ceil(foam.area * foam.qty)} cm², ${foam.thickness} mm, closed-cell`],
    ["Silica gel", silica && `${g1(silica)} g of beads`]].filter(r => r[1]);
}

// ------------------------------------------------------------------ entering, and the scene of each step
function buildEnter(hash) {
  const h = hash || kept(BD.hash); let want = 0;
  if (h) {
    const rest = splitHash(h).rest.replace(/^#?build\/?/, ""), fl = (rest.split("/")[3] || "").split(","), s = fl.find(f => /^s\d+$/.test(f)); want = s ? Math.max(0, +s.slice(1) - 1) : 0; if (fl.includes("plan")) BD.tab = "planner"; else if (fl.includes("files")) BD.tab = "files"; else if (hash) BD.tab = "steps";
    applyCurrentHash("#" + rest, true);
  }
  return buildBuild(want);
}
function buildLeave() { cardHide(); BD.token++; BD.go++; BD.playing = BD.run = false; BD.steps = []; BD.on = BD.want = null; A.spec = null; A.list = []; LOOK.grow = LOOK.floor = null; }
function buildHash() {
  const c = cal, flags = [isOn("split", c) && "split", BD.at && "s" + (BD.at + 1), { planner: "plan", files: "files" }[BD.tab], ...editFlags(c.id)].filter(Boolean).join(",");
  BD.hash = ["build", c.id, $("variant").value, $("layers").value].concat(flags || []).join("/");
  setAddress(withProduct(BD.hash));
}
// The steps for what is chosen. want: the step to open them at; without it, the one they were at: the same print, or as far into putting it together
async function buildBuild(want) {
  const t = ++BD.token, c = cal, variant = c.files[$("variant").value] ? $("variant").value : "insert", own = productAnim(c), layers = layersOf(c), was = BD.steps[BD.at], nth = was ? BD.at - BD.steps.findIndex(s => s.phase === was.phase) : 0;
  cardHide(); BD.go++; BD.playing = BD.run = false; BD.want = want ?? BD.want ?? -1;
  const name = c.capacity ? c.name : PRODUCT.name;
  tint(c.color); grab(name, ""); about();
  $("layers").options[1].text = "Stack of 2"; $("layers").options[2].text = "Stack of 3"; sync(); status("Loading " + name + "…");
  let made; try { made = await (own ? ownAssembly(c, own) : trayAssembly(c, variant, layers)); } catch (err) { if (t === BD.token) loadFailed(err, () => buildBuild()); return; }
  if (t !== BD.token || mode !== "build") return;
  status(""); animSet(...made); BD.variant = variant;
  const steps = BD.steps = [...headSteps(c), ...made[0].steps.map((s, j) => ({ phase: "join", ...told(s.caption), j }))], first = was ? steps.findIndex(s => s.phase === was.phase) : 0, last = was ? steps.reduce((a, s, i) => s.phase === was.phase ? i : a, 0) : 0;
  const same = was ? steps.findIndex((s, i) => s.phase === was.phase && s.title === was.title && (was.phase !== "join" || i === BD.at)) : 0, n = BD.want >= 0 ? BD.want : same >= 0 ? same : Math.min(first + nth, last);
  BD.want = null; grab(name, plural(steps.length, "step")); await buildGo(Math.min(n, steps.length - 1), !n);
  if (t === BD.token) for (const s of steps) if (s.parts) for (const f of s.parts) mesh(f).catch(() => {});      // the other steps' models, ahead
}
// What a step shows: {S, items, box, len: how long it plays, s, high: the height it prints up to, floor}
function sceneOf(S) {
  if (S.j !== undefined) { const e = A.ends[S.j]; return { S, items: A.list, box: A.boxes[S.j], len: e.end - e.start }; }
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
async function buildGo(n, play = true) {               // to a step; play: show it happening
  if (BD.want !== null) { BD.want = Math.max(0, n); return; }      // other steps are on their way: there, once they are here
  const t = ++BD.go, S = BD.steps[n]; if (!S) return;
  cardHide(); BD.at = n; BD.playing = false; buildHash(); buildSays();
  const slow = setTimeout(() => t === BD.go && status(`Loading “${S.title}”…`), 200); let scene;
  try { scene = await sceneOf(S); } catch (err) { if (t === BD.go) { BD.run = false; loadFailed(err, () => buildGo(n, play)); } return; } finally { clearTimeout(slow); }
  if (t !== BD.go || mode !== "build") return;
  status(""); buildStage(scene, play && !calmed.matches);
}
function buildStage(scene, play) {                     // the only place where the picture changes to another step
  const { S, items: list, box, len } = scene, was = BD.on, joins = S.j !== undefined, fresh = !was || !joins || was.items !== list;
  BD.on = scene; BD.t = play ? 0 : len; BD.playing = play; BD.run = BD.run && play; BD.last = 0;
  items = list; LOOK.floor = scene.floor ?? null; buildPose();
  if (fresh) A.hand = false;
  if (joins) animLook(S.j, fresh, !play); else { frameAll(!!was && !A.look, box); A.look = null; }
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
    if (BD.t >= on.len + (BD.run && on.S.j === undefined ? 1.6 : 0)) { if (BD.run && BD.at < BD.steps.length - 1) { buildGo(BD.at + 1); return; } BD.t = on.len; BD.playing = BD.run = false; buildSays(); if (on.S.j !== undefined && !A.hand) animLook(on.S.j, false, true); }
    if (BD.playing) buildKick();
  }
  buildPose(); const d = $("bdots").children[BD.at]; if (d && on.S === BD.steps[BD.at]) d.style.setProperty("--f", Math.min(1, BD.t / on.len));
  draw();
}
$("bnext").onclick = () => { BD.run = false; buildGo(BD.at + 1); };
$("bback").onclick = () => { BD.run = false; buildGo(BD.at - 1); };
$("bplay").onclick = () => {                           // on from here, step after step; or stop
  if (BD.playing) { BD.playing = BD.run = false; buildSays(); return; }
  const on = BD.on, last = BD.at === BD.steps.length - 1; if (!on || calmed.matches) { buildGo(last ? 0 : BD.at + 1); return; }      // without motion: a step at a time
  BD.run = true; if (on.S !== BD.steps[BD.at]) buildGo(BD.at); else if (BD.t < on.len) { BD.playing = true; BD.last = 0; buildKick(); buildSays(); } else buildGo(last ? 0 : BD.at + 1);
};
$("bdots").onclick = e => { const b = e.target.closest("button"); if (b) { BD.run = false; buildGo(+b.dataset.n); } };
addEventListener("keydown", e => {
  if (mode !== "build" || e.ctrlKey || e.metaKey || e.altKey || e.target.closest("input, select, summary, #pcard")) return;      // in a print card they scroll it
  if (e.key === "ArrowRight") $("bnext").click(); else if (e.key === "ArrowLeft") $("bback").click(); else if (e.key === " " && !e.target.closest("button")) $("bplay").click(); else return;
  e.preventDefault();
});

// ------------------------------------------------------------------ the dock and the side panel
function buildSays() {
  const S = BD.steps[BD.at], n = BD.steps.length; if (!S) return;
  const say = Site.units(S.say); $("bname").textContent = Site.units(S.title); $("bnum").textContent = `${BD.at + 1} of ${n}`; if ($("bsay").textContent !== say) $("bsay").textContent = say;
  const state = BD.playing ? "pause" : BD.at === n - 1 && BD.on && BD.on.S === S && BD.t >= BD.on.len ? "restart" : "play"; if ($("bplay").dataset.state !== state) { $("bplay").dataset.state = state; $("bplay").innerHTML = icon(state); $("bplay").title = { pause: "Stop", restart: "From the start", play: "Play on from here (Space)" }[state]; $("bplay").setAttribute("aria-label", { pause: "Stop", restart: "From the start", play: "Play on from here" }[state]); }
  $("bback").disabled = !BD.at; $("bnext").disabled = BD.at === n - 1;
  const dots = $("bdots"); if (dots.childElementCount !== n) dots.innerHTML = BD.steps.map((s, i) => `<button data-n="${i}" title="${esc(s.title)}" aria-label="Step ${i + 1}: ${esc(s.title)}"${i && s.phase !== BD.steps[i - 1].phase ? ' class="part"' : ""}></button>`).join("");
  [...dots.children].forEach((d, i) => { if (i !== BD.at) d.style.setProperty("--f", i < BD.at ? 1 : 0); d.setAttribute("aria-current", i === BD.at ? "step" : "false"); });
  about();
}
function stepList() {                                  // the side panel's Steps page: all of them, the one on screen opened up
  const el = $("steps"), S = BD.steps[BD.at]; if (!S) return;
  CARD.quiet = true; fill(el, Object.entries(PHASES).map(([p, name]) => { const list = BD.steps.map((s, i) => [s, i]).filter(([s]) => s.phase === p); return list.length ? `<section><h3>${name}</h3><ol class="steps">${list.map(([s, i]) =>
    `<li${s === S ? ' aria-current="step"' : i < BD.at ? ' class="done"' : ""}><button class="pickrow" id="bs${i}" data-n="${i}"><span class="num">${i < BD.at ? icon("check") : i + 1}</span><span>${esc(Site.units(s.title))}</span></button>${s === S ? stepMore(s) : ""}</li>`).join("")}</ol></section>` : ""; }).join("")); CARD.quiet = false; cardMarks();
  const row = $("bs" + BD.at), box = $("side"); if (row && box.scrollHeight > box.clientHeight && !sheetOn()) { const y = row.getBoundingClientRect().top - box.getBoundingClientRect().top, under = $("tabs").offsetHeight + 24; if (y < under || y > box.clientHeight - 160) box.scrollTo({ top: box.scrollTop + y - under - 50, behavior: calmed.matches ? "auto" : "smooth" }); }
}
function stepMore(S) {                                 // what the open step needs: amounts, figures, files
  const c = cal;
  if (S.phase === "get") return `<div class="more">${facts(shopping(c), false)}<div class="acts"><button class="btn" data-do="copy">Copy the list</button><button class="btn bare" data-do="plan">Change the ${c.capacity ? "rounds or " : ""}nozzle</button></div>
    <p class="note">Filament as the slicer counts it, without brims and waste.${c.capacity ? " Sponge and foam: add some for the cuts." : ""}</p></div>`;
  return S.phase === "print" ? printMore(S) : "";      // printing.js
}
$("steps").onclick = e => {
  const b = e.target.closest("button"); if (!b) return;
  if (b.dataset.n) { BD.run = false; if (+b.dataset.n !== BD.at) buildGo(+b.dataset.n); if (sheetOn()) sheetTo(0); }
  else if (b.dataset.stl) saveSTL(b.dataset.stl);
  else if (b.dataset.do === "plan") { BD.tab = "planner"; about(); buildHash(); }
  else if (b.dataset.do === "copy") (navigator.clipboard ? navigator.clipboard.writeText([PRODUCT.name + (cal.capacity ? `, ${cal.name}` : ""), ...shopping(cal).map(r => r.join(": "))].join("\n")) : Promise.reject()).then(() => status("List copied", 1600), () => status("Couldn't copy it", 2500));
};
