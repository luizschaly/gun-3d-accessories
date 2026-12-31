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
// A group has what it needs to do its job, not only what bears its name; what is in two is one piece of the list. The slider's Drawer: its front, either one, its card, its silica and the runners it slides on
const inGroup = (at, g) => (lists.get(at) || { list: [] }).list.filter(r => !r.once && r.groups.includes(g)).map(r => r.id), holds = (at, g, ids) => { const is = inGroup(at, g).sort().join(" "), want = [...ids].sort().join(" "); ok(`${at}: ${g} holds what it needs`, is === want, `${is || "nothing"}, not ${want}`); };
const FRONT_OF = { knob: ["front-knob", "knob", "knob-bar", "knob-roof", "knob-cam", "bolt-left", "bolt-right", "card-knob", "cord", "knob-cord"], pull: ["front-pull", "card-pull", "strip"] }, RUN = ["runner", "runner-stop", "runner-spring"], GEL = ["silica-cassette", "silica-cassette-lid"];
const each = (ids, g) => Object.fromEntries(ids.map(id => [id, g])), OWN = {      // the first of a piece's groups is its own: a list that names it once puts it there (the Print section does). Every piece that is in two is here
  "cartridge-slider": { ...each([...FRONT_OF.knob, ...FRONT_OF.pull], "front"), ...each(RUN, "runners"), ...each(GEL, "silica"), clip: "joining", "cover-plain": "frame" }, "cartridge-inserts": { "foam-pad": "foam" }, "pocket-can": {},
  "cartridge-sorter": { "drive-gear": "feed", landing: "chute", chute: "chute", door: "chute", ...each([3, 4, 5, 6, 7, 8, 9].map(n => `post-${n}`), "stand") } };
for (const [at] of lists) {
  const [product, , variant, front] = at.split(" "), foam = variant === "foam";
  if (product === "cartridge-slider") {
    holds(at, "drawer", ["tray", foam ? "foam-pad" : "hole-deck", ...FRONT_OF[front], ...GEL, ...RUN]); holds(at, "front", FRONT_OF[front]); holds(at, "runners", RUN); holds(at, "silica", GEL);
    holds(at, "joining", ["clip", "tie", "pin", "cover-plain"]); holds(at, "carrying", ["handle", "handle-lock", "cover-handle", "clip"]);      // the tie's pin goes down through the plain cover; the clips keep the handle's on the column
  }
  if (product === "cartridge-inserts") { holds(at, "tray", foam ? ["tray", "foam-pad"] : ["tray"]); if (foam) holds(at, "foam", ["foam-pad"]); }      // the pad keeps its rounds upright
  if (product === "cartridge-sorter") {
    const motor = variant === "motor"; holds(at, "blades", ["blade", "blade-fine", "thumb-wheel", "sweeper", "landing", ...[3, 4, 5, 6, 7, 8, 9].map(n => `post-${n}`)]);      // the posts give them their heights
    ok(`${at}: what turns has the gear that turns it`, ["feed", "wheel", motor ? "motor" : "crank"].every(g => inGroup(at, g).includes("drive-gear")), inGroup(at, "wheel").join(" "));
  }
  for (const r of lists.get(at).list) if (r.groups.length > 1) ok(`${at}: ${r.id}'s own group is the first`, r.groups[0] === OWN[product][r.id.replace(/^test-/, "")], String(r.groups));
  for (const g of new Set(lists.get(at).list.flatMap(r => r.groups))) ok(`${at}: ${g} is not the whole product`, inGroup(at, g).length < lists.get(at).list.filter(r => !r.once).length);
}
console.log(fails ? `${fails} failed` : `ok: ${lists.size} lists of parts`);
process.exit(fails ? 1 : 0);
