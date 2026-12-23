"use strict";
// Meshes (STL and the small viewer copies), WebGL drawing, camera, section, pointer controls and measuring.
// ------------------------------------------------------------------ STL -> flat-shaded triangle arrays
function parseSTL(buf) {
  const dv = new DataView(buf), n = buf.byteLength >= 84 ? dv.getUint32(80, true) : 0;
  if (84 + 50 * n !== buf.byteLength)               // ASCII
    return finish(new Float32Array([...new TextDecoder().decode(buf).matchAll(/vertex\s+(\S+)\s+(\S+)\s+(\S+)/g)].flatMap(m => m.slice(1).map(Number))));
  const v = new Float32Array(9 * n);                // 9 floats per triangle
  for (let i = 0; i < n; i++) for (let k = 0; k < 9; k++) v[9 * i + k] = dv.getFloat32(84 + 50 * i + 12 + 4 * k, true);
  return finish(v);
}
// Small copies made by tools/viewer_meshes.py (see its header for the format): quantised vertices and triangle indices
// as varints, gzipped. Decoded to the same flat triangle arrays as an STL.
async function gunzip(buf) {
  const u = new Uint8Array(buf);
  if (u[0] !== 0x1f || u[1] !== 0x8b) return buf;  // a server may have unpacked it already
  return new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream("gzip"))).arrayBuffer();
}
function parseMesh(buf) {
  const dv = new DataView(buf), b = new Uint8Array(buf);
  if (dv.getUint32(0, true) !== 0x3148534d) throw new Error("not a viewer mesh");      // "MSH1"
  const nv = dv.getUint32(4, true), nt = dv.getUint32(8, true), verts = new Float32Array(nv * 3), v = new Float32Array(nt * 9);
  const lo = [0, 1, 2].map(a => dv.getFloat32(12 + 4 * a, true)), hi = [0, 1, 2].map(a => dv.getFloat32(24 + 4 * a, true));
  let p = 36;
  const next = () => { let c = b[p++], x = c & 127; for (let s = 7; c & 128; s += 7) { c = b[p++]; x |= (c & 127) << s; } return x; };
  const q = [0, 0, 0], step = lo.map((l, a) => (hi[a] - l) / 65535);
  for (let i = 0; i < nv * 3;) for (let a = 0; a < 3; a++) { const z = next(); q[a] += (z >>> 1) ^ -(z & 1); verts[i++] = lo[a] + q[a] * step[a]; }
  for (let k = 0, hw = 0; k < nt * 9;) {
    let j = hw - next(); if (j === hw) hw++;
    j *= 3; v[k++] = verts[j]; v[k++] = verts[j + 1]; v[k++] = verts[j + 2];
  }
  if (p !== b.length) throw new Error("viewer mesh: bad length");
  return finish(v, undefined, lo, hi);
}
function faceNormals(v) {                            // a normal per face, as four signed bytes per corner
  const nrm = new Int8Array(v.length / 3 * 4);
  for (let i = 0, o = 0; i < v.length; i += 9) {
    const ax = v[i+3]-v[i], ay = v[i+4]-v[i+1], az = v[i+5]-v[i+2], bx = v[i+6]-v[i], by = v[i+7]-v[i+1], bz = v[i+8]-v[i+2];
    const x = ay*bz - az*by, y = az*bx - ax*bz, z = ax*by - ay*bx, l = 127 / (Math.sqrt(x*x + y*y + z*z) || 1);
    const nx = Math.round(x * l), ny = Math.round(y * l), nz = Math.round(z * l);
    for (const end = o + 12; o < end; o += 4) { nrm[o] = nx; nrm[o+1] = ny; nrm[o+2] = nz; }
  }
  return nrm;
}
// A mesh ready to draw, from 9 floats per triangle; the normals and the bounds are worked out unless given.
function finish(v, nrm = faceNormals(v), min = null, max = null) {
  if (!min) {
    min = [Infinity, Infinity, Infinity]; max = [-Infinity, -Infinity, -Infinity];
    for (let i = 0; i < v.length; i += 3) for (let a = 0; a < 3; a++) { const c = v[i+a]; if (c < min[a]) min[a] = c; if (c > max[a]) max[a] = c; }
  }
  return { pos: buffer(v), nrm: buffer(nrm), count: v.length / 3, v, min, max, pose: AS_FILED, rot: PLAIN };
}

