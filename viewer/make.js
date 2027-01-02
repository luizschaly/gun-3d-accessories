"use strict";
// The shapes of Custom size, in a worker: a plan of fit.js becomes solids, by Manifold (viewer/manifold/). The worker is Manifold's own file with this function after it, as the Editor's is (carve.js, edit.js); tools/custom_test.js runs it in node. Here are the tools that every kind works with, and the answers;
// the shapes are each kind's own: make-tray.js, make-can.js, make-drawer.js. maker({insert: trayMaker, …}) is given them, each a function that gets the tools and gives (plan, data, kit, fine) => parts. data: the product's custom.json; kit: its file of uncut parts, for a kind that has one
//
// In:  {wasm, letters: LETTERS of letters.js}  once, and {data: {kind: …}, kit: {kind: …}} with it or later; then
//      {id, plan, fine}  -> {id, fine, parts, view, says: [what only the shapes know]}, or {id, error}. fine: false asks for a coarser model, for while the whole one is being made: plainer edges and holes, as large
// A part: {id, name, qty, P: the corners' places, I: three corners to a triangle, at, turn, file, group: "set" | "column" | "test"}. It lies as it prints, its corner at 0, 0, 0. Turned by turn (degrees about x, then y, then z, about 0, 0, 0) and then moved by at, it is where it belongs: in the plan's own coordinates, z from the bottom of the whole.
//      places: [at, …], where each of the qty stands, if they are in more than one place; turns: [turn, …], how each of them does, if not all alike; or, in place of a mesh, cut: an SVG to cut by
//      view: what is only shown and never in a file, alike: what is cut from foam, or bought
// One plan at a time, in order. Nothing of it has been printed
function maker(kinds = {}) {
  let lib = null, font = null, kit = {}, data = {}, said = []; const made = new Set();
  const own = thing => (made.add(thing), thing), drop = (...things) => { for (const thing of things) if (made.delete(thing)) thing.delete(); };       // to be deleted after the answer: Manifold's memory isn't the browser's to free
  const join = (...men) => own(lib.Manifold.union(men)), cut = (man, ...men) => men.length ? own(lib.Manifold.difference([man, ...men])) : man, both = (a, b) => own(a.intersect(b));

  // What is left of a solid after each cutter, one after the other: all at once, Manifold ran out of memory on some trays. Solid and cutters are gone then
  const less = (man, ...cutters) => cutters.reduce((a, b) => { const c = cut(a, b); c.numTri(); drop(a, b); return c; }, man);

  // ------------------------------------------------------------------ flat shapes, and solids on them, as the generators have them (products/cartridge-inserts/generator/geometry.py)
  const flat = {
    rect: (x0, y0, x1, y1) => flat.of([[[x0, y0], [x1, y0], [x1, y1], [x0, y1]]]),
    of: loops => own(new lib.CrossSection(loops, "Positive")),
    circle: (r, x, y, sides) => flat.move(own(lib.CrossSection.circle(r, sides)), x, y),
    hexagon: (across, x = 0, y = 0, turn = 0) => flat.move(own(own(lib.CrossSection.circle(across / Math.sqrt(3), 6)).rotate(turn)), x, y),      // turn 0: two flats along x
    round: (w, h, r, x = 0, y = 0) => { const q = Math.max(Math.min(r, w / 2 - .01, h / 2 - .01), .01); return own(flat.rect(x + q, y + q, x + w - q, y + h - q).offset(q, "Round", 2, 48)); },      // a rectangle with round corners
    chamfered: (w, h, c, x = 0, y = 0) => flat.of([[[x + c, y], [x + w - c, y], [x + w, y + c], [x + w, y + h - c], [x + w - c, y + h], [x + c, y + h], [x, y + h - c], [x, y + c]]]),
    move: (shape, x, y) => own(shape.translate([x, y])), grow: (shape, by, corner = "Round", sides = 0) => own(shape.offset(by, corner, 2, sides)),      // sides: of a whole circle; 0: as many as the library finds right
    join: list => list.length ? own(lib.CrossSection.union(list)) : flat.of([]), hull: list => own(lib.CrossSection.hull(list)), less: (a, b) => own(a.subtract(b)), both: (a, b) => own(a.intersect(b)),
  };
  const raised = (shape, z0, z1) => own(own(lib.Manifold.extrude(shape, z1 - z0)).translate([0, 0, z0]));
  const cone = (z0, z1, r0, r1, sides) => own(own(lib.Manifold.cylinder(z1 - z0, r0, r1, sides)).translate([0, 0, z0]));
  const turned = (line, sides) => { const way = line.reduce((a, [r, z], i) => { const [s, y] = line[(i + 1) % line.length]; return a + r * y - s * z; }, 0); return spun(flat.of([way > 0 ? line : [...line].reverse()]), sides); }, spun = (shape, sides) => own(lib.Manifold.revolve(shape, sides));      // what an outline [[radius, height], …], or a flat shape, makes as it goes round the axis
  const hull = points => own(lib.Manifold.hull(points)), given = (P, I) => own(new lib.Manifold(new lib.Mesh({ numProp: 3, vertProperties: P, triVerts: I }))), warped = (man, to) => own(man.warp(p => { to(p).forEach((v, k) => p[k] = v); }));      // round points or solids; from corners and triangles; and a solid with each corner somewhere else
  // Flat shapes on each other, [[shape, its top], …] from z0 up, each well inside the one under it or well round it: one solid, without a join
  function stack(z0, layers) {
    const m = mesh(), all = layers.map(([shape, top], i) => { const from = i ? layers[i - 1][1] : z0; return shape.toPolygons().map(loop => { const ring = loop.map(p => p.map(Math.fround)), ends = m.side([from, top].map(z => ring.map(([x, y]) => [x, y, z]))); return ends.map(from => ({ from, ring })); }); }), area = loops => Math.abs(loops.reduce((a, [{ ring }]) => a + ring.reduce((b, [x, y], i) => { const [u, v] = ring[(i + 1) % ring.length]; return b + x * v - u * y; }, 0), 0));
    m.face(all[0].map(ends => ends[0]), false, true);
    all.forEach((loops, i) => {
      const next = all[i + 1]; if (!next) { m.face(loops.map(ends => ends[1]), true, true); return; }
      const up = area(loops) > area(next), [out, inner] = up ? [loops.map(ends => ends[1]), next.map(ends => ends[0])] : [next.map(ends => ends[0]), loops.map(ends => ends[1])]; m.face([...out, ...inner.map(loop => ({ ...loop, back: true }))], up, true);
    });
    return m.made();
  }
  // A flat shape raised from z0 to z1, its edges bevelled by top and bottom in steps of edge.step, edge.steps at least (prism() there)
  function prism(shape, z0, z1, { top = 0, bottom = 0 }, edge) {
    const inset = (bevel, up) => { if (!bevel) return []; const n = Math.max(edge.steps, Math.ceil(bevel / edge.step)), all = Array.from({ length: n }, (_, i) => [flat.grow(shape, -bevel * (i + 1) / n), i + 1]).filter(([s]) => !s.isEmpty()); return up ? all.map(([s, i]) => [s, z1 - bevel + i * bevel / n]) : all.reverse().map(([s, i]) => [s, z0 + bevel - (i - 1) * bevel / n]); };
    return stack(z0, [...inset(bottom, false), [shape, z1 - top], ...inset(top, true)]);
  }
  // The same solid in many places that don't touch, [[x, y], …], as one
  function copies(man, places) {
    const { vertProperties: P, triVerts: I } = man.getMesh(), n = P.length / 3, at = new Float32Array(P.length * places.length), tri = new Uint32Array(I.length * places.length);
    places.forEach(([x, y], k) => { for (let i = 0, j = k * P.length; i < P.length; i += 3, j += 3) { at[j] = P[i] + x; at[j + 1] = P[i + 1] + y; at[j + 2] = P[i + 2]; } for (let i = 0, j = k * I.length; i < I.length; i++) tri[j + i] = I[i] + k * n; });
    return own(new lib.Manifold(new lib.Mesh({ numProp: 3, vertProperties: at, triVerts: tri })));
  }

  // ------------------------------------------------------------------ solids between rings
  // A mesh in the making: rings from the bottom up, [[x, y, z], …] counterclockwise from above, all of a solid's with as many points
  function mesh() {
    const at = [], tri = []; let n = 0;
    return {
      side(rings, inside) {                            // the walls from ring to ring; inside: of a hole. It gives the first point of each ring
        const from = rings.map(ring => { for (const p of ring) at.push(p[0], p[1], p[2]); n += ring.length; return n - ring.length; }), m = rings[0].length;
        for (let k = 1; k < from.length; k++) for (let i = 0; i < m; i++) { const [a, b, c, d] = [from[k - 1] + i, from[k - 1] + (i + 1) % m, from[k] + (i + 1) % m, from[k] + i]; if (inside) tri.push(a, c, b, a, d, c); else tri.push(a, b, c, a, c, d); }
        return from;
      },
      lid(from, m, up) { for (let i = 2; i < m; i++) if (up) tri.push(from, from + i - 1, from + i); else tri.push(from, from + i, from + i - 1); },      // over a convex ring
      face(loops, up, asIs) {                          // the flat face in loops, {from, ring}: the first is its outline, the others are holes in it; asIs: each already goes its way round, but those with back
        const turned = loops.map(({ from, ring, back }, i) => { const corners = ring.map(([x, y], k) => [x, y, from + k]); return (asIs ? back : i) ? corners.reverse() : corners; }), flat = turned.flat();
        for (const [a, b, c] of lib.triangulate(turned.map(loop => loop.map(([x, y]) => [x, y])))) if (up) tri.push(flat[a][2], flat[b][2], flat[c][2]); else tri.push(flat[a][2], flat[c][2], flat[b][2]);
      },
      made: () => own(new lib.Manifold(new lib.Mesh({ numProp: 3, vertProperties: new Float32Array(at), triVerts: new Uint32Array(tri) }))),
    };
  }
  // Many solids as one, each a list of convex rings
  function solids(list) { const m = mesh(); for (const rings of list) { const from = m.side(rings), n = rings[0].length; m.lid(from[0], n, false); m.lid(from[from.length - 1], n, true); } return m.made(); }

  // ------------------------------------------------------------------ names
  // A line of letters as the generators cut it (text2d()): each as far from the next as in the font, capitals so high, no wider than widest; its middle at 0, 0, which is half a capital's height up; standing: made narrower, it stays on its line and isn't centred between top and bottom again (text_cutter()); type: one of the cards', else the usual one
  const lettersOf = type => type ? font.cards[type] : font.glyphs, known = (text, type) => [...text].every(c => lettersOf(type)[c]);
  function line(text, high, widest = Infinity, standing = false, type = "") {
    const glyphs = lettersOf(type), k = high / font.cap, loops = []; let x = 0;
    for (const c of text) { const { wide, loops: lines } = glyphs[c]; for (const one of lines) { const loop = []; for (let i = 0; i < one.length; i += 2) loop.push([(x + one[i]) * k, one[i + 1] * k]); loops.push(loop); } x += wide; }
    const xs = loops.flatMap(loop => loop.map(p => p[0])), lo = xs.reduce((a, b) => Math.min(a, b), Infinity), hi = xs.reduce((a, b) => Math.max(a, b), -Infinity), less = Math.min(1, widest / (hi - lo));
    return own(lib.CrossSection.evenOdd(loops.map(loop => loop.map(([x, y]) => [(x - (lo + hi) / 2) * less, standing ? y * less - high / 2 : (y - high / 2) * less]))));
  }

  // ------------------------------------------------------------------ an answer
  // An edge where more than two faces meet: Manifold has its corners twice, but a slicer puts corners in one place together and finds the surface open there
  function pinched(P, I) {
    const bits = new Uint32Array(P.buffer, P.byteOffset, P.length), n = P.length / 3, room = 2 ** Math.ceil(Math.log2(2 * n + 2)), slots = new Int32Array(room).fill(-1), same = new Uint32Array(n);
    for (let i = 0; i < n; i++) {                      // same: the first corner in the same place. What is 0 is written as -0 too
      const [x, y, z] = [0, 1, 2].map(k => bits[3 * i + k] === 0x80000000 ? 0 : bits[3 * i + k]); let h = Math.imul(Math.imul(x, 0x9E3779B1) ^ y, 0x85EBCA6B) ^ z; h = Math.imul(h ^ h >>> 15, 0x2C1B3C6D); h = (h ^ h >>> 13) & room - 1;
      while (slots[h] >= 0 && [0, 1, 2].some(k => P[3 * slots[h] + k] !== P[3 * i + k])) h = h + 1 & room - 1;
      if (slots[h] < 0) slots[h] = i; same[i] = slots[h];
    }
    const edges = new Float64Array(I.length); for (let i = 0; i < I.length; i++) edges[i] = same[I[i]] * n + same[I[i % 3 === 2 ? i - 2 : i + 1]];
    edges.sort(); for (let i = 1; i < edges.length; i++) if (edges[i] === edges[i - 1]) return true; return false;
  }
  // A part of a current model. Where edges are pinched it is made simpler by a thousandth of a mm, which parts them
  function whole(id, name, man, more = {}) {
    let p = part(id, name, man, more); if (pinched(p.P, p.I)) { p = part(id, name, own(man.simplify(.001)), more); if (pinched(p.P, p.I)) throw new Error(`the ${id} is open`); }
    return { ...p, group: more.group || "set", ...(more.places && { at: more.places[0], places: more.places }), ...(more.turns && { turn: more.turns[0], turns: more.turns }) };
  }
  function part(id, name, man, { qty = 1, at = [0, 0, 0], turn = [0, 0, 0], pieces: want = 1 } = {}) {      // pieces: 0, as many as there are
    const pieces = man.decompose(); pieces.forEach(own); if (want && pieces.length !== want || !(man.volume() > 0)) throw new Error(`the ${id} is not ${want === 1 ? "one piece" : want + " pieces"}`);
    const { vertProperties, triVerts } = man.getMesh(); return { id, name, qty, P: new Float32Array(vertProperties), I: new Uint32Array(triVerts), at, turn, file: `${id}${qty > 1 ? `_x${qty}` : ""}.stl` };
  }
  // Flat shapes as an SVG to cut by, true to size, y down: all: [[shape, whether it is cut: else it is written], …], edge: free round them
  function drawing(all, edge, note) {
    const ends = all.map(([shape]) => shape.bounds()), [a, b] = [0, 1].map(k => Math.min(...ends.map(e => e.min[k])) - edge), [c, e] = [0, 1].map(k => Math.max(...ends.map(e => e.max[k])) + edge), [wide, high] = [c - a, e - b].map(v => v.toFixed(2));
    const paths = all.map(([shape, cut]) => `<path d="${shape.toPolygons().map(loop => `M${loop.map(([x, y]) => `${(x - a).toFixed(4)},${(e - y).toFixed(4)}`).join(" L")}Z`).join(" ")}" ${cut ? 'fill="none" stroke="#ff0000" stroke-width="0.1"' : 'fill="#000000" fill-rule="evenodd"'}/>`);
    return `<?xml version="1.0" encoding="UTF-8"?>\n<!-- ${note.replace(/--/g, "- -")} Red hairlines: cut through. Black: engrave or mark. Units: mm, 1:1. -->\n<svg xmlns="http://www.w3.org/2000/svg" width="${wide}mm" height="${high}mm" viewBox="0 0 ${wide} ${high}">\n${paths.join("\n")}\n</svg>\n`;
  }
  const tools = { own, drop, join, cut, both, less, flat, raised, turned, spun, hull, given, warped, cone, stack, prism, copies, mesh, solids, known, line, say: words => { if (!said.includes(words)) said.push(words); }, whole, drawing };      // what the files of the kinds work with
  const KINDS = new Map(Object.entries(kinds).map(([kind, make]) => [kind, make(tools)]));
  async function work(plan, fine) {
    await ready; const kind = KINDS.get(plan.kind); if (!kind || plan.error) throw new Error(plan.error || `no shape for ${plan.kind}`);
    try { said = []; const all = kind(plan, data[plan.kind], kit[plan.kind], fine), shown = p => p.group === "view"; return { fine, parts: all.filter(p => !shown(p)), view: all.filter(shown), says: said }; } finally { drop(...made); }
  }
  async function answer({ id, plan, fine = true }) {    // whatever goes wrong, it is said, and the next one comes
    try { const r = await work(plan, fine); postMessage({ id, ...r }, [...r.parts, ...r.view].flatMap(p => p.P ? [p.P.buffer, p.I.buffer] : [])); } catch (e) { postMessage({ id, error: String(e && e.message || e) }); }
  }
  let start, queue = Promise.resolve(); const ready = new Promise(done => start = done); ready.catch(() => {});      // a plan that comes before the wasm waits for it. queue: one at a time, in order
  globalThis.onmessage = ({ data: told }) => {
    if (told.data) data = { ...data, ...told.data }; if (told.kit) kit = { ...kit, ...told.kit };
    if (told.wasm) { font = told.letters; start(Module({ wasmBinary: told.wasm, locateFile: f => f }).then(m => { m.setup(); lib = m; })); }
    if (told.plan) queue = queue.then(() => answer(told)).catch(() => {});
  };
}
if (typeof module !== "undefined") module.exports = maker;
