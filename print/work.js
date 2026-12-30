"use strict";
// The worker behind print/plates.js: it reads the 3MF files, keeps their meshes and outlines for the visit, and packs. Beside it are print/pack.js, whose own answers it takes over, and print/threemf.js.
// {id, do: "read", archive, data: the file}  -> {id}
// {id, do: "sizes", pieces}                  -> {id, sizes: {pieceKey: [w, d, h]}}, mm with the brim, the halves' too
// {id, do: "pack", pieces, bed, settings}    -> {id, plates, unfit}, Pack.plates()'s
// or {id, error} with words. A piece whose file wasn't read is such an error
self.onmessage = (() => {
  const meshes = new Map(), outlines = new Map();      // by archive; by archive, place and brim
  function outlineOf(p) {
    const k = p.mesh && [p.mesh.archive, p.mesh.index, p.brim].join("|"); if (outlines.has(k)) return outlines.get(k);
    const m = p.mesh && (meshes.get(p.mesh.archive) || [])[p.mesh.index]; if (!m) throw new Error(`the shape of ${p.title || p.name} isn't there`);
    const o = Pack.outline(m.vertices, m.triangles, p.brim); outlines.set(k, o); return o;
  }
  const outlined = pieces => Object.fromEntries(pieces.flatMap(p => [p, ...p.halves || []]).map(p => [p.key, outlineOf(p)]));
  const JOBS = {
    async read({ archive, data }) { meshes.set(archive, await ThreeMF.read(data)); },
    sizes: ({ pieces }) => ({ sizes: Object.fromEntries(Object.entries(outlined(pieces)).map(([k, o]) => [k, [o.w, o.d, o.h]])) }),
    pack: ({ pieces, bed, settings }) => Pack.plates(pieces, outlined(pieces), bed, settings),
  };
  return async ({ data }) => { try { self.postMessage({ id: data.id, ...await JOBS[data.do](data) }); } catch (e) { self.postMessage({ id: data.id, error: String(e && e.message || e) }); } };
})();
