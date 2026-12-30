"use strict";
// The print planner: Build it's face for the rounds and the nozzle ("plan"), with all there is to buy and to print.
// How many trays and supports a number of rounds needs, and what printing them takes, for the nozzle chosen. Times and
// filament are the slicer estimates in config.json: print_estimate (trays) or print_parts (frames), each with a 0.4 mm and a
// 0.6 mm figure ("nozzle_0.6" beside a part's 0.4 mm time and grams); the nozzles are cfg.print.profiles. Prices stay in this browser.
const plan = { rounds: {}, nozzle: "0.4" };
const minutes = t => { const m = /^(\d+)h(\d+)$/.exec(t || ""); return m ? +m[1] * 60 + +m[2] : NaN; };
const hm = m => { m = Math.round(m); return m < 60 ? m + " min" : `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, "0")}`; };
const g1 = g => g >= 100 ? String(Math.round(g)).replace(/\B(?=(\d{3})+$)/g, ",") : g.toFixed(1);
const asMetres = mm => (mm / 1000).toFixed(2) + " m";
const swatch = color => `<span class="swatch" style="background:${color}"></span>`;
const atNozzle = r => r["nozzle_" + plan.nozzle] || r;
const nozzleMenu = id => cfg.print && cfg.print.profiles ? `<div class="field"><span>Nozzle</span><div><select id="${id}" data-seg aria-label="Nozzle">${Object.entries(cfg.print.profiles).map(([k, p]) =>
  `<option value="${k}"${k === plan.nozzle ? " selected" : ""} data-short="${k} mm">${k} mm, ${p.layer_height} mm layers</option>`).join("")}</select></div></div>` : "";
// The parts as a table, a row per [name, small print, quantity, grams, minutes], and its totals.
const partsTable = (rows, total) => `<table class="parts"><thead><tr><th>Part</th><th>Qty</th><th>Grams</th><th>Time</th></tr></thead><tbody>${rows.map(([name, more, qty, g, t]) =>
  `<tr><th scope="row">${esc(name)}${more ? `<small>${esc(more)}</small>` : ""}</th><td>${qty}</td><td>${g != null ? g1(g) : "–"}</td><td>${isNaN(t) ? "–" : hm(t)}</td></tr>`).join("")}</tbody>
  <tfoot><tr><th scope="row">Printed</th><td>${total[0]}</td><td>${g1(total[1])}</td><td>${isNaN(total[2]) ? "–" : hm(total[2])}</td></tr></tfoot></table>`;
