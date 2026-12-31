"use strict";
// How the scene is drawn: the canvas, the shaders, the light and its shadows, the floor's grid, the parts' edges.
// What is drawn and from where, the page says: render.js, whose draw() calls paint() here, and for the home page's cards site/spin.js. It needs only its canvas (#view) and HOST.
const canvas = $("view");
const gl = canvas.getContext("webgl2", { antialias: true });
// What the page adds. redraw(): the picture isn't right any more. rested(): nothing has moved for a moment, a picture in full detail (pace()). lost(on): the browser has taken the 3D away, or given it back.
// mesh(path): a file's mesh, or what the Editor made of it (mesh.js)
const HOST = { redraw() {}, rested() {}, lost() {}, mesh: path => meshes.get(path) };
const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255);

// ------------------------------------------------------------------ the display's choices (View options)
// style: "standard" (edges drawn, even light), "realistic" (plastic with its printed layers, metal rounds), "parts" (each
// part its own colour). edges: drawn (true), not (false), or only the black parts', faintly (null: Realistic, unless someone chose). ghost: see-through. grid: the floor's lines. floor: its height, when a scene has its own.
// rub: friction is shown (friction.js): all is grey, but for the zones of an item that rub, it.zones: [{lo, hi: a box, from it.off, as the item stands, heat: 0 to 1 on the colours' scale, -1: how hard isn't known, -9: no colour, r0, r1, axis: only what is so far from the box's
// middle about that axis}, …], 8 at most, it.zrot: turned back by this first (a matrix by columns). And spots, wherever anything touches: [{p: the world's, r, heat}, …], 32 at most; it.touched: one of them is on this item, so it is seen through what hides it, as a zone is
// bend: how many times larger than life a loaded part's bending is drawn (stress.js). bed: how far a round print bed reaches: of the floor only the shadow is drawn, as far as that (the home page's cards)
const LOOK = { style: "standard", edges: true, ghost: false, grid: true, floor: null, step: 0, taps: 16, scale: 1, bend: 0, grow: null, holo: false, bed: null, rub: false, spots: [] };
const PART_COLORS = ["#5B8DB8", "#D08C4A", "#6FA872", "#B5667A", "#8C7BB8", "#C9B458", "#5FA8A3", "#A98467"].map(hex);

// ------------------------------------------------------------------ shaders
const HEAD = `#version 300 es
  precision highp float; precision highp sampler2DShadow; precision highp sampler2D;`;
// rot, off: the mesh's pose and place in its assembly; brot, boff: where physics has moved that assembly's body
// felt: a loaded part's corner (stress.js): how far it moves, mm, and its stress as a part of the colours' scale (below 0: none)
const PLACE = `in vec3 p; in vec3 n; in vec4 felt; uniform mat3 rot, brot; uniform vec3 off, boff; uniform mat4 vp; uniform float bend;`;
const VS = HEAD + PLACE + `out vec3 vn, vw, vl, vo; centroid out vec3 vc; out float heat; flat out vec3 up;
  invariant gl_Position;
  void main() { vo = p; heat = felt.w; vc = vl = rot * p + off + felt.xyz * bend; vw = brot * vl + boff; vn = brot * (rot * n); up = brot * rot[2]; gl_Position = vp * vec4(vw, 1.0); }`;
// The light. sun(): how much of the key light reaches a point (a depth map seen from the light). sky(): how much of the
// sky above it is open (a height map seen from straight above): what darkens holes, gaps and the floor under a part.
const LIGHT = `
  uniform sampler2DShadow sunMap; uniform sampler2D skyMap; uniform mat4 sunM; uniform vec4 skyM; uniform vec2 skyZ, disc[16]; uniform vec3 key; uniform float reach, soft; uniform int taps;
  mat2 grain() { float a = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) * 6.2831853, c = cos(a), s = sin(a); return mat2(c, s, -s, c); }
  // Both look at a disc of the map in "taps" places (disc, turned a little at every pixel). The first four are on its rim: where
  // they agree, which is nearly everywhere but at a shadow's edge, the rest would say the same.
  float sun(vec3 w, float wide, mat2 turn) {
    vec3 s = (sunM * vec4(w, 1.0)).xyz * 0.5 + 0.5; float v = 0.0;
    if (any(lessThan(s.xy, vec2(0.0))) || any(greaterThan(s.xy, vec2(1.0)))) return 1.0;
    s.z = min(s.z, 1.0); turn *= wide * soft;                 // the floor beyond the parts, where their shadow falls
    for (int i = 0; i < 4; i++) v += textureLod(sunMap, vec3(s.xy + turn * disc[i], s.z), 0.0);
    int n = v > 0.001 && v < 3.999 ? taps : 4; for (int i = 4; i < n; i++) v += textureLod(sunMap, vec3(s.xy + turn * disc[i], s.z), 0.0);
    return v / float(n);
  }
  float shutAt(vec2 at, float z, float r, float fade) {
    vec2 on = step(vec2(0.0), at) * step(at, vec2(1.0)); float d = textureLod(skyMap, at, 0.0).r, over = skyZ.x - d * skyZ.y - z;
    return on.x * on.y * step(d, 0.9999) * smoothstep(0.1, 0.35 * r, over) / (1.0 + max(over, 0.0) * fade);
  }
  float sky(vec3 w, float r, float fade, mat2 turn) {
    vec2 q = (w.xy - skyM.xy) * skyM.zw, m = r * skyM.zw; float shut = 0.0;
    if (any(lessThan(q, -m)) || any(greaterThan(q, 1.0 + m))) return 1.0;      // too far from the parts to have them overhead
    for (int i = 0; i < 4; i++) shut += shutAt(q + turn * disc[i] * m, w.z, r, fade);
    int n = shut > 0.001 && shut < 3.999 ? taps : 4; for (int i = 4; i < n; i++) shut += shutAt(q + turn * disc[i] * m, w.z, r, fade);
    return 1.0 - shut / float(n);
  }`;
