"use strict";
// node tools/parts_test.js: the parts of every product, caliber, variant and front as partsData() (viewer/config.js) reads them. They are the same as its twin
// parts_data() (tools/configpack.py) reads, every row is whole, every group is known and has something in it, and every assembled piece has the row that prints or
// buys it. It reads the built models. Exit 1 when something is wrong.
const fs = require("fs"), path = require("path"), { execFileSync } = require("child_process"), root = path.join(__dirname, "..");
const { expandCal, partsData } = new Function(fs.readFileSync(path.join(root, "viewer/config.js"), "utf8") + "\nreturn { expandCal, partsData };")();
const theirs = JSON.parse(execFileSync("python3", ["-c", `
import json, sys; sys.path.insert(0, "tools"); import configpack as CP
out = {}
for p in json.load(open("products.json"))["products"]:
    cfg = CP.load(p["path"] + "config.json"); v = next(iter(cfg["versions"].values()))
    for c in v["calibers"]:
        for variant, _ in CP.variants(c):
            for front in v.get("fronts") or [None]:
                out[" ".join(filter(None, [p["id"], c["id"], variant, front]))] = CP.parts_data(cfg, v, c, variant, front)
    out[p["id"] + " unsaid"] = CP.parts_data(cfg, v, v["calibers"][0])
print(json.dumps(out))`], { cwd: root, maxBuffer: 1 << 26 }));

let fails = 0; const ok = (what, good, more = "") => { if (!good) { fails++; console.log(`FAIL ${what}${more ? ", " + more : ""}`); } return good; };
const lists = new Map();
for (const p of JSON.parse(fs.readFileSync(path.join(root, "products.json"))).products) {
  const dir = path.join(root, p.path), cfg = JSON.parse(fs.readFileSync(path.join(dir, "config.json"))), raw = Object.values(cfg.versions)[0];
  const known = (cfg.groups || []).map(g => g.id), used = new Set();
  ok(`${p.id}: groups have ids and names, each once`, known.length && cfg.groups.every(g => g.id && g.name) && new Set(known).size === known.length);
  for (const packed of raw.calibers) for (const variant of ["insert", ...Object.keys(packed.variant_fields || {})]) for (const front of Object.keys(raw.fronts || { "": 1 })) {
    const c = expandCal(packed, raw.templates, variant), set = { ...raw }, at = [p.id, c.id, variant, front].filter(Boolean).join(" ");
    const list = partsData(cfg, set, c, variant, front || undefined), ids = new Map(list.map(r => [r.id, r]));
    lists.set(at, { list, c, ids });
    ok(`${at}: the same as parts_data() reads`, JSON.stringify(list) === JSON.stringify(theirs[at]));
    ok(`${at}: there are parts, their ids each once`, list.length && ids.size === list.length, list.map(r => r.id).filter((id, i, all) => all.indexOf(id) !== i).join(" "));
    for (const r of list) {
      const row = `${at}: ${r.id || r.name}`;
      ok(`${row} has an id, a name and a colour`, r.id && r.name && /^#[0-9a-f]{6}$/i.test(r.color));
      ok(`${row} is in groups that are known`, r.groups && r.groups.length && r.groups.every(g => known.includes(g)), String(r.groups));
      ok(`${row} is there once or more`, Number.isInteger(r.qty) && r.qty >= 1, r.qty);
      ok(`${row} is bought, without a file, or has its print file and material`, r.bought ? r.file === null : r.file && fs.existsSync(path.join(dir, r.file)) && r.mat, `${r.file} ${r.mat}`);
      ok(`${row} has its grams and time, if it is printed`, r.bought || r.mat === "foam" || r.g > 0 && r.time, `${r.g} ${r.time}`);
      for (const g of r.groups || []) used.add(g);
    }
    const here = x => (!x.variants || x.variants.includes(variant)) && (!x.front || x.front === front);
    for (const piece of [...(c.parts || []), ...(c.supports ? c.supports.items : []), ...(raw.accessories ? raw.accessories.items : [])].filter(here)) {
      const r = ids.get(piece.id);
      ok(`${at}: the assembled ${piece.name || piece.id} has the row that prints or buys it, and its groups`, piece.id && r && String(r.groups) === String(piece.groups), `${piece.id} ${piece.groups}`);
    }
  }
  ok(`${p.id}: something is in every group`, known.every(g => used.has(g)), known.filter(g => !used.has(g)).join(" "));
  const unsaid = partsData(cfg, { ...raw }, expandCal(raw.calibers[0], raw.templates, cfg.default_variant || "insert"));
  ok(`${p.id}: without a variant and a front, the same as parts_data() reads`, JSON.stringify(unsaid) === JSON.stringify(theirs[`${p.id} unsaid`]));
}

const qty = (at, id) => ((lists.get(at) || {}).ids || new Map()).get(id)?.qty;
const is = (at, id, n) => ok(`${at}: ${id} is there ${n ?? "not at all"}${n ? " times" : ""}`, qty(at, id) === n, qty(at, id));
is("cartridge-slider 9mm-luger insert knob", "runner", 4);       // small drawers: two runners each
is("cartridge-slider 308-win insert knob", "runner", 2);         // one tall drawer
is("cartridge-slider 9mm-luger insert knob", "hole-deck", 2);
is("cartridge-slider 9mm-luger insert knob", "frame", 1);
is("cartridge-slider 9mm-luger foam pull", "foam-pad", 2);
is("cartridge-slider 9mm-luger foam pull", "knob", undefined);
is("cartridge-slider 9mm-luger insert knob", "rubber-foot", 6);      // under one base: four, and one under each of its feet
is("cartridge-inserts 9mm-luger insert", "rail-columns", 2);
is("cartridge-inserts 9mm-luger foam", "foam-pad", 2);
is("pocket-can 9mm-luger insert", "base", 1);
is("pocket-can 9mm-luger insert", "lid", 1);
is("pocket-can 9mm-luger insert", "inlay", 1);              // two halves, one file: counted and weighed once
is("pocket-can 9mm-luger insert", "ring", 1);
is("pocket-can 9mm-luger plain", "ring", undefined);       // its base is another file, under the same id
for (const [at, { list, c, ids }] of lists) if (at.startsWith("pocket-can")) {
  ok(`${at}: all of it is PETG`, list.every(r => r.mat === "petg"));
  ok(`${at}: the base is the main model`, ids.get("base")?.file === c.files[at.endsWith("plain") ? "plain" : "insert"]);
  ok(`${at}: only the lock's two test pieces are printed once`, String(list.filter(r => r.once).map(r => r.id)) === "test-lock-base,test-lock-lid");
}
is("cartridge-sorter 9mm-luger insert", "blade", 5);
is("cartridge-sorter 9mm-luger insert", "hood", undefined);
is("cartridge-sorter 9mm-luger motor", "knob", undefined);
for (const [at, { c, ids }] of lists) if (at.startsWith("cartridge-inserts")) {
  const tray = ids.get("tray") || {}, est = c.print_estimate["nozzle_0.4"];
  ok(`${at}: the tray is the main model, and weighs and takes what its estimate says`, tray.file === c.files.insert && tray.g === est.filament_g && tray.time === est.time);
  ok(`${at}: so do the rail columns`, ids.get("rail-columns")?.g === est.parts["rail-columns"].filament_g);
}
console.log(fails ? `${fails} failed` : `ok: ${lists.size} lists of parts`);
process.exit(fails ? 1 : 0);
