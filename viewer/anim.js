"use strict";
// Putting it together: a scene's parts through a list of steps, for the Build it page (build.js plays them); a product's own
// animation, or the assembly built from config.json.
// ------------------------------------------------------------------ animations
// An animation plays the items of a scene through a list of steps, each with a caption: parts move (at, move), fade
// (alpha: 0 hidden, about 0.2 see-through, 1 solid) and glow (hl: 1 pulses the part orange for that step). They
// come from the product's config.json ("animations"), or are built here: the trays' assembly.
// spec: { name, items: [{ id, group: [names], at, from, alpha, overlay, arrow, hinge, tilt, turns, locks, free }], steps: [{ caption, duration, hold, look, near,
//         set: { <id or group>: { at, move, tilt, lean, free, alpha, once, hl } } }] }, with one drawn item per spec item (see animSet).
// from: how far from at it starts; at is then its place in the finished thing, and hinge, turns and locks are told there. set: or a list of them, one after the other, each in the step's duration.
// tilt: degrees about the x axis through hinge, a point of the part. lean: [degrees, y, z], everything named tips about the line along x through there, whatever else it does: below 0 back. free: how far a knob is turned, 0 to 1, for what turns with it or is drawn in (turns, locks: knobTurn(), stack.js). look: from where a step is seen, [round, up], until another says otherwise; near: the ids and groups that fill the view. A move in
// the list can have either, for what comes from then on. glide: the moves run into one another. once: what appears in it is there at once, not faded in.
// overlay: a copy of part of another item (a latch, a hook, a rib) drawn over it, shown only while highlighted.
// arrow: [dx, dy, dz], a pointer (a push, a pull, a press) from at; arrows show only in the steps that set them.
// Highlights also last only their step, or their part of one.
const A = { spec: null, list: [], states: [], ends: [], views: [], view: null, acts: [], t: 0, hand: false, look: null };      // hand: the camera was moved by hand; look: where a step has turned it, view: the one of A.views it follows
const ARROW = "#E8542F";
// An animation item's own fields
const animItem = (i, n) => ({ id: i.id || "i" + n, group: [].concat(i.group || []), arrow: i.arrow || null, overlay: !!i.overlay, at: i.at || NOWHERE, alpha: i.alpha, tilt: i.tilt || 0, hinge: i.hinge && sub(i.hinge, i.at || NOWHERE), free: i.free || 0, ...((i.turns || i.locks) && { turns: i.turns, locks: i.locks }) });
const animMesh = async i => i.arrow ? arrowMesh(i.arrow) : i.lathe ? lathe(i.lathe, i.spots || [NOWHERE], 24, i.dir) : i.box ? boxMesh(i.box) : mesh(i.file, i);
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
const boxMeshes = new Map();
function boxMesh([W, D, H]) {                          // from its corner: a print bed, or the wall behind
  const c = i => [i & 1 ? W : 0, i & 2 ? D : 0, i & 4 ? H : 0], v = [[0, 2, 3, 1], [4, 5, 7, 6], [0, 1, 5, 4], [2, 6, 7, 3], [0, 4, 6, 2], [1, 3, 7, 5]].flatMap(([p, q, r, s]) => [p, q, r, p, r, s]).flatMap(c);
  const key = [W, D, H].join(); if (!boxMeshes.has(key)) boxMeshes.set(key, finish(new Float32Array(v))); return boxMeshes.get(key);
}
const movesOf = st => [].concat(st.set || {});
function animStates(spec) {                          // for each step the state of every item before it, and after each of its moves
  let now = spec.items.map(i => ({ at: i.at, alpha: i.arrow ? 0 : i.alpha ?? 1, tilt: i.tilt || 0, lean: [0, 0, 0], free: i.free || 0, hl: 0 }));
  return spec.steps.map(st => [now, ...movesOf(st).map(set => now = now.map((old, n) => {
    const i = spec.items[n], s = { at: old.at, alpha: i.arrow ? 0 : old.alpha, tilt: old.tilt, lean: old.lean, free: old.free, hl: 0 };
    for (const [k, ch] of Object.entries(set)) if (i.id === k || (i.group || []).includes(k)) {
      if (ch.at) s.at = ch.at;
      if (ch.move) s.at = add(s.at, ch.move);
      s.tilt = ch.tilt ?? s.tilt; s.lean = ch.lean ?? s.lean; s.free = ch.free ?? s.free;
      s.alpha = ch.alpha ?? (i.arrow && i.id === k ? 1 : s.alpha);       // an arrow named in a step shows in it
      s.hl = ch.hl ?? s.hl; s.once = !!ch.once;
    }
    return s;
  }))]);
}
// A drawn item where it is, at off: leaning by tilt, or all of it by lean, its knob turned so far. turns is told where the part is at home
function animPut(it, i, off, { tilt, lean: [deg, y, z], free }) {
  const about = (c, deg) => { const R = turned([1, 0, 0], deg); return { R, t: sub(c, carry({ R, t: NOWHERE }, c)) }; };
  it.off = off; let body; if (i.hinge) body = about(add(i.hinge, off), tilt);
  if (deg) { const all = about([0, y, z], deg); body = body ? { R: turned([1, 0, 0], tilt + deg), t: carry(all, body.t) } : all; }
  if (i.turns || i.locks) knobTurn(it, free, body); else it.body = body;
}
function animApply() {
  const { spec, states, ends } = A;
  let k = ends.findIndex(e => A.t < e.end);
  if (k < 0) k = ends.length - 1;
  const e = ends[k], n = states[k].length - 1, gone = e.dur ? Math.max(0, (A.t - e.start) / e.dur) : n, glide = spec.steps[k].glide, m = glide ? n * easeIO(Math.min(1, gone / n)) : gone, i = Math.min(n - 1, Math.floor(m)), g = Math.min(1, m - i), f = glide ? g : easeIO(g);      // move i of its n
  const s0 = states[k][i], s1 = states[k][i + 1], pulse = 0.62 + 0.38 * Math.sin(A.t * 6.5);
  A.list.forEach((it, n) => {
    const a = s0[n], b = s1[n], i = spec.items[n];
    const mid = (v, w) => v + (w - v) * f; animPut(it, i, a.at.map((v, ax) => mid(v, b.at[ax])), { tilt: mid(a.tilt, b.tilt), lean: [mid(a.lean[0], b.lean[0]), ...(b.lean[0] ? b : a).lean.slice(1)], free: mid(a.free, b.free) });
    const hl = a.hl + (b.hl - a.hl) * f;
    if (i.overlay) { it.alpha = hl; it.glow = hl * pulse; }
    else { it.alpha = b.once ? b.alpha : a.alpha + (b.alpha - a.alpha) * f; it.glow = hl * pulse * 0.75; }
    if (i.arrow && it.alpha > 0) {                    // arrows nudge along their direction
      const w = 3 * Math.sin(A.t * 7);
      it.off = add(it.off, norm(i.arrow).map(v => v * w));
    }
  });
  return k;
}
// The camera follows: each step's parts, where they start and where they go, fill the view. It stays put while they still
// do so well enough. Where a hand put it, it stays while what the step is about is in view and not too small; its angle
// is kept either way, unless the step is to be seen from another side than the one before. At a step's end: only where they end up.
const viewAt = k => A.views[k].findLast(v => A.t >= v.start) || A.views[k][0];
function animLook(k, first) {
  const v = viewAt(k), rest = A.t >= A.ends[k].end - 0.01, box = rest ? v.rest : v.box, turns = v.look && String(v.look) !== String(A.look); A.view = v; if (!box) return;
  if (turns) { A.look = v.look; A.hand = false; frameAll(false, box, first ? undefined : 1000, v.look); return; }
  const seen = cam.box && box[0].every((v, i) => v >= cam.box[0][i] - 1 && box[1][i] <= cam.box[1][i] + 1), fit = fitDist(box, freeArea(), cam.theta, cam.phi);
  if (!first && seen && (A.hand ? fit > 0.5 * cam.dist && (!A.acts[k] || inRoom(A.acts[k]) > 0.7) : fit >= 0.8 * cam.fit)) return;
  A.hand = false; frameAll(true, box, first ? undefined : 1000);
}
// The items (list: one per spec item) and steps to play; animApply() then puts them where they are at A.t, in seconds
function animSet(spec, list) {
  let t = 0; const states = animStates(spec), where = (n, s) => { animPut(list[n], spec.items[n], s.at, s); return boxOf(list[n]); }, box = (st, near) => list.flatMap((it, n) => { const i = spec.items[n]; return i.overlay || i.arrow || st[n].alpha < 0.05 || near && !near.some(k => i.id === k || i.group.includes(k)) ? [] : [where(n, st[n])]; });
  const ends = spec.steps.map((s, k) => { const dur = s.duration ?? 1.2, e = { start: t, dur, end: t + dur * (states[k].length - 1) + (s.hold ?? 1.2) }; t = e.end; return e; });
  const acts = states.map(all => {                     // what a step is about: the parts it points out, or those that move or appear
    const a = all[0], b = all[all.length - 1], solid = list.map((_, n) => n).filter(n => !spec.items[n].arrow), lit = solid.filter(n => b[n].hl), moved = solid.filter(n => !spec.items[n].overlay && b[n].alpha > 0.05 && (b[n].alpha > a[n].alpha || b[n].at.some((v, i) => v !== a[n].at[i])));
    return around((lit.length ? lit : moved).map(n => where(n, b[n])));
  });
  let look = null; const views = spec.steps.map((st, k) => {      // from where a step is seen, and what then fills the view: [{start, look, box, rest}], one more for each of its moves that says so
    const sets = movesOf(st), at = [...sets.keys()].filter(m => !m || sets[m].look || sets[m].near), near = m => sets[m]?.near || (m ? null : st.near);
    return (at.length ? at : [0]).map((m, i) => { look = m && sets[m].look || !m && st.look || look; const all = states[k].slice(m, (at[i + 1] ?? sets.length) + 1); return { start: ends[k].start + m * ends[k].dur, look, box: around(all.flatMap(s => box(s, near(m)))), rest: around(box(all[all.length - 1], near(m))) }; });
  });
  Object.assign(A, { spec, list, states, ends, acts, views, t: 0, hand: false, look: null, view: null });
}

