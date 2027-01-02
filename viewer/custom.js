"use strict";
// Custom size: an ammo type, a size or a count and the product's own choices, and the tray, drawers or can for it, live, with its files. fit.js and the files like it do the sums, make.js and those like it the shapes, in a worker; here is the page: its fields, what it says, the model, the files.
// Which of the three a product has is its "custom" in products.json. The calibers are those of calibers.json; the numbers the product's custom.json, and for a drawer its kit.gz. Names, colours, and how a part prints are the product's config's.
// Address: custom/<caliber>/, then 86x251,50 (a tray), 12 (a can) or Fit.match().text() (drawers), then each choice that isn't the usual one: a variant's key, a front's, NO_SILICA
//   Custom.enter(address), Custom.leave(), Custom.pick(id)   the page comes, goes, another caliber
//   Custom.grab(e), Custom.hover(e), Custom.swing()          the drawer or the lid under the pointer (parts.js); out or in, by key
//   Custom.plan    the sums of what stands in the fields, null where that is wrong; Custom.shown, Custom.input: of the model on show; Custom.whole: it is no plain one any more; Custom.idle: no typing and no model is waited for
//   Custom.out: how far the upper drawer or the lid is, mm; Custom.slides: what the O key does, in words
const Custom = (() => {
  const REST = { plan: 150, wrong: 700, busy: 400, said: 900, late: 250, idle: 20000 };      // ms after the last key: a new plan; what is wrong is said, for a number may be half typed; a model that takes so long is said to; what is read out. late: a model that nobody waits for any more may take so long, or its worker ends; idle: then the worker ends, and gives its memory back
  const HEAVY = 400000, NO_SILICA = "no-silica";       // HEAVY: triangles; after so large a model the worker ends at once, for its memory doesn't shrink
  const field = (id, label, unit = "") => ({ id, label, unit }), MULTIPLE = field("multiple", "Multiple of");
  const KINDS = {                                      // usual: at first; whole: what one gets; options: the choices, as the plan has them; own: what the config calls its parts
    insert: {
      usual: { width: "86", depth: "251", multiple: "50" }, whole: "tray", silica: true, fields: () => [field("width", "Box inside, width", "mm"), field("depth", "Box inside, depth", "mm"), MULTIPLE],
      options: ({ variant, silica }) => ({ foam: variant === "foam", silica }), size: p => `Tray ${sizes(p.size)} mm`, own: { cassette: "centre-cassette", "cassette-lid": "centre-cassette-lid", rail: "rail-columns", pad: "foam-pad" }, foot: own => own.floor,
    },
    drawer: {
      usual: { by: "count", count: "50", multiple: "50" }, whole: "drawer", silica: true, hint: "pull the drawer by its front", key: "Drawer out or in", fields: raw => raw.by === "count" ? [field("count", "Rounds"), MULTIPLE] : [field("width", "Outside, width", "mm"), field("depth", "Outside, depth", "mm"), field("height", "Outside, height", "mm"), MULTIPLE],
      options: ({ variant, front, silica }) => ({ foam: variant === "foam", front, silica }), size: p => `Frame ${sizes(p.size)} mm`, own: {}, foot: (own, { at }) => own.stands - at[2],
    },
    pocket: { usual: { count: "12" }, whole: "can", hint: "pull the lid up or down", key: "Lid off or on", fields: () => [field("count", "Rounds")], options: ({ variant }) => ({ ring: variant !== "plain" }), size: p => `Can ${num(p.across)} mm across, ${num(p.high)} mm high`, own: { "lock-test-base": "test-lock-base", "lock-test-lid": "test-lock-lid" }, foot: own => own.z.floor },
  };
  const UNPRINTED = "None of this has been test-printed: every fit is an estimate. Print one before you need more.", TOO_MUCH = "This device can’t make the whole model, so there is no file. Try again, a smaller size, or another device.";

  let table = null, here = null, at = 0;                // here: {product, kind, data: custom.json, id, choice: {variant, front, silica}, raw: what stands in the fields, edited: by hand, since drawer has it, drawer: the input of the drawer on show, ways: what the fields of the other way held, left: what of the link couldn't be read or made, match}; at: counts the times the page came and went
  let plan = null, key = "", wrong = {}, error = "", soon = 0, later = 0, telling = 0;      // key: the plan's, all that it comes from; wrong: field -> words; error: of the whole
  const kind = () => KINDS[here.kind], calOf = id => table.find(c => c.id === id), on = () => mode === "custom" && !!here && here.product === PRODUCT.id;
  const usualOf = id => { const { usual } = kind(), today = here.data.calibers[id]?.today?.count; return usual.width && today % usual.multiple ? { ...usual, multiple: String(usual.multiple / 2) } : usual; };      // today's tray, of any caliber: of some it holds 75
  const num = x => String(+x.toFixed(1)), sizes = list => list.map(num).join(" × ");

  // ------------------------------------------------------------------ the page comes and goes
  const calibers = async () => table ||= parseJSON(await readRoot("calibers.json")).calibers;
  const LOADED = new Map();                            // a file of a product -> Promise<what it holds>; one that failed is asked for again
  function loaded(path, as) { if (!LOADED.has(path)) { const p = readRoot(path).then(as); LOADED.set(path, p); p.catch(() => LOADED.delete(path)); } return LOADED.get(path); }
  async function enter(hash) {
    const me = ++at; if (here?.product !== PRODUCT.id) here = plan = null; notes(); $("xone").classList.add("blank");
    $("xname").textContent = ""; refresh("xsay", ""); status("Loading…"); let data;
    try { [data] = await Promise.all([loaded(`products/${PRODUCT.id}/custom.json`, parseJSON), calibers()]); } catch (e) { if (me === at) loadFailed(e, () => enter(hash)); return; }
    if (me !== at || mode !== "custom") return; status("");
    const [, id, ...rest] = plainHash(hash).split("/"), chosen = cal && calOf(cal.id) ? cal.id : table[0].id;
    if (id || !here) { here = { product: PRODUCT.id, kind: PRODUCT.custom, data, id: calOf(id) ? id : chosen, choice: { ...usualChoice() }, raw: {}, left: [], match: Fit.match(table, data) }; if (id && !calOf(id)) here.left.push(quoted(id)); link(rest); } else here.id = chosen;
    $("xcals").replaceChildren(...table.map(c => calButton(c, c.name, () => choose(c.id)))); $("xcals").classList.remove("ready"); choices();
    outs = null; choose(here.id, true); hint(here.kind, kind().hint && !TOUCH ? `Drag to turn it, ${kind().hint}` : kind().hint ? `${kind().hint[0].toUpperCase()}${kind().hint.slice(1)}` : HINTS.custom);
  }
  function leave() {
    at++; for (const t of [soon, later, telling]) clearTimeout(t); soon = later = 0; want = null; quiet(); if (busy) abort(); else rest(); if (!model) return;
    drop(model); model = null; canvas.style.cursor = ""; if (mode === "custom") items = [];
  }
  const quoted = t => `“${t.length > 40 ? t.slice(0, 40) + "…" : t}”`;
  function link(parts) {                               // the rest of an address: what can't be read has its usual value, and is said
    const { options, silica } = kind(), k = here, keys = to => [...to.options].map(o => o.value), given = parts.filter(t => {
      if (silica && t === NO_SILICA) k.choice.silica = false; else if (keys($("variant")).includes(t)) k.choice.variant = t; else if (keys($("front")).includes(t)) k.choice.front = t; else return true; });
    k.raw = { ...usualOf(k.id) }; const text = given.shift() || "", others = given.filter(Boolean).map(quoted);
    if (k.kind === "drawer") { k.match.choice(options(k.choice)); k.left.push(...k.match.load(text).map(quoted), ...others); return; }
    if (!text) { k.left.push(...others); return; } const [first, multiple, ...more] = text.split(","), [width, depth, ...sides] = first.split("x"), read = k.kind === "insert" ? { width, depth, multiple } : { count: first }, { bad = {} } = Fit.read(k.kind, read);
    for (const f of Object.keys(read)) if (bad[f]) k.left.push("the " + f); else k.raw[f] = read[f];
    k.left.push(...[...sides, ...more, ...(k.kind === "pocket" && multiple !== undefined ? [multiple] : [])].map(quoted), ...others);
  }
  function save() {
    const { kind: k, id, match, choice } = here, usual = usualChoice(), { input } = k === "drawer" ? {} : Fit.read(k, here.raw); if (k !== "drawer" && !input) return;
    const text = k === "drawer" ? match.text() : k === "insert" ? `${input.width}x${input.depth},${input.multiple}` : input.count;      // a drawer's: nothing as long as nobody set a size
    setAddress(withProduct(["custom", id, text, choice.variant !== usual.variant && choice.variant, kind().options(choice).front && choice.front !== usual.front && choice.front, !choice.silica && NO_SILICA].filter(Boolean).join("/")));
  }

  // ------------------------------------------------------------------ the choices: the Editor's own menus, in its words (products.js)
  const usualChoice = () => ({ variant: cfg.default_variant || $("variant").options[0].value, front: $("front").options[0]?.value, silica: true });
  function choices() {
    const { choice } = here, word = $("variant").previousElementSibling.textContent, copy = (id, from) => $(id).replaceChildren(...[...from.options].map(o => { const c = new Option(o.text, o.value); if (o.dataset.short) c.dataset.short = o.dataset.short; return c; }));
    copy("xtype", $("variant")); copy("xfront", $("front")); $("xtypel").firstElementChild.textContent = word; $("xtype").setAttribute("aria-label", word); $("xfrontl").hidden = !$("xfront").options.length; $("xsilical").hidden = !kind().silica;
    $("xtype").value = choice.variant; if (choice.front) $("xfront").value = choice.front; $("xsilica").value = choice.silica ? "with" : "without";
  }
  for (const id of ["xtype", "xfront", "xsilica"]) $(id).onchange = () => {      // what was typed stays; a drawer that takes its size from another, or the usual one, is worked out anew
    if (!on()) return; settle(); const k = here, { by } = k.raw; k.choice = { variant: $("xtype").value, front: $("xfront").value || undefined, silica: $("xsilica").value === "with" }; k.left = [];
    if (k.kind === "drawer") { k.match.choice(kind().options(k.choice)); if (!k.edited) { sized(); k.ways = {}; } }
    apply(true); if (plan && by && by !== k.raw.by) { k.ways[k.raw.by] = k.raw; k.raw = otherWay(by); } fields(); say();
  };
  const sized = () => { const k = here; k.drawer = k.match.of(k.id).input || Fit.read("drawer", kind().usual).input; k.raw = asRaw(k.drawer); };      // a drawer's own size, the one it follows, or the usual count

  // ------------------------------------------------------------------ the fields
  const asRaw = input => Object.fromEntries(Object.entries(input).filter(([k]) => k !== "follows").map(([k, v]) => [k, String(v)]));
  function choose(id, same) {                           // another caliber: the same box or count, and the same choices. still: nobody changed it
    if (!same && id === here.id) return; settle(); const k = here, still = k.kind !== "drawer" && Object.entries(usualOf(k.id)).every(([f, v]) => k.raw[f] === v); k.id = id; if (still) k.raw = { ...usualOf(id) };
    if (k.kind === "drawer") { sized(); k.edited = false; k.ways = {}; }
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
    clearTimeout(soon); soon = 0; const k = here, c = calOf(k.id), drawer = k.kind === "drawer", { input: typed, bad = {} } = drawer && !k.edited ? { input: k.drawer } : Fit.read(k.kind, k.raw);
    const input = typed && { ...typed, ...kind().options(k.choice) }, made = input && Fit.plan(k.kind, input, c, k.data);
    if (!made || made.error) {
      if (!rested) return; clearTimeout(later); later = 0; wrong = bad; error = made ? made.error : ""; plan = null; stop(); mark();
      if (error || Object.keys(bad).some(f => k.raw[f].trim())) blank(); if (made) save(); say(); return;      // an empty field is one that isn't filled in yet: the model stays
    }
    clearTimeout(later); later = 0; wrong = {}; error = ""; mark(); plan = made;
    if (drawer && k.edited) { k.match.set(k.id, typed); k.drawer = k.match.of(k.id).input; k.edited = false; }
    save(); key = JSON.stringify([k.product, k.id, input]); ask({ plan, key, input }); say();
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
  const headOf = p => `${plural(p.count, "round")} of ${p.cal.name}${p.drawers > 1 ? " in two drawers" : ""}`;
  function sayWhat() {                                 // what it is, or what is wrong
    const c = calOf(here.id), title = $("xname"), gone = !plan && (error || !items.length), broken = error === BROKEN;
    const name = plan ? headOf(plan) : !gone ? title.textContent : broken ? c.name : `No ${kind().whole} like this`;
    title.style.minHeight = plan ? "" : title.style.minHeight || title.getBoundingClientRect().height + "px"; title.textContent = name;
    const less = plan && poor === key, fault = less ? TOO_MUCH : error, face = $("xone").parentNode; $("xbad").hidden = !fault; if (fault) fill($("xbad"), `${icon("alert")}<span>${esc(fault)}</span>`);
    $("xone").classList.toggle("gone", !plan || less); face.classList.toggle("stuck", !plan); face.classList.toggle("told", !!fault);
    $("xagain").hidden = !broken && !less; $("xdown").hidden = broken || less;
  }
  function sayMore() {                                 // what was left out of the link, what comes of the input, whose size a drawer has
    const of = here.kind === "drawer" ? here.match.of(here.id) : {}, match = of.says || (of.leader === here.id ? "The other calibers’ drawers take this size." : "");
    const sums = plan ? [...plan.says, ...(model?.key === key ? model.says : [])].map(t => `<p class="say sum">${esc(t)}</p>`) : [...$("xsay").querySelectorAll(".sum")].map(e => e.outerHTML);
    const left = here.left.length ? [warning(`Couldn’t read this in the link, so it was left out: ${here.left.join(", ")}.`)] : [];
    const back = of.own && of.leader ? ['<button class="btn" id="xmatch">Match the others</button>'] : [];
    refresh("xsay", [...left, ...sums, ...(match ? [`<p class="say">${esc(match)}</p>`] : []), ...back].join(""));
    if ($("xmatch")) $("xmatch").onclick = () => { here.match.follow(here.id); here.left = []; const had = document.activeElement === $("xmatch"); choose(here.id, true); if (had) Card.focus(); };
  }
  const wordOf = (select, value) => { const o = [...select.options].find(o => o.value === value); return o ? low(o.text) : ""; }, low = t => t[0].toLowerCase() + t.slice(1);
  const sizeOf = (p, { variant, front, silica }) => `${KINDS[p.kind].size(p)}: ${[wordOf($("xtype"), variant), wordOf($("xfront"), front), !silica && "no cassette"].filter(Boolean).join(", ")}`;
  function saySize() {                                 // how large it is, and the printer's bed
    const printer = chosen(), warn = printer && Fit.bed(plan, printer); $("xbed").className = warn ? "warn" : ""; $("xone").classList.toggle("chosen", !!printer);
    $("xsize").textContent = Site.units(sizeOf(plan, here.choice));
    refresh("xbed", warn ? `${icon("alert")}<span>${esc(warn)}</span>` : printer ? `It fits your ${esc(printer.name)}’s bed.` : esc(Fit.bed(plan, null)));
    refresh("xwarns", plan.warns.map(warning).join("")); $("xone").classList.remove("blank");
  }
  function spoken() {
    if (error || !plan) return error || Object.values(wrong).join(" ");
    const all = query => [...document.querySelectorAll(query)].map(e => e.textContent);
    return [`${$("xname").textContent}.`, ...all("#xsay p"), `${$("xsize").textContent}.`, ...all("#xbed.warn, #xwarns p, .told #xbad")].join(" ");
  }
  const SAME = "Frames of one width and depth stack, also with the ready-made ones. Two clips join a frame to the next, over it or beside it.", ONCE = "Base, cover, wall tie and pin are for a whole column: print them once.";
  function notes() {                                   // without a plan what is true of every one of this product's
    const p = t => `<p>${esc(t)}</p>`, more = plan ? [...plan.notes, ...plan.warns] : [], part = (title, list) => list.length ? `<section class="stack"><h3>${title}</h3>${list.map(p).join("")}</section>` : "";
    refresh("xmore", part("Printing", ["Each file lies as it prints. It needs no supports: 0.2 mm layers. Each part’s material, walls, infill and brim are in the download’s text.", UNPRINTED]) + (PRODUCT.custom === "drawer" ? part("The drawer", more) + part("More than one", [SAME, ONCE]) : part("This one", more)));
  }
  document.addEventListener("printlist", () => { if (on() && plan) say(); });

  // ------------------------------------------------------------------ the worker: first a plain model, which is soon there, then the whole one, whose parts are the files. Only the newest plan counts: one that nobody waits for any more is given up
  const BROKEN = "Couldn’t work it out.", GONE = new Error("nobody waits for it"), GUARD = "custom-heavy";
  let works = null, W = null, answer = null, want = null, busy = null, slow = 0, late = 0, resting = 0, waiting = [], poor = "";      // want: the newest {plan, key, input}, until something else is wanted or nothing; busy: the key of the one in hand; waiting: who waits for the model; poor: the key of one that is too much for this device
  let whose = ""; const start = k => { if (whose !== k.product) end(); whose = k.product; return works ||= (async () => {      // with the product's numbers and its kit: another product has a worker of its own
    const { data } = k, path = `products/${k.product}/kit.gz`, kit = data.kit && loaded(`${path}?v=${data.from[path]}`, async buf => new Uint8Array(await gunzip(buf)));
    const [{ W: w, wasm }, bytes] = await Promise.all([manifoldWith(`(${maker})({ insert: ${trayMaker}, pocket: ${canMaker}, drawer: ${drawerMaker} });`), kit]);
    W = w; W.onmessage = ({ data }) => answer?.[data.error ? 1 : 0](data.error ? new Error(data.error) : data); W.onerror = e => { e.preventDefault(); answer?.[1](new Error(e.message || "the worker stopped")); };
    W.postMessage({ wasm, letters: LETTERS, data: { [k.kind]: data }, ...(bytes && { kit: { [k.kind]: bytes } }) });
  })(); };
  const end = () => { clearTimeout(resting); W?.terminate(); W = works = answer = null; }, abort = () => { const a = answer; if (a) { end(); a[1](GONE); } };
  const rest = (now = !on()) => { clearTimeout(resting); if (now) end(); else resting = setTimeout(() => { if (!busy) end(); }, REST.idle); };
  const made = (p, fine) => new Promise((ok, no) => { answer = [ok, no]; W.postMessage({ id: 1, plan: p, fine }); });
  const guard = text => { try { if (text) sessionStorage.setItem(GUARD, text); else sessionStorage.removeItem(GUARD); } catch { /* no storage */ } };      // stands while a whole model is being made: a browser that stops the page for its memory loads it again, and then it isn't tried again by itself
  const fell = (() => { try { const text = sessionStorage.getItem(GUARD); guard(""); return text; } catch { return null; } })(); let once = fell; addEventListener("pagehide", () => guard(""));
  function quiet() { clearTimeout(slow); slow = 0; if (/^Working it out/.test($("status").textContent)) status(""); for (const go of waiting.splice(0)) go(); }
  const stop = () => { want = null; quiet(); hurry(); };
  const hurry = () => { clearTimeout(late); if (busy && busy !== want?.key) late = setTimeout(() => { if (busy && busy !== want?.key) abort(); }, REST.late); };
  const next = () => !want ? null : model?.key !== want.key ? "plain" : model.whole || poor === want.key ? null : "whole";      // what of it is still to be made
  function ask(job) {
    want = job; if (once && once === address()) poor = job.key; once = null; hurry(); if (!next()) { quiet(); return; }
    if (!slow) slow = setTimeout(() => { if (want && on()) status("Working it out…"); }, REST.busy); if (!busy) work();
  }
  async function work() {
    for (let step; step = next();) {
      const job = want, k = here, fine = step === "whole", mine = () => job.key === want?.key; busy = job.key;
      try {
        await start(k); if (!mine()) continue; if (fine) guard(address());
        const r = await made(job.plan, fine); if (!mine()) continue;
        const m = await built(job, k, r, fine); if (!mine()) { drop(m); continue; } show(m); if (m.heavy) end();
      } catch (e) {
        if (e === GONE) continue; console.warn(e); end(); if (!mine()) continue;
        if (fine) { poor = job.key; say(); } else { want = null; plan = null; error = BROKEN; blank(); say(); }
      } finally { if (fine) guard(""); }
    }
    busy = null; quiet(); rest();                      // the page went meanwhile: its worker's memory too
  }
  $("xagain").onclick = () => { error = poor = ""; const had = document.activeElement === $("xagain"); apply(true); if (had) Card.focus(); };

  // ------------------------------------------------------------------ the model
  let model = null, outs = null;                       // model: {plan, key, input, choice, parts: as they came, says, whole, heavy, items, meshes, way: what comes out and how, as putOut() has it}; outs: how far each drawer is, mm, from the lowest up, or the lid; null: as the page opens
  // Every edge of a closed surface is there as often one way as the other. By a sum: it takes 10 ms where a list of them would hold up typing
  function closed(I) {
    let p = 0, q = 0; for (let i = 0; i < I.length; i++) { const a = I[i], b = I[i % 3 === 2 ? i - 2 : i + 1], lo = a < b ? a : b, hi = a < b ? b : a; let h = Math.imul(lo, 0x9E3779B1) ^ Math.imul(hi + 1, 0x85EBCA6B); h = Math.imul(h ^ h >>> 15, 0x2C1B3C6D); h ^= h >>> 13; const g = Math.imul(h, 0x297A2D39) ^ h >>> 16; if (a < b) { p = p + h | 0; q = q + g | 0; } else { p = p - h | 0; q = q - g | 0; } }
    return I.length > 0 && !p && !q;
  }
  const boxOfP = P => { const lo = [Infinity, Infinity, Infinity], hi = lo.map(v => -v); for (let i = 0; i < P.length; i++) { const a = i % 3; if (P[i] < lo[a]) lo[a] = P[i]; if (P[i] > hi[a]) hi[a] = P[i]; } return { lo, hi }; };
  function wrongPart(p, { beds }) { const { lo, hi } = boxOfP(p.P), b = beds.find(b => b.part === p.id); return !b || !closed(p.I) || [b.w, b.d, b.h].some((v, a) => hi[a] - lo[a] > v + .02) || Math.abs(lo[2]) > .01; }
  async function built(job, k, r, whole) {             // its parts as meshes, once each is what it has to be
    const solid = r.parts.filter(p => !p.cut), bad = solid.find(p => wrongPart(p, job.plan)); if (bad) throw new Error(`the ${bad.id} isn't what it should be`);
    const look = looksOf(job.plan, k), shown = [...solid, ...r.view].filter(p => look.rows.has(look.own(p.id)) && !/column|test/.test(p.group)), got = await Promise.all(shown.map(p => geometry({ P: p.P, I: p.I })));
    const all = got.map(asMesh), rounds = roundShapes(look.round, job.plan.holes.map(([x, y]) => [x, y, KINDS[k.kind].foot(k.data.calibers[k.id], k.data.sizes)]), job.plan.holes.length > 300 ? 12 : undefined);
    const m = { ...job, choice: k.choice, parts: whole ? r.parts : null, says: r.says, whole, heavy: whole && solid.reduce((n, p) => n + p.I.length / 3, 0) > HEAVY, meshes: [...all, ...rounds], way: wayOf(job.plan) }; m.items = placed(m, look, shown, all, rounds); return m;
  }
  const drop = m => { for (const x of m.meshes) release(x); };
  // What the config says of its parts, as it draws them (productItems() in stack.js), and of its rounds. For a caliber that it doesn't have, another's with this one's colour
  function looksOf(p, k) {
    const s = versionSet(k.choice.variant, k.choice.front), c = s.calibers.find(c => c.id === p.cal.id) || s.calibers[0], file = c.files[k.choice.variant] || c.files.insert, body = (c.print_parts || []).find(r => r.file === file) || { id: "tray" };
    const rows = new Map([body, ...(c.supports ? c.supports.items : []), ...partsOf(c, k.choice.variant)].map(r => [r.id, r])), { own } = KINDS[k.kind];
    return { rows, body, own: id => own[id] || id, color: r => hex(!r.color || r.color === c.color ? p.cal.color : r.color), round: c.id === p.cal.id ? c : { nose: c.nose, cartridge: { ...p.cal.cartridge, case_length: p.cal.case_length }, round: outline(p.cal) } };
  }
  function outline({ cartridge: { rim_diameter: rim, overall_length: all, case_base_diameter: base }, case_length: L, neck_diameter: neck, bullet_diameter: bullet, shoulder_length: from, shoulder_diameter: wide }) {      // a round's, from its nose up, [[radius, height], …], by the table's sizes
    const [R, b, m, t] = [rim, base, neck, bullet].map(d => d / 2), groove = Math.min(R, b) * .92, shoulder = from ? [[wide / 2, from], [m, Math.min(L - .5, from + (wide - neck) * 1.3)]] : [];
    return [[R, 0], [R, 1.1], [groove, 1.2], [groove, 1.9], [b, 2.4], ...shoulder, [m, L], [Math.min(m, t), L], ...[0, .25, .5, .7, .85, .95, 1].map(f => [t * Math.sqrt(1 - .9 * f * f), L + (all - L) * (.25 + .75 * f)])].map(([r, z]) => [r, all - z]).reverse();
  }
  // What one pulls: a drawer out to the front, to its two stops, its runners on the frame's share of the way; or a lid, turned and then up until it is over the heads
  function wayOf(p) {
    if (p.stretch) { const [inFrame, onRunner, first] = p.stretch.joint, all = inFrame + onRunner; return { open: [0, -all, 0], stops: [inFrame + first, all], share: inFrame / all, drawers: p.drawers }; }
    if (!p.lock) return null; const { z } = here.data.calibers[p.cal.id], up = z.ceiling - z.rim + 8; return { open: [0, 0, up], stops: [up], share: 1, drawers: 1, lid: true };
  }
  // A part as it stands in the whole: turned by quarter turns about x, then y, then z
  function stood(m, turn) {
    let axes = [[1, 0, 0], [0, 1, 0], [0, 0, 1]]; turn.forEach((deg, a) => { const [b, c] = [(a + 1) % 3, (a + 2) % 3], co = Math.round(Math.cos(deg * Math.PI / 180)), si = Math.round(Math.sin(deg * Math.PI / 180)); axes = axes.map(v => { const w = [...v]; w[b] = co * v[b] - si * v[c]; w[c] = si * v[b] + co * v[c]; return w; }); });      // where each axis of the file goes
    const pose = [0, 1, 2].map(a => { const k = axes.findIndex(v => v[a]); return [k, axes[k][a], 0]; }), ends = [m.min, m.max], rot = new Float32Array(9); pose.forEach(([k, s], a) => rot[3 * k + a] = s);
    const [min, max] = [0, 1].map(hi => pose.map(([k, s]) => s * ends[s > 0 ? hi : 1 - hi][k])); return { ...m, pose, rot, min, max, home: [min, max] };
  }
  function placed({ plan: p, way }, look, parts, meshes, rounds) {      // all that is drawn, each in its place
    const out = [], put = (m, base, col, name, kind, more) => out.push({ m, off: base, base, col, name, kind, layer: 0, slides: 0, groups: [], ...more });
    parts.forEach((part, i) => {
      const id = look.own(part.id), row = look.rows.get(id), places = part.places || [part.at], slides = way && (way.lid ? +!!row.turns : row === look.body ? 1 : row.with_drawer ? row.slides === undefined ? 1 : way.share : 0), each = places.length / (way ? way.drawers : 1);
      places.forEach((at, n) => put({ ...stood(meshes[i], part.turns ? part.turns[n] : part.turn), tone: labelFace(row.file || "", row.flip, row.turn, row.stand), raised: RAISED.test(row.file || ""), printed: part.group !== "view" }, at, look.color(row), part.name, row === look.body ? "tray" : "part", { id, slides, drawer: slides && !way.lid ? Math.floor(n / each) : way?.lid ? 0 : undefined, part: { turns: row.turns, locks: row.locks, at } }));
    });
    for (const it of out) if (it.part.turns) {         // about its own axis: the can's, or the middle of its drawer's knob
      const knob = way.lid ? null : out.find(o => o.id === "knob" && o.drawer === it.drawer), about = knob ? [0, 1, 2].map(a => knob.base[a] + (knob.m.min[a] + knob.m.max[a]) / 2) : [p.across / 2, p.across / 2, 0]; it.part.turns = { ...it.part.turns, about, free: way.lid ? p.lock.turn : it.part.turns.free };
    }
    const up = way && !way.lid ? out.filter(it => it.id === "tray").map(it => it.base[2] - out.find(o => o.id === "tray").base[2]) : [0];
    up.forEach((z, drawer) => rounds.forEach((r, i) => put(r, [0, 0, z], i ? tipOf(p.cal) : GRAPHITE, "Rounds", "rounds", { id: "rounds", drawer, slides: way && !way.lid ? 1 : 0 })));
    return out;
  }
  function show(m) {
    const was = model, box = JSON.stringify(m.plan.size), same = was && JSON.stringify(was.plan.size) === box; if (was) drop(was); model = m; items = m.items;
    if (m.way) {                                       // the upper drawer is at its first stop at first, a can is shut; one at a stop stays at that
      const { stops, drawers, lid } = m.way, top = was?.way?.stops, to = mm => { const i = top ? top.indexOf(mm) : -1; return i < 0 ? Math.min(mm, stops.at(-1)) : stops[Math.min(i, stops.length - 1)]; };
      outs = outs && was?.way && outs.length === drawers ? outs.map(to) : Array.from({ length: drawers }, (_, i) => !lid && i === drawers - 1 ? outs ? to(outs.at(-1)) : stops[0] : 0);
    }
    if (!same) MS.pts = []; place(); if (!was || !drawn) frameAll(false); else if (!same) frameAll(true); say();
  }
  function blank() { if (model) drop(model); model = null; items = []; MS.pts = []; canvas.style.cursor = ""; redraw(); }
  function place() { const w = model?.way; if (w) for (const it of items) { it.off = it.base; if (it.drawer !== undefined) putOut(it, w, outs[it.drawer]); } redraw(); }

  // ------------------------------------------------------------------ a drawer, or the lid, by hand (parts.js)
  const hand = (k, more) => ({ k, stops: model.way.stops, knob: !!model.way.lid || model.plan.front === "knob", mm: outs[k], set(mm) { if (!model?.way || k >= outs.length) return; outs[k] = mm; place(); }, done: keepInView, ...more });
  function grab(e) {
    const w = model?.way, hit = w && pickPoint(e); if (!hit || !hit.it.slides || !w.lid && e.pointerType !== "mouse" && !onFront(hit.it)) return null;      // a finger pulls the front: beside that, it turns the view
    return hand(hit.it.drawer, { p: hit.at, a: w.open.map(v => v / travel(w)), x: e.clientX, y: e.clientY });
  }
  let hovering = 0;
  function hover(e) { if (!hovering && model?.way) hovering = requestAnimationFrame(() => { hovering = 0; if (!on() || ptrs.size) return; canvas.style.cursor = MS.on ? "crosshair" : grab(e) ? "grab" : ""; }); }
  const swing = () => { if (model?.way) drawerSwing(hand(outs.length - 1)); };

  // ------------------------------------------------------------------ the files
  const row = (a, b) => `  ${(a + " ").padEnd(32)}${b}`;
  function entered(p, input, choice) {                         // what was typed; of a drawer that follows another: whose size it has
    const ammo = ["WHAT WAS ENTERED", "", row("Ammo", p.cal.name)], chosen = [row($("xtypel").firstElementChild.textContent, $("xtype").selectedOptions[0].text), ...(p.front ? [row("Front", $("xfront").selectedOptions[0].text)] : []), ...(KINDS[p.kind].silica ? [row("Silica cassette", choice.silica ? "With" : "Without")] : [])], of = input.follows && here.match.of(p.cal.id);
    if (!of) return [...ammo, ...KINDS[p.kind].fields(input).map(f => row(f.label, `${input[f.id]}${f.unit && " " + f.unit}`)), ...chosen];
    const beside = of.clips ? " Their frames also clip beside each other." : "";
    return [...ammo, ...chosen, "", "ITS SIZE", "", `It follows your ${calOf(of.leader).name} drawer, by multiples of ${input.multiple}. ${of.says}${beside}`];
  }
  const SETTINGS = ({ material, profile: p, brim }) => [material, ...(p ? [plural(p.walls, "wall"), `${p.infill} % infill`] : []), brim ? `${brim} mm brim` : ""].filter(Boolean).join(", ");
  function readMe(m) {
    const { plan: p, choice, input } = m, k = KINDS[p.kind], { calibers } = Parts.choices(cfg), choiceOf = { product: PRODUCT.id, caliber: (calibers.find(c => c.id === p.cal.id) || calibers[0]).id, variant: choice.variant, front: choice.front }, pieces = new Map([...Parts.wall(cfg, BASE, 1), ...Parts.pieces(cfg, BASE, choiceOf)].map(x => [x.id, x]));
    const { foam, made: own } = here.data.sizes, { thick } = foam || own?.pad || {}, line = x => { const piece = pieces.get(k.own[x.id] || x.id); return row(x.file, x.cut ? `${x.name}, cut ${x.qty === 1 ? "once" : "twice"} from ${thick} mm closed-cell foam` : `${x.name}, print ${x.qty === 1 ? "one" : x.qty}${piece ? ". " + SETTINGS(piece) : ""}`); }, list = (title, group) => { const all = m.parts.filter(x => x.group === group); return all.length ? [title, "", ...all.map(x => line({ ...x, file: inZip(x) })), ""] : []; };
    return [
      "CUSTOM SIZE", "", `${headOf(p)}. ${sizeOf(p, choice)}.`, ...p.says, ...m.says, ...p.notes, "",
      ...entered(p, input, choice), "",
      ...list("PRINT THESE FIRST, TO TRY THE LOCK", "test"), ...list("THE PARTS", "set"), ...list("THE COLUMN: ONCE FOR ALL THE FRAMES OVER EACH OTHER", "column"), ...bought(p),
      "PRINTING", "", "Each file lies as it prints: don't turn it. 0.2 mm layers, no supports. The rest stands beside each part.", Fit.bed(p, null), "",
      "Not test-printed: nobody has printed this yet, and every fit is an estimate.", ...p.warns, "",
      ...(p.kind === "drawer" ? ["PUTTING IT TOGETHER", "", "Tie the column to a wall. Always: with a drawer out, a frame tips.", SAME, ""] : []),
      "It goes together as the ready-made one does:", new URL(Adding.see({ id: choiceOf.caliber, v: choice.variant, front: choice.front }), location.href).href, "",
      "The same again:", location.href.replace(/#.*/, "") + address(), "",
    ].join("\r\n");
  }
  function bought({ cord, foam, drawers }) {           // what a drawer's seals are cut from, in the config's own names
    if (!cord) return []; const rows = new Map(versionSet(here.choice.variant, here.choice.front).calibers[0].print_parts.map(r => [r.id, r.name])), each = drawers > 1 ? " for each drawer" : "", ends = drawers > 1 ? cord.slice(-2) : [], say = (id, mm, more = each) => `${rows.get(id)}: ${mm} mm${more}`;
    return ["TO BUY AND CUT", "", ...(foam.length ? [say("strip", foam[0])] : [say("cord", cord[0]), say("knob-cord", cord[1])]), ...(ends.length ? [say("divider-cords", ends[0], ", twice")] : []), ""];
  }
  const inZip = p => p.group === "set" ? p.file : `${p.group === "test" ? "print-first" : p.group}/${p.file}`;
  $("xdown").onclick = async () => {
    settle(); const me = at, job = want; if (!job) return;
    if (next()) await new Promise(go => waiting.push(go));      // the newest, should it still be on its way
    const m = model; if (me !== at || !m?.whole || m.key !== job.key) return;
    if (here.kind === "drawer" && !here.match.of(here.id).input) { here.match.set(here.id, here.drawer); save(); say(); }      // somebody prints it: from now on it leads
    const files = [...m.parts].sort((a, b) => (b.group === "test") - (a.group === "test")).map(p => [inZip(p), p.cut ? new TextEncoder().encode(p.cut) : stlBytes(loose({ geo: { P: p.P, I: p.I } }))]);
    saveFile(`${here.product}-${m.plan.cal.id}-${m.plan.count}.zip`, zipped([...files, ["read-me.txt", new TextEncoder().encode(readMe(m))]]));
  };

  return {
    enter, leave, grab, hover, swing, pick: id => { if (here && table && calOf(id)) choose(id); },
    get plan() { return plan; }, get shown() { return model && model.plan; }, get input() { return model && model.input; }, get whole() { return !!model?.whole; }, get idle() { return !!here && !soon && !later && !busy; }, get out() { return model?.way ? outs.at(-1) : 0; }, get slides() { return model?.way ? kind().key : ""; },
  };
})();
