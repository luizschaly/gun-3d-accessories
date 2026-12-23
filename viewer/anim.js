"use strict";
// Animations: playing a list of steps; a product's own animation and the assembly built from config.json.
// ------------------------------------------------------------------ animations
// An animation plays the items of a scene through a list of steps, each with a caption: parts move (at, move), fade
// (alpha: 0 hidden, about 0.2 see-through, 1 solid) and glow (hl: 1 pulses the part orange for that step). Prototypes
// write theirs in model.json ("animations"); the current products' assembly is built here from config.json.
// spec: { name, items: [{ id, group: [names], at, alpha, overlay, arrow }], steps: [{ caption, duration, hold,
//         set: { <id or group>: { at, move, alpha, hl } } }] }, with one drawn item per spec item (see playAnim).
// overlay: a copy of part of another item (a latch, a hook, a rib) drawn over it, shown only while highlighted.
// arrow: [dx, dy, dz], a pointer (a push, a pull, a press) from at; arrows show only in the steps that set them.
// Highlights also last only their step.
const A = { spec: null, list: [], states: [], ends: [], t: 0, total: 0, playing: false, last: 0, speed: 1, raf: 0, restore: null, bar: "", hand: false };      // hand: the camera was moved by hand, so it stays there
const ARROW = "#E8542F";
// An animation item's own fields, from config.json or model.json
const animItem = (i, n) => ({ id: i.id || "i" + n, group: [].concat(i.group || []), arrow: i.arrow || null, overlay: !!i.overlay, at: i.at || NOWHERE, alpha: i.alpha });
const animMesh = async i => i.arrow ? arrowMesh(i.arrow) : mesh(i.path || i.file, i);
const easeIO = x => x < 0.5 ? 2 * x * x : 1 - 2 * (1 - x) * (1 - x);
const arrowMeshes = new Map();
function arrowMesh(v) {
  const key = v.join(",");
  if (!arrowMeshes.has(key)) {
    const L = Math.hypot(...v) || 1, r = Math.min(2.6, Math.max(1.1, L * 0.045)), head = Math.min(L * 0.45, r * 4.2);
    arrowMeshes.set(key, lathe([[0, 0], [r, 0], [r, L - head], [r * 2.4, L - head], [0, L]], [NOWHERE], 20, norm(v)));
  }
  return arrowMeshes.get(key);
}
function animStates(spec) {                          // the state of every item after each step (index 0: before the first)
  const states = [spec.items.map(i => ({ at: i.at, alpha: i.arrow ? 0 : i.alpha ?? 1, hl: 0 }))];
  for (const st of spec.steps) states.push(states[states.length - 1].map((old, n) => {
    const i = spec.items[n], s = { at: old.at, alpha: i.arrow ? 0 : old.alpha, hl: 0 };
    for (const [k, ch] of Object.entries(st.set || {})) if (i.id === k || (i.group || []).includes(k)) {
      if (ch.at) s.at = ch.at;
      if (ch.move) s.at = add(s.at, ch.move);
      s.alpha = ch.alpha ?? (i.arrow && i.id === k ? 1 : s.alpha);       // an arrow named in a step shows in it
      s.hl = ch.hl ?? s.hl;
    }
    return s;
  }));
  return states;
}
function animApply() {
  const { spec, states, ends } = A;
  let k = ends.findIndex(e => A.t < e.end);
  if (k < 0) k = ends.length - 1;
  const e = ends[k], f = e.dur ? easeIO(Math.min(1, Math.max(0, (A.t - e.start) / e.dur))) : 1;
  const s0 = states[k], s1 = states[k + 1], pulse = 0.62 + 0.38 * Math.sin(A.t * 6.5);
  A.list.forEach((it, n) => {
    const a = s0[n], b = s1[n], i = spec.items[n];
    it.off = a.at.map((v, ax) => v + (b.at[ax] - v) * f);
    const hl = a.hl + (b.hl - a.hl) * f;
    if (i.overlay) { it.alpha = hl; it.glow = hl * pulse; }
    else { it.alpha = a.alpha + (b.alpha - a.alpha) * f; it.glow = hl * pulse * 0.75; }
    if (i.arrow && it.alpha > 0) {                    // arrows nudge along their direction
      const w = 3 * Math.sin(A.t * 7);
      it.off = add(it.off, norm(i.arrow).map(v => v * w));
    }
  });
  return k;
}
function animFrame(ts) {
  A.raf = 0;
  if (!A.spec) return;
  if (A.playing) {
    A.t += Math.min(0.1, A.last ? (ts - A.last) / 1000 : 0) * A.speed; A.last = ts;
    if (A.t >= A.total) { A.t = A.total; A.playing = false; }
  }
  const k = animApply();
  animBar(k); animLook(k);
  draw();
  if (A.playing) A.raf = requestAnimationFrame(animFrame);
}
// The camera follows: each step's parts, where they start and where they go, fill the view. It stays put while they still
// do so well enough, and once it was moved by hand.
function animLook(k, first) {
  if (A.hand || !first && A.look === k) return;
  A.look = k;
  const box = A.boxes[k], F = freeArea(), d = box && fitDist(box, F, cam.theta, cam.phi), in_view = box && cam.box && box[0].every((v, i) => v >= cam.box[0][i] - 1 && box[1][i] <= cam.box[1][i] + 1);
  if (box && (first || !in_view || d < 0.72 * cam.fit)) frameAll(true, box, first ? undefined : 1000);
}
function animKick() { A.last = 0; if (!A.raf) A.raf = requestAnimationFrame(animFrame); }
function animBar(k) {                                // the caption, the buttons and how far each step is
  const e = A.ends[k], state = A.playing ? "pause" : A.t >= A.total ? "restart" : "play", bars = $("animdots").children;
  if (bars[k]) bars[k].style.setProperty("--f", Math.min(1, (A.t - e.start) / (e.end - e.start)));
  if (A.bar === k + state) return;
  A.bar = k + state;
  [...bars].forEach((d, i) => { if (i !== k) d.style.setProperty("--f", i < k ? 1 : 0); d.setAttribute("aria-current", i === k ? "step" : "false"); });
  if ($("animcap").textContent !== A.spec.steps[k].caption) $("animcap").textContent = A.spec.steps[k].caption || "";
  $("animplay").innerHTML = icon(state); $("animplay").title = { pause: "Pause", restart: "Play again", play: "Play" }[state];
}
// Play spec on its items (list: the drawn items, one per spec item). restore(): what closing the animation shows again.
function playAnim(spec, list, restore) {
  stopAnim(false);
  A.spec = spec; A.list = list; A.restore = restore; A.states = animStates(spec);
  let t = 0;
  A.ends = spec.steps.map(s => { const dur = s.duration ?? 1.2, hold = s.hold ?? 1.2, e = { start: t, dur, end: t + dur + hold }; t = e.end; return e; });
  A.total = t; A.t = 0; A.playing = true; A.last = 0; A.bar = "";
  items = list; cmpItems = null;
  const box = st => list.flatMap((it, n) => spec.items[n].overlay || spec.items[n].arrow || st[n].alpha < 0.05 ? [] : [boxOf(it, st[n].at)]);
  A.boxes = spec.steps.map((_, k) => around([...box(A.states[k]), ...box(A.states[k + 1])])); A.hand = false; cam.box = null;
  $("animname").textContent = spec.name || "Animation";
  $("animdots").replaceChildren(...spec.steps.map((s, i) => {
    const b = document.createElement("button"), e = A.ends[i]; b.title = s.caption || `Step ${i + 1}`; b.style.setProperty("--d", e.end - e.start); b.setAttribute("aria-label", `Step ${i + 1}`);
    b.onclick = () => { A.t = A.ends[i].start; A.playing = true; animKick(); }; return b;
  }));
  $("anim").hidden = false; $("app").classList.add("animating"); $("animplay").focus({ preventScroll: true }); tool(); labels();
  animApply();
  animLook(0, true);
  animKick();
}
function stopAnim(restore = true) {
  if (!A.spec) return;
  if (A.raf) cancelAnimationFrame(A.raf);
  A.raf = 0; A.spec = null; A.playing = false;
  $("anim").hidden = true; $("app").classList.remove("animating"); sheetTo(); glide(); relayout();
  const r = A.restore; A.restore = null;
  if (restore && r) r();
}
$("animplay").onclick = () => { if (!A.spec) return; if (A.t >= A.total) A.t = 0; A.playing = !A.playing; animKick(); if (!A.playing) animFrame(performance.now()); };
$("animrestart").onclick = () => { if (!A.spec) return; A.t = 0; A.playing = true; animKick(); };
$("animspeed").onclick = () => { A.speed = A.speed === 1 ? 2 : A.speed === 2 ? 0.5 : 1; $("animspeed").textContent = (A.speed === 0.5 ? "½" : A.speed) + "×"; };
$("animclose").onclick = () => stopAnim(true);
addEventListener("keydown", e => {
  if (!A.spec || e.target.closest("input, select, button, summary")) return;
  if (e.key === " ") { e.preventDefault(); $("animplay").click(); } else if (e.key === "Escape") stopAnim(true);
});

