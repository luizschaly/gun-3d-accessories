"use strict";
// The shapes of our pocket can for any count: the parts for a plan of fit-can.js, made in the worker of make.js, which gives the tools. They are those of products/pocket-can/generator/can.py, written again with the numbers that its custom.py exports: change both together.
// At today's count they are the same parts, which tools/custom_test.js checks. Nothing of it has been printed, in no size
// Parts: base; lid, and its inlay, two halves that are alike; ring, the coloured one, if the plan has it; lock-test-base and lock-test-lid, to print first. Here they stand in a shut can, its axis at 0, 0, its front at -y; the lid closes clockwise, seen from above
function canMaker({ own, join, cut, both, flat, raised, turned, spun: revolved, hull, warped, copies, mesh, known, line, say, whole }) {
  const PAST = 1, FAR = 99, { PI, sin, cos, sqrt, min, max } = Math, rad = d => d * PI / 180, steps = (a, b, n) => Array.from({ length: n }, (_, i) => a + (b - a) * i / (n - 1)), rev = list => [...list].reverse(), last = list => list[list.length - 1];      // PAST: how far a cutter goes on outside, or a piece into the one it is joined to
  const { rect, circle, grow } = flat;

  return function can(plan, { sizes: S, calibers }, kit, fine) {
    const { cal, count, holes, across, ring: colour, r, lock } = plan, { z, hole, seat, root } = calibers[cal.id], sides = fine ? S.sides : 24, round = fine ? S.seg : S.seg / 2, face = r.out * rad(360 / round), { out, neck, lug } = r;      // round: how many flat faces the can has round it; face: how wide one is, outside
    const at = way => -90 + S.bump_at - way, around = man => join(...[0, 120, 240].map(d => own(man.rotate([0, 0, d])))), spun = line => turned(line, round), end = S.press + S.clear + S.bump + S.end;      // at: the angle round the axis that is so far along the lid's way from open, the click in front; end: from a click's middle to its tongue's free end
    const bent = (man, r, middle, step) => warped(step ? own(man.refineToLength(step)) : man, ([x, y, z]) => { const a = rad(middle) + x / r; return [(r + z) * cos(a), (r + z) * sin(a), y]; });      // a flat piece bent round the axis: its x along the circle with radius r, its y up, its z out
    const partOf = (line, from, to) => { const far = 2 * max(...line.map(p => p[0])) + 2, zs = line.map(p => p[1]); return both(spun(line), raised(flat.of([[[0, 0], ...steps(at(to), at(from), 24).map(a => [far * cos(rad(a)), far * sin(rad(a))])]]), min(...zs) - PAST, max(...zs) + PAST)); };
    const reach = ([cut, r]) => [cut + r * (1 - sqrt(.5)), cut + r * sqrt(.5)], soft = (edge, r, z, up) => { const [a, h] = reach(edge); return [[r - a, z], ...steps(PI / 4, 0, 13).map(t => [r - edge[1] * (1 - cos(t)), z + up * (h - edge[1] * sin(t))])]; }, lip = (r, z, up) => steps(0, PI / 2, 8).map(t => [r - S.lip * (1 - cos(t)), z - up * S.lip * (1 - sin(t))]);      // the edges: soft on the bed, rounded at the seam
    const fronts = (shape, z0, z1, r = out) => around(bent(raised(shape, z0, z1), r, -90, 1)), outline = (shape, by) => flat.less(shape, grow(shape, -by)), disc = (r, x = 0, y = 0) => circle(r, x, y, 64);

    // ------------------------------------------------ what is cut into the outside: the grips, the lines, the name in its tab
    function grips() {
      const { half, high } = plan.grip, low = S.grip_low, first = []; for (let j = Math.floor(half / face); j >= 0; j--) first.push(Math.acos(face * j / half));
      const edge = [...steps(0, first[0], 4).slice(0, -1), ...first], quarter = [...new Set([...edge, ...edge.slice(1).map((b, i) => (edge[i] + b) / 2)])].sort((a, b) => a - b), ends = [[high - half, 0], [low + half, PI]].flatMap(([z, from]) => [...quarter, ...rev(quarter).slice(1).map(a => PI - a)].map(a => [z, from + a]));      // a corner wherever its edge crosses one between two of the can's flat faces, and one between them
      const [over, ...levels] = S.grip_line, pill = mesh(), n = ends.length, from = pill.side([over, [0, 0], ...levels].map(([less, deep]) => rev(ends).map(([z, a]) => [(half - less) * cos(a), z + (half - less) * sin(a), -deep]))); pill.lid(from[0], n, false); pill.lid(last(from), n, true);
      return around(cut(bent(pill.made(), out, S.grip_at), spun([[0, low - 4], [out - S.grip, low - 4], [out - S.grip, high + 4], [0, high + 4]])));
    }
    // A flat drawing cut into the wall at each front, along the edges between its flat faces; a corner almost on one is put a little beside it
    function carved(shape, deep) {
      const clear = x => { const edge = Math.round(x / face) * face; return Math.abs(x - edge) > S.beside_edge ? x : edge + (x < edge ? -1 : 1) * S.beside_edge; }, flatter = flat.of(shape.toPolygons().map(loop => loop.map(([x, y]) => [clear(x), y]))), { min: [x0, y0], max: [x1, y1] } = flatter.bounds(), strips = [];
      for (let j = Math.floor(x0 / face); j < Math.ceil(x1 / face); j++) { const strip = flat.both(flatter, rect(j * face, y0 - PAST, (j + 1) * face, y1 + PAST)); if (!strip.isEmpty()) strips.push(bent(raised(strip, -deep, PAST), out, -90)); } return around(join(...strips));
    }
    function marks() {                                 // the bar's nose with its circle, and the line from there over the edge down to the seam
      const b = S.bar / 2, nose = flat.less(outline(flat.hull([disc(b, 0, b - S.bar_end), disc(b, 0, -b)]), S.line), disc(S.r_inlay + S.nose.clear)), dot = outline(disc(min(S.dot, b - S.nose.inside), 0, b - S.bar_end - S.nose.up), S.line), wall = [[-9, z.rim], ...rev(lip(out, z.rim, -1)), ...rev(soft(S.bedded, out, z.top, -1)), [-9, z.top]], side = flat.of([wall]);
      return join(raised(flat.join([nose, dot]), z.top - S.cut, z.top + PAST), both(own(revolved(outline(side, S.cut), round)), raised(rect(-S.line / 2, -out - PAST, S.line / 2, S.line / 2 - S.bar_end), z.rim - PAST, z.top + PAST)));
    }
    // The name with less room between its words than a typewriter leaves, a little bolder; where its letters would be too low to read only its first word, which is its number
    function named(text, cap, wide) {
      let x = 0; const words = text.split(/\s+/).filter(Boolean), out = words.map(word => { const shape = line(word, cap), { min: [a], max: [b] } = shape.bounds(), put = flat.move(shape, x - a, 0); x += b - a + S.space * cap; return put; }); x -= S.space * cap; const less = min(1, (wide - 2 * S.bold) / x);
      return less * cap < S.read && words.length > 1 ? named(words[0], cap, wide) : grow(own(flat.move(flat.join(out), -x / 2, 0).scale([less, less])), S.bold);
    }
    function label() {
      if (!known(plan.label)) { say("The name has a character that can’t be cut here."); return null; }
      const first = plan.grip.half - S.grip - out * rad(60), end = -S.tab.end, left = first + S.grip + S.tab.grip, right = end - S.tab.before, name = named(plan.label, min(S.cap, out / S.cap_part), right - left), { min: [, y0], max: [, y1] } = name.bounds(), half = (y1 - y0) / 2 + S.tab.over;
      const tab = flat.of([[[first, -half], ...steps(-PI / 2, PI / 2, 37).map(a => [end - half + half * cos(a), half * sin(a)]), [first, half]]]), frame = flat.less(outline(tab, S.frame), rect(first - PAST, S.frame - half, first + S.frame + S.tab.open, half - S.frame));
      return carved(flat.move(flat.join([frame, flat.move(name, (left + right) / 2, 0)]), 0, z.rim + S.tab.up + half), S.label);
    }
    // One of the ring's pills from the front, so much larger all round; its upper edge lies on the bed as the ring prints
    function lying(more = 0) { const r = S.pill / 2, w = S.pill_wide / 2 - r, y = z.rim - r, end = [...steps(-PI / 2, PI / 4, 28).map(a => [w + r * cos(a), y + r * sin(a)]), [w + r * (Math.SQRT2 - 1), y + r]], shape = flat.of([[...end, ...rev(end).map(([x, z]) => [-x, z])]]); return more ? grow(shape, more) : shape; }

    // ------------------------------------------------ the base: the can's foot with its wall, and the neck with the holes, the lugs, their posts and the tongues
    const snap = r => { const y = z.rim - S.ring_h / 2, o = S.ring_fit + S.snap, far = S.snap_in; return [[r - far, y - o - far], [r, y - o], [r + o, y], [r, y + o], [r - far, y + o + far]]; };      // what keeps the coloured ring on
    function tongue() {                                // held along one side, its lower edge rising from there; on it the bump
      const low = z.rim - S.tongue_low, top = z.deck - S.tongue_down, past = root + 1.5, b = S.press + S.clear, bump = [-1, 1].flatMap(x => [-1, 1].flatMap(up => [0, 1].map(o => [x * (S.bump + (o ? 0 : b)), z.bump + up * (S.bump + S.bump_high + (o ? 0 : b)), o ? b : 0])));
      return bent(own(join(raised(flat.of([[[-past, top], [-past, low - end - past], [end, low], [end, top]]]), -S.tongue, 0), hull([...bump, [0, z.bump, -.3]])).mirror([1, 0, 0])), neck, at(S.bump_at), 1);
    }
    function pocket() {                                // the room round it
      const low = z.rim - S.tongue_low, { front, behind, under } = S.room; return bent(own(raised(flat.of([[[-root, z.deck + PAST], [-root, low - end - root - under], [end + front, low - under + front], [end + front, z.deck + PAST]]]), -S.tongue - S.press - behind, front).mirror([1, 0, 0])), neck, at(S.bump_at), 1);
    }
    function base(colour) {
      const step = z.rim - (colour ? S.ring_h : S.gap), down = step - S.dot_down - S.dot, inner = out - S.seam, free = S.bump_at + lock.bump + S.free / neck * 180 / PI;      // step: where the lid's seam begins; down: the small circle, where the lid's line is when it is open; free: where a lug begins, past its tongue's end
      const small = S.dot - S.line, low = down - small, slope = across > S.large ? [both(hull([-small, small].flatMap(x => [[0, -S.cut], [0, PAST], [S.cut + PAST, PAST]].map(([up, out]) => [x, low + up, out]))), raised(disc(S.dot - S.line / 2, 0, down), -S.cut, PAST))] : [];      // slope: under the disc within the circle, whose lower edge is too long for the air in a large can
      const mark = own(around(bent(join(raised(flat.join([outline(disc(S.dot, 0, down), S.line), rect(-S.line / 2, down + S.dot - .2, S.line / 2, step + PAST)]), -S.cut, PAST), ...slope), out - S.grip, -90, 1)).rotate([0, 0, lock.turn]));
      const notch = colour ? fronts(lying(S.pill_room), lug - out, PAST) : fronts(outline(lying(), S.line), -S.cut, PAST), top = z.rim - S.step_down;
      const core = colour ? join(spun([[0, step - PAST], [lug, step - PAST], [lug, top - S.step_edge], [lug - S.step_edge, top], [0, top]]), around(partOf(snap(lug), ...S.snap_at))) : cut(spun([[0, step - PAST], [inner, step - PAST], [inner, z.rim], [0, z.rim]]), mark);
      const body = own(own(cut(spun([[0, 0], ...soft(S.bedded, out, 0, 1), ...lip(out, step, 1), [0, step]]), grips(), notch, mark).simplify(S.fine)).trimByPlane([0, 0, -1], -step)), high = spun([[0, step - PAST], [neck, step - PAST], [neck, z.deck - S.lead], [neck - S.lead, z.deck], [0, z.deck]]), inside = neck - PAST, post = z.lug - S.post_down;
      const lugs = around(partOf([[inside, z.lug], [lug - S.lug_edge, z.lug], [lug, z.lug - S.lug_edge], [lug, z.lug - S.land], [neck, z.slope], [inside, z.slope]], free, 120)), posts = around(partOf([[inside, post], [lug, post], [lug, z.rim - .5], [inside, z.rim - .5]], 120 - S.post, 120));
      const t = S.ridge_top / 2 + S.play + S.ridge - S.deep, groove = spun([[S.r_ridge - t - S.deep - .1, -.1], [S.r_ridge + t + S.deep + .1, -.1], [S.r_ridge + t, S.deep], [S.r_ridge - t, S.deep]]), h = hole / 2, wide = S.lead + .5, drill = turned([[0, z.floor], [h, z.floor], [h, z.deck - S.lead], [h + wide, z.deck + .5], [0, z.deck + .5]], sides);
      const places = holes.map(p => p.map(v => v - across / 2)); return join(cut(join(cut(join(body, core, high, lugs, posts), around(pocket())), around(tongue())), groove, copies(drill, places)), copies(own(turned(seat, sides).translate([0, 0, z.floor - S.lap])), places));
    }

    // ------------------------------------------------ the lid, and what lies in its top
    const roof = z.top - S.recess, b = S.bar / 2;
    function hollow() {                                // two halves with the bar between them, its edges undercut
      const r = S.r_inlay, held = roof + S.under_it + S.ledge, half = more => flat.both(disc(r + more), rect(b - more, -FAR, FAR, FAR)), long = sqrt(r ** 2 - b ** 2) - S.short.bar, lap = S.under_bar;
      const man = join(raised(half(0), roof, z.top + PAST), hull([[0, z.top - S.mouth], [S.mouth, z.top], [S.mouth, z.top + PAST]].flatMap(([more, z]) => half(more).toPolygons()[0].map(([x, y]) => [x, y, z]))), hull([-1, 1].flatMap(y => [[b + .5, roof], [b, roof], [b - lap, roof + lap], [b - lap, held], [b + .5, held]].map(([x, z]) => [x, y * long, z]))));
      return own(join(man, own(man.rotate([0, 0, 180]))).trimByPlane([0, 0, 1], roof));
    }
    function inlay() {
      const low = roof + S.under_it, top = z.top - S.low, edge = b + S.round_it, r = S.r_inlay - S.round_it, up = S.ridge_top / 2 + S.low + S.ridge, held = low + S.ledge - .1, mid = S.r_ridge, t = S.ridge_top / 2, tip = sqrt(r ** 2 - edge ** 2), long = tip - S.short.half, hook = S.hook;
      const plate = spun([[0, low], [r - S.bevel, low], [r, low + S.bevel], [r, top], [0, top]]), rim = both(spun([[mid - up, top], [mid + up, top], [mid + t, z.high], [mid - t, z.high]]), raised(disc(r), 0, 2 * FAR));
      const cuts = [[[1, 0, 0], edge], [[1, 0, -1], (edge - top) / Math.SQRT2], [[0, 1, 0], S.ends - tip], [[0, -1, 0], S.ends - tip]].reduce((man, plane) => own(man.trimByPlane(...plane)), join(plate, rim));
      const half = join(cuts, hull([-1, 1].flatMap(y => [[.5, low], [0, low], [-hook, low + hook], [-hook, held], [.5, held]].map(([x, z]) => [edge + x, y * long, z])))); return join(half, own(half.rotate([0, 0, 180])));
    }
    function lid() {
      const { skirt, inside, foam } = r, up = z.deck + S.room_in.over, { corner } = S.room_in, over = z.ceiling, name = label();
      const room = spun([[0, z.rim - PAST], [skirt, z.rim - PAST], [skirt, up], [inside, up + skirt - inside], [inside, over - corner], [inside - corner, over], ...(foam ? [[foam, over], [foam, over + S.foam], [0, over + S.foam]] : [[0, over]])]), tip = neck + S.clear, y = z.slope + S.clear - S.up, low = y - S.lid_land;
      const shell = own(cut(spun([[0, z.rim], ...rev(lip(out, z.rim, -1)), ...rev(soft(S.bedded, out, z.top, -1)), [0, z.top]]), grips(), marks(), ...(name ? [name] : [])).simplify(S.fine)), lugs = around(partOf([[tip + S.lug_edge, low], [skirt + .5, low], [skirt + .5, y + S.lug + .5], [tip, y], [tip, low + S.lug_edge]], 120 - S.post - lock.lug, 120 - S.post));
      return own(own(join(cut(shell, hollow(), room), lugs).simplify(S.fine)).trimByPlane([0, 0, 1], z.rim));
    }
    function ring() {                                  // deep in the seam; its three pills come out to the wall
      const inner = lug + S.ring_fit, far = out - S.seam, low = z.rim - S.ring_h, e = S.ring_edge, mid = (low + z.rim) / 2, d = S.snap + S.snap_room, front = lying(), plate = cut(spun([[inner + e, low], [far, low], [far, z.rim], [inner + e, z.rim], [inner, z.rim - e], [inner, low + e]]), spun([[inner - PAST, mid - d - PAST], [inner + d, mid], [inner - PAST, mid + d + PAST]]));
      const pill = join(raised(front, inner - out, -e), hull([raised(front, -e - .01, -e), raised(grow(front, -e), -.01, 0)])); return join(plate, around(bent(pill, out, -90, 1)));
    }

    // ------------------------------------------------ as they print: each on the bed, its corner at 0, 0; over: on its top
    function part(id, name, man, over, more) {
      const way = over ? own(man.rotate([180, 0, 0])) : man, { min: [x, y, low] } = way.boundingBox(), half = across / 2; return whole(id, name, own(way.translate([-x, -y, -low])), { ...more, turn: [over ? 180 : 0, 0, 0], at: over ? [half + x, half - y, -low] : [half + x, half + y, low] });
    }
    const shut = lid(), foot = base(colour), plain = colour ? base(false) : foot, { inside, under, floor, over } = S.lock_test, test = { group: "test" }, tall = z.deck + PAST, low = max(z.rim - S.tongue_low - end - root - under, z.floor + floor);
    return [part("base", "Base", foot), part("lid", "Lid", shut, true), part("inlay", "Lid’s inlay, two halves", inlay(), false, { pieces: 2 }), ...(colour ? [part("ring", "Accent ring", ring(), true)] : []),
      part("lock-test-base", "Lock test, the base’s half", own(both(plain, spun([[neck - inside, 0], [out + PAST, 0], [out + PAST, tall], [neck - inside, tall]])).trimByPlane([0, 0, 1], low)), false, test), part("lock-test-lid", "Lock test, the lid’s half", own(shut.trimByPlane([0, 0, -1], -(z.deck + over))), true, test)];
  };
}
if (typeof module !== "undefined") module.exports = canMaker;
