"use strict";
// The viewer's components: functions that return their markup, and what makes them move. Styles: ui.css.
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const ICONS = {
  down: "M5 8l5 5 5-5", check: "M4 10.5l4 4 8-9", close: "M5 5l10 10M15 5L5 15", plus: "M10 4v12M4 10h12", minus: "M4 10h12", search: "M9 3.5a5.5 5.5 0 1 0 0 11a5.5 5.5 0 1 0 0-11M13 13l4 4",
  download: "M10 3v9M6 8.5l4 4 4-4M4 16.5h12", link: "M8.5 11.5l3-3M9 6l1.8-1.8a3.2 3.2 0 0 1 5 5L14 11M11 14l-1.8 1.8a3.2 3.2 0 0 1-5-5L6 9",
  section: "M3 7l7-4 7 4v6l-7 4-7-4zM10 1.5v17", measure: "M3 4v12M17 4v12M3 10h14M6 7.5L3.5 10L6 12.5M14 7.5l2.5 2.5l-2.5 2.5", fit: "M3 7V3h4M13 3h4v4M17 13v4h-4M7 17H3v-4",
  play: "M6.5 4v12l9.5-6z", pause: "M7 4.5v11M13 4.5v11", restart: "M4 10a6 6 0 1 0 2-4.5M6 2.5v3.2h3.2", undo: "M7 4L3.5 7.5L7 11M4 7.5h7.5a4.5 4.5 0 0 1 0 9H8", drawer: "M3 4h14v12H3zM3 10h14M8.5 13h3M8.5 7h3",
  folder: "M3 5.5h5l1.5 2H17v8.5H3z", alert: "M10 3L18 16.5H2zM10 8v4M10 14.2v.1", flip: "M10 3v14M7 6L3 14h4zM13 6l4 8h-4z", sliders: "M3 6h8M15 6h2M3 14h2M9 14h8M13 4v4M7 12v4", back: "M12 5l-5 5 5 5",
};
const icon = n => `<svg class="i" viewBox="0 0 20 20" aria-hidden="true"><path d="${ICONS[n]}"/></svg>`;
let uid = 0;

// ------------------------------------------------------------------ small parts
const btn = (label, { kind = "", icon: i, act = "", pressed } = {}) => `<button type="button" class="btn ${kind}" ${act && `data-act="${act}"`} ${pressed === undefined ? "" : `aria-pressed="${pressed}"`}>${i ? icon(i) : ""}${label}</button>`;
const iconBtn = (label, i, { kind = "", act = "", pressed } = {}) => `<button type="button" class="btn icon ${kind}" aria-label="${label}" title="${label}" ${act && `data-act="${act}"`} ${pressed === undefined ? "" : `aria-pressed="${pressed}"`}>${icon(i)}</button>`;
const seg = (label, options, chosen = 0, key = "") => { const n = "s" + uid++;
  return `<div class="seg" role="radiogroup" aria-label="${label}" data-key="${key}">${options.map((o, i) => { const [v, t] = [].concat(o, o); return `<label><input type="radio" name="${n}" value="${v}" ${i === chosen ? "checked" : ""}>${t}</label>`; }).join("")}</div>`; };
const toggle = (label, on) => `<label class="switch"><span>${label}</span><input type="checkbox" role="switch" ${on ? "checked" : ""}></label>`;
const range = (label, max, value, { unit = "", kind = "", of = false } = {}) => { const id = "r" + uid++;
  return `<div class="range ${kind}"><label for="${id}">${label}</label><output class="num" for="${id}" data-unit="${unit}" data-of="${of ? 1 : ""}"></output><input type="range" id="${id}" max="${max}" value="${value}"></div>`; };
const stepper = (label, value, step) => `<div class="stepper" data-step="${step}">${iconBtn("Fewer", "minus", { kind: "bare", act: "less" })}<input class="num" type="number" inputmode="numeric" min="1" value="${value}" aria-label="${label}">${iconBtn("More", "plus", { kind: "bare", act: "more" })}</div>`;
const menu = (title, options, chosen = 0) => `<details class="menu"><summary class="btn"><span data-title>${title}</span>${icon("down")}</summary><div class="pop card">${options.map(([t, s], i) =>
  `<button type="button" class="opt" aria-current="${i === chosen}"><b>${t}</b>${icon("check")}<small>${s}</small></button>`).join("")}</div></details>`;