// ------------------------------------------------------------------ WebGL
const canvas = $("view");
const gl = canvas.getContext("webgl", { antialias: true });
const VS = `attribute vec3 p; attribute vec3 n; uniform mat4 vp; uniform mat3 rot; uniform vec3 off;
  varying vec3 vn; varying vec3 vw;
  void main() { vw = rot * p + off; vn = rot * n; gl_Position = vp * vec4(vw, 1.0); }`;
// clip: section plane (points with dot(p, clip.xyz) > clip.w are cut away); sec = 1 paints the inside faces as the cut colour.
const FS = `precision highp float; varying vec3 vn; varying vec3 vw; uniform vec3 col; uniform vec3 eye; uniform vec4 clip; uniform float sec;
  uniform float alpha; uniform float glow; uniform vec4 tt; uniform float ton; uniform vec3 col2;
  void main() {
    if (dot(vw, clip.xyz) > clip.w) discard;
    if (sec > 0.5 && !gl_FrontFacing) { gl_FragColor = vec4(mix(col, vec3(0.78, 0.16, 0.14), 0.55) * 0.8, alpha); return; }
    vec3 N = normalize(vn), V = normalize(eye - vw); if (dot(N, V) < 0.0) N = -N;
    vec3 L1 = normalize(vec3(0.45, -0.55, 0.75)), L2 = normalize(vec3(-0.4, 0.5, -0.5));
    float d = 0.72 * max(dot(N, L1), 0.0) + 0.22 * max(dot(N, L2), 0.0);
    float s = 0.18 * pow(max(dot(N, normalize(L1 + V)), 0.0), 48.0);
    // two-colour labels: past the first 0.6 mm behind the labelled face (tt: its plane) the print is in the second colour
    vec3 base = ton > 0.5 && tt.w - dot(vw, tt.xyz) > 0.55 ? col2 : col;
    vec3 c = mix(base, vec3(1.0, 0.42, 0.17), glow);         // glow: an animation's highlight
    gl_FragColor = vec4(c * (0.32 + 0.22 * (0.5 + 0.5 * N.z) + d) + s, alpha);
  }`;
const un = {};                                       // the shader's uniforms, by name
if (gl) {
  const prog = gl.createProgram();
  for (const [type, src] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, FS]]) { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(prog, s); }
  gl.bindAttribLocation(prog, 0, "p"); gl.bindAttribLocation(prog, 1, "n");
  gl.linkProgram(prog); gl.useProgram(prog);
  gl.enableVertexAttribArray(0); gl.enableVertexAttribArray(1);
  for (const [, name] of (VS + FS).matchAll(/uniform \w+ (\w+)/g)) un[name] = gl.getUniformLocation(prog, name);
  gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL);
  gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);     // the canvas is see-through: the page's gradient shows behind the model
  gl.uniform3fv(un.col2, [0.93, 0.905, 0.855]);                      // the labels' second colour: a light ivory
}
function buffer(arr) { const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, arr, gl.STATIC_DRAW); return b; }
const release = m => { if (m) { gl.deleteBuffer(m.pos); gl.deleteBuffer(m.nrm); } };

