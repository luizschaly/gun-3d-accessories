"use strict";
// Puts an order's pieces on plates. Alone it needs nothing; as a worker it takes {id, pieces, outlines, bed, settings} and answers {id, plates, unfit}, or {id, error} with words when something is wrong with them.
//
// Outline: {w, d, h, bits}: a piece from above with its brim, w and d in mm (to a hundredth) and as high as h. bits: its dots of 1 mm, Math.ceil(w) to a row and Math.ceil(d) rows, each row whole words of 32 (a Uint32Array): the first
//   row is the front, a word's lowest bit its leftmost dot. The middle of the dots is the mesh's origin, so a quarter turn takes dots onto dots
// The pieces come from PrintList.order(), where the colours that are printed as one are merged and PETG is put for PLA already: here only what has the same material, colour and change height lies together
// Plate: {material, color, change, tests, h, pieces: [{piece, x, y, turn}]}: x to the right and y to the back, mm from the bed's front left corner to the mesh's origin, however the piece is turned; turn: degrees against the clock, seen from above. h: its tallest piece's
//
// The dots are rounded outwards, and what is 5 mm apart is reckoned between the edges of the dots: the pieces themselves are never nearer, but for 0.002 mm of rounding, and often 1 or 2 mm farther. A bed counts in whole mm, rounded down.
const Pack = (() => {
  const GAP = 5, HAIR = .001;                          // mm: between two pieces with their brims, and to where nothing may lie; and what a file's rounding is, which is let pass: a side of 40.0001 mm takes 40 dots
  const words = cols => cols + 31 >> 5, tidy = mm => Math.ceil((mm - HAIR) * 100) / 100;      // tidy: upwards

  // ------------------------------------------------------------------ pictures of dots
  function line(bits, at, a, b) {                      // sets a row's dots a to b; at: the row's first word
    const p = at + (a >> 5), q = at + (b >> 5), from = -1 << (a & 31), to = -1 >>> 31 - (b & 31);
    if (p === q) bits[p] |= from & to; else { bits[p] |= from; for (let i = p + 1; i < q; i++) bits[i] = -1; bits[q] |= to; }
  }
  // The dots with r mm more around each, as far as the picture goes: a dot is added when any of it is nearer than r to any of another
  function grown(bits, cols, rows, r) {
    if (!(r > 0)) return bits;
    const W = words(cols), R = Math.ceil(r), wide = [bits], out = new Uint32Array(bits.length), last = -1 >>> 31 - (cols - 1 & 31);
    for (let k = 1; k <= R; k++) { const was = wide[k - 1], now = new Uint32Array(was.length); for (let y = 0; y < rows; y++) for (let i = 0, p = y * W; i < W; i++, p++) now[p] = was[p] | was[p] << 1 | was[p] >>> 1 | (i && was[p - 1] >>> 31) | (i < W - 1 && was[p + 1] << 31); wide.push(now); }
    for (let dy = -R; dy <= R; dy++) {
      const up = Math.max(0, Math.abs(dy) - 1), from = wide[Math.ceil(Math.sqrt(r * r - up * up))];
      for (let y = Math.max(0, -dy), end = Math.min(rows, rows - dy); y < end; y++) for (let i = 0, p = y * W, q = (y + dy) * W; i < W; i++) out[p + i] |= from[q + i];
    }
    for (let p = W - 1; p < out.length; p += W) out[p] &= last;
    return out;
  }

  // vertices: x, y, z after one another, the piece's middle at x = y = 0 and its foot at z = 0; triangles: three corners' numbers after one another; brim: mm. Every triangle is filled, those of upright walls too: a mesh with a hole in it has the same outline
  function outline(vertices, triangles, brim = 0) {
    let mx = 0, my = 0, h = 0; for (let i = 0; i < vertices.length; i += 3) { const x = Math.abs(vertices[i]), y = Math.abs(vertices[i + 1]), z = vertices[i + 2]; if (x > mx || x !== x) mx = x; if (y > my || y !== y) my = y; if (z > h || z !== z) h = z; }      // what is no number stays, and is refused below
    const w = tidy(2 * (mx + brim)), d = tidy(2 * (my + brim)); if (!(w > 0 && w < 1e4 && d > 0 && d < 1e4 && h < 1e4) || !triangles.length) throw new Error("a mesh without a size can't be laid on a plate");
    const cols = Math.ceil(w), rows = Math.ceil(d), W = words(cols), bits = new Uint32Array(W * rows), lo = new Float64Array(rows), hi = new Float64Array(rows), X = new Float64Array(4), Y = new Float64Array(4);
    for (let t = 0; t < triangles.length; t += 3) {
      for (let k = 0; k < 3; k++) { const v = triangles[t + k] * 3; X[k] = vertices[v] + cols / 2; Y[k] = vertices[v + 1] + rows / 2; } X[3] = X[0]; Y[3] = Y[0];
      const first = Math.max(0, Math.floor(Math.min(Y[0], Y[1], Y[2]) + HAIR)), end = Math.min(rows, Math.ceil(Math.max(Y[0], Y[1], Y[2]) - HAIR)); if (!(first < end)) continue;      // it only lies along the line between two rows
      if (end - first === 1) { lo[first] = Math.min(X[0], X[1], X[2]); hi[first] = Math.max(X[0], X[1], X[2]); }
      else {                                           // in each row, from the leftmost to the rightmost point of its edges there
        for (let y = first; y < end; y++) { lo[y] = Infinity; hi[y] = -Infinity; }
        for (let k = 0; k < 3; k++) {
          const down = Y[k] <= Y[k + 1], x0 = X[down ? k : k + 1], y0 = Y[down ? k : k + 1], x1 = X[down ? k + 1 : k], y1 = Y[down ? k + 1 : k], slope = y1 > y0 ? (x1 - x0) / (y1 - y0) : 0;
          const from = Math.min(end - 1, Math.max(first, Math.floor(y0 + HAIR))), to = Math.max(from + 1, Math.min(end, Math.ceil(y1 - HAIR)));
          for (let y = from, a = x0; y < to; y++) { const b = y + 1 < to ? x0 + (y + 1 - y0) * slope : x1; if (a < b) { if (a < lo[y]) lo[y] = a; if (b > hi[y]) hi[y] = b; } else { if (b < lo[y]) lo[y] = b; if (a > hi[y]) hi[y] = a; } a = b; }
        }
      }
      for (let y = first; y < end; y++) { const a = Math.max(0, Math.floor(lo[y] + HAIR)), b = Math.min(cols, Math.ceil(hi[y] - HAIR)) - 1; if (a <= b) line(bits, y * W, a, b); }
    }
    return { w, d, h: tidy(h), bits: grown(bits, cols, rows, brim) };
  }

  // An outline as an SVG path, to draw it: mm from the mesh's origin, y down as SVG has it. The edge of the dots, true to a mm: a slope, which is a stair of dots, goes through the middles of its steps
  const EVEN = .3, STEP = 2;                           // mm: how far a corner may be from the line that leaves it out; how long a step of a stair is at most
  function path({ w, d, bits }) {
    const cols = Math.ceil(w), rows = Math.ceil(d), W = words(cols), on = (x, y) => x >= 0 && y >= 0 && x < cols && y < rows && bits[y * W + (x >> 5)] >>> (x & 31) & 1, N = cols + 1, from = new Map(), out = [], put = (a, b) => from.has(a) ? from.get(a).push(b) : from.set(a, [b]);
    for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) if (on(x, y)) {      // each side of a dot that has none beside it, with the dot on its left
      const p = y * N + x; if (!on(x, y - 1)) put(p, p + 1); if (!on(x + 1, y)) put(p + 1, p + 1 + N); if (!on(x, y + 1)) put(p + 1 + N, p + N); if (!on(x - 1, y)) put(p + N, p);
    }
    for (const start of from.keys()) while (from.get(start).length) {
      let loop = [], at = start, came = 0;
      do { const next = from.get(at), i = next.length > 1 ? Math.max(0, next.findIndex(b => b - at === (came === 1 ? N : came === N ? -1 : came === -1 ? -N : 1))) : 0, [b] = next.splice(i, 1); if (b - at !== came) loop.push([at % N, Math.floor(at / N)]); came = b - at; at = b; } while (at !== start);      // where two dots only touch, it stays with its own
      if (loop.length < 3) continue; loop = loop.flatMap((p, i) => { const q = loop[(i + 1) % loop.length]; return Math.hypot(q[0] - p[0], q[1] - p[1]) > STEP ? [p, q] : [[(p[0] + q[0]) / 2, (p[1] + q[1]) / 2]]; }); const half = loop.reduce((k, p, i) => Math.hypot(p[0] - loop[0][0], p[1] - loop[0][1]) > Math.hypot(loop[k][0] - loop[0][0], loop[k][1] - loop[0][1]) ? i : k, 0), line = [...even(loop.slice(0, half + 1)), ...even([...loop.slice(half), loop[0]]).slice(1, -1)];
      if (line.length > 2) out.push("M" + line.map(([x, y]) => `${+(x - cols / 2).toFixed(1)} ${+(rows / 2 - y).toFixed(1)}`).join("L") + "Z");
    }
    return out.join("");
  }
  function even(line) {                                // without the corners that are nearly on the line between those that stay
    const [[a, b], [c, d]] = [line[0], line.at(-1)], long = Math.hypot(c - a, d - b) || 1; let far = 0, k = 0;
    for (let i = 1; i < line.length - 1; i++) { const off = Math.abs((c - a) * (line[i][1] - b) - (d - b) * (line[i][0] - a)) / long; if (off > far) { far = off; k = i; } }
    return far > EVEN ? [...even(line.slice(0, k + 1)), ...even(line.slice(k)).slice(1)] : [line[0], line.at(-1)];
  }

  // ------------------------------------------------------------------ a piece's turns
  // One turn of an outline: its dots as runs, [row, first, last] after one another, the longest first: they soonest say that a place is taken
  function shapeOf(o, turn) {
    const n = Math.ceil(o.w), m = Math.ceil(o.d), W = words(n), across = turn % 180 !== 0, cols = across ? m : n, rows = across ? n : m, runs = [];
    const on = { 0: (x, y) => [x, y], 90: (x, y) => [y, m - 1 - x], 180: (x, y) => [n - 1 - x, m - 1 - y], 270: (x, y) => [n - 1 - y, x] }[turn];      // which of the outline's dots comes to x, y
    for (let y = 0; y < rows; y++) for (let x = 0, from = -1; x <= cols; x++) { let is = 0; if (x < cols) { const [p, q] = on(x, y); is = o.bits[q * W + (p >> 5)] >>> (p & 31) & 1; } if (is && from < 0) from = x; else if (!is && from >= 0) { runs.push([y, from, x - 1]); from = -1; } }
    return { turn, cols, rows, area: runs.reduce((a, [, p, q]) => a + q - p + 1, 0), name: cols + ":" + runs.join(";"), runs: Int32Array.from(runs.sort((a, b) => b[2] - b[1] - a[2] + a[1]).flat()) };
  }
  // The turns that differ
  const turnsOf = o => [0, 90, 180, 270].map(t => shapeOf(o, t)).filter((s, i, all) => all.findIndex(q => q.name === s.name) === i);

  // ------------------------------------------------------------------ a plate being filled
  // taken: the dots where nothing may lie any more, 5 mm around everything included. far[k]: the dots from which one of the 2^k to the right, itself too, is taken: two of these answer for a run of any length, 32 places at once.
  // from: where each turn's search goes on. A plate only ever gets fuller, so what was refused stays refused
  // room: how many dots are free, which is soon asked
  function plateOn(bed) {
    const W = words(bed.cols), taken = new Uint32Array(W * bed.rows);
    for (const [a, b, c, d] of bed.off) { const x = Math.max(0, Math.floor(a)), end = Math.min(bed.cols, Math.ceil(c)); if (x < end) for (let y = Math.max(0, Math.floor(b)); y < Math.min(bed.rows, d); y++) line(taken, y * W, x, end - 1); }
    const p = { bed, from: new Map(), on: [] }; take(p, grown(taken, bed.cols, bed.rows, GAP)); return p;
  }
  function take(p, taken) { let n = 0; for (let v of taken) { v -= v >>> 1 & 0x55555555; v = (v & 0x33333333) + (v >>> 2 & 0x33333333); n += Math.imul(v + (v >>> 4) & 0x0f0f0f0f, 0x01010101) >>> 24; } p.far = [taken]; p.room = p.bed.cols * p.bed.rows - n; }
  const copyOf = p => ({ ...p, far: [...p.far], from: new Map(p.from), on: [...p.on] });
  function farOf(p, k) {
    if (p.far[k]) return p.far[k];
    const was = farOf(p, k - 1), W = words(p.bed.cols), step = 1 << k - 1, q = step >> 5, m = step & 31, now = new Uint32Array(was.length);
    for (let y = 0; y < p.bed.rows; y++) for (let i = 0, at = y * W; i < W; i++) now[at + i] = was[at + i] | (i + q < W ? was[at + i + q] >>> m : 0) | (m && i + q + 1 < W ? was[at + i + q + 1] << 32 - m : 0);
    return p.far[k] = now;
  }
  // Marks in no where a shape's leftmost dot may not lie with its front row on row y: a bit for each of the places from the left, 0 to wide. False: there is no place left
  function freeIn(p, s, y, no, wide) {
    const W = words(p.bed.cols), n = no.length, runs = s.runs; let open = 1; no.fill(0); no[n - 1] = (wide & 31) === 31 ? 0 : -1 << (wide & 31) + 1;
    for (let r = 0; r < runs.length && open; r += 3) {
      const a = runs[r + 1], long = runs[r + 2] - a + 1, k = 31 - Math.clz32(long), far = farOf(p, k), row = (y + runs[r]) * W; open = 0;
      for (let end = 0, at = a; end < 2; end++, at = a + long - (1 << k)) { const q = row + (at >> 5), m = at & 31; for (let i = 0; i < n; i++) no[i] |= m ? far[q + i] >>> m | (q + i + 1 < far.length ? far[q + i + 1] << 32 - m : 0) : far[q + i]; }
      for (let i = 0; i < n; i++) open |= ~no[i];
    }
    return open !== 0;
  }
  // The first free place for a turn, the frontmost and of those the leftmost: {x, y} of its first dot, or null
  function placeFor(p, s) {
    const { cols, rows } = p.bed, wide = cols - s.cols; if (wide < 0 || s.area > p.room) return null;
    const no = new Uint32Array((wide >> 5) + 1);
    for (let y = p.from.get(s) || 0; y <= rows - s.rows; y++) if (freeIn(p, s, y, no, wide)) { p.from.set(s, y); for (let i = 0; i < no.length; i++) if (~no[i]) return { x: i * 32 + 31 - Math.clz32(~no[i] & -~no[i]), y }; }
    p.from.set(s, rows); return null;
  }
  // Which of a piece's turns is taken, each at its own first free place: the least of these. TIGHT leaves the smallest rectangle between the bed's corner and the piece's far one, FRONT is the frontmost and leftmost
  const TIGHT = (at, s) => (at.x + s.cols) * (at.y + s.rows), FRONT = at => at.y * 1e4 + at.x, RULES = [TIGHT, FRONT];
  // Puts one on a plate if there is room
  function put(p, one, rule) {
    let best = null; for (const s of one.turns) { const at = placeFor(p, s), cost = at && rule(at, s); if (at && (!best || cost < best.cost)) best = { ...at, s, cost }; }
    if (!best) return false;
    const { x, y, s } = best, { cols, rows } = p.bed, W = words(cols), from = Math.max(0, y - GAP), to = Math.min(rows, y + s.rows + GAP), mine = new Uint32Array((to - from) * W);
    for (let r = 0; r < s.runs.length; r += 3) line(mine, (y + s.runs[r] - from) * W, x + s.runs[r + 1], x + s.runs[r + 2]);
    const taken = p.far[0].slice(), more = grown(mine, cols, to - from, GAP); for (let i = 0; i < more.length; i++) taken[from * W + i] |= more[i];
    take(p, taken); p.on.push({ one, x, y, s }); return true;
  }

  // ------------------------------------------------------------------ plates of what may lie together
  const cover = p => p.on.reduce((a, o) => a + o.one.area, 0), side = o => Math.max(o.turns[0].cols, o.turns[0].rows);
  const ORDERS = [(a, b) => b.area - a.area || side(b) - side(a) || a.place - b.place, (a, b) => side(b) - side(a) || b.area - a.area || a.place - b.place];      // the largest first: by what it covers, or by its longest side
  // Each on the first plate with room, else on a new one
  function filled(list, bed, rule) { const plates = []; for (const one of list) if (!plates.some(p => put(p, one, rule))) { const p = plateOn(bed); put(p, one, rule); plates.push(p); } return plates; }
  // The other plates with all of this one's pieces on them; null: there is no room
  function without(plate, plates) {
    const rest = plates.filter(p => p !== plate); if (!plate.on.every(({ one }) => rest.some(p => one.turns.some(s => placeFor(p, s))))) return null;      // one of them has no place even alone: asked of the plates themselves, which remember it, not of copies
    for (const by of ORDERS) for (const rule of RULES) { const others = rest.map(copyOf); if (plate.on.map(o => o.one).sort(by).every(one => others.some(p => put(p, one, rule)))) return others; }
    return null;
  }
  // Takes plates away, the least full first, until there is none whose pieces find room on the others
  function emptied(plates) { for (const p of [...plates].sort((a, b) => cover(a) - cover(b))) { const others = without(p, plates); if (others) return emptied(others); } return plates; }
  // Every order with every rule, and the one that takes the fewest plates. This isn't the least possible, and nothing may say so. What is sure: before the plates are moved to the middle there is none whose pieces go on the others as those lie, one after another in
  // one of ORDERS by one of RULES. It is a search, not a proof: with the pieces in other places, or the others laid anew, a plate might still be saved
  function best(list, bed) {
    let least = null; for (const by of ORDERS) { const sorted = [...list].sort(by); for (const rule of RULES) { const plates = emptied(filled(sorted, bed, rule)); if (!least || plates.length < least.length) least = plates; } }
    return least;
  }

  // How far a plate's pieces, all together, are moved so that they lie in the middle of the bed: {x, y} in whole mm, so within half a mm of it, or as near as they can where nothing may lie on their way. empty: the bed with nothing on it
  function toMiddle(p, empty) {
    const { w, d, cols, rows } = p.bed, [x0, y0] = ["x", "y"].map(k => Math.min(...p.on.map(o => o[k]))), all = { cols: Math.max(...p.on.map(o => o.x + o.s.cols)) - x0, rows: Math.max(...p.on.map(o => o.y + o.s.rows)) - y0, runs: [] };
    for (const { x, y, s: { runs } } of p.on) for (let r = 0; r < runs.length; r += 3) all.runs.push(runs[r] + y - y0, runs[r + 1] + x - x0, runs[r + 2] + x - x0);
    const wide = cols - all.cols, no = new Uint32Array((wide >> 5) + 1), aside = x => Math.abs(x + all.cols / 2 - w / 2), above = y => Math.abs(y + all.rows / 2 - d / 2); let best = { x: x0, y: y0, away: Infinity };
    for (const y of Array.from({ length: rows - all.rows + 1 }, (_, y) => y).sort((a, b) => above(a) - above(b))) {
      if (above(y) >= best.away) break;
      if (freeIn(empty, all, y, no, wide)) for (let x = 0; x <= wide; x++) { const away = Math.hypot(aside(x), above(y)); if (away < best.away && !(no[x >> 5] >>> (x & 31) & 1)) best = { x, y, away }; }
    }
    return { x: best.x - x0, y: best.y - y0 };
  }

  // ------------------------------------------------------------------ the order
  // pieces: PrintList.order()'s, qty of each; outlines: {pieceKey: Outline}, the halves' too; bed: {w, d, h, off}; settings: {tests}: test pieces have plates of their own, the first (unless it is false).
  // {plates, unfit: [{piece, needs: [w, d, h]}]}: what lies on no such bed, however it is turned, nor in halves, with its size as it is drawn, the brim included; and corner: true if it would fit, were it not for the corner that can't be reached.
  // An error, in words, for a bed without a size, a number of pieces that isn't whole, and a piece without an outline
  function plates(pieces, outlines, bed, settings) {
    if (!bed || ![bed.w, bed.d, bed.h].every(x => Number.isFinite(x) && x >= 1)) throw new Error("the bed needs a width, a depth and a height of at least 1 mm");
    for (const p of pieces) for (const [q, from] of [[p, 0], ...(p.halves || []).map(h => [h, 1])]) if (!Number.isSafeInteger(q.qty) || q.qty < from) throw new Error(`it isn't clear how many of ${q.name} to print: ${q.qty}`);
    const table = { w: bed.w, d: bed.d, cols: Math.floor(bed.w), rows: Math.floor(bed.d), off: bed.off || [] }, empty = plateOn(table), groups = new Map(), unfit = [], turns = new Map(), tests = !settings || settings.tests !== false;
    const outlineFor = p => { const o = outlines[p.key]; if (!o) throw new Error(`there is no outline of ${p.name}`); return o; };
    const fitting = p => {                             // its turns that lie on an empty plate
      if (!turns.has(p.key)) { const o = outlineFor(p); turns.set(p.key, o.h <= bed.h + HAIR ? turnsOf(o).filter(s => placeFor(empty, s)) : []); }
      return turns.get(p.key);
    };
    pieces.forEach((p, place) => {
      if (!p.qty) return;
      const parts = fitting(p).length ? [[p, p.qty]] : p.halves && p.halves.length && p.halves.every(h => fitting(h).length) ? p.halves.map(h => [h, p.qty * h.qty]) : null;
      if (!parts) { const o = outlineFor(p), corner = o.h <= bed.h + HAIR && turnsOf(o).some(s => s.cols <= table.cols && s.rows <= table.rows); unfit.push({ piece: p, needs: [o.w, o.d, o.h], ...(corner && { corner }) }); return; }
      for (const [piece, qty] of parts) {              // halves go where the whole would
        const of = { material: piece.material, color: piece.color, change: piece.change || null, tests: tests && !!p.once }, key = JSON.stringify(Object.values(of)), one = { piece, turns: fitting(piece), area: fitting(piece)[0].area, h: outlines[piece.key].h, order: p.order || 0, place };
        if (!groups.has(key)) groups.set(key, { of, list: [] }); for (let i = 0; i < qty; i++) groups.get(key).list.push(one);
      }
    });
    // Tests, then as the products have their plates: a plate comes when the earliest of its pieces does, and of two such the one whose piece is first in the list
    const early = p => p.on.map(o => o.one).reduce((a, b) => b.order < a.order || b.order === a.order && b.place < a.place ? b : a);
    const all = [...groups.values()].flatMap(({ of, list }) => best(list, table).map(p => { const by = toMiddle(p, empty); return { first: early(p), plate: { ...of, h: p.on.reduce((a, o) => Math.max(a, o.one.h), 0), pieces: p.on.map(({ one, x, y, s }) => ({ piece: one.piece, x: x + by.x + s.cols / 2, y: y + by.y + s.rows / 2, turn: s.turn })) } }; }));
    all.sort((a, b) => b.plate.tests - a.plate.tests || a.first.order - b.first.order || a.first.place - b.first.place);
    return { plates: all.map(a => a.plate), unfit };
  }

  return { outline, path, plates };
})();
if (typeof self !== "undefined" && typeof document === "undefined" && typeof module === "undefined") self.onmessage = ({ data }) => {
  const { id, pieces, outlines, bed, settings } = data || {};
  try { self.postMessage({ id, ...Pack.plates(pieces, outlines, bed, settings) }); } catch (e) { self.postMessage({ id, error: String(e && e.message || e) }); }
};
if (typeof module !== "undefined") module.exports = Pack;
