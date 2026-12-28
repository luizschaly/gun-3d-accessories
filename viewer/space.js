"use strict";
// Points, boxes and the camera: vectors, where things are in the world, how the camera sees them, and from how far a box is all in view. The home page's cards use it too (site/spin.js).
const NOWHERE = [0, 0, 0];
const add = (a, b) => a.map((x, i) => x + b[i]);
const sub = (a, b) => a.map((x, i) => x - b[i]), dot = (a, b) => a[0]*b[0] + a[1]*b[1] + a[2]*b[2];
const cross = (a, b) => [a[1]*b[2] - a[2]*b[1], a[2]*b[0] - a[0]*b[2], a[0]*b[1] - a[1]*b[0]];
const norm = a => { const l = Math.hypot(...a) || 1; return a.map(x => x / l); };
function mul(a, b) { const o = new Array(16).fill(0); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) o[c*4+r] += a[k*4+r] * b[c*4+k]; return o; }

// ------------------------------------------------------------------ camera (Z up, orbit around a target)
// free: the part of the canvas the model is framed in, [x, y, width, height] in CSS pixels (ui.js freeArea()); the
// drawing itself fills the canvas. box: what was last framed, for the space "space".
const FIRST = [-1.05, 0.6];                             // a product's first view, unless its config.json has its own "angle"
const cam = { theta: FIRST[0], phi: FIRST[1], dist: 400, target: [0, 0, 0], fit: 400, free: null, space: null, box: null };
// Turned by hand, there and here: radians to a pixel. Let go within so many seconds of the last move it coasts, at the pace of that time; it loses two thirds of it in `coast` seconds, and stops under `end` radians a second
const HAND = { turn: .008, throw: .04, coast: .16, end: .02 };
const LENS = Math.tan(0.3);                            // half the free height, seen from a distance of 1
const backward = (theta, phi) => [Math.cos(phi) * Math.cos(theta), Math.cos(phi) * Math.sin(theta), Math.sin(phi)];      // from the target to the eye
function matrices(W = canvas.clientWidth, H = canvas.clientHeight) {
  const F = cam.free || [0, 0, W, H];
  const { theta, phi, dist, target: t } = cam, eye = add(t, backward(theta, phi).map(v => v * dist));
  const f = backward(theta, phi).map(v => -v), r = [-Math.sin(theta), Math.cos(theta), 0], u = cross(r, f);
  const view = [r[0], u[0], -f[0], 0, r[1], u[1], -f[1], 0, r[2], u[2], -f[2], 0, -dot(r, eye), -dot(u, eye), dot(f, eye), 1];
  const near = dist / 100, far = dist * 10, k = F[3] / LENS;           // the lens is shifted: its middle is the free part's
  const sx = (2 * F[0] + F[2]) / W - 1, sy = 1 - (2 * F[1] + F[3]) / H;
  const proj = [k / W, 0, 0, 0, 0, k / H, 0, 0, -sx, -sy, (far + near) / (near - far), -1, 0, 0, 2 * far * near / (near - far), 0];
  return { eye, vp: mul(proj, view), r, u, f };
}

// ------------------------------------------------------------------ boxes
// Boxes as [lo, hi]: the one around all of these (null: none), and an item's
function around(boxes) {
  const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
  for (const [a, b] of boxes) for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], a[k]); hi[k] = Math.max(hi[k], b[k]); }
  return lo[0] <= hi[0] ? [lo, hi] : null;
}
// body: {R, t}, where physics has put the item's assembly: a turn (by columns) and a shift
const carry = ({ R, t }, p) => [0, 1, 2].map(a => R[a] * p[0] + R[3 + a] * p[1] + R[6 + a] * p[2] + t[a]);
const carryBack = ({ R, t }, p) => { const d = sub(p, t); return [0, 1, 2].map(a => R[3 * a] * d[0] + R[3 * a + 1] * d[1] + R[3 * a + 2] * d[2]); };
function boxOf(it, off = it.off) {
  const lo = add(it.m.min, off), hi = add(it.m.max, off);
  if (!it.body) return [lo, hi];
  const q = Array.from({ length: 8 }, (_, i) => carry(it.body, lo.map((v, a) => i >> a & 1 ? hi[a] : v)));
  return around(q.map(p => [p, p]));
}
// The distance from which a box just fits a space of the canvas, seen from this angle.
function fitDist([lo, hi], F, theta, phi) {
  const [, , w, h] = F, b = backward(theta, phi), r = [-Math.sin(theta), Math.cos(theta), 0], u = cross(b, r), half = sub(hi, lo).map(v => v / 2);
  let d = 0;
  for (let i = 0; i < 8; i++) {
    const c = half.map((v, a) => i >> a & 1 ? v : -v);
    d = Math.max(d, Math.max(Math.abs(dot(c, r)) * h / w, Math.abs(dot(c, u))) / LENS / 0.95 + dot(c, b));
  }
  return d || 100;
}
