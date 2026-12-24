"use strict";
// The interface's parts: icons, segmented controls, the caliber line-up, menus, messages, the phone's bottom sheet, and
// the space they leave for the model. The styles are in viewer.css.
const ICONS = {
  down: "M5 8l5 5 5-5", check: "M4 10.5l4 4 8-9", close: "M5 5l10 10M15 5L5 15", plus: "M10 4v12M4 10h12", minus: "M4 10h12",
  download: "M10 3v9M6 8.5l4 4 4-4M4 16.5h12", link: "M8.5 11.5l3-3M9 6l1.8-1.8a3.2 3.2 0 0 1 5 5L14 11M11 14l-1.8 1.8a3.2 3.2 0 0 1-5-5L6 9",
  section: "M3 7l7-4 7 4v6l-7 4-7-4zM10 1.5v17", measure: "M3 4v12M17 4v12M3 10h14M6 7.5L3.5 10L6 12.5M14 7.5l2.5 2.5l-2.5 2.5", fit: "M3 7V3h4M13 3h4v4M17 13v4h-4M7 17H3v-4",
  back: "M12 5l-5 5 5 5", next: "M8 5l5 5-5 5", play: "M6.5 4v12l9.5-6z", pause: "M7 4.5v11M13 4.5v11", restart: "M4 10a6 6 0 1 0 2-4.5M6 2.5v3.2h3.2", undo: "M7 4L3.5 7.5L7 11M4 7.5h7.5a4.5 4.5 0 0 1 0 9H8", redo: "M13 4l3.5 3.5L13 11M16 7.5H8.5a4.5 4.5 0 0 0 0 9H12",
  folder: "M3 5.5h5l1.5 2H17v8.5H3z", alert: "M10 3L18 16.5H2zM10 8v4M10 14.2v.1", flip: "M10 3v14M7 6L3 14h4zM13 6l4 8h-4z", sliders: "M3 6h8M15 6h2M3 14h2M9 14h8M13 4v4M7 12v4",
  apart: "M4 3.5h12M4 16.5h12M5 8h10v4H5zM10 3.5V6M10 14v2.5", eye: "M2 10s3-5.5 8-5.5S18 10 18 10s-3 5.5-8 5.5S2 10 2 10zM10 7.6a2.4 2.4 0 1 0 0 4.8a2.4 2.4 0 1 0 0-4.8", hidden: "M3 3l14 14M8 4.8A8 8 0 0 1 10 4.5c5 0 8 5.5 8 5.5a14 14 0 0 1-2.4 3M5 6.4A14 14 0 0 0 2 10s3 5.5 8 5.5a8 8 0 0 0 3.6-.9",
  sound: "M3 8v4h3l4 3.5v-11L6 8zM13 7.5a3.6 3.6 0 0 1 0 5M15.3 5.2a6.8 6.8 0 0 1 0 9.6", muted: "M3 8v4h3l4 3.5v-11L6 8zM13.5 8l4 4M17.5 8l-4 4", panel: "M3 4h14v12H3zM12 4v12", trash: "M4 6h12M8 6V4h4v2M5.5 6l.8 10.5h7.4L14.5 6",
};
const icon = n => `<svg class="i" viewBox="0 0 20 20" aria-hidden="true"><path d="${ICONS[n]}"/></svg>`;
for (const el of document.querySelectorAll("[data-icon]")) el.insertAdjacentHTML("afterbegin", icon(el.dataset.icon));
const press = (el, on) => el.setAttribute("aria-pressed", on);
const PHONE = "(max-width: 860px) and (min-height: 521px), (max-width: 599px)";      // as in viewer.css
const phone = () => matchMedia(PHONE).matches;
const calmed = matchMedia("(prefers-reduced-motion: reduce)");

