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
  const { HAIR, round } = Fit.sums, WORDS = ["", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten"];
  const inside = (x, [from, to]) => x >= from - HAIR && x <= to + HAIR, whole = ([from, to]) => Array.from({ length: Math.floor(to + HAIR) - Math.ceil(from - HAIR) + 1 }, (_, i) => Math.ceil(from - HAIR) + i), other = { knob: "pull", pull: "knob" };
  // Of a table by width and depth: take the next width up, and both depths it is between
  function beside({ w, d }, wide, deep) { const i = w.findIndex(v => v >= wide - HAIR), k = d.findIndex(v => v >= deep - HAIR); return { i, ks: Math.abs(d[k] - deep) < HAIR ? [k] : [k - 1, k] }; }
  const lesser = (table, rows, w, d) => { const { i, ks } = beside(table, w, d); return Math.min(...ks.map(k => rows[i][k])); };

  // What one caliber can have: all that doesn't go by the input's size or count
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
    const counts = (w, d) => { const key = 1000 * w + d; if (!known.has(key)) known.set(key, [...new Set(layouts(w, d).map(v => v.n))].sort((a, b) => a - b)); return known.get(key); };      // every n there is, the least first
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
    // And what a drawer in it may hold: {…, bears: g of rounds, most: so many rounds, each: the most multiples; room: the most multiples if weight were nothing}, or null
    function drawer(front, w, d, h, multiple, asked = 0) {      // asked: so many in the frame are asked for, and null if they are too heavy
      const s = inside(d, limits.depth) && shape(front, w, h); if (!s || own.needs > (s.two ? half : h) + HAIR) return null;
      const table = limits.carries[s.bay], bears = Math.min(1000 * limits.load, 1000 * Math.max(...s.boxes.map(b => b.load)), lesser(table, table.least, w, d)); if (asked / (s.two ? 2 : 1) * cal.round_g > bears) return null; const all = counts(w, d), last = good => all.findLast(good) || 0;
      return { ...s, bears, counts: all, drawers: s.two ? 2 : 1, most: last(n => n * cal.round_g <= bears), each: last(n => n % multiple === 0 && n * cal.round_g <= bears), room: last(n => n % multiple === 0) };
    }
    // How many times over its front and its runners stand so many g of rounds: one over the runners' is a straight line through the two that the table has
    function strength(s, w, d, g) {
      const { good, least } = sizes.times, table = limits.carries[s.bay], { i, ks } = beside(table, w, d), { stands } = table, front = Math.max(...s.boxes.filter(b => 1000 * b.load >= g - HAIR).map(b => b.times));
      const runners = Math.min(...ks.map(k => { const [a, b] = [stands.good[i][k], stands.least[i][k]], over = 1 / good + (1 / least - 1 / good) * (g - a) / (b - a); return 1 / Math.max(over, HAIR); })); return runners < front ? { least: round(runners), at: "runners" } : { least: round(front), at: "front" };
    }
    const spread = (at, k) => { const all = [...limits.fronts.knob, ...limits.fronts.pull, ...limits.two.knob, ...limits.two.pull].map(b => b[k]); return [Math.min(...all.map(r => r[0])), Math.max(...all.map(r => r[1]))]; };
    return { own, W, D, H, times: sizes.times, grams: n => n * cal.round_g, roomy, layout, shape, drawer, strength, wide: whole(spread(limits, "w")), high: whole(spread(limits, "h")), deep: whole(limits.depth).filter(d => d % sizes.step === 0), ends: limits.depth, slow: (bay, w, d) => lesser(limits.carries[bay], limits.carries[bay].slow, w, d) };
  }

  // ------------------------------------------------------------------ by count
  // The frame for so many, as near today's as it can be: today's footprint, then wider, then deeper too; half as high as today's where it can be, else as high. One that is a little weaker only if there is no other. In one drawer a last row that the count doesn't fill is filled. {size, s: its drawer(), each}, or null
  function frameFor(k, front, count, multiple, high = [k.H / 2, k.H]) {
    let weaker = null;
    for (const d of k.deep.filter(d => d >= k.D)) for (const w of k.wide.filter(w => w >= k.W)) for (const h of k.roomy(w, d, multiple) ? high : []) {
      const s = k.drawer(front, w, d, h, multiple, count), each = s && s.counts.find(n => n * s.drawers >= count && n % multiple === 0);
      if (each && each <= s.most && each * s.drawers - count <= (s.drawers > 1 ? 0 : k.layout(w, d, each).cols)) { const found = { size: [w, d, h], s, each }; if (k.strength(s, w, d, k.grams(each)).least >= k.times.good - HAIR) return found; weaker ||= found; }
    }
    return weaker;
  }
  // None holds them: how many to enter instead, and how many of that to print
  function tooMany(k, cal, front, count, multiple) {
    const parts = Array.from({ length: count - 1 }, (_, i) => i + 2), total = (n, by) => { const f = frameFor(k, front, n, by); return f ? f.each * f.s.drawers : 0; };
    let n = 0, some = parts.find(p => { n = Math.ceil(count / p / multiple) * multiple; return n * p <= 1.1 * count && (n = total(n, multiple)) && n * p <= 1.1 * count; }); const as = !!some; if (!some) some = parts.find(p => { n = Math.ceil(count / p); return total(n, n) === n; });      // equal shares, a tenth more in all at most; or a multiple that can be one
    const split = some ? `nter ${n}${as ? "" : ` by multiples of ${n}`}, and print ${WORDS[some] || some}` : "", pull = frameFor(k, other[front], count, multiple), low = pull ? null : frameFor(k, front, count, multiple, k.high);      // low: lower than today's, for a round that is too long for half of it
    const fits = low || k.deep.some(d => k.wide.some(w => [k.H / 2, k.H].some(h => k.drawer(front, w, d, h, count)?.room >= count)));
    return `${pull ? `With the ${front} ` : ""}${count} rounds of ${cal.name} ${fits ? "are too heavy for" : "don’t fit"} ${low ? `a frame ${k.H} mm high` : "one drawer"}.${pull ? ` Use the ${other[front]}${split && `, or e${split}`}.` : split && ` E${split}.`}${low ? ` Or by size: ${low.size.join(" × ")} mm.` : ""}`;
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
  function noFrame(k, cal, front, size, multiple) {
    const [w, d, h] = size, holds = by => (v, D, H) => k.roomy(v, D, by) && k.drawer(front, v, D, H, by)?.each > 0, all = nearest(k, size, holds(multiple)), to = all || nearest(k, size, holds(1)); if (!to) return `${cal.name} fits none of our drawers.`;
    const [W, D, H] = [nearer(to.w, w), to.d ?? d, nearer(to.h, h)], pull = k.drawer(other[front], ...size, multiple)?.each > 0, map = JSON.stringify(nearest(k, size, (v, D, H) => D >= k.ends[0] && D <= k.ends[1] && !!k.shape(front, v, H))) === JSON.stringify(to);      // map: it isn't for its rounds, but for its front or its runners
    const at = to.h ? one(to.h).map(v => [W, D, v]) : [[W, D, H]], by = all ? multiple : Array.from({ length: multiple }, (_, i) => multiple - i).find(n => at.every(size => holds(n)(...size))), good = holds(by);      // by: one that goes in wherever the message sends them
    const less = all ? "" : ` Also use a multiple of ${by}: ${multiple} rounds fit no drawer${pull ? "" : ` with the ${front}`}.`, alone = to.d === undefined && !less, least = pair => pair[0] === undefined;
    if (to.w && one(to.w).length > 1 && !to.h && alone) return `With the ${front} this frame can’t be ${round(w)} mm wide. Use ${pull ? `the ${other[front]}, ` : ""}${to.w.join(" or ")}.`;
    if (to.w && (one(to.w).length > 1 || to.h && !(least(to.w) && least(to.h)))) return `With the ${front} no frame is ${size.map(v => round(v)).join(" × ")} mm. The nearest is ${[W, D, H].join(" × ")} mm.${less}${pull ? ` Or use the ${other[front]}.` : ""}`;
    const run = (from, step) => { let v = from; while (k.high.includes(v + step) && good(W, D, v + step)) v += step; return v; }, range = (a, b) => a === b ? a : `${a} to ${b}`;
    const ends = [...(to.w ? [[least(to.w), W, "wide"]] : []), ...(to.d !== undefined ? [[D > d, D, "deep"]] : []), ...(to.h && one(to.h).length < 2 ? [[least(to.h), H, "high"]] : [])], limits = [true, false].map(up => ends.filter(e => e[0] === up).map(([, v, side], i) => `${v}${i ? "" : " mm"} ${side}`)).map((list, i) => list.length ? `at ${i ? "most" : "least"} ${list.join(", ").replace(/, ([^,]*)$/, " and $1")}` : "").filter(Boolean);
    if (to.h && one(to.h).length > 1) limits.push(`${range(run(to.h[0], -1), to.h[0])} mm high, or ${range(to.h[1], run(to.h[1], 1))}`);
    const wide = k.high.flatMap(H => k.wide.filter(v => k.shape(front, v, H))), always = to.w && (least(to.w) ? k.shape(front, W, H).bay === "low" || W === Math.min(...wide) : W === Math.max(...wide)), this_ = to.w && to.h || always || !to.w && !to.h ? "" : to.w ? " this high" : " this wide";
    const here = !alone || ends.length !== 1 || ends[0][0] ? "" : to.w ? "At this height " : to.h ? "At this width " : "", round_ = multiple === 1 || !all || to.h && !to.w && to.d === undefined && k.own.needs > h;      // round_: it is the round and not how many of them
    const subject = map ? to.w || to.h ? `With the ${front} a frame${this_} is` : "A frame is" : `${here}${round_ ? `${cal.name} needs` : `${multiple} rounds of ${cal.name} need`} a frame`;
    return `${subject} ${limits.join(" and ")}.${less}${!pull ? "" : to.w && alone ? ` Use the ${other[front]}, or ${W}.` : ` Or use the ${other[front]}.`}`;
  }
  // It can be made, but not one multiple goes in
  function tooFew(k, cal, front, size, multiple, { most, room, drawers }) {
    const [w, d, h] = size, two = drawers > 1, to = nearest({ ...k, high: [h] }, size, (...at) => k.drawer(front, ...at, multiple)?.each > 0), W = nearer(to?.w, w), pull = k.drawer(other[front], ...size, multiple)?.each > 0;
    const ways = [...(pull ? [`the ${other[front]}`] : []), `a multiple of ${most}`, ...(to ? [`a frame ${[W !== w ? `${W} mm wide` : "", to.d !== undefined ? `${to.d} mm deep` : ""].filter(Boolean).join(" and ")}`] : [])];
    return `${room ? `${multiple} rounds of ${cal.name} are too heavy for ${two ? "each drawer" : "this drawer"}.` : `Only ${most} ${most === 1 ? "fits" : "fit"}${two ? " in each drawer" : ""}, and you asked for multiples of ${multiple}.`} Use ${ways.join(", ").replace(/, ([^,]*)$/, ", or $1")}.`;
  }

  // ------------------------------------------------------------------ the plan
  function drawer(input, cal, data) {
    const { multiple, follows, foam = true, front = "knob", silica = true } = input, { limits, sizes } = data, k = slider(cal, data, silica), says = []; let size, s, each;
    if (input.by === "count") {
      const count = Math.ceil(input.count / multiple) * multiple, found = frameFor(k, front, count, multiple); if (!found) return { error: tooMany(k, cal, front, count, multiple) };
      ({ size, s, each } = found); const all = each * s.drawers, now = s.drawers > 1 ? `these two drawers hold ${all}` : `this drawer holds ${all}`;
      if (input.count % multiple) says.push(`${input.count} isn’t a multiple of ${multiple}, so ${now}.`); else if (all !== input.count) says.push(`${input.count} ${input.count === 1 ? "doesn’t" : "don’t"} fill even rows, so ${now}.`);
    } else {
      size = [input.width, input.depth, input.height]; s = k.drawer(front, ...size, multiple); if (!s?.most) return { error: noFrame(k, cal, front, size, follows ? 1 : multiple) };
      const it = s.drawers > 1 ? "each drawer" : "this frame"; each = s.each; if (!each && !follows) return { error: tooFew(k, cal, front, size, multiple, s) };
      if (!each) { each = s.most; says.push(s.room ? `Only ${each} are light enough for ${s.drawers > 1 ? "each drawer" : "this drawer"}, not ${multiple}, so it holds ${each}.` : `Only ${each} ${each === 1 ? "fits" : "fit"} ${s.drawers > 1 ? "in each drawer" : "at this size"}, not ${multiple}, so it holds ${each}.`); }
      else if (s.room > each) says.push(`${s.room} would fit ${it}, but ${s.most} ${s.most === 1 ? "is" : "are"} the most that isn’t too heavy.`); else if (s.most > each) says.push(`Up to ${s.most} would fit ${it}.`);
    }
    const [w, d, h] = size, { bay, drawers } = s, more = [w - k.W, d - k.D, h - (h < k.H - HAIR ? k.H / 2 : k.H)], g = each * cal.round_g, strength = k.strength(s, w, d, g), now = k.layout(w, d, each), [x0, y0] = k.own.place[silica ? "silica" : "bare"], { travel } = sizes;
    const holes = Array.from({ length: now.rows }, (_, r) => Array.from({ length: now.cols - (now.alt ? r % 2 : 0) }, (_, i) => [x0 - sizes.at[0] + (i + r % 2 / 2) * now.px, y0 - sizes.at[1] + r * now.py])).flat();
    const joint = more[1] >= 0 ? [travel.each + travel.deeper * more[1], travel.each + travel.deeper * more[1]] : [travel.each + more[1], travel.each + travel.shallower * more[1]], first = travel.first * Math.max(joint[1] / travel.each, 1);
    // As large as a part lies when it prints, or as long as a seal is: what it is in the lowest frame of its bay, and its share of what this one is more. Two drawers are each as in a low frame, in one that is as the tall one's
    const grown = ([at, ...shares], more) => Array.isArray(at) ? at.map((v, a) => v + shares.reduce((sum, of, i) => sum + of[a] * more[i], 0)) : at + shares.reduce((sum, of, i) => sum + of * more[i], 0);
    const parts = sizes.parts[bay], bed = (part, of = parts) => { const [a, b, c] = grown(of[part], more); return { part, w: round(a), d: round(b), h: round(part === "tray" ? Math.max(c, k.own.high) : c) }; }, two = drawers > 1;
    const fronts = front === "knob" ? ["front-knob", "knob", "knob-bar", "knob-roof", "knob-cam", "bolt-left", "bolt-right", "card-knob"] : ["front-pull", "card-pull"], long = which => Math.round(grown(sizes.seals[bay][which], more)), twice = list => two ? [...list, ...list] : list, ends = two ? [long("bar"), long("bar")] : [];
    const today = [w, d, h].every((v, i) => Math.abs(v - sizes.today[i]) < HAIR) && each <= k.own.today.count && k.own.today.kg <= limits.springs, out = grown(sizes.out[bay][front], more);      // today: lighter than the table takes a drawer of that size to be
    return {
      kind: "drawer", from: "today", cal, count: each * drawers, each, most: s.most * drawers, drawers, size, frame: size, bay, front, silica, deck: foam ? "foam" : "standard", holes, layout: { rows: now.rows, cols: now.cols, alt: now.alt, px: now.px, py: now.py, hole: k.own.hole, wall: round(now.near - k.own.hole, 3) },
      stretch: { dw: more[0], dd: more[1], dh: more[2], joint: [...joint, first].map(v => round(v)) }, strength, cord: [...(front === "knob" ? twice([long("knob"), long("ring")]) : []), ...ends], foam: front === "pull" ? twice([long("pull")]) : [],
      beds: [bed("frame", two ? sizes.parts.tall : parts), ...(two ? [bed("divider", sizes.parts.tall)] : []), ...["runner", "runner-stop", "runner-spring", "tray", ...(foam ? [] : ["hole-deck"]), ...(silica ? ["silica-cassette", "silica-cassette-lid"] : []), ...fronts, "clip", "base", "cover-plain", "tie", "pin"].map(part => bed(part))],
      says, notes: [`The ${front} stands out ${round(out, 1)} mm more.`, ...(silica ? [] : ["Without the silica cassette nothing dries the air, and one can’t be added later: the tray is another."])],
      warns: [...(strength.least < sizes.times.good - HAIR ? [`A little weaker than ours: its ${strength.at === "front" ? "front bears" : "runners bear"} ${strength.least} times the load, and we want ${sizes.times.good}.`] : []), ...(g > k.slow(bay, w, d) && !today ? ["Open it slowly: so heavy a drawer can overstretch its springs when it stops."] : []), "Always tie it to a wall: with a drawer out, a frame tips."],
    };
  }
  // So high a frame is for a caliber that follows another's: as high as that, or as today's where the round is too long for it
  drawer.high = (cal, { sizes, calibers }, height) => calibers[cal.id].needs > height + HAIR ? Math.max(sizes.today[2], Math.ceil(calibers[cal.id].needs - HAIR)) : height;
  Fit.kinds.drawer = drawer;
})(typeof module === "undefined" ? Fit : require("./fit.js"));
