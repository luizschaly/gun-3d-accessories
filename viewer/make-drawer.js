"use strict";
// The shapes of our current slider in any size: a drawer, its frame and what a column of them needs, for a plan of fit-drawer.js, made in the worker of make.js, which gives the tools. They are those of products/cartridge-slider/generator/ (drawer.py, front.py and the rest).
// Most of it comes from the generator as it is, in the kit (kit.py): its parts before anything is cut by the size, and the cutters beside them. Another size only moves their corners: what lies beyond a plane goes on by what a frame is more, so what crosses it gets longer. Then they are cut.
// The rest is made anew, for it goes by the holes, the caliber or the size in other ways: the tray behind its front end, hole deck, foam pad, vents, the cassette's slots, the pull front and all letters. The numbers are custom.json's (custom.py there), sizes.made; what is done with them is written again here: change both together
// data: custom.json, kit: kit.gz unpacked. Parts, in the order of plan.beds, and last the pad's sheet: group "set", a drawer with its frame, two of each for two drawers; group "column": base, cover, wall tie and pin, which a whole column needs once. Coordinates here are module.py's: the lowest drawer's, shut
// At the ready-made size they are the ready-made parts, which tools/custom_test.js checks. Nothing of it has been printed in any size
function drawerMaker({ own, join, both: shared, less, flat, raised, turned, hull, given, cone, copies, known, line, say, whole, drawing }) {
  const PAST = 1, LAP = .01, TOUCH = .05, HAIR = 1e-6, ROOT3 = Math.sqrt(3), STRAIGHT = .01, COARSE = 20;      // PAST: how far a cutter goes on outside; LAP: how far one piece reaches into the next; TOUCH: a hole's lead-in goes on so little over the deck, for further up two would meet; STRAIGHT: mm² that may be seen, for a kit's corners are rounded; COARSE: the sides of a round hole, for the model that is soon there
  const NAMES = { frame: "Frame", divider: "Divider", runner: "Runner", "runner-stop": "Runner's stop", "runner-spring": "Runner's spring", tray: "Tray", "hole-deck": "Hole deck", "silica-cassette": "Silica cassette", "silica-cassette-lid": "Silica cassette's lid", "front-knob": "Knob front", "front-pull": "Pull front",
    knob: "Knob", "knob-bar": "Knob's bar", "knob-roof": "Knob's roof", "knob-cam": "Knob's cam", "bolt-left": "Bolt", "bolt-right": "Bolt", "card-knob": "Card", "card-pull": "Card", clip: "Clip", base: "Base", "cover-plain": "Cover", tie: "Wall tie", pin: "Pin" }, COLUMN = ["base", "cover-plain", "tie", "pin"];
  const { rect, circle, hexagon, round, grow, move } = flat;
  const alongX = (shape, x0, x1) => own(raised(shape, x0, x1).rotate([90, 0, 90])), alongY = (shape, y0, y1) => own(raised(shape, -y1, -y0).rotate([90, 0, 0]));      // what is drawn in y, z or in x, z
  const block = (x0, y0, x1, y1, z0, z1) => raised(rect(x0, y0, x1, y1), z0, z1), box = (x0, y0, x1, y1, z) => [[x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z]];
  const loft = (...stations) => hull(stations.flatMap(([y, [x0, z0, x1, z1]]) => [[x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1]])), into = ([x0, z0, x1, z1], by) => [x0 + by, z0 + by, x1 - by, z1 - by];      // the convex solid through rectangles that stand at y; and one so much smaller all round
  const bounds = shape => { const { min, max } = shape.bounds(); return [...min, ...max]; }, far = ([a, b], [x, y]) => Math.hypot(a - x, b - y);

  // ------------------------------------------------------------------ the kit
  let had = null;                                      // {told, raw, pieces}: unpacked once
  // {name: {at: its corners, mm, tri, told}}; the triangles' corners are written as how far they are under the highest so far and one more
  function unpacked(told, raw) {
    if (had?.told === told && had.raw === raw) return had.pieces; const view = new DataView(raw.buffer, raw.byteOffset, raw.byteLength), pieces = {};
    for (const [name, k] of Object.entries(told)) {
      const at = new Float64Array(k.corners * 3), tri = new Uint32Array(k.triangles * 3); let p = k.at, high = 0;
      for (let i = 0; i < at.length; i++, p += 4) at[i] = k.off[i % 3] + k.step * view.getInt32(p, true); for (let i = 0; i < tri.length; i++, p += 2) { const less = view.getUint16(p, true); tri[i] = high - less; if (!less) high++; }
      const wrong = crossing(k, at, tri); if (wrong) throw new Error(`the kit's ${name} is not the same on both sides of ${wrong}`); pieces[name] = { at, tri, told: k };
    }
    had = { told, raw, pieces }; return pieces;
  }
  // The first plane that a piece can't be lengthened at: a triangle that crosses it has to go straight on through it, so that from along the axis nothing of it is seen. Or ""
  function crossing(k, at, tri) {
    for (const [axis, name] of ["x", "y", "z"].entries()) for (const [where] of k.grow[name] || []) for (let i = 0; i < tri.length; i += 3) {
      const [a, b, c] = [0, 1, 2].map(j => 3 * tri[i + j]), over = [a, b, c].filter(p => at[p + axis] > where).length; if (!over || over === 3) continue;
      const [p, q] = [(axis + 1) % 3, (axis + 2) % 3], seen = ((at[b + p] - at[a + p]) * (at[c + q] - at[a + q]) - (at[b + q] - at[a + q]) * (at[c + p] - at[a + p])) / 2;
      if (Math.abs(seen) > STRAIGHT) return `${name} ${where}`;
    }
    return "";
  }
  // {name: the piece in the plan's size}: by is what each share in "move" and "grow" goes by
  function fitted({ at, tri, told }, by, name) {
    const share = of => Object.entries(of).reduce((sum, [k, times]) => sum + by[k] * times, 0), P = new Float32Array(at.length);
    for (const [axis, way] of ["x", "y", "z"].entries()) {
      const move = share(told.move[way] || {}), planes = (told.grow[way] || []).map(([where, of]) => [where, share(of)]); for (const [where, more] of planes) if (more < 0) for (let i = axis; i < at.length; i += 3) if (at[i] > where && at[i] < where - more) throw new Error(`the kit's ${name} can't get so short`);
      for (let i = axis; i < at.length; i += 3) P[i] = at[i] + move + planes.reduce((sum, [where, more]) => at[i] > where ? sum + more : sum, 0);
    }
    return given(P, tri);
  }

  return function drawer(plan, { sizes, calibers, kit: told }, raw, fine) {
    const { cal, bay, front, silica, drawers, stretch: { dw, dd, dh, joint }, frame: [, , h] } = plan, { made, travel, today, up } = sizes, own1 = calibers[cal.id], foam = plan.deck === "foam", two = drawers > 1, size = bay === "low" ? "small" : "tall", sides = fine ? made.sides : COARSE;
    const pieces = unpacked(told, raw), by = { dw, dd, dh, top: h - today[2], runner: joint[0] - travel.each, tray: joint[1] - travel.each, first: joint[2] - travel.first }, piece = name => fitted(pieces[name], by, name), sized = name => piece(name.replace("BAY", size));
    const wide = made.tray.wide + dw, middle = wide / 2, mirrored = man => own(own(man.mirror([1, 0, 0])).translate([wide, 0, 0])), pair = man => [man, mirrored(man)];      // what is drawn on the left, on both sides
    const grown = ([at, ...shares]) => at + shares.reduce((sum, of, i) => sum + of * [dw, dd, dh][i], 0), holes = plan.holes.map(([x, y]) => [x + sizes.at[0], y + sizes.at[1]]), label = (cal.label || cal.name).toUpperCase();
    const { tray: t, deck: d, pad: p, says } = made, high = own1.high, rest = foam ? high - p.recess : high - d.under - own1.deck, wellFrom = silica ? t.well.silica : t.well.bare, wellTo = t.well.to + dd;      // rest: the underside of the hole deck or the pad
    let unwritten = false; const words = (type, text, cap, widest = Infinity) => { if (known(text, type)) return line(text, cap, widest, false, type); if (!unwritten) say("The name has a character that can’t be cut here."); unwritten = true; return null; };      // said once, though the card and the pad's sheet both have it

    // ------------------------------------------------ the tray: its front end from the kit, all behind it anew
    // Where the rounds stand, and the deck or the pad over them. Without the cassette it goes up to the tray's front, and is narrower in the two corners there, where the bolts' legs go
    const well = (() => {
      const all = rect(t.side, wellFrom, wide - t.side, wellTo); if (silica) return all; const [a, b] = t.corner, y = t.from, corner = [[-PAST, 0], [a, 0], [a, y], [b, y + a - b], [-PAST, y + a - b]];
      return flat.less(all, flat.of([corner, corner.map(([x, y]) => [wide - x, y]).reverse()]));
    })();
    // Its walls behind the front end, and the floor that goes on under those of the front end
    function shell() {
      const e = t.edge, back = t.back + dd, top = Math.max(t.high, high), face = grown(sizes.top[bay]), slope = t.slope[bay], down = t.room[0] + (face - top) / slope, sideTop = y => Math.max(t.high, face - slope * Math.max(0, y - t.room[0])), cs = pair(sized("tray-corner-BAY"));
      const line = [[t.from, 0], [back, 0], [back, top - e], [back - e, top], ...(down > t.from ? [[down, top], [t.from, sideTop(t.from)]] : [[t.from, top]])], over = Math.max(top, face) + PAST;
      const walls = shared(hull([...box(e, t.from, wide - e, back - e, 0), ...[e, over].flatMap(z => box(0, t.from, wide, back, z))]), alongX(flat.of([line]), 0, wide)), inside = raised(well, -PAST, over);
      if (!silica) return [less(walls, inside, ...cs), raised(flat.both(grow(well, t.lap, "Miter"), rect(0, 0, wide, t.end)), 0, own1.floor)];
      const [x0, x1, [y0, y1]] = [t.corner[0], wide - t.corner[0], t.room], lap = t.lap;      // the cassette's room; the wall between it and the rounds is only as high as the hole block, for the beads breathe over it
      return [less(walls, block(x0, y0, x1, y1, t.floor, over), inside, block(x0, y1 - PAST, x1, t.wall, high, over), ...cs), block(x0 - lap, y0 - lap, x1 + lap, y1 + lap, 0, t.floor)];
    }
    // The posts that carry the deck or the pad: [x, y, r]. In the widest gaps between three rounds that are all neighbours, the outermost first, or the pad's edges would hang; pad_posts() in the cartridge inserts' foam.py
    function posts() {
      if (silica && !dw && !dd && plan.each === own1.today.count) return own1.posts;      // the ready-made one's: of two places as good, the last bit of a number chose one in the generator
      const { r: [thin, thick], free, edge, apart, near, many } = made.post, n = holes.length, rim = cal.cartridge.rim_diameter / 2; let least = Infinity; for (let i = 0; i < n; i++) for (let j = 0; j < i; j++) least = Math.min(least, far(holes[i], holes[j]));
      const reach = least * (plan.layout.rows > many.rows ? many.near : near), beside = holes.map((a, i) => holes.map((b, j) => j).filter(j => j > i && far(a, holes[j]) <= reach)), spots = new Map(), mean = list => [0, 1].map(k => list.reduce((sum, q) => sum + q[k], 0) / list.length);
      beside.forEach((js, i) => js.forEach(j => beside[j].forEach(k => { if (js.includes(k)) { const c = mean([holes[i], holes[j], holes[k]]); spots.set(c.map(v => v.toFixed(2)).join(" "), c); } })));
      const centre = mean(holes), out = [], room = grow(well, -edge), first = [...spots.values()].map(c => [Math.round(far(c, centre) / HAIR), c]).sort(([a, c], [b, q]) => b - a || c[1] - q[1] || c[0] - q[0]);
      for (const [, c] of first) {
        if (out.some(q => far(q, c) < apart - HAIR)) continue; const r = Math.min(thick, holes.reduce((a, q) => Math.min(a, far(c, q)), Infinity) - rim - free);
        if (r >= thin && flat.less(circle(r, ...c, made.post.sides), room).area() <= HAIR) out.push([...c, r]);
      }
      return out;
    }
    // The bumps over a hole deck, on the walls in front of it and behind it: cut off where the tray ends
    function clicks() {
      const { out, wide: long, x, over } = d.click, z = rest + own1.deck + over + out / 2, bump = [[-LAP, z - out], [out, z], [-LAP, z + out]], ends = shared(alongX(flat.of([bump.map(([y, z]) => [wellFrom + y, z]), bump.map(([y, z]) => [wellTo - y, z]).reverse()]), -long / 2, long / 2), block(-long, 0, long, wellTo + PAST, 0, high));
      return [x, wide - x].map(at => own(ends.translate([at, 0, 0])));
    }
    function tray() {
      const ends = bay === "tall" ? less(piece("tray-front-tall"), piece("tray-slope")) : piece("tray-front-small"), { floor, stands, seat } = own1; let under = raised(well, 0, floor);      // the slope first, or it would take of the tray's sides too
      if (stands < floor) { const r = (seat[1][0] + seat[2][0] + 2 * seat[3][0]) / 4; under = less(under, copies(cone(stands, floor + PAST, r, r, sides), holes)); }      // a seat that is sunk into the floor stands in a pit, up to the middle of its wall
      const man = join(ends, ...shell(), under, copies(own(turned(seat, sides).translate([0, 0, stands])), holes), ...posts().map(([x, y, r]) => own(cone(floor - LAP, rest, r, r, made.post.sides).translate([x, y, 0]))), ...(foam ? [] : clicks()));
      return join(less(man, ...pair(piece("rail-room"))), ...pair(piece("rail")));
    }
    function deck() {
      const r = own1.hole / 2, top = high - d.under, hole = turned([[0, -own1.deck - PAST], [r, -own1.deck - PAST], [r, -d.lead], [r + d.lead + TOUCH, TOUCH], [0, TOUCH]], sides);
      return less(raised(grow(well, -d.play, "Miter"), rest, top), copies(own(hole.translate([0, 0, top])), holes));
    }

    // ------------------------------------------------ patterns, in x and z
    // Stripes that slant up to the right, as far as the field reaches, [how wide, from one to the next, their corners' radius]; what is left of one in a corner has to be worth it
    function stripes([x0, z0, x1, z1], [thick, step, r]) {
      const long = x1 - x0 + z1 - z0, n = Math.floor(long / step), all = own(flat.join(Array.from({ length: 2 * n + 1 }, (_, i) => rect(-long, (i - n) * step - thick / 2, long, (i - n) * step + thick / 2))).rotate(45)), [round, worth] = made.ends;
      const soft = grow(grow(flat.both(move(all, (x0 + x1) / 2, (z0 + z1) / 2), rect(x0, z0, x1, z1)), -r), r, "Round", round); return flat.join(soft.decompose().map(own).filter(one => one.area() > worth * thick ** 2));
    }
    // As many whole hexagons as go into the field, points up, every other row half a step aside
    function cells([x0, z0, x1, z1], [across, step]) {
      const rise = step * ROOT3 / 2, n = Math.floor((x1 - x0 - across) / step + .5), rows = Math.floor((z1 - z0 - 2 * across / ROOT3) / rise) + 1;
      return flat.join(Array.from({ length: rows }, (_, k) => Array.from({ length: n }, (_, i) => hexagon(across, (x0 + x1) / 2 + (i - (n - .5) / 2 + k % 2 / 2) * step, (z0 + z1) / 2 + (k - (rows - 1) / 2) * rise, 30))).flat());
    }

    // ------------------------------------------------ the knob front, and its card
    function vents() {
      const { x, hexagon: [r, step, rise], count, shows, stripe, out, deep } = made.vents, [n, rows] = [count[bay][0] + Math.floor(dw / 2 / step), count[bay][1] + Math.floor((dh + HAIR) / rise)], [, , low, top] = shows[bay];
      const all = flat.join(Array.from({ length: rows }, (_, j) => Array.from({ length: n }, (_, i) => hexagon(r * ROOT3, middle + x + (i + j % 2 / 2) * step, (low + top + dh) / 2 + (j - (rows - 1) / 2) * rise, 30))).flat()); return alongY(foam ? stripes(bounds(all), stripe) : all, -out - PAST, deep - out);
    }
    const knobFront = () => less(sized("front-knob-BAY"), ...pair(sized("tunnels-BAY")), sized("pockets-BAY"), sized("card-place-BAY"), vents());
    // A line for it, its left and lower edge at 0, 0, or null: each letter a little fatter, all round and up and down, and then moved apart, or its strokes would be too thin to print
    function written(text, { type, cap, fat, high, more }) {
      const shape = words(type, text, cap - 2 * (fat + high)); if (!shape) return null; const letters = shape.decompose().map(own).sort((a, b) => a.bounds().min[0] - b.bounds().min[0]).map((one, i) => grow(move(one, i * more, 0), fat, "Miter"));
      const all = flat.join(letters.flatMap(one => high ? [-high, 0, high].map(z => move(one, 0, z)) : [one])), [x0, z0] = bounds(all); return move(all, -x0, -z0);
    }
    // The name: in its bay's type; where the plate is too narrow for it, in the tall card's, which is narrower, and if that is too wide as well, lower; only its first word where the whole couldn't be read. knob_name() in front.py
    function knobName(text, room) {
      let how, name, wide; for (how of [says.name[bay], says.name.tall]) { name = written(text, how); if (!name) return null; wide = bounds(name)[2]; if (wide <= room) return name; }
      const { cap, fat, high, more } = how, fixed = 2 * fat + more * (text.replace(/ /g, "").length - 1), thick = 2 * (fat + high), lower = thick + (cap - thick) * (room - fixed) / (wide - fixed);      // of its width, what doesn't go by its height; and of its height
      return lower < says.least && text.includes(" ") ? knobName(text.trim().split(/\s+/)[0], room) : written(text, { ...how, cap: lower });
    }
    function knobCard() {
      const { x, z, y, room } = says.at[bay], said = [knobName(label, room), written(`${plan.each} rounds`, says.rounds)].flatMap((shape, i) => shape ? [move(shape, x, z[i])] : []); return join(sized("card-knob-BAY"), alongY(flat.join(said), y - says.deep, y + LAP));
    }

    // ------------------------------------------------ the pull front, and its card. Every rectangle here is [x0, z0, x1, z1]
    const { pull } = made, lip = grown(sizes.lip[bay]), head = (() => { const { bay: z, left, wide, high } = made.floor; return into([left, z, left + wide + dw, z + high[bay] + dh], pull.gap); })();      // head: its outline, in the bay
    function pullFront() {
      const { head: deep, edge, hood, in: less1, face: [face, soft], lip: [thick, tall, aside], strip: [y0, y1, channel], seat, card, bump } = pull, [x0, , x1] = head, nose = [x0 + aside, lip, x1 - aside, lip + tall], core = into(head, channel), flatOf = r => rect(...r);
      const body = join(loft([deep, into(head, edge)], [deep - edge, head], [0, head]), loft([0, head], [-less1, into(head, less1)], [face - hood, into(nose, -soft)], [-hood, into(nose, soft)]));
      const strip = less(alongY(flat.less(flatOf(into(head, -PAST)), flatOf(core)), y0 - channel, y1), loft([y0 - channel, head], [y0, core]));      // the seal's channel: its front wall slopes 45 degrees, for it prints over air
      const top = lip + seat.up, from = thick - hood, room = alongX(flat.of([[[-hood - 9, seat.sill], [seat.y, seat.sill], [seat.y, top], [from + seat.up, top], [from, lip], [-hood - 9, lip]]]), x0 + seat.in, x1 - seat.in);      // the card's seat, up behind the lip
      const back = seat.y - card - bump.play, low = seat.sill - bump.foot, tip = seat.sill + bump.high, ridge = flat.of([[[back + bump.lean, low], [back, tip], [back - bump.thick, tip], [back - bump.thick - bump.high - bump.foot, low]]]);      // and what keeps the card in it
      return less(join(less(body, strip, room), ...[-bump.x, bump.x].map(x => alongX(ridge, middle + x - bump.wide / 2, middle + x + bump.wide / 2))), sized("pockets-BAY"));
    }
    // The name on it: as high as its bay's, or as fits between the margins; only its first word where the whole couldn't be read
    function pullName(room) {
      const cap = says.cap[bay], all = words("pull", label, cap); if (!all) return null; const [a, , b] = bounds(all), least = cap * room / (b - a) < says.least;
      return words("pull", least ? label.trim().split(/\s+/)[0] : label, cap, room);
    }
    function pullCard() {
      const { seat, card, bevel } = pull, [aside, right, edge] = says.margin[bay], [x0, z0, x1, z1] = [head[0] + seat.in + seat.play, seat.sill, head[2] - seat.in - seat.play, lip + seat.up - seat.lift], y = seat.y - card, all = [x0, z0, x1, z1], tall = bay === "tall";
      const name = pullName(x1 - right - x0 - aside), [a, b, c, e] = name ? bounds(name) : [0, 0, -says.gap, 0], low = tall ? z0 + aside : (z0 + lip - (e - b)) / 2;      // without a name the pattern takes its place
      const field = tall ? [x0 + aside, low + e - b + says.gap, x1 - right, lip - edge] : [x0 + aside + c - a + says.gap, z0 + edge, x1 - right, lip - edge], hollows = foam ? stripes(field, says.rib) : cells(field, says.cell[bay]);
      const man = less(loft([y, all], [seat.y - bevel, all], [seat.y, into(all, bevel)]), ...(hollows.isEmpty() ? [] : [alongY(hollows, y - PAST, y + says.hollow)])); return name ? join(man, alongY(move(name, x0 + aside - a, low - b), y - says.deep, y + LAP)) : man;
    }

    // ------------------------------------------------ the silica cassette, its slots in rows with a band between them
    function cassette() {
      const { x: [x0, x], y, z: [z0, z], wide: thin, step, long: most, band } = told[`silica-cassette-${size}`].slots, high = z + dh - z0 + band, n = Math.floor((x + dw - x0 - thin) / step), rows = Math.ceil(high / (most + band)), long = high / rows - band;
      return less(sized("silica-cassette-BAY"), alongY(flat.join(Array.from({ length: n + 1 }, (_, i) => Array.from({ length: rows }, (_, r) => { const a = middle + (i - n / 2) * step - thin / 2, b = z0 + r * (long + band); return rect(a, b, a + thin, b + long); })).flat()), ...y));
    }

    // ------------------------------------------------ the pad and a strip to try the fit, true to size, y down as an SVG has it; pad_svg() in build.py
    const padShape = () => flat.less(grow(well, -p.play), flat.join(holes.map(([x, y]) => circle(own1.pad / 2, x, y, made.sides))));
    function sheet() {
      const { sheet: s, thick, hole } = p, { size: [w, h], holes: tries } = own1.strip, ring = (x, y, across) => circle(across / 2, x, y, made.sides), pad = padShape(), [x0, y0, x1] = bounds(pad), low = y0 - h - s.apart;
      const strip = flat.less(round(w, h, s.corner), flat.join(tries.map(at => ring(...at)))), dias = tries.map(([x, , across]) => move(line(across.toFixed(2), s.dia), x, h - s.dia_down)), said = words("", `${cal.label || cal.name} pad ${own1.pad.toFixed(2)} ${thick} mm closed-cell foam`, s.line);
      const all = [[pad, true], [move(strip, x0, low), true], [move(flat.join(dias), x0, low), false], ...(said ? [[move(said, (x0 + x1) / 2, low - s.line_down), false]] : [])];
      const note = `${cal.name}: the drawer's foam pad and a fit strip, 1:1, for ${thick} mm (1/4 in) closed-cell polyethylene (XLPE) or EVA foam. Pad holes drawn ${own1.pad.toFixed(2)} mm (${hole.toFixed(2)} x the ${cal.cartridge.case_base_diameter} mm case base); the cut widens them by its kerf. Cut and try the fit strip first.`;
      return drawing(all, s.edge, note);
    }

    // ------------------------------------------------ all of it: each part turned as it prints, and where it stands
    const grooves = piece("grooves"), clips = made.clips + dw / 2, KIT = { runner: "runner", "runner-stop": "runner-stop", "runner-spring": "runner-spring", clip: "clip", tie: "tie", pin: "pin", "silica-cassette-lid": "silica-cassette-lid-BAY", knob: "knob-BAY", "knob-bar": "knob-bar-BAY", "knob-roof": "knob-roof-BAY", "knob-cam": "knob-cam-BAY", "bolt-left": "bolt-BAY-left" };
    const MAKE = { frame: () => h < today[2] - HAIR ? less(piece("frame-low"), piece("lines-low"), grooves) : less(piece("frame"), piece("lines"), grooves, own(grooves.translate([0, 0, h / 2]))), divider: () => piece("divider"), tray, "hole-deck": deck, "silica-cassette": cassette, "front-knob": knobFront, "card-knob": knobCard, "front-pull": pullFront, "card-pull": pullCard,
      "bolt-right": () => mirrored(sized("bolt-BAY-left")), base: () => less(piece("base"), piece("foot-rooms")), "cover-plain": () => less(piece("cover-plain"), piece("tie-rooms")) };
    // What of a part is up when it prints: how it is turned for that, how back, and where a place goes then
    const TURN = { x: [[0, 90, 0], [0, -90, 0], ([x, y, z]) => [-z, y, x]], "-y": [[-90, 0, 0], [90, 0, 0], ([x, y, z]) => [x, -z, y]], y: [[90, 0, 0], [-90, 0, 0], ([x, y, z]) => [x, z, -y]], z: [[0, 0, 0], [0, 0, 0], at => at], "-z": [[180, 0, 0], [180, 0, 0], ([x, y, z]) => [x, -y, -z]] };
    const levels = two ? [0, h / 2] : [0], lift = at => at.map((v, k) => v - sizes.at[k] + 0);
    function part(id) {
      const man = MAKE[id] ? MAKE[id]() : sized(KIT[id]), [turn, back, backAt] = TURN[up[id]], lying = own(man.rotate(turn)), { min } = lying.boundingBox(), print = own(lying.translate(min.map(v => -v))), { min: [x0, y0, z0], max: [x1, , z1] } = man.boundingBox(), home = backAt(min);
      let at = [home], turns = [back];
      if (id === "clip") at = [-clips, clips].map(x => [home[0] + middle + x, home[1], home[2] + h + sizes.at[2]]);      // in the seam to the frame over this one
      else if (["runner", "runner-stop"].includes(id)) { at = [home, [wide - x1, y0, z1]]; turns = [back, [0, 90, 0]]; }      // the same on the right, upside down
      else if (id === "runner-spring") { at = [home, [home[0] + wide - x0 - x1, home[1], home[2]]]; turns = [back, back]; }      // the same on the right
      const many = id === "clip" || id === "frame" || id === "divider" || COLUMN.includes(id) ? [0] : levels, places = many.flatMap(z => at.map(a => lift([a[0], a[1], a[2] + z])));
      return whole(id, NAMES[id], print, { group: COLUMN.includes(id) ? "column" : "set", turn: back, at: places[0], qty: places.length, ...(places.length > 1 && { places }), ...(turns.some(t => t !== back) && { turns: many.flatMap(() => turns) }) });
    }
    // What is only shown, as it lies: the cords squeezed, the strip in its channel
    function shown() {
      const look = (id, name, man, each = true) => { const at = (each ? levels : [0]).map(z => lift([0, 0, z])); return whole(id, name, man, { group: "view", pieces: 0, qty: at.length, at: at[0], ...(at.length > 1 && { places: at }) }); };
      const seals = front === "knob" ? [look("cord", "Seal cord", sized("cord-BAY")), look("knob-cord", "Cord round the knob", sized("knob-cord-BAY"))] : [look("strip", "Seal strip", alongY(flat.less(rect(...into(head, -pull.gap)), rect(...into(head, pull.strip[2]))), ...pull.strip))];
      return [...seals, ...(two ? [look("divider-cords", "Cord in the divider’s ends", piece("divider-cords"), false)] : []), ...(foam ? [look("foam-pad", "Foam pad", raised(padShape(), rest, rest + p.thick))] : [])];
    }
    const parts = [...plan.beds.map(bed => part(bed.part)), ...shown()]; if (!foam) return parts;
    return [...parts, { id: "foam-pad", name: "Foam pad", qty: drawers, group: "set", file: "foam-pad.svg", at: lift([bounds(well)[0] + p.play, wellFrom + p.play, rest]), turn: [0, 0, 0], cut: sheet(), ...(two && { places: levels.map(z => lift([bounds(well)[0] + p.play, wellFrom + p.play, rest + z])) }) }];
  };
}
if (typeof module !== "undefined") module.exports = drawerMaker;
