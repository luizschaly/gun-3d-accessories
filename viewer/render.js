"use strict";
// Meshes (STL and the small viewer copies), WebGL drawing, camera, section, pointer controls and measuring.
// ------------------------------------------------------------------ STL -> flat-shaded triangle arrays
function parseSTL(buf) {
  const dv = new DataView(buf), n = buf.byteLength >= 84 ? dv.getUint32(80, true) : 0;
  let v;                                            // 9 floats per triangle
  if (84 + 50 * n === buf.byteLength) {             // binary
    v = new Float32Array(9 * n);
    for (let i = 0; i < n; i++) for (let k = 0; k < 9; k++) v[9 * i + k] = dv.getFloat32(84 + 50 * i + 12 + 4 * k, true);
  } else {                                          // ASCII
    const nums = [...new TextDecoder().decode(buf).matchAll(/vertex\s+(\S+)\s+(\S+)\s+(\S+)/g)].flatMap(m => [+m[1], +m[2], +m[3]]);
    v = new Float32Array(nums);
  }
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
  const nv = dv.getUint32(4, true), nt = dv.getUint32(8, true);
  const lo = [0, 1, 2].map(a => dv.getFloat32(12 + 4 * a, true)), hi = [0, 1, 2].map(a => dv.getFloat32(24 + 4 * a, true));
  const step = lo.map((l, a) => (hi[a] - l) / 65535);
  let p = 36;
  const next = () => { let x = 0, s = 0, c; do { c = b[p++]; x += (c & 127) * 2 ** s; s += 7; } while (c & 128); return x; };
  const verts = new Float32Array(nv * 3), q = [0, 0, 0];
  for (let i = 0; i < nv; i++) for (let a = 0; a < 3; a++) { const z = next(); q[a] += (z >>> 1) ^ -(z & 1); verts[3 * i + a] = lo[a] + q[a] * step[a]; }
  const v = new Float32Array(nt * 9);
  for (let k = 0, hw = 0; k < nt * 3; k++) {
    const j = hw - next(); if (j >= hw) hw = j + 1;
    v[3 * k] = verts[3 * j]; v[3 * k + 1] = verts[3 * j + 1]; v[3 * k + 2] = verts[3 * j + 2];
  }
  if (p !== b.length) throw new Error("viewer mesh: bad length");
  return finish(v);
}
function finish(v) {                                // per-face normals and bounds for 9-floats-per-triangle arrays
  const nrm = new Float32Array(v.length), min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < v.length; i += 9) {
    const ax = v[i+3]-v[i], ay = v[i+4]-v[i+1], az = v[i+5]-v[i+2], bx = v[i+6]-v[i], by = v[i+7]-v[i+1], bz = v[i+8]-v[i+2];
    let x = ay*bz - az*by, y = az*bx - ax*bz, z = ax*by - ay*bx; const l = Math.hypot(x, y, z) || 1; x /= l; y /= l; z /= l;
    for (let k = 0; k < 9; k += 3) {
      nrm[i+k] = x; nrm[i+k+1] = y; nrm[i+k+2] = z;
      for (let a = 0; a < 3; a++) { const c = v[i+k+a]; if (c < min[a]) min[a] = c; if (c > max[a]) max[a] = c; }
    }
  }
  return { v, nrm, min, max, tris: v.length / 9 };
}

// ------------------------------------------------------------------ WebGL
const canvas = $("view");
const gl = canvas.getContext("webgl", { antialias: true });
const VS = `attribute vec3 p; attribute vec3 n; uniform mat4 vp; uniform vec3 off;
  varying vec3 vn; varying vec3 vw;
  void main() { vw = p + off; vn = n; gl_Position = vp * vec4(vw, 1.0); }`;
