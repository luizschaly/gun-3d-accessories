"use strict";
// Simulate: recorded pours of the cartridge sorter's physics test, played back on its models.
// config.json "simulation": {pours: [{n: which of the test's, file, cases, right, …}], test: the same figures over the whole test, the pours
// that aren't recorded included, views: {name: {box: [lo, hi], look: [the camera's two angles], faint: [names of parts to look through]}}}. The machine is the calibers' "parts";
// some turn: "spin": [axis] by a track of the recording (degrees), "times" as far. "clear": how see-through one is here.
// The files' format is in products/cartridge-sorter/simulation/record.py.
// Address: #<product>/simulate/<pour>[/<seconds>[/<view or c<case>>[/<caliber>]]]; the time only while paused.
const SIM = { n: -1, run: null, t: 0, playing: false, speed: 1, last: 0, view: "All", follow: -1, only: "", token: 0, tally: "", runs: new Map() };
const simOK = () => !!(cfg && cfg.simulation && cfg.versions);
const simPours = () => cfg.simulation.pours, simViews = () => cfg.simulation.views;
const simCal = id => set.calibers.find(c => c.id === id);
const clock = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

// ------------------------------------------------------------------ reading a pour
function parsePour(buf) {
  const b = new Uint8Array(buf);
  if (text(buf.slice(0, 4)) !== "POUR") throw new Error("not a recorded pour");
  let p = 8 + new DataView(buf).getUint32(4, true);
  const run = parseJSON(buf.slice(8, p));
  const track = (n, scale) => {                       // zigzag differences, as varints
    const out = new Float32Array(n);
    for (let i = 0, v = 0; i < n; i++) { let c = b[p++], x = c & 127; for (let s = 7; c & 128; s += 7) { c = b[p++]; x |= (c & 127) << s; } v += (x >>> 1) ^ -(x & 1); out[i] = v / scale; }
    return out;
  };
  run.tracks = Object.fromEntries(run.tracks.map(k => [k, track(run.frames, 10)]));
  for (const c of run.cases) c.path = [10, 10, 10, 500, 500, 500].map(s => track(run.frames - c.first, s));
  if (p !== b.length) throw new Error("recorded pour: bad length");
  return run;
}
function simRun(n) {
  const f = simPours()[n], key = BASE + f.file;
  if (!SIM.runs.has(key)) { const p = read(f.file).then(gunzip).then(parsePour); p.catch(() => SIM.runs.delete(key)); SIM.runs.set(key, p); }
  return SIM.runs.get(key);
}
// An empty case, base down at the origin: rim, body, the neck if it has one, and the hollow mouth
function caseMesh({ rim, body, length: L, neck }) {
  const R = rim / 2, r = body / 2, m = neck ? neck[0] / 2 : r, wall = .45, top = neck ? [[r, neck[1] - 5], [m, neck[1]]] : [];
  return lathe([[0, 0], [R - .3, 0], [R, .3], [R, 1.2], [r * .92, 1.3], [r * .92, 2], [r, 2.5], ...top, [m, L], [m - wall, L], [m - wall, L * .45], [0, L * .45]], [NOWHERE], 20);
}

