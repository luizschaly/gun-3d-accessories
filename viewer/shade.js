"use strict";
// How the scene is drawn: the canvas, the shaders, the light and its shadows, the floor's grid, the parts' edges.
// render.js says what is drawn and from where (draw() there calls paint() here).
const canvas = $("view");
const gl = canvas.getContext("webgl2", { antialias: true });

// ------------------------------------------------------------------ the display's choices (View options)
// style: "standard" (edges drawn, even light), "realistic" (plastic with its printed layers, metal rounds), "parts" (each
// part its own colour). edges: drawn or not. ghost: see-through. grid: the floor's lines. floor: its height, when a scene has its own.
// bend: how many times larger than life a loaded part's bending is drawn (stress.js)
const LOOK = { style: "standard", edges: true, ghost: false, grid: true, floor: null, step: 0, taps: 16, scale: 1, bend: 0, grow: null };
const PART_COLORS = ["#5B8DB8", "#D08C4A", "#6FA872", "#B5667A", "#8C7BB8", "#C9B458", "#5FA8A3", "#A98467"].map(h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255));

// ------------------------------------------------------------------ shaders
const HEAD = `#version 300 es
  precision highp float; precision highp sampler2DShadow; precision highp sampler2D;`;
// rot, off: the mesh's pose and place in its assembly; brot, boff: where physics has moved that assembly's body
// felt: a loaded part's corner (stress.js): how far it moves, mm, and its stress as a part of the colours' scale (below 0: none)
const PLACE = `in vec3 p; in vec3 n; in vec4 felt; uniform mat3 rot, brot; uniform vec3 off, boff; uniform mat4 vp; uniform float bend;`;
const VS = HEAD + PLACE + `out vec3 vn, vw, vl, vo; out float heat; flat out vec3 up;
  invariant gl_Position;
  void main() { vo = p; heat = felt.w; vl = rot * p + off + felt.xyz * bend; vw = brot * vl + boff; vn = brot * (rot * n); up = brot * rot[2]; gl_Position = vp * vec4(vw, 1.0); }`;
// The light. sun(): how much of the key light reaches a point (a depth map seen from the light). sky(): how much of the
// sky above it is open (a height map seen from straight above): what darkens holes, gaps and the floor under a part.
const LIGHT = `
  uniform sampler2DShadow sunMap; uniform sampler2D skyMap; uniform mat4 sunM; uniform vec4 skyM; uniform vec2 skyZ; uniform vec3 key; uniform float reach, soft; uniform int taps;
  float grain() { return fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) * 6.2831853; }
  vec2 tap(int i, float turn) { float r = sqrt((float(i) + 0.5) / float(taps)), a = float(i) * 2.3999632 + turn; return r * vec2(cos(a), sin(a)); }
  float sun(vec3 w, float wide, float turn) {
    vec3 s = (sunM * vec4(w, 1.0)).xyz * 0.5 + 0.5;
    if (any(lessThan(s.xy, vec2(0.0))) || any(greaterThan(s.xy, vec2(1.0)))) return 1.0;
    s.z = min(s.z, 1.0);                                      // the floor beyond the parts, where their shadow falls
    float v = 0.0;
    for (int i = 0; i < taps; i++) v += texture(sunMap, vec3(s.xy + tap(i, turn) * wide * soft, s.z));
    return v / float(taps);
  }
  float sky(vec3 w, float r, float fade, float turn) {
    float shut = 0.0;
    for (int i = 0; i < taps; i++) {
      vec2 q = (w.xy + tap(i, turn) * r - skyM.xy) * skyM.zw;
      if (any(lessThan(q, vec2(0.0))) || any(greaterThan(q, vec2(1.0)))) continue;
      float d = texture(skyMap, q).r;
      if (d > 0.9999) continue;
      float over = skyZ.x - d * skyZ.y - w.z;
      shut += smoothstep(0.1, 0.35 * r, over) / (1.0 + max(over, 0.0) * fade);
    }
    return 1.0 - shut / float(taps);
  }`;
