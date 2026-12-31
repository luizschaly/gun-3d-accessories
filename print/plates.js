"use strict";
// An order's plates: fetches the 3MF files of its pieces, each once a visit, and has print/work.js outline and pack them, so that the page never waits. It needs viewer/files.js, and the worker's scripts in the page's <meta name="work">, in their order.
// Plates.work(job, tell). job: {pieces: PrintList.order()'s, bed: Bed or null, own: the same order with no colour printed as another, or null when none is}. tell(result) is called whenever there is more of it; a new job ends the one before, also what the worker is at, and the same one again changes nothing
// Result: {busy: "Fetching…", or "" when plates (with a bed) and beds' sizes are there, error: words or "", plates, unfit: Pack.plates()'s, null before that and without a bed,
//   beds: [{size, mine, plates: how many, or null until it is known, unfit: [name], halves: [name]}] or null, merge: {saved: plates that the colours now printed as others save, or null, best: {from, to, saves} or null} or null until it is known}
// Everything that takes room on the page is there with the plates; the beds' numbers and merge come later, and go where there is room for them already
const Plates = (() => {
  const SIZES = [180, 220, 256, 300, 350];             // the beds an order is held against: square, as high as they are wide, all of it within reach
  const waits = new Map(), files = new Map(), outlines = new Map(), has = new Set(); let crew = null, link = "", next = 0;      // waits: jobs, by their ids; files: by archive, the promise of its bytes; outlines: by name, kept here, so that a worker can be ended; has: those that this worker has
  function worker() {
    if (crew) return crew;
    const urls = [...document.querySelectorAll('meta[name="work"]')].map(m => new URL(m.content, document.baseURI).href); link = URL.createObjectURL(new Blob([`importScripts(${urls.map(u => JSON.stringify(u)).join(", ")});`], { type: "text/javascript" }));
    crew = new Worker(link); crew.onmessage = ({ data }) => { const w = waits.get(data.id); waits.delete(data.id); if (data.error) w.no(new Error(data.error)); else w.yes(data); };
    crew.onerror = e => { e.preventDefault(); dismiss("the plates can't be worked out here"); };      // its scripts didn't come, or it broke: the next time there is a new one
    return crew;
  }
  function dismiss(why) { if (crew) { crew.terminate(); URL.revokeObjectURL(link); } crew = null; has.clear(); const all = [...waits.values()]; waits.clear(); for (const w of all) w.no(new Error(why)); }
  const giveUp = () => { if ([...waits.values()].some(w => w.what !== "outline")) dismiss("nobody waits for it"); };      // an order of thousands takes long, and so do its files: the next one doesn't wait for them. What is being outlined is wanted all the same
  const ask = what => new Promise((yes, no) => { const w = worker(), id = ++next; waits.set(id, { yes, no, what: what.do }); w.postMessage({ ...what, id }); });
  const nameOf = p => [p.mesh.archive, p.mesh.index, p.brim].join("|"), kinds = pieces => pieces.flatMap(p => [p, ...p.halves || []]);
  function bytes(archive) {
    if (!files.has(archive)) { const p = readRoot(archive); files.set(archive, p); p.catch(() => files.delete(archive)); }
    return files.get(archive);
  }
  // The outlines of these pieces that aren't here yet, a job for each file; [archive that didn't come or can't be read]
  const making = new Map();                            // by archive and what is wanted of it: the same job isn't given twice
  async function outline(pieces) {
    const want = new Map(); for (const p of kinds(pieces)) { if (!p.mesh) throw new Error(`the shape of ${p.title || p.name} isn't there`); const n = nameOf(p), a = p.mesh.archive; if (!outlines.has(n)) want.set(a, (want.get(a) || new Map()).set(n, [n, p.mesh.index, p.brim])); }
    const got = await Promise.allSettled([...want].map(([archive, w]) => {
      const k = archive + "|" + [...w.keys()].join(); if (!making.has(k)) making.set(k, bytes(archive).then(data => ask({ do: "outline", data, want: [...w.values()] })).then(r => { for (const [n, o] of Object.entries(r.outlines)) { outlines.set(n, o); has.add(n); } }).finally(() => making.delete(k)));
      return making.get(k);
    }));
    const lost = [...want.keys()].filter((_, i) => got[i].status === "rejected"); for (const a of lost) files.delete(a); return lost;
  }
  function pack(pieces, bed) {
    const names = Object.fromEntries(kinds(pieces).map(p => [p.key, nameOf(p)])), give = {}; for (const n of Object.values(names)) if (!has.has(n)) { give[n] = outlines.get(n); has.add(n); }
    return ask({ do: "pack", pieces, names, outlines: give, bed });
  }

  // Without a corner that can't be reached a piece fits when it is no larger than the bed, in Pack's whole mm
  const fits = ([w, d, h], size) => Math.ceil(w) <= size && Math.ceil(d) <= size && h <= size + .001;
  const called = list => [...new Set(list.map(p => p.name))];
  function onSquare(pieces, sizes, size) {
    const large = pieces.filter(p => !fits(sizes[p.key], size)), halved = large.filter(p => p.halves && p.halves.every(h => fits(sizes[h.key], size)));
    return { size, mine: false, plates: null, unfit: called(large.filter(p => !halved.includes(p))), halves: called(halved) };
  }
  const halvesIn = (pieces, plates) => { const lie = new Set(plates.flatMap(p => p.pieces.map(q => q.piece.key))); return called(pieces.filter(p => p.halves && p.halves.some(h => lie.has(h.key)))); };

  // The one colour that, printed as another, saves the most plates; of several, the two that look most alike. The rarer one is printed as the other. A pair that can't save more than was found is left out
  const rgb = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16)), unlike = (a, b) => Math.hypot(...rgb(a).map((v, i) => v - rgb(b)[i]));
  async function bestMerge(pieces, plates, bed, goesOn) {
    const colors = [...new Set(plates.map(p => p.color))], of = c => plates.filter(p => p.color === c), kinds = c => { const n = new Map(); for (const p of of(c)) { const k = [p.material, p.change, p.tests].join(); n.set(k, (n.get(k) || 0) + 1); } return n; }, kind = new Map(colors.map(c => [c, kinds(c)]));
    const pairs = colors.flatMap((a, i) => colors.slice(0, i).map(b => ({ a, b, most: [...kind.get(a)].reduce((sum, [k, n]) => sum + Math.min(n, kind.get(b).get(k) || 0), 0), far: unlike(a, b) }))).sort((p, q) => p.far - q.far); let best = null;
    for (const { a, b, most } of pairs) {
      if (most <= (best ? best.saves : 0)) continue;
      const [from, to] = of(a).length < of(b).length ? [a, b] : [b, a], both = pieces.filter(p => p.color === a || p.color === b).map(p => ({ ...p, color: to })); if (!goesOn()) return null;
      const saves = of(a).length + of(b).length - (await pack(both, bed)).plates.length; if (saves > (best ? best.saves : 0)) best = { from, to, saves };
    }
    return best;
  }

  let run = 0, last = "";
  async function work({ pieces, bed, own }, tell) {
    const now = JSON.stringify([pieces.map(p => [p.key, p.qty, p.title, p.order]), own && own.map(p => [p.key, p.qty]), bed]); if (now === last) return;
    last = now; giveUp(); const mine = ++run, goesOn = () => mine === run, r = { busy: "Working out the plates", error: "", plates: null, unfit: null, beds: null, merge: null }, say = more => { if (goesOn()) tell(Object.assign(r, more)); };
    say(); await new Promise(done => setTimeout(done, 120)); if (!goesOn()) return;      // a + pressed five times is one job
    try {
      const lost = await outline(own ? [...pieces, ...own] : pieces); if (!goesOn()) return;
      if (lost.length) { const whose = new Set(pieces.filter(p => [p, ...p.halves || []].some(q => lost.includes(q.mesh.archive))).flatMap(p => p.of.product)); throw Object.assign(new Error(`The shapes of ${[...whose].map(n => "the " + n[0].toLowerCase() + n.slice(1)).join(" and ")} didn't come, so the plates can't be worked out.`), { whole: true }); }
      const sizes = Object.fromEntries(kinds(pieces).map(p => { const o = outlines.get(nameOf(p)); return [p.key, [o.w, o.d, o.h]]; }));
      const packed = bed ? await pack(pieces, bed) : { plates: null, unfit: null }; if (!goesOn()) return;
      const beds = SIZES.map(size => { const same = bed && bed.w === size && bed.d === size; return same ? { size, mine: true, plates: null, unfit: called(packed.unfit.map(u => u.piece)), halves: halvesIn(pieces, packed.plates) } : onSquare(pieces, sizes, size); });
      say({ busy: "", ...packed, beds });
      const counts = []; for (const b of beds) { counts.push(b.mine ? packed.plates.length : (await pack(pieces, { w: b.size, d: b.size, h: b.size, off: [] })).plates.length); if (!goesOn()) return; }
      say({ beds: beds.map((b, i) => ({ ...b, plates: counts[i] })) }); if (!bed) return;
      const saved = own ? (await pack(own, bed)).plates.length - packed.plates.length : null; if (!goesOn()) return;
      say({ merge: { saved, best: await bestMerge(pieces, packed.plates, bed, goesOn) } });
    } catch (e) { if (goesOn()) { last = ""; say({ busy: "", error: e.whole ? e.message : `The plates can't be worked out: ${e.message}.` }); } }      // last: the same again is a new try
  }
  const stop = () => { run++; last = ""; giveUp(); };      // an empty list has none

  // ------------------------------------------------------------------ for the guide, once an order's plates are there
  const shape = piece => outlines.get(nameOf(piece));      // {w, d, path, brim}: to draw it
  const again = async (piece, qty, bed) => (await pack([{ ...piece, qty, halves: null }], bed)).plates;      // so many of one piece on plates of their own
  // The files of these plates: {name, data, count} (print/work.js). settings: ThreeMF.write()'s. An error in words; lost: the archives that didn't come
  async function filesOf({ plates, settings, name, texts }) {
    const want = [...new Set(plates.flatMap(p => p.pieces.map(q => q.piece.mesh.archive)))], got = await Promise.allSettled(want.map(bytes)), lost = want.filter((_, i) => got[i].status === "rejected");
    if (lost.length) throw Object.assign(new Error("some files didn't come"), { lost });
    return ask({ do: "files", plates, settings, name, texts, data: Object.fromEntries(want.map((a, i) => [a, got[i].value])) });
  }
  return { SIZES, work, stop, shape, again, files: filesOf };
})();
if (typeof module !== "undefined") module.exports = Plates;
