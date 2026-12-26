"use strict";
// A printing step of Build it: its files and the pieces on them under the step's name in the side panel, and the print card of the piece pointed at: the material
// and how much of it, the time, and what to set in the slicer, drawn as a cut through the print, to scale for the nozzle chosen (printCut()).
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

// Under the open step in the side panel: each file in a line, and the pieces on its plate, which open their cards
function printMore(S) {
  const link = (f, label, cls = "", name = f.split("/").pop()) => `<a class="btn ${cls}" href="${esc(assetURL(f))}" download="${esc(name)}" title="${esc(name)}" aria-label="${label}, ${esc(name)}">${icon("download")}${label}</a>`;
  if (S.cut) { const foam = planParts(S.c, 1, S.times).find(r => r.area); return `<div class="print">${link(S.cut, "Download the cut sheet", "main")}${facts([["File", `${esc(S.cut.split("/").pop())}, on paper at 100 %`], ["Foam", foam && `${Math.ceil(foam.area * foam.qty)} cm² of closed-cell foam, ${foam.thickness} mm thick`], ["Pieces", plural(S.parts.length * (S.times || 1), "pad")], ["Tools", "a craft knife and a ruler; or a laser or drag-knife cutter"]], false)}</div>`; }
  const main = S.files.length > 1 ? "" : "main", size = f => S.instead ? `<small>${esc(sentence(/, (the [^(]*[^( ])/.exec(f.name)[1]))}</small>` : "";      // plates in place of each other are told apart by the end of their names
  return `<div class="print">${S.files.map(f => {
    const { g, t, times: all } = plateOf(S.c, f), times = S.once ? 1 : all, own = S.pieces.filter(p => p.f === f), stl = changedIn(own), k = stl.length && own.length === 1 ? grown(own[0].part) : 1, x = times > 1 ? times + " × " : "";
    return `<section class="job"><div><p><b>${f.material}</b>${t ? ` ${x}${hm(t)}` : ""}${g ? `<small>${stl.length ? "about " : ""}${gramsOf(g * k)}${x && " each"}</small>` : ""}${size(f)}</p>${stl.length ? `<span>${stl.map(x => `<button class="btn ${main}" data-stl="${esc(x)}" title="${esc(x.split("/").pop())}, with your changes" aria-label="Download STL, ${esc(x.split("/").pop())}, with your changes">${icon("download")}Download STL</button>`).join("")}</span>` : link(f.file, "Download 3MF", main)}</div>${S.files.length > 1 && f.say ? `<p class="soft">${esc(f.say)}</p>` : ""}
      <ul class="onplate">${own.map((p, i) => own.findIndex(q => q.name === p.name) < i ? "" : `<li><button class="pickrow" id="bp${S.pieces.indexOf(p)}" data-piece="${S.pieces.indexOf(p)}" aria-expanded="false" aria-controls="pcard">${p.n > 1 ? `<span class="qty">${p.n} ×</span> ` : ""}<span>${esc(p.name)}</span></button></li>`).join("")}</ul></section>`; }).join("")}${(S.instead || []).map(f => `<section class="job"><div><p><b>Or instead</b>${size(f)}</p>${link(f.file, "Download 3MF")}</div></section>`).join("")}
    <p class="note">${TOUCH ? "Tap" : "Point at"} a piece on the bed for how to print it.</p></div>`;
}

