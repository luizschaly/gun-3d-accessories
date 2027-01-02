"use strict";
// The sums of Custom size: what was typed, the plan for it, what the printer's bed has to be, and whose size a drawer has. What fits, and what there is to say of it, is each product's own: fit-tray.js, fit-can.js, fit-drawer.js. No shapes and no page here, and no caliber by its name: a caliber (cal) is an entry of calibers.json. Lengths in mm.
//
// Plan: {kind, cal, count, most, drawers, holes, size, beds, says, notes, warns, …}, or {error: words}. holes: [[x, y]], from the front left corner of size, x to the right and y to the back.
//   says: what comes of this input; notes: what is true of every such one; warns: what to look out for
//   size: [w, d, h] outside; beds: [{part, w, d, h}], each part as it lies when it prints; the rest of each kind's measures: see its file
// Every clearance is a sum: nothing of it has been printed
const Fit = (() => {
  const HAIR = 1e-6, LIMITS = { width: [10, 500], depth: [10, 500], height: [10, 500], count: [1, 500], multiple: [1, 500] };      // what rounding may take; what can be typed
  const up = (x, step = 1) => Math.ceil(x / step - HAIR) * step, round = (x, n = 2) => +x.toFixed(n);
  function largest(good, lo, hi, halvings = 40) { for (let i = 0; i < halvings; i++) { const m = (lo + hi) / 2; if (good(m)) lo = m; else hi = m; } return lo; }      // the last of lo to hi that is good; lo is
  const smallest = (good, lo, hi, halvings) => -largest(x => good(-x), -hi, -lo, halvings);

  // ------------------------------------------------------------------ what was typed
  const WHOLE = /^\s*-?\d+\.?\s*$/;                     // a comma or a point in a count could be for thousands or for tenths: neither is read
  const number = raw => { const m = /^(-?\d*(?:[.,]\d*)?)\s*(?:mm)?$/i.exec(String(raw ?? "").trim()); return m && /\d/.test(m[1]) ? +m[1].replace(",", ".") : NaN; };
  const FIELDS = { insert: () => ["width", "depth", "multiple"], drawer: raw => raw.by === "count" ? ["count", "multiple"] : ["width", "depth", "height", "multiple"], pocket: () => ["count"] };
  function read(kind, raw) {
    const input = kind === "drawer" ? { by: raw.by === "count" ? "count" : "size" } : {}, bad = {};
    for (const field of FIELDS[kind](raw)) {
      const n = number(raw[field]), [lo, hi] = LIMITS[field], whole = field === "count" || field === "multiple";
      if (!(n > 0) || whole && !WHOLE.test(raw[field])) bad[field] = !whole ? `Enter a ${field} in mm.` : field === "count" ? "Enter a whole number of rounds." : "Enter a whole number.";
      else if (n < lo || n > hi) bad[field] = `Between ${lo} and ${hi}${!whole ? " mm" : field === "count" ? " rounds" : ""}.`;
      else input[field] = n;
    }
    return Object.keys(bad).length ? { bad } : { input };
  }

  // ------------------------------------------------------------------ what several kinds say
  const tooFew = (most, multiple, thing) => `Only ${most} ${most === 1 ? "fits" : "fit"}, and you asked for multiples of ${multiple}. Use a multiple of ${most === 1 ? 1 : `${most} or less`}, or a larger ${thing}.`;
  const upTo = (most, count, thing) => most > count ? [`Up to ${most} would fit this ${thing}.`] : [];

  // ------------------------------------------------------------------ the plan, and the printer's bed
  // data: the product's custom.json. Its kind stands in kinds, where fit-tray.js and the files like it put their own: (input, cal, data) => the plan
  const kinds = {}, plan = (kind, input, cal, data) => kinds[kind](input, cal, data);
  // A part may lie a quarter turned. Without a printer: what is needed, the height too where a part stands. printer: {name, bed: {w, d, h, off}}, off: what has to stay free, as in print/printers.js
  function lies(w, d, { w: W, d: D, off = [] }) {      // somewhere on the bed: pushed to the left and to the front it ends at an edge or at what has to stay free
    const starts = k => [0, ...off.map(r => r[k])];
    return starts(2).some(x => starts(3).some(y => x + w <= W + HAIR && y + d <= D + HAIR && off.every(([x0, y0, x1, y1]) => x + w <= x0 + HAIR || x >= x1 - HAIR || y + d <= y0 + HAIR || y >= y1 - HAIR)));
  }
  function bed({ beds }, printer) {
    const long = Math.max(...beds.map(b => Math.max(b.w, b.d))), short = Math.max(...beds.map(b => Math.min(b.w, b.d))), high = Math.max(...beds.map(b => b.h)), mm = x => round(x, 1), needs = `Needs a bed of ${mm(long)} × ${mm(short)} mm`;
    if (!printer) return `${needs}${high > short ? `, and ${mm(high)} mm of height` : ""}.`;
    const { w, d, h } = printer.bed, on = where => beds.every(b => lies(b.w, b.d, where) || lies(b.d, b.w, where)), says = []; if (!on(printer.bed)) says.push(`${needs}. Your ${printer.name} has ${w} × ${d}${on({ w, d }) ? ", but a part of that has to stay free" : ""}.`);
    if (high > h + HAIR) says.push(`Needs ${mm(high)} mm of height. Your ${printer.name} has ${h}.`);
    return says.join(" ") || null;
  }

  // ------------------------------------------------------------------ drawers that match: the first caliber whose size is set leads, and the others have its size until they are changed by hand
  // Until one is set nobody leads, and there is no size to follow
  // As text, the leader first: 9mm-luger:108x175x90,50;45-acp:30,10: a frame's size or a count, then the multiple. Nothing before the first ";": nobody leads
  // data: the slider's custom.json. Front, foam and silica are one choice for all of them, apart from their sizes and from the text, and a size that can't be made with it stays as it was typed, for the plan to say why. A leader of such a size leads nobody: until the choice lets it again, or until another is changed and leads in its place
  function match(calibers, data) {
    const cals = new Map(calibers.map(c => [c.id, c])), own = new Map(), chosen = { front: "knob", foam: true, silica: true }; let first = null, shared = null;      // first: {id, input}, the one that leads if it can be made; shared: its size then, as the others' input
    const planned = (id, input) => plan("drawer", { ...input, ...chosen }, cals.get(id), data);
    function share() { const to = first?.input, size = to && planned(first.id, to).size; if (!size) { shared = null; return; } const [width, depth, height] = size; shared = { by: "size", width, depth, height, multiple: to.multiple, follows: true }; }
    function set(id, { follows, front, foam, silica, ...to }) {      // to: what can be made. It is its own from now on, also if it comes from of(), or it leads if nobody does
      if (shared && id !== first.id) { own.set(id, to); return; }
      if (first && first.id !== id) own.set(first.id, first.input); own.delete(id); first = { id, input: to }; share();
    }
    function of(id) {                                  // {input, own, leader, says}, and of one that follows clips: whether its frame is as high as the leader's, so that they clip side by side; input is null as long as there is no size to follow
      const leader = shared && first.id; if (first && id === first.id) return { input: first.input, own: false, leader, says: "" };
      if (own.has(id)) return { input: own.get(id), own: true, leader, says: "Its own size." };
      if (!shared) return { input: null, own: false, leader, says: "" };
      const lead = `your ${cals.get(leader).name} drawer`, high = kinds.drawer.high(cals.get(id), data, shared.height), to = { ...shared, height: high }, none = { input: to, own: false, leader, clips: false }; if (planned(id, to).error) return { ...none, says: `It can’t have the size of ${lead}.` };
      if (high > shared.height) return { ...none, says: `As wide and deep as ${lead}, but ${high} mm high, for the longer round: it stacks on the others, and clips beside them where the bottoms are level.` };
      return { ...none, clips: true, says: `Same size as ${lead}: they stack.` };
    }
    function choice(to) {                              // gives {front, foam, silica}; with some of them, or a front alone, it is theirs from now on
      if (to) { Object.assign(chosen, typeof to === "string" ? { front: to } : to); share(); } return { ...chosen };
    }
    const line = (id, { by, width, depth, height, count, multiple }) => `${id}:${by === "count" ? count : [width, depth, height].join("x")},${multiple}`;
    const text = () => first || own.size ? [first ? line(first.id, first.input) : "", ...[...own].map(([id, to]) => line(id, to))].join(";") : "";
    function entryOf(entry) {                          // {id, input}, or null where it can't be read
      const [, id, sizes, multiple] = /^(.+):([^:,]+),([^:,]+)$/.exec(entry) || [], [width, depth, height, more] = (sizes || "").split("x"), by = depth === undefined ? "count" : "size";
      if (!cals.has(id) || more !== undefined) return null;
      const { input } = read("drawer", { by, width, depth, height, count: width, multiple });
      return input ? { id, input } : null;
    }
    function load(string) {                            // in place of what there was; gives what of it can't be used. If that is the first, nobody leads: the others' sizes are their own and no one else's
      first = null; own.clear();
      const left = String(string).split(";").filter((entry, i) => {
        const one = entryOf(entry); if (!one || first?.id === one.id || own.has(one.id)) return entry !== "";
        if (i) own.set(one.id, one.input); else first = one; return false;
      });
      share(); return left;
    }
    return { set, of, follow: id => { if (shared) own.delete(id); }, text, load, choice };      // follow: with nobody to match, it keeps its size
  }

  return { read, plan, bed, match, kinds, sums: { HAIR, up, round, largest, smallest, tooFew, upTo } };      // sums: what the files of the kinds share
})();
if (typeof module !== "undefined") module.exports = Fit;
