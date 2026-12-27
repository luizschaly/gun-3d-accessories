"use strict";
// A printing step of Build it: two faces of the card (card.js), "plate", its files and the pieces on them, and "piece", how to print the one pointed at: the time and
// how much filament, and what to set in the slicer, drawn as a cut through the print, to scale for the nozzle chosen (printCut()).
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
const gramsOf = g => g < 10 ? g.toFixed(1) + " g" : grams(g), changedIn = own => [...new Set(own.map(p => p.part))].filter(x => changesTo(x));
// What a print file's plate takes: {g, t: minutes, times: how often it is printed for the rounds planned}
const plateOf = (c, f) => ({ ...figuresOf(c, f), times: timesOf(f, planned(c)) });

// Its files, each with what to know and the pieces on its plate; and those that can be printed in place of one
const loadLink = (f, label, id = "", cls = "") => { const name = esc(f.split("/").pop()); return `<a class="btn ${cls}"${id && ` id="${id}"`} href="${esc(assetURL(f))}" download="${name}" title="${name}" aria-label="${label}, ${name}">${icon("download")}${label}</a>`; };
const loadPart = (f, id = "", cls = "") => { const name = esc(f.split("/").pop()); return `<button class="btn ${cls}"${id && ` id="${id}"`} data-stl="${esc(f)}" title="${name}, with your changes" aria-label="Download STL, ${name}, with your changes">${icon("download")}Download STL</button>`; };
const ofFile = (S, f) => S.pieces.filter(p => p.f === f), kindsOf = list => list.filter((p, i) => list.findIndex(q => alike(p, q)) === i), sizeOf = f => (/, (the [^(]*[^( ])/.exec(f.name) || ["", ""])[1];      // plates in place of each other are told apart by the end of their names
const pieceButton = (S, p) => `<button class="btn" id="bp${S.pieces.indexOf(p)}" data-piece="${S.pieces.indexOf(p)}">${p.n > 1 ? `<span class="soft">${p.n} ×</span>` : ""}${esc(p.name)}</button>`;
function plateFace() {
  const S = BD.steps[BD.at]; if (!S || !S.pieces) return;
  fill($("plate"), S.files.map(f => { const { g, t, times: all } = plateOf(S.c, f), own = ofFile(S, f), stl = changedIn(own), k = stl.length && own.length === 1 ? grown(own[0].part) : 1, times = S.once ? 1 : all;
    return `<section class="job"><h3>${esc(f.name)}</h3><p class="soft">${[f.material, t && (times > 1 ? times + " × " : "") + hm(t), g && (stl.length ? "about " : "") + gramsOf(g * k) + (times > 1 ? " each" : "")].filter(Boolean).join(", ")}</p>${f.say ? `<p>${esc(f.say)}</p>` : ""}
      <div class="chips">${kindsOf(own).map(p => pieceButton(S, p)).join("")}</div><div class="chips">${stl.length ? stl.map(x => loadPart(x)).join("") : loadLink(f.file, "Download 3MF")}</div></section>`; }).join("")
    + (S.instead || []).map(f => `<section class="job"><h3>Or ${esc(sizeOf(f))} instead</h3><div class="chips">${loadLink(f.file, "Download 3MF")}</div></section>`).join(""));
}

// ------------------------------------------------------------------ a piece
// p: the piece on the card; S: its step; pin: a click keeps it there; lit: what is lit with it on the bed (from a button, all alike); over: the piece the pointer is at now; near: those of the button it is on;
// shut: one that was put away with the pointer still on it, until that has left; e: where the pointer is on the stage; kept: a pinned one while a face over it is shown; wait: the moment until the card changes, by what (will), and the frame after it (sure); due: the frame in which the pointer is looked at; trail: where the pointer was a moment ago
const PIECE = { kept: null, p: null, S: null, pin: false, lit: [], over: null, near: [], shut: null, e: null, due: 0, wait: 0, sure: 0, will: null, trail: [] }, COMING = 120, LEAVING = 300;
const alike = (p, q) => p.f === q.f && p.name === q.name;
const bedPieces = () => mode === "build" && BD.want === null && BD.on && BD.on.S === BD.steps[BD.at] ? BD.on.items.filter(it => it.print) : [];      // none while another step, or another caliber's or variant's steps, are on their way
function pieceShow(p, { pin = false, lit = bedPieces().filter(it => alike(it.print, p)), from } = {}) {
  pieceWait(null); const was = { ...PIECE }; Object.assign(PIECE, { p, S: BD.steps[BD.at], pin, lit, shut: null }); if (pin) BD.run = false;      // someone reads: playing stops at this step's end
  if (was.p !== p) pieceFill();
  if (!Card.go("piece", { from, keep: pin, title: p.name })) Object.assign(PIECE, was);
  pieceLight();
}
const pieceHide = () => { if (PIECE.p) Card.back(true); };
const pieceLet = () => { pieceWait(null); if (PIECE.p && !PIECE.pin) Card.back(); };      // the pointer is done with it
function pieceGone(over) {                              // the card shows another face; over: one that has a way back to it
  if (!over) PIECE.kept = null; if (!PIECE.p) return; pieceWait(null); const { p, S, pin, lit } = PIECE; Object.assign(PIECE, { kept: over && pin ? { p, S, pin, lit } : null, p: null, S: null, pin: false, lit: [], shut: PIECE.over }); pieceLight();
}
function pieceBack() { if (!PIECE.p && PIECE.kept) { Object.assign(PIECE, PIECE.kept, { shut: null }); pieceFill(); pieceLight(); } }      // and again this one
// what: {key, ms, do}. The time over, a frame is waited for and the pointer looked at once more: a slow machine may not have told yet that it went on
function pieceWait(what) {
  if (what && PIECE.wait && PIECE.will.key === what.key) return; clearTimeout(PIECE.wait); cancelAnimationFrame(PIECE.sure); PIECE.wait = 0; PIECE.will = what; if (!what) return;
  PIECE.wait = setTimeout(() => { PIECE.sure = requestAnimationFrame(() => { if (PIECE.due) pieceLook(); if (PIECE.will !== what) return; PIECE.wait = 0; what.do(); }); }, what.ms);
}
// Whether the pointer goes towards the card: straight on from where it was a moment ago, it meets it, or passes close by (a hand moves in a curve)
function pieceTrail(e) { const now = performance.now(), t = PIECE.trail; t.push([e.clientX, e.clientY, now]); while (t.length > 2 && now - t[0][2] > 120) t.shift(); }
function cardAhead() {
  const t = PIECE.trail, [x, y] = t.at(-1) || [0, 0], [dx, dy] = t.length > 1 ? [x - t[0][0], y - t[0][1]] : [0, 0], r = $("card").getBoundingClientRect(); if (Math.hypot(dx, dy) < 3) return false;
  let from = 0, to = Infinity; for (const [p, d, a, b] of [[x, dx, r.left - 40, r.right + 40], [y, dy, r.top - 40, r.bottom + 40]]) { if (!d) { if (p < a || p > b) return false; continue; } from = Math.max(from, Math.min((a - p) / d, (b - p) / d)); to = Math.min(to, Math.max((a - p) / d, (b - p) / d)); }
  return from <= to;
}
function pieceLight() { if (!BD.on) return; for (const it of BD.on.items) if (it.print) it.glow = PIECE.lit.includes(it) || PIECE.near.includes(it) || PIECE.pin && PIECE.over === it ? 0.6 : 0; redraw(); }
function pieceFill() {
  const { p: { f, name, n, part, row }, S } = PIECE, plate = plateOf(S.c, f), alone = n === 1 && ofFile(S, f).length === 1, { g, t } = row || plate, changed = changesTo(part) > 0, k = changed && (row || alone) ? grown(part) : 1;
  const mat = f.material, P = cfg.print.profiles[plan.nozzle], first = plan.nozzle === "0.4", but = (f.but || []).find(b => b[0] === name), [walls0, ...rest] = but ? but.slice(1) : f.set, walls = first ? walls0 : P.perimeters, brim = ((f.brims || []).find(b => b[0] === name) || [0, 0])[1];
  const must = changed ? "You changed this part, and its 3MF doesn't have that: slice the STL with these settings." : f.yours ? "Set the walls and the solid layers yourself: the file has only the infill and the brim." : "";      // what goes wrong when it isn't read stands on the face itself
  const notes = [changed ? "" : f.yours ? "PrusaSlicer reads the infill and the brim from the file. Another slicer opens the parts where they lie: set all of it."
    : `PrusaSlicer reads these settings from the file${!first && walls0 !== walls ? `, but for the walls: it says ${walls0}, for a 0.4 mm nozzle` : ""}. Another slicer opens the parts where they lie: set the rest by hand.`, `${CARE[mat] || ""} The heat is what ${mat} usually takes; your spool’s label goes first.`].filter(Boolean);
  fill($("piece"), `<div class="figs">${t ? `<span><b>${hm(t)}</b> ${changed ? "before your changes" : !row && !alone ? "the whole plate" : n > 1 ? "each" : "to print"}</span>` : ""}${g ? `<span><b>${changed ? "about " : ""}${gramsOf(g * k)}</b> ${mat}</span>` : `<span><b>${mat}</b></span>`}</div>
    ${printCut(walls, ...rest, brim)}${must && `<p>${must}</p>`}
    ${facts([["Layers", `${P.layer_height} mm high`], ["Supports", "none"], ["Heat", `${WARMTH[mat][0]} °C, bed ${WARMTH[mat][1]} °C`], ["Bed", by(f.bed_mm, " mm or more")], ["Second colour", f.change && `change the filament at ${f.change} mm; the file has the stop`]], false)}
    <details class="fold" data-k="all"><summary><span>All settings</span>${icon("down")}</summary><div>${nozzleMenu("pc-noz")}
    ${facts([["How many", !S.once && plate.times > 1 ? `print it ${plate.times} times, for ${planned(cal).drawers * planned(cal).each} rounds` : ""], ["On a plate", n > 1 && `${n} on the plate`], ["Whole plate", row && !alone && plate.t && `${hm(plate.t)}, ${plate.g < 10 ? plate.g.toFixed(1) : Math.round(plate.g)} g`], ["Filament", g && `${metres(g * k, mat).toFixed(1)} m`]], false)}
    ${notes.map(x => `<p class="note">${x}</p>`).join("")}</div></details>`);
}

// ------------------------------------------------------------------ what opens it: the pointer on the stage, a button
// The pointer is at this item now (null: at none). Its piece has the card a moment later, so one that is only crossed doesn't; and keeps it a moment longer, also while the pointer is in the card. As long as
// the pointer goes towards the card, that moment doesn't begin (pieceOver): what lies on the way neither takes the card nor ends the look
function pieceAim(it) {
  const was = PIECE.over; PIECE.over = it; if (PIECE.shut !== it) PIECE.shut = null;
  if (PIECE.pin) { if (it !== was) pieceLight(); return; }
  if (it && it === PIECE.shut) return;
  if (it && PIECE.p === it.print) pieceWait(null); else if (it) pieceWait({ key: it, ms: COMING, do: () => { if (bedPieces().includes(it)) pieceShow(it.print, { lit: [it] }); } });
  else if (PIECE.p) pieceWait({ key: "leaving", ms: LEAVING, do: () => { if (!$("card").matches(":hover")) pieceLet(); } }); else pieceWait(null);
}
function pieceLook() { cancelAnimationFrame(PIECE.due); PIECE.due = 0; if (mode !== "build" || ptrs.size) return; const hit = bedPieces().length && pickPoint(PIECE.e), it = hit && hit.it.print ? hit.it : null; canvas.style.cursor = it ? "pointer" : ""; pieceAim(it); }
function pieceOver(e) {                                // the mouse goes over the stage: what is under it, once a frame
  PIECE.e = e; pieceTrail(e); if (PIECE.wait && PIECE.p && !PIECE.pin && cardAhead()) { const { will } = PIECE; pieceWait(null); pieceWait(will); }
  PIECE.due ||= requestAnimationFrame(pieceLook);
}
function pieceClick(e) {                               // a click or a tap: on a piece, the card stays with it; beside them, it goes
  const hit = bedPieces().length && pickPoint(e); if (hit && hit.it.print) pieceShow(hit.it.print, { pin: true, lit: [hit.it] }); else pieceHide();
}
canvas.addEventListener("pointerleave", () => { cancelAnimationFrame(PIECE.due); PIECE.due = 0; if (mode === "build") pieceAim(null); });
$("card").addEventListener("pointerleave", e => { if (e.pointerType === "mouse" && PIECE.p && !PIECE.pin) pieceAim(PIECE.over); });
$("piece").addEventListener("change", e => { if (e.target.id === "pc-noz") { plan.nozzle = e.target.value; buildPlanned(); } });
const litBy = e => { const b = e.target.closest("[data-piece]"), p = b && (BD.steps[BD.at]?.pieces || [])[b.dataset.piece]; return p ? bedPieces().filter(it => alike(it.print, p)) : []; }, lightUp = list => { if (list.length || PIECE.near.length) { PIECE.near = list; pieceLight(); } };      // a button lights its pieces up on the bed
for (const face of [$("blinks"), $("plate")]) {
  for (const type of ["pointerover", "focusin"]) face.addEventListener(type, e => lightUp(litBy(e)));
  for (const type of ["pointerleave", "focusout"]) face.addEventListener(type, () => lightUp([]));
  face.addEventListener("click", e => { const b = e.target.closest("[data-piece]"); lightUp([]); if (b) pieceShow(BD.steps[BD.at].pieces[b.dataset.piece], { pin: true, from: b }); else { const part = e.target.closest("[data-stl]"); if (part) saveSTL(part.dataset.stl); } });
}
