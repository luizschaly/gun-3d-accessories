"use strict";
// The printing list: what the reader wants printed and for what printer, kept in this browser. Every page of the site loads it for count(), so it needs nothing to load; what reads a product (row(), wall(), order()) needs print/parts.js and the configs,
// {product: config, as it is in the file}: a config is read once, and is not to be changed after. The pieces that come of it are frozen but for their own fields. Without a document it tells nobody, and where there is no storage, or it throws, the list lasts as long as the page.
//
// A row: {product, caliber, variant, front, n, extra: {pieceKey: ±n}}, or a Playground's wall: {product, wall: {frames, drawers: [[caliber, variant, front, how many drawers]], joints: {accessory id: n}}, n, extra}
// Stored, under "print.list": {v: 1, rows, wall: {product: false | {pieceKey: ±n}}, settings, done: [plateKey], dropped: whether ticks were thrown away and nobody has seen to it yet}. "wall" is what the reader said of a product's "For the wall" row: taken away, or with pieces of their own; nothing: it is on as it comes
// Where the storage can't be written to, kept() says so.
// Every change fires "printlist" on the document, another tab's too; its detail: {ticksDropped}, true when the change threw away a tick
// A piece that row(), wall() and order() give has title, what it is called among the others there (Parts.titles()), and in a row need, how many the row takes by itself; order()'s has of, what asks for it: {product, caliber, variant, front: [names]}
// A piece's key, here and in "extra" and "settings.petg", is the product's own (Parts); order() gives the pieces the keys they have after the settings
const PrintList = (() => {
  const KEY = "print.list", ROWS = 100, SLICERS = ["prusa", "bambu", "orca", "other"], NOZZLES = ["0.4", "0.6"];
  const PRODUCT = /^[a-z0-9-]{1,60}$/, ID = /^[\w.-]{1,60}$/, COLOR = /^#[0-9a-f]{6}$/i;

  // ------------------------------------------------------------------ what may be in it: storage and links are read field by field, and what isn't one is left out
  const plain = o => !!o && typeof o === "object" && !Array.isArray(o), is = (re, s) => typeof s === "string" && re.test(s), copy = o => JSON.parse(JSON.stringify(o));
  const whole = (n, most = 999) => Math.min(most, Math.max(0, Math.trunc(+n) || 0));      // nothing, letters and what is below 0 are 0
  const int = (n, lo, hi) => Number.isInteger(n) && n >= lo && n <= hi, num = (n, lo, hi) => typeof n === "number" && n >= lo && n <= hi;
  const entries = (o, good, most = 200) => Object.fromEntries((plain(o) ? Object.entries(o) : []).filter(([k, v]) => k !== "__proto__" && good(k, v)).slice(0, most));
  const extraOf = o => entries(o, (k, v) => k.length <= 300 && int(v, -1e7, 1e7) && v !== 0);
  function wallOf(w) {
    if (!plain(w) || !Array.isArray(w.drawers) || w.drawers.length > ROWS) return null;
    const drawers = w.drawers.map(d => Array.isArray(d) && is(ID, d[0]) && [d[1], d[2]].every(x => x === undefined || x === null || is(ID, x)) && int(d[3], 1, 9999) ? [d[0], d[1] || null, d[2] || null, d[3]] : null);
    const joints = entries(w.joints, (k, v) => ID.test(k) && int(v, 0, 99999), 50);
    return drawers.includes(null) || !drawers.length && !Object.keys(joints).length ? null : { frames: whole(w.frames, 9999), drawers, joints };
  }
  function rowOf(r) {                                  // null: it can't be read
    if (!plain(r) || !is(PRODUCT, r.product)) return null;
    const n = whole(r.n === undefined ? 1 : r.n), extra = extraOf(r.extra), product = r.product;
    if (r.wall !== undefined) { const wall = wallOf(r.wall); return wall && { product, wall, n, extra }; }
    const { caliber, variant, front } = r; if (!is(ID, caliber) || ![variant, front].every(x => x === undefined || x === null || is(ID, x))) return null;
    return { product, caliber, ...(variant && { variant }), ...(front && { front }), n, extra };
  }
  const rowsOf = list => (Array.isArray(list) ? list : []).map(rowOf).filter(Boolean).slice(0, ROWS);
  const wallsOf = o => Object.fromEntries(Object.entries(entries(o, (k, v) => PRODUCT.test(k) && (v === false || plain(v)), ROWS)).map(([k, v]) => [k, v && extraOf(v)]));
  const DEFAULTS = { printer: null, bed: null, slicer: "other", nozzle: "0.4", colours: 1, petg: [], same: {}, tests: true };
  function bedOf(b) {
    const off = plain(b) && Array.isArray(b.off) && b.off.length <= 10 && b.off.every(r => Array.isArray(r) && r.length === 4 && r.every(x => num(x, 0, 2000)));
    return off && [b.w, b.d, b.h].every(x => num(x, 1, 2000)) ? { w: b.w, d: b.d, h: b.h, off: copy(b.off) } : undefined;
  }
  const FIELDS = {                                     // each gives what it can take of a value, or undefined
    printer: v => v === null || typeof v === "string" && v.length <= 60 ? v : undefined, bed: v => v === null ? v : bedOf(v), slicer: v => SLICERS.includes(v) ? v : undefined, nozzle: v => NOZZLES.includes(v) ? v : undefined,
    colours: v => int(v, 1, 16) ? v : undefined, petg: v => Array.isArray(v) ? v.filter(k => typeof k === "string" && k.length <= 300).slice(0, 200) : undefined,
    same: v => plain(v) ? entries(v, (k, to) => COLOR.test(k) && is(COLOR, to), 50) : undefined, tests: v => typeof v === "boolean" ? v : undefined,
  };
  function settingsOf(patch, base = DEFAULTS) {
    const out = copy(base);
    if (plain(patch)) for (const [k, f] of Object.entries(FIELDS)) { const v = Object.hasOwn(patch, k) ? f(patch[k]) : undefined; if (v !== undefined) out[k] = v; }
    return out;
  }

  // ------------------------------------------------------------------ what is kept
  const stateOf = o => ({ v: 1, rows: rowsOf(o.rows), wall: wallsOf(o.wall), settings: settingsOf(o.settings), done: Array.isArray(o.done) ? o.done.filter(k => typeof k === "string") : [], dropped: o.dropped === true });
  function load() {
    try { const o = JSON.parse(localStorage.getItem(KEY)); if (o && o.v === 1) return stateOf(o); } catch { /* none, broken, or no storage: an empty list */ }
    return stateOf({});
  }
  const tell = ticksDropped => { if (typeof document !== "undefined") document.dispatchEvent(new CustomEvent("printlist", { detail: { ticksDropped } })); };
  let state = load(), saved = true;                    // saved: whether the last change could be written
  function reload() { const had = state.done, of = plates(); state = load(); tell(plates() !== of && had.some(k => !state.done.includes(k))); }
  if (typeof addEventListener === "function") addEventListener("storage", e => {
    if (e.key === KEY || e.key === null) reload();
  });
  if (typeof addEventListener === "function") addEventListener("pageshow", e => { if (e.persisted) reload(); });      // Back to a page that was kept as it was: it heard nothing of what the others did meanwhile, and would write the old list over theirs
  // What the plates come of: when it changes, the ticks are of another list's plates
  const plates = () => { const { bed, nozzle, petg, same, tests } = state.settings; return JSON.stringify([state.rows, state.wall, bed, nozzle, petg, same, tests]); };
  function change(f) {
    const was = JSON.stringify(state), of = plates(); f();
    let dropped = false; if (plates() !== of) { dropped = state.done.length > 0; state.done = []; state.dropped ||= dropped; }
    const now = JSON.stringify(state); if (now === was) return;
    try { localStorage.setItem(KEY, now); saved = true; } catch { saved = false; /* it stays in memory */ }
    tell(dropped);
  }
  // With a product's last frames gone, what was said of its wall goes too
  const tidy = () => { for (const p of Object.keys(state.wall)) if (!state.rows.some(r => r.product === p && !r.wall)) delete state.wall[p]; };

  // ------------------------------------------------------------------ the rows
  const all = () => copy(state.rows), count = () => state.rows.reduce((a, r) => a + r.n, 0), at = i => state.rows[i];
  const likeness = r => JSON.stringify([r.product, r.wall || [r.caliber, r.variant, r.front]]);
  // The row's place; -1: it is no row, or there is no room
  function add(choice) {
    const row = rowOf(choice); if (!row) return -1;
    let i = state.rows.findIndex(r => likeness(r) === likeness(row)); if (i < 0 && state.rows.length >= ROWS) return -1;
    change(() => {
      if (i < 0) { i = state.rows.push(row) - 1; return; }
      const old = state.rows[i]; old.n = whole(old.n + row.n); for (const [k, v] of Object.entries(row.extra)) old.extra[k] = (old.extra[k] || 0) + v; old.extra = extraOf(old.extra);
    });
    return i;
  }
  const set = (i, n) => change(() => { if (at(i)) at(i).n = whole(n); });
  const remove = i => change(() => { if (at(i)) { state.rows.splice(i, 1); tidy(); } });
  const settings = patch => { if (patch) change(() => { state.settings = settingsOf(patch, state.settings); }); return copy(state.settings); };

  // ------------------------------------------------------------------ what a row takes
  const READ = new WeakMap();                          // by config: what was read of it, so that an edit doesn't read all of them again
  const frozen = o => { if (o && typeof o === "object" && !Object.isFrozen(o)) Object.values(Object.freeze(o)).forEach(frozen); return o; };      // it is kept: no caller may change it
  function reader(configs) {
    const cfg = p => Object.hasOwn(configs, p) ? configs[p] : null;
    const once = (p, k, f) => { let memo = READ.get(cfg(p)); if (!memo) READ.set(cfg(p), memo = new Map()); const key = JSON.stringify([p, ...k]); return memo.has(key) ? memo.get(key) : memo.set(key, frozen(f(cfg(p), Parts.folder(p)))).get(key); };
    const chosen = ([caliber, variant, front]) => ({ caliber, variant, front });
    return { cfg, choices: p => once(p, ["choices"], c => Parts.choices(c)), joints: p => once(p, ["joints"], c => Parts.joints(c)), wall: (p, frames) => once(p, ["wall", frames], (c, path) => Parts.wall(c, path, frames)),
      pieces: (p, k) => once(p, ["pieces", ...k], (c, path) => Parts.pieces(c, path, chosen(k))), parted: (p, k) => once(p, ["parted", ...k], (c, path) => Parts.parted(c, path, chosen(k))) };
  }
  const kindsOf = r => r.wall ? r.wall.drawers : [[r.caliber, r.variant, r.front]];
  // Words for what the row names and the configs haven't, any more
  function missingOf(row, read) {
    const p = row.product; if (!read.cfg(p)) return [`the product ${p}`];
    const { calibers, variants, fronts } = read.choices(p), known = (list, x) => !x || Object.hasOwn(list, x);
    return kindsOf(row).flatMap(([caliber, variant, front]) => [!calibers.some(c => c.id === caliber) && `${p}: the caliber ${caliber}`, !known(variants, variant) && `${p}: the variant ${variant}`, !known(fronts, front) && `${p}: the front ${front}`].filter(Boolean));
  }
  // Words for the joints of a Playground's wall that the config hasn't any more: the rest of the wall is still printed
  const lostJoints = (row, read) => Object.entries(row.wall ? row.wall.joints : {}).filter(([id, n]) => n && !read.joints(row.product).includes(id)).map(([id]) => `${row.product}: the joint ${id}`);
  // Words for what was changed by hand, or switched to PETG, and has no piece any more: its key is another now, or it is gone. petg: a key that another choice of the product has is only not on this list, and so is one of a product that isn't
  function lostPieces(rows, wall, petg, read) {
    const known = rows.filter(r => !missingOf(r, read).length), products = [...new Set(known.map(r => r.product))], say = (p, key, what) => `${p}: the piece ${key.split("|")[0].split(/[#/]/).pop().replace(/\.\w+$/, "")}, ${what}`;
    const off = (p, extra, has) => Object.entries(extra).filter(([k]) => !has(k)).map(([k, n]) => say(p, k, `${Math.abs(n)} ${n > 0 ? "more" : "fewer"}`)), ofWall = (p, k) => read.wall(p, 1).some(x => x.key === k);
    const has = (p, k) => { const { calibers, variants, fronts } = read.choices(p), or = o => Object.keys(o).length ? Object.keys(o) : [undefined]; return ofWall(p, k) || calibers.some(c => or(variants).some(v => or(fronts).some(f => read.pieces(p, [c.id, v, f]).some(x => x.key === k)))); };
    return [...known.flatMap(r => { const { pieces } = needs(r, read); return off(r.product, r.extra, k => pieces.has(k)); }), ...products.flatMap(p => wall[p] ? off(p, wall[p], k => ofWall(p, k)) : []),
      ...petg.flatMap(k => { const p = products.find(p => k.startsWith(Parts.folder(p))); return p && !products.some(p => has(p, k)) ? [say(p, k, "in PETG")] : []; })];
  }
  // What asks for a piece, in a reader's words
  const nameOf = id => id[0].toUpperCase() + id.slice(1).replace(/-/g, " ");      // a product's
  function askedBy(p, [caliber, variant, front] = [], read) {
    const { calibers, variants, fronts } = read.choices(p), named = (list, k) => list[k] || Object.values(list)[0], some = x => x ? [x] : [];
    return { product: [nameOf(p)], caliber: some(caliber && calibers.find(c => c.id === caliber).name), variant: some(caliber && named(variants, variant)), front: some(caliber && named(fronts, front)) };
  }
  const both = (a, b) => Object.fromEntries(Object.keys(a).map(k => [k, [...new Set([...a[k], ...b[k]])]]));
  // With their titles; a half is called as its whole is
  const titled = list => { const t = Parts.titles(list); return list.map((p, i) => ({ ...p, title: t[i], ...(p.halves && { halves: p.halves.map(h => ({ ...h, title: h.name + t[i].slice(p.name.length) })) }) })); };
  // {pieces: Map key -> {piece, qty: for the row's n, of}, tests: [piece, with its of]}, or null for a row that names what there isn't
  function needs(row, read) {
    if (missingOf(row, read).length) return null;
    const p = row.product, pieces = new Map(), put = (piece, qty, k) => { const had = pieces.get(piece.key), of = askedBy(p, k, read); if (had) { had.qty += qty; had.of = both(had.of, of); } else pieces.set(piece.key, { piece, qty, of }); };
    const tests = kindsOf(row).flatMap(k => read.pieces(p, k).filter(x => x.once).map(x => ({ ...x, of: askedBy(p, k, read) })));
    if (!row.wall) for (const piece of read.pieces(p, kindsOf(row)[0])) { if (!piece.once) put(piece, piece.qty, kindsOf(row)[0]); }
    else {                                             // a drawer's pieces for each drawer, a frame's by its share of a frame: a frame for two takes two, of any calibers
      for (const [caliber, variant, front, n] of row.wall.drawers) {
        const { drawers, frame, drawer } = read.parted(p, [caliber, variant, front]);
        for (const piece of frame) put(piece, piece.qty * n / drawers, [caliber, variant, front]);
        for (const piece of drawer) put(piece, piece.qty * n, [caliber, variant, front]);
      }
      for (const x of pieces.values()) x.qty = Math.ceil(x.qty - 1e-9);      // a wall's frames are full; of one that isn't, a whole frame
      for (const piece of read.wall(p, row.wall.joints)) put(piece, piece.qty);
    }
    for (const x of pieces.values()) x.qty *= row.n;
    return { pieces, tests };
  }
  const changed = (qty, extra, key) => Math.max(0, qty + (Object.hasOwn(extra, key) ? extra[key] : 0));
  const own = (row, got) => titled([...got.pieces].map(([key, { piece, qty, of }]) => ({ ...piece, qty: changed(qty, row.extra, key), need: qty, of })));
  // A row's pieces, qty for all of the row, those at 0 too; the tests are the order's, not a row's. null: no such row, or it names what there isn't
  function row(i, configs) { const r = at(i), got = r && needs(r, reader(configs)); return got ? own(r, got) : null; }

  // ------------------------------------------------------------------ for the wall: one row for all frames of a product in the list, but those of a Playground's wall, which brings its own
  function wallRow(product, read) {
    const frames = state.rows.reduce((a, r) => a + (r.product === product && !r.wall && !missingOf(r, read).length ? r.n : 0), 0);
    const list = frames ? read.wall(product, frames) : []; if (!list.length) return null;
    const said = Object.hasOwn(state.wall, product) ? state.wall[product] : {};
    return { frames, on: said !== false, list, extra: said || {} };
  }
  // {frames, on, pieces}: on false: the reader took it away. null: the product has no frames in the list, or nothing goes with them
  function wall(product, configs) {
    const w = wallRow(product, reader(configs)); if (!w) return null;
    return { frames: w.frames, on: w.on, pieces: w.on ? titled(w.list.map(p => ({ ...p, qty: changed(p.qty, w.extra, p.key), need: p.qty }))) : [] };
  }
  const setWall = (product, on) => change(() => {
    if (!is(PRODUCT, product)) return;
    if (!on) state.wall[product] = false; else if (state.wall[product] === false) delete state.wall[product];
  });

  // n: how many the reader wants to see, up to 999 more than the row needs; kept as the difference to that, so that it follows the row's quantity. i: a row's place, or "wall:<product>". false: there is no such piece there
  function setPiece(i, key, n, configs) {
    const read = reader(configs), product = typeof i === "string" && i.startsWith("wall:") ? i.slice(5) : null;
    let need, extra;
    if (product !== null) {
      const w = wallRow(product, read), piece = w && w.on && w.list.find(p => p.key === key); if (!piece) return false;
      need = piece.qty; extra = () => state.wall[product] ||= {};
    } else {
      const got = at(i) && needs(at(i), read), piece = got && got.pieces.get(key); if (!piece) return false;
      need = piece.qty; extra = () => at(i).extra;
    }
    change(() => { const x = extra(), more = whole(n, need + 999) - need; if (more) x[key] = more; else delete x[key]; if (product !== null && !Object.keys(x).length) delete state.wall[product]; });
    return true;
  }

  // ------------------------------------------------------------------ the order
  // A piece as the settings have it printed. Only PLA parts change to PETG; its brim stays, for no product names another in figures
  function printed(p, { petg, same } = state.settings) {
    const material = p.material === "PLA" && petg.includes(p.key) ? "PETG" : p.material, color = same[p.color] || p.color;
    return material === p.material && color === p.color ? p : Parts.rekey(p, { material, color });
  }
  // All that the list takes, one of each piece with how many of it; and words for what is in the list and no longer in the configs. as: settings to use in place of the stored ones, as {petg: [], same: {}}: the products' own materials and colours, and keys
  function order(configs, as) {
    const read = reader(configs), pieces = new Map(), tests = new Map(), missing = new Set(), now = { ...state.settings, ...as };
    const put = ({ need, title, ...p }, qty) => { const q = printed(p, now), had = pieces.get(q.key); if (had) { had.qty += qty; had.of = both(had.of, q.of); } else pieces.set(q.key, { ...q, qty }); };
    for (const r of state.rows) {
      const got = needs(r, read); if (!got) { for (const w of missingOf(r, read)) missing.add(w); continue; }
      for (const w of lostJoints(r, read)) missing.add(w);
      for (const p of own(r, got)) put(p, p.qty);
      if (!now.tests || !r.n) continue;
      for (const p of got.tests) {                     // once for the order: one test is the same in any colour
        const q = printed(p, now), k = Parts.rekey(q, { color: "" }).key, had = tests.get(k); if (had) { had.qty = Math.max(had.qty, q.qty); had.of = both(had.of, q.of); } else tests.set(k, { ...q });
      }
    }
    for (const w of lostPieces(state.rows, state.wall, now.petg, read)) missing.add(w);
    for (const product of new Set(state.rows.map(r => r.product))) { const w = wallRow(product, read); if (w && w.on) for (const p of w.list) put({ ...p, of: askedBy(product, [], read) }, changed(p.qty, w.extra, p.key)); }
    return { pieces: titled([...tests.values(), ...pieces.values()].filter(p => p.qty > 0)), missing: [...missing] };
  }

  // ------------------------------------------------------------------ the share link: "1." and the list as JSON in base64 that an address takes. It has no ticks
  // A row in it: [product, caliber, variant or 0, front or 0, n, extra] or [product, [frames, drawers, joints], n, extra]; of the settings only those that were changed
  const packRow = r => [r.product, ...(r.wall ? [[r.wall.frames, r.wall.drawers, r.wall.joints]] : [r.caliber, r.variant || 0, r.front || 0]), r.n, ...(Object.keys(r.extra).length ? [r.extra] : [])];
  function unpackRow(a) {
    if (!Array.isArray(a)) return null;
    if (Array.isArray(a[1])) { const [product, [frames, drawers, joints], n, extra] = a; return typeof n === "number" && n >= 0 ? rowOf({ product, wall: { frames, drawers, joints }, n, extra }) : null; }
    const [product, caliber, variant, front, n, extra] = a; return typeof n === "number" && n >= 0 ? rowOf({ product, caliber, variant: variant || undefined, front: front || undefined, n, extra }) : null;
  }
  function link() {
    const s = Object.fromEntries(Object.entries(state.settings).filter(([k, v]) => JSON.stringify(v) !== JSON.stringify(DEFAULTS[k])));
    const bytes = new TextEncoder().encode(JSON.stringify({ r: state.rows.map(packRow), w: state.wall, s }));
    return "1." + btoa(Array.from(bytes, b => String.fromCharCode(b)).join("")).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  }
  // A link's part, which anybody may have written: {list: {rows, wall}, settings, lost: words for what couldn't be read}. With the configs, what they haven't is lost too; a change to a piece that they haven't is said, and kept. Nothing stored changes: replace() does that
  function fromLink(text, configs) {
    const out = { list: { rows: [], wall: {} }, settings: copy(DEFAULTS), lost: [] }, damaged = () => { out.lost.push("the link is cut off or damaged"); return out; };
    try {
      if (typeof text !== "string" || text.length > 1e6) return damaged();
      text = text.replace(/^#(share\/)?/, ""); if (!text.startsWith("1.")) return damaged();
      const bytes = Uint8Array.from(atob(text.slice(2).replace(/-/g, "+").replace(/_/g, "/")), c => c.charCodeAt(0)), o = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes));
      if (!plain(o) || !Array.isArray(o.r)) return damaged();
      out.settings = settingsOf(o.s); out.list.wall = wallsOf(o.w);
      if (o.r.length > ROWS) out.lost.push(`the rows after the first ${ROWS}`);
      const read = configs && reader(configs);
      for (const packed of o.r.slice(0, ROWS)) {
        let r = null, missing = [];
        try { r = unpackRow(packed); if (r && read) missing = missingOf(r, read); } catch { r = null; }
        if (!r) out.lost.push("a row that can't be read"); else if (missing.length) out.lost.push(...missing); else { out.list.rows.push(r); if (read) out.lost.push(...lostJoints(r, read)); }
      }
      if (read) out.lost.push(...lostPieces(out.list.rows, out.list.wall, out.settings.petg, read));
      out.lost = [...new Set(out.lost)]; return out;
    } catch { return damaged(); }
  }
  const replace = (list, s) => change(() => { state.rows = rowsOf(list && list.rows); state.wall = wallsOf(list && list.wall); state.settings = settingsOf(s); tidy(); });

  // A plate's tick: done(key) says whether it has one; done(key, true or false) sets it
  function done(plate, on) {
    if (on !== undefined) change(() => { if (on) state.dropped = false; state.done = state.done.filter(k => k !== plate).concat(on ? [plate] : []); });
    return state.done.includes(plate);
  }
  // false: this browser didn't keep the last change (storage blocked or full), and the list is gone with the page
  const kept = () => saved;
  // Whether a change threw ticks away, also before a reload; dropped(false) puts it away, and so does the next tick
  function dropped(is) { if (is === false) change(() => { state.dropped = false; }); return state.dropped; }

  return { all, add, set, setPiece, remove, count, settings, row, wall, setWall, printed, order, link, fromLink, replace, done, dropped, kept };
})();
if (typeof module !== "undefined") module.exports = PrintList;
