"use strict";
// The assembly in 3D: how a product goes together and is carried, step by step (anim.js plays it). It has no tab: the printing guide leads here, step by step ("Watch it in 3D", print/guide.js), and "Guide" on the card leads back to where the reader was. What to buy, to print and to download is there.
// It is all on the card (card.js): "step", the main face, "steps", all of them under the guide's categories (print/parts.js), and "choose".
// Address: #<product>/assemble/<caliber>/<variant>/<layers>/<flags>, as the Editor's, with "s<n>", the step, from 1; "carry" is the first step of carrying it. Build it's old addresses (#<product>/build/…) are read by buildOld().
// steps, at: all of them, and the one chosen, which the card shows: its words are there before its models. groups: the categories, [{name, first, n}]. on: what the stage shows, all that the picture depends on
// (sceneOf()); it changes in one go, when a step's models are there. t: seconds into that; playing: it runs; run: and goes on to the next
// step by itself. want: the step to go to when the models that are on their way (after another caliber was chosen) are here; null: none are.
// more: the step whose words are shown whole
const BD = { steps: [], groups: [], at: 0, on: null, t: 0, playing: false, run: false, last: 0, token: 0, go: 0, want: null, more: null, hash: "" };
const buildOK = () => !!(cfg && set && set.calibers.some(c => c.print_files));
const pieceLet = () => {};                             // render.js tells it that the view is turned: nothing on the card goes by that any more

// ------------------------------------------------------------------ the steps
const sentence = t => t && t[0].toUpperCase() + t.slice(1) + (/[.!?]$/.test(t) ? "" : ".");
const first = t => (/^.*?[.!?](?= [A-Z]|$)/.exec(t) || [t])[0];      // a text's first whole sentence
// The categories that so many steps are in, as the guide has them. It tells the trays' steps for one layer: every layer more has them again
function groupsOf(c, count) {
  const told = Parts.steps(cfg, { product: PRODUCT.id, caliber: c.id, variant: $("variant").value, front: FRONT.now }, { split: isOn("split", c) }), names = []; for (const g of told) for (const s of g.steps) names[s.at] = g.category;
  const out = [], each = names.length || 1; for (let i = 0; i < count; i++) { const k = Math.floor(i / each), name = (names[i % each] || PRODUCT.name) + (count > each ? `, ${(cfg.unit || "Tray").toLowerCase()} ${k + 1}` : ""); if (out.at(-1)?.name === name) out.at(-1).n++; else out.push({ name, first: i, n: 1 }); }
  return out;
}
const groupAt = n => BD.groups.find(g => n < g.first + g.n) || BD.groups.at(-1) || { name: "", first: 0, n: 1 };

