"use strict";
// The Print section's reader of a product's config.json, and the only script of print/ that knows how one is written: what has to be printed for a product as it was chosen, what to buy, and how it goes together, by category.
// It needs viewer/config.js. cfg: the config as it is in the file; path: the product's folder from the root of the site ("products/<id>/"); choice: {product, caliber, variant, front}: without one of the last three, or with a variant or a front that there isn't, the usual one; a caliber that there isn't is an error (choices() says what there is).
// Field by field it takes what a part says about itself (id, name, group, qty, file, material, color), and else what the config has said so far (products/README.md).
//
// Piece: {key, id, name, group, qty, file, material, color, profile: {walls, infill, top, bottom}, brim, change, once, order, figures: {"0.4": {g, t}, "0.6": {g, t}}, mesh: {archive, index}, halves, note}
//   key     the same for what is one and the same print, whichever caliber or product asks for it: its file, material, colour, profile and brim. A test's has "test" at its end: it is printed first, and once
//   qty     for one frame, tray or machine; of a test ("once") for the whole order; of what goes with a wall for all of the wall. 0: only by hand
//   file    the STL's path from the root; the archive's for the trays, whose print files name no STL
//   profile a 0.4 mm nozzle's; null when the print file sets none. change: the height of its filament change, mm, or null. order: its plate's place in the product's own list
//   figures the slicer's for one of it, t in minutes; null where there are none. Today every row of a config is for one piece; nothing is shared out
//   mesh    the 3MF that holds it, and its place among that file's objects; null for a part that is on no plate
//   halves  the two halves of a piece that is too long for a small bed, as pieces, qty for one whole; or null
const Parts = (() => {
  // ------------------------------------------------------------------ the categories, until the configs have them
  // By product: [category, the parts in it by their names], the first that fits, for a part without a "group" of its own. lit: where a step goes that only points at what is there: setting and using it.
  // Goes when the configs have groups. A product that isn't here is one category, named by its unit
  const STAND_IN = {
    "cartridge-inserts": { groups: [["Trays", /^(tray|foam pad)/i], ["Supports", /./]] },
    "cartridge-slider": { groups: [["Carrying", /^handle/i], ["Frames", /^(frame|divider|base|foot|clip|cord in the divider)/i], ["Wall", /^(cover|wall tie|pin)$/i], ["Drawers", /./]] },
    "cartridge-sorter": { groups: [["Base and wheel", /^(base|post|wheel|cap$|transfer gear)/i], ["Blades", /blade|^thumb wheel/i], ["Chute", /^(chute|landing|sweeper)/i], ["Deck and cup", /^(deck|cup|bar|clip|drive gear)/i], ["Drive", /^(crank|knob|motor|hood)/i], ["Boxes", /^box/i]], lit: "First pour" },
  };
  const TESTS = "Test pieces", CARRYING = "Carrying", MATS = { petg: "PETG", tpu: "TPU" };

  // ------------------------------------------------------------------ small things
  const minutes = t => { const m = /^(\d+)h(\d+)$/.exec(t || ""); return m ? +m[1] * 60 + +m[2] : null; };
  const sentence = t => t && t[0].toUpperCase() + t.slice(1) + (/[.!?]$/.test(t) ? "" : "."), firstOf = t => (/^.*?[.!?](?= [A-Z]|$)/.exec(t) || [t])[0];
  const slug = name => name.toLowerCase().replace(/[^a-z0-9]+/g, "-"), baseName = f => f.split("/").pop().replace(/\.\w+$/, ""), short = name => name.replace(/, .*/, "");
  function fromRoot(path, file) { const out = []; for (const s of (path + file).split("/")) if (s === "..") out.pop(); else if (s !== ".") out.push(s); return out.join("/"); }
  const versionOf = cfg => Object.values(cfg.versions)[0], rawOf = v => v.calibers || v.items || [];      // the first version is the one that counts, as in the viewer
  // A caption as a title and the rest: "…and it drops into the sill's hole; the click arm's bump drops…" -> "It drops into the sill's hole", "The click arm's bump drops…". The viewer's steps are told by it too
  function told(t) {
    const s = t.replace(/^…\s*(and )?|^(first, )?once: /i, ""), head = (/^.{12,}?(?=[:;,(…]|\.(\s|$)|$)/.exec(s) || [s.replace(/\.$/, "")])[0], up = x => x && x[0].toUpperCase() + x.slice(1);
    const rest = s.slice(head.length).replace(/^[\s.:;,…]+|…$/g, "").replace(/^\(([^)]*)\)\.?$/, "$1").replace(/^\(([^)]*)\) /, "$1, ");
    return { title: up(head.trim()), say: rest && up(rest) + (/[.!?]$/.test(rest) ? "" : ".") };
  }

  // ------------------------------------------------------------------ what is chosen
  function choices(cfg) {                              // {calibers: [{id, name, color}], variants: {key: name}, fronts: {key: name}, unit}; of each the first is the usual one
    const v = versionOf(cfg), names = { insert: "Standard", ...cfg.variants }, usual = cfg.default_variant;
    return { calibers: rawOf(v).map(c => { const { id, name, color } = expandCal(c, v.templates); return { id, name, color }; }), variants: usual in names ? { [usual]: names[usual], ...names } : names, fronts: { ...v.fronts }, unit: cfg.unit || "Tray" };
  }
  // The caliber whole, with only the rows of the chosen variant and front
  function chosen(cfg, path, { caliber, variant, front } = {}) {
    const v = versionOf(cfg), raw = rawOf(v), at = caliber === undefined ? raw[0] : raw.find(c => c.id === caliber); if (!at) throw new Error(`${path} has no ${caliber}`);
    const all = choices(cfg), own = (list, k) => Object.hasOwn(list, k) ? k : Object.keys(list)[0]; variant = own(all.variants, variant); front = own(all.fronts, front);
    const c = expandCal(at, v.templates, variant), mine = r => (!r.variants || r.variants.includes(variant)) && (!r.front || r.front === front), rows = k => (c[k] || []).filter(mine);
    const drawn = [...rows("parts"), ...(c.supports ? c.supports.items : [])], files = c.files || {};
    return { path, c, v, unit: all.unit, stand: STAND_IN[path.split("/").filter(Boolean).pop()] || {}, mine, drawn, parts: rows("parts"), rows: rows("print_parts"), plates: (c.print_files || []).map((f, order) => ({ ...f, order })).filter(mine),
      wall: v.accessories ? v.accessories.items : [], drawers: (c.drawers || [0]).length, main: files[variant] || files.insert || files.main };
  }
  const groupOf = (x, r) => typeof r.group === "string" ? r.group : r.once ? TESTS : ((x.stand.groups || []).find(([, names]) => names.test(r.name)) || [x.unit])[0];

  // ------------------------------------------------------------------ pieces
  // A print file's objects in their order: [{file}] where it names its parts, else [{name}]
  const spelled = on => on.flatMap(([name, n]) => Array(n).fill(name)), objectsOf = f => f.parts ? f.parts.map(file => ({ file })) : spelled(f.on || [[f.name.replace(/, two colours$/, ""), 1]]).map(name => ({ name }));
  const isOn = (o, r) => r.file ? o.file === r.file : o.name === r.name;
  function figure(r) { if (!r) return null; const g = r.g ?? r.filament_g ?? null, t = minutes(r.time); return g === null && t === null ? null : { g, t }; }
  // r: a row of print_parts or of the accessories, or the like of one made from a plate; n: how many
  function piece(x, r, n) {
    const holds = x.plates.filter(f => objectsOf(f).some(o => isOn(o, r))), f = holds.find(f => !f.once === !r.once) || holds[0] || { parts: [] }, archive = f.file && fromRoot(x.path, f.file);
    const index = objectsOf(f).findIndex(o => isOn(o, r)), name = f.on && spelled(f.on)[index];      // its name on the plate, which can be another than here: a test's knob is there a "Knob". Alone it has none
    const own = list => (list || []).find(o => !name || o[0] === name), but = own(f.but), brims = own(f.brims), set = but ? but.slice(1) : f.set;
    const looks = x.drawn.find(d => r.file ? d.file === r.file : short(d.name) === r.name) || {};
    const profile = set ? { walls: set[0], infill: set[1], top: set[2], bottom: set[3] } : null, file = r.file ? fromRoot(x.path, r.file) : archive, solid = r.file ? file : `${archive}#${r.name}`;
    const material = r.material || MATS[r.mat] || f.material || "PLA", color = r.color || looks.color || x.c.color, brim = r.brim ?? (brims ? brims[1] : 0);
    return { key: [solid, material, color, set ? set.join("/") : "", brim, ...(r.once ? ["test"] : [])].join("|"), id: r.id || looks.id || solid, name: r.name, group: groupOf(x, { ...r, group: r.group || looks.group }), qty: n, file, material, color, profile, brim,
      change: f.change || null, once: !!r.once, order: f.order ?? x.plates.length, figures: { "0.4": figure(r), "0.6": figure(r["nozzle_0.6"]) }, mesh: archive ? { archive, index } : null, halves: null, note: noteOf(f) };
  }
  // The plate's own words, the shortest that are whole, and its warning
  const noteOf = f => [f.short || sentence(f.say) || firstOf(sentence(f.note) || ""), f.warn].filter(Boolean).join(" ");
  function together(list) {                            // a left and a right one of the same file are one piece, twice
    const out = new Map(); for (const p of list) if (out.has(p.key)) out.get(p.key).qty += p.qty; else out.set(p.key, p);
    return [...out.values()];
  }
  // The trays list no parts, only plates with names on them: a row for each name, with the slicer's figures from where the trays have them ("print_estimate": the tray's own, its "parts" for the rest; the split's for the halves)
  const isHalf = name => / half$/i.test(name), halvesOn = (x, f) => !!x.c.split && !f.parts && objectsOf(f).every(o => isHalf(o.name));
  function estimate(x, name, nozzle) {
    const of = e => (e || {})["nozzle_" + nozzle] || {}; if (isHalf(name)) return of((x.c.split || {}).print_estimate)[(/(front|back) half$/i.exec(name) || [0, "half"])[1].toLowerCase()];
    const e = of(x.c.print_estimate), own = (e.parts || {})[slug(name)]; return own || (name === "Tray" ? { time: e.time, filament_g: e.filament_g } : undefined);
  }
  function plateRows(x, f) {
    const rows = new Map(), each = f.per === "drawer" && !f.once ? x.drawers : 1;
    for (const { file, name = (x.drawn.find(d => d.file === file) || f).name } of objectsOf(f)) {
      const row = rows.get(file || name) || { file, name, qty: 0, once: f.once, ...estimate(x, name, "0.4"), "nozzle_0.6": estimate(x, name, "0.6") }; row.qty += each; rows.set(file || name, row);
    }
    return [...rows.values()];
  }
  function piecesOf(x) {
    if (x.c.print_parts) return together(x.rows.filter(r => r.file).map(r => piece(x, r, (r.qty ?? r.quantity ?? 1) * (r.per === "drawer" && !r.once ? x.drawers : 1))));
    const made = f => plateRows(x, f).map(r => piece(x, r, r.qty)), list = together(x.plates.filter(f => !halvesOn(x, f)).flatMap(made)), halves = together(x.plates.filter(f => halvesOn(x, f)).flatMap(made));
    for (const p of list) { const own = halves.filter(h => h.name.replace(/( front| back)? half$/i, "") === p.name); if (own.length) p.halves = own; }
    return list;
  }
  const pieces = (cfg, path, choice) => piecesOf(chosen(cfg, path, choice));

  // ------------------------------------------------------------------ the wall
  // What so many frames take to stand as a wall, by the accessories' ids; wallFor() in viewer/planner.js has the same sums, and the reasons. Columns no higher than one is safe, as even as they get: each has a base with
  // two feet, a cover, a tie and its pin. Two clips go into every seam over each other, under each frame and under the cover, and one between two frames side by side
  function wallNeeds({ column }, frames) {
    const n = Math.ceil(frames / column), beside = n && frames - Math.ceil(frames / n);      // all but the fullest column's have one at their side
    return { ...Object.fromEntries(["base", "foot-left", "foot-right", "cover-plain", "tie", "pin"].map(id => [id, n])), clip: 2 * (frames + n) + beside };
  }
  const wallOf = (x, need) => together(x.wall.map(r => piece(x, r, need[r.id] || 0)));      // what no wall needs, the handle and its cover: 0
  function wall(cfg, path, frames) { const x = chosen(cfg, path); return x.wall.length ? wallOf(x, wallNeeds(x.v.accessories, frames)) : []; }

  // ------------------------------------------------------------------ putting it together
  // One layer of the trays' assembly, which no config tells: its steps' kinds in their order, each with its caption and, where it isn't the caption's first sentence, what the viewer's card shows of it: [{kind, told: [caption, short]}].
  // viewer/anim.js plays them and leaves out a kind of which there is nothing. k: the layer; parts: the names of what goes into the tray, one for each; split: the tray comes as halves (c.split); stacking: the version's
  function layerTold(c, { k = 0, parts = [], split = null, stacking: st = {} } = {}) {
    const steps = [], step = (kind, ...told) => steps.push({ kind, told });
    const how = st.pins_per_layer ? `: the ${st.supports_per_layer} carry it, located by ${st.pins_per_layer} pins Ø${st.pin_diameter}` : "";
    const above = k ? `Layer ${k + 1} stacks on top, ${c.layer_pitch} mm higher${how}. ` : "";
    const higher = above && (st.supports_per_layer ? `The ${st.supports_per_layer} carry it.` : `It stands ${c.layer_pitch} mm higher.`);
    if (split) {
      const joining = split.joining || [[0, 22, 0], [0, 0, 0]], aside = Math.abs(joining[0][0]), other = split.same_half ? "the same print, turned round" : "the back half", off = aside ? `, ${aside} mm out of line` : "";
      step("half", above + (above ? "First one half of the tray." : "Set down one half of the tray: its pins and pockets face up."), higher);
      step("other half", `The other half goes end to end with it: ${other}${off}.`, `It is ${other}${off}.`);
      joining.slice(1).forEach((_, i) => { if (i) step("join", "Slide them into line until the bump clicks: now nothing moves them sideways, apart, or up and down. Slide them back to separate them.");
        else step("join", `Push the halves together: ${aside ? `still ${aside} mm out of line, so each one's hook runs into the other's tunnel` : "until they meet"}.`, aside ? `They are still ${aside} mm out of line, so each one's hook runs into the other's tunnel.` : "They meet all along their edges."); });
    } else step("tray", (above || `Set down the first tray: ${st.pins_per_layer ? "the pins at its ends and the pocket in the middle face up" : c.name}.`).trim(), higher);
    const foam = parts.some(name => /foam/i.test(name)), hold = foam ? "foam holds" : "holes hold", sup = c.supports || {};
    step("part", foam ? "The foam pads drop into the recesses: they are a little smaller, so a worn one lifts out and a new one is cut." : `The ${[...new Set(parts.map(name => name.toLowerCase()))].join(" and ")} go${parts.length > 1 ? "" : "es"} in.`);
    step("rounds", `${c.holes ? c.holes.length : ""} rounds go in, case head down: they stand on the floor, and the ${hold} them upright.`, `They stand on the floor, case head down, and the ${hold} them upright.`);
    step("support", sup.caption || "The supports go in.");
    step("lid", sup.silica_g_per_layer ? "The lid closes the cassette: fill it with silica beads first, about 85 % full. The caliber stands on the lid." : "The lids go on.");
    return steps;
  }
  // The assembly's steps as the viewer plays them, one layer high: [{caption, warn, phase, uses: the parts it moves, brings in or lights up, {file, name}, lit: it does only the last}]
  function playedSteps(x) {
    const a = (x.c.animations || []).find(x.mine); if (a) return ownSteps(a, x.mine);
    const lid = i => i.flip || /lid/i.test(i.name), sup = x.c.supports ? x.c.supports.items : [], kinds = { tray: [{ file: x.main, name: "Tray" }], part: x.parts.flatMap(p => Array(p.with_drawer ? x.drawers : 1).fill({ name: "Part", ...p })), rounds: x.c.holes || [], support: sup.filter(i => !lid(i)), lid: sup.filter(lid) };
    return layerTold(x.c, { parts: kinds.part.map(p => p.name.replace(/, (front|back)$/, "")), stacking: x.v.stacking }).filter(s => kinds[s.kind].length).map(s => ({ caption: s.told[0], uses: s.kind === "rounds" ? [] : kinds[s.kind] }));
  }
  function ownSteps(a, mine) {                         // an animation of the config's (products/README.md)
    const all = a.items.filter(mine), is = (i, k) => i.id === k || [].concat(i.group || []).includes(k), items = all.flatMap(i => i.like ? all.filter(j => !j.like && i.like.some(k => is(j, k))).map(j => ({ ...j, id: i.id, group: i.group, alpha: i.alpha })) : i);
    const solid = items.map(i => i.arrow ? 0 : i.alpha ?? 1), seen = n => solid[n] > 0.05;
    return a.steps.filter(mine).map(s => {
      const before = [...solid], named = new Set(), moved = new Set(), lit = new Set();      // named: in the order the step names them
      for (const set of [].concat(s.set || {})) for (const [k, to] of Object.entries(set)) items.forEach((i, n) => {
        if (i.arrow || !is(i, k)) return; solid[n] = to.alpha ?? solid[n]; if (!seen(n)) return; named.add(n);
        if (["at", "move", "tilt", "lean", "free"].some(f => to[f] !== undefined)) moved.add(n); if (to.hl) lit.add(n);
      });
      const brought = n => seen(n) && solid[n] > before[n], uses = [...named].filter(n => moved.has(n) || lit.has(n) || brought(n));
      return { caption: s.caption, warn: s.warn, phase: s.phase, uses: uses.map(n => items[n]), lit: uses.length > 0 && !uses.some(n => moved.has(n) || brought(n)) };
    });
  }
  // The piece that a part of the assembly is. By its file; or by that file's name, which has a number for each of several alike (clip-2.stl is a clip.stl); or by its own ("Rail columns, front")
  function pieceOf(x, list, { file, name }) {
    const at = file && fromRoot(x.path, file), base = at && baseName(at), by = f => list.find(f);
    return at && (by(p => p.file === at) || by(p => baseName(p.file) === base) || by(p => baseName(p.file) === base.replace(/-\d+$/, ""))) || name && (by(p => p.name === name) || by(p => p.name === short(name)));
  }
  const most = names => { const n = new Map(); for (const k of names) n.set(k, (n.get(k) || 0) + 1); return [...n].reduce((a, b) => b[1] > a[1] ? b : a, [undefined, 0])[0]; };      // the first of those that are there as often
  // [{group, category, pieces, steps}] in the assembly's order. A step is in the category of most of what it is about; one about nothing that is printed stays where the one before it is
  function categories(x) {
    const list = [...piecesOf(x).filter(p => !p.once), ...wallOf(x, {})], out = [];
    const all = playedSteps(x).map(s => { const uses = s.uses.map(i => pieceOf(x, list, i)).filter(Boolean); return { s, uses, group: s.phase === "carry" ? CARRYING : s.lit && x.stand.lit || most(uses.map(p => p.group)) }; });
    let last = (all.find(a => a.group) || { group: x.unit }).group;      // the first ones, before anything printed is taken, are with what comes next
    all.forEach(({ s, uses, group = last }, at) => {
      last = group;
      let g = out.at(-1); if (!g || g.group !== group) out.push(g = { group, category: group + (out.some(o => o.group === group) ? ", continued" : ""), uses: new Set(), pieces: [], steps: [] });
      for (const p of uses) g.uses.add(p.key); g.steps.push({ ...told(s.caption), warn: s.warn || "", at });
    });
    for (const p of list) {                            // a piece is wanted where its group first takes it; one that no step names still has to be somewhere
      const own = out.filter(g => g.group === p.group); let g = own.find(g => g.uses.has(p.key)) || own[0]; if (!g) out.push(g = { group: p.group, category: p.group, uses: new Set(), pieces: [], steps: [] });
      g.pieces.push(p.key);
    }
    return out;
  }

  // ------------------------------------------------------------------ what to buy, for one frame, tray or machine
  function purchases(x) {                              // [{what, much, group}], group null for what the config gives none
    const pad = x.c.pad, foam = [...x.rows.filter(r => r.mat === "foam"), ...(pad ? [{ name: "Foam pad", qty: pad.count, area_cm2: pad.area_cm2 / pad.count, thickness: pad.thickness }] : [])], out = (x.c.buy || []).map(([what, much]) => ({ what, much, group: null }));
    for (const r of foam) {                            // "Seal cord (3 mm round, …)": what it is stands in brackets behind its name
      const n = (r.qty ?? r.quantity ?? 1) * (r.per === "drawer" && !r.once ? x.drawers : 1), [, what, more] = /^(.*?)(?: \((.*)\))?$/.exec(r.name), sheet = r.area_cm2;
      out.push({ what, much: [sheet ? `${n}, from ${Math.ceil(n * sheet)} cm² of closed-cell sheet, ${r.thickness} mm thick` : (n > 1 ? n + " × " : "") + r.length_mm + " mm", !sheet && more, r.once && "once for the whole order"].filter(Boolean).join(", "), group: r.once ? null : groupOf(x, r) });
    }
    const silica = x.c.silica_g || x.c.supports && x.c.supports.silica_g_per_layer, box = silica && piecesOf(x).find(p => /silica|cassette/i.test(p.name)); if (silica) out.push({ what: "Silica gel", much: `${silica} g of beads`, group: box ? box.group : null });      // with what it goes into
    return out;
  }
  const folder = choice => `products/${choice.product}/`;      // where every product is (products/README.md)
  function steps(cfg, choice) {
    const x = chosen(cfg, folder(choice), choice), list = categories(x), all = purchases(x);
    return list.map(({ group, category, pieces, steps }) => ({ category, buy: all.filter(b => b.group === group && list.find(g => g.group === group).category === category).map(b => [b.what, b.much]), pieces, steps }));
  }
  function buy(cfg, choice) { const x = chosen(cfg, folder(choice), choice), groups = categories(x).map(g => g.group); return purchases(x).filter(b => !groups.includes(b.group)).map(b => [b.what, b.much]); }      // what is in no category

  return { pieces, wall, steps, buy, choices, layerTold, told };
})();
if (typeof module !== "undefined") module.exports = Parts;