// ------------------------------------------------------------------ loading meshes
// A file is decoded and sent to the GPU once; each way of showing it is a "pose" of that one mesh, which the shader and
// pickPoint apply. pose: for x, y and z as shown, [the file's axis, its sign, a shift] (only quarter and half turns).
const AS_FILED = [[0, 1, 0], [1, 1, 0], [2, 1, 0]], PLAIN = new Float32Array([1, 0, 0, 0, 1, 0, 0, 0, 1]);
const shifts = (m, off) => m.pose.map(([, , t], a) => t + off[a]);                       // the shift of a mesh drawn at off
const shown3 = (pose, off, v, i) => pose.map(([k, s], a) => s * v[i + k] + off[a]);      // the file's point v[i..] as shown
// how.flip: the file is stored in its print pose (from v8 the lids lie plate-down); turn it 180 degrees about X inside
// its own bounding box to show it assembled. how.stand: the file is stored standing on its end, the way it prints
// (a slider sleeve, closed end down); lay it down, its top end towards -y, at y = 0 and z = 0. how.turn: [x, y], turn
// it 180 degrees about the vertical line through that point (the second copy of a split tray's half). In that order.
function posed(m, { flip, stand, turn }, path = "") {
  let { min, max, pose } = m;
  const step = (...to) => {
    pose = to.map(([k, s, t]) => [pose[k][0], s * pose[k][1], s * pose[k][2] + t]);
    [min, max] = [[min, max], [max, min]].map(([lo, hi]) => to.map(([k, s, t]) => s * (s > 0 ? lo : hi)[k] + t));
  };
  if (flip) step([0, 1, 0], [1, -1, min[1] + max[1]], [2, -1, min[2] + max[2]]);
  if (stand) step([0, 1, 0], [2, -1, max[2]], [1, 1, -min[1]]);
  if (turn) step([0, -1, 2 * turn[0]], [1, -1, 2 * turn[1]], [2, 1, 0]);
  const rot = new Float32Array(9);                   // the pose's axes as the shader's matrix, by columns
  pose.forEach(([k, s], a) => rot[3 * k + a] = s);
  return { ...m, min, max, pose, rot, tone: labelFace(path, flip, turn) };
}
// Prefers the product's small copy in viewer-meshes/ when viewer-meshes/index.json lists the file; falls back to the STL.
const meshes = new Map();                            // path from the repository root -> Promise<mesh>
const meshIndexes = new Map();                       // product folder -> Promise<its viewer-meshes/index.json>
function meshIndex(dir) {
  if (!meshIndexes.has(dir)) meshIndexes.set(dir, readRoot(dir + "viewer-meshes/index.json").then(parseJSON).catch(() => (meshIndexes.delete(dir), {})));
  return meshIndexes.get(dir);
}
async function loadGeometry(full) {
  const [, dir, rel] = /^(products\/[^/]+\/|)(.*)$/.exec(full), stl = () => readRoot(full).then(parseSTL), hash = (await meshIndex(dir))[rel];
  if (!hash) return stl();
  const small = dir + "viewer-meshes/" + rel.replace(/\.stl$/i, ".mesh.gz");
  return readRoot(small + "?v=" + String(hash).slice(0, 10)).then(gunzip).then(parseMesh).catch(err => { console.warn(small, err); return stl(); });
}
function mesh(path, how = {}) {                      // how: {flip, stand, turn}, or an item that has them
  const full = normPath(BASE + path);
  if (!meshes.has(full)) {
    const p = loadGeometry(full);
    p.catch(() => meshes.delete(full));              // a failed load may be retried later
    meshes.set(full, p);
  }
  return meshes.get(full).then(m => posed(m, how, path));
}
const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255);
// The face a part's two-colour label is engraved in, as [axis, sign] in the mesh as shown (after flip / turn): the
// sliders' sealing fronts (assembled: the face towards -y; as printed: face down) and the cassette lids (plate down in
// the file, up when flipped). The generators engrave these 0.6 mm deep and the 3MF files change filament at 0.6 mm.
function labelFace(path, flip, turn) {
  const f = /_assembly\/[^/]*sealing-front\.stl$/i.test(path) ? [1, -1] : /sealing-front\.stl$/i.test(path) ? [2, -1]
    : /cassette-lid\.stl$/i.test(path) ? [2, flip ? 1 : -1] : null;
  return f && turn && f[0] < 2 ? [f[0], -f[1]] : f;
}

