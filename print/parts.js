"use strict";
// The Print section's reader of a product's config.json, and the only script of print/ that knows how one is written: what has to be printed for a product as it was chosen, what to buy, and how it goes together, by category.
// It needs viewer/config.js. cfg: the config as it is in the file; path: the product's folder from the root of the site ("products/<id>/"); choice: {product, caliber, variant, front}: without one of the last three, or with a variant or a front that there isn't, the usual one; a caliber that there isn't is an error (choices() says what there is).
// What a part says of itself (products/README.md, "Parts": id, name, groups, qty, file, mat, color, bought, once) it reads as partsData() in viewer/config.js does: the two must say the same (tools/print_test.js real). A config that doesn't say all of that is read by what else it has.
//
// Piece: {key, id, name, group, qty, file, material, color, profile: {walls, infill, top, bottom}, brim, yours, change, once, order, figures: {"0.4": {g, t}, "0.6": {g, t}}, mesh: {archive, index}, halves, note}
//   key     the same for what is one and the same print, whichever caliber or product asks for it: its file, material, colour, profile and brim. A test's has "test" at its end: it is printed first, and once
//   qty     for one frame, tray or machine; of a test ("once") for the whole order; of what goes with a wall for all of the wall. 0: only by hand
//   file    the STL's path from the root; the archive's for what names no STL, as a tray
//   profile a 0.4 mm nozzle's; null when the print file sets none. yours: that file leaves the walls and solid layers to the slicer's own profile. change: the height of its filament change, mm, or null. order: its plate's place in the product's own list
//   figures the slicer's for one of it, t in minutes; null where there are none. Today every row of a config is for one piece; nothing is shared out
//   mesh    the 3MF that holds it, and its place among that file's objects; null for a part that is on no plate
//   halves  the two halves of a piece that is too long for a small bed, as pieces, qty for one whole; or null
const Parts = (() => {
  // ------------------------------------------------------------------ the categories of a product whose config has no "groups"
  // By product: [category, the parts in it by their names], the first that fits. lit: where the last steps go that only point at what is there: setting and using it.
  // It goes when all configs have groups: with those nothing of it is read. A product that isn't here is one category, named by its unit
  const STAND_IN = {
    "cartridge-inserts": { groups: [["Trays", /^(tray|foam pad)/i], ["Supports", /./]] },
    "cartridge-slider": { groups: [["Carrying", /^handle/i], ["Frames", /^(frame|divider|base|foot|clip|cord in the divider)/i], ["Wall", /^(cover|wall tie|pin)$/i], ["Drawers", /./]] },
    "cartridge-sorter": { groups: [["Base and wheel", /^(base|post|wheel|cap$|transfer gear)/i], ["Blades", /blade|^thumb wheel/i], ["Chute", /^(chute|landing|sweeper)/i], ["Deck and cup", /^(deck|cup|bar|clip|drive gear)/i], ["Drive", /^(crank|knob|motor|hood)/i], ["Boxes", /^box/i]], lit: "First pour" },
  };
  const TESTS = "Test pieces", CARRYING = "Carrying", ROUNDS = "Rounds", USING = "First use";      // the last two: for the steps that are about nothing of a product's groups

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
  // Whether a choice is one and the same thing for every caliber, as a machine that takes all of them: what is printed and bought, and how it goes together. A list then has one row of it, under the first caliber (listed()), and its words name none
  const SAME = new WeakMap();
  function anyCaliber(cfg, choice) {
    const all = rawOf(versionOf(cfg)), k = JSON.stringify([choice.product, choice.variant, choice.front]); if (all.length < 2) return false; if (!SAME.has(cfg)) SAME.set(cfg, new Map()); const known = SAME.get(cfg);
    if (!known.has(k)) { const of = c => { const it = { ...choice, caliber: c.id }; return JSON.stringify([pieces(cfg, folder(choice.product), it).map(p => [p.key, p.qty, p.figures]), steps(cfg, it), buy(cfg, it)]); }, one = of(all[0]); known.set(k, all.slice(1).every(c => of(c) === one)); }
    return known.get(k);
  }
  const listed = (cfg, choice) => anyCaliber(cfg, choice) ? { ...choice, caliber: rawOf(versionOf(cfg))[0].id } : choice;
  // The caliber whole, with only the rows of the chosen variant and front
  function chosen(cfg, path, { caliber, variant, front } = {}) {
    const v = versionOf(cfg), raw = rawOf(v), at = caliber === undefined ? raw[0] : raw.find(c => c.id === caliber); if (!at) throw new Error(`${path} has no ${caliber}`);
    const all = choices(cfg), own = (list, k) => Object.hasOwn(list, k) ? k : Object.keys(list)[0]; variant = own(all.variants, variant); front = own(all.fronts, front);
    const c = expandCal(at, v.templates, variant), mine = r => (!r.variants || r.variants.includes(variant)) && (!r.front || r.front === front), rows = k => (c[k] || []).filter(mine);
    const drawn = [...rows("parts"), ...(c.supports ? c.supports.items : [])], files = c.files || {}, groups = (cfg.groups || []).map(g => ({ ...g, name: g.name || g.id })), says = [c.print_parts, c.tray_parts].find(l => l && l.length) || null;
    const x = { path, c, v, unit: all.unit, groups, stand: !groups.length && STAND_IN[path.split("/").filter(Boolean).pop()] || {}, says, mine, drawn, parts: rows("parts"), plates: (c.print_files || []).map((f, order) => ({ ...f, order })).filter(mine), drawers: (c.drawers || [0]).length, main: files[variant] || files.insert || files.main };
    const named = r => r.name ? r : { ...r, name: nameOf(x, r) }; const row = says === c.print_parts ? r => r : r => bought(r) ? { ...sheetOf(c.pad), ...r } : { ...r, ...estimate(x, r, "0.4"), "nozzle_0.6": estimate(x, r, "0.6") };      // the trays have their figures and their pads' size in fields of their own
    return { ...x, rows: (says || []).filter(mine).map(named).map(row), wall: (v.accessories ? v.accessories.items : []).map(named) };
  }
  // The name of a part's group: of several, the first, so that it is counted once
  function groupOf(x, r) {
    const own = [].concat(r.groups || []).map(id => x.groups.find(g => g.id === id)).find(Boolean); if (own) return own.name;
    return r.once ? TESTS : ((x.stand.groups || []).find(([, names]) => names.test(r.name)) || [x.unit])[0];
  }

  // ------------------------------------------------------------------ pieces
  const keyOf = (solid, material, color, set, brim, once) => [solid, material, color, set, brim, ...(once ? ["test"] : [])].join("|");
  // A piece printed with another material or colour, under the key that it has then; its halves with it
  function rekey(p, { material = p.material, color = p.color }) { const k = p.key.split("|"); k[1] = material; k[2] = color; return { ...p, material, color, key: k.join("|"), halves: p.halves && p.halves.map(h => rekey(h, { material, color })) }; }
  const bought = r => !!r.bought || r.mat === "foam" || r.length_mm !== undefined || r.area_cm2 !== undefined, spelled = on => on.flatMap(([name, n]) => Array(n).fill(name));
  // A print file's objects in their order: [{file, name}], without a file where it names no parts, without a name where it has none for them. "on" counts the names in the order they come up: when there is one for each file, each file has its own,
  // however mixed they lie; two files of one name (a left and a right bolt) lie one after the other
  function objectsOf(f) {
    const parts = f.parts, on = f.on; if (!parts) return spelled(on || [[f.name.replace(/, two colours$/, ""), 1]]).map(name => ({ name })); if (!on) return parts.map(file => ({ file }));
    const files = [...new Set(parts)], own = files.length === on.length && files.every((file, i) => parts.filter(p => p === file).length === on[i][1]), names = own ? parts.map(p => on[files.indexOf(p)][0]) : spelled(on);
    return parts.map((file, i) => ({ file, name: names[i] }));
  }
  const isOn = (o, r) => r.file && o.file ? o.file === r.file : o.name === r.name;
  // The plate that a row's part is on: a test's the test's, if there are two
  const plateOf = (x, r) => { const holds = x.plates.filter(f => objectsOf(f).some(o => isOn(o, r))); return holds.find(f => !f.once === !r.once) || holds[0]; };
  const looksOf = (x, r) => x.drawn.filter(d => r.file ? d.file === r.file : d.name && short(d.name) === r.name);      // the parts of the assembly that it is: more than one where it stands in several places
  function nameOf(x, r) {                              // for a row without a name: the plate's, the assembled part's, the file's
    const f = r.file && plateOf(x, r), o = f && objectsOf(f).find(o => isOn(o, r)), d = r.file && looksOf(x, r).find(d => d.name);
    return o && o.name || d && short(d.name) || (r.file ? baseName(r.file) : bought(r) ? "Foam" : "Part");
  }
  const sheetOf = pad => pad ? { area_cm2: pad.area_cm2 / pad.count, thickness: pad.thickness } : {};      // one pad of it
  function figure(r) { if (!r) return null; const g = r.g ?? r.filament_g ?? null, t = minutes(r.time); return g === null && t === null ? null : { g, t }; }
  // r: a row of print_parts or of the accessories, or the like of one made from a plate (made); n: how many
  function piece(x, r, n) {
    const f = plateOf(x, r) || { parts: [] }, archive = f.file && fromRoot(x.path, f.file), objects = objectsOf(f), index = objects.findIndex(o => isOn(o, r)), looks = looksOf(x, r)[0] || {};
    // Its name on the plate, which can be another than here: a test's knob is there a "Knob". Alone it has none, and what the plate says is its
    const name = !f.on && objects.length < 2 ? null : (f.on || []).some(([name]) => name === r.name) ? r.name : (objects[index] || {}).name || r.name;
    const own = list => (list || []).find(o => name === null || o[0] === name), but = own(f.but), brims = own(f.brims), set = but ? but.slice(1) : f.set;
    const profile = set ? { walls: set[0], infill: set[1], top: set[2], bottom: set[3] } : null, file = r.file ? fromRoot(x.path, r.file) : archive, solid = r.file ? file : `${archive}#${r.name}`;
    const material = ((r.made ? looks.mat || f.material : r.mat) || "PLA").toUpperCase(), color = r.color || looks.color || x.c.color, brim = r.brim ?? (brims ? brims[1] : 0);
    return { key: keyOf(solid, material, color, (set ? set.join("/") : "") + (f.yours ? "/yours" : ""), brim, r.once), id: r.id || looks.id || solid, name: r.name, group: groupOf(x, { ...r, groups: r.groups || looks.groups }), qty: n, file, material, color, profile, brim,
      yours: !!f.yours, change: f.change || null, once: !!r.once, order: f.order ?? x.plates.length, figures: { "0.4": figure(r), "0.6": figure(r["nozzle_0.6"]) }, mesh: archive ? { archive, index } : null, halves: null, note: noteOf(f), beside: besideOf(x, f, objects) };
  }
  // What else is on that plate, by name: the plate's words may be of any of it
  const besideOf = (x, f, objects) => [...new Set(objects.map(o => (o.file && x.rows.find(r => r.file === o.file) || {}).name || o.name).filter(Boolean))];
  // The plate's own words, the shortest that are whole, and its warning
  const noteOf = f => [f.short || sentence(f.say) || firstOf(sentence(f.note) || ""), f.warn].filter(Boolean).join(" ");
  function together(list) {                            // a left and a right one of the same file are one piece, twice
    const out = new Map(); for (const p of list) if (out.has(p.key)) out.get(p.key).qty += p.qty; else out.set(p.key, p);
    return [...out.values()];
  }
  // A config without rows for its parts has only plates with names on them: a row for each name, with what the assembled part says of its file and quantity (summed over its places), and with the slicer's figures from where the trays have them ("print_estimate": the tray's own, its "parts" for the rest; the split's for the halves)
  const isHalf = name => / half$/i.test(name), halvesOn = (x, f) => !!x.c.split && !f.parts && objectsOf(f).every(o => isHalf(o.name));
  const isTray = ({ id, name }) => (id || slug(name)) === "tray";      // the caliber's main model, printed alone: its figures are the caliber's own, and its file is, where no list names it
  function estimate(x, { id, name }, nozzle) {
    const of = e => (e || {})["nozzle_" + nozzle] || {}; if (isHalf(name)) return of((x.c.split || {}).print_estimate)[(/(front|back) half$/i.exec(name) || [0, "half"])[1].toLowerCase()];
    const e = of(x.c.print_estimate), own = (e.parts || {})[id || slug(name)]; return own || (isTray({ id, name }) ? { time: e.time, filament_g: e.filament_g } : undefined);
  }
  function plateRows(x, f) {
    const rows = new Map(), each = f.per === "drawer" && !f.once ? x.drawers : 1;
    for (const { file, name = (x.drawn.find(d => d.file === file) || f).name } of objectsOf(f)) {
      const row = rows.get(file || name) || { file, name, qty: 0, once: f.once, made: true, ...estimate(x, { name }, "0.4"), "nozzle_0.6": estimate(x, { name }, "0.6") }; row.qty += each; rows.set(file || name, row);
    }
    for (const r of rows.values()) {
      const looks = looksOf(x, r), told = looks.filter(d => d.qty !== undefined); r.file ||= (looks[0] || {}).file || (isTray(r) ? x.main : undefined);
      if (told.length && !f.once) { r.qty = told.reduce((a, d) => a + d.qty * (d.per === "drawer" ? x.drawers : 1), 0); r.drawn = true; }      // drawn: the quantity is the drawn part's, for all its plates
    }
    return [...rows.values()];
  }
  function piecesOf(x) {
    const made = plates => { const counted = new Set(), first = r => !r.drawn || !counted.has(r.file || r.name) && counted.add(r.file || r.name); return together(plates.flatMap(f => plateRows(x, f).filter(first).map(r => piece(x, r, r.qty)))); };
    const list = x.says ? together(x.rows.filter(r => !bought(r)).map(r => piece(x, r, (r.qty ?? 1) * (r.per === "drawer" && !r.once ? x.drawers : 1)))) : made(x.plates.filter(f => !halvesOn(x, f))), halves = made(x.plates.filter(f => halvesOn(x, f)));
    for (const p of list) { const own = halves.filter(h => h.name.replace(/( front| back)? half$/i, "") === p.name); if (own.length) p.halves = own; }
    return list;
  }
  const pieces = (cfg, path, choice) => piecesOf(chosen(cfg, path, choice));
  // What each of these pieces is called among the others: [title], in their order; its name, and where several have one name, what tells them apart. of: {product, caliber, variant, front: [the names of those that ask for it]}, or nothing.
  // The first of these that is enough for all of one name (a test's is the front first: that is what its shape is of): the product, the caliber, the variant, the front, some of them together; what is different in their files' names ("small", "left"), with those if need be; a number
  const ABOUT = ["product", "caliber", "variant", "front"], WAYS = Array.from({ length: 15 }, (_, i) => ABOUT.filter((_, k) => i + 1 >> k & 1)).sort((a, b) => a.length - b.length || ABOUT.indexOf(a[0]) - ABOUT.indexOf(b[0]));
  const asWords = (k, [name]) => k === "caliber" ? name : k === "front" ? `for the ${name.toLowerCase()} front` : name[0].toLowerCase() + name.slice(1);
  function titles(list) {
    const out = list.map(p => p.name), all = new Map(); list.forEach((p, i) => all.set(p.name, [...all.get(p.name) || [], i]));
    for (const at of all.values()) {
      if (at.length < 2) continue;
      const of = i => list[i].of || {}, apart = way => at.every(i => at.every(j => i === j || way.some(k => !of(i)[k].some(n => of(j)[k].includes(n)))));      // no two of them are wanted for the same
      const clear = k => at.every(i => (of(i)[k] || []).length === 1), usable = ABOUT.filter(clear), way = (at.every(i => list[i].once) ? [["front"], ...WAYS] : WAYS).find(w => w.every(k => usable.includes(k)) && apart(w)), say = (i, w) => w.map(k => asWords(k, of(i)[k]));      // what is for two calibers can't be called by one
      const bits = at.map(i => baseName(list[i].file || "").split(/[-_]/)), own = bits.map(b => b.filter(w => !bits.every(o => o.includes(w))).join(" ")), unlike = l => new Set(l).size === l.length && l.every(Boolean);
      const differs = usable.filter(k => new Set(at.map(i => of(i)[k][0])).size > 1), more = at.map((i, n) => [...say(i, differs), own[n]].filter(Boolean).join(", "));
      const tells = way ? at.map(i => say(i, way).join(", ")) : unlike(own) ? own : unlike(more) ? more : at.map((_, n) => String(n + 1)); at.forEach((i, n) => { out[i] += ", " + tells[n]; });
    }
    return out;
  }
  // What goes with a frame apart from what goes with each of its drawers, without the tests: {drawers: how many the frame takes, frame: [Piece], drawer: [Piece], qty for one drawer}. For a wall built drawer by drawer
  function parted(cfg, path, choice) {
    const x = chosen(cfg, path, choice), one = per => piecesOf({ ...x, drawers: 1, rows: x.rows.filter(r => !r.once && (r.per === "drawer") === per) });
    return x.says && x.says === x.c.print_parts ? { drawers: x.drawers, frame: one(false), drawer: one(true) } : { drawers: x.drawers, frame: piecesOf(x).filter(p => !p.once), drawer: [] };
  }

  // ------------------------------------------------------------------ the wall
  // What so many frames take to stand as a wall, by the accessories' ids; the reasons are in the slider's README. Columns no higher than one is safe, as even as they get: each has a base with
  // two feet, a cover, a tie and its pin. Two clips go into every seam over each other, under each frame and under the cover, and one between two frames side by side
  function wallNeeds({ column }, frames) {
    const n = Math.ceil(frames / column), beside = n && frames - Math.ceil(frames / n);      // all but the fullest column's have one at their side
    return { ...Object.fromEntries(["base", "foot-left", "foot-right", "cover-plain", "tie", "pin"].map(id => [id, n])), clip: 2 * (frames + n) + beside };
  }
  const SPARE = ["cover-handle", "handle", "handle-lock"];      // no wall needs these: 0, unless they are asked for
  // How so many frames stand as that wall, in words and mm: "2 columns, 3 and 2 high: 216.0 mm wide and 289.0 mm high, with base and cover"; "" for a product without one
  function standing(cfg, path, frames) {
    const { c, v } = chosen(cfg, path), a = v.accessories; if (!a || !frames || !c.row_pitch) return "";
    const n = Math.ceil(frames / a.column), high = [Math.ceil(frames / n), Math.floor(frames / n)];
    return `${n} column${n > 1 ? "s" : ""}, ${[...new Set(high)].join(" and ")} high: ${(n * c.row_pitch).toFixed(1)} mm wide and ${(a.base_t + high[0] * c.layer_pitch + a.cover_t).toFixed(1)} mm high, with base and cover`;
  }
  // How high one of what stacks stands, for the box it goes into; "" for what doesn't
  function stackSays(cfg, choice) {
    const { c, unit, v } = chosen(cfg, folder(choice.product), choice), pin = (c.supports || {}).pin_height || 0, one = unit.toLowerCase(), high = c.size ? c.size[2] : c.layer_pitch + pin; if (!c.layer_pitch || v.accessories) return "";
    return `One ${one} is ${high.toFixed(1)} mm high${pin ? " with the pins on top" : ""}, and each one on it adds ${c.layer_pitch.toFixed(1)} mm. A box needs ${(high + 0.2).toFixed(1)} mm inside for one.`;
  }
  // need: how many of each, by the accessories' ids. One that these sums don't know says itself how many the wall takes ("qty"), or it is one: it is never left out unseen
  const takes = (r, need, known) => need[r.id] ?? (known.includes(r.id) || SPARE.includes(r.id) ? 0 : r.qty ?? 1), wallOf = (x, need, known) => together(x.wall.filter(r => !bought(r)).map(r => piece(x, r, takes(r, need, known))));
  function asked(x, frames) { const sums = wallNeeds(x.v.accessories, isObj(frames) ? 1 : frames); return [isObj(frames) ? frames : frames > 0 ? sums : Object.fromEntries(x.wall.map(r => [r.id, 0])), Object.keys(sums)]; }
  // frames: how many, or what a wall was counted to take, {id: n}, as the Playground does. No frames, no wall: 0 of everything
  function wall(cfg, path, frames) {
    const x = chosen(cfg, path); return x.wall.length ? wallOf(x, ...asked(x, frames)) : [];
  }

  const joints = cfg => ((versionOf(cfg).accessories || {}).items || []).map(i => i.id);      // the ids that a Playground's wall counts by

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
  // The assembly's steps as the viewer plays them, one layer high, the tray whole or, with split, in its halves: [{caption, warn, phase, uses: the parts it moves, brings in or lights up, {file, name, groups, rounds}, moves: those of them that it moves, or else brings in, lit: it does neither, there: what stands there before the first step}]
  function playedSteps(x, split) {
    const a = (x.c.animations || []).find(x.mine); if (a) return ownSteps(a, x.mine);
    const lid = i => i.flip || /lid/i.test(i.name), sup = x.c.supports ? x.c.supports.items : [], tray = [{ file: x.main, name: "Tray" }], kinds = { tray, half: tray, "other half": tray, join: tray, part: x.parts.flatMap(p => Array(p.with_drawer ? x.drawers : 1).fill({ name: "Part", ...p })), rounds: (x.c.holes || []).length ? [{ rounds: true }] : [], support: sup.filter(i => !lid(i)), lid: sup.filter(lid) };
    return layerTold(x.c, { parts: kinds.part.map(p => p.name.replace(/, (front|back)$/, "")), split: split && x.c.split, stacking: x.v.stacking }).filter(s => kinds[s.kind].length).map(s => ({ caption: s.told[0], uses: kinds[s.kind], moves: kinds[s.kind] }));
  }
  function ownSteps(a, mine) {                         // an animation of the config's (products/README.md)
    const all = a.items.filter(mine), is = (i, k) => i.id === k || [].concat(i.group || []).includes(k), items = all.flatMap(i => i.like ? all.filter(j => !j.like && i.like.some(k => is(j, k))).map(j => ({ ...j, id: i.id, group: i.group, alpha: i.alpha })) : i);
    const solid = items.map(i => i.arrow ? 0 : i.alpha ?? 1), seen = n => solid[n] > 0.05;
    const there = items.filter((_, n) => seen(n)); return a.steps.filter(mine).map(s => {
      const before = [...solid], named = new Set(), moved = new Set(), lit = new Set();      // named: in the order the step names them
      for (const set of [].concat(s.set || {})) for (const [k, to] of Object.entries(set)) items.forEach((i, n) => {
        if (i.arrow || !is(i, k)) return; solid[n] = to.alpha ?? solid[n]; if (!seen(n)) return; named.add(n);
        if (["at", "move", "tilt", "lean", "free"].some(f => to[f] !== undefined)) moved.add(n); if (to.hl) lit.add(n);
      });
      const brought = n => seen(n) && solid[n] > before[n], uses = [...named].filter(n => moved.has(n) || lit.has(n) || brought(n));
      const goes = uses.filter(n => moved.has(n)), moves = goes.length ? goes : uses.filter(brought); return { there, caption: s.caption, warn: s.warn, phase: s.phase, uses: uses.map(n => items[n]), moves: moves.map(n => items[n]), lit: uses.length > 0 && !moves.length };
    });
  }
  // The piece that a part of the assembly is. By its file; or by that file's name, which has a number for each of several alike (clip-2.stl is a clip.stl); or by its own ("Rail columns, front")
  function pieceOf(x, list, { file, name }) {
    const at = file && fromRoot(x.path, file), base = at && baseName(at), by = f => list.find(f);
    const stl = f => by(p => p.file !== (p.mesh || {}).archive && f(baseName(p.file)));
    return at && (by(p => p.file === at) || stl(b => b === base) || stl(b => b === base.replace(/-\d+$/, ""))) || name && (by(p => p.name === name) || by(p => p.name === short(name)));
  }
  const most = names => { const n = new Map(); for (const k of names) n.set(k, (n.get(k) || 0) + 1); return [...n].reduce((a, b) => b[1] > a[1] ? b : a, [undefined, 0])[0]; };      // the first of those that are there as often
  // The group of a part of the assembly: its own, or its row's or drawn part's (by its file, or without one by its name), or its piece's; undefined for what is in none, as rounds and screws
  function groupAt(x, list, i) {
    const same = r => r.groups && (i.file ? r.file === i.file : i.name && r.name === i.name), known = i.groups ? i : [...x.rows, ...x.wall, ...((x.v.accessories || {}).buy || []), ...x.drawn].find(same);
    return known ? groupOf(x, known) : (pieceOf(x, list, i) || {}).group;
  }
  // The group that a step belongs to: that of most of the pieces it moves, each kind counted once, however many of it go. What moves together with the product's main model goes as one with it. undefined: they are in none
  function groupOfStep(x, list, s) {
    const about = s.moves.length ? s.moves : s.uses, main = about.find(i => i.file && i.file === x.main), kinds = new Map(about.map(i => [i.file || i.name || i, i]));
    return main && groupAt(x, list, main) || most([...kinds.values()].map(i => groupAt(x, list, i)).filter(Boolean));
  }
  // [{group, category, pieces, steps}] in the assembly's order. The last steps that only point at what stands there are setting it and using it: with groups they are a category of their own, and so are rounds that go in by themselves. Another step about nothing that has a group stays where the one before it is
  function categories(x, split) {
    const list = [...piecesOf(x).filter(p => !p.once), ...wallOf(x, {}, [])], out = [], played = playedSteps(x, split), done = played.findLastIndex(s => !s.lit), using = x.groups.length ? USING : x.stand.lit;
    const all = played.map((s, at) => ({ s, uses: s.uses.map(i => pieceOf(x, list, i)).filter(Boolean), group: s.phase === "carry" ? CARRYING : s.lit && at > done && using || groupOfStep(x, list, s) || (x.groups.length && s.moves.some(i => i.rounds) ? ROUNDS : undefined) }));
    let last = (all.find(a => a.group) || { group: x.unit }).group;      // the first ones, before anything printed is taken, are with what comes next
    all.forEach(({ s, uses, group = last }, at) => {
      last = group;
      let g = out.at(-1); if (!g || g.group !== group) out.push(g = { group, category: group + (out.some(o => o.group === group) ? ", continued" : ""), uses: new Set(), pieces: [], steps: [] });
      for (const p of uses) g.uses.add(p.key); g.steps.push({ ...told(s.caption), warn: s.warn || "", at });
    });
    const place = group => x.groups.findIndex(g => g.name === group), there = new Set(((played[0] || {}).there || []).map(i => (pieceOf(x, list, i) || {}).key));
    // A piece is wanted where its group first takes it, and what stands there before the first step from the start. One that no step names still has to be somewhere: its group stands before the first that comes after it in the config's list, or at the end
    for (const p of list) {
      const own = out.filter(g => g.group === p.group), first = there.has(p.key); let g = !first && own.find(g => g.uses.has(p.key)) || own[0];
      if (!g) { const at = out.findIndex(o => first && o.steps.length || place(p.group) >= 0 && place(o.group) > place(p.group)); out.splice(at < 0 ? out.length : at, 0, g = { group: p.group, category: p.group, uses: new Set(), pieces: [], steps: [] }); }
      g.pieces.push(p.key);
    }
    return out;
  }

  // ------------------------------------------------------------------ what to buy, for one frame, tray or machine
  // [{what, much, n, unit, once, item, care, frame, group}]. care: what is wrong with another kind of it, where that is so. much: in words; n, unit: the same to add up, null where the config has only words; item: under what name it is bought, the same for all that comes from one roll, null for words; once: for the whole order; frame: true for what goes with a frame of several drawers, however many of them there are; group: null for what the config gives none.
  // with: the accessory it goes with (its id), or true for one of the wall that names none: wallBuy() counts those. cut: how a sheet is cut: {file: its drawing, from the root, say, warn}
  const exact = v => +v.toFixed(4), split = name => /^(.*?)(?: \((.*)\))?$/.exec(name).slice(1);
  // So many of a row that is bought. "Seal cord (3 mm round, …)": what it is stands in brackets behind its name. A sheet by its area, a cord by its length, anything else by the piece. rolls: the cords and strips of the same product that say what they are
  function good(r, n, rolls = []) {
    const [what, more] = split(r.name), sheet = r.area_cm2, long = r.length_mm, roll = long && (more ? [what, more] : rolls.find(([name]) => new RegExp(`\\b${name.split(" ").pop()}\\b`, "i").test(what)));
    const [much, sum, unit] = sheet ? [`${n}, from ${Math.ceil(n * sheet)} cm² of closed-cell sheet, ${r.thickness} mm thick`, n * sheet, "cm²"] : long ? [`${n > 1 ? n + " × " : ""}${long} mm`, n * long / 1000, "m"] : [String(n), n, "pc"];
    const item = sheet ? `Closed-cell foam sheet, ${r.thickness} mm thick` : (roll || [what, more]).filter(Boolean).join(", "), care = long && /^seal\b/i.test(item) ? `Take the soft, closed-cell ${/strip/i.test(item) ? "strip" : "cord"} only: a firm one keeps the front from closing.` : null;
    return { bill: { what, much: [much, !sheet && more, r.once && "once for the whole order"].filter(Boolean).join(", "), n: exact(sum), unit, once: !!r.once, item }, care };
  }
  function purchases(x) {
    const pad = x.c.pad, foam = [...x.rows.filter(bought), ...(pad && !x.says ? [{ name: "Foam pad", qty: pad.count, ...sheetOf(pad) }] : [])];
    const own = ((x.v.accessories || {}).buy || []), out = (x.c.buy || []).map(([what, much]) => { const a = own.find(b => much === `${b.n} ${b.what}`); return { what, much, n: null, unit: null, once: false, item: null, ...(a && { with: a.for || true }), group: null }; });
    const rolls = (x.says || []).filter(r => r.length_mm !== undefined).map(r => split(r.name)).filter(([, more]) => more);      // "Cord round the knob" is the seal cord too
    for (const r of foam) {
      const { bill, care } = good(r, (r.qty ?? 1) * (r.per === "drawer" && !r.once ? x.drawers : 1), rolls), drawing = r.area_cm2 && x.c.files && x.c.files.cut_sheet;
      out.push({ ...bill, ...(x.drawers > 1 && r.per !== "drawer" && !r.once && { frame: true }), ...(care && { care }), group: r.once ? null : groupOf(x, r),
        ...(drawing && { cut: { file: fromRoot(x.path, drawing), say: `Print the cut sheet at 100 %, lay it on ${r.thickness} mm closed-cell foam and cut along the red lines with a craft knife and a ruler, or a laser or drag-knife cutter. Start with its fit strip: it has five sizes of hole to try a round in.`, warn: "Never laser PVC foam." } }) });
    }
    const silica = x.c.silica_g || x.c.supports && x.c.supports.silica_g_per_layer, box = silica && piecesOf(x).find(p => /silica|cassette/i.test(p.name)); if (silica) out.push({ what: "Silica gel", much: `${silica} g of beads`, n: silica, unit: "g", once: false, item: "Silica gel, beads", group: box ? box.group : null });      // with what it goes into
    return out;
  }
  // What is bought for a wall: [{what, much, n, unit, once, item, care, key: the piece it goes with, or null, group: where it goes by itself}]. pieces: those of it that are printed, {id, key, qty}, by which most is counted. walls: [[frames, or {id: n}: what wall() is asked, how many such walls]]: by those
  // the rows that are bought themselves, and what the config ties to no accessory that there is: that is for a whole wall, once
  function wallBuy(cfg, pieces, walls = []) {
    const x = chosen(cfg, ""), whole = walls.reduce((a, [, times]) => a + times, 0), piecewise = (b, n, key) => { const what = sentence(b.what).replace(/\.$/, ""); return { what, much: String(n), n, unit: "pc", once: false, item: what, key }; };
    return [...((x.v.accessories || {}).buy || []).flatMap(b => x.wall.some(r => r.id === b.for) ? pieces.filter(p => p.id === b.for && p.qty > 0).map(p => piecewise(b, b.n * p.qty, p.key)) : whole ? [piecewise(b, b.n * whole, null)] : []),
      ...x.wall.filter(bought).flatMap(r => { const n = walls.reduce((a, [frames, times]) => a + times * takes(r, ...asked(x, frames)), 0), { bill, care } = good({ ...r, once: false }, n); return n ? [{ ...bill, ...(care && { care }), key: null, group: groupOf(x, r) }] : []; })];
  }
  // Of a design's words the sentences that say what is untested, assumed or to be careful of; what only describes it is in its README
  const CAREFUL = /untested|\bnot\b[^.]*\b(printed|tested|measured)\b|printed yet|simulation|assumption|calculat|provisional|\bcheck\b|\bnever\b|\bha(s|ve) to\b|^only\b/i;
  const careful = note => note.split(/(?<=[^.\s][.!?]) +(?=[A-Z\d.])/).filter(s => CAREFUL.test(s)).join(" ");
  // What a product says of itself as it was chosen: {unit, note: what is untested or to be careful of, source: whose estimates its figures are, brims: whether they have the brims in, stl: its ZIP among the releases, layers: {nozzle: a layer's height, mm}}
  function about(cfg, choice) {
    const { c, unit } = chosen(cfg, folder(choice.product), choice), source = c.print_source || (c.print_estimate || {}).source || "";
    return { unit, note: careful(c.note || ""), source: source.split(/[:;]/)[0].replace(/estimate\b/, "estimates"), brims: /with the brims/i.test(source), stl: c.stl || null, layers: Object.fromEntries(Object.entries((cfg.print || {}).profiles || {}).map(([k, p]) => [k, p.layer_height])) };
  }
  // The product's own print files for a choice, each a plate as the site laid it out: [{name, file, material, bed: [w, d] or null, once: a test's, say: how it prints, and what a test tells, figures: the slicer's for all that is on it, {"0.4": {g, t}, …}, null for what it has none for}, yours: whether it leaves the walls and solid layers to the reader, sets: the settings of what is on it, a 0.4 mm nozzle's, [{walls, infill, top, bottom}]}], the drawing for what is cut, and in words what another slicer has to be set to: {plates, cut, settings}
  function files(cfg, choice) {
    const x = chosen(cfg, folder(choice.product), choice), drawing = (x.c.files || {}).cut_sheet, all = [...piecesOf(x), ...wallOf(x, {}, [])].flatMap(p => [p, ...(p.halves || [])]);
    const sum = (f, nozzle) => objectsOf(f).reduce((a, o) => { const p = all.find(p => p.once === !!f.once && (o.file ? p.file === fromRoot(x.path, o.file) : p.name === o.name)), e = p && p.figures[nozzle]; return a && e && e.g !== null && e.t !== null ? { g: a.g + e.g, t: a.t + e.t } : null; }, { g: 0, t: 0 });
    return { plates: x.plates.map(f => ({ name: f.name, file: fromRoot(x.path, f.file), material: f.material, bed: f.bed_mm || null, once: !!f.once, say: [sentence(f.say || f.note), f.warn].filter(Boolean).join(" "), figures: { "0.4": sum(f, "0.4"), "0.6": sum(f, "0.6") }, yours: !!f.yours, sets: f.set ? [f.set, ...(f.but || []).map(b => b.slice(1))].map(([walls, infill, top, bottom]) => ({ walls, infill, top, bottom })) : [] })), cut: drawing ? fromRoot(x.path, drawing) : null, settings: (cfg.print || {}).settings || "" };
  }
  // The piece that is printed from this STL (its path as the config has it), a tray or its half too, and a part's copy in the assembly; undefined for one that isn't printed. For who slices the STL and not the site's file
  function pieceFrom(cfg, choice, file) {
    const x = chosen(cfg, folder(choice.product), choice), list = [...piecesOf(x), ...wallOf(x, {}, [])], is = f => f && fromRoot(x.path, f) === fromRoot(x.path, file), half = Object.entries((x.c.split || {}).files || {}).find(([, f]) => is(f));
    if (half) return list.flatMap(p => p.halves || []).find(h => half[0] === "half" ? isHalf(h.name) : new RegExp(`\\b${half[0]} half$`, "i").test(h.name)); return pieceOf(x, list.filter(p => !p.once), { file }) || pieceOf(x, list, { file }) || (is(x.main) ? pieceOf(x, list, { name: "Tray" }) : undefined);
  }
  const folder = product => `products/${product}/`;      // where every product is (products/README.md)
  const bill = list => list.map(({ group, ...b }) => b);
  // split: the tray is printed in its halves, and joined first. "pieces" has the whole one's key all the same: its halves are in its Piece
  function steps(cfg, choice, { split = false } = {}) {
    const x = chosen(cfg, folder(choice.product), choice), list = categories(x, split), all = purchases(x);
    return list.map(({ group, category, pieces, steps }) => ({ category, buy: bill(all.filter(b => b.group === group && list.find(g => g.group === group).category === category)), pieces, steps }));
  }
  function buy(cfg, choice) { const x = chosen(cfg, folder(choice.product), choice), groups = categories(x).map(g => g.group); return bill(purchases(x).filter(b => !groups.includes(b.group))); }      // what is in no category

  return { pieces, titles, parted, rekey, wall, wallBuy, standing, stackSays, joints, folder, steps, buy, about, files, pieceFrom, listed, anyCaliber, choices, layerTold, told };
})();
if (typeof module !== "undefined") module.exports = Parts;
