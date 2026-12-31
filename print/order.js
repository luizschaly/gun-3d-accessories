"use strict";
// What an order comes to, in figures and in words: the plates, what is on each and what to set for it, what to buy, and the steps of its products with the plates their pieces are on. The page shows it (print/guide.js), and the files take a copy of it in words along.
// It needs print/parts.js, list.js and threemf.js, and no document. configs: {product: config}; rows: PrintList.all(); plates, unfit: Pack.plates()'s; settings: PrintList.settings(); shown: a colour's name for a reader; of: a product's
const Order = (() => {
  // ------------------------------------------------------------------ words
  const low = s => /^.[A-Z0-9]/.test(s) ? s : s[0].toLowerCase() + s.slice(1), up = s => s[0].toUpperCase() + s.slice(1), many = (n, one, more = one + "s") => `${n} ${n === 1 ? one : more}`, list = a => a.length < 2 ? a.join("") : a.slice(0, -1).join(", ") + " and " + a.at(-1);
  // More of one name, or null for one whose plural can't be known: with a comma, a number, an "of" or an 's in it ("Box, MISSED", "Post 1", "Front of a bay", "Knob's cam"), or that is one already ("Rail columns")
  function plural(name) {
    if (/[^a-z -]|\b(of|for|with|in|and)\b|(s|f|fe|man)$/i.test(name)) return null;
    return /foot$/i.test(name) ? name.replace(/oot$/, "eet") : /(x|z|ch|sh)$/i.test(name) ? name + "es" : /[^aeiou]y$/i.test(name) ? name.replace(/y$/, "ies") : name + "s";
  }
  // "2 frames", "1 frame", "2 × Rail columns". title: what the piece is called among all of the order, "Tray, 9mm Luger": "2 trays (9mm Luger)"
  function count(n, name, title = name) {
    const more = plural(name), tells = title.slice(name.length).replace(/^, /, "");
    return more === null || !title.startsWith(name) ? `${n} × ${title}` : `${n} ${low(n === 1 ? name : more)}${tells ? ` (${tells})` : ""}`;
  }
  const names = l => l.some(s => s.includes(",")) ? l.join("; ") : list(l);      // pieces' titles in a row: many have a comma of their own
  // The numbers in words: 1, 2, 3, 5 -> "1 to 3 and 5"
  function range(ns) { const runs = []; for (const n of ns) { const r = runs.at(-1); if (r && r[1] === n - 1) r[1] = n; else runs.push([n, n]); } return list(runs.flatMap(([a, b]) => b > a + 1 ? [`${a} to ${b}`] : b > a ? [String(a), String(b)] : [String(a)])); }
  const platesSay = ns => ns.length ? `${ns.length > 1 ? "plates" : "plate"} ${range(ns)}` : "";
  const hm = t => { t = Math.round(t); return t < 60 ? `${t} min` : t >= 600 ? `${Math.round(t / 60)} h` : `${Math.floor(t / 60)} h ${String(t % 60).padStart(2, "0")} min`; }, gramsSay = g => g < 1 ? "under 1 g" : Math.round(g) + " g";
  // The colours by their names, for a reader: "Light grey"; two of one name in the order have a number
  const plainName = c => up(ThreeMF.colourName(c).replace("-", " "));
  function colourNames(colors) { const n = {}, all = colors.map(plainName); return new Map(colors.map((c, i) => { const w = all[i]; n[w] = (n[w] || 0) + 1; return [c, all.filter(x => x === w).length > 1 ? `${w} ${n[w]}` : w]; })); }
  // "9mm Luger, standard drawer, knob front"; without the caliber for what is the same for all of them: "Crank"
  function choiceSays(r, configs, of) {
    if (r.wall) return `${of(r.product)}: ${many(r.wall.frames, "frame")} with ${many(r.wall.drawers.reduce((a, d) => a + d[3], 0), "drawer")}, as planned in the Playground`;
    const { calibers, variants, fronts } = Parts.choices(configs[r.product]), named = (l, k) => l[k] || Object.values(l)[0], front = named(fronts, r.front);
    return up([!Parts.anyCaliber(configs[r.product], r) && calibers.find(c => c.id === r.caliber).name, low(named(variants, r.variant)), front && low(front) + " front"].filter(Boolean).join(", "));
  }
  // The walls of the Playground by name, null for the other rows; those of the same product with as many frames and drawers have a number
  function wallNames(rows) { const n = {}; return rows.map(r => { if (!r.wall) return null; const k = [r.product, r.wall.frames, r.wall.drawers.reduce((a, d) => a + d[3], 0)].join(); n[k] = (n[k] || 0) + 1; return n[k] > 1 ? `Your wall, ${n[k]}` : "Your wall"; }); }

  // ------------------------------------------------------------------ a plate
  const on = plate => { const all = new Map(); for (const { piece } of plate.pieces) { const had = all.get(piece.key); if (had) had.n++; else all.set(piece.key, { piece, n: 1 }); } return [...all.values()]; };      // [{piece, n}]
  // The sums of the slicer's figures: {g, t: minutes, none: the titles of those without one}
  function figures(pieces, nozzle) { let g = 0, t = 0; const none = new Set(); for (const p of pieces) { const f = p.figures[nozzle]; if (!f || f.g === null || f.t === null) none.add(p.title || p.name); if (f) { g += f.g || 0; t += f.t || 0; } } return { g, t, none: [...none] }; }
  const figuresOf = (plate, nozzle) => figures(plate.pieces.map(q => q.piece), nozzle);
  function digest(s) { let a = 0x811C9DC5, b = 0x1000193; for (let i = 0; i < s.length; i++) { a = Math.imul(a ^ s.charCodeAt(i), 0x1000193); b = Math.imul(b + s.charCodeAt(i), 0x5BD1E995) ^ b >>> 13; } return (a >>> 0).toString(36) + (b >>> 0).toString(36); }
  // What a plate's tick is kept under: what is on it, however it lies there; the second one of two alike has a 2. It stays with other hours, another slicer and another place in the order
  function keys(plates) { const n = {}; return plates.map(p => { const k = digest(JSON.stringify([p.material, p.color, p.change, !!p.tests, on(p).map(o => [o.piece.key, o.n]).sort((a, b) => a[0] < b[0] ? -1 : 1)])); n[k] = (n[k] || 0) + 1; return n[k] > 1 ? `${k}.${n[k]}` : k; }); }
  // The products' own words: how it lies, what to trim, what a test has to show: [{note, names, all: whether it goes for all of these pieces}]. They are the words of the site's own plate, which may have held more:
  // what they say of a part that isn't here, and of none that is, is left out; it stands on the plate that has the part. A word of the brims stays with every piece that has one, and a test's words stay whole: they are how its pieces are tried together, wherever each was printed
  const PLAIN = new Set(["the", "and", "its", "for", "with", "without", "test"]), stem = w => w.toLowerCase().replace(/['’]s?$/, "").replace(/s$/, ""), wordsOf = t => t.split(/[^\w'’]+/).map(stem).filter(w => /^[a-z]{3,}$/.test(w) && !PLAIN.has(w));
  function told(p, here) {
    const absent = (p.beside || []).filter(n => !here.has(n)); if (p.once || !absent.length || !p.note) return p.note;
    const near = new Set([...here].flatMap(wordsOf)), mine = new Set([...here].flatMap(n => wordsOf(n.replace(/^.*['’]s /, "")))), theirs = new Set(absent.flatMap(wordsOf).filter(w => !near.has(w)));      // mine: the parts' own words, not whose they are: a crank's cap is no crank
    return p.note.split(/(?<=[^.\s][.;]) +/).filter(s => { const all = wordsOf(s); return !all.some(w => theirs.has(w)) || all.some(w => mine.has(w)) || p.brim && /\bbrims?\b/.test(s); }).join(" ").replace(/;$/, ".");
  }
  function notes(pieces) {
    const all = new Map(), here = new Set(pieces.flatMap(p => (p.beside || []).length === 1 ? [p.name, ...p.beside] : [p.name])), n = new Set(pieces.map(p => p.title || p.name)).size;
    for (const p of pieces) { const note = told(p, here); if (note) all.set(note, [...new Set([...all.get(note) || [], p.title || p.name])]); } return [...all].map(([note, names]) => ({ note, names, all: names.length === n }));
  }
  const proven = slicer => ThreeMF.PROVEN[slicer] || ThreeMF.PROVEN.other;
  // What the reader has to set by hand for a plate's pieces: [{names, walls, infill, top, bottom, brim}], those with the same settings together; null: the file has it. Without a proof for the slicer that is all of it, else only the walls and solid layers that a product's own file leaves to the slicer
  function byHand(plate, { slicer, nozzle }) {
    const rows = new Map(), all = !proven(slicer).settings;
    for (const { piece: p } of on(plate)) { if (!p.profile || !all && !p.yours) continue; const s = { walls: ThreeMF.wallsOf(p.profile, nozzle), infill: all ? p.profile.infill : null, top: p.profile.top, bottom: p.profile.bottom, brim: all ? p.brim || 0 : null }, k = JSON.stringify(s); if (!rows.has(k)) rows.set(k, { names: [], ...s }); rows.get(k).names.push(p.title || p.name); }
    return [...rows.values()];
  }
  const handSays = r => [many(r.walls, "wall"), r.infill !== null && `${r.infill} % ${r.infill < 100 ? "gyroid" : "rectilinear"} infill`, `${r.top} solid layers on top, ${r.bottom} below`, r.brim !== null && (r.brim ? `${r.brim} mm brim` : "no brim")].filter(Boolean).join(", ");
  // The layer's height for this nozzle, where all these products say the same; else null
  function layerOf(products, configs, nozzle) { const all = new Set(products.map(p => (configs[p].print && (configs[p].print.profiles || {})[nozzle] || {}).layer_height)); return all.size === 1 ? [...all][0] || null : null; }
  // A plate's filament change, in words. The first layer of the new colour is the one that ends 0.1 mm or more above the height, as the files have it
  function changeSays(plate, { slicer, colours }, layer) {
    if (!plate.change) return ""; const at = `at ${plate.change} mm`, before = layer ? `before layer ${Math.ceil((plate.change + .1) / layer - 1e-6)}, ${at}` : at;
    if (!proven(slicer).change) return `Second colour from ${plate.change} mm on. The file doesn’t have the change: add it in the slicer ${before}.`;
    return colours > 1 ? `Second colour from ${plate.change} mm on. The file has the change; it goes by itself if you set it so in the slicer, else the printer stops there.` : `Second colour from ${plate.change} mm on: the printer stops there, and you change the filament.`;
  }

  // ------------------------------------------------------------------ what to buy
  // [{material, color, g, none}] in whole grams, rounded up, for all that is on the plates; what comes after a filament change is counted with the first colour, for no figure is given for it
  function filament(pieces, nozzle) {
    const all = new Map(); for (const p of pieces) { const k = p.material + p.color; if (!all.has(k)) all.set(k, { material: p.material, color: p.color, list: [] }); all.get(k).list.push(p); }
    return [...all.values()].map(({ list, ...f }) => { const { g, none } = figures(list, nozzle); return { ...f, g: Math.ceil(g - 1e-6), none }; }).sort((a, b) => (a.material < b.material ? -1 : a.material > b.material ? 1 : 0) || b.g - a.g);
  }
  const second = pieces => [...new Set(pieces.filter(p => p.change).map(p => p.title || p.name))];      // what takes a second colour
  const priceOf = text => { const v = +String(text).trim().replace(",", "."); return String(text).trim() && v > 0 && v < 1e5 ? v : null; };      // per kg; null: none, or no number
  // {sum, without: the materials that have no price}, or null without any. prices: {material: what was typed}
  function cost(rows, prices) { const has = rows.filter(r => priceOf(prices[r.material] ?? "") !== null); return has.length ? { sum: has.reduce((a, r) => a + r.g / 1000 * priceOf(prices[r.material]), 0), without: [...new Set(rows.filter(r => !has.includes(r)).map(r => r.material))] } : null; }
  // Purchases added up: what is measured by what it is and its unit; words only counted: for how many of the product they are; what is for the whole order (a test's) once
  function basket() {
    const sums = new Map(), words = new Map(), once = new Map(), frames = new Map();      // frames: what goes with a whole one, by the row that asks: a wall whose last frame is half full takes all of it, as its printed pieces do (PrintList.row()), and a second such wall takes it again
    return {
      add(b, times, product, unit, walls = []) {      // walls: kinds()'s
        const k = JSON.stringify([b.item, b.unit]); if (b.once) { const o = JSON.stringify([product, b.what, k]), had = once.get(o); if (!had || had.n < b.n) once.set(o, b); return; }
        if (b.n === null) { const w = JSON.stringify([product, b.what, b.much]); words.set(w, { what: b.what, much: b.much, times: (words.has(w) ? words.get(w).times : 0) + times, unit }); return; }
        const had = sums.get(k); if (had) had.n += b.n * times; else sums.set(k, { item: b.item, n: b.n * times, unit: b.unit, care: b.care });
        if (b.frame) for (const [i, share, n] of walls) { const f = JSON.stringify([k, b.n, i]), of = frames.get(f) || { k, n: b.n * n, share: 0 }; of.share += share; frames.set(f, of); }
      },
      // [{what, much, care}], or for what is only words [{what, say}]; care: which kind of it to take, or nothing
      rows() {
        const all = new Map([...sums].map(([k, s]) => [k, { ...s }])); for (const { k, n, share } of frames.values()) all.get(k).n += n * (Math.ceil(share - 1e-6) - share); for (const b of once.values()) { const k = JSON.stringify([b.item, b.unit]), had = all.get(k); if (had) had.n += b.n; else all.set(k, { item: b.item, n: b.n, unit: b.unit, care: b.care }); }
        const whole = v => Math.ceil(v - 1e-6), much = ({ n, unit }) => unit === "m" ? `${(whole(n * 100) / 100).toFixed(2)} m` : unit === "pc" ? String(whole(n)) : `${whole(n)} ${unit}`;
        return [...[...all.values()].map(s => ({ what: s.item, much: much(s), ...(s.care && { care: s.care }) })), ...[...words.values()].map(w => ({ what: w.what, say: w.much + (Math.ceil(w.times) > 1 ? `, for each of the ${count(Math.ceil(w.times), w.unit)}` : "") }))];
      },
    };
  }
  // The products as they were chosen, each once: [{product, choice: {caliber, variant, front}, n: frames, or whatever its unit is, of: [[how many, "" or the wall's name]], walls: [[the row's place, the frames that one such wall has of it, how many such walls]]}]. A wall's drawers take their share of a frame each
  function kinds(rows, configs) {
    const out = new Map(), names = wallNames(rows);
    rows.forEach((r, i) => {
      if (!r.n || !configs[r.product]) return; const all = Parts.choices(configs[r.product]), own = (l, k) => k && Object.hasOwn(l, k) ? k : Object.keys(l)[0];
      for (const [caliber, variant, front, drawers] of r.wall ? r.wall.drawers : [[r.caliber, r.variant, r.front]]) {
        if (!all.calibers.some(c => c.id === caliber)) continue; const choice = { product: r.product, caliber, variant: own(all.variants, variant), front: own(all.fronts, front) }, k = JSON.stringify(choice), share = r.wall ? drawers / Parts.parted(configs[r.product], Parts.folder(r.product), choice).drawers : 1;
        if (!out.has(k)) out.set(k, { product: r.product, choice, n: 0, of: [], walls: [] }); const had = out.get(k); had.n += r.n * share; if (r.wall) had.walls.push([i, share, r.n]); had.of.push(r.wall ? [r.n * drawers, names[i]] : [r.n, ""]);
      }
    });
    return [...out.values()].map(k => ({ ...k, n: +k.n.toFixed(6) }));
  }
  const mineOf = (product, pieces) => pieces.filter(p => p.key.startsWith(Parts.folder(product)));
  // The walls that these rows make of a product, as Parts.wallBuy() takes them: that of all its frames, unless the reader took it away, and each planned one. alone: one product by itself, whatever the list says
  function wallsOf(product, rows, configs, alone) {
    const mine = rows.filter(r => r.product === product && r.n), has = Parts.choices(configs[product]).calibers.map(c => c.id), frames = mine.filter(r => !r.wall && has.includes(r.caliber)).reduce((a, r) => a + r.n, 0), said = !alone && frames && PrintList.wall(product, configs);
    return [...(frames && !(said && !said.on) ? [[frames, 1]] : []), ...mine.filter(r => r.wall).map(r => [r.wall.joints, r.n])];
  }
  // All that isn't filament, for the whole order. pieces: PrintList.order()'s; tests: whether the test pieces are printed; alone: as wallsOf()'s
  function shopping(rows, configs, pieces, tests, alone) {
    const all = basket(), goods = kinds(rows, configs);
    for (const { product, choice, n, walls } of goods) for (const b of [...Parts.steps(configs[product], choice).flatMap(g => g.buy), ...Parts.buy(configs[product], choice)]) if (!b.with && (!b.once || tests)) all.add(b, n, product, Parts.about(configs[product], choice).unit, walls);
    for (const product of new Set(goods.map(k => k.product))) for (const b of Parts.wallBuy(configs[product], mineOf(product, pieces), wallsOf(product, rows, configs, alone))) all.add(b, 1, product);
    return all.rows();
  }

  // ------------------------------------------------------------------ putting it together
  // [{product, members: kinds() whose steps are the same to the word, n, about, split, buy: what is in none of its categories, categories: [{key, category, steps, buy: rows(), cuts, on: the plates of its pieces (their places), pieces, left: titles of what isn't on the list, large: of what is too large for the bed}]}]
  // plates null: for one product by itself, with no plates; its pieces are as the product has them
  function sections(rows, configs, { plates, unfit = [], pieces = [] }) {
    const have = new Map(pieces.map(p => [p.key, p])), large = new Set(unfit.map(u => u.piece.key)), lies = (plates || []).map(p => new Set(p.pieces.map(q => q.piece.key))), out = [], as = plates ? undefined : { petg: [], same: {} };
    for (const k of kinds(rows, configs)) {
      const cfg = configs[k.product], path = Parts.folder(k.product), own = new Map([...Parts.pieces(cfg, path, k.choice).filter(p => !p.once), ...Parts.wall(cfg, path, 1)].map(p => [p.key, PrintList.printed(p, as)]));
      const split = [...own.values()].some(p => (p.halves || []).some(h => lies.some(l => l.has(h.key)))), steps = Parts.steps(cfg, k.choice, { split }), words = JSON.stringify([k.product, split, steps.map(g => [g.category, g.steps])]);
      let s = out.find(s => s.words === words); if (!s) out.push(s = { words, product: k.product, split, members: [], n: 0, about: Parts.about(cfg, k.choice), basket: basket(), categories: steps.map((g, i) => ({ key: [k.product, ...Object.values(k.choice), i].join("/"), category: g.category, steps: g.steps, pieces: new Map(), basket: basket(), cuts: new Map() })) });
      s.members.push(k); s.n += k.n; for (const b of Parts.buy(cfg, k.choice)) if (!b.with && !b.once) s.basket.add(b, k.n, k.product, s.about.unit, k.walls);
      steps.forEach((g, i) => { const c = s.categories[i]; for (const key of g.pieces) { const p = own.get(key); c.pieces.set(p.key, have.get(p.key) || p); } for (const b of g.buy) { c.basket.add(b, k.n, k.product, s.about.unit, k.walls); if (b.cut) c.cuts.set(b.cut.file, { ...b.cut, name: Parts.choices(cfg).calibers.find(x => x.id === k.choice.caliber).name }); } });
    }
    // A wall's screws and feet are for all of a product's frames: they stand with the first of its sections, beside the piece they go with or in their group; and what is in none of its categories, with the product
    for (const product of new Set(out.map(s => s.product))) { const s = out.find(s => s.product === product); for (const b of Parts.wallBuy(configs[product], mineOf(product, pieces), wallsOf(product, rows, configs, !plates))) (s.categories.find(c => b.key ? c.pieces.has(b.key) : c.category === b.group) || s).basket.add(b, 1, product); }
    return out.map(({ words, basket: b, ...s }) => ({ ...s, buy: b.rows(), categories: s.categories.map(({ basket: b, cuts, ...c }) => { const all = [...c.pieces.values()], titles = l => [...new Set(l.map(p => p.title || p.name))];
      return { ...c, pieces: all, buy: b.rows(), cuts: [...cuts.values()], on: lies.flatMap((l, i) => all.some(p => l.has(p.key) || (p.halves || []).some(h => l.has(h.key))) ? [i] : []), left: titles(all.filter(p => !have.has(p.key))), large: titles(all.filter(p => large.has(p.key))) }; }) }));
  }

  // ------------------------------------------------------------------ the copy in words that goes along with the files
  const TITLE = "printing-list.txt", ZIP = "printing-list.zip";
  function buyText({ rows, extra, two }, shown) { return [...rows.map(f => `${f.material}, ${low(shown(f.color))}: ${f.g} g${f.none.length ? `, without ${names(f.none)}: no estimate` : ""}`), ...(two.length ? [`A second colour for ${names(two)}: no estimate`] : []), ...extra.map(r => `${r.what}: ${r.much || r.say}${r.care ? `. ${r.care}` : ""}`)]; }
  // rows: the list's, in words; printer: in words; bill: {rows: filament(), extra: shopping(), two: second()}; layer: layerOf()'s; source: whose estimates; says: what goes for all plates
  function text({ rows, printer, plates, unfit, settings, bill, layer, source, says }, shown) {
    const out = ["PRINTING LIST", "", ...rows, "", `Printer: ${printer}`, ...says, "", "TO BUY", "", ...buyText(bill, shown), "", "THE PLATES", ""];
    plates.forEach((p, i) => { const { g, t, none } = figuresOf(p, settings.nozzle);
      out.push(`${i + 1}. ${ThreeMF.nameOf(p, i, plates.length)}${p.tests ? " (test pieces)" : ""}`, ...on(p).map(o => `   ${o.n} × ${o.piece.title || o.piece.name}`), `   ${p.material}, ${low(shown(p.color))}, about ${hm(t)}, ${gramsSay(g)}${none.length ? `, without ${names(none)}: no estimate` : ""}`, ...[changeSays(p, settings, layer)].filter(Boolean).map(s => "   " + s), ...byHand(p, settings).map(r => `   Set by hand: ${handSays(r)}: ${names(r.names)}`), ...notes(p.pieces.map(q => q.piece)).map(n => `   ${n.all ? "" : names(n.names) + ": "}${n.note}`), ""); });
    if (unfit.length) out.push("Left out, too large for the bed:", ...unfit.map(u => `   ${u.piece.qty} × ${u.piece.title}`), "");
    out.push(source ? `Hours and grams: ${source}, not timed prints.` : "", `No fit has been printed yet.${plates.some(p => p.tests) ? " Print the test pieces first." : ""}`); return out.join("\r\n") + "\r\n";
  }

  return { TITLE, ZIP, low, up, many, list, names, count, range, platesSay, hm, gramsSay, colourNames, plainName, choiceSays, wallNames, on, figures, figuresOf, keys, notes, byHand, handSays, layerOf, changeSays, filament, second, priceOf, cost, kinds, shopping, sections, buyText, text };
})();
if (typeof module !== "undefined") module.exports = Order;