// ------------------------------------------------------------------ camera (Z up, orbit around a target)
// free: the part of the canvas the model is framed in, [x, y, width, height] in CSS pixels (ui.js freeArea()); the
// drawing itself fills the canvas. box: what was last framed, for the space "space".
const cam = { theta: -1.05, phi: 0.6, dist: 400, target: [0, 0, 0], fit: 400, free: null, space: null, box: null };
const LENS = Math.tan(0.3);                            // half the free height, seen from a distance of 1
const backward = (theta, phi) => [Math.cos(phi) * Math.cos(theta), Math.cos(phi) * Math.sin(theta), Math.sin(phi)];      // from the target to the eye
function matrices({ rect: R, free: F } = panes()[0]) {
  const { theta, phi, dist, target: t } = cam, eye = add(t, backward(theta, phi).map(v => v * dist));
  const f = norm(sub(t, eye)), r = norm(cross(f, [0, 0, 1])), u = cross(r, f);
  const view = [r[0], u[0], -f[0], 0, r[1], u[1], -f[1], 0, r[2], u[2], -f[2], 0, -dot(r, eye), -dot(u, eye), dot(f, eye), 1];
  const near = dist / 100, far = dist * 10, k = F[3] / LENS;           // the lens is shifted: its middle is the free part's
  const sx = (2 * F[0] + F[2] - 2 * R[0]) / R[2] - 1, sy = 1 - (2 * F[1] + F[3] - 2 * R[1]) / R[3];
  const proj = [k / R[2], 0, 0, 0, 0, k / R[3], 0, 0, -sx, -sy, (far + near) / (near - far), -1, 0, 0, 2 * far * near / (near - far), 0];
  return { eye, vp: mul(proj, view), r, u, f };
}
const sub = (a, b) => a.map((x, i) => x - b[i]), dot = (a, b) => a[0]*b[0] + a[1]*b[1] + a[2]*b[2];
const cross = (a, b) => [a[1]*b[2] - a[2]*b[1], a[2]*b[0] - a[0]*b[2], a[0]*b[1] - a[1]*b[0]];
const norm = a => { const l = Math.hypot(...a) || 1; return a.map(x => x / l); };
function mul(a, b) { const o = new Array(16).fill(0); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) o[c*4+r] += a[k*4+r] * b[c*4+k]; return o; }

