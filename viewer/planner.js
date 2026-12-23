"use strict";
// The print planner.
// ------------------------------------------------------------------ print planner
// How many trays and cassette parts a number of rounds needs, and what printing them takes, for the nozzle chosen. Times and
// filament are the slicer estimates in config.json: print_estimate (trays) or print_parts (boxes), each with a 0.4 mm and a
// 0.6 mm figure ("nozzle_0.6" beside a part's 0.4 mm time and grams); the nozzles are cfg.print.profiles. Prices stay in this browser.
const plan = { open: false, rounds: {}, nozzle: "0.4" };
const stored = k => { try { return localStorage.getItem(k) || ""; } catch { return ""; } };
const store = (k, v) => { try { localStorage.setItem(k, v); } catch {} };
const minutes = t => { const m = /^(\d+)h(\d+)$/.exec(t || ""); return m ? +m[1] * 60 + +m[2] : NaN; };
const hm = m => { m = Math.round(m); return `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, "0")}`; };
const g1 = g => g >= 100 ? Math.round(g).toLocaleString() : g.toFixed(1);
function planParts(c, trays, nozzle, split = false) {
  if (c.print_parts) {                                // another product: its parts per box, for the chosen variant ("once": not per box)
    const v = $("variant").value;
    return c.print_parts.filter(r => !r.variants || r.variants.includes(v))
      .map(r => ({ e: r["nozzle_" + nozzle] || r, r })).map(({ e, r }) => ({ name: r.name, mat: r.mat || "tray", qty: r.once ? 1 : trays,
        g: r.mat === "foam" ? null : e.g, t: minutes(e.time), area: r.area_cm2, thickness: r.thickness, length: r.length_mm }));
  }
  const pe = c.print_estimate && c.print_estimate["nozzle_" + nozzle], rows = [];
  if (split) {                                       // split trays: halves instead of whole trays
    const sp = c.split, se = sp.print_estimate && sp.print_estimate["nozzle_" + nozzle];
    const half = (k, name, qty) => rows.push({ name, mat: "tray", qty, g: se && se[k] ? se[k].filament_g : sp.mass_g[k], t: se && se[k] ? minutes(se[k].time) : NaN });
    if (sp.same_half) half("half", "Tray half (2 per tray)", 2 * trays);
    else { half("front", "Tray front half", trays); half("back", "Tray back half", trays); }
  } else
  rows.push({ name: "Tray", mat: "tray", qty: trays, g: pe ? pe.filament_g : c.mass_g.insert, t: pe ? minutes(pe.time) : NaN });
  if (c.files.post && c.post_sockets) rows.push({ name: "Stack post", mat: "tray", qty: c.post_sockets.length * Math.max(0, trays - 1), g: c.mass_g.post, t: NaN });
  const per = new Map();                              // cassette parts per layer, from the items drawn on each layer
  for (const it of (sup(c) && sup(c).items) || []) {
    const part = it.file.split("/").pop().replace(c.id + "_", "").replace(".stl", "");
    if (!per.has(part)) per.set(part, { name: it.name.replace(/, (front|back)$/, ""), n: 0 });
    per.get(part).n++;
  }
  for (const [part, { name, n }] of per) {
    const e = pe && pe.parts && pe.parts[part];
    rows.push({ name, mat: "petg", qty: n * trays, g: e ? e.filament_g : (sup(c).mass_g_petg || {})[part], t: e ? minutes(e.time) : NaN });
  }
  if (c.pad) rows.push({ name: `Foam pad (cut, ${c.pad.thickness} mm sheet)`, mat: "foam", qty: c.pad.count * trays, g: null, t: NaN });
  return rows.filter(r => r.qty);
}
function planner() {
  const c = cal, el = $("planner"), cap = c.capacity, est = !!c.print_estimate, unit = cfg.unit || "Tray", units = unit.toLowerCase() + (unit === "Box" ? "es" : "s");
  const R = Math.max(1, Math.round(plan.rounds[c.id] || cap)), trays = Math.ceil(R / cap), last = R - (trays - 1) * cap;
  const nozzles = (est || c.print_parts) && cfg.print && cfg.print.profiles, nozzle = nozzles ? plan.nozzle : null, split = splitOn(c), rows = planParts(c, trays, nozzle, split);
  const price = { tray: parseFloat(stored("planner.price.tray")), petg: parseFloat(stored("planner.price.petg")) };
  const sum = mat => rows.filter(r => !mat || r.mat === mat).reduce((a, r) => a + r.qty * (r.g || 0), 0);
  const printed = rows.filter(r => r.mat !== "foam"), time = printed.reduce((a, r) => a + r.qty * r.t, 0), cost = m => price[m] > 0 ? ` (cost ${(sum(m) / 1000 * price[m]).toFixed(2)})` : "";
  const petg = !!sup(c) || rows.some(r => r.mat === "petg");                 // slider: the sleeve, front and cassette in PETG
  const pin = sup(c) ? sup(c).pin_height || 0 : 0, stack = trays * c.layer_pitch + pin, foam = rows.find(r => r.mat === "foam" && r.area), strip = rows.find(r => r.length);
  const num = (id, label, v, extra = "") => `<label for="${id}">${label}</label><input type="number" id="${id}" value="${esc(v)}" ${extra}>`;
  el.innerHTML = `<h2><span style="color:${c.color}">Print planner · ${esc(c.name)} <small style="color:#5b636d;font-weight:400">v${esc(set.version)}</small></span><button id="planx" aria-label="Close the planner">✕</button></h2>
    <div class="in">${num("p-rounds", "Rounds to store", R, 'min="1" step="1" inputmode="numeric"')}
      ${nozzles ? `<label for="p-noz">Nozzle</label><select id="p-noz">${Object.keys(cfg.print.profiles).map(k => `<option value="${k}"${k === nozzle ? " selected" : ""}>${k} mm, ${cfg.print.profiles[k].layer_height} mm layers</option>`).join("")}</select>` : ""}
      ${num("p-ptray", `${c.print_parts ? "PLA" : "Tray filament"}, price / kg`, stored("planner.price.tray"), 'min="0" step="any" inputmode="decimal" placeholder="optional"')}
      ${petg ? num("p-ppetg", "PETG, price / kg", stored("planner.price.petg"), 'min="0" step="any" inputmode="decimal" placeholder="optional"') : ""}</div>
    <table><tr><th>Part</th><th>Qty</th><th>g each</th><th>g total</th><th>Time</th></tr>
    ${rows.map(r => `<tr><td>${esc(r.name)}${r.mat === "petg" || r.mat === "tpu" ? ` <small>${r.mat.toUpperCase()}</small>` : ""}</td><td>${r.qty}</td><td>${r.g != null ? g1(r.g) : "–"}</td><td>${r.g != null ? g1(r.qty * r.g) : "–"}</td><td>${isNaN(r.t) ? "–" : hm(r.qty * r.t)}</td></tr>`).join("")}
    <tr class="tot"><td>Total printed</td><td>${printed.reduce((a, r) => a + r.qty, 0)}</td><td></td><td>${g1(sum())}</td><td>${isNaN(time) ? "–" : hm(time)}</td></tr></table>
    <dl class="sum">
      <dt>${unit === "Tray" ? "Trays" : unit + (trays > 1 ? (unit === "Box" ? "es" : "s") : "")}</dt><dd>${trays} × ${cap} rounds${last < cap ? `; the last one holds ${last}` : ""}${split ? `; each in two halves for a 180 mm bed` : ""}</dd>
      ${strip ? `<dt>Sponge strip</dt><dd>${strip.qty} × ${strip.length} mm (${(strip.qty * strip.length / 1000).toFixed(2)} m) of self-adhesive closed-cell sponge strip (EPDM or silicone), plus waste</dd>` : ""}
      ${foam ? `<dt>Foam</dt><dd>${foam.qty} pad${foam.qty > 1 ? "s" : ""}, ${(foam.area * foam.qty).toFixed(0)} cm² of ${foam.thickness} mm closed-cell foam sheet, plus waste</dd>` : ""}
      ${c.row_pitch ? `<dt>Side by side</dt><dd>${(trays * c.row_pitch + (c.row_extra || 0)).toFixed(1)} mm wide${trays > 1 ? ` for ${trays} ${units} in a row` : ", one " + unit.toLowerCase()}</dd>` : ""}
      ${c.print_parts && c.layer_pitch ? `<dt>Stack height</dt><dd>${(trays * c.layer_pitch + (c.stack_extra || 0)).toFixed(1)} mm${trays > 1 ? ` for ${trays} ${units} stacked` : ", one " + unit.toLowerCase()}</dd>` : ""}
      ${c.pad && !c.print_parts ? `<dt>Foam</dt><dd>${c.pad.count * trays} pads, ${(c.pad.area_cm2 * trays).toFixed(0)} cm² of ${c.pad.thickness} mm closed-cell foam sheet, plus waste</dd>` : ""}
      <dt>Filament</dt><dd>${g1(sum("tray"))} g ${c.print_parts ? "of PLA" : "for trays"}${cost("tray")}${petg ? ` · ${g1(sum("petg"))} g PETG${cost("petg")}` : ""}${sum("tpu") ? ` · ${sum("tpu").toFixed(1)} g TPU` : ""}</dd>
      ${c.silica_g ? `<dt>Silica gel</dt><dd>${g1(trays * c.silica_g)} g to fill the cassette${trays > 1 ? "s" : ""} (${c.silica_g} g per ${unit.toLowerCase()})</dd>` : ""}
      ${sup(c) ? `${sup(c).silica_g_per_layer ? `<dt>Silica gel</dt><dd>${g1(trays * sup(c).silica_g_per_layer)} g to fill the cassette${c.supports ? "" : "s"} (${sup(c).silica_g_per_layer} g per layer)</dd>` : ""}
      <dt>Stack height</dt><dd>${stack.toFixed(1)} mm with the pins on top; a box needs ${(stack + 0.2).toFixed(1)} mm inside</dd>` : ""}
      ${est && sup(c) && sup(c).items.some(i => i.flip) ? `<dt>Colour</dt><dd><span class="swatch" style="background:${c.color}"></span>Lids in the caliber colour; centre lid lettering: filament change at Z 0.6 mm</dd>` : ""}
    </dl>
    <p class="fine">${c.print_parts ? `Times and filament: ${esc(c.print_source || "slicer estimates")}. Total time is every part printed one after another; brims not included.` : est ? `Times and filament: ${esc(c.print_estimate.source)}. Total time is every part printed one after another; brims not included.`
      : "No slicer estimate for this version: grams are CAD masses (PLA 1.24, PETG 1.27 g/cm³). Pick the newest version for print times."}</p>`;
  el.hidden = mode !== "current";
  $("planbtn").setAttribute("aria-pressed", "true"); $("planbtn").setAttribute("aria-expanded", "true"); $("hint").hidden = !el.hidden;
  $("planx").onclick = () => togglePlanner(false);
  $("p-rounds").onchange = e => { plan.rounds[c.id] = Math.max(1, Math.round(+e.target.value) || cap); planner(); };
  if (nozzles) $("p-noz").onchange = e => { plan.nozzle = e.target.value; planner(); };
  for (const [id, k] of [["p-ptray", "tray"], ["p-ppetg", "petg"]]) if ($(id)) $(id).onchange = e => { store("planner.price." + k, e.target.value); planner(); };
}
function togglePlanner(open = !plan.open) {
  plan.open = open;
  if (open) { planner(); if (phone() && document.querySelector("header").classList.contains("open")) $("menu").click(); }
  else { $("planner").hidden = true; $("planbtn").setAttribute("aria-pressed", "false"); $("planbtn").setAttribute("aria-expanded", "false"); }
  $("hint").hidden = open;
  if (cal) saveCurrentHash(cal, shown.b && $("ccmp").value);
  if (items.length) frameAll(true);
}
$("planbtn").onclick = () => togglePlanner();
