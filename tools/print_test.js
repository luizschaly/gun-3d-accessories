"use strict";
// node tools/print_test.js [part …]: the Print section's scripts (print/), without a browser; all the parts without a name.
// - adapter: print/parts.js reads every product, caliber, variant and front: the counts and sums against the configs' plates and against sums done by hand, what a product without the
//   newer fields falls back to, and the assembly steps in their categories
// - real: the same two again, adapter and list, on the configs in which every part says its groups (products/README.md, "Parts"), and what print/parts.js reads of those against partsData(), for every product, caliber, variant and front.
//   They are this tree's own once it has them; until then a branch's, read from git: PRINT_PARTS=<ref>, else origin/feat/pocket-ammo-renderer. Without that ref it is skipped, and says so
// - list: print/list.js, the stored printing list, with a made-up document and storage: the rows, what a whole order of them takes (the wall's too, a Playground's against what viewer/prints.js counts), the share link and the ticks
// - pack: print/pack.js and print/printers.js with made-up pieces: the outlines, what comes on which plate, every distance and edge measured in mm without the packer's own dots, lists at random, the time it takes, and it as a worker
// - files: print/threemf.js on every 3MF of the site, and what it writes, read back and opened by Python's zipfile (python3 has to be there); then the real pieces' outlines and packing, measured in mm between the meshes' own edges.
//   PRINT_OUT=<folder> node tools/print_test.js files keeps the files, with an expect.json, for tools/slicer_check.py
// - order: print/order.js: its words by hand; and a whole order as the guide makes it, for beds of 180, 220, 256 and 350 mm and every kind of file, the page's worker at it: counted against the configs, measured, and every file read back (PRINT_OUT keeps some of them)
const fs = require("fs"), path = require("path"), vm = require("vm"), root = path.join(__dirname, ".."), read = f => fs.readFileSync(path.join(root, f), "utf8");
vm.runInThisContext(read("viewer/config.js"), "config.js");      // as a page has it: its names are everybody's
const Parts = require("../print/parts.js");
let fails = 0;
const ok = (part, what, good, more = "") => { if (!good) fails++; console.log(`${good ? "ok  " : "FAIL"} ${part}: ${what}${more ? ", " + more : ""}`); };
const same = (part, what, got, want) => { const good = JSON.stringify(got) === JSON.stringify(want); ok(part, what, good, good ? "" : `got ${JSON.stringify(got)}, not ${JSON.stringify(want)}`); };
const none = (part, what, wrong) => ok(part, what, !wrong.length, wrong.length ? `${wrong.length} not: ${wrong.slice(0, 3).join("; ")}` : "");      // wrong: those it isn't true of

// ------------------------------------------------------------------ the products, and every way to choose one
// A tree: {is, read: a file's text, exists}. Another one than this comes from git, without touching a file here
const HERE = { is: "", read, exists: f => fs.existsSync(path.join(root, f)) };
function treeOf(ref) {                                 // null: git has no such ref
  const git = (...a) => require("child_process").execFileSync("git", a, { cwd: root, encoding: "utf8", maxBuffer: 1 << 28, stdio: ["ignore", "pipe", "ignore"] }); let at; try { at = git("rev-parse", "--verify", "--quiet", ref + "^{commit}").trim(); } catch { return null; }
  const files = new Set(git("ls-tree", "-r", "--name-only", at).split("\n")); return { is: at.slice(0, 7), read: f => git("show", `${at}:${f}`), exists: f => files.has(f) };
}
const goodsOf = tree => JSON.parse(tree.read("products.json")).products.map(p => ({ ...p, cfg: JSON.parse(tree.read(p.path + "config.json")) })), saysGroups = goods => goods.every(p => (p.cfg.groups || []).length);
const first = o => Object.values(o)[0], sum = (list, f) => list.reduce((a, x) => a + f(x), 0);
const every = goods => goods.flatMap(p => { const { calibers, variants, fronts } = Parts.choices(p.cfg);
  return calibers.flatMap(k => Object.keys(variants).flatMap(variant => (Object.keys(fronts).length ? Object.keys(fronts) : [undefined]).map(front => ({ p, choice: { product: p.id, caliber: k.id, variant, front } })))); });
let TREE, GOODS, all, REAL;                            // REAL: these products' configs say their groups
function use(tree, goods = goodsOf(tree)) { TREE = tree; GOODS = goods; all = every(goods); REAL = saysGroups(goods); }
use(HERE);
const good = id => GOODS.find(p => p.id === id);
const pick = (product, more) => ({ product, caliber: "9mm-luger", variant: "insert", front: "knob", ...more }), pieces = (id, more) => Parts.pieces(good(id).cfg, good(id).path, pick(id, more));
const caliberOf = ({ p, choice }) => { const v = first(p.cfg.versions); return expandCal(v.calibers.find(k => k.id === choice.caliber), v.templates, choice.variant); };
const says = ({ choice: k }) => [k.product, k.caliber, k.variant, k.front].filter(Boolean).join(" ");