// A product's own animation (config.json "animations": [{name, variants, items, steps}], the first for the chosen variant),
// in the prototypes' format with files relative to the product; an item with "rounds": true is the stand-in rounds.
const productAnim = c => (c.animations || []).find(a => !a.variants || a.variants.includes($("variant").value));
async function configAnim() {
  const c = cal, a = productAnim(c);
  if (!a || mode !== "current") return;
  status("Loading " + c.name + "…");
  let got;
  try { got = await Promise.all(a.items.map(i => i.rounds ? null : animMesh(i))); }
  catch (err) { loadFailed(err, configAnim); return; }
  if (mode !== "current" || cal !== c) return;
  status("");
  const specItems = [], list = [];
  a.items.forEach((i, n) => {
    const base = animItem(i, n);
    const drawn = !i.rounds ? [{ m: got[n], off: base.at, col: hex(i.color || (i.arrow ? ARROW : c.color)), name: i.name || "", role: i.arrow ? "arrow" : i.role || "part", overlay: base.overlay }]
      : c.holes ? roundsAt(c, c.holes.length, base.at, { role: "rounds" }) : [];                     // cases and bullets move as one
    for (const it of drawn) { specItems.push(base); list.push(it); }
  });
  playAnim({ name: a.name, items: specItems, steps: a.steps }, list, () => show(true));
}