// clip: section plane (points with dot(p, clip.xyz) > clip.w are cut away); sec = 1 paints the inside faces as the cut.
// The stress colours: like metal warming up, lighter all the way; and one that is none of them, for plastic past breaking.
const HEAT = ["#66767A", "#8E5A50", "#C2552F", "#EB8630", "#F8C355", "#FFF3CC"], BROKEN = "#FF3388", heatRGB = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255);
document.documentElement.style.setProperty("--heat", `linear-gradient(90deg, ${HEAT.join()})`);
const FS = HEAD + LIGHT + `in vec3 vn, vw, vl, vo; in float heat; flat in vec3 up; out vec4 color;
  uniform vec3 col, col2, eye, hot, ramp[6], broken; uniform vec4 clip, tt, mat; uniform float sec, alpha, glow, ton, px;
  vec3 lin(vec3 c) { return pow(c, vec3(2.2)); }
  // a photo studio around the parts: a big soft light overhead, a tall one to the left, a dim room
  vec3 room(vec3 d, float r) {
    vec3 c = mix(vec3(0.16, 0.165, 0.165), vec3(0.62, 0.65, 0.65), smoothstep(-0.5 - r, 0.8 + r, d.z));
    float e = 0.06 + r * 0.9;
    vec2 a = abs(d.xy / max(d.z, 0.05) - vec2(0.25, -0.35)) - vec2(0.75, 0.45);
    c += 2.1 * (1.0 - smoothstep(-e, e, max(a.x, a.y))) * smoothstep(0.0, 0.25, d.z) / (1.0 + 2.0 * r);
    vec2 b = abs(d.yz / max(-d.x, 0.05) - vec2(-0.5, 0.35)) - vec2(0.22, 0.8);
    return c + 1.0 * (1.0 - smoothstep(-e, e, max(b.x, b.y))) * smoothstep(0.0, 0.25, -d.x) / (1.0 + 2.0 * r);
  }
  void main() {
    if (dot(vw, clip.xyz) > clip.w) discard;
    if (sec > 0.5 && !gl_FrontFacing) {                       // the cut: hatched, as in a drawing; sec 2: a print under way, its infill
      float h = abs(fract((gl_FragCoord.x + gl_FragCoord.y) / (9.0 * px)) - 0.5) * 9.0;
      color = vec4((sec > 1.5 ? mix(col, vec3(1.0), 0.3) : mix(col, vec3(0.78, 0.16, 0.14), 0.5)) * mix(0.62, 0.8, smoothstep(0.4, 1.2, h)), alpha); return;
    }
    vec3 N = normalize(vn), V = normalize(eye - vw); if (dot(N, V) < 0.0) N = -N;
    float rough = mat.x, metal = mat.y, turn = grain();
    vec3 G = N;
    if (mat.z > 0.0) {                                        // printed: layers 0.2 mm apart on the sides, lines on the flats
      float side = 1.0 - smoothstep(0.75, 0.95, abs(dot(N, up)));
      float a = vo.z / 0.2, b = (vo.x + vo.y) / 0.62, wa = fwidth(a), wb = fwidth(b);
      N = normalize(N + mat.z * (up * side * 0.34 * sin(a * 6.2831853) * (1.0 - smoothstep(0.25, 0.7, wa)) + (1.0 - side) * vec3(0.7, 0.7, 0.0) * 0.12 * sin(b * 6.2831853) * (1.0 - smoothstep(0.25, 0.7, wb))));
    }
    // two-colour labels: past the first 0.6 mm behind the labelled face (tt: its plane) the print is in the second colour
    vec3 own = ton > 0.5 && tt.w - dot(vl, tt.xyz) > 0.55 ? col2 : col;
    if (heat > -0.5) { float h = clamp(heat, 0.0, 1.0) * 5.0; int i = min(int(h), 4); own = heat > 1.5 ? broken : mix(ramp[i], ramp[i + 1], h - float(i)); }
    vec3 base = lin(mix(own, hot, glow)) * (1.0 - 0.42 * (max(own.r, max(own.g, own.b)) - min(own.r, min(own.g, own.b)))) * (heat > -0.5 ? 1.45 : 1.0);      // glow: a highlight, in the colour hot; the last factor deepens colours and leaves whites and greys
    float under = smoothstep(0.0, -0.5, V.z), open = mix(mix(0.22, 1.0, sky(vw + G * reach * 0.45, reach, 0.0, turn)), 1.0, under), lit = max(dot(N, key), 0.0);
    lit *= sun(vw + G * (0.25 + 0.02 * reach), 1.0, turn) * smoothstep(0.0, 0.1, dot(G, key));
    vec3 H = normalize(key + V), F0 = mix(vec3(0.04), base, metal);
    float nv = max(dot(N, V), 0.02), nh = max(dot(N, H), 0.0), a2 = pow(rough, 4.0), q = nh * nh * (a2 - 1.0) + 1.0, k = rough * rough * 0.5;
    float spec = a2 / (3.14159 * q * q) * 0.25 / ((nv * (1.0 - k) + k) * (lit * (1.0 - k) + k));
    vec3 F = F0 + (1.0 - F0) * pow(1.0 - max(dot(H, V), 0.0), 5.0), Fr = F0 + (max(vec3(1.0 - rough), F0) - F0) * pow(1.0 - nv, 5.0);
    vec3 around = mix(vec3(0.13, 0.13, 0.125), vec3(0.46, 0.49, 0.50), 0.5 + 0.5 * N.z) * open + (0.12 + 0.75 * under) * nv;      // the sky, the floor's bounce, a lamp by the camera (brighter from below)
    vec3 c = base * (1.0 - metal) * (around + 1.15 * lit) + mat.w * (F * spec * lit * 2.0 + Fr * room(reflect(-V, N), rough) * mix(0.35, 1.0, open));
    c += base * glow * 0.5;
    float l = dot(c, vec3(0.2126, 0.7152, 0.0722)); c *= (1.0 + l / 6.0) / (1.0 + l * 0.55);
    color = vec4(pow(c, vec3(1.0 / 2.2)), alpha);
  }`;
