"use strict";
// Simulate: recorded pours of the cartridge sorter's physics test, played back on its models.
// config.json "simulation": {pours: [{n: which of the test's, file, cases, right, …}], test: the same figures over the whole test, the pours
// that aren't recorded included, views: {name: {box: [lo, hi], look: [the camera's two angles], faint: [names of parts to look through]}}}. The machine is the calibers' "parts";
// some turn: "spin": [axis] by a track of the recording (degrees), "times" as far.
// The files' format is in products/cartridge-sorter/simulation/record.py.
// Address: #<product>/simulate/<pour>[/<seconds>[/<view or c<case>>[/<caliber>]]]; the time only while paused.
const SIM = { n: -1, run: null, t: 0, playing: false, speed: 1, last: 0, view: "All", follow: -1, only: "", token: 0, tally: "", runs: new Map() };
const simOK = () => !!(cfg && cfg.simulation && cfg.versions);
const simPours = () => cfg.simulation.pours, simViews = () => cfg.simulation.views;
const simCal = id => set.calibers.find(c => c.id === id), simParts = () => partsOf(set.calibers[0], $("variant").value);      // the machine's, in the variant shown: its crank, or its motor
const simCase = (id, length) => caseItem((SIM.shapes ||= caseShapes(set.calibers)).get(id), length);      // live.js draws with both too
const clock = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

