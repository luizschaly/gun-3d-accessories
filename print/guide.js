"use strict";
// The printing guide (#guide): what to get ready, the plates with their ticks and files, how each product goes together, and the files; and one product's assembly by itself (#see). print/page.js calls draw() and see() whenever something has changed, and gives what it knows (kit, s).
// The figures and the words are Order's, the outlines and the files Plates'. What is only the guide's, and is forgotten when the page closes: which categories are open, the file that is being made, and what is said of the last one
// Its controls have data-g, and what they do is in ACTS and SETS
const Guide = (() => {
  const { low, many, list, names, count, hm, gramsSay } = Order, FIRST = "first", open = new Map(); let kit = null, s = null, redraw = () => {}, job = null, made = null, copied = null, again = null, paper = false, one = null, added = "", at = "ready", peek = "";
  // open: by category, whether it is; FIRST: the first one of all is, until it is shut. job: {id, sig} of what is being made; made: {id, sig, ok, says} of the last, which is forgotten when the list is another. id: "all", a plate's key, or "again". again: {key: a plate's, piece, n}, what is asked for again. one: the choice that see() shows, and added what is said of adding it. at: the part that the reader is in. peek: a finished plate that is shown though they are hidden, for a link went to it
  const button = (g, id, text, busy, more = "", cls = "btn") => `<button class="${cls}" data-g="${g}"${id ? ` data-id="${esc(id)}"` : ""}${job ? ' aria-disabled="true"' : ""} ${more}>${job && job.id === (id || "all") ? busy : text}</button>`;
  const said = id => made && made.id === id ? `<p class="${made.ok ? "made" : "trouble made"}">${esc(made.says)}</p>` : "";
  const dot = color => `<i class="dot" style="background: ${esc(color)}"></i>`, link = (href, text) => `<a href="${esc(href)}">${esc(text)}</a>`, para = t => t ? `<p>${esc(t)}</p>` : "";
  const part = (k, title, html) => `<section class="part" data-k="${k}"><h2 tabindex="-1">${title}</h2><div>${html}</div></section>`;

  // The line that stays under the navbar: the four parts, and which of them the reader is in
  const PARTS = { ready: "Get ready", plates: "Print the plates", build: "Build", files: "Files" }, jumpHTML = () => `<nav class="jump" data-k="jump" aria-label="In this guide">${Object.entries(PARTS).map(([k, t]) => `<a href="#guide" data-g="part" data-part="${k}"${k === at ? ' aria-current="true"' : ""}>${t}</a>`).join("")}</nav>`;
  function mark() {                                    // the last part that has come up to the line; at the page's end the last of all
    const el = document.getElementById("view-guide"), line = el && !el.hidden && el.querySelector(".jump"); if (!line) return; const y = line.getBoundingClientRect().bottom + 60, root = document.documentElement, all = [...el.querySelectorAll(":scope > .part")], up = all.filter(p => p.getBoundingClientRect().top <= y);
    at = (scrollY > 0 && scrollY + innerHeight >= root.scrollHeight - 2 ? all.at(-1) : up.at(-1) || all[0]).dataset.k; for (const a of line.children) if (a.dataset.part === at) a.setAttribute("aria-current", "true"); else a.removeAttribute("aria-current");
  }

  // ------------------------------------------------------------------ 1. what to get
  // What a material usually takes, °C at the nozzle and on the bed, and how to treat it
  const HEAT = { PLA: ["200–220", "60"], PETG: ["230–250", "70–85"] }, CARE = { PETG: "Dry PETG strings less. Let the bed cool before you take the print off." };
  const OLD = { PLA: "planner.price.tray", PETG: "planner.price.petg" }, priceKey = m => "print.price." + m, price = m => Site.keep.get(priceKey(m)) ?? (OLD[m] && Site.keep.get(OLD[m])) ?? "";      // the prices that the viewer's planner kept are where it starts
  const buyList = ({ rows, extra, two }) => `<dl class="buy filament">${rows.map(f => `<div><dt>${dot(f.color)}${esc(`${f.material}, ${low(kit.shown(f.color))}`)}${f.none.length ? `<small>without ${esc(names(f.none))}: no estimate</small>` : ""}</dt><dd>${f.g} g</dd></div>`).join("")}`
    + `${two.length ? `<div><dt>A second colour<small>for the raised letters of ${esc(names(two.map(low)))}</small></dt><dd>no estimate</dd></div>` : ""}</dl><dl class="buy">${extra.map(r => `<div><dt>${esc(r.what)}${r.say ? `<small>${esc(r.say)}</small>` : ""}${r.care ? `<small class="warn">${esc(r.care)}</small>` : ""}</dt>${r.much ? `<dd>${esc(r.much)}</dd>` : ""}</div>`).join("")}</dl>`;
  function costHTML(rows) {
    const mats = [...new Set(rows.map(r => r.material))], typed = Object.fromEntries(mats.map(m => [m, price(m)])), c = Order.cost(rows, typed), wrong = mats.filter(m => String(typed[m]).trim() && Order.priceOf(typed[m]) === null);
    return `<fieldset class="prices${c && !wrong.length ? " priced" : ""}"><legend>What a kilo of filament costs you</legend>${mats.map(m => `<label>${esc(m)}<input type="text" inputmode="decimal" autocomplete="off" maxlength="8" data-g="price" data-id="${esc(m)}" value="${esc(typed[m])}" aria-describedby="g-cost"${wrong.includes(m) ? ' aria-invalid="true"' : ""}></label>`).join("")}<p class="hint${wrong.length ? " bad" : ""}" id="g-cost">${wrong.length ? "A price is a number above 0." : c ? `The filament of this order: <b>${c.sum.toFixed(2)}</b>${c.without.length ? `, without the ${esc(list(c.without))}` : ""}. <span class="screen">The prices stay in this browser.</span>` : "With a price, the guide adds up the order’s filament. It stays in this browser."}</p></fieldset>`;
  }
  function slicerSays() {                              // what goes for all plates, in words: the file with the files has it too
    const { slicer, nozzle, colours, bed } = s.settings, own = ThreeMF.PROVEN[slicer], name = kit.slicers[slicer], mats = [...new Set(s.plates.map(p => p.material))], leaves = s.plates.some(p => p.pieces.some(q => q.piece.yours && q.piece.profile)), changes = s.plates.some(p => p.change);
    return [`${s.layer ? `${s.layer} mm layers, a` : "A"} ${nozzle} mm nozzle. The site’s pieces are made to print without supports.${nozzle === "0.6" ? " No part was tried with a 0.6 mm nozzle." : ""}`,
      own.settings ? `Open a plate’s file in ${name}, with your own printer and filament chosen there. It sets the walls, solid layers, infill and brim of each piece.${leaves ? " Some pieces leave the walls and solid layers to you: their plates say so." : ""}` : `The files bring the shapes and their places, and no settings. Set what stands under each plate by hand, piece by piece.${slicer === "bambu" ? ` Nobody has tried these files in ${name} yet.` : ""}`,
      changes && (own.change ? colours > 1 ? "The filament change is in the files. It goes by itself if you set it so in the slicer." : "The filament change is in the files: the printer stops, and you put the second colour in." : "The files don’t have the filament change. The plates that need one say before which layer to add it."),
      bed.off.length && slicer !== "prusa" && `${slicer === "orca" ? `${name} moves a plate’s pieces together to the middle of the bed.` : "A slicer may move a plate’s pieces together to the middle of the bed."} Your printer can’t reach all of it: check that nothing lies on the hatched place before you print.`,
      ...mats.map(heatSays)].filter(Boolean);
  }
  const heatSays = m => [HEAT[m] && `${m} usually takes ${HEAT[m][0]} °C, and ${HEAT[m][1]} °C on the bed; your spool’s label goes first.`, CARE[m]].filter(Boolean).join(" ");
  function testsHTML() {
    const at = s.plates.flatMap((p, i) => p.tests ? [i] : []), plate = `The <a href="calibration/">calibration plate</a> tries some of the fits in several sizes, and says which number of the design to change.`;
    return `<h3>${at.length ? "Test pieces first" : "Untried fits"}</h3><p>No fit on this site has been printed yet. ${at.length ? `${at.length > 1 ? "Plates" : "Plate"} ${plateLinks(at)} ${at.length > 1 ? "have" : "has"} the test pieces: print them before the long ones, and compare each with what its plate says should happen. If one is too tight or too loose, stop there.` : s.settings.tests ? "This order has no test pieces: try its first pieces on each other before you print the rest." : "The test pieces are left out of this order. You can put them back on the printing list."} ${plate}</p>`;
  }
  const readyHTML = () => part("ready", "1. Get ready", `<h3>To buy, for the whole order</h3>${buyList(s.bill)}<p class="hint">Filament as the slicer counts it, without waste${s.brims ? "" : ", and not all of it with the brims"}. Add some to cords and foam for the cuts.${s.petg ? " It reckons with PLA where you print PETG instead." : ""}</p>`
    + `<p class="acts"><button class="more" data-g="copy">Copy the list</button>${copied && copied.ok ? "<span>Copied</span>" : ""}</p>${copied ? copied.ok ? "" : `<label class="copy">It couldn’t be copied by itself. Copy it here:<textarea readonly rows="6">${esc(copied.text)}</textarea></label>` : ""}${costHTML(s.bill.rows)}<h3>In the slicer</h3><div class="says">${slicerSays().map(para).join("")}</div>${testsHTML()}`);

  // ------------------------------------------------------------------ 2. the plates
  // A plate from above, its front at the bottom: the pieces' own outlines (Pack.path()) in their colours, each where it lies, its brim pale around it; and hatched, where the printer can't reach. The bed's border is drawn last, with room around it: a brim may go right up to it
  function bedSVG(plate, { w, d, off }, label) {
    const M = 2, grid = [...Array.from({ length: Math.ceil(w / 50) - 1 }, (_, i) => `M${50 * (i + 1)} 0V${d}`), ...Array.from({ length: Math.ceil(d / 50) - 1 }, (_, i) => `M0 ${d - 50 * (i + 1)}H${w}`)].join("");
    const hatch = ([a, b, c, e]) => { const W = c - a, H = e - b, y = d - e; let lines = ""; for (let k = 6; k < W + H; k += 6) lines += `M${a + Math.max(0, k - H)} ${y + Math.min(k, H)}L${a + Math.min(k, W)} ${y + Math.max(0, k - W)}`; return `<g class="barred"><rect x="${a}" y="${y}" width="${W}" height="${H}"/><path d="${lines}"/></g>`; };
    const piece = ({ piece: p, x, y, turn }) => { const o = Plates.shape(p); return o ? `<g class="piece" style="--c: ${esc(p.color)}" transform="translate(${x} ${+(d - y).toFixed(2)})${turn ? ` rotate(${-turn})` : ""}">${o.brim ? `<path class="brim" d="${o.brim}"/>` : ""}<path d="${o.path}"/></g>` : ""; };
    return `<svg class="bedmap" viewBox="${-M} ${-M} ${w + 2 * M} ${d + 2 * M}" role="img" aria-label="${esc(label)}"><rect class="table" width="${w}" height="${d}"/><path class="grid" d="${grid}"/>${off.map(hatch).join("")}${plate.pieces.map(piece).join("")}<rect class="rim" width="${w}" height="${d}"/></svg>`;
  }
  const handTable = rows => { const all = rows.some(r => r.infill !== null); return `<table class="hand"><caption>Set by hand</caption><thead><tr><th scope="col">Piece</th><th scope="col">Walls</th>${all ? '<th scope="col">Infill</th>' : ""}<th scope="col">Solid layers</th>${all ? '<th scope="col">Brim</th>' : ""}</tr></thead><tbody>${rows.map(r => `<tr><th scope="row">${esc(names(r.names))}</th><td>${r.walls}</td>${all ? `<td>${r.infill}\u00a0% ${r.infill < 100 ? "gyroid" : "rectilinear"}</td>` : ""}<td>${r.top} on top, ${r.bottom} below</td>${all ? `<td>${r.brim ? r.brim + "\u00a0mm" : "none"}</td>` : ""}</tr>`).join("")}</tbody></table>`; };
  function againHTML(p, key) {
    const all = Order.on(p); return `<div class="again" data-k="again"><label>Piece<select data-g="which">${all.map(o => `<option value="${esc(o.piece.key)}"${again.piece === o.piece.key ? " selected" : ""}>${esc(o.piece.title || o.piece.name)}</option>`).join("")}</select></label><label>How many<input type="text" inputmode="numeric" autocomplete="off" maxlength="2" data-g="number" value="${esc(again.n)}"></label>${button("reprint", "again", "Download them", "Making the file")}${said("again")}</div>`;
  }
  const hides = () => Site.keep.get("print.hide") === "on", hidden = key => !paper && hides() && PrintList.done(key) && peek !== key;      // the finished plates; on paper all are there
  function plateHTML(p, i) {
    const key = s.keys[i], n = i + 1, { g, t, none } = Order.figuresOf(p, s.settings.nozzle), brims = Order.on(p).filter(o => o.piece.brim).map(o => o.piece), hand = Order.byHand(p, s.settings), asks = again && again.key === key, change = Order.changeSays(p, s.settings, s.layer);
    const widths = [...new Set(brims.map(b => b.brim))].sort((a, b) => a - b), brim = brims.length ? `${widths.length > 1 ? `Brims of ${list(widths)}` : `Brim of ${widths[0]}`} mm, pale in the picture.` : "";
    return `<li data-k="${key}" data-plate="${i}" tabindex="-1"${hidden(key) ? " hidden" : ""}${PrintList.done(key) ? ' class="done"' : ""}>${bedSVG(p, s.settings.bed, `Plate ${n} from above, its front at the bottom`)}<h3><label class="tick"><input type="checkbox" data-g="done" data-id="${key}"${PrintList.done(key) ? " checked" : ""}><span>Plate ${n}<span class="sr"> is printed</span></span></label></h3>`
      + `<ul class="on">${Order.on(p).map(o => `<li><span>${o.n} ×</span> ${esc(o.piece.title || o.piece.name)}</li>`).join("")}</ul><p class="soft">${esc(`${p.material}, ${low(kit.shown(p.color))}${p.tests ? ", test pieces" : ""}`)}<br>about ${hm(t)}, ${gramsSay(g)}${none.length ? `, without ${esc(names(none))}: no estimate` : ""}</p>${change ? `<p class="change">${esc(change)}</p>` : ""}${para(brim)}${Order.notes(p.pieces.map(q => q.piece)).map(x => `<p class="note">${x.all ? "" : `<b>${esc(names(x.names))}.</b> `}${esc(x.note)}</p>`).join("")}${hand.length ? handTable(hand) : ""}`
      + `<p class="acts">${button("plate-file", key, "Download it", "Making the file", `aria-label="${job && job.id === key ? "Making the file of" : "Download"} plate ${n}"`, "more")}<button class="more" data-g="again" data-id="${key}" aria-expanded="${!!asks}">Print a piece again<span class="sr">, plate ${n}</span></button></p>${said(key)}${asks ? againHTML(p, key) : ""}</li>`;
  }
  function platesHTML() {
    const done = s.keys.filter(k => PrintList.done(k)).length, all = Order.figures(s.plates.flatMap(p => p.pieces.map(q => q.piece)), s.settings.nozzle);
    return part("plates", "2. Print the plates", `<p class="count"><b>${done} of ${many(s.plates.length, "plate")} done.</b>${PrintList.dropped() ? " The list was changed, so these are new plates, and the ticks of the old ones are gone." : ""}</p>${PrintList.dropped() ? '<p class="acts"><button class="more" data-g="dismiss">I’ve seen it</button></p>' : ""}<p class="hint">About ${hm(all.t)} and ${gramsSay(all.g)} in all. ${s.source ? `Hours and grams are ${esc(s.source)}, not timed prints.` : ""} The front of the bed is at the bottom.${s.settings.bed.off.length ? " Your printer can’t reach what is hatched." : ""}</p><label class="check finished"><span>Hide the finished plates</span><input type="checkbox" data-g="hide"${hides() ? " checked" : ""}></label>${s.keys.every(hidden) ? '<p class="none">All plates are finished, and hidden.</p>' : ""}`
      + `${s.unfit.length ? `<p class="trouble">Left out, too large for your bed: ${esc(names(s.unfit.map(u => count(u.piece.qty, u.piece.name, u.piece.title))))}.</p>` : ""}<ol class="plates${s.plates.some(p => Order.byHand(p, s.settings).some(r => r.infill !== null)) ? " wide" : ""}">${s.plates.map(plateHTML).join("")}</ol>`);
  }

  // ------------------------------------------------------------------ 3. putting it together
  const plateLinks = on => list(on.map(i => `<a href="#guide" data-g="to" data-n="${i}"${on.length > 1 && i !== on[0] ? ` aria-label="plate ${i + 1}"` : ""}>${i + 1}</a>`));
  // Where a step can be watched in 3D: #<product>/assemble/<caliber>/<variant>/<layers>/<flags>, the step as s<n>, counted from 1 through all that is assembled and carried (viewer/build.js reads it)
  const PAGE = "assemble", watch = ({ product, caliber, variant, front }, at, split) => `viewer.html#${[product, PAGE, caliber, variant, 1, [split && "split", front && front !== Object.keys(Parts.choices(kit.configs[product]).fronts)[0] && front, `s${at + 1}`].filter(Boolean).join()].filter(x => x !== "").map(encodeURIComponent).join("/").replace(/%2C/g, ",")}`;
  const goods = rows => rows.map(r => `<li>${esc(r.what)}${r.much ? `: ${esc(r.much)}` : ""}${r.say ? `: ${esc(r.say)}` : ""}${r.care ? `<span class="warn">${esc(r.care)}</span>` : ""}</li>`).join("");
  // A reader who went to a step in 3D comes back to it: which view, which link and what was open is kept in this tab until then. The viewer's "Guide" leads to it (viewer/build.js guideAt())
  const WATCHED = "print.watch"; let back = null; try { back = JSON.parse(sessionStorage.getItem(WATCHED)); } catch { /* no storage, or nothing of ours */ }
  function reopen() { if (back && back.at === location.hash) for (const [k, on] of back.open || []) open.set(k, on); else back = null; }
  function land(el) {
    const a = back && [...el.querySelectorAll(".steps a")].find(a => a.getAttribute("href") === back.step); if (!back) return; back = null; try { sessionStorage.removeItem(WATCHED); } catch { /* as above */ }
    if (a) { a.closest("details").open = true; a.scrollIntoView({ block: "center", behavior: "instant" }); a.focus({ preventScroll: true }); }
  }
  const isOpen = (key, first) => paper || (open.has(key) ? open.get(key) : first);
  function categoryHTML(c, sec, first, alone) {
    const shown = isOpen(c.key, first), { choice } = sec.members[0], warns = [...new Set(c.buy.map(r => r.care).filter(Boolean)), ...c.cuts.length ? [c.cuts[0].warn] : [], ...c.steps.filter(x => x.warn).map(x => `${x.title}: ${x.warn}`)], called = l => names(l.map(low)), pieces = c.pieces.filter(p => p.qty > 0);
    const absent = [c.large.length && `Too large for your bed, and not on the plates: ${called(c.large)}.`, !alone && c.left.length && `Not on your list: ${called(c.left)}. You can add ${c.left.length > 1 ? "them" : "it"} there.`, alone && c.pieces.some(p => !p.qty) && `Only if you want ${c.pieces.filter(p => !p.qty).length > 1 ? "them" : "it"}: ${called(c.pieces.filter(p => !p.qty).map(p => p.name))}.`].filter(Boolean).map(t => `<p class="absent">${esc(t)}</p>`).join("");
    const line = [alone ? pieces.length ? many(pieces.reduce((a, p) => a + p.qty, 0), "piece") : "" : Order.platesSay(c.on.map(i => i + 1)), c.steps.length && many(c.steps.length, "step")].filter(Boolean).join(", ");
    const print = alone ? pieces.length ? `<p>${esc(pieces.map(p => count(p.qty, p.name, p.title)).join(", "))}</p>` : "<p>Nothing to print for this.</p>" : c.on.length ? `<p>${c.on.length > 1 ? "Plates" : "Plate"} ${plateLinks(c.on)}</p>` : `<p>Nothing ${c.pieces.length ? "of this is on your plates" : "to print for this"}.</p>`;
    const cuts = c.cuts.length ? `<p>${esc(c.cuts[0].say)}</p><p>${c.cuts.map(x => `<a href="${esc(x.file)}" download>Cut sheet for ${esc(x.name)}</a>`).join(", ")}</p><p class="warn">${esc(c.cuts[0].warn)}</p>` : "";
    return `<div class="cat plate" data-k="${esc(c.key)}"><details data-cat="${esc(c.key)}"${shown ? " open" : ""}><summary><h4>${esc(c.category)}</h4><span>${esc(line)}</span></summary><ol class="three">`
      + `<li><h5>Acquiring materials</h5>${c.buy.length ? `<ul>${goods(c.buy)}</ul>${cuts}` : "<p>Nothing to buy for this but filament.</p>".replace(" but filament", pieces.length ? " but filament" : "")}</li><li><h5>Printing</h5>${print}${absent}${alone && pieces.length ? `<p class="acts"><button class="btn" data-g="add">Add to printing list</button>${added ? "<span>Added</span>" : ""}</p>` : ""}</li>`
      + `<li><h5>Assembling</h5>${c.steps.length ? `<ol class="steps">${c.steps.map(x => `<li><div><b>${esc(x.title)}</b>${para(x.say)}${x.warn ? `<p class="warn">${esc(x.warn)}</p>` : ""}</div><a href="${esc(watch(choice, x.at, sec.split))}" data-g="watch" data-id="${esc(choice.product)}">Watch it in 3D<span class="sr">: ${esc(x.title)}</span></a></li>`).join("")}</ol>` : "<p>No step of its own.</p>"}</li></ol></details>`
      + `<div class="shut">${absent}${warns.length ? `<ul class="warns">${warns.map(w => `<li>${esc(w)}</li>`).join("")}</ul>` : ""}</div></div>`;
  }
  function sectionHTML(sec, i, alone) {
    const { about, members, n } = sec, unit = low(about.unit), whole = Number.isInteger(n);
    const who = m => m.of.map(([k, wall]) => wall ? `${many(k, "drawer")} of ${low(wall)}` : members.length > 1 || m.of.length > 1 ? `${k} ×` : "").filter(Boolean).join(" and "), says = m => [who(m), Order.choiceSays(m.choice, kit.configs, kit.of)].filter(Boolean).join(who(m).endsWith("×") ? " " : ": ");
    return `<section class="product" data-k="${esc(sec.categories[0].key)}">${alone ? "" : `<header>${kit.picture(sec.product)}<div><h3>${esc(kit.of(sec.product))}${whole ? `, ${esc(count(n, unit))}` : ""}</h3>${members.map(m => `<p>${esc(says(m))}</p>`).join("")}</div></header>`}${about.note ? `<p class="hint untried">${esc(about.note)}</p>` : ""}<p class="readme">${link(Parts.folder(sec.product), "More about this product")}</p>${sec.buy.length ? `<ul class="gets">${goods(sec.buy)}</ul>` : ""}${sec.categories.map((c, k) => categoryHTML(c, sec, !i && !k, alone)).join("")}</section>`;
  }
  const buildHTML = (title, sections, alone) => part("build", title, `<p>No fit has been printed yet, so every step is how it should go, not how it went.</p>${sections.map((sec, i) => sectionHTML(sec, i, alone)).join("")}`);

  // ------------------------------------------------------------------ 4. the files
  function filesHTML() {
    const n = s.plates.length, on = s.plates.reduce((a, p) => a + p.pieces.length, 0), name = kit.slicers[s.settings.slicer], own = ThreeMF.PROVEN[s.settings.slicer].settings, repo = kit.repository(), tags = [...new Map(s.sections.filter(x => x.about.stl).map(x => [x.product, x.about.stl.split("/")[0]]))];
    return part("files", "4. Files", `<p>${n > 1 ? `${n + 1} files in one ZIP: a 3MF for each of the ${n} plates, and the list in words. The 3MFs hold ${many(on, "piece")}, each as often as you need it. ${own ? `They are for ${name}.` : "Any slicer opens them."}` : `One 3MF with ${many(on, "piece")}. ${own ? `It is for ${name}.` : "Any slicer opens it."}`}</p><p>${n > 1 ? "None of these plates" : "This plate"} has${n > 1 ? "" : "n’t"} been printed yet${s.plates.some(p => p.tests) ? ": start with the test pieces" : ""}.</p><p class="acts">${mainButton()}</p>${said("all")}`
      + `${repo && tags.length ? `<p>For the parts as STL files, one by one, see the releases on GitHub: ${tags.map(([p, tag]) => link(`https://github.com/${repo}/releases/tag/${tag}`, kit.of(p))).join(", ")}.</p>` : ""}`);
  }
  const mainButton = () => button("files", "", made && made.id === "all" && made.again ? "Try again" : s.plates.length > 1 ? "Download the files" : "Download the file", "Making the files", "", "btn main big");

  // ------------------------------------------------------------------ all of it
  // state: {order, result, settings, says, ready, retry}: PrintList.order()'s and Plates' result, and the page's verdict on them
  function draw(el, withKit, state) {
    kit = withKit; redraw = () => draw(el, withKit, state); const { order, result, says, ready, retry } = state, settings = PrintList.settings();
    late(); if (made && made.sig !== sigOf()) made = null;      // what is said of a file is said of the list it was made for
    if (!ready) { s = null; kit.into(el, `<h1 tabindex="-1">Printing guide</h1><p class="lead">${esc(says)}</p><p class="acts">${retry ? kit.again : ""}<a class="btn${retry ? "" : " main"}" href="#list">Go to the printing list</a></p>`); return; }
    const rows = PrintList.all(), { plates, unfit } = result, goods_ = [...new Set(rows.filter(r => r.n && kit.configs[r.product]).map(r => r.product))], lie = plates.flatMap(p => p.pieces.map(q => q.piece)), sections = Order.sections(rows, kit.configs, { plates, unfit, pieces: order.pieces }), sources = [...new Set(sections.map(x => x.about.source).filter(Boolean))];
    s = { settings, plates, unfit, sections, keys: Order.keys(plates), layer: Order.layerOf(goods_, kit.configs, settings.nozzle), source: list(sources), brims: sections.every(x => x.about.brims), petg: order.pieces.some(p => order.changed.has(p.key)), bill: { rows: Order.filament(lie, settings.nozzle), two: Order.second(lie), extra: Order.shopping(rows, kit.configs, order.pieces, settings.tests) } };
    reopen(); kit.into(el, `<div class="opening"><div><h1 tabindex="-1">Printing guide</h1><p class="lead">${esc(printerSays())}. <a href="#list">Change</a></p></div><div>${mainButton()}${said("all")}</div></div>${jumpHTML()}${readyHTML()}${platesHTML()}${buildHTML("3. Build", s.sections)}${filesHTML()}`); land(el); mark();
  }
  const printerSays = () => { const { nozzle, colours, bed } = s.settings; return `${kit.printer() || `A bed of ${bed.w} × ${bed.d} mm, ${bed.h} high`}, ${nozzle} mm nozzle, ${colours > 1 ? `${colours} colours` : "one colour"} at a time`; };

  const takes = f => f ? [f.g !== null && gramsSay(f.g), f.t !== null && hm(f.t)].filter(Boolean).map(t => `, ${t}`).join("") : "";      // ", 38 g, 6 h 26 min"
  // One product by itself, as it was chosen: what it takes, and how it goes together. It is on no plate, and nothing of the list changes but by its button
  function see(el, withKit, choice, gone = "") {        // gone: the caliber that the address names and the product hasn't
    kit = withKit; redraw = () => see(el, withKit, choice, gone); s = null; if (JSON.stringify(one) !== JSON.stringify(choice)) { one = choice; added = ""; } const { product } = choice, cfg = kit.configs[product], path = Parts.folder(product), about = Parts.about(cfg, choice), { nozzle } = PrintList.settings(), row = { ...choice, n: 1 }, own = Parts.listed(cfg, choice), mine = PrintList.all().find(r => ["product", "caliber", "variant", "front"].every(k => (r[k] || "") === (own[k] || "")));
    const all = [...Parts.pieces(cfg, path, choice).filter(p => !p.once), ...Parts.wall(cfg, path, 1)], titles = Parts.titles(all), pieces = all.map((p, i) => ({ ...p, title: titles[i] })).filter(p => p.qty), lie = pieces.flatMap(p => Array(p.qty).fill(p)), unit = low(about.unit), bill = { rows: Order.filament(lie, nozzle), two: Order.second(lie), extra: Order.shopping([row], kit.configs, pieces, false, true) };
    reopen(); kit.into(el, `<h1 tabindex="-1">${esc(kit.of(product))}</h1><p class="lead">${esc(Order.choiceSays(choice, kit.configs, kit.of))}</p>${gone && !Parts.anyCaliber(cfg, choice) ? `<p class="gone">The link asks for the caliber ${esc(gone)}, which isn’t on the site. This is ${esc(Parts.choices(cfg).calibers.find(c => c.id === choice.caliber).name)} instead.</p>` : ""}<p class="acts"><button class="btn main" data-g="add">Add to printing list</button><a class="btn" href="viewer.html#${esc(product)}">See it in 3D</a><a class="btn" href="#list">Go to the printing list</a></p><p class="made">${esc(added || (mine && mine.n ? `It is on your printing list, ${mine.n} ×.` : ""))}</p>`
      + part("takes", "What it takes", `<h3>To buy, for one ${esc(unit)}</h3>${buyList(bill)}<p class="hint">With a ${nozzle} mm nozzle. ${about.source ? `Grams and times are ${esc(about.source)}, ${about.brims ? "with the brims, without waste" : "without brims and waste"}.` : ""}</p><h3>To print</h3>${para(Parts.stackSays(cfg, choice))}<ul class="toprint">${pieces.map(p => `<li>${dot(p.color)}<div><b>${esc(count(p.qty, p.name, p.title))}</b><span>${esc(`${p.material}, ${low(kit.plainName(p.color))}${takes(p.figures[nozzle])}${p.qty > 1 && takes(p.figures[nozzle]) ? " each" : ""}`)}</span>${Order.notes([p]).map(x => para(x.note)).join("")}</div></li>`).join("")}</ul><p class="hint">On the printing list these come together with everything else you print, on full plates for your printer, with the test pieces.</p>`)
      + buildHTML("How it goes together", Order.sections([row], kit.configs, { plates: null, pieces }), true) + ownFiles(cfg, choice, about)); land(el);
  }
  // What the site's files leave to the reader: the walls and solid layers of those that are marked so, with their numbers; and for a 0.6 mm nozzle the walls of the others, which are counted for 0.4 mm
  function setSays(plates) {
    const { nozzle } = PrintList.settings(), yours = plates.filter(p => p.yours), by = new Map(), fewer = new Map();
    for (const p of yours) for (const q of p.sets) { const says = `${many(ThreeMF.wallsOf(q, nozzle), "wall")}, ${q.top} solid layers on top and ${q.bottom} below`; by.set(says, [...new Set([...by.get(says) || [], low(p.name)])]); }
    for (const q of plates.filter(p => !p.yours).flatMap(p => p.sets)) if (ThreeMF.wallsOf(q, nozzle) !== q.walls) fewer.set(q.walls, ThreeMF.wallsOf(q, nozzle));
    return [by.size && `Set the walls and the solid layers yourself: ${[...by].map(([says, of]) => (by.size > 1 || yours.length < plates.length ? `for ${names(of)} ` : "") + says).join("; ")}. ${yours.length < plates.length ? "The other files have them; these" : "The files"} bring only the infill and the brims.`, fewer.size && `The files have the walls for a 0.4 mm nozzle: with ${nozzle} mm set ${[...fewer].map(([a, b]) => `${b} where they have ${a}`).join(", and ")}.`].filter(Boolean).map(t => `<p class="set">${esc(t)}</p>`).join("");
  }
  // The product's own files, for who wants one of them and no list: each plate as the site laid it out, whatever the reader's printer is; and the test pieces, which are on no list of what it takes
  function ownFiles(cfg, choice, about) {
    const { plates, cut, settings } = Parts.files(cfg, choice), repo = kit.repository(), tests = plates.filter(p => p.once), rest = plates.filter(p => !p.once), load = (file, name) => `<a href="${esc(file)}" download aria-label="Download ${esc(name)}">Download</a>`;
    const rows = l => `<ul class="toprint own">${l.map(p => `<li><div><b>${esc(p.name)}</b><span>${esc(p.material)}${p.bed ? `, for a bed of ${p.bed[0]} × ${p.bed[1]} mm` : ""}${esc(takes(p.figures[PrintList.settings().nozzle]))}</span>${para(p.say)}</div>${load(p.file, p.name)}</li>`).join("")}</ul>`;
    return part("files", "Files", `<p>The site’s own plates, a 3MF project for PrusaSlicer each${plates.some(p => p.yours) ? "" : ", with the brims and settings of its pieces"}. Your printer and filament are chosen there. No plate has been printed yet.</p>${setSays(plates)}<p class="hint">On the printing list the same pieces are laid out for your own printer and slicer, as often as you need them.</p>`
      + `${tests.length ? `<h3>Test pieces first</h3><p>No fit has been tried in print. Print these before the long ones, once, and compare each with what stands beside it.</p>${rows(tests)}<h3>What it is made of</h3>` : ""}${rows(rest)}${cut ? `<h3>On paper</h3><ul class="toprint own"><li><div><b>Cut sheet for the foam</b><p>Print it at 100 %.</p></div>${load(cut, "the cut sheet for the foam")}</li></ul>` : ""}`
      + `<h3>In another slicer</h3><div class="says">${[settings ? `It opens the parts without their settings. Set them there: ${settings}.` : "It opens the parts without their settings. Take the walls, infill and brims from the guide of your printing list: it has them under each plate.", ...[...new Set(plates.map(p => p.material))].map(heatSays)].map(para).join("")}</div>${repo && about.stl ? `<p>${link(`https://github.com/${repo}/releases/download/${about.stl}`, "The parts as STL files")}, one ZIP from the project’s releases on GitHub: every part as it prints, the test pieces too.</p>` : ""}`);
  }

  // ------------------------------------------------------------------ making files
  const sigOf = () => PrintList.link(), sizeSay = b => b < 1e5 ? `${Math.max(1, Math.round(b / 1000))} KB` : `${(b / 1e6).toFixed(1)} MB`;
  function save({ name, data }) { const a = document.createElement("a"), url = URL.createObjectURL(new Blob([data], { type: name.endsWith(".zip") ? "application/zip" : "model/3mf" })); a.href = url; a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(url), 60000); }
  // The list was changed while its files were made: they are of no use any more
  function late() { if (!job || job.sig === sigOf()) return false; made = { id: job.id, sig: sigOf(), ok: false, says: "The list was changed meanwhile, so nothing was downloaded." }; job = null; kit.say(made.says); return true; }
  // what(): {plates, name, texts, first, of, as: its name if it is one file}, or a promise of it. One at a time; a change of the list ends it
  async function make(id, what) {
    if (job) return; const mine = job = { id, sig: sigOf() }, { slicer, nozzle, printer } = s.settings; made = null; kit.say(id === "all" ? "Making the files" : "Making the file"); redraw(); let plates = [];
    try {
      const w = await what(); plates = w.plates; const f = await Plates.files({ plates, name: w.name, texts: w.texts, settings: { slicer, nozzle, printer, first: w.first || 0, of: w.of || plates.length } }); if (job !== mine) return; if (late()) { redraw(); return; }
      const name = f.count === 1 && w.as || f.name; save({ name, data: f.data }); made = { id, sig: mine.sig, ok: true, says: `${name}, ${sizeSay(f.data.length)}${f.count > 1 ? `, with ${f.count} files in it` : ""}. It goes to your downloads.` };
    } catch (e) {
      if (job !== mine) return; if (late()) { redraw(); return; } const whose = e.lost ? [...new Set(plates.flatMap(p => p.pieces.filter(q => e.lost.includes(q.piece.mesh.archive)).flatMap(q => (q.piece.of || { product: [] }).product)))] : [];
      made = { id, sig: mine.sig, ok: false, again: true, says: whose.length ? `The shapes of ${list(whose.map(n => "the " + low(n)))} didn’t come. Nothing was downloaded.` : `The files couldn’t be made: ${String(e.message || e).replace(/'/g, "’")}. Nothing was downloaded.` };
    }
    job = null; kit.say(made.says); redraw();
  }
  function wordsOf() {                                 // the list in words, for the ZIP
    const all = PrintList.all(), walls = Order.wallNames(all), rows = all.map((r, i) => r.n && kit.configs[r.product] && `${r.n} × ${walls[i] || kit.of(r.product)}: ${Order.choiceSays(r, kit.configs, kit.of)}`).filter(Boolean); return Order.text({ rows, printer: printerSays(), plates: s.plates, unfit: s.unfit, settings: s.settings, bill: s.bill, layer: s.layer, source: s.source, says: slicerSays() }, kit.shown);
  }
  const pieceOf = () => { const p = s.plates[s.keys.indexOf(again.key)], all = p ? Order.on(p) : []; return (all.find(o => o.piece.key === again.piece) || all[0] || {}).piece; };
  const ACTS = {
    files: () => make("all", () => ({ plates: s.plates, name: Order.ZIP, texts: [{ name: Order.TITLE, text: wordsOf() }] })),
    "plate-file"(b) { const i = s.keys.indexOf(b.dataset.id); make(b.dataset.id, () => ({ plates: [s.plates[i]], first: i, of: s.plates.length })); },
    again(b) { const key = b.dataset.id, p = s.plates[s.keys.indexOf(key)]; again = again && again.key === key ? null : { key, piece: Order.on(p)[0].piece.key, n: "1" }; if (made && made.id === "again") made = null; redraw(); },
    reprint() { const p = pieceOf(), n = +again.n, name = `again-${n}-${(p.title || p.name).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")}`; make("again", async () => ({ plates: await Plates.again(p, n, s.settings.bed), name: name + ".zip", as: name + ".3mf" })); },
    async copy() {
      const text = ["To buy", "", ...Order.buyText(s.bill, kit.shown)].join("\n"); let ok = true; try { await navigator.clipboard.writeText(text); } catch { ok = false; }
      copied = { ok, text }; redraw(); kit.say(ok ? "The list is copied." : "It couldn’t be copied by itself. It is in a field."); const f = document.querySelector("#view-guide .copy textarea"); if (f) { f.focus(); f.select(); }
    },
    to(a, e) { e.preventDefault(); const li = document.querySelector(`#view-guide [data-plate="${a.dataset.n}"]`); if (li) { if (li.hidden) { peek = li.dataset.k; redraw(); } li.scrollIntoView({ block: "start" }); li.focus({ preventScroll: true }); } },
    watch(a) { try { sessionStorage.setItem(WATCHED, JSON.stringify({ at: location.hash, product: a.dataset.id, step: a.getAttribute("href"), open: [...open, ...[...document.querySelectorAll(".view:not([hidden]) details[data-cat]")].map(d => [d.dataset.cat, d.open])] })); } catch { /* no storage: the way back leads to the product's own page */ } },
    part(a, e) { e.preventDefault(); const h = document.querySelector(`#view-guide > [data-k="${a.dataset.part}"] > h2`); if (h) { h.parentElement.scrollIntoView({ block: "start" }); h.focus({ preventScroll: true }); mark(); } },
    dismiss() { PrintList.dropped(false); const h = document.querySelector('#view-guide > [data-k="plates"] > h2'); if (h) h.focus({ preventScroll: true }); },
    add() { const i = PrintList.add({ ...Parts.listed(kit.configs[one.product], one), n: 1 }); added = i < 0 ? "Your printing list is full, so it wasn’t added." : `Added. It is on your printing list, ${PrintList.all()[i].n} ×.`; kit.say(added); redraw(); },
  };
  const SETS = {
    done(el) {                                         // a plate that is hidden by its tick gives the focus to the next one that isn't, else to the switch
      const li = el.closest("li"); peek = ""; PrintList.done(el.dataset.id, el.checked); if (!li.hidden) return; const all = [...li.parentElement.children], i = all.indexOf(li), next = [...all.slice(i + 1), ...all.slice(0, i).reverse()].find(x => !x.hidden); (next || document).querySelector(next ? "[data-g=done]" : "#view-guide [data-g=hide]").focus({ preventScroll: true });
    },
    hide(el) { peek = ""; Site.keep.set("print.hide", el.checked ? "on" : null); redraw(); }, price(el) { Site.keep.set(priceKey(el.dataset.id), el.value.trim()); redraw(); },
    which(el) { again.piece = el.value; }, number(el) { again.n = String(Math.min(99, Math.max(1, Math.trunc(+el.value.replace(",", ".")) || 1))); el.value = again.n; redraw(); },
  };
  if (typeof document !== "undefined") {
    const main = document.querySelector("main"), of = e => e.target.closest("[data-g]");
    main.addEventListener("click", e => { const b = of(e); if (b && ACTS[b.dataset.g] && b.getAttribute("aria-disabled") !== "true") ACTS[b.dataset.g](b, e); });
    main.addEventListener("change", e => { const el = of(e); if (el && SETS[el.dataset.g]) SETS[el.dataset.g](el); });
    main.addEventListener("toggle", e => { const { cat } = e.target.dataset, first = cat && e.target === main.querySelector(".view:not([hidden]) details[data-cat]"); if (cat && !paper && e.target.open !== isOpen(cat, first)) open.set(cat, e.target.open); }, true);
    document.addEventListener("printlist", () => { copied = null; }, true);
    let due = false; const soon = () => { if (!due) { due = true; requestAnimationFrame(() => { due = false; mark(); }); } }; addEventListener("scroll", soon, { passive: true }); addEventListener("resize", soon);
    const onPaper = on => () => { paper = on; if (/^#(guide|see)\b/.test(location.hash)) redraw(); }; addEventListener("beforeprint", onPaper(true)); addEventListener("afterprint", onPaper(false));      // on paper all is open
  }
  return { draw, see, watch };
})();
if (typeof module !== "undefined") module.exports = Guide;
