"use strict";
// The print planner.
// ------------------------------------------------------------------ print planner
// How many trays and supports a number of rounds needs, and what printing them takes, for the nozzle chosen. Times and
// filament are the slicer estimates in config.json: print_estimate (trays) or print_parts (boxes), each with a 0.4 mm and a
// 0.6 mm figure ("nozzle_0.6" beside a part's 0.4 mm time and grams); the nozzles are cfg.print.profiles. Prices stay in this browser.
const plan = { open: false, rounds: {}, nozzle: "0.4" };
const minutes = t => { const m = /^(\d+)h(\d+)$/.exec(t || ""); return m ? +m[1] * 60 + +m[2] : NaN; };
const hm = m => { m = Math.round(m); return `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, "0")}`; };
const g1 = g => g >= 100 ? Math.round(g).toLocaleString() : g.toFixed(1);
const terms = o => Object.entries(o).filter(([, v]) => v).map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join("");     // a <dl>'s lines, without the empty ones
const swatch = color => `<span class="swatch" style="background:${color}"></span>`;
const atNozzle = r => r["nozzle_" + plan.nozzle] || r;
const nozzleMenu = (id, text) => cfg.print && cfg.print.profiles ? `<select id="${id}" aria-label="Nozzle">${Object.entries(cfg.print.profiles).map(([k, p]) =>
  `<option value="${k}"${k === plan.nozzle ? " selected" : ""}>${text(k, p)}</option>`).join("")}</select>` : "";
