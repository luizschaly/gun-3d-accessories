"use strict";
// The scene, the camera's ways, the section, the pointer and measuring. space.js has the camera, mesh.js the meshes, shade.js draws.
// ------------------------------------------------------------------ scene + drawing
// An item: {m, off, col, name, ...}. The parts of a product also have kind, layer and what moves them (parts.js).
let items = [];
const visible = it => Pieces.seen(it) && (mode !== "playground" || Pieces.apart() || !playShut(it));      // what is isolated or hidden is out of sight (select.js); then a shut drawer's inside may be what one wants to see
// One picture for each frame of the screen: redraw() asks for it, unless a page's own clock runs (tick(): Build it, Simulate, Try it), which draws anyway.
let frame = 0, ticking = 0, blank = true;              // blank: nothing drawn yet. An empty stage isn't worth the wait for the shaders: the first picture is the first with something on it
function draw(rested) {
  cancelAnimationFrame(frame); frame = 0; if (!gl) return; if (rested !== true) pace();
  const cw = canvas.clientWidth, ch = canvas.clientHeight, dpr = DPR(), w = Math.round(cw * dpr), h = Math.round(ch * dpr);
  if (!w || !h || !cam.free || blank && !items.length || gl.isContextLost()) return;
  if (!programs()) { setTimeout(redraw, 20); return; }
  if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
  moveCam(); blank = false; Friction.look();
  gl.viewport(0, 0, w, h); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
  paint(items.filter(it => (it.alpha ?? 1) > 0.01 && (visible(it) || Pieces.ghostly(it))).map(Pieces.look), matrices(), { px: dpr, clip: clipPlane(), tones: $("tone").checked, marked: tintRGB() });
  measureDraw(); cubeTurn(); if (mode === "try") tryMarks(); else if (SH.res && mode === "playground") shelfMarks(); else if (ED.on && !MS.on) editMarks(); else if (PS.name && !MS.on) stressMarks(); Friction.marks();
}
const redraw = () => { if (gl && !frame && !ticking) frame = requestAnimationFrame(draw); };
const tick = f => { if (!ticking) ticking = requestAnimationFrame(ts => { ticking = 0; f(ts); }); }, stopClock = () => { cancelAnimationFrame(ticking); ticking = 0; };      // f asks for its next frame before it draws
Object.assign(HOST, { redraw, rested() { frame = 0; draw(true); }, lost(on) { if (on) status("The browser stopped the 3D view", 0, () => location.reload()); else if (/stopped the 3D/.test($("status").textContent)) status(""); } });      // what shade.js and mesh.js ask of the page
// phones have 3x screens and big meshes: 2x is sharp enough and keeps rotating smooth
const DPR = () => Math.min(devicePixelRatio || 1, 2) * LOOK.scale;
const bounds = (list, all) => around(list.filter(it => all || (visible(it) && !it.overlay && (it.alpha ?? 1) > 0.01)).map(it => boxOf(it)));
const size = b => b ? sub(b[1], b[0]).map(v => +v.toFixed(1)).join(" × ") + " mm" : "";

