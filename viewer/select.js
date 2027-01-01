"use strict";
// Selecting and isolating, on every page but the assembly. With Ctrl held (Cmd on a Mac), or Select pressed, a click takes a piece, a second one lets it go, and Ctrl+drag takes what a box has in it; Ctrl let go, or
// Isolate, leaves only those in sight. Then the bar over the model, the plate at the bottom left, and the card's faces "parts" (every group and part, with an eye) and "selected".
// Hiding is only not drawing: nothing here touches a body, a weight or a time.
//
// A piece is a key, keyOf(): "<part>.<frame>.<drawer>.<which of the same>", the same on every page: runner.0.1.2. The part is its id in the config (products/README.md, "Parts"), the frame its number from
// below, in a wall with its column and row when that isn't the first, "-" stands for no drawer. What is isolated or hidden is kept as marks, not as the pieces there are now: a key, the beginning of one ("runner":
// every runner) or a group ("@runners"), so it holds for the next caliber, a higher stack and another page. A row of the list is every piece of its name, also those to come: row(); a piece clicked on the model is its key.
// only(), hide(), bring() and through() take marks; keys are marks too. In the address: "only~<mark>~<mark>…" is what is isolated, "off~<mark>~…" what is hidden, out of that or of everything, and "faded"; an old link's "hide<n>-<n>…" are lines of the Editor's list.
const Pieces = (() => {
  const picked = new Set(), hidden = new Set(), faded = new Set();      // keys: selected just now, out of sight, only faintly there
  const DEEP = 20, FAR = 5, BARE = { only: null, off: [], clear: [], fade: false, title: "" };      // how many steps back; px a pointer goes before it draws a box
  // only: the marks that are left in sight (null: nothing is isolated), off: those hidden, out of only or of everything, clear: those one looks through (Fade, on a part), fade: what is out of sight is there faintly, title: what was isolated, in words
  let S = BARE, back = [], lines = null;               // lines: what the address hides by its line of the list, until the list is there
  let holding = false, tapping = false, touched = false, box = null, asked = new Set();      // the key is down; Select is pressed; the selection was changed; {id, x, y, to, on}: the pointer that takes, and once on, its box; the marks by which some of them were taken: rows and groups of the list
  const able = () => !!gl && !!cfg && !!mode && mode !== "assemble" && mode !== "custom", busy = () => MS.on || ED.on || !!PS.name;      // busy: a click is for something else (measuring, changing a part, its stress)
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
  const keysOf = marks => [...index()].filter(([k, p]) => some(marks, k, p)).map(([k]) => k), piecesOf = id => [...index()].filter(([, p]) => p.id === id).map(([k]) => k);
  const row = name => { const keys = named(name), ids = [...new Set(keys.map(k => all.get(k).id))]; return ids.flatMap(id => { const its = piecesOf(id); return its.every(k => keys.includes(k)) ? [id] : its.filter(k => keys.includes(k)); }); };      // a part's id, if it has no other name
  // As few marks as say these keys: whole groups, then every piece of a part, then single ones. wide: a part there is only one of is meant as a part, not as that piece
  function marksOf(keys, { grouped = true, wide = false } = {}) {
    const want = new Set(keys), left = new Set(keys), out = [], take = (mark, its, n) => { if (its.length >= n && its.every(k => want.has(k)) && its.some(k => left.has(k))) { out.push(mark); its.forEach(k => left.delete(k)); } };
    if (grouped) for (const g of groups()) take("@" + g.id, g.keys, 2);
    for (const id of new Set([...left].map(k => all.get(k).id))) take(id, piecesOf(id), wide ? 1 : 2);
    return [...out, ...left];
  }
  const tidy = (marks, how) => { const wide = marks.filter(m => !all.has(m)), rest = marks.filter(m => all.has(m) && !some(wide, m, all.get(m))); return [...new Set([...wide, ...marksOf(rest, how)])]; };      // single pieces that are together a part or a group are said as one
  const less = (marks, keys) => marks.flatMap(m => { const its = keysOf([m]); return its.some(k => keys.includes(k)) ? marksOf(its.filter(k => !keys.includes(k)), { grouped: false, wide: true }) : [m]; });      // the marks without these; those of what isn't here now stay: they are for another front

  // ---- what is out of sight: worked out again when the pieces or the marks are others. What is isolated but isn't there (another front, another page) leaves no empty stage: then everything is shown
  const away = new Set(); let madeOf = null, madeBy = null;      // away: hidden, or with fade faintly there
  const lone = (by = S) => by.only && [...index()].some(([k, p]) => some(by.only, k, p) && !some(by.off, k, p)) ? by.only : null;      // what is isolated, if any of it is here and not hidden: else the stage would be empty. Ask this, not S.only
  function made(by) {                                  // [away, faintly there] by these marks: keys
    const now = index(), only = lone(by), out = [], faint = [];
    for (const [k, p] of now) { if (only && !some(only, k, p) || some(by.off, k, p)) { out.push(k); if (by.fade) faint.push(k); } else if (some(by.clear, k, p)) faint.push(k); }
    return [out, faint];
  }
  function sets() {
    const now = index(); if (now === madeOf && S === madeBy) return; madeOf = now; madeBy = S; for (const s of [away, hidden, faded]) s.clear();
    const [out, faint] = made(S); for (const k of out) { away.add(k); if (!S.fade) hidden.add(k); } for (const k of faint) faded.add(k);
  }
  const seen = it => { const k = keyOf(it); if (!k || !able()) return true; sets(); return !hidden.has(k); };
  const ghostly = it => (holding || tapping) && able() && hidden.has(keyOf(it));      // hidden, but shown faintly while one selects: it can be added
  const faint = it => !ED.on && !PS.name && (sets(), faded.has(keyOf(it)));      // a part that is changed, or whose stress is read, is solid: one sees it, and the pointer meets it
  const apart = () => { sets(); return away.size > 0; };
  // How an item is drawn now: itself, or a copy that glows or is faint. The item stays as it is: a simulation reads its own
  const DIM = .16, THIN = .22;                         // beside what is isolated there can be a hundred of them; of parts one looks through, a few
  function look(it) {
    const k = keyOf(it); if (!k || !able()) return it; sets();
    if (holding || tapping) { if (picked.has(k)) return { ...it, mark: true }; if (hidden.has(k)) return { ...it, alpha: Math.min(it.alpha ?? 1, DIM), glow: 0 }; }
    return !faint(it) ? it : { ...it, alpha: Math.min(it.alpha ?? 1, away.has(k) ? DIM : THIN), skin: true };
  }

  // ---- changing it
  function here(by) {                                  // these marks, what is isolated without what isn't here any more
    if (!by.only || !index().size) return by; if (!lone(by)) return { ...by, only: null, title: "" };
    const only = by.only.filter(m => keysOf([m]).length); return only.length === by.only.length ? by : { ...by, only };
  }
  const save = () => ({ current: saveCurrentHash, try: tryHash, playground: playHash, simulate: simHash, live: liveHash })[mode]();
  function put(next, frame = true) { lines = null; back.push(S); if (back.length > DEEP) back.shift(); S = here(next); after(frame); }
  function after(frame) {
    sets(); if (mode === "current") { markPick(); about(); } says(); save(); redraw(); if (frame) closer();
  }
  function closer() {                                  // the camera on what is in sight: the pieces isolated, or the page's own first look. A case that is followed keeps it
    if (mode === "simulate" && SIM.follow >= 0) return;
    const b = apart() && !S.fade && around(items.filter(it => visible(it) && !it.overlay && !it.tile && (it.alpha ?? 1) > .01).map(boxSeen));
    if (b) frameAll(true, b, 600); else if (mode === "simulate" || mode === "live") frameAll(true, simViews()[mode === "live" ? LV.view : SIM.view].box, 600); else frameAll(true);
  }
  function only(marks, title = "") {                   // these alone; all of them, or none that is there: everything
    const n = keysOf(marks).length; if (!n || n === all.size) return show();
    put({ ...S, only: tidy(marks), off: [], title });
  }
  function show() { if (S.only || S.off.length || S.clear.length) put(BARE); }
  function hide(marks) {                               // the last one in sight of those isolated: then everything is back
    sets(); const keys = keysOf(marks), alone = !!lone(); if (keys.every(k => away.has(k))) return; if (alone && inSight().every(k => keys.includes(k))) return show();
    put({ ...S, off: tidy([...S.off, ...marks], { grouped: false }), title: "" }, alone);
  }
  function bring(marks) {                              // some that were hidden are back: no longer hidden, and among what is isolated
    sets(); const keys = keysOf(marks), only = lone(), rest = [...away].some(k => !keys.includes(k)); if (!keys.some(k => away.has(k))) return;
    put({ ...S, only: only && rest ? tidy([...only, ...marks.filter(m => !keysOf([m]).every(k => some(only, k, all.get(k))))]) : null, off: less(S.off, keys), fade: S.fade && rest, title: "" }, !!only);
  }
  function through(marks) { const keys = keysOf(marks); put({ ...S, clear: keys.every(k => some(S.clear, k, all.get(k))) ? less(S.clear, keys) : tidy([...S.clear, ...marks], { grouped: false }) }, false); }
  const fade = on => { if (apart() && on !== S.fade) put({ ...S, fade: on }); };
  const sight = by => made(by).join("|"), step = () => { const now = sight(S); let i = back.length - 1; while (i >= 0 && sight(back[i]) === now) i--; return i; };      // the last step back that one would see: what was isolated can be gone since
  function undo() { if (holding || tapping) return false; const i = step(); if (i < 0) return false; S = here(back[i]); back.length = i; after(true); return true; }
  function clear() { if (back.length) { back = []; says(); } }      // nothing to go back to: another product, or caliber
  function reset() { quit(); S = BARE; back = []; lines = null; says(); }

  // ---- the address
  function flags() {
    if (lines) return S.fade ? [lines.flag, "faded"] : [lines.flag];
    const only = index().size ? lone() : S.only, out = [only && "only~" + only.join("~"), S.off.length && "off~" + S.off.join("~")].filter(Boolean);
    return out.length && S.fade ? [...out, "faded"] : out;
  }
  function read(fl) {                                  // what a link says of it; nothing: all is shown
    reset(); const said = flag => (fl.find(f => f.startsWith(flag)) || "").split("~").slice(1).filter(m => /^@?[\w-]+(\.[\w-]+)*$/.test(m)), only = said("only~"), off = said("off~"), n = (fl.find(f => /^hide\d/.test(f)) || "").match(/\d+/g);
    if (only.length || off.length || n) S = { ...BARE, only: only.length ? only : null, off, fade: fl.includes("faded") };
    if (!only.length && !off.length) lines = n ? { flag: "hide" + n.join("-"), is: (_, i) => n.includes(String(i + 1)) } : fl.includes("nocas") ? { flag: "nocas", is: r => r.kind === "support" || r.kind === "lid" } : null;
  }
  const said = () => (plainHash(ADDRESS.next ?? location.hash)).split(/[/,]/).filter(f => /^(only~|off~|hide\d|faded|nocas$)/.test(f)).join();      // what the address says of it now
  const apartFrom = hash => plainHash(hash).split("/").filter(s => !/^(only~|off~|hide\d|faded|friction)/.test(s));      // an address of the sorter's pages, its places in order: what is isolated is one of its own, with whether friction is shown
  function settle() {                                  // a page has all of its pieces, or others than before: what isn't there any more is forgotten, and the address says what is
    index();
    if (lines && mode === "current") { const off = partRows().filter(lines.is).flatMap(r => row(r.name)); S = off.length ? { ...S, off } : BARE; lines = null; }
    S = here(S);
    for (const k of picked) if (!all.has(k)) picked.delete(k);
    sets(); says(); if (mode !== "current" && flags().join() !== said()) save();      // the Editor does so itself, once all of it is there
  }

  // ---- selecting. It starts from what is isolated: a click on one of those takes it out, on a faint one adds it
  function start() { sets(); picked.clear(); asked.clear(); touched = false; if (lone() && away.size) { for (const k of inSight()) picked.add(k); for (const m of S.only) asked.add(m); } if (mode === "playground") playHover(null); canvas.style.cursor = "crosshair"; redraw(); }
  const handOn = () => LV.grab || ED.hand || TR.hand;      // the crank, a part's arrow, a part in Try it: the hand keeps it till it lets go
  function hold() { if (holding || tapping || !able() || busy() || handOn()) return; holding = true; start(); says(); }
  function choose(on) {                                // the button Select
    if (!on) return quit(); if (!able() || tapping) return; if (busy()) { Card.back(true); measureMode(false); }
    if (!holding) start(); holding = false; tapping = true; sheet($("tselect")); says();
  }
  const sheet = from => { if (Card.at !== "parts" && Card.at !== "selected" && (from || !Card.folded)) Card.go("selected", { from }); };
  function wait() { if (!holding) return; if (touched && picked.size) { holding = false; tapping = true; says(); } else quit(); }      // the key went to something else, or came up where nobody saw it: the selection waits, as if Select were pressed
  function quit() { if (!holding && !tapping) return; holding = tapping = touched = false; picked.clear(); unbox(); canvas.style.cursor = ""; Card.leave("selected"); says(); redraw(); }
  function finish() {
    if (box) reach(box); const keys = [...picked], by = [...asked].filter(m => keysOf([m]).every(k => picked.has(k))), did = touched; quit(); if (!did) return; if (keys.length) only([...by, ...keys]); else show();      // nothing done, nothing changes; the last one taken out: everything
  }
  function untake(marks, keys) {                       // out again; but what another row or group that was asked for shares with it stays, unless all of it is in there: then it goes out of that one
    const wide = marks.filter(m => !all.has(m)); for (const m of wide) asked.delete(m); const kept = new Set(wide.length ? [...asked].map(m => keysOf([m])).filter(its => its.every(k => picked.has(k))).flat() : []), out = keys.filter(k => !kept.has(k)); (out.length ? out : keys).forEach(k => picked.delete(k));
  }
  function toggle(marks) {
    const keys = keysOf(marks); if (!keys.length) return; for (const m of marks) if (!all.has(m)) asked.add(m); if (keys.every(k => picked.has(k))) untake(marks, keys); else keys.forEach(k => picked.add(k));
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
    if (e.button || !keyed(e) || !able() || busy()) return false; if (!tapping) hold(); if (!holding && !tapping) return false;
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
    if (!box || box.id !== e.pointerId) return false; if (lost || !holding && !tapping) unbox(); else reach(box); return true;
  }
  function reach(b) {                                  // the button is up, or the key that began it: what is in the box, or under the pointer
    unbox(); if (!b.on) return tap({ clientX: b.x, clientY: b.y }); const keys = within(b.x, b.y, ...b.to).filter(k => !picked.has(k)); if (keys.length) toggle(keys);
  }
  function unbox() { box = null; $("pbox").hidden = true; }
  function tap(e) { const hit = pickPoint(e, true), k = hit && keyOf(hit.it); if (k) toggle([k]); }
  // What a box in the window has in it whole, and seen from there
  function within(ax, ay, bx, by) {
    const c = canvas.getBoundingClientRect(), [x0, x1] = [ax - c.left, bx - c.left].sort((a, b) => a - b), [y0, y1] = [ay - c.top, by - c.top].sort((a, b) => a - b), lists = pickable(true), round = new Map(lists.flat().map(it => [it, outline(it)]));
    const inside = it => { const r = round.get(it); return r && r[0] >= x0 && r[1] >= y0 && r[2] <= x1 && r[3] <= y1; }, near = ([x, y]) => lists.map(l => l.filter(it => { const r = round.get(it); return !r || x >= r[0] && y >= r[1] && x <= r[2] && y <= r[3]; }));      // a ray can only meet what is drawn round its place
    const whole = [...index()].filter(([, p]) => { const its = p.items.filter(it => round.has(it)); return its.length && its.every(inside); }), met = new Set();      // met: what a ray came upon, whichever piece it was meant for
    for (let j = 0; j < RAYS; j++) for (const [key, p] of whole) for (const it of p.items) { if (met.has(key)) break; const at = round.has(it) && spot(it, j), hit = at && pickPoint({ clientX: at[0] + c.left, clientY: at[1] + c.top }, true, near(at)); if (hit) met.add(keyOf(hit.it)); }
    return whole.map(([key]) => key).filter(key => met.has(key));
  }
  function outline(it) {                               // the rectangle round an item in the canvas; null: some of it is behind the camera
    const [lo, hi] = boxSeen(it), at = Array.from({ length: 8 }, (_, i) => toScreen(lo.map((v, a) => i >> a & 1 ? hi[a] : v))); if (!at.every(Boolean)) return null;
    const [xs, ys] = [0, 1].map(a => at.map(q => q[a])); return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
  }
  const RAYS = 12;                                     // to so many places on a piece one looks before it counts as out of sight
  function spot(it, j) {                               // the j-th of them, in the canvas: the middle of one of its triangles
    const { P, I } = it.m.geo, t = 3 * Math.floor((j + .5) * Math.floor(it.m.count / 3) / RAYS), q = [0, 1, 2].map(i => { const v = 3 * (I ? I[t + i] : t + i); return [P[v], P[v + 1], P[v + 2]]; });
    return toScreen(stands(it, [0, 1, 2].map(a => (q[0][a] + q[1][a] + q[2][a]) / 3)));
  }

  // ---- the bar, the plate and the card
  function titled() {                                  // what is left in sight, in words
    if (!lone()) { const names = [...new Set([...(away.size ? away : faded)].map(k => all.get(k).name))]; return `${names.length === 1 ? names[0] : plural(tally([...away]), "piece")} ${away.size && !S.fade ? "hidden" : "faded"}`; }
    if (S.title) return S.title; const keys = inSight(), wide = S.only.filter(m => m[0] === "@").map(m => ({ m, has: new Set(keysOf([m])) }));      // the groups alone: a piece beside them would be in sight too, and there can be hundreds
    const said = wide.filter((a, i) => !wide.some((b, j) => j !== i && (b.has.size > a.has.size || b.has.size === a.has.size && j < i) && [...a.has].every(k => b.has.has(k)))).map(a => a.m);      // one that lies in another isn't told of
    if (said.length && said.length < 3 && keysOf(said).length === keys.length) return said.map(m => groups().find(g => "@" + g.id === m)?.name).filter(Boolean).join(", ");
    const names = [...new Set(keys.map(k => all.get(k).name))]; return names.length === 1 ? names[0] : "Your selection";
  }
  function says() {                                    // the bar, the plate and the two faces, as it is now
    const on = holding || tapping, had = $("pbar").contains(document.activeElement); press($("tselect"), on); press($("tpieces"), Card.at === "parts"); $("tools").classList.toggle("busy", !!ED.on); sets();
    const n = tally([...picked]), some = able() && !on && (away.size > 0 || faded.size > 0), pick = on && (tapping || n > 0) && !(phone() && Card.at === "selected");
    $("pbar").hidden = !some && !pick; for (const id of ["pdo", "pquit"]) $(id).hidden = !pick; for (const id of ["pshow", "pback", "pfade"]) $(id).hidden = !some;
    if (pick) refresh("ptold", n ? `<b>${plural(n, "piece")} selected</b>${holding ? `<span>Let go<i> of <kbd>${TOLD}</kbd></i> to see<i> only</i> ${n === 1 ? "this" : "these"}</span>` : ""}` : `<b>${TOUCH ? "Tap" : "Click"} the pieces<i> you want</i> to see</b>`);
    else if (some) refresh("ptold", `<b>${esc(titled())}</b><span class="num">${tally(inSight())} of ${tally([...all.keys()])} pieces</span>`);
    $("pdo").disabled = $("psdo").disabled = !touched || !n && !away.size; $("pback").disabled = !some || step() < 0; $("pfade").disabled = !away.size; press($("pfade"), S.fade);
    if (had && (document.activeElement.hidden || document.activeElement.disabled || $("pbar").hidden)) (some && !$("pshow").hidden ? $("pshow") : $("tselect")).focus({ preventScroll: true });      // the button is gone: the keyboard stays near it
    if (Card.at === "parts") list(); else if (Card.at === "selected") taken();
  }
  const stem = key => key.replace(/\.\d+$/, "");
  function kin() {                                     // of all pieces: those that differ only in their number, whether there are several frames, and both drawers
    const twins = new Map(), parts = [...all.keys()].map(k => k.split(".")); for (const e of all) { const k = stem(e[0]); if (twins.has(k)) twins.get(k).push(e); else twins.set(k, [e]); }
    return { twins, frames: new Set(parts.map(q => q[1])).size > 1, two: new Set(parts.map(q => q[2]).filter(d => d !== "-")).size > 1 };
  }
  // Which of the same it is, and where: "Runner, left", "Upper drawer"
  function where(key, { twins, frames, two }) {         // the rest: from kin()
    const p = all.get(key), it = p.items[0], its = twins.get(stem(key)); let which = "";
    if (its.length === 2 && p.id !== "cases") { const [a, b] = its.map(([, q]) => { const [lo, hi] = boxSeen(q.items[0]); return lo.map((v, i) => v + hi[i]); }), by = sub(a, b), i = by.reduce((m, v, k) => Math.abs(v) > Math.abs(by[m]) + 1 ? k : m, 0), first = its[0][0] === key; if (Math.abs(by[i]) > 1) which = [["left", "right"], ["front", "back"], ["lower", "upper"]][i][+(by[i] > 0 === first)]; }
    else if (its.length > 2 && p.id !== "cases") which = `${its.findIndex(([k]) => k === key) + 1} of ${its.length}`;
    const b = it.box, k = b ? b.k : it.layer, cols = b ? [...new Set(PL.boxes.map(q => q.i))].sort((m, n) => m - n) : [];
    return [p.name + (p.id === "cases" ? " case" : which && ", " + which), [two && it.drawer !== undefined && (it.drawer ? "upper drawer" : "lower drawer"), frames && k !== undefined && `${(cfg.unit || "Tray").toLowerCase()} ${k + 1}`, cols.length > 1 && `column ${cols.indexOf(b.i) + 1}`, b && PL.boxes.some(q => q.j) && (b.j ? "back row" : "front row")].filter(Boolean).join(", ")];
  }
  const css = c => `rgb(${c.map(v => Math.round(v * 255)).join(" ")})`, mark = it => `<i class="swatch" style="background:${css(it.own?.length ? it.own : it.col)}"></i>`;
  function taken() {                                   // the face "selected"; on a phone it is the sheet one selects with (viewer.css)
    const n = tally([...picked]), them = n && !phone() && kin(); $("ctitle").textContent = phone() && n ? `${plural(n, "piece")} selected` : "Selected";
    fill($("psel"), `<p class="soft${n && !phone() ? " sr" : ""}">${TOUCH ? "Tap" : "Click"} a piece to add it, ${TOUCH ? "tap" : "click"} it again to take it out.</p>
      ${n && !phone() ? `<ul class="picked">${[...picked].map((k, i) => { const [name, at] = where(k, them); return `<li>${mark(all.get(k).items[0])}<span>${esc(name)}</span>${at ? `<small>${esc(at[0].toUpperCase() + at.slice(1))}</small>` : ""}<button class="btn icon bare" id="px${i}" data-out="${k}" aria-label="Take out ${esc(name)}${at ? ", " + esc(at) : ""}">${icon("close")}</button></li>`; }).join("")}</ul>` : ""}
      <h3 class="soft">Add a whole group</h3><div class="chips">${groups().map(g => `<button class="btn" id="pc-${g.id}" data-group="${g.id}" aria-pressed="${g.keys.every(k => picked.has(k))}">${esc(g.name)}</button>`).join("")}</div>`);
  }
  const hits = (text, q) => text.toLowerCase().includes(q);
  function rowsNow() {                                 // the parts by name, in the order they are drawn: {name, keys, it}. The loose cases of a machine are a group, not a part
    const rows = new Map(); for (const [k, p] of index()) if (p.id !== "cases") { const r = rows.get(p.name); if (r) r.keys.push(k); else rows.set(p.name, { name: p.name, keys: [k], groups: p.groups, it: p.items[0] }); }
    return [...rows.values()];
  }
  // How a row stands: off (none of its pieces is in sight), part (so many of them are), on (it is selected, or what is isolated)
  function stateOf(keys) {
    const out = keys.filter(k => away.has(k)).length, alone = lone() && away.size && !out && keys.length === all.size - away.size;
    return { off: out === keys.length, part: out < keys.length && out ? keys.length - out : 0, on: holding || tapping ? keys.every(k => picked.has(k)) : !!alone };
  }
  const rowOf = (s, inside) => `<li class="${s.off ? "away" : ""}${s.on ? " only" : ""}">${inside}</li>`, partly = (s, n) => s.part ? `${s.part} of ${n}` : "";
  const eyeOf = (id, what, name, off) => `<button class="btn icon bare" id="${id}" ${what} data-off="${off}" title="${off ? "Show" : "Hide"} ${esc(name)}" aria-label="${off ? "Show" : "Hide"} ${esc(name)}">${icon(off ? "hidden" : "eye")}</button>`;
  function groupRow(g) {
    const s = stateOf(g.keys), n = g.id === "cases" ? "" : g.keys.length;
    return rowOf(s, `<button class="pickrow" id="pg-${g.id}" data-group="${g.id}" aria-pressed="${s.on}"><span>${esc(g.name)}</span><small class="num">${partly(s, n) || n}</small></button>${eyeOf("pv-" + g.id, `data-eyes="${g.id}"`, g.name, s.off)}`);
  }
  function partRow(r, p) {                             // p: what the Editor knows of it, its number and weight
    const s = stateOf(r.keys), n = p ? p.n : r.keys.length, clear = !s.off && !away.has(r.keys[0]) && faded.has(r.keys[0]), tells = [partly(s, r.keys.length) || n > 1 && `×${n}`, p && changesTo(r.it.src && r.it.src.file) && "changed", clear && "faded"].filter(Boolean);
    return rowOf(s, `<button class="pickrow" id="pl${r.i}" data-pick="${esc(r.name)}"${p && !holding && !tapping ? "" : ` aria-pressed="${s.on}"`}>${mark(r.it)}<span>${esc(r.name)}</span>${tells.map(t => `<small class="num">${t}</small>`).join("")}</button>${p && p.g ? `<span class="num soft">${grams(p.g * p.n)}</span>` : ""}${eyeOf("pe" + r.i, `data-eye="${esc(r.name)}"`, r.name, s.off)}`);
  }
  function shareOf(r, p) {                             // how many of it are in sight; rounds stand in several drawers, so many in each
    const own = k => r.keys.length > 1 && p.kind === "rounds" ? all.get(k).items.reduce((a, it) => a + it.m.count, 0) : 1, sum = keys => keys.reduce((a, k) => a + own(k), 0);
    return p.n * sum(r.keys.filter(k => !away.has(k))) / sum(r.keys);
  }
  function weighs(rows, figs) {                        // under the Editor's list: what is in sight weighs and measures
    const sum = rows.reduce((a, r) => a + shareOf(r, figs.get(r.name)) * (figs.get(r.name).g || 0), 0), rounds = rows.some(r => figs.get(r.name).kind === "rounds" && shareOf(r, figs.get(r.name)));
    return facts([["Weight", sum && `${grams(sum)}${rounds ? ", rounds included" : ""}`], ["Size", size(bounds(items.filter(visible)))]]) + `<p class="note">${sum ? (cal.print_parts ? "Printed parts weigh what the slicer says. " : "Printed parts weigh what their models say. ") : ""}Pick a part here or on the model${rows.some(r => editable(r.it)) ? " to change its shape" : " to see it alone"}.</p>`;
  }
  function list() {                                    // the face "parts": the groups, then every part, each with an eye; in the Editor with what it weighs
    sets(); const q = $("pfind").value.trim().toLowerCase(), its = groups(), rows = rowsNow(), figs = new Map(mode === "current" ? partRows().map(p => [p.name, p]) : []), called = g => its.find(k => k.id === g)?.name || "";
    const found = its.filter(g => hits(g.name, q)), parts = rows.map((r, i) => ({ ...r, i })).filter(r => hits(r.name, q) || r.groups.some(g => hits(called(g), q))), block = (title, lis) => lis.length ? `<div><h3 class="soft">${title}</h3><ul class="parts-list">${lis.join("")}</ul></div>` : "";
    fill($("prows"), `${block("Groups", found.map(groupRow))}
      ${block("Parts", parts.map(r => partRow(r, figs.get(r.name))))}
      ${found.length + parts.length ? "" : `<p class="soft">Nothing here is called “${esc(q)}”. Try frame, drawer or lid.</p>`}
      ${mode === "current" && !q ? weighs(rows, figs) : ""}`);
  }
  $("pfind").oninput = () => list();
  $("prows").onclick = e => {
    const b = e.target.closest("button"); if (!b) return; const { group: g, pick, eyes, eye } = b.dataset, marks = g || eyes ? ["@" + (g || eyes)] : row(pick ?? eye); if (keyed(e) && (g || pick)) hold();
    if (eyes || eye) { if (keysOf(marks).every(k => away.has(k))) bring(marks); else { hide(marks); if (PICK && named(PICK).every(k => away.has(k))) partPick(null); } }
    else if (holding || tapping) toggle(marks); else if (pick && mode === "current") partPick(pick, b); else if (b.getAttribute("aria-pressed") === "true") show(); else only(marks, g ? groups().find(k => k.id === g).name : "");
  };
  $("psel").onclick = e => { const b = e.target.closest("button"); if (b) toggle([b.dataset.out || "@" + b.dataset.group]); };
  $("prows").onpointerover = e => { const row = e.pointerType === "mouse" && e.target.closest("li"), b = row && row.querySelector("[data-pick]"); listOver(b ? b.dataset.pick : null); };
  $("prows").onpointerleave = () => listOver(null);
  $("tselect").onclick = () => choose(!(holding || tapping));
  $("tpieces").onclick = () => { if (Card.at === "parts" && !Card.folded) { Card.back(); return; } if (busy()) { Card.back(true); measureMode(false); } if (Card.at === "selected") Card.back(); Card.go("parts", { from: $("tpieces") }); };
  for (const [id, f] of [["pdo", finish], ["psdo", finish], ["pquit", quit], ["psquit", quit], ["pshow", show], ["pback", undo], ["pfade", () => fade(!S.fade)]]) $(id).onclick = () => f();
  document.addEventListener("face", () => { if (Card.at !== "parts") $("pfind").value = ""; says(); });

  return { picked, hidden, faded, only, show, undo, group, flags: () => [...flags(), ...Friction.flags()], read: fl => { read(fl); Friction.read(fl); }, save, hide, bring, through, fade, choose, clear, reset, settle, apartFrom, named, row, keysOf, look, seen, ghostly, able, grab, drag, drop, tap, wait, quit, list, keyOf, apart,
    count: () => { index(); return tally([...all.keys()]); }, faint, get holding() { return holding; }, get choosing() { return holding || tapping; } };
})();
const keyOf = Pieces.keyOf;