// ------------------------------------------------------------------ the line-up
// A cartridge drawn in millimetres from its rim diameter and overall length; the case's outline is a sketch per kind.
const SHAPE = { "9mm-luger": [.645, 1, .9], "45-acp": [.70, 1, .96], "38-tpc": [.66, 1, .9], "357-mag": [.81, .86, .82, "flat", 1], "22-lr": [.615, .81, .8, "", 1], "308-win": [.72, .98, .66, "neck"] };   // case length, body and bullet width, by the overall length and the rim
function cartridge({ id, rim, oal }) {
  const [cl, bw, blw, kind, rimmed] = SHAPE[id], c = oal * (1 - cl), x = w => (rim - w) / 2, w = rim * bw, b = rim * blw, L = x(w), R = L + w, l = x(b), r = l + b, m = rim / 2, base = oal - 1.3;
  const sh = c + oal * .115, sh2 = sh + oal * .05;     // a bottleneck: the neck, then the shoulder
  const body = kind === "neck" ? `M${l - .4} ${c}H${r + .4}V${sh}L${R} ${sh2}V${base - 1}H${L}V${sh2}L${l - .4} ${sh}Z` : `M${L} ${c}H${R}V${base - (rimmed ? 0 : 1)}H${L}Z`;
  const tip = kind === "flat" ? `M${l} ${c + .3}V${c * .55}Q${l + .2} ${c * .2} ${m - b * .27} 0H${m + b * .27}Q${r - .2} ${c * .2} ${r} ${c * .55}V${c + .3}Z` : `M${l} ${c + .3}V${c * .7}Q${l} ${c * .16} ${m} 0Q${r} ${c * .16} ${r} ${c * .7}V${c + .3}Z`;
  return `<svg viewBox="0 0 ${rim} ${oal}" style="--oal:${oal}" aria-hidden="true"><path class="bullet" d="${tip}"/><path class="case" d="${body}"/>${rimmed ? "" : `<rect class="case" x="${m - rim * .42}" y="${base - 1.1}" width="${rim * .84}" height="1.3"/>`}<rect class="case" y="${base}" width="${rim}" height="1.3" rx=".3"/>
    <rect class="shine" x="${L + w * .16}" y="${kind === "neck" ? sh2 : c + .4}" width="${w * .13}" height="${base - 1.2 - (kind === "neck" ? sh2 : c + .4)}"/><rect class="shade" x="${L + w * .72}" y="${kind === "neck" ? sh2 : c}" width="${w * .28}" height="${base - 1 - (kind === "neck" ? sh2 : c)}"/></svg>`;
}
const lineup = () => { const n = "l" + uid++; return `<div class="lineup" role="radiogroup" aria-label="Caliber">${CALIBERS.map(c =>
  `<label title="${esc(c.name)}"><input type="radio" name="${n}" value="${c.id}" aria-label="${esc(c.name)}" ${c.id === state.cal ? "checked" : ""}>${cartridge(c)}<span>${c.short}</span></label>`).join("")}</div>`; };

