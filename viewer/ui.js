"use strict";
// The interface's parts: segmented controls, menus, messages, the face View, and the space the card leaves for the model. The styles are in viewer.css, over the site's (site/site.css).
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
const hinted = () => { const h = $("hint"); if (!h.hidden) { h.hidden = true; store("hint." + h.dataset.key, "seen"); } };
$("view").addEventListener("pointerdown", hinted); $("card").addEventListener("pointerdown", e => { if (phone() || e.pointerType === "touch") hinted(); });      // little room: the card's first tap is enough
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

// Fill a face again: what was unfolded and focused stays so.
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
    + (buildOK() ? `<hr><button class="opt" data-act="howto">How it goes together</button>` : "")
    + `<hr><button class="opt" data-act="folder">Open a folder…${icon("folder")}</button>`;
});
$("menulist").onclick = e => {
  const b = e.target.closest("button"); if (!b) return;
  $("menu").open = false; $("menu").querySelector("summary").focus({ preventScroll: true });
  if (b.dataset.act === "product") pickProduct(INDEX.products[b.dataset.n]);
  else if (b.dataset.act === "mode") $(b.dataset.n).click(); else if (b.dataset.act === "howto") location.href = Adding.see();
  else $("folder").click();
};
addEventListener("pointerdown", e => { if (!$("menu").contains(e.target)) $("menu").open = false; });
addEventListener("keydown", e => { if (e.key === "Escape") $("menu").open = false; });

// ------------------------------------------------------------------ the face View: cutting it open, taking it apart, how it is drawn, the keys
let viewed = "";                                      // what it was asked for last: asked for again, it shuts
function tool(id) {                                   // "cut" (which cuts at once), "apart" or "view"
  const cut = id === "cut" && !$("sec").value, again = Card.at === "view" && !Card.folded && viewed === id && !cut; if (cut) { $("sec").value = "x"; $("sec").onchange(); sync(); }
  viewed = id; if (again) Card.back(); else Card.go("view", { from: $("cview") });
}
const viewLit = () => { const on = [$("sec").value && "cut open", MS.on && "measuring", mode === "current" && APART.by > 0 && "taken apart", /^(simulate|live)$/.test(mode) && LOOK.holo && "a hologram"].filter(Boolean); $("cview").classList.toggle("lit", on.length > 0); $("cview").setAttribute("aria-label", ["View", ...on].join(", ")); };      // the button says what is on behind it

// ------------------------------------------------------------------ the space left for the model
// [x, y, width, height] of the canvas that nothing covers, in CSS pixels: the model is framed in it (render.js). Left of the card, or above it: on a phone, and when it is put away. The bar over what is isolated takes some of it; the one while selecting doesn't, so that nothing goes from under the pointer. On a small phone it stands beside the plate at the bottom left (beside), and in a very low window both stand beside the model. While parts are coloured by how they rub, the legend over the tools takes some too: the model is beside it or over it, where more is left
function freeArea() {
  const [x, y, w, h] = cardArea(), L = Friction.legend(); if (!L) return [x, y, w, h];
  const from = Math.max(L.right, $("tools").getBoundingClientRect().right) + 16, beside = [from, y, Math.max(120, x + w - from), h], over = [x, y, w, Math.max(120, Math.min(y + h, L.top - 12) - y)]; return Math.min(beside[2], beside[3]) > Math.min(over[2], over[3]) ? beside : over;
}
function cardArea() {
  const W = canvas.clientWidth, H = canvas.clientHeight, box = id => $(id).getBoundingClientRect(), bar = $("pbar"), beside = phone() && innerHeight < 720, top = Math.max(box("top").bottom, !beside && bar.offsetWidth && Pieces.apart() ? box("pbar").bottom : 0) + 10, x = W < 600 ? 16 : box("scale").left || 20; if (!$("card").offsetWidth) return [x, top, W - 2 * x, Math.max(120, H - 12 - top)];
  const c = box("card"), low = phone() && innerHeight >= 480 && $("tools").offsetWidth ? Math.min(c.top, box("tools").top) : c.top; return phone() || Card.folded ? [x, top, W - 2 * x, Math.max(30, low - 12 - top)] : [x, top, Math.max(120, c.left - 16 - x), Math.max(120, H - 12 - top)];
}