// ------------------------------------------------------------------ the scene at a moment
const turned = (axis, deg) => {                       // a turn about an axis, as the shader's matrix (by columns)
  const [x, y, z] = axis, a = deg * Math.PI / 180, c = Math.cos(a), s = Math.sin(a), k = 1 - c;
  return new Float32Array([c + x * x * k, y * x * k + z * s, z * x * k - y * s, x * y * k - z * s, c + y * y * k, z * y * k + x * s, x * z * k + y * s, y * z * k - x * s, c + z * z * k]);
};
// The machine's parts in the variant shown (its crank, or its motor), a mesh for each caliber's case, and a case with its head at a point, along
// a direction. Live.js draws with them too.
const machineParts = () => set.calibers[0].parts.filter(p => !p.variants || p.variants.includes($("variant").value));
const machineItems = (parts, meshes) => parts.map((p, i) => ({ m: { ...meshes[i] }, off: p.at, col: hex(p.color), name: p.name, alpha: p.clear ?? 1, part: p }));
const caseShapes = () => SIM.shapes = SIM.shapes || new Map(set.calibers.map(c => [c.id, caseMesh(c.case)]));
const caseItem = (id, length) => { const c = simCal(id); return { m: { ...caseShapes().get(id) }, off: NOWHERE, col: hex(c.color).map(v => v * .8 + .2), name: c.name, length, stretch: length / c.case.length }; };
function caseAt(it, at, dir) {
  const d = norm(dir), u = norm(cross(d, Math.abs(d[2]) < .9 ? [0, 0, 1] : [1, 0, 0])), w = cross(d, u), s = it.stretch;
  it.off = at; it.m.rot = new Float32Array([...u, ...w, d[0] * s, d[1] * s, d[2] * s]); it.mid = add(at, d.map(v => v * it.length / 2));
}
// The hologram (LOOK.holo): what stands still is drawn as light, and so is the cup, in white, for the cases ride inside it; the rest of what moves stays solid
const HOLO = [.36, .86, .92], holoTone = c => { const s = Math.max(...c) - Math.min(...c); return s > .16 ? c.map(v => Math.min(1, .25 + v * 1.05)) : HOLO; };      // a caliber's part keeps its colour
const holoOf = it => !LOOK.holo ? 0 : !it.part.spin ? .8 : it.name === "Cup" ? 1 : 0;
function fadeParts(machine, view) {                   // a view looks through what stands in its way -> still fading
  const { faint = [] } = simViews()[view], pace = calmed.matches ? 1 : .16; let fades = false;
  for (const it of machine) {
    const h = holoOf(it), d = (h ? h * (faint.includes(it.name) ? .3 : 1) : faint.includes(it.name) ? .07 : LOOK.holo ? 1 : it.part.clear ?? 1) - it.alpha; it.own ||= it.col; it.holo = h > 0; it.col = !h ? it.own : it.part.spin ? [.93, .97, .96] : holoTone(it.own);
    fades ||= Math.abs(d) > .01; it.alpha += Math.abs(d) > .01 ? d * pace : d;
  }
  return fades;
}
function simApply() {
  const { run, t } = SIM, f = Math.min(run.frames - 1, t * run.fps), k = Math.floor(f), a = f - k, at = (v, i) => v[i] + ((v[i + 1] ?? v[i]) - v[i]) * a;
  for (const it of SIM.machine) { const p = it.part; if (p.spin) it.m.rot = turned(p.spin, at(run.tracks[p.track], k) * (p.times ?? 1)); }
  run.cases.forEach((c, n) => {
    const it = SIM.cases[n], i = k - c.first;
    it.alpha = i < 0 ? 0 : SIM.only && SIM.only !== c.id && SIM.follow !== n ? .1 : 1;
    if (i < 0) return;
    const p = c.path.map(v => at(v, i)); caseAt(it, p.slice(0, 3), p.slice(3));
    it.glow = SIM.follow === n ? .35 : 0;
  });
  const seen = SIM.cases[SIM.follow];
  if (seen && seen.mid) camFollow(simNear(seen.mid));
}
// Where the camera looks for a case at p: it stays at the machine when one is flicked out of it
function simNear(p) { const [lo, hi] = simViews().All.box; return p.map((v, i) => Math.max(lo[i] + 30, Math.min(hi[i] - 30, v))); }
function simFrame(ts) {
  if (mode !== "simulate" || !SIM.run) return;
  if (SIM.playing) {
    SIM.t += Math.min(.1, SIM.last ? (ts - SIM.last) / 1000 : 0) * SIM.speed; SIM.last = ts;
    if (SIM.t >= simEnd()) { SIM.t = simEnd(); simPlay(false); }
  }
  const fades = fadeParts(SIM.machine, SIM.view);
  if (SIM.playing || fades || move && SIM.follow >= 0) tick(simFrame);
  simApply(); simBar(); draw();
}
const simEnd = () => (SIM.run.frames - 1) / SIM.run.fps;
const simKick = () => tick(simFrame);
function simPlay(on) {
  if (on && SIM.run && SIM.t >= simEnd()) SIM.t = 0;
  SIM.playing = on; SIM.last = 0;
  if (mode === "simulate") simHash();
  simKick();
}
function simSeek(t) { SIM.t = Math.max(0, Math.min(simEnd(), t)); SIM.last = 0; simKick(); }