// ------------------------------------------------------------------ entering, and the scene of each step
function buildEnter(hash) {
  const h = hash || kept(BD.hash); let want = 0;
  if (h) {
    const rest = splitHash(h).rest.replace(/^#?assemble\/?/, ""), fl = (rest.split("/")[3] || "").split(","), s = fl.find(f => /^s\d+$/.test(f)); want = fl.includes("carry") ? "carry" : s ? Math.max(0, +s.slice(1) - 1) : 0; applyCurrentHash("#" + rest, true);
  }
  Card.back(true); return buildBuild(want);
}
function buildLeave() { BD.token++; BD.go++; BD.playing = BD.run = false; BD.steps = []; BD.groups = []; BD.on = BD.want = BD.more = BD.shows = null; A.spec = null; A.list = []; LOOK.grow = LOOK.floor = null; if (mode === "assemble") Card.back(true); }
function buildHash() {
  const c = cal, flags = [isOn("split", c) && "split", frontFlag(), (BD.want ?? BD.at) && "s" + ((BD.want ?? BD.at) + 1), ...editFlags(c.id)].filter(Boolean).join(",");
  BD.hash = ["assemble", c.id, $("variant").value, $("layers").value].concat(flags || []).join("/");
  setAddress(withProduct(BD.hash));
}
// Where an old address of Build it leads (rest: what follows the product): a step of putting it together or of carrying it is that step here, -> its address; all else is in the printing guide, -> the address there.
// Build it counted its own steps first, what to get and each print, so these are counted as it did: one for the shopping, one for the tests, one for each plate that the assembly takes, and one for cutting the foam
function buildOld(rest) {
  const [id, v, layers = "1", flags = ""] = rest.replace(/^#?build\/?/, "").split("/"), fl = flags.split(","), n = +(fl.find(f => /^s\d+$/.test(f)) || "s0").slice(1);
  const variant = Object.hasOwn(variantNames(), v) ? v : cfg.default_variant || "insert", front = frontOf(fl), all = versionSet(variant, front).calibers, c = all.find(c => c.id === id) || all[0], gone = !!id && c.id !== id, guide = Adding.see({ id: gone ? id : c.id, v: variant, front }), more = fl.filter(f => f !== "carry" && !/^s\d+$/.test(f)), to = s => `#assemble/${[c.id, variant, layers, [...more, s].join()].join("/")}`;
  if (gone) return guide;                              // a caliber that isn't there any more: the guide says so, and shows another one
  if (fl.includes("carry")) return to("carry"); if (!n || fl.includes("plan") || fl.includes("files")) return guide;
  const own = (c.animations || []).find(a => !a.variants || a.variants.includes(variant)), used = own && new Set(own.items.filter(i => !i.variants || i.variants.includes(variant)).map(i => i.file)), halves = c.split && fl.includes("split"), wall = extras().map(a => a.file);
  const prints = c.print_files[0].parts ? c.print_files.filter(f => !f.once && !(wall.includes(f.parts[0]) && !(used && used.has(f.parts[0])))) : c.print_files.filter(f => !c.split || !/print-tray/.test(f.file) || /print-tray-halves/.test(f.file) === halves);
  const head = 1 + c.print_files.some(f => f.once) + prints.length + !!c.files.cut_sheet; return n > head ? to("s" + (n - head)) : guide;
}
// The steps for what is chosen. want: the step to open them at, or "carry", the first one of carrying it; without it, the one they were at: the one of the same name, or as far on
async function buildBuild(want) {
  const t = ++BD.token, c = cal, variant = c.files[$("variant").value] ? $("variant").value : "insert", own = productAnim(c), layers = layersOf(c), was = BD.steps[BD.at], old = was ? BD.steps.filter(s => s.phase === was.phase) : [], k = old.indexOf(was);
  BD.go++; BD.playing = BD.run = false; want ??= BD.want;
  const name = c.capacity ? c.name : PRODUCT.name, joins = list => list.map((s, j) => ({ phase: s.phase || "join", ...Parts.told(s.caption), short: s.short, warn: s.warn, more: s.more, j }));
  const once = (all, { title }) => all.filter(s => s.title === title).length === 1;
  const where = steps => {                              // the step to be at, among these: the one of the same name; without it as far on from the last one before it that is here too, but never past the next such one
    if (want !== null) return Math.min(want, steps.length - 1); if (!was) return 0; const here = steps.filter(s => s.phase === was.phase), nth = s => here.findIndex(h => h.title === s.title), both = s => once(old, s) && once(here, s);
    if (!here.length) return 0; if (once(here, was)) return steps.indexOf(here[nth(was)]);
    const from = old.findLastIndex((s, i) => i < k && both(s)), to = old.findIndex((s, i) => i > k && both(s)); return steps.indexOf(here[0]) + Math.max(0, Math.min(from < 0 ? k : nth(old[from]) + k - from, to < 0 ? here.length - 1 : nth(old[to]) - 1));
  };
  tint(c.color); $("layers").options[1].text = "Stack of 2"; $("layers").options[2].text = "Stack of 3"; sync(); status("Loading " + name + "…");
  // The card doesn't wait for the models. How several trays go together is only known with them: until then the card stays as it was
  const early = own ? joins(own.steps) : layers === 1 && Parts.steps(cfg, { product: PRODUCT.id, caliber: c.id, variant: $("variant").value, front: FRONT.now }, { split: isOn("split", c) }).flatMap(g => g.steps).map((s, j) => ({ phase: "join", ...s, j })); if (want === "carry") want = Math.max(0, (early || []).findIndex(s => s.phase === "carry")); if (early) { BD.steps = early; BD.groups = groupsOf(c, early.length); BD.at = where(early); }
  const asked = BD.want = want ?? BD.at; BD.more = null; buildSays();
  let made; try { made = await (own ? ownAssembly(c, own) : trayAssembly(c, variant, layers)); } catch (err) { if (t === BD.token) loadFailed(err, () => buildBuild()); return; }
  if (t !== BD.token || mode !== "assemble") return;
  status(""); animSet(...made);
  const steps = joins(made[0].steps); if (BD.want !== asked) want = BD.want;      // gone on meanwhile
  const n = where(steps); BD.steps = steps; BD.groups = groupsOf(c, steps.length); BD.want = null; await buildGo(n, !n);
}
// What a step shows: {S, items, box, len: how long it plays}
const sceneOf = S => { const e = A.ends[S.j]; return { S, items: A.list, box: A.views[S.j][0].box, len: e.end - e.start }; };

// ------------------------------------------------------------------ playing them
function buildGo(n, play = true) {                     // to a step; play: show it happening
  const S = BD.steps[n]; if (S !== BD.steps[BD.at]) BD.more = null;
  if (BD.want !== null) { BD.want = Math.max(0, n); if (S) { BD.at = n; buildHash(); buildSays(); } return; }      // models are on their way: there, once they are here
  if (!S) return; BD.go++; BD.at = n; buildHash(); buildStage(sceneOf(S), play && !calmed.matches);
}
function buildStage(scene, play) {                     // the only place where the picture changes to another step
  const { S, items: list, len } = scene, was = BD.on, fresh = !was || was.items !== list;
  BD.on = scene; BD.t = play ? 0 : len; BD.playing = play; BD.run = BD.run && play; BD.last = 0;
  items = list; LOOK.floor = null; buildPose(); if (fresh) A.hand = false; animLook(S.j, fresh); buildKick(); buildSays();
}
function buildPose() { A.t = A.ends[BD.on.S.j].start + Math.min(BD.t, BD.on.len - 0.001); animApply(); if (!BD.playing) for (const it of A.list) if (!it.overlay) it.glow = 0; }      // the stage as it is BD.t seconds into its step
const buildBox = () => mode === "assemble" && BD.on ? BD.on.box : undefined;      // what a step is seen in, for frameAll()
const buildKick = () => tick(buildFrame);
function buildFrame(ts) {
  const on = BD.on; if (mode !== "assemble" || !on) { redraw(); return; }
  if (BD.playing) {
    BD.t += Math.min(0.1, BD.last ? (ts - BD.last) / 1000 : 0); BD.last = ts;
    if (BD.t >= on.len) { if (BD.run && BD.at < BD.steps.length - 1) { buildGo(BD.at + 1); return; } BD.t = on.len; BD.playing = BD.run = false; buildSays(); buildPose(); if (!A.hand) animLook(on.S.j); }
    if (BD.playing) buildKick();
  }
  buildPose(); if (BD.playing && viewAt(on.S.j) !== A.view) animLook(on.S.j);      // to the other side, for the rest of the step
  if (on.S === BD.steps[BD.at]) wayFill(Math.min(1, BD.t / on.len));
  draw();
}
$("bmain").onclick = () => { BD.run = false; buildGo(BD.at < BD.steps.length - 1 ? BD.at + 1 : 0); };
$("bback").onclick = () => { BD.run = false; buildGo(BD.at - 1); };
$("bplay").onclick = () => {                           // on from here, step after step; or stop
  if (BD.playing) { BD.playing = BD.run = false; buildSays(); return; }
  const on = BD.on, last = BD.at === BD.steps.length - 1; if (!on || calmed.matches) { buildGo(last ? 0 : BD.at + 1); return; }      // without motion: a step at a time
  BD.run = true; if (on.S !== BD.steps[BD.at]) buildGo(BD.at); else if (BD.t < on.len) { BD.playing = true; BD.last = 0; buildKick(); buildSays(); } else buildGo(last ? 0 : BD.at + 1);
};
addEventListener("keydown", e => {
  if (mode !== "assemble" || e.ctrlKey || e.metaKey || e.altKey || e.defaultPrevented || e.target.closest("input, select, summary, dialog") || Card.at !== "step" && e.target.closest("#card")) return;      // on another face they scroll it
  if (e.key === "ArrowRight") { BD.run = false; buildGo(BD.at + 1); } else if (e.key === "ArrowLeft") { BD.run = false; buildGo(BD.at - 1); } else if (e.key === " " && !e.target.closest("button, a")) $("bplay").click(); else return;
  e.preventDefault();
});

// ------------------------------------------------------------------ the card's faces
const catOf = n => groupAt(n).name.replace(/, continued$/, "");
const stepWords = moved => () => [...(moved ? [$("bcat")] : []), $("bname"), $("bsay").querySelector("p")];      // moved: the category is another one too; the same one stays where it is
function buildSays() {
  const S = BD.steps[BD.at], key = S && `${BD.at} ${S.title}`, other = BD.shows && BD.shows !== key; if (!S) return; BD.shows = key;      // shows: the step on the card. Another one's title and sentence come as another face does
  if (other && Card.at === "step") Card.turn(stepWords($("bcat").textContent !== catOf(BD.at)), () => stepFace(S)); else stepFace(S); if (Card.at === "steps") stepList();
}
document.addEventListener("face", e => {
  if (mode !== "assemble" || !cal || e.detail.at !== "steps") return; stepList(); const row = $("bs" + BD.at), el = $("steps"); if (row) el.scrollTop = Math.max(0, row.offsetTop - el.offsetTop - el.clientHeight / 2);
});

// The words a step shows: its "short" and "warn" (the generators write them), or its first sentence. "More" has all of "say"; "more" is what the rest is about
const refresh = (id, html) => { const el = $(id); if (el.made !== html) { fill(el, html); el.made = html; } };      // what is the same stays, with the focus on it
const variantName = () => { const o = $("variant").hidden ? null : $("variant").selectedOptions[0]; return o ? o.text[0].toLowerCase() + o.text.slice(1) + (o.text === "Standard" ? " tray" : "") : ""; };
function whatButton(id, c) {                            // Try it's button that opens what it shows, with its name
  const n = layersOf(c); refresh(id, `<i style="background:${c.color}"></i><b>${esc(c.capacity ? c.name : PRODUCT.name)}</b><span>${esc(variantName()).replace(/ .*/, "<em>$&</em>")}${n > 1 ? ", " + plural(n, (cfg.unit || "Tray").toLowerCase()) : ""}</span>${icon("down")}`);
}
// The way back: to the place in the guide that the reader came from, if it is about this product (print/guide.js keeps it), or to the product's own page there
function guideAt() {
  try { const from = JSON.parse(sessionStorage.getItem("print.watch")); if (from && from.product === PRODUCT.id && /^#(guide|see\/)/.test(from.at)) return "print.html" + from.at; } catch { /* no storage, or none of ours */ }
  return Adding.see();
}
function stepFace(S) {                                 // the main one: which step, its title, a sentence, and what to do
  const n = BD.steps.length, c = cal, last = BD.at === n - 1, waits = BD.want !== null;
  const what = c.capacity ? c.name : variantName().replace(/^./, l => l.toUpperCase()) || PRODUCT.name, layers = productAnim(c) ? 1 : layersOf(c);      // short, as it is known from the guide; whole for who only hears it
  refresh("bwhat", `<i style="background:${c.color}"></i><b>${esc(what)}</b>${layers > 1 ? `<span>${plural(layers, (cfg.unit || "Tray").toLowerCase())}</span>` : ""}${icon("down")}`); $("bwhat").setAttribute("aria-label", [what, variantName().toLowerCase() !== what.toLowerCase() && variantName()].filter(Boolean).join(", ") + ": choose another one"); refresh("bnum", `${BD.at + 1} of ${n}${icon("down")}`); $("bguide").href = guideAt();
  const shown = S.short || first(S.say), open = BD.more === S, left = shown !== S.say;
  $("bcat").textContent = catOf(BD.at); refresh("bname", esc(S.title)); refresh("bsay", `<p>${esc(open ? S.say : shown)}</p>${S.warn ? `<p class="warn">${icon("alert")}<span>${esc(S.warn)}</span></p>` : ""}${left ? `<button id="bmore" aria-expanded="${open}">${open ? "Less" : "More" + (S.more ? ": " + esc(S.more) : "")}</button>` : ""}`);
  refresh("bmain", last ? icon("restart") + "Start over" : "Next");
  const here = BD.on && BD.on.S === S && !waits, state = BD.playing ? "pause" : last && here && BD.t >= BD.on.len ? "restart" : "play", say2 = { pause: "Stop", restart: "Start over", play: "Play on from here" }[state], play = $("bplay");
  if (play.dataset.state !== state) { play.dataset.state = state; play.innerHTML = icon(state); play.title = say2 + (state === "play" ? " (Space)" : ""); play.setAttribute("aria-label", say2); } play.hidden = state === "restart"; $("bback").disabled = !BD.at;
  wayFill(BD.playing && here ? Math.min(1, BD.t / BD.on.len) : 1); const way = $("way"), now = `${BD.at + 1} of ${n}, ${groupAt(BD.at).name}: ${S.title}${S.warn ? ". " + S.warn : ""}`; way.setAttribute("aria-valuemax", n); way.setAttribute("aria-valuenow", BD.at + 1); way.setAttribute("aria-valuetext", now);
  const said = Site.units("Step " + now); if (!waits && BD.said !== said) { BD.said = said; $("bsaid").textContent = document.activeElement === way ? "" : said; }      // with the focus on the bars, they say it themselves
}
$("bsay").onclick = e => { if (e.target.closest("#bmore")) { const S = BD.steps[BD.at]; BD.more = BD.more === S ? null : S; stepFace(S); } };

// The progress: a bar for each category, as wide as its number of steps. f: how far the step on screen is
function wayFill(f) {
  const way = $("way"), bars = way.getElementsByTagName("i"); while (bars.length < BD.groups.length) way.prepend(document.createElement("i")); while (bars.length > BD.groups.length) bars[0].remove();
  BD.groups.forEach(({ first, n }, i) => { bars[i].style.flexGrow = n; bars[i].style.setProperty("--f", Math.max(0, Math.min(1, (BD.at - first + f) / n))); });
}
function wayAt(x) {                                    // the step at this place of the window
  let best = [Infinity, 0]; BD.groups.forEach(({ first, n }, i) => { const r = $("way").children[i].getBoundingClientRect(), off = Math.max(r.left - x, x - r.right, 0); if (off < best[0]) best = [off, first + Math.max(0, Math.min(n - 1, Math.floor((x - r.left) / r.width * n)))]; }); return best[1];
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

function stepList() {                                  // all of them, under the guide's categories
  const S = BD.steps[BD.at]; if (!S) return;
  fill($("steps"), BD.groups.map(({ name, first, n }) => `<section><h3>${esc(name)}</h3><ol start="${first + 1}">${BD.steps.slice(first, first + n).map((s, k) => { const i = first + k; return `<li${s === S ? ' aria-current="step"' : ""}><button id="bs${i}" data-n="${i}">${i < BD.at ? icon("check") : "<i></i>"}<span>${esc(s.title)}</span></button></li>`; }).join("")}</ol></section>`).join(""));
}
$("steps").addEventListener("click", e => { const b = e.target.closest("[data-n]"); if (!b) return; BD.run = false; Card.back(true); if (+b.dataset.n !== BD.at) buildGo(+b.dataset.n); });