const MAP_VS = HEAD + PLACE + `out vec3 vw; invariant gl_Position; void main() { vec3 vl = rot * p + off + felt.xyz * bend; vw = brot * vl + boff; gl_Position = vp * vec4(vw, 1.0); }`;
const MAP_FS = HEAD + `in vec3 vw; uniform vec4 clip; void main() { if (dot(vw, clip.xyz) > clip.w) discard; }`;
const LINE_VS = HEAD + PLACE + `out vec3 vw; void main() { vec3 vl = rot * p + off + felt.xyz * bend; vw = brot * vl + boff; gl_Position = vp * vec4(vw, 1.0); }`;
const LINE_FS = HEAD + `in vec3 vw; uniform vec4 clip, ink; out vec4 color; void main() { if (dot(vw, clip.xyz) > clip.w) discard; color = ink; }`;
// The floor: lines every step and every ten steps (mm), the shadows, all fading into the page's background
const FLOOR_VS = HEAD + `in vec3 p; uniform mat4 vp; uniform vec4 spot; out vec3 vw; void main() { vw = vec3(spot.xy + p.xy * spot.w, spot.z); gl_Position = vp * vec4(vw, 1.0); }`;
const FLOOR_FS = HEAD + LIGHT + `in vec3 vw; out vec4 color; uniform vec4 spot; uniform vec3 grid;
  float lines(float s) { vec2 q = vw.xy / s, w = fwidth(q), d = abs(fract(q - 0.5) - 0.5) / w; vec2 v = (1.0 - min(d, 1.0)) * (1.0 - smoothstep(0.12, 0.5, w)); return max(v.x, v.y); }
  void main() {
    float turn = grain(), away = length(vw.xy - spot.xy) / spot.w, edge = 1.0 - smoothstep(0.12, 0.85, away);
    if (edge < 0.004) discard;
    float shade = 0.44 * (1.0 - sun(vw + vec3(0.0, 0.0, 0.15), 2.2, turn)) + 0.5 * (1.0 - sky(vw, reach * 1.7, 0.035, turn));
    float a = grid.z * max(lines(grid.x) * grid.y * 0.10, lines(grid.x * 10.0) * 0.2) * edge;
    shade = min(shade, 0.72) * edge;
    color = vec4(vec3(0.93, 0.97, 0.95) * a * (1.0 - shade), a + shade * (1.0 - a));
  }`;