// ------------------------------------------------------------------ entering, and choosing a pour
async function simEnter(hash, kept) {
  $("bins").replaceChildren(...set.calibers.map(c => {
    const b = calButton(c, "", () => simOnly(c.id), true); b.style.setProperty("--own", c.color); b.insertAdjacentHTML("beforeend", '<i class="pips"></i>'); return b;
  }));
  const [, n, t, look, only] = decodeURIComponent((hash || "").replace(/^#/, "")).split("/");
  if (!hash && kept && SIM.variant !== $("variant").value) return simVariant();
  if (!hash && kept) { simPanel(); simTally(true); simBar(); simPlay(false); return; }
  SIM.only = set.calibers.some(c => c.id === only) ? only : ""; SIM.follow = -1; SIM.view = "All";
  const asked = simPours().findIndex(p => p.n === parseInt(n)), usual = simPours().findIndex(p => p.stuck < 3);      // without a number: the first pour that didn't jam
  await simPour(Math.max(0, asked < 0 ? usual : asked), { t: t && !isNaN(t) ? +t : undefined, look });
}
async function simVariant() { const on = SIM.playing; await simPour(SIM.n, { t: SIM.t }); if (on && SIM.run) simPlay(true); }      // the other drive, at the same moment
async function simPour(n, { t, look } = {}) {
  const token = ++SIM.token, parts = machineParts(), again = SIM.run && items.length && SIM.follow < 0;      // the camera stays, unless it was with a case
  SIM.n = n; SIM.variant = $("variant").value; SIM.playing = false; SIM.follow = -1; simPanel(); simHash();
  status("Loading pour " + simPours()[n].n + "…");
  let run, meshes;
  try { [run, meshes] = await Promise.all([simRun(n), Promise.all(parts.map(p => mesh(p.file, p)))]); }
  catch (err) { if (token === SIM.token) loadFailed(err, () => simPour(n, { t, look })); return; }
  if (token !== SIM.token || mode !== "simulate") return;
  status("");
  const machine = machineItems(parts, meshes);
  SIM.run = run; SIM.machine = machine;
  SIM.cases = run.cases.map(c => caseItem(c.id, c.length));
  items = [...SIM.cases, ...machine];
  $("simpos").max = simEnd();
  $("simticks").innerHTML = run.cases.filter(c => c.at).map(c => `<i class="${simRight(c) ? "" : "stray"}" style="--at:${c.at / simEnd()};--own:${simCal(c.id).color}"></i>`).join("");
  const still = calmed.matches || t !== undefined;    // asked for less motion, or a link to a moment: wait for Play
  SIM.t = t ?? (calmed.matches ? 14 : 0); SIM.t = Math.max(0, Math.min(simEnd(), SIM.t));
  simPanel(); simTally(true); simApply(); simBar();
  const c = /^c(\d+)$/.exec(look || "");
  if (c && run.cases[c[1]]) { frameAll(false, simViews().All.box); simFollow(+c[1]); } else if (look || !again) simLook(Object.keys(simViews()).find(v => v.toLowerCase() === look) || SIM.view, false);
  simPlay(!still);
}
const simRight = c => c.bin === c.id;                 // bin: a caliber's box, "again": the one for another go, "lost": beside them; none: still in the machine
function simHash() {
  const look = SIM.follow >= 0 ? "c" + SIM.follow : SIM.view.toLowerCase(), at = ["simulate", simPours()[SIM.n].n];
  if (!SIM.playing && SIM.run || look !== "all" || SIM.only) at.push(SIM.playing || !SIM.run ? "" : SIM.t.toFixed(1), look, SIM.only);
  setAddress(withProduct(at.join("/").replace(/\/+$/, "")));
}

// ------------------------------------------------------------------ looking at it
function simLook(view, keep = true) {                 // the camera on a part of the machine
  SIM.view = simViews()[view] ? view : "All"; SIM.follow = -1; const { box, look } = simViews()[SIM.view];
  frameAll(keep, box, 700, look); simMarks(); simHash(); simKick();
}
function simFollow(n) {                               // the camera goes along with one case
  const it = SIM.cases[n]; if (!it) return;
  SIM.follow = n; simApply();
  if (it.mid) { const d = 110 / LENS; moveTo({ target: simNear(it.mid), dist: d }, false, 700); }
  simMarks(); simHash(); simKick();
}
function simOnly(id) { SIM.only = SIM.only === id ? "" : id; simMarks(); simHash(); simKick(); }
function simClick(e) {                                // the case nearest to the click, within a finger's width
  const best = SIM.run ? caseUnder(e, SIM.cases) : -1; if (best >= 0) simFollow(best);
  return best >= 0;
}
function caseUnder(e, cases) {
  const c = canvas.getBoundingClientRect(), x = e.clientX - c.left, y = e.clientY - c.top; let best = -1, near = e.pointerType === "mouse" ? 14 : 24;
  cases.forEach((it, n) => { if (it.alpha < .5) return; const s = toScreen(it.mid), d = s ? Math.hypot(s[0] - x, s[1] - y) : Infinity; if (d < near) { near = d; best = n; } });
  return best;
}

// ------------------------------------------------------------------ the boxes' count, the time line and the panel
function simTally(force) {                            // what has landed so far; redrawn only when that changes
  const landed = SIM.run ? SIM.run.cases.filter(c => c.at && c.at <= SIM.t) : [], key = landed.length + "/" + SIM.n;
  if (!force && SIM.tally === key) return;
  SIM.tally = key;
  const { n, cases: total } = simPours()[SIM.n], of = total / set.calibers.length, right = landed.filter(simRight).length, again = landed.filter(c => c.bin === "again").length;
  [...$("bins").children].forEach((b, k) => {
    const c = set.calibers[k], here = landed.filter(x => x.bin === c.id), own = here.filter(simRight).length, strays = here.filter(x => !simRight(x));
    b.querySelector(".pips").innerHTML = Array.from({ length: of }, (_, i) => `<i class="${i < own ? "in" : ""}"></i>`).join("") + strays.map(x => `<i class="in stray" style="--own:${simCal(x.id).color}"></i>`).join("");
    const label = `${c.name}: ${own} of ${of} in the box${strays.length ? ", " + plural(strays.length, "stray") : ""}. Show only these`;
    b.title = label; b.setAttribute("aria-label", label);
  });
  if ($("simfigs")) $("simfigs").innerHTML = facts([["Sorted right", String(right)], ["To pour in once more", String(again)], ["In a wrong place", String(landed.length - right - again)], ["Still in it", String(total - landed.length)]], false);
  grab(`Pour ${n} of ${cfg.simulation.test.pours}`, `${right} of ${total} sorted`);
}
function simBar() {
  if (!SIM.run) return;
  simTally();
  const state = SIM.playing ? "pause" : SIM.t >= simEnd() ? "restart" : "play", b = $("simplay"), r = $("simpos");
  r.value = SIM.t; r.style.setProperty("--f", SIM.t / simEnd()); r.setAttribute("aria-valuetext", clock(SIM.t));
  $("simtime").textContent = `${clock(SIM.t)} of ${clock(simEnd())}`;
  if (b.dataset.state !== state) { b.dataset.state = state; b.innerHTML = icon(state); b.title = { pause: "Pause (Space)", restart: "Play again", play: "Play (Space)" }[state]; b.setAttribute("aria-label", { pause: "Pause", restart: "Play again", play: "Play" }[state]); }
}
function simMarks() {                                 // what is chosen, in the panel and among the boxes
  for (const b of $("bins").children) press(b, b.dataset.id === SIM.only);
  for (const b of document.querySelectorAll("#sim [data-look]")) press(b, SIM.follow < 0 && b.dataset.look === SIM.view);
  for (const b of document.querySelectorAll("#sim [data-case]")) b.setAttribute("aria-current", +b.dataset.case === SIM.follow);
  tint(SIM.follow >= 0 ? simCal(SIM.run.cases[SIM.follow].id).color : SIM.only ? simCal(SIM.only).color : "#8A948F"); glide();
}
function simPanel() {
  const pours = simPours(), P = pours[SIM.n], all = cfg.simulation.test, run = SIM.run && SIM.runs.has(BASE + P.file) ? SIM.run : null, first = pours.filter((p, i) => p.n === i + 1).length;
  $("simname").textContent = `Pour ${P.n} of ${all.pours}`;
  const wrong = run ? run.misses.map(m => `<button class="miss" data-case="${m.case}" data-at="${m.at}"><b>${esc(simCal(run.cases[m.case].id).name)}</b><span class="soft num">${clock(m.at)}</span><small>${esc(m.why)}</small></button>`).join("") : "";
  fill($("sim"), `<p class="soft">${P.cases} empty cases, ${P.cases / set.calibers.length} of each</p><div id="simfigs"></div>
    <div class="seg" role="group" aria-label="Look at">${Object.keys(simViews()).map(v => `<button data-look="${v}">${v}</button>`).join("")}</div>
    <div>${wrong ? `<h3>What went wrong</h3>${wrong}` : run ? '<h3>What went wrong</h3><p class="note">Nothing: every case reached its own box.</p>' : ""}</div>
    <div class="stack"><h3>All ${all.pours} pours: ${all.right} of ${all.cases} right</h3><p class="note">Recorded are the first ${first} pours, and every later one in which a case didn’t reach its own box.</p>
    <div class="pours">${pours.map((p, i) => `<button data-pour="${i}" aria-current="${i === SIM.n}" aria-label="Pour ${p.n}: ${p.right} of ${p.cases} right"><b>${p.right}</b><small>Pour ${p.n}</small></button>`).join("")}</div>
    <p class="note">This is a physics test: nobody has built the machine yet. The test’s cases are solid and clean, so they can’t nest or be dented, and friction is a guess. When the crank sticks, the test turns it back half a turn and goes on, as a hand would: ${all.backs} times in ${all.pours} pours.</p></div>`);
  simTally(true); simMarks();
}
$("sim").onclick = e => {
  const b = e.target.closest("button"); if (!b) return;
  if (b.dataset.look) simLook(b.dataset.look, false);
  else if (b.dataset.pour) simPour(+b.dataset.pour);
  else if (b.dataset.case) { simSeek(+b.dataset.at - 3); simFollow(+b.dataset.case); if (sheetOn()) sheetTo(0); simPlay(!calmed.matches); }
};
$("simplay").onclick = () => SIM.run && simPlay(!SIM.playing);
$("simnext").onclick = () => simPour((SIM.n + 1) % simPours().length);
$("simspeed").onclick = () => { SIM.speed = { 1: 2, 2: 4, 4: .5, .5: 1 }[SIM.speed]; const b = $("simspeed"); b.textContent = (SIM.speed === .5 ? "½" : SIM.speed) + "×"; b.setAttribute("aria-label", "Speed " + b.textContent); };
$("simpos").oninput = () => { if (SIM.run) simSeek(+$("simpos").value); };
$("simpos").onchange = () => { if (SIM.run && !SIM.playing) simHash(); };
addEventListener("keydown", e => {
  if (mode !== "simulate" || !SIM.run || e.target.closest("input, select, button, summary")) return;
  if (e.key === " ") { e.preventDefault(); simPlay(!SIM.playing); } else if (e.key === "Escape" && SIM.follow >= 0) simLook("All");
});
