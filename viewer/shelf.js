"use strict";
// The Playground's Stress: what every frame of the wall, its runners and its drawers carry, all of them full (stress.js works those out), standing on a table or on a
// shelf, whose board bends. The board is a beam on a support at each end, loaded by each column over its width and by itself: pushed, bent and sagging
// as the beam formulas say. Frames stand on the board all along their length, so its bend hardly loads them; they are drawn
// going along with it. Flags in the playground's address: "stress" on a table, "on:<board><thickness, mm>" on a shelf, "limit": red is what breaks it.
const BOARDS = {                                       // typical figures: stiffness and what breaks it, MPa; kg/m³; how much more it sags after years
  chip: { name: "Chipboard", E: 2000, breaks: 12, dense: 650, creep: 2.2 }, mdf: { name: "MDF", E: 2700, breaks: 25, dense: 740, creep: 2.2 },
  ply: { name: "Plywood", E: 7000, breaks: 35, dense: 600, creep: 0.8 }, pine: { name: "Pine", E: 9000, breaks: 35, dense: 480, creep: 0.6 },
};
// busy: it is being worked out, again: once more after that, failed: it couldn't be, said: the verdict told last
const SH = { on: false, flat: true, board: "chip", thick: 18, token: 0, busy: false, again: false, failed: false, said: "", items: [], res: null, big: 0, top: 10 };
const shelfFlag = () => SH.on && [SH.flat ? "stress" : `on:${SH.board}${SH.thick}`, ST.limit && "limit"].filter(Boolean).join();
function shelfRead(flag, flat) { const m = /^([a-z]+)([\d.]+)$/.exec(flag), board = !!m && Object.hasOwn(BOARDS, m[1]); SH.on = board || flat; if (SH.on) SH.flat = !board; if (board) { SH.board = m[1]; SH.thick = Math.max(3, Math.min(60, +m[2])); } shelfSwitch(); }
function shelfSwitch() { $("pload").checked = SH.on; $("pstand").value = SH.flat ? "flat" : "shelf"; $("pstandl").hidden = $("wcolours").hidden = !SH.on; sync(); }

