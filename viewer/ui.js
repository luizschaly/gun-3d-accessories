"use strict";
// The interface's parts: segmented controls, menus, messages, the phone's bottom sheet, and the space they
// leave for the model. The styles are in viewer.css, over the site's (site/site.css).
const { icon } = Site, tint = color => Site.tint(color, !(cfg && cfg.simulation));      // the icons and the caliber's colour are the whole site's (site/site.js); the sorter is for all of them, so what is lit there isn't the caliber chosen, which the next page still has
const press = (el, on) => el.setAttribute("aria-pressed", on);
const phone = () => matchMedia(PHONE).matches;
const calmed = matchMedia("(prefers-reduced-motion: reduce)");

// ------------------------------------------------------------------ messages
let refocus = false;                                   // "Try again" was pressed and went: the keyboard goes to the card's title, as soon as there is one
function found() { if (!refocus || !Card.on || $("card").inert || $("app").classList.contains("fresh")) return; refocus = false; if (document.activeElement === document.body || !document.activeElement) Card.focus(); }
const plainly = (what, err) => { console.warn(err); return err.status === 0 ? `${what}: no connection` : what; };      // what a person reads of a failed load; the file and the reason are in the console
let timer;
function status(text, ms, again) {                    // no ms: it stays until the next one; again: what "Try again" does
  const s = $("status"), busy = !ms && !again;
  s.innerHTML = text && (busy ? '<span class="spin"></span>' : again ? icon("alert") : "") + `<span>${esc(text)}</span>` + (again ? '<button class="btn bare">Try again</button>' : "");
  s.classList.toggle("busy", busy); s.hidden = !text;
  if (again) s.querySelector("button").onclick = () => { refocus = true; status(""); again(); found(); };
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
let glideDue = 0; const glide = () => { glideDue = glideDue || requestAnimationFrame(() => { glideDue = 0; Site.slide(...document.querySelectorAll(".seg, .lineup")); }); };      // the slide of each choice, and the mark under the chosen cartridge, go to it: once a frame
addEventListener("input", e => { if (e.target.type === "range") e.target.style.setProperty("--f", e.target.value / e.target.max); });
if (document.fonts) document.fonts.ready.then(glide);

// Fill a panel again: what was unfolded and focused stays so.
function fill(el, html) {
  const open = new Set([...el.querySelectorAll("details[open]")].map(d => d.dataset.k)), at = document.activeElement, id = el.contains(at) && at.id;
  el.innerHTML = Site.units(html);
  for (const d of el.querySelectorAll("details")) d.open = open.has(d.dataset.k);
  sync();
  if (id && $(id)) $(id).focus({ preventScroll: true });
}
const fold = (title, html, first = "") => `<details class="fold" data-k="${title}"><summary><span>${title}</span>${first && `<span class="first">${first}</span>`}${icon("down")}</summary><div>${html}</div></details>`;
// Facts, from [label, html, short]: a brief one is a line, a long one folds and shows its short: a whole fact in a few words (without one, its first clause).
function facts(pairs, folds = true) {
  const long = ([, v]) => folds && String(v).replace(/<[^>]*>/g, "").length > 74, list = pairs.filter(([, v]) => v);
  const lines = list.filter(p => !long(p)).map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join("");
  return (lines && `<dl class="facts">${lines}</dl>`) + list.filter(long).map(([k, v, short]) => fold(k, v, short || /^.{12,}?(?=[:(]|[;,] |$)/.exec(v.replace(/<[^>]*>/g, " "))[0].trim())).join("");
}
const stepper = (id, label, value, step) => `<div class="stepper"><button id="${id}-less" class="btn icon bare" aria-label="${step} fewer" data-step="-${step}" data-of="${id}">${icon("minus")}</button><input
  type="number" id="${id}" value="${value}" min="1" step="1" inputmode="numeric" aria-label="${label}"><button id="${id}-more" class="btn icon bare" aria-label="${step} more" data-step="${step}" data-of="${id}">${icon("plus")}</button></div>`;
addEventListener("click", e => {
  const b = e.target.closest("[data-step]"), i = b && $(b.dataset.of);
  if (i) { const s = +b.dataset.step, n = Math.abs(s); i.value = Math.max(n, s > 0 ? Math.floor(i.value / n) * n + n : Math.ceil(i.value / n) * n - n); i.dispatchEvent(new Event("change", { bubbles: true })); }
});

// ------------------------------------------------------------------ the product menu (on small screens it holds the categories too)
$("menu").addEventListener("toggle", () => {
  if (!$("menu").open) return;
  const item = (i, act, title, on) => `<button class="opt" data-act="${act}" data-n="${i}" aria-current="${on}">${esc(title)}${icon("check")}</button>`;
  const modes = $("modes").offsetWidth ? [] : [...$("modes").children].filter(b => !b.hidden);
  $("menulist").innerHTML = byCategory().map(([name, goods]) => `<div role="group" aria-label="${esc(name)}"><p class="of" aria-hidden="true">${esc(name)}</p>${goods.map(p => item(INDEX.products.indexOf(p), "product", p.name, p === PRODUCT)).join("")}</div>`).join("")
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

// ------------------------------------------------------------------ the cards under the tools: section, view options
const TOOLS = { sectip: "sectool", opttip: "opttool" };
let viewed = "";                                      // the tool that was asked for last: asked for again, View shuts
function tool(id) {                                   // open this one, or shut it; none: shut them all. On the card they are one face, View, and "apart" is there too
  if (Card.on) {
    if (!id) return; const cut = id === "sectip" && !$("sec").value, again = Card.at === "view" && !Card.folded && viewed === id && !cut; if (cut) { $("sec").value = "x"; $("sec").onchange(); sync(); }
    viewed = id; if (again) Card.back(); else Card.go("view", { from: $("cview") }); return;
  }
  for (const [t, b] of Object.entries(TOOLS)) { const on = t === id && $(t).hidden; $(t).hidden = !on; $(b).setAttribute("aria-expanded", on); }
  if (!$("sectip").hidden && !$("sec").value) { $("sec").value = "x"; $("sec").onchange(); }      // opening it cuts at once
  sync();
}
for (const [t, b] of Object.entries(TOOLS)) $(b).onclick = () => tool(t);
const viewLit = () => { const on = [$("sec").value && "cut open", MS.on && "measuring", mode === "current" && APART.by > 0 && "taken apart", /^(simulate|live)$/.test(mode) && LOOK.holo && "a hologram"].filter(Boolean); $("cview").classList.toggle("lit", on.length > 0); $("cview").setAttribute("aria-label", ["View", ...on].join(", ")); };      // the button says what is on behind it
$("sidebtn").onclick = () => { const off = $("app").classList.toggle("noside"); press($("sidebtn"), !off); relayout(); };

// ------------------------------------------------------------------ the phone's sheet
// The dock and the side panel in one sheet at the bottom, at three heights: resting (down to the element marked
// data-peek), half, and full. Drag it, or tap its top line.
const SHEET = { at: 0, y: 0, drag: null, due: 0 };
const sheetOn = () => $("grab").offsetWidth > 0;
function sheetStops() {
  const el = $("sheet"), h = el.offsetHeight, top = el.getBoundingClientRect().top, safe = parseFloat(getComputedStyle(el).getPropertyValue("--safe")) || 0;
  const H = $("app").offsetHeight, to = e => e.getBoundingClientRect().bottom - top + $("scroll").scrollTop + 8, peeks = [...el.querySelectorAll("[data-peek]")].filter(e => e.offsetWidth).map(to);
  while (peeks.length > 1 && peeks[peeks.length - 1] > H * .38) peeks.pop();      // a short screen: less of it, or the model has no room
  const rest = peeks.pop() || 180;
  return [Math.max(0, h - rest - safe), Math.max(0, h - H * .6), 0];
}
function sheetTo(at = SHEET.at) {
  if (!sheetOn()) return;
  const el = $("sheet"), stops = sheetStops(), down = $("scroll").scrollTop;
  SHEET.at = at; SHEET.y = stops[at]; SHEET.rest = el.offsetHeight - stops[0];
  el.style.setProperty("--y", SHEET.y + "px"); $("app").style.setProperty("--rest", SHEET.rest + "px");
  el.classList.toggle("open", at > 0); $("grab").setAttribute("aria-expanded", at > 0);
  if (!at && down) $("scroll").scrollTop = 0;
  if (!SHEET.due) SHEET.due = requestAnimationFrame(() => { SHEET.due = 0; relayout(); });      // measuring at once would lay the page out again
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
$("scroll").addEventListener("focusin", e => {         // from the keyboard, what lies below the screen's edge brings the sheet up
  if (sheetOn() && !SHEET.at && e.target.matches(":focus-visible") && e.target.getBoundingClientRect().bottom + $("scroll").scrollTop > innerHeight) { sheetTo(1); e.target.scrollIntoView({ block: "nearest" }); }
});
const grab = (title, right = "") => { $("grab").innerHTML = `<span class="name">${esc(title)}</span><span class="soft num">${esc(right)}</span>`; [$("head").firstChild.textContent, $("head").lastChild.textContent] = [title, right]; };      // the title of the panel, and of the phone's sheet

// ------------------------------------------------------------------ the space left for the model
// [x, y, width, height] of the canvas that no panel covers, in CSS pixels: the model is framed in it (render.js).
function freeArea() {
  const W = canvas.clientWidth, H = canvas.clientHeight, on = id => $(id).offsetWidth > 0, box = id => $(id).getBoundingClientRect(), small = on("sheet"), top = box(small && on("legend") ? "legend" : "top").bottom + 10;
  if (Card.on) {                                       // left of the card, or above it: on a phone, and when it is put away
    const c = box("card"), under = phone() || Card.folded, x = W < 600 ? 16 : box("scale").left || 20; return under ? [x, top, W - 2 * x, Math.max(30, c.top - 12 - top)] : [x, top, Math.max(120, c.left - 16 - x), Math.max(120, H - 12 - top)];
  }
  if (sheetOn() || phone()) {                          // the tools are over the sheet, and their card over them
    let b = SHEET.at ? H * .4 - 8 : box("rail").top - 8; for (const t in TOOLS) if (on(t) && !SHEET.at) b = box(t).top - 12;
    return [16, top, W - 32, Math.max(120, b - top)];
  }
  const side = small ? box("sheet").left : on("side") ? box("side").left : W, l = small ? 62 : W < 1180 ? 40 : 66;      // held sideways, a phone has both in the sheet
  let x = l; for (const t in TOOLS) if (on(t) && side - box(t).right > 420) x = box(t).right + 14;
  const b = small || !on("dock") ? H - 12 : box(on("legend") && $("app").classList.contains("crowded") ? "legend" : "dock").top - 12;
  return [x, top, Math.max(120, side - (small ? 16 : l) - x), Math.max(120, b - top)];
}