// ------------------------------------------------------------------ scene + drawing
// An item: {m, off, col, name?, role?}. role (prototype items only) lets the panel hide groups: part, product, fill, accessory, context.
let items = [];                                      // main view
let cmpItems = null;                                 // second view for comparison (same camera), or null
const hiddenRoles = new Set(["context"]);
const visible = it => !(it.role && hiddenRoles.has(it.role));
// What is drawn where: a comparison is side by side, or top (A) and bottom (B) where the free part is upright.
function panes() {
  const W = canvas.clientWidth, H = canvas.clientHeight, F = cam.free || [0, 0, W, H];
  if (!cmpItems) return [{ list: items, rect: [0, 0, W, H], free: F }];
  const [a, b] = halves(F), x = b[0], y = b[1] - CAPTION;
  return stacked(F) ? [{ list: items, rect: [0, 0, W, y], free: a }, { list: cmpItems, rect: [0, y, W, H - y], free: b }]
    : [{ list: items, rect: [0, 0, x, H], free: a }, { list: cmpItems, rect: [x, 0, W - x, H], free: b }];
}
const CAPTION = 66;                                    // over each half of a comparison: its name and size
const halves = ([x, y, w, h]) => stacked([x, y, w, h]) ? [0, 1].map(i => [x, y + i * h / 2 + CAPTION, w, h / 2 - CAPTION]) : [0, 1].map(i => [x + i * w / 2, y + CAPTION, w / 2, h - CAPTION]);
const stacked = F => F[3] > F[2] * 1.05;
const place = (el, x, y, w) => Object.assign(el.style, { left: x + "px", top: y + "px", maxWidth: w + "px" });
let frame = 0;
function draw() {
  frame = 0;
  const cw = canvas.clientWidth, ch = canvas.clientHeight, dpr = DPR(), w = Math.round(cw * dpr), h = Math.round(ch * dpr);
  if (!w || !h) return;
  if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
  moveCam();
  const views = panes();
  if (cmpItems) {
    const [{ free: a }, { rect: R, free: b }] = views, up = R[1] > 0, px = v => v + "px";
    Object.assign($("divider").style, up ? { left: px(a[0]), top: px(R[1]), width: px(a[2]), height: "1px" } : { left: px(R[0]), top: px(a[1] - CAPTION), width: "1px", height: px(a[3] + CAPTION) });
    place($("lblA"), a[0], a[1] - CAPTION, a[2] - 24); place($("lblB"), b[0] + (up ? 0 : 14), b[1] - CAPTION + (up ? 12 : 0), b[2] - 24);
  }
  gl.uniform4fv(un.clip, clipPlane()); gl.uniform1f(un.sec, $("sec").value ? 1 : 0);
  gl.enable(gl.SCISSOR_TEST); gl.clearColor(0, 0, 0, 0);
  const tones = $("tone").checked;
  for (const pane of views) {
    const { list, rect: R } = pane, [x, y, x1, y1] = [R[0], ch - R[1] - R[3], R[0] + R[2], ch - R[1]].map(v => Math.round(v * dpr));
    gl.viewport(x, y, x1 - x, y1 - y); gl.scissor(x, y, x1 - x, y1 - y); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    const { eye, vp } = matrices(pane);
    gl.uniformMatrix4fv(un.vp, false, vp); gl.uniform3fv(un.eye, eye);
    // an animation may fade items (alpha), make them glow, or draw an overlay: a copy of part of an item (a latch, a
    // rib) shown over it while highlighted
    const solid = [], over = [], faded = [];
    for (const it of list) {
      const a = it.alpha ?? 1;
      if (a > 0.01 && visible(it)) (it.overlay ? over : a > 0.985 ? solid : faded).push(it);
    }
    for (const it of solid) drawItem(it, tones);
    gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(-1, -6);
    for (const it of over) drawItem(it, tones);
    gl.disable(gl.POLYGON_OFFSET_FILL);
    gl.enable(gl.BLEND); gl.depthMask(false);
    for (const it of faded) drawItem(it, tones);
    gl.depthMask(true); gl.disable(gl.BLEND);
  }
  measureDraw();
}
function drawItem({ m, off, col, overlay, alpha = 1, glow = 0 }, tones) {
  gl.bindBuffer(gl.ARRAY_BUFFER, m.pos); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
  gl.bindBuffer(gl.ARRAY_BUFFER, m.nrm); gl.vertexAttribPointer(1, 3, gl.BYTE, true, 4, 0);
  gl.uniformMatrix3fv(un.rot, false, m.rot); gl.uniform3fv(un.off, shifts(m, off)); gl.uniform3fv(un.col, col);
  gl.uniform1f(un.alpha, overlay ? 1 : alpha); gl.uniform1f(un.glow, overlay ? Math.max(0.55, glow) : glow);
  const f = tones && m.tone;
  gl.uniform1f(un.ton, f ? 1 : 0);
  if (f) { const [a, s] = f, tt = [0, 0, 0, s * ((s > 0 ? m.max : m.min)[a] + off[a])]; tt[a] = s; gl.uniform4fv(un.tt, tt); }
  gl.drawArrays(gl.TRIANGLES, 0, m.count);
}
const redraw = () => { if (gl && !frame) frame = requestAnimationFrame(draw); };
// phones have 3x screens and big meshes: 2x is sharp enough and keeps rotating smooth
const DPR = () => Math.min(devicePixelRatio || 1, 2);
// Boxes as [lo, hi]: the one around all of these (null: none), and an item's
function around(boxes) {
  const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
  for (const [a, b] of boxes) for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], a[k]); hi[k] = Math.max(hi[k], b[k]); }
  return lo[0] <= hi[0] ? [lo, hi] : null;
}
const add = (a, b) => a.map((x, i) => x + b[i]);
const boxOf = (it, off = it.off) => [add(it.m.min, off), add(it.m.max, off)];
const bounds = (list, all) => around(list.filter(it => all || (visible(it) && !it.overlay && (it.alpha ?? 1) > 0.01)).map(it => boxOf(it)));
const size = b => b ? sub(b[1], b[0]).map(v => +v.toFixed(1)).join(" × ") + " mm" : "";