// A beam from 0 to L, mm, on a support at each end. loads: [[from, to, N], …] -> at every step: how far it is down, mm, and its stress
function beam(L, deep, thick, { E, breaks, dense }, loads) {
  const n = 240, dx = L / n, I = deep * thick ** 3 / 12, own = dense * 9.81e-9 * deep * thick, q = Float64Array.from({ length: n }, (_, i) => own * dx + loads.reduce((s, [a, b, w]) => s + w * Math.max(0, Math.min(b, (i + 1) * dx) - Math.max(a, i * dx)) / (b - a), 0));
  const all = q.reduce((a, b) => a + b, 0), right = q.reduce((s, w, i) => s + w * (i + 0.5) * dx, 0) / L, M = new Float64Array(n + 1), down = new Float64Array(n + 1); let V = all - right;
  for (let i = 0; i < n; i++) { M[i + 1] = M[i] + (V - q[i] / 2) * dx; V -= q[i]; }
  let slope = 0; for (let i = 1; i <= n; i++) { slope += (M[i - 1] + M[i]) / 2 * dx / (E * I); down[i] = down[i - 1] + slope * dx - (M[i - 1] + M[i]) / 2 * dx * dx / (E * I) / 2; }      // M = −E·I·w″, twice summed up, then turned so that both ends are at 0
  const end = down[n]; for (let i = 0; i <= n; i++) down[i] = end * i / n - down[i];
  const mpa = Float64Array.from(M, m => m * thick / 2 / I), at = arr => x => { const t = Math.max(0, Math.min(n - 1e-6, x / dx)), k = Math.floor(t); return arr[k] + (arr[k + 1] - arr[k]) * (t - k); };
  return { sag: Math.max(...down), mpa: Math.max(...mpa), share: Math.max(...mpa) / breaks, all, down: at(down), stress: at(mpa) };
}
// The board's place: the shelf's own width and depth when given, else a little more than the wall
function shelfPlace() {
  const [lo, hi] = playOutline(), S = PL.shelf, W = S ? S[0] : Math.max(600, Math.ceil((hi[0] - lo[0] + 20) / 100) * 100), D = S ? S[1] : Math.ceil((hi[1] - lo[1] + 10) / 10) * 10;
  return { x: S ? lo[0] : (lo[0] + hi[0] - W) / 2, y: S ? lo[1] : (lo[1] + hi[1] - D) / 2, z: lo[2], W, D };
}
// Its front and its rear edge, as a column of that row has them, for columnSum(); undefined on a table, which goes on
const shelfEdges = j => { if (!SH.on || SH.flat || !PL.boxes.length) return; const { y, D } = shelfPlace(); return j ? [2 * PL.dims.wy - y - D, 2 * PL.dims.wy - y] : [y, y + D]; };
function boardItem(at, B) {                            // drawn in slices, so that it can bend
  const { x, y, z, W, D } = at, n = 48, T = SH.thick, v = [], quad = (a, b, c, d) => v.push(...a, ...b, ...c, ...a, ...c, ...d);
  for (let i = 0; i < n; i++) {
    const p = x + W * i / n, q = x + W * (i + 1) / n;
    quad([p, y, z], [q, y, z], [q, y + D, z], [p, y + D, z]); quad([p, y + D, z - T], [q, y + D, z - T], [q, y, z - T], [p, y, z - T]);
    quad([p, y, z - T], [q, y, z - T], [q, y, z], [p, y, z]); quad([q, y + D, z - T], [p, y + D, z - T], [p, y + D, z], [q, y + D, z]);
  }
  quad([x, y + D, z - T], [x, y, z - T], [x, y, z], [x, y + D, z]); quad([x + W, y, z - T], [x + W, y + D, z - T], [x + W, y + D, z], [x + W, y, z]);
  const m = finish(new Float32Array(v)), l = new Float32Array(v.length / 3 * 4);
  for (let i = 0, o = 0; i < v.length; i += 3, o += 4) { const s = B.stress(v[i] - x) / BOARDS[SH.board].breaks; l[o + 2] = -B.down(v[i] - x); l[o + 3] = s >= 1 ? 2 : Math.min(1, s / ST.top); }
  return { m, off: NOWHERE, col: hex(HEAT[0]), name: "Board", board: true, felt: { id: ++felts, buf: buffer(l) } };
}
function props({ x, y, z, W, D }) {                    // what holds it at both ends
  return [x + 6, x + W - 6].map(p => {
    const v = [], a = [p - 6, y + 4, z - SH.thick - 34], b = [p + 6, y + D - 4, z - SH.thick], c = i => [i & 1 ? b[0] : a[0], i & 2 ? b[1] : a[1], i & 4 ? b[2] : a[2]];
    for (const [p, q, r, s] of [[0, 2, 3, 1], [4, 5, 7, 6], [0, 1, 5, 4], [2, 6, 7, 3], [0, 4, 6, 2], [1, 3, 7, 5]]) v.push(...c(p), ...c(q), ...c(r), ...c(p), ...c(r), ...c(s));
    return { m: finish(new Float32Array(v)), off: NOWHERE, col: SLATE, name: "Support", board: true };
  });
}