// ------------------------------------------------------------------ what the panels say about the chosen caliber
const state = { cal: "9mm-luger", variant: "foam", rounds: 300, nozzle: "0.4" };
const cal = () => CALIBERS.find(c => c.id === state.cal), tray = () => cal()[state.variant];
const hm = m => `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, "0")}`, g = v => v >= 100 ? Math.round(v) : v.toFixed(1);
const live = {
  title: () => `<h3 class="name">${esc(cal().name)}</h3>`,
  grab: () => `<span class="name">${esc(cal().name)}</span><span class="soft num">${cal().rounds} rounds</span>`,
  details: () => { const c = cal(), t = tray(), e = t.parts[0][3]["0.4"]; return `
    <div class="figs"><div><b>${c.rounds}</b><span>rounds</span></div><div><b>${hm(e[1])}</b><span>to print a tray</span></div><div><b>${e[0]} g</b><span>of PLA</span></div></div>
    <dl class="facts"><div><dt>Size</dt><dd class="num">85 × 250 × ${t.height} mm</dd></div><div><dt>Holes</dt><dd>${esc(t.hole)}</dd></div>
      ${t.pad ? `<div><dt>Foam</dt><dd>${t.pad[0]} pads, ${t.pad[2]} mm thick, ${t.pad[1]} cm² of sheet</dd></div>` : ""}
      <div><dt>Rounds stand</dt><dd class="num">${t.stands} mm above the tray</dd></div><div><dt>Each layer</dt><dd class="num">${t.layer} mm high, ${t.silica} g of silica gel</dd></div></dl>
    <p class="note">Not printed yet. Print the calibration plate before a full tray.</p>`; },
  files: () => tray().files.map(([n, m, bed]) => `<div class="file"><span><b>${esc(n)}</b><small>${m}, bed ${bed} mm</small></span>${iconBtn("Download " + esc(n), "download")}</div>`).join(""),
  plan: () => { const c = cal(), n = Math.ceil(state.rounds / c.rounds), rows = tray().parts.map(([name, mat, q, by]) => [name, mat, q * n, ...by[state.nozzle]]), sum = f => rows.reduce((a, r) => a + f(r), 0); return `
    <p class="num"><span class="name">${n} ${n === 1 ? "tray" : "trays"}</span></p>
    <table class="parts"><thead><tr><th>Part</th><th>Qty</th><th>Grams</th><th>Time</th></tr></thead><tbody>${rows.map(([name, mat, q, w, t]) => `<tr><th scope="row">${esc(name)}${mat === "PETG" ? " <small>PETG</small>" : ""}</th><td>${q}</td><td>${g(q * w)}</td><td>${hm(q * t)}</td></tr>`).join("")}</tbody>
    <tfoot><tr><th scope="row">Total</th><td>${sum(r => r[2])}</td><td>${g(sum(r => r[2] * r[3]))}</td><td>${hm(sum(r => r[2] * r[4]))}</td></tr></tfoot></table>`; },
};
const say = k => `<div data-live="${k}">${live[k]()}</div>`, sayStack = k => `<div class="stack" data-live="${k}">${live[k]()}</div>`;
const planForm = () => `<div class="field"><span>Rounds to store</span>${stepper("Rounds to store", state.rounds, 50)}</div><div class="field"><span>Nozzle</span>${seg("Nozzle", [["0.4", "0.4 mm"], ["0.6", "0.6 mm"]], +(state.nozzle === "0.6"), "nozzle")}</div>`;
const variants = () => seg("Tray", [["foam", "Foam"], ["insert", "Standard"]], +(state.variant === "insert"), "variant");
const sectionTool = () => `<div class="field"><b>Section</b>${iconBtn("Flip the cut", "flip", { act: "press", pressed: false })}</div>${seg("Cut", ["Across", "Along", "Level"])}${range("Position", 250, 125, { unit: " mm" })}`;

const viewSwitches = () => toggle("Supports", true) + toggle("Split in half", false) + toggle("Two-colour labels", true);
const layers = () => seg("Layers", ["1 layer", "2", "3"], 0);

// ------------------------------------------------------------------ whole assemblies
const player = () => `<div class="player card" data-player><div class="bar"><span class="name">Shut, lock and open</span>${iconBtn("From the start", "restart", { kind: "bare", act: "restart" })}${iconBtn("Play or pause", "play", { act: "play" })}<button type="button" class="btn bare num" data-act="speed" aria-label="Speed">1×</button>${iconBtn("Close", "close", { kind: "bare" })}</div>
  <div class="steps">${STEPS.slice(0, 12).map(([c, d], i) => `<button type="button" style="--d:${d}" aria-label="Step ${i + 1}" title="${esc(c.slice(0, 60))}…"></button>`).join("")}</div><p class="cap" aria-live="polite">${esc(STEPS[0][0])}</p></div>`;
const viewer = (tab = 0) => `<div class="viewer ui">
  <div class="model">${CALIBERS.map(c => `<img src="img/tray-${c.id}.webp" alt="${esc(c.name)} tray with its rounds" data-cal="${c.id}" class="${c.id === state.cal ? "on" : ""}">`).join("")}</div>
  <div class="top">${menu("Cartridge inserts", PRODUCTS)}${seg("Show", ["Models", "Playground", "Prototypes"])}<span class="push"></span>${iconBtn("Copy a link to this view", "link", { act: "copied" })}</div>
  <div class="rail card">${iconBtn("Animate", "play")}${iconBtn("Section", "section", { act: "tip", pressed: false })}${iconBtn("Measure", "measure", { act: "press", pressed: false })}${iconBtn("View options", "sliders", { act: "tip", pressed: false })}${iconBtn("Fit view", "fit")}</div>
  <div class="tip card" data-tip="Section" hidden>${sectionTool()}</div><div class="tip card" data-tip="View options" hidden>${viewSwitches()}</div>
  <div class="sheet"><button type="button" class="grab" data-live="grab" aria-label="Details">${live.grab()}</button><div class="scroll">
    <div class="dock card">${lineup()}<div class="stack"><div class="pair">${variants()}${layers()}</div>${range("Rounds", cal().rounds, cal().rounds, { kind: "rounds", of: true })}</div></div>
    <div class="side card">${seg("Panel", [["0", "Details"], ["1", "Print"], ["2", "Plan"]], tab, "tab")}
      <div class="tabs"><div class="stack" ${tab ? "hidden" : ""}>${say("title")}${sayStack("details")}</div><div class="stack" ${tab === 1 ? "" : "hidden"}>${say("files")}${btn("Download all", { kind: "main", icon: "download" })}</div><div class="stack" ${tab === 2 ? "" : "hidden"}><div>${planForm()}</div>${sayStack("plan")}</div></div></div>
  </div></div></div>`;