// ------------------------------------------------------------------ a pour
function simRun(n) {
  const f = simPours()[n], key = BASE + f.file;
  if (!SIM.runs.has(key)) { const p = read(f.file).then(gunzip).then(parsePour); p.catch(() => SIM.runs.delete(key)); SIM.runs.set(key, p); }
  return SIM.runs.get(key);
}
// What the cases of a pour touched, recorded beside it (record.py says how); fetched only when Friction asks for it: run.rubs = {mu, touched, rows: a frame's (touchRows(), live.js)}
function parseRubs(buf) {
  const b = new Uint8Array(buf); if (text(buf.slice(0, 4)) !== "RUBS") throw new Error("not what a pour touched"); let p = 8 + new DataView(buf).getUint32(4, true); const R = parseJSON(buf.slice(8, p)), many = R.touched.length + R.cases, old = new Map();
  const track = n => { const out = new Int32Array(n); for (let i = 0; i < n; i++) { let c = b[p++], x = c & 127; for (let s = 7; c & 128; s += 7) { c = b[p++]; x |= (c & 127) << s; } out[i] = (x >>> 1) ^ -(x & 1); } return out; };
  const each = track(R.frames), all = each.reduce((a, v) => a + v, 0), [keys, ...at] = Array.from({ length: 5 }, () => track(all)); if (p !== b.length) throw new Error("what a pour touched: bad length");
  let k = 0; R.at = Array.from(each, n => { const out = new Float32Array(6 * n), nth = new Map(), now = new Map(); let key = 0;
    for (let i = 0; i < n; i++, k++) { key += keys[k]; const m = nth.get(key) || 0; nth.set(key, m + 1); const id = key + "/" + m, was = old.get(id), v = at.map((t, a) => t[k] + (was ? was[a] : 0)); now.set(id, v); out.set([v[0] / 2, v[1] / 2, v[2] / 2, 1e-4 * 2 ** (v[3] / 16), Math.floor(key / many), key % many], 6 * i); }
    old.clear(); for (const [id, v] of now) old.set(id, v); return out; });
  return R;
}
function simTouch() {                                  // at the moment shown: what touched in the 1/25 s up to it, and how hard, over the last three of those
  const run = SIM.run; if (!run) return null; const R = run.rubs;
  if (!R) { if (run.asked) return null; run.asked = true; read(simPours()[SIM.n].file.replace(".pour.", ".rubs.")).then(gunzip).then(parseRubs).then(got => { if (got.frames !== run.frames || got.cases !== run.cases.length) throw new Error("it is another pour's"); run.rubs = got; simKick(); }).catch(err => { console.warn(err); run.asked = "failed"; if (SIM.run === run && mode === "simulate") status("What the cases touch didn’t load", 4000); }); return null; }
  const f = Math.min(run.frames - 1, Math.ceil(SIM.t * run.fps - 1e-6)), of = i => i < 0 ? [] : touchRows(R.at[i], R.touched), rows = of(f), sums = new Map(); for (const list of [rows, of(f - 1), of(f - 2)]) for (const { key, n } of list) sums.set(key, (sums.get(key) || 0) + n / 3);
  return { rows, sums, mu: R.mu };
}
const simTurning = () => { const run = SIM.run; if (!run) return false; const v = run.tracks.turn, k = Math.min(run.frames - 2, Math.floor(SIM.t * run.fps)); return Math.abs(v[k + 1] - v[k]) > .05; };      // whether the crank turns at this moment
// ------------------------------------------------------------------ the scene at a moment
// The hologram (LOOK.holo): what stands still is drawn as clear glass with its edges, and so is the cup, for the cases ride inside it; the rest of what moves stays solid
const HOLO = [.62, .78, .92], holoTone = c => Math.max(...c) - Math.min(...c) > .16 ? c.map((v, k) => HOLO[k] * .45 + v * .6) : HOLO;      // a caliber's part keeps a tint of its colour
const holoOf = it => !LOOK.holo ? 0 : !it.part.spin || it.name === "Cup" ? 1 : 0;
function fadeParts(machine, view) {                   // a view looks through what stands in its way -> still fading
  const { faint = [] } = simViews()[view], pace = calmed.matches ? 1 : .16; let fades = false;
  for (const it of machine) {
    const h = holoOf(it), d = (h ? h * (faint.includes(it.name) ? .3 : 1) : faint.includes(it.name) ? .07 : 1) - it.alpha; it.own ||= it.col; it.holo = h > 0; it.col = !h ? it.own : holoTone(it.own);
    fades ||= Math.abs(d) > .01; it.alpha += Math.abs(d) > .01 ? d * pace : d;
  }
  return fades;
}
function simApply() {
  const { run, t } = SIM; pourAt(run, t, SIM.machine, SIM.cases);
  run.cases.forEach((c, n) => { const it = SIM.cases[n]; if (it.alpha) { if (SIM.only && SIM.only !== c.id && SIM.follow !== n) it.alpha = .1; it.glow = SIM.follow === n ? .35 : 0; } });
  const seen = SIM.cases[SIM.follow];
  if (seen && seen.mid) camFollow(simNear(seen.mid));
}
// Where the camera looks for a case at p: it stays at the machine when one is flicked out of it
function simNear(p) { const [lo, hi] = simViews().All.box; return p.map((v, i) => Math.max(lo[i] + 30, Math.min(hi[i] - 30, v))); }
function simFrame(ts) {
  if (mode !== "simulate") return; if (!SIM.run) { if (move) tick(simFrame); draw(); return; }
  if (SIM.playing) {
    SIM.t += Math.min(.1, SIM.last ? (ts - SIM.last) / 1000 : 0) * SIM.speed; SIM.last = ts;
    if (SIM.t >= simEnd()) { SIM.t = simEnd(); simPlay(false); $("bsaid").textContent = `Pour ${simPours()[SIM.n].n}: ${simCount()}`; }
  }
  const fades = fadeParts(SIM.machine, SIM.view);
  if (SIM.playing || fades || move && SIM.follow >= 0) tick(simFrame);
  simApply(); simBar(); draw();
}
const simEnd = () => (SIM.run.frames - 1) / SIM.run.fps;
const simKick = () => tick(simFrame);
function simPlay(on) {
  if (!SIM.run) on = false; if (on) $("bsaid").textContent = ""; if (on && SIM.t >= simEnd()) SIM.t = 0;
  SIM.playing = on; SIM.last = 0;
  if (mode === "simulate") simHash();
  simKick();
}
function simSeek(t) { if (!SIM.run) return; SIM.t = Math.max(0, Math.min(simEnd(), t)); SIM.last = 0; simKick(); }