function program(vs, fs) {                             // its uniforms' places, by name
  const prog = gl.createProgram(), un = { prog };
  for (const [type, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
    const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(prog, s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) console.error(gl.getShaderInfoLog(s));
  }
  gl.bindAttribLocation(prog, 0, "p"); gl.bindAttribLocation(prog, 1, "n"); gl.bindAttribLocation(prog, 2, "felt");
  gl.linkProgram(prog);
  for (let i = gl.getProgramParameter(prog, gl.ACTIVE_UNIFORMS) || 0; i--;) { const { name } = gl.getActiveUniform(prog, i); un[name] = gl.getUniformLocation(prog, name); }
  return un;
}
let PART, MAP, LINE, FLOOR, floorQuad;
if (gl) {
  [PART, MAP, LINE, FLOOR] = [[VS, FS], [MAP_VS, MAP_FS], [LINE_VS, LINE_FS], [FLOOR_VS, FLOOR_FS]].map(s => program(...s));
  gl.enableVertexAttribArray(0); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL);
  floorQuad = buffer(new Float32Array([-1, -1, 0, 1, -1, 0, -1, 1, 0, 1, 1, 0]));
  gl.useProgram(PART.prog); gl.uniform3fv(PART.col2, [0.93, 0.905, 0.855]);      // the labels' second colour: a light ivory
  gl.uniform3fv(PART["ramp[0]"], HEAT.flatMap(heatRGB)); gl.uniform3fv(PART.broken, heatRGB(BROKEN)); gl.vertexAttrib4f(2, 0, 0, 0, -1);
  for (const u of [PART, FLOOR]) { gl.useProgram(u.prog); gl.uniform1i(u.sunMap, 0); gl.uniform1i(u.skyMap, 1); }
}
function buffer(arr) { const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, arr, gl.STATIC_DRAW); return b; }
const release = m => { if (m) { gl.deleteBuffer(m.pos); gl.deleteBuffer(m.nrm); if (m.geo.lines && !m.geo.lent) gl.deleteBuffer(m.geo.lines); m.geo.gone = true; } };