// The current product, assembled layer by layer: each tray (or its two halves, joined), foam pads, rounds, supports and
// lids drop into place; the next layer stacks on top.
async function assemblyAnim() {
  const c = cal;
  if (!c || mode !== "current") return;
  const chosen = $("variant").value, layers = layersOf(c), sp = isOn("split", c) && c.split, st = set.stacking || {};
  status("Loading " + c.name + "…");
  let list;
  try { list = await productItems(c, c.files[chosen] ? chosen : "insert", layers); }
  catch (err) { loadFailed(err, assemblyAnim); return; }
  status("");
  list = list.concat(roundItems(c, layers, c.holes ? c.holes.length : 0));
  const drop = [0, 0, Math.max(40, (c.layer_pitch || c.height || 20) * 1.3)], steps = [];
  const specItems = list.map((it, n) => ({ id: "i" + n, at: add(it.off, drop), alpha: 0 })), id = it => "i" + list.indexOf(it);
  const step = (caption, set, duration = 1.0, hold = 0.9) => steps.push({ caption, set, duration, hold });
  const place = (caption, its, ...time) => its.length && step(caption, Object.fromEntries(its.map(it => [id(it), { at: it.off, alpha: 1 }])), ...time);
  for (let k = 0; k < layers; k++) {
    const kind = t => list.filter(it => it.layer === k && it.kind === t), tray = kind("tray"), parts = kind("part");
    const how = st.pins_per_layer ? `: the ${st.supports_per_layer} carry it, located by ${st.pins_per_layer} pins Ø${st.pin_diameter}` : "";
    const above = k ? `Layer ${k + 1} stacks on top, ${c.layer_pitch} mm higher${how}. ` : "";
    if (sp) {
      const joining = sp.joining || [[0, 22, 0], NOWHERE], aside = Math.abs(joining[0][0]), second = tray[1], [apart, ...joins] = joining.map(d => add(second.off, d));
      specItems[list.indexOf(second)].at = add(apart, drop);
      place(above + (sp.same_half ? "The first tray half." : "The front half."), [tray[0]]);
      step(`${sp.same_half ? "The second copy of the half, turned round," : "The back half"} goes end to end with it${aside ? `, ${aside} mm out of line` : ""}.`, { [id(second)]: { at: apart, alpha: 1 } });
      joins.forEach((at, i) => step(i ? "…then slide them into line until the bump clicks." : "Push the halves together…", { [id(second)]: { at, alpha: 1, hl: 1 } }, 1.2));
    } else place((above || `Layer 1: the ${c.name} insert.`).trim(), tray);
    place(parts.some(it => /foam/i.test(it.name)) ? "The foam pads drop into the recesses over the holes." :
          `The ${[...new Set(parts.map(it => it.name.toLowerCase()))].join(" and ")} go${parts.length > 1 ? "" : "es"} in.`, parts);
    place(`${c.holes ? c.holes.length : ""} rounds go in, case head down.`, kind("rounds"), 1.2);
    place(c.supports && c.supports.caption || "The supports go in.", kind("support"));
    place("Their lids close them.", kind("lid"));
  }
  steps[steps.length - 1].hold = 2.5;
  playAnim({ name: "Assembly", items: specItems, steps }, list, () => show(true));
}
