"use strict";
// The sums of Custom size for our stackable tray: any box, with the numbers of its generator (custom.json of the cartridge inserts, written by their generator/custom.py: its sizes and, by caliber, what differs). It adds itself to Fit.kinds (fit.js).
// Input: {width, depth: the box inside, multiple, foam, silica}. Plan, beside what every plan has: a tray is as deep as the box's long side, whichever way that was typed, and only where it doesn't fit like that as deep as the short one; turned: it has to be turned a quarter to go in. All the rest is the tray's own, x across it, y from its front end
//   size: [w, d, h], without the pins; blocks: the holes before the band and behind it; band: how deep the band between them is that no hole comes near
//   supports: [[x, x]], the pins of each pair of columns, once at each end, pinsAt from it, and with middle across the band too; cassettes: where the middle of each is; end: where the pads may begin
//   deck: "standard", or under foam "light" (nothing but a floor and posts, [[x, y, r]]) or "full"; pads: [[x0, y0, x1, y1]], the rectangles they lie in
// Nothing of it has been printed in any other size than today's, and that one's fits are untested too
(Fit => {
  const { HAIR, up, round, tooFew, upTo } = Fit.sums, ROOT3 = Math.sqrt(3), sum = (a, b) => a + b;

  // ------------------------------------------------------------------ how near two outlines come
  const hexagon = (x, y, across) => [0, 1, 2, 3, 4, 5].map(k => { const a = Math.PI / 6 + k * Math.PI / 3, r = across / ROOT3; return [x + r * Math.cos(a), y + r * Math.sin(a)]; });      // two of its flats face x
  function toLine([x, y], [a, b], [c, d]) { const u = c - a, v = d - b, t = Math.max(0, Math.min(1, ((x - a) * u + (y - b) * v) / (u * u + v * v))); return Math.hypot(x - a - t * u, y - b - t * v); }
  function gap(A, B) { let least = Infinity; for (const [P, Q] of [[A, B], [B, A]]) for (const p of P) for (let i = 0; i < Q.length; i++) least = Math.min(least, toLine(p, Q[i], Q[(i + 1) % Q.length])); return least; }      // of two that are apart
  function meet(A, B) {                                // whether two convex outlines lie in each other by more than a hair
    for (const P of [A, B]) for (let i = 0; i < P.length; i++) {
      const [a, b] = P[i], [c, d] = P[(i + 1) % P.length], along = Q => Q.map(([x, y]) => x * (d - b) + y * (a - c)), p = along(A), q = along(B);
      if (Math.max(...p) <= Math.min(...q) + HAIR || Math.max(...q) <= Math.min(...p) + HAIR) return false;
    }
    return true;
  }
  const moved = (outline, x, y) => outline.map(p => [p[0] + x, p[1] + y]);
  function least(good, lo, hi, halvings = 40) { for (let i = 0; i < halvings; i++) { const m = (lo + hi) / 2; if (good(m)) hi = m; else lo = m; } return hi; }      // the first of lo to hi that is good; hi is

  // ------------------------------------------------------------------ the holes: as generator/layout.py puts them, for any width and depth
  // Rows across the tray in two blocks, the band between them. A row has n holes or, every other one, n - 1 ("short" or "long": which of them lies at the band), or all have n and lie a quarter of a step to either side by turns ("shift")
  // A block is measured from the tray's middle: y = 0 is the band's
  function layout(w, d, own, sizes, silica, one) {     // one: only how deep a tray so wide has to be to hold one row a block; d is then any that is deep enough
    const { hole, zone } = own, { rows: { wall, ease, spread, end }, body: { flute, notch }, pocket, keep, band } = sizes, tip = hole / ROOT3, wide = w / 2 - flute.deep - wall - ease;      // wide: from the middle, so far a hole may reach
    const beside = silica ? pocket.wide / 2 + pocket.play + keep : band.high / 2 + wall, slope = (notch.mouth - notch.foot) / notch.deep, out = 9;
    const side = -w / 2, mouth = [[side - out, notch.mouth + out * slope], [side, notch.mouth], [side + notch.deep, notch.foot], [side + notch.deep, 0], [side - out, 0]];      // the left notch's upper half
    const corner = moved(hexagon(0, 0, zone.af + 2 * zone.chamfer), side + zone.x, zone.y - d / 2);
    const known = [new Map(), new Map()], once = (map, x, sum) => { const k = Math.round(Math.abs(x) * 1e4); if (!map.has(k)) map.set(k, sum(-Math.abs(x))); return map.get(k); };      // the left half is as the right one
    const from = x => once(known[0], x, x => Math.max(beside + tip, x - hole / 2 - wall > side + notch.deep ? 0 : least(y => { const h = hexagon(x, y, hole); return !meet(h, mouth) && gap(h, mouth) >= wall; }, 0, 40, 20)));      // how near the middle a hole at x may be
    const to = x => once(known[1], x, x => { let y = d / 2 - end - tip; const h = hexagon(x, 0, hole + 2 * wall); while (y > 0 && meet(moved(h, 0, -y), corner)) y -= .05; return y; });      // and how near the end
    const between = (px, s) => Math.min(px - hole, gap(hexagon(0, 0, hole), hexagon(px / 2, s, hole)), 2 * s - 2 * tip);      // the least wall between holes px apart in rows s apart

    const found = []; let shallow = Infinity;
    for (let n = 1; n * (hole + wall) <= w + hole; n++) for (const kind of ["short", "long", "shift"]) {
      if (kind === "short" && n < 2) continue;
      const half = kind === "shift" ? (n - 1) / 2 + .25 : (n - 1) / 2, steps = [Math.min(half ? (wide - hole / 2) / half : wide >= hole / 2 ? Infinity : 0, hole + own.wall)];      // a row's step: as wide as the tray lets it, or as leaves its shorter rows beside the notches
      if (kind !== "shift" && n > 2) { const px = (w / 2 - notch.deep - wall - ease - hole / 2) / ((n - 2) / 2); if (px - hole >= wall && px < steps[0]) steps.unshift(px); }
      for (const px of steps) {
        if (px - hole < wall - HAIR) continue;
        const less = Math.max(half - .5, 0), ends = (kind === "shift" ? [half, half] : kind === "long" ? [half, less] : [less, half]).map(x => x * px), counts = kind === "shift" ? [n, n] : kind === "long" ? [n, n - 1] : [n - 1, n];      // of the first row, the second, the third as the first ...
        const tight = least(s => between(px, s) >= wall, .5 * px, 3 * px), first = s => Math.max(from(ends[0]), from(ends[1]) - s);
        const fits = (rows, s) => { const y = first(s), last = y + (rows - 1) * s; return last <= to(ends[(rows - 1) % 2]) + HAIR && (rows < 2 || last - s <= to(ends[rows % 2]) + HAIR) ? y : 0; };      // where so many rows, s apart, begin; 0: they don't fit
        if (one) { shallow = Math.min(shallow, 2 * (first(tight) + d / 2 - to(ends[0]))); continue; }
        let most = 0; while (fits(most + 1, tight)) most++;
        if (most) found.push({ n, kind, px, tight, counts, most, fits, holds: rows => Math.floor(rows / 2) * (counts[0] + counts[1]) + rows % 2 * counts[0] });
      }
    }
    if (one) return shallow;
    const most = found.reduce((a, f) => Math.max(a, 2 * f.holds(f.most)), 0);
    // So many: the fewest places left over, then equal blocks, rows that alternate, the thickest wall, the most holes in a row
    function places(count) {
      let best = null; const better = rank => { const i = rank.findIndex((v, i) => v !== best.rank[i]); return i >= 0 && rank[i] > best.rank[i]; };
      for (const f of found) {
        let rows = 1; while (rows <= f.most && 2 * f.holds(rows) < count) rows++;
        if (rows > f.most) continue;
        for (const both of rows > 1 ? [[rows, rows], [rows, rows - 1]] : [[rows, rows]]) {
          const holds = both.map(f.holds).reduce(sum); if (holds < count) continue;
          const s = rows < 2 ? f.tight : -least(v => f.fits(rows, -v), -f.tight * spread, -f.tight, 24), rank = [count - holds, both[0] === both[1] ? 1 : 0, f.kind === "shift" ? 0 : 1, round(Math.min(between(f.px, s), own.wall)), f.n];      // the rows spread over their block
          if (!best || better(rank)) best = { rank, f, both, s, over: holds - count };
        }
      }
      const { f, both, s, over } = best, y0 = f.fits(both[0], s) || f.fits(both[0], f.tight), length = (both[0] - 1) * s, all = [];
      both.forEach((rows, back) => {                   // the block behind is the one in front turned round; with a row fewer it spreads them over the same length
        const step = rows > 1 ? Math.min(length / (rows - 1), f.tight * spread) : s;
        for (let j = 0; j < rows; j++) for (let i = 0, n = f.counts[j % 2]; i < n; i++) {
          const x = (i - (n - 1) / 2) * f.px + (f.kind === "shift" ? ((rows - 1 - j) % 2 ? .25 : -.25) * f.px : 0), y = y0 + j * step;
          all.push({ back, row: j, x, at: back ? [w / 2 - x, d / 2 + y] : [w / 2 + x, d / 2 - y] });
        }
      });
      // What is over the count is left out beside the band, at the rows' ends, by turns in front and behind, so that both blocks stay alike
      const gone = new Set([...all].sort((a, b) => a.row - b.row || Math.abs(b.x) - Math.abs(a.x) || a.x - b.x || a.back - b.back).slice(0, over));
      return [0, 1].map(back => all.filter(h => h.back === back && !gone.has(h)).map(h => h.at));
    }
    return { most, places };
  }

  // ------------------------------------------------------------------ posts under a light deck's pads, as pad_posts() in generator/foam.py: in the widest gaps between three rounds, the outermost first, or a pad's edge would hang
  function posts(holes, [w, d], pads, rim, { body: { notch }, foam: { rim: skin, post } }) {
    const byX = [...holes].sort((a, b) => a[0] - b[0] || a[1] - b[1]), far = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]), pairs = function* (reach) { for (let i = 0; i < byX.length; i++) for (let j = i + 1; j < byX.length && byX[j][0] - byX[i][0] <= reach(); j++) yield [i, j, far(byX[i], byX[j])]; };
    let close = Infinity; for (const [, , long] of pairs(() => close)) close = Math.min(close, long);
    const near = byX.map(() => new Set()), reach = close * post.near; for (const [i, j, long] of pairs(() => reach)) if (long <= reach) near[i].add(j);
    const middle = [0, 1].map(k => holes.reduce((a, p) => a + p[k], 0) / holes.length), spots = [];
    near.forEach((of, i) => { for (const j of of) for (const k of near[j]) if (of.has(k)) spots.push([0, 1].map(v => (byX[i][v] + byX[j][v] + byX[k][v]) / 3)); });
    const left = [[0, d / 2 - notch.mouth], [notch.deep, d / 2 - notch.foot], [notch.deep, d / 2 + notch.foot], [0, d / 2 + notch.mouth]], toNotch = ([x, y]) => Math.min(...left.map((p, i) => toLine([Math.min(x, w - x), y], p, left[(i + 1) % 4])));
    const [thin, thick] = post.r, out = [], outermost = spots.map(p => [round(far(p, middle), 6), p]).sort(([a, p], [b, q]) => b - a || p[1] - q[1] || p[0] - q[0]);
    for (const [, p] of outermost) {
      if (out.some(q => far(p, q) < post.apart)) continue;
      const r = Math.min(thick, holes.reduce((a, q) => Math.min(a, far(p, q)), Infinity) - rim / 2 - post.free), free = r + post.edge; if (r < thin) continue;
      if (pads.some(([x0, y0, x1, y1]) => p[0] - free >= x0 && p[0] + free <= x1 && p[1] - free >= y0 && p[1] + free <= y1) && toNotch(p) >= free + skin) out.push([...p, r]);
    }
    return out;
  }

  // ------------------------------------------------------------------ the plan
  function tray({ width, depth, multiple, foam = true, silica = true }, cal, { sizes, calibers }) {
    const own = calibers[cal.id], { box, body, pocket, stand, foam: pad } = sizes, [short, long] = width > depth ? [depth, width] : [width, depth], sides = width > depth ? ["deep", "wide"] : ["wide", "deep"];      // of the box as it was typed
    const narrow = silica => up((silica ? sizes.narrow : own.narrow) + 2 * box.play, box.step), deep = (w, silica) => { const d = w < narrow(silica) ? Infinity : up(layout(w - 2 * box.play, box.most, own, sizes, silica, true) + 2 * box.play, box.step); return d > box.most ? Infinity : d; };      // how deep a box has to be that is w wide, as the tray lies
    if (long > box.most) return { error: `A box can be at most ${box.most} mm a side.` };
    const fits = deep(short, silica) <= long; if (!fits && deep(long, silica) > short) return { error: small() };
    const [w, d] = (fits ? [short, long] : [long, short]).map(x => x - 2 * box.play), turned = fits ? width > depth : width < depth, { most, places } = layout(w, d, own, sizes, silica), count = Math.floor(most / multiple) * multiple;
    if (!count) return { error: tooFew(most, multiple, "box") };

    // What to say of a box that is too small: the side that has to grow least, and to how much. The other one stays: the tray is as deep as that and as wide as it has to be, or as wide as that and as deep as it has to be
    function small() {
      const enough = (other, silica) => { const wide = deep(narrow(silica), silica) <= other ? narrow(silica) : Infinity, far = deep(other, silica); return { mm: Math.min(wide, far), wide: wide <= far }; };
      const grow = [[short, long, sides[0], true], [long, short, sides[1], false]].map(([now, other, side, first]) => ({ ...enough(other, silica), now, other, side, first })).filter(g => g.mm < Infinity).sort((a, b) => a.mm - a.now - b.mm + b.now || (a.wide === a.first ? 0 : 1) - (b.wide === b.first ? 0 : 1))[0];
      if (!grow && deep(box.most, silica) === Infinity) return `${cal.name} fits no box up to ${box.most} mm a side.`;
      const { mm, side, other, wide } = grow || { mm: narrow(silica), wide: true, ...(silica && long < narrow(silica) ? { side: sides[1], other: short } : { side: sides[0], other: long }) };      // neither side alone is enough: first this one
      const then = grow ? "" : `, and at that ${side === "wide" ? "width" : "depth"} ${deep(mm, silica)} ${side === "wide" ? "deep" : "wide"}`;      // both at once
      if (silica) { const bare = enough(other, false).mm; return `With the silica cassette the box has to be at least ${mm} mm ${side}${then}.${bare < mm ? ` Without it, ${bare}${then && ` ${side}`}.` : ""}`; }
      return wide ? `The box has to be at least ${mm} mm ${side}${then}.` : `${cal.name} needs a box at least ${mm} mm ${side}${then}.`;
    }

    const today = own.today && count === own.today.count && [w, d].every((x, i) => Math.abs(x - sizes.today[i]) < HAIR) ? own.today : null, blocks = today ? [0, 1].map(back => today.holes.filter(([, y]) => y > d / 2 === !!back)) : places(count), holes = blocks.flat();
    const end = today ? today.end : round(Math.min(holes.reduce((a, [, y]) => Math.min(a, y), Infinity) - own.hole / ROOT3 - stand.free, stand.end)), pinsAt = (stand.start + end) / 2;
    // The columns stand clear of the corner zones, in the middle of the blocks at each of a cassette's ends; one pair stretches, and where there are more each is today's. Cassettes share the width, clear of the notches
    const { zone } = own, inner = Math.max(stand.side, zone.x + zone.af / ROOT3 + zone.chamfer + stand.zone) + sizes.cassette.block / 2, sets = w < box.sets ? 1 : Math.max(2, Math.floor(w / box.sets)), apart = (sets === 1 ? w : sizes.today[0]) - 2 * inner;
    const supports = Array.from({ length: sets }, (_, i) => { const at = sets === 1 ? w / 2 : inner + apart / 2 + (w - 2 * inner - apart) * i / (sets - 1); return [at - apart / 2, at + apart / 2]; });
    const cassettes = silica ? supports.map((_, i) => Math.min(Math.max(w * (2 * i + 1) / (2 * sets), sizes.narrow / 2), w - sizes.narrow / 2)) : [], middle = !silica && d >= box.middle;

    const side = body.flute.deep + pad.rim, inwards = end + pad.past, band = silica ? pocket.wide + 2 * (pocket.play + pad.before) : sizes.band.high + 2 * pad.before, pads = foam ? [[side, inwards, w - side, (d - band) / 2], [side, (d + band) / 2, w - side, d - inwards]] : [];
    const under = foam && pads[0][2] - pads[0][0] > sizes.light.widest && pads[0][3] - pads[0][1] > sizes.light.widest ? [] : foam ? today ? today.posts : posts(holes, [w, d], pads, cal.cartridge.rim_diameter, sizes) : [];
    const light = foam && [0, 1].every(back => under.filter(([, y]) => y > d / 2 === !!back).length >= sizes.light.posts);

    const free = round(own.pitch - own.height), over = free + sizes.rail.pin_h, lid = pocket.long - 2 * (sizes.cassette.block + sizes.cassette.gap), bed = (part, w, d, h) => ({ part, w: round(w), d: round(d), h: round(h) });
    return {
      kind: "insert", cal, count, most, drawers: 1, turned, size: [w, d, own.height].map(x => round(x)), holes, blocks, band, supports, pinsAt, cassettes, middle, end, pads, deck: !foam ? "standard" : light ? "light" : "full", posts: light ? under : [],
      beds: [bed("tray", w, d, own.height + stand.pin_h), ...(silica ? [bed("cassette", pocket.long, pocket.wide, over + pocket.deep), bed("cassette-lid", lid, pocket.wide, sizes.cassette.plate + sizes.cassette.lip.deep)] : []), bed("rail", apart + own.column * 2 / ROOT3, own.column, over)],
      says: [...(turned ? ["Turn it a quarter to go into the box."] : []), ...upTo(most, count, "box")], notes: [], warns: [],
    };
  }
  Fit.kinds.insert = tray;
})(typeof module === "undefined" ? Fit : require("./fit.js"));