// ------------------------------------------------------------------ smooth normals and edges, worked out beside the page
// Corners whose faces meet at less than 32 degrees are shaded as one round surface; a sharper meeting is an edge, drawn
// as a line. A worker does it after the mesh is first shown (0.1 to 0.2 s for a big tray); until then it is flat.
function smoothAndEdges() {
  onmessage = ({ data: { id, v } }) => {
    const nc = v.length / 3, nt = nc / 3, size = 1 << Math.ceil(Math.log2(nc * 1.5 + 8)), mask = size - 1, table = new Int32Array(size).fill(-1), vid = new Int32Array(nc);
    const q = new Int32Array(v.length); for (let i = 0; i < v.length; i++) q[i] = Math.round(v[i] * 500);
    let nv = 0; const first = new Int32Array(nc);
    for (let i = 0; i < nc; i++) {                     // the same place: the same vertex
      const a = q[3 * i], b = q[3 * i + 1], c = q[3 * i + 2]; let h = (Math.imul(a, 73856093) ^ Math.imul(b, 19349663) ^ Math.imul(c, 83492791)) & mask;
      for (;; h = (h + 1) & mask) { const k = table[h]; if (k < 0) { table[h] = nv; first[nv] = i; vid[i] = nv++; break; } const j = 3 * first[k]; if (q[j] === a && q[j + 1] === b && q[j + 2] === c) { vid[i] = k; break; } }
    }
    const fn = new Float32Array(3 * nt), angle = new Float32Array(nc);
    for (let t = 0; t < nt; t++) {
      const o = 9 * t, e = [0, 1, 2].map(k => { const a = o + 3 * k, b = o + 3 * ((k + 1) % 3), d = [v[b] - v[a], v[b + 1] - v[a + 1], v[b + 2] - v[a + 2]], l = Math.hypot(...d) || 1; return d.map(x => x / l); });
      const [a, , b] = e, x = [b[1] * a[2] - b[2] * a[1], b[2] * a[0] - b[0] * a[2], b[0] * a[1] - b[1] * a[0]], l = Math.hypot(...x) || 1;
      fn[3 * t] = x[0] / l; fn[3 * t + 1] = x[1] / l; fn[3 * t + 2] = x[2] / l;
      for (let k = 0; k < 3; k++) { const p = e[k], r = e[(k + 2) % 3]; angle[3 * t + k] = Math.acos(Math.max(-1, Math.min(1, -(p[0] * r[0] + p[1] * r[1] + p[2] * r[2])))); }
    }
    const at = new Int32Array(nv + 1), of = new Int32Array(nc);        // the corners at each vertex
    for (let i = 0; i < nc; i++) at[vid[i] + 1]++;
    for (let i = 0; i < nv; i++) at[i + 1] += at[i];
    const fill = at.slice(); for (let i = 0; i < nc; i++) of[fill[vid[i]]++] = i;
    const nrm = new Int8Array(4 * nc), same = Math.cos(32 * Math.PI / 180);
    for (let i = 0; i < nc; i++) {
      const f = 3 * (i / 3 | 0), a = fn[f], b = fn[f + 1], c = fn[f + 2]; let x = 0, y = 0, z = 0;
      for (let k = at[vid[i]]; k < at[vid[i] + 1]; k++) { const j = of[k], g = 3 * (j / 3 | 0); if (fn[g] * a + fn[g + 1] * b + fn[g + 2] * c > same) { const w = angle[j]; x += w * fn[g]; y += w * fn[g + 1]; z += w * fn[g + 2]; } }
      const l = 127 / (Math.hypot(x, y, z) || 1); nrm[4 * i] = Math.round(x * l); nrm[4 * i + 1] = Math.round(y * l); nrm[4 * i + 2] = Math.round(z * l);
    }
    const seen = new Map(), out = [];                  // an edge: seen from both its faces
    for (let i = 0; i < nc; i++) {
      const t = i / 3 | 0, j = 3 * t + (i + 1) % 3, a = vid[i], b = vid[j], key = a < b ? a * nv + b : b * nv + a, o = seen.get(key);
      if (o === undefined) { seen.set(key, t); continue; }
      seen.delete(key);
      if (fn[3 * t] * fn[3 * o] + fn[3 * t + 1] * fn[3 * o + 1] + fn[3 * t + 2] * fn[3 * o + 2] < same) out.push(v[3 * i], v[3 * i + 1], v[3 * i + 2], v[3 * j], v[3 * j + 1], v[3 * j + 2]);
    }
    const lines = new Float32Array(out);
    postMessage({ id, nrm, lines }, [nrm.buffer, lines.buffer]);
  };
}
let smoother = null, asked = 0; const waiting = new Map();
function refine(m) {
  const g = m.geo; if (g.asked || !m.v) return; g.asked = true;
  try {
    if (!smoother) {
      smoother = new Worker(URL.createObjectURL(new Blob([`(${smoothAndEdges})()`], { type: "text/javascript" })));
      smoother.onmessage = ({ data: { id, nrm, lines } }) => {
        const w = waiting.get(id); waiting.delete(id); if (!w || w.geo.gone) return;
        gl.bindBuffer(gl.ARRAY_BUFFER, w.nrm); gl.bufferData(gl.ARRAY_BUFFER, nrm, gl.STATIC_DRAW);
        if (w.geo.lines && !w.geo.lent) gl.deleteBuffer(w.geo.lines);      // lent: another mesh's, until its own are there (edit.js)
        w.geo.lent = false; w.geo.lines = buffer(lines); w.geo.ends = lines; w.geo.count = lines.length / 3; redraw();
      };
    }
    waiting.set(++asked, m); smoother.postMessage({ id: asked, v: m.v });
  } catch (e) { console.warn("flat shading only:", e); }
}

