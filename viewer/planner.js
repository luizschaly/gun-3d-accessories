"use strict";
// What printing takes, for the nozzle chosen: the figures of a tray's or a frame's parts, and the words for times and weights that the whole viewer uses. How much of what an order needs is the printing list's (print/).
// Times and filament are the slicer estimates in config.json: print_estimate (trays) or print_parts (frames), each with a 0.4 mm and a
// 0.6 mm figure ("nozzle_0.6" beside a part's 0.4 mm time and grams); the nozzles are cfg.print.profiles.
const plan = { nozzle: "0.4" };
const minutes = t => { const m = /^(\d+)h(\d+)$/.exec(t || ""); return m ? +m[1] * 60 + +m[2] : NaN; };
const hm = m => { m = Math.round(m); return m < 60 ? m + " min" : `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, "0")}`; };
const g1 = g => g >= 100 ? String(Math.round(g)).replace(/\B(?=(\d{3})+$)/g, ",") : g.toFixed(1);
const swatch = color => `<span class="swatch" style="background:${color}"></span>`;
const atNozzle = r => r["nozzle_" + plan.nozzle] || r;
const nozzleMenu = id => cfg.print && cfg.print.profiles ? `<div class="field"><span>Nozzle</span><div><select id="${id}" data-seg aria-label="Nozzle">${Object.entries(cfg.print.profiles).map(([k, p]) =>
  `<option value="${k}"${k === plan.nozzle ? " selected" : ""} data-short="${k} mm">${k} mm, ${p.layer_height} mm layers</option>`).join("")}</select></div></div>` : "";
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
