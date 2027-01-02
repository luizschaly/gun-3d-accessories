"use strict";
// The shapes of our stackable tray in any size: the parts for a plan of fit-tray.js, made in the worker of make.js, which gives the tools. They are those of products/cartridge-inserts/generator/ (geometry.py, layout.py, build.py, foam.py), written again with the numbers that its custom.py exports: change both together.
// At today's size they are the same parts, which tools/custom_test.js checks. Nothing of it has been printed in another size, and today's fits are untested too
// Parts: tray; with a silica cassette also cassette and cassette-lid; rail, the two columns that stand at one end; under foam pad, the sheet to cut both pads by, and foam-pad, both as they lie, only to be shown. x is across the tray, y from its front end, z from its underside
function trayMaker({ own, join, less, flat, raised, cone, prism, copies, solids, known, line, say, whole, drawing }) {
  const PAST = 1, HAIR = 1e-9, TOUCH = .003, ROOT3 = Math.sqrt(3), COARSE = { sides: 24, step: Infinity, steps: 3 };      // PAST: how far a cutter goes on outside; TOUCH: half the least gap that a hollow may have; COARSE: the faces of a round hole and of a bevel, for the model that is soon there
  const { rect, circle, hexagon, round, chamfered, grow, both, move } = flat;
  const put = (man, at, turn) => own((turn ? own(man.rotate(turn)) : man).translate(at));

  return function tray(plan, { sizes, calibers }, kit, fine) {
    const { cal, count, size: [w, d, h], holes, supports, pinsAt, cassettes, middle, pads, posts, deck } = plan, own1 = calibers[cal.id], { body, pocket, stand, foam, cassette, rail, name } = sizes, { lap } = body, face = fine ? body : COARSE;
    const disc = (r, x = 0, y = 0) => circle(r, x, y, face.sides), hole = (more, x = 0, y = 0) => hexagon(own1.hole + 2 * more, x, y, 30), tip = own1.hole / ROOT3, label = cal.label || cal.name;
    const words = (text, ...size) => { if (known(text)) return line(text, ...size); say("The name has a character that can’t be cut here."); return null; };
    const pin = (x, y, z0, z1) => prism(disc(stand.pin_r, x, y), z0, z1, { top: stand.tip }, face);
    const ends = supports.flat(), pins = [pinsAt, d - pinsAt, ...(middle ? [d / 2] : [])].flatMap(y => ends.map(x => [x, y])), clear = shape => grow(grow(shape, -TOUCH), TOUCH), feet = cassettes.flatMap(x => [-1, 1].map(side => [x + side * (pocket.long - cassette.block) / 2, d / 2]));      // pins: the tray's own, with the columns' under each; feet: where only a cassette's come in from below
    const free = own1.pitch - h;                       // from this tray to the one on it

    // ------------------------------------------------ from above: the outline with its flutes, the deck with the notches too, the cassettes' pockets, the pads' recess
    const { flute, notch } = body, flutes = [[flute.end, d / 2 - flute.middle], [d / 2 + flute.middle, d - flute.end]].flatMap(([a, b]) => { const out = []; for (let y = a; y + flute.wide <= b; y += flute.pitch) out.push(rect(-PAST, y, flute.deep, y + flute.wide), rect(w - flute.deep, y, w + PAST, y + flute.wide)); return out; });
    const outline = flat.less(chamfered(w, d, body.corner), flat.join(flutes)), out = notch.mouth + PAST * (notch.mouth - notch.foot) / notch.deep, left = [[-PAST, -out], [0, -notch.mouth], [notch.deep, -notch.foot], [notch.deep, notch.foot], [0, notch.mouth], [-PAST, out]].map(([x, y]) => [x, d / 2 + y]);
    const notches = flat.of([left, left.map(([x, y]) => [w - x, y]).reverse()]), top = grow(grow(flat.less(outline, notches), -notch.round), notch.round);
    const room = flat.join(cassettes.map(x => grow(round(pocket.long, pocket.wide, cassette.corner, x - pocket.long / 2, (d - pocket.wide) / 2), pocket.play)));
    const skin = grow(top, -foam.rim), regions = pads.map(([x0, y0, x1, y1]) => both(skin, rect(x0, y0, x1, y1))), recess = flat.join(regions), light = deck === "light", under = h - foam.recess;      // under: how high the pads lie
    const solid = light && flat.join([recess, both(grow(recess, foam.out + foam.solid.out), grow(top, -foam.solid.edge))]);      // a light deck's floor; round the pads it is solid up to them, or the recess's edge would end over air

    // ------------------------------------------------ what is hollow under the deck: all but a skin, walls round the notches, a tube round each hole, ribs, and a boss for each pin from below. Open at the underside
    function hollows() {
      const { core } = body, { windows: win } = core, ribs = []; for (let x = core.rib_pitch; x < w; x += core.rib_pitch) ribs.push(rect(x - core.rib / 2, -PAST, x + core.rib / 2, d + PAST)); for (let y = core.rib_pitch; y < d; y += core.rib_pitch) ribs.push(rect(-PAST, y - core.rib / 2, w + PAST, y + core.rib / 2));
      const all = [grow(notches, core.notch_wall), flat.join(holes.map(([x, y]) => hole(core.tube, x, y))), flat.join(ribs)].reduce(flat.less, grow(outline, -core.skin)), plain = grow(grow(all, -core.sliver), core.sliver);      // none narrower than twice a sliver
      const full = flat.join([...pins, ...feet].map(([x, y]) => disc(stand.boss_r, x, y)).concat(light ? recess : [])), lower = flat.join([cassettes.length && grow(room, pocket.smooth), pads.length && grow(recess, foam.out)].filter(Boolean));      // lower: under the pockets and the pads they end lower
      const high = h - own1.deck, low = Math.min(high, cassettes.length ? h - pocket.deep - name.deep - pocket.under : high, pads.length ? under - foam.under : high), from = own1.floor + win.cup, to = h - win.under - win.collar, hollow = flat.less(plain, full);
     
      const above = flat.less(hollow, lower), list = [[clear(hollow), -PAST, low], [clear(above), -PAST, high]]; if (to > from + 1) list.push([clear(flat.join([above, flat.less(both(windows(win, core.tube), grow(plain, core.tube + win.near)), full)])), from, to]);      // clear: where two edges only touch there is a little plastic, or the tray would be open along that line
      return list.filter(([shape]) => !shape.isEmpty()).map(a => raised(...a));
    }
    // Windows from the holes into the hollows, one towards each of win.angles, but not where the next hole's tube is. Holes whose neighbours lie alike have the same ones
    function windows(win, tube) {
      const reach = tip + tube + win.out, wedge = mid => [[0, 0], ...Array.from({ length: 16 }, (_, i) => { const a = (mid - win.half + 2 * win.half * i / 15) * Math.PI / 180; return [reach * Math.cos(a), reach * Math.sin(a)]; })], petals = both(flat.of(win.angles.map(wedge)), hole(tube + win.past)), known = new Map();
      const near = ([x, y]) => holes.map(([u, v]) => [u - x, v - y]).filter(([u, v]) => (u || v) && u * u + v * v < (2 * own1.hole + 4) ** 2), cut = around => around.length ? flat.less(petals, flat.join(around.map(([u, v]) => hole(tube + win.out, u, v)))) : petals;
      return flat.join(holes.map(at => { const around = near(at), key = around.map(p => p.map(v => v.toFixed(5))).join(" "); if (!known.has(key)) known.set(key, cut(around)); return move(known.get(key), ...at); }));
    }

    // ------------------------------------------------ the knurl: pyramids cut into the deck, in rows by turns half a step aside, clear of the holes, the edge and smooth
    function knurl(smooth) {
      const { pitch, depth, cell, border, keep } = body.knurl, where = grow(flat.less(grow(top, -border), flat.join([...holes.map(([x, y]) => hole(body.lead + keep, x, y)), smooth])), -cell); if (where.isEmpty()) return [];
      const { min: [x0, y0], max: [x1, y1] } = where.bounds(), edges = where.toPolygons().flatMap(loop => loop.map((p, i) => [p, loop[(i + 1) % loop.length]])), spots = [], gone = (x, y) => pads.some(([a, b, c, e]) => x > a + cell && x < c - cell && y > b + cell && y < e - cell && Math.min(x, w - x) > notch.deep + foam.rim + cell);      // gone: over a pad there is no deck
      for (let row = 0, y = y0; y <= y1; row++, y += pitch / 2) {
        const across = edges.filter(([a, b]) => a[1] >= y !== b[1] >= y).map(([a, b]) => [a[0] + (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]), b[1] >= y]).sort((a, b) => a[0] - b[0]);      // where the row enters and leaves
        for (let i = row % 2 / 2, x; (x = x0 + i * pitch) <= x1 + HAIR; i++) if (across.filter(([at, up]) => up ? x <= at : x < at).length % 2 && !gone(x, y)) spots.push([x, y]);
      }
      const over = Math.min(.05, depth * (.99 * pitch / 2 / cell - 1));      // no higher than that over the deck, or one touches the next
      return spots.length ? [copies(cone(h - depth, h + over, 0, cell * (depth + over) / depth, 4), spots)] : [];
    }

    // ------------------------------------------------ the tray
    function itself() {
      const drill = join(own(join(cone(h - own1.depth, h + PAST, tip, tip, 6), cone(h - body.lead, h + lap, tip, tip + (body.lead + lap) * 2 / ROOT3, 6)).rotate([0, 0, 30])), cone(-PAST, h + PAST, own1.opening / 2, own1.opening / 2, face.sides));
      const wide = Math.min(name.wide, w - 2 * sizes.band.beside), plate = chamfered(wide, sizes.band.high, name.corner, (w - wide) / 2, (d - sizes.band.high) / 2), smooth = cassettes.length ? grow(room, pocket.smooth) : grow(plate, name.smooth);
      const cutters = [copies(drill, holes), ...hollows(), copies(cone(-PAST, stand.hole_h, stand.hole_r, stand.hole_r, face.sides), [...pins, ...feet])];
      const end = words(`${label} · ${count}`, own1.letters, w - 2 * body.ends.margin, true), flag = end && own(raised(end, -body.ends.deep, PAST).rotate([90, 0, 0])), z = (h + notch.floor) / 2; if (end) cutters.push(put(flag, [w / 2, 0, z]), put(flag, [w / 2, d, z], [0, 0, 180]));
      const said = cassettes.length ? words(label, name.high, name.widest) : words(label, sizes.band.name, wide - 2 * sizes.band.margin), from = h - (cassettes.length ? pocket.deep : 0), tall = said && !said.isEmpty() ? said.bounds().max[1] - said.bounds().min[1] : 0;
      if (cassettes.length) cutters.push(raised(room, h - pocket.deep, h + PAST)); if (cassettes.length || tall >= sizes.band.least) for (const x of cassettes.length ? cassettes : [w / 2]) if (said) cutters.push(raised(move(said, x, d / 2), from - name.deep, h + PAST));
      if (fine) cutters.push(...knurl(smooth)); if (pads.length) cutters.push(raised(recess, light ? -PAST : under, h + PAST));
      const man = less(join(prism(outline, 0, notch.floor + lap, { bottom: body.edge }, face), prism(top, notch.floor, h, { top: own1.edge }, face)), ...cutters), on = pins.map(([x, y]) => pin(x, y, h - stand.pin_in, h + stand.pin_h));
      const floor = h - own1.depth; if (light) on.push(raised(flat.less(solid, flat.join(holes.map(([x, y]) => disc(own1.opening / 2, x, y)))), 0, floor), raised(flat.less(solid, recess), 0, under), ...posts.map(([x, y, r]) => raised(circle(r, x, y, 32), floor - lap, under)));
      return join(man, ...on);
    }

    // ------------------------------------------------ the silica cassette, its left front corner at 0, 0, standing on z = 0; cassette() in geometry.py
    function silica() {
      const { wall, corner, block, gap, lip, slot, vents, name: title } = cassette, [l, b] = [pocket.long, pocket.wide], high = free + pocket.deep, rim = high - cassette.plate, outer = round(l, b, corner), blocks = [rect(0, -PAST, block, b + PAST), rect(l - block, -PAST, l, b + PAST)];
      const cav = grow(grow(flat.less(grow(outer, -wall), flat.join(blocks)), -.01), .01), mid = rect(block + gap, -PAST, l - block - gap, b + PAST), cutters = [raised(cav, cassette.floor, rim + PAST)], long = Math.min(rim - slot.less, slot.most), row = (from, to, wide, step) => { const n = Math.floor((to - from - wide) / step) + 1; return Array.from({ length: Math.max(0, n) }, (_, i) => (from + to) / 2 + (i - (n - 1) / 2) * step); };
      if (rim > slot.least && long >= 2) {             // the slots in both long walls
        const z = (slot.low + rim - slot.high) / 2, box = (x, y0, y1) => [z - long / 2, z + long / 2].map(at => [[x - slot.wide / 2, y0, at], [x + slot.wide / 2, y0, at], [x + slot.wide / 2, y1, at], [x - slot.wide / 2, y1, at]]);
        cutters.push(solids(row(block + slot.end, l - block - slot.end, slot.wide, slot.pitch).flatMap(x => [box(x, -PAST, 2 * wall), box(x, b - 2 * wall, b + PAST)])));
      }
      const box = join(less(prism(outer, 0, rim, { bottom: cassette.edge }, face), ...cutters), raised(flat.less(outer, grow(mid, gap, "Miter")), rim - lap, high), ...[block / 2, l - block / 2].map(x => pin(x, b / 2, high - lap, high + rail.pin_h)));
      const ring = flat.less(grow(cav, -lip.play), grow(cav, -lip.play - lip.thick)), said = words(label, Math.min(title.high, b - title.less), title.widest), inner = flat.less(grow(cav, -vents.inside), round(title.free, b, 2, (l - title.free) / 2, 0)), { min, max } = inner.bounds();
      const holes = row(min[0], max[0], vents.wide, vents.px).flatMap(x => row(min[1], max[1], vents.long, vents.py).map(y => rect(x - vents.wide / 2, y - vents.long / 2, x + vents.wide / 2, y + vents.long / 2))).filter(one => flat.less(one, inner).area() < 1e-6);
      const lid = less(join(prism(both(outer, mid), rim, high, { top: cassette.lid_edge }, face), raised(ring, rim - lip.deep, rim + lap)), ...(said ? [raised(move(said, l / 2, b / 2), high - title.deep, high + PAST)] : []), raised(flat.join(holes), rim - lip.deep - PAST, high + PAST));
      const at = (x, y, z) => cassettes.map(mid => [mid - l / 2 + x, (d - b) / 2 + y, h - pocket.deep + z]), { min: [x0, y0, z0], max: [, y1] } = lid.boundingBox(), many = { qty: cassettes.length };
      return [whole("cassette", "Silica cassette", box, { ...many, places: at(0, 0, 0) }), whole("cassette-lid", "Cassette lid", put(lid, [-x0, y1, high], [180, 0, 0]), { ...many, turn: [180, 0, 0], places: at(x0, y1, high) })];      // the lid prints with its plate on the bed
    }
    // ------------------------------------------------ the columns: one over each pin of a pair, and a rail that ties them
    function columns() {
      const [a, b] = supports[0], x0 = own1.column / ROOT3, y0 = own1.column / 2, two = [x0, x0 + b - a];
      const man = less(join(...two.map(x => raised(hexagon(own1.column, x, y0), 0, free)), raised(rect(two[0], y0 - rail.wide / 2, two[1], y0 + rail.wide / 2), 0, rail.high)), copies(cone(-PAST, rail.socket_h, rail.socket_r, rail.socket_r, face.sides), two.map(x => [x, y0])));
      const places = [pinsAt, d - pinsAt, ...(middle ? [d / 2] : [])].flatMap(y => supports.map(([x]) => [x - x0, y - y0, h])); return whole("rail", "Rail columns", join(man, ...two.map(x => pin(x, y0, free - lap, free + rail.pin_h))), { qty: places.length, places });
    }
    // ------------------------------------------------ both pads side by side, and under them a strip to try the fit; foam-pads in build_foam.py
    const cuts = () => regions.map(region => flat.less(grow(region, -foam.play), flat.join(holes.map(([x, y]) => circle(own1.pad / 2, x, y, body.sides)))));
    function sheet() {
      const { sheet: s, thick } = foam, { size: [wide, high], holes: tries } = own1.strip, [front, back] = cuts(), [a, b] = [front, back].map(shape => shape.bounds()), x0 = a.min[0], low = a.min[1] - high - s.apart;
      const strip = flat.less(round(wide, high, s.corner), flat.join(tries.map(([x, y, across]) => circle(across / 2, x, y, body.sides)))), dias = flat.join(tries.map(([x, , across]) => move(line(across.toFixed(2), s.dia), x, high - s.dia_down))), said = words(`${label} pads ${own1.pad.toFixed(2)} ${thick} mm closed-cell foam`, s.line);
      const all = [[front, true], [move(back, w + s.beside - b.min[0] + x0, a.min[1] - b.min[1]), true], [move(strip, x0, low), true], [move(dias, x0, low), false], ...(said ? [[move(said, x0 + w + s.beside / 2, low - s.line_down), false]] : [])];
      const note = `${cal.name}: the front pad, the back one and a fit strip, 1:1, for ${thick} mm (1/4 in) closed-cell polyethylene (XLPE) or EVA foam. Pad holes drawn ${own1.pad.toFixed(2)} mm; the cut widens them by its kerf. Cut and try the fit strip first.`;
      return { id: "pad", name: "Foam pads", qty: 1, group: "set", file: "foam-pads.svg", at: [0, 0, under], turn: [0, 0, 0], cut: drawing(all, s.edge, note) };
    }
    return [whole("tray", "Tray", itself()), ...(cassettes.length ? silica() : []), columns(), ...(pads.length ? [sheet(), whole("foam-pad", "Foam pads", raised(flat.join(cuts()), under, under + foam.thick), { group: "view", pieces: 0 })] : [])];
  };
}
if (typeof module !== "undefined") module.exports = trayMaker;