// ------------------------------------------------------------------ the print card
// How to print one piece. It opens beside the piece the pointer is at (cardPlace(); on a phone it lies at the bottom) and goes when the pointer has left both; a click on the piece keeps it.
// it: the item it is about; pin: a click keeps it; all: what is lit with it (from the list, all alike); over: what the pointer is at now; shut: a piece whose card Esc closed, until the
// pointer has left it; trail: where the pointer was in the last moments; e: the last of them, on the stage; at: where the card was put; quiet: the panel is being drawn again, which moves the focus
const CARD = { it: null, pin: false, all: [], over: [], shut: null, trail: [], e: null, due: 0, wait: 0, at: null, quiet: false }, CARD_WAIT = 250;
const bedPieces = () => mode === "build" && BD.want === null && BD.on && BD.on.S === BD.steps[BD.at] ? BD.on.items.filter(it => it.print) : [];      // none while another step, or another caliber's or variant's steps, are on their way
function cardShow(it, pin = false, all = [it]) {
  clearTimeout(CARD.wait); const el = $("pcard"), other = CARD.it !== it; Object.assign(CARD, { it, pin, all, wait: 0, shut: null }); if (pin) BD.run = false;      // someone reads: playing stops at this step's end
  el.hidden = false; el.classList.toggle("pinned", pin); if (other) { cardFill(); el.scrollTop = 0; } cardMarks(); cardLight(); cardPlace(); if (phone()) relayout();
}
function cardHide() {                                  // first it is gone, then the rest: what it was about may be gone already
  clearTimeout(CARD.wait); cancelAnimationFrame(CARD.due); const el = $("pcard"), was = CARD.it, inside = el.contains(document.activeElement); Object.assign(CARD, { it: null, pin: false, all: [], over: [], trail: [], shut: null, due: 0, wait: 0, at: null });
  if (!was) return; el.hidden = true; canvas.style.cursor = ""; cardLight(); cardMarks(); if (phone()) relayout();
  const back = inside && rowOf(was); if (back && back.offsetWidth) { CARD.quiet = true; back.focus({ preventScroll: true }); CARD.quiet = false; }      // the keyboard goes on from the list
}
function cardLight() { if (!BD.on) return; for (const it of BD.on.items) if (it.print) it.glow = CARD.all.includes(it) || CARD.pin && CARD.over.includes(it) ? 0.6 : 0; redraw(); }
const alike = (p, q) => p.f === q.f && p.name === q.name, pieceOf = b => (BD.steps[BD.at]?.pieces || [])[b.dataset.piece], rowOf = it => [...$("steps").querySelectorAll("[data-piece]")].find(b => pieceOf(b) && alike(pieceOf(b), it.print));      // the list may still be another step's
function cardMarks() { const row = CARD.it && rowOf(CARD.it); for (const b of $("steps").querySelectorAll("[data-piece]")) { b.setAttribute("aria-expanded", b === row && CARD.pin); b.classList.toggle("lit", b === row); } }
function cardFill() {
  const S = BD.on.S, { f, name, n, part, row } = CARD.it.print, plate = plateOf(S.c, f), alone = n === 1 && S.pieces.filter(p => p.f === f).length === 1, { g, t } = row || plate, changed = changesTo(part) > 0, k = changed && (row || alone) ? grown(part) : 1;
  const mat = f.material, P = cfg.print.profiles[plan.nozzle], first = plan.nozzle === "0.4", but = (f.but || []).find(b => b[0] === name), [walls0, ...rest] = but ? but.slice(1) : f.set, walls = first ? walls0 : P.perimeters, brim = ((f.brims || []).find(b => b[0] === name) || [0, 0])[1];
  const notes = [changed ? `You changed this part, and its 3MF doesn't have that: slice the STL with these settings.`
    : f.yours ? "PrusaSlicer reads the infill and the brim from the file; set the walls and the solid layers yourself. Another slicer opens the parts where they lie: set all of it."
    : `PrusaSlicer reads these settings from the file${!first && walls0 !== walls ? `, but for the walls: it says ${walls0}, for a 0.4 mm nozzle` : ""}. Another slicer opens the parts where they lie: set the rest by hand.`, `${CARE[mat] || ""} The heat is what ${mat} usually takes; your spool’s label goes first.`];
  fill($("pcard"), `<header><div><h3 id="pcname">${esc(name)}</h3>${n > 1 ? `<small>${n} on the plate</small>` : ""}</div><button class="btn icon bare" id="pcshut" title="Close (Esc)" aria-label="Close">${icon("close")}</button></header>
    <div class="needs"><b>${mat}</b>${t ? `<b>${hm(t)}</b>` : ""}${g ? `<span>${changed ? "about " : ""}${gramsOf(g * k)}, ${metres(g * k, mat).toFixed(1)}\u00a0m</span>` : ""}${t ? `<span>${changed ? "before your changes" : !row && !alone ? "the whole plate" : n > 1 ? "each" : "to print"}</span>` : ""}</div>
    ${row && !alone && plate.t ? `<p class="soft num">Whole plate: ${hm(plate.t)}, ${plate.g < 10 ? plate.g.toFixed(1) : Math.round(plate.g)} g</p>` : ""}
    ${nozzleMenu("pc-noz")}${printCut(walls, ...rest, brim)}
    ${facts([["Layers", `${P.layer_height} mm high`], ["Supports", "none"], ["Second colour", f.change && `change the filament at ${f.change} mm; the file has the stop`], ["Heat", WARMTH[mat].map((w, i) => `${w}\u00a0°C ${["at the nozzle", "on the bed"][i]}`).join("<br>")], ["Bed", by(f.bed_mm, " mm or more")], ["How many", !S.once && plate.times > 1 && `print it ${plate.times} times, for ${planned(cal).drawers * planned(cal).each} rounds`]], false)}
    ${notes.map(x => `<p class="note">${x}</p>`).join("")}`);
}
// Beside its piece, on the side with room, a little further off where that leaves the others in sight; where there is no room, where it covers least of it. Not under the pointer,
// nor over the tools and the cube: rather lower than that. It goes along when the view turns
function cardPlace() {
  const el = $("pcard"), it = CARD.it, F = freeArea(), [x, y, w, h] = F, was = CARD.at && CARD.at.it === it ? CARD.at : null; if (phone()) return;
  const key = [...F, cam.theta, cam.phi, cam.dist, ...cam.target, ...cam.free].join(), css = (name, v) => el.style.setProperty(name, Math.floor(v) + "px"), put = at => { CARD.at = { ...at, it, key }; css("--x", at.left); css("--y", at.top); css("--most", at.most); };
  if (was && was.key === key) { put({ ...was, top: Math.max(y, Math.min(was.top, y + h - el.offsetHeight)) }); return; }      // other figures: it stays where it was, or the switch would slip away from under the pointer
  css("--wide", w); css("--most", h); const W = el.offsetWidth, H = el.offsetHeight, within = (v, a, b) => Math.max(a, Math.min(b, v)), both = (a, b) => Math.max(0, Math.min(a[2], b[2]) - Math.max(a[0], b[0])) * Math.max(0, Math.min(a[3], b[3]) - Math.max(a[1], b[1]));      // how much two share, in square pixels
  const seen = it => { const [lo, hi] = boxOf(it), q = Array.from({ length: 8 }, (_, i) => toScreen(lo.map((v, a) => i >> a & 1 ? hi[a] : v))); return q.some(p => !p) ? [x, y, x + w, y + h] : [0, 1].map(a => Math.min(...q.map(p => p[a]))).concat([0, 1].map(a => Math.max(...q.map(p => p[a])))); };
  const box = seen(it), rest = bedPieces().filter(o => o !== it).map(seen), taken = ["rail", "cube", "scale", ...Object.keys(TOOLS)].map($).filter(e => e.offsetWidth).map(e => e.getBoundingClientRect()).map(r => [r.left - 8, r.top - 8, r.right + 8, r.bottom + 8]), e = CARD.e && [CARD.e.clientX - 12, CARD.e.clientY - 12, CARD.e.clientX + 12, CARD.e.clientY + 12];
  const mid = a => (box[a] + box[a + 2]) / 2, beside = [box[2] + 16, box[0] - 16 - W], xs = [...(mid(0) < x + w / 2 + 20 ? beside : beside.reverse()), x, x + w - W, ...taken.flatMap(r => [r[2], r[0] - W])], ys = [mid(1) - H / 2, y, y + h - H, ...taken.flatMap(r => [r[3], r[1] - H])].map(top => [within(top, y, y + h - H), h]).concat(taken.map(r => [r[3], y + h - r[3]]).filter(([top, most]) => top > y && most > 260));      // [top, how high it may be]
  let best = null;
  for (const px of xs) for (const [top, most] of ys) {
    const left = within(px, x, x + w - W), high = Math.min(H, most), me = [left, top, left + W, top + high], side = Math.sign(left + W / 2 - mid(0));
    const cost = both(me, box) + rest.reduce((a, r) => a + both(me, r), 0) / 16 + 8 * taken.reduce((a, r) => a + both(me, r), 0) + (e ? 4000 * both(me, e) : 0) + 120 * (H - high) + (was && was.side !== side ? 4000 : 0) + 2 * Math.max(0, left - box[2], box[0] - left - W) + Math.abs(top + high / 2 - mid(1)) / 2;
    if (!best || cost < best.cost - 0.5) best = { cost, left, top, most, side };
  }
  put(best);
}