// A product's own animation (config.json "animations": [{name, items, steps}], the first for the chosen variant), in the format above with files relative to the product. An item or a step with "variants" is only for
// those, one with a "front" for that front (withFront(), stack.js, leaves the other's out). An item with "rounds": true is the stand-in rounds; with "places" it is there as often, so far from its place; "like": [ids and groups] stands for
// a copy of each of those, whole and in its place, so far away. Without a file:
// "lathe": [[radius, height], ...], round about "dir", at each of its "spots", or a "box": [wide, deep, high]
const productAnim = c => { const v = $("variant").value, mine = r => !r.variants || r.variants.includes(v), a = (c.animations || []).find(mine); return a && { ...a, items: a.items.filter(mine), steps: a.steps.filter(mine) }; };
async function ownAssembly(c, a) {                     // -> [spec, its items]
  const items = a.items.flatMap(i => i.like ? a.items.filter(j => !j.like && [j.id].concat(j.group).some(k => i.like.includes(k))).map(j => ({ ...j, ...i, from: null, hinge: null, tilt: 0 })) : i);
  const got = await Promise.all(items.map(i => i.rounds ? null : animMesh(i))), specItems = [], list = [];
  items.forEach((i, n) => {
    for (const by of i.places || [NOWHERE]) {
      const base = animItem(i, n), home = add(base.at, by), start = add(home, i.from || NOWHERE);
      const drawn = !i.rounds ? [{ m: got[n], off: start, col: hex(i.color || (i.arrow ? ARROW : c.color)), name: i.name || "", role: i.arrow ? "arrow" : "", overlay: base.overlay, ...(base.turns || base.locks ? { part: { turns: base.turns, locks: base.locks, at: base.at } } : {}) }]
        : c.holes ? roundsAt(c, c.holes.length, start) : [];                     // cases and bullets move as one
      for (const it of drawn) { specItems.push({ ...base, home, at: start, file: i.file }); list.push(it); }
    }
  });
  return [{ name: a.name, items: specItems, steps: a.steps }, list];
}

