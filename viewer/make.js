"use strict";
// The shapes of Custom size, in a worker: a plan of fit.js becomes solids, by Manifold (viewer/manifold/). The worker is Manifold's own file with this function after it, as the Editor's is (carve.js, edit.js); tools/custom_test.js runs it in node.
//
// In:  {wasm, letters: LETTERS of letters.js}  once; then
//      {id, plan}  -> {id, parts: [{id, name, qty, P: the corners' places, I: three corners to a triangle, at, turn, file}], says: [what only the shapes know]}, or {id, error}; of a drawer also slide: {stop, free}, how far it comes out to its stop, and in all
// A part lies as it prints, its corner at 0, 0, 0. Turned by turn (degrees about x, then y, then z, about 0, 0, 0) and then moved by at, it is where it belongs: in the plan's own coordinates, z from the bottom of the whole.
// One plan at a time, in order. Every measure is the plan's; what is here only says how it looks: how round a curve is, how large letters are. Nothing of it has been printed
function maker() {
  const LETTER = { high: [8, 4], less: .5, clear: 1, rib: .8 }, FINE = { round: 48, hex: 24 }, EDGE = { front: 1, foot: .6, frame: 1, rail: 1 }, INTO = .5;      // high: from, to, in steps of less; clear: of what is round a name; rib: what is left between two letters; FINE: the sides of a round hole, and of the opening under a six-sided one; EDGE: the bevels of a drawer's front, of its lower edge, of its frame and of a rail's end; INTO: how far a piece reaches into the one it is joined to
  let lib = null, font = null, made = [];
  const own = thing => (made.push(thing), thing);       // to be deleted after the answer: Manifold's memory isn't the browser's to free
  const join = (...men) => own(lib.Manifold.union(men)), cut = (man, ...men) => men.length ? own(lib.Manifold.difference([man, ...men])) : man, both = (a, b) => own(a.intersect(b));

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
      face(loops, up) {                                // the flat face in loops, {from, ring}: the first is its outline, the others are holes in it
        const turned = loops.map(({ from, ring }, i) => { const corners = ring.map(([x, y], k) => [x, y, from + k]); return i ? corners.reverse() : corners; }), flat = turned.flat();
        for (const [a, b, c] of lib.triangulate(turned.map(loop => loop.map(([x, y]) => [x, y])))) if (up) tri.push(flat[a][2], flat[b][2], flat[c][2]); else tri.push(flat[a][2], flat[c][2], flat[b][2]);
      },
      made: () => own(new lib.Manifold(new lib.Mesh({ numProp: 3, vertProperties: new Float32Array(at), triVerts: new Uint32Array(tri) }))),
    };
  }
  // Many solids as one, each a list of convex rings
  function solids(list) { const m = mesh(); for (const rings of list) { const from = m.side(rings), n = rings[0].length; m.lid(from[0], n, false); m.lid(from[from.length - 1], n, true); } return m.made(); }
  // A block with holes, all at once: cut one after the other they take far longer. Those that begin at its underside go through it, the others have a flat bottom
  function pierced(rings, holes) {
    const m = mesh(), all = [rings, ...holes].map((r, i) => { const from = m.side(r, i > 0), end = r.length - 1; return [{ from: from[0], ring: r[0] }, { from: from[end], ring: r[end] }]; });
    const through = all.filter(([{ ring }], i) => !i || ring[0][2] === rings[0][0][2]); for (const ends of all) if (!through.includes(ends)) m.lid(ends[0].from, ends[0].ring.length, true);
    m.face(through.map(ends => ends[0]), false); m.face(all.map(ends => ends[1]), true); return m.made();
  }
  // A rectangle with round corners, by smaller all round (or larger, below 0), at z
  function ring([x0, y0, x1, y1], r, by, z) {
    const n = Math.max(4, Math.ceil(r * 2)), q = r - by, out = [];
    for (const [x, y, from] of [[x1 - r, y1 - r, 0], [x0 + r, y1 - r, 1], [x0 + r, y0 + r, 2], [x1 - r, y0 + r, 3]]) for (let i = 0; i <= n; i++) { const a = (from + i / n) * Math.PI / 2; out.push([x + q * Math.cos(a), y + q * Math.sin(a), z]); }
    return out;
  }
  const square = ([x0, y0, x1, y1], by, z) => [[x0 + by, y0 + by, z], [x1 - by, y0 + by, z], [x1 - by, y1 - by, z], [x0 + by, y1 - by, z]];
  // A block with round corners, from z0 to z1, its lower and its upper edge bevelled at 45°
  const sides = (rect, r, z0, z1, { bottom = 0, top = 0 } = {}) => [...(bottom ? [[bottom, z0]] : []), [0, z0 + bottom], [0, z1 - top], ...(top ? [[top, z1]] : [])].map(([by, z]) => ring(rect, r, by, z)), block = (...a) => solids([sides(...a)]);

  // ------------------------------------------------------------------ holes
  const further = ({ shape }) => shape === "hex" ? 2 / Math.sqrt(3) : 1;      // a hexagon's corner, of half its width
  // A hole's outline, more wider all round, in n points: a hexagon's sides in steps, to meet the circle of the opening under it
  function mouth({ shape, across, flats: usual }, [x, y, flats = usual], more, z, n = FINE[shape]) {
    const r = across / 2 + more, first = flats === "x" ? Math.PI / 6 : 0;
    const spot = (angle, r) => [x + r * Math.cos(angle), y + r * Math.sin(angle), z];
    if (shape === "round") return Array.from({ length: n }, (_, i) => spot(first + 2 * Math.PI * i / n, r));
    return Array.from({ length: n }, (_, i) => {
      const side = Math.floor(i * 6 / n), part = i * 6 / n - side, [p, q] = [side, side + 1].map(k => spot(first + k * Math.PI / 3, r * further({ shape })));
      return p.map((v, k) => v + (q[k] - v) * part);
    });
  }
  // The holes of a plan, each as rings: from z0 up to the block's top at z1, where it is lead wider; with open, from under is down through the floor, so wide
  const holes = ({ holes, hole, lead, open }, z0, z1, under) => holes.map(p => [...(open ? [under, z0].map(z => mouth({ ...hole, shape: "round", across: open }, p, 0, z, FINE[hole.shape])) : []), ...[[0, z0], [0, z1 - lead], [lead, z1]].map(([more, z]) => mouth(hole, p, more, z))]);
  const notches = ({ notches, notch, top, size: [w, d, h] }) => solids(notches.map(([x0, y0, x1, y1]) => { const r = [x0 || -3, y0 || -3, x1 >= w ? w + 3 : x1, y1 >= d ? d + 3 : y1]; return [[0, notch], [0, h - top], [-top, h], [-top, h + 1]].map(([by, z]) => square(r, by, z)); }));

  // ------------------------------------------------------------------ names
  const texts = cal => [...new Set([cal.name, cal.label])].filter(text => text && text.trim() && [...text].every(c => font.glyphs[c]));
  // A text's outlines, the capitals high, in the middle of 0, 0: {loops, w, h}. Small letters stand wider, so that a rib stays between two
  function written(text, high) {
    const scale = high / font.cap, loops = [], lo = [Infinity, Infinity], hi = [-Infinity, -Infinity]; let x = 0, end = -Infinity;      // end: of the letter before
    for (const c of text) {
      const { wide, loops: lines } = font.glyphs[c], xs = lines.flatMap(flat => flat.filter((_, i) => i % 2 === 0)).map(v => v * scale);
      if (xs.length) { x = Math.max(x, end + LETTER.rib - Math.min(...xs)); end = x + Math.max(...xs); }
      for (const flat of lines) {
        const loop = []; for (let i = 0; i < flat.length; i += 2) loop.push([x + flat[i] * scale, flat[i + 1] * scale]);
        loops.push(loop); for (const p of loop) for (const k of [0, 1]) { lo[k] = Math.min(lo[k], p[k]); hi[k] = Math.max(hi[k], p[k]); }
      }
      x += wide * scale;
    }
    return { loops: loops.map(loop => loop.map(p => p.map((v, k) => v - (lo[k] + hi[k]) / 2))), w: hi[0] - lo[0], h: hi[1] - lo[1] };
  }
  // Where there is room for a name on a flat face: {text, high, quarter: turned by it, at: its middle}, as large as it can be there and as near to the middle; or null
  // face: {rect, r: its corners, off: rectangles it may not touch, plan: whose holes' mouths it may not either}
  function place(cal, { rect: [x0, y0, x1, y1], r = 0, off = [], plan = null }) {
    const edge = LETTER.clear, w = x1 - x0 - 2 * edge, d = y1 - y0 - 2 * edge, cell = Math.max(.5, Math.max(w, d) / 400), nx = Math.floor(w / cell), ny = Math.floor(d / cell); if (nx < 1 || ny < 1) return null;
    const left = (x0 + x1 - nx * cell) / 2, low = (y0 + y1 - ny * cell) / 2, half = cell * Math.SQRT1_2;
    const taken = new Uint8Array(nx * ny);              // squares of the face, and which of them aren't free: each by its middle, and a bit more
    function take([a, b, c, e], is) {                   // those of a rectangle that are so
      const [i0, j0] = [(a - left) / cell, (b - low) / cell].map(v => Math.max(0, Math.floor(v))), i1 = Math.min(nx, (c - left) / cell), j1 = Math.min(ny, (e - low) / cell);
      for (let j = j0; j < j1; j++) for (let i = i0; i < i1; i++) if (is(left + (i + .5) * cell, low + (j + .5) * cell)) taken[j * nx + i] = 1;
    }
    for (const [a, b, c, e] of off) take([a - edge, b - edge, c + edge, e + edge], () => true);
    for (const a of [x0, x1]) for (const b of [y0, y1]) {      // the round corners
      const x = a === x0 ? x0 + r : x1 - r, y = b === y0 ? y0 + r : y1 - r;
      take([Math.min(x, a), Math.min(y, b), Math.max(x, a), Math.max(y, b)], (u, v) => Math.hypot(u - x, v - y) > r - edge - half);
    }
    if (plan) {
      const { hole, lead } = plan, reach = hole.across / 2 + lead + edge + half, out = reach * further(hole);
      const facing = flats => [0, 1, 2].map(i => (flats === "x" ? 0 : Math.PI / 2) + i * Math.PI / 3).map(a => [Math.cos(a), Math.sin(a)]);      // the ways a hexagon's sides face
      const ways = { x: facing("x"), y: facing("y") }, inHex = (flats, u, v) => ways[flats].every(([c, s]) => Math.abs(u * c + v * s) < reach);
      for (const [x, y, flats = hole.flats] of plan.holes) take([x - out, y - out, x + out, y + out], (u, v) => flats ? inHex(flats, u - x, v - y) : Math.hypot(u - x, v - y) < reach);
    }
    const row = nx + 1, sum = new Uint32Array(row * (ny + 1));      // how many are taken, left of and under each corner
    for (let j = 0; j < ny; j++) for (let i = 0, n = 0; i < nx; i++) { n += taken[j * nx + i]; sum[(j + 1) * row + i + 1] = sum[j * row + i + 1] + n; }
    const free = (i, j, a, b) => sum[(j + b) * row + i + a] - sum[j * row + i + a] === sum[(j + b) * row + i] - sum[j * row + i];
    for (const text of texts(cal)) {
      for (let high = LETTER.high[0]; high >= LETTER.high[1]; high -= LETTER.less) for (const quarter of [0, 1]) {
        const { w, h } = written(text, high), [a, b] = (quarter ? [h, w] : [w, h]).map(x => Math.ceil(x / cell)); let best = null;
        for (let j = 0; j + b <= ny; j++) for (let i = 0; i + a <= nx; i++) {
          if (!free(i, j, a, b)) continue;
          const far = Math.hypot(2 * i + a - nx, 2 * j + b - ny); if (!best || far < best.far) best = { far, at: [left + (i + a / 2) * cell, low + (j + b / 2) * cell] };
        }
        if (best) return { text, high, quarter, at: best.at };
      }
    }
    return null;
  }
  // What to cut for a name: its front at z = 0, deep into what is below it. upright: the face stands when it prints, y up
  function letters({ text, high, quarter, at: [x, y] }, deep, upright) {
    const turned = ([a, b]) => quarter ? [x - b, y + a] : [x + a, y + b], shape = own(lib.CrossSection.evenOdd(written(text, high).loops.map(loop => loop.map(turned))));
    const flat = shape.toPolygons().map(loop => loop.map(p => p.map(Math.fround)));      // as exact as a mesh: what fills them up ends where they do
    const cutter = own(own(lib.Manifold.extrude(flat, deep + 1)).translate([0, 0, -deep])), fill = upright ? flat.flatMap(ceilings) : [];
    return fill.length ? cut(cutter, solids(fill.map(line => line.map(([x, y]) => [[x, y, 0], [x, y - deep, -deep], [x, y, -deep]])))) : cutter;
  }
  // Under each edge of a letter that the printer would have to print over air it is filled up at 45°, so every letter is whole in front and its upper edges slope in
  function ceilings(loop) {                             // the lines of a loop that look down and are flatter than 45°, or go up from a point that hangs down, [[x, y], …], from the left; in a letter's outline what is cut is on the left
    const n = loop.length, spot = i => loop[(i + n) % n], hangs = i => spot(i)[1] <= Math.min(spot(i - 1)[1], spot(i + 1)[1]), over = i => { const [a, b] = [spot(i), spot(i + 1)], wide = a[0] - b[0]; return wide > Math.abs(a[1] - b[1]) * .999 || wide > 1e-3 && (hangs(i) || hangs(i + 1)); }, out = [], first = loop.findIndex((_, i) => !over(i)); if (first < 0) return out;
    for (let k = 1, line = null; k <= n; k++) { const i = (first + k) % n; if (over(i)) { if (!line) out.push(line = [loop[i]]); line.unshift(loop[(i + 1) % n]); } else line = null; }
    return out;
  }
  const stand = (man, side, [w, d]) => own(own(man.rotate([90, 0, side === "left" ? -90 : 0])).translate(side === "left" ? [0, d, 0] : [0, 0, 0]));      // from lying, y up, to the front (x from its left) or to the left side (from the back to the front, as it is read)
  const noName = cal => [texts(cal).length ? "There is no room for the name." : "The name has a character that can’t be cut here."];

  // ------------------------------------------------------------------ the kinds
  function insert(plan) {
    const { cal, size: [w, d, h], corner, bottom, top, floor, name } = plan, rect = [0, 0, w, d], cutters = []; if (plan.notches.length) cutters.push(notches(plan));
    let found = place(cal, { rect: [top, top, w - top, d - top], r: corner - top, off: plan.notches.map(([x0, y0, x1, y1]) => [x0 - top, y0 - top, x1 + top, y1 + top]), plan });
    if (found) cutters.push(own(letters(found, name).translate([0, 0, h])));
    else for (const side of w <= d ? ["front", "left"] : ["left", "front"]) {      // the end is the short one
      const [long, off] = side === "front" ? [w, plan.notches.filter(n => n[1] <= 0).map(n => [n[0], plan.notch, n[2], h])] : [d, plan.notches.filter(n => n[0] <= 0).map(n => [d - n[3], plan.notch, d - n[1], h])];
      found = place(cal, { rect: [corner, bottom, long - corner, h - top], off }); if (found) { cutters.push(stand(letters(found, name, true), side, [w, d])); break; }
    }
    return { parts: [part("insert", "Insert", cut(pierced(sides(rect, corner, 0, h, { bottom, top }), holes(plan, floor, h, 0)), ...cutters))], says: found ? [] : noName(cal) };
  }
  function pocket(plan) {
    const { cal, size: [w, d, h], room, corner, wall, play, floor, block: high, shoulder, edge, top, mouth: lead, name, hold: { z, bump, groove } } = plan;
    const all = [0, 0, w, d], r = corner + play + wall;
    function ridge(out, long) {                        // round the neck, out at most at z, at 45° both ways; of it a piece on each long side
      const round = [[.5, z - out - .5], [-out, z], [.5, z + out + .5]].map(([by, at]) => ring(room, corner, by, at)), piece = [(w - long) / 2, -1, (w + long) / 2, d + 1];
      return both(solids([round]), solids([[0, h].map(at => square(piece, 0, at))]));
    }
    const past = rings => [...rings, rings[rings.length - 1].map(([x, y, z]) => [x, y, z + 1])];      // a cutter goes on over the top
    const body = join(block(all, r, 0, shoulder, { bottom: edge }), block(room, corner, shoulder - 1, high, { top }), ridge(bump.out, bump.long));
    const box = cut(body, solids(holes(plan, floor, high).map(past)));

    const inside = [[play + lead, shoulder - 1], [play + lead, shoulder], [play, shoulder + lead], [play, h - floor]].map(([more, at]) => ring(room, corner, -more, at));
    const cutters = [solids([inside]), ridge(play + groove.deep, groove.long)], found = place(cal, { rect: [edge, edge, w - edge, d - edge], r: r - edge });
    if (found) cutters.push(own(letters(found, name).translate([0, 0, h])));
    const cap = own(own(cut(block(all, r, shoulder, h, { top: edge }), ...cutters).rotate([180, 0, 0])).translate([0, d, h]));      // its roof on the bed
    return { parts: [part("box", "Box", box), part("cap", "Cap", cap, { turn: [180, 0, 0], at: [0, d, h] })], says: found ? [] : noName(cal) };
  }

  // ---- a drawer. Its shapes are drawn where they belong, shut in the frame, but z from the drawer's own underside
  const slope = lean => Math.tan(lean * Math.PI / 180), plate = (loop, high) => own(lib.Manifold.extrude([loop], high)), mirrored = (man, w) => own(own(man.mirror([1, 0, 0])).translate([w, 0, 0]));
  function face({ front: { thick, x, w, h, hood, lip, top } }) {      // the front with its hood: outlines from the bed up, each so far out to the front at y = 0
    const at = (z, out) => [[x, thick], [x, EDGE.front - out], [x + EDGE.front, -out], [x + w - EDGE.front, -out], [x + w, EDGE.front - out], [x + w, thick]].map(([x, y]) => [x, y, z]);
    return solids([[at(0, -EDGE.foot), at(EDGE.foot, 0), at(top - lip - hood, 0), at(top - lip, hood), at(top - EDGE.front, hood), at(top, hood - EDGE.front), ...(top < h ? [at(top, 0), at(h, 0)] : [])]]);
  }
  // The right rail, from above: whole behind the front, then the tongue with its bump, cut free from the drawer's side and at its end, then whole again to the back. u: out from the drawer's side
  function rail({ room: [, , side], front, body, rail: { wide, high }, stop: { lean, bump, tongue: { thick, y, slant }, end } }) {
    const slot = wide - thick, loose = bump.y + bump.long, back = front.thick + body[1], r = slot / 2, round = Array.from({ length: 9 }, (_, i) => [r + r * Math.cos(i * Math.PI / 8), y - r * Math.sin(i * Math.PI / 8)]);      // its root is round, or it would break there
    const line = [[-INTO, front.thick - INTO], [wide, front.thick - INTO], [wide, bump.y + bump.out * slope(lean)], [wide + bump.out, bump.y], [wide + bump.out, loose - bump.out], [wide, loose],      // the bump hooks into its block, and slopes where it is pushed in past it
      [slot + slant, loose], [slot, bump.y], ...round, [-INTO / 2, y], [-INTO / 2, loose + end], [wide, loose + end], [wide, back - EDGE.rail], [wide - EDGE.rail, back], [-INTO, back]];
    return plate(line.map(([u, y]) => [side + u, y]), high);
  }
  // The frame as it prints, on its back: x across, y up in place, z from the back to the front
  function frame({ size: [w, d, h], wall, ledge, back, front, room: [side], rail: { high, play }, stop: { block, lean }, groove }) {
    const corner = [[0, 0, 1, 0, w], [w, 0, 0, 1, h], [w, h, -1, 0, w], [0, h, 0, -1, h]], b = EDGE.frame, deep = d - front.thick, put = loop => corner.map(([x, y, c, s, long]) => loop(long).map(([u, v]) => [x + u * c - v * s, y + u * s + v * c]));      // on each side: u along it, v into it
    const outline = put(long => [[b, 0], [long - b, 0]]).flat(), m = groove.mouth / 2 - INTO, n = groove.wide / 2, grooves = put(long => [[long / 2 - m, -INTO], [long / 2 + m, -INTO], [long / 2 + n, groove.deep], [long / 2 - n, groove.deep]]).map(loop => own(plate(loop, groove.long + 1).translate([0, 0, deep - groove.long])));
    const reach = side - play, low = wall + ledge, over = low + high + play, right = [[reach, wall], [reach, low], [wall, low], [wall, over], [reach, over], [reach, over + ledge], [wall, over + ledge], [wall, h - wall]];      // the left half of its inside, from below: what a rail runs between
    const inside = own(plate([...right.map(([x, y]) => [w - x, y]), ...[...right].reverse()], deep).translate([0, 0, back]));
    const top = d - block.y, tip = top - block.long, tall = high + play + 2 * INTO;      // the stop's block between the ledges: its face leans, so its tip is lowest as it prints, held by both ledges
    const stop = own(own(plate([[wall - INTO, tip + (block.out + INTO) * slope(lean)], [wall + block.out, tip], [wall + block.out, top], [wall - INTO, top]], tall).rotate([90, 0, 0])).translate([0, low - INTO + tall, 0]));
    return join(cut(plate(outline, deep), inside, ...grooves), stop, mirrored(stop, w));
  }
  function clip({ clip: { long, high, wide, waist } }) { const at = (z, by) => [[by, 0, z], [wide - by, 0, z], [wide - by, long, z], [by, long, z]]; return solids([[at(0, 0), at(high / 2, (wide - waist) / 2), at(high, 0)]]); }
  function drawer(plan) {
    const { cal, size: [w, d, h], room: [x0, , x1, y1], floor, block: high, top, name, front, stop, body, clip: pin } = plan, hidden = front.thick - INTO - top;      // the block's front edge ends in the front, with its bevel
    const right = rail(plan), block = pierced([[0, 0], [0, high - top], [top, high]].map(([by, z]) => square([x0, hidden, x1, y1], by, z)), holes(plan, floor, high)), man = join(face(plan), block, right, mirrored(right, w));
    const found = place(cal, { rect: [front.x + EDGE.front, EDGE.foot, front.x + front.w - EDGE.front, front.h], off: [[front.x, front.top - front.lip - front.hood, front.x + front.w, front.top]] });
    const named = found ? cut(man, stand(letters(found, name, true), "front", [w, d])) : man;
    return { parts: [part("drawer", "Drawer", own(named.translate([-front.x, front.hood, 0])), { at: [front.x, -front.hood, front.z] }), part("frame", "Frame", frame(plan), { turn: [90, 0, 0], at: [0, d, 0] }),
      part("clip", "Clip", clip(plan), { qty: 2, at: [(w - pin.wide) / 2, front.thick, h - pin.high / 2] })], says: found ? [] : noName(cal), slide: { stop: stop.way, free: body[1] } };      // the clip: in the frame's upper groove, half of it for the frame over this one
  }

  // ------------------------------------------------------------------ an answer
  function part(id, name, man, { qty = 1, at = [0, 0, 0], turn = [0, 0, 0] } = {}) {
    const pieces = man.decompose(); pieces.forEach(own); if (pieces.length !== 1 || !(man.volume() > 0)) throw new Error(`the ${id} is not one piece`);
    const { vertProperties, triVerts } = man.getMesh(); return { id, name, qty, P: new Float32Array(vertProperties), I: new Uint32Array(triVerts), at, turn, file: `${id}${qty > 1 ? `_x${qty}` : ""}.stl` };
  }
  const KINDS = new Map([["insert", insert], ["drawer", drawer], ["pocket", pocket]]);
  async function work(plan) {
    await ready; const kind = KINDS.get(plan.kind); if (!kind || plan.error) throw new Error(plan.error || `no shape for ${plan.kind}`);
    try { return kind(plan); } finally { for (const thing of made) thing.delete(); made = []; }
  }
  async function answer({ id, plan }) {                 // whatever goes wrong, it is said, and the next one comes
    try { const r = await work(plan); postMessage({ id, ...r }, r.parts.flatMap(p => [p.P.buffer, p.I.buffer])); } catch (e) { postMessage({ id, error: String(e && e.message || e) }); }
  }
  let start, line = Promise.resolve(); const ready = new Promise(done => start = done); ready.catch(() => {});      // a plan that comes before the wasm waits for it. line: one at a time, in order
  globalThis.onmessage = ({ data }) => {
    if (data.wasm) { font = data.letters; start(Module({ wasmBinary: data.wasm, locateFile: f => f }).then(m => { m.setup(); lib = m; })); return; }
    line = line.then(() => answer(data)).catch(() => {});
  };
}
if (typeof module !== "undefined") module.exports = maker;