// ------------------------------------------------------------------ what opens it: the pointer on the stage or on the list, the keyboard
// The pointer is at these now (none: at nothing). Another piece takes the card over at once, unless the pointer is on its way to the card: then, and beside every piece, the card waits for it a moment
function cardAim(list) {
  const it = list[0], was = CARD.over[0]; CARD.over = list; if (CARD.shut !== it) CARD.shut = null;
  if (CARD.pin) { if (it !== was) cardLight(); } else if (it && it === CARD.shut) return; else if (it && it === CARD.it) { clearTimeout(CARD.wait); CARD.wait = 0; } else if (it && !(CARD.it && cardAhead())) cardShow(it, false, list);
  else if (CARD.it && (!CARD.wait || cardAhead())) { clearTimeout(CARD.wait); CARD.wait = setTimeout(cardSettle, CARD_WAIT); }
}
function cardSettle() {                                // the wait is over: the card of what the pointer is at now, or none; it stays while the pointer or the keyboard is in it
  const el = $("pcard"); CARD.wait = 0; if (CARD.pin || !CARD.it || el.matches(":hover, :focus-visible") || el.querySelector(":focus-visible")) return;
  if (CARD.over.length) cardShow(CARD.over[0], false, CARD.over); else cardHide();
}
function cardTrail(e) { const now = performance.now(), t = CARD.trail; t.push([e.clientX, e.clientY, now]); while (t.length > 2 && now - t[0][2] > 120) t.shift(); }
function cardAhead() {                                 // whether the pointer goes towards the card: straight on from where it was a moment ago, it meets it
  const t = CARD.trail, [x, y] = t[t.length - 1] || [0, 0], [dx, dy] = t.length > 1 ? [x - t[0][0], y - t[0][1]] : [0, 0], r = $("pcard").getBoundingClientRect(); if (Math.hypot(dx, dy) < 3 || phone()) return false;
  let from = 0, to = Infinity; for (const [p, d, a, b] of [[x, dx, r.left - 10, r.right + 10], [y, dy, r.top - 10, r.bottom + 10]]) { if (!d) { if (p < a || p > b) return false; continue; } from = Math.max(from, Math.min((a - p) / d, (b - p) / d)); to = Math.min(to, Math.max((a - p) / d, (b - p) / d)); }
  return from <= to;
}
function cardOver(e) {                                 // the mouse goes over the stage: what is under it, once a frame
  cardTrail(e); CARD.e = e;
  CARD.due ||= requestAnimationFrame(() => { CARD.due = 0; if (mode !== "build" || ptrs.size) return; const hit = bedPieces().length && pickPoint(CARD.e), it = hit && hit.it.print && hit.it; canvas.style.cursor = it ? "pointer" : ""; cardAim(it ? [it] : []); });
}
function cardClick(e) {                                // a click or a tap: on a piece, its card stays; beside them, it goes
  const hit = bedPieces().length && pickPoint(e); CARD.e = e; if (hit && hit.it.print) cardShow(hit.it, true); else cardHide();
}
canvas.addEventListener("pointerleave", () => { cancelAnimationFrame(CARD.due); CARD.due = 0; if (mode === "build") cardAim([]); });
$("pcard").addEventListener("pointerenter", () => { clearTimeout(CARD.wait); cancelAnimationFrame(CARD.due); CARD.wait = CARD.due = 0; });
$("pcard").addEventListener("pointerleave", e => { if (e.pointerType === "mouse") { CARD.trail = []; if (CARD.it && !CARD.pin) CARD.wait = CARD.wait || setTimeout(cardSettle, CARD_WAIT); } });
$("pcard").addEventListener("focusout", () => { if (CARD.it && !CARD.pin && !CARD.quiet) CARD.wait = CARD.wait || setTimeout(cardSettle, CARD_WAIT); });
$("pcard").addEventListener("click", e => { if (e.target.closest("#pcshut")) cardHide(); });
$("pcard").addEventListener("change", e => { if (e.target.id === "pc-noz") { plan.nozzle = e.target.value; buildPlanned(); } });
const listed = e => { const b = e.target.closest("[data-piece]"), p = b && pieceOf(b); return p ? bedPieces().filter(it => alike(it.print, p)) : []; };      // the pieces a row of the list is about
$("steps").addEventListener("pointermove", e => { if (e.pointerType === "mouse" && (CARD.it || e.target.closest("[data-piece]"))) { cardTrail(e); CARD.e = null; cardAim(listed(e)); } });
$("steps").addEventListener("pointerleave", () => cardAim([]));
$("steps").addEventListener("focusin", e => { if (!CARD.quiet && e.target.matches("[data-piece]:focus-visible")) { CARD.trail = []; CARD.e = null; cardAim(listed(e)); } });
$("steps").addEventListener("focusout", () => { if (!CARD.quiet) cardAim([]); });
$("steps").addEventListener("click", e => {
  const list = listed(e); if (!list.length) return; if (CARD.pin && alike(CARD.it.print, list[0].print)) { cardHide(); return; }
  cardShow(list[0], true, list); if (!e.detail) $("pcard").focus({ preventScroll: true });      // from the keyboard: into the card, and back to here when it closes
});
// Esc: one thing at a time. An open menu or tool card goes first (ui.js), so this looks before they do
addEventListener("keydown", e => { if (e.key !== "Escape" || !CARD.it || e.target.closest?.("dialog") || $("menu").open || Object.keys(TOOLS).some(t => $(t).offsetWidth)) return; const it = CARD.it; cardHide(); CARD.shut = it; }, true);