// clip: section plane (points with dot(p, clip.xyz) > clip.w are cut away); sec = 1 paints the inside faces as the cut.
// The stress colours: like metal warming up, lighter all the way; and one that is none of them, for plastic past breaking.
const HEAT = ["#2F9E6C", "#86BD4C", "#EBC53E", "#F28C2F", "#E5512B", "#CF1B27"], BROKEN = "#9B45F0";
document.documentElement.style.setProperty("--heat", `linear-gradient(90deg, ${HEAT.join()})`);
const FS = HEAD + LIGHT + `in vec3 vn, vw, vl, vo; centroid in vec3 vc; in float heat; flat in vec3 up; out vec4 color;
  uniform vec3 col, col2, eye, hot, ramp[6], broken; uniform vec4 clip, tt, mat; uniform float sec, alpha, glow, ton, px, holo, card, black; uniform mat3 brot;
  uniform float rub, spotis[32]; uniform int zn, sn; uniform vec4 zlo[8], zhi[8], spots[32]; uniform vec2 zis[8]; uniform vec3 zoff; uniform mat3 zrot;
  // Friction: how hard it rubs here, 0 to 1; -1: nobody knows; -9: nothing rubs. Where two meet, the harder one
  float rubs() {
    float h = -9.0; vec3 q = zrot * (vl - zoff);
    for (int i = 0; i < zn; i++) {
      if (any(lessThan(q, zlo[i].xyz - 0.02)) || any(greaterThan(q, zhi[i].xyz + 0.02))) continue;
      if (zhi[i].w > 0.0) { vec3 d = q - (zlo[i].xyz + zhi[i].xyz) * 0.5; d[int(zis[i].y)] = 0.0; float r = length(d); if (r < zlo[i].w - 0.03 || r > zhi[i].w + 0.03) continue; }
      h = max(h, zis[i].x);
    }
    for (int i = 0; i < sn; i++) if (distance(vw, spots[i].xyz) < spots[i].w) h = max(h, spotis[i]);
    return h;
  }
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
    float drag = rub > 0.5 ? rubs() : -9.0; if (rub > 1.5 && (drag < -5.0 || sec > 0.5 && !gl_FrontFacing)) discard;      // rub 2: the zones alone, over what hides them
    if (sec > 0.5 && !gl_FrontFacing) {                       // the cut: hatched, as in a drawing; sec 2: a print under way, its infill
      if (rub > 0.5) { color = vec4(vec3(0.97, 1.0, 0.99) * mix(0.40, 0.66, dot(col, vec3(0.30, 0.59, 0.11))), alpha); return; }      // with friction shown plain grey: there red means the hardest and a hatch that nobody knows
      float h = abs(fract((gl_FragCoord.x + gl_FragCoord.y) / (9.0 * px)) - 0.5) * 9.0;
      color = vec4((sec > 1.5 ? mix(col, vec3(1.0), 0.3) : mix(col, vec3(0.78, 0.16, 0.14), 0.5)) * mix(0.62, 0.8, smoothstep(0.4, 1.2, h)), alpha); return;
    }
    vec3 N = normalize(vn), V = normalize(eye - vw); if (dot(N, V) < 0.0) N = -N;
    if (holo > 0.5 && rub < 1.5) {                                       // a hologram: clear glass, brighter where a wall is seen from its side
      float side = pow(1.0 - abs(dot(N, V)), 3.0); color = vec4(mix(col, vec3(1.0), 0.35 * side + 0.6 * glow), alpha * (0.07 + 0.05 * abs(N.z) + 0.30 * side + 0.5 * glow)); return;
    }
    float rough = mat.x, metal = mat.y; mat2 turn = grain();
    vec3 G = N;
    if (mat.z > 0.0) {                                        // printed: layers 0.2 mm apart on the sides, lines on the flats
      float side = 1.0 - smoothstep(0.75, 0.95, abs(dot(N, up)));
      float a = vo.z / 0.2, b = (vo.x + vo.y) / 0.62, wa = fwidth(a), wb = fwidth(b);
      N = normalize(N + mat.z * (up * side * 0.34 * sin(a * 6.2831853) * (1.0 - smoothstep(0.25, 0.7, wa)) + (1.0 - side) * vec3(0.7, 0.7, 0.0) * 0.12 * sin(b * 6.2831853) * (1.0 - smoothstep(0.25, 0.7, wb))));
    }
    // two-colour labels: past the first 0.6 mm behind the labelled face (tt: its plane) the print is in the second colour; one that stands out (ton 2) has it in those 0.6 mm; a card's place (vc) is taken inside the triangle, or its edges get white flecks
    vec3 own = ton > 0.5 && (tt.w - dot(card > 0.5 ? vc : vl, tt.xyz) > 0.55) == (ton < 1.5) ? col2 : col;
    float warm = heat, lamp = glow;
    if (rub > 0.5) {                                          // at rest grey, a light part lighter than a dark one; not known: hatched, over the screen, so that it is one pattern on whatever it lies
      own = vec3(0.97, 1.0, 0.99) * mix(0.25, 0.50, dot(own, vec3(0.30, 0.59, 0.11))); warm = drag;
      if (drag > -5.0) { lamp = 0.0; if (drag < -0.5) own = mix(vec3(0.70, 0.74, 0.72), vec3(0.13, 0.15, 0.14), smoothstep(0.3, 0.5, abs(fract((gl_FragCoord.x + gl_FragCoord.y) / (7.0 * px)) - 0.5) * 2.0)); }
    }
    if (warm > -0.5) { float h = clamp(warm, 0.0, 1.0) * 5.0; int i = min(int(h), 4); own = warm > 1.5 ? broken : mix(ramp[i], ramp[i + 1], h - float(i)); }
    vec3 base = lin(mix(own, hot, lamp)) * (1.0 - 0.42 * (max(own.r, max(own.g, own.b)) - min(own.r, min(own.g, own.b)))) * (warm > -0.5 ? 1.45 : 1.0);      // glow: a highlight, in the colour hot; the last factor deepens colours and leaves whites and greys
    // on a wall the disc lies along it and slides that way by the pixel: turned about, it would meet the wall's own top now more, now less, and speckle it
    float wall = length(G.xy); vec2 along = vec2(-G.y, G.x) / max(wall, 0.01), slip = wall > 0.3 ? along * turn[0].x * 0.3 * reach : vec2(0.0); mat2 lie = wall > 0.3 ? mat2(along, G.xy / wall) : turn;
    float under = smoothstep(0.0, -0.5, V.z), open = under > 0.999 ? 1.0 : mix(mix(0.22, 1.0, sky(vw + G * reach * 0.45 + vec3(slip, 0.0), reach, 0.0, lie)), 1.0, under), lit = max(dot(N, key), 0.0);
    lit *= smoothstep(0.0, 0.1, dot(G, key)); if (lit > 0.0) lit *= sun(vw + G * (0.25 + 0.02 * reach), 1.0, turn);
    float dim = open;
    if (card > 0.5) { open = max(open, 0.8); lit = 0.5 + 0.6 * lit; }      // a drawer's card is there to be read: its hood's shade takes only a little of its colour
    vec3 H = normalize(key + V), F0 = mix(vec3(0.04), base, metal);
    float nv = max(dot(N, V), 0.02), nh = max(dot(N, H), 0.0), a2 = pow(rough, 4.0), q = nh * nh * (a2 - 1.0) + 1.0, k = rough * rough * 0.5;
    float spec = a2 / (3.14159 * q * q) * 0.25 / ((nv * (1.0 - k) + k) * (lit * (1.0 - k) + k));
    vec3 F = F0 + (1.0 - F0) * pow(1.0 - max(dot(H, V), 0.0), 5.0), Fr = F0 + (max(vec3(1.0 - rough), F0) - F0) * pow(1.0 - nv, 5.0);
    vec3 around = mix(vec3(0.13, 0.13, 0.125), vec3(0.46, 0.49, 0.50), 0.5 + 0.5 * N.z) * open + (0.12 + 0.75 * under) * nv;      // the sky, the floor's bounce, a lamp by the camera (brighter from below)
    vec3 c = base * (1.0 - metal) * (around + 1.15 * lit) + mat.w * (F * spec * lit * 2.0 + Fr * room(reflect(-V, N), rough) * mix(0.35, 1.0, dim));
    // black plastic (a slider's frames): its broad faces keep a third of the light, or the lamps make them grey; its rounded edges keep all of it
    if (black > 0.0) { vec3 L = abs(G * brot); c *= 1.0 - 0.7 * black * (1.0 - smoothstep(0.004, 0.12, 1.0 - max(L.x, max(L.y, L.z)))); }
    c += base * lamp * 0.5; if (rub > 0.5 && drag > -5.0) c = mix(c, base * 1.15, rub > 1.5 ? 0.75 : 0.45);      // a zone keeps its colour in the shade, too: it is there to be compared
    float l = dot(c, vec3(0.2126, 0.7152, 0.0722)); c *= (1.0 + l / 6.0) / (1.0 + l * 0.55);
    color = vec4(pow(c, vec3(1.0 / 2.2)), rub > 1.5 && drag < -0.5 ? pow(alpha, 6.0) : alpha);      // the hatched ones, seen through: only a hint, so that they don't bury the colours
  }`;