function planParts(c, trays) {                        // [{name, mat, qty, g (each), t (minutes each), ...}]
  if (c.print_parts) {                                // another product: its parts per box, for the chosen variant ("once": not per box)
    const v = $("variant").value;
    return c.print_parts.filter(r => !r.variants || r.variants.includes(v)).map(r => ({ name: r.name, mat: r.mat || "tray", qty: r.once ? 1 : trays,
      g: r.mat === "foam" ? null : atNozzle(r).g, t: minutes(atNozzle(r).time), area: r.area_cm2, thickness: r.thickness, length: r.length_mm }));
  }
  const pe = c.print_estimate && c.print_estimate["nozzle_" + plan.nozzle], sup = c.supports, rows = [];
  const part = (name, mat, qty, e, g) => rows.push({ name, mat, qty, g: e ? e.filament_g : g, t: e ? minutes(e.time) : NaN });
  if (isOn("split", c)) {                             // split trays: halves instead of whole trays
    const sp = c.split, se = (sp.print_estimate && sp.print_estimate["nozzle_" + plan.nozzle]) || {};
    for (const [k, name] of sp.same_half ? [["half", "Tray half (2 per tray)"]] : [["front", "Tray front half"], ["back", "Tray back half"]])
      part(name, "tray", sp.same_half ? 2 * trays : trays, se[k], sp.mass_g[k]);
  } else part("Tray", "tray", trays, pe, c.mass_g.insert);
  const per = new Map();                              // support parts per layer, from the items drawn on each layer
  for (const it of sup ? sup.items : []) {
    const k = it.file.split("/").pop().replace(c.id + "_", "").replace(".stl", "");
    per.set(k, { name: it.name.replace(/, (front|back)$/, ""), n: per.has(k) ? per.get(k).n + 1 : 1 });
  }
  for (const [k, { name, n }] of per) part(name, "petg", n * trays, pe && pe.parts && pe.parts[k], (sup.mass_g_petg || {})[k]);
  if (c.pad) rows.push({ name: `Foam pad (cut, ${c.pad.thickness} mm sheet)`, mat: "foam", qty: c.pad.count * trays, g: null, t: NaN, area: c.pad.area_cm2 / c.pad.count, thickness: c.pad.thickness });
  return rows;
}
function planner() {
  const c = cal, el = $("planner"), cap = c.capacity, unit = cfg.unit || "Tray", all = unit + (unit === "Box" ? "es" : "s"), units = n => plural(n, unit.toLowerCase(), all.toLowerCase());
  const R = Math.max(1, Math.round(plan.rounds[c.id] || cap)), trays = Math.ceil(R / cap), last = R - (trays - 1) * cap, rows = planParts(c, trays), sup = c.supports;
  const total = (f, list = rows) => list.reduce((a, r) => a + r.qty * f(r), 0), grams = mat => total(r => r.g || 0, rows.filter(r => !mat || r.mat === mat));
  const printed = rows.filter(r => r.mat !== "foam"), time = total(r => r.t, printed), petg = rows.some(r => r.mat === "petg"), foam = rows.find(r => r.area), strip = rows.find(r => r.length);
  const cost = mat => { const p = parseFloat(stored("planner.price." + mat)); return p > 0 ? ` (cost ${(grams(mat) / 1000 * p).toFixed(2)})` : ""; };
  const stack = trays * c.layer_pitch + (sup ? sup.pin_height || 0 : c.stack_extra || 0), many = trays > 1, one = `, one ${unit.toLowerCase()}`;
  const num = (id, label, v, extra) => `<label for="${id}">${label}</label><input type="number" id="${id}" value="${esc(v)}" ${extra}>`;
  const price = (id, label, mat) => num(id, label + ", price / kg", stored("planner.price." + mat), 'min="0" step="any" inputmode="decimal" placeholder="optional"');
  const nozzle = (c.print_estimate || c.print_parts) && nozzleMenu("p-noz", (k, p) => `${k} mm, ${p.layer_height} mm layers`), source = c.print_estimate ? c.print_estimate.source : c.print_parts && (c.print_source || "slicer estimates");
  el.innerHTML = heading("Print planner · " + c.name, set.version, '<button id="planx" aria-label="Close the planner">✕</button>', c.color) + `
    <div class="in">${num("p-rounds", "Rounds to store", R, 'min="1" step="1" inputmode="numeric"')}
      ${nozzle ? `<label for="p-noz">Nozzle</label>` + nozzle : ""}
      ${price("p-ptray", c.print_parts ? "PLA" : "Tray filament", "tray")}${petg ? price("p-ppetg", "PETG", "petg") : ""}</div>
    <table><tr><th>Part</th><th>Qty</th><th>g each</th><th>g total</th><th>Time</th></tr>
    ${rows.map(r => `<tr><td>${esc(r.name)}${r.mat === "petg" || r.mat === "tpu" ? ` <small>${r.mat.toUpperCase()}</small>` : ""}</td><td>${r.qty}</td><td>${r.g != null ? g1(r.g) : "–"}</td><td>${r.g != null ? g1(r.qty * r.g) : "–"}</td><td>${isNaN(r.t) ? "–" : hm(r.qty * r.t)}</td></tr>`).join("")}
    <tr class="tot"><td>Total printed</td><td>${total(() => 1, printed)}</td><td></td><td>${g1(grams())}</td><td>${isNaN(time) ? "–" : hm(time)}</td></tr></table>
    <dl>${terms({
      [many || unit === "Tray" ? all : unit]: `${trays} × ${cap} rounds${last < cap ? `; the last one holds ${last}` : ""}${isOn("split", c) ? "; each in two halves for a 180 mm bed" : ""}`,
      "Sponge strip": strip && `${strip.qty} × ${strip.length} mm (${(strip.qty * strip.length / 1000).toFixed(2)} m) of self-adhesive closed-cell sponge strip (EPDM or silicone), plus waste`,
      Foam: foam && `${plural(foam.qty, "pad")}, ${(foam.area * foam.qty).toFixed(0)} cm² of ${foam.thickness} mm closed-cell foam sheet, plus waste`,
      "Side by side": c.row_pitch && `${(trays * c.row_pitch + (c.row_extra || 0)).toFixed(1)} mm wide${many ? ` for ${units(trays)} in a row` : one}`,
      Filament: `${g1(grams("tray"))} g ${c.print_parts ? "of PLA" : "for trays"}${cost("tray")}${petg ? ` · ${g1(grams("petg"))} g PETG${cost("petg")}` : ""}${grams("tpu") ? ` · ${grams("tpu").toFixed(1)} g TPU` : ""}`,
      "Silica gel": c.silica_g ? `${g1(trays * c.silica_g)} g to fill the cassette${many ? "s" : ""} (${c.silica_g} g per ${unit.toLowerCase()})`
        : sup && sup.silica_g_per_layer && `${g1(trays * sup.silica_g_per_layer)} g to fill the cassette${many ? "s" : ""} (${sup.silica_g_per_layer} g per layer)`,
      "Stack height": c.layer_pitch && (sup ? `${stack.toFixed(1)} mm with the pins on top; a box needs ${(stack + 0.2).toFixed(1)} mm inside` : `${stack.toFixed(1)} mm${many ? ` for ${units(trays)} stacked` : one}`),
      Colour: sup && sup.items.some(i => i.flip) && swatch(c.color) + "Lids in the caliber colour; centre lid lettering: filament change at Z 0.6 mm",
    })}</dl>
    <p class="fine">${source ? `Times and filament: ${esc(source)}. Total time is every part printed one after another; brims not included.`
      : "No slicer estimate for this version: grams are CAD masses (PLA 1.24, PETG 1.27 g/cm³)."}</p>`;
  el.hidden = mode !== "current";
  press($("planbtn"), true); $("planbtn").setAttribute("aria-expanded", "true"); $("hint").hidden = !el.hidden;
  $("planx").onclick = () => togglePlanner(false);
  const change = (id, f) => { if ($(id)) $(id).onchange = e => { f(e.target.value); planner(); }; };
  change("p-rounds", v => plan.rounds[c.id] = Math.max(1, Math.round(+v) || cap));
  change("p-noz", v => plan.nozzle = v);
  change("p-ptray", v => store("planner.price.tray", v));
  change("p-ppetg", v => store("planner.price.petg", v));
}
function togglePlanner(open = !plan.open) {
  plan.open = open;
  if (open) { planner(); if (phone() && document.querySelector("header").classList.contains("open")) $("menu").click(); }
  else { $("planner").hidden = true; press($("planbtn"), false); $("planbtn").setAttribute("aria-expanded", "false"); }
  $("hint").hidden = open;
  if (cal) saveCurrentHash();
  if (items.length) frameAll(true);
}
$("planbtn").onclick = () => togglePlanner();