// ------------------------------------------------------------------ entering, and choosing a pour
async function simEnter(hash, kept) {
  $("bins").replaceChildren(...set.calibers.map(c => {
    const b = calButton(c, "", () => simOnly(c.id), true); b.style.setProperty("--own", c.color); b.insertAdjacentHTML("beforeend", '<i class="pips"></i>'); return b;
  }));
  const [, n, t, look, only] = Pieces.apartFrom(hash);
  if (!hash && kept && SIM.variant !== $("variant").value) return simVariant();
  if (!hash && kept && !SIM.run) return simPour(SIM.n, { t: SIM.t });      // left before it was there
  if (!hash && kept) { simPanel(); simPlay(false); return; }
  SIM.only = set.calibers.some(c => c.id === only) ? only : ""; SIM.follow = -1; SIM.view = "All";
  const asked = simPours().findIndex(p => p.n === parseInt(n)), usual = simPours().findIndex(p => p.stuck < 3);      // without a number: the first pour that didn't jam
  await simPour(Math.max(0, asked < 0 ? usual : asked), { t: t && !isNaN(t) ? +t : undefined, look });
}
async function simVariant() { const on = SIM.playing || !SIM.run && !calmed.matches; await simPour(SIM.n, { t: SIM.t }); if (on && SIM.run) simPlay(true); }      // the other drive, at the same moment
async function simPour(n, { t, look } = {}) {
  const token = ++SIM.token, parts = simParts(), again = cam.box && items.length && SIM.follow < 0;      // the camera stays, unless it was with a case
  if (SIM.variant !== $("variant").value) SIM.machine = []; Object.assign(SIM, { n, variant: $("variant").value, playing: false, follow: -1, run: null, cases: [], t: t ?? 0 }); items = SIM.machine || []; $("simticks").innerHTML = ""; $("bsaid").textContent = ""; simPanel(); simHash(); redraw();      // nothing of the pour before
  status("Loading pour " + simPours()[n].n + "…");
  let run, meshes;
  try { [run, meshes] = await Promise.all([simRun(n), Promise.all(parts.map(p => mesh(p.file, p)))]); }
  catch (err) { if (token === SIM.token && mode === "simulate") $("ssay").textContent = "It didn’t load.", loadFailed(err, () => simPour(n, { t, look })); return; }
  if (token !== SIM.token || mode !== "simulate") return;
  status("");
  const machine = machineItems(parts, meshes);
  SIM.run = run; SIM.machine = machine;
  SIM.cases = run.cases.map(c => simCase(c.id, c.length));
  items = [...SIM.cases, ...machine];
  $("simpos").max = simEnd();
  $("simticks").innerHTML = run.cases.filter(c => c.at).map(c => `<i class="${simRight(c) ? "" : "stray"}" style="--at:${c.at / simEnd()};--own:${simCal(c.id).color}"></i>`).join("");
  const still = calmed.matches || t !== undefined;    // asked for less motion, or a link to a moment: wait for Play
  SIM.t = t ?? (calmed.matches ? 14 : 0); SIM.t = Math.max(0, Math.min(simEnd(), SIM.t));
  simPanel(); simApply(); Pieces.settle();
  const c = /^c(\d+)$/.exec(look || "");
  if (c && run.cases[c[1]]) { frameAll(false, simViews().All.box); simFollow(+c[1]); } else if (look || !again) simLook(Object.keys(simViews()).find(v => v.toLowerCase() === look) || SIM.view, false);
  simPlay(!still);
}
const simRight = c => c.bin === c.id;                 // bin: a caliber's box, "again": the one for another go, "lost": beside them; none: still in the machine
function simHash() {
  const look = SIM.follow >= 0 ? "c" + SIM.follow : SIM.view.toLowerCase(), at = ["simulate", simPours()[SIM.n].n];
  if (!SIM.playing && SIM.run || look !== "all" || SIM.only) at.push(SIM.playing || !SIM.run ? "" : SIM.t.toFixed(1), look, SIM.only);
  setAddress(withProduct([at.join("/").replace(/\/+$/, ""), Pieces.flags().join()].filter(Boolean).join("/")));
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

// ------------------------------------------------------------------ the boxes' count, the time line and the card
const simLanded = () => SIM.run ? SIM.run.cases.filter(c => c.at && (c.at <= SIM.t || SIM.t >= simEnd())) : [];      // the last one lands with the last picture
function simCount() { const landed = simLanded(), right = landed.filter(simRight).length, other = landed.length - right; return `${right} of ${SIM.run.cases.length} sorted${other ? `, ${other} elsewhere` : ""}.`; }
function simTally(force) {                            // what has landed so far; redrawn only when that changes
  const landed = simLanded(), key = `${landed.length}/${SIM.n}/${!!SIM.run && SIM.t >= simEnd()}`;
  if (!force && SIM.tally === key) return;
  SIM.tally = key;
  const of = simPours()[SIM.n].cases / set.calibers.length;
  [...$("bins").children].forEach((b, k) => {
    const c = set.calibers[k], here = landed.filter(x => x.bin === c.id), own = here.filter(simRight).length, strays = here.filter(x => !simRight(x));
    b.querySelector(".pips").innerHTML = Array.from({ length: of }, (_, i) => `<i class="${i < own ? "in" : ""}"></i>`).join("") + strays.map(x => `<i class="in stray" style="--own:${simCal(x.id).color}"></i>`).join("");
    const label = `${c.name}: ${own} of ${of} in the box${strays.length ? ", " + plural(strays.length, "stray") : ""}. Show only these`;
    b.title = label; b.setAttribute("aria-label", label);
  });
  simSay(); if (Card.at === "wrong") wrongFace();
}
const simSay = () => { $("ssay").textContent = !SIM.run ? "Loading…" : simCount() + (SIM.follow >= 0 ? ` Following a ${simCal(SIM.run.cases[SIM.follow].id).name} case.` : ""); };
function simBar() {
  $("simplay").disabled = $("simpos").disabled = !SIM.run; if (!SIM.run) { $("simtime").textContent = ""; $("simpos").value = 0; $("simpos").style.setProperty("--f", 0); return; }
  simTally();
  const state = SIM.playing ? "pause" : SIM.t >= simEnd() ? "restart" : "play", b = $("simplay"), r = $("simpos");
  r.value = SIM.t; r.style.setProperty("--f", SIM.t / simEnd()); r.setAttribute("aria-valuetext", clock(SIM.t));
  $("simtime").textContent = `${clock(SIM.t)} of ${clock(simEnd())}`;
  if (b.dataset.state !== state) { b.dataset.state = state; b.innerHTML = icon(state) + { pause: "Pause", restart: "Play again", play: "Play" }[state]; b.title = state === "restart" ? "" : "Space"; }
}
function simMarks() {                                 // what is chosen, on the card and among the boxes
  for (const b of $("bins").children) press(b, b.dataset.id === SIM.only);
  if (Card.at === "closer") viewsFace(); $("slet").hidden = SIM.follow < 0; simSay();
  for (const b of $("simwrong").querySelectorAll("[data-case]")) b.setAttribute("aria-current", +b.dataset.case === SIM.follow);
  tint(SIM.follow >= 0 ? simCal(SIM.run.cases[SIM.follow].id).color : SIM.only ? simCal(SIM.only).color : "#8A948F"); glide();
}
function simPanel() {                                  // the card, for the pour chosen; its recording may still be on its way (SIM.run: none)
  $("simname").textContent = `Pour ${simPours()[SIM.n].n} of ${cfg.simulation.test.pours}`;
  simTally(true); simMarks(); simBar(); simFace();
}
function simFace() { ({ wrong: wrongFace, pours: poursFace, closer: viewsFace })[Card.at]?.(); }
document.addEventListener("face", () => { if (mode === "simulate" && SIM.n >= 0 && cfg) simFace(); else if (mode === "live" && cfg) liveFace(); });
function wrongFace() {                                 // the face "wrong": the count so far, and every miss of this pour, with the moment of it
  const run = SIM.run; if (!run) { fill($("simwrong"), '<p class="soft">Loading…</p>'); return; }
  const landed = simLanded(), total = run.cases.length, right = landed.filter(simRight).length, again = landed.filter(c => c.bin === "again").length, left = total - landed.length, still = `${left} ${left === 1 ? "case is" : "cases are"} still in the machine.`;
  fill($("simwrong"), (run.misses.length ? `<div>${run.misses.map((m, i) => `<button class="miss" id="sm${i}" data-case="${m.case}" data-at="${m.at}" title="Follow it"><b>${esc(simCal(run.cases[m.case].id).name)}</b><span class="soft num">${clock(m.at)}</span><small>${esc(m.why)}</small></button>`).join("")}</div>`
    : `<p>${!left && right === total ? "Nothing: every case reached its own box." : SIM.t < simEnd() ? `So far nothing: ${still}` : still[0].toUpperCase() + still.slice(1)}</p>`)
    + `<div>${facts([["Sorted right", String(right)], ["To pour in once more", String(again)], ["In a wrong place", String(landed.length - right - again)], ["Still in it", String(left)]], false)}</div>`); simMarks();
}
function poursFace() {                                 // the face "pours": all there are, how good the test says it is, and what that is worth
  const pours = simPours(), P = pours[SIM.n], all = cfg.simulation.test, first = pours.filter((p, i) => p.n === i + 1).length;
  fill($("simpours"), `<p class="lead">${all.right} of ${all.cases} cases right, in ${all.pours} pours of ${P.cases}: ${P.cases / set.calibers.length} empty ones of each caliber.</p>
    <div class="pours">${pours.map((p, i) => `<button id="sp${i}" data-pour="${i}" aria-current="${i === SIM.n}" aria-label="Pour ${p.n}: ${p.right} of ${p.cases} right"><b>${p.right}</b><small>Pour ${p.n}</small></button>`).join("")}</div>
    <p class="note">Recorded are the first ${first} pours, and every later one in which a case didn’t reach its own box.</p>
    <p class="note">This is a physics test: nobody has built the machine yet. The test’s cases are solid and clean, so they can’t nest or be dented, and friction is a guess. When the crank sticks, the test turns it back half a turn and goes on, as a hand would: ${all.backs} times in ${all.pours} pours.</p>`);
}
function viewsFace() { const on = mode === "live" ? LV.view : SIM.follow < 0 && SIM.view; refresh("views", Object.keys(simViews()).map(v => `<button id="look-at-${v}" data-look="${v}">${v}</button>`).join("")); for (const b of $("views").children) press(b, b.dataset.look === on); glide(); }      // the face "closer", the sorter's Try it's too
$("views").onclick = e => { const b = e.target.closest("button"); if (b) (mode === "live" ? liveLook : simLook)(b.dataset.look, false); };
$("simwrong").onclick = e => { const b = e.target.closest("button"); if (!b) return; simSeek(+b.dataset.at - 3); simFollow(+b.dataset.case); simPlay(!calmed.matches); };
$("simpours").onclick = e => { const b = e.target.closest("button"); if (b) simPour(+b.dataset.pour); };
const simLet = () => { if (mode !== "simulate" || SIM.follow < 0) return false; simLook("All"); return true; };      // of the case that is followed
Card.holds(simLet); $("slet").onclick = () => { simLet(); $("simname").focus({ preventScroll: true }); };
$("simplay").onclick = () => SIM.run && simPlay(!SIM.playing);
$("simnext").onclick = () => simPour((SIM.n + 1) % simPours().length);
$("simspeed").onclick = () => { SIM.speed = { 1: 2, 2: 4, 4: .5, .5: 1 }[SIM.speed]; const b = $("simspeed"); b.textContent = (SIM.speed === .5 ? "½" : SIM.speed) + "×"; b.setAttribute("aria-label", "Speed " + b.textContent); };
$("simpos").oninput = () => { if (SIM.run) simSeek(+$("simpos").value); };
$("simpos").onchange = () => { if (SIM.run && !SIM.playing) simHash(); };
addEventListener("keydown", e => {
  if (mode !== "simulate" || !SIM.run || e.target.closest("input, select, button, summary")) return;
  if (e.key === " ") { e.preventDefault(); simPlay(!SIM.playing); }
});