const MAP_VS = HEAD + PLACE + `out vec3 vw; invariant gl_Position; void main() { vec3 vl = rot * p + off + felt.xyz * bend; vw = brot * vl + boff; gl_Position = vp * vec4(vw, 1.0); }`;
const MAP_FS = HEAD + `in vec3 vw; uniform vec4 clip; void main() { if (dot(vw, clip.xyz) > clip.w) discard; }`, BARE_FS = HEAD + `void main() {}`;      // BARE: when nothing is cut; without a discard the card can skip what is hidden
const LINE_VS = HEAD + PLACE + `out vec3 vw; void main() { vec3 vl = rot * p + off + felt.xyz * bend; vw = brot * vl + boff; gl_Position = vp * vec4(vw, 1.0); }`;
const LINE_FS = HEAD + `in vec3 vw; uniform vec4 clip, ink; out vec4 color; void main() { if (dot(vw, clip.xyz) > clip.w) discard; color = ink; }`;
// The floor: a pool of light around the parts, their shadows in it, lines every step and every ten steps (mm); all of it fades into the page's black
const FLOOR_VS = HEAD + `in vec3 p; uniform mat4 vp; uniform vec4 spot; out vec3 vw; void main() { vw = vec3(spot.xy + p.xy * spot.w, spot.z); gl_Position = vp * vec4(vw, 1.0); }`;
const FLOOR_FS = HEAD + LIGHT + `in vec3 vw; out vec4 color; uniform vec4 spot; uniform vec3 grid; uniform float bed;
  float lines(float s) { vec2 q = vw.xy / s, w = fwidth(q), d = abs(fract(q - 0.5) - 0.5) / w; vec2 v = (1.0 - min(d, 1.0)) * (1.0 - smoothstep(0.12, 0.5, w)); return max(v.x, v.y); }
  void main() {
    mat2 turn = grain(); float far = length(vw.xy - spot.xy), away = far / spot.w, edge = 1.0 - (bed > 0.0 ? smoothstep(bed - 1.0, bed, far) : smoothstep(0.12, 0.85, away));
    if (edge < 0.004) discard;
    float pool = bed > 0.0 ? 0.0 : 1.0 - smoothstep(0.0, 0.62, away); pool *= pool;
    float shade = 0.44 * (1.0 - sun(vw + vec3(0.0, 0.0, 0.15), 2.2, turn)) + 0.5 * (1.0 - sky(vw, reach * 1.7, 0.035, turn));
    float a = grid.z * max(lines(grid.x) * grid.y * 0.10, lines(grid.x * 10.0) * 0.2) * edge;
    shade = min(shade, 0.72) * edge;
    vec3 lit = vec3(0.150, 0.160, 0.163) * pool + (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) / 255.0;      // the grain keeps the fade from showing steps
    color = vec4((max(lit, 0.0) * (1.0 - a) + vec3(0.93, 0.97, 0.95) * a) * (1.0 - 1.15 * shade), max(pool * 0.92, a + shade * (1.0 - a)));
  }`;