const PRODUCTS = [["Cartridge inserts", "Stackable trays for a 90 × 255 mm box"], ["Cartridge slider", "Sealed boxes that stack and join"]];

// ------------------------------------------------------------------ behaviour (one listener each, for the whole page)
function glide(el) {                                 // move a segmented control's plate, or the line-up's mark, to the chosen option
  const on = el.querySelector(":checked"), l = on && on.closest("label");
  if (l && l.offsetWidth) { el.style.setProperty("--x", l.offsetLeft + "px"); el.style.setProperty("--w", l.offsetWidth + "px"); }
}
function fill(r) {                                   // a slider's filled part and its figure
  const o = r.parentElement.querySelector("output");
  r.style.setProperty("--f", r.value / r.max); o.textContent = r.value + (o.dataset.of ? ` of ${r.max}` : o.dataset.unit);
}
function refresh() {                                 // everything that depends on the caliber, the variant or the plan
  document.documentElement.style.setProperty("--cal", cal().color);
  for (const el of document.querySelectorAll("[data-live]")) el.innerHTML = live[el.dataset.live]();
  for (const el of document.querySelectorAll(".model img")) el.classList.toggle("on", el.dataset.cal === state.cal);
  for (const el of document.querySelectorAll(`.lineup input[value="${state.cal}"], [data-key=variant] input[value="${state.variant}"], [data-key=nozzle] input[value="${state.nozzle}"]`)) el.checked = true;
  for (const r of document.querySelectorAll(".range.rounds input")) { const full = r.value === r.max; r.max = cal().rounds; if (full) r.value = r.max; fill(r); }
  document.querySelectorAll(".seg, .lineup").forEach(glide);
}
addEventListener("change", e => {
  const el = e.target, box = el.closest(".seg, .lineup");
  if (box) glide(box);
  if (el.closest(".lineup")) { state.cal = el.value; refresh(); }
  else if (box && ["variant", "nozzle"].includes(box.dataset.key)) { state[box.dataset.key] = el.value; refresh(); }
  else if (box && box.dataset.key === "tab") { [...box.nextElementSibling.children].forEach((t, i) => t.hidden = i !== +el.value); box.nextElementSibling.querySelectorAll(".seg").forEach(glide); }
  else if (el.closest(".stepper")) { state.rounds = Math.max(1, Math.round(+el.value) || 1); document.querySelectorAll(".stepper input").forEach(i => i.value = state.rounds); refresh(); }
});
addEventListener("input", e => { if (e.target.type === "range") fill(e.target); });
addEventListener("click", e => {
  for (const m of document.querySelectorAll(".menu[open]")) if (!m.contains(e.target)) m.open = false;
  const opt = e.target.closest(".opt"), b = e.target.closest("[data-act]");
  if (opt) { const m = opt.closest(".menu"); for (const o of m.querySelectorAll(".opt")) o.setAttribute("aria-current", o === opt); m.querySelector("[data-title]").textContent = opt.querySelector("b").textContent; m.open = false; m.querySelector("summary").focus(); }
  if (!b) return;
  const act = b.dataset.act, flip = () => b.setAttribute("aria-pressed", b.getAttribute("aria-pressed") !== "true");
  if (act === "less" || act === "more") { const i = b.parentElement.querySelector("input"), s = +b.parentElement.dataset.step; i.value = Math.max(s, +i.value + (act === "more" ? s : -s)); i.dispatchEvent(new Event("change", { bubbles: true })); }
  else if (act === "press") flip();
  else if (act === "one") for (const o of b.parentElement.children) o.setAttribute("aria-pressed", o === b);
  else if (act === "tip") {                         // a tool with settings opens its card, and shuts the other's
    flip(); const on = b.getAttribute("aria-pressed") === "true";
    for (const o of b.parentElement.querySelectorAll("[data-act=tip]")) if (o !== b) o.setAttribute("aria-pressed", false);
    for (const t of b.closest(".viewer").querySelectorAll(".tip")) { t.hidden = !on || t.dataset.tip !== b.title; t.querySelectorAll(".seg").forEach(glide); }
  }
});
addEventListener("keydown", e => { if (e.key === "Escape") for (const m of document.querySelectorAll(".menu[open]")) { m.open = false; m.querySelector("summary").focus(); } });