const PARTS = {
  adapter() {
    const t = TREE === HERE ? "adapter" : "adapter, " + TREE.is, unit = list => list.filter(p => !p.once), count = list => sum(list, p => p.qty);
    // ---- counts, by hand
    const frame = unit(pieces("cartridge-slider")), grams = sum(frame, p => p.qty * p.figures["0.4"].g), mins = sum(frame, p => p.qty * p.figures["0.4"].t);
    same(t, "a slider's frame: pieces, grams, minutes", [count(frame), +grams.toFixed(1), mins], [38, 678.4, 57 * 60 + 11]);
    const wall = n => Object.fromEntries(Parts.wall(good("cartridge-slider").cfg, good("cartridge-slider").path, n).map(p => [p.name, p.qty]));
    same(t, "the wall for 2 frames", wall(2), { Base: 1, Foot: 2, Cover: 1, "Handle's cover": 0, Handle: 0, "Handle's lock": 0, "Wall tie": 1, Pin: 1, Clip: 6 });
    same(t, "clips and bases for 1, 4, 5, 8 and 9 frames", [1, 4, 5, 8, 9].map(n => [wall(n).Clip, wall(n).Base, wall(n).Foot]), [[4, 1, 2], [10, 1, 2], [16, 2, 4], [24, 2, 4], [30, 3, 6]]);
    const stands = (n, id = "cartridge-slider") => Parts.standing(good(id).cfg, good(id).path, n);
    same(t, "how 1, 2, 4, 5, 6 and 9 frames stand, by hand", [1, 2, 4, 5, 6, 9].map(n => stands(n)), [["1 column, 1", 108, 109], ["1 column, 2", 108, 199], ["1 column, 4", 108, 379], ["2 columns, 3 and 2", 216, 289], ["2 columns, 3", 216, 289], ["3 columns, 3", 324, 289]].map(([says, w, h]) => `${says} high: ${w}.0 mm wide and ${h}.0 mm high, with base and cover`));
    same(t, "clips for 2 and 6 frames", [2, 6].map(n => wall(n).Clip), [6, 19]); same(t, "nothing of that for what has no wall, or for no frame", [stands(3, "cartridge-inserts"), stands(3, "cartridge-sorter"), stands(0)], ["", "", ""]);
    same(t, "how high a tray stands, and the box it needs", ["cartridge-inserts", "cartridge-slider", "cartridge-sorter"].map(product => Parts.stackSays(good(product).cfg, { product, caliber: "9mm-luger", variant: "insert" })), ["One tray is 35.7 mm high with the pins on top, and each one on it adds 33.3 mm. A box needs 35.9 mm inside for one.", "", ""]);
    const sized = made_ => Parts.stackSays({ unit: "Tin", versions: { v: { items: [{ id: "a", name: "A", files: {}, layer_pitch: 36, ...made_ }] } } }, { product: "tin", caliber: "a" }); same(t, "what sinks into the one under it is as high as it says, not as the next one adds", [sized({}), sized({ size: [50, 50, 37.4] })], ["One tin is 36.0 mm high, and each one on it adds 36.0 mm. A box needs 36.2 mm inside for one.", "One tin is 37.4 mm high, and each one on it adds 36.0 mm. A box needs 37.6 mm inside for one."]);
    same(t, "no wall for a product without its parts", Parts.wall(good("cartridge-inserts").cfg, good("cartridge-inserts").path, 3), []);
    const tray = pieces("cartridge-inserts");
    const IN = REAL ? [0, 1, 3, 2] : [0, 1, 2, 3], trayOf = name => tray.find(p => p.name === name);      // the order of the config's rows, or of its plates
    same(t, "a tray with its supports", tray.map(p => [p.name, p.qty]), IN.map(i => [["Tray", 1], ["Centre cassette", 1], ["Rail columns", 2], ["Centre cassette lid", 1]][i]));
    same(t, "its halves: one file twice, or a front and a back", ["9mm-luger", "38-spl"].map(caliber => pieces("cartridge-inserts", { caliber })[0].halves.map(h => [h.name, h.qty, h.mesh.index])), [[["Tray half", 2, 0]], [["Tray front half", 1, 0], ["Tray back half", 1, 1]]]);
    same(t, "their figures, and a support's", [tray[0].halves[0].figures["0.4"], trayOf("Rail columns").figures["0.6"]], [{ g: 64.27, t: 470 }, { g: 1.42, t: 7 }]);
    for (const variant of ["insert", "motor"]) {
      const rows = first(good("cartridge-sorter").cfg.versions), c = expandCal(rows.calibers[0], rows.templates, variant).print_parts.filter(r => !r.variants || r.variants.includes(variant));
      same(t, `the sorter's pieces, ${variant}`, pieces("cartridge-sorter", { variant }).map(p => [p.file, p.name, p.qty]), c.map(r => [good("cartridge-sorter").path + r.file, r.name, r.qty || 1]));
    }

    // ---- every product, caliber, variant and front
    const got = all.map(a => ({ ...a, is: says(a), c: caliberOf(a), list: Parts.pieces(a.p.cfg, a.p.path, a.choice) })), walls = GOODS.map(p => ({ p, is: p.id + "'s wall", list: Parts.wall(p.cfg, p.path, 3) }));
    const each = f => [...got, ...walls].flatMap(a => a.list.flatMap(p => [p, ...(p.halves || [])]).filter(p => !f(p, a)).map(p => `${a.is}: ${p.name}`));
    ok(t, "every choice has pieces", got.length === 7 * sum(GOODS, p => ({ "cartridge-slider": 4 })[p.id] || 2) && got.every(a => a.list.length), got.length + " choices");
    none(t, "every piece has an id, name, group, material, colour, archive and place in it", each(p => p.key && p.id && p.name && p.group && /^P(LA|ETG)$/.test(p.material) && /^#[0-9a-f]{6}$/i.test(p.color) && p.mesh.index >= 0 && TREE.exists(p.mesh.archive)));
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
    none(t, "everything on a plate is a piece, or a piece's half", all.flatMap(a => { const c = caliberOf(a), have = [...Parts.pieces(a.p.cfg, a.p.path, a.choice).flatMap(p => [p, ...(p.halves || [])]), ...Parts.wall(a.p.cfg, a.p.path, 1)], mine = f => (!f.front || f.front === a.choice.front) && (!f.variants || f.variants.includes(a.choice.variant));
      return c.print_files.filter(mine).flatMap(f => (f.parts ? [...new Set(f.parts)].map(x => [x, p => p.file === path.posix.normalize(a.p.path + x)]) : (f.on || [[f.name.replace(/, two colours$/, "")]]).map(([x]) => [x, p => p.name === x])).filter(([, is]) => !have.some(p => is(p) && p.once === !!f.once)).map(([x]) => `${says(a)}: ${x} on ${f.name}`)); }));
    none(t, "and it has a row, where the config has rows", all.flatMap(a => { const c = caliberOf(a), rows = [...(c.print_parts || c.tray_parts || []), ...(first(a.p.cfg.versions).accessories || { items: [] }).items]; return c.print_parts || c.tray_parts ? c.print_files.flatMap(f => (f.parts || (f.on || [[f.name.replace(/, two colours$/, "")]]).map(o => o[0])).filter(x => !/ half$/.test(x) && !rows.some(r => f.parts ? r.file === x : r.name === x)).map(x => `${says(a)}: ${x} on ${f.name}`)) : []; }));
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
    changed("brim", c => { c.print_parts[0].brim = 3; }); changed("profile", c => { c.print_files.find(f => f.name === "Frame").set = [4, 10, 4, 3]; }); changed("material", c => { c.print_parts[0].mat = "asa"; });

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
    same(t, "it has one category, named by its unit, with all its pieces and its felt", Parts.steps(bare, mine).map(g => [g.category, g.pieces, g.buy]), [["Rack", plain.map(p => p.key), [{ what: "Felt", much: "100 mm, green, 2 mm", n: 0.1, unit: "m", once: false, item: "Felt, green, 2 mm" }]]]);
    same(t, "and what has no group stands under the product", Parts.buy(bare, mine), [{ what: "Screws", much: "2 of M3", n: null, unit: null, once: false, item: null }]);
    same(t, "what there is to choose", Parts.choices(bare), { calibers: [{ id: "small", name: "Small", color: "#112233" }], variants: { insert: "Standard" }, fronts: {}, unit: "Rack" });
    const { print_parts: _, ...listed } = first(bare.versions).items[0], less = { ...bare, versions: { v1: { items: [listed] } } };
    same(t, "one that lists only its plates", Parts.pieces(less, "products/rack/", mine).map(p => [p.file, p.name, p.qty, p.material, p.figures["0.4"], p.mesh.index]), [["products/rack/m/rack.stl", "Rack", 1, "PLA", null, 0], ["products/other/m/peg.stl", "Pegs", 4, "PETG", null, 0]]);
    same(t, "a variant or a front that isn't there is the usual one", Parts.pieces(good("cartridge-slider").cfg, good("cartridge-slider").path, pick("cartridge-slider", { variant: "constructor", front: "gone" })), pieces("cartridge-slider", { variant: "foam" }));
    let refused = ""; try { Parts.pieces(bare, "products/rack/", { ...mine, caliber: "gone" }); } catch (e) { refused = e.message; } same(t, "a caliber that isn't there is an error", refused, "products/rack/ has no gone");
    const full = made([{ id: "rack", file: "m/rack.stl", name: "The rack", groups: ["body"], qty: 1, mat: "asa", color: "#aabbcc" }, { id: "peg", file: "m/peg.stl", name: "The peg", groups: ["gone", "pegs", "body"], qty: 3, mat: "tpu", color: "#ddeeff" }],
      [plate({ name: "Rack", file: "m/all.3mf", parts: ["m/rack.stl", "m/peg.stl"] })], { parts: [{ file: "m/peg.stl", name: "Peg", color: "#000000" }],
        animations: [{ items: [{ id: "a", file: "m/rack.stl" }, { id: "b", file: "m/peg.stl", alpha: 0 }], steps: [{ caption: "Set the rack down. It stands on its feet.", set: { a: { hl: 1 } } }, { caption: "Put in the pegs.", warn: "They are sharp.", set: { b: { alpha: 1 } } }] }] }, { groups: [{ id: "body", name: "Body" }, { id: "pegs", name: "Pegs" }] });
    const rich = Parts.pieces(full, "products/rack/", mine);
    same(t, "a part's own id, name, quantity, material and colour, and the first of its groups that there is", rich.map(p => [p.id, p.name, p.group, p.qty, p.material, p.color, p.mesh.index]), [["rack", "The rack", "Body", 1, "ASA", "#aabbcc", 0], ["peg", "The peg", "Pegs", 3, "TPU", "#ddeeff", 1]]);
    same(t, "and its steps go by those groups", Parts.steps(full, mine), [{ category: "Body", buy: [], pieces: [rich[0].key], steps: [{ title: "Set the rack down", say: "It stands on its feet.", warn: "", at: 0 }] }, { category: "Pegs", buy: [], pieces: [rich[1].key], steps: [{ title: "Put in the pegs", say: "", warn: "They are sharp.", at: 1 }] }]);
    const shell = structuredClone(slim); shell.groups = [{ id: "shell", name: "Shell" }]; for (const c of first(shell.versions).calibers) for (const r of c.print_parts) if (r.name === "Frame") r.groups = ["shell"];
    ok(t, "a config's groups go before the stand-in, all of it: what is in none is under the unit's name", Parts.pieces(shell, good("cartridge-slider").path, pick("cartridge-slider")).filter(p => !p.once).every(p => p.group === (p.name === "Frame" ? "Shell" : "Frame")) && Parts.steps(shell, pick("cartridge-slider")).some(g => g.category === "Shell"));
    const loose = made([{ id: "rack", file: "m/rack.stl", name: "Rack", groups: "a" }, { id: "peg", file: "m/peg.stl", name: "Peg", groups: ["b"] }], [plate({ name: "Rack", file: "m/all.3mf", parts: ["m/rack.stl", "m/peg.stl"] })], {}, { groups: [{ id: "a", name: "First" }, { id: "b" }] });
    same(t, "one group may stand without a list, and one without a name goes by its id", [Parts.pieces(loose, "products/rack/", mine).map(p => p.group), Parts.steps(loose, mine).map(g => [g.category, g.pieces.length])], [["First", "b"], [["First", 1], ["b", 1]]]);
    same(t, "rows that are there but empty are none: what is on the plates is printed", [{ print_parts: [] }, { print_parts: [], tray_parts: [] }].map(no => Parts.pieces({ ...bare, versions: { v1: { items: [{ ...listed, ...no }] } } }, "products/rack/", mine).map(p => [p.name, p.qty])), Array(2).fill([["Rack", 1], ["Pegs", 4]]));
    // ---- a wall of which some is bought: a magnet and two pads of felt for it, a strap for each base; hooks and a level that the config ties to nothing
    const walled = made([{ id: "rack", file: "m/rack.stl", name: "Rack", groups: ["body"] }], [plate({ name: "Rack", file: "m/rack.3mf", parts: ["m/rack.stl"] }), plate({ name: "Base", file: "m/base.3mf", parts: ["m/base.stl"] })], { buy: [["For the wall", "2 hooks"], ["For it", "1 level"]] }, { groups: [{ id: "body", name: "Body" }, { id: "foot", name: "Foot" }] });
    first(walled.versions).accessories = { column: 4, items: [{ id: "base", groups: ["foot"], file: "m/base.stl", name: "Base" }, { id: "magnet", groups: ["foot"], name: "Magnet (10 mm)", bought: true, qty: 4 }, { id: "felt", groups: ["gone"], name: "Pad", mat: "foam", qty: 2, area_cm2: 10, thickness: 3 }],
      buy: [{ for: "base", n: 1, what: "strap" }, { n: 2, what: "hooks" }, { for: "shelf", n: 1, what: "level" }] };
    const rackOf = (...rows) => { const O = withList(), configs = { rack: walled }; for (const row of rows) O.list.add({ product: "rack", ...row }); const ask = () => { const pieces = O.list.order(configs).pieces; return { pieces: pieces.map(p => [p.name, p.qty]), goods: O.shopping(O.list.all(), configs, pieces, true).map(b => [b.what, b.much ?? b.say]), at: O.sections(O.list.all(), configs, { plates: [], pieces }).map(s => [["", s.buy], ...s.categories.map(c => [c.category, c.buy])].map(([k, b]) => [k, b.map(x => x.what)])) }; }; return { ...O, configs, ask }; };
    const three = rackOf({ caliber: "small", n: 3 }), sheet = "Closed-cell foam sheet, 3 mm thick", all_ = [["Strap", "1"], ["Hooks", "2"], ["Level", "1"], ["Magnet, 10 mm", "4"], [sheet, "20 cm²"]], places = [[["", ["Hooks", "Level", sheet]], ["Body", []], ["Foot", ["Strap", "Magnet, 10 mm"]]]];
    same(t, "what is bought for a wall is no piece of it", [Parts.wall(walled, "products/rack/", 3).map(p => p.name), three.ask().pieces], [["Base"], [["Rack", 3], ["Base", 1]]]);
    same(t, "but on the list of what to buy, as many as the wall takes, and so is what the config ties to nothing", three.ask().goods, all_); same(t, "each in its group, or with the product", three.ask().at, places);
    three.list.setWall("rack", false); same(t, "without the wall, none of it", three.ask().goods, []);
    same(t, "a planned wall says itself how many: 1 base and 5 magnets, and two such walls", rackOf({ wall: { frames: 1, drawers: [["small", null, null, 1]], joints: { base: 1, magnet: 5 } }, n: 2 }).ask().goods, [["Strap", "2"], ["Hooks", "4"], ["Level", "2"], ["Magnet, 10 mm", "10"], [sheet, "40 cm²"]]);
    { const O = three, row = { product: "rack", caliber: "small", n: 1 }, own = [...Parts.pieces(walled, "products/rack/", mine), ...Parts.wall(walled, "products/rack/", 1)]; same(t, "one product's own page has it, whatever the list says of the wall", [O.shopping([row], O.configs, own, false, true).map(b => [b.what, b.much]), O.sections([row], O.configs, { plates: null, pieces: own }).map(s => [["", s.buy], ...s.categories.map(c => [c.category, c.buy])].map(([k, b]) => [k, b.map(x => x.what)]))], [all_, places]); }
    // a product of the test's own with groups, one step of each kind: [what a step does] -> its categories. Bar and tag are in no step
    const LET = { post: "Posts", foot: "Posts", arm: "Arms", tag: "Tags", bar: "Bars" }, sets = (steps, there = []) => Parts.steps(made(Object.keys(LET).map(id => ({ id, groups: [id === "foot" ? "post" : id], file: `m/${id}.stl`, name: id, g: 1, time: "0h01" })), Object.keys(LET).map(id => plate({ name: id, file: `m/${id}.3mf`, parts: [`m/${id}.stl`] })), { files: { main: "m/post.stl" },
      animations: [{ items: [...Object.keys(LET).map(id => ({ id, file: `m/${id}.stl`, alpha: there.includes(id) ? 1 : 0 })), { id: "arm2", file: "m/arm.stl", alpha: 0 }, { id: "arm3", file: "m/arm.stl", alpha: 0 }, { id: "rounds", rounds: true, alpha: 0 }, { id: "screw", name: "Screw", box: [1, 1, 1], alpha: 0 }], steps: steps.map((set, i) => ({ caption: `This is the step number ${i}`, set })) }] }, { groups: [{ id: "bar", name: "Bars" }, { id: "post", name: "Posts" }, { id: "tag", name: "Tags" }, { id: "arm", name: "Arms" }] }), mine).map(g => [g.category, g.steps.map(s => s.at).join(), g.pieces.length]);
    const on = { alpha: 1 }, go = { alpha: 1, move: [0, 0, 1] }, glow = { hl: 1 };
    same(t, "groups without a step stand where the config's list has them", sets([{ post: on }, { arm: on }]), [["Bars", "", 1], ["Posts", "0", 2], ["Tags", "", 1], ["Arms", "1", 1]]);
    same(t, "but the assembly's order goes first, and a group that comes back is “continued”", sets([{ arm: on }, { post: on }, { arm2: on }]), [["Bars", "", 1], ["Tags", "", 1], ["Arms", "0", 1], ["Posts", "1", 2], ["Arms, continued", "2", 0]]);
    same(t, "what stands there from the start is wanted first: its group before the first step, or it where that group is first", [sets([{ rounds: on }, { post: on }], ["tag"]), sets([{ foot: go }, { arm: on }, { post: go }], ["post"]).filter(g => g[1])], [[["Bars", "", 1], ["Tags", "", 1], ["Rounds", "0", 0], ["Posts", "1", 2], ["Arms", "", 1]], [["Posts", "0", 2], ["Arms", "1", 1], ["Posts, continued", "2", 0]]]);
    same(t, "a step is with what it moves, not with what only comes in beside it; of one kind three are no more than one", sets([{ arm: on }, { arm: on, arm2: on, post: go }, { foot: go, arm: go, arm2: go, arm3: go }]).filter(g => g[1]), [["Arms", "0", 1], ["Posts", "1,2", 2]]);
    same(t, "what moves with the main model goes as one with it", sets([{ post: on }, { arm: go, tag: go, bar: go, post: go }]).filter(g => g[1]), [["Posts", "0,1", 2]]);
    same(t, "rounds that go in by themselves have a category of their own, screws stay with the step before", sets([{ rounds: on }, { post: on }, { screw: on }, { rounds: go, arm: go }]).filter(g => g[1]), [["Rounds", "0", 0], ["Posts", "1,2", 2], ["Arms", "3", 1]]);
    same(t, "the last steps that only point are its first use; one in between is with what it points at", sets([{ post: on, arm: on }, { arm: glow }, { arm: go }, { arm: glow }, { post: glow }]).filter(g => g[1]), [["Posts", "0", 2], ["Arms", "1,2", 1], ["First use", "3,4", 0]]);

    // rows that don't say everything
    const list = (cfg, ...what) => Parts.pieces(cfg, "products/rack/", mine).map(p => what.map(k => k === "index" ? p.mesh.index : p[k])), row = more => ({ time: "0h10", g: 2, ...more }), both = plate({ name: "Rack and pegs", file: "m/all.3mf", on: [["Rack", 1], ["Peg", 4]], brims: [["Peg", 3]] });
    const fileless = made([row({ name: "Rack" }), row({ name: "Peg", mat: "petg", qty: 4 })], [both]);
    same(t, "a row without a file is the object of its name in the plate's 3MF", list(fileless, "name", "qty", "file", "id", "material", "brim", "index"), [["Rack", 1, "products/rack/m/all.3mf", "products/rack/m/all.3mf#Rack", "PLA", 0, 0], ["Peg", 4, "products/rack/m/all.3mf", "products/rack/m/all.3mf#Peg", "PETG", 3, 1]]);
    same(t, "a row without a material is PLA, whatever its plate says; what is marked as bought is no piece, and is counted", [list(made([row({ name: "Rack" }), { name: "Magnet", bought: true, qty: 2 }], [{ ...both, material: "PETG" }]), "name", "material"), Parts.steps(made([row({ name: "Rack" }), { name: "Magnet", bought: true, qty: 2 }], [both]), mine)[0].buy.map(b => [b.what, b.n, b.unit])], [[["Rack", "PLA"]], [["Magnet", 2, "pc"]]]);
    const pads = made(undefined, [plate({ name: "Rack", file: "m/rack.3mf" })], { tray_parts: [{ id: "tray", groups: ["t"], name: "Rack", file: "m/rack.stl", mat: "petg", qty: 1 }, { id: "peg", groups: ["t"], name: "Peg", file: "m/peg.stl", qty: 2 }, { id: "pad", groups: ["f"], name: "Pad", mat: "foam", qty: 3 }], pad: { count: 3, area_cm2: 30, thickness: 6 }, print_estimate: { "nozzle_0.4": { time: "2h00", filament_g: 40, parts: { peg: { time: "0h03", filament_g: 2 } } } } }, { groups: [{ id: "t", name: "Rack" }, { id: "f", name: "Foam" }] });
    same(t, "rows under tray_parts have their figures and their pads' size elsewhere", [Parts.pieces(pads, "products/rack/", mine).map(p => [p.id, p.qty, p.material, p.figures["0.4"], p.figures["0.6"]]), Parts.buy(pads, mine).map(b => [b.what, b.much, b.n])], [[["tray", 1, "PETG", { g: 40, t: 120 }, null], ["peg", 2, "PLA", { g: 2, t: 3 }, null]], [["Pad", "3, from 30 cm² of closed-cell sheet, 6 mm thick", 30]]]);
    ok(t, "and stands in a category", Parts.steps(fileless, mine).flatMap(g => g.pieces).length === 2);
    const nameless = [row({ file: "m/rack.stl" }), row({ file: "m/peg.stl", qty: 4 }), row({ file: "m/hook.stl" }), row({ file: "m/end-cap.stl" })];
    same(t, "a row without a name has the plate's, the drawn part's or its file's", list(made(nameless, [plate({ name: "All", file: "m/all.3mf", parts: ["m/rack.stl", ...Array(4).fill("m/peg.stl")], on: [["Rack", 1], ["Peg", 4]] }), plate({ name: "Hooks", file: "m/hooks.3mf", parts: ["m/hook.stl"] }), plate({ name: "Caps", file: "m/caps.3mf", parts: ["m/end-cap.stl"] })],
      { parts: [{ file: "m/hook.stl", name: "Hook, front" }] }), "name", "qty"), [["Rack", 1], ["Peg", 4], ["Hook", 1], ["end-cap", 1]]);
    const noName = whole("cartridge-slider"); for (const c of first(noName.versions).calibers) for (const r of c.print_parts) if (/runner-stop/.test(r.file)) delete r.name;
    same(t, "it has that name before its group is looked for", Parts.pieces(noName, good("cartridge-slider").path, pick("cartridge-slider")).filter(p => /runner-stop/.test(p.file)).map(p => [p.name, p.group]), REAL ? Array(2).fill(["Runner's stop", "Runners"]) : [["Runner's stop", "Drawers"], ["Runner's stop", "Test pieces"]]);
    same(t, "what is bought is no piece, whatever says so", list(made([row({ name: "Rack" }), { name: "Felt", length_mm: 100 }, { name: "Pad", area_cm2: 5, thickness: 3 }], [both]), "name"), [["Rack"]]);
    const mixed = plate({ name: "Mixed", file: "m/mixed.3mf", parts: ["m/a.stl", "m/b.stl", "m/a.stl", "m/c.stl"], on: [["A", 2], ["B", 1], ["C", 1]], brims: [["B", 5]], but: [["C", 5, 50, 6, 6]] }), abc = [["A", 0, 2, 0], ["B", 5, 2, 1], ["C", 0, 5, 3]], seen = parts => Parts.pieces(made(parts, [mixed]), "products/rack/", mine).map(p => [p.name, p.brim, p.profile.walls, p.mesh.index]);
    same(t, "on a plate whose parts lie mixed each has its own brim and settings", seen([row({ file: "m/a.stl", name: "A", qty: 2 }), row({ file: "m/b.stl", name: "B" }), row({ file: "m/c.stl", name: "C" })]), abc);
    same(t, "also by the plate's names alone", seen([row({ file: "m/a.stl", qty: 2 }), row({ file: "m/b.stl" }), row({ file: "m/c.stl" })]), abc);
    const drawn = made(undefined, [plate({ name: "All", file: "m/all.3mf", on: [["Rack", 1], ["Peg", 1]] })], { parts: [{ file: "m/peg.stl", name: "Peg", mat: "asa", qty: 3 }] });
    same(t, "without print_parts the drawn part says material, quantity and file", list(drawn, "name", "material", "qty", "file", "index"), [["Rack", "PLA", 1, "products/rack/m/all.3mf", 0], ["Peg", "ASA", 3, "products/rack/m/peg.stl", 1]]);
    const onTwo = made(undefined, [plate({ name: "All", file: "m/all.3mf", on: [["Rack", 1], ["Peg", 1]] }), plate({ name: "More", file: "m/more.3mf", material: "PETG", on: [["Peg", 1]] }), plate({ name: "Try", file: "m/try.3mf", once: true, on: [["Peg", 1]] })], { parts: [{ file: "m/peg.stl", name: "Peg", qty: 4 }] });
    same(t, "a drawn part's quantity counts once, however many plates hold it, and a test's plate has its own", Parts.pieces(onTwo, "products/rack/", mine).map(p => [p.name, p.qty, p.once]), [["Rack", 1, false], ["Peg", 4, false], ["Peg", 1, true]]);
    same(t, "the trays' supports have their files by it", tray.map(p => p.file.split("/").pop()), IN.map(i => ["9mm-luger_insert.stl", "9mm-luger_centre-cassette.stl", "9mm-luger_rail-columns.stl", "9mm-luger_centre-cassette-lid.stl"][i]));

    same(t, "what is bought by the piece is counted, not measured", Parts.steps(made([row({ name: "Rack" }), { name: "Sticker (round)", mat: "foam", qty: 3 }, { name: "Mat", mat: "foam" }], [both]), mine)[0].buy, [{ what: "Sticker", much: "3, round", n: 3, unit: "pc", once: false, item: "Sticker, round" }, { what: "Mat", much: "1", n: 1, unit: "pc", once: false, item: "Mat" }]);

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
    const GROUPS = REAL ? {} : { "cartridge-slider": ["Drawers", "Frames", "Wall", "Drawers, continued", "Carrying"], "cartridge-inserts": ["Trays", "Supports"], "cartridge-sorter": ["Base and wheel", "Blades", "Chute", "Deck and cup", "Drive", "Boxes", "First pour"] };      // the stand-in's; the configs' own groups are looked at in "real"
    const told = got.map(a => ({ ...a, steps: Parts.steps(a.p.cfg, a.choice) }));
    for (const [id, want] of Object.entries(GROUPS)) none(t, `${id}: ${want.join(" | ")}`, told.filter(a => a.p.id === id && a.steps.map(g => g.category).join() !== want.join()).map(a => `${a.is}: ${a.steps.map(g => g.category).join(" | ")}`));
    const mineOf = (r, { choice: k }) => (!r.variants || r.variants.includes(k.variant)) && (!r.front || r.front === k.front), stepsOf = a => a.c.animations ? a.c.animations.find(x => mineOf(x, a)).steps.filter(s => mineOf(s, a)).length : 4 + (a.choice.variant === "foam");
    none(t, "every step of the assembly is in one category, in its order", told.filter(a => a.steps.flatMap(g => g.steps.map(s => s.at)).join() !== Array.from({ length: stepsOf(a) }, (_, i) => i).join()).map(a => a.is));
    const letters = w => w.toLowerCase().replace(/[^a-z0-9]/g, ""), asIs = a => { const played = a.c.animations.find(x => mineOf(x, a)).steps.filter(s => mineOf(s, a)); return a.steps.flatMap(g => g.steps).every(s => s.title && letters(s.title + s.say) === letters(played[s.at].caption) && s.warn === (played[s.at].warn || "")); };
    none(t, "every step has a title, its caption's words and its warning", told.filter(a => a.c.animations && !asIs(a)).map(a => a.is));
    none(t, "every piece but the tests is in one category", told.filter(a => { const wall = Parts.wall(a.p.cfg, a.p.path, 1); return a.steps.flatMap(g => g.pieces).sort().join() !== [...unit(a.list), ...wall].map(p => p.key).sort().join(); }).map(a => a.is));
    const slider = told.find(a => a.is === "cartridge-slider 9mm-luger insert knob"), inIt = (a, i) => { const list = [...a.list, ...Parts.wall(a.p.cfg, a.p.path, 1)]; return a.steps[i].pieces.map(k => list.find(p => p.key === k).name); };
    if (REAL) same(t, "the slider's pieces, category by category", slider.steps.map((_, i) => inIt(slider, i)), [["Tray", "Hole deck"], ["Knob front", "Knob", "Knob's bar", "Knob's roof", "Knob's cam", "Bolt", "Bolt", "Card"], ["Silica cassette", "Silica cassette's lid"], ["Base", "Foot"], ["Frame"], ["Clip"], ["Divider", "Cover"], ["Wall tie", "Pin"], ["Runner", "Runner's stop", "Runner's spring"], [], ["Handle's cover", "Handle", "Handle's lock"]]);
    else same(t, "the slider's frames, wall, runners and carrying", [1, 2, 3, 4].map(i => inIt(slider, i)), [["Frame", "Divider", "Base", "Foot", "Clip"], ["Cover", "Wall tie", "Pin"], ["Runner", "Runner's stop", "Runner's spring"], ["Handle's cover", "Handle", "Handle's lock"]]);
    same(t, "its steps in them", slider.steps.map(g => g.steps.length), REAL ? [1, 5, 1, 1, 1, 1, 4, 1, 1, 2, 8] : [7, 6, 2, 3, 8]);
    const foam = told.find(a => a.is === "cartridge-inserts 9mm-luger foam");
    const shared = (...steps) => REAL ? [...steps, []] : [steps.slice(0, -1).flat(), steps.at(-1)];      // the steps of each category: tray, foam, rounds, silica and columns; or trays and supports
    same(t, "the trays' steps, in the viewer's words", foam.steps.map(g => g.steps.map(s => s.title)), shared(["Set down the first tray"], ["The foam pads drop into the recesses"], ["100 rounds go in"], ["The centre cassette drops into its pocket", "The lid closes the cassette"]));
    // ---- a tray in halves
    const inHalves = caliber => Parts.steps(good("cartridge-inserts").cfg, { product: "cartridge-inserts", caliber, variant: "foam" }, { split: true }), halved = inHalves("9mm-luger");
    same(t, "a tray in halves: how they are joined comes with it", halved.map(g => [g.category, g.steps.map(s => s.title)]), shared(["Set down one half of the tray", "The other half goes end to end with it", "Push the halves together", "Slide them into line until the bump clicks"], ["The foam pads drop into the recesses"], ["100 rounds go in"], ["The centre cassette drops into its pocket", "The lid closes the cassette"]).map((l, i) => [foam.steps[i].category, l]));
    same(t, "its steps count as the viewer's do, its pieces are the same", [halved.flatMap(g => g.steps.map(s => s.at)), halved.map(g => g.pieces)], [[0, 1, 2, 3, 4, 5, 6, 7], foam.steps.map(g => g.pieces)]);
    same(t, "nothing changes for a product without halves", Parts.steps(slider.p.cfg, slider.choice, { split: true }), slider.steps);
    // ---- what to buy
    const bill = (what, much, n = null, unit = null, item = null, more = {}) => ({ what, much, n, unit, once: false, item, ...more }), care = { care: "Take the soft, closed-cell cord only: a firm one keeps the front from closing." }, cord = "Seal cord, 3 mm round, soft closed-cell silicone sponge, ASTM 2C1", cut = (f, r) => ({ cut: { file: f, say: r.cut.say, warn: "Never laser PVC foam." } });
    same(t, "a slider's cord and silica: all its cord comes from one roll", slider.steps.map((g, i) => [i, g.buy]).filter(b => b[1].length), REAL ? [[1, [bill("Seal cord", "2 × 281 mm, 3 mm round, soft closed-cell silicone sponge, ASTM 2C1", 0.562, "m", cord, care), bill("Cord round the knob", "2 × 90 mm", 0.18, "m", cord, care)]], [2, [bill("Silica gel", "15 g of beads", 15, "g", "Silica gel, beads")]], [4, [bill("Cord in the divider's ends", "18.4 mm", 0.0184, "m", cord, { frame: true, ...care })]]] : [[0, [bill("Seal cord", "2 × 281 mm, 3 mm round, soft closed-cell silicone sponge, ASTM 2C1", 0.562, "m", cord, care), bill("Cord round the knob", "2 × 90 mm", 0.18, "m", cord, care), bill("Silica gel", "15 g of beads", 15, "g", "Silica gel, beads")]], [1, [bill("Cord in the divider's ends", "18.4 mm", 0.0184, "m", cord, { frame: true, ...care })]]]);
    same(t, "and what has no group, a test's cord with it", Parts.buy(slider.p.cfg, slider.choice), [bill("Under each base", "6 stick-on rubber feet, 10 mm across and 3 mm thick", null, null, null, { with: "base" }), bill("For each wall tie", "2 countersunk 4 mm screws, with plugs for your wall", null, null, null, { with: "tie" }), { ...bill("Cord for the mouth test", "371 mm, once for the whole order", 0.371, "m", cord, care), once: true }]);
    same(t, "a tray's foam, with its cut sheet, and silica", foam.steps.map((g, i) => [i, g.buy]).filter(b => b[1].length), [[REAL ? 1 : 0, [bill("Foam pad", "2, from 103 cm² of closed-cell sheet, 6.35 mm thick", 102.5, "cm²", "Closed-cell foam sheet, 6.35 mm thick", cut("products/cartridge-inserts/models/v10/9mm-luger/9mm-luger_foam-pads_6.35mm.svg", foam.steps.flatMap(g => g.buy)[0]))]], [REAL ? 3 : 1, [bill("Silica gel", "6.7 g of beads", 6.7, "g", "Silica gel, beads")]]]);
    none(t, "every cut sheet is there", told.flatMap(a => a.steps.flatMap(g => g.buy)).filter(b => b.cut && !TREE.exists(b.cut.file) || b.unit === "cm²" && !b.cut).map(b => b.what));
    // ---- a wall's screws and feet, by the pieces that are printed
    const goes = (id, n) => Parts.wallBuy(good(id).cfg, Parts.wall(good(id).cfg, good(id).path, n)).map(b => [b.item, b.n, b.unit, b.key.includes("base") || b.key.includes("tie")]), feet = "Stick-on rubber feet, 10 mm across and 3 mm thick", screws = "Countersunk 4 mm screws, with plugs for your wall";
    same(t, "rubber feet and screws for the walls of 2 and of 9 frames", [2, 9].map(n => goes("cartridge-slider", n)), [[[feet, 6, "pc", true], [screws, 2, "pc", true]], [[feet, 18, "pc", true], [screws, 6, "pc", true]]]);
    same(t, "none without a base and a tie, nor for a product without a wall", [Parts.wallBuy(slider.p.cfg, slider.list), goes("cartridge-inserts", 3), Parts.wallBuy(slider.p.cfg, Parts.wall(slider.p.cfg, slider.p.path, { base: 0, tie: 2 })).map(b => b.n)], [[], [], [4]]);
    none(t, "what a product says of itself: whose estimates, its layers, its STL files' release", got.map(a => [a, Parts.about(a.p.cfg, a.choice)]).filter(([, w]) => !(w.source === "PrusaSlicer 2.7.2 estimates, MK3S-class speeds" && w.layers["0.4"] === .2 && w.layers["0.6"] === .3 && /^[\w-]+\/[\w-]+\.zip$/.test(w.stl) && w.note && w.unit)).map(([a, w]) => `${a.is} ${JSON.stringify(w)}`));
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
    for (const [what, f] of [["material", r => r.mat = "asa"], ["colour", r => r.color = "#123456"], ["brim", r => r.brim = 7], ["profile", (r, k) => k.print_files.find(x => x.name === "Frame").set = [4, 10, 4, 3]]]) {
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

    // ---- what a piece is called among the others
    const called = (L, name, more = "") => order(L).filter(p => p.name === name).map(p => p.title).sort().join("; ") + more, some = (...rows) => { const M = fresh(); for (const r of rows) M.add(r); M.settings({ tests: false }); return M; }, tray9 = { product: "cartridge-inserts", caliber: "9mm-luger", variant: "foam" };
    same(t, "two pieces of one name are told apart: by product, caliber, variant or front, whichever is enough; else by their files' names", [
      called(some(frame({ variant: "foam" })), "Tray"), called(some(frame({ variant: "foam" }), tray9), "Tray"), called(some(tray9, { ...tray9, caliber: "45-acp" }), "Tray"), called(some(tray9, { ...tray9, variant: "insert" }), "Tray"), called(some(frame({ variant: "foam" }), frame({ variant: "foam", front: "pull" })), "Card"),
      called(some(frame({ variant: "foam" })), "Bolt"), called(some(frame({ variant: "foam" }), frame({ variant: "foam", caliber: "45-acp" }), frame({ variant: "foam", caliber: "308-win" })), "Silica cassette"), called(some(tray9, { ...tray9, variant: "insert" }, { ...tray9, caliber: "45-acp" }), "Tray")],
      ["Tray", "Tray, cartridge inserts; Tray, cartridge slider", "Tray, .45 ACP; Tray, 9mm Luger", "Tray, foam deck; Tray, standard", "Card, for the knob front; Card, for the pull front", "Bolt, left; Bolt, right", "Silica cassette, small; Silica cassette, tall", "Tray, .45 ACP, foam deck; Tray, 9mm Luger, foam deck; Tray, 9mm Luger, standard"]);
    const every = fresh(); for (const a of all) every.add(a.choice); const titles = order(every).map(p => p.title); same(t, `every piece of every product, ${titles.length} of them, has a title of its own`, titles.filter((x, i) => titles.indexOf(x) !== i), []);
    const halves = order(some(tray9, { ...tray9, caliber: "45-acp" })).filter(p => p.halves).map(p => p.halves.map(h => h.title)); ok(t, "and a half has its whole's", halves.length === 2 && halves.flat().every(x => /half, (9mm Luger|\.45 ACP)$/i.test(x)), JSON.stringify(halves));
    const wants = some(frame({ variant: "foam", n: 2 })), knob_ = named(wants.row(0, configs), "Knob")[0]; wants.setPiece(0, knob_.key, 0, configs); wants.set(0, 1); same(t, "a row's piece says how many it needs, whatever was taken off", [named(wants.row(0, configs), "Knob")[0].need, named(wants.row(0, configs), "Knob")[0].qty], [knob_.need / 2, 0]);
    const asIs = some(tray9), blue = order(asIs)[0].color; asIs.settings({ same: { [blue]: "#1B1D1F" }, petg: [order(asIs)[0].key] }); same(t, "an order as the products have it, whatever the settings say", asIs.order(configs, { petg: [], same: {} }).pieces.map(p => p.key), order(some(tray9)).map(p => p.key));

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

    // a piece that was changed by hand, or is to be PETG, and that the site no longer has under that key
    const LOST = "products/cartridge-inserts/m/old-tray.stl|PLA|#111111|x|0", HOOK = `${good(SLIDER).path}m/all.3mf#Hook|PETG|#111111|x|0`, trayRow = { ...insert, extra: { [LOST]: 2 } }, words = ["cartridge-inserts: the piece old-tray, 2 more", `${SLIDER}: the piece Hook, 1 fewer`, "cartridge-inserts: the piece old-tray, in PETG"];
    L = fresh(); L.replace({ rows: [trayRow, frame()], wall: { [SLIDER]: { [HOOK]: -1 } } }, { petg: [LOST] }); same(t, "a change to a piece that isn't there any more is named, in the order and in a link", [L.order(configs).missing, L.fromLink(L.link(), configs).lost], [words, words]);
    ok(t, "and the rest of the list is printed", qty(order(L), "Tray") === 3 && qty(order(L), "Frame") === 1);
    L = fresh(); L.add(frame()); L.add(insert); const kept_ = named(L.row(1, configs), "Tray")[0].key, elsewhere = named(Parts.pieces(good("cartridge-inserts").cfg, good("cartridge-inserts").path, { ...insert, caliber: "45-acp" }), "Tray")[0].key; L.settings({ petg: [kept_, elsewhere] }); L.setPiece(1, kept_, 3, configs);
    const quiet = [L.order(configs).missing]; L.remove(1); quiet.push(L.order(configs).missing); same(t, "a piece in PETG that another caliber has, or whose product was taken off the list, is not missed", quiet, [[], []]);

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
    // ---- walls that aren't full: each takes whole frames, and what goes with those, by itself. By hand: a 9 mm drawer with a knob has 281 and 90 mm of cord, its frame's divider 18.4 mm
    const cordOf = (...walls) => { const O = withList(); for (const [n, ...drawers] of walls) O.list.add({ product: SLIDER, wall: { frames: 1, drawers, joints: { clip: 1 } }, n }); O.list.settings({ tests: false }); return [qty(O.list.order(configs).pieces, "Divider"), O.shopping(O.list.all(), configs, O.list.order(configs).pieces, false).find(b => /^Seal cord/.test(b.what)).much]; }, nine = n => ["9mm-luger", "insert", "knob", n], other = n => ["38-tpc", "insert", "knob", n];
    same(t, "the cord of a wall of one drawer; of two and of three such walls, in one row or in two; of two that are full; and of one with two kinds of drawer in its frame",
      [cordOf([1, nine(1)]), cordOf([2, nine(1)]), cordOf([3, nine(1)]), cordOf([1, nine(1)], [1, other(1)]), cordOf([2, nine(2)]), cordOf([1, nine(1), other(1)]), cordOf([2, nine(3)], [1, other(1)])], [[1, .3894], [2, .7788], [3, 1.1682], [2, .7788], [2, 1.5208], [1, .7604], [5, 2.689]].map(([n, m]) => [n, `${(Math.ceil(m * 100 - 1e-6) / 100).toFixed(2)} m`]));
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
    const below = L.fromLink(packed({ r: [[SLIDER, "9mm-luger", "insert", "knob", -1], [SLIDER, [1, [["9mm-luger", "insert", "knob", 2]], {}], -2], [SLIDER, "45-acp", "insert", "knob", 0]] }), configs);
    same(t, "a link's row with fewer than none is one that can't be read, and is named; one at 0 stays", [below.list.rows.map(r => [r.caliber, r.n]), below.lost], [[["45-acp", 0]], ["a row that can't be read"]]);
    same(t, "a link is read with its # or #share/ too", ["#", "#share/"].map(x => L.fromLink(x + link, configs)), [read_, read_]);
    same(t, "and the reader's own list is as it was", [L.all(), L.done("plate")], [mineNow, true]);
    none(t, "no link makes it throw", ["", "1.", "2.abc", "1.!!!", null, undefined, 5, packed(null), packed([1]), packed({ r: 5, w: [], s: "x" }), "1." + "A".repeat(2000000)].filter(x => { try { return !L.fromLink(x, configs).lost.length && x !== packed({ r: 5, w: [], s: "x" }); } catch { return true; } }).map(String));
    const many = L.fromLink(packed({ r: Array.from({ length: 150 }, (_, i) => [SLIDER, "c" + i, 0, 0, 1]) }));
    same(t, "at most 100 rows", [many.list.rows.length, many.lost.length], [100, 1]);

    // ---- where nothing is kept
    const broken = () => { throw new Error("blocked"); }, tried = box => { const M = load(box); M.list.add(frame()); return [M.list.kept(), M.list.count()]; }, box = fakeStore(), put = box.setItem, S = load(box), saves = [];
    same(t, "the list says when this browser doesn't keep it: where the storage throws, and where there is none; it lasts as long as the page", [tried(fakeStore()), tried({ getItem: broken, setItem: broken }), tried(null)], [[true, 1], [false, 1], [false, 1]]);
    S.list.add(frame()); saves.push(S.list.kept()); box.setItem = broken; S.list.add(frame()); saves.push(S.list.kept()); box.setItem = put; S.list.add(frame()); saves.push(S.list.kept());
    same(t, "a full storage too, until it takes the list again", saves, [true, false, true]);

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
    const E = load(), said = [], tell = () => said.push(E.list.dropped()); E.list.add(frame()); tell(); E.list.set(0, 2); tell(); E.list.done("a", true); E.list.set(0, 3); tell(); E.list.set(0, 4); tell(); said.push(load(E.box).list.dropped()); E.list.settings({ slicer: "orca" }); tell(); E.list.done("b", true); tell(); E.list.set(0, 5); tell(); E.list.dropped(false); tell(); said.push(load(E.box).list.dropped());
    same(t, "that ticks were thrown away is kept, after another change and a reload too, until the next tick or until it is put away", said, [false, false, true, true, true, true, false, true, false, false]);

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
    delete require.cache[require.resolve("../print/list.js")]; const bare_ = require("../print/list.js"); same(t, "without a document or storage it loads and counts", [bare_.count(), bare_.add(frame()), bare_.count()], [0, 0, 1]);
  },

  real() {
    const t = "real", ref = process.env.PRINT_PARTS || "origin/feat/pocket-ammo-renderer", there = saysGroups(goodsOf(HERE)) ? HERE : treeOf(ref);
    if (!there) { console.log(`skip ${t}: this tree's configs don't say their parts' groups yet, and git has no ${ref}: fetch it, or name another one, as PRINT_PARTS=<ref>`); return; }
    const goods = goodsOf(there); if (!saysGroups(goods)) { console.log(`skip ${t}: in ${ref} not every product says its groups`); return; }
    const partsData = new Function(there.read("viewer/config.js") + "\nreturn partsData;")(), was = TREE; console.log(`     ${t}: the configs of ${there.is || "this tree"}, ${goods.map(p => p.id).join(", ")}`);
    use(there, goods); if (there !== HERE) { PARTS.adapter(); PARTS.list(); }      // of this tree's own these two are asked anyway
    // ---- the two readers of a config say the same
    const PATH = f => f.replace(/[^/]+\/\.\.\//g, ""), seen = all.map(a => { const v = first(a.p.cfg.versions), c = caliberOf(a); return { ...a, is: says(a), c, v, data: partsData(a.p.cfg, v, c, a.choice.variant, a.choice.front), pieces: Parts.pieces(a.p.cfg, a.p.path, a.choice), steps: Parts.steps(a.p.cfg, a.choice), buys: Parts.buy(a.p.cfg, a.choice) }; });
    const prints = r => !r.bought && r.mat !== "foam", goesWith = a => (a.v.accessories || { items: [], buy: [] }), ofWall = (a, r) => [...goesWith(a).items, ...goesWith(a).buy || []].some(i => i.id === r.id), nameOfGroup = (a, id) => a.p.cfg.groups.find(g => g.id === id).name;
    const line = (n, ...x) => [...x, n].join(" | "), minutes = x => x && +x.split("h")[0] * 60 + +x.split("h")[1], tally = rows => { const n = new Map(); for (const [k, q] of rows) n.set(k, (n.get(k) || 0) + q); return [...n].map(([k, q]) => line(q, k)).sort(); };      // a left and a right one from one file are two rows there, and one piece twice here
    const theirs = (a, wall) => tally(a.data.filter(r => prints(r) && ofWall(a, r) === wall).map(r => [line(r.name, PATH(a.p.path + r.file), r.mat.toUpperCase(), r.color, r.once ? "once" : "", nameOfGroup(a, r.groups[0]), r.g, minutes(r.time)), r.qty])), ours = list => tally(list.map(p => [line(p.name, p.file, p.material, p.color, p.once ? "once" : "", p.group, p.figures["0.4"].g, p.figures["0.4"].t), p.qty]));
    const unlike = (got, want) => [...got.filter(x => !want.includes(x)).map(x => "read " + x), ...want.filter(x => !got.includes(x)).map(x => "not read " + x)], differ = f => seen.flatMap(a => { const [got, want] = f(a); return unlike(got, want).map(x => `${a.is}: ${x}`); });
    none(t, `the pieces are those of partsData(), ${seen.length} choices: name, file, material, colour, test, first group, grams, minutes and how many`, differ(a => [ours(a.pieces), theirs(a, false)]));
    none(t, "and so is what goes with a wall", differ(a => [ours(Parts.wall(a.p.cfg, a.p.path, Object.fromEntries(goesWith(a).items.map(i => [i.id, a.data.find(r => r.id === i.id).qty])))), theirs(a, true)]));
    none(t, "each has an id of it", seen.flatMap(a => a.pieces.filter(p => !a.data.some(r => r.id === p.id && r.name === p.name)).map(p => `${a.is}: ${p.id}`)));
    // what is bought: as many of each, a cord by its length, a sheet by its area, and what the wall's list has by its pieces; nothing twice, nothing on a plate
    const bare = name => name.replace(/ \(.*\)$/, ""), goodsIn = a => [...a.steps.flatMap(g => g.buy), ...a.buys];
    none(t, "what is bought is what partsData() says is not printed, as many of each", differ(a => { const cfgBuy = (a.c.buy || []).map(b => b[0]), own = goodsIn(a).filter(b => !cfgBuy.includes(b.what) && b.what !== "Silica gel");
      return [own.map(b => line(/^(\d+) ×|^(\d+)(?=, from| *$|,)|/.exec(b.much).slice(1).find(Boolean) || 1, b.what, b.once ? "once" : "")).sort(), a.data.filter(r => !prints(r) && !ofWall(a, r)).map(r => line(r.qty, bare(r.name), r.once ? "once" : "")).sort()]; }));
    none(t, "rubber feet by the base's own number", seen.flatMap(a => { const feet = a.data.filter(r => r.bought && ofWall(a, r)); return feet.filter(r => !Parts.wallBuy(a.p.cfg, Parts.wall(a.p.cfg, a.p.path, 1)).some(b => b.n === r.qty)).map(r => `${a.is}: ${r.id}`); }));
    none(t, "none of it is a piece", seen.flatMap(a => a.pieces.filter(p => a.data.some(r => !prints(r) && r.id === p.id)).map(p => `${a.is}: ${p.name}`)));
    none(t, "a foam pad's number is pads, and its sheet's area is for all of them", seen.flatMap(a => a.data.filter(r => r.mat === "foam" && r.file).map(r => { const b = goodsIn(a).find(b => b.what === bare(r.name)), row = [...(a.c.print_parts || []), ...(a.c.tray_parts || [])].find(x => x.id === r.id), area = a.c.pad ? a.c.pad.area_cm2 : r.qty * row.area_cm2; return b && b.much.startsWith(`${r.qty}, from ${Math.ceil(area)} cm²`) && Math.abs(b.n - area) < .01 && b.cut.file === PATH(a.p.path + r.file) ? "" : `${a.is}: ${b && b.much}`; })).filter(Boolean));

    // ---- the same pieces under the same keys in both shapes: a list, a link and its changes by hand outlive the merge
    const keysOf = goods => new Map(every(goods).map(a => [says(a), [...Parts.pieces(a.p.cfg, a.p.path, a.choice).flatMap(p => [p, ...(p.halves || [])]), ...Parts.wall(a.p.cfg, a.p.path, 1)].map(p => p.key).sort()])), now_ = keysOf(goods), strip = o => Array.isArray(o) ? o.map(strip) : o && typeof o === "object" ? Object.fromEntries(Object.entries(o).filter(([k]) => k !== "groups" && k !== "tray_parts").map(([k, v]) => [k, strip(v)])) : o;
    const other_ = (is, had) => none(t, `the keys of all pieces are the same ${is}, ${had.size} choices`, [...had].flatMap(([k, keys]) => unlike(now_.get(k) || [], keys).map(x => `${k}: ${x}`)));
    other_("without the new fields", keysOf(goods.map(p => ({ ...p, cfg: strip(p.cfg) })))); if (there !== HERE) other_("in this tree's configs", keysOf(goodsOf(HERE)));
    // ---- the categories: nothing lost, nothing twice, and a name that the config gives, or one of the two for what is in no group
    const wall = a => Parts.wall(a.p.cfg, a.p.path, 1), bareCat = g => g.category.replace(/, continued$/, "");
    none(t, "every piece is in one category, its first group's", seen.flatMap(a => [...a.pieces.filter(p => !p.once), ...wall(a)].filter(p => { const at = a.steps.filter(g => g.pieces.includes(p.key)); return at.length !== 1 || bareCat(at[0]) !== p.group || at[0].pieces.filter(k => k === p.key).length !== 1; }).map(p => `${a.is}: ${p.name}`)));
    const bought = seen.flatMap(a => { const got = goodsIn(a).map(b => b.what); return got.filter((x, i) => got.indexOf(x) !== i).map(x => `${a.is}: ${x}`); }); none(t, "nothing to buy is there twice", bought);
    none(t, "every category is one of the product's groups, or Carrying, Rounds, First use", seen.flatMap(a => a.steps.filter(g => ![...a.p.cfg.groups.map(x => x.name), "Carrying", "Rounds", "First use"].includes(bareCat(g))).map(g => `${a.is}: ${g.category}`)));
    none(t, "none is empty", seen.flatMap(a => a.steps.filter(g => !g.pieces.length && !g.steps.length).map(g => `${a.is}: ${g.category}`)));
    none(t, "the first of each name comes before its “continued”, and no two are the same one after the other", seen.filter(a => a.steps.some((g, i) => /, continued$/.test(g.category) !== a.steps.slice(0, i).some(o => bareCat(o) === bareCat(g)) || i && bareCat(a.steps[i - 1]) === bareCat(g))).map(a => a.is));
    const LIKE = {                                     // by hand, from what the steps move
      "cartridge-inserts insert": "Tray | Rounds | Silica cassette | Rail columns", "cartridge-inserts foam": "Tray | Foam | Rounds | Silica cassette | Rail columns",
      "pocket-can insert": "Body | Accent ring | Rounds | Lid and lock", "pocket-can plain": "Body | Rounds | Lid and lock",
      "cartridge-sorter insert": "Wheel | Stand | Wheel, continued | Blades | Chute | Cup and feed | Crank | Boxes | First use", "cartridge-sorter motor": "Wheel | Stand | Wheel, continued | Blades | Chute | Cup and feed | Motor | Boxes | First use",
      "cartridge-slider": "Drawer | Front | Silica | Base and feet | Frame and divider | Joining | Frame and divider, continued | Joining, continued | Runners | Drawer, continued | Carrying",
    };
    const usual = Object.fromEntries(Object.keys(LIKE).map(k => [k, seen.filter(a => says(a).replace(/ [\w-]+/, "").startsWith(k))])); none(t, "their order is the assembly's, and what no step names stands where the groups have it", Object.entries(LIKE).flatMap(([k, want]) => usual[k].map(a => [a.is, a.steps.map(g => g.category).join(" | ")]).filter(([, got]) => got !== want).map(([is, got]) => `${is}: ${got}`)));
    none(t, "each of those was looked at", Object.keys(LIKE).filter(k => !usual[k].length));
    none(t, "no product is named in print/, but where a config has no groups", fs.readdirSync(path.join(root, "print")).filter(f => f.endsWith(".js")).flatMap(f => read("print/" + f).replace(/const STAND_IN = \{.*?^  \};/ms, "").split("\n").flatMap((l, i) => GOODS.filter(p => l.includes(p.id)).map(p => `${f}:${i + 1} ${p.id}`))));
    use(was);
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
    same(t, "the corner that Bambu's can't reach is print_3mf.py's", [...new Set(Printers.LIST.filter(p => p.slicer === "bambu").flatMap(p => p.bed.off.map(o => o.join())))], [["0,0", /CORNER, APART = \d+, \((\d+), (\d+)\)/.exec(read("tools/print_3mf.py")).slice(1).join()].join()]);
    const bedOf = id => Printers.LIST.find(p => p.id === id).bed, room = (id, w, d) => { const r = packed([square("a", w, d, { tall: 5 })], bedOf(id)); good(`${id}: ${w} x ${d}`, r, bedOf(id)); return r.unfit.length === 0; };      // blocked areas as OrcaSlicer's profiles have them: 5 mm to each, and where it lies at the bed's edge nothing more
    same(t, "what other makers' printers can't reach", Printers.LIST.filter(p => p.slicer !== "bambu" && p.bed.off.length).map(p => [p.id, p.bed.off]), [["elegoo-centauri-carbon", [[246, 0, 256, 20]]], ["qidi-q1-pro", [[25, 240, 115, 245], [208, 240, 245, 245]]], ["qidi-plus4", [[0, 302, 35, 305], [293, 0, 305, 20]]]]);
    same(t, "it costs the 5 mm to it, and no more", [["elegoo-centauri-carbon", 241, 256], ["elegoo-centauri-carbon", 242, 256], ["qidi-q1-pro", 245, 235], ["qidi-q1-pro", 245, 236], ["qidi-plus4", 288, 297], ["qidi-plus4", 289, 297], ["qidi-plus4", 288, 298], ["qidi-plus4", 305, 272], ["qidi-plus4", 305, 273], ["anycubic-kobra-3", 250, 250]].map(a => room(...a)), [true, false, true, false, true, false, false, true, false, true]);
    same(t, "a bed of one's own", Printers.free(220, 210.7, 250.5), { w: 220, d: 210, h: 250.5, off: [] }); same(t, "up to 1000 mm", Printers.free(1000, 1, 1000), { w: 1000, d: 1, h: 1000, off: [] });
    none(t, "0, less, letters, nothing and more than 1000 are refused", [0, -5, "x", "", "220", null, undefined, NaN, Infinity, 1000.5, 5000, [200], .4].filter(x => Printers.free(x, 200, 200) !== null || Printers.free(200, x, 200) !== null || x !== .4 && Printers.free(200, 200, x) !== null).map(String));
  },
  async files() {
    const t = "files", ThreeMF = require("../print/threemf.js"), Printers = require("../print/printers.js"), Pack = require("../print/pack.js"), out = process.env.PRINT_OUT, text = b => Buffer.from(b).toString("utf8");
    const refused = async f => { try { await f(); return "taken"; } catch (e) { return e instanceof TypeError || e instanceof RangeError || !/^[a-z].* .* /.test(e.message) ? "no words: " + e : ""; } };
    // ---- reading
    const called = new Map(); for (const { p, choice } of all) for (const q of [...Parts.pieces(p.cfg, p.path, choice), ...Parts.wall(p.cfg, p.path, 1)]) { if (!called.has(q.file)) called.set(q.file, new Set()); called.get(q.file).add(q.name); }
    const wants = {}, all_ = all.flatMap(({ p, choice }) => [...Parts.pieces(p.cfg, p.path, choice), ...Parts.wall(p.cfg, p.path, 1)].flatMap(q => [q, ...(q.halves || [])]));
    for (const q of all_) (wants[q.mesh.archive] ||= []).push(q);
    const archives = Object.keys(wants).sort(), meshes = {}, wrong = [], off = []; let slowest = 0, large = "";
    for (const f of archives) { const b = fs.readFileSync(path.join(root, f)), from = performance.now(); meshes[f] = await ThreeMF.read(b); const ms = performance.now() - from; if (ms > slowest) { slowest = ms; large = f.split("/").pop(); } }
    ok(t, `${archives.length} files read, the slowest in under a second`, archives.length > 100 && slowest < 1000, `${slowest.toFixed(0)} ms, ${large}`);
    for (const f of GOODS.map(p => archives.find(a => a.startsWith(p.path)))) {
      const xml = unzipped(fs.readFileSync(path.join(root, f)))["3D/3dmodel.model"], says = xml.split("<object ").slice(1).map(o => [o.split("<vertex ").length - 1, o.split("<triangle ").length - 1]);
      same(t, `${f.split("/").pop()}: every object, with as many corners and triangles as the file says`, meshes[f].map(m => [m.vertices.length / 3, m.triangles.length / 3]), says);
      ok(t, "as numbers", meshes[f].every(m => m.vertices instanceof Float64Array && m.triangles instanceof Uint32Array && m.vertices.every(Number.isFinite)) && String(meshes[f][0].vertices.slice(-3)) === String(/.*<vertex x="([^"]*)" y="([^"]*)" z="([^"]*)"/s.exec(xml.split("</vertices>")[0]).slice(1).map(Number)));
    }
    for (const [f, list] of Object.entries(wants)) for (const q of list) {
      const m = meshes[f][q.mesh.index], names = called.get(q.file) || new Set([q.name]);      // a test piece is often another part's file, and is called that on its plate
      if (!m || !names.has(m.name)) wrong.push(`${q.name} is ${m && m.name} in ${f}`);
      if (m) { const b = boxOf(m.vertices); if (Math.max(Math.abs(b[0] + b[3]), Math.abs(b[1] + b[4]), Math.abs(b[2])) > 2e-4 * 2) off.push(q.name); }
    }
    none(t, "a piece's place in its file is its own part, by the name there", [...new Set(wrong)]); none(t, "with its middle at 0 and its foot at 0, as the packing needs it", [...new Set(off)]);
    const small = fs.readFileSync(path.join(root, archives.reduce((a, b) => fs.statSync(path.join(root, a)).size < fs.statSync(path.join(root, b)).size ? a : b))), flipped = Buffer.from(small); flipped[flipped.length >> 1] ^= 255;
    const model = xml => ThreeMF.zip([{ name: "3D/3dmodel.model", data: Buffer.from(xml) }]), good_ = '<model unit="millimeter"><resources><object id="1"><mesh><vertices><vertex x="0" y="0" z="0"/><vertex x="1" y="0" z="0"/><vertex x="0" y="1" z="0"/></vertices><triangles><triangle v1="0" v2="1" v3="2"/></triangles></mesh></object></resources><build/></model>';
    same(t, "one that is stored, not packed, is read too", (await ThreeMF.read(model(good_))).map(m => [...m.triangles]), [[0, 1, 2]]);
    const made_ = await ThreeMF.read(model(good_.replace("<build/>", '<build><item objectid="2" transform="0 1 0 -1 0 0 0 0 1 10 20 0"/><item objectid="1"/></build>').replace("</resources>", '<object id="2" name="Two"><components><component objectid="1" transform="1 0 0 0 1 0 0 0 1 5 0 1"/><component objectid="1"/></components></object></resources>')));
    same(t, "an object made of another is where both transforms put it", made_.map(m => m.at), [[[0, 1, 0, -1, 0, 0, 0, 0, 1, 10, 25, 1], [0, 1, 0, -1, 0, 0, 0, 0, 1, 10, 20, 0], [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0]]]);
    const digit = Buffer.from(model(good_)); digit[digit.indexOf('x="1"') + 3] = "7".charCodeAt(0);      // still a good model, only not the one that was packed
    for (const [what, b] of [["with a wrong digit in it", digit], ["cut off", small.subarray(0, small.length * .7)], ["cut off by a byte", small.subarray(0, -1)], ["without its beginning", small.subarray(500)], ["with a wrong byte", flipped], ["empty", new Uint8Array(0)], ["a page that says 404", Buffer.from("<!DOCTYPE html><title>Not found</title>".repeat(9))], ["a ZIP of something else", ThreeMF.zip([{ name: "a.txt", data: Buffer.from("a") }])],
      ["in inches", model(good_.replace("millimeter", "inch"))], ["with a corner that is no number", model(good_.replace('x="1"', 'x="one"'))], ["with a corner that isn't there", model(good_.replace('v3="2"', 'v3="3"'))], ["written another way", model(good_.replace('x="1" y="0"', 'y="0" x="1"'))], ["with an object made of one that isn't there", model(good_.replace("<build/>", '<build><item objectid="2"/></build>').replace("</resources>", '<object id="2"><components><component objectid="3"/></components></object></resources>'))], ["with nothing in it", model("<model unit=\"millimeter\"><resources/></model>")]])
      same(t, `a file ${what} is refused, in words`, await refused(() => ThreeMF.read(b)), "");

    // ---- a ZIP
    const three = [{ name: "a.txt", data: Buffer.from("one") }, { name: "plates/é.bin", data: new Uint8Array(70000).map((_, i) => i * 7) }, { name: "none", data: new Uint8Array(0) }], zip = ThreeMF.zip(three);
    same(t, "a ZIP opens with Python's zipfile, every byte in it", Object.entries(unzipped(zip, "latin1")).map(([n, s]) => [n, Buffer.from(s, "latin1").equals(Buffer.from(three.find(f => f.name === n).data))]), three.map(f => [f.name, true]));
    same(t, "and is as long as it was said to be", ThreeMF.size(three), zip.length);

    // ---- writing: made-up blocks, every setting another
    const block = (w, d, h) => { const [a, b] = [w / 2, d / 2]; return { name: "block", vertices: Float64Array.from([-a, -b, 0, a, -b, 0, a, b, 0, -a, b, 0, -a, -b, h, a, -b, h, a, b, h, -a, b, h]), triangles: Uint32Array.from([0, 2, 1, 0, 3, 2, 4, 5, 6, 4, 6, 7, 0, 1, 5, 0, 5, 4, 1, 2, 6, 1, 6, 5, 2, 3, 7, 2, 7, 6, 3, 0, 4, 3, 4, 7]) }; };
    const toy = { "toys/a.3mf": [block(30, 20, 6), block(20, 20, 5)], "toys/b.3mf": [block(24, 12, 8.4), block(16, 16, 4)] };
    const made = (name, archive, index, walls, infill, top, bottom, more = {}) => ({ key: [name, archive, index, walls, more.brim].join("|"), name, file: archive, material: "PETG", color: "#1B1D1F", profile: { walls, infill, top, bottom }, brim: 0, yours: false, change: null, mesh: { archive: "toys/" + archive, index }, ...more });
    const wide = made("Wide & <flat> \"one\"", "a.3mf", 0, 3, 10, 4, 3), cube = made("Cube", "a.3mf", 1, 3, 30, 5, 4, { brim: 4 }), bar = made("Bar", "b.3mf", 0, 2, 100, 4, 3), his = made("Slicer's own", "b.3mf", 1, 3, 15, 5, 4, { yours: true, brim: 3 });
    const at = (piece, x, y, turn = 0) => ({ piece, x, y, turn }), plate = (pieces, more) => ({ material: "PETG", color: "#1B1D1F", change: null, tests: false, h: 9, pieces, ...more });
    const two = { ...wide, key: "two", change: .6, color: "#ECEBE6", material: "PLA" };
    const plates = [plate([at(wide, 40, 40), at(cube, 80, 40), at(bar, 120.5, 40), at(wide, 40.5, 80, 90), at(wide, 80, 80, 180), at(wide, 120, 80.5, 270), at(his, 60, 120), at(cube, 100, 120), at(wide, 30, 160), at(wide, 80, 160)]), plate([at(two, 90, 60), at(two, 90, 100, 90)], { change: .6, color: "#ECEBE6", material: "PLA" })];
    const set = (more = {}) => ({ slicer: "prusa", nozzle: "0.4", bed: { w: 180, d: 180, h: 180, off: [] }, printer: null, colours: 1, ...more });
    same(t, "what is proven", ThreeMF.PROVEN, { prusa: { settings: true, change: true }, orca: { settings: true, change: false }, bambu: { settings: false, change: false }, other: { settings: false, change: false } });
    for (const slicer of Object.keys(ThreeMF.PROVEN)) for (const nozzle of ["0.4", "0.6"]) {
      const s = set({ slicer, nozzle }), files = await ThreeMF.write(plates, toy, s), is = `${slicer}, ${nozzle} mm`; await checked(t, is, ThreeMF, files, plates, toy, s); await kept(out, `blocks-${slicer}-${nozzle}`, files, plates, toy, s, ThreeMF);
      if (nozzle === "0.4") same(t, `${is}: a file for each plate`, files.map(f => f.name), ["plate-01_petg_black.3mf", "plate-02_pla_white.3mf"]);
      const [one, other] = files.map(f => unzipped(f.data)), config = one["Metadata/Slic3r_PE_model.config"], xml = one["3D/3dmodel.model"];
      same(t, `${is}: six of one piece are one mesh, placed six times`, [xml.split("<mesh>").length - 1, xml.split("<item ").length - 1, xml.split(`<${slicer === "prusa" ? "item" : "component"} objectid="${/<object id="(\d+)"/.exec(xml)[1]}"`).length - 1], [4, 10, 6]);
      if (slicer === "orca") {
        const thin = nozzle === "0.6" ? "2" : "3", solid = (top, bottom) => ({ top_shell_layers: top, top_shell_thickness: "0", bottom_shell_layers: bottom, bottom_shell_thickness: "0" }), bare = { brim_type: "no_brim" }, brim = w => ({ brim_type: "outer_only", brim_width: w }), fill = (d, p = "gyroid") => ({ sparse_infill_density: d, sparse_infill_pattern: p }), wide_ = { name: "Wide &amp; &lt;flat&gt; &quot;one&quot;", ...fill("10%"), wall_loops: thin, ...solid("4", "3"), ...bare }, cube_ = { name: "Cube", ...fill("30%"), wall_loops: thin, ...solid("5", "4"), ...brim("4") };
        const conf = one["Metadata/model_settings.config"] || "", objects = conf.split("<object ").slice(1), ids = [...xml.matchAll(/<item objectid="(\d+)"/g)].map(m => m[1]);
        same(t, `${is}: every copy's settings, by Orca's names for them, in the order of the plate's objects`, objects.map(o => Object.fromEntries([...o.split("<part ")[0].matchAll(/key="(\w+)" value="([^"]*)"/g)].map(m => [m[1], m[2]]))), [...Array(6).fill(wide_), cube_, cube_, { name: "Bar", ...fill("100%", "rectilinear"), wall_loops: "2", ...solid("4", "3"), ...bare }, { name: "Slicer's own", ...fill("15%"), ...brim("3") }]);
        same(t, `${is}: each says it of an object that is placed, and of its mesh`, objects.map(o => [/^id="(\d+)"/.exec(o)[1], /<part id="(\d+)"/.exec(o)[1]]), ids.map(i => [i, new RegExp(`<object id="${i}"[^>]*><components><component objectid="(\\d+)"`).exec(xml)[1]]));
        none(t, `${is}: no printer, no plates, no change: with a printer in it Orca puts that in place of the reader's`, [one, other].flatMap(o => Object.keys(o)).filter(n => n.startsWith("Metadata") && n !== "Metadata/model_settings.config"));
      }
      if (slicer !== "prusa") { if (slicer !== "orca") none(t, `${is}: no settings, no change`, [one, other].flatMap(o => Object.keys(o)).filter(n => n.startsWith("Metadata"))); same(t, `${is}: its colour, and a name for every copy`, [/displaycolor="([^"]*)"/.exec(xml)[1], [...xml.matchAll(/<item objectid="(\d+)"/g)].map(m => new RegExp(`<object id="${m[1]}"[^>]* name="([^"]*)"`).exec(xml)[1])], ["#1B1D1FFF", [...Array(6).fill("Wide &amp; &lt;flat&gt; &quot;one&quot;"), "Cube", "Cube", "Bar", "Slicer's own"]]); continue; }
      const sets = config.split("<object ").slice(1).map(o => Object.fromEntries([...o.matchAll(/type="object" key="(\w+)" value="([^"]*)"/g)].map(m => [m[1], m[2]]))), thin = nozzle === "0.6";
      same(t, `${is}: each object's settings, print_3mf.py's names for them`, sets, [
        { name: "Wide &amp; &lt;flat&gt; &quot;one&quot;", fill_density: "10%", fill_pattern: "gyroid", perimeters: thin ? "2" : "3", top_solid_layers: "4", bottom_solid_layers: "3", brim_width: "0" }, { name: "Cube", fill_density: "30%", fill_pattern: "gyroid", perimeters: thin ? "2" : "3", top_solid_layers: "5", bottom_solid_layers: "4", brim_width: "4" },
        { name: "Bar", fill_density: "100%", fill_pattern: "rectilinear", perimeters: "2", top_solid_layers: "4", bottom_solid_layers: "3", brim_width: "0" }, { name: "Slicer's own", fill_density: "15%", fill_pattern: "gyroid", brim_width: "3" }]);
      same(t, `${is}: how often each is there`, [...config.matchAll(/instances_count="(\d+)"/g)].map(m => +m[1]), [6, 2, 1, 1]);
      same(t, `${is}: the change where print_3mf.py puts it, and only there`, [one, other].map(o => (/<code [^>]*>/.exec(o["Metadata/Prusa_Slicer_custom_gcode_per_print_z.xml"] || "") || [""])[0]), ["", '<code print_z="0.7" type="0" extruder="1" color="#FFFFFF" extra="" gcode="M600"/>']);
    }
    // the form is print_3mf.py's to the letter, but for what this program says of itself, and that no brim is said to be none: one of today's files, written again
    const card = all_.find(q => q.change && q.brim === 0 && q.profile && !q.yours && meshes[q.mesh.archive].length === 1), today = unzipped(fs.readFileSync(path.join(root, card.mesh.archive))), [ex, ey] = /transform="1 0 0 0 1 0 0 0 1 (\S+) (\S+) 0"/.exec(today["3D/3dmodel.model"]).slice(1).map(Number);
    const again = unzipped((await ThreeMF.write([{ material: card.material, color: card.color, change: card.change, pieces: [at(card, ex, ey)] }], meshes, set()))[0].data), tidied = o => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, v.replace(/<metadata name="(Title|Application)">[^<]*|<metadata type="object" key="brim_width" value="0"\/>/g, "").split(card.name).join("").split(meshes[card.mesh.archive][0].name).join("")]));
    none(t, `a file of today's written again is the same, ${card.mesh.archive.split("/").pop()}`, [...new Set([...Object.keys(today), ...Object.keys(again)])].filter(k => tidied(today)[k] !== tidied(again)[k]));
    const shared = [{ ...wide, key: "s1", name: "Card", title: "Card, 9mm Luger" }, { ...cube, key: "s2", name: "Card", title: "Card, <b>&amp;" }, bar], named = unzipped((await ThreeMF.write([plate(shared.map((p, i) => at(p, 30 + i * 50, 40)))], toy, set({ slicer: "other" })))[0].data)["3D/3dmodel.model"];
    same(t, "a piece is called by its title, or its name", [...named.matchAll(/<object [^>]*name="([^"]*)"[^>]*><comp/g)].map(m => m[1]), ["Card, 9mm Luger", "Card, &lt;b&gt;&amp;amp;", "Bar"]);
    for (const [Kind, f] of [["DecompressionStream", () => ThreeMF.read(fs.readFileSync(path.join(root, all_[0].mesh.archive)))], ["CompressionStream", () => ThreeMF.write(plates, toy, set())]]) {
      const was = globalThis[Kind]; delete globalThis[Kind]; let said = ""; try { await f(); } catch (e) { said = e.message; } globalThis[Kind] = was; same(t, `without ${Kind} it says so in words`, said, "this browser is too old to open and make 3MF files: a newer one can");
    }
    const colours = ["#1B1D1F", "#4A4F54", "#C9CDD0", "#ECEBE6", "#C8463D", "#D9822B", "#CDB23A", "#3F9A5B", "#3E6FB0", "#8E5BA6", "#98622C", "#7F8985"]; same(t, "colours by their names", (await ThreeMF.write(colours.map(color => plate([at({ ...bar, color }, 50, 50)], { color })), toy, set())).map(f => f.name.replace(/^plate-(\d\d)_petg_|\.3mf$/g, "")), ["black", "dark-grey", "light-grey", "white", "red", "orange", "yellow", "green", "blue", "purple", "brown", "grey"]);
    const twice = await Promise.all([1, 2].map(() => ThreeMF.write(plates, toy, set()))); ok(t, "the same plates give the same files", twice[0].every((f, i) => Buffer.from(f.data).equals(Buffer.from(twice[1][i].data))));
    same(t, "a piece whose mesh isn't there is named", [await refused(() => ThreeMF.write(plates, {}, set())), await refused(() => ThreeMF.write(plates, { ...toy, "toys/b.3mf": [toy["toys/b.3mf"][0]] }, set()))], ["", ""]);
    same(t, "no plates, no files", await ThreeMF.write([], toy, set()), []);
    // ---- a printer whose 0, 0 is the middle of its bed
    const five = Printers.LIST.find(p => p.id === "flashforge-5m"), f5 = set({ printer: five.id, bed: five.bed }), f5files = await ThreeMF.write(plates, toy, f5); same(t, "the 5M's 0, 0 is its bed's middle, the Kobra 3's is 2 mm outside what it can reach, the others' its corner", Printers.LIST.filter(p => p.origin).map(p => [p.id, p.origin]), [["anycubic-kobra-3", [2, 2]], ["flashforge-5m", [-110, -110]]]);
    await checked(t, "for the 5M", ThreeMF, f5files, plates, toy, f5, [-110, -110]); await kept(out, "blocks-5m", f5files, plates, toy, f5, ThreeMF);

    // ---- the real pieces: a slider with a wall, a tray and the sorter, 9 mm, on 256 mm
    const { list } = load(), configs = Object.fromEntries(GOODS.map(p => [p.id, p.cfg])); for (const p of GOODS) list.add(all.find(a => a.p === p && a.choice.caliber === "9mm-luger").choice);
    { const bad = [], shape = (P, n) => { let v = 0; const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (let i = 0; i < n; i++) { const [a, b, c] = [0, 1, 2].map(k => P(i, k)); for (const p of [a, b, c]) for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], p[k]); hi[k] = Math.max(hi[k], p[k]); } v += (a[0] * (b[1] * c[2] - b[2] * c[1]) - a[1] * (b[0] * c[2] - b[2] * c[0]) + a[2] * (b[0] * c[1] - b[1] * c[0])) / 6; } return [n, v.toFixed(0), ...hi.map((h, k) => (h - lo[k]).toFixed(2))].join(); }; let n = 0;
      for (const a of all) for (const p of Parts.pieces(a.p.cfg, a.p.path, a.choice)) if (p.name === "Tray" && !caliberOf(a).print_files[p.order].parts && fs.existsSync(path.join(root, p.file))) { const m = (await ThreeMF.read(new Uint8Array(fs.readFileSync(path.join(root, p.mesh.archive)))))[p.mesh.index], s = fs.readFileSync(path.join(root, p.file)); n++;
        if (!/\.stl$/.test(p.file) || shape((i, k) => { const q = 3 * m.triangles[3 * i + k]; return [m.vertices[q], m.vertices[q + 1], m.vertices[q + 2]]; }, m.triangles.length / 3) !== shape((i, k) => [0, 4, 8].map(o => s.readFloatLE(96 + 50 * i + 12 * k + o)), s.readUInt32LE(80))) bad.push(says(a)); }
      if (n) none(t, `a plate that doesn't name its file holds the shape that its piece names: ${n} trays`, bad); else console.log(`     ${t}: the STL files aren't built here, so the trays' shapes were not compared with them`); }
    const { pieces: order, missing } = list.order(configs); same(t, "an order of every product, nothing of it missing", [missing, GOODS.filter(p => !order.some(q => q.mesh.archive.startsWith(p.path))).map(p => p.id)], [[], []]);
    const bed = Printers.LIST.find(p => p.id === "bambu-p1").bed, used = order.flatMap(p => [p, ...(p.halves || [])]), meshOf = p => meshes[p.mesh.archive][p.mesh.index];
    let from = performance.now(); const outlines = Object.fromEntries(used.map(p => [p.key, Pack.outline(meshOf(p).vertices, meshOf(p).triangles, p.brim)])), outlined = performance.now() - from; from = performance.now(); const packed = Pack.plates(order, outlines, bed, { tests: true }), packing = performance.now() - from;
    ok(t, `${order.length} kinds of piece, ${sum(order, p => p.qty)} in all, outlined and packed in under 5 s`, outlined + packing < 5000 && packed.plates.length > 5, `${outlined.toFixed(0)} and ${packing.toFixed(0)} ms, ${packed.plates.length} plates`); same(t, "all of them on the bed", packed.unfit, []);
    const s = set({ slicer: "prusa", bed, printer: "bambu-p1" }); from = performance.now(); const files = await ThreeMF.write(packed.plates, meshes, s), writing = performance.now() - from, bytes = sum(files, f => f.data.length); ok(t, "written in under 15 s, in less than 30 MB", writing < 15000 && bytes < 3e7, `${writing.toFixed(0)} ms, ${(bytes / 1e6).toFixed(1)} MB`);
    await checked(t, "the order", ThreeMF, files, packed.plates, meshes, s); await kept(out, "order", files, packed.plates, meshes, s, ThreeMF);
    for (const [slicer, form] of [["other", "plain"], ["orca", "orca"]]) { const as = { ...s, slicer }, made = await ThreeMF.write(packed.plates, meshes, as); await checked(t, `the order in the ${form} form`, ThreeMF, made, packed.plates, meshes, as); await kept(out, `order-${form}`, made, packed.plates, meshes, as, ThreeMF); }
    const n = {}; for (const p of packed.plates) for (const q of p.pieces) n[q.piece.key] = (n[q.piece.key] || 0) + 1; same(t, "every piece as often as it was ordered", order.filter(p => p.qty && n[p.key] !== p.qty).map(p => p.name), []);
    from = performance.now(); const { near, least } = apartOn(packed.plates, meshOf, bed);
    none(t, "none passes the bed, none is nearer than 5 mm to another or the corner, by the meshes' own edges", near); ok(t, "and the nearest two are no farther than they have to be", least < 7, `${least.toFixed(3)} mm, looked at in ${(performance.now() - from).toFixed(0)} ms`);
  },

  // An order as the guide makes it, from the rows to the files, for beds of four sizes and every kind of file: with the page's own worker (print/work.js) beside the page's own words (print/order.js)
  async order() {
    const t = "order", ThreeMF = require("../print/threemf.js"), Printers = require("../print/printers.js"), Order = withList(), out = process.env.PRINT_OUT, configs = Object.fromEntries(GOODS.map(p => [p.id, p.cfg])), { list } = Order, from = performance.now();
    // ---- its words, by hand
    same(t, "how many of a piece, in words; none is made up where the plural can't be known", [[1, "Frame"], [2, "Frame"], [2, "Foot"], [3, "Box"], [2, "Tray", "Tray, 9mm Luger"], [4, "Rail columns"], [2, "Post 1"], [1, "Knob's roof"], [10, "Runner's spring"], [6, "Silica cassette's lid"], [2, "Box, MISSED"]].map(a => Order.count(...a)), ["1 frame", "2 frames", "2 feet", "3 boxes", "2 trays (9mm Luger)", "4 × Rail columns", "2 × Post 1", "1 × Knob's roof", "10 × Runner's spring", "6 × Silica cassette's lid", "2 × Box, MISSED"]);
    same(t, "plates in words, minutes, prices", [[1, 2, 3, 5], [4, 5], [7], []].map(a => Order.platesSay(a)).concat([59.6, 95, 1436].map(Order.hm), ["19,90", "20", "0", "-3", "much", "", "1e9"].map(Order.priceOf)), ["plates 1 to 3 and 5", "plates 4 and 5", "plate 7", "", "1 h 00 min", "1 h 35 min", "24 h", 19.9, 20, null, null, null, null, null]);
    // the products' words on a plate: a sentence of a part that is elsewhere is left out there, and stands where the part is
    const words = (product, names, more) => Order.notes(Parts.pieces(good(product).cfg, good(product).path, pick(product, more)).filter(p => names.includes(p.name))).map(x => x.note).join(" | ");
    same(t, "a part of the site's plate that isn't on this one is not spoken of", [["Drive gear", "Transfer gear"], ["Drive gear", "Chute's door"], ["Chute"], ["Chute", "Landing's wall"], ["Box, MISSED"], ["Wheel, plate 5"], ["Crank's cap", "Cap"], ["Cap", "Thumb wheel"]].map(n => words("cartridge-sorter", n)),
      ["They carry the load.", "They carry the load. The door stands on its edge, with a 5 mm brim.", "They stand as in the machine, without supports.", "They stand as in the machine, without supports; the landing has a 5 mm brim.", "", "The plate lies flat, the gear up.", "", "First try a screw in the crank's arm and a nut in a thumb wheel."]);
    same(t, "nor of a tray's or a slider's", [words("cartridge-inserts", ["Centre cassette"]), words("cartridge-inserts", ["Rail columns"]), words("cartridge-slider", ["Knob"]), words("cartridge-slider", ["Bolt"]), words("cartridge-slider", ["Base"]), words("cartridge-slider", ["Foot"])],
      ["", "The rail columns print with a brim.", "Print them in black.", "Print them in black. Trim the bolts' brims off clean, their tips' too.", "", ""]);
    same(t, "of a design's words only what is untested or to be careful of", ["cartridge-inserts", "cartridge-slider", "cartridge-sorter"].map(p => Parts.about(good(p).cfg, pick(p, { variant: p === "cartridge-sorter" ? "insert" : "foam" })).note), [
      "The rounds stand on the floor and the foam alone holds them upright: untested. Pad holes Ø8.94, 0.90 × the 9.93 mm case base: a starting point, not a tested fit; cut the fit strip first (8.34–9.53). Not printed yet: the rail columns' load in a tall stack is untested.",
      "Nothing has been printed yet: the fits, the springs and every force are assumptions or calculated for a 0.4 mm nozzle, so print the tests first. Whether the foam alone keeps the rounds upright is untested: cut the fit strip first. How much silica a drawer needs is an assumption, not a measured humidity.",
      "Tested in a physics simulation only, not as a machine: every fit and the height of every blade is a calculation until someone builds it. For fired, empty cases: check the pile for live rounds before pouring."]);
    const toy = (key, more) => ({ piece: { key, name: key, title: key, qty: 1, figures: {}, ...more } }), plate_ = (pieces, more) => ({ material: "PLA", color: "#111111", change: null, pieces, ...more }), k3 = Order.keys([plate_([toy("a"), toy("b")]), plate_([toy("b"), toy("a")]), plate_([toy("a")]), plate_([toy("a"), toy("b")], { color: "#222222" })]);
    same(t, "a tick stays with what is on the plate, however it lies; two alike have their own", [k3[1] === k3[0] + ".2", new Set(k3).size], [true, 4]);
    same(t, "a change by hand, before its layer: 0.6 and 2.4 mm in layers of 0.2 and 0.3", [[.6, .2], [2.4, .2], [.6, .3], [2.4, .3]].map(([change, layer]) => +/before layer (\d+)/.exec(Order.changeSays({ change }, { slicer: "orca", colours: 1 }, layer))[1]), [4, 13, 3, 9]);
    same(t, "a piece without an estimate is named, and what is known is added up", Order.filament([{ ...toy("a").piece, material: "PLA", color: "#111111" }, { ...toy("b").piece, material: "PLA", color: "#111111", figures: { "0.4": { g: 1.2, t: 5 } } }], "0.4"), [{ material: "PLA", color: "#111111", g: 2, none: ["a"] }]);
    const rows = [[2, { product: "cartridge-slider", caliber: "9mm-luger", variant: "foam", front: "knob" }], [1, { product: "cartridge-slider", caliber: "45-acp", variant: "foam", front: "pull" }], [3, { product: "cartridge-inserts", caliber: "9mm-luger", variant: "foam" }], [1, { product: "cartridge-sorter", caliber: "9mm-luger", variant: "insert" }], ...(good("pocket-can") ? [[2, { product: "pocket-can", caliber: "9mm-luger", variant: "insert" }], [1, { product: "pocket-can", caliber: "45-acp", variant: "plain" }]] : [])];      // the can isn't in every branch
    for (const [n, r] of rows) list.add({ ...r, n }); const pieces = list.order(configs).pieces, used = pieces.flatMap(p => [p, ...(p.halves || [])]), archives = [...new Set(used.map(p => p.mesh.archive))], data = Object.fromEntries(archives.map(a => [a, new Uint8Array(fs.readFileSync(path.join(root, a)))])), meshes = {}; for (const a of archives) meshes[a] = await ThreeMF.read(data[a]);
    // The simple sum: what the configs' plates name, each as often as there are drawers or frames; a test's shape once; and for 3 frames in one column, by hand, what stands them up
    const wants = {}, once = new Set(), put = (n, name) => { wants[name] = (wants[name] || 0) + n; }, own = first(good("cartridge-slider").cfg.versions).accessories.items.map(i => i.file);
    for (const [n, choice] of rows) { const p = good(choice.product), c = caliberOf({ p, choice }); for (const f of c.print_files) {
      if (f.front && f.front !== choice.front || f.parts && !f.once && p.id === "cartridge-slider" && own.includes(f.parts[0])) continue; const on = f.on || (f.parts ? f.parts.map(x => [(c.print_parts.find(r => r.file === x) || {}).name || x, 1]) : [[f.name.replace(/, two colours$/, ""), 1]]); if (!f.once && on.some(([x]) => / half$/.test(x))) continue;      // a long tray's halves are printed instead of it; a test's halves are pieces
      if (f.once) { const fresh = f.parts.filter(x => !once.has(x)); put(fresh.length, "tests"); fresh.forEach(x => once.add(x)); continue; } for (const [x, k] of on) put(k * n * (f.per === "drawer" ? c.drawers.length : 1), x); } }      // both fronts are tried in one tray's end
    for (const [name, n] of Object.entries({ Base: 1, Foot: 2, Cover: 1, "Wall tie": 1, Pin: 1, Clip: 8 })) put(n, name);
    const meshOf = p => meshes[p.mesh.archive][p.mesh.index], size = new Map(used.map(p => { const { box, h } = flatOf(meshOf(p), 0); return [p.key, [box[2] - box[0] + 2 * (p.brim || 0), box[3] - box[1] + 2 * (p.brim || 0), h]]; })), whole_ = new Map(pieces.flatMap(p => (p.halves || []).map(h => [h.key, [p, sum(p.halves, x => x.qty)]])));
    const BEDS = [180, 220, 256, 350].map(size => size === 256 ? { ...Printers.LIST.find(p => p.id === "bambu-p1").bed, id: "bambu-p1" } : { w: size, d: size, h: size, off: [], id: null });
    await Promise.all(BEDS.map(async ({ id: printer, ...bed }) => {      // beside each other, each with a worker of its own
      const is = `${bed.w} mm`, crew = workOf(), names = Object.fromEntries(used.map(p => [p.key, [p.mesh.archive, p.mesh.index, p.brim].join("|")]));
      for (const a of archives) await crew.ask({ do: "outline", data: data[a], want: [...new Map(used.filter(p => p.mesh.archive === a).map(p => [names[p.key], [names[p.key], p.mesh.index, p.brim]])).values()] });
      const { plates, unfit } = await crew.ask({ do: "pack", pieces, names, outlines: {}, bed }), has = {}, add = (n, p) => { const k = p.once ? "tests" : p.name; has[k] = +((has[k] || 0) + n).toFixed(6); };
      for (const { piece: p } of plates.flatMap(p => p.pieces)) { const [of, n] = whole_.get(p.key) || [p, 1]; add(1 / n, of); } for (const u of unfit) add(u.piece.qty, u.piece);
      none(t, `${is}: every piece as often as the configs' plates say, on ${plates.length} plates or among what doesn't fit`, [...new Set([...Object.keys(has), ...Object.keys(wants)])].filter(k => has[k] !== wants[k]).map(k => `${k}: ${has[k]} for ${wants[k]}`));
      const { near } = apartOn(plates, meshOf, bed); none(t, `${is}: all of it in the bed and under its height, 5 mm between any two and beside the corner`, near); none(t, `${is}: one material, colour and change on each plate, and its tests by themselves`, plates.map((p, i) => [p, i]).filter(([p]) => p.pieces.some(q => q.piece.material !== p.material || q.piece.color !== p.color || (q.piece.change || null) !== (p.change || null) || !!q.piece.once !== !!p.tests)).map(([, i]) => i + 1));
      const larger = ([w, d, h]) => h > bed.h || !(w <= bed.w && d <= bed.d || d <= bed.w && w <= bed.d), large = pieces.filter(p => p.qty && larger(size.get(p.key)) && !(p.halves && p.halves.every(h => !larger(size.get(h.key))))).map(p => p.title); same(t, `${is}: what doesn't fit is what is larger than the bed: ${large.join("; ") || "nothing"}`, unfit.map(u => u.piece.title).sort(), large.sort());
      for (const slicer of ["prusa", "orca", "other"]) {
        const s = { slicer, nozzle: "0.4", colours: 1, printer, bed }, text = `The list\r\n`, made = await crew.ask({ do: "files", plates, data, settings: s, name: Order.ZIP, texts: [{ name: Order.TITLE, text }] }), inside = unzippedAll(made.data), files = plates.map((p, i) => ({ name: ThreeMF.nameOf(p, i, plates.length), data: inside[ThreeMF.nameOf(p, i, plates.length)] }));
        same(t, `${is}, ${slicer}: ${plates.length} plates and the list in one ZIP`, [made.name, made.count, Object.keys(inside), Buffer.from(inside[Order.TITLE]).toString()], ["printing-list.zip", plates.length + 1, [...files.map(f => f.name), "printing-list.txt"], text]);
        await checked(t, `${is}, ${slicer}`, ThreeMF, files, plates, meshes, s); if ([[256, "prusa"], [180, "orca"], [256, "other"]].some(([w, k]) => w === bed.w && k === slicer)) await kept(out, `list-${bed.w}-${slicer}`, files, plates, meshes, s, ThreeMF);
      }
      const last = await crew.ask({ do: "files", plates: plates.slice(-1), data, settings: { slicer: "prusa", nozzle: "0.4", printer, first: plates.length - 1, of: plates.length }, name: "x.zip" }); same(t, `${is}: a plate alone is its 3MF, under its number in the order`, [last.name, last.count], [ThreeMF.nameOf(plates.at(-1), plates.length - 1, plates.length), 1]);
      crew.end();
    }));
    ok(t, "all of it in under three minutes", performance.now() - from < 180000, `${((performance.now() - from) / 1000).toFixed(0)} s`);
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
// What the viewer's own counting gives for a Playground wall, [STL file, how often]: wallPlates() of viewer/prints.js with timesOf(), taken out of that file as they are
function counted(drawers, joins) {
  const v = first(good("cartridge-slider").cfg.versions), line = (f, start) => read(f).split("\n").find(l => l.startsWith(start)), body = (f, name) => new RegExp(`^function ${name}\\(.*?^}`, "ms").exec(read(f))[0];
  const page = { set: { accessories: v.accessories } }; vm.runInNewContext([line("viewer/prints.js", "const extras ="), body("viewer/prints.js", "timesOf"), body("viewer/prints.js", "wallPlates")].join("\n"), page);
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
// ---- for the files; what is written is read by Python's zipfile, which knows nothing of print/threemf.js
function unzipped(data, as = "utf8") {                 // {name: text}; an error for a ZIP that Python doesn't take whole
  const { execFileSync } = require("child_process"), dir = fs.mkdtempSync(path.join(require("os").tmpdir(), "print-")), f = path.join(dir, "a.zip"); fs.writeFileSync(f, data);
  try { return JSON.parse(execFileSync("python3", ["-c", "import sys, json, zipfile; z = zipfile.ZipFile(sys.argv[1]); assert z.testzip() is None; print(json.dumps({n: z.read(n).decode(sys.argv[2]) for n in z.namelist()}))", f, as === "latin1" ? "latin-1" : "utf-8"], { maxBuffer: 1 << 30 })); } finally { fs.rmSync(dir, { recursive: true }); }
}
const boxOf = v => { const b = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity]; for (let i = 0; i < v.length; i += 3) for (let k = 0; k < 3; k++) { b[k] = Math.min(b[k], v[i + k]); b[k + 3] = Math.max(b[k + 3], v[i + k]); } return b; };
// The same as bytes, with ThreeMF's opposite: Python's
function unzippedAll(data) { return Object.fromEntries(Object.entries(unzipped(data, "latin1")).map(([n, s]) => [n, new Uint8Array(Buffer.from(s, "latin1"))])); }
// The page's worker as a page has it: its scripts in one thread, in the order of print.html's <meta name="work">. ask(job): its answer, or the error it gives
function workOf() {
  const { Worker } = require("worker_threads"), scripts = [...read("print.html").matchAll(/<meta name="work" content="([^"?]+)/g)].map(m => path.join(root, m[1])), waits = new Map(); let next = 0;
  const w = new Worker(`const { parentPort } = require("worker_threads"), vm = require("vm"), fs = require("fs"); globalThis.self = globalThis; self.postMessage = (m, t) => parentPort.postMessage(m, t); for (const f of ${JSON.stringify(scripts)}) vm.runInThisContext(fs.readFileSync(f, "utf8"), { filename: f }); parentPort.on("message", data => self.onmessage({ data }));`, { eval: true });
  w.on("message", m => { const { yes, no } = waits.get(m.id); waits.delete(m.id); if (m.error) no(new Error(m.error)); else yes(m); }); w.on("error", e => { for (const { no } of waits.values()) no(e); });
  return { ask: job => new Promise((yes, no) => { waits.set(++next, { yes, no }); w.postMessage({ ...job, id: next }); }), end: () => w.terminate() };
}
// print/order.js beside a list of the test's own
function withList() { const { list } = load(), page = { module: { exports: {} }, Parts, PrintList: list, ThreeMF: require("../print/threemf.js") }; vm.runInNewContext(read("print/order.js"), page, { filename: "order.js" }); return { ...page.module.exports, list }; }
// What write() made, read back: every piece as often as it is on the plate, where the plate has it (and the bed its 0, 0), the mesh what it was; its walls by the nozzle
async function checked(t, is, ThreeMF, files, plates, meshes, settings, origin = [0, 0]) {
  const wrong = [], turned = { 0: "1 0 0 0 1 0", 90: "0 1 0 -1 0 0", 180: "-1 0 0 0 -1 0", 270: "0 -1 0 1 0 0" }, hash = m => require("crypto").createHash("sha1").update(m.vertices).update(m.triangles).digest("hex"), sums = new Map(), sumOf = m => sums.get(m) || sums.set(m, hash(m)).get(m);
  for (const [i, f] of files.entries()) {
    const back = await ThreeMF.read(f.data), want = plates[i].pieces.map(q => [sumOf(meshes[q.piece.mesh.archive][q.piece.mesh.index]), q]);
    for (const m of back) for (const a of m.at) { const k = want.findIndex(([h, q]) => h === sumOf(m) && turned[q.turn] === a.slice(0, 6).map(x => x + 0).join(" ") && Math.abs(a[9] - origin[0] - q.x) < .01 && Math.abs(a[10] - origin[1] - q.y) < .01 && a[11] === 0); if (k < 0) wrong.push(`${m.name} in ${f.name} at ${a.slice(9, 11)}`); else want.splice(k, 1); }
    for (const [, q] of want) wrong.push(`${q.piece.name} at ${q.x}, ${q.y} is not in ${f.name}`);
    const walls = settings.nozzle === "0.6" ? [...(unzipped(f.data)["Metadata/Slic3r_PE_model.config"] || "").matchAll(/key="perimeters" value="(\d+)"/g)].map(m => +m[1]) : []; if (walls.some(w => w > 2)) wrong.push(`more than 2 walls in ${f.name}`);
  }
  if (files.length !== plates.length) wrong.push(`${files.length} files of ${plates.length} plates`);
  none(t, `${is}: every piece in the files, read back, as often and where the plates have it`, wrong);
}
// With PRINT_OUT=<folder> the files stay there, with what they should hold for tools/slicer_check.py (its head says how that is written)
async function kept(out, set, files, plates, meshes, { bed, nozzle, printer, slicer }, ThreeMF) {
  if (!out) return; const to = path.join(out, "expect.json"), all = fs.existsSync(to) ? JSON.parse(fs.readFileSync(to)) : {}, origin = ((require("../print/printers.js").LIST.find(p => p.id === printer) || {}).origin || [0, 0]); fs.mkdirSync(out, { recursive: true });
  files.forEach((f, i) => {
    const name = `${set}_${f.name}`, p = plates[i], own = ThreeMF.PROVEN[slicer].settings; fs.writeFileSync(path.join(out, name), f.data);
    all[name] = { bed: [bed.w, bed.d], origin, nozzle, change: ThreeMF.PROVEN[slicer].change && p.change || null, pieces: p.pieces.map(({ piece: q, x, y, turn }) => {
      const { box, h } = flatOf(meshes[q.mesh.archive][q.mesh.index], turn), s = own && q.profile; return { name: q.name, box: box.map((c, k) => +(c + (k % 2 ? y : x)).toFixed(4)), h: +h.toFixed(4), ...(s && { infill: s.infill, ...(!q.yours && { walls: nozzle === "0.6" ? Math.min(2, s.walls) : s.walls, top: s.top, bottom: s.bottom }) }), ...(own && { brim: q.brim || 0 }) }; }) };
  });
  fs.writeFileSync(to, JSON.stringify(all, null, 1));
}
// A mesh from above, turned: its box, height and edges, each edge once: a wall's lie over each other
function flatOf({ vertices: v, triangles: f }, turn) {
  const a = turn * Math.PI / 180, c = Math.round(Math.cos(a)), s = Math.round(Math.sin(a)), n = v.length / 3, P = new Float64Array(2 * n), ids = new Map(), id = new Uint32Array(n); let h = 0;
  for (let i = 0; i < n; i++) { const x = P[2 * i] = v[3 * i] * c - v[3 * i + 1] * s, y = P[2 * i + 1] = v[3 * i] * s + v[3 * i + 1] * c, k = x + "," + y; h = Math.max(h, v[3 * i + 2]); if (!ids.has(k)) ids.set(k, i); id[i] = ids.get(k); }
  const seen = new Set(), E = [], box = [Infinity, Infinity, -Infinity, -Infinity]; for (let i = 0; i < 2 * n; i++) { box[i % 2] = Math.min(box[i % 2], P[i]); box[2 + i % 2] = Math.max(box[2 + i % 2], P[i]); }
  for (let t = 0; t < f.length; t += 3) for (let k = 0; k < 3; k++) { const p = id[f[t + k]], q = id[f[t + (k + 1) % 3]]; if (p === q) continue; const key = p < q ? p * n + q : q * n + p; if (!seen.has(key)) { seen.add(key); E.push(P[2 * p], P[2 * p + 1], P[2 * q], P[2 * q + 1]); } }
  return { box, h, edges: E, P, f };
}
// How near the pieces of these plates come to each other and to a corner that can't be reached, their brims in, by the meshes' own edges: {near: what is too near or passes the bed, in words, least: mm}
function apartOn(plates, meshOf, bed) {
  const shapes = new Map(), near = []; let least = Infinity;
  for (const [k, p] of plates.entries()) {
    const lies = p.pieces.map(q => { const id = q.piece.key + q.turn, m = shapes.get(id) || flatOf(meshOf(q.piece), q.turn); shapes.set(id, m); return { q, m, box: [m.box[0] + q.x, m.box[1] + q.y, m.box[2] + q.x, m.box[3] + q.y] }; });
    lies.forEach(({ q, m, box: b }, i) => {
      const brim = q.piece.brim, is = `${q.piece.name} on plate ${k + 1}`; if (b[0] - brim < -HAIR || b[1] - brim < -HAIR || b[2] + brim > bed.w + HAIR || b[3] + brim > bed.d + HAIR || m.h > bed.h + HAIR) near.push(is + " passes the bed");
      for (const [x0, y0, x1, y1] of bed.off) { const gap = betweenFlat({ ...m, x: q.x, y: q.y }, { ...rectangle(x0, y0, x1, y1), x: 0, y: 0 }, 5 + brim) - brim; if (gap < 5 - HAIR) near.push(`${is}, ${gap.toFixed(3)} mm from the corner`); }
      for (const o of lies.slice(0, i)) { const need = 5 + brim + o.q.piece.brim; if (b[0] - o.box[2] > need + 1 || o.box[0] - b[2] > need + 1 || b[1] - o.box[3] > need + 1 || o.box[1] - b[3] > need + 1) continue; const gap = betweenFlat({ ...m, x: q.x, y: q.y }, { ...o.m, x: o.q.x, y: o.q.y }, need + 1) - need + 5; least = Math.min(least, gap); if (gap < 5 - HAIR) near.push(`${is} and ${o.q.piece.name}, ${gap.toFixed(3)} mm`); }
    });
  }
  return { near, least };
}
const rectangle = (a, b, c, d) => ({ box: [a, b, c, d], edges: [a, b, c, b, c, b, c, d, c, d, a, d, a, d, a, b], P: [a, b, c, b, c, d, a, d], f: [0, 1, 2, 0, 2, 3] });
// How near two of these come, where x, y are; 0 where one lies on the other, Infinity beyond far. Two edges that don't cross are nearest at an end of one
function betweenFlat(A, B, far) {
  const at = (o, i) => o.edges[i] + (i % 2 ? o.y : o.x), by = (o, e, x, y) => { const a = at(o, e), b = at(o, e + 1), c = at(o, e + 2) - a, d = at(o, e + 3) - b, k = Math.min(1, Math.max(0, ((x - a) * c + (y - b) * d) / (c * c + d * d))); return Math.hypot(a + k * c - x, b + k * d - y); };
  const close = (o, q) => { const [a, b, c, d] = [q.box[0] + q.x - far, q.box[1] + q.y - far, q.box[2] + q.x + far, q.box[3] + q.y + far], out = []; for (let e = 0; e < o.edges.length; e += 4) if (Math.max(at(o, e), at(o, e + 2)) >= a && Math.min(at(o, e), at(o, e + 2)) <= c && Math.max(at(o, e + 1), at(o, e + 3)) >= b && Math.min(at(o, e + 1), at(o, e + 3)) <= d) out.push(e); return out; };
  const inside = (o, q) => { const x = q.P[0] + q.x - o.x, y = q.P[1] + q.y - o.y; for (let t = 0; t < o.f.length; t += 3) { let up = 0; for (let k = 0; k < 3; k++) { const p = 2 * o.f[t + k], r = 2 * o.f[t + (k + 1) % 3]; up += Math.sign((o.P[r] - o.P[p]) * (y - o.P[p + 1]) - (o.P[r + 1] - o.P[p + 1]) * (x - o.P[p])); } if (Math.abs(up) === 3) return true; } return false; };
  if (inside(A, B) || inside(B, A)) return 0;
  const cells = new Map(), of = v => Math.floor(v / 8), put = (e, x, y) => { const k = x * 1e4 + y; if (!cells.has(k)) cells.set(k, []); cells.get(k).push(e); }; let near = Infinity;      // squares of 8 mm: an edge is in each that its own box, far wider, touches
  for (const e of close(B, A)) for (let x = of(Math.min(at(B, e), at(B, e + 2)) - far); x <= of(Math.max(at(B, e), at(B, e + 2)) + far); x++) for (let y = of(Math.min(at(B, e + 1), at(B, e + 3)) - far); y <= of(Math.max(at(B, e + 1), at(B, e + 3)) + far); y++) put(e, x, y);
  for (const e of close(A, B)) {
    const p = [at(A, e), at(A, e + 1), at(A, e + 2), at(A, e + 3)], met = new Set(); for (let x = of(Math.min(p[0], p[2])); x <= of(Math.max(p[0], p[2])); x++) for (let y = of(Math.min(p[1], p[3])); y <= of(Math.max(p[1], p[3])); y++) for (const g of cells.get(x * 1e4 + y) || []) met.add(g);
    for (const g of met) {
      const q = [at(B, g), at(B, g + 1), at(B, g + 2), at(B, g + 3)], side = ([a, b, c, d], x, y) => Math.sign((c - a) * (y - b) - (d - b) * (x - a));
      if (side(p, q[0], q[1]) * side(p, q[2], q[3]) < 0 && side(q, p[0], p[1]) * side(q, p[2], p[3]) < 0) return 0;
      near = Math.min(near, by(B, g, p[0], p[1]), by(B, g, p[2], p[3]), by(A, e, q[0], q[1]), by(A, e, q[2], q[3]));
    }
  }
  return near;
}

(async () => {
  const asked = process.argv.slice(2), lost = asked.filter(p => !PARTS[p]); if (lost.length) { console.log(`no part ${lost.join(", ")}: there is ${Object.keys(PARTS).join(", ")}`); process.exit(1); }
  for (const p of asked.length ? asked : Object.keys(PARTS)) await PARTS[p]();
  console.log(fails ? fails + " FAILED" : "all as it should be"); process.exit(fails ? 1 : 0);
})().catch(e => { console.log("FAIL", e.stack || e); process.exit(1); });