// ------------------------------------------------------------------ on the graphics card
// The programs are all started at once, so the browser can compile them side by side while the models load, and are looked at only
// when the first picture needs them. {prog, its uniforms' places by name}
let PART, MAP, BARE, LINE, FLOOR, floorQuad, coming = null, born = 0;
function startGL() {
  coming = [[VS, FS], [MAP_VS, MAP_FS], [MAP_VS, BARE_FS], [LINE_VS, LINE_FS], [FLOOR_VS, FLOOR_FS]].map(([vs, fs]) => {
    const prog = gl.createProgram();
    for (const [type, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(prog, s); }
    ["p", "n", "felt"].forEach((name, i) => gl.bindAttribLocation(prog, i, name)); gl.linkProgram(prog); return prog;
  });
  born++;
}
function programs() {                                  // false: not compiled yet, ask again
  if (!coming) return true;
  const ext = gl.getExtension("KHR_parallel_shader_compile"); if (ext && coming.some(p => !gl.getProgramParameter(p, ext.COMPLETION_STATUS_KHR))) return false;
  [PART, MAP, BARE, LINE, FLOOR] = coming.map(prog => {
    const un = { prog }; if (gl.isContextLost()) return un;
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) console.error(gl.getProgramInfoLog(prog), ...gl.getAttachedShaders(prog).map(s => gl.getShaderInfoLog(s)));
    for (let i = gl.getProgramParameter(prog, gl.ACTIVE_UNIFORMS) || 0; i--;) { const { name } = gl.getActiveUniform(prog, i); un[name] = gl.getUniformLocation(prog, name); }
    return un;
  });
  coming = null; gl.enableVertexAttribArray(0); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.vertexAttrib4f(2, 0, 0, 0, -1);
  gl.useProgram(PART.prog); gl.uniform3fv(PART["ramp[0]"], HEAT.flatMap(hex)); gl.uniform3fv(PART.broken, hex(BROKEN));
  for (const u of [PART, FLOOR]) { gl.useProgram(u.prog); gl.uniform1i(u.sunMap, 0); gl.uniform1i(u.skyMap, 1); }
  return true;
}
// Every buffer keeps its numbers, {at: on the card, arr, target, type, uses}: a browser may take the graphics memory away (a phone
// with the page in the background, a driver that starts again) and give an empty one back; then all of it is sent again.
const BUFFERS = new Set();
const send = b => { b.at = gl.createBuffer(); gl.bindBuffer(b.target, b.at); gl.bufferData(b.target, b.arr, gl.STATIC_DRAW); };
const CORNERS = 0x8892, ORDER = 0x8893;               // WebGL's ARRAY_BUFFER and ELEMENT_ARRAY_BUFFER, there also without it: then a mesh has its shape, and nothing to draw it from
function buffer(arr, target = CORNERS) { if (!gl) return null; const b = { arr, target, type: arr instanceof Uint32Array ? gl.UNSIGNED_INT : gl.UNSIGNED_SHORT }; send(b); BUFFERS.add(b); return b; }
const bind = b => gl.bindBuffer(b.target, b.at), drop = b => { if (b && BUFFERS.delete(b)) gl.deleteBuffer(b.at); };
let gone = 0;                                          // born: which life of the graphics memory it is: what was made in another one is made again
canvas.addEventListener("webglcontextlost", e => { e.preventDefault(); gone = setTimeout(() => HOST.lost(true), 3000); });
canvas.addEventListener("webglcontextrestored", () => { clearTimeout(gone); startGL(); BUFFERS.forEach(send); HOST.lost(false); HOST.redraw(); });
if (gl) { startGL(); floorQuad = buffer(new Float32Array([-1, -1, 0, 1, -1, 0, -1, 1, 0, 1, 1, 0])); }