function sheet(el) {                                 // the phone's bottom sheet: drag it, or tap its top, between three heights
  const grab = el.querySelector(".grab"), body = el.querySelector(".scroll"), view = el.closest(".viewer");
  const stops = () => { const h = el.offsetHeight; return [h - 242, Math.max(0, h - view.offsetHeight * .62), 0]; };
  let at = 0, drag = null, y = null;
  const go = i => { at = i; y = stops()[i]; el.style.setProperty("--y", y + "px"); el.classList.toggle("full", i > 0); grab.setAttribute("aria-expanded", i > 0); if (!i) body.scrollTop = 0; };
  el.addEventListener("pointerdown", e => { if (getComputedStyle(grab).display === "none" || e.target.closest("input[type=range]") || (at && !e.target.closest(".grab"))) return; drag = { y0: e.clientY, from: y ?? stops()[0], t: e.timeStamp, moved: false, id: e.pointerId }; });
  addEventListener("pointermove", e => { if (!drag || e.pointerId !== drag.id) return;      // on the window: a fast flick leaves the sheet before its first move
    const d = e.clientY - drag.y0; if (!drag.moved && Math.abs(d) < 6) return;
    if (!drag.moved) { drag.moved = true; el.setPointerCapture(drag.id); el.classList.add("drag"); }
    const [low] = stops(), v = drag.from + d; el.style.setProperty("--y", (v < 0 ? v / 4 : v > low ? low + (v - low) / 4 : v) + "px"); });
  const end = e => { if (!drag || e.pointerId !== drag.id) return; const { moved, from, y0, t } = drag; drag = null; el.classList.remove("drag"); if (!moved) return;
    const speed = (e.clientY - y0) / Math.max(1, e.timeStamp - t), v = from + (e.clientY - y0) + speed * 180, s = stops(); go(s.reduce((a, x, i) => Math.abs(x - v) < Math.abs(s[a] - v) ? i : a, 0)); el.dataset.dragged = 1; setTimeout(() => delete el.dataset.dragged, 60); };
  addEventListener("pointerup", end); addEventListener("pointercancel", end);
  el.addEventListener("click", e => { if (el.dataset.dragged) { e.preventDefault(); e.stopPropagation(); } else if (e.target.closest(".grab")) go(at ? 0 : 1); }, true);
  new ResizeObserver(() => { if (getComputedStyle(grab).display !== "none") go(at); }).observe(view);
  el.go = go;
}
function play(el) {                                  // the animation player's clock
  const bars = [...el.querySelectorAll(".steps button")], cap = el.querySelector(".cap"), pp = el.querySelector("[data-act=play]"), sp = el.querySelector("[data-act=speed]");
  let i = 3, f = .4, on = false, speed = 1, last = 0;
  const draw = () => { bars.forEach((b, k) => b.style.setProperty("--f", k < i ? 1 : k === i ? f : 0)); if (cap.dataset.i !== String(i)) { cap.dataset.i = i; cap.textContent = STEPS[i][0]; } };
  const tick = t => { if (!on) return; f += (t - last) / 1000 * speed / STEPS[i][1]; last = t; if (f >= 1) { if (i + 1 < bars.length) { i++; f = 0; } else { f = 1; run(false); } } draw(); if (on) requestAnimationFrame(tick); };
  const run = v => { on = v; pp.innerHTML = icon(on ? "pause" : "play"); if (on) { last = performance.now(); requestAnimationFrame(tick); } };
  pp.onclick = () => { if (!on && i === bars.length - 1 && f >= 1) { i = 0; f = 0; } run(!on); };
  el.querySelector("[data-act=restart]").onclick = () => { i = 0; f = 0; draw(); if (!on) run(true); };
  sp.onclick = () => { speed = speed === 1 ? 2 : speed === 2 ? .5 : 1; sp.textContent = (speed === .5 ? "½" : speed) + "×"; };
  bars.forEach((b, k) => b.onclick = () => { i = k; f = 0; draw(); });
  draw();
}
function start() {
  document.querySelectorAll(".sheet").forEach(sheet); document.querySelectorAll("[data-player]").forEach(play); document.querySelectorAll(".range input").forEach(fill);
  refresh();
  const resized = new ResizeObserver(es => es.forEach(e => glide(e.target))); document.querySelectorAll(".seg, .lineup").forEach(el => resized.observe(el));
  if (document.fonts) document.fonts.ready.then(refresh);
}