// ------------------------------------------------------------------ the light's two maps
const SUN = [-0.52, -0.3, 0.8].map((v, i, a) => v / Math.hypot(...a)); let maps = null;
function depthMap(size, compare) {
  const tex = gl.createTexture(), fb = gl.createFramebuffer(), f = compare ? gl.LINEAR : gl.NEAREST;
  gl.bindTexture(gl.TEXTURE_2D, tex); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, size, size);
  for (const [k, v] of [["MIN_FILTER", f], ["MAG_FILTER", f], ["WRAP_S", gl.CLAMP_TO_EDGE], ["WRAP_T", gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, gl["TEXTURE_" + k], v);
  if (compare) gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE);
  gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, tex, 0);
  gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE);
  return { tex, fb, size };
}
// Orthographic, looking along -dir at a box: the matrix, and the box's size across
function shine(dir, [lo, hi]) {
  const r = norm(cross(Math.abs(dir[2]) > 0.99 ? [0, 1, 0] : [0, 0, 1], dir)), u = cross(dir, r), mid = lo.map((v, a) => (v + hi[a]) / 2), half = lo.map((v, a) => (hi[a] - v) / 2);
  const [w, h, d] = [r, u, dir].map(x => half.reduce((s, v, a) => s + v * Math.abs(x[a]), 0) + 0.5);
  return { w, h, d, m: [r[0] / w, u[0] / h, -dir[0] / d, 0, r[1] / w, u[1] / h, -dir[1] / d, 0, r[2] / w, u[2] / h, -dir[2] / d, 0, -dot(r, mid) / w, -dot(u, mid) / h, dot(dir, mid) / d, 1] };
}
const casts = it => (it.alpha ?? 1) > 0.5 && !it.overlay && !it.tile && it.role !== "arrow";
let mapFrame = 0;
function light(list, box, clip) {
  const P = maps = maps || { sun: depthMap(matchMedia(PHONE).matches ? 1536 : 2048, true), sky: depthMap(1024), key: "" }, on = list.filter(casts);
  // the maps are kept while nothing in the scene moves: turning the view doesn't redraw them
  const key = [LOOK.ghost, box, clip, LOOK.bend, ...on.map(i => [i.m.geo.id, i.m.count, i.off, i.m.rot, i.body ? [i.body.t, i.body.R] : "", i.felt ? i.felt.id : ""])].join();
  const skip = LOOK.taps < 10 && ++mapFrame % 3 && P.key;      // a slow device: the shadows follow at a third of the pace
  if (P.key !== key && !skip) {
    P.key = key; P.a = shine(SUN, box); P.b = shine([0, 0, 1], box); P.top = box[1][2] + 0.5; P.lo = [box[0][0] - 0.5, box[0][1] - 0.5];
    gl.useProgram(MAP.prog); gl.uniform4fv(MAP.clip, clip); gl.uniform1f(MAP.bend, LOOK.bend); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.5, 2);
    for (const [map, s] of [[P.sun, P.a], [P.sky, P.b]]) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, map.fb); gl.viewport(0, 0, map.size, map.size); gl.clear(gl.DEPTH_BUFFER_BIT); gl.uniformMatrix4fv(MAP.vp, false, s.m);
      if (!LOOK.ghost) for (const it of on) { put(MAP, it); gl.drawArrays(gl.TRIANGLES, 0, it.m.count); }
    }
    gl.disable(gl.POLYGON_OFFSET_FILL); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, canvas.width, canvas.height);
  }
  gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, P.sun.tex); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, P.sky.tex);
  const far = Math.hypot(...sub(box[1], box[0]));
  for (const u of [PART, FLOOR]) {
    gl.useProgram(u.prog); gl.uniformMatrix4fv(u.sunM, false, P.a.m); gl.uniform3fv(u.key, SUN); gl.uniform1i(u.taps, LOOK.taps);
    gl.uniform4f(u.skyM, P.lo[0], P.lo[1], 0.5 / P.b.w, 0.5 / P.b.h); gl.uniform2f(u.skyZ, P.top, 2 * P.b.d);
    gl.uniform1f(u.reach, Math.max(3, Math.min(11, far * 0.04))); gl.uniform1f(u.soft, Math.max(0.5, far * 0.0035) / P.a.w / 2);
  }
}

