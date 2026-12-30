"use strict";
// The worker behind print/plates.js: it reads the 3MF files, outlines their pieces, and packs. Beside it are print/pack.js, whose own answers it takes over, and print/threemf.js.
// The one script here without a name of its own: it runs in the worker only, which has no other use for it, so there is nothing to export.
// {id, do: "outline", data: a 3MF file, want: [[outline's name, the mesh's place in the file, brim]]} -> {id, outlines: {name: Outline}}
// {id, do: "pack", pieces, names: {pieceKey: outline's name}, outlines: {name: Outline}, those it may not have, bed, settings} -> {id, plates, unfit}, Pack.plates()'s
// or {id, error} with words. It keeps the outlines, for they come with the order's every change; print/plates.js keeps them too, for it ends a worker whose job nobody waits for
self.onmessage = (() => {
  const kept = {};
  const JOBS = {
    async outline({ data, want }) {
      const meshes = await ThreeMF.read(data), outlines = {};
      for (const [name, index, brim] of want) { const m = meshes[index]; if (!m) throw new Error("a shape isn't in its file"); outlines[name] = kept[name] = Pack.outline(m.vertices, m.triangles, brim); }
      return { outlines };
    },
    pack({ pieces, names, outlines, bed, settings }) { Object.assign(kept, outlines); return Pack.plates(pieces, Object.fromEntries(Object.entries(names).map(([key, name]) => [key, kept[name]])), bed, settings); },
  };
  return async ({ data }) => { try { self.postMessage({ id: data.id, ...await JOBS[data.do](data) }); } catch (e) { self.postMessage({ id: data.id, error: String(e && e.message || e) }); } };
})();
