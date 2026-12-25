"use strict";
// The print panel: all that a printing step of Build it needs, under the step's name in the side panel. The material and how much of it,
// the time, the file, and what to set in the slicer, drawn as a cut through the print, to scale for the nozzle chosen (printCut()).
// The settings are the files' own: tools/print_3mf.py writes them to config.json beside each file ("set", "but", "brims", "on", "yours", "change").
const WARMTH = { PLA: ["200–220", "60"], PETG: ["230–250", "70–85"], TPU: ["220–235", "40–60"] };      // °C, at the nozzle and on the bed
const CARE = { PETG: "Dry PETG strings less. Let the bed cool before you take the print off.", TPU: "Print TPU slowly, about 25 mm/s." };
const metres = (g, mat) => g / { PLA: 1.24, PETG: 1.27, TPU: 1.21 }[mat] / (Math.PI * 0.0875 ** 2) / 100;      // of 1.75 mm filament

// The corner of a print, cut open: its walls, solid layers and infill as lines of plastic seen from their ends, and the brim beside it. Heights are drawn twice as large
function printCut(walls, fill, top, below, brim) {
  const P = cfg.print.profiles[plan.nozzle], w = P.extrusion_width * 8, h = P.layer_height * 16, R = 106, bed = 112, n = Math.floor(103 / h), y0 = bed - n * h, inner = R - walls * w, gap = w * 100 / fill, X = 174;
  const wave = Array.from({ length: Math.ceil(inner / gap) + 1 }, (_, i) => { const x = inner - gap * (i + 0.45), s = i % 2 ? 1 : -1; let d = `M${x} ${bed}`; for (let y = bed; y > y0; y -= gap) d += `q${s * gap * 0.62} ${-gap / 4} 0 ${-gap / 2}q${-s * gap * 0.62} ${-gap / 4} 0 ${-gap / 2}`; return d; }).join("");
  const rows = [[`${top} layers on top`, inner - 12, y0 + top * h / 2], [plural(walls, "wall"), R - walls * w / 2, 40], [`${fill} % gyroid`, inner - 20, 64], [`${below} layers below`, inner - 12, bed - below * h / 2], [brim ? `${brim} mm brim` : "no brim", brim ? R + brim * 5 : 0, bed - h / 2]];
  return `<svg class="cut" viewBox="0 0 290 126" role="img" aria-label="${esc(rows.map(r => r[0]).join(", "))}"><defs><pattern id="bead" x="${R}" y="${bed}" width="${w}" height="${h}" patternUnits="userSpaceOnUse"><rect x=".3" y=".3" width="${w - 0.6}" height="${h - 0.6}" rx="${h / 2 - 0.4}"/></pattern>
    <linearGradient id="fade"><stop stop-color="#000"/><stop offset=".34" stop-color="#FFF"/></linearGradient><mask id="away"><path fill="url(#fade)" d="M0 0h${R}v126H0z"/></mask><clipPath id="room"><path d="M0 ${y0 + top * h}H${inner}V${bed - below * h}H0z"/></clipPath></defs>
    <g mask="url(#away)"><path fill="url(#bead)" d="M0 ${y0}H${R}V${bed}H${inner}V${y0 + top * h}H0zM0 ${bed - below * h}H${inner}V${bed}H0z"/><path clip-path="url(#room)" class="wave" stroke-width="${w * 0.7}" d="${wave}"/></g>
    ${brim ? `<path fill="url(#bead)" d="M${R} ${bed - h}h${Math.round(brim * 8 / w) * w}v${h}H${R}z"/>` : ""}<path class="bed" d="M0 ${bed + 1}H${X - 12}"/>
    ${rows.map(([text, x, y], i) => { const at = 16 + 24 * i; return `${x ? `<path class="lead" d="M${X - 6} ${at}H${X - 14}L${x} ${y}"/><circle cx="${x}" cy="${y}" r="2.2"/>` : ""}<text x="${X}" y="${at + 4.5}"${x ? "" : ' class="none"'}>${text}</text>`; }).join("")}</svg>`;
}
function printMore(S) {
  const c = cal, own = S.drawn ? [S.drawn] : S.parts, changed = own.some(f => changesTo(f)), k = changed && own.length === 1 ? grown(own[0]) : 1, n = S.loose ? 1 : boxesPlanned(c);
  const link = (f, label, cls = "") => `<a class="btn ${cls}" href="${esc(assetURL(f))}" download="${esc(f.split("/").pop())}">${icon("download")}${label}</a>`, short = f => f.name.replace(/^Fit test, /, "").replace(/-click test$/, " click").replace(/^./, x => x.toUpperCase());
  if (S.cut) { const foam = planParts(c, 1).find(r => r.area); return `<div class="print">${link(S.cut, "Download the cut sheet", "main")}${facts([["File", `${esc(S.cut.split("/").pop())}, on paper at 100 %`], ["Foam", foam && `${Math.ceil(foam.area * foam.qty)} cm² of closed-cell foam, ${foam.thickness} mm thick`], ["Pieces", plural(S.parts.length, "pad")], ["Tools", "a craft knife and a ruler; or a laser or drag-knife cutter"]], false)}</div>`; }
  const f = S.files[S.pick || 0] || S.files[0], { g, t } = S.files.length > 1 ? figuresOf(c, f) : S, mat = f.material, P = cfg.print.profiles[plan.nozzle], [walls0, ...rest] = f.set, first = plan.nozzle === "0.4", walls = first ? walls0 : P.perimeters;
  const brims = f.brims || [], brim = Math.max(0, ...brims.map(b => b[1])), on = f.on || [], many = on.reduce((a, p) => a + p[1], 0), weigh = g => g < 10 ? g.toFixed(1) + " g" : grams(g), times = n > 1 ? n + " × " : "", low = s => esc(s.replace(/^[A-Z](?=[a-z])/, x => x.toLowerCase()));
  const notes = [changed ? `You changed this part, and its 3MF doesn't have that: slice the STL with these settings.${printTurn(own[0]) ? " " + printTurn(own[0]) : ""}`
    : f.yours ? "PrusaSlicer reads the infill and the brim from the file; set the walls and the solid layers yourself. Another slicer opens the parts where they lie: set all of it."
    : `PrusaSlicer reads these settings from the file${!first && walls0 !== walls ? `, but for the walls: it says ${walls0}, for a 0.4 mm nozzle` : ""}. Another slicer opens the parts where they lie: set the rest by hand.`, `${CARE[mat] || ""} The heat is what ${mat} usually takes; your spool’s label goes first.`];
  return `<div class="print">${S.files.length > 1 ? `<select id="bs-file" data-seg aria-label="Test piece">${S.files.map((x, i) => `<option value="${i}"${x === f ? " selected" : ""}>${esc(short(x))}</option>`).join("")}</select>` : ""}
    <div class="needs"><b>${mat}</b>${t ? `<b>${times}${hm(t)}</b>` : ""}${g ? `<span>${changed ? "about " : ""}${times}${weigh(g * k)}, ${metres(g * k, mat).toFixed(1)} m${n > 1 ? " each" : ""}</span>` : ""}${t ? `<span>${changed ? "before your changes" : "to print"}</span>` : ""}</div>
    ${changed ? [...new Set(own)].filter(x => changesTo(x)).map(x => `<button class="btn main" data-stl="${esc(x)}">${icon("download")}Download the changed STL</button>`).join("") : `${link(f.file, "Download the 3MF", "main")}<small class="file">${esc(f.file.split("/").pop())}</small>`}
    ${nozzleMenu("bs-noz")}${printCut(walls, ...rest, brim)}
    ${facts([["Layers", `${P.layer_height} mm high`], ["Supports", "none"], ["Brim", brim && on.length > 1 && `only on ${brims.map(b => low(b[0])).join(" and ")}`], ...(f.but || []).map(([name, w, i, a, b]) => [esc(name), `${first ? w : P.perimeters} walls, ${i} %, ${a} layers on top, ${b} below`]),
      ["Second colour", f.change && `change the filament at ${f.change} mm; the file has the stop`], ["Heat", `${WARMTH[mat].map((w, i) => `${w}\u00a0°C ${["at the nozzle", "on the bed"][i]}`).join("<br>")}`], ["Bed", by(f.bed_mm, " mm or more")], ["How many", n > 1 && `print it ${n} times, for ${n * c.capacity} rounds`]], false)}
    ${many > 1 ? fold("On the plate", `<ul class="onplate">${on.map(([name, q]) => `<li><button class="pickrow" data-lit="${esc(name)}"><span class="qty">${q} ×</span><span>${esc(name)}</span></button></li>`).join("")}</ul>`, plural(many, "part")) : ""}
    ${notes.map(x => `<p class="note">${x}</p>`).join("")}</div>`;
}
$("steps").addEventListener("change", e => {
  const S = BD.steps[BD.at]; if (e.target.id === "bs-noz") { plan.nozzle = e.target.value; buildPlanned(); } else if (e.target.id === "bs-file" && S) { S.pick = +e.target.value; stepList(); }
});
// A part of the plate's list: it lights up on the bed; once more, and it doesn't
$("steps").addEventListener("click", e => {
  const b = e.target.closest("[data-lit]"), on = BD.on; if (!b || !on) return; const lit = b.getAttribute("aria-pressed") !== "true";
  for (const x of $("steps").querySelectorAll("[data-lit]")) press(x, lit && x === b); for (const it of on.items) it.glow = lit && it.name === b.dataset.lit ? 0.6 : 0; redraw();
});
