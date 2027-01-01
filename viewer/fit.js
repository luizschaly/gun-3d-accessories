"use strict";
// The sums of Custom size: what fits, where the holes are, how large the parts get, and what the page says of it. It knows no shapes and no page, and no caliber by its name: a caliber here (cal) is an entry of calibers.json. Lengths in mm.
//
// Plan: {kind, cal, count, most, holes, hole, size, beds, says, …}, or {error: words}. holes: [[x, y]], from the front left corner of size, x to the right and y to the back. hole: {shape: "hex" | "round", across, flats: "x" | "y", where a hexagon's flats face}.
//   size: [w, d, h] outside; beds: [{part, w, d, h}], each part as it lies when it prints; room: [x0, y0, x1, y1], the block the holes are in; the rest of each kind's measures: see insert(), drawer() and pocket()
// Every clearance, and how the stop, the clips and the cap hold, is a sum: nothing of it has been printed
const Fit = (() => {
  const WALL = 1.6, RIMS = .7, HAIR = 1e-6, BETTER = .01;      // the least wall between holes and to an edge; the least air between two rims; what rounding may take; so much thicker walls have to be for a less simple pattern
  const LIMITS = { width: [10, 500], depth: [10, 500], height: [10, 500], count: [1, 500], multiple: [1, 500] };
  const INSERT = { play: .5, floor: 1.6, deep: .45, deepest: 30 };      // play: to each side of the box; deep: so much of a round stands in it
  const FRAME = { wall: 4.6, side: 5, ledge: 2, back: 2, behind: .6, floor: 1.6, over: 1 };      // side: from the drawer's body to the frame's wall, for rail and stop; behind: free behind the drawer; over: free over a round
  const FRONT = { thick: 3, play: .5, hood: 10 };      // play: so much smaller than the frame's face
  const RAIL = { wide: 3, high: 3 };
  const STOP = { inside: 1 / 3, block: { out: 1.6, long: 3 }, bump: { out: 1.6, long: 3 }, tongue: { thick: 1.2, least: 16, root: 3 }, end: .6, heel: 6, strain: .01 };      // inside: of the drawer's body, when it stops; root: the rail's least length before the tongue; end, heel: the gap behind the bump, and the whole rail behind that
  const GROOVE = { wide: 10, deep: 2.4 }, CLIP = { play: .2, long: 40 };      // a groove's sides are at 45°
  const POCKET = { w: 110, d: 75, wall: 1.6, play: .25, floor: 1.2, over: .8, overlap: 8, deeper: 2 };      // deeper: so much more than the flattest one may be, to be smaller from above; play: between the cap and the neck it slips over, all round; overlap: so far at most
  const HOLD = 2, UPRIGHT = 18, PIVOT = .6;            // as in products/cartridge-inserts/generator/nose.py: what of a hole is above the case's mouth or shoulder, and how upright a round stands in it

  const up = (x, step = 1) => Math.ceil(x / step - HAIR) * step, round = (x, n = 2) => +x.toFixed(n);
  function largest(good, lo, hi) { for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; if (good(m)) lo = m; else hi = m; } return lo; }      // the last of lo to hi that is good; lo is
  const smallest = (good, lo, hi) => -largest(x => good(-x), -hi, -lo);

  // ------------------------------------------------------------------ what was typed
  const number = raw => { const m = /^(-?\d*(?:[.,]\d*)?)\s*(mm)?$/i.exec(String(raw ?? "").trim()); return m && /\d/.test(m[1]) ? { n: +m[1].replace(",", "."), mm: !!m[2] } : { n: NaN }; };
  const FIELDS = { insert: () => ["width", "depth", "multiple"], drawer: raw => raw.by === "count" ? ["count", "multiple"] : ["width", "depth", "height", "multiple"], pocket: () => ["count"] };
  function read(kind, raw) {
    const input = kind === "drawer" ? { by: raw.by === "count" ? "count" : "size" } : {}, bad = {};
    for (const field of FIELDS[kind](raw)) {
      const { n, mm } = number(raw[field]), [lo, hi] = LIMITS[field], whole = field === "count" || field === "multiple";
      if (!(n > 0) || whole && (mm || !Number.isInteger(n))) bad[field] = !whole ? `Enter a ${field} in mm.` : field === "count" ? "Enter a whole number of rounds." : "Enter a whole number.";
      else if (n < lo || n > hi) bad[field] = `Between ${lo} and ${hi}${!whole ? " mm" : field === "count" ? " rounds" : ""}.`;
      else input[field] = n;
    }
    return Object.keys(bad).length ? { bad } : { input };
  }

  // ------------------------------------------------------------------ a hole, and how near two of them come
  // u and v: a hole's half sizes along its row and across the rows; apart, edge: the least wall to another hole and to the block's edge, more where the rims need it; gap(du, dv): the wall to a hole so far along and across
  function hexagon(cal) {                              // for a rim: two flats face along the row
    const d = cal.cartridge.rim_diameter + cal.clearance.over_rim, side = d / Math.sqrt(3);
    const gap = (du, dv) => {                          // as far as the middle of one is from a hexagon twice as large around the other
      const slant = du / 2 + dv * Math.sqrt(3) / 2 - d, along = dv / 2 - du * Math.sqrt(3) / 2;
      if (along > side) return Math.hypot(du, dv - 2 * side);
      if (along >= -side) return Math.max(slant, du - d);
      return dv > side ? Math.hypot(du - d, dv - side) : du - d;
    };
    return { shape: "hex", across: d, u: d / 2, v: side, apart: WALL, edge: WALL, gap };
  }
  function circle(cal) {                               // for a case; its rim stands over the block
    const d = cal.cartridge.case_base_diameter + cal.clearance.over_case, rim = cal.cartridge.rim_diameter;
    return { shape: "round", across: d, u: d / 2, v: d / 2, apart: Math.max(WALL, rim + RIMS - d), edge: Math.max(WALL, (rim + RIMS - d) / 2), gap: (du, dv) => Math.hypot(du, dv) - d };
  }
  // How high the block over a floor has to be for the longest round to stand in it nose down, nearly upright: least_deck_top() of nose.py
  function blockOver(floor, cal) {
    const mouth = cal.cartridge.overall_length - (cal.shoulder_length ?? cal.case_length), play = cal.cartridge.case_base_diameter + cal.clearance.over_case - (cal.shoulder_diameter ?? cal.neck_diameter);
    return round(floor + Math.max(mouth + HOLD, PIVOT * cal.bullet_diameter + UPRIGHT * play / 2));
  }

  // ------------------------------------------------------------------ patterns of holes
  // A pattern: rows of n holes, in line ("square") or each row half a hole's step aside, all as long ("equal") or every other one a hole shorter ("alternating"). last: what the last row holds. A room is {u, v}: its length along the rows and across them.
  // near: the pairs of holes that come nearest, [steps along, rows across]; span: how many steps a pattern is long
  const KINDS = ["square", "equal", "alternating"], PAIRS = { square: [[1, 0], [0, 1]], equal: [[1, 0], [.5, 1], [0, 2]], alternating: [[1, 0], [.5, 1], [0, 2]] };
  const long = (k, row) => k.kind === "alternating" && row % 2 ? k.n - 1 : k.n, aside = (k, row) => k.kind === "equal" ? row % 2 ? .25 : -.25 : 0;
  const capacity = (kind, n, rows) => n * rows - (kind === "alternating" ? rows >> 1 : 0);
  const fromStep = x => x - Math.round(x), start = (k, row) => aside(k, row) - (long(k, row) - 1) / 2;
  function pattern(kind, n, rows, last, centred = true) {
    const k = { kind, n, rows, last, span: kind === "equal" ? n - .5 : n - 1 }, whole = last === long(k, rows - 1), regular = whole || !centred ? rows : rows - 1;
    k.near = PAIRS[kind].filter(([i, j]) => j < regular && (i < 1 || n > 1));
    k.lastAt = whole ? aside(k, rows - 1) : centred ? 0 : fromStep(start(k, rows - 1) + (last - 1) / 2);      // the middle of the last row, in steps from the block's: with places left over it is the block's, or as near as the stagger lets it
    if (regular < rows) for (const j of [1, 2]) if (j < rows) k.near.push([Math.abs(fromStep(-(last - 1) / 2 - start(k, rows - 1 - j))), j]);
    return k;
  }
  // The patterns that hold so many with fewer places left over than the last row has
  function* holding(count, most, centred) {            // most: {n, rows}
    for (const kind of KINDS) for (let rows = kind === "square" ? 1 : 2; rows <= Math.min(count, most.rows); rows++) {
      for (let n = Math.ceil((count + (kind === "alternating" ? rows >> 1 : 0)) / rows); n <= most.n; n++) {
        const last = long({ kind, n }, rows - 1) - (capacity(kind, n, rows) - count); if (last < 1) break;
        if (n > 1 || kind !== "alternating") if (kind !== "equal" || rows > 2 || last === n) yield pattern(kind, n, rows, last, centred);      // two unequal rows are "alternating": of "equal" ones the first would be off the middle
        if (rows === 1) break;
      }
    }
  }
  const atMost = (hole, room) => ({ n: Math.max(0, Math.floor((room.u - 2 * (hole.u + hole.edge)) / (2 * hole.u + hole.apart) + 1 + HAIR)), rows: Math.max(0, Math.floor((room.v - 2 * (hole.v + hole.edge)) / (hole.v + hole.apart / 2) + 2)) });      // rows: two rows on, a hole is behind a hole
  const turned = (room, way) => way === "x" ? { u: room.w, v: room.d } : { u: room.d, v: room.w };      // way: along which side the rows go

  // Spread over a room with walls of eu and ev to its edges: the step along a row, and from row to row
  const step = (k, hole, room, eu) => k.span ? (room.u - 2 * (hole.u + eu)) / k.span : 0, rise = (k, hole, room, ev) => k.rows > 1 ? (room.v - 2 * (hole.v + ev)) / (k.rows - 1) : 0;
  // Whether it fits with every wall thicker by more than it has to be. As wide as the room lets it: no wall gets thinner when holes move apart
  function fits(k, hole, room, more = 0) {
    const edge = hole.edge + more - HAIR / 4; if (room.u < 2 * (hole.u + edge) || room.v < 2 * (hole.v + edge)) return false;
    const p = step(k, hole, room, edge), s = rise(k, hole, room, edge); return k.near.every(([i, j]) => hole.gap(i * p, j * s) >= hole.apart + more - HAIR / 4);
  }
  function mostIn(room, hole) {
    let most = 0;
    for (const way of ["x", "y"]) {
      const r = turned(room, way), top = atMost(hole, r);
      for (const kind of KINDS) for (let rows = kind === "square" ? 1 : 2; rows <= top.rows; rows++) for (let n = top.n; n > 0 && capacity(kind, n, rows) > most; n--) if ((n > 1 || kind !== "alternating") && fits(pattern(kind, n, rows, long({ kind, n }, rows - 1)), hole, r)) most = capacity(kind, n, rows);
    }
    return most;
  }
  // Where so many holes are in a room, [[x, y]] from its front left corner, and along which side their rows go: the pattern with the thickest least wall. The places it has too many are left off the last row, in its middle if any pattern can have it there
  function arrange(room, hole, count) {
    for (const centred of [true, false]) {
      let best = null, more = 0;
      for (const way of ["x", "y"]) { const r = turned(room, way); for (const k of holding(count, atMost(hole, r), centred)) if (fits(k, hole, r, best ? more + BETTER : 0)) { more = largest(x => fits(k, hole, r, x), more, Math.min(r.u, r.v)); best = { k, way, r }; } }
      if (!best) continue;
      const { k, way, r } = best, places = [];
      // Where there is more room along or across the rows than that, the wall to the edge there gets as thick as those between the holes
      const even = (from, good) => hole.edge + largest(x => good(hole.edge + x).every(gap => gap >= hole.apart + x - HAIR / 4), from, Math.max(r.u, r.v));
      const p0 = step(k, hole, r, hole.edge + more), ev = k.rows > 1 ? even(more, e => k.near.filter(([, j]) => j).map(([i, j]) => rise(k, hole, r, e) < 0 ? -1 : hole.gap(i * p0, j * rise(k, hole, r, e)))) : 0, s = rise(k, hole, r, ev);
      const eu = k.span && k.near.some(([i]) => i) ? even(more, e => k.near.filter(([i]) => i).map(([i, j]) => step(k, hole, r, e) < 0 ? -1 : hole.gap(i * step(k, hole, r, e), j * s))) : 0, p = k.span ? step(k, hole, r, eu) : 0;
      for (let row = 0; row < k.rows; row++) { const end = row === k.rows - 1, n = end ? k.last : long(k, row), at = end ? k.lastAt : aside(k, row); for (let i = 0; i < n; i++) { const u = r.u / 2 + (at + i - (n - 1) / 2) * p, v = r.v / 2 + (row - (k.rows - 1) / 2) * s; places.push(way === "x" ? [u, v] : [v, u]); } }
      return { way, places };
    }
    return null;
  }

  // What every kind's plan has. room: the holes' block in size; most: what fits it
  function planOf(kind, cal, { size, room: [x0, y0, x1, y1], hole, count, most, ...rest }) {
    const { way, places } = arrange({ w: x1 - x0, d: y1 - y0 }, hole, count);
    return { kind, cal, count, most, holes: places.map(([x, y]) => [x0 + x, y0 + y]), hole: { shape: hole.shape, across: hole.across, ...(hole.shape === "hex" && { flats: way }) }, size: size.map(x => round(x)), room: [x0, y0, x1, y1], ...rest };
  }
  const tooFew = (most, multiple, thing) => `Only ${most} ${most === 1 ? "fits" : "fit"}, and you asked for multiples of ${multiple}. Use a multiple of ${most} or less, or a larger ${thing}.`;
  const upTo = (most, count, thing) => most > count ? [`Up to ${most} would fit this ${thing}.`] : [];

  // ------------------------------------------------------------------ an insert. floor: under a round; deep: a hole over it
  function insert({ width, depth, multiple }, cal) {
    const hole = hexagon(cal), w = width - 2 * INSERT.play, d = depth - 2 * INSERT.play, most = mostIn({ w, d }, hole), count = Math.floor(most / multiple) * multiple;
    if (!most) { const sides = [hole.u, hole.v].map(x => Math.max(LIMITS.width[0], up(2 * (x + hole.edge + INSERT.play)))); if (width > depth) sides.reverse(); return { error: `Not one ${cal.name} fits: the box has to be at least ${sides.join(" × ")} mm.` }; }
    if (!count) return { error: tooFew(most, multiple, "box") };
    const deep = round(Math.min(INSERT.deep * cal.cartridge.overall_length, INSERT.deepest)), h = round(INSERT.floor + deep);
    return planOf("insert", cal, { size: [w, d, h], room: [0, 0, w, d], hole, count, most, floor: INSERT.floor, deep, beds: [{ part: "insert", w: round(w), d: round(d), h }], says: upTo(most, count, "box") });
  }

  // ------------------------------------------------------------------ a drawer in its frame
  // From the frame's front left corner below, the drawer shut, y from its front's face: see measures()
  const ACROSS = 2 * (FRAME.wall + FRAME.side), ALONG = FRONT.thick + FRAME.behind + FRAME.back, UNDER = FRAME.wall + FRAME.ledge;      // what of a frame's width and depth is not the drawer's body, and what is under it
  const TONGUE = Math.max(STOP.tongue.least, up(Math.sqrt(1.5 * STOP.tongue.thick * STOP.bump.out / STOP.strain), .1));      // from its root to its bump: bent by the whole bump it gives by less than strain
  const leastBody = () => Math.max((STOP.block.long + STOP.bump.long + STOP.end + STOP.heel) / STOP.inside, (STOP.tongue.root + TONGUE - STOP.block.long) / (1 - STOP.inside));      // the third that stays inside holds the block, the bump and the rail's heel; the rest the tongue
  const leastFrame = (cal, hole) => [
    Math.max(2 * (hole.u + hole.edge) + ACROSS, GROOVE.wide + 2 * FRAME.wall), Math.max(2 * (hole.v + hole.edge), leastBody()) + ALONG,
    Math.max(UNDER + FRAME.floor + cal.cartridge.overall_length + FRAME.over + FRAME.wall, GROOVE.wide + 2 * FRAME.wall)].map(x => Math.max(LIMITS.width[0], up(x)));
  const roomIn = ([w, d]) => ({ w: w - ACROSS, d: d - ALONG });
  function measures(size) {
    const [w, d, h] = size, body = roomIn(size), way = Math.floor(body.d * (1 - STOP.inside) * 100) / 100, bump = FRONT.thick + way + STOP.block.long, mouth = GROOVE.wide - 2 * GROOVE.deep, clip = GROOVE.deep - CLIP.play;
    return {
      wall: FRAME.wall, ledge: FRAME.ledge, back: FRAME.back, floor: FRAME.floor, body: [round(body.w), round(body.d)],      // the drawer's body without its rails: it begins behind the front, y = front.thick, and stands at z = wall + ledge
      front: { thick: FRONT.thick, x: FRONT.play, z: UNDER, w: round(w - 2 * FRONT.play), h: round(h - FRONT.play - UNDER), hood: FRONT.hood },      // it begins at the drawer's underside, or the drawer couldn't lie on the bed: under it the frame's lower edge shows
      rail: { ...RAIL },
      stop: { way, inside: round(body.d - way), block: { ...STOP.block, y: FRONT.thick }, bump: { ...STOP.bump, y: round(bump) }, tongue: { thick: STOP.tongue.thick, y: round(bump - TONGUE), long: round(TONGUE + STOP.bump.long) }, end: STOP.end },      // way: so far it comes out. Each y: where it begins, with the drawer shut. The tongue's root is in front, its bump at its loose end
      groove: { ...GROOVE, mouth: round(mouth) },      // in the middle of each outside face, all along; mouth: how wide it is at the face
      clip: { long: Math.min(CLIP.long, round(d - FRONT.thick)), high: round(2 * clip), wide: round(mouth + 2 * clip - 2 * Math.SQRT2 * CLIP.play), waist: round(mouth - 2 * Math.SQRT2 * CLIP.play) },
    };
  }
  function drawerBeds(size) {
    const [w, d, h] = size, { front, clip, body } = measures(size);
    return [{ part: "drawer", w: front.w, d: round(FRONT.hood + FRONT.thick + body[1]), h: front.h }, { part: "frame", w: round(w), d: round(h), h: round(d - FRONT.thick) }, { part: "clip", w: clip.wide, d: clip.long, h: clip.high }];
  }
  // The frame for so many: the smallest from above, and of those within 5 % of that the squarest, before others one that fits the printer. Holes as near as they may be: a staggered pattern pulled longer and flatter is never smaller than both ends of it, and the other
  // end is a pattern too
  function frameFor(count, cal, hole, printer) {
    const pitch = 2 * hole.u + hole.apart, least = leastFrame(cal, hole), across = new Map(), found = [], most = { n: Math.ceil(LIMITS.width[1] / pitch), rows: Math.ceil(2 * LIMITS.width[1] / pitch) };
    const behind = i => { if (!across.has(i)) across.set(i, hole.gap(i * pitch, 0) >= hole.apart ? 0 : smallest(dv => hole.gap(i * pitch, dv) >= hole.apart, 0, 2 * pitch)); return across.get(i); };      // how far a row has to be behind another for holes i steps aside
    for (const k of holding(count, most, true)) {
      const along = k.span * pitch + 2 * (hole.u + hole.edge), deep = (k.rows - 1) * k.near.reduce((a, [i, j]) => j ? Math.max(a, behind(i) / j) : a, 0) + 2 * (hole.v + hole.edge);
      for (const [x, y] of [[along, deep], [deep, along]]) { const w = Math.max(least[0], up(x + ACROSS)), d = Math.max(least[1], up(y + ALONG)); if (w <= LIMITS.width[1] && d <= LIMITS.depth[1]) found.push({ size: [w, d, least[2]], area: w * d, padded: y + ALONG < least[1] - 1 }); }
    }
    if (!found.length) return null;
    const area = found.reduce((a, f) => Math.min(a, f.area), Infinity), near = found.filter(f => f.area <= area * 1.05), fit = printer ? near.filter(f => !bed({ beds: drawerBeds(f.size) }, printer)) : [], long = f => Math.max(f.size[0], f.size[1]) / Math.min(f.size[0], f.size[1]);
    return (fit.length ? fit : near).reduce((a, f) => long(f) < long(a) - HAIR || long(f) < long(a) + HAIR && f.area < a.area ? f : a);
  }
  const weight = g => g < 1000 ? `${Math.round(g)} g` : `${(g / 1000).toFixed(1)} kg`;
  function drawer(input, cal, printer) {
    const hole = circle(cal), { multiple } = input, says = []; let size, count, most;
    if (input.by === "count") {
      count = Math.ceil(input.count / multiple) * multiple; if (count > LIMITS.count[1]) return { error: `${input.count} by multiples of ${multiple} would be ${count} rounds; ${LIMITS.count[1]} is the most.` };
      const frame = frameFor(count, cal, hole, printer);
      if (!frame) return { error: `${count} are more than a frame of ${LIMITS.width[1]} × ${LIMITS.depth[1]} mm holds.` };
      size = frame.size; most = mostIn(roomIn(size), hole);
      if (count !== input.count) says.push(`${input.count} isn’t a multiple of ${multiple}, so this drawer holds ${count}.`);
      if (frame.padded) says.push("It can’t be less deep: its rails, stop and clips need the room.");
    } else {
      size = [input.width, input.depth, input.height]; const least = leastFrame(cal, hole), short = ["wide", "deep", "high"].map((side, i) => size[i] < least[i] - HAIR ? `${least[i]} mm ${side}` : "").filter(Boolean);
      if (short.length) return { error: `${cal.name} needs a frame at least ${short.join(", ").replace(/, ([^,]*)$/, " and $1")}.` };
      most = mostIn(roomIn(size), hole); count = Math.floor(most / multiple) * multiple; if (!count) return { error: tooFew(most, multiple, "frame") };
      says.push(...upTo(most, count, "frame"));
    }
    says.push(`The hood stands out ${FRONT.hood} mm more.`, `${count} ${count === 1 ? "round weighs" : "rounds weigh"} about ${weight(count * cal.round_g)}. No load was tested.`, "Hold the frame while the drawer is out: a single one tips.");
    const [w, d] = size;
    return planOf("drawer", cal, { size, room: [FRAME.wall + FRAME.side, FRONT.thick, w - FRAME.wall - FRAME.side, d - FRAME.behind - FRAME.back], hole, count, most, block: blockOver(FRAME.floor, cal), ...measures(size), beds: drawerBeds(size), says });      // block: how high the holes' block is, over the drawer's underside
  }

  // ------------------------------------------------------------------ a pocket holder: a box with a neck, and a cap over it
  function pocket({ count }, cal) {
    const hole = circle(cal), skin = POCKET.wall + POCKET.play, inner = { w: POCKET.w - 2 * skin, d: POCKET.d - 2 * skin }, most = mostIn(inner, hole); if (count > most) return { error: `${most} is the most ${cal.name} that still fits a pocket.` };
    const tidy = x => up(x + 2 * skin, .1) - 2 * skin; let best = null;
    for (const centred of [true, false]) {             // first how flat it can be, with all the length there is; then the smallest from above of what is hardly deeper
      const all = ["x", "y"].flatMap(way => [...holding(count, atMost(hole, turned(inner, way)), centred)].map(k => (w, d) => fits(k, hole, turned({ w, d }, way)))).filter(good => good(inner.w, inner.d)); if (!all.length) continue;
      const depth = (good, w) => tidy(smallest(x => good(w, x), 0, inner.d)), width = (good, d) => tidy(smallest(x => good(x, d), 0, inner.w)), deepest = Math.min(inner.d, Math.min(...all.map(good => depth(good, inner.w))) + POCKET.deeper);
      for (const good of all) if (good(inner.w, deepest)) for (const w of [width(good, deepest), inner.w]) { const d = depth(good, w), size = { w: width(good, d), d }; if (!best || (size.w + 2 * skin) * (d + 2 * skin) < (best.w + 2 * skin) * (best.d + 2 * skin) - HAIR) best = size; }      // as short as it gets, or as flat: what is between them is never smaller than both
      break;
    }
    const w = best.w + 2 * skin, d = best.d + 2 * skin, h = round(2 * POCKET.floor + cal.cartridge.overall_length + POCKET.over), block = blockOver(POCKET.floor, cal), shoulder = round(block - Math.min(POCKET.overlap, block / 2)), corner = round(hole.u + hole.edge);
    const lies = high => ({ w: round(w), d: round(d), h: round(high) });
    return planOf("pocket", cal, { size: [w, d, h], room: [skin, skin, w - skin, d - skin], hole, count, most, wall: POCKET.wall, play: POCKET.play, floor: POCKET.floor, block, shoulder, corner,      // block: how high the box is with its neck, which is the room's outline; shoulder: where the neck begins and the cap rests; corner: the neck's radius, its wall is as thick there
      beds: [{ part: "box", ...lies(block) }, { part: "cap", ...lies(h - shoulder) }], says: [] });
  }

  // ------------------------------------------------------------------ the plan, and the printer's bed
  const plan = (kind, input, cal, printer = null) => ({ insert, drawer, pocket })[kind](input, cal, printer);      // printer: as for bed(), for a drawer by count
  // A part may lie a quarter turned. Without a printer: what is needed, the height too where a part stands. printer: {name, bed: {w, d, h, off}}, off: what has to stay free, as in print/printers.js
  function lies(w, d, { w: W, d: D, off = [] }) {      // somewhere on the bed: pushed to the left and to the front it ends at an edge or at what has to stay free
    const starts = k => [0, ...off.map(r => r[k])];
    return starts(2).some(x => starts(3).some(y => x + w <= W + HAIR && y + d <= D + HAIR && off.every(([x0, y0, x1, y1]) => x + w <= x0 + HAIR || x >= x1 - HAIR || y + d <= y0 + HAIR || y >= y1 - HAIR)));
  }
  function bed({ beds }, printer) {
    const long = Math.max(...beds.map(b => Math.max(b.w, b.d))), short = Math.max(...beds.map(b => Math.min(b.w, b.d))), high = Math.max(...beds.map(b => b.h)), mm = x => round(x, 1), needs = `Needs a bed of ${mm(long)} × ${mm(short)} mm`;
    if (!printer) return `${needs}${high > short ? `, and ${mm(high)} mm of height` : ""}.`;
    const { w, d, h } = printer.bed, on = where => beds.every(b => lies(b.w, b.d, where) || lies(b.d, b.w, where)), says = []; if (!on(printer.bed)) says.push(`${needs}. Your ${printer.name} has ${w} × ${d}${on({ w, d }) ? ", but a part of that has to stay free" : ""}.`);
    if (high > h + HAIR) says.push(`Needs ${mm(high)} mm of height. Your ${printer.name} has ${h}.`);
    return says.join(" ") || null;
  }

  // ------------------------------------------------------------------ drawers that match: the first caliber whose size is set leads, and the others have its size until they are changed by hand
  // As text, the leader first: 9mm-luger:108x175x90,50;45-acp:30,10: a frame's size or a count, then the multiple
  function match(calibers, printer = null) {
    const cals = new Map(calibers.map(c => [c.id, c])), own = new Map(); let leader = null, input = null, shared = null;      // shared: the leader's size, as the others' input; null where its count has no frame
    function set(id, to) {
      if (leader && id !== leader) { own.set(id, to); return; }
      leader = id; input = to; shared = to;
      if (to.by === "count") { const { size } = plan("drawer", to, cals.get(id), printer); shared = size ? { by: "size", width: size[0], depth: size[1], height: size[2], multiple: to.multiple } : null; }
    }
    function of(id) {                                  // {input, own, leader, says}; input is null as long as there is no size to follow
      if (id === leader) return { input, own: false, leader, says: "" };
      if (own.has(id)) return { input: own.get(id), own: true, leader, says: "Its own size." };
      if (!shared) return { input: null, own: false, leader, says: "" };
      const cal = cals.get(id), high = leastFrame(cal, circle(cal))[2];
      return high > shared.height ? { input: { ...shared, height: high }, own: false, leader, says: `As wide and deep as your ${cals.get(leader).name} drawer, but ${high} mm high, for the longer round: it stacks on the others, but doesn’t clip beside them.` }
        : { input: shared, own: false, leader, says: `Same size as your ${cals.get(leader).name} drawer: they stack.` };
    }
    const line = (id, { by, width, depth, height, count, multiple }) => `${id}:${by === "count" ? count : [width, depth, height].join("x")},${multiple}`;
    const text = () => leader ? [line(leader, input), ...[...own].map(([id, to]) => line(id, to))].join(";") : "";
    function load(string) {                            // in place of what there was; gives what of it can't be read
      leader = input = shared = null; own.clear();
      return String(string).split(";").filter(Boolean).filter(entry => {
        const [, id, sizes, multiple] = /^(.+):([^:,]+),([^:,]+)$/.exec(entry) || [], [width, depth, height, more] = (sizes || "").split("x"), by = depth === undefined ? "count" : "size";
        const { input: to } = cals.has(id) && id !== leader && !own.has(id) && more === undefined ? read("drawer", { by, width, depth, height, count: width, multiple }) : {};
        if (to) set(id, to); return !to;
      });
    }
    return { set, of, follow: id => { own.delete(id); }, text, load };
  }

  return { read, plan, bed, match };
})();
if (typeof module !== "undefined") module.exports = Fit;