// ------------------------------------------------------------------ painting the scene
const HOT = [1, 0.42, 0.17];                           // an animation's highlight; what is picked glows in the interface's tint (--tint, ui.js)
const STILL = { R: new Float32Array([1, 0, 0, 0, 1, 0, 0, 0, 1]), t: [0, 0, 0] };
function put(u, it, lines) {                           // an item's triangles and its place, for a program; lines: its edges are drawn next
  const b = it.body || STILL, F = it.felt;
  if (F) { gl.enableVertexAttribArray(2); gl.bindBuffer(gl.ARRAY_BUFFER, lines ? F.lines : F.buf); gl.vertexAttribPointer(2, 4, gl.FLOAT, false, 0, 0); } else gl.disableVertexAttribArray(2);
  gl.bindBuffer(gl.ARRAY_BUFFER, it.m.pos); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
  gl.uniformMatrix3fv(u.rot, false, it.m.rot); gl.uniform3fv(u.off, shifts(it.m, it.off)); gl.uniformMatrix3fv(u.brot, false, b.R); gl.uniform3fv(u.boff, b.t);
}
// What it is made of, for the realistic style: [roughness, metal, printed layers, how much it shines]
function matter(it) {
  if (LOOK.style !== "realistic") return [0.55, 0, 0, 0.55];
  const n = it.name || "";
  if (n === "Rounds") return [0.26, 1, 0, 1];
  if (it.stretch) return [0.34, 0.6, 0, 1];             // the sorter's empty cases, in their caliber's colour
  if (/foam|sponge|strip/i.test(n)) return [0.95, 0, 0, 0.25];
  if (/bumper/i.test(n)) return [0.7, 0, 0, 0.6];
  return [0.42, 0, it.m.printed ? 1 : 0, 1];
}
function paint(all, { eye, vp }, tones, px) {
  const solid = [], over = [], faded = [], mm = cam.dist * 2 * LENS / cam.free[3];      // mm to a pixel of the page
  const floor = LOOK.floor, b = around(all.filter(casts).map(it => boxOf(it))) || [[0, 0, 0], [1, 1, 1]], z = Math.min(floor ?? Infinity, b[0][2]) - 0.05, clip = clipPlane();
  light(all, [[b[0][0], b[0][1], z], b[1]], clip);
  // mark: the part is picked, or can be pulled. An animation may fade items (alpha), make them glow, or draw an overlay: a copy of part of an item (a latch, a rib)
  // shown over it while highlighted
  for (const it of all) (it.overlay ? over : LOOK.ghost && casts(it) || (it.alpha ?? 1) <= 0.985 ? faded : solid).push(it);
  const start = () => { gl.useProgram(PART.prog); gl.enableVertexAttribArray(1); };
  gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(Math.min(1, 0.16 * px / mm), 1.5);      // a hair back, so the edges on them show; less from afar, or those inside a thin wall would too
  gl.disableVertexAttribArray(1); gl.useProgram(MAP.prog); gl.uniformMatrix4fv(MAP.vp, false, vp); gl.uniform4fv(MAP.clip, clip); gl.uniform1f(MAP.bend, LOOK.bend); gl.colorMask(false, false, false, false);
  for (const it of solid) { put(MAP, it); gl.drawArrays(gl.TRIANGLES, 0, it.m.count); }      // depth first: only what is seen gets shaded
  gl.colorMask(true, true, true, true);
  start(); gl.uniformMatrix4fv(PART.vp, false, vp); gl.uniform3fv(PART.eye, eye); gl.uniform4fv(PART.clip, clip); gl.uniform1f(PART.sec, LOOK.grow != null ? 2 : $("sec").value ? 1 : 0); gl.uniform1f(PART.px, px); gl.uniform1f(PART.bend, LOOK.bend);
  const marked = tintRGB(), names = LOOK.style === "parts" ? [...new Set(all.filter(casts).map(it => it.name))] : null, part = it => drawItem(it, tones, names && names.indexOf(it.name), marked);
  solid.forEach(part);
  gl.polygonOffset(-1, -6); over.forEach(part); gl.disable(gl.POLYGON_OFFSET_FILL);
  gl.enable(gl.BLEND); gl.disableVertexAttribArray(1);
  gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);     // the canvas is see-through: the page's gradient shows behind the model
  if (LOOK.edges) edges(solid, vp, clip, [0.02, 0.035, 0.04, px > 1.5 ? 0.62 : 0.5]);
  const lit = all.filter(it => it.mark); if (lit.length) edges(lit, vp, clip, [...marked, 1]);
  if (eye[2] > z) {                                    // the floor, seen from above only
    const lod = Math.log10(mm * 9), step = 10 ** Math.max(0, Math.ceil(lod)), wide = Math.max(cam.fit * 1.5, cam.dist * 1.6);
    if (LOOK.step !== step) { LOOK.step = step; $("scale").textContent = step < 1000 ? `${step} mm squares` : `${step / 1000} m squares`; }
    gl.useProgram(FLOOR.prog); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false);
    gl.uniformMatrix4fv(FLOOR.vp, false, vp); gl.uniform4f(FLOOR.spot, cam.target[0], cam.target[1], z, wide); gl.disableVertexAttribArray(2); gl.uniform3f(FLOOR.grid, step, Math.min(1, 2.2 * (Math.max(0, Math.ceil(lod)) - lod)), LOOK.grid ? 1 : 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, floorQuad); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    gl.depthMask(true); gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  }
  gl.depthMask(false); start(); faded.forEach(part); gl.disableVertexAttribArray(1);
  if (LOOK.ghost) edges(faded, vp, clip, [0.85, 0.92, 0.9, 0.26]);
  gl.depthMask(true); gl.disable(gl.BLEND);
}
function edges(list, vp, clip, ink) {
  gl.useProgram(LINE.prog); gl.uniformMatrix4fv(LINE.vp, false, vp); gl.uniform4fv(LINE.clip, clip); gl.uniform4fv(LINE.ink, ink); gl.uniform1f(LINE.bend, LOOK.bend);
  for (const it of list) if (it.m.geo.lines && !it.tile) {
    if (it.felt && !it.felt.lines) it.felt.lines = it.felt.along(it.m.geo.ends);
    put(LINE, it, true); gl.bindBuffer(gl.ARRAY_BUFFER, it.m.geo.lines); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0); gl.drawArrays(gl.LINES, 0, it.m.geo.count);
  }
}
function drawItem(it, tones, n, marked) {
  const { m, off, overlay } = it, glow = it.glow || (it.mark ? 0.3 : 0), u = PART, alpha = LOOK.ghost && casts(it) ? 0.2 : it.alpha ?? 1;
  refine(m); put(u, it);
  gl.bindBuffer(gl.ARRAY_BUFFER, m.nrm); gl.vertexAttribPointer(1, 3, gl.BYTE, true, 4, 0);
  gl.uniform3fv(u.col, n !== null && casts(it) && it.name !== "Rounds" ? PART_COLORS[n % PART_COLORS.length] : it.col); gl.uniform3fv(u.hot, it.glow ? HOT : marked); gl.uniform4fv(u.mat, matter(it));
  gl.uniform1f(u.alpha, overlay ? 1 : alpha); gl.uniform1f(u.glow, overlay ? Math.max(0.55, glow) : glow);
  const f = tones && m.tone;
  gl.uniform1f(u.ton, f ? 1 : 0);
  if (f) { const [a, s] = f, tt = [0, 0, 0, s * (m.home[s > 0 ? 1 : 0][a] + off[a])]; tt[a] = s; gl.uniform4fv(u.tt, tt); }
  gl.drawArrays(gl.TRIANGLES, 0, m.count);
}

// ------------------------------------------------------------------ keeping it smooth
// While something moves, count slow frames: a device that can't keep up gets softer shading and fewer pixels, then
// everything again once it rests.
const PACE = { last: 0, slow: 0, level: 0, rest: 0 };
const LEVELS = [[matchMedia(PHONE).matches ? 10 : 16, 1], [9, 0.8], [5, 0.6]];
LOOK.taps = LEVELS[0][0];
function pace() {
  const now = performance.now(), gap = now - PACE.last; PACE.last = now;
  if (gap < 700) PACE.slow = Math.max(0, PACE.slow + (gap > 34 ? 1 : -0.5));
  if (PACE.slow > 6 && PACE.level < 2) { PACE.level++; PACE.slow = 0; }
  [LOOK.taps, LOOK.scale] = LEVELS[PACE.level];
  clearTimeout(PACE.rest);
  if (PACE.level) PACE.rest = setTimeout(() => { [LOOK.taps, LOOK.scale] = LEVELS[0]; PACE.last = 0; frame = 0; draw(true); }, 260);
}
