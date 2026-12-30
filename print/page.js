"use strict";
// The Print page, print.html: the printing list with the reader's printer beside it (#list), a list that somebody shared (#share/<link>), the guide (#guide) and one product's assembly (#see/<product>/<caliber>/<variant>/<front>).
// It says what there is and asks: the list and the settings are PrintList's, the counts and names Parts' and PrintList's, the plates Plates'. Every change of the list fires "printlist", and the view is drawn anew from what is stored: into() changes only what is different, so the focus stays.
// What only this page knows, and forgets when it closes: which rows are unfolded, what "Undo" brings back, and what stands in the fields of a bed of one's own
const PrintPage = (() => {
  const view = name => $("view-" + name), OWN = { petg: [], same: {} };      // OWN: an order as the products have it
  const configs = {}, failed = new Set(), open = new Set(); let index = null, plates = null, before = null, agreed = Site.keep.get("print.agreed") || "", undo = null, draft = null, shared = "", copied = null, hand = null;      // plates: Plates' result; before: the one before it for the same bed, shown pale until the new one is there; agreed: which pieces, on which bed, the reader leaves out: kept, for the guide is used for days; undo: a link of the list that was emptied; copied: what is said after Share by link; hand: the field that was just typed in

  // ------------------------------------------------------------------ words
  const low = s => s[0].toLowerCase() + s.slice(1), up = s => s[0].toUpperCase() + s.slice(1), many = (n, one, more = one + "s") => `${n} ${n === 1 ? one : more}`, list = a => a.length < 2 ? a.join("") : a.slice(0, -1).join(", ") + " and " + a.at(-1);
  const pieces = n => many(n, "piece"), mm = v => String(Math.ceil(v * 10 - 1e-6) / 10), of = p => { const it = index && index.products.find(q => q.id === p); return it ? it.name : up(p.replace(/-/g, " ")); };
  const count = (n, name) => `${n} ${low(n === 1 ? name : /foot$/i.test(name) ? name.replace(/oot$/, "eet") : /[^s]$/.test(name) ? name + "s" : name)}`;
  function choiceSays(r) {                             // "9mm Luger, standard drawer, knob front"
    if (r.wall) return `${of(r.product)}: ${many(r.wall.frames, "frame")} with ${many(r.wall.drawers.reduce((a, d) => a + d[3], 0), "drawer")}, as planned in the Playground`;
    const { calibers, variants, fronts } = Parts.choices(configs[r.product]), named = (l, k) => l[k] || Object.values(l)[0], front = named(fronts, r.front);
    return [calibers.find(c => c.id === r.caliber).name, low(named(variants, r.variant)), front && low(front) + " front"].filter(Boolean).join(", ");
  }
  // The colours by their names, for a reader: "Light grey"; two of one name in the order have a number
  const plainName = c => up(ThreeMF.colourName(c).replace("-", " ")), shown = c => names.get(c) || plainName(c);
  function colourNames(colors) {
    const n = {}, all = colors.map(plainName);
    return new Map(colors.map((c, i) => { const w = all[i]; n[w] = (n[w] || 0) + 1; return [c, all.filter(x => x === w).length > 1 ? `${w} ${n[w]}` : w]; }));
  }
  function say(t) { $("said").textContent = ""; setTimeout(() => { $("said").textContent = t; }, 30); }      // the same words twice are said twice

  // ------------------------------------------------------------------ drawing: what is there stays, and only what is different changes. Children with a data-k keep to it, the others to their place
  function into(el, html) { const t = document.createElement("template"); t.innerHTML = html; match(el, t.content); hand = null; }
  function match(a, b) {
    const keys = new Set([...b.children].map(c => c.dataset.k)); for (const c of [...a.children]) if (c.dataset.k && !keys.has(c.dataset.k)) c.remove();
    let at = a.firstChild;
    for (const n of [...b.childNodes]) {
      const k = n.dataset && n.dataset.k, was = k ? [...a.children].find(c => c.dataset.k === k) : at && !(at.dataset && at.dataset.k) && at.nodeName === n.nodeName ? at : null;
      if (!was || was.nodeName !== n.nodeName) { a.insertBefore(n, at); continue; }
      if (was === at) at = at.nextSibling; else a.insertBefore(was, at);
      if (n.nodeType !== 1) { if (was.nodeValue !== n.nodeValue) was.nodeValue = n.nodeValue; continue; }
      const clean = was.value === was.getAttribute("value");      // nothing is being typed in it
      for (const { name } of [...was.attributes]) if (!n.hasAttribute(name)) was.removeAttribute(name);
      for (const { name, value } of n.attributes) if (was.getAttribute(name) !== value) was.setAttribute(name, value);
      match(was, n);
      if (/^(INPUT|SELECT)$/.test(n.nodeName) && (clean || was === hand || was !== document.activeElement || n.nodeName === "SELECT") && was.value !== n.value) was.value = n.value;      // what is being typed is left alone
      if (n.nodeName === "INPUT" && was.checked !== n.checked) was.checked = n.checked;
    }
    while (at) { const next = at.nextSibling; at.remove(); at = next; }
  }

  // ------------------------------------------------------------------ the products' configs, read as the viewer reads them; only those that are asked for
  async function load(products) {
    try { index ||= parseJSON(await readRoot("products.json")); } catch (e) { for (const p of products) failed.add(p); throw e; }
    await Promise.all([...new Set(products)].map(async p => {
      const it = index.products.find(q => q.id === p); if (!it || configs[p]) return;
      try { configs[p] = parseJSON(await readRoot(it.path + "config.json")); failed.delete(p); } catch { failed.add(p); }
    }));
  }
  const wanted = () => PrintList.all().map(r => r.product), lost = () => wanted().filter(p => failed.has(p)), coming = p => !configs[p] && !failed.has(p) && !(index && !index.products.some(q => q.id === p)), waits = () => wanted().some(coming);
  let loading = false;
  async function fill() {                              // what the list needs and isn't here yet; then all is drawn again
    loading = true; try { await load(wanted()); } catch { /* they are among the failed, which draw() says */ } loading = false; draw();
  }

  // ------------------------------------------------------------------ the list
  const keyOf = r => JSON.stringify([r.product, r.wall || [r.caliber, r.variant, r.front]]), rowAt = k => PrintList.all().findIndex(r => keyOf(r) === k);
  // - 2 +, or a number typed in it
  const stepper = (n, name) => `<div class="step" role="group" aria-label="${esc(name)}"><button data-do="less" aria-label="Fewer ${esc(name)}"${n ? "" : ' aria-disabled="true"'}>−</button><input type="text" inputmode="numeric" autocomplete="off" maxlength="5" value="${n}" aria-label="How many of ${esc(name)}"><button data-do="more" aria-label="More ${esc(name)}">+</button></div>`;
  const sum = (l, f) => l.reduce((a, p) => a + f(p), 0);
  let names = new Map();                               // the order's colours
  const looks = p => { const q = PrintList.printed(p); return `${q.material}, ${low(shown(q.color))}`; };
  // A row's pieces, unfolded or not, by the names they have within it. whose: the row in words, for who only hears the controls: a frame is in many rows
  function piecesOf(k, got, whose) {
    const on = open.has(k), n = sum(got, p => p.qty), id = "p" + [...k].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7).toString(36);
    const row = p => { const off = p.qty - p.need, note = off > 0 ? `, ${off} more than needed` : off < 0 ? `, ${-off} fewer than needed` : ""; return `<li data-k="${esc(p.key)}" data-piece="${esc(p.key)}"><p><b>${esc(p.title)}${note}</b><span>${esc(looks(p))}</span></p>${stepper(p.qty, `${p.title}, ${whose}`)}</li>`; };
    return `<button class="more" data-do="unfold" aria-expanded="${on}" aria-controls="${id}">${on ? "Hide" : "Show"} its ${pieces(n)}<span class="sr">, ${esc(whose)}</span></button><ul class="pieces" id="${id}"${on ? "" : " hidden"}>${on ? got.map(row).join("") : ""}</ul>`;
  }
  const picture = p => { const i = document.querySelector(`.nav .goods a[href$="#${CSS.escape(p)}"] img`); return i ? `<img src="${esc(i.getAttribute("src"))}" width="120" height="66" alt="">` : ""; };      // the product menu has one of every product
  function rowHTML(r, i) {
    const k = keyOf(r), name = r.wall ? "Your wall" : of(r.product), got = failed.has(r.product) ? null : PrintList.row(i, configs);
    const says = got ? choiceSays(r) : failed.has(r.product) ? "Its parts didn’t come." : coming(r.product) ? "Its parts are on their way." : "This choice is no longer on the site, and isn’t printed.", whose = [name, got ? says : [r.caliber, r.variant, r.front].filter(Boolean).join(", ")].filter(Boolean).join(", ");
    return `<li data-k="${esc(k)}" data-row="${esc(k)}"><div class="row">${picture(r.product)}<div class="what"><h2>${esc(name)}</h2><p>${esc(says)}</p></div>${stepper(r.n, whose)}<button class="btn bare" data-do="remove" aria-label="Remove ${esc(whose)}">Remove</button></div>${got ? piecesOf(k, got, whose) : ""}</li>`;
  }
  function wallHTML(product, several) {                // what stands the frames of a product up: one row for all of them
    const w = configs[product] && PrintList.wall(product, configs); if (!w) return ""; const k = "wall:" + product, name = "For the wall" + (several ? ", " + low(of(product)) : ""), has = w.pieces.filter(p => p.qty);
    const says = w.on ? `${up(list(has.map(p => count(p.qty, p.name))) || "nothing")}. Every column has to be tied to the wall.` : "Left out. A column that isn’t tied to the wall can fall.";
    return `<li data-k="${k}" data-row="${k}"><div class="row"><div class="what"><h2>${esc(name)}</h2><p>${esc(says)}</p></div><button class="btn bare" data-do="wall" data-on="${w.on}">${w.on ? '<span>Remove</span><span class="sr"> what is for the wall</span>' : '<span>Put it back</span><span class="sr">, what is for the wall</span>'}</button></div>${w.on ? piecesOf(k, w.pieces, low(name)) : ""}</li>`;
  }
  const again = '<button class="btn" data-k="again" data-do="again">Try again</button>';
  function drawRows(order, tests) {
    const rows = PrintList.all(), n = sum(order.pieces, p => p.qty), last = p => rows.findLastIndex(r => r.product === p && !r.wall), walls = [...new Set(rows.map(r => r.product))].filter(p => configs[p] && PrintList.wall(p, configs));
    const head = '<h1 tabindex="-1">Printing list</h1>', back = undo ? `<p class="undo" data-k="undo"><span>The list is empty now.</span> <button class="btn" data-do="undo">Undo</button></p>` : "";
    if (!rows.length) { into($("rows"), `${head}<p class="lead">Nothing here yet. Open a product and choose Add to printing list; its pieces and files end up on this page.</p><p class="acts"><a class="btn main" href="./">See the products</a></p>${back}`); return; }
    const bad = lost(), trouble = bad.length ? `<p class="trouble">The parts of ${esc(list([...new Set(bad)].map(p => "the " + low(of(p)))))} didn’t come. ${again}</p>` : "", missing = order.missing.filter(m => !wanted().some(p => (failed.has(p) || coming(p)) && m === `the product ${p}`)), gone = missing.length ? `<p class="trouble">No longer on the site, and left out: ${esc(missing.join("; "))}.</p>` : "";
    const share = copied ? `<div class="share"><p>${copied.ok ? "Copied. Who opens it sees this list with your printer’s settings." : "It couldn’t be copied by itself. This is the address:"}</p>${copied.ok ? "" : `<input type="text" readonly value="${esc(copied.url)}" aria-label="The list’s address">`}</div>` : "";
    into($("rows"), `${head}<p class="lead">${waits() ? `${many(PrintList.count(), "product")}. Their pieces are on their way.` : `${pieces(n)} for ${many(PrintList.count(), "product")}. The same pieces are printed together.`}</p>${trouble}${gone}<ul class="list">${rows.map((r, i) => rowHTML(r, i) + (i === last(r.product) ? wallHTML(r.product, walls.length > 1) : "")).join("")}`
      + `${tests ? `<li data-k="tests"><label class="check"><span class="what"><b>Test pieces first</b><span>No fit has been printed yet. These short prints try them before the long ones.</span></span><input type="checkbox" data-set="tests"${PrintList.settings().tests ? " checked" : ""}></label></li>` : ""}</ul><p class="acts"><button class="more" data-do="share">Share by link</button><button class="more" data-do="empty">Empty the list</button></p>${share}`);
  }

  // ------------------------------------------------------------------ the printer, and what comes of it
  const SLICERS = { prusa: "PrusaSlicer", orca: "OrcaSlicer", bambu: "Bambu Studio", other: "Another slicer" };
  const option = (v, t, on) => `<option value="${esc(v)}"${on ? " selected" : ""}>${esc(t)}</option>`, field = (label, set, options, hint = "") => `<div class="field"><label for="s-${set}">${label}</label><select id="s-${set}" data-set="${set}"${hint ? ` aria-describedby="h-${set}"` : ""}>${options}</select>${hint ? `<p class="hint" id="h-${set}">${hint}</p>` : ""}</div>`;
  const known = id => Printers.LIST.find(p => p.id === id), free = s => s.printer !== null && !known(s.printer);
  function printers(s) {
    const makers = new Map(); for (const p of Printers.LIST) { const m = /^(Bambu Lab|\S+)/.exec(p.name)[0]; makers.set(m, [...makers.get(m) || [], p]); }
    return option("", "Choose your printer", s.printer === null) + [...makers].map(([m, l]) => `<optgroup label="${esc(m)}">${l.map(p => option(p.id, p.name, p.id === s.printer)).join("")}</optgroup>`).join("") + option("other", "Another printer", free(s));
  }
  function keptFree({ w, d, off }) {                   // " The front left corner, 18 × 28 mm, stays free.": what a bed can't print on
    if (!off.length) return ""; if (off.length > 4) return ` ${off.length} places on it stay free.`;
    const parts = off.map(([x0, y0, x1, y1]) => { const deep = y0 <= 0 ? "front" : y1 >= d ? "back" : "", side = x0 <= 0 ? "left" : x1 >= w ? "right" : ""; return `${deep && side ? `the ${deep} ${side} corner` : deep || side ? `a strip at the ${deep || side}` : "a place in the middle"}, ${mm(x1 - x0)}\u00a0×\u00a0${mm(y1 - y0)}\u00a0mm`; });
    return ` ${up(parts.join(", and "))}, ${off.length === 1 ? "stays" : "stay"} free.`;
  }
  const bedHTML = s => free(s) ? "" : s.bed ? `${mm(s.bed.w)} × ${mm(s.bed.d)} mm bed, ${mm(s.bed.h)} mm high.${keptFree(s.bed)}` : "The plates depend on its bed.";
  function ownBed(s) {                                 // a bed of one's own, in three fields; what is wrong with it is said under them
    if (!free(s)) return ""; const v = draft || (s.bed ? [s.bed.w, s.bed.d, s.bed.h].map(String) : ["", "", ""]), wrong = draft && draft.every(x => x.trim()) && !s.bed;
    return `<fieldset class="bed" data-k="bed"><legend class="sr">Your printer’s bed</legend>${["Width", "Depth", "Height"].map((t, i) => `<label>${t}<input type="text" inputmode="decimal" autocomplete="off" maxlength="8" data-bed="${i}" value="${esc(v[i])}"${wrong ? ' aria-invalid="true"' : ""} aria-describedby="h-bed"></label>`).join("")}<p class="hint${wrong ? " bad" : ""}" id="h-bed">${wrong ? "That is no bed: each has to be a number from 1 to 1000." : "In mm, what it can print on, as its maker says." + (s.bed ? keptFree(s.bed) : "")}</p></fieldset>`;
  }
  function brings(slicer) {                            // what the files carry, as it was seen in that slicer
    const { settings, change } = ThreeMF.PROVEN[slicer]; return settings && change ? "The files bring all of it: places, walls, infill, brims and the filament change." : settings ? "The files bring all but the filament change: the guide says where it goes." : "The files bring the shapes and their places. The settings are in the guide, to set by hand.";
  }
  const seen = () => plates && plates.busy && before || plates, pale = () => plates && plates.busy && before ? ' class="old"' : "";
  const FEW = 6; let allColours = false;               // so many colours are shown at first, and those that are printed as another
  function coloursHTML(own, s) {
    const from = [...names.keys()].filter(c => own.some(p => p.color === c)), taken = c => s.same[c] && s.same[c] !== c, p = seen(), m = p && p.merge, call = c => low(shown(c)); if (!from.length) return "";
    const rows = from.filter((c, i) => allColours || i < FEW || taken(c)).map(c => { const to = s.same[c] || c; return `<li data-k="${c}"><i style="background: ${c}"></i><p>${shown(c)}<span>${list([...new Set(own.filter(p => p.color === c).map(p => p.material))])}</span></p><select data-same="${c}" aria-label="Print ${esc(low(shown(c)))} as">${[...names.keys()].filter(t => t === c || t === to || from.includes(t) && !taken(t)).map(t => option(t, shown(t), t === to)).join("")}</select></li>`; }).join("");
    const now = Object.entries(s.same).filter(([a, b]) => a !== b && from.includes(a)), done = m && m.saved !== null ? `${now.length === 1 ? `${shown(now[0][0])} printed as ${call(now[0][1])} saves` : "Fewer colours save"} ${m.saved > 0 ? many(m.saved, "plate") : "no plate"}.` : "";
    const next = m && m.best ? `${shown(m.best.from)} printed as ${call(m.best.to)} would save ${done ? m.best.saves + " more" : many(m.best.saves, "plate")}.` : m && !done && from.length > 1 ? "No colour printed as another saves a plate." : "";
    return `<section data-k="colours"${pale()}><h3>Colours</h3><ul class="colours" id="colours">${rows}</ul>${from.length > FEW ? `<button class="more" data-k="all" data-do="colours" aria-expanded="${allColours}" aria-controls="colours">${allColours ? "Show fewer colours" : `Show all ${from.length} colours`}</button>` : ""}<p class="hint ${now.length ? "three" : "two"}-lines">${[done, next].filter(Boolean).join(" ")}</p></section>`;
  }
  function bedsHTML() {
    const beds = seen() && seen().beds, most = beds ? Math.max(...beds.map(b => b.plates || 0)) : 0, some = a => a.length > 2 ? `${low(a[0])} and ${a.length - 1} more` : list(a.map(low));
    const row = (size, b) => { const n = b && b.plates !== null;
      return `<li${b && b.mine ? ' class="mine"' : ""}><span>${size} mm${b && b.mine ? '<span class="sr">, your bed</span>' : ""}</span><i style="--part: ${n && most ? (100 * b.plates / most).toFixed(1) : 0}%"></i><span class="num">${n ? many(b.plates, "plate") : ""}</span>${b && b.unfit.length + b.halves.length ? `<small>${b.unfit.length ? `without ${esc(some(b.unfit))}` : ""}${b.unfit.length && b.halves.length ? "; " : ""}${b.halves.length ? `${esc(some(b.halves))} in halves` : ""}</small>` : ""}</li>`; };
    return `<section data-k="beds"${pale()}><h3>This order on other beds</h3><ul class="beds">${Plates.SIZES.map((size, i) => row(size, beds && beds[i])).join("")}</ul></section>`;
  }
  const unfitKey = () => { const p = seen(); return p && p.unfit && p.unfit.length ? JSON.stringify([PrintList.settings().bed, p.unfit.map(u => [u.piece.key, u.piece.qty])]) : ""; };
  function unfitHTML(s) {                              // named before Print, and left out only when the reader says so
    if (!unfitKey()) return ""; const b = s.bed;
    return `<section class="unfit${pale() ? " old" : ""}" data-k="unfit"><h3>Too large for this bed</h3><ul>${seen().unfit.map(({ piece, needs: [w, d, h], corner }) => `<li>${piece.qty > 1 ? piece.qty + " × " : ""}${esc(piece.title)}<span>${mm(w)} × ${mm(d)} mm, ${mm(h)} high${piece.brim ? ", with its brim" : ""}${corner ? ". It would fit, but for the corner this printer can’t reach" : ""}</span></li>`).join("")}</ul><p class="hint">The bed is ${mm(b.w)} × ${mm(b.d)} mm, ${mm(b.h)} high.</p><label class="check"><span>Leave them out of the files</span><input type="checkbox" data-do="agree"${agreed === unfitKey() ? " checked" : ""}></label></section>`;
  }
  // [what the plates come to, whether they can be printed]
  function verdict(s, order) {
    if (waits()) return ["The plates wait for the parts of what is in the list.", false]; if (!order.pieces.length) return ["Every piece is at 0, so there is nothing to print.", false]; if (lost().length) return ["The plates wait for the parts that didn’t come.", false];
    if (plates && plates.error) return [plates.error.replace(/'/g, "’"), false, true]; if (s.printer === null) return ["Choose your printer to see its plates and to print.", false]; if (!s.bed) return ["Say how large your printer’s bed is to see its plates and to print.", false]; if (!plates || plates.busy || !plates.plates) return ["Working out the plates", false];
    if (!plates.plates.length) return ["Nothing of this order fits your bed.", false];
    const on = plates.plates.flatMap(p => p.pieces.map(q => q.piece)), told = on.map(p => p.figures[s.nozzle]), t = sum(told, f => f && f.t || 0), g = sum(told, f => f && f.g || 0), none = told.filter(f => !f || f.t === null || f.g === null).length, petg = order.pieces.some(p => p.material === "PETG" && s.petg.length && order.changed.has(p.key));
    const weight = g < 995 ? `${Math.round(g)} g` : `${(g / 1000).toFixed(1)} kg`, hours = t < 60 ? `${Math.round(t)} min` : `${Math.round(t / 60)} h`;
    return [`${many(plates.plates.length, "plate")}, about ${hours} and ${weight}. The slicer’s estimate, for an older, slower printer.${none ? ` ${up(pieces(none))} ${none === 1 ? "has" : "have"} no estimate and ${none === 1 ? "isn’t" : "aren’t"} in it.` : ""}${petg ? " It reckons with PLA where you print PETG instead." : ""}${unfitKey() ? agreed === unfitKey() ? " Without what is too large." : " What is too large has to be left out first." : ""}`, !unfitKey() || agreed === unfitKey()];
  }
  let spoken = "";
  function drawPanel(order, own) {
    const s = PrintList.settings(), pla = own.some(p => p.material === "PLA"), stays = own.some(p => p.material === "PETG"), [says, ready, retry] = verdict(s, order), slicer = brings(s.slicer) + (s.slicer === "bambu" ? ` Nobody has tried them in ${SLICERS.bambu} yet.` : "");
    into($("panel"), `<h2>Your printer</h2>${field("Printer", "printer", printers(s), bedHTML(s))}${ownBed(s)}${field("Slicer", "slicer", Object.entries(SLICERS).map(([v, t]) => option(v, t, v === s.slicer)).join(""), slicer)}`
      + `<div class="pair">${field("Nozzle", "nozzle", ["0.4", "0.6"].map(v => option(v, v + " mm", v === s.nozzle)).join(""))}${field("Colours at once", "colours", Array.from({ length: 16 }, (_, i) => option(i + 1, i + 1, i + 1 === s.colours)).join(""))}<p class="hint">${s.nozzle === "0.6" ? "No part was tried with a 0.6 mm nozzle. " : ""}${s.colours > 1 ? "Raised letters get their second colour by themselves. A plate still has one colour of parts." : "For raised letters the printer stops, and you change the filament."}</p></div>`
      + (pla ? `<div data-k="pla">${field("PLA parts", "petg", option("", "PLA, as recommended", !s.petg.length) + option("all", "PETG", s.petg.length), [s.petg.length && "Their fit in PETG is untested, and a big tray may need a brim to stay flat, which the files don’t give it.", stays && "PETG parts stay PETG: they carry the load or have to spring."].filter(Boolean).join(" "))}</div>` : "")
      + coloursHTML(own, s) + bedsHTML() + unfitHTML(s)
      + `<section class="end" data-k="end"><p id="verdict">${esc(says)}</p>${retry ? again : ""}<button class="btn main big" data-k="print" data-do="print" aria-describedby="verdict"${ready ? "" : ' aria-disabled="true"'}>Print</button></section>`);
    if (says !== spoken && says !== "Working out the plates") say(says); spoken = says;
  }

  // ------------------------------------------------------------------ all of the view
  let syncing = false;
  function settle() {                                  // what a stored list or a link may have that the page can't show: a known printer with another bed; PETG for all PLA parts, but for those that came since
    const s = PrintList.settings(), p = known(s.printer), pla = s.petg.length && !waits() ? PrintList.order(configs, OWN).pieces.filter(p => p.material === "PLA").map(p => p.key) : []; syncing = true;
    if (p && JSON.stringify(p.bed) !== JSON.stringify(s.bed)) PrintList.settings({ bed: p.bed }); if (s.printer === null && s.bed) PrintList.settings({ printer: "other" });
    if (pla.some(k => !s.petg.includes(k))) PrintList.settings({ petg: pla }); syncing = false;
  }
  function draw() {
    if (syncing) return; const count = PrintList.count(); for (const c of document.querySelectorAll(".nav .count")) { c.hidden = false; c.textContent = count; }
    const [at] = place(); if (at === "share") { if (shared) askShare(shared); return; } if (at === "see") return; if (waits() && !loading) fill();      // what isn't here yet says so
    settle(); const order = PrintList.order(configs), own = PrintList.order(configs, OWN).pieces, s = PrintList.settings();
    order.changed = new Set(own.filter(p => p.material === "PLA").map(p => PrintList.printed(p)).filter(p => p.material === "PETG").map(p => p.key));
    names = colourNames([...new Set([...own.map(p => p.color), ...own.map(p => s.same[p.color]).filter(Boolean)])]);
    now = { order, own }; if (order.pieces.length && !lost().length && !waits()) Plates.work({ pieces: order.pieces, bed: s.bed, own: own.some(p => s.same[p.color] && s.same[p.color] !== p.color) ? PrintList.order(configs, { same: {} }).pieces : null }, r => { const bed = JSON.stringify(PrintList.settings().bed); if (!r.busy && !r.error) before = { ...r, of: bed }; else if (r.error || before && before.of !== bed) before = null; plates = r; if (place()[0] === "guide") drawGuide(); else if (place()[0] === "list") drawPanel(now.order, now.own); }); else { Plates.stop(); plates = before = null; }
    if (at === "guide") { drawGuide(); return; }
    drawRows(order, PrintList.order(configs, { tests: true }).pieces.some(p => p.once)); $("panel").hidden = !PrintList.all().length; if (PrintList.all().length) drawPanel(order, own);
  }
  let now = { order: { pieces: [], missing: [] }, own: [] };

  // The guide, for now: the plates and what is on each
  function drawGuide() {
    const s = PrintList.settings(), [says, ready] = PrintList.all().length ? verdict(s, now.order) : ["The printing list is empty.", false], on = p => { const n = new Map(); for (const q of p.pieces) n.set(q.piece.title, (n.get(q.piece.title) || 0) + 1); return [...n].map(([t, n]) => `${n} × ${esc(t)}`).join(", "); };
    into(view("guide"), `<h1 tabindex="-1">Printing guide</h1><p class="lead">${esc(says)}</p><p class="acts"><a class="btn" href="#list">Back to the printing list</a></p>${ready ? `<ol class="plates">${plates.plates.map((p, i) => `<li><h2>Plate ${i + 1}</h2><p>${esc(p.material)}, ${esc(low(shown(p.color)))}${p.tests ? ", test pieces" : ""}</p><p>${on(p)}</p></li>`).join("")}</ol>` : ""}`);
  }

  // ------------------------------------------------------------------ a list that somebody shared: shown and asked about; the reader's own stays as it is until they say so
  async function drawShare(link) {
    const el = view("share"), here = () => place()[0] === "share" && place()[1] === link, head = '<h1 tabindex="-1">A shared printing list</h1>'; shared = "";
    const asks = PrintList.fromLink(link).list.rows.map(r => r.product); let bad = false;
    if (asks.length) { into(el, `${head}<p class="lead">Opening it</p>`); try { await load(asks); bad = asks.some(p => failed.has(p)); } catch { bad = true; } if (!here()) return; }
    if (bad) { into(el, `${head}<p class="lead">The products of this list didn’t come. Your own list is as it was.</p><p class="acts"><button class="btn main" data-do="again">Try again</button><button class="btn" data-do="keep">Keep mine</button></p>`); return; }
    askShare(link);
  }
  function askShare(link) {                            // drawn again when the reader's own list changes in another tab
    const el = view("share"), head = '<h1 tabindex="-1">A shared printing list</h1>', got = PrintList.fromLink(link, configs); shared = link;
    const { rows, wall } = got.list, s = got.settings, p = known(s.printer), mine = PrintList.all().length, left = got.lost.length ? `<p class="trouble">Couldn’t be read, or is no longer on the site: ${esc(got.lost.join("; "))}.</p>` : "";
    if (!rows.length) { into(el, `${head}<p class="lead">There is nothing in it that can be printed. Your own list is as it was.</p>${left}<p class="acts"><button class="btn main" data-do="keep">Go to my list</button></p>`); return; }
    const extra = r => Object.values(r.extra).length ? ", with some pieces more or fewer" : "", off = Object.entries(wall).filter(([, v]) => v === false).map(([k]) => low(of(k)));
    into(el, `${head}<p class="lead">${many(sum(rows, r => r.n), "product")}${p ? `, for a ${esc(p.name)}` : ""}. ${mine ? "Your own list stays until you replace it." : "Your own list is empty."}</p>${left}<ul class="list">${rows.map(r => `<li><div class="row">${picture(r.product)}<div class="what"><h2>${r.n} × ${esc(r.wall ? "a planned wall" : of(r.product))}</h2><p>${esc(choiceSays(r) + extra(r))}</p></div></div></li>`).join("")}</ul>${off.length ? `<p class="hint">Without the pieces for the wall of ${esc(list(off))}.</p>` : ""}`
      + `<p class="acts"><button class="btn main" data-do="replace">${mine ? "Replace my list" : "Use this list"}</button>${mine ? '<button class="btn" data-do="add">Add to my list</button>' : ""}<button class="btn" data-do="keep">${mine ? "Keep mine" : "Leave it"}</button></p><p class="hint after">${mine ? "Replacing takes its printer and settings too; adding keeps yours." : "It brings its printer and settings too."}</p>`);
  }
  async function drawSee([product, ...choice]) {       // one product's assembly; for now what it is
    into(view("see"), `<h1 tabindex="-1">${esc(of(product))}</h1>`); let is = ""; try { await load([product]); } catch { /* said below */ } if (place()[0] !== "see") return; if (index && !index.products.some(p => p.id === product)) { leave(); return; }
    if (configs[product]) { const { calibers } = Parts.choices(configs[product]), [caliber, variant, front] = choice; is = choiceSays({ product, caliber: calibers.some(c => c.id === caliber) ? caliber : calibers[0].id, variant, front }); }
    into(view("see"), `<h1 tabindex="-1">${esc(of(product))}</h1><p class="lead">${esc(is || "Its parts didn’t come.")}</p><p class="acts">${is ? "" : again}<a class="btn" href="viewer.html#${esc(product)}">See it in 3D</a><a class="btn" href="#list">Go to the printing list</a></p>`);
  }

  // ------------------------------------------------------------------ the addresses
  const VIEWS = { list: "Printing list", guide: "Printing guide", share: "A shared printing list", see: "How it goes together" };
  function place() { const [name, ...rest] = location.hash.slice(1).split("/"); return Object.hasOwn(VIEWS, name) && (rest.length > 0) === (name === "share" || name === "see") ? [name, name === "see" ? rest.map(s => { try { return decodeURIComponent(s); } catch { return ""; } }) : rest.join("/")] : ["list"]; }
  const leave = () => { history.replaceState(null, "", "#list"); go(); };
  function go(first) {
    const [name, more] = place(); if (location.hash && name === "list" && location.hash !== "#list") history.replaceState(null, "", "#list");
    for (const v of Object.keys(VIEWS)) view(v).hidden = v !== name; document.title = `${VIEWS[name]} | Gun 3D`; copied = null;
    $("skip").textContent = name === "list" ? "Skip to the list" : "Skip to the text"; if (name === "share") drawShare(more); else if (name === "see") drawSee(more); draw();
    if (first !== true) { scrollTo(0, 0); const h = view(name).querySelector("h1"); if (h) h.focus({ preventScroll: true }); }
  }

  // ------------------------------------------------------------------ what the reader does
  const whereIs = el => { const row = el.closest("[data-row]"), piece = el.closest("[data-piece]"); return row && { row: row.dataset.row, piece: piece && piece.dataset.piece }; };
  function setTo(el, n) {                              // a row's number or a piece's; n: words, or how it changes
    const { row, piece } = whereIs(el), i = row.startsWith("wall:") ? row : rowAt(row); undo = copied = null;
    if (i === -1) { draw(); return; }                  // gone meanwhile, in another tab
    const had = piece ? (typeof i === "string" ? PrintList.wall(i.slice(5), configs).pieces : PrintList.row(i, configs)).find(p => p.key === piece).qty : PrintList.all()[i].n, to = n(had);
    if (piece) PrintList.setPiece(i, piece, to, configs); else PrintList.set(i, to); hand = el; draw();
  }
  const ACTS = {
    less: b => setTo(b, n => n - 1), more: b => setTo(b, n => n + 1),
    colours() { allColours = !allColours; draw(); },
    unfold(b) { const { row } = whereIs(b); if (!open.delete(row)) open.add(row); draw(); },
    remove(b) {                                        // the focus goes to the next row's, or to the one before it, or to the heading
      const li = b.closest("li"), all = [...$("rows").querySelectorAll("[data-row]")], at = all.indexOf(li), name = li.querySelector("h2").textContent; undo = copied = null; PrintList.remove(rowAt(whereIs(b).row)); draw();
      const near = [...all.slice(at + 1), ...all.slice(0, at).reverse()].find(x => x.isConnected); (near && near.querySelector("[data-do=remove], [data-do=wall]") || $("rows").querySelector("h1")).focus(); say(`${name} removed`);
    },
    wall(b) { PrintList.setWall(whereIs(b).row.slice(5), b.dataset.on !== "true"); },
    empty() { undo = PrintList.link(); copied = null; open.clear(); PrintList.replace({ rows: [] }, PrintList.settings()); $("rows").querySelector("[data-do=undo]").focus(); say("The list is empty now. Undo brings it back."); },
    undo() { const { list, settings } = PrintList.fromLink(undo); undo = null; PrintList.replace(list, settings); $("rows").querySelector("h1").focus(); say("The list is back."); },
    async share() {
      const url = location.href.split("#")[0] + "#share/" + PrintList.link(); let ok = true; try { await navigator.clipboard.writeText(url); } catch { ok = false; }
      copied = { ok, url }; draw(); say(ok ? "The address is copied." : "It couldn’t be copied by itself. The address is in a field."); const f = $("rows").querySelector(".share input"); if (f) { f.focus(); f.select(); }
    },
    print(b) { if (b.getAttribute("aria-disabled") !== "true") { location.hash = "guide"; return; } const s = PrintList.settings(), to = s.printer === null ? $("s-printer") : !s.bed ? $("panel").querySelector("[data-bed]") : $("panel").querySelector("[data-do=agree]"); if (to) to.focus(); },
    async again(b) {                                   // its button goes: the focus is on Print for the plates' own, else on the heading
      const plates = b.closest(".end"), [name, more] = place(), to = () => { if (!b.isConnected) (plates && $("panel").querySelector("[data-do=print]") || view(name).querySelector("h1")).focus({ preventScroll: true }); };
      failed.clear(); const done = name === "share" ? drawShare(more) : name === "see" ? drawSee(more) : draw(); to(); await done; if (document.activeElement === document.body) to();
    },
    keep: () => leave(),
    replace() { const { list, settings } = PrintList.fromLink(shared, configs); PrintList.replace(list, settings); undo = null; leave(); },
    add() { const { list } = PrintList.fromLink(shared, configs), full = list.rows.filter(r => PrintList.add(r) < 0).length; undo = null; leave(); say(full ? `The list is full: ${many(full, "row")} didn’t fit in it.` : "Added to your list."); },
  };
  document.querySelector("main").addEventListener("click", e => { const b = e.target.closest("button[data-do]"); if (b && b.dataset.do !== "print" && b.getAttribute("aria-disabled") === "true") return; if (b) ACTS[b.dataset.do](b); });
  const SETS = {
    printer(v) { const p = known(v); draft = null; PrintList.settings(p ? { printer: v, bed: p.bed, slicer: p.slicer } : { printer: v || null, bed: null }); },
    petg: v => PrintList.settings({ petg: v ? PrintList.order(configs, OWN).pieces.filter(p => p.material === "PLA").map(p => p.key) : [] }),
    colours: v => PrintList.settings({ colours: +v }), slicer: v => PrintList.settings({ slicer: v }), nozzle: v => PrintList.settings({ nozzle: v }), tests: (v, el) => PrintList.settings({ tests: el.checked }),
  };
  document.querySelector("main").addEventListener("change", e => {
    const el = e.target, { set, same, bed } = el.dataset; copied = null;
    if (set) SETS[set](el.value, el);
    else if (same) { const s = PrintList.settings().same, to = el.value; for (const k of Object.keys(s)) if (s[k] === same) s[k] = to; if (to === same) delete s[same]; else s[same] = to; for (const k of Object.keys(s)) if (s[k] === k) delete s[k]; PrintList.settings({ same: s }); }      // what was printed as this one goes along
    else if (bed) { draft = [...$("panel").querySelectorAll("[data-bed]")].map(i => i.value); const b = Printers.free(...draft.map(v => /^\s*\d+([.,]\d+)?\s*$/.test(v) ? +v.replace(",", ".") : NaN)); PrintList.settings({ bed: b }); if (b) draft = null; hand = el; draw(); }
    else if (el.dataset.do === "agree") { agreed = el.checked ? unfitKey() : ""; Site.keep.set("print.agreed", agreed || null); draw(); }
    else if (el.closest(".step")) setTo(el, () => el.value.replace(",", "."));
  });
  addEventListener("storage", e => { if (e.key === "print.agreed" || e.key === null) { agreed = Site.keep.get("print.agreed") || ""; draw(); } });
  document.addEventListener("printlist", draw); addEventListener("hashchange", go); $("skip").onclick = () => { const h = view(place()[0]).querySelector("h1"); if (h) { h.focus(); h.scrollIntoView({ block: "center" }); } };
  go(true);
  return { place, order: () => now.order, result: () => plates, agreed: () => !unfitKey() || agreed === unfitKey() };
})();
if (typeof module !== "undefined") module.exports = PrintPage;