// ------------------------------------------------------------------ messages
let timer;
function status(text, ms, again) {                    // no ms: it stays until the next one; again: what "Try again" does
  const s = $("status"), busy = !ms && !again;
  s.innerHTML = text && (busy ? '<span class="spin"></span>' : again ? icon("alert") : "") + `<span>${esc(text)}</span>` + (again ? '<button class="btn bare">Try again</button>' : "");
  s.classList.toggle("busy", busy); s.hidden = !text;
  if (again) s.querySelector("button").onclick = () => { status(""); again(); };
  clearTimeout(timer); if (ms) timer = setTimeout(() => status(""), ms);
}
function hint(key, text) {                            // how to move the model: shown until it is first moved, once per browser
  const h = $("hint");
  h.hidden = !text || !!stored("hint." + key); h.dataset.key = key; h.textContent = text;
}
$("view").addEventListener("pointerdown", () => { const h = $("hint"); if (!h.hidden) { h.hidden = true; store("hint." + h.dataset.key, "seen"); } });
$("share").onclick = () => (navigator.clipboard ? navigator.clipboard.writeText(location.href.replace(/#.*/, "") + address()) : Promise.reject())
  .then(() => status("Link copied", 1600), () => status("Couldn't copy it: take the link from the address bar", 3500));

// ------------------------------------------------------------------ segmented controls
// A <select data-seg> keeps the choice; the buttons after it show it. sync() redraws them after the menu changed in code.
function sync() {
  for (const s of document.querySelectorAll("select[data-seg]")) {
    let g = s.nextElementSibling;
    if (!g || !g.matches(".seg")) {
      g = document.createElement("div"); g.className = "seg"; g.setAttribute("role", "group"); g.setAttribute("aria-label", s.getAttribute("aria-label")); s.after(g);
      g.onclick = e => { const b = e.target.closest("button"); if (b && b.value !== s.value) { s.value = b.value; s.dispatchEvent(new Event("change", { bubbles: true })); sync(); } };
    }
    g.hidden = s.hidden;
    const list = [...s.options].map(o => `<button value="${esc(o.value)}" id="${s.id}-${esc(o.value)}" title="${esc(o.text)}">${esc(o.dataset.short || o.text)}</button>`).join("");
    if (g.list !== list) g.innerHTML = g.list = list;
    for (const b of g.children) press(b, b.value === s.value);
  }
  for (const r of document.querySelectorAll(".range input")) r.style.setProperty("--f", r.max > 0 ? r.value / r.max : 0);
  glide();
}
function glide() {                                    // the mark under the chosen cartridge moves to it
  for (const el of document.querySelectorAll(".lineup")) {
    const b = el.querySelector("[aria-pressed=true]");
    if (!b || !b.offsetWidth) continue;
    el.style.setProperty("--x", b.offsetLeft + "px"); el.style.setProperty("--w", b.offsetWidth + "px");
    if (!el.classList.contains("ready")) requestAnimationFrame(() => el.classList.add("ready"));      // its first place: no slide
  }
}
addEventListener("input", e => { if (e.target.type === "range") e.target.style.setProperty("--f", e.target.value / e.target.max); });
if (document.fonts) document.fonts.ready.then(glide);

// Fill a panel again: what was unfolded and focused stays so.
function fill(el, html) {
  const open = new Set([...el.querySelectorAll("details[open]")].map(d => d.dataset.k)), at = document.activeElement, id = el.contains(at) && at.id;
  el.innerHTML = html;
  for (const d of el.querySelectorAll("details")) d.open = open.has(d.dataset.k);
  sync();
  if (id && $(id)) $(id).focus({ preventScroll: true });
}
const fold = (title, html, first = "") => `<details class="fold" data-k="${title}"><summary><span>${title}</span>${first && `<span class="first">${first}</span>`}${icon("down")}</summary><div>${html}</div></details>`;
// Facts, from [label, html] pairs: a short one is a line, a long one folds and shows its first clause.
function facts(pairs, folds = true) {
  const long = ([, v]) => folds && String(v).replace(/<[^>]*>/g, "").length > 74, list = pairs.filter(([, v]) => v);
  const lines = list.filter(p => !long(p)).map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join("");
  return (lines && `<dl class="facts">${lines}</dl>`) + list.filter(long).map(([k, v]) => fold(k, v, /^.{12,}?(?=[:(]|[;,] |$)/.exec(v.replace(/<[^>]*>/g, " "))[0].trim())).join("");
}
const stepper = (id, label, value, step) => `<div class="stepper"><button id="${id}-less" class="btn icon bare" aria-label="${step} fewer" data-step="-${step}" data-of="${id}">${icon("minus")}</button><input
  type="number" id="${id}" value="${value}" min="1" step="1" inputmode="numeric" aria-label="${label}"><button id="${id}-more" class="btn icon bare" aria-label="${step} more" data-step="${step}" data-of="${id}">${icon("plus")}</button></div>`;
addEventListener("click", e => {
  const b = e.target.closest("[data-step]"), i = b && $(b.dataset.of);
  if (i) { const s = +b.dataset.step, n = Math.abs(s); i.value = Math.max(n, s > 0 ? Math.floor(i.value / n) * n + n : Math.ceil(i.value / n) * n - n); i.dispatchEvent(new Event("change", { bubbles: true })); }
});

// ------------------------------------------------------------------ the caliber line-up
// Every cartridge at one scale, from its rim diameter and overall length; the outline is a sketch per caliber: its short
// name, then the case's length and the bodies' widths (case, bullet) as parts of the overall length and the rim.
const SHAPES = { "9mm-luger": ["9 mm", .645, 1, .9], "45-acp": [".45", .70, 1, .96], "38-tpc": [".38 TPC", .66, 1, .9], "357-mag": [".357", .81, .86, .82, "flat"], "22-lr": [".22 LR", .615, .81, .8, "rimmed"], "308-win": [".308", .72, .98, .66, "neck"] };
function cartridge({ id, cartridge: size }, empty) {      // empty: the fired case alone
  if (!size || !size.overall_length) return '<i class="dot"></i>';
  const [, cl, bw, blw, kind] = SHAPES[id] || ["", .66, 1, .9], rim = size.rim_diameter, oal = size.overall_length;
  const neck = kind === "neck", rimmed = kind === "flat" || kind === "rimmed", c = oal * (1 - cl), w = rim * bw, b = rim * blw, m = rim / 2, L = m - w / 2, R = L + w, l = m - b / 2, r = l + b, base = oal - 1.3;
  const sh = c + oal * .115, top = neck ? sh + oal * .05 : c;       // a bottleneck: the neck, then the shoulder
  const body = neck ? `M${l - .4} ${c}H${r + .4}V${sh}L${R} ${top}V${base - 1}H${L}V${top}L${l - .4} ${sh}Z` : `M${L} ${c}H${R}V${base - (rimmed ? 0 : 1)}H${L}Z`;
  const tip = kind === "flat" ? `M${l} ${c + .3}V${c * .55}Q${l + .2} ${c * .2} ${m - b * .27} 0H${m + b * .27}Q${r - .2} ${c * .2} ${r} ${c * .55}V${c + .3}Z` : `M${l} ${c + .3}V${c * .7}Q${l} ${c * .16} ${m} 0Q${r} ${c * .16} ${r} ${c * .7}V${c + .3}Z`;
  const cut = empty ? c : 0;
  return `<svg viewBox="0 ${cut} ${rim} ${oal - cut}" style="--oal:${oal - cut}" aria-hidden="true">${empty ? "" : `<path class="bullet" d="${tip}"/>`}<path class="case" d="${body}"/>${rimmed ? "" : `<rect class="case" x="${m - rim * .42}" y="${base - 1.1}" width="${rim * .84}" height="1.3"/>`}<rect
    class="case" y="${base}" width="${rim}" height="1.3" rx=".3"/><rect class="shine" x="${L + w * .16}" y="${top}" width="${w * .13}" height="${base - 1.2 - top}"/><rect class="shade" x="${L + w * .72}" y="${top}" width="${w * .28}" height="${base - 1 - top}"/></svg>`;
}
function calButton(c, title, onclick, empty) {
  const b = document.createElement("button"), short = (SHAPES[c.id] || [c.label || c.name])[0];
  b.dataset.id = c.id; b.title = title; b.setAttribute("aria-label", title); b.onclick = onclick;
  b.innerHTML = cartridge(c, empty) + `<span>${esc(short)}</span>`;
  return b;
}
const tint = color => color && document.documentElement.style.setProperty("--cal", color);      // the chosen caliber's colour, for the whole interface

// ------------------------------------------------------------------ the product menu (on small screens it holds the categories too)
$("menu").addEventListener("toggle", () => {
  if (!$("menu").open) return;
  const item = (i, act, title, on) => `<button class="opt" data-act="${act}" data-n="${i}" aria-current="${on}">${esc(title)}${icon("check")}</button>`;
  const modes = $("modes").offsetWidth ? [] : [...$("modes").children].filter(b => !b.hidden);
  $("menulist").innerHTML = (INDEX ? INDEX.products : []).map((p, i) => item(i, "product", p.name, p === PRODUCT)).join("")
    + (modes.length ? "<hr>" + modes.map(b => item(b.id, "mode", b.textContent, b.getAttribute("aria-pressed"))).join("") : "")
    + `<hr><button class="opt" data-act="folder">Open a folder…${icon("folder")}</button>`;
});
$("menulist").onclick = e => {
  const b = e.target.closest("button"); if (!b) return;
  $("menu").open = false; $("menu").querySelector("summary").focus({ preventScroll: true });
  if (b.dataset.act === "product") pickProduct(INDEX.products[b.dataset.n]);
  else if (b.dataset.act === "mode") $(b.dataset.n).click();
  else $("folder").click();
};
addEventListener("pointerdown", e => { if (!$("menu").contains(e.target)) $("menu").open = false; });
addEventListener("keydown", e => { if (e.key === "Escape") { $("menu").open = false; tool(); } });

// ------------------------------------------------------------------ the cards under the tools: take apart, section, view options
const TOOLS = { aparttip: "aparttool", sectip: "sectool", opttip: "opttool" };
function tool(id) {                                   // open this one, or shut it; none: shut them all
  for (const [t, b] of Object.entries(TOOLS)) { const on = t === id && $(t).hidden; $(t).hidden = !on; $(b).setAttribute("aria-expanded", on); }
  if (!$("sectip").hidden && !$("sec").value) { $("sec").value = "x"; $("sec").onchange(); }      // opening it cuts at once
  sync();
}
for (const [t, b] of Object.entries(TOOLS)) $(b).onclick = () => tool(t);
$("sidebtn").onclick = () => { const off = $("app").classList.toggle("noside"); press($("sidebtn"), !off); relayout(); };

// ------------------------------------------------------------------ the phone's sheet
// The dock and the side panel in one sheet at the bottom, at three heights: resting (down to the element marked
// data-peek), half, and full. Drag it, or tap its top line.
const SHEET = { at: 0, y: 0, drag: null };
const sheetOn = () => $("grab").offsetWidth > 0;
function sheetStops() {
  const el = $("sheet"), h = el.offsetHeight, top = el.getBoundingClientRect().top, safe = parseFloat(getComputedStyle(el).getPropertyValue("--safe")) || 0;
  const last = mode === "build" ? $("bstep") : [...el.querySelectorAll("[data-peek]")].filter(e => e.offsetWidth).pop(), rest = last ? last.getBoundingClientRect().bottom - top + $("scroll").scrollTop + 8 : 180;
  return [Math.max(0, h - rest - safe), Math.max(0, h - $("app").offsetHeight * .6), 0];
}
function sheetTo(at = SHEET.at) {
  if (!sheetOn()) return;
  const el = $("sheet"), stops = sheetStops();
  SHEET.at = at; SHEET.y = stops[at]; SHEET.rest = el.offsetHeight - stops[0];
  el.style.setProperty("--y", SHEET.y + "px"); $("app").style.setProperty("--rest", SHEET.rest + "px");
  el.classList.toggle("open", at > 0); $("grab").setAttribute("aria-expanded", at > 0);
  if (!at) $("scroll").scrollTop = 0;
  relayout();
}
$("sheet").addEventListener("pointerdown", e => {
  if (sheetOn() && !e.target.closest("input, select") && (!SHEET.at || e.target.closest("#grab"))) SHEET.drag = { id: e.pointerId, y0: e.clientY, from: SHEET.y, t: e.timeStamp, moved: false };
});
addEventListener("pointermove", e => {                // on the window: a fast flick leaves the sheet before its first move
  const d = SHEET.drag, el = $("sheet"); if (!d || e.pointerId !== d.id) return;
  const dy = e.clientY - d.y0;
  if (!d.moved) { if (Math.abs(dy) < 6) return; d.moved = true; d.low = sheetStops()[0]; el.setPointerCapture(d.id); el.classList.add("drag"); }
  const y = d.from + dy;
  el.style.setProperty("--y", (y < 0 ? y / 4 : y > d.low ? d.low + (y - d.low) / 4 : y) + "px");
});
$("sheet").addEventListener("touchmove", e => { if (SHEET.drag && SHEET.drag.moved && e.cancelable) e.preventDefault(); }, { passive: false });      // no fling after it: that would swallow the next tap
for (const type of ["pointerup", "pointercancel"]) addEventListener(type, e => {
  const d = SHEET.drag; if (!d || e.pointerId !== d.id) return;
  SHEET.drag = null; $("sheet").classList.remove("drag");
  if (!d.moved) return;
  const dy = e.clientY - d.y0, y = d.from + dy + dy / Math.max(1, e.timeStamp - d.t) * 180, s = sheetStops();      // where it was heading
  sheetTo(s.reduce((a, v, i) => Math.abs(v - y) < Math.abs(s[a] - y) ? i : a, 0));
  SHEET.dragged = true; setTimeout(() => SHEET.dragged = false, 60);
});
$("sheet").addEventListener("click", e => {
  if (SHEET.dragged) { e.preventDefault(); e.stopPropagation(); } else if (sheetOn() && e.target.closest("#grab")) sheetTo(SHEET.at ? 0 : 1);
}, true);
const grab = (title, right = "") => $("grab").innerHTML = `<span class="name">${esc(title)}</span><span class="soft num">${esc(right)}</span>`;

// ------------------------------------------------------------------ the space left for the model
// [x, y, width, height] of the canvas that no panel covers, in CSS pixels: the model is framed in it (render.js).
function freeArea() {
  const W = canvas.clientWidth, H = canvas.clientHeight, on = id => $(id).offsetWidth > 0, end = id => $(id).offsetTop + $(id).offsetHeight;
  const l = 18, low = on("rail") && $("rail").offsetTop > H / 2; let top = end("top") + 8, r = W - 18, b = H - 16;      // low: the tools are under the model, not over it
  if (on("rail") && !low) top = Math.max(top, end("rail") + 8);
  if (sheetOn() || phone()) {
    b = SHEET.at ? H * .4 - 8 : $("rail").offsetTop - 8;
    for (const t in TOOLS) if (on(t) && !SHEET.at) b = $(t).offsetTop - 12;
  } else {
    r = (on("sheet") ? $("sheet") : on("side") ? $("side") : { offsetLeft: W }).offsetLeft - 18;      // held sideways, a phone has both in the sheet
    b = low ? $("rail").offsetTop - 6 : $("dock").offsetTop - 14;
    for (const t in TOOLS) if (on(t) && !low && $(t).offsetLeft - l > 420) r = $(t).offsetLeft - 16;
  }
  return [l, top, Math.max(120, r - l), Math.max(120, b - top)];
}