// What so many rounds take: {units: trays or frames, drawers: in them, each: how many a drawer or a tray holds, last: how many are in the last one}. A frame needn't be full: 50 rounds of 9mm are one drawer
function planFor(c, rounds) {
  const n = drawersOf(c).length, each = c.capacity / n, drawers = c.capacity ? Math.max(1, Math.ceil(rounds / each)) : n;
  return { units: Math.ceil(drawers / n), drawers, each, last: rounds - (drawers - 1) * each };
}
// The wall that so many frames make: columns no higher than one is safe (config.json accessories "column"), as even as they get, the fuller first. {base, clip, …: how many, accessories by their ids; high: mm, with its base and cover; says: "2 columns, 3 high"}.
// A column stands on a base with two feet, has a cover, and is tied to the wall. Two clips go into every seam over each other, under each frame and under the cover, and one between two frames side by side; bases have no room for one
function wallFor(frames) {
  const { column, base_t, cover_t } = set.accessories, n = Math.ceil(frames / column), high = Array.from({ length: n }, (_, i) => Math.floor(frames / n) + (i < frames % n ? 1 : 0)), beside = high.slice(1).reduce((a, h) => a + h, 0);
  return { ...Object.fromEntries(["base", "foot-left", "foot-right", "cover-plain", "tie", "pin"].map(id => [id, n])), clip: 2 * (frames + n) + beside, high: base_t + high[0] * set.calibers[0].layer_pitch + cover_t, says: `${plural(n, "column")}, ${[...new Set(high)].join(" and ")} high` };
}
const wallNeeds = need => `${plural(need.base, "base")}, ${plural(need["cover-plain"], "cover")}, ${plural(need.tie, "wall tie")} and ${plural(need.clip, "clip")}`;
// Frames or trays, and drawers, for the rounds planned, and the wall they make
const planned = (c, rounds = plan.rounds[c.id] || c.capacity) => { const p = planFor(c, rounds); return { ...p, ...(set.accessories && wallFor(p.units)) }; };
function orderParts(c, need) {                        // planParts() for all that is planned, with what joins and holds the wall
  const rows = planParts(c, need.units, need.drawers); if (!set.accessories) return rows;
  for (const f of c.print_files) { const it = !f.once && extra(f), n = it && need[it.id]; if (n) for (const r of new Set(rowsOf(c, f))) rows.push({ name: r.name, mat: r.mat || "tray", qty: f.clips ? n : n * f.parts.filter(p => p === r.file).length, g: atNozzle(r).g, t: minutes(atNozzle(r).time) }); }
  return rows;
}
function planParts(c, units, drawers = units * drawersOf(c).length) {      // [{name, mat, once, qty, g (each), t (minutes each), ...}]
  if (c.print_parts) {                                // another product: its parts per frame or per drawer ("per"), for the chosen variant ("once": neither)
    const v = $("variant").value;
    const rows = c.print_parts.filter(r => !r.variants || r.variants.includes(v)).map(r => ({ name: r.name, mat: r.mat || "tray", once: r.once, qty: (r.once ? 1 : r.per === "drawer" ? drawers : units) * (r.qty || 1),
      g: r.mat === "foam" ? null : atNozzle(r).g, t: minutes(atNozzle(r).time), area: r.area_cm2, thickness: r.thickness, length: r.length_mm }));
    return rows.filter((r, i) => { const as = rows.findIndex(o => o.name === r.name && o.once === r.once && o.g === r.g && o.t === r.t); if (as < i && r.t) rows[as].qty += r.qty; return as === i || !r.t; });      // a left and a right one alike (the knob front's bolts) are one row
  }
  const pe = c.print_estimate && c.print_estimate["nozzle_" + plan.nozzle], sup = c.supports, rows = [];
  const part = (name, mat, qty, e, g) => rows.push({ name, mat, qty, g: e ? e.filament_g : g, t: e ? minutes(e.time) : NaN });
  if (isOn("split", c)) {                             // split trays: halves instead of whole trays
    const sp = c.split, se = (sp.print_estimate && sp.print_estimate["nozzle_" + plan.nozzle]) || {};
    for (const [k, name] of sp.same_half ? [["half", "Tray half (2 per tray)"]] : [["front", "Tray front half"], ["back", "Tray back half"]])
      part(name, "tray", sp.same_half ? 2 * units : units, se[k], sp.mass_g[k]);
  } else part("Tray", "tray", units, pe, c.mass_g.insert);
  const per = new Map();                              // support parts per layer, from the items drawn on each layer
  for (const it of sup ? sup.items : []) {
    const k = it.file.split("/").pop().replace(c.id + "_", "").replace(".stl", "");
    per.set(k, { name: it.name.replace(/, (front|back)$/, ""), n: per.has(k) ? per.get(k).n + 1 : 1 });
  }
  for (const [k, { name, n }] of per) part(name, "petg", n * units, pe && pe.parts && pe.parts[k], (sup.mass_g_petg || {})[k]);
  if (c.pad) rows.push({ name: `Foam pad (cut, ${c.pad.thickness} mm sheet)`, mat: "foam", qty: c.pad.count * units, g: null, t: NaN, area: c.pad.area_cm2 / c.pad.count, thickness: c.pad.thickness });
  return rows;
}
function planner() {
  const c = cal, el = $("planner"), cap = c.capacity, unit = cfg.unit || "Tray", all = unit + "s", named = n => plural(n, unit.toLowerCase(), all.toLowerCase());
  const R = Math.max(1, Math.round(plan.rounds[c.id] || cap)), need = planned(c, R), { units, drawers, each, last } = need, rows = orderParts(c, need), sup = c.supports, silica = c.silica_g / drawersOf(c).length;
  const total = (f, list = rows) => list.reduce((a, r) => a + r.qty * f(r), 0), grams = mat => total(r => r.g || 0, rows.filter(r => !mat || r.mat === mat));
  const printed = rows.filter(r => r.mat !== "foam"), time = total(r => r.t, printed), petg = rows.some(r => r.mat === "petg"), foam = rows.find(r => r.area);
  const cost = mat => { const p = parseFloat(stored("planner.price." + mat)); return p > 0 ? ` (cost ${(grams(mat) / 1000 * p).toFixed(2)})` : ""; };
  const stack = units * c.layer_pitch + (sup ? sup.pin_height || 0 : 0), many = units > 1, one = `, one ${unit.toLowerCase()}`;
  const price = (id, label, mat) => `<label class="input"><span>${label}</span><input type="number" id="${id}" value="${esc(stored("planner.price." + mat))}" min="0" step="any" inputmode="decimal" placeholder="per kg"></label>`;
  const nozzle = (c.print_estimate || c.print_parts) && nozzleMenu("p-noz"), source = c.print_estimate ? c.print_estimate.source : c.print_parts && (c.print_source || "slicer estimates");
  const brims = /with the brims/i.test(source);      // whether the figures have them in: the product's own words
  fill(el, `<div>${cap ? `<div class="field"><label for="p-rounds">Rounds to store</label>${stepper("p-rounds", "Rounds to store", R, each)}</div>` : ""}${nozzle || ""}</div>
    <h2 class="name">${esc(named(units))}</h2>${need.says ? `<p class="soft">${need.says}, with ${wallNeeds(need)}</p>` : ""}
    <h3>To get</h3><div>${facts(shopping(c), false)}</div><div class="chips"><button class="btn" id="p-copy" data-do="copy">Copy the list</button></div>
    <p class="note">Filament as the slicer counts it, ${brims ? "with the brims, without waste" : "without brims and waste"}.${cap ? " Sponge and foam: add some for the cuts." : ""}</p>
    <h3>To print</h3>${partsTable(rows.map(r => [r.name, [r.mat === "petg" ? "PETG" : "", r.g != null && r.qty > 1 ? g1(r.g) + " g each" : ""].filter(Boolean).join(", "), r.qty, r.g != null ? r.qty * r.g : null, r.qty * r.t]), [total(() => 1, printed), grams(), time])}
    <div>${facts([
      [c.drawers ? "Drawers" : many || unit === "Tray" ? all : unit, cap && `${drawers} × ${each} rounds${last < each ? `; the last one holds ${last}` : ""}${drawers < units * drawersOf(c).length ? "; one bay stays empty" : ""}${isOn("split", c) ? "; each in two halves for a 180 mm bed" : ""}`],
      ["Foam", foam && `${plural(foam.qty, "pad")}, ${(foam.area * foam.qty).toFixed(0)} cm² of ${foam.thickness} mm closed-cell foam sheet, plus waste`],
      ["Side by side", c.row_pitch && (need.says ? `${(need.base * c.row_pitch).toFixed(1)} mm wide and ${need.high.toFixed(1)} mm high, with its base and cover: ${need.says}` : `${(units * c.row_pitch).toFixed(1)} mm wide${many ? ` for ${named(units)} in a row` : one}`)],
      ["Filament", `${g1(grams("tray"))} g ${c.print_parts ? "of PLA" : "for trays"}${cost("tray")}${petg ? `<br>${g1(grams("petg"))} g of PETG${cost("petg")}` : ""}`],
      ["Silica gel", c.silica_g ? `${g1(drawers * silica)} g to fill the cassette${drawers > 1 ? "s" : ""} (${g1(silica)} g per drawer)`
        : sup && sup.silica_g_per_layer && `${g1(units * sup.silica_g_per_layer)} g to fill the cassette${many ? "s" : ""} (${sup.silica_g_per_layer} g per layer)`],
      ["Stack height", c.layer_pitch && !need.says && (sup ? `${stack.toFixed(1)} mm with the pins on top; a box needs ${(stack + 0.2).toFixed(1)} mm inside` : `${stack.toFixed(1)} mm${many ? ` for ${named(units)} stacked` : one}`)],
      ["Colour", sup && sup.items.some(i => i.flip) && swatch(c.color) + "Lids in the caliber colour; centre lid lettering: filament change at Z 0.6 mm"],
    ], false)}</div>
    <h3>Filament price</h3><div class="row">${price("p-ptray", c.print_parts ? "PLA" : "Trays", "tray")}${petg ? price("p-ppetg", "PETG", "petg") : ""}</div>
    <p class="note">${source ? `Times and filament: ${esc(source)}. Total time is every part printed one after another${brims ? "" : "; brims not included"}.`
      : "No slicer estimate for this version: grams are CAD masses (PLA 1.24, PETG 1.27 g/cm³)."} Prices stay in this browser.</p>`);
  const change = (id, f) => { if ($(id)) $(id).onchange = e => { f(e.target.value); if (c === cal) buildPlanned(); }; };      // typed, and gone to another product: kept for later
  $("p-copy").onclick = () => (navigator.clipboard ? navigator.clipboard.writeText([PRODUCT.name + (cap ? `, ${c.name}` : ""), ...shopping(c).map(r => r.join(": "))].join("\n")) : Promise.reject()).then(() => status("List copied", 1600), () => status("Couldn't copy it", 2500));
  change("p-rounds", v => plan.rounds[c.id] = Math.max(1, Math.round(+v) || cap));
  change("p-noz", v => plan.nozzle = v);
  change("p-ptray", v => store("planner.price.tray", v));
  change("p-ppetg", v => store("planner.price.petg", v));
}