// ------------------------------------------------------------------ the light's two maps
const SUN = [-0.52, -0.3, 0.8].map((v, i, a) => v / Math.hypot(...a));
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
// The places on a disc, evenly spread (a sunflower's), its rim first
const discs = new Map(), disc = n => {
  if (!discs.has(n)) {
    const all = Array.from({ length: n }, (_, i) => { const r = Math.sqrt((i + 0.5) / n), a = i * 2.3999632; return [r * Math.cos(a), r * Math.sin(a)]; }), out = [all.pop()], far = p => Math.min(...out.map(q => Math.hypot(p[0] - q[0], p[1] - q[1])));
    while (all.length) out.push(...all.splice(all.reduce((b, p, i) => far(p) > far(all[b]) ? i : b, 0), 1));
    discs.set(n, new Float32Array(out.flat()));
  }
  return discs.get(n);
};
const casts = it => !it.holo && (it.alpha ?? 1) > 0.5 && !it.overlay && !it.tile && it.role !== "arrow";
let mapFrame = 0;
const MAPS = {};                                       // the two, and what they show. Who draws several scenes keeps some for each, {fine: how many pixels across}
function light(list, box, clip, P, size) {
  if (P.born !== born) { const n = P.fine || (matchMedia(PHONE).matches ? 1536 : 2048); Object.assign(P, { born, sun: depthMap(n, true), sky: depthMap(Math.min(1024, n / (P.fine ? 2 : 1))), key: "" }); }
  const on = list.filter(casts);
  // the maps are kept while nothing in the scene moves: turning the view doesn't redraw them
  const key = [LOOK.ghost, box, clip, LOOK.bend, ...on.map(i => [i.m.geo.id, i.m.count, i.off, i.m.rot, i.body ? [i.body.t, i.body.R] : "", i.felt ? i.felt.id : ""])].join();
  const skip = LOOK.taps < 10 && !P.fine && ++mapFrame % 3 && P.key;      // a slow device: the shadows follow at a third of the pace; not on a card, which turns all the time
  if (P.key !== key && !skip) {
    P.key = key; P.a = shine(SUN, box); P.b = shine([0, 0, 1], box); P.top = box[1][2] + 0.5; P.lo = [box[0][0] - 0.5, box[0][1] - 0.5];
    const u = depths(clip); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.5, 2);
    for (const [map, s] of [[P.sun, P.a], [P.sky, P.b]]) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, map.fb); gl.viewport(0, 0, map.size, map.size); gl.clear(gl.DEPTH_BUFFER_BIT); gl.uniformMatrix4fv(u.vp, false, s.m);
      if (!LOOK.ghost) for (const it of on) { put(u, it); faces(it.m); }
    }
    gl.disable(gl.POLYGON_OFFSET_FILL); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, ...size);
  }
  gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, P.sun.tex); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, P.sky.tex);
  const far = Math.hypot(...sub(box[1], box[0]));
  for (const u of [PART, FLOOR]) {
    gl.useProgram(u.prog); gl.uniformMatrix4fv(u.sunM, false, P.a.m); gl.uniform3fv(u.key, SUN); gl.uniform1i(u.taps, LOOK.taps); gl.uniform2fv(u["disc[0]"], disc(LOOK.taps));
    gl.uniform4f(u.skyM, P.lo[0], P.lo[1], 0.5 / P.b.w, 0.5 / P.b.h); gl.uniform2f(u.skyZ, P.top, 2 * P.b.d);
    gl.uniform1f(u.reach, Math.max(3, Math.min(11, far * 0.04))); gl.uniform1f(u.soft, Math.max(0.5, far * 0.0035) / P.a.w / 2);
  }
}

