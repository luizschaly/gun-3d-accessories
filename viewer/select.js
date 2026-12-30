"use strict";
// Selecting and isolating, on every page but Build it. With Ctrl held (Cmd on a Mac), or Select pressed, a click takes a piece, a second one lets it go, and Ctrl+drag takes what a box has in it; Ctrl let go, or
// Isolate, leaves only those in sight. Then the bar over the model, the plate at the bottom left, and the card's faces "parts" (every group and part, with an eye) and "selected".
// Hiding is only not drawing: nothing here touches a body, a weight or a time.
//
// A piece is a key, keyOf(): "<part>.<frame>.<drawer>.<which of the same>", the same on every page: runner.0.1.2. The part is its id in the config (products/README.md, "Parts"), the frame its number from
// below, in a wall with its column and row when that isn't the first, "-" stands for no drawer. What is isolated or hidden is kept as marks, not as the pieces there are now: a key, the beginning of one ("runner":
// every runner) or a group ("@runners"), so it holds for the next caliber, a higher stack and another page. In the address: "only~<mark>~<mark>…" and "faded"; "hide<n>-<n>…" are lines of the Editor's list.
const Pieces = (() => {
  const picked = new Set(), hidden = new Set(), faded = new Set();      // keys: selected just now, out of sight, only faintly there
  const DEEP = 20, FAR = 5, BARE = { only: null, off: [], clear: [], fade: false, title: "" };      // how many steps back; px a pointer goes before it draws a box
  // only: the marks that are left in sight (null: nothing is isolated), off: those hidden, clear: those one looks through (Fade, on a part), fade: what is out of sight is there faintly, title: what was isolated, in words
  let S = BARE, back = [], lines = null;               // lines: what the address hides by its line of the list, until the list is there
  let holding = false, tapping = false, touched = false, box = null;      // the key is down; Select is pressed; the selection was changed; {id, x, y, to, on}: the pointer that takes, and once on, its box
  const able = () => !!gl && !!cfg && !!mode && mode !== "build", busy = () => MS.on || ED.on || !!PS.name;      // busy: a click is for something else (measuring, changing a part, its stress)
  const keyed = e => Site.mac ? e.metaKey : e.ctrlKey, KEY = Site.mac ? "Meta" : "Control", TOLD = Site.mac ? "Cmd" : "Ctrl";

  // ---- the pieces there are
  let all = new Map(), of = null, many = -1;           // key -> {id, name, groups, items}, of these items
  const OWN = { rounds: "Rounds", cases: "Cases" };    // groups the viewer makes: they aren't parts
  function index() {
    if (of === items && many === items.length) return all;
    of = items; many = items.length; all = new Map(); const same = new Map();
    for (const it of items) {
      if (!it.id || it.ghost || it.overlay || it.tile) continue;
      const b = it.box, k = b ? b.k : it.layer ?? 0, place = [it.id, b && (b.i || b.j) ? [k, b.i, b.j].join("_") : k, it.drawer ?? "-"].join("."), n = it.id === "rounds" ? 0 : same.get(place) || 0; same.set(place, n + 1);      // a drawer's rounds are two items, cases and tips
      it.key = place + "." + n; const p = all.get(it.key);
      if (p) p.items.push(it); else all.set(it.key, { id: it.id, name: it.name, groups: it.groups || (OWN[it.id] ? [it.id] : []), items: [it] });
    }
    return all;
  }
  const keyOf = it => { index(); return it.key || ""; }, fits = (mark, key, p) => mark[0] === "@" ? p.groups.includes(mark.slice(1)) : key === mark || key.startsWith(mark + "."), some = (marks, key, p) => marks.some(m => fits(m, key, p));
  const group = id => [...index()].filter(([, p]) => p.groups.includes(id)).map(([k]) => k), named = name => [...index()].filter(([, p]) => p.name === name).map(([k]) => k);
  const groups = () => [...(cfg && cfg.groups || []), ...Object.entries(OWN).map(([id, name]) => ({ id, name }))].map(g => ({ ...g, keys: group(g.id) })).filter(g => g.keys.length);
  const tally = keys => { const cases = keys.filter(k => all.get(k)?.id === "cases").length; return keys.length - cases + (cases ? 1 : 0); };      // a machine's loose cases come and go: together they count as one
  const inSight = () => [...index().keys()].filter(k => !away.has(k));
  // As few marks as say these keys: whole groups, then every piece of a part, then single ones
  function marksOf(keys, grouped = true) {
    const want = new Set(keys), left = new Set(keys), out = [], take = (mark, its) => { if (its.length > 1 && its.every(k => want.has(k)) && its.some(k => left.has(k))) { out.push(mark); its.forEach(k => left.delete(k)); } };
    if (grouped) for (const g of groups()) take("@" + g.id, g.keys);
    for (const id of new Set([...left].map(k => all.get(k)?.id))) if (id) take(id, [...all].filter(([, p]) => p.id === id).map(([k]) => k));
    return [...out, ...left];
  }

  // ---- what is out of sight: worked out again when the pieces or the marks are others. What is isolated but isn't there (another front, another page) leaves no empty stage: then everything is shown
  const away = new Set(); let madeOf = null, madeBy = null;      // away: hidden, or with fade faintly there
  function sets() {
    const now = index(); if (now === madeOf && S === madeBy) return; madeOf = now; madeBy = S; for (const s of [away, hidden, faded]) s.clear();
    const only = S.only && [...now].some(([k, p]) => some(S.only, k, p)) ? S.only : null;
    for (const [k, p] of now) { if (only && !some(only, k, p) || some(S.off, k, p)) { away.add(k); (S.fade ? faded : hidden).add(k); } else if (some(S.clear, k, p)) faded.add(k); }
  }
  const seen = it => { const k = keyOf(it); if (!k || !able()) return true; sets(); return !hidden.has(k); };
  const ghostly = it => (holding || tapping) && able() && hidden.has(keyOf(it));      // hidden, but shown faintly while one selects: it can be added
  const apart = () => { sets(); return away.size > 0; };
  // How an item is drawn now: itself, or a copy that glows or is faint. The item stays as it is: a simulation reads its own
  const DIM = .16, THIN = .22;                         // beside what is isolated there can be a hundred of them; of parts one looks through, a few
  function look(it) {
    const k = keyOf(it); if (!k || !able()) return it; sets();
    if (holding || tapping) { if (picked.has(k)) return { ...it, mark: true }; if (hidden.has(k)) return { ...it, alpha: Math.min(it.alpha ?? 1, DIM), glow: 0 }; }
    return !faded.has(k) || ED.on || PS.name ? it : { ...it, alpha: Math.min(it.alpha ?? 1, away.has(k) ? DIM : THIN), skin: true };
  }

  // ---- changing it
  const save = () => ({ current: saveCurrentHash, try: tryHash, playground: playHash, simulate: simHash, live: liveHash })[mode]();
  function put(next, frame = true) { back.push(S); if (back.length > DEEP) back.shift(); S = next; after(frame); }
  function after(frame) {
    sets(); if (mode === "current") { markPick(); about(); } says(); save(); redraw(); if (frame) closer();
  }
  function closer() {                                  // the camera on what is in sight: the pieces isolated, or the page's own first look. A case that is followed keeps it
    if (mode === "simulate" && SIM.follow >= 0) return;
    const b = apart() && !S.fade && around(items.filter(it => visible(it) && !it.overlay && !it.tile && (it.alpha ?? 1) > .01).map(boxSeen));
    if (b) frameAll(true, b, 600); else if (mode === "simulate" || mode === "live") frameAll(true, simViews()[mode === "live" ? LV.view : SIM.view].box, 600); else frameAll(true);
  }
  function only(keys, title = "") {                    // these alone; all of them, or none that is there: everything
    keys = [...keys].filter(k => index().has(k)); if (!keys.length || keys.length === all.size) return show();
    put({ ...S, only: marksOf(keys), off: [], title });
  }
  function show() { if (S.only || S.off.length || S.clear.length) put(BARE); }
  function hide(keys) { sets(); const next = inSight().filter(k => !keys.includes(k)); if (S.only) { if (next.length) put({ ...S, only: marksOf(next), title: "" }); else show(); } else put({ ...S, off: [...S.off, ...marksOf(keys.filter(k => !away.has(k)), false)] }, false); }
  function bring(keys) {                               // some that were hidden are back
    sets(); if (!keys.some(k => away.has(k))) return; if (S.only) return only([...inSight(), ...keys]);
    const gone = [...away].filter(k => !keys.includes(k)), off = [...S.off.filter(m => ![...all].some(([k, p]) => fits(m, k, p))), ...marksOf(gone, false)]; put({ ...S, off, fade: S.fade && gone.length > 0 }, false);      // marks of what isn't here now stay: they are for another front
  }
  function through(keys) { const on = !keys.every(k => some(S.clear, k, index().get(k))), left = [...all].filter(([k, p]) => some(S.clear, k, p) && !keys.includes(k)).map(([k]) => k); put({ ...S, clear: marksOf(on ? [...left, ...keys] : left, false) }, false); }
  const fade = on => { if (apart() && on !== S.fade) put({ ...S, fade: on }); };
  function undo() { if (!back.length || holding || tapping) return false; S = back.pop(); after(true); return true; }
  function clear() { if (back.length) { back = []; says(); } }      // nothing to go back to: another product, or caliber
  function reset() { quit(); S = BARE; back = []; lines = null; says(); }

  // ---- the address
  function flags() {
    if (lines) return [lines.flag]; sets(); const out = [];
    if (S.only) { if (!all.size || away.size) out.push("only~" + S.only.join("~")); }
    else if (away.size) { const n = mode === "current" ? partRows().flatMap((r, i) => named(r.name).every(k => away.has(k)) ? [[i + 1, named(r.name)]] : []) : []; out.push(n.flatMap(r => r[1]).length === away.size ? "hide" + n.map(r => r[0]).join("-") : "only~" + marksOf(inSight()).join("~")); }
    return out.length && S.fade ? [...out, "faded"] : out;
  }
  function read(fl) {                                  // what a link says of it; nothing: all is shown
    reset(); const marks = (fl.find(f => f.startsWith("only~")) || "").split("~").slice(1).filter(m => /^@?[\w-]+(\.[\w-]+)*$/.test(m)), n = (fl.find(f => /^hide\d/.test(f)) || "").match(/\d+/g);
    if (marks.length) S = { ...BARE, only: marks, fade: fl.includes("faded") }; else if (n) S = { ...BARE, fade: fl.includes("faded") };
    if (!marks.length) lines = n ? { flag: "hide" + n.join("-"), is: (_, i) => n.includes(String(i + 1)) } : fl.includes("nocas") ? { flag: "nocas", is: r => r.kind === "support" || r.kind === "lid" } : null;
  }
  const apartFrom = hash => plainHash(hash).split("/").filter(s => !/^(only~|hide\d|faded)/.test(s));      // an address of the sorter's pages, its places in order: what is isolated is one of its own
  function settle() {                                  // a page has all of its pieces, or others than before: what isn't there any more is forgotten
    const was = S; index();
    if (lines && mode === "current") { const off = partRows().filter(lines.is).flatMap(r => marksOf(named(r.name), false)); S = off.length ? { ...S, off } : BARE; lines = null; }
    if (S.only) { const left = S.only.filter(m => [...all].some(([k, p]) => fits(m, k, p))); if (!left.length) S = BARE; else if (left.length < S.only.length) S = { ...S, only: left }; }
    for (const k of picked) if (!all.has(k)) picked.delete(k);
    sets(); says(); if (S !== was && mode !== "current") save();
  }

  // ---- selecting. It starts from what is isolated: a click on one of those takes it out, on a faint one adds it
  function start() { sets(); picked.clear(); touched = false; if (S.only && away.size) for (const k of inSight()) picked.add(k); if (mode === "playground") playHover(null); canvas.style.cursor = "crosshair"; redraw(); }
  function hold() { if (holding || tapping || !able() || busy()) return; holding = true; start(); says(); }
  function choose(on) {                                // the button Select
    if (!on) return quit(); if (!able() || tapping) return; if (busy()) { Card.back(true); measureMode(false); }
    if (!holding) start(); holding = false; tapping = true; sheet($("tselect")); says();
  }
  const sheet = from => { if (Card.at !== "parts" && Card.at !== "selected" && (from || !Card.folded)) Card.go("selected", { from }); };
  function wait() { if (!holding) return; if (touched && picked.size) { holding = false; tapping = true; says(); } else quit(); }      // the key went to something else, or came up where nobody saw it: the selection waits, as if Select were pressed
  function quit() { if (!holding && !tapping) return; holding = tapping = touched = false; picked.clear(); unbox(); canvas.style.cursor = ""; Card.leave("selected"); says(); redraw(); }
  function finish() { const keys = [...picked], did = touched; quit(); if (!did) return; if (keys.length) only(keys); else show(); }      // nothing done, nothing changes; the last one taken out: everything
  function toggle(keys) {
    if (!keys.length) return; if (keys.every(k => picked.has(k))) keys.forEach(k => picked.delete(k)); else keys.forEach(k => picked.add(k));
    touched = true; sheet(); says(); redraw();
  }
  addEventListener("keydown", e => {
    if (e.key === KEY) { if (!e.repeat && !Site.typing(e) && !document.querySelector("dialog[open]")) hold(); } else if (holding && !/^(Shift|Alt)$/.test(e.key)) wait();      // a shortcut: it does what it always does
  }, true);
  addEventListener("keyup", e => { if (e.key === KEY && holding) finish(); }, true);
  addEventListener("blur", wait); document.addEventListener("visibilitychange", () => { if (document.hidden) wait(); });
  Card.holds(() => { const on = holding || tapping; quit(); return on; });

  // ---- the pointer, asked by render.js before anything else. true: it is for selecting
  function grab(e) {
    if (e.button || !keyed(e) || !able() || busy()) return false; if (!tapping) hold();
    box = { id: e.pointerId, x: e.clientX, y: e.clientY, to: [e.clientX, e.clientY], on: false }; return true;
  }
  function drag(e) {
    if (holding && e.pointerType === "mouse" && !keyed(e)) wait();      // the key was let go outside the window
    if (!box || box.id !== e.pointerId) return (holding || tapping) && !ptrs.has(e.pointerId);
    box.to = [e.clientX, e.clientY]; box.on ||= Math.hypot(e.clientX - box.x, e.clientY - box.y) > FAR;
    if (box.on) { const c = canvas.getBoundingClientRect(), [x0, x1] = [box.x, box.to[0]].sort((a, b) => a - b), [y0, y1] = [box.y, box.to[1]].sort((a, b) => a - b); $("pbox").hidden = false; Object.assign($("pbox").style, { left: x0 - c.left + "px", top: y0 - c.top + "px", width: x1 - x0 + "px", height: y1 - y0 + "px" }); }
    return true;
  }
  function drop(e, lost) {
    if (!box || box.id !== e.pointerId) return false; const b = box; unbox(); if (lost || !holding && !tapping) return true;
    if (!b.on) tap(e); else { const keys = within(b.x, b.y, ...b.to).filter(k => !picked.has(k)); if (keys.length) toggle(keys); } return true;
  }
  function unbox() { box = null; $("pbox").hidden = true; }
  function tap(e) { const hit = pickPoint(e, true), k = hit && keyOf(hit.it); if (k) toggle([k]); }
  // What a box in the window has in it whole, and seen from there: a ray through some of its triangles meets nothing before it
  function within(ax, ay, bx, by) {
    const c = canvas.getBoundingClientRect(), [x0, x1] = [ax - c.left, bx - c.left].sort((a, b) => a - b), [y0, y1] = [ay - c.top, by - c.top].sort((a, b) => a - b), inside = p => p && p[0] >= x0 && p[0] <= x1 && p[1] >= y0 && p[1] <= y1, N = 24;
    return [...index()].filter(([key, p]) => {
      const its = p.items.filter(it => (it.alpha ?? 1) > .01 && (visible(it) || ghostly(it))); if (!its.length || !its.every(it => { const [lo, hi] = boxSeen(it); return Array.from({ length: 8 }, (_, i) => toScreen(lo.map((v, a) => i >> a & 1 ? hi[a] : v))).every(inside); })) return false;
      return its.some(it => { const { P, I } = it.m.geo, n = Math.floor(it.m.count / 3); return Array.from({ length: N }, (_, j) => {
        const t = Math.floor((j + .5) * n / N), q = [0, 1, 2].map(i => { const v = 3 * (I ? I[3 * t + i] : 3 * t + i); return [P[v], P[v + 1], P[v + 2]]; }), s = toScreen(stands(it, [0, 1, 2].map(a => (q[0][a] + q[1][a] + q[2][a]) / 3)));
        return s; }).some(s => { const hit = s && pickPoint({ clientX: s[0] + c.left, clientY: s[1] + c.top }, true); return hit && keyOf(hit.it) === key; }); });
    }).map(([k]) => k);
  }

  // ---- the bar, the plate and the card
  function titled() {                                  // what is left in sight, in words
    if (!S.only) { const names = [...new Set([...(away.size ? away : faded)].map(k => all.get(k).name))]; return `${names.length === 1 ? names[0] : plural(tally([...away]), "piece")} ${away.size && !S.fade ? "hidden" : "faded"}`; }
    if (S.title) return S.title; const keys = inSight(), its = groups(); if (S.only.every(m => m[0] === "@") && S.only.length < 3) return S.only.map(m => its.find(g => "@" + g.id === m)?.name).filter(Boolean).join(", ");
    const names = [...new Set(keys.map(k => all.get(k).name))]; return names.length === 1 ? names[0] : "Your selection";
  }
  function says() {                                    // the bar, the plate and the two faces, as it is now
    const on = holding || tapping, had = $("pbar").contains(document.activeElement); press($("tselect"), on); press($("tpieces"), Card.at === "parts"); $("tools").classList.toggle("busy", !!ED.on); sets();
    const n = tally([...picked]), some = able() && !on && (away.size > 0 || faded.size > 0), pick = on && (tapping || n > 0) && !(phone() && Card.at === "selected");
    $("pbar").hidden = !some && !pick; for (const id of ["pdo", "pquit"]) $(id).hidden = !pick; for (const id of ["pshow", "pback", "pfade"]) $(id).hidden = !some;
    if (pick) refresh("ptold", n ? `<b>${plural(n, "piece")} selected</b>${holding ? `<span>Let go of <kbd>${TOLD}</kbd> to see only ${n === 1 ? "this" : "these"}</span>` : ""}` : `<b>${TOUCH ? "Tap" : "Click"} the pieces you want to see</b>`);
    else if (some) refresh("ptold", `<b>${esc(titled())}</b><span class="num">${tally(inSight())} of ${tally([...all.keys()])} pieces</span>`);
    $("pdo").disabled = $("psdo").disabled = !touched || !n && !away.size; $("pback").disabled = !back.length; $("pfade").disabled = !away.size; press($("pfade"), S.fade);
    if (had && (document.activeElement.hidden || document.activeElement.disabled || $("pbar").hidden)) (some && !$("pshow").hidden ? $("pshow") : $("tselect")).focus({ preventScroll: true });      // the button is gone: the keyboard stays near it
    if (Card.at === "parts") list(); else if (Card.at === "selected") taken();
  }
  // Which of the same it is, and where: "Runner, left", "Upper drawer"
  function where(key) {
    const p = all.get(key), it = p.items[0], stem = key.replace(/\.\d+$/, ""), its = [...all].filter(([k]) => k.replace(/\.\d+$/, "") === stem); let which = "";
    if (its.length === 2 && p.id !== "cases") { const [a, b] = its.map(([, q]) => { const [lo, hi] = boxSeen(q.items[0]); return lo.map((v, i) => v + hi[i]); }), by = sub(a, b), i = by.reduce((m, v, k) => Math.abs(v) > Math.abs(by[m]) + 1 ? k : m, 0), first = its[0][0] === key; if (Math.abs(by[i]) > 1) which = [["left", "right"], ["front", "back"], ["lower", "upper"]][i][+(by[i] > 0 === first)]; }
    else if (its.length > 2 && p.id !== "cases") which = `${its.findIndex(([k]) => k === key) + 1} of ${its.length}`;
    const frames = new Set([...all.keys()].map(k => k.split(".")[1])), two = new Set([...all.keys()].map(k => k.split(".")[2]).filter(d => d !== "-")).size > 1, b = it.box, k = b ? b.k : it.layer, cols = b ? [...new Set(PL.boxes.map(q => q.i))].sort((m, n) => m - n) : [];
    return [p.name + (p.id === "cases" ? " case" : which && ", " + which), [two && it.drawer !== undefined && (it.drawer ? "upper drawer" : "lower drawer"), frames.size > 1 && k !== undefined && `${(cfg.unit || "Tray").toLowerCase()} ${k + 1}`, cols.length > 1 && `column ${cols.indexOf(b.i) + 1}`, b && PL.boxes.some(q => q.j) && (b.j ? "back row" : "front row")].filter(Boolean).join(", ")];
  }
  const css = c => `rgb(${c.map(v => Math.round(v * 255)).join(" ")})`, mark = it => `<i class="swatch" style="background:${css(it.own?.length ? it.own : it.col)}"></i>`;
  function taken() {                                   // the face "selected"; on a phone it is the sheet one selects with (viewer.css)
    const n = tally([...picked]); $("ctitle").textContent = phone() && n ? `${plural(n, "piece")} selected` : "Selected";
    fill($("psel"), `<p class="soft${n && !phone() ? " sr" : ""}">${TOUCH ? "Tap" : "Click"} a piece to add it, ${TOUCH ? "tap" : "click"} it again to take it out.</p>
      ${n && !phone() ? `<ul class="picked">${[...picked].map((k, i) => { const [name, at] = where(k); return `<li>${mark(all.get(k).items[0])}<span>${esc(name)}</span>${at ? `<small>${esc(at[0].toUpperCase() + at.slice(1))}</small>` : ""}<button class="btn icon bare" id="px${i}" data-out="${k}" aria-label="Take out ${esc(name)}${at ? ", " + esc(at) : ""}">${icon("close")}</button></li>`; }).join("")}</ul>` : ""}
      <h3 class="soft">Add a whole group</h3><div class="chips">${groups().map(g => `<button class="btn" id="pc-${g.id}" data-group="${g.id}" aria-pressed="${g.keys.every(k => picked.has(k))}">${esc(g.name)}</button>`).join("")}</div>`);
  }
  const hits = (text, q) => text.toLowerCase().includes(q);
  function rowsNow() {                                 // the parts by name, in the order they are drawn: {name, keys, it}. The loose cases of a machine are a group, not a part
    const rows = new Map(); for (const [k, p] of index()) if (p.id !== "cases") { const r = rows.get(p.name); if (r) r.keys.push(k); else rows.set(p.name, { name: p.name, keys: [k], groups: p.groups, it: p.items[0] }); }
    return [...rows.values()];
  }
  function list() {                                    // the face "parts": the groups, then every part, each with an eye; in the Editor with what it weighs
    sets(); const q = $("pfind").value.trim().toLowerCase(), its = groups(), on = holding || tapping, ed = mode === "current", rows = rowsNow(), figs = new Map(ed ? partRows().map(p => [p.name, p]) : []), title = g => its.find(k => k.id === g)?.name || "";
    const alone = keys => S.only && !on && away.size && keys.length === all.size - away.size && keys.every(k => !away.has(k)), state = keys => { const out = keys.filter(k => away.has(k)).length; return { off: out === keys.length, part: out > 0 && out < keys.length ? keys.length - out : 0, on: on ? keys.every(k => picked.has(k)) : !!alone(keys) }; };
    const eye = (id, what, name, off) => `<button class="btn icon bare" id="${id}" ${what} data-off="${off}" title="${off ? "Show" : "Hide"} ${esc(name)}" aria-label="${off ? "Show" : "Hide"} ${esc(name)}">${icon(off ? "hidden" : "eye")}</button>`;
    const some = its.filter(g => hits(g.name, q)), parts = rows.map((r, i) => ({ ...r, i })).filter(r => hits(r.name, q) || r.groups.some(g => hits(title(g), q))), share = r => { const p = figs.get(r.name), own = k => r.keys.length > 1 && p.kind === "rounds" ? all.get(k).items.reduce((a, it) => a + it.m.count, 0) : 1, sum = r.keys.reduce((a, k) => a + own(k), 0); return p.n * r.keys.filter(k => !away.has(k)).reduce((a, k) => a + own(k), 0) / sum; };      // how many of it are in sight; rounds stand in several drawers, so many in each
    const sum = ed ? rows.reduce((a, r) => a + share(r) * (figs.get(r.name).g || 0), 0) : 0;
    fill($("prows"), `${some.length ? `<div><h3 class="soft">Groups</h3><ul class="parts-list">${some.map(g => { const s = state(g.keys), n = g.id === "cases" ? "" : g.keys.length; return `<li class="${s.off ? "away" : ""}${s.on ? " only" : ""}"><button class="pickrow" id="pg-${g.id}" data-group="${g.id}" aria-pressed="${s.on}"><span>${esc(g.name)}</span><small class="num">${s.part ? `${s.part} of ${n}` : n}</small></button>${eye("pv-" + g.id, `data-eyes="${g.id}"`, g.name, s.off)}</li>`; }).join("")}</ul></div>` : ""}
      ${parts.length ? `<div><h3 class="soft">Parts</h3><ul class="parts-list">${parts.map(r => { const s = state(r.keys), p = figs.get(r.name), n = p ? p.n : r.keys.length, clear = !s.off && !away.has(r.keys[0]) && faded.has(r.keys[0]), tells = [s.part ? `${s.part} of ${r.keys.length}` : n > 1 && `×${n}`, ed && changesTo(r.it.src && r.it.src.file) && "changed", clear && "faded"].filter(Boolean);
        return `<li class="${s.off ? "away" : ""}${s.on ? " only" : ""}"><button class="pickrow" id="pl${r.i}" data-pick="${esc(r.name)}"${ed && !on ? "" : ` aria-pressed="${s.on}"`}>${mark(r.it)}<span>${esc(r.name)}</span>${tells.map(t => `<small class="num">${t}</small>`).join("")}</button>${p && p.g ? `<span class="num soft">${grams(p.g * p.n)}</span>` : ""}${eye("pe" + r.i, `data-eye="${esc(r.name)}"`, r.name, s.off)}</li>`; }).join("")}</ul></div>` : ""}
      ${some.length + parts.length ? "" : `<p class="soft">Nothing here is called “${esc(q)}”. Try frame, drawer or lid.</p>`}
      ${ed && !q ? facts([["Weight", sum && `${grams(sum)}${rows.some(r => figs.get(r.name).kind === "rounds" && share(r)) ? ", rounds included" : ""}`], ["Size", size(bounds(items.filter(visible)))]]) + `<p class="note">${sum ? (cal.print_parts ? "Printed parts weigh what the slicer says. " : "Printed parts weigh what their models say. ") : ""}Pick a part here or on the model${rows.some(r => editable(r.it)) ? " to change its shape" : " to see it alone"}.</p>` : ""}`);
  }
  $("pfind").oninput = () => list();
  $("prows").onclick = e => {
    const b = e.target.closest("button"); if (!b) return; const { group: g, pick, eyes, eye } = b.dataset, keys = g || eyes ? group(g || eyes) : named(pick ?? eye); if (keyed(e) && (g || pick)) hold();
    if (eyes || eye) { if (keys.every(k => away.has(k))) bring(keys); else { hide(keys); if (PICK && named(PICK).every(k => away.has(k))) partPick(null); } }
    else if (holding || tapping) toggle(keys); else if (pick && mode === "current") partPick(pick, b); else if (b.getAttribute("aria-pressed") === "true") show(); else only(keys, g ? groups().find(k => k.id === g).name : "");
  };
  $("psel").onclick = e => { const b = e.target.closest("button"); if (b) toggle(b.dataset.out ? [b.dataset.out] : group(b.dataset.group)); };
  $("prows").onpointerover = e => { const row = e.pointerType === "mouse" && e.target.closest("li"), b = row && row.querySelector("[data-pick]"); listOver(b ? b.dataset.pick : null); };
  $("prows").onpointerleave = () => listOver(null);
  $("tselect").onclick = () => choose(!(holding || tapping));
  $("tpieces").onclick = () => { if (Card.at === "parts" && !Card.folded) { Card.back(); return; } if (busy()) { Card.back(true); measureMode(false); } if (Card.at === "selected") Card.back(); Card.go("parts", { from: $("tpieces") }); };
  for (const [id, f] of [["pdo", finish], ["psdo", finish], ["pquit", quit], ["psquit", quit], ["pshow", show], ["pback", undo], ["pfade", () => fade(!S.fade)]]) $(id).onclick = () => f();
  document.addEventListener("face", () => { if (Card.at !== "parts") $("pfind").value = ""; says(); });

  return { picked, hidden, faded, only, show, undo, group, flags, read, hide, bring, through, fade, choose, clear, reset, settle, apartFrom, named, look, seen, ghostly, able, grab, drag, drop, tap, wait, quit, list, keyOf, apart,
    count: () => { index(); return tally([...all.keys()]); }, faint: it => { sets(); return faded.has(keyOf(it)); }, get holding() { return holding; }, get choosing() { return holding || tapping; } };
})();
const keyOf = Pieces.keyOf;
