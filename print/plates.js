"use strict";
// An order's plates: fetches the 3MF files of its pieces, each once a visit, and has print/work.js outline and pack them, so that the page never waits. It needs viewer/files.js, and the worker's scripts in the page's <meta name="work">, in their order.
// Plates.work(job, tell). job: {pieces: PrintList.order()'s, bed: Bed or null, own: the same order with no colour printed as another, or null when none is}. tell(result) is called whenever there is more of it; a new job ends the one before, and the same one again changes nothing
// Result: {busy: "Fetching…", or "" when plates (with a bed) and beds' sizes are there, error: words or "", plates, unfit: Pack.plates()'s, null before that and without a bed,
//   beds: [{size, mine, plates: how many, or null until it is known, unfit: [name], halves: [name]}] or null, merge: {saved: plates that the colours now printed as others save, or null, best: {from, to, saves} or null} or null until it is known}
// Everything that takes room on the page is there with the plates; the beds' numbers and merge come later, and go where there is room for them already
const Plates = (() => {
  const SIZES = [180, 220, 256, 300, 350];             // the beds an order is held against: square, as high as they are wide, all of it within reach
  const waits = new Map(), read = new Map(); let crew = null, next = 0;      // read: by archive, the promise that the worker has it
  function worker() {
    if (crew) return crew;
    const urls = [...document.querySelectorAll('meta[name="work"]')].map(m => new URL(m.content, document.baseURI).href), url = URL.createObjectURL(new Blob([`importScripts(${urls.map(u => JSON.stringify(u)).join(", ")});`], { type: "text/javascript" }));
    crew = new Worker(url); crew.onmessage = ({ data }) => { const w = waits.get(data.id); waits.delete(data.id); if (data.error) w[1](new Error(data.error)); else w[0](data); };
    crew.onerror = e => { e.preventDefault(); crew.terminate(); crew = null; read.clear(); for (const [, no] of waits.values()) no(new Error("the plates can't be worked out here")); waits.clear(); };      // its scripts didn't come, or it broke: the next time all is asked for again
    return crew;
  }
  const ask = (what, give = []) => new Promise((yes, no) => { const w = worker(), id = ++next; waits.set(id, [yes, no]); w.postMessage({ ...what, id }, give); });
  function fetched(archive) {
    if (!read.has(archive)) { const p = readRoot(archive).then(data => ask({ do: "read", archive, data }, [data])); read.set(archive, p); p.catch(() => { if (read.get(archive) === p) read.delete(archive); }); }
    return read.get(archive);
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
      const saves = of(a).length + of(b).length - (await ask({ do: "pack", pieces: both, bed })).plates.length; if (saves > (best ? best.saves : 0)) best = { from, to, saves };
    }
    return best;
  }

  let run = 0, last = "";
  async function work({ pieces, bed, own }, tell) {
    const now = JSON.stringify([pieces.map(p => [p.key, p.qty, p.title, p.order]), own && own.map(p => [p.key, p.qty]), bed]); if (now === last) return;
    last = now; const mine = ++run, goesOn = () => mine === run, r = { busy: "Working out the plates", error: "", plates: null, unfit: null, beds: null, merge: null }, say = more => { if (goesOn()) tell(Object.assign(r, more)); };
    say(); await new Promise(done => setTimeout(done, 120)); if (!goesOn()) return;      // a + pressed five times is one job
    try {
      const files = new Map(); for (const p of pieces) for (const q of [p, ...p.halves || []]) if (q.mesh) files.set(q.mesh.archive, p.of.product);
      const got = await Promise.allSettled([...files.keys()].map(fetched)), lost = new Set([...files.values()].flatMap((names, i) => got[i].status === "rejected" ? names : [])); if (!goesOn()) return;
      if (lost.size) throw Object.assign(new Error(`The shapes of ${[...lost].map(n => "the " + n[0].toLowerCase() + n.slice(1)).join(" and ")} didn't come, so the plates can't be worked out.`), { whole: true });
      const { sizes } = await ask({ do: "sizes", pieces }); if (!goesOn()) return;
      const packed = bed ? await ask({ do: "pack", pieces, bed }) : { plates: null, unfit: null }; if (!goesOn()) return;
      const beds = SIZES.map(size => { const same = bed && bed.w === size && bed.d === size; return same ? { size, mine: true, plates: null, unfit: called(packed.unfit.map(u => u.piece)), halves: halvesIn(pieces, packed.plates) } : onSquare(pieces, sizes, size); });
      say({ busy: "", ...packed, beds });
      const counts = []; for (const b of beds) { counts.push(b.mine ? packed.plates.length : (await ask({ do: "pack", pieces, bed: { w: b.size, d: b.size, h: b.size, off: [] } })).plates.length); if (!goesOn()) return; }
      say({ beds: beds.map((b, i) => ({ ...b, plates: counts[i] })) }); if (!bed) return;
      const saved = own ? (await ask({ do: "pack", pieces: own, bed })).plates.length - packed.plates.length : null; if (!goesOn()) return;
      say({ merge: { saved, best: await bestMerge(pieces, packed.plates, bed, goesOn) } });
    } catch (e) { if (goesOn()) { last = ""; say({ busy: "", error: e.whole ? e.message : `The plates can't be worked out: ${e.message}.` }); } }      // last: the same again is a new try
  }
  const stop = () => { run++; last = ""; };            // an empty list has none
  return { work, stop };
})();
