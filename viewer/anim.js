"use strict";
// Animations: playing a list of steps; a product's own animation and the assembly built from config.json.
// ------------------------------------------------------------------ animations
// An animation plays the items of a scene through a list of steps, each with a caption: parts move (at, move), fade
// (alpha: 0 hidden, about 0.2 see-through, 1 solid) and glow (hl: 1 pulses the part orange for that step). Prototypes
// write theirs in model.json ("animations"); the current products' assembly is built here from config.json.
// spec: { name, description, items: [{ id, group: [names], m (mesh) or path, at, col, name, role, alpha, overlay, arrow }],
//         steps: [{ caption, duration, hold, set: { <id or group>: { at, move, alpha, hl } } }] }
// overlay: a copy of part of another item (a latch, a hook, a rib) drawn over it, shown only while highlighted.
// arrow: [dx, dy, dz], a pointer (a push, a pull, a press) from at; arrows show only in the steps that set them.
// Highlights also last only their step.
const A = { spec: null, list: [], states: [], ends: [], t: 0, total: 0, playing: false, last: 0, speed: 1, raf: 0, restore: null, bounds: null };
const easeIO = x => x < 0.5 ? 2 * x * x : 1 - 2 * (1 - x) * (1 - x);
const arrowMeshes = new Map();
function arrowMesh(v) {
  const key = v.join(",");
  if (!arrowMeshes.has(key)) {
    const L = Math.hypot(...v) || 1, r = Math.min(2.6, Math.max(1.1, L * 0.045)), head = Math.min(L * 0.45, r * 4.2);
    arrowMeshes.set(key, lathe([[0, 0], [r, 0], [r, L - head], [r * 2.4, L - head], [0, L]], [[0, 0, 0]], 20, v));
  }
  return arrowMeshes.get(key);
}
function animStates(spec) {                          // the state of every item after each step (index 0: before the first)
  const match = (i, k) => i.id === k || (i.group || []).includes(k);
  const states = [spec.items.map(i => ({ at: i.at.slice(), alpha: i.arrow ? 0 : i.alpha ?? 1, hl: 0 }))];
  for (const st of spec.steps) {
    const next = states[states.length - 1].map((s, n) => ({ at: s.at.slice(), alpha: spec.items[n].arrow ? 0 : s.alpha, hl: 0 }));
    for (const [k, ch] of Object.entries(st.set || {})) spec.items.forEach((i, n) => {
      if (!match(i, k)) return;
      const s = next[n];
      if (ch.at) s.at = ch.at.slice();
      if (ch.move) s.at = s.at.map((v, a) => v + ch.move[a]);
      if (ch.alpha !== undefined) s.alpha = ch.alpha;
      if (ch.hl !== undefined) s.hl = ch.hl;
      if (i.arrow && ch.alpha === undefined && i.id === k) s.alpha = 1;   // an arrow named in a step shows in it
    });
    states.push(next);
  }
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
      const L = Math.hypot(...i.arrow) || 1, w = 3 * Math.sin(A.t * 7);
      it.off = it.off.map((v, ax) => v + i.arrow[ax] / L * w);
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
  animBar(k);
  draw();
  if (A.playing) A.raf = requestAnimationFrame(animFrame);
}
function animKick() { A.last = 0; if (!A.raf) A.raf = requestAnimationFrame(animFrame); }
function animBar(k) {
  const st = A.spec.steps[k] || {};
  $("animcap").textContent = st.caption || "";
  $("animstep").textContent = `${k + 1} / ${A.spec.steps.length}`;
  $("animplay").textContent = A.playing ? "⏸" : A.t >= A.total ? "↻" : "▶";
  $("animplay").title = A.playing ? "Pause" : A.t >= A.total ? "Play again" : "Play";
  [...$("animdots").children].forEach((d, i) => d.setAttribute("aria-current", i === k));
}
// Play spec on its items (list: the drawn items, one per spec item). restore(): what closing the animation shows again.
function playAnim(spec, list, restore) {
  stopAnim(false);
  A.spec = spec; A.list = list; A.restore = restore; A.states = animStates(spec);
  let t = 0;
  A.ends = spec.steps.map(s => { const dur = s.duration ?? 1.2, hold = s.hold ?? 1.2, e = { start: t, dur, end: t + dur + hold }; t = e.end; return e; });
  A.total = t; A.t = 0; A.playing = true; A.last = 0;
  items = list; cmpItems = null;
  // frame every state the animation passes through
  const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
  for (const st of A.states) list.forEach((it, n) => {
    const i = spec.items[n];
    if (i.overlay || i.arrow || st[n].alpha < 0.05) return;
    for (let a = 0; a < 3; a++) { lo[a] = Math.min(lo[a], it.m.min[a] + st[n].at[a]); hi[a] = Math.max(hi[a], it.m.max[a] + st[n].at[a]); }
  });
  $("animname").textContent = spec.name || "Animation";
  $("animdots").replaceChildren(...spec.steps.map((s, i) => {
    const b = document.createElement("button"); b.title = s.caption || `Step ${i + 1}`; b.setAttribute("aria-label", `Step ${i + 1}`);
    b.onclick = () => { A.t = A.ends[i].start; A.playing = true; animKick(); }; return b;
  }));
  $("anim").hidden = false; document.body.classList.add("animating");
  labels(`<b>${esc(spec.name || "Animation")}</b>${spec.label ? " · " + esc(spec.label) : ""}`);
  animApply();
  frameAll(true, lo[0] <= hi[0] ? [lo, hi] : null);
  cam.dist *= 0.82;                                   // the whole path is framed: a little closer still keeps it in view
  animKick();
}
function stopAnim(restore = true) {
  if (!A.spec) return;
  if (A.raf) cancelAnimationFrame(A.raf);
  A.raf = 0; A.spec = null; A.playing = false;
  $("anim").hidden = true; document.body.classList.remove("animating");
  const r = A.restore; A.restore = null;
  if (restore && r) r();
}
$("animplay").onclick = () => { if (!A.spec) return; if (A.t >= A.total) A.t = 0; A.playing = !A.playing; animKick(); if (!A.playing) animFrame(performance.now()); };
$("animrestart").onclick = () => { if (!A.spec) return; A.t = 0; A.playing = true; animKick(); };
$("animspeed").onclick = () => { A.speed = A.speed === 1 ? 2 : A.speed === 2 ? 0.5 : 1; $("animspeed").textContent = (A.speed === 0.5 ? "½" : A.speed) + "×"; };
$("animclose").onclick = () => stopAnim(true);
addEventListener("keydown", e => {
  if (!A.spec || e.target.closest("input, select, textarea")) return;
  if (e.key === " ") { e.preventDefault(); $("animplay").click(); } else if (e.key === "Escape") stopAnim(true);
});

