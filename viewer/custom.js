"use strict";
// Custom size: an ammo type and a size or a count, and the insert, drawer or pocket holder for it, live, with its STL files. fit.js does the sums, make.js the shapes, in a worker of its own; here is the page: its fields, what it says, the model, the files.
// Which of the three a product has is its "custom" in products.json. The calibers are those of calibers.json. Address: custom/<caliber>/, then 90x255,50 (an insert), 12 (a pocket holder) or Fit.match().text() (drawers).
//   Custom.enter(address), Custom.leave(), Custom.pick(id)   the page comes, goes, another caliber
//   Custom.grab(e), Custom.hover(e), Custom.swing()          the drawer or the cap under the pointer (parts.js); out or in, by key
//   Custom.plan    the sums of what stands in the fields, null where that is wrong; Custom.shown: of the model on show; Custom.idle: no typing and no model is waited for; Custom.out: how far the drawer or the cap is, mm; Custom.slides: what the O key does, in words
const Custom = (() => {
  const REST = { plan: 150, wrong: 700, busy: 400, said: 900 };      // ms after the last key: a new plan; what is wrong is said, for a number may be half typed; a model that takes so long is said to; what is read out
  const field = (id, label, unit = "") => ({ id, label, unit }), MULTIPLE = field("multiple", "Multiple of");
  const KINDS = {                                      // usual: at first; thing: what its size is of; whole: what one gets
    insert: { usual: { width: "90", depth: "255", multiple: "50" }, thing: "Insert", whole: "insert", fields: () => [field("width", "Box inside, width", "mm"), field("depth", "Box inside, depth", "mm"), MULTIPLE] },
    drawer: { usual: { by: "count", count: "50", multiple: "50" }, thing: "Frame", whole: "drawer", hint: "pull the drawer by its front", key: "Drawer out or in", fields: raw => raw.by === "count" ? [field("count", "Rounds"), MULTIPLE] : [field("width", "Outside, width", "mm"), field("depth", "Outside, depth", "mm"), field("height", "Outside, height", "mm"), MULTIPLE] },
    pocket: { usual: { count: "12" }, thing: "Pocket holder", whole: "pocket holder", hint: "pull the cap up or down", key: "Cap off or on", fields: () => [field("count", "Rounds")] },
  };
  const OUT = "To take the drawer out, push it in a little, press both tongues in and pull.", CLIPS = "The two clips join frames of the same size. They go in from the front, until they are flush, while the drawers are out.", UNPRINTED = "None of this has been test-printed: every fit is an estimate. Print one before you need more.";
  const LOOKS = { insert: null, drawer: null, box: null, cap: "#C9CDD0", frame: "#3B4043", clip: "#C9CDD0" };      // null: in the caliber's colour

  let table = null, here = null, at = 0;                // here: {product, kind, id, raw: what stands in the fields, edited: by hand, since drawer has it, drawer: the input of the drawer on show, ways: what the fields of the other way held, left: what of the link couldn't be read or made, match}; at: counts the times the page came and went
  let plan = null, wrong = {}, error = "", soon = 0, later = 0, telling = 0;      // wrong: field -> words; error: of the whole
  const kind = () => KINDS[here.kind], calOf = id => table.find(c => c.id === id), on = () => mode === "custom" && !!here && here.product === PRODUCT.id;
  const num = x => String(+x.toFixed(1)), sizes = list => list.map(num).join(" × ");

  // ------------------------------------------------------------------ the page comes and goes
  const calibers = async () => table ||= parseJSON(await readRoot("calibers.json")).calibers;
  async function enter(hash) {
    const me = ++at; if (here?.product !== PRODUCT.id) here = plan = null; notes(); $("xone").classList.add("blank");
    for (const id of ["xname", "xsay"]) $(id).textContent = ""; status("Loading…");
    try { await calibers(); } catch (e) { if (me === at) loadFailed(e, () => enter(hash)); return; }
    if (me !== at || mode !== "custom") return; status("");
    const [, id, ...rest] = plainHash(hash).split("/"), chosen = cal && calOf(cal.id) ? cal.id : table[0].id;
    if (id || !here) { here = { product: PRODUCT.id, kind: PRODUCT.custom, id: calOf(id) ? id : chosen, raw: {}, left: [], match: Fit.match(table) }; if (id && !calOf(id)) here.left.push(quoted(id)); link(rest.join("/")); } else here.id = chosen;
    $("xcals").replaceChildren(...table.map(c => calButton(c, c.name, () => choose(c.id)))); $("xcals").classList.remove("ready");
    open = 1; choose(here.id, true); hint(here.kind, kind().hint && !TOUCH ? `Drag to turn it, ${kind().hint}` : kind().hint ? `${kind().hint[0].toUpperCase()}${kind().hint.slice(1)}` : HINTS.custom);
  }
  function leave() {
    at++; clearTimeout(soon); clearTimeout(later); clearTimeout(telling); soon = later = 0; want = null; quiet(); if (!busy) end(); if (!model) return;
    drop(model); model = null; canvas.style.cursor = ""; if (mode === "custom") items = [];
  }
  const quoted = t => `“${t.length > 40 ? t.slice(0, 40) + "…" : t}”`;
  function link(text) {                                // the rest of an address: what can't be read has its usual value, and is said
    const { usual } = kind(), k = here; k.raw = { ...usual };
    if (k.kind === "drawer") { k.left.push(...k.match.load(text).map(quoted)); return; }
    if (!text) return; const [first, multiple, ...more] = text.split(","), [width, depth, ...sides] = first.split("x"), given = k.kind === "insert" ? { width, depth, multiple } : { count: first }, { bad = {} } = Fit.read(k.kind, given);
    for (const f of Object.keys(given)) if (bad[f]) k.left.push("the " + f); else k.raw[f] = given[f];
    k.left.push(...[...sides, ...more, ...(k.kind === "pocket" && multiple !== undefined ? [multiple] : [])].map(quoted));
  }
  function save() {
    const { kind: k, id, match } = here, to = text => setAddress(withProduct(`custom/${id}${text && "/" + text}`));
    if (k === "drawer") return to(match.text());       // nothing as long as nobody set a size
    const { input } = Fit.read(k, here.raw); if (input) to(k === "insert" ? `${input.width}x${input.depth},${input.multiple}` : input.count);
  }

  // ------------------------------------------------------------------ the fields
  const asRaw = input => Object.fromEntries(Object.entries(input).filter(([k]) => k !== "follows").map(([k, v]) => [k, String(v)]));
  function choose(id, same) {                           // another caliber: the same box or count; a drawer's own size, the one it follows, or the usual count
    if (!same && id === here.id) return; settle(); const k = here; k.id = id;
    if (k.kind === "drawer") { k.drawer = k.match.of(id).input || Fit.read("drawer", kind().usual).input; k.raw = asRaw(k.drawer); k.edited = false; k.ways = {}; }
    if (set.calibers.some(c => c.id === id)) select(id, true); tint(calOf(id).color); for (const b of $("xcals").children) press(b, b.dataset.id === id);
    wrong = {}; error = ""; fields(); apply(true);
  }
  const settle = () => { if (soon || later) apply(true); };      // what was typed a moment ago counts
  function fields() {                                  // drawn again only where there are others, so that a finger stays on its field
    const { raw } = here, list = kind().fields(raw), key = list.map(f => f.id).join(), el = $("xfields"); $("xbyl").hidden = here.kind !== "drawer"; if (raw.by) $("xby").value = raw.by;
    if (el.dataset.key !== key) { el.dataset.key = key; el.innerHTML = list.map(f => `<div class="input"><label for="x-${f.id}">${f.label}</label><small class="bad" id="xe-${f.id}"></small><div><input id="x-${f.id}" data-f="${f.id}" inputmode="${f.unit ? "decimal" : "numeric"}" autocomplete="off" enterkeyhint="done" maxlength="12" aria-describedby="xe-${f.id}"><span aria-hidden="true">${f.unit}</span></div></div>`).join(""); }
    for (const f of list) $("x-" + f.id).value = raw[f.id]; sync(); mark();
  }
  function mark() {                                    // what is wrong stands in the field, in its label's place
    for (const i of $("xfields").querySelectorAll("input")) { const w = wrong[i.dataset.f] || ""; if ($("xe-" + i.dataset.f).textContent !== w) $("xe-" + i.dataset.f).textContent = w; i.labels[0].classList.toggle("sr", !!w); i.setAttribute("aria-invalid", !!w); } }
  $("xfields").oninput = e => {
    const f = e.target.dataset.f; if (!on() || !f) return; here.raw[f] = e.target.value; here.edited = true; here.ways = {}; here.left = [];
    clearTimeout(soon); clearTimeout(later); soon = setTimeout(() => apply(false), REST.plan); later = setTimeout(() => apply(true), REST.wrong);
  };
  $("xfields").onchange = () => { if (on()) settle(); };
  $("xfields").onkeydown = e => { if (e.key === "Enter") { settle(); e.target.blur(); } };
  $("xfields").onclick = e => { const i = e.target.closest(".input")?.querySelector("input"); if (i && e.target !== i) i.focus(); };
  $("xby").onchange = () => {                           // the same drawer, said the other way: nothing changes until something is typed
    if (!on()) return; const k = here, by = $("xby").value; settle();
    if (plan) k.ways[k.raw.by] = k.raw;
    else { k.edited = false; k.ways = { [k.drawer.by]: asRaw(k.drawer) }; apply(true); }      // what was wrong goes: the last drawer that was right is the one on show, as it was typed
    k.raw = k.ways[by] || otherWay(by); fields(); say();
  };
  function otherWay(by) {
    const multiple = String(here.drawer.multiple); if (by === "count") return { by, count: plan ? String(plan.count) : kind().usual.count, multiple };
    const { width, depth, height } = here.drawer, [w, d, h] = (plan ? plan.size : [width, depth, height]).map(x => x === undefined ? "" : num(x)); return { by, width: w, depth: d, height: h, multiple };
  }

  // What stands in the fields, worked out. rested: nobody is typing, so what is wrong is wrong
  function apply(rested) {
    clearTimeout(soon); soon = 0; const k = here, c = calOf(k.id), drawer = k.kind === "drawer";
    const { input, bad = {} } = drawer && !k.edited ? { input: k.drawer } : Fit.read(k.kind, k.raw), made = input && Fit.plan(k.kind, input, c);
    if (!made || made.error) {
      if (!rested) return; clearTimeout(later); later = 0; wrong = bad; error = made ? made.error : ""; plan = null; stop(); mark();
      if (error || Object.keys(bad).some(f => k.raw[f].trim())) blank(); if (made) save(); say(); return;      // an empty field is one that isn't filled in yet: the model stays
    }
    clearTimeout(later); later = 0; wrong = {}; error = ""; mark(); plan = made;
    if (drawer && k.edited) { k.match.set(k.id, input); k.drawer = k.match.of(k.id).input; k.edited = false; }
    save(); ask({ plan, key: JSON.stringify([k.product, k.id, input]) }); say();
  }

  // ------------------------------------------------------------------ what it says
  const chosen = () => {                                // the printer of the printing list, or null
    const { printer, bed } = PrintList.settings(), known = Printers.LIST.find(p => p.id === printer); return known ? { name: known.name, bed: known.bed } : bed ? { name: "printer", bed } : null;
  };
  const warning = words => `<p class="warn">${icon("alert")}<span>${esc(words)}</span></p>`;
  function say() {
    sayWhat(); sayMore(); if (plan) saySize(); notes();
    clearTimeout(telling); telling = setTimeout(() => { const t = spoken(); if ($("xsaid").textContent !== t) $("xsaid").textContent = t; }, REST.said);      // read out once all is still
  }
  function sayWhat() {                                 // what it is, or what is wrong
    const c = calOf(here.id), title = $("xname"), gone = !plan && (error || !items.length), broken = error === BROKEN;
    const name = plan ? `${plural(plan.count, "round")} of ${c.name}` : !gone ? title.textContent : broken ? c.name : `No ${kind().whole} like this`;
    title.style.minHeight = plan ? "" : title.style.minHeight || title.getBoundingClientRect().height + "px"; title.textContent = name;
    $("xbad").hidden = !error; if (error) fill($("xbad"), `${icon("alert")}<span>${esc(error)}</span>`);
    $("xone").classList.toggle("gone", !plan); $("xone").parentNode.classList.toggle("stuck", !plan);
    $("xagain").hidden = !broken; $("xdown").hidden = broken;
  }
  function sayMore() {                                 // what was left out of the link, what comes of the input, whose size a drawer has
    const of = here.kind === "drawer" ? here.match.of(here.id) : {}, match = of.says || (of.leader === here.id ? "The other calibers’ drawers take this size." : "");
    const sums = plan ? [...plan.says, ...(model && model.plan === plan ? model.says : [])].map(t => `<p class="say sum">${esc(t)}</p>`) : [...$("xsay").querySelectorAll(".sum")].map(e => e.outerHTML);
    const left = here.left.length ? [warning(`Couldn’t read this in the link, so it was left out: ${here.left.join(", ")}.`)] : [];
    const back = of.own && of.leader ? ['<button class="btn" id="xmatch">Match the others</button>'] : [];
    refresh("xsay", [...left, ...sums, ...(match ? [`<p class="say">${esc(match)}</p>`] : []), ...back].join(""));
    if ($("xmatch")) $("xmatch").onclick = () => { here.match.follow(here.id); here.left = []; const had = document.activeElement === $("xmatch"); choose(here.id, true); if (had) Card.focus(); };
  }
  function saySize() {                                 // how large it is, and the printer's bed
    const printer = chosen(), warn = printer && Fit.bed(plan, printer); $("xbed").className = warn ? "warn" : ""; $("xone").classList.toggle("chosen", !!printer);
    $("xsize").textContent = Site.units(`${kind().thing} ${sizes(plan.size)} mm`);
    refresh("xbed", warn ? `${icon("alert")}<span>${esc(warn)}</span>` : printer ? `It fits your ${esc(printer.name)}’s bed.` : esc(Fit.bed(plan, null)));
    refresh("xwarns", (plan.warns || []).map(warning).join("")); $("xone").classList.remove("blank");
  }
  function spoken() {
    if (error || !plan) return error || Object.values(wrong).join(" ");
    const all = query => [...document.querySelectorAll(query)].map(e => e.textContent);
    return [`${$("xname").textContent}.`, ...all("#xsay p"), `${$("xsize").textContent}.`, ...all("#xbed.warn, #xwarns p")].join(" ");
  }
  function notes() {                                   // without a plan what is true of every one of this product's
    const drawer = PRODUCT.custom === "drawer", p = t => `<p>${esc(t)}</p>`;
    refresh("xmore", `<section class="stack"><h3>Printing</h3>${p("Each file lies as it prints. It needs no supports: 0.2 mm layers, 3 walls, 15 % infill, PLA or PETG.")}${p(UNPRINTED)}</section>${drawer ? `<section class="stack"><h3>The drawer</h3>${[...(plan ? [...plan.notes, ...plan.warns] : []), OUT].map(p).join("")}</section><section class="stack"><h3>More than one</h3>${p(CLIPS)}${p("They don’t fit the ready-made frames.")}</section>` : ""}`);
  }
  document.addEventListener("printlist", () => { if (on() && plan) say(); });

  // ------------------------------------------------------------------ the worker: one plan at a time, and of those that wait only the newest
  const BROKEN = "Couldn’t work it out."; let works = null, W = null, answer = null, want = null, busy = null, slow = 0, waiting = [];      // want: the newest {plan, key}, until something else is wanted or nothing; busy: the one in hand; waiting: who waits for the model
  const start = () => works ||= manifoldWith(`(${maker})();`).then(({ W: w, wasm }) => {
    W = w; W.onmessage = ({ data }) => answer?.[data.error ? 1 : 0](data.error ? new Error(data.error) : data); W.onerror = e => { e.preventDefault(); answer?.[1](new Error(e.message || "the worker stopped")); }; W.postMessage({ wasm, letters: LETTERS });
  });
  const end = () => { W?.terminate(); W = works = null; };
  const made = p => new Promise((ok, no) => { answer = [ok, no]; W.postMessage({ id: 1, plan: p }); });
  function quiet() { clearTimeout(slow); slow = 0; if (/^Working it out/.test($("status").textContent)) status(""); for (const go of waiting.splice(0)) go(); }
  const stop = () => { want = null; quiet(); };
  function ask(job) {
    want = job; if (model && model.key === job.key) { model.plan = job.plan; quiet(); return; }      // it stands there already
    if (!slow) slow = setTimeout(() => { if (want && on()) status("Working it out…"); }, REST.busy); if (!busy) work();
  }
  async function work() {
    while (want && !(model && model.key === want.key)) {
      const job = busy = want;
      try {
        await start(); const r = await made(job.plan); if (job !== want) continue;
        const m = await built(job, r); if (job !== want) { drop(m); continue; } show(m);
      } catch (e) { console.warn(e); end(); if (job === want) { want = null; plan = null; error = BROKEN; blank(); say(); } }
    }
    busy = null; quiet(); if (!on()) end();      // the page went meanwhile: its worker's memory too
  }
  $("xagain").onclick = () => { error = ""; const had = document.activeElement === $("xagain"); apply(true); if (had) Card.focus(); };

  // ------------------------------------------------------------------ the model
  let model = null, open = 1;                          // model: {plan, key, parts: as they came, says, meshes, slide: {a: the way, stop, what}}; open: 0 shut, 1 at its stop
  // Every edge of a closed surface is there as often one way as the other. By a sum: it takes 10 ms where a list of them would hold up typing
  function closed(I) {
    let p = 0, q = 0; for (let i = 0; i < I.length; i++) { const a = I[i], b = I[i % 3 === 2 ? i - 2 : i + 1], lo = a < b ? a : b, hi = a < b ? b : a; let h = Math.imul(lo, 0x9E3779B1) ^ Math.imul(hi + 1, 0x85EBCA6B); h = Math.imul(h ^ h >>> 15, 0x2C1B3C6D); h ^= h >>> 13; const g = Math.imul(h, 0x297A2D39) ^ h >>> 16; if (a < b) { p = p + h | 0; q = q + g | 0; } else { p = p - h | 0; q = q - g | 0; } }
    return I.length > 0 && !p && !q;
  }
  async function built(job, r) {                       // its parts as meshes, once each is what it has to be
    const got = await Promise.all(r.parts.map(p => geometry({ P: p.P, I: p.I }))), { beds } = job.plan;
    r.parts.forEach((p, i) => { const { lo, hi } = got[i], b = beds.find(b => b.part === p.id); if (!b || !closed(p.I) || [b.w, b.d, b.h].some((v, a) => hi[a] - lo[a] > v + .02) || Math.abs(lo[2]) > .01) throw new Error(`the ${p.id} isn't what it should be`); });
    return { ...job, parts: r.parts, says: r.says, meshes: got.map((g, i) => stood(asMesh(g), r.parts[i].turn)), rounds: roundsFor(job.plan), slide: slideOf(job.plan, r) };
  }
  const drop = m => { for (const x of [...m.meshes, ...m.rounds]) release(x); };
  // A part as it stands in the whole: turned by quarter turns about x, then y, then z
  function stood(m, turn) {
    let axes = [[1, 0, 0], [0, 1, 0], [0, 0, 1]]; turn.forEach((deg, a) => { const [b, c] = [(a + 1) % 3, (a + 2) % 3], co = Math.round(Math.cos(deg * Math.PI / 180)), si = Math.round(Math.sin(deg * Math.PI / 180)); axes = axes.map(v => { const w = [...v]; w[b] = co * v[b] - si * v[c]; w[c] = si * v[b] + co * v[c]; return w; }); });      // where each axis of the file goes
    const pose = [0, 1, 2].map(a => { const k = axes.findIndex(v => v[a]); return [k, axes[k][a], 0]; }), ends = [m.min, m.max], rot = new Float32Array(9); pose.forEach(([k, s], a) => rot[3 * k + a] = s);
    return { ...m, pose, rot, min: pose.map(([k, s]) => s * ends[s > 0 ? 0 : 1][k]), max: pose.map(([k, s]) => s * ends[s > 0 ? 1 : 0][k]), printed: true };
  }
  function slideOf(p, r) {                             // what one pulls: a drawer out to the front, to its stop; a cap up, until the rounds are free
    if (r.slide) return { part: "drawer", a: [0, -1, 0], stop: r.slide.stop }; return p.shoulder === undefined ? null : { part: "cap", a: [0, 0, 1], stop: p.floor + p.cal.cartridge.overall_length - p.shoulder + 8 };
  }
  // Rounds by the table's sizes, [cases, bullets]: heads down in an insert, else nose down
  function roundsFor(p) {
    const { cartridge: { rim_diameter: rim, overall_length: all, case_base_diameter: base }, case_length: L, neck_diameter: neck, bullet_diameter: bullet, shoulder_length: from, shoulder_diameter: wide } = p.cal, down = p.kind !== "insert", [R, b, m, t] = [rim, base, neck, bullet].map(d => d / 2);
    const shoulder = from ? [[wide / 2, from], [m, Math.min(L - .5, from + (wide - neck) * 1.3)]] : [], tip = [0, .25, .5, .7, .85, .95, 1].map(f => [t * Math.sqrt(1 - .9 * f * f), L + (all - L) * (.25 + .75 * f)]);
    let shapes = [[[0, 0], [R, 0], [R, 1.1], [Math.min(R, b) * .92, 1.2], [Math.min(R, b) * .92, 1.9], [b, 2.4], ...shoulder, [m, L], [Math.min(m, t), L]], [[t, L], ...tip, [0, all]]];
    if (down) shapes = shapes.map(s => s.map(([r, z]) => [r, all - z]).reverse());
    const z = p.floor + (p.front ? p.front.z : 0), n = p.holes.length; return shapes.map(s => lathe(s, p.holes.map(([x, y]) => [x, y, z]), n > 900 ? 8 : n > 300 ? 12 : 18));
  }
  function show(m) {
    const was = model, box = JSON.stringify(m.plan.size); if (was) drop(was); model = m; const c = m.plan.cal;
    const put = (mesh, off, col, name, kind, slides) => ({ m: mesh, off, base: off, col, name, kind, layer: 0, slides, groups: [] });
    items = [...m.parts.map((p, i) => put(m.meshes[i], p.at, hex(LOOKS[p.id] || c.color), p.name, "part", m.slide?.part === p.id)), ...m.rounds.map((r, i) => put(r, NOWHERE, i ? tipOf(c) : GRAPHITE, "Rounds", "rounds", m.slide?.part === "drawer"))];
    MS.pts = []; place(); if (!was || !drawn) frameAll(false); else if (JSON.stringify(was.plan.size) !== box) frameAll(true); if (m.says.length) say();
  }
  function blank() { if (model) drop(model); model = null; items = []; MS.pts = []; canvas.style.cursor = ""; redraw(); }
  function place() { const s = model?.slide; if (s) for (const it of items) if (it.slides) it.off = it.base.map((v, a) => v + s.a[a] * s.stop * open); redraw(); }

  // ------------------------------------------------------------------ the drawer, or the cap, by hand (parts.js)
  const hand = more => ({ stops: [model.slide.stop], knob: false, mm: open * model.slide.stop, set(mm) { if (!model?.slide) return; open = Math.min(1, mm / model.slide.stop); place(); }, done: keepInView, ...more });
  function grab(e) {
    const s = model?.slide, hit = s && pickPoint(e); if (!hit || !hit.it.slides || s.part === "drawer" && e.pointerType !== "mouse" && hit.at[1] + s.stop * open > model.plan.front.thick + 1) return null;      // a finger pulls the front: beside that, it turns the view
    return hand({ k: 0, p: hit.at, a: s.a, x: e.clientX, y: e.clientY });
  }
  let hovering = 0;
  function hover(e) { if (!hovering && model?.slide) hovering = requestAnimationFrame(() => { hovering = 0; if (!on() || ptrs.size) return; canvas.style.cursor = MS.on ? "crosshair" : grab(e) ? "grab" : ""; }); }
  const swing = () => { if (model?.slide) drawerSwing(hand()); };

  // ------------------------------------------------------------------ the files
  const row = (a, b) => `  ${(a + " ").padEnd(22)}${b}`;
  function entered(p, input) {                         // what was typed; of a drawer that follows another: whose size it has
    const ammo = ["WHAT WAS ENTERED", "", row("Ammo", p.cal.name)], of = input.follows && here.match.of(p.cal.id);
    if (!of) return [...ammo, ...KINDS[p.kind].fields(input).map(f => row(f.label, `${input[f.id]}${f.unit && " " + f.unit}`))];
    const beside = of.clips ? " Their frames also clip beside each other." : "";
    return [...ammo, "", "ITS SIZE", "", `It follows your ${calOf(of.leader).name} drawer, by multiples of ${input.multiple}. ${of.says}${beside}`];
  }
  function readMe(m) {
    const { plan: p } = m, k = KINDS[p.kind], input = JSON.parse(m.key)[2];
    const together = { drawer: ["", "PUTTING IT TOGETHER", "", "Push the drawer into its frame until its tongues click past the stop.", OUT, CLIPS, "They don't fit the ready-made frames."], pocket: ["", "The cap slips over the box and holds with two small bumps."] }[p.kind] || [];
    return [
      "CUSTOM SIZE", "", `A ${k.whole} for ${plural(p.count, "round")} of ${p.cal.name}. ${k.thing}: ${sizes(p.size)} mm.`, ...p.says, ...m.says, ...(p.notes || []), "",
      ...entered(p, input), "",
      "THE PARTS", "", ...m.parts.map(x => row(x.file, `${x.name}, print ${x.qty === 1 ? "one" : x.qty}`)), "",
      "PRINTING", "", "Each file lies as it prints: don't turn it. 0.2 mm layers, 3 walls, 15 % infill, no supports, PLA or PETG.", Fit.bed(p, null), "",
      "Not test-printed: nobody has printed this yet, and every fit is an estimate.", ...(p.warns || []), ...together, "",
      "The same again:", location.href.replace(/#.*/, "") + address(), "",
    ].join("\r\n");
  }
  $("xdown").onclick = async () => {
    settle(); const me = at, job = want; if (!job) return;
    if (busy) await new Promise(go => waiting.push(go));      // the newest, should it still be on its way
    const m = model; if (me !== at || !m || m.key !== job.key) return;
    if (here.kind === "drawer" && !here.match.of(here.id).input) { here.match.set(here.id, here.drawer); save(); say(); }      // somebody prints it: from now on it leads
    const files = m.parts.map(p => [p.file, stlBytes(loose({ geo: { P: p.P, I: p.I } }))]);
    saveFile(`${here.product}-${m.plan.cal.id}-${m.plan.count}.zip`, zipped([...files, ["read-me.txt", new TextEncoder().encode(readMe(m))]]));
  };

  return {
    enter, leave, grab, hover, swing, pick: id => { if (here && table && calOf(id)) choose(id); },
    get plan() { return plan; }, get shown() { return model && model.plan; }, get idle() { return !!here && !soon && !later && !busy; }, get out() { return model?.slide ? open * model.slide.stop : 0; }, get slides() { return model?.slide ? kind().key : ""; },
  };
})();