// ------------------------------------------------------------------ framing
// The distance from which a box just fits a space of the canvas, seen from this angle.
function fitDist([lo, hi], F, theta, phi) {
  const [, , w, h] = cmpItems ? halves(F)[0] : F;
  const b = backward(theta, phi), r = norm(cross([0, 0, 1], b)), u = cross(b, r), half = sub(hi, lo).map(v => v / 2);
  let d = 0;
  for (let i = 0; i < 8; i++) {
    const c = half.map((v, a) => i >> a & 1 ? v : -v);
    d = Math.max(d, Math.max(Math.abs(dot(c, r)) * h / w, Math.abs(dot(c, u))) / LENS / 0.95 + dot(c, b));
  }
  return d || 100;
}
function frameAll(keepAngle, given, ms) {
  if (mode === "simulate" && !given) { simLook("All", keepAngle); return; }      // the machine, not the cases that flew off
  const all = items.concat(cmpItems || []), b = given || bounds(all) || bounds(all, true);
  if (!b) { redraw(); return; }
  const [lo, hi] = b, to = { target: lo.map((x, a) => (x + hi[a]) / 2) }, now = { ...cam, ...(move && move.to) };
  if (!keepAngle) { const [theta, phi] = cfg && cfg.angle || [-1.05, 0.6]; to.theta = now.theta + ((theta - now.theta + Math.PI) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI) - Math.PI; to.phi = phi; }      // the short way round
  cam.space = freeArea(); cam.box = b;
  to.fit = to.dist = fitDist(b, cam.space, to.theta ?? now.theta, to.phi ?? now.phi); to.free = cam.space;
  moveTo(to, !drawn, ms);
  drawn = true;
}
// The space for the model changed (a panel, the sheet, the window): the model moves over and keeps its size relative to it.
function relayout(at_once) {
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
const arrive = () => { A.hand = true; if (move) { Object.assign(cam, move.to); move = null; } };      // a hand on the model ends the move

// ------------------------------------------------------------------ section tool
// The cut keeps the side away from the default camera: x below the plane, y above it, z below it. "Flip" keeps the other side.
const SEC_SIGN = { x: 1, y: -1, z: 1 };
function clipPlane() {
  const a = $("sec").value, b = a && bounds(items.concat(cmpItems || []), true);
  if (!b) return [0, 0, 0, 1];
  const i = "xyz".indexOf(a), into = (b[1][i] - b[0][i]) * (+$("secpos").value / 1000), pos = b[0][i] + into;
  $("secposv").textContent = into.toFixed(1) + " mm";
  const n = [0, 0, 0]; n[i] = SEC_SIGN[a] * ($("secflip").getAttribute("aria-pressed") === "true" ? -1 : 1);
  return [...n, n[i] * pos];
}
$("sec").onchange = () => { const on = !!$("sec").value; press($("sectool"), on); $("secpos").disabled = $("secflip").disabled = !on; if (!on) $("secposv").textContent = ""; redraw(); };
$("secpos").oninput = redraw;
$("secflip").onclick = () => { press($("secflip"), $("secflip").getAttribute("aria-pressed") !== "true"); redraw(); };

// ------------------------------------------------------------------ controls
const ptrs = new Map(); let pinch = 0, mid = null, tap = null, lastTap = 0;
canvas.addEventListener("contextmenu", e => e.preventDefault());
canvas.addEventListener("pointerdown", e => {
  arrive(); canvas.setPointerCapture(e.pointerId); ptrs.set(e.pointerId, [e.clientX, e.clientY]); pinch = 0; mid = null;
  tap = ptrs.size === 1 ? { x: e.clientX, y: e.clientY, t: performance.now() } : null;
});
canvas.addEventListener("pointerup", e => {
  const ms = performance.now() - (tap ? tap.t : 0), moved = tap ? Math.hypot(e.clientX - tap.x, e.clientY - tap.y) : Infinity;
  const click = ptrs.size === 1 && e.button === 0 && ms < 700 && moved < 6;
  ptrs.delete(e.pointerId); pinch = 0; mid = null; tap = null;
  if (MS.on) { if (click) measureClick(e); }
  else if (mode === "playground") { if (click) playClick(e); }   // a click (or tap) that didn't move places, removes or opens a box
  else if (mode === "simulate" && click && simClick(e)) lastTap = 0;      // on a case: follow it
  // double-tap resets the view (touch screens don't send dblclick reliably)
  else if (e.pointerType !== "mouse" && ms < 300 && moved < 12) {
    if (performance.now() - lastTap < 350) { frameAll(false); lastTap = 0; } else lastTap = performance.now();
  }
});
canvas.addEventListener("pointercancel", e => { ptrs.delete(e.pointerId); pinch = 0; mid = null; tap = null; });
function pan(dx, dy) {
  const { r, u } = matrices(), s = cam.dist * 2 * LENS / cam.free[3];      // the model stays under the finger
  cam.target = cam.target.map((t, a) => t - (r[a] * dx - u[a] * dy) * s);
}
canvas.addEventListener("pointermove", e => {
  if (!ptrs.has(e.pointerId)) return;
  const [x0, y0] = ptrs.get(e.pointerId), dx = e.clientX - x0, dy = e.clientY - y0;
  ptrs.set(e.pointerId, [e.clientX, e.clientY]);
  if (tap && Math.hypot(e.clientX - tap.x, e.clientY - tap.y) > 12) tap = null;
  if (ptrs.size > 2) return;
  if (ptrs.size === 2) {                                   // two fingers: pinch zoom and pan
    const [a, b] = [...ptrs.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]), m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    if (pinch) zoom(pinch / d); pinch = d;
    if (mid) pan(m[0] - mid[0], m[1] - mid[1]); mid = m;
  } else if (e.buttons & 2 || e.shiftKey) {               // pan
    pan(dx, dy);
  } else {                                                // orbit
    cam.theta -= dx * 0.008; cam.phi = Math.max(-1.5, Math.min(1.5, cam.phi + dy * 0.008));
  }
  redraw();
});
function zoom(f) { arrive(); cam.dist = Math.max(cam.fit * 0.05, Math.min(cam.fit * 5, cam.dist * f)); redraw(); }
canvas.addEventListener("wheel", e => { e.preventDefault(); zoom(Math.exp(e.deltaY * 0.0012)); }, { passive: false });
canvas.addEventListener("dblclick", () => { if (mode !== "playground" && !MS.on) frameAll(false); });

