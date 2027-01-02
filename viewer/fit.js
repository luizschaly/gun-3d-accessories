"use strict";
// The sums of Custom size: what fits, where the holes are, how large the parts get, and what the page says of it. It knows no shapes and no page, and no caliber by its name: a caliber here (cal) is an entry of calibers.json. Lengths in mm.
//
// Plan: {kind, cal, count, most, holes, hole, size, beds, says, …}, or {error: words}. holes: [[x, y]], from the front left corner of size, x to the right and y to the back. hole: {shape: "hex" | "round", across, flats: "x" | "y", where a hexagon's flats face}.
//   Of two blocks the second can have its hexagons the other way: those holes are [x, y, flats]
//   lead: how wide and deep the bevel round a hole's mouth is; top: that of the block's upper edge. Both are less where a wall is thin: see bevels()
//   says: what comes of this input; a drawer also has notes, which are true of every one, and warns
//   size: [w, d, h] outside; beds: [{part, w, d, h}], each part as it lies when it prints; room: [x0, y0, x1, y1], the block the holes are in; the rest of each kind's measures: see insert(), drawer() and pocket()
// Every clearance, and how the stop, the clips and the cap hold, is a sum: nothing of it has been printed
const Fit = (() => {
  const WALL = 1.6, RIMS = .7, HAIR = 1e-6, BETTER = .01;      // the least wall between holes and to an edge; the least air between two rims; what rounding may take; so much thicker walls have to be for a less simple pattern
  const THIN = .8, EDGE = { lead: .6, top: 1, bottom: .6 }, NAME = .5;      // the least wall anywhere; bevels at 45°, where the walls leave room; how deep a name is cut
  const LIMITS = { width: [10, 500], depth: [10, 500], height: [10, 500], count: [1, 500], multiple: [1, 500] };
  const INSERT = { play: .5, floor: 1.6, deep: .45, deepest: 30, corner: 2, open: { less: 2, least: 3.5 } };      // play: to each side of the box; deep: so much of a round stands in it; open: the opening in the floor is so much narrower than the rim
  const NOTCH = { wide: 20, deep: [5, 10], floor: 3, corner: 6 };      // to get a finger under an insert; deep: from, to; floor: what is left under it; corner: as near to the insert's corners
  const FRAME = {
    wall: 4.6, ledge: 2, back: 2, floor: 1.6,
    side: 5,                                           // from the drawer's body to the frame's wall, for rail and stop
    behind: .6,                                        // free behind the drawer
    over: 1,                                           // free over a round
  };
  const FRONT = { thick: 3, play: .5, hood: 10, lip: 2, highest: 120 };      // play: so much smaller than the frame's face; lip: how high the hood's front edge is, under it it goes back to the front at 45°; highest: the hood's top, for pulled further up a thin front bends and the drawer tips in its rails
  const RAIL = { wide: 3, high: 3, play: .4 };      // play: over it, and from the ledges to the drawer's side
  const STOP = {
    inside: 1 / 3,                                     // of the drawer's body, when it stops
    lean: 10,                                          // of the bump's and the block's faces, in degrees, so that a pull draws them together: it pushes the bump off the tongue's middle and would bend it in
    block: { out: 1.6, long: 3 },
    bump: { out: 1.6, long: 3 },
    tongue: {
      thick: 1.2,
      long: 20,                                        // from its root to its bump, so that it bends by about 1 % for the 1.2 mm that a drawer in the middle needs, and by less than 1.4 % for 1.6, with a finger against the frame's face, 11 to 12 mm short of the bump
      root: 3,                                         // the rail's least length before it
      slant: .4,                                       // so much is off the inside of its loose end, which goes further in than the bump's face does
    },
    end: .6,                                           // the gap behind the bump
    heel: 6,                                           // the whole rail behind that
  };
  const GROOVE = { wide: 10, deep: 2.4, end: .5, behind: 2 }, CLIP = { play: .2, long: 40 };      // a groove's sides are at 45°; end: so far behind its clip it ends; behind: what is left of the frame behind it
  const POCKET = {
    w: 110, d: 75,                                     // at most, from above
    wall: 1.6, floor: 1.2,
    play: .25,                                         // between the cap and the neck it slips over, all round
    over: .8,                                          // free over a round
    overlap: 8,                                        // of cap and neck, so far at most
    deeper: 2,                                         // so much more than the flattest one may be, to be smaller from above
    edge: 1,                                           // the bevel of the lower and the upper edge
    bump: .45,                                         // on the neck's long sides, out from it
    groove: .55,                                       // in the cap's inside, for it
    mouth: .5,                                         // the bevel that leads the cap over the bumps
    long: [.4, 4, 20],                                 // a bump: of the neck's width, from, to
    free: .5,                                          // in the groove, at each end of a bump
  };
  const NARROW = 50;      // a drawer in a frame up to so wide is said to want a brim: sliced in PrusaSlicer 2.7.2, every caliber's by count and by size, "Low bed adhesion" came up to 42 mm wide at usual heights and up to 50 at 500 high, never from 52; 5 mm of brim took it away
  const HOLD = 2, UPRIGHT = 18, PIVOT = .6, HIGHEST = .6;      // as in products/cartridge-inserts/generator/nose.py: what of a hole is above the case's mouth or shoulder, and how upright a round stands in it; HIGHEST: of a round, in any block, or one for a case much narrower at its mouth would be higher than the cap over it

  const up = (x, step = 1) => Math.ceil(x / step - HAIR) * step, round = (x, n = 2) => +x.toFixed(n);
  function largest(good, lo, hi, halvings = 40) { for (let i = 0; i < halvings; i++) { const m = (lo + hi) / 2; if (good(m)) lo = m; else hi = m; } return lo; }      // the last of lo to hi that is good; lo is
  const smallest = (good, lo, hi, halvings) => -largest(x => good(-x), -hi, -lo, halvings);

  // ------------------------------------------------------------------ what was typed
  const WHOLE = /^\s*-?\d+\.?\s*$/;                     // a comma or a point in a count could be for thousands or for tenths: neither is read
  const number = raw => { const m = /^(-?\d*(?:[.,]\d*)?)\s*(?:mm)?$/i.exec(String(raw ?? "").trim()); return m && /\d/.test(m[1]) ? +m[1].replace(",", ".") : NaN; };
  const FIELDS = { insert: () => ["width", "depth", "multiple"], drawer: raw => raw.by === "count" ? ["count", "multiple"] : ["width", "depth", "height", "multiple"], pocket: () => ["count"] };
  function read(kind, raw) {
    const input = kind === "drawer" ? { by: raw.by === "count" ? "count" : "size" } : {}, bad = {};
    for (const field of FIELDS[kind](raw)) {
      const n = number(raw[field]), [lo, hi] = LIMITS[field], whole = field === "count" || field === "multiple";
      if (!(n > 0) || whole && !WHOLE.test(raw[field])) bad[field] = !whole ? `Enter a ${field} in mm.` : field === "count" ? "Enter a whole number of rounds." : "Enter a whole number.";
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
    return round(floor + Math.min(Math.max(mouth + HOLD, PIVOT * cal.bullet_diameter + UPRIGHT * play / 2), HIGHEST * cal.cartridge.overall_length));
  }

  // ------------------------------------------------------------------ patterns of holes
  // A pattern: rows of n holes, in line ("square") or each row half a hole's step aside, all as long ("equal") or every other one a hole shorter ("alternating"). last: what the last row holds. A room is {u, v}: its length along the rows and across them.
  // near: the pairs of holes that come nearest, [steps along, rows across]; span: how many steps a pattern is long
  const KINDS = ["square", "equal", "alternating"], PAIRS = { square: [[1, 0], [0, 1]], equal: [[1, 0], [.5, 1], [0, 2]], alternating: [[1, 0], [.5, 1], [0, 2]] };
  const long = (k, row) => k.kind === "alternating" && row % 2 ? k.n - 1 : k.n, aside = (k, row) => k.kind === "equal" ? row % 2 ? .25 : -.25 : 0;
  const spanOf = (kind, n) => kind === "equal" ? n - .5 : n - 1;
  const capacity = (kind, n, rows) => n * rows - (kind === "alternating" ? rows >> 1 : 0);
  const fromStep = x => x - Math.round(x), start = (k, row) => aside(k, row) - (long(k, row) - 1) / 2;
  const full = (kind, n, rows) => pattern(kind, n, rows, long({ kind, n }, rows - 1));
  const leastRows = kind => kind === "square" ? 1 : 2, leastLong = kind => kind === "alternating" ? 2 : 1;      // one row is "square", and a row of one has none that is shorter
  function pattern(kind, n, rows, last, centred = true) {
    const k = { kind, n, rows, last, span: spanOf(kind, n) }, whole = last === long(k, rows - 1), regular = whole || !centred ? rows : rows - 1;
    k.near = PAIRS[kind].filter(([i, j]) => j < regular && (i < 1 || n > 1));
    k.lastAt = whole ? aside(k, rows - 1) : centred ? 0 : fromStep(start(k, rows - 1) + (last - 1) / 2);      // the middle of the last row, in steps from the block's: with places left over it is the block's, or as near as the stagger lets it
    if (regular < rows) for (const j of [1, 2]) if (j < rows) k.near.push([Math.abs(fromStep(-(last - 1) / 2 - start(k, rows - 1 - j))), j]);
    return k;
  }
  // The patterns that hold so many with fewer places left over than the last row has
  function* holding(count, most, centred) {            // most: {n, rows}
    for (const kind of KINDS) {
      for (let rows = leastRows(kind); rows <= Math.min(count, most.rows); rows++) {
        const short = kind === "alternating" ? rows >> 1 : 0;
        for (let n = Math.max(leastLong(kind), Math.ceil((count + short) / rows)); n <= most.n; n++) {
          const last = long({ kind, n }, rows - 1) - (capacity(kind, n, rows) - count);
          if (last < 1) break;
          if (kind === "equal" && rows === 2 && last < n) continue;      // two unequal rows are "alternating": of "equal" ones the first would be off the middle
          yield pattern(kind, n, rows, last, centred);
          if (rows === 1) break;
        }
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
  // The least length of a room, its other side being far, that holds so many in one pattern: [holes or more] -> mm, for all that long allows
  function shortest(far, long, hole) {
    const least = [], reach = 4 * (hole.v + hole.apart), [endU, endV] = [hole.u, hole.v].map(x => 2 * (x + hole.edge - HAIR / 4));
    const keep = (holds, size) => { if (!(size >= least[holds])) least[holds] = size; };
    const room = good => good(0) ? 0 : good(reach) ? smallest(good, 0, reach) : Infinity, top = atMost(hole, { u: far, v: far });
    const clear = (k, p, s) => k.near.every(([i, j]) => hole.gap(i * p, j * s) >= hole.apart - HAIR / 4);
    for (const kind of KINDS) {
      for (let rows = leastRows(kind); rows <= (far < endV ? 0 : top.rows); rows++) {      // rows along the length: how near each other the holes of one may be
        const s = rise({ rows }, hole, { v: far }, hole.edge - HAIR / 4);
        for (let n = leastLong(kind), p; ; n++) {
          if (n < 3) { const k = full(kind, n, rows); p = room(p => clear(k, p, s)); }      // from two on it is always the same
          const size = endU + spanOf(kind, n) * p; if (!(size <= long)) break;
          keep(capacity(kind, n, rows), size);
        }
      }
      for (let n = leastLong(kind); n <= top.n; n++) {      // rows across it: how near each other the rows may be
        const p = step(full(kind, n, 2), hole, { u: far }, hole.edge - HAIR / 4);
        for (let rows = leastRows(kind), s; ; rows++) {
          if (rows < 4) { const k = full(kind, n, rows); s = room(s => clear(k, p, s)); }
          const size = endV + (rows - 1) * s; if (!(size <= long)) break;
          keep(capacity(kind, n, rows), size);
        }
      }
    }
    for (let n = least.length - 2; n > 0; n--) if (!(least[n] <= least[n + 1])) least[n] = least[n + 1];
    return least;
  }
  // A room cut once, across or along: two blocks, each with a pattern of its own. The wall between them is both blocks' edge, so their rooms share over
  const over = hole => 2 * hole.edge - hole.apart, CUTS = [["w", "d"], ["d", "w"]];
  // How many a room holds: {one: in one pattern, two: in two blocks, or in one where that is as many}
  function mostIn(room, hole) {
    let one = 0, two = 0;
    for (const [side, other] of CUTS) {
      const least = shortest(room[other], room[side], hole); one = Math.max(one, least.length - 1);
      for (let a = 1, b = least.length - 1; a <= b; a++) {
        while (b >= a && least[a] + least[b] > room[side] + over(hole)) b--;
        if (b >= a) two = Math.max(two, a + b);
      }
    }
    return { one, two: Math.max(one, two) };
  }
  // The cut that leaves the most room over for so many: {side: the one that is cut, other, counts, sizes: of both blocks along it}, or null
  function cutFor(room, hole, count) {
    let best = null, spare = -HAIR / 10;
    for (const [side, other] of CUTS) {
      const least = shortest(room[other], room[side], hole);
      for (let a = Math.max(1, count - least.length + 1); a <= count / 2; a++) {
        const sizes = [least[a], least[count - a]], left = room[side] + over(hole) - sizes[0] - sizes[1];
        if (left > spare) { spare = left; best = { side, other, counts: [a, count - a], sizes: sizes.map(x => x + Math.max(left, HAIR / 10) * x / (sizes[0] + sizes[1])) }; }
      }
    }
    return best;
  }
  // The pattern for so many holes in a room with the thickest least wall, {k, way, r, more}: r is the room turned for it, more how much thicker that wall is than it has to be
  function thickest(room, hole, count, centred) {
    let best = null;
    for (const way of ["x", "y"]) {
      const r = turned(room, way);
      for (const k of holding(count, atMost(hole, r), centred)) {
        if (!fits(k, hole, r, best ? best.more + BETTER : 0)) continue;
        best = { k, way, r, more: largest(x => fits(k, hole, r, x), best ? best.more : 0, Math.min(r.u, r.v)) };
      }
    }
    return best;
  }
  // The steps of a pattern in its room: [along a row, from row to row]. Where there is more room along or across the rows than its thickest walls take, the wall to the edge there gets as thick as those between the holes
  function steps({ k, r, more }, hole) {
    const even = walls => hole.edge + largest(x => walls(hole.edge + x).every(wall => wall >= hole.apart + x - HAIR / 4), more, Math.max(r.u, r.v));
    const wall = (i, j, p, s) => p < 0 || s < 0 ? -1 : hole.gap(i * p, j * s), behind = k.near.filter(([, j]) => j), beside = k.near.filter(([i]) => i);
    let p = step(k, hole, r, hole.edge + more), s = 0;
    if (k.rows > 1) s = rise(k, hole, r, even(e => behind.map(([i, j]) => wall(i, j, p, rise(k, hole, r, e)))));
    if (k.span) p = step(k, hole, r, beside.length ? even(e => beside.map(([i, j]) => wall(i, j, step(k, hole, r, e), s))) : 0);
    return [p, s];
  }
  // So many holes in a room in one pattern: where they are, [[x, y]] from its front left corner, and along which side their rows go; or null. The places a pattern has too many are left off its last row, in the middle if any pattern can have it there
  function inOne(room, hole, count) {
    const best = thickest(room, hole, count, true) || thickest(room, hole, count, false); if (!best) return null;
    const { k, way, r } = best, [p, s] = steps(best, hole), places = [];
    for (let row = 0; row < k.rows; row++) {
      const end = row === k.rows - 1, n = end ? k.last : long(k, row), at = end ? k.lastAt : aside(k, row), v = r.v / 2 + (row - (k.rows - 1) / 2) * s;
      for (let i = 0; i < n; i++) {
        const u = r.u / 2 + (at + i - (n - 1) / 2) * p;
        places.push(way === "x" ? [u, v] : [v, u]);
      }
    }
    const between = Math.min(...k.near.map(([i, j]) => hole.gap(i * p, j * s))), ends = way === "x" ? [hole.u, hole.v] : [hole.v, hole.u], sides = [room.w, room.d];
    const edge = places.reduce((least, at) => Math.min(least, ...at.map((x, i) => Math.min(x, sides[i] - x) - ends[i])), Infinity);
    return { way, places, between, edge };            // between, edge: the least walls
  }
  // In two blocks, where one pattern doesn't hold so many: cut where the thinnest wall is the thickest
  function inTwo(room, hole, count) {
    const thicker = x => ({ ...hole, apart: hole.apart + x, edge: hole.edge + x }), cutAt = x => cutFor(room, thicker(x), count);
    const x = largest(cutAt, 0, WALL, 6), { side, other, counts, sizes } = cutAt(x), shared = over(thicker(x));
    const [a, b] = counts.map((n, i) => inOne({ [side]: sizes[i], [other]: room[other] }, hole, n)), from = sizes[0] - shared;
    const moved = b.places.map(([x, y]) => [...(side === "w" ? [x + from, y] : [x, y + from]), ...(hole.shape === "hex" && b.way !== a.way ? [b.way] : [])]);
    return { way: a.way, places: [...a.places, ...moved], between: Math.min(a.between, b.between, a.edge + b.edge - shared), edge: Math.min(a.edge, b.edge) };
  }
  const arrange = (...given) => inOne(...given) || inTwo(...given);
  // The bevels round the holes' mouths and along the block's upper edge: both take from the same wall, and leave THIN of it. A hexagon's corner goes further out than its side does
  const further = hole => hole.shape === "hex" ? 2 / Math.sqrt(3) : 1, down = x => Math.floor(x * 100 + HAIR) / 100;
  function bevels({ between, edge }, hole) {
    const lead = down(Math.min(EDGE.lead, (between - THIN) / 2 / further(hole), (edge - THIN) / 2 / further(hole)));
    return { lead, top: down(Math.min(EDGE.top, edge - THIN - lead * further(hole))) };
  }

  // What every kind's plan has. room: the holes' block in size; most: what fits it
  function planOf(kind, cal, { size, room: [x0, y0, x1, y1], hole, count, most, ...rest }) {
    const { way, places, ...walls } = arrange({ w: x1 - x0, d: y1 - y0 }, hole, count);
    return {
      kind, cal, count, most,
      holes: places.map(([x, y, ...way]) => [x0 + x, y0 + y, ...way]),
      hole: { shape: hole.shape, across: hole.across, ...(hole.shape === "hex" && { flats: way }) },
      ...bevels(walls, hole), size: size.map(x => round(x)), room: [x0, y0, x1, y1], ...rest,
    };
  }
  const tooFew = (most, multiple, thing) => `Only ${most} ${most === 1 ? "fits" : "fit"}, and you asked for multiples of ${multiple}. Use a multiple of ${most === 1 ? 1 : `${most} or less`}, or a larger ${thing}.`;
  const upTo = (most, count, thing) => most > count ? [`Up to ${most} would fit this ${thing}.`] : [];

  // ------------------------------------------------------------------ an insert. floor: under a round; deep: a hole over it; open: across the opening in the floor; corner: the outline's radius; bottom: the lower edge's bevel; notches: [[x0, y0, x1, y1]], two or none, down to notch; name: how deep it is cut
  // The least a hole is away from a rectangle, or a little less than that
  function away([x, y, flats], { shape, across, flats: usual }, [x0, y0, x1, y1]) {
    if (shape === "round") return Math.hypot(Math.max(x0 - x, 0, x - x1), Math.max(y0 - y, 0, y - y1)) - across / 2;
    const long = across / Math.sqrt(3), turn = (flats || usual) === "x" ? 0 : Math.PI / 2, [cx, cy] = [(x0 + x1) / 2 - x, (y0 + y1) / 2 - y], [w, d] = [(x1 - x0) / 2, (y1 - y0) / 2];
    const along = (a, reach) => Math.abs(cx * Math.cos(a) + cy * Math.sin(a)) - w * Math.abs(Math.cos(a)) - d * Math.abs(Math.sin(a)) - reach;
    return Math.max(along(turn + Math.PI / 2, long), ...[0, 1, 2].map(i => along(turn + i * Math.PI / 3, across / 2)));
  }
  // Two notches in opposite sides, the short ends if they can be there, each as near to the middle as the holes let it, in the middle half or an insert would tip as it is lifted; none that costs a round
  function notches({ holes, hole, lead, top, size: [w, d] }) {
    const [least, most] = NOTCH.deep, mouth = { ...hole, across: hole.across + 2 * lead };
    const clear = (p, [x0, y0, x1, y1]) => away(p, hole, [x0, y0, x1, y1]) >= WALL && away(p, mouth, [x0 - top, y0 - top, x1 + top, y1 + top]) >= THIN;      // its upper edge is bevelled too
    function pair(long, far, one, other) {             // one, other: (from, to, deep) => the rectangle. Across from each other, or as far from the middle the other way, as the holes of staggered rows are
      const end = Math.min(most, far / 4), middle = (long - NOTCH.wide) / 2, freeOf = (at, near) => (from, deep) => near.every(p => clear(p, at(from, from + NOTCH.wide, deep))); if (end < least || middle < NOTCH.corner) return null;
      const [free, free2] = [one, other].map(at => freeOf(at, holes.filter(p => !clear(p, at(0, long, end)))));
      for (let i = 0; i <= Math.min(middle - NOTCH.corner, long / 4); i++) for (const [a, b] of i ? [[i, i], [-i, -i], [i, -i], [-i, i]] : [[0, 0]]) {
        const good = deep => free(middle + a, deep) && free2(middle + b, deep); if (!good(least)) continue;
        const deep = down(largest(good, least, end)); return [one(middle + a, middle + a + NOTCH.wide, deep), other(middle + b, middle + b + NOTCH.wide, deep)];
      }
      return null;
    }
    const sides = [() => pair(w, d, (a, b, x) => [a, 0, b, x], (a, b, x) => [a, d - x, b, d]), () => pair(d, w, (a, b, x) => [0, a, x, b], (a, b, x) => [w - x, a, w, b])]; if (d < w) sides.reverse();
    return sides[0]() || sides[1]() || [];
  }
  // The block for the holes that leaves a strip free for two notches, along both short ends or else both long sides, and holds as many, in two blocks only if the whole one needs them; the whole insert where none does. As deep as it can be: the deeper, the thinner the walls
  function notchedRoom(w, d, hole, count, one) {      // one: how many one pattern holds
    for (const long of w <= d ? [false, true] : [true, false]) {      // long: the strips lie at x = 0 and w
      const [along, far] = long ? [d, w] : [w, d]; if (along < NOTCH.wide + 2 * NOTCH.corner) continue;
      const least = count <= one && shortest(along, far, hole)[count];
      const holds = far => least ? least <= far : mostIn({ w: along, d: far }, hole).two >= count;
      if (!holds(far - 2 * NOTCH.deep[0])) continue;
      for (let deep = Math.min(NOTCH.deep[1], Math.floor(far / 4)); deep >= NOTCH.deep[0]; deep--) {
        if (holds(far - 2 * deep)) return long ? [deep, 0, w - deep, d] : [0, deep, w, d - deep];
      }
    }
    return [0, 0, w, d];
  }
  function insert({ width, depth, multiple }, cal) {
    const hole = hexagon(cal), w = width - 2 * INSERT.play, d = depth - 2 * INSERT.play, { one, two: most } = mostIn({ w, d }, hole), count = Math.floor(most / multiple) * multiple;
    if (!most) { const sides = [hole.u, hole.v].map(x => Math.max(LIMITS.width[0], up(2 * (x + hole.edge + INSERT.play)))); if (width > depth) sides.reverse(); return { error: `Not one ${cal.name} fits: the box has to be at least ${sides.join(" × ")} mm.` }; }
    if (!count) return { error: tooFew(most, multiple, "box") };
    const deep = round(Math.min(INSERT.deep * cal.cartridge.overall_length, INSERT.deepest)), h = round(INSERT.floor + deep);
    const made = planOf("insert", cal, {
      size: [w, d, h], room: notchedRoom(w, d, hole, count, one), hole, count, most, floor: INSERT.floor, deep, open: round(Math.max(cal.cartridge.rim_diameter - INSERT.open.less, INSERT.open.least)),
      corner: INSERT.corner, bottom: EDGE.bottom, notch: NOTCH.floor, name: NAME, beds: [{ part: "insert", w: round(w), d: round(d), h }], says: upTo(most, count, "box") });
    return { ...made, notches: notches(made) };
  }

  // ------------------------------------------------------------------ a drawer in its frame
  // From the frame's front left corner below, the drawer shut, y from its front's face: see measures()
  const ACROSS = 2 * (FRAME.wall + FRAME.side), ALONG = FRONT.thick + FRAME.behind + FRAME.back, UNDER = FRAME.wall + FRAME.ledge;      // what of a frame's width and depth is not the drawer's body, and what is under it
  const leastBody = () => Math.max((STOP.block.long + STOP.bump.long + STOP.end + STOP.heel) / STOP.inside, (STOP.tongue.root + STOP.tongue.long - STOP.block.long) / (1 - STOP.inside));      // the third that stays inside holds the block, the bump and the rail's heel; the rest the tongue
  const leastFrame = (cal, hole) => [
    Math.max(2 * (hole.u + hole.edge) + ACROSS, GROOVE.wide + 2 * FRAME.wall), Math.max(2 * (hole.v + hole.edge), leastBody()) + ALONG,
    Math.max(UNDER + FRAME.floor + cal.cartridge.overall_length + FRAME.over + FRAME.wall, GROOVE.wide + 2 * FRAME.wall)].map(x => Math.max(LIMITS.width[0], up(x)));
  const roomIn = ([w, d]) => ({ w: w - ACROSS, d: d - ALONG });
  function measures(size) {
    const [w, d, h] = size, body = roomIn(size);
    const way = Math.floor(body.d * (1 - STOP.inside) * 100) / 100, slope = Math.tan(STOP.lean * Math.PI / 180), meet = RAIL.wide + STOP.bump.out + STOP.block.out - FRAME.side, bump = FRONT.thick + way + STOP.block.long - meet * slope, long = Math.min(CLIP.long, round(d - FRONT.thick - GROOVE.end - GROOVE.behind)), mouth = GROOVE.wide - 2 * GROOVE.deep, clip = GROOVE.deep - CLIP.play;
    return {
      wall: FRAME.wall, ledge: FRAME.ledge, back: FRAME.back, floor: FRAME.floor, body: [round(body.w), round(body.d)],      // the drawer's body without its rails: it begins behind the front, y = front.thick, and stands at z = wall + ledge
      front: { thick: FRONT.thick, x: FRONT.play, z: UNDER, w: round(w - 2 * FRONT.play), h: round(h - FRONT.play - UNDER), hood: FRONT.hood, lip: FRONT.lip, top: round(Math.min(h - FRONT.play - UNDER, FRONT.highest)) },      // it begins at the drawer's underside, or the drawer couldn't lie on the bed: under it the frame's lower edge shows. top: of its hood, over the drawer's underside
      rail: { ...RAIL },
      stop: { way, back: round(up((meet + RAIL.play) * slope, .1)), lean: STOP.lean, inside: round(body.d - way), block: { ...STOP.block, y: FRONT.thick }, bump: { ...STOP.bump, y: round(bump, 4) }, tongue: { thick: STOP.tongue.thick, slant: STOP.tongue.slant, y: round(bump - STOP.tongue.long, 4), long: round(STOP.tongue.long + STOP.bump.long) }, end: STOP.end },      // way: so far it comes out; back: so far it is pushed in again before the tongues go in, for the faces hook into each other. Each y: where it begins, with the drawer shut; the bump's tip and the block's reach furthest to each other. The tongue's root is in front, its bump at its loose end
      groove: { wide: GROOVE.wide, deep: GROOVE.deep, long: round(long + GROOVE.end), mouth: round(mouth) },      // in the middle of each outside face, long from the frame's front: the clip goes in there, and the shut front keeps it in; mouth: how wide it is at the face
      clip: { long, high: round(2 * clip), wide: round(mouth + 2 * clip - 2 * Math.SQRT2 * CLIP.play), waist: round(mouth - 2 * Math.SQRT2 * CLIP.play) },
    };
  }
  function drawerBeds(size) {
    const [w, d, h] = size, { front, clip, body } = measures(size);
    return [{ part: "drawer", w: front.w, d: round(FRONT.hood + FRONT.thick + body[1]), h: front.h }, { part: "frame", w: round(w), d: round(h), h: round(d - FRONT.thick) }, { part: "clip", w: clip.wide, d: clip.long, h: clip.high }];
  }
  // The frame for so many: the smallest from above, and of those within 5 % of that the squarest. Holes as near as they may be: a staggered pattern pulled longer and flatter is never smaller than both ends of it, and the other end is a pattern too
  // One pattern only: two blocks would take a few per cent less, mostly in a longer frame, and the search up to 300 ms
  function frameFor(count, cal, hole) {
    const pitch = 2 * hole.u + hole.apart, least = leastFrame(cal, hole), [widest, deepest] = [LIMITS.width[1], LIMITS.depth[1]], most = { n: Math.ceil(widest / pitch), rows: Math.ceil(2 * widest / pitch) }, known = new Map(), found = [];
    const behind = i => {                              // how far a row has to be behind another for holes i steps aside
      if (!known.has(i)) known.set(i, hole.gap(i * pitch, 0) >= hole.apart ? 0 : smallest(dv => hole.gap(i * pitch, dv) >= hole.apart, 0, 2 * pitch));
      return known.get(i);
    };
    for (const k of holding(count, most, true)) {
      const s = Math.max(0, ...k.near.filter(([, j]) => j).map(([i, j]) => behind(i) / j)), along = k.span * pitch + 2 * (hole.u + hole.edge), deep = (k.rows - 1) * s + 2 * (hole.v + hole.edge);
      for (const [x, y] of [[along, deep], [deep, along]]) {
        const w = Math.max(least[0], up(x + ACROSS)), d = Math.max(least[1], up(y + ALONG));
        if (w <= widest && d <= deepest) found.push({ size: [w, d, least[2]], area: w * d, long: Math.max(w, d) / Math.min(w, d), padded: y + ALONG < least[1] - 1 });
      }
    }
    if (!found.length) return null;
    const area = found.reduce((a, f) => Math.min(a, f.area), Infinity), near = found.filter(f => f.area <= area * 1.05);
    return near.reduce((a, f) => f.long < a.long - HAIR || f.long < a.long + HAIR && f.area < a.area ? f : a);
  }
  const weight = g => g < 1000 ? `${Math.round(g)} g` : `${(g / 1000).toFixed(1)} kg`;
  // input.follows: its size is another caliber's (match()), so it holds what fits where not even one multiple does
  function drawer(input, cal) {
    const hole = circle(cal), { multiple } = input, says = []; let size, count, most;
    if (input.by === "count") {
      count = Math.ceil(input.count / multiple) * multiple; if (count > LIMITS.count[1]) return { error: `${input.count} by multiples of ${multiple} would be ${count} rounds; ${LIMITS.count[1]} is the most.` };
      const frame = frameFor(count, cal, hole);
      if (!frame) return { error: `${count} are more than a frame of ${LIMITS.width[1]} × ${LIMITS.depth[1]} mm holds.` };
      size = frame.size; most = mostIn(roomIn(size), hole).two;
      if (count !== input.count) says.push(`${input.count} isn’t a multiple of ${multiple}, so this drawer holds ${count}.`);
      if (frame.padded) says.push("It can’t be less deep: its rails, stop and clips need the room.");
    } else {
      size = [input.width, input.depth, input.height]; const least = leastFrame(cal, hole), short = ["wide", "deep", "high"].map((side, i) => size[i] < least[i] - HAIR ? `${least[i]} mm ${side}` : "").filter(Boolean);
      if (short.length) return { error: `${cal.name} needs a frame at least ${short.join(", ").replace(/, ([^,]*)$/, " and $1")}.` };
      most = mostIn(roomIn(size), hole).two; count = Math.floor(most / multiple) * multiple;
      if (!count && !input.follows) return { error: tooFew(most, multiple, "frame") };
      if (count) says.push(...upTo(most, count, "frame"));
      else { count = most; says.push(`Only ${most} ${most === 1 ? "fits" : "fit"} at this size, not ${multiple}, so it holds ${most}.`); }
    }
    const notes = [`The hood stands out ${FRONT.hood} mm more.`, `${count} ${count === 1 ? "round weighs" : "rounds weigh"} about ${weight(count * cal.round_g)}. No load was tested.`], warns = ["Hold the frame while the drawer is out: a single one tips."];
    const [w, d] = size;
    if (w <= NARROW) notes.push("The drawer is narrow: print it with a brim of 5 mm.");
    return planOf("drawer", cal, { size, room: [FRAME.wall + FRAME.side, FRONT.thick, w - FRAME.wall - FRAME.side, d - FRAME.behind - FRAME.back], hole, count, most, block: blockOver(FRAME.floor, cal), name: NAME, ...measures(size), beds: drawerBeds(size), says, notes, warns });      // block: how high the holes' block is, over the drawer's underside; name: how deep it is cut, in the front
  }

  // ------------------------------------------------------------------ a pocket holder: a box with a neck, and a cap over it
  const tidy = (x, skin) => up(x + 2 * skin, .1) - 2 * skin;
  // For what only two blocks hold: as flat as it gets and POCKET.deeper more, then as short, then as flat as that leaves it
  function pocketOfTwo(count, hole, inner, skin) {
    const holds = (w, d) => mostIn({ w, d }, hole).two >= count, flattest = w => tidy(smallest(d => holds(w, d), 0, inner.d, 16), skin);
    const deep = Math.min(inner.d, flattest(inner.w) + POCKET.deeper), w = Math.min(inner.w, tidy(smallest(w => holds(w, deep), 0, inner.w, 16), skin));
    return { w, d: Math.min(deep, flattest(w)) };
  }
  // The room of a pocket holder for so many, {w, d}: of those hardly deeper than the flattest one, which has all the length there is, the smallest from above; skin: what is around it
  function pocketRoom(count, hole, inner, skin, centred) {
    const area = ({ w, d }) => (w + 2 * skin) * (d + 2 * skin), all = [];
    for (const way of ["x", "y"]) {
      for (const k of holding(count, atMost(hole, turned(inner, way)), centred)) {
        const good = (w, d) => fits(k, hole, turned({ w, d }, way));
        if (good(inner.w, inner.d)) all.push({ good, depth: w => tidy(smallest(x => good(w, x), 0, inner.d), skin), width: d => tidy(smallest(x => good(x, d), 0, inner.w), skin) });
      }
    }
    const deepest = Math.min(inner.d, Math.min(...all.map(k => k.depth(inner.w))) + POCKET.deeper); let best = null;
    for (const { good, depth, width } of all) {
      if (!good(inner.w, deepest)) continue;
      for (const w of [width(deepest), inner.w]) {     // as short as it gets, or as flat: what is between them is never smaller than both
        const d = depth(w), size = { w: width(d), d };
        if (!best || area(size) < area(best) - HAIR) best = size;
      }
    }
    return best;
  }
  function pocket({ count }, cal) {
    const hole = circle(cal), skin = POCKET.wall + POCKET.play, inner = { w: POCKET.w - 2 * skin, d: POCKET.d - 2 * skin }, { two: most } = mostIn(inner, hole);
    if (count > most) return { error: `${most} is the most ${cal.name} that still fits a pocket.` };
    const best = pocketRoom(count, hole, inner, skin, true) || pocketRoom(count, hole, inner, skin, false) || pocketOfTwo(count, hole, inner, skin);
    const w = best.w + 2 * skin, d = best.d + 2 * skin, h = round(2 * POCKET.floor + cal.cartridge.overall_length + POCKET.over), block = blockOver(POCKET.floor, cal), shoulder = round(block - Math.min(POCKET.overlap, block / 2)), corner = round(hole.u + hole.edge), [part, least, longest] = POCKET.long, long = round(Math.min(longest, Math.max(least, part * (w - 2 * skin))));
    const lies = high => ({ w: round(w), d: round(d), h: round(high) });
    return planOf("pocket", cal, { size: [w, d, h], room: [skin, skin, w - skin, d - skin], hole, count, most, wall: POCKET.wall, play: POCKET.play, floor: POCKET.floor, block, shoulder, corner, edge: POCKET.edge, mouth: POCKET.mouth, name: round(Math.min(NAME, POCKET.floor - THIN)),      // the roof is as thick as the floor; edge: the bevel of the box's lower and the cap's upper edge; name: how deep it is cut, in the roof; block: how high the box is with its neck, which is the room's outline; shoulder: where the neck begins and the cap rests; corner: the neck's radius, its wall is as thick there
      hold: { z: round((shoulder + block) / 2), bump: { out: POCKET.bump, long }, groove: { deep: POCKET.groove, long: round(long + 2 * POCKET.free) } },      // z: the middle of a bump, and of the groove with the cap on
      beds: [{ part: "box", ...lies(block) }, { part: "cap", ...lies(h - shoulder) }], says: [] });
  }

  // ------------------------------------------------------------------ the plan, and the printer's bed
  // With data, the product's custom.json, a plan is for our current model: its kind stands in kinds, where fit-tray.js and the files like it put their own: (input, cal, data) => the plan, with from: "today". Without it the plan is for the simple shapes above
  const kinds = {}, plan = (kind, input, cal, data) => data ? kinds[kind](input, cal, data) : ({ insert, drawer, pocket })[kind](input, cal);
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
  // Until one is set nobody leads, and there is no size to follow
  // As text, the leader first: 9mm-luger:108x175x90,50;45-acp:30,10: a frame's size or a count, then the multiple. Nothing before the first ";": nobody leads
  // With data, the slider's custom.json, they are our own sliders. Then front, foam and silica are one choice for all of them, apart from their sizes and from the text, and a size that can't be made with it stays as it was typed, for the plan to say why. A leader of such a size leads nobody: until the choice lets it again, or until another is changed and leads in its place
  function match(calibers, data) {
    const cals = new Map(calibers.map(c => [c.id, c])), own = new Map(), chosen = { front: "knob", foam: true, silica: true }; let first = null, shared = null;      // first: {id, input}, the one that leads if it can be made; shared: its size then, as the others' input
    const planned = (id, input) => plan("drawer", data ? { ...input, ...chosen } : input, cals.get(id), data);
    function share() { const to = first?.input, size = to && (data || to.by === "count" ? planned(first.id, to).size : [to.width, to.depth, to.height]); if (!size) { shared = null; return; } const [width, depth, height] = size; shared = { by: "size", width, depth, height, multiple: to.multiple, follows: true }; }
    function set(id, { follows, front, foam, silica, ...to }) {      // to: what can be made. It is its own from now on, also if it comes from of(), or it leads if nobody does
      if (shared && id !== first.id) { own.set(id, to); return; }
      if (first && first.id !== id) own.set(first.id, first.input); own.delete(id); first = { id, input: to }; share();
    }
    function of(id) {                                  // {input, own, leader, says}, and of one that follows clips: whether its frame is as high as the leader's, so that they clip side by side; input is null as long as there is no size to follow
      const leader = shared && first.id; if (first && id === first.id) return { input: first.input, own: false, leader, says: "" };
      if (own.has(id)) return { input: own.get(id), own: true, leader, says: "Its own size." };
      if (!shared) return { input: null, own: false, leader, says: "" };
      const cal = cals.get(id), lead = `your ${cals.get(leader).name} drawer`, follower = { input: shared, own: false, leader }, none = { ...follower, clips: false }, taller = (high, clips) => ({ ...none, input: { ...shared, height: high }, says: `As wide and deep as ${lead}, but ${high} mm high, for the longer round: it stacks on the others, ${clips}.` });
      if (data) {
        const high = kinds.drawer.high(cal, data, shared.height), to = { ...shared, height: high }; if (planned(id, to).error) return { ...none, input: to, says: `It can’t have the size of ${lead}.` };
        if (high > shared.height) return taller(high, "and clips beside them where the bottoms are level");
      } else {
        const [wide, deep, high] = leastFrame(cal, circle(cal)); if (wide > shared.width || deep > shared.depth) return { ...none, says: `The size of ${lead} is too small for it.` };
        if (high > shared.height) return taller(high, "but doesn’t clip beside them");
      }
      return { ...follower, clips: true, says: `Same size as ${lead}: they stack.` };
    }
    function choice(to) {                              // gives {front, foam, silica}; with some of them, or a front alone, it is theirs from now on
      if (to) { Object.assign(chosen, typeof to === "string" ? { front: to } : to); share(); } return { ...chosen };
    }
    const line = (id, { by, width, depth, height, count, multiple }) => `${id}:${by === "count" ? count : [width, depth, height].join("x")},${multiple}`;
    const text = () => first || own.size ? [first ? line(first.id, first.input) : "", ...[...own].map(([id, to]) => line(id, to))].join(";") : "";
    function entryOf(entry) {                          // {id, input}, or null where it can't be read, or without data can't be made
      const [, id, sizes, multiple] = /^(.+):([^:,]+),([^:,]+)$/.exec(entry) || [], [width, depth, height, more] = (sizes || "").split("x"), by = depth === undefined ? "count" : "size";
      if (!cals.has(id) || more !== undefined) return null;
      const { input } = read("drawer", { by, width, depth, height, count: width, multiple });
      return input && (data || !planned(id, input).error) ? { id, input } : null;
    }
    function load(string) {                            // in place of what there was; gives what of it can't be used. If that is the first, nobody leads: the others' sizes are their own and no one else's
      first = null; own.clear();
      const left = String(string).split(";").filter((entry, i) => {
        const one = entryOf(entry); if (!one || first?.id === one.id || own.has(one.id)) return entry !== "";
        if (i) own.set(one.id, one.input); else first = one; return false;
      });
      share(); return left;
    }
    return { set, of, follow: id => { if (shared) own.delete(id); }, text, load, choice };      // follow: with nobody to match, it keeps its size
  }

  return { read, plan, bed, match, kinds, sums: { HAIR, up, round, largest, smallest, tooFew, upTo } };      // sums: what the files of the kinds share
})();
if (typeof module !== "undefined") module.exports = Fit;