// A product's own animation (config.json "animations": [{name, variants, items, steps}], the first for the chosen variant),
// in the prototypes' format with files relative to the product; an item with "rounds": true is the stand-in rounds.
const productAnim = c => (c.animations || []).find(a => !a.variants || a.variants.includes($("variant").value));
async function configAnim() {
  const c = cal, a = productAnim(c);
  if (!a || mode !== "current") return;
  status("Loading " + c.name + "…");
  const rounds = c.holes ? roundMeshes(c, c.holes.length) : null;
  let got;
  try { got = await Promise.all(a.items.map(i => i.arrow ? arrowMesh(i.arrow) : i.rounds ? rounds : mesh(i.file, !!i.flip, null, !!i.stand))); }
  catch (err) { status("Could not load the models: " + err.message, 6000); return; }
  if (mode !== "current" || cal !== c) return;
  status("");
  const specItems = [], list = [];
  a.items.forEach((i, n) => {
    const base = { id: i.id || "i" + n, group: [].concat(i.group || []), arrow: i.arrow || null, overlay: !!i.overlay, at: i.at || [0, 0, 0], alpha: i.alpha };
    const add = (m, col, role) => { specItems.push(base); list.push({ m, off: base.at.slice(), col, name: i.name || "", role, overlay: base.overlay }); };
    if (i.rounds) { if (rounds) { add(rounds[0], BRASS, "rounds"); add(rounds[1], COPPER, "rounds"); } }   // cases and bullets move as one
    else add(got[n], hex(i.color || (i.arrow ? "#E8542F" : c.color)), i.arrow ? "arrow" : i.role || "part");
  });
  playAnim({ name: a.name, label: `${c.name}, ${$("variant").selectedOptions[0] ? $("variant").selectedOptions[0].text.toLowerCase() : ""}`, items: specItems, steps: a.steps },
           list, () => show(true));
}