// ------------------------------------------------------------------ framing
function inRoom([lo, hi]) {                            // how much of a box's place on the screen is in the space for the model, 0 … 1
  const [x, y, w, h] = freeArea(), q = Array.from({ length: 8 }, (_, i) => toScreen(lo.map((v, a) => i >> a & 1 ? hi[a] : v))); if (q.some(p => !p)) return 0;
  const [x0, x1, y0, y1] = [0, 1].flatMap(a => [Math.min(...q.map(p => p[a])), Math.max(...q.map(p => p[a]))]);
  return Math.max(0, Math.min(x1, x + w) - Math.max(x0, x)) * Math.max(0, Math.min(y1, y + h) - Math.max(y0, y)) / Math.max(1, (x1 - x0) * (y1 - y0));
}
function frameAll(keepAngle, given, ms, look) {        // look: from these two angles
  if (mode === "simulate" && !given) { simLook("All", keepAngle); return; }      // the machine, not the cases that flew off
  if (mode === "live" && !given) { liveLook("All", keepAngle); return; }
  if (!given) given = mode === "try" ? TR.box : mode === "build" ? BD.on && BD.on.box : null;      // the whole scene as it starts, wherever things are now; or a step's
  const b = given || bounds(items) || bounds(items, true);
  if (!b) { redraw(); return; }
  const [lo, hi] = b, to = { target: lo.map((x, a) => (x + hi[a]) / 2) }, now = { ...cam, ...(move && move.to) };
  if (!keepAngle) { const [theta, phi] = look || cfg && cfg.angle || FIRST; to.theta = now.theta + ((theta - now.theta + Math.PI) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI) - Math.PI; to.phi = phi; }      // the short way round
  else if (move && "theta" in move.to) Object.assign(to, { theta: now.theta, phi: now.phi });      // the angle it is turning to
  cam.space = freeArea(); cam.box = b;
  to.fit = to.dist = fitDist(b, cam.space, to.theta ?? now.theta, to.phi ?? now.phi); to.free = cam.space;
  moveTo(to, !drawn, ms);
  drawn = true;
}
// The space for the model changed (the card, the window): the model moves over and keeps its size relative to it.
function relayout(at_once) {
  if (inHand() && !at_once) return;                    // once the drawer is at rest
  const F = freeArea(), was = cam.space;
  if (was && F.every((v, i) => Math.abs(v - was[i]) < 1)) return;
  cam.space = F;
  const to = { ...(move && move.to), free: F };
  if (was && cam.box) {
    const at = { ...cam, ...to }, k = fitDist(cam.box, F, at.theta, at.phi) / fitDist(cam.box, was, at.theta, at.phi);
    to.dist = at.dist * k; to.fit = at.fit * k;
  }
  moveTo(to, at_once || !was);
}
let move = null, drawn = false;                        // the camera's way to a new place; whether this scene was framed before
function moveTo(to, at_once, ms = 480) {
  cam.fit = to.fit ?? cam.fit;
  if (at_once || calmed.matches || !cam.free) { move = null; Object.assign(cam, to); }
  else move = { to, from: Object.fromEntries(Object.keys(to).map(k => [k, cam[k]])), t: performance.now(), ms };
  redraw();
}
function moveCam() {                                   // draw() asks where it is now
  if (!move) return;
  const f = Math.min(1, (performance.now() - move.t) / move.ms), e = 1 - (1 - f) ** 3, mix = (a, b) => Array.isArray(a) ? a.map((v, i) => v + (b[i] - v) * e) : a + (b - a) * e;
  for (const k in move.to) if (k !== "fit") cam[k] = mix(move.from[k], move.to[k]);
  if (f < 1) redraw(); else move = null;
}
function camFollow(to) {                               // the camera goes along with something that moves; on its way elsewhere, that way ends there
  if (move) { move.from.target ??= cam.target; move.to.target = to; } else cam.target = cam.target.map((v, i) => v + (to[i] - v) * 0.25);
}
const arrive = () => { A.hand = true; if (move) { Object.assign(cam, move.to); move = null; } };      // a hand on the model ends the move

// ------------------------------------------------------------------ section tool
// The cut keeps the side away from the default camera: x below the plane, y above it, z below it. "Flip" keeps the other side.
const SEC_SIGN = { x: 1, y: -1, z: 1 };
function clipPlane() {
  if (LOOK.grow != null) return [0, 0, 1, LOOK.grow];      // being printed: only up to there (build.js)
  const a = $("sec").value, b = a && bounds(items, true);
  if (!b) return [0, 0, 0, 1];
  const i = "xyz".indexOf(a), into = (b[1][i] - b[0][i]) * (+$("secpos").value / 1000), pos = b[0][i] + into;
  $("secposv").textContent = into.toFixed(1) + " mm";
  const n = [0, 0, 0]; n[i] = SEC_SIGN[a] * ($("secflip").getAttribute("aria-pressed") === "true" ? -1 : 1);
  return [...n, n[i] * pos];
}
$("sec").onchange = () => { const on = !!$("sec").value; viewLit(); $("secpos").disabled = $("secflip").disabled = !on; if (!on) $("secposv").textContent = ""; redraw(); };
$("secpos").oninput = redraw;
$("secflip").onclick = () => { press($("secflip"), $("secflip").getAttribute("aria-pressed") !== "true"); redraw(); };

