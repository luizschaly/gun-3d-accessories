"use strict";
// node tools/print_test.js [part …]: the Print section's scripts (print/), without a browser; all the parts without a name.
// - adapter: print/parts.js reads every product, caliber, variant and front: the counts and sums against the configs' plates and against sums done by hand, what a product without the
//   newer fields falls back to, and the assembly steps in their categories
// - list: print/list.js, the stored printing list, with a made-up document and storage: the rows, what a whole order of them takes (the wall's too, a Playground's against what viewer/prints.js counts), the share link and the ticks
// - pack: print/pack.js and print/printers.js with made-up pieces: the outlines, what comes on which plate, every distance and edge measured in mm without the packer's own dots, lists at random, the time it takes, and it as a worker
const fs = require("fs"), path = require("path"), vm = require("vm"), root = path.join(__dirname, ".."), read = f => fs.readFileSync(path.join(root, f), "utf8");
vm.runInThisContext(read("viewer/config.js"), "config.js");      // as a page has it: its names are everybody's
const Parts = require("../print/parts.js");
let fails = 0;
const ok = (part, what, good, more = "") => { if (!good) fails++; console.log(`${good ? "ok  " : "FAIL"} ${part}: ${what}${more ? ", " + more : ""}`); };
const same = (part, what, got, want) => { const good = JSON.stringify(got) === JSON.stringify(want); ok(part, what, good, good ? "" : `got ${JSON.stringify(got)}, not ${JSON.stringify(want)}`); };
const none = (part, what, wrong) => ok(part, what, !wrong.length, wrong.length ? `${wrong.length} not: ${wrong.slice(0, 3).join("; ")}` : "");      // wrong: those it isn't true of

// ------------------------------------------------------------------ the products, and every way to choose one
const GOODS = JSON.parse(read("products.json")).products.map(p => ({ ...p, cfg: JSON.parse(read(p.path + "config.json")) })), good = id => GOODS.find(p => p.id === id);
const first = o => Object.values(o)[0], sum = (list, f) => list.reduce((a, x) => a + f(x), 0);
const all = GOODS.flatMap(p => { const { calibers, variants, fronts } = Parts.choices(p.cfg);
  return calibers.flatMap(k => Object.keys(variants).flatMap(variant => (Object.keys(fronts).length ? Object.keys(fronts) : [undefined]).map(front => ({ p, choice: { product: p.id, caliber: k.id, variant, front } })))); });
const pick = (product, more) => ({ product, caliber: "9mm-luger", variant: "insert", front: "knob", ...more }), pieces = (id, more) => Parts.pieces(good(id).cfg, good(id).path, pick(id, more));
const caliberOf = ({ p, choice }) => { const v = first(p.cfg.versions); return expandCal(v.calibers.find(k => k.id === choice.caliber), v.templates, choice.variant); };
const says = ({ choice: k }) => [k.product, k.caliber, k.variant, k.front].filter(Boolean).join(" ");

