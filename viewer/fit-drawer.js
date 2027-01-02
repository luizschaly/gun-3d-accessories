"use strict";
// The sums of Custom size for our slider: a frame of any size with its drawer, or today's with two low ones, with the numbers of its generator (custom.json of the slider, written by its generator/custom.py: "limits", what is strong enough, shuts and turns; "sizes", its numbers; "calibers", what differs). It adds itself to Fit.kinds (fit.js).
// Input: {by: "size", width, depth, height: the frame's outside, multiple} or {by: "count", count, multiple}; with both foam, front: "knob" | "pull", silica; and follows, where the size is another caliber's (Fit.match()). Every count is one that even rows or rows a hole shorter by turns fill. Plan, beside what every plan has:
//   frame: [w, d, h], as size; drawers: 1 or 2, over each other; each: a drawer's rounds, count is the frame's; bay: the "low" or the "tall" drawer; front, silica, and deck: "standard" | "foam"
//   layout: {rows, cols: holes a row, alt: whether every other row has one fewer, px, py: from hole to hole and from row to row, hole: across, wall: the least between two}; holes: one drawer's, from the frame's front left corner, y to the back
//   stretch: {dw, dd, dh: what the frame is more than the ready-made one, or than that cut to one level where it is lower than today's; joint: how far a runner goes in its frame, a tray on its runner, and that at the first stop}
//   strength: {least: how many times over it stands what it is put to, at: its "front" or its "runners"}
//   cord: [mm], for a knob front the seal's and the knob's ring, drawer by drawer, and last the two in a divider's ends; foam: [mm], the strips of pull fronts
// Nothing of it has been printed, neither in today's size nor in any other
(Fit => {
  const { HAIR, round } = Fit.sums, TIMES = ["", "once", "twice", "three times", "four times", "five times", "six times", "seven times", "eight times", "nine times", "ten times"];
  const inside = (x, [from, to]) => x >= from - HAIR && x <= to + HAIR, whole = ([from, to]) => Array.from({ length: Math.floor(to + HAIR) - Math.ceil(from - HAIR) + 1 }, (_, i) => Math.ceil(from - HAIR) + i), other = { knob: "pull", pull: "knob" };
  // Of a table by width and depth: take the next width up, and both depths it is between
  function beside({ w, d }, wide, deep) { const i = w.findIndex(v => v >= wide - HAIR), k = d.findIndex(v => v >= deep - HAIR); return { i, ks: Math.abs(d[k] - deep) < HAIR ? [k] : [k - 1, k] }; }
  const lesser = (table, rows, w, d) => { const { i, ks } = beside(table, w, d); return Math.min(...ks.map(k => rows[i][k])); };

  // What one caliber can have: all that doesn't go by the input's size or count
  const keyOf = (w, d, h = 0) => Number.isInteger(w) && Number.isInteger(d) ? 1e6 * w + 1e3 * d + h : `${w} ${d} ${h}`;      // a number is quicker, and the same only for the same whole mm
  const KNOWN = new WeakMap(), knownOf = (data, key) => { if (!KNOWN.has(data)) KNOWN.set(data, new Map()); const all = KNOWN.get(data); if (!all.has(key)) all.set(key, new Map()); return all.get(key); };      // the counts of every tray looked at, for the next question
  function slider(cal, data, silica) {
    const { limits, sizes, calibers } = data;
    const own = calibers[cal.id], [W, D, H] = sizes.today, half = H / 2, known = knownOf(data, `${cal.id} ${silica}`);
    // Every layout of a tray so large, staggered rows, walls and rims no nearer than they may be: layouts() in module.py. [{n, near, rows, cols, alt, px, py}]
    function layouts(w, d) {
      const place = own.place[silica ? "silica" : "bare"], wide = place[2] + w - W, long = place[3] + d - D, ways = [];
      for (const alt of [false, true]) for (let cols = alt ? 2 : 1; cols <= wide / own.apart + 1; cols++) {
        const px = wide / (alt ? cols - 1 : cols - .5); if (px < own.apart) continue;
        for (let rows = 2; rows <= 2 * long / own.apart + 1; rows++) { const py = long / (rows - 1), near = Math.min(px, Math.hypot(px / 2, py), 2 * py); if (near >= own.apart) ways.push({ n: rows * cols - (alt ? rows >> 1 : 0), near, rows, cols, alt, px, py }); }
      }
      return ways;
    }
    const counts = (w, d) => { const key = keyOf(w, d); if (!known.has(key)) known.set(key, [...new Set(layouts(w, d).map(v => v.n))].sort((a, b) => a - b)); return known.get(key); };      // every n there is, the least first
    // Whether any layout of it is a multiple that isn't too heavy whatever the frame: quicker than drawer()
    const roomy = (w, d, multiple) => counts(w, d).some(n => n % multiple === 0 && n * cal.round_g <= 1000 * limits.load);
    // The one for so many: best_layout() in module.py
    function layout(w, d, n) {
      const all = layouts(w, d).filter(v => v.n === n), even = all.filter(v => !v.alt), ways = even.length ? even : all, thick = Math.max(...ways.map(v => v.near)), five = v => v.near >= thick - sizes.five.less && v.cols % sizes.five.of === 0 ? 1 : 0;
      return ways.reduce((a, v) => five(v) - five(a) || v.near - a.near ? five(v) > five(a) || five(v) === five(a) && v.near > a.near ? v : a : a);
    }
    // What a front lets a frame be: {two: with two low drawers, bay, boxes: those of the map it lies in}, or null
    function shape(front, w, h) {
      const two = Math.abs(h - H) < HAIR && w <= sizes.two + HAIR && own.needs <= half + HAIR, boxes = (two ? limits.two : limits.fronts)[front].filter(b => inside(w, b.w) && inside(h, b.h));
      return boxes.length ? { two, bay: two || h < H - HAIR ? "low" : "tall", boxes } : null;
    }
    const anyShape = (front, w, h) => [...limits.fronts[front], ...(Math.abs(h - H) < HAIR && w <= sizes.two + HAIR ? limits.two[front] : [])].some(b => inside(w, b.w) && inside(h, b.h));      // whether it lets any caliber's frame be so
    const bearing = (s, w, d) => { const table = limits.carries[s.bay]; return Math.min(1000 * limits.load, 1000 * Math.max(...s.boxes.map(b => b.load)), lesser(table, table.least, w, d)); };      // g of rounds
    // And what a drawer in it may hold: {…, bears: g of rounds, most: so many rounds, each: the most multiples; room: the most multiples if weight were nothing}, or null
    function drawer(front, w, d, h, multiple, asked = 0) {      // asked: so many in the frame are asked for, and null if they are too heavy
      const s = inside(d, limits.depth) && shape(front, w, h); if (!s || own.needs > (s.two ? half : h) + HAIR) return null;
      const bears = bearing(s, w, d); if (asked / (s.two ? 2 : 1) * cal.round_g > bears) return null; const all = counts(w, d), last = good => all.findLast(good) || 0;
      return { ...s, bears, counts: all, drawers: s.two ? 2 : 1, most: last(n => n * cal.round_g <= bears), each: last(n => n % multiple === 0 && n * cal.round_g <= bears), room: last(n => n % multiple === 0) };
    }
    // Whether one multiple goes in, as a question to ask of thousands of frames: (w, d, h) => drawer()?.each > 0. It keeps its answers, and the least multiple that each tray has
    function takes(front, multiple) {
      const had = new Map(), least = new Map(), lightest = (w, d) => { const key = keyOf(w, d); if (!least.has(key)) least.set(key, (counts(w, d).find(n => n % multiple === 0) ?? Infinity) * cal.round_g); return least.get(key); };
      const ask = (w, d, h) => { if (!inside(d, limits.depth) || lightest(w, d) > 1000 * limits.load) return false; const s = shape(front, w, h); return !!s && own.needs <= (s.two ? half : h) + HAIR && lightest(w, d) <= bearing(s, w, d); };
      return (w, d, h) => { const key = keyOf(w, d, h); if (!had.has(key)) had.set(key, ask(w, d, h)); return had.get(key); };
    }
    // How many times over its front and its runners stand so many g of rounds: one over the runners' is a straight line through the two that the table has
    function strength(s, w, d, g) {
      const { good, least } = sizes.times, table = limits.carries[s.bay], { i, ks } = beside(table, w, d), { stands } = table, front = Math.max(...s.boxes.filter(b => 1000 * b.load >= g - HAIR).map(b => b.times));
      const runners = Math.min(...ks.map(k => { const [a, b] = [stands.good[i][k], stands.least[i][k]], over = 1 / good + (1 / least - 1 / good) * (g - a) / (b - a); return 1 / Math.max(over, HAIR); })); return runners < front ? { least: round(runners), at: "runners" } : { least: round(front), at: "front" };
    }
    const spread = (at, k) => { const all = [...limits.fronts.knob, ...limits.fronts.pull, ...limits.two.knob, ...limits.two.pull].map(b => b[k]); return [Math.min(...all.map(r => r[0])), Math.max(...all.map(r => r[1]))]; };
    return { own, W, D, H, roomy, layout, shape, anyShape, drawer, takes, strength, wide: whole(spread(limits, "w")), high: whole(spread(limits, "h")), deep: whole(limits.depth).filter(d => d % sizes.step === 0), ends: limits.depth, slow: (bay, w, d) => lesser(limits.carries[bay], limits.carries[bay].slow, w, d) };
  }

  // ------------------------------------------------------------------ by count
  // The frame for so many, as near today's as it can be: today's footprint, then wider, then deeper too; half as high as today's where it can be, else as high. The first is taken, also if it is a little weaker. In one drawer a last row that the count doesn't fill is filled. {size, s: its drawer(), each}, or null
  function frameFor(k, front, count, multiple, high = [k.H / 2, k.H]) {
    for (const d of k.deep.filter(d => d >= k.D)) for (const w of k.wide.filter(w => w >= k.W)) for (const h of k.roomy(w, d, multiple) ? high : []) {
      const s = k.drawer(front, w, d, h, multiple, count), each = s && s.counts.find(n => n * s.drawers >= count && n % multiple === 0);
      if (each && each <= s.most && each * s.drawers - count <= (s.drawers > 1 ? 0 : k.layout(w, d, each).cols)) return { size: [w, d, h], s, each };
    }
    return null;
  }
  // Whose limit it is, in front of a sentence: a front's or the cassette's (silica: whether there is one), where without them more would be good; each may be missing
  const withThe = (front, silica) => front ? `With the ${front}${silica ? " and the cassette" : silica === false ? " but no cassette" : ""}, ` : silica ? "With the cassette, " : silica === false ? "Without the cassette, " : "";
  // None holds them: how many to enter instead, and how many of that to print
  function tooMany(k, cal, front, count, multiple, silica, without) {
    const parts = Array.from({ length: count - 1 }, (_, i) => i + 2), total = (n, by) => { const f = frameFor(k, front, n, by); return f ? f.each * f.s.drawers : 0; };
    let n = 0, some = parts.find(p => { n = Math.ceil(count / p / multiple) * multiple; return n * p <= 1.1 * count && (n = total(n, multiple)) && n * p <= 1.1 * count; }); const as = !!some; if (!some) some = parts.find(p => { n = Math.ceil(count / p); return total(n, n) === n; });      // equal shares, a tenth more in all at most; or a multiple that can be one
    const split = some ? `nter ${n} rounds${as ? "" : ` and a multiple of ${n}`}, and print it all ${TIMES[some] || `${some} times`}` : "", pull = frameFor(k, other[front], count, multiple), low = pull ? null : frameFor(k, front, count, multiple, k.high);      // low: lower than today's, for a round that is too long for half of it
    const fits = low || k.deep.some(d => k.wide.some(w => [k.H / 2, k.H].some(h => k.drawer(front, w, d, h, count)?.room >= count)));
    return `${withThe(pull && front, frameFor(without, front, count, multiple) ? silica : undefined)}${count} rounds of ${cal.name} ${fits ? "are too heavy for" : "don’t fit"} ${low ? `a frame ${k.H} mm high` : "one drawer"}.${pull ? ` Use the ${other[front]}${split && `, or e${split}`}.` : split && ` E${split}.`}${low ? ` Or by size: ${low.size.join(" × ")} mm.` : ""}`;
  }

  // ------------------------------------------------------------------ by size: what to say of one that can't be made, with what can be
  // The nearest sizes that are good: {w: [less, more], h: [less, more], d}, each only if it has to change, and a side of it undefined if there is none; or null
  function nearest(k, [w, d, h], good) {
    const [least, most] = k.ends, first = Math.min(most, Math.max(least, d)), far = (pair, at) => pair ? Math.min(...one(pair).map(v => Math.abs(v - at))) : Infinity, byWay = (list, at) => [...list].sort((a, b) => Math.abs(a - at) - Math.abs(b - at));
    const sides = (list, at, good) => { const found = [list.findLast(v => v < at - HAIR && good(v)), list.find(v => v > at + HAIR && good(v))]; return one(found).length ? found : undefined; };
    for (const D of [first, ...byWay(k.deep.filter(v => v !== first), first)]) {
      const deep = D === d ? undefined : D; if (good(w, D, h)) return { d: deep };
      const wide = sides(k.wide, w, v => good(v, D, h)), high = sides(k.high, h, v => good(w, D, v)); if (wide || high) return far(wide, w) <= far(high, h) ? { w: wide, d: deep } : { h: high, d: deep };
      for (const H of byWay(k.high, h)) { const wide = sides(k.wide, w, v => good(v, D, H)); if (wide) return { w: wide, h: H < h ? [H, undefined] : [undefined, H], d: deep }; }
    }
    return null;
  }
  const one = pair => pair.filter(v => v !== undefined), nearer = (pair, at) => pair ? one(pair).sort((a, b) => Math.abs(a - at) - Math.abs(b - at))[0] : at;
  // The one fewest mm off in all, each side as typed where it can be: [w, d, h]
  function closest(k, size, good) {
    const [widths, depths, heights] = [k.wide, k.deep, k.high].map((list, i) => [...new Set([...(inside(size[i], [list[0], list.at(-1)]) ? [size[i]] : []), ...list])].map(v => [Math.abs(v - size[i]), v]).sort((a, b) => a[0] - b[0])); let best = null, far = Infinity;
    for (const [a, d] of depths) { if (a >= far) break; for (const [b, h] of heights) { if (a + b >= far) break; for (const [c, w] of widths) { if (a + b + c >= far) break; if (good(w, d, h)) { best = [w, d, h]; far = a + b + c; } } } }
    return best;
  }
  // For what the limits hold that send a size to its nearest, over all the sizes that are good: {at: "" for every frame, or what it has to keep as it is typed: "width", "height", "width and depth", …, ends: [[0 | 1 | 2: of w, d, h, whether it is the least, mm]], runs: [[from, to]], all the heights there are, or null where the ends say it, then: whether those are at the width the ends name}; or null where no such words would be so
  function limitsOf(k, [w, d, h], to, good, anyDepth) {      // anyDepth: good doesn't go by it
    const size = [nearer(to.w, w), to.d ?? d, nearer(to.h, h)], sided = pair => one(pair).length < 2, least = pair => pair[0] === undefined; if (to.w && !sided(to.w)) return null;
    const ends = [...(to.w ? [[0, least(to.w), size[0]]] : []), ...(to.d !== undefined ? [[1, to.d > d, to.d]] : [])], high = to.h && sided(to.h) ? [[2, least(to.h), size[2]]] : [];
    const every = { w: k.wide, d: anyDepth ? [size[1]] : k.deep, h: k.high }, kept = { ...(to.w ? {} : { w: [w] }), ...(to.h ? {} : { h: [h] }) }, places = [["", every], ...(to.w && to.h ? [] : [[[to.w ? "" : "width", to.h ? "" : "height"].filter(Boolean).join(" and "), { ...every, ...kept }]]), ...(to.d === undefined && !(to.w && to.h) ? [[`${to.w ? "height" : "width"} and depth`, { ...every, ...kept, d: [d] }]] : [])];
    const so = (list, at) => list.every(([i, up, v]) => { const past = x => up ? x < v - HAIR : x > v + HAIR, [W, D, H] = [at.w, at.d, at.h].map((all, a) => a === i ? all.filter(past) : all); return !W.some(w => D.some(d => H.some(h => good(w, d, h)))); });
    const runs = (W, depths) => k.high.filter(H => depths.some(D => good(W, D, H))).reduce((all, H) => { if (all.length && H - all.at(-1)[1] === 1) all.at(-1)[1] = H; else all.push([H, H]); return all; }, []);
    for (const [at, where] of places) if (so([...ends, ...high], where) && (!to.h || high.length)) return { at, ends: [...ends, ...high], runs: null };
    if (!to.h) return null; const here = runs(size[0], [size[1]]);
    if (to.w) return so(ends, every) ? { at: "", ends, runs: here, then: true } : null;
    for (const [at, where] of places.slice(1)) if (so(ends, where) && JSON.stringify(runs(w, where.d)) === JSON.stringify(here)) return { at, ends, runs: here };
    return null;
  }
  // And in words: "at least 108 mm wide and 150 deep", "45 to 54 mm high, or 90 to 98, and at most 225 mm deep"
  function limitWords({ ends, runs, then }) {
    const sides = [true, false].map(up => ends.filter(e => e[1] === up).map(([i, , v], n) => `${v}${n ? "" : " mm"} ${["wide", "deep", "high"][i]}`)).map((list, i) => list.length ? `at ${i ? "most" : "least"} ${list.join(", ").replace(/, ([^,]*)$/, " and $1")}` : "").filter(Boolean).join(" and "); if (!runs) return sides;
    const [first, ...more] = runs.map(([a, b]) => a === b ? a : `${a} to ${b}`); const high = `${first} mm high${more.length ? `, or ${more.join(" or ")}` : ""}`; return !sides ? high : then ? `${sides}, and at that width ${high}` : `${high}, and ${sides}`;
  }
  function noFrame(k, cal, front, size, multiple, silica, without) {      // without: the same caliber with the other answer to the silica cassette
    const lets = (w, d, h) => inside(d, k.ends) && !!k.shape(front, w, h), any = (w, d, h) => inside(d, k.ends) && k.anyShape(front, w, h), had = new Map(), holds = (by, f = front, of = k) => { const key = `${f} ${by} ${of === k}`; if (!had.has(key)) had.set(key, of.takes(f, by)); return had.get(key); }, or_ = (...ways) => (w, d, h) => ways.some(good => good(w, d, h)), all = nearest(k, size, holds(multiple)), to = all || nearest(k, size, holds(1)); if (!to) return `${cal.name} fits none of our drawers.`;
    const pull = k.drawer(other[front], ...size, multiple)?.each > 0, [W, D, H] = [nearer(to.w, size[0]), to.d ?? size[1], nearer(to.h, size[2])], rounds = `${multiple} rounds of ${cal.name}`, or = pull ? ` Or use the ${other[front]}.` : "";
    const less = places => { if (all) return ""; const by = Array.from({ length: multiple }, (_, i) => multiple - i).find(n => places.every(at => holds(n)(...at))); return !by ? null : ` Also use a multiple of ${by}: ${multiple} rounds fit no drawer ${nearest(k, size, holds(multiple, front, without)) ? `with the ${front} and ${silica ? "the" : "no"} cassette` : `with the ${front}`}.`; };      // by: one that goes in wherever the message sends them; null if there is none
    if (all && to.w && one(to.w).length > 1 && !to.h && to.d === undefined) return `With the ${front} this frame can’t be ${round(size[0])} mm wide. Use ${pull ? `the ${other[front]}, ` : ""}${to.w.join(" or ")}.`;
    // What a claim names: the front, the cassette, both or neither, each where the other one is good beyond it. same: whether the claim is still so with those ways too
    const names = (by, same) => { const turn = other[front], a = !same(or_(holds(by), holds(by, turn))), b = !same(or_(holds(by), holds(by, front, without))), both = a || b || same(or_(holds(by), holds(by, turn), holds(by, front, without), holds(by, turn, without))); return withThe(a || !both ? front : "", b || !both ? silica : undefined); };
    // Whose limits they are: every frame's with this front, the round's, or only so many rounds'
    for (const [whose, good, by] of [["frame", lets, 0], ["round", holds(1), 1], ...(all && multiple > 1 ? [["rounds", holds(multiple), multiple]] : [])]) {
      if (JSON.stringify(nearest(k, size, good)) !== JSON.stringify(to)) continue;
      const is = limitsOf(k, size, to, good, whose === "frame"), places = is?.runs ? is.runs.flatMap(([a, b]) => k.high.filter(v => v >= a && v <= b)).map(v => [W, D, v]) : [[W, D, H]], still = good => JSON.stringify(limitsOf(k, size, to, good, whose === "frame")) === JSON.stringify(is); if (!is || all && !places.every(at => holds(multiple)(...at))) continue;
      if (whose === "frame" && !still(any)) continue;      // so only for this caliber: then it is the round's
      const own = by ? names(by, still) : "", at = is.at && `${own ? "a" : "A"}t this ${is.at} `;
      const subject = whose === "frame" ? to.w || to.h ? `With the ${front} a frame${is.at && ` this ${is.at === "width" ? "wide" : "high"}`} is` : "A frame is" : `${own}${at}${whose === "round" ? `${cal.name} needs` : `${rounds} need`} a frame`, also = less(places); if (also === null) continue;
      return `${subject} ${limitWords(is)}.${also}${pull && !also && to.w && !to.h && to.d === undefined ? ` Use the ${other[front]}, or ${W}.` : or}`;
    }
    const typed = `${size.map(v => round(v)).join(" × ")} mm`, by = all ? multiple : 1, near = closest(k, size, holds(by)), off = at => at.reduce((sum, v, i) => sum + Math.abs(v - size[i]), 0), may = lets(...size), own = names(by, good => off(closest(k, size, good)) >= off(near) - HAIR);
    const first = may ? `${own}${own ? "no" : "No"} frame of ${typed} holds ${all && multiple > 1 ? rounds : cal.name}` : `${/cassette/.test(own) ? withThe(front, silica) : `With the ${front} `}no frame is ${typed}`;
    return `${first}. The nearest is ${near.join(" × ")} mm.${less([near])}${or}`;
  }
  // It can be made, but not one multiple goes in
  function tooFew(k, cal, front, size, multiple, { most, room, drawers }) {
    const [w, d, h] = size, two = drawers > 1, to = nearest({ ...k, high: [h] }, size, (...at) => k.drawer(front, ...at, multiple)?.each > 0), W = nearer(to?.w, w), pull = k.drawer(other[front], ...size, multiple)?.each > 0;
    const ways = [...(pull ? [`the ${other[front]}`] : []), `a multiple of ${most}`, ...(to ? [`a frame ${[W !== w ? `${W} mm wide` : "", to.d !== undefined ? `${to.d} mm deep` : ""].filter(Boolean).join(" and ")}`] : [])];
    return `${room ? `${multiple} rounds of ${cal.name} are too heavy for ${two ? "each drawer" : "this drawer"}.` : `Only ${most} ${most === 1 ? "fits" : "fit"}${two ? " in each drawer" : ""}, and you asked for multiples of ${multiple}.`} Use ${ways.join(", ").replace(/, ([^,]*)$/, ", or $1")}.`;
  }

  // ------------------------------------------------------------------ the plan
  function drawer(input, cal, data) {
    const { multiple, follows, foam = true, front = "knob", silica = true } = input, { limits, sizes } = data, [k, without] = [silica, !silica].map(is => slider(cal, data, is)), says = []; let size, s, each;
    if (input.by === "count") {
      const count = Math.ceil(input.count / multiple) * multiple, found = frameFor(k, front, count, multiple); if (!found) return { error: tooMany(k, cal, front, count, multiple, silica, without) };
      ({ size, s, each } = found); const all = each * s.drawers, now = s.drawers > 1 ? `these two drawers hold ${all}` : `this drawer holds ${all}`;
      if (input.count % multiple) says.push(`${input.count} isn’t a multiple of ${multiple}, so ${now}.`); else if (all !== input.count) says.push(`${input.count} would leave a row short, so ${now}.`);
    } else {
      size = [input.width, input.depth, input.height]; s = k.drawer(front, ...size, multiple); if (!s?.most) return { error: noFrame(k, cal, front, size, follows ? 1 : multiple, silica, without) };
      const it = s.drawers > 1 ? "each drawer" : "this frame"; each = s.each; if (!each && !follows) return { error: tooFew(k, cal, front, size, multiple, s) };
      if (!each) { each = s.most; says.push(s.room ? `Only ${each} are light enough for ${s.drawers > 1 ? "each drawer" : "this drawer"}, not ${multiple}, so it holds ${each}.` : `Only ${each} ${each === 1 ? "fits" : "fit"} ${s.drawers > 1 ? "in each drawer" : "at this size"}, not ${multiple}, so it holds ${each}.`); }
      else if (s.room > each) says.push(`${s.room} would fit ${it}, but ${s.most} ${s.most === 1 ? "is" : "are"} the most that isn’t too heavy.`); else if (s.most > each) says.push(`Up to ${s.most} would fit ${it}.`);
    }
    const [w, d, h] = size, { bay, drawers } = s, more = [w - k.W, d - k.D, h - (h < k.H - HAIR ? k.H / 2 : k.H)], g = each * cal.round_g, strength = k.strength(s, w, d, g), now = k.layout(w, d, each), [x0, y0] = k.own.place[silica ? "silica" : "bare"], { travel } = sizes;
    const holes = Array.from({ length: now.rows }, (_, r) => Array.from({ length: now.cols - (now.alt ? r % 2 : 0) }, (_, i) => [x0 - sizes.at[0] + (i + r % 2 / 2) * now.px, y0 - sizes.at[1] + r * now.py])).flat();
    const joint = more[1] >= 0 ? [travel.each + travel.deeper * more[1], travel.each + travel.deeper * more[1]] : [travel.each + more[1], travel.each + travel.shallower * more[1]], first = travel.first * Math.max(joint[1] / travel.each, 1);
    // As large as a part lies when it prints, or as long as a seal is: what it is in the lowest frame of its bay, and its share of what this one is more. Two drawers are each as in a low frame, in one that is as the tall one's
    const grown = ([at, ...shares], more) => Array.isArray(at) ? at.map((v, a) => v + shares.reduce((sum, of, i) => sum + of[a] * more[i], 0)) : at + shares.reduce((sum, of, i) => sum + of * more[i], 0);
    const parts = sizes.parts[bay], bed = (part, of = parts) => { const [a, b, c] = grown(of[part], more); return { part, w: round(a), d: round(part === "hole-deck" && !silica ? b + well.silica - well.bare : b), h: round(part === "tray" ? Math.max(c, k.own.high) : part === "hole-deck" ? k.own.deck : c) }; }, well = sizes.made.tray.well, two = drawers > 1;
    const fronts = front === "knob" ? ["front-knob", "knob", "knob-bar", "knob-roof", "knob-cam", "bolt-left", "bolt-right", "card-knob"] : ["front-pull", "card-pull"], long = which => Math.round(grown(sizes.seals[bay][which], more)), twice = list => two ? [...list, ...list] : list, ends = two ? [long("bar"), long("bar")] : [];
    const today = [w, d, h].every((v, i) => Math.abs(v - sizes.today[i]) < HAIR) && each <= k.own.today.count && k.own.today.kg <= limits.springs, out = grown(sizes.out[bay][front], more);      // today: lighter than the table takes a drawer of that size to be
    return {
      kind: "drawer", cal, count: each * drawers, each, most: s.most * drawers, drawers, size, frame: size, bay, front, silica, deck: foam ? "foam" : "standard", holes, layout: { rows: now.rows, cols: now.cols, alt: now.alt, px: now.px, py: now.py, hole: k.own.hole, wall: round(now.near - k.own.hole, 3) },
      stretch: { dw: more[0], dd: more[1], dh: more[2], joint: [...joint, first].map(v => round(v)) }, strength, cord: [...(front === "knob" ? twice([long("knob"), long("ring")]) : []), ...ends], foam: front === "pull" ? twice([long("pull")]) : [],
      beds: [bed("frame", two ? sizes.parts.tall : parts), ...(two ? [bed("divider", sizes.parts.tall)] : []), ...["runner", "runner-stop", "runner-spring", "tray", ...(foam ? [] : ["hole-deck"]), ...(silica ? ["silica-cassette", "silica-cassette-lid"] : []), ...fronts, "clip", "base", "cover-plain", "tie", "pin"].map(part => bed(part))],
      says, notes: [`The ${front} stands out ${round(out, 1)} mm more.`, ...(silica ? [] : ["Without the silica cassette nothing dries the air, and one can’t be added later: the tray is another."]), ...(foam ? [] : ["Put the hole deck in with its front edge first, then press its back down."])],
      warns: [...(strength.least < sizes.times.good - HAIR ? [`A little weaker than ours: its ${strength.at === "front" ? "front bears" : "runners bear"} ${strength.least} times the load, and we want ${sizes.times.good}.`] : []), ...(g > k.slow(bay, w, d) && !today ? ["Open it slowly: so heavy a drawer can overstretch its springs when it stops."] : []), "Always tie it to a wall: with a drawer out, a frame tips."],
    };
  }
  // So high a frame is for a caliber that follows another's: as high as that, or as today's where the round is too long for it
  drawer.high = (cal, { sizes, calibers }, height) => calibers[cal.id].needs > height + HAIR ? Math.max(sizes.today[2], Math.ceil(calibers[cal.id].needs - HAIR)) : height;
  Fit.kinds.drawer = drawer;
})(typeof module === "undefined" ? Fit : require("./fit.js"));