// ------------------------------------------------------------------ controls
const ptrs = new Map(); let pinch = 0, mid = null, tap = null, lastTap = 0, held = null;      // held: the drawer under the pointer (parts.js)
canvas.addEventListener("contextmenu", e => e.preventDefault());
canvas.addEventListener("pointerdown", e => {
  arrive(); cancelAnimationFrame(glideBy.raf); glideBy.v = [0, 0]; canvas.setPointerCapture(e.pointerId);
  if (!ptrs.size && Pieces.grab(e)) return;            // with Ctrl it selects (select.js)
  if (!ptrs.size && !Pieces.choosing && (mode === "try" ? tryGrab(e) : mode === "live" ? liveGrab(e) : ED.on && editGrab(e))) return;      // a hand on a part (try.js), on the crank (live.js) or on a handle (edit.js)
  ptrs.set(e.pointerId, [e.clientX, e.clientY]); pinch = 0; mid = null;
  tap = ptrs.size === 1 ? { x: e.clientX, y: e.clientY, t: performance.now() } : null;
  handOff(); held = tap && !e.button && !e.shiftKey && !Pieces.choosing ? drawerAt(e) : null;      // a second finger: the first one's drawer is let go, and both have the view
});
function handOff() { const H = held; held = null; if (H?.on) drawerLet(H); }      // it lets go of the drawer
canvas.addEventListener("pointerup", e => {
  if (Pieces.drop(e)) return;
  if (ED.hand && ED.hand.id === e.pointerId) { editLet(); return; }
  if (LV.grab && LV.grab.id === e.pointerId) { liveLet(); return; }
  const ms = performance.now() - (tap ? tap.t : 0), moved = tap ? Math.hypot(e.clientX - tap.x, e.clientY - tap.y) : Infinity;
  const click = ptrs.size === 1 && e.button === 0 && ms < 700 && moved < (Pieces.choosing && e.pointerType !== "mouse" ? 12 : 6) && !(held && held.on);      // held.on: it pulled a drawer
  if (held) handOff();
  else if (ptrs.size === 1 && moved > 6 && performance.now() - glideBy.t < 1000 * HAND.throw && !calmed.matches) coast();
  ptrs.delete(e.pointerId); pinch = 0; mid = null; tap = null;
  if (Pieces.choosing) { if (click) Pieces.tap(e); lastTap = 0; }      // Select is pressed: a click or a tap takes a piece
  else if (MS.on) { if (click) measureClick(e); }
  else if (click && Friction.tap(e)) lastTap = 0;          // on a face that is coloured by its drag: read it (friction.js)
  else if (mode === "playground") { if (click) playClick(e); }   // a click (or tap) that didn't move places, removes or opens a box
  else if (mode === "simulate" && click && simClick(e)) lastTap = 0;      // on a case: follow it
  else if (mode === "live" && click && liveClick(e)) lastTap = 0;          // on a case: take it out
  else if (mode === "current" && click && e.pointerType === "mouse") partClick(e);
  else if (mode === "build" && click && e.pointerType === "mouse") pieceClick(e);      // on a piece of the print bed: the card stays with it (printing.js)
  // double-tap resets the view (touch screens don't send dblclick reliably)
  else if (e.pointerType !== "mouse" && ms < 300 && moved < 12) {
    if (performance.now() - lastTap < 350) { look2(e); lastTap = 0; } else { lastTap = performance.now(); if (mode === "current") partClick(e); else if (mode === "build") pieceClick(e); }
  }
});
canvas.addEventListener("pointercancel", e => { if (Pieces.drop(e, true)) return; if (ED.hand && ED.hand.id === e.pointerId) editLet(); if (LV.grab && LV.grab.id === e.pointerId) liveLet(); ptrs.delete(e.pointerId); pinch = 0; mid = null; tap = null; handOff(); });
function turnBy(a, b) { cam.theta += a; cam.phi = Math.max(-Math.PI / 2, Math.min(Math.PI / 2, cam.phi + b)); }
const glideBy = { v: [0, 0], t: 0, raf: 0 };           // let go while turning: the view coasts to a stop
function coast() {
  let last = performance.now();
  const step = now => {
    const dt = Math.min(.05, (now - last) / 1000); last = now; glideBy.raf = 0;
    turnBy(...glideBy.v.map(v => v * dt)); glideBy.v = glideBy.v.map(v => v * Math.exp(-dt / HAND.coast)); redraw();
    if (Math.hypot(...glideBy.v) > HAND.end) glideBy.raf = requestAnimationFrame(step);
  };
  cancelAnimationFrame(glideBy.raf); glideBy.raf = requestAnimationFrame(step);
}
function pan(dx, dy) {
  const { r, u } = matrices(), s = cam.dist * 2 * LENS / cam.free[3];      // the model stays under the finger
  cam.target = cam.target.map((t, a) => t - (r[a] * dx - u[a] * dy) * s);
}
canvas.addEventListener("pointermove", e => {
  if (Pieces.drag(e)) return;
  if (ED.hand && ED.hand.id === e.pointerId) { editDrag(e); return; }
  if (LV.grab && LV.grab.id === e.pointerId) { liveDrag(e); return; }
  if (!ptrs.has(e.pointerId)) { if (e.pointerType === "mouse") { if (mode === "current") partHover(e); else if (mode === "live") liveHover(e); else if (mode === "build") pieceOver(e); } return; }
  const [x0, y0] = ptrs.get(e.pointerId), dx = e.clientX - x0, dy = e.clientY - y0;
  ptrs.set(e.pointerId, [e.clientX, e.clientY]);
  if (tap && Math.hypot(e.clientX - tap.x, e.clientY - tap.y) > 12) { tap = null; pieceLet(); }      // the view turns: the card is not for what goes by under the pointer
  if (ptrs.size > 2) return;
  if (held && ptrs.size === 1) { if (held.on || Math.hypot(e.clientX - held.x, e.clientY - held.y) > 4) drawerPull(held, e); return; }
  handOff();
  if (ptrs.size === 2) {                                   // two fingers: pinch zoom and pan
    const [a, b] = [...ptrs.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]), m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    if (pinch) zoom(pinch / d, { clientX: m[0], clientY: m[1] }); pinch = d;
    if (mid) pan(m[0] - mid[0], m[1] - mid[1]); mid = m;
  } else if (e.buttons & 2 || e.shiftKey) {               // pan
    pan(dx, dy);
  } else {                                                // orbit
    const by = [-dx * HAND.turn, dy * HAND.turn], now = performance.now(), dt = Math.max(.001, (now - glideBy.t) / 1000), k = Math.min(1, dt / HAND.throw); turnBy(...by); glideBy.t = now;
    glideBy.v = by.map((v, i) => glideBy.v[i] * (1 - k) + v / dt * k);
  }
  redraw();
});
function zoom(f, e) {                                  // e: towards what is under the pointer
  arrive(); const d = Math.max(cam.fit * 0.05, Math.min(cam.fit * 5, cam.dist * f)), k = 1 - d / cam.dist;
  if (e && cam.free) { const { r, u } = matrices(), [x, y, w, h] = cam.free, c = canvas.getBoundingClientRect(), s = cam.dist * LENS / (h / 2) * k, dx = (e.clientX - c.left - x - w / 2) * s, dy = (y + h / 2 - e.clientY + c.top) * s; cam.target = cam.target.map((t, a) => t + r[a] * dx + u[a] * dy); }
  cam.dist = d; redraw();
}
canvas.addEventListener("wheel", e => { e.preventDefault(); zoom(Math.exp(e.deltaY * 0.0012), e); }, { passive: false });
canvas.addEventListener("dblclick", e => { if (mode !== "playground" && mode !== "try" && !MS.on && !ED.on && !Pieces.choosing) look2(e); });
const look2 = e => { if (mode !== "current" || !partZoom(e)) frameAll(false); };      // twice on a part: closer to it; beside the model: the first view