const PARTS = {
  adapter() {
    const t = "adapter", unit = list => list.filter(p => !p.once), count = list => sum(list, p => p.qty);
    // ---- counts, by hand
    const frame = unit(pieces("cartridge-slider")), grams = sum(frame, p => p.qty * p.figures["0.4"].g), mins = sum(frame, p => p.qty * p.figures["0.4"].t);
    same(t, "a slider's frame: pieces, grams, minutes", [count(frame), +grams.toFixed(1), mins], [38, 678.4, 57 * 60 + 11]);
    const wall = n => Object.fromEntries(Parts.wall(good("cartridge-slider").cfg, good("cartridge-slider").path, n).map(p => [p.name, p.qty]));
    same(t, "the wall for 2 frames", wall(2), { Base: 1, Foot: 2, Cover: 1, "Handle's cover": 0, Handle: 0, "Handle's lock": 0, "Wall tie": 1, Pin: 1, Clip: 6 });
    same(t, "clips and bases for 1, 4, 5, 8 and 9 frames", [1, 4, 5, 8, 9].map(n => [wall(n).Clip, wall(n).Base, wall(n).Foot]), [[4, 1, 2], [10, 1, 2], [16, 2, 4], [24, 2, 4], [30, 3, 6]]);
    same(t, "no wall for a product without its parts", Parts.wall(good("cartridge-inserts").cfg, good("cartridge-inserts").path, 3), []);
    const tray = pieces("cartridge-inserts");
    same(t, "a tray with its supports", tray.map(p => [p.name, p.qty]), [["Tray", 1], ["Centre cassette", 1], ["Rail columns", 2], ["Centre cassette lid", 1]]);
    same(t, "its halves: one file twice, or a front and a back", ["9mm-luger", "38-spl"].map(caliber => pieces("cartridge-inserts", { caliber })[0].halves.map(h => [h.name, h.qty, h.mesh.index])), [[["Tray half", 2, 0]], [["Tray front half", 1, 0], ["Tray back half", 1, 1]]]);
    same(t, "their figures, and a support's", [tray[0].halves[0].figures["0.4"], tray[2].figures["0.6"]], [{ g: 64.27, t: 470 }, { g: 1.42, t: 7 }]);
    for (const variant of ["insert", "motor"]) {
      const rows = first(good("cartridge-sorter").cfg.versions), c = expandCal(rows.calibers[0], rows.templates, variant).print_parts.filter(r => !r.variants || r.variants.includes(variant));
      same(t, `the sorter's pieces, ${variant}`, pieces("cartridge-sorter", { variant }).map(p => [p.file, p.name, p.qty]), c.map(r => [good("cartridge-sorter").path + r.file, r.name, r.qty || 1]));
    }

    // ---- every product, caliber, variant and front
    const got = all.map(a => ({ ...a, is: says(a), c: caliberOf(a), list: Parts.pieces(a.p.cfg, a.p.path, a.choice) })), walls = GOODS.map(p => ({ p, is: p.id + "'s wall", list: Parts.wall(p.cfg, p.path, 3) }));
    const each = f => [...got, ...walls].flatMap(a => a.list.flatMap(p => [p, ...(p.halves || [])]).filter(p => !f(p, a)).map(p => `${a.is}: ${p.name}`));
    ok(t, "every choice has pieces", got.length === 7 * (2 + 4 + 2) && got.every(a => a.list.length), got.length + " choices");
    none(t, "every piece has an id, name, group, material, colour, archive and place in it", each(p => p.key && p.id && p.name && p.group && /^P(LA|ETG)$/.test(p.material) && /^#[0-9a-f]{6}$/i.test(p.color) && p.mesh.index >= 0 && fs.existsSync(path.join(root, p.mesh.archive))));
    none(t, "and walls, infill, solid layers, figures for both nozzles, a place in the order and words", each(p => ["walls", "infill", "top", "bottom"].every(k => p.profile[k] > 0) && ["0.4", "0.6"].every(k => p.figures[k].g > 0 && p.figures[k].t > 0) && p.order >= 0 && p.note));
    none(t, "no two pieces of a choice have one key", got.filter(a => new Set(a.list.map(p => p.key)).size < a.list.length).map(a => a.is));
    // the other way to count: what is on the plates, each as often as it is printed
    const wrong = [];
    for (const { is, c, list, choice } of got) {
      const accessories = is.startsWith("cartridge-slider") ? first(good("cartridge-slider").cfg.versions).accessories.items.map(i => i.file) : [], want = new Map(), have = new Map(), put = (m, k, n) => m.set(k, (m.get(k) || 0) + n);
      c.print_files.forEach((f, order) => {
        if (f.front && f.front !== choice.front || f.parts && !f.once && accessories.includes(f.parts[0])) return;
        const on = f.parts || (f.on || [[f.name.replace(/, two colours$/, ""), 1]]).flatMap(([name, n]) => Array(n).fill(name)); if (on.some(x => / half$/.test(x))) return;
        for (const x of on) put(want, [f.file, f.material, f.change || null, order, !!f.once, x].join(), f.per === "drawer" ? c.drawers.length : 1);
      });
      for (const p of list) put(have, [p.mesh.archive.replace(/^products\/[^/]+\//, ""), p.material, p.change, p.order, p.once, c.print_files[p.order].parts ? p.file.replace(/^products\/[^/]+\//, "") : p.name].join(), p.qty);
      const text = m => [...m].map(String).sort().join("\n"); if (text(want) !== text(have)) wrong.push(is);
    }
    none(t, "the pieces are what is on the plates, as often as those are printed", wrong);
    const names = new Map(); for (const a of got) for (const r of [...(a.c.print_parts || []), ...(first(a.p.cfg.versions).accessories || { items: [] }).items]) if (r.file) names.set(a.p.path + r.file, (names.get(a.p.path + r.file) || new Set()).add(r.name));      // a file's names: on a plate it has one of them
    const onPlate = (p, list) => (list || []).find(o => names.has(p.file) ? names.get(p.file).has(o[0]) : o[0] === p.name);
    none(t, "each is at its place on its plate, with that plate's brim and settings", got.flatMap(a => a.list.filter(p => { const f = a.c.print_files[p.order], but = onPlate(p, f.but), { walls, infill, top, bottom } = p.profile;
      return f.parts && a.p.path + f.parts[p.mesh.index] !== p.file || (onPlate(p, f.brims) || [0, 0])[1] !== p.brim || String(but ? but.slice(1) : f.set) !== String([walls, infill, top, bottom]); }).map(p => `${a.is}: ${p.name}`)));
    const base = Parts.wall(good("cartridge-slider").cfg, good("cartridge-slider").path, 1), handle = base.find(p => p.name === "Handle"), lock = base.find(p => p.name === "Handle's lock");
    same(t, "a plate's own settings, and those of the piece that has others", [handle.profile, lock.profile], [{ walls: 3, infill: 30, top: 5, bottom: 4 }, { walls: 3, infill: 15, top: 5, bottom: 4 }]);
    // ---- keys
    const key = (list, name) => list.find(p => p.name === name && !p.once).key, tall = pieces("cartridge-slider", { caliber: "38-spl" }), pull = pieces("cartridge-slider", { front: "pull" });
    ok(t, "one frame for every caliber and front", key(frame, "Frame") === key(tall, "Frame") && key(frame, "Frame") === key(pull, "Frame"));
    ok(t, "a front in another colour is another piece", pieces("cartridge-slider").filter(p => /front-knob/.test(p.file)).length === 2 && key(frame, "Knob front") !== key(pieces("cartridge-slider", { caliber: "45-acp" }), "Knob front"));
    const slim = whole("cartridge-slider"), stop = list => list.filter(p => /runner-stop/.test(p.file)); same(t, "a test's piece is not a drawer's, though it is the same", stop(pieces("cartridge-slider")).map(p => [p.once, p.qty]), [[false, 4], [true, 1]]);
    const changed = (what, f) => { const cfg = structuredClone(slim); f(first(cfg.versions).calibers[0]); ok(t, `another ${what} is another piece`, key(Parts.pieces(cfg, good("cartridge-slider").path, pick("cartridge-slider")), "Frame") !== key(frame, "Frame")); };
    changed("brim", c => { c.print_parts[0].brim = 3; }); changed("profile", c => { c.print_files.find(f => f.name === "Frame").set = [4, 10, 4, 3]; }); changed("material", c => { c.print_parts[0].material = "ASA"; });

    // ---- a frame's pieces apart from its drawers', and a piece under another material
    const parted = Parts.parted(good("cartridge-slider").cfg, good("cartridge-slider").path, pick("cartridge-slider")), back = new Map();
    for (const [list, n] of [[parted.frame, 1], [parted.drawer, parted.drawers]]) for (const p of list) back.set(p.key, (back.get(p.key) || 0) + p.qty * n);
    same(t, "a frame and its two drawers, apart, are the frame's pieces together", [parted.drawers, parted.frame.map(p => p.name), [...back].sort()], [2, ["Frame", "Divider"], unit(pieces("cartridge-slider")).map(p => [p.key, p.qty]).sort()]);
    same(t, "a tray has no drawers to tell apart", (({ frame, drawer }) => [frame.map(p => p.key), drawer])(Parts.parted(good("cartridge-inserts").cfg, good("cartridge-inserts").path, pick("cartridge-inserts"))), [pieces("cartridge-inserts").map(p => p.key), []]);
    const one = pieces("cartridge-inserts")[0], other = Parts.rekey(one, { material: "PETG" });
    same(t, "a piece in another material or colour has the key of one that is so from the start", [other.material, other.color, other.key, Parts.rekey(other, { material: one.material }).key, other.halves[0].material, Parts.rekey(one, { color: "#000000" }).key.split("|")[2]],
      ["PETG", one.color, one.key.replace("|PLA|", "|PETG|"), one.key, "PETG", "#000000"]);

    // ---- made-up products
    const plate = more => ({ material: "PLA", set: [2, 10, 4, 3], note: "flat", ...more }), made = (parts, files, more, top) => ({ unit: "Rack", versions: { v1: { items: [{ id: "small", name: "Small", color: "#112233", files: { main: "m/rack.stl" }, print_parts: parts, print_files: files, ...more }] } }, ...top });
    const bare = made([{ file: "m/rack.stl", name: "Rack", time: "1h30", g: 20 }, { file: "../other/m/peg.stl", name: "Peg", time: "0h05", g: 1, color: "#445566", mat: "petg", qty: 4 }, { name: "Felt (green, 2 mm)", mat: "foam", length_mm: 100 }],
      [plate({ name: "Rack", file: "m/rack.3mf", parts: ["m/rack.stl"] }), plate({ name: "Pegs", file: "m/pegs.3mf", material: "PETG", parts: Array(4).fill("../other/m/peg.stl"), change: 1.2 })], { buy: [["Screws", "2 of M3"]] });
    const mine = { product: "rack", caliber: "small", variant: "insert" }, plain = Parts.pieces(bare, "products/rack/", mine);
    same(t, "a product with none of the new fields", plain.map(p => [p.id, p.name, p.group, p.qty, p.file, p.material, p.color, p.brim, p.change, p.figures["0.4"], p.figures["0.6"], p.mesh]), [
      ["products/rack/m/rack.stl", "Rack", "Rack", 1, "products/rack/m/rack.stl", "PLA", "#112233", 0, null, { g: 20, t: 90 }, null, { archive: "products/rack/m/rack.3mf", index: 0 }],
      ["products/other/m/peg.stl", "Peg", "Rack", 4, "products/other/m/peg.stl", "PETG", "#445566", 0, 1.2, { g: 1, t: 5 }, null, { archive: "products/rack/m/pegs.3mf", index: 0 }]]);
    same(t, "it has one category, named by its unit, with all its pieces and its felt", Parts.steps(bare, mine).map(g => [g.category, g.pieces, g.buy]), [["Rack", plain.map(p => p.key), [{ what: "Felt", much: "100 mm, green, 2 mm", n: 0.1, unit: "m", once: false }]]]);
    same(t, "and what has no group stands under the product", Parts.buy(bare, mine), [{ what: "Screws", much: "2 of M3", n: null, unit: null, once: false }]);
    same(t, "what there is to choose", Parts.choices(bare), { calibers: [{ id: "small", name: "Small", color: "#112233" }], variants: { insert: "Standard" }, fronts: {}, unit: "Rack" });
    const { print_parts: _, ...listed } = first(bare.versions).items[0], less = { ...bare, versions: { v1: { items: [listed] } } };
    same(t, "one that lists only its plates", Parts.pieces(less, "products/rack/", mine).map(p => [p.file, p.name, p.qty, p.material, p.figures["0.4"], p.mesh.index]), [["products/rack/m/rack.stl", "Rack", 1, "PLA", null, 0], ["products/other/m/peg.stl", "Pegs", 4, "PETG", null, 0]]);
    same(t, "a variant or a front that isn't there is the usual one", Parts.pieces(good("cartridge-slider").cfg, good("cartridge-slider").path, pick("cartridge-slider", { variant: "constructor", front: "gone" })), pieces("cartridge-slider", { variant: "foam" }));
    let refused = ""; try { Parts.pieces(bare, "products/rack/", { ...mine, caliber: "gone" }); } catch (e) { refused = e.message; } same(t, "a caliber that isn't there is an error", refused, "products/rack/ has no gone");
    const full = made([{ id: "rack", file: "m/rack.stl", name: "The rack", group: "Body", qty: 1, material: "ASA", mat: "petg", color: "#aabbcc" }, { id: "peg", file: "m/peg.stl", name: "The peg", group: "Pegs", quantity: 3, material: "TPU", color: "#ddeeff" }],
      [plate({ name: "Rack", file: "m/all.3mf", parts: ["m/rack.stl", "m/peg.stl"] })], { parts: [{ file: "m/peg.stl", name: "Peg", color: "#000000" }],
        animations: [{ items: [{ id: "a", file: "m/rack.stl" }, { id: "b", file: "m/peg.stl", alpha: 0 }], steps: [{ caption: "Set the rack down. It stands on its feet.", set: { a: { hl: 1 } } }, { caption: "Put in the pegs.", warn: "They are sharp.", set: { b: { alpha: 1 } } }] }] });
    const rich = Parts.pieces(full, "products/rack/", mine);
    same(t, "a part's own id, name, group, quantity, material and colour win", rich.map(p => [p.id, p.name, p.group, p.qty, p.material, p.color, p.mesh.index]), [["rack", "The rack", "Body", 1, "ASA", "#aabbcc", 0], ["peg", "The peg", "Pegs", 3, "TPU", "#ddeeff", 1]]);
    same(t, "and its steps go by those groups", Parts.steps(full, mine), [{ category: "Body", buy: [], pieces: [rich[0].key], steps: [{ title: "Set the rack down", say: "It stands on its feet.", warn: "", at: 0 }] }, { category: "Pegs", buy: [], pieces: [rich[1].key], steps: [{ title: "Put in the pegs", say: "", warn: "They are sharp.", at: 1 }] }]);
    for (const c of first(slim.versions).calibers) for (const r of c.print_parts) if (r.name === "Frame") r.group = "Shell";
    ok(t, "a group in the config wins over the stand-in", Parts.pieces(slim, good("cartridge-slider").path, pick("cartridge-slider"))[0].group === "Shell" && Parts.steps(slim, pick("cartridge-slider")).some(g => g.category === "Shell"));

    // rows that don't say everything
    const list = (cfg, ...what) => Parts.pieces(cfg, "products/rack/", mine).map(p => what.map(k => k === "index" ? p.mesh.index : p[k])), row = more => ({ time: "0h10", g: 2, ...more }), both = plate({ name: "Rack and pegs", file: "m/all.3mf", on: [["Rack", 1], ["Peg", 4]], brims: [["Peg", 3]] });
    const fileless = made([row({ name: "Rack" }), row({ name: "Peg", mat: "petg", qty: 4 })], [both]);
    same(t, "a row without a file is the object of its name in the plate's 3MF", list(fileless, "name", "qty", "file", "id", "material", "brim", "index"), [["Rack", 1, "products/rack/m/all.3mf", "products/rack/m/all.3mf#Rack", "PLA", 0, 0], ["Peg", 4, "products/rack/m/all.3mf", "products/rack/m/all.3mf#Peg", "PETG", 3, 1]]);
    ok(t, "and stands in a category", Parts.steps(fileless, mine).flatMap(g => g.pieces).length === 2);
    const nameless = [row({ file: "m/rack.stl" }), row({ file: "m/peg.stl", qty: 4 }), row({ file: "m/hook.stl" }), row({ file: "m/end-cap.stl" })];
    same(t, "a row without a name has the plate's, the drawn part's or its file's", list(made(nameless, [plate({ name: "All", file: "m/all.3mf", parts: ["m/rack.stl", ...Array(4).fill("m/peg.stl")], on: [["Rack", 1], ["Peg", 4]] }), plate({ name: "Hooks", file: "m/hooks.3mf", parts: ["m/hook.stl"] }), plate({ name: "Caps", file: "m/caps.3mf", parts: ["m/end-cap.stl"] })],
      { parts: [{ file: "m/hook.stl", name: "Hook, front" }] }), "name", "qty"), [["Rack", 1], ["Peg", 4], ["Hook", 1], ["end-cap", 1]]);
    const noName = whole("cartridge-slider"); for (const c of first(noName.versions).calibers) for (const r of c.print_parts) if (/runner-stop/.test(r.file)) delete r.name;
    same(t, "it has that name before its group is looked for", Parts.pieces(noName, good("cartridge-slider").path, pick("cartridge-slider")).filter(p => /runner-stop/.test(p.file)).map(p => [p.name, p.group]), [["Runner's stop", "Drawers"], ["Runner's stop", "Test pieces"]]);
    same(t, "what is bought is no piece, whatever says so", list(made([row({ name: "Rack" }), { name: "Felt", length_mm: 100 }, { name: "Pad", area_cm2: 5, thickness: 3 }], [both]), "name"), [["Rack"]]);
    const mixed = plate({ name: "Mixed", file: "m/mixed.3mf", parts: ["m/a.stl", "m/b.stl", "m/a.stl", "m/c.stl"], on: [["A", 2], ["B", 1], ["C", 1]], brims: [["B", 5]], but: [["C", 5, 50, 6, 6]] }), abc = [["A", 0, 2, 0], ["B", 5, 2, 1], ["C", 0, 5, 3]], seen = parts => Parts.pieces(made(parts, [mixed]), "products/rack/", mine).map(p => [p.name, p.brim, p.profile.walls, p.mesh.index]);
    same(t, "on a plate whose parts lie mixed each has its own brim and settings", seen([row({ file: "m/a.stl", name: "A", qty: 2 }), row({ file: "m/b.stl", name: "B" }), row({ file: "m/c.stl", name: "C" })]), abc);
    same(t, "also by the plate's names alone", seen([row({ file: "m/a.stl", qty: 2 }), row({ file: "m/b.stl" }), row({ file: "m/c.stl" })]), abc);
    const drawn = made(undefined, [plate({ name: "All", file: "m/all.3mf", on: [["Rack", 1], ["Peg", 1]] })], { parts: [{ file: "m/peg.stl", name: "Peg", material: "ASA", qty: 3 }] });
    same(t, "without print_parts the drawn part says material, quantity and file", list(drawn, "name", "material", "qty", "file", "index"), [["Rack", "PLA", 1, "products/rack/m/all.3mf", 0], ["Peg", "ASA", 3, "products/rack/m/peg.stl", 1]]);
    const onTwo = made(undefined, [plate({ name: "All", file: "m/all.3mf", on: [["Rack", 1], ["Peg", 1]] }), plate({ name: "More", file: "m/more.3mf", material: "PETG", on: [["Peg", 1]] }), plate({ name: "Try", file: "m/try.3mf", once: true, on: [["Peg", 1]] })], { parts: [{ file: "m/peg.stl", name: "Peg", qty: 4 }] });
    same(t, "a drawn part's quantity counts once, however many plates hold it, and a test's plate has its own", Parts.pieces(onTwo, "products/rack/", mine).map(p => [p.name, p.qty, p.once]), [["Rack", 1, false], ["Peg", 4, false], ["Peg", 1, true]]);
    same(t, "the trays' supports have their files by it", tray.map(p => p.file.split("/").pop()), ["9mm-luger_print-tray.3mf", "9mm-luger_centre-cassette.stl", "9mm-luger_rail-columns.stl", "9mm-luger_centre-cassette-lid.stl"]);

    same(t, "what is bought by the piece is counted, not measured", Parts.steps(made([row({ name: "Rack" }), { name: "Sticker (round)", mat: "foam", qty: 3 }, { name: "Mat", mat: "foam" }], [both]), mine)[0].buy, [{ what: "Sticker", much: "3, round", n: 3, unit: "pc", once: false }, { what: "Mat", much: "1", n: 1, unit: "pc", once: false }]);

    // ---- a wall's own
    const odd = structuredClone(slim), extra = first(odd.versions).accessories.items, slot = good("cartridge-slider").path; extra.push({ ...extra[0], id: "shelf", name: "Shelf", file: "models/shelf.stl", qty: 3 }, { ...extra[0], id: "hook", name: "Hook", file: "models/hook.stl" });
    const own = n => Object.fromEntries(Parts.wall(odd, slot, n).map(p => [p.name, p.qty])), { Shelf, Hook, ...usual } = own(5);
    same(t, "what a wall takes by itself: its own quantity, or one; the rest as before", [Shelf, Hook, usual], [3, 1, wall(5)]);
    same(t, "no frames, no wall", Object.values(own(0)).filter(Boolean), []);
    same(t, "a wall counted by hand", wall({ base: 2, "foot-left": 2, "foot-right": 1, clip: 7, handle: 1 }), { Base: 2, Foot: 3, Cover: 0, "Handle's cover": 0, Handle: 1, "Handle's lock": 0, "Wall tie": 0, Pin: 0, Clip: 7 });
    same(t, "what it doesn't count isn't lost", [{ clip: 1 }, { shelf: 0, hook: 4 }].map(n => [own(n).Shelf, own(n).Hook]), [[3, 1], [0, 4]]);
    // ---- the trays' slicer settings
    none(t, "the trays say that the walls are the slicer's, and nothing else does", each((p, a) => p.yours === (a.p.id === "cartridge-inserts")));

    // ---- the categories
    const GROUPS = { "cartridge-slider": ["Drawers", "Frames", "Wall", "Drawers, continued", "Carrying"], "cartridge-inserts": ["Trays", "Supports"], "cartridge-sorter": ["Base and wheel", "Blades", "Chute", "Deck and cup", "Drive", "Boxes", "First pour"] };
    const told = got.map(a => ({ ...a, steps: Parts.steps(a.p.cfg, a.choice) }));
    for (const [id, want] of Object.entries(GROUPS)) none(t, `${id}: ${want.join(" | ")}`, told.filter(a => a.p.id === id && a.steps.map(g => g.category).join() !== want.join()).map(a => `${a.is}: ${a.steps.map(g => g.category).join(" | ")}`));
    const mineOf = (r, { choice: k }) => (!r.variants || r.variants.includes(k.variant)) && (!r.front || r.front === k.front), stepsOf = a => a.c.animations ? a.c.animations.find(x => mineOf(x, a)).steps.filter(s => mineOf(s, a)).length : 4 + (a.choice.variant === "foam");
    none(t, "every step of the assembly is in one category, in its order", told.filter(a => a.steps.flatMap(g => g.steps.map(s => s.at)).join() !== Array.from({ length: stepsOf(a) }, (_, i) => i).join()).map(a => a.is));
    const letters = w => w.toLowerCase().replace(/[^a-z0-9]/g, ""), asIs = a => { const played = a.c.animations.find(x => mineOf(x, a)).steps.filter(s => mineOf(s, a)); return a.steps.flatMap(g => g.steps).every(s => s.title && letters(s.title + s.say) === letters(played[s.at].caption) && s.warn === (played[s.at].warn || "")); };
    none(t, "every step has a title, its caption's words and its warning", told.filter(a => a.c.animations && !asIs(a)).map(a => a.is));
    none(t, "every piece but the tests is in one category", told.filter(a => { const wall = Parts.wall(a.p.cfg, a.p.path, 1); return a.steps.flatMap(g => g.pieces).sort().join() !== [...unit(a.list), ...wall].map(p => p.key).sort().join(); }).map(a => a.is));
    const slider = told.find(a => a.is === "cartridge-slider 9mm-luger insert knob"), inIt = (a, i) => { const list = [...a.list, ...Parts.wall(a.p.cfg, a.p.path, 1)]; return a.steps[i].pieces.map(k => list.find(p => p.key === k).name); };
    same(t, "the slider's frames, wall, runners and carrying", [1, 2, 3, 4].map(i => inIt(slider, i)), [["Frame", "Divider", "Base", "Foot", "Clip"], ["Cover", "Wall tie", "Pin"], ["Runner", "Runner's stop", "Runner's spring"], ["Handle's cover", "Handle", "Handle's lock"]]);
    same(t, "its steps in them", slider.steps.map(g => g.steps.length), [7, 6, 2, 3, 8]);
    const foam = told.find(a => a.is === "cartridge-inserts 9mm-luger foam");
    same(t, "the trays' steps, in the viewer's words", foam.steps.map(g => g.steps.map(s => s.title)), [["Set down the first tray", "The foam pads drop into the recesses", "100 rounds go in"], ["The centre cassette drops into its pocket", "The lid closes the cassette"]]);
    // ---- a tray in halves
    const inHalves = caliber => Parts.steps(good("cartridge-inserts").cfg, { product: "cartridge-inserts", caliber, variant: "foam" }, { split: true }), halved = inHalves("9mm-luger");
    same(t, "a tray in halves: how they are joined comes with it", halved.map(g => [g.category, g.steps.map(s => s.title)]), [["Trays", ["Set down one half of the tray", "The other half goes end to end with it", "Push the halves together", "Slide them into line until the bump clicks", "The foam pads drop into the recesses", "100 rounds go in"]], ["Supports", ["The centre cassette drops into its pocket", "The lid closes the cassette"]]]);
    same(t, "its steps count as the viewer's do, its pieces are the same", [halved.flatMap(g => g.steps.map(s => s.at)), halved.map(g => g.pieces)], [[0, 1, 2, 3, 4, 5, 6, 7], foam.steps.map(g => g.pieces)]);
    same(t, "nothing changes for a product without halves", Parts.steps(slider.p.cfg, slider.choice, { split: true }), slider.steps);
    // ---- what to buy
    const bill = (what, much, n = null, unit = null, once = false) => ({ what, much, n, unit, once });
    same(t, "a slider's cord and silica", slider.steps.map(g => g.buy), [[bill("Seal cord", "2 × 281 mm, 3 mm round, soft closed-cell silicone sponge, ASTM 2C1", 0.562, "m"), bill("Cord round the knob", "2 × 90 mm", 0.18, "m"), bill("Silica gel", "15 g of beads", 15, "g")], [bill("Cord in the divider's ends", "18.4 mm", 0.0184, "m")], [], [], []]);
    same(t, "and what has no group, a test's cord with it", Parts.buy(slider.p.cfg, slider.choice), [bill("Under each base", "6 stick-on rubber feet, 10 mm across and 3 mm thick"), bill("For each wall tie", "2 countersunk 4 mm screws, with plugs for your wall"), bill("Cord for the mouth test", "371 mm, once for the whole order", 0.371, "m", true)]);
    same(t, "a tray's foam and silica", foam.steps.map(g => g.buy), [[bill("Foam pad", "2, from 103 cm² of closed-cell sheet, 6.35 mm thick", 102.5, "cm²")], [bill("Silica gel", "6.7 g of beads", 6.7, "g")]]);
  },

  list() {
    const t = "list", SLIDER = "cartridge-slider", configs = Object.fromEntries(GOODS.map(p => [p.id, p.cfg]));
    const frame = (more = {}) => pick(SLIDER, more), big = frame({ caliber: "45-acp" }), insert = { product: "cartridge-inserts", caliber: "9mm-luger", variant: "foam" };
    const fresh = () => load().list, named = (list, name) => list.filter(p => p.name === name && !p.once), qty = (list, name) => sum(named(list, name), p => p.qty), total = list => sum(list, p => p.qty);
    const order = L => L.order(configs).pieces, rows = L => L.all().map(r => [r.caliber, r.n]);

    // ---- rows
    let L = fresh(); L.add(frame()); L.add(frame({ n: 2 }));
    same(t, "the same choice twice is one row with the sum", rows(L), [["9mm-luger", 3]]);
    L.add(frame({ front: "pull" })); same(t, "another front is another row, and the count is of what is in them", [L.all().length, L.count()], [2, 4]);
    L.remove(0); same(t, "a row removed", [L.all().length, L.count()], [1, 1]);
    same(t, "nothing, 0, 2.5, 5000, -3 and letters become 0, 0, 2, 999, 0, 0", ["", 0, 2.5, 5000, -3, "x"].map(n => { L.set(0, n); return L.all()[0].n; }), [0, 0, 2, 999, 0, 0]);
    same(t, "a row at 0 stays, and takes nothing", [L.all().length, order(L)], [1, []]);
    L.add(frame({ front: "pull", n: 5000 })); L.add(frame({ front: "pull", n: 5000 })); same(t, "nor does adding pass 999", L.all()[0].n, 999);
    const changes = load(); changes.list.add(frame()); changes.list.set(0, 2); changes.list.set(0, 2); changes.list.settings({ tests: false }); changes.list.remove(7);
    same(t, "an event for each change, none where nothing changed", changes.events(), 3);

    // ---- an order
    L = fresh(); L.add(frame({ n: 2 })); L.add(big); L.setWall(SLIDER, false);
    same(t, "2 frames of 9 mm and 1 of .45: 3 of the frame, as one piece", named(order(L), "Frame").map(p => p.qty), [3]);
    const one = Parts.pieces(good(SLIDER).cfg, good(SLIDER).path, frame()), tests = one.filter(p => p.once), own = Parts.pieces(good(SLIDER).cfg, good(SLIDER).path, big).filter(p => p.once && !tests.some(q => q.file === p.file));
    const onTest = () => order(L).filter(p => p.once), seven = fresh(); seven.add(frame({ n: 7 })); seven.setWall(SLIDER, false);
    same(t, "the tests count once, however many frames", [total(order(seven).filter(p => p.once)), total(order(seven))], [total(tests), total(tests) + 7 * total(one.filter(p => !p.once))]);
    same(t, "and once for both calibers, but for the strips that are each one's own", [total(onTest()), onTest().length, own.map(p => /45-acp_deck-click/.test(p.file))], [total(tests) + total(own), tests.length + own.length, [true, true]]);
    L.settings({ tests: false }); same(t, "and not at all when they are off", [onTest().length, total(order(L))], [0, 3 * total(one.filter(p => !p.once))]);
    L = fresh(); L.add(frame()); L.add(insert); L.setWall(SLIDER, false);
    none(t, "no two pieces of an order have one key", order(L).filter((p, i, all) => all.findIndex(q => q.key === p.key) !== i).map(p => p.name));
    ok(t, "pieces that differ in material, colour, profile or brim stay apart", new Set(order(L).map(p => JSON.stringify([p.file, p.material, p.color, p.profile, p.brim, p.once]))).size === order(L).length);
    for (const [what, f] of [["material", r => r.material = "ASA"], ["colour", r => r.color = "#123456"], ["brim", r => r.brim = 7], ["profile", (r, k) => k.print_files.find(x => x.name === "Frame").set = [4, 10, 4, 3]]]) {
      const cfg = whole(SLIDER), v = first(cfg.versions), k = v.calibers.find(c => c.id === "45-acp"); f(k.print_parts.find(r => r.name === "Frame"), k);
      const M = fresh(); M.add(frame()); M.add(big); same(t, `frames of another ${what} are two pieces`, named(M.order({ ...configs, [SLIDER]: cfg }).pieces, "Frame").map(p => p.qty), [1, 1]);
    }

    // ---- pieces by hand
    L = fresh(); L.add(frame({ n: 2 })); L.setWall(SLIDER, false);
    const knob = named(L.row(0, configs), "Knob")[0];
    L.setPiece(0, knob.key, knob.qty + 2, configs); same(t, "two knobs more", [qty(order(L), "Knob"), qty(L.row(0, configs), "Knob")], [knob.qty + 2, knob.qty + 2]);
    L.set(0, 3); same(t, "stay two more when the row's quantity changes", qty(order(L), "Knob"), knob.qty / 2 * 3 + 2);
    L.setPiece(0, knob.key, 0, configs); same(t, "a piece set to 0 is left out", [named(order(L), "Knob"), qty(L.row(0, configs), "Knob")], [[], 0]);
    L.set(0, 1); same(t, "and is never less than 0", [named(order(L), "Knob"), qty(L.row(0, configs), "Knob")], [[], 0]);
    L.setPiece(0, "no such piece", 4, configs); same(t, "a key that the row hasn't is not kept", Object.keys(L.all()[0].extra), [knob.key]);
    L.setPiece(0, knob.key, knob.qty / 2, configs); same(t, "back to what the row needs, nothing is kept", L.all()[0].extra, {});
    const fresh_ = load(); fresh_.list.add(frame()); same(t, "a piece can be set before anything was read, and it says whether it could be",
      [fresh_.list.setPiece(0, knob.key, 9, configs), fresh_.list.setPiece(0, "no such piece", 9, configs), fresh_.list.setPiece(5, knob.key, 9, configs), qty(order(fresh_.list), "Knob")], [true, false, false, 9]);
    const big_ = fresh(); big_.add(frame({ n: 500 })); const thousand = named(big_.row(0, configs), "Knob")[0];
    const asked = [1001, 5000, "", 3].map(n => { big_.setPiece(0, thousand.key, n, configs); return qty(big_.row(0, configs), "Knob"); });
    same(t, "a row that needs 1000 can be given more, up to 999 over that", [thousand.qty, asked], [1000, [1001, 1999, 0, 3]]);
    ok(t, "a row's pieces are without the tests", L.row(0, configs).every(p => !p.once) && L.row(9, configs) === null);

    // ---- for the wall
    const wallQty = (frames, name) => qty(Parts.wall(good(SLIDER).cfg, good(SLIDER).path, frames), name);
    L = fresh(); L.add(frame({ n: 2 })); L.add(big); L.add(big); L.add(insert); L.set(1, 3);
    same(t, "the wall is for all frames of the product", [L.wall(SLIDER, configs).frames, qty(order(L), "Clip"), qty(order(L), "Base")], [5, wallQty(5, "Clip"), 2]);
    same(t, "no wall for a product without its parts, or that isn't in the list", [L.wall("cartridge-inserts", configs), L.wall("cartridge-sorter", configs)], [null, null]);
    const clip = named(L.wall(SLIDER, configs).pieces, "Clip")[0]; L.setPiece("wall:" + SLIDER, clip.key, clip.qty + 3, configs); L.set(1, 4);
    same(t, "clips added to it stay added", qty(order(L), "Clip"), wallQty(6, "Clip") + 3);
    const handle = named(L.wall(SLIDER, configs).pieces, "Handle")[0]; L.setPiece("wall:" + SLIDER, handle.key, 1, configs); same(t, "and a handle, which no wall needs, by hand", qty(order(L), "Handle"), 1);
    L.setWall(SLIDER, false); same(t, "the wall removed", [L.wall(SLIDER, configs), named(order(L), "Clip"), named(order(L), "Base")], [{ frames: 6, on: false, pieces: [] }, [], []]);
    L.setWall(SLIDER, true); same(t, "and back", [L.wall(SLIDER, configs).on, qty(order(L), "Clip")], [true, wallQty(6, "Clip")]);
    L.setWall(SLIDER, false); L.remove(0); L.remove(0); L.add(frame()); same(t, "with its last frames gone, what was said of the wall is forgotten", L.wall(SLIDER, configs).on, true);

    // ---- settings
    same(t, "the settings before anything is chosen", fresh().settings(), { printer: null, bed: null, slicer: "other", nozzle: "0.4", colours: 1, petg: [], same: {}, tests: true });
    L = fresh(); const bed = { w: 220, d: 220, h: 250, off: [] };
    L.settings({ printer: "x", bed, slicer: "orca", nozzle: "0.6", colours: 4 }); L.settings({ slicer: "cura", nozzle: "1.0", colours: 0, bed: { w: -1 }, tests: "no", more: 1 });
    same(t, "what is no setting is not taken", L.settings(), { printer: "x", bed, slicer: "orca", nozzle: "0.6", colours: 4, petg: [], same: {}, tests: true });
    L = fresh(); L.add(frame({ n: 2 })); L.add(insert); L.settings({ tests: false }); L.setWall(SLIDER, false);
    const before = order(L), tray = named(before, "Tray").find(p => p.material === "PLA" && /inserts/.test(p.file));
    L.settings({ petg: [tray.key] }); let after = order(L);
    const got = after.find(p => p.file === tray.file);
    same(t, "a PLA part switched to PETG, its halves with it", [got.material, got.key === tray.key, got.halves.map(h => h.material), got.halves.some((h, i) => h.key === tray.halves[i].key), total(after)], ["PETG", false, ["PETG"], false, total(before)]);
    L.settings({ petg: [] });
    L = fresh(); L.add(frame()); L.add(big); L.add(insert); L.settings({ tests: false }); const apart = order(L);
    const black = list => Object.fromEntries(list.map(p => [p.color, "#000000"])), shapes = new Set(apart.map(p => JSON.stringify([p.file, p.material, p.profile, p.brim]))).size;
    L.settings({ same: black(apart) }); after = order(L);
    same(t, "all colours as one: what differed only by colour merges", [after.every(p => p.color === "#000000"), total(after), after.length, shapes < apart.length], [true, total(apart), shapes, true]);
    none(t, "and what became equal is one piece", after.filter((p, i) => after.findIndex(q => q.key === p.key) !== i).map(p => p.name));
    const alike = whole(SLIDER); for (const k of first(alike.versions).calibers) for (const r of k.print_parts) if (r.name === "Frame") r.color = k.id === "45-acp" ? "#111111" : "#222222";
    L = fresh(); L.add(frame({ n: 2 })); L.add(big); L.setWall(SLIDER, false); L.settings({ same: { "#111111": "#222222" } });
    same(t, "two colours mapped to one: the frames are one piece again", named(L.order({ ...configs, [SLIDER]: alike }).pieces, "Frame").map(p => [p.qty, p.color]), [[3, "#222222"]]);

    L = fresh(); L.add(frame()); L.add(big); L.add(insert); L.setWall(SLIDER, false); L.settings({ tests: false });
    const front = list => list.filter(p => /front-knob/.test(p.file)), mine_ = front(L.row(1, configs))[0], theirs_ = front(L.row(0, configs))[0];
    L.setPiece(1, mine_.key, mine_.qty + 2, configs); L.settings({ same: { [mine_.color]: theirs_.color } });
    same(t, "a piece added by hand stays added when its colour is mapped to another", front(order(L)).map(p => [p.qty, p.color]), [[mine_.qty + theirs_.qty + 2, theirs_.color]]);
    const pla = L.row(2, configs).find(p => p.name === "Tray"); L.setPiece(2, pla.key, 4, configs); L.settings({ petg: [pla.key] });
    same(t, "and when it is switched to PETG", order(L).filter(p => p.file === pla.file).map(p => [p.material, p.qty]), [["PETG", 4]]);

    // ---- missing
    L = fresh(); for (const more of [{ product: "gone" }, { caliber: "gone" }, { variant: "gone" }, { front: "gone" }, { product: "constructor" }]) L.add(frame(more));
    const lost = L.order(configs);
    same(t, "what the configs haven't is named, and left out", [lost.pieces, lost.missing.length, lost.missing.every(w => /gone|constructor/.test(w)), L.row(2, configs)], [[], 5, true, null]);

    const gone = { product: SLIDER, wall: { frames: 1, drawers: [["38-spl", "insert", "knob", 1]], joints: { base: 1, shelf: 2, hook: 0 } }, n: 1 };
    L = fresh(); L.add(gone); const short_ = L.order(configs);
    same(t, "a wall's joint that the config no longer has is named, the rest of the wall is kept", [short_.missing, qty(short_.pieces, "Base"), qty(short_.pieces, "Frame")], [[`${SLIDER}: the joint shelf`], 1, 1]);
    const linked = L.fromLink(L.link(), configs); same(t, "in a link too", [linked.lost, linked.list.rows.length], [[`${SLIDER}: the joint shelf`], 1]);

    // ---- a Playground's wall, against what viewer/prints.js counts for it
    const drawers = [["9mm-luger", "insert", "knob", 3], ["45-acp", "foam", "pull", 1], ["38-spl", "foam", "knob", 1], ["357-mag", "insert", "pull", 1]];      // 4 frames: 9 mm with .45, two 9 mm, .38, .357
    const joints = { base: 2, "foot-left": 2, "foot-right": 2, "cover-plain": 2, "cover-handle": 1, handle: 1, "handle-lock": 1, tie: 1, pin: 1, clip: 11 }, built = { product: SLIDER, wall: { frames: 4, drawers, joints }, n: 1 };
    L = fresh(); L.add(built); L.settings({ tests: false });
    const mine = new Map(); for (const p of order(L)) mine.set(p.file, (mine.get(p.file) || 0) + p.qty);
    const theirs = counted(drawers, joints);
    same(t, "a Playground wall: every part as often as the viewer's list prints it", [...mine].sort(), [...theirs].map(([f, n]) => [good(SLIDER).path + f, /clip\.stl$/.test(f) ? joints.clip : n]).sort());
    same(t, "its frames, and the dividers of those for two", [qty(order(L), "Frame"), qty(order(L), "Divider")], [4, 2]);
    same(t, "it needs no wall beside its own", [L.wall(SLIDER, configs), L.count()], [null, 1]);
    L.add(frame({ n: 2 })); same(t, "and its frames don't count for the one of the other rows", [L.wall(SLIDER, configs).frames, qty(order(L), "Frame"), qty(order(L), "Base")], [2, 6, 3]);
    L.add(built); same(t, "the same wall again is twice that wall", [L.all().length, L.all()[0].n, qty(order(L), "Frame")], [2, 2, 10]);
    const clips = named(L.row(0, configs), "Clip")[0]; L.setPiece(0, clips.key, clips.qty + 1, configs); same(t, "its pieces can be changed too", qty(order(L), "Clip"), 22 + 1 + wallQty(2, "Clip"));
    L.settings({ tests: true }); const due = new Map();
    for (const [caliber, variant, front] of [...drawers, ["9mm-luger", "insert", "knob"]]) for (const p of Parts.pieces(good(SLIDER).cfg, good(SLIDER).path, { caliber, variant, front })) if (p.once) due.set(p.file, Math.max(p.qty, due.get(p.file) || 0));      // the last: the other rows'
    same(t, "its tests are those of its drawers, once: each file and how often", order(L).filter(p => p.once).map(p => [p.file, p.qty]).sort(), [...due].sort());

    // ---- the link
    L = fresh(); L.add(frame({ n: 2 })); L.add(insert); L.add(built); L.add({ product: "cartridge-sorter", caliber: "9mm-luger", variant: "motor" });
    const k = named(L.row(0, configs), "Knob")[0]; L.setPiece(0, k.key, 5, configs); L.setPiece("wall:" + SLIDER, named(L.wall(SLIDER, configs).pieces, "Clip")[0].key, 9, configs); L.settings({ bed, printer: "x", colours: 2, petg: [tray.key], same: { "#111111": "#222222" }, tests: false }); L.done("plate", true);
    const link = L.link(), want = L.order(configs), M = load(), read_ = M.list.fromLink(link, configs);
    ok(t, "the link is short and safe in an address", /^1\.[\w-]+$/.test(link) && link.length < 1500, link.length + " characters");
    same(t, "reading it changes nothing", [M.list.all(), M.list.settings().tests, M.box.map.size, read_.lost], [[], true, 0, []]);
    M.list.replace(read_.list, read_.settings);
    same(t, "a link gives the same order back", M.list.order(configs), want);
    same(t, "and no ticks", M.list.done("plate"), false);
    const P = load(); P.list.replace({ rows: [], wall: { [SLIDER]: false } }); P.list.add(frame()); same(t, "what a link says of the wall of a product it hasn't is not kept", P.list.wall(SLIDER, configs).on, true);
    const mineNow = L.all(), stored = L.box, cuts = [...Array(link.length).keys()].map(n => link.slice(0, n));
    none(t, "a link cut off anywhere says so and gives nothing", cuts.filter(c => { try { const r = L.fromLink(c, configs); return !r.lost.length || r.list.rows.length; } catch { return true; } }).map(c => c.length));
    const packed = o => "1." + Buffer.from(JSON.stringify(o)).toString("base64url");
    const odd = L.fromLink(packed({ r: [["gone", "9mm-luger", 0, 0, 1], [SLIDER, "9mm-luger", "insert", "knob", 5000, { __proto__x: "y", a: 1.5 }], ["../x", "a", 0, 0, 1], [SLIDER, "gone", 0, 0, 1], null, 7, [SLIDER, [1, "x", {}], 1]], w: { "cartridge-slider": "yes", "../y": false }, s: { bed: { w: "big" }, nozzle: "9", colours: 3, evil: 1 } }), configs);
    same(t, "a link with an unknown product and fields that can't be: what is good is offered, the rest named", [odd.list, odd.lost.length, odd.lost.some(w => /gone/.test(w)), odd.settings],
      [{ rows: [{ product: SLIDER, caliber: "9mm-luger", variant: "insert", front: "knob", n: 999, extra: {} }], wall: {} }, 3, true, { ...fresh().settings(), colours: 3 }]);
    same(t, "each thing lost is said once", odd.lost, ["the product gone", "a row that can't be read", `${SLIDER}: the caliber gone`]);
    same(t, "a link is read with its # or #share/ too", ["#", "#share/"].map(x => L.fromLink(x + link, configs)), [read_, read_]);
    same(t, "and the reader's own list is as it was", [L.all(), L.done("plate")], [mineNow, true]);
    none(t, "no link makes it throw", ["", "1.", "2.abc", "1.!!!", null, undefined, 5, packed(null), packed([1]), packed({ r: 5, w: [], s: "x" }), "1." + "A".repeat(2000000)].filter(x => { try { return !L.fromLink(x, configs).lost.length && x !== packed({ r: 5, w: [], s: "x" }); } catch { return true; } }).map(String));
    const many = L.fromLink(packed({ r: Array.from({ length: 150 }, (_, i) => [SLIDER, "c" + i, 0, 0, 1]) }));
    same(t, "at most 100 rows", [many.list.rows.length, many.lost.length], [100, 1]);

    // ---- ticks
    const ticked = f => { const M = fresh(); M.add(frame()); M.done("a", true); M.done("b", true); M.done("b", false); f(M); return [M.done("a"), M.done("b")]; };
    same(t, "ticks are kept, and after the link is made", ticked(M => M.link()), [true, false]);
    same(t, "after what leaves the plates as they are", ticked(M => { M.settings({ slicer: "prusa", colours: 3, printer: "y", tests: true }); M.set(0, 1); }), [true, false]);
    for (const [what, f] of [["rows", M => M.set(0, 2)], ["a new row", M => M.add(big)], ["pieces", M => M.setPiece(0, knob.key, 9, configs)], ["the wall", M => M.setWall(SLIDER, false)], ["the bed", M => M.settings({ bed })], ["the nozzle", M => M.settings({ nozzle: "0.6" })], ["PETG", M => M.settings({ petg: ["k"] })], ["the colours' map", M => M.settings({ same: { "#111111": "#222222" } })], ["the tests", M => M.settings({ tests: false })]])
      same(t, `ticks are gone after a change of ${what}`, ticked(f), [false, false]);

    const D = load(); D.list.add(frame()); D.list.set(0, 2); D.list.done("a", true); D.list.done("a", false); D.list.set(0, 3); D.list.done("a", true); D.list.settings({ slicer: "prusa" }); D.list.set(0, 1); D.list.set(0, 2);
    same(t, "the event says when a change threw ticks away", D.dropped, [false, false, false, false, false, false, false, true, false]);
    D.list.done("b", true); const G = load(D.box); D.list.set(0, 5); G.win.dispatchEvent(Object.assign(new Event("storage"), { key: "print.list" }));
    same(t, "also when another tab made it", G.dropped, [true]);

    // ---- the cache
    let reads = 0; const reading = ["choices", "joints", "pieces", "parted", "wall"], counting = Object.fromEntries(Object.entries(Parts).map(([k, f]) => [k, (...a) => { if (reading.includes(k)) reads++; return f(...a); }])), H = load(undefined, counting).list, own_ = structuredClone(configs);
    H.add(frame({ n: 2 })); H.add(built); const was = H.order(own_), after1 = reads; H.order(own_); H.set(0, 2); H.order(own_);
    same(t, "a config is read once, however often the order is made", reads - after1, 0);
    for (const list of [H.order(own_).pieces, H.row(0, own_), H.wall(SLIDER, own_).pieces]) for (const p of list) for (const f of [() => p.profile.walls = 99, () => p.figures["0.4"].g = 99, () => p.mesh.index = 99, () => p.halves.push(1), () => p.qty = 99]) try { f(); } catch { /* frozen */ }
    same(t, "what a caller does with the pieces doesn't change the next order", H.order(own_), was);

    // ---- what is stored
    const A = load(); A.list.add(frame({ n: 2 })); A.list.done("a", true);
    same(t, "one key, with a version", [[...A.box.map.keys()], JSON.parse(A.box.map.get("print.list")).v], [["print.list"], 1]);
    const B = load(A.box); same(t, "another page finds it", [B.list.all(), B.list.count(), B.list.done("a")], [A.list.all(), 2, true]);
    A.list.add(big); B.win.dispatchEvent(Object.assign(new Event("storage"), { key: "print.list" }));
    same(t, "another tab's change is taken up, and told", [B.list.count(), B.events()], [3, 1]);
    for (const [what, text] of [["broken", "{"], ["old", JSON.stringify({ rows: [frame()] })], ["odd", JSON.stringify({ v: 1, rows: 5, wall: null, settings: [], done: {} })]]) { const box = fakeStore(); box.map.set("print.list", text); const C = load(box).list; same(t, `${what} storage is an empty list`, [C.all(), C.count(), C.done("a"), C.settings().tests], [[], 0, false, true]); }
    for (const [what, box] of [["throws", { getItem() { throw new Error("no"); }, setItem() { throw new Error("no"); } }], ["is full", { getItem: () => null, setItem() { throw new Error("full"); } }], ["is not there", undefined]]) {
      const C = load(box === undefined ? null : box); C.list.add(frame()); C.list.add(frame()); C.list.done("a", true);
      same(t, `storage that ${what}: the list works in memory`, [C.list.count(), total(C.list.order(configs).pieces) > 0, C.list.done("a"), C.events()], [2, true, true, 3]);
    }
    const bare_ = require("../print/list.js"); same(t, "without a document or storage it loads and counts", [bare_.count(), bare_.add(frame()), bare_.count()], [0, 0, 1]);
  },

  // ------------------------------------------------------------------ the packing: made-up pieces of upright boxes, and what lies on the plates measured in mm, from the pieces' own corners
  pack() {
    const t = "pack", Pack = require("../print/pack.js"), Printers = require("../print/printers.js"), bed = (w, d = w, h = 200, off = []) => ({ w, d, h, off });
    const goods = defs => { const pieces = [], outlines = {}, forms = {}; for (const { key, boxes, tall = 10, brim = 0, ...more } of defs) { forms[key] = { boxes: middled(boxes), tall, brim }; outlines[key] = outlineOf(Pack, forms[key]); pieces.push({ key, name: key, qty: 1, material: "PLA", color: "#111111", brim, change: null, once: false, order: 0, halves: null, ...more }); } return { pieces, outlines, forms }; };
    const packed = (defs, b, settings = { tests: true }) => { const g = goods(defs); return { ...g, ...Pack.plates(g.pieces, g.outlines, b, settings) }; }, square = (key, w, d = w, more) => ({ key, boxes: [[0, 0, w, d]], ...more });
    const has = r => r.plates.map(p => p.pieces.map(q => q.piece.key).sort().join(" ")), good = (what, r, b) => none(t, `${what}: measured in mm`, faults(r, r.forms, b));

    // ---- outlines
    const dots = o => { const n = Math.ceil(o.w), words = n + 31 >> 5; return Array.from({ length: Math.ceil(o.d) }, (_, y) => Array.from({ length: n }, (_, x) => o.bits[y * words + (x >> 5)] >>> (x & 31) & 1).join("")); }, count = o => dots(o).join("").replace(/0/g, "").length;
    const slab = Pack.outline([-20, -15, 0, 20, -15, 0, 20, 15, 7, -20, 15, 7], [0, 1, 2, 0, 2, 3], 0);
    same(t, "an outline is filled between its corners, to the dot", [slab.w, slab.d, slab.h, count(slab)], [40, 30, 7, 1200]);
    const L = { boxes: middled([[0, 0, 6, 2], [0, 0, 2, 4]]), tall: 3, brim: 0 };
    same(t, "its first row is the front, its first dot the left", dots(outlineOf(Pack, L)), ["111111", "111111", "110000", "110000"]);
    same(t, "a ring keeps its hole", count(outlineOf(Pack, { boxes: ringOf(50, 40, 5), tall: 3, brim: 0 })), 50 * 40 - 40 * 30);
    const odd = Pack.outline([-10.2, -5.05, 0, 10.2, -5.05, 0, 10.2, 5.05, 4, -10.2, 5.05, 4], [0, 1, 2, 0, 2, 3], 0); same(t, "a broken size is kept, and its dots are rounded outwards", [odd.w, odd.d, dots(odd).length, dots(odd)[0].length, count(odd)], [20.4, 10.1, 11, 21, 231]);
    {
      const next = dice(7), lost = [], wide = []; let far = 0;
      for (const brim of [0, 3, 5]) {                  // slanted triangles, and points in and around them
        const v = [], f = []; for (let i = 0; i < 36; i++) v.push(next() * 90 - 45, next() * 60 - 30, next() * 9); for (let i = 0; i < 36; i += 3) f.push(i, i + 1, i + 2);
        const o = Pack.outline(v, f, brim), rows = dots(o), W = rows[0].length, D = rows.length, on = (x, y) => (rows[Math.floor(y + D / 2)] || "")[Math.floor(x + W / 2)] === "1", at = i => [v[i * 3], v[i * 3 + 1]];
        for (let n = 0; n < 40000; n++) {
          const i = 3 * Math.floor(next() * 12), [a, b, c] = [at(i), at(i + 1), at(i + 2)]; let p = next(), q = next(); if (p + q > 1) { p = 1 - p; q = 1 - q; }
          const turn = next() * 7, r = brim * .999 * Math.sqrt(next()), x = a[0] + p * (b[0] - a[0]) + q * (c[0] - a[0]) + r * Math.cos(turn), y = a[1] + p * (b[1] - a[1]) + q * (c[1] - a[1]) + r * Math.sin(turn); if (!on(x, y)) lost.push(`${brim}: ${x.toFixed(2)}, ${y.toFixed(2)}`);
        }
        rows.forEach((row, y) => [...row].forEach((bit, x) => { if (bit !== "1") return; const p = [x + .5 - W / 2, y + .5 - D / 2]; let near = 1e9; for (let i = 0; i < 36; i += 3) near = Math.min(near, toTriangle(p, at(i), at(i + 1), at(i + 2))); far = Math.max(far, near - brim); if (near > brim + 2.2) wide.push(`${brim}: ${p}`); }));
      }
      none(t, "no point of slanted parts, or of their brim, is outside of the dots", lost); none(t, `and the dots go no farther than their rounding (${far.toFixed(2)} mm to a dot's middle)`, wide);
      const v = new Float32Array(300000 * 3), f = new Uint32Array(200000 * 3); for (let i = 0; i < 300000; i++) { v[i * 3] = next() * 200 - 100; v[i * 3 + 1] = next() * 200 - 100; v[i * 3 + 2] = next() * 50; }
      for (let i = 0; i < 200000; i++) { const a = i, near = 1 + Math.floor(next() * 3); f.set([a, a, a], i * 3); v.set([v[a * 3] + near, v[a * 3 + 1], 0], 3 * (200000 + i % 100000)); f[i * 3 + 1] = 200000 + i % 100000; f[i * 3 + 2] = (i * 7919) % 200000; }      // many are long: the worst there is
      const from = Date.now(), o = Pack.outline(v, f, 5), ms = Date.now() - from; ok(t, "200,000 triangles, most as long as the part", ms < 1500 && o.w > 200, `${ms} ms`);
      const fine = new Float32Array(100489 * 3), small = new Uint32Array(200000 * 3); let k = 0; for (let y = 0; y < 317; y++) for (let x = 0; x < 317; x++) fine.set([x * .7 - 110.6, y * .7 - 110.6, 1], (y * 317 + x) * 3); for (let y = 0; y < 316 && k < 600000; y++) for (let x = 0; x < 316 && k < 600000; x++) { const a = y * 317 + x; small.set([a, a + 1, a + 318, a, a + 318, a + 317].slice(0, 600000 - k), k); k += 6; }
      const since = Date.now(); Pack.outline(fine, small, 5); const took = Date.now() - since; ok(t, "200,000 small ones, as a real part has", took < 500, `${took} ms`);
    }
    same(t, "a size is rounded upwards to a hundredth, but for what a file's rounding is", [40, 40.0008, 40.004, 40.012].map(w => { const o = outlineOf(Pack, { boxes: middled([[0, 0, w, 20]]), tall: 5, brim: 0 }); return [o.w, dots(o)[0].length]; }), [[40, 40], [40, 40], [40.01, 41], [40.02, 41]]);
    for (const [what, v, f] of [["nothing", [], []], ["a corner that is no number", [0, 0, 0, 1, NaN, 0, 1, 1, 0], [0, 1, 2]]]) ok(t, `a mesh of ${what} is an error`, throws(() => Pack.outline(v, f, 0)));

    // ---- one plate
    const six = packed([square("a", 40, 40, { qty: 6 })], bed(140, 100)); same(t, "six of one square on one plate", has(six), ["a a a a a a"]); good("six squares", six, bed(140, 100));
    same(t, "with not a millimetre to spare: 40 + 5 + 40 + 5 + 40", [130, 129].map(w => packed([square("a", 40, 40, { qty: 6 })], bed(w, 85)).plates.length), [1, 2]);
    const corner = [{ key: "L", boxes: [[0, 0, 100, 40], [0, 0, 40, 100]] }, square("s", 55)], inL = packed(corner, bed(100)); same(t, "an L takes a square into its corner", has(inL), ["L s"]); good("the L and its square", inL, bed(100));
    same(t, "but not one that would come nearer than 5 mm", has(packed([corner[0], square("s", 55.5)], bed(100))), ["L", "s"]);
    const holed = packed([{ key: "ring", boxes: ringOf(100, 100, 10) }, square("s", 60)], bed(100)); same(t, "and a ring one into its hole", has(holed), ["ring s"]); good("the ring", holed, bed(100));
    const brims = [square("a", 40, 40, { brim: 3, qty: 2 })]; same(t, "5 mm is between the brims, and a brim may reach the bed's edge", [[97, 46], [96, 46], [97, 45]].map(([w, d]) => { const r = packed(brims, bed(w, d)); return [r.plates.length, r.unfit.length]; }), [[1, 0], [2, 0], [0, 1]]); good("two with brims", packed(brims, bed(97, 46)), bed(97, 46));
    const plate = packed([square("a", 100, 20, { tall: 12 }), square("b", 30, 30, { tall: 31 })], bed(100, 100)).plates[0]; same(t, "a plate says how tall its tallest piece is", plate.h, 31);

    // ---- turns, corners, height
    const long = packed([square("a", 100, 20)], bed(30, 110)); ok(t, "a piece is turned where only that fits", [90, 270].includes(long.plates[0].pieces[0].turn)); good("the turned piece", long, bed(30, 110));
    const notched = [{ key: "n", boxes: [[0, 0, 100, 60], [0, 0, 70, 100]] }], corners = { "0": [82, 72, 100, 100], "90": [0, 82, 28, 100], "180": [0, 0, 18, 28], "270": [72, 0, 100, 18] };       // the notch is at its back right corner; turned against the clock it comes to the others
    for (const [turn, off] of Object.entries(corners)) { const b = bed(100, 100, 50, [off]), r = packed(notched, b); same(t, `a notch over a corner that can't be reached: turned by ${turn}`, r.plates.map(p => p.pieces.map(q => [q.x, q.y, q.turn])), [[[50, 50, +turn]]]); good(`turned by ${turn}`, r, b); }
    const off = bed(100, 100, 50, [[0, 0, 18, 28]]); same(t, "5 mm to such a corner", [77, 78].map(w => packed([square("a", w, 100)], off).unfit.length), [0, 1]); good("beside the corner", packed([square("a", 30, 30, { qty: 4 })], off), off);
    same(t, "as high as the printer, and not higher", [50, 50.2].map(tall => packed([square("a", 20, 20, { tall })], bed(100, 100, 50)).unfit.map(u => u.needs)), [[], [[20, 20, 50.2]]]);

    // ---- what goes together
    const pair = (a, b) => packed([square("a", 20, 20, a), square("b", 20, 20, b)], bed(100)).plates.length;
    same(t, "two materials, colours or change heights are two plates, two of the same one", [pair({}, { material: "PETG" }), pair({}, { color: "#222222" }), pair({ change: .6 }, {}), pair({ change: .6 }, { change: .8 }), pair({ change: .6 }, { change: .6 }), pair({}, {}), pair({ change: 0 }, {})], [2, 2, 2, 2, 1, 1, 1]);
    const said = packed([square("a", 20, 20, { material: "PETG", color: "#abcdef", change: .6 })], bed(100)).plates[0]; same(t, "a plate says what it is of", [said.material, said.color, said.change, said.tests], ["PETG", "#abcdef", .6, false]);
    const merged = same_ => { const { list } = load(), { path: _, id, cfg } = GOODS.find(p => p.id === "cartridge-slider"); list.add({ product: id, caliber: Parts.choices(cfg).calibers[0].id, n: 1 }); list.settings({ same: same_ }); const { pieces } = list.order({ [id]: cfg }), o = outlineOf(Pack, { boxes: middled([[0, 0, 20, 20]]), tall: 5, brim: 0 }); return new Set(Pack.plates(pieces, Object.fromEntries(pieces.flatMap(p => [p, ...p.halves || []]).map(p => [p.key, o])), bed(256), { tests: false }).plates.map(p => p.color)); };
    const colours = [...merged({})]; same(t, "colours that are printed as one come merged from the printing list, and lie together", [colours.length > 1, [...merged(Object.fromEntries(colours.slice(1).map(c => [c, colours[0]])))]], [true, [colours[0]]]);
    const tested = [square("big", 90), square("try", 20, 20, { once: true, order: 9 }), square("try2", 20, 20, { once: true, order: 9, color: "#222222" }), square("small", 20)], firsts = packed(tested, bed(100)); same(t, "test pieces are on the first plates, alone", firsts.plates.map(p => [p.tests, p.pieces.map(q => q.piece.key)]), [[true, ["try"]], [true, ["try2"]], [false, ["big"]], [false, ["small"]]]);
    same(t, "unless they are not asked for", packed([square("a", 20), square("try", 20, 20, { once: true })], bed(100), { tests: false }).plates.map(p => [p.tests, p.pieces.length]), [[false, 2]]);
    const ordered = [square("c", 90, 90, { order: 2 }), square("b", 80, 80, { order: 1 }), square("d", 90, 90, { order: 2, color: "#222222" }), square("a", 90, 90, { order: 0, color: "#222222" })]; same(t, "the other plates follow the products' order, and what comes first in the list", has(packed(ordered, bed(100))), ["a", "b", "c", "d"]);
    same(t, "a plate goes by its earliest piece", has(packed([square("one", 95, 95, { order: 1 }), square("late", 95, 60, { order: 5 }), square("early", 20, 20)], bed(100))), ["early late", "one"]);
    same(t, "of one order, by the piece that is first in the list", has(packed([square("first", 20), square("big", 95), square("late", 95, 60)], bed(100))), ["first late", "big"]);

    // ---- too large
    const halved = (n, w) => { const g = goods([square("whole", 60, 150, { qty: 2, brim: 2 }), square("front", 60, 80, { qty: n }), square("back", w, 80, { color: "#222222" }), square("small", 20)]), half = key => g.pieces.find(p => p.key === key); half("whole").halves = [half("front"), half("back")]; const pieces = [half("whole"), half("small")]; return { ...g, pieces, ...Pack.plates(pieces, g.outlines, bed(100), {}) }; };
    const both = halved(1, 60), tally = r => { const n = {}; for (const p of r.plates) for (const q of p.pieces) n[q.piece.key] = (n[q.piece.key] || 0) + 1; return Object.fromEntries(Object.entries(n).sort()); };
    same(t, "a piece too large is printed in its halves", [tally(both), both.unfit], [{ back: 2, front: 2, small: 1 }, []]); same(t, "each as often as one whole takes it", tally(halved(2, 60)), { back: 2, front: 4, small: 1 }); good("the halves", { ...both, asked: { front: 2, back: 2, small: 1 } }, bed(100));
    const no = halved(1, 120); same(t, "if one of them doesn't fit, the whole is named once, with its number and its size with the brim", [tally(no), no.unfit.map(u => [u.piece.key, u.piece.qty, u.needs])], [{ small: 1 }, [["whole", 2, [64, 154, 10]]]]);
    const whole_ = goods([square("whole", 60, 90), square("half", 60, 45)]); whole_.pieces[0].halves = [whole_.pieces[1]]; same(t, "one that fits stays whole", has(Pack.plates([whole_.pieces[0]], whole_.outlines, bed(100), {})), ["whole"]);
    same(t, "when only a corner stops it, that is said", [[78, 100], [101, 100], [78, 101]].map(([w, d]) => packed([square("a", w, d)], off).unfit.map(({ needs, corner }) => [needs, corner])), [[[[78, 100, 10], true]], [[[101, 100, 10], undefined]], [[[78, 101, 10], undefined]]]); same(t, "not when it is too high as well", packed([square("a", 78, 100, { tall: 60 })], off).unfit[0].corner, undefined);
    const tiny = packed([square("a", 20), square("b", 30)], bed(5)); same(t, "a bed smaller than every piece: all are named", [tiny.plates, tiny.unfit.map(u => u.piece.key)], [[], ["a", "b"]]);
    same(t, "a bed of 100.9 mm counts as 100", [100, 100.5].map(w => packed([square("a", w)], bed(100.9)).unfit.length), [0, 1]); same(t, "nothing to print is no plate", packed([square("a", 20, 20, { qty: 0 })], bed(100)).plates, []);
    const beds = [["0", bed(0, 200)], ["0.5", bed(.5, 200)], ["-5", bed(200, -5)], ["no number", bed(NaN, 200)], ["no end", bed(200, Infinity)], ["text", bed("200", 200)], ["no width", { d: 200, h: 200, off: [] }], ["no height", { w: 200, d: 200, off: [] }], ["nothing at all", undefined]];
    none(t, "a bed with a side of less than 1 mm, or none, is an error in words", beds.filter(([, b]) => !/bed/.test(errorOf(() => packed([square("a", 20)], b)))).map(b => b[0]));
    const counted_ = (qty, half) => { const g = goods([square("whole", 60, 150, { qty }), square("half", 60, 75, { qty: half })]); g.pieces[0].halves = [g.pieces[1]]; return errorOf(() => Pack.plates([g.pieces[0]], g.outlines, bed(100), {})); };
    none(t, "a number that isn't whole is an error in words, a half's too", [undefined, null, 2.5, -1, NaN, Infinity, "3"].flatMap(n => [[n, 1], [1, n]]).concat([[1, 0]]).filter(([a, b]) => !/how many/.test(counted_(a, b))).map(String)); same(t, "whole ones are none", counted_(2, 1), "");
    ok(t, "a piece without an outline is an error with its name", /gadget/.test(errorOf(() => Pack.plates([{ ...goods([square("a", 20)]).pieces[0], key: "x", name: "gadget" }], {}, bed(100), {}))));

    // ---- in the middle of the bed
    const at = r => r.plates.map(p => p.pieces.map(q => [q.x, q.y])), extent = (r, i = 0) => { const all = r.plates[i].pieces.flatMap(q => lying(r.forms[q.piece.key], q).map(b => [b[0] - q.piece.brim, b[1] - q.piece.brim, b[2] + q.piece.brim, b[3] + q.piece.brim])); return [0, 1, 2, 3].map(k => Math[k < 2 ? "min" : "max"](...all.map(b => b[k]))); };
    same(t, "a small piece lies in the middle", [at(packed([square("a", 20)], bed(200, 120))), at(packed([square("a", 20)], bed(256, 256, 256, [[0, 0, 18, 28]])))], [[[[100, 60]]], [[[128, 128]]]]);
    const two = packed([square("a", 40, 40, { qty: 2, brim: 2 })], bed(200, 120)), [a, b, c, d] = extent(two); same(t, "several move there together, 5 mm apart as before, to within half a millimetre", [c - a, d - b, Math.abs(a + c - 200) <= 1, Math.abs(b + d - 120) <= 1], [93, 44, true, true]);
    const wide_ = packed([square("a", 74, 90)], off); same(t, "as near to it as the corner allows, still 5 mm from that", extent(wide_), [23, 5, 97, 95]); good("beside the corner, moved", wide_, off);
    const low = bed(100, 83, 50, off.off), behind = packed([square("a", 84, 50)], low); same(t, "or behind the corner, where there is no room beside it", extent(behind), [8, 33, 92, 83]); good("behind the corner, moved", behind, low);

    // ---- a plate that is saved: laid the largest first these take two, however it is done; then the pieces of one of them find room on the other
    const saved = packed([{ key: "a", boxes: [[0, 0, 20, 40]], qty: 2 }, { key: "b", boxes: [[0, 0, 55, 20], [0, 0, 20, 65]] }, { key: "c", boxes: [[0, 0, 20, 70]] }, { key: "d", boxes: [[0, 0, 75, 20], [0, 0, 20, 50]] }], bed(100)); same(t, "a plate whose pieces find room on another is taken away", has(saved), ["a a b c d"]); good("what is left", saved, bed(100));

    // ---- at random, always the same
    const wrong = [], left = []; let plates = 0, laid = 0;
    for (let seed = 1; seed <= 150; seed++) {
      const { defs, b } = atRandom(seed), r = packed(defs, b); plates += r.plates.length; laid += sum(r.plates, p => p.pieces.length); wrong.push(...faults(r, r.forms, b).map(f => `${seed}: ${f}`)); left.push(...emptied(r, r.forms, b).map(i => `${seed}: plate ${i}`));
      for (const u of r.unfit) if (fitsAlone(r.forms[u.piece.key], b)) wrong.push(`${seed}: ${u.piece.key} would have fitted`);
    }
    none(t, `${laid} boxes, Ls and rings on ${plates} plates, 150 lists at random: measured in mm`, wrong); none(t, "no plate's pieces all fit on the others", left);
    const again = atRandom(5), once = packed(again.defs, again.b), twice = packed(again.defs, again.b); same(t, "the same list gives the same plates", twice.plates, once.plates);
    const kept = JSON.stringify(goods(again.defs)), g = goods(again.defs); Pack.plates(g.pieces, g.outlines, again.b, {}); same(t, "and what it was given stays as it was", JSON.stringify(g), kept);

    // ---- many
    for (const [n, limit] of [[110, 5], [500, 20]]) {
      const b = bed(256, 256, 256, [[0, 0, 18, 28]]), defs = Array.from({ length: 25 }, (_, i) => ({ ...atRandom(100 + i, 10 + i * 6).defs[0], key: "p" + i, qty: Math.floor(n / 25) + (i < n % 25 ? 1 : 0), brim: i % 5 ? 0 : 5, color: i % 3 ? "#111111" : "#222222" })), g_ = goods(defs), from = Date.now(), r = { ...g_, ...Pack.plates(g_.pieces, g_.outlines, b, {}) }, s = (Date.now() - from) / 1000;
      ok(t, `${n} pieces on 256 mm in less than ${limit} s`, s < limit && sum(r.plates, p => p.pieces.length) === n, `${s.toFixed(1)} s, ${r.plates.length} plates`); good(`${n} pieces`, r, b);
    }

    // ---- the worker
    const answers = [], self = { postMessage: a => answers.push(a) }; vm.runInNewContext(read("print/pack.js"), { self }, { filename: "pack.js" });
    const asked = goods([square("a", 40, 40, { qty: 3 }), square("b", 300)]); self.onmessage({ data: { id: 7, pieces: asked.pieces, outlines: asked.outlines, bed: bed(100), settings: {} } }); self.onmessage({ data: { id: 8, pieces: asked.pieces, outlines: {}, bed: bed(100), settings: {} } }); self.onmessage({ data: null });
    for (const w of [0, .5, NaN, undefined]) { answers.length = 3; self.onmessage({ data: { id: 9, pieces: asked.pieces, outlines: asked.outlines, bed: { ...bed(100), w }, settings: {} } }); same(t, `a bed ${w} wide is answered with an error`, [answers.length, answers[3].id, Object.keys(answers[3]), /bed/.test(answers[3].error)], [4, 9, ["id", "error"], true]); }
    same(t, "as a worker it gives the same answer", [answers[0].id, answers[0].plates, answers[0].unfit], [7, ...Object.values(Pack.plates(asked.pieces, asked.outlines, bed(100), {}))]);
    same(t, "and an error is told, with the number of the question", [answers[1].id, Object.keys(answers[1]), typeof answers[1].error, typeof answers[2].error], [8, ["id", "error"], "string", "string"]);
    const page = { self: {}, document: {} }; vm.runInNewContext(read("print/pack.js"), page); ok(t, "on a page it listens to nothing", !("onmessage" in page.self));

    // ---- printers
    const slicers = ["prusa", "bambu", "orca", "other"]; none(t, `the ${Printers.LIST.length} printers have a size, a slicer and a name of their own`, Printers.LIST.filter((p, i) => !/^[a-z0-9-]+$/.test(p.id) || !p.name || !slicers.includes(p.slicer) || ![p.bed.w, p.bed.d, p.bed.h].every(x => Number.isInteger(x) && x >= 150 && x <= 500) || Printers.LIST.findIndex(q => q.id === p.id || q.name === p.name) !== i || !p.bed.off.every(([a, c, d, e]) => a < d && c < e && d <= p.bed.w && e <= p.bed.d)).map(p => p.id));
    same(t, "the corner that some can't reach is print_3mf.py's", [...new Set(Printers.LIST.flatMap(p => p.bed.off.map(o => o.join())))], [["0,0", /CORNER, APART = \d+, \((\d+), (\d+)\)/.exec(read("tools/print_3mf.py")).slice(1).join()].join()]);
    same(t, "a bed of one's own", Printers.free(220, 210.7, 250.5), { w: 220, d: 210, h: 250.5, off: [] }); same(t, "up to 1000 mm", Printers.free(1000, 1, 1000), { w: 1000, d: 1, h: 1000, off: [] });
    none(t, "0, less, letters, nothing and more than 1000 are refused", [0, -5, "x", "", "220", null, undefined, NaN, Infinity, 1000.5, 5000, [200], .4].filter(x => Printers.free(x, 200, 200) !== null || Printers.free(200, x, 200) !== null || x !== .4 && Printers.free(200, 200, x) !== null).map(String));
  },
};
// print/list.js as a page has it, with a document and a storage of the test's own. box: the storage; null: the page has none
function fakeStore() { const map = new Map(); return { map, getItem: k => map.has(k) ? map.get(k) : null, setItem: (k, v) => { map.set(k, String(v)); } }; }
function load(box = fakeStore(), parts = Parts) {
  const doc = new EventTarget(), win = new EventTarget(), dropped = []; let told = 0; doc.addEventListener("printlist", e => { told++; dropped.push(e.detail && e.detail.ticksDropped); });
  const page = { module: { exports: {} }, Parts: parts, document: doc, addEventListener: win.addEventListener.bind(win), Event, CustomEvent, TextEncoder, TextDecoder, btoa, atob, ...(box && { localStorage: box }) };
  vm.runInNewContext(read("print/list.js"), page, { filename: "list.js" });
  return { list: page.module.exports, box, win, dropped, events: () => told };
}
// What the viewer's own counting gives for a Playground wall, [STL file, how often]: wallPlates() of viewer/prints.js with timesOf() of viewer/build.js, taken out of those files as they are
function counted(drawers, joins) {
  const v = first(good("cartridge-slider").cfg.versions), line = (f, start) => read(f).split("\n").find(l => l.startsWith(start)), body = (f, name) => new RegExp(`^function ${name}\\(.*?^}`, "ms").exec(read(f))[0];
  const page = { set: { accessories: v.accessories } }; vm.runInNewContext([line("viewer/build.js", "const extras ="), body("viewer/build.js", "timesOf"), body("viewer/prints.js", "wallPlates")].join("\n"), page);
  const kinds = drawers.map(([id, variant, front, n]) => { const c = expandCal(v.calibers.find(k => k.id === id), v.templates, variant); return [{ ...c, print_files: c.print_files.filter(f => !f.front || f.front === front) }, n]; });
  const frames = kinds.map(([c, n]) => [c, n / (c.drawers || [0]).length]), whole_ = frames.reduce((a, [, n]) => a + n, 0); if (!Number.isInteger(whole_)) throw new Error("the wall's frames aren't full");
  const out = new Map(); for (const { f, n } of page.wallPlates(kinds, frames, joins)) for (const p of f.parts) out.set(p, (out.get(p) || 0) + n);
  return out;
}
// A product's config with its calibers written out, the standard variant's: to change something in it

// ---- for the packing; nothing here knows of dots, or of print/pack.js
const throws = f => { try { f(); return false; } catch { return true; } }, errorOf = f => { try { f(); return ""; } catch (e) { return e.message; } };
function dice(seed) { return () => { seed = seed + 0x6D2B79F5 | 0; let x = Math.imul(seed ^ seed >>> 15, 1 | seed); x = x + Math.imul(x ^ x >>> 7, 61 | x) ^ x; return ((x ^ x >>> 14) >>> 0) / 2 ** 32; }; }      // mulberry32: the same numbers every time
const middled = boxes => { const [a, b, c, d] = [0, 1, 2, 3].map(i => Math[i < 2 ? "min" : "max"](...boxes.map(r => r[i]))); return boxes.map(r => r.map((x, i) => x - (i % 2 ? b + d : a + c) / 2)); };
const ringOf = (w, d, wall) => middled([[0, 0, w, wall], [0, d - wall, w, d], [0, 0, wall, d], [w - wall, 0, w, d]]);
function outlineOf(Pack, { boxes, tall, brim }) {      // the boxes as a mesh, with their upright walls
  const v = [], f = []; for (const [a, b, c, d] of boxes) { const n = v.length / 3; for (const z of [0, tall]) v.push(a, b, z, c, b, z, c, d, z, a, d, z); for (const q of [[0, 3, 2, 1], [4, 5, 6, 7], [0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7]]) f.push(n + q[0], n + q[1], n + q[2], n + q[0], n + q[2], n + q[3]); }
  return Pack.outline(new Float32Array(v), new Uint32Array(f), brim);
}
function toTriangle([x, y], ...c) {                    // how far a point is from a triangle; 0 in it
  let near = Infinity, signs = 0; for (let i = 0; i < 3; i++) { const [a, b] = c[i], [p, q] = c[(i + 1) % 3], k = Math.min(1, Math.max(0, ((x - a) * (p - a) + (y - b) * (q - b)) / ((p - a) ** 2 + (q - b) ** 2))); near = Math.min(near, Math.hypot(a + k * (p - a) - x, b + k * (q - b) - y)); signs += Math.sign((p - a) * (y - b) - (q - b) * (x - a)); }
  return Math.abs(signs) === 3 ? 0 : near;
}
const HAIR = 2e-3, apart = (A, B) => { let near = Infinity; for (const a of A) for (const b of B) near = Math.min(near, Math.hypot(Math.max(0, a[0] - b[2], b[0] - a[2]), Math.max(0, a[1] - b[3], b[1] - a[3]))); return near; };
// A piece's boxes where the plate has them: every corner turned against the clock about its middle, then moved
function lying({ boxes }, { x, y, turn }) {
  const a = turn * Math.PI / 180, at = (p, q) => [x + p * Math.cos(a) - q * Math.sin(a), y + p * Math.sin(a) + q * Math.cos(a)];
  return boxes.map(([p, q, r, s]) => { const [[a1, b1], [a2, b2]] = [at(p, q), at(r, s)]; return [Math.min(a1, a2), Math.min(b1, b2), Math.max(a1, a2), Math.max(b1, b2)]; });
}
const inBed = (boxes, { brim, tall }, bed) => tall <= bed.h + HAIR && boxes.every(b => b[0] - brim >= -HAIR && b[1] - brim >= -HAIR && b[2] + brim <= bed.w + HAIR && b[3] + brim <= bed.d + HAIR) && bed.off.every(o => apart(boxes, [o]) - brim >= 5 - HAIR);
// What is wrong with the plates, in words: of the bed, the distances, what lies together and how many there are
function faults({ plates, pieces, unfit, asked }, forms, bed) {
  const out = [], n = {};
  plates.forEach((p, k) => {
    const lies = p.pieces.map(q => [q.piece.key, lying(forms[q.piece.key], q), forms[q.piece.key], q]); if (!lies.length) out.push(`plate ${k} is empty`);
    lies.forEach(([key, boxes, form, q], i) => {
      n[key] = (n[key] || 0) + 1; if (![0, 90, 180, 270].includes(q.turn)) out.push(`${key} is turned by ${q.turn}`); if (!inBed(boxes, form, bed)) out.push(`${key} on plate ${k} passes the bed, at ${q.x}, ${q.y}, ${q.turn}`);
      if (["material", "color", "change"].some(f => q.piece[f] !== p[f]) || p.tests && !q.piece.once) out.push(`${key} doesn't belong on plate ${k}`);
      for (const [other, theirs, their] of lies.slice(0, i)) { const gap = apart(boxes, theirs) - form.brim - their.brim; if (gap < 5 - HAIR) out.push(`${key} and ${other} on plate ${k}: ${gap.toFixed(2)} mm`); }
    });
    if (p.h !== Math.max(...lies.map(l => l[2].tall))) out.push(`plate ${k} isn't ${p.h} high`);
  });
  asked ||= Object.fromEntries(pieces.filter(p => p.qty && !unfit.some(u => u.piece.key === p.key)).map(p => [p.key, p.qty]));
  for (const key of new Set([...Object.keys(asked), ...Object.keys(n)])) if (asked[key] !== n[key]) out.push(`${n[key] || 0} of ${key}, not ${asked[key] || 0}`);
  return out;
}
// The first place on a bed where a piece can lie beside others, millimetre by millimetre; null: none
function place(form, others, bed) {
  for (const turn of [0, 90, 180, 270]) {
    const base = lying(form, { x: 0, y: 0, turn }), x0 = Math.min(...base.map(b => b[0])) - form.brim, y0 = Math.min(...base.map(b => b[1])) - form.brim;
    for (let y = 0; y < bed.d; y++) for (let x = 0; x < bed.w; x++) { const boxes = base.map(b => b.map((c, i) => c + (i % 2 ? y - y0 : x - x0))); if (boxes.some(b => b[2] + form.brim > bed.w + HAIR || b[3] + form.brim > bed.d + HAIR)) { if (x === 0) y = bed.d; break; } if (inBed(boxes, form, bed) && others.every(([o, theirs]) => apart(boxes, theirs) - form.brim - o.brim >= 5)) return boxes; }
  }
  return null;
}
const fitsAlone = (form, bed) => !!place(form, [], bed);
// The plates whose pieces, the largest first, all find a place on the others: as those lie in the middle of the bed, or pushed to its front left corner, where the room beside them is in one piece (if that corner can be reached)
const emptied = (r, forms, bed) => [...new Set([false, ...bed.off.length ? [] : [true]].flatMap(push => emptiedAs(r, forms, bed, push)))];
function emptiedAs({ plates }, forms, bed, push) {
  const lies = p => p.pieces.map(q => [forms[q.piece.key], lying(forms[q.piece.key], q)]), on = p => { const all = lies(p), [x, y] = [0, 1].map(i => push ? Math.min(...all.flatMap(([f, boxes]) => boxes.map(b => b[i] - f.brim))) : 0); return all.map(([f, boxes]) => [f, boxes.map(b => b.map((c, i) => c - (i % 2 ? y : x)))]); }, alike = (p, q) => ["material", "color", "change", "tests"].every(f => p[f] === q[f]), size = f => sum(f.boxes, b => (b[2] - b[0]) * (b[3] - b[1]));
  return plates.map((p, i) => i).filter(i => {
    const others = plates.filter((q, k) => k !== i && alike(q, plates[i])).map(on);
    return on(plates[i]).sort((a, b) => size(b[0]) - size(a[0])).every(([form]) => others.some(o => { const boxes = place(form, o, bed); if (boxes) o.push([form, boxes]); return boxes; }));
  });
}
// A list at random: boxes, Ls and rings, some with brims, in sizes that aren't whole, for a bed of about 120 mm, every third with a corner that can't be reached
function atRandom(seed, size) {
  const next = dice(seed), some = (a, b) => Math.round((a + next() * (b - a)) * 100) / 100, defs = [];
  for (let i = 0; i < 7; i++) {
    const w = size || some(8, 75), d = size ? size * .6 : some(8, 75), kind = Math.floor(next() * 3), a = some(.3, .7), c = some(.3, .7);
    defs.push({ key: "p" + i, boxes: kind === 0 ? [[0, 0, w, d]] : kind === 1 ? [[0, 0, w, d * a], [0, 0, w * c, d]] : ringOf(w, d, Math.min(w, d) * .15), qty: 1 + Math.floor(next() * 4), brim: next() < .25 ? some(1, 5) : 0, tall: some(2, 60), color: next() < .2 ? "#222222" : "#111111", once: next() < .1, order: Math.floor(next() * 4) });
  }
  return { defs, b: { w: 120 + Math.floor(next() * 20), d: 110 + Math.floor(next() * 20), h: 60, off: seed % 3 ? [] : [[0, 0, 18, 28]] } };
}
function whole(id) { const cfg = structuredClone(good(id).cfg), v = first(cfg.versions); v.calibers = v.calibers.map(c => expandCal(c, v.templates)); return cfg; }

(async () => {
  const asked = process.argv.slice(2), lost = asked.filter(p => !PARTS[p]); if (lost.length) { console.log(`no part ${lost.join(", ")}: there is ${Object.keys(PARTS).join(", ")}`); process.exit(1); }
  for (const p of asked.length ? asked : Object.keys(PARTS)) await PARTS[p]();
  console.log(fails ? fails + " FAILED" : "all as it should be"); process.exit(fails ? 1 : 0);
})().catch(e => { console.log("FAIL", e.stack || e); process.exit(1); });