// The current product, assembled layer by layer: each tray (or its two halves, joined), posts, foam pads, rounds,
// cassettes and lids drop into place; the next layer stacks on top.
async function assemblyAnim() {
  const c = cal;
  if (!c || mode !== "current") return;
  const chosen = $("variant").value, variant = c.files[chosen] ? chosen : "insert", layers = c.layer_pitch ? +$("layers").value : 1;
  const split = splitOn(c), sp = split && c.split;
  status("Loading " + c.name + "…");
  let list;
  try { list = await productItems(c, variant, layers, $("posts").checked, $("cas").checked, split); }
  catch (err) { status("Could not load the models: " + err.message, 6000); return; }
  status("");
  list = list.concat(roundItems(c, layers, c.holes ? c.holes.length : 0));
  const drop = Math.max(40, (c.layer_pitch || c.height || 20) * 1.3), up = v => [v[0], v[1], v[2] + drop];
  const spec = { name: "Assembly", label: `${c.name}, ${layers} layer${layers > 1 ? "s" : ""}${split ? ", split" : ""}`, items: [], steps: [] };
  list.forEach((it, n) => { it.id = "i" + n; spec.items.push({ id: it.id, at: up(it.off), alpha: 0 }); });
  const ids = f => list.filter(f).map(it => it.id);
  const place = (sel, extra = {}) => Object.fromEntries(sel.map(id => { const it = list.find(x => x.id === id); return [id, { at: it.off, alpha: 1, ...extra }]; }));
  const step = (caption, set, duration = 1.0, hold = 0.9) => set && Object.keys(set).length && spec.steps.push({ caption, set, duration, hold });
  for (let k = 0; k < layers; k++) {
    const st = set.stacking || {}, how = c.post_sockets ? ": it rests on the stack posts" : st.pins_per_layer ? `: the ${st.supports_per_layer || "cassettes"} carry it, located by ${st.pins_per_layer} pins Ø${st.pin_diameter}` : "";
    const L = f => ids(it => it.layer === k && f(it)), above = k ? `Layer ${k + 1} stacks on top, ${c.layer_pitch} mm higher${how}. ` : "";
    if (sp) {
      const j = sp.joining || [[0, 22, 0], [0, 0, 0]], first = L(it => it.kind === "tray" && !it.half), second = L(it => it.kind === "tray" && it.half);
      const sec = list.find(it => second.includes(it.id)), at0 = sec.off.map((v, a) => v + j[0][a]);
      spec.items.find(i => i.id === sec.id).at = up(at0);
      step(above + (sp.same_half ? "The first tray half." : "The front half."), place(first));
      step(sp.same_half ? `The second copy of the half, turned round, goes end to end with it${j[0][0] ? `, ${Math.abs(j[0][0])} mm out of line` : ""}.`
                        : `The back half goes end to end with it${j[0][0] ? `, ${Math.abs(j[0][0])} mm out of line` : ""}.`,
           { [sec.id]: { at: at0, alpha: 1 } });
      j.slice(1).forEach((d, i) => step(i === 0 ? "Push the halves together…" : "…then slide them into line until the bump clicks.",
        { [sec.id]: { at: sec.off.map((v, a) => v + d[a]), alpha: 1, hl: 1 } }, 1.2, 0.9));
    } else step((above + (k ? "" : `Layer 1: the ${c.name} insert.`)).trim(), place(L(it => it.kind === "tray")));
    step("Stack posts go into the corner sockets; the next layer rests on them.", place(L(it => it.kind === "post")));
    const parts = list.filter(it => it.layer === k && it.kind === "part");
    if (parts.length) step(parts.some(it => /foam/i.test(it.name)) ? "The foam pads drop into the recesses over the holes." :
                           `The ${[...new Set(parts.map(it => it.name.toLowerCase()))].join(" and ")} go${parts.length > 1 ? "" : "es"} in.`, place(parts.map(it => it.id)));
    const r = L(it => it.kind === "rounds");
    step(`${c.holes ? c.holes.length : ""} rounds go in, case head down.`, place(r), 1.2, 0.9);
    step(c.supports ? c.supports.caption || "The supports go in." : "The silica gel cassettes drop into their pockets.", place(L(it => it.kind === "cassette")));
    step("Their lids close them.", place(L(it => it.kind === "lid")));
  }
  if (!spec.steps.length) return;
  spec.steps[spec.steps.length - 1].hold = 2.5;
  const back = () => show(true);
  playAnim(spec, list, back);
}