// ------------------------------------------------------------------ painting the scene
const IVORY = [0.93, 0.905, 0.855], WHITE = [0.97, 0.97, 0.97];      // the labels' second colour: on a tray, and a card's raised letters
const HOT = [1, 0.42, 0.17];                           // an animation's highlight; what is picked glows in the interface's tint (--tint, ui.js)
const STILL = { R: new Float32Array([1, 0, 0, 0, 1, 0, 0, 0, 1]), t: [0, 0, 0] };
function put(u, it) {                                  // an item's corners and its place, for a program
  const b = it.body || STILL, F = it.felt;
  if (F) { gl.enableVertexAttribArray(2); bind(F.buf); gl.vertexAttribPointer(2, 4, gl.FLOAT, false, 0, 0); } else gl.disableVertexAttribArray(2);
  bind(it.m.geo.pos); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
  gl.uniformMatrix3fv(u.rot, false, it.m.rot); gl.uniform3fv(u.off, shifts(it.m, it.off)); gl.uniformMatrix3fv(u.brot, false, b.R); gl.uniform3fv(u.boff, b.t);
}
function faces({ count, geo: { idx } }) { if (idx) { bind(idx); gl.drawElements(gl.TRIANGLES, count, idx.type, 0); } else gl.drawArrays(gl.TRIANGLES, 0, count); }
function depths(clip) { const u = clip[0] || clip[1] || clip[2] ? MAP : BARE; gl.useProgram(u.prog); gl.uniform1f(u.bend, LOOK.bend); if (u === MAP) gl.uniform4fv(u.clip, clip); return u; }      // the program that draws depth alone
function inView(vp, [lo, hi]) {                        // false: all of a box is past one side of the picture
  let out = 15;
  for (let i = 0; i < 8 && out; i++) {
    const x = i & 1 ? hi[0] : lo[0], y = i & 2 ? hi[1] : lo[1], z = i & 4 ? hi[2] : lo[2], X = vp[0] * x + vp[4] * y + vp[8] * z + vp[12], Y = vp[1] * x + vp[5] * y + vp[9] * z + vp[13], W = vp[3] * x + vp[7] * y + vp[11] * z + vp[15];
    out &= (X < -W) | (X > W) << 1 | (Y < -W) << 2 | (Y > W) << 3;
  }
  return !out;
}
// What it is made of, for the realistic style: [roughness, metal, printed layers, how much it shines]
function matter(it) {
  if (LOOK.style !== "realistic") return [0.55, 0, 0, 0.55];
  const n = it.name || "";
  if (n === "Rounds") return [0.4, 0.45, 0, 1];
  if (it.stretch) return [0.34, 0.6, 0, 1];             // the sorter's empty cases, in their caliber's colour
  if (/foam|sponge|strip|cord/i.test(n)) return [0.95, 0, 0, 0.25];
  if (n === "Frame") return [0.65, 0, it.m.printed ? 1 : 0, 0.7];      // the slider's, matt
  return [0.42, 0, it.m.printed ? 1 : 0, 1];
}
// Black plastic, by its colour (inserts' foam, the next lightest, is 0.032): FS keeps its faces dark, and its edges are drawn light, for a dark line on it can't be seen. Not a card, which is there to be read, nor what has its stress on it
const isBlack = it => LOOK.style !== "parts" && !it.m.raised && !it.felt && !LOOK.rub && dot(it.col.map(v => v ** 2.2), [0.2126, 0.7152, 0.0722]) < 0.022;
// px: the screen's pixels to one of the page's. clip: the plane that cuts it. tones: a label's second colour shows. marked: the colour of what is picked. size: the picture's, in the canvas' lower left corner.
// maps: the light's (MAPS); room: the box it falls on, when that isn't to change with the parts
function paint(all, { eye, vp }, { px = 1, clip = LOOK.grow != null ? [0, 0, 1, LOOK.grow] : [0, 0, 0, 1], tones = true, marked = [1, 1, 1], size = [canvas.width, canvas.height], maps = MAPS, room } = {}) {
  const solid = [], over = [], faded = [], holos = [], mm = cam.dist * 2 * LENS / cam.free[3];      // mm to a pixel of the page
  const floor = LOOK.floor, boxes = all.map(it => boxOf(it)), b = around(boxes.filter((_, i) => casts(all[i]))) || [[0, 0, 0], [1, 1, 1]], z = Math.min(floor ?? Infinity, b[0][2]) - 0.05;
  const names = LOOK.style === "parts" ? [...new Set(all.filter(casts).map(it => it.name))] : null;
  light(all, room || [[b[0][0], b[0][1], z], b[1]], clip, maps, size); all = all.filter((it, i) => it.felt || inView(vp, boxes[i]));
  // mark: the part is picked, or can be pulled. An animation may fade items (alpha), make them glow, or draw an overlay: a copy of part of an item (a latch, a rib)
  // shown over it while highlighted
  for (const it of all) (it.overlay ? over : it.holo ? holos : LOOK.ghost && casts(it) || (it.alpha ?? 1) <= 0.985 ? faded : solid).push(it);
  const start = () => { gl.useProgram(PART.prog); gl.enableVertexAttribArray(1); };
  gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(Math.min(1, 0.16 * px / mm), 1.5);      // a hair back, so the edges on them show; less from afar, or those inside a thin wall would too
  const deep = depths(clip); gl.disableVertexAttribArray(1); gl.uniformMatrix4fv(deep.vp, false, vp); gl.colorMask(false, false, false, false);
  for (const it of solid) { put(deep, it); faces(it.m); }      // depth first: only what is seen gets shaded
  gl.colorMask(true, true, true, true);
  start(); gl.uniformMatrix4fv(PART.vp, false, vp); gl.uniform3fv(PART.eye, eye); gl.uniform4fv(PART.clip, clip); gl.uniform1f(PART.sec, LOOK.grow != null ? 2 : clip[0] || clip[1] || clip[2] ? 1 : 0); gl.uniform1f(PART.px, px); gl.uniform1f(PART.bend, LOOK.bend); rubbing();
  const part = it => drawItem(it, tones, names && names.indexOf(it.name), marked);
  gl.depthMask(false); solid.forEach(part); gl.depthMask(true);
  gl.polygonOffset(-1, -6); over.forEach(part); gl.disable(gl.POLYGON_OFFSET_FILL);
  gl.enable(gl.BLEND); gl.disableVertexAttribArray(1);
  gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);     // the canvas is see-through: the page's gradient shows behind the model
  const black = solid.filter(isBlack); if (LOOK.edges !== false) edges(black, vp, clip, [0.34, 0.35, 0.36, LOOK.edges ? 0.5 : 0.3]);
  if (LOOK.edges) for (const card of [false, true]) edges(solid.filter(it => !it.m.raised !== card && !black.includes(it)), vp, clip, [0.02, 0.035, 0.04, card ? 0.2 : px > 1.5 ? 0.62 : 0.5]);      // fainter on a card: its letters and pattern are so small that the lines would darken it
  const lit = all.filter(it => it.mark); if (lit.length) edges(lit, vp, clip, [...marked, 1]);
  const veiled = LOOK.rub ? [...holos, ...(LOOK.ghost ? faded : [])] : [], zones = (list, how, alpha) => {      // only what rubs of these, over what is there
    list = list.filter(it => it.zones?.length || it.touched); if (!list.length) return; start(); gl.uniform1f(PART.rub, 2); gl.depthMask(false); gl.depthFunc(how); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(-1, -2);
    for (const it of list) drawItem({ ...it, alpha }, false, null, marked, true); gl.disable(gl.POLYGON_OFFSET_FILL); gl.depthFunc(gl.LEQUAL); gl.depthMask(true); gl.uniform1f(PART.rub, 1); gl.disableVertexAttribArray(1);
  };
  if (LOOK.rub) zones(solid, gl.GREATER, 0.7);         // most of it lies inside: seen through what hides it, fainter
  if (eye[2] > z) {                                    // the floor, seen from above only
    const lod = Math.log10(mm * 9), step = 10 ** Math.max(0, Math.ceil(lod)), wide = Math.max(cam.fit * 1.5, cam.dist * 1.6);
    LOOK.step = step;
    gl.useProgram(FLOOR.prog); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false);
    gl.uniformMatrix4fv(FLOOR.vp, false, vp); gl.uniform4f(FLOOR.spot, cam.target[0], cam.target[1], z, wide); gl.disableVertexAttribArray(2); gl.uniform3f(FLOOR.grid, step, Math.min(1, 2.2 * (Math.max(0, Math.ceil(lod)) - lod)), LOOK.grid ? 1 : 0); gl.uniform1f(FLOOR.bed, LOOK.bed || 0);
    bind(floorQuad); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    gl.depthMask(true); gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  }
  const skins = LOOK.ghost ? [] : faded.filter(it => it.skin);      // seen through as one skin: only what is in front of them all, not every layer behind it
  if (skins.length) { gl.disable(gl.BLEND); const d = depths(clip); gl.uniformMatrix4fv(d.vp, false, vp); gl.colorMask(false, false, false, false); for (const it of skins) { put(d, it); faces(it.m); } gl.colorMask(true, true, true, true); gl.enable(gl.BLEND); }
  gl.depthMask(false); start(); faded.forEach(part); gl.disableVertexAttribArray(1);
  if (holos.length) {                                  // as one skin too: what lies behind it only as faint lines, so it stays clear however many parts there are
    const fine = Math.min(1, 0.5 / mm + 0.25), lines = a => { for (const it of holos) edges([it], vp, clip, [...it.col.map(v => v * .5 + .5), a * fine * it.alpha]); };
    lines(0.09); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1, 1.5); gl.disable(gl.BLEND); gl.depthMask(true); gl.colorMask(false, false, false, false);
    const d = depths(clip); gl.uniformMatrix4fv(d.vp, false, vp); for (const it of holos) { put(d, it); faces(it.m); }
    gl.colorMask(true, true, true, true); gl.depthMask(false); gl.enable(gl.BLEND); start(); gl.uniform1f(PART.holo, 1); holos.forEach(part); gl.uniform1f(PART.holo, 0); gl.disableVertexAttribArray(1);
    gl.disable(gl.POLYGON_OFFSET_FILL); lines(0.6);
  }
  if (LOOK.ghost) edges(faded, vp, clip, [0.85, 0.92, 0.9, 0.26]);
  if (veiled.length) { zones(veiled, gl.GREATER, 0.7); zones(veiled, gl.LEQUAL, 1); gl.depthMask(false); }      // over the outlines, or in a wall seen through those bury them
  const ways = all.filter(it => it.through);           // a route through a machine: faintly on top of what hides it
  if (ways.length) { start(); gl.disable(gl.DEPTH_TEST); for (const it of ways) part({ ...it, alpha: 0.42 }); gl.enable(gl.DEPTH_TEST); gl.disableVertexAttribArray(1); }
  gl.depthMask(true); gl.disable(gl.BLEND);
}
function edges(list, vp, clip, ink) {
  gl.useProgram(LINE.prog); gl.uniformMatrix4fv(LINE.vp, false, vp); gl.uniform4fv(LINE.clip, clip); gl.uniform4fv(LINE.ink, ink); gl.uniform1f(LINE.bend, LOOK.bend);
  for (const it of list) { const { edg, ends } = it.m.geo; if (edg && ends && !it.tile) { put(LINE, it); bind(edg); gl.drawElements(gl.LINES, ends, edg.type, 0); } }
}
function rubbing() {                                   // for all of a picture: whether friction is shown, and its spots
  const all = LOOK.rub ? LOOK.spots.slice(0, 32) : []; gl.uniform1f(PART.rub, LOOK.rub ? 1 : 0); gl.uniform1i(PART.zn, 0); gl.uniform1i(PART.sn, all.length);
  if (all.length) { gl.uniform4fv(PART["spots[0]"], all.flatMap(({ p, r }) => [...p, r])); gl.uniform1fv(PART["spotis[0]"], all.map(s => s.heat)); }
}
function zoned(it) {                                   // an item's zones, for PART
  const Z = (it.zones || []).slice(0, 8); gl.uniform1i(PART.zn, Z.length); if (!Z.length) return;
  gl.uniform4fv(PART["zlo[0]"], Z.flatMap(z => [...z.lo, z.r0 || 0])); gl.uniform4fv(PART["zhi[0]"], Z.flatMap(z => [...z.hi, z.r1 || 0])); gl.uniform2fv(PART["zis[0]"], Z.flatMap(z => [z.heat, z.axis ?? 2]));
  gl.uniform3fv(PART.zoff, it.off); gl.uniformMatrix3fv(PART.zrot, false, it.zrot || STILL.R);
}
function drawItem(it, tones, n, marked, bare) {        // bare: with its own alpha, in see-through too
  const { m, off, overlay } = it, glow = it.glow || (it.mark ? 0.3 : 0), u = PART, alpha = LOOK.ghost && !bare && casts(it) ? 0.2 : it.alpha ?? 1; if (LOOK.rub) zoned(it);
  refine(m); put(u, it);
  bind(m.geo.nrm); gl.vertexAttribPointer(1, 3, gl.BYTE, true, 4, 0);
  gl.uniform3fv(u.col, n !== null && casts(it) && it.name !== "Rounds" ? PART_COLORS[n % PART_COLORS.length] : it.col); gl.uniform3fv(u.hot, it.glow ? HOT : marked); gl.uniform4fv(u.mat, matter(it));
  gl.uniform1f(u.alpha, overlay ? 1 : alpha); gl.uniform1f(u.glow, overlay ? Math.max(0.55, glow) : glow);
  const f = tones && m.tone;
  gl.uniform1f(u.black, isBlack(it) ? Math.max(0, 1 - glow / 0.3) : 0); gl.uniform1f(u.card, m.raised ? 1 : 0); gl.uniform3fv(u.col2, m.raised ? WHITE : IVORY);
  gl.uniform1f(u.ton, f ? m.raised ? 2 : 1 : 0);
  if (f) { const [a, s] = f, tt = [0, 0, 0, s * (m.home[s > 0 ? 1 : 0][a] + off[a])]; tt[a] = s; gl.uniform4fv(u.tt, tt); }
  faces(m);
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
  if (PACE.level) PACE.rest = setTimeout(() => { [LOOK.taps, LOOK.scale] = LEVELS[0]; PACE.last = 0; HOST.rested(); }, 260);
}