// ------------------------------------------------------------------ working it out
const shelfSoon = () => { if (!SH.on) return; if (SH.busy) SH.again = true; else shelfRun(); };
async function shelfRun() {
  const t = SH.token; SH.busy = true; SH.again = SH.failed = false; shelfSays();
  const first = !SH.res;
  try {
    const boxes = PL.boxes, cols = new Map(), tied = playTied(); for (const b of boxes) cols.set(b.key, [...(cols.get(b.key) || []), b]);
    const plans = new Map(await Promise.all(boxes.map(async b => [b, await framePlan(b.frame)]))), felt = new Map(), loads = [], mids = new Map();
    const parts = new Set([...plans.values()].flatMap(P => [P.frame, P.runner, ...P.drawers.map(D => D.model)])), say = () => { const n = [...parts].filter(M => !M.m).length; if (t === SH.token) status(n ? `Working out the stress, ${parts.size - n} of ${parts.size} parts…` : ""); };
    const at = boxes.length ? shelfPlace() : null; CREW.made = say; say();
    await Promise.all([...cols.values()].map(async col => {
      const { key } = col[0], pull = tied && playVerdict(key).at_the_tie_n || 0, ends = columnEnds(PL.acc, tied, playHandled(PL, col.length)), res = await boxColumn(col.map(b => ({ P: plans.get(b), out: b.drawers.map(({ d }) => outAt(d.open)) })), { ...ends, tie: pull }), [a, b] = col[0].aabb;
      col.forEach((box, k) => { const P = plans.get(box), { frame, drawers, runners } = res.parts[k], of = n => ({ n, c: P.drawers[n].c, out: outAt(box.drawers[n].d.open) });
        felt.set(box, [judged({ box, part: "frame" }, P.frame, frame), ...drawers.map((r, n) => judged({ box, part: "drawer", ...of(n) }, P.drawers[n].model, r)), ...runners.flatMap((two, n) => two.map((r, i) => judged({ box, part: "runner", side: i ? -1 : 1, ...of(n) }, P.runner, r)))]); });
      mids.set(key, res.mid); loads.push([a[0], b[0], res.under]);
    }));
    if (t !== SH.token || mode !== "playground" || !SH.on) return;
    status(""); if (boxes !== PL.boxes) { SH.again = true; return; }
    const B = at && !SH.flat && beam(at.W, at.D, SH.thick, BOARDS[SH.board], loads.map(([a, b, w]) => [a - at.x, b - at.x, w]));
    SH.res = { boxes, at, B, felt, mids, load: loads.reduce((s, l) => s + l[2], 0) }; shelfShow(); if (first) frameAll(true);
  } catch (e) { if (t === SH.token && e !== STALE) { console.warn(e); shelfDrop(); Object.assign(SH, { failed: true, res: null }); LOOK.floor = null; LOOK.bend = 0; $("msvg").innerHTML = ""; playScene(); status("Couldn’t work out the stress", 0, () => { SH.again = false; shelfSoon(); }); } }
  finally { if (t === SH.token) { SH.busy = false; if (SH.again && !SH.failed) shelfRun(); else { shelfSays(); shelfTell(); } } }
}
function shelfShow() {                                 // the board, and every frame's and tray's own in place of the plain ones
  const { boxes, at, B, felt } = SH.res; if (boxes !== PL.boxes) return;      // the wall changed since: it is being worked out
  shelfDrop(); if (!at) { playScene(); return; }
  const all = [...felt.values()].flat(), D = PL.dims, board = B ? x => -B.down(x - at.x) : () => 0, most = B ? B.share : 0; SH.worst = all.reduce((a, b) => b.share > a.share ? b : a);
  ST.top = ST.limit ? 1 : Math.max(most, SH.worst.share); SH.items = B ? [boardItem(at, B), ...props(at)] : [];
  for (const it of PL.items) {
    const { box } = it, own = it.acc ? [] : all.filter(f => f.box === box && (it.d ? f.n === it.drawer : f.part === "frame")), is = (part, side) => own.find(f => f.part === part && (!side || f.side === side)), tray = is("drawer"), f = it.name === "Tray" ? tray : it.name === "Runner" ? is("runner", it.side) : it.name === "Frame" && is("frame");
    if (f) {
      const p = playAt(box.i, box.j, it.d ? drawersOf(f.c)[it.drawer] : NOWHERE), roll = f.side < 0 && f.M.roll;      // a right runner: the left one, turned over
      it.m = roll || p.turn ? posed(f.M.m, { roll, turn: p.turn }) : f.M.m; it.off = p.off(box.z, [0, -(f.part === "runner" ? f.go : f.out || 0), 0]); f.it = it;
      feel(it, f, ST.top, (x, y) => board(x) + (f.sinks ? f.sinks(y) : 0));
    } else {
      const on = /^Runner/.test(it.name) ? is("runner", 1) : tray, sag = on && sagOf(on.M, on.at), out = on && (on.go ?? on.out); follow(it, (x, y) => { const own = on && (box.j ? 2 * D.wy - y : y) + out; return board(x) + (sag ? sag(0, own) + (on.sinks ? on.sinks(own) : 0) : 0); });
    }
    if (!it.m.geo.through) it.col = f ? hex(HEAT[0]) : SLATE;      // the rounds keep theirs
  }
  const far = Math.hypot(at.W, at.D), sag = Math.max(B ? B.sag : 0, (B ? 0.4 : 1) * Math.max(...all.map(b => b.sag))); if (!SH.big || SH.big * sag > far * 0.09) SH.big = LARGER.find(k => k * sag <= far * 0.05) || 1;
  LOOK.floor = B ? at.z - SH.thick - 34 : null; legend(Math.max(most, SH.worst.share)); bendTo(SH.big); playScene(); shelfSays();
}
function shelfDrop() { for (const it of PL.items) feltDrop(it); for (const it of SH.items) { feltDrop(it); release(it.m); } SH.items = []; }
function shelfStop() { SH.token++; if (SH.busy) newEra(); SH.busy = SH.again = SH.failed = false; SH.res = null; SH.big = 0; SH.said = $("bsaid").textContent = ""; $("readout").hidden = true; legendAt(); $("msvg").innerHTML = ""; status(""); }
function shelfOff() { shelfStop(); shelfDrop(); cancelAnimationFrame(bending); LOOK.bend = 0; LOOK.floor = null; }