// The current product, assembled layer by layer: each tray (or its two halves, joined), foam pads, rounds, supports and
// lids drop into place; the next layer stacks on top.
async function trayAssembly(c, variant, layers) {      // -> [spec, its items]
  const sp = isOn("split", c) && c.split, st = set.stacking || {}, list = (await productItems(c, variant, layers, laid(c))).concat(roundItems(c, layers, c.holes ? c.holes.length : 0));
  const drop = [0, 0, Math.max(40, (c.layer_pitch || c.height || 20) * 1.3)], steps = [];
  const specItems = list.map((it, n) => ({ id: "i" + n, at: add(it.off, drop), alpha: 0 })), id = it => "i" + list.indexOf(it);
  const step = (told, set, duration = 1.0, hold = 0.9) => { const [caption, short] = [].concat(told); steps.push({ caption, short, set, duration, hold }); };      // told: the caption, or [it, what the card shows of it]
  const place = (caption, its, ...time) => its.length && step(caption, Object.fromEntries(its.map(it => [id(it), { at: it.off, alpha: 1 }])), ...time);
  for (let k = 0; k < layers; k++) {
    const kind = t => list.filter(it => it.layer === k && it.kind === t), tray = kind("tray"), parts = kind("part");
    const how = st.pins_per_layer ? `: the ${st.supports_per_layer} carry it, located by ${st.pins_per_layer} pins Ø${st.pin_diameter}` : "";
    const above = k ? `Layer ${k + 1} stacks on top, ${c.layer_pitch} mm higher${how}. ` : "";
    const higher = above && (st.supports_per_layer ? `The ${st.supports_per_layer} carry it.` : `It stands ${c.layer_pitch} mm higher.`);
    if (sp) {
      const joining = sp.joining || [[0, 22, 0], NOWHERE], aside = Math.abs(joining[0][0]), second = tray[1], [apart, ...joins] = joining.map(d => add(second.off, d));
      specItems[list.indexOf(second)].at = add(apart, drop);
      place([above + (above ? "First one half of the tray." : "Set down one half of the tray: its pins and pockets face up."), higher], [tray[0]]);
      step([`The other half goes end to end with it: ${sp.same_half ? "the same print, turned round" : "the back half"}${aside ? `, ${aside} mm out of line` : ""}.`, `It is ${sp.same_half ? "the same print, turned round" : "the back half"}${aside ? `, ${aside} mm out of line` : ""}.`], { [id(second)]: { at: apart, alpha: 1 } });
      joins.forEach((at, i) => step([i ? "Slide them into line until the bump clicks: now nothing moves them sideways, apart, or up and down. Slide them back to separate them." : `Push the halves together: ${aside ? `still ${aside} mm out of line, so each one's hook runs into the other's tunnel` : "until they meet"}.`].concat(i ? [] : aside ? `They are still ${aside} mm out of line, so each one's hook runs into the other's tunnel.` : "They meet all along their edges."), { [id(second)]: { at, alpha: 1, hl: 1 } }, 1.2));
    } else place([(above || `Set down the first tray: ${st.pins_per_layer ? "the pins at its ends and the pocket in the middle face up" : c.name}.`).trim(), higher], tray);
    const foam = parts.some(it => /foam/i.test(it.name));
    place(foam ? "The foam pads drop into the recesses: they are a little smaller, so a worn one lifts out and a new one is cut." :
          `The ${[...new Set(parts.map(it => it.name.toLowerCase()))].join(" and ")} go${parts.length > 1 ? "" : "es"} in.`, parts);
    place([`${c.holes ? c.holes.length : ""} rounds go in, case head down: they stand on the floor, and the ${foam ? "foam holds" : "holes hold"} them upright.`, `They stand on the floor, case head down, and the ${foam ? "foam holds" : "holes hold"} them upright.`], kind("rounds"), 1.2);
    place(c.supports && c.supports.caption || "The supports go in.", kind("support"));
    place(c.supports && c.supports.silica_g_per_layer ? "The lid closes the cassette: fill it with silica beads first, about 85 % full. The caliber stands on the lid." : "The lids go on.", kind("lid"));
  }
  return [{ name: "Assembly", items: specItems, steps }, list];
}