// clip: section plane (points with dot(p, clip.xyz) > clip.w are cut away); sec = 1 paints the inside faces as the cut colour.
const FS = `precision highp float; varying vec3 vn; varying vec3 vw; uniform vec3 col; uniform vec3 eye; uniform vec4 clip; uniform float sec;
  uniform float alpha; uniform float glow; uniform vec4 tt; uniform float ton; uniform vec3 col2;
  void main() {
    if (dot(vw, clip.xyz) > clip.w) discard;
    if (sec > 0.5 && !gl_FrontFacing) { gl_FragColor = vec4(mix(col, vec3(0.78, 0.16, 0.14), 0.55) * 0.8, 1.0); return; }
    vec3 N = normalize(vn), V = normalize(eye - vw); if (dot(N, V) < 0.0) N = -N;
    vec3 L1 = normalize(vec3(0.45, -0.55, 0.75)), L2 = normalize(vec3(-0.4, 0.5, -0.5));
    float d = 0.72 * max(dot(N, L1), 0.0) + 0.22 * max(dot(N, L2), 0.0);
    float s = 0.18 * pow(max(dot(N, normalize(L1 + V)), 0.0), 48.0);
    // two-colour labels: past the first 0.6 mm behind the labelled face (tt: its plane) the print is in the second colour
    vec3 base = ton > 0.5 && tt.w - dot(vw, tt.xyz) > 0.55 ? col2 : col;
    vec3 c = mix(base, vec3(1.0, 0.42, 0.17), glow);         // glow: an animation's highlight
    gl_FragColor = vec4(c * (0.32 + 0.22 * (0.5 + 0.5 * N.z) + d) + s, alpha);
  }`;