// ------------------------------------------------------------------ what it says, and the marks
$("wboard").onchange = e => {
  if (e.target.id === "sh-board") SH.board = e.target.value; else if (e.target.id === "sh-thick") SH.thick = Math.max(3, Math.min(60, Math.round(+e.target.value) || 18)); else return;
  SH.big = 0; playHash(); shelfSoon(); shelfSays();
};
const feltName = ({ box, part, c, n }) => c ? `${c.name}, ${box.drawers.length > 1 ? n ? "upper " : "lower " : ""}${part}` : part;      // a part's, in words
// How far the frames that stand on the board stand out over its edges, mm; their fronts and feet may
const shelfOut = ({ x, y, W, D }) => { const [lo, hi] = around(PL.boxes.filter(b => !b.k).map(b => b.aabb)); return Math.max(x - lo[0], hi[0] - x - W, y - lo[1], hi[1] - y - D); };
// What breaks or bends in one line, {text, bad: something breaks, or it can't be said}, for the main face; and under the card's title while another face is shown, or the card is put away. It is never of a wall that has changed since. Whether the wall tips is
// the verdict's to say (playVerdict()), over the edge of a board too, and that comes first
function shelfVerdict() {
  const R = SH.res, some = PL.boxes.length > 0; if (!SH.on || !some) return null; if (SH.failed) return { text: "Couldn’t work out the stress.", bad: true };
  if (SH.busy || SH.again || !R || R.boxes !== PL.boxes) return { text: "Working out the stress…" };
  const w = SH.worst, B = R.B, bad = [w.share >= 1 && `a ${w.part} would break`, B && B.share >= 1 && "the board would break"].filter(Boolean);
  if (bad.length) return { text: `By our estimate ${bad.join(", and ")}.`, bad: true };
  if (PL.boxes.some(b => b.k >= set.accessories.column)) return { text: `No estimate: higher than ${set.accessories.column} frames.`, bad: true };
  const out = B ? shelfOut(R.at) : 0; if (out > 1) return { text: `No estimate: ${out.toFixed(0)} mm past the board’s edge.`, bad: true };
  const board = B && (B.share > .4 ? "its board is close to its limit" : B.sag * (1 + BOARDS[SH.board].creep) > R.at.W / 300 && "its board sags"), but = [spare(w.share) < 4 && "without much to spare", board].filter(Boolean);
  return { text: `By our estimate nothing breaks${B && !board ? ", its board included" : ""}${but.length ? ", but " + but.join(", and ") : ""}.` };
}
function shelfTell() { const v = shelfVerdict(), said = v ? v.text : ""; if (said !== SH.said) $("bsaid").textContent = SH.said = said; }      // aloud, once; no frames: nothing, so that the next wall is told
function shelfSays() {
  const R = SH.res; wallSays();
  if (!SH.on) return; $("heat").hidden = !R || !R.at;
  refresh("wboard", SH.flat ? "" : `<div class="boards"><select id="sh-board" data-seg aria-label="Board">${Object.entries(BOARDS).map(([k, b]) => `<option value="${k}" ${k === SH.board ? "selected" : ""}>${b.name}</option>`).join("")}</select></div>
    <div class="field"><label class="soft" for="sh-thick">Thickness, mm</label>${stepper("sh-thick", "Board thickness, mm", SH.thick, 1)}</div>`);
  $("shelfnote").textContent = `Every drawer is counted full, its rounds each on their own place. It hangs on its two runners, and every frame stands on the sides and the back of the one under it. Dividers bear nothing of a drawer; bases, clips, covers and ties aren’t worked out, only their weight and what a tie pulls. Bending drawn ${SH.big > 1 ? `${SH.big} times ` : ""}larger. ${WORTH}${phone() ? " On a phone its grid is coarser than the Editor’s, and finds up to a third less at the worst spots." : ""}${SH.flat ? "" : " The board’s figures are typical for its material. A shelf’s width and depth, typed in under Options, are the board’s too."}`;
  const el = $("shelfres"), old = SH.busy || SH.again; el.classList.toggle("stale", old);
  if (!R || !R.at) { refresh("shelfres", ""); return; }
  const { at, B } = R, w = SH.worst, lead = say => old ? "" : `<p class="lead">${say}</p>`, mm = v => v.toFixed(v < 9.95 ? 1 : 0), all = grams(1000 * R.load / 9.81), high = playCol(w.box.key).length > 1, one = w.box.k ? `frame ${w.box.k + 1} of its column` : `the ${high ? "lowest " : ""}frame${high ? " of its column" : ""}`, name = w.c ? `${feltName(w)}${high ? " in " + one : ""}` : one, big = esc(name[0].toUpperCase() + name.slice(1));
  if (!B) {
    refresh("shelfres", `${lead(w.share >= 1 ? `A ${w.part} would break here.` : `Its most loaded spot could take ${times(spare(w.share))} as much.`)}${facts([["All of it", all], ["Where", big], ["Stress there", `${mpaOf(w.mpa[w.worst])} MPa, ${percent(w.share)} of what breaks it`]], false)}`); return;
  }
  const b = BOARDS[SH.board], later = B.sag * (1 + b.creep), shows = at.W / 300;
  const say = B.share >= 1 ? "The board would break." : B.share > 0.4 ? "The board is close to its limit: use a thicker one or a support in the middle." : later > shows ? `The board sags ${mm(B.sag)} mm and about ${mm(later)} after some years, which shows. A thicker one or a support in the middle helps.` : `The board stays nearly straight: ${mm(B.sag)} mm down in the middle, about ${mm(later)} after some years.`;
  refresh("shelfres", `${lead(say)}${facts([["On the board", all], ["Board", `${at.W} × ${at.D} mm, held at both ends, takes ${mpaOf(B.mpa)} of ${b.breaks} MPa`], ["Frames", w.share >= 1 ? `${big}: it would break` : `The most loaded spot, in ${esc(name)}, could take ${times(spare(w.share))} as much`]], false)}`);
}
function shelfMarks() {                                // the most loaded spot, and how far the board has come down, against where it would be straight
  readoutOld();
  const R = SH.res; if (!R || !R.at) return; const w = SH.worst, spot = w && w.it && toScreen(feltAt(w)), ring = spot ? `<circle class="ring" cx="${spot[0]}" cy="${spot[1]}" r="8"/>` + label(spot, `${mpaOf(w.mpa[w.worst])} MPa, ${esc(w.part === "drawer" ? w.c.name : w.part)}`) : "";      // it can be inside a frame, seen through the others: the name says which
  if (!R.B || !SH.items.length) { $("msvg").innerHTML = ring; return; }
  const { at, B } = R, n = 40, line = f => Array.from({ length: n + 1 }, (_, i) => toScreen([at.x + at.W * i / n, at.y, at.z - SH.thick + f(at.W * i / n)])), [a, c] = [toScreen([at.x, at.y, at.z - SH.thick]), toScreen([at.x + at.W, at.y, at.z - SH.thick])], low = line(x => -B.down(x) * LOOK.bend); if (!a || !c || low.some(p => !p)) return;
  const m = [(a[0] + c[0]) / 2, (a[1] + c[1]) / 2], d = low[n / 2];
  $("msvg").innerHTML = ring + `<line class="straight" x1="${a[0]}" y1="${a[1]}" x2="${c[0]}" y2="${c[1]}"/><text x="${d[0] - 26}" y="${Math.max(m[1], d[1]) + 24}">${B.sag.toFixed(1)} mm</text>`;
}
// The stress under the pointer
function shelfHover(e) {
  if (ST.hover) return; ST.hover = requestAnimationFrame(() => {
    ST.hover = null; if (mode !== "playground") return; const out = $("readout"), hit = SH.res && !ptrs.size && !MS.on && pickPoint(e), b = hit && [...SH.res.felt.values()].flat().find(b => b.it === hit.it); if (!MS.on) out.hidden = !b; legendAt(); if (!b) return;
    const { M, it } = b, i = nearestOf(M, inOwn(it, hit.at)); readoutOf(b, feltName(b), i, e);
  });
}
$("pload").onchange = () => { SH.on = $("pload").checked; shelfSwitch(); if (!SH.on) { shelfStop(); bendTo(0); LOOK.floor = null; } playBuild(false); };      // its picture stays until the plain one is there (playBuild)
$("pstand").onchange = () => { SH.flat = $("pstand").value === "flat"; SH.big = 0; playHash(); shelfSoon(); shelfSays(); };
