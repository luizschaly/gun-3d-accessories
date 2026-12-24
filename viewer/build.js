"use strict";
// Build it: from the shopping list to the finished box or stack, step by step. What to buy; each print, in the pose it prints in,
// growing from the bed; cutting the foam; then how it goes together (anim.js).
// Address: #<product>/build/<caliber>/<variant>/<layers>/<flags>, as the Editor's, with "s<n>" (the step) and "plan" (the side panel's Plan page).
const BD = { steps: [], at: 0, t: 0, want: 0, playing: false, run: false, raf: 0, last: 0, token: 0, go: 0, tab: "steps", box: null, hash: "" };      // t: seconds into the step; run: go on to the next one by itself
const buildOK = () => !!(cfg && !cfg.simulation && set && set.calibers.some(c => c.print_files));
const PHASES = { get: "Get", print: "Print", join: "Put it together" }, BED_T = 1.6;

// ------------------------------------------------------------------ the steps
// A print file (3MF) by its name after "print-": the parts on it, by their files' names, and the rows of the slicer's figures that are for it.
// drawn: the part as it sits in the box is another file, and its changes (edit.js) are made to that one
const PRINTS = {
  sleeve: { parts: ["sleeve"], rows: /^sleeve$/i }, drawer: { parts: ["drawer"], rows: /^drawer$/i }, "drawer-foam": { parts: ["drawer-foam"], rows: /^foam drawer$/i }, "hole-deck": { parts: ["hole-deck"], rows: /^hole deck$/i },
  front: { parts: ["sealing-front"], rows: /^sealing front$/i, drawn: /_assembly\/[^/]*sealing-front\.stl$/i, down: true }, cassette: { parts: ["silica-cassette"], rows: /^silica cassette$/i, drawn: /_assembly\/[^/]*silica-cassette\.stl$/i },
  lid: { parts: ["silica-cassette-lid", "centre-cassette-lid"], rows: /cassette lid$/i }, tray: { parts: ["insert"], rows: /^tray$/i }, "tray-foam": { parts: ["insert-foam"], rows: /^tray$/i },
  supports: { parts: ["centre-cassette", "rail-columns", "rail-columns"], rows: /^(centre cassette|rail columns)$/i }, accessories: { parts: ["stack-base", "key"] }, bumpers: { parts: ["bumper", "bumper"], rows: /^stop bumpers/i },
};
const TESTS = /fit-test|deck-click/, SKIPPED = /sleeve-column|seal-test/;      // printed first, all in one step; and the ones only the Files page has
const jobOf = f => baseName(f.file).replace(/^.*print-|\.3mf$/gi, ""), sentence = t => t && t[0].toUpperCase() + t.slice(1) + (/[.!?]$/.test(t) ? "" : ".");
function partFiles(c) {                                // every file a caliber's config names, by its short name ("sleeve", "insert-half")
  const all = [...Object.values(c.files), ...Object.values(c.split ? c.split.files : {}), ...(set.accessories ? set.accessories.items.map(a => a.file) : [])].filter(f => /\.stl$/i.test(f));
  return new Map(all.map(f => [baseName(f).replace(c.id + "_", ""), f]));
}
function printSteps(c) {
  const files = partFiles(c), rows = planParts(c, 1), halves = c.split && (c.split.files.half ? [c.split.files.half, c.split.files.half] : [c.split.files.front, c.split.files.back]), out = [];
  const parts = names => names.map(n => files.get(n)).filter(Boolean), sum = list => list.length ? { g: list.reduce((a, r) => a + r.qty * (r.g || 0), 0), t: list.reduce((a, r) => a + r.qty * r.t, 0) } : {};
  const tests = c.print_files.filter(f => TESTS.test(f.file));
  if (tests.length) out.push({ title: "Print the test pieces first", say: "Nothing has been printed yet, so every fit is an estimate. These small pieces show whether the joint, the drawer and the click fit on your printer, before the long prints.",
    files: tests, parts: parts(["coupon-sleeve", "coupon-sleeve", "coupon-drawer", "deck-click-tray", "deck-click-deck"]), ...sum(rows.filter(r => /^(fit test|deck-click)/i.test(r.name))), loose: true });
  for (const f of c.print_files) {
    const job = jobOf(f), split = /^tray-halves/.test(job), P = split ? { rows: /^tray (half|front half|back half)/i } : PRINTS[job]; if (!P || TESTS.test(f.file) || SKIPPED.test(f.file) || c.split && /^tray/.test(job) && split !== isOn("split", c)) continue;
    const drawn = P.drawn && (c.parts || []).map(p => p.file).find(p => P.drawn.test(p)), acc = job === "accessories" ? set.accessories.items.map(a => ({ qty: 1, g: atNozzle(a).g, t: minutes(atNozzle(a).time) })) : null, name = f.name.replace(/, .*| for one layer$/g, "");
    out.push({ title: "Print the " + (split ? "tray’s two halves" : job === "bumpers" ? "two stop bumpers" : name[0].toLowerCase() + name.slice(1)), say: sentence(f.note) + (job === "bumpers" ? " The file has eight, for four boxes." : ""), files: [f], parts: split ? halves : parts(P.parts), drawn, down: P.down, ...sum(acc || rows.filter(r => P.rows.test(r.name.replace(/ \(.*/, "")))), bed: f.bed_mm });
  }
  if (c.files.cut_sheet) {
    const pads = Object.keys(c.files).filter(k => /^foam_pad/.test(k)).map(k => c.files[k]);
    out.push({ title: pads.length > 1 ? "Cut the foam pads" : "Cut the foam pad", say: `Print the cut sheet at 100 %, lay it on ${(c.pad && c.pad.thickness) || 6.35} mm closed-cell foam and cut along the red lines. Start with its fit strip: it has five sizes of hole to try a round in.`, parts: pads, cut: c.files.cut_sheet, loose: true });
  }
  return out.map(s => ({ phase: "print", ...s }));
}
const headSteps = c => [{ phase: "get", title: "Get the material", say: `For ${plural(boxesPlanned(c) * c.capacity, "round")}, in ${plural(boxesPlanned(c), (cfg.unit || "Tray").toLowerCase(), cfg.unit === "Box" ? "boxes" : "trays")}${set.accessories ? ", with the test pieces" : ""}. The Plan page works it out for more.` }, ...printSteps(c)];
function buildPlanned() { headSteps(cal).forEach((s, i) => Object.assign(BD.steps[i], s)); buildSays(); }      // other rounds or another nozzle: the same steps, other figures
// A caption's first clause, for the list: "…and it drops into the sill's hole as…" -> "It drops into the sill's hole"
const clause = t => { const s = t.replace(/^…\s*(and )?|^(first, )?once: /i, ""), m = /^.{12,}?(?=[:;,(…]|\.(\s|$)|$)/.exec(s); return s[0].toUpperCase() + (m ? m[0] : s).trim().slice(1); };
const boxesPlanned = c => Math.max(1, Math.ceil((plan.rounds[c.id] || c.capacity) / c.capacity));
function shopping(c) {                                 // [what, how much], for the rounds on the Plan page
  const n = boxesPlanned(c), rows = planParts(c, n), of = mat => rows.filter(r => r.mat === mat).reduce((a, r) => a + r.qty * (r.g || 0), 0), strip = rows.find(r => r.length), foam = rows.find(r => r.area), base = set.accessories && set.accessories.items.find(a => /base/i.test(a.name));
  return [["PLA", grams(of("tray"))], ["PETG", of("petg") && grams(of("petg"))], ["TPU", of("tpu") && `${of("tpu").toFixed(1)} g`], ["For a base", base && `${g1(atNozzle(base).g)} g more PLA, one for each stack`],
    ["Sponge strip", strip && `${(strip.qty * strip.length / 1000).toFixed(2)} m, 6 × 3 mm, self-adhesive, closed-cell (EPDM or silicone)`], ["Foam sheet", foam && `${Math.ceil(foam.area * foam.qty)} cm², ${foam.thickness} mm, closed-cell`],
    ["Silica gel", (c.silica_g || c.supports && c.supports.silica_g_per_layer) && `${g1(n * (c.silica_g || c.supports.silica_g_per_layer))} g of beads`]].filter(r => r[1]);
}

// ------------------------------------------------------------------ entering, and the scene of each step
async function buildEnter(hash) {
  const h = hash || BD.hash;
  if (h) {
    const rest = splitHash(h).rest.replace(/^#?build\/?/, ""), fl = (rest.split("/")[3] || "").split(","), s = fl.find(f => /^s\d+$/.test(f)); BD.want = s ? +s.slice(1) - 1 : 0; BD.tab = fl.includes("plan") ? "planner" : BD.tab;
    applyCurrentHash("#" + rest, true);
  } else BD.want = 0;
  await buildBuild();
}
function buildLeave() { BD.token++; BD.go++; BD.playing = BD.run = false; cancelAnimationFrame(BD.raf); BD.raf = 0; BD.steps = []; A.spec = null; A.list = []; LOOK.grow = LOOK.floor = null; }
function buildHash() {
  const c = cal; BD.hash = ["build", c.id, $("variant").value, $("layers").value, [isOn("split", c) && "split", BD.at && "s" + (BD.at + 1), BD.tab === "planner" && "plan", ...editFlags(c.id)].filter(Boolean).join(",")].join("/");
  history.replaceState(null, "", withProduct(BD.hash));
}
async function buildBuild() {                          // the steps for what is chosen, at the step it was at
  const t = ++BD.token, c = cal, variant = c.files[$("variant").value] ? $("variant").value : "insert", own = productAnim(c), layers = layersOf(c); if (BD.steps.length) BD.want = BD.at;
  tint(c.color); $("bcal").replaceChildren(...set.calibers.map(k => { const o = new Option(k.name, k.id); o.dataset.short = (SHAPES[k.id] || [k.label || k.name])[0]; return o; })); $("bcal").value = c.id;
  $("layers").options[1].text = "Stack of 2"; $("layers").options[2].text = "Stack of 3"; sync(); status("Loading " + c.name + "…");
  let made; try { made = await (own ? ownAssembly(c, own) : trayAssembly(c, variant, layers)); } catch (err) { if (t === BD.token) loadFailed(err, buildBuild); return; }
  if (t !== BD.token || mode !== "build") return;
  status(""); animSet(...made); BD.variant = variant;
  BD.steps = [...headSteps(c), ...made[0].steps.map((s, j) => ({ phase: "join", title: clause(s.caption), say: s.caption, j }))];
  buildGo(Math.min(BD.want, BD.steps.length - 1), !BD.want, true);
}
async function sceneOf(S) {                            // what a step of the first two kinds shows: {items, box}
  const c = cal;
  if (S.phase === "get") {                             // all the parts of one, apart
    const list = await productItems(c, BD.variant, 1); for (const it of list) it.off = it.base.map((v, a) => v + it.ex[a] + (it.slides && c.explode ? c.explode.drawer[a] : 0));
    return { items: list, box: bounds(list, true) };
  }
  const edited = S.drawn && changesTo(S.drawn) > 0, ms = await Promise.all(S.parts.map(f => edited ? mesh(S.drawn, { stand: S.down }) : mesh(f))), gap = 10, side = m => sub(m.max, m.min);
  const turned = S.bed && ms.length === 1 && side(ms[0])[1] > S.bed[1] && side(ms[0])[1] <= S.bed[0], [W, D] = !S.bed ? [230, 0] : turned ? [S.bed[1], S.bed[0]] : S.bed, rows = [[]];      // rows of parts, as they fit
  for (const m of ms) { const r = rows[rows.length - 1], w = r.reduce((a, q) => a + side(q)[0] + gap, 0); if (r.length && w + side(m)[0] > W) rows.push([m]); else r.push(m); }
  const deep = rows.map(r => Math.max(...r.map(m => side(m)[1]))), items = []; let y = -(deep.reduce((a, b) => a + b, 0) + gap * (rows.length - 1)) / 2;
  const colours = new Map([...(c.parts || []), ...(c.supports ? c.supports.items : []), ...(set.accessories ? set.accessories.items : [])].map(p => [baseName(p.file).replace(c.id + "_", ""), p.color])), colour = m => hex(colours.get(baseName(S.parts[ms.indexOf(m)]).replace(c.id + "_", "").replace("coupon-", "")) || c.color);      // as in the finished box
  rows.forEach((r, i) => { let x = -(r.reduce((a, m) => a + side(m)[0], 0) + gap * (r.length - 1)) / 2; for (const m of r) { const s = side(m); items.push({ m, off: [x - m.min[0], y + (deep[i] - s[1]) / 2 - m.min[1], -m.min[2]], col: colour(m), name: S.title }); x += s[0] + gap; } y += deep[i] + gap; });
  const box = bounds(items, true); S.high = box[1][2];
  if (S.bed) items.push(bedItem(W, D));
  const small = Math.max(...sub(box[1], box[0])) < 60;      // too small to see beside the whole bed
  return { items, box: !S.bed ? box : small ? [box[0].map(v => v - 14), box[1].map(v => v + 14)] : around([box, [[-W / 2, -D / 2, -BED_T], [W / 2, D / 2, 0]]]) };
}
function bedItem(W, D) {
  const a = [-W / 2, -D / 2, -BED_T], b = [W / 2, D / 2, 0], c = i => [i & 1 ? b[0] : a[0], i & 2 ? b[1] : a[1], i & 4 ? b[2] : a[2]], v = [[0, 2, 3, 1], [4, 5, 7, 6], [0, 1, 5, 4], [2, 6, 7, 3], [0, 4, 6, 2], [1, 3, 7, 5]].flatMap(([p, q, r, s]) => [p, q, r, p, r, s]).flatMap(c);
  const m = finish(new Float32Array(v)); BD.bed = m; return { m, off: NOWHERE, col: [0.2, 0.225, 0.22], name: "Print bed", tile: true };
}

// ------------------------------------------------------------------ playing them
async function buildGo(n, play = true, first) {        // to a step; play: show it happening
  const t = ++BD.go, S = BD.steps[n]; if (!S) return;
  const was = BD.steps[BD.at], bed = BD.bed; BD.at = n; BD.t = 0; BD.playing = false; buildHash(); buildSays();
  if (S.j === undefined) {
    let got; try { got = await sceneOf(S); } catch (err) { if (t === BD.go) loadFailed(err, () => buildGo(n)); return; }
    if (t !== BD.go || mode !== "build") return;
    items = got.items; BD.box = got.box; LOOK.floor = S.bed ? -BED_T : null; S.len = S.phase === "print" && S.high ? 2.6 : 0.01; A.hand = false; if (S.phase === "print") LOOK.grow = 0;
    frameAll(!first, got.box); if (BD.steps[n + 1] && BD.steps[n + 1].parts) for (const f of BD.steps[n + 1].parts) mesh(f).catch(() => {});      // the next one's, ahead
  } else {
    const fresh = first || !was || was.j === undefined || items !== A.list; items = A.list; LOOK.grow = LOOK.floor = null; S.len = A.ends[S.j].end - A.ends[S.j].start; BD.box = A.boxes[S.j]; if (fresh) { A.hand = false; A.look = -1; }
    A.t = A.ends[S.j].start; animApply(); animLook(S.j, fresh);
  }
  if (bed && bed !== BD.bed) release(bed);
  BD.playing = play && !calmed.matches; if (!BD.playing) { BD.t = S.len; BD.run = false; }
  BD.last = 0; buildKick(); buildSays();
}
const buildKick = () => { if (!BD.raf) BD.raf = requestAnimationFrame(buildFrame); };
function buildFrame(ts) {
  BD.raf = 0; const S = BD.steps[BD.at]; if (mode !== "build" || !S || S.len === undefined) return;
  if (BD.playing) {
    BD.t += Math.min(0.1, BD.last ? (ts - BD.last) / 1000 : 0); BD.last = ts;
    if (BD.t >= S.len + (BD.run && S.j === undefined ? 1.6 : 0)) { if (BD.run && BD.at < BD.steps.length - 1) { buildGo(BD.at + 1); return; } BD.t = S.len; BD.playing = BD.run = false; buildSays(); }
  }
  if (S.j !== undefined) { A.t = A.ends[S.j].start + Math.min(BD.t, S.len - 0.001); animApply(); if (!BD.playing) for (const it of items) if (!it.overlay) it.glow = 0; }
  else if (S.phase === "print") { const f = BD.t / (S.len - 0.2); LOOK.grow = f < 1 ? S.high * f ** 1.4 : null; }      // slow over the first layers
  const d = $("bdots").children[BD.at]; if (d) d.style.setProperty("--f", Math.min(1, BD.t / S.len));
  draw(); if (BD.playing) buildKick();
}
$("bnext").onclick = () => { BD.run = false; buildGo(BD.at + 1); };
$("bback").onclick = () => { BD.run = false; buildGo(BD.at - 1); };
$("bplay").onclick = () => {                           // on from here, step after step; or stop
  if (BD.playing) { BD.playing = BD.run = false; buildSays(); return; }
  BD.run = true; const S = BD.steps[BD.at], last = BD.at === BD.steps.length - 1;
  if (BD.t < (S.len || 0)) { BD.playing = true; BD.last = 0; buildKick(); buildSays(); } else buildGo(last ? 0 : BD.at + 1);
};
$("bdots").onclick = e => { const b = e.target.closest("button"); if (b) { BD.run = false; buildGo(+b.dataset.n); } };
$("bcal").onchange = () => select($("bcal").value);
addEventListener("keydown", e => {
  if (mode !== "build" || e.ctrlKey || e.metaKey || e.altKey || e.target.closest("input, select, summary")) return;
  if (e.key === "ArrowRight") $("bnext").click(); else if (e.key === "ArrowLeft") $("bback").click(); else if (e.key === " " && !e.target.closest("button")) $("bplay").click(); else return;
  e.preventDefault();
});

// ------------------------------------------------------------------ the dock and the side panel
function buildSays() {
  const S = BD.steps[BD.at], n = BD.steps.length; if (!S) return;
  $("bname").textContent = S.phase === "join" ? PHASES.join : S.title; $("bnum").textContent = `${BD.at + 1} of ${n}`; if ($("bsay").textContent !== S.say) $("bsay").textContent = S.say;
  const state = BD.playing ? "pause" : BD.at === n - 1 && BD.t >= S.len ? "restart" : "play"; if ($("bplay").dataset.state !== state) { $("bplay").dataset.state = state; $("bplay").innerHTML = icon(state); $("bplay").title = { pause: "Stop", restart: "From the start", play: "Play on from here (space)" }[state]; $("bplay").setAttribute("aria-label", $("bplay").title); }
  $("bback").disabled = !BD.at; $("bnext").disabled = BD.at === n - 1;
  const dots = $("bdots"); if (dots.childElementCount !== n) dots.innerHTML = BD.steps.map((s, i) => `<button data-n="${i}" title="${esc(s.title)}" aria-label="Step ${i + 1}: ${esc(s.title)}"${i && s.phase !== BD.steps[i - 1].phase ? ' class="part"' : ""}></button>`).join("");
  [...dots.children].forEach((d, i) => { if (i !== BD.at) d.style.setProperty("--f", i < BD.at ? 1 : 0); d.setAttribute("aria-current", i === BD.at ? "step" : "false"); });
  about();
}
function stepList() {                                  // the side panel's Steps page: all of them, the one on screen opened up
  const el = $("steps"), S = BD.steps[BD.at]; if (!S) return;
  fill(el, Object.entries(PHASES).map(([p, name]) => { const list = BD.steps.map((s, i) => [s, i]).filter(([s]) => s.phase === p); return list.length ? `<section><h3>${name}</h3><ol class="steps">${list.map(([s, i]) =>
    `<li${s === S ? ' aria-current="step"' : ""}><button class="pickrow" id="bs${i}" data-n="${i}"><span class="num">${i + 1}</span><span>${esc(s.title)}</span></button>${s === S ? stepMore(s) : ""}</li>`).join("")}</ol></section>` : ""; }).join(""));
  const row = $("bs" + BD.at), box = $("panels"); if (row && box.scrollHeight > box.clientHeight && !sheetOn()) { const y = row.offsetTop - box.offsetTop; if (y < box.scrollTop + 30 || y > box.scrollTop + box.clientHeight - 160) box.scrollTo({ top: y - 90, behavior: calmed.matches ? "auto" : "smooth" }); }
}
function stepMore(S) {                                 // what the open step needs: amounts, figures, files
  const c = cal;
  if (S.phase === "get") return `<div class="more">${facts(shopping(c), false)}<div class="acts"><button class="btn" data-do="copy">Copy the list</button><button class="btn bare" data-do="plan">Change the rounds or nozzle</button></div>
    <p class="note">Filament as the slicer counts it, without brims and waste. Sponge and foam: add some for the cuts.</p></div>`;
  if (S.phase !== "print") return "";
  const n = S.loose ? 1 : boxesPlanned(c), own = S.drawn ? [S.drawn] : S.parts, changed = own.some(f => changesTo(f)), k = changed && own.length === 1 ? grown(own[0]) : 1, link = (f, label, main) => `<a class="btn${main ? " main" : ""}" href="${esc(assetURL(f))}" download="${esc(f.split("/").pop())}">${icon("download")}${label}</a>`;
  const names = f => S.files.length > 1 ? esc(f.name.replace(/^Fit test, /, "").replace(/^./, x => x.toUpperCase())) : "3MF", stl = [...new Set(own)].filter(f => changesTo(f)).map(f => `<button class="btn main" data-stl="${esc(f)}">${icon("download")}Changed STL</button>`).join("");
  return `<div class="more">${facts([["Material", S.files && esc([...new Set(S.files.map(f => f.material))].join(" and "))], ["Time", S.t && `${hm(S.t)}${changed ? ", before your changes" : ""}`], ["Filament", S.g && `${changed ? "about " : ""}${S.g < 10 ? (S.g * k).toFixed(1) + " g" : grams(S.g * k)}`], ["Bed", S.bed && by(S.bed, " mm or more")], ["How many", n > 1 && `${n}, for ${n * c.capacity} rounds`]], false)}
    <div class="acts">${stl}${S.cut ? link(S.cut, "Cut sheet, SVG", true) : ""}${changed ? "" : (S.files || []).map(f => link(f.file, names(f), S.files.length === 1)).join("")}</div>${changed ? `<p class="note">You changed this part, and its 3MF doesn't have that: slice the STL.${printTurn(own[0]) ? " " + printTurn(own[0]) : ""}</p>` : ""}</div>`;
}
$("steps").onclick = e => {
  const b = e.target.closest("button"); if (!b) return;
  if (b.dataset.n) { BD.run = false; if (+b.dataset.n !== BD.at) buildGo(+b.dataset.n); if (sheetOn()) sheetTo(0); }
  else if (b.dataset.stl) saveSTL(b.dataset.stl);
  else if (b.dataset.do === "plan") { BD.tab = "planner"; about(); buildHash(); }
  else if (b.dataset.do === "copy") (navigator.clipboard ? navigator.clipboard.writeText([`${PRODUCT.name}, ${cal.name}`, ...shopping(cal).map(r => r.join(": "))].join("\n")) : Promise.reject()).then(() => status("List copied", 1600), () => status("Couldn't copy it", 2500));
};