// ------------------------------------------------------------------ measuring
// Two points picked on the models (a ray against every visible triangle; a point within 8 px of a triangle's corner
// snaps to it), the distance between them and its x, y, z parts, drawn over the view.
const MS = { on: false, pts: [] };
function rayAt(e) {                                    // a ray through a point of the canvas, world coordinates
  const pane = panes()[0], [x, y, w, h] = pane.free, k = LENS / (h / 2), c = canvas.getBoundingClientRect(), { eye, r, u, f } = matrices(pane);
  const dx = (e.clientX - c.left - x - w / 2) * k, dy = (y + h / 2 - e.clientY + c.top) * k;
  return { o: eye, d: norm([0, 1, 2].map(i => f[i] + dx * r[i] + dy * u[i])) };
}
function toScreen(p) {                                 // a world point -> [x, y] in the canvas, CSS pixels (null: behind)
  const pane = panes()[0], [, , w, h] = pane.rect, { vp } = matrices(pane);
  const c = [0, 1, 2, 3].map(i => vp[i] * p[0] + vp[4 + i] * p[1] + vp[8 + i] * p[2] + vp[12 + i]);
  return c[3] > 1e-6 ? [(c[0] / c[3] + 1) / 2 * w, (1 - c[1] / c[3]) / 2 * h] : null;
}
function pickPoint(e) {
  const ray = rayAt(e), clip = clipPlane();
  let best = null;
  for (const it of items) {
    if (!visible(it) || it.overlay || it.tile || (it.alpha ?? 1) < 0.3 || !it.m.v) continue;
    const hb = hitAABB(ray, ...boxOf(it));
    if (!hb || (best && hb.t > best.t)) continue;
    const { v, pose } = it.m, off = shifts(it.m, it.off), o = [], d = [];
    pose.forEach(([k, s], a) => { o[k] = s * (ray.o[a] - off[a]); d[k] = s * ray.d[a]; });      // the ray in the file's coordinates
    for (let i = 0; i < v.length; i += 9) {          // Möller–Trumbore
      const e1x = v[i+3] - v[i], e1y = v[i+4] - v[i+1], e1z = v[i+5] - v[i+2], e2x = v[i+6] - v[i], e2y = v[i+7] - v[i+1], e2z = v[i+8] - v[i+2];
      const px = d[1] * e2z - d[2] * e2y, py = d[2] * e2x - d[0] * e2z, pz = d[0] * e2y - d[1] * e2x, det = e1x * px + e1y * py + e1z * pz;
      if (Math.abs(det) < 1e-12) continue;
      const inv = 1 / det, tx = o[0] - v[i], ty = o[1] - v[i+1], tz = o[2] - v[i+2], u = (tx * px + ty * py + tz * pz) * inv;
      if (u < 0 || u > 1) continue;
      const qx = ty * e1z - tz * e1y, qy = tz * e1x - tx * e1z, qz = tx * e1y - ty * e1x, w = (d[0] * qx + d[1] * qy + d[2] * qz) * inv;
      if (w < 0 || u + w > 1) continue;
      const t = (e2x * qx + e2y * qy + e2z * qz) * inv;
      if (t <= 0 || (best && t >= best.t)) continue;
      const p = ray.o.map((x, a) => x + t * ray.d[a]);
      if (dot(p, clip) > clip[3]) continue;   // cut away by the section
      best = { t, p, it, corners: [0, 3, 6].map(k => shown3(pose, off, v, i + k)) };
    }
  }
  if (!best) return null;
  const r = canvas.getBoundingClientRect(), at = [e.clientX - r.left, e.clientY - r.top];
  let snap = null, dmin = 8;
  for (const q of best.corners) {
    const s = toScreen(q), px = s ? Math.hypot(s[0] - at[0], s[1] - at[1]) : Infinity;
    if (px < dmin) { dmin = px; snap = q; }
  }
  return { p: snap || best.p, snap: !!snap, name: best.it.name || "" };
}
function measureClick(e) {
  if (cmpItems) { status("Measuring works on one model at a time: close the comparison", 2500); return; }
  const hit = pickPoint(e);
  if (!hit) { status("Nothing there: pick a point on a model", 1500); return; }
  if (MS.pts.length >= 2) MS.pts = [];
  MS.pts.push(hit); status(""); redraw();
}
const f2 = v => (Math.abs(v) < 0.005 ? 0 : v).toFixed(2);
function measureDraw() {
  const svg = $("msvg"), out = $("readout"), sp = MS.on ? MS.pts.map(q => toScreen(q.p)) : [], [a, b] = sp;
  out.hidden = !(a && b);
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
  MS.on = on; MS.pts = [];
  press($("measure"), on);
  canvas.style.cursor = on ? "crosshair" : "";
  if (on) { status("Pick a point on the model, then another", 2500); if (mode === "playground") playHover(null); }
  redraw();
}
$("measure").onclick = () => measureMode(!MS.on);
addEventListener("keydown", e => { if (e.key === "Escape" && MS.on && MS.pts.length) { MS.pts = []; redraw(); } });
$("tone").checked = stored("tone") !== "0";
$("tone").onchange = () => { store("tone", $("tone").checked ? "1" : "0"); redraw(); };