// ------------------------------------------------------------------ measuring
// Two points picked on the models (a ray against every visible triangle; a point within 8 px of a triangle's corner
// snaps to it), the distance between them and its x, y, z parts, drawn over the view.
const MS = { on: false, pts: [] };
function rayAt(e) {                                    // a ray through a point of the canvas, world coordinates
  const [x, y, w, h] = cam.free, k = LENS / (h / 2), c = canvas.getBoundingClientRect(), { eye, r, u, f } = matrices();
  const dx = (e.clientX - c.left - x - w / 2) * k, dy = (y + h / 2 - e.clientY + c.top) * k;
  return { o: eye, d: norm([0, 1, 2].map(i => f[i] + dx * r[i] + dy * u[i])) };
}
// How far along a line (through p, direction a) the pointer has gone; looking along it, by how far down the screen it is
function along(e, p, a, y0) {
  const { o, d } = rayAt(e), b = dot(a, d), w = sub(p, o);
  return Math.abs(b) > 0.95 ? (e.clientY - y0) * cam.dist * 2 * LENS / cam.free[3] * -Math.sign(b) : (b * dot(w, d) - dot(w, a)) / (1 - b * b);
}
// Words beside a point of the picture: to its right; where they would run off the page or under the card, in two lines (at a comma) or to its left
function label(p, text, dy = 5) {
  const room = (Math.min(canvas.clientWidth, cam.free[0] + cam.free[2] + 58) - p[0] - 18) / 9, two = text.length > room ? text.split(/(?<=,) /) : [text], left = Math.max(...two.map(t => t.length)) > room, x = p[0] + (left ? -13 : 13);
  return `<text x="${x}" y="${p[1] + dy - 9 * (two.length - 1)}"${left ? ' text-anchor="end"' : ""}>${two.map((t, i) => i ? `<tspan x="${x}" dy="19">${t}</tspan>` : t).join("")}</text>`;
}
function toScreen(p) {                                 // a world point -> [x, y] in the canvas, CSS pixels (null: behind)
  const w = canvas.clientWidth, h = canvas.clientHeight, { vp } = matrices();
  const c = [0, 1, 2, 3].map(i => vp[i] * p[0] + vp[4 + i] * p[1] + vp[8 + i] * p[2] + vp[12 + i]);
  return c[3] > 1e-6 ? [(c[0] / c[3] + 1) / 2 * w, (1 - c[1] / c[3]) / 2 * h] : null;
}
// Where a point of an item's file is in the world, with what turns it (a machine's wheel, a loose case); and the item's box there, where boxOf() has the one it has at rest
function stands(it, p) { const R = it.m.rot, v = add([0, 1, 2].map(a => R[a] * p[0] + R[3 + a] * p[1] + R[6 + a] * p[2]), shifts(it.m, it.off)); return it.body ? carry(it.body, v) : v; }
const boxSeen = it => { if (!it.stretch && !(it.part && it.part.spin)) return boxOf(it); const { min, max } = it.m; return around(Array.from({ length: 8 }, (_, i) => { const q = stands(it, min.map((v, a) => i >> a & 1 ? max[a] : v)); return [q, q]; })); };
// The nearest piece under the pointer. all: for selecting: rounds and cases too, and where nothing solid is, what is only faintly there
const pickable = all => {                              // [what is solid, what is only faintly there]
  const solid = it => visible(it) && !Pieces.faint(it) && (it.alpha ?? 1) >= 0.3, piece = it => !it.overlay && !it.tile && !it.ghost;
  return [items.filter(it => piece(it) && solid(it) && (all ? keyOf(it) : !it.m.geo.through)), all ? items.filter(it => piece(it) && keyOf(it) && !solid(it) && (it.alpha ?? 1) > 0.01 && (visible(it) || Pieces.ghostly(it))) : []];
};
function pickPoint(e, all, lists = pickable(all)) {    // lists: among these only
  return cam.free ? pickAmong(e, lists[0]) || pickAmong(e, lists[1]) : null;      // free: something is on the screen
}
function pickAmong(e, list) {
  const ray = rayAt(e), clip = clipPlane(); let best = null;
  for (const it of list) {
    const box = hitAABB(ray, ...boxSeen(it)); if (!box || best && box.t > best.t) continue;
    const { geo, pose, rot } = it.m, off = shifts(it.m, it.off), B = it.body, ro = sub(B ? carryBack(B, ray.o) : ray.o, off), rd = B ? carryBack({ R: B.R, t: NOWHERE }, ray.d) : ray.d;
    const back = v => [0, 3, 6].map(k => { const c = [rot[k], rot[k + 1], rot[k + 2]]; return dot(c, v) / dot(c, c); }), o = back(ro), d = back(rd);      // the ray in the file's coordinates; a case is drawn out along its axis, so its columns aren't all one long
    const reach = t => ray.o.map((x, a) => x + t * ray.d[a]), hit = meet(geo, o, d, best ? best.t : Infinity, t => dot(reach(t), clip) <= clip[3]); if (!hit) continue;      // not what the section cut away
    best = { ...hit, p: reach(hit.t), it, corners: cornersOf(geo, hit.n).map(c => shown3(pose, off, c, 0)).map(q => B ? carry(B, q) : q) };
  }
  if (!best) return null;
  const r = canvas.getBoundingClientRect(), at = [e.clientX - r.left, e.clientY - r.top];
  let snap = null, dmin = 8;
  for (const q of best.corners) {
    const s = toScreen(q), px = s ? Math.hypot(s[0] - at[0], s[1] - at[1]) : Infinity;
    if (px < dmin) { dmin = px; snap = q; }
  }
  return { p: snap || best.p, snap: !!snap, it: best.it, at: best.p, n: best.n };      // n: its triangle's first corner (cornersOf)
}
function measureClick(e) {
  const hit = pickPoint(e);
  if (!hit) { status("Nothing there: pick a point on a model", 1500); return; }
  if (MS.pts.length >= 2) MS.pts = [];
  MS.pts.push(hit); status(""); redraw();
}
const f2 = v => (Math.abs(v) < 0.005 ? 0 : v).toFixed(2);
function measureDraw() {
  const svg = $("msvg"), out = $("readout"), sp = MS.on ? MS.pts.map(q => toScreen(q.p)) : [], [a, b] = sp;
  if (MS.on) out.hidden = !(a && b);      // else it is the playground's (shelf.js)
  if (!sp.length) { if (svg.childElementCount) svg.replaceChildren(); return; }
  let h = "";
  if (a && b) {
    const dv = sub(MS.pts[1].p, MS.pts[0].p), at = `x1="${a[0]}" y1="${a[1]}" x2="${b[0]}" y2="${b[1]}"`, W = canvas.clientWidth, H = canvas.clientHeight;
    h = `<line class="under" ${at}/><line ${at}/>`;
    out.innerHTML = `<b class="num">${f2(Math.hypot(...dv))} mm</b><small class="num">${dv.map((v, i) => `${"xyz"[i]} ${f2(v)}`).join(", ")}</small>`;
    const x = Math.min(W - out.offsetWidth - 8, Math.max(8, (a[0] + b[0]) / 2 + 16)), y = Math.min(H - 70, Math.max(8, (a[1] + b[1]) / 2 - 28));
    out.style.transform = `translate(${x}px, ${y}px)`;
  }
  sp.forEach((s, k) => { if (s) h += MS.pts[k].snap ? `<rect class="mark" x="${s[0] - 5}" y="${s[1] - 5}" width="10" height="10"/>` : `<circle class="mark" cx="${s[0]}" cy="${s[1]}" r="5"/>`; });      // a square: snapped to a corner
  svg.innerHTML = h;
}
function measureMode(on) {
  if (on) Pieces.quit(); MS.on = on; MS.pts = []; $("readout").hidden = true;
  press($("measure"), on); viewLit();
  canvas.style.cursor = on ? "crosshair" : "";
  if (on) { status("Pick a point on the model, then another", 2500); if (mode === "playground") playHover(null); }
  redraw();
}
$("measure").onclick = () => measureMode(!MS.on);
const measureLet = () => { if (!MS.on) return false; if (MS.pts.length) { MS.pts = []; redraw(); } else measureMode(false); return true; };      // the points, then the measuring
Card.holds(measureLet);
$("tone").checked = stored("tone") !== "0";
$("tone").onchange = () => { store("tone", $("tone").checked ? "1" : "0"); redraw(); };