function shader(type, src) { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; }
const prog = gl && gl.createProgram();
let at, un;
if (gl) {
  gl.attachShader(prog, shader(gl.VERTEX_SHADER, VS)); gl.attachShader(prog, shader(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(prog);
  gl.useProgram(prog);
  at = { p: gl.getAttribLocation(prog, "p"), n: gl.getAttribLocation(prog, "n") };
  un = Object.fromEntries(["vp", "off", "col", "eye", "clip", "sec", "alpha", "glow", "tt", "ton", "col2"].map(k => [k, gl.getUniformLocation(prog, k)]));
  gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL);
  gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
  gl.uniform3fv(un.col2, [0.93, 0.905, 0.855]);                      // the labels' second colour: a light ivory
}

const up = arr => { const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, arr, gl.STATIC_DRAW); return b; };   // a GPU buffer
const meshes = new Map();                            // path -> Promise<{pos, nrm, count, min, max, tris}>
// flip: the file is stored in its print pose (from v8 the lids lie plate-down); turn it 180 degrees about X inside
// its own bounding box to show it assembled. turn: [x, y], turn it 180 degrees about the vertical line through that
// point (the second copy of a split tray's half). stand: the file is stored standing on its end, the way it prints
// (a slider sleeve, closed end down); lay it down, its top end towards -y, at y = 0 and z = 0.
// Prefers the product's small copy in viewer-meshes/ when viewer-meshes/index.json lists the file; falls back to the STL.
let meshIndex = {};
const small = path => "viewer-meshes/" + path.replace(/\.stl$/i, ".mesh.gz");
const otherIndex = new Map();                        // another product's viewer-meshes/index.json, for files it holds
async function loadGeometry(path) {
  const full = normPath(BASE + path), m = /^(products\/[^/]+\/)(.*)$/.exec(full);
  let dir = BASE, rel = path, index = meshIndex;
  if (m && m[1] !== BASE) {
    [dir, rel] = [m[1], m[2]];
    if (!otherIndex.has(dir)) otherIndex.set(dir, readRoot(dir + "viewer-meshes/index.json").then(b => JSON.parse(new TextDecoder().decode(b))).catch(() => ({})));
    index = await otherIndex.get(dir);
  }
  if (!index[rel]) return readRoot(full).then(parseSTL);
  return readRoot(dir + small(rel) + "?v=" + String(index[rel]).slice(0, 10)).then(gunzip).then(parseMesh).catch(err => { console.warn(small(rel), err); return readRoot(full).then(parseSTL); });
}
function mesh(path, flip = false, turn = null, stand = false) {
  const key = BASE + path + (flip ? "#flip" : "") + (turn ? "#turn" + turn.join(",") : "") + (stand ? "#stand" : "");
  if (!meshes.has(key)) {
    const p = loadGeometry(path).then(m => {
      if (flip) {
        const sy = m.min[1] + m.max[1], sz = m.min[2] + m.max[2];
        for (let i = 0; i < m.v.length; i += 3) { m.v[i+1] = sy - m.v[i+1]; m.v[i+2] = sz - m.v[i+2]; m.nrm[i+1] = -m.nrm[i+1]; m.nrm[i+2] = -m.nrm[i+2]; }
      }
      if (stand) {                                  // (x, y, z) -> (x, zmax - z, y - ymin)
        const zt = m.max[2], yb = m.min[1];
        for (let i = 0; i < m.v.length; i += 3) {
          const y = m.v[i+1], z = m.v[i+2], ny = m.nrm[i+1], nz = m.nrm[i+2];
          m.v[i+1] = zt - z; m.v[i+2] = y - yb; m.nrm[i+1] = -nz; m.nrm[i+2] = ny;
        }
        const lo = m.min, hi = m.max;
        m.min = [lo[0], 0, 0]; m.max = [hi[0], hi[2] - lo[2], hi[1] - lo[1]];
      }
      if (turn) {
        const tx = 2 * turn[0], ty = 2 * turn[1];
        for (let i = 0; i < m.v.length; i += 3) { m.v[i] = tx - m.v[i]; m.v[i+1] = ty - m.v[i+1]; m.nrm[i] = -m.nrm[i]; m.nrm[i+1] = -m.nrm[i+1]; }
        const lo = m.min, hi = m.max;
        m.min = [tx - hi[0], ty - hi[1], lo[2]]; m.max = [tx - lo[0], ty - lo[1], hi[2]];
      }
      return { pos: up(m.v), nrm: up(m.nrm), count: m.v.length / 3, min: m.min, max: m.max, tris: m.tris, v: m.v, tone: labelFace(path, flip, turn) };
    });
    p.catch(() => meshes.delete(key));              // a failed load may be retried later
    meshes.set(key, p);
  }
  return meshes.get(key);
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
const cam = { theta: -1.05, phi: 0.6, dist: 400, target: [0, 0, 0], fit: 400 };
function matrices(aspect = canvas.width / canvas.height) {
  const { theta, phi, dist, target: t } = cam;
  const eye = [t[0] + dist * Math.cos(phi) * Math.cos(theta), t[1] + dist * Math.cos(phi) * Math.sin(theta), t[2] + dist * Math.sin(phi)];
  const f = norm(sub(t, eye)), r = norm(cross(f, [0, 0, 1])), u = cross(r, f);
  const view = [r[0], u[0], -f[0], 0, r[1], u[1], -f[1], 0, r[2], u[2], -f[2], 0, -dot(r, eye), -dot(u, eye), dot(f, eye), 1];
  const a = aspect, near = dist / 100, far = dist * 10, k = 1 / Math.tan(0.3);
  const proj = [k / a, 0, 0, 0, 0, k, 0, 0, 0, 0, (far + near) / (near - far), -1, 0, 0, 2 * far * near / (near - far), 0];
  return { eye, vp: mul(proj, view), r, u };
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
let frame = 0;
function draw() {
  frame = 0;
  const w = Math.round(canvas.clientWidth * DPR()), h = Math.round(canvas.clientHeight * DPR());
  if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
  // with the prototype panel open on a wide screen, the view uses the space to its right
  const cw = canvas.clientWidth, insetCss = panelInset(), x0 = Math.round(insetCss * DPR()), rCss = rightInset(), xr = Math.round(rCss * DPR());
  const half = x0 + Math.floor((w - x0 - xr) / 2), hh = Math.floor(h / 2), vert = stacked();
  // panes: [items, x, y, width, height]; a comparison is side by side, or top (A) and bottom (B) on a portrait screen
  const panes = !cmpItems ? [[items, x0, 0, w - x0 - xr, h]]
    : vert ? [[items, 0, hh, w, h - hh], [cmpItems, 0, 0, w, hh]]
    : [[items, x0, 0, half - x0, h], [cmpItems, half, 0, w - xr - half, h]];
  const splitCss = insetCss + (cw - insetCss - rCss) / 2;
  $("divider").classList.toggle("h", vert);
  $("divider").style.left = vert ? "" : splitCss + "px";
  $("lblA").style.right = vert ? "8px" : (cw - splitCss + 12) + "px";
  $("lblB").style.top = vert ? (canvas.clientHeight / 2 + 8) + "px" : "";
  $("lblB").style.right = vert ? "" : (rCss + 12) + "px";
  const clip = clipPlane();
  gl.uniform4fv(un.clip, clip); gl.uniform1f(un.sec, $("sec").value ? 1 : 0);
  gl.enable(gl.SCISSOR_TEST);
  for (const [list, x, y, pw, ph] of panes) {
    gl.viewport(x, y, pw, ph); gl.scissor(x, y, pw, ph);
    gl.clearColor(0.933, 0.941, 0.953, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    const { eye, vp } = matrices(pw / ph);
    gl.uniformMatrix4fv(un.vp, false, vp); gl.uniform3fv(un.eye, eye);
    // an animation may fade items (alpha), make them glow, or draw an overlay: a copy of part of an item (a latch, a
    // rib) shown over it while highlighted
    const pass = (pick, f) => { for (const it of list) if (visible(it) && pick(it)) { f && f(it); drawItem(it); } };
    const a = it => it.alpha ?? 1;
    pass(it => !it.overlay && a(it) > 0.985);
    gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(-1, -6);
    pass(it => it.overlay && a(it) > 0.01);
    gl.disable(gl.POLYGON_OFFSET_FILL);
    gl.enable(gl.BLEND); gl.depthMask(false);
    pass(it => !it.overlay && a(it) > 0.01 && a(it) <= 0.985);
    gl.depthMask(true); gl.disable(gl.BLEND);
  }
  measureDraw();
}
function drawItem(it) {
  gl.bindBuffer(gl.ARRAY_BUFFER, it.m.pos); gl.enableVertexAttribArray(at.p); gl.vertexAttribPointer(at.p, 3, gl.FLOAT, false, 0, 0);
  gl.bindBuffer(gl.ARRAY_BUFFER, it.m.nrm); gl.enableVertexAttribArray(at.n); gl.vertexAttribPointer(at.n, 3, gl.FLOAT, false, 0, 0);
  gl.uniform3fv(un.off, it.off); gl.uniform3fv(un.col, it.col);
  gl.uniform1f(un.alpha, it.overlay ? 1 : it.alpha ?? 1); gl.uniform1f(un.glow, it.overlay ? Math.max(0.55, it.glow || 0) : it.glow || 0);
  const f = $("tone").checked && it.m.tone;
  gl.uniform1f(un.ton, f ? 1 : 0);
  if (f) { const [a, sg] = f, n = [0, 0, 0]; n[a] = sg; gl.uniform4fv(un.tt, [...n, sg * ((sg > 0 ? it.m.max[a] : it.m.min[a]) + it.off[a])]); }
  gl.drawArrays(gl.TRIANGLES, 0, it.m.count);
}
const redraw = () => { if (gl && !frame) frame = requestAnimationFrame(draw); };
// phones have 3x screens and big meshes: 2x is sharp enough and keeps rotating smooth
const DPR = () => Math.min(devicePixelRatio || 1, 2);
// a comparison on a portrait screen is split top / bottom instead of left / right
const stacked = () => !!cmpItems && canvas.clientHeight > canvas.clientWidth * 1.05;

// On a wide screen the view leaves room for the panel on the left: the prototype panel, or the info panel during a comparison.
function panelInset() {
  const cw = canvas.clientWidth, br = $("browser"), inf = $("info");
  const el = !br.hidden ? br : cmpItems && !inf.hidden ? inf : null;
  return el && cw > 820 ? Math.min(el.offsetWidth + 24, cw / 2) : 0;
}
// ... and room on the right for the print planner
function rightInset() {
  const cw = canvas.clientWidth, el = $("planner");
  return !el.hidden && mode === "current" && cw > 820 ? Math.min(el.offsetWidth + 24, cw / 2) : 0;
}
function bounds(list, all) {
  const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
  for (const it of list) if (all || (visible(it) && !it.overlay && (it.alpha ?? 1) > 0.01)) for (let a = 0; a < 3; a++) { lo[a] = Math.min(lo[a], it.m.min[a] + it.off[a]); hi[a] = Math.max(hi[a], it.m.max[a] + it.off[a]); }
  return lo[0] <= hi[0] ? [lo, hi] : null;
}
const size = b => b ? sub(b[1], b[0]).map(v => +v.toFixed(1)).join(" × ") + " mm" : "";

function frameAll(keepAngle, given) {
  const b = given || bounds(items.concat(cmpItems || [])) || bounds(items.concat(cmpItems || []), true);
  if (!b) { redraw(); return; }
  const [lo, hi] = b;
  cam.target = lo.map((x, a) => (x + hi[a]) / 2);
  const cw = canvas.clientWidth || 1, ch = canvas.clientHeight || 1, inset = panelInset() + rightInset();
  const aspect = stacked() ? cw / (ch / 2) : (cw - inset) / (cmpItems ? 2 : 1) / ch;   // a narrow pane needs the camera further back
  // flat product trays frame tightly; boxes and service poses are taller, so prototypes get a whole-sphere fit
  cam.fit = cam.dist = (mode === "prototype" || cmpItems ? 1.95 : 1.5) * Math.max(1, 1.25 / aspect) * Math.hypot(...sub(hi, lo));
  if (ch < 450) cam.fit = cam.dist *= 1.25;                            // short phone views lose room to the bars
  if (!keepAngle) { cam.theta = -1.05; cam.phi = 0.6; }
  redraw();
}

// ------------------------------------------------------------------ section tool
// The cut keeps the side away from the default camera: x below the plane, y above it, z below it. "Flip" keeps the other side.
const SEC_SIGN = { x: 1, y: -1, z: 1 };
function clipPlane() {
  const a = $("sec").value;
  if (!a) return [0, 0, 0, 1];
  const b = bounds(items.concat(cmpItems || []), true);
  if (!b) return [0, 0, 0, 1];
  const i = "xyz".indexOf(a), pos = b[0][i] + (b[1][i] - b[0][i]) * (+$("secpos").value / 1000);
  const n = [0, 0, 0]; n[i] = SEC_SIGN[a] * ($("secflip").checked ? -1 : 1);
  return [...n, n[i] * pos];
}
$("sec").onchange = () => { $("secpos").hidden = $("secflipl").hidden = !$("sec").value; redraw(); };
$("secpos").oninput = $("secflip").onchange = redraw;

// ------------------------------------------------------------------ controls
const ptrs = new Map(); let pinch = 0, mid = null, tap = null, lastTap = 0;
canvas.addEventListener("contextmenu", e => e.preventDefault());
canvas.addEventListener("pointerdown", e => {
  canvas.setPointerCapture(e.pointerId); ptrs.set(e.pointerId, [e.clientX, e.clientY]); pinch = 0; mid = null;
  tap = ptrs.size === 1 ? { x: e.clientX, y: e.clientY, t: performance.now() } : null;
});
canvas.addEventListener("pointerup", e => {
  const single = ptrs.size === 1;
  ptrs.delete(e.pointerId); pinch = 0; mid = null;
  const click = single && tap && e.button === 0 && performance.now() - tap.t < 700 && Math.hypot(e.clientX - tap.x, e.clientY - tap.y) < 6;
  if (MS.on) { if (click) measureClick(e); tap = null; return; }
  // the playground: a click (or tap) that didn't move places, removes or opens a box
  if (mode === "playground") {
    if (click) playClick(e);
    tap = null; return;
  }
  // double-tap resets the view (touch screens don't send dblclick reliably)
  if (e.pointerType !== "mouse" && tap && performance.now() - tap.t < 300 && Math.hypot(e.clientX - tap.x, e.clientY - tap.y) < 12) {
    if (performance.now() - lastTap < 350) { frameAll(false); lastTap = 0; } else lastTap = performance.now();
  }
  tap = null;
});
canvas.addEventListener("pointercancel", e => { ptrs.delete(e.pointerId); pinch = 0; mid = null; tap = null; });
function pan(dx, dy) {
  const { r, u } = matrices(), s = cam.dist / canvas.clientHeight;
  cam.target = cam.target.map((t, a) => t - (r[a] * dx - u[a] * dy) * s);
}
canvas.addEventListener("pointermove", e => {
  if (!ptrs.has(e.pointerId)) return;
  const [x0, y0] = ptrs.get(e.pointerId), dx = e.clientX - x0, dy = e.clientY - y0;
  ptrs.set(e.pointerId, [e.clientX, e.clientY]);
  if (tap && Math.hypot(e.clientX - tap.x, e.clientY - tap.y) > 12) tap = null;
  if (ptrs.size === 2) {                                   // two fingers: pinch zoom and pan
    const [a, b] = [...ptrs.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]), m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    if (pinch) zoom(pinch / d); pinch = d;
    if (mid) pan(m[0] - mid[0], m[1] - mid[1]); mid = m;
  } else if (ptrs.size > 2) {
    return;
  } else if (e.buttons & 2 || e.shiftKey) {               // pan
    pan(dx, dy);
  } else {                                                // orbit
    cam.theta -= dx * 0.008; cam.phi = Math.max(-1.5, Math.min(1.5, cam.phi + dy * 0.008));
  }
  redraw();
});
function zoom(f) { cam.dist = Math.max(cam.fit * 0.05, Math.min(cam.fit * 5, cam.dist * f)); redraw(); }
canvas.addEventListener("wheel", e => { e.preventDefault(); zoom(Math.exp(e.deltaY * 0.0012)); }, { passive: false });
canvas.addEventListener("dblclick", () => { if (mode !== "playground" && !MS.on) frameAll(false); });

// ------------------------------------------------------------------ measuring
// Two points picked on the models (a ray against every visible triangle; a point within 8 px of a triangle's corner
// snaps to it), the distance between them and its x, y, z parts, drawn over the view.
const MS = { on: false, pts: [] };
function paneCss() {                                   // the main view's pane, CSS pixels
  const r = canvas.getBoundingClientRect(), x0 = panelInset();
  return { r, x0, w: Math.max(1, r.width - x0 - rightInset()), h: Math.max(1, r.height) };
}
function rayAt(e) {                                    // a ray through a point of the canvas, world coordinates
  const { r, x0, w, h } = paneCss(), a = w / h, t = Math.tan(0.3);
  const x = (e.clientX - r.left - x0) / w * 2 - 1, y = 1 - (e.clientY - r.top) / h * 2;
  const { eye, r: rv, u } = matrices(a), f = norm(sub(cam.target, eye));
  return { o: eye, d: norm([0, 1, 2].map(k => f[k] + x * a * t * rv[k] + y * t * u[k])) };
}
function toScreen(p) {                                 // a world point -> [x, y] in the canvas, CSS pixels (null: behind)
  const { x0, w, h } = paneCss(), { vp } = matrices(w / h);
  const c = [0, 1, 2, 3].map(i => vp[i] * p[0] + vp[4 + i] * p[1] + vp[8 + i] * p[2] + vp[12 + i]);
  return c[3] > 1e-6 ? [x0 + (c[0] / c[3] + 1) / 2 * w, (1 - c[1] / c[3]) / 2 * h] : null;
}
function pickPoint(e) {
  const ray = rayAt(e), d = ray.d, clip = clipPlane();
  let best = null;
  for (const it of items) {
    if (!visible(it) || it.overlay || it.tile || (it.alpha ?? 1) < 0.3 || !it.m.v) continue;
    const lo = it.m.min.map((v, a) => v + it.off[a]), hi = it.m.max.map((v, a) => v + it.off[a]), hb = hitAABB(ray, lo, hi);
    if (!hb || (best && hb.t > best.t)) continue;
    const v = it.m.v, o = ray.o.map((x, a) => x - it.off[a]);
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
      const p = [0, 1, 2].map(a => ray.o[a] + t * d[a]);
      if (p[0] * clip[0] + p[1] * clip[1] + p[2] * clip[2] > clip[3]) continue;   // cut away by the section
      best = { t, p, it, i };
    }
  }
  if (!best) return null;
  const { r } = paneCss(), at = [e.clientX - r.left, e.clientY - r.top];
  let snap = null, dmin = 8;
  for (let k = 0; k < 3; k++) {
    const q = [0, 1, 2].map(a => best.it.m.v[best.i + 3 * k + a] + best.it.off[a]), s = toScreen(q);
    if (s && Math.hypot(s[0] - at[0], s[1] - at[1]) < dmin) { dmin = Math.hypot(s[0] - at[0], s[1] - at[1]); snap = q; }
  }
  return { p: snap || best.p, snap: !!snap, name: best.it.name || "" };
}
function measureClick(e) {
  if (cmpItems) { status("Measuring works on one model at a time: close the comparison", 2500); return; }
  const hit = pickPoint(e);
  if (!hit) { status("Nothing there: click on a model", 1500); return; }
  if (MS.pts.length >= 2) MS.pts = [];
  MS.pts.push(hit); status(""); redraw();
}
const f2 = v => (Math.abs(v) < 0.005 ? 0 : v).toFixed(2);
function measureDraw() {
  const svg = $("msvg");
  if (!MS.on || !MS.pts.length) { if (svg.childElementCount) svg.replaceChildren(); return; }
  const sp = MS.pts.map(q => toScreen(q.p));
  let h = "";
  if (sp.length === 2 && sp[0] && sp[1]) {
    const [a, b] = MS.pts.map(q => q.p), dv = sub(b, a), dist = Math.hypot(...dv), m = [(sp[0][0] + sp[1][0]) / 2, (sp[0][1] + sp[1][1]) / 2];
    h += `<line x1="${sp[0][0]}" y1="${sp[0][1]}" x2="${sp[1][0]}" y2="${sp[1][1]}" stroke="#fff" stroke-width="4"/>`
       + `<line x1="${sp[0][0]}" y1="${sp[0][1]}" x2="${sp[1][0]}" y2="${sp[1][1]}" stroke="#d8432a" stroke-width="2"/>`
       + `<text x="${m[0] + 10}" y="${m[1] - 8}">${f2(dist)} mm</text>`
       + `<text class="sub" x="${m[0] + 10}" y="${m[1] + 8}">Δx ${f2(dv[0])} · Δy ${f2(dv[1])} · Δz ${f2(dv[2])}</text>`;
  }
  MS.pts.forEach((q, k) => { const s = sp[k]; if (!s) return;
    h += q.snap ? `<rect x="${s[0] - 4.5}" y="${s[1] - 4.5}" width="9" height="9" fill="#d8432a" stroke="#fff" stroke-width="2"/>`
                : `<circle cx="${s[0]}" cy="${s[1]}" r="4.5" fill="#d8432a" stroke="#fff" stroke-width="2"/>`; });
  svg.innerHTML = h;
}
function measureMode(on) {
  MS.on = on; MS.pts = [];
  $("measure").setAttribute("aria-pressed", on);
  canvas.style.cursor = on ? "crosshair" : "";
  if (on) { status("Measure: click a point on a model, then another", 2500); if (mode === "playground") playHover(null); }
  redraw();
}
$("measure").onclick = () => measureMode(!MS.on);
addEventListener("keydown", e => { if (e.key === "Escape" && MS.on && MS.pts.length) { MS.pts = []; redraw(); } });
$("tone").checked = (() => { try { return localStorage.getItem("tone") !== "0"; } catch { return true; } })();
$("tone").onchange = () => { try { localStorage.setItem("tone", $("tone").checked ? "1" : "0"); } catch {} redraw(); };
canvas.addEventListener("pointermove", e => { if (mode === "playground" && !MS.on && !ptrs.size && e.pointerType === "mouse") playHover(e); });
canvas.addEventListener("pointerleave", () => { if (mode === "playground") playHover(null); });
