"use strict";
// node tools/print_test.js [part …]: the Print section's scripts (print/), without a browser; all the parts without a name.
// - adapter: print/parts.js reads every product, caliber, variant and front: the counts and sums against the configs' plates and against sums done by hand, what a product without the
//   newer fields falls back to, and the assembly steps in their categories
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
};
// A product's config with its calibers written out, the standard variant's: to change something in it
function whole(id) { const cfg = structuredClone(good(id).cfg), v = first(cfg.versions); v.calibers = v.calibers.map(c => expandCal(c, v.templates)); return cfg; }

(async () => {
  const asked = process.argv.slice(2), lost = asked.filter(p => !PARTS[p]); if (lost.length) { console.log(`no part ${lost.join(", ")}: there is ${Object.keys(PARTS).join(", ")}`); process.exit(1); }
  for (const p of asked.length ? asked : Object.keys(PARTS)) await PARTS[p]();
  console.log(fails ? fails + " FAILED" : "all as it should be"); process.exit(fails ? 1 : 0);
})().catch(e => { console.log("FAIL", e.stack || e); process.exit(1); });
